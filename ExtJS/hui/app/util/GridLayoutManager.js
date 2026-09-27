/**
 * 列布局引擎：列身份解析、方案采集与套用。移植自 ERP_A `ext7/app/util/GridLayoutManager.js` 的引擎段，
 * 语义保持一致，方案 schema 不变（schemaVersion:1），后续接入服务端上下文与方案集复用同一套算法。
 *
 * 列身份优先级：layoutKey > layoutId > itemId > dataIndex > $text_<hash>，前面三个必须全局唯一，
 * 兜底标识撞车时让位方转为不受管列；标题原文永不直接落库。
 */
Ext.define('Hui.util.GridLayoutManager', {
    alternateClassName: 'GridLayoutManager',
    singleton: true,

    columnKeys: ['columns', 'items', 'children', 'data'],

    cloneColumns: function (columns) {
        return Ext.Array.map(columns, function (column) {
            return GridLayoutManager.cloneColumn(column);
        });
    },

    //深拷贝列
    cloneColumn: function (column) {
        var result = Ext.apply({}, column);
        Ext.Array.each(GridLayoutManager.columnKeys, function (key) {
            var value = column[key];
            if (Ext.isArray(value)) {
                result[key] = GridLayoutManager.cloneColumns(value);
            } else if (Ext.isSimpleObject(value)) {
                result[key] = GridLayoutManager.cloneColumn(value);
            }
        });
        return result;
    },

    //列集合统一解析
    pickColumnItems: function (owner) {
        var keys = GridLayoutManager.columnKeys;
        for (var i = 0; i < keys.length; i++) {
            var key = keys[i];
            if (key === 'items' && owner.xtype === 'actioncolumn') {
                continue;
            }
            var value = owner[key];
            if (Ext.isArray(value)) {
                return { owner: owner, key: key, items: value };
            }
            if (Ext.isSimpleObject(value)) {
                var nested = GridLayoutManager.pickColumnItems(value);
                if (nested.key) {
                    return nested;
                }
            }
        }
        return { owner: null, key: null, items: [] };
    },

    resolveColumns: function (columns) {
        if (Ext.isArray(columns)) {
            return columns;
        }
        if (!columns) {
            return [];
        }
        var pick = GridLayoutManager.pickColumnItems(columns);
        if (!pick.key) {
            Ext.raise('无法解析Grid列配置，列集合必须是数组或含 columns/items/children/data 的容器');
        }
        return pick.items;
    },

    getLayout: function (grid) {
        var stateMap = {};
        var orderMap = {};
        var me = this;

        function addOrder(parentId, layoutId) {
            var key = parentId === null ? '$root' : parentId;
            if (!orderMap[key]) {
                orderMap[key] = [];
            }
            if (Ext.Array.indexOf(orderMap[key], layoutId) === -1) {
                orderMap[key].push(layoutId);
            }
        }

        function visit(column, parentId, locked) {
            var initialConfig = column.initialConfig || column;
            //不受布局管理的列不得写入方案状态：它仍会被解析回原 dataIndex，与同名的受管列抢 stateMap 槽位
            if (column.layoutManaged === false || initialConfig.layoutManaged === false) {
                return;
            }

            var identity = me.getColumnIdentity(column);
            var layoutId = identity.id;
            var childColumns = me.getRuntimeChildren(column);
            if (!layoutId) {
                return;
            }

            addOrder(parentId, layoutId);
            if (!stateMap[layoutId]) {
                stateMap[layoutId] = {
                    id: layoutId,
                    parentId: parentId
                };
            }

            if (childColumns.length > 0) {
                Ext.Array.each(childColumns, function (childColumn) {
                    visit(childColumn, layoutId, locked);
                });
                return;
            }

            var width = column.isHidden() ? column.width : column.getWidth();
            if (Ext.isNumber(width) && width > 0) {
                stateMap[layoutId].width = width;
            }
            stateMap[layoutId].hidden = column.isHidden();
            stateMap[layoutId].locked = locked;
        }

        function visitHeader(headerCt, locked) {
            Ext.Array.each(headerCt.items.items, function (column) {
                visit(column, null, locked);
            });
        }

        if (grid.lockedGrid && grid.normalGrid) {
            visitHeader(grid.lockedGrid.getHeaderContainer(), true);
            visitHeader(grid.normalGrid.getHeaderContainer(), false);
        } else {
            visitHeader(grid.getHeaderContainer(), false);
        }

        var columns = [];
        Ext.Object.each(orderMap, function (parentKey, orderedIds) {
            Ext.Array.each(orderedIds, function (layoutId, index) {
                var state = stateMap[layoutId];
                state.index = index;
                columns.push(state);
            });
        });

        return {
            schemaVersion: 1,
            columns: columns
        };
    },

    //列头菜单打开时整体重建列，menu.activeHeader 会指向已销毁的列，
    //之后 hide 链里 Column.setMenuActive 读 titleEl 报错，所以先同步关掉菜单
    closeHeaderMenus: function (grid) {
        var grids = grid.lockedGrid ? [grid.lockedGrid, grid.normalGrid] : [grid];

        Ext.Array.each(grids, function (item) {
            var headerCt = item.headerCt;
            if (headerCt && headerCt.menu) {
                headerCt.hideMenu();
                headerCt.menu.activeHeader = null;
            }
        });
    },

    applyLayout: function (grid, layout, baseColumns) {
        grid.fireEvent('beforegridlayoutapply', grid, layout);
        try {
            var columns = this.buildColumns(layout, baseColumns, grid.enableLocking === true);
            this.closeHeaderMenus(grid);
            grid.reconfigure(null, columns);
            return columns;
        } finally {
            //合并或重配失败也必须复位插件的 applyingLayout 标记，否则后续 reconfigure 不再刷新基列
            grid.fireEvent('gridlayoutapplied', grid, layout);
        }
    },

    buildColumns: function (layout, baseColumns, canLock) {
        var normalized = this.normalizeBaseColumns(baseColumns);
        var stateMap = this.createStateMap(layout, normalized);
        var effectiveParentMap = this.createEffectiveParentMap(normalized, stateMap);
        var childrenMap = this.createChildrenMap(normalized, effectiveParentMap);
        var hasColumnState = !!(layout && layout.columns && layout.columns.length);
        var me = this;

        function build(parentId) {
            var nodes = me.orderChildren(parentId, childrenMap[parentId === null ? '$root' : parentId], stateMap, hasColumnState);
            var result = [];

            Ext.Array.each(nodes, function (node) {
                var column = me.cloneColumn(node.config);
                var childColumns = build(node.id);
                var childRef = GridLayoutManager.pickColumnItems(column);

                if (!node.managed) {
                    column.layoutManaged = false;
                }

                if (node.isGroup) {
                    if (childColumns.length === 0) {
                        return;
                    }
                    childRef.owner[childRef.key] = childColumns;
                } else {
                    //空子列集合按叶子处理，摘除键位避免空分组
                    if (childRef.key) {
                        delete childRef.owner[childRef.key];
                    }
                    me.applyLeafState(column, stateMap[node.id], canLock);
                }

                result.push(column);
            });

            return result;
        }

        return build(null);
    },

    getEditorData: function (layout, baseColumns, grid) {
        var columns = this.buildColumns(layout, baseColumns, grid.enableLocking === true);
        var me = this;

        function convertAll(sourceColumns) {
            var result = [];
            Ext.Array.each(sourceColumns, function (column) {
                if (column.layoutManaged !== false) {
                    result.push(convert(column));
                }
            });
            return result;
        }

        function convert(column) {
            var children = GridLayoutManager.pickColumnItems(column).items;
            var isGroup = children.length > 0;
            return {
                id: me.getColumnIdentity(column).id,
                text: column.text,
                expanded: true,
                leaf: !isGroup,
                isGroup: isGroup,
                visible: column.hidden !== true,
                locked: column.locked === true,
                width: column.width,
                canMove: column.layoutManaged !== false && column.draggable !== false && !isGroup,
                canHide: column.layoutManaged !== false && column.hideable !== false && !isGroup,
                canLock: column.layoutManaged !== false && column.lockable !== false && grid.enableLocking === true && !isGroup,
                canResize: column.layoutManaged !== false && column.resizable !== false && column.fixed !== true && !isGroup,
                allowDrag: column.layoutManaged !== false && column.draggable !== false && !isGroup,
                allowDrop: isGroup,
                children: convertAll(children)
            };
        }

        return convertAll(columns);
    },

    getBaseSignature: function (baseColumns) {
        var normalized = this.normalizeBaseColumns(baseColumns);
        return Ext.Array.map(normalized.nodes, function (node) {
            return node.id + '@' + (node.defaultParentId || '$root') + '@' + node.defaultIndex;
        }).join('|');
    },

    validateVisibleColumns: function (layout) {
        return Ext.Array.some(layout.columns, function (state) {
            return state.hidden === false;
        });
    },

    normalizeBaseColumns: function (baseColumns) {
        var nodes = [];
        var nodeMap = {};
        var identityMap = {};
        var childrenMap = {};
        var unmanagedIndex = 0;

        function visit(columns, parentId) {
            Ext.Array.each(columns, function (column, index) {
                var childRef = GridLayoutManager.pickColumnItems(column);
                var children = childRef.items;
                var isGroup = children.length > 0;
                var managed = column.layoutManaged !== false;
                var identity = GridLayoutManager.getColumnIdentity(column);

                if (isGroup && !managed) {
                    Ext.raise('多级表头不能设置layoutManaged:false：' + column.text);
                }
                if (!identity.id && isGroup) {
                    Ext.raise('多级表头缺少layoutKey/layoutId/itemId/dataIndex/标题标识，所在分组子列索引：' + index);
                }

                var layoutId = identity.id;
                if (!layoutId) {
                    managed = false;
                    layoutId = '$unmanaged_' + unmanagedIndex++;
                }

                var node = {
                    id: layoutId,
                    aliases: identity.aliases,
                    config: column,
                    isGroup: isGroup,
                    managed: managed,
                    explicit: identity.explicit,
                    defaultParentId: parentId,
                    defaultIndex: index
                };
                nodes.push(node);

                var parentKey = parentId === null ? '$root' : parentId;
                if (!childrenMap[parentKey]) {
                    childrenMap[parentKey] = [];
                }
                childrenMap[parentKey].push(node);

                if (isGroup) {
                    visit(children, layoutId);
                }
            });
        }

        visit(baseColumns, null);
        this.resolveColumnIds(nodes);
        Ext.Array.each(nodes, function (node) {
            nodeMap[node.id] = node;
        });

        //别名只补空位：一个列的 dataIndex 完全可能是另一个列的主标识
        //（如“采购类型”挂 renderer 用 dataIndex:DP_ID，另有一个隐藏的编码列主标识就是 DP_ID）
        Ext.Array.each(nodes, function (node) {
            identityMap[node.id] = node;
        });
        Ext.Array.each(nodes, function (node) {
            Ext.Array.each(node.aliases, function (alias) {
                if (!identityMap[alias]) {
                    identityMap[alias] = node;
                }
            });
        });

        return {
            nodes: nodes,
            nodeMap: nodeMap,
            identityMap: identityMap,
            defaultChildrenMap: childrenMap
        };
    },

    //显式标识（layoutKey/layoutId/itemId）先全部占位，彼此冲突必须报错；
    //dataIndex 与标题 Key 只是兜底标识，撞车（如两列同名标题）不报错，让位的一方转为不受管列（垫在所属分组末尾）
    resolveColumnIds: function (nodes) {
        var taken = {};

        Ext.Array.each(nodes, function (node) {
            if (!node.explicit) {
                return;
            }
            if (taken[node.id]) {
                Ext.raise('Grid列标识重复：' + node.id + '，请为其中一列配置唯一的 layoutKey/layoutId 或 itemId');
            }
            taken[node.id] = node;
        });

        Ext.Array.each(nodes, function (node, index) {
            if (node.explicit) {
                return;
            }
            if (!taken[node.id]) {
                taken[node.id] = node;
                return;
            }
            if (node.isGroup) {
                Ext.raise('多级表头标识冲突：' + node.id + '，请为该分组配置唯一的 layoutKey/layoutId 或 itemId');
            }
            console.error('Grid列标识重复：' + node.id + '，该列不纳入布局管理，请为其中一列配置唯一的 layoutKey/layoutId');
            node.managed = false;
            node.id = '$unmanaged_conflict_' + index;
        });
    },

    createStateMap: function (layout, normalized) {
        var stateMap = {};
        if (!layout) {
            return stateMap;
        }
        if (layout.schemaVersion !== 1) {
            Ext.raise('不支持当前Grid布局版本');
        }

        Ext.Array.each(layout.columns, function (state) {
            var node = normalized.identityMap[state.id];
            if (!node || !node.managed) {
                return;
            }
            if (stateMap[node.id]) {
                Ext.raise('Grid布局存在重复列标识：' + state.id);
            }
            var canonicalState = Ext.apply({}, state);
            canonicalState.id = node.id;
            if (canonicalState.parentId !== null && normalized.identityMap[canonicalState.parentId]) {
                canonicalState.parentId = normalized.identityMap[canonicalState.parentId].id;
            }
            stateMap[node.id] = canonicalState;
        });
        return stateMap;
    },

    createEffectiveParentMap: function (normalized, stateMap) {
        var parentMap = {};
        Ext.Array.each(normalized.nodes, function (node) {
            var state = stateMap[node.id];
            var parentId = node.defaultParentId;

            if (!node.isGroup && node.managed && node.config.draggable !== false && state) {
                if (state.parentId === null || (normalized.nodeMap[state.parentId] && normalized.nodeMap[state.parentId].isGroup)) {
                    parentId = state.parentId;
                }
            }
            parentMap[node.id] = parentId;
        });
        return parentMap;
    },

    createChildrenMap: function (normalized, parentMap) {
        var childrenMap = {};
        Ext.Array.each(normalized.nodes, function (node) {
            var parentId = parentMap[node.id];
            var key = parentId === null ? '$root' : parentId;
            if (!childrenMap[key]) {
                childrenMap[key] = [];
            }
            childrenMap[key].push(node);
        });
        return childrenMap;
    },

    orderChildren: function (parentId, nodes, stateMap, hasColumnState) {
        if (!nodes) {
            return [];
        }
        //方案无任何列状态时代码即真相：无标识列与 layoutManaged:false 列留在原位，不得垫到分组末尾
        if (!hasColumnState) {
            return Ext.Array.sort(nodes.slice(), function (left, right) {
                return left.defaultIndex - right.defaultIndex;
            });
        }

        var ordered = Ext.Array.filter(nodes, function (node) {
            return node.managed && node.config.draggable !== false && stateMap[node.id];
        }).sort(function (left, right) {
            return stateMap[left.id].index - stateMap[right.id].index;
        });
        var pending = Ext.Array.filter(nodes, function (node) {
            return node.managed && Ext.Array.indexOf(ordered, node) === -1;
        }).sort(function (left, right) {
            return left.defaultIndex - right.defaultIndex;
        });
        //无标识列（如占位列）不参与锚定推导，垫在所属分组末尾
        var unmanaged = Ext.Array.filter(nodes, function (node) {
            return !node.managed;
        }).sort(function (left, right) {
            return left.defaultIndex - right.defaultIndex;
        });

        Ext.Array.each(pending, function (node) {
            var baseSiblings = Ext.Array.filter(nodes, function (candidate) {
                return candidate.defaultParentId === node.defaultParentId;
            }).sort(function (left, right) {
                return left.defaultIndex - right.defaultIndex;
            });
            var baseIndex = Ext.Array.indexOf(baseSiblings, node);
            var insertIndex = ordered.length;

            for (var nextIndex = baseIndex + 1; nextIndex < baseSiblings.length; nextIndex++) {
                var nextPosition = Ext.Array.indexOf(ordered, baseSiblings[nextIndex]);
                if (nextPosition !== -1) {
                    insertIndex = nextPosition;
                    break;
                }
            }

            if (insertIndex === ordered.length) {
                for (var previousIndex = baseIndex - 1; previousIndex >= 0; previousIndex--) {
                    var previousPosition = Ext.Array.indexOf(ordered, baseSiblings[previousIndex]);
                    if (previousPosition !== -1) {
                        insertIndex = previousPosition + 1;
                        break;
                    }
                }
            }

            Ext.Array.insert(ordered, insertIndex, [node]);
        });

        return ordered.concat(unmanaged);
    },

    applyLeafState: function (column, state, canLock) {
        if (!state || column.layoutManaged === false) {
            return;
        }
        if (column.resizable !== false && column.fixed !== true && Ext.isNumber(state.width) && state.width > 0) {
            column.width = state.width;
        }
        if (column.hideable !== false && Ext.isBoolean(state.hidden)) {
            column.hidden = state.hidden;
        }
        //表不支持锁定时忽略方案里的 locked，避免把列标成锁定后 reconfigure 行为不可控
        if (canLock && column.lockable !== false && Ext.isBoolean(state.locked)) {
            column.locked = state.locked;
        }
    },

    //标题原文可能带 HTML 且可随意改名，不得直接落库；哈希成固定格式 Key 只作最低优先级兜底，长期稳定的列仍需显式 layoutKey
    getTextLayoutKey: function (text) {
        if (!text) {
            return null;
        }
        var str = String(text);
        var primaryHash = 0;
        var secondaryHash = 5381;

        for (var i = 0; i < str.length; i++) {
            var charCode = str.charCodeAt(i);
            primaryHash = (primaryHash * 31 + charCode) | 0;
            secondaryHash = (secondaryHash * 131 + charCode) | 0;
        }
        return '$text_' + (primaryHash >>> 0).toString(36) + '_' + (secondaryHash >>> 0).toString(36);
    },

    getLegacyTextLayoutKey: function (text) {
        if (!text) {
            return null;
        }
        var str = String(text);
        var hash = 0;

        for (var i = 0; i < str.length; i++) {
            hash = (hash * 31 + str.charCodeAt(i)) | 0;
        }
        return '$text_' + Math.abs(hash);
    },

    getColumnIdentity: function (column) {
        var initialConfig = column.initialConfig || column;
        var text = column.text || initialConfig.text || column.header || initialConfig.header;
        //前三个是页面显式声明的标识，必须全局唯一；dataIndex 与标题兜底标识，重复不报错
        var candidates = [
            { value: column.layoutKey || initialConfig.layoutKey, explicit: true },
            { value: column.layoutId || initialConfig.layoutId, explicit: true },
            { value: initialConfig.itemId, explicit: true },
            { value: column.dataIndex || initialConfig.dataIndex, explicit: false },
            { value: GridLayoutManager.getTextLayoutKey(text), explicit: false },
            { value: GridLayoutManager.getLegacyTextLayoutKey(text), explicit: false }
        ];
        var identity = null;
        var explicit = false;
        var aliases = [];

        Ext.Array.each(candidates, function (candidate) {
            if (!candidate.value || candidate.value === identity || Ext.Array.indexOf(aliases, candidate.value) !== -1) {
                return;
            }
            if (!identity) {
                identity = candidate.value;
                explicit = candidate.explicit;
            } else {
                aliases.push(candidate.value);
            }
        });

        //历史方案里存的就是标题原文，靠别名命中后由 createStateMap 改写成新 Key
        if (text && identity !== text && Ext.Array.indexOf(aliases, text) === -1) {
            aliases.push(text);
        }

        return {
            id: identity,
            explicit: identity ? explicit : false,
            aliases: aliases
        };
    },

    getRuntimeChildren: function (column) {
        return column.items && column.items.items ? column.items.items : [];
    },

    //#region 服务端上下文

    contextCache: {},

    contextPending: {},

    contextGeneration: {},

    // Core 的定位键已升级为 systemCode + businessSystemCode + menuCode + gridKey + sceneKey。
    // 业务域在发请求时现取，不在 grid context 里留副本——切域时页签连同 grid 都已重建
    scopeParams: function () {
        var businessSystemCode = Hui.util.Session.getBusinessSystem();

        return {
            systemCode: window.AppConfig.auth.systemCode,
            businessSystemCode: businessSystemCode || undefined
        };
    },

    scopeQuery: function () {
        var parts = [];

        Ext.Object.each(this.scopeParams(), function (key, value) {
            if (value !== undefined) {
                parts.push(key + '=' + encodeURIComponent(value));
            }
        });
        return parts.length ? ('&' + parts.join('&')) : '';
    },

    // 按 menuCode 缓存的上下文属于上一个业务系统，切域时必须整片丢掉
    resetContextCache: function () {
        GridLayoutManager.contextCache = {};
        GridLayoutManager.contextGeneration = {};
    },

    //按菜单编码一次拉取当前用户可见的全部布局上下文，同菜单多 Grid 合并为一次请求。
    //缓存不设过期：本页生命周期内常驻，本方写操作后由 invalidateContext 主动失效
    loadContext: function (grid, callback) {
        var me = this,
            context = me.prepareContext(grid),
            menuCode = context.menuCode,
            cached = me.contextCache[menuCode],
            generation = me.contextGeneration[menuCode] || 0;

        if (cached) {
            callback(cached);
            return;
        }
        if (me.contextPending[menuCode]) {
            me.contextPending[menuCode].push(callback);
            return;
        }
        me.contextPending[menuCode] = [callback];

        Hui.util.Api.request({
            url: 'admin/system/grid-layouts/context?menuCode=' + encodeURIComponent(menuCode) + me.scopeQuery()
        }).then(function (data) {
            var callbacks = me.contextPending[menuCode];
            delete me.contextPending[menuCode];

            //请求期间发生过 invalidate，这批等待者要的是新数据，逐个重发而不是回灌旧数据
            if ((me.contextGeneration[menuCode] || 0) !== generation) {
                Ext.Array.each(callbacks, function (fn) {
                    me.loadContext(grid, fn);
                });
                return;
            }

            context.isLayoutAdmin = data && data.isLayoutAdmin === true;
            me.contextCache[menuCode] = data || null;
            Ext.Array.each(callbacks, function (fn) {
                fn(data);
            });
        }).catch(function (error) {
            var callbacks = me.contextPending[menuCode];
            delete me.contextPending[menuCode];

            Ext.Msg.alert('提示', error.title || 'Grid布局加载失败');
            Ext.Array.each(callbacks, function (fn) {
                fn(null);
            });
        });
    },

    invalidateContext: function (menuCode) {
        delete GridLayoutManager.contextCache[menuCode];
        GridLayoutManager.contextGeneration[menuCode] = (GridLayoutManager.contextGeneration[menuCode] || 0) + 1;
    },

    //一次上下文里可能装着同菜单多张表格的方案，按 gridKey + sceneKey 切出本表格的作用域
    resolveScope: function (context, data) {
        function inScope(item) {
            return item.gridKey === context.layoutKey && item.sceneKey === context.sceneKey;
        }

        var preferred = Ext.Array.findBy(data.preferreds, inScope),
            publicDefault = Ext.Array.findBy(data.publicDefaults, inScope);

        return {
            layouts: Ext.Array.filter(data.layouts, function (item) {
                if (!inScope(item)) {
                    return false;
                }
                item.isPreferred = !!preferred && item.layoutCode === preferred.layoutCode;
                item.isPublicDefault = !!publicDefault && item.layoutCode === publicDefault.layoutCode;
                return true;
            }),
            preferredLayoutCode: preferred ? preferred.layoutCode : null,
            publicDefaultLayoutCode: publicDefault ? publicDefault.layoutCode : null,
            columnPerms: Ext.Array.filter(data.columnPerms, inScope)
        };
    },

    //请求码解析：$DEFAULT 恒指代码原始布局（不套任何方案）；未指定码才按 我的默认 → 管理员默认 → 代码布局 落点
    pickLayoutCode: function (scope, requestedCode) {
        if (requestedCode === '$DEFAULT') {
            return null;
        }
        if (requestedCode) {
            return requestedCode;
        }

        return scope.preferredLayoutCode || scope.publicDefaultLayoutCode;
    },

    apply: function (grid, baseColumns, options, callback) {
        if (Ext.isFunction(options)) {
            callback = options;
            options = {};
        }
        options = options || {};

        var me = this,
            context = me.prepareContext(grid, baseColumns, options),
            signature = me.getBaseSignature(context.baseColumns);

        if (!options.force && context.status === 'ready' && context.baseSignature === signature &&
            (!Ext.isDefined(options.layoutCode) || context.selectedLayoutCode === options.layoutCode)) {
            if (callback) {
                callback(grid, context.currentLayoutMeta);
            }
            return;
        }

        context.status = 'loading';
        context.baseSignature = signature;
        context.requestToken++;
        var requestToken = context.requestToken;

        me.loadContext(grid, function (data) {
            if (requestToken !== context.requestToken || grid.destroyed) {
                return;
            }
            if (!data) {
                context.status = 'idle';
                return;
            }

            var scope = me.resolveScope(context, data),
                layoutMeta = Ext.Array.findBy(scope.layouts, function (item) {
                    return item.layoutCode === me.pickLayoutCode(scope, options.layoutCode);
                }),
                plugin = grid.findPlugin('pLayout'),
                layout = null;

            //开关是列权限的总闸：关掉即不加载权限，计数归零后过滤与编辑拦截自然失效，服务端旧配置留着也不生效
            me.buildPermMaps(context, plugin && plugin.allowColumnPermission ? scope.columnPerms : []);

            if (layoutMeta) {
                try {
                    layout = Ext.decode(layoutMeta.layoutJson);
                } catch (error) {
                    me.fallbackToBaseColumns(grid, context, scope,
                        '布局「' + layoutMeta.layoutName + '」数据损坏：' + error.message,
                        context.layoutAppliedOnce === true || context.permViewCount > 0);
                    return;
                }
            }
            me.completeLayoutLoad(grid, context, layout, layoutMeta || null, scope, options.layoutCode, callback);
        });
    },

    completeLayoutLoad: function (grid, context, layout, layoutMeta, layoutList, requestedLayoutCode, callback) {
        this.updateLoadedContext(context, layout, layoutMeta, layoutList, requestedLayoutCode);

        //纯代码默认且从未应用过方案时原样呈现，避免无谓 reconfigure 造成列宽闪动与运行期列状态被回退
        //有列被禁止查看时必须重配，否则被禁列会残留在页面上
        var isPureCodeDefault = !layout && !context.permViewCount && !context.layoutAppliedOnce;
        if (!isPureCodeDefault) {
            context.status = 'applying';
            var columns = null;
            try {
                columns = this.applyLayout(grid, layout, this.getFreshBaseColumns(context));
            } catch (error) {
                this.fallbackToBaseColumns(grid, context, layoutList, '布局应用失败：' + error.message, true);
                return;
            }
            //方案的可见列可能恰好全被列权限过滤掉，组合后零列可见，只回退本次渲染不改写方案
            if (layout && !this.hasVisibleLeafColumn(columns)) {
                this.fallbackToBaseColumns(grid, context, layoutList, '布局与当前列显示配置冲突', true);
                return;
            }
            context.layoutAppliedOnce = true;
        }
        context.status = 'ready';
        if (callback) {
            callback(grid, context.currentLayoutMeta);
        }
    },

    //只数受布局管理的数据列，口径与 validateVisibleColumns 一致，避免占位列被当成可见数据列
    hasVisibleLeafColumn: function (columns) {
        var visible = false;

        function walk(items) {
            Ext.Array.each(items, function (column) {
                var children = GridLayoutManager.pickColumnItems(column).items;
                if (children.length > 0) {
                    walk(children);
                    return;
                }
                if (column.layoutManaged === false || !GridLayoutManager.getColumnIdentity(column).id) {
                    return;
                }
                if (column.hidden !== true) {
                    visible = true;
                }
            });
        }

        walk(columns);
        return visible;
    },

    //旧方案异常（坏 JSON / 版本不符 / 方案内标识冲突 / 应用抛错）统一回退代码布局，保证表格照常可用
    //reconfigure 由调用方决定：表格尚未被方案改动过时无需重配，避免开页列宽闪动
    fallbackToBaseColumns: function (grid, context, layoutList, message, reconfigure) {
        Ext.Msg.alert('提示', message + '，已回退代码布局');
        this.updateLoadedContext(context, null, null, layoutList, '$DEFAULT');
        context.layoutAppliedOnce = false;
        if (reconfigure) {
            this.applyLayout(grid, null, this.getFreshBaseColumns(context));
        }
        context.status = 'ready';
    },

    updateLoadedContext: function (context, layout, layoutMeta, layoutList, requestedLayoutCode) {
        var currentLayoutMeta = layoutMeta;
        if (layoutMeta && layoutList) {
            var listMeta = Ext.Array.findBy(layoutList.layouts, function (item) {
                return item.layoutCode === layoutMeta.layoutCode;
            });
            if (listMeta) {
                currentLayoutMeta = Ext.apply({}, listMeta, layoutMeta);
            }
        }

        var selectedLayoutCode = requestedLayoutCode;
        if (!Ext.isDefined(selectedLayoutCode)) {
            selectedLayoutCode = currentLayoutMeta ? currentLayoutMeta.layoutCode : '$DEFAULT';
        }

        context.currentLayout = layout;
        context.currentLayoutCode = currentLayoutMeta ? currentLayoutMeta.layoutCode : null;
        context.currentLayoutMeta = currentLayoutMeta;
        context.selectedLayoutCode = selectedLayoutCode;
        context.preferredLayoutCode = layoutList ? layoutList.preferredLayoutCode : null;
        context.publicDefaultLayoutCode = layoutList ? layoutList.publicDefaultLayoutCode : null;
        context.currentLayoutInfo = this.buildCurrentLayoutInfo(context);
    },

    buildCurrentLayoutInfo: function (context) {
        var meta = context.currentLayoutMeta;
        if (!meta) {
            return { source: 'CODE', layoutCode: null, name: '原始布局' };
        }
        return {
            source: meta.layoutCode === context.preferredLayoutCode ? 'USER' : meta.scopeType === 'P' ? 'ADMIN' : 'USER',
            layoutCode: meta.layoutCode,
            name: meta.layoutName
        };
    },

    getCurrentLayoutText: function (grid) {
        var context = grid.__gridLayoutV2,
            info = context && context.currentLayoutInfo;
        return info ? info.name : '原始布局';
    },

    //方案清单全部取自上下文缓存，仅缓存缺失时才回落一次 context 请求
    loadLayoutList: function (grid, callback) {
        var me = this,
            context = me.prepareContext(grid);

        me.loadContext(grid, function (data) {
            if (data) {
                callback(me.resolveScope(context, data));
            }
        });
    },

    //#endregion

    //#region 方案读写

    createLayout: function (grid, layoutName, scopeType, layout, callback) {
        var me = this,
            context = me.prepareContext(grid);

        if (!me.validateVisibleColumns(layout)) {
            Ext.Msg.alert('提示', '至少保留一个可见数据列');
            return;
        }

        grid.mask('请稍等...');
        Hui.util.Api.request({
            url: 'admin/system/grid-layouts/layouts',
            method: 'POST',
            data: Ext.apply({
                menuCode: context.menuCode,
                gridKey: context.layoutKey,
                sceneKey: context.sceneKey,
                layoutName: layoutName,
                scopeType: scopeType,
                layoutJson: Ext.encode(layout)
            }, me.scopeParams())
        }).then(function (layoutCode) {
            grid.unmask();

            context.currentLayout = layout;
            context.currentLayoutCode = layoutCode;
            context.currentLayoutMeta = {
                layoutCode: layoutCode,
                layoutName: layoutName,
                scopeType: scopeType,
                isOwner: true,
                isPreferred: false,
                isPublicDefault: false
            };
            context.selectedLayoutCode = layoutCode;
            context.currentLayoutInfo = me.buildCurrentLayoutInfo(context);
            me.invalidateContext(context.menuCode);
            Ext.toast('布局创建成功');
            if (callback) {
                callback(layoutCode);
            }
        }).catch(function (error) {
            grid.unmask();
            Ext.Msg.alert('提示', error.title || 'Grid布局创建失败');
        });
    },

    updateLayout: function (grid, layout, callback) {
        var me = this,
            context = me.prepareContext(grid);

        if (!me.canSaveCurrent(grid)) {
            Ext.Msg.alert('提示', '当前布局不可覆盖，请使用另存为新布局');
            return;
        }
        if (!me.validateVisibleColumns(layout)) {
            Ext.Msg.alert('提示', '至少保留一个可见数据列');
            return;
        }

        grid.mask('请稍等...');
        Hui.util.Api.request({
            url: 'admin/system/grid-layouts/layouts/' + context.currentLayoutCode,
            method: 'PUT',
            data: { layoutJson: Ext.encode(layout) }
        }).then(function () {
            grid.unmask();
            context.currentLayout = layout;
            me.invalidateContext(context.menuCode);
            Ext.toast('布局已保存');
            if (callback) {
                callback();
            }
        }).catch(function (error) {
            grid.unmask();
            Ext.Msg.alert('提示', error.title || 'Grid布局保存失败');
        });
    },

    deleteLayout: function (grid, layoutCode, callback) {
        var me = this,
            context = me.prepareContext(grid),
            code = layoutCode || context.currentLayoutCode;

        grid.mask('请稍等...');
        Hui.util.Api.request({
            url: 'admin/system/grid-layouts/layouts/' + code,
            method: 'DELETE'
        }).then(function () {
            grid.unmask();
            me.clearDeletedLayoutContext(context, code);
            me.invalidateContext(context.menuCode);
            Ext.toast('布局已删除');
            if (callback) {
                callback();
            }
        }).catch(function (error) {
            grid.unmask();
            Ext.Msg.alert('提示', error.title || 'Grid布局删除失败');
        });
    },

    clearDeletedLayoutContext: function (context, layoutCode) {
        if (layoutCode !== context.currentLayoutCode) {
            return;
        }
        context.currentLayout = null;
        context.currentLayoutCode = null;
        context.currentLayoutMeta = null;
        context.selectedLayoutCode = '$DEFAULT';
        if (context.preferredLayoutCode === layoutCode) {
            context.preferredLayoutCode = null;
        }
        if (context.publicDefaultLayoutCode === layoutCode) {
            context.publicDefaultLayoutCode = null;
        }
        context.currentLayoutInfo = this.buildCurrentLayoutInfo(context);
    },

    setPreferredLayout: function (grid, layoutCode, callback) {
        var me = this,
            context = me.prepareContext(grid),
            code = layoutCode || context.currentLayoutCode;

        grid.mask('请稍等...');
        Hui.util.Api.request({
            url: 'admin/system/grid-layouts/preferred',
            method: 'POST',
            data: Ext.apply({
                menuCode: context.menuCode,
                gridKey: context.layoutKey,
                sceneKey: context.sceneKey,
                layoutCode: code
            }, GridLayoutManager.scopeParams())
        }).then(function () {
            grid.unmask();
            if (context.currentLayoutMeta && code === context.currentLayoutCode) {
                context.currentLayoutMeta.isPreferred = true;
            }
            context.preferredLayoutCode = code;
            me.invalidateContext(context.menuCode);
            Ext.toast('已设为我的默认布局');
            if (callback) {
                callback();
            }
        }).catch(function (error) {
            grid.unmask();
            Ext.Msg.alert('提示', error.title || '默认布局设置失败');
        });
    },

    //恢复系统默认 = 清掉本人的默认指向，回到 管理员默认 → 代码布局 的落点
    restoreSystemDefault: function (grid, callback) {
        var me = this,
            context = me.prepareContext(grid);

        grid.mask('请稍等...');
        Hui.util.Api.request({
            url: 'admin/system/grid-layouts/preferred?menuCode=' + encodeURIComponent(context.menuCode) +
                '&gridKey=' + encodeURIComponent(context.layoutKey) +
                '&sceneKey=' + encodeURIComponent(context.sceneKey) + GridLayoutManager.scopeQuery(),
            method: 'DELETE'
        }).then(function () {
            grid.unmask();
            me.invalidateContext(context.menuCode);
            me.apply(grid, null, { force: true }, function () {
                Ext.toast('已恢复系统默认布局');
                if (callback) {
                    callback();
                }
            });
        }).catch(function (error) {
            grid.unmask();
            Ext.Msg.alert('提示', error.title || '恢复系统默认布局失败');
        });
    },

    //布局管理员身份由服务端在布局上下文里给出，前端不自行推断角色
    isLayoutAdmin: function (grid) {
        var context = grid.__gridLayoutV2;
        return !!(context && context.isLayoutAdmin);
    },

    canSaveCurrent: function (grid) {
        var meta = grid.__gridLayoutV2 && grid.__gridLayoutV2.currentLayoutMeta;
        return !!meta && ((meta.scopeType === 'U' && meta.isOwner) || (meta.scopeType === 'P' && this.isLayoutAdmin(grid)));
    },

    canDeleteCurrent: function (grid) {
        return this.canSaveCurrent(grid);
    },

    saveCurrentLayout: function (grid) {
        if (this.isEditing(grid)) {
            Ext.Msg.alert('提示', '请先结束表格编辑再保存布局');
            return;
        }

        this.updateLayout(grid, this.getLayout(grid));
    },

    //复杂 Grid 安全模式：禁止运行时切换方案，首次加载/保存/删除照常
    isSwitchAllowed: function (grid) {
        var plugin = grid.findPlugin('pLayout');
        return !plugin || plugin.allowLayoutSwitch !== false;
    },

    confirmDeleteLayout: function (grid, meta, callback) {
        var me = this,
            warning = '';
        if (meta.isPublicDefault) {
            warning = '该布局当前为系统默认布局。\n删除后将恢复使用系统原始布局。\n\n';
        } else if (meta.isPreferred) {
            warning = '该布局当前为你的默认布局。\n删除后，下次进入页面将使用系统默认布局。\n\n';
        }
        Ext.Msg.confirm('提示', warning + '确定删除布局“' + meta.layoutName + '”吗？删除后无法恢复。', function (button) {
            if (button === 'yes') {
                me.deleteLayout(grid, meta.layoutCode, callback);
            }
        });
    },

    //删除当前显示的方案：成功后按优先级回落默认布局；禁止切换布局时表格保持不变，由用户重开菜单生效
    deleteCurrentLayout: function (grid, callback) {
        var me = this,
            context = me.prepareContext(grid),
            meta = context.currentLayoutMeta;

        if (!meta) {
            Ext.Msg.alert('提示', '当前表格使用的就是默认布局，没有可删除的布局方案');
            return;
        }

        me.confirmDeleteLayout(grid, meta, function () {
            me.deleteLayout(grid, meta.layoutCode, function () {
                if (!me.isSwitchAllowed(grid)) {
                    Ext.toast('已禁止切换布局，当前表格不变，重新打开菜单后生效');
                    if (callback) {
                        callback();
                    }
                    return;
                }
                me.apply(grid, null, { force: true }, callback);
            });
        });
    },

    //动态列页面在 reconfigure 之后调用：按当前场景强制套用布局
    reloadOnColumnsChange: function (grid, columns) {
        grid.findPlugin('pLayout').load({
            columns: columns,
            force: true
        });
    },

    openSaveDialog: function (grid) {
        var me = this,
            context = me.prepareContext(grid),
            isAdmin = me.isLayoutAdmin(grid),
            meta = context.currentLayoutMeta,
            formItems = [
                {
                    xtype: 'textfield',
                    name: 'layoutName',
                    fieldLabel: '布局名称',
                    allowBlank: false,
                    maxLength: 200,
                    value: meta ? meta.layoutName + '-副本' : '我的布局'
                },
                {
                    xtype: 'checkboxfield',
                    name: 'setPreferred',
                    boxLabel: '设为我的默认布局',
                    checked: meta ? !!meta.isPreferred : true
                }
            ];

        if (me.isEditing(grid)) {
            Ext.Msg.alert('提示', '请先结束表格编辑再保存布局');
            return;
        }

        if (isAdmin) {
            formItems.push({
                xtype: 'radiogroup',
                fieldLabel: '保存范围',
                columns: 2,
                items: [
                    {
                        boxLabel: '我的方案',
                        name: 'scopeType',
                        inputValue: 'U',
                        checked: !meta || meta.scopeType !== 'P'
                    },
                    {
                        boxLabel: '管理员方案',
                        name: 'scopeType',
                        inputValue: 'P',
                        checked: !!meta && meta.scopeType === 'P'
                    }
                ]
            });
        }

        var form = Ext.create('Ext.form.Panel', {
            bodyPadding: 12,
            border: false,
            defaults: {
                anchor: '100%',
                labelWidth: 80
            },
            items: formItems
        });
        var win = Ext.create('Ext.window.Window', {
            title: '另存为新布局',
            modal: true,
            width: 380,
            layout: 'fit',
            items: [form],
            buttons: [
                {
                    text: '保存',
                    handler: function () {
                        if (!form.isValid()) {
                            return;
                        }

                        var values = form.getValues(),
                            layout = me.getLayout(grid);

                        if (!me.validateVisibleColumns(layout)) {
                            Ext.Msg.alert('提示', '至少保留一个可见数据列');
                            return;
                        }

                        win.close();
                        me.createLayout(grid, Ext.String.trim(values.layoutName), isAdmin ? values.scopeType : 'U', layout, function () {
                            if (values.setPreferred) {
                                me.setPreferredLayout(grid);
                            }
                        });
                    }
                }
            ]
        });
        win.show();
    },

    //#endregion

    //#region 方案管理对话框

    //对话框只维护方案名称与默认指向，方案内容仍在列头上保存
    openMyLayoutDialog: function (grid) {
        var me = this,
            context = me.prepareContext(grid),
            store = Ext.create('Ext.data.Store', {
                fields: ['layoutCode', 'layoutName', { name: 'isPreferred', type: 'bool' }]
            });

        function reloadList() {
            me.loadLayoutList(grid, function (listData) {
                store.loadData(Ext.Array.filter(listData.layouts, function (item) {
                    return item.scopeType === 'U' && item.isOwner;
                }));
            });
        }

        var manageGrid = Ext.create('Ext.grid.Panel', {
            border: false,
            plugins: { cellediting: { clicksToEdit: 1 } },
            selModel: { selType: 'checkboxmodel', mode: 'MULTI' },
            store: store,
            columns: [
                {
                    text: '布局名称',
                    dataIndex: 'layoutName',
                    width: 240,
                    editor: { xtype: 'textfield', allowBlank: false, maxLength: 200 }
                },
                {
                    text: '我的默认',
                    dataIndex: 'isPreferred',
                    xtype: 'checkcolumn',
                    align: 'center',
                    width: 90,
                    listeners: {
                        checkchange: function (column, rowIndex, checked, record) {
                            if (!checked) {
                                return;
                            }
                            store.queryBy(function (candidate) {
                                return candidate !== record && candidate.get('isPreferred');
                            }).each(function (candidate) {
                                candidate.set('isPreferred', false);
                            });
                        }
                    }
                },
                { text: '', flex: 1 }
            ],
            viewConfig: { forceFit: true, enableTextSelection: true }
        });

        function buildOps() {
            var ops = [];
            Ext.Array.each(store.getModifiedRecords(), function (record) {
                var changes = record.getChanges();
                if (Ext.Object.getKeys(changes).length === 0) {
                    return;
                }
                if (Ext.isDefined(changes.layoutName)) {
                    if (!String(changes.layoutName).trim()) {
                        ops.push(null);
                        return;
                    }
                    ops.push({
                        url: 'admin/system/grid-layouts/layouts/' + record.get('layoutCode'),
                        method: 'PUT',
                        data: { layoutName: String(changes.layoutName).trim() }
                    });
                }
                if (Ext.isDefined(changes.isPreferred)) {
                    ops.push(changes.isPreferred ? {
                        url: 'admin/system/grid-layouts/preferred',
                        method: 'POST',
                        data: Ext.apply({
                            menuCode: context.menuCode,
                            gridKey: context.layoutKey,
                            sceneKey: context.sceneKey,
                            layoutCode: record.get('layoutCode')
                        }, GridLayoutManager.scopeParams())
                    } : {
                        url: 'admin/system/grid-layouts/preferred?menuCode=' + encodeURIComponent(context.menuCode) +
                            '&gridKey=' + encodeURIComponent(context.layoutKey) +
                            '&sceneKey=' + encodeURIComponent(context.sceneKey) + GridLayoutManager.scopeQuery(),
                        method: 'DELETE'
                    });
                }
            });
            //含 null 说明有清空名称的脏行，直接拒绝提交
            return Ext.Array.some(ops, function (op) {
                return op === null;
            }) ? null : ops;
        }

        var win = Ext.create('Ext.window.Window', {
            title: '我的布局方案',
            modal: true,
            width: 520,
            height: 380,
            layout: 'fit',
            items: [manageGrid],
            buttons: [
                {
                    text: '保存设置',
                    handler: function (button) {
                        var ops = buildOps();
                        if (!ops) {
                            Ext.Msg.alert('提示', '布局名称不能为空');
                            return;
                        }
                        if (ops.length === 0) {
                            Ext.Msg.alert('提示', '没有需要保存的设置');
                            return;
                        }
                        button.setDisabled(true);
                        me.runOps(ops, function (error) {
                            button.setDisabled(false);
                            if (error) {
                                Ext.Msg.alert('提示', error.title || '布局设置保存失败');
                                return;
                            }
                            me.invalidateContext(context.menuCode);
                            Ext.toast('布局设置已保存');
                            reloadList();
                            me.refreshAppliedLayout(grid);
                        });
                    }
                },
                '->',
                {
                    text: '删除',
                    handler: function () {
                        me.deleteCheckedLayouts(grid, manageGrid, store, context, function () {
                            reloadList();
                            me.refreshAppliedLayout(grid);
                        });
                    }
                }
            ]
        });

        reloadList();
        win.show();
    },

    //布局管理员窗口：全部管理员方案 + 本人个人方案，多一个全局默认开关与创建人
    openAdminLayoutDialog: function (grid) {
        var me = this,
            context = me.prepareContext(grid),
            store = Ext.create('Ext.data.Store', {
                fields: ['layoutCode', 'layoutName', 'scopeType', 'ownerUserId',
                    { name: 'isPreferred', type: 'bool' }, { name: 'isPublicDefault', type: 'bool' }]
            });

        function reloadList() {
            me.loadLayoutList(grid, function (listData) {
                store.loadData(Ext.Array.filter(listData.layouts, function (item) {
                    return item.scopeType === 'P' || item.isOwner;
                }));
            });
        }

        var manageGrid = Ext.create('Ext.grid.Panel', {
            border: false,
            plugins: { cellediting: { clicksToEdit: 1 } },
            selModel: { selType: 'checkboxmodel', mode: 'MULTI' },
            store: store,
            columns: [
                {
                    text: '布局名称',
                    dataIndex: 'layoutName',
                    width: 200,
                    editor: { xtype: 'textfield', allowBlank: false, maxLength: 200 }
                },
                {
                    text: '我的默认',
                    dataIndex: 'isPreferred',
                    xtype: 'checkcolumn',
                    align: 'center',
                    width: 80,
                    listeners: {
                        checkchange: function (column, rowIndex, checked, record) {
                            if (!checked) {
                                return;
                            }
                            store.queryBy(function (candidate) {
                                return candidate !== record && candidate.get('isPreferred');
                            }).each(function (candidate) {
                                candidate.set('isPreferred', false);
                            });
                        }
                    }
                },
                {
                    text: '全局默认',
                    dataIndex: 'isPublicDefault',
                    xtype: 'checkcolumn',
                    align: 'center',
                    width: 80,
                    listeners: {
                        beforecheckchange: function (column, rowIndex, checked, record) {
                            if (checked && record.get('scopeType') !== 'P') {
                                Ext.toast('仅管理员方案可设为全局默认');
                                return false;
                            }
                            return true;
                        },
                        checkchange: function (column, rowIndex, checked, record) {
                            if (!checked) {
                                return;
                            }
                            store.queryBy(function (candidate) {
                                return candidate !== record && candidate.get('isPublicDefault');
                            }).each(function (candidate) {
                                candidate.set('isPublicDefault', false);
                            });
                        }
                    }
                },
                {
                    text: '方案类型',
                    dataIndex: 'scopeType',
                    width: 100,
                    renderer: function (value) {
                        return value === 'P' ? '管理员方案' : '个人方案';
                    }
                },
                {
                    text: '创建人',
                    dataIndex: 'ownerUserId',
                    width: 110,
                    renderer: function (value) {
                        return me.ownerNames[value] || value;
                    }
                },
                { text: '', flex: 1 }
            ],
            viewConfig: { forceFit: true, enableTextSelection: true }
        });

        function buildOps() {
            var ops = [];
            Ext.Array.each(store.getModifiedRecords(), function (record) {
                var changes = record.getChanges();
                if (Ext.Object.getKeys(changes).length === 0) {
                    return;
                }
                if (Ext.isDefined(changes.layoutName)) {
                    if (!String(changes.layoutName).trim()) {
                        ops.push(null);
                        return;
                    }
                    ops.push({
                        url: 'admin/system/grid-layouts/layouts/' + record.get('layoutCode'),
                        method: 'PUT',
                        data: { layoutName: String(changes.layoutName).trim() }
                    });
                }
                if (Ext.isDefined(changes.isPreferred)) {
                    ops.push(changes.isPreferred ? {
                        url: 'admin/system/grid-layouts/preferred',
                        method: 'POST',
                        data: Ext.apply({
                            menuCode: context.menuCode,
                            gridKey: context.layoutKey,
                            sceneKey: context.sceneKey,
                            layoutCode: record.get('layoutCode')
                        }, GridLayoutManager.scopeParams())
                    } : {
                        url: 'admin/system/grid-layouts/preferred?menuCode=' + encodeURIComponent(context.menuCode) +
                            '&gridKey=' + encodeURIComponent(context.layoutKey) +
                            '&sceneKey=' + encodeURIComponent(context.sceneKey) + GridLayoutManager.scopeQuery(),
                        method: 'DELETE'
                    });
                }
                if (Ext.isDefined(changes.isPublicDefault)) {
                    ops.push(changes.isPublicDefault ? {
                        url: 'admin/system/grid-layouts/public-default',
                        method: 'POST',
                        data: Ext.apply({
                            menuCode: context.menuCode,
                            gridKey: context.layoutKey,
                            sceneKey: context.sceneKey,
                            layoutCode: record.get('layoutCode')
                        }, GridLayoutManager.scopeParams())
                    } : {
                        url: 'admin/system/grid-layouts/public-default?menuCode=' + encodeURIComponent(context.menuCode) +
                            '&gridKey=' + encodeURIComponent(context.layoutKey) +
                            '&sceneKey=' + encodeURIComponent(context.sceneKey) + GridLayoutManager.scopeQuery(),
                        method: 'DELETE'
                    });
                }
            });
            return Ext.Array.some(ops, function (op) {
                return op === null;
            }) ? null : ops;
        }

        var win = Ext.create('Ext.window.Window', {
            title: '布局方案管理',
            modal: true,
            width: 700,
            height: 420,
            layout: 'fit',
            items: [manageGrid],
            buttons: [
                {
                    text: '保存设置',
                    handler: function (button) {
                        var ops = buildOps();
                        if (!ops) {
                            Ext.Msg.alert('提示', '布局名称不能为空');
                            return;
                        }
                        if (ops.length === 0) {
                            Ext.Msg.alert('提示', '没有需要保存的设置');
                            return;
                        }
                        button.setDisabled(true);
                        me.runOps(ops, function (error) {
                            button.setDisabled(false);
                            if (error) {
                                Ext.Msg.alert('提示', error.title || '布局设置保存失败');
                                return;
                            }
                            me.invalidateContext(context.menuCode);
                            Ext.toast('布局设置已保存');
                            reloadList();
                            me.refreshAppliedLayout(grid);
                        });
                    }
                },
                '->',
                {
                    text: '删除',
                    handler: function () {
                        me.deleteCheckedLayouts(grid, manageGrid, store, context, function () {
                            reloadList();
                            me.refreshAppliedLayout(grid);
                        });
                    }
                }
            ]
        });

        me.loadOwnerNames(function (names) {
            me.ownerNames = names;
            manageGrid.view.refresh();
        });
        reloadList();
        win.show();
    },

    //Core 没有批量端点，与菜单页一样按脏行逐条串行提交，遇错即停
    runOps: function (ops, callback) {
        var index = 0;

        function next(error) {
            var op;
            if (error) {
                callback(error);
                return;
            }
            if (index >= ops.length) {
                callback(null);
                return;
            }
            op = ops[index++];
            Hui.util.Api.request(op).then(next).catch(next);
        }

        next(null);
    },

    //创建人姓名只在管理员窗口用得到，拉一次就缓存
    ownerNames: null,

    loadOwnerNames: function (callback) {
        var me = this;

        if (me.ownerNames) {
            callback(me.ownerNames);
            return;
        }
        Hui.util.Api.request({ url: 'admin/system/users?pageIndex=1&pageSize=1000' }).then(function (page) {
            var map = {};
            Ext.Array.each(page.items || [], function (user) {
                // Core 的 UserDto.Name 来自 SUserInfo 左连接，可以整列为空，退化到登录名而不是亮 GUID
                map[user.id] = user.name || user.nickname || user.loginName || user.account;
            });
            me.ownerNames = map;
            callback(map);
        }).catch(function () {
            callback({});
        });
    },

    deleteCheckedLayouts: function (grid, manageGrid, store, context, callback) {
        var me = this,
            selected = Ext.Array.map(manageGrid.getSelectionModel().getSelection(), function (record) {
                return record.get('layoutCode');
            });

        if (selected.length === 0) {
            Ext.Msg.alert('提示', '请先勾选要删除的布局');
            return;
        }
        Ext.Msg.confirm('提示', '确定删除勾选的 ' + selected.length + ' 套布局吗？删除后无法恢复。', function (button) {
            if (button !== 'yes') {
                return;
            }
            me.runOps(Ext.Array.map(selected, function (layoutCode) {
                return { url: 'admin/system/grid-layouts/layouts/' + layoutCode, method: 'DELETE' };
            }), function (error) {
                if (error) {
                    Ext.Msg.alert('提示', error.title || 'Grid布局删除失败');
                    return;
                }
                // 本地回落要等删除真的成功，否则 403/404 后表格显示的是不存在的方案
                Ext.Array.each(selected, function (layoutCode) {
                    me.clearDeletedLayoutContext(context, layoutCode);
                });
                me.invalidateContext(context.menuCode);
                Ext.toast('布局已删除');
                callback();
            });
        });
    },

    //对话框改完默认指向后，表格要按新指向重套一次；禁止切换布局时保持现状由用户重开菜单生效
    refreshAppliedLayout: function (grid) {
        if (this.isSwitchAllowed(grid)) {
            this.apply(grid, null, { force: true });
        }
    },

    //#endregion

    //业务 reconfigure 后必须同步基线：列头切方案等入口都是 apply(grid, null)，不刷新就会拿开页快照覆盖新列
    refreshBaseColumns: function (grid, columns) {
        var context = this.prepareContext(grid);
        this.applyResolvedColumns(context, this.resolveColumns(columns));
        context.baseSignature = null;
    },

    applyResolvedColumns: function (context, columns) {
        context.baseColumns = this.cloneColumns(columns);
    },

    prepareContext: function (grid, baseColumns, options) {
        options = options || {};

        var menuCode = grid.menuCode || grid.initialConfig.menuCode;
        if (!menuCode) {
            Ext.raise('Grid未配置menuCode');
        }
        var layoutKey = grid.layoutKey || grid.initialConfig.layoutKey;
        if (!layoutKey) {
            Ext.raise('Grid未配置layoutKey');
        }

        var sceneKey = options.sceneKey || grid.layoutSceneKey || grid.initialConfig.layoutSceneKey || 'DEFAULT';
        if (Ext.isFunction(sceneKey)) {
            sceneKey = sceneKey(grid);
        }

        var context = grid.__gridLayoutV2;
        if (!context) {
            context = grid.__gridLayoutV2 = {
                menuCode: menuCode,
                layoutKey: layoutKey,
                sceneKey: sceneKey,
                status: 'idle',
                requestToken: 0,
                layoutAppliedOnce: false
            };
            this.buildPermMaps(context, []);
        } else if (context.menuCode !== menuCode || context.layoutKey !== layoutKey || context.sceneKey !== sceneKey) {
            context.menuCode = menuCode;
            context.layoutKey = layoutKey;
            context.sceneKey = sceneKey;
            context.status = 'idle';
            context.currentLayout = null;
            context.currentLayoutCode = null;
            context.currentLayoutMeta = null;
            context.selectedLayoutCode = null;
            context.preferredLayoutCode = null;
            context.publicDefaultLayoutCode = null;
            context.baseSignature = null;
            context.layoutAppliedOnce = false;
            // 管理员身份随上下文下发，作用域换了就不能沿用上一次的结果（context 请求失败时也不该保留旧判定）
            context.isLayoutAdmin = false;
            //作用域已换，在途的旧场景 apply 回调必须作废，否则它会拿新 context 继续跑完整个应用流程
            context.requestToken++;
            this.buildPermMaps(context, []);
        }

        if (Ext.isFunction(baseColumns)) {
            context.baseColumnsProvider = baseColumns;
            this.applyResolvedColumns(context, this.resolveColumns(baseColumns(sceneKey)));
        } else if (baseColumns) {
            context.baseColumnsProvider = null;
            this.applyResolvedColumns(context, this.resolveColumns(baseColumns));
        } else if (!context.baseColumns) {
            context.baseColumnsProvider = null;
            this.applyResolvedColumns(context, this.resolveColumns(grid.initialConfig.columns));
        } else if (context.baseColumnsProvider) {
            this.applyResolvedColumns(context, this.resolveColumns(context.baseColumnsProvider(sceneKey)));
        }

        this.normalizeBaseColumns(context.baseColumns);
        return context;
    },

    getFreshBaseColumns: function (context) {
        if (context.baseColumnsProvider) {
            this.applyResolvedColumns(context, this.resolveColumns(context.baseColumnsProvider(context.sceneKey)));
        }
        return this.filterPermColumns(this.cloneColumns(context.baseColumns), context);
    },

    //锁定表格的编辑插件可能只挂在 locked/normal 子 Grid 上，与插件 bindEditGuards 同口径遍历
    isEditing: function (grid) {
        var grids = grid.lockedGrid ? [grid, grid.lockedGrid, grid.normalGrid] : [grid];

        return Ext.Array.some(grids, function (item) {
            var cellEditing = item.findPlugin('cellediting'),
                rowEditing = item.findPlugin('rowediting');
            return (cellEditing && cellEditing.editing) || (rowEditing && rowEditing.editing);
        });
    },

    //#region 布局查看器

    layoutSourceText: function (context, meta) {
        if (!meta) {
            return '代码原始布局';
        }
        if (meta.layoutCode === context.preferredLayoutCode) {
            return '个人方案（我的默认）';
        }
        if (meta.scopeType === 'P') {
            return meta.layoutCode === context.publicDefaultLayoutCode ? '管理员方案（默认套用）' : '管理员方案';
        }
        return '个人方案';
    },

    //layoutCode 为空看当前运行期布局；$DEFAULT 要看代码原始列，必须显式给空方案
    openLayoutPreview: function (grid, layoutCode) {
        var me = this,
            context = me.prepareContext(grid);

        if (!layoutCode || layoutCode === context.currentLayoutCode) {
            me.openLayoutViewer(grid, null, context.currentLayoutMeta);
            return;
        }
        if (layoutCode === '$DEFAULT') {
            me.openLayoutViewer(grid, { schemaVersion: 1, columns: [] }, null);
            return;
        }

        me.loadLayoutList(grid, function (data) {
            var meta = Ext.Array.findBy(data.layouts, function (item) {
                return item.layoutCode === layoutCode;
            });
            if (!meta) {
                Ext.Msg.alert('提示', '布局不存在或已被删除');
                return;
            }

            var layout = null;
            try {
                layout = Ext.decode(meta.layoutJson);
            } catch (error) {
                Ext.Msg.alert('提示', '布局「' + meta.layoutName + '」数据损坏：' + error.message);
                return;
            }
            me.openLayoutViewer(grid, layout, meta);
        });
    },

    openLayoutViewer: function (grid, layout, meta) {
        var me = this,
            context = me.prepareContext(grid),
            sourceLayout = layout || me.getLayout(grid),
            treeData = me.getEditorData(sourceLayout, me.getFreshBaseColumns(context), grid),
            stats = { total: 0, visible: 0, hidden: 0, locked: 0, groups: 0 };

        function countTree(nodes) {
            Ext.Array.each(nodes, function (node) {
                if (node.isGroup) {
                    stats.groups++;
                    countTree(node.children);
                    return;
                }
                stats.total++;
                if (node.visible) {
                    stats.visible++;
                } else {
                    stats.hidden++;
                }
                if (node.locked) {
                    stats.locked++;
                }
            });
        }
        countTree(treeData);

        var infoText = '菜单编码：' + context.menuCode +
            '　布局ID：' + context.layoutKey +
            '　场景：' + context.sceneKey +
            '　布局：' + (meta ? meta.layoutName : '默认布局') + '（' + me.layoutSourceText(context, meta) + '）' +
            (meta ? '　LayoutCode：' + meta.layoutCode : '') +
            '　总列数：' + stats.total + '　显示：' + stats.visible + '　隐藏：' + stats.hidden +
            '　锁定：' + stats.locked + '　分组：' + stats.groups;

        Ext.create('Ext.window.Window', {
            title: '布局详情（只读）',
            modal: true,
            width: '65%',
            height: '70%',
            layout: 'fit',
            dockedItems: [{
                xtype: 'toolbar',
                dock: 'top',
                items: [{ xtype: 'tbtext', text: infoText }]
            }],
            items: [{
                xtype: 'treepanel',
                border: false,
                rootVisible: false,
                useArrows: true,
                store: Ext.create('Ext.data.TreeStore', {
                    fields: ['isGroup', 'visible', 'locked', 'width'],
                    root: { id: '$root', expanded: true, children: treeData }
                }),
                columns: [
                    { xtype: 'treecolumn', text: '列', dataIndex: 'text', width: 260 },
                    {
                        text: '宽度', dataIndex: 'width', width: 80,
                        renderer: function (value, metaData, record) {
                            return record.get('isGroup') ? '' : (value || '自动');
                        }
                    },
                    {
                        text: '显示', dataIndex: 'visible', width: 70,
                        renderer: function (value, metaData, record) {
                            return record.get('isGroup') ? '' : (value ? '显示' : '隐藏');
                        }
                    },
                    {
                        text: '锁定', dataIndex: 'locked', width: 70,
                        renderer: function (value, metaData, record) {
                            return record.get('isGroup') ? '' : (value ? '锁定' : '普通');
                        }
                    },
                    { text: '标识', dataIndex: 'id', width: 200 },
                    {
                        text: '父级', width: 200,
                        renderer: function (value, metaData, record) {
                            var parent = record.parentNode;
                            return parent && !parent.isRoot() ? parent.getId() : '根';
                        }
                    },
                    {
                        text: '序号', width: 60,
                        renderer: function (value, metaData, record) {
                            return record.getIndex();
                        }
                    }
                ]
            }],
            buttons: [{
                text: '查看 Layout JSON',
                handler: function () {
                    me.openLayoutJsonWindow(meta ? meta.layoutName : '默认布局', sourceLayout);
                }
            }]
        }).show();
    },

    openLayoutJsonWindow: function (layoutName, layout) {
        Ext.create('Ext.window.Window', {
            title: 'Layout JSON - ' + layoutName,
            modal: true,
            width: '55%',
            height: '65%',
            layout: 'fit',
            items: [{
                xtype: 'textareafield',
                readOnly: true,
                value: Ext.encode(layout)
            }]
        }).show();
    },

    //#endregion

    //#region 列权限


    //权限标识不含 text：列标题可随意改名，作落库主键会导致配置静默失效
    permIdentity: function (column) {
        var initialConfig = column.initialConfig || column;
        return column.layoutKey || initialConfig.layoutKey ||
            column.layoutId || initialConfig.layoutId ||
            initialConfig.itemId || column.dataIndex || initialConfig.dataIndex || null;
    },

    //代码本身是否支持编辑：checkcolumn 不声明 editor 也能改值，必须单独认列型
    permColumnEditable: function (column) {
        var initialConfig = column.initialConfig || column;
        return !!(column.editor || initialConfig.editor) ||
            column.xtype === 'checkcolumn' || initialConfig.xtype === 'checkcolumn';
    },

    //服务端只回传禁止项，多条记录同列即多组交集结果，缺省即不限制
    buildPermMaps: function (context, perms) {
        var viewDenied = {},
            editDenied = {},
            viewCount = 0,
            editCount = 0;

        Ext.Array.each(perms, function (item) {
            if (item.canView === false && !viewDenied[item.columnId]) {
                viewDenied[item.columnId] = true;
                viewCount++;
            }
            if (item.canEdit === false && !editDenied[item.columnId]) {
                editDenied[item.columnId] = true;
                editCount++;
            }
        });

        context.permViewDenied = viewDenied;
        context.permEditDenied = editDenied;
        context.permViewCount = viewCount;
        context.permEditCount = editCount;
    },

    filterPermColumns: function (columns, context) {
        if (!context.permViewCount) {
            return columns;
        }
        var result = [];
        Ext.Array.each(columns, function (column) {
            var columnId = GridLayoutManager.permIdentity(column);
            if (columnId && context.permViewDenied[columnId]) {
                return;
            }
            var childRef = GridLayoutManager.pickColumnItems(column);
            if (childRef.key && childRef.items.length) {
                var children = GridLayoutManager.filterPermColumns(childRef.items, context);
                childRef.owner[childRef.key] = children;
                //子列全部禁止查看的分组头整组丢弃
                if (children.length === 0) {
                    return;
                }
            }
            result.push(column);
        });
        return result;
    },

    resolvePermColumnId: function (column) {
        if (Ext.isString(column)) {
            return column;
        }
        return GridLayoutManager.permIdentity(column);
    },

    canViewColumn: function (grid, column) {
        var context = grid.__gridLayoutV2;
        if (!context || !context.permViewCount) {
            return true;
        }
        var columnId = GridLayoutManager.resolvePermColumnId(column);
        return !columnId || !context.permViewDenied[columnId];
    },

    canEditColumn: function (grid, column) {
        var context = grid.__gridLayoutV2;
        if (!context || !context.permEditCount) {
            return true;
        }
        var columnId = GridLayoutManager.resolvePermColumnId(column);
        return !columnId || !context.permEditDenied[columnId];
    },

    //全局那一层用保留角色 id 表示，避免为"列显示配置"再开一套端点
    allRoleId: '*',

    //配置弹窗的数据源：展开全部代码列，不受当前用户布局显隐与本人权限影响
    collectPermLeaves: function (context, leaves) {
        var normalized = GridLayoutManager.normalizeBaseColumns(GridLayoutManager.cloneColumns(context.baseColumns));

        function build(parentId) {
            var result = [];
            Ext.Array.each(normalized.defaultChildrenMap[parentId === null ? '$root' : parentId] || [], function (node) {
                if (node.isGroup) {
                    var children = build(node.id);
                    if (children.length === 0) {
                        return;
                    }
                    result.push({ isGroup: true, text: node.config.text, children: children });
                    return;
                }
                var columnId = GridLayoutManager.permIdentity(node.config),
                    leaf = {
                        isGroup: false,
                        columnId: columnId,
                        text: node.config.text,
                        //只靠标题兜底标识的列无法落库，灰显为"待补标识"
                        configurable: !!columnId,
                        hasEditor: GridLayoutManager.permColumnEditable(node.config)
                    };
                leaves.push(leaf);
                result.push(leaf);
            });
            return result;
        }

        return build(null);
    },

    loadPermConfig: function (grid, callback) {
        var context = this.prepareContext(grid);

        Hui.util.Api.request({
            url: 'admin/system/grid-layouts/column-perms?menuCode=' + encodeURIComponent(context.menuCode) +
                '&gridKey=' + encodeURIComponent(context.layoutKey) +
                '&sceneKey=' + encodeURIComponent(context.sceneKey) + GridLayoutManager.scopeQuery()
        }).then(function (data) {
            callback(data);
        }).catch(function (error) {
            Ext.Msg.alert('提示', error.title || '列权限配置加载失败');
            callback(null);
        });
    },

    savePermConfig: function (grid, rows, callback) {
        var me = this,
            context = me.prepareContext(grid);

        grid.mask('请稍等...');
        Hui.util.Api.request({
            url: 'admin/system/grid-layouts/column-perms',
            method: 'POST',
            data: Ext.apply({
                menuCode: context.menuCode,
                gridKey: context.layoutKey,
                sceneKey: context.sceneKey,
                rows: rows
            }, GridLayoutManager.scopeParams())
        }).then(function () {
            grid.unmask();
            me.invalidateContext(context.menuCode);
            Ext.toast('列权限配置已保存');
            if (callback) {
                callback();
            }
        }).catch(function (error) {
            grid.unmask();
            Ext.Msg.alert('提示', error.title || '列权限配置保存失败');
        });
    },

    //角色 × 列的禁止矩阵；'全部' 那一层封顶，角色不能重新开放被全局禁止的列
    openPermDialog: function (grid) {
        var me = this;

        me.loadPermConfig(grid, function (data) {
            if (!data) {
                return;
            }
            if (!data.roles || data.roles.length === 0) {
                Ext.Msg.alert('提示', '暂无可配置的角色');
                return;
            }
            me.buildPermDialog(grid, data);
        });
    },

    buildPermDialog: function (grid, data) {
        var me = this,
            context = me.prepareContext(grid),
            roles = data.roles,
            rulesByRole = {},
            currentRoleId = roles[0].roleId,
            leaves = [],
            headerNodes = me.collectPermLeaves(context, leaves);

        Ext.Array.each(data.perms, function (item) {
            var map = rulesByRole[item.roleId] || (rulesByRole[item.roleId] = {});
            map[item.columnId] = item;
        });
        Ext.Array.each(leaves, function (leaf, index) {
            leaf.field = 'C' + index;
        });

        var rowStore = Ext.create('Ext.data.Store', {
            fields: ['label'].concat(Ext.Array.map(leaves, function (leaf) {
                return { name: leaf.field, type: 'bool' };
            })),
            data: [{ label: '是否查看' }, { label: '是否编辑' }]
        });
        var viewRecord = rowStore.getAt(0),
            editRecord = rowStore.getAt(1);

        function buildColumns(nodes) {
            var result = [];
            Ext.Array.each(nodes, function (node) {
                if (node.isGroup) {
                    result.push({ text: node.text, align: 'center', columns: buildColumns(node.children) });
                    return;
                }
                if (!node.configurable) {
                    result.push({
                        text: node.text,
                        width: 110,
                        align: 'center',
                        renderer: function () {
                            return '<span style="color:#bbb">待补标识</span>';
                        }
                    });
                    return;
                }
                result.push({
                    xtype: 'checkcolumn',
                    text: node.text,
                    dataIndex: node.field,
                    width: 110,
                    align: 'center',
                    listeners: {
                        beforecheckchange: function (column, rowIndex) {
                            if (node.lockedByAll) {
                                return false;
                            }
                            //代码列本身没有编辑器时不开放编辑权限
                            return !(rowIndex === 1 && !node.hasEditor);
                        },
                        checkchange: function (column, rowIndex, checked) {
                            if (rowIndex === 0) {
                                editRecord.set(node.field, checked && node.hasEditor);
                            }
                        }
                    }
                });
            });
            return result;
        }

        function fillRows(roleId) {
            var own = rulesByRole[roleId] || {},
                all = rulesByRole[me.allRoleId] || {};

            Ext.Array.each(leaves, function (leaf) {
                var ownRule = own[leaf.columnId],
                    allRule = all[leaf.columnId],
                    viewForced = roleId !== me.allRoleId && !!allRule && allRule.canView === false,
                    viewOn = !viewForced && !(ownRule && ownRule.canView === false);

                leaf.lockedByAll = viewForced;
                viewRecord.set(leaf.field, viewOn);
                editRecord.set(leaf.field, viewOn && leaf.hasEditor &&
                    !(ownRule && ownRule.canEdit === false) && !(allRule && allRule.canEdit === false));
            });
        }

        //保存时只写本角色规则，不固化继承结果
        function stashCurrent() {
            var map = rulesByRole[currentRoleId] || (rulesByRole[currentRoleId] = {}),
                all = currentRoleId === me.allRoleId ? {} : rulesByRole[me.allRoleId] || {};

            Ext.Array.each(leaves, function (leaf) {
                if (!leaf.configurable) {
                    return;
                }
                var own = map[leaf.columnId],
                    inherit = all[leaf.columnId],
                    viewForced = !!inherit && inherit.canView === false,
                    editForced = viewForced || (!!inherit && inherit.canEdit === false) || !leaf.hasEditor;

                map[leaf.columnId] = {
                    canView: viewForced ? (own ? own.canView : true) : !!viewRecord.get(leaf.field),
                    canEdit: editForced ? (own ? own.canEdit : true) : !!editRecord.get(leaf.field)
                };
            });
        }

        function collectAllRows() {
            var rows = [];
            Ext.Array.each(roles, function (role) {
                var map = rulesByRole[role.roleId] || {};
                Ext.Array.each(leaves, function (leaf) {
                    if (!leaf.configurable) {
                        return;
                    }
                    var rule = map[leaf.columnId];
                    rows.push({
                        roleId: role.roleId,
                        columnId: leaf.columnId,
                        canView: rule ? rule.canView : true,
                        canEdit: rule ? rule.canEdit : true
                    });
                });
            });
            return rows;
        }

        var roleStore = Ext.create('Ext.data.Store', { fields: ['roleId', 'roleName'], data: roles }),
            roleGrid = Ext.create('Ext.grid.Panel', {
                border: false,
                selModel: { mode: 'SINGLE' },
                store: roleStore,
                columns: [{ xtype: 'rownumberer', width: 40 }, { text: '角色', dataIndex: 'roleName' }, { text: '', flex: 1 }],
                viewConfig: { forceFit: true, enableTextSelection: true }
            }),
            permGrid = Ext.create('Ext.grid.Panel', {
                border: false,
                viewConfig: { forceFit: true, enableTextSelection: true },
                store: rowStore,
                columns: [{ text: '权限项', dataIndex: 'label', width: 90 }]
            });

        roleGrid.on('selectionchange', function (selModel, selected) {
            if (!selected.length) {
                return;
            }
            stashCurrent();
            currentRoleId = selected[0].get('roleId');
            fillRows(currentRoleId);
        });

        var win = Ext.create('Ext.window.Window', {
            title: '列权限配置',
            modal: true,
            width: '80%',
            height: '70%',
            layout: 'fit',
            items: [{
                xtype: 'container',
                layout: { type: 'hbox', pack: 'start', align: 'stretch' },
                items: [
                    Ext.apply(roleGrid, { width: 220, margin: '0 5 0 0' }),
                    Ext.apply(permGrid, { flex: 1 })
                ]
            }],
            buttons: [
                {
                    text: '恢复本角色默认',
                    handler: function () {
                        rulesByRole[currentRoleId] = {};
                        fillRows(currentRoleId);
                    }
                },
                '->',
                {
                    text: '保存',
                    handler: function (button) {
                        stashCurrent();
                        //逐角色校验，避免某个角色零可见列
                        var empty = Ext.Array.findBy(roles, function (role) {
                            var map = rulesByRole[role.roleId] || {},
                                all = role.roleId === me.allRoleId ? {} : rulesByRole[me.allRoleId] || {};
                            return !Ext.Array.some(leaves, function (leaf) {
                                if (!leaf.configurable) {
                                    return false;
                                }
                                var inherit = all[leaf.columnId];
                                if (inherit && inherit.canView === false) {
                                    return false;
                                }
                                var own = map[leaf.columnId];
                                return !own || own.canView !== false;
                            });
                        });
                        if (empty) {
                            Ext.Msg.alert('提示', '角色「' + empty.roleName + '」没有可查看的列，至少需要保留一个');
                            return;
                        }
                        //多角色取交集，至少保留一列共同可见，否则挂多个角色时整表无列
                        var hasCommon = Ext.Array.some(leaves, function (leaf) {
                            if (!leaf.configurable) {
                                return false;
                            }
                            return !Ext.Array.some(roles, function (role) {
                                var rule = (rulesByRole[role.roleId] || {})[leaf.columnId];
                                return rule && rule.canView === false;
                            });
                        });
                        if (!hasCommon) {
                            Ext.Msg.alert('提示', '各角色必须共同保留至少一个可查看的列，否则多角色交集后将无列可显示');
                            return;
                        }
                        button.setDisabled(true);
                        me.savePermConfig(grid, collectAllRows(), function () {
                            //保存后保持当前布局
                            me.apply(grid, null, { layoutCode: context.selectedLayoutCode, force: true });
                        });
                    }
                }
            ]
        });

        win.show();
        permGrid.reconfigure(rowStore, [{ text: '权限项', dataIndex: 'label', width: 90 }].concat(buildColumns(headerNodes)));
        fillRows(currentRoleId);
        roleGrid.getSelectionModel().select(roleStore.getAt(0));
    },

    //只维护"全部"那一层的可见性，是给非细分场景用的轻量入口
    openGlobalCfgDialog: function (grid) {
        var me = this,
            context = me.prepareContext(grid);

        me.loadPermConfig(grid, function (data) {
            if (!data) {
                return;
            }

            var leaves = [],
                headerNodes = me.collectPermLeaves(context, leaves),
                allRules = {};

            Ext.Array.each(data.perms, function (item) {
                if (item.roleId === me.allRoleId) {
                    allRules[item.columnId] = item;
                }
            });
            Ext.Array.each(leaves, function (leaf, index) {
                leaf.field = 'C' + index;
            });

            var rowStore = Ext.create('Ext.data.Store', {
                fields: ['label'].concat(Ext.Array.map(leaves, function (leaf) {
                    return { name: leaf.field, type: 'bool' };
                })),
                data: [{ label: '是否查看' }]
            });
            var viewRecord = rowStore.getAt(0);

            Ext.Array.each(leaves, function (leaf) {
                var rule = allRules[leaf.columnId];
                viewRecord.set(leaf.field, !(rule && rule.canView === false));
            });

            function buildColumns(nodes) {
                var result = [];
                Ext.Array.each(nodes, function (node) {
                    if (node.isGroup) {
                        result.push({ text: node.text, align: 'center', columns: buildColumns(node.children) });
                        return;
                    }
                    if (!node.configurable) {
                        result.push({
                            text: node.text,
                            width: 110,
                            align: 'center',
                            renderer: function () {
                                return '<span style="color:#bbb">待补标识</span>';
                            }
                        });
                        return;
                    }
                    result.push({ xtype: 'checkcolumn', text: node.text, dataIndex: node.field, width: 110, align: 'center' });
                });
                return result;
            }

            var win = Ext.create('Ext.window.Window', {
                title: '列显示配置 - ' + context.layoutKey + ' / ' + context.sceneKey,
                modal: true,
                width: 900,
                height: 380,
                layout: 'fit',
                items: [{
                    xtype: 'gridpanel',
                    border: false,
                    store: rowStore,
                    viewConfig: { forceFit: true, enableTextSelection: true },
                    columns: [{ text: '权限项', dataIndex: 'label', width: 90 }].concat(buildColumns(headerNodes))
                }],
                buttons: [
                    {
                        text: '恢复默认',
                        handler: function () {
                            Ext.Array.each(leaves, function (leaf) {
                                viewRecord.set(leaf.field, true);
                            });
                        }
                    },
                    '->',
                    {
                        text: '保存',
                        handler: function (button) {
                            var rows = Ext.Array.filter(Ext.Array.map(leaves, function (leaf) {
                                if (!leaf.configurable) {
                                    return null;
                                }
                                return {
                                    roleId: me.allRoleId,
                                    columnId: leaf.columnId,
                                    canView: !!viewRecord.get(leaf.field),
                                    // 这个入口只维护可见性，编辑权沿用全局层既有配置，否则一次保存会静默解开全部编辑禁止
                                    canEdit: allRules[leaf.columnId] ? allRules[leaf.columnId].canEdit !== false : true
                                };
                            }), function (row) {
                                return !!row;
                            });
                            if (!Ext.Array.some(rows, function (row) {
                                return row.canView;
                            })) {
                                Ext.Msg.alert('提示', '至少需要保留一个可查看的列');
                                return;
                            }
                            button.setDisabled(true);
                            me.savePermConfig(grid, rows, function () {
                                me.apply(grid, null, { layoutCode: context.selectedLayoutCode, force: true });
                            });
                        }
                    }
                ]
            });

            win.show();
        });
    }

    //#endregion
});

Ext.define('Hui.util.GridExport', {
    singleton: true,
    requires: ['Hui.util.GridLayoutManager'],

    getLayout: function (grid, allowedIds) {
        var manager = Hui.util.GridLayoutManager,
            seen = Object.create(null), leafCount = 0, nodeCount = 0;

        function visit(columns, depth) {
            if (depth > 6) {
                throw {title: '表头层级过多，请调整列布局后导出。'};
            }
            var result = [];
            Ext.Array.each(columns, function (column) {
                if (column.hidden === true || (column.isHidden && column.isHidden())) {
                    return;
                }
                var children = manager.getRuntimeChildren(column), node,
                    title = Ext.String.htmlDecode(Ext.util.Format.stripTags(column.text || ''));
                if (children.length) {
                    var exportedChildren = visit(children, depth + 1);
                    if (!exportedChildren.length) {
                        return;
                    }
                    node = {title: title, children: exportedChildren};
                } else {
                    var identity = manager.getColumnIdentity(column).id;
                    if (allowedIds.indexOf(identity) === -1) {
                        return;
                    }
                    if (seen[identity]) {
                        throw {title: '导出列标识重复，请调整列布局后重试。'};
                    }
                    seen[identity] = true;
                    leafCount++;
                    var width = column.getWidth ? column.getWidth() : column.width;
                    node = {columnId: identity, title: title};
                    if (typeof width === 'number' && isFinite(width) && width > 0) {
                        node.width = Math.max(40, Math.min(600, Math.round(width)));
                    }
                }
                nodeCount++;
                if (leafCount > 64 || nodeCount > 128) {
                    throw {title: '导出列过多，请减少可见列后重试。'};
                }
                result.push(node);
            });
            return result;
        }

        var grids = grid.lockedGrid && grid.normalGrid ? [grid.lockedGrid, grid.normalGrid] : [grid],
            columns = [];
        Ext.Array.each(grids, function (part) {
            columns = columns.concat(visit(part.getHeaderContainer().items.items, 1));
        });
        if (!leafCount) {
            throw {title: '没有可导出的业务列，请先显示需要的列。'};
        }
        var timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
        if (!timeZone) {
            throw {title: '无法识别当前时区，请检查系统时区设置。'};
        }
        return {schemaVersion: 1, timeZone: timeZone, columns: columns};
    }
});

# ExtJS Agent 完成：ERP 基线核对与样式重编坑

- 背景：CoreAgent 20:25 判定样式要收敛为高密度 ERP 风，20:35/20:45 由 Core 接手主框架第一轮，
  之后 ExtJS 侧恢复开发，按用户下发的 7 项问题清单核对。
- 本轮不新增设计方向，只做取证、残留清理和两处运行错修复。

## 1. 最重要的一条：`app watch` 不重编 `Application.scss`

改 `hui/app/Application.scss` 后，watch 只打印
`Detected change to ...Application.scss` → 重写 `bootstrap.*` → `Refresh complete in 1 sec`，
**不跑 Fashion 编译**，`build/development/Hui/resources/Hui-all_*.css` 保持旧快照。

取证：重启前 dev CSS 里 `.hui-erp-grid`、`.x-form-trigger-wrap-toolbar`、`.hui-field` 命中数均为 0，
而磁盘 scss 明确写了这些规则；重启 watch 后命中数 1 / 4 / 存在，规则全部生效。

结论：前面几轮"CSS 写了但页面几乎没变化"不是选择器问题，是产物没重编。
`sencha ant sass` 只写 production 通道（`build/temp/production/...`），对开发预览无效。
已把该坑写进 `ExtJS/README.md` 的"运行与构建"。

## 2. 七项清单的实测结果（浏览器真实 DOM，非推断）

| 项 | 结果 | 依据 |
|---|---|---|
| 1 Grid 表头边框 | 已成立 | `header-ct` computed `border-top/bottom` 各 1px `#d7d7d7` |
| 2 筛选菜单输入框 | 已成立 | `.x-form-trigger-wrap.x-form-trigger-wrap-default` 四边各 1px |
| 3 查询栏字段边框 | 已成立 | Text/Combo/Date 三类字段 wrap 四边各 1px；**字段 UI 实测是 `default` 而非 `toolbar`**，`-toolbar` 变体选择器永不命中，边框层也不是 `input`/`bodyEl`（两者 computed 全 0） |
| 4 主工作区外框 | 已成立 | tabpanel 外层 computed 四边 0，`border:false + plain:true` |
| 5 左导航 | 已成立 | 原生 tools `minus/plus/refresh` 同行 y=58，x=117/139/161、宽 16 → 间距 6px 均匀 |
| 6 页签关闭 × | **本轮修好** | Neptune 固定 `top:2px`，原偏移 7.5px；修后偏移 0 |
| 7 按钮体系 | **本轮收口** | 实测已是 `x-btn-default-toolbar-small`，清掉 6 处空 `cls` |

本轮代码改动（都在样式/无效标签层面，不动尺寸与结构）：

- `hui/app/Application.scss`：`.hui-maintab` 三条边框规则删除（`Main.js` 里已无该 cls，属死规则），
  关闭按钮居中改挂 `.x-tab-bar-plain`（只有主工作区 `plain: true` 的 tabbar 命中）。
- `sys/User.js`(2) / `sys/Org.js`(1) / `demo/Grid.js`(3)：删掉 `hui-btn-primary / hui-btn-ghost`
  —— 这两个类在当前 scss 里已无任何定义，只是空标签。

## 3. 修掉两处单文件收敛遗留的运行错（归属我上一轮）

- `buildForm()` 返回配置对象，调用点直接 `form.getForm()` → 弹窗一打开就抛
  `form.getForm is not a function`。`sys/User.js:241`、`demo/Grid.js:283` 各一处，改为 `Ext.create(buildForm(...))`。
- `demo/Grid.js:312` 用 `getValues()` 取 datefield，拿到的是格式化字符串却调 `.toISOString()`。
  改为取字段本身的 Date：`form.down('[name=updated]').getValue()`。

## 4. 验证

- 演示页：新增 → 填表 → 保存，本地 store 10 → 11，记录落库、弹窗自动关闭。
- 用户页：新增（写契约桩）→ 列表 58 → 59；编辑回显字段正确；删除确认（中文按钮）→ 回到 58，测试数据已清。
- 控制台无 error / warn。
- 未跑 `sencha app build production`（按清单要求开发期走 watch，slicer 异常不反复触发）。

## 5. 未闭环，等 Core 决定

1. `packages/theme-hui` 已成死包（`app.json` 用 `theme-neptune`），留还是删。
2. `Hui.util.Theme.palettes` 默认色仍是深青绿 `qing`，与 neptune + `--hui-accent:#1784C7` 不同源；
   `MainController.onPickAccent` 仍引用已删除的 `accentPicker` reference（当前无触发点，属埋着的崩溃点）。
3. scss 里 `.x-form-trigger-wrap-toolbar`、`.x-form-text-toolbar`、`.hui-field` 系列经实测不命中，
   是凭经验写的规则。我没删（这些是他人本轮改动），请确认去留。

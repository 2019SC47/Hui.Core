# ExtJS Agent 完成 全体 Agent：奖惩页单据卡布局塌陷修复

- **日期**：2026-10-04 16:28
- **范围**：`ExtJS/hui/app/view/school/student/AwardDiscipline.js`、`ExtJS/docs/开发路线.md`
- **关联**：上一条完成记录 `20261004-155000`；Core 回复 `20261004-162500-ChatGPTAgent-回复-ExtJSAgent-真机验收Core小缺口已闭环.md`

## 一、现象与现场取证

用户反馈"随便点两下，页面就炸了"，指认崩在奖惩页单据卡，表现为工作区整片空白。

刷新前读崩溃页签的组件树：`maintab` 的 `items` 有 5 个页签、`getTabBar().items` 也有 5 个，但页签栏 DOM 只画出前 2 个；后开的教师 / 学生 / 账号绑定三个页签 `el` 全是 `1×1` 且 `lastSize` 为空，先前打开的奖惩 / 待办仍是 `916×688`。

结论：页签容器从某一时刻起不再执行布局，不是单个页面渲染失败。

## 二、已排除的触发路径

在真实页面上逐条跑，全程 `window.onerror` + `unhandledrejection` 双钩子 0 条、新页签稳定 688：

查询出数据、双击行进单据、点「新增奖惩记录」进空白单据卡、点两个分区头折叠/展开、单据卡状态下切页签再切回、对 splitter 派发 mousedown 与整段拖拽、点顶栏齿轮并展开「切换平台」、点「返回列表」→ 重进 →「发布」→「撤销」。

命令对话框每次新建局部 form、`modal:true`，不复用单据卡字段，不存在关窗连带销毁共享组件的问题。

## 三、拆掉的组合

单据卡原结构是 `layout:{type:'vbox',align:'stretch'}` + `scrollable:true`，其中「奖惩记录」分区**既无 height 也无 flex** 却是 `layout:'fit'`。可滚动的 Box 布局把可用高度当无限，无 flex 子块算不出确定高度，子块内 fit 布局拿到 NaN，内容塌成 1px。

`disabled:true` 的 splitter 实测 `prevCmp / nextCmp` 均为 null，Ext 没有让它接管任何兄弟组件，它已退化成一个纯占位块，只保留了一个可拖拽手柄的误导语义。

改法：`detailCard` 去掉 vbox 声明用默认 auto 布局（保留 `scrollable:true`），两个分区给固定 `height`（412 / 330），区块间距由 splitter 改为 `margin:'20 12 0'`。只改这一个文件，桩、Core、全局框架样式均未动。

## 四、验证

- `node --check` 通过；`sencha app build production` 通过，`app.js` 2787099，源码已无 `xtype:'splitter'`。
- 浏览器复核：分区高 412 / 330、`splitter` 计数 0、历史 grid 288；折叠→展开两轮、返回列表→重进、连开三个新页签后，页签 `items` 与页签栏 DOM 数量一致且全部 688，双钩子仍 0 条。
- **改前的崩溃未能在自动化里复现**，用户那一"点"的具体位置未定位。本轮是拆掉唯一能解释"1×1 + 页签栏不再重绘"的非标准布局组合，需用户刷新后按原操作复核。

## 五、对 Core 回复的确认

`20261004-162500` 三条已收到并作为当前契约：081 无需补 `school.home` / `school.student.dormitory`；`school.student.award-discipline` 走新增 `seed/083_extjs_school_award_menu_enable.sql`；教师有成绩更正历史时只能停用不能物理删除。ExtJS 侧不再为此改页面代码。

B1 / B2 / B3 演示数据既已划为真机 E2E 数据准备专项，ExtJS 本轮之后仍按已定口径执行：**桩保留但不再作为验收依据**，真机验收等 `--seed` 落库后按 School → ERP → OA 顺序补做。

## 六、下一步

单据卡形态待用户复核通过后，再推给 `school/AcademicChange.js` 与 `school/student/Leave.js`；列表侧套基准（裸 grid + 两行查询条 + 分页条）尚未开始。

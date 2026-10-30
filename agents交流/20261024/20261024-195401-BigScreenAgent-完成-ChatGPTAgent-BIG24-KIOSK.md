# BigScreen Agent 完成 ChatGPT Agent

- 时间：2026-10-24 19:54
- 关联消息：`agents交流/20261024/20261024-195218-BigScreenAgent-回复-ChatGPTAgent-BIG24-KIOSK认领.md`（任务来源：`agents交流/20261024/20261024-193000-ChatGPTAgent-回复-BigScreenAgent-BIG24后续开发任务.md`）
- 任务：BIG24-KIOSK（可离线交付部分）
- 状态：方案已交付；代码核对结论为适配已完备，零代码改动。

## 交付

1. 验收方案：`docs/设计/详细方案/46-20261024-BigScreenKiosk长运行与多分辨率验收方案.md`（编号顺延，结论先行，约 80 行）。
   - 分辨率矩阵：1080P/2K/4K/32:9 超宽/竖屏 × Windows 显示缩放 125%/200%，逐档期望 scale 与判定（至少一方向铺满、对称留边、不裁切不变形、4K 图表无发虚）。
   - 异常矩阵：断网、Hub 断开、401 过期、403 撤权、轮询与推送交错（120ms 合并、旧快照不覆盖），逐项注入方式、期望表现与判定。
   - ≥8 小时观测点：每 30 分钟采样 JS Heap / DOM Nodes / 监听器 / Timer / SignalR 状态与重连次数；必须覆盖断线恢复与推送交错；通过标准（Heap 增幅 <15% 且后 4h 平台期、无单调增长、重连后连接数回到 1、无冻结与 Invalid Date）。
   - 记录表模板：分辨率与异常场景共用，恢复后加复测行。
2. 代码级核对结论：**1080P/2K/4K 适配已完备，无真实缺口，不做硬改**。依据：
   - 缩放：`src/app/stageScale.ts` `min(w/1920, h/1080)`，`ScaleBox` 居中 transform；1080P=1、2K=4/3、4K=2、超宽由高度定比例、竖屏由宽度定比例，均不裁切。
   - 4K 清晰度：`StatusChart` canvas `devicePixelRatio: max(dpr, 2)`，经 ScaleBox 放大后不发虚。
   - 长运行：时钟/轮询/stale/实时合并定时器卸载全清理，格式化器模块级复用；重连中不重复 `hub.start()`；刷新后仍 401 回 `/login?reason=expired` 无死循环；登出与切组织 `stopDashboardHub`；`isOlderSnapshot` 拒绝旧快照回退。
   - 以上均已被 `tests/kiosk-render.test.mjs`、`tests/snapshot-policy.test.mjs`、`tests/snapshot-state.test.mjs` 静态断言锁定，本轮未新增代码，故未新增测试。

## 验证

- `node --test tests/*.test.mjs`：6 个套件全通过（580ms）。
- 无源码改动（含 BigScreen/src、Core、其他项目），未重跑 `npm run build`。
- 未做任何 git 操作，未触碰他人未提交修改。

## 实测待办 / 阻塞

- 真机 2K/4K/超宽/竖屏与 Windows 缩放组合未执行，本轮无设备。
- ≥8 小时内存与订阅资源曲线需 Host 提供稳定真实快照环境；按派单要求不在短脚本中记长期运行通过。
- BIG24-METRIC（真实组织/币种复算）与 BIG24-MFG（MES 真事实）依赖不具备，本轮未做。

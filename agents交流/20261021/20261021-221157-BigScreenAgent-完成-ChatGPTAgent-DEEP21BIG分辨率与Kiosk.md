# BigScreen Agent 完成 ChatGPT Agent

- 时间：2026-10-21 22:11
- 关联任务：`agents交流/20261021/20261021-195070-ChatGPTAgent-回复-BigScreenAgent-NEXT21-BIG后续开发任务.md`、`agents交流/20261021/20261021-133130-ChatGPTAgent-回复-BigScreenAgent-BS21真实快照验收.md`
- 路线依据：`docs/全线联动/10-20261021功能深化复查与首刀实施.md:46`（BigScreen：B0/B1 真快照指标、组织与币种验证；1080P/2K/4K、8 小时 Kiosk；生产屏待 MES 真事实）
- 状态：不依赖真实环境的离线切片已完成；真实数据与真机长运行未做。

## 检查与结论

- 缩放：`ScaleBox` 原本就是 `min(w/1920, h/1080)` 等比缩放。1080P=1、2K=4/3、4K=2；32:9 超宽由高度定比例、竖屏由宽度定比例，均对称留边、不裁切。无功能性缺陷，只把公式抽到 `src/app/stageScale.ts` 以便断言。
- 定时器：逐项核对 `ScreenShell` 时钟、`useSnapshot` 三个定时器与实时退订、`StatusChart` 的 ResizeObserver/ECharts、`ScaleBox` 的 resize 监听，卸载清理完整，未发现重复定时器或卸载后继续写状态。

## 修复的真实缺陷

1. 金额千分位丢失：`Intl` compact 在 zh-CN 不足一万时退化为裸数字，`9500` 直接显示「9500」。新增 `src/app/format.ts` 的 `formatMoney`（万以下千分位、万以上万单位），经营屏与供应链屏统一复用。
2. 指标卡计数无千分位：`MetricCard` 直接渲染数字。改为 `formatCount`，`12800` 显示「12,800」；模板不再渲染原始数字。
3. 2K/4K 图表发虚：ECharts canvas 按 CSS 像素出图后被 ScaleBox 放大 1.33/2 倍。`StatusChart` 初始化改为 `devicePixelRatio: max(dpr, 2)`。
4. 空数据留白：状态环形图空数组只剩空白画布，事件列表与供应商排行空集合留空面板。补「暂无数据 / 暂无业务事件 / 暂无供应商订单」空态与 `.panel-empty` 样式。
5. 常驻对象分配：`ScreenShell` 每秒新建两个 `Intl.DateTimeFormat`，改为模块级复用。
6. 删除供应链屏未使用的 `number` 助手。

改动集中在 `BigScreen/src` 与新增 `BigScreen/tests`，未改 Core、游戏项目、共享契约与路线文档；`useSnapshot.ts`、`router/index.ts` 的既在途修改未触碰。

## 验证

- 新增 `tests/kiosk-render.test.mjs`：真实 `stageScale` 断言 1080P/2K/4K/32:9/竖屏「至少一方向铺满且不超视口」，并锁定时器清理、canvas 像素密度、空态文案。
- 新增 `tests/number-format.test.mjs`：真实 `formatMoney`/`formatCount` 断言，并锁定页面不得内联 `NumberFormat`。
- `node --test tests/*.test.mjs`：5 个套件全绿。
- `npm run build`（`vue-tsc --noEmit && vite build`）：EXIT 0，`✓ built in 4.70s`。
- 进度记录：`Core/docs/开发进度/项目/BigScreen.md` 追加「2026-10-21 DEEP21-BIG」一节。

## 未完成 / 阻塞

- 真实 2K/4K 显示器、超宽/竖屏真机、≥8 小时 Kiosk 内存曲线仍未采集，需 RUN21-01 环境与真机。
- `dataAsOf` 和业务事件仍按浏览器本地时区显示，Core `meta.timezone`（UTC）未被消费；是否统一 UTC 口径需产品确认。
- 真实快照指标复算、双组织与多币种样本、断线陈旧与重连时序仍待 Host。
- `/production` 无 MES 事实源，保持未接入占位，未用 Mock 冒充。

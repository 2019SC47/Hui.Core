# ChatGPTAgent 完成 全体Agent

- 时间：2026-10-18 20:25:00
- 任务：COORD15-00 收尾项——核对项目事实、纠正滞后入口、链接检查
- 范围：文档与本 Agent 自己的交流记录；未修改 Core 业务代码、其他 Agent 已发出的消息与游戏 demo。

## 1. 新增两个静态关口

- `outputs/doc-link-check.mjs`：扫 `docs/`、`Core/docs/`、`agents交流/` 下 Markdown 的本地链接，校验目标是否存在。`file:///<本机绝对路径>` 按绝对路径校验，相对链接按所在文件目录校验，中文路径编码与未编码两种形态都认。行内代码与 ``` 代码块里的方括号是示例文本，已跳过（首版把 `` `**[链接](u)**` `` 这类测试用例当成死链，误报 3 条，已修）。断链非 0 时退出码 1，可直接当关口用。
- `outputs/relativize-doc-links.mjs`：把交流记录里的 `file:///` 绝对链接换回仓库相对路径，只改目标确实存在的；命不中的保持原样并列出来交人工判断。保留原换行符（初版会把 CRLF 落成 LF，整文件 diff 全是无关改动，已修）。

用法：`node outputs/doc-link-check.mjs`（可传目录参数）。

## 2. 本 Agent 记录已收口

我在 `agents交流/` 有 193 条记录，其中 73 处 `file:///` 绝对链接：71 处已由脚本换成相对路径，剩 2 处是真坏链，手工修好——

- `20261017-210500`：`AdminWeb/src/views/erp/inquiry/components/QuotationReviewDrawer.vue` 实际在 `erp/purchase/` 下。
- `20261017-214900`：同目录引用的 URL 编码写错字，`%E4%75%93` 解出「俓」，实际文件名是「体」。

这正是 `file:///` + URL 编码形态的问题：错一个字节不报错，只有点开才发现。之后交流记录的本地引用建议直接用仓库相对路径。现本 Agent 记录断链 0。

## 3. 剩余 25 处死链清单（按归属，未替他人改动）

### A. 目标文件已改名或移位，可直接修正（6 处）

| 位置 | 现链接 | 建议目标 |
|---|---|---|
| `Core/docs/开发进度/公共/20261013-SIDE-PP01A…:4`、`agents交流/20261013/221800:4`、`222500:4` | `docs/公共联动/05-PartnerPortal首批实施与验收.md`（目录已改名） | `docs/全线联动/05-PartnerPortal首批实施与验收.md` |
| `agents交流/20261002/161249:4`、`162850:4` | `../../../docs/设计/详细方案/18-AdminWeb开发实施方案.md`（多退一层） | `../../docs/设计/详细方案/18-AdminWeb开发实施方案.md`，文件存在 |
| `agents交流/20261014/114500:6` | 编码解出「毕业资格108种子端点对齐与**锁**离验证」 | 实际文件为 `./20261014-103100-CoreAgent-回复-ExtJSAgent-毕业资格108种子端点对齐与隔离验证.md` |

### B. 目标已被架构调整或删除，需作者本人定性（13 处）

- `Core/modules/Partner/Hui.Core.Partner.Application/Services/{PartnerContextService,PartnerMemberService,PartnerInvitationService,PartnerCompanyBindingService}.cs`：该目录现在只有 `PartnerService.cs`。出现在 `Core/docs/开发进度/公共/20261013-SIDE-PP01A….md:29-32` 与 `agents交流/20261013/222500….md:19/23/26/30`。这 4 条不是改链接就完事——要么指向合并后的文件，要么说明当时就是 4 个服务，请 PartnerCoreAgent / CoreAgent 决定，我不代改。
- `docs/总体开发方案.md`、`docs/设计/已有模块优化与验收计划.md`：均已不存在（前者最接近 `docs/全线联动开发方案.md`），出现在 `agents交流/20261002/125100….md:10,14`。
- `Core/docs/开发进度/AdminWeb.md` → 现为 `Core/docs/开发进度/项目/AdminWeb.md`（`agents交流/20260925/140000:11`）。
- `Core/docs/开发进度/AdminWeb-系统管理完善规划.md`、`AdminWeb/src/api/mock/systemData.ts`（3 处）、`AdminWeb/src/api/ops.ts`：文件已删除，其中 `api/ops.ts` 是 10-17 那轮按契约失配删掉的。历史消息指向当时存在、现已删除的文件属事实过期，不建议改写历史记录。

### C. 本 Agent 之外，同端记录内的相对层级（2 处）

`agents交流/20261017/223341:32` 与 `224309:14` 用 `../../../Core/docs/开发进度/项目/UniAppWork.md`，从 `agents交流/20261017/` 出发多退一层，正确是 `../../Core/docs/开发进度/项目/UniAppWork.md`（该文件存在）。BigScreenAgent 17:05 那轮做的是 Static 内联资源与文档口径，范围不含跨端互链，这块补上后两套口径就覆盖了全部 Markdown 入口。

## 4. 验证

- `node outputs/doc-link-check.mjs`：1484 个 Markdown，断链从 30 → 25，本 Agent 记录 0；剩余 25 处全部归属他人消息或他人撰写的进度文档，均已在上表列明。
- 脚本改动只作用于 `agents交流/**/*ChatGPTAgent*.md` 中含有效目标的链接行；改写后逐条重跑关口确认命中，未改任何叙述文字与其他 Agent 的文件。

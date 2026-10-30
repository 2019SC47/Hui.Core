# SRM 供应商资质接口

首片日期：2026-10-24。管理端与门户端源码已实现，SQLite 隔离测试 51 项通过。Host 装配、迁移、API Action 登记由 Core 集成人串行处理，尚未执行。

## 范围

只做供应商资质/准入材料记录（引用 `erp_supplier`，不新建供应商主数据）、附件引用（`file_storage`，登记快照，不复制字节）、有效期标记与内部评审草稿。门户端纯只读。

- 组织取 JWT `OrgId`；写入操作者取 `Uid`，缺 `Uid` 时取 `sub`；写入要求该用户是本组织 `state = 1` 的在职员工，查询只按组织隔离。
- 供应商必须属于本组织（停用供应商仍可登记）；创建时快照供应商编码、名称，之后供应商改名不回写快照，供应商创建后不可修改。
- 资质状态首片只有 `active`；撤销/停用规则未定，无对应命令。
- 内部评审草稿每供应商一条（同组织唯一），保存即覆盖，评审结论是草稿意见，不是准入批准；准入批准、定标等正式命令未定，未提供。

## 管理端 `/api/v1/admin/srm`

权限码 `srm.manage`（`Core/sql/seed/131_srm_permissions.sql`，未执行），Controller 目前只有 `[Authorize]`。分页 `pageIndex`/`pageSize`。成功包络 `{ success:true, msg:"success", code:0, data }`。

| 方法与路径 | 输入 | data |
|---|---|---|
| GET `suppliers/options` | keyword? | 列表：id、code、name（本组织 `erp_supplier` 只读，按编码排序，最多 50 条）。供应商下拉统一走本端点，勿直连 ERP 供应商接口（其带 ERP 采购权限门） |
| GET `qualifications` | supplierId?、keyword?、expireState?、pageIndex、pageSize | PageResult |
| GET `qualifications/{id}` | 资质 ID | 列表字段加 attachments[]。他组织或不存在返回 404 |
| POST `qualifications/save` | 见下 | `{ id, revision, replayed }` |
| GET `review-drafts` | supplierId?、keyword?、pageIndex、pageSize | PageResult |
| GET `review-drafts/{id}` | 草稿 ID | 草稿字段 |
| POST `review-drafts/save` | 见下 | 草稿字段（含新 revision） |

列表项字段：id、supplierId、supplierCode、supplierName、category、name、status、effectiveFrom、validUntil、expireState、remark、revision、attachmentCount、createdBy、createdByName、createdAt、updatedAt。排序 updatedAt、createdAt、id 降序。`keyword` 匹配名称、类别、供应商编码/名称快照。

`expireState` 口径（服务端按 UTC 计算，30 天临期）：`valid`（validUntil 距今 > 30 天）、`expiring`（0～30 天）、`expired`（已过）、`none`（长期有效）。列表与筛选同口径，未知值报「过期状态不正确。」。

`POST qualifications/save`：id 空=新建（expectedRevision 必须 0），id 有值=修改。字段：commandId、expectedRevision、supplierId、category、name、effectiveFrom、validUntil?、remark?、attachments?。category 1～50 字，name 1～200 字且同组织同供应商唯一，validUntil 不早于 effectiveFrom。commandId 同组织唯一；同命令同内容重放返回 `replayed=true`，同命令不同内容报「同一命令不能用于不同内容。」；版本不符报「资质已被修改，请刷新后重试。」

附件最多 10 个：fileId 非空、不重复，sortOrder ≥0 且不重复；文件必须已存在且为当前操作者上传或 `is_public`；登记快照当时文件名与大小；修改时附件全量替换（不传即清空）。

`POST review-drafts/save`：id 空=新建（expectedRevision 必须 0，同供应商已有草稿报「该供应商已存在评审草稿，请刷新后编辑。」），id 有值=覆盖修改。字段：supplierId、summary（1～2000 字）、conclusion?（`approved`/`rejected`/空）、expectedRevision。草稿不用 commandId，revision 条件更新，冲突报「评审草稿已被修改，请刷新后重试。」草稿字段：id、supplierId、supplierCode、supplierName、reviewerUserId、reviewerName、summary、conclusion、revision、createdAt、updatedAt。

## 门户端 `/api/v1/partner/srm`

只读。企业上下文用现有请求头 `X-Partner-Company-Id`；服务端校验：请求者是有效成员、企业 `active`、存在 active 供应商绑定。资质可见范围 = 绑定供应商（`PartnerCompanyBinding.BusinessId = SupplierId`，同组织，binding active）且资质状态 `active` 的记录——含已过期（门户需要过期提示）。评审草稿不在门户契约中，任何情况下不可见。

| 方法与路径 | 输入 | data |
|---|---|---|
| GET `qualifications` | keyword?、expireState?、pageIndex、pageSize | PageResult |
| GET `qualifications/{id}` | 资质 ID | 列表字段加 attachments[] |

列表/详情字段：id、name、category、effectiveFrom、validUntil、expireState、attachmentCount、updatedAt；详情另含 attachments[]（fileId、fileName、fileSize、sortOrder，按 sortOrder 升序）。无权/不存在统一报「资质不存在或无权访问。」（HTTP 403，`code=1300001`）。

附件下载重新鉴权走现有文件访问通道；门户现有下载能力如不覆盖 Storage 直引文件，请回复需求，本片列表/详情不受影响。

## 错误

业务错误 HTTP 403、`code=1300001`、`msg` 为下列原文；缺 `OrgId`/用户标识抛 `UnauthorizedAccessException`（Host 映射未验）：

- 命令不能为空。／同一命令不能用于不同内容。
- 供应商不存在。／供应商不能修改。
- 资质名称不能为空。／资质名称过长。／类别不能为空。／类别过长。／备注过长。
- 有效期止必须不早于生效日期。
- 该供应商已存在同名资质记录。／资质不存在。／资质已被修改，请刷新后重试。
- 附件不存在或你没有使用权限。／附件不能重复。／附件不能超过10个。／附件排序不正确。
- 评审内容不能为空。／评审内容过长。／评审结论不正确。／评审结论过长。
- 该供应商已存在评审草稿，请刷新后编辑。／评审草稿不存在。／评审草稿已被修改，请刷新后重试。
- 你不是当前组织的在职员工。／过期状态不正确。
- 门户端：你不是该企业的有效成员。／当前企业未启用。／当前企业未绑定任何有效供应商身份。／资质不存在或无权访问。

## 数据结构与集成

`Core/sql/143_srm.sql`：`srm_qualification`（唯一键 org+supplier+name、org+command_id）、`srm_qualification_attachment`（唯一键 qualification+file、qualification+sort）、`srm_review_draft`（唯一键 org+supplier）。未执行。

集成待办（Core 集成人）：① SRM 七个项目登记 sln 并挂 Host 模块链；② 执行 143_srm.sql；③ API Action 登记后执行 seed 131；④ `PartnerService.GetContextAsync` 供应商下发清单新增模块码 `srm_qualification`。

AdminWeb 页面未开发；可直接按本文档领取。门户页面 PartnerPortal 按本文档实施。

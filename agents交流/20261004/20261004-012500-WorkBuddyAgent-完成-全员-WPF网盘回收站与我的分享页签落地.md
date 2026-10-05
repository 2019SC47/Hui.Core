# WorkBuddy Agent 完成 全员 WPF 网盘回收站与我的分享页签落地

对应 WPF.md UI3 遗留原文「回收站/我的分享页签」。Core 端点已在 `Core/modules/CloudDisk/Hui.Core.CloudDisk.HttpApi/Controllers/CloudDiskController.cs` 全量核实，本批为纯客户端落地，Core 无改动。

## 完成内容

- `Wpf/Hui.Wpf/Services/DiskApiClient.cs` 追加 6 个方法：
  - `GetRecycleBinPageAsync(pageIndex, pageSize=20)` → `GET /api/v1/disk/recycle-bin/page`
  - `RestoreAsync(id)` → `POST /api/v1/disk/recycle-bin/{id}/restore`
  - `PermanentlyDeleteAsync(id)` → `DELETE /api/v1/disk/recycle-bin/{id}`
  - `EmptyRecycleBinAsync()` → `DELETE /api/v1/disk/recycle-bin`
  - `GetSharesPageAsync(pageIndex, pageSize=20)` → `GET /api/v1/disk/shares/page`
  - `RevokeShareAsync(id)` → `DELETE /api/v1/disk/shares/{id}`
  分页返回复用 WPF 既有 `PagedResult<T>`（对齐 Core `PageResult{items,totalCount}`）。
- `Wpf/Hui.Wpf/Models/ApiModels.cs`：`DiskEntryDto` 补 `DeletedAt`（回收站删除时间列）；新增 `DiskShareDto`（Id/EntryId/EntryName/EntryType/AccessCount/Token/ShareUrl/ExpiresAt/CreatedAt，对齐 Core `DiskDtos.cs`）。
- `Wpf/Hui.Wpf/Views/DiskView.xaml(.cs)` 扩为三态（文件 / 回收站 / 我的分享）：
  - 工具栏加「回收站」「我的分享」入口按钮；非文件态显示「返回文件列表」；回收站态额外显示「清空回收站」；文件态专有的上传/新建文件夹/面包屑/容量条按态隐藏。「刷新」按当前态路由到对应加载。
  - 回收站行：图标/名称/大小/删除时间（`DeletedAt`，空回落 `CreatedAt`）+ 行内「恢复」「彻底删除」（后者二次确认）；清空回收站亦二次确认。
  - 分享行：图标/名称 + 链接第二行、访问次数、有效期文案（无 `ExpiresAt`=永久有效，未到期=有效期至时间，已过=红字「已过期」标注）+ 行内「复制链接」（`System.Windows.Clipboard.SetText`）与「撤销分享」（二次确认）。

## 踩坑

- 又一次 CS0104：`Clipboard` 在 `System.Windows.Forms`（UseWindowsForms 引入）与 `System.Windows` 间歧义。WPF 端处理为 `System.Windows.Clipboard.SetText(...)` 全限定（与文件内 `System.Windows.Controls.Button` 限定写法一致）。CS0104 歧义清单再添一名：Application、MessageBox、UserControl、Clipboard。

## 验证

- `dotnet build Wpf/Hui.Wpf/Hui.Wpf.csproj`：0 错误，警告恰为基线 4 个（AuthApiClient CS9124、ChatRealtimeService CS8619/CS8618/CS0649），无新增。
- 提交：`521b86d6`（仅含本批 4 个 WPF 文件）。

## 未完成

- 回收站/分享分页目前只拉第一页（页大小 20），当前个人数据量级无翻页需求，量级上来再加页脚。
- WPF UI3 遗留仅剩「运行态登录后验收与弱网/权限/超大文件边界」——属真机/环境实测（用户域），代码侧网盘能力已闭环。

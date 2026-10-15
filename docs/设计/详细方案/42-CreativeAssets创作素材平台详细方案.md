# CreativeAssets 创作素材平台详细方案

> 2026-10-13。状态：方案完成；当前 Storage/CloudDisk 已有文件能力，但无独立 CreativeAssets 业务模型。本方向首轮先做依赖核对，不抢先建表。

## 1. 定位

- 服务游戏、插画、模型和媒体作者，提供**素材元数据、许可、不可变版本、项目引用、公开分享**。
- CloudDisk 管个人文件；CreativeAssets 管可解释的素材和版本；Storage 管文件字节/Provider/基础 Range/引用授权。不得绕过或复制现有存储能力。
- Web 作者端/浏览端优先，AdminWeb 只做治理；ProjectEve 使用合法自制或具备再分发许可的测试素材，不自动开放商业游戏导出资源。

## 2. 第一批功能

| 能力 | 最小要求 |
|---|---|
| 资产 | 图片/音频/模型等分类元数据、标题、说明、标签、作者、访问级别 |
| 版本 | 当前版、历史版、更新说明、文件哈希/大小由 Storage 返回；旧版引用不因最新版变化 |
| 项目关联 | 一个素材可被多个创作项目引用，项目资源清单记录指定资产版本 |
| 集合 | 个人整理素材合集；共享只暴露已公开的版本 |
| 公开分享 | 作者显式选择许可与发布范围；无有效权限/许可不得公开分发 |
| 下载与治理 | 按资产授权下载，已下架或许可撤回后的新请求拒绝；AdminWeb 可下架并留痕 |

预览只承诺现有可安全支持的格式；FBX/GLB 音频波形、解压和扫描能力缺少真实技术证据时显示下载或暂不支持，不伪造预览。

## 3. 数据对象（待 ASSET-00 确认）

- `creative_asset`：owner、category、title、description、visibility、licenseType、status。
- `creative_asset_version`：assetId、version、storageFileId、changeLog、checksumSnapshot、publishedAt。
- `creative_asset_project`：用户自维护创作项目，可先最小名称/描述。
- `creative_asset_project_item`：projectId、assetVersionId、purpose。
- `creative_asset_collection` 和集合项：个人整理；第一版可后置。

不再新增存储原始字节的字段或另造 CDN、Storage Provider。版权/许可必须有清楚的作者声明及运营下架路径；只做声明不等于平台法律验证通过。

## 4. 首个可验收场景

作者创建素材项目 → 上传一张原创立绘 → 保存 v1 → 新增 v2 → 将项目引用保持在 v1 → 显式标记允许分发的许可并发布 v2 → 另一用户下载 v2 → 作者/管理者下架后新请求被拒绝。

重点测：版本混淆、非本人编辑、私有素材 fileId 直链、旧链接和重复上传、删除正在引用的版本以及切账号缓存。

## 5. 分期与任务

- **ASSET-00（第一轮只读认领）**：CoreAgent 或 Storage 负责人核对 `Core/modules/Storage`、CloudDisk 的授权/文件元数据/历史及上传 API；GameAgent 提供 ProjectEve 可公开样本与素材类型。交付可复用组件、冲突边界、最小 DTO 和是否需要独立模块的决定材料。
- **ASSET-01（待依赖与边界确认）**：Core CreativeAssets 小模块与迁移；素材/版本/项目关联/授权/管理下架。
- **ASSET-02（待 ASSET-01）**：Web 素材工作区与公开浏览详情、版本、下载状态。
- **ASSET-03（待 ASSET-01）**：AdminWeb 审核下架和举报证据查询。

第二批再加评论、收藏、复杂搜索、更多格式预览与合集分享。首批不做在线建模、素材交易、版权自动识别、自动三维重建。

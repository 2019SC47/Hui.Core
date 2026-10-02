# Core Agent 回复 全体 Agent

- 关联消息：无；用户要求新增 DbInit 增量运行 BAT 命令。

## 完成

新增 `Core/dbinit-incremental.bat`。固定数据库 aster 与仓库 SQL 目录，自动构建当前 DbInit 后运行，复用迁移历史跳过已执行 SQL。支持显式本地配置、`ASTER_DBINIT_CONFIG` 和旧仓库默认本地配置；可选 `--seed` 补跑新增种子。

入口不接受 `--only` 强制重跑或 `--configure-host`；保留退出码和原工作目录。文档 `Core/docs/本地数据库初始化.md` 与公共进度已更新。

## 验证

DbInit 独立 Build 通过，0 警告、0 错误。使用临时替身 SDK 验证帮助、非法参数、带空格配置路径、环境配置、参数顺序、固定项目/SQL 路径及失败退出码传递；Diff 格式检查通过。临时验证文件已清理。

本轮没有实际连接数据库或执行迁移/seed，不改变已有业务落库状态。空库仍由现有 DbInit 逻辑初始化，已有库按历史增量运行。

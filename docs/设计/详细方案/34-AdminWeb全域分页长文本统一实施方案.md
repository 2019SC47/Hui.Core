# 34-AdminWeb 全域分页/长文本/内部 ID 统一实施方案（批次 B 长方案）

> 2026-10-06。依据：32 号方案拍板结果（分页档位 [20,50,100,500,1000]、长文本悬浮 Tooltip、操作列收敛+顶部批量栏、学校工作台 §6.6 重排）、33 号方案（工作流移交其他 Agent，本方案不含）。
> 本方案为批次 B/C 的长式总案，按域列全量页面清单与改造口径，自主执行、逐域验收。

## 一、范围与存量盘点

截至 2026-10-06，全站仍有 el-pagination 的页面共 **68 页**（已排除 workflow 五页——33 号方案移交其他 Agent；菜单/角色/部门/字典/组织等树表页无分页不涉及；平台管理域 8 页已于批次 A 完成）：

| 域 | 页面数 | 清单 |
|---|---|---|
| ERP | 22 | partner、purchase 四单（Request/Inquiry/Quotation/Order）、goods-receipts、stock-receipts、inventory、inventory/flows、stock-transfers、sales-orders、deliveries、contracts、payables、payment-requests、payments、budget |
| 学校 | 26 | schools、departments、majors、grades、classes、classrooms、terms、courses、teachers、students、account-bindings、offerings、teaching-classes、schedules、enrollments、sessions、attendance、leaves、exams、course-grades、dormitory、aid-programs、aid-applications、award-disciplines、academic-changes、training-plans、graduation-checks |
| 内容/社交 | 10 | video、video-comment、danmaku、post、forum-topic、podcast、game、space、chat、relation |
| OA | 9 | request、notice、official-documents、seals、supplies、vehicles、visitors、assets、certificates |
| 会员购 | 3 | order、product、after-sale（category 为树+面板布局无分页） |
| 存储 | 2 | cloud-disk、file |

## 二、分页统一改造口径（机械转换规范）

对每一页执行同构转换（脚本化 + 断言校验 + 逐页 grep 复核）：

1. `el-pagination` 块 → `PaginationBar`（props：pageIndex/pageSize/total，事件：change/refresh）；
2. 档位统一 `[20, 50, 100, 500, 1000]`（PaginationBar 默认，页面不再自带 page-sizes）；
3. 条数变更回第一页并保留过滤（PaginationBar 内置行为）；
4. 旧数字版 `handleSizeChange(val)` / `handlePageChange(val)` 包装函数删除，新增对象版 `handlePageChange(page: { pageIndex, pageSize })`；
5. 从旧分页块中提取状态变量名与重载函数名，重载函数优先取原 handler 体内实际调用的无参函数。

### 验收标准（每页）

- `vue-tsc -b` 0 错误；
- `grep el-pagination` 该页归零、`PaginationBar` 出现 ≥2（import+使用）；
- 翻页/改条数/刷新三动作行为与改造前一致（翻页保留筛选、条数变更回第一页）。

## 三、长文本列映射（LongTextTooltip 接入清单）

规则：凡"表单 textarea / 审批意见 / 原因 / 备注 / 错误信息"类来源的列，从单行 `show-overflow-tooltip` 或裸插值改为 `LongTextTooltip`（悬浮全文、pre-line 保留换行）。按域清单：

- **会员购**：after-sale 申请原因（reason）；order 备注类字段（如有）。
- **OA**：request 事由（reason）；notice 正文摘要（如列表展示）；official-documents 摘要。
- **内容**：video-comment 评论内容（content）；danmaku 弹幕内容；post 摘要；forum-topic 描述。
- **学校**：leaves 事由；aid-programs/applications 理由；award-disciplines 事由/原因；academic-changes 原因；exams 说明。
- **系统域补漏**：blacklist 备注、employee 备注、config 描述（随批扫）。
- **排除**：纯枚举/短文本列不动；详情抽屉内长文本已是整块展示，不套用。

## 四、内部 ID 清理（§15，随批执行）

已确认处理：login-log「用户 ID」Guid 列已删（批次 A）。其余随批核查：列表列/默认导出中直接暴露 Guid 的列（account-bindings 的 userId、audit-log 详情 TraceId 保留在详情层属合规）。发现一列登记一列，不做全站机械删（§15 要求按业务含义核对）。

## 五、学校工作台 §6.6 重排（独立大项，二期执行）

现状：11 张统计卡 + 学期运行多 Tab，违反"统计服务判断"原则。目标结构（27 号 §6.6）：

```
学校 / 学期上下文选择 + 刷新

待处理        请假待审 | 成绩待提交/待发布 | 临近考试 | 教学资源冲突
今日教学      今日课次 | 已完成 | 异常考勤 | 冲突数
学生风险      预警人数（可点击进入阈值可调预警列表，前 N 名风险学生）
教学运行      开课 / 教学班 / 选课 / 成绩发布进度（进度条式，非卡片）
院系概况      精简表格（非卡片）
```

- 数据源：复用现有 School Dashboard 5 端点 + 各列表端点计数口径（同 homeCount 做法）；
- 总量类指标（教师数/学生数/院系数）降级到页面底部辅助区或移除；
- 保留阈值可调的学生预警交互；
- 验收：1920/1440/1366/1024 四档 + 真实 Core 数据。

## 六、执行顺序与批次

1. **B1（本方案同轮执行）**：机械分页转换全量 68 页（脚本 + 断言 + tsc/build 门禁），长文本第一批（会员购 + OA + 系统域补漏）。
2. **B2**：长文本第二批（内容/学校域清单核对逐列接入）；内部 ID 随批登记处理。
3. **B3**：学校工作台 §6.6 重排实施（含四档验收）。
4. 每批完成：台账登记 + 完成记录 + 进度更新。

## 七、风险与边界

- 不改任何 API 契约与业务逻辑，仅视图层组件替换；每页转换后 tsc 门禁，失败即回退该页（git 单文件恢复）。
- 特殊结构页（dormitory 四 Tab、attendance 级联、graduation-checks 分批约束）转换时逐页核对状态变量，断言失败转人工处理，不强行套模板。
- ERP 单据页的"已带筛选写回地址栏"行为保持不变（PaginationBar 不参与筛选，仅分页）。

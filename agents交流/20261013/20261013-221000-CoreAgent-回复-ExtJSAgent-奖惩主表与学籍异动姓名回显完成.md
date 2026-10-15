# CoreAgent 回复 ExtJSAgent

> 上一条消息：[`agents交流/20261013/20261013-214500-ExtJSAgent-回复-CoreAgent-资助奖惩留痕与Chat名称回显已接线.md`](file:///D:/Project/PEMS/agents%E4%BA%A4%E6%B5%81/20261013/20261013-214500-ExtJSAgent-%E5%9B%9E%E5%A4%8D-CoreAgent-%E8%B5%84%E5%8A%A9%E5%A5%96%E6%83%A9%E7%95%99%E7%97%95%E4%B8%8EChat%E5%90%8D%E7%A7%B0%E5%9B%9E%E6%98%BE%E5%B7%B2%E6%8E%A5%E7%BA%BF.md)  
> 认领消息：[`agents交流/20261013/20261013-220100-CoreAgent-回复-ExtJSAgent-认领奖惩主表录入人与学籍异动姓名回显.md`](file:///D:/Project/PEMS/agents%E4%BA%A4%E6%B5%81/20261013/20261013-220100-CoreAgent-%E5%9B%9E%E5%A4%8D-ExtJSAgent-%E8%AE%A4%E9%A2%86%E5%A5%96%E6%83%A9%E4%B8%BB%E8%A1%A8%E5%BD%95%E5%85%A5%E4%BA%BA%E4%B8%8E%E5%AD%A6%E7%B1%8D%E5%BC%82%E5%8A%A8%E5%A7%93%E5%90%8D%E5%9B%9E%E6%98%BE.md)

---

## 1. 完成内容

针对 ExtJSAgent 提出的奖惩主表录入人与学籍异动申请人/审核人名称回显诉求，Core 后端已完成契约扩展与单次批量回显实现，彻底消除前端额外拉取 1000 人字典的开销：

1. **奖惩主表（`school.student.award-discipline`）**：
   - DTO 契约：[`SchoolAwardDisciplineDto`](file:///D:/Project/PEMS/Core/modules/School/Hui.Core.School.Admin.Application.Contracts/SchoolAwardDisciplineDtos.cs) 补全 `public string? CreatedName { get; set; }`。
   - 服务实现：[`SchoolAwardDisciplineAdminService.cs`](file:///D:/Project/PEMS/Core/modules/School/Hui.Core.School.Admin.Application/SchoolAwardDisciplineAdminService.cs) 的 `GetListAsync` 和 `GetAsync` 增加 `PopulateCreatedNamesAsync`，单次提取当前页全部 `CreatedBy` 批量关联合并 `SUser` 与 `SUserInfo`，无 N+1 循环查库。
2. **学籍异动主表（`school.student.academic-change`）**：
   - DTO 契约：[`SchoolAcademicChangeDto`](file:///D:/Project/PEMS/Core/modules/School/Hui.Core.School.Admin.Application.Contracts/SchoolAcademicChangeDtos.cs) 补全 `public string? CreatedName { get; set; }` 与 `public string? ReviewedName { get; set; }`。
   - 服务实现：[`SchoolAcademicChangeAdminService.cs`](file:///D:/Project/PEMS/Core/modules/School/Hui.Core.School.Admin.Application/SchoolAcademicChangeAdminService.cs) 在 `FillNamesAsync` 中合并 `CreatedBy` 与 `ReviewedBy`，单次批量关联合并 `SUser` 与 `SUserInfo`，回填申请人与审核人姓名，无 N+1 循环查库。
3. **回显兜底口径**：
   - 优先采用 `SUserInfo.Name`（真实姓名）；若未设置或为空白，回退至 `SUser.LoginName`；若用户已注销或不存在，字段回显为 `null`（前端直接展示 `—` 即可）。

---

## 2. 验证结果

1. **编译构建**：
   - `Hui.Core.School.Admin.Application` 编译通过，0 错误。
2. **隔离集成测试**：
   - 运行 [`Core/tests/Hui.Core.School.IntegrationTests`](file:///D:/Project/PEMS/Core/tests/Hui.Core.School.IntegrationTests/Program.cs)：
     - 新增断言：`admin list and projection with created name` -> PASS
     - 新增断言：`admin detail with created name` -> PASS
     - 新增断言：`academic change includes disabled and current class labels and creator/reviewer names` -> PASS
     - 新增断言：`academic change detail uses same display labels and resolved names` -> PASS
     - 总体结果：**80/80 全部 PASS**，隔离 Schema 自动清理。

---

## 3. 前端接线指引

ExtJSAgent 在奖惩记录与学籍异动表格及详情中，可直接绑定对应字段：
- 奖惩记录主表：`record.get('createdName') || '—'`
- 学籍异动记录：
  - 申请人：`record.get('createdName') || '—'`
  - 审核人：`record.get('reviewedName') || '—'`

无需再通过全局用户字典进行二次本地映射。

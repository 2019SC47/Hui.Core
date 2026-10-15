---
name: erpa-csharp-backend
description: C# backend, Handler, Logic, and SqlSugar/Oracle architecture skill for ERP_A (ESMS_WE). Enforces strict Handler/Logic separation, SqlSugar strong-typed ORM standards, absolute prohibition of raw SQL, sequence-aware bulk insert rules, transaction propagation across Logics, and zero-redundancy anti-defensive coding rules. Use when writing, modifying, or reviewing C# backend code, Handlers, Logics, or database interactions in ERP_A.
---

# ERP_A C# 后端架构与 SqlSugar/Oracle 业务开发规范

针对 `ERP_A` (`ESMS_WE`) 项目的技术栈：**C# (.NET Framework) + SqlSugar ORM + Oracle 数据库** 的企业级后端开发规范。

## 1. 架构分层契约 (Handler 与 Logic 职责边界)

系统严格采用 **Handler (控制层) $\rightarrow$ Logic (业务逻辑层) $\rightarrow$ DataAccess (仓储与实体)** 分层：

### 1.1 Handler 层（控制层）铁律
- **职责唯一**：仅负责参数接收与基础反序列化校验、Session 用户上下文获取、包裹 `try-catch` 调用 Logic、并统一返回 JSON。
- **严禁越权**：**绝对严禁在 Handler 层编写任何业务判断、数据计算、或直接操作数据库**。
- **异常捕获规范**：捕获异常后统一调用：
  ```csharp
  catch (Exception ex)
  {
      return JSONHelper.ToErrorJson(ex);
  }
  ```

### 1.2 Logic 层（业务逻辑与事务层）铁律
- **全部业务归属**：所有业务规则、跨表校验、数据计算、状态变更与事务控制均在 `Erp.Ship.Logic` 下实现。
- **事务与 DB 实例共享**：
  - 跨 Logic 协作时，**必须将当前 Logic 的 `_db` 实例传递给被调用的 Logic**，以保证所有操作处于同一 Oracle 事务上下文：
    ```csharp
    public class MwContractDeclaraLogic
    {
        private readonly Repository<MwContractDeclara> _m;
        private SqlSugarClient _db => (SqlSugarClient)_m.Context;

        public MwContractDeclaraLogic(ISqlSugarClient db = null)
        {
            _m = new Repository<MwContractDeclara>(db);
        }

        public void SaveRelated(MwContractDeclara main, List<MwSubItem> subList)
        {
            // 共享当前事务与数据库连接
            var subLogic = new MwSubItemLogic(_db);
            subLogic.SaveSubItems(main.Id, subList);
        }
    }
    ```
- **单仓储原则**：每个 Logic 内部只保留一个主表 `Repository<T> _m` 字段，**严禁为每个副表单独声明仓储字段**。副实体的查询与更新一律通过 `_db.Queryable<SubEntity>()` 或泛型批量方法 `_m.BulkInsert<SubEntity>()` 操作。
- **DTO 局部内聚**：专属于该 Logic 的入参模型、返回 DTO 直接嵌套在当前 Logic 类内部定义，避免产生散落的全局碎文件。

---

## 2. 数据库与 SqlSugar 核心避坑红线

> ⛔ **核心禁令：违反以下规则将导致数据覆盖错位或严重的 N+1 性能崩溃！**

### 2.1 绝对禁止编写任何原生 SQL（全面走强类型 ORM）
- **严禁拼接或手写执行任何原生 SQL**（包括 `SELECT`、`UPDATE`、`INSERT`、`DELETE`）。
- 所有数据库查询与更新必须通过 SqlSugar 强类型 API 表达：`_db.Queryable<T>()`、`_db.Updateable<T>()`。

### 2.2 实体主键序列与级联插入避坑铁律（关键机制）
- **深坑机制**：当实体主键配置了 Oracle 序列属性 `[SugarColumn(ColumnName="ID", IsPrimaryKey=true, OracleSequenceName="XXX_SEQ")]` 时，如果调用 SqlSugar 原生的单条插入或自带批量插入，SqlSugar 底层会**强制调用序列取值，直接覆盖实体中提前赋值的 Id**！
- **级联外键错位死穴**：在主子表级联插入场景下，若通过序列队列提前获取了主表 Id 并赋给子表外键（`sub.MainId = main.Id`），误用 SqlSugar 原生插入会导致主表 Id 被新序列值重新覆盖，造成主子表关联彻底断裂！
- **强制规范**：**多层主子表级联插入或需要提前赋值 Id 的场景，必须强制使用系统封装的批量插入方法（如 `_m.BulkInsert` / `bulk.Insert`）！严禁使用 SqlSugar 原生插入覆盖 ID。**

### 2.3 严禁在循环中执行数据库操作 (N+1 查询/写入)
- 严禁在 `for` / `foreach` 循环内执行数据库查询或单条写库。
- **查询结果必须先声明变量再遍历**：
  ```csharp
  // 正确：先查出变量再遍历
  var list = _db.Queryable<MwMaterial>().Where(x => idList.Contains(x.Id)).ToList();
  foreach (var item in list) { ... }

  // 严禁：直接在 foreach 头内联查询表达式
  // foreach (var x in _db.Queryable<MwMaterial>()...) ❌
  ```
- 批量插入/更新统一在内存中构造 `List<T>`，在循环外调用 `_m.BulkInsert(list)` 或 `_m.BulkUpdate(list)`。

### 2.4 严禁物理外键约束
- 数据库表结构与实体严禁使用物理外键约束（`REFERENCES`），数据关联完全由业务逻辑保证。

---

## 3. 全面禁止伪防御性编程 (Anti-Defensive Coding)

代码只处理真实会发生的业务边界，严禁编写假动作兜底废话代码：

1. **系统参数直接取值**：`Session["userid"].ToString()` 严禁 `?.`，必填分页参数 `page` / `limit` 严禁 `?? "1"`。
2. **禁止写无意义的列表兜底**：参数直接赋值使用，严禁编写 `?? new List<T>()`。
3. **禁止多余字符串清洗链**：对象取值统一调用系统轮子 `ObjToString()`，如 `row["CODE"].ObjToString()`，**严禁手写 `.ToString().Trim()` 链**。
4. **底层自带空校验，外层严禁重复判空**：
   - 系统批量方法底层首行自带 `if (list == null || list.Count == 0) return 0;`。
   - 外部调用时**严禁编写冗余的 `if (list.Count > 0)`**！
   - Logic 方法开头**严禁编写冗余的 `if (ids == null || ids.Count == 0)`**！

---

## 4. 常见主数据表与实体速查

| 业务对象 | Oracle 表名 | 实体类 | 存储值 / 主键 | 业务注意点 |
|---|---|---|---|---|
| 用户 | `S_USER` | `DbSUser` / `SUser` | `USERID` (工号) | 绝大多数外键关联存工号字符串 |
| 部门/组织 | `S_WORK_RESOURSE` | `DbSWorkResourse` | `WORK_RESOURCE_NO` (内码) | 部门树结构，内码作为主键 |
| 数据字典 | `S_MESSAGEDICTIONARY` | `SMessagedictionary` | `MSKEY` (存库值), `MSVALUE` (展示值) | 按字典分类 `DIC_CODE` 过滤 |
| 船舶/工程项目 | `PROJ` | `DbProj` / `Proj` | `PROJ_NO` (内码), `PROJ_ID` (项目号) | 存内码，向用户展示项目号 |
| 合作供应商 | `VEND` | `DbVend` / `Vend` | `VEND_ID` (代码), `VEND_NAME` | 供应商代码关联 |
| 公司主体 | `CORPORATION` | `DbCorporation` | `CORP_NO` (内码), `CORP_SIMPLE_NAME` | 公司内码关联 |

---

## 5. 代码注释与工程风格

1. 自解释代码绝对不写注释；
2. 严禁编写步骤式废话注释（如 `// 1. 初始化数据库`、`// 2. 遍历数据` 等）；
3. 严禁记录修改历史与 AI 自述；
4. 变量命名禁止单字母缩写（`a`/`m`/`q`），必须采用表义命名（`contract`/`assetList`/`vendorItem`）。

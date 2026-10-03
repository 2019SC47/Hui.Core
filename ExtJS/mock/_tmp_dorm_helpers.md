// 🔴 三层启用：assign/transfer 取床位上下文时要求 **床位 enabled && 房间 enabled && 楼栋 enabled && 同校**，
//    任一层停用都回「床位不存在、已停用或不属于当前学校。」
// 🔴 性别限制：学生性别为 null/空白直接跳过；否则 M/男 → MALE、F/女 → FEMALE，其余按大写值；
//    房间与楼栋都必须是 MIXED 或与归一后的性别相等，否则「学生性别与宿舍楼或房间限制不匹配。」
//    （楼栋 MALE + 房间 MIXED 仍然拦女学生，因为楼栋那一层不过。）
// 🔴 assign 还要求**学生 enabled**（「学生不存在、已停用或不属于当前学校。」），但 transfer 只查学生存在
//    （「学生不存在。」），不判学校也不判启用——两条文案与判定范围都不同，不能互推。
// CheckInDate/TransferDate/CheckOutDate 都是非空 DateOnly 且无 [Required]：缺字段绑 0001-01-01 而不是报缺。
//
// 入站校验的公共判定（Core 的 MVC 模型错误一律收成 400「请求参数错误。」，桩只关心是不是 400）：
// textValid = [Required][StringLength]；guidsValid = 非空 Guid 交 null 或空串是模型错误、**缺键绑 Guid.Empty 交给外键校验**；
// nullableGuidValid = 可空 Guid 只有空串是模型错误；tooLong = 只有 [StringLength] 没有 [Required] 的可空串；
// boolOrNull = 可空 bool 的绑定域（空白=null，true/false 大小写不敏感，别的字符串是模型错误）；
// pagingOk = PageRequest 的 [Range(1,int.MaxValue)] 与 [Range(1,1000)]。
function textValid(value, max) {
    return !(value === undefined || value === null || value === '' || String(value).length > max);
}

function guidsValid(body, keys) {
    return keys.every((key) => body[key] !== '' && body[key] !== null);
}

function nullableGuidValid(body, key) {
    return body[key] !== '';
}

// 可空串只带 [StringLength]：空串合法（服务再按 Optional 收成 null），超长才是模型错误
function tooLong(value, max) {
    return value !== undefined && value !== null && String(value).length > max;
}

function boolOrNull(value) {
    if (value === undefined || value === null || String(value).trim() === '') return null;
    const text = String(value).trim().toLowerCase();

    return text === 'true' ? true : text === 'false' ? false : 'invalid';
}

function pagingOk(query) {
    const pageIndex = Number(query.pageIndex || 1), pageSize = Number(query.pageSize || 20);

    return pageIndex >= 1 && pageSize >= 1 && pageSize <= 1000;
}

function trimmedOrEmpty(value) {
    return value === undefined || value === null ? '' : String(value).trim();
}

// 床位 → 房间 → 楼栋 的链：列表过滤不看启用，assign/transfer 的上下文判定才看
function dormChainOf(bedId) {
    const bed = schoolDormitoryBeds.find((x) => x.id === bedId),
        room = bed && schoolDormitoryRooms.find((x) => x.id === bed.roomId),
        building = room && schoolDormitoryBuildings.find((x) => x.id === room.buildingId);

    return bed && room && building ? { bed, room, building } : null;
}

// 服务里那段 GetBedContextAsync：同校 + 三层都启用，任一条不满足都是同一条文案
function dormBedContextOf(schoolId, bedId) {
    const chain = dormChainOf(bedId);

    return chain && chain.bed.schoolId === schoolId && chain.bed.enabled && chain.room.enabled &&
        chain.building.enabled ? chain : null;
}

function activeAssignmentOf(key, value) {
    return schoolDormitoryAssignments.find((x) => x.status === 'ACTIVE' && x[key] === value);
}

// NormalizeGender：Require 在前、值域在后（纯空白与非法值文案不同）
function dormitoryGenderOrError(value) {
    const text = trimmedOrEmpty(value);

    if (!text) return { error: '性别限制不能为空。' };
    const gender = text.toUpperCase();

    return gender === 'MALE' || gender === 'FEMALE' || gender === 'MIXED'
        ? { gender } : { error: '性别限制只允许 MALE / FEMALE / MIXED。' };
}

// EnsureGender：性别为空跳过，M/男 与 F/女 先归一，再要求房间与楼栋都放行
function genderMismatchOf(student, room, building) {
    const raw = trimmedOrEmpty(student.gender);

    if (!raw) return false;
    const gender = raw === 'M' || raw === '男' ? 'MALE' : raw === 'F' || raw === '女' ? 'FEMALE' : raw.toUpperCase();

    return (room.genderLimit !== 'MIXED' && room.genderLimit !== gender) ||
        (building.genderLimit !== 'MIXED' && building.genderLimit !== gender);
}


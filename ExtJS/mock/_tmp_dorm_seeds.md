// 宿舍（SchoolDormitoryAdminService，12 端点四类资源）。四张表在 Core/sql/063_school_dormitory.sql，
// 菜单 extjs 行也来自 063：school.student.dormitory（宿舍分配 / route school/student/dormitory /
// component school/student/Dormitory / icon iconfont icon-zhuye / sort 10 / permissionCode 同 code）。
// 四个查询类**都继承 SchoolScopedAdminQuery**（schoolId? + 基类 keyword + enabled），但服务用法各不相同：
//   buildings 判 schoolId?/campusId?/enabled?/keyword(code|name)，排序 **Code asc**；
//   rooms 判 schoolId?/buildingId?/enabled?/keyword(roomNo|name)，排序 **Floor asc → RoomNo asc**（两个 OrderBy 链式）；
//   beds 判 schoolId?/roomId?/enabled?/availableOnly?/keyword(bedNo)，排序 BedNo asc，
//        **Occupied 是第二趟查询算出来的**（只算 status=ACTIVE 的入住记录，历史行不算占用），
//        availableOnly=true 时先取全部 ACTIVE 的 bedId 再排除；
//   assignments 判 schoolId?/studentId?/buildingId?/roomId?/status?/keyword(学号|姓名)，排序 **CheckInDate desc**，
//        **五表 InnerJoin**（学生/床位/房间/楼栋）所以投影直接带 StudentNo/StudentName/BuildingName/RoomNo/BedNo，
//        但也意味着关联不上（学生或床位被物理删）的行不出现；基类的 **enabled 这一列服务根本不判**（表没有该列）。
// 三条 save 同构：外键(存在且同校) → id/exists → not-found → 同域 dup → Require/Normalize → insert 或整行 update，
//   楼栋外键是校区、房间外键是楼栋、床位外键是房间；楼栋与房间的 GenderLimit 走 NormalizeGender
//   （**值域写在源码里：MALE / FEMALE / MIXED**，纯空白先撞「性别限制不能为空。」，别的值撞「性别限制只允许 MALE / FEMALE / MIXED。」）。
// 三条 delete 都是纯 DELETE + 一条下级引用检查，**都没有 not-found 早退**（未命中 200 空操作）；
//   床位的引用检查查的是**所有入住记录（含 TRANSFERRED / CHECKED_OUT 历史）**，所以"没占着但住过"的床位也删不掉。
// 入住三端点没有删除入口：assign 新增 ACTIVE 行；transfer 把老行改成 TRANSFERRED 并**新插一行 ACTIVE**（返回新行 id）；
//   checkout 把 ACTIVE 改成 CHECKED_OUT。两处 [StringLength(500)] 的 Remark 都是可空，交空串按 Optional 存 null。
// 🔴 三层启用：assign/transfer 取床位上下文时要求 **床位 enabled && 房间 enabled && 楼栋 enabled && 同校**，
//    任一层停用都回「床位不存在、已停用或不属于当前学校。」
// 🔴 性别限制：学生性别为 null/空白直接跳过；否则 M/男 → MALE、F/女 → FEMALE，其余按大写值；
//    房间与楼栋都必须是 MIXED 或与归一后的性别相等，否则「学生性别与宿舍楼或房间限制不匹配。」
//    （楼栋 MALE + 房间 MIXED 仍然拦女学生，因为楼栋那一层不过。）
// 🔴 assign 还要求**学生 enabled**（「学生不存在、已停用或不属于当前学校。」），但 transfer 只查学生存在
//    （「学生不存在。」），不判学校也不判启用——两条文案与判定范围都不同，不能互推。
// CheckInDate/TransferDate/CheckOutDate 都是非空 DateOnly 且无 [Required]：缺字段绑 0001-01-01 而不是报缺。
const schoolDormitoryBuildings = [
    { id: 'sch-bld-1', schoolId: 'sch-1', campusId: 'sch-cmp-1', code: 'A', name: 'A 号楼', genderLimit: 'MALE',
        enabled: true, createdAt: new Date(schoolNow - 200 * 864e5).toISOString(), updatedAt: null },
    { id: 'sch-bld-2', schoolId: 'sch-1', campusId: 'sch-cmp-1', code: 'B', name: 'B 号楼', genderLimit: 'FEMALE',
        enabled: true, createdAt: new Date(schoolNow - 190 * 864e5).toISOString(),
        updatedAt: new Date(schoolNow - 30 * 864e5).toISOString() },
    { id: 'sch-bld-3', schoolId: 'sch-1', campusId: 'sch-cmp-2', code: 'C', name: 'C 号楼（混合）', genderLimit: 'MIXED',
        enabled: true, createdAt: new Date(schoolNow - 180 * 864e5).toISOString(), updatedAt: null },
    // 整栋停用：里面的房间和床位即使各自 enabled=true，也照样取不到上下文
    { id: 'sch-bld-4', schoolId: 'sch-1', campusId: 'sch-cmp-1', code: 'D', name: 'D 号楼（停用）', genderLimit: 'MALE',
        enabled: false, createdAt: new Date(schoolNow - 170 * 864e5).toISOString(), updatedAt: null },
    { id: 'sch-bld-5', schoolId: 'sch-2', campusId: 'sch-cmp-3', code: 'E', name: 'E 号楼', genderLimit: 'MIXED',
        enabled: true, createdAt: new Date(schoolNow - 160 * 864e5).toISOString(), updatedAt: null }
];
const schoolDormitoryRooms = [
    { id: 'sch-rm-1', schoolId: 'sch-1', buildingId: 'sch-bld-1', roomNo: '101', name: '男生一号', floor: 1,
        genderLimit: 'MALE', enabled: true, createdAt: new Date(schoolNow - 199 * 864e5).toISOString(), updatedAt: null },
    // 楼栋 MALE + 房间 MIXED：限制仍然生效，用来证明"两层都要过"
    { id: 'sch-rm-2', schoolId: 'sch-1', buildingId: 'sch-bld-1', roomNo: '102', name: '男生二号', floor: 1,
        genderLimit: 'MIXED', enabled: true, createdAt: new Date(schoolNow - 198 * 864e5).toISOString(), updatedAt: null },
    { id: 'sch-rm-3', schoolId: 'sch-1', buildingId: 'sch-bld-2', roomNo: '201', name: '女生一号', floor: 2,
        genderLimit: 'FEMALE', enabled: true, createdAt: new Date(schoolNow - 197 * 864e5).toISOString(), updatedAt: null },
    { id: 'sch-rm-4', schoolId: 'sch-1', buildingId: 'sch-bld-3', roomNo: '301', name: '混合一号', floor: 3,
        genderLimit: 'MIXED', enabled: true, createdAt: new Date(schoolNow - 196 * 864e5).toISOString(), updatedAt: null },
    // 房间自身启用，但所在楼停用
    { id: 'sch-rm-5', schoolId: 'sch-1', buildingId: 'sch-bld-4', roomNo: '401', name: '停用楼里的房间', floor: 4,
        genderLimit: 'MALE', enabled: true, createdAt: new Date(schoolNow - 195 * 864e5).toISOString(), updatedAt: null },
    { id: 'sch-rm-6', schoolId: 'sch-2', buildingId: 'sch-bld-5', roomNo: '501', name: 'E 楼一号', floor: 1,
        genderLimit: 'MIXED', enabled: true, createdAt: new Date(schoolNow - 159 * 864e5).toISOString(), updatedAt: null }
];
const schoolDormitoryBeds = [
    { id: 'sch-bed-1', schoolId: 'sch-1', roomId: 'sch-rm-1', bedNo: '01', enabled: true,
        createdAt: new Date(schoolNow - 194 * 864e5).toISOString(), updatedAt: null },
    { id: 'sch-bed-2', schoolId: 'sch-1', roomId: 'sch-rm-1', bedNo: '02', enabled: true,
        createdAt: new Date(schoolNow - 194 * 864e5).toISOString(), updatedAt: null },
    // 床位自身停用
    { id: 'sch-bed-3', schoolId: 'sch-1', roomId: 'sch-rm-1', bedNo: '03', enabled: false,
        createdAt: new Date(schoolNow - 194 * 864e5).toISOString(), updatedAt: null },
    // 只被历史（CHECKED_OUT）占过：不占床位但删不掉
    { id: 'sch-bed-4', schoolId: 'sch-1', roomId: 'sch-rm-2', bedNo: '01', enabled: true,
        createdAt: new Date(schoolNow - 193 * 864e5).toISOString(), updatedAt: null },
    { id: 'sch-bed-5', schoolId: 'sch-1', roomId: 'sch-rm-3', bedNo: '01', enabled: true,
        createdAt: new Date(schoolNow - 193 * 864e5).toISOString(), updatedAt: null },
    { id: 'sch-bed-6', schoolId: 'sch-1', roomId: 'sch-rm-3', bedNo: '02', enabled: true,
        createdAt: new Date(schoolNow - 193 * 864e5).toISOString(), updatedAt: null },
    { id: 'sch-bed-7', schoolId: 'sch-1', roomId: 'sch-rm-4', bedNo: '01', enabled: true,
        createdAt: new Date(schoolNow - 192 * 864e5).toISOString(), updatedAt: null },
    { id: 'sch-bed-8', schoolId: 'sch-1', roomId: 'sch-rm-5', bedNo: '01', enabled: true,
        createdAt: new Date(schoolNow - 192 * 864e5).toISOString(), updatedAt: null },
    { id: 'sch-bed-9', schoolId: 'sch-2', roomId: 'sch-rm-6', bedNo: '01', enabled: true,
        createdAt: new Date(schoolNow - 158 * 864e5).toISOString(), updatedAt: null }
];
// 三行 ACTIVE + 一行 TRANSFERRED（调宿留下的）+ 一行 CHECKED_OUT（退宿留下的，占着 sch-bed-4 的历史）
const schoolDormitoryAssignments = [
    { id: 'sch-asg-1', schoolId: 'sch-1', studentId: 'sch-stu-1', bedId: 'sch-bed-1', checkInDate: '2025-09-01',
        checkOutDate: null, status: 'ACTIVE', remark: '入学统一分配', checkOutRemark: null,
        createdAt: new Date(schoolNow - 20 * 864e5).toISOString(), updatedAt: null },
    { id: 'sch-asg-2', schoolId: 'sch-1', studentId: 'sch-stu-2', bedId: 'sch-bed-5', checkInDate: '2025-09-01',
        checkOutDate: null, status: 'ACTIVE', remark: null, checkOutRemark: null,
        createdAt: new Date(schoolNow - 20 * 864e5).toISOString(), updatedAt: null },
    // stu-3 的 gender 是 null：这条就是"性别空白跳过限制"的活证据（楼栋与房间其实都是 MIXED，两说都行）
    { id: 'sch-asg-3', schoolId: 'sch-1', studentId: 'sch-stu-3', bedId: 'sch-bed-7', checkInDate: '2025-09-02',
        checkOutDate: null, status: 'ACTIVE', remark: null, checkOutRemark: null,
        createdAt: new Date(schoolNow - 19 * 864e5).toISOString(), updatedAt: null },
    { id: 'sch-asg-4', schoolId: 'sch-1', studentId: 'sch-stu-5', bedId: 'sch-bed-2', checkInDate: '2024-09-01',
        checkOutDate: '2025-09-01', status: 'TRANSFERRED', remark: null, checkOutRemark: '调宿留下的历史行',
        createdAt: new Date(schoolNow - 380 * 864e5).toISOString(),
        updatedAt: new Date(schoolNow - 20 * 864e5).toISOString() },
    { id: 'sch-asg-5', schoolId: 'sch-1', studentId: 'sch-stu-1', bedId: 'sch-bed-4', checkInDate: '2024-02-26',
        checkOutDate: '2024-07-05', status: 'CHECKED_OUT', remark: '寒假临时住过', checkOutRemark: '假期退宿',
        createdAt: new Date(schoolNow - 560 * 864e5).toISOString(),
        updatedAt: new Date(schoolNow - 430 * 864e5).toISOString() }
];
const dormitoryBuildingDtoOf = (x) => ({ id: x.id, schoolId: x.schoolId, campusId: x.campusId, code: x.code,
    name: x.name, genderLimit: x.genderLimit, enabled: x.enabled, createdAt: x.createdAt, updatedAt: x.updatedAt });
const dormitoryRoomDtoOf = (x) => ({ id: x.id, schoolId: x.schoolId, buildingId: x.buildingId, roomNo: x.roomNo,
    name: x.name, floor: x.floor, genderLimit: x.genderLimit, enabled: x.enabled, createdAt: x.createdAt,
    updatedAt: x.updatedAt });
const dormitoryBedDtoOf = (x, occupiedIds) => ({ id: x.id, schoolId: x.schoolId, roomId: x.roomId, bedNo: x.bedNo,
    enabled: x.enabled, occupied: occupiedIds.has(x.id), createdAt: x.createdAt, updatedAt: x.updatedAt });
// Core 的入住列表是五表 InnerJoin 出来的名字：关联不上（学生或床位被物理删）是**整行不出现**，
// 而不是少两个键，所以桩也先 join 再投影，join 不上的直接丢
function joinAssignmentRows(source) {
    const joined = [];

    source.forEach((x) => {
        const brief = studentBriefOf(x.studentId), context = bedContextOf(x.bedId);

        if (brief && context) joined.push(Object.assign({}, x, brief, context));
    });
    return joined;
}

const dormitoryAssignmentDtoOf = (x) => ({ id: x.id, schoolId: x.schoolId, studentId: x.studentId,
    studentNo: x.studentNo, studentName: x.studentName, bedId: x.bedId, buildingName: x.buildingName,
    roomNo: x.roomNo, bedNo: x.bedNo, checkInDate: x.checkInDate, checkOutDate: x.checkOutDate, status: x.status,
    remark: x.remark, checkOutRemark: x.checkOutRemark, createdAt: x.createdAt, updatedAt: x.updatedAt });
function studentBriefOf(studentId) {
    const student = schoolStudents.find((x) => x.id === studentId);

    return student ? { studentNo: student.studentNo, studentName: student.name } : null;
}

function bedContextOf(bedId) {
    const bed = schoolDormitoryBeds.find((x) => x.id === bedId),
        room = bed && schoolDormitoryRooms.find((x) => x.id === bed.roomId),
        building = room && schoolDormitoryBuildings.find((x) => x.id === room.buildingId);

    return building ? { buildingName: building.name, roomNo: room.roomNo, bedNo: bed.bedNo } : null;
}

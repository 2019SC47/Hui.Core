    // ===== 宿舍（SchoolDormitoryAdminController + SchoolDormitoryAdminService）：四类资源 12 端点逐字镜像 =====
    const dormIdOf = (urlPath, kind) => {
        const matched = urlPath.match(new RegExp('^/admin/school/student/dormitory/' + kind + '/([^/]+)$'));

        return matched ? matched[1] : null;
    };

    // ---- 宿舍楼：外键是校区；编码 NormalizeCode 排在"记录不存在"之前 ----
    if (path === '/admin/school/student/dormitory/buildings' && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        if (!pagingOk(query)) return fail(res, 400, 'The PageSize field is out of range.');
        const keyword = (query.keyword || '').trim(), enabled = boolOrNull(query.enabled);

        if (enabled === 'invalid') return fail(res, 400, 'The Enabled field is invalid.');
        const rows = schoolDormitoryBuildings.filter((x) => {
            if (query.schoolId && x.schoolId !== query.schoolId) return false;
            if (query.campusId && x.campusId !== query.campusId) return false;
            if (enabled !== null && x.enabled !== enabled) return false;
            if (keyword && !(String(x.code).includes(keyword) || String(x.name).includes(keyword))) return false;
            return true;
        }).sort((a, b) => String(a.code).localeCompare(String(b.code), 'en'));
        return send(res, 200, page(rows.map(dormitoryBuildingDtoOf), query));
    }
    if (path === '/admin/school/student/dormitory/buildings/save' && req.method === 'POST') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const body = await readBody(req);
        if (!textValid(body.code, 40) || !textValid(body.name, 150) || !textValid(body.genderLimit, 16) ||
            !guidsValid(body, ['schoolId', 'campusId']) || !nullableGuidValid(body, 'Id') ||
            body.enabled === null) return fail(res, 400, 'SaveSchoolDormitoryBuildingInput is invalid.');
        if (!schoolCampuses.some((x) => x.id === body.campusId && x.schoolId === body.schoolId)) {
            return failBiz(res, '校区不存在或不属于当前学校。');
        }
        const id = body.id || guid();
        const code = trimmedOrEmpty(body.code).toUpperCase();

        if (!code) return failBiz(res, '编码不能为空。');
        if (body.id && !schoolDormitoryBuildings.some((x) => x.id === id)) return failBiz(res, '宿舍楼不存在。');
        if (schoolDormitoryBuildings.some((x) => x.id !== id && x.schoolId === body.schoolId && x.code === code)) {
            return failBiz(res, '当前学校下宿舍楼编码已存在。');
        }
        const name = trimmedOrEmpty(body.name);

        if (!name) return failBiz(res, '宿舍楼名称不能为空。');
        const gender = dormitoryGenderOrError(body.genderLimit === undefined ? 'MIXED' : body.genderLimit);

        if (gender.error) return failBiz(res, gender.error);
        const fields = { schoolId: body.schoolId, campusId: body.campusId, code, name, genderLimit: gender.gender,
            enabled: body.enabled === undefined ? true : !!body.enabled };
        const row = schoolDormitoryBuildings.find((x) => x.id === id);
        const now = new Date().toISOString();

        if (row) Object.assign(row, fields, { updatedAt: now });
        else schoolDormitoryBuildings.push(Object.assign({ id, createdAt: now, updatedAt: null }, fields));
        return send(res, 200, id);
    }
    const deleteBuildingId = dormIdOf(path, 'buildings');
    if (deleteBuildingId && req.method === 'DELETE') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        if (schoolDormitoryRooms.some((x) => x.buildingId === deleteBuildingId)) {
            return failBiz(res, '宿舍楼下已有房间，不能删除。');
        }
        const at = schoolDormitoryBuildings.findIndex((x) => x.id === deleteBuildingId);

        if (at >= 0) schoolDormitoryBuildings.splice(at, 1);
        return send(res, 200, null);
    }

    // ---- 房间：外键是楼栋；RoomNo 的 Require 排在"记录不存在"之前（与楼栋段同形但值不同）----
    if (path === '/admin/school/student/dormitory/rooms' && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        if (!pagingOk(query)) return fail(res, 400, 'The PageSize field is out of range.');
        const keyword = (query.keyword || '').trim(), enabled = boolOrNull(query.enabled);

        if (enabled === 'invalid') return fail(res, 400, 'The Enabled field is invalid.');
        const rows = schoolDormitoryRooms.filter((x) => {
            if (query.schoolId && x.schoolId !== query.schoolId) return false;
            if (query.buildingId && x.buildingId !== query.buildingId) return false;
            if (enabled !== null && x.enabled !== enabled) return false;
            if (keyword && !(String(x.roomNo).includes(keyword) || String(x.name).includes(keyword))) return false;
            return true;
        }).sort((a, b) => a.floor - b.floor || String(a.roomNo).localeCompare(String(b.roomNo), 'en'));
        return send(res, 200, page(rows.map(dormitoryRoomDtoOf), query));
    }
    if (path === '/admin/school/student/dormitory/rooms/save' && req.method === 'POST') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const body = await readBody(req);
        const floor = body.floor === undefined || body.floor === null ? 1 : Number(body.floor);

        if (!textValid(body.roomNo, 40) || !textValid(body.name, 150) || !textValid(body.genderLimit, 16) ||
            !guidsValid(body, ['schoolId', 'buildingId']) || !nullableGuidValid(body, 'Id') ||
            body.enabled === null || !Number.isInteger(floor) || floor < -5 || floor > 200) {
            return fail(res, 400, 'SaveSchoolDormitoryRoomInput is invalid.');
        }
        if (!schoolDormitoryBuildings.some((x) => x.id === body.buildingId && x.schoolId === body.schoolId)) {
            return failBiz(res, '宿舍楼不存在或不属于当前学校。');
        }
        const id = body.id || guid();
        const roomNo = trimmedOrEmpty(body.roomNo);

        if (!roomNo) return failBiz(res, '房间号不能为空。');
        if (body.id && !schoolDormitoryRooms.some((x) => x.id === id)) return failBiz(res, '宿舍房间不存在。');
        if (schoolDormitoryRooms.some((x) => x.id !== id && x.buildingId === body.buildingId && x.roomNo === roomNo)) {
            return failBiz(res, '当前宿舍楼下房间号已存在。');
        }
        const name = trimmedOrEmpty(body.name);

        if (!name) return failBiz(res, '房间名称不能为空。');
        const gender = dormitoryGenderOrError(body.genderLimit === undefined ? 'MIXED' : body.genderLimit);

        if (gender.error) return failBiz(res, gender.error);
        const fields = { schoolId: body.schoolId, buildingId: body.buildingId, roomNo, name, floor,
            genderLimit: gender.gender, enabled: body.enabled === undefined ? true : !!body.enabled };
        const row = schoolDormitoryRooms.find((x) => x.id === id);
        const now = new Date().toISOString();

        if (row) Object.assign(row, fields, { updatedAt: now });
        else schoolDormitoryRooms.push(Object.assign({ id, createdAt: now, updatedAt: null }, fields));
        return send(res, 200, id);
    }
    const deleteRoomId = dormIdOf(path, 'rooms');
    if (deleteRoomId && req.method === 'DELETE') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        if (schoolDormitoryBeds.some((x) => x.roomId === deleteRoomId)) {
            return failBiz(res, '房间下已有床位，不能删除。');
        }
        const at = schoolDormitoryRooms.findIndex((x) => x.id === deleteRoomId);

        if (at >= 0) schoolDormitoryRooms.splice(at, 1);
        return send(res, 200, null);
    }

    // ---- 床位：Occupied 只算 ACTIVE 的入住记录，availableOnly 据此排除 ----
    if (path === '/admin/school/student/dormitory/beds' && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        if (!pagingOk(query)) return fail(res, 400, 'The PageSize field is out of range.');
        const keyword = (query.keyword || '').trim(), enabled = boolOrNull(query.enabled),
            availableOnly = boolOrNull(query.availableOnly);

        if (enabled === 'invalid' || availableOnly === 'invalid') return fail(res, 400, 'The Enabled field is invalid.');
        const occupiedIds = new Set(schoolDormitoryAssignments.filter((x) => x.status === 'ACTIVE')
            .map((x) => x.bedId));
        const rows = schoolDormitoryBeds.filter((x) => {
            if (query.schoolId && x.schoolId !== query.schoolId) return false;
            if (query.roomId && x.roomId !== query.roomId) return false;
            if (enabled !== null && x.enabled !== enabled) return false;
            if (availableOnly === true && occupiedIds.has(x.id)) return false;
            if (keyword && !String(x.bedNo).includes(keyword)) return false;
            return true;
        }).sort((a, b) => String(a.bedNo).localeCompare(String(b.bedNo), 'en'));
        return send(res, 200, page(rows.map((x) => dormitoryBedDtoOf(x, occupiedIds)), query));
    }
    if (path === '/admin/school/student/dormitory/beds/save' && req.method === 'POST') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const body = await readBody(req);

        if (!textValid(body.bedNo, 30) || !guidsValid(body, ['schoolId', 'roomId']) ||
            !nullableGuidValid(body, 'Id') || body.enabled === null) {
            return fail(res, 400, 'SaveSchoolDormitoryBedInput is invalid.');
        }
        if (!schoolDormitoryRooms.some((x) => x.id === body.roomId && x.schoolId === body.schoolId)) {
            return failBiz(res, '宿舍房间不存在或不属于当前学校。');
        }
        const id = body.id || guid();
        const bedNo = trimmedOrEmpty(body.bedNo);

        if (!bedNo) return failBiz(res, '床位号不能为空。');
        if (body.id && !schoolDormitoryBeds.some((x) => x.id === id)) return failBiz(res, '床位不存在。');
        if (schoolDormitoryBeds.some((x) => x.id !== id && x.roomId === body.roomId && x.bedNo === bedNo)) {
            return failBiz(res, '当前房间下床位号已存在。');
        }
        const fields = { schoolId: body.schoolId, roomId: body.roomId, bedNo,
            enabled: body.enabled === undefined ? true : !!body.enabled };
        const row = schoolDormitoryBeds.find((x) => x.id === id);
        const now = new Date().toISOString();

        if (row) Object.assign(row, fields, { updatedAt: now });
        else schoolDormitoryBeds.push(Object.assign({ id, createdAt: now, updatedAt: null }, fields));
        return send(res, 200, id);
    }
    const deleteBedId = dormIdOf(path, 'beds');
    if (deleteBedId && req.method === 'DELETE') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        // 🔴 查的是所有入住记录、不限 ACTIVE：住过的床位删不掉，只能停用
        if (schoolDormitoryAssignments.some((x) => x.bedId === deleteBedId)) {
            return failBiz(res, '床位已有住宿历史，不能删除，可改为停用。');
        }
        const at = schoolDormitoryBeds.findIndex((x) => x.id === deleteBedId);

        if (at >= 0) schoolDormitoryBeds.splice(at, 1);
        return send(res, 200, null);
    }

    // ---- 入住记录：五表 InnerJoin，楼栋/房间条件走床位所在的链；基类的 enabled 服务根本不判 ----
    if (path === '/admin/school/student/dormitory/assignments' && req.method === 'GET') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        if (!pagingOk(query)) return fail(res, 400, 'The PageSize field is out of range.');
        const keyword = (query.keyword || '').trim(), status = (query.status || '').trim().toUpperCase();
        const rows = joinAssignmentRows(schoolDormitoryAssignments.filter((x) => {
            if (query.schoolId && x.schoolId !== query.schoolId) return false;
            if (query.studentId && x.studentId !== query.studentId) return false;
            return true;
        })).filter((x) => {
            const chain = dormChainOf(x.bedId);

            if (query.buildingId && (!chain || chain.building.id !== query.buildingId)) return false;
            if (query.roomId && (!chain || chain.room.id !== query.roomId)) return false;
            if (status && x.status !== status) return false;
            if (keyword && !(String(x.studentNo).includes(keyword) || String(x.studentName).includes(keyword))) {
                return false;
            }
            return true;
        }).sort((a, b) => String(b.checkInDate).localeCompare(String(a.checkInDate)));
        return send(res, 200, page(rows.map(dormitoryAssignmentDtoOf), query));
    }
    if (path === '/admin/school/student/dormitory/assignments/assign' && req.method === 'POST') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const body = await readBody(req);

        if (tooLong(body.remark, 500) ||
            !guidsValid(body, ['schoolId', 'studentId', 'bedId']) ||
            body.checkInDate === '') return fail(res, 400, 'AssignSchoolDormitoryInput is invalid.');
        const checkInDate = dateOnlyOr400(res, body.checkInDate, 'CheckInDate');

        if (checkInDate === null) return undefined;
        // 学生这一段判 enabled，文案也把三种情况并成一条
        const student = schoolStudents.find((x) => x.id === body.studentId && x.schoolId === body.schoolId && x.enabled);

        if (!student) return failBiz(res, '学生不存在、已停用或不属于当前学校。');
        const chain = dormBedContextOf(body.schoolId, body.bedId);

        if (!chain) return failBiz(res, '床位不存在、已停用或不属于当前学校。');
        if (genderMismatchOf(student, chain.room, chain.building)) {
            return failBiz(res, '学生性别与宿舍楼或房间限制不匹配。');
        }
        if (activeAssignmentOf('studentId', body.studentId)) return failBiz(res, '该学生已有在住宿舍，请使用调宿。');
        if (activeAssignmentOf('bedId', body.bedId)) return failBiz(res, '该床位已被占用。');
        const id = guid();

        schoolDormitoryAssignments.push({ id, schoolId: body.schoolId, studentId: body.studentId,
            bedId: body.bedId, checkInDate, checkOutDate: null, status: 'ACTIVE',
            remark: trimmedOrEmpty(body.remark) || null, checkOutRemark: null,
            createdAt: new Date().toISOString(), updatedAt: null });
        return send(res, 200, id);
    }
    if (path === '/admin/school/student/dormitory/assignments/transfer' && req.method === 'POST') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const body = await readBody(req);

        if (tooLong(body.remark, 500) ||
            !guidsValid(body, ['assignmentId', 'newBedId']) || body.transferDate === '') {
            return fail(res, 400, 'TransferSchoolDormitoryInput is invalid.');
        }
        const transferDate = dateOnlyOr400(res, body.transferDate, 'TransferDate');

        if (transferDate === null) return undefined;
        const current = schoolDormitoryAssignments.find((x) => x.id === body.assignmentId && x.status === 'ACTIVE');

        if (!current) return failBiz(res, '当前入住记录不存在或已退宿。');
        if (current.bedId === body.newBedId) return failBiz(res, '新床位不能与当前床位相同。');
        if (transferDate < current.checkInDate) return failBiz(res, '调宿日期不能早于入住日期。');
        // 🔴 transfer 只查学生存在，不判学校也不判启用（与 assign 不同一条文案）
        const student = schoolStudents.find((x) => x.id === current.studentId);

        if (!student) return failBiz(res, '学生不存在。');
        const chain = dormBedContextOf(current.schoolId, body.newBedId);

        if (!chain) return failBiz(res, '床位不存在、已停用或不属于当前学校。');
        if (genderMismatchOf(student, chain.room, chain.building)) {
            return failBiz(res, '学生性别与宿舍楼或房间限制不匹配。');
        }
        if (activeAssignmentOf('bedId', body.newBedId)) return failBiz(res, '新床位已被占用。');
        // 事务：老行改 TRANSFERRED 并写 checkOutDate/checkOutRemark，再新插一行 ACTIVE，返回的是**新行 id**
        const now = new Date().toISOString(), remark = trimmedOrEmpty(body.remark) || null;

        Object.assign(current, { status: 'TRANSFERRED', checkOutDate: transferDate,
            checkOutRemark: trimmedOrEmpty(body.remark) || null, updatedAt: now });
        const id = guid();

        schoolDormitoryAssignments.push({ id, schoolId: current.schoolId, studentId: current.studentId,
            bedId: body.newBedId, checkInDate: transferDate, checkOutDate: null, status: 'ACTIVE', remark,
            checkOutRemark: null, createdAt: now, updatedAt: null });
        return send(res, 200, id);
    }
    if (path === '/admin/school/student/dormitory/assignments/checkout' && req.method === 'POST') {
        if (!internalUser(req)) return fail(res, 401, '未登录');
        const body = await readBody(req);

        if (tooLong(body.remark, 500) || !guidsValid(body, ['assignmentId']) ||
            body.checkOutDate === '') return fail(res, 400, 'CheckoutSchoolDormitoryInput is invalid.');
        const checkOutDate = dateOnlyOr400(res, body.checkOutDate, 'CheckOutDate');

        if (checkOutDate === null) return undefined;
        const current = schoolDormitoryAssignments.find((x) => x.id === body.assignmentId && x.status === 'ACTIVE');

        if (!current) return failBiz(res, '当前入住记录不存在或已退宿。');
        if (checkOutDate < current.checkInDate) return failBiz(res, '退宿日期不能早于入住日期。');
        Object.assign(current, { status: 'CHECKED_OUT', checkOutDate,
            checkOutRemark: trimmedOrEmpty(body.remark) || null, updatedAt: new Date().toISOString() });
        return send(res, 200, null);
    }


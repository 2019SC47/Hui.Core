const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')

const root = path.resolve(__dirname, '..')
const api = fs.readFileSync(path.join(root, 'src/api/school-teaching-operation.ts'), 'utf8')
const view = fs.readFileSync(path.join(root, 'src/views/school/attendance/index.vue'), 'utf8')
const controller = fs.readFileSync(
  path.join(root, '../Core/modules/School/Hui.Core.School.Admin.HttpApi/Controllers/SchoolTeachingOperationAdminController.cs'),
  'utf8'
)

assert.match(controller, /\[HttpGet\("attendance\/changes"\)\]/)
assert.match(controller, /\[HttpPost\("attendance\/correct"\)\]/)
assert.match(controller, /\[HttpPost\("attendance\/revoke"\)\]/)
assert.match(api, /getAttendanceChangesApi/)
assert.match(api, /correctAttendanceApi/)
assert.match(api, /revokeAttendanceApi/)
assert.match(api, /'\/admin\/school\/teaching-operation\/attendance\/changes'/)
assert.match(api, /'\/admin\/school\/teaching-operation\/attendance\/correct'/)
assert.match(api, /'\/admin\/school\/teaching-operation\/attendance\/revoke'/)

assert.match(view, /correctAttendanceApi/)
assert.match(view, /revokeAttendanceApi/)
assert.match(view, /getAttendanceChangesApi/)
assert.match(view, /请填写原因/)
assert.match(view, /这条考勤会从列表消失，变更记录仍保留/)
assert.match(view, /还没有考勤记录。需要登记时，先录入一条。/)
assert.match(view, /这条考勤还没有变更记录。/)
assert.match(view, /这个课次还没有变更记录。/)
assert.match(view, /本课次变更记录/)
assert.doesNotMatch(view, /\{\{[^}]*studentId/)
assert.doesNotMatch(view, /\{\{[^}]*recordedByTeacherId/)
assert.doesNotMatch(view, /\{\{[^}]*teachingClassId/)
assert.doesNotMatch(view, /\{\{[^}]*changedByTeacherId/)
assert.doesNotMatch(view, /openForm\(row/)

console.log('[PASS] AdminWeb 考勤更正、撤销与变更记录契约通过')

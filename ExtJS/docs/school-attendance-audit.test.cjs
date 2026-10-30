const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')

const root = path.resolve(__dirname, '..')
const view = fs.readFileSync(path.join(root, 'hui/app/view/school/teaching/Attendance.js'), 'utf8')
const stub = fs.readFileSync(path.join(root, 'mock/contract-stub.mjs'), 'utf8')
const controller = fs.readFileSync(
  path.join(root, '../Core/modules/School/Hui.Core.School.Admin.HttpApi/Controllers/SchoolTeachingOperationAdminController.cs'),
  'utf8'
)

assert.match(controller, /\[HttpPost\("attendance\/correct"\)\]/)
assert.match(controller, /\[HttpPost\("attendance\/revoke"\)\]/)
assert.match(controller, /\[HttpGet\("attendance\/changes"\)\]/)
assert.match(view, /attendance\/correct/)
assert.match(view, /attendance\/revoke/)
assert.match(view, /attendance\/changes/)
assert.match(view, /这条考勤会从列表消失，变更记录仍保留/)
assert.match(view, /请填写原因/)
assert.match(view, /还没有考勤记录。选择课次后点查询，或先录入一条。/)
assert.match(view, /这条考勤还没有变更记录。/)
assert.match(view, /这个课次还没有变更记录。/)
assert.doesNotMatch(view, /data-act="edit"/)
assert.doesNotMatch(view, /未知学生（' \+ item\.studentId/)
assert.match(stub, /attendance\/correct/)
assert.match(stub, /attendance\/revoke/)
assert.match(stub, /attendance\/changes/)
assert.match(stub, /考勤记录不存在。/)
assert.match(stub, /操作教师不存在或不属于当前学校。/)

console.log('[PASS] ExtJS 考勤更正、撤销与变更记录契约通过')

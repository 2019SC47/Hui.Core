import fs from 'node:fs';

const helpers = 'D:/Project/PEMS/ExtJS/mock/_tmp_dorm_helpers.md';
const api = 'D:/Project/PEMS/ExtJS/mock/_tmp_dorm_api.md';

let h = fs.readFileSync(helpers, 'utf8');
function repH(from, to) {
    const c = h.split(from).length - 1;
    if (c !== 1) throw new Error(`helpers count ${c} for ${JSON.stringify(from.slice(0, 40))}`);
    h = h.split(from).join(to);
}
repH('function guidsValid(body, keys) {\n    return keys.every((key) => body[key] !== \'\' && body[key] !== undefined);\n}',
    '// 非空 Guid：缺键、null、空串三种都是模型绑定错误（缺键在真机是绑不上而不是绑 Guid.Empty 的情况只有 JSON 里整个不写这一项）\n' +
    'function guidsValid(body, keys) {\n    return keys.every((key) => body[key] !== \'\' && body[key] !== undefined && body[key] !== null);\n}');
repH('function nullableGuidValid(body, key) {\n    return body[key] !== \'\';\n}',
    '// 可空 Guid：只有空串是模型错误，缺键/null 都绑成 null\nfunction nullableGuidValid(body, key) {\n    return body[key] !== \'\';\n}\n\n' +
    '// [StringLength] 但没有 [Required] 的可空串：交多长都算模型错误，空串合法（服务再按 Optional 收成 null）\n' +
    'function tooLong(value, max) {\n    return value !== undefined && value !== null && String(value).length > max;\n}');
fs.writeFileSync(helpers, h);

let a = fs.readFileSync(api, 'utf8');
const n = a.split("!textValid(body.remark === undefined ? 'x' : body.remark, 500) ||").length - 1;
if (n !== 3) throw new Error(`remark 守卫命中 ${n}`);
a = a.split("!textValid(body.remark === undefined ? 'x' : body.remark, 500) ||").join('tooLong(body.remark, 500) ||');
fs.writeFileSync(api, a);
console.log('helpers + remark guards fixed');

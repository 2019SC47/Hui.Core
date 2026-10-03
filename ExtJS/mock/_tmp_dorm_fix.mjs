import fs from 'node:fs';

function patchFile(p, edits) {
    let t = fs.readFileSync(p, 'utf8');
    for (const [from, to, expect] of edits) {
        const c = t.split(from).length - 1;
        if (c !== (expect === undefined ? 1 : expect)) throw new Error(`${p.split('/').pop()}: count ${c} for ${JSON.stringify(from.slice(0, 48))}`);
        t = t.split(from).join(to);
    }
    fs.writeFileSync(p, t);
    console.log(p.split('/').pop(), 'ok');
}

patchFile('D:/Project/PEMS/ExtJS/mock/_tmp_dorm_helpers.md', [
    ["    return keys.every((key) => body[key] !== '' && body[key] !== undefined);",
        "    return keys.every((key) => body[key] !== '' && body[key] !== null);"],
    ['// textValid = [Required][StringLength]；guidsValid = 非空 Guid 交空串；nullableGuidValid = 可空 Guid 交空串；',
        '// textValid = [Required][StringLength]；guidsValid = 非空 Guid 交 null 或空串是模型错误、**缺键绑 Guid.Empty 交给外键校验**；\n' +
        '// nullableGuidValid = 可空 Guid 只有空串是模型错误；tooLong = 只有 [StringLength] 没有 [Required] 的可空串；'],
    ['function nullableGuidValid(body, key) {\n    return body[key] !== \'\';\n}',
        'function nullableGuidValid(body, key) {\n    return body[key] !== \'\';\n}\n\n' +
        '// 可空串只带 [StringLength]：空串合法（服务再按 Optional 收成 null），超长才是模型错误\n' +
        'function tooLong(value, max) {\n    return value !== undefined && value !== null && String(value).length > max;\n}']
]);

patchFile('D:/Project/PEMS/ExtJS/mock/_tmp_dorm_api.md', [
    ["!textValid(body.remark === undefined ? 'x' : body.remark, 500) ||", 'tooLong(body.remark, 500) ||', 3]
]);

// 临时：会员治理 + 系统通知的契约断言。跑完删除。
const BASE = 'http://localhost:5000/api/v1';
let token = null;
const results = [];

function check(name, ok, detail) { results.push({ name, ok: !!ok, detail }); }

async function call(method, path, body) {
    const res = await fetch(BASE + path, {
        method,
        headers: Object.assign({ 'Content-Type': 'application/json' }, token ? { Authorization: 'Bearer ' + token } : {}),
        body: body === undefined ? undefined : JSON.stringify(body)
    });
    const text = await res.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch (e) { data = text; }
    return { status: res.status, data };
}
const msg = (d) => (d && (d.title || d.detail)) || '';

async function login() {
    const prepare = await call('POST', '/internal/auth/prepare', { account: 'hui', password: '123456' });
    const step = await call('POST', '/internal/auth/login', { loginTicket: prepare.data.loginTicket, orgId: prepare.data.organizations[0].orgId });
    token = step.data.accessToken;
    check('L1 登录', !!token);
}

async function run() {
    await login();

    // ===== 会员列表 =====
    const list = await call('GET', '/admin/members?pageIndex=1&pageSize=20');
    check('M1 分页结构', list.status === 200 && Array.isArray(list.data.items) && list.data.totalCount === 58,
        list.data && list.data.totalCount);
    check('M2 DTO 字段齐全', Object.keys(list.data.items[0]).sort().join() ===
        'account,balance,continuousCheckinDays,experience,growthLevel,isSuper,lastCheckinDate,level,nickname,points,superExpiresAt,totalCheckinCount,userId',
    Object.keys(list.data.items[0]).join());
    check('M3 isSuper 与 level 一致', list.data.items.every((x) => x.isSuper === (x.level === 'super')));
    check('M4 超级行带到期时间', list.data.items.filter((x) => x.isSuper).every((x) => !!x.superExpiresAt));

    const superOnly = await call('GET', '/admin/members?level=super&pageIndex=1&pageSize=50');
    const normalOnly = await call('GET', '/admin/members?level=normal&pageIndex=1&pageSize=50');
    check('M5 等级过滤互斥且覆盖全量',
        superOnly.data.items.every((x) => x.isSuper) && normalOnly.data.items.every((x) => !x.isSuper) &&
        superOnly.data.totalCount + normalOnly.data.totalCount === 58,
        superOnly.data.totalCount + ' + ' + normalOnly.data.totalCount);

    const one = list.data.items.find((x) => !!x.nickname);
    const byKeyword = await call('GET', '/admin/members?keyword=' + encodeURIComponent(one.nickname) + '&pageIndex=1&pageSize=5');
    check('M6 keyword 命中昵称', byKeyword.data.items.some((x) => x.userId === one.userId), byKeyword.data.totalCount);

    // ===== 超管设置 =====
    const target = list.data.items.find((x) => !x.isSuper);
    const badExpiry = await call('PUT', '/admin/members/super', { userId: target.userId, expiresAt: '2020-01-01T00:00:00.000Z' });
    check('M7 过期时间 403', badExpiry.status === 403 && msg(badExpiry.data) === '超级会员到期时间必须晚于当前时间。',
        badExpiry.status + ' ' + msg(badExpiry.data));
    const noUser = await call('PUT', '/admin/members/super', { userId: '00000000-0000-0000-0000-ffffffffffff' });
    check('M8 用户不存在 403', noUser.status === 403 && msg(noUser.data) === '用户不存在。', msg(noUser.data));

    const setSuper = await call('PUT', '/admin/members/super', { userId: target.userId, expiresAt: '2099-01-01T00:00:00.000Z' });
    check('M9 设超管 200 空 body', setSuper.status === 200 && setSuper.data === null, setSuper.status);
    let row = (await call('GET', '/admin/members?keyword=' + encodeURIComponent(target.account) + '&pageIndex=1&pageSize=5')).data.items[0];
    check('M10 设超管后 isSuper 生效', row.isSuper === true && row.level === 'super' && !!row.superExpiresAt);

    const noExpiry = await call('PUT', '/admin/members/super', { userId: target.userId, expiresAt: null });
    row = (await call('GET', '/admin/members?keyword=' + encodeURIComponent(target.account) + '&pageIndex=1&pageSize=5')).data.items[0];
    check('M11 到期留空=永久（仍算超级）', noExpiry.status === 200 && row.isSuper === true && row.superExpiresAt === null);

    const unsuper = await call('DELETE', '/admin/members/super/' + target.userId);
    row = (await call('GET', '/admin/members?keyword=' + encodeURIComponent(target.account) + '&pageIndex=1&pageSize=5')).data.items[0];
    check('M12 取消超管 200 且回落 normal', unsuper.status === 200 && row.isSuper === false && row.level === 'normal');

    // ===== 资产调整 =====
    const base = await call('GET', '/admin/members?keyword=' + encodeURIComponent(target.account) + '&pageIndex=1&pageSize=5');
    const before = base.data.items[0];
    const zero = await call('POST', `/admin/members/${target.userId}/account/adjust`, { assetType: 'BALANCE', amount: 0 });
    check('A1 金额为 0 → 403', zero.status === 403 && msg(zero.data) === '调整金额不能为 0。', msg(zero.data));
    const badType = await call('POST', `/admin/members/${target.userId}/account/adjust`, { assetType: 'GOLD', amount: 5 });
    check('A2 资产类型无效 → 403', badType.status === 403 && msg(badType.data) === '资产类型无效。', msg(badType.data));
    const fracPoints = await call('POST', `/admin/members/${target.userId}/account/adjust`, { assetType: 'POINTS', amount: 1.5 });
    check('A3 积分必须整数 → 403', fracPoints.status === 403 && msg(fracPoints.data) === '积分调整必须为整数。', msg(fracPoints.data));

    const plus = await call('POST', `/admin/members/${target.userId}/account/adjust`, { assetType: 'BALANCE', amount: 12.5, remark: '补发' });
    let after = (await call('GET', '/admin/members?keyword=' + encodeURIComponent(target.account) + '&pageIndex=1&pageSize=5')).data.items[0];
    check('A4 余额增加两位小数', plus.status === 200 && Math.abs(after.balance - (before.balance + 12.5)) < 1e-6,
        before.balance + ' → ' + after.balance);

    const overdraw = await call('POST', `/admin/members/${target.userId}/account/adjust`, { assetType: 'BALANCE', amount: -(after.balance + 1) });
    check('A5 余额不足 → 403', overdraw.status === 403 && msg(overdraw.data) === '账户余额不足。', msg(overdraw.data));
    const pointOk = await call('POST', `/admin/members/${target.userId}/account/adjust`, { assetType: 'POINTS', amount: 300 });
    after = (await call('GET', '/admin/members?keyword=' + encodeURIComponent(target.account) + '&pageIndex=1&pageSize=5')).data.items[0];
    check('A6 积分增加', pointOk.status === 200 && after.points === before.points + 300);
    const pointBad = await call('POST', `/admin/members/${target.userId}/account/adjust`, { assetType: 'POINTS', amount: -(after.points + 1) });
    check('A7 积分不足 → 403', pointBad.status === 403 && msg(pointBad.data) === '账户积分不足。', msg(pointBad.data));

    // ===== 经验调整 =====
    const g0 = (await call('GET', '/admin/members?keyword=' + encodeURIComponent(target.account) + '&pageIndex=1&pageSize=5')).data.items[0];
    const gZero = await call('POST', `/admin/members/${target.userId}/growth/adjust`, { deltaExperience: 0 });
    check('G1 经验为 0 → 403', gZero.status === 403 && msg(gZero.data) === '经验值调整不能为 0。', msg(gZero.data));
    // Core 先判 delta 再判用户：陌生 id + delta=0 应命中"不能为 0"
    const gOrder = await call('POST', '/admin/members/00000000-0000-0000-0000-ffffffffffff/growth/adjust', { deltaExperience: 0 });
    check('G2 校验顺序：先 delta 后用户', gOrder.status === 403 && msg(gOrder.data) === '经验值调整不能为 0。', msg(gOrder.data));
    const gBadUser = await call('POST', '/admin/members/00000000-0000-0000-0000-ffffffffffff/growth/adjust', { deltaExperience: 5 });
    check('G3 用户不存在 → 403', gBadUser.status === 403 && msg(gBadUser.data) === '用户不存在。', msg(gBadUser.data));

    const gUp = await call('POST', `/admin/members/${target.userId}/growth/adjust`, { deltaExperience: 250 });
    const g1 = (await call('GET', '/admin/members?keyword=' + encodeURIComponent(target.account) + '&pageIndex=1&pageSize=5')).data.items[0];
    check('G4 经验增加并重算等级 Lv=max(1,exp/100+1)',
        gUp.status === 200 && g1.experience === g0.experience + 250 &&
        g1.growthLevel === Math.max(1, Math.trunc(g1.experience / 100) + 1),
        g0.experience + '→' + g1.experience + ' Lv' + g1.growthLevel);
    const gDown = await call('POST', `/admin/members/${target.userId}/growth/adjust`, { deltaExperience: -(g1.experience + 1) });
    check('G5 经验不足 → 403', gDown.status === 403 && msg(gDown.data) === '经验值不足。', msg(gDown.data));

    // ===== 系统通知 =====
    const n0 = await call('GET', '/admin/system/notifications?pageIndex=1&pageSize=20');
    check('N1 分页结构', n0.status === 200 && n0.data.totalCount === 40 && n0.data.items.length === 20, n0.data.totalCount);
    check('N2 DTO 字段', Object.keys(n0.data.items[0]).sort().join() ===
        'content,createdAt,id,isRead,readAt,title,userId,userName', Object.keys(n0.data.items[0]).join());
    check('N3 接收人已 join', n0.data.items.every((x) => !!x.userName));
    check('N4 createdAt 倒序', n0.data.items.every((x, i, a) => i === 0 || a[i - 1].createdAt >= x.createdAt));
    check('N5 已读行才有 readAt', n0.data.items.every((x) => x.isRead === !!x.readAt));

    const receiver = n0.data.items[0];
    const byUser = await call('GET', '/admin/system/notifications?userId=' + receiver.userId + '&pageIndex=1&pageSize=20');
    check('N6 按接收人过滤', byUser.data.items.every((x) => x.userId === receiver.userId));
    const nKeyword = await call('GET', '/admin/system/notifications?keyword=' + encodeURIComponent(receiver.title) + '&pageIndex=1&pageSize=20');
    check('N7 关键字命中标题', nKeyword.data.items.some((x) => x.id === receiver.id), nKeyword.data.totalCount);
    const future = await call('GET', '/admin/system/notifications?from=2099-01-01T00:00:00.000Z&pageIndex=1&pageSize=20');
    check('N8 from 过滤生效', future.data.totalCount === 0, future.data.totalCount);

    const noTitle = await call('POST', '/admin/system/notifications', { title: '  ', content: 'x' });
    check('N9 空标题 400（参数校验）', noTitle.status === 400, noTitle.status);
    const longTitle = await call('POST', '/admin/system/notifications', { title: 'A'.repeat(201) });
    check('N10 超长标题 400', longTitle.status === 400, longTitle.status);

    const single = await call('POST', '/admin/system/notifications', { userId: receiver.userId, title: '断言单发', content: '只发一个人' });
    check('N11 单发返回人数 1', single.status === 200 && single.data === 1, single.data);
    const afterSingle = await call('GET', '/admin/system/notifications?keyword=' + encodeURIComponent('断言单发') + '&pageIndex=1&pageSize=20');
    check('N12 单发落一条未读', afterSingle.data.totalCount === 1 && afterSingle.data.items[0].isRead === false);

    const disabled = (await call('GET', '/admin/system/users?pageIndex=1&pageSize=1000')).data.items.find((u) => u.state === 0);
    const toDisabled = await call('POST', '/admin/system/notifications', { userId: disabled.id, title: '断言停用' });
    check('N13 收件人停用返回 0 而不是报错（Core 口径）', toDisabled.status === 200 && toDisabled.data === 0, toDisabled.data);

    const broadcast = await call('POST', '/admin/system/notifications', { title: '断言群发', content: null });
    const activeCount = (await call('GET', '/admin/system/users?pageIndex=1&pageSize=1000')).data.items.filter((u) => u.state === 1).length;
    check('N14 群发=全部启用用户数', broadcast.status === 200 && broadcast.data === activeCount, broadcast.data + ' vs ' + activeCount);
    const afterAll = await call('GET', '/admin/system/notifications?pageIndex=1&pageSize=5');
    check('N15 群发后进总数且正文可为 null', afterAll.data.totalCount === 40 + 1 + activeCount &&
        afterAll.data.items[0].content === null, afterAll.data.totalCount);

    // 400→403 收敛回归：这些必须是 403
    const dupRole = await call('POST', '/admin/system/roles/save', { code: 'user-mgr', name: 'x' });
    check('S1 角色编码重复 403 + 带句号', dupRole.status === 403 && msg(dupRole.data) === '角色编码已存在。',
        dupRole.status + ' ' + msg(dupRole.data));
    const dupDict = await call('POST', '/admin/system/dicts/type/save', { code: 'gender', name: 'x' });
    check('S2 字典编码重复 403', dupDict.status === 403 && msg(dupDict.data) === '字典编码已存在。',
        dupDict.status + ' ' + msg(dupDict.data));
    const dupOrg = await call('POST', '/admin/system/orgs/save', { code: 'NBDL', name: 'x' });
    check('S3 组织编码重复 403', dupOrg.status === 403 && msg(dupOrg.data) === '组织编码已存在。',
        dupOrg.status + ' ' + msg(dupOrg.data));
    const delParentOrg = await call('DELETE', '/admin/system/orgs/o-root');
    check('S4 有子组织不可删 403', delParentOrg.status === 403 && msg(delParentOrg.data) === '请先删除子组织。',
        delParentOrg.status + ' ' + msg(delParentOrg.data));
    const badMenu = await call('POST', '/admin/system/menus/save', { code: '', name: '' });
    check('S5 菜单必填 403', badMenu.status === 403 && msg(badMenu.data) === '菜单编码和名称不能为空。',
        badMenu.status + ' ' + msg(badMenu.data));
    const delRoleUsed = await call('DELETE', '/admin/system/roles/r-nope');
    check('S6 删除不存在的角色仍 204（Core 不校验存在性）', delRoleUsed.status === 204,
        delRoleUsed.status + ' ' + msg(delRoleUsed.data));
    const selfParent = await call('POST', '/admin/system/orgs/save', { id: 'o-tech', code: 'RD', name: '研发中心', parentId: 'o-tech' });
    check('S7 上级选自己 403', selfParent.status === 403 && msg(selfParent.data) === '组织不能选择自己作为父级。',
        selfParent.status + ' ' + msg(selfParent.data));
    const moveToChild = await call('POST', '/admin/system/orgs/save', { id: 'o-root', code: 'NBDL', name: '宁波港东南物流集团', parentId: 'o-zs-1' });
    check('S8 移到无祖先关系的组织 200（Core 只拦真正的环）', moveToChild.status === 200,
        moveToChild.status + ' ' + msg(moveToChild.data));
    await call('POST', '/admin/system/orgs/save', { id: 'o-root', code: 'NBDL', name: '宁波港东南物流集团', parentId: null });
    const moveToRealChild = await call('POST', '/admin/system/orgs/save', { id: 'o-root', code: 'NBDL', name: '宁波港东南物流集团', parentId: 'o-tech' });
    check('S8b 移到自己的下级 403', moveToRealChild.status === 403 && msg(moveToRealChild.data) === '不能把组织移动到自己的下级组织。',
        moveToRealChild.status + ' ' + msg(moveToRealChild.data));
    const leafOrg = await call('POST', '/admin/system/orgs/save', { code: 'TMP', name: '断言临时组织', parentId: 'o-root', sort: 90 });
    const delLeaf = await call('DELETE', '/admin/system/orgs/' + leafOrg.data);
    check('S9 无子组织可删 204', delLeaf.status === 204, delLeaf.status + ' ' + msg(delLeaf.data));
}

run().then(() => {
    const bad = results.filter((r) => !r.ok);
    results.forEach((r) => console.log((r.ok ? 'PASS ' : 'FAIL ') + r.name + (r.ok ? '' : '  << ' + r.detail)));
    console.log('---');
    console.log((results.length - bad.length) + '/' + results.length + ' passed');
    process.exit(bad.length ? 1 : 0);
}).catch((e) => { console.error('ABORT', e); process.exit(2); });

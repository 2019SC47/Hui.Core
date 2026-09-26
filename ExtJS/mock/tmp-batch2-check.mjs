// 内容治理第二批契约断言：tags / boards / board-managers + 作者名列。跑完即可删除。
const BASE = 'http://localhost:5000/api/v1';
let token = null;
const results = [];

function check(name, condition, detail) {
    results.push({ name, pass: !!condition, detail });
}

async function call(method, path, body) {
    const res = await fetch(BASE + path, {
        method,
        headers: Object.assign({ 'Content-Type': 'application/json' },
            token ? { Authorization: 'Bearer ' + token } : {}),
        body: body === undefined ? undefined : JSON.stringify(body)
    });
    let data = null;
    const text = await res.text();
    try { data = text ? JSON.parse(text) : null; } catch (e) { data = text; }
    return { status: res.status, data };
}

const message = (data) => (data && (data.title || (data.error && data.error.message))) || '';

async function login() {
    const prepare = await call('POST', '/internal/auth/prepare', { account: 'hui', password: '123456' });
    const step = await call('POST', '/internal/auth/login', {
        loginTicket: prepare.data.loginTicket, orgId: prepare.data.organizations[0].orgId
    });
    token = step.data.accessToken;
    check('L1 两步登录拿到 token', !!token, JSON.stringify(step.data).slice(0, 120));
}

function byId(list, id) { return list.find((x) => x.id === id); }

async function run() {
    await login();

    // ===== 列表 DTO 的别名字段 =====
    const tags = await call('GET', '/admin/blog/tags');
    check('T1 tags 是裸数组', Array.isArray(tags.data), typeof tags.data);
    check('T2 tags 按 sort 升序', tags.data.every((x, i, a) => i === 0 || a[i - 1].sort <= x.sort));
    check('T3 tags 只有四字段', tags.data.every((x) => Object.keys(x).sort().join() === 'enabled,id,name,sort'),
        Object.keys(tags.data[0]).join());

    const posts = await call('GET', '/admin/blog/posts?pageIndex=1&pageSize=5');
    check('P1 博客列表带 authorName', posts.data.items.every((x) => !!x.authorName), posts.data.items[0].authorName);

    const topics = await call('GET', '/admin/forum/topics?pageIndex=1&pageSize=5');
    check('P2 主题列表带 authorName', topics.data.items.every((x) => !!x.authorName), topics.data.items[0].authorName);

    const sp = await call('GET', '/admin/space/posts?pageIndex=1&pageSize=5');
    check('P3 动态列表带 userName', sp.data.items.every((x) => !!x.userName), sp.data.items[0].userName);

    // ===== 标签保存 / 删除 =====
    const badName = await call('POST', '/admin/blog/tags/save', { name: '  ', sort: 1 });
    check('T4 空名 403 + 原文案', badName.status === 403 && message(badName.data) === '标签名称不能为空。',
        badName.status + ' ' + message(badName.data));
    const dupName = await call('POST', '/admin/blog/tags/save', { name: '技术', sort: 1 });
    check('T5 重名 403 + 原文案', dupName.status === 403 && message(dupName.data) === '标签名称已存在。',
        dupName.status + ' ' + message(dupName.data));

    const created = await call('POST', '/admin/blog/tags/save', { name: '断言标签', sort: 999, enabled: false });
    const newId = created.data;
    check('T6 新增返回裸 GUID', created.status === 200 && typeof newId === 'string' && newId.length > 10, String(newId));
    const afterCreate = await call('GET', '/admin/blog/tags');
    const createdRow = byId(afterCreate.data, newId);
    check('T7 新标签落表且带 enabled=false', createdRow && createdRow.enabled === false && createdRow.sort === 999);

    // 同名再保存自己，不应命中重名
    const selfDup = await call('POST', '/admin/blog/tags/save', { id: newId, name: '断言标签', sort: 990, enabled: true });
    check('T8 改名成自己不算重名', selfDup.status === 200 && selfDup.data === newId, selfDup.status);
    const afterSelf = byId((await call('GET', '/admin/blog/tags')).data, newId);
    check('T9 保存写回 sort/enabled', afterSelf.sort === 990 && afterSelf.enabled === true);

    // Core 用 input.Id ?? New()：给了不存在的 id 会按该 id 落一行
    const ghostId = '00000000-0000-0000-0000-ffffffffffff';
    const ghost = await call('POST', '/admin/blog/tags/save', { id: ghostId, name: '幽灵标签', sort: 991 });
    const ghostRow = byId((await call('GET', '/admin/blog/tags')).data, ghostId);
    check('T10 未知 id 按该 id 插入', ghost.status === 200 && ghost.data === ghostId && !!ghostRow);

    const usedTag = await call('GET', '/admin/blog/tags');
    const inUse = usedTag.data.find((x) => x.name === '技术');
    const delUsed = await call('DELETE', '/admin/blog/tags/' + inUse.id);
    check('T11 在用标签 403', delUsed.status === 403 && message(delUsed.data) === '标签仍被博客使用，不能删除。',
        delUsed.status + ' ' + message(delUsed.data));
    const delGhost = await call('DELETE', '/admin/blog/tags/' + ghostId);
    check('T12 删不存在的标签仍 204（Core 无 404）', delGhost.status === 204, delGhost.status);
    await call('DELETE', '/admin/blog/tags/' + newId);
    const afterDelete = await call('GET', '/admin/blog/tags');
    check('T13 未引用标签删除生效', !byId(afterDelete.data, newId) && afterDelete.data.length === usedTag.data.length - 2,
        usedTag.data.length + ' -> ' + afterDelete.data.length);

    // ===== 版块保存 =====
    const boards0 = await call('GET', '/admin/forum/boards');
    check('B1 boards 是裸数组且按 sort', Array.isArray(boards0.data) &&
        boards0.data.every((x, i, a) => i === 0 || a[i - 1].sort <= x.sort));
    check('B2 board 字段齐全', boards0.data.every((x) =>
        Object.keys(x).sort().join() === 'code,description,enabled,icon,id,name,parentId,sort'),
    Object.keys(boards0.data[0]).join());

    const noCode = await call('POST', '/admin/forum/boards/save', { code: '', name: 'x' });
    check('B3 缺编码 403', noCode.status === 403 && message(noCode.data) === '版块编码和名称不能为空。', message(noCode.data));
    const dupCode = await call('POST', '/admin/forum/boards/save', { code: 'tech', name: '重复编码' });
    check('B4 编码重复 403', dupCode.status === 403 && message(dupCode.data) === '版块编码已存在。', message(dupCode.data));
    const badParent = await call('POST', '/admin/forum/boards/save', { code: 'tmp-a', name: '临时', parentId: 'nope' });
    check('B5 父版块不存在 403', badParent.status === 403 && message(badParent.data) === '父版块不存在。', message(badParent.data));

    const boardA = (await call('POST', '/admin/forum/boards/save', { code: 'tmp-a', name: '临时一级', sort: 900 })).data;
    const boardB = (await call('POST', '/admin/forum/boards/save', { code: 'tmp-b', name: '临时二级', parentId: boardA, sort: 901 })).data;
    check('B6 新增两级版块返回裸 GUID', typeof boardA === 'string' && typeof boardB === 'string' && boardA !== boardB);

    const selfParent = await call('POST', '/admin/forum/boards/save', { id: boardA, code: 'tmp-a', name: '临时一级', parentId: boardA });
    check('B7 自己作父 403', selfParent.status === 403 && message(selfParent.data) === '不能选择自己作为父版块。', message(selfParent.data));
    const cycle = await call('POST', '/admin/forum/boards/save', { id: boardA, code: 'tmp-a', name: '临时一级', parentId: boardB });
    check('B8 移到子孙下 403', cycle.status === 403 && message(cycle.data) === '不能把版块移动到自己的子级下面。', message(cycle.data));
    // 校验失败不能落库
    const afterCycle = byId((await call('GET', '/admin/forum/boards')).data, boardA);
    check('B9 循环拒绝后 parentId 未变', afterCycle.parentId === null);

    const ghostBoard = '00000000-0000-0000-0000-eeeeeeeeeeee';
    const ghostSave = await call('POST', '/admin/forum/boards/save', { id: ghostBoard, code: 'tmp-ghost', name: '幽灵版块' });
    check('B10 未知 id 保存返回原 id 且不新建（Core Updateable 0 行）',
        ghostSave.status === 200 && ghostSave.data === ghostBoard &&
        !byId((await call('GET', '/admin/forum/boards')).data, ghostBoard), ghostSave.status);

    const delParent = await call('DELETE', '/admin/forum/boards/' + boardA);
    check('B11 有子版块先拒', delParent.status === 403 && message(delParent.data) === '请先删除子版块。', message(delParent.data));
    const withTopics = boards0.data.find((b) => (b.parentId || null) === null);
    const delTopicBoard = await call('DELETE', '/admin/forum/boards/' + withTopics.id);
    check('B12 有主题先拒', delTopicBoard.status === 403 && message(delTopicBoard.data) === '版块下已有主题，不能删除。',
        delTopicBoard.status + ' ' + message(delTopicBoard.data));
    const delGhostBoard = await call('DELETE', '/admin/forum/boards/' + ghostBoard);
    check('B13 删不存在的版块仍 204', delGhostBoard.status === 204, delGhostBoard.status);

    await call('DELETE', '/admin/forum/boards/' + boardB);
    const delA = await call('DELETE', '/admin/forum/boards/' + boardA);
    check('B14 清空子级后可删', delA.status === 204);

    // ===== 版主 =====
    const board = boards0.data.find((b) => b.enabled);
    const managers0 = await call('GET', '/admin/forum/board-managers?boardId=' + board.id);
    check('M1 按 boardId 过滤', Array.isArray(managers0.data) && managers0.data.every((x) => x.boardId === board.id));
    check('M2 版主字段与倒序', managers0.data.every((x) =>
        Object.keys(x).sort().join() === 'account,boardId,createdAt,nickname,userId') &&
        managers0.data.every((x, i, a) => i === 0 || a[i - 1].createdAt >= x.createdAt));

    const badBoard = await call('POST', '/admin/forum/board-managers', { boardId: 'nope', userId: 'nope' });
    check('M3 版块不存在 403', badBoard.status === 403 && message(badBoard.data) === '版块不存在。', message(badBoard.data));

    // users 里 state=0 的第一个
    const disabled = (await call('GET', '/admin/system/users?pageIndex=1&pageSize=1000'))
        .data.items.find((u) => u.state === 0);
    const badUser = await call('POST', '/admin/forum/board-managers', { boardId: board.id, userId: disabled.id });
    check('M4 停用用户 403', badUser.status === 403 && message(badUser.data) === '用户不存在或已禁用。', message(badUser.data));

    const active = (await call('GET', '/admin/system/users?pageIndex=1&pageSize=1000'))
        .data.items.find((u) => u.state === 1 && u.id !== disabled.id &&
            !managers0.data.some((m) => m.userId === u.id));
    const bind = await call('POST', '/admin/forum/board-managers', { boardId: board.id, userId: active.id });
    check('M5 任命返回 200 空 body', bind.status === 200 && bind.data === null, bind.status);
    const managers1 = await call('GET', '/admin/forum/board-managers?boardId=' + board.id);
    const bound = managers1.data.find((x) => x.userId === active.id);
    check('M6 任命后带 account/nickname', !!bound && bound.account === active.account && bound.nickname === active.name,
        JSON.stringify(bound));

    const rebind = await call('POST', '/admin/forum/board-managers', { boardId: board.id, userId: active.id });
    const managers2 = await call('GET', '/admin/forum/board-managers?boardId=' + board.id);
    check('M7 重复任命幂等', rebind.status === 200 && managers2.data.length === managers1.data.length);

    const unbind = await call('DELETE', '/admin/forum/board-managers/' + board.id + '/' + active.id);
    check('M8 移除返回 204', unbind.status === 204, unbind.status);
    const managers3 = await call('GET', '/admin/forum/board-managers?boardId=' + board.id);
    check('M9 移除后不再出现', !managers3.data.some((x) => x.userId === active.id));
    const unbindGhost = await call('DELETE', '/admin/forum/board-managers/' + board.id + '/' + ghostBoard);
    check('M10 移除不存在的绑定仍 204', unbindGhost.status === 204, unbindGhost.status);

    // 删版块要同事务清掉版主
    const tempBoard = (await call('POST', '/admin/forum/boards/save', { code: 'tmp-c', name: '临时三级', sort: 902 })).data;
    await call('POST', '/admin/forum/board-managers', { boardId: tempBoard, userId: active.id });
    await call('DELETE', '/admin/forum/boards/' + tempBoard);
    const orphan = await call('GET', '/admin/forum/board-managers');
    check('M11 删版块级联清版主', !orphan.data.some((x) => x.boardId === tempBoard));

    // ===== 举报与内容既有端点回归（改动过的分支）=====
    const pending = (await call('GET', '/admin/system/reports?status=0&pageIndex=1&pageSize=1'))
        .data.items.find((x) => x.status === 0);
    const handled = await call('PUT', '/admin/system/reports/' + pending.id + '/handle', { status: 1, result: '已处理' });
    check('R1 处理举报 204', handled.status === 204, handled.status);
    const again = await call('PUT', '/admin/system/reports/' + pending.id + '/handle', { status: 1, result: '再处理' });
    check('R2 重复处理 403', again.status === 403 && message(again.data) === '举报不存在或已处理。',
        again.status + ' ' + message(again.data));
    const mixedCase = await call('GET', '/admin/system/reports?targetType=BLOG&pageIndex=1&pageSize=5');
    check('R3 targetType 大小写不敏感（Core ToLower）',
        mixedCase.data.items.length > 0 && mixedCase.data.items.every((x) => x.targetType === 'blog'));

    const draft = (await call('GET', '/admin/blog/posts?status=0&pageIndex=1&pageSize=1')).data.items[0];
    if (draft) {
        await call('PUT', '/admin/blog/posts/' + draft.id + '/status', { status: 1 });
        const published = byId((await call('GET', '/admin/blog/posts?status=1&pageIndex=1&pageSize=20')).data.items, draft.id);
        check('S1 首次发布补 publishedAt', !!published && !!published.publishedAt, JSON.stringify(published && published.publishedAt));
        await call('PUT', '/admin/blog/posts/' + draft.id + '/status', { status: 0 });
    }
    const ghostPost = await call('PUT', '/admin/blog/posts/' + ghostBoard + '/status', { status: 1 });
    check('S2 博客不存在 403（Core UserFriendlyException）',
        ghostPost.status === 403 && message(ghostPost.data) === '博客不存在。', ghostPost.status + ' ' + message(ghostPost.data));
    const ghostTopic = await call('PUT', '/admin/forum/topics/' + ghostBoard, { status: 1, isTop: false, isEssence: false });
    check('S3 主题不存在时 Core 不报错', ghostTopic.status === 200, ghostTopic.status);
    const delGhostPost = await call('DELETE', '/admin/blog/posts/' + ghostBoard);
    check('S4 删不存在博客 204', delGhostPost.status === 204, delGhostPost.status);
    const delGhostSpace = await call('DELETE', '/admin/space/posts/' + ghostBoard);
    check('S5 删不存在动态 204', delGhostSpace.status === 204, delGhostSpace.status);

    // ===== 菜单 =====
    const menuTree = await call('GET', '/admin/system/menus/my-tree?systemCode=extjs');
    const flat = [];
    (function walk(nodes) { nodes.forEach((n) => { flat.push(n); if (n.children) walk(n.children); }); })(menuTree.data);
    check('N1 新菜单进树', ['content.blog-tag', 'content.forum-board'].every((code) => flat.some((n) => n.code === code)),
        flat.filter((n) => (n.code || '').startsWith('content.')).map((n) => n.code).join());
    check('N2 内容治理顺序', flat.filter((n) => (n.code || '').indexOf('content.') === 0)
        .map((n) => n.code).join() === 'content.blog,content.blog-tag,content.forum,content.forum-board,content.space,content.social',
    flat.filter((n) => (n.code || '').indexOf('content.') === 0).map((n) => n.code).join());
}

run().then(() => {
    const failed = results.filter((r) => !r.pass);
    results.forEach((r) => console.log((r.pass ? 'PASS ' : 'FAIL ') + r.name + (r.pass ? '' : '  << ' + r.detail)));
    console.log('---');
    console.log(results.length - failed.length + '/' + results.length + ' passed');
    process.exit(failed.length ? 1 : 0);
}).catch((error) => {
    console.error('ABORT', error);
    process.exit(2);
});

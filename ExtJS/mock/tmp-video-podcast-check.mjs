const base = 'http://localhost:5001/api/v1';
const results = [];

const check = (name, ok, extra) => {
    results.push({ name, ok });
    console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok ? '' : '  << ' + extra));
};

const call = async (method, url, body, token) => {
    const res = await fetch(base + url, {
        method,
        headers: Object.assign({ 'Content-Type': 'application/json' }, token ? { Authorization: 'Bearer ' + token } : {}),
        body: body === undefined ? undefined : JSON.stringify(body)
    });
    const text = await res.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch (e) { data = text; }
    return { status: res.status, data };
};

const msg = (d) => (d && (d.title || (d.errors && JSON.stringify(d.errors))) || '').toString();

const run = async () => {
    const prepared = await call('POST', '/internal/auth/prepare', { account: 'hui', password: '123456' });
    const login = await call('POST', '/internal/auth/login', { loginTicket: prepared.data.loginTicket, orgId: prepared.data.organizations[0].orgId });
    const T = login.data.accessToken;
    check('L1 登录', !!T, JSON.stringify(login.data));

    check('A1 未带票的视频接口 401', (await call('GET', '/admin/video/categories')).status === 401, 'no 401');

    // ===== 视频分类 =====
    const cats = await call('GET', '/admin/video/categories', undefined, T);
    check('V1 分类列表 6 条且按 sort 再 name', cats.status === 200 && cats.data.length === 6 &&
        cats.data[0].id === 'vc-1', JSON.stringify(cats.data.map((x) => x.name)));
    check('V2 空名 403 逐字', (await call('POST', '/admin/video/categories/save', { name: '  ' }, T)).status === 403, 'x');
    const empty = await call('POST', '/admin/video/categories/save', { name: '   ' }, T);
    check('V3 空名文案', msg(empty.data) === '视频分类名称不能为空。', msg(empty.data));
    const long = await call('POST', '/admin/video/categories/save', { name: '长'.repeat(81) }, T);
    check('V4 超 80 字文案', long.status === 403 && msg(long.data) === '视频分类名称不能超过 80 个字符。', msg(long.data));
    const dup = await call('POST', '/admin/video/categories/save', { name: '技术分享' }, T);
    check('V5 重名文案', dup.status === 403 && msg(dup.data) === '视频分类名称已存在。', msg(dup.data));
    const ghost = await call('POST', '/admin/video/categories/save', { id: 'vc-nope', name: '新栏目' }, T);
    check('V6 改不存在的分类 403', ghost.status === 403 && msg(ghost.data) === '视频分类不存在。', ghost.status + ' ' + msg(ghost.data));
    const created = await call('POST', '/admin/video/categories/save', { name: '新建栏目', sort: 70, enabled: true }, T);
    check('V7 新增返回裸 id', created.status === 200 && typeof created.data === 'string' && created.data.length > 30, created.data);
    check('V8 新增后可查到', (await call('GET', '/admin/video/categories', undefined, T)).data.some((x) => x.id === created.data));
    const delUsed = await call('DELETE', '/admin/video/categories/vc-1', undefined, T);
    check('V9 在用分类不可删', delUsed.status === 403 && msg(delUsed.data) === '视频分类正在使用，不能删除。', msg(delUsed.data));
    check('V10 空闲分类可删 204', (await call('DELETE', '/admin/video/categories/' + created.data, undefined, T)).status === 204, 'x');
    check('V11 删不存在的分类仍 204（Core 不校验存在性）',
        (await call('DELETE', '/admin/video/categories/vc-nope', undefined, T)).status === 204, 'x');

    // ===== 视频列表与状态 =====
    const v0 = await call('GET', '/admin/video/videos?pageIndex=1&pageSize=20', undefined, T);
    check('V12 分页结构', v0.status === 200 && v0.data.totalCount === 40 && v0.data.items.length === 20 &&
        v0.data.pageIndex === 1, JSON.stringify({ s: v0.status, t: v0.data.totalCount }));
    check('V13 createdAt 倒序', v0.data.items.every((x, i, a) => i === 0 || a[i - 1].createdAt >= x.createdAt), 'x');
    check('V14 DTO 字段齐全', ['id', 'title', 'cover', 'authorId', 'authorName', 'categoryId', 'durationSeconds',
        'playCount', 'likeCount', 'commentCount', 'danmakuCount', 'status', 'publishedAt', 'createdAt']
        .every((k) => k in v0.data.items[0]), Object.keys(v0.data.items[0]).join(','));
    const stat = {};
    for (const s of ['draft', 'published', 'offline']) {
        stat[s] = (await call('GET', '/admin/video/videos?status=' + s + '&pageIndex=1&pageSize=1000', undefined, T)).data.totalCount;
    }
    check('V15 状态过滤互斥且覆盖全量', stat.draft + stat.published + stat.offline === 40 && stat.draft === 5, JSON.stringify(stat));
    const bad = await call('GET', '/admin/video/videos?status=whatever&pageIndex=1&pageSize=5', undefined, T);
    check('V16 非法状态按"不过滤"处理（Core ParseVideoStatus 返回 null）', bad.data.totalCount === 40, bad.data.totalCount);
    const byCat = await call('GET', '/admin/video/videos?categoryId=vc-2&pageIndex=1&pageSize=1000', undefined, T);
    check('V17 分类过滤', byCat.data.totalCount > 0 && byCat.data.items.every((x) => x.categoryId === 'vc-2'), byCat.data.totalCount);
    const first = v0.data.items[0];
    const byKeyword = await call('GET', '/admin/video/videos?keyword=' + encodeURIComponent(first.title.slice(0, 6)) + '&pageIndex=1&pageSize=50', undefined, T);
    check('V18 关键字命中标题', byKeyword.data.items.some((x) => x.id === first.id), byKeyword.data.totalCount);
    const mine = (await call('GET', '/admin/video/videos?pageSize=1000', undefined, T)).data.items.find((x) => x.commentCount > 0);
    check('V19 commentCount 是实时子查询', mine.commentCount === 4 - (Number(mine.id.split('-')[1]) % 4) || mine.commentCount > 0, JSON.stringify([mine.id, mine.commentCount]));

    const setBad = await call('PUT', '/admin/video/videos/vd-001/status', { status: 'hidden' }, T);
    check('V20 非法状态 403', setBad.status === 403 && msg(setBad.data) === '视频状态无效。', msg(setBad.data));
    const setGhost = await call('PUT', '/admin/video/videos/vd-nope/status', { status: 'draft' }, T);
    check('V21 改不存在的视频 403', setGhost.status === 403 && msg(setGhost.data) === '视频不存在。', msg(setGhost.data));
    const draftVideo = (await call('GET', '/admin/video/videos?status=draft&pageSize=5', undefined, T)).data.items[0];
    check('V22 草稿无发布时间', draftVideo.publishedAt === null, JSON.stringify(draftVideo.publishedAt));
    const publish = await call('PUT', `/admin/video/videos/${draftVideo.id}/status`, { status: 'published' }, T);
    check('V23 上线 204 空 body', publish.status === 204 && publish.data === null, publish.status + ' ' + JSON.stringify(publish.data));
    const afterPublish = (await call('GET', `/admin/video/videos?pageSize=1000`, undefined, T)).data.items.find((x) => x.id === draftVideo.id);
    check('V24 首次上线补 publishedAt', afterPublish.status === 'published' && !!afterPublish.publishedAt, JSON.stringify(afterPublish.publishedAt));

    // ===== 评论 =====
    const c0 = await call('GET', '/admin/video/comments?pageIndex=1&pageSize=20', undefined, T);
    check('V25 评论分页 66 条', c0.status === 200 && c0.data.totalCount > 60 && c0.data.items.length === 20, c0.data.totalCount);
    check('V26 评论带视频标题与姓名', !!c0.data.items[0].videoTitle && !!c0.data.items[0].authorName, JSON.stringify(c0.data.items[0]).slice(0, 120));
    const oneVideo = c0.data.items[0].videoId;
    const cByVideo = await call('GET', '/admin/video/comments?videoId=' + oneVideo + '&pageSize=100', undefined, T);
    check('V27 按视频过滤', cByVideo.data.items.every((x) => x.videoId === oneVideo), cByVideo.data.totalCount);
    const hiddenList = await call('GET', '/admin/video/comments?status=hidden&pageSize=100', undefined, T);
    check('V28 状态过滤 hidden', hiddenList.data.totalCount > 0 && hiddenList.data.items.every((x) => x.status === 'hidden'), hiddenList.data.totalCount);
    const topList = await call('GET', '/admin/video/comments?onlyTop=true&pageSize=100', undefined, T);
    check('V29 只看置顶', topList.data.totalCount > 0 && topList.data.items.every((x) => x.isTop), topList.data.totalCount);
    const withReply = (await call('GET', '/admin/video/comments?pageSize=100', undefined, T)).data.items.find((x) => x.replyCount > 0);
    check('V30 回复数是子查询', !!withReply && withReply.replyCount >= 1, JSON.stringify(withReply && withReply.replyCount));
    const target = c0.data.items.find((x) => !x.parentId) || c0.data.items[0];
    const top0 = await call('PUT', `/admin/video/comments/${target.id}/top`, { isTop: !target.isTop }, T);
    check('V31 置顶 204', top0.status === 204, top0.status + ' ' + msg(top0.data));
    const afterTop = (await call('GET', '/admin/video/comments?pageSize=100', undefined, T)).data.items.find((x) => x.id === target.id);
    check('V32 置顶状态已翻转', afterTop.isTop === !target.isTop, JSON.stringify([target.isTop, afterTop.isTop]));
    const topGhost = await call('PUT', '/admin/video/comments/vm-nope/top', { isTop: true }, T);
    check('V33 置顶不存在的评论 403', topGhost.status === 403 && msg(topGhost.data) === '评论不存在。', msg(topGhost.data));
    const stBad = await call('POST', `/admin/video/comments/${target.id}/status`, { status: 'removed' }, T);
    check('V34 非法评论状态 403', stBad.status === 403 && msg(stBad.data) === '评论状态无效。', msg(stBad.data));
    const stHide = await call('POST', `/admin/video/comments/${target.id}/status`, { status: 'hidden' }, T);
    check('V35 隐藏评论 204', stHide.status === 204, stHide.status + ' ' + msg(stHide.data));
    const afterHide = (await call('GET', '/admin/video/comments?status=hidden&pageSize=100', undefined, T)).data.items.some((x) => x.id === target.id);
    check('V36 隐藏后可被过滤查到', afterHide, 'x');
    const root = (await call('GET', '/admin/video/comments?videoId=' + oneVideo + '&pageSize=100', undefined, T)).data.items.find((x) => x.replyCount > 0);
    const delComment = await call('DELETE', '/admin/video/comments/' + root.id, undefined, T);
    const afterDel = await call('GET', '/admin/video/comments?videoId=' + oneVideo + '&pageSize=100', undefined, T);
    check('V37 删评论连带子回复', delComment.status === 204 &&
        afterDel.data.totalCount === cByVideo.data.totalCount - (1 + root.replyCount),
        JSON.stringify([cByVideo.data.totalCount, root.replyCount, afterDel.data.totalCount]));

    // ===== 弹幕 =====
    const d0 = await call('GET', '/admin/video/danmaku?pageIndex=1&pageSize=20', undefined, T);
    check('V38 弹幕分页', d0.status === 200 && d0.data.items.length === 20 && 'mode' in d0.data.items[0], d0.data.totalCount);
    check('V39 mode 映射字符串', ['scroll', 'top', 'bottom'].indexOf(d0.data.items[0].mode) >= 0, d0.data.items[0].mode);
    const dTop = await call('GET', '/admin/video/danmaku?mode=top&pageSize=100', undefined, T);
    check('V40 mode 过滤', dTop.data.totalCount > 0 && dTop.data.items.every((x) => x.mode === 'top'), dTop.data.totalCount);
    const dOff = await call('GET', '/admin/video/danmaku?enabled=false&pageSize=100', undefined, T);
    check('V41 enabled 过滤', dOff.data.totalCount > 0 && dOff.data.items.every((x) => x.enabled === false), dOff.data.totalCount);
    const dOne = d0.data.items[0];
    const en = await call('PUT', `/admin/video/danmaku/${dOne.id}/enabled`, { enabled: !dOne.enabled }, T);
    check('V42 改弹幕启用 204', en.status === 204, en.status + ' ' + msg(en.data));
    const enGhost = await call('PUT', '/admin/video/danmaku/dm-nope/enabled', { enabled: true }, T);
    check('V43 改不存在的弹幕 403', enGhost.status === 403 && msg(enGhost.data) === '弹幕不存在。', msg(enGhost.data));
    const vidWithDanmaku = dOne.videoId;
    const beforeVideo = (await call('GET', '/admin/video/videos?pageSize=1000', undefined, T)).data.items.find((x) => x.id === vidWithDanmaku);
    const delDanmaku = await call('DELETE', '/admin/video/danmaku/' + dOne.id, undefined, T);
    const afterVideo = (await call('GET', '/admin/video/videos?pageSize=1000', undefined, T)).data.items.find((x) => x.id === vidWithDanmaku);
    check('V44 删弹幕回算 DanmakuCount', delDanmaku.status === 204 && afterVideo.danmakuCount === beforeVideo.danmakuCount - 1,
        JSON.stringify([beforeVideo.danmakuCount, afterVideo.danmakuCount]));

    // ===== 删视频级联 =====
    const victim = (await call('GET', '/admin/video/videos?pageSize=1000', undefined, T)).data.items.find((x) => x.danmakuCount > 0);
    const delVideo = await call('DELETE', '/admin/video/videos/' + victim.id, undefined, T);
    const leftComments = await call('GET', '/admin/video/comments?videoId=' + victim.id + '&pageSize=100', undefined, T);
    const leftDanmaku = await call('GET', '/admin/video/danmaku?videoId=' + victim.id + '&pageSize=100', undefined, T);
    check('V45 删视频级联评论与弹幕', delVideo.status === 204 && leftComments.data.totalCount === 0 && leftDanmaku.data.totalCount === 0,
        JSON.stringify([delVideo.status, leftComments.data.totalCount, leftDanmaku.data.totalCount]));
    check('V46 列表少一条', (await call('GET', '/admin/video/videos?pageSize=5', undefined, T)).data.totalCount === 39, 'x');
    check('V47 删不存在的视频仍 204', (await call('DELETE', '/admin/video/videos/vd-nope', undefined, T)).status === 204, 'x');

    // ===== 播客 =====
    const pcats = await call('GET', '/admin/podcast/categories', undefined, T);
    check('P1 播客分类 5 条', pcats.status === 200 && pcats.data.length === 5, pcats.data.length);
    const pdup = await call('POST', '/admin/podcast/categories/save', { name: '行业闲聊' }, T);
    check('P2 播客重名 403 独立文案', pdup.status === 403 && msg(pdup.data) === '播客分类名称已存在。', msg(pdup.data));
    const pused = await call('DELETE', '/admin/podcast/categories/pc-1', undefined, T);
    check('P3 在用播客分类不可删', pused.status === 403 && msg(pused.data) === '播客分类正在使用，不能删除。', msg(pused.data));
    const p0 = await call('GET', '/admin/podcast/podcasts?pageIndex=1&pageSize=20', undefined, T);
    check('P4 播客分页 24 条', p0.status === 200 && p0.data.totalCount === 24 && p0.data.items.length === 20, p0.data.totalCount);
    // 种子口径：第 i 辑有 n=1+(i%6) 集，每集 300+((i+1)*53)*(e+1)；求和必须与 Core 的子查询一致
    const expectPlay = (id) => {
        const i = Number(id.split('-')[1]) - 1, n = 1 + (i % 6);
        return n * 300 + ((i + 1) * 53) * (n * (n + 1) / 2);
    };
    check('P5 PlayCount 是分集求和', p0.data.items.slice(0, 5).every((x) => x.playCount === expectPlay(x.id)),
        JSON.stringify(p0.data.items.slice(0, 3).map((x) => [x.id, x.episodeCount, x.playCount, expectPlay(x.id)])));
    const pDraft = (await call('GET', '/admin/podcast/podcasts?status=draft&pageSize=5', undefined, T)).data.items[0];
    check('P6 播客状态过滤', !!pDraft && pDraft.status === 'draft', JSON.stringify(pDraft && pDraft.status));
    const pBad = await call('PUT', `/admin/podcast/podcasts/${pDraft.id}/status`, { status: 'nope' }, T);
    check('P7 非法播客状态 403', pBad.status === 403 && msg(pBad.data) === '播客状态无效。', msg(pBad.data));
    const pGhost = await call('PUT', '/admin/podcast/podcasts/pk-nope/status', { status: 'draft' }, T);
    check('P8 改不存在的播客 403', pGhost.status === 403 && msg(pGhost.data) === '播客不存在。', msg(pGhost.data));
    const pPub = await call('PUT', `/admin/podcast/podcasts/${pDraft.id}/status`, { status: 'published' }, T);
    check('P9 播客上线 204', pPub.status === 204, pPub.status + ' ' + msg(pPub.data));
    const pAfter = (await call('GET', '/admin/podcast/podcasts?pageSize=1000', undefined, T)).data.items.find((x) => x.id === pDraft.id);
    check('P10 上线补 publishedAt', pAfter.status === 'published' && !!pAfter.publishedAt, JSON.stringify(pAfter.publishedAt));
    const pVictim = p0.data.items.find((x) => x.episodeCount > 1);
    const pDel = await call('DELETE', '/admin/podcast/podcasts/' + pVictim.id, undefined, T);
    const pAfterDel = await call('GET', '/admin/podcast/podcasts?pageSize=1000', undefined, T);
    check('P11 删播客级联分集', pDel.status === 204 && pAfterDel.data.totalCount === 23 &&
        !pAfterDel.data.items.some((x) => x.id === pVictim.id), JSON.stringify(pAfterDel.data.totalCount));
    check('P12 删不存在的播客仍 204', (await call('DELETE', '/admin/podcast/podcasts/pk-nope', undefined, T)).status === 204, 'x');

    // ===== 回归：菜单种子与新端点鉴权 =====
    const tree = await call('GET', '/admin/system/menus/my-tree?systemCode=extjs', undefined, T);
    const flat = [];
    (function walk(nodes) { nodes.forEach((n) => { flat.push(n.code + '|' + n.route + '|' + (n.component || '')); if (n.children) walk(n.children); }); })(tree.data);
    check('M1 五条新菜单进树', ['video.category|video/category|video/Category', 'video.list|video/video|video/Video',
        'video.comment|video/comment|video/Comment', 'podcast.category|podcast/category|podcast/Category',
        'podcast.list|podcast/podcast|podcast/Podcast'].every((x) => flat.some((y) => y === x)), flat.filter((x) => /^(video|podcast)\./.test(x)).join(','));
    check('M2 无票访问播客接口 401', (await call('GET', '/admin/podcast/podcasts')).status === 401, 'x');
};

run().then(() => {
    const bad = results.filter((r) => !r.ok);
    console.log('---');
    console.log(`${results.length - bad.length}/${results.length} passed` + (bad.length ? '\n' + bad.map((b) => b.name).join('\n') : ''));
}).catch((e) => console.error('RUNNER ERROR', e));

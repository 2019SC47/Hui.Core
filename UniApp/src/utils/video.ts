import type { VideoComment, VideoDanmaku, VideoToggleResult } from '@/api/video';

/** 视频详情页的互动 / 弹幕纯逻辑，从页面里拆出来便于直测，口径对齐 H5 VideoDetailView。 */

/** 同一页里一个视频只计一次播放：下拉刷新、切回重看不该刷计数。首次登记返回 true。 */
export function shouldCountPlay(counted: Set<string>, videoId: string): boolean {
  if (counted.has(videoId)) {
    return false;
  }

  counted.add(videoId);
  return true;
}

/** 点赞 / 收藏切换后直接用服务端返回的 active + count 覆写本地，不重拉详情、不自加自减。 */
export function applyToggleResult<T extends { liked: boolean; favorited: boolean }>(
  video: T,
  kind: 'like' | 'favorite',
  result: VideoToggleResult
): void {
  if (kind === 'like') {
    video.liked = result.active;
    (video as T & { likeCount: number }).likeCount = result.count;
    return;
  }

  video.favorited = result.active;
  (video as T & { favoriteCount: number }).favoriteCount = result.count;
}

/** 评论点赞同理用服务端返回值覆写本行。 */
export function applyCommentLikeResult(comment: VideoComment, result: VideoToggleResult): void {
  comment.liked = result.active;
  comment.likeCount = result.count;
}

/** 弹幕池按 timeSec 升序，播放进度推进时把 [cursor, 到点) 的一段放进轨道；返回新的游标。 */
export function collectDueDanmaku(
  pool: readonly VideoDanmaku[],
  cursor: number,
  currentTime: number
): { items: VideoDanmaku[]; cursor: number } {
  const items: VideoDanmaku[] = [];
  let next = cursor;

  while (next < pool.length && pool[next].timeSec <= currentTime) {
    items.push(pool[next]);
    next += 1;
  }

  return { items, cursor: next };
}

/** 拖动进度条后旧弹幕不再属于当前时间轴：游标定位到第一个还没到点的弹幕。 */
export function seekDanmakuCursor(pool: readonly VideoDanmaku[], currentTime: number): number {
  const index = pool.findIndex((row) => row.timeSec > currentTime);

  return index < 0 ? pool.length : index;
}

/** timeupdate 前进超过阈值或倒退即视为跳转（拖进度条 / 循环重播），需要重排弹幕游标。 */
export function isTimelineJump(previous: number, current: number, threshold = 1.5): boolean {
  return current < previous || current - previous > threshold;
}

/** 服务端删除一级评论会连带整棵回复树，本地按同样的闭包范围移除，不递归漏删。 */
export function removeCommentSubtree(
  list: readonly VideoComment[],
  rootId: string
): VideoComment[] {
  const removed = new Set([rootId]);
  let grew = true;

  while (grew) {
    grew = false;
    for (const item of list) {
      if (item.parentId && removed.has(item.parentId) && !removed.has(item.id)) {
        removed.add(item.id);
        grew = true;
      }
    }
  }

  return list.filter((item) => !removed.has(item.id));
}

/** 续播判定：开头 5 秒内视为没看，剩不到 10 秒视为看完，都不值得打断当前播放位置。 */
export function resolveResumeSeconds(
  progressSeconds: number | null | undefined,
  durationSeconds: number,
  minSeconds = 5,
  keepTailSeconds = 10
): number | null {
  if (progressSeconds == null || durationSeconds <= 0) {
    return null;
  }

  if (progressSeconds <= minSeconds || progressSeconds >= durationSeconds - keepTailSeconds) {
    return null;
  }

  return progressSeconds;
}

/** timeupdate 上报节流：与上次上报点相差达到阈值才再发一次；倒退（拖回前面）同样是新位置。 */
export function shouldReportProgress(lastReported: number, current: number, thresholdSeconds = 10): boolean {
  return Math.abs(current - lastReported) >= thresholdSeconds;
}

/** 暂停 / 离开页面补报一次：与上次上报点几乎没差别时跳过，避免同一位置重复写库。 */
export function shouldReportOnStop(
  lastReported: number | null,
  current: number,
  minDeltaSeconds = 1
): boolean {
  if (lastReported === null) {
    return false;
  }

  return Math.abs(current - lastReported) >= minDeltaSeconds;
}

/** 弹幕池与播放游标的消费语义：cursor 之前 = 已放进轨道；插入 / 删除都要保持 timeSec 升序并修正前缀。 */
export interface DanmakuTimeline {
  pool: VideoDanmaku[];
  cursor: number;
}

/** 服务端全量弹幕按 timeSec 升序、同值按创建时间，本地插入必须落在同一比较序上。 */
function danmakuBefore(a: VideoDanmaku, b: VideoDanmaku): boolean {
  return a.timeSec < b.timeSec || (a.timeSec === b.timeSec && a.createdAt < b.createdAt);
}

/** 发送成功后把自己的弹幕并回时间轴；落在已消费前缀内时游标跟着右移，不影响后续起播。 */
export function insertDanmakuRow(timeline: DanmakuTimeline, row: VideoDanmaku): DanmakuTimeline {
  const pool = [...timeline.pool];
  let index = pool.length;

  for (let i = 0; i < pool.length; i += 1) {
    if (danmakuBefore(row, pool[i])) {
      index = i;
      break;
    }
  }

  pool.splice(index, 0, row);
  return { pool, cursor: index <= timeline.cursor ? timeline.cursor + 1 : timeline.cursor };
}

/** 删除弹幕同步移出时间轴；删在已消费前缀里游标左移一位，避免轨道起播点错位。 */
export function removeDanmakuRow(timeline: DanmakuTimeline, danmakuId: string): DanmakuTimeline {
  const index = timeline.pool.findIndex((row) => row.id === danmakuId);
  if (index < 0) {
    return { pool: [...timeline.pool], cursor: timeline.cursor };
  }

  const pool = [...timeline.pool];
  pool.splice(index, 1);
  return { pool, cursor: index < timeline.cursor ? timeline.cursor - 1 : timeline.cursor };
}

/** 弹幕删除入口只认服务端内联的 userId：拿不到归属就不显示，不做假数据顶位。 */
export function isOwnDanmaku(row: Pick<VideoDanmaku, 'userId'>, currentUserId: string): boolean {
  return Boolean(currentUserId) && row.userId === currentUserId;
}

/** 置顶是二态开关不是排名：菜单文案与要发的 isTop 都由当前行状态推导，取消置顶就再发一次 false。 */
export function commentTopChoice(isTop: boolean): { label: string; next: boolean } {
  return isTop ? { label: '取消置顶', next: false } : { label: '置顶该评论', next: true };
}

/** 实际播放秒数累加：只认正常前进的 tick（≤2 秒），拖拽、循环与回跳不计入 dwell。 */
export function playSecondsDelta(previous: number, current: number): number {
  const delta = current - previous;
  return delta > 0 && delta <= 2 ? delta : 0;
}

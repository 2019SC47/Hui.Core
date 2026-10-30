import type { ChatMessageDto, ChatMessageSyncResult } from '@/types/chat';

/**
 * 聊天断线补拉的纯逻辑：游标推进、空洞判定与时间线合并。
 * 单独成文件是因为这三条最容易在页面里写错（尤其是「按 sequence 排序、按 changeSequence 拉」
 * 这一对容易混淆的序号），需要能在 Node 里直接断言。H5 utils/chatSync.ts 同口径。
 */

/** Core ChatMessageSyncQuery.Limit 的合法区间就是 1-100（超出直接抛「limit 必须在 1 到 100 之间。」） */
export const SYNC_LIMIT = 100;

/** 单次补拉最多翻页数，防止服务端持续高产时界面一直在拉历史 */
export const SYNC_MAX_ROUNDS = 10;

/**
 * 时间线里最大的 changeSequence，即补拉游标。
 * 不能取末条消息：撤回会把旧那条的 changeSequence 改写成当前值，末条不一定最大。
 */
export function maxChangeSequence(rows: ChatMessageDto[]): number {
  let max = 0;
  for (const row of rows) {
    if (typeof row.changeSequence === 'number' && row.changeSequence > max) {
      max = row.changeSequence;
    }
  }
  return max;
}

/**
 * 实时推送是否跳号：来者的 changeSequence 与游标之间还夹着没见过的变更。
 * cursor 为 0（还没拉过任何消息）时不判空洞，否则会为了第一条推送补拉整个会话历史。
 */
export function hasSequenceGap(cursor: number, incoming: ChatMessageDto): boolean {
  if (!cursor || typeof incoming.changeSequence !== 'number') {
    return false;
  }
  return incoming.changeSequence > cursor + 1;
}

/** 游标只前进：补拉为空时服务端原样回游标，这里再兜一次，避免旧游标把已看到的变更重复拉回来 */
export function advanceCursor(cursor: number, result: ChatMessageSyncResult): number {
  const next = Math.max(cursor, result.nextChangeSequence, result.nextSequence);
  return Number.isFinite(next) ? next : cursor;
}

/**
 * 合并补拉结果与当前时间线：同 id 就地覆盖（撤回后的那条要换成新状态），新 id 入列。
 * 排序一律按 sequence 升序——界面时间线是「越新越靠下」，而补拉按 changeSequence 返回，两者顺序并不一致。
 */
export function mergeMessages(rows: ChatMessageDto[], incoming: ChatMessageDto[]): ChatMessageDto[] {
  if (!incoming.length) {
    return rows;
  }
  const byId = new Map(rows.map((row) => [row.id, row]));
  for (const message of incoming) {
    byId.set(message.id, message);
  }
  return [...byId.values()].sort((left, right) => left.sequence - right.sequence);
}

/** 本轮补拉后是否继续翻页：服务端说还有更多，且新游标确实前进了才继续，否则一定死循环 */
export function shouldContinueSync(
  cursorBefore: number,
  cursorAfter: number,
  result: ChatMessageSyncResult,
): boolean {
  return result.hasMore && cursorAfter > cursorBefore;
}

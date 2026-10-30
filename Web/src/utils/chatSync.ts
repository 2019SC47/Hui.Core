import type { ChatMessageDto, ChatMessageSyncDto } from '@/types/chat';

/**
 * 聊天断线补拉的纯逻辑：游标推进、空洞判定与时间线合并。
 * 与 Electron utils/chatSync.ts、H5 utils/chatSync.ts 同口径：按 changeSequence 拉，按 sequence 排。
 */

/** Core ChatMessageSyncQuery.Limit 的合法区间是 1-100 */
export const SYNC_LIMIT = 100;

/** 单次补拉最多翻页数，避免服务端持续高产时界面一直拉历史 */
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
 * cursor 为 0 时不判空洞，否则会为了第一条推送补拉整个会话历史。
 */
export function hasSequenceGap(cursor: number, incoming: ChatMessageDto): boolean {
  if (!cursor || typeof incoming.changeSequence !== 'number') {
    return false;
  }
  return incoming.changeSequence > cursor + 1;
}

/** 游标只前进：补拉为空时服务端原样回游标，这里再兜一次 */
export function advanceCursor(cursor: number, result: ChatMessageSyncDto): number {
  const next = Math.max(cursor, result.nextChangeSequence ?? 0, result.nextSequence ?? 0);
  return Number.isFinite(next) ? next : cursor;
}

/**
 * 合并补拉结果与当前时间线：同 id 就地覆盖（撤回后的那条要换成新状态），新 id 入列。
 * 补拉按 changeSequence 返回，界面时间线按 sequence 升序，不能直接追加。
 */
export function mergeMessages(rows: ChatMessageDto[], incoming: ChatMessageDto[]): ChatMessageDto[] {
  if (!incoming.length) {
    return rows;
  }
  const byId = new Map(rows.map((row) => [row.id, row]));
  for (const message of incoming) {
    byId.set(message.id, message);
  }
  return [...byId.values()].sort((left, right) => (left.sequence ?? 0) - (right.sequence ?? 0));
}

/** 本轮补拉后是否继续翻页：服务端说还有更多，且新游标确实前进了才继续 */
export function shouldContinueSync(
  cursorBefore: number,
  cursorAfter: number,
  result: ChatMessageSyncDto,
): boolean {
  return result.hasMore && cursorAfter > cursorBefore;
}

/** 达到翻页上限且服务端仍有剩余时的提示：不谎称已经补齐。Web 没有下拉手势，改用「稍后刷新继续补齐」 */
export const SYNC_TRUNCATED_TEXT = '未读消息较多，稍后刷新将继续补齐';

import type { ChatMessage } from '@/api/chat';
import { CHAT_MESSAGE_TYPE, messagePreviewText } from '@/utils/chat-message';

/**
 * 引用目标既没有内联摘要、当前已加载消息里也找不到时的固定占位。
 * 优先用服务端随消息下发的引用摘要（见 inlineQuoteLineOf），本地只在它缺失时按 id 找一次原文，
 * 绝不伪造跨页 / 跨会话原文。
 */
export const QUOTE_MISS_TEXT = '引用了一条消息';

/** 服务端只为 text 下发 replyContent，其它类型只能给类型标签；文案与会话列表摘要同一口径。 */
const REPLY_TYPE_LABEL: Record<string, string> = {
  [CHAT_MESSAGE_TYPE.recalled]: '[消息已撤回]',
  [CHAT_MESSAGE_TYPE.image]: '[图片]',
  [CHAT_MESSAGE_TYPE.file]: '[文件]',
  [CHAT_MESSAGE_TYPE.voice]: '[语音]',
  [CHAT_MESSAGE_TYPE.system]: '[系统消息]',
};

/**
 * 内联引用摘要：有值时直接可展示，不再要求被引用那条正好落在已加载分页里。
 * 缺 replyMessageType 表示服务端没给摘要（目标不可读或历史数据），返回空串交给本地查找兜底。
 */
export function inlineQuoteLineOf(message: ChatMessage): string {
  const type = message.replyMessageType;
  if (!type) {
    return '';
  }

  const summary = message.replyIsRecalled
    ? REPLY_TYPE_LABEL[CHAT_MESSAGE_TYPE.recalled]
    : type === CHAT_MESSAGE_TYPE.text
      ? (message.replyContent ?? '').trim()
      : REPLY_TYPE_LABEL[type] ?? '';

  if (!summary) {
    return '';
  }

  const sender = (message.replySenderName ?? '').trim();

  return sender ? `${sender}：${summary}` : summary;
}

/** 引用条里的发送人兜底，与气泡内发送人显示口径一致；未命中时不显示任何猜测的发送人。 */
const QUOTE_SENDER_FALLBACK = '用户';

/** 服务端历史分页的 pageSize 上限（ChatMessageQuery 1-1000）。 */
const MAX_PAGE_SIZE = 1000;

/** 历史筛选条件：from/to 是提交服务端的 UTC ISO，*Text 是用户选的本地日期（仅用于回显生效条件）。 */
export interface ChatHistoryFilter {
  /** 空串表示不按类型筛选；值固定为服务端小写类型。 */
  messageType: string;
  from: string;
  to: string;
  fromText: string;
  toText: string;
}

export const EMPTY_CHAT_HISTORY_FILTER: ChatHistoryFilter = {
  messageType: '',
  from: '',
  to: '',
  fromText: '',
  toText: '',
};

export interface ChatMessageTypeFilterOption {
  value: string;
  label: string;
}

/** 可发送的四种类型 + 全部；recalled/system 服务端不允许发送，也不作为筛选项。 */
export const messageTypeFilterOptions: ChatMessageTypeFilterOption[] = [
  { value: '', label: '全部' },
  { value: CHAT_MESSAGE_TYPE.text, label: '文本' },
  { value: CHAT_MESSAGE_TYPE.image, label: '图片' },
  { value: CHAT_MESSAGE_TYPE.file, label: '文件' },
  { value: CHAT_MESSAGE_TYPE.voice, label: '语音' },
];

/** 引用入口是否可用：已撤回与系统消息不作为被引用对象。 */
export function isQuotable(message: ChatMessage): boolean {
  return message.messageType !== CHAT_MESSAGE_TYPE.recalled && message.messageType !== CHAT_MESSAGE_TYPE.system;
}

/** 引用摘要三态：未命中 → 固定占位；已撤回 → 撤回文案；命中 → 按类型预览（file 显名称、不显 fileUrl）。 */
export function quoteSummaryOf(target: ChatMessage | null): string {
  if (!target) {
    return QUOTE_MISS_TEXT;
  }

  if (target.messageType === CHAT_MESSAGE_TYPE.recalled) {
    return messagePreviewText(target);
  }

  return messagePreviewText(target).trim() || QUOTE_MISS_TEXT;
}

/** 命中才有发送人；未命中不猜发送人，返回空串由引用行整体走占位。 */
export function quoteDisplayName(target: ChatMessage | null): string {
  if (!target) {
    return '';
  }

  return target.senderName || QUOTE_SENDER_FALLBACK;
}

/** 引用条整行文案：命中显示「发送人：摘要」，未命中或没有可展示正文时只给固定占位。 */
export function quoteLineOf(target: ChatMessage | null): string {
  const summary = quoteSummaryOf(target);
  // 摘要落回占位说明这条消息没有可展示的正文，此时不配发送人，避免写出「李四：引用了一条消息」这种半真半假的话
  if (!target || summary === QUOTE_MISS_TEXT) {
    return QUOTE_MISS_TEXT;
  }

  return `${quoteDisplayName(target)}：${summary}`;
}

function startOfLocalDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

/** 只解析 picker 产出的 YYYY-MM-DD，不走 Date(string) 解析，各端行为不一致。 */
function parseLocalDate(value: string | undefined): Date | null {
  const matched = value ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim()) : null;
  if (!matched) {
    return null;
  }

  const year = Number(matched[1]);
  const month = Number(matched[2]);
  const day = Number(matched[3]);
  const date = new Date(year, month - 1, day);

  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }

  return date;
}

export interface UtcDateRange {
  from: string;
  to: string;
  /** 生效的本地开始日期（起止倒置交换后），未设置为空串。 */
  fromText: string;
  toText: string;
}

/**
 * 本地日期（含当天）转服务端要求的 UTC ISO 区间：from 取当地 0 点、to 取当地次日 0 点前 1 毫秒。
 * 只填单边就只出单边；起止倒置自动交换而不是静默查空。
 */
export function toUtcRange(start?: string, end?: string): UtcDateRange {
  let startDate = parseLocalDate(start);
  let endDate = parseLocalDate(end);

  if (startDate && endDate && startDate.getTime() > endDate.getTime()) {
    const swapped = startDate;
    startDate = endDate;
    endDate = swapped;
  }

  const fromDay = startDate ? startOfLocalDay(startDate) : NaN;
  const toDay = endDate ? startOfLocalDay(endDate) : NaN;

  return {
    from: startDate ? new Date(fromDay).toISOString() : '',
    to: endDate ? new Date(toDay + 86400000 - 1).toISOString() : '',
    fromText: startDate ? formatDateText(startDate) : '',
    toText: endDate ? formatDateText(endDate) : '',
  };
}

function formatDateText(date: Date): string {
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const day = `${date.getDate()}`.padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export interface MessageQueryInput {
  pageIndex: number;
  pageSize: number;
  messageType?: string;
  from?: string;
  to?: string;
}

/**
 * 组装历史分页查询参数：pageIndex ≥1、pageSize 夹到 1-1000，
 * 空的筛选项整个省略不拼参数，与 GET「缺省即不筛选」口径一致。
 */
export function buildMessageQuery(input: MessageQueryInput): Record<string, unknown> {
  const pageIndex = Math.max(1, Math.floor(input.pageIndex) || 1);
  const pageSize = Math.min(MAX_PAGE_SIZE, Math.max(1, Math.floor(input.pageSize) || 1));
  const query: Record<string, unknown> = { pageIndex, pageSize };

  const messageType = (input.messageType ?? '').trim().toLowerCase();
  if (messageType) {
    query.messageType = messageType;
  }

  const from = (input.from ?? '').trim();
  if (from) {
    query.from = from;
  }

  const to = (input.to ?? '').trim();
  if (to) {
    query.to = to;
  }

  return query;
}

export function isFilterActive(filter: ChatHistoryFilter): boolean {
  return Boolean(filter.messageType || filter.from || filter.to);
}

/** 生效筛选条件的可读提示；无筛选返回空串，页面据此决定是否显示提示条。 */
export function filterHintText(filter: ChatHistoryFilter): string {
  const parts: string[] = [];
  const option = messageTypeFilterOptions.find((item) => item.value !== '' && item.value === filter.messageType);
  if (option) {
    parts.push(`类型：${option.label}`);
  }

  if (filter.fromText || filter.toText) {
    parts.push(`按消息时间：${filter.fromText || '不限'} ~ ${filter.toText || '不限'}`);
  }

  return parts.join(' · ');
}

/**
 * 实时消息到达时是否按当前筛选入列：类型按服务端小写口径，时间按消息 UTC 时间与筛选 ISO 区间比较。
 * 不符合筛选的消息不入列也不计数，消息仍在服务端，取消筛选或重新进页按分页链路取回。
 */
export function messageMatchesFilter(message: ChatMessage, filter: ChatHistoryFilter): boolean {
  if (filter.messageType && message.messageType !== filter.messageType) {
    return false;
  }

  const time = new Date(message.createdAt).getTime();
  if (filter.from && time < Date.parse(filter.from)) {
    return false;
  }

  if (filter.to && time > Date.parse(filter.to)) {
    return false;
  }

  return true;
}

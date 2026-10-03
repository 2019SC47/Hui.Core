import type { MentionDto, MentionInput } from '@/api/types';

/** 与 `MentionService.MaxMentionsPerContent` 一致：超出的位置服务端直接报错，客户端先拦住。 */
export const MENTION_MAX_POSITIONS = 20;
export const MENTION_LIMIT_MESSAGE = `单条内容最多 @ ${MENTION_MAX_POSITIONS} 个位置。`;

/**
 * 一次已选提及：只有「用户 + 显示名」，位置不在这份状态里存。
 * 正文每次提交前按它重扫一遍，改字、删句、去首尾空格都不会让位置和正文错位。
 */
export type KnownMention = Pick<MentionInput, 'userId' | 'displayText'>;

/** Core 的显示名取昵称、姓名、账号里的第一个非空值，写进正文和回传服务端的必须是同一个串。 */
export function mentionLabel(user: { account: string; name?: string | null; nickname?: string | null }): string {
  return (user.nickname || user.name || user.account || '').trim();
}

/**
 * 编辑已有内容时按服务端回读的 mentions 还原已选清单：
 * 保存是整体替换（`mentionService.ReplaceAsync`），清单没种回去就等于把原有提及抹掉。
 */
export function knownFromMentions(mentions: readonly MentionDto[]): KnownMention[] {
  const known: KnownMention[] = [];

  for (const item of mentions) {
    if (!known.some((entry) => entry.userId === item.userId && entry.displayText === item.displayText)) {
      known.push({ userId: item.userId, displayText: item.displayText });
    }
  }

  return known;
}

/**
 * `startIndex` 按 UTF-16 码元计：Core 用 `content.Substring(StartIndex, token.Length)` 做序数比对，
 * C# 的 `char` 与 JS 的码元同宽，emoji 这类代理对在两端下标一致，不按码点折算。
 */
export function rebuildMentions(content: string, known: readonly KnownMention[]): MentionInput[] {
  const found: MentionInput[] = [];

  for (const item of known) {
    const displayText = item.displayText.trim();
    const token = `@${displayText}`;

    if (!displayText) {
      continue;
    }

    let offset = 0;

    while (offset <= content.length - token.length) {
      const index = content.indexOf(token, offset);

      if (index < 0) {
        break;
      }

      found.push({ userId: item.userId, startIndex: index, displayText });
      offset = index + token.length;
    }
  }

  return dropOverlaps(
    found.sort(
      (left, right) => left.startIndex - right.startIndex || right.displayText.length - left.displayText.length
    )
  );
}

/** 同名用户的两段挨在一起时 Core 会按重叠拒绝，这里保留先出现的那一段；同位撞车时长的赢，否则 @张三丰 会被 @张三 抢掉。 */
function dropOverlaps(mentions: MentionInput[]): MentionInput[] {
  const result: MentionInput[] = [];
  let previousEnd = -1;

  for (const mention of mentions) {
    if (mention.startIndex < previousEnd) {
      continue;
    }

    result.push(mention);
    previousEnd = mention.startIndex + mention.displayText.length + 1;
  }

  return result;
}

/**
 * 本地乐观追加一条评论时，把发出去的位置换成读侧形态。
 * `length` 就是 Core 自己算的那个 token 长度：`'@' + displayText`（`MentionService.NormalizeAsync`）。
 */
export function toMentionDtos(mentions: readonly MentionInput[]): MentionDto[] {
  return mentions.map((item) => ({
    userId: item.userId,
    startIndex: item.startIndex,
    length: item.displayText.length + 1,
    displayText: item.displayText,
  }));
}

export type MentionSegment = { text: string; userId?: string };

/**
 * 按服务端回读的 `mentions` 把正文切成普通段与可点段。
 * 位置越界或对不上文本就只出纯文本——作者改短过正文时不做假链接。
 */
export function splitMentionSegments(content: string, mentions?: MentionDto[]): MentionSegment[] {
  if (!mentions || mentions.length === 0) {
    return [{ text: content }];
  }

  const result: MentionSegment[] = [];
  let offset = 0;

  for (const mention of [...mentions].sort((left, right) => left.startIndex - right.startIndex)) {
    if (mention.startIndex < offset || mention.startIndex < 0 || mention.length <= 0) {
      continue;
    }

    const end = mention.startIndex + mention.length;

    if (end > content.length) {
      continue;
    }

    if (mention.startIndex > offset) {
      result.push({ text: content.slice(offset, mention.startIndex) });
    }

    result.push({ text: content.slice(mention.startIndex, end), userId: mention.userId });
    offset = end;
  }

  if (offset < content.length) {
    result.push({ text: content.slice(offset) });
  }

  return result.length > 0 ? result : [{ text: content }];
}

/**
 * 光标前是否正在输入一次 @ 提及：行首或常见中英文分隔符之后的 `@`，关键词最长 40 字且不含空白与新的 `@`。
 * 只有选完人才会产生提及，手打的 `@名字` 不算——没有 userId 就没有通知事实。
 */
export function detectMentionQuery(content: string, caret: number): { start: number; keyword: string } | null {
  const before = content.slice(0, caret);
  const match = before.match(/(?:^|[\s([{（【，。！？、])@([^\s@]{0,40})$/u);

  if (!match) {
    return null;
  }

  return { start: before.lastIndexOf('@'), keyword: match[1] ?? '' };
}

/**
 * 把选中的 `@显示名` 写回正文：从 `@` 处替换掉已输入的半截关键词，后面补一个空格。
 * 返回替换后的文本与新的光标位置（小程序拿不到光标，位置只用于 H5 端回填）。
 */
export function insertMention(
  content: string,
  at: number,
  caret: number,
  displayText: string
): { text: string; cursor: number } {
  const text = `${content.slice(0, at)}@${displayText} ${content.slice(caret)}`;

  return { text, cursor: at + displayText.length + 2 };
}

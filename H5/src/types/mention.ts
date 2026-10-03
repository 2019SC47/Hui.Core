/** 对齐 Core `Hui.Core.Content.MentionInput`（写侧）：位置由客户端算，服务端逐字校验。 */
export interface MentionInput {
  userId: string;
  /** `@显示名` 这段在正文里的起始下标，按 UTF-16 码元计（与 C# `string` 同口径）。 */
  startIndex: number;
  /** 不含前导 `@`；Core 会 `Trim()` 后再比对 `@ + displayText`。 */
  displayText: string;
}

/** 对齐 Core `MentionDto`（读侧）：`length` 是服务端归一化后的整段长度，含 `@`。 */
export interface MentionDto {
  userId: string;
  startIndex: number;
  length: number;
  displayText: string;
}

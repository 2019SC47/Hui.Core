/**
 * 聊天图片经 Chat 受权代理换 blob，弱网或瞬断时请求会失败。
 * 自动重试必须有界：次数用尽后落到可点击重试的失败态，由重连或用户动作开启新一轮，
 * 否则要么永远停在「图片加载中」，要么在弱网里无限拉取。
 */

/** 单轮最多尝试次数（首次 + 两次自动重试） */
export const MEDIA_MAX_ATTEMPTS = 3;

const MEDIA_RETRY_DELAYS = [1500, 5000];

/**
 * 已失败次数 → 下一次重试延迟；null 表示本轮用尽，应进入手动重试态。
 * 首次失败（failedAttempts=1）返第一档延迟，第二次返第二档，第三次起停止。
 */
export function mediaRetryDelay(failedAttempts: number): number | null {
  if (failedAttempts >= MEDIA_MAX_ATTEMPTS) {
    return null;
  }
  return MEDIA_RETRY_DELAYS[Math.max(0, failedAttempts - 1)];
}

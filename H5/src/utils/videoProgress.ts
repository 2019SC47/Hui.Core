/** 视频续播的两个纯判定：进度上报间隔与断点恢复位置，抽出来便于直测 */

/** Core 进度端点要求 seconds >= 0；两次上报之间至少推进这么多秒才补一条 */
export const PROGRESS_REPORT_INTERVAL = 10;

/**
 * 是否值得再上报一次进度：播放必须真实向前推进了 10 秒以上。
 * 用 current - last 而不是绝对差值，兼容拖动回看后继续播的场景。
 */
export function shouldReportProgress(current: number, lastReported: number): boolean {
  return current - lastReported >= PROGRESS_REPORT_INTERVAL;
}

/**
 * 断点恢复：进度太短（片头）或太接近结尾的没有恢复价值，直接当新片播。
 * 时长未知时不续播：服务端进度可能来自换片前的长视频，直接 seek 会跳到片尾。
 */
export function resolveResumeSeconds(progressSeconds: number | null, durationSeconds: number): number | null {
  if (progressSeconds == null || !Number.isFinite(progressSeconds) || progressSeconds <= 5) {
    return null;
  }
  if (!(durationSeconds > 0) || !Number.isFinite(durationSeconds)) {
    return null;
  }
  if (progressSeconds >= durationSeconds - 10) {
    return null;
  }
  return Math.min(progressSeconds, durationSeconds);
}

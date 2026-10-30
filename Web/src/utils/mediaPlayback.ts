/** 视频 / 播客弱网恢复口径：自动重试上限与断点位置，抽成纯函数便于直测 */

export const MEDIA_AUTO_RETRY_DELAY_MS = 1500;

/** 只有还没起播（位置 < 1 秒）才自动重拉一次，避免弱网反复下载整段媒体 */
export function shouldAutoRetryPlayback(attempt: number, positionSeconds: number): boolean {
  return attempt < 1 && positionSeconds < 1;
}

/**
 * 断点恢复：片头 5 秒内或离结尾 10 秒内直接从头播；异常进度按无进度处理。
 * 服务端只负责钳制 seconds <= duration，展示侧仍要挡住越界值。
 */
export function resolveResumeSeconds(
  progressSeconds: number | null | undefined,
  durationSeconds: number,
): number | null {
  if (progressSeconds == null || !Number.isFinite(progressSeconds) || progressSeconds <= 5) {
    return null;
  }
  if (durationSeconds > 0 && progressSeconds >= durationSeconds - 10) {
    return null;
  }
  return progressSeconds;
}

/** 进度条拖动不能越过已知时长；时长未知时只挡负数与 NaN */
export function clampSeekSeconds(targetSeconds: number, durationSeconds: number): number {
  if (!Number.isFinite(targetSeconds) || targetSeconds <= 0) {
    return 0;
  }
  if (durationSeconds > 0 && Number.isFinite(durationSeconds)) {
    return Math.min(targetSeconds, durationSeconds);
  }
  return targetSeconds;
}

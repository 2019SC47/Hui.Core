/** 视频播放失败后的重试口径。开头还没播起来才自动重拉一次，避免弱网把整段视频反复下载。 */

export const PLAYBACK_AUTO_RETRY_DELAY_MS = 1500;

export function shouldAutoRetryPlayback(attempt: number, positionSeconds: number): boolean {
  return attempt < 1 && positionSeconds < 1;
}

/** 重拉后的续播点：弹幕时间轴会在下拉刷新时归零，失败 / 卡顿必须按真实播放位置续播。 */
export function stallResumeSeconds(positionSeconds: number): number | null {
  return Number.isFinite(positionSeconds) && positionSeconds >= 1 ? positionSeconds : null;
}

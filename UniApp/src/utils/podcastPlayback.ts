/** 播客播放失败的口径：失败后不自动重拉，交给用户点重试，避免弱网反复拉整段音频。 */

/** uni InnerAudioContext / BackgroundAudioManager 的 errCode：10001 系统、10002 网络、10003 文件、10004 格式。 */
export function describeAudioError(errCode?: number): string {
  if (errCode === 10002) {
    return '网络不稳定，播放失败';
  }

  if (errCode === 10003 || errCode === 10004) {
    return '音频无法加载，播放失败';
  }

  return '播放失败，请重试';
}

/** 没有有效地址就不该进入重试流程，避免把空 src 再塞给播放器。 */
export function canRetryAudio(url?: string | null): boolean {
  return Boolean(url && url.trim());
}

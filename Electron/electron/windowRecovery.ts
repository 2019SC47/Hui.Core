/** -3 = ERR_ABORTED，导航被新请求接管，不是真正的加载失败 */
export function isIgnorableLoadFailure(errorCode: number): boolean {
  return errorCode === -3;
}

/**
 * 渲染进程崩溃后有限次重载，避免损坏的页面把主进程拖进无限重启循环。
 * clean-exit 是正常退出，不需要恢复。
 */
export function shouldReloadAfterCrash(reason: string, attempts: number, maxAttempts = 2): boolean {
  return reason !== 'clean-exit' && attempts < maxAttempts;
}

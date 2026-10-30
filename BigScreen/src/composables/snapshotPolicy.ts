/**
 * 大屏快照的时效策略：陈旧判定与轮询节奏。
 * 单独成文件是因为这几条最容易在页面里写错（尤其是「陈旧阈值要取 stale 与 refresh 的较大值」
 * 和「refreshAfterSec 为 0 时不能真按 0 轮询」），且需要能在 Node 里直接断言。
 */

/** 快照 Meta 里本策略用到的字段 */
export interface SnapshotMetaLike {
  refreshAfterSec: number
  staleAfterSec: number
  dataAsOf: string
}

/** 刷新失败后的重试间隔：网络抖动不追打服务端 */
export const SNAPSHOT_RETRY_DELAY_MS = 15000

/** 轮询下限：服务端把 refreshAfterSec 配成 0 时不能真按 0 秒打爆 */
export const SNAPSHOT_MIN_REFRESH_SEC = 10

/** 实时通知的合并窗口：同一事务连续产生的多条变更合并为一次重拉 */
export const SNAPSHOT_REALTIME_MERGE_MS = 120

/**
 * 距离「数据变陈旧」还剩多少毫秒。返回值 <= 0 表示已陈旧。
 * 阈值取 staleAfterSec 与 refreshAfterSec 的较大值：数据还没到下一次轮询就被判陈旧会误报。
 * dataAsOf 无法解析时按已陈旧处理，不能当作新鲜数据展示。
 */
export function staleRemainingMs(meta: SnapshotMetaLike, now: number): number {
  const dataTime = new Date(meta.dataAsOf).getTime()
  if (!Number.isFinite(dataTime)) {
    return 0
  }
  const staleAfterMs = Math.max(meta.staleAfterSec, meta.refreshAfterSec) * 1000
  return staleAfterMs - (now - dataTime)
}

/**
 * 新到的快照是否比当前展示的更旧。
 * 轮询与实时通知可能先后触发拉取，服务端多实例或缓存也可能返回更旧的 dataAsOf；
 * 旧数据不得覆盖已展示的新数据。当前无数据或当前时间不可解析时不拦截，避免首屏永远不显示。
 */
export function isOlderSnapshot(incoming: SnapshotMetaLike, current?: SnapshotMetaLike | null): boolean {
  if (!current) {
    return false
  }
  const currentTime = new Date(current.dataAsOf).getTime()
  if (!Number.isFinite(currentTime)) {
    return false
  }
  const incomingTime = new Date(incoming.dataAsOf).getTime()
  if (!Number.isFinite(incomingTime)) {
    return true
  }
  return incomingTime < currentTime
}

/** 下一次轮询间隔（毫秒），带下限保护 */
export function nextRefreshDelayMs(meta: SnapshotMetaLike): number {
  return Math.max(meta.refreshAfterSec, SNAPSHOT_MIN_REFRESH_SEC) * 1000
}

/**
 * 数据时间按快照声明的时区展示。浏览器本地时区与大屏所在组织不一致时，
 * 直接 toLocaleString 会把同一份数据显示成不同时间；非法时区回退本地时区，
 * 非法时间不显示，避免头部出现 Invalid Date。
 */
export function formatDataAsOf(dataAsOf?: string | null, timezone?: string | null): string {
  if (!dataAsOf) return ''
  const time = new Date(dataAsOf)
  if (!Number.isFinite(time.getTime())) return ''
  if (timezone) {
    try {
      // 非法 IANA 名称在格式化时才抛 RangeError，必须在调用处兜住
      return time.toLocaleString('zh-CN', { hour12: false, timeZone: timezone })
    } catch {
      // 回退本地时区
    }
  }
  return time.toLocaleString('zh-CN', { hour12: false })
}

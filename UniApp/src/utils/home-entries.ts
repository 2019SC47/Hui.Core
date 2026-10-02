/**
 * 首页功能宫格的入口表（纯数据 + 纯函数，方便脱离页面单测）。
 *
 * 约束：入口只在对应页面真实存在时才出现。新增入口前必须先确认 path 已登记在
 * pages.json，否则宁可不加，避免点了跳空白页（UI 设计规范：入口只在能力真的存在时出现）。
 * tab=true 表示 tabBar 页，只能用 uni.switchTab；其余走 navigateTo。
 */
export interface HomeEntry {
  /** 稳定 key，v-for 用 */
  key: string
  /** 宫格短标签 */
  label: string
  /** $hui-icons 里的图标名，渲染为 .hui-icon--primary-<icon> 品牌色变体 */
  icon: string
  /** 目标页面绝对路径 */
  path: string
  /** 是否 tabBar 页 */
  tab: boolean
}

/** 固定顺序：每行 4 个，8 个正好两行；320px 宽下靠 fr 收缩不溢出。 */
export const HOME_ENTRIES: HomeEntry[] = [
  { key: 'search', label: '搜索', icon: 'search', path: '/pages/search/index', tab: false },
  { key: 'video', label: '视频', icon: 'video', path: '/pages/video/index', tab: false },
  { key: 'blog', label: '博客', icon: 'doc', path: '/pages/blog/index', tab: false },
  { key: 'podcast', label: '播客', icon: 'audio', path: '/pages/podcast/index', tab: false },
  { key: 'forum', label: '论坛', icon: 'forum', path: '/pages/forum/index', tab: true },
  { key: 'space', label: '动态', icon: 'image', path: '/pages/space/index', tab: true },
  { key: 'mall', label: '会员商城', icon: 'cart', path: '/pages/mall/index', tab: false },
  { key: 'share', label: '分享提取', icon: 'download', path: '/pages/disk/share-extract', tab: false },
]

/** 去掉前导斜杠，得到与 pages.json `path` 对齐的相对路径。 */
export function toPagePath(path: string): string {
  return path.replace(/^\//, '')
}

/**
 * 只保留已在 pages.json 登记的入口，防止以后误加死链。
 * @param registeredPaths pages.json 里的 path 集合（不带前导斜杠）
 */
export function filterHomeEntries(registeredPaths: Set<string>): HomeEntry[] {
  return HOME_ENTRIES.filter((entry) => registeredPaths.has(toPagePath(entry.path)))
}

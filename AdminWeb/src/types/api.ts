/**
 * 通用分页请求参数
 */
export interface PagedRequest {
  pageIndex?: number
  pageSize?: number
  keyword?: string
  sortField?: string
  isAsc?: boolean
}

/**
 * 通用分页结果响应 (对齐 Core 的 PagedResultDto)
 */
export interface PagedResult<T> {
  totalCount: number
  items: T[]
}

/**
 * ABP 规范的错误响应结构
 */
export interface AbpErrorResponse {
  error?: {
    code?: string
    message?: string
    details?: string
    data?: Record<string, unknown>
    validationErrors?: Array<{
      message: string
      members: string[]
    }>
  }
  traceId?: string
}

/**
 * 登录入参 (对齐 Core 的 LoginInput)
 */
export interface LoginInput {
  account: string
  password: string
}

/**
 * 认证 Token 结果 (对齐 Core 的 TokenDto)
 */
export interface TokenResult {
  tokenType: string
  accessToken: string
  expiresIn: number
  refreshToken: string
  refreshTokenExpiresAt?: string
}

/**
 * 当前登录用户信息
 */
export interface CurrentUser {
  id: string
  userName: string
  account?: string
  nickName?: string
  email?: string
  phoneNumber?: string
  avatar?: string
  roles: string[]
  permissions: string[]
}

/**
 * 系统菜单结构 (对齐 sys_menu)
 */
export interface MenuItem {
  id: string
  parentId?: string | null
  systemCode?: string
  name: string
  code: string
  route: string
  component?: string
  icon?: string
  sort: number
  visible: boolean
  enabled: boolean
  children?: MenuItem[]
}

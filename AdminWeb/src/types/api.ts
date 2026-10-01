/**
 * 通用分页请求参数 (对齐 Core 的 PageRequest，pageIndex 从 1 开始)
 */
export interface PagedRequest {
  pageIndex?: number
  pageSize?: number
  keyword?: string
  sortField?: string
  isAsc?: boolean
}

/**
 * 通用分页结果响应 (对齐 Core 的 PageResult<T>)
 */
export interface PagedResult<T> {
  items: T[]
  totalCount: number
  pageIndex?: number
  pageSize?: number
}

export interface ApiResponse<T> {
  success: boolean
  msg: string
  code: number
  data: T
}

/**
 * ABP 规范的错误响应结构
 */
export interface AbpErrorResponse {
  success?: boolean
  msg?: string
  code?: number
  data?: unknown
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
  userId?: string
  platform?: string
  employeeId?: string | null
  orgId?: string | null
  topDeptId?: string | null
  deptId?: string | null
  tokenType: string
  accessToken: string
  expiresIn: number
  refreshToken: string
  refreshTokenExpiresAt?: string
}

/**
 * 当前登录身份 (对齐 Core 的 AuthMeDto, GET /api/v1/auth/me)
 *
 * Core 只返回身份凭据信息，角色与权限码分别由 my-tree / my-permissions 提供。
 * name / nickName / avatar 为可选展示字段，Core 后续补充时可直接回显。
 */
export interface AuthMe {
  userId: string
  account: string
  platform: string
  employeeId?: string | null
  orgId?: string | null
  topDeptId?: string | null
  deptId?: string | null
  name?: string | null
  nickName?: string | null
  avatar?: string | null
}

/**
 * 业务系统定义 (对齐 Core 的 BusinessSystemDto)
 *
 * systemCode 表示客户端技术实现 (admin/extjs/...)，businessSystemCode 表示业务系统
 * (platform/community/mall/oa/erp/mes/school)，两者正交。
 */
export interface BusinessSystem {
  code: string
  name: string
  icon?: string | null
  description?: string | null
  homeMenuCode: string
  sort: number
}

/**
 * 个人资料 (对齐 Core 的 ProfileDto, GET /api/v1/profile)
 */
export interface ProfileDto {
  userId: string
  account: string
  loginName: string
  name?: string | null
  nickname?: string | null
  avatar?: string | null
  gender?: number | null
  birthday?: string | null
  bio?: string | null
  language?: string | null
}

/**
 * 更新个人资料入参 (对齐 Core 的 UpdateProfileInput)
 */
export interface UpdateProfileInput {
  name?: string | null
  nickname?: string | null
  avatar?: string | null
  gender?: number | null
  birthday?: string | null
  bio?: string | null
  language?: string | null
}

/**
 * 修改密码入参 (对齐 Core 的 ChangePasswordInput, PUT /api/v1/auth/password)
 */
export interface ChangePasswordInput {
  currentPassword: string
  newPassword: string
}

/**
 * 系统菜单结构 (对齐 Core 的 MenuTreeDto)
 */
export interface MenuItem {
  id: string
  parentId?: string | null
  systemCode?: string
  businessSystemCode?: string
  name: string
  code: string
  /** code 可缺省时的授权码，Core 未配置时回落为 code */
  permissionCode?: string | null
  route?: string | null
  component?: string | null
  icon?: string
  sort: number
  visible: boolean
  enabled: boolean
  children?: MenuItem[]
}

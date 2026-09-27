import { post, get, put } from '@/utils/request'
import type {
  TokenResult,
  AuthMe,
  MenuItem,
  BusinessSystem,
  LoginInput,
  ProfileDto,
  UpdateProfileInput,
  ChangePasswordInput
} from '@/types/api'

export type { LoginInput, ProfileDto, UpdateProfileInput, ChangePasswordInput }

/**
 * 当前客户端技术实现标识。
 *
 * systemCode 与 businessSystemCode 是正交的两个维度：前者是客户端技术栈，
 * 后者是业务系统。AdminWeb 固定为 admin。
 */
export const SYSTEM_CODE = 'admin'

// -------------------------------------------------------------
// 内部员工组织认证 (docs/内部平台认证与员工接口对接.md)
// -------------------------------------------------------------
export interface InternalOrgOption {
  orgId: string
  orgName: string
  employeeId?: string
  deptName?: string
  jobTitle?: string
}

export interface InternalAuthPrepareResult {
  loginTicket: string
  expiresAt: string
  organizations: InternalOrgOption[]
}

export interface InternalLoginInput {
  loginTicket: string
  orgId: string
}

/**
 * 内部平台认证第一步：预登录验证账号密码，获取可登录组织列表与 loginTicket
 * POST /api/v1/internal/auth/prepare
 */
export function prepareInternalAuthApi(params: LoginInput): Promise<InternalAuthPrepareResult> {
  return post<InternalAuthPrepareResult>('/internal/auth/prepare', params)
}

/**
 * 内部平台认证第二步：选择组织身份，换取包含 Platform=internal 上下文的正式 Token
 * POST /api/v1/internal/auth/login
 */
export function internalLoginApi(params: InternalLoginInput): Promise<TokenResult> {
  return post<TokenResult>('/internal/auth/login', params)
}

/**
 * 传统单步登录
 */
export function loginApi(params: LoginInput): Promise<TokenResult> {
  return post<TokenResult>('/auth/login', params)
}

/**
 * 刷新 Access Token (POST /api/v1/auth/refresh)
 */
export function refreshTokenApi(refreshToken: string): Promise<TokenResult> {
  return post<TokenResult>('/auth/refresh', { refreshToken })
}

/**
 * 当前登录身份 (GET /api/v1/auth/me)
 *
 * 只返回身份凭据，角色与权限码分别由菜单与权限接口提供。
 */
export function getAuthMeApi(): Promise<AuthMe> {
  return get<AuthMe>('/auth/me')
}

/**
 * 全部启用的业务系统定义 (GET /api/v1/admin/system/menus/business-systems)
 */
export function getBusinessSystemsApi(): Promise<BusinessSystem[]> {
  return get<BusinessSystem[]>('/admin/system/menus/business-systems')
}

/**
 * 当前用户在指定客户端技术栈下可进入的业务系统
 * GET /api/v1/admin/system/menus/my-business-systems?systemCode=
 */
export function getMyBusinessSystemsApi(systemCode: string = SYSTEM_CODE): Promise<BusinessSystem[]> {
  return get<BusinessSystem[]>('/admin/system/menus/my-business-systems', { systemCode })
}

/**
 * 当前用户菜单树 (GET /api/v1/admin/system/menus/my-tree)
 *
 * businessSystemCode 必须显式传入，否则会拿到跨业务系统的全部菜单。
 */
export function getUserMenusApi(
  systemCode: string = SYSTEM_CODE,
  businessSystemCode?: string
): Promise<MenuItem[]> {
  return get<MenuItem[]>('/admin/system/menus/my-tree', { systemCode, businessSystemCode })
}

/**
 * 当前用户全部权限码，首次进入后台时加载一次。
 * GET /api/v1/admin/system/menus/my-permissions
 */
export function getUserPermissionsApi(): Promise<string[]> {
  return get<string[]>('/admin/system/menus/my-permissions')
}

/**
 * 退出登录 (POST /api/v1/auth/logout)
 */
export function logoutApi(refreshToken: string): Promise<void> {
  return post<void>('/auth/logout', { refreshToken })
}

/**
 * 修改当前账号密码 (PUT /api/v1/auth/password)
 */
export function changePasswordApi(input: ChangePasswordInput): Promise<void> {
  return put<void>('/auth/password', input)
}

/**
 * 当前登录用户个人资料 (GET /api/v1/profile)
 */
export function getProfileApi(): Promise<ProfileDto> {
  return get<ProfileDto>('/profile')
}

/**
 * 更新当前登录用户个人资料 (PUT /api/v1/profile)
 */
export function updateProfileApi(input: UpdateProfileInput): Promise<void> {
  return put<void>('/profile', input)
}

import { get, post, del } from '@/utils/request'
import type { PagedRequest, PagedResult } from '@/types/api'

const isMock = import.meta.env.VITE_USE_MOCK === 'true'

// -------------------------------------------------------------
// 1. 用户管理 (/api/v1/system/users)
// -------------------------------------------------------------
export interface UserListItem {
  id: string
  account: string
  loginName: string
  name: string
  nickname?: string
  state: number
  avatar?: string
  lastLoginAt?: string
  remark?: string
  roleNames?: string[]
  orgNames?: string[]
}

export interface UserQueryRequest extends PagedRequest {
  keyword?: string
  state?: number
}

export interface UserOrgRelation {
  orgId: string
  isPrimary: boolean
}

export interface UserDetail extends UserListItem {
  nameEn?: string
  gender?: number
  birthday?: string
  bio?: string
  language?: string
  roleIds: string[]
  orgs: UserOrgRelation[]
}

export interface UserSaveInput {
  id?: string | null
  account: string
  loginName: string
  password?: string
  state: number
  name: string
  nickname?: string
  nameEn?: string
  avatar?: string
  gender?: number
  birthday?: string
  bio?: string
  language?: string
  remark?: string
  roleIds: string[]
  orgs: UserOrgRelation[]
}

export async function getUsersApi(params: UserQueryRequest): Promise<PagedResult<UserListItem>> {
  if (isMock) {
    const { getMockUsers } = await import('./mock/systemData')
    return getMockUsers(params)
  }
  return get<PagedResult<UserListItem>>('/system/users', params as Record<string, unknown>)
}

export async function getUserDetailApi(id: string): Promise<UserDetail> {
  if (isMock) {
    const { getMockUserDetail } = await import('./mock/systemData')
    return getMockUserDetail(id)
  }
  return get<UserDetail>(`/system/users/${id}`)
}

export async function saveUserApi(data: UserSaveInput): Promise<string> {
  if (isMock) {
    const { saveMockUser } = await import('./mock/systemData')
    return saveMockUser(data)
  }
  return post<string>('/system/users/save', data)
}

export async function deleteUserApi(id: string): Promise<void> {
  if (isMock) {
    const { deleteMockUser } = await import('./mock/systemData')
    return deleteMockUser(id)
  }
  return del<void>(`/system/users/${id}`)
}

// -------------------------------------------------------------
// 2. 组织管理 (/api/v1/system/orgs)
// -------------------------------------------------------------
export interface OrgItem {
  id: string
  parentId?: string | null
  code: string
  name: string
  type: string
  sort: number
  enabled: boolean
  remark?: string
  children?: OrgItem[]
}

export interface OrgSaveInput {
  id?: string | null
  parentId?: string | null
  code: string
  name: string
  type: string
  sort: number
  enabled: boolean
  remark?: string
}

export async function getOrgsApi(): Promise<OrgItem[]> {
  if (isMock) {
    const { getMockOrgs } = await import('./mock/systemData')
    return getMockOrgs()
  }
  return get<OrgItem[]>('/system/orgs')
}

export async function saveOrgApi(data: OrgSaveInput): Promise<string> {
  if (isMock) {
    const { saveMockOrg } = await import('./mock/systemData')
    return saveMockOrg(data)
  }
  return post<string>('/system/orgs/save', data)
}

export async function deleteOrgApi(id: string): Promise<void> {
  if (isMock) {
    const { deleteMockOrg } = await import('./mock/systemData')
    return deleteMockOrg(id)
  }
  return del<void>(`/system/orgs/${id}`)
}

// -------------------------------------------------------------
// 3. 角色管理 (/api/v1/system/roles)
// -------------------------------------------------------------
export interface RoleItem {
  id: string
  code: string
  name: string
  description?: string
  enabled: boolean
  fixedRoleIds: string[]
  permCodes: string[]
}

export interface FixedRoleItem {
  id: string
  code: string
  name: string
  description?: string
}

export interface RoleSaveInput {
  id?: string | null
  code: string
  name: string
  description?: string
  enabled: boolean
  fixedRoleIds: string[]
  permCodes: string[]
}

export async function getRolesApi(): Promise<RoleItem[]> {
  if (isMock) {
    const { getMockRoles } = await import('./mock/systemData')
    return getMockRoles()
  }
  return get<RoleItem[]>('/system/roles')
}

export async function getFixedRolesApi(): Promise<FixedRoleItem[]> {
  if (isMock) {
    const { getMockFixedRoles } = await import('./mock/systemData')
    return getMockFixedRoles()
  }
  return get<FixedRoleItem[]>('/system/roles/fixed')
}

export async function saveRoleApi(data: RoleSaveInput): Promise<string> {
  if (isMock) {
    const { saveMockRole } = await import('./mock/systemData')
    return saveMockRole(data)
  }
  return post<string>('/system/roles/save', data)
}

export async function deleteRoleApi(id: string): Promise<void> {
  if (isMock) {
    const { deleteMockRole } = await import('./mock/systemData')
    return deleteMockRole(id)
  }
  return del<void>(`/system/roles/${id}`)
}

// -------------------------------------------------------------
// 4. 字典管理 (/api/v1/system/dicts)
// -------------------------------------------------------------
export interface DictTypeItem {
  id: string
  code: string
  name: string
  description?: string
  sort: number
  enabled: boolean
}

export interface DictItem {
  id: string
  typeId: string
  key: string
  value: string
  description?: string
  sort: number
  enabled: boolean
}

export async function getDictTypesApi(): Promise<DictTypeItem[]> {
  if (isMock) {
    const { getMockDictTypes } = await import('./mock/systemData')
    return getMockDictTypes()
  }
  return get<DictTypeItem[]>('/system/dicts/types')
}

export async function saveDictTypeApi(data: Partial<DictTypeItem>): Promise<string> {
  if (isMock) {
    const { saveMockDictType } = await import('./mock/systemData')
    return saveMockDictType(data)
  }
  return post<string>('/system/dicts/type/save', data)
}

export async function deleteDictTypeApi(id: string): Promise<void> {
  if (isMock) {
    const { deleteMockDictType } = await import('./mock/systemData')
    return deleteMockDictType(id)
  }
  return del<void>(`/system/dicts/type/${id}`)
}

export async function getDictItemsApi(typeId: string): Promise<DictItem[]> {
  if (isMock) {
    const { getMockDictItems } = await import('./mock/systemData')
    return getMockDictItems(typeId)
  }
  return get<DictItem[]>(`/system/dicts/items?typeId=${typeId}`)
}

export async function saveDictItemApi(data: Partial<DictItem>): Promise<string> {
  if (isMock) {
    const { saveMockDictItem } = await import('./mock/systemData')
    return saveMockDictItem(data)
  }
  return post<string>('/system/dicts/item/save', data)
}

export async function deleteDictItemApi(id: string): Promise<void> {
  if (isMock) {
    const { deleteMockDictItem } = await import('./mock/systemData')
    return deleteMockDictItem(id)
  }
  return del<void>(`/system/dicts/item/${id}`)
}

// -------------------------------------------------------------
// 5. 菜单与权限动作 (/api/v1/system/menus)
// -------------------------------------------------------------
export interface MenuSystemItem {
  code: string
  name: string
}

export interface MenuItem {
  id: string
  parentId?: string | null
  systemCode: string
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

export interface MenuButtonItem {
  id: string
  menuId: string
  name: string
  code: string
  sort: number
  enabled: boolean
}

export interface MenuActionItem {
  id: string
  menuId: string
  name: string
  code: string
  sort: number
  enabled: boolean
}

export async function getMenuSystemsApi(): Promise<MenuSystemItem[]> {
  if (isMock) {
    return [
      { code: 'Admin', name: '管理后台 (AdminWeb)' },
      { code: 'ExtJS', name: '企业大屏/数据后台 (ExtJS)' },
      { code: 'H5', name: '移动H5社区 (H5)' },
      { code: 'UniApp', name: '小程序与多端App (UniApp)' }
    ]
  }
  return get<MenuSystemItem[]>('/system/menus/systems')
}

export async function getSystemMenusApi(systemCode = 'Admin'): Promise<MenuItem[]> {
  if (isMock) {
    const { getMockSystemMenus } = await import('./mock/systemData')
    return getMockSystemMenus(systemCode)
  }
  return get<MenuItem[]>(`/system/menus/tree?systemCode=${systemCode}`)
}

export async function getMyMenuTreeApi(systemCode = 'Admin'): Promise<MenuItem[]> {
  if (isMock) {
    const { getMockSystemMenus } = await import('./mock/systemData')
    return getMockSystemMenus(systemCode)
  }
  return get<MenuItem[]>(`/system/menus/my-tree?systemCode=${systemCode}`)
}

export async function saveSystemMenuApi(data: Partial<MenuItem>): Promise<string> {
  if (isMock) {
    const { saveMockSystemMenu } = await import('./mock/systemData')
    return saveMockSystemMenu(data)
  }
  return post<string>('/system/menus/save', data)
}

export async function deleteSystemMenuApi(id: string): Promise<void> {
  if (isMock) {
    const { deleteMockSystemMenu } = await import('./mock/systemData')
    return deleteMockSystemMenu(id)
  }
  return del<void>(`/system/menus/${id}`)
}

export async function getMenuButtonsApi(menuId: string): Promise<MenuButtonItem[]> {
  if (isMock) {
    const { getMockMenuButtons } = await import('./mock/systemData')
    return getMockMenuButtons(menuId)
  }
  return get<MenuButtonItem[]>(`/system/menus/${menuId}/buttons`)
}

export async function saveMenuButtonApi(data: Partial<MenuButtonItem>): Promise<string> {
  if (isMock) {
    const { saveMockMenuButton } = await import('./mock/systemData')
    return saveMockMenuButton(data)
  }
  return post<string>('/system/menus/buttons/save', data)
}

export async function deleteMenuButtonApi(id: string): Promise<void> {
  if (isMock) {
    const { deleteMockMenuButton } = await import('./mock/systemData')
    return deleteMockMenuButton(id)
  }
  return del<void>(`/system/menus/buttons/${id}`)
}

export async function getMenuActionsApi(menuId: string): Promise<MenuActionItem[]> {
  if (isMock) {
    const { getMockMenuActions } = await import('./mock/systemData')
    return getMockMenuActions(menuId)
  }
  return get<MenuActionItem[]>(`/system/menus/actions?menuId=${menuId}`)
}

export async function saveMenuActionApi(data: Partial<MenuActionItem>): Promise<string> {
  if (isMock) {
    const { saveMockMenuAction } = await import('./mock/systemData')
    return saveMockMenuAction(data)
  }
  return post<string>('/system/menus/actions/save', data)
}

export async function deleteMenuActionApi(id: string): Promise<void> {
  if (isMock) {
    const { deleteMockMenuAction } = await import('./mock/systemData')
    return deleteMockMenuAction(id)
  }
  return del<void>(`/system/menus/actions/${id}`)
}

// -------------------------------------------------------------
// 6. API 动作 (/api/v1/system/api-actions)
// -------------------------------------------------------------
export interface ApiActionItem {
  id: string
  name: string
  controller: string
  action: string
  httpMethod: string
  url: string
  authType: string
  roleCode?: string
  permissionCode?: string
  enabled: boolean
}

export async function getApiActionsApi(): Promise<ApiActionItem[]> {
  if (isMock) {
    const { getMockApiActions } = await import('./mock/systemData')
    return getMockApiActions()
  }
  return get<ApiActionItem[]>('/system/api-actions')
}

export async function saveApiActionApi(data: {
  id: string
  name: string
  permissionCode: string
  enabled: boolean
}): Promise<void> {
  if (isMock) {
    const { saveMockApiAction } = await import('./mock/systemData')
    return saveMockApiAction(data)
  }
  return post<void>('/system/api-actions/save', data)
}

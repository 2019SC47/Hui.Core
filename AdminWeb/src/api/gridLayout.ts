import { get, post, put, del } from '@/utils/request'

export interface GridLayoutItemDto {
  gridKey: string
  sceneKey: string
  layoutCode: string
  layoutName: string
  scopeType: string
  layoutJson: string
  ownerUserId: string
  isOwner: boolean
}

export interface GridLayoutPointerDto {
  gridKey: string
  sceneKey: string
  layoutCode: string
}

export interface GridColumnPermDto {
  gridKey: string
  sceneKey: string
  roleId: string
  columnId: string
  canView: boolean
  canEdit: boolean
}

export interface GridLayoutContextDto {
  isLayoutAdmin: boolean
  layouts: GridLayoutItemDto[]
  preferreds: GridLayoutPointerDto[]
  publicDefaults: GridLayoutPointerDto[]
  columnPerms: GridColumnPermDto[]
}

export interface CreateGridLayoutInput {
  systemCode: string
  businessSystemCode: string
  menuCode: string
  gridKey: string
  sceneKey?: string | null
  layoutName: string
  scopeType: string
  layoutJson: string
}

export interface UpdateGridLayoutInput {
  layoutName?: string | null
  layoutJson?: string | null
}

export interface SetGridLayoutPointerInput {
  systemCode: string
  businessSystemCode: string
  menuCode: string
  gridKey: string
  sceneKey?: string | null
  layoutCode: string
}

export interface GridColumnPermRoleDto {
  roleId: string
  roleName: string
}

export interface GridColumnPermConfigDto {
  roles: GridColumnPermRoleDto[]
  perms: GridColumnPermDto[]
}

export interface SaveGridColumnPermRowInput {
  roleId: string
  columnId: string
  canView: boolean
  canEdit: boolean
}

export interface SaveGridColumnPermInput {
  menuCode: string
  gridKey: string
  sceneKey?: string | null
  rows: SaveGridColumnPermRowInput[]
}

// -------------------------------------------------------------
// -------------------------------------------------------------

export function getGridLayoutContextApi(menuCode: string, systemCode: string, businessSystemCode: string): Promise<GridLayoutContextDto> {
  return get<GridLayoutContextDto>('/admin/system/grid-layouts/context', { menuCode, systemCode, businessSystemCode })
}

export function createGridLayoutApi(input: CreateGridLayoutInput): Promise<string> {
  return post<string>('/admin/system/grid-layouts/layouts', input)
}

export function updateGridLayoutApi(layoutCode: string, input: UpdateGridLayoutInput): Promise<void> {
  return put<void>(`/admin/system/grid-layouts/layouts/${layoutCode}`, input)
}

export function deleteGridLayoutApi(layoutCode: string): Promise<void> {
  return del<void>(`/admin/system/grid-layouts/layouts/${layoutCode}`)
}

export function setPreferredGridLayoutApi(input: SetGridLayoutPointerInput): Promise<void> {
  return post<void>('/admin/system/grid-layouts/preferred', input)
}

export function clearPreferredGridLayoutApi(menuCode: string, gridKey: string, sceneKey: string, systemCode: string, businessSystemCode: string): Promise<void> {
  return del<void>('/admin/system/grid-layouts/preferred', { params: { menuCode, gridKey, sceneKey, systemCode, businessSystemCode } })
}

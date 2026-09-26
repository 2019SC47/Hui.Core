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
// 本地 Mock 数据支持
// -------------------------------------------------------------
const isMock = import.meta.env.VITE_USE_MOCK === 'true'

let mockLayouts: GridLayoutItemDto[] = []
let mockPreferreds: GridLayoutPointerDto[] = []

export function getGridLayoutContextApi(menuCode: string): Promise<GridLayoutContextDto> {
  if (isMock) {
    return Promise.resolve({
      isLayoutAdmin: true,
      layouts: [...mockLayouts],
      preferreds: [...mockPreferreds],
      publicDefaults: [],
      columnPerms: []
    })
  }
  return get<GridLayoutContextDto>('/admin/system/grid-layouts/context', { menuCode })
}

export function createGridLayoutApi(input: CreateGridLayoutInput): Promise<string> {
  if (isMock) {
    const newCode = 'ly-' + Date.now()
    mockLayouts.push({
      gridKey: input.gridKey,
      sceneKey: input.sceneKey || '',
      layoutCode: newCode,
      layoutName: input.layoutName,
      scopeType: input.scopeType,
      layoutJson: input.layoutJson,
      ownerUserId: 'current-user-guid',
      isOwner: true
    })
    return Promise.resolve(newCode)
  }
  return post<string>('/admin/system/grid-layouts/layouts', input)
}

export function updateGridLayoutApi(layoutCode: string, input: UpdateGridLayoutInput): Promise<void> {
  if (isMock) {
    const item = mockLayouts.find(l => l.layoutCode === layoutCode)
    if (item) {
      if (input.layoutName) item.layoutName = input.layoutName
      if (input.layoutJson) item.layoutJson = input.layoutJson
    }
    return Promise.resolve()
  }
  return put<void>(`/admin/system/grid-layouts/layouts/${layoutCode}`, input)
}

export function deleteGridLayoutApi(layoutCode: string): Promise<void> {
  if (isMock) {
    mockLayouts = mockLayouts.filter(l => l.layoutCode !== layoutCode)
    return Promise.resolve()
  }
  return del<void>(`/admin/system/grid-layouts/layouts/${layoutCode}`)
}

export function setPreferredGridLayoutApi(input: SetGridLayoutPointerInput): Promise<void> {
  if (isMock) {
    const idx = mockPreferreds.findIndex(p => p.gridKey === input.gridKey && p.sceneKey === (input.sceneKey || ''))
    if (idx >= 0) {
      mockPreferreds[idx].layoutCode = input.layoutCode
    } else {
      mockPreferreds.push({
        gridKey: input.gridKey,
        sceneKey: input.sceneKey || '',
        layoutCode: input.layoutCode
      })
    }
    return Promise.resolve()
  }
  return post<void>('/admin/system/grid-layouts/preferred', input)
}

export function clearPreferredGridLayoutApi(menuCode: string, gridKey: string, sceneKey?: string): Promise<void> {
  if (isMock) {
    mockPreferreds = mockPreferreds.filter(p => !(p.gridKey === gridKey && p.sceneKey === (sceneKey || '')))
    return Promise.resolve()
  }
  return del<void>('/admin/system/grid-layouts/preferred', { params: { menuCode, gridKey, sceneKey } })
}

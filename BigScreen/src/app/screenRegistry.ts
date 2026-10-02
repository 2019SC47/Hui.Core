export interface ScreenDefinition {
  path: string
  name: string
  shortName: string
  permission: string
  businessSystem: 'erp' | 'mes'
}

export const screenRegistry: ScreenDefinition[] = [
  { path: '/executive', name: '经营总览', shortName: '经营', permission: 'erp.dashboard.view', businessSystem: 'erp' },
  { path: '/supply-chain', name: '供应链驾驶舱', shortName: '供应链', permission: 'erp.dashboard.supply-chain.view', businessSystem: 'erp' },
  { path: '/production', name: '生产驾驶舱', shortName: '生产', permission: 'mes.dashboard.view', businessSystem: 'mes' }
]

export function canUseScreen(permissionCodes: string[], permission: string) {
  return permissionCodes.includes('*') || permissionCodes.includes(permission)
}

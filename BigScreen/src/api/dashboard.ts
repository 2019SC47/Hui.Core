import { get } from './http'
import type { ExecutiveSnapshot, SupplyChainSnapshot } from '@/types/dashboard'

export const getExecutiveSnapshot = () => get<ExecutiveSnapshot>('/v2/erp/dashboard/executive')
export const getSupplyChainSnapshot = () => get<SupplyChainSnapshot>('/v2/erp/dashboard/supply-chain')

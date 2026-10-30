import axios from 'axios'
import { apiClient, type ApiResponse } from './client'
import { classifyFailure, failureText } from './failure'

export interface PageResult<T> {
  items: T[]
  totalCount: number
  pageIndex: number
  pageSize: number
}

export interface Consignment {
  id: string
  consignmentNo: string
  deliveryId: string
  deliveryNo: string
  deliveryStatus: string
  carrierName?: string | null
  note?: string | null
  revision: number
  trackGuard: number
  status: string
  trackCount: number
  podCount: number
  updatedAt?: string | null
}

export interface ConsignmentDetail extends Consignment {
  tracks: TrackEvent[]
  pods: PodFile[]
}

export interface TrackEvent {
  id: string
  occurredAt: string
  place: string
  eventCode: string
  note?: string | null
  createdByName?: string | null
}

export interface PodFile {
  fileId: string
  fileName: string
  fileSize: number
  sortOrder: number
}

export interface DeliveryOption {
  id: string
  deliveryNo: string
  status: string
}

export class TmsRequestError extends Error {
  readonly kind: 'forbidden' | 'error'

  constructor(kind: 'forbidden' | 'error', message: string) {
    super(message)
    this.kind = kind
  }
}

apiClient.interceptors.request.use((config) => {
  const token = sessionStorage.getItem('aster_access_token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

async function read<T>(path: string, params?: object): Promise<T> {
  try {
    const response = await apiClient.get<ApiResponse<T>>(path, { params })
    return response.data.data
  } catch (error) {
    throw asRequestError(error, '加载失败')
  }
}

async function write<T>(path: string, body: object): Promise<T> {
  try {
    const response = await apiClient.post<ApiResponse<T>>(path, body)
    return response.data.data
  } catch (error) {
    throw asRequestError(error, '保存失败')
  }
}

function asRequestError(error: unknown, fallback: string) {
  if (!axios.isAxiosError(error)) return new TmsRequestError('error', fallback)
  return new TmsRequestError(
    classifyFailure(error.response?.status),
    failureText(error.response?.data, fallback))
}

export const listConsignments = (keyword: string) =>
  read<PageResult<Consignment>>('/v1/admin/tms/consignments', { keyword, pageIndex: 1, pageSize: 20 })

export const getConsignment = (id: string) =>
  read<ConsignmentDetail>(`/v1/admin/tms/consignments/${id}`)

export const listDeliveries = () =>
  read<PageResult<DeliveryOption>>('/v1/admin/erp/deliveries', { pageIndex: 1, pageSize: 20 })

export const saveConsignment = (body: object) =>
  write<{ id: string; revision: number; replayed: boolean }>('/v1/admin/tms/consignments/save', body)

export const appendTrack = (id: string, body: object) =>
  write<{ trackGuard: number }>(`/v1/admin/tms/consignments/${id}/tracks`, body)

export const savePods = (id: string, body: object) =>
  write<{ revision: number }>(`/v1/admin/tms/consignments/${id}/pods`, body)

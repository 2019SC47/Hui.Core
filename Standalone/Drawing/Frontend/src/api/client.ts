import axios from 'axios'

export interface ApiResponse<T> {
  success: boolean
  msg: string
  code: number
  data: T
}

export const apiClient = axios.create({ baseURL: '/api', timeout: 30000 })

import { get, post } from '@/utils/request'
import type { PagedResult, PagedRequest } from '@/types/api'

// ---------------- 印章管理 ----------------

export interface OaSealQuery extends PagedRequest {
  keyword?: string
  enabled?: boolean
}

export interface OaSealRow {
  id: string
  code: string
  name: string
  keeperEmployeeId: string
  keeperName: string
  enabled: boolean
  revision: number
  createdAt: string
  updatedAt?: string | null
}

export interface SaveOaSealInput {
  id?: string | null
  code: string
  name: string
  keeperEmployeeId: string
  enabled: boolean
  expectedRevision: number
}

export interface OaSealRequestQuery extends PagedRequest {
  keyword?: string
  status?: number
  executionStatus?: string
  sealId?: string
}

export interface OaSealRequestRow {
  id: string
  requestNo: string
  sealId: string
  sealCode: string
  sealName: string
  documentTitle: string
  copies: number
  purpose: string
  status: number
  executionStatus: string
  workflowInstanceId?: string | null
  submittedAt?: string | null
  approvedAt?: string | null
  canceledAt?: string | null
  usedAt?: string | null
  usedBy?: string | null
  actualCopies?: number | null
  revision: number
  applicantName: string
}

export interface ExecuteOaSealRequestInput {
  commandId: string
  copies: number
  expectedRevision: number
}

export function getSealsApi(query: OaSealQuery): Promise<PagedResult<OaSealRow>> {
  return get('/admin/oa/seals', query as unknown as Record<string, unknown>)
}
export function saveSealApi(input: SaveOaSealInput): Promise<string> {
  return post('/admin/oa/seals/save', input)
}
export function getSealRequestsApi(query: OaSealRequestQuery): Promise<PagedResult<OaSealRequestRow>> {
  return get('/admin/oa/seal-requests', query as unknown as Record<string, unknown>)
}
export function getSealRequestApi(id: string): Promise<OaSealRequestRow> {
  return get(`/admin/oa/seal-requests/${id}`)
}
export function executeSealRequestApi(id: string, input: ExecuteOaSealRequestInput): Promise<void> {
  return post(`/admin/oa/seal-requests/${id}/execute`, input)
}

// ---------------- 办公用品管理 ----------------

export interface OaSupplyQuery extends PagedRequest {
  keyword?: string
  enabled?: boolean
}

export interface OaSupplyRow {
  id: string
  code: string
  name: string
  unit: string
  balanceQty: number
  enabled: boolean
  revision: number
  createdAt: string
  updatedAt?: string | null
}

export interface SaveOaSupplyInput {
  id?: string | null
  code: string
  name: string
  unit: string
  enabled: boolean
  expectedRevision: number
}

export interface ReceiveOaSupplyInput {
  quantity: number
  commandId: string
  expectedRevision: number
}

export interface OaSupplyRequestQuery extends PagedRequest {
  keyword?: string
  status?: number
  executionStatus?: string
}

export interface OaSupplyRequestItem {
  id: string
  lineNo: number
  supplyId: string
  supplyCode: string
  supplyName: string
  unit: string
  quantity: number
  issuedQuantity: number
}

export interface OaSupplyRequestRow {
  id: string
  requestNo: string
  purpose: string
  status: number
  executionStatus: string
  workflowInstanceId?: string | null
  submittedAt?: string | null
  approvedAt?: string | null
  canceledAt?: string | null
  issuedAt?: string | null
  issuedBy?: string | null
  revision: number
  createdAt: string
  applicantName: string
  items: OaSupplyRequestItem[]
}

export interface IssueOaSupplyRequestItemInput {
  requestItemId: string
  quantity: number
}

export interface IssueOaSupplyRequestInput {
  commandId: string
  expectedRevision: number
  items: IssueOaSupplyRequestItemInput[]
}

export interface OaSupplyFlowQuery extends PagedRequest {
  supplyId?: string
  direction?: string
}

export interface OaSupplyFlowRow {
  id: string
  supplyId: string
  supplyCode: string
  supplyName: string
  requestItemId?: string | null
  direction: string
  quantity: number
  balanceAfter: number
  operatorUserId: string
  occurredAt: string
}

export function getSuppliesApi(query: OaSupplyQuery): Promise<PagedResult<OaSupplyRow>> {
  return get('/admin/oa/supplies', query as unknown as Record<string, unknown>)
}
export function saveSupplyApi(input: SaveOaSupplyInput): Promise<string> {
  return post('/admin/oa/supplies/save', input)
}
export function receiveSupplyApi(id: string, input: ReceiveOaSupplyInput): Promise<void> {
  return post(`/admin/oa/supplies/${id}/receive`, input)
}
export function getSupplyRequestsApi(query: OaSupplyRequestQuery): Promise<PagedResult<OaSupplyRequestRow>> {
  return get('/admin/oa/supply-requests', query as unknown as Record<string, unknown>)
}
export function getSupplyRequestApi(id: string): Promise<OaSupplyRequestRow> {
  return get(`/admin/oa/supply-requests/${id}`)
}
export function issueSupplyRequestApi(id: string, input: IssueOaSupplyRequestInput): Promise<void> {
  return post(`/admin/oa/supply-requests/${id}/issue`, input)
}
export function getSupplyFlowsApi(query: OaSupplyFlowQuery): Promise<PagedResult<OaSupplyFlowRow>> {
  return get('/admin/oa/supply-flows', query as unknown as Record<string, unknown>)
}

// ---------------- 证照管理 ----------------

export interface OaCertificateQuery extends PagedRequest {
  keyword?: string
  enabled?: boolean
}

export interface OaCertificateRow {
  id: string
  code: string
  name: string
  keeperEmployeeId: string
  keeperName: string
  isOnLoan: boolean
  expiresOn?: string | null
  enabled: boolean
  revision: number
  createdAt: string
}

export interface SaveOaCertificateInput {
  id?: string | null
  code: string
  name: string
  keeperEmployeeId: string
  expiresOn?: string | null
  enabled: boolean
  expectedRevision: number
}

export function getCertificatesApi(query: OaCertificateQuery): Promise<PagedResult<OaCertificateRow>> {
  return get('/admin/oa/certificates', query as unknown as Record<string, unknown>)
}
export function saveCertificateApi(input: SaveOaCertificateInput): Promise<string> {
  return post('/admin/oa/certificates/save', input)
}

// ---------------- 资产管理 ----------------

export interface OaAssetQuery extends PagedRequest {
  keyword?: string
  enabled?: boolean
}

export interface OaAssetRow {
  id: string
  assetNo: string
  name: string
  specification?: string | null
  custodianEmployeeId: string
  custodianName: string
  isOnLoan: boolean
  enabled: boolean
  revision: number
  createdAt: string
}

export interface SaveOaAssetInput {
  id?: string | null
  assetNo: string
  name: string
  specification?: string | null
  custodianEmployeeId: string
  enabled: boolean
  expectedRevision: number
}

export function getAssetsApi(query: OaAssetQuery): Promise<PagedResult<OaAssetRow>> {
  return get('/admin/oa/assets', query as unknown as Record<string, unknown>)
}
export function saveAssetApi(input: SaveOaAssetInput): Promise<string> {
  return post('/admin/oa/assets/save', input)
}

// ---------------- 车辆与派车管理 ----------------

export interface OaVehicleQuery extends PagedRequest {
  keyword?: string
  enabled?: boolean
}

export interface OaVehicleRow {
  id: string
  plateNo: string
  name: string
  capacity: number
  enabled: boolean
  revision: number
  createdAt: string
}

export interface SaveOaVehicleInput {
  id?: string | null
  plateNo: string
  name: string
  capacity: number
  enabled: boolean
  expectedRevision: number
}

export interface OaVehicleRequestQuery extends PagedRequest {
  status?: number
  keyword?: string
  from?: string
  to?: string
}

export interface OaVehicleRequestRow {
  id: string
  requestNo: string
  vehicleId?: string | null
  vehiclePlateNo?: string | null
  vehicleName?: string | null
  startAt: string
  endAt: string
  destination: string
  passengerCount: number
  purpose: string
  bookingId?: string | null
  status: number
  workflowInstanceId?: string | null
  submittedAt?: string | null
  approvedAt?: string | null
  canceledAt?: string | null
  revision: number
  applicantName: string
  dispatchId?: string | null
  assignedVehicleId?: string | null
  assignedPlateNo?: string | null
  driverEmployeeId?: string | null
  driverName?: string | null
  dispatchStatus?: string | null
  departedAt?: string | null
  returnedAt?: string | null
  startKm?: number | null
  endKm?: number | null
  dispatchRevision?: number | null
}

export interface DispatchOaVehicleInput {
  commandId: string
  vehicleId: string
  driverEmployeeId: string
  expectedRevision: number
}

export interface DepartOaVehicleInput {
  commandId: string
  startKm: number
  expectedRevision: number
}

export interface ReturnOaVehicleInput {
  commandId: string
  endKm: number
  expectedRevision: number
}

export function getVehiclesApi(query: OaVehicleQuery): Promise<PagedResult<OaVehicleRow>> {
  return get('/admin/oa/vehicles', query as unknown as Record<string, unknown>)
}
export function saveVehicleApi(input: SaveOaVehicleInput): Promise<string> {
  return post('/admin/oa/vehicles/save', input)
}
export function getVehicleRequestsApi(query: OaVehicleRequestQuery): Promise<PagedResult<OaVehicleRequestRow>> {
  return get('/admin/oa/vehicle-requests', query as unknown as Record<string, unknown>)
}
export function dispatchVehicleApi(requestId: string, input: DispatchOaVehicleInput): Promise<void> {
  return post(`/admin/oa/vehicle-requests/${requestId}/dispatch`, input)
}
export function departVehicleApi(dispatchId: string, input: DepartOaVehicleInput): Promise<void> {
  return post(`/admin/oa/vehicle-dispatches/${dispatchId}/depart`, input)
}
export function returnVehicleApi(dispatchId: string, input: ReturnOaVehicleInput): Promise<void> {
  return post(`/admin/oa/vehicle-dispatches/${dispatchId}/return`, input)
}

// ---------------- 访客管理 ----------------

export interface OaVisitorQuery extends PagedRequest {
  keyword?: string
  status?: number
  executionStatus?: string
}

export interface OaVisitorRow {
  id: string
  requestNo: string
  visitorName: string
  contact?: string | null
  hostEmployeeId: string
  hostEmployeeName: string
  startAt: string
  endAt: string
  purpose: string
  status: number
  executionStatus: string
  workflowInstanceId?: string | null
  submittedAt?: string | null
  approvedAt?: string | null
  canceledAt?: string | null
  arrivedAt?: string | null
  leftAt?: string | null
  revision: number
  applicantName: string
}

export interface ConfirmOaVisitorVisitInput {
  commandId: string
  expectedRevision: number
}

export function getVisitorsApi(query: OaVisitorQuery): Promise<PagedResult<OaVisitorRow>> {
  return get('/admin/oa/visitors', query as unknown as Record<string, unknown>)
}
export function arriveVisitorApi(id: string, input: ConfirmOaVisitorVisitInput): Promise<void> {
  return post(`/admin/oa/visitors/${id}/arrive`, input)
}
export function leaveVisitorApi(id: string, input: ConfirmOaVisitorVisitInput): Promise<void> {
  return post(`/admin/oa/visitors/${id}/leave`, input)
}

// ---------------- 公文管理 ----------------

export interface OaOfficialDocumentQuery extends PagedRequest {
  keyword?: string
  direction?: string
  status?: string
  archiveStatus?: string
}

export interface OaOfficialRevision {
  id: string
  documentId: string
  versionNo: number
  content: string
  checksum: string
  createdBy: string
  createdAt: string
}

export interface OaOfficialDocumentRow {
  id: string
  direction: string
  title: string
  documentNo?: string | null
  currentRevisionId?: string | null
  issuedRevisionId?: string | null
  status: string
  archiveStatus: string
  revision: number
  issuedAt?: string | null
  archivedAt?: string | null
  createdAt: string
  currentRevision?: OaOfficialRevision | null
}

export interface CreateOaOfficialDocumentInput {
  direction: string
  title: string
}

export interface CreateOaOfficialRevisionInput {
  expectedRevision: number
  content: string
}

export interface IssueOaOfficialDocumentInput {
  revisionId: string
  documentNo: string
  commandId: string
  expectedRevision: number
}

export interface ArchiveOaOfficialDocumentInput {
  commandId: string
  expectedRevision: number
}

export interface CreateOaCirculationInput {
  revisionId: string
  title?: string | null
  dueAt?: string | null
  recipientUserIds: string[]
}

export function getOfficialDocumentsApi(query: OaOfficialDocumentQuery): Promise<PagedResult<OaOfficialDocumentRow>> {
  return get('/admin/oa/official-documents', query as unknown as Record<string, unknown>)
}
export function getOfficialDocumentApi(id: string): Promise<OaOfficialDocumentRow> {
  return get(`/admin/oa/official-documents/${id}`)
}
export function getOfficialRevisionsApi(id: string): Promise<OaOfficialRevision[]> {
  return get(`/admin/oa/official-documents/${id}/revisions`)
}
export function createOfficialDocumentApi(input: CreateOaOfficialDocumentInput): Promise<string> {
  return post('/admin/oa/official-documents', input)
}
export function createOfficialRevisionApi(id: string, input: CreateOaOfficialRevisionInput): Promise<string> {
  return post(`/admin/oa/official-documents/${id}/revisions`, input)
}
export function issueOfficialDocumentApi(id: string, input: IssueOaOfficialDocumentInput): Promise<void> {
  return post(`/admin/oa/official-documents/${id}/issue`, input)
}
export function archiveOfficialDocumentApi(id: string, input: ArchiveOaOfficialDocumentInput): Promise<void> {
  return post(`/admin/oa/official-documents/${id}/archive`, input)
}
export function createCirculationApi(id: string, input: CreateOaCirculationInput): Promise<string> {
  return post(`/admin/oa/official-documents/${id}/circulations`, input)
}

// ---------------- 会议治理与调度 ----------------

export const OA_MEETING_STATUSES = {
  scheduled: 0,
  canceled: 1,
  completed: 2
} as const

export const OA_MEETING_STATUS_MAP: Record<number, { text: string; tag: 'warning' | 'info' | 'success' }> = {
  [OA_MEETING_STATUSES.scheduled]: { text: '已安排', tag: 'warning' },
  [OA_MEETING_STATUSES.canceled]: { text: '已取消', tag: 'info' },
  [OA_MEETING_STATUSES.completed]: { text: '已完成', tag: 'success' }
}

export interface OaMeetingAdminQuery extends PagedRequest {
  roomId?: string
  organizerUserId?: string
  status?: number
  from?: string
  to?: string
  keyword?: string
}

export interface OaMeetingAdminRow {
  id: string
  title: string
  organizerUserId: string
  organizerName?: string | null
  roomId?: string | null
  roomName?: string | null
  startAt: string
  endAt: string
  status: number
  revision: number
  description?: string | null
  minutes?: string | null
  memberIds: string[]
  memberNames: (string | null)[]
}

export interface CancelOaMeetingAdminInput {
  commandId: string
  expectedRevision: number
  reason: string
}

export interface OaMeetingActionRow {
  operatorUserId: string
  operatorName?: string | null
  reason: string
  occurredAt: string
}

export function getOaMeetingsAdminApi(query: OaMeetingAdminQuery): Promise<PagedResult<OaMeetingAdminRow>> {
  return get('/admin/oa/meetings', query as unknown as Record<string, unknown>)
}

export function getOaMeetingAdminApi(id: string): Promise<OaMeetingAdminRow> {
  return get(`/admin/oa/meetings/${id}`)
}

export function cancelOaMeetingAdminApi(id: string, input: CancelOaMeetingAdminInput): Promise<void> {
  return post(`/admin/oa/meetings/${id}/cancel`, input)
}

export function getOaMeetingActionsAdminApi(id: string): Promise<OaMeetingActionRow[]> {
  return get(`/admin/oa/meetings/${id}/actions`)
}

// ---------------- 公共 ----------------

export const OA_REQUEST_STATUS: Record<number, { text: string; tag: 'info' | 'warning' | 'success' | 'danger' | 'primary' }> = {
  0: { text: '草稿', tag: 'info' },
  1: { text: '待审批', tag: 'warning' },
  2: { text: '已通过', tag: 'success' },
  3: { text: '已驳回', tag: 'danger' },
  4: { text: '已取消', tag: 'info' }
}

export function requestStatusText(status: number): string {
  return OA_REQUEST_STATUS[status]?.text ?? String(status)
}
export function requestStatusTag(status: number): 'info' | 'warning' | 'success' | 'danger' | 'primary' {
  return OA_REQUEST_STATUS[status]?.tag ?? 'info'
}

export function newCommandId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`
}

import type { PageRequest, PageResult } from './api';

export interface OaNoticeQuery extends PageRequest {
  noticeType?: string;
}

export interface OaNoticeDto {
  id: string;
  title: string;
  noticeType: string;
  isTop: boolean;
  publishAt: string | null;
  expireAt: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface OaNoticeDetailDto extends OaNoticeDto {
  content: string;
}

export interface OaScheduleQuery {
  startAt?: string;
  endAt?: string;
}

export interface SaveOaScheduleInput {
  id?: string;
  title: string;
  description?: string | null;
  startAt: string;
  endAt: string;
  isAllDay: boolean;
  scheduleType: string;
  remindAt?: string | null;
}

export interface OaScheduleDto {
  id: string;
  title: string;
  description: string | null;
  startAt: string;
  endAt: string;
  isAllDay: boolean;
  scheduleType: string;
  remindAt: string | null;
}

export interface OaMeetingRoomDto {
  id: string;
  name: string;
  location: string;
  capacity: number;
  equipment: string | null;
  description: string | null;
}

export interface OaMeetingAvailabilityQuery {
  startAt: string;
  endAt: string;
  minCapacity?: number;
}

export interface OaMeetingQuery extends PageRequest {
  startAt?: string;
  endAt?: string;
  status?: number;
}

export interface SaveOaMeetingInput {
  id?: string;
  title: string;
  roomId?: string | null;
  startAt: string;
  endAt: string;
  description?: string | null;
  memberIds?: string[];
}

export interface OaMeetingDto {
  id: string;
  title: string;
  organizerUserId: string;
  roomId: string | null;
  roomName: string | null;
  startAt: string;
  endAt: string;
  status: number; // 0: 待开始, 1: 进行中, 2: 已结束, 3: 已取消
  createdAt: string;
}

export interface OaMeetingDetailDto extends OaMeetingDto {
  description: string | null;
  roomLocation: string | null;
  memberIds: string[];
}

export interface OaDashboardTaskDto {
  id: string;
  instanceId: string;
  title: string;
  category: string;
  priority: string;
  currentStep: string;
  createdAt: string;
}

export interface OaDashboardDto {
  pendingTaskCount: number;
  initiatedCount: number;
  pendingRequestCount: number;
  pendingTasks: OaDashboardTaskDto[];
  todaySchedules: OaScheduleDto[];
  upcomingMeetings: OaMeetingDto[];
  latestNotices: OaNoticeDto[];
}

export interface OaRequestQuery extends PageRequest {
  status?: number;
}

export interface SaveOaLeaveInput {
  id?: string;
  leaveType: string;
  startAt: string;
  endAt: string;
  durationHours: number;
  reason: string;
}

export interface OaLeaveDto {
  id: string;
  requestNo: string;
  leaveType: string;
  startAt: string;
  endAt: string;
  durationHours: number;
  reason: string;
  status: number; // 0: 草稿, 1: 审批中, 2: 已通过, 3: 已驳回, 4: 已撤销
  workflowInstanceId: string | null;
  createdAt: string;
  approvedAt: string | null;
  canceledAt: string | null;
}

export interface SaveOaTripInput {
  id?: string;
  destination: string;
  startAt: string;
  endAt: string;
  reason: string;
  estimatedAmount: number;
}

export interface OaTripDto {
  id: string;
  requestNo: string;
  destination: string;
  startAt: string;
  endAt: string;
  reason: string;
  estimatedAmount: number;
  status: number;
  workflowInstanceId: string | null;
  createdAt: string;
  approvedAt: string | null;
  canceledAt: string | null;
}

export interface SaveOaExpenseItemInput {
  expenseDate: string;
  expenseType: string;
  amount: number;
  description?: string | null;
}

export interface SaveOaExpenseInput {
  id?: string;
  expenseType: string;
  reason: string;
  items: SaveOaExpenseItemInput[];
  fileIds?: string[];
}

export interface OaExpenseItemDto {
  id: string;
  expenseDate: string;
  expenseType: string;
  amount: number;
  description: string | null;
}

export interface OaExpenseDto {
  id: string;
  requestNo: string;
  expenseType: string;
  totalAmount: number;
  reason: string;
  status: number;
  workflowInstanceId: string | null;
  createdAt: string;
  approvedAt: string | null;
  canceledAt: string | null;
  items: OaExpenseItemDto[];
}

export interface SaveOaOvertimeInput {
  id?: string;
  startAt: string;
  endAt: string;
  durationMinutes: number;
  settlementType: string; // TIME_OFF / PAYMENT
  reason: string;
  expectedRevision?: number;
}

export interface SubmitOaOvertimeInput {
  commandId: string;
  expectedRevision: number;
}

export interface OaOvertimeDto {
  id: string;
  requestNo: string;
  startAt: string;
  endAt: string;
  durationMinutes: number;
  settlementType: string; // TIME_OFF / PAYMENT
  reason: string;
  status: number; // 0: 草稿, 1: 审批中, 2: 已通过, 3: 已驳回, 4: 已撤销
  workflowInstanceId: string | null;
  submittedAt: string | null;
  approvedAt: string | null;
  canceledAt: string | null;
  revision: number;
  createdAt: string;
}

export interface OaAssetOptionDto {
  id: string;
  assetNo: string;
  name: string;
  specification: string | null;
}

export interface SaveOaAssetLoanInput {
  id?: string;
  assetId: string;
  purpose: string;
  expectedReturnAt: string;
  expectedRevision?: number;
}

export interface SubmitOaAssetLoanInput {
  commandId: string;
  expectedRevision: number;
}

export interface OaAssetLoanDto {
  id: string;
  requestNo: string;
  assetId: string;
  assetNo: string;
  assetName: string;
  specification: string | null;
  purpose: string;
  expectedReturnAt: string;
  status: number; // 0: 草稿, 1: 审批中, 2: 已通过, 3: 已驳回, 4: 已撤销
  executionStatus: string; // PENDING / BORROWED / RETURNED
  workflowInstanceId: string | null;
  submittedAt: string | null;
  approvedAt: string | null;
  canceledAt: string | null;
  borrowedAt: string | null;
  returnedAt: string | null;
  revision: number;
  createdAt: string;
}

export interface OaVehicleOptionDto {
  id: string;
  plateNo: string;
  name: string;
  capacity: number;
}

export interface SaveOaVehicleRequestInput {
  id?: string;
  vehicleId?: string | null;
  startAt: string;
  endAt: string;
  destination: string;
  passengerCount: number;
  purpose: string;
  expectedRevision?: number;
}

export interface SubmitOaVehicleRequestInput {
  commandId: string;
  expectedRevision: number;
}

export interface OaVehicleRequestDto {
  id: string;
  requestNo: string;
  vehicleId?: string | null;
  vehiclePlateNo?: string | null;
  vehicleName?: string | null;
  startAt: string;
  endAt: string;
  destination: string;
  passengerCount: number;
  purpose: string;
  bookingId?: string | null;
  status: number; // 0: 草稿, 1: 审批中, 2: 已通过, 3: 已驳回, 4: 已撤销
  workflowInstanceId?: string | null;
  submittedAt?: string | null;
  approvedAt?: string | null;
  canceledAt?: string | null;
  revision: number;
  createdAt: string;
}

export interface OaCertificateOptionDto {
  id: string;
  code: string;
  name: string;
  expiresOn?: string | null;
}

export interface SaveOaCertificateLoanInput {
  id?: string;
  certificateId: string;
  expectedReturnAt: string;
  expectedRevision?: number;
}

export interface SubmitOaCertificateLoanInput {
  commandId: string;
  expectedRevision: number;
}

export interface OaCertificateLoanDto {
  id: string;
  requestNo: string;
  certificateId: string;
  certificateCode: string;
  certificateName: string;
  expiresOn?: string | null;
  expectedReturnAt: string;
  status: number; // 0: 草稿, 1: 审批中, 2: 已通过, 3: 已驳回, 4: 已撤销
  executionStatus: string; // PENDING / BORROWED / RETURNED
  workflowInstanceId?: string | null;
  submittedAt?: string | null;
  approvedAt?: string | null;
  canceledAt?: string | null;
  borrowedAt?: string | null;
  returnedAt?: string | null;
  revision: number;
  createdAt: string;
}

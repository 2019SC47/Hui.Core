import http from '@/api/http';

import type { PageResult } from '@/types/api';
import type {
  OaAssetLoanDto,
  OaAssetOptionDto,
  OaCertificateLoanDto,
  OaCertificateOptionDto,
  OaDashboardDto,
  OaExpenseDto,
  OaLeaveDto,
  OaMeetingAvailabilityQuery,
  OaMeetingDetailDto,
  OaMeetingDto,
  OaMeetingQuery,
  OaMeetingRoomDto,
  OaNoticeDetailDto,
  OaNoticeDto,
  OaNoticeQuery,
  OaOvertimeDto,
  OaRequestQuery,
  OaScheduleDto,
  OaScheduleQuery,
  OaTripDto,
  OaVehicleOptionDto,
  OaVehicleRequestDto,
  SaveOaAssetLoanInput,
  SaveOaCertificateLoanInput,
  SaveOaExpenseInput,
  SaveOaLeaveInput,
  SaveOaMeetingInput,
  SaveOaOvertimeInput,
  SaveOaScheduleInput,
  SaveOaTripInput,
  SaveOaVehicleRequestInput,
  SubmitOaAssetLoanInput,
  SubmitOaCertificateLoanInput,
  SubmitOaOvertimeInput,
  SubmitOaVehicleRequestInput,
} from '@/types/oa';

/**
 * 对齐 Core/modules/OA 用户端 Controller（/api/v1/oa）
 * 严格为个人端待办、日程、会议与请假出差报销申请，不调用任何 /admin 接口
 */

// 1. 工作台仪表盘
export async function getOaDashboard(): Promise<OaDashboardDto> {
  return await http.get<OaDashboardDto, OaDashboardDto>('/v1/oa/dashboard');
}

// 2. 站内通知公告
export async function getOaNotices(input: OaNoticeQuery = {}): Promise<PageResult<OaNoticeDto>> {
  return await http.get<PageResult<OaNoticeDto>, PageResult<OaNoticeDto>>('/v1/oa/notices', {
    params: input,
  });
}

export async function getOaNotice(id: string): Promise<OaNoticeDetailDto> {
  return await http.get<OaNoticeDetailDto, OaNoticeDetailDto>(`/v1/oa/notices/${id}`);
}

export async function markOaNoticeRead(id: string): Promise<void> {
  await http.post<void, void>(`/v1/oa/notices/${id}/read`);
}

// 3. 个人日程
export async function getOaSchedules(input: OaScheduleQuery = {}): Promise<OaScheduleDto[]> {
  return await http.get<OaScheduleDto[], OaScheduleDto[]>('/v1/oa/schedules', {
    params: input,
  });
}

export async function saveOaSchedule(input: SaveOaScheduleInput): Promise<string> {
  return await http.post<SaveOaScheduleInput, string>('/v1/oa/schedules/save', input);
}

export async function deleteOaSchedule(id: string): Promise<void> {
  await http.delete<void, void>(`/v1/oa/schedules/${id}`);
}

// 4. 会议与会议室
export async function getOaMeetingRooms(): Promise<OaMeetingRoomDto[]> {
  return await http.get<OaMeetingRoomDto[], OaMeetingRoomDto[]>('/v1/oa/meeting-rooms');
}

export async function getAvailableOaMeetingRooms(
  input: OaMeetingAvailabilityQuery,
): Promise<OaMeetingRoomDto[]> {
  return await http.get<OaMeetingRoomDto[], OaMeetingRoomDto[]>('/v1/oa/meeting-rooms/availability', {
    params: input,
  });
}

export async function getOaMeetings(input: OaMeetingQuery = {}): Promise<PageResult<OaMeetingDto>> {
  return await http.get<PageResult<OaMeetingDto>, PageResult<OaMeetingDto>>('/v1/oa/meetings', {
    params: input,
  });
}

export async function getOaMeeting(id: string): Promise<OaMeetingDetailDto> {
  return await http.get<OaMeetingDetailDto, OaMeetingDetailDto>(`/v1/oa/meetings/${id}`);
}

export async function saveOaMeeting(input: SaveOaMeetingInput): Promise<string> {
  return await http.post<SaveOaMeetingInput, string>('/v1/oa/meetings/save', input);
}

export async function cancelOaMeeting(id: string): Promise<void> {
  await http.post<void, void>(`/v1/oa/meetings/${id}/cancel`);
}

export async function completeOaMeeting(id: string): Promise<void> {
  await http.post<void, void>(`/v1/oa/meetings/${id}/complete`);
}

// 5. 个人审批与申请（请假、出差、报销）
export async function getOaLeaves(input: OaRequestQuery = {}): Promise<PageResult<OaLeaveDto>> {
  return await http.get<PageResult<OaLeaveDto>, PageResult<OaLeaveDto>>('/v1/oa/leaves', {
    params: input,
  });
}

export async function getOaLeave(id: string): Promise<OaLeaveDto> {
  return await http.get<OaLeaveDto, OaLeaveDto>(`/v1/oa/leaves/${id}`);
}

export async function saveOaLeave(input: SaveOaLeaveInput): Promise<string> {
  return await http.post<SaveOaLeaveInput, string>('/v1/oa/leaves/save', input);
}

export async function submitOaLeave(id: string): Promise<string> {
  return await http.post<void, string>(`/v1/oa/leaves/${id}/submit`);
}

export async function cancelOaLeave(id: string): Promise<void> {
  await http.post<void, void>(`/v1/oa/leaves/${id}/cancel`);
}

export async function getOaTrips(input: OaRequestQuery = {}): Promise<PageResult<OaTripDto>> {
  return await http.get<PageResult<OaTripDto>, PageResult<OaTripDto>>('/v1/oa/trips', {
    params: input,
  });
}

export async function getOaTrip(id: string): Promise<OaTripDto> {
  return await http.get<OaTripDto, OaTripDto>(`/v1/oa/trips/${id}`);
}

export async function saveOaTrip(input: SaveOaTripInput): Promise<string> {
  return await http.post<SaveOaTripInput, string>('/v1/oa/trips/save', input);
}

export async function submitOaTrip(id: string): Promise<string> {
  return await http.post<void, string>(`/v1/oa/trips/${id}/submit`);
}

export async function cancelOaTrip(id: string): Promise<void> {
  await http.post<void, void>(`/v1/oa/trips/${id}/cancel`);
}

export async function getOaExpenses(input: OaRequestQuery = {}): Promise<PageResult<OaExpenseDto>> {
  return await http.get<PageResult<OaExpenseDto>, PageResult<OaExpenseDto>>('/v1/oa/expenses', {
    params: input,
  });
}

export async function getOaExpense(id: string): Promise<OaExpenseDto> {
  return await http.get<OaExpenseDto, OaExpenseDto>(`/v1/oa/expenses/${id}`);
}

export async function saveOaExpense(input: SaveOaExpenseInput): Promise<string> {
  return await http.post<SaveOaExpenseInput, string>('/v1/oa/expenses/save', input);
}

export async function submitOaExpense(id: string): Promise<string> {
  return await http.post<void, string>(`/v1/oa/expenses/${id}/submit`);
}

export async function cancelOaExpense(id: string): Promise<void> {
  await http.post<void, void>(`/v1/oa/expenses/${id}/cancel`);
}

// 6. 加班申请 (Overtime)
export async function getOaOvertimes(input: OaRequestQuery = {}): Promise<PageResult<OaOvertimeDto>> {
  return await http.get<PageResult<OaOvertimeDto>, PageResult<OaOvertimeDto>>('/v1/oa/overtimes', {
    params: input,
  });
}

export async function getOaOvertime(id: string): Promise<OaOvertimeDto> {
  return await http.get<OaOvertimeDto, OaOvertimeDto>(`/v1/oa/overtimes/${id}`);
}

export async function saveOaOvertime(input: SaveOaOvertimeInput): Promise<string> {
  return await http.post<SaveOaOvertimeInput, string>('/v1/oa/overtimes/save', input);
}

export async function submitOaOvertime(id: string, input: SubmitOaOvertimeInput): Promise<string> {
  return await http.post<SubmitOaOvertimeInput, string>(`/v1/oa/overtimes/${id}/submit`, input);
}

export async function cancelOaOvertime(id: string): Promise<void> {
  await http.post<void, void>(`/v1/oa/overtimes/${id}/cancel`);
}

// 7. 资产借用与归还 (Asset Loans)
export async function getOaAssetOptions(): Promise<OaAssetOptionDto[]> {
  return await http.get<OaAssetOptionDto[], OaAssetOptionDto[]>('/v1/oa/assets');
}

export async function getOaAssetLoans(input: OaRequestQuery = {}): Promise<PageResult<OaAssetLoanDto>> {
  return await http.get<PageResult<OaAssetLoanDto>, PageResult<OaAssetLoanDto>>('/v1/oa/asset-loans', {
    params: input,
  });
}

export async function getOaAssetLoan(id: string): Promise<OaAssetLoanDto> {
  return await http.get<OaAssetLoanDto, OaAssetLoanDto>(`/v1/oa/asset-loans/${id}`);
}

export async function saveOaAssetLoan(input: SaveOaAssetLoanInput): Promise<string> {
  return await http.post<SaveOaAssetLoanInput, string>('/v1/oa/asset-loans/save', input);
}

export async function submitOaAssetLoan(id: string, input: SubmitOaAssetLoanInput): Promise<string> {
  return await http.post<SubmitOaAssetLoanInput, string>(`/v1/oa/asset-loans/${id}/submit`, input);
}

export async function cancelOaAssetLoan(id: string): Promise<void> {
  await http.post<void, void>(`/v1/oa/asset-loans/${id}/cancel`);
}

// 8. 用车申请与调度 (Vehicle Requests)
export async function getOaVehicles(): Promise<OaVehicleOptionDto[]> {
  return await http.get<OaVehicleOptionDto[], OaVehicleOptionDto[]>('/v1/oa/vehicles');
}

export async function getOaVehicleRequests(input: OaRequestQuery = {}): Promise<PageResult<OaVehicleRequestDto>> {
  return await http.get<PageResult<OaVehicleRequestDto>, PageResult<OaVehicleRequestDto>>('/v1/oa/vehicle-requests', {
    params: input,
  });
}

export async function getOaVehicleRequest(id: string): Promise<OaVehicleRequestDto> {
  return await http.get<OaVehicleRequestDto, OaVehicleRequestDto>(`/v1/oa/vehicle-requests/${id}`);
}

export async function saveOaVehicleRequest(input: SaveOaVehicleRequestInput): Promise<string> {
  return await http.post<SaveOaVehicleRequestInput, string>('/v1/oa/vehicle-requests/save', input);
}

export async function submitOaVehicleRequest(id: string, input: SubmitOaVehicleRequestInput): Promise<string> {
  return await http.post<SubmitOaVehicleRequestInput, string>(`/v1/oa/vehicle-requests/${id}/submit`, input);
}

export async function cancelOaVehicleRequest(id: string): Promise<void> {
  await http.post<void, void>(`/v1/oa/vehicle-requests/${id}/cancel`);
}

// 9. 证照借用与归还 (Certificate Loans)
export async function getOaCertificates(): Promise<OaCertificateOptionDto[]> {
  return await http.get<OaCertificateOptionDto[], OaCertificateOptionDto[]>('/v1/oa/certificates');
}

export async function getOaCertificateLoans(input: OaRequestQuery = {}): Promise<PageResult<OaCertificateLoanDto>> {
  return await http.get<PageResult<OaCertificateLoanDto>, PageResult<OaCertificateLoanDto>>('/v1/oa/certificate-loans', {
    params: input,
  });
}

export async function getOaCertificateLoan(id: string): Promise<OaCertificateLoanDto> {
  return await http.get<OaCertificateLoanDto, OaCertificateLoanDto>(`/v1/oa/certificate-loans/${id}`);
}

export async function saveOaCertificateLoan(input: SaveOaCertificateLoanInput): Promise<string> {
  return await http.post<SaveOaCertificateLoanInput, string>('/v1/oa/certificate-loans/save', input);
}

export async function submitOaCertificateLoan(id: string, input: SubmitOaCertificateLoanInput): Promise<string> {
  return await http.post<SubmitOaCertificateLoanInput, string>(`/v1/oa/certificate-loans/${id}/submit`, input);
}

export async function cancelOaCertificateLoan(id: string): Promise<void> {
  await http.post<void, void>(`/v1/oa/certificate-loans/${id}/cancel`);
}


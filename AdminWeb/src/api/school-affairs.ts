import { get, post, put, del } from '@/utils/request'
import type { PagedResult } from '@/types/api'
import type { SchoolOptionDto } from './school-base'

// ============================================================
// School Admin 学生事务契约（SchoolDormitory / SchoolAid / SchoolAwardDiscipline /
// SchoolAcademicChange / SchoolGraduation AdminController）
// 权限码与 ExtJS 041/044/049 对齐为 school.student.*
// 乐观并发：commandId + expectedRevision（资助/奖惩/异动/培养方案/毕业审查）
// ============================================================

// ---------------- 宿舍（楼/房/床/入住） ----------------

export interface SchoolDormitoryBuildingQuery {
  pageIndex: number
  pageSize: number
  id?: string
  keyword?: string
  enabled?: boolean
  schoolId?: string
  campusId?: string
}

export interface SchoolDormitoryRoomQuery {
  pageIndex: number
  pageSize: number
  id?: string
  keyword?: string
  enabled?: boolean
  schoolId?: string
  buildingId?: string
}

export interface SchoolDormitoryBedQuery {
  pageIndex: number
  pageSize: number
  id?: string
  keyword?: string
  enabled?: boolean
  schoolId?: string
  roomId?: string
  availableOnly?: boolean
}

export interface SchoolDormitoryAssignmentQuery {
  pageIndex: number
  pageSize: number
  schoolId?: string
  studentId?: string
  buildingId?: string
  roomId?: string
  status?: string
}

export interface SchoolDormitoryBuildingDto {
  id: string
  schoolId: string
  campusId: string
  campusName: string
  code: string
  name: string
  genderLimit: string
  enabled: boolean
  createdAt: string
}

export interface SchoolDormitoryRoomDto {
  id: string
  schoolId: string
  buildingId: string
  buildingName: string
  roomNo: string
  name: string
  floor: number
  genderLimit: string
  enabled: boolean
  createdAt: string
}

export interface SchoolDormitoryBedDto {
  id: string
  schoolId: string
  roomId: string
  buildingId: string
  buildingName: string
  roomNo: string
  bedNo: string
  occupied: boolean
  enabled: boolean
  createdAt: string
}

export interface SchoolDormitoryBuildingOptionDto {
  id: string
  schoolId: string
  campusId: string
  code: string
  name: string
}

export interface SchoolDormitoryRoomOptionDto {
  id: string
  schoolId: string
  buildingId: string
  buildingName: string
  roomNo: string
  name: string
}

export interface SchoolDormitoryBedOptionDto {
  id: string
  schoolId: string
  buildingId: string
  roomId: string
  buildingName: string
  roomNo: string
  bedNo: string
}

export interface SchoolDormitoryAssignmentDto {
  id: string
  schoolId: string
  studentId: string
  studentNo: string
  studentName: string
  bedId: string
  buildingName: string
  roomNo: string
  bedNo: string
  checkInDate: string
  checkOutDate?: string | null
  status: string
  remark?: string | null
  checkOutRemark?: string | null
  createdAt: string
  updatedAt?: string | null
}

export interface SaveSchoolDormitoryBuildingInput {
  id?: string | null
  schoolId: string
  campusId: string
  code: string
  name: string
  genderLimit: string
  enabled: boolean
}

export interface SaveSchoolDormitoryRoomInput {
  id?: string | null
  schoolId: string
  buildingId: string
  roomNo: string
  name: string
  floor: number
  genderLimit: string
  enabled: boolean
}

export interface SaveSchoolDormitoryBedInput {
  id?: string | null
  schoolId: string
  roomId: string
  bedNo: string
  enabled: boolean
}

export interface AssignSchoolDormitoryInput {
  schoolId: string
  studentId: string
  bedId: string
  checkInDate: string
  remark?: string | null
}

export interface TransferSchoolDormitoryInput {
  assignmentId: string
  newBedId: string
  transferDate: string
  remark?: string | null
}

export interface CheckoutSchoolDormitoryInput {
  assignmentId: string
  checkOutDate: string
  remark?: string | null
}

export function getDormBuildingsApi(query: SchoolDormitoryBuildingQuery): Promise<PagedResult<SchoolDormitoryBuildingDto>> {
  return get('/admin/school/student/dormitory/buildings', query as unknown as Record<string, unknown>)
}
export function getDormBuildingOptionsApi(query: SchoolDormitoryBuildingQuery): Promise<PagedResult<SchoolDormitoryBuildingOptionDto>> {
  return get('/admin/school/student/dormitory/buildings/options', query as unknown as Record<string, unknown>)
}
export function saveDormBuildingApi(input: SaveSchoolDormitoryBuildingInput): Promise<string> {
  return post('/admin/school/student/dormitory/buildings/save', input)
}
export function deleteDormBuildingApi(id: string): Promise<void> {
  return del(`/admin/school/student/dormitory/buildings/${id}`)
}

export function getDormRoomsApi(query: SchoolDormitoryRoomQuery): Promise<PagedResult<SchoolDormitoryRoomDto>> {
  return get('/admin/school/student/dormitory/rooms', query as unknown as Record<string, unknown>)
}
export function getDormRoomOptionsApi(query: SchoolDormitoryRoomQuery): Promise<PagedResult<SchoolDormitoryRoomOptionDto>> {
  return get('/admin/school/student/dormitory/rooms/options', query as unknown as Record<string, unknown>)
}
export function saveDormRoomApi(input: SaveSchoolDormitoryRoomInput): Promise<string> {
  return post('/admin/school/student/dormitory/rooms/save', input)
}
export function deleteDormRoomApi(id: string): Promise<void> {
  return del(`/admin/school/student/dormitory/rooms/${id}`)
}

export function getDormBedsApi(query: SchoolDormitoryBedQuery): Promise<PagedResult<SchoolDormitoryBedDto>> {
  return get('/admin/school/student/dormitory/beds', query as unknown as Record<string, unknown>)
}
export function getDormBedOptionsApi(query: SchoolDormitoryBedQuery): Promise<PagedResult<SchoolDormitoryBedOptionDto>> {
  return get('/admin/school/student/dormitory/beds/options', query as unknown as Record<string, unknown>)
}
export function saveDormBedApi(input: SaveSchoolDormitoryBedInput): Promise<string> {
  return post('/admin/school/student/dormitory/beds/save', input)
}
export function deleteDormBedApi(id: string): Promise<void> {
  return del(`/admin/school/student/dormitory/beds/${id}`)
}

export function getDormAssignmentsApi(query: SchoolDormitoryAssignmentQuery): Promise<PagedResult<SchoolDormitoryAssignmentDto>> {
  return get('/admin/school/student/dormitory/assignments', query as unknown as Record<string, unknown>)
}
/** Core 校验：学生无在住、床位空闲、性别与楼/房限制匹配 */
export function assignDormApi(input: AssignSchoolDormitoryInput): Promise<string> {
  return post('/admin/school/student/dormitory/assignments/assign', input)
}
/** 调宿 = 关闭当前记录（TRANSFERRED）+ 开新记录，Core 事务内完成 */
export function transferDormApi(input: TransferSchoolDormitoryInput): Promise<string> {
  return post('/admin/school/student/dormitory/assignments/transfer', input)
}
export function checkoutDormApi(input: CheckoutSchoolDormitoryInput): Promise<void> {
  return post('/admin/school/student/dormitory/assignments/checkout', input)
}

// ---------------- 资助（项目 / 申请） ----------------

export interface SchoolAidProgramQuery {
  pageIndex: number
  pageSize: number
  schoolId: string
  termId?: string
  status?: string
}

export interface SchoolAidApplicationQuery {
  pageIndex: number
  pageSize: number
  schoolId: string
  programId?: string
  studentId?: string
  status?: string
}

/** 资助项目候选：Core 默认含全部状态，传 id 也不会绕过学校/学期/状态筛选 */
export interface SchoolAidProgramOptionsQuery {
  pageIndex: number
  pageSize: number
  schoolId: string
  termId?: string
  id?: string
  keyword?: string
  status?: string
}

export interface SchoolAidProgramDto {
  id: string
  schoolId: string
  termId: string
  termName: string
  code: string
  name: string
  description: string
  quota: number
  awardedCount: number
  totalBudget: number
  awardedAmount: number
  amountPerPerson: number
  startsAt: string
  endsAt: string
  status: string
  revision: number
}

export interface SchoolAidApplicationDto {
  id: string
  programId: string
  schoolId: string
  studentId: string
  studentNo: string
  studentName: string
  programName: string
  reason: string
  status: string
  revision: number
  awardedAmount: number
  createdAt: string
  reviewedAt?: string | null
}

export interface SchoolAidActionDto {
  actionType: string
  commandId: string
  expectedRevision: number
  revision: number
  status: string
  awardedAmount: number
  reason?: string | null
  operatorId: string
  createdAt: string
}

export interface SaveSchoolAidProgramInput {
  id?: string | null
  schoolId: string
  termId: string
  expectedRevision: number
  code: string
  name: string
  description: string
  quota: number
  totalBudget: number
  amountPerPerson: number
  startsAt: string
  endsAt: string
}

/** Core 幂等命令：发布→OPEN（截止后拒绝）、关闭→CLOSED（须先处理完待审申请） */
export interface SchoolAidCommandInput {
  schoolId: string
  commandId: string
  expectedRevision: number
  reason?: string | null
}

export interface ReviewSchoolAidInput {
  schoolId: string
  commandId: string
  expectedRevision: number
  decision: 'APPROVE' | 'REJECT'
  reason?: string | null
}

export function getAidProgramsApi(query: SchoolAidProgramQuery): Promise<PagedResult<SchoolAidProgramDto>> {
  return get('/admin/school/aid/programs', query as unknown as Record<string, unknown>)
}

/** Core 20261005 新增候选端点：schoolId 必填，默认含全部项目状态便于筛历史申请 */
export function getAidProgramOptionsApi(
  query: SchoolAidProgramOptionsQuery,
): Promise<PagedResult<SchoolOptionDto>> {
  return get('/admin/school/aid/programs/options', query as unknown as Record<string, unknown>)
}
export function createAidProgramApi(input: SaveSchoolAidProgramInput): Promise<string> {
  return post('/admin/school/aid/programs', input)
}
export function updateAidProgramApi(id: string, input: SaveSchoolAidProgramInput): Promise<string> {
  return put(`/admin/school/aid/programs/${id}`, input)
}
export function publishAidProgramApi(id: string, input: SchoolAidCommandInput): Promise<unknown> {
  return post(`/admin/school/aid/programs/${id}/publish`, input)
}
export function closeAidProgramApi(id: string, input: SchoolAidCommandInput): Promise<unknown> {
  return post(`/admin/school/aid/programs/${id}/close`, input)
}
export function getAidProgramActionsApi(id: string, schoolId: string): Promise<SchoolAidActionDto[]> {
  return get(`/admin/school/aid/programs/${id}/actions`, { schoolId })
}
export function getAidApplicationsApi(query: SchoolAidApplicationQuery): Promise<PagedResult<SchoolAidApplicationDto>> {
  return get('/admin/school/aid/applications', query as unknown as Record<string, unknown>)
}
export function reviewAidApplicationApi(id: string, input: ReviewSchoolAidInput): Promise<unknown> {
  return post(`/admin/school/aid/applications/${id}/review`, input)
}
export function getAidApplicationActionsApi(id: string, schoolId: string): Promise<SchoolAidActionDto[]> {
  return get(`/admin/school/aid/applications/${id}/actions`, { schoolId })
}

// ---------------- 奖惩 ----------------

export interface SchoolAwardDisciplineQuery {
  pageIndex: number
  pageSize: number
  schoolId: string
  studentId?: string
  recordType?: string
  status?: string
  keyword?: string
}

export interface SchoolAwardDisciplineDto {
  id: string
  schoolId: string
  studentId: string
  studentNo: string
  studentName: string
  recordType: string
  code: string
  title: string
  reason: string
  effectiveDate: string
  status: string
  revision: number
  createdBy: string
  createdAt: string
  publishedAt?: string | null
  revokedAt?: string | null
}

export interface SchoolAwardDisciplineActionDto {
  id: string
  actionType: string
  commandId?: string | null
  expectedRevision: number
  revision: number
  status: string
  reason?: string | null
  snapshot: string
  operatorId: string
  createdAt: string
}

export interface CreateSchoolAwardDisciplineInput {
  schoolId: string
  studentId: string
  recordType: string
  code: string
  title: string
  reason: string
  effectiveDate: string
}

export interface UpdateSchoolAwardDisciplineInput {
  schoolId: string
  expectedRevision: number
  code: string
  title: string
  reason: string
  effectiveDate: string
}

/** 撤销/取消必须填原因（Core 强校验） */
export interface SchoolAwardDisciplineCommandInput {
  schoolId: string
  commandId: string
  expectedRevision: number
  reason?: string | null
}

export function getAwardDisciplinesApi(query: SchoolAwardDisciplineQuery): Promise<PagedResult<SchoolAwardDisciplineDto>> {
  return get('/admin/school/student/award-disciplines', query as unknown as Record<string, unknown>)
}
export function createAwardDisciplineApi(input: CreateSchoolAwardDisciplineInput): Promise<string> {
  return post('/admin/school/student/award-disciplines', input)
}
export function updateAwardDisciplineApi(id: string, input: UpdateSchoolAwardDisciplineInput): Promise<void> {
  return put(`/admin/school/student/award-disciplines/${id}`, input)
}
export function publishAwardDisciplineApi(id: string, input: SchoolAwardDisciplineCommandInput): Promise<unknown> {
  return post(`/admin/school/student/award-disciplines/${id}/publish`, input)
}
export function revokeAwardDisciplineApi(id: string, input: SchoolAwardDisciplineCommandInput): Promise<unknown> {
  return post(`/admin/school/student/award-disciplines/${id}/revoke`, input)
}
export function cancelAwardDisciplineApi(id: string, input: SchoolAwardDisciplineCommandInput): Promise<unknown> {
  return post(`/admin/school/student/award-disciplines/${id}/cancel`, input)
}
export function getAwardDisciplineActionsApi(id: string, schoolId: string, pageIndex = 1, pageSize = 50): Promise<PagedResult<SchoolAwardDisciplineActionDto>> {
  return get(`/admin/school/student/award-disciplines/${id}/actions`, { schoolId, pageIndex, pageSize } as unknown as Record<string, unknown>)
}

// ---------------- 学籍异动 ----------------

export interface SchoolAcademicChangeQuery {
  pageIndex: number
  pageSize: number
  schoolId: string
  studentId?: string
  status?: string
}

export interface SchoolAcademicChangeDto {
  id: string
  schoolId: string
  studentId: string
  studentNo?: string | null
  studentName?: string | null
  changeType: string
  oldStatus: string
  newStatus: string
  oldClassId: string
  oldClassName?: string | null
  newClassId?: string | null
  newClassName?: string | null
  reason: string
  status: string
  revision: number
  createdBy: string
  createdAt: string
  reviewedBy?: string | null
  reviewedAt?: string | null
  reviewComment?: string | null
}

export interface CreateSchoolAcademicChangeInput {
  schoolId: string
  studentId: string
  changeType: string
  newClassId?: string | null
  reason: string
}

export interface ReviewSchoolAcademicChangeInput {
  schoolId: string
  commandId: string
  expectedRevision: number
  decision: 'APPROVE' | 'REJECT'
  comment?: string | null
}

export interface CancelSchoolAcademicChangeInput {
  schoolId: string
  expectedRevision: number
}

export function getAcademicChangesApi(query: SchoolAcademicChangeQuery): Promise<PagedResult<SchoolAcademicChangeDto>> {
  return get('/admin/school/student/academic-changes', query as unknown as Record<string, unknown>)
}
/** 仅 SUSPEND（须在读）/ RESUME（须休学）/ TRANSFER（在读，须指定不同的目标行政班） */
export function createAcademicChangeApi(input: CreateSchoolAcademicChangeInput): Promise<string> {
  return post('/admin/school/student/academic-changes', input)
}
/** 驳回必须填 comment；同一学生同时只允许一条 PENDING */
export function reviewAcademicChangeApi(id: string, input: ReviewSchoolAcademicChangeInput): Promise<void> {
  return post(`/admin/school/student/academic-changes/${id}/review`, input)
}
export function cancelAcademicChangeApi(id: string, input: CancelSchoolAcademicChangeInput): Promise<void> {
  return post(`/admin/school/student/academic-changes/${id}/cancel`, input)
}

// ---------------- 培养方案 / 毕业审查 ----------------

export interface SchoolTrainingPlanQuery {
  pageIndex: number
  pageSize: number
  id?: string
  schoolId: string
  majorId?: string
  gradeId?: string
  status?: string
  keyword?: string
}

export interface SchoolTrainingPlanOptionDto {
  id: string
  schoolId: string
  majorId: string
  majorCode: string
  majorName: string
  gradeId: string
  gradeCode: string
  gradeName: string
  versionNo: number
}

export interface SchoolTrainingPlanItemDto {
  id: string
  lineNo: number
  courseId: string
  courseCode: string
  courseName: string
  courseCredits: number
  required: boolean
  minCredits: number
}

export interface SchoolTrainingPlanDto {
  id: string
  schoolId: string
  majorId: string
  majorName: string
  gradeId: string
  gradeName: string
  versionNo: number
  requiredCredits: number
  passScore: number
  status: string
  revision: number
  publishedAt?: string | null
  createdAt: string
  items: SchoolTrainingPlanItemDto[]
}

export interface SaveSchoolTrainingPlanItemInput {
  courseId: string
  required: boolean
  minCredits: number
}

export interface SaveSchoolTrainingPlanInput {
  id?: string | null
  schoolId: string
  majorId: string
  gradeId: string
  versionNo: number
  requiredCredits: number
  passScore: number
  expectedRevision: number
  items: SaveSchoolTrainingPlanItemInput[]
}

export interface PublishSchoolTrainingPlanInput {
  schoolId: string
  commandId: string
  expectedRevision: number
}

export interface SchoolGraduationCheckQuery {
  pageIndex: number
  pageSize: number
  schoolId: string
  studentId?: string
  trainingPlanId?: string
  result?: string
}

export interface SchoolGraduationIssueDto {
  code: string
  message: string
  courseId?: string | null
}

export interface SchoolGraduationCheckDto {
  id: string
  schoolId: string
  studentId: string
  studentNo: string
  studentName: string
  trainingPlanId: string
  trainingPlanLabel: string
  trainingPlanVersion: number
  ruleVersion: string
  result: string
  issues: SchoolGraduationIssueDto[]
  checkedAt: string
}

export interface RunSchoolGraduationCheckInput {
  schoolId: string
  trainingPlanId: string
  commandId: string
  studentIds: string[]
}

export function getTrainingPlansApi(query: SchoolTrainingPlanQuery): Promise<PagedResult<SchoolTrainingPlanDto>> {
  return get('/admin/school/training-plans', query as unknown as Record<string, unknown>)
}
export function getTrainingPlanOptionsApi(query: SchoolTrainingPlanQuery): Promise<PagedResult<SchoolTrainingPlanOptionDto>> {
  return get('/admin/school/training-plans/options', query as unknown as Record<string, unknown>)
}
export function saveTrainingPlanApi(input: SaveSchoolTrainingPlanInput): Promise<string> {
  return post('/admin/school/training-plans/save', input)
}
/** 仅 DRAFT 可发布；发布后不可修改，审查只认已发布版本 */
export function publishTrainingPlanApi(id: string, input: PublishSchoolTrainingPlanInput): Promise<void> {
  return post(`/admin/school/training-plans/${id}/publish`, input)
}
export function getGraduationChecksApi(query: SchoolGraduationCheckQuery): Promise<PagedResult<SchoolGraduationCheckDto>> {
  return get('/admin/school/graduation-checks', query as unknown as Record<string, unknown>)
}
/** 基于已发布培养方案 + 已发布成绩生成快照，单次 ≤500 学生 */
export function runGraduationChecksApi(input: RunSchoolGraduationCheckInput): Promise<SchoolGraduationCheckDto[]> {
  return post('/admin/school/graduation-checks', input)
}

// ---------------- Dashboard（SchoolDashboardAdminController） ----------------

export interface SchoolAdminDashboardDto {
  schoolId: string
  schoolName: string
  currentTermId?: string | null
  currentTermName?: string | null
  departmentCount: number
  teacherCount: number
  studentCount: number
  courseCount: number
  activeTeachingClassCount: number
  todaySessionCount: number
  pendingLeaveCount: number
  upcomingExamCount: number
  dormitoryBedCount: number
  occupiedDormitoryBedCount: number
  dormitoryOccupancyRate: number
  draftGradeCount: number
  submittedGradeCount: number
  publishedGradeCount: number
}

export interface SchoolDepartmentStatsDto {
  departmentId: string
  departmentCode: string
  departmentName: string
  majorCount: number
  teacherCount: number
  studentCount: number
  courseCount: number
  teachingClassCount: number
}

export interface SchoolMajorStatsDto {
  majorId: string
  departmentId: string
  departmentName: string
  majorCode: string
  majorName: string
  studentCount: number
  classCount: number
  publishedGradeCount: number
  averagePublishedScore?: number | null
}

export interface SchoolTermOperationDto {
  schoolId: string
  termId: string
  termName: string
  startDate: string
  endDate: string
  offeringCount: number
  teachingClassCount: number
  enrolledStudentCount: number
  scheduleCount: number
  sessionCount: number
  completedSessionCount: number
  cancelledSessionCount: number
  attendanceRecordCount: number
  examCount: number
  draftGradeCount: number
  submittedGradeCount: number
  publishedGradeCount: number
  pendingLeaveCount: number
}

export interface SchoolStudentWarningQuery {
  schoolId: string
  termId?: string | null
  absenceThreshold: number
  failedCourseThreshold: number
}

export interface SchoolStudentWarningDto {
  studentId: string
  studentNo: string
  studentName: string
  departmentName: string
  majorName: string
  className: string
  absenceCount: number
  failedCourseCount: number
  reasons: string[]
}

export function getSchoolDashboardApi(schoolId: string): Promise<SchoolAdminDashboardDto> {
  return get('/admin/school/dashboard', { schoolId })
}

export function getDashboardDepartmentStatsApi(schoolId: string, termId?: string | null): Promise<SchoolDepartmentStatsDto[]> {
  return get('/admin/school/dashboard/departments', { schoolId, termId: termId || undefined })
}

export function getDashboardMajorStatsApi(schoolId: string, termId?: string | null): Promise<SchoolMajorStatsDto[]> {
  return get('/admin/school/dashboard/majors', { schoolId, termId: termId || undefined })
}

export function getDashboardTermOperationApi(schoolId: string, termId?: string | null): Promise<SchoolTermOperationDto> {
  return get('/admin/school/dashboard/term-operation', { schoolId, termId: termId || undefined })
}

export function getDashboardStudentWarningsApi(query: SchoolStudentWarningQuery): Promise<SchoolStudentWarningDto[]> {
  return get('/admin/school/dashboard/student-warnings', query as unknown as Record<string, unknown>)
}

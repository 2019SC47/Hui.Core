import { get, post, del } from '@/utils/request'
import type { PagedResult } from '@/types/api'

// ============================================================
// School Admin 教学运行操作契约（SchoolTeachingOperationAdminController + Service）
// 课次 / 考勤 / 请假 / 考试 / 成绩；权限码统一复用 school.teaching.* / school.student.leave，成绩发布与更正使用 school.grade.*
// 状态与枚举口径：Core 服务层 Normalize 为大写后校验
// ============================================================

// ---------------- 课次 ----------------

export interface SchoolClassSessionQuery {
  pageIndex: number
  pageSize: number
  id?: string
  keyword?: string
  schoolId?: string
  termId?: string
  teachingClassId?: string
  date?: string
  status?: string
}

export interface SchoolClassSessionDto {
  id: string
  schoolId: string
  termId: string
  teachingClassId: string
  teachingClassCode: string
  teachingClassName: string
  scheduleId?: string | null
  sessionDate: string
  teacherId: string
  teacherNo: string
  teacherName: string
  classroomId: string
  classroomCode: string
  classroomName: string
  startSection: number
  endSection: number
  status: string
  sourceType: string
  topic?: string | null
}

export interface SchoolClassSessionOptionDto {
  id: string
  schoolId: string
  termId: string
  teachingClassId: string
  sessionDate: string
  startSection: number
  endSection: number
  topic?: string | null
}

export interface SaveSchoolClassSessionInput {
  id?: string | null
  schoolId: string
  termId: string
  teachingClassId: string
  scheduleId?: string | null
  sessionDate: string
  teacherId: string
  classroomId: string
  startSection: number
  endSection: number
  status: string
  sourceType: string
  topic?: string | null
}
export interface GenerateSchoolClassSessionsInput {
  schoolId: string
  termId: string
  teachingClassId?: string | null
}

export function getSessionsApi(query: SchoolClassSessionQuery): Promise<PagedResult<SchoolClassSessionDto>> {
  return get('/admin/school/teaching-operation/sessions', query as unknown as Record<string, unknown>)
}
export function getSessionOptionsApi(query: SchoolClassSessionQuery): Promise<PagedResult<SchoolClassSessionOptionDto>> {
  return get('/admin/school/teaching-operation/sessions/options', query as unknown as Record<string, unknown>)
}

export function saveSessionApi(input: SaveSchoolClassSessionInput): Promise<string> {
  return post('/admin/school/teaching-operation/sessions/save', input)
}

/** 按课表批量生成课次，幂等（已生成的周次/节次组合会跳过），返回新增数量 */
export function generateSessionsApi(input: GenerateSchoolClassSessionsInput): Promise<number> {
  return post('/admin/school/teaching-operation/sessions/generate', input)
}

/** 已有考勤记录的课次会被 Core 拒绝删除，应改为取消状态 */
export function deleteSessionApi(id: string): Promise<void> {
  return del(`/admin/school/teaching-operation/sessions/${id}`)
}

// ---------------- 考勤 ----------------

export interface SchoolAttendanceQuery {
  pageIndex: number
  pageSize: number
  sessionId?: string
  studentId?: string
  status?: string
}

export interface SchoolAttendanceDto {
  id: string
  schoolId: string
  sessionId: string
  termId: string
  teachingClassId: string
  teachingClassCode: string
  teachingClassName: string
  sessionDate: string
  startSection: number
  endSection: number
  studentId: string
  studentNo: string
  studentName: string
  status: string
  remark?: string | null
  recordedByTeacherId?: string | null
  recordedByTeacherName?: string | null
  recordedAt: string
}

/** 状态仅允许 NORMAL / LATE / EARLY / ABSENT / LEAVE；按课次+学生 upsert */
export interface SaveSchoolAttendanceInput {
  sessionId: string
  studentId: string
  status: string
  remark?: string | null
  recordedByTeacherId?: string | null
}

export function getAttendanceApi(query: SchoolAttendanceQuery): Promise<PagedResult<SchoolAttendanceDto>> {
  return get('/admin/school/teaching-operation/attendance', query as unknown as Record<string, unknown>)
}

export function saveAttendanceApi(input: SaveSchoolAttendanceInput): Promise<void> {
  return post('/admin/school/teaching-operation/attendance/save', input)
}

export interface SchoolAttendanceChangeQuery {
  pageIndex: number
  pageSize: number
  sessionId: string
  studentId?: string
}

export interface SchoolAttendanceChangeLogDto {
  id: string
  sessionId: string
  studentId: string
  studentNo: string
  studentName: string
  action: string
  oldStatus: string
  newStatus: string
  oldRemark?: string | null
  newRemark?: string | null
  reason: string
  changedByTeacherId: string
  changedByTeacherName: string
  changedAt: string
}

export interface CorrectSchoolAttendanceInput {
  sessionId: string
  studentId: string
  status: string
  remark?: string | null
  changedByTeacherId: string
  reason: string
}

export interface RevokeSchoolAttendanceInput {
  sessionId: string
  studentId: string
  changedByTeacherId: string
  reason: string
}

export function getAttendanceChangesApi(query: SchoolAttendanceChangeQuery): Promise<PagedResult<SchoolAttendanceChangeLogDto>> {
  return get('/admin/school/teaching-operation/attendance/changes', query as unknown as Record<string, unknown>)
}

/** 已有考勤改状态必须走更正，服务端会留下变更前的状态和原因。 */
export function correctAttendanceApi(input: CorrectSchoolAttendanceInput): Promise<void> {
  return post('/admin/school/teaching-operation/attendance/correct', input)
}

/** 撤销会删除当前考勤行，变更流水保留。 */
export function revokeAttendanceApi(input: RevokeSchoolAttendanceInput): Promise<void> {
  return post('/admin/school/teaching-operation/attendance/revoke', input)
}

// ---------------- 请假 ----------------

export interface SchoolLeaveQuery {
  pageIndex: number
  pageSize: number
  schoolId?: string
  studentId?: string
  status?: string
}

export interface SchoolLeaveDto {
  id: string
  schoolId: string
  studentId: string
  studentNo?: string | null
  studentName?: string | null
  leaveType: string
  startDate: string
  endDate: string
  reason: string
  status: string
  appliedAt: string
  reviewedAt?: string | null
}

export interface SaveSchoolLeaveInput {
  schoolId: string
  studentId: string
  leaveType: string
  startDate: string
  endDate: string
  reason: string
}

/** 审批人必须是该校教师；批准后 Core 自动把区间内课次考勤同步为 LEAVE */
export interface ReviewSchoolLeaveInput {
  reviewerTeacherId: string
  approved: boolean
  comment?: string | null
}

export function getLeavesApi(query: SchoolLeaveQuery): Promise<PagedResult<SchoolLeaveDto>> {
  return get('/admin/school/teaching-operation/leaves', query as unknown as Record<string, unknown>)
}

export function createLeaveApi(input: SaveSchoolLeaveInput): Promise<string> {
  return post('/admin/school/teaching-operation/leaves', input)
}

export function reviewLeaveApi(id: string, input: ReviewSchoolLeaveInput): Promise<void> {
  return post(`/admin/school/teaching-operation/leaves/${id}/review`, input)
}

/** 仅 PENDING 可作废；作废后不可再审批 */
export function cancelLeaveApi(id: string): Promise<void> {
  return post(`/admin/school/teaching-operation/leaves/${id}/cancel`, {})
}

export interface SchoolLeaveApprovalDto {
  id: string
  leaveRequestId: string
  stepNo: number
  reviewerTeacherId: string
  reviewerTeacherName: string
  decision: string
  comment?: string | null
  actedAt: string
}

export function getLeaveApprovalsApi(id: string, pageIndex: number, pageSize: number): Promise<PagedResult<SchoolLeaveApprovalDto>> {
  return get(`/admin/school/teaching-operation/leaves/${id}/approvals`, { pageIndex, pageSize } as unknown as Record<string, unknown>)
}

// ---------------- 考试 ----------------
export interface SchoolExamQuery {
  pageIndex: number
  pageSize: number
  schoolId?: string
  termId?: string
  teachingClassId?: string
  examType?: string
  status?: string
}

export interface SchoolExamDto {
  id: string
  schoolId: string
  termId: string
  teachingClassId: string
  teachingClassCode: string
  teachingClassName: string
  name: string
  examType: string
  startTime: string
  endTime: string
  classroomId?: string | null
  classroomCode?: string | null
  classroomName?: string | null
  invigilatorTeacherId?: string | null
  invigilatorTeacherNo?: string | null
  invigilatorTeacherName?: string | null
  maxScore: number
  status: string
}

export interface SaveSchoolExamInput {
  id?: string | null
  schoolId: string
  termId: string
  teachingClassId: string
  name: string
  examType: string
  startTime: string
  endTime: string
  classroomId?: string | null
  invigilatorTeacherId?: string | null
  maxScore: number
  status: string
}

/** 单个成绩不能超过考试满分；学生须在该考试对应教学班且 ACTIVE */
export interface SaveSchoolExamScoreInput {
  examId: string
  studentId: string
  score: number
  remark?: string | null
}

export function getExamsApi(query: SchoolExamQuery): Promise<PagedResult<SchoolExamDto>> {
  return get('/admin/school/teaching-operation/exams', query as unknown as Record<string, unknown>)
}

export function saveExamApi(input: SaveSchoolExamInput): Promise<string> {
  return post('/admin/school/teaching-operation/exams/save', input)
}

export function saveExamScoreApi(input: SaveSchoolExamScoreInput): Promise<void> {
  return post('/admin/school/teaching-operation/exams/score', input)
}

export interface SchoolExamScoreDto {
  studentId: string
  studentNo: string
  studentName: string
  score?: number | null
  remark?: string | null
}

export function getExamScoresApi(examId: string): Promise<SchoolExamScoreDto[]> {
  return get(`/admin/school/teaching-operation/exams/${examId}/scores`)
}

// ---------------- 成绩 ----------------

export interface SchoolCourseGradeQuery {
  pageIndex: number
  pageSize: number
  schoolId?: string
  termId?: string
  teachingClassId?: string
  studentId?: string
  status?: string
}

export interface SchoolCourseGradeDto {
  id: string
  schoolId: string
  termId: string
  teachingClassId: string
  teachingClassName?: string | null
  studentId: string
  studentNo?: string | null
  studentName?: string | null
  usualScore: number
  midtermScore: number
  finalScore: number
  totalScore: number
  gradePoint?: number | null
  status: string
  submittedAt?: string | null
  publishedAt?: string | null
}

/** 三项权重合计必须为 100；成绩已提交/发布后不能再改构成 */
export interface SaveSchoolGradeSchemeInput {
  schoolId: string
  teachingClassId: string
  usualWeight: number
  midtermWeight: number
  finalWeight: number
}

export interface SaveSchoolCourseGradeInput {
  teachingClassId: string
  studentId: string
  usualScore: number
  midtermScore: number
  finalScore: number
  gradePoint?: number | null
}

/** 更正仅针对已发布成绩，必填操作教师与原因，Core 落 SchoolGradeChangeLog */
export interface CorrectSchoolCourseGradeInput extends SaveSchoolCourseGradeInput {
  changedByTeacherId: string
  reason: string
}

export function saveGradeSchemeApi(input: SaveSchoolGradeSchemeInput): Promise<void> {
  return post('/admin/school/teaching-operation/grades/scheme', input)
}

export function getGradesApi(query: SchoolCourseGradeQuery): Promise<PagedResult<SchoolCourseGradeDto>> {
  return get('/admin/school/teaching-operation/grades', query as unknown as Record<string, unknown>)
}

export function saveGradeApi(input: SaveSchoolCourseGradeInput): Promise<void> {
  return post('/admin/school/teaching-operation/grades/save', input)
}

/** 提交要求教学班全部在读学生都有成绩（Core 数量比对） */
export function submitGradesApi(teachingClassId: string): Promise<void> {
  return post(`/admin/school/teaching-operation/grades/${teachingClassId}/submit`, {})
}

export function publishGradesApi(teachingClassId: string): Promise<void> {
  return post(`/admin/school/teaching-operation/grades/${teachingClassId}/publish`, {})
}

export function correctGradeApi(input: CorrectSchoolCourseGradeInput): Promise<void> {
  return post('/admin/school/teaching-operation/grades/correct', input)
}

/** 未配置构成时返回默认 30/20/50 且 isDefault=true */
export interface SchoolGradeSchemeDto {
  schoolId: string
  teachingClassId: string
  usualWeight: number
  midtermWeight: number
  finalWeight: number
  isDefault: boolean
  updatedAt?: string | null
}

export function getGradeSchemeApi(teachingClassId: string): Promise<SchoolGradeSchemeDto> {
  return get('/admin/school/teaching-operation/grades/scheme', { teachingClassId } as unknown as Record<string, unknown>)
}

export interface SchoolGradeChangeLogDto {
  id: string
  gradeId: string
  oldUsualScore: number
  oldMidtermScore: number
  oldFinalScore: number
  oldTotalScore: number
  newUsualScore: number
  newMidtermScore: number
  newFinalScore: number
  newTotalScore: number
  reason: string
  changedByTeacherId: string
  changedByTeacherName: string
  changedAt: string
}

export function getGradeChangesApi(gradeId: string, pageIndex: number, pageSize: number): Promise<PagedResult<SchoolGradeChangeLogDto>> {
  return get(`/admin/school/teaching-operation/grades/${gradeId}/changes`, { pageIndex, pageSize } as unknown as Record<string, unknown>)
}

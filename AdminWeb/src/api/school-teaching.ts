import { get, post, del } from '@/utils/request'
import type { PagedResult } from '@/types/api'

// ============================================================
// School Admin 教学运行契约（SchoolTeachingAdminController + SchoolTeachingAdminService）
// 开课计划 / 教学班 / 排课 / 选课；权限码与 ExtJS 对齐为 school.teaching.*
// ============================================================

export interface SchoolCourseOfferingQuery {
  pageIndex: number
  pageSize: number
  schoolId?: string
  termId?: string
  departmentId?: string
  courseId?: string
  status?: string
  keyword?: string
}

export interface SchoolTeachingClassQuery {
  pageIndex: number
  pageSize: number
  schoolId?: string
  termId?: string
  offeringId?: string
  teacherId?: string
  status?: string
  keyword?: string
}

export interface SchoolScheduleQuery {
  pageIndex: number
  pageSize: number
  schoolId?: string
  termId?: string
  teachingClassId?: string
  teacherId?: string
  classroomId?: string
  dayOfWeek?: number
}

export interface SchoolEnrollmentQuery {
  pageIndex: number
  pageSize: number
  teachingClassId?: string
  studentId?: string
  status?: string
}

export interface SchoolCourseOfferingDto {
  id: string
  schoolId: string
  termId: string
  departmentId: string
  courseId: string
  code: string
  name: string
  capacity: number
  startWeek: number
  endWeek: number
  enrollmentEnabled: boolean
  status: string
  createdAt: string
  updatedAt?: string | null
}

export interface SchoolTeachingClassDto {
  id: string
  schoolId: string
  termId: string
  offeringId: string
  teacherId: string
  code: string
  name: string
  capacity: number
  status: string
  createdAt: string
  updatedAt?: string | null
}

export interface SchoolScheduleDto {
  id: string
  schoolId: string
  termId: string
  teachingClassId: string
  teacherId: string
  classroomId: string
  dayOfWeek: number
  startSection: number
  endSection: number
  startWeek: number
  endWeek: number
  createdAt: string
  updatedAt?: string | null
}

export interface SchoolEnrollmentDto {
  id: string
  teachingClassId: string
  studentId: string
  status: string
  enrolledAt: string
  droppedAt?: string | null
}

// ---------------- 开课计划 ----------------

export interface SaveSchoolCourseOfferingInput {
  id?: string | null
  schoolId: string
  termId: string
  departmentId: string
  courseId: string
  code: string
  name: string
  capacity: number
  startWeek: number
  endWeek: number
  enrollmentEnabled: boolean
  status: string
}

export function getOfferingsApi(query: SchoolCourseOfferingQuery): Promise<PagedResult<SchoolCourseOfferingDto>> {
  return get('/admin/school/teaching/offerings', query as unknown as Record<string, unknown>)
}

export function saveOfferingApi(input: SaveSchoolCourseOfferingInput): Promise<string> {
  return post('/admin/school/teaching/offerings/save', input)
}

export function deleteOfferingApi(id: string): Promise<void> {
  return del(`/admin/school/teaching/offerings/${id}`)
}

// ---------------- 教学班 ----------------

export interface SaveSchoolTeachingClassInput {
  id?: string | null
  schoolId: string
  termId: string
  offeringId: string
  teacherId: string
  code: string
  name: string
  capacity: number
  status: string
}

export function getTeachingClassesApi(query: SchoolTeachingClassQuery): Promise<PagedResult<SchoolTeachingClassDto>> {
  return get('/admin/school/teaching/classes', query as unknown as Record<string, unknown>)
}

export function saveTeachingClassApi(input: SaveSchoolTeachingClassInput): Promise<string> {
  return post('/admin/school/teaching/classes/save', input)
}

export function deleteTeachingClassApi(id: string): Promise<void> {
  return del(`/admin/school/teaching/classes/${id}`)
}

// ---------------- 排课 ----------------

export interface SaveSchoolScheduleInput {
  id?: string | null
  schoolId: string
  termId: string
  teachingClassId: string
  teacherId: string
  classroomId: string
  dayOfWeek: number
  startSection: number
  endSection: number
  startWeek: number
  endWeek: number
}

export function getSchedulesApi(query: SchoolScheduleQuery): Promise<PagedResult<SchoolScheduleDto>> {
  return get('/admin/school/teaching/schedules', query as unknown as Record<string, unknown>)
}

export function saveScheduleApi(input: SaveSchoolScheduleInput): Promise<string> {
  return post('/admin/school/teaching/schedules/save', input)
}

export function deleteScheduleApi(id: string): Promise<void> {
  return del(`/admin/school/teaching/schedules/${id}`)
}

// ---------------- 选课 ----------------

export function getEnrollmentsApi(query: SchoolEnrollmentQuery): Promise<PagedResult<SchoolEnrollmentDto>> {
  return get('/admin/school/teaching/enrollments', query as unknown as Record<string, unknown>)
}

/** Core 要求开课计划 enrollmentEnabled 才能选课；重复选课会被服务端拒绝 */
export function enrollStudentApi(input: { teachingClassId: string; studentId: string }): Promise<string> {
  return post('/admin/school/teaching/enrollments', input)
}

export function dropEnrollmentApi(id: string): Promise<void> {
  return post(`/admin/school/teaching/enrollments/${id}/drop`, {})
}

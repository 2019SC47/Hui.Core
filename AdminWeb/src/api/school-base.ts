import { get, post, del } from '@/utils/request'
import type { PagedResult } from '@/types/api'

// ============================================================
// School Admin 基础资料契约（SchoolAdminDtos.cs / SchoolAccountBindingDtos.cs）
// 组织：/admin/school/org/*；教务资料：/admin/school/academic/*；师生：/admin/school/people/*
// ============================================================

export interface SchoolBaseQuery {
  pageIndex: number
  pageSize: number
  id?: string
  keyword?: string
  enabled?: boolean
  schoolId?: string
}

export interface SchoolDepartmentQuery extends SchoolBaseQuery {
  parentId?: string
  departmentType?: string
}

export interface SchoolMajorQuery extends SchoolBaseQuery {
  departmentId?: string
}

export interface SchoolClassQuery extends SchoolBaseQuery {
  departmentId?: string
  majorId?: string
  gradeId?: string
}

export interface SchoolTermQuery extends SchoolBaseQuery {
  isCurrent?: boolean
}

export interface SchoolClassroomQuery extends SchoolBaseQuery {
  campusId?: string
}

export interface SchoolTeacherQuery extends SchoolBaseQuery {
  departmentId?: string
  status?: string
}

export interface SchoolStudentQuery extends SchoolBaseQuery {
  departmentId?: string
  majorId?: string
  gradeId?: string
  classId?: string
  status?: string
}

export interface SchoolAccountBindingQuery {
  pageIndex: number
  pageSize: number
  schoolId?: string
  userId?: string
  subjectType?: string
  enabled?: boolean
}

/** 基础 DTO 公共字段（SchoolAdminDtoBase） */
export interface SchoolBaseRow {
  id: string
  enabled: boolean
  createdAt: string
  updatedAt?: string | null
}

// ---------------- 学校 / 校区 / 院系 ----------------

export interface SchoolDto extends SchoolBaseRow {
  code: string
  name: string
  shortName?: string | null
}

export interface SchoolOptionDto {
  id: string
  code: string
  name: string
  credits?: number | null
}

export interface SchoolCampusDto extends SchoolBaseRow {
  schoolId: string
  code: string
  name: string
  address?: string | null
}

export interface SchoolDepartmentDto extends SchoolBaseRow {
  schoolId: string
  parentId?: string | null
  code: string
  name: string
  departmentType: string
  sort: number
}

export interface SchoolMajorDto extends SchoolBaseRow {
  schoolId: string
  departmentId: string
  departmentName: string
  code: string
  name: string
  educationLevel: string
  durationYears: number
}

export interface SchoolGradeDto extends SchoolBaseRow {
  schoolId: string
  code: string
  name: string
  entryYear: number
  graduationYear?: number | null
}

export interface SchoolClassDto extends SchoolBaseRow {
  schoolId: string
  departmentId: string
  departmentName: string
  majorId: string
  majorName: string
  gradeId: string
  gradeName: string
  advisorTeacherId?: string | null
  advisorTeacherName?: string | null
  code: string
  name: string
}

export interface SchoolTermDto extends SchoolBaseRow {
  schoolId: string
  academicYear: string
  semester: number
  name: string
  startDate: string
  endDate: string
  isCurrent: boolean
}

export interface SchoolCourseDto extends SchoolBaseRow {
  schoolId: string
  departmentId?: string | null
  departmentName?: string | null
  code: string
  name: string
  credits: number
  totalHours: number
  courseType: string
  assessmentMethod: string
}

export interface SchoolClassroomDto extends SchoolBaseRow {
  schoolId: string
  campusId: string
  campusName: string
  buildingName: string
  roomNo: string
  name: string
  capacity: number
  classroomType?: string | null
}

export interface SchoolTeacherDto extends SchoolBaseRow {
  schoolId: string
  departmentId: string
  departmentName: string
  employeeNo: string
  name: string
  gender?: string | null
  title?: string | null
  phone?: string | null
  email?: string | null
  status: string
}

export interface SchoolStudentDto extends SchoolBaseRow {
  schoolId: string
  departmentId: string
  departmentName: string
  majorId: string
  majorName: string
  gradeId: string
  gradeName: string
  classId: string
  className: string
  studentNo: string
  name: string
  gender?: string | null
  enrollmentYear: number
  enrollmentDate?: string | null
  graduationDate?: string | null
  status: string
}

export interface SchoolAccountBindingDto {
  id: string
  schoolId: string
  userId: string
  subjectType: string
  subjectId: string
  subjectCode: string
  subjectName: string
  enabled: boolean
  createdAt: string
  updatedAt?: string | null
}

// ---------------- 保存入参 ----------------

export interface SaveSchoolInput { id?: string | null; code: string; name: string; shortName?: string | null; enabled: boolean }
export interface SaveSchoolCampusInput { id?: string | null; schoolId: string; code: string; name: string; address?: string | null; enabled: boolean }
export interface SaveSchoolDepartmentInput { id?: string | null; schoolId: string; parentId?: string | null; code: string; name: string; departmentType: string; sort: number; enabled: boolean }
export interface SaveSchoolMajorInput { id?: string | null; schoolId: string; departmentId: string; code: string; name: string; educationLevel: string; durationYears: number; enabled: boolean }
export interface SaveSchoolGradeInput { id?: string | null; schoolId: string; code: string; name: string; entryYear: number; graduationYear?: number | null; enabled: boolean }
export interface SaveSchoolClassInput { id?: string | null; schoolId: string; departmentId: string; majorId: string; gradeId: string; advisorTeacherId?: string | null; code: string; name: string; enabled: boolean }
export interface SaveSchoolTermInput { id?: string | null; schoolId: string; academicYear: string; semester: number; name: string; startDate: string; endDate: string; isCurrent: boolean; enabled: boolean }
export interface SaveSchoolCourseInput { id?: string | null; schoolId: string; departmentId?: string | null; code: string; name: string; credits: number; totalHours: number; courseType: string; assessmentMethod: string; enabled: boolean }
export interface SaveSchoolClassroomInput { id?: string | null; schoolId: string; campusId: string; buildingName: string; roomNo: string; name: string; capacity: number; classroomType?: string | null; enabled: boolean }
export interface SaveSchoolTeacherInput { id?: string | null; schoolId: string; departmentId: string; employeeNo: string; name: string; gender?: string | null; title?: string | null; phone?: string | null; email?: string | null; status: string; enabled: boolean }
export interface SaveSchoolStudentInput { id?: string | null; schoolId: string; departmentId: string; majorId: string; gradeId: string; classId: string; studentNo: string; name: string; gender?: string | null; enrollmentYear: number; enrollmentDate?: string | null; graduationDate?: string | null; status: string; enabled: boolean }
export interface SaveSchoolAccountBindingInput { id?: string | null; schoolId: string; userId: string; subjectType: string; subjectId: string; enabled: boolean }

// ---------------- 学校组织 ----------------

function paged<T>(promise: Promise<PagedResult<T>>): Promise<PagedResult<T>> { return promise }
const optionPage = { pageIndex: 1, pageSize: 30 }
const schoolListPage = { pageIndex: 1, pageSize: 100 }

export function getSchoolsApi(query: SchoolBaseQuery) { return paged(get<PagedResult<SchoolDto>>('/admin/school/org/schools', query as unknown as Record<string, unknown>)) }
export function getSchoolOptionsApi(query: SchoolBaseQuery) { return paged(get<PagedResult<SchoolOptionDto>>('/admin/school/org/schools/options', query as unknown as Record<string, unknown>)) }
export function saveSchoolApi(input: SaveSchoolInput) { return post<string>('/admin/school/org/schools/save', input) }
export function deleteSchoolApi(id: string) { return del(`/admin/school/org/schools/${id}`) }

export function getCampusesApi(query: SchoolBaseQuery) { return paged(get<PagedResult<SchoolCampusDto>>('/admin/school/org/campuses', query as unknown as Record<string, unknown>)) }
export function getCampusOptionsApi(query: SchoolBaseQuery) { return paged(get<PagedResult<SchoolOptionDto>>('/admin/school/org/campuses/options', query as unknown as Record<string, unknown>)) }
export function saveCampusApi(input: SaveSchoolCampusInput) { return post<string>('/admin/school/org/campuses/save', input) }
export function deleteCampusApi(id: string) { return del(`/admin/school/org/campuses/${id}`) }

export function getSchoolDepartmentsApi(query: SchoolDepartmentQuery) { return paged(get<PagedResult<SchoolDepartmentDto>>('/admin/school/org/departments', query as unknown as Record<string, unknown>)) }
export function getSchoolDepartmentOptionsApi(query: SchoolDepartmentQuery) { return paged(get<PagedResult<SchoolOptionDto>>('/admin/school/org/departments/options', query as unknown as Record<string, unknown>)) }
export function saveSchoolDepartmentApi(input: SaveSchoolDepartmentInput) { return post<string>('/admin/school/org/departments/save', input) }
export function deleteSchoolDepartmentApi(id: string) { return del(`/admin/school/org/departments/${id}`) }

/** 学校下拉候选（表单与筛选共用，仅启用项） */
export async function loadSchoolOptions(): Promise<SchoolDto[]> {
  const result = await getSchoolsApi({ ...schoolListPage, enabled: true })
  return result.items
}

// ---------------- 教务资料 ----------------

export function getMajorsApi(query: SchoolMajorQuery) { return paged(get<PagedResult<SchoolMajorDto>>('/admin/school/academic/majors', query as unknown as Record<string, unknown>)) }
export function getMajorOptionsApi(query: SchoolMajorQuery) { return paged(get<PagedResult<SchoolOptionDto>>('/admin/school/academic/majors/options', query as unknown as Record<string, unknown>)) }
export function saveMajorApi(input: SaveSchoolMajorInput) { return post<string>('/admin/school/academic/majors/save', input) }
export function deleteMajorApi(id: string) { return del(`/admin/school/academic/majors/${id}`) }

export function getGradesApi(query: SchoolBaseQuery) { return paged(get<PagedResult<SchoolGradeDto>>('/admin/school/academic/grades', query as unknown as Record<string, unknown>)) }
export function getGradeOptionsApi(query: SchoolBaseQuery) { return paged(get<PagedResult<SchoolOptionDto>>('/admin/school/academic/grades/options', query as unknown as Record<string, unknown>)) }
export function saveGradeApi(input: SaveSchoolGradeInput) { return post<string>('/admin/school/academic/grades/save', input) }
export function deleteGradeApi(id: string) { return del(`/admin/school/academic/grades/${id}`) }

export function getSchoolClassesApi(query: SchoolClassQuery) { return paged(get<PagedResult<SchoolClassDto>>('/admin/school/academic/classes', query as unknown as Record<string, unknown>)) }
export function getSchoolClassOptionsApi(query: SchoolClassQuery) { return paged(get<PagedResult<SchoolOptionDto>>('/admin/school/academic/classes/options', query as unknown as Record<string, unknown>)) }
export function saveSchoolClassApi(input: SaveSchoolClassInput) { return post<string>('/admin/school/academic/classes/save', input) }
export function deleteSchoolClassApi(id: string) { return del(`/admin/school/academic/classes/${id}`) }

export function getTermsApi(query: SchoolTermQuery) { return paged(get<PagedResult<SchoolTermDto>>('/admin/school/academic/terms', query as unknown as Record<string, unknown>)) }
export function getTermOptionsApi(query: SchoolTermQuery) { return paged(get<PagedResult<SchoolOptionDto>>('/admin/school/academic/terms/options', query as unknown as Record<string, unknown>)) }
export function saveTermApi(input: SaveSchoolTermInput) { return post<string>('/admin/school/academic/terms/save', input) }
/** 设为当前学期：跨学期状态更新走专用端点，同校互斥清标由 Core 处理 */
export function setCurrentTermApi(id: string) { return post(`/admin/school/academic/terms/${id}/current`, {}) }
export function deleteTermApi(id: string) { return del(`/admin/school/academic/terms/${id}`) }

export function getCoursesApi(query: SchoolBaseQuery & { departmentId?: string }) { return paged(get<PagedResult<SchoolCourseDto>>('/admin/school/academic/courses', query as unknown as Record<string, unknown>)) }
export function getCourseOptionsApi(query: SchoolBaseQuery & { departmentId?: string }) { return paged(get<PagedResult<SchoolOptionDto>>('/admin/school/academic/courses/options', query as unknown as Record<string, unknown>)) }
export function saveCourseApi(input: SaveSchoolCourseInput) { return post<string>('/admin/school/academic/courses/save', input) }
export function deleteCourseApi(id: string) { return del(`/admin/school/academic/courses/${id}`) }

export function getClassroomsApi(query: SchoolClassroomQuery) { return paged(get<PagedResult<SchoolClassroomDto>>('/admin/school/academic/classrooms', query as unknown as Record<string, unknown>)) }
export function getClassroomOptionsApi(query: SchoolClassroomQuery) { return paged(get<PagedResult<SchoolOptionDto>>('/admin/school/academic/classrooms/options', query as unknown as Record<string, unknown>)) }
export function saveClassroomApi(input: SaveSchoolClassroomInput) { return post<string>('/admin/school/academic/classrooms/save', input) }
export function deleteClassroomApi(id: string) { return del(`/admin/school/academic/classrooms/${id}`) }

// ---------------- 师生 ----------------

export function getTeachersApi(query: SchoolTeacherQuery) { return paged(get<PagedResult<SchoolTeacherDto>>('/admin/school/people/teachers', query as unknown as Record<string, unknown>)) }
export function getTeacherOptionsApi(query: SchoolTeacherQuery) { return paged(get<PagedResult<SchoolOptionDto>>('/admin/school/people/teachers/options', query as unknown as Record<string, unknown>)) }
export function saveTeacherApi(input: SaveSchoolTeacherInput) { return post<string>('/admin/school/people/teachers/save', input) }
export function deleteTeacherApi(id: string) { return del(`/admin/school/people/teachers/${id}`) }

export function getStudentsApi(query: SchoolStudentQuery) { return paged(get<PagedResult<SchoolStudentDto>>('/admin/school/people/students', query as unknown as Record<string, unknown>)) }
export function getStudentOptionsApi(query: SchoolStudentQuery) { return paged(get<PagedResult<SchoolOptionDto>>('/admin/school/people/students/options', query as unknown as Record<string, unknown>)) }
export function saveStudentApi(input: SaveSchoolStudentInput) { return post<string>('/admin/school/people/students/save', input) }
export function deleteStudentApi(id: string) { return del(`/admin/school/people/students/${id}`) }

export function getAccountBindingsApi(query: SchoolAccountBindingQuery) { return paged(get<PagedResult<SchoolAccountBindingDto>>('/admin/school/people/account-bindings', query as unknown as Record<string, unknown>)) }
export function saveAccountBindingApi(input: SaveSchoolAccountBindingInput) { return post<string>('/admin/school/people/account-bindings/save', input) }
export function deleteAccountBindingApi(id: string) { return del(`/admin/school/people/account-bindings/${id}`) }

// ---------------- 公共字典 ----------------

export const DEPARTMENT_TYPES = [
  { value: 'COLLEGE', label: '学院' },
  { value: 'DEPARTMENT', label: '系部' },
  { value: 'ADMIN', label: '行政部门' }
]

export const EDUCATION_LEVELS = [
  { value: 'UNDERGRADUATE', label: '本科' },
  { value: 'JUNIOR_COLLEGE', label: '专科' },
  { value: 'MASTER', label: '硕士' },
  { value: 'DOCTOR', label: '博士' }
]

export const COURSE_TYPES = [
  { value: 'REQUIRED', label: '必修' },
  { value: 'ELECTIVE', label: '选修' },
  { value: 'PUBLIC', label: '公共' }
]

export const ASSESSMENT_METHODS = [
  { value: 'EXAM', label: '考试' },
  { value: 'ASSESSMENT', label: '考查' }
]

export const TEACHER_STATUSES = [
  { value: 'ACTIVE', label: '在职' },
  { value: 'SUSPENDED', label: '停职' },
  { value: 'RESIGNED', label: '离职' },
  { value: 'RETIRED', label: '退休' }
]

export const STUDENT_STATUSES = [
  { value: 'ACTIVE', label: '在读' },
  { value: 'SUSPENDED', label: '休学' },
  { value: 'GRADUATED', label: '已毕业' },
  { value: 'WITHDRAWN', label: '退学' }
]

export const SUBJECT_TYPES = [
  { value: 'TEACHER', label: '教师' },
  { value: 'STUDENT', label: '学生' }
]

export function dictLabel(options: { value: string; label: string }[], value?: string | null): string {
  if (!value) return '—'
  return options.find(item => item.value === value)?.label || value
}

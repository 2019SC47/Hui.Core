import { API_PATHS } from '@/config';
import { get, post } from '@/utils/request';
import type { PageResult } from '@/api/types';

/** 对齐 Core SchoolPortalController（api/v1/school）的师生双侧契约：只做移动轻量查询与办理。 */

/** 身份类型：服务端 SchoolAccountBinding.SubjectType。 */
export const SCHOOL_SUBJECT_TYPES = {
  student: 'STUDENT',
  teacher: 'TEACHER',
} as const;

export const SCHOOL_SUBJECT_TYPE_TEXT: Record<string, string> = {
  [SCHOOL_SUBJECT_TYPES.student]: '学生',
  [SCHOOL_SUBJECT_TYPES.teacher]: '教师',
};

export interface SchoolIdentity {
  schoolId: string;
  schoolName: string;
  subjectType: string;
  subjectId: string;
  number: string;
  name: string;
}

export interface SchoolMe {
  identities: SchoolIdentity[];
}

/** 考勤状态：服务端 SchoolAttendanceRecord.Status。 */
export const SCHOOL_ATTENDANCE_STATUS = {
  normal: 'NORMAL',
  late: 'LATE',
  early: 'EARLY',
  absent: 'ABSENT',
  leave: 'LEAVE',
} as const;

export const SCHOOL_ATTENDANCE_STATUS_TEXT: Record<string, string> = {
  [SCHOOL_ATTENDANCE_STATUS.normal]: '正常',
  [SCHOOL_ATTENDANCE_STATUS.late]: '迟到',
  [SCHOOL_ATTENDANCE_STATUS.early]: '早退',
  [SCHOOL_ATTENDANCE_STATUS.absent]: '缺勤',
  [SCHOOL_ATTENDANCE_STATUS.leave]: '请假',
};

/** 点名状态选项：与 NormalizeAttendanceStatus 的可选值一致。 */
export const SCHOOL_ATTENDANCE_MARK_OPTIONS = [
  SCHOOL_ATTENDANCE_STATUS.normal,
  SCHOOL_ATTENDANCE_STATUS.late,
  SCHOOL_ATTENDANCE_STATUS.early,
  SCHOOL_ATTENDANCE_STATUS.absent,
  SCHOOL_ATTENDANCE_STATUS.leave,
] as const;

/** 请假状态：服务端 SchoolLeaveRequest.Status。 */
export const SCHOOL_LEAVE_STATUS = {
  pending: 'PENDING',
  approved: 'APPROVED',
  rejected: 'REJECTED',
  cancelled: 'CANCELLED',
} as const;

export const SCHOOL_LEAVE_STATUS_TEXT: Record<string, string> = {
  [SCHOOL_LEAVE_STATUS.pending]: '待审批',
  [SCHOOL_LEAVE_STATUS.approved]: '已批准',
  [SCHOOL_LEAVE_STATUS.rejected]: '已驳回',
  [SCHOOL_LEAVE_STATUS.cancelled]: '已撤销',
};

export function schoolLeaveChip(status: string): string {
  switch (status) {
    case SCHOOL_LEAVE_STATUS.approved:
      return 'is-on';
    case SCHOOL_LEAVE_STATUS.rejected:
      return 'is-top';
    case SCHOOL_LEAVE_STATUS.pending:
      return 'is-accent';
    default:
      return 'is-outline';
  }
}

/** 资助状态：服务端 SchoolAidApplication.Status。 */
export const SCHOOL_AID_STATUS = {
  pending: 'PENDING',
  approved: 'APPROVED',
  rejected: 'REJECTED',
  cancelled: 'CANCELLED',
} as const;

export const SCHOOL_AID_STATUS_TEXT: Record<string, string> = {
  [SCHOOL_AID_STATUS.pending]: '待审批',
  [SCHOOL_AID_STATUS.approved]: '已通过',
  [SCHOOL_AID_STATUS.rejected]: '已驳回',
  [SCHOOL_AID_STATUS.cancelled]: '已撤回',
};

export function schoolAidChip(status: string): string {
  switch (status) {
    case SCHOOL_AID_STATUS.approved:
      return 'is-on';
    case SCHOOL_AID_STATUS.rejected:
      return 'is-top';
    case SCHOOL_AID_STATUS.pending:
      return 'is-accent';
    default:
      return 'is-outline';
  }
}

export function schoolAttendanceChip(status: string): string {
  switch (status) {
    case SCHOOL_ATTENDANCE_STATUS.normal:
      return 'is-on';
    case SCHOOL_ATTENDANCE_STATUS.absent:
      return 'is-top';
    case SCHOOL_ATTENDANCE_STATUS.late:
    case SCHOOL_ATTENDANCE_STATUS.early:
      return 'is-accent';
    default:
      return 'is-outline';
  }
}

/** 请假类型：服务端为 ≤30 字自由字符串，客户端收敛为固定选项。 */
export const SCHOOL_LEAVE_TYPES = {
  personal: 'PERSONAL',
  sick: 'SICK',
  annual: 'ANNUAL',
  public: 'PUBLIC',
  other: 'OTHER',
} as const;

export const SCHOOL_LEAVE_TYPE_TEXT: Record<string, string> = {
  [SCHOOL_LEAVE_TYPES.personal]: '事假',
  [SCHOOL_LEAVE_TYPES.sick]: '病假',
  [SCHOOL_LEAVE_TYPES.annual]: '年假',
  [SCHOOL_LEAVE_TYPES.public]: '公假',
  [SCHOOL_LEAVE_TYPES.other]: '其他',
};

/** 成绩状态：服务端 SchoolCourseGrade.Status。 */
export const SCHOOL_GRADE_STATUS = {
  draft: 'DRAFT',
  submitted: 'SUBMITTED',
  published: 'PUBLISHED',
} as const;

export const SCHOOL_GRADE_STATUS_TEXT: Record<string, string> = {
  [SCHOOL_GRADE_STATUS.draft]: '草稿',
  [SCHOOL_GRADE_STATUS.submitted]: '已提交',
  [SCHOOL_GRADE_STATUS.published]: '已发布',
};

/** 教学班状态：服务端 SchoolTeachingClass.Status，移动端只处理在职（ACTIVE）。 */
export const SCHOOL_CLASS_STATUS = {
  active: 'ACTIVE',
} as const;

export const SCHOOL_CLASS_STATUS_TEXT: Record<string, string> = {
  [SCHOOL_CLASS_STATUS.active]: '进行中',
  CLOSED: '已结课',
  ARCHIVED: '已归档',
};

export interface SchoolDateRangeQuery {
  schoolId?: string;
  startDate: string;
  endDate: string;
}

export interface SchoolPageQuery {
  schoolId?: string;
  status?: string;
  pageIndex: number;
  pageSize: number;
}

export interface SchoolScheduleItem {
  sessionId: string;
  teachingClassId: string;
  sessionDate: string;
  startSection: number;
  endSection: number;
  teachingClassName: string;
  courseName: string;
  teacherName: string;
  classroomName: string;
  status: string;
}

export interface SchoolStudentDashboard {
  schoolId: string;
  studentId: string;
  studentNo: string;
  name: string;
  currentTermName?: string | null;
  todayClassCount: number;
  pendingLeaveCount: number;
  absenceCount: number;
  dormitory?: string | null;
}

export interface SchoolStudentAttendance {
  id: string;
  sessionId: string;
  sessionDate: string;
  courseName: string;
  status: string;
  remark?: string | null;
}

export interface SchoolStudentLeave {
  id: string;
  startDate: string;
  endDate: string;
  leaveType: string;
  reason: string;
  status: string;
  createdAt: string;
}

export interface SchoolStudentExam {
  id: string;
  teachingClassId: string;
  courseName: string;
  name: string;
  examType: string;
  startTime: string;
  endTime: string;
  classroomName?: string | null;
  maxScore: number;
  score?: number | null;
}

export interface SchoolStudentGrade {
  id: string;
  teachingClassId: string;
  courseName: string;
  usualScore: number;
  midtermScore: number;
  finalScore: number;
  totalScore: number;
  gradePoint?: number | null;
  publishedAt?: string | null;
}

export interface SaveStudentLeaveInput {
  schoolId?: string;
  startDate: string;
  endDate: string;
  leaveType: string;
  reason: string;
}

export interface SchoolStudentAidProgram {
  id: string;
  termId: string;
  code: string;
  name: string;
  description: string;
  amountPerPerson: number;
  startsAt: string;
  endsAt: string;
  status: string;
}

export interface SchoolStudentAidApplication {
  id: string;
  programId: string;
  programName: string;
  reason: string;
  status: string;
  revision: number;
  awardedAmount: number;
  createdAt: string;
  reviewedAt?: string | null;
}

export interface SchoolStudentAidAction {
  actionType: string;
  status: string;
  revision: number;
  awardedAmount: number;
  reason?: string | null;
  createdAt: string;
}

export interface SubmitSchoolAidInput {
  schoolId?: string;
  programId: string;
  reason: string;
}

export interface CancelSchoolStudentAidInput {
  schoolId?: string;
  commandId: string;
  expectedRevision: number;
  reason?: string;
}

export interface SchoolStudentAidCancelResult {
  id: string;
  revision: number;
  status: string;
  replayed: boolean;
}

export interface SchoolTeacherDashboard {
  schoolId: string;
  teacherId: string;
  employeeNo: string;
  name: string;
  currentTermName?: string | null;
  activeTeachingClassCount: number;
  todayClassCount: number;
  pendingLeaveCount: number;
  upcomingExamCount: number;
}

export interface SchoolAdvisorClassSummary {
  classId: string;
  classCode: string;
  className: string;
  majorName: string;
  gradeName: string;
  studentCount: number;
  pendingLeaveCount: number;
  warningStudentCount: number;
}

export interface SchoolAdvisorDashboard {
  schoolId: string;
  teacherId: string;
  teacherName: string;
  currentTermName?: string | null;
  classCount: number;
  studentCount: number;
  pendingLeaveCount: number;
  warningStudentCount: number;
  classes: SchoolAdvisorClassSummary[];
}

export interface SchoolTeacherTeachingClass {
  id: string;
  termId: string;
  code: string;
  name: string;
  courseName: string;
  studentCount: number;
  status: string;
}

export interface SchoolTeacherTodaySession {
  sessionId: string;
  teachingClassId: string;
  teachingClassName: string;
  courseName: string;
  classroomName: string;
  startSection: number;
  endSection: number;
  status: string;
  studentCount: number;
  attendanceRecordedCount: number;
  attendanceComplete: boolean;
}

export interface SchoolPortalTodo {
  type: string;
  title: string;
  description?: string | null;
  referenceId?: string | null;
  dueAt?: string | null;
}

export interface SchoolTeacherToday {
  date: string;
  courses: SchoolTeacherTodaySession[];
  todos: SchoolPortalTodo[];
}

export interface SchoolSessionStudentAttendance {
  studentId: string;
  studentNo: string;
  studentName: string;
  status: string;
  remark?: string | null;
}

export interface SaveTeacherAttendanceItemInput {
  studentId: string;
  status: string;
  remark?: string;
}

export interface SaveTeacherAttendanceInput {
  schoolId?: string;
  sessionId: string;
  items: SaveTeacherAttendanceItemInput[];
}

export interface SchoolTeacherLeave extends SchoolStudentLeave {
  studentId: string;
  studentNo: string;
  studentName: string;
}

export interface ReviewTeacherLeaveInput {
  schoolId?: string;
  approved: boolean;
  comment?: string;
}

export interface SchoolTeacherCourseGrade {
  id?: string | null;
  teachingClassId: string;
  studentId: string;
  studentNo: string;
  studentName: string;
  usualScore: number;
  midtermScore: number;
  finalScore: number;
  totalScore: number;
  gradePoint?: number | null;
  status: string;
}

export interface SaveTeacherCourseGradeInput {
  schoolId?: string;
  teachingClassId: string;
  studentId: string;
  usualScore: number;
  midtermScore: number;
  finalScore: number;
  gradePoint?: number;
}

/** 空值时不出现在查询串，让服务端按「不筛选」处理。 */
function compact(params: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(params).filter(([, value]) => value !== undefined && value !== null));
}

export function getSchoolMe(): Promise<SchoolMe> {
  return get<SchoolMe>(API_PATHS.school.me);
}

/** GET /api/v1/school/student/dashboard。 */
export function getStudentDashboard(schoolId?: string): Promise<SchoolStudentDashboard> {
  return get<SchoolStudentDashboard>(API_PATHS.school.student.dashboard, compact({ schoolId }));
}

export function listStudentSchedule(query: SchoolDateRangeQuery): Promise<SchoolScheduleItem[]> {
  return get<SchoolScheduleItem[]>(API_PATHS.school.student.schedule, compact({ ...query }));
}

export function listStudentAttendance(query: SchoolPageQuery): Promise<PageResult<SchoolStudentAttendance>> {
  return get<PageResult<SchoolStudentAttendance>>(API_PATHS.school.student.attendance, compact({ ...query }));
}

export function listStudentLeaves(query: SchoolPageQuery): Promise<PageResult<SchoolStudentLeave>> {
  return get<PageResult<SchoolStudentLeave>>(API_PATHS.school.student.leaves, compact({ ...query }));
}

export function listStudentExams(query: SchoolPageQuery): Promise<PageResult<SchoolStudentExam>> {
  return get<PageResult<SchoolStudentExam>>(API_PATHS.school.student.exams, compact({ ...query }));
}

export function listStudentGrades(query: SchoolPageQuery): Promise<PageResult<SchoolStudentGrade>> {
  return get<PageResult<SchoolStudentGrade>>(API_PATHS.school.student.grades, compact({ ...query }));
}

export function createStudentLeave(input: SaveStudentLeaveInput): Promise<string> {
  return post<string>(API_PATHS.school.student.leaves, { ...input });
}

export function cancelStudentLeave(id: string, schoolId?: string): Promise<void> {
  return post<void>(API_PATHS.school.student.cancelLeave(id), compact({ schoolId }));
}

export function listStudentAidPrograms(query: SchoolPageQuery & { termId?: string; programId?: string }): Promise<PageResult<SchoolStudentAidProgram>> {
  return get<PageResult<SchoolStudentAidProgram>>(API_PATHS.school.student.aidPrograms, compact({ ...query }));
}

export function getStudentAidProgram(id: string, schoolId?: string): Promise<SchoolStudentAidProgram> {
  return get<SchoolStudentAidProgram>(API_PATHS.school.student.aidProgram(id), compact({ schoolId }));
}

export function submitStudentAid(input: SubmitSchoolAidInput): Promise<string> {
  return post<string>(API_PATHS.school.student.aidApplications, { ...input });
}

export function listStudentAidApplications(query: SchoolPageQuery & { programId?: string }): Promise<PageResult<SchoolStudentAidApplication>> {
  return get<PageResult<SchoolStudentAidApplication>>(API_PATHS.school.student.aidApplications, compact({ ...query }));
}

export function getStudentAidApplication(id: string, schoolId?: string): Promise<SchoolStudentAidApplication> {
  return get<SchoolStudentAidApplication>(API_PATHS.school.student.aidApplication(id), compact({ schoolId }));
}

export function getStudentAidActions(id: string, schoolId?: string): Promise<SchoolStudentAidAction[]> {
  return get<SchoolStudentAidAction[]>(API_PATHS.school.student.aidActions(id), compact({ schoolId }));
}

export function cancelStudentAid(id: string, input: CancelSchoolStudentAidInput): Promise<SchoolStudentAidCancelResult> {
  return post<SchoolStudentAidCancelResult>(API_PATHS.school.student.cancelAidApplication(id), { ...input });
}

/** GET /api/v1/school/teacher/dashboard。 */
export function getTeacherDashboard(schoolId?: string): Promise<SchoolTeacherDashboard> {
  return get<SchoolTeacherDashboard>(API_PATHS.school.teacher.dashboard, compact({ schoolId }));
}

/** GET /api/v1/school/teacher/advisor/dashboard。没有担任班主任时班级数为 0，不抛业务异常。 */
export function getAdvisorDashboard(schoolId?: string): Promise<SchoolAdvisorDashboard> {
  return get<SchoolAdvisorDashboard>(API_PATHS.school.teacher.advisorDashboard, compact({ schoolId }));
}

export function listTeacherTeachingClasses(query: SchoolPageQuery): Promise<PageResult<SchoolTeacherTeachingClass>> {
  return get<PageResult<SchoolTeacherTeachingClass>>(API_PATHS.school.teacher.teachingClasses, compact({ ...query }));
}

export function listTeacherSchedule(query: SchoolDateRangeQuery): Promise<SchoolScheduleItem[]> {
  return get<SchoolScheduleItem[]>(API_PATHS.school.teacher.schedule, compact({ ...query }));
}

export function getTeacherToday(schoolId?: string): Promise<SchoolTeacherToday> {
  return get<SchoolTeacherToday>(API_PATHS.school.teacher.today, compact({ schoolId }));
}

export function getSessionAttendance(sessionId: string, schoolId?: string): Promise<SchoolSessionStudentAttendance[]> {
  return get<SchoolSessionStudentAttendance[]>(API_PATHS.school.teacher.sessionAttendance(sessionId), compact({ schoolId }));
}

export function saveTeacherAttendance(input: SaveTeacherAttendanceInput): Promise<void> {
  return post<void>(API_PATHS.school.teacher.attendance, { ...input, items: input.items });
}

export function listTeacherLeaves(query: SchoolPageQuery): Promise<PageResult<SchoolTeacherLeave>> {
  return get<PageResult<SchoolTeacherLeave>>(API_PATHS.school.teacher.leaves, compact({ ...query }));
}

export function reviewTeacherLeave(id: string, input: ReviewTeacherLeaveInput): Promise<void> {
  return post<void>(API_PATHS.school.teacher.reviewLeave(id), { ...input });
}

/** 教学班成绩名册：teachingClassId 必填，否则服务端返回空页。 */
export function listTeacherGrades(query: SchoolPageQuery & { teachingClassId: string }): Promise<PageResult<SchoolTeacherCourseGrade>> {
  return get<PageResult<SchoolTeacherCourseGrade>>(API_PATHS.school.teacher.grades, compact({ ...query }));
}

export function saveTeacherGrade(input: SaveTeacherCourseGradeInput): Promise<void> {
  return post<void>(API_PATHS.school.teacher.saveGrade, { ...input });
}

export function submitTeacherGrades(teachingClassId: string, schoolId?: string): Promise<void> {
  return post<void>(API_PATHS.school.teacher.submitGrades, compact({ schoolId, teachingClassId }));
}

export interface SchoolDormitoryInfo {
  assignmentId: string;
  buildingName: string;
  roomName: string;
  bedNo: string;
  checkInDate: string;
  checkOutDate?: string | null;
  status: string;
}

export interface SchoolStudentAcademicOverview {
  schoolId: string;
  studentId: string;
  studentNo: string;
  name: string;
  departmentName: string;
  majorName: string;
  gradeName: string;
  className: string;
  currentTermName?: string | null;
  publishedCourseCount: number;
  totalCredits: number;
  averageScore?: number | null;
  weightedGpa?: number | null;
  absenceCount: number;
  lateCount: number;
  leaveCount: number;
  pendingLeaveCount: number;
  dormitory?: SchoolDormitoryInfo | null;
}

export interface SchoolStudentTermGradeSummary {
  termId: string;
  termName: string;
  courseCount: number;
  totalCredits: number;
  averageScore?: number | null;
  weightedGpa?: number | null;
  gpaCredits: number;
}

export interface SchoolPortalTodo {
  type: string;
  title: string;
  description?: string | null;
  referenceId?: string | null;
  dueAt?: string | null;
}

export interface SchoolStudentToday {
  date: string;
  courses: SchoolScheduleItem[];
  todos: SchoolPortalTodo[];
}

export interface SchoolStudentCourseDetail {
  teachingClassId: string;
  termId: string;
  termName: string;
  teachingClassCode: string;
  teachingClassName: string;
  courseCode: string;
  courseName: string;
  credits: number;
  courseType: string;
  assessmentMethod: string;
  teacherId: string;
  teacherName: string;
  teacherTitle?: string | null;
  sessionCount: number;
  completedSessionCount: number;
  attendanceCount: number;
  absenceCount: number;
  lateCount: number;
  leaveCount: number;
  publishedGrade?: SchoolStudentGrade | null;
  sessions: SchoolScheduleItem[];
  exams: SchoolStudentExam[];
}

export interface SchoolTeacherTeachingClassDetail {
  id: string;
  termId: string;
  termName: string;
  code: string;
  name: string;
  courseCode: string;
  courseName: string;
  credits: number;
  capacity: number;
  studentCount: number;
  startWeek: number;
  endWeek: number;
  status: string;
}

export interface SchoolTeacherTeachingClassStudent {
  studentId: string;
  studentNo: string;
  name: string;
  className: string;
  majorName: string;
  gradeName: string;
  status: string;
}

export interface SchoolTeacherTeachingClassStats {
  teachingClassId: string;
  studentCount: number;
  sessionCount: number;
  completedSessionCount: number;
  attendanceRecordCount: number;
  absenceCount: number;
  lateCount: number;
  leaveCount: number;
  examCount: number;
  draftGradeCount: number;
  submittedGradeCount: number;
  publishedGradeCount: number;
  averagePublishedScore?: number | null;
}

export interface SchoolTeacherGradeDistribution {
  teachingClassId: string;
  studentCount: number;
  recordedCount: number;
  unrecordedCount: number;
  draftCount: number;
  submittedCount: number;
  publishedCount: number;
  averageScore?: number | null;
  highestScore?: number | null;
  lowestScore?: number | null;
  excellentCount: number;
  goodCount: number;
  mediumCount: number;
  passCount: number;
  failCount: number;
}

export interface SchoolTeacherAttendanceTrendItem {
  sessionId: string;
  sessionDate: string;
  startSection: number;
  endSection: number;
  status: string;
  studentCount: number;
  recordedCount: number;
  unrecordedCount: number;
  normalCount: number;
  lateCount: number;
  earlyCount: number;
  absentCount: number;
  leaveCount: number;
}

export interface SchoolTeacherStudentAttendanceBrief {
  sessionId: string;
  sessionDate: string;
  startSection: number;
  endSection: number;
  status: string;
  remark?: string | null;
}

export interface SchoolTeacherStudentExamBrief {
  examId: string;
  examName: string;
  examType: string;
  startTime: string;
  maxScore: number;
  score?: number | null;
}

export interface SchoolTeacherStudentLeaveBrief {
  id: string;
  startDate: string;
  endDate: string;
  leaveType: string;
  status: string;
}

export interface SchoolTeacherStudentDetail {
  teachingClassId: string;
  studentId: string;
  studentNo: string;
  name: string;
  className: string;
  majorName: string;
  gradeName: string;
  studentStatus: string;
  enrollmentStatus: string;
  sessionCount: number;
  attendanceCount: number;
  absenceCount: number;
  lateCount: number;
  leaveCount: number;
  courseGrade?: SchoolTeacherCourseGrade | null;
  attendance: SchoolTeacherStudentAttendanceBrief[];
  exams: SchoolTeacherStudentExamBrief[];
  leaves: SchoolTeacherStudentLeaveBrief[];
}

export interface SchoolTeacherExam {
  id: string;
  teachingClassId: string;
  name: string;
  examType: string;
  startTime: string;
  endTime: string;
  maxScore: number;
}

export interface SchoolTeacherExamScore {
  studentId: string;
  studentNo: string;
  studentName: string;
  score?: number | null;
  remark?: string | null;
}

export interface SaveTeacherExamScoresInput {
  schoolId?: string;
  examId: string;
  items: { studentId: string; score: number; remark?: string | null }[];
}

/** GET /api/v1/school/student/academic-overview。 */
export function getStudentAcademicOverview(schoolId?: string): Promise<SchoolStudentAcademicOverview> {
  return get<SchoolStudentAcademicOverview>(API_PATHS.school.student.academicOverview, compact({ schoolId }));
}

export function listStudentGradeSummaries(schoolId?: string): Promise<SchoolStudentTermGradeSummary[]> {
  return get<SchoolStudentTermGradeSummary[]>(API_PATHS.school.student.gradeSummaries, compact({ schoolId }));
}

export function getStudentCourseDetail(teachingClassId: string, schoolId?: string): Promise<SchoolStudentCourseDetail> {
  return get<SchoolStudentCourseDetail>(API_PATHS.school.student.courseDetail(teachingClassId), compact({ schoolId }));
}

export function getStudentToday(schoolId?: string): Promise<SchoolStudentToday> {
  return get<SchoolStudentToday>(API_PATHS.school.student.today, compact({ schoolId }));
}

export function getStudentDormitory(schoolId?: string): Promise<SchoolDormitoryInfo | null> {
  return get<SchoolDormitoryInfo | null>(API_PATHS.school.student.dormitory, compact({ schoolId }));
}

export function listStudentDormitoryHistory(schoolId?: string): Promise<SchoolDormitoryInfo[]> {
  return get<SchoolDormitoryInfo[]>(API_PATHS.school.student.dormitoryHistory, compact({ schoolId }));
}

export function getTeacherTeachingClass(id: string, schoolId?: string): Promise<SchoolTeacherTeachingClassDetail> {
  return get<SchoolTeacherTeachingClassDetail>(API_PATHS.school.teacher.teachingClass(id), compact({ schoolId }));
}

export function listTeacherClassStudents(id: string, schoolId?: string): Promise<SchoolTeacherTeachingClassStudent[]> {
  return get<SchoolTeacherTeachingClassStudent[]>(API_PATHS.school.teacher.classStudents(id), compact({ schoolId }));
}

export function getTeacherClassStats(id: string, schoolId?: string): Promise<SchoolTeacherTeachingClassStats> {
  return get<SchoolTeacherTeachingClassStats>(API_PATHS.school.teacher.classStats(id), compact({ schoolId }));
}

export function getTeacherClassGradeDistribution(id: string, schoolId?: string): Promise<SchoolTeacherGradeDistribution> {
  return get<SchoolTeacherGradeDistribution>(API_PATHS.school.teacher.classGradeDistribution(id), compact({ schoolId }));
}

export function listTeacherClassAttendanceTrend(
  id: string,
  take: number,
  schoolId?: string
): Promise<SchoolTeacherAttendanceTrendItem[]> {
  return get<SchoolTeacherAttendanceTrendItem[]>(
    API_PATHS.school.teacher.classAttendanceTrend(id),
    compact({ take, schoolId })
  );
}

export function getTeacherClassStudentDetail(
  id: string,
  studentId: string,
  schoolId?: string
): Promise<SchoolTeacherStudentDetail> {
  return get<SchoolTeacherStudentDetail>(
    API_PATHS.school.teacher.classStudentDetail(id, studentId),
    compact({ schoolId })
  );
}

export function listTeacherExams(query: SchoolPageQuery): Promise<PageResult<SchoolTeacherExam>> {
  return get<PageResult<SchoolTeacherExam>>(API_PATHS.school.teacher.exams, compact({ ...query }));
}

export function listTeacherExamScores(examId: string, schoolId?: string): Promise<SchoolTeacherExamScore[]> {
  return get<SchoolTeacherExamScore[]>(API_PATHS.school.teacher.examScores(examId), compact({ schoolId }));
}

export function saveTeacherExamScores(input: SaveTeacherExamScoresInput): Promise<void> {
  return post<void>(API_PATHS.school.teacher.saveExamScores, { ...input, items: input.items });
}

export interface SchoolStudentAwardDiscipline {
  id: string;
  /** AWARD 奖励 / DISCIPLINE 处分 */
  recordType: string;
  code: string;
  title: string;
  reason: string;
  effectiveDate: string;
  /** 学生端只会看到 PUBLISHED / REVOKED */
  status: string;
  revision: number;
  publishedAt?: string | null;
  revokedAt?: string | null;
}

export interface SchoolStudentAwardAction {
  /** PUBLISH 发布 / REVOKE 撤销 */
  actionType: string;
  revision: number;
  reason?: string | null;
  createdAt: string;
}

export interface SchoolStudentAcademicChange {
  id: string;
  /** SUSPEND 休学 / RESUME 复学 / WITHDRAW 退学 / TRANSFER 转班 */
  changeType: string;
  oldStatus: string;
  newStatus: string;
  oldClassId: string;
  newClassId?: string | null;
  reason: string;
  /** PENDING / APPROVED / REJECTED / CANCELLED */
  status: string;
  createdAt: string;
  reviewedAt?: string | null;
  reviewComment?: string | null;
}

/** 奖惩记录类型：服务端只认这两个值，传其他值会被拒。 */
export const SCHOOL_AWARD_RECORD_TYPES = {
  award: 'AWARD',
  discipline: 'DISCIPLINE',
} as const;

export const SCHOOL_AWARD_RECORD_TYPE_TEXT: Record<string, string> = {
  [SCHOOL_AWARD_RECORD_TYPES.award]: '奖励',
  [SCHOOL_AWARD_RECORD_TYPES.discipline]: '处分',
};

/** 学生侧奖惩状态。草稿与取消对学生不可见。 */
export const SCHOOL_AWARD_STATUS = {
  published: 'PUBLISHED',
  revoked: 'REVOKED',
} as const;

export const SCHOOL_AWARD_STATUS_TEXT: Record<string, string> = {
  [SCHOOL_AWARD_STATUS.published]: '已发布',
  [SCHOOL_AWARD_STATUS.revoked]: '已撤销',
};

export const SCHOOL_AWARD_ACTION_TEXT: Record<string, string> = {
  PUBLISH: '发布',
  REVOKE: '撤销',
};

/** 学籍异动类型。 */
export const SCHOOL_CHANGE_TYPES = {
  suspend: 'SUSPEND',
  resume: 'RESUME',
  withdraw: 'WITHDRAW',
  transfer: 'TRANSFER',
} as const;

export const SCHOOL_CHANGE_TYPE_TEXT: Record<string, string> = {
  [SCHOOL_CHANGE_TYPES.suspend]: '休学',
  [SCHOOL_CHANGE_TYPES.resume]: '复学',
  [SCHOOL_CHANGE_TYPES.withdraw]: '退学',
  [SCHOOL_CHANGE_TYPES.transfer]: '转班',
};

export const SCHOOL_CHANGE_STATUS = {
  pending: 'PENDING',
  approved: 'APPROVED',
  rejected: 'REJECTED',
  cancelled: 'CANCELLED',
} as const;

export const SCHOOL_CHANGE_STATUS_TEXT: Record<string, string> = {
  [SCHOOL_CHANGE_STATUS.pending]: '待审核',
  [SCHOOL_CHANGE_STATUS.approved]: '已通过',
  [SCHOOL_CHANGE_STATUS.rejected]: '已驳回',
  [SCHOOL_CHANGE_STATUS.cancelled]: '已撤销',
};

/** 学籍状态：异动前后对比用，与 Core 的 student.status 同一套取值。 */
export const SCHOOL_STUDENT_STATUS_TEXT: Record<string, string> = {
  ACTIVE: '在读',
  SUSPENDED: '休学',
  WITHDRAWN: '退学',
  GRADUATED: '毕业',
};

export function listStudentAwardDisciplines(
  query: SchoolPageQuery & { recordType?: string }
): Promise<PageResult<SchoolStudentAwardDiscipline>> {
  return get<PageResult<SchoolStudentAwardDiscipline>>(API_PATHS.school.student.awardDisciplines, compact({ ...query }));
}

export function getStudentAwardDiscipline(id: string, schoolId?: string): Promise<SchoolStudentAwardDiscipline> {
  return get<SchoolStudentAwardDiscipline>(API_PATHS.school.student.awardDiscipline(id), compact({ schoolId }));
}

export function listStudentAwardActions(id: string, schoolId?: string): Promise<SchoolStudentAwardAction[]> {
  return get<SchoolStudentAwardAction[]>(API_PATHS.school.student.awardActions(id), compact({ schoolId }));
}

export function listStudentAcademicChanges(
  query: SchoolPageQuery
): Promise<PageResult<SchoolStudentAcademicChange>> {
  return get<PageResult<SchoolStudentAcademicChange>>(API_PATHS.school.student.academicChanges, compact({ ...query }));
}

export function getStudentAcademicChange(id: string, schoolId?: string): Promise<SchoolStudentAcademicChange> {
  return get<SchoolStudentAcademicChange>(API_PATHS.school.student.academicChange(id), compact({ schoolId }));
}

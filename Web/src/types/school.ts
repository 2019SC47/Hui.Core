export interface SchoolIdentityDto {
  schoolId: string;
  schoolName: string;
  subjectType: 'STUDENT' | 'TEACHER' | string;
  subjectId: string;
  number: string;
  name: string;
}

export interface SchoolMeDto {
  identities: SchoolIdentityDto[];
}

export interface SchoolStudentDashboardDto {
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

export interface SchoolTeacherDashboardDto {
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

export interface SchoolPortalScheduleDto {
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

export interface SchoolStudentAwardDisciplineDto {
  id: string;
  recordType: 'AWARD' | 'DISCIPLINE' | string;
  code: string;
  title: string;
  reason: string;
  effectiveDate: string;
  status: string;
  revision: number;
  publishedAt?: string;
  revokedAt?: string;
}

export interface SchoolStudentAcademicChangeDto {
  id: string;
  changeType: string;
  oldStatus: string;
  newStatus: string;
  oldClassId: string;
  newClassId?: string;
  reason: string;
  status: string;
  createdAt: string;
  reviewedAt?: string;
  reviewComment?: string;
}

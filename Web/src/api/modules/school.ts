import http from '@/api/http';

import type { PageResult } from '@/types/api';
import type {
  SchoolMeDto,
  SchoolPortalScheduleDto,
  SchoolStudentAcademicChangeDto,
  SchoolStudentAwardDisciplineDto,
  SchoolStudentDashboardDto,
  SchoolTeacherDashboardDto,
} from '@/types/school';

/** 对齐 Core/modules/School 用户端 Controller（/api/v1/school） */

export async function getSchoolMe(): Promise<SchoolMeDto> {
  return await http.get<SchoolMeDto, SchoolMeDto>('/v1/school/me');
}

export async function getStudentDashboard(schoolId?: string): Promise<SchoolStudentDashboardDto> {
  return await http.get<SchoolStudentDashboardDto, SchoolStudentDashboardDto>('/v1/school/student/dashboard', {
    params: { schoolId },
  });
}

export async function getStudentSchedule(
  startDate: string,
  endDate: string,
  schoolId?: string,
): Promise<SchoolPortalScheduleDto[]> {
  return await http.get<SchoolPortalScheduleDto[], SchoolPortalScheduleDto[]>('/v1/school/student/schedule', {
    params: { startDate, endDate, schoolId },
  });
}

export async function getTeacherDashboard(schoolId?: string): Promise<SchoolTeacherDashboardDto> {
  return await http.get<SchoolTeacherDashboardDto, SchoolTeacherDashboardDto>('/v1/school/teacher/dashboard', {
    params: { schoolId },
  });
}

export async function getTeacherSchedule(
  startDate: string,
  endDate: string,
  schoolId?: string,
): Promise<SchoolPortalScheduleDto[]> {
  return await http.get<SchoolPortalScheduleDto[], SchoolPortalScheduleDto[]>('/v1/school/teacher/schedule', {
    params: { startDate, endDate, schoolId },
  });
}

export async function getStudentAwardDisciplines(
  schoolId?: string,
): Promise<PageResult<SchoolStudentAwardDisciplineDto>> {
  return await http.get<PageResult<SchoolStudentAwardDisciplineDto>, PageResult<SchoolStudentAwardDisciplineDto>>(
    '/v1/school/student/award-disciplines',
    { params: { schoolId } },
  );
}

export async function getStudentAcademicChanges(
  schoolId?: string,
): Promise<PageResult<SchoolStudentAcademicChangeDto>> {
  return await http.get<PageResult<SchoolStudentAcademicChangeDto>, PageResult<SchoolStudentAcademicChangeDto>>(
    '/v1/school/student/academic-changes',
    { params: { schoolId } },
  );
}

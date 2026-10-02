import http from '@/api/http';
import type { PageResult } from '@/types/api';
import type {
  OaProjectQuery,
  CreateOaProjectInput,
  OaProjectDto,
  UpdateOaProjectMembersInput,
  OaTaskQuery,
  CreateOaTaskInput,
  UpdateOaTaskInput,
  CompleteOaTaskInput,
  OaTaskDto,
} from '@/types/collaboration';

export function getProjects(query?: OaProjectQuery): Promise<PageResult<OaProjectDto>> {
  return http.get<PageResult<OaProjectDto>, PageResult<OaProjectDto>>('/v1/oa/projects', { params: query });
}

export function getProject(id: string): Promise<OaProjectDto> {
  return http.get<OaProjectDto, OaProjectDto>(`/v1/oa/projects/${id}`);
}

export function createProject(input: CreateOaProjectInput): Promise<string> {
  return http.post<string, string>('/v1/oa/projects', input);
}

export function updateProjectMembers(id: string, input: UpdateOaProjectMembersInput): Promise<void> {
  return http.put<void, void>(`/v1/oa/projects/${id}/members`, input);
}

export function getTasks(projectId: string, query?: OaTaskQuery): Promise<PageResult<OaTaskDto>> {
  return http.get<PageResult<OaTaskDto>, PageResult<OaTaskDto>>(`/v1/oa/projects/${projectId}/tasks`, { params: query });
}

export function createTask(projectId: string, input: CreateOaTaskInput): Promise<string> {
  return http.post<string, string>(`/v1/oa/projects/${projectId}/tasks`, input);
}

export function updateTask(projectId: string, id: string, input: UpdateOaTaskInput): Promise<void> {
  return http.put<void, void>(`/v1/oa/projects/${projectId}/tasks/${id}`, input);
}

export function completeTask(projectId: string, id: string, input: CompleteOaTaskInput): Promise<void> {
  return http.post<void, void>(`/v1/oa/projects/${projectId}/tasks/${id}/complete`, input);
}

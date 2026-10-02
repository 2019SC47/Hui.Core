export interface OaProjectQuery {
  keyword?: string;
  status?: string;
  pageIndex?: number;
  pageSize?: number;
}

export interface CreateOaProjectInput {
  code: string;
  name: string;
  startDate?: string;
  endDate?: string;
  memberUserIds?: string[];
}

export interface OaProjectMemberDto {
  userId: string;
  role: string;
}

export interface OaProjectDto {
  id: string;
  code: string;
  name: string;
  ownerUserId: string;
  status: string;
  startDate?: string;
  endDate?: string;
  revision: number;
  createdAt: string;
  members: OaProjectMemberDto[];
}

export interface UpdateOaProjectMembersInput {
  expectedRevision: number;
  memberUserIds: string[];
}

export interface OaTaskQuery {
  status?: string;
  assigneeUserId?: string;
  pageIndex?: number;
  pageSize?: number;
}

export interface CreateOaTaskInput {
  parentId?: string;
  title: string;
  description?: string;
  assigneeUserId?: string;
  dueAt?: string;
}

export interface UpdateOaTaskInput {
  expectedRevision: number;
  parentId?: string;
  title: string;
  description?: string;
  assigneeUserId?: string;
  dueAt?: string;
}

export interface CompleteOaTaskInput {
  commandId: string;
  expectedRevision: number;
}

export interface OaTaskDto {
  id: string;
  projectId: string;
  parentId?: string;
  title: string;
  description?: string;
  assigneeUserId?: string;
  dueAt?: string;
  status: string;
  revision: number;
  createdBy: string;
  createdAt: string;
  completedBy?: string;
  completedAt?: string;
}

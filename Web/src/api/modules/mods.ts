import http from '@/api/http';
import type { PageResult } from '@/types/api';

export type ModCategory = 'data' | 'texture' | 'tweak' | 'total_conversion' | 'other';

export const modCategories: { value: ModCategory; label: string }[] = [
  { value: 'data', label: '数据' },
  { value: 'texture', label: '贴图' },
  { value: 'tweak', label: '参数调整' },
  { value: 'total_conversion', label: '完整转换' },
  { value: 'other', label: '其他' },
];

export const modAllowedExtensions = ['.zip', '.json', '.png', '.jpg', '.jpeg'];

export const modStatusText = (status: number) =>
  status === 0 ? '草稿' : status === 1 ? '已发布' : status === 2 ? '已下架' : '未知状态';

export interface ModSummary {
  id: string;
  gameId: string;
  gameName: string;
  authorId: string;
  authorName: string;
  modIdentifier: string;
  title: string;
  summary: string | null;
  cover: string | null;
  category: ModCategory;
  tags: string | null;
  license: string;
  apiVersion: number;
  status: number;
  currentVersionStr: string | null;
  downloadCount: number;
  subscriptionCount: number;
  isSubscribed: boolean;
  createdAt: string;
  updatedAt: string | null;
}

export interface ModVersion {
  id: string;
  modId: string;
  versionStr: string;
  versionCode: number;
  gameVersionRange: string | null;
  storageFileId: string;
  fileName: string;
  fileSize: number;
  changelog: string | null;
  status: number;
  downloadUrl: string;
  createdAt: string;
}

export interface ModDetail extends ModSummary {
  description: string | null;
  versions: ModVersion[];
}

export interface ModEditInput {
  title: string;
  summary: string | null;
  description: string | null;
  cover: string | null;
  category: ModCategory;
  tags: string | null;
  license: string;
}

export interface ModCreateInput extends ModEditInput {
  gameId: string;
  modIdentifier: string;
}

export interface ModVersionInput {
  versionStr: string;
  gameVersionRange: string | null;
  storageFileId: string;
  changelog: string | null;
}

export const getMods = (params: {
  pageIndex: number;
  pageSize: number;
  gameId?: string;
  category?: string;
  keyword?: string;
  sortBy?: string;
}) => http.get<PageResult<ModSummary>, PageResult<ModSummary>>('/v1/mods', { params });

export const getMyMods = (params: { pageIndex: number; pageSize: number }) =>
  http.get<PageResult<ModSummary>, PageResult<ModSummary>>('/v1/mods/mine', { params });

export const getMod = (id: string) =>
  http.get<ModDetail, ModDetail>(`/v1/mods/${id}`);

export const createMod = (input: ModCreateInput) =>
  http.post<string, string>('/v1/mods', input);

export const updateMod = (id: string, input: ModEditInput) =>
  http.put<void, void>(`/v1/mods/${id}`, input);

export const createModVersion = (id: string, input: ModVersionInput) =>
  http.post<string, string>(`/v1/mods/${id}/versions`, input);

export const publishMod = (id: string) =>
  http.post<void, void>(`/v1/mods/${id}/publish`);

export const subscribeMod = (id: string) =>
  http.post<void, void>(`/v1/mods/${id}/subscribe`);

export const unsubscribeMod = (id: string) =>
  http.delete<void, void>(`/v1/mods/${id}/subscribe`);

export const downloadModVersion = (id: string, versionId: string) =>
  http.get<Blob, Blob>(`/v1/mods/${id}/versions/${versionId}/download`, { responseType: 'blob' });

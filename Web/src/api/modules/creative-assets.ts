import http from '@/api/http';
import type { PageResult } from '@/types/api';

export type AssetCategory = 'image' | 'audio' | 'model' | 'texture' | 'doc' | 'other';
export type AssetLicense = 'proprietary' | 'cc0' | 'cc_by' | 'cc_by_nc' | 'cc_by_sa';
export type AssetVisibility = 'private' | 'public';

export interface AssetSummary {
  id: string;
  ownerUserId: string;
  ownerName: string;
  category: AssetCategory;
  title: string;
  description: string | null;
  tags: string | null;
  visibility: AssetVisibility;
  licenseType: AssetLicense;
  status: number;
  downloadCount: number;
  latestVersionNumber: number;
  createdAt: string;
}

export interface AssetVersion {
  id: string;
  assetId: string;
  versionNumber: number;
  storageFileId: string;
  fileName: string;
  fileSize: number;
  contentType: string | null;
  changeLog: string | null;
  createdAt: string;
}

export interface AssetDetail extends Omit<AssetSummary, 'latestVersionNumber'> {
  versions: AssetVersion[];
}

export interface AssetInput {
  title: string;
  description: string | null;
  tags: string | null;
  visibility: AssetVisibility;
  licenseType: AssetLicense;
}

export interface AssetCreateInput extends AssetInput {
  category: AssetCategory;
}

export interface AssetProjectItem {
  id: string;
  projectId: string;
  assetId: string;
  assetTitle: string;
  assetVersionId: string;
  versionNumber: number;
  fileName: string;
  fileSize: number;
  purpose: string | null;
  createdAt: string;
}

export interface AssetProject {
  id: string;
  ownerUserId: string;
  name: string;
  description: string | null;
  createdAt: string;
  items: AssetProjectItem[];
}

export const assetCategories: { value: AssetCategory; label: string }[] = [
  { value: 'image', label: '图片' },
  { value: 'audio', label: '音频' },
  { value: 'model', label: '模型' },
  { value: 'texture', label: '贴图' },
  { value: 'doc', label: '文档' },
  { value: 'other', label: '其他' },
];

export const assetLicenses: { value: AssetLicense; label: string }[] = [
  { value: 'proprietary', label: '保留全部权利' },
  { value: 'cc0', label: 'CC0' },
  { value: 'cc_by', label: 'CC BY' },
  { value: 'cc_by_nc', label: 'CC BY-NC' },
  { value: 'cc_by_sa', label: 'CC BY-SA' },
];

export function formatAssetSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1048576).toFixed(1)} MB`;
}

export function assetStatusName(status: number): string {
  return status === 0 ? '草稿' : status === 1 ? '已发布' : status === 2 ? '已下架' : '未知状态';
}

export const getPublicAssets = (params: {
  pageIndex: number; pageSize: number; category?: string; licenseType?: string; keyword?: string;
}) => http.get<PageResult<AssetSummary>, PageResult<AssetSummary>>('/v1/creative-assets', { params });

export const getMyAssets = (params: { pageIndex: number; pageSize: number }) =>
  http.get<PageResult<AssetSummary>, PageResult<AssetSummary>>('/v1/creative-assets/mine', { params });

export const getAsset = (id: string) =>
  http.get<AssetDetail, AssetDetail>(`/v1/creative-assets/${id}`);

export const createAsset = (input: AssetCreateInput) =>
  http.post<{ id: string }, { id: string }>('/v1/creative-assets', input);

export const updateAsset = (id: string, input: AssetInput) =>
  http.put<void, void>(`/v1/creative-assets/${id}`, input);

export const createAssetVersion = (id: string, storageFileId: string, changeLog: string) =>
  http.post<{ versionId: string }, { versionId: string }>(`/v1/creative-assets/${id}/versions`, { storageFileId, changeLog });

export const publishAsset = (id: string) =>
  http.post<void, void>(`/v1/creative-assets/${id}/publish`);

export const downloadAssetVersion = (assetId: string, versionId: string) =>
  http.get<Blob, Blob>(`/v1/creative-assets/${assetId}/versions/${versionId}/download`, {
    responseType: 'blob',
  });

export const getMyAssetProjects = () =>
  http.get<AssetProject[], AssetProject[]>('/v1/creative-asset-projects/mine');

export const getAssetProject = (id: string) =>
  http.get<AssetProject, AssetProject>(`/v1/creative-asset-projects/${id}`);

export const createAssetProject = (name: string, description: string | null) =>
  http.post<{ id: string }, { id: string }>('/v1/creative-asset-projects', { name, description });

export const addAssetProjectItem = (projectId: string, assetId: string, assetVersionId: string, purpose: string) =>
  http.post<void, void>(`/v1/creative-asset-projects/${projectId}/items`, { assetId, assetVersionId, purpose });

export const removeAssetProjectItem = (projectId: string, itemId: string) =>
  http.delete<void, void>(`/v1/creative-asset-projects/${projectId}/items/${itemId}`);

export const getAssetCategories = () =>
  http.get<string[], string[]>('/v1/creative-assets/categories');

export const getAssetLicenses = () =>
  http.get<string[], string[]>('/v1/creative-assets/licenses');

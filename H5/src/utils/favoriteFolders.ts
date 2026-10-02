/**
 * 收藏归属（把内容归入哪些收藏夹）的纯逻辑：回显集合与勾选集合的一致性、提交前的增删差异。
 * 对齐 Core：必须先收藏才能归入，重复归入幂等，取消归入直接删除关联；这些判定都交给服务端，
 * 前端只按响应收敛界面，不预判「必须先收藏」。
 */

/** 收藏夹里本模块用到的字段 */
export interface FolderRef {
  id: string;
}

/**
 * 回显初始勾选：by-content 返回的文件夹 id 与当前可见收藏夹取交集。
 * 交集保证「回显与勾选一致」——by-content 里指向已删除/不可见收藏夹的 id 不渲染成勾选项，
 * 可见但内容未归入的收藏夹保持未勾，不会出现界面上勾了但服务端没有的状态。
 */
export function initialCheckedFolderIds(folders: FolderRef[], byContentIds: string[]): Set<string> {
  const visible = new Set(folders.map((folder) => folder.id));
  return new Set(byContentIds.filter((id) => visible.has(id)));
}

/** 归入差异：desired 相对 original 新增的要归入、移除的要取消归入，顺序稳定便于逐条应用 */
export interface FolderSyncPlan {
  add: string[];
  remove: string[];
}

export function planFolderSync(originalChecked: Set<string>, desiredChecked: Set<string>): FolderSyncPlan {
  const add: string[] = [];
  const remove: string[] = [];
  desiredChecked.forEach((id) => {
    if (!originalChecked.has(id)) add.push(id);
  });
  originalChecked.forEach((id) => {
    if (!desiredChecked.has(id)) remove.push(id);
  });
  return { add, remove };
}

/** 基于当前勾选集合得到勾选/取消后的新集合，返回新 Set 便于不可变更新驱动视图 */
export function toggleFolderChecked(current: Set<string>, folderId: string, checked: boolean): Set<string> {
  const next = new Set(current);
  if (checked) {
    next.add(folderId);
  } else {
    next.delete(folderId);
  }
  return next;
}

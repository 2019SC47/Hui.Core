/**
 * 收藏归入文件夹的勾选收敛逻辑。
 *
 * 详情页的「收进夹」浮层要同时服务两端：打开时用 by-content 拉到的归属文件夹回显勾选项，
 * 关闭时只对相对初始状态的差异发增删请求。这里放纯计算，界面层只负责渲染和调接口。
 */

export interface SelectableFolder {
  id: string;
}

/**
 * 初始勾选：以服务端 by-content 为准，但只保留当前仍存在的文件夹。
 * 收藏夹可能在别处被删除，by-content 理论上不会回已删夹，这里做交集是防止界面出现勾选了却看不到的幽灵项。
 */
export function buildInitialSelection(folders: SelectableFolder[], serverFolderIds: string[]): Set<string> {
  const existing = new Set(folders.map((folder) => folder.id));

  return new Set(serverFolderIds.filter((id) => existing.has(id)));
}

/** 相对初始勾选算出要新增和要移除的文件夹，顺序稳定按传入的 folders 顺序，减少无意义抖动。 */
export function diffSelection(
  orderedFolderIds: string[],
  initial: Set<string>,
  current: Set<string>
): { added: string[]; removed: string[] } {
  const added: string[] = [];
  const removed: string[] = [];

  for (const id of orderedFolderIds) {
    const was = initial.has(id);
    const now = current.has(id);
    if (!was && now) {
      added.push(id);
    } else if (was && !now) {
      removed.push(id);
    }
  }

  return { added, removed };
}

/** 回显一致性校验：服务端给了归属、但界面勾选必须与之等价（限定在可见文件夹范围内）。 */
export function selectionMatchesServer(
  folders: SelectableFolder[],
  serverFolderIds: string[],
  current: Set<string>
): boolean {
  const expected = buildInitialSelection(folders, serverFolderIds);
  if (expected.size !== current.size) {
    return false;
  }

  for (const id of expected) {
    if (!current.has(id)) {
      return false;
    }
  }

  return true;
}

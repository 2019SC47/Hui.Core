import type { ForumBoardTreeDto } from '@/types/forum';

export interface BoardOption {
  id: string;
  name: string;
}

/** 分类树深度优先展开，子版块带父级路径，便于移动端一行展示 */
export function flattenBoards(nodes: ForumBoardTreeDto[], parentPath = ''): BoardOption[] {
  const options: BoardOption[] = [];
  for (const node of nodes) {
    const name = parentPath ? `${parentPath} / ${node.name}` : node.name;
    options.push({ id: node.id, name });
    options.push(...flattenBoards(node.children ?? [], name));
  }
  return options;
}

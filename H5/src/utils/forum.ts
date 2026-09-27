import type { ForumBoardTreeDto } from '@/types/forum';

export interface BoardOption {
  id: string;
  name: string;
  topicCount: number;
  replyCount: number;
  /** 匿名时为 null，登录时 Core 下发真实订阅态 */
  subscribed: boolean | null;
}

/** 分类树深度优先展开，子版块带父级路径，便于移动端一行展示 */
export function flattenBoards(nodes: ForumBoardTreeDto[], parentPath = ''): BoardOption[] {
  const options: BoardOption[] = [];
  for (const node of nodes) {
    const name = parentPath ? `${parentPath} / ${node.name}` : node.name;
    options.push({
      id: node.id,
      name,
      topicCount: node.topicCount,
      replyCount: node.replyCount,
      subscribed: node.subscribed,
    });
    options.push(...flattenBoards(node.children ?? [], name));
  }
  return options;
}

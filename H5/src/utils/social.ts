import type { ContactGroupDto, FriendDto, SocialUserDto } from '@/types/social';

/**
 * 与 Core 保持一致的 Social 常量与纯逻辑。数值来源：
 * - 申请状态 `FriendRequestStatus`（Domain.Shared/FriendRequestStatus.cs）：0 待处理、1 已接受、2 已拒绝
 * - 分组名与好友名文案对齐 `SocialService.SaveGroupAsync` / `SendRequestAsync` 的 UserFriendlyException
 * - 好友 PUT 为两列整体覆盖（SocialService.cs UpdateFriendAsync），弹层里缺的字段必须原值回填
 */

/** 服务端 FriendRequestStatus 是 const short，不是枚举名，客户端按数值判定 */
export const FRIEND_REQUEST_STATUS = {
  pending: 0,
  accepted: 1,
  rejected: 2,
} as const;

export const FRIEND_REQUEST_STATUS_TEXT: Record<number, string> = {
  [FRIEND_REQUEST_STATUS.pending]: '待处理',
  [FRIEND_REQUEST_STATUS.accepted]: '已接受',
  [FRIEND_REQUEST_STATUS.rejected]: '已拒绝',
};

/** 未分组不是一个分组 ID，用固定档位值表示，避免和真实 Guid 撞车 */
export const UNGROUPED_KEY = 'ungrouped';

/** 分组名服务端没有长度上限，20 是与 UniApp 端一致的输入习惯约束，仅作为表单 maxlength */
export const GROUP_NAME_MAX = 20;

/** 好友展示名口径：备注优先，其次昵称/名字，最后账号 */
export function friendDisplayName(
  friend: Pick<FriendDto, 'remark' | 'nickname' | 'name' | 'account'>,
): string {
  return friend.remark || friend.nickname || friend.name || friend.account || '社区用户';
}

/** 分组档位 key → 好友分页参数；不筛选时两个可选参数都必须整个省略 */
export function friendFilterParams(key: string): { groupId?: string; ungrouped?: boolean } {
  if (key === UNGROUPED_KEY) {
    return { ungrouped: true };
  }
  return key ? { groupId: key } : {};
}

export interface GroupFilterChip {
  key: string;
  name: string;
  /** 「全部」没有计数，null 表示不展示，不能拿 0 冒充 */
  count: number | null;
}

/** 好友页顶部的筛选档位：全部 / 未分组（服务端计数）/ 各分组（内联计数），一律不客户端数 */
export function groupFilterChips(groups: readonly ContactGroupDto[], ungroupedCount: number): GroupFilterChip[] {
  return [
    { key: '', name: '全部', count: null },
    { key: UNGROUPED_KEY, name: '未分组', count: ungroupedCount },
    ...groups.map((group) => ({ key: group.id, name: group.name, count: group.friendCount })),
  ];
}

/** 好友列表里显示分组名；分组被别的页面删掉后返回空串，不显示悬空 ID */
export function groupNameOf(groups: readonly ContactGroupDto[], groupId?: string | null): string {
  if (!groupId) {
    return '';
  }
  return groups.find((group) => group.id === groupId)?.name ?? '';
}

/** 新建分组的默认排序值：排到最后，避免和已有分组挤在同一个值上（服务端按 sort、name 升序） */
export function nextGroupSort(groups: readonly ContactGroupDto[]): number {
  return groups.reduce((max, group) => Math.max(max, group.sort), 0) + 10;
}

/**
 * 分组表单校验，返回可直接提示的文案，空串表示通过。
 * 空名与重名的文案与 Core SaveGroupAsync 的 UserFriendlyException 逐字一致，
 * 客户端提前拦住和后端拒绝掉用户看到同一句话；重名按当前列表即时判，服务端仍会最终裁决。
 */
export function groupFormError(
  name: string,
  groups: readonly ContactGroupDto[],
  editingId?: string | null,
): string {
  const trimmed = name.trim();
  if (!trimmed) {
    return '分组名称不能为空。';
  }
  if (trimmed.length > GROUP_NAME_MAX) {
    return `分组名称最多 ${GROUP_NAME_MAX} 个字符。`;
  }
  if (groups.some((group) => group.name === trimmed && group.id !== editingId)) {
    return '分组名称已存在。';
  }
  return '';
}

/** 待处理申请数：received 是不分页全量列表，客户端只做数值判定，不拉全量好友 */
export function pendingRequestCount(
  requests: readonly { status: number }[],
): number {
  return requests.filter((request) => request.status === FRIEND_REQUEST_STATUS.pending).length;
}

/**
 * 个人主页「更多」里的好友动作：Core 的 state 接口只回 isFriend，
 * 是否已发过申请无法查询，所以未成为好友时始终给发起入口，重复提交交给服务端报错文案。
 */
export function profileFriendActions(isFriend: boolean): { key: 'add' | 'remove'; name: string }[] {
  return isFriend
    ? [{ key: 'remove', name: '删除好友' }]
    : [{ key: 'add', name: '加好友' }];
}

/** 找人页的展示名口径：昵称、名字、账号依次回退，与 Social 各列表行一致 */
export function socialUserDisplayName(
  user: Pick<SocialUserDto, 'nickname' | 'name' | 'account'>,
): string {
  return user.nickname || user.name || user.account || '社区用户';
}

/**
 * 行内关注按钮四级文案（老项目 follow_txt 口径）：互相关注 / 已关注 / 被关注 / 关注。
 * 服务端关注幂等、取关只删已有关系，所以四种状态都可以直接把当前关系再提交一次 toggle。
 */
export function followActionText(isFollowing: boolean, isFollowedBy: boolean): string {
  if (isFollowing && isFollowedBy) {
    return '互相关注';
  }
  if (isFollowing) {
    return '已关注';
  }
  if (isFollowedBy) {
    return '被关注';
  }
  return '关注';
}

/**
 * 找人页「加好友」按钮文案，空串表示不渲染（已是好友）。
 * Core 的搜索行只内联 isFriend，待处理申请查不到：requestSent 是本次页面内成功发送后的本地标记，
 * 只用于防连点与给出反馈，跨页面去重仍由服务端「双方已有待处理的好友申请」兜底。
 */
export function findAddFriendText(isFriend: boolean, requestSent: boolean): string {
  if (isFriend) {
    return '';
  }
  return requestSent ? '已申请' : '加好友';
}

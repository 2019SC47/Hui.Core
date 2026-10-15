import { toFileUrl } from './format';
/** 圈子列表 / 成员列表与话题同一套 (时间, Id) 双键游标口径，键名不同；编解码复用 utils/topic 的通用实现 */

export const CIRCLE_CURSOR_KEYS = ['beforeCreatedAt', 'beforeId'] as const;
export const CIRCLE_MEMBER_CURSOR_KEYS = ['beforeJoinedAt', 'beforeUserId'] as const;
export const CIRCLE_PAGE_SIZE = 20;

/** 圈子头像/封面与话题封面同一文件代理入口 */
export function circleCoverUrl(fileId?: string | null): string {
  return toFileUrl(fileId ? `/api/v1/storage/files/${fileId}/content` : '');
}

/** public 任何人可见；unlisted 有链接可见、不进公共列表；private 仅成员 */
export const CIRCLE_VISIBILITY_TEXT: Record<string, string> = {
  public: '公开',
  unlisted: '不公开列出',
  private: '私有',
};

/** open 直接加；application 需申请等圈主审；invite 只能受邀 */
export const CIRCLE_JOIN_POLICY_TEXT: Record<string, string> = {
  open: '直接加入',
  application: '需申请审核',
  invite: '仅受邀加入',
};

export const CIRCLE_ROLE_TEXT: Record<string, string> = {
  owner: '圈主',
  admin: '管理员',
  moderator: '协管',
  member: '成员',
};

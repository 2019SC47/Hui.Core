/** 与 Core/modules/Topic 用户端 Controller（/api/v2/topics）一一对应；治理与绑定写入由四类内容自己的保存接口承担 */

export interface TopicDto {
  id: string;
  /** Core 只在编辑与「我的话题」判断里暴露创建人，没有显示名 */
  creatorUserId: string;
  code: string;
  name: string;
  description: string | null;
  /** 公开文件的 Id，取图走 /api/v1/storage/files/{id}/content */
  coverFileId: string | null;
  /** active / disabled；列表与详情只出 active，disabled 的话题读不到 */
  status: string;
  followerCount: number;
  /** 绑定成功才 +1，统计的是绑定关系数而非可播内容数 */
  contentCount: number;
  /** 每次修改 +1，PUT 必须回传 expectedRevision */
  revision: number;
  /** 未登录恒 false */
  followed: boolean;
  createdAt: string;
  updatedAt: string | null;
}

/** 游标是 (created_at, id) 双键，没有 totalCount，是否还有下一页只看 hasMore */
export interface TopicCursorResultDto {
  items: TopicDto[];
  nextBeforeCreatedAt: string | null;
  nextBeforeId: string | null;
  hasMore: boolean;
}

export interface TopicContentDto {
  /** blog.post / forum.topic / space.post / video */
  targetType: string;
  targetId: string;
  /** 动态（space.post）没有标题，只有被截断到 240 字的正文 */
  title: string | null;
  summary: string | null;
  /** 已是可直接渲染的 URL；论坛主题与动态没有封面 */
  cover: string | null;
  authorId: string;
  contentCreatedAt: string;
  /** 绑定时间：游标与排序都按它走，不是内容本身的发布时间 */
  boundAt: string;
}

/** 三键游标 (boundAt, targetType, targetId)，服务端要求三者同时给或同时不给 */
export interface TopicContentCursorResultDto {
  items: TopicContentDto[];
  nextBeforeBoundAt: string | null;
  nextBeforeTargetType: string | null;
  nextBeforeTargetId: string | null;
  hasMore: boolean;
}

/** 内容详情里回填的话题摘要，对齐 Core TopicBriefDto（只有 Id/Name/Code） */
export interface TopicBriefDto {
  id: string;
  name: string;
  code: string;
}

/** POST /v2/topics：Code 建了就改不了，只能新建 */
export interface CreateTopicInput {
  code: string;
  name: string;
  description?: string;
  coverFileId?: string;
}

/** PUT /v2/topics/{id}：只有创建人本人、且话题仍是 active 时改得动 */
export interface UpdateTopicInput {
  name: string;
  description?: string;
  coverFileId?: string;
  expectedRevision: number;
}

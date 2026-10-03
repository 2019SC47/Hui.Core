/**
 * 对齐 Core/modules/Topic（`/api/v2/topics`，TOPIC0）。
 * 游标分页没有 totalCount：列表用 (createdAt,id) 双键，内容流用 (boundAt,targetType,targetId) 三键。
 */

export interface TopicDto {
  id: string;
  creatorUserId: string;
  code: string;
  name: string;
  description: string | null;
  /** 是 Storage 文件 ID，不是可直接渲染的 URL；列表不拿它当封面图 */
  coverFileId: string | null;
  /** active / disabled，用户端只出 active */
  status: string;
  followerCount: number;
  contentCount: number;
  /** 乐观锁版本，修改话题必须回传当前值 */
  revision: number;
  /** 登录时 Core 按 viewer 回填；匿名恒为 false */
  followed: boolean;
  createdAt: string;
  updatedAt: string | null;
}

/** 话题列表页的一页：NextBefore* 由服务端给出，客户端原样回传；HasMore 为 false 时两个游标都是 null */
export interface TopicCursorResultDto {
  items: TopicDto[];
  nextBeforeCreatedAt: string | null;
  nextBeforeId: string | null;
  hasMore: boolean;
}

/**
 * 话题内容流条目。targetType 取值 `blog.post / forum.topic / space.post / video`（TopicBindingTargetTypes）。
 * 没有 authorName：作者信息由 AuthorLine 走批量用户接口补齐。
 */
export interface TopicContentDto {
  targetType: string;
  targetId: string;
  title: string | null;
  summary: string | null;
  cover: string | null;
  authorId: string;
  contentCreatedAt: string;
  boundAt: string;
}

/** 内容流一页：三游标必须同时回传，Core 不接受只给一部分 */
export interface TopicContentCursorResultDto {
  items: TopicContentDto[];
  nextBeforeBoundAt: string | null;
  nextBeforeTargetType: string | null;
  nextBeforeTargetId: string | null;
  hasMore: boolean;
}

export interface TopicListQueryInput {
  keyword?: string;
  followedOnly?: boolean;
  beforeCreatedAt?: string;
  beforeId?: string;
  limit?: number;
}

export interface TopicContentQueryInput {
  beforeBoundAt?: string;
  beforeTargetType?: string;
  beforeTargetId?: string;
  limit?: number;
}

export interface CreateTopicInput {
  code: string;
  name: string;
  description?: string | null;
  coverFileId?: string | null;
}

/** 修改没有 code：Core 只更新名称 / 说明 / 封面，并以 ExpectedRevision 做乐观锁 */
export interface UpdateTopicInput {
  name: string;
  description?: string | null;
  coverFileId?: string | null;
  expectedRevision: number;
}

/** 已选话题的最小形状，供编辑页与选择器传递；只用于界面，不直接当接口入参 */
export interface TopicBrief {
  id: string;
  name: string;
}
/**
 * 话题集群的纯逻辑，取值全部对齐 Core/modules/Topic：
 * - TopicLimits.MaxTopicsPerTarget = 10，MaxNameLength = 100，MaxDescriptionLength = 1000；
 * - Code 正则来自 TopicService.NormalizeCode；
 * - targetType 词表来自 TopicBindingTargetTypes。
 */

import type { RouteLocationRaw } from 'vue-router';

import { contentTypeLabel, detailTarget } from './activity';

export const TOPIC_MAX_PER_CONTENT = 10;
export const TOPIC_MAX_PAGE_SIZE = 50;
export const TOPIC_NAME_MAX_LENGTH = 100;
export const TOPIC_DESCRIPTION_MAX_LENGTH = 1000;
export const TOPIC_CODE_PATTERN = /^[a-z0-9][a-z0-9_-]{1,63}$/;

/**
 * 话题绑定目标类型 → 详情页 contentType 词表。
 * 路由表只保留 utils/activity.ts 一份，这里只做词表翻译，不另立一套路由映射。
 */
const TARGET_TO_CONTENT: Record<string, string> = {
  'blog.post': 'blog',
  'forum.topic': 'forum',
  'space.post': 'space',
  video: 'video',
};

const CONTENT_ICON: Record<string, string> = {
  blog: 'icon-neirongxiezuo',
  forum: 'icon-pinglun',
  space: 'icon-dongtai',
  video: 'icon-shipin',
};

/** `forum.topic` 是论坛主题（跳 topic-detail），与话题本身不是一回事 */
export function topicContentViewType(targetType: string): string | null {
  return TARGET_TO_CONTENT[targetType] ?? null;
}

/** 拿不到承接页就不渲染成可点击行 */
export function topicContentTarget(targetType: string, targetId: string): RouteLocationRaw | null {
  const contentType = topicContentViewType(targetType);
  return contentType ? detailTarget(contentType, targetId) : null;
}

export function topicContentLabel(targetType: string): string {
  const contentType = topicContentViewType(targetType);
  return contentType ? contentTypeLabel(contentType) : '内容';
}

export function topicContentIcon(targetType: string): string {
  const contentType = topicContentViewType(targetType);
  return (contentType ? CONTENT_ICON[contentType] : '') || 'icon-chakan';
}

/** 去空、去重并压到服务端上限：Core 超过 10 个直接抛「单个内容最多绑定 10 个 Topic。」 */
export function normalizeTopicIds(ids: readonly string[]): string[] {
  const unique = [...new Set(ids.map((id) => id.trim()).filter(Boolean))];
  return unique.slice(0, TOPIC_MAX_PER_CONTENT);
}

/** 内容流条目的标题：动态只有摘要，博客有标题 + 摘要 */
export function topicContentTitle(item: { title?: string | null; summary?: string | null }): string {
  return item.title?.trim() || item.summary?.trim() || '未命名内容';
}

export function topicContentSummary(item: { title?: string | null; summary?: string | null }): string {
  return item.title?.trim() ? item.summary?.trim() || '' : '';
}

/** 编码合法性前置提示，与 Core 正则同口径；实际判定仍以服务端为准 */
export function topicCodeValid(code: string): boolean {
  return TOPIC_CODE_PATTERN.test(code.trim().toLowerCase());
}
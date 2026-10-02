import type { PageResult } from '@/types/api';
import type { PodcastDto, PodcastEpisodeDto } from '@/types/podcast';

/**
 * 播客创作端的纯逻辑，口径逐条对齐 Core/modules/Podcast 源码，与 UniApp 端
 * utils/podcast-admin.ts 同一结论；只放无 DOM / 无请求依赖的部分，便于 Node 直测。
 */

/**
 * Core 的 PodcastStatuses 有 Draft(0) / Published(1) / Hidden(2)，
 * 但 PodcastService.ValidateStatus（PodcastService.cs:314-318）只放行 Draft 与 Published，
 * 其余抛「播客状态无效。」；专辑与单集共用这条校验，界面只暴露两个取值。
 */
export const PODCAST_STATUS = {
  draft: 0,
  published: 1,
} as const;

/** 字符串上限与 Core 的 StringLength 同口径（SavePodcastInput / SavePodcastEpisodeInput）。 */
export const TITLE_MAX_LENGTH = 200;
export const URL_MAX_LENGTH = 1024;
/** 简介在服务端没有 StringLength，这里只按输入体验设上限，不是服务端约束。 */
export const DESCRIPTION_MAX_LENGTH = 2000;

export interface PodcastStatusOption {
  value: number;
  label: string;
  hint: string;
}

/**
 * 状态选项文案按服务端真实副作用写：
 * 列表与详情固定过滤 Status == Published（PodcastService.cs:36、72-73），草稿只有作者本人能读到。
 */
export const PODCAST_STATUS_OPTIONS: PodcastStatusOption[] = [
  { value: PODCAST_STATUS.draft, label: '草稿', hint: '只有你自己能打开，不出现在全站播客里' },
  { value: PODCAST_STATUS.published, label: '已发布', hint: '所有人都能搜到、播放并订阅' },
];

/** 未分类在服务端就是 null（PodcastDto.CategoryId 可空），不能造假分类 Id。 */
export const NO_CATEGORY_ID = '';

/**
 * PodcastDto / PodcastEpisodeDto 都不回 status，编辑既有数据时读不到真实状态，
 * 而 SaveAsync 是整列覆盖且服务端入参默认 Draft——静默默认草稿会把已发布内容下架。
 * 用这个值表示「还没确认」，保存前必须由用户显式选择。
 */
export const UNKNOWN_PODCAST_STATUS = -1;

export function optionalText(value: string): string | undefined {
  const trimmed = value.trim();

  return trimmed ? trimmed : undefined;
}

/**
 * 列表页跳编辑页时可以把已确认的状态带过来（「我的播客」数据源固定只有已发布专辑）。
 * 带不过来就是未知，保存前必须让用户自己选一次。
 */
export function parseStatusQuery(raw?: string | readonly (string | null)[] | null): number {
  const value = Array.isArray(raw) ? raw[0] : raw;

  if (value === '0') {
    return PODCAST_STATUS.draft;
  }

  return value === '1' ? PODCAST_STATUS.published : UNKNOWN_PODCAST_STATUS;
}

/** 校验失败时指明归属字段，界面按字段就近显示而不是整页弹 toast。 */
export type PodcastFormField = 'title' | 'cover' | 'audioUrl' | 'status';

export interface PodcastFormIssue {
  field: PodcastFormField;
  message: string;
}

function validateStatus(status: number): PodcastFormIssue | null {
  if (status === UNKNOWN_PODCAST_STATUS) {
    return { field: 'status', message: '请选择状态。' };
  }

  return status === PODCAST_STATUS.draft || status === PODCAST_STATUS.published
    ? null
    : { field: 'status', message: '播客状态无效。' };
}

/** 一次只报第一个问题，服务端也是逐条抛 UserFriendlyException。 */
export function validatePodcastForm(form: {
  title: string;
  cover: string;
  status: number;
}): PodcastFormIssue | null {
  const title = form.title.trim();

  if (!title) {
    return { field: 'title', message: '播客标题不能为空。' };
  }

  if (title.length > TITLE_MAX_LENGTH) {
    return { field: 'title', message: `播客标题最多 ${TITLE_MAX_LENGTH} 字。` };
  }

  if (form.cover.trim().length > URL_MAX_LENGTH) {
    return { field: 'cover', message: `封面地址最多 ${URL_MAX_LENGTH} 字。` };
  }

  return validateStatus(form.status);
}

export function validateEpisodeForm(form: {
  title: string;
  audioUrl: string;
  status: number;
}): PodcastFormIssue | null {
  const title = form.title.trim();
  const audioUrl = form.audioUrl.trim();

  if (!title || !audioUrl) {
    return { field: 'title', message: '单集标题和音频地址不能为空。' };
  }

  if (title.length > TITLE_MAX_LENGTH) {
    return { field: 'title', message: `单集标题最多 ${TITLE_MAX_LENGTH} 字。` };
  }

  if (audioUrl.length > URL_MAX_LENGTH) {
    return { field: 'audioUrl', message: `音频地址最多 ${URL_MAX_LENGTH} 字。` };
  }

  return validateStatus(form.status);
}

/** 服务端拒绝 DurationSeconds < 0（PodcastService.cs:176）；浏览器取不到时长就归 0，界面提示手填，绝不编一个值。 */
export function toDurationSeconds(raw: unknown): number {
  const seconds = Number(raw);

  if (!Number.isFinite(seconds) || seconds <= 0) {
    return 0;
  }

  return Math.round(seconds);
}

/** 排序是普通 int，服务端按 Sort desc → PublishedAt desc → CreatedAt desc 排，这里只保证落库前是合法整数。 */
export function toSortValue(raw: unknown): number {
  const sort = Number(raw);

  return Number.isFinite(sort) ? Math.trunc(sort) : 0;
}

const AUDIO_EXTENSIONS = ['mp3', 'm4a', 'aac', 'wav', 'flac', 'ogg', 'opus', 'amr', 'mp4'];

/** 只做提示用的宽松判定：后缀不在常见音频格式里时提醒用户，不硬拦。 */
export function isLikelyAudioFile(fileName: string): boolean {
  const dotIndex = fileName.lastIndexOf('.');

  if (dotIndex < 0) {
    return false;
  }

  return AUDIO_EXTENSIONS.includes(fileName.slice(dotIndex + 1).toLowerCase());
}

/** 扫描要拉几页：够覆盖服务端匹配总数即可，最多 maxPages 页，不让翻页变成无界拉取。 */
export function scanPageCount(totalCount: number, pageSize: number, maxPages: number): number {
  if (pageSize <= 0 || totalCount <= 0) {
    return 1;
  }

  return Math.min(maxPages, Math.max(1, Math.ceil(totalCount / pageSize)));
}

/**
 * 从全站已发布分页里挑出我创建的专辑：
 * 关键词是账号子串匹配，别人的专辑也会进来，只认服务端内联的 authorId；重复 Id 保留先出现的一条。
 */
export function collectMyPodcasts(pages: Array<PageResult<PodcastDto>>, userId: string): PodcastDto[] {
  if (!userId) {
    return [];
  }

  const picked: PodcastDto[] = [];
  const seen = new Set<string>();

  pages.forEach((page) => {
    page.items.forEach((podcast) => {
      if (podcast.authorId === userId && !seen.has(podcast.id)) {
        seen.add(podcast.id);
        picked.push(podcast);
      }
    });
  });

  return picked;
}

/** Core 没有读单条单集的端点，编辑既有单集只能从已取到的分页里按 Id 找回。 */
export function pickEpisodeById(
  pages: Array<PageResult<PodcastEpisodeDto>>,
  episodeId: string,
): PodcastEpisodeDto | null {
  for (const page of pages) {
    const matched = page.items.find((episode) => episode.id === episodeId);

    if (matched) {
      return matched;
    }
  }

  return null;
}

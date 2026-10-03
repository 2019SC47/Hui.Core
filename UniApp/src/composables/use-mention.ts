import { ref } from 'vue';
import { searchUsers, type SocialUser } from '@/api/social';
import { detectMentionQuery, insertMention, mentionLabel, type KnownMention } from '@/utils/mention';
import { toFileUrl } from '@/utils/format';

/** 候选一次只取 8 条：下拉里再多就点不准，也不值得为它翻页。 */
const CANDIDATE_PAGE_SIZE = 8;
/** 中文拼音输入下每个字母都会触发 input，不防抖就是逐字打接口。 */
const SEARCH_DEBOUNCE_MS = 250;

/** uni 的 textarea 在 Vue 的类型里就是原生 textarea，@input 只能按 Event 收再从 detail 上取值。 */
function readInputDetail(event: Event): { value?: string; cursor?: number } {
  return (event as unknown as { detail?: { value?: string; cursor?: number } }).detail ?? {};
}

interface MentionAnchor {
  /** 正文里那个 `@` 的下标 */
  start: number;
  /** 触发检测时的光标位，选中人要替换 `@` 到光标之间的关键词 */
  caret: number;
}

/**
 * @ 提及的输入侧状态：候选查询 + 已选用户清单。
 * 位置只活在 `known` 与提交前的重算里，不在这里缓存光标位置，理由见 `utils/mention.ts`。
 */
export function useMention(source: { get: () => string; set: (value: string) => void }) {
  const knownMentions = ref<KnownMention[]>([]);
  const mentionCandidates = ref<SocialUser[]>([]);
  const mentionOpen = ref(false);
  const mentionSearching = ref(false);
  const mentionSearchFailed = ref(false);
  /** 候选头像与显示名直接给组件用，省掉一次 users 批量查询。 */
  const mentionAvatars = ref<Record<string, string>>({});

  let anchor: MentionAnchor | null = null;
  let debounceTimer: ReturnType<typeof setTimeout> | null = null;
  /** 慢请求回来后不能覆盖更新的结果，用序号淘汰过期响应。 */
  let searchSeq = 0;

  function closePanel(): void {
    mentionOpen.value = false;
    anchor = null;
    if (debounceTimer) {
      clearTimeout(debounceTimer);
      debounceTimer = null;
    }
  }

  async function fetchCandidates(keyword: string, seq: number): Promise<void> {
    mentionSearching.value = true;
    mentionSearchFailed.value = false;

    try {
      const page = await searchUsers({ pageIndex: 1, pageSize: CANDIDATE_PAGE_SIZE, keyword });
      if (seq !== searchSeq) {
        return;
      }

      mentionCandidates.value = page.items;
      mentionAvatars.value = page.items.reduce<Record<string, string>>((map, item) => {
        map[item.userId] = toFileUrl(item.avatar);

        return map;
      }, mentionAvatars.value);
    } catch {
      if (seq !== searchSeq) {
        return;
      }

      mentionCandidates.value = [];
      mentionSearchFailed.value = true;
    } finally {
      if (seq === searchSeq) {
        mentionSearching.value = false;
      }
    }
  }

  /** 绑到 textarea 的 @input：先把文本落回页面，再判断是否进入了 @ 输入态。 */
  function onInput(event: Event): void {
    const detail = readInputDetail(event);
    const value = detail.value ?? source.get();
    const caret = detail.cursor ?? value.length;
    source.set(value);

    const detected = detectMentionQuery(value, caret);

    if (!detected) {
      closePanel();

      return;
    }

    anchor = { start: detected.start, caret };
    mentionOpen.value = true;

    if (debounceTimer) {
      clearTimeout(debounceTimer);
    }

    const seq = (searchSeq += 1);
    debounceTimer = setTimeout(() => {
      debounceTimer = null;
      void fetchCandidates(detected.keyword, seq);
    }, SEARCH_DEBOUNCE_MS);
  }

  /** 选中候选：把 `@关键词` 换成 `@显示名 `，并记下这对关系供提交时重算位置。 */
  function pick(user: SocialUser): void {
    const position = anchor;
    const displayText = mentionLabel(user);
    closePanel();

    if (!position || !displayText) {
      return;
    }

    const value = source.get();
    source.set(insertMention(value, position.start, position.caret, displayText).text);

    if (!knownMentions.value.some((item) => item.userId === user.userId && item.displayText === displayText)) {
      knownMentions.value = [...knownMentions.value, { userId: user.userId, displayText }];
    }
  }

  /** 正文已被清空或整段替换时调用，留着旧记录会把已经不存在的 @ 记进 known。 */
  function reset(): void {
    knownMentions.value = [];
    mentionCandidates.value = [];
    closePanel();
  }

  return {
    knownMentions,
    mentionCandidates,
    mentionOpen,
    mentionSearching,
    mentionSearchFailed,
    mentionAvatars,
    onInput,
    pick,
    reset,
  };
}

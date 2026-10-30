<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { showConfirmDialog } from 'vant';

import * as activityApi from '@/api/modules/activity';
import ActivityRow from '@/components/ActivityRow.vue';
import StateBlock from '@/components/StateBlock.vue';
import { useNavBack } from '@/composables/useNavBack';
import { usePagedList } from '@/composables/usePagedList';
import type { UserContentActivityCountDto, UserContentActivityDto } from '@/types/activity';
import {
  ACTIVITY_COUNT_TYPES,
  isCountReady,
  totalCountOf,
  typeCountOf,
} from '@/utils/activityCount';
import { formatCount } from '@/utils/format';

type Kind = 'likes' | 'favorites' | 'history';

const route = useRoute();
const goBack = useNavBack();

const kinds: Record<Kind, { title: string; action: string; empty: string }> = {
  likes: { title: '我的点赞', action: '点赞于', empty: '还没有点赞过内容' },
  favorites: { title: '我的收藏', action: '收藏于', empty: '还没有收藏过内容' },
  history: { title: '浏览记录', action: '最后访问', empty: '还没有浏览记录' },
};

/** 三种记录共用同一份 DTO 与分页形状，只按路由参数换数据源与文案 */
const kind = computed<Kind>(() => {
  const value = String(route.params.kind ?? '');
  return value === 'favorites' || value === 'history' ? value : 'likes';
});
const meta = computed(() => kinds[kind.value]);

/** 分类型筛选（空串=全部），与计数口径共用同一套 byType key */
const contentType = ref('');

/** 计数只在进页 / 切换类型页时拉一次，不做轮询 */
const counts = ref<UserContentActivityCountDto | null>(null);
const historyBusy = ref(false);
const removingKey = ref('');

function fetchCounts() {
  const request =
    kind.value === 'favorites'
      ? activityApi.getFavoriteCounts()
      : kind.value === 'history'
        ? activityApi.getHistoryCounts()
        : activityApi.getLikeCounts();
  request
    .then((result) => {
      counts.value = result;
    })
    .catch(() => undefined);
}

const { items, loading, refreshing, finished, error, loaded, totalCount, load, reload, refresh, drop } =
  usePagedList<UserContentActivityDto>((pageIndex, pageSize) => {
    const input = { pageIndex, pageSize, contentType: contentType.value || undefined };
    if (kind.value === 'favorites') {
      return activityApi.getFavorites(input);
    }
    if (kind.value === 'history') {
      return activityApi.getHistory(input);
    }
    return activityApi.getLikes(input);
  });

watch(contentType, () => void reload());

watch(
  kind,
  () => {
    contentType.value = '';
    counts.value = null;
    fetchCounts();
    void reload();
  },
  { immediate: true },
);

onMounted(fetchCounts);

/** 头部标签：全部用 totalCount，分类型用 byType，缺失 key 归 0 而不是留空 */
function tabCount(tab: string): number | null {
  if (!isCountReady(counts.value)) {
    return null;
  }
  return tab ? typeCountOf(counts.value, tab) : totalCountOf(counts.value);
}

/** 计数未就绪只显示标签名，就绪后带数字（含 0），不为 0 时不隐藏成不确定态 */
function tabTitle(label: string, tab: string): string {
  const count = tabCount(tab);
  return count === null ? label : `${label} ${formatCount(count)}`;
}

function historyKey(item: UserContentActivityDto) {
  return `${item.contentType}-${item.contentId}`;
}

async function removeHistoryRow(item: UserContentActivityDto) {
  if (historyBusy.value || removingKey.value) {
    return;
  }
  try {
    await showConfirmDialog({ title: '删除记录', message: '仅删除这条浏览记录。' });
  } catch {
    return;
  }
  if (historyBusy.value || removingKey.value) {
    return;
  }
  removingKey.value = historyKey(item);
  try {
    await activityApi.removeHistory(item.contentType, item.contentId);
    drop((row) => historyKey(row) === removingKey.value);
  } catch {
    // 拦截器已提示；失败保留这条记录
  } finally {
    removingKey.value = '';
  }
}

async function clearAllHistory() {
  if (historyBusy.value || removingKey.value) {
    return;
  }
  try {
    await showConfirmDialog({ title: '清空浏览记录', message: '清空后不可恢复。' });
  } catch {
    return;
  }
  if (historyBusy.value || removingKey.value) {
    return;
  }
  historyBusy.value = true;
  try {
    await activityApi.clearHistory();
    contentType.value = '';
    counts.value = null;
    fetchCounts();
    await reload();
  } catch {
    // 清空失败不改本地列表，避免把没删掉的记录显示成已清空
  } finally {
    historyBusy.value = false;
  }
}
</script>

<template>
  <div class="activity-page">
    <van-nav-bar :title="meta.title" left-arrow fixed placeholder @click-left="goBack" />

    <div class="activity-tabs card">
      <van-tabs v-model:active="contentType" shrink line-width="20">
        <van-tab name="" :title="tabTitle('全部', '')" />
        <van-tab
          v-for="tab in ACTIVITY_COUNT_TYPES"
          :key="tab.value"
          :name="tab.value"
          :title="tabTitle(tab.label, tab.value)"
        />
      </van-tabs>
    </div>

    <div class="activity-body">
      <div class="activity-filter">
        <span>{{ meta.title }}</span>
        <div class="activity-filter-side">
          <router-link v-if="kind === 'favorites'" class="folder-manage" :to="{ name: 'favorite-folders' }">收藏夹</router-link>
          <span v-if="loaded" class="activity-filter-count num">{{ totalCount }} 条</span>
          <button
            v-if="kind === 'history' && totalCount > 0 && !contentType"
            type="button"
            class="activity-clear"
            :disabled="historyBusy || !!removingKey"
            @click="clearAllHistory"
          >
            {{ historyBusy ? '正在清空' : '清空全部' }}
          </button>
        </div>
      </div>

      <van-pull-refresh v-model="refreshing" @refresh="refresh">
        <StateBlock
          :loading="!loaded && !error"
          :error="error && !items.length"
          :empty="loaded && !error && items.length === 0"
          :empty-text="meta.empty"
          @retry="reload"
        >
          <van-list
            v-model:loading="loading"
            v-model:error="error"
            class="activity-list"
            :immediate-check="false"
            :finished="finished"
            error-text="加载失败，点击重试"
            finished-text="没有更多了"
            @load="load"
          >
            <ActivityRow
              v-for="item in items"
              :key="`${item.contentType}-${item.contentId}`"
              :item="item"
              :action="meta.action"
              :deletable="kind === 'history'"
              :removing="removingKey === `${item.contentType}-${item.contentId}`"
              @remove="removeHistoryRow(item)"
            />
          </van-list>
        </StateBlock>
      </van-pull-refresh>
    </div>
  </div>
</template>

<style scoped>
.activity-page {
  min-height: 100%;
  padding: var(--h5-gap-md) 0 var(--h5-page-bottom);
  background: var(--h5-bg);
}

.activity-body {
  margin: var(--h5-gap-md) var(--h5-gap-lg) 0;
  overflow: hidden;
  border: 1px solid var(--h5-border);
  border-radius: var(--h5-radius-card);
  background: var(--h5-card);
}

.activity-tabs {
  margin: var(--h5-gap-md) var(--h5-gap-lg) 0;
  overflow: hidden;
  border-radius: var(--h5-radius-card);
}

/* 段标题与 .section-head 同一档字号，卡片内的行左右各缩进 16px 与之对齐 */
.activity-filter {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  padding: var(--h5-gap-md) var(--h5-gap-lg) var(--h5-gap-sm);
  font-size: 16px;
  font-weight: 600;
  line-height: 24px;
}

.activity-filter-side {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-md);
}

.activity-filter-count {
  color: var(--h5-text-tertiary);
  font-weight: 400;
  font-size: 12px;
}

.folder-manage {
  position: relative;
  color: var(--h5-primary);
  font-size: 13px;
  font-weight: 400;
  text-decoration: none;
}

.folder-manage:active {
  opacity: 0.7;
}

.activity-clear {
  position: relative;
  border: 0;
  background: none;
  color: var(--h5-danger);
  font-size: 13px;
}

/* 文字按钮保持 13px 的小字号，但用透明外扩补足 44px 触控面积（UI 规范 §3） */
.activity-clear::after,
.folder-manage::after {
  content: "";
  position: absolute;
  inset: -12px -6px;
}

.activity-clear:active {
  opacity: 0.7;
}

.activity-clear:disabled {
  opacity: 0.45;
}
</style>

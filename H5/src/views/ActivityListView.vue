<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { showConfirmDialog } from 'vant';

import * as activityApi from '@/api/modules/activity';
import ActivityRow from '@/components/ActivityRow.vue';
import StateBlock from '@/components/StateBlock.vue';
import { useNavBack } from '@/composables/useNavBack';
import { usePagedList } from '@/composables/usePagedList';
import type { UserContentActivityDto } from '@/types/activity';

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

const { items, loading, refreshing, finished, error, loaded, totalCount, load, reload, refresh, drop } =
  usePagedList<UserContentActivityDto>((pageIndex, pageSize) => {
    const input = { pageIndex, pageSize };
    if (kind.value === 'favorites') {
      return activityApi.getFavorites(input);
    }
    if (kind.value === 'history') {
      return activityApi.getHistory(input);
    }
    return activityApi.getLikes(input);
  });

async function removeHistoryRow(item: UserContentActivityDto) {
  try {
    await showConfirmDialog({ title: '删除记录', message: '仅删除这条浏览记录。' });
  } catch {
    return;
  }
  await activityApi.removeHistory(item.contentType, item.contentId);
  drop((row) => row.contentType === item.contentType && row.contentId === item.contentId);
}

async function clearAllHistory() {
  try {
    await showConfirmDialog({ title: '清空浏览记录', message: '清空后不可恢复。' });
  } catch {
    return;
  }
  await activityApi.clearHistory();
  await reload();
}
</script>

<template>
  <div class="activity-page">
    <van-nav-bar :title="meta.title" left-arrow fixed placeholder @click-left="goBack" />

    <div class="activity-body">
      <div class="activity-filter">
        <span>{{ meta.title }}</span>
        <div class="activity-filter-side">
          <router-link v-if="kind === 'favorites'" class="folder-manage" :to="{ name: 'favorite-folders' }">收藏夹</router-link>
          <span v-if="loaded" class="activity-filter-count num">{{ totalCount }} 条</span>
          <button
            v-if="kind === 'history' && totalCount > 0"
            type="button"
            class="activity-clear"
            @click="clearAllHistory"
          >
            清空全部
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

.activity-filter {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  padding: var(--h5-gap-md) var(--h5-gap-lg) var(--h5-gap-sm);
  font-size: 15px;
  font-weight: 600;
}

.activity-filter-side {
  display: flex;
  align-items: baseline;
  gap: var(--h5-gap-md);
}

.activity-filter-count {
  color: var(--h5-text-tertiary);
  font-weight: 400;
  font-size: 12px;
}

.activity-filter-side {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-md);
}

.folder-manage {
  color: var(--h5-primary);
  font-size: 13px;
  font-weight: 400;
  text-decoration: none;
}

.activity-clear {
  border: 0;
  background: none;
  color: var(--h5-danger);
  font-size: 13px;
}

.activity-clear:active {
  opacity: 0.7;
}
</style>

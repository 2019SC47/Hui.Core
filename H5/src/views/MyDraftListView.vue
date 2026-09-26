<script setup lang="ts">
import { onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';

import * as activityApi from '@/api/modules/activity';
import StateBlock from '@/components/StateBlock.vue';
import { useNavBack } from '@/composables/useNavBack';
import { usePagedList } from '@/composables/usePagedList';
import type { UserDraftCountDto, UserDraftDto } from '@/types/activity';
import { contentTypeLabel, draftTarget } from '@/utils/activity';
import { formatTime } from '@/utils/format';

const router = useRouter();
const goBack = useNavBack();

const tabs: { value: string; label: string }[] = [
  { value: '', label: '全部' },
  { value: 'blog', label: '文章' },
  { value: 'video', label: '视频' },
];

/** Core 目前只聚合 Blog 与 Video 的草稿，页签按实际支持的类型给 */
const contentType = ref('');
const counts = ref<UserDraftCountDto | null>(null);

const { items, loading, refreshing, finished, error, loaded, totalCount, load, reload, refresh } =
  usePagedList<UserDraftDto>((pageIndex, pageSize) =>
    activityApi.getDrafts({ pageIndex, pageSize, contentType: contentType.value || undefined }),
  );

watch(contentType, () => void reload());

onMounted(() => {
  void activityApi
    .getDraftCounts()
    .then((result) => {
      counts.value = result;
    })
    .catch(() => undefined);
  void reload();
});

function tabLabel(tab: { value: string; label: string }): string {
  const count = tab.value ? counts.value?.byType[tab.value] : counts.value?.totalCount;
  return count ? `${tab.label} ${count}` : tab.label;
}

function edit(draft: UserDraftDto) {
  const target = draftTarget(draft.contentType, draft.contentId);
  if (target) {
    void router.push(target);
  }
}
</script>

<template>
  <div class="draft-page">
    <van-nav-bar title="草稿箱" left-arrow fixed placeholder @click-left="goBack" />

    <div class="draft-head card">
      <van-tabs v-model:active="contentType" shrink line-width="20">
        <van-tab v-for="tab in tabs" :key="tab.value" :name="tab.value" :title="tabLabel(tab)" />
      </van-tabs>
    </div>

    <div class="draft-body">
      <div class="draft-filter">
        <span>{{ contentType ? contentTypeLabel(contentType) : '全部' }}草稿</span>
        <span v-if="loaded" class="draft-filter-count num">{{ totalCount }} 篇</span>
      </div>

      <van-pull-refresh v-model="refreshing" @refresh="refresh">
        <StateBlock
          :loading="!loaded && !error"
          :error="error && !items.length"
          :empty="loaded && !error && items.length === 0"
          empty-text="没有未发布的草稿"
          @retry="reload"
        >
          <van-list
            v-model:loading="loading"
            v-model:error="error"
            class="draft-list"
            :immediate-check="false"
            :finished="finished"
            error-text="加载失败，点击重试"
            finished-text="没有更多了"
            @load="load"
          >
            <button
              v-for="draft in items"
              :key="`${draft.contentType}-${draft.contentId}`"
              type="button"
              class="draft-item card"
              :class="{ 'draft-item--plain': !draft.cover }"
              :disabled="!draftTarget(draft.contentType, draft.contentId)"
              @click="edit(draft)"
            >
              <div class="draft-main">
                <h2 class="draft-title">{{ draft.title || '未命名' }}</h2>
                <p v-if="draft.summary" class="draft-summary">{{ draft.summary }}</p>
                <div class="draft-foot">
                  <span class="chip draft-type">{{ contentTypeLabel(draft.contentType) }}</span>
                  <span class="draft-time">更新于 {{ formatTime(draft.updatedAt) }}</span>
                </div>
              </div>
              <van-image v-if="draft.cover" class="draft-cover" :src="draft.cover" fit="cover" />
            </button>
          </van-list>
        </StateBlock>
      </van-pull-refresh>
    </div>
  </div>
</template>

<style scoped>
.draft-page {
  min-height: 100%;
  padding: var(--h5-gap-md) var(--h5-gap-lg) var(--h5-page-bottom);
  background: var(--h5-bg);
}

.draft-head {
  overflow: hidden;
  padding: var(--h5-gap-xs) 0;
}

.draft-body {
  margin-top: var(--h5-gap-md);
}

.draft-filter {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  padding: 0 var(--h5-gap-xs) var(--h5-gap-sm);
  font-size: 15px;
}

.draft-filter-count {
  color: var(--h5-text-tertiary);
  font-size: 12px;
}

.draft-list {
  display: flex;
  flex-direction: column;
  gap: var(--h5-gap-md);
}

/* 正文列 + 右侧封面两栏，封面缺位时正文铺满 */
.draft-item {
  display: grid;
  grid-template-columns: 1fr 84px;
  gap: var(--h5-gap-md);
  width: 100%;
  padding: var(--h5-gap-md) var(--h5-gap-lg);
  border: 0;
  color: inherit;
  font: inherit;
  text-align: left;
}

.draft-item--plain {
  grid-template-columns: 1fr;
}

.draft-item:active {
  background: var(--h5-fill);
}

.draft-main {
  display: flex;
  flex-direction: column;
  gap: var(--h5-gap-sm);
  min-width: 0;
}

.draft-title {
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  line-height: 22px;
}

.draft-summary {
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  margin: 0;
  color: var(--h5-text-secondary);
  font-size: 13px;
  line-height: 20px;
}

.draft-foot {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-sm);
}

.draft-time {
  margin-left: auto;
  color: var(--h5-text-tertiary);
  font-size: 12px;
}

.draft-cover {
  width: 84px;
  height: 63px;
  border-radius: var(--h5-radius-card);
  background: var(--h5-fill);
}
</style>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import { getTopics } from '@/api/modules/topic';
import StateBlock from '@/components/StateBlock.vue';
import { useCursorList } from '@/composables/useCursorList';
import { useNavBack } from '@/composables/useNavBack';
import { useRequireLogin } from '@/composables/useRequireLogin';
import { useAuthStore } from '@/stores/auth';
import type { TopicDto } from '@/types/topic';
import { formatCount } from '@/utils/format';
import { topicCoverUrl } from '@/utils/topic';

// Core 的 Topic 是跨四类内容的「话题」聚合，与论坛的主题帖不是一回事，
// 因此组件与路由一律用 hashtag 命名，避免和 forum 的 topic-detail 混在一起。

const route = useRoute();
const router = useRouter();
const goBack = useNavBack();
const auth = useAuthStore();
const requireLogin = useRequireLogin();

const scope = ref<'all' | 'following'>(route.query.scope === 'following' ? 'following' : 'all');
const keyword = ref('');

/** 话题流是 (created_at, id) 双键游标：没有页码也没有总数，到底只看服务端 hasMore */
const topics = useCursorList<TopicDto>((cursor, size) =>
  getTopics(
    {
      keyword: keyword.value.trim() || undefined,
      // Core 对未登录的 followedOnly 直接拒，这个筛选本来也只对登录用户开放
      followedOnly: scope.value === 'following' && auth.isLogin ? true : undefined,
    },
    cursor,
    size,
  ),
);

void topics.reload();

/** 换页签要拿空游标重问一次，旧页签的游标对新条件没有意义 */
watch(scope, () => void topics.reload());

const emptyText = computed(() => {
  if (scope.value === 'following') {
    return '还没有关注任何话题';
  }
  return keyword.value.trim() ? '没有匹配的话题' : '还没有话题';
});

function onScopeChange(name: string | number) {
  if (name === 'following' && !auth.isLogin) {
    scope.value = 'all';
    requireLogin();
    return;
  }
  scope.value = name === 'following' ? 'following' : 'all';
}

function openCreate() {
  if (requireLogin()) {
    void router.push({ name: 'hashtag-new' });
  }
}

function coverUrl(topic: TopicDto): string {
  return topicCoverUrl(topic.coverFileId);
}
</script>

<template>
  <div class="tag-page">
    <van-nav-bar title="话题" left-arrow fixed placeholder @click-left="goBack">
      <template #right>
        <button type="button" class="tag-create" @click="openCreate">
          <van-icon name="plus" size="16" />
          创建
        </button>
      </template>
    </van-nav-bar>

    <div class="tag-head card">
      <van-search
        v-model="keyword"
        class="tag-search"
        shape="round"
        placeholder="搜索话题名称或编码"
        @search="topics.reload"
        @clear="topics.reload"
      />
      <van-tabs :active="scope" shrink line-width="20" @change="onScopeChange">
        <van-tab title="全部话题" name="all" />
        <van-tab title="我关注的" name="following" />
      </van-tabs>
    </div>

    <div class="tag-body">
      <van-pull-refresh v-model="topics.refreshing.value" @refresh="topics.refresh">
        <StateBlock
          :loading="!topics.loaded.value && !topics.error.value"
          :error="topics.error.value && !topics.items.value.length"
          :empty="topics.loaded.value && !topics.error.value && topics.items.value.length === 0"
          :empty-text="emptyText"
          @retry="topics.reload"
        >
          <van-list
            v-model:loading="topics.loading.value"
            v-model:error="topics.error.value"
            class="card-list"
            :immediate-check="false"
            :finished="topics.finished.value"
            error-text="加载失败，点击重试"
            finished-text="没有更多了"
            @load="topics.load"
          >
            <router-link
              v-for="topic in topics.items.value"
              :key="topic.id"
              class="tag card"
              :to="{ name: 'hashtag-detail', params: { id: topic.id } }"
            >
              <div class="tag__cover">
                <van-image v-if="coverUrl(topic)" class="tag__img" :src="coverUrl(topic)" fit="cover" />
                <span v-else class="tag__img tag__img--empty">#</span>
              </div>
              <div class="tag__body">
                <h3 class="tag__name">{{ topic.name }}</h3>
                <p class="tag__code num">#{{ topic.code }}</p>
                <p v-if="topic.description" class="tag__desc">{{ topic.description }}</p>
                <p class="tag__meta">
                  <span class="num">{{ formatCount(topic.followerCount) }} 关注</span>
                  <span class="num">{{ formatCount(topic.contentCount) }} 内容</span>
                  <span v-if="topic.followed" class="badge badge--state-done tag__followed">已关注</span>
                </p>
              </div>
            </router-link>
          </van-list>
        </StateBlock>
      </van-pull-refresh>
    </div>
  </div>
</template>

<style scoped>
.tag-page {
  min-height: 100%;
  padding: var(--h5-gap-md) var(--h5-gap-lg) var(--h5-page-bottom);
  background: var(--h5-bg);
}

.tag-create {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--h5-primary);
  font-size: 14px;
}

.tag-head {
  overflow: hidden;
  padding: var(--h5-gap-sm) 0 var(--h5-gap-xs);
}

.tag-search {
  padding: 0 var(--h5-gap-md);
}

.tag-head :deep(.van-tabs__wrap) {
  padding: 0 var(--h5-gap-sm);
}

.tag-head :deep(.van-tabs__nav) {
  padding: 0;
}

.tag-body {
  margin-top: var(--h5-gap-md);
}

.tag {
  display: grid;
  grid-template-columns: 72px 1fr;
  gap: var(--h5-gap-md);
  padding: var(--h5-gap-md);
  color: inherit;
  text-decoration: none;
}

.tag:active {
  background: var(--h5-fill);
}

.tag__cover {
  overflow: hidden;
  height: 72px;
  border-radius: var(--h5-radius-btn);
}

.tag__img {
  display: block;
  width: 100%;
  height: 100%;
  background: var(--h5-fill);
}

/* 没封面就落中性底 + 「#」，不给话题编图形素材 */
.tag__img--empty {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--h5-text-tertiary);
  font-size: 26px;
  font-weight: 600;
  line-height: 1;
}

.tag__body {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.tag__name {
  margin: 0;
  overflow: hidden;
  color: var(--h5-text);
  font-size: 15px;
  font-weight: 600;
  line-height: 22px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tag__code {
  margin: 0;
  color: var(--h5-text-tertiary);
  font-size: 12px;
  line-height: 18px;
}

.tag__desc {
  display: -webkit-box;
  margin: 2px 0 0;
  overflow: hidden;
  color: var(--h5-text-secondary);
  font-size: 13px;
  line-height: 18px;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.tag__meta {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-md);
  margin: auto 0 0;
  padding-top: var(--h5-gap-xs);
  color: var(--h5-text-tertiary);
  font-size: 12px;
  line-height: 16px;
}

.tag__followed {
  margin-left: auto;
}
</style>

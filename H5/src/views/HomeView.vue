<script setup lang="ts">
import { onMounted, watch } from 'vue';
import { useRouter } from 'vue-router';

import * as spaceApi from '@/api/modules/space';
import PostCard from '@/components/PostCard.vue';
import StateBlock from '@/components/StateBlock.vue';
import { usePagedList } from '@/composables/usePagedList';
import { useRequireLogin } from '@/composables/useRequireLogin';
import { useAuthorStore } from '@/stores/authors';
import type { SpacePostDto } from '@/types/space';

const router = useRouter();
const requireLogin = useRequireLogin();
const authors = useAuthorStore();
const { items, loading, refreshing, finished, error, loaded, totalCount, load, reload, refresh } =
  usePagedList<SpacePostDto>((pageIndex, pageSize) => spaceApi.getPosts({ pageIndex, pageSize }));

// 作者信息批量补齐，失败不影响正文浏览
watch(
  items,
  (posts) => {
    void authors
      .ensure(posts.map((post) => post.userId))
      .catch(() => undefined);
  },
  { deep: true },
);

onMounted(reload);
</script>

<template>
  <div class="page">
    <header class="feed-header">
      <h1 class="feed-title">首页</h1>
      <span v-if="totalCount" class="feed-count">{{ totalCount }} 条动态</span>
    </header>

    <van-pull-refresh v-model="refreshing" @refresh="refresh">
      <StateBlock
        :loading="!loaded && !error"
        :error="error && !items.length"
        :empty="loaded && !error && items.length === 0"
        empty-text="还没有动态"
        @retry="reload"
      >
        <van-list
          v-model:loading="loading"
          v-model:error="error"
          :immediate-check="false"
          :finished="finished"
          error-text="加载失败，点击重试"
          finished-text="没有更多了"
          @load="load"
        >
          <PostCard v-for="post in items" :key="post.id" :post="post" />
        </van-list>
      </StateBlock>
    </van-pull-refresh>

    <van-button
      class="feed-fab"
      round
      type="primary"
      icon="edit"
      @click="requireLogin() && router.push({ name: 'feed-new' })"
    />
  </div>
</template>

<style scoped>
.feed-header {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: 4px;
}

.feed-title {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
}

.feed-count {
  color: var(--h5-text-secondary);
  font-size: 12px;
}

.feed-fab {
  position: fixed;
  right: 16px;
  bottom: calc(58px + env(safe-area-inset-bottom) + 16px);
  z-index: 9;
  width: 48px;
  height: 48px;
  box-shadow: 0 4px 12px rgb(31 35 41 / 18%);
}
</style>

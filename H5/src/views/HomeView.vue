<script setup lang="ts">
import { onMounted, watch } from 'vue';

import * as spaceApi from '@/api/modules/space';
import PostCard from '@/components/PostCard.vue';
import StateBlock from '@/components/StateBlock.vue';
import { usePagedList } from '@/composables/usePagedList';
import { useAuthorStore } from '@/stores/authors';
import type { SpacePostDto } from '@/types/space';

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
  <div class="home-page">
    <header class="cover cover--slim">
      <div class="page-head">
        <h1 class="page-title">首页</h1>
        <span v-if="totalCount" class="page-count num">{{ totalCount }} 条动态</span>
      </div>
    </header>

    <div class="page page--flush">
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
            class="card-list"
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
    </div>
  </div>
</template>

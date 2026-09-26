<script setup lang="ts">
import { onMounted } from 'vue';

import * as spaceApi from '@/api/modules/space';
import PostCard from '@/components/PostCard.vue';
import StateBlock from '@/components/StateBlock.vue';
import { usePagedList } from '@/composables/usePagedList';
import type { SpacePostDto } from '@/types/space';

const { items, loading, refreshing, finished, error, loaded, totalCount, load, reload, refresh } =
  usePagedList<SpacePostDto>((pageIndex, pageSize) => spaceApi.getPosts({ pageIndex, pageSize }));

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
      <router-link class="row-list home-entry" :to="{ name: 'search' }">
        <van-icon name="search" size="20" class="home-entry-icon" />
        <div class="row__main">
          <p class="row__title">全站搜索</p>
          <p class="row__desc">搜索用户、视频、博客、论坛与播客</p>
        </div>
        <van-icon name="arrow" class="home-entry-arrow" />
      </router-link>

      <router-link class="row-list home-entry" :to="{ name: 'blog' }">
        <van-icon name="notes-o" size="20" class="home-entry-icon" />
        <div class="row__main">
          <p class="row__title">博客</p>
          <p class="row__desc">看长文章，也可按标签和关键词检索</p>
        </div>
        <van-icon name="arrow" class="home-entry-arrow" />
      </router-link>

      <router-link class="row-list home-entry" :to="{ name: 'video' }">
        <van-icon name="video-o" size="20" class="home-entry-icon" />
        <div class="row__main">
          <p class="row__title">视频</p>
          <p class="row__desc">看视频发弹幕，支持最热与点赞排序</p>
        </div>
        <van-icon name="arrow" class="home-entry-arrow" />
      </router-link>

      <router-link class="row-list home-entry" :to="{ name: 'podcast' }">
        <van-icon name="music-o" size="20" class="home-entry-icon" />
        <div class="row__main">
          <p class="row__title">播客</p>
          <p class="row__desc">按专辑听单集，可订阅追更</p>
        </div>
        <van-icon name="arrow" class="home-entry-arrow" />
      </router-link>

      <router-link class="row-list home-entry" :to="{ name: 'mall' }">
        <i class="iconfont icon-shangcheng home-entry-icon" />
        <div class="row__main">
          <p class="row__title">会员商城</p>
          <p class="row__desc">IP 好物与预售定金，余额积分一站结算</p>
        </div>
        <van-icon name="arrow" class="home-entry-arrow" />
      </router-link>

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

<style scoped>
/* 博客专区入口：复用全局 row 基元，和动态列表保持同一行高语言 */
.home-entry {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-md);
  margin-bottom: var(--h5-gap-md);
  padding: 10px var(--h5-gap-md);
  color: inherit;
  text-decoration: none;
}

.home-entry:active {
  background: var(--h5-fill);
}

.home-entry-icon {
  flex: none;
  color: var(--h5-text-secondary);
}

i.iconfont.home-entry-icon {
  font-size: 20px;
}

.home-entry-arrow {
  flex: none;
  color: var(--van-gray-7);
  font-size: 14px;
}
</style>

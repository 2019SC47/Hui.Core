<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import * as blogApi from '@/api/modules/blog';
import BlogPostCard from '@/components/BlogPostCard.vue';
import StateBlock from '@/components/StateBlock.vue';
import { useNavBack } from '@/composables/useNavBack';
import { usePagedList } from '@/composables/usePagedList';
import { useRequireLogin } from '@/composables/useRequireLogin';
import { useAuthorStore } from '@/stores/authors';
import type { BlogPostDto, BlogSort, BlogTagDto } from '@/types/blog';

type Scope = 'all' | 'mine' | 'favorites';

const route = useRoute();
const router = useRouter();
const goBack = useNavBack();
const authors = useAuthorStore();
const requireLogin = useRequireLogin();

/** 老项目把博客列表、我的博客、收藏做成三个入口；这里用一个页面 + query 承接 */
const scope = computed<Scope>(() => {
  const value = String(route.query.scope ?? '');
  return value === 'mine' || value === 'favorites' ? value : 'all';
});

const keyword = ref('');
const tagId = ref('');
const tags = ref<BlogTagDto[]>([]);
/** 排序只对「全部」作用域生效，我的 / 收藏走各自固定序 */
const sort = ref<BlogSort>('latest');

const sorts: { value: BlogSort; label: string }[] = [
  { value: 'latest', label: '最新' },
  { value: 'hot', label: '最热' },
  { value: 'mostViewed', label: '最多浏览' },
];

const { items, loading, refreshing, finished, error, loaded, totalCount, load, reload, refresh } =
  usePagedList<BlogPostDto>((pageIndex, pageSize) => {
    if (scope.value === 'mine') {
      return blogApi.getMine(pageIndex, pageSize);
    }
    if (scope.value === 'favorites') {
      return blogApi.getFavorites(pageIndex, pageSize);
    }
    return blogApi.getPosts({
      pageIndex,
      pageSize,
      keyword: keyword.value || undefined,
      tagId: tagId.value || undefined,
      sortBy: sort.value,
    });
  });

watch(
  items,
  (posts) => {
    void authors
      .ensure(posts.map((post) => post.authorId))
      .catch(() => undefined);
  },
  { deep: true },
);

onMounted(() => {
  void blogApi
    .getTags()
    .then((list) => {
      tags.value = list;
    })
    .catch(() => undefined);
  void reload();
});

watch([scope, sort], () => {
  void reload();
});

function selectScope(index: number) {
  const next: Scope = index === 1 ? 'mine' : index === 2 ? 'favorites' : 'all';
  if (next === scope.value) {
    return;
  }
  // 我的 / 收藏两个数据源需登录，匿名点进来先引导登录并留在「全部」
  if (next !== 'all' && !requireLogin()) {
    return;
  }
  void router.replace({ name: 'blog', query: next === 'all' ? {} : { scope: next } });
}

function selectTag(id: string) {
  tagId.value = tagId.value === id ? '' : id;
  void reload();
}

function search() {
  void reload();
}

function goWrite() {
  if (requireLogin()) {
    void router.push({ name: 'blog-new' });
  }
}

const activeIndex = computed(() => (scope.value === 'mine' ? 1 : scope.value === 'favorites' ? 2 : 0));
const listLabel = computed(() => {
  if (scope.value === 'mine') {
    return '我的博客';
  }
  return scope.value === 'favorites' ? '我的收藏' : '全部文章';
});
const emptyText = computed(() => {
  if (scope.value === 'mine') {
    return '你还没有发过博客';
  }
  return scope.value === 'favorites' ? '还没有收藏任何文章' : '还没有博客文章';
});
</script>

<template>
  <div class="blog-page">
    <van-nav-bar title="博客" left-arrow fixed placeholder @click-left="goBack">
      <template #right>
        <span class="nav-action" @click="goWrite">写文章</span>
      </template>
    </van-nav-bar>

    <div class="blog-head card">
      <van-search
        v-model="keyword"
        class="blog-search"
        shape="round"
        placeholder="搜标题或摘要"
        @search="search"
        @clear="search"
      />
      <div v-if="tags.length" class="blog-tags">
        <button
          v-for="tag in tags"
          :key="tag.id"
          type="button"
          class="chip blog-tag"
          :class="{ 'chip--accent': tagId === tag.id }"
          @click="selectTag(tag.id)"
        >
          {{ tag.name }}
        </button>
      </div>
      <van-tabs :active="activeIndex" shrink line-width="20" @update:active="selectScope">
        <van-tab title="全部" />
        <van-tab title="我的" />
        <van-tab title="收藏" />
      </van-tabs>
    </div>

    <div class="blog-body">
      <div class="blog-filter">
        <span>{{ listLabel }}</span>
        <span v-if="loaded" class="blog-filter-count num">{{ totalCount }} 篇</span>
      </div>
      <div v-if="scope === 'all'" class="blog-tools">
        <button
          v-for="item in sorts"
          :key="item.value"
          type="button"
          class="chip blog-tool"
          :class="{ 'chip--accent': sort === item.value }"
          @click="sort = item.value"
        >
          {{ item.label }}
        </button>
      </div>
      <van-pull-refresh v-model="refreshing" @refresh="refresh">
        <StateBlock
          :loading="!loaded && !error"
          :error="error && !items.length"
          :empty="loaded && !error && items.length === 0"
          :empty-text="emptyText"
          @retry="reload"
        >
          <van-list
            v-model:loading="loading"
            v-model:error="error"
            class="blog-list"
            :immediate-check="false"
            :finished="finished"
            error-text="加载失败，点击重试"
            finished-text="没有更多了"
            @load="load"
          >
            <BlogPostCard v-for="post in items" :key="post.id" :post="post" />
          </van-list>
        </StateBlock>
      </van-pull-refresh>
    </div>
  </div>
</template>

<style scoped>
.blog-page {
  min-height: 100%;
  padding: var(--h5-gap-md) var(--h5-gap-lg) var(--h5-page-bottom);
  background: var(--h5-bg);
}

/* 搜索 + 标签 + 页签合成一块白面板 */
.blog-head {
  overflow: hidden;
  padding: var(--h5-gap-sm) 0 var(--h5-gap-xs);
}

.blog-search {
  margin: 0;
  padding: 0 var(--h5-gap-md);
}

.blog-tags {
  display: flex;
  gap: var(--h5-gap-sm);
  overflow-x: auto;
  padding: 0 var(--h5-gap-md) var(--h5-gap-sm);
}

.blog-tag {
  flex: none;
}

.blog-head :deep(.van-tabs__wrap) {
  padding: 0 var(--h5-gap-sm);
}

.blog-head :deep(.van-tabs__nav) {
  padding: 0;
}

/* 列表块：表头 + 通栏行，白底细边框与搜索面板同层 */
.blog-body {
  margin-top: var(--h5-gap-md);
  overflow: hidden;
  background: var(--h5-card);
  border: 1px solid var(--h5-border);
  border-radius: var(--h5-radius-card);
}

.blog-list :deep(.van-list__loading),
.blog-list :deep(.van-list__finished-text),
.blog-list :deep(.van-list__error-text) {
  color: var(--h5-text-tertiary);
  font-size: 12px;
  line-height: 40px;
}

.blog-filter {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  padding: var(--h5-gap-sm) var(--h5-gap-lg);
  border-bottom: 1px solid var(--h5-hairline);
  font-size: 15px;
}

.blog-filter-count {
  color: var(--h5-text-tertiary);
  font-size: 12px;
}

/* 排序胶囊：只对「全部」作用域生效，Core 认 latest / hot / mostViewed */
.blog-tools {
  display: flex;
  gap: var(--h5-gap-sm);
  padding: var(--h5-gap-sm) var(--h5-gap-lg);
  border-bottom: 1px solid var(--h5-hairline);
}

.blog-tool {
  min-height: 32px;
  padding: 3px 12px;
  border: 0;
  font-size: 12px;
  line-height: 18px;
}

.blog-tool:active {
  opacity: 0.7;
}
</style>

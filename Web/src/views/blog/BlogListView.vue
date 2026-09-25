<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';

import PageContainer from '@/components/PageContainer.vue';
import Pagination from '@/components/Pagination.vue';
import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import UserBadge from '@/components/UserBadge.vue';
import { getPosts, getTags } from '@/api/modules/blog';
import { formatCount, formatRelativeTime } from '@/utils/format';
import type { BlogPostDto, BlogTagDto } from '@/types/blog';

const PAGE_SIZE = 10;

const router = useRouter();

const posts = ref<BlogPostDto[]>([]);
const total = ref(0);
const pageIndex = ref(1);
const loading = ref(true);
const failed = ref(false);

const keyword = ref('');
const tags = ref<BlogTagDto[]>([]);
const tagId = ref('');

async function load(pageIndexValue: number) {
  loading.value = true;
  failed.value = false;
  try {
    const page = await getPosts({
      pageIndex: pageIndexValue,
      pageSize: PAGE_SIZE,
      keyword: keyword.value.trim() || undefined,
      tagId: tagId.value || undefined,
    });
    posts.value = page.items;
    total.value = page.totalCount;
    pageIndex.value = page.pageIndex;
  } catch {
    failed.value = true;
  } finally {
    loading.value = false;
  }
}

function search() {
  load(1);
}

onMounted(async () => {
  load(1);
  try {
    tags.value = await getTags();
  } catch {
    tags.value = [];
  }
});
</script>

<template>
  <PageContainer>
    <section class="blog-toolbar">
      <el-input
        v-model="keyword"
        class="search-input"
        placeholder="搜索博客"
        clearable
        @keyup.enter="search"
        @clear="search"
      />
      <el-select v-model="tagId" placeholder="全部标签" clearable @change="search">
        <el-option v-for="tag in tags" :key="tag.id" :label="tag.name" :value="tag.id" />
      </el-select>
      <el-button type="primary" @click="router.push('/blog/edit')">写博客</el-button>
    </section>

    <StateLoading v-if="loading" :rows="8" />
    <StateError v-else-if="failed" @retry="load(pageIndex)" />
    <StateEmpty v-else-if="!posts.length" description="没有匹配的博客" />
    <template v-else>
      <div class="blog-list">
        <article v-for="post in posts" :key="post.id" class="blog-item" @click="router.push(`/blog/${post.id}`)">
          <div class="blog-main">
            <h2 class="blog-title">{{ post.title }}</h2>
            <p class="blog-summary">{{ post.summary || '暂无摘要' }}</p>
            <div class="blog-meta">
              <UserBadge :user-id="post.authorId" :size="20" />
              <span>{{ formatRelativeTime(post.publishedAt ?? post.createdAt) }}</span>
              <span>{{ formatCount(post.viewCount) }} 阅读</span>
              <span>{{ formatCount(post.likeCount) }} 点赞</span>
              <span>{{ formatCount(post.commentCount) }} 评论</span>
            </div>
            <div v-if="post.tags.length" class="blog-tags">
              <span v-for="tag in post.tags" :key="tag.id" class="tag-chip">{{ tag.name }}</span>
            </div>
          </div>
          <img v-if="post.cover" class="blog-cover" :src="post.cover" loading="lazy" alt="" />
        </article>
      </div>
      <Pagination :total="total" :page-index="pageIndex" :page-size="PAGE_SIZE" @change="load" />
    </template>
  </PageContainer>
</template>

<style scoped>
.blog-toolbar {
  display: flex;
  gap: 10px;
  margin-bottom: 16px;
}

.search-input {
  max-width: 320px;
}

.blog-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.blog-item {
  display: flex;
  gap: 18px;
  padding: 18px 20px;
  background: var(--bg-card);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 10px;
  cursor: pointer;
}

.blog-item:hover {
  border-color: var(--el-color-primary-light-5);
}

.blog-main {
  flex: 1;
  min-width: 0;
}

.blog-title {
  margin: 0;
  font-size: 17px;
  line-height: 1.5;
  color: var(--text-primary);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.blog-summary {
  margin: 8px 0 0;
  font-size: 13px;
  line-height: 1.6;
  color: var(--text-secondary);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.blog-meta {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-top: 10px;
  font-size: 12px;
  color: var(--text-secondary);
}

.blog-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 10px;
}

.tag-chip {
  padding: 1px 8px;
  border-radius: 4px;
  background: var(--el-color-primary-light-9);
  font-size: 11px;
  line-height: 18px;
  color: var(--el-color-primary);
}

.blog-cover {
  width: 160px;
  height: 100px;
  border-radius: 8px;
  object-fit: cover;
  flex-shrink: 0;
  background: var(--el-fill-color-light);
}
</style>

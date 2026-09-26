<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { EditPen, Search } from '@element-plus/icons-vue';

import { getPosts, getTags } from '@/api/modules/blog';
import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import UserBadge from '@/components/UserBadge.vue';
import type { BlogPostDto, BlogTagDto } from '@/types/blog';
import { formatCount, formatRelativeTime } from '@/utils/format';

/** 博客列表页（真实对齐 Core /v1/blog/posts） */

const PAGE_SIZE = 12;

const router = useRouter();

const posts = ref<BlogPostDto[]>([]);
const total = ref(0);
const pageIndex = ref(1);
const loading = ref(true);
const loadingMore = ref(false);
const failed = ref(false);

const keywordInput = ref('');
const keyword = ref('');
const tags = ref<BlogTagDto[]>([]);
const selectedTagId = ref('');

const hasMore = () => posts.value.length < total.value;

async function load(reset = false) {
  if (reset) {
    pageIndex.value = 1;
    loading.value = true;
  } else {
    loadingMore.value = true;
  }
  failed.value = false;
  try {
    const page = await getPosts({
      pageIndex: pageIndex.value,
      pageSize: PAGE_SIZE,
      keyword: keyword.value || undefined,
      tagId: selectedTagId.value || undefined,
    });
    posts.value = pageIndex.value === 1 ? page.items : [...posts.value, ...page.items];
    total.value = page.totalCount;
  } catch {
    failed.value = true;
  } finally {
    loading.value = false;
    loadingMore.value = false;
  }
}

function search() {
  keyword.value = keywordInput.value.trim();
  void load(true);
}

function selectTag(id: string) {
  selectedTagId.value = selectedTagId.value === id ? '' : id;
  void load(true);
}

function loadMore() {
  pageIndex.value += 1;
  void load();
}

function openDetail(id: string) {
  void router.push({ name: 'blog-detail', params: { id } });
}

function createPost() {
  void router.push({ name: 'blog-edit' });
}

onMounted(async () => {
  void load(true);
  try {
    tags.value = await getTags();
  } catch {
    tags.value = [];
  }
});
</script>

<template>
  <div class="blog-page">
    <div class="inner">
      <header class="head">
        <div>
          <h2 class="page-title">博客</h2>
          <p class="page-subtitle">探索专栏文章与个人见解</p>
        </div>
        <div class="head-actions">
          <el-input
            v-model="keywordInput"
            class="search"
            size="small"
            placeholder="搜索博客..."
            :prefix-icon="Search"
            clearable
            @keyup.enter="search"
            @clear="search"
          />
          <el-button type="primary" size="small" :icon="EditPen" @click="createPost">
            写博客
          </el-button>
        </div>
      </header>

      <div v-if="tags.length" class="tag-bar">
        <button
          type="button"
          class="tag-pill"
          :class="{ active: selectedTagId === '' }"
          @click="selectTag('')"
        >
          全部
        </button>
        <button
          v-for="tag in tags"
          :key="tag.id"
          type="button"
          class="tag-pill"
          :class="{ active: selectedTagId === tag.id }"
          @click="selectTag(tag.id)"
        >
          # {{ tag.name }}
        </button>
      </div>

      <StateLoading v-if="loading" :rows="6" />
      <StateError v-else-if="failed" description="博客加载失败" @retry="load(true)" />
      <StateEmpty
        v-else-if="!posts.length"
        :description="keyword ? `没有匹配「${keyword}」的博客` : '暂无博客文章'"
      />

      <template v-else>
        <div class="list">
          <article
            v-for="post in posts"
            :key="post.id"
            class="card glass-effect"
            @click="openDetail(post.id)"
          >
            <div class="card-main">
              <h3 class="title ellipsis-1">{{ post.title }}</h3>
              <p class="summary ellipsis-2">{{ post.summary || '暂无摘要' }}</p>
              <div class="meta-row">
                <UserBadge :user-id="post.authorId" :size="20" />
                <span class="dot">·</span>
                <span>{{ formatRelativeTime(post.publishedAt ?? post.createdAt) }}</span>
                <span class="dot">·</span>
                <span>{{ formatCount(post.viewCount) }} 阅读</span>
                <span class="dot">·</span>
                <span>{{ formatCount(post.likeCount) }} 点赞</span>
                <span class="dot">·</span>
                <span>{{ formatCount(post.commentCount) }} 评论</span>
              </div>
              <div v-if="post.tags && post.tags.length" class="card-tags">
                <span v-for="tag in post.tags" :key="tag.id" class="chip">
                  #{{ tag.name }}
                </span>
              </div>
            </div>
            <img v-if="post.cover" class="cover" :src="post.cover" alt="" loading="lazy" />
          </article>
        </div>

        <div v-if="hasMore()" class="load-more">
          <el-button :loading="loadingMore" @click="loadMore">加载更多</el-button>
        </div>
      </template>
    </div>
  </div>
</template>


<style scoped>
.blog-page {
  height: 100%;
  overflow: auto;
  background: var(--bg-app);
}

.inner {
  display: flex;
  flex-direction: column;
  gap: 16px;
  max-width: 900px;
  margin: 0 auto;
  padding: 20px 24px 32px;
}

.head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.head-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

.search {
  width: 200px;
}

.tag-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.tag-pill {
  padding: 4px 12px;
  border-radius: 14px;
  border: 1px solid var(--border-line);
  background: var(--bg-panel);
  color: var(--text-secondary);
  font-size: 12px;
  cursor: pointer;
  transition: all 0.15s ease;
}

.tag-pill:hover {
  color: var(--el-color-primary);
  border-color: var(--el-color-primary);
}

.tag-pill.active {
  background: var(--el-color-primary);
  border-color: var(--el-color-primary);
  color: #fff;
}

.list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.card {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  padding: 16px 20px;
  border: 1px solid var(--border-line);
  border-radius: 14px;
  cursor: pointer;
  transition: transform 0.15s ease, box-shadow 0.15s ease;
}

.card:hover {
  transform: translateY(-2px);
  box-shadow: var(--shadow-md);
}

.card-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.title {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: var(--text-primary);
}

.summary {
  margin: 0;
  font-size: 13px;
  line-height: 1.6;
  color: var(--text-secondary);
}

.meta-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 4px;
  font-size: 11px;
  color: var(--text-secondary);
}

.meta-row .dot {
  opacity: 0.5;
}

.card-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 2px;
}

.chip {
  font-size: 11px;
  color: var(--el-color-primary);
}

.cover {
  width: 120px;
  height: 80px;
  border-radius: 8px;
  object-fit: cover;
  flex: none;
}

.load-more {
  display: flex;
  justify-content: center;
  padding: 8px 0;
}
</style>


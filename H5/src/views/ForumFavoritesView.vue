<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { showConfirmDialog, showToast } from 'vant';

import * as forumApi from '@/api/modules/forum';
import AuthorLine from '@/components/AuthorLine.vue';
import StateBlock from '@/components/StateBlock.vue';
import { useNavBack } from '@/composables/useNavBack';
import { usePagedList } from '@/composables/usePagedList';
import type { ForumFavoriteDto } from '@/types/forum';
import { formatDateTime, formatTime } from '@/utils/format';

const goBack = useNavBack();
const busyId = ref('');

const { items, loading, refreshing, finished, error, loaded, totalCount, load, reload, refresh, drop } =
  usePagedList<ForumFavoriteDto>((pageIndex, pageSize) => forumApi.getFavorites(pageIndex, pageSize));

onMounted(() => void reload());

/**
 * Core 的 topics/{id}/favorite 是 toggle 语义，收藏列表里调用即为取消收藏；
 * 取消后本地移除并同步计数，不整表重载。
 */
async function unfavorite(topic: ForumFavoriteDto) {
  if (busyId.value) {
    return;
  }
  try {
    await showConfirmDialog({
      title: '取消收藏',
      message: `取消收藏“${topic.title}”？主题本身不受影响。`,
    });
  } catch {
    return;
  }
  busyId.value = topic.id;
  try {
    await forumApi.toggleFavorite(topic.id);
    drop((item) => item.id === topic.id);
    showToast('已取消收藏');
  } catch {
    // 拦截器已提示；失败保留这行收藏
  } finally {
    busyId.value = '';
  }
}
</script>

<template>
  <div class="fav-page">
    <van-nav-bar title="论坛收藏" left-arrow fixed placeholder @click-left="goBack" />

    <div class="fav-body">
      <p v-if="loaded && !error && items.length" class="fav-summary">
        共收藏 <b class="num">{{ totalCount }}</b> 个主题，按收藏时间倒序
      </p>
      <van-pull-refresh v-model="refreshing" @refresh="refresh">
        <StateBlock
          :loading="!loaded && !error"
          :error="error && !items.length"
          :empty="loaded && !error && items.length === 0"
          empty-text="还没有收藏主题，在主题详情点“收藏”即可"
          @retry="reload()"
        >
          <van-list
            v-model:loading="loading"
            v-model:error="error"
            class="fav-list"
            :immediate-check="false"
            :finished="finished"
            error-text="加载失败，点击重试"
            finished-text="没有更多了"
            @load="load"
          >
            <div v-for="topic in items" :key="topic.id" class="fav-item">
              <router-link class="fav-link" :to="{ name: 'topic-detail', params: { id: topic.id } }">
                <div class="fav-user">
                  <AuthorLine
                    :user-id="topic.authorId"
                    :name="topic.authorName"
                    :avatar="topic.authorAvatar"
                    :link="false"
                  />
                  <span v-if="topic.boardName" class="chip fav-board">{{ topic.boardName }}</span>
                </div>
                <h2 class="fav-title">{{ topic.title }}</h2>
                <div class="fav-foot">
                  <span>收藏于 {{ formatDateTime(topic.favoriteAt, false) }}</span>
                  <span class="tools fav-metrics">
                    <span class="metric">
                      <van-icon name="chat-o" />
                      <span class="num">{{ topic.replyCount }}</span>
                    </span>
                    <span class="metric">
                      <van-icon name="like-o" />
                      <span class="num">{{ topic.likeCount }}</span>
                    </span>
                    <span class="fav-time">{{ formatTime(topic.createdAt) }}</span>
                  </span>
                </div>
              </router-link>
              <button
                type="button"
                class="fav-cancel"
                :disabled="busyId === topic.id"
                @click="unfavorite(topic)"
              >
                {{ busyId === topic.id ? '正在取消' : '取消收藏' }}
              </button>
            </div>
          </van-list>
        </StateBlock>
      </van-pull-refresh>
    </div>
  </div>
</template>

<style scoped>
.fav-page {
  min-height: 100%;
  padding-bottom: var(--h5-page-bottom);
  background: var(--h5-bg);
}

.fav-body {
  padding: var(--h5-gap-md) var(--h5-gap-lg) 0;
}

.fav-summary {
  margin: 0 0 var(--h5-gap-sm);
  color: var(--h5-text-tertiary);
  font-size: 12px;
}

.fav-list {
  overflow: hidden;
  border: 1px solid var(--h5-border);
  border-radius: var(--h5-radius-card);
  background: var(--h5-card);
}

.fav-list :deep(.van-list__loading),
.fav-list :deep(.van-list__finished-text),
.fav-list :deep(.van-list__error-text) {
  color: var(--h5-text-tertiary);
  font-size: 12px;
  line-height: 40px;
}

.fav-item {
  border-bottom: 1px solid var(--h5-hairline);
}

.fav-item:last-child {
  border-bottom: 0;
}

.fav-link {
  display: block;
  padding: var(--h5-gap-md) var(--h5-gap-md) var(--h5-gap-sm);
  color: inherit;
  text-decoration: none;
}

.fav-link:active {
  background: var(--h5-fill);
}

.fav-user {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-sm);
  min-width: 0;
}

.fav-user :deep(.author-line) {
  flex: 1;
}

.fav-board {
  flex: none;
  max-width: 40%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.fav-title {
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  margin: var(--h5-gap-sm) 0;
  color: var(--h5-text);
  font-size: 16px;
  font-weight: 400;
  line-height: 24px;
}

.fav-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  color: var(--h5-text-tertiary);
  font-size: 12px;
}

.fav-metrics {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-md);
}

.fav-time {
  color: var(--h5-text-tertiary);
}

.fav-cancel {
  display: block;
  margin: 0 var(--h5-gap-md) var(--h5-gap-md) auto;
  padding: 5px 14px;
  border: 1px solid var(--h5-border);
  border-radius: var(--h5-radius-pill);
  background: transparent;
  color: var(--h5-text-secondary);
  font-size: 12px;
  line-height: 18px;
}

.fav-cancel:active {
  background: var(--h5-fill);
}

.fav-cancel[disabled] {
  opacity: 0.5;
}
</style>

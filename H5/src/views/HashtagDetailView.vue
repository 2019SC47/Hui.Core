<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { showToast } from 'vant';

import { isNotFound } from '@/api/http';
import { followTopic, getTopic, getTopicContents, unfollowTopic } from '@/api/modules/topic';
import AuthorLine from '@/components/AuthorLine.vue';
import StateBlock from '@/components/StateBlock.vue';
import { useCursorList } from '@/composables/useCursorList';
import { useNavBack } from '@/composables/useNavBack';
import { useRequireLogin } from '@/composables/useRequireLogin';
import { useAuthorStore } from '@/stores/authors';
import { useAuthStore } from '@/stores/auth';
import type { TopicContentDto, TopicDto } from '@/types/topic';
import { formatCount } from '@/utils/format';
import { topicContentRoute, topicContentTitle, topicCoverUrl, topicTypeIcon, topicTypeLabel } from '@/utils/topic';

const route = useRoute();
const router = useRouter();
const goBack = useNavBack();
const auth = useAuthStore();
const authors = useAuthorStore();
const requireLogin = useRequireLogin();

const topicId = String(route.params.id ?? '');

const topic = ref<TopicDto | null>(null);
const loading = ref(false);
const failed = ref(false);
/** Core 对不存在与已停用的话题都回空体 404，这里要把它和网络失败分开说 */
const notFound = ref(false);
const followBusy = ref(false);

const contents = useCursorList<TopicContentDto>((cursor, size) =>
  getTopicContents(topicId, cursor, size),
);

/** 内容行只有 authorId，昵称头像统一走批量缓存，不逐行打接口 */
watch(
  () => contents.items.value.length,
  () => {
    void authors
      .ensure(contents.items.value.map((item) => item.authorId))
      .catch(() => undefined);
  },
);

async function loadTopic() {
  loading.value = true;
  failed.value = false;
  notFound.value = false;
  try {
    topic.value = await getTopic(topicId);
  } catch (error) {
    topic.value = null;
    notFound.value = isNotFound(error);
    failed.value = !notFound.value;
  } finally {
    loading.value = false;
  }
}

function reloadAll() {
  return Promise.all([loadTopic(), contents.reload()]);
}

onMounted(() => void reloadAll());

const isMine = computed(() => !!topic.value && topic.value.creatorUserId === auth.userId);
const cover = computed(() => topicCoverUrl(topic.value?.coverFileId ?? null));
const followed = computed(() => topic.value?.followed ?? false);

/** 关注与取关都让服务端重新给一次详情：关注数不靠本地加减 */
async function toggleFollow() {
  if (!topic.value || followBusy.value) {
    return;
  }
  if (!requireLogin()) {
    return;
  }
  const willFollow = !followed.value;
  followBusy.value = true;
  try {
    if (willFollow) {
      await followTopic(topic.value.id);
    } else {
      await unfollowTopic(topic.value.id);
    }
    await loadTopic();
    showToast(willFollow ? '已关注' : '已取消关注');
  } catch {
    // 失败原因已由请求层 toast，详情保持原样
  } finally {
    followBusy.value = false;
  }
}

function openEdit() {
  void router.push({ name: 'hashtag-edit', params: { id: topicId } });
}

function contentRoute(item: TopicContentDto) {
  return topicContentRoute(item);
}
</script>

<template>
  <div class="td-page">
    <van-nav-bar title="话题" left-arrow fixed placeholder @click-left="goBack" />

    <StateBlock
      :loading="loading"
      :error="failed"
      :empty="notFound"
      empty-text="这个话题不存在或已被停用"
      @retry="reloadAll"
    >
      <template v-if="topic">
        <section class="td-head card">
          <div class="td-cover">
            <van-image v-if="cover" class="td-cover__img" :src="cover" fit="cover" />
            <span v-else class="td-cover__img td-cover__img--empty">#</span>
          </div>
          <div class="td-main">
            <h1 class="td-name">{{ topic.name }}</h1>
            <p class="td-code num">#{{ topic.code }}</p>
            <div class="td-stats">
              <span class="stat">
                <b class="num">{{ formatCount(topic.followerCount) }}</b>
                关注
              </span>
              <span class="stat">
                <b class="num">{{ formatCount(topic.contentCount) }}</b>
                内容
              </span>
            </div>
          </div>
          <div class="td-side">
            <van-button
              type="primary"
              size="small"
              round
              :loading="followBusy"
              :plain="followed"
              @click="toggleFollow"
            >
              {{ followed ? '已关注' : '关注' }}
            </van-button>
            <button v-if="isMine" type="button" class="td-edit" @click="openEdit">编辑</button>
          </div>
        </section>

        <p v-if="topic.description" class="td-desc">{{ topic.description }}</p>

        <h2 class="section-head td-sec">
          话题下的内容
          <small>按收录时间，只展示已公开的</small>
        </h2>

        <van-pull-refresh v-model="contents.refreshing.value" @refresh="contents.refresh">
          <StateBlock
            :loading="!contents.loaded.value && !contents.error.value"
            :error="contents.error.value && !contents.items.value.length"
            :empty="contents.loaded.value && !contents.error.value && contents.items.value.length === 0"
            empty-text="这个话题还没有收录内容"
            @retry="contents.reload"
          >
            <van-list
              v-model:loading="contents.loading.value"
              v-model:error="contents.error.value"
              class="card-list"
              :immediate-check="false"
              :finished="contents.finished.value"
              error-text="加载失败，点击重试"
              finished-text="没有更多了"
              @load="contents.load"
            >
              <template v-for="item in contents.items.value" :key="`${item.targetType}-${item.targetId}`">
                <component
                  :is="contentRoute(item) ? 'router-link' : 'div'"
                  class="td-item card"
                  :class="{ 'td-item--plain': !contentRoute(item) }"
                  :to="contentRoute(item) || undefined"
                >
                  <div class="td-item__cover">
                    <van-image
                      v-if="item.cover"
                      class="td-item__img"
                      :src="item.cover"
                      fit="cover"
                    />
                    <span v-else class="td-item__img td-item__img--empty">
                      <i class="iconfont" :class="topicTypeIcon(item.targetType)" />
                    </span>
                  </div>
                  <div class="td-item__body">
                    <span class="chip td-item__type">{{ topicTypeLabel(item.targetType) || '内容' }}</span>
                    <h3 class="td-item__title">{{ topicContentTitle(item) || '未命名内容' }}</h3>
                    <p v-if="item.title?.trim() && item.summary" class="td-item__summary">{{ item.summary }}</p>
                    <AuthorLine
                      class="td-item__author"
                      :user-id="item.authorId"
                      :created-at="item.contentCreatedAt"
                      :link="false"
                    />
                  </div>
                </component>
              </template>
            </van-list>
          </StateBlock>
        </van-pull-refresh>
      </template>
    </StateBlock>
  </div>
</template>

<style scoped>
.td-page {
  min-height: 100%;
  padding: var(--h5-gap-md) var(--h5-gap-lg) var(--h5-page-bottom);
  background: var(--h5-bg);
}

.td-head {
  display: grid;
  grid-template-columns: 76px 1fr auto;
  align-items: start;
  gap: var(--h5-gap-md);
  padding: var(--h5-gap-md);
}

.td-cover {
  overflow: hidden;
  height: 76px;
  border-radius: var(--h5-radius-btn);
}

.td-cover__img {
  display: block;
  width: 100%;
  height: 100%;
  background: var(--h5-fill);
}

.td-cover__img--empty {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--h5-text-tertiary);
  font-size: 28px;
  font-weight: 600;
  line-height: 1;
}

.td-main {
  min-width: 0;
}

.td-name {
  margin: 0;
  overflow: hidden;
  color: var(--h5-text);
  font-size: 17px;
  font-weight: 600;
  line-height: 24px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.td-code {
  margin: 2px 0 0;
  color: var(--h5-text-tertiary);
  font-size: 12px;
  line-height: 18px;
}

/* 封面下两列计数：与个人主页统计行同一形态，只换更小字号 */
.td-stats {
  display: flex;
  margin-top: var(--h5-gap-sm);
}

.td-side {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: var(--h5-gap-sm);
}

.td-edit {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--h5-text-secondary);
  font-size: 13px;
  line-height: 20px;
}

.td-edit:active {
  opacity: 0.6;
}

.td-desc {
  margin: var(--h5-gap-md) 0 0;
  color: var(--h5-text-secondary);
  font-size: 14px;
  line-height: 22px;
  white-space: pre-wrap;
}

.td-sec {
  margin-top: var(--h5-gap-xl);
}

.td-item {
  display: grid;
  grid-template-columns: 88px 1fr;
  gap: var(--h5-gap-md);
  padding: var(--h5-gap-md);
  color: inherit;
  text-decoration: none;
}

.td-item:active {
  background: var(--h5-fill);
}

/* 认不出承接页的类型不做成可点样子 */
.td-item--plain:active {
  background: transparent;
}

.td-item__cover {
  overflow: hidden;
  height: 62px;
  border-radius: var(--h5-radius-btn);
}

.td-item__img {
  display: block;
  width: 100%;
  height: 100%;
  background: var(--h5-fill);
}

.td-item__img--empty {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--h5-text-tertiary);
  font-size: 20px;
}

.td-item__body {
  display: flex;
  flex-direction: column;
  gap: var(--h5-gap-xs);
  min-width: 0;
}

.td-item__type {
  align-self: flex-start;
  font-size: 11px;
}

.td-item__title {
  display: -webkit-box;
  margin: 0;
  overflow: hidden;
  color: var(--h5-text);
  font-size: 15px;
  font-weight: 600;
  line-height: 22px;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.td-item__summary {
  display: -webkit-box;
  margin: 0;
  overflow: hidden;
  color: var(--h5-text-secondary);
  font-size: 13px;
  line-height: 19px;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.td-item__author {
  margin-top: auto;
  font-size: 12px;
}
</style>

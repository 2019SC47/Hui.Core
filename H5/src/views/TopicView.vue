<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { showToast } from 'vant';

import * as topicApi from '@/api/modules/topic';
import AuthorLine from '@/components/AuthorLine.vue';
import StateBlock from '@/components/StateBlock.vue';
import { useCursorList } from '@/composables/useCursorList';
import { useNavBack } from '@/composables/useNavBack';
import { useRequireLogin } from '@/composables/useRequireLogin';
import { useAuthStore } from '@/stores/auth';
import { useAuthorStore } from '@/stores/authors';
import type { TopicContentDto, TopicDto } from '@/types/topic';
import { formatCount } from '@/utils/format';
import {
  topicContentIcon,
  topicContentLabel,
  topicContentSummary,
  topicContentTarget,
  topicContentTitle,
} from '@/utils/topic';

/** 话题详情：话题资料 + 跨内容时间流（博客 / 论坛主题 / 动态 / 视频），服务端不做推荐排序 */
const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const authors = useAuthorStore();
const goBack = useNavBack();
const requireLogin = useRequireLogin();

const topicId = String(route.params.id);
const topic = ref<TopicDto | null>(null);
const topicLoading = ref(true);
const topicError = ref(false);
const followBusy = ref(false);

const contents = useCursorList<TopicContentDto>((cursor) =>
  topicApi.getTopicContents(topicId, cursor, topicApi.TOPIC_PAGE_SIZE),
);

const missing = computed(() => !topicLoading.value && !topicError.value && !topic.value);
const editable = computed(() => Boolean(topic.value) && topic.value?.creatorUserId === auth.userId);

async function loadTopic() {
  topicLoading.value = true;
  topicError.value = false;
  try {
    topic.value = await topicApi.getTopic(topicId);
  } catch {
    topicError.value = true;
  } finally {
    topicLoading.value = false;
  }
}

/** 内容流只回 authorId，交给批量用户接口补齐，不在每行单独请求 */
async function loadContents() {
  const before = contents.items.value.length;
  await contents.load();
  const added = contents.items.value.slice(before);
  if (added.length) {
    void authors.ensure(added.map((item) => item.authorId)).catch(() => undefined);
  }
}

/** 关注 / 取关：详情里 followed 是服务端真实状态，翻转后的计数与 Core 的插入 / 删除分支一致 */
async function toggleFollow() {
  if (!topic.value || !requireLogin() || followBusy.value) {
    return;
  }
  followBusy.value = true;
  try {
    if (topic.value.followed) {
      await topicApi.unfollowTopic(topic.value.id);
      topic.value.followed = false;
      topic.value.followerCount = Math.max(0, topic.value.followerCount - 1);
      showToast('已取消关注');
      return;
    }
    await topicApi.followTopic(topic.value.id);
    topic.value.followed = true;
    topic.value.followerCount += 1;
    showToast('已关注');
  } finally {
    followBusy.value = false;
  }
}

<template>
  <div class="th-page">
    <van-nav-bar :title="topic?.name || '话题'" left-arrow fixed placeholder @click-left="goBack">
      <template v-if="editable" #right>
        <span class="nav-action" @click="router.push({ name: 'topic-edit', params: { id: topicId } })">
          编辑
        </span>
      </template>
    </van-nav-bar>

    <StateBlock
      :loading="topicLoading"
      :error="topicError"
      :empty="missing"
      empty-text="话题不存在或已停用"
      @retry="loadTopic"
    >
      <section v-if="topic" class="th-head card">
        <h1 class="th-name"><span class="th-sign">#</span>{{ topic.name }}</h1>
        <div class="th-meta">
          <span class="chip th-code">{{ topic.code }}</span>
          <span class="th-stat num">{{ formatCount(topic.followerCount) }} 关注</span>
          <span class="th-stat num">{{ formatCount(topic.contentCount) }} 内容</span>
        </div>
        <p v-if="topic.description" class="th-desc">{{ topic.description }}</p>
        <van-button
          class="th-follow"
          round
          size="small"
          :type="topic.followed ? 'default' : 'primary'"
          :loading="followBusy"
          @click="toggleFollow"
        >
          {{ topic.followed ? '已关注' : '关注话题' }}
        </van-button>
      </section>

      <div v-if="topic" class="th-body">
        <h2 class="section-head th-sec">
          话题内容
          <small v-if="contents.loaded.value" class="num">{{ topic.contentCount }} 条</small>
        </h2>

        <van-pull-refresh v-model="contents.refreshing.value" @refresh="contents.refresh">
          <StateBlock
            :loading="!contents.loaded.value && !contents.error.value"
            :error="contents.error.value && !contents.items.value.length"
            :empty="
              contents.loaded.value && !contents.error.value && contents.items.value.length === 0
            "
            empty-text="这个话题下还没有内容"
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
              @load="loadContents"
            >
              <article
                v-for="item in contents.items.value"
                :key="`${item.targetType}-${item.targetId}`"
                class="th-row card"
                @click="openContent(item)"
              >
                <span class="th-row__thumb">
                  <van-image v-if="item.cover" class="th-row__img" :src="item.cover" fit="cover" />
                  <span v-else class="th-row__img th-row__img--empty">
                    <i class="iconfont" :class="topicContentIcon(item.targetType)" />
                  </span>
                </span>
                <div class="th-row__body">
                  <span class="chip chip--accent th-row__type">
                    {{ topicContentLabel(item.targetType) }}
                  </span>
                  <h3 class="th-row__title">{{ topicContentTitle(item) }}</h3>
                  <p v-if="topicContentSummary(item)" class="th-row__summary">
                    {{ topicContentSummary(item) }}
                  </p>
                  <AuthorLine
                    class="th-row__author"
                    :user-id="item.authorId"
                    :link="false"
                    :created-at="item.contentCreatedAt || item.boundAt"
                  />
                </div>
              </article>
<style scoped>
.th-page {
  min-height: 100%;
  background: var(--h5-bg);
}

.th-head {
  margin: var(--h5-gap-md) var(--h5-gap-lg) 0;
  padding: var(--h5-gap-lg);
}

.th-name {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  line-height: 28px;
}

.th-sign,
.th-code {
  color: var(--h5-primary);
}

.th-code {
  font-weight: 400;
}

.th-meta {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-md);
  margin-top: var(--h5-gap-sm);
}

.th-stat {
  color: var(--h5-text-tertiary);
  font-size: 12px;
}

.th-desc {
  margin: var(--h5-gap-sm) 0 0;
  color: var(--h5-text-secondary);
  font-size: 14px;
  line-height: 22px;
  word-break: break-word;
}

.th-follow {
  margin-top: var(--h5-gap-md);
}

.th-body {
  padding: var(--h5-gap-lg) var(--h5-gap-lg) var(--h5-page-bottom);
}

.th-sec {
  margin-top: 0;
}

.th-row {
  display: grid;
  grid-template-columns: 96px 1fr;
  gap: var(--h5-gap-md);
  padding: var(--h5-gap-md);
}

.th-row:active {
  background: var(--h5-fill);
}

.th-row__thumb {
  overflow: hidden;
  height: 72px;
  border-radius: var(--h5-radius-btn);
}

.th-row__img {
  display: block;
  width: 100%;
  height: 100%;
  background: var(--h5-fill);
}

.th-row__img--empty {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--h5-text-tertiary);
  font-size: 20px;
}

.th-row__body {
  display: flex;
  flex-direction: column;
  gap: var(--h5-gap-xs);
  min-width: 0;
}

.th-row__type {
  align-self: flex-start;
  font-size: 11px;
}

.th-row__title {
  display: -webkit-box;
  margin: 0;
  overflow: hidden;
  font-size: 15px;
  font-weight: 600;
  line-height: 22px;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.th-row__summary {
  margin: 0;
  overflow: hidden;
  color: var(--h5-text-secondary);
  font-size: 13px;
  line-height: 18px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.th-row__author {
  margin-top: auto;
  font-size: 12px;
}
</style>
            </van-list>
          </StateBlock>
        </van-pull-refresh>
      </div>
    </StateBlock>
  </div>
</template>
function openContent(item: TopicContentDto) {
  const target = topicContentTarget(item.targetType, item.targetId);
  if (target) {
    void router.push(target);
  }
}

onMounted(() => {
  void loadTopic();
  void contents.reload();
});
</script>
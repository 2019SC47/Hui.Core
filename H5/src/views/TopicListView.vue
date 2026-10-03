<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { showToast } from 'vant';

import * as topicApi from '@/api/modules/topic';
import StateBlock from '@/components/StateBlock.vue';
import { useCursorList } from '@/composables/useCursorList';
import { useRequireLogin } from '@/composables/useRequireLogin';
import { useAuthStore } from '@/stores/auth';
import type { TopicDto } from '@/types/topic';

/** 话题广场：搜全部话题、看已关注话题，并随行关注 / 取关 */
const router = useRouter();
const auth = useAuthStore();
const requireLogin = useRequireLogin();

const keyword = ref('');
const scope = ref<'all' | 'followed'>('all');
const busyId = ref('');

const list = useCursorList<TopicDto>((cursor) =>
  topicApi.getTopics(cursor, topicApi.TOPIC_PAGE_SIZE, keyword.value, scope.value === 'followed'),
);

/** 「我关注的」是登录态接口，匿名停在全部话题，不静默改成空列表 */
const canQuery = computed(() => scope.value === 'all' || auth.isLogin);

function runSearch(value: string) {
  keyword.value = value;
  if (canQuery.value) {
    void list.reload();
  } else {
    scope.value = 'all';
    void list.reload();
  }
}

function onScopeChange(name: string | number) {
  scope.value = name === 'followed' ? 'followed' : 'all';
  if (canQuery.value) {
    void list.reload();
  }
}

/** 关注 / 取关服务端幂等，成功后只翻转该行，不整页重载丢滚动位置 */
async function toggleFollow(topic: TopicDto) {
  if (!requireLogin() || busyId.value) {
    return;
  }
  busyId.value = topic.id;
  try {
    if (topic.followed) {
      await topicApi.unfollowTopic(topic.id);
      topic.followed = false;
      topic.followerCount = Math.max(0, topic.followerCount - 1);
      // 已关注筛选下这行已不属于当前列表，直接移除
      if (scope.value === 'followed') {
        list.items.value = list.items.value.filter((item) => item.id !== topic.id);
      }
      showToast('已取消关注');
      return;
    }
    await topicApi.followTopic(topic.id);
    topic.followed = true;
    topic.followerCount += 1;
    showToast('已关注');
  } finally {
    busyId.value = '';
  }
}

onMounted(() => void list.reload());
</script>

<template>
  <div class="topic-page">
    <van-nav-bar title="话题广场" left-arrow fixed placeholder @click-left="router.back()">
      <template #right>
        <span class="nav-action" @click="router.push({ name: 'topic-create' })">创建</span>
      </template>
    </van-nav-bar>

    <van-search
      :model-value="keyword"
      placeholder="搜索话题名称或编码"
      @update:model-value="keyword = $event"
      @search="runSearch"
      @clear="runSearch('')"
    />

    <van-tabs v-model:active="scope" class="topic-tabs" line-width="24" @change="onScopeChange">
      <van-tab title="全部话题" name="all" />
      <van-tab title="我关注的" name="followed" />
    </van-tabs>

    <div class="page page--flush">
      <div v-if="!canQuery" class="topic-guard card">
        <p class="topic-guard__text">登录后才能查看你关注的话题</p>
        <van-button type="primary" size="small" round @click="requireLogin()">立即登录</van-button>
      </div>

      <van-pull-refresh v-else v-model="list.refreshing.value" @refresh="list.refresh">
        <StateBlock
          :loading="!list.loaded.value && !list.error.value"
          :error="list.error.value && !list.items.value.length"
          :empty="list.loaded.value && !list.error.value && list.items.value.length === 0"
          :empty-text="
            keyword ? '没有匹配的话题' : scope === 'followed' ? '还没有关注任何话题' : '还没有话题'
          "
          @retry="list.reload"
        >
          <van-list
            v-model:loading="list.loading.value"
            v-model:error="list.error.value"
            class="card-list"
            :immediate-check="false"
            :finished="list.finished.value"
            error-text="加载失败，点击重试"
            finished-text="没有更多了"
            @load="list.load"
          >
            <article v-for="topic in list.items.value" :key="topic.id" class="topic-row card">
              <button
                type="button"
                class="topic-row__main"
                @click="router.push({ name: 'topic-view', params: { id: topic.id } })"
              >
                <span class="topic-row__name">
                  <span class="topic-row__sign">#</span>{{ topic.name }}
                  <span class="chip topic-row__code">{{ topic.code }}</span>
                </span>
                <span v-if="topic.description" class="topic-row__desc">{{ topic.description }}</span>
                <span class="topic-row__meta num">
                  {{ topic.followerCount }} 关注 · {{ topic.contentCount }} 内容
                </span>
              </button>
              <van-button
                class="topic-row__follow"
<style scoped>
.topic-page {
  min-height: 100%;
  background: var(--h5-bg);
}

.topic-tabs :deep(.van-tabs__wrap) {
  border-bottom: 1px solid var(--h5-hairline);
  background: var(--h5-card);
}

.topic-guard {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--h5-gap-md);
  padding: var(--h5-gap-xl) var(--h5-gap-lg);
}

.topic-guard__text {
  margin: 0;
  color: var(--h5-text-secondary);
  font-size: 14px;
}

.topic-row {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-md);
  padding: var(--h5-gap-md);
}

.topic-row__main {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: var(--h5-gap-xs);
  min-width: 0;
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  text-align: left;
}

.topic-row__name {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-sm);
  overflow: hidden;
  font-size: 15px;
  font-weight: 600;
  line-height: 22px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.topic-row__sign {
  color: var(--h5-primary);
}

.topic-row__code {
  flex: none;
  color: var(--h5-text-tertiary);
  font-weight: 400;
}

.topic-row__desc {
  display: -webkit-box;
  overflow: hidden;
  color: var(--h5-text-secondary);
  font-size: 13px;
  line-height: 19px;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.topic-row__meta {
  color: var(--h5-text-tertiary);
  font-size: 12px;
  line-height: 18px;
}

.topic-row__follow {
  flex: none;
}
</style>
                size="small"
                round
                :type="topic.followed ? 'default' : 'primary'"
                :loading="busyId === topic.id"
                @click="toggleFollow(topic)"
              >
                {{ topic.followed ? '已关注' : '关注' }}
              </van-button>
            </article>
          </van-list>
        </StateBlock>
      </van-pull-refresh>
    </div>
  </div>
</template>
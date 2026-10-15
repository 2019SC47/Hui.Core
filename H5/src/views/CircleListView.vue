<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import { getCircles } from '@/api/modules/circle';
import StateBlock from '@/components/StateBlock.vue';
import { useCursorList } from '@/composables/useCursorList';
import { useNavBack } from '@/composables/useNavBack';
import { useRequireLogin } from '@/composables/useRequireLogin';
import { useAuthStore } from '@/stores/auth';
import type { CircleDto } from '@/types/circle';
import { formatCount } from '@/utils/format';
import { CIRCLE_JOIN_POLICY_TEXT, CIRCLE_VISIBILITY_TEXT, circleAvatarUrl } from '@/utils/circle';

const route = useRoute();
const router = useRouter();
const goBack = useNavBack();
const auth = useAuthStore();
const requireLogin = useRequireLogin();

/** 数字页签名：未登录被拨回"全部"时值从 1 变 0，Vant 才会重新同步，否则页签与数据会不一致 */
const activeTab = ref<number>(route.query.scope === 'joined' && auth.isLogin ? 1 : 0);
const keyword = ref('');

/** 圈子流与话题同一套 (created_at, id) 双键游标：没有页码也没有总数，到底只看服务端 hasMore */
const circles = useCursorList<CircleDto>((cursor, size) =>
  getCircles(
    {
      keyword: keyword.value.trim() || undefined,
      joinedOnly: activeTab.value === 1 && auth.isLogin ? true : undefined,
    },
    cursor,
    size,
  ),
);

void circles.reload();

/** 换页签要拿空游标重问一次，旧页签的游标对新条件没有意义 */
watch(activeTab, () => void circles.reload());

const emptyText = computed(() => {
  if (activeTab.value === 1) {
    return '你还没有加入任何圈子';
  }
  return keyword.value.trim() ? '没有匹配的圈子' : '还没有圈子';
});

function onScopeChange(name: string | number) {
  if (Number(name) === 1 && !auth.isLogin) {
    activeTab.value = 0;
    requireLogin();
    return;
  }
  activeTab.value = Number(name);
}

function openCreate() {
  if (requireLogin()) {
    void router.push({ name: 'circle-new' });
  }
}

function visibilityText(circle: CircleDto): string {
  return CIRCLE_VISIBILITY_TEXT[circle.visibility] || circle.visibility;
}
</script>

<template>
  <div class="circle-page">
    <van-nav-bar title="圈子" left-arrow fixed placeholder @click-left="goBack">
      <template #right>
        <button type="button" class="circle-create" @click="openCreate">
          <van-icon name="plus" size="16" />
          创建
        </button>
      </template>
    </van-nav-bar>

    <div class="circle-head card">
      <van-search
        v-model="keyword"
        class="circle-search"
        shape="round"
        placeholder="搜索圈子名称或编码"
        @search="circles.reload"
        @clear="circles.reload"
      />
      <van-tabs :active="activeTab" shrink line-width="20" @change="onScopeChange">
        <van-tab title="全部圈子" :name="0" />
        <van-tab title="我的圈子" :name="1" />
      </van-tabs>
    </div>

    <div class="circle-body">
      <van-pull-refresh v-model="circles.refreshing.value" @refresh="circles.refresh">
        <StateBlock
          :loading="!circles.loaded.value && !circles.error.value"
          :error="circles.error.value && !circles.items.value.length"
          :empty="circles.loaded.value && !circles.error.value && circles.items.value.length === 0"
          :empty-text="emptyText"
          @retry="circles.reload"
        >
          <van-list
            v-model:loading="circles.loading.value"
            v-model:error="circles.error.value"
            class="card-list"
            :immediate-check="false"
            :finished="circles.finished.value"
            error-text="加载失败，点击重试"
            finished-text="没有更多了"
            @load="circles.load"
          >
            <router-link
              v-for="circle in circles.items.value"
              :key="circle.id"
              class="circle card"
              :to="{ name: 'circle-detail', params: { id: circle.id } }"
            >
              <div class="circle__cover">
                <van-image v-if="circleAvatarUrl(circle.avatarFileId)" class="circle__img" :src="circleAvatarUrl(circle.avatarFileId)" fit="cover" />
                <span v-else class="circle__img circle__img--empty">{{ circle.name.slice(0, 1) }}</span>
              </div>
              <div class="circle__body">
                <h3 class="circle__name">{{ circle.name }}</h3>
                <p class="circle__code num">{{ circle.code }}</p>
                <p v-if="circle.description" class="circle__desc">{{ circle.description }}</p>
                <p class="circle__meta">
                  <span class="num">{{ formatCount(circle.memberCount) }} 成员</span>
                  <span>{{ visibilityText(circle) }}</span>
                  <span>{{ CIRCLE_JOIN_POLICY_TEXT[circle.joinPolicy] || circle.joinPolicy }}</span>
                  <span v-if="circle.isMember" class="badge badge--state-done circle__joined">已加入</span>
                </p>
              </div>
            </router-link>
          </van-list>
        </StateBlock>
      </van-pull-refresh>
    </div>
  </div>
</template>

<style scoped>
.circle-create {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--h5-primary);
  font-size: 14px;
}

.circle-page {
  min-height: 100%;
  padding: var(--h5-gap-md) var(--h5-gap-lg) var(--h5-page-bottom);
  background: var(--h5-bg);
}

.circle-head {
  overflow: hidden;
  padding: var(--h5-gap-sm) 0 var(--h5-gap-xs);
}

.circle-search {
  padding: 0 var(--h5-gap-md);
}

.circle-head :deep(.van-tabs__wrap) {
  padding: 0 var(--h5-gap-sm);
}

.circle-head :deep(.van-tabs__nav) {
  padding: 0;
}

.circle-body {
  margin-top: var(--h5-gap-md);
}

.circle {
  display: grid;
  grid-template-columns: 56px 1fr;
  gap: var(--h5-gap-md);
  padding: var(--h5-gap-md);
  color: inherit;
  text-decoration: none;
}

.circle:active {
  background: var(--h5-fill);
}

.circle__cover {
  overflow: hidden;
  height: 56px;
  border-radius: var(--h5-radius-btn);
}

.circle__img {
  display: block;
  width: 100%;
  height: 100%;
  background: var(--h5-fill);
}

/* 没头像就落中性底 + 首字，不给圈子编图形素材 */
.circle__img--empty {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--h5-primary);
  font-size: 22px;
  font-weight: 600;
  line-height: 1;
}

.circle__body {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.circle__name {
  margin: 0;
  overflow: hidden;
  color: var(--h5-text);
  font-size: 15px;
  font-weight: 600;
  line-height: 22px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.circle__code {
  margin: 0;
  color: var(--h5-text-tertiary);
  font-size: 12px;
  line-height: 18px;
}

.circle__desc {
  display: -webkit-box;
  margin: 2px 0 0;
  overflow: hidden;
  color: var(--h5-text-secondary);
  font-size: 13px;
  line-height: 18px;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.circle__meta {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-md);
  margin: auto 0 0;
  padding-top: var(--h5-gap-xs);
  color: var(--h5-text-tertiary);
  font-size: 12px;
  line-height: 16px;
}

.circle__joined {
  margin-left: auto;
}
</style>

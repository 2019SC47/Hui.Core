<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { showToast } from 'vant';

import * as forumApi from '@/api/modules/forum';
import AuthorLine from '@/components/AuthorLine.vue';
import StateBlock from '@/components/StateBlock.vue';
import { usePagedList } from '@/composables/usePagedList';
import { useRequireLogin } from '@/composables/useRequireLogin';
import type { ForumTopicDto } from '@/types/forum';
import { formatTime } from '@/utils/format';
import { flattenBoards, type BoardOption } from '@/utils/forum';

const route = useRoute();
const router = useRouter();
const requireLogin = useRequireLogin();

const boards = ref<BoardOption[]>([]);
/** 从"我的订阅版块"跳进来时用 query.board 预选，保持筛选上下文 */
const activeBoard = ref(typeof route.query.board === 'string' ? route.query.board : '');
const keyword = ref('');
/** Core 只认两种排序：lastReply（默认，置顶优先）与 createdAt */
const sort = ref<'lastReply' | 'createdAt'>('lastReply');
const essenceOnly = ref(false);

const boardNames = computed(() => new Map(boards.value.map((board) => [board.id, board.name])));
const activeBoardOption = computed(() => boards.value.find((board) => board.id === activeBoard.value));

/** 版块树展开后是"父 / 子"路径，封面与标签只取末级名 */
function leafName(path: string | undefined) {
  if (!path) return '';
  const segments = path.split(' / ');
  return segments[segments.length - 1];
}

const activeBoardName = computed(() => leafName(boardNames.value.get(activeBoard.value)));
const coverTitle = computed(() => activeBoardName.value || '论坛');
const coverMark = computed(() => coverTitle.value.slice(0, 1));

const { items, loading, refreshing, finished, error, loaded, totalCount, load, reload, refresh } =
  usePagedList<ForumTopicDto>((pageIndex, pageSize) =>
    forumApi.getTopics({
      pageIndex,
      pageSize,
      boardId: activeBoard.value || undefined,
      keyword: keyword.value.trim() || undefined,
      sort: sort.value,
      isEssence: essenceOnly.value ? true : undefined,
    }),
  );

watch([activeBoard, sort, essenceOnly], () => void reload());

/** 版块统计来自接口的 topicCount / replyCount，未选版块时只报版块数 */
const coverStats = computed(() => {
  const board = activeBoardOption.value;
  if (board) {
    return [
      { value: totalCount.value, label: '主题' },
      { value: board.replyCount, label: '回复' },
    ];
  }
  return [
    { value: totalCount.value, label: '主题' },
    { value: boards.value.length, label: '个版块' },
  ];
});

const summaryText = computed(() => {
  if (keyword.value) return `搜索：${keyword.value}`;
  const scope = activeBoardName.value ? '该版块下的主题' : '全部主题';
  const order = sort.value === 'createdAt' ? '按最新发布排序' : '按最新回复排序';
  return `${scope}，${order}${essenceOnly.value ? '，只看精华' : ''}`;
});

onMounted(async () => {
  const tree = await forumApi.getBoardTree().catch(() => []);
  boards.value = flattenBoards(tree);
  await reload();
});

function goPublish() {
  void router.push({ name: 'topic-new' });
}

const subscribedActive = computed(() => activeBoardOption.value?.subscribed === true);

/** 订阅与取消订阅是同一对反向写操作，在途时不能再按旧状态发第二次 */
const subscribeBusy = ref(false);

/** 订阅态由 boards/tree 的 subscribed 字段驱动；匿名点击先走登录引导 */
async function toggleSubscribe() {
  const board = activeBoardOption.value;
  if (!board || subscribeBusy.value || !requireLogin()) {
    return;
  }
  const wasSubscribed = board.subscribed === true;
  subscribeBusy.value = true;
  try {
    if (wasSubscribed) {
      await forumApi.unsubscribeBoard(board.id);
    } else {
      await forumApi.subscribeBoard(board.id);
    }
    board.subscribed = !wasSubscribed;
    showToast(wasSubscribed ? '已取消订阅' : '已订阅该版块');
  } finally {
    subscribeBusy.value = false;
  }
}
</script>

<template>
  <div class="forum-page">
    <header class="cover forum-cover">
      <span class="forum-mark">{{ coverMark }}</span>
      <div class="forum-id">
        <h1 class="page-title">{{ coverTitle }}</h1>
        <p class="forum-meta">
          <template v-for="(stat, index) in coverStats" :key="stat.label">
            <span v-if="index"> · </span>
            <span class="num">{{ stat.value }}</span> {{ stat.label }}
          </template>
        </p>
      </div>
    </header>

    <section class="sheet forum-sheet">
      <p class="forum-summary">{{ summaryText }}</p>
      <van-search
        v-model="keyword"
        class="forum-search"
        placeholder="搜索主题标题"
        @search="reload"
        @clear="reload"
      />
      <div class="forum-actions">
        <van-button size="small" type="primary" plain :disabled="!activeBoard" @click="activeBoard = ''">
          {{ activeBoard ? '返回全部版块' : '全部版块' }}
        </van-button>
        <van-button
          v-if="activeBoard"
          size="small"
          :type="subscribedActive ? 'default' : 'primary'"
          plain
          @click="toggleSubscribe"
        >
          {{ subscribedActive ? '已订阅' : '订阅版块' }}
        </van-button>
        <van-button size="small" type="primary" @click="goPublish">＋ 发布主题</van-button>
      </div>
      <div class="forum-mine-links">
        <router-link class="forum-mine-link" :to="{ name: 'forum-subscribed' }">
          <van-icon name="bag-o" /> 我的订阅版块
        </router-link>
        <router-link class="forum-mine-link" :to="{ name: 'forum-favorites' }">
          <van-icon name="star-o" /> 论坛收藏
        </router-link>
      </div>
    </section>

    <div class="forum-body">
      <div class="forum-head">
        <div class="forum-filter">
          <b>全部主题</b>
          <span class="forum-filter-count num">{{ totalCount }} 条</span>
        </div>

        <van-tabs v-model:active="activeBoard" class="forum-tabs" shrink>
          <van-tab title="全部" name="" />
          <van-tab v-for="board in boards" :key="board.id" :title="leafName(board.name)" :name="board.id" />
        </van-tabs>

        <div class="forum-tools">
          <button type="button" class="chip forum-tool" :class="{ 'chip--accent': sort === 'lastReply' }" @click="sort = 'lastReply'">最新回复</button>
          <button type="button" class="chip forum-tool" :class="{ 'chip--accent': sort === 'createdAt' }" @click="sort = 'createdAt'">最新发布</button>
          <button type="button" class="chip forum-tool" :class="{ 'chip--accent': essenceOnly }" @click="essenceOnly = !essenceOnly">只看精华</button>
        </div>
      </div>

      <van-pull-refresh v-model="refreshing" @refresh="refresh">
        <StateBlock
          :loading="!loaded && !error"
          :error="error && !items.length"
          :empty="loaded && !error && items.length === 0"
          empty-text="该版块还没有主题"
          @retry="reload"
        >
          <van-list
            v-model:loading="loading"
            v-model:error="error"
            class="topic-list"
            :immediate-check="false"
            :finished="finished"
            error-text="加载失败，点击重试"
            finished-text="没有更多了"
            @load="load"
          >
            <router-link
              v-for="topic in items"
              :key="topic.id"
              class="topic-item"
              :to="{ name: 'topic-detail', params: { id: topic.id } }"
            >
              <div class="topic-user">
                <AuthorLine
                  :user-id="topic.authorId"
                  :name="topic.authorName"
                  :avatar="topic.authorAvatar"
                  :link="false"
                />
                <template v-if="topic.isTop || topic.isEssence">
                  <span v-if="topic.isTop" class="chip chip--accent topic-flag">置顶</span>
                  <span v-if="topic.isEssence" class="chip chip--accent topic-flag">精华</span>
                </template>
                <span v-else-if="boardNames.get(topic.boardId)" class="chip topic-flag">{{
                  leafName(boardNames.get(topic.boardId))
                }}</span>
              </div>
              <h2 class="topic-title">{{ topic.title }}</h2>
              <div class="topic-foot">
                <span class="topic-time">{{ formatTime(topic.lastReplyAt || topic.createdAt) }}</span>
                <span class="tools topic-metrics">
                  <span class="metric">
                    <van-icon name="chat-o" />
                    <span class="num">{{ topic.replyCount }}</span>
                  </span>
                  <span class="metric">
                    <van-icon name="like-o" />
                    <span class="num">{{ topic.likeCount }}</span>
                  </span>
                  <span class="metric">
                    <van-icon name="eye-o" />
                    <span class="num">{{ topic.viewCount }}</span>
                  </span>
                </span>
              </div>
            </router-link>
          </van-list>
        </StateBlock>
      </van-pull-refresh>
    </div>

    <button type="button" class="forum-publish" @click="goPublish">＋ 立即发布</button>
  </div>
</template>

<style scoped>
.forum-page {
  min-height: 100%;
  padding-bottom: calc(var(--h5-tabbar) + env(safe-area-inset-bottom) + 72px);
  background: var(--h5-bg);
}

/* 封面带：版块徽标压在面板下沿，标题与统计让出徽标宽度 */
.forum-cover {
  position: relative;
  min-height: var(--h5-cover);
  padding-bottom: 30px;
}

/* 徽标下沿正好压进面板 10px，z-index 高于 .sheet 才能盖住底色 */
.forum-mark {
  position: absolute;
  bottom: 14px;
  left: var(--h5-gap-lg);
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 46px;
  height: 46px;
  border-radius: var(--h5-radius-magnet);
  background: var(--h5-primary);
  color: var(--h5-on-cover);
  font-size: 20px;
  font-weight: 600;
}

.forum-id {
  padding-left: 58px;
}

.forum-meta {
  margin: 2px 0 0;
  color: rgb(255 255 255 / 82%);
  font-size: 12px;
  line-height: 18px;
}

/* 面板右上圆角略大，与封面对齐形成专区页的错层；半径控制在 12px 内，不违反圆角约束 */
.forum-sheet {
  padding-top: var(--h5-gap-lg);
  border-radius: var(--h5-radius-card) 12px var(--h5-radius-card) var(--h5-radius-card);
}

.forum-summary {
  margin: 0;
  color: var(--h5-text-secondary);
  font-size: 12px;
  line-height: 20px;
}

.forum-search {
  --van-search-content-background: var(--h5-fill);

  margin: var(--h5-gap-sm) calc(var(--h5-gap-md) * -1) 0;
  padding: 0;
}

.forum-actions {
  display: flex;
  gap: var(--h5-gap-md);
  margin-top: var(--h5-gap-sm);
}

.forum-actions .van-button {
  flex: 1;
  height: 32px;
}

/* 订阅 / 收藏两个"我的"入口：弱化的文字链，不与主操作按钮抢层级 */
.forum-mine-links {
  display: flex;
  justify-content: flex-end;
  gap: var(--h5-gap-xl);
  margin-top: var(--h5-gap-sm);
}

.forum-mine-link {
  display: inline-flex;
  align-items: center;
  gap: var(--h5-gap-xs);
  min-height: 24px;
  color: var(--h5-text-secondary);
  font-size: 12px;
  text-decoration: none;
}

.forum-mine-link:active {
  color: var(--h5-primary);
}

.forum-body {
  margin-top: var(--h5-gap-md);
  background: var(--h5-card);
}

/* 标题行与页签组成的列表头；不用 sticky —— 与 van-tabs 的导航测量在滚动容器里会互相触发重排 */
.forum-head {
  background: var(--h5-card);
}

.forum-filter {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  padding: 8px var(--h5-gap-lg);
  font-size: 15px;
}

.forum-filter-count {
  color: var(--h5-text-tertiary);
  font-size: 12px;
}

.forum-tabs {
  border-bottom: 1px solid var(--h5-hairline);
}

.forum-tabs :deep(.van-tabs__wrap) {
  padding: 0 var(--h5-gap-sm);
  background: var(--h5-card);
}

.forum-tabs :deep(.van-tab--shrink) {
  padding: 0 var(--h5-gap-sm);
}

/* 通栏扁平行 + hairline 分隔，替代上一版的独立卡片 */
.topic-list {
  background: var(--h5-card);
}

/* 排序与精华筛选：一行细胶囊，选中态用强调色 chip */
.forum-tools {
  display: flex;
  gap: var(--h5-gap-sm);
  padding: var(--h5-gap-sm) var(--h5-gap-lg);
  border-bottom: 1px solid var(--h5-hairline);
}

/* 可点的 chip 要够高，与本页 32px 动作按钮同档 */
.forum-tool {
  padding: 3px 12px;
  min-height: 32px;
  border: 0;
  font-size: 12px;
  line-height: 18px;
}

.forum-tool:active {
  opacity: 0.7;
}

.topic-list :deep(.van-list__loading),
.topic-list :deep(.van-list__finished-text),
.topic-list :deep(.van-list__error-text) {
  color: var(--h5-text-tertiary);
  font-size: 12px;
  line-height: 40px;
}

.topic-item {
  display: block;
  padding: var(--h5-gap-md) var(--h5-gap-lg);
  border-bottom: 1px solid var(--h5-hairline);
  color: inherit;
  text-decoration: none;
}

.topic-item:active {
  background: var(--h5-fill);
}

.topic-user {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-sm);
  min-width: 0;
}

.topic-user :deep(.author-line) {
  flex: 1;
}

.topic-flag {
  flex: none;
  max-width: 40%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.topic-title {
  margin: var(--h5-gap-sm) 0;
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  color: var(--h5-text);
  font-size: 16px;
  font-weight: 400;
  line-height: 24px;
}

.topic-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  color: var(--h5-text-tertiary);
  font-size: 12px;
}

.topic-time {
  color: var(--h5-text-tertiary);
  font-size: 12px;
}

.topic-metrics .metric {
  color: inherit;
}

/* 老项目专区页的底部居中悬浮发布胶囊 */
.forum-publish {
  position: fixed;
  bottom: calc(var(--h5-tabbar) + env(safe-area-inset-bottom) + var(--h5-gap-md));
  left: 50%;
  z-index: 99;
  padding: 0 var(--h5-gap-xl);
  transform: translateX(-50%);
  border: 0;
  border-radius: var(--h5-radius-pill);
  background: var(--h5-primary);
  color: var(--h5-on-cover);
  font-size: 14px;
  line-height: 40px;
  box-shadow: var(--h5-shadow-float);
}

.forum-publish:active {
  opacity: 0.88;
}
</style>

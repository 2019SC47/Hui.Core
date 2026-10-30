<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { showConfirmDialog, showToast } from 'vant';

import * as notificationApi from '@/api/modules/notification';
import NotificationRow from '@/components/NotificationRow.vue';
import StateBlock from '@/components/StateBlock.vue';
import { useNavBack } from '@/composables/useNavBack';
import { usePagedList } from '@/composables/usePagedList';
import type { NotificationDto, NotificationUnreadSummaryDto } from '@/types/notification';
import {
  NOTIFICATION_TYPE_OPTIONS,
  notificationTarget,
  notificationTypeLabel,
  notificationUnread,
} from '@/utils/notification';

type ReadFilter = 'all' | 'unread';

const router = useRouter();
const goBack = useNavBack();

const readFilter = ref<ReadFilter>('all');
const typeFilter = ref('');
const summary = ref<NotificationUnreadSummaryDto | null>(null);
/** 全部已读与清空已读共用一个开关，避免两个破坏性操作同时发出去 */
const busy = ref(false);
/** 正在标记已读 / 删除的通知 id，连点同一行时不重复发请求 */
const pendingIds = new Set<string>();
/** 只认最后一次未读汇总响应，并发标记时旧结果不能覆盖新结果 */
let summaryToken = 0;

const { items, loading, refreshing, finished, error, loaded, totalCount, load, reload, refresh, drop } =
  usePagedList<NotificationDto>((pageIndex, pageSize) =>
    // Core 的可选筛选参数不传时必须整个省略，空串会被当成一个筛选值
    notificationApi.getNotifications({
      pageIndex,
      pageSize,
      isRead: readFilter.value === 'unread' ? false : undefined,
      type: typeFilter.value || undefined,
    }),
  );

const unreadTotal = computed(() => notificationUnread(summary.value, ''));
/** null 表示还没成功拿到未读汇总，此时概览提示可重试，而不是当成没有未读 */
const unreadKnown = computed(() => summary.value !== null);
const activeTypeLabel = computed(() => notificationTypeLabel(typeFilter.value));

const listLabel = computed(() => {
  const parts: string[] = [];
  if (readFilter.value === 'unread') {
    parts.push('未读');
  }
  if (typeFilter.value) {
    parts.push(activeTypeLabel.value);
  }
  return parts.length ? `${parts.join('')}通知` : '全部通知';
});

const summaryText = computed(() => {
  if (!unreadKnown.value) {
    return '未读数量暂未获取，下拉可重试';
  }
  return unreadTotal.value ? `${unreadTotal.value} 条未读` : '通知都已读过';
});

const emptyText = computed(() => {
  if (readFilter.value === 'unread') {
    return '没有未读通知';
  }
  return typeFilter.value ? `还没有${activeTypeLabel.value}通知` : '还没有收到通知';
});

/** 未读页签下带上未读数，用户不用切页签就知道有多少条没看 */
const unreadTabTitle = computed(() =>
  unreadTotal.value ? `未读 ${unreadTotal.value}` : '未读',
);

watch([readFilter, typeFilter], () => void reload());

onMounted(() => {
  void reload();
  void loadSummary();
  document.addEventListener('visibilitychange', onVisibilityChange);
  window.addEventListener('online', onVisibilityChange);
});

onBeforeUnmount(() => {
  document.removeEventListener('visibilitychange', onVisibilityChange);
  window.removeEventListener('online', onVisibilityChange);
});

/** H5 在后台被系统挂起时收不到推送，回到前台补拉当前筛选列表与未读数 */
function onVisibilityChange() {
  if (document.visibilityState !== 'visible') return;
  void refreshAll();
}

async function loadSummary() {
  const token = ++summaryToken;
  try {
    const result = await notificationApi.getUnreadSummary();
    if (token === summaryToken) {
      summary.value = result;
    }
  } catch {
    // 汇总请求已静默失败，保留上一次结果，不打断正在翻列表的动作
  }
}

function unreadOf(type: string): number {
  return notificationUnread(summary.value, type);
}

/** 下拉同时刷新列表与未读汇总，概览提示里的「下拉可重试」靠这个闭环 */
async function refreshAll() {
  // 分页请求在途时重置列表会让旧页数据混进新列表，先结束本次下拉
  if (loading.value) {
    refreshing.value = false;
    return;
  }
  await refresh();
  await loadSummary();
}

function canOpen(item: NotificationDto): boolean {
  return notificationTarget(item.bizType, item.bizId) !== null;
}

function pickRead(value: number | string) {
  const next = value === 'unread' ? 'unread' : 'all';
  if (readFilter.value === next) {
    return;
  }
  readFilter.value = next;
}

function pickType(value: string) {
  if (typeFilter.value === value) {
    return;
  }
  typeFilter.value = value;
}

/** 点一行：先就地标记已读，再去详情页；没有详情页的类型只标已读 */
function open(item: NotificationDto) {
  const target = notificationTarget(item.bizType, item.bizId);
  if (!item.isRead) {
    // 不等待标记请求，否则有详情页的行要点两下才跳得过去
    void markAsRead(item);
  }
  if (target) {
    void router.push(target);
  } else if (item.bizType) {
    showToast('该业务暂无移动端详情页');
  }
}

async function markAsRead(item: NotificationDto) {
  if (item.isRead || pendingIds.has(item.id)) {
    return;
  }
  item.isRead = true;
  pendingIds.add(item.id);
  try {
    await notificationApi.markRead(item.id);
    if (readFilter.value === 'unread') {
      drop((row) => row.id === item.id);
    }
  } catch {
    // 失败提示由 http 层统一 Toast，这里只回滚本地状态
    item.isRead = false;
  } finally {
    pendingIds.delete(item.id);
    await loadSummary();
  }
}

async function remove(item: NotificationDto) {
  if (pendingIds.has(item.id)) {
    return;
  }
  try {
    await showConfirmDialog({ title: '删除通知', message: '仅删除这一条通知。' });
  } catch {
    return;
  }
  pendingIds.add(item.id);
  const wasUnread = !item.isRead;
  try {
    await notificationApi.removeNotification(item.id);
    drop((row) => row.id === item.id);
    if (wasUnread) {
      await loadSummary();
    }
  } catch {
    // 失败提示由 http 层统一 Toast，列表保持原样
  } finally {
    pendingIds.delete(item.id);
  }
}

async function readAll() {
  if (busy.value) {
    return;
  }
  if (unreadKnown.value && !unreadTotal.value) {
    showToast('已经全部读过了');
    return;
  }
  // 确认框弹出前就占住开关，连点不会叠出第二个确认框
  busy.value = true;
  try {
    await showConfirmDialog({
      title: '全部标记为已读',
      message: '会清掉你所有的未读通知，不只是当前筛选出来的这些。',
    });
  } catch {
    busy.value = false;
    return;
  }

  try {
    await notificationApi.markAllRead();
    // 本地改状态而不是整页重拉：重拉只剩第一页，用户翻到的位置会丢
    items.value.forEach((item) => {
      item.isRead = true;
    });
    if (readFilter.value === 'unread') {
      drop(() => true);
    }
    showToast('已全部标记为已读');
  } catch {
    // 失败提示由 http 层统一 Toast，本地状态在成功后才会改
  } finally {
    busy.value = false;
    await loadSummary();
  }
}

async function clearRead() {
  if (busy.value) {
    return;
  }
  busy.value = true;
  try {
    await showConfirmDialog({
      title: '清空已读通知',
      message: '只删除已经读过的通知，未读的会保留。',
      confirmButtonText: '清空',
      // 与 --h5-danger 同值：Dialog 确认色只能由 JS 传字符串，拿不到 CSS 变量
      confirmButtonColor: '#f0413c',
    });
  } catch {
    busy.value = false;
    return;
  }

  try {
    await notificationApi.clearRead();
    // 未读页签里没有已读行，本地无需动列表
    if (readFilter.value === 'all') {
      drop((item) => item.isRead);
    }
    showToast('已清空读过的通知');
    await loadSummary();
  } catch {
    // 失败提示由 http 层统一 Toast，列表保持原样
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <div class="notif-page">
    <van-nav-bar title="通知中心" left-arrow fixed placeholder @click-left="goBack">
      <template #right>
        <span class="nav-action" :class="{ 'nav-action--disabled': busy }" @click="readAll">全部已读</span>
      </template>
    </van-nav-bar>

    <div class="notif-head card">
      <van-tabs :active="readFilter" shrink line-width="20" @update:active="pickRead">
        <van-tab name="all" title="全部" />
        <van-tab name="unread" :title="unreadTabTitle" />
      </van-tabs>

      <div class="notif-types">
        <button
          v-for="option in NOTIFICATION_TYPE_OPTIONS"
          :key="option.value"
          type="button"
          class="chip notif-type-chip"
          :class="{ 'chip--accent': typeFilter === option.value }"
          @click="pickType(option.value)"
        >
          {{ option.label }}
          <span v-if="unreadOf(option.value)" class="num notif-type-count">{{ unreadOf(option.value) }}</span>
        </button>
      </div>

      <p class="notif-summary">{{ summaryText }}</p>
    </div>

    <div class="notif-body card">
      <div class="notif-filter">
        <span>{{ listLabel }}</span>
        <div class="notif-filter-side">
          <span v-if="loaded" class="notif-filter-count num">{{ totalCount }} 条</span>
          <button
            v-if="readFilter === 'all' && loaded && totalCount > 0"
            type="button"
            class="notif-clear"
            :disabled="busy"
            @click="clearRead"
          >
            清空已读
          </button>
        </div>
      </div>

      <van-pull-refresh v-model="refreshing" @refresh="refreshAll">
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
            class="notif-list row-list"
            :immediate-check="false"
            :finished="finished"
            error-text="加载失败，点击重试"
            finished-text="没有更多了"
            @load="load"
          >
            <NotificationRow
              v-for="item in items"
              :key="item.id"
              :item="item"
              :linkable="canOpen(item)"
              @open="open(item)"
              @remove="remove(item)"
            />
          </van-list>
        </StateBlock>
      </van-pull-refresh>
    </div>
  </div>
</template>

<style scoped>
.notif-page {
  min-height: 100%;
  padding: var(--h5-gap-md) var(--h5-gap-lg) var(--h5-page-bottom);
  background: var(--h5-bg);
}

.notif-head {
  overflow: hidden;
  padding: var(--h5-gap-xs) 0 var(--h5-gap-sm);
}

.notif-head :deep(.van-tabs__wrap) {
  padding: 0 var(--h5-gap-sm);
}

.notif-types {
  display: flex;
  gap: var(--h5-gap-md);
  overflow-x: auto;
  padding: var(--h5-gap-md) var(--h5-gap-md) 0;
  white-space: nowrap;
}

.notif-type-chip {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: var(--h5-gap-xs);
  flex: none;
  min-height: 32px;
  padding: 3px 12px;
  border: 0;
  background: var(--h5-fill);
  font: inherit;
  font-size: 12px;
  line-height: 18px;
}

/* 筛选 chip 视觉保持 32px，透明外扩到 44px 触控高度；相邻 chip 各外扩 6px，
   正好等于 12px 的间距，不会互相压到 */
.notif-type-chip::after {
  content: "";
  position: absolute;
  inset: -6px;
}

.notif-type-chip:active {
  opacity: 0.75;
}

.notif-type-count {
  color: var(--h5-text-tertiary);
  font-size: 11px;
}

.chip--accent .notif-type-count {
  color: var(--h5-on-cover);
}

.notif-summary {
  margin: var(--h5-gap-sm) var(--h5-gap-md) 0;
  /* 概览句承载「还有多少未读 / 汇总没取到」的信息，用次要色而不是三级色，保证小字号可读 */
  color: var(--h5-text-secondary);
  font-size: 12px;
  line-height: 18px;
}

.notif-body {
  margin-top: var(--h5-gap-md);
  overflow: hidden;
}

/* 段标题与 .section-head 同一档字号，行列表左右内边距与之对齐 */
.notif-filter {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  padding: var(--h5-gap-md) var(--h5-gap-lg) var(--h5-gap-sm);
  font-size: 16px;
  font-weight: 600;
  line-height: 24px;
}

/* 行本身走全局 .row（透明底），卡片白底与 16px 圆角由 .row-list 提供；
   左右缩进取段标题的 16px，标题与行文字才在同一条竖线上 */
.notif-list {
  margin: 0 var(--h5-gap-lg);
}

.notif-filter-side {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-md);
}

.notif-filter-count {
  color: var(--h5-text-tertiary);
  font-weight: 400;
  font-size: 12px;
}

.notif-clear {
  position: relative;
  border: 0;
  background: none;
  color: var(--h5-danger);
  font: inherit;
  font-size: 13px;
}

/* 破坏性文字按钮同样靠透明外扩补足触控面积 */
.notif-clear::after {
  content: "";
  position: absolute;
  inset: -12px -6px;
}

.notif-clear:active {
  opacity: 0.7;
}

.notif-clear:disabled {
  color: var(--h5-text-tertiary);
}
</style>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';

import * as oaApi from '@/api/modules/oa';
import StateBlock from '@/components/StateBlock.vue';
import { useNavBack } from '@/composables/useNavBack';
import { usePagedList } from '@/composables/usePagedList';
import type { OaMeetingDto } from '@/types/oa';
import { meetingStatusText, meetingTimeText } from '@/utils/oa';

const goBack = useNavBack();

/** 与服务端 OaMeetingStatuses 一一对应，空串表示不加状态条件 */
const statusFilter = ref<'' | '0' | '1' | '2'>('');

const STATUS_OPTIONS: Array<{ value: '' | '0' | '1' | '2'; label: string }> = [
  { value: '', label: '全部' },
  { value: '0', label: '已安排' },
  { value: '1', label: '已取消' },
  { value: '2', label: '已完成' },
];

const { items, loading, refreshing, finished, error, loaded, totalCount, load, reload, refresh } =
  usePagedList<OaMeetingDto>((pageIndex, pageSize) =>
    oaApi.getMeetings({ pageIndex, pageSize, status: statusFilter.value === '' ? undefined : Number(statusFilter.value) }),
  );

watch(statusFilter, () => void reload());
onMounted(() => void reload());

const listLabel = computed(() => {
  const option = STATUS_OPTIONS.find((row) => row.value === statusFilter.value);
  return statusFilter.value === '' ? '我参与的会议' : `${option?.label ?? ''}会议`;
});

function pick(value: '' | '0' | '1' | '2') {
  if (statusFilter.value !== value) {
    statusFilter.value = value;
  }
}
</script>

<template>
  <div class="oa-page">
    <van-nav-bar title="会议" left-arrow fixed placeholder @click-left="goBack">
      <template #right>
        <span class="nav-action nav-action--muted">{{ totalCount }} 场</span>
      </template>
    </van-nav-bar>

    <div class="oa-filter card">
      <button
        v-for="option in STATUS_OPTIONS"
        :key="option.value"
        type="button"
        class="chip oa-chip"
        :class="{ 'chip--accent': statusFilter === option.value }"
        @click="pick(option.value)"
      >
        {{ option.label }}
      </button>
    </div>

    <div class="oa-body card">
      <div class="oa-filter-label">
        <span>{{ listLabel }}</span>
        <span v-if="loaded" class="oa-filter-hint">只包含我组织或受邀的会议</span>
      </div>

      <van-pull-refresh v-model="refreshing" @refresh="refresh">
        <StateBlock
          :loading="!loaded && !error"
          :error="error && !items.length"
          :empty="loaded && !error && !items.length"
          empty-text="还没有你参与的会议"
          @retry="reload"
        >
          <van-list
            v-model:loading="loading"
            v-model:error="error"
            class="oa-list row-list"
            :immediate-check="false"
            :finished="finished"
            error-text="加载失败，点击重试"
            finished-text="没有更多了"
            @load="load"
          >
            <router-link
              v-for="item in items"
              :key="item.id"
              class="row"
              :to="{ name: 'oa-meeting-detail', params: { id: item.id } }"
            >
              <div class="row__main">
                <p class="row__title">{{ item.title }}</p>
                <p class="row__desc">{{ meetingTimeText(item.startAt, item.endAt) }}</p>
                <p v-if="item.roomName" class="row__desc">{{ item.roomName }}{{ item.roomLocation ? ` · ${item.roomLocation}` : '' }}</p>
              </div>
              <span
                class="badge"
                :class="{
                  'badge--state-doing': item.status === 0,
                  'badge--state-muted': item.status === 1,
                  'badge--state-done': item.status === 2,
                }"
              >
                {{ meetingStatusText(item.status) }}
              </span>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
          </van-list>
        </StateBlock>
      </van-pull-refresh>
    </div>
  </div>
</template>

<style scoped>
.oa-page {
  min-height: 100%;
  padding: var(--h5-gap-md) var(--h5-gap-lg) var(--h5-page-bottom);
  background: var(--h5-bg);
}

.oa-filter {
  display: flex;
  gap: var(--h5-gap-md);
  overflow-x: auto;
  padding: var(--h5-gap-md);
  white-space: nowrap;
}

.oa-chip {
  position: relative;
  flex: none;
  min-height: 32px;
  padding: 3px 14px;
  border: 0;
  background: var(--h5-fill);
  font: inherit;
  font-size: 13px;
}

.oa-chip::after {
  content: "";
  position: absolute;
  inset: -6px;
}

.oa-body {
  margin-top: var(--h5-gap-md);
  overflow: hidden;
}

.oa-filter-label {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  padding: var(--h5-gap-md) var(--h5-gap-lg) var(--h5-gap-sm);
  font-size: 16px;
  font-weight: 600;
  line-height: 24px;
}

.oa-filter-hint {
  color: var(--h5-text-tertiary);
  font-size: 11px;
  font-weight: 400;
}

.oa-list {
  margin: 0 var(--h5-gap-lg) var(--h5-gap-md);
}
</style>

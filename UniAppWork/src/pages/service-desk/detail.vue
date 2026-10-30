<template>
  <view class="detail">
    <state-block
      :state="state"
      :error-text="errorText"
      @retry="loadAll"
    >
      <view v-if="request" class="body">
        <view class="panel">
          <view class="head">
            <text class="hui-chip" :class="serviceDeskChip(request.status)">
              {{ SERVICE_DESK_STATUS_TEXT[request.status] || request.status }}
            </text>
            <text class="head__title">{{ request.title }}</text>
          </view>
          <text v-if="request.description" class="desc">{{ request.description }}</text>
          <view class="meta">
            <view class="meta__row">
              <text class="meta__label">申请人</text>
              <text class="meta__value">{{ request.requesterName || '我' }}</text>
            </view>
            <view class="meta__row">
              <text class="meta__label">处理人</text>
              <text class="meta__value">{{ request.assigneeName || '待指派' }}</text>
            </view>
            <view class="meta__row">
              <text class="meta__label">提交时间</text>
              <text class="meta__value">{{ formatTime(request.createdAt) }}</text>
            </view>
            <view v-if="request.updatedAt" class="meta__row">
              <text class="meta__label">最近更新</text>
              <text class="meta__value">{{ formatTime(request.updatedAt) }}</text>
            </view>
          </view>
        </view>

        <view class="panel">
          <text class="notes__title">处理记录</text>

          <view v-if="notes.state.value === 'error'" class="notes__retry" hover-class="hui-press" @tap="reloadNotes">
            <view class="hui-icon is-xs hui-icon--refresh" />
            <text>处理记录加载失败，点击重试</text>
          </view>

          <template v-else>
            <view v-if="notes.state.value === 'loading'" class="notes__hint">加载中</view>
            <view v-else-if="notes.state.value === 'empty'" class="notes__hint">
              暂无处理记录，管理员指派和处理后会在这里更新
            </view>

            <view v-else class="timeline">
              <view v-for="note in notes.items.value" :key="note.id" class="note">
                <view class="note__head">
                  <text class="note__kind">{{ serviceDeskNoteKindText(note.kind) }}</text>
                  <text class="note__time">{{ formatTime(note.createdAt) }}</text>
                </view>
                <text class="note__content">{{ note.content }}</text>
                <text class="note__by">{{ note.createdByName || '服务台' }}</text>
              </view>

              <view v-if="notes.loadingMore.value" class="notes__more">加载中…</view>
              <view v-else-if="notes.finished.value" class="notes__more">共 {{ notes.totalCount.value }} 条</view>
            </view>
          </template>
        </view>
      </view>
    </state-block>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { onLoad, onPullDownRefresh, onReachBottom } from '@dcloudio/uni-app';
import stateBlock from '@/components/state-block/state-block.vue';
import { usePagedList } from '@/composables/use-paged-list';
import { formatTime } from '@/utils/format';
import { ApiError } from '@/api/types';
import {
  getServiceDeskRequest,
  listServiceDeskNotes,
  serviceDeskChip,
  serviceDeskNoteKindText,
  SERVICE_DESK_STATUS_TEXT,
  type ServiceDeskRequest,
} from '@/api/serviceDesk';

/** 工单详情：处理记录由管理端维护，用户线没有补充说明端点，这里只读展示。 */

type DetailState = 'loading' | 'ready' | 'error';

const state = ref<DetailState>('loading');
const errorText = ref('加载失败');
const requestId = ref('');
const request = ref<ServiceDeskRequest | null>(null);

const notes = usePagedList((pageIndex, pageSize) => listServiceDeskNotes(requestId.value, pageIndex, pageSize));

function reloadNotes(): void {
  notes.beginLoad(true);
}

async function loadDetail(): Promise<void> {
  state.value = 'loading';
  try {
    request.value = await getServiceDeskRequest(requestId.value);
    state.value = 'ready';
  } catch (error) {
    // 本人范围外与不存在统一 404；按对象失效提示，不断言删除原因。
    errorText.value =
      error instanceof ApiError && error.status === 404 ? '工单不存在或不在你的可见范围' : '加载失败';
    state.value = 'error';
  }
}

async function loadAll(): Promise<void> {
  await Promise.all([loadDetail(), notes.loadQuiet(true)]);
}

onLoad((options) => {
  requestId.value = String(options?.id ?? '');
  void loadDetail();
  void notes.loadQuiet(true);
});

onPullDownRefresh(async () => {
  try {
    await loadAll();
  } finally {
    uni.stopPullDownRefresh();
  }
});

onReachBottom(() => {
  void notes.loadMore();
});
</script>

<style lang="scss" scoped>
.detail {
  min-height: 100vh;
  padding: $hui-spacing-sm $hui-gap-page-x calc($hui-spacing-xl + env(safe-area-inset-bottom));
  background: $hui-bg-color-page;
}

.panel {
  padding: $hui-spacing-base;
  margin-bottom: $hui-spacing-sm;
  background: $hui-bg-color;
  border-radius: $hui-radius-lg;
}

.head {
  &__title {
    display: block;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-lg;
    font-weight: $hui-font-weight-semibold;
    line-height: 48rpx;
    color: $hui-text-color;
  }
}

.desc {
  display: block;
  margin-top: $hui-spacing-sm;
  padding: $hui-spacing-sm $hui-spacing-base;
  font-size: $hui-font-size-sm;
  line-height: 44rpx;
  color: $hui-text-color;
  background: $hui-fill;
  border-radius: $hui-radius-btn;
  white-space: pre-wrap;
}

.meta {
  margin-top: $hui-spacing-base;

  &__row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: $hui-spacing-xs 0;
  }

  &__label {
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
  }

  &__value {
    font-size: $hui-font-size-sm;
    color: $hui-text-color;
  }
}

.notes__title {
  display: block;
  margin-bottom: $hui-spacing-sm;
  font-size: $hui-font-size-md;
  font-weight: $hui-font-weight-medium;
  color: $hui-text-color;
}

.notes__hint {
  padding: $hui-spacing-base 0;
  font-size: $hui-font-size-sm;
  text-align: center;
  color: $hui-text-color-secondary;
}

.notes__retry {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: $hui-spacing-xs;
  padding: $hui-spacing-sm 0;
  font-size: $hui-font-size-sm;
  color: $hui-color-danger;
}

.notes__more {
  padding: $hui-spacing-sm 0 0;
  font-size: $hui-font-size-xs;
  text-align: center;
  color: $hui-text-color-secondary;
}

.note {
  padding: $hui-spacing-sm 0;

  & + & {
    border-top: $hui-hairline;
  }

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  &__kind {
    font-size: $hui-font-size-sm;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color;
  }

  &__time {
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__content {
    display: block;
    margin-top: 4rpx;
    font-size: $hui-font-size-sm;
    line-height: 44rpx;
    color: $hui-text-color;
    white-space: pre-wrap;
  }

  &__by {
    display: block;
    margin-top: 4rpx;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }
}
</style>

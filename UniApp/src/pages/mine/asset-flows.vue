<template>
  <view class="page">
    <view class="filter">
      <view
        v-for="option in filterOptions"
        :key="option.value"
        class="filter__item hui-chip is-pill"
        :class="{ 'is-on': activeType === option.value }"
        hover-class="hui-press"
        @tap="selectType(option.value)"
      >
        {{ option.label }}
      </view>
    </view>

    <state-block
      :state="state"
      :error-text="errorText"
      empty-text="还没有资产流水"
      empty-hint="签到或商城消费后会出现在这里"
      @retry="reload"
    >
      <view class="flows">
        <view v-for="flow in items" :key="flow.id" class="flow hui-row-line">
          <view class="flow__main">
            <view class="flow__head">
              <text class="flow__biz">{{ bizText(flow) }}</text>
              <text class="flow__type hui-chip">{{ flow.assetType === ASSET_TYPE.points ? '积分' : '余额' }}</text>
            </view>
            <text v-if="flow.remark" class="flow__remark">{{ flow.remark }}</text>
            <text class="flow__time">{{ formatTime(flow.createdAt) }}</text>
          </view>
          <view class="flow__right">
            <text class="flow__change" :class="{ 'is-gain': flow.changeAmount > 0 }">
              {{ flow.changeAmount > 0 ? '+' : '' }}{{ formatChange(flow) }}
            </text>
            <text class="flow__after">{{ afterText(flow) }}</text>
          </view>
        </view>
        <view v-if="loadingMore" class="flows__hint">加载中...</view>
        <view v-else-if="finished && items.length" class="flows__hint">没有更多了</view>
      </view>
    </state-block>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { onPullDownRefresh, onReachBottom, onShow } from '@dcloudio/uni-app';
import { ASSET_TYPE, FLOW_BIZ_TYPE_TEXT, listAccountFlows, type AccountFlow } from '@/api/member';
import { usePagedList } from '@/composables/use-paged-list';
import { formatTime } from '@/utils/format';
import { formatMoney } from '@/utils/mall';
import { toastError } from '@/utils/ui';

/** 空串代表不筛选；服务端 assetType 只认 BALANCE / POINTS 两个大写值。 */
const activeType = ref('');

const filterOptions = [
  { label: '全部', value: '' },
  { label: '余额', value: ASSET_TYPE.balance },
  { label: '积分', value: ASSET_TYPE.points },
];

const { items, state, errorText, loadingMore, finished, load, loadMore } = usePagedList((pageIndex, pageSize) =>
  listAccountFlows({
    pageIndex,
    pageSize,
    assetType: activeType.value || undefined,
  })
);

function bizText(flow: AccountFlow): string {
  return FLOW_BIZ_TYPE_TEXT[flow.bizType] ?? flow.bizType;
}

/** 积分流水带不了 ¥，按整数展示；余额走金额格式。 */
function formatChange(flow: AccountFlow): string {
  return flow.assetType === ASSET_TYPE.points ? String(Math.abs(flow.changeAmount)) : formatMoney(Math.abs(flow.changeAmount));
}

function afterText(flow: AccountFlow): string {
  return flow.assetType === ASSET_TYPE.points
    ? `积分余 ${flow.balanceAfter}`
    : `余 ${formatMoney(flow.balanceAfter)}`;
}

async function reload(): Promise<void> {
  await load(true).catch(() => undefined);
}

function selectType(value: string): void {
  if (activeType.value === value) {
    return;
  }

  activeType.value = value;
  void reload();
}

onShow(() => {
  void reload();
});

onPullDownRefresh(async () => {
  await reload();
  uni.stopPullDownRefresh();
});

onReachBottom(() => {
  void loadMore().catch(toastError);
});
</script>

<style lang="scss" scoped>
.page {
  min-height: 100vh;
  background: $hui-bg-color-page;
}

.filter {
  display: flex;
  padding: $hui-spacing-sm $hui-gap-page-x;
  background: $hui-bg-color;
  border-bottom: $hui-hairline;

  &__item {
    height: $hui-control-height;
    margin-right: $hui-spacing-sm;
    padding: 0 $hui-spacing-md;
    font-size: $hui-font-size-sm;
  }
}

.flows {
  padding: 0 $hui-gap-page-x $hui-spacing-xl;

  &__hint {
    padding: $hui-spacing-base 0;
    font-size: $hui-font-size-xs;
    text-align: center;
    color: $hui-text-color-secondary;
  }
}

.flow {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: $hui-spacing-sm 0;

  &__main {
    flex: 1;
    min-width: 0;
  }

  &__head {
    display: flex;
    align-items: center;
  }

  &__biz {
    margin-right: $hui-spacing-sm;
    font-size: $hui-font-size-base;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color;
  }

  &__remark {
    display: block;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__time {
    display: block;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-placeholder;
  }

  &__right {
    flex-shrink: 0;
    margin-left: $hui-spacing-sm;
    text-align: right;
  }

  /* 支出一律常规色，只有收入用成功色，避免整页红绿闪烁 */
  &__change {
    font-size: $hui-font-size-md;
    font-weight: $hui-font-weight-semibold;
    color: $hui-text-color;

    &.is-gain {
      color: $hui-color-success;
    }
  }

  &__after {
    display: block;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }
}
</style>

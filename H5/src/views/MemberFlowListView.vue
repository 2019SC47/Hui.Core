<script setup lang="ts">
import { onMounted, ref, watch } from 'vue';

import * as memberApi from '@/api/modules/member';
import MallFlowRow from '@/components/MallFlowRow.vue';
import StateBlock from '@/components/StateBlock.vue';
import { useNavBack } from '@/composables/useNavBack';
import { usePagedList } from '@/composables/usePagedList';
import type { MemberAssetFlowDto, MemberAssetType } from '@/types/member';

const goBack = useNavBack();

const assetType = ref<MemberAssetType | ''>('');
const filters: { value: MemberAssetType | ''; label: string }[] = [
  { value: '', label: '全部' },
  { value: 'BALANCE', label: '余额' },
  { value: 'POINTS', label: '积分' },
];

const { items, loading, refreshing, finished, error, loaded, load, reload, refresh } =
  usePagedList<MemberAssetFlowDto>((pageIndex, pageSize) =>
    memberApi.getFlows(pageIndex, pageSize, assetType.value || undefined),
  );

watch(assetType, () => void reload());
// van-list 关了 immediate-check，首屏必须由页面自己拉一次，否则进页面只会停在「加载中」
onMounted(() => void reload());
</script>

<template>
  <div class="fl-page">
    <van-nav-bar title="资产流水" left-arrow fixed placeholder @click-left="goBack" />

    <div class="fl-filter card">
      <button
        v-for="item in filters"
        :key="item.label"
        type="button"
        class="chip fl-chip"
        :class="{ 'chip--accent': assetType === item.value }"
        @click="assetType = item.value"
      >
        {{ item.label }}
      </button>
    </div>

    <div class="fl-body">
      <van-pull-refresh v-model="refreshing" @refresh="refresh">
        <StateBlock
          :loading="!loaded && !error"
          :error="error && !items.length"
          :empty="loaded && !error && items.length === 0"
          empty-text="还没有资产变动记录"
          @retry="reload"
        >
          <div class="fl-list card">
            <van-list
              v-model:loading="loading"
              v-model:error="error"
              :immediate-check="false"
              :finished="finished"
              error-text="加载失败，点击重试"
              finished-text="没有更多了"
              @load="load"
            >
              <MallFlowRow v-for="flow in items" :key="flow.id" :flow="flow" />
            </van-list>
          </div>
        </StateBlock>
      </van-pull-refresh>
    </div>
  </div>
</template>

<style scoped>
.fl-page {
  min-height: 100%;
  padding: var(--h5-gap-md) var(--h5-gap-lg) var(--h5-page-bottom);
  background: var(--h5-bg);
}

.fl-filter {
  display: flex;
  gap: var(--h5-gap-sm);
  padding: var(--h5-gap-sm) var(--h5-gap-md);
}

.fl-chip {
  min-height: 32px;
  padding: 3px 14px;
  border: 0;
  font-size: 13px;
  line-height: 20px;
}

.fl-chip:active {
  opacity: 0.7;
}

.fl-body {
  margin-top: var(--h5-gap-md);
}

.fl-list {
  overflow: hidden;
}
</style>

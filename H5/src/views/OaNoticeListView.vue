<script setup lang="ts">
import { computed, onMounted } from 'vue';
import { useRouter } from 'vue-router';

import * as oaApi from '@/api/modules/oa';
import StateBlock from '@/components/StateBlock.vue';
import { useNavBack } from '@/composables/useNavBack';
import { usePagedList } from '@/composables/usePagedList';
import type { OaNoticeDto } from '@/types/oa';
import { formatDateTime, formatTime } from '@/utils/format';

const router = useRouter();
const goBack = useNavBack();

const { items, loading, refreshing, finished, error, loaded, totalCount, load, reload, refresh } =
  usePagedList<OaNoticeDto>((pageIndex, pageSize) => oaApi.getNotices({ pageIndex, pageSize }));

onMounted(() => void reload());

/** 只统计已加载的这一批，未读点靠服务端 isRead，不另开接口 */
const unreadOnPage = computed(() => items.value.filter((item) => !item.isRead).length);

/** 点进去就地消掉未读点，详情页返回时不用再整页重拉 */
function open(item: OaNoticeDto) {
  item.isRead = true;
  void router.push({ name: 'oa-notice-detail', params: { id: item.id } });
}
</script>

<template>
  <div class="oa-page">
    <van-nav-bar title="公告" left-arrow fixed placeholder @click-left="goBack">
      <template #right>
        <span class="nav-action nav-action--muted">{{ totalCount }} 条</span>
      </template>
    </van-nav-bar>

    <div class="oa-notice-head card">
      <p class="oa-notice-tip">
        {{
          unreadOnPage
            ? `本页还有 ${unreadOnPage} 条没读过`
            : '读过的公告会自动标记；有效期一过就不再出现在这里'
        }}
      </p>
    </div>

    <van-pull-refresh v-model="refreshing" @refresh="refresh">
      <StateBlock
        :loading="!loaded && !error"
        :error="error && !items.length"
        :empty="loaded && !error && items.length === 0"
        empty-text="暂时没有被推送给你的公告"
        @retry="reload"
      >
        <van-list
          v-model:loading="loading"
          v-model:error="error"
          class="oa-list card-list"
          :immediate-check="false"
          :finished="finished"
          error-text="加载失败，点击重试"
          finished-text="没有更多了"
          @load="load"
        >
          <div v-for="item in items" :key="item.id" class="row" @click="open(item)">
            <span v-if="!item.isRead" class="oa-dot" />
            <van-icon v-else class="row-icon" name="volume-o" />
            <div class="row__main">
              <p class="row__title">{{ item.title }}</p>
              <p class="row__desc">
                {{ item.noticeType || '公告' }}
                ·
                {{ item.publishAt ? formatDateTime(item.publishAt) : formatTime(item.createdAt) }}
                <template v-if="item.expireAt"> · {{ formatDateTime(item.expireAt, false) }} 前有效</template>
              </p>
            </div>
            <span v-if="item.isTop" class="badge badge--state-warn">置顶</span>
          </div>
        </van-list>
      </StateBlock>
    </van-pull-refresh>
  </div>
</template>

<style scoped>
.oa-page {
  min-height: 100%;
  padding: var(--h5-gap-md) var(--h5-gap-lg) var(--h5-page-bottom);
  background: var(--h5-bg);
}

.oa-notice-head {
  padding: var(--h5-gap-sm) var(--h5-gap-lg);
}

.oa-notice-tip {
  margin: 0;
  color: var(--h5-text-secondary);
  font-size: 12px;
  line-height: 18px;
}

.oa-list {
  margin-top: var(--h5-gap-md);
}

.oa-dot {
  flex: none;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--h5-danger);
}
</style>

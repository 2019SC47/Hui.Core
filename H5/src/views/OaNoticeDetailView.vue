<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';

import * as oaApi from '@/api/modules/oa';
import StateBlock from '@/components/StateBlock.vue';
import { useNavBack } from '@/composables/useNavBack';
import type { OaNoticeDetailDto } from '@/types/oa';
import { formatDateTime, formatTime } from '@/utils/format';

const route = useRoute();
const goBack = useNavBack();

const noticeId = String(route.params.id);
const notice = ref<OaNoticeDetailDto | null>(null);
const loading = ref(false);
const error = ref(false);

async function load() {
  loading.value = true;
  error.value = false;
  try {
    notice.value = await oaApi.getNotice(noticeId);
  } catch {
    // 不可见、已下架或过了有效期都是 404，文案由 http 层给出，这里只切错误态
    error.value = true;
  } finally {
    loading.value = false;
  }
}

async function openNotice() {
  await load();
  await markRead();
}

onMounted(() => {
  void openNotice();
});

/**
 * 已读是幂等写入，成功后不再回滚本地状态：读公告这件事已经发生，
 * 标记请求失败也不该让用户以为还能「未读」，下次进入列表顶多重复标记一次。
 */
async function markRead() {
  const target = notice.value;
  if (!target || target.isRead) {
    return;
  }
  target.isRead = true;
  try {
    await oaApi.markNoticeRead(target.id);
  } catch {
    // 失败提示已由拦截器给出，不额外打断阅读
  }
}
</script>

<template>
  <div class="oa-page">
    <van-nav-bar title="公告详情" left-arrow fixed placeholder @click-left="goBack" />

    <StateBlock
      :loading="loading"
      :error="error && !notice"
      :empty="!loading && !error && !notice"
      @retry="openNotice"
    >
      <article v-if="notice" class="oa-notice card">
        <h1 class="oa-notice-title">{{ notice.title }}</h1>
        <p class="oa-notice-meta">
          {{ notice.noticeType || '公告' }}
          <template v-if="notice.isTop"> · 置顶</template>
          ·
          {{ notice.publishAt ? formatDateTime(notice.publishAt) : formatTime(notice.createdAt) }}
        </p>
        <p v-if="notice.expireAt" class="oa-notice-meta">{{ formatDateTime(notice.expireAt) }} 后不再展示</p>
        <div class="oa-notice-body">{{ notice.content }}</div>
      </article>
    </StateBlock>
  </div>
</template>

<style scoped>
.oa-page {
  min-height: 100%;
  padding: var(--h5-gap-md) var(--h5-gap-lg) var(--h5-page-bottom);
  background: var(--h5-bg);
}

.oa-notice {
  padding: var(--h5-gap-lg);
}

.oa-notice-title {
  margin: 0;
  color: var(--h5-text);
  font-size: 18px;
  font-weight: 700;
  line-height: 26px;
}

.oa-notice-meta {
  margin: var(--h5-gap-sm) 0 0;
  color: var(--h5-text-tertiary);
  font-size: 12px;
  line-height: 17px;
}

/* 公告正文是服务端原文，保留换行但不解析富文本，避免注入 */
.oa-notice-body {
  margin-top: var(--h5-gap-lg);
  color: var(--h5-text);
  font-size: 15px;
  line-height: 24px;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
</style>

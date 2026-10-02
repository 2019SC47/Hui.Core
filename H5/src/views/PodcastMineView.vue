<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';

import * as podcastApi from '@/api/modules/podcast';
import PodcastCard from '@/components/PodcastCard.vue';
import StateBlock from '@/components/StateBlock.vue';
import { useAuthStore } from '@/stores/auth';
import { useNavBack } from '@/composables/useNavBack';
import type { PodcastDto } from '@/types/podcast';

const router = useRouter();
const goBack = useNavBack();
const auth = useAuthStore();

const items = ref<PodcastDto[]>([]);
const loading = ref(false);
const refreshing = ref(false);
const error = ref(false);
const loaded = ref(false);
/** 服务端匹配集超过扫描上限时给出提示，不假装这就是全部 */
const incomplete = ref(false);

/**
 * Core 的 GET /podcasts 固定只出已发布且没有作者维度端点，这里按账号关键词扫描后内联 authorId 认领；
 * 草稿不进全站列表、列不出来，页面必须写明这个边界，不伪造「全部播客含草稿」。
 */
async function load() {
  if (!auth.account || !auth.userId) {
    error.value = true;
    return;
  }

  loading.value = true;
  error.value = false;
  try {
    const scan = await podcastApi.getCreatedPodcasts(auth.account, auth.userId);
    items.value = scan.items;
    incomplete.value = !scan.complete;
  } catch {
    error.value = true;
  } finally {
    loading.value = false;
    loaded.value = true;
    refreshing.value = false;
  }
}

onMounted(load);

async function refresh() {
  refreshing.value = true;
  await load();
}

/** 这一页的数据源固定只出已发布专辑，所以编辑与单集管理能把状态确定地带过去。 */
function editPodcast(podcast: PodcastDto) {
  void router.push({ name: 'podcast-edit', params: { id: podcast.id }, query: { status: '1' } });
}

function manageEpisodes(podcast: PodcastDto) {
  void router.push({ name: 'podcast-episodes', params: { id: podcast.id }, query: { status: '1' } });
}
</script>

<template>
  <div class="mine-page">
    <van-nav-bar title="我的播客" left-arrow fixed placeholder @click-left="goBack" />

    <div class="mine-body">
      <p class="mine-tip">
        这里是别人能搜到的已发布专辑；存为草稿的专辑不进全站列表，列不出来，请在创建完成后直接进单集管理继续维护。
      </p>

      <van-pull-refresh v-model="refreshing" @refresh="refresh">
        <StateBlock
          :loading="loading && !loaded"
          :error="error"
          :empty="loaded && !error && !items.length"
          empty-text="还没有创建播客"
          @retry="load"
        >
          <div class="mine-list card">
            <div v-for="podcast in items" :key="podcast.id" class="mine-row">
              <PodcastCard :podcast="podcast" />
              <div class="mine-actions">
                <van-button size="small" round icon="edit" @click="editPodcast(podcast)">编辑</van-button>
                <van-button size="small" round icon="music-o" @click="manageEpisodes(podcast)">
                  单集 {{ podcast.episodeCount }}
                </van-button>
              </div>
            </div>
            <p v-if="incomplete" class="mine-hint">
              专辑检索到上限，列表可能不完整，可去「播客」页按标题搜索
            </p>
          </div>
        </StateBlock>
      </van-pull-refresh>

      <!-- 空列表时也要能新建，入口不放进 StateBlock 的插槽里 -->
      <div class="mine-cta">
        <van-button round type="primary" block icon="plus" @click="router.push({ name: 'podcast-new' })">
          新建专辑
        </van-button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.mine-page {
  min-height: 100%;
  padding-bottom: var(--h5-page-bottom);
  background: var(--h5-bg);
}

.mine-body {
  margin: var(--h5-gap-md) var(--h5-gap-lg) 0;
}

/* 数据源边界必须写在页面上：Core 没有作者维度的专辑列表，草稿确实列不出来 */
.mine-tip {
  margin: 0 0 var(--h5-gap-sm);
  color: var(--h5-text-tertiary);
  font-size: 12px;
  line-height: 18px;
}

.mine-list {
  overflow: hidden;
}

.mine-row {
  border-bottom: 1px solid var(--h5-hairline);
}

.mine-row:last-child {
  border-bottom: 0;
}

.mine-actions {
  display: flex;
  justify-content: flex-end;
  gap: var(--h5-gap-sm);
  padding: 0 var(--h5-gap-lg) var(--h5-gap-md);
}

.mine-hint {
  padding: var(--h5-gap-md);
  color: var(--h5-text-tertiary);
  font-size: 12px;
  text-align: center;
}

.mine-cta {
  margin-top: var(--h5-gap-md);
}
</style>

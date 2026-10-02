<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { showToast } from 'vant';

import * as activityApi from '@/api/modules/activity';
import StateBlock from '@/components/StateBlock.vue';
import type { FavoriteFolderDto } from '@/types/activity';
import { initialCheckedFolderIds, planFolderSync, toggleFolderChecked } from '@/utils/favoriteFolders';

/**
 * 内容详情页「归入哪些文件夹」选择器：进弹窗时并行拉全部收藏夹与 by-content 回显，
 * 勾选后确认，逐条按增删差异调服务端。是否已收藏一律交给服务端判定，
 * 未收藏归入会以「请先收藏该内容。」原文由拦截器 Toast，这里据响应收敛勾选状态，不预判。
 */
const props = defineProps<{ show: boolean; contentType: string; contentId: string }>();
const emit = defineEmits<{ 'update:show': [value: boolean] }>();

const loading = ref(false);
const error = ref(false);
const folders = ref<FavoriteFolderDto[]>([]);
const checked = ref<string[]>([]);
const applying = ref(false);

/** 打开时的原始回显集合，确认时据此算增删差异 */
let originalChecked = new Set<string>();

const checkedSet = computed(() => new Set(checked.value));

const emptyFolders = computed(() => !loading.value && !error.value && folders.value.length === 0);

async function load() {
  loading.value = true;
  error.value = false;
  try {
    const [folderList, byContent] = await Promise.all([
      activityApi.getFavoriteFolders(),
      props.contentId ? activityApi.getFavoriteFolderIdsByContent(props.contentType, props.contentId) : Promise.resolve([]),
    ]);
    folders.value = folderList;
    // 回显与勾选一致：只勾 by-content ∩ 可见收藏夹，by-content 指向已删收藏夹的 id 不显示成勾选
    originalChecked = initialCheckedFolderIds(folderList, byContent);
    checked.value = [...originalChecked];
  } catch {
    error.value = true;
  } finally {
    loading.value = false;
  }
}

watch(
  () => props.show,
  (open) => {
    if (open) {
      void load();
    }
  },
);

function toggle(folderId: string) {
  checked.value = [...toggleFolderChecked(checkedSet.value, folderId, !checkedSet.value.has(folderId))];
}

async function confirm() {
  if (applying.value) {
    return;
  }
  const plan = planFolderSync(originalChecked, checkedSet.value);
  if (!plan.add.length && !plan.remove.length) {
    emit('update:show', false);
    return;
  }
  applying.value = true;
  const result = new Set(originalChecked);
  let failed = false;
  try {
    for (const folderId of plan.add) {
      try {
        await activityApi.addFavoriteFolderItem(folderId, props.contentType, props.contentId);
        result.add(folderId);
      } catch {
        // 归入失败（含未收藏）已由拦截器逐字 Toast，这里把该项退回未勾选，不谎报成功
        failed = true;
      }
    }
    for (const folderId of plan.remove) {
      try {
        await activityApi.removeFavoriteFolderItem(folderId, props.contentType, props.contentId);
        result.delete(folderId);
      } catch {
        failed = true;
      }
    }
    // 界面按服务端实际结果收敛：成功项保留，失败项回退
    checked.value = [...result];
    originalChecked = result;
    if (!failed) {
      showToast('已更新归属');
      emit('update:show', false);
    }
  } finally {
    applying.value = false;
  }
}
</script>

<template>
  <van-popup
    :show="show"
    position="bottom"
    round
    safe-area-inset-bottom
    @update:show="emit('update:show', $event)"
  >
    <div class="ffp">
      <div class="ffp-head">
        <span class="ffp-title">归入收藏夹</span>
        <van-icon name="cross" class="ffp-close" @click="emit('update:show', false)" />
      </div>

      <StateBlock
        :loading="loading"
        :error="error"
        :empty="emptyFolders"
        empty-text="还没有收藏夹，可在「我的收藏」页新建"
        @retry="load"
      >
        <div class="ffp-list">
          <div
            v-for="folder in folders"
            :key="folder.id"
            class="ffp-row"
            role="button"
            @click="toggle(folder.id)"
          >
            <div class="ffp-main">
              <span class="ffp-name">{{ folder.name }}</span>
              <span class="ffp-count">{{ folder.count }} 条</span>
            </div>
            <van-checkbox :model-value="checkedSet.has(folder.id)" @click.stop="toggle(folder.id)" />
          </div>
        </div>
      </StateBlock>

      <div class="ffp-actions">
        <van-button block round @click="emit('update:show', false)">取消</van-button>
        <van-button block round type="primary" :loading="applying" :disabled="loading || error" @click="confirm">
          完成
        </van-button>
      </div>
    </div>
  </van-popup>
</template>

<style scoped>
.ffp {
  padding: var(--h5-gap-lg) 0 var(--h5-gap-md);
}

.ffp-head {
  position: relative;
  padding: 0 var(--h5-gap-lg) var(--h5-gap-md);
  text-align: center;
}

.ffp-title {
  font-size: 16px;
  font-weight: 600;
}

.ffp-close {
  position: absolute;
  top: -2px;
  right: var(--h5-gap-md);
  color: var(--h5-text-tertiary);
  font-size: 18px;
}

.ffp-list {
  max-height: 52vh;
  overflow-y: auto;
  border-top: 1px solid var(--h5-hairline);
}

.ffp-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 48px;
  padding: 0 var(--h5-gap-lg);
}

.ffp-row + .ffp-row {
  border-top: 1px solid var(--h5-hairline);
}

.ffp-row:active {
  background: var(--h5-fill);
}

.ffp-main {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.ffp-name {
  overflow: hidden;
  font-size: 15px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ffp-count {
  color: var(--h5-text-tertiary);
  font-size: 12px;
}

.ffp-actions {
  display: flex;
  gap: var(--h5-gap-md);
  padding: var(--h5-gap-md) var(--h5-gap-lg) 0;
}
</style>

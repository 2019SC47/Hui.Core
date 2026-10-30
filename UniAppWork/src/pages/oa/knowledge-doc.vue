<template>
  <view class="knowledge-doc">
    <state-block :state="state" :error-text="errorText" empty-text="该文档不存在或你无权访问" @retry="loadDetail">
      <view v-if="item" class="body">
        <view class="head">
          <view class="head__row">
            <text class="hui-chip" :class="oaKnowledgeStatusChip(item.status)">
              {{ OA_KNOWLEDGE_STATUS_TEXT[item.status] || item.status }}
            </text>
            <text class="head__vis">
              {{ OA_KNOWLEDGE_VISIBILITY_TEXT[item.visibility] || item.visibility }}
            </text>
          </view>
          <text class="head__title">{{ item.title }}</text>
          <text class="head__meta">{{ users.nameOf(item.createdBy) }} 创建 · {{ formatTime(item.createdAt) }}</text>
        </view>

        <view class="section">
          <text class="section__label">
            当前版本{{ item.currentVersion ? `：第 ${item.currentVersion.versionNo} 版` : '' }}
          </text>
          <template v-if="item.currentVersion">
            <text v-if="item.currentVersion.versionNote" class="section__note">
              {{ item.currentVersion.versionNote }}
            </text>
            <text class="section__hint">
              {{ users.nameOf(item.currentVersion.createdBy) }} · {{ formatTime(item.currentVersion.createdAt) }}
            </text>
            <text v-for="(paragraph, index) in currentParagraphs" :key="index" class="section__paragraph">
              {{ paragraph }}
            </text>
          </template>
          <text v-else class="section__empty">还没有正文，写第一版即可让同事看到内容。</text>
        </view>

        <view v-if="isDraft" class="section">
          <text class="section__label">写新版本</text>
          <textarea
            v-model="content"
            class="section__textarea"
            placeholder="正文内容"
          />
          <input v-model="versionNote" class="section__input" placeholder="版本说明（选填）" :maxlength="OA_KNOWLEDGE_VERSION_NOTE_MAX" />
          <text class="section__count">{{ versionNote.length }}/{{ OA_KNOWLEDGE_VERSION_NOTE_MAX }}</text>
          <button class="save" hover-class="hui-press-dark" :disabled="saving" @tap="save">
            {{ saving ? '提交中' : '保存新版本' }}
          </button>
        </view>
        <text v-else class="footnote">当前状态不允许在这台设备上追加版本。</text>

        <view class="section">
          <text class="section__label">版本历史（{{ versions.totalCount.value }}）</text>
          <view
            v-for="version in versions.items.value"
            :key="version.id"
            class="version"
            hover-class="hui-press"
            @tap="toggle(version.id)"
          >
            <view class="version__row">
              <text class="version__no">第 {{ version.versionNo }} 版</text>
              <text class="version__time">{{ formatTime(version.createdAt) }}</text>
            </view>
            <text class="version__note hui-ellipsis">{{ version.versionNote || '（无版本说明）' }}</text>
            <text v-if="expandedId === version.id" class="version__content">{{ version.content }}</text>
          </view>
          <view v-if="versions.loadingMore.value" class="section__hint">加载中…</view>
          <view v-else-if="versions.state.value === 'error'" class="section__hint" hover-class="hui-press" @tap="loadVersions">
            {{ versions.errorText.value }}，点击重试
          </view>
          <view v-else-if="versions.state.value === 'empty'" class="section__empty">还没有历史版本。</view>
        </view>
      </view>
    </state-block>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad, onReachBottom } from '@dcloudio/uni-app';
import stateBlock from '@/components/state-block/state-block.vue';
import { formatTime } from '@/utils/format';
import { showToast, toastError } from '@/utils/ui';
import { ApiError } from '@/api/types';
import { usePagedList } from '@/composables/use-paged-list';
import { useUsersStore } from '@/stores/users';
import {
  createOaKnowledgeVersion,
  getOaKnowledgeDocument,
  listOaKnowledgeVersions,
  oaKnowledgeStatusChip,
  OA_KNOWLEDGE_STATUS,
  OA_KNOWLEDGE_STATUS_TEXT,
  OA_KNOWLEDGE_VISIBILITY_TEXT,
  OA_KNOWLEDGE_VERSION_NOTE_MAX,
  type OaKnowledgeDocument,
  type OaKnowledgeVersion
} from '@/api/oa';

const users = useUsersStore();

const id = ref('');
const state = ref<'loading' | 'ready' | 'error'>('loading');
const errorText = ref('加载失败');
const item = ref<OaKnowledgeDocument | null>(null);
const content = ref('');
const versionNote = ref('');
const saving = ref(false);
const expandedId = ref('');

/** Core 只有 DRAFT 允许新增版本，这条门禁直接来自服务端分支。 */
const isDraft = computed(() => item.value?.status === OA_KNOWLEDGE_STATUS.draft);

const currentParagraphs = computed(() =>
  (item.value?.currentVersion?.content || '').split('\n').map((line) => line.trim()).filter(Boolean)
);

const versions = usePagedList<OaKnowledgeVersion>((pageIndex, pageSize) =>
  listOaKnowledgeVersions(id.value, pageIndex, pageSize)
);

onReachBottom(() => {
  void versions.loadMore();
});

function toggle(versionId: string): void {
  expandedId.value = expandedId.value === versionId ? '' : versionId;
}

function loadVersions(): void {
  versions.beginLoad(true);
}

async function loadDetail(): Promise<void> {
  state.value = 'loading';
  try {
    const detail = await getOaKnowledgeDocument(id.value);
    item.value = detail;
    state.value = 'ready';
    content.value = detail.currentVersion?.content || '';
    users.ensure([detail.createdBy, ...(detail.currentVersion ? [detail.currentVersion.createdBy] : [])]);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      uni.redirectTo({ url: '/pages/error/404' });
      return;
    }
    errorText.value = error instanceof Error && error.message ? error.message : '加载失败';
    state.value = 'error';
  }
}

async function save(): Promise<void> {
  if (!item.value || saving.value) {
    return;
  }
  if (!content.value.trim()) {
    showToast('正文不能为空');
    return;
  }
  if (!isDraft.value) {
    return;
  }

  saving.value = true;
  try {
    const version = await createOaKnowledgeVersion(id.value, {
      // 版本必须取服务端下发的 revision，客户端不自增
      expectedRevision: item.value.revision,
      content: content.value,
      versionNote: versionNote.value.trim() || undefined
    });
    showToast(`已保存第 ${version.versionNo} 版`);
    versionNote.value = '';
    // 刷新失败不能报成保存失败：正文已写入，两条刷新各自兜住错误
    await loadDetail();
    loadVersions();
  } catch (error) {
    toastError(error, '保存失败');
    // 乐观版本可能已被同事推进，重拉一次拿到新 revision 再改
    await loadDetail();
  } finally {
    saving.value = false;
  }
}

onLoad((options) => {
  id.value = String(options?.id ?? '');
  if (!id.value) {
    uni.redirectTo({ url: '/pages/error/404' });
    return;
  }
  void loadDetail();
  loadVersions();
});
</script>

<style lang="scss" scoped>
.knowledge-doc {
  min-height: 100vh;
  padding-bottom: calc($hui-spacing-xl + env(safe-area-inset-bottom));
  background: $hui-bg-color-page;
}

.body {
  padding: $hui-spacing-sm $hui-gap-page-x 0;
}

.head {
  padding: $hui-spacing-base;
  background: $hui-bg-color;
  border-radius: $hui-radius-lg;

  &__row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: $hui-spacing-sm;
  }

  &__vis {
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__title {
    display: block;
    margin-top: $hui-spacing-sm;
    font-size: $hui-font-size-lg;
    font-weight: $hui-font-weight-medium;
    line-height: 48rpx;
    color: $hui-text-color;
  }

  &__meta {
    display: block;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }
}

.section {
  padding: $hui-spacing-base;
  margin-top: $hui-spacing-sm;
  background: $hui-bg-color;
  border-radius: $hui-radius-lg;

  &__label {
    display: block;
    margin-bottom: $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__note {
    display: block;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-sm;
    color: $hui-text-color;
  }

  &__hint {
    display: block;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__empty {
    display: block;
    padding: $hui-spacing-base 0;
    font-size: $hui-font-size-xs;
    text-align: center;
    color: $hui-text-color-secondary;
  }

  &__paragraph {
    display: block;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-sm;
    line-height: 44rpx;
    color: $hui-text-color;
  }

  &__textarea {
    width: 100%;
    height: 320rpx;
    padding: $hui-spacing-sm $hui-spacing-base;
    box-sizing: border-box;
    font-size: $hui-font-size-md;
    line-height: 44rpx;
    background: $hui-fill;
    border-radius: $hui-radius-btn;
    color: $hui-text-color;
  }

  &__input {
    height: $hui-tap-height;
    padding: 0 $hui-spacing-sm;
    margin-top: $hui-spacing-sm;
    font-size: $hui-font-size-sm;
    color: $hui-text-color;
    background: $hui-fill;
    border-radius: $hui-radius-btn;
  }

  &__count {
    display: block;
    margin-top: 4rpx;
    font-size: $hui-font-size-xs;
    text-align: right;
    color: $hui-text-color-secondary;
  }
}

.version {
  padding: $hui-spacing-xs 0;
  border-bottom: $hui-hairline;

  &__row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: $hui-spacing-sm;
  }

  &__no {
    font-size: $hui-font-size-sm;
    color: $hui-text-color;
  }

  &__time {
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__note {
    display: block;
    margin-top: 2rpx;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__content {
    display: block;
    padding: $hui-spacing-xs $hui-spacing-sm;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-sm;
    line-height: 44rpx;
    color: $hui-text-color;
    background: $hui-bg-color-page;
    border-radius: $hui-radius-sm;
  }
}

.save {
  margin-top: $hui-spacing-base;
  height: 96rpx;
  line-height: 96rpx;
  font-size: $hui-font-size-md;
  font-weight: $hui-font-weight-semibold;
  letter-spacing: 4rpx;
  color: $hui-text-color-inverse;
  background-color: $hui-color-primary;
  border-radius: $hui-radius-btn;

  &::after {
    border: none;
  }

  &[disabled] {
    color: $hui-text-color-inverse;
    background-color: $hui-color-primary-dark;
  }
}

.footnote {
  display: block;
  padding: $hui-spacing-sm $hui-spacing-xs 0;
  font-size: $hui-font-size-xs;
  text-align: center;
  color: $hui-text-color-secondary;
}
</style>

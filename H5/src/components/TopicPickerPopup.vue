<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { showToast } from 'vant';

import { TOPIC_PAGE_SIZE, getTopics } from '@/api/modules/topic';
import StateBlock from '@/components/StateBlock.vue';
import { useCursorList } from '@/composables/useCursorList';
import type { TopicBrief, TopicDto } from '@/types/topic';
import { TOPIC_MAX_PER_CONTENT } from '@/utils/topic';

/**
 * 内容发布 / 编辑时的话题选择器。
 * 搜索是显式回车触发（不是边打字边请求）：避免输入过程中产生一串会被淘汰的在途请求。
 */
const show = defineModel<boolean>('show', { required: true });
const selected = defineModel<TopicBrief[]>({ required: true });

const keyword = ref('');
/** 弹层内的暂存选择：取消关闭不影响外部已选 */
const draft = ref<TopicBrief[]>([]);

const list = useCursorList<TopicDto>((cursor) => getTopics(cursor, TOPIC_PAGE_SIZE, keyword.value));

const draftIds = computed(() => new Set(draft.value.map((item) => item.id)));

watch(show, (visible) => {
  if (!visible) {
    return;
  }
  draft.value = [...selected.value];
  if (!list.loaded.value) {
    void list.reload();
  }
});

function runSearch(value: string) {
  keyword.value = value;
  void list.reload();
}

function toggle(topic: TopicDto) {
  const index = draft.value.findIndex((item) => item.id === topic.id);
  if (index >= 0) {
    draft.value.splice(index, 1);
    return;
  }
  if (draft.value.length >= TOPIC_MAX_PER_CONTENT) {
    showToast(`最多选择 ${TOPIC_MAX_PER_CONTENT} 个话题`);
    return;
  }
  draft.value.push({ id: topic.id, name: topic.name });
}

function confirm() {
  selected.value = [...draft.value];
  show.value = false;
}

function clear() {
  draft.value = [];
}
</script>

<template>
  <van-popup v-model:show="show" position="bottom" round :style="{ height: '78%' }">
    <div class="tp">
      <header class="tp-head">
        <h2 class="tp-title">选择话题</h2>
        <button type="button" class="tp-clear" @click="clear">清空</button>
      </header>

      <p class="tp-tip">
        已选 {{ draft.length }} / {{ TOPIC_MAX_PER_CONTENT }}，最多 {{ TOPIC_MAX_PER_CONTENT }} 个
      </p>

      <van-search
        :model-value="keyword"
        placeholder="搜索话题名称或编码"
        @update:model-value="keyword = $event"
        @search="runSearch"
        @clear="runSearch('')"
      />

      <div class="tp-list">
        <StateBlock
          :loading="!list.loaded.value && !list.error.value"
          :error="list.error.value && !list.items.value.length"
          :empty="list.loaded.value && !list.error.value && list.items.value.length === 0"
          :empty-text="keyword ? '没有匹配的话题' : '还没有话题'"
          @retry="list.reload"
        >
          <van-list
            v-model:loading="list.loading.value"
            v-model:error="list.error.value"
            :immediate-check="false"
            :finished="list.finished.value"
            error-text="加载失败，点击重试"
            finished-text="没有更多了"
            @load="list.load"
          >
            <button
              v-for="topic in list.items.value"
              :key="topic.id"
              type="button"
              class="tp-row"
              :class="{ 'tp-row--on': draftIds.has(topic.id) }"
              @click="toggle(topic)"
            >
              <span class="tp-row__main">
                <span class="tp-row__name">
                  <span class="tp-row__sign">#</span>{{ topic.name }}
                </span>
                <span class="tp-row__meta num">
                  {{ topic.code }} · {{ topic.followerCount }} 关注 · {{ topic.contentCount }} 内容
                </span>
              </span>
              <van-icon
                :name="draftIds.has(topic.id) ? 'success' : 'plus'"
                :class="draftIds.has(topic.id) ? 'tp-row__on' : 'tp-row__off'"
              />
            </button>
          </van-list>
        </StateBlock>
      </div>

      <footer class="tp-foot">
        <van-button round block type="primary" @click="confirm">确定</van-button>
      </footer>
    </div>
  </van-popup>
</template>

<style scoped>
.tp {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: var(--h5-bg);
}

.tp-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: var(--h5-gap-lg) var(--h5-gap-lg) 0;
}

.tp-title {
  margin: 0;
  font-size: 17px;
  font-weight: 600;
  line-height: 24px;
}

.tp-clear {
  min-height: 44px;
  padding: 0 var(--h5-gap-sm);
  border: 0;
  background: transparent;
  color: var(--h5-text-secondary);
  font-size: 14px;
}

.tp-tip {
  margin: var(--h5-gap-xs) var(--h5-gap-lg) 0;
  color: var(--h5-text-tertiary);
  font-size: 12px;
  line-height: 18px;
}

.tp-list {
  flex: 1;
  overflow-y: auto;
  padding: 0 var(--h5-gap-lg);
  -webkit-overflow-scrolling: touch;
}

.tp-row {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-md);
  width: 100%;
  min-height: 56px;
  padding: var(--h5-gap-sm) 0;
  border: 0;
  border-bottom: 1px solid var(--h5-hairline);
  background: transparent;
  color: inherit;
  text-align: left;
}

.tp-row--on .tp-row__name {
  color: var(--h5-primary);
}

.tp-row__main {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.tp-row__name {
  overflow: hidden;
  font-size: 15px;
  line-height: 22px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tp-row__sign {
  color: var(--h5-primary);
}

.tp-row__meta {
  overflow: hidden;
  color: var(--h5-text-tertiary);
  font-size: 12px;
  line-height: 18px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tp-row__on {
  color: var(--h5-primary);
}

.tp-row__off {
  color: var(--h5-text-tertiary);
}

.tp-foot {
  padding: var(--h5-gap-md) var(--h5-gap-lg) calc(var(--h5-gap-lg) + env(safe-area-inset-bottom));
}
</style>
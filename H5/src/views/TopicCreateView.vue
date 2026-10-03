<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { showToast } from 'vant';

import * as topicApi from '@/api/modules/topic';
import StateBlock from '@/components/StateBlock.vue';
import { useNavBack } from '@/composables/useNavBack';
import { useAuthStore } from '@/stores/auth';
import { TOPIC_DESCRIPTION_MAX_LENGTH, TOPIC_NAME_MAX_LENGTH, topicCodeValid } from '@/utils/topic';

/**
 * 话题创建与修改。Core 的创建与修改是两个端点、两套入参：
 * 创建要 code（且 2-64 位小写字母数字下划线短横线，编码重复直接报错），
 * 修改没有 code，只有名称 / 说明，并要求 ExpectedRevision 与当前版本一致。
 */
const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const goBack = useNavBack();

const editId = computed(() => (typeof route.params.id === 'string' ? route.params.id : ''));
const isEdit = computed(() => Boolean(editId.value));

const loading = ref(false);
const loadError = ref(false);
const submitting = ref(false);

const code = ref('');
const name = ref('');
const description = ref('');
const revision = ref(0);
const creatorUserId = ref('');

/** 修改只有创建人能做（Core 用 CreatorUserId + Revision 双重条件），不是创建人就只读 */
const editable = computed(() => !isEdit.value || creatorUserId.value === auth.userId);

async function loadTopic() {
  if (!editId.value) {
    return;
  }
  loading.value = true;
  loadError.value = false;
  try {
    const topic = await topicApi.getTopic(editId.value);
    if (!topic) {
      loadError.value = true;
      return;
    }
    code.value = topic.code;
    name.value = topic.name;
    description.value = topic.description ?? '';
    revision.value = topic.revision;
    creatorUserId.value = topic.creatorUserId;
  } catch {
    loadError.value = true;
  } finally {
    loading.value = false;
  }
}

async function submit() {
  const cleanName = name.value.trim();
  if (!isEdit.value) {
    const cleanCode = code.value.trim().toLowerCase();
    if (!topicCodeValid(cleanCode)) {
      showToast('编码需为 2-64 位小写字母、数字、下划线或短横线，且以字母或数字开头');
      return;
    }
  }
  if (!cleanName) {
    showToast('请填写话题名称');
    return;
  }
  if (cleanName.length > TOPIC_NAME_MAX_LENGTH) {
    showToast(`话题名称最多 ${TOPIC_NAME_MAX_LENGTH} 个字符`);
    return;
  }
  const cleanDescription = description.value.trim();
  if (cleanDescription.length > TOPIC_DESCRIPTION_MAX_LENGTH) {
    showToast(`话题说明最多 ${TOPIC_DESCRIPTION_MAX_LENGTH} 个字符`);
    return;
  }

  submitting.value = true;
  try {
    if (isEdit.value) {
      await topicApi.updateTopic(editId.value, {
        name: cleanName,
        description: cleanDescription || null,
        expectedRevision: revision.value,
      });
      showToast('已保存');
      goBack();
      return;
    }
    const id = await topicApi.createTopic({
      code: code.value.trim().toLowerCase(),
      name: cleanName,
      description: cleanDescription || null,
    });
    showToast('话题已创建');
    await router.replace({ name: 'topic-view', params: { id } });
  } finally {
    submitting.value = false;
  }
}

onMounted(() => void loadTopic());
</script>

<template>
  <div class="tf-page">
    <van-nav-bar
      :title="isEdit ? '编辑话题' : '创建话题'"
      left-arrow
      fixed
      placeholder
      @click-left="goBack"
    >
      <template #right>
        <span
          class="nav-action"
          :class="{ 'nav-action--disabled': submitting || !editable }"
          @click="submit"
        >
          {{ isEdit ? '保存' : '创建' }}
        </span>
      </template>
    </van-nav-bar>

    <StateBlock :loading="loading" :error="loadError" :empty="false" @retry="loadTopic">
      <main class="tf-card card">
        <van-cell v-if="isEdit" title="编码" :value="code" />
        <van-field
          v-else
          v-model="code"
          label="编码"
          placeholder="如 dotnet，2-64 位小写字母 / 数字 / _ / -"
          maxlength="64"
        />
        <van-field
          v-model="name"
          label="名称"
          :placeholder="`最多 ${TOPIC_NAME_MAX_LENGTH} 个字符`"
          :maxlength="TOPIC_NAME_MAX_LENGTH"
          :readonly="!editable"
        />
        <van-field
<style scoped>
.tf-page {
  min-height: 100%;
  padding-bottom: var(--h5-gap-xl);
  background: var(--h5-bg);
}

.tf-card {
  margin: var(--h5-gap-md) var(--h5-gap-lg) 0;
  overflow: hidden;
}

.tf-card :deep(.van-field__control) {
  line-height: 24px;
}

.tf-tip {
  margin: var(--h5-gap-md) var(--h5-gap-lg) 0;
  color: var(--h5-text-tertiary);
  font-size: 12px;
  line-height: 18px;
}
</style>
          v-model="description"
          label="说明"
          type="textarea"
          rows="5"
          autosize
          :maxlength="TOPIC_DESCRIPTION_MAX_LENGTH"
          :readonly="!editable"
          show-word-limit
          placeholder="这个话题用于聚合什么内容"
        />
      </main>

      <p v-if="!editable" class="tf-tip">只有话题创建人可以修改名称与说明。</p>
      <p v-else-if="isEdit" class="tf-tip">修改会以当前版本号提交，别人同时改过时服务端会要求刷新后重试。</p>
      <p v-else class="tf-tip">编码是话题的稳定标识，创建后不可修改。</p>
    </StateBlock>
  </div>
</template>
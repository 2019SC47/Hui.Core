<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { ElMessage } from 'element-plus';

import { createReport } from '@/api/modules/report';

/** 内容举报弹窗：Core 只提供创建接口，同一目标重复举报会幂等返回 */

const props = defineProps<{
  modelValue: boolean;
  targetType: string;
  targetId: string;
  targetTitle?: string;
}>();

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void;
}>();

const REASONS = [
  '垃圾广告营销',
  '色情低俗内容',
  '暴力血腥或违法信息',
  '人身攻击与引战',
  '抄袭或侵权',
  '与分区无关',
  '其他问题',
];

const reason = ref('');
const detail = ref('');
const submitting = ref(false);

const visible = computed({
  get: () => props.modelValue,
  set: (value: boolean) => emit('update:modelValue', value),
});

watch(
  () => props.modelValue,
  (open) => {
    if (open) {
      reason.value = '';
      detail.value = '';
    }
  },
);

async function submit() {
  if (submitting.value) {
    return;
  }
  const text = [reason.value, detail.value.trim()].filter(Boolean).join('：');
  if (!text) {
    ElMessage.warning('请选择或填写举报原因');
    return;
  }
  submitting.value = true;
  try {
    await createReport({ targetType: props.targetType, targetId: props.targetId, reason: text });
    ElMessage.success('举报已提交，我们会尽快处理');
    visible.value = false;
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <el-dialog v-model="visible" title="举报内容" width="440px">
    <p v-if="targetTitle" class="target">举报对象：{{ targetTitle }}</p>
    <div class="reason-list">
      <button
        v-for="item in REASONS"
        :key="item"
        type="button"
        class="reason"
        :class="{ active: reason === item }"
        @click="reason = item"
      >
        {{ item }}
      </button>
    </div>
    <el-input
      v-model="detail"
      type="textarea"
      :rows="3"
      maxlength="500"
      show-word-limit
      placeholder="补充说明（可选），例如具体位置或截图描述"
    />
    <template #footer>
      <el-button @click="visible = false">取消</el-button>
      <el-button type="primary" :loading="submitting" @click="submit">提交举报</el-button>
    </template>
  </el-dialog>
</template>

<style scoped>
.target {
  margin: 0 0 10px;
  font-size: 13px;
  color: var(--text-regular);
}

.reason-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 12px;
}

.reason {
  padding: 4px 12px;
  border-radius: 14px;
  border: 1px solid var(--border-line);
  background: var(--bg-panel);
  color: var(--text-secondary);
  font-size: 12px;
  cursor: pointer;
  transition: all 0.15s ease;
}

.reason:hover {
  color: var(--el-color-primary);
  border-color: var(--el-color-primary);
}

.reason.active {
  background: var(--el-color-primary);
  border-color: var(--el-color-primary);
  color: #fff;
}
</style>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { getChatAi, retryChatAi, setChatAiModel, type ChatAiState } from '@/api/modules/chat-ai';
const props = defineProps<{ sessionId: string }>();
const emit = defineEmits<{ replyComplete: [] }>();
const state = ref<ChatAiState>();
const busy = ref(false);
const error = ref('');
let alive = true;
let timer: ReturnType<typeof setTimeout> | undefined;
let loading = false;
async function refresh() {
  if (loading || !alive) return;
  if (timer) clearTimeout(timer);
  loading = true;
  try {
    const next = await getChatAi(props.sessionId);
    if (!alive) return;
    if (next.replyState === 'done' && (state.value?.replyState !== 'done' || state.value?.sourceMessageId !== next.sourceMessageId)) emit('replyComplete');
    state.value = next; error.value = '';
  } catch { if (alive) error.value = 'AI 状态暂时无法获取'; }
  finally {
    loading = false;
    if (alive && (state.value?.isAi || !state.value)) timer = setTimeout(refresh, state.value?.replyState === 'running' || state.value?.replyState === 'pending' ? 3000 : 10000);
  }
}
async function selectModel(value: string) {
  busy.value = true;
  try { await setChatAiModel(props.sessionId, value); await refresh(); }
  catch { error.value = '模型切换失败，请重试'; }
  finally { busy.value = false; }
}
async function retry() {
  if (!state.value?.sourceMessageId) return;
  busy.value = true;
  try { await retryChatAi(props.sessionId, state.value.sourceMessageId); await refresh(); }
  catch { error.value = '重试失败，请刷新状态后再试'; }
  finally { busy.value = false; }
}
onMounted(refresh);
onBeforeUnmount(() => { alive = false; if (timer) clearTimeout(timer); });
</script>

<template>
  <section v-if="state?.isAi || error" class="ai-panel" aria-label="AI 角色设置">
    <template v-if="state?.isAi">
      <el-tag size="small">AI 角色 · 本地回复</el-tag>
      <el-select :model-value="state.modelCode" aria-label="回复模型" size="small" style="width: 180px" :disabled="busy" @change="selectModel">
        <el-option v-for="model in state.models" :key="model.code" :value="model.code" :disabled="model.available !== true" :label="`${model.code} · ${model.remoteModel}${model.available === true ? '' : '（不可用）'}`" />
      </el-select>
      <span class="hint">切换用于后续消息</span>
      <span v-if="state.replyState === 'pending'" role="status">等待 AI 回复…</span>
      <span v-else-if="state.replyState === 'running'" role="status">AI 正在回复…</span>
      <span v-else-if="state.replyState === 'canceled'" class="hint">配置或消息已变化，本次回复已取消</span>
      <template v-else-if="state.replyState === 'failed'"><span role="status">本次回复失败</span><el-button size="small" :loading="busy" @click="retry">重试</el-button></template>
    </template>
    <span v-if="error" role="alert">{{ error }}</span>
    <el-button v-if="error" size="small" link @click="refresh">刷新状态</el-button>
  </section>
</template>
<style scoped>.ai-panel { display: flex; align-items: center; flex-wrap: wrap; gap: 10px; padding: 12px 20px; background: var(--el-fill-color-light); border-bottom: 1px solid var(--el-border-color-lighter); font-size: 13px; } .hint { color: var(--el-text-color-secondary); }</style>

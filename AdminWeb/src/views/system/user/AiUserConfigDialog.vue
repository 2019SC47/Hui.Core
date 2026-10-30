<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { getAiModels, getAiUser, saveAiUser, type AiLocalModel, type AiUserConfig } from '@/api/chat-ai'

const props = defineProps<{ userId: string; name: string }>()
const emit = defineEmits<{ close: [] }>()
const config = ref<AiUserConfig>()
const models = ref<AiLocalModel[]>([])
const loading = ref(false)
const saving = ref(false)
const error = ref('')
async function load() {
  loading.value = true; error.value = ''
  try { [config.value, models.value] = await Promise.all([getAiUser(props.userId), getAiModels()]) }
  catch { error.value = '加载配置失败，请重试。' }
  finally { loading.value = false }
}
async function save() {
  if (!config.value || !config.value.persona.trim()) return
  saving.value = true; error.value = ''
  try { config.value = await saveAiUser(props.userId, config.value); ElMessage.success('AI 角色配置已保存'); emit('close') }
  catch { error.value = '保存失败。若配置已被他人更新，请关闭后重新打开；当前输入已保留。' }
  finally { saving.value = false }
}
onMounted(load)
</script>

<template>
  <el-dialog :model-value="true" :title="`AI 角色 · ${name}`" width="min(580px, 94vw)" :close-on-click-modal="!saving" :close-on-press-escape="!saving" :show-close="!saving" @close="emit('close')">
    <div v-loading="loading" style="min-height: 160px">
      <el-alert v-if="error" :title="error" type="error" :closable="false" show-icon />
      <el-button v-if="!config && !loading" @click="load">重新加载</el-button>
      <template v-if="config">
        <el-alert title="启用后，其他用户给该账号发私聊文本时，AI 会以该账号身份自动回复。请使用专用角色账号。" type="info" :closable="false" show-icon />
        <el-alert v-if="!config.runtimeEnabled" title="后台自动回复尚未启用，配置可先保存。" type="warning" :closable="false" />
        <el-form label-position="top" :disabled="saving" style="margin-top: 18px">
          <el-form-item label="自动回复"><el-switch v-model="config.enabled" /></el-form-item>
          <el-form-item label="默认本地模型">
            <el-select v-model="config.modelCode" style="width: 100%">
              <el-option
                v-for="model in models"
                :key="model.code"
                :value="model.code"
                :disabled="!model.enabled"
                :label="`${model.code} · ${model.remoteModel}${model.available === false ? '（当前不可用）' : ''}`"
              />
            </el-select>
            <span v-if="!models.length" class="hint">没有可选的本地模型，请先在 AI 平台配置并启用模型。</span>
          </el-form-item>
          <el-form-item label="角色人设与回答范围">
            <el-input v-model="config.persona" type="textarea" :rows="6" maxlength="1000" show-word-limit placeholder="例如：你是产品咨询助手，回答产品功能与使用方式，不确定时请用户联系人工客服。" />
          </el-form-item>
          <p class="hint">私聊内容仅交给本地模型。修改人设后，尚未完成的旧配置任务会取消。</p>
        </el-form>
      </template>
    </div>
    <template #footer><el-button :disabled="saving" @click="emit('close')">关闭</el-button><el-button type="primary" :loading="saving" :disabled="!config || loading || !config.persona.trim()" @click="save">保存配置</el-button></template>
  </el-dialog>
</template>
<style scoped>.hint { color: var(--el-text-color-secondary); font-size: 13px; line-height: 1.6; } .el-alert + .el-alert { margin-top: 12px; }</style>

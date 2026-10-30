<template>
  <el-card shadow="never" class="assistant-card">
    <div class="assistant-heading">
      <div>
        <h3>采购助手</h3>
        <p>解释当前采购单，回答仅供参考。每次提问重新读取单据。</p>
      </div>
      <el-button :aria-expanded="expanded" @click="toggleExpanded">{{ expanded ? '收起' : '向助手提问' }}</el-button>
    </div>
    <div v-if="expanded" class="assistant-body">
      <div class="assistant-toolbar">
        <el-select v-model="modelCode" aria-label="选择本地模型" :disabled="busy || loadingModels" class="model-select">
          <el-option
            v-for="model in localModels"
            :key="model.code"
            :label="`${model.code} · ${model.remoteModel}${model.available === false ? '（当前不可用）' : ''}`"
            :value="model.code"
            :disabled="model.available === false"
          />
        </el-select>
        <span class="assistant-note">仅解释本单，不执行采购或审批操作</span>
      </div>
      <el-alert v-if="modelsError" title="本地模型列表加载失败，暂时无法提问，请稍后重试。" type="warning" :closable="false" show-icon />
      <div class="suggestions">
        <el-button v-for="suggestion in suggestions" :key="suggestion" size="small" :disabled="busy" @click="question = suggestion">{{ suggestion }}</el-button>
      </div>
      <el-input v-model="question" type="textarea" :rows="3" maxlength="500" show-word-limit :disabled="busy"
        placeholder="例如：概括这张采购单的物料、数量和预计到货日期" aria-label="采购问题" />
      <div class="assistant-actions">
        <el-button type="primary" :loading="busy" :disabled="!question.trim() || busy" @click="ask">{{ busy ? '正在生成' : '提问' }}</el-button>
        <el-button v-if="busy" @click="cancel">取消生成</el-button>
        <span v-if="busy" class="assistant-note" role="status">正在读取采购单并生成解释，可能需要一段时间。</span>
      </div>
      <el-alert v-if="error" :title="error" type="error" :closable="false" show-icon />
      <div v-if="result" class="assistant-result" aria-live="polite">
        <h4>参考解释</h4>
        <p class="answer">{{ result.answer }}</p>
        <div class="source-caption">
          来源：{{ result.source.orderNo }} · V{{ result.source.revision }} · {{ fmtDateTime(result.source.readAt) }} 读取
        </div>
        <el-alert v-if="result.source.revision !== revision" title="解释依据与页面版本不同，请刷新采购详情后核对。" type="warning" :closable="false" />
        <el-collapse class="source-details">
          <el-collapse-item title="查看本次使用的单据事实" name="source">
            <div class="source-summary">{{ result.source.supplierName || '供应商未命名' }} · {{ statusText(result.source.status) }} · 预计到货 {{ fmtDate(result.source.expectedDate) }}</div>
            <el-table :data="result.source.items" size="small" border>
              <el-table-column prop="lineNo" label="行号" width="65" />
              <el-table-column prop="materialName" label="物料" min-width="160" show-overflow-tooltip />
              <el-table-column prop="orderedQty" label="订购数量" width="100" align="right" />
              <el-table-column label="预计到货" width="120"><template #default="{ row }">{{ fmtDate(row.expectedDate) }}</template></el-table-column>
            </el-table>
            <p class="assistant-note">本次事实未包含金额、收货明细、付款、库存或数量单位。以原始业务记录为准。</p>
          </el-collapse-item>
        </el-collapse>
      </div>
      <p v-else-if="!busy && !error" class="assistant-note">可先选择一个常用问题。回答不会保存为聊天记录。</p>
    </div>
  </el-card>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  askPurchaseAssistantApi,
  getPurchaseAssistantModelsApi,
  type PurchaseAssistantModel,
  type PurchaseAssistantModelState,
  type PurchaseAssistantResult
} from '@/api/purchase-assistant'
import { fmtDate, fmtDateTime, statusText } from './shared'

const props = defineProps<{ orderId: string; revision: number }>()
const expanded = ref(false)
const modelCode = ref<PurchaseAssistantModel>('general.fast')
const localModels = ref<PurchaseAssistantModelState[]>([])
const loadingModels = ref(false)
const modelsError = ref(false)
const question = ref('')
const busy = ref(false)
const error = ref('')
const result = ref<PurchaseAssistantResult | null>(null)
const suggestions = ['概括这张采购单', '整理物料数量和预计到货日期', '当前数据能否确认实际收货？']
let controller: AbortController | null = null
let serial = 0

function cancel() {
  serial++
  controller?.abort()
  controller = null
  busy.value = false
}

function toggleExpanded() {
  expanded.value = !expanded.value
  if (!expanded.value) cancel()
}

async function loadModels() {
  loadingModels.value = true
  modelsError.value = false
  try {
    localModels.value = (await getPurchaseAssistantModelsApi()).filter(model => model.enabled && !model.isExternal)
    if (!localModels.value.some(model => model.code === modelCode.value)) {
      modelCode.value = localModels.value[0]?.code || ''
    }
  } catch {
    modelsError.value = true
    localModels.value = []
    modelCode.value = ''
  } finally {
    loadingModels.value = false
  }
}

async function ask() {
  if (busy.value || !question.value.trim() || !modelCode.value) return
  const requestSerial = ++serial
  const requestOrderId = props.orderId
  const requestController = new AbortController()
  controller = requestController
  busy.value = true
  error.value = ''
  result.value = null
  try {
    const response = await askPurchaseAssistantApi(requestOrderId, question.value.trim(), modelCode.value, requestController.signal)
    if (requestSerial === serial && props.orderId === requestOrderId) result.value = response
  } catch (failure) {
    if (requestSerial === serial && !requestController.signal.aborted)
      error.value = failure instanceof Error ? failure.message : '暂时无法生成解释，请稍后重新提问。'
  } finally {
    if (requestSerial === serial) { busy.value = false; controller = null }
  }
}

watch(() => props.orderId, () => { cancel(); result.value = null; error.value = ''; question.value = '' })
onMounted(loadModels)
onBeforeUnmount(cancel)
</script>

<style scoped lang="scss">
.assistant-card { margin-bottom: 16px; }
.assistant-heading { display: flex; justify-content: space-between; align-items: center; gap: 16px; }
h3, h4 { margin: 0; font-size: 16px; font-weight: 600; }
.assistant-heading p { margin: 6px 0 0; color: var(--el-text-color-secondary); font-size: 13px; }
.assistant-body { margin-top: 16px; display: grid; gap: 12px; }
.assistant-toolbar, .assistant-actions, .suggestions { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }
.suggestions :deep(.el-button + .el-button) { margin-left: 0; }
.model-select { width: 240px; }
.assistant-note, .source-caption { color: var(--el-text-color-secondary); font-size: 13px; line-height: 1.6; }
.assistant-result { border-top: 1px solid var(--el-border-color-light); padding-top: 16px; }
.answer { white-space: pre-wrap; overflow-wrap: anywhere; line-height: 1.8; margin: 12px 0; }
.source-caption { overflow-wrap: anywhere; }
.source-details { margin-top: 12px; }
.source-summary { margin-bottom: 12px; }
@media (max-width: 640px) { .assistant-heading { align-items: flex-start; } .model-select { width: 100%; } }
</style>

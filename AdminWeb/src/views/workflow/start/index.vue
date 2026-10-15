<template>
  <div class="workflow-start-page">
    <div class="page-header">
      <div>
        <h2>{{ currentForm ? currentForm.applicationName : '发起流程' }}</h2>
        <p>{{ currentForm ? (returnedInstanceId ? `退回修改 · 版本 ${currentForm.versionNo}` : `版本 ${currentForm.versionNo}`) : '选择一个已发布的动态表单流程开始填写' }}</p>
      </div>
      <div class="header-actions">
        <el-button v-if="currentForm" @click="backToApplications">返回应用</el-button>
        <el-button @click="router.push('/workflow/todo')">返回流程中心</el-button>
      </div>
    </div>

    <template v-if="!currentForm">
      <div class="application-toolbar">
        <el-input v-model="keyword" clearable placeholder="搜索流程名称或编码" style="width: 300px" @keyup.enter="loadApplications" />
        <el-button type="primary" @click="loadApplications">查询</el-button>
      </div>

      <section v-if="drafts.length" class="draft-section">
        <div class="group-heading">
          <h3>我的草稿</h3>
          <span>{{ drafts.length }} 份未提交</span>
        </div>
        <div class="draft-list">
          <div v-for="draft in drafts" :key="draft.id" class="draft-item">
            <div>
              <strong>{{ draft.applicationName }} <el-tag v-if="draft.isReturned" size="small" type="warning" effect="plain">退回待修改</el-tag></strong>
              <p>版本 {{ draft.versionNo }} · {{ formatDateTime(draft.updatedAt || draft.createdAt) }}</p>
            </div>
            <div class="draft-actions">
              <el-button link type="primary" @click="openDraft(draft.id)">{{ draft.isReturned ? '修改并重提' : '继续填写' }}</el-button>
              <el-button v-if="!draft.isReturned" link type="danger" @click="cancelDraft(draft)">作废草稿</el-button>
            </div>
          </div>
        </div>
      </section>

      <el-skeleton v-if="loadingApplications" :rows="6" animated />
      <el-empty v-else-if="!applications.length" description="当前业务系统没有可发起的动态流程" />
      <div v-else class="application-groups">
        <section v-for="group in applicationGroups" :key="group.category" class="application-group">
          <div class="group-heading">
            <h3>{{ group.category || '其他' }}</h3>
            <span>{{ group.items.length }} 个流程</span>
          </div>
          <div class="application-list">
            <button v-for="item in group.items" :key="item.id" type="button" class="application-item" @click="openApplication(item.id)">
              <div>
                <strong>{{ item.applicationName }}</strong>
                <p>{{ item.description || item.applicationCode }}</p>
              </div>
              <span>发起</span>
            </button>
          </div>
        </section>
      </div>
    </template>

    <template v-else>
      <el-alert
        v-if="unsupportedControls.length"
        :title="`当前发布表单包含暂未支持的控件：${unsupportedControls.join('、')}`"
        type="warning"
        :closable="false"
        show-icon
        class="form-alert"
      />

      <el-form ref="formRef" :model="formData" :rules="formRules" label-position="top" class="dynamic-form" @submit.prevent>
        <div class="form-grid">
          <div v-for="field in fields" v-show="isFieldVisible(field)" :key="field.key" class="form-field" :class="field.span === 12 ? 'half' : 'full'">
            <el-form-item :label="field.label" :prop="field.key">
              <el-input
                v-if="field.controlType === 'text'"
                v-model="formData[field.key]"
                :disabled="isFieldDisabled(field)"
                :placeholder="field.placeholder || '请输入'"
                @change="evaluateFormRules"
              />
              <el-input
                v-else-if="field.controlType === 'textarea'"
                v-model="formData[field.key]"
                :disabled="isFieldDisabled(field)"
                type="textarea"
                :rows="4"
                :placeholder="field.placeholder || '请输入'"
                @change="evaluateFormRules"
              />
              <el-input-number
                v-else-if="field.controlType === 'number' || field.controlType === 'currency'"
                v-model="formData[field.key]"
                :disabled="isFieldDisabled(field)"
                controls-position="right"
                :precision="field.controlType === 'currency' ? 2 : undefined"
                style="width: 100%"
                @change="evaluateFormRules"
              />
              <el-date-picker
                v-else-if="field.controlType === 'date'"
                v-model="formData[field.key]"
                :disabled="isFieldDisabled(field)"
                type="date"
                value-format="YYYY-MM-DD"
                placeholder="请选择日期"
                style="width: 100%"
                @change="evaluateFormRules"
              />
              <el-date-picker
                v-else-if="field.controlType === 'datetime'"
                v-model="formData[field.key]"
                :disabled="isFieldDisabled(field)"
                type="datetime"
                value-format="YYYY-MM-DDTHH:mm:ssZ"
                placeholder="请选择日期时间"
                style="width: 100%"
                @change="evaluateFormRules"
              />
              <el-select v-else-if="field.controlType === 'select'" v-model="formData[field.key]" :disabled="isFieldDisabled(field)" clearable :placeholder="field.placeholder || '请选择'" @change="evaluateFormRules">
                <el-option v-for="option in field.options" :key="option" :label="option" :value="option" />
              </el-select>
              <el-switch v-else-if="field.controlType === 'switch'" v-model="formData[field.key]" :disabled="isFieldDisabled(field)" @change="evaluateFormRules" />
              <span v-else class="unsupported-field">暂不支持 {{ field.controlType }}</span>
            </el-form-item>
          </div>
        </div>
      </el-form>

      <div class="form-actions">
        <span v-if="recordId" class="draft-state">{{ returnedInstanceId ? '申请已退回，请修改后重新提交' : '草稿已保存' }}</span>
        <el-button :loading="saving" :disabled="submitting || unsupportedControls.length > 0" @click="saveDraft">保存草稿</el-button>
        <el-button type="primary" :loading="submitting" :disabled="saving || unsupportedControls.length > 0" @click="submitForm">{{ returnedInstanceId ? '重新提交' : '提交申请' }}</el-button>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import type { FormInstance, FormRules } from 'element-plus'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useWorkspaceStore } from '@/stores/workspace'
import {
  cancelWorkflowFormDraftApi,
  getWorkflowFormApplicationsApi,
  getWorkflowFormContextApi,
  getWorkflowFormDraftsApi,
  getWorkflowFormRecordContextApi,
  resubmitWorkflowFormRecordApi,
  saveWorkflowFormRecordApi,
  submitWorkflowFormRecordApi,
  validateWorkflowFormApi,
  validateWorkflowFormRecordApi,
  type WorkflowFormDraftItem,
  type WorkflowFormApplicationItem,
  type WorkflowFormContext,
  type WorkflowFormRecordContext
} from '@/api/workflow'

type RuntimeField = {
  key: string
  label: string
  dataType: string
  controlType: string
  placeholder: string
  required: boolean
  span: 12 | 24
  options: string[]
}
type RuntimeFieldState = { required: boolean; visible: boolean; disabled: boolean }

const route = useRoute()
const router = useRouter()
const workspaceStore = useWorkspaceStore()
const applications = ref<WorkflowFormApplicationItem[]>([])
const drafts = ref<WorkflowFormDraftItem[]>([])
const currentForm = ref<WorkflowFormContext | null>(null)
const fields = ref<RuntimeField[]>([])
const fieldStates = ref<Record<string, RuntimeFieldState>>({})
const unsupportedControls = ref<string[]>([])
const keyword = ref('')
const loadingApplications = ref(false)
const saving = ref(false)
const submitting = ref(false)
const recordId = ref('')
const recordRevision = ref(0)
const returnedInstanceId = ref('')
const formData = reactive<Record<string, any>>({})
const formRef = ref<FormInstance>()
const supportedControls = new Set(['text', 'textarea', 'number', 'currency', 'date', 'datetime', 'select', 'switch'])

const applicationGroups = computed(() => {
  const groups = new Map<string, WorkflowFormApplicationItem[]>()
  for (const item of applications.value) {
    const items = groups.get(item.category) || []
    items.push(item)
    groups.set(item.category, items)
  }
  return [...groups.entries()].map(([category, items]) => ({ category, items }))
})

const formRules = computed<FormRules>(() => Object.fromEntries(
  fields.value
    .filter(field => isFieldVisible(field) && isFieldRequired(field))
    .map(field => [field.key, [{ required: true, message: `请填写${field.label}`, trigger: 'change' }]])
))

async function loadApplications() {
  loadingApplications.value = true
  try {
    const businessSystemCode = await workspaceStore.ensureCurrent()
    const [applicationResult, draftResult] = await Promise.all([
      getWorkflowFormApplicationsApi({
        pageIndex: 1,
        pageSize: 100,
        businessSystemCode: businessSystemCode || undefined,
        keyword: keyword.value || undefined
      }),
      getWorkflowFormDraftsApi({
        pageIndex: 1,
        pageSize: 100,
        businessSystemCode: businessSystemCode || undefined,
        keyword: keyword.value || undefined
      })
    ])
    applications.value = applicationResult.items
    drafts.value = draftResult.items
  } finally {
    loadingApplications.value = false
  }
}

async function openApplication(applicationId: string) {
  const context = await getWorkflowFormContextApi(applicationId)
  currentForm.value = context
  recordId.value = ''
  recordRevision.value = 0
  returnedInstanceId.value = ''
  buildFields(context)
  await evaluateFormRules()
  await router.replace({ path: `/workflow/start/${applicationId}` })
}

async function openDraft(recordIdValue: string) {
  const context: WorkflowFormRecordContext = await getWorkflowFormRecordContextApi(recordIdValue)
  currentForm.value = context.form
  recordId.value = context.record.id
  recordRevision.value = context.record.revision
  returnedInstanceId.value = context.record.workflowInstanceId || ''
  buildFields(context.form)
  Object.assign(formData, context.record.data)
  await evaluateFormRules()
  await router.replace({ path: `/workflow/start/${context.record.applicationId}`, query: { recordId: recordIdValue } })
}

async function cancelDraft(draft: WorkflowFormDraftItem) {
  try {
    await ElMessageBox.confirm(`作废“${draft.applicationName}”草稿吗？作废后不能继续填写。`, '作废草稿', {
      type: 'warning',
      confirmButtonText: '确认作废',
      cancelButtonText: '取消'
    })
    await cancelWorkflowFormDraftApi(draft.id, draft.revision)
    ElMessage.success('草稿已作废')
    await loadApplications()
  } catch (error) {
    if (error === 'cancel' || error === 'close') return
    throw error
  }
}

function buildFields(context: WorkflowFormContext) {
  ruleEvaluationToken++
  for (const key of Object.keys(formData)) delete formData[key]
  const dataFields = Array.isArray(context.dataSchema.fields) ? context.dataSchema.fields : []
  const components = Array.isArray(context.formSchema.components) ? context.formSchema.components : []
  const layout = Array.isArray(context.uiSchema.layout) ? context.uiSchema.layout : []
  const nextFields: RuntimeField[] = []
  const unsupported = new Set<string>()

  for (const item of layout) {
    if (item.type !== 'field') continue
    const component = components.find((candidate: any) => candidate.id === item.componentId)
    if (!component) continue
    const dataField = dataFields.find((candidate: any) => candidate.key === component.fieldKey)
    if (!dataField) continue
    if (!supportedControls.has(component.type)) unsupported.add(String(component.type))
    nextFields.push({
      key: component.fieldKey,
      label: component.label || component.fieldKey,
      dataType: dataField.type,
      controlType: component.type,
      placeholder: component.placeholder || '',
      required: !!dataField.required,
      span: item.span === 12 ? 12 : 24,
      options: Array.isArray(component.options) ? component.options.map(String) : []
    })
    if (component.type === 'switch') formData[component.fieldKey] = false
  }

  fields.value = nextFields
  fieldStates.value = Object.fromEntries(nextFields.map(field => [field.key, {
    required: field.required,
    visible: true,
    disabled: false
  }]))
  unsupportedControls.value = [...unsupported]
}

function isFieldVisible(field: RuntimeField) {
  return fieldStates.value[field.key]?.visible !== false
}

function isFieldDisabled(field: RuntimeField) {
  return fieldStates.value[field.key]?.disabled === true
}

function isFieldRequired(field: RuntimeField) {
  return fieldStates.value[field.key]?.required ?? field.required
}

function syncFormData(data: Record<string, any>) {
  for (const key of Object.keys(formData)) delete formData[key]
  Object.assign(formData, data)
}

let ruleEvaluationToken = 0
async function evaluateFormRules(): Promise<Record<string, any> | null> {
  if (!currentForm.value || unsupportedControls.value.length) return null
  const token = ++ruleEvaluationToken
  const result = recordId.value
    ? await validateWorkflowFormRecordApi(recordId.value, { ...formData }, false)
    : await validateWorkflowFormApi(currentForm.value.applicationId, { ...formData }, false)
  if (token !== ruleEvaluationToken) return result.data
  fieldStates.value = Object.fromEntries(result.fieldStates.map(state => [state.fieldKey, state]))
  syncFormData(result.data)
  return result.data
}

async function validateForm(): Promise<Record<string, any> | null> {
  if (!currentForm.value || unsupportedControls.value.length) return null
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return null
  const result = recordId.value
    ? await validateWorkflowFormRecordApi(recordId.value, { ...formData })
    : await validateWorkflowFormApi(currentForm.value.applicationId, { ...formData })
  fieldStates.value = Object.fromEntries(result.fieldStates.map(state => [state.fieldKey, state]))
  syncFormData(result.data)
  return result.data
}

async function saveDraft(): Promise<boolean> {
  if (!currentForm.value || saving.value || unsupportedControls.value.length) return false
  const data = await evaluateFormRules()
  if (!data) return false
  saving.value = true
  try {
    const existed = !!recordId.value
    recordId.value = await saveWorkflowFormRecordApi(currentForm.value.applicationId, {
      id: recordId.value || undefined,
      expectedRevision: recordRevision.value,
      data
    })
    if (existed) recordRevision.value++
    ElMessage.success('草稿已保存')
    return true
  } finally {
    saving.value = false
  }
}

async function submitForm() {
  if (!currentForm.value || submitting.value) return
  const data = await validateForm()
  if (!data) return
  submitting.value = true
  try {
    const existed = !!recordId.value
    recordId.value = await saveWorkflowFormRecordApi(currentForm.value.applicationId, {
      id: recordId.value || undefined,
      expectedRevision: recordRevision.value,
      data
    })
    if (existed) recordRevision.value++
    const result = returnedInstanceId.value
      ? await resubmitWorkflowFormRecordApi(recordId.value, recordRevision.value)
      : await submitWorkflowFormRecordApi(recordId.value, {
          commandId: crypto.randomUUID(),
          expectedRevision: recordRevision.value
        })
    ElMessage.success(returnedInstanceId.value ? '申请已重新提交' : `流程已发起：${result.instanceNo}`)
    await router.push({ path: '/workflow/todo', query: { tab: 'applied' } })
  } finally {
    submitting.value = false
  }
}

async function backToApplications() {
  currentForm.value = null
  fields.value = []
  unsupportedControls.value = []
  recordId.value = ''
  recordRevision.value = 0
  returnedInstanceId.value = ''
  for (const key of Object.keys(formData)) delete formData[key]
  await router.replace('/workflow/start')
  await loadApplications()
}

onMounted(async () => {
  const recordIdValue = typeof route.query.recordId === 'string' ? route.query.recordId : ''
  if (recordIdValue) {
    await openDraft(recordIdValue)
    return
  }
  const applicationId = typeof route.params.applicationId === 'string' ? route.params.applicationId : ''
  if (applicationId) await openApplication(applicationId)
  else await loadApplications()
})

function formatDateTime(value: string) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString()
}
</script>

<style scoped lang="scss">
.workflow-start-page { padding: 20px 24px 28px; }
.page-header { display: flex; justify-content: space-between; gap: 16px; align-items: flex-start; margin-bottom: 20px; }
.page-header h2 { margin: 0 0 6px; font-size: 22px; font-weight: 600; }
.page-header p { margin: 0; color: var(--el-text-color-secondary); font-size: 13px; }
.header-actions, .application-toolbar, .form-actions { display: flex; align-items: center; gap: 8px; }
.application-toolbar { margin-bottom: 20px; }
.draft-section { margin-bottom: 24px; padding-bottom: 18px; border-bottom: 1px solid var(--el-border-color-light); }
.draft-list { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 10px; }
.draft-item { min-height: 72px; padding: 12px 14px; border: 1px solid var(--el-border-color-light); border-radius: 6px; display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.draft-item strong { display: block; margin-bottom: 5px; font-size: 14px; }
.draft-item p { margin: 0; color: var(--el-text-color-secondary); font-size: 12px; }
.draft-actions { display: flex; flex-shrink: 0; }
.application-groups { display: flex; flex-direction: column; gap: 20px; }
.application-group { border-top: 1px solid var(--el-border-color-light); padding-top: 14px; }
.group-heading { display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px; }
.group-heading h3 { margin: 0; font-size: 16px; }
.group-heading span, .draft-state { color: var(--el-text-color-secondary); font-size: 12px; }
.application-list { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 10px; }
.application-item { min-height: 76px; padding: 14px 16px; border: 1px solid var(--el-border-color-light); border-radius: 6px; background: var(--el-bg-color); color: var(--el-text-color-primary); display: flex; align-items: center; justify-content: space-between; gap: 16px; text-align: left; cursor: pointer; }
.application-item:hover { border-color: var(--el-color-primary); }
.application-item strong { display: block; margin-bottom: 5px; font-size: 14px; }
.application-item p { margin: 0; color: var(--el-text-color-secondary); font-size: 12px; }
.application-item > span { color: var(--el-color-primary); white-space: nowrap; }
.form-alert { margin-bottom: 16px; }
.dynamic-form { max-width: 980px; }
.form-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 20px; }
.form-field.full { grid-column: 1 / -1; }
.form-field.half { grid-column: span 1; }
.unsupported-field { color: var(--el-color-warning); font-size: 13px; }
.form-actions { max-width: 980px; justify-content: flex-end; border-top: 1px solid var(--el-border-color-light); padding-top: 16px; margin-top: 8px; }
.draft-state { margin-right: auto; }
@media (max-width: 900px) { .workflow-start-page { padding: 16px; } .page-header { flex-direction: column; } .form-grid { grid-template-columns: 1fr; } .form-field.half { grid-column: 1 / -1; } }
</style>

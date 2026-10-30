<template>
  <div class="workflow-detail-page" v-loading="loading">
    <div class="page-header">
      <div>
        <div class="title-line">
          <h2>{{ instance?.title || '流程详情' }}</h2>
          <el-tag v-if="instance" :type="statusTag(instance.status)" effect="plain">{{ statusText(instance.status) }}</el-tag>
        </div>
        <p v-if="instance">{{ instance.instanceNo }} · {{ instance.starterName || '发起人' }} · {{ formatDateTime(instance.startedAt) }}</p>
      </div>
      <div class="header-actions">
        <el-button v-if="canContinueReturned" type="primary" @click="continueReturnedForm">继续修改</el-button>
        <el-button v-if="canCancel" type="danger" plain :loading="cancelling" @click="cancelInstance">撤销流程</el-button>
        <el-button @click="backToWorkflowCenter">返回流程中心</el-button>
      </div>
    </div>

    <ErrorState v-if="!loading && loadError" @retry="loadDetail" />
    <el-empty v-else-if="!loading && !instance" description="流程不存在或你没有查看权限" />
    <template v-else-if="instance">
      <section class="detail-section">
        <h3>申请内容</h3>
        <template v-if="instance.applicationType === 'dynamic' && formContext">
          <div class="form-readonly-grid">
            <div v-for="field in displayFields" :key="field.key" class="readonly-field" :class="field.span === 12 ? 'half' : 'full'">
              <span>{{ field.label }}</span>
              <strong>{{ formatValue(formContext.record.data[field.key]) }}</strong>
            </div>
          </div>
        </template>
        <el-empty v-else-if="instance.applicationType === 'dynamic'" description="暂时无法读取动态表单内容" :image-size="72" />
        <div v-else class="business-hint">这是业务单据审批。流程中心展示审批轨迹，业务明细继续由原业务页面承载。</div>
      </section>

      <section class="detail-section">
        <div class="section-heading">
          <h3>审批节点</h3>
          <span>{{ instance.tasks.length }} 个审批任务</span>
        </div>
        <el-table :data="instance.tasks" border :row-class-name="taskRowClassName">
          <el-table-column prop="taskName" label="节点" min-width="160" />
          <el-table-column label="审批方式" width="110" align="center">
            <template #default="{ row }">{{ row.taskType === 'starterRevision' ? '发起人处理' : row.approvalMode === 'all' ? '会签' : '或签' }}</template>
          </el-table-column>
          <el-table-column label="状态" width="110" align="center">
            <template #default="{ row }"><el-tag size="small" :type="taskStatusTag(row.status)" effect="plain">{{ taskStatusText(row.status) }}</el-tag></template>
          </el-table-column>
          <el-table-column label="处理人" min-width="260">
            <template #default="{ row }">
              <div class="actor-list">
                <span v-for="actor in row.actors" :key="actor.userId">
                  {{ actor.userName || '用户已不可用' }}
                  <small v-if="actor.action">（{{ actorActionText(actor.action) }}）</small>
                </span>
              </div>
            </template>
          </el-table-column>
          <el-table-column prop="createdAt" label="创建时间" width="170">
            <template #default="{ row }">{{ formatDateTime(row.createdAt) }}</template>
          </el-table-column>
        </el-table>
      </section>

      <section class="detail-section">
        <h3>流程轨迹</h3>
        <el-timeline class="workflow-timeline">
          <el-timeline-item v-for="item in timeline" :key="item.sequence" :timestamp="formatDateTime(item.occurredAt)" placement="top">
            <strong>{{ item.description }}</strong>
            <p v-if="item.operatorName || item.comment">{{ item.operatorName || '系统' }}<template v-if="item.comment"> · {{ item.comment }}</template></p>
          </el-timeline-item>
        </el-timeline>
      </section>

      <section v-if="activeTask?.status === 'pending' && activeTask.taskType === 'approval'" class="approval-bar">
        <div>
          <strong>审批意见</strong>
          <el-input v-model="comment" type="textarea" :rows="2" placeholder="可填写审批意见" />
        </div>
        <div class="approval-actions">
          <el-button type="danger" plain :loading="submitting" @click="handleAction('reject')">驳回</el-button>
          <el-button v-if="instance.applicationType === 'dynamic'" type="warning" plain :loading="submitting" @click="returnToStarter">退回修改</el-button>
          <el-button type="primary" :loading="submitting" @click="handleAction('approve')">同意</el-button>
        </div>
      </section>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useUserStore } from '@/stores/user'
import {
  approveWorkflowTaskApi,
  cancelWorkflowInstanceApi,
  getWorkflowInstanceApi,
  getWorkflowRecordContextApi,
  getWorkflowTimelineApi,
  type WorkflowFormRecordContext,
  returnWorkflowTaskToStarterApi,
  type WorkflowInstanceView,
  type WorkflowTimelineItem
} from '@/api/workflow'

type DisplayField = { key: string; label: string; span: 12 | 24 }

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()
const loading = ref(false)
const loadError = ref(false)
const submitting = ref(false)
const cancelling = ref(false)
const instance = ref<WorkflowInstanceView | null>(null)
const timeline = ref<WorkflowTimelineItem[]>([])
const formContext = ref<WorkflowFormRecordContext | null>(null)
const comment = ref('')
const taskId = computed(() => typeof route.query.taskId === 'string' ? route.query.taskId : '')
const instanceId = computed(() => String(route.params.id || ''))
const activeTask = computed(() => instance.value?.tasks.find(task => task.id === taskId.value))
const canCancel = computed(() => instance.value?.status === 'running' && instance.value.starterId === userStore.userInfo?.userId)

const returnedTask = computed(() => instance.value?.tasks.find(task => task.taskType === 'starterRevision' && task.status === 'pending'))
const canContinueReturned = computed(() => Boolean(
  instance.value?.applicationType === 'dynamic' &&
  instance.value.starterId === userStore.userInfo?.userId &&
  returnedTask.value
))
const displayFields = computed<DisplayField[]>(() => {
  const context = formContext.value?.form
  if (!context) return []
  const components = Array.isArray(context.formSchema.components) ? context.formSchema.components : []
  const layout = Array.isArray(context.uiSchema.layout) ? context.uiSchema.layout : []
  return layout.flatMap((item: any) => {
    if (item.type !== 'field') return []
    const component = components.find((candidate: any) => candidate.id === item.componentId)
    if (!component?.fieldKey) return []
    return [{ key: component.fieldKey, label: component.label || component.fieldKey, span: item.span === 12 ? 12 : 24 }]
  })
})

async function loadDetail() {
  if (!instanceId.value) return
  loading.value = true
  loadError.value = false
  try {
    const [detail, events] = await Promise.all([
      getWorkflowInstanceApi(instanceId.value),
      getWorkflowTimelineApi(instanceId.value)
    ])
    instance.value = detail
    timeline.value = events
    formContext.value = detail.applicationType === 'dynamic'
      ? await getWorkflowRecordContextApi(detail.bizId)
      : null
  } catch {
    loadError.value = true
    instance.value = null
    timeline.value = []
    formContext.value = null
  } finally {
    loading.value = false
  }
}

async function handleAction(action: 'approve' | 'reject') {
  if (!activeTask.value || activeTask.value.status !== 'pending' || submitting.value) return
  submitting.value = true
  try {
    await approveWorkflowTaskApi({
      taskId: taskId.value,
      action,
      comment: comment.value.trim() || (action === 'approve' ? '同意' : '驳回')
    })
    ElMessage.success(action === 'approve' ? '审批已通过' : '审批已驳回')
    comment.value = ''
    await router.replace({ path: route.path })
    await loadDetail()
  } finally {
    submitting.value = false
  }
}

async function returnToStarter() {
  if (!activeTask.value || activeTask.value.status !== 'pending' || activeTask.value.taskType !== 'approval' || submitting.value) return
  try {
    await ElMessageBox.confirm('退回后，发起人可以修改原申请并在同一流程中重新提交。', '退回发起人修改', {
      type: 'warning',
      confirmButtonText: '确认退回',
      cancelButtonText: '取消'
    })
    submitting.value = true
    await returnWorkflowTaskToStarterApi(activeTask.value.id, comment.value.trim())
    ElMessage.success('已退回发起人修改')
    comment.value = ''
    await router.replace({ path: route.path })
    await loadDetail()
  } catch (error) {
    if (error === 'cancel' || error === 'close') return
    throw error
  } finally {
    submitting.value = false
  }
}

function continueReturnedForm() {
  if (!instance.value || !canContinueReturned.value) return
  void router.push({ path: `/workflow/start/${instance.value.applicationId}`, query: { recordId: instance.value.bizId } })
}

async function cancelInstance() {
  if (!instance.value || !canCancel.value || cancelling.value) return
  try {
    await ElMessageBox.confirm(`撤销“${instance.value.title}”吗？撤销后当前审批任务会结束。`, '撤销流程', {
      type: 'warning',
      confirmButtonText: '确认撤销',
      cancelButtonText: '取消'
    })
    cancelling.value = true
    await cancelWorkflowInstanceApi(instance.value.id)
    ElMessage.success('流程已撤销')
    await loadDetail()
  } catch (error) {
    if (error === 'cancel' || error === 'close') return
    throw error
  } finally {
    cancelling.value = false
  }
}

function backToWorkflowCenter() {
  const tab = route.query.tab === 'applied' || route.query.tab === 'done' ? route.query.tab : 'todo'
  void router.push({ path: '/workflow/todo', query: { tab } })
}

function taskRowClassName({ row }: { row: WorkflowInstanceView['tasks'][number] }) {
  if (row.id === taskId.value) return 'current-task-row'
  return row.status === 'pending' ? 'pending-task-row' : ''
}

function formatValue(value: unknown): string {
  if (value === null || value === undefined || value === '') return '—'
  if (typeof value === 'boolean') return value ? '是' : '否'
  if (typeof value === 'object') return JSON.stringify(value)
  return String(value)
}

function formatDateTime(value?: string | null) {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString()
}

function statusText(status: string) {
  if (status === 'running') return '审批中'
  if (status === 'approved') return '已完成'
  if (status === 'rejected') return '已驳回'
  if (status === 'cancelled') return '已撤销'
  if (status === 'terminated') return '已终止'
  return status
}

function statusTag(status: string): 'success' | 'warning' | 'danger' | 'info' {
  if (status === 'approved') return 'success'
  if (status === 'running') return 'warning'
  if (status === 'rejected' || status === 'terminated') return 'danger'
  return 'info'
}

function taskStatusText(status: string) {
  if (status === 'pending') return '待处理'
  if (status === 'completed') return '已完成'
  if (status === 'returned') return '已退回'
  if (status === 'cancelled') return '已取消'
  return status
}

function taskStatusTag(status: string): 'success' | 'warning' | 'info' {
  if (status === 'completed') return 'success'
  if (status === 'pending' || status === 'returned') return 'warning'
  return 'info'
}

function actorActionText(action: string) {
  if (action === 'reject') return '驳回'
  if (action === 'returnToStarter') return '退回修改'
  if (action === 'resubmit') return '重新提交'
  return '同意'
}

onMounted(loadDetail)
</script>

<style scoped lang="scss">
.workflow-detail-page { padding: 20px 24px 96px; }
.page-header, .section-heading { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; }
.header-actions { display: flex; gap: 8px; }
.page-header { margin-bottom: 18px; }
.title-line { display: flex; align-items: center; gap: 10px; }
.title-line h2 { margin: 0; font-size: 22px; font-weight: 600; }
.page-header p { margin: 6px 0 0; color: var(--el-text-color-secondary); font-size: 13px; }
.detail-section { padding: 18px 0; border-top: 1px solid var(--el-border-color-light); }
.detail-section h3, .section-heading h3 { margin: 0 0 14px; font-size: 16px; }
.section-heading > span { color: var(--el-text-color-secondary); font-size: 12px; }
.form-readonly-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 24px; max-width: 980px; }
.readonly-field { padding: 10px 0 12px; border-bottom: 1px solid var(--el-border-color-lighter); display: flex; flex-direction: column; gap: 5px; }
.readonly-field.full { grid-column: 1 / -1; }
.readonly-field > span { color: var(--el-text-color-secondary); font-size: 12px; }
.readonly-field > strong { font-size: 14px; font-weight: 500; white-space: pre-wrap; overflow-wrap: anywhere; }
.business-hint { color: var(--el-text-color-secondary); font-size: 13px; }
.actor-list { display: flex; flex-wrap: wrap; gap: 6px 14px; }
.actor-list small { color: var(--el-text-color-secondary); }
:deep(.el-table .current-task-row > td.el-table__cell) { background: var(--el-color-primary-light-9); }
:deep(.el-table .pending-task-row > td.el-table__cell) { background: var(--el-fill-color-light); }
.workflow-timeline { padding-top: 4px; }
.workflow-timeline p { margin: 5px 0 0; color: var(--el-text-color-secondary); font-size: 12px; }
.approval-bar { position: sticky; bottom: 0; z-index: 5; display: grid; grid-template-columns: minmax(300px, 1fr) auto; align-items: end; gap: 16px; padding: 14px 18px; border: 1px solid var(--el-border-color-light); background: var(--el-bg-color); box-shadow: 0 -4px 16px rgb(0 0 0 / 5%); }
.approval-bar strong { display: block; margin-bottom: 7px; font-size: 13px; }
.approval-actions { display: flex; gap: 8px; }
@media (max-width: 900px) { .workflow-detail-page { padding: 16px 16px 110px; } .form-readonly-grid { grid-template-columns: 1fr; } .readonly-field.half { grid-column: 1 / -1; } .approval-bar { grid-template-columns: 1fr; } .approval-actions { justify-content: flex-end; } }
</style>

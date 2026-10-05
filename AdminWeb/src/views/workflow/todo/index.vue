<template>
  <div class="todo-center-container">
    <div class="page-header">
      <div class="header-info">
        <h2 class="page-title">统一待办与审批中心</h2>
        <p class="page-desc">集中处理审批、任务下发和后续确认类工作项；业务事实仍由各领域模块维护</p>
      </div>
      <div class="header-actions">
        <el-tag type="warning">待处理：{{ activeTab === 'todo' ? total : pendingCount }}</el-tag>
        <el-button :icon="Refresh" circle @click="loadData" />
      </div>
    </div>

    <el-card shadow="never" class="search-card">
      <el-tabs v-model="activeTab" @tab-change="handleTabChange">
        <el-tab-pane label="我的待办" name="todo" />
        <el-tab-pane label="我发起的流程" name="applied" />
        <el-tab-pane label="已办与归档" name="done" />
      </el-tabs>

      <el-form :inline="true" :model="queryParam" class="filter-form mt-2">
        <template v-if="activeTab === 'todo'">
          <el-form-item label="待办来源">
            <el-select v-model="workItemFilter.source" placeholder="全部来源" clearable style="width: 140px" @change="loadData">
              <el-option label="流程审批" value="workflow" />
              <el-option label="OA 协同任务" value="oa-task" />
              <el-option label="ERP 采购处理" value="erp-purchase-request-sourcing" />
            </el-select>
          </el-form-item>
          <el-form-item label="处理类型">
            <el-select v-model="workItemFilter.kind" placeholder="全部类型" clearable style="width: 140px" @change="loadData">
              <el-option label="审批" value="approval" />
              <el-option label="任务" value="task" />
              <el-option label="确认" value="confirmation" />
            </el-select>
          </el-form-item>
          <el-form-item label="领取状态">
            <el-select v-model="workItemFilter.claimState" placeholder="全部状态" clearable style="width: 130px" @change="loadData">
              <el-option label="待领取" value="unclaimed" />
              <el-option label="我已领取" value="mine" />
            </el-select>
          </el-form-item>
        </template>
        <template v-else>
          <el-form-item label="业务类型">
            <el-select v-model="queryParam.category" placeholder="全部类型" clearable style="width: 160px" @change="loadData">
              <el-option label="请假审批" value="oa.leave" />
              <el-option label="出差审批" value="oa.trip" />
              <el-option label="报销审批" value="oa.expense" />
              <el-option label="请购审批" value="erp.purchase.request" />
              <el-option label="采购订单审批" value="erp.purchase.order" />
            </el-select>
          </el-form-item>
          <el-form-item label="紧急程度">
            <el-select v-model="queryParam.priority" placeholder="全部级别" clearable style="width: 120px" @change="loadData">
              <el-option label="普通" value="normal" />
              <el-option label="紧急" value="urgent" />
              <el-option label="特急" value="critical" />
            </el-select>
          </el-form-item>
        </template>
        <el-form-item label="关键字">
          <el-input
            v-model="queryParam.keyword"
            placeholder="搜索标题 / 单号 / 项目"
            clearable
            style="width: 240px"
            @keyup.enter="loadData"
          />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" :icon="Search" @click="loadData">查询</el-button>
          <el-button :icon="Refresh" @click="handleReset">重置</el-button>
        </el-form-item>
      </el-form>
    </el-card>

    <el-card shadow="never" class="table-card">
      <el-table v-loading="loading" :data="tableData" border style="width: 100%">
        <el-table-column prop="taskNo" label="单号 / 上下文" width="170" align="center">
          <template #default="{ row }">
            <code class="font-mono text-sm font-semibold">{{ row.taskNo }}</code>
          </template>
        </el-table-column>
        <el-table-column prop="priority" label="优先级" width="95" align="center">
          <template #default="{ row }">
            <el-tag size="small" :type="getPriorityTag(row.priority)" effect="plain">
              {{ getPriorityLabel(row.priority) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="category" label="业务类型" width="150" align="center">
          <template #default="{ row }">
            <el-tag size="small" :type="getCategoryTag(row.category)">
              {{ getCategoryLabel(row.category) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="title" label="待办标题" min-width="260" show-overflow-tooltip>
          <template #default="{ row }">
            <span class="font-medium">{{ row.title }}</span>
          </template>
        </el-table-column>
        <el-table-column label="来源 / 发起人" width="150" show-overflow-tooltip>
          <template #default="{ row }">{{ getOriginLabel(row as UnifiedTaskItem) }}</template>
        </el-table-column>
        <el-table-column prop="currentStep" label="当前动作" width="140" align="center">
          <template #default="{ row }">
            <el-tag size="small" type="info">{{ row.currentStep }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="createdAt" label="创建时间" width="170" align="center" />
        <el-table-column label="操作" width="190" fixed="right" align="center">
          <template #default="{ row }">
            <el-button
              v-if="row.status === 'pending' && canExecutePrimary(row as UnifiedTaskItem)"
              type="primary"
              size="small"
              @click="handlePrimaryAction(row as UnifiedTaskItem)"
            >
              {{ getPrimaryActionLabel(row as UnifiedTaskItem) }}
            </el-button>
            <el-button
              v-if="row.status === 'pending' && (row as UnifiedTaskItem).workItem?.canRelease"
              link
              size="small"
              @click="handleRelease((row as UnifiedTaskItem).workItem!)"
            >释放</el-button>
            <el-button v-if="row.status !== 'pending'" type="info" link size="small" @click="handleOpenDetail(row as UnifiedTaskItem)">
              查看详情
            </el-button>
          </template>
        </el-table-column>
      </el-table>

      <div class="pagination-wrapper">
        <el-pagination
          v-model:current-page="queryParam.pageIndex"
          v-model:page-size="queryParam.pageSize"
          :total="total"
          :page-sizes="[10, 20, 50]"
          layout="total, sizes, prev, pager, next, jumper"
          @size-change="loadData"
          @current-change="loadData"
        />
      </div>
    </el-card>

    <el-dialog
      v-model="dialogVisible"
      :title="`审批办理 - [${activeTask?.taskNo || ''}]`"
      width="560px"
      append-to-body
      destroy-on-close
    >
      <div v-if="activeTask" class="approve-content">
        <el-descriptions :column="1" border size="small">
          <el-descriptions-item label="标题"><strong>{{ activeTask.title }}</strong></el-descriptions-item>
          <el-descriptions-item label="业务类型">{{ getCategoryLabel(activeTask.category) }}</el-descriptions-item>
          <el-descriptions-item label="来源">{{ getOriginLabel(activeTask) }} · {{ activeTask.createdAt }}</el-descriptions-item>
          <el-descriptions-item label="摘要">{{ activeTask.remark || '无附注' }}</el-descriptions-item>
        </el-descriptions>

        <div v-if="activeTask.status === 'pending'" class="mt-4">
          <el-form label-position="top">
            <el-form-item label="审批意见">
              <el-input v-model="approveComment" type="textarea" :rows="3" placeholder="请输入审批意见" />
            </el-form-item>
          </el-form>
        </div>
      </div>

      <template #footer>
        <el-button @click="dialogVisible = false">关闭</el-button>
        <template v-if="activeTask && activeTask.status === 'pending'">
          <el-button type="danger" plain :loading="submitting" @click="handleExecuteApprove('reject')">驳回</el-button>
          <el-button type="success" :loading="submitting" @click="handleExecuteApprove('approve')">同意</el-button>
        </template>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { Refresh, Search } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  approveWorkflowTaskApi,
  getWorkflowTasksApi,
  type WorkflowQueryRequest,
  type WorkflowTaskItem
} from '@/api/workflow'
import {
  claimWorkItemApi,
  completeOaWorkItemApi,
  getPendingWorkItemsApi,
  releaseWorkItemApi,
  WORK_ITEM_ACTION_CODES,
  type WorkItemAction,
  type WorkItemItem
} from '@/api/work-items'
interface UnifiedTaskItem extends WorkflowTaskItem {
  source?: string
  kind?: string
  contextId?: string
  contextName?: string
  revision?: number
  dueAt?: string
  isOverdue?: boolean
  workItem?: WorkItemItem
}

const loading = ref(false)
const router = useRouter()
const submitting = ref(false)
const tableData = ref<UnifiedTaskItem[]>([])
const total = ref(0)
const activeTab = ref<'todo' | 'applied' | 'done'>('todo')
const dialogVisible = ref(false)
const activeTask = ref<UnifiedTaskItem | null>(null)
const approveComment = ref('')

const queryParam = reactive<WorkflowQueryRequest>({
  pageIndex: 1,
  pageSize: 20,
  tab: 'todo',
  category: undefined,
  priority: undefined,
  keyword: ''
})
const workItemFilter = reactive<{ source: string; kind: string; claimState: '' | 'unclaimed' | 'mine' }>({
  source: '',
  kind: '',
  claimState: ''
})
const pendingCount = computed(() => tableData.value.filter(item => item.status === 'pending').length)

function getPriorityTag(priority: string): 'primary' | 'success' | 'warning' | 'info' | 'danger' {
  if (priority === 'critical') return 'danger'
  if (priority === 'urgent') return 'warning'
  if (priority === 'high') return 'primary'
  if (priority === 'low') return 'info'
  return 'info'
}

function getPriorityLabel(priority: string): string {
  if (priority === 'critical') return '特急'
  if (priority === 'urgent') return '紧急'
  if (priority === 'high') return '高'
  if (priority === 'low') return '低'
  return '普通'
}

function getCategoryTag(category: string): 'primary' | 'success' | 'warning' | 'info' | 'danger' {
  if (category.startsWith('erp.')) return 'warning'
  if (category.startsWith('oa.')) return 'primary'
  return 'info'
}

function getCategoryLabel(category: string): string {
  const labels: Record<string, string> = {
    'oa.project.task': 'OA 协同任务',
    'oa.leave': '请假审批',
    'oa.trip': '出差审批',
    'oa.expense': '报销审批',
    'erp.purchase.request': '采购请购',
    'erp.purchase.order': '采购订单审批',
    purchase: '采购申领',
    reimburse: '费用报销',
    transfer: '资产调拨',
    permission: '权限开通'
  }
  return labels[category] || category
}

function getOriginLabel(row: UnifiedTaskItem): string {
  if (row.source === 'oa-task') return row.contextName || 'OA 项目协同'
  if (row.source === 'workflow') return '流程审批'
  if (row.source === 'erp-purchase-request-sourcing') return 'ERP 采购'
  return row.initiatorName || '—'
}

function getPrimaryAction(row: UnifiedTaskItem): WorkItemAction | undefined {
  if (!row.workItem) return undefined
  return row.workItem.actions.find(action => action.enabled && action.isPrimary && isSupportedAction(action.code))
    || row.workItem.actions.find(action => action.enabled && action.code !== WORK_ITEM_ACTION_CODES.release && isSupportedAction(action.code))
}

function getPrimaryActionLabel(row: UnifiedTaskItem): string {
  return getPrimaryAction(row)?.label || '查看业务'
}

function canExecutePrimary(row: UnifiedTaskItem): boolean {
  return !row.workItem || Boolean(getPrimaryAction(row))
}
function newGuid(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, ch => {
    const rand = Math.random() * 16 | 0
    const value = ch === 'x' ? rand : (rand & 0x3 | 0x8)
    return value.toString(16)
  })
}

function mapWorkItem(item: WorkItemItem): UnifiedTaskItem {
  return {
    id: item.id,
    taskNo: item.contextName || item.bizId,
    title: item.title,
    category: item.bizType,
    priority: item.priority === 'low' || item.priority === 'high' || item.priority === 'urgent' || item.priority === 'critical'
      ? item.priority
      : 'normal',
    initiatorName: item.businessSystemCode.toUpperCase(),
    currentStep: item.canClaim ? '待领取' : item.claimedByMe ? `${item.actionLabel} · 已领取` : item.actionLabel,
    status: 'pending',
    createdAt: item.createdAt,
    remark: item.summary || undefined,
    source: item.source,
    kind: item.kind,
    contextId: item.contextId || undefined,
    contextName: item.contextName || undefined,
    revision: item.revision == null ? undefined : item.revision,
    dueAt: item.dueAt || undefined,
    isOverdue: item.isOverdue,
    workItem: item
  }
}

async function loadData() {
  loading.value = true
  try {
    queryParam.tab = activeTab.value
    if (activeTab.value === 'todo') {
      const result = await getPendingWorkItemsApi({
        pageIndex: queryParam.pageIndex,
        pageSize: queryParam.pageSize,
        source: workItemFilter.source || undefined,
        kind: workItemFilter.kind || undefined,
        claimState: workItemFilter.claimState || undefined,
        keyword: queryParam.keyword || undefined
      })
      tableData.value = result.items.map(mapWorkItem)
      total.value = result.totalCount
    } else {
      const result = await getWorkflowTasksApi(queryParam)
      tableData.value = result.items
      total.value = result.totalCount
    }
  } catch (error) {
    console.error(error)
  } finally {
    loading.value = false
  }
}

function handleTabChange() {
  queryParam.pageIndex = 1
  loadData()
}

function handleReset() {
  queryParam.category = undefined
  queryParam.priority = undefined
  queryParam.keyword = ''
  workItemFilter.source = ''
  workItemFilter.kind = ''
  workItemFilter.claimState = ''
  queryParam.pageIndex = 1
  loadData()
}

function handlePrimaryAction(row: UnifiedTaskItem) {
  const action = getPrimaryAction(row)
  if (!action) {
    handleOpenDetail(row)
    return
  }
  void executeWorkItemAction(row, action)
}

async function handleClaim(item: WorkItemItem) {
  try {
    await claimWorkItemApi(item.id)
    ElMessage.success('待办已领取')
    await loadData()
  } catch (error) {
    console.error(error)
  }
}

async function handleRelease(item: WorkItemItem) {
  try {
    await ElMessageBox.confirm(`确认释放“${item.title}”？释放后将回到公共待办池。`, '释放待办', {
      type: 'warning',
      confirmButtonText: '确认释放',
      cancelButtonText: '取消'
    })
    await releaseWorkItemApi(item.id)
    ElMessage.success('待办已释放')
    await loadData()
  } catch (error) {
    if (error === 'cancel' || error === 'close') return
    console.error(error)
  }
}

async function handleCompleteTask(item: WorkItemItem) {
  try {
    await ElMessageBox.confirm(`确认完成任务“${item.title}”？`, '完成任务', {
      type: 'warning',
      confirmButtonText: '确认完成',
      cancelButtonText: '取消'
    })
    await completeOaWorkItemApi(item, newGuid())
    ElMessage.success('任务已完成')
    loadData()
  } catch (error) {
    if (error === 'cancel' || error === 'close') return
    console.error(error)
  }
}

function handleOpenApprove(row: UnifiedTaskItem) {
  activeTask.value = row
  approveComment.value = ''
  dialogVisible.value = true
}

function handleOpenDetail(row: UnifiedTaskItem) {
  activeTask.value = row
  dialogVisible.value = true
}

async function handleExecuteApprove(action: 'approve' | 'reject') {
  if (!activeTask.value) return
  submitting.value = true
  try {
    await approveWorkflowTaskApi({
      taskId: activeTask.value.workItem?.sourceItemId || activeTask.value.id,
      action,
      comment: approveComment.value || (action === 'approve' ? '同意' : '退回修改')
    })
    ElMessage.success(action === 'approve' ? '审批已通过' : '审批已驳回')
    dialogVisible.value = false
    loadData()
  } catch (error) {
    console.error(error)
  } finally {
    submitting.value = false
  }
}

type WorkItemActionHandler = (row: UnifiedTaskItem, action: WorkItemAction) => void | Promise<void>

const workItemActionHandlers: Record<string, WorkItemActionHandler> = {
  [WORK_ITEM_ACTION_CODES.claim]: row => row.workItem && handleClaim(row.workItem),
  [WORK_ITEM_ACTION_CODES.release]: row => row.workItem && handleRelease(row.workItem),
  [WORK_ITEM_ACTION_CODES.workflowTaskOpen]: row => handleOpenApprove(row),
  [WORK_ITEM_ACTION_CODES.workflowApprove]: () => handleExecuteApprove('approve'),
  [WORK_ITEM_ACTION_CODES.workflowReject]: () => handleExecuteApprove('reject'),
  [WORK_ITEM_ACTION_CODES.oaTaskComplete]: row => row.workItem && handleCompleteTask(row.workItem),
  [WORK_ITEM_ACTION_CODES.erpPurchaseRequestOpen]: async row => {
    await router.push({
      path: '/erp/purchase/request',
      query: { keyword: row.workItem?.contextCode, status: 'APPROVED' }
    })
  }
}

function isSupportedAction(code: string): boolean {
  return Boolean(workItemActionHandlers[code])
}

async function executeWorkItemAction(row: UnifiedTaskItem, action: WorkItemAction) {
  const handler = workItemActionHandlers[action.code]
  if (!handler) {
    ElMessage.warning('当前客户端暂不支持这个待办动作')
    return
  }
  await handler(row, action)
}

onMounted(loadData)
</script>

<style scoped>
.todo-center-container {
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.pagination-wrapper {
  margin-top: 16px;
  display: flex;
  justify-content: flex-end;
}
</style>

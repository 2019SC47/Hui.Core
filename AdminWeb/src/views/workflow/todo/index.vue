<template>
  <div class="todo-center-container">
    <!-- 顶部 Tab 切换与筛选 -->
    <div class="filter-card">
      <el-tabs v-model="activeTab" @tab-change="handleTabChange">
        <el-tab-pane label="待我审批 (Todo)" name="todo" />
        <el-tab-pane label="我发起的流程" name="applied" />
        <el-tab-pane label="已办与归档 (Done)" name="done" />
      </el-tabs>

      <el-form :inline="true" :model="queryParam" class="filter-form mt-2">
        <el-form-item label="业务类型">
          <el-select v-model="queryParam.category" placeholder="全部类型" clearable style="width: 140px" @change="loadData">
            <el-option label="采购物资申领" value="purchase" />
            <el-option label="差旅费用报销" value="reimburse" />
            <el-option label="装备资产调拨" value="transfer" />
            <el-option label="权限访问开通" value="permission" />
          </el-select>
        </el-form-item>
        <el-form-item label="紧急程度">
          <el-select v-model="queryParam.priority" placeholder="全部级别" clearable style="width: 120px" @change="loadData">
            <el-option label="普通 (Normal)" value="normal" />
            <el-option label="紧急 (Urgent)" value="urgent" />
            <el-option label="特急 (Critical)" value="critical" />
          </el-select>
        </el-form-item>
        <el-form-item label="关键字">
          <el-input
            v-model="queryParam.keyword"
            placeholder="搜索工单标题 / 单号 / 发起人"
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
    </div>

    <!-- 表格卡片 -->
    <div class="table-card">
      <div class="table-toolbar">
        <div class="toolbar-title">
          <span class="main-title">工作流待办与审批中心 (ESMS Todo)</span>
          <span class="sub-title">企业敏捷跨部门业务流程流转台账，提供一站式待办审查、核决与审计追踪</span>
        </div>
        <div class="toolbar-actions">
          <el-tag type="warning" size="large">待处理工单：{{ pendingCount }}</el-tag>
          <el-button :icon="Refresh" circle @click="loadData" />
        </div>
      </div>

      <el-table
        v-loading="loading"
        :data="tableData"
        border
        style="width: 100%"
      >
        <el-table-column prop="taskNo" label="工单单号" width="160" align="center">
          <template #default="{ row }">
            <code class="font-mono text-sm font-semibold">{{ row.taskNo }}</code>
          </template>
        </el-table-column>
        <el-table-column prop="priority" label="优先级" width="95" align="center">
          <template #default="{ row }">
            <el-tag size="small" :type="getPriorityTag(row.priority)" effect="dark">
              {{ getPriorityLabel(row.priority) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="category" label="业务类型" width="130" align="center">
          <template #default="{ row }">
            <el-tag size="small" :type="getCategoryTag(row.category)">
              {{ getCategoryLabel(row.category) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="title" label="流程标题" min-width="260" show-overflow-tooltip>
          <template #default="{ row }">
            <span class="font-medium text-gray-900 cursor-pointer hover:text-blue-600" @click="handleOpenApprove(row as any)">
              {{ row.title }}
            </span>
          </template>
        </el-table-column>
        <el-table-column prop="initiatorName" label="发起人" width="140" show-overflow-tooltip />
        <el-table-column prop="currentStep" label="当前环节" width="140" align="center">
          <template #default="{ row }">
            <el-tag size="small" type="info">{{ row.currentStep }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="createdAt" label="发起时间" width="160" align="center" />
        <el-table-column label="操作" width="140" fixed="right" align="center">
          <template #default="{ row }">
            <el-button
              v-if="row.status === 'pending'"
              type="primary"
              size="small"
              @click="handleOpenApprove(row as any)"
            >
              办理审批
            </el-button>
            <el-button
              v-else
              type="info"
              link
              size="small"
              @click="handleOpenDetail(row as any)"
            >
              查看详情
            </el-button>
          </template>
        </el-table-column>
      </el-table>

      <!-- 分页栏 -->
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
    </div>

    <!-- 审批/核决弹窗 -->
    <el-dialog
      v-model="dialogVisible"
      :title="`工作流审批 - [${activeTask?.taskNo || ''}]`"
      width="560px"
      append-to-body
      destroy-on-close
    >
      <div v-if="activeTask" class="approve-content">
        <el-descriptions :column="1" border size="small">
          <el-descriptions-item label="流程标题">
            <strong>{{ activeTask.title }}</strong>
          </el-descriptions-item>
          <el-descriptions-item label="业务类型">
            {{ getCategoryLabel(activeTask.category) }} ({{ getPriorityLabel(activeTask.priority) }})
          </el-descriptions-item>
          <el-descriptions-item label="发起人">
            {{ activeTask.initiatorName }} · {{ activeTask.createdAt }}
          </el-descriptions-item>
          <el-descriptions-item label="申请事由">
            {{ activeTask.remark || '无附注' }}
          </el-descriptions-item>
        </el-descriptions>

        <div v-if="activeTask.status === 'pending'" class="mt-4">
          <el-form label-position="top">
            <el-form-item label="审批批注意见 (审核结论备忘)">
              <el-input
                v-model="approveComment"
                type="textarea"
                :rows="3"
                placeholder="请输入审批核准或驳回说明（如：符合材料规约，同意执行采购）"
              />
            </el-form-item>
          </el-form>
        </div>
      </div>

      <template #footer>
        <el-button @click="dialogVisible = false">关闭</el-button>
        <template v-if="activeTask && activeTask.status === 'pending'">
          <el-button type="danger" plain :loading="submitting" @click="handleExecuteApprove('reject')">
            驳回
          </el-button>
          <el-button type="success" :loading="submitting" @click="handleExecuteApprove('approve')">
            核准通过
          </el-button>
        </template>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue'
import { Search, Refresh } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import {
  getWorkflowTasksApi,
  approveWorkflowTaskApi,
  type WorkflowTaskItem,
  type WorkflowQueryRequest
} from '@/api/workflow'

const loading = ref(false)
const submitting = ref(false)
const tableData = ref<WorkflowTaskItem[]>([])
const total = ref(0)
const activeTab = ref<'todo' | 'applied' | 'done'>('todo')

const queryParam = reactive<WorkflowQueryRequest>({
  pageIndex: 1,
  pageSize: 20,
  tab: 'todo',
  category: undefined,
  priority: undefined,
  keyword: ''
})

const dialogVisible = ref(false)
const activeTask = ref<WorkflowTaskItem | null>(null)
const approveComment = ref('')

const pendingCount = computed(() => {
  return tableData.value.filter(t => t.status === 'pending').length
})

function getPriorityTag(pri: string): 'primary' | 'success' | 'warning' | 'info' | 'danger' {
  switch (pri) {
    case 'critical':
      return 'danger'
    case 'urgent':
      return 'warning'
    default:
      return 'info'
  }
}

function getPriorityLabel(pri: string): string {
  switch (pri) {
    case 'critical':
      return '特急'
    case 'urgent':
      return '紧急'
    default:
      return '普通'
  }
}

function getCategoryTag(cat: string): 'primary' | 'success' | 'warning' | 'info' | 'danger' {
  switch (cat) {
    case 'purchase':
      return 'primary'
    case 'reimburse':
      return 'success'
    case 'transfer':
      return 'warning'
    case 'permission':
      return 'info'
    default:
      return 'primary'
  }
}

function getCategoryLabel(cat: string): string {
  switch (cat) {
    case 'purchase':
      return '采购申领'
    case 'reimburse':
      return '费用报销'
    case 'transfer':
      return '资产调拨'
    case 'permission':
      return '权限开通'
    default:
      return cat
  }
}

async function loadData() {
  loading.value = true
  try {
    queryParam.tab = activeTab.value
    const res = await getWorkflowTasksApi(queryParam)
    tableData.value = res.items
    total.value = res.totalCount
  } catch (err) {
    console.error(err)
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
  queryParam.pageIndex = 1
  loadData()
}

function handleOpenApprove(row: WorkflowTaskItem) {
  activeTask.value = row
  approveComment.value = ''
  dialogVisible.value = true
}

function handleOpenDetail(row: WorkflowTaskItem) {
  activeTask.value = row
  dialogVisible.value = true
}

async function handleExecuteApprove(action: 'approve' | 'reject') {
  if (!activeTask.value) return
  submitting.value = true
  try {
    await approveWorkflowTaskApi({
      taskId: activeTask.value.id,
      action,
      comment: approveComment.value || (action === 'approve' ? '同意' : '退回修改')
    })
    ElMessage.success(action === 'approve' ? '工单已审核通过' : '工单已驳回处理')
    dialogVisible.value = false
    loadData()
  } catch (err) {
    console.error(err)
  } finally {
    submitting.value = false
  }
}

onMounted(() => {
  loadData()
})
</script>

<style scoped>
.todo-center-container {
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.filter-card,
.table-card {
  background: var(--el-bg-color);
  border: 1px solid var(--el-border-color-light);
  border-radius: 6px;
  padding: 16px;
}

.table-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.toolbar-title {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.main-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--el-text-color-primary);
}

.sub-title {
  font-size: 13px;
  color: var(--el-text-color-secondary);
}

.toolbar-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.pagination-wrapper {
  margin-top: 16px;
  display: flex;
  justify-content: flex-end;
}
</style>

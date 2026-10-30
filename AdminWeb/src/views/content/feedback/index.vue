<template>
  <div class="feedback-manage">
    <div class="page-header">
      <div class="header-info">
        <h2 class="page-title">用户反馈</h2>
        <p class="page-desc">受理互联网产品反馈。公开回复会通知提交人；内部备注只留在本页，不进入用户端。</p>
      </div>
      <div class="header-actions">
        <GridColumnSetting grid-key="content-feedback" :columns="columns" @change="columns = $event" />
        <el-button :icon="Refresh" circle @click="loadData" />
      </div>
    </div>

    <el-card shadow="never" class="search-card">
      <el-form :inline="true" :model="query" class="filter-form">
        <el-form-item label="产品">
          <el-select v-model="query.productCode" clearable placeholder="全部" style="width: 140px" @change="search">
            <el-option v-for="item in productOptions" :key="item.value" :label="item.label" :value="item.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="类型">
          <el-select v-model="query.type" clearable placeholder="全部" style="width: 120px" @change="search">
            <el-option v-for="item in typeOptions" :key="item.value" :label="item.label" :value="item.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="状态">
          <el-select v-model="query.status" clearable placeholder="全部" style="width: 130px" @change="search">
            <el-option v-for="item in statusOptions" :key="item" :label="feedbackStatusLabel(item)" :value="item" />
          </el-select>
        </el-form-item>
        <el-form-item label="关键词">
          <el-input v-model="query.keyword" clearable placeholder="标题" style="width: 180px" @keyup.enter="search" />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" :icon="Search" @click="search">查询</el-button>
          <el-button :icon="Refresh" @click="resetQuery">重置</el-button>
        </el-form-item>
      </el-form>
    </el-card>

    <el-card shadow="never" class="table-card">
      <el-table v-loading="loading" :data="items" border>
        <el-table-column v-if="isColVisible('createdAt')" label="提交时间" width="170">
          <template #default="{ row }">{{ formatTime(row.createdAt) }}</template>
        </el-table-column>
        <el-table-column v-if="isColVisible('productCode')" label="产品" width="120">
          <template #default="{ row }">{{ feedbackProductLabel(row.productCode) }}</template>
        </el-table-column>
        <el-table-column v-if="isColVisible('type')" label="类型" width="90">
          <template #default="{ row }">{{ feedbackTypeLabel(row.type) }}</template>
        </el-table-column>
        <el-table-column v-if="isColVisible('title')" label="标题" min-width="220">
          <template #default="{ row }">
            <LongTextTooltip :text="row.title" />
          </template>
        </el-table-column>
        <el-table-column v-if="isColVisible('submitterName')" label="提交人" width="140" show-overflow-tooltip>
          <template #default="{ row }">{{ personName(row.submitterName, row.submitterUsername) }}</template>
        </el-table-column>
        <el-table-column v-if="isColVisible('assigneeName')" label="处理人" width="140" show-overflow-tooltip>
          <template #default="{ row }">{{ row.assigneeName || '—' }}</template>
        </el-table-column>
        <el-table-column v-if="isColVisible('status')" label="状态" width="100" align="center">
          <template #default="{ row }">
            <el-tag size="small" :type="statusTag(row.status)">{{ feedbackStatusLabel(row.status) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column v-if="isColVisible('isPublic')" label="建议榜" width="110" align="center">
          <template #default="{ row }">
            <el-tag v-if="row.isPublic" size="small" type="success" effect="plain">
              公开 ({{ row.voteCount ?? 0 }})
            </el-tag>
            <span v-else style="color: var(--el-text-color-secondary); font-size: 12px;">私有</span>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="220" fixed="right" align="center">
          <template #default="{ row }">
            <el-button link type="primary" size="small" @click="openDetail(row.id)">详情</el-button>
            <el-button v-permission="'feedback.manage'" link type="primary" size="small" @click="openAssign(row as FeedbackListItem)">分配</el-button>
            <el-button v-permission="'feedback.manage'" link type="primary" size="small" @click="openProcess(row.id)">处理</el-button>
            <el-button
              v-if="row.isPublic"
              v-permission="'feedback.manage'"
              link
              type="warning"
              size="small"
              :loading="unpublishingId === row.id"
              @click="handleUnpublish(row as FeedbackListItem)"
            >撤销公开</el-button>
          </template>
        </el-table-column>
        <template #empty>
          <ErrorState v-if="loadError" @retry="loadData" />
          <EmptyState v-else description="暂无用户反馈" />
        </template>
      </el-table>
      <div class="pagination-wrapper">
        <PaginationBar
          :page-index="query.pageIndex ?? 1"
          :page-size="query.pageSize ?? 20"
          :total="total"
          @change="handlePageChange"
          @refresh="loadData"
        />
      </div>
    </el-card>

    <el-drawer v-model="detailVisible" title="反馈详情" size="640px">
      <div v-loading="detailLoading">
        <template v-if="detail">
          <el-descriptions :column="1" border>
            <el-descriptions-item label="标题">{{ detail.title }}</el-descriptions-item>
            <el-descriptions-item label="产品">{{ feedbackProductLabel(detail.productCode) }}</el-descriptions-item>
            <el-descriptions-item label="类型">{{ feedbackTypeLabel(detail.type) }}</el-descriptions-item>
            <el-descriptions-item label="状态">
              <el-tag size="small" :type="statusTag(detail.status)">{{ feedbackStatusLabel(detail.status) }}</el-tag>
            </el-descriptions-item>
            <el-descriptions-item label="建议榜公开">
              <template v-if="detail.isPublic">
                <el-tag size="small" type="success">已公开 · {{ detail.voteCount ?? 0 }} 票</el-tag>
                <el-button
                  v-permission="'feedback.manage'"
                  type="warning"
                  size="small"
                  style="margin-left: 12px;"
                  :loading="unpublishingId === detail.id"
                  @click="handleUnpublish(detail)"
                >
                  撤销公开
                </el-button>
              </template>
              <span v-else style="color: var(--el-text-color-secondary);">未公开（私有反馈）</span>
            </el-descriptions-item>
            <el-descriptions-item label="提交人">{{ personName(detail.submitterName, detail.submitterUsername) }}</el-descriptions-item>
            <el-descriptions-item label="处理人">{{ detail.assigneeName || '—' }}</el-descriptions-item>
            <el-descriptions-item label="提交时间">{{ formatTime(detail.createdAt) }}</el-descriptions-item>
            <el-descriptions-item label="内容">
              <div class="pre-text">{{ detail.description }}</div>
            </el-descriptions-item>
            <el-descriptions-item label="附件">
              <span v-if="!detail.attachments.length">无</span>
              <div v-for="file in detail.attachments" :key="file.id" class="file-line">
                <span class="file-name">{{ file.fileName || file.fileId }}</span>
                <span class="file-size">{{ formatFileSize(file.fileSize) }}</span>
                <el-button
                  link
                  type="primary"
                  size="small"
                  :loading="downloadingFileId === file.id"
                  @click="downloadAttachment(file)"
                >下载</el-button>
              </div>
            </el-descriptions-item>
          </el-descriptions>

          <h3 class="section-title">处理轨迹</h3>
          <el-empty v-if="!detail.events.length" description="还没有处理记录" :image-size="64" />
          <el-timeline v-else>
            <el-timeline-item v-for="event in detail.events" :key="event.id" :timestamp="formatTime(event.createdAt)">
              <div class="event-title">
                {{ personName(event.actorName, event.actorUsername) }}
                <span>{{ feedbackStatusLabel(event.fromStatus || '') }} → {{ feedbackStatusLabel(event.toStatus) }}</span>
              </div>
              <div v-if="event.publicMessage" class="pre-text">{{ event.publicMessage }}</div>
              <div v-if="event.internalNote" class="internal-note">内部备注：{{ event.internalNote }}</div>
            </el-timeline-item>
          </el-timeline>
        </template>
      </div>
    </el-drawer>

    <el-dialog v-model="assignVisible" title="分配处理人" width="480px">
      <el-form label-width="80px">
        <el-form-item label="处理人">
          <el-select
            v-model="assigneeUserId"
            filterable
            remote
            clearable
            placeholder="搜索姓名或账号"
            :remote-method="searchUsers"
            :loading="userSearching"
            style="width: 100%"
          >
            <el-option
              v-for="user in userOptions"
              :key="user.id"
              :label="personName(user.name, user.loginName)"
              :value="user.id"
            />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="assignVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="submitAssign">确定</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="processVisible" title="处理反馈" width="560px" @closed="processFormRef?.clearValidate()">
      <el-form ref="processFormRef" :model="processForm" :rules="processRules" label-width="96px">
        <el-form-item label="目标状态" prop="toStatus">
          <el-select v-model="processForm.toStatus" style="width: 100%" @change="processFormRef?.validateField('publicMessage')">
            <el-option
              v-for="status in processStatusOptions"
              :key="status"
              :label="status === detail?.status ? `${feedbackStatusLabel(status)}（只补充回复）` : feedbackStatusLabel(status)"
              :value="status"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="公开回复" prop="publicMessage">
          <el-input v-model="processForm.publicMessage" type="textarea" :rows="4" maxlength="2000" show-word-limit placeholder="提交人可见。驳回时必填。" />
        </el-form-item>
        <el-form-item label="内部备注">
          <el-input v-model="processForm.internalNote" type="textarea" :rows="3" maxlength="2000" show-word-limit placeholder="仅管理员可见" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="processVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="submitProcess">提交</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { Refresh, Search } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import LongTextTooltip from '@/components/common/LongTextTooltip.vue'
import PaginationBar from '@/components/common/PaginationBar.vue'
import type { GridColumnItem } from '@/components/common/GridColumnSetting.vue'
import { getUsersApi, type UserListItem } from '@/api/system'
import { formatFileSize } from '@/utils/format'
import {
  assignFeedbackApi,
  downloadFeedbackAttachmentApi,
  getFeedbackDetailApi,
  getFeedbacksApi,
  processFeedbackApi,
  unpublishFeedbackApi,
  type FeedbackAttachment,
  type FeedbackDetail,
  type FeedbackListItem,
  type FeedbackQuery
} from '@/api/feedback'
import {
  feedbackProductLabel,
  feedbackRejectNeedsPublicMessage,
  feedbackStatusLabel,
  feedbackStatusOptions,
  feedbackStatuses,
  feedbackTypeLabel
} from './transitions'

const productOptions = [
  { value: 'web', label: '互联网 Web' },
  { value: 'adminweb', label: '管理端' },
  { value: 'app', label: '移动应用' },
  { value: 'game', label: '游戏' },
  { value: 'core_api', label: '平台接口' },
  { value: 'desktop', label: '桌面端' }
]
const typeOptions = [
  { value: 'bug', label: '缺陷' },
  { value: 'feature', label: '建议' },
  { value: 'experience', label: '体验' }
]
const statusOptions = feedbackStatuses

const query = reactive<FeedbackQuery>({ pageIndex: 1, pageSize: 20 })
const items = ref<FeedbackListItem[]>([])
const total = ref(0)
const loading = ref(false)
const loadError = ref(false)
const columns = ref<GridColumnItem[]>([
  { prop: 'createdAt', label: '提交时间', visible: true },
  { prop: 'productCode', label: '产品', visible: true },
  { prop: 'type', label: '类型', visible: true },
  { prop: 'title', label: '标题', visible: true },
  { prop: 'submitterName', label: '提交人', visible: true },
  { prop: 'assigneeName', label: '处理人', visible: true },
  { prop: 'status', label: '状态', visible: true },
  { prop: 'isPublic', label: '建议榜', visible: true }
])

const unpublishingId = ref('')
const detailVisible = ref(false)
const detailLoading = ref(false)
const detail = ref<FeedbackDetail | null>(null)
const downloadingFileId = ref('')
const assignVisible = ref(false)
const assigneeUserId = ref('')
const assigningId = ref('')
const userOptions = ref<UserListItem[]>([])
const userSearching = ref(false)
const processVisible = ref(false)
const processFormRef = ref<FormInstance>()
const submitting = ref(false)
const processForm = reactive({ toStatus: '', publicMessage: '', internalNote: '' })

const processStatusOptions = computed(() => feedbackStatusOptions(detail.value?.status || ''))
const processRules: FormRules = {
  toStatus: [{ required: true, message: '请选择目标状态', trigger: 'change' }],
  publicMessage: [{
    validator: (_rule, value: string, callback) => {
      if (feedbackRejectNeedsPublicMessage(processForm.toStatus) && !value?.trim()) {
        callback(new Error('驳回时必须填写公开原因'))
        return
      }
      callback()
    },
    trigger: 'blur'
  }]
}

function isColVisible(prop: string) {
  return columns.value.find(item => item.prop === prop)?.visible !== false
}

function personName(name?: string | null, account?: string | null) {
  const trimmed = name?.trim()
  return trimmed || account?.trim() || '—'
}

function formatTime(value?: string | null) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  const pad = (part: number) => String(part).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function statusTag(status: string): 'primary' | 'success' | 'warning' | 'info' | 'danger' {
  if (status === 'pending') return 'warning'
  if (status === 'resolved') return 'success'
  if (status === 'rejected') return 'danger'
  if (status === 'closed') return 'info'
  return 'primary'
}

function handlePageChange(page: { pageIndex: number; pageSize: number }) {
  query.pageIndex = page.pageIndex
  query.pageSize = page.pageSize
  loadData()
}

async function loadData() {
  loading.value = true
  loadError.value = false
  try {
    const result = await getFeedbacksApi({
      ...query,
      keyword: query.keyword?.trim() || undefined,
      productCode: query.productCode || undefined,
      type: query.type || undefined,
      status: query.status || undefined
    })
    items.value = result.items
    total.value = result.totalCount
  } catch {
    loadError.value = true
    items.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

function search() {
  query.pageIndex = 1
  loadData()
}

function resetQuery() {
  query.productCode = undefined
  query.type = undefined
  query.status = undefined
  query.keyword = undefined
  search()
}

async function openDetail(id: string) {
  detailVisible.value = true
  detailLoading.value = true
  try {
    detail.value = await getFeedbackDetailApi(id)
  } catch {
    detail.value = null
  } finally {
    detailLoading.value = false
  }
}

async function downloadAttachment(file: FeedbackAttachment) {
  if (!detail.value) return
  downloadingFileId.value = file.id
  try {
    const blob = await downloadFeedbackAttachmentApi(detail.value.id, file.fileId)
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = file.fileName || file.fileId
    link.click()
    URL.revokeObjectURL(url)
  } catch {
    // 请求层已给出失败原因
  } finally {
    downloadingFileId.value = ''
  }
}

async function searchUsers(keyword: string) {
  if (!keyword.trim()) return
  userSearching.value = true
  try {
    const result = await getUsersApi({ pageIndex: 1, pageSize: 20, keyword: keyword.trim() })
    userOptions.value = result.items
  } finally {
    userSearching.value = false
  }
}

function openAssign(row: FeedbackListItem) {
  assigningId.value = row.id
  assigneeUserId.value = row.assigneeUserId || ''
  assignVisible.value = true
}

async function submitAssign() {
  if (!assigneeUserId.value) {
    ElMessage.warning('请选择处理人')
    return
  }
  submitting.value = true
  try {
    await assignFeedbackApi(assigningId.value, { assigneeUserId: assigneeUserId.value })
    ElMessage.success('已分配')
    assignVisible.value = false
    await loadData()
    if (detail.value?.id === assigningId.value) await openDetail(assigningId.value)
  } finally {
    submitting.value = false
  }
}

async function openProcess(id: string) {
  detailVisible.value = true
  await openDetail(id)
  if (!detail.value) return
  processForm.toStatus = detail.value.status
  processForm.publicMessage = ''
  processForm.internalNote = ''
  processVisible.value = true
}

async function submitProcess() {
  if (!detail.value) return
  const valid = await processFormRef.value?.validate().catch(() => false)
  if (!valid) return
  submitting.value = true
  try {
    await processFeedbackApi(detail.value.id, {
      toStatus: processForm.toStatus,
      publicMessage: processForm.publicMessage.trim() || null,
      internalNote: processForm.internalNote.trim() || null,
      expectedRevision: detail.value.revision
    })
    ElMessage.success('已提交')
    processVisible.value = false
    await loadData()
    await openDetail(detail.value.id)
  } finally {
    submitting.value = false
  }
}

async function handleUnpublish(row: FeedbackListItem | FeedbackDetail) {
  try {
    await ElMessageBox.confirm(
      `确认将「${row.title}」从公开建议榜撤回吗？撤回后社区用户将无法在建议榜中查看或继续投票。`,
      '撤销公开确认',
      { confirmButtonText: '确定撤销', cancelButtonText: '取消', type: 'warning' }
    )
  } catch {
    return
  }

  unpublishingId.value = row.id
  try {
    await unpublishFeedbackApi(row.id)
    ElMessage.success('已从公开建议榜撤回')
    await loadData()
    if (detail.value?.id === row.id) {
      detail.value = await getFeedbackDetailApi(row.id)
    }
  } catch (err: any) {
    ElMessage.error(err?.response?.data?.message || '撤销公开失败')
  } finally {
    unpublishingId.value = ''
  }
}

loadData()
</script>

<style scoped>
.section-title {
  margin: 20px 0 12px;
  font-size: 15px;
  font-weight: 600;
}

.pre-text {
  white-space: pre-wrap;
  line-height: 1.6;
}

.file-line {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
}

.file-line .file-name {
  font-family: ui-monospace, monospace;
}

.file-line .file-size {
  color: var(--el-text-color-secondary);
}

.event-title {
  display: flex;
  gap: 8px;
  margin-bottom: 4px;
  font-weight: 600;
}

.internal-note {
  margin-top: 6px;
  color: var(--el-text-color-secondary);
  white-space: pre-wrap;
}

.pagination-wrapper {
  margin-top: 16px;
}
</style>

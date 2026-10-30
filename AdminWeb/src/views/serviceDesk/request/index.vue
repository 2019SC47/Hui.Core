<template>
  <div class="page-container">
    <div class="page-header">
      <div class="header-info">
        <h2 class="page-title">服务工单</h2>
        <p class="page-desc">员工服务请求的指派与处理记录</p>
      </div>
    </div>

    <el-card shadow="never">
      <el-form inline @submit.prevent>
        <el-form-item label="状态">
          <el-select
            v-model="query.status"
            clearable
            placeholder="全部"
            style="width: 140px"
            @change="searchRequests"
          >
            <el-option label="待指派" value="OPEN" />
            <el-option label="已指派" value="ASSIGNED" />
            <el-option label="处理中" value="PROCESSING" />
          </el-select>
        </el-form-item>
        <el-form-item label="关键字">
          <el-input
            v-model="query.keyword"
            placeholder="工单标题"
            clearable
            style="width: 220px"
            @keyup.enter="searchRequests"
          />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="searchRequests">查询</el-button>
        </el-form-item>
      </el-form>

      <el-table :data="requests" v-loading="loading" border>
        <el-table-column prop="title" label="标题" min-width="200" show-overflow-tooltip />
        <el-table-column label="状态" width="100">
          <template #default="{ row }">
            <el-tag :type="statusTag((row as ServiceDeskRequest).status)" disable-transitions>
              {{ statusText((row as ServiceDeskRequest).status) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="申请人" width="110">
          <template #default="{ row }">{{ (row as ServiceDeskRequest).requesterName || '—' }}</template>
        </el-table-column>
        <el-table-column label="处理人" width="110">
          <template #default="{ row }">{{ (row as ServiceDeskRequest).assigneeName || '—' }}</template>
        </el-table-column>
        <el-table-column label="创建时间" width="170">
          <template #default="{ row }">{{ fmtDateTime((row as ServiceDeskRequest).createdAt) }}</template>
        </el-table-column>
        <el-table-column label="更新时间" width="170">
          <template #default="{ row }">{{ fmtDateTime((row as ServiceDeskRequest).updatedAt) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="80" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openDetail(row as ServiceDeskRequest)">详情</el-button>
          </template>
        </el-table-column>
        <template #empty>
          <ErrorState v-if="loadError" @retry="loadRequests" />
          <EmptyState
            v-else
            :description="query.keyword || query.status ? '没有找到符合条件的工单' : '还没有服务工单，员工从工作端提交后会出现在这里。'"
          />
        </template>
      </el-table>
      <PaginationBar
        :page-index="query.pageIndex ?? 1"
        :page-size="query.pageSize ?? 20"
        :total="total"
        @change="handlePageChange"
        @refresh="loadRequests"
      />
    </el-card>

    <el-drawer v-model="detailVisible" title="服务工单详情" size="640px">
      <el-skeleton v-if="detailLoading && !requestDetail" :rows="6" animated />
      <ErrorState
        v-else-if="!requestDetail && detailNotFound"
        :show-retry="false"
        description="这条工单无法查看，可能已不在你的数据范围内。"
      />
      <ErrorState v-else-if="!requestDetail" description="工单详情加载失败" @retry="reloadDetail" />
      <div v-else v-loading="detailLoading">
        <el-descriptions :column="1" border>
          <el-descriptions-item label="标题">{{ requestDetail.title }}</el-descriptions-item>
          <el-descriptions-item label="状态">
            <el-tag :type="statusTag(requestDetail.status)" disable-transitions>
              {{ statusText(requestDetail.status) }}
            </el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="申请人">{{ requestDetail.requesterName || '—' }}</el-descriptions-item>
          <el-descriptions-item label="处理人">{{ requestDetail.assigneeName || '—' }}</el-descriptions-item>
          <el-descriptions-item label="问题描述">
            <span class="description-text">{{ requestDetail.description || '—' }}</span>
          </el-descriptions-item>
          <el-descriptions-item label="创建时间">{{ fmtDateTime(requestDetail.createdAt) }}</el-descriptions-item>
          <el-descriptions-item label="更新时间">{{ fmtDateTime(requestDetail.updatedAt) }}</el-descriptions-item>
        </el-descriptions>

        <div class="section-header">
          <span class="section-title">处理记录</span>
          <div class="section-actions">
            <el-button
              v-if="requestDetail.status !== 'OPEN'"
              size="small"
              @click="toggleNoteForm"
            >登记处理</el-button>
            <el-button type="primary" size="small" @click="openAssignDialog">指派处理人</el-button>
          </div>
        </div>
        <p v-if="requestDetail.status === 'OPEN'" class="note-hint">
          待指派工单需先指派处理人，才能登记处理记录。
        </p>

        <div v-if="noteFormVisible" class="note-form">
          <el-form ref="noteFormRef" :model="noteForm" :rules="noteRules" label-position="top" @submit.prevent>
            <el-form-item label="处理内容" prop="content">
              <el-input
                v-model="noteForm.content"
                type="textarea"
                :rows="3"
                maxlength="2000"
                show-word-limit
                placeholder="处理进展、结论或下一步安排"
              />
            </el-form-item>
            <div class="note-form-actions">
              <el-button size="small" @click="noteFormVisible = false">取消</el-button>
              <el-button type="primary" size="small" :loading="noteSaving" @click="submitNote">登记处理</el-button>
            </div>
          </el-form>
        </div>

        <div v-loading="noteLoading">
          <el-timeline v-if="notes.length > 0" class="note-timeline">
            <el-timeline-item v-for="item in notes" :key="item.id" :timestamp="fmtDateTime(item.createdAt)" placement="top">
              <div class="note-item-head">
                <el-tag size="small" :type="item.kind === 'assign' ? 'warning' : 'info'" disable-transitions>
                  {{ noteKindText(item.kind) }}
                </el-tag>
              </div>
              <p class="note-content">{{ item.content }}</p>
              <p class="note-meta">{{ item.createdByName || '未知人员' }} 登记于 {{ fmtDateTime(item.createdAt) }}</p>
            </el-timeline-item>
          </el-timeline>
          <template v-else>
            <ErrorState v-if="noteError" description="处理记录加载失败" @retry="loadNotes" />
            <EmptyState v-else description="还没有处理记录。" />
          </template>
          <PaginationBar
            v-if="notes.length > 0"
            :page-index="noteQuery.pageIndex ?? 1"
            :page-size="noteQuery.pageSize ?? 10"
            :total="noteTotal"
            :page-sizes="[10, 20, 50]"
            @change="handleNotePageChange"
            @refresh="loadNotes"
          />
        </div>
      </div>
    </el-drawer>

    <el-dialog
      v-model="assignVisible"
      :title="requestDetail ? `指派处理人：${requestDetail.title}` : '指派处理人'"
      width="520px"
      :close-on-click-modal="false"
      @closed="assignFormRef?.clearValidate()"
    >
      <p class="assign-current">
        当前处理人：{{ requestDetail?.assigneeName || '未指派' }}
        <template v-if="requestDetail">
          ；{{ requestDetail.status === 'OPEN' ? '指派后工单进入「已指派」。' : '指派将更换处理人，工单保持当前状态。' }}
        </template>
      </p>
      <el-form ref="assignFormRef" :model="assignForm" :rules="assignRules" label-width="90px">
        <el-form-item label="处理人" prop="assigneeUserId">
          <el-select
            v-model="assignForm.assigneeUserId"
            filterable
            remote
            placeholder="搜索本组织在职员工"
            style="width: 100%"
            :remote-method="loadHandlerOptions"
            :loading="handlerLoading"
            @visible-change="onHandlerVisible"
          >
            <el-option
              v-for="item in handlerOptions"
              :key="item.userId"
              :label="handlerLabel(item)"
              :value="item.userId"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="处理说明" prop="content">
          <el-input
            v-model="assignForm.content"
            type="textarea"
            :rows="3"
            maxlength="2000"
            show-word-limit
            placeholder="本次指派的处理安排，将记入处理记录"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="assignVisible = false">取消</el-button>
        <el-button type="primary" :loading="assignSaving" @click="submitAssign">确认指派</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import type { FormInstance, FormRules } from 'element-plus'
import { ElMessage } from 'element-plus'
import PaginationBar from '@/components/common/PaginationBar.vue'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'
import { fmtDateTime } from '@/views/erp/purchase/shared'
import {
  getServiceDeskRequestsApi, getServiceDeskRequestApi, getServiceDeskHandlerOptionsApi,
  getServiceDeskNotesApi, assignServiceDeskRequestApi, addServiceDeskNoteApi, newCommandId,
  type ServiceDeskHandlerOption, type ServiceDeskNote, type ServiceDeskRequest, type ServiceDeskRequestQuery
} from '@/api/serviceDesk'

const STATUS_TEXT: Record<string, string> = { OPEN: '待指派', ASSIGNED: '已指派', PROCESSING: '处理中' }
const NOTE_KIND_TEXT: Record<string, string> = { assign: '指派', handle: '处理' }

function statusText(status: string): string {
  return STATUS_TEXT[status] ?? status
}

function statusTag(status: string): 'info' | 'primary' | 'success' | 'warning' {
  if (status === 'ASSIGNED') return 'primary'
  if (status === 'PROCESSING') return 'success'
  return 'info'
}

function noteKindText(kind: string): string {
  return NOTE_KIND_TEXT[kind] ?? kind
}

const query = reactive<ServiceDeskRequestQuery>({ pageIndex: 1, pageSize: 20 })
const requests = ref<ServiceDeskRequest[]>([])
const total = ref(0)
const loading = ref(false)
const loadError = ref(false)

const detailVisible = ref(false)
const detailLoading = ref(false)
const detailError = ref(false)
const detailNotFound = ref(false)
const requestDetail = ref<ServiceDeskRequest | null>(null)
const activeRequestId = ref('')

const noteFormVisible = ref(false)
const noteSaving = ref(false)
const noteFormRef = ref<FormInstance>()
const noteForm = reactive({ content: '' })
const noteRules: FormRules = {
  content: [{ required: true, whitespace: true, message: '请填写处理内容', trigger: 'blur' }]
}
const notes = ref<ServiceDeskNote[]>([])
const noteTotal = ref(0)
const noteLoading = ref(false)
const noteError = ref(false)
const noteQuery = reactive({ pageIndex: 1, pageSize: 10 })

const assignVisible = ref(false)
const assignSaving = ref(false)
const assignFormRef = ref<FormInstance>()
const assignForm = reactive({ assigneeUserId: '', content: '' })
const assignRules: FormRules = {
  assigneeUserId: [{ required: true, message: '请选择处理人', trigger: 'change' }],
  content: [{ required: true, whitespace: true, message: '请填写处理说明', trigger: 'blur' }]
}
const handlerOptions = ref<ServiceDeskHandlerOption[]>([])
const handlerLoading = ref(false)

// 同一提交（内容不变）重试复用同 commandId，服务端按命令重放合并；改动内容或对象后换新命令
let assignCommandId = newCommandId()
let lastAssignFingerprint = ''
let noteCommandId = newCommandId()
let lastNoteFingerprint = ''

function handlerLabel(item: ServiceDeskHandlerOption): string {
  return item.employeeNo ? `${item.name}（${item.employeeNo}）` : item.name
}

function searchRequests() {
  query.pageIndex = 1
  loadRequests()
}

async function loadRequests() {
  loading.value = true
  loadError.value = false
  try {
    const result = await getServiceDeskRequestsApi({
      pageIndex: query.pageIndex,
      pageSize: query.pageSize,
      keyword: query.keyword?.trim() || undefined,
      status: query.status || undefined
    })
    requests.value = result.items
    total.value = result.totalCount
  } catch {
    requests.value = []
    total.value = 0
    loadError.value = true
  } finally {
    loading.value = false
  }
}

function handlePageChange(page: { pageIndex: number; pageSize: number }) {
  query.pageIndex = page.pageIndex
  query.pageSize = page.pageSize
  loadRequests()
}

async function loadHandlerOptions(keyword: string) {
  handlerLoading.value = true
  try {
    const result = await getServiceDeskHandlerOptionsApi({ pageIndex: 1, pageSize: 50, keyword: keyword.trim() || undefined })
    handlerOptions.value = result.items
  } catch {
    handlerOptions.value = []
  } finally {
    handlerLoading.value = false
  }
}

function onHandlerVisible(visible: boolean) {
  if (visible && handlerOptions.value.length === 0) loadHandlerOptions('')
}

function openDetail(row: ServiceDeskRequest) {
  activeRequestId.value = row.id
  requestDetail.value = null
  detailNotFound.value = false
  detailError.value = false
  notes.value = []
  noteTotal.value = 0
  noteError.value = false
  noteFormVisible.value = false
  detailVisible.value = true
  reloadDetail()
  loadNotes()
}

let detailTicket = 0

async function reloadDetail() {
  const requestId = activeRequestId.value
  if (!requestId) return
  const ticket = ++detailTicket
  detailLoading.value = true
  detailError.value = false
  detailNotFound.value = false
  try {
    const result = await getServiceDeskRequestApi(requestId)
    if (ticket !== detailTicket) return
    requestDetail.value = result
  } catch (error) {
    if (ticket !== detailTicket) return
    requestDetail.value = null
    if ((error as { response?: { status?: number } })?.response?.status === 404) {
      detailNotFound.value = true
    } else {
      detailError.value = true
    }
  } finally {
    if (ticket === detailTicket) detailLoading.value = false
  }
}

let noteTicket = 0

async function loadNotes() {
  const requestId = activeRequestId.value
  if (!requestId) return
  const ticket = ++noteTicket
  noteLoading.value = true
  noteError.value = false
  try {
    const result = await getServiceDeskNotesApi(requestId, noteQuery)
    if (ticket !== noteTicket) return
    notes.value = result.items
    noteTotal.value = result.totalCount
  } catch {
    if (ticket !== noteTicket) return
    notes.value = []
    noteTotal.value = 0
    noteError.value = true
  } finally {
    if (ticket === noteTicket) noteLoading.value = false
  }
}

function handleNotePageChange(page: { pageIndex: number; pageSize: number }) {
  noteQuery.pageIndex = page.pageIndex
  noteQuery.pageSize = page.pageSize
  loadNotes()
}

function openAssignDialog() {
  if (!requestDetail.value) return
  assignForm.assigneeUserId = requestDetail.value.assigneeUserId ?? ''
  assignForm.content = ''
  handlerOptions.value = requestDetail.value.assigneeUserId
    ? [{ userId: requestDetail.value.assigneeUserId, employeeNo: '', name: requestDetail.value.assigneeName || '' }]
    : []
  assignCommandId = newCommandId()
  lastAssignFingerprint = ''
  assignVisible.value = true
}

async function submitAssign() {
  const detail = requestDetail.value
  if (!detail) return
  const valid = await assignFormRef.value?.validate().catch(() => false)
  if (!valid) return
  const content = assignForm.content.trim()
  const fingerprint = `${assignForm.assigneeUserId}|${content}`
  if (fingerprint !== lastAssignFingerprint) {
    assignCommandId = newCommandId()
    lastAssignFingerprint = fingerprint
  }
  assignSaving.value = true
  try {
    const result = await assignServiceDeskRequestApi(detail.id, {
      commandId: assignCommandId,
      expectedRevision: detail.revision,
      assigneeUserId: assignForm.assigneeUserId,
      content
    })
    // 成功后以服务端返回的状态与版本为准，详情回查补齐处理人姓名，列表同步刷新
    detail.status = result.status
    detail.revision = result.revision
    // 成功即命令已消费：重置指纹，下次提交走新命令；失败重试仍复用原命令与原版本
    assignCommandId = newCommandId()
    lastAssignFingerprint = ''
    ElMessage.success(result.replayed ? '已指派（重复提交已合并）' : '已指派')
    assignVisible.value = false
    noteFormVisible.value = false
    noteQuery.pageIndex = 1
    await Promise.all([reloadDetail(), loadNotes(), loadRequests()])
  } finally {
    assignSaving.value = false
  }
}

function toggleNoteForm() {
  noteFormVisible.value = !noteFormVisible.value
  if (noteFormVisible.value) resetNoteForm()
}

function resetNoteForm() {
  noteForm.content = ''
  noteCommandId = newCommandId()
  lastNoteFingerprint = ''
  noteFormRef.value?.clearValidate()
}

async function submitNote() {
  const detail = requestDetail.value
  if (!detail) return
  if (detail.status === 'OPEN') return
  const valid = await noteFormRef.value?.validate().catch(() => false)
  if (!valid) return
  const content = noteForm.content.trim()
  if (content !== lastNoteFingerprint) {
    noteCommandId = newCommandId()
    lastNoteFingerprint = content
  }
  noteSaving.value = true
  try {
    const result = await addServiceDeskNoteApi(detail.id, {
      commandId: noteCommandId,
      expectedRevision: detail.revision,
      content
    })
    detail.status = result.status
    detail.revision = result.revision
    // 成功即命令已消费：重置指纹，下次提交走新命令；失败重试仍复用原命令与原版本
    noteCommandId = newCommandId()
    lastNoteFingerprint = ''
    ElMessage.success(result.replayed ? '处理记录已登记（重复提交已合并）' : '处理记录已登记')
    noteFormVisible.value = false
    noteQuery.pageIndex = 1
    await Promise.all([reloadDetail(), loadNotes(), loadRequests()])
  } finally {
    noteSaving.value = false
  }
}

onMounted(loadRequests)
</script>

<style scoped>
.section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 20px 0 12px;
}

.section-title {
  font-size: 16px;
  font-weight: 600;
}

.section-actions {
  display: flex;
  gap: 8px;
}

.note-hint {
  margin: 0 0 12px;
  font-size: 13px;
  color: var(--el-text-color-secondary);
}

.note-form {
  padding: 12px;
  margin-bottom: 4px;
  background: var(--el-fill-color-light);
  border-radius: 6px;
}

.note-form-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

.note-timeline {
  margin-top: 4px;
  padding-left: 4px;
}

.note-item-head {
  margin-bottom: 4px;
}

.note-content {
  margin: 0;
  font-size: 14px;
  line-height: 1.6;
  white-space: pre-wrap;
  word-break: break-word;
}

.note-meta {
  margin: 4px 0 0;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.description-text {
  white-space: pre-wrap;
  word-break: break-word;
}

.assign-current {
  margin: 0 0 12px;
  font-size: 13px;
  color: var(--el-text-color-secondary);
}
</style>

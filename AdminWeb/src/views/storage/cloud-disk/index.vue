<template>
  <div class="page">
    <header class="page-header">
      <div class="header-info">
        <h2 class="page-title">云盘治理 (CloudDisk)</h2>
        <p class="page-desc">对齐 Core CloudDisk：审计全平台用户网盘文件、回收无效分享、按用户覆盖存储配额</p>
      </div>
      <div class="header-actions">
        <el-button :icon="Refresh" @click="handleRefresh">刷新</el-button>
      </div>
    </header>

    <el-tabs v-model="activeTab" type="card" @tab-change="handleTabChange">
      <!-- Tab 1: 文件审计 -->
      <el-tab-pane label="文件审计 (files)" name="files">
        <el-card shadow="never" class="search-card">
          <el-form :inline="true" class="filter-form">
            <el-form-item label="关键字">
              <el-input
                v-model="fileQuery.keyword"
                placeholder="文件名"
                clearable
                style="width: 200px"
                @keyup.enter="searchFiles"
              />
            </el-form-item>
            <el-form-item label="所属用户">
              <el-select
                v-model="fileQuery.userId"
                placeholder="全部用户"
                clearable
                filterable
                remote
                reserve-keyword
                :remote-method="searchUsers"
                :loading="userSearching"
                style="width: 200px"
              >
                <el-option v-for="user in userOptions" :key="user.id" :label="userLabel(user)" :value="user.id" />
              </el-select>
            </el-form-item>
            <el-form-item label="扩展名">
              <el-input v-model="fileQuery.extension" placeholder="如 pdf" clearable style="width: 120px" @keyup.enter="searchFiles" />
            </el-form-item>
            <el-form-item label="最小大小">
              <el-input-number v-model="fileMinSizeMB" :min="0" :step="1" :controls="false" placeholder="MB" style="width: 110px" />
            </el-form-item>
            <el-form-item label="含已删除">
              <el-switch v-model="fileQuery.includeDeleted" />
            </el-form-item>
            <el-form-item>
              <el-button type="primary" :icon="Search" @click="searchFiles">查询</el-button>
              <el-button :icon="Refresh" @click="resetFileQuery">重置</el-button>
            </el-form-item>
          </el-form>
        </el-card>

        <el-card shadow="never" class="table-card">
          <div class="table-header">
            <div class="table-title-group">
              <span class="table-title">文件清单</span>
              <span class="table-desc">物理删除会同时移除该文件的分享记录与 FTP 存储对象</span>
            </div>
            <div class="left-actions">
              <el-button size="small" :disabled="!files.length" @click="exportFiles">导出</el-button>
              <GridColumnSetting grid-key="cloud-disk-files" :columns="fileColumns" @change="fileColumns = $event" />
            </div>
          </div>

          <GridTable :loading="filesLoading" :columns="fileColumns" :data="files" border stripe>
            <template #fileName="{ row }">
              <span class="font-medium">{{ row.fileName }}</span>
              <div class="text-muted text-xs">{{ row.contentType || '未知类型' }}</div>
            </template>
            <template #extension="{ row }">
              <el-tag v-if="row.extension" size="small" type="info">{{ row.extension }}</el-tag>
              <span v-else class="text-muted">—</span>
            </template>
            <template #fileSize="{ row }">
              <span class="font-mono">{{ formatBytes(row.fileSize) }}</span>
            </template>
            <template #isPublic="{ row }">
              <el-tag size="small" :type="row.isPublic ? 'success' : 'info'">{{ row.isPublic ? '公开' : '未公开' }}</el-tag>
            </template>
            <template #deletedAt="{ row }">
              <el-tag size="small" :type="row.deletedAt ? 'danger' : 'success'">{{ row.deletedAt ? '已删除' : '正常' }}</el-tag>
            </template>
            <template #createdAt="{ row }">{{ fmtDateTime(row.createdAt) }}</template>
            <template #actions="{ row }">
              <el-button
                link
                type="primary"
                size="small"
                :loading="downloadingId === row.id"
                :disabled="!!downloadingId || !!deletingId"
                @click="handleDownload(row as CloudDiskAdminFileItem)"
              >
                下载
              </el-button>
              <el-button
                link
                type="danger"
                size="small"
                :loading="deletingId === row.id"
                :disabled="!!downloadingId || !!deletingId"
                @click="handleDeleteFile(row as CloudDiskAdminFileItem)"
              >
                物理删除
              </el-button>
            </template>
            <template #empty>
              <ErrorState v-if="filesError" @retry="loadFiles" />
              <EmptyState v-else description="暂无网盘文件记录" />
            </template>
          </GridTable>

          <PaginationBar
              :page-index="fileQuery.pageIndex ?? 1"
              :page-size="fileQuery.pageSize ?? 20"
              :total="filesTotal"
              @change="handlePageChange"
              @refresh="loadFiles"
            />
        </el-card>
      </el-tab-pane>

      <!-- Tab 2: 分享台账 -->
      <el-tab-pane label="分享台账 (shares)" name="shares">
        <el-card shadow="never" class="search-card">
          <el-form :inline="true" class="filter-form">
            <el-form-item label="关键字">
              <el-input
                v-model="shareQuery.keyword"
                placeholder="文件名"
                clearable
                style="width: 200px"
                @keyup.enter="searchShares"
              />
            </el-form-item>
            <el-form-item label="分享用户">
              <el-select
                v-model="shareQuery.userId"
                placeholder="全部用户"
                clearable
                filterable
                remote
                reserve-keyword
                :remote-method="searchUsers"
                :loading="userSearching"
                style="width: 200px"
              >
                <el-option v-for="user in userOptions" :key="user.id" :label="userLabel(user)" :value="user.id" />
              </el-select>
            </el-form-item>
            <el-form-item label="有效性">
              <el-select v-model="shareExpired" placeholder="全部" clearable style="width: 140px">
                <el-option label="有效" value="active" />
                <el-option label="已过期" value="expired" />
              </el-select>
            </el-form-item>
            <el-form-item>
              <el-button type="primary" :icon="Search" @click="searchShares">查询</el-button>
              <el-button :icon="Refresh" @click="resetShareQuery">重置</el-button>
            </el-form-item>
          </el-form>
        </el-card>

        <el-card shadow="never" class="table-card">
          <div class="table-header">
            <div class="table-title-group">
              <span class="table-title">分享记录</span>
              <span class="table-desc">撤销后该分享令牌立即失效，文件本身保留</span>
            </div>
            <div class="left-actions">
              <el-button size="small" :disabled="!shares.length" @click="exportShares">导出</el-button>
              <GridColumnSetting grid-key="cloud-disk-shares" :columns="shareColumns" @change="shareColumns = $event" />
            </div>
          </div>

          <GridTable :loading="sharesLoading" :columns="shareColumns" :data="shares" border stripe>
            <template #entryType="{ row }">
              <el-tag size="small" type="info">{{ row.entryType || '—' }}</el-tag>
            </template>
            <template #token="{ row }">
              <span class="font-mono text-xs">{{ row.token }}</span>
              <el-button link type="primary" size="small" :icon="CopyDocument" @click="copyToken(row.token)">复制</el-button>
            </template>
            <template #expireAt="{ row }">{{ row.expireAt ? fmtDateTime(row.expireAt) : '永久有效' }}</template>
            <template #status="{ row }">
              <el-tag size="small" :type="row.status === 'active' ? 'success' : 'info'">
                {{ row.status === 'active' ? '有效' : '已过期' }}
              </el-tag>
            </template>
            <template #createdAt="{ row }">{{ fmtDateTime(row.createdAt) }}</template>
            <template #actions="{ row }">
              <el-button
                link
                type="danger"
                size="small"
                :loading="revokingId === row.id"
                :disabled="!!revokingId"
                @click="handleRevokeShare(row as CloudDiskAdminShareItem)"
              >
                撤销
              </el-button>
            </template>
            <template #empty>
              <ErrorState v-if="sharesError" @retry="loadShares" />
              <EmptyState v-else description="暂无分享记录" />
            </template>
          </GridTable>

          <PaginationBar
              :page-index="shareQuery.pageIndex ?? 1"
              :page-size="shareQuery.pageSize ?? 20"
              :total="sharesTotal"
              @change="handleSharesPageChange"
              @refresh="loadShares"
            />
        </el-card>
      </el-tab-pane>

      <!-- Tab 3: 用户配额 -->
      <el-tab-pane label="用户配额 (quota)" name="quota">
        <el-card shadow="never" class="search-card">
          <el-form :inline="true" class="filter-form">
            <el-form-item label="用户">
              <el-select
                v-model="quotaUserId"
                placeholder="搜索用户账号 / 姓名"
                clearable
                filterable
                remote
                reserve-keyword
                :remote-method="searchUsers"
                :loading="userSearching"
                style="width: 260px"
                @change="handleQuotaUserChange"
              >
                <el-option v-for="user in userOptions" :key="user.id" :label="userLabel(user)" :value="user.id" />
              </el-select>
            </el-form-item>
            <el-form-item>
              <el-button type="primary" :icon="Search" :loading="quotaLoading" @click="loadQuota">查询配额</el-button>
            </el-form-item>
          </el-form>
        </el-card>

        <el-card v-if="quota" shadow="never" class="table-card">
          <div class="table-header">
            <div class="table-title-group">
              <span class="table-title">配额详情</span>
              <span class="table-desc">系统默认配额由后台配置；用户级覆盖优先生效</span>
            </div>
            <div class="left-actions">
              <el-button size="small" type="primary" :disabled="quotaClearing" @click="openQuotaDialog">设置覆盖配额</el-button>
              <el-button
                size="small"
                type="danger"
                plain
                :disabled="!quota.isOverride || quotaClearing"
                :loading="quotaClearing"
                @click="handleClearQuota"
              >
                清除覆盖
              </el-button>
            </div>
          </div>

          <el-descriptions :column="3" border>
            <el-descriptions-item label="配额来源">
              <el-tag size="small" :type="quota.isOverride ? 'warning' : 'info'">
                {{ quota.isOverride ? '用户级覆盖' : '系统默认' }}
              </el-tag>
            </el-descriptions-item>
            <el-descriptions-item label="总配额">{{ formatBytes(quota.totalQuotaBytes) }}</el-descriptions-item>
            <el-descriptions-item label="已用">{{ formatBytes(quota.usedBytes) }}</el-descriptions-item>
            <el-descriptions-item label="剩余">{{ formatBytes(quota.remainingBytes) }}</el-descriptions-item>
            <el-descriptions-item label="备注" :span="2">{{ quota.remark || '—' }}</el-descriptions-item>
          </el-descriptions>

          <div class="quota-progress">
            <el-progress :percentage="quotaPercent" :status="quotaStatus" :stroke-width="14" />
            <span class="text-muted text-xs">已用 {{ formatBytes(quota.usedBytes) }} / {{ formatBytes(quota.totalQuotaBytes) }}</span>
          </div>
        </el-card>

        <el-card v-else shadow="never" class="table-card">
          <ErrorState v-if="quotaError" @retry="loadQuota" />
          <EmptyState v-else description="选择用户后查询配额" />
        </el-card>
      </el-tab-pane>
    </el-tabs>

    <!-- 设置配额 -->
    <el-dialog v-model="quotaDialogVisible" title="设置用户覆盖配额" width="460px">
      <el-form :model="quotaForm" label-width="90px">
        <el-form-item label="配额 (MB)">
          <el-input-number v-model="quotaForm.totalQuotaMB" :min="1" :step="128" style="width: 100%" />
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="quotaForm.remark" type="textarea" :rows="3" maxlength="500" show-word-limit placeholder="可填写调整原因" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="quotaDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="quotaSaving" @click="submitQuota">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import PaginationBar from '@/components/common/PaginationBar.vue'
import { computed, onMounted, reactive, ref } from 'vue'
import { Search, Refresh, CopyDocument } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { getUsersApi, type UserListItem } from '@/api/system'
import { exportToCsv } from '@/utils/export'
import GridTable from '@/components/common/GridTable.vue'
import GridColumnSetting, { type GridColumnItem } from '@/components/common/GridColumnSetting.vue'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'
import {
  getCloudDiskFilesApi,
  downloadCloudDiskFileApi,
  deleteCloudDiskFileApi,
  getCloudDiskSharesApi,
  revokeCloudDiskShareApi,
  getCloudDiskUserQuotaApi,
  setCloudDiskUserQuotaApi,
  clearCloudDiskUserQuotaApi,
  type CloudDiskAdminFileItem,
  type CloudDiskAdminFileQuery,
  type CloudDiskAdminShareItem,
  type CloudDiskAdminShareQuery,
  type CloudDiskUserQuota
} from '@/api/cloud-disk-admin'

const activeTab = ref<'files' | 'shares' | 'quota'>('files')

// ---------------- 用户检索（三处复用） ----------------
const userOptions = ref<UserListItem[]>([])
const userSearching = ref(false)

function userLabel(user: UserListItem): string {
  return user.name ? `${user.name}（${user.account}）` : user.account
}

let userSearchTicket = 0

async function searchUsers(keyword: string) {
  const ticket = ++userSearchTicket
  userSearching.value = true
  try {
    const result = await getUsersApi({ pageIndex: 1, pageSize: 20, keyword: keyword?.trim() || undefined })
    if (ticket !== userSearchTicket) return
    userOptions.value = result.items
  } catch {
    if (ticket === userSearchTicket) userOptions.value = []
  } finally {
    if (ticket === userSearchTicket) userSearching.value = false
  }
}

// ---------------- 文件审计 ----------------
const files = ref<CloudDiskAdminFileItem[]>([])
const filesTotal = ref(0)
const filesLoading = ref(false)
const filesError = ref(false)
const deletingId = ref<string | null>(null)
const downloadingId = ref<string | null>(null)
const fileMinSizeMB = ref<number | undefined>(undefined)
const fileQuery = reactive<CloudDiskAdminFileQuery>({
  pageIndex: 1,
  pageSize: 20,
  keyword: '',
  userId: undefined,
  extension: '',
  includeDeleted: false
})

const fileColumns = ref<GridColumnItem[]>([
  { prop: 'fileName', label: '文件名', visible: true, minWidth: 220, showOverflowTooltip: true },
  { prop: 'userAccount', label: '所属用户', visible: true, width: 150 },
  { prop: 'extension', label: '类型', visible: true, width: 90, align: 'center' },
  { prop: 'fileSize', label: '大小', visible: true, width: 100, align: 'right' },
  { prop: 'downloadCount', label: '下载', visible: true, width: 80, align: 'center' },
  { prop: 'shareCount', label: '分享', visible: true, width: 80, align: 'center' },
  { prop: 'isPublic', label: '公开状态', visible: true, width: 100, align: 'center' },
  { prop: 'deletedAt', label: '状态', visible: true, width: 100, align: 'center' },
  { prop: 'createdAt', label: '创建时间', visible: true, width: 165 },
  { prop: 'actions', label: '操作', visible: true, width: 140, fixed: 'right', align: 'center', locked: true }
])

function handlePageChange(page: { pageIndex: number; pageSize: number }) {
  fileQuery.pageIndex = page.pageIndex
  fileQuery.pageSize = page.pageSize
  loadFiles()
}

/** 查询或翻页比请求快时，先发出的响应可能后到，用票号丢弃旧页 */
let fileLoadTicket = 0

async function loadFiles() {
  const ticket = ++fileLoadTicket
  filesLoading.value = true
  filesError.value = false
  try {
    const result = await getCloudDiskFilesApi({
      pageIndex: fileQuery.pageIndex,
      pageSize: fileQuery.pageSize,
      keyword: fileQuery.keyword?.trim() || undefined,
      userId: fileQuery.userId || undefined,
      extension: fileQuery.extension?.trim() || undefined,
      minSizeBytes: fileMinSizeMB.value != null ? Math.round(fileMinSizeMB.value * 1024 * 1024) : undefined,
      includeDeleted: fileQuery.includeDeleted
    })
    if (ticket !== fileLoadTicket) return
    files.value = result.items
    filesTotal.value = result.totalCount
  } catch {
    if (ticket === fileLoadTicket) {
      filesError.value = true
      files.value = []
      filesTotal.value = 0
    }
  } finally {
    if (ticket === fileLoadTicket) filesLoading.value = false
  }
}

function searchFiles() {
  fileQuery.pageIndex = 1
  loadFiles()
}

function resetFileQuery() {
  fileQuery.keyword = ''
  fileQuery.userId = undefined
  fileQuery.extension = ''
  fileMinSizeMB.value = undefined
  fileQuery.includeDeleted = false
  searchFiles()
}

async function handleDownload(file: CloudDiskAdminFileItem) {
  if (downloadingId.value) return
  downloadingId.value = file.id
  try {
    const blob = await downloadCloudDiskFileApi(file.id)
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = file.fileName
    link.click()
    URL.revokeObjectURL(url)
    ElMessage.success('文件已开始下载')
    await loadFiles()
  } catch {
    ElMessage.error('下载失败，文件可能已删除或存储不可用')
  } finally {
    downloadingId.value = null
  }
}

async function handleDeleteFile(file: CloudDiskAdminFileItem) {
  if (deletingId.value) return
  try {
    await ElMessageBox.confirm(
      `物理删除「${file.fileName}」将同时移除其分享记录与 FTP 存储对象，且不可恢复。确认删除？`,
      '物理删除确认',
      { type: 'warning', confirmButtonText: '确定删除', cancelButtonText: '取消' }
    )
  } catch {
    return
  }
  deletingId.value = file.id
  try {
    await deleteCloudDiskFileApi(file.id)
    ElMessage.success('文件已删除')
    await loadFiles()
  } catch {
    // 错误提示由请求层统一处理
  } finally {
    deletingId.value = null
  }
}

function exportFiles() {
  exportToCsv(
    files.value,
    [
      { label: '文件名', prop: 'fileName' },
      { label: '所属用户', prop: 'userAccount' },
      { label: '类型', prop: 'extension' },
      { label: '大小(字节)', prop: 'fileSize' },
      { label: '下载次数', prop: 'downloadCount' },
      { label: '分享数', prop: 'shareCount' },
      { label: '公开状态', prop: 'isPublic', formatter: val => (val ? '公开' : '未公开') },
      { label: '是否删除', prop: 'deletedAt', formatter: val => (val ? '已删除' : '正常') },
      { label: '创建时间', prop: 'createdAt', formatter: val => fmtDateTime(val ? String(val) : null) }
    ],
    'CloudDisk文件审计'
  )
  ElMessage.success('文件清单已导出')
}

// ---------------- 分享台账 ----------------
const shares = ref<CloudDiskAdminShareItem[]>([])
const sharesTotal = ref(0)
const sharesLoading = ref(false)
const sharesError = ref(false)
const shareExpired = ref<'' | 'active' | 'expired'>('')
const revokingId = ref<string | null>(null)
const shareQuery = reactive<CloudDiskAdminShareQuery>({
  pageIndex: 1,
  pageSize: 20,
  keyword: '',
  userId: undefined,
  isExpired: undefined
})

const shareColumns = ref<GridColumnItem[]>([
  { prop: 'fileName', label: '文件', visible: true, minWidth: 200, showOverflowTooltip: true },
  { prop: 'userAccount', label: '分享用户', visible: true, width: 150 },
  { prop: 'entryType', label: '类型', visible: true, width: 90, align: 'center' },
  { prop: 'token', label: '分享令牌', visible: true, minWidth: 190 },
  { prop: 'expireAt', label: '过期时间', visible: true, width: 165 },
  { prop: 'accessCount', label: '访问次数', visible: true, width: 100, align: 'center' },
  { prop: 'status', label: '状态', visible: true, width: 90, align: 'center' },
  { prop: 'createdAt', label: '创建时间', visible: true, width: 165 },
  { prop: 'actions', label: '操作', visible: true, width: 100, fixed: 'right', align: 'center', locked: true }
])

function handleSharesPageChange(page: { pageIndex: number; pageSize: number }) {
  shareQuery.pageIndex = page.pageIndex
  shareQuery.pageSize = page.pageSize
  loadShares()
}

let shareLoadTicket = 0

async function loadShares() {
  const ticket = ++shareLoadTicket
  sharesLoading.value = true
  sharesError.value = false
  try {
    const result = await getCloudDiskSharesApi({
      pageIndex: shareQuery.pageIndex,
      pageSize: shareQuery.pageSize,
      keyword: shareQuery.keyword?.trim() || undefined,
      userId: shareQuery.userId || undefined,
      isExpired: shareExpired.value === 'active' ? false : shareExpired.value === 'expired' ? true : undefined
    })
    if (ticket !== shareLoadTicket) return
    shares.value = result.items
    sharesTotal.value = result.totalCount
  } catch {
    if (ticket === shareLoadTicket) {
      sharesError.value = true
      shares.value = []
      sharesTotal.value = 0
    }
  } finally {
    if (ticket === shareLoadTicket) sharesLoading.value = false
  }
}

function searchShares() {
  shareQuery.pageIndex = 1
  loadShares()
}

function resetShareQuery() {
  shareQuery.keyword = ''
  shareQuery.userId = undefined
  shareExpired.value = ''
  searchShares()
}

async function handleRevokeShare(share: CloudDiskAdminShareItem) {
  if (revokingId.value) return
  try {
    await ElMessageBox.confirm(`撤销「${share.fileName}」的分享令牌？撤销后该链接立即失效。`, '撤销分享', {
      type: 'warning',
      confirmButtonText: '确定撤销',
      cancelButtonText: '取消'
    })
  } catch {
    return
  }
  revokingId.value = share.id
  try {
    await revokeCloudDiskShareApi(share.id)
    ElMessage.success('分享已撤销')
    await loadShares()
  } catch {
    // 错误提示由请求层统一处理
  } finally {
    revokingId.value = null
  }
}

function exportShares() {
  exportToCsv(
    shares.value,
    [
      { label: '文件', prop: 'fileName' },
      { label: '分享用户', prop: 'userAccount' },
      { label: '类型', prop: 'entryType' },
      { label: '令牌', prop: 'token' },
      { label: '过期时间', prop: 'expireAt', formatter: val => (val ? fmtDateTime(String(val)) : '永久有效') },
      { label: '访问次数', prop: 'accessCount' },
      { label: '状态', prop: 'status', formatter: val => (val === 'active' ? '有效' : '已过期') },
      { label: '创建时间', prop: 'createdAt', formatter: val => fmtDateTime(val ? String(val) : null) }
    ],
    'CloudDisk分享台账'
  )
  ElMessage.success('分享台账已导出')
}

async function copyToken(token: string) {
  try {
    await navigator.clipboard.writeText(token)
    ElMessage.success('令牌已复制')
  } catch {
    ElMessage.error('当前浏览器不支持剪贴板，请手动复制')
  }
}

// ---------------- 用户配额 ----------------
const quotaUserId = ref<string | undefined>(undefined)
const quota = ref<CloudDiskUserQuota | null>(null)
const quotaLoading = ref(false)
const quotaError = ref(false)
const quotaDialogVisible = ref(false)
const quotaSaving = ref(false)
const quotaClearing = ref(false)
const quotaForm = reactive({ totalQuotaMB: 1024, remark: '' })

const quotaPercent = computed(() => {
  if (!quota.value || quota.value.totalQuotaBytes <= 0) return 0
  return Math.min(100, Math.round((quota.value.usedBytes / quota.value.totalQuotaBytes) * 100))
})

const quotaStatus = computed<'success' | 'warning' | 'exception' | undefined>(() => {
  if (quotaPercent.value >= 100) return 'exception'
  if (quotaPercent.value >= 80) return 'warning'
  return undefined
})

let quotaLoadTicket = 0

async function loadQuota() {
  if (!quotaUserId.value) {
    ElMessage.warning('请先选择用户')
    return
  }
  const ticket = ++quotaLoadTicket
  quotaLoading.value = true
  quotaError.value = false
  try {
    const result = await getCloudDiskUserQuotaApi(quotaUserId.value)
    if (ticket !== quotaLoadTicket) return
    quota.value = result
  } catch {
    if (ticket === quotaLoadTicket) {
      quotaError.value = true
      quota.value = null
    }
  } finally {
    if (ticket === quotaLoadTicket) quotaLoading.value = false
  }
}

function handleQuotaUserChange() {
  // 切换用户后旧配额与在途响应都不再对应当前选择
  quotaLoadTicket++
  quota.value = null
  quotaError.value = false
}

function openQuotaDialog() {
  if (!quota.value) return
  quotaForm.totalQuotaMB = Math.max(1, Math.round(quota.value.totalQuotaBytes / 1024 / 1024))
  quotaForm.remark = quota.value.remark || ''
  quotaDialogVisible.value = true
}

async function submitQuota() {
  if (!quota.value || quotaSaving.value) return
  if (!quotaForm.totalQuotaMB || quotaForm.totalQuotaMB <= 0) {
    ElMessage.warning('配额必须大于 0')
    return
  }
  quotaSaving.value = true
  try {
    quota.value = await setCloudDiskUserQuotaApi(quota.value.userId, {
      totalQuotaBytes: Math.round(quotaForm.totalQuotaMB * 1024 * 1024),
      remark: quotaForm.remark.trim() || null
    })
    quotaDialogVisible.value = false
    ElMessage.success('配额已更新')
  } catch {
    // 错误提示由请求层统一处理
  } finally {
    quotaSaving.value = false
  }
}

async function handleClearQuota() {
  if (!quota.value || quotaClearing.value) return
  try {
    await ElMessageBox.confirm('清除用户级覆盖配额后将回退到系统默认配额，确认继续？', '清除覆盖配额', {
      type: 'warning',
      confirmButtonText: '确定清除',
      cancelButtonText: '取消'
    })
  } catch {
    return
  }
  const userId = quota.value.userId
  quotaClearing.value = true
  try {
    quota.value = await clearCloudDiskUserQuotaApi(userId)
    ElMessage.success('已清除覆盖配额')
  } catch {
    // 错误提示由请求层统一处理
  } finally {
    quotaClearing.value = false
  }
}

// ---------------- 通用 ----------------
function formatBytes(bytes: number): string {
  if (!bytes) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  const index = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)))
  return `${(bytes / Math.pow(1024, index)).toFixed(2)} ${units[index]}`
}

function fmtDateTime(value?: string | null): string {
  if (!value) return '—'
  const date = new Date(value)
  return isNaN(date.getTime()) ? '—' : date.toLocaleString('zh-CN', { hour12: false })
}

function handleTabChange() {
  if (activeTab.value === 'files') loadFiles()
  else if (activeTab.value === 'shares') loadShares()
}

function handleRefresh() {
  if (activeTab.value === 'files') loadFiles()
  else if (activeTab.value === 'shares') loadShares()
  else loadQuota()
}

onMounted(() => {
  searchUsers('')
  loadFiles()
})
</script>

<style scoped lang="scss">
.page {
  .search-card {
    margin-bottom: 16px;
  }

  .filter-form :deep(.el-form-item) {
    margin-bottom: 12px;
    margin-right: 16px;
  }

  .table-header {
    margin-bottom: 16px;
  }

  .pagination {
    display: flex;
    justify-content: flex-end;
    margin-top: 16px;
  }

  .font-mono {
    font-family: 'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, monospace;
  }

  .text-muted {
    color: var(--el-text-color-secondary);
  }

  .quota-progress {
    display: flex;
    flex-direction: column;
    gap: 8px;
    margin-top: 20px;
  }
}
</style>
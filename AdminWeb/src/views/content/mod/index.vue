<template>
  <div class="mod-manage">
    <div class="page-header">
      <div class="header-info">
        <h2 class="page-title">游戏模组治理</h2>
        <p class="page-desc">管理平台游戏模组（ProjectEve 等）。支持模组下架与恢复上架治理，审计治理原因，提供版本受控包下载。</p>
      </div>
      <div class="header-actions">
        <GridColumnSetting grid-key="content-mod-manage" :columns="columns" @change="columns = $event" />
        <el-button :icon="Refresh" circle @click="loadData" />
      </div>
    </div>

    <el-card shadow="never" class="search-card">
      <el-form :inline="true" :model="query" class="filter-form">
        <el-form-item label="分类">
          <el-select v-model="query.category" clearable placeholder="全部" style="width: 130px" @change="search">
            <el-option v-for="item in categoryOptions" :key="item.value" :label="item.label" :value="item.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="状态">
          <el-select v-model="query.status" clearable placeholder="全部" style="width: 130px" @change="search">
            <el-option label="草稿" :value="0" />
            <el-option label="正常运营" :value="1" />
            <el-option label="已下架/隐藏" :value="2" />
          </el-select>
        </el-form-item>
        <el-form-item label="关键词">
          <el-input v-model="query.keyword" clearable placeholder="标题或标识符" style="width: 180px" @keyup.enter="search" />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" :icon="Search" @click="search">查询</el-button>
          <el-button :icon="Refresh" @click="resetQuery">重置</el-button>
        </el-form-item>
      </el-form>
    </el-card>

    <el-card shadow="never" class="table-card">
      <el-table v-loading="loading" :data="items" border>
        <el-table-column v-if="isColVisible('title')" label="模组标题与标识" min-width="220">
          <template #default="{ row }">
            <div class="title-cell">
              <span class="mod-title">{{ row.title }}</span>
              <span class="mod-identifier">{{ row.modIdentifier }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column v-if="isColVisible('gameName')" label="所属游戏" width="130" show-overflow-tooltip>
          <template #default="{ row }">{{ row.gameName || '—' }}</template>
        </el-table-column>
        <el-table-column v-if="isColVisible('authorName')" label="作者" width="130" show-overflow-tooltip>
          <template #default="{ row }">{{ row.authorName || '—' }}</template>
        </el-table-column>
        <el-table-column v-if="isColVisible('category')" label="分类" width="100" align="center">
          <template #default="{ row }">
            <el-tag size="small" effect="plain">{{ modCategoryLabel(row.category) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column v-if="isColVisible('license')" label="开源许可" width="110" align="center">
          <template #default="{ row }">{{ row.license || '—' }}</template>
        </el-table-column>
        <el-table-column v-if="isColVisible('downloadCount')" label="下载量" width="90" align="center">
          <template #default="{ row }">{{ row.downloadCount ?? 0 }}</template>
        </el-table-column>
        <el-table-column v-if="isColVisible('subscriptionCount')" label="订阅数" width="90" align="center">
          <template #default="{ row }">{{ row.subscriptionCount ?? 0 }}</template>
        </el-table-column>
        <el-table-column v-if="isColVisible('status')" label="状态" width="110" align="center">
          <template #default="{ row }">
            <el-tag size="small" :type="statusTagType(row.status)">
              {{ modStatusLabel(row.status) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column v-if="isColVisible('createdAt')" label="创建时间" width="160" align="center">
          <template #default="{ row }">{{ formatTime(row.createdAt) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="170" fixed="right" align="center">
          <template #default="{ row }">
            <el-button link type="primary" size="small" @click="openDetail(row.id)">详情</el-button>
            <el-button
              v-if="row.status === 1"
              v-permission="'game.mod.manage'"
              link
              type="danger"
              size="small"
              @click="openStatusDialog(row as ModAdminItem, 2)"
            >
              下架
            </el-button>
            <el-button
              v-else-if="row.status === 2"
              v-permission="'game.mod.manage'"
              link
              type="success"
              size="small"
              @click="openStatusDialog(row as ModAdminItem, 1)"
            >
              恢复
            </el-button>
            <el-tooltip v-else content="作者草稿未发布，管理端不可直接发布" placement="top">
              <el-button link disabled size="small">不可治理</el-button>
            </el-tooltip>
          </template>
        </el-table-column>
        <template #empty>
          <ErrorState v-if="loadError" @retry="loadData" />
          <EmptyState v-else description="暂无模组数据" />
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

    <!-- Detail Drawer -->
    <el-drawer v-model="detailVisible" title="模组详情" size="680px">
      <div v-loading="detailLoading">
        <template v-if="detail">
          <el-descriptions :column="2" border>
            <el-descriptions-item label="模组名称" :span="2">{{ detail.title }}</el-descriptions-item>
            <el-descriptions-item label="模组标识">{{ detail.modIdentifier }}</el-descriptions-item>
            <el-descriptions-item label="所属游戏">{{ detail.gameName }}</el-descriptions-item>
            <el-descriptions-item label="创作者">{{ detail.authorName }}</el-descriptions-item>
            <el-descriptions-item label="分类">{{ modCategoryLabel(detail.category) }}</el-descriptions-item>
            <el-descriptions-item label="开源许可">{{ detail.license }}</el-descriptions-item>
            <el-descriptions-item label="API版本">v{{ detail.apiVersion }}</el-descriptions-item>
            <el-descriptions-item label="运营状态">
              <el-tag size="small" :type="statusTagType(detail.status)">{{ modStatusLabel(detail.status) }}</el-tag>
            </el-descriptions-item>
            <el-descriptions-item label="下载/订阅">
              {{ detail.downloadCount }} 次下载 · {{ detail.subscriptionCount }} 人订阅
            </el-descriptions-item>
            <el-descriptions-item label="创建时间" :span="2">{{ formatTime(detail.createdAt) }}</el-descriptions-item>
            <el-descriptions-item v-if="detail.summary" label="简短摘要" :span="2">
              {{ detail.summary }}
            </el-descriptions-item>
            <el-descriptions-item v-if="detail.description" label="详细描述" :span="2">
              <div class="pre-text">{{ detail.description }}</div>
            </el-descriptions-item>
          </el-descriptions>

          <!-- Versions List -->
          <h3 class="section-title">发布版本列表 ({{ detail.versions.length }})</h3>
          <el-empty v-if="!detail.versions.length" description="暂无版本记录" :image-size="64" />
          <el-table v-else :data="detail.versions" border size="small">
            <el-table-column prop="versionStr" label="版本号" width="100" align="center" />
            <el-table-column label="适用游戏版本" width="120" align="center">
              <template #default="{ row }">{{ row.gameVersionRange || '不限' }}</template>
            </el-table-column>
            <el-table-column label="包文件" min-width="160" show-overflow-tooltip>
              <template #default="{ row }">
                <span>{{ row.fileName || 'mod-package.zip' }}</span>
                <span class="file-size-hint">({{ formatFileSize(row.fileSize) }})</span>
              </template>
            </el-table-column>
            <el-table-column label="上传时间" width="150" align="center">
              <template #default="{ row }">{{ formatTime(row.createdAt) }}</template>
            </el-table-column>
            <el-table-column label="操作" width="90" align="center">
              <template #default="{ row }">
                <el-button
                  link
                  type="primary"
                  size="small"
                  :loading="downloadingVersionId === row.id"
                  @click="downloadVersion(detail!.id, row as ModAdminVersion)"
                >
                  下载包
                </el-button>
              </template>
            </el-table-column>
          </el-table>

          <!-- Governance Audits Timeline -->
          <h3 class="section-title">治理审计记录</h3>
          <el-empty v-if="!detail.audits.length" description="暂无治理记录" :image-size="64" />
          <el-timeline v-else>
            <el-timeline-item v-for="audit in detail.audits" :key="audit.id" :timestamp="formatTime(audit.createdAt)">
              <div class="audit-header">
                <strong>{{ audit.operatorName || '管理员' }}</strong>
                <el-tag size="small" :type="audit.action === 'hide' ? 'danger' : 'success'">
                  {{ modAuditActionLabel(audit.action) }}
                </el-tag>
              </div>
              <div class="audit-reason">原因：{{ audit.reason }}</div>
            </el-timeline-item>
          </el-timeline>
        </template>
      </div>
    </el-drawer>

    <!-- Status Change Dialog -->
    <el-dialog
      v-model="statusDialogVisible"
      :title="targetStatus === 2 ? '下架模组治理' : '恢复模组上架'"
      width="520px"
      @closed="statusFormRef?.clearValidate()"
    >
      <el-form ref="statusFormRef" :model="statusForm" :rules="statusRules" label-width="90px">
        <el-form-item label="操作目标">
          <el-tag :type="targetStatus === 2 ? 'danger' : 'success'">
            {{ targetStatus === 2 ? '下架隐藏（社区用户不可见、不可下载）' : '恢复正常运营（重新上架展示）' }}
          </el-tag>
        </el-form-item>
        <el-form-item label="治理原因" prop="reason">
          <el-input
            v-model="statusForm.reason"
            type="textarea"
            :rows="4"
            maxlength="500"
            show-word-limit
            :placeholder="targetStatus === 2 ? '请详细说明下架原因（如违规、侵权或重大Bug，2~500字）' : '请说明恢复上架的原因依据（2~500字）'"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="statusDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="submitStatusChange">确定提交</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { reactive, ref } from 'vue'
import { Refresh, Search } from '@element-plus/icons-vue'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import PaginationBar from '@/components/common/PaginationBar.vue'
import GridColumnSetting, { type GridColumnItem } from '@/components/common/GridColumnSetting.vue'
import { formatFileSize } from '@/utils/format'
import {
  changeModStatusApi,
  downloadModVersionApi,
  getModDetailApi,
  getModListApi,
  modCategoryLabel,
  modCategoryOptions,
  modStatusLabel,
  type ModAdminDetail,
  type ModAdminItem,
  type ModAdminQuery,
  type ModAdminVersion
} from '@/api/mod'
import { modAuditActionLabel, modGovernanceAction } from './governance'

const categoryOptions = modCategoryOptions

const query = reactive<ModAdminQuery>({ pageIndex: 1, pageSize: 20 })
const items = ref<ModAdminItem[]>([])
const total = ref(0)
const loading = ref(false)
const loadError = ref(false)

const columns = ref<GridColumnItem[]>([
  { prop: 'title', label: '模组标题与标识', visible: true },
  { prop: 'gameName', label: '所属游戏', visible: true },
  { prop: 'authorName', label: '作者', visible: true },
  { prop: 'category', label: '分类', visible: true },
  { prop: 'license', label: '开源许可', visible: true },
  { prop: 'downloadCount', label: '下载量', visible: true },
  { prop: 'subscriptionCount', label: '订阅数', visible: true },
  { prop: 'status', label: '状态', visible: true },
  { prop: 'createdAt', label: '创建时间', visible: true }
])

function isColVisible(prop: string) {
  return columns.value.find(item => item.prop === prop)?.visible !== false
}

function statusTagType(status: number): 'success' | 'warning' | 'info' | 'danger' {
  switch (status) {
    case 1:
      return 'success'
    case 2:
      return 'danger'
    default:
      return 'info'
  }
}

function formatTime(value?: string | null) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  const pad = (part: number) => String(part).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

async function loadData() {
  loading.value = true
  loadError.value = false
  try {
    const res = await getModListApi({
      ...query,
      keyword: query.keyword?.trim() || undefined
    })
    items.value = res.items
    total.value = res.totalCount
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
  query.category = undefined
  query.status = undefined
  query.keyword = undefined
  search()
}

function handlePageChange(page: { pageIndex: number; pageSize: number }) {
  query.pageIndex = page.pageIndex
  query.pageSize = page.pageSize
  loadData()
}

// Drawer Details
const detailVisible = ref(false)
const detailLoading = ref(false)
const detail = ref<ModAdminDetail | null>(null)
const downloadingVersionId = ref('')

async function openDetail(id: string) {
  detailVisible.value = true
  detailLoading.value = true
  try {
    detail.value = await getModDetailApi(id)
  } catch {
    detail.value = null
  } finally {
    detailLoading.value = false
  }
}

async function downloadVersion(modId: string, version: ModAdminVersion) {
  downloadingVersionId.value = version.id
  try {
    const blob = await downloadModVersionApi(modId, version.id)
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = version.fileName || `${detail.value?.modIdentifier || 'mod'}-${version.versionStr}.zip`
    link.click()
    URL.revokeObjectURL(url)
  } catch {
    // 请求层提示
  } finally {
    downloadingVersionId.value = ''
  }
}

// Status Change
const statusDialogVisible = ref(false)
const statusFormRef = ref<FormInstance>()
const submitting = ref(false)
const targetModId = ref('')
const targetStatus = ref<number>(2)
const statusForm = reactive({ reason: '' })

const statusRules: FormRules = {
  reason: [
    { required: true, message: '请填写治理原因', trigger: 'blur' },
    { min: 2, max: 500, message: '原因长度须在 2 到 500 个字符之间', trigger: 'blur' }
  ]
}

function openStatusDialog(row: ModAdminItem, status: number) {
  targetModId.value = row.id
  targetStatus.value = status
  statusForm.reason = ''
  statusDialogVisible.value = true
}

async function submitStatusChange() {
  const valid = await statusFormRef.value?.validate().catch(() => false)
  if (!valid) return

  submitting.value = true
  try {
    await changeModStatusApi(targetModId.value, {
      status: targetStatus.value,
      reason: statusForm.reason.trim()
    })
    ElMessage.success(targetStatus.value === 2 ? '模组已下架' : '模组已恢复上架')
    statusDialogVisible.value = false
    await loadData()
    if (detail.value?.id === targetModId.value) {
      await openDetail(targetModId.value)
    }
  } finally {
    submitting.value = false
  }
}

loadData()
</script>

<style scoped>
.title-cell {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.mod-title {
  font-weight: 600;
  color: var(--el-text-color-primary);
}

.mod-identifier {
  font-size: 11px;
  font-family: ui-monospace, monospace;
  color: var(--el-text-color-secondary);
}

.section-title {
  margin: 20px 0 12px;
  font-size: 15px;
  font-weight: 600;
}

.pre-text {
  white-space: pre-wrap;
  line-height: 1.6;
}

.file-size-hint {
  font-size: 11px;
  color: var(--el-text-color-secondary);
  margin-left: 6px;
}

.audit-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 4px;
}

.audit-reason {
  color: var(--el-text-color-regular);
  font-size: 13px;
}

.pagination-wrapper {
  margin-top: 16px;
}
</style>

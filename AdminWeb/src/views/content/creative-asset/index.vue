<template>
  <div class="creative-asset-manage">
    <div class="page-header">
      <div class="header-info">
        <h2 class="page-title">素材治理</h2>
        <p class="page-desc">下架或恢复已发布创作素材。本页只看元数据、版本和治理记录，不预览素材内容。</p>
      </div>
      <div class="header-actions">
        <GridColumnSetting grid-key="content-creative-asset" :columns="columns" @change="columns = $event" />
        <el-button :icon="Refresh" circle @click="loadData" />
      </div>
    </div>

    <el-card shadow="never" class="search-card">
      <el-form :inline="true" :model="query" class="filter-form">
        <el-form-item label="分类">
          <el-select v-model="query.category" clearable placeholder="全部" style="width: 120px" @change="search">
            <el-option v-for="item in categoryOptions" :key="item.value" :label="item.label" :value="item.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="授权">
          <el-select v-model="query.licenseType" clearable placeholder="全部" style="width: 140px" @change="search">
            <el-option v-for="item in licenseOptions" :key="item.value" :label="item.label" :value="item.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="状态">
          <el-select v-model="query.status" clearable placeholder="全部" style="width: 120px" @change="search">
            <el-option v-for="item in statusOptions" :key="item.value" :label="item.label" :value="item.value" />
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
        <el-table-column v-if="isColVisible('title')" label="素材" min-width="200">
          <template #default="{ row }">
            <LongTextTooltip :text="row.title" />
          </template>
        </el-table-column>
        <el-table-column v-if="isColVisible('ownerName')" label="创作者" width="140" show-overflow-tooltip>
          <template #default="{ row }">{{ personName(row.ownerName, row.ownerUsername) }}</template>
        </el-table-column>
        <el-table-column v-if="isColVisible('category')" label="分类" width="100" align="center">
          <template #default="{ row }">{{ creativeAssetCategoryLabel(row.category) }}</template>
        </el-table-column>
        <el-table-column v-if="isColVisible('licenseType')" label="授权" width="120" align="center">
          <template #default="{ row }">{{ creativeAssetLicenseLabel(row.licenseType) }}</template>
        </el-table-column>
        <el-table-column v-if="isColVisible('visibility')" label="可见性" width="90" align="center">
          <template #default="{ row }">{{ creativeAssetVisibilityLabel(row.visibility) }}</template>
        </el-table-column>
        <el-table-column v-if="isColVisible('versionCount')" prop="versionCount" label="版本" width="80" align="center" />
        <el-table-column v-if="isColVisible('downloadCount')" prop="downloadCount" label="下载" width="90" align="center" />
        <el-table-column v-if="isColVisible('status')" label="状态" width="100" align="center">
          <template #default="{ row }">
            <el-tag size="small" :type="statusTag(row.status)">{{ creativeAssetStatusLabel(row.status) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column v-if="isColVisible('updatedAt')" label="更新时间" width="170">
          <template #default="{ row }">{{ formatTime(row.updatedAt || row.createdAt) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="180" fixed="right" align="center">
          <template #default="{ row }">
            <el-button link type="primary" size="small" @click="openDetail(row.id)">详情</el-button>
            <el-button
              v-if="creativeAssetGovernanceAction(row.status)"
              v-permission="'creative_asset.manage'"
              link
              type="primary"
              size="small"
              @click="openStatus(row as CreativeAssetListItem)"
            >
              {{ creativeAssetGovernanceAction(row.status)?.label }}
            </el-button>
          </template>
        </el-table-column>
        <template #empty>
          <ErrorState v-if="loadError" @retry="loadData" />
          <EmptyState v-else description="暂无创作素材" />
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

    <el-drawer v-model="detailVisible" title="素材详情" size="720px">
      <div v-loading="detailLoading">
        <template v-if="detail">
          <el-descriptions :column="1" border>
            <el-descriptions-item label="标题">{{ detail.title }}</el-descriptions-item>
            <el-descriptions-item label="创作者">{{ personName(detail.ownerName, detail.ownerUsername) }}</el-descriptions-item>
            <el-descriptions-item label="分类">{{ creativeAssetCategoryLabel(detail.category) }}</el-descriptions-item>
            <el-descriptions-item label="授权">{{ creativeAssetLicenseLabel(detail.licenseType) }}</el-descriptions-item>
            <el-descriptions-item label="可见性">{{ creativeAssetVisibilityLabel(detail.visibility) }}</el-descriptions-item>
            <el-descriptions-item label="状态">
              <el-tag size="small" :type="statusTag(detail.status)">{{ creativeAssetStatusLabel(detail.status) }}</el-tag>
            </el-descriptions-item>
            <el-descriptions-item label="下载次数">{{ detail.downloadCount }}</el-descriptions-item>
            <el-descriptions-item label="创建时间">{{ formatTime(detail.createdAt) }}</el-descriptions-item>
            <el-descriptions-item label="更新时间">{{ formatTime(detail.updatedAt) }}</el-descriptions-item>
            <el-descriptions-item label="描述">
              <div class="pre-text">{{ detail.description || '—' }}</div>
            </el-descriptions-item>
            <el-descriptions-item label="标签">{{ detail.tags || '—' }}</el-descriptions-item>
          </el-descriptions>

          <h3 class="section-title">版本</h3>
          <el-empty v-if="!detail.versions.length" description="还没有版本" :image-size="64" />
          <el-table v-else :data="detail.versions" border>
            <el-table-column prop="versionNumber" label="版本" width="70" align="center">
              <template #default="{ row }">v{{ row.versionNumber }}</template>
            </el-table-column>
            <el-table-column label="文件" min-width="200">
              <template #default="{ row }">
                <LongTextTooltip :text="row.fileName" />
              </template>
            </el-table-column>
            <el-table-column label="大小" width="100" align="right">
              <template #default="{ row }">{{ formatFileSize(row.fileSize) }}</template>
            </el-table-column>
            <el-table-column label="变更说明" min-width="160" show-overflow-tooltip>
              <template #default="{ row }">{{ row.changeLog || '—' }}</template>
            </el-table-column>
            <el-table-column label="上传时间" width="170">
              <template #default="{ row }">{{ formatTime(row.createdAt) }}</template>
            </el-table-column>
            <el-table-column label="操作" width="90" align="center">
              <template #default="{ row }">
                <el-button
                  link
                  type="primary"
                  size="small"
                  :loading="downloadingVersionId === row.id"
                  @click="downloadVersion(row as CreativeAssetVersion)"
                >下载</el-button>
              </template>
            </el-table-column>
          </el-table>

          <h3 class="section-title">治理记录</h3>
          <el-empty v-if="!detail.auditLogs.length" description="还没有治理记录" :image-size="64" />
          <el-timeline v-else>
            <el-timeline-item v-for="log in detail.auditLogs" :key="log.id" :timestamp="formatTime(log.createdAt)">
              <div class="audit-title">
                {{ personName(log.operatorName) }}
                <span>{{ creativeAssetActionLabel(log.action) }}</span>
              </div>
              <div v-if="log.reason" class="pre-text">{{ log.reason }}</div>
            </el-timeline-item>
          </el-timeline>
        </template>
      </div>
    </el-drawer>

    <el-dialog v-model="statusVisible" :title="pending?.label || '调整状态'" width="480px" @closed="formRef?.clearValidate()">
      <el-form ref="formRef" :model="form" :rules="rules" label-width="72px">
        <el-form-item label="对象">
          <span>{{ pending?.name }}</span>
        </el-form-item>
        <el-form-item label="原因" prop="reason">
          <el-input v-model="form.reason" type="textarea" :rows="4" maxlength="500" show-word-limit placeholder="至少 2 个字，写入治理记录并通知创作者" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="statusVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="submitStatus">确定</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { reactive, ref } from 'vue'
import { Refresh, Search } from '@element-plus/icons-vue'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import LongTextTooltip from '@/components/common/LongTextTooltip.vue'
import PaginationBar from '@/components/common/PaginationBar.vue'
import type { GridColumnItem } from '@/components/common/GridColumnSetting.vue'
import { formatFileSize } from '@/utils/format'
import {
  changeCreativeAssetStatusApi,
  downloadCreativeAssetVersionApi,
  getCreativeAssetDetailApi,
  getCreativeAssetsApi,
  type CreativeAssetDetail,
  type CreativeAssetListItem,
  type CreativeAssetQuery,
  type CreativeAssetVersion
} from '@/api/creative-asset'
import {
  creativeAssetActionLabel,
  creativeAssetCategoryLabel,
  creativeAssetGovernanceAction,
  creativeAssetLicenseLabel,
  creativeAssetStatusLabel,
  creativeAssetVisibilityLabel
} from './governance'

const categoryOptions = [
  { value: 'image', label: '图片' },
  { value: 'audio', label: '音频' },
  { value: 'model', label: '模型' },
  { value: 'texture', label: '贴图' },
  { value: 'doc', label: '文档' },
  { value: 'other', label: '其他' }
]
const licenseOptions = [
  { value: 'proprietary', label: '专有授权' },
  { value: 'cc0', label: 'CC0' },
  { value: 'cc_by', label: 'CC BY' },
  { value: 'cc_by_nc', label: 'CC BY-NC' },
  { value: 'cc_by_sa', label: 'CC BY-SA' }
]
const statusOptions = [
  { value: 0, label: '草稿' },
  { value: 1, label: '已发布' },
  { value: 2, label: '已下架' }
]

const query = reactive<CreativeAssetQuery>({ pageIndex: 1, pageSize: 20 })
const items = ref<CreativeAssetListItem[]>([])
const total = ref(0)
const loading = ref(false)
const loadError = ref(false)
const columns = ref<GridColumnItem[]>([
  { prop: 'title', label: '素材', visible: true },
  { prop: 'ownerName', label: '创作者', visible: true },
  { prop: 'category', label: '分类', visible: true },
  { prop: 'licenseType', label: '授权', visible: true },
  { prop: 'visibility', label: '可见性', visible: false },
  { prop: 'versionCount', label: '版本', visible: true },
  { prop: 'downloadCount', label: '下载', visible: true },
  { prop: 'status', label: '状态', visible: true },
  { prop: 'updatedAt', label: '更新时间', visible: true }
])

const detailVisible = ref(false)
const detailLoading = ref(false)
const detail = ref<CreativeAssetDetail | null>(null)
const downloadingVersionId = ref('')
const statusVisible = ref(false)
const submitting = ref(false)
const formRef = ref<FormInstance>()
const form = reactive({ reason: '' })
const pending = ref<{ id: string; name: string; toStatus: number; label: string } | null>(null)
const rules: FormRules = {
  reason: [
    { required: true, message: '请填写原因', trigger: 'blur' },
    { min: 2, message: '原因至少 2 个字', trigger: 'blur' }
  ]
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

function statusTag(status: number): 'success' | 'warning' | 'info' {
  if (status === 1) return 'success'
  if (status === 2) return 'info'
  return 'warning'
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
    const result = await getCreativeAssetsApi({
      ...query,
      keyword: query.keyword?.trim() || undefined,
      category: query.category || undefined,
      licenseType: query.licenseType || undefined,
      status: query.status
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
  query.keyword = undefined
  query.category = undefined
  query.licenseType = undefined
  query.status = undefined
  search()
}

async function openDetail(id: string) {
  detailVisible.value = true
  detailLoading.value = true
  try {
    detail.value = await getCreativeAssetDetailApi(id)
  } catch {
    detail.value = null
  } finally {
    detailLoading.value = false
  }
}

async function downloadVersion(version: CreativeAssetVersion) {
  if (!detail.value) return
  downloadingVersionId.value = version.id
  try {
    const blob = await downloadCreativeAssetVersionApi(detail.value.id, version.id)
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = version.fileName || `version-${version.versionNumber}`
    link.click()
    URL.revokeObjectURL(url)
  } catch {
    // 请求层已给出失败原因
  } finally {
    downloadingVersionId.value = ''
  }
}

function openStatus(row: CreativeAssetListItem) {
  const action = creativeAssetGovernanceAction(row.status)
  if (!action) return
  pending.value = { id: row.id, name: row.title, toStatus: action.toStatus, label: action.label }
  form.reason = ''
  statusVisible.value = true
}

async function submitStatus() {
  if (!pending.value) return
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return
  submitting.value = true
  try {
    await changeCreativeAssetStatusApi(pending.value.id, { status: pending.value.toStatus, reason: form.reason.trim() })
    ElMessage.success('已更新')
    statusVisible.value = false
    await loadData()
    if (detailVisible.value && detail.value?.id === pending.value.id) await openDetail(pending.value.id)
  } finally {
    submitting.value = false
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

.audit-title {
  display: flex;
  gap: 8px;
  margin-bottom: 4px;
  font-weight: 600;
}

.pagination-wrapper {
  margin-top: 16px;
}
</style>

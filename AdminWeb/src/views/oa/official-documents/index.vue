<template>
  <div class="page-container">
    <div class="page-header">
      <div class="header-info">
        <h2 class="page-title">公文管理</h2>
        <p class="page-desc">收发文、版次签发与归档传阅</p>
      </div>
    </div>

    <el-card shadow="never">
      <el-form inline @submit.prevent>
        <el-form-item label="关键字">
          <el-input v-model="query.keyword" placeholder="标题 / 文号" clearable style="width: 180px" @keyup.enter="loadData" />
        </el-form-item>
        <el-form-item label="方向">
          <el-select v-model="query.direction" clearable placeholder="全部" style="width: 120px">
            <el-option label="收文" value="INCOMING" />
            <el-option label="发文" value="OUTGOING" />
          </el-select>
        </el-form-item>
        <el-form-item label="状态">
          <el-select v-model="query.status" clearable placeholder="全部" style="width: 120px">
            <el-option label="草稿" value="DRAFT" />
            <el-option label="已签发" value="ISSUED" />
          </el-select>
        </el-form-item>
        <el-form-item label="归档">
          <el-select v-model="query.archiveStatus" clearable placeholder="全部" style="width: 120px">
            <el-option label="未归档" value="NONE" />
            <el-option label="已归档" value="ARCHIVED" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="loadData">查询</el-button>
          <el-button type="success" @click="openCreate">新建公文</el-button>
        </el-form-item>
      </el-form>
      <div style="display:flex;justify-content:flex-end;margin-bottom:8px">
        <GridColumnSetting grid-key="oa-official-documents-index" :columns="columns" @change="columns = $event" />
      </div>
      <el-table :data="rows" v-loading="loading" border>
        <el-table-column v-if="isColVisible('title')" prop="title" label="标题" min-width="200" show-overflow-tooltip />
        <el-table-column v-if="isColVisible('方向')" label="方向" width="80" align="center">
          <template #default="{ row }">
            <el-tag :type="(row as OaOfficialDocumentRow).direction === 'INCOMING' ? 'warning' : 'primary'" effect="light">{{ (row as OaOfficialDocumentRow).direction === 'INCOMING' ? '收文' : '发文' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column v-if="isColVisible('documentNo')" prop="documentNo" label="文号" width="150">
          <template #default="{ row }">{{ (row as OaOfficialDocumentRow).documentNo ?? '—' }}</template>
        </el-table-column>
        <el-table-column v-if="isColVisible('状态')" label="状态" width="90">
          <template #default="{ row }">
            <el-tag :type="(row as OaOfficialDocumentRow).status === 'ISSUED' ? 'success' : 'info'" effect="light">{{ (row as OaOfficialDocumentRow).status === 'ISSUED' ? '已签发' : '草稿' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column v-if="isColVisible('归档')" label="归档" width="90">
          <template #default="{ row }">
            <el-tag :type="(row as OaOfficialDocumentRow).archiveStatus === 'ARCHIVED' ? 'success' : 'info'" effect="light">{{ (row as OaOfficialDocumentRow).archiveStatus === 'ARCHIVED' ? '已归档' : '未归档' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column v-if="isColVisible('签发时间')" label="签发时间" width="170">
          <template #default="{ row }">{{ (row as OaOfficialDocumentRow).issuedAt ? fmtDateTime((row as OaOfficialDocumentRow).issuedAt!) : '—' }}</template>
        </el-table-column>
        <el-table-column label="操作" width="90" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openDetail(row as OaOfficialDocumentRow)">详情</el-button>
          </template>
        </el-table-column>
        <template #empty>
          <ErrorState v-if="loadError" @retry="loadData" />
          <EmptyState v-else description="暂无公文" />
        </template>
      </el-table>
      <PaginationBar
        :page-index="query.pageIndex ?? 1"
        :page-size="query.pageSize ?? 20"
        :total="total"
        @change="handlePageChange"
        @refresh="loadData"
      />
    </el-card>

    <el-drawer v-model="detailVisible" :title="detail?.title ?? '公文详情'" size="620px">
      <template v-if="detail">
        <el-descriptions :column="2" border size="small">
          <el-descriptions-item label="方向">{{ detail.direction === 'INCOMING' ? '收文' : '发文' }}</el-descriptions-item>
          <el-descriptions-item label="文号">{{ detail.documentNo ?? '—' }}</el-descriptions-item>
          <el-descriptions-item label="状态">{{ detail.status === 'ISSUED' ? '已签发' : '草稿' }}</el-descriptions-item>
          <el-descriptions-item label="归档">{{ detail.archiveStatus === 'ARCHIVED' ? '已归档' : '未归档' }}</el-descriptions-item>
        </el-descriptions>

        <div class="section-title">版次记录</div>
        <el-table :data="revisions" border size="small">
          <el-table-column prop="versionNo" label="版次" width="70" align="center" />
          <el-table-column prop="createdAt" label="创建时间" width="170">
            <template #default="{ row }">{{ fmtDateTime((row as OaOfficialRevision).createdAt) }}</template>
          </el-table-column>
          <el-table-column prop="checksum" label="校验码" min-width="120" show-overflow-tooltip />
          <el-table-column label="操作" width="80">
            <template #default="{ row }">
              <el-button link type="primary" @click="previewRevision(row as OaOfficialRevision)">查看</el-button>
            </template>
          </el-table-column>
          <template #empty>
            <EmptyState description="暂无版次记录" />
          </template>
        </el-table>

        <div class="section-title">操作</div>
        <el-space wrap>
          <el-button v-if="detail.status === 'DRAFT'" type="primary" @click="revisionVisible = true">新增版次</el-button>
          <el-button v-if="detail.status === 'DRAFT' && currentRevision" v-permission="'oa.official-document.issue'" type="success" @click="issueVisible = true">签发</el-button>
          <el-button v-if="detail.status === 'ISSUED' && detail.archiveStatus === 'NONE'" v-permission="'oa.official-document.archive'" type="warning" @click="archive">归档</el-button>
          <el-button v-if="detail.status === 'ISSUED' && issuedRevision" @click="circulationVisible = true">发起传阅</el-button>
        </el-space>
      </template>
    </el-drawer>

    <el-dialog v-model="createVisible" title="新建公文" width="480px">
      <el-form label-width="90px">
        <el-form-item label="方向" required>
          <el-radio-group v-model="createForm.direction">
            <el-radio-button value="OUTGOING">发文</el-radio-button>
            <el-radio-button value="INCOMING">收文</el-radio-button>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="标题" required><el-input v-model="createForm.title" maxlength="200" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="createVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="submitCreate">创建</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="revisionVisible" title="新增版次" width="560px">
      <el-form label-width="90px">
        <el-form-item label="公文内容" required>
          <el-input v-model="revisionForm.content" type="textarea" :rows="8" placeholder="版次正文" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="revisionVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="submitRevision">保存版次</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="issueVisible" title="签发公文" width="460px">
      <el-form label-width="90px">
        <el-form-item label="版次">
          <el-select v-model="issueForm.revisionId" style="width: 100%">
            <el-option v-for="item in revisions" :key="item.id" :label="`第 ${item.versionNo} 版`" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="公文号" required><el-input v-model="issueForm.documentNo" maxlength="80" placeholder="如 Hui办发〔2026〕12号" /></el-form-item>
      </el-form>
      <el-alert type="warning" :closable="false" show-icon title="签发后版次冻结，不可再新增版次" style="margin-top: 8px" />
      <template #footer>
        <el-button @click="issueVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="submitIssue">签发</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="circulationVisible" title="发起传阅" width="520px">
      <el-form label-width="90px">
        <el-form-item label="传阅标题"><el-input v-model="circulationForm.title" maxlength="200" placeholder="默认取公文标题" /></el-form-item>
        <el-form-item label="传阅截止">
          <el-date-picker v-model="circulationForm.dueAt" type="datetime" value-format="YYYY-MM-DDTHH:mm:ss" clearable style="width: 100%" />
        </el-form-item>
        <el-form-item label="接收人" required>
          <el-select v-model="circulationForm.recipientUserIds" multiple filterable remote :remote-method="searchEmployees" :loading="employeeLoading" placeholder="搜索员工（可多选，最多 500 人）" style="width: 100%">
            <el-option v-for="item in employeeOptions" :key="item.id" :label="`${item.name}（${item.employeeNo}）`" :value="item.userId" />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="circulationVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="submitCirculation">发起</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="previewVisible" title="版次内容" width="560px">
      <div class="revision-content">{{ previewContent }}</div>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import GridColumnSetting, { type GridColumnItem } from '@/components/common/GridColumnSetting.vue'
import PaginationBar from '@/components/common/PaginationBar.vue'
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import {
  getOfficialDocumentsApi, getOfficialDocumentApi, getOfficialRevisionsApi,
  createOfficialDocumentApi, createOfficialRevisionApi, issueOfficialDocumentApi,
  archiveOfficialDocumentApi, createCirculationApi, newCommandId,
  type OaOfficialDocumentRow, type OaOfficialDocumentQuery,
  type OaOfficialRevision
} from '@/api/oa-admin'
import { getEmployeesApi, type EmployeeItem } from '@/api/internalOrg'
import { fmtDateTime } from '@/views/erp/purchase/shared'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'

const loading = ref(false)
const loadError = ref(false)
const saving = ref(false)
const employeeLoading = ref(false)

const query = reactive<OaOfficialDocumentQuery>({ pageIndex: 1, pageSize: 20 })
const rows = ref<OaOfficialDocumentRow[]>([])
const total = ref(0)

const detailVisible = ref(false)
const detail = ref<OaOfficialDocumentRow | null>(null)
const revisions = ref<OaOfficialRevision[]>([])
const currentRevision = computed(() => revisions.value.length > 0 ? revisions.value[revisions.value.length - 1] : null)
const issuedRevision = computed(() => revisions.value.find(item => item.id === detail.value?.issuedRevisionId) ?? null)

const createVisible = ref(false)
const createForm = reactive({ direction: 'OUTGOING', title: '' })

const revisionVisible = ref(false)
const revisionForm = reactive({ content: '' })

const issueVisible = ref(false)
const issueForm = reactive({ revisionId: '', documentNo: '' })

const circulationVisible = ref(false)
const circulationForm = reactive({ title: '', dueAt: '' as string | null, recipientUserIds: [] as string[] })

const previewVisible = ref(false)
const previewContent = ref('')

const employeeOptions = ref<EmployeeItem[]>([])

function handlePageChange(page: { pageIndex: number; pageSize: number }) {
  query.pageIndex = page.pageIndex
  query.pageSize = page.pageSize
  loadData()
}

async function loadData() {
  loading.value = true
  loadError.value = false
  try {
    const result = await getOfficialDocumentsApi(query)
    rows.value = result.items
    total.value = result.totalCount
  } catch {
    loadError.value = true
    rows.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

function searchEmployees(keyword: string) {
  if (!keyword) return
  employeeLoading.value = true
  getEmployeesApi({ keyword, state: 1, pageIndex: 1, pageSize: 50 }).then(result => {
    employeeOptions.value = result.items
  }).catch(() => {
    employeeOptions.value = []
  }).finally(() => {
    employeeLoading.value = false
  })
}

function openCreate() {
  createForm.direction = 'OUTGOING'
  createForm.title = ''
  createVisible.value = true
}

async function submitCreate() {
  if (!createForm.title.trim()) { ElMessage.warning('公文标题不能为空'); return }
  saving.value = true
  try {
    const id = await createOfficialDocumentApi({ direction: createForm.direction, title: createForm.title })
    ElMessage.success('公文已创建')
    createVisible.value = false
    await loadData()
    const created = await getOfficialDocumentApi(id)
    await openDetail(created)
  } finally {
    saving.value = false
  }
}

async function openDetail(row: OaOfficialDocumentRow) {
  detail.value = await getOfficialDocumentApi(row.id)
  revisions.value = await getOfficialRevisionsApi(row.id)
  detailVisible.value = true
}

function previewRevision(row: OaOfficialRevision) {
  previewContent.value = row.content
  previewVisible.value = true
}

async function submitRevision() {
  if (!detail.value) return
  if (!revisionForm.content.trim()) { ElMessage.warning('公文内容不能为空'); return }
  saving.value = true
  try {
    await createOfficialRevisionApi(detail.value.id, { content: revisionForm.content, expectedRevision: detail.value.revision })
    ElMessage.success('版次已新增')
    revisionVisible.value = false
    revisionForm.content = ''
    detail.value = await getOfficialDocumentApi(detail.value.id)
    revisions.value = await getOfficialRevisionsApi(detail.value.id)
  } finally {
    saving.value = false
  }
}

async function submitIssue() {
  if (!detail.value) return
  if (!issueForm.revisionId) { ElMessage.warning('请选择要签发的版次'); return }
  if (!issueForm.documentNo.trim()) { ElMessage.warning('公文号不能为空'); return }
  saving.value = true
  try {
    await issueOfficialDocumentApi(detail.value.id, { revisionId: issueForm.revisionId, documentNo: issueForm.documentNo, commandId: newCommandId(), expectedRevision: detail.value.revision })
    ElMessage.success('公文已签发')
    issueVisible.value = false
    detail.value = await getOfficialDocumentApi(detail.value.id)
    await loadData()
  } finally {
    saving.value = false
  }
}

async function archive() {
  if (!detail.value) return
  saving.value = true
  try {
    await archiveOfficialDocumentApi(detail.value.id, { commandId: newCommandId(), expectedRevision: detail.value.revision })
    ElMessage.success('公文已归档')
    detail.value = await getOfficialDocumentApi(detail.value.id)
    await loadData()
  } finally {
    saving.value = false
  }
}

async function submitCirculation() {
  if (!detail.value?.issuedRevisionId) return
  if (circulationForm.recipientUserIds.length === 0 || circulationForm.recipientUserIds.length > 500) {
    ElMessage.warning('传阅接收人不能为空且最多 500 人')
    return
  }
  saving.value = true
  try {
    await createCirculationApi(detail.value.id, {
      revisionId: detail.value.issuedRevisionId,
      title: circulationForm.title || null,
      dueAt: circulationForm.dueAt || null,
      recipientUserIds: circulationForm.recipientUserIds
    })
    ElMessage.success('传阅已发起')
    circulationVisible.value = false
    circulationForm.recipientUserIds = []
  } finally {
    saving.value = false
  }
}

const columns = ref<GridColumnItem[]>([
  { prop: 'title', label: '标题', visible: true },
  { prop: '方向', label: '方向', visible: true },
  { prop: 'documentNo', label: '文号', visible: true },
  { prop: '状态', label: '状态', visible: true },
  { prop: '归档', label: '归档', visible: true },
  { prop: '签发时间', label: '签发时间', visible: true },
])

function isColVisible(prop: string): boolean {
  const item = columns.value.find((c: GridColumnItem) => c.prop === prop)
  return item ? item.visible : true
}

onMounted(loadData)
</script>

<style scoped>
.section-title {
  font-weight: 600;
  margin: 16px 0 8px;
}
.revision-content {
  white-space: pre-wrap;
  line-height: 1.6;
  max-height: 400px;
  overflow: auto;
}
</style>

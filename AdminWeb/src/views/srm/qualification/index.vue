<template>
  <div class="page-container">
    <div class="page-header">
      <div class="header-info">
        <h2 class="page-title">供应商资质</h2>
        <p class="page-desc">供应商准入材料的登记与有效期跟踪；撤销与准入批准未开放</p>
      </div>
    </div>

    <el-card shadow="never">
      <el-form inline @submit.prevent>
        <el-form-item label="供应商">
          <el-select
            v-model="query.supplierId"
            filterable
            remote
            clearable
            placeholder="全部"
            style="width: 220px"
            :remote-method="loadFilterSuppliers"
            :loading="filterSupplierLoading"
            @visible-change="onFilterSupplierVisible"
            @change="searchQualifications"
          >
            <el-option v-for="item in filterSuppliers" :key="item.id" :label="supplierLabel(item)" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="有效期">
          <el-select v-model="query.expireState" clearable placeholder="全部" style="width: 120px" @change="searchQualifications">
            <el-option v-for="state in EXPIRE_STATE_OPTIONS" :key="state.value" :label="state.text" :value="state.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="关键字">
          <el-input
            v-model="query.keyword"
            placeholder="名称 / 类别 / 供应商"
            clearable
            style="width: 200px"
            @keyup.enter="searchQualifications"
          />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="searchQualifications">查询</el-button>
          <el-button type="success" @click="openQualificationForm()">登记资质</el-button>
        </el-form-item>
      </el-form>

      <el-table :data="qualifications" v-loading="loading" border>
        <el-table-column prop="supplierName" label="供应商" min-width="150" show-overflow-tooltip>
          <template #default="{ row }">{{ supplierColumnLabel(row as SrmQualification) }}</template>
        </el-table-column>
        <el-table-column prop="category" label="类别" width="130" show-overflow-tooltip />
        <el-table-column prop="name" label="名称" min-width="170" show-overflow-tooltip />
        <el-table-column label="生效日期" width="110">
          <template #default="{ row }">{{ fmtDate((row as SrmQualification).effectiveFrom) }}</template>
        </el-table-column>
        <el-table-column label="有效期至" width="110">
          <template #default="{ row }">{{ fmtDate((row as SrmQualification).validUntil) }}</template>
        </el-table-column>
        <el-table-column label="有效期状态" width="100" align="center">
          <template #default="{ row }">
            <el-tag :type="expireStateTag((row as SrmQualification).expireState)" effect="plain">
              {{ expireStateText((row as SrmQualification).expireState) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="附件" width="70" align="center">
          <template #default="{ row }">{{ (row as SrmQualification).attachmentCount }}</template>
        </el-table-column>
        <el-table-column label="更新时间" width="170">
          <template #default="{ row }">{{ fmtDateTime((row as SrmQualification).updatedAt) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="120" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openDetail(row as SrmQualification)">详情</el-button>
            <el-button link type="primary" @click="openQualificationForm(row as SrmQualification)">编辑</el-button>
          </template>
        </el-table-column>
        <template #empty>
          <ErrorState v-if="loadError" @retry="loadQualifications" />
          <EmptyState
            v-else
            :description="hasFilter ? '没有找到符合条件的资质记录' : '还没有资质记录，点击右上角「登记资质」登记第一条。'"
          />
        </template>
      </el-table>
      <PaginationBar
        :page-index="query.pageIndex ?? 1"
        :page-size="query.pageSize ?? 20"
        :total="total"
        @change="handlePageChange"
        @refresh="loadQualifications"
      />
    </el-card>

    <el-dialog v-model="formVisible" :title="form.id ? '编辑资质' : '登记资质'" width="560px" :close-on-click-modal="false" @closed="formRef?.clearValidate()">
      <el-form ref="formRef" :model="form" :rules="formRules" label-width="90px">
        <el-form-item label="供应商" prop="supplierId">
          <el-select
            v-model="form.supplierId"
            filterable
            remote
            placeholder="输入供应商编码或名称搜索"
            style="width: 100%"
            :remote-method="loadFormSuppliers"
            :loading="formSupplierLoading"
            :disabled="!!form.id"
            @visible-change="onFormSupplierVisible"
          >
            <el-option v-for="item in formSuppliers" :key="item.id" :label="supplierLabel(item)" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="类别" prop="category">
          <el-input v-model="form.category" maxlength="50" show-word-limit placeholder="如：营业执照 / 体系认证 / 准入材料" />
        </el-form-item>
        <el-form-item label="名称" prop="name">
          <el-input v-model="form.name" maxlength="200" show-word-limit placeholder="同一供应商下唯一" />
        </el-form-item>
        <el-form-item label="生效日期" prop="effectiveFrom">
          <el-date-picker v-model="form.effectiveFrom" type="date" value-format="YYYY-MM-DD" style="width: 100%" />
        </el-form-item>
        <el-form-item label="有效期至" prop="validUntil">
          <el-date-picker v-model="form.validUntil" type="date" value-format="YYYY-MM-DD" placeholder="留空表示长期有效" style="width: 100%" />
        </el-form-item>
        <el-form-item label="备注" prop="remark">
          <el-input v-model="form.remark" type="textarea" :rows="3" maxlength="500" show-word-limit />
        </el-form-item>
        <el-form-item v-if="form.id && attachmentCount > 0">
          <span class="attachment-hint">已有 {{ attachmentCount }} 个附件，保存后原样保留。</span>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="formVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="saveQualification">保存</el-button>
      </template>
    </el-dialog>

    <el-drawer v-model="detailVisible" title="资质详情" size="640px">
      <el-skeleton v-if="detailLoading && !qualificationDetail" :rows="6" animated />
      <ErrorState
        v-else-if="!qualificationDetail && detailNotFound"
        :show-retry="false"
        description="这条资质记录无法查看，可能已不在你的数据范围内。"
      />
      <ErrorState v-else-if="!qualificationDetail" description="资质详情加载失败" @retry="reloadDetail" />
      <div v-else v-loading="detailLoading">
        <el-descriptions :column="1" border>
          <el-descriptions-item label="供应商">{{ qualificationDetail.supplierName }}（{{ qualificationDetail.supplierCode }}）</el-descriptions-item>
          <el-descriptions-item label="类别">{{ qualificationDetail.category }}</el-descriptions-item>
          <el-descriptions-item label="名称">{{ qualificationDetail.name }}</el-descriptions-item>
          <el-descriptions-item label="生效日期">{{ fmtDate(qualificationDetail.effectiveFrom) }}</el-descriptions-item>
          <el-descriptions-item label="有效期至">{{ fmtDate(qualificationDetail.validUntil) }}</el-descriptions-item>
          <el-descriptions-item label="有效期状态">
            <el-tag :type="expireStateTag(qualificationDetail.expireState)" effect="plain">
              {{ expireStateText(qualificationDetail.expireState) }}
            </el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="备注">
            <span class="remark-text">{{ qualificationDetail.remark || '—' }}</span>
          </el-descriptions-item>
          <el-descriptions-item label="登记人">{{ qualificationDetail.createdByName || '—' }}</el-descriptions-item>
          <el-descriptions-item label="创建时间">{{ fmtDateTime(qualificationDetail.createdAt) }}</el-descriptions-item>
          <el-descriptions-item label="更新时间">{{ fmtDateTime(qualificationDetail.updatedAt) }}</el-descriptions-item>
        </el-descriptions>

        <div class="section-header">
          <span class="section-title">附件</span>
          <span class="section-subtitle">登记时的文件快照，只读</span>
        </div>
        <div v-if="qualificationDetail.attachments.length > 0" class="attachment-list">
          <div v-for="(attachment, index) in qualificationDetail.attachments" :key="attachment.fileId" class="attachment-row">
            <span class="attachment-index">{{ index + 1 }}</span>
            <span class="attachment-name">{{ attachment.fileName }}</span>
            <span class="attachment-size">{{ fmtFileSize(attachment.fileSize) }}</span>
          </div>
        </div>
        <EmptyState v-else description="该资质记录还没有附件。" />
      </div>
      <template v-if="qualificationDetail" #footer>
        <el-button plain @click="openQualificationForm(qualificationDetail)">编辑</el-button>
      </template>
    </el-drawer>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import type { FormInstance, FormRules } from 'element-plus'
import { ElMessage } from 'element-plus'
import PaginationBar from '@/components/common/PaginationBar.vue'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'
import { fmtDate, fmtDateTime } from '@/views/erp/purchase/shared'
import {
  getSrmSupplierOptionsApi, getSrmQualificationsApi, getSrmQualificationApi, saveSrmQualificationApi, newCommandId,
  type SrmAttachmentInput, type SrmExpireState, type SrmQualification, type SrmQualificationDetail,
  type SrmQualificationQuery, type SrmSupplierOption
} from '@/api/srm'

const EXPIRE_STATE_TEXT: Record<SrmExpireState, string> = {
  valid: '有效',
  expiring: '临期',
  expired: '已过期',
  none: '长期有效'
}

const EXPIRE_STATE_TAG: Record<SrmExpireState, 'success' | 'warning' | 'danger' | 'info'> = {
  valid: 'success',
  expiring: 'warning',
  expired: 'danger',
  none: 'info'
}

const EXPIRE_STATE_OPTIONS: Array<{ value: SrmExpireState; text: string }> = [
  { value: 'valid', text: '有效' },
  { value: 'expiring', text: '临期' },
  { value: 'expired', text: '已过期' },
  { value: 'none', text: '长期有效' }
]

function expireStateText(state: string): string {
  return EXPIRE_STATE_TEXT[state as SrmExpireState] ?? state
}

function expireStateTag(state: string): 'success' | 'warning' | 'danger' | 'info' {
  return EXPIRE_STATE_TAG[state as SrmExpireState] ?? 'info'
}

const query = reactive<SrmQualificationQuery>({ pageIndex: 1, pageSize: 20 })
const qualifications = ref<SrmQualification[]>([])
const total = ref(0)
const loading = ref(false)
const loadError = ref(false)
const hasFilter = computed(() => Boolean(query.supplierId || query.keyword || query.expireState))

const filterSuppliers = ref<SrmSupplierOption[]>([])
const filterSupplierLoading = ref(false)
const formSuppliers = ref<SrmSupplierOption[]>([])
const formSupplierLoading = ref(false)

const formVisible = ref(false)
const saving = ref(false)
const formRef = ref<FormInstance>()
const form = reactive({
  id: null as string | null,
  expectedRevision: 0,
  supplierId: '',
  category: '',
  name: '',
  effectiveFrom: '',
  validUntil: null as string | null,
  remark: ''
})
const formRules: FormRules = {
  supplierId: [{ required: true, message: '请选择供应商', trigger: 'change' }],
  category: [
    { required: true, whitespace: true, message: '请填写类别', trigger: 'blur' },
    { max: 50, message: '类别最长 50 字', trigger: 'blur' }
  ],
  name: [
    { required: true, whitespace: true, message: '请填写名称', trigger: 'blur' },
    { max: 200, message: '名称最长 200 字', trigger: 'blur' }
  ],
  effectiveFrom: [{ required: true, message: '请选择生效日期', trigger: 'change' }],
  validUntil: [
    {
      validator: (_rule, value: string | null, callback) => {
        if (value && form.effectiveFrom && value < form.effectiveFrom) {
          callback(new Error('有效期至不能早于生效日期'))
          return
        }
        callback()
      },
      trigger: 'change'
    }
  ]
}

// 编辑保存按快照原样回传附件：save 端全量替换，不传会清空
let editAttachments: SrmAttachmentInput[] = []
const attachmentCount = ref(0)
// 同一提交重试复用同 commandId，内容变更后换新命令
let saveCommandId = newCommandId()
let lastSaveFingerprint = ''

const detailVisible = ref(false)
const detailLoading = ref(false)
const detailNotFound = ref(false)
const qualificationDetail = ref<SrmQualificationDetail | null>(null)
let detailTicket = 0
let activeQualificationId = ''

function supplierLabel(item: SrmSupplierOption): string {
  return item.code ? `${item.name}（${item.code}）` : item.name
}

function supplierColumnLabel(row: SrmQualification): string {
  return row.supplierCode ? `${row.supplierName}（${row.supplierCode}）` : row.supplierName
}

function searchQualifications() {
  query.pageIndex = 1
  loadQualifications()
}

async function loadQualifications() {
  loading.value = true
  loadError.value = false
  try {
    const result = await getSrmQualificationsApi({
      pageIndex: query.pageIndex,
      pageSize: query.pageSize,
      supplierId: query.supplierId || undefined,
      keyword: query.keyword?.trim() || undefined,
      expireState: query.expireState || undefined
    })
    qualifications.value = result.items
    total.value = result.totalCount
  } catch {
    qualifications.value = []
    total.value = 0
    loadError.value = true
  } finally {
    loading.value = false
  }
}

function handlePageChange(page: { pageIndex: number; pageSize: number }) {
  query.pageIndex = page.pageIndex
  query.pageSize = page.pageSize
  loadQualifications()
}

async function loadFilterSuppliers(keyword: string) {
  filterSupplierLoading.value = true
  try {
    filterSuppliers.value = await getSrmSupplierOptionsApi(keyword.trim() || undefined)
  } catch {
    filterSuppliers.value = []
  } finally {
    filterSupplierLoading.value = false
  }
}

function onFilterSupplierVisible(visible: boolean) {
  if (visible && filterSuppliers.value.length === 0) loadFilterSuppliers('')
}

async function loadFormSuppliers(keyword: string) {
  formSupplierLoading.value = true
  try {
    formSuppliers.value = await getSrmSupplierOptionsApi(keyword.trim() || undefined)
  } catch {
    formSuppliers.value = []
  } finally {
    formSupplierLoading.value = false
  }
}

function onFormSupplierVisible(visible: boolean) {
  if (visible && formSuppliers.value.length === 0) loadFormSuppliers('')
}

async function openQualificationForm(row?: SrmQualification) {
  detailVisible.value = false
  formRef.value?.clearValidate()
  saveCommandId = newCommandId()
  lastSaveFingerprint = ''
  editAttachments = []
  attachmentCount.value = 0
  if (row) {
    form.id = row.id
    form.expectedRevision = row.revision
    form.supplierId = row.supplierId
    form.category = row.category
    form.name = row.name
    form.effectiveFrom = row.effectiveFrom.slice(0, 10)
    form.validUntil = row.validUntil ? row.validUntil.slice(0, 10) : null
    form.remark = row.remark ?? ''
    formSuppliers.value = [{ id: row.supplierId, code: row.supplierCode, name: row.supplierName }]
    formVisible.value = true
    // 列表行不含附件快照，编辑前回查详情，避免保存时清空附件
    try {
      const detail = await getSrmQualificationApi(row.id)
      editAttachments = detail.attachments.map(attachment => ({ fileId: attachment.fileId, sortOrder: attachment.sortOrder }))
      attachmentCount.value = editAttachments.length
    } catch {
      // 详情加载失败由拦截器提示；附件快照缺失时保存会被服务端按全量替换处理
    }
  } else {
    form.id = null
    form.expectedRevision = 0
    form.supplierId = ''
    form.category = ''
    form.name = ''
    form.effectiveFrom = ''
    form.validUntil = null
    form.remark = ''
    formVisible.value = true
    loadFormSuppliers('')
  }
}

async function saveQualification() {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return
  const category = form.category.trim()
  const name = form.name.trim()
  const effectiveFrom = form.effectiveFrom
  const validUntil = form.validUntil || null
  const remark = form.remark.trim() || null
  const fingerprint = `${form.id ?? 'new'}|${form.supplierId}|${category}|${name}|${effectiveFrom}|${validUntil ?? ''}|${remark ?? ''}`
  if (fingerprint !== lastSaveFingerprint) {
    saveCommandId = newCommandId()
    lastSaveFingerprint = fingerprint
  }
  saving.value = true
  try {
    const result = await saveSrmQualificationApi({
      id: form.id,
      commandId: saveCommandId,
      expectedRevision: form.id ? form.expectedRevision : 0,
      supplierId: form.supplierId,
      category,
      name,
      effectiveFrom,
      validUntil,
      remark,
      attachments: form.id ? editAttachments : null
    })
    if (form.id) {
      const row = qualifications.value.find(item => item.id === form.id)
      if (row) {
        row.revision = result.revision
        row.category = category
        row.name = name
        row.effectiveFrom = effectiveFrom
        row.validUntil = validUntil
        row.remark = remark
      }
    }
    ElMessage.success(result.replayed ? '该保存命令此前已生效，未重复写入' : '资质已保存')
    formVisible.value = false
    await loadQualifications()
  } finally {
    saving.value = false
  }
}

function openDetail(row: SrmQualification) {
  activeQualificationId = row.id
  qualificationDetail.value = null
  detailNotFound.value = false
  detailVisible.value = true
  reloadDetail()
}

async function reloadDetail() {
  const qualificationId = activeQualificationId
  if (!qualificationId) return
  const ticket = ++detailTicket
  detailLoading.value = true
  try {
    const result = await getSrmQualificationApi(qualificationId)
    if (ticket !== detailTicket) return
    qualificationDetail.value = result
  } catch (error) {
    if (ticket !== detailTicket) return
    qualificationDetail.value = null
    if ((error as { response?: { status?: number } })?.response?.status === 404) {
      detailNotFound.value = true
    }
  } finally {
    if (ticket === detailTicket) detailLoading.value = false
  }
}

function fmtFileSize(size: number): string {
  if (size < 1024) return `${size} B`
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`
  return `${(size / 1024 / 1024).toFixed(1)} MB`
}

onMounted(loadQualifications)
</script>

<style scoped>
.section-header {
  display: flex;
  align-items: baseline;
  gap: 8px;
  margin: 20px 0 12px;
}

.section-title {
  font-size: 16px;
  font-weight: 600;
}

.section-subtitle {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.attachment-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.attachment-row {
  display: flex;
  align-items: baseline;
  gap: 8px;
  font-size: 13px;
  padding: 4px 8px;
  background: var(--el-fill-color-light);
  border-radius: 4px;
}

.attachment-index {
  color: var(--el-text-color-secondary);
  flex-shrink: 0;
}

.attachment-name {
  color: var(--el-text-color-regular);
  word-break: break-all;
}

.attachment-size {
  color: var(--el-text-color-secondary);
  margin-left: auto;
  flex-shrink: 0;
}

.attachment-hint {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.remark-text {
  white-space: pre-wrap;
  word-break: break-word;
}
</style>

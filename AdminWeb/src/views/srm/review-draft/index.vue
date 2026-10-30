<template>
  <div class="page-container">
    <div class="page-header">
      <div class="header-info">
        <h2 class="page-title">供应商评审草稿</h2>
        <p class="page-desc">每家供应商一条内部评审草稿；草稿意见不是准入批准</p>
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
            @change="searchDrafts"
          >
            <el-option v-for="item in filterSuppliers" :key="item.id" :label="supplierLabel(item)" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="关键字">
          <el-input
            v-model="query.keyword"
            placeholder="评审内容 / 供应商"
            clearable
            style="width: 200px"
            @keyup.enter="searchDrafts"
          />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="searchDrafts">查询</el-button>
          <el-button type="success" @click="openDraftForm()">新建草稿</el-button>
        </el-form-item>
      </el-form>

      <el-table :data="drafts" v-loading="loading" border>
        <el-table-column prop="supplierName" label="供应商" min-width="160" show-overflow-tooltip>
          <template #default="{ row }">{{ supplierColumnLabel(row as SrmReviewDraft) }}</template>
        </el-table-column>
        <el-table-column prop="summary" label="评审内容" min-width="240" show-overflow-tooltip />
        <el-table-column label="结论" width="100" align="center">
          <template #default="{ row }">
            <el-tag :type="conclusionTag((row as SrmReviewDraft).conclusion)" effect="plain">
              {{ conclusionText((row as SrmReviewDraft).conclusion) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="评审人" width="100">
          <template #default="{ row }">{{ (row as SrmReviewDraft).reviewerName || '—' }}</template>
        </el-table-column>
        <el-table-column label="更新时间" width="170">
          <template #default="{ row }">{{ fmtDateTime((row as SrmReviewDraft).updatedAt) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="120" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openDetail(row as SrmReviewDraft)">详情</el-button>
            <el-button link type="primary" @click="openDraftForm(row as SrmReviewDraft)">编辑</el-button>
          </template>
        </el-table-column>
        <template #empty>
          <ErrorState v-if="loadError" @retry="loadDrafts" />
          <EmptyState
            v-else
            :description="query.supplierId || query.keyword ? '没有找到符合条件的评审草稿' : '还没有评审草稿，点击右上角「新建草稿」起草第一条。'"
          />
        </template>
      </el-table>
      <PaginationBar
        :page-index="query.pageIndex ?? 1"
        :page-size="query.pageSize ?? 20"
        :total="total"
        @change="handlePageChange"
        @refresh="loadDrafts"
      />
    </el-card>

    <el-dialog v-model="formVisible" :title="form.id ? '编辑评审草稿' : '新建评审草稿'" width="560px" :close-on-click-modal="false" @closed="formRef?.clearValidate()">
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
        <el-form-item label="评审内容" prop="summary">
          <el-input v-model="form.summary" type="textarea" :rows="5" maxlength="2000" show-word-limit placeholder="评审过程、材料核对情况与意见" />
        </el-form-item>
        <el-form-item label="结论" prop="conclusion">
          <!-- 空串=未定，提交时归一为 null -->
          <el-radio-group v-model="form.conclusion">
            <el-radio value="">未定</el-radio>
            <el-radio value="approved">拟通过</el-radio>
            <el-radio value="rejected">拟驳回</el-radio>
          </el-radio-group>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="formVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="saveDraft">保存</el-button>
      </template>
    </el-dialog>

    <el-drawer v-model="detailVisible" title="评审草稿详情" size="560px">
      <el-skeleton v-if="detailLoading && !draftDetail" :rows="4" animated />
      <ErrorState
        v-else-if="!draftDetail && detailNotFound"
        :show-retry="false"
        description="这条评审草稿无法查看，可能已不在你的数据范围内。"
      />
      <ErrorState v-else-if="!draftDetail" description="评审草稿加载失败" @retry="reloadDetail" />
      <div v-else v-loading="detailLoading">
        <el-descriptions :column="1" border>
          <el-descriptions-item label="供应商">{{ draftDetail.supplierName }}（{{ draftDetail.supplierCode }}）</el-descriptions-item>
          <el-descriptions-item label="结论">
            <el-tag :type="conclusionTag(draftDetail.conclusion)" effect="plain">
              {{ conclusionText(draftDetail.conclusion) }}
            </el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="评审人">{{ draftDetail.reviewerName || '—' }}</el-descriptions-item>
          <el-descriptions-item label="创建时间">{{ fmtDateTime(draftDetail.createdAt) }}</el-descriptions-item>
          <el-descriptions-item label="更新时间">{{ fmtDateTime(draftDetail.updatedAt) }}</el-descriptions-item>
          <el-descriptions-item label="评审内容">
            <span class="summary-text">{{ draftDetail.summary }}</span>
          </el-descriptions-item>
        </el-descriptions>
      </div>
      <template v-if="draftDetail" #footer>
        <el-button plain @click="openDraftForm(draftDetail)">编辑</el-button>
      </template>
    </el-drawer>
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
  getSrmSupplierOptionsApi, getSrmReviewDraftsApi, getSrmReviewDraftApi, saveSrmReviewDraftApi,
  type SrmReviewDraft, type SrmReviewDraftQuery, type SrmSupplierOption
} from '@/api/srm'

function conclusionText(conclusion?: string | null): string {
  if (conclusion === 'approved') return '拟通过'
  if (conclusion === 'rejected') return '拟驳回'
  return '未定'
}

function conclusionTag(conclusion?: string | null): 'success' | 'danger' | 'info' {
  if (conclusion === 'approved') return 'success'
  if (conclusion === 'rejected') return 'danger'
  return 'info'
}

const query = reactive<SrmReviewDraftQuery>({ pageIndex: 1, pageSize: 20 })
const drafts = ref<SrmReviewDraft[]>([])
const total = ref(0)
const loading = ref(false)
const loadError = ref(false)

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
  summary: '',
  conclusion: ''
})
const formRules: FormRules = {
  supplierId: [{ required: true, message: '请选择供应商', trigger: 'change' }],
  summary: [
    { required: true, whitespace: true, message: '请填写评审内容', trigger: 'blur' },
    { max: 2000, message: '评审内容最长 2000 字', trigger: 'blur' }
  ]
}

const detailVisible = ref(false)
const detailLoading = ref(false)
const detailNotFound = ref(false)
const draftDetail = ref<SrmReviewDraft | null>(null)
let detailTicket = 0
let activeDraftId = ''

function supplierLabel(item: SrmSupplierOption): string {
  return item.code ? `${item.name}（${item.code}）` : item.name
}

function supplierColumnLabel(row: SrmReviewDraft): string {
  return row.supplierCode ? `${row.supplierName}（${row.supplierCode}）` : row.supplierName
}

function searchDrafts() {
  query.pageIndex = 1
  loadDrafts()
}

async function loadDrafts() {
  loading.value = true
  loadError.value = false
  try {
    const result = await getSrmReviewDraftsApi({
      pageIndex: query.pageIndex,
      pageSize: query.pageSize,
      supplierId: query.supplierId || undefined,
      keyword: query.keyword?.trim() || undefined
    })
    drafts.value = result.items
    total.value = result.totalCount
  } catch {
    drafts.value = []
    total.value = 0
    loadError.value = true
  } finally {
    loading.value = false
  }
}

function handlePageChange(page: { pageIndex: number; pageSize: number }) {
  query.pageIndex = page.pageIndex
  query.pageSize = page.pageSize
  loadDrafts()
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

function openDraftForm(row?: SrmReviewDraft) {
  detailVisible.value = false
  formRef.value?.clearValidate()
  form.id = row?.id ?? null
  form.expectedRevision = row?.revision ?? 0
  form.supplierId = row?.supplierId ?? ''
  form.summary = row?.summary ?? ''
  form.conclusion = row?.conclusion ?? ''
  if (row) {
    formSuppliers.value = [{ id: row.supplierId, code: row.supplierCode, name: row.supplierName }]
  } else {
    formSuppliers.value = []
    loadFormSuppliers('')
  }
  formVisible.value = true
}

async function saveDraft() {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return
  saving.value = true
  try {
    const saved = await saveSrmReviewDraftApi({
      id: form.id,
      supplierId: form.supplierId,
      summary: form.summary.trim(),
      conclusion: form.conclusion || null,
      expectedRevision: form.id ? form.expectedRevision : 0
    })
    if (form.id) {
      const row = drafts.value.find(item => item.id === form.id)
      if (row) {
        row.revision = saved.revision
        row.summary = saved.summary
        row.conclusion = saved.conclusion
        row.updatedAt = saved.updatedAt
      }
    }
    ElMessage.success('评审草稿已保存')
    formVisible.value = false
    await loadDrafts()
  } finally {
    saving.value = false
  }
}

function openDetail(row: SrmReviewDraft) {
  activeDraftId = row.id
  draftDetail.value = null
  detailNotFound.value = false
  detailVisible.value = true
  reloadDetail()
}

async function reloadDetail() {
  const draftId = activeDraftId
  if (!draftId) return
  const ticket = ++detailTicket
  detailLoading.value = true
  try {
    const result = await getSrmReviewDraftApi(draftId)
    if (ticket !== detailTicket) return
    draftDetail.value = result
  } catch (error) {
    if (ticket !== detailTicket) return
    draftDetail.value = null
    if ((error as { response?: { status?: number } })?.response?.status === 404) {
      detailNotFound.value = true
    }
  } finally {
    if (ticket === detailTicket) detailLoading.value = false
  }
}

onMounted(loadDrafts)
</script>

<style scoped>
.summary-text {
  white-space: pre-wrap;
  word-break: break-word;
}
</style>

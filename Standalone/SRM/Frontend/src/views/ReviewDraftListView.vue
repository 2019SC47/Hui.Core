<template>
  <div class="page">
    <div class="page-head">
      <div>
        <h2 class="page-title">内部评审草稿</h2>
        <p class="page-desc">准入评审意见草稿，每供应商一条；结论为草稿意见，非准入批准</p>
      </div>
      <el-button type="primary" @click="openCreate">新建草稿</el-button>
    </div>

    <div class="filter-bar">
      <el-select
        v-model="query.supplierId"
        clearable
        filterable
        remote
        :remote-method="searchSuppliers"
        :loading="supplierLoading"
        placeholder="供应商（全部）"
        style="width: 220px"
        @change="reload"
      >
        <el-option v-for="item in suppliers" :key="item.id" :value="item.id" :label="`${item.code} ${item.name}`" />
      </el-select>
      <el-input
        v-model="keywordInput"
        placeholder="内容 / 供应商"
        style="width: 220px"
        clearable
        @keyup.enter="reload"
        @clear="reload"
      >
        <template #append>
          <el-button @click="reload">搜索</el-button>
        </template>
      </el-input>
    </div>

    <el-table v-loading="loading" :data="rows" class="page-table">
      <el-table-column label="供应商" min-width="200">
        <template #default="{ row }">
          <div class="cell-supplier">
            <span class="cell-supplier-code">{{ row.supplierCode }}</span>
            <span>{{ row.supplierName }}</span>
          </div>
        </template>
      </el-table-column>
      <el-table-column prop="summary" label="评审内容" min-width="280" show-overflow-tooltip />
      <el-table-column label="结论" width="96">
        <template #default="{ row }">
          <el-tag v-if="row.conclusion" :type="row.conclusion === 'approved' ? 'success' : 'danger'" size="small" disable-transitions>
            {{ row.conclusion === 'approved' ? '建议准入' : '建议拒绝' }}
          </el-tag>
          <span v-else class="cell-muted">未定</span>
        </template>
      </el-table-column>
      <el-table-column label="评审人" width="110">
        <template #default="{ row }">{{ row.reviewerName ?? '—' }}</template>
      </el-table-column>
      <el-table-column label="更新时间" width="110">
        <template #default="{ row }">
          <span class="cell-date">{{ formatDate(row.updatedAt ?? row.createdAt) }}</span>
        </template>
      </el-table-column>
      <el-table-column label="" width="80" align="right">
        <template #default="{ row }">
          <el-button text type="primary" size="small" @click="openEdit(row)">编辑</el-button>
        </template>
      </el-table-column>
    </el-table>

    <StateBlock v-if="!loading && rows.length === 0" state="empty" :description="errorText || '暂无评审草稿'" @retry="load" />

    <el-pagination
      v-model:current-page="query.pageIndex"
      :page-size="query.pageSize"
      :total="total"
      layout="total, prev, pager, next"
      class="page-pagination"
      @current-change="load"
    />

    <el-dialog
      v-model="dialogVisible"
      :title="draftForm.id ? '编辑评审草稿' : '新建评审草稿'"
      width="640px"
      :close-on-click-modal="false"
      @closed="resetForm"
    >
      <el-form ref="draftFormRef" :model="draftForm" :rules="draftRules" label-width="88px" :disabled="submitting">
        <el-form-item label="供应商" prop="supplierId">
          <el-select
            v-model="draftForm.supplierId"
            filterable
            remote
            :remote-method="searchSuppliers"
            :loading="supplierLoading"
            :disabled="Boolean(draftForm.id)"
            placeholder="输入编码或名称搜索"
            style="width: 100%"
          >
            <el-option v-for="item in suppliers" :key="item.id" :value="item.id" :label="`${item.code} ${item.name}`" />
          </el-select>
        </el-form-item>
        <el-form-item label="评审内容" prop="summary">
          <el-input v-model="draftForm.summary" type="textarea" :rows="4" maxlength="2000" show-word-limit />
        </el-form-item>
        <el-form-item label="结论" prop="conclusion">
          <el-select v-model="draftForm.conclusion" clearable placeholder="草稿意见（可留空）" style="width: 100%">
            <el-option label="建议准入" value="approved" />
            <el-option label="建议拒绝" value="rejected" />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button :disabled="submitting" @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="handleSubmit">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import { ApiError } from '../api/client'
import {
  getReviewDraftsApi,
  getSupplierOptionsApi,
  saveReviewDraftApi,
  type ReviewDraft,
  type SupplierOption
} from '../api/srm'
import StateBlock from '../components/StateBlock.vue'

const loading = ref(false)
const rows = ref<ReviewDraft[]>([])
const total = ref(0)
const errorText = ref('')

const query = ref({ supplierId: '', pageIndex: 1, pageSize: 20 })
const keywordInput = ref('')

const suppliers = ref<SupplierOption[]>([])
const supplierLoading = ref(false)

const dialogVisible = ref(false)
const submitting = ref(false)
const draftFormRef = ref<FormInstance>()
const draftForm = ref({ id: '', supplierId: '', summary: '', conclusion: '' as 'approved' | 'rejected' | '', expectedRevision: 0 })

const draftRules: FormRules = {
  supplierId: [{ required: true, message: '请选择供应商', trigger: 'change' }],
  summary: [{ required: true, message: '请填写评审内容', trigger: 'blur' }]
}

function formatDate(value: string | null | undefined): string {
  return value ? value.slice(0, 10) : ''
}

async function searchSuppliers(keyword: string): Promise<void> {
  supplierLoading.value = true
  try {
    suppliers.value = await getSupplierOptionsApi(keyword || undefined)
  } catch (error) {
    ElMessage.error(error instanceof ApiError ? error.message : '供应商列表加载失败')
  } finally {
    supplierLoading.value = false
  }
}

async function load(): Promise<void> {
  loading.value = true
  errorText.value = ''
  try {
    const page = await getReviewDraftsApi({
      supplierId: query.value.supplierId || undefined,
      keyword: keywordInput.value.trim() || undefined,
      pageIndex: query.value.pageIndex,
      pageSize: query.value.pageSize
    })
    rows.value = page.items
    total.value = page.totalCount
  } catch (error) {
    rows.value = []
    total.value = 0
    errorText.value = error instanceof ApiError ? error.message : '加载失败，请检查网络后重试。'
  } finally {
    loading.value = false
  }
}

function reload(): void {
  query.value.pageIndex = 1
  void load()
}

function openCreate(): void {
  draftForm.value = { id: '', supplierId: '', summary: '', conclusion: '', expectedRevision: 0 }
  dialogVisible.value = true
  void searchSuppliers('')
}

function openEdit(row: ReviewDraft): void {
  draftForm.value = {
    id: row.id,
    supplierId: row.supplierId,
    summary: row.summary,
    conclusion: row.conclusion ?? '',
    expectedRevision: row.revision
  }
  suppliers.value = [{ id: row.supplierId, code: row.supplierCode, name: row.supplierName }]
  dialogVisible.value = true
}

function resetForm(): void {
  draftForm.value = { id: '', supplierId: '', summary: '', conclusion: '', expectedRevision: 0 }
  draftFormRef.value?.clearValidate()
}

async function handleSubmit(): Promise<void> {
  const valid = await draftFormRef.value?.validate().catch(() => false)
  if (!valid) return
  submitting.value = true
  try {
    await saveReviewDraftApi({
      id: draftForm.value.id || undefined,
      supplierId: draftForm.value.supplierId,
      summary: draftForm.value.summary.trim(),
      conclusion: draftForm.value.conclusion || null,
      expectedRevision: draftForm.value.expectedRevision
    })
    ElMessage.success('草稿已保存')
    dialogVisible.value = false
    void load()
  } catch (error) {
    ElMessage.error(error instanceof ApiError ? error.message : '保存失败，请稍后重试')
  } finally {
    submitting.value = false
  }
}

onMounted(() => {
  void load()
  void searchSuppliers('')
})
</script>

<style scoped>
.page-head { display: flex; align-items: flex-start; justify-content: space-between; margin-bottom: 16px; }
.page-title { margin: 0 0 2px; font-size: 20px; font-weight: 600; color: #263446; }
.page-desc { margin: 0; font-size: 13px; color: #7b8a9c; }
.filter-bar { display: flex; gap: 12px; margin-bottom: 12px; flex-wrap: wrap; }
.page-table { background: #fff; border-radius: 6px; }
.cell-supplier { display: flex; flex-direction: column; }
.cell-supplier-code { font-size: 12px; color: #7b8a9c; }
.cell-date { font-size: 13px; color: #4a5a6c; }
.cell-muted { font-size: 13px; color: #9aa8b8; }
.page-pagination { margin-top: 16px; justify-content: flex-end; }
</style>

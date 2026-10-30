<template>
  <div class="page">
    <div class="page-head">
      <div>
        <h2 class="page-title">供应商资质</h2>
        <p class="page-desc">资质与准入材料登记、有效期跟踪</p>
      </div>
      <el-button type="primary" @click="openCreate">登记资质</el-button>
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
      <el-select v-model="query.expireState" clearable placeholder="有效期状态" style="width: 140px" @change="reload">
        <el-option label="有效" value="valid" />
        <el-option label="临期" value="expiring" />
        <el-option label="已过期" value="expired" />
        <el-option label="长期有效" value="none" />
      </el-select>
      <el-input
        v-model="keywordInput"
        placeholder="名称 / 类别 / 供应商"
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
      <el-table-column prop="category" label="类别" width="120" />
      <el-table-column prop="name" label="名称" min-width="180" show-overflow-tooltip />
      <el-table-column label="有效期" width="200">
        <template #default="{ row }">
          <span class="cell-date">{{ formatDate(row.effectiveFrom) }} 起</span>
          <span v-if="row.validUntil" class="cell-date">～ {{ formatDate(row.validUntil) }}</span>
          <span v-else class="cell-date">长期</span>
        </template>
      </el-table-column>
      <el-table-column label="状态" width="90">
        <template #default="{ row }">
          <ExpireStateTag :value="row.expireState" />
        </template>
      </el-table-column>
      <el-table-column prop="attachmentCount" label="附件" width="64" align="center" />
      <el-table-column label="更新时间" width="110">
        <template #default="{ row }">
          <span class="cell-date">{{ formatDate(row.updatedAt ?? row.createdAt) }}</span>
        </template>
      </el-table-column>
      <el-table-column label="" width="80" align="right">
        <template #default="{ row }">
          <el-button text type="primary" size="small" @click="goDetail(row)">详情</el-button>
        </template>
      </el-table-column>
    </el-table>

    <StateBlock
      v-if="!loading && rows.length === 0"
      :state="stateKind"
      :description="stateDescription"
      @retry="load"
    />

    <el-pagination
      v-model:current-page="query.pageIndex"
      :page-size="query.pageSize"
      :total="total"
      layout="total, prev, pager, next"
      class="page-pagination"
      @current-change="load"
    />

    <QualificationFormDialog v-model:visible="dialogVisible" :editing="editing" @saved="load" />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { ApiError } from '../api/client'
import {
  getQualificationsApi,
  getSupplierOptionsApi,
  type Qualification,
  type SupplierOption
} from '../api/srm'
import ExpireStateTag from '../components/ExpireStateTag.vue'
import StateBlock from '../components/StateBlock.vue'
import QualificationFormDialog from '../components/QualificationFormDialog.vue'

const router = useRouter()

const loading = ref(false)
const rows = ref<Qualification[]>([])
const total = ref(0)
const errorText = ref('')
const forbidden = ref(false)

const query = ref({ supplierId: '', expireState: '', pageIndex: 1, pageSize: 20 })
const keywordInput = ref('')

const suppliers = ref<SupplierOption[]>([])
const supplierLoading = ref(false)

const dialogVisible = ref(false)
const editing = ref<Qualification | null>(null)

const stateKind = computed(() => (forbidden.value ? 'forbidden' : 'empty'))
const stateDescription = computed(() =>
  forbidden.value ? errorText.value : errorText.value || '暂无资质记录'
)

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
  forbidden.value = false
  try {
    const page = await getQualificationsApi({
      supplierId: query.value.supplierId || undefined,
      keyword: keywordInput.value.trim() || undefined,
      expireState: query.value.expireState || undefined,
      pageIndex: query.value.pageIndex,
      pageSize: query.value.pageSize
    })
    rows.value = page.items
    total.value = page.totalCount
  } catch (error) {
    rows.value = []
    total.value = 0
    if (error instanceof ApiError && error.httpStatus === 403) {
      forbidden.value = true
      errorText.value = error.message
    } else {
      errorText.value = error instanceof ApiError ? error.message : '加载失败，请检查网络后重试。'
    }
  } finally {
    loading.value = false
  }
}

function reload(): void {
  query.value.pageIndex = 1
  void load()
}

function openCreate(): void {
  editing.value = null
  dialogVisible.value = true
}

function goDetail(row: Qualification): void {
  void router.push(`/qualifications/${row.id}`)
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
.cell-date { font-size: 13px; color: #4a5a6c; margin-right: 4px; }
.page-pagination { margin-top: 16px; justify-content: flex-end; }
</style>

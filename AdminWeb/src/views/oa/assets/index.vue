<template>
  <div class="page-container">
    <div class="page-header">
      <div class="header-info">
        <h2 class="page-title">资产管理</h2>
        <p class="page-desc">行政资产台账与保管人维护</p>
      </div>
    </div>

    <el-card shadow="never">
      <el-form inline @submit.prevent>
        <el-form-item label="关键字">
          <el-input v-model="query.keyword" placeholder="资产编号 / 名称" clearable style="width: 180px" @keyup.enter="loadData" />
        </el-form-item>
        <el-form-item label="状态">
          <el-select v-model="query.enabled" clearable placeholder="全部" style="width: 120px">
            <el-option label="启用" :value="true" />
            <el-option label="停用" :value="false" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="loadData">查询</el-button>
          <el-button type="success" @click="openForm()">新增资产</el-button>
        </el-form-item>
      </el-form>
      <div style="display:flex;justify-content:flex-end;margin-bottom:8px">
        <GridColumnSetting grid-key="oa-assets-index" :columns="columns" @change="columns = $event" />
      </div>
      <el-table :data="rows" v-loading="loading" border>
        <el-table-column v-if="isColVisible('assetNo')" prop="assetNo" label="资产编号" width="150" />
        <el-table-column v-if="isColVisible('name')" prop="name" label="资产名称" min-width="150" />
        <el-table-column v-if="isColVisible('specification')" prop="specification" label="规格型号" min-width="140" show-overflow-tooltip />
        <el-table-column v-if="isColVisible('custodianName')" prop="custodianName" label="保管人" width="110" />
        <el-table-column v-if="isColVisible('借出状态')" label="借出状态" width="100" align="center">
          <template #default="{ row }">
            <el-tag v-if="(row as OaAssetRow).isOnLoan" type="warning" effect="light">借出中</el-tag>
            <span v-else>未借出</span>
          </template>
        </el-table-column>
        <el-table-column v-if="isColVisible('状态')" label="状态" width="90">
          <template #default="{ row }">
            <el-tag :type="(row as OaAssetRow).enabled ? 'success' : 'info'" effect="light">{{ (row as OaAssetRow).enabled ? '启用' : '停用' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column v-if="isColVisible('createdAt')" prop="createdAt" label="创建时间" width="170">
          <template #default="{ row }">{{ fmtDateTime((row as OaAssetRow).createdAt) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="90" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openForm(row as OaAssetRow)">编辑</el-button>
          </template>
        </el-table-column>
        <template #empty>
          <ErrorState v-if="loadError" @retry="loadData" />
          <EmptyState v-else description="暂无资产" />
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

    <el-dialog v-model="formVisible" :title="form.id ? '编辑资产' : '新增资产'" width="500px">
      <el-alert
        v-if="editingOnLoan"
        type="warning"
        :closable="false"
        show-icon
        title="该资产正在借出中，保管人和启用状态要等归还后才能调整"
        style="margin-bottom: 12px"
      />
      <el-form label-width="90px">
        <el-form-item label="资产编号" required><el-input v-model="form.assetNo" maxlength="50" /></el-form-item>
        <el-form-item label="资产名称" required><el-input v-model="form.name" maxlength="100" /></el-form-item>
        <el-form-item label="规格型号"><el-input v-model="form.specification" maxlength="200" /></el-form-item>
        <el-form-item label="保管人" required>
          <el-select v-model="form.custodianEmployeeId" :disabled="editingOnLoan" filterable remote :remote-method="searchEmployees" :loading="employeeLoading" placeholder="搜索员工" style="width: 100%">
            <el-option v-for="item in employeeOptions" :key="item.id" :label="`${item.name}（${item.employeeNo}）`" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="启用"><el-switch v-model="form.enabled" :disabled="editingOnLoan" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="formVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import GridColumnSetting, { type GridColumnItem } from '@/components/common/GridColumnSetting.vue'
import PaginationBar from '@/components/common/PaginationBar.vue'
import { onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import {
  getAssetsApi, saveAssetApi,
  type OaAssetRow, type OaAssetQuery, type SaveOaAssetInput
} from '@/api/oa-admin'
import { getEmployeesApi, type EmployeeItem } from '@/api/internalOrg'
import { fmtDateTime } from '@/views/erp/purchase/shared'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'

const loading = ref(false)
const loadError = ref(false)
const saving = ref(false)
const employeeLoading = ref(false)

const query = reactive<OaAssetQuery>({ pageIndex: 1, pageSize: 20 })
const rows = ref<OaAssetRow[]>([])
const total = ref(0)

const formVisible = ref(false)
const form = reactive<SaveOaAssetInput>({ id: null, assetNo: '', name: '', specification: null, custodianEmployeeId: '', enabled: true, expectedRevision: 0 })
// Core 只在借出期间拒绝停用与换保管人，前端据此禁用，不让用户提交后撞服务端错误
const editingOnLoan = ref(false)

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
    const result = await getAssetsApi(query)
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

function openForm(row?: OaAssetRow) {
  form.id = row?.id ?? null
  form.assetNo = row?.assetNo ?? ''
  form.name = row?.name ?? ''
  form.specification = row?.specification ?? null
  form.custodianEmployeeId = row?.custodianEmployeeId ?? ''
  form.enabled = row?.enabled ?? true
  form.expectedRevision = row?.revision ?? 0
  editingOnLoan.value = row?.isOnLoan ?? false
  if (row?.custodianEmployeeId) {
    employeeOptions.value = [{ id: row.custodianEmployeeId, name: row.custodianName, employeeNo: '', orgId: '', deptId: '', state: 1, createdAt: '' } as EmployeeItem]
  }
  formVisible.value = true
}

async function save() {
  if (!form.assetNo.trim() || !form.name.trim()) { ElMessage.warning('资产编号和名称不能为空'); return }
  if (!form.custodianEmployeeId) { ElMessage.warning('请选择保管人'); return }
  saving.value = true
  try {
    await saveAssetApi({ ...form })
    ElMessage.success('资产已保存')
    formVisible.value = false
    await loadData()
  } finally {
    saving.value = false
  }
}

const columns = ref<GridColumnItem[]>([
  { prop: 'assetNo', label: '资产编号', visible: true },
  { prop: 'name', label: '资产名称', visible: true },
  { prop: 'specification', label: '规格型号', visible: true },
  { prop: 'custodianName', label: '保管人', visible: true },
  { prop: '借出状态', label: '借出状态', visible: true },
  { prop: '状态', label: '状态', visible: true },
  { prop: 'createdAt', label: '创建时间', visible: true },
])

function isColVisible(prop: string): boolean {
  const item = columns.value.find((c: GridColumnItem) => c.prop === prop)
  return item ? item.visible : true
}

onMounted(loadData)
</script>

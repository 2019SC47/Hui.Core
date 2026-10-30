<template>
  <div class="page-container">
    <div class="page-header">
      <div class="header-info">
        <h2 class="page-title">证照管理</h2>
        <p class="page-desc">证照台账、有效期与保管人维护</p>
      </div>
    </div>

    <el-card shadow="never">
      <el-form inline @submit.prevent>
        <el-form-item label="关键字">
          <el-input v-model="query.keyword" placeholder="编码 / 名称" clearable style="width: 180px" @keyup.enter="loadData" />
        </el-form-item>
        <el-form-item label="状态">
          <el-select v-model="query.enabled" clearable placeholder="全部" style="width: 120px">
            <el-option label="启用" :value="true" />
            <el-option label="停用" :value="false" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="loadData">查询</el-button>
          <el-button type="success" @click="openForm()">新增证照</el-button>
        </el-form-item>
      </el-form>
      <div style="display:flex;justify-content:flex-end;margin-bottom:8px">
        <GridColumnSetting grid-key="oa-certificates-index" :columns="columns" @change="columns = $event" />
      </div>
      <el-table :data="rows" v-loading="loading" border>
        <el-table-column v-if="isColVisible('code')" prop="code" label="证照编码" width="150" />
        <el-table-column v-if="isColVisible('name')" prop="name" label="证照名称" min-width="180" />
        <el-table-column v-if="isColVisible('keeperName')" prop="keeperName" label="保管人" width="110" />
        <el-table-column v-if="isColVisible('借出状态')" label="借出状态" width="100" align="center">
          <template #default="{ row }">
            <el-tag v-if="(row as OaCertificateRow).isOnLoan" type="warning" effect="light">借出中</el-tag>
            <span v-else>未借出</span>
          </template>
        </el-table-column>
        <el-table-column v-if="isColVisible('有效期至')" label="有效期至" width="120">
          <template #default="{ row }">{{ (row as OaCertificateRow).expiresOn ? fmtDate((row as OaCertificateRow).expiresOn!) : '长期' }}</template>
        </el-table-column>
        <el-table-column v-if="isColVisible('状态')" label="状态" width="90">
          <template #default="{ row }">
            <el-tag :type="(row as OaCertificateRow).enabled ? 'success' : 'info'" effect="light">{{ (row as OaCertificateRow).enabled ? '启用' : '停用' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column v-if="isColVisible('createdAt')" prop="createdAt" label="创建时间" width="170">
          <template #default="{ row }">{{ fmtDateTime((row as OaCertificateRow).createdAt) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="90" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openForm(row as OaCertificateRow)">编辑</el-button>
          </template>
        </el-table-column>
        <template #empty>
          <ErrorState v-if="loadError" @retry="loadData" />
          <EmptyState v-else description="暂无证照" />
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

    <el-dialog v-model="formVisible" :title="form.id ? '编辑证照' : '新增证照'" width="500px">
      <el-alert
        v-if="editingOnLoan"
        type="warning"
        :closable="false"
        show-icon
        title="该证照正在借出中，保管人和启用状态要等归还后才能调整"
        style="margin-bottom: 12px"
      />
      <el-form label-width="90px">
        <el-form-item label="证照编码" required><el-input v-model="form.code" maxlength="50" /></el-form-item>
        <el-form-item label="证照名称" required><el-input v-model="form.name" maxlength="150" /></el-form-item>
        <el-form-item label="保管人" required>
          <el-select v-model="form.keeperEmployeeId" :disabled="editingOnLoan" filterable remote :remote-method="searchEmployees" :loading="employeeLoading" placeholder="搜索员工" style="width: 100%">
            <el-option v-for="item in employeeOptions" :key="item.id" :label="`${item.name}（${item.employeeNo}）`" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="有效期至">
          <el-date-picker v-model="form.expiresOn" type="date" value-format="YYYY-MM-DD" clearable style="width: 100%" />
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
  getCertificatesApi, saveCertificateApi,
  type OaCertificateRow, type OaCertificateQuery, type SaveOaCertificateInput
} from '@/api/oa-admin'
import { getEmployeesApi, type EmployeeItem } from '@/api/internalOrg'
import { fmtDateTime } from '@/views/erp/purchase/shared'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'

function fmtDate(value: string): string {
  return value.length >= 10 ? value.slice(0, 10) : value
}

const loading = ref(false)
const loadError = ref(false)
const saving = ref(false)
const employeeLoading = ref(false)

const query = reactive<OaCertificateQuery>({ pageIndex: 1, pageSize: 20 })
const rows = ref<OaCertificateRow[]>([])
const total = ref(0)

const formVisible = ref(false)
const form = reactive<SaveOaCertificateInput>({ id: null, code: '', name: '', keeperEmployeeId: '', expiresOn: null, enabled: true, expectedRevision: 0 })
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
    const result = await getCertificatesApi(query)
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

function openForm(row?: OaCertificateRow) {
  form.id = row?.id ?? null
  form.code = row?.code ?? ''
  form.name = row?.name ?? ''
  form.keeperEmployeeId = row?.keeperEmployeeId ?? ''
  form.expiresOn = row?.expiresOn ? row.expiresOn.slice(0, 10) : null
  form.enabled = row?.enabled ?? true
  form.expectedRevision = row?.revision ?? 0
  editingOnLoan.value = row?.isOnLoan ?? false
  if (row?.keeperEmployeeId) {
    employeeOptions.value = [{ id: row.keeperEmployeeId, name: row.keeperName, employeeNo: '', orgId: '', deptId: '', state: 1, createdAt: '' } as EmployeeItem]
  }
  formVisible.value = true
}

async function save() {
  if (!form.code.trim() || !form.name.trim()) { ElMessage.warning('证照编码和名称不能为空'); return }
  if (!form.keeperEmployeeId) { ElMessage.warning('请选择保管人'); return }
  saving.value = true
  try {
    await saveCertificateApi({ ...form })
    ElMessage.success('证照已保存')
    formVisible.value = false
    await loadData()
  } finally {
    saving.value = false
  }
}

const columns = ref<GridColumnItem[]>([
  { prop: 'code', label: '证照编码', visible: true },
  { prop: 'name', label: '证照名称', visible: true },
  { prop: 'keeperName', label: '保管人', visible: true },
  { prop: '借出状态', label: '借出状态', visible: true },
  { prop: '有效期至', label: '有效期至', visible: true },
  { prop: '状态', label: '状态', visible: true },
  { prop: 'createdAt', label: '创建时间', visible: true },
])

function isColVisible(prop: string): boolean {
  const item = columns.value.find((c: GridColumnItem) => c.prop === prop)
  return item ? item.visible : true
}

onMounted(loadData)
</script>

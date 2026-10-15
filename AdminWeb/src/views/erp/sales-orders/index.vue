<template>
  <div class="page">
    <header class="page-header">
      <div>
        <h2>销售订单</h2>
        <p>按客户登记销售订单，发货过账后累计已发数量并扣减库存</p>
      </div>
      <el-button type="primary" @click="openCreate">新增销售订单</el-button>
    </header>

    <div class="toolbar">
      <el-select v-model="query.customerId" placeholder="全部客户" clearable filterable remote reserve-keyword
        :remote-method="searchCustomerOptions" :loading="customerSearching" style="width: 220px" @change="search">
        <el-option v-for="item in customers" :key="item.id" :label="optionLabel(customers, item.id)" :value="item.id" />
      </el-select>
      <el-select v-model="query.status" placeholder="全部状态" clearable style="width: 130px" @change="search">
        <el-option v-for="item in orderStatusOptions" :key="item.value" :label="item.label" :value="item.value" />
      </el-select>
      <el-button @click="search">查询</el-button>
      <el-button @click="resetQuery">重置</el-button>
    </div>

    <div style="display:flex;justify-content:flex-end;margin-bottom:8px">
        <GridColumnSetting grid-key="erp-sales-orders-index" :columns="columns" @change="columns = $event" />
      </div>
      <el-table v-loading="loading" :data="items" border>
      <el-table-column v-if="isColVisible('orderNo')" prop="orderNo" label="销售订单号" width="200" />
      <el-table-column v-if="isColVisible('状态')" label="状态" width="100">
        <template #default="{ row }">
          <el-tag :type="statusTag(row.status)" size="small">{{ statusText(row.status) }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column v-if="isColVisible('客户')" label="客户" min-width="200">
        <template #default="{ row }">{{ row.customerName ? `${row.customerName}（${row.customerCode}）` : row.customerId }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('项目')" label="项目" min-width="160">
        <template #default="{ row }">{{ row.projectName ? `${row.projectName}（${row.projectNo}）` : '—' }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('订单日期')" label="订单日期" width="110">
        <template #default="{ row }">{{ fmtDate(row.orderDate) }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('创建时间')" label="创建时间" width="170">
        <template #default="{ row }">{{ fmtDateTime(row.createdAt) }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('revision')" prop="revision" label="版本" width="70" align="center" />
      <el-table-column label="操作" width="90" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click="router.push('/erp/sales-orders/' + (row as ErpSalesOrderRow).id)">详情</el-button>
        </template>
      </el-table-column>
      <template #empty>
        <ErrorState v-if="loadError" @retry="loadData" />
        <EmptyState v-else description="暂无销售订单" />
      </template>
    </el-table>

    <PaginationBar
          :page-index="query.pageIndex ?? 1"
          :page-size="query.pageSize ?? 20"
          :total="total"
          @change="handlePageChange"
          @refresh="loadData"
        />

    <el-dialog v-model="formVisible" title="新增销售订单" width="1080px" destroy-on-close>
      <el-form ref="formRef" :model="form" :rules="formRules" label-width="90px">
        <el-row :gutter="16">
          <el-col :span="8">
            <el-form-item label="客户" prop="customerId">
              <el-select v-model="form.customerId" filterable remote reserve-keyword :remote-method="searchCustomerOptions"
                :loading="customerSearching" style="width: 100%">
                <el-option v-for="item in customers" :key="item.id" :label="optionLabel(customers, item.id)" :value="item.id" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="项目">
              <el-select v-model="form.projectId" filterable remote reserve-keyword clearable :remote-method="searchProjectOptions"
                :loading="projectSearching" style="width: 100%">
                <el-option v-for="item in projects" :key="item.id" :label="optionLabel(projects, item.id)" :value="item.id" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="订单日期" prop="orderDate">
              <el-date-picker v-model="form.orderDate" type="date" value-format="YYYY-MM-DD" style="width: 100%" />
            </el-form-item>
          </el-col>
        </el-row>
      </el-form>

      <div class="lines-toolbar">
        <span class="lines-title">订单明细（计量单位取物料基础计量；数量与价格最多四位小数）</span>
        <el-button size="small" @click="addLine">添加行</el-button>
      </div>
      <el-table :data="form.items" border max-height="340">
        <el-table-column label="物料" min-width="240">
          <template #default="{ $index }">
            <el-select v-model="form.items[$index].materialId" filterable remote reserve-keyword size="small"
              :remote-method="searchMaterialOptions" :loading="materialSearching" style="width: 100%" @change="onMaterialChange($index)">
              <el-option v-for="item in materials" :key="item.id" :label="optionLabel(materials, item.id)" :value="item.id" />
            </el-select>
          </template>
        </el-table-column>
        <el-table-column label="计量单位" width="140">
          <template #default="{ row }">{{ uomLabel((row as SalesOrderLine).uomId) }}</template>
        </el-table-column>
        <el-table-column label="数量" width="160">
          <template #default="{ $index }">
            <el-input-number v-model="form.items[$index].quantity" :min="0" :precision="4" size="small" controls-position="right" style="width: 140px" />
          </template>
        </el-table-column>
        <el-table-column label="含税单价" width="160">
          <template #default="{ $index }">
            <el-input-number v-model="form.items[$index].unitPrice" :min="0" :precision="4" size="small" controls-position="right" style="width: 140px" />
          </template>
        </el-table-column>
        <el-table-column label="操作" width="80" align="center">
          <template #default="{ $index }">
            <el-button link type="danger" @click="form.items.splice($index, 1)">删除</el-button>
          </template>
        </el-table-column>
        <template #empty>
          <EmptyState description="暂无明细行，点击「添加行」录入" />
        </template>
      </el-table>

      <template #footer>
        <el-button @click="formVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router'
import GridColumnSetting, { type GridColumnItem } from '@/components/common/GridColumnSetting.vue'
import PaginationBar from '@/components/common/PaginationBar.vue'
import { useRoute } from 'vue-router'
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import {
  getSalesOrdersApi, createSalesOrderApi,
  getCustomerOptionsApi, getSalesMaterialOptionsApi, loadUomOptions,
  type ErpSalesQuery, type ErpSalesOrderRow, type CreateErpSalesOrderInput,
  type SalesMaterialOption, type UomOption
} from '@/api/erp-sales'
import { getProjectOptionsApi, type MasterOption } from '@/api/procurement'
import { statusText, statusTag, fmtDate, fmtDateTime, optionLabel, cleanQuery } from '../purchase/shared'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'

const orderStatusOptions = [
  { value: 'OPEN', label: '执行中' },
  { value: 'DELIVERING', label: '发货中' },
  { value: 'COMPLETED', label: '已完成' }
]

type SalesOrderLine = CreateErpSalesOrderInput['items'][number]

const route = useRoute()
const query = reactive<ErpSalesQuery>({ pageIndex: 1, pageSize: 20, customerId: undefined, status: route.query.status ? String(route.query.status) : '' })
const router = useRouter()

const items = ref<ErpSalesOrderRow[]>([])
const total = ref(0)
const loading = ref(false)
const loadError = ref(false)
const customers = ref<MasterOption[]>([])
const projects = ref<MasterOption[]>([])
const materials = ref<SalesMaterialOption[]>([])
const uoms = ref<UomOption[]>([])
const customerSearching = ref(false)
const projectSearching = ref(false)
const materialSearching = ref(false)

const formVisible = ref(false)
const saving = ref(false)
const formRef = ref<FormInstance>()
const form = reactive<{ customerId: string; projectId: string | null; orderDate: string; items: SalesOrderLine[] }>(emptyForm())

const formRules: FormRules = {
  customerId: [{ required: true, message: '请选择客户', trigger: 'change' }],
  orderDate: [{ required: true, message: '请选择订单日期', trigger: 'change' }]
}


function emptyForm() {
  return { customerId: '', projectId: null as string | null, orderDate: new Date().toISOString().slice(0, 10), items: [] as SalesOrderLine[] }
}

function uomLabel(id?: string | null): string {
  if (!id) return '—'
  return uoms.value.find(item => item.id === id)?.name || id
}

function addLine() {
  form.items.push({ materialId: '', uomId: '', quantity: 0, unitPrice: 0 })
}

function mergeOptions<T extends { id: string }>(current: T[], incoming: T[], selectedIds: string[]): T[] {
  const keep = current.filter(item => selectedIds.includes(item.id))
  return Array.from(new Map([...keep, ...incoming].map(item => [item.id, item])).values())
}

async function searchCustomerOptions(keyword = '') {
  customerSearching.value = true
  try {
    const result = await getCustomerOptionsApi({ pageIndex: 1, pageSize: 30, keyword: keyword || undefined })
    const selectedIds = [query.customerId, form.customerId].filter((id): id is string => !!id)
    customers.value = mergeOptions(customers.value, result.items, selectedIds)
  } finally {
    customerSearching.value = false
  }
}

async function searchProjectOptions(keyword = '') {
  projectSearching.value = true
  try {
    const result = await getProjectOptionsApi({ pageIndex: 1, pageSize: 30, keyword: keyword || undefined })
    const selectedIds = form.projectId ? [form.projectId] : []
    projects.value = mergeOptions(projects.value, result.items, selectedIds)
  } finally {
    projectSearching.value = false
  }
}

async function searchMaterialOptions(keyword = '') {
  materialSearching.value = true
  try {
    const result = await getSalesMaterialOptionsApi({ pageIndex: 1, pageSize: 30, keyword: keyword || undefined })
    const selectedIds = form.items.map(item => item.materialId).filter(Boolean)
    materials.value = mergeOptions(materials.value, result.items, selectedIds)
  } finally {
    materialSearching.value = false
  }
}

/** 销售订单只允许物料基础计量（Core 强校验），选物料即锁定单位 */
function onMaterialChange(index: number) {
  const line = form.items[index]
  const material = materials.value.find(item => item.id === line.materialId)
  line.uomId = material?.baseUomId || ''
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
    const result = await getSalesOrdersApi(cleanQuery(query))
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

function search() { query.pageIndex = 1; loadData() }

function resetQuery() {
  query.customerId = undefined
  query.status = ''
  search()
}

function openCreate() {
  Object.assign(form, emptyForm())
  Promise.all([searchCustomerOptions(), searchProjectOptions(), searchMaterialOptions()])
  formVisible.value = true
}

function validateLines(): string | null {
  if (!form.items.length) return '至少录入一行订单明细'
  for (let i = 0; i < form.items.length; i++) {
    const line = form.items[i]
    if (!line.materialId) return `第 ${i + 1} 行未选择物料`
    if (!line.uomId) return `第 ${i + 1} 行物料缺少基础计量单位`
    if (!(line.quantity > 0)) return `第 ${i + 1} 行数量必须大于 0`
    if (line.unitPrice < 0) return `第 ${i + 1} 行价格不能为负`
  }
  return null
}

async function save() {
  if (!formRef.value || !(await formRef.value.validate())) return
  const lineError = validateLines()
  if (lineError) {
    ElMessage.warning(lineError)
    return
  }
  saving.value = true
  try {
    await createSalesOrderApi({
      customerId: form.customerId,
      projectId: form.projectId || null,
      orderDate: form.orderDate,
      items: form.items.map(line => ({
        materialId: line.materialId,
        uomId: line.uomId,
        quantity: line.quantity,
        unitPrice: line.unitPrice
      }))
    })
    formVisible.value = false
    ElMessage.success('销售订单已保存')
    await loadData()
  } finally {
    saving.value = false
  }
}


const columns = ref<GridColumnItem[]>([
  { prop: 'orderNo', label: '销售订单号', visible: true },
  { prop: '状态', label: '状态', visible: true },
  { prop: '客户', label: '客户', visible: true },
  { prop: '项目', label: '项目', visible: true },
  { prop: '订单日期', label: '订单日期', visible: true },
  { prop: '创建时间', label: '创建时间', visible: true },
  { prop: 'revision', label: '版本', visible: true },
])

function isColVisible(prop: string): boolean {
  const item = columns.value.find((c: GridColumnItem) => c.prop === prop)
  return item ? item.visible : true
}

onMounted(async () => {
  searchCustomerOptions()
  loadUomOptions().then(result => { uoms.value = result }).catch(() => { uoms.value = [] })
  await loadData()
})
</script>

<style scoped lang="scss">
.toolbar { display: flex; gap: 8px; margin: 4px 0 16px; }
.pagination { display: flex; justify-content: flex-end; margin-top: 16px; }
.lines-toolbar { display: flex; justify-content: space-between; align-items: center; margin: 8px 0; }
.lines-title { font-size: 13px; font-weight: 600; }
.detail-table { margin-top: 16px; }
</style>

<template>
  <div class="inventory-manage-container">
    <!-- 顶部过滤栏 -->
    <el-card shadow="never" class="search-card">
      <el-form :inline="true" :model="queryParam" class="filter-form">
        <el-form-item label="物资分类">
          <el-select v-model="queryParam.category" placeholder="全部类别" clearable style="width: 140px" @change="loadData">
            <el-option label="原材料与钢构" value="raw" />
            <el-option label="核心生产设备" value="device" />
            <el-option label="易损耗材" value="consumable" />
            <el-option label="机电备品备件" value="spare" />
          </el-select>
        </el-form-item>
        <el-form-item label="库存健康度">
          <el-select v-model="queryParam.stockStatus" placeholder="全部状态" clearable style="width: 130px" @change="loadData">
            <el-option label="库存充裕" value="normal" />
            <el-option label="低于警戒线" value="warning" />
            <el-option label="严重紧缺告急" value="critical" />
          </el-select>
        </el-form-item>
        <el-form-item label="关键字">
          <el-input
            v-model="queryParam.keyword"
            placeholder="搜索物资名称 / 编码 / 规格型号"
            clearable
            style="width: 240px"
            @keyup.enter="loadData"
          />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" :icon="Search" @click="loadData">查询</el-button>
          <el-button :icon="Refresh" @click="handleReset">重置</el-button>
        </el-form-item>
      </el-form>
    </el-card>

    <!-- 表格卡片 -->
    <el-card shadow="never" class="table-card">
      <div class="table-toolbar">
        <div class="toolbar-title">
          <span class="main-title">物资资产与库存台账 (ERP Store)</span>
          <span class="sub-title">生产原材料、重型制造装备与核心备件出入库台账，支持安全库存水位动态预警</span>
        </div>
        <div class="toolbar-actions">
          <el-button :icon="Download" :disabled="!tableData.length" @click="handleExport">
            导出台账
          </el-button>
          <GridColumnSetting
            grid-key="erp-inventory"
            :columns="columns"
            @change="columns = $event"
          />
          <el-button type="primary" :icon="Plus" @click="handleCreate">
            入库登记新物资
          </el-button>
          <el-button :icon="Refresh" circle @click="loadData" />
        </div>
      </div>

      <el-table
        v-loading="loading"
        :data="tableData"
        border
        style="width: 100%"
      >
        <el-table-column
          v-if="isColVisible('materialCode')"
          prop="materialCode"
          label="物资编码"
          width="150"
          align="center"
        >
          <template #default="{ row }">
            <code class="font-mono text-sm font-semibold">{{ (row as any).materialCode }}</code>
          </template>
        </el-table-column>
        <el-table-column
          v-if="isColVisible('name')"
          prop="name"
          label="物资与设备名称"
          min-width="220"
          show-overflow-tooltip
        >
          <template #default="{ row }">
            <span class="font-medium">{{ (row as any).name }}</span>
          </template>
        </el-table-column>
        <el-table-column
          v-if="isColVisible('spec')"
          prop="spec"
          label="规格型号"
          min-width="180"
          show-overflow-tooltip
        />
        <el-table-column
          v-if="isColVisible('category')"
          prop="category"
          label="分类"
          width="120"
          align="center"
        >
          <template #default="{ row }">
            <el-tag size="small" :type="getCategoryTag((row as any).category)">
              {{ getCategoryLabel((row as any).category) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column
          v-if="isColVisible('quantity')"
          label="实物库存量"
          width="160"
          align="center"
        >
          <template #default="{ row }">
            <div class="stock-cell">
              <span class="stock-qty">{{ (row as any).quantity }}</span>
              <span class="stock-unit text-xs">{{ (row as any).unit }}</span>
              <el-tag size="small" :type="getStatusTag((row as any).stockStatus)" class="ml-1">
                {{ getStatusLabel((row as any).stockStatus) }}
              </el-tag>
            </div>
          </template>
        </el-table-column>
        <el-table-column
          v-if="isColVisible('minSafetyStock')"
          prop="minSafetyStock"
          label="安全警戒线下限"
          width="130"
          align="center"
        >
          <template #default="{ row }">
            <span class="text-xs font-mono">{{ (row as any).minSafetyStock }} {{ (row as any).unit }}</span>
          </template>
        </el-table-column>
        <el-table-column
          v-if="isColVisible('location')"
          label="库位坐标"
          min-width="170"
          show-overflow-tooltip
        >
          <template #default="{ row }">
            <span class="text-xs">{{ (row as any).warehouseCode }} · {{ (row as any).locationCode }}</span>
          </template>
        </el-table-column>
        <el-table-column
          v-if="isColVisible('updatedAt')"
          prop="updatedAt"
          label="更新时间"
          width="160"
          align="center"
        />
        <el-table-column label="操作" width="140" fixed="right" align="center">
          <template #default="{ row }">
            <el-button type="primary" link size="small" @click="handleEdit(row as any)">
              盘点/出入库
            </el-button>
            <el-button type="danger" link size="small" @click="handleDelete(row as any)">
              下架
            </el-button>
          </template>
        </el-table-column>
        <template #empty>
          <ErrorState v-if="loadError" @retry="loadData" />
          <EmptyState v-else description="暂无库存物资台账数据" />
        </template>
      </el-table>

      <!-- 分页栏 -->
      <div class="pagination-wrapper">
        <el-pagination
          v-model:current-page="queryParam.pageIndex"
          v-model:page-size="queryParam.pageSize"
          :total="total"
          :page-sizes="[10, 20, 50]"
          layout="total, sizes, prev, pager, next, jumper"
          @size-change="loadData"
          @current-change="loadData"
        />
      </div>
    </el-card>

    <!-- 弹窗：出入库 / 盘点登记 -->
    <el-dialog
      v-model="dialogVisible"
      :title="dialogTitle"
      width="560px"
      append-to-body
      destroy-on-close
    >
      <el-form
        ref="formRef"
        :model="formData"
        :rules="formRules"
        label-width="110px"
        label-position="right"
      >
        <el-form-item label="物资编码" prop="materialCode">
          <el-input v-model="formData.materialCode" placeholder="如: MAT-STL-001" :disabled="!!formData.id" />
        </el-form-item>
        <el-form-item label="物资全称" prop="name">
          <el-input v-model="formData.name" placeholder="物资品名或设备标准名称" />
        </el-form-item>
        <el-form-item label="规格型号" prop="spec">
          <el-input v-model="formData.spec" placeholder="标准材质、尺寸、耐压等级等参数" />
        </el-form-item>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="物资分类" prop="category">
              <el-select v-model="formData.category" style="width: 100%">
                <el-option label="原材料与钢构" value="raw" />
                <el-option label="核心生产设备" value="device" />
                <el-option label="易损耗材" value="consumable" />
                <el-option label="机电备品备件" value="spare" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="计量单位" prop="unit">
              <el-input v-model="formData.unit" placeholder="如: 吨 / 件 / 台 / 箱" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="现有库存" prop="quantity">
              <el-input-number v-model="formData.quantity" :min="0" :precision="2" style="width: 100%" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="安全下限" prop="minSafetyStock">
              <el-input-number v-model="formData.minSafetyStock" :min="0" :precision="2" style="width: 100%" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="所属仓库" prop="warehouseCode">
              <el-input v-model="formData.warehouseCode" placeholder="如: WH-01-A (主料场)" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="库位坐标" prop="locationCode">
              <el-input v-model="formData.locationCode" placeholder="如: LOC-A-01" />
            </el-form-item>
          </el-col>
        </el-row>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="handleSubmit">保存台账</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { Plus, Search, Refresh, Download } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import {
  getInventoriesApi,
  saveInventoryApi,
  deleteInventoryApi,
  type InventoryItem,
  type InventoryQueryRequest,
  type InventorySaveInput
} from '@/api/inventory'
import type { GridColumnItem } from '@/components/common/GridColumnSetting.vue'
import { exportToCsv } from '@/utils/export'

const loading = ref(false)
const loadError = ref(false)
const submitting = ref(false)
const tableData = ref<InventoryItem[]>([])
const total = ref(0)

const columns = ref<GridColumnItem[]>([
  { prop: 'materialCode', label: '物资编码', visible: true },
  { prop: 'name', label: '物资与设备名称', visible: true },
  { prop: 'spec', label: '规格型号', visible: true },
  { prop: 'category', label: '分类', visible: true },
  { prop: 'quantity', label: '实物库存量', visible: true },
  { prop: 'minSafetyStock', label: '安全下限', visible: true },
  { prop: 'location', label: '库位坐标', visible: true },
  { prop: 'updatedAt', label: '更新时间', visible: true }
])

function isColVisible(prop: string): boolean {
  const item = columns.value.find((c: GridColumnItem) => c.prop === prop)
  return item ? item.visible : true
}

function handleExport() {
  exportToCsv(tableData.value, [
    { label: '物资编码', prop: 'materialCode' },
    { label: '物资名称', prop: 'name' },
    { label: '规格型号', prop: 'spec' },
    { label: '分类', prop: 'category', formatter: row => getCategoryLabel(row.category) },
    { label: '实物库存量', prop: 'quantity', formatter: row => `${row.quantity} ${row.unit}` },
    { label: '安全库存下限', prop: 'minSafetyStock', formatter: row => `${row.minSafetyStock} ${row.unit}` },
    { label: '库存状态', prop: 'stockStatus', formatter: row => getStatusLabel(row.stockStatus) },
    { label: '仓库编码', prop: 'warehouseCode' },
    { label: '库位编码', prop: 'locationCode' },
    { label: '更新时间', prop: 'updatedAt' }
  ], 'ERP物资资产与库存台账')
  ElMessage.success('库存台账已成功导出！')
}

const queryParam = reactive<InventoryQueryRequest>({
  pageIndex: 1,
  pageSize: 20,
  category: undefined,
  stockStatus: undefined,
  keyword: ''
})

const dialogVisible = ref(false)
const dialogTitle = ref('入库登记新物资')
const formRef = ref<FormInstance>()

const formData = reactive<InventorySaveInput>({
  id: null,
  materialCode: '',
  name: '',
  spec: '',
  unit: '件',
  category: 'raw',
  quantity: 10,
  minSafetyStock: 5,
  warehouseCode: 'WH-01-A (主料场)',
  locationCode: 'LOC-A-01'
})

const formRules: FormRules = {
  materialCode: [{ required: true, message: '请输入物资编码', trigger: 'blur' }],
  name: [{ required: true, message: '请输入物资名称', trigger: 'blur' }],
  unit: [{ required: true, message: '请输入单位', trigger: 'blur' }]
}

function getCategoryTag(cat: string): 'primary' | 'success' | 'warning' | 'info' | 'danger' {
  switch (cat) {
    case 'raw':
      return 'primary'
    case 'device':
      return 'warning'
    case 'consumable':
      return 'info'
    case 'spare':
      return 'success'
    default:
      return 'primary'
  }
}

function getCategoryLabel(cat: string): string {
  switch (cat) {
    case 'raw':
      return '原材料主材'
    case 'device':
      return '重型设备'
    case 'consumable':
      return '生产耗材'
    case 'spare':
      return '备品备件'
    default:
      return cat
  }
}

function getStatusTag(status: string): 'primary' | 'success' | 'warning' | 'info' | 'danger' {
  switch (status) {
    case 'normal':
      return 'success'
    case 'warning':
      return 'warning'
    case 'critical':
      return 'danger'
    default:
      return 'info'
  }
}

function getStatusLabel(status: string): string {
  switch (status) {
    case 'normal':
      return '充裕'
    case 'warning':
      return '警戒'
    case 'critical':
      return '告急'
    default:
      return status
  }
}

async function loadData() {
  loading.value = true
  loadError.value = false
  try {
    const res = await getInventoriesApi(queryParam)
    tableData.value = res.items
    total.value = res.totalCount
  } catch (err) {
    loadError.value = true
    console.error(err)
  } finally {
    loading.value = false
  }
}

function handleReset() {
  queryParam.category = undefined
  queryParam.stockStatus = undefined
  queryParam.keyword = ''
  queryParam.pageIndex = 1
  loadData()
}

function handleCreate() {
  formData.id = null
  formData.materialCode = `MAT-${Date.now().toString().slice(-6)}`
  formData.name = ''
  formData.spec = ''
  formData.unit = '件'
  formData.category = 'raw'
  formData.quantity = 100
  formData.minSafetyStock = 20
  formData.warehouseCode = 'WH-01-A (主料场)'
  formData.locationCode = 'LOC-A-01'
  dialogTitle.value = '入库登记新物资'
  dialogVisible.value = true
}

function handleEdit(row: InventoryItem) {
  formData.id = row.id
  formData.materialCode = row.materialCode
  formData.name = row.name
  formData.spec = row.spec
  formData.unit = row.unit
  formData.category = row.category
  formData.quantity = row.quantity
  formData.minSafetyStock = row.minSafetyStock
  formData.warehouseCode = row.warehouseCode
  formData.locationCode = row.locationCode
  dialogTitle.value = '盘点与库存调整'
  dialogVisible.value = true
}

async function handleDelete(row: InventoryItem) {
  try {
    await ElMessageBox.confirm(`确认下架物资台账「${row.name}」(${row.materialCode}) 吗？`, '删除确认', {
      type: 'warning',
      confirmButtonText: '确定下架',
      cancelButtonText: '取消'
    })
    await deleteInventoryApi(row.id)
    ElMessage.success('物资台账已成功下架')
    loadData()
  } catch (err) {
    if (err !== 'cancel') {
      console.error(err)
    }
  }
}

async function handleSubmit() {
  if (!formRef.value) return
  await formRef.value.validate()
  submitting.value = true
  try {
    await saveInventoryApi(formData)
    ElMessage.success('物资台账保存成功')
    dialogVisible.value = false
    loadData()
  } catch (err) {
    console.error(err)
  } finally {
    submitting.value = false
  }
}

onMounted(() => {
  loadData()
})
</script>

<style scoped lang="scss">
.inventory-manage-container {
  display: flex;
  flex-direction: column;
  gap: 14px;

  .search-card {
    :deep(.el-card__body) {
      padding-bottom: 2px;
    }
  }

  .table-card {
    .table-toolbar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 14px;

      .toolbar-title {
        display: flex;
        flex-direction: column;
        gap: 3px;

        .main-title {
          font-size: 15px;
          font-weight: 600;
          color: var(--el-text-color-primary);
        }

        .sub-title {
          font-size: 12px;
          color: var(--el-text-color-secondary);
        }
      }

      .toolbar-actions {
        display: flex;
        align-items: center;
        gap: 10px;
      }
    }

    .stock-cell {
      display: inline-flex;
      align-items: center;
      gap: 4px;

      .stock-qty {
        font-weight: 700;
        font-family: monospace;
      }

      .stock-unit {
        color: var(--el-text-color-secondary);
      }
    }

    .pagination-wrapper {
      margin-top: 14px;
      display: flex;
      justify-content: flex-end;
    }
  }
}
</style>

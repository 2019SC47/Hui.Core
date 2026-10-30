<template>
  <div class="page-container">
    <div class="page-header">
      <div class="header-info">
        <h2 class="page-title">库位管理</h2>
        <p class="page-desc">按仓库维护库区与库位；同一仓库内库位编码唯一</p>
      </div>
    </div>

    <el-card shadow="never">
      <el-form inline @submit.prevent>
        <el-form-item label="仓库">
          <el-select
            v-model="query.warehouseId"
            clearable
            filterable
            placeholder="全部仓库"
            style="width: 200px"
            @change="onFilterWarehouseChange"
          >
            <el-option v-for="item in warehouses" :key="item.id" :label="warehouseLabel(item)" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="库区">
          <el-select
            v-model="query.zoneCode"
            clearable
            filterable
            placeholder="先选仓库"
            :disabled="!query.warehouseId"
            :loading="zoneLoading"
            style="width: 160px"
            @change="searchLocations"
          >
            <el-option v-for="zone in filterZones" :key="zone.zoneCode" :label="zoneLabel(zone)" :value="zone.zoneCode" />
          </el-select>
        </el-form-item>
        <el-form-item label="关键字">
          <el-input
            v-model="query.keyword"
            placeholder="库位编码 / 名称"
            clearable
            style="width: 180px"
            @keyup.enter="searchLocations"
          />
        </el-form-item>
        <el-form-item label="状态">
          <el-select v-model="query.enabled" clearable placeholder="全部" style="width: 110px" @change="searchLocations">
            <el-option label="启用" :value="true" />
            <el-option label="停用" :value="false" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="searchLocations">查询</el-button>
          <el-button type="success" @click="openLocationForm()">新增库位</el-button>
        </el-form-item>
      </el-form>

      <el-table :data="locations" v-loading="loading" border>
        <el-table-column prop="warehouseName" label="仓库" min-width="150" show-overflow-tooltip>
          <template #default="{ row }">{{ warehouseColumnLabel(row as WmsLocation) }}</template>
        </el-table-column>
        <el-table-column prop="zoneCode" label="库区" width="110" show-overflow-tooltip />
        <el-table-column prop="code" label="库位编码" width="150" show-overflow-tooltip />
        <el-table-column prop="name" label="库位名称" min-width="160" show-overflow-tooltip />
        <el-table-column label="容量" width="100" align="right">
          <template #default="{ row }">{{ (row as WmsLocation).capacity ?? '—' }}</template>
        </el-table-column>
        <el-table-column label="状态" width="90" align="center">
          <template #default="{ row }">
            <el-tag :type="(row as WmsLocation).enabled ? 'success' : 'info'" effect="plain">
              {{ (row as WmsLocation).enabled ? '启用' : '停用' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="更新时间" width="170">
          <template #default="{ row }">{{ fmtDateTime((row as WmsLocation).updatedAt) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="80" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openLocationForm(row as WmsLocation)">编辑</el-button>
          </template>
        </el-table-column>
        <template #empty>
          <ErrorState v-if="loadError" @retry="loadLocations" />
          <EmptyState
            v-else
            :description="hasFilter ? '没有找到符合条件的库位' : '还没有库位，点击右上角「新增库位」创建第一个。'"
          />
        </template>
      </el-table>
      <PaginationBar
        :page-index="query.pageIndex ?? 1"
        :page-size="query.pageSize ?? 20"
        :total="total"
        @change="handlePageChange"
        @refresh="loadLocations"
      />
    </el-card>

    <el-dialog v-model="formVisible" :title="form.id ? '编辑库位' : '新增库位'" width="520px" :close-on-click-modal="false" @closed="formRef?.clearValidate()">
      <el-form ref="formRef" :model="form" :rules="formRules" label-width="90px">
        <el-form-item label="仓库" prop="warehouseId">
          <el-select
            v-model="form.warehouseId"
            filterable
            placeholder="选择仓库"
            style="width: 100%"
            :disabled="!!form.id"
            @change="onFormWarehouseChange"
          >
            <el-option
              v-for="item in warehouses"
              :key="item.id"
              :label="warehouseLabel(item)"
              :value="item.id"
              :disabled="!item.enabled"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="库区" prop="zoneCode">
          <el-select
            v-model="form.zoneCode"
            filterable
            allow-create
            default-first-option
            placeholder="选择已有库区或输入新库区"
            style="width: 100%"
            :loading="formZoneLoading"
          >
            <el-option v-for="zone in formZones" :key="zone.zoneCode" :label="zoneLabel(zone)" :value="zone.zoneCode" />
          </el-select>
        </el-form-item>
        <el-form-item label="库位编码" prop="code">
          <el-input v-model="form.code" maxlength="50" show-word-limit placeholder="同一仓库内唯一" />
        </el-form-item>
        <el-form-item label="库位名称" prop="name">
          <el-input v-model="form.name" maxlength="100" show-word-limit />
        </el-form-item>
        <el-form-item label="容量" prop="capacity">
          <el-input-number v-model="form.capacity" :min="0" :max="99999999999999" :controls="false" style="width: 100%" placeholder="选填" />
        </el-form-item>
        <el-form-item label="启用" prop="enabled">
          <el-switch v-model="form.enabled" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="formVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="saveLocation">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import type { FormInstance, FormRules } from 'element-plus'
import { ElMessage } from 'element-plus'
import PaginationBar from '@/components/common/PaginationBar.vue'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'
import { fmtDateTime } from '@/views/erp/purchase/shared'
import {
  getWmsWarehouseOptionsApi, getWmsLocationZonesApi, getWmsLocationsApi, saveWmsLocationApi,
  type WmsLocation, type WmsLocationQuery, type WmsLocationZone, type WmsWarehouseOption
} from '@/api/wms'

const query = reactive<WmsLocationQuery>({ pageIndex: 1, pageSize: 20 })
const locations = ref<WmsLocation[]>([])
const total = ref(0)
const loading = ref(false)
const loadError = ref(false)
const hasFilter = computed(() => Boolean(query.warehouseId || query.zoneCode || query.keyword || query.enabled !== undefined))

const warehouses = ref<WmsWarehouseOption[]>([])
const filterZones = ref<WmsLocationZone[]>([])
const zoneLoading = ref(false)

const formVisible = ref(false)
const saving = ref(false)
const formRef = ref<FormInstance>()
const form = reactive({
  id: null as string | null,
  expectedRevision: undefined as number | undefined,
  warehouseId: '',
  zoneCode: '',
  code: '',
  name: '',
  capacity: null as number | null,
  enabled: true
})
const formRules: FormRules = {
  warehouseId: [{ required: true, message: '请选择仓库', trigger: 'change' }],
  zoneCode: [
    { required: true, whitespace: true, message: '请填写库区', trigger: 'change' },
    { max: 30, message: '库区最长 30 字', trigger: 'change' }
  ],
  code: [{ required: true, whitespace: true, message: '请输入库位编码', trigger: 'blur' }],
  name: [{ required: true, whitespace: true, message: '请输入库位名称', trigger: 'blur' }]
}
const formZones = ref<WmsLocationZone[]>([])
const formZoneLoading = ref(false)

function warehouseLabel(item: WmsWarehouseOption): string {
  return item.enabled ? `${item.name}（${item.code}）` : `${item.name}（${item.code}，停用）`
}

function warehouseColumnLabel(row: WmsLocation): string {
  return row.warehouseCode ? `${row.warehouseName}（${row.warehouseCode}）` : row.warehouseName
}

function zoneLabel(zone: WmsLocationZone): string {
  return `${zone.zoneCode}（${zone.locationCount} 个库位）`
}

function searchLocations() {
  query.pageIndex = 1
  loadLocations()
}

async function loadLocations() {
  loading.value = true
  loadError.value = false
  try {
    const result = await getWmsLocationsApi({
      pageIndex: query.pageIndex,
      pageSize: query.pageSize,
      warehouseId: query.warehouseId || undefined,
      zoneCode: query.zoneCode || undefined,
      keyword: query.keyword?.trim() || undefined,
      enabled: query.enabled
    })
    locations.value = result.items
    total.value = result.totalCount
  } catch {
    locations.value = []
    total.value = 0
    loadError.value = true
  } finally {
    loading.value = false
  }
}

function handlePageChange(page: { pageIndex: number; pageSize: number }) {
  query.pageIndex = page.pageIndex
  query.pageSize = page.pageSize
  loadLocations()
}

async function loadWarehouses() {
  try {
    warehouses.value = await getWmsWarehouseOptionsApi()
  } catch {
    warehouses.value = []
  }
}

async function loadFilterZones(warehouseId: string) {
  if (!warehouseId) {
    filterZones.value = []
    return
  }
  zoneLoading.value = true
  try {
    filterZones.value = await getWmsLocationZonesApi(warehouseId)
  } catch {
    filterZones.value = []
  } finally {
    zoneLoading.value = false
  }
}

function onFilterWarehouseChange(warehouseId: string | undefined) {
  query.zoneCode = undefined
  loadFilterZones(warehouseId || '')
  searchLocations()
}

async function loadFormZones(warehouseId: string) {
  if (!warehouseId) {
    formZones.value = []
    return
  }
  formZoneLoading.value = true
  try {
    formZones.value = await getWmsLocationZonesApi(warehouseId)
  } catch {
    formZones.value = []
  } finally {
    formZoneLoading.value = false
  }
}

function onFormWarehouseChange(warehouseId: string) {
  form.zoneCode = ''
  loadFormZones(warehouseId)
}

function openLocationForm(row?: WmsLocation) {
  form.id = row?.id ?? null
  form.expectedRevision = row?.revision
  form.warehouseId = row?.warehouseId ?? ''
  form.zoneCode = row?.zoneCode ?? ''
  form.code = row?.code ?? ''
  form.name = row?.name ?? ''
  form.capacity = row?.capacity ?? null
  form.enabled = row?.enabled ?? true
  formVisible.value = true
  loadFormZones(form.warehouseId)
}

async function saveLocation() {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return
  const zoneCode = typeof form.zoneCode === 'string' ? form.zoneCode.trim() : form.zoneCode
  saving.value = true
  try {
    const saved = await saveWmsLocationApi({
      id: form.id,
      expectedRevision: form.id ? form.expectedRevision : undefined,
      warehouseId: form.warehouseId,
      zoneCode,
      code: form.code.trim(),
      name: form.name.trim(),
      capacity: form.capacity ?? null,
      enabled: form.enabled
    })
    ElMessage.success('库位已保存')
    formVisible.value = false
    // 保存的可能是新库区，筛选下拉同步刷新
    if (query.warehouseId && query.warehouseId === saved.warehouseId) loadFilterZones(query.warehouseId)
    await loadLocations()
  } finally {
    saving.value = false
  }
}

onMounted(() => {
  loadWarehouses()
  loadLocations()
})
</script>

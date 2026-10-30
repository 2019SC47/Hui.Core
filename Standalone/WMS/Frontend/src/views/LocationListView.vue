<script setup lang="ts">
import { computed, nextTick, onMounted, reactive, ref } from 'vue'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import { ApiError, errorMessage } from '../api/client'
import {
  getLocationZonesApi,
  getLocationsApi,
  getWarehouseOptionsApi,
  saveLocationApi,
  type WmsLocation,
  type WmsLocationZone,
  type WmsWarehouseOption
} from '../api/wms'

const warehouses = ref<WmsWarehouseOption[]>([])
const warehouseError = ref('')
const zones = ref<WmsLocationZone[]>([])
const zoneError = ref('')
const zoneLoading = ref(false)
const filters = reactive({ warehouseId: '', zoneCode: '', keyword: '', enabled: '' as '' | 'true' | 'false' })
const rows = ref<WmsLocation[]>([])
const total = ref(0)
const pageIndex = ref(1)
const pageSize = ref(20)
const loading = ref(false)
const loadError = ref('')
const forbidden = ref(false)

const dialogVisible = ref(false)
const editing = ref<WmsLocation | null>(null)
const formRef = ref<FormInstance>()
const form = reactive({
  warehouseId: '',
  zoneCode: '',
  code: '',
  name: '',
  capacity: undefined as number | undefined,
  enabled: true
})
const saving = ref(false)
const dialogError = ref('')
const rules: FormRules = {
  warehouseId: [{ required: true, message: '请选择仓库', trigger: 'change' }],
  zoneCode: [{ required: true, message: '请填写库区', trigger: 'blur' }],
  code: [{ required: true, message: '请填写库位编码', trigger: 'blur' }],
  name: [{ required: true, message: '请填写库位名称', trigger: 'blur' }],
  capacity: [{
    validator: (_rule, value, callback) =>
      value === undefined || value === null || value >= 0 ? callback() : callback(new Error('容量不能为负数')),
    trigger: 'change'
  }]
}

const hasFilters = computed(() =>
  Boolean(filters.warehouseId || filters.zoneCode.trim() || filters.keyword.trim() || filters.enabled))
const emptyDescription = computed(() =>
  hasFilters.value ? '没有找到符合条件的库位，可清除筛选后查看全部' : '还没有库位，先为仓库创建第一个库位')
const zonePlaceholder = computed(() => (filters.warehouseId ? '全部库区' : '先选择仓库'))

function warehouseLabel(option: WmsWarehouseOption): string {
  return `${option.code} ${option.name}${option.enabled ? '' : '（已停用）'}`
}

function formatDate(value: string | null): string {
  if (!value) return '—'
  return new Date(value).toLocaleString('zh-CN', { hour12: false })
}

async function loadWarehouses(): Promise<void> {
  warehouseError.value = ''
  try {
    warehouses.value = await getWarehouseOptionsApi()
  } catch (error) {
    warehouseError.value = errorMessage(error)
  }
}

async function loadZones(): Promise<void> {
  zones.value = []
  zoneError.value = ''
  if (!filters.warehouseId) return
  zoneLoading.value = true
  try {
    zones.value = await getLocationZonesApi(filters.warehouseId)
  } catch (error) {
    zoneError.value = errorMessage(error)
  } finally {
    zoneLoading.value = false
  }
}

async function onWarehouseChange(): Promise<void> {
  filters.zoneCode = ''
  await loadZones()
  search()
}

async function load(): Promise<void> {
  loading.value = true
  loadError.value = ''
  forbidden.value = false
  try {
    const result = await getLocationsApi({
      warehouseId: filters.warehouseId || undefined,
      zoneCode: filters.zoneCode.trim() || undefined,
      keyword: filters.keyword.trim() || undefined,
      enabled: filters.enabled === '' ? undefined : filters.enabled === 'true',
      pageIndex: pageIndex.value,
      pageSize: pageSize.value
    })
    rows.value = result.items
    total.value = result.totalCount
  } catch (error) {
    forbidden.value = error instanceof ApiError && error.isForbidden
    loadError.value = errorMessage(error)
  } finally {
    loading.value = false
  }
}

function search(): void {
  pageIndex.value = 1
  load()
}

function reset(): void {
  filters.warehouseId = ''
  filters.zoneCode = ''
  filters.keyword = ''
  filters.enabled = ''
  zones.value = []
  zoneError.value = ''
  search()
}

function changePage(value: number): void {
  pageIndex.value = value
  load()
}

function openCreate(): void {
  editing.value = null
  form.warehouseId = filters.warehouseId
  form.zoneCode = filters.zoneCode.trim()
  form.code = ''
  form.name = ''
  form.capacity = undefined
  form.enabled = true
  dialogError.value = ''
  dialogVisible.value = true
  nextTick(() => formRef.value?.clearValidate())
}

function openEdit(row: WmsLocation): void {
  editing.value = row
  form.warehouseId = row.warehouseId
  form.zoneCode = row.zoneCode
  form.code = row.code
  form.name = row.name
  form.capacity = row.capacity ?? undefined
  form.enabled = row.enabled
  dialogError.value = ''
  dialogVisible.value = true
  nextTick(() => formRef.value?.clearValidate())
}

async function submit(): Promise<void> {
  if (!formRef.value) return
  const valid = await formRef.value.validate().catch(() => false)
  if (!valid) return
  saving.value = true
  dialogError.value = ''
  try {
    await saveLocationApi({
      id: editing.value?.id ?? null,
      expectedRevision: editing.value?.revision ?? null,
      warehouseId: form.warehouseId,
      zoneCode: form.zoneCode.trim(),
      code: form.code.trim(),
      name: form.name.trim(),
      capacity: form.capacity ?? null,
      enabled: form.enabled
    })
    dialogVisible.value = false
    ElMessage.success('保存成功')
    await load()
  } catch (error) {
    dialogError.value = errorMessage(error)
  } finally {
    saving.value = false
  }
}

onMounted(async () => {
  await loadWarehouses()
  await load()
})
</script>

<template>
  <div>
    <div class="page-head">
      <div>
        <h1 class="page-title">库位管理</h1>
        <p class="page-desc">维护仓库内的库区与库位，供上架选择。仓库来自 ERP，不在此新建。</p>
      </div>
      <el-button type="primary" @click="openCreate">新建库位</el-button>
    </div>

    <div class="panel filter-panel">
      <div class="filter-bar">
        <el-select v-model="filters.warehouseId" placeholder="全部仓库" clearable @change="onWarehouseChange">
          <el-option v-for="option in warehouses" :key="option.id" :label="warehouseLabel(option)" :value="option.id" />
        </el-select>
        <el-select
          v-model="filters.zoneCode"
          :placeholder="zonePlaceholder"
          clearable
          :disabled="!filters.warehouseId"
          :loading="zoneLoading"
          @change="search"
        >
          <el-option
            v-for="zone in zones"
            :key="zone.zoneCode"
            :label="`${zone.zoneCode}（${zone.locationCount}）`"
            :value="zone.zoneCode"
          />
        </el-select>
        <el-input v-model="filters.keyword" placeholder="库位编码或名称" clearable @keyup.enter="search" />
        <el-select v-model="filters.enabled" placeholder="全部状态" @change="search">
          <el-option label="全部状态" value="" />
          <el-option label="启用" value="true" />
          <el-option label="停用" value="false" />
        </el-select>
        <el-button type="primary" @click="search">查询</el-button>
        <el-button v-if="hasFilters" @click="reset">清除筛选</el-button>
      </div>
      <el-alert
        v-if="warehouseError"
        class="warehouse-alert"
        type="warning"
        :closable="false"
        show-icon
        :title="`仓库列表暂时无法加载：${warehouseError}`"
      />
      <el-alert
        v-if="zoneError"
        class="warehouse-alert"
        type="warning"
        :closable="false"
        show-icon
        :title="`库区列表暂时无法加载：${zoneError}`"
      />
    </div>

    <div v-if="loadError" class="panel error-panel">
      <el-result
        :icon="forbidden ? 'warning' : 'error'"
        :title="forbidden ? '没有查看库位的权限' : '库位加载失败'"
        :sub-title="forbidden ? '请联系管理员分配 wms.manage 权限后再访问。' : loadError"
      >
        <template #extra>
          <el-button v-if="!forbidden" @click="load">重试</el-button>
        </template>
      </el-result>
    </div>

    <div v-else class="panel table-wrap">
      <el-table v-loading="loading" :data="rows" border empty-text=" ">
        <el-table-column label="仓库" min-width="180">
          <template #default="{ row }">
            <div>{{ row.warehouseCode }}</div>
            <div class="cell-muted">{{ row.warehouseName }}</div>
          </template>
        </el-table-column>
        <el-table-column prop="zoneCode" label="库区" width="100" />
        <el-table-column prop="code" label="库位编码" width="130" />
        <el-table-column prop="name" label="库位名称" min-width="160" show-overflow-tooltip />
        <el-table-column label="容量" width="110" align="right">
          <template #default="{ row }">
            <span class="num">{{ row.capacity ?? '—' }}</span>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="90">
          <template #default="{ row }">
            <el-tag :type="row.enabled ? 'success' : 'info'" effect="plain">{{ row.enabled ? '启用' : '停用' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="更新时间" width="170">
          <template #default="{ row }">
            <span class="cell-muted num">{{ formatDate(row.updatedAt) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="90" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
          </template>
        </el-table-column>
        <template #empty>
          <el-empty :description="emptyDescription">
            <el-button v-if="hasFilters" @click="reset">清除筛选</el-button>
            <el-button v-else type="primary" @click="openCreate">新建库位</el-button>
          </el-empty>
        </template>
      </el-table>
      <div v-if="total > 0" class="pager">
        <el-pagination
          layout="total, prev, pager, next"
          :total="total"
          :page-size="pageSize"
          :current-page="pageIndex"
          @current-change="changePage"
        />
      </div>
    </div>

    <el-dialog v-model="dialogVisible" :title="editing ? '编辑库位' : '新建库位'" width="560px" :close-on-click-modal="false">
      <el-alert
        v-if="dialogError"
        class="dialog-alert"
        type="error"
        :closable="false"
        show-icon
        :title="dialogError"
      />
      <el-form ref="formRef" :model="form" :rules="rules" label-width="92px">
        <el-form-item label="仓库" prop="warehouseId">
          <el-select v-model="form.warehouseId" placeholder="选择 ERP 仓库" :disabled="Boolean(editing)" class="full-width">
            <el-option v-for="option in warehouses" :key="option.id" :label="warehouseLabel(option)" :value="option.id" />
          </el-select>
          <div v-if="editing" class="field-hint">仓库创建后不可修改。</div>
        </el-form-item>
        <el-form-item label="库区" prop="zoneCode">
          <el-input v-model="form.zoneCode" maxlength="30" placeholder="例如 A" />
        </el-form-item>
        <el-form-item label="库位编码" prop="code">
          <el-input v-model="form.code" maxlength="50" placeholder="例如 A-01-01" />
        </el-form-item>
        <el-form-item label="库位名称" prop="name">
          <el-input v-model="form.name" maxlength="100" placeholder="例如 一号货架一层" />
        </el-form-item>
        <el-form-item label="容量" prop="capacity">
          <el-input-number v-model="form.capacity" :min="0" :precision="4" controls-position="right" placeholder="可不填" />
        </el-form-item>
        <el-form-item label="启用">
          <el-switch v-model="form.enabled" />
          <span class="field-hint inline">停用后不能作为上架目标。</span>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="submit">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped>
.page-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; margin-bottom: 16px; }
.filter-panel { padding-bottom: 16px; }
.warehouse-alert { margin-top: 12px; }
.error-panel { margin-top: 16px; }
.pager { display: flex; justify-content: flex-end; margin-top: 16px; }
.cell-muted { color: var(--wms-muted); font-size: 12px; }
.dialog-alert { margin-bottom: 16px; }
.full-width { width: 100%; }
.field-hint { color: var(--wms-muted); font-size: 12px; margin-top: 4px; }
.field-hint.inline { margin: 0 0 0 12px; }
</style>

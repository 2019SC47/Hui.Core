<template>
  <div class="material-page">
    <header class="page-header">
      <div class="header-info">
        <h2>物料</h2>
        <p>按当前组织维护。基础单位必须是启用中的计量单位。已有采购单据的物料不能更改基础单位。没有删除，停用后新单据不能再选用。</p>
      </div>
      <div class="header-actions">
        <el-button type="primary" @click="openForm()">新增物料</el-button>
      </div>
    </header>

    <el-card shadow="never" class="search-card">
      <el-form :inline="true" @submit.prevent="search">
        <el-form-item label="关键字">
          <el-input v-model="keyword" placeholder="编码 / 名称" clearable style="width: 220px" @keyup.enter="search" />
        </el-form-item>
        <el-form-item label="分类">
          <el-select v-model="categoryFilter" clearable filterable placeholder="全部分类" style="width: 200px">
            <el-option
              v-for="item in categories"
              :key="item.id"
              :label="categoryOptionLabel(item)"
              :value="item.id"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="状态">
          <el-select v-model="statusFilter" style="width: 120px">
            <el-option label="全部状态" value="all" />
            <el-option label="启用" value="enabled" />
            <el-option label="停用" value="disabled" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="search">查询</el-button>
          <el-button @click="resetQuery">重置</el-button>
        </el-form-item>
      </el-form>
    </el-card>

    <el-card shadow="never" class="table-card">
      <div class="table-toolbar">
        <GridColumnSetting grid-key="erp-master-material" :columns="columns" @change="columns = $event" />
      </div>
      <el-table v-loading="loading" :data="rows" border>
        <el-table-column v-if="isColVisible('code')" prop="code" label="编码" width="140" show-overflow-tooltip />
        <el-table-column v-if="isColVisible('name')" prop="name" label="名称" min-width="180" show-overflow-tooltip />
        <el-table-column v-if="isColVisible('specification')" prop="specification" label="规格" min-width="140" show-overflow-tooltip />
        <el-table-column v-if="isColVisible('model')" prop="model" label="型号" width="120" show-overflow-tooltip />
        <el-table-column v-if="isColVisible('category')" label="分类" min-width="160" show-overflow-tooltip>
          <template #default="{ row }">{{ categoryLabel((row as ErpMaterialDto).categoryId) }}</template>
        </el-table-column>
        <el-table-column v-if="isColVisible('uom')" label="基础单位" width="140" show-overflow-tooltip>
          <template #default="{ row }">{{ uomLabel((row as ErpMaterialDto).baseUomId) }}</template>
        </el-table-column>
        <el-table-column v-if="isColVisible('stockManaged')" label="管理库存" width="100" align="center">
          <template #default="{ row }">{{ row.stockManaged ? '是' : '否' }}</template>
        </el-table-column>
        <el-table-column v-if="isColVisible('safetyStock')" label="安全库存" width="120" align="right">
          <template #default="{ row }">{{ formatQty(row.safetyStock) }}</template>
        </el-table-column>
        <el-table-column v-if="isColVisible('enabled')" label="状态" width="88" align="center">
          <template #default="{ row }">
            <el-tag :type="row.enabled ? 'success' : 'info'" size="small">{{ row.enabled ? '启用' : '停用' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="120" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openForm(row as ErpMaterialDto)">编辑</el-button>
            <el-button link type="primary" @click="toggleEnabled(row as ErpMaterialDto)">{{ row.enabled ? '停用' : '启用' }}</el-button>
          </template>
        </el-table-column>
        <template #empty>
          <ErrorState v-if="loadError" @retry="load" />
          <EmptyState v-else :description="emptyDescription" />
        </template>
      </el-table>
      <PaginationBar
        :page-index="pageIndex"
        :page-size="pageSize"
        :total="total"
        @change="handlePageChange"
        @refresh="load"
      />
    </el-card>

    <el-dialog v-model="formVisible" :title="form.id ? '编辑物料' : '新增物料'" width="640px" destroy-on-close>
      <el-alert v-if="uomBlocked" class="form-alert" type="warning" :closable="false" show-icon :title="uomBlocked" />
      <el-alert v-if="categoryBlocked" class="form-alert" type="warning" :closable="false" show-icon :title="categoryBlocked" />
      <el-alert
        v-if="form.id"
        class="form-alert"
        type="info"
        :closable="false"
        show-icon
        title="已有采购单据时不能更改基础单位。"
      />
      <el-form ref="formRef" :model="form" :rules="rules" label-width="96px">
        <el-form-item label="编码" prop="code">
          <el-input v-model="form.code" maxlength="50" />
        </el-form-item>
        <el-form-item label="名称" prop="name">
          <el-input v-model="form.name" maxlength="200" />
        </el-form-item>
        <el-form-item label="规格">
          <el-input v-model="form.specification" maxlength="300" />
        </el-form-item>
        <el-form-item label="型号">
          <el-input v-model="form.model" maxlength="200" />
        </el-form-item>
        <el-form-item label="分类">
          <el-select v-model="form.categoryId" clearable filterable placeholder="可不选" style="width: 100%">
            <el-option
              v-for="item in enabledCategories"
              :key="item.id"
              :label="`${item.name}（${item.code}）`"
              :value="item.id"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="基础单位" prop="baseUomId">
          <el-select v-model="form.baseUomId" filterable placeholder="选择启用中的计量单位" style="width: 100%">
            <el-option
              v-for="item in enabledUoms"
              :key="item.id"
              :label="`${item.name}（${item.code}）`"
              :value="item.id"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="安全库存" prop="safetyStock">
          <el-input-number v-model="form.safetyStock" :min="0" :precision="4" :step="1" />
        </el-form-item>
        <el-form-item label="管理库存">
          <el-switch v-model="form.stockManaged" />
        </el-form-item>
        <el-form-item label="启用">
          <el-switch v-model="form.enabled" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="formVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import GridColumnSetting, { type GridColumnItem } from '@/components/common/GridColumnSetting.vue'
import PaginationBar from '@/components/common/PaginationBar.vue'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'
import {
  disableErpMaterialApi,
  enableErpMaterialApi,
  getErpMaterialCategoriesApi,
  getErpMaterialsApi,
  getErpUomsApi,
  saveErpMaterialApi,
  type ErpMaterialCategoryDto,
  type ErpMaterialDto,
  type ErpUomDto
} from '@/api/erp-master'

const keyword = ref('')
const categoryFilter = ref('')
const statusFilter = ref<'all' | 'enabled' | 'disabled'>('all')
const pageIndex = ref(1)
const pageSize = ref(20)
const total = ref(0)
const rows = ref<ErpMaterialDto[]>([])
const categories = ref<ErpMaterialCategoryDto[]>([])
const uoms = ref<ErpUomDto[]>([])
const loading = ref(false)
const loadError = ref(false)
const saving = ref(false)
const formVisible = ref(false)
const uomBlocked = ref('')
const categoryBlocked = ref('')
const formRef = ref<FormInstance>()
const form = reactive({
  id: null as string | null,
  code: '',
  name: '',
  specification: '',
  model: '',
  categoryId: '' as string,
  baseUomId: '' as string,
  stockManaged: true,
  safetyStock: 0,
  enabled: true
})

const safetyStockMax = 99999999999999.9999
const rules: FormRules = {
  code: [{ required: true, message: '请填写物料编码', trigger: 'blur' }],
  name: [{ required: true, message: '请填写物料名称', trigger: 'blur' }],
  baseUomId: [{ required: true, message: '请选择基础单位', trigger: 'change' }],
  safetyStock: [{
    validator: (_rule, value, callback) => {
      if (typeof value !== 'number' || Number.isNaN(value) || value < 0) callback(new Error('安全库存不能为负数'))
      else if (value > safetyStockMax) callback(new Error('安全库存超出可保存范围'))
      else callback()
    },
    trigger: 'change'
  }]
}

const columns = ref<GridColumnItem[]>([
  { prop: 'code', label: '编码', visible: true },
  { prop: 'name', label: '名称', visible: true },
  { prop: 'specification', label: '规格', visible: true },
  { prop: 'model', label: '型号', visible: true },
  { prop: 'category', label: '分类', visible: true },
  { prop: 'uom', label: '基础单位', visible: true },
  { prop: 'stockManaged', label: '管理库存', visible: true },
  { prop: 'safetyStock', label: '安全库存', visible: true },
  { prop: 'enabled', label: '状态', visible: true }
])

const enabledCategories = computed(() => categories.value.filter(item => item.enabled))
const enabledUoms = computed(() => uoms.value.filter(item => item.enabled))
const hasFilter = computed(() => keyword.value.trim().length > 0 || statusFilter.value !== 'all' || !!categoryFilter.value)
const emptyDescription = computed(() =>
  hasFilter.value ? '没有找到符合条件的物料' : '还没有物料。采购和库存要选物料时，先新增一个。'
)

function isColVisible(prop: string): boolean {
  return columns.value.find(item => item.prop === prop)?.visible !== false
}

function categoryOptionLabel(item: ErpMaterialCategoryDto): string {
  return item.enabled ? `${item.name}（${item.code}）` : `${item.name}（${item.code}，已停用）`
}

function categoryLabel(id?: string | null): string {
  if (!id) return '—'
  const found = categories.value.find(item => item.id === id)
  if (!found) return '分类不在当前组织或已停用'
  return found.enabled ? `${found.name}（${found.code}）` : `${found.name}（已停用）`
}

function uomLabel(id?: string | null): string {
  if (!id) return '—'
  const found = uoms.value.find(item => item.id === id)
  if (!found) return '基础单位不存在或已停用'
  return found.enabled ? `${found.name}（${found.code}）` : `${found.name}（已停用）`
}

function formatQty(value: number): string {
  return value.toLocaleString('zh-CN', { maximumFractionDigits: 4 })
}

async function loadLookups() {
  const [categoryResult, uomResult] = await Promise.allSettled([
    getErpMaterialCategoriesApi(),
    getErpUomsApi()
  ])
  categories.value = categoryResult.status === 'fulfilled' ? categoryResult.value : []
  uoms.value = uomResult.status === 'fulfilled' ? uomResult.value : []
}

async function load() {
  loading.value = true
  loadError.value = false
  try {
    const result = await getErpMaterialsApi({
      pageIndex: pageIndex.value,
      pageSize: pageSize.value,
      keyword: keyword.value.trim() || undefined,
      categoryId: categoryFilter.value || undefined,
      enabled: statusFilter.value === 'all' ? undefined : statusFilter.value === 'enabled'
    })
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

function search() {
  pageIndex.value = 1
  load()
}

function resetQuery() {
  keyword.value = ''
  categoryFilter.value = ''
  statusFilter.value = 'all'
  search()
}

function handlePageChange(page: { pageIndex: number; pageSize: number }) {
  pageIndex.value = page.pageIndex
  pageSize.value = page.pageSize
  load()
}

function openForm(row?: ErpMaterialDto) {
  form.id = row?.id ?? null
  form.code = row?.code ?? ''
  form.name = row?.name ?? ''
  form.specification = row?.specification ?? ''
  form.model = row?.model ?? ''
  form.stockManaged = row?.stockManaged ?? true
  form.safetyStock = row?.safetyStock ?? 0
  form.enabled = row?.enabled ?? true
  const category = row?.categoryId ? categories.value.find(item => item.id === row.categoryId) : undefined
  form.categoryId = category?.enabled ? category.id : ''
  categoryBlocked.value = row?.categoryId && !category?.enabled
    ? '当前分类已停用或不在当前组织。保存前请改选启用中的分类，或清空分类。'
    : ''
  const uom = row?.baseUomId ? uoms.value.find(item => item.id === row.baseUomId) : undefined
  form.baseUomId = uom?.enabled ? uom.id : ''
  uomBlocked.value = row && !uom?.enabled
    ? '当前基础单位已停用或不存在。请改选启用中的单位；若该物料已有采购单据，服务端会拒绝更改。'
    : ''
  formVisible.value = true
}

async function save() {
  if (!formRef.value || !(await formRef.value.validate())) return
  saving.value = true
  try {
    await saveErpMaterialApi({
      id: form.id,
      code: form.code.trim(),
      name: form.name.trim(),
      specification: form.specification.trim() || null,
      model: form.model.trim() || null,
      categoryId: form.categoryId || null,
      baseUomId: form.baseUomId,
      stockManaged: form.stockManaged,
      safetyStock: form.safetyStock,
      enabled: form.enabled
    })
    formVisible.value = false
    ElMessage.success('保存成功')
    await load()
  } finally {
    saving.value = false
  }
}

async function toggleEnabled(row: ErpMaterialDto) {
  if (row.enabled) {
    try {
      await ElMessageBox.confirm(`停用物料「${row.name}」后，新的采购和库存单据不能再选用它。`, '停用物料', { type: 'warning' })
    } catch {
      return
    }
    await disableErpMaterialApi(row.id)
    ElMessage.success('已停用')
  } else {
    await enableErpMaterialApi(row.id)
    ElMessage.success('已启用')
  }
  await load()
}

onMounted(async () => {
  await loadLookups()
  await load()
})
</script>

<style scoped>
.table-card {
  margin-top: 16px;
}

.table-toolbar {
  display: flex;
  justify-content: flex-end;
  margin-bottom: 8px;
}

.form-alert {
  margin-bottom: 16px;
}
</style>

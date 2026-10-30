<template>
  <div class="uom-page">
    <header class="page-header">
      <div class="header-info">
        <h2>计量单位</h2>
        <p>全组织共用。小数位为 0 到 4。已被物料或采购单据引用的单位不能删除，请停用。</p>
      </div>
      <div class="header-actions">
        <el-button type="primary" @click="openForm()">新增单位</el-button>
      </div>
    </header>

    <el-card shadow="never" class="search-card">
      <el-form :inline="true" @submit.prevent="reload">
        <el-form-item label="关键字">
          <el-input
            v-model="keyword"
            placeholder="编码 / 名称"
            clearable
            style="width: 220px"
          />
        </el-form-item>
        <el-form-item label="状态">
          <el-select v-model="statusFilter" style="width: 120px" @change="reload">
            <el-option label="全部状态" value="all" />
            <el-option label="启用" value="enabled" />
            <el-option label="停用" value="disabled" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="reload">查询</el-button>
          <el-button @click="resetQuery">重置</el-button>
        </el-form-item>
      </el-form>
    </el-card>

    <el-card shadow="never" class="table-card">
      <div class="table-toolbar">
        <GridColumnSetting grid-key="erp-master-uom" :columns="columns" @change="columns = $event" />
      </div>
      <el-table v-loading="loading" :data="visibleRows" border>
        <el-table-column v-if="isColVisible('code')" prop="code" label="编码" width="140" show-overflow-tooltip />
        <el-table-column v-if="isColVisible('name')" prop="name" label="名称" min-width="180" show-overflow-tooltip />
        <el-table-column v-if="isColVisible('precisionDigits')" label="小数位" width="100" align="right">
          <template #default="{ row }">{{ row.precisionDigits }}</template>
        </el-table-column>
        <el-table-column v-if="isColVisible('enabled')" label="状态" width="88" align="center">
          <template #default="{ row }">
            <el-tag :type="row.enabled ? 'success' : 'info'" size="small">{{ row.enabled ? '启用' : '停用' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="168" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openForm(row as ErpUomDto)">编辑</el-button>
            <el-button link type="primary" @click="toggleEnabled(row as ErpUomDto)">{{ row.enabled ? '停用' : '启用' }}</el-button>
            <el-button link type="danger" @click="remove(row as ErpUomDto)">删除</el-button>
          </template>
        </el-table-column>
        <template #empty>
          <ErrorState v-if="loadError" @retry="reload" />
          <EmptyState v-else :description="emptyDescription" />
        </template>
      </el-table>
    </el-card>

    <el-dialog v-model="formVisible" :title="form.id ? '编辑单位' : '新增单位'" width="520px" destroy-on-close>
      <el-form ref="formRef" :model="form" :rules="rules" label-width="88px">
        <el-form-item label="编码" prop="code">
          <el-input v-model="form.code" maxlength="30" placeholder="保存后按大写存储" />
        </el-form-item>
        <el-form-item label="名称" prop="name">
          <el-input v-model="form.name" maxlength="100" />
        </el-form-item>
        <el-form-item label="小数位" prop="precisionDigits">
          <el-input-number v-model="form.precisionDigits" :min="0" :max="4" :step="1" :precision="0" />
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
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'
import { deleteErpUomApi, getErpUomsApi, saveErpUomApi, type ErpUomDto } from '@/api/erp-master'

const keyword = ref('')
const statusFilter = ref<'all' | 'enabled' | 'disabled'>('all')
const rows = ref<ErpUomDto[]>([])
const loading = ref(false)
const loadError = ref(false)
const saving = ref(false)
const formVisible = ref(false)
const formRef = ref<FormInstance>()
const form = reactive({
  id: null as string | null,
  code: '',
  name: '',
  precisionDigits: 4,
  enabled: true
})

const rules: FormRules = {
  code: [{ required: true, message: '请填写单位编码', trigger: 'blur' }],
  name: [{ required: true, message: '请填写单位名称', trigger: 'blur' }],
  precisionDigits: [{
    validator: (_rule, value, callback) => {
      if (!Number.isInteger(value) || value < 0 || value > 4) callback(new Error('小数位只能是 0 到 4'))
      else callback()
    },
    trigger: 'change'
  }]
}

const columns = ref<GridColumnItem[]>([
  { prop: 'code', label: '编码', visible: true },
  { prop: 'name', label: '名称', visible: true },
  { prop: 'precisionDigits', label: '小数位', visible: true },
  { prop: 'enabled', label: '状态', visible: true }
])

const hasFilter = computed(() => keyword.value.trim().length > 0 || statusFilter.value !== 'all')
const visibleRows = computed(() => {
  const text = keyword.value.trim().toLowerCase()
  if (!text) return rows.value
  return rows.value.filter(row => row.code.toLowerCase().includes(text) || row.name.toLowerCase().includes(text))
})
const emptyDescription = computed(() =>
  hasFilter.value ? '没有找到符合条件的计量单位' : '还没有计量单位。物料和采购行要选单位时，先新增一个。'
)

function isColVisible(prop: string): boolean {
  return columns.value.find(item => item.prop === prop)?.visible !== false
}

async function reload() {
  loading.value = true
  loadError.value = false
  try {
    rows.value = await getErpUomsApi(statusFilter.value === 'all' ? undefined : statusFilter.value === 'enabled')
  } catch {
    loadError.value = true
    rows.value = []
  } finally {
    loading.value = false
  }
}

function resetQuery() {
  keyword.value = ''
  statusFilter.value = 'all'
  reload()
}

function openForm(row?: ErpUomDto) {
  form.id = row?.id ?? null
  form.code = row?.code ?? ''
  form.name = row?.name ?? ''
  form.precisionDigits = row?.precisionDigits ?? 4
  form.enabled = row?.enabled ?? true
  formVisible.value = true
}

async function save() {
  if (!formRef.value || !(await formRef.value.validate())) return
  saving.value = true
  try {
    await saveErpUomApi({
      id: form.id,
      code: form.code.trim().toUpperCase(),
      name: form.name.trim(),
      precisionDigits: form.precisionDigits,
      enabled: form.enabled
    })
    formVisible.value = false
    ElMessage.success('保存成功')
    await reload()
  } finally {
    saving.value = false
  }
}

async function toggleEnabled(row: ErpUomDto) {
  if (row.enabled) {
    try {
      await ElMessageBox.confirm(`停用单位「${row.name}」后，新的物料和采购行不能再选用它。`, '停用单位', { type: 'warning' })
    } catch {
      return
    }
  }
  await saveErpUomApi({
    id: row.id,
    code: row.code,
    name: row.name,
    precisionDigits: row.precisionDigits,
    enabled: !row.enabled
  })
  ElMessage.success(row.enabled ? '已停用' : '已启用')
  await reload()
}

async function remove(row: ErpUomDto) {
  try {
    await ElMessageBox.confirm(
      `删除单位「${row.name}」？已被物料或采购单据引用的单位无法删除，请改为停用。`,
      '删除单位',
      { type: 'warning' }
    )
  } catch {
    return
  }
  await deleteErpUomApi(row.id)
  ElMessage.success('已删除')
  await reload()
}

onMounted(reload)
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
</style>

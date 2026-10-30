<template>
  <div class="currency-page">
    <header class="page-header">
      <div class="header-info">
        <h2>币种</h2>
        <p>全组织共用。编码为三个英文字母，保存后按大写存储。已被采购报价或订单引用的币种不能改编码，只能停用。</p>
      </div>
      <div class="header-actions">
        <el-button type="primary" @click="openForm()">新增币种</el-button>
      </div>
    </header>

    <el-card shadow="never" class="search-card">
      <el-form :inline="true" @submit.prevent="reload">
        <el-form-item label="关键字">
          <el-input v-model="keyword" placeholder="编码 / 名称" clearable style="width: 220px" />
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
        <GridColumnSetting grid-key="erp-master-currency" :columns="columns" @change="columns = $event" />
      </div>
      <el-table v-loading="loading" :data="visibleRows" border>
        <el-table-column v-if="isColVisible('code')" prop="code" label="编码" width="120" />
        <el-table-column v-if="isColVisible('name')" prop="name" label="名称" min-width="180" show-overflow-tooltip />
        <el-table-column v-if="isColVisible('decimalDigits')" label="金额小数位" width="120" align="right">
          <template #default="{ row }">{{ row.decimalDigits }}</template>
        </el-table-column>
        <el-table-column v-if="isColVisible('enabled')" label="状态" width="88" align="center">
          <template #default="{ row }">
            <el-tag :type="row.enabled ? 'success' : 'info'" size="small">{{ row.enabled ? '启用' : '停用' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="120" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openForm(row as ErpCurrencyDto)">编辑</el-button>
            <el-button link type="primary" @click="toggleEnabled(row as ErpCurrencyDto)">{{ row.enabled ? '停用' : '启用' }}</el-button>
          </template>
        </el-table-column>
        <template #empty>
          <ErrorState v-if="loadError" @retry="reload" />
          <EmptyState v-else :description="emptyDescription" />
        </template>
      </el-table>
    </el-card>

    <el-dialog v-model="formVisible" :title="form.id ? '编辑币种' : '新增币种'" width="520px" destroy-on-close>
      <el-alert
        v-if="form.id"
        class="code-alert"
        type="info"
        :closable="false"
        show-icon
        title="已被采购报价或订单引用时不能修改编码。"
      />
      <el-form ref="formRef" :model="form" :rules="rules" label-width="108px">
        <el-form-item label="编码" prop="code">
          <el-input v-model="form.code" maxlength="3" placeholder="三个英文字母，如 CNY" />
        </el-form-item>
        <el-form-item label="名称" prop="name">
          <el-input v-model="form.name" maxlength="100" />
        </el-form-item>
        <el-form-item label="金额小数位" prop="decimalDigits">
          <el-input-number v-model="form.decimalDigits" :min="0" :max="4" :step="1" :precision="0" />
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
import { getErpCurrenciesApi, saveErpCurrencyApi, type ErpCurrencyDto } from '@/api/erp-master'

const keyword = ref('')
const statusFilter = ref<'all' | 'enabled' | 'disabled'>('all')
const rows = ref<ErpCurrencyDto[]>([])
const loading = ref(false)
const loadError = ref(false)
const saving = ref(false)
const formVisible = ref(false)
const formRef = ref<FormInstance>()
const form = reactive({
  id: null as string | null,
  code: '',
  name: '',
  decimalDigits: 2,
  enabled: true
})

const rules: FormRules = {
  code: [{
    validator: (_rule, value, callback) => {
      const text = String(value ?? '').trim()
      if (!/^[A-Za-z]{3}$/.test(text)) callback(new Error('币种编码必须是三个英文字母'))
      else callback()
    },
    trigger: 'blur'
  }],
  name: [{ required: true, message: '请填写币种名称', trigger: 'blur' }],
  decimalDigits: [{
    validator: (_rule, value, callback) => {
      if (!Number.isInteger(value) || value < 0 || value > 4) callback(new Error('金额小数位只能是 0 到 4'))
      else callback()
    },
    trigger: 'change'
  }]
}

const columns = ref<GridColumnItem[]>([
  { prop: 'code', label: '编码', visible: true },
  { prop: 'name', label: '名称', visible: true },
  { prop: 'decimalDigits', label: '金额小数位', visible: true },
  { prop: 'enabled', label: '状态', visible: true }
])

const hasFilter = computed(() => keyword.value.trim().length > 0 || statusFilter.value !== 'all')
const visibleRows = computed(() => {
  const text = keyword.value.trim().toLowerCase()
  if (!text) return rows.value
  return rows.value.filter(row => row.code.toLowerCase().includes(text) || row.name.toLowerCase().includes(text))
})
const emptyDescription = computed(() =>
  hasFilter.value ? '没有找到符合条件的币种' : '还没有币种。采购报价和订单要选币种时，先新增一个。'
)

function isColVisible(prop: string): boolean {
  return columns.value.find(item => item.prop === prop)?.visible !== false
}

async function reload() {
  loading.value = true
  loadError.value = false
  try {
    rows.value = await getErpCurrenciesApi(statusFilter.value === 'all' ? undefined : statusFilter.value === 'enabled')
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

function openForm(row?: ErpCurrencyDto) {
  form.id = row?.id ?? null
  form.code = row?.code ?? ''
  form.name = row?.name ?? ''
  form.decimalDigits = row?.decimalDigits ?? 2
  form.enabled = row?.enabled ?? true
  formVisible.value = true
}

async function save() {
  if (!formRef.value || !(await formRef.value.validate())) return
  saving.value = true
  try {
    await saveErpCurrencyApi({
      id: form.id,
      code: form.code.trim().toUpperCase(),
      name: form.name.trim(),
      decimalDigits: form.decimalDigits,
      enabled: form.enabled
    })
    formVisible.value = false
    ElMessage.success('保存成功')
    await reload()
  } finally {
    saving.value = false
  }
}

async function toggleEnabled(row: ErpCurrencyDto) {
  if (row.enabled) {
    try {
      await ElMessageBox.confirm(`停用币种「${row.name}」后，新的采购报价和订单不能再选用它。`, '停用币种', { type: 'warning' })
    } catch {
      return
    }
  }
  await saveErpCurrencyApi({
    id: row.id,
    code: row.code,
    name: row.name,
    decimalDigits: row.decimalDigits,
    enabled: !row.enabled
  })
  ElMessage.success(row.enabled ? '已停用' : '已启用')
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

.code-alert {
  margin-bottom: 16px;
}
</style>

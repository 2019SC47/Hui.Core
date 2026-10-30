<template>
  <div class="category-page">
    <header class="page-header">
      <div class="header-info">
        <h2>物料分类</h2>
        <p>按当前组织维护。上级不能选自己或下级。已有子分类或物料时不能删除，请停用。</p>
      </div>
      <div class="header-actions">
        <el-button type="primary" @click="openForm()">新增分类</el-button>
      </div>
    </header>

    <el-card shadow="never" class="search-card">
      <el-form :inline="true" @submit.prevent>
        <el-form-item label="关键字">
          <el-input v-model="keyword" placeholder="编码 / 名称" clearable style="width: 220px" />
        </el-form-item>
        <el-form-item label="状态">
          <el-select v-model="statusFilter" style="width: 120px">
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
        <GridColumnSetting grid-key="erp-master-material-category" :columns="columns" @change="columns = $event" />
      </div>
      <el-table
        v-loading="loading"
        :data="treeRows"
        border
        row-key="id"
        default-expand-all
        :tree-props="{ children: 'children' }"
      >
        <el-table-column v-if="isColVisible('name')" prop="name" label="名称" min-width="200" show-overflow-tooltip />
        <el-table-column v-if="isColVisible('code')" prop="code" label="编码" width="140" show-overflow-tooltip />
        <el-table-column v-if="isColVisible('parent')" label="上级" min-width="180" show-overflow-tooltip>
          <template #default="{ row }">{{ parentLabel(row as ErpMaterialCategoryDto) }}</template>
        </el-table-column>
        <el-table-column v-if="isColVisible('sort')" prop="sort" label="排序" width="80" align="right" />
        <el-table-column v-if="isColVisible('enabled')" label="状态" width="88" align="center">
          <template #default="{ row }">
            <el-tag :type="row.enabled ? 'success' : 'info'" size="small">{{ row.enabled ? '启用' : '停用' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="168" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openForm(row as ErpMaterialCategoryDto)">编辑</el-button>
            <el-button link type="primary" @click="toggleEnabled(row as ErpMaterialCategoryDto)">{{ row.enabled ? '停用' : '启用' }}</el-button>
            <el-button link type="danger" @click="remove(row as ErpMaterialCategoryDto)">删除</el-button>
          </template>
        </el-table-column>
        <template #empty>
          <ErrorState v-if="loadError" @retry="reload" />
          <EmptyState v-else :description="emptyDescription" />
        </template>
      </el-table>
    </el-card>

    <el-dialog v-model="formVisible" :title="form.id ? '编辑分类' : '新增分类'" width="520px" destroy-on-close>
      <el-alert
        v-if="parentMissing"
        class="form-alert"
        type="warning"
        :closable="false"
        show-icon
        title="原上级不在当前组织。保存后会变成一级分类；若只是查看，请取消。"
      />
      <el-form ref="formRef" :model="form" :rules="rules" label-width="88px">
        <el-form-item label="编码" prop="code">
          <el-input v-model="form.code" maxlength="50" />
        </el-form-item>
        <el-form-item label="名称" prop="name">
          <el-input v-model="form.name" maxlength="100" />
        </el-form-item>
        <el-form-item label="上级">
          <el-select v-model="form.parentId" clearable filterable placeholder="不选则为一级分类" style="width: 100%">
            <el-option
              v-for="item in parentOptions"
              :key="item.id"
              :label="`${item.name}（${item.code}）`"
              :value="item.id"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="排序" prop="sort">
          <el-input-number v-model="form.sort" :step="1" :precision="0" />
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
import {
  deleteErpMaterialCategoryApi,
  getErpMaterialCategoriesApi,
  saveErpMaterialCategoryApi,
  type ErpMaterialCategoryDto
} from '@/api/erp-master'

interface CategoryNode extends ErpMaterialCategoryDto {
  children?: CategoryNode[]
}

const keyword = ref('')
const statusFilter = ref<'all' | 'enabled' | 'disabled'>('all')
const rows = ref<ErpMaterialCategoryDto[]>([])
const loading = ref(false)
const loadError = ref(false)
const saving = ref(false)
const formVisible = ref(false)
const parentMissing = ref(false)
const formRef = ref<FormInstance>()
const form = reactive({
  id: null as string | null,
  parentId: '' as string,
  code: '',
  name: '',
  sort: 0,
  enabled: true
})

const rules: FormRules = {
  code: [{ required: true, message: '请填写分类编码', trigger: 'blur' }],
  name: [{ required: true, message: '请填写分类名称', trigger: 'blur' }],
  sort: [{
    validator: (_rule, value, callback) => {
      if (!Number.isInteger(value)) callback(new Error('排序必须是整数'))
      else callback()
    },
    trigger: 'change'
  }]
}

const columns = ref<GridColumnItem[]>([
  { prop: 'name', label: '名称', visible: true },
  { prop: 'code', label: '编码', visible: true },
  { prop: 'parent', label: '上级', visible: true },
  { prop: 'sort', label: '排序', visible: true },
  { prop: 'enabled', label: '状态', visible: true }
])

const hasFilter = computed(() => keyword.value.trim().length > 0 || statusFilter.value !== 'all')
const emptyDescription = computed(() =>
  hasFilter.value ? '没有找到符合条件的物料分类' : '还没有物料分类。物料需要分类时，先新增一个一级分类。'
)

const filteredRows = computed(() => {
  const text = keyword.value.trim().toLowerCase()
  const byStatus = rows.value.filter(row => {
    if (statusFilter.value === 'enabled') return row.enabled
    if (statusFilter.value === 'disabled') return !row.enabled
    return true
  })
  if (!text) return byStatus
  const pool = new Map(byStatus.map(row => [row.id, row]))
  const keep = new Set<string>()
  for (const row of byStatus) {
    if (row.code.toLowerCase().includes(text) || row.name.toLowerCase().includes(text)) keep.add(row.id)
  }
  for (const id of [...keep]) {
    let parentId = pool.get(id)?.parentId
    while (parentId && pool.has(parentId)) {
      if (keep.has(parentId)) break
      keep.add(parentId)
      parentId = pool.get(parentId)?.parentId
    }
  }
  return byStatus.filter(row => keep.has(row.id))
})

const treeRows = computed(() => buildTree(filteredRows.value))
const parentOptions = computed(() => {
  const blocked = form.id ? blockedIds(form.id, rows.value) : new Set<string>()
  return rows.value
    .filter(row => !blocked.has(row.id))
    .slice()
    .sort((a, b) => a.sort - b.sort || a.code.localeCompare(b.code))
})

function isColVisible(prop: string): boolean {
  return columns.value.find(item => item.prop === prop)?.visible !== false
}

function blockedIds(id: string, source: ErpMaterialCategoryDto[]): Set<string> {
  const blocked = new Set<string>([id])
  let grew = true
  while (grew) {
    grew = false
    for (const row of source) {
      if (row.parentId && blocked.has(row.parentId) && !blocked.has(row.id)) {
        blocked.add(row.id)
        grew = true
      }
    }
  }
  return blocked
}

function buildTree(source: ErpMaterialCategoryDto[]): CategoryNode[] {
  const nodes = new Map<string, CategoryNode>()
  for (const row of source) nodes.set(row.id, { ...row })
  const roots: CategoryNode[] = []
  for (const node of nodes.values()) {
    const parent = node.parentId ? nodes.get(node.parentId) : undefined
    if (parent) {
      parent.children ??= []
      parent.children.push(node)
    } else {
      roots.push(node)
    }
  }
  const sortNodes = (list: CategoryNode[]) => {
    list.sort((a, b) => a.sort - b.sort || a.code.localeCompare(b.code))
    for (const item of list) {
      if (item.children?.length) sortNodes(item.children)
    }
  }
  sortNodes(roots)
  return roots
}

function parentLabel(row: ErpMaterialCategoryDto): string {
  if (!row.parentId) return '—'
  const parent = rows.value.find(item => item.id === row.parentId)
  if (!parent) return '上级不在当前组织'
  return `${parent.name}（${parent.code}）`
}

async function reload() {
  loading.value = true
  loadError.value = false
  try {
    rows.value = await getErpMaterialCategoriesApi()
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

function openForm(row?: ErpMaterialCategoryDto) {
  form.id = row?.id ?? null
  form.code = row?.code ?? ''
  form.name = row?.name ?? ''
  form.sort = row?.sort ?? 0
  form.enabled = row?.enabled ?? true
  const parentKnown = !row?.parentId || rows.value.some(item => item.id === row.parentId)
  form.parentId = parentKnown && row?.parentId ? row.parentId : ''
  parentMissing.value = !!row?.parentId && !parentKnown
  formVisible.value = true
}

async function save() {
  if (!formRef.value || !(await formRef.value.validate())) return
  saving.value = true
  try {
    await saveErpMaterialCategoryApi({
      id: form.id,
      parentId: form.parentId || null,
      code: form.code.trim(),
      name: form.name.trim(),
      sort: form.sort,
      enabled: form.enabled
    })
    formVisible.value = false
    ElMessage.success('保存成功')
    await reload()
  } finally {
    saving.value = false
  }
}

async function toggleEnabled(row: ErpMaterialCategoryDto) {
  if (row.enabled) {
    try {
      await ElMessageBox.confirm(`停用分类「${row.name}」后，新的物料不能再挂到这个分类。`, '停用分类', { type: 'warning' })
    } catch {
      return
    }
  }
  await saveErpMaterialCategoryApi({
    id: row.id,
    parentId: row.parentId ?? null,
    code: row.code,
    name: row.name,
    sort: row.sort,
    enabled: !row.enabled
  })
  ElMessage.success(row.enabled ? '已停用' : '已启用')
  await reload()
}

async function remove(row: ErpMaterialCategoryDto) {
  try {
    await ElMessageBox.confirm(
      `删除分类「${row.name}」？已有子分类或物料时无法删除，请改为停用。`,
      '删除分类',
      { type: 'warning' }
    )
  } catch {
    return
  }
  await deleteErpMaterialCategoryApi(row.id)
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

.form-alert {
  margin-bottom: 16px;
}
</style>

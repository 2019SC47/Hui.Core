<template>
  <div class="org-manage-container">
    <div class="page-header">
      <div class="header-info">
        <h2 class="page-title">组织架构管理</h2>
        <p class="page-desc">维护企业集团多级法人实体与分支机构，支持组织树形级联与身份绑定</p>
      </div>
      <div class="header-actions">
        <el-button type="primary" :icon="Plus" @click="handleCreateRoot">
          新增根组织
        </el-button>
        <el-button :icon="Sort" @click="toggleExpandAll">
          {{ isExpandedAll ? '折叠全部' : '展开全部' }}
        </el-button>
        <el-button :icon="Refresh" circle @click="fetchData" />
      </div>
    </div>

    <el-card shadow="never" class="table-card">
      <!-- 顶部操作栏 -->
      <!-- 组织架构树形表格 -->
      <div style="display:flex;justify-content:flex-end;margin-bottom:8px">
        <GridColumnSetting grid-key="system-org-index" :columns="columns" @change="columns = $event" />
      </div>
      <el-table
        ref="tableRef"
        v-loading="loading"
        :data="tableData"
        row-key="id"
        border
        default-expand-all
        :tree-props="{ children: 'children', hasChildren: 'hasChildren' }"
        style="width: 100%"
      >
        <el-table-column v-if="isColVisible('name')" prop="name" label="组织名称" min-width="220" show-overflow-tooltip>
          <template #default="{ row }">
            <span class="org-name-cell">
              <el-icon class="org-icon"><OfficeBuilding /></el-icon>
              <strong>{{ row.name }}</strong>
            </span>
          </template>
        </el-table-column>
        <el-table-column v-if="isColVisible('code')" prop="code" label="组织编码" width="160" show-overflow-tooltip>
          <template #default="{ row }">
            <el-tag size="small" type="info" class="code-tag">{{ row.code }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column v-if="isColVisible('type')" prop="type" label="组织类型" width="130" align="center">
          <template #default="{ row }">
            <el-tag v-if="row.type" size="small" :type="getTypeTag(row.type)">{{ row.type }}</el-tag>
            <span v-else class="text-muted">-</span>
          </template>
        </el-table-column>
        <el-table-column v-if="isColVisible('sort')" prop="sort" label="排序" width="90" align="center" />
        <el-table-column v-if="isColVisible('enabled')" prop="enabled" label="状态" width="100" align="center">
          <template #default="{ row }">
            <el-tag :type="row.enabled ? 'success' : 'danger'" size="small">
              {{ row.enabled ? '启用' : '禁用' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column v-if="isColVisible('remark')" prop="remark" label="备注" min-width="180" show-overflow-tooltip />
        <el-table-column label="操作" width="220" fixed="right" align="center">
          <template #default="{ row }">
            <div class="row-actions">
              <el-button type="primary" link size="small" @click="handleCreateChild(row as any)">
                添加下级
              </el-button>
              <el-button type="primary" link size="small" @click="handleEdit(row as any)">
                编辑
              </el-button>
              <el-button type="danger" link size="small" :loading="deletingId === row.id" @click="handleDelete(row as any)">
                删除
              </el-button>
            </div>
          </template>
        </el-table-column>
        <template #empty>
          <ErrorState v-if="loadError" @retry="fetchData" />
          <EmptyState v-else description="暂无组织架构数据" />
        </template>
      </el-table>
    </el-card>

    <!-- 组织维护弹窗 -->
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
        label-width="100px"
        label-position="right"
      >
        <el-form-item label="上级组织" prop="parentId">
          <el-tree-select
            v-model="formData.parentId"
            :data="treeSelectOptions"
            node-key="id"
            :props="{ label: 'name', children: 'children' }"
            placeholder="根组织（无上级）"
            check-strictly
            clearable
            style="width: 100%"
          />
        </el-form-item>
        <el-form-item label="组织编码" prop="code">
          <el-input
            v-model="formData.code"
            placeholder="如: HQ, BRANCH_SH"
            :disabled="!!formData.id"
          />
        </el-form-item>
        <el-form-item label="组织全称" prop="name">
          <el-input v-model="formData.name" placeholder="请输入组织/企业全称" />
        </el-form-item>
        <el-form-item label="组织类型" prop="type">
          <el-select v-model="formData.type" placeholder="选择组织实体性质" clearable style="width: 100%">
            <el-option label="总公司 / 集团" value="总公司" />
            <el-option label="子公司 / 法人实体" value="子公司" />
            <el-option label="研发中心" value="研发中心" />
            <el-option label="事业群 / BU" value="事业群" />
            <el-option label="区域分支机构" value="分公司" />
          </el-select>
        </el-form-item>
        <el-form-item label="显示排序" prop="sort">
          <el-input-number v-model="formData.sort" :min="0" :max="9999" controls-position="right" />
        </el-form-item>
        <el-form-item label="启用状态" prop="enabled">
          <el-switch v-model="formData.enabled" active-text="启用" inactive-text="停用" />
        </el-form-item>
        <el-form-item label="备注说明" prop="remark">
          <el-input
            v-model="formData.remark"
            type="textarea"
            :rows="3"
            placeholder="填写该组织的定位、实体信息或职责边界"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="handleSubmit">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import GridColumnSetting, { type GridColumnItem } from '@/components/common/GridColumnSetting.vue'
import { ref, reactive, computed, onMounted } from 'vue'
import { Plus, Refresh, Sort, OfficeBuilding } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules, type TableInstance } from 'element-plus'
import {
  getOrgsApi,
  saveOrgApi,
  deleteOrgApi,
  type OrgItem,
  type OrgSaveInput
} from '@/api/internalOrg'

const loading = ref(false)
const loadError = ref(false)
const submitting = ref(false)
const deletingId = ref<string | null>(null)
const isExpandedAll = ref(true)
const tableRef = ref<TableInstance>()
const tableData = ref<OrgItem[]>([])

const dialogVisible = ref(false)
const dialogTitle = ref('新增组织')
const formRef = ref<FormInstance>()

const formData = reactive<OrgSaveInput>({
  id: null,
  parentId: null,
  code: '',
  name: '',
  type: '总公司',
  sort: 1,
  enabled: true,
  remark: ''
})

const formRules: FormRules = {
  code: [{ required: true, message: '请输入组织编码', trigger: 'blur' }],
  name: [{ required: true, message: '请输入组织全称', trigger: 'blur' }]
}

function getTypeTag(type: string): 'primary' | 'success' | 'warning' | 'info' | 'danger' {
  switch (type) {
    case '总公司':
      return 'danger'
    case '事业群':
      return 'warning'
    case '研发中心':
      return 'success'
    case '子公司':
      return 'primary'
    default:
      return 'info'
  }
}

// 供上级组织选择框使用，递归过滤当前节点防止循环依赖
function filterSelfTree(nodes: OrgItem[], excludeId?: string | null): OrgItem[] {
  if (!excludeId) return nodes
  return nodes
    .filter(n => n.id !== excludeId)
    .map(n => ({
      ...n,
      children: n.children ? filterSelfTree(n.children, excludeId) : undefined
    }))
}

const treeSelectOptions = computed(() => filterSelfTree(tableData.value, formData.id))

async function fetchData() {
  loading.value = true
  loadError.value = false
  try {
    const res = await getOrgsApi()
    tableData.value = res
  } catch (error) {
    loadError.value = true
    console.error(error)
  } finally {
    loading.value = false
  }
}

function toggleExpandAll() {
  isExpandedAll.value = !isExpandedAll.value
  function toggleNode(list: OrgItem[], expand: boolean) {
    list.forEach(item => {
      tableRef.value?.toggleRowExpansion(item, expand)
      if (item.children && item.children.length > 0) {
        toggleNode(item.children, expand)
      }
    })
  }
  toggleNode(tableData.value, isExpandedAll.value)
}

function handleCreateRoot() {
  formData.id = null
  formData.parentId = null
  formData.code = ''
  formData.name = ''
  formData.type = '总公司'
  formData.sort = 1
  formData.enabled = true
  formData.remark = ''
  dialogTitle.value = '新增根组织'
  dialogVisible.value = true
}

function handleCreateChild(parent: OrgItem) {
  formData.id = null
  formData.parentId = parent.id
  formData.code = ''
  formData.name = ''
  formData.type = '子公司'
  formData.sort = 1
  formData.enabled = true
  formData.remark = ''
  dialogTitle.value = `为 [${parent.name}] 添加下级组织`
  dialogVisible.value = true
}

function handleEdit(row: OrgItem) {
  formData.id = row.id
  formData.parentId = row.parentId || null
  formData.code = row.code
  formData.name = row.name
  formData.type = row.type
  formData.sort = row.sort
  formData.enabled = row.enabled
  formData.remark = row.remark
  dialogTitle.value = '编辑组织'
  dialogVisible.value = true
}

async function handleDelete(row: OrgItem) {
  if (deletingId.value) return
  if (row.children && row.children.length > 0) {
    ElMessage.warning('该组织下存在下级子组织，请先移除或转移子组织！')
    return
  }

  try {
    await ElMessageBox.confirm(`确认删除组织「${row.name}」(${row.code}) 吗？若有关联员工将无法删除。`, '删除确认', {
      type: 'warning',
      confirmButtonText: '确定删除',
      cancelButtonText: '取消'
    })
    deletingId.value = row.id
    await deleteOrgApi(row.id)
    ElMessage.success('组织删除成功')
    fetchData()
  } catch (err) {
    if (err !== 'cancel') {
      console.error(err)
    }
  } finally {
    deletingId.value = null
  }
}

async function handleSubmit() {
  if (!formRef.value) return
  await formRef.value.validate()
  submitting.value = true
  try {
    await saveOrgApi(formData)
    ElMessage.success('组织保存成功')
    dialogVisible.value = false
    fetchData()
  } catch (error) {
    console.error(error)
  } finally {
    submitting.value = false
  }
}

const columns = ref<GridColumnItem[]>([
  { prop: 'name', label: '组织名称', visible: true },
  { prop: 'code', label: '组织编码', visible: true },
  { prop: 'type', label: '组织类型', visible: true },
  { prop: 'sort', label: '排序', visible: true },
  { prop: 'enabled', label: '状态', visible: true },
  { prop: 'remark', label: '备注', visible: true },
])

function isColVisible(prop: string): boolean {
  const item = columns.value.find((c: GridColumnItem) => c.prop === prop)
  return item ? item.visible : true
}

onMounted(() => {
  fetchData()
})
</script>

<style scoped>
.org-manage-container {
  padding: 16px;
}

.org-name-cell {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.org-icon {
  color: var(--el-color-primary);
}

.code-tag {
  font-family: monospace;
}

.row-actions {
  display: flex;
  justify-content: center;
  gap: 8px;
}

.text-muted {
  color: var(--el-text-color-placeholder);
}
</style>

<template>
  <div class="dept-container">
    <!-- 头部信息 -->
    <div class="page-header">
      <div class="header-info">
        <h2 class="page-title">部门架构管理 (sys_department)</h2>
        <p class="page-desc">按组织架构维护各分公司与直属机构下的多级部门树，提供树形层级管理与排序</p>
      </div>
      <div class="header-actions">
        <el-button
          type="primary"
          :icon="Plus"
          @click="handleCreateRoot"
        >
          新增根部门
        </el-button>
        <el-button :icon="Refresh" @click="loadDepartments">刷新</el-button>
      </div>
    </div>

    <!-- 组织切换栏 -->
    <el-card shadow="never" class="search-card">
      <el-form :inline="true" class="filter-form">
        <el-form-item label="当前所属组织">
          <el-select
            v-model="selectedOrgId"
            placeholder="请选择组织"
            style="width: 260px"
            @change="loadDepartments"
          >
            <el-option
              v-for="org in orgList"
              :key="org.id"
              :label="`${org.name} (${org.code})`"
              :value="org.id"
            />
          </el-select>
        </el-form-item>
      </el-form>
    </el-card>

    <!-- 树形表格 -->
    <el-card shadow="never" class="table-card">
      <div style="display:flex;justify-content:flex-end;margin-bottom:8px">
        <GridColumnSetting grid-key="system-department-index" :columns="columns" @change="columns = $event" />
      </div>
      <el-table
        v-loading="loading"
        :data="deptTree"
        row-key="id"
        border
        default-expand-all
        class="compact-table"
      >
        <el-table-column v-if="isColVisible('name')" prop="name" label="部门名称" min-width="220" />
        <el-table-column v-if="isColVisible('code')" prop="code" label="部门编码" width="160">
          <template #default="{ row }">
            <span class="font-mono font-medium text-gray-700">{{ row.code }}</span>
          </template>
        </el-table-column>
        <el-table-column v-if="isColVisible('sort')" prop="sort" label="排序权重" width="100" align="center" />
        <el-table-column v-if="isColVisible('enabled')" prop="enabled" label="启用状态" width="100" align="center">
          <template #default="{ row }">
            <el-tag :type="row.enabled ? 'success' : 'info'" size="small">
              {{ row.enabled ? '已启用' : '已停用' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column v-if="isColVisible('createdAt')" prop="createdAt" label="创建时间" width="160" />
        <el-table-column label="操作" width="200" fixed="right">
          <template #default="{ row }">
            <el-button
              type="primary"
              link
              size="small"
              @click="handleAddChild(row as any)"
            >
              添加下级
            </el-button>
            <el-button
              type="primary"
              link
              size="small"
              @click="handleEdit(row as any)"
            >
              编辑
            </el-button>
            <el-button
              type="danger"
              link
              size="small"
              @click="handleDelete(row as any)"
            >
              删除
            </el-button>
          </template>
        </el-table-column>
        <template #empty>
          <ErrorState v-if="loadError" @retry="loadDepartments" />
          <EmptyState v-else description="当前组织下暂无部门数据" />
        </template>
      </el-table>
    </el-card>

    <!-- 弹窗：编辑 / 新增部门 -->
    <el-dialog
      v-model="dialogVisible"
      :title="editingId ? '编辑部门' : '新增部门'"
      width="480px"
      destroy-on-close
    >
      <el-form
        ref="formRef"
        :model="formData"
        :rules="formRules"
        label-width="95px"
      >
        <el-form-item v-if="parentName" label="上级部门">
          <el-input :model-value="parentName" disabled />
        </el-form-item>

        <el-form-item label="部门名称" prop="name">
          <el-input v-model="formData.name" placeholder="如: 技术研发中心" />
        </el-form-item>

        <el-form-item label="部门编码" prop="code">
          <el-input v-model="formData.code" placeholder="如: TECH_DEPT" :disabled="!!editingId" />
        </el-form-item>

        <el-form-item label="排序权重" prop="sort">
          <el-input-number v-model="formData.sort" :min="1" :max="999" />
        </el-form-item>

        <el-form-item label="是否启用" prop="enabled">
          <el-switch v-model="formData.enabled" active-text="启用" inactive-text="停用" />
        </el-form-item>
      </el-form>

      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="handleSubmit">
          保存
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import GridColumnSetting, { type GridColumnItem } from '@/components/common/GridColumnSetting.vue'
import { ref, reactive, onMounted } from 'vue'
import { Plus, Refresh } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import {
  getOrgsApi,
  getDepartmentsApi,
  saveDepartmentApi,
  deleteDepartmentApi,
  type OrgItem,
  type DepartmentItem,
  type DepartmentSaveInput
} from '@/api/internalOrg'

const loading = ref<boolean>(false)
const loadError = ref<boolean>(false)
const orgList = ref<OrgItem[]>([])
const selectedOrgId = ref<string>('')
const deptTree = ref<DepartmentItem[]>([])

const dialogVisible = ref<boolean>(false)
const submitting = ref<boolean>(false)
const formRef = ref<FormInstance>()
const editingId = ref<string | null>(null)
const parentName = ref<string>('')

const formData = reactive<DepartmentSaveInput>({
  id: null,
  orgId: 'org-1',
  parentId: null,
  code: '',
  name: '',
  sort: 10,
  enabled: true
})

const formRules: FormRules = {
  name: [{ required: true, message: '请输入部门名称', trigger: 'blur' }],
  code: [{ required: true, message: '请输入部门编码', trigger: 'blur' }]
}

async function loadDepartments() {
  loading.value = true
  loadError.value = false
  try {
    deptTree.value = await getDepartmentsApi(selectedOrgId.value)
  } catch {
    loadError.value = true
  } finally {
    loading.value = false
  }
}

function handleCreateRoot() {
  editingId.value = null
  parentName.value = ''
  formData.id = null
  formData.orgId = selectedOrgId.value
  formData.parentId = null
  formData.code = ''
  formData.name = ''
  formData.sort = 10
  formData.enabled = true
  dialogVisible.value = true
}

function handleAddChild(parent: DepartmentItem) {
  editingId.value = null
  parentName.value = parent.name
  formData.id = null
  formData.orgId = selectedOrgId.value
  formData.parentId = parent.id
  formData.code = ''
  formData.name = ''
  formData.sort = 10
  formData.enabled = true
  dialogVisible.value = true
}

function handleEdit(row: DepartmentItem) {
  editingId.value = row.id
  parentName.value = ''
  formData.id = row.id
  formData.orgId = row.orgId
  formData.parentId = row.parentId || null
  formData.code = row.code
  formData.name = row.name
  formData.sort = row.sort
  formData.enabled = row.enabled
  dialogVisible.value = true
}

async function handleSubmit() {
  if (!formRef.value) return
  await formRef.value.validate(async valid => {
    if (!valid) return
    submitting.value = true
    try {
      await saveDepartmentApi(formData)
      ElMessage.success('部门保存成功')
      dialogVisible.value = false
      await loadDepartments()
    } finally {
      submitting.value = false
    }
  })
}

function handleDelete(row: DepartmentItem) {
  if (row.children && row.children.length > 0) {
    ElMessage.warning('该部门存在下级子部门，无法删除')
    return
  }
  ElMessageBox.confirm(`确定要移除部门 "${row.name}" 吗？`, '删除确认', {
    confirmButtonText: '确定删除',
    cancelButtonText: '取消',
    type: 'warning'
  }).then(async () => {
    await deleteDepartmentApi(row.id)
    ElMessage.success('部门已删除')
    await loadDepartments()
  })
}

const columns = ref<GridColumnItem[]>([
  { prop: 'name', label: '部门名称', visible: true },
  { prop: 'code', label: '部门编码', visible: true },
  { prop: 'sort', label: '排序权重', visible: true },
  { prop: 'enabled', label: '启用状态', visible: true },
  { prop: 'createdAt', label: '创建时间', visible: true },
])

function isColVisible(prop: string): boolean {
  const item = columns.value.find((c: GridColumnItem) => c.prop === prop)
  return item ? item.visible : true
}

onMounted(async () => {
  try {
    orgList.value = await getOrgsApi()
    if (orgList.value.length > 0) {
      selectedOrgId.value = orgList.value[0].id
      await loadDepartments()
    }
  } catch (err) {
    console.error(err)
  }
})
</script>

<style scoped lang="scss">
.dept-container {
  .search-card {
    margin-bottom: 16px;

    .filter-form {
      :deep(.el-form-item) {
        margin-bottom: 0;
        margin-right: 16px;
      }
    }
  }

  .table-card {
    .compact-table {
      width: 100%;
    }
  }
}
</style>

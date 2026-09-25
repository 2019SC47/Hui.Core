<template>
  <div class="org-container">
    <!-- 头部信息与主要操作 -->
    <div class="page-header">
      <div class="header-info">
        <h2 class="page-title">组织架构</h2>
        <p class="page-desc">维护公司、部门与小组等多层级组织实体及所属关系</p>
      </div>
      <div class="header-actions">
        <el-button
          v-permission="'system.org.save'"
          type="primary"
          :icon="Plus"
          @click="handleCreateTop"
        >
          新增组织
        </el-button>
        <el-button :icon="Refresh" @click="loadData">刷新</el-button>
      </div>
    </div>

    <!-- 主表格区 -->
    <div class="table-wrapper">
      <el-table
        v-loading="loading"
        :data="treeData"
        row-key="id"
        border
        default-expand-all
        :tree-props="{ children: 'children' }"
        class="compact-table"
      >
        <el-table-column prop="name" label="组织名称" min-width="220">
          <template #default="{ row }">
            <span class="font-medium text-gray-800">{{ row.name }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="code" label="组织编码" width="160" />
        <el-table-column prop="type" label="类别" width="120" align="center">
          <template #default="{ row }">
            <el-tag :type="getOrgTypeTag(row.type)" size="small">
              {{ formatOrgType(row.type) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="sort" label="排序" width="80" align="center" />
        <el-table-column prop="enabled" label="状态" width="100" align="center">
          <template #default="{ row }">
            <el-tag :type="row.enabled ? 'success' : 'danger'" size="small">
              {{ row.enabled ? '正常' : '停用' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="remark" label="备注说明" min-width="160" show-overflow-tooltip />
        <el-table-column label="操作" width="200" fixed="right">
          <template #default="{ row }">
            <el-button
              v-permission="'system.org.save'"
              type="primary"
              link
              size="small"
              @click="handleAddChild(row as any)"
            >
              添加子组织
            </el-button>
            <el-button
              v-permission="'system.org.save'"
              type="primary"
              link
              size="small"
              @click="handleEdit(row as any)"
            >
              编辑
            </el-button>
            <el-button
              v-permission="'system.org.delete'"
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
          <el-empty description="暂无组织架构数据" />
        </template>
      </el-table>
    </div>

    <!-- 弹窗表单 -->
    <el-dialog
      v-model="dialogVisible"
      :title="dialogTitle"
      width="540px"
      destroy-on-close
    >
      <el-form
        ref="formRef"
        :model="formData"
        :rules="formRules"
        label-width="90px"
        class="form-compact"
      >
        <el-form-item v-if="parentOrgName" label="上级组织">
          <el-input :model-value="parentOrgName" disabled />
        </el-form-item>
        <el-form-item label="组织编码" prop="code">
          <el-input v-model="formData.code" placeholder="如: TECH / DEPT_01" clearable />
        </el-form-item>
        <el-form-item label="组织名称" prop="name">
          <el-input v-model="formData.name" placeholder="请输入组织名称" clearable />
        </el-form-item>
        <el-form-item label="组织类型" prop="type">
          <el-select v-model="formData.type" placeholder="请选择类别" style="width: 100%">
            <el-option label="公司 / 集团" value="Company" />
            <el-option label="部门" value="Department" />
            <el-option label="工作组 / 小组" value="Group" />
          </el-select>
        </el-form-item>
        <el-form-item label="显示排序" prop="sort">
          <el-input-number v-model="formData.sort" :min="1" :max="999" />
        </el-form-item>
        <el-form-item label="状态" prop="enabled">
          <el-radio-group v-model="formData.enabled">
            <el-radio :value="true">启用</el-radio>
            <el-radio :value="false">停用</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="备注说明" prop="remark">
          <el-input
            v-model="formData.remark"
            type="textarea"
            :rows="3"
            placeholder="组织机构职责或说明"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <div class="dialog-footer">
          <el-button @click="dialogVisible = false">取消</el-button>
          <el-button type="primary" :loading="submitting" @click="handleSubmit">
            保存
          </el-button>
        </div>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue'
import { Plus, Refresh } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import { getOrgsApi, saveOrgApi, deleteOrgApi, type OrgItem, type OrgSaveInput } from '@/api/system'

const loading = ref<boolean>(false)
const rawList = ref<OrgItem[]>([])
const treeData = ref<OrgItem[]>([])

const dialogVisible = ref<boolean>(false)
const submitting = ref<boolean>(false)
const formRef = ref<FormInstance>()
const editingId = ref<string | null>(null)
const currentParentId = ref<string | null>(null)

const formData = reactive<OrgSaveInput>({
  id: null,
  parentId: null,
  code: '',
  name: '',
  type: 'Department',
  sort: 10,
  enabled: true,
  remark: ''
})

const formRules: FormRules = {
  code: [{ required: true, message: '请输入组织编码', trigger: 'blur' }],
  name: [{ required: true, message: '请输入组织名称', trigger: 'blur' }],
  type: [{ required: true, message: '请选择组织类别', trigger: 'change' }]
}

const parentOrgName = computed(() => {
  if (!currentParentId.value) return ''
  const p = rawList.value.find(item => item.id === currentParentId.value)
  return p ? p.name : ''
})

const dialogTitle = computed(() => {
  if (editingId.value) return '编辑组织'
  return currentParentId.value ? '添加子组织' : '新增顶级组织'
})

function buildTree(items: OrgItem[]): OrgItem[] {
  const map: Record<string, OrgItem> = {}
  const roots: OrgItem[] = []

  items.forEach(item => {
    map[item.id] = { ...item, children: [] }
  })

  items.forEach(item => {
    const node = map[item.id]
    if (item.parentId && map[item.parentId]) {
      map[item.parentId].children!.push(node)
    } else {
      roots.push(node)
    }
  })

  return roots
}

async function loadData() {
  loading.value = true
  try {
    const list = await getOrgsApi()
    rawList.value = list
    treeData.value = buildTree(list)
  } finally {
    loading.value = false
  }
}

function handleCreateTop() {
  editingId.value = null
  currentParentId.value = null
  formData.id = null
  formData.parentId = null
  formData.code = ''
  formData.name = ''
  formData.type = 'Company'
  formData.sort = 10
  formData.enabled = true
  formData.remark = ''
  dialogVisible.value = true
}

function handleAddChild(parent: OrgItem) {
  editingId.value = null
  currentParentId.value = parent.id
  formData.id = null
  formData.parentId = parent.id
  formData.code = ''
  formData.name = ''
  formData.type = 'Department'
  formData.sort = 10
  formData.enabled = true
  formData.remark = ''
  dialogVisible.value = true
}

function handleEdit(row: OrgItem) {
  editingId.value = row.id
  currentParentId.value = row.parentId || null
  formData.id = row.id
  formData.parentId = row.parentId || null
  formData.code = row.code
  formData.name = row.name
  formData.type = row.type
  formData.sort = row.sort
  formData.enabled = row.enabled
  formData.remark = row.remark || ''
  dialogVisible.value = true
}

async function handleSubmit() {
  if (!formRef.value) return
  await formRef.value.validate(async valid => {
    if (!valid) return
    submitting.value = true
    try {
      await saveOrgApi(formData)
      ElMessage.success('组织机构保存成功')
      dialogVisible.value = false
      await loadData()
    } finally {
      submitting.value = false
    }
  })
}

function handleDelete(row: OrgItem) {
  ElMessageBox.confirm(`确定要删除组织 "${row.name}" 吗？若存在子级将无法删除。`, '删除确认', {
    confirmButtonText: '确定删除',
    cancelButtonText: '取消',
    type: 'warning'
  }).then(async () => {
    try {
      await deleteOrgApi(row.id)
      ElMessage.success('删除成功')
      await loadData()
    } catch (err: any) {
      // 错误已由统一请求层处理
    }
  })
}

function formatOrgType(type: string): string {
  switch (type) {
    case 'Company':
      return '公司'
    case 'Department':
      return '部门'
    case 'Group':
      return '小组'
    default:
      return type
  }
}

function getOrgTypeTag(type: string): 'primary' | 'success' | 'warning' | 'info' {
  switch (type) {
    case 'Company':
      return 'warning'
    case 'Department':
      return 'primary'
    case 'Group':
      return 'info'
    default:
      return 'info'
  }
}

onMounted(() => {
  loadData()
})
</script>

<style scoped lang="scss">
.org-container {
  padding: 20px;
  background-color: #ffffff;
  border-radius: 6px;
  border: 1px solid #e5e7eb;

  .page-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    margin-bottom: 20px;
    padding-bottom: 16px;
    border-bottom: 1px solid #f3f4f6;

    .header-info {
      .page-title {
        font-size: 18px;
        font-weight: 600;
        color: #111827;
        margin: 0 0 4px;
      }
      .page-desc {
        font-size: 13px;
        color: #6b7280;
        margin: 0;
      }
    }

    .header-actions {
      display: flex;
      gap: 10px;
    }
  }

  .table-wrapper {
    .compact-table {
      width: 100%;
    }
  }
}
</style>

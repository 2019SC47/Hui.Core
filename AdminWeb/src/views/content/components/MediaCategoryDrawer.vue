<template>
  <el-drawer
    :model-value="modelValue"
    :title="title"
    size="520px"
    @update:model-value="emit('update:modelValue', $event)"
    @open="fetchCategories"
  >
    <div class="category-drawer-content">
      <div class="drawer-toolbar">
        <el-button type="primary" size="small" @click="handleOpenEdit()">+ 新增分类</el-button>
        <el-button size="small" :loading="loading" @click="fetchCategories">刷新</el-button>
      </div>

      <el-table v-loading="loading" :data="categoryList" border size="small" style="width: 100%; margin-top: 12px">
        <el-table-column prop="name" label="分类名称" min-width="140" />
        <el-table-column prop="sort" label="排序" width="80" align="center" />
        <el-table-column prop="enabled" label="状态" width="80" align="center">
          <template #default="{ row }">
            <el-tag :type="row.enabled ? 'success' : 'info'" size="small">
              {{ row.enabled ? '启用' : '禁用' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="130" align="center">
          <template #default="{ row }">
            <el-button type="primary" link size="small" @click="handleOpenEdit(row as any)">编辑</el-button>
            <el-button type="danger" link size="small" :loading="deletingId === row.id" @click="handleDelete(row as any)">删除</el-button>
          </template>
        </el-table-column>
        <template #empty>
          <ErrorState v-if="loadError" @retry="fetchCategories" />
          <EmptyState v-else description="还没有分类，可点击上方新增分类" />
        </template>
      </el-table>
    </div>

    <!-- 新增 / 编辑 对话框 -->
    <el-dialog
      v-model="dialogVisible"
      :title="editingId ? '编辑分类' : '新增分类'"
      width="400px"
      append-to-body
      destroy-on-close
    >
      <el-form ref="formRef" :model="form" :rules="rules" label-width="80px">
        <el-form-item label="分类名称" prop="name">
          <el-input v-model.trim="form.name" placeholder="请输入分类名称" maxlength="50" show-word-limit />
        </el-form-item>
        <el-form-item label="显示排序" prop="sort">
          <el-input-number v-model="form.sort" :min="0" :max="9999" style="width: 100%" />
        </el-form-item>
        <el-form-item label="是否启用">
          <el-switch v-model="form.enabled" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="handleSave">保存</el-button>
      </template>
    </el-dialog>
  </el-drawer>
</template>

<script setup lang="ts">
import { ref, reactive } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'

export interface CategoryData {
  id: string
  name: string
  sort: number
  enabled: boolean
}

const props = defineProps<{
  modelValue: boolean
  title: string
  loadList: () => Promise<CategoryData[]>
  saveItem: (item: { id?: string | null; name: string; sort: number; enabled: boolean }) => Promise<unknown>
  deleteItem: (id: string) => Promise<unknown>
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'changed'): void
}>()

const loading = ref(false)
const loadError = ref(false)
const deletingId = ref<string | null>(null)
const categoryList = ref<CategoryData[]>([])

const dialogVisible = ref(false)
const saving = ref(false)
const editingId = ref<string | null>(null)
const formRef = ref<FormInstance>()

const form = reactive({
  name: '',
  sort: 0,
  enabled: true
})

const rules: FormRules = {
  name: [
    { required: true, message: '分类名称不能为空', trigger: 'blur' },
    { min: 1, max: 50, message: '分类名称长度为 1-50 个字符', trigger: 'blur' }
  ]
}

async function fetchCategories() {
  loading.value = true
  loadError.value = false
  try {
    const list = await props.loadList()
    categoryList.value = Array.isArray(list) ? list : []
  } catch {
    loadError.value = true
    categoryList.value = []
    ElMessage.error('加载分类列表失败')
  } finally {
    loading.value = false
  }
}

function handleOpenEdit(row?: CategoryData) {
  if (row) {
    editingId.value = row.id
    form.name = row.name
    form.sort = row.sort ?? 0
    form.enabled = row.enabled ?? true
  } else {
    editingId.value = null
    form.name = ''
    form.sort = (categoryList.value.length + 1) * 10
    form.enabled = true
  }
  dialogVisible.value = true
}

async function handleSave() {
  if (!formRef.value) return
  await formRef.value.validate(async (valid) => {
    if (!valid) return
    saving.value = true
    try {
      await props.saveItem({
        id: editingId.value,
        name: form.name,
        sort: form.sort,
        enabled: form.enabled
      })
      ElMessage.success('保存成功')
      dialogVisible.value = false
      await fetchCategories()
      emit('changed')
    } catch {
      ElMessage.error('保存失败')
    } finally {
      saving.value = false
    }
  })
}

async function handleDelete(row: CategoryData) {
  if (deletingId.value) return
  try {
    await ElMessageBox.confirm(`确定要删除分类【${row.name}】吗？删除后相关数据将变为未分类。`, '删除确认', {
      type: 'warning',
      confirmButtonText: '确定删除',
      cancelButtonText: '取消'
    })
    deletingId.value = row.id
    await props.deleteItem(row.id)
    ElMessage.success('删除成功')
    await fetchCategories()
    emit('changed')
  } catch (err) {
    if (err !== 'cancel') {
      ElMessage.error('删除失败')
    }
  } finally {
    deletingId.value = null
  }
}
</script>

<style scoped>
.category-drawer-content {
  padding: 0 4px;
}
.drawer-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
</style>

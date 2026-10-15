<template>
  <div class="page">
    <header class="page-header">
      <div class="header-info">
        <h2>会议室管理</h2>
        <p>维护会议室档案与设备信息</p>
      </div>
      <div class="header-actions">
        <el-button type="primary" @click="openCreate">新增会议室</el-button>
      </div>
    </header>

    <div style="display:flex;justify-content:flex-end;margin-bottom:8px">
        <GridColumnSetting grid-key="oa-meeting-room-index" :columns="columns" @change="columns = $event" />
      </div>
      <el-table v-loading="loading" :data="items" border>
      <el-table-column v-if="isColVisible('name')" prop="name" label="名称" min-width="160" />
      <el-table-column v-if="isColVisible('location')" prop="location" label="位置" min-width="180" show-overflow-tooltip />
      <el-table-column v-if="isColVisible('capacity')" prop="capacity" label="容纳人数" width="100" align="right" />
      <el-table-column v-if="isColVisible('equipment')" prop="equipment" label="设备" min-width="180" show-overflow-tooltip />
      <el-table-column v-if="isColVisible('sort')" prop="sort" label="排序" width="80" align="center" />
      <el-table-column v-if="isColVisible('状态')" label="状态" width="90">
        <template #default="{ row }">
          <el-tag :type="row.enabled ? 'success' : 'info'" size="small">{{ row.enabled ? '启用' : '停用' }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="130" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click="openEdit(row as OaMeetingRoom)">编辑</el-button>
          <el-button link type="danger" @click="remove(row as OaMeetingRoom)">删除</el-button>
        </template>
      </el-table-column>
      <template #empty>
        <ErrorState v-if="loadError" @retry="loadData" />
        <EmptyState v-else description="暂无会议室档案" />
      </template>
    </el-table>

    <el-dialog v-model="dialogVisible" :title="form.id ? '编辑会议室' : '新增会议室'" width="560px" destroy-on-close>
      <el-form ref="formRef" :model="form" :rules="rules" label-width="90px">
        <el-form-item label="名称" prop="name">
          <el-input v-model="form.name" maxlength="100" />
        </el-form-item>
        <el-form-item label="位置" prop="location">
          <el-input v-model="form.location" maxlength="200" />
        </el-form-item>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="容纳人数" prop="capacity">
              <el-input-number v-model="form.capacity" :min="1" :max="10000" style="width: 100%" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="排序">
              <el-input-number v-model="form.sort" :min="0" style="width: 100%" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-form-item label="设备">
          <el-input v-model="form.equipment" maxlength="1000" placeholder="如：投屏、视频会议、白板" />
        </el-form-item>
        <el-form-item label="说明">
          <el-input v-model="form.description" type="textarea" :rows="2" maxlength="1000" />
        </el-form-item>
        <el-form-item label="启用">
          <el-switch v-model="form.enabled" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import GridColumnSetting, { type GridColumnItem } from '@/components/common/GridColumnSetting.vue'
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import {
  getMeetingRoomsApi, saveMeetingRoomApi, deleteMeetingRoomApi,
  type OaMeetingRoom, type SaveOaMeetingRoomInput
} from '@/api/oa'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'

const items = ref<OaMeetingRoom[]>([])
const loading = ref(false)
const loadError = ref(false)
const dialogVisible = ref(false)
const saving = ref(false)
const formRef = ref<FormInstance>()

const form = reactive<SaveOaMeetingRoomInput>(emptyForm())

function emptyForm(): SaveOaMeetingRoomInput {
  return { id: null, name: '', location: '', capacity: 8, equipment: null, description: null, enabled: true, sort: 0 }
}

const rules: FormRules = {
  name: [{ required: true, message: '请填写会议室名称', trigger: 'blur' }],
  location: [{ required: true, message: '请填写会议室位置', trigger: 'blur' }],
  capacity: [{ required: true, message: '请填写容纳人数', trigger: 'change' }]
}

async function loadData() {
  loading.value = true
  loadError.value = false
  try {
    items.value = await getMeetingRoomsApi()
  } catch {
    loadError.value = true
    items.value = []
  } finally {
    loading.value = false
  }
}

function openCreate() {
  Object.assign(form, emptyForm())
  dialogVisible.value = true
}

function openEdit(row: OaMeetingRoom) {
  Object.assign(form, emptyForm(), row)
  dialogVisible.value = true
}

async function save() {
  if (!formRef.value || !(await formRef.value.validate())) return
  saving.value = true
  try {
    await saveMeetingRoomApi(form)
    dialogVisible.value = false
    ElMessage.success('会议室已保存')
    await loadData()
  } finally {
    saving.value = false
  }
}

async function remove(row: OaMeetingRoom) {
  try {
    await ElMessageBox.confirm(`确认删除会议室「${row.name}」？`, '删除', { type: 'warning' })
  } catch { return }
  await deleteMeetingRoomApi(row.id)
  ElMessage.success('会议室已删除')
  await loadData()
}

const columns = ref<GridColumnItem[]>([
  { prop: 'name', label: '名称', visible: true },
  { prop: 'location', label: '位置', visible: true },
  { prop: 'capacity', label: '容纳人数', visible: true },
  { prop: 'equipment', label: '设备', visible: true },
  { prop: 'sort', label: '排序', visible: true },
  { prop: '状态', label: '状态', visible: true },
])

function isColVisible(prop: string): boolean {
  const item = columns.value.find((c: GridColumnItem) => c.prop === prop)
  return item ? item.visible : true
}

onMounted(loadData)
</script>

<style scoped lang="scss">
.pagination { display: flex; justify-content: flex-end; margin-top: 16px; }
</style>

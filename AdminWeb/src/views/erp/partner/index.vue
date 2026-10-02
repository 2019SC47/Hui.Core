<template>
  <div class="partner-page">
    <header class="page-header">
      <div>
        <h2>往来单位</h2>
        <p>维护当前组织的供应商与客户档案</p>
      </div>
      <el-button type="primary" @click="openCreate">新增{{ kindLabel }}</el-button>
    </header>

    <el-tabs v-model="kind" @tab-change="changeKind">
      <el-tab-pane label="供应商" name="supplier" />
      <el-tab-pane label="客户" name="customer" :disabled="!canCustomers" />
    </el-tabs>

    <div class="toolbar">
      <el-input v-model="query.keyword" placeholder="按编码或名称搜索" clearable style="width: 260px" @keyup.enter="search" @clear="search" />
      <el-button @click="search">查询</el-button>
      <el-button @click="loadData">刷新</el-button>
    </div>

    <el-table v-loading="loading" :data="items" border>
      <el-table-column prop="code" label="编码" width="150" />
      <el-table-column prop="name" label="名称" min-width="190" show-overflow-tooltip />
      <el-table-column prop="contactName" label="联系人" width="130" />
      <el-table-column prop="phone" label="电话" width="150" />
      <el-table-column prop="email" label="邮箱" min-width="180" show-overflow-tooltip />
      <el-table-column label="状态" width="90">
        <template #default="{ row }"><el-tag :type="row.enabled ? 'success' : 'info'" size="small">{{ row.enabled ? '启用' : '停用' }}</el-tag></template>
      </el-table-column>
      <el-table-column label="操作" width="130" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click="openEdit(row as PartnerItem)">编辑</el-button>
          <el-button link type="danger" @click="remove(row as PartnerItem)">删除</el-button>
        </template>
      </el-table-column>
      <template #empty>
        <ErrorState v-if="loadError" @retry="loadData" />
        <EmptyState v-else :description="`暂无${kindLabel}档案`" />
      </template>
    </el-table>

    <el-pagination v-model:current-page="query.pageIndex" v-model:page-size="query.pageSize"
      :total="total" :page-sizes="[10, 20, 50]" layout="total, sizes, prev, pager, next"
      class="pagination" @current-change="loadData" @size-change="loadData" />

    <el-dialog v-model="dialogVisible" :title="`${form.id ? '编辑' : '新增'}${kindLabel}`" width="600px" destroy-on-close>
      <el-form ref="formRef" :model="form" :rules="rules" label-position="top">
        <el-row :gutter="16">
          <el-col :span="12"><el-form-item label="编码" prop="code"><el-input v-model="form.code" maxlength="50" /></el-form-item></el-col>
          <el-col :span="12"><el-form-item label="名称" prop="name"><el-input v-model="form.name" maxlength="200" /></el-form-item></el-col>
        </el-row>
        <el-row :gutter="16">
          <el-col :span="12"><el-form-item label="联系人"><el-input v-model="form.contactName" maxlength="100" /></el-form-item></el-col>
          <el-col :span="12"><el-form-item label="电话"><el-input v-model="form.phone" maxlength="50" /></el-form-item></el-col>
        </el-row>
        <el-form-item label="邮箱" prop="email"><el-input v-model="form.email" maxlength="200" /></el-form-item>
        <el-form-item label="地址"><el-input v-model="form.address" maxlength="500" /></el-form-item>
        <template v-if="kind === 'supplier'">
          <el-row :gutter="16">
            <el-col :span="12"><el-form-item label="简称"><el-input v-model="form.shortName" maxlength="100" /></el-form-item></el-col>
            <el-col :span="12"><el-form-item label="税号"><el-input v-model="form.taxNo" maxlength="100" /></el-form-item></el-col>
          </el-row>
          <el-form-item label="付款条件"><el-input v-model="form.paymentTerms" maxlength="500" /></el-form-item>
        </template>
        <el-form-item label="启用"><el-switch v-model="form.enabled" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import { getPartnersApi, savePartnerApi, deletePartnerApi, type PartnerItem, type PartnerKind, type PartnerSaveInput } from '@/api/partner'
import { useUserStore } from '@/stores/user'

const userStore = useUserStore()
const kind = ref<PartnerKind>('supplier')
const kindLabel = computed(() => kind.value === 'supplier' ? '供应商' : '客户')
const canCustomers = computed(() => userStore.hasPermission('erp.master.customer'))
const query = reactive({ pageIndex: 1, pageSize: 20, keyword: '' })
const items = ref<PartnerItem[]>([])
const total = ref(0)
const loading = ref(false)
const loadError = ref(false)
const dialogVisible = ref(false)
const saving = ref(false)
const formRef = ref<FormInstance>()
const form = reactive<PartnerSaveInput>(emptyForm())
const rules: FormRules = {
  code: [{ required: true, message: '请输入编码', trigger: 'blur' }],
  name: [{ required: true, message: '请输入名称', trigger: 'blur' }],
  email: [{ type: 'email', message: '邮箱格式不正确', trigger: 'blur' }]
}

function emptyForm(): PartnerSaveInput {
  return { id: null, code: '', name: '', contactName: '', phone: '', email: '', address: '',
    shortName: '', taxNo: '', paymentTerms: '', enabled: true }
}

async function loadData() {
  loading.value = true
  loadError.value = false
  try {
    const result = await getPartnersApi(kind.value, query)
    items.value = result.items
    total.value = result.totalCount
  } catch {
    loadError.value = true
    items.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

function search() { query.pageIndex = 1; loadData() }
function changeKind() { query.pageIndex = 1; query.keyword = ''; loadData() }
function openCreate() { Object.assign(form, emptyForm()); dialogVisible.value = true }
function openEdit(item: PartnerItem) { Object.assign(form, emptyForm(), item); dialogVisible.value = true }

async function save() {
  if (!formRef.value || !(await formRef.value.validate())) return
  saving.value = true
  try {
    await savePartnerApi(kind.value, form)
    dialogVisible.value = false
    ElMessage.success(`${kindLabel.value}档案已保存`)
    await loadData()
  } finally { saving.value = false }
}

async function remove(item: PartnerItem) {
  try {
    await ElMessageBox.confirm(`确认删除${kindLabel.value}「${item.name}」？`, '删除档案', { type: 'warning' })
  } catch { return }
  await deletePartnerApi(kind.value, item.id)
  ElMessage.success('档案已删除')
  await loadData()
}

onMounted(loadData)
</script>

<style scoped lang="scss">
.partner-page { min-width: 0; }
.toolbar { display: flex; gap: 8px; margin: 4px 0 16px; }
.pagination { display: flex; justify-content: flex-end; margin-top: 16px; }
</style>

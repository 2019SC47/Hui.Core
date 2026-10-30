<template>
  <div class="partner-page">
    <header class="page-header">
      <div>
        <h2>往来单位</h2>
        <p>维护当前组织的供应商与客户档案</p>
      </div>
      <el-button v-if="kind !== 'collaboration'" type="primary" @click="openCreate">新增{{ kindLabel }}</el-button>
    </header>

    <el-tabs v-model="kind" @tab-change="changeKind">
      <el-tab-pane label="供应商" name="supplier" />
      <el-tab-pane label="客户" name="customer" :disabled="!canCustomers" />
      <el-tab-pane label="外部协作" name="collaboration" />
    </el-tabs>

    <CollaborationTab v-if="kind === 'collaboration'" />

    <div v-if="kind !== 'collaboration'" class="toolbar">
      <el-input v-model="query.keyword" placeholder="按编码或名称搜索" clearable style="width: 260px" @keyup.enter="search" @clear="search" />
      <el-button @click="search">查询</el-button>
      <el-button @click="loadData">刷新</el-button>
    </div>

    <template v-if="kind !== 'collaboration'">
    <div style="display:flex;justify-content:flex-end;margin-bottom:8px">
        <GridColumnSetting grid-key="erp-partner-index" :columns="columns" @change="columns = $event" />
      </div>
      <el-table v-loading="loading" :data="items" border>
      <el-table-column v-if="isColVisible('code')" prop="code" label="编码" width="150" />
      <el-table-column v-if="isColVisible('name')" prop="name" label="名称" min-width="190" show-overflow-tooltip />
      <el-table-column v-if="isColVisible('contactName')" prop="contactName" label="联系人" width="130" />
      <el-table-column v-if="isColVisible('phone')" prop="phone" label="电话" width="150" />
      <el-table-column v-if="isColVisible('email')" prop="email" label="邮箱" min-width="180" show-overflow-tooltip />
      <el-table-column v-if="isColVisible('状态')" label="状态" width="90">
        <template #default="{ row }"><el-tag :type="row.enabled ? 'success' : 'info'" size="small">{{ row.enabled ? '启用' : '停用' }}</el-tag></template>
      </el-table-column>
      <el-table-column label="操作" width="220" fixed="right">
        <template #default="{ row }">
          <el-button v-if="kind === 'supplier'" link type="success" :disabled="!row.enabled" @click="openCollaborationModal(row as PartnerItem)">开通协作</el-button>
          <el-button link type="primary" @click="openEdit(row as PartnerItem)">编辑</el-button>
          <el-button link type="danger" @click="remove(row as PartnerItem)">删除</el-button>
        </template>
      </el-table-column>
      <template #empty>
        <ErrorState v-if="loadError" @retry="loadData" />
        <EmptyState v-else :description="`暂无${kindLabel}档案`" />
      </template>
    </el-table>

    <PaginationBar
          :page-index="query.pageIndex ?? 1"
          :page-size="query.pageSize ?? 20"
          :total="total"
          @change="handlePageChange"
          @refresh="loadData"
        />
    </template>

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

    <!-- 开通外部企业协作弹窗 -->
    <el-dialog v-model="collabDialogVisible" title="开通外部企业协作" width="560px" destroy-on-close>
      <el-alert
        title="开通协作说明"
        type="info"
        description="系统将为该供应商创建外部企业协作档案，并生成一次性安全邀请凭据（Token）。请线下发送给供应商法人或指定业务负责人。"
        show-icon
        :closable="false"
        style="margin-bottom: 16px"
      />
      <el-form label-position="top">
        <el-form-item label="供应商名称">
          <el-input :model-value="selectedSupplier?.name" readonly disabled />
        </el-form-item>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="统一社会信用代码/税号">
              <el-input v-model="collabForm.unifiedCreditCode" placeholder="选填，默认带入税号" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="企业联系人">
              <el-input :model-value="selectedSupplier?.contactName || '未指定'" readonly disabled />
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="邀请接收邮箱">
              <el-input v-model="collabForm.inviteeEmail" placeholder="供应商负责人邮箱" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="邀请接收手机">
              <el-input v-model="collabForm.inviteeMobile" placeholder="供应商负责人手机" />
            </el-form-item>
          </el-col>
        </el-row>
      </el-form>
      <template #footer>
        <el-button @click="collabDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="openingCollab" @click="confirmOpenCollaboration">生成邀请凭据并开通</el-button>
      </template>
    </el-dialog>

    <!-- 邀请凭据生成成功弹窗 -->
    <el-dialog v-model="collabSuccessVisible" title="协作开通成功" width="540px" destroy-on-close>
      <el-result icon="success" title="外部企业协作已成功开通" sub-title="请及时复制并分发邀请凭据，凭据在数据库中仅保留哈希，明文只展示一次。">
        <template #extra>
          <div style="background: var(--el-fill-color-light); padding: 12px; border-radius: 6px; text-align: left; margin-bottom: 16px;">
            <div style="font-size: 13px; color: var(--el-text-color-secondary); margin-bottom: 6px;">邀请凭据 (Token)：</div>
            <div style="font-family: monospace; font-size: 14px; word-break: break-all; user-select: all; font-weight: bold; color: var(--el-color-primary);">
              {{ collabResult?.invitationToken }}
            </div>
            <div style="font-size: 12px; color: var(--el-text-color-placeholder); margin-top: 8px;">
              有效截止时间：{{ collabResult?.expiresAt }}（7天内有效）
            </div>
          </div>
          <el-button type="primary" @click="copyToken">复制邀请凭据</el-button>
          <el-button @click="collabSuccessVisible = false">关闭</el-button>
        </template>
      </el-result>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import GridColumnSetting, { type GridColumnItem } from '@/components/common/GridColumnSetting.vue'
import PaginationBar from '@/components/common/PaginationBar.vue'
import CollaborationTab from './CollaborationTab.vue'
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import { getPartnersApi, savePartnerApi, deletePartnerApi, openSupplierCollaborationApi, type PartnerItem, type PartnerKind, type PartnerSaveInput, type AdminOpenCollaborationResult } from '@/api/partner'
import { useUserStore } from '@/stores/user'

type PartnerTab = PartnerKind | 'collaboration'

const userStore = useUserStore()
const kind = ref<PartnerTab>('supplier')
const kindLabel = computed(() => {
  if (kind.value === 'supplier') return '供应商'
  if (kind.value === 'customer') return '客户'
  return '外部协作'
})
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

function handlePageChange(page: { pageIndex: number; pageSize: number }) {
  query.pageIndex = page.pageIndex
  query.pageSize = page.pageSize
  loadData()
}

async function loadData() {
  const activeKind = kind.value
  if (activeKind === 'collaboration') return
  loading.value = true
  loadError.value = false
  try {
    const result = await getPartnersApi(activeKind, query)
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
  const activeKind = kind.value
  if (activeKind === 'collaboration') return
  if (!formRef.value || !(await formRef.value.validate())) return
  saving.value = true
  try {
    await savePartnerApi(activeKind, form)
    dialogVisible.value = false
    ElMessage.success(`${kindLabel.value}档案已保存`)
    await loadData()
  } finally { saving.value = false }
}

async function remove(item: PartnerItem) {
  const activeKind = kind.value
  if (activeKind === 'collaboration') return
  try {
    await ElMessageBox.confirm(`确认删除${kindLabel.value}「${item.name}」？`, '删除档案', { type: 'warning' })
  } catch { return }
  await deletePartnerApi(activeKind, item.id)
  ElMessage.success('档案已删除')
  await loadData()
}

const collabDialogVisible = ref(false)
const collabSuccessVisible = ref(false)
const openingCollab = ref(false)
const selectedSupplier = ref<PartnerItem | null>(null)
const collabForm = reactive({
  unifiedCreditCode: '',
  inviteeEmail: '',
  inviteeMobile: ''
})
const collabResult = ref<AdminOpenCollaborationResult | null>(null)

function openCollaborationModal(item: PartnerItem) {
  selectedSupplier.value = item
  collabForm.unifiedCreditCode = item.taxNo || ''
  collabForm.inviteeEmail = item.email || ''
  collabForm.inviteeMobile = item.phone || ''
  collabDialogVisible.value = true
}

async function confirmOpenCollaboration() {
  if (!selectedSupplier.value) return
  const orgId = userStore.userInfo?.orgId
  if (!orgId) {
    ElMessage.warning('当前会话缺少组织信息，无法开通外部协作')
    return
  }
  openingCollab.value = true
  try {
    const res = await openSupplierCollaborationApi({
      orgId,
      supplierId: selectedSupplier.value.id,
      companyName: selectedSupplier.value.name,
      unifiedCreditCode: collabForm.unifiedCreditCode?.trim() || selectedSupplier.value.taxNo,
      inviteeEmail: collabForm.inviteeEmail?.trim() || null,
      inviteeMobile: collabForm.inviteeMobile?.trim() || null
    })
    collabResult.value = res
    collabDialogVisible.value = false
    collabSuccessVisible.value = true
    ElMessage.success('外部企业协作已成功开通')
  } catch (err: any) {
    ElMessage.error(err?.message || '开通协作失败')
  } finally {
    openingCollab.value = false
  }
}

async function copyToken() {
  if (!collabResult.value?.invitationToken) return
  try {
    await navigator.clipboard.writeText(collabResult.value.invitationToken)
    ElMessage.success('邀请凭据已复制到剪贴板')
  } catch {
    ElMessage.info('复制失败，请手动选中并复制凭据文本')
  }
}

const columns = ref<GridColumnItem[]>([
  { prop: 'code', label: '编码', visible: true },
  { prop: 'name', label: '名称', visible: true },
  { prop: 'contactName', label: '联系人', visible: true },
  { prop: 'phone', label: '电话', visible: true },
  { prop: 'email', label: '邮箱', visible: true },
  { prop: '状态', label: '状态', visible: true },
])

function isColVisible(prop: string): boolean {
  const item = columns.value.find((c: GridColumnItem) => c.prop === prop)
  return item ? item.visible : true
}

onMounted(loadData)
</script>

<style scoped lang="scss">
.partner-page { min-width: 0; }
.toolbar { display: flex; gap: 8px; margin: 4px 0 16px; }
.pagination { display: flex; justify-content: flex-end; margin-top: 16px; }
</style>

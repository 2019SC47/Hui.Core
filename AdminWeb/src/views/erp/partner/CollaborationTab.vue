<template>
  <div class="collaboration-tab">
    <div class="toolbar">
      <el-select v-model="query.status" placeholder="全部状态" clearable style="width: 150px" @change="search">
        <el-option
          v-for="item in statusFilterOptions"
          :key="item.value"
          :label="item.label"
          :value="item.value"
        />
      </el-select>
      <el-input
        v-model="query.keyword"
        placeholder="按企业名称或统一社会信用代码搜索"
        clearable
        style="width: 320px"
        @keyup.enter="search"
        @clear="search"
      />
      <el-button @click="search">查询</el-button>
      <el-button @click="loadData">刷新</el-button>
    </div>

    <el-table v-loading="loading" :data="items" border stripe class="compact-table">
      <el-table-column prop="name" label="企业名称" min-width="200" show-overflow-tooltip />
      <el-table-column prop="unifiedCreditCode" label="统一社会信用代码" width="190">
        <template #default="{ row }">{{ row.unifiedCreditCode || '—' }}</template>
      </el-table-column>
      <el-table-column label="联系人" width="150">
        <template #default="{ row }">{{ row.contactName || '—' }}</template>
      </el-table-column>
      <el-table-column label="联系方式" min-width="190" show-overflow-tooltip>
        <template #default="{ row }">{{ row.email || row.phone || '—' }}</template>
      </el-table-column>
      <el-table-column label="状态" width="100" align="center">
        <template #default="{ row }">
          <el-tag :type="partnerCompanyStatusTag(row.status)" size="small">
            {{ partnerCompanyStatusText(row.status) }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column label="绑定业务" width="100" align="center">
        <template #default="{ row }">{{ row.bindingCount }}</template>
      </el-table-column>
      <el-table-column label="外部成员" width="100" align="center">
        <template #default="{ row }">
          <span :class="{ 'pending-member': partnerCompanyPendingReview(row as PartnerCompanyAdminItem) }">
            {{ row.memberCount }}
          </span>
        </template>
      </el-table-column>
      <el-table-column label="创建时间" width="170">
        <template #default="{ row }">{{ formatTime(row.createdAt) }}</template>
      </el-table-column>
      <el-table-column label="操作" width="160" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click="openDetail(row as PartnerCompanyAdminItem)">回看</el-button>
          <el-button
            link
            type="warning"
            :disabled="partnerCompanyStatusActions(row.status).length === 0"
            @click="openStatus(row as PartnerCompanyAdminItem)"
          >
            调整状态
          </el-button>
        </template>
      </el-table-column>
      <template #empty>
        <ErrorState v-if="loadError" @retry="loadData" />
        <EmptyState v-else description="暂无外部协作企业，请在供应商档案中开通协作" />
      </template>
    </el-table>

    <PaginationBar
      :page-index="query.pageIndex"
      :page-size="query.pageSize"
      :total="total"
      @change="handlePageChange"
      @refresh="loadData"
    />

    <el-drawer v-model="detailVisible" title="外部协作回看" size="60%" destroy-on-close>
      <div v-loading="detailLoading" class="detail-body">
        <template v-if="detail">
          <el-descriptions :column="3" border size="small">
            <el-descriptions-item label="企业名称" :span="2">{{ detail.name }}</el-descriptions-item>
            <el-descriptions-item label="状态">
              <el-tag :type="partnerCompanyStatusTag(detail.status)" size="small">
                {{ partnerCompanyStatusText(detail.status) }}
              </el-tag>
            </el-descriptions-item>
            <el-descriptions-item label="统一社会信用代码" :span="2">
              {{ detail.unifiedCreditCode || '—' }}
            </el-descriptions-item>
            <el-descriptions-item label="创建时间">{{ formatTime(detail.createdAt) }}</el-descriptions-item>
            <el-descriptions-item label="联系人">{{ detail.contactName || '—' }}</el-descriptions-item>
            <el-descriptions-item label="电话">{{ detail.phone || '—' }}</el-descriptions-item>
            <el-descriptions-item label="邮箱">{{ detail.email || '—' }}</el-descriptions-item>
            <el-descriptions-item label="地址" :span="3">{{ detail.address || '—' }}</el-descriptions-item>
          </el-descriptions>

          <h4 class="detail-section">业务绑定（{{ detail.bindings.length }}）</h4>
          <el-table :data="detail.bindings" border size="small">
            <el-table-column prop="orgName" label="内部组织" min-width="150" show-overflow-tooltip />
            <el-table-column label="绑定类型" width="100">
              <template #default="{ row }">{{ partnerBindingTypeText(row.bindingType) }}</template>
            </el-table-column>
            <el-table-column prop="businessName" label="业务对象" min-width="180" show-overflow-tooltip />
            <el-table-column label="状态" width="100">
              <template #default="{ row }">{{ row.status || '—' }}</template>
            </el-table-column>
            <el-table-column label="绑定时间" width="170">
              <template #default="{ row }">{{ formatTime(row.createdAt) }}</template>
            </el-table-column>
            <template #empty>
              <EmptyState description="尚未建立业务绑定" />
            </template>
          </el-table>

          <h4 class="detail-section">外部成员（{{ detail.members.length }}）</h4>
          <el-table :data="detail.members" border size="small">
            <el-table-column prop="account" label="账号" min-width="150" show-overflow-tooltip />
            <el-table-column label="显示名称" min-width="140">
              <template #default="{ row }">
                {{ row.displayName || row.account }}
                <el-tag v-if="row.isOwner" type="warning" size="small" class="owner-tag">主账号</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="角色" min-width="180">
              <template #default="{ row }">
                <el-tag v-for="role in row.roles" :key="role" size="small" class="role-tag">
                  {{ partnerRoleText(role) }}
                </el-tag>
                <span v-if="!row.roles?.length">—</span>
              </template>
            </el-table-column>
            <el-table-column label="状态" width="90" align="center">
              <template #default="{ row }">
                <el-tag :type="partnerMemberStatusTag(row.status)" size="small">
                  {{ partnerMemberStatusText(row.status) }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column label="加入时间" width="170">
              <template #default="{ row }">{{ formatTime(row.createdAt) }}</template>
            </el-table-column>
            <template #empty>
              <EmptyState description="外部企业尚未接受邀请，暂无成员" />
            </template>
          </el-table>
        </template>
      </div>
    </el-drawer>

    <el-dialog v-model="statusVisible" title="调整外部企业状态" width="520px" destroy-on-close>
      <el-form label-position="top">
        <el-form-item label="企业">{{ statusTarget?.name }}</el-form-item>
        <el-form-item label="目标状态" required>
          <el-select v-model="statusForm.status" style="width: 100%">
            <el-option
              v-for="action in statusActions"
              :key="action.toStatus"
              :label="action.label"
              :value="action.toStatus"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="调整原因">
          <el-input
            v-model="statusForm.reason"
            type="textarea"
            :rows="3"
            maxlength="500"
            show-word-limit
            placeholder="记录暂停或终止的依据，便于后续审计"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="statusVisible = false">取消</el-button>
        <el-button type="primary" :loading="statusSaving" @click="submitStatus">确认调整</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import PaginationBar from '@/components/common/PaginationBar.vue'
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import {
  changePartnerCompanyStatusApi,
  getPartnerCompaniesApi,
  getPartnerCompanyDetailApi,
  type PartnerCompanyAdminDetail,
  type PartnerCompanyAdminItem
} from '@/api/partner'
import {
  partnerBindingTypeText,
  partnerCompanyPendingReview,
  partnerCompanyStatusActions,
  partnerCompanyStatusTag,
  partnerCompanyStatusText,
  partnerMemberStatusTag,
  partnerMemberStatusText,
  partnerRoleText
} from './collaboration'

const statusFilterOptions = [
  { value: 'pending', label: '待接受' },
  { value: 'active', label: '合作中' },
  { value: 'suspended', label: '已暂停' },
  { value: 'closed', label: '已终止' }
]

const query = reactive<{ pageIndex: number; pageSize: number; status: string; keyword: string }>({
  pageIndex: 1,
  pageSize: 20,
  status: '',
  keyword: ''
})
const items = ref<PartnerCompanyAdminItem[]>([])
const total = ref(0)
const loading = ref(false)
const loadError = ref(false)

const detailVisible = ref(false)
const detailLoading = ref(false)
const detail = ref<PartnerCompanyAdminDetail | null>(null)

const statusVisible = ref(false)
const statusSaving = ref(false)
const statusTarget = ref<PartnerCompanyAdminItem | null>(null)
const statusForm = reactive<{ status: string; reason: string }>({ status: '', reason: '' })
const statusActions = computed(() => partnerCompanyStatusActions(statusTarget.value?.status))

function formatTime(value?: string | null): string {
  return value ? value.replace('T', ' ').slice(0, 19) : '—'
}

function handlePageChange(page: { pageIndex: number; pageSize: number }) {
  query.pageIndex = page.pageIndex
  query.pageSize = page.pageSize
  loadData()
}

function search() {
  query.pageIndex = 1
  loadData()
}

async function loadData() {
  loading.value = true
  loadError.value = false
  try {
    const result = await getPartnerCompaniesApi({
      pageIndex: query.pageIndex,
      pageSize: query.pageSize,
      status: query.status || undefined,
      keyword: query.keyword
    })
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

async function openDetail(row: PartnerCompanyAdminItem) {
  detailVisible.value = true
  detailLoading.value = true
  detail.value = null
  try {
    detail.value = await getPartnerCompanyDetailApi(row.id)
  } catch {
    ElMessage.error('加载企业协作详情失败')
  } finally {
    detailLoading.value = false
  }
}

function openStatus(row: PartnerCompanyAdminItem) {
  statusTarget.value = row
  statusForm.status = partnerCompanyStatusActions(row.status)[0]?.toStatus || ''
  statusForm.reason = ''
  statusVisible.value = true
}

async function submitStatus() {
  if (!statusTarget.value || !statusForm.status) return
  statusSaving.value = true
  try {
    await changePartnerCompanyStatusApi(statusTarget.value.id, {
      status: statusForm.status,
      reason: statusForm.reason.trim() || null
    })
    ElMessage.success(`企业状态已调整为${partnerCompanyStatusText(statusForm.status)}`)
    statusVisible.value = false
    await loadData()
  } finally {
    statusSaving.value = false
  }
}

onMounted(loadData)
</script>

<style scoped lang="scss">
.collaboration-tab { min-width: 0; }
.toolbar { display: flex; gap: 8px; margin: 4px 0 16px; }
.pending-member { color: var(--el-color-warning); font-weight: 600; }
.detail-body { min-height: 200px; }
.detail-section { margin: 24px 0 10px; font-size: 14px; font-weight: 600; }
.owner-tag { margin-left: 6px; }
.role-tag { margin-right: 4px; }
</style>

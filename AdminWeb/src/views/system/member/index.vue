<template>
  <div class="member-container">
    <el-card shadow="never" class="search-card">
      <el-form :inline="true" :model="queryForm" class="search-form">
        <el-form-item label="关键字">
          <el-input
            v-model="queryForm.keyword"
            placeholder="搜索会员账号或昵称"
            clearable
            style="width: 200px;"
            @keyup.enter="handleSearch"
          />
        </el-form-item>
        <el-form-item label="会员等级">
          <el-select v-model="queryForm.level" placeholder="全部等级" clearable style="width: 140px;">
            <el-option label="普通会员 (Normal)" value="normal" />
            <el-option label="平台 VIP 会员" value="vip" />
            <el-option label="尊享 SVIP 会员" value="svip" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" :icon="Search" @click="handleSearch">查询</el-button>
          <el-button :icon="Refresh" @click="handleReset">重置</el-button>
        </el-form-item>
      </el-form>
    </el-card>

    <el-card shadow="never" class="table-card">
      <div class="table-header">
        <div class="left-actions">
          <span class="table-title">会员中心与资产权益治理</span>
          <el-tag size="small" type="success" effect="plain">积分/余额账户与超级会员权限</el-tag>
        </div>
        <div class="right-actions">
          <el-button :icon="Download" :disabled="!memberList.length" @click="handleExport">
            导出数据
          </el-button>
          <GridColumnSetting
            grid-key="system-member"
            :columns="columns"
            @change="columns = $event"
          />
        </div>
      </div>

      <el-table v-loading="loading" :data="memberList" border stripe style="width: 100%;">
        <el-table-column
          v-if="isColVisible('memberInfo')"
          label="会员信息"
          min-width="190"
        >
          <template #default="{ row }">
            <div class="member-user-cell">
              <el-avatar :size="36" :src="(row as any).avatar" />
              <div class="member-user-info">
                <span class="member-nick">{{ (row as any).nickname || (row as any).account }}</span>
                <span class="member-acc">@{{ (row as any).account }}</span>
              </div>
            </div>
          </template>
        </el-table-column>

        <el-table-column
          v-if="isColVisible('platformRole')"
          label="平台身份"
          width="130"
          align="center"
        >
          <template #default="{ row }">
            <el-tooltip
              v-if="(row as any).isSuper"
              :content="`超级会员到期：${(row as any).superExpiresAt || '永久有效'}`"
              placement="top"
            >
              <el-tag size="small" type="danger" effect="dark" style="cursor: pointer;">
                ★ SVIP 尊享
              </el-tag>
            </el-tooltip>
            <el-tag
              v-else-if="(row as any).level === 'vip' || (row as any).memberType === 'Vip'"
              size="small"
              type="warning"
              effect="dark"
            >
              VIP 会员
            </el-tag>
            <el-tag v-else size="small" type="info" effect="plain">
              普通用户
            </el-tag>
          </template>
        </el-table-column>

        <el-table-column
          v-if="isColVisible('assets')"
          label="账户资产"
          width="160"
        >
          <template #default="{ row }">
            <div class="asset-cell">
              <div class="asset-item balance">
                <span class="label">余额:</span>
                <span class="val">￥{{ ((row as any).balance ?? 0).toFixed(2) }}</span>
              </div>
              <div class="asset-item points">
                <span class="label">积分:</span>
                <span class="val">{{ (row as any).points ?? 0 }} pts</span>
              </div>
            </div>
          </template>
        </el-table-column>

        <el-table-column
          v-if="isColVisible('growth')"
          label="成长等级 (Level)"
          width="150"
          align="center"
        >
          <template #default="{ row }">
            <div class="level-cell">
              <el-tag size="small" type="primary" effect="plain">Lv.{{ (row as any).growthLevel }}</el-tag>
              <span class="exp-text">{{ (row as any).experience }} 经验</span>
            </div>
          </template>
        </el-table-column>

        <el-table-column
          v-if="isColVisible('checkin')"
          label="签到统计"
          width="140"
          align="center"
        >
          <template #default="{ row }">
            <div class="checkin-cell">
              <span>累计 <strong>{{ (row as any).totalCheckinCount || (row as any).checkinDays || 0 }}</strong> 天</span>
              <span class="sub-text">连签 {{ (row as any).continuousCheckinDays || 0 }} 天</span>
            </div>
          </template>
        </el-table-column>

        <el-table-column
          v-if="isColVisible('lastCheckin')"
          prop="lastCheckinAt"
          label="最后签到"
          width="160"
          align="center"
        >
          <template #default="{ row }">
            <span class="time-text">{{ (row as any).lastCheckinAt || (row as any).lastCheckinDate || '无记录' }}</span>
          </template>
        </el-table-column>

        <el-table-column label="操作" width="220" align="center" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" size="small" @click="handleOpenAdjustAccount(row as any)">
              调整资产
            </el-button>
            <el-button link type="primary" size="small" @click="handleOpenAdjustGrowth(row as any)">
              调经验
            </el-button>
            <el-button
              v-if="!(row as any).isSuper"
              link
              type="warning"
              size="small"
              @click="handleOpenSetSuper(row as any)"
            >
              设为SVIP
            </el-button>
            <el-button
              v-else
              link
              type="danger"
              size="small"
              @click="handleCancelSuper(row as any)"
            >
              取消SVIP
            </el-button>
          </template>
        </el-table-column>
        <template #empty>
          <ErrorState v-if="loadError" @retry="fetchData" />
          <EmptyState v-else description="暂无会员数据" />
        </template>
      </el-table>

      <div class="pagination-container">
        <el-pagination
          v-model:current-page="pagination.pageIndex"
          v-model:page-size="pagination.pageSize"
          :total="totalCount"
          :page-sizes="[10, 20, 50]"
          layout="total, sizes, prev, pager, next, jumper"
          @size-change="fetchData"
          @current-change="fetchData"
        />
      </div>
    </el-card>

    <!-- 资产调整弹窗 (余额 / 积分) -->
    <el-dialog v-model="accountDialogVisible" title="人工调整会员资产" width="460px">
      <el-form label-position="top">
        <el-form-item label="目标用户">
          <el-input :model-value="`${currentMember?.nickname || currentMember?.account} (@${currentMember?.account})`" disabled />
        </el-form-item>
        <el-form-item label="资产类型" required>
          <el-radio-group v-model="accountForm.assetType">
            <el-radio-button label="Balance">账户余额 (元)</el-radio-button>
            <el-radio-button label="Points">平台积分 (pts)</el-radio-button>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="变动数量 (+增加 / -扣减)" required>
          <el-input-number
            v-model="accountForm.amount"
            :precision="accountForm.assetType === 'Balance' ? 2 : 0"
            :step="accountForm.assetType === 'Balance' ? 10 : 100"
            style="width: 100%;"
          />
        </el-form-item>
        <el-form-item label="调整事由 / 备注" required>
          <el-input v-model="accountForm.remark" placeholder="如：活动发放 / 差价补偿 / 违规扣除" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="accountDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="submitAdjustAccount">确认调整</el-button>
      </template>
    </el-dialog>

    <!-- 调整经验弹窗 -->
    <el-dialog v-model="growthDialogVisible" title="人工调整会员经验与等级" width="460px">
      <el-form label-position="top">
        <el-form-item label="调整用户">
          <el-input :model-value="`${currentMember?.nickname || currentMember?.account} (@${currentMember?.account})`" disabled />
        </el-form-item>
        <el-form-item label="变动经验值 (+增加 / -扣减)">
          <el-input-number v-model="growthForm.deltaExp" :step="50" style="width: 100%;" />
        </el-form-item>
        <el-form-item label="调整事由" required>
          <el-input v-model="growthForm.reason" placeholder="如：社区重大贡献奖励 / 违规扣除" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="growthDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="submitAdjustGrowth">确认调整</el-button>
      </template>
    </el-dialog>

    <!-- 设为超级会员弹窗 -->
    <el-dialog v-model="superDialogVisible" title="授予超级会员 (SVIP) 身份" width="460px">
      <el-form label-position="top">
        <el-form-item label="目标用户">
          <el-input :model-value="`${currentMember?.nickname || currentMember?.account} (@${currentMember?.account})`" disabled />
        </el-form-item>
        <el-form-item label="有效期限">
          <el-date-picker
            v-model="superForm.expiresAt"
            type="datetime"
            placeholder="留空表示永久有效"
            format="YYYY-MM-DD HH:mm:ss"
            value-format="YYYY-MM-DD HH:mm:ss"
            style="width: 100%;"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="superDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="submitSetSuper">确认授予</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { Search, Refresh, Download } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  getMemberListApi,
  adjustMemberAccountApi,
  adjustMemberGrowthApi,
  setSuperMemberApi,
  setNormalMemberApi,
  type MemberListItem,
  type MemberQueryRequest
} from '@/api/member'
import type { GridColumnItem } from '@/components/common/GridColumnSetting.vue'
import { exportToCsv } from '@/utils/export'

const loading = ref(false)
const loadError = ref(false)
const submitting = ref(false)
const memberList = ref<MemberListItem[]>([])
const totalCount = ref(0)

const columns = ref<GridColumnItem[]>([
  { prop: 'memberInfo', label: '会员信息', visible: true },
  { prop: 'platformRole', label: '平台身份', visible: true },
  { prop: 'assets', label: '账户资产', visible: true },
  { prop: 'growth', label: '成长等级', visible: true },
  { prop: 'checkin', label: '签到统计', visible: true },
  { prop: 'lastCheckin', label: '最后签到', visible: true }
])

function isColVisible(prop: string): boolean {
  const item = columns.value.find((c: GridColumnItem) => c.prop === prop)
  return item ? item.visible : true
}

function handleExport() {
  exportToCsv(memberList.value, [
    { label: '会员账号', prop: 'account' },
    { label: '用户昵称', prop: 'nickname' },
    {
      label: '会员级别',
      prop: 'level',
      formatter: row => row.isSuper ? 'SVIP超级会员' : (row.level === 'vip' ? 'VIP会员' : '普通用户')
    },
    { label: '账户余额', prop: 'balance', formatter: row => `￥${(row.balance ?? 0).toFixed(2)}` },
    { label: '成长积分', prop: 'points' },
    { label: '成长等级', prop: 'growthLevel', formatter: row => `Lv.${row.growthLevel ?? 1}` },
    { label: '当前经验', prop: 'experience' },
    { label: '总签到天数', prop: 'totalCheckinCount' },
    { label: '最后签到时间', prop: 'lastCheckinAt' }
  ], '会员资产与权益明细')
  ElMessage.success('会员数据已成功导出！')
}

const queryForm = reactive<MemberQueryRequest>({
  keyword: '',
  level: undefined
})

const pagination = reactive({
  pageIndex: 1,
  pageSize: 20
})

const currentMember = ref<MemberListItem | null>(null)

// 资产调整
const accountDialogVisible = ref(false)
const accountForm = reactive({
  assetType: 'Balance' as 'Balance' | 'Points',
  amount: 10,
  remark: ''
})

// 成长调整
const growthDialogVisible = ref(false)
const growthForm = reactive({
  deltaExp: 100,
  reason: ''
})

// SVIP 弹窗
const superDialogVisible = ref(false)
const superForm = reactive({
  expiresAt: ''
})

async function fetchData() {
  loading.value = true
  loadError.value = false
  try {
    const res = await getMemberListApi({
      ...queryForm,
      pageIndex: pagination.pageIndex,
      pageSize: pagination.pageSize
    })
    memberList.value = res.items
    totalCount.value = res.totalCount
  } catch {
    loadError.value = true
  } finally {
    loading.value = false
  }
}

function handleSearch() {
  pagination.pageIndex = 1
  fetchData()
}

function handleReset() {
  queryForm.keyword = ''
  queryForm.level = undefined
  pagination.pageIndex = 1
  fetchData()
}

// 打开资产调整
function handleOpenAdjustAccount(row: MemberListItem) {
  currentMember.value = row
  accountForm.assetType = 'Balance'
  accountForm.amount = 10
  accountForm.remark = '平台运营人工调账'
  accountDialogVisible.value = true
}

async function submitAdjustAccount() {
  if (!currentMember.value) return
  if (!accountForm.remark.trim()) {
    ElMessage.warning('请输入调整事由或备注')
    return
  }
  submitting.value = true
  try {
    const uid = currentMember.value.userId || currentMember.value.id!
    await adjustMemberAccountApi(uid, {
      assetType: accountForm.assetType,
      amount: accountForm.amount,
      remark: accountForm.remark.trim()
    })
    ElMessage.success('会员资产调整成功！')
    accountDialogVisible.value = false
    fetchData()
  } finally {
    submitting.value = false
  }
}

// 打开成长经验调整
function handleOpenAdjustGrowth(row: MemberListItem) {
  currentMember.value = row
  growthForm.deltaExp = 100
  growthForm.reason = '运营活动人工激励奖励'
  growthDialogVisible.value = true
}

async function submitAdjustGrowth() {
  if (!currentMember.value) return
  if (!growthForm.reason.trim()) {
    ElMessage.warning('请输入调整事由')
    return
  }
  submitting.value = true
  try {
    const uid = currentMember.value.userId || currentMember.value.id!
    await adjustMemberGrowthApi({
      memberId: uid,
      deltaExp: growthForm.deltaExp,
      reason: growthForm.reason.trim()
    })
    ElMessage.success('调整经验值成功！')
    growthDialogVisible.value = false
    fetchData()
  } finally {
    submitting.value = false
  }
}

// 授予超级会员
function handleOpenSetSuper(row: MemberListItem) {
  currentMember.value = row
  superForm.expiresAt = ''
  superDialogVisible.value = true
}

async function submitSetSuper() {
  if (!currentMember.value) return
  submitting.value = true
  try {
    const uid = currentMember.value.userId || currentMember.value.id!
    await setSuperMemberApi({
      userId: uid,
      expiresAt: superForm.expiresAt || undefined
    })
    ElMessage.success('已成功授予超级会员权限！')
    superDialogVisible.value = false
    fetchData()
  } finally {
    submitting.value = false
  }
}

// 取消超级会员
async function handleCancelSuper(row: MemberListItem) {
  try {
    await ElMessageBox.confirm(
      `确定取消用户【${row.nickname || row.account}】的超级会员身份并降级为普通会员吗？`,
      '取消SVIP确认',
      { type: 'warning', confirmButtonText: '确定降级', cancelButtonText: '取消' }
    )
    const uid = row.userId || row.id!
    await setNormalMemberApi(uid)
    ElMessage.success('已降级为普通会员')
    fetchData()
  } catch {
    // canceled
  }
}

onMounted(() => {
  fetchData()
})
</script>

<style scoped lang="scss">
.member-container {
  display: flex;
  flex-direction: column;
  gap: 16px;

  .search-card {
    :deep(.el-card__body) {
      padding-bottom: 2px;
    }
  }

  .table-card {
    .table-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 16px;

      .left-actions {
        display: flex;
        align-items: center;
        gap: 10px;

        .table-title {
          font-size: 15px;
          font-weight: 600;
          color: var(--el-text-color-primary);
        }
      }

      .right-actions {
        display: flex;
        align-items: center;
        gap: 10px;
      }
    }

    .member-user-cell {
      display: flex;
      align-items: center;
      gap: 10px;

      .member-user-info {
        display: flex;
        flex-direction: column;

        .member-nick {
          font-weight: 500;
          font-size: 13px;
        }

        .member-acc {
          font-size: 11px;
          color: var(--el-text-color-placeholder);
        }
      }
    }

    .asset-cell {
      display: flex;
      flex-direction: column;
      gap: 2px;
      font-size: 12px;

      .asset-item {
        display: flex;
        align-items: center;
        gap: 4px;

        .label {
          color: var(--el-text-color-secondary);
        }

        &.balance .val {
          font-weight: 600;
          color: #e6a23c;
        }

        &.points .val {
          font-weight: 600;
          color: #409eff;
        }
      }
    }

    .level-cell {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 6px;

      .exp-text {
        font-size: 11px;
        color: var(--el-text-color-secondary);
      }
    }

    .checkin-cell {
      display: flex;
      flex-direction: column;
      font-size: 12px;
      line-height: 1.4;

      .sub-text {
        font-size: 11px;
        color: var(--el-text-color-secondary);
      }
    }

    .time-text {
      font-size: 12px;
      color: var(--el-text-color-secondary);
    }

    .pagination-container {
      margin-top: 16px;
      display: flex;
      justify-content: flex-end;
    }
  }
}
</style>

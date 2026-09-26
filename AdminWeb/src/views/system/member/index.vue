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
          <el-select v-model="queryForm.memberType" placeholder="全部等级" clearable style="width: 140px;">
            <el-option label="普通会员 (Normal)" value="Normal" />
            <el-option label="平台 VIP 会员" value="Vip" />
            <el-option label="尊享 SVIP 会员" value="SVip" />
          </el-select>
        </el-form-item>
        <el-form-item label="状态">
          <el-select v-model="queryForm.state" placeholder="全部" clearable style="width: 110px;">
            <el-option label="正常" :value="1" />
            <el-option label="冻结" :value="0" />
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
          <span class="table-title">会员中心与成长等级台账</span>
          <el-tag size="small" type="success" effect="plain">积分签到与独立成长体系</el-tag>
        </div>
      </div>

      <el-table v-loading="loading" :data="memberList" border stripe style="width: 100%;">
        <el-table-column label="会员信息" min-width="200">
          <template #default="{ row }">
            <div class="member-user-cell">
              <el-avatar :size="36" :src="(row as any).avatar" />
              <div class="member-user-info">
                <span class="member-nick">{{ (row as any).nickname }}</span>
                <span class="member-acc">@{{ (row as any).account }}</span>
              </div>
            </div>
          </template>
        </el-table-column>

        <el-table-column label="平台会员标识" width="130" align="center">
          <template #default="{ row }">
            <el-tag
              size="small"
              :type="(row as any).memberType === 'SVip' ? 'danger' : (row as any).memberType === 'Vip' ? 'warning' : 'info'"
              effect="dark"
            >
              {{ (row as any).memberType === 'SVip' ? '★ SVIP 尊享' : (row as any).memberType === 'Vip' ? 'VIP 会员' : '普通用户' }}
            </el-tag>
          </template>
        </el-table-column>

        <el-table-column label="成长等级 (Level)" width="150" align="center">
          <template #default="{ row }">
            <div class="level-cell">
              <el-tag size="small" type="primary" effect="plain">Lv.{{ (row as any).growthLevel }}</el-tag>
              <span class="exp-text">{{ (row as any).experience }} 经验</span>
            </div>
          </template>
        </el-table-column>

        <el-table-column prop="checkinDays" label="签到天数" width="110" align="center">
          <template #default="{ row }">
            <el-tag size="small" type="success" effect="plain">
              {{ (row as any).checkinDays }} 天
            </el-tag>
          </template>
        </el-table-column>

        <el-table-column prop="lastCheckinAt" label="最后签到时间" width="170" align="center" />
        <el-table-column prop="expireAt" label="会员到期时间" width="170" align="center">
          <template #default="{ row }">
            <span>{{ (row as any).expireAt || '永久/无到期' }}</span>
          </template>
        </el-table-column>

        <el-table-column label="状态" width="90" align="center">
          <template #default="{ row }">
            <el-tag size="small" :type="(row as any).state === 1 ? 'success' : 'danger'">
              {{ (row as any).state === 1 ? '正常' : '封禁' }}
            </el-tag>
          </template>
        </el-table-column>

        <el-table-column label="操作" width="120" align="center" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" size="small" @click="handleOpenAdjust(row as any)">
              调整成长值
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

    <!-- 调整经验弹窗 -->
    <el-dialog v-model="adjustDialogVisible" title="人工调整会员经验与成长值" width="460px">
      <el-form label-position="top">
        <el-form-item label="调整用户">
          <el-input :model-value="`${currentMember?.nickname} (@${currentMember?.account})`" disabled />
        </el-form-item>
        <el-form-item label="变动经验值 (+增加 / -扣减)">
          <el-input-number v-model="adjustForm.deltaExp" :step="50" style="width: 100%;" />
        </el-form-item>
        <el-form-item label="调整事由" required>
          <el-input v-model="adjustForm.reason" placeholder="如：社区重大贡献奖励 / 违规扣除" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="adjustDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="submitAdjust">确认调整</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { Search, Refresh } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import {
  getMemberListApi,
  adjustMemberGrowthApi,
  type MemberListItem,
  type MemberQueryRequest
} from '@/api/member'

const loading = ref(false)
const loadError = ref(false)
const memberList = ref<MemberListItem[]>([])
const totalCount = ref(0)

const queryForm = reactive<MemberQueryRequest>({
  keyword: '',
  memberType: undefined,
  state: undefined
})

const pagination = reactive({
  pageIndex: 1,
  pageSize: 20
})

const adjustDialogVisible = ref(false)
const currentMember = ref<MemberListItem | null>(null)
const adjustForm = reactive({
  deltaExp: 100,
  reason: ''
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
  queryForm.memberType = undefined
  queryForm.state = undefined
  pagination.pageIndex = 1
  fetchData()
}

function handleOpenAdjust(row: MemberListItem) {
  currentMember.value = row
  adjustForm.deltaExp = 100
  adjustForm.reason = '运营活动人工激励奖励'
  adjustDialogVisible.value = true
}

async function submitAdjust() {
  if (!currentMember.value) return
  if (!adjustForm.reason) {
    ElMessage.warning('请输入调整事由')
    return
  }

  await adjustMemberGrowthApi({
    memberId: (currentMember.value.id || currentMember.value.userId)!,
    deltaExp: adjustForm.deltaExp,
    reason: adjustForm.reason
  })

  ElMessage.success('调整经验值成功！')
  adjustDialogVisible.value = false
  fetchData()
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

    .pagination-container {
      margin-top: 16px;
      display: flex;
      justify-content: flex-end;
    }
  }
}
</style>

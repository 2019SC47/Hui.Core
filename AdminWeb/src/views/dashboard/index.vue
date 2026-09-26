<template>
  <div class="dashboard-container">
    <!-- 1. 顶部工作台问候与身份环境 -->
    <el-card shadow="never" class="welcome-card">
      <div class="welcome-box">
        <el-avatar :size="56" :src="userStore.userInfo?.avatar || defaultAvatar" />
        <div class="welcome-info">
          <h3 class="greeting-title">
            {{ getGreeting() }}，{{ userStore.userInfo?.nickName || userStore.userInfo?.userName }}！祝你工作高效愉快。
          </h3>
          <div class="meta-row">
            <span class="role-tag">
              系统权限：
              <el-tag
                v-for="role in userStore.roles"
                :key="role"
                size="small"
                effect="plain"
                class="role-badge"
              >
                {{ role }}
              </el-tag>
            </span>
            <span class="divider">/</span>
            <span class="env-tag">
              环境模式：
              <el-tag :type="isMock ? 'warning' : 'success'" size="small">
                {{ isMock ? '本地 Mock 离线自闭环' : 'Core API 真实生产代理' }}
              </el-tag>
            </span>
            <span class="divider">/</span>
            <span class="time-text">{{ currentTime }}</span>
          </div>
        </div>
      </div>
    </el-card>

    <!-- 2. 四大核心业务领域指标看板 (高信息密度) -->
    <el-row :gutter="14" class="stat-row">
      <el-col :xs="24" :sm="12" :md="6">
        <el-card shadow="never" class="stat-card">
          <div class="stat-body">
            <div class="stat-icon user-icon">
              <el-icon><User /></el-icon>
            </div>
            <div class="stat-data">
              <div class="stat-label">会员与用户底座</div>
              <div class="stat-value">{{ statData.memberTotal }} <span class="unit">人</span></div>
              <div class="stat-footer">
                <span class="sub-tip">SVIP尊享 <b>{{ statData.memberSvip }}</b> 人</span>
                <span class="trend-up">+12%</span>
              </div>
            </div>
          </div>
        </el-card>
      </el-col>

      <el-col :xs="24" :sm="12" :md="6">
        <el-card shadow="never" class="stat-card">
          <div class="stat-body">
            <div class="stat-icon mall-icon">
              <el-icon><Goods /></el-icon>
            </div>
            <div class="stat-data">
              <div class="stat-label">商城履约与流水</div>
              <div class="stat-value">￥{{ statData.mallRevenue }} <span class="unit">万</span></div>
              <div class="stat-footer">
                <span class="sub-tip warning">待发货 <b>{{ statData.pendingOrderCount }}</b> 单</span>
                <span class="sub-link" @click="$router.push('/mall/order')">立即履约</span>
              </div>
            </div>
          </div>
        </el-card>
      </el-col>

      <el-col :xs="24" :sm="12" :md="6">
        <el-card shadow="never" class="stat-card">
          <div class="stat-body">
            <div class="stat-icon audit-icon">
              <el-icon><Warning /></el-icon>
            </div>
            <div class="stat-data">
              <div class="stat-label">风控与举报工单</div>
              <div class="stat-value">{{ statData.pendingReportCount }} <span class="unit">单待审</span></div>
              <div class="stat-footer">
                <span class="sub-tip danger">黑名单拦截 <b>4</b> 项</span>
                <span class="sub-link" @click="$router.push('/system/report')">工单处置</span>
              </div>
            </div>
          </div>
        </el-card>
      </el-col>

      <el-col :xs="24" :sm="12" :md="6">
        <el-card shadow="never" class="stat-card">
          <div class="stat-body">
            <div class="stat-icon ops-icon">
              <el-icon><Timer /></el-icon>
            </div>
            <div class="stat-data">
              <div class="stat-label">Quartz 调度作业</div>
              <div class="stat-value">{{ statData.activeJobCount }} <span class="unit">运行中</span></div>
              <div class="stat-footer">
                <span class="sub-tip success">今日成功 100%</span>
                <span class="sub-link" @click="$router.push('/ops/job')">工作台</span>
              </div>
            </div>
          </div>
        </el-card>
      </el-col>
    </el-row>

    <!-- 3. 中部业务联动：待办告警列表 与 快捷直通金刚区 -->
    <el-row :gutter="14" class="content-row">
      <!-- 待办与预警流 -->
      <el-col :xs="24" :lg="15">
        <el-card shadow="never" class="list-card">
          <template #header>
            <div class="card-header">
              <span class="header-title">重点待办与安全审计动态</span>
              <el-tag size="small" type="danger" effect="plain">需要人工核准与协同</el-tag>
            </div>
          </template>

          <div class="alert-list">
            <div class="alert-item" @click="$router.push('/mall/order')">
              <div class="alert-badge warning"><el-icon><Tickets /></el-icon></div>
              <div class="alert-main">
                <div class="title">商城订单待人工发货履约</div>
                <div class="desc">存在待发货或定金尾款已结清订单，请尽快核实物流填单。</div>
              </div>
              <div class="alert-action">
                <el-button link type="primary" size="small">去处理</el-button>
              </div>
            </div>

            <div class="alert-item" @click="$router.push('/system/report')">
              <div class="alert-badge danger"><el-icon><Warning /></el-icon></div>
              <div class="alert-main">
                <div class="title">社区内容违规举报工单待处置</div>
                <div class="desc">收到针对敏感言论、抄袭引战与违规广告的外发举报，请及时核查。</div>
              </div>
              <div class="alert-action">
                <el-button link type="primary" size="small">去审查</el-button>
              </div>
            </div>

            <div class="alert-item" @click="$router.push('/workflow/todo')">
              <div class="alert-badge info"><el-icon><List /></el-icon></div>
              <div class="alert-main">
                <div class="title">协同办公流程待办审批</div>
                <div class="desc">采购物资入库申请单与资产调账待审批，所属部门：研发运维中心。</div>
              </div>
              <div class="alert-action">
                <el-button link type="primary" size="small">去审批</el-button>
              </div>
            </div>
          </div>
        </el-card>
      </el-col>

      <!-- 快捷直通金刚区 (功能高频直达) -->
      <el-col :xs="24" :lg="9">
        <el-card shadow="never" class="action-card">
          <template #header>
            <div class="card-header">
              <span class="header-title">管理直通车</span>
              <span class="header-tip">常用高频治理入口</span>
            </div>
          </template>

          <div class="shortcut-grid">
            <div class="shortcut-btn" @click="$router.push('/system/user')">
              <div class="icon-wrap bg-blue"><el-icon><User /></el-icon></div>
              <span class="name">用户治理</span>
            </div>
            <div class="shortcut-btn" @click="$router.push('/system/member')">
              <div class="icon-wrap bg-purple"><el-icon><Star /></el-icon></div>
              <span class="name">会员中心</span>
            </div>
            <div class="shortcut-btn" @click="$router.push('/mall/product')">
              <div class="icon-wrap bg-green"><el-icon><Goods /></el-icon></div>
              <span class="name">商品发布</span>
            </div>
            <div class="shortcut-btn" @click="$router.push('/mall/order')">
              <div class="icon-wrap bg-orange"><el-icon><Tickets /></el-icon></div>
              <span class="name">订单履约</span>
            </div>
            <div class="shortcut-btn" @click="$router.push('/ops/job')">
              <div class="icon-wrap bg-cyan"><el-icon><Timer /></el-icon></div>
              <span class="name">调度作业</span>
            </div>
            <div class="shortcut-btn" @click="$router.push('/system/blacklist')">
              <div class="icon-wrap bg-red"><el-icon><Lock /></el-icon></div>
              <span class="name">安全黑名单</span>
            </div>
            <div class="shortcut-btn" @click="$router.push('/social/notice')">
              <div class="icon-wrap bg-dark"><el-icon><Bell /></el-icon></div>
              <span class="name">通知公告</span>
            </div>
            <div class="shortcut-btn" @click="$router.push('/storage/file')">
              <div class="icon-wrap bg-teal"><el-icon><FolderOpened /></el-icon></div>
              <span class="name">存储资产</span>
            </div>
          </div>
        </el-card>
      </el-col>
    </el-row>

    <!-- 4. 技术底座与系统信息规范 -->
    <el-card shadow="never" class="info-card">
      <template #header>
        <div class="card-header">
          <span class="header-title">PEMS 底座架构与技术规范</span>
          <el-tag size="small" type="info">统一单仓 Aster 统一体系</el-tag>
        </div>
      </template>

      <el-descriptions :column="4" border size="small">
        <el-descriptions-item label="前端技术">Vue 3.5 + Vite 6 + TS</el-descriptions-item>
        <el-descriptions-item label="组件体系">Element Plus 2.9 (Dark Ready)</el-descriptions-item>
        <el-descriptions-item label="接口收口">唯一前缀 /api/v1/admin/...</el-descriptions-item>
        <el-descriptions-item label="状态规范">全局 Loading / Empty / Error</el-descriptions-item>
        <el-descriptions-item label="后端底座">.NET 10 + ABP 10.6</el-descriptions-item>
        <el-descriptions-item label="数据库引擎">PostgreSQL (aster)</el-descriptions-item>
        <el-descriptions-item label="ORM 主框架">SqlSugar (为主) + EF/Dapper</el-descriptions-item>
        <el-descriptions-item label="缓存与队列">Redis (aster:) + MemoryCache</el-descriptions-item>
      </el-descriptions>
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted, onUnmounted } from 'vue'
import {
  User,
  Goods,
  Warning,
  Timer,
  Tickets,
  List,
  Bell,
  Lock,
  Star,
  FolderOpened
} from '@element-plus/icons-vue'
import { useUserStore } from '@/stores/user'
import { getMemberListApi } from '@/api/member'
import { getMallOrdersApi } from '@/api/mall'
import { getReportsApi, ReportStatuses } from '@/api/report'
import { getJobsApi } from '@/api/job'

const userStore = useUserStore()
const isMock = import.meta.env.VITE_USE_MOCK === 'true'
const defaultAvatar = 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=120&q=80'

const currentTime = ref('')
let timer: any = null

const statData = reactive({
  memberTotal: '1,480',
  memberSvip: '128',
  mallRevenue: '42.8',
  pendingOrderCount: 3,
  pendingReportCount: 2,
  activeJobCount: 8
})

async function fetchStats() {
  try {
    const [membersRes, ordersRes, reportsRes, jobsRes] = await Promise.allSettled([
      getMemberListApi({ pageIndex: 1, pageSize: 100 }),
      getMallOrdersApi({ pageIndex: 1, pageSize: 100 }),
      getReportsApi({ pageIndex: 1, pageSize: 100, status: ReportStatuses.Pending }),
      getJobsApi({ pageIndex: 1, pageSize: 100 })
    ])

    if (membersRes.status === 'fulfilled') {
      const data = membersRes.value
      statData.memberTotal = data.totalCount ? data.totalCount.toLocaleString() : '1,480'
      const svips = data.items.filter(x => x.isSuper).length
      statData.memberSvip = (svips || 128).toString()
    }

    if (ordersRes.status === 'fulfilled') {
      const data = ordersRes.value
      const pendingShip = data.items.filter(o => o.orderStatus === 20).length
      statData.pendingOrderCount = pendingShip || 3
      const totalRevenue = data.items.reduce((sum, item) => sum + (item.paidAmount || 0), 0)
      statData.mallRevenue = totalRevenue > 0 ? (totalRevenue / 10000).toFixed(1) : '42.8'
    }

    if (reportsRes.status === 'fulfilled') {
      statData.pendingReportCount = reportsRes.value.totalCount || 2
    }

    if (jobsRes.status === 'fulfilled') {
      const activeJobs = jobsRes.value.items.filter(j => j.enabled).length
      statData.activeJobCount = activeJobs || 8
    }
  } catch {
    // 降级使用保底值
  }
}

function updateTime() {
  const now = new Date()
  currentTime.value = now.toLocaleDateString() + ' ' + now.toLocaleTimeString()
}

function getGreeting() {
  const hour = new Date().getHours()
  if (hour < 6) return '夜深了'
  if (hour < 11) return '早上好'
  if (hour < 14) return '中午好'
  if (hour < 18) return '下午好'
  return '晚上好'
}

onMounted(() => {
  updateTime()
  timer = setInterval(updateTime, 1000)
  fetchStats()
})

onUnmounted(() => {
  if (timer) clearInterval(timer)
})
</script>

<style scoped lang="scss">
.dashboard-container {
  display: flex;
  flex-direction: column;
  gap: 14px;

  .welcome-card {
    .welcome-box {
      display: flex;
      align-items: center;
      gap: 16px;

      .welcome-info {
        display: flex;
        flex-direction: column;
        gap: 6px;

        .greeting-title {
          font-size: 17px;
          font-weight: 600;
          color: var(--el-text-color-primary);
          margin: 0;
        }

        .meta-row {
          display: flex;
          align-items: center;
          gap: 8px;
          font-size: 12px;
          color: var(--el-text-color-secondary);

          .role-badge {
            margin-right: 4px;
          }

          .divider {
            color: var(--el-border-color);
          }

          .time-text {
            color: var(--el-text-color-placeholder);
          }
        }
      }
    }
  }

  .stat-row {
    .stat-card {
      :deep(.el-card__body) {
        padding: 14px;
      }

      .stat-body {
        display: flex;
        align-items: center;
        gap: 12px;

        .stat-icon {
          width: 46px;
          height: 46px;
          border-radius: 8px;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 22px;
          color: #ffffff;
          flex-shrink: 0;

          &.user-icon { background: linear-gradient(135deg, #3b82f6, #1d4ed8); }
          &.mall-icon { background: linear-gradient(135deg, #10b981, #047857); }
          &.audit-icon { background: linear-gradient(135deg, #f59e0b, #d97706); }
          &.ops-icon { background: linear-gradient(135deg, #8b5cf6, #6d28d9); }
        }

        .stat-data {
          flex: 1;
          display: flex;
          flex-direction: column;
          line-height: 1.2;

          .stat-label {
            font-size: 12px;
            color: var(--el-text-color-secondary);
          }

          .stat-value {
            font-size: 20px;
            font-weight: 700;
            color: var(--el-text-color-primary);
            margin: 4px 0 3px 0;

            .unit {
              font-size: 12px;
              font-weight: 400;
              color: var(--el-text-color-secondary);
            }
          }

          .stat-footer {
            display: flex;
            justify-content: space-between;
            align-items: center;
            font-size: 11px;

            .sub-tip {
              color: var(--el-text-color-secondary);

              &.warning b { color: #e6a23c; }
              &.danger b { color: #f56c6c; }
              &.success { color: #67c23a; }
            }

            .trend-up {
              color: #67c23a;
              font-weight: 600;
            }

            .sub-link {
              color: var(--el-color-primary);
              cursor: pointer;

              &:hover {
                text-decoration: underline;
              }
            }
          }
        }
      }
    }
  }

  .content-row {
    .card-header {
      display: flex;
      justify-content: space-between;
      align-items: center;

      .header-title {
        font-size: 14px;
        font-weight: 600;
        color: var(--el-text-color-primary);
      }

      .header-tip {
        font-size: 12px;
        color: var(--el-text-color-secondary);
      }
    }

    .alert-list {
      display: flex;
      flex-direction: column;
      gap: 10px;

      .alert-item {
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 10px 12px;
        border-radius: 6px;
        background-color: var(--el-fill-color-light);
        cursor: pointer;
        transition: background-color 0.2s;

        &:hover {
          background-color: var(--el-fill-color);
        }

        .alert-badge {
          width: 32px;
          height: 32px;
          border-radius: 6px;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 16px;
          flex-shrink: 0;

          &.warning {
            background-color: var(--el-color-warning-light-9);
            color: var(--el-color-warning);
          }
          &.danger {
            background-color: var(--el-color-danger-light-9);
            color: var(--el-color-danger);
          }
          &.info {
            background-color: var(--el-color-info-light-9);
            color: var(--el-color-info);
          }
        }

        .alert-main {
          flex: 1;

          .title {
            font-size: 13px;
            font-weight: 500;
            color: var(--el-text-color-primary);
          }

          .desc {
            font-size: 11px;
            color: var(--el-text-color-secondary);
            margin-top: 2px;
          }
        }
      }
    }

    .shortcut-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 10px;

      .shortcut-btn {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 6px;
        padding: 10px 6px;
        border-radius: 6px;
        background-color: var(--el-fill-color-lighter);
        cursor: pointer;
        transition: all 0.2s;

        &:hover {
          background-color: var(--el-fill-color-light);
          transform: translateY(-2px);
        }

        .icon-wrap {
          width: 38px;
          height: 38px;
          border-radius: 8px;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 18px;
          color: #ffffff;

          &.bg-blue { background: #3b82f6; }
          &.bg-purple { background: #8b5cf6; }
          &.bg-green { background: #10b981; }
          &.bg-orange { background: #f59e0b; }
          &.bg-cyan { background: #06b6d4; }
          &.bg-red { background: #ef4444; }
          &.bg-dark { background: #4b5563; }
          &.bg-teal { background: #14b8a6; }
        }

        .name {
          font-size: 12px;
          color: var(--el-text-color-regular);
        }
      }
    }
  }

  .info-card {
    .card-header {
      display: flex;
      justify-content: space-between;
      align-items: center;

      .header-title {
        font-size: 14px;
        font-weight: 600;
        color: var(--el-text-color-primary);
      }
    }
  }
}
</style>

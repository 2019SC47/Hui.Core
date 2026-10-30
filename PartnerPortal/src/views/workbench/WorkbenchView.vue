<template>
  <div class="workbench-container">
    <!-- 顶部欢迎与企业状态条 -->
    <el-card class="welcome-card" shadow="never">
      <div class="welcome-header">
        <div class="user-greeting">
          <h2>您好，{{ authStore.displayName || authStore.account || '合作伙伴' }}</h2>
          <p class="enterprise-tagline">
            当前协作主体：<strong class="company-name">{{ companyStore.currentCompany?.companyName || '未选定企业' }}</strong>
            <el-tag size="small" type="primary" class="role-badge">
              {{ currentRoleText }}
            </el-tag>
          </p>
        </div>
        <div class="quick-status">
          <div class="status-item">
            <span class="label">已获授权模块：</span>
            <span class="val">
              <el-tag
                v-for="mod in companyStore.allowedModules"
                :key="mod"
                size="small"
                effect="plain"
                type="success"
                style="margin-left: 4px;"
              >
                {{ formatModuleName(mod) }}
              </el-tag>
              <span v-if="!companyStore.allowedModules?.length" class="empty-hint">暂无开通模块</span>
            </span>
          </div>
        </div>
      </div>
    </el-card>

    <!-- 统计指标卡片 -->
    <el-row v-if="companyStore.hasSupplierAccess" :gutter="16" class="metric-row">
      <el-col :xs="24" :sm="8">
        <el-card class="metric-card warning" shadow="hover" @click="goToRfqList('Pending')">
          <div class="metric-content">
            <div class="metric-data">
              <div class="metric-number">{{ stats.pendingCount }}</div>
              <div class="metric-title">待响应询价 (Pending RFQ)</div>
            </div>
            <el-icon class="metric-icon"><Timer /></el-icon>
          </div>
          <div class="metric-footer">
            <span>需在截止时间前完成核价与报价</span>
            <el-icon><ArrowRight /></el-icon>
          </div>
        </el-card>
      </el-col>
      <el-col :xs="24" :sm="8">
        <el-card class="metric-card success" shadow="hover" @click="goToRfqList('Submitted')">
          <div class="metric-content">
            <div class="metric-data">
              <div class="metric-number">{{ stats.quotedCount }}</div>
              <div class="metric-title">已提交报价 (Quoted)</div>
            </div>
            <el-icon class="metric-icon"><CircleCheck /></el-icon>
          </div>
          <div class="metric-footer">
            <span>内部采购团队正在比价与评选</span>
            <el-icon><ArrowRight /></el-icon>
          </div>
        </el-card>
      </el-col>
      <el-col :xs="24" :sm="8">
        <el-card class="metric-card info" shadow="hover" @click="goToRfqList('All')">
          <div class="metric-content">
            <div class="metric-data">
              <div class="metric-number">{{ stats.totalCount }}</div>
              <div class="metric-title">全部历史单据 (Total Records)</div>
            </div>
            <el-icon class="metric-icon"><Document /></el-icon>
          </div>
          <div class="metric-footer">
            <span>查看完整询价与报价历史</span>
            <el-icon><ArrowRight /></el-icon>
          </div>
        </el-card>
      </el-col>
    </el-row>

    <!-- 快捷功能与协同须知 -->
    <el-row :gutter="16" class="section-row">
      <el-col :xs="24" :md="14">
        <el-card class="box-card" shadow="never">
          <template #header>
            <div class="card-title">
              <el-icon><Menu /></el-icon>
              <span>协同业务快捷通道</span>
            </div>
          </template>
          <div class="portal-grid">
            <div v-if="companyStore.hasSupplierAccess" class="portal-item" @click="goToRfqList('All')">
              <div class="portal-icon supplier-bg">
                <el-icon :size="24"><Tickets /></el-icon>
              </div>
              <div class="portal-info">
                <div class="title">询报价中心</div>
                <div class="desc">查看受控物料清单、核算含税成本与提交对外报价</div>
              </div>
            </div>

            <div
              v-if="companyStore.hasPurchaseOrderAccess"
              class="portal-item"
              @click="router.push('/supplier/purchase-orders')"
            >
              <div class="portal-icon order-bg">
                <el-icon :size="24"><Goods /></el-icon>
              </div>
              <div class="portal-info">
                <div class="title">采购订单回看</div>
                <div class="desc">查看已生效订单与行交付进度，作为发货与对账依据</div>
              </div>
            </div>

            <div class="portal-item" @click="router.push('/company/profile')">
              <div class="portal-icon profile-bg">
                <el-icon :size="24"><OfficeBuilding /></el-icon>
              </div>
              <div class="portal-info">
                <div class="title">企业档案资料</div>
                <div class="desc">维护统一社会信用代码、经营地址、联系人及资质文件</div>
              </div>
            </div>

            <div
              v-if="companyStore.isAdmin"
              class="portal-item"
              @click="router.push('/company/members')"
            >
              <div class="portal-icon member-bg">
                <el-icon :size="24"><UserFilled /></el-icon>
              </div>
              <div class="portal-info">
                <div class="title">企业成员与权限</div>
                <div class="desc">邀请业务员/财务人员加入、配置协同角色与权限回收</div>
              </div>
            </div>

            <div class="portal-item" @click="router.push('/invitations/accept')">
              <div class="portal-icon link-bg">
                <el-icon :size="24"><Connection /></el-icon>
              </div>
              <div class="portal-info">
                <div class="title">加入其他协同主体</div>
                <div class="desc">持有其他合作企业或总包方的邀请 Token 时可在此绑定</div>
              </div>
            </div>
          </div>
        </el-card>
      </el-col>

      <el-col :xs="24" :md="10">
        <el-card class="box-card notice-card" shadow="never">
          <template #header>
            <div class="card-title">
              <el-icon><Warning /></el-icon>
              <span>外部协同安全与报价规范</span>
            </div>
          </template>
          <div class="notice-list">
            <div class="notice-item">
              <div class="notice-dot"></div>
              <div class="notice-text">
                <strong>独立法人数据隔离：</strong>
                各外部企业仅能查看本企业直接受邀的询价单物料与明细，平台绝不透传内部采购预算及竞商报价。
              </div>
            </div>
            <div class="notice-item">
              <div class="notice-dot"></div>
              <div class="notice-text">
                <strong>含税核价与承诺交付：</strong>
                报价时请明确填写增值税率、计划到货交付天数（Lead Time）及品牌规格，提交后将作为商务履约依据。
              </div>
            </div>
            <div class="notice-item">
              <div class="notice-dot"></div>
              <div class="notice-text">
                <strong>截止时间约束：</strong>
                询价单在截标时间后将自动关闭提交通道。如遇特殊需求或无法履约，可选择“拒绝报价”并备注说明原因。
              </div>
            </div>
            <div class="notice-item">
              <div class="notice-dot"></div>
              <div class="notice-text">
                <strong>管理员权限保护：</strong>
                每个企业至少需保留一名 Owner 角色以维护企业主体与成员安全。
              </div>
            </div>
          </div>
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { useRouter } from 'vue-router'
import {
  Timer, CircleCheck, Document, ArrowRight,
  Menu, Tickets, Goods, OfficeBuilding, UserFilled,
  Connection, Warning
} from '@element-plus/icons-vue'
import { useAuthStore } from '@/stores/auth'
import { useCompanyStore } from '@/stores/company'
import { getRfqsApi } from '@/api/rfq'
import { isStaleCompanyError } from '@/api/http'

const router = useRouter()
const authStore = useAuthStore()
const companyStore = useCompanyStore()

const stats = ref({
  pendingCount: 0,
  quotedCount: 0,
  totalCount: 0
})

const currentRoleText = computed(() => {
  if (companyStore.isOwner) return '企业所有者 (Owner)'
  if (companyStore.isAdmin) return '企业管理员 (Admin)'
  if (companyStore.isCommercial) return '商务/销售 (Commercial)'
  return companyStore.context?.roles?.join(', ') || '协同专员'
})

const emptyStats = () => ({
  pendingCount: 0,
  quotedCount: 0,
  totalCount: 0
})

let statsSeq = 0

const loadStats = async () => {
  const companyId = companyStore.currentCompanyId
  if (!companyId || !companyStore.hasSupplierAccess) {
    stats.value = emptyStats()
    return
  }
  const seq = ++statsSeq
  try {
    const list = await getRfqsApi()
    if (seq !== statsSeq || companyStore.currentCompanyId !== companyId) return
    if (list && Array.isArray(list)) {
      stats.value.totalCount = list.length
      stats.value.pendingCount = list.filter((x) => x.responseStatus === 'Pending').length
      stats.value.quotedCount = list.filter((x) => x.hasQuotation || x.responseStatus === 'Responded').length
    }
  } catch (err) {
    if (isStaleCompanyError(err) || seq !== statsSeq) return
  }
}

watch(() => companyStore.currentCompanyId, () => {
  stats.value = emptyStats()
  void loadStats()
})

onMounted(() => {
  loadStats()
})

const formatModuleName = (mod: string) => {
  switch (mod) {
    case 'rfq':
    case 'quotation':
    case 'purchase_order':
    case 'delivery_notice':
    case 'receipt':
    case 'invoice':
      return '供应商协同'
    case 'customer_order':
    case 'customer_delivery':
      return '客户协同'
    case 'company':
      return '企业管理'
    case 'workbench':
      return '协同工作台'
    default:
      return mod
  }
}

const goToRfqList = (statusFilter: string) => {
  if (!companyStore.hasSupplierAccess) return
  router.push({
    path: '/supplier/rfqs',
    query: statusFilter !== 'All' ? { status: statusFilter } : undefined
  })
}
</script>

<style scoped>
.workbench-container {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.welcome-card {
  border-radius: 8px;
  border: 1px solid #e2e8f0;
}

.welcome-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 16px;
}

.user-greeting h2 {
  margin: 0 0 6px 0;
  font-size: 20px;
  font-weight: 600;
  color: #0f172a;
}

.enterprise-tagline {
  margin: 0;
  font-size: 14px;
  color: #64748b;
  display: flex;
  align-items: center;
  gap: 8px;
}

.company-name {
  color: #1e293b;
  font-weight: 600;
}

.metric-row {
  margin-top: 4px;
}

.metric-card {
  border-radius: 8px;
  cursor: pointer;
  transition: transform 0.2s ease, box-shadow 0.2s ease;
  border-left: 4px solid #cbd5e1;
}

.metric-card:hover {
  transform: translateY(-2px);
}

.metric-card.warning {
  border-left-color: #f59e0b;
}

.metric-card.success {
  border-left-color: #10b981;
}

.metric-card.info {
  border-left-color: #3b82f6;
}

.metric-content {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 0;
}

.metric-number {
  font-size: 28px;
  font-weight: 700;
  color: #0f172a;
  line-height: 1.2;
}

.metric-title {
  font-size: 13px;
  color: #64748b;
  margin-top: 4px;
}

.metric-icon {
  font-size: 32px;
  color: #94a3b8;
}

.metric-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 12px;
  padding-top: 10px;
  border-top: 1px solid #f1f5f9;
  font-size: 12px;
  color: #64748b;
}

.section-row {
  margin-top: 4px;
}

.card-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-weight: 600;
  font-size: 15px;
  color: #1e293b;
}

.portal-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 16px;
}

.portal-item {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 16px;
  border-radius: 8px;
  border: 1px solid #e2e8f0;
  background: #f8fafc;
  cursor: pointer;
  transition: all 0.2s ease;
}

.portal-item:hover {
  background: #ffffff;
  border-color: #3b82f6;
  box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05);
}

.portal-icon {
  width: 44px;
  height: 44px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.supplier-bg {
  background: #eff6ff;
  color: #2563eb;
}

.order-bg {
  background: #ecfeff;
  color: #0891b2;
}

.profile-bg {
  background: #f0fdf4;
  color: #16a34a;
}

.member-bg {
  background: #faf5ff;
  color: #9333ea;
}

.link-bg {
  background: #fff7ed;
  color: #ea580c;
}

.portal-info .title {
  font-size: 14px;
  font-weight: 600;
  color: #1e293b;
  margin-bottom: 4px;
}

.portal-info .desc {
  font-size: 12px;
  color: #64748b;
  line-height: 1.4;
}

.notice-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.notice-item {
  display: flex;
  gap: 10px;
  font-size: 13px;
  line-height: 1.5;
  color: #475569;
}

.notice-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #3b82f6;
  margin-top: 7px;
  flex-shrink: 0;
}
</style>

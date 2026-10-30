<template>
  <el-container class="layout-container">
    <el-header class="app-header">
      <div class="header-left">
        <div class="logo">
          <el-icon class="logo-icon"><OfficeBuilding /></el-icon>
          <span class="logo-text">PEMS 企业协作门户</span>
        </div>

        <div v-if="companyStore.companies.length > 0" class="company-selector">
          <span class="label">当前企业：</span>
          <el-select
            :model-value="companyStore.currentCompanyId"
            class="company-select"
            placeholder="请选择企业"
            @change="handleCompanyChange"
          >
            <el-option
              v-for="c in companyStore.companies"
              :key="c.companyId"
              :label="c.companyName"
              :value="c.companyId"
            >
              <div class="company-option">
                <span>{{ c.companyName }}</span>
                <el-tag
                  size="small"
                  :type="c.status === 'active' ? 'success' : 'warning'"
                  style="margin-left: 8px"
                >
                  {{ c.status === 'active' ? '正常' : c.status }}
                </el-tag>
              </div>
            </el-option>
          </el-select>

          <el-tag v-if="companyStore.isOwner" type="danger" size="small" effect="plain" class="role-badge">
            企业负责人 (Owner)
          </el-tag>
          <el-tag v-else-if="companyStore.isAdmin" type="warning" size="small" effect="plain" class="role-badge">
            管理员
          </el-tag>
        </div>
      </div>

      <div class="header-right">
        <el-button link type="primary" @click="$router.push('/invitations/accept')">
          <el-icon><Ticket /></el-icon>
          <span>加入新企业</span>
        </el-button>

        <div class="user-info">
          <el-icon class="user-avatar"><User /></el-icon>
          <span class="user-name">{{ authStore.displayName || authStore.account || '协作用户' }}</span>
        </div>

        <el-button link type="danger" @click="handleLogout">
          <el-icon><SwitchButton /></el-icon>
          <span>退出</span>
        </el-button>
      </div>
    </el-header>

    <el-container class="main-container">
      <el-aside width="220px" class="app-aside">
        <el-menu
          :default-active="$route.path"
          class="side-menu"
          router
          :collapse="false"
        >
          <el-menu-item index="/workbench">
            <el-icon><Odometer /></el-icon>
            <span>协同工作台</span>
          </el-menu-item>

          <el-sub-menu index="procurement" v-if="companyStore.hasSupplierAccess">
            <template #title>
              <el-icon><Document /></el-icon>
              <span>采购与询价</span>
            </template>
            <el-menu-item index="/supplier/rfqs">
              <el-icon><Tickets /></el-icon>
              <span>询价与报价</span>
            </el-menu-item>
            <el-menu-item index="/supplier/purchase-orders" v-if="companyStore.hasPurchaseOrderAccess">
              <el-icon><Goods /></el-icon>
              <span>采购订单</span>
            </el-menu-item>
          </el-sub-menu>

          <el-sub-menu index="company">
            <template #title>
              <el-icon><OfficeBuilding /></el-icon>
              <span>企业管理</span>
            </template>
            <el-menu-item index="/company/profile">
              <el-icon><DocumentCopy /></el-icon>
              <span>主体资料</span>
            </el-menu-item>
            <el-menu-item index="/company/members" v-if="companyStore.isAdmin">
              <el-icon><UserFilled /></el-icon>
              <span>成员权限</span>
            </el-menu-item>
          </el-sub-menu>
        </el-menu>
      </el-aside>

      <el-main class="app-main">
        <div v-if="!companyStore.currentCompanyId && !companyStore.loading" class="no-company-card">
          <el-result
            icon="warning"
            title="未加入任何协作企业"
            sub-title="您当前登录的账号暂未绑定任何外部协作企业。请使用采购方分发的邀请口令加入企业。"
          >
            <template #extra>
              <el-button type="primary" @click="$router.push('/invitations/accept')">
                输入邀请口令加入
              </el-button>
            </template>
          </el-result>
        </div>
        <router-view v-else-if="companyStore.currentCompanyId" />
      </el-main>
    </el-container>
  </el-container>
</template>

<script setup lang="ts">
import { onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { useCompanyStore } from '@/stores/company'
import { ElMessageBox, ElMessage } from 'element-plus'
import {
  OfficeBuilding,
  User,
  SwitchButton,
  Ticket,
  Odometer,
  Document,
  Tickets,
  Goods,
  DocumentCopy,
  UserFilled
} from '@element-plus/icons-vue'

const router = useRouter()
const authStore = useAuthStore()
const companyStore = useCompanyStore()

onMounted(async () => {
  if (authStore.token && !companyStore.loaded) {
    await companyStore.loadMyCompanies()
  }
})

async function handleCompanyChange(companyId: string) {
  await companyStore.selectCompany(companyId)
  ElMessage.success('已切换企业上下文')
  // 刷新当前页面以清空旧企业数据
  router.replace({ path: '/workbench' })
}

function handleLogout() {
  ElMessageBox.confirm('确定退出协作门户吗？', '提示', {
    confirmButtonText: '确定退出',
    cancelButtonText: '取消',
    type: 'warning'
  }).then(() => {
    authStore.logout()
    companyStore.clear()
    router.push('/login')
  })
}
</script>

<style scoped>
.layout-container {
  height: 100vh;
  display: flex;
  flex-direction: column;
}

.app-header {
  height: 60px;
  background-color: #ffffff;
  border-bottom: 1px solid #e2e8f0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 24px;
  box-shadow: 0 1px 2px 0 rgba(0, 0, 0, 0.03);
}

.header-left {
  display: flex;
  align-items: center;
  gap: 20px;
}

.logo {
  display: flex;
  align-items: center;
  gap: 8px;
  font-weight: 600;
  font-size: 17px;
  color: #1e293b;
}

.logo-icon {
  font-size: 22px;
  color: #2563eb;
}

.company-selector {
  display: flex;
  align-items: center;
  gap: 8px;
}

.company-selector .label {
  font-size: 13px;
  color: #64748b;
}

.company-select {
  width: 240px;
}

.company-option {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.role-badge {
  margin-left: 4px;
}

.header-right {
  display: flex;
  align-items: center;
  gap: 16px;
}

.user-info {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  color: #334155;
  background: #f1f5f9;
  padding: 4px 10px;
  border-radius: 16px;
}

.main-container {
  flex: 1;
  overflow: hidden;
}

.app-aside {
  background-color: #ffffff;
  border-right: 1px solid #e2e8f0;
}

.side-menu {
  border-right: none;
  height: 100%;
}

.app-main {
  background-color: #f8fafc;
  padding: 20px;
  overflow-y: auto;
}

.no-company-card {
  background: #ffffff;
  border-radius: 8px;
  padding: 40px;
  margin-top: 40px;
}
</style>

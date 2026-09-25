<template>
  <div class="dashboard-container">
    <!-- 欢迎栏 -->
    <el-card shadow="never" class="welcome-card">
      <div class="welcome-box">
        <el-avatar :size="60" :src="userStore.userInfo?.avatar" />
        <div class="welcome-info">
          <h3>早安，{{ userStore.userInfo?.nickName || userStore.userInfo?.userName }}！祝你今天工作愉快。</h3>
          <p class="role-desc">
            当前身份：
            <el-tag
              v-for="role in userStore.roles"
              :key="role"
              size="small"
              class="mr-1"
            >
              {{ role }}
            </el-tag>
            <span class="divider">|</span>
            当前环境：
            <el-tag :type="isMock ? 'warning' : 'success'" size="small">
              {{ isMock ? '本地 Mock 联调模式' : 'Core API 真实代理' }}
            </el-tag>
          </p>
        </div>
      </div>
    </el-card>

    <!-- 快捷统计卡片 -->
    <el-row :gutter="16" class="mt-4">
      <el-col :span="6">
        <el-card shadow="hover" class="stat-card">
          <div class="stat-icon bg-blue">
            <el-icon :size="24"><User /></el-icon>
          </div>
          <div class="stat-content">
            <div class="stat-label">用户总数</div>
            <div class="stat-value">1,280</div>
          </div>
        </el-card>
      </el-col>
      <el-col :span="6">
        <el-card shadow="hover" class="stat-card">
          <div class="stat-icon bg-green">
            <el-icon :size="24"><Lock /></el-icon>
          </div>
          <div class="stat-content">
            <div class="stat-label">系统角色</div>
            <div class="stat-value">12</div>
          </div>
        </el-card>
      </el-col>
      <el-col :span="6">
        <el-card shadow="hover" class="stat-card">
          <div class="stat-icon bg-purple">
            <el-icon :size="24"><Menu /></el-icon>
          </div>
          <div class="stat-content">
            <div class="stat-label">导航菜单</div>
            <div class="stat-value">36</div>
          </div>
        </el-card>
      </el-col>
      <el-col :span="6">
        <el-card shadow="hover" class="stat-card">
          <div class="stat-icon bg-orange">
            <el-icon :size="24"><Timer /></el-icon>
          </div>
          <div class="stat-content">
            <div class="stat-label">定时任务</div>
            <div class="stat-value">8</div>
          </div>
        </el-card>
      </el-col>
    </el-row>

    <!-- 技术栈与系统信息 -->
    <el-row :gutter="16" class="mt-4">
      <el-col :span="14">
        <el-card shadow="never" header="项目核心技术栈">
          <el-descriptions :column="2" border>
            <el-descriptions-item label="前端核心">Vue 3.5 + TypeScript</el-descriptions-item>
            <el-descriptions-item label="构建工具">Vite 6</el-descriptions-item>
            <el-descriptions-item label="UI 组件库">Element Plus 2.9</el-descriptions-item>
            <el-descriptions-item label="状态管理">Pinia 2.3</el-descriptions-item>
            <el-descriptions-item label="路由管理">Vue Router 4.5</el-descriptions-item>
            <el-descriptions-item label="网络请求">Axios 1.7 (对接 Core /api/v1)</el-descriptions-item>
            <el-descriptions-item label="后端核心">.NET 10 + ABP Framework 10.6</el-descriptions-item>
            <el-descriptions-item label="ORM / DB">SqlSugar + PostgreSQL</el-descriptions-item>
          </el-descriptions>
        </el-card>
      </el-col>

      <el-col :span="10">
        <el-card shadow="never" header="权限指令验证演示">
          <p class="text-sm text-gray">
            下方按钮使用 <code>v-permission</code> 控制渲染：
          </p>
          <div class="permission-demo-box">
            <el-button v-permission="'system:user:add'" type="primary">
              具有 [system:user:add] 权限可见
            </el-button>
            <el-button v-permission="'system:user:delete'" type="danger">
              具有 [system:user:delete] 权限可见
            </el-button>
            <el-button v-permission="'super:secret:action'" type="warning">
              仅限定权限 (普通用户不可见)
            </el-button>
          </div>
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<script setup lang="ts">
import { User, Lock, Menu, Timer } from '@element-plus/icons-vue'
import { useUserStore } from '@/stores/user'

const userStore = useUserStore()
const isMock = import.meta.env.VITE_USE_MOCK === 'true'
</script>

<style scoped lang="scss">
.dashboard-container {
  .mt-4 {
    margin-top: 16px;
  }
  .mr-1 {
    margin-right: 6px;
  }

  .welcome-card {
    border-radius: 8px;
    border: 1px solid #e5e7eb;

    .welcome-box {
      display: flex;
      align-items: center;
      gap: 20px;

      .welcome-info {
        h3 {
          margin: 0 0 8px;
          font-size: 18px;
          color: #111827;
        }

        .role-desc {
          margin: 0;
          font-size: 13px;
          color: #6b7280;

          .divider {
            margin: 0 8px;
            color: #d1d5db;
          }
        }
      }
    }
  }

  .stat-card {
    border-radius: 8px;
    border: 1px solid #e5e7eb;

    :deep(.el-card__body) {
      display: flex;
      align-items: center;
      padding: 18px;
      gap: 16px;
    }

    .stat-icon {
      width: 52px;
      height: 52px;
      border-radius: 12px;
      display: flex;
      align-items: center;
      justify-content: center;
      color: #ffffff;

      &.bg-blue {
        background: linear-gradient(135deg, #3b82f6, #2563eb);
      }
      &.bg-green {
        background: linear-gradient(135deg, #10b981, #059669);
      }
      &.bg-purple {
        background: linear-gradient(135deg, #8b5cf6, #7c3aed);
      }
      &.bg-orange {
        background: linear-gradient(135deg, #f59e0b, #d97706);
      }
    }

    .stat-content {
      .stat-label {
        font-size: 13px;
        color: #6b7280;
      }
      .stat-value {
        font-size: 22px;
        font-weight: 700;
        color: #111827;
        margin-top: 4px;
      }
    }
  }

  .permission-demo-box {
    margin-top: 14px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
}
</style>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import ScaleBox from './ScaleBox.vue'
import { useSessionStore } from '@/stores/session'
import { dashboardConnectionState } from '@/realtime/dashboardHub'
import { formatDataAsOf } from '@/composables/snapshotPolicy'

const props = defineProps<{ title: string; subtitle?: string; dataAsOf?: string; timezone?: string; stale?: boolean; error?: string; demo?: boolean }>()

const session = useSessionStore()
const route = useRoute()
const router = useRouter()
const orgMenuOpen = ref(false)
const clock = ref(new Date())
const clockTimer = window.setInterval(() => { clock.value = new Date() }, 1000)
onBeforeUnmount(() => window.clearInterval(clockTimer))

// 8 小时常驻每秒都会重算，格式化器只建一次，避免稳定产生新对象
const clockFormatter = new Intl.DateTimeFormat('zh-CN', {
  hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false
})
const dateFormatter = new Intl.DateTimeFormat('zh-CN', {
  year: 'numeric', month: '2-digit', day: '2-digit', weekday: 'short'
})
const clockText = computed(() => clockFormatter.format(clock.value))
const dateText = computed(() => dateFormatter.format(clock.value))
const dataAsOfText = computed(() => formatDataAsOf(props.dataAsOf, props.timezone))
// 头部状态必须反映真实失败态：首次失败时不能继续显示「数据正常」
const dataStatusText = computed(() =>
  props.error ? (props.stale ? '刷新中断 · 展示缓存' : '数据读取失败') : props.stale ? '数据陈旧' : '数据正常'
)
const realtimeText = computed(() => ({
  connected: '通知通道已连接',
  connecting: '通知通道连接中',
  reconnecting: '通知通道重连中',
  disconnected: '轮询模式'
}[dashboardConnectionState.value]))

async function switchOrganization(orgId: string) {
  orgMenuOpen.value = false
  await session.changeOrganization(orgId)
  router.go(0)
}

function logout() {
  session.logout()
  router.replace('/login')
}
</script>

<template>
  <ScaleBox>
    <main class="screen-shell">
      <header class="screen-header">
        <div class="screen-brand">
          <div class="screen-brand__mark">A</div>
          <div>
            <strong>ASTER</strong>
            <span>OPERATIONS VISUAL CENTER</span>
          </div>
        </div>
        <nav class="screen-nav">
          <button
            v-for="item in session.availableScreens"
            :key="item.path"
            :class="{ active: route.path === item.path }"
            @click="router.push(item.path)"
          >{{ item.shortName }}</button>
        </nav>
        <div class="screen-header__right">
          <div class="status-cluster">
            <span class="status-dot"></span>
            <span>{{ dataStatusText }} · {{ realtimeText }}</span>
            <span v-if="demo" class="demo-tag">DEMO</span>
          </div>
          <div class="org-switch">
            <button @click="orgMenuOpen = !orgMenuOpen">{{ session.currentOrg?.orgName || '当前组织' }}</button>
            <div v-if="orgMenuOpen" class="org-menu">
              <button v-for="org in session.organizations" :key="org.orgId" :disabled="org.orgId === session.me?.orgId" @click="switchOrganization(org.orgId)">
                {{ org.orgName }}<span v-if="org.orgId === session.me?.orgId">当前</span>
              </button>
              <button class="org-menu__logout" @click="logout">退出登录</button>
            </div>
          </div>
          <div class="clock"><strong>{{ clockText }}</strong><span>{{ dateText }}</span></div>
        </div>
      </header>

      <section class="screen-title-row">
        <div><h1>{{ title }}</h1><p>{{ subtitle }}</p></div>
        <div v-if="dataAsOfText" class="data-as-of">
          数据截至 {{ dataAsOfText }}<template v-if="timezone">（{{ timezone }}）</template>
        </div>
      </section>

      <slot />
    </main>
  </ScaleBox>
</template>

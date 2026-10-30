import { HubConnectionBuilder, HubConnectionState, LogLevel, type HubConnection } from '@microsoft/signalr'
import { ref } from 'vue'
import { getAccessToken } from '@/api/http'

export type DashboardScreen = 'executive' | 'supply-chain' | 'production'
export type DashboardConnectionState = 'disconnected' | 'connecting' | 'connected' | 'reconnecting'

export interface DashboardChangedMessage {
  screen: DashboardScreen
  topic: string
  occurredAt: string
}

export const dashboardConnectionState = ref<DashboardConnectionState>('disconnected')

let connection: HubConnection | null = null
let starting: Promise<void> | null = null
let retryTimer = 0
const listeners = new Set<{ screen: DashboardScreen; listener: () => void }>()

function scheduleStartRetry() {
  window.clearTimeout(retryTimer)
  if (listeners.size === 0 || !connection) return
  retryTimer = window.setTimeout(() => { void startDashboardHub() }, 15000)
}

function getConnection() {
  if (connection) return connection

  connection = new HubConnectionBuilder()
    .withUrl('/hubs/dashboard', { accessTokenFactory: () => getAccessToken() || '' })
    .withAutomaticReconnect([0, 2000, 5000, 10000, 30000])
    .configureLogging(LogLevel.Warning)
    .build()

  connection.on('DashboardChanged', (message: DashboardChangedMessage) => {
    listeners.forEach(subscription => {
      if (subscription.screen === message.screen) subscription.listener()
    })
  })
  connection.onreconnecting(() => { dashboardConnectionState.value = 'reconnecting' })
  connection.onreconnected(() => {
    dashboardConnectionState.value = 'connected'
    listeners.forEach(subscription => subscription.listener())
  })
  connection.onclose(() => {
    dashboardConnectionState.value = 'disconnected'
    scheduleStartRetry()
  })
  return connection
}

export async function startDashboardHub() {
  const hub = getConnection()
  if (hub.state === HubConnectionState.Connected || hub.state === HubConnectionState.Connecting) return
  // 自动重连进行中再调 start 会抛错并把状态误置为 disconnected，等 onreconnected 即可
  if (hub.state === HubConnectionState.Reconnecting) return
  if (starting) return starting

  window.clearTimeout(retryTimer)
  dashboardConnectionState.value = 'connecting'
  const startPromise = hub.start()
    .then(() => {
      if (connection === hub) dashboardConnectionState.value = 'connected'
    })
    .catch(() => {
      if (connection !== hub) return
      dashboardConnectionState.value = 'disconnected'
      scheduleStartRetry()
    })
    .finally(() => {
      if (starting === startPromise) starting = null
    })
  starting = startPromise
  return startPromise
}

export function subscribeDashboard(screen: DashboardScreen, listener: () => void) {
  const subscription = { screen, listener }
  listeners.add(subscription)
  void startDashboardHub()
  return () => listeners.delete(subscription)
}

export async function stopDashboardHub() {
  listeners.clear()
  window.clearTimeout(retryTimer)
  if (!connection) return
  const hub = connection
  connection = null
  dashboardConnectionState.value = 'disconnected'
  if (hub.state !== HubConnectionState.Disconnected) await hub.stop()
  if (starting) await starting.catch(() => undefined)
  starting = null
}

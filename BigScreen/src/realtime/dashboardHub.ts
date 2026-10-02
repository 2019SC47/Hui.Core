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
const listeners = new Set<(message: DashboardChangedMessage) => void>()

function getConnection() {
  if (connection) return connection

  connection = new HubConnectionBuilder()
    .withUrl('/hubs/dashboard', { accessTokenFactory: () => getAccessToken() || '' })
    .withAutomaticReconnect([0, 2000, 5000, 10000, 30000])
    .configureLogging(LogLevel.Warning)
    .build()

  connection.on('DashboardChanged', (message: DashboardChangedMessage) => {
    listeners.forEach(listener => listener(message))
  })
  connection.onreconnecting(() => { dashboardConnectionState.value = 'reconnecting' })
  connection.onreconnected(() => { dashboardConnectionState.value = 'connected' })
  connection.onclose(() => { dashboardConnectionState.value = 'disconnected' })
  return connection
}

export async function startDashboardHub() {
  const hub = getConnection()
  if (hub.state === HubConnectionState.Connected || hub.state === HubConnectionState.Connecting) return
  if (starting) return starting

  dashboardConnectionState.value = 'connecting'
  starting = hub.start()
    .then(() => { dashboardConnectionState.value = 'connected' })
    .catch(() => { dashboardConnectionState.value = 'disconnected' })
    .finally(() => { starting = null })
  return starting
}

export function subscribeDashboard(screen: DashboardScreen, listener: () => void) {
  const handler = (message: DashboardChangedMessage) => {
    if (message.screen === screen) listener()
  }
  listeners.add(handler)
  void startDashboardHub()
  return () => listeners.delete(handler)
}

export async function stopDashboardHub() {
  listeners.clear()
  starting = null
  if (!connection) return
  const hub = connection
  connection = null
  dashboardConnectionState.value = 'disconnected'
  if (hub.state !== HubConnectionState.Disconnected) await hub.stop()
}

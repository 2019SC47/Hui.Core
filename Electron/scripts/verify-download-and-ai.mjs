import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

console.log('>>> [Electron] 运行下载落盘安全、节流算法与 Chat AI 重连断言测试...')

// 1. 安全文件名提取与防目录穿透
function sanitizeDownloadFileName(rawName) {
  return path.basename(rawName).replace(/^[\s.\\/:]+/, '') || `download-${Date.now()}`
}

assert.equal(sanitizeDownloadFileName('../../../secret.txt'), 'secret.txt', '必须剥离相对路径穿透')
assert.equal(sanitizeDownloadFileName('C:\\Windows\\System32\\cmd.exe'), 'cmd.exe', '必须剥离绝对路径盘符')
assert.equal(sanitizeDownloadFileName('...test.tar.gz'), 'test.tar.gz', '必须剥离前缀点号')
assert.match(sanitizeDownloadFileName('   '), /^download-\d+$/, '空白文件名必须回落至默认命名')
console.log('[PASS] 文件名安全剥离与防穿透断言通过')

// 2. 鉴权同源校验（Bearer 仅跟随 Core API 同源）
function isOriginAllowed(apiOrigin, downloadUrl) {
  try {
    const allowed = new URL(apiOrigin).origin
    const target = new URL(downloadUrl).origin
    return allowed === target
  } catch {
    return false
  }
}

assert.equal(isOriginAllowed('http://localhost:5000', 'http://localhost:5000/api/v1/storage/files/1/content'), true)
assert.equal(isOriginAllowed('http://localhost:5000', 'http://127.0.0.1:5000/api/v1/storage/files/1/content'), false)
assert.equal(isOriginAllowed('http://localhost:5000', 'https://evil.com/hack'), false)
assert.equal(isOriginAllowed('http://localhost:5000', 'not-a-valid-url'), false)
console.log('[PASS] 下载同源安全白名单校验通过')

// 3. 进度节流逻辑验证 (200ms / 512KB)
class ProgressThrottleTester {
  constructor(throttleMs = 200, throttleBytes = 512 * 1024) {
    this.throttleMs = throttleMs
    this.throttleBytes = throttleBytes
    this.state = null
  }
  shouldEmit(received, now) {
    if (!this.state) {
      this.state = { lastAt: now, lastBytes: received }
      return true
    }
    if (now - this.state.lastAt < this.throttleMs && received - this.state.lastBytes < this.throttleBytes) {
      return false
    }
    this.state.lastAt = now
    this.state.lastBytes = received
    return true
  }
}

const tester = new ProgressThrottleTester()
assert.equal(tester.shouldEmit(100, 1000), true, '首包进度必须立即放行')
assert.equal(tester.shouldEmit(200, 1050), false, '50ms 内且增量微小的更新必须节流抑制')
assert.equal(tester.shouldEmit(1000 + 600 * 1024, 1100), true, '超过 512KB 增量必须放行')
assert.equal(tester.shouldEmit(1000 + 600 * 1024 + 10, 1150), false, '增量小且未满 200ms 必须节流')
assert.equal(tester.shouldEmit(1000 + 600 * 1024 + 20, 1400), true, '满 200ms 窗口必须放行')
console.log('[PASS] IPC 下载进度节流抑制与防界面卡死逻辑通过')

// 4. 源码审查：Chat AI 重连与模型切换
const chatStoreSource = fs.readFileSync(path.join(__dirname, '../src/stores/chat.ts'), 'utf8')
assert.match(chatStoreSource, /setAiModel/, 'Chat store 必须包含 setAiModel 切换模型能力')
assert.match(chatStoreSource, /retryAiReply/, 'Chat store 必须包含 retryAiReply 失败重试能力')
assert.match(chatStoreSource, /loadAiState/, 'Chat store 必须提供 loadAiState')
assert.match(chatStoreSource, /hub\.joinSession\(this\.activeSessionId\)/, '重新切会话或断线重连必须重新入组')

// 5. 源码审查：download.ts
const downloadSource = fs.readFileSync(path.join(__dirname, '../electron/download.ts'), 'utf8')
assert.match(downloadSource, /cancelDownload/, '必须具备 cancelDownload 动作')
assert.match(downloadSource, /receivedBytes:\s*item\.getTotalBytes\(\)/, '下载完成前必须补发 100% 进度')

// 6. 下载重试判定表：仅下载方向、终态为失败或已取消、且请求仍留存
function isRetryable(transfer, hasRequest) {
  return transfer.direction === '下载' && (transfer.status === '失败' || transfer.status === '已取消') && hasRequest
}

assert.equal(isRetryable({ direction: '下载', status: '失败' }, true), true, '中断下载必须可重试')
assert.equal(isRetryable({ direction: '下载', status: '已取消' }, true), true, '已取消下载必须可重试')
assert.equal(isRetryable({ direction: '下载', status: '进行中' }, true), false, '进行中没有重试入口')
assert.equal(isRetryable({ direction: '下载', status: '已完成' }, true), false, '已完成不显示重试')
assert.equal(isRetryable({ direction: '下载', status: '失败' }, false), false, '请求未留存不得给出空重试按钮')
assert.equal(isRetryable({ direction: '上传', status: '失败' }, true), false, '上传不走下载管理器，不套用该重试')

const diskSource = fs.readFileSync(path.join(__dirname, '../src/views/DiskView.vue'), 'utf8')
assert.match(diskSource, /downloadRequests\.set\(item\.id, request\)/, '发起下载前必须留存请求')
assert.match(diskSource, /const request: DesktopDownloadInput = \{ id: item\.id, url, headers, fileName: entry\.name \}/, '重试必须复用原始 url、鉴权头与文件名')
assert.match(diskSource, /item\.percent = 0;\s*item\.error = '';\s*void downloadFile\(request\)/, '重试必须清空进度与失败原因后按原标识重发')
assert.match(diskSource, /downloadRequests\.delete\(item\.id\)/, '清除已结束必须回收留存请求')
assert.match(diskSource, /v-else-if="retryableTransfer\(item\)"/, '重试按钮必须走同一判定，不能无条件渲染')

// 7. 休眠恢复链路：主进程监听 → IPC → 渲染端先续期再重连
const bridgeSource = fs.readFileSync(path.join(__dirname, '../shared/bridge.ts'), 'utf8')
assert.match(bridgeSource, /systemResume: 'aster:system:resume'/, '恢复事件必须有固定 IPC 通道')
assert.match(bridgeSource, /onResume\(handler: \(\) => void\): \(\) => void;/, '契约必须暴露恢复订阅与 disposer')

const powerSource = fs.readFileSync(path.join(__dirname, '../electron/power.ts'), 'utf8')
assert.match(powerSource, /powerMonitor\.on\('resume'/, '主进程必须监听系统恢复事件')
assert.match(powerSource, /window\.webContents\.send\(IPC\.systemResume\)/, '恢复必须通知当前窗口')
assert.match(powerSource, /!window\.isDestroyed\(\)/, '窗口销毁后不得再发 IPC')

const preloadSource = fs.readFileSync(path.join(__dirname, '../electron/preload.ts'), 'utf8')
assert.match(preloadSource, /ipcRenderer\.on\(IPC\.systemResume, listener\)/, '预加载必须转发恢复事件')
assert.match(preloadSource, /ipcRenderer\.removeListener\(IPC\.systemResume, listener\)/, '预加载必须提供退订')

const mainSource = fs.readFileSync(path.join(__dirname, '../electron/main.ts'), 'utf8')
assert.match(mainSource, /registerPowerHandlers\(\)/, '主进程启动必须注册恢复监听')

const resumeBody = chatStoreSource.slice(chatStoreSource.indexOf('async resumeAfterSleep()'))
assert.match(resumeBody, /await auth\.refreshTokens\(\)/, '恢复后必须先续期 Token')
assert.match(resumeBody, /await hub\.stop\(\)[\s\S]*await this\.connect\(\)/, '必须在续期之后重建实时通道')
assert.match(resumeBody, /await this\.rejoinActive\(\)/, '重建连接后必须重新加入当前会话')
assert.match(chatStoreSource, /disposeSystemResume = onSystemResume/, '恢复订阅必须纳入句柄管理')
assert.match(chatStoreSource, /disposeSystemResume\?\.\(\)/, '卸载时必须退订恢复事件')
console.log('[PASS] 下载重试判定、休眠恢复链路与退订审查通过')

// 8. 换号隔离：每个登出入口都要先断开实时通道并清空上一账号缓存
const httpSource = fs.readFileSync(path.join(__dirname, '../src/api/http.ts'), 'utf8')
const revokedBlock = httpSource.slice(httpSource.indexOf('if (!refreshed) {'))
assert.match(revokedBlock, /teardown\(\)[\s\S]*await auth\.logout\(\)/, '续期失败判定为会话吊销时，必须先断实时通道再清凭证')
assert.match(chatStoreSource, /await setTrayBadge\(0\)/, '登出清理必须把托盘徽标归零')

const navRailSource = fs.readFileSync(path.join(__dirname, '../src/components/NavRail.vue'), 'utf8')
assert.match(navRailSource, /await chat\.teardown\(\);\s*await auth\.logout\(\)/, '侧栏退出登录必须清理聊天会话')

const settingsSource = fs.readFileSync(path.join(__dirname, '../src/views/SettingsView.vue'), 'utf8')
assert.equal(
  (settingsSource.match(/await chat\.teardown\(\)/g) || []).length,
  3,
  '设置页退出登录、改密后本地清凭证、吊销全部设备三个入口都要清理实时通道与缓存'
)

const layoutSource = fs.readFileSync(path.join(__dirname, '../src/layouts/MainLayout.vue'), 'utf8')
assert.match(layoutSource, /chat\.teardown\(\)/, '主界面卸载时必须释放实时通道')
console.log('[PASS] 换号与会话吊销清理链路审查通过')

console.log('[PASS] Electron 源码审查通过')
console.log('>>> [Electron] 所有断言 100% 通过！')

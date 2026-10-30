import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

function read(relPath) {
  return fs.readFileSync(path.join(root, relPath), 'utf8')
}

const detail = read('src/views/supplier/RfqDetailView.vue')
const list = read('src/views/supplier/RfqListView.vue')
const rfqApi = read('src/api/rfq.ts')

// 1. 写锁：草稿、提交、放弃任一在途时不允许再进入写操作
assert.match(detail, /const busy = computed\(\(\) => submitting\.value \|\| savingDraft\.value \|\| rejecting\.value\)/)
// 三个写入口（草稿 / 提交 / 放弃）与打开放弃弹窗都必须先过写锁
assert.equal((detail.match(/if \(busy\.value\) return/g) ?? []).length, 4)
assert.equal((detail.match(/:disabled="busy"/g) ?? []).length, 3)
assert.match(detail, /const busy = computed/)
assert.match(detail, /submitting\.value = true/)

// 2. 票号守卫：详情与列表都只接受最新一次请求的响应
assert.match(detail, /let detailSeq = 0/)
assert.match(detail, /seq !== detailSeq/)
assert.match(detail, /watch\(inquiryId/)
assert.match(list, /let loadSeq = 0/)
assert.match(list, /seq !== loadSeq/)

// 3. 确认框取消与请求失败分离：取消确认不弹错误
assert.match(detail, /if \(action === 'cancel' \|\| action === 'close'\) return/)

// 4. 写后静默刷新：三处写操作成功后都不整页转 loading
assert.equal((detail.match(/loadDetail\(\{ silent: true \}\)/g) ?? []).length, 3)
assert.match(detail, /if \(!silent\) \{/)
assert.match(detail, /if \(!silent && !isStaleCompanyError\(err\)/)

// 5. 失败提示只由请求层统一弹一次，页面不再重复提示
assert.doesNotMatch(detail, /reportRequestError/)
assert.doesNotMatch(list, /ElMessage\.error/)

// 6. 写操作仍只走 Partner 接口，不接入管理员 API 或 PO/ASN
assert.doesNotMatch(rfqApi, /\/admin\/|purchase-orders|goods-receipts|\/asn/)

console.log('[PASS] PartnerPortal RFQ 写操作锁、票号守卫、取消确认分离与静默刷新')

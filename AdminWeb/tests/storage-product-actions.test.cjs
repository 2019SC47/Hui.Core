const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')

const read = relative => fs.readFileSync(path.join(__dirname, '..', relative), 'utf8')

let tests = 0

// 存储文件池 / 业务关联：查询、翻页、筛选切换用票号丢弃迟到响应
const storageFile = read('src/views/storage/file/index.vue')

assert.match(storageFile, /let fileLoadTicket = 0/, '文件池缺少加载票号')
assert.match(
  storageFile,
  /const ticket = \+\+fileLoadTicket[\s\S]{0,400}?if \(ticket !== fileLoadTicket\) return/,
  '文件池未在回写前校验票号'
)
assert.match(
  storageFile,
  /catch \{[\s\S]{0,80}?if \(ticket === fileLoadTicket\)/,
  '文件池失败态未按票号判定'
)
assert.match(
  storageFile,
  /finally \{[\s\S]{0,80}?if \(ticket === fileLoadTicket\) fileLoading\.value = false/,
  '文件池 loading 未按票号复位'
)
assert.match(storageFile, /let relationLoadTicket = 0/, '业务关联缺少加载票号')
assert.match(
  storageFile,
  /const ticket = \+\+relationLoadTicket[\s\S]{0,400}?if \(ticket !== relationLoadTicket\) return/,
  '业务关联未在回写前校验票号'
)
assert.match(
  storageFile,
  /@change="handleRelationPageChange"[\s\S]{0,120}?@refresh="loadRelations"/,
  '业务关联分页误用文件池处理器'
)
assert.match(storageFile, /function handleRelationPageChange/, '缺少业务关联翻页处理器')
tests++

// 删除：确认取消独立返回，请求失败不冒泡为未处理拒绝
assert.match(
  storageFile,
  /async function handleDeleteFile[\s\S]{0,500}?catch \{\s*return\s*\}/,
  '文件删除未将确认取消与请求失败分离'
)
assert.match(
  storageFile,
  /actingId\.value = row\.id[\s\S]{0,500}?catch \{[\s\S]{0,120}?\} finally \{/,
  '文件删除缺少请求段异常兜底'
)
assert.match(
  storageFile,
  /async function handleDeleteRelation[\s\S]{0,500}?catch \{\s*return\s*\}/,
  '解除关联未将确认取消与请求失败分离'
)
assert.match(
  storageFile,
  /:loading="actingId === row\.id"\s*:disabled="!!actingId"/,
  '解除关联按钮缺少在途禁用'
)
tests++

// 云盘：列表、分享、用户检索均需票号
const cloudDisk = read('src/views/storage/cloud-disk/index.vue')

assert.match(cloudDisk, /let fileLoadTicket = 0/, '云盘文件列表缺少加载票号')
assert.match(
  cloudDisk,
  /const ticket = \+\+fileLoadTicket[\s\S]{0,900}?if \(ticket !== fileLoadTicket\) return/,
  '云盘文件列表未在回写前校验票号'
)
assert.match(
  cloudDisk,
  /finally \{[\s\S]{0,80}?if \(ticket === fileLoadTicket\) filesLoading\.value = false/,
  '云盘文件列表 loading 未按票号复位'
)
assert.match(cloudDisk, /let shareLoadTicket = 0/, '分享台账缺少加载票号')
assert.match(
  cloudDisk,
  /const ticket = \+\+shareLoadTicket[\s\S]{0,800}?if \(ticket !== shareLoadTicket\) return/,
  '分享台账未在回写前校验票号'
)
assert.match(cloudDisk, /let userSearchTicket = 0/, '用户远程检索缺少票号')
assert.match(
  cloudDisk,
  /const ticket = \+\+userSearchTicket[\s\S]{0,400}?if \(ticket !== userSearchTicket\) return/,
  '用户远程检索未在回写前校验票号'
)
tests++

// 云盘写操作：删除/撤销/下载/清除配额都要单飞
assert.match(cloudDisk, /const downloadingId = ref<string \| null>\(null\)/, '下载缺少单飞状态')
assert.match(
  cloudDisk,
  /async function handleDownload[\s\S]{0,120}?if \(downloadingId\.value\) return/,
  '下载缺少在途守卫'
)
assert.match(cloudDisk, /const revokingId = ref<string \| null>\(null\)/, '撤销分享缺少单飞状态')
assert.match(
  cloudDisk,
  /async function handleRevokeShare[\s\S]{0,160}?if \(revokingId\.value\) return/,
  '撤销分享缺少在途守卫'
)
assert.match(cloudDisk, /:loading="revokingId === row\.id"/, '撤销按钮缺少行级加载反馈')
assert.match(
  cloudDisk,
  /async function handleDeleteFile[\s\S]{0,700}?catch \{\s*return\s*\}/,
  '云盘删除未将确认取消与请求失败分离'
)
assert.match(
  cloudDisk,
  /quotaClearing\.value = true[\s\S]{0,400}?\} finally \{[\s\S]{0,80}?quotaClearing\.value = false/,
  '清除覆盖配额缺少在途锁复位'
)
tests++

// 配额失败不得落成“选择用户”空态
assert.match(cloudDisk, /const quotaError = ref\(false\)/, '配额查询缺少失败状态')
assert.match(
  cloudDisk,
  /<ErrorState v-if="quotaError" @retry="loadQuota" \/>/,
  '配额查询失败缺少重试态'
)
assert.match(
  cloudDisk,
  /catch \{[\s\S]{0,80}?if \(ticket === quotaLoadTicket\) \{[\s\S]{0,120}?quotaError\.value = true/,
  '配额查询失败未进入错误态'
)
assert.match(
  cloudDisk,
  /function handleQuotaUserChange\(\)[\s\S]{0,200}?quotaLoadTicket\+\+[\s\S]{0,120}?quota\.value = null/,
  '切换配额用户后仍可能展示上一用户数据'
)
tests++

// 商品列表：票号、上下架在途锁
const mallProduct = read('src/views/mall/product/index.vue')

assert.match(mallProduct, /let loadTicket = 0/, '商品列表缺少加载票号')
assert.match(
  mallProduct,
  /const ticket = \+\+loadTicket[\s\S]{0,400}?if \(ticket !== loadTicket\) return/,
  '商品列表未在回写前校验票号'
)
assert.match(
  mallProduct,
  /finally \{[\s\S]{0,80}?if \(ticket === loadTicket\) loading\.value = false/,
  '商品列表 loading 未按票号复位'
)
assert.match(mallProduct, /const statusUpdatingId = ref<string \| null>\(null\)/, '上下架缺少单飞状态')
assert.match(
  mallProduct,
  /async function handleToggleStatus[\s\S]{0,160}?if \(statusUpdatingId\.value\) return/,
  '上下架缺少在途守卫'
)
assert.match(mallProduct, /:loading="statusUpdatingId === row\.id"/, '上下架开关缺少行级加载反馈')
assert.match(mallProduct, /:disabled="!!statusUpdatingId"/, '上下架开关缺少在途禁用')
tests++

// 商品保存 / 删除：在途锁与确认分离
assert.match(
  mallProduct,
  /async function submitProduct\(\) \{[\s\S]{0,60}?if \(productSubmitting\.value\) return/,
  '商品保存缺少在途守卫'
)
assert.match(
  mallProduct,
  /async function handleDeleteProduct[\s\S]{0,500}?catch \{\s*return\s*\}/,
  '商品删除未将确认取消与请求失败分离'
)
assert.match(
  mallProduct,
  /deletingId\.value = row\.id[\s\S]{0,500}?catch \{[\s\S]{0,120}?\} finally \{/,
  '商品删除缺少请求段异常兜底'
)
assert.match(mallProduct, /:disabled="!!deletingId"/, '商品删除按钮缺少在途禁用')
tests++

// SKU 抽屉：详情票号 + 失败重试态，保存/删除在途锁
assert.match(mallProduct, /let skuTicket = 0/, 'SKU 抽屉缺少详情票号')
assert.match(
  mallProduct,
  /const ticket = \+\+skuTicket[\s\S]{0,400}?if \(ticket !== skuTicket\) return/,
  'SKU 详情未在回写前校验票号'
)
assert.match(mallProduct, /const skuError = ref\(false\)/, 'SKU 抽屉缺少失败状态')
assert.match(
  mallProduct,
  /<ErrorState v-if="skuError" @retry="reloadSkuList" \/>/,
  'SKU 加载失败缺少重试态'
)
assert.match(
  mallProduct,
  /async function submitSku\(\) \{[\s\S]{0,60}?if \(skuSubmitting\.value\) return/,
  'SKU 保存缺少在途守卫'
)
assert.match(
  mallProduct,
  /skuSubmitting\.value = true[\s\S]{0,900}?catch \{[\s\S]{0,120}?\} finally \{[\s\S]{0,80}?skuSubmitting\.value = false/,
  'SKU 保存失败未兜底或未复位提交态'
)
assert.match(
  mallProduct,
  /async function handleDeleteSku[\s\S]{0,500}?catch \{\s*return\s*\}/,
  'SKU 删除未将确认取消与请求失败分离'
)
assert.doesNotMatch(mallProduct, /prop: 'id', label: '商品ID'/, '商品导出仍直出内部 GUID')
tests++

// 商品分类 / IP 专区：票号、保存在途锁、删除确认分离
const mallCategory = read('src/views/mall/category/index.vue')

assert.match(mallCategory, /let categoryLoadTicket = 0/, '分类列表缺少加载票号')
assert.match(
  mallCategory,
  /const ticket = \+\+categoryLoadTicket[\s\S]{0,400}?if \(ticket !== categoryLoadTicket\) return/,
  '分类列表未在回写前校验票号'
)
assert.match(mallCategory, /let ipLoadTicket = 0/, 'IP 专区列表缺少加载票号')
assert.match(
  mallCategory,
  /const ticket = \+\+ipLoadTicket[\s\S]{0,400}?if \(ticket !== ipLoadTicket\) return/,
  'IP 专区列表未在回写前校验票号'
)
assert.match(
  mallCategory,
  /async function submitCategory\(\) \{[\s\S]{0,60}?if \(categorySubmitting\.value\) return/,
  '分类保存缺少在途守卫'
)
assert.match(
  mallCategory,
  /async function submitIp\(\) \{[\s\S]{0,60}?if \(ipSubmitting\.value\) return/,
  'IP 专区保存缺少在途守卫'
)
assert.match(
  mallCategory,
  /async function handleDeleteCategory[\s\S]{0,500}?catch \{\s*return\s*\}/,
  '分类删除未将确认取消与请求失败分离'
)
assert.match(
  mallCategory,
  /async function handleDeleteIp[\s\S]{0,500}?catch \{\s*return\s*\}/,
  'IP 专区删除未将确认取消与请求失败分离'
)
assert.match(
  mallCategory,
  /deletingId\.value = row\.id[\s\S]{0,500}?catch \{[\s\S]{0,120}?\} finally \{/,
  '分类/专区删除缺少请求段异常兜底'
)
tests++

console.log(`PASS: ${tests} storage / product page race, action-lock and state scenarios (static assertions).`)

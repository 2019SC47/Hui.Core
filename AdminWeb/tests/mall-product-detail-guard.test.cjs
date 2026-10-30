const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')

const read = relative => fs.readFileSync(path.join(__dirname, '..', relative), 'utf8')

const product = read('src/views/mall/product/index.vue')
const mallApi = read('src/api/mall.ts')

// 后端 SaveProductAsync 对 detailContent 做整单覆盖，列表 DTO 不含正文
assert.match(mallApi, /export interface MallProductDetail extends MallProductItem \{[\s\S]{0,120}?detailContent\?: string \| null/, '商品详情契约缺 detailContent')
assert.match(
  mallApi,
  /export function getMallProductDetailApi\(id: string\): Promise<MallProductDetail>/,
  '缺少商品详情接口'
)

// 编辑弹窗：正文必须回填，且取回前禁止保存
assert.match(product, /async function loadProductDetail\(productId: string\)/, '缺少商品详情加载方法')
assert.match(product, /productForm\.detailContent = detail\.detailContent \|\| ''/, '编辑未回填商品正文')
assert.match(product, /let productDetailTicket = 0/, '商品详情缺少票号')
assert.match(
  product,
  /const ticket = \+\+productDetailTicket[\s\S]{0,300}?if \(ticket !== productDetailTicket\) return/,
  '商品详情未在回写前校验票号'
)
assert.match(product, /if \(ticket === productDetailTicket\) productDetailError\.value = true/, '详情失败未置错误态')

const editOpen = product.slice(product.indexOf('function handleOpenProductEdit'), product.indexOf('async function submitProduct'))
assert.match(editOpen, /loadProductDetail\(row\.id\)/, '打开编辑弹窗未拉取商品详情')
assert.match(editOpen, /productDetailError\.value = false/, '新增商品未重置详情错误态')

assert.match(
  product,
  /:disabled="productDetailLoading \|\| productDetailError"/,
  '详情未就绪时保存按钮仍可提交'
)
assert.match(product, /@click="reloadProductDetail"/, '详情失败缺少重试入口')

// 上下架同样走整单保存，必须回带正文
const toggle = product.slice(product.indexOf('async function handleToggleStatus'), product.indexOf('// 编辑/新增商品'))
const detailCall = toggle.indexOf('getMallProductDetailApi(row.id)')
const saveCall = toggle.indexOf('saveMallProductApi(')
assert.ok(detailCall >= 0, '上下架未拉取商品详情')
assert.ok(saveCall > detailCall, '上下架在取回正文前就提交了保存')
assert.match(toggle, /detailContent: detail\.detailContent \?\? null/, '上下架保存未回带详情正文')

// 保存动作本身仍按输入提交，不改后端契约
assert.match(product, /detailContent: productForm\.detailContent\?\.trim\(\) \|\| null/, '商品保存正文处理被改动')

console.log('mall-product-detail-guard: all assertions passed')

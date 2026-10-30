<template>
  <div class="mall-product-container">
    <div class="page-header">
      <div class="header-info">
        <h2 class="page-title">商城商品管理</h2>
        <p class="page-desc">现货/预售、SKU 库存、会员特惠价</p>
      </div>
      <div class="header-actions">
        <el-button :icon="Download" @click="handleExport">导出商品</el-button>
        <el-button type="primary" :icon="Plus" @click="handleOpenProductEdit()">新增商品</el-button>
        <GridColumnSetting grid-key="mall-product" v-model:columns="tableColumns" />
      </div>
    </div>

    <el-card shadow="never" class="search-card">
      <el-form :inline="true" :model="queryForm" class="search-form">
        <el-form-item label="商品名称">
          <el-input
            v-model="queryForm.keyword"
            placeholder="搜索商品名称或副标题"
            clearable
            style="width: 200px;"
            @keyup.enter="handleSearch"
          />
        </el-form-item>
        <el-form-item label="商品分类">
          <el-select v-model="queryForm.categoryId" placeholder="全部分类" clearable style="width: 140px;">
            <el-option v-for="cat in categoryOptions" :key="cat.id" :label="cat.name" :value="cat.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="IP 专区">
          <el-select v-model="queryForm.ipId" placeholder="全部专区" clearable style="width: 150px;">
            <el-option v-for="ip in ipOptions" :key="ip.id" :label="ip.name" :value="ip.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="上架状态">
          <el-select v-model="queryForm.status" placeholder="全部状态" clearable style="width: 110px;">
            <el-option label="已上架" :value="1" />
            <el-option label="已下架" :value="0" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" :icon="Search" @click="handleSearch">查询</el-button>
          <el-button :icon="Refresh" @click="handleReset">重置</el-button>
        </el-form-item>
      </el-form>
    </el-card>

    <el-card shadow="never" class="table-card">
      <el-table v-loading="loading" :data="productList" border stripe style="width: 100%;">
        <el-table-column v-if="isColVisible('cover')" label="商品封面" width="80" align="center">
          <template #default="{ row }">
            <el-image
              v-if="(row as any).cover"
              :src="(row as any).cover"
              fit="cover"
              style="width: 48px; height: 48px; border-radius: var(--pems-radius-sm);"
            />
            <span v-else class="text-muted">无图</span>
          </template>
        </el-table-column>

        <el-table-column v-if="isColVisible('name')" label="商品名称 / 卖点" min-width="220">
          <template #default="{ row }">
            <div class="prod-title-cell">
              <span class="prod-name">{{ (row as any).name }}</span>
              <span v-if="(row as any).subtitle" class="prod-sub">{{ (row as any).subtitle }}</span>
            </div>
          </template>
        </el-table-column>

        <el-table-column v-if="isColVisible('category')" label="分类 / IP" width="160">
          <template #default="{ row }">
            <div class="cat-ip-cell">
              <el-tag size="small" effect="plain">{{ (row as any).categoryName || '未分类' }}</el-tag>
              <span v-if="(row as any).ipName" class="ip-tag">{{ (row as any).ipName }}</span>
            </div>
          </template>
        </el-table-column>

        <el-table-column v-if="isColVisible('saleType')" label="销售模式" width="90" align="center">
          <template #default="{ row }">
            <el-tag size="small" :type="(row as any).saleType === 2 ? 'warning' : 'info'" effect="light">
              {{ (row as any).saleType === 2 ? '预售' : '现货' }}
            </el-tag>
          </template>
        </el-table-column>

        <el-table-column v-if="isColVisible('price')" label="价格体系" width="150">
          <template #default="{ row }">
            <div class="price-cell">
              <div class="main-price">￥{{ ((row as any).minPrice ?? 0).toFixed(2) }}</div>
              <div class="member-price">会员: ￥{{ ((row as any).minMemberPrice ?? 0).toFixed(2) }}</div>
            </div>
          </template>
        </el-table-column>

        <el-table-column v-if="isColVisible('soldCount')" prop="soldCount" label="已售销量" width="90" align="center" sortable />

        <el-table-column v-if="isColVisible('tag')" label="营销属性" width="130" align="center">
          <template #default="{ row }">
            <div class="tag-group">
              <el-tag v-if="(row as any).isRecommend" size="small" type="danger" effect="dark">推荐</el-tag>
              <el-tag v-if="(row as any).isNew" size="small" type="success" effect="plain">新品</el-tag>
            </div>
          </template>
        </el-table-column>

        <el-table-column v-if="isColVisible('status')" label="上架状态" width="100" align="center">
          <template #default="{ row }">
            <el-switch
              :model-value="(row as any).status === 1"
              :loading="statusUpdatingId === row.id"
              :disabled="!!statusUpdatingId"
              @change="(val: string | number | boolean) => handleToggleStatus(row as any, val === 1 || val === true)"
            />
          </template>
        </el-table-column>

        <el-table-column label="操作" width="200" align="center" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" size="small" :disabled="!!statusUpdatingId" @click="handleOpenSkuDrawer(row as any)">规格/SKU</el-button>
            <el-button link type="primary" size="small" @click="handleOpenProductEdit(row as any)">编辑</el-button>
            <el-button
              link
              type="danger"
              size="small"
              :loading="deletingId === row.id"
              :disabled="!!deletingId"
              @click="handleDeleteProduct(row as any)"
            >
              删除
            </el-button>
          </template>
        </el-table-column>
        <template #empty>
          <ErrorState v-if="loadError" @retry="fetchData" />
          <EmptyState v-else description="暂无商品数据" />
        </template>
      </el-table>

      <PaginationBar
        :page-index="pagination.pageIndex"
        :page-size="pagination.pageSize"
        :total="totalCount"
        @change="handlePageChange"
        @refresh="fetchData"
      />
    </el-card>

    <!-- 商品基础信息编辑对话框 -->
    <el-dialog v-model="productDialogVisible" :title="productForm.id ? '编辑商品' : '新增商品'" width="640px">
      <el-form label-width="90px">
        <el-form-item label="商品名称" required>
          <el-input v-model="productForm.name" placeholder="请输入商品完整名称" />
        </el-form-item>
        <el-form-item label="卖点副标">
          <el-input v-model="productForm.subtitle" placeholder="简要卖点提炼与特色描述" />
        </el-form-item>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="所属分类" required>
              <el-select v-model="productForm.categoryId" placeholder="请选择" style="width: 100%;">
                <el-option v-for="cat in categoryOptions" :key="cat.id" :label="cat.name" :value="cat.id" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="IP 专区">
              <el-select v-model="productForm.ipId" placeholder="可选关联 IP" clearable style="width: 100%;">
                <el-option v-for="ip in ipOptions" :key="ip.id" :label="ip.name" :value="ip.id" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
        <el-form-item label="商品封面">
          <el-input v-model="productForm.cover" placeholder="图片 URL 地址" />
        </el-form-item>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="销售类型">
              <el-radio-group v-model="productForm.saleType">
                <el-radio :label="1">现货发售</el-radio>
                <el-radio :label="2">预定发售</el-radio>
              </el-radio-group>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="排序权重">
              <el-input-number v-model="productForm.sort" :min="0" :max="9999" style="width: 100%;" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="营销标签">
              <el-checkbox v-model="productForm.isRecommend">首页推荐</el-checkbox>
              <el-checkbox v-model="productForm.isNew">新品首发</el-checkbox>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="上架状态">
              <el-switch v-model="productFormStatusBool" active-text="立即上架" inactive-text="暂存草稿" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-form-item label="图文详情">
          <div v-if="productDetailLoading" class="detail-loading">
            <el-icon class="is-loading"><Loading /></el-icon>
            <span>正在加载商品详情…</span>
          </div>
          <div v-else-if="productDetailError" class="detail-error">
            <span>商品详情加载失败，已暂停保存以免覆盖正文</span>
            <el-button link type="primary" size="small" @click="reloadProductDetail">重试</el-button>
          </div>
          <el-input v-else v-model="productForm.detailContent" type="textarea" :rows="4" placeholder="支持简易富文本或 HTML 描述" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="productDialogVisible = false">取消</el-button>
        <el-button
          type="primary"
          :loading="productSubmitting"
          :disabled="productDetailLoading || productDetailError"
          @click="submitProduct"
        >
          保存商品
        </el-button>
      </template>
    </el-dialog>

    <!-- SKU 规格抽屉 -->
    <el-drawer v-model="skuDrawerVisible" :title="`商品规格SKU - ${currentProduct?.name}`" size="760px">
      <div class="sku-drawer-content">
        <div class="sku-actions">
          <span class="sku-tip">维护该商品下的销售规格、定价、原价与可售库存</span>
          <el-button type="primary" size="small" :icon="Plus" @click="handleOpenSkuEdit()">添加 SKU 规格</el-button>
        </div>

        <el-table v-loading="skuLoading" :data="skuList" border stripe style="width: 100%; margin-top: 12px;">
          <el-table-column prop="skuName" label="规格型号" min-width="160" />
          <el-table-column prop="price" label="销售价 (元)" width="100" align="right">
            <template #default="{ row }">
              <span class="price-text">￥{{ row.price }}</span>
            </template>
          </el-table-column>
          <el-table-column prop="originalPrice" label="原价/划线价" width="105" align="right">
            <template #default="{ row }">
              <span class="strike-text">{{ row.originalPrice ? `￥${row.originalPrice}` : '-' }}</span>
            </template>
          </el-table-column>
          <el-table-column prop="availableStock" label="可售库存" width="90" align="center" />
          <el-table-column prop="soldCount" label="已售" width="70" align="center" />
          <el-table-column label="启用" width="70" align="center">
            <template #default="{ row }">
              <el-tag size="small" :type="row.enabled !== false ? 'success' : 'info'">
                {{ row.enabled !== false ? '是' : '否' }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="120" align="center" fixed="right">
            <template #default="{ row }">
              <el-button link type="primary" size="small" @click="handleOpenSkuEdit(row as any)">编辑</el-button>
              <el-button
                link
                type="danger"
                size="small"
                :loading="deletingId === row.id"
                :disabled="!!deletingId"
                @click="handleDeleteSku(row as any)"
              >
                删除
              </el-button>
            </template>
          </el-table-column>
          <template #empty>
            <ErrorState v-if="skuError" @retry="reloadSkuList" />
            <EmptyState v-else description="该商品暂无 SKU 规格" />
          </template>
        </el-table>
      </div>
    </el-drawer>

    <!-- 单个 SKU 编辑弹窗 -->
    <el-dialog v-model="skuDialogVisible" :title="skuForm.id ? '编辑 SKU 规格' : '新增 SKU 规格'" width="480px">
      <el-form label-width="95px">
        <el-form-item label="规格名称" required>
          <el-input v-model="skuForm.skuName" placeholder="如：黑色 256G / 豪华典藏版" />
        </el-form-item>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="销售售价" required>
              <el-input-number v-model="skuForm.price" :min="0" :precision="2" style="width: 100%;" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="划线原价">
              <el-input-number v-model="skuForm.originalPrice" :min="0" :precision="2" style="width: 100%;" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="初始库存" required>
              <el-input-number v-model="skuForm.stock" :min="0" :max="999999" style="width: 100%;" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="排序权重">
              <el-input-number v-model="skuForm.sort" :min="0" :max="9999" style="width: 100%;" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-form-item label="预售定金">
          <el-input-number v-model="skuForm.depositAmount" :min="0" :precision="2" placeholder="可选预售定金" style="width: 100%;" />
        </el-form-item>
        <el-form-item label="是否启用">
          <el-switch v-model="skuForm.enabled" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="skuDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="skuSubmitting" @click="submitSku">保存规格</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { useRoute } from 'vue-router'
import { ref, reactive, computed, onMounted } from 'vue'
import { Search, Refresh, Plus, Download, Loading } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { exportToCsv } from '@/utils/export'
import type { GridColumnItem } from '@/components/common/GridColumnSetting.vue'
import PaginationBar from '@/components/common/PaginationBar.vue'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'
import {
  getMallProductsApi,
  getMallProductDetailApi,
  saveMallProductApi,
  deleteMallProductApi,
  getMallCategoriesApi,
  getMallIpsApi,
  saveMallSkuApi,
  deleteMallSkuApi,
  type MallProductItem,
  type MallProductQueryParams,
  type MallCategoryItem,
  type MallIpItem,
  type MallSkuItem
} from '@/api/mall'

const loading = ref(false)
const loadError = ref(false)
const productList = ref<MallProductItem[]>([])
const totalCount = ref(0)

const categoryOptions = ref<MallCategoryItem[]>([])
const ipOptions = ref<MallIpItem[]>([])

// 表格动态列设置
const tableColumns = ref<GridColumnItem[]>([
  { prop: 'cover', label: '商品封面', visible: true },
  { prop: 'name', label: '商品名称', visible: true },
  { prop: 'category', label: '分类/IP', visible: true },
  { prop: 'saleType', label: '销售模式', visible: true },
  { prop: 'price', label: '价格体系', visible: true },
  { prop: 'soldCount', label: '已售销量', visible: true },
  { prop: 'tag', label: '营销属性', visible: true },
  { prop: 'status', label: '上架状态', visible: true }
])

function isColVisible(prop: string): boolean {
  const item = tableColumns.value.find(c => c.prop === prop)
  return item ? item.visible !== false : true
}

function handleExport() {
  if (!productList.value.length) {
    ElMessage.warning('暂无数据可导出')
    return
  }
  exportToCsv(
    productList.value,
    [
      { prop: 'name', label: '商品名称' },
      { prop: 'subtitle', label: '副标题卖点' },
      { prop: 'categoryName', label: '所属分类' },
      { prop: 'ipName', label: '所属IP' },
      {
        prop: 'saleType',
        label: '销售模式',
        formatter: val => (val === 2 ? '预售发售' : '现货发售')
      },
      { prop: 'minPrice', label: '最低售价(元)' },
      { prop: 'minMemberPrice', label: '会员特惠价(元)' },
      { prop: 'soldCount', label: '已售销量' },
      {
        prop: 'status',
        label: '上架状态',
        formatter: val => (val === 1 ? '已上架' : '已下架')
      }
    ],
    '商品列表'
  )
  ElMessage.success('商品数据导出成功')
}

const route = useRoute()
const queryForm = reactive<MallProductQueryParams>({
  keyword: '',
  categoryId: undefined,
  ipId: undefined,
  status: route.query.status ? Number(route.query.status) : undefined
})

const pagination = reactive({
  pageIndex: 1,
  pageSize: 20
})

// 商品表单
const productDialogVisible = ref(false)
const productSubmitting = ref(false)
const productForm = reactive({
  id: undefined as string | undefined,
  categoryId: '',
  ipId: null as string | null,
  name: '',
  subtitle: '',
  cover: '',
  detailContent: '',
  saleType: 1,
  status: 1,
  isRecommend: false,
  isNew: false,
  sort: 1
})

const productFormStatusBool = computed({
  get: () => productForm.status === 1,
  set: (val: boolean) => {
    productForm.status = val ? 1 : 0
  }
})

/** 编辑商品时正文只存在于详情接口，未取回前不能保存，否则会把 detailContent 覆盖成 null */
const productDetailLoading = ref(false)
const productDetailError = ref(false)
let productDetailTicket = 0

async function loadProductDetail(productId: string) {
  const ticket = ++productDetailTicket
  productDetailLoading.value = true
  productDetailError.value = false
  try {
    const detail = await getMallProductDetailApi(productId)
    if (ticket !== productDetailTicket) return
    productForm.detailContent = detail.detailContent || ''
  } catch {
    if (ticket === productDetailTicket) productDetailError.value = true
  } finally {
    if (ticket === productDetailTicket) productDetailLoading.value = false
  }
}

function reloadProductDetail() {
  if (productForm.id) loadProductDetail(productForm.id)
}

// SKU 抽屉
const skuDrawerVisible = ref(false)
const currentProduct = ref<MallProductItem | null>(null)
const skuList = ref<MallSkuItem[]>([])
const skuLoading = ref(false)
const skuError = ref(false)

// SKU 表单
const skuDialogVisible = ref(false)
const skuSubmitting = ref(false)
const deletingId = ref<string | null>(null)
const statusUpdatingId = ref<string | null>(null)
const skuForm = reactive({
  id: undefined as string | undefined,
  productId: '',
  skuName: '',
  price: 0,
  originalPrice: 0 as number | null,
  stock: 100,
  depositAmount: null as number | null,
  enabled: true,
  sort: 1
})

async function fetchOptions() {
  try {
    const [cats, ips] = await Promise.all([getMallCategoriesApi(), getMallIpsApi()])
    categoryOptions.value = cats
    ipOptions.value = ips
  } catch {
    // ignore
  }
}

/** 查询或翻页比请求快时，先发出的响应可能后到，用票号丢弃旧页 */
let loadTicket = 0

async function fetchData() {
  const ticket = ++loadTicket
  loading.value = true
  loadError.value = false
  try {
    const res = await getMallProductsApi({
      ...queryForm,
      pageIndex: pagination.pageIndex,
      pageSize: pagination.pageSize
    })
    if (ticket !== loadTicket) return
    productList.value = res.items
    totalCount.value = res.totalCount
  } catch {
    if (ticket === loadTicket) loadError.value = true
  } finally {
    if (ticket === loadTicket) loading.value = false
  }
}

function handleSearch() {
  pagination.pageIndex = 1
  fetchData()
}

function handlePageChange(page: { pageIndex: number; pageSize: number }) {
  pagination.pageIndex = page.pageIndex
  pagination.pageSize = page.pageSize
  fetchData()
}

function handleReset() {
  queryForm.keyword = ''
  queryForm.categoryId = undefined
  queryForm.ipId = undefined
  queryForm.status = undefined
  pagination.pageIndex = 1
  fetchData()
}

// 快速上下架
async function handleToggleStatus(row: MallProductItem, enabled: boolean) {
  if (statusUpdatingId.value) return
  statusUpdatingId.value = row.id
  try {
    // 上下架同样走商品整单保存，不回带详情正文会把它清空
    const detail = await getMallProductDetailApi(row.id)
    await saveMallProductApi({
      id: row.id,
      categoryId: row.categoryId,
      ipId: row.ipId,
      name: row.name,
      subtitle: row.subtitle,
      cover: row.cover,
      detailContent: detail.detailContent ?? null,
      saleType: row.saleType,
      status: enabled ? 1 : 0,
      isRecommend: row.isRecommend,
      isNew: row.isNew,
      sort: row.sort || 1
    })
    row.status = enabled ? 1 : 0
    ElMessage.success(enabled ? '商品已成功上架' : '商品已下架')
  } catch {
    // 失败时开关按 model-value 回弹旧值，提示由请求层统一处理
  } finally {
    statusUpdatingId.value = null
  }
}

// 编辑/新增商品
function handleOpenProductEdit(row?: MallProductItem) {
  if (row) {
    productForm.id = row.id
    productForm.categoryId = row.categoryId
    productForm.ipId = row.ipId || null
    productForm.name = row.name
    productForm.subtitle = row.subtitle || ''
    productForm.cover = row.cover || ''
    productForm.detailContent = ''
    productForm.saleType = row.saleType
    productForm.status = row.status ?? 1
    productForm.isRecommend = row.isRecommend
    productForm.isNew = row.isNew
    productForm.sort = row.sort || 1
    productDialogVisible.value = true
    loadProductDetail(row.id)
    return
  }
  productDetailTicket++
  productDetailLoading.value = false
  productDetailError.value = false
  productForm.id = undefined
  productForm.categoryId = categoryOptions.value[0]?.id || ''
  productForm.ipId = null
  productForm.name = ''
  productForm.subtitle = ''
  productForm.cover = ''
  productForm.detailContent = ''
  productForm.saleType = 1
  productForm.status = 1
  productForm.isRecommend = false
  productForm.isNew = true
  productForm.sort = (productList.value.length + 1)
  productDialogVisible.value = true
}

async function submitProduct() {
  if (productSubmitting.value) return
  if (!productForm.name.trim()) {
    ElMessage.warning('请输入商品名称')
    return
  }
  if (!productForm.categoryId) {
    ElMessage.warning('请选择所属分类')
    return
  }
  productSubmitting.value = true
  try {
    await saveMallProductApi({
      id: productForm.id,
      categoryId: productForm.categoryId,
      ipId: productForm.ipId,
      name: productForm.name.trim(),
      subtitle: productForm.subtitle?.trim() || null,
      cover: productForm.cover?.trim() || null,
      detailContent: productForm.detailContent?.trim() || null,
      saleType: productForm.saleType,
      status: productForm.status,
      isRecommend: productForm.isRecommend,
      isNew: productForm.isNew,
      sort: productForm.sort
    })
    ElMessage.success('商品保存成功！')
    productDialogVisible.value = false
    fetchData()
  } catch {
    // 失败保留弹窗内容，提示由请求层统一处理
  } finally {
    productSubmitting.value = false
  }
}

async function handleDeleteProduct(row: MallProductItem) {
  if (deletingId.value) return
  try {
    await ElMessageBox.confirm(`确定删除商品【${row.name}】及其所有 SKU 吗？`, '删除确认', {
      type: 'warning',
      confirmButtonText: '确定删除',
      cancelButtonText: '取消'
    })
  } catch {
    return
  }
  deletingId.value = row.id
  try {
    await deleteMallProductApi(row.id)
    ElMessage.success('商品已删除')
    fetchData()
  } catch {
    // 错误提示由请求层统一处理
  } finally {
    deletingId.value = null
  }
}

/** 连续切换商品时，先发出的详情可能后到，用票号丢弃旧响应 */
let skuTicket = 0

async function loadSkuList(productId: string) {
  const ticket = ++skuTicket
  skuLoading.value = true
  skuError.value = false
  try {
    const detail = await getMallProductDetailApi(productId)
    if (ticket !== skuTicket) return
    skuList.value = detail.skus || []
  } catch {
    if (ticket === skuTicket) {
      skuError.value = true
      skuList.value = []
    }
  } finally {
    if (ticket === skuTicket) skuLoading.value = false
  }
}

// 打开 SKU 抽屉
async function handleOpenSkuDrawer(row: MallProductItem) {
  currentProduct.value = row
  skuList.value = []
  skuDrawerVisible.value = true
  await loadSkuList(row.id)
}

function reloadSkuList() {
  if (currentProduct.value) loadSkuList(currentProduct.value.id)
}

function handleOpenSkuEdit(row?: MallSkuItem) {
  if (!currentProduct.value) return
  if (row) {
    skuForm.id = row.id
    skuForm.productId = currentProduct.value.id
    skuForm.skuName = row.skuName
    skuForm.price = row.price
    skuForm.originalPrice = row.originalPrice || null
    skuForm.stock = row.stock || row.availableStock || 0
    skuForm.depositAmount = row.depositAmount || null
    skuForm.enabled = row.enabled !== false
    skuForm.sort = row.sort || 1
  } else {
    skuForm.id = undefined
    skuForm.productId = currentProduct.value.id
    skuForm.skuName = ''
    skuForm.price = 99
    skuForm.originalPrice = null
    skuForm.stock = 50
    skuForm.depositAmount = null
    skuForm.enabled = true
    skuForm.sort = (skuList.value.length + 1)
  }
  skuDialogVisible.value = true
}

async function submitSku() {
  if (skuSubmitting.value) return
  if (!skuForm.skuName.trim()) {
    ElMessage.warning('请输入规格名称')
    return
  }
  skuSubmitting.value = true
  let saved = false
  try {
    await saveMallSkuApi({
      id: skuForm.id,
      productId: skuForm.productId,
      skuName: skuForm.skuName.trim(),
      price: skuForm.price,
      originalPrice: skuForm.originalPrice,
      stock: skuForm.stock,
      depositAmount: skuForm.depositAmount,
      enabled: skuForm.enabled,
      sort: skuForm.sort
    })
    saved = true
    ElMessage.success('SKU 规格保存成功！')
    skuDialogVisible.value = false
  } catch {
    // 失败保留弹窗内容，提示由请求层统一处理
  } finally {
    skuSubmitting.value = false
  }
  if (!saved) return
  if (currentProduct.value) {
    await loadSkuList(currentProduct.value.id)
    fetchData() // 刷新商品最低售价
  }
}

async function handleDeleteSku(row: MallSkuItem) {
  if (deletingId.value) return
  try {
    await ElMessageBox.confirm(`确定删除规格【${row.skuName}】吗？`, '删除确认', {
      type: 'warning',
      confirmButtonText: '确定删除',
      cancelButtonText: '取消'
    })
  } catch {
    return
  }
  deletingId.value = row.id
  try {
    await deleteMallSkuApi(row.id)
    ElMessage.success('规格已删除')
    if (currentProduct.value) {
      await loadSkuList(currentProduct.value.id)
      fetchData()
    }
  } catch {
    // 错误提示由请求层统一处理
  } finally {
    deletingId.value = null
  }
}

onMounted(() => {
  fetchOptions()
  fetchData()
})
</script>

<style scoped lang="scss">
.mall-product-container {
  display: flex;
  flex-direction: column;
  gap: 16px;

  .search-card {
    :deep(.el-card__body) {
      padding-bottom: 2px;
    }
  }

  .table-card {
    .prod-title-cell {
      display: flex;
      flex-direction: column;
      gap: 3px;

      .prod-name {
        font-size: 13px;
        font-weight: 500;
        color: var(--el-text-color-primary);
        line-height: 1.4;
      }

      .prod-sub {
        font-size: 11px;
        color: var(--el-text-color-secondary);
      }
    }

    .cat-ip-cell {
      display: flex;
      flex-direction: column;
      gap: 4px;
      align-items: flex-start;

      .ip-tag {
        font-size: 11px;
        color: var(--el-color-primary);
      }
    }

    .price-cell {
      display: flex;
      flex-direction: column;
      font-size: 12px;

      .main-price {
        font-weight: 600;
        color: var(--el-color-danger);
      }

      .member-price {
        font-size: 11px;
        color: var(--el-color-warning);
      }
    }

    .tag-group {
      display: flex;
      gap: 4px;
      justify-content: center;
    }

    .pagination-container {
      margin-top: 16px;
      display: flex;
      justify-content: flex-end;
    }
  }

  .sku-drawer-content {
    .sku-actions {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding-bottom: 8px;

      .sku-tip {
        font-size: 12px;
        color: var(--el-text-color-secondary);
      }
    }

    .price-text {
      font-weight: 600;
      color: var(--el-color-danger);
    }

    .strike-text {
      font-size: 11px;
      color: var(--el-text-color-placeholder);
      text-decoration: line-through;
    }
  }

  .detail-loading,
  .detail-error {
    display: flex;
    align-items: center;
    gap: 6px;
    width: 100%;
    font-size: 12px;
  }

  .detail-loading {
    color: var(--el-text-color-secondary);
  }

  .detail-error {
    color: var(--el-color-danger);
  }

  .text-muted {
    font-size: 11px;
    color: var(--el-text-color-placeholder);
  }
}
</style>

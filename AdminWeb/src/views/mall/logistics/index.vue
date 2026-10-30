<template>
  <div class="mall-logistics-container">
    <div class="page-header">
      <div class="header-info">
        <h2 class="page-title">物流与地区主数据</h2>
        <p class="page-desc">发货可选承运商、收货地址用到的国家与行政区划</p>
      </div>
    </div>

    <el-tabs v-model="activeTab" class="logistics-tabs" type="border-card">
      <!-- Tab 1: 物流承运商 -->
      <el-tab-pane label="物流承运商" name="company">
        <div class="tab-pane-content">
          <div class="table-header">
            <div class="left-actions">
              <span class="table-title">承运商列表</span>
              <el-tag size="small" type="primary" effect="plain">发货弹窗按这里的启用项给出承运商</el-tag>
            </div>
            <div class="right-actions">
              <el-button type="primary" :icon="Plus" @click="handleOpenCompanyEdit()">新增承运商</el-button>
              <el-button :icon="Refresh" @click="fetchCompanies">刷新</el-button>
            </div>
          </div>

          <div style="display:flex;justify-content:flex-end;margin-bottom:8px">
            <GridColumnSetting grid-key="mall-logistics-company" :columns="columns" @change="columns = $event" />
          </div>
          <el-table v-loading="companyLoading" :data="companyList" border stripe row-key="id" style="width: 100%;">
            <el-table-column v-if="isColVisible('name')" prop="name" label="承运商名称" min-width="160" />
            <el-table-column v-if="isColVisible('code')" prop="code" label="承运商编码" width="130" />
            <el-table-column v-if="isColVisible('website')" prop="website" label="官网" min-width="200">
              <template #default="{ row }">
                <LongTextTooltip :text="(row as MallDeliveryCompanyItem).website || ''" />
              </template>
            </el-table-column>
            <el-table-column v-if="isColVisible('trackingUrlTemplate')" prop="trackingUrlTemplate" label="运单跟踪地址模板" min-width="240">
              <template #default="{ row }">
                <LongTextTooltip :text="(row as MallDeliveryCompanyItem).trackingUrlTemplate || ''" />
              </template>
            </el-table-column>
            <el-table-column v-if="isColVisible('sort')" prop="sort" label="排序权重" width="110" align="center" sortable />
            <el-table-column v-if="isColVisible('enabled')" label="启用状态" width="110" align="center">
              <template #default="{ row }">
                <el-tag size="small" :type="(row as MallDeliveryCompanyItem).enabled ? 'success' : 'danger'">
                  {{ (row as MallDeliveryCompanyItem).enabled ? '已启用' : '已停用' }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="150" align="center" fixed="right">
              <template #default="{ row }">
                <el-button link type="primary" size="small" @click="handleOpenCompanyEdit(row as MallDeliveryCompanyItem)">编辑</el-button>
                <el-button link type="danger" size="small" :loading="deletingId === row.id" @click="handleDeleteCompany(row as MallDeliveryCompanyItem)">删除</el-button>
              </template>
            </el-table-column>
            <template #empty>
              <ErrorState v-if="companyError" @retry="fetchCompanies" />
              <EmptyState v-else description="还没有物流承运商，新增并启用后发货弹窗才能选到" />
            </template>
          </el-table>
        </div>
      </el-tab-pane>

      <!-- Tab 2: 国家 -->
      <el-tab-pane label="国家" name="country">
        <div class="tab-pane-content">
          <div class="table-header">
            <div class="left-actions">
              <span class="table-title">国家列表</span>
              <el-tag size="small" type="success" effect="plain">行政区划挂在国家之下</el-tag>
            </div>
            <div class="right-actions">
              <el-button type="primary" :icon="Plus" @click="handleOpenCountryEdit()">新增国家</el-button>
              <el-button :icon="Refresh" @click="fetchCountries">刷新</el-button>
            </div>
          </div>

          <el-table v-loading="countryLoading" :data="countryList" border stripe row-key="id" style="width: 100%;">
            <el-table-column prop="name" label="国家名称" min-width="160" />
            <el-table-column prop="code" label="国家编码" width="120" />
            <el-table-column prop="phoneCode" label="国际区号" width="120">
              <template #default="{ row }">
                <span v-if="(row as MallCountryItem).phoneCode">{{ (row as MallCountryItem).phoneCode }}</span>
                <span v-else class="text-muted">未填写</span>
              </template>
            </el-table-column>
            <el-table-column prop="sort" label="排序权重" width="110" align="center" sortable />
            <el-table-column label="启用状态" width="110" align="center">
              <template #default="{ row }">
                <el-tag size="small" :type="(row as MallCountryItem).enabled ? 'success' : 'danger'">
                  {{ (row as MallCountryItem).enabled ? '已启用' : '已停用' }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="190" align="center" fixed="right">
              <template #default="{ row }">
                <el-button link type="primary" size="small" @click="handleOpenCountryEdit(row as MallCountryItem)">编辑</el-button>
                <el-button link type="primary" size="small" @click="handleGotoRegions(row as MallCountryItem)">行政区划</el-button>
                <el-button link type="danger" size="small" :loading="deletingId === row.id" @click="handleDeleteCountry(row as MallCountryItem)">删除</el-button>
              </template>
            </el-table-column>
            <template #empty>
              <ErrorState v-if="countryError" @retry="fetchCountries" />
              <EmptyState v-else description="暂无国家数据" />
            </template>
          </el-table>
        </div>
      </el-tab-pane>

      <!-- Tab 3: 行政区划 -->
      <el-tab-pane label="行政区划" name="region">
        <div class="tab-pane-content">
          <div class="table-header">
            <div class="left-actions">
              <span class="table-title">行政区划</span>
              <el-select v-model="activeCountryId" width="180px" placeholder="选择国家" @change="fetchRegions">
                <el-option
                  v-for="country in countryList"
                  :key="country.id"
                  :label="country.name"
                  :value="country.id"
                />
              </el-select>
            </div>
            <div class="right-actions">
              <el-button type="primary" :icon="Plus" :disabled="!activeCountryId" @click="handleOpenRegionEdit()">新增一级区划</el-button>
              <el-button :icon="Upload" :disabled="!activeCountryId" @click="openRegionImport">批量导入</el-button>
              <el-button :icon="Refresh" :disabled="!activeCountryId" @click="fetchRegions">刷新</el-button>
            </div>
          </div>

          <el-alert
            v-if="!activeCountryId"
            title="先在上方选择国家，或在「国家」页签新增国家"
            type="info"
            :closable="false"
            show-icon
          />
          <el-table
            v-else
            v-loading="regionLoading"
            :data="regionTree"
            border
            stripe
            row-key="id"
            :tree-props="{ children: 'children' }"
            style="width: 100%;"
          >
            <el-table-column prop="name" label="区划名称" min-width="200" />
            <el-table-column prop="code" label="区划编码" width="150" />
            <el-table-column label="层级" width="110" align="center">
              <template #default="{ row }">
                <el-tag size="small" effect="plain">{{ levelText((row as MallRegionItem).level) }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="sort" label="排序权重" width="110" align="center" />
            <el-table-column label="启用状态" width="110" align="center">
              <template #default="{ row }">
                <el-tag size="small" :type="(row as MallRegionNode).enabled ? 'success' : 'danger'">
                  {{ (row as MallRegionNode).enabled ? '已启用' : '已停用' }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="210" align="center" fixed="right">
              <template #default="{ row }">
                <el-button link type="primary" size="small" @click="handleOpenRegionEdit(row as MallRegionItem)">编辑</el-button>
                <el-button
                  v-if="(row as MallRegionItem).level < 3"
                  link
                  type="primary"
                  size="small"
                  @click="handleOpenRegionEdit(undefined, row as MallRegionItem)"
                >
                  新增下级
                </el-button>
                <el-button link type="danger" size="small" :loading="deletingId === row.id" @click="handleDeleteRegion(row as MallRegionItem)">删除</el-button>
              </template>
            </el-table-column>
            <template #empty>
              <ErrorState v-if="regionError" @retry="fetchRegions" />
              <EmptyState v-else description="这个国家还没有行政区划，可用批量导入一次建好省市区" />
            </template>
          </el-table>
        </div>
      </el-tab-pane>
    </el-tabs>

    <!-- 承运商编辑弹窗 -->
    <el-dialog v-model="companyDialogVisible" :title="companyForm.id ? '编辑物流承运商' : '新增物流承运商'" width="520px">
      <el-form label-width="130px">
        <el-form-item label="承运商名称" required>
          <el-input v-model="companyForm.name" maxlength="100" placeholder="如：顺丰速运" />
        </el-form-item>
        <el-form-item label="承运商编码" required>
          <el-input v-model="companyForm.code" maxlength="30" placeholder="如：SF，保存后统一按大写存储" />
        </el-form-item>
        <el-form-item label="官网">
          <el-input v-model="companyForm.website" maxlength="500" placeholder="https://www.example.com" />
        </el-form-item>
        <el-form-item label="运单跟踪模板">
          <el-input v-model="companyForm.trackingUrlTemplate" type="textarea" :rows="2" maxlength="1000" placeholder="https://example.com/track?no={trackingNo}" />
          <p class="form-hint">用 {trackingNo} 代表运单号，只填写 http 或 https。留空则订单页不提供跟踪入口。</p>
        </el-form-item>
        <el-form-item label="排序权重">
          <el-input-number v-model="companyForm.sort" :min="0" :max="9999" style="width: 100%;" />
        </el-form-item>
        <el-form-item label="是否启用">
          <el-switch v-model="companyForm.enabled" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="companyDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="companySubmitting" @click="submitCompany">保存</el-button>
      </template>
    </el-dialog>

    <!-- 国家编辑弹窗 -->
    <el-dialog v-model="countryDialogVisible" :title="countryForm.id ? '编辑国家' : '新增国家'" width="460px">
      <el-form label-width="110px">
        <el-form-item label="国家名称" required>
          <el-input v-model="countryForm.name" maxlength="100" placeholder="如：中国" />
        </el-form-item>
        <el-form-item label="国家编码" required>
          <el-input v-model="countryForm.code" maxlength="10" placeholder="如：CN" />
        </el-form-item>
        <el-form-item label="国际区号">
          <el-input v-model="countryForm.phoneCode" maxlength="20" placeholder="如：+86" />
        </el-form-item>
        <el-form-item label="排序权重">
          <el-input-number v-model="countryForm.sort" :min="0" :max="9999" style="width: 100%;" />
        </el-form-item>
        <el-form-item label="是否启用">
          <el-switch v-model="countryForm.enabled" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="countryDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="countrySubmitting" @click="submitCountry">保存</el-button>
      </template>
    </el-dialog>

    <!-- 行政区划编辑弹窗 -->
    <el-dialog v-model="regionDialogVisible" :title="regionForm.id ? '编辑行政区划' : '新增行政区划'" width="460px">
      <el-form label-width="110px">
        <el-form-item label="上级区划">
          <el-select v-model="regionForm.parentId" clearable placeholder="不选即一级区划" style="width: 100%;">
            <el-option
              v-for="option in parentOptions"
              :key="option.id"
              :label="option.name"
              :value="option.id"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="区划名称" required>
          <el-input v-model="regionForm.name" maxlength="100" placeholder="如：浙江省" />
        </el-form-item>
        <el-form-item label="区划编码" required>
          <el-input v-model="regionForm.code" maxlength="30" placeholder="如：330000" />
        </el-form-item>
        <el-form-item label="排序权重">
          <el-input-number v-model="regionForm.sort" :min="0" :max="9999" style="width: 100%;" />
        </el-form-item>
        <el-form-item label="是否启用">
          <el-switch v-model="regionForm.enabled" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="regionDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="regionSubmitting" @click="submitRegion">保存</el-button>
      </template>
    </el-dialog>

    <!-- 行政区划批量导入弹窗 -->
    <el-dialog v-model="importDialogVisible" title="批量导入行政区划" width="560px">
      <el-form label-position="top">
        <el-form-item label="导入内容（JSON 数组）">
          <el-input
            v-model="importText"
            type="textarea"
            :rows="10"
            placeholder='[{"code":"330000","name":"浙江省","level":1},{"code":"330100","name":"杭州市","parentCode":"330000","level":2}]'
          />
        </el-form-item>
      </el-form>
      <p class="import-rule">
        一级区划不填上级编码；二级、三级必须填上级编码，且上级层级要小一级。编码重复的按更新处理。
      </p>
      <template #footer>
        <el-button @click="importDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="importSubmitting" @click="submitRegionImport">开始导入</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import GridColumnSetting, { type GridColumnItem } from '@/components/common/GridColumnSetting.vue'
import LongTextTooltip from '@/components/common/LongTextTooltip.vue'
import { computed, onMounted, reactive, ref } from 'vue'
import { Plus, Refresh, Upload } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  getMallCountriesApi,
  saveMallCountryApi,
  deleteMallCountryApi,
  getMallRegionsApi,
  saveMallRegionApi,
  importMallRegionsApi,
  deleteMallRegionApi,
  getMallDeliveryCompaniesApi,
  saveMallDeliveryCompanyApi,
  deleteMallDeliveryCompanyApi,
  type MallCountryItem,
  type MallRegionItem,
  type MallRegionImportItem,
  type MallDeliveryCompanyItem
} from '@/api/mall'

type MallRegionNode = MallRegionItem & { children: MallRegionNode[] }

const activeTab = ref('company')

const companyLoading = ref(false)
const companyError = ref(false)
const companySubmitting = ref(false)
const deletingId = ref<string | null>(null)
const companyList = ref<MallDeliveryCompanyItem[]>([])
const companyDialogVisible = ref(false)
const companyForm = reactive({
  id: undefined as string | undefined,
  code: '',
  name: '',
  website: '',
  trackingUrlTemplate: '',
  sort: 1,
  enabled: true
})

const countryLoading = ref(false)
const countryError = ref(false)
const countrySubmitting = ref(false)
const countryList = ref<MallCountryItem[]>([])
const countryDialogVisible = ref(false)
const countryForm = reactive({
  id: undefined as string | undefined,
  code: '',
  name: '',
  phoneCode: '',
  sort: 1,
  enabled: true
})

const regionLoading = ref(false)
const regionError = ref(false)
const regionSubmitting = ref(false)
const regionList = ref<MallRegionItem[]>([])
const regionDialogVisible = ref(false)
const activeCountryId = ref('')
const regionForm = reactive({
  id: undefined as string | undefined,
  parentId: null as string | null,
  code: '',
  name: '',
  sort: 1,
  enabled: true
})

const importDialogVisible = ref(false)
const importSubmitting = ref(false)
const importText = ref('')

const columns = ref<GridColumnItem[]>([
  { prop: 'name', label: '承运商名称', visible: true },
  { prop: 'code', label: '承运商编码', visible: true },
  { prop: 'website', label: '官网', visible: true },
  { prop: 'trackingUrlTemplate', label: '运单跟踪地址模板', visible: true },
  { prop: 'sort', label: '排序权重', visible: true },
  { prop: 'enabled', label: '启用状态', visible: true },
])

function isColVisible(prop: string): boolean {
  const item = columns.value.find((c: GridColumnItem) => c.prop === prop)
  return item ? item.visible : true
}

const regionTree = computed<MallRegionNode[]>(() => {
  const nodes = new Map<string, MallRegionNode>(regionList.value.map((item) => [item.id, { ...item, children: [] }]))
  const roots: MallRegionNode[] = []
  for (const node of nodes.values()) {
    const parent = node.parentId ? nodes.get(node.parentId) : undefined
    if (parent) parent.children.push(node)
    else roots.push(node)
  }
  return roots
})

// 层级由 Core 按上级推导，前端只给出「合法上级」候选：上级的层级决定新节点的层级
const regionParentLevel = ref(0)

const parentOptions = computed(() => {
  if (!regionParentLevel.value) return []
  return regionList.value.filter((item) => item.level === regionParentLevel.value)
})

function levelText(level: number): string {
  return level === 1 ? '一级' : level === 2 ? '二级' : '三级'
}

async function fetchCompanies() {
  companyLoading.value = true
  companyError.value = false
  try {
    companyList.value = await getMallDeliveryCompaniesApi()
  } catch {
    companyError.value = true
  } finally {
    companyLoading.value = false
  }
}

async function fetchCountries() {
  countryLoading.value = true
  countryError.value = false
  try {
    countryList.value = await getMallCountriesApi()
    if (!activeCountryId.value) activeCountryId.value = countryList.value[0]?.id || ''
  } catch {
    countryError.value = true
  } finally {
    countryLoading.value = false
  }
}

async function fetchRegions() {
  if (!activeCountryId.value) return
  regionLoading.value = true
  regionError.value = false
  try {
    regionList.value = await getMallRegionsApi(activeCountryId.value)
  } catch {
    regionError.value = true
  } finally {
    regionLoading.value = false
  }
}

function handleOpenCompanyEdit(row?: MallDeliveryCompanyItem) {
  companyForm.id = row?.id
  companyForm.code = row?.code || ''
  companyForm.name = row?.name || ''
  companyForm.website = row?.website || ''
  companyForm.trackingUrlTemplate = row?.trackingUrlTemplate || ''
  companyForm.sort = row?.sort ?? companyList.value.length + 1
  companyForm.enabled = row?.enabled !== false
  companyDialogVisible.value = true
}

async function submitCompany() {
  if (!companyForm.name.trim()) {
    ElMessage.warning('请输入承运商名称')
    return
  }
  if (!companyForm.code.trim()) {
    ElMessage.warning('请输入承运商编码')
    return
  }
  companySubmitting.value = true
  try {
    await saveMallDeliveryCompanyApi({
      id: companyForm.id,
      code: companyForm.code.trim(),
      name: companyForm.name.trim(),
      website: companyForm.website.trim() || null,
      trackingUrlTemplate: companyForm.trackingUrlTemplate.trim() || null,
      sort: companyForm.sort,
      enabled: companyForm.enabled
    })
    ElMessage.success('承运商保存成功！')
    companyDialogVisible.value = false
    fetchCompanies()
  } finally {
    companySubmitting.value = false
  }
}

async function handleDeleteCompany(row: MallDeliveryCompanyItem) {
  if (deletingId.value) return
  try {
    await ElMessageBox.confirm(`删除承运商【${row.name}】吗？已有发货记录的承运商不能删除。`, '删除确认', {
      type: 'warning',
      confirmButtonText: '确定删除',
      cancelButtonText: '取消'
    })
    deletingId.value = row.id
    await deleteMallDeliveryCompanyApi(row.id)
    ElMessage.success('承运商已删除')
    fetchCompanies()
  } catch {
    // canceled
  } finally {
    deletingId.value = null
  }
}

function handleOpenCountryEdit(row?: MallCountryItem) {
  countryForm.id = row?.id
  countryForm.code = row?.code || ''
  countryForm.name = row?.name || ''
  countryForm.phoneCode = row?.phoneCode || ''
  countryForm.sort = row?.sort ?? countryList.value.length + 1
  countryForm.enabled = row?.enabled !== false
  countryDialogVisible.value = true
}

async function submitCountry() {
  if (!countryForm.name.trim()) {
    ElMessage.warning('请输入国家名称')
    return
  }
  if (!countryForm.code.trim()) {
    ElMessage.warning('请输入国家编码')
    return
  }
  countrySubmitting.value = true
  try {
    await saveMallCountryApi({
      id: countryForm.id,
      code: countryForm.code.trim(),
      name: countryForm.name.trim(),
      phoneCode: countryForm.phoneCode.trim() || null,
      sort: countryForm.sort,
      enabled: countryForm.enabled
    })
    ElMessage.success('国家保存成功！')
    countryDialogVisible.value = false
    fetchCountries()
  } finally {
    countrySubmitting.value = false
  }
}

async function handleDeleteCountry(row: MallCountryItem) {
  if (deletingId.value) return
  try {
    await ElMessageBox.confirm(`删除国家【${row.name}】吗？其下还有行政区划，或已被收货地址引用时不能删除。`, '删除确认', {
      type: 'warning',
      confirmButtonText: '确定删除',
      cancelButtonText: '取消'
    })
    deletingId.value = row.id
    await deleteMallCountryApi(row.id)
    ElMessage.success('国家已删除')
    fetchCountries()
  } catch {
    // canceled
  } finally {
    deletingId.value = null
  }
}

function handleGotoRegions(row: MallCountryItem) {
  activeCountryId.value = row.id
  activeTab.value = 'region'
  fetchRegions()
}

function handleOpenRegionEdit(row?: MallRegionItem, parent?: MallRegionItem) {
  regionForm.id = row?.id
  regionForm.parentId = row ? (row.parentId ?? null) : (parent ? parent.id : null)
  regionForm.code = row?.code || ''
  regionForm.name = row?.name || ''
  regionForm.sort = row?.sort ?? regionList.value.length + 1
  regionForm.enabled = row?.enabled !== false
  regionParentLevel.value = row ? row.level - 1 : (parent ? parent.level : 0)
  regionDialogVisible.value = true
}

async function submitRegion() {
  if (!regionForm.name.trim()) {
    ElMessage.warning('请输入区划名称')
    return
  }
  if (!regionForm.code.trim()) {
    ElMessage.warning('请输入区划编码')
    return
  }
  regionSubmitting.value = true
  try {
    await saveMallRegionApi({
      id: regionForm.id,
      countryId: activeCountryId.value,
      parentId: regionForm.parentId,
      code: regionForm.code.trim(),
      name: regionForm.name.trim(),
      sort: regionForm.sort,
      enabled: regionForm.enabled
    })
    ElMessage.success('行政区划保存成功！')
    regionDialogVisible.value = false
    fetchRegions()
  } finally {
    regionSubmitting.value = false
  }
}

async function handleDeleteRegion(row: MallRegionItem) {
  if (deletingId.value) return
  try {
    await ElMessageBox.confirm(`删除行政区划【${row.name}】吗？有下级或已被收货地址使用时不能删除。`, '删除确认', {
      type: 'warning',
      confirmButtonText: '确定删除',
      cancelButtonText: '取消'
    })
    deletingId.value = row.id
    await deleteMallRegionApi(row.id)
    ElMessage.success('行政区划已删除')
    fetchRegions()
  } catch {
    // canceled
  } finally {
    deletingId.value = null
  }
}

function openRegionImport() {
  importText.value = ''
  importDialogVisible.value = true
}

async function submitRegionImport() {
  let items: MallRegionImportItem[]
  try {
    items = JSON.parse(importText.value)
  } catch {
    ElMessage.warning('导入内容不是合法的 JSON，请检查后重试')
    return
  }
  if (!Array.isArray(items) || items.length === 0) {
    ElMessage.warning('导入内容要是至少含一条区划的 JSON 数组')
    return
  }
  importSubmitting.value = true
  try {
    const result = await importMallRegionsApi(activeCountryId.value, items)
    ElMessage.success(`导入完成：共 ${result.total} 条，新增 ${result.inserted} 条，更新 ${result.updated} 条`)
    importDialogVisible.value = false
    fetchRegions()
  } finally {
    importSubmitting.value = false
  }
}

onMounted(async () => {
  fetchCompanies()
  await fetchCountries()
  if (activeCountryId.value) await fetchRegions()
})
</script>

<style scoped lang="scss">
.mall-logistics-container {
  .logistics-tabs {
    background-color: var(--el-bg-color);
  }

  .tab-pane-content {
    padding: 8px 0;

    .text-muted {
      color: var(--el-text-color-placeholder);
      font-size: 12px;
    }
  }

  .form-hint {
    margin: 8px 0 0;
    color: var(--el-text-color-secondary);
    font-size: 12px;
    line-height: 1.6;
  }

  .import-rule {
    margin: 0;
    font-size: 12px;
    line-height: 1.6;
    color: var(--el-text-color-secondary);
  }
}
</style>

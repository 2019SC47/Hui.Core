<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage, ElMessageBox } from 'element-plus';
import { Delete } from '@element-plus/icons-vue';

import * as mallApi from '@/api/modules/mall';
import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import type { MallCartDto } from '@/types/mall';

/** 购物车：数量调整走整条 Save 覆盖，删除按 Sku；勾选后进入结算页（M2） */

const router = useRouter();

const items = ref<MallCartDto[]>([]);
const loading = ref(true);
const failed = ref(false);
const savingSkuId = ref('');
const removingSkuId = ref('');
const selectedSkuIds = ref<string[]>([]);

const selectedAmount = computed(() =>
  items.value
    .filter((item) => selectedSkuIds.value.includes(item.skuId))
    .reduce(
      (sum, item) =>
        sum + (item.memberPrice > 0 && item.memberPrice < item.price ? item.memberPrice : item.price) * item.quantity,
      0,
    ),
);

const selectedCount = computed(() => selectedSkuIds.value.length);
const allSelected = computed(() => items.value.length > 0 && selectedSkuIds.value.length === items.value.length);

function toggleAll(checked: boolean | string | number) {
  selectedSkuIds.value = checked ? items.value.map((item) => item.skuId) : [];
}

/** 勾选项以 skus=id:qty 形式带往结算页 */
function goCheckout() {
  if (!selectedSkuIds.value.length) {
    ElMessage.warning('请先勾选要结算的商品');
    return;
  }
  const skus = items.value
    .filter((item) => selectedSkuIds.value.includes(item.skuId))
    .map((item) => `${item.skuId}:${item.quantity}`)
    .join(',');
  router.push({ name: 'mall-checkout', query: { skus } });
}

function formatPrice(value: number): string {
  return `¥${value.toFixed(2)}`;
}

function unitPrice(item: MallCartDto): number {
  return item.memberPrice > 0 && item.memberPrice < item.price ? item.memberPrice : item.price;
}

/** Core SaveCart 语义：同 Sku 以本次提交的数量为准，因此改数量直接重新 Save */
async function changeQuantity(item: MallCartDto, quantity: number | undefined) {
  if (!quantity || quantity < 1 || quantity > 999 || quantity === item.quantity) return;
  if (quantity > item.availableStock) {
    ElMessage.warning(`库存仅剩 ${item.availableStock} 件`);
    return;
  }
  savingSkuId.value = item.skuId;
  try {
    await mallApi.saveCart(item.skuId, quantity);
    item.quantity = quantity;
  } finally {
    savingSkuId.value = '';
  }
}

async function removeItem(item: MallCartDto) {
  try {
    await ElMessageBox.confirm(`将「${item.productName}」移出购物车？`, '移除商品', {
      type: 'warning',
      confirmButtonText: '移除',
      cancelButtonText: '取消',
    });
  } catch {
    return;
  }
  removingSkuId.value = item.skuId;
  try {
    await mallApi.removeCart(item.skuId);
    items.value = items.value.filter((entry) => entry.skuId !== item.skuId);
    selectedSkuIds.value = selectedSkuIds.value.filter((skuId) => skuId !== item.skuId);
    ElMessage.success('已移除');
  } finally {
    removingSkuId.value = '';
  }
}

async function load() {
  loading.value = true;
  failed.value = false;
  selectedSkuIds.value = [];
  try {
    items.value = await mallApi.getCart();
  } catch {
    failed.value = true;
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  void load();
});
</script>

<template>
  <div class="mall-cart-page">
    <div class="inner">
      <header class="head">
        <div class="head-titles">
          <h2 class="page-title">购物车</h2>
          <p class="page-subtitle">勾选商品后可进入结算下单</p>
        </div>
        <el-button size="small" @click="router.push({ name: 'mall' })">继续逛逛</el-button>
      </header>

      <StateLoading v-if="loading" :rows="5" />
      <StateError v-else-if="failed" description="购物车加载失败" @retry="load" />
      <StateEmpty v-else-if="!items.length" description="购物车还是空的" />
      <template v-else>
        <ul class="cart-list">
          <li v-for="item in items" :key="item.skuId" class="cart-item">
            <el-checkbox
              :model-value="selectedSkuIds.includes(item.skuId)"
              @change="(checked: boolean | string | number) => {
                if (checked) selectedSkuIds.push(item.skuId);
                else selectedSkuIds = selectedSkuIds.filter((id) => id !== item.skuId);
              }"
            />
            <img
              v-if="item.cover"
              :src="item.cover"
              :alt="item.productName"
              class="cover"
              @click="router.push({ name: 'mall-detail', params: { id: item.productId } })"
            />
            <span v-else class="cover cover-placeholder" @click="router.push({ name: 'mall-detail', params: { id: item.productId } })">
              无图
            </span>

            <div class="item-main">
              <span class="item-name ellipsis-1">{{ item.productName }}</span>
              <span class="item-sku ellipsis-1">{{ item.skuName }}</span>
              <span class="item-price">{{ formatPrice(unitPrice(item)) }}</span>
            </div>

            <el-input-number
              :model-value="item.quantity"
              size="small"
              :min="1"
              :max="item.availableStock"
              :disabled="savingSkuId === item.skuId"
              @change="(value?: number) => changeQuantity(item, value)"
            />

            <span class="item-subtotal">{{ formatPrice(unitPrice(item) * item.quantity) }}</span>

            <el-button
              size="small"
              type="danger"
              plain
              circle
              :icon="Delete"
              :loading="removingSkuId === item.skuId"
              @click="removeItem(item)"
            />
          </li>
        </ul>

        <footer class="cart-footer">
          <label class="select-all">
            <el-checkbox :model-value="allSelected" @change="toggleAll" />
            <span>全选</span>
          </label>
          <span class="total-label">
            已选 {{ selectedCount }} 种商品 · 合计
            <span class="total-amount">{{ formatPrice(selectedAmount) }}</span>
          </span>
          <el-button type="primary" :disabled="!selectedCount" @click="goCheckout">
            去结算（{{ selectedCount }}）
          </el-button>
        </footer>
      </template>
    </div>
  </div>
</template>

<style scoped>
.mall-cart-page {
  height: 100%;
  overflow: auto;
  background: var(--bg-app);
}

.inner {
  display: flex;
  flex-direction: column;
  gap: 14px;
  max-width: 860px;
  margin: 0 auto;
  padding: 20px 24px 32px;
}

.head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.cart-list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.cart-item {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 12px 14px;
  border: 1px solid var(--border-line);
  border-radius: 10px;
  background: var(--bg-panel);
}

.cover {
  width: 72px;
  height: 72px;
  flex: none;
  border-radius: 8px;
  object-fit: cover;
  background: var(--bg-panel-subtle);
  cursor: pointer;
}

.cover-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  color: var(--text-placeholder);
}

.item-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.item-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
}

.item-sku {
  font-size: 11px;
  color: var(--text-secondary);
}

.item-price {
  font-size: 14px;
  font-weight: 700;
  color: var(--el-color-danger);
}

.item-subtotal {
  width: 90px;
  flex: none;
  text-align: right;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
}

.cart-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 18px;
  border: 1px solid var(--border-line);
  border-radius: 10px;
  background: var(--bg-panel);
}

.select-all {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: var(--text-regular);
  cursor: pointer;
}

.total-label {
  font-size: 13px;
  color: var(--text-regular);
}

.total-amount {
  font-size: 18px;
  font-weight: 700;
  color: var(--el-color-danger);
}
</style>

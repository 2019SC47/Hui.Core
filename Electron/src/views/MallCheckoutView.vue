<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';

import * as mallApi from '@/api/modules/mall';
import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import type { MallAddressDto, MallOrderPreviewDto } from '@/types/mall';

/** 订单结算：选地址 + 金额预览 + 提交创建，数据对齐 Core /v1/mall/orders/preview 与 POST /v1/mall/orders */

const route = useRoute();
const router = useRouter();

const loading = ref(true);
const failed = ref(false);

const addresses = ref<MallAddressDto[]>([]);
const selectedAddressId = ref('');
const preview = ref<MallOrderPreviewDto | null>(null);
const remark = ref('');
const submitting = ref(false);

const isPreorder = computed(() => preview.value?.saleType === 1);
const selectedAddress = computed(() => addresses.value.find((a) => a.id === selectedAddressId.value) ?? null);

function formatPrice(value: number): string {
  return `¥${value.toFixed(2)}`;
}

function fullAddress(item: MallAddressDto): string {
  return [item.province, item.city, item.district, item.detail].filter(Boolean).join(' ');
}

/** 入口两种：购物车勾选 ?skus=id:qty,id:qty 或详情页立即购买 ?skuId=x&quantity=n */
function resolveItems(): { skuId: string; quantity: number }[] {
  const skus = String(route.query.skus ?? '');
  if (skus) {
    return skus
      .split(',')
      .map((pair) => pair.split(':'))
      .filter((parts) => parts[0] && Number(parts[1]) >= 1)
      .map((parts) => ({ skuId: parts[0], quantity: Math.floor(Number(parts[1])) }));
  }
  const skuId = String(route.query.skuId ?? '');
  const quantity = Number(route.query.quantity ?? 1);
  if (skuId) return [{ skuId, quantity: Number.isFinite(quantity) && quantity >= 1 ? Math.floor(quantity) : 1 }];
  return [];
}

async function load() {
  loading.value = true;
  failed.value = false;
  try {
    const items = resolveItems();
    if (!items.length) {
      ElMessage.warning('缺少结算商品');
      router.replace({ name: 'mall-cart' });
      return;
    }
    const [addressList, previewResult] = await Promise.all([
      mallApi.getAddresses(),
      mallApi.previewOrder({ items }),
    ]);
    addresses.value = addressList;
    preview.value = previewResult;
    selectedAddressId.value = addressList.find((a) => a.isDefault)?.id ?? addressList[0]?.id ?? '';
  } catch {
    failed.value = true;
  } finally {
    loading.value = false;
  }
}

async function submit() {
  if (!preview.value || submitting.value) return;
  if (!selectedAddressId.value) {
    ElMessage.warning('请先选择收货地址');
    return;
  }
  submitting.value = true;
  try {
    await mallApi.createOrder({
      addressId: selectedAddressId.value,
      remark: remark.value.trim() || null,
      items: preview.value.items.map((item) => ({ skuId: item.skuId, quantity: item.quantity })),
    });
    ElMessage.success('订单已创建');
    router.replace({ name: 'mall-orders' });
  } finally {
    submitting.value = false;
  }
}

onMounted(() => {
  void load();
});
</script>

<template>
  <div class="mall-checkout-page">
    <div class="inner">
      <header class="head">
        <div class="head-titles">
          <h2 class="page-title">确认订单</h2>
          <p class="page-subtitle">支付将在下一批次开放，创建后可在「我的订单」中继续支付</p>
        </div>
        <el-button size="small" @click="$router.back()">返回</el-button>
      </header>

      <StateLoading v-if="loading" :rows="5" />
      <StateError v-else-if="failed" description="订单预览失败" @retry="load" />
      <StateEmpty v-else-if="!preview" description="没有待结算的商品" />
      <template v-else>
        <section class="card">
          <h3 class="card-title">收货地址</h3>
          <div v-if="addresses.length" class="address-options">
            <label
              v-for="item in addresses"
              :key="item.id"
              class="address-option"
              :class="{ active: item.id === selectedAddressId }"
            >
              <input v-model="selectedAddressId" type="radio" name="address" :value="item.id" />
              <span class="option-main">
                <span class="option-top">
                  <span class="receiver">{{ item.receiverName }}</span>
                  <span class="phone">{{ item.phone }}</span>
                  <span v-if="item.isDefault" class="default-tag">默认</span>
                </span>
                <span class="option-address">{{ fullAddress(item) }}</span>
              </span>
            </label>
          </div>
          <div v-else class="no-address">
            还没有收货地址，
            <a @click="router.push({ name: 'mall-address' })">去新增</a>
          </div>
        </section>

        <section class="card">
          <h3 class="card-title">商品清单</h3>
          <ul class="goods-list">
            <li v-for="item in preview.items" :key="item.skuId" class="goods-item">
              <img v-if="item.cover" :src="item.cover" :alt="item.productName" class="cover" />
              <span v-else class="cover cover-placeholder">无图</span>
              <div class="goods-main">
                <span class="goods-name ellipsis-1">{{ item.productName }}</span>
                <span class="goods-sku ellipsis-1">{{ item.skuName }}</span>
              </div>
              <span class="goods-qty">x{{ item.quantity }}</span>
              <span class="goods-price">{{ formatPrice(item.payUnitPrice * item.quantity) }}</span>
            </li>
          </ul>
        </section>

        <section class="card">
          <h3 class="card-title">订单备注</h3>
          <el-input v-model="remark" type="textarea" :rows="2" maxlength="500" placeholder="选填，给商家的留言" />
        </section>

        <section class="card amount-card">
          <h3 class="card-title">金额明细</h3>
          <dl class="amount-list">
            <div>
              <dt>商品原价</dt>
              <dd>{{ formatPrice(preview.originalAmount) }}</dd>
            </div>
            <div v-if="preview.memberDiscountAmount > 0">
              <dt>会员优惠（{{ preview.memberLevel }}）</dt>
              <dd class="discount">-{{ formatPrice(preview.memberDiscountAmount) }}</dd>
            </div>
            <div v-if="isPreorder">
              <dt>预售订单</dt>
              <dd>定金 {{ formatPrice(preview.payableAmount) }}</dd>
            </div>
            <div v-if="preview.finalPayStartAt">
              <dt>尾款支付窗口</dt>
              <dd>
                {{ preview.finalPayStartAt.slice(0, 16).replace('T', ' ') }} ~
                {{ preview.finalPayEndAt?.slice(0, 16).replace('T', ' ') ?? '待定' }}
              </dd>
            </div>
            <div class="payable">
              <dt>应付</dt>
              <dd>{{ formatPrice(preview.payableAmount) }}</dd>
            </div>
          </dl>
        </section>

        <footer class="footer">
          <span class="footer-amount">
            应付：<span class="amount">{{ formatPrice(preview.payableAmount) }}</span>
          </span>
          <el-button type="primary" :loading="submitting" :disabled="!selectedAddressId" @click="submit">
            提交订单
          </el-button>
        </footer>
      </template>
    </div>
  </div>
</template>

<style scoped>
.mall-checkout-page {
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

.page-title {
  margin: 0;
  font-size: 20px;
  font-weight: 700;
  color: var(--text-primary);
}

.page-subtitle {
  margin: 4px 0 0;
  font-size: 12px;
  color: var(--text-secondary);
}

.card {
  padding: 16px 18px;
  border: 1px solid var(--border-line);
  border-radius: 10px;
  background: var(--bg-panel);
}

.card-title {
  margin: 0 0 12px;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
}

.address-options {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.address-option {
  display: flex;
  gap: 10px;
  padding: 10px 12px;
  border: 1px solid var(--border-line);
  border-radius: 8px;
  cursor: pointer;
  transition: border-color 0.15s;
}

.address-option.active {
  border-color: var(--el-color-primary);
  background: var(--el-color-primary-light-9, rgba(251, 114, 153, 0.06));
}

.address-option input {
  margin-top: 3px;
  accent-color: var(--el-color-primary);
}

.option-main {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.option-top {
  display: flex;
  align-items: center;
  gap: 8px;
}

.receiver {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
}

.phone {
  font-size: 12px;
  color: var(--text-secondary);
}

.default-tag {
  padding: 0 6px;
  border-radius: 4px;
  background: var(--el-color-primary-light-9, rgba(251, 114, 153, 0.1));
  color: var(--el-color-primary);
  font-size: 11px;
}

.option-address {
  font-size: 12px;
  color: var(--text-regular);
  line-height: 1.5;
}

.no-address {
  font-size: 13px;
  color: var(--text-secondary);
}

.no-address a {
  color: var(--el-color-primary);
  cursor: pointer;
}

.goods-list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.goods-item {
  display: flex;
  align-items: center;
  gap: 12px;
}

.cover {
  width: 52px;
  height: 52px;
  flex: none;
  border-radius: 6px;
  object-fit: cover;
  background: var(--bg-panel-subtle);
}

.cover-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 11px;
  color: var(--text-placeholder);
}

.goods-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.goods-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
}

.goods-sku {
  font-size: 11px;
  color: var(--text-secondary);
}

.goods-qty {
  flex: none;
  font-size: 12px;
  color: var(--text-secondary);
}

.goods-price {
  flex: none;
  min-width: 80px;
  text-align: right;
  font-size: 13px;
  font-weight: 600;
  color: var(--el-color-danger);
}

.amount-list {
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.amount-list div {
  display: flex;
  justify-content: space-between;
}

.amount-list dt {
  font-size: 13px;
  color: var(--text-secondary);
}

.amount-list dd {
  margin: 0;
  font-size: 13px;
  color: var(--text-primary);
}

.amount-list .discount {
  color: var(--el-color-success);
}

.amount-list .payable dt {
  font-weight: 600;
  color: var(--text-primary);
}

.amount-list .payable dd {
  font-size: 18px;
  font-weight: 700;
  color: var(--el-color-danger);
}

.footer {
  position: sticky;
  bottom: 0;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 16px;
  padding: 14px 18px;
  border: 1px solid var(--border-line);
  border-radius: 10px;
  background: var(--bg-panel);
}

.footer-amount {
  font-size: 13px;
  color: var(--text-regular);
}

.footer-amount .amount {
  font-size: 20px;
  font-weight: 700;
  color: var(--el-color-danger);
}
</style>

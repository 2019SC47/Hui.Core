<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage, ElMessageBox } from 'element-plus';
import {
  ArrowLeft,
  Delete,
  Goods,
  Lock,
  ShoppingCart,
  Tickets,
  Wallet,
} from '@element-plus/icons-vue';

import PageContainer from '@/components/PageContainer.vue';
import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import {
  createOrder,
  deleteAddress,
  getAddresses,
  getCart,
  paySimulated,
  payWithBalance,
  previewOrder,
  removeCart,
  saveAddress,
  saveCart,
} from '@/api/modules/mall';
import { useAuthStore } from '@/stores/auth';
import type {
  MallAddressDto,
  MallCartDto,
  MallOrderPreviewDto,
} from '@/types/mall';

const router = useRouter();
const auth = useAuthStore();

const cartItems = ref<MallCartDto[]>([]);
const selectedSkuIds = ref<Set<string>>(new Set());
const addresses = ref<MallAddressDto[]>([]);
const selectedAddressId = ref<string>('');

const loading = ref(false);
const error = ref<string | null>(null);
const previewVisible = ref(false);
const previewLoading = ref(false);
const previewData = ref<MallOrderPreviewDto | null>(null);
const submittingOrder = ref(false);
const orderRemark = ref('');

/** 同一 SKU 的数量可能被连续点击，用票号只认最后一次提交，避免旧响应回写数量 */
const quantityTicket = new Map<string, number>();
const savingQuantity = ref(new Set<string>());
const removingId = ref('');
const savingAddress = ref(false);
const deletingAddressId = ref('');
const settingDefaultId = ref('');

// 地址添加/编辑模态
const addressDialogVisible = ref(false);
const addressForm = ref<{
  id?: string | null;
  receiverName: string;
  phone: string;
  province: string;
  city: string;
  district: string;
  detail: string;
  isDefault: boolean;
}>({
  id: null,
  receiverName: '',
  phone: '',
  province: '',
  city: '',
  district: '',
  detail: '',
  isDefault: true,
});

const isAllSelected = computed(() => {
  return cartItems.value.length > 0 && selectedSkuIds.value.size === cartItems.value.length;
});

const selectedItems = computed(() => {
  return cartItems.value.filter((item) => selectedSkuIds.value.has(item.skuId));
});

const totalOriginalAmount = computed(() => {
  return selectedItems.value.reduce((sum, item) => sum + item.price * item.quantity, 0);
});

const totalPayableAmount = computed(() => {
  return selectedItems.value.reduce((sum, item) => sum + (item.memberPrice || item.price) * item.quantity, 0);
});

const totalDiscountAmount = computed(() => {
  return Math.max(0, totalOriginalAmount.value - totalPayableAmount.value);
});

async function loadCartData() {
  if (!auth.isLogin) {
    loading.value = false;
    return;
  }
  loading.value = true;
  error.value = null;
  try {
    const [cartRes, addrRes] = await Promise.all([
      getCart(),
      getAddresses(),
    ]);
    cartItems.value = cartRes || [];
    // Default select all in-stock items
    selectedSkuIds.value = new Set(
      cartItems.value.filter((i) => i.availableStock > 0).map((i) => i.skuId),
    );
    addresses.value = addrRes || [];
    const defaultAddr = addresses.value.find((a) => a.isDefault) || addresses.value[0];
    if (defaultAddr) {
      selectedAddressId.value = defaultAddr.id;
    }
  } catch (err: unknown) {
    error.value = (err as Error)?.message || '加载购物车失败';
  } finally {
    loading.value = false;
  }
}

function toggleSelectAll() {
  if (isAllSelected.value) {
    selectedSkuIds.value.clear();
  } else {
    // 缺货行无法结算，全选不能把它们带进订单
    selectedSkuIds.value = new Set(
      cartItems.value.filter((i) => i.availableStock > 0).map((i) => i.skuId),
    );
  }
}

function toggleItemSelection(skuId: string) {
  if (selectedSkuIds.value.has(skuId)) {
    selectedSkuIds.value.delete(skuId);
  } else {
    selectedSkuIds.value.add(skuId);
  }
}

async function handleQuantityChange(item: MallCartDto, qty: number | undefined) {
  if (!qty || qty < 1) return;
  const previous = item.quantity;
  const ticket = (quantityTicket.get(item.skuId) ?? 0) + 1;
  quantityTicket.set(item.skuId, ticket);
  // 先写回本地值，否则保存失败时输入框会停在一个数据库里并不存在的数量
  item.quantity = qty;
  savingQuantity.value.add(item.skuId);
  try {
    await saveCart(item.skuId, qty);
  } catch {
    if (quantityTicket.get(item.skuId) === ticket) {
      item.quantity = previous;
      ElMessage.error('更新数量失败');
    }
  } finally {
    if (quantityTicket.get(item.skuId) === ticket) {
      savingQuantity.value.delete(item.skuId);
    }
  }
}

async function handleRemoveItem(skuId: string) {
  if (removingId.value) return;

  try {
    await ElMessageBox.confirm('确定要从购物车中删除该商品吗？', '删除提示', {
      confirmButtonText: '确定删除',
      cancelButtonText: '取消',
      type: 'warning',
    });
  } catch {
    return;
  }

  removingId.value = skuId;
  try {
    await removeCart(skuId);
    cartItems.value = cartItems.value.filter((i) => i.skuId !== skuId);
    selectedSkuIds.value.delete(skuId);
    ElMessage.success('已删除商品');
  } catch (err: unknown) {
    ElMessage.error((err as Error)?.message || '删除商品失败');
  } finally {
    removingId.value = '';
  }
}

async function handleOpenCheckout() {
  if (!selectedItems.value.length) {
    ElMessage.warning('请选择需要结算的商品');
    return;
  }

  previewLoading.value = true;
  previewData.value = null;
  previewVisible.value = true;
  try {
    const items = selectedItems.value.map((i) => ({
      skuId: i.skuId,
      quantity: i.quantity,
    }));
    previewData.value = await previewOrder({ items });
  } catch (err: unknown) {
    ElMessage.error((err as Error)?.message || '订单预览结算失败');
    previewVisible.value = false;
  } finally {
    previewLoading.value = false;
  }
}

function openAddAddress() {
  addressForm.value = {
    id: null,
    receiverName: '',
    phone: '',
    province: '',
    city: '',
    district: '',
    detail: '',
    isDefault: !addresses.value.length,
  };
  addressDialogVisible.value = true;
}

function openEditAddress(addr: MallAddressDto) {
  addressForm.value = {
    id: addr.id,
    receiverName: addr.receiverName,
    phone: addr.phone,
    province: addr.province || '',
    city: addr.city || '',
    district: addr.district || '',
    detail: addr.detail,
    isDefault: addr.isDefault,
  };
  addressDialogVisible.value = true;
}

async function handleSaveAddress() {
  if (savingAddress.value) return;
  const f = addressForm.value;
  if (!f.receiverName.trim() || !f.phone.trim() || !f.detail.trim()) {
    ElMessage.warning('请完善收货人姓名、联系手机和详细地址');
    return;
  }
  savingAddress.value = true;
  try {
    const savedId = await saveAddress({
      id: f.id || null,
      receiverName: f.receiverName.trim(),
      phone: f.phone.trim(),
      province: f.province.trim() || null,
      city: f.city.trim() || null,
      district: f.district.trim() || null,
      detail: f.detail.trim(),
      isDefault: f.isDefault,
    });
    ElMessage.success('收货地址已保存');
    addressDialogVisible.value = false;
    addresses.value = await getAddresses();
    if (savedId) {
      selectedAddressId.value = savedId;
    } else if (f.id) {
      selectedAddressId.value = f.id;
    }
  } catch (err: unknown) {
    ElMessage.error((err as Error)?.message || '保存地址失败');
  } finally {
    savingAddress.value = false;
  }
}

async function handleDeleteAddress(addr: MallAddressDto) {
  if (deletingAddressId.value) return;

  try {
    await ElMessageBox.confirm(`确定删除收货地址「${addr.receiverName} - ${addr.detail}」吗？`, '删除地址', {
      type: 'warning',
      confirmButtonText: '确定删除',
      cancelButtonText: '取消',
    });
  } catch {
    return;
  }

  deletingAddressId.value = addr.id;
  try {
    await deleteAddress(addr.id);
    ElMessage.success('地址已删除');
    addresses.value = await getAddresses();
    if (selectedAddressId.value === addr.id) {
      const def = addresses.value.find((a) => a.isDefault) || addresses.value[0];
      selectedAddressId.value = def ? def.id : '';
    }
  } catch (err: unknown) {
    ElMessage.error((err as Error)?.message || '删除地址失败');
  } finally {
    deletingAddressId.value = '';
  }
}

async function handleSetDefaultAddress(addr: MallAddressDto) {
  if (settingDefaultId.value) return;
  settingDefaultId.value = addr.id;
  try {
    await saveAddress({
      id: addr.id,
      receiverName: addr.receiverName,
      phone: addr.phone,
      province: addr.province,
      city: addr.city,
      district: addr.district,
      detail: addr.detail,
      isDefault: true,
    });
    ElMessage.success('已设为默认地址');
    addresses.value = await getAddresses();
    selectedAddressId.value = addr.id;
  } catch (err: unknown) {
    ElMessage.error((err as Error)?.message || '设置默认地址失败');
  } finally {
    settingDefaultId.value = '';
  }
}

async function handleConfirmSubmitOrder() {
  if (submittingOrder.value) return;
  if (!selectedAddressId.value) {
    ElMessage.warning('请选择或新增收货地址');
    return;
  }

  submittingOrder.value = true;
  try {
    const items = selectedItems.value.map((i) => ({
      skuId: i.skuId,
      quantity: i.quantity,
    }));
    const orderId = await createOrder({
      addressId: selectedAddressId.value,
      items,
      remark: orderRemark.value || undefined,
    });

    previewVisible.value = false;

    // Prompt payment method
    ElMessageBox.confirm(
      '订单创建成功！是否立即使用账户余额支付？',
      '支付确认',
      {
        distinguishCancelAndClose: true,
        confirmButtonText: '余额支付',
        cancelButtonText: '模拟在线支付',
        type: 'success',
      },
    )
      .then(async () => {
        try {
          await payWithBalance(orderId);
          ElMessage.success('余额支付成功！可在会员中心查看扣减流水。');
          await router.push('/mall/orders');
        } catch (payErr: unknown) {
          ElMessage.error((payErr as Error)?.message || '余额支付失败');
          await router.push('/mall/orders');
        }
      })
      .catch(async (action) => {
        if (action === 'cancel') {
          try {
            await paySimulated(orderId);
            ElMessage.success('模拟支付成功！');
          } catch {
            ElMessage.error('支付失败');
          }
        }
        await router.push('/mall/orders');
      });
  } catch (err: unknown) {
    ElMessage.error((err as Error)?.message || '提交订单失败');
  } finally {
    submittingOrder.value = false;
  }
}

function formatMoney(amount: number): string {
  return Number(amount || 0).toFixed(2);
}

function goMall() {
  router.push('/mall');
}

function goOrders() {
  router.push('/mall/orders');
}

onMounted(() => {
  void loadCartData();
});
</script>

<template>
  <PageContainer>
    <div class="cart-page">
      <!-- 顶部面包屑与标题 -->
      <nav class="detail-nav" aria-label="页面导航">
        <button type="button" class="back-btn" @click="goMall">
          <el-icon><ArrowLeft /></el-icon>
          <span>继续逛商城</span>
        </button>
        <span class="nav-divider">/</span>
        <span class="nav-current">我的购物车</span>

        <button type="button" class="orders-nav-btn" @click="goOrders">
          <el-icon><Tickets /></el-icon>
          <span>我的商城订单</span>
        </button>
      </nav>

      <StateEmpty v-if="!auth.isLogin" description="登录后可同步并管理您的购物车商品" />
      <StateLoading v-else-if="loading" :rows="6" />
      <StateError v-else-if="error" :description="error" @retry="loadCartData" />

      <template v-else>
        <!-- 购物车空状态 -->
        <div v-if="!cartItems.length" class="empty-cart-card">
          <el-icon :size="64" class="empty-icon"><ShoppingCart /></el-icon>
          <h2 class="empty-title">购物车空空如也</h2>
          <p class="empty-desc">赶紧去挑选心仪的官方周边和潮玩手办吧！</p>
          <button type="button" class="btn-primary" @click="goMall">
            <span>去商城挑选</span>
          </button>
        </div>

        <!-- 购物车主体 -->
        <div v-else class="cart-layout">
          <!-- 左侧：商品列表 -->
          <div class="cart-main">
            <!-- 列表表头 -->
            <div class="cart-header">
              <div class="th-check">
                <el-checkbox
                  :model-value="isAllSelected"
                  @change="toggleSelectAll"
                >
                  全选 ({{ cartItems.length }})
                </el-checkbox>
              </div>
              <div class="th-info">商品信息</div>
              <div class="th-price">单价</div>
              <div class="th-qty">数量</div>
              <div class="th-subtotal">金额</div>
              <div class="th-op">操作</div>
            </div>

            <!-- 列表商品项 -->
            <ul class="cart-list">
              <li
                v-for="item in cartItems"
                :key="item.skuId"
                class="cart-item"
                :class="{ 'out-of-stock': item.availableStock <= 0 }"
              >
                <div class="col-check">
                  <el-checkbox
                    :model-value="selectedSkuIds.has(item.skuId)"
                    :disabled="item.availableStock <= 0"
                    @change="toggleItemSelection(item.skuId)"
                  />
                </div>

                <div class="col-info" @click="router.push(`/mall/product/${item.productId}`)">
                  <div class="item-cover-wrap">
                    <img
                      v-if="item.cover"
                      :src="item.cover"
                      :alt="item.productName"
                      class="item-cover"
                    />
                    <div v-else class="item-cover-fallback">
                      <el-icon><Goods /></el-icon>
                    </div>
                  </div>
                  <div class="item-text">
                    <h3 class="item-name" :title="item.productName">{{ item.productName }}</h3>
                    <span class="item-sku">规格：{{ item.skuName }}</span>
                    <span v-if="item.saleType === 1" class="item-badge-preorder">预售商品</span>
                  </div>
                </div>

                <div class="col-price">
                  <div class="price-val">¥{{ formatMoney(item.memberPrice || item.price) }}</div>
                  <div v-if="item.memberPrice && item.memberPrice < item.price" class="vip-discount-tip">
                    会员折扣
                  </div>
                </div>

                <div class="col-qty">
                  <el-input-number
                    :model-value="item.quantity"
                    :min="1"
                    :max="item.availableStock > 0 ? item.availableStock : 1"
                    :disabled="item.availableStock <= 0 || savingQuantity.has(item.skuId)"
                    size="small"
                    @change="(val: number | undefined) => handleQuantityChange(item, val)"
                  />
                  <span v-if="item.availableStock <= 0" class="stock-warn">缺货</span>
                </div>

                <div class="col-subtotal">
                  ¥{{ formatMoney((item.memberPrice || item.price) * item.quantity) }}
                </div>

                <div class="col-op">
                  <button
                    type="button"
                    class="btn-delete"
                    title="删除"
                    :disabled="removingId === item.skuId"
                    @click="handleRemoveItem(item.skuId)"
                  >
                    <el-icon><Delete /></el-icon>
                  </button>
                </div>
              </li>
            </ul>
          </div>

          <!-- 右侧：结算栏 -->
          <div class="cart-summary">
            <h2 class="summary-title">订单结算汇总</h2>

            <div class="summary-rows">
              <div class="summary-row">
                <span class="row-label">已选商品</span>
                <span class="row-val">{{ selectedItems.length }} 件</span>
              </div>
              <div class="summary-row">
                <span class="row-label">商品原价</span>
                <span class="row-val">¥{{ formatMoney(totalOriginalAmount) }}</span>
              </div>
              <div v-if="totalDiscountAmount > 0" class="summary-row discount-row">
                <span class="row-label">会员优惠</span>
                <span class="row-val">-¥{{ formatMoney(totalDiscountAmount) }}</span>
              </div>
            </div>

            <div class="total-row">
              <span class="total-label">合计应付：</span>
              <div class="total-price">
                <span class="currency">¥</span>
                <span class="amount">{{ formatMoney(totalPayableAmount) }}</span>
              </div>
            </div>

            <button
              type="button"
              class="btn-checkout"
              :disabled="!selectedItems.length"
              @click="handleOpenCheckout"
            >
              <span>去结算 ({{ selectedItems.length }})</span>
            </button>
          </div>
        </div>
      </template>

      <!-- 订单预览结算 Dialog -->
      <el-dialog
        v-model="previewVisible"
        title="确认订单与收货信息"
        width="640px"
        destroy-on-close
      >
        <StateLoading v-if="previewLoading" :rows="4" />
        <div v-else-if="previewData" class="preview-dialog-body">
          <!-- 收货地址选择与维护 -->
          <div class="section-block">
            <div class="block-header">
              <span class="block-title">收货地址</span>
              <button type="button" class="btn-link" @click="openAddAddress">
                + 新增收货地址
              </button>
            </div>

            <div v-if="addresses.length" class="address-options">
              <div class="address-radio-group">
                <div
                  v-for="addr in addresses"
                  :key="addr.id"
                  class="address-card-row"
                  :class="{ selected: selectedAddressId === addr.id }"
                  @click="selectedAddressId = addr.id"
                >
                  <el-radio :value="addr.id" :model-value="selectedAddressId" class="addr-radio-inner">
                    <div class="addr-box">
                      <div class="addr-name-row">
                        <span class="name">{{ addr.receiverName }}</span>
                        <span class="phone">{{ addr.phone }}</span>
                        <span v-if="addr.isDefault" class="default-badge">默认</span>
                      </div>
                      <div class="addr-detail">
                        {{ addr.province || '' }} {{ addr.city || '' }} {{ addr.district || '' }} {{ addr.detail }}
                      </div>
                    </div>
                  </el-radio>

                  <div class="addr-card-actions">
                    <button
                      v-if="!addr.isDefault"
                      type="button"
                      class="addr-mini-btn"
                      title="设为默认"
                      :disabled="settingDefaultId === addr.id"
                      @click.stop="handleSetDefaultAddress(addr)"
                    >
                      设为默认
                    </button>
                    <button
                      type="button"
                      class="addr-mini-btn"
                      title="编辑地址"
                      @click.stop="openEditAddress(addr)"
                    >
                      编辑
                    </button>
                    <button
                      type="button"
                      class="addr-mini-btn del"
                      title="删除地址"
                      :disabled="deletingAddressId === addr.id"
                      @click.stop="handleDeleteAddress(addr)"
                    >
                      删除
                    </button>
                  </div>
                </div>
              </div>
            </div>
            <div v-else class="no-address">
              <span>暂无收货地址，请先点击右上角新增收货地址</span>
            </div>
          </div>

          <!-- 商品清单简览 -->
          <div class="section-block">
            <span class="block-title">商品清单</span>
            <ul class="preview-items">
              <li v-for="it in previewData.items" :key="it.skuId" class="preview-item">
                <span class="it-name">{{ it.productName }} ({{ it.skuName }})</span>
                <span class="it-qty">x{{ it.quantity }}</span>
                <span class="it-price">¥{{ formatMoney(it.payUnitPrice * it.quantity) }}</span>
              </li>
            </ul>
          </div>

          <!-- 订单备注 -->
          <div class="section-block">
            <span class="block-title">订单备注</span>
            <el-input
              v-model="orderRemark"
              placeholder="选填，给卖家的发货特别说明"
              maxlength="100"
              show-word-limit
            />
          </div>

          <!-- 结算总览 -->
          <div class="preview-summary-box">
            <div class="row">
              <span>会员身份：</span>
              <span class="vip-highlight">{{ previewData.memberLevel }} ({{ (previewData.memberDiscountRate * 10).toFixed(1) }} 折)</span>
            </div>
            <div class="row">
              <span>商品总额：</span>
              <span>¥{{ formatMoney(previewData.totalAmount) }}</span>
            </div>
            <div v-if="previewData.memberDiscountAmount > 0" class="row discount">
              <span>会员专属立减：</span>
              <span>-¥{{ formatMoney(previewData.memberDiscountAmount) }}</span>
            </div>
            <div class="row total">
              <span>应付金额：</span>
              <span class="price">¥{{ formatMoney(previewData.payableAmount) }}</span>
            </div>
          </div>
        </div>

        <template #footer>
          <div class="dialog-footer">
            <el-button @click="previewVisible = false">取消</el-button>
            <el-button
              type="primary"
              :loading="submittingOrder"
              :disabled="!selectedAddressId"
              @click="handleConfirmSubmitOrder"
            >
              提交订单
            </el-button>
          </div>
        </template>
      </el-dialog>

      <!-- 新增/编辑收货地址 Dialog -->
      <el-dialog
        v-model="addressDialogVisible"
        :title="addressForm.id ? '编辑收货地址' : '新增收货地址'"
        width="480px"
        append-to-body
      >
        <el-form label-width="84px">
          <el-form-item label="收货人" required>
            <el-input v-model="addressForm.receiverName" placeholder="收货人姓名" maxlength="20" />
          </el-form-item>
          <el-form-item label="联系电话" required>
            <el-input v-model="addressForm.phone" placeholder="手机号码" maxlength="20" />
          </el-form-item>
          <el-form-item label="省份" required>
            <el-input v-model="addressForm.province" placeholder="例如：北京市 / 广东省" maxlength="50" />
          </el-form-item>
          <el-form-item label="城市" required>
            <el-input v-model="addressForm.city" placeholder="例如：北京市 / 广州市" maxlength="50" />
          </el-form-item>
          <el-form-item label="区/县">
            <el-input v-model="addressForm.district" placeholder="例如：海淀区 / 天河区" maxlength="50" />
          </el-form-item>
          <el-form-item label="详细地址" required>
            <el-input v-model="addressForm.detail" type="textarea" :rows="2" placeholder="街道、小区、楼栋及门牌号" maxlength="200" />
          </el-form-item>
          <el-form-item label="默认地址">
            <el-switch v-model="addressForm.isDefault" />
          </el-form-item>
        </el-form>
        <template #footer>
          <el-button @click="addressDialogVisible = false">取消</el-button>
          <el-button type="primary" :loading="savingAddress" @click="handleSaveAddress">保存地址</el-button>
        </template>
      </el-dialog>
    </div>
  </PageContainer>
</template>

<style scoped>
.cart-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.detail-nav {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 13px;
  color: var(--text-secondary, #86909c);
}

.back-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  background: transparent;
  border: none;
  color: var(--text-regular, #4e5969);
  font-size: 13px;
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 4px;
  transition: all 0.2s ease;
}

.back-btn:hover {
  background: var(--bg-secondary, #f2f3f5);
  color: var(--primary-color, #2f54eb);
}

.nav-divider {
  color: var(--border-line, #c9cdd4);
}

.nav-current {
  color: var(--text-primary, #1f2329);
  font-weight: 500;
}

.orders-nav-btn {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: transparent;
  border: 1px solid var(--border-line, #e5e6eb);
  padding: 4px 12px;
  border-radius: 6px;
  color: var(--text-regular, #4e5969);
  font-size: 13px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.orders-nav-btn:hover {
  border-color: var(--primary-color, #2f54eb);
  color: var(--primary-color, #2f54eb);
}

.empty-cart-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 60px 20px;
  background: var(--bg-card, #ffffff);
  border: 1px solid var(--border-line, #ebeef5);
  border-radius: 12px;
  gap: 16px;
}

.empty-icon {
  color: #c9cdd4;
}

.empty-title {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
  color: var(--text-primary, #1f2329);
}

.empty-desc {
  margin: 0;
  font-size: 13px;
  color: var(--text-secondary, #86909c);
}

.btn-primary {
  padding: 8px 24px;
  border-radius: 6px;
  background: var(--primary-color, #2f54eb);
  color: #ffffff;
  border: none;
  font-size: 14px;
  cursor: pointer;
  font-weight: 500;
}

.cart-layout {
  display: grid;
  grid-template-columns: 1fr 320px;
  gap: 24px;
  align-items: start;
}

.cart-main {
  background: var(--bg-card, #ffffff);
  border: 1px solid var(--border-line, #ebeef5);
  border-radius: 12px;
  overflow: hidden;
}

.cart-header {
  display: flex;
  align-items: center;
  padding: 14px 20px;
  background: var(--bg-secondary, #fafafa);
  border-bottom: 1px solid var(--border-line, #f0f2f5);
  font-size: 13px;
  color: var(--text-secondary, #86909c);
  font-weight: 600;
}

.th-check {
  width: 90px;
}

.th-info {
  flex: 1;
}

.th-price {
  width: 110px;
  text-align: right;
}

.th-qty {
  width: 140px;
  text-align: center;
}

.th-subtotal {
  width: 110px;
  text-align: right;
}

.th-op {
  width: 60px;
  text-align: center;
}

.cart-list {
  list-style: none;
  margin: 0;
  padding: 0;
}

.cart-item {
  display: flex;
  align-items: center;
  padding: 16px 20px;
  border-bottom: 1px solid var(--border-line, #f0f2f5);
  transition: background 0.15s ease;
}

.cart-item:hover {
  background: #fafafa;
}

.cart-item.out-of-stock {
  opacity: 0.6;
}

.col-check {
  width: 40px;
}

.col-info {
  display: flex;
  align-items: center;
  gap: 14px;
  flex: 1;
  cursor: pointer;
}

.item-cover-wrap {
  width: 64px;
  height: 64px;
  border-radius: 6px;
  overflow: hidden;
  background: var(--bg-secondary, #f2f3f5);
  flex-shrink: 0;
}

.item-cover {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.item-cover-fallback {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #c0c4cc;
}

.item-text {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.item-name {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary, #1f2329);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.item-sku {
  font-size: 12px;
  color: var(--text-secondary, #86909c);
}

.item-badge-preorder {
  display: inline-block;
  align-self: flex-start;
  font-size: 10px;
  padding: 1px 4px;
  border-radius: 3px;
  background: #fff7e6;
  color: #fa8c16;
}

.col-price {
  width: 110px;
  text-align: right;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;
}

.price-val {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary, #1f2329);
}

.vip-discount-tip {
  font-size: 10px;
  color: #f5222d;
}

.col-qty {
  width: 140px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}

.stock-warn {
  font-size: 11px;
  color: #f5222d;
}

.col-subtotal {
  width: 110px;
  text-align: right;
  font-size: 14px;
  font-weight: 700;
  color: #f5222d;
}

.col-op {
  width: 60px;
  display: flex;
  justify-content: center;
}

.btn-delete {
  background: transparent;
  border: none;
  color: var(--text-secondary, #86909c);
  cursor: pointer;
  padding: 6px;
  border-radius: 4px;
  transition: all 0.2s ease;
}

.btn-delete:hover {
  color: #f5222d;
  background: rgba(245, 34, 45, 0.08);
}

.btn-delete:disabled,
.addr-mini-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.cart-summary {
  padding: 24px;
  background: var(--bg-card, #ffffff);
  border: 1px solid var(--border-line, #ebeef5);
  border-radius: 12px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.summary-title {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: var(--text-primary, #1f2329);
  padding-bottom: 12px;
  border-bottom: 1px solid var(--border-line, #f0f2f5);
}

.summary-rows {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.summary-row {
  display: flex;
  justify-content: space-between;
  font-size: 13px;
  color: var(--text-regular, #4e5969);
}

.discount-row {
  color: #52c41a;
}

.total-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  padding-top: 14px;
  border-top: 1px solid var(--border-line, #f0f2f5);
}

.total-label {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary, #1f2329);
}

.total-price {
  display: flex;
  align-items: baseline;
  color: #f5222d;
}

.total-price .currency {
  font-size: 14px;
  font-weight: 700;
}

.total-price .amount {
  font-size: 22px;
  font-weight: 800;
}

.btn-checkout {
  width: 100%;
  height: 44px;
  border-radius: 8px;
  border: none;
  background: linear-gradient(135deg, #f5222d 0%, #cf1322 100%);
  color: #ffffff;
  font-size: 15px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.2s ease;
}

.btn-checkout:hover:enabled {
  opacity: 0.92;
  box-shadow: 0 4px 12px rgba(245, 34, 45, 0.3);
}

.btn-checkout:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.preview-dialog-body {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.section-block {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.block-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.block-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary, #1f2329);
}

.btn-link {
  background: transparent;
  border: none;
  color: var(--primary-color, #2f54eb);
  font-size: 12px;
  cursor: pointer;
}

.address-radio-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 100%;
}

.address-card-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  padding: 8px 12px;
  border: 1px solid var(--border-line, #ebeef5);
  border-radius: 8px;
  background: var(--bg-card, #ffffff);
  cursor: pointer;
  transition: all 0.2s ease;
}

.address-card-row.selected {
  border-color: var(--primary-color, #2f54eb);
  background: rgba(47, 84, 235, 0.02);
}

.addr-radio-inner {
  flex: 1;
  margin-right: 0;
  height: auto;
}

.addr-card-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
  margin-left: 12px;
}

.addr-mini-btn {
  background: transparent;
  border: none;
  font-size: 11px;
  color: var(--text-secondary, #86909c);
  cursor: pointer;
  padding: 2px 6px;
  border-radius: 4px;
  transition: all 0.15s ease;
}

.addr-mini-btn:hover {
  background: rgba(0, 0, 0, 0.05);
  color: var(--primary-color, #2f54eb);
}

.addr-mini-btn.del:hover {
  background: #fff1f0;
  color: #f5222d;
}

.addr-box {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.addr-name-row {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
}

.name {
  font-weight: 600;
}

.phone {
  color: var(--text-secondary, #86909c);
}

.default-badge {
  font-size: 10px;
  padding: 1px 4px;
  background: #f0f5ff;
  color: var(--primary-color, #2f54eb);
  border-radius: 3px;
}

.addr-detail {
  font-size: 12px;
  color: var(--text-regular, #4e5969);
}

.preview-items {
  list-style: none;
  margin: 0;
  padding: 8px 12px;
  background: var(--bg-secondary, #fafafa);
  border-radius: 6px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 12px;
}

.preview-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.it-name {
  flex: 1;
  color: var(--text-regular, #4e5969);
}

.it-qty {
  width: 60px;
  text-align: center;
  color: var(--text-secondary, #86909c);
}

.it-price {
  font-weight: 600;
}

.preview-summary-box {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 12px;
  background: #fff7e6;
  border-radius: 6px;
  font-size: 13px;
}

.preview-summary-box .row {
  display: flex;
  justify-content: space-between;
}

.vip-highlight {
  font-weight: 600;
  color: #fa8c16;
}

.preview-summary-box .discount {
  color: #52c41a;
}

.preview-summary-box .total {
  font-weight: 700;
  border-top: 1px dashed #ffd591;
  padding-top: 6px;
  margin-top: 4px;
}

.preview-summary-box .price {
  color: #f5222d;
  font-size: 16px;
}

@media (max-width: 800px) {
  .cart-layout {
    grid-template-columns: 1fr;
  }
}
</style>

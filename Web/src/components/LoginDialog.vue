<script setup lang="ts">
import { nextTick, ref } from 'vue';
import { Close, FullScreen } from '@element-plus/icons-vue';
import mascot22Open from '@/assets/images/22_open.png';
import mascot22Close from '@/assets/images/22_close.png';
import mascot33Open from '@/assets/images/33_open.png';
import mascot33Close from '@/assets/images/33_close.png';
import LoginPanel from './LoginPanel.vue';
const visible = defineModel<boolean>({ default: false });
const panelRef = ref<InstanceType<typeof LoginPanel>>();
const isEyesClosed = ref(false);
function handleOpen() {
  isEyesClosed.value = false;
  nextTick(() => panelRef.value?.resetToLogin());
}
</script>
<template>
  <el-dialog v-model="visible" width="880px" align-center class="bili-login-dialog" title="登录 PEMS" :show-close="false" append-to-body @open="handleOpen">
    <div class="dialog-container">
      <button type="button" class="close-btn" aria-label="关闭登录窗口" @click="visible = false"><el-icon :size="24"><Close /></el-icon></button>
      <div class="dialog-content-body">
        <div class="qrcode-side">
          <h3>扫描二维码登录</h3>
          <div class="qrcode-card"><el-icon :size="62" aria-hidden="true"><FullScreen /></el-icon><span>扫码登录暂未开放</span></div>
          <p>欢迎来到 PEMS<br />请使用右侧账号密码登录</p>
        </div>
        <div class="vertical-divider" aria-hidden="true"></div>
        <div class="form-side"><LoginPanel ref="panelRef" variant="dialog" :show-agreement="false" @eyes-change="isEyesClosed = $event" @success="visible = false" /></div>
      </div>
      <div class="dialog-footer"><p>登录后，与喜欢的内容和创作者相遇</p><p>首次使用？点击注册，创建你的 PEMS 账号</p></div>
      <img :src="isEyesClosed ? mascot22Close : mascot22Open" alt="" class="mascot mascot-left" aria-hidden="true" />
      <img :src="isEyesClosed ? mascot33Close : mascot33Open" alt="" class="mascot mascot-right" aria-hidden="true" />
    </div>
  </el-dialog>
</template>
<style scoped>
.dialog-container { position: relative; width: 100%; padding: 56px 56px 32px; box-sizing: border-box; background: #fff; color: #18191c; border-radius: 14px; overflow: hidden; }
.dialog-content-body { display: flex; align-items: flex-start; min-height: 310px; }
.close-btn { position: absolute; top: 16px; right: 16px; display: grid; place-items: center; width: 36px; height: 36px; border: 0; border-radius: 50%; background: transparent; color: #61666d; cursor: pointer; }
.close-btn:hover { background: #f1f2f3; color: #18191c; }
.close-btn:focus-visible { outline: 2px solid #00aeec; outline-offset: 2px; }
.qrcode-side { flex: 0 0 230px; text-align: center; }
.qrcode-side h3 { margin: 0 0 28px; font-size: 20px; line-height: 28px; font-weight: 500; }
.qrcode-card { width: 180px; height: 180px; margin: 0 auto; display: flex; flex-direction: column; justify-content: center; align-items: center; gap: 18px; border: 1px solid #e3e5e7; border-radius: 10px; background: #fafbfc; color: #b8c1cc; }
.qrcode-card span { font-size: 13px; color: #9499a0; }
.qrcode-side p { margin: 18px 0 0; font-size: 13px; line-height: 22px; color: #61666d; }
.vertical-divider { flex: 0 0 1px; min-height: 270px; margin: 48px 32px 0; background: #e3e5e7; }
.form-side { flex: 1; min-width: 0; }
.dialog-footer { position: relative; z-index: 2; margin-top: 38px; padding: 0 64px; text-align: center; }
.dialog-footer p { margin: 0; font-size: 12px; line-height: 21px; color: #9499a0; }
.mascot { position: absolute; bottom: 0; width: 106px; height: auto; pointer-events: none; user-select: none; }
.mascot-left { left: 0; }.mascot-right { right: 0; }
@media (max-width: 760px) { .dialog-container { padding: 56px 28px 32px; } .qrcode-side, .vertical-divider { display: none; } .form-side { max-width: 440px; margin: 0 auto; } .dialog-footer { padding: 0 24px; margin-top: 32px; } .mascot { width: 62px; } }
@media (max-width: 400px) { .dialog-container { padding-inline: 20px; } .mascot { width: 44px; } .dialog-footer { padding: 0 12px; } }
</style>
<style>
.el-dialog.bili-login-dialog { max-width: calc(100vw - 32px); max-height: calc(100dvh - 32px); padding: 0; border-radius: 14px; background: #fff; box-shadow: 0 16px 64px #0003; overflow: auto; }
.el-dialog.bili-login-dialog .el-dialog__header { display: none; }
.el-dialog.bili-login-dialog .el-dialog__body { padding: 0; }
</style>

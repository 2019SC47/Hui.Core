<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { BACKGROUND_LIST } from '@/constants/backgrounds';

const background = defineModel<string>({ required: true });
const visible = defineModel<boolean>('visible', { default: false });
const draft = ref(background.value);
const preview = computed(() => BACKGROUND_LIST.find((item) => item.file === draft.value));
const positionLabels = { left: '左侧表单', center: '居中表单', right: '右侧表单' };

watch(visible, (opened) => {
  if (opened) draft.value = background.value;
});

function applyBackground() {
  background.value = draft.value;
  visible.value = false;
}
</script>

<template>
  <el-dialog
    v-model="visible"
    title="登录背景"
    width="780px"
    align-center
    append-to-body
    class="login-background-dialog"
    modal-class="login-background-mask"
  >
    <template #header>
      <div class="background-picker-heading">
        <h2>登录背景</h2>
        <p>选择喜欢的风景，预览后应用到登录页</p>
      </div>
    </template>

    <div v-if="preview" class="background-picker-preview">
      <img :src="preview.file" :alt="preview.name" />
      <div class="background-preview-caption">
        <span class="background-preview-name">{{ preview.name }}</span>
        <span>{{ positionLabels[preview.loginPosition ?? 'center'] }}</span>
      </div>
    </div>

    <div class="background-picker-list-heading">
      <span>全部背景</span>
      <span>{{ BACKGROUND_LIST.length }} 张</span>
    </div>
    <div class="background-picker-grid" role="group" aria-label="可选背景">
      <label
        v-for="item in BACKGROUND_LIST"
        :key="item.id"
        class="background-picker-option"
        :class="{ 'is-selected': draft === item.file }"
      >
        <input v-model="draft" type="radio" name="login-background" :value="item.file" :aria-label="item.name" />
        <div class="background-option-image">
          <img :src="item.file" alt="" loading="lazy" />
          <span v-if="background === item.file" class="background-current-label">使用中</span>
          <span v-if="draft === item.file" class="background-selected-mark" aria-hidden="true">✓</span>
        </div>
        <div class="background-option-caption">
          <span>{{ item.name }}</span>
          <span>{{ positionLabels[item.loginPosition ?? 'center'] }}</span>
        </div>
      </label>
    </div>

    <template #footer>
      <div class="background-picker-footer">
        <span>选择将保存在此浏览器</span>
        <div class="background-picker-actions">
          <button type="button" class="background-picker-cancel" @click="visible = false">取消</button>
          <button type="button" class="background-picker-apply" @click="applyBackground">应用背景</button>
        </div>
      </div>
    </template>
  </el-dialog>
</template>

<style>
.login-background-mask {
  background: rgba(15, 28, 49, .48);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
}

.el-dialog.login-background-dialog {
  width: min(780px, calc(100vw - 40px));
  max-height: calc(100dvh - 48px);
  display: flex;
  flex-direction: column;
  padding: 0;
  overflow: hidden;
  border: 1px solid rgba(255, 255, 255, .85);
  border-radius: 20px;
  background: rgba(242, 247, 255, .97);
  color: #20385f;
  box-shadow: 0 24px 80px rgba(8, 24, 52, .28);
  --el-text-color-primary: #20385f;
  --el-color-primary: #2563eb;
}

.login-background-dialog .el-dialog__header {
  flex-shrink: 0;
  margin: 0;
  padding: 28px 32px 22px;
}

.background-picker-heading h2 {
  margin: 0 0 8px;
  color: #20385f;
  font-size: 22px;
  font-weight: 600;
  line-height: 1.4;
}

.background-picker-heading p {
  margin: 0;
  color: #637695;
  font-size: 13px;
  line-height: 1.6;
}

.login-background-dialog .el-dialog__headerbtn {
  top: 20px;
  right: 20px;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: #e7eef8;
}

.login-background-dialog .el-dialog__headerbtn:hover {
  background: #dce7f7;
}

.login-background-dialog .el-dialog__body {
  min-height: 0;
  padding: 0 32px 24px;
  overflow-y: auto;
  overscroll-behavior: contain;
}

.background-picker-preview {
  position: relative;
  aspect-ratio: 3.2;
  overflow: hidden;
  border-radius: 12px;
  background: #dce5f1;
}

.background-picker-preview > img,
.background-option-image img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.background-preview-caption {
  position: absolute;
  inset: auto 0 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 28px 20px 16px;
  background: linear-gradient(transparent, rgba(12, 24, 42, .72));
  color: #fff;
  font-size: 12px;
}

.background-preview-name {
  font-size: 16px;
  font-weight: 500;
}

.background-picker-list-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 24px 0 12px;
  color: #405879;
  font-size: 13px;
  font-weight: 500;
}

.background-picker-list-heading span:last-child {
  color: #6c7f9a;
  font-size: 12px;
  font-weight: 400;
}

.background-picker-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px;
}

.background-picker-option {
  position: relative;
  min-width: 0;
  padding: 5px;
  border: 2px solid transparent;
  border-radius: 12px;
  background: #fff;
  cursor: pointer;
  transition: border-color .15s, background .15s;
}

.background-picker-option:hover {
  border-color: #b5c9e9;
}

.background-picker-option.is-selected {
  border-color: #4e82dd;
  background: #edf3ff;
}

.background-picker-option:focus-within {
  outline: 3px solid #89aceb;
  outline-offset: 3px;
}

.background-picker-option input {
  position: absolute;
  width: 1px;
  height: 1px;
  opacity: 0;
}

.background-option-image {
  position: relative;
  aspect-ratio: 16 / 9;
  overflow: hidden;
  border-radius: 7px;
  background: #dce5f1;
}

.background-current-label {
  position: absolute;
  top: 8px;
  left: 8px;
  padding: 3px 7px;
  border-radius: 5px;
  background: rgba(18, 37, 66, .75);
  color: #fff;
  font-size: 10px;
}

.background-selected-mark {
  position: absolute;
  right: 8px;
  bottom: 8px;
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  border: 2px solid #fff;
  border-radius: 50%;
  background: #4079de;
  color: #fff;
  font-size: 13px;
}

.background-option-caption {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 10px 6px 6px;
  color: #2c456a;
  font-size: 13px;
  line-height: 1.5;
}

.background-option-caption span:last-child {
  color: #6b7e99;
  font-size: 11px;
}

.login-background-dialog .el-dialog__footer {
  flex-shrink: 0;
  padding: 18px 32px;
  border-top: 1px solid #dde5f1;
}

.background-picker-footer,
.background-picker-actions {
  display: flex;
  align-items: center;
  gap: 12px;
}

.background-picker-footer {
  justify-content: space-between;
  color: #6b7e99;
  font-size: 12px;
}

.background-picker-actions button {
  min-height: 40px;
  padding: 0 20px;
  border-radius: 8px;
  font-size: 13px;
  cursor: pointer;
}

.background-picker-cancel {
  border: 1px solid #d7e0ee;
  background: transparent;
  color: #405879;
}

.background-picker-cancel:hover {
  background: #e7eef8;
}

.background-picker-apply {
  border: 1px solid #326cd3;
  background: #326cd3;
  color: #fff;
}

.background-picker-apply:hover {
  background: #245ab9;
}

.background-picker-actions button:focus-visible {
  outline: 3px solid #89aceb;
  outline-offset: 3px;
}

@media (max-width: 600px) {
  .el-dialog.login-background-dialog {
    width: calc(100vw - 24px);
    max-height: calc(100dvh - 32px);
    border-radius: 16px;
  }
  .login-background-dialog .el-dialog__header {
    padding: 24px 20px 18px;
  }
  .login-background-dialog .el-dialog__headerbtn {
    top: 16px;
    right: 12px;
  }
  .background-picker-heading h2 {
    font-size: 20px;
  }
  .background-picker-heading p {
    padding-right: 24px;
    font-size: 12px;
  }
  .login-background-dialog .el-dialog__body {
    padding: 0 20px 20px;
  }
  .background-picker-preview {
    aspect-ratio: 2;
  }
  .background-picker-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }
  .login-background-dialog .el-dialog__footer {
    padding: 16px 20px max(16px, env(safe-area-inset-bottom));
  }
  .background-picker-footer {
    flex-wrap: wrap;
  }
  .background-picker-actions {
    width: 100%;
    justify-content: flex-end;
  }
  .background-picker-actions button {
    min-height: 44px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .background-picker-option {
    transition: none;
  }
}
</style>

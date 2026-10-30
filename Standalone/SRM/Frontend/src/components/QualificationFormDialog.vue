<template>
  <el-dialog
    :model-value="visible"
    :title="isEdit ? '编辑资质' : '登记资质'"
    width="640px"
    :close-on-click-modal="false"
    @update:model-value="$emit('update:visible', $event)"
    @closed="resetForm"
  >
    <el-alert
      v-if="attachmentNotice"
      :title="attachmentNotice"
      type="info"
      :closable="false"
      class="form-notice"
    />
    <el-form ref="formRef" :model="form" :rules="rules" label-width="88px" :disabled="submitting">
      <el-form-item label="供应商" prop="supplierId">
        <el-select
          v-model="form.supplierId"
          filterable
          remote
          :remote-method="searchSuppliers"
          :loading="supplierLoading"
          placeholder="输入编码或名称搜索"
          style="width: 100%"
          :disabled="isEdit"
        >
          <el-option v-for="item in suppliers" :key="item.id" :value="item.id" :label="`${item.code} ${item.name}`" />
        </el-select>
      </el-form-item>
      <el-form-item label="类别" prop="category">
        <el-input v-model="form.category" maxlength="50" show-word-limit placeholder="如：营业执照 / 体系认证 / 准入材料" />
      </el-form-item>
      <el-form-item label="名称" prop="name">
        <el-input v-model="form.name" maxlength="200" show-word-limit placeholder="资质或材料名称" />
      </el-form-item>
      <el-form-item label="生效日期" prop="effectiveFrom">
        <el-date-picker v-model="form.effectiveFrom" type="date" value-format="YYYY-MM-DD" style="width: 100%" />
      </el-form-item>
      <el-form-item label="有效期至" prop="validUntil">
        <el-date-picker
          v-model="form.validUntil"
          type="date"
          value-format="YYYY-MM-DD"
          placeholder="留空表示长期有效"
          style="width: 100%"
        />
      </el-form-item>
      <el-form-item label="备注" prop="remark">
        <el-input v-model="form.remark" type="textarea" :rows="2" maxlength="500" show-word-limit />
      </el-form-item>
      <el-form-item v-if="isEdit && attachments.length > 0" label="附件">
        <div class="form-attachments">
          <div v-for="item in attachments" :key="item.fileId" class="form-attachment">
            {{ item.fileName }}
          </div>
        </div>
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="$emit('update:visible', false)" :disabled="submitting">取消</el-button>
      <el-button type="primary" :loading="submitting" @click="handleSubmit">保存</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { reactive, ref, watch } from 'vue'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import { ApiError } from '../api/client'
import {
  getQualificationApi,
  getSupplierOptionsApi,
  saveQualificationApi,
  type Attachment,
  type Qualification,
  type SupplierOption
} from '../api/srm'

const props = defineProps<{
  visible: boolean
  editing: Qualification | null
}>()

const emit = defineEmits<{
  'update:visible': [value: boolean]
  saved: [id: string]
}>()

const isEdit = ref(false)
const attachments = ref<Attachment[]>([])
const attachmentNotice =
  '附件编辑通道待定（上传/下载通道裁决中），当前登记后如需调整附件请联系管理员在服务端维护。'

const formRef = ref<FormInstance>()
const submitting = ref(false)
const supplierLoading = ref(false)
const suppliers = ref<SupplierOption[]>([])

const form = reactive({
  supplierId: '',
  category: '',
  name: '',
  effectiveFrom: '',
  validUntil: '' as string | null,
  remark: ''
})

const rules: FormRules = {
  supplierId: [{ required: true, message: '请选择供应商', trigger: 'change' }],
  category: [
    { required: true, message: '请填写类别', trigger: 'blur' },
    { max: 50, message: '类别最长 50 字', trigger: 'blur' }
  ],
  name: [
    { required: true, message: '请填写名称', trigger: 'blur' },
    { max: 200, message: '名称最长 200 字', trigger: 'blur' }
  ],
  effectiveFrom: [{ required: true, message: '请选择生效日期', trigger: 'change' }]
}

let expectedRevision = 0

watch(
  () => props.visible,
  (opened) => {
    if (!opened) return
    isEdit.value = Boolean(props.editing)
    if (props.editing) {
      const item = props.editing
      form.supplierId = item.supplierId
      form.category = item.category
      form.name = item.name
      form.effectiveFrom = item.effectiveFrom.slice(0, 10)
      form.validUntil = item.validUntil ? item.validUntil.slice(0, 10) : null
      form.remark = item.remark ?? ''
      expectedRevision = item.revision
      suppliers.value = [{ id: item.supplierId, code: item.supplierCode, name: item.supplierName }]
      attachments.value = []
      void loadAttachments()
    } else {
      resetForm()
      void searchSuppliers('')
    }
  }
)

async function loadAttachments(): Promise<void> {
  if (!props.editing) return
  try {
    const detail = await getQualificationApi(props.editing.id)
    attachments.value = detail.attachments
  } catch {
    attachments.value = []
  }
}

async function searchSuppliers(keyword: string): Promise<void> {
  supplierLoading.value = true
  try {
    suppliers.value = await getSupplierOptionsApi(keyword || undefined)
  } catch (error) {
    ElMessage.error(error instanceof ApiError ? error.message : '供应商列表加载失败')
  } finally {
    supplierLoading.value = false
  }
}

function resetForm(): void {
  form.supplierId = ''
  form.category = ''
  form.name = ''
  form.effectiveFrom = ''
  form.validUntil = null
  form.remark = ''
  expectedRevision = 0
  attachments.value = []
  formRef.value?.clearValidate()
}

async function handleSubmit(): Promise<void> {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return
  submitting.value = true
  try {
    const result = await saveQualificationApi({
      id: isEdit.value ? props.editing!.id : undefined,
      commandId: crypto.randomUUID(),
      expectedRevision,
      supplierId: form.supplierId,
      category: form.category.trim(),
      name: form.name.trim(),
      effectiveFrom: form.effectiveFrom,
      validUntil: form.validUntil || null,
      remark: form.remark.trim() || null
    })
    expectedRevision = result.revision
    ElMessage.success(result.replayed ? '该保存命令此前已生效，未重复写入。' : '保存成功')
    emit('saved', result.id)
    emit('update:visible', false)
  } catch (error) {
    ElMessage.error(error instanceof ApiError ? error.message : '保存失败，请稍后重试')
  } finally {
    submitting.value = false
  }
}
</script>

<style scoped>
.form-notice { margin-bottom: 16px; }
.form-attachments { display: flex; flex-direction: column; gap: 4px; }
.form-attachment { font-size: 13px; color: #4a5a6c; }
</style>

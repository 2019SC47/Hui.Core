<template>
  <div class="form-designer">
    <aside class="palette">
      <h3>字段组件</h3>
      <p>拖到中间，或点击添加</p>
      <button
        v-for="control in controls"
        :key="control.type"
        type="button"
        class="palette-item"
        draggable="true"
        @dragstart="startNewDrag($event, control.type)"
        @click="addField(control.type, fields.length)"
      >
        <span>{{ control.name }}</span><span class="add-mark">＋</span>
      </button>
    </aside>

    <div class="form-stage">
      <div class="stage-heading">
        <div>
          <h3>表单画布</h3>
          <p>拖动字段调整顺序，右侧配置属性</p>
        </div>
        <span>{{ fields.length }} 个字段</span>
      </div>
      <div class="form-canvas" @dragover.prevent @drop.prevent="dropAt($event, fields.length)">
        <div v-if="fields.length === 0" class="empty-stage">将左侧字段拖到这里开始设计表单</div>
        <div
          v-for="(field, index) in fields"
          :key="field.id"
          class="field-card"
          :class="{ selected: field.id === selectedId }"
          draggable="true"
          @click="selectedId = field.id"
          @dragstart="startMoveDrag($event, index)"
          @dragover.prevent
          @drop.stop.prevent="dropAt($event, index)"
        >
          <div class="field-top">
            <span class="drag-handle">⋮⋮</span>
            <strong>{{ field.label || '未命名字段' }}</strong>
            <span v-if="field.required" class="required">*</span>
            <small>{{ field.key || '未设置 key' }}</small>
          </div>
          <el-input v-if="field.controlType === 'text'" :placeholder="field.placeholder || '请输入'" disabled />
          <el-input v-else-if="field.controlType === 'textarea'" type="textarea" :rows="2" :placeholder="field.placeholder || '请输入'" disabled />
          <el-input v-else-if="field.controlType === 'number' || field.controlType === 'currency'" :placeholder="field.placeholder || '请输入数字'" disabled />
          <el-input v-else-if="field.controlType === 'date' || field.controlType === 'datetime'" placeholder="请选择日期" disabled />
          <el-select v-else-if="field.controlType === 'select'" placeholder="请选择" disabled />
          <el-switch v-else-if="field.controlType === 'switch'" disabled />
          <div v-else class="unsupported-control">{{ field.controlType }}</div>
        </div>
      </div>
    </div>

    <aside class="inspector">
      <template v-if="selectedField">
        <div class="inspector-heading">
          <h3>字段属性</h3>
          <el-button type="danger" link @click="removeSelected">删除</el-button>
        </div>
        <el-form label-position="top" size="small">
          <el-form-item label="字段标题">
            <el-input :model-value="selectedField.label" @update:model-value="updateSelected('label', $event)" />
          </el-form-item>
          <el-form-item label="字段 key">
            <el-input :model-value="selectedField.key" :disabled="published" @update:model-value="updateSelected('key', $event)" />
            <span v-if="published" class="hint">已发布字段的 key 保持稳定</span>
          </el-form-item>
          <el-form-item label="控件类型">
            <el-input :model-value="selectedField.controlType" disabled />
          </el-form-item>
          <el-form-item label="提示文字">
            <el-input :model-value="selectedField.placeholder" @update:model-value="updateSelected('placeholder', $event)" />
          </el-form-item>
          <el-form-item label="占位宽度">
            <el-radio-group :model-value="selectedField.span" @update:model-value="updateSelected('span', Number($event) === 12 ? 12 : 24)">
              <el-radio-button :value="12">半行</el-radio-button>
              <el-radio-button :value="24">整行</el-radio-button>
            </el-radio-group>
          </el-form-item>
          <el-form-item label="必填">
            <el-switch :model-value="selectedField.required" @update:model-value="updateSelected('required', Boolean($event))" />
          </el-form-item>
          <el-form-item v-if="selectedField.controlType === 'select'" label="选项（一行一个）">
            <el-input
              type="textarea"
              :rows="5"
              :model-value="selectedField.options.join('\n')"
              @update:model-value="updateSelected('options', $event.split('\n').map((item: string) => item.trim()).filter(Boolean))"
            />
          </el-form-item>
        </el-form>
      </template>
      <div v-else class="inspector-empty">选择画布中的字段以编辑属性</div>
    </aside>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'

export interface DesignerField {
  id: string
  componentId: string
  layoutId: string
  key: string
  label: string
  dataType: string
  controlType: string
  placeholder: string
  required: boolean
  span: 12 | 24
  options: string[]
}

const props = defineProps<{ modelValue: DesignerField[]; published: boolean }>()
const emit = defineEmits<{ (event: 'update:modelValue', value: DesignerField[]): void }>()
const fields = computed(() => props.modelValue)
const selectedId = ref('')
const selectedField = computed(() => fields.value.find(field => field.id === selectedId.value))

const controls = [
  { type: 'text', name: '单行文本', dataType: 'string' },
  { type: 'textarea', name: '多行文本', dataType: 'string' },
  { type: 'number', name: '数字', dataType: 'decimal' },
  { type: 'currency', name: '金额', dataType: 'decimal' },
  { type: 'date', name: '日期', dataType: 'date' },
  { type: 'datetime', name: '日期时间', dataType: 'datetime' },
  { type: 'select', name: '下拉选项', dataType: 'string' },
  { type: 'switch', name: '开关', dataType: 'boolean' }
]

function addField(type: string, index: number) {
  const control = controls.find(item => item.type === type)
  if (!control) return
  const id = crypto.randomUUID()
  let fieldNumber = fields.value.length + 1
  while (fields.value.some(field => field.key === `field_${fieldNumber}`)) fieldNumber++
  const field: DesignerField = {
    id, componentId: crypto.randomUUID(), layoutId: crypto.randomUUID(),
    key: `field_${fieldNumber}`, label: control.name,
    dataType: control.dataType, controlType: type, placeholder: '',
    required: false, span: 24, options: []
  }
  const next = [...fields.value]
  next.splice(index, 0, field)
  emit('update:modelValue', next)
  selectedId.value = id
}

function startNewDrag(event: DragEvent, type: string) {
  event.dataTransfer?.setData('application/x-pems-form', JSON.stringify({ type }))
}

function startMoveDrag(event: DragEvent, index: number) {
  event.dataTransfer?.setData('application/x-pems-form', JSON.stringify({ index }))
}

function dropAt(event: DragEvent, index: number) {
  const raw = event.dataTransfer?.getData('application/x-pems-form')
  if (!raw) return
  const dragged = JSON.parse(raw) as { type?: string; index?: number }
  if (dragged.type) {
    addField(dragged.type, index)
    return
  }
  if (dragged.index === undefined || dragged.index === index) return
  const next = [...fields.value]
  const [field] = next.splice(dragged.index, 1)
  next.splice(dragged.index < index ? index - 1 : index, 0, field)
  emit('update:modelValue', next)
}

function updateSelected<K extends keyof DesignerField>(key: K, value: DesignerField[K]) {
  emit('update:modelValue', fields.value.map(field =>
    field.id === selectedId.value ? { ...field, [key]: value } : field))
}

function removeSelected() {
  emit('update:modelValue', fields.value.filter(field => field.id !== selectedId.value))
  selectedId.value = ''
}
</script>

<style scoped lang="scss">
.form-designer { display: grid; grid-template-columns: 190px minmax(300px, 1fr) 260px; min-height: 560px; border: 1px solid var(--el-border-color-light); background: var(--el-bg-color); }
.palette, .inspector { padding: 16px; border-right: 1px solid var(--el-border-color-light); }
.inspector { border-right: 0; border-left: 1px solid var(--el-border-color-light); }
h3 { margin: 0 0 6px; font-size: 15px; }
p, .hint { margin: 0 0 16px; color: var(--el-text-color-secondary); font-size: 12px; }
.palette-item { width: 100%; display: flex; justify-content: space-between; padding: 10px 12px; margin-bottom: 8px; border: 1px solid var(--el-border-color); border-radius: var(--pems-radius); background: var(--el-fill-color-blank); color: var(--el-text-color-primary); cursor: grab; text-align: left; }
.palette-item:hover { border-color: var(--el-color-primary); }
.add-mark { color: var(--el-color-primary); }
.form-stage { padding: 20px 24px; background: var(--el-fill-color-lighter); }
.stage-heading, .inspector-heading { display: flex; align-items: start; justify-content: space-between; margin-bottom: 16px; }
.stage-heading span { color: var(--el-text-color-secondary); font-size: 12px; }
.form-canvas { min-height: 460px; padding: 20px; border: 1px solid var(--el-border-color-light); background: var(--el-bg-color); border-radius: var(--pems-radius); }
.empty-stage, .inspector-empty { color: var(--el-text-color-secondary); text-align: center; padding: 80px 12px; font-size: 13px; }
.field-card { margin-bottom: 12px; padding: 14px; border: 1px solid var(--el-border-color-light); border-radius: var(--pems-radius); cursor: pointer; background: var(--el-bg-color); }
.field-card.selected { border-color: var(--el-color-primary); background: var(--el-color-primary-light-9); }
.field-top { display: flex; align-items: center; gap: 6px; margin-bottom: 10px; font-size: 13px; }
.field-top small { margin-left: auto; color: var(--el-text-color-secondary); }
.drag-handle { color: var(--el-text-color-placeholder); cursor: grab; }
.required { color: var(--el-color-danger); }
.unsupported-control { font-size: 12px; color: var(--el-text-color-secondary); }
@media (max-width: 1080px) { .form-designer { grid-template-columns: 150px minmax(260px, 1fr); } .inspector { grid-column: 1 / -1; border-left: 0; border-top: 1px solid var(--el-border-color-light); } }
</style>

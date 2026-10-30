<template>
  <div class="page">
    <header class="page-header">
      <div>
        <h2>宿舍管理</h2>
        <p>楼→房→床三级维护与入住/调宿/退宿；性别限制只允许 MALE / FEMALE / MIXED，分配由 Core 校验性别匹配</p>
      </div>
    </header>

    <el-tabs v-model="tab">
      <el-tab-pane label="宿舍楼" name="buildings">
        <div class="toolbar">
          <el-select v-model="bQuery.schoolId" placeholder="全部学校" clearable filterable style="width: 190px" @change="onBSchoolChange">
            <el-option v-for="item in schools" :key="item.id" :label="item.name" :value="item.id" />
          </el-select>
          <el-select v-model="bQuery.campusId" placeholder="全部校区" clearable filterable remote reserve-keyword :remote-method="searchCampusOptions" style="width: 180px" @change="() => loadBuildings()">
            <el-option v-for="item in campusOptions" :key="item.id" :label="item.name" :value="item.id" />
          </el-select>
          <el-button type="primary" @click="openBuildingForm()">新增宿舍楼</el-button>
        </div>
        <div style="display:flex;justify-content:flex-end;margin-bottom:8px">
        <GridColumnSetting grid-key="school-dormitory-index" :columns="columns" @change="columns = $event" />
      </div>
      <el-table v-loading="bLoading" :data="buildings" border>
          <el-table-column v-if="isColVisible('code')" prop="code" label="编码" width="130" />
          <el-table-column v-if="isColVisible('name')" prop="name" label="名称" min-width="150" />
          <el-table-column v-if="isColVisible('校区')" label="校区" min-width="140">
            <template #default="{ row }">{{ row.campusName || '—' }}</template>
          </el-table-column>
          <el-table-column v-if="isColVisible('性别限制')" label="性别限制" width="110">
            <template #default="{ row }">{{ GENDER_LIMIT[row.genderLimit] || row.genderLimit }}</template>
          </el-table-column>
          <el-table-column v-if="isColVisible('启用')" label="启用" width="80" align="center">
            <template #default="{ row }">
              <el-tag :type="row.enabled ? 'success' : 'info'" size="small">{{ row.enabled ? '启用' : '停用' }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="140" fixed="right">
            <template #default="{ row }">
              <el-button link type="primary" @click="openBuildingForm(row as SchoolDormitoryBuildingDto)">编辑</el-button>
              <el-button link type="danger" @click="removeBuilding(row as SchoolDormitoryBuildingDto)">删除</el-button>
            </template>
          </el-table-column>
          <template #empty>
            <ErrorState v-if="bError" @retry="loadBuildings" />
            <EmptyState v-else description="暂无宿舍楼" />
          </template>
        </el-table>
        <PaginationBar
          :page-index="bQuery.pageIndex ?? 1"
          :page-size="bQuery.pageSize ?? 20"
          :total="bTotal"
          @change="handlePageChange"
          @refresh="loadBuildings"
        />
      </el-tab-pane>

      <el-tab-pane label="房间" name="rooms">
        <div class="toolbar">
          <el-select v-model="rQuery.schoolId" placeholder="全部学校" clearable filterable style="width: 190px" @change="onRSchoolChange">
            <el-option v-for="item in schools" :key="item.id" :label="item.name" :value="item.id" />
          </el-select>
          <el-select v-model="rQuery.buildingId" placeholder="全部宿舍楼" clearable filterable remote reserve-keyword :remote-method="searchRoomBuildings" style="width: 190px" @change="() => loadRooms()">
            <el-option v-for="item in roomBuildingOptions" :key="item.id" :label="item.name" :value="item.id" />
          </el-select>
          <el-button type="primary" @click="openRoomForm()">新增房间</el-button>
        </div>
        <el-table v-loading="rLoading" :data="rooms" border>
          <el-table-column prop="roomNo" label="房号" width="110" />
          <el-table-column prop="name" label="名称" min-width="140" />
          <el-table-column label="宿舍楼" min-width="140">
            <template #default="{ row }">{{ row.buildingName || '—' }}</template>
          </el-table-column>
          <el-table-column prop="floor" label="楼层" width="80" align="center" />
          <el-table-column label="性别限制" width="110">
            <template #default="{ row }">{{ GENDER_LIMIT[row.genderLimit] || row.genderLimit }}</template>
          </el-table-column>
          <el-table-column label="启用" width="80" align="center">
            <template #default="{ row }">
              <el-tag :type="row.enabled ? 'success' : 'info'" size="small">{{ row.enabled ? '启用' : '停用' }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="140" fixed="right">
            <template #default="{ row }">
              <el-button link type="primary" @click="openRoomForm(row as SchoolDormitoryRoomDto)">编辑</el-button>
              <el-button link type="danger" @click="removeRoom(row as SchoolDormitoryRoomDto)">删除</el-button>
            </template>
          </el-table-column>
          <template #empty>
            <ErrorState v-if="rError" @retry="loadRooms" />
            <EmptyState v-else description="暂无房间" />
          </template>
        </el-table>
        <PaginationBar
              :page-index="rQuery.pageIndex ?? 1"
              :page-size="rQuery.pageSize ?? 20"
              :total="rTotal"
              @change="handlePageChange"
              @refresh="loadRooms"
            />
      </el-tab-pane>

      <el-tab-pane label="床位" name="beds">
        <div class="toolbar">
          <el-select v-model="bedQuery.schoolId" placeholder="全部学校" clearable filterable style="width: 190px" @change="onBedSchoolChange">
            <el-option v-for="item in schools" :key="item.id" :label="item.name" :value="item.id" />
          </el-select>
          <el-select v-model="bedQuery.roomId" placeholder="全部房间" clearable filterable remote reserve-keyword :remote-method="searchBedRooms" style="width: 210px" @change="() => loadBeds()">
            <el-option v-for="item in bedRoomOptions" :key="item.id" :label="`${item.buildingName} · ${item.roomNo}`" :value="item.id" />
          </el-select>
          <el-button type="primary" @click="openBedForm()">新增床位</el-button>
        </div>
        <el-table v-loading="bedLoading" :data="beds" border>
          <el-table-column prop="bedNo" label="床位号" width="120" />
          <el-table-column label="房间" min-width="160">
            <template #default="{ row }">{{ row.roomNo || '—' }}</template>
          </el-table-column>
          <el-table-column label="占用" width="90" align="center">
            <template #default="{ row }">
              <el-tag :type="row.occupied ? 'danger' : 'success'" size="small">{{ row.occupied ? '已占用' : '空闲' }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="启用" width="90" align="center">
            <template #default="{ row }">
              <el-tag :type="row.enabled ? 'success' : 'info'" size="small">{{ row.enabled ? '启用' : '停用' }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="140" fixed="right">
            <template #default="{ row }">
              <el-button link type="primary" @click="openBedForm(row as SchoolDormitoryBedDto)">编辑</el-button>
              <el-button link type="danger" @click="removeBed(row as SchoolDormitoryBedDto)">删除</el-button>
            </template>
          </el-table-column>
          <template #empty>
            <ErrorState v-if="bedError" @retry="loadBeds" />
            <EmptyState v-else description="暂无床位" />
          </template>
        </el-table>
        <PaginationBar
              :page-index="bedQuery.pageIndex ?? 1"
              :page-size="bedQuery.pageSize ?? 20"
              :total="bedTotal"
              @change="handleBedsPageChange"
              @refresh="loadBeds"
            />
      </el-tab-pane>

      <el-tab-pane label="入住记录" name="assignments">
        <div class="toolbar">
          <el-select v-model="aQuery.schoolId" placeholder="全部学校" clearable filterable style="width: 190px" @change="onASchoolChange">
            <el-option v-for="item in schools" :key="item.id" :label="item.name" :value="item.id" />
          </el-select>
          <el-select v-model="aQuery.buildingId" placeholder="全部宿舍楼" clearable filterable remote reserve-keyword :remote-method="searchAssignmentBuildings" style="width: 170px" @change="onAAssignmentBuildingChange">
            <el-option v-for="item in assignmentBuildingOptions" :key="item.id" :label="item.name" :value="item.id" />
          </el-select>
          <el-select v-model="aQuery.roomId" placeholder="全部房间" clearable filterable remote reserve-keyword :remote-method="searchAssignmentRooms" style="width: 190px" @change="() => loadAssignments()">
            <el-option v-for="item in assignmentRoomOptions" :key="item.id" :label="`${item.buildingName} · ${item.roomNo}`" :value="item.id" />
          </el-select>
          <el-select v-model="aQuery.status" placeholder="全部状态" clearable style="width: 120px" @change="() => loadAssignments()">
            <el-option v-for="(text, key) in ASSIGN_STATUS" :key="key" :label="text" :value="key" />
          </el-select>
          <el-button @click="() => loadAssignments()">查询</el-button>
          <el-button type="primary" @click="openAssignForm">分配床位</el-button>
        </div>
        <el-table v-loading="aLoading" :data="assignments" border>
          <el-table-column prop="studentNo" label="学号" width="120" />
          <el-table-column prop="studentName" label="学生" width="110" />
          <el-table-column label="位置" min-width="180">
            <template #default="{ row }">{{ row.buildingName }} {{ row.roomNo }} 房 · {{ row.bedNo }} 床</template>
          </el-table-column>
          <el-table-column label="状态" width="100">
            <template #default="{ row }">
              <el-tag :type="statusTagIn(row.status, ASSIGN_STATUS)" effect="light">{{ statusTextIn(row.status, ASSIGN_STATUS) }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="入住日期" width="110">
            <template #default="{ row }">{{ row.checkInDate }}</template>
          </el-table-column>
          <el-table-column label="退宿日期" width="110">
            <template #default="{ row }">{{ row.checkOutDate ?? '—' }}</template>
          </el-table-column>
          <el-table-column prop="remark" label="备注" min-width="130">
        <template #default="{ row }">
          <LongTextTooltip :text="(row as any).remark" />
        </template>
      </el-table-column>
          <el-table-column label="操作" width="150" fixed="right">
            <template #default="{ row }">
              <template v-if="row.status === 'ACTIVE'">
                <el-button link type="primary" @click="openTransferForm(row as SchoolDormitoryAssignmentDto)">调宿</el-button>
                <el-button link type="warning" @click="openCheckoutForm(row as SchoolDormitoryAssignmentDto)">退宿</el-button>
              </template>
              <span v-else>—</span>
            </template>
          </el-table-column>
          <template #empty>
            <ErrorState v-if="aError" @retry="loadAssignments" />
            <EmptyState v-else description="暂无入住记录" />
          </template>
        </el-table>
        <PaginationBar
              :page-index="aQuery.pageIndex ?? 1"
              :page-size="aQuery.pageSize ?? 20"
              :total="aTotal"
              @change="handleAssignmentsPageChange"
              @refresh="loadAssignments"
            />
      </el-tab-pane>
    </el-tabs>

    <el-dialog v-model="buildingVisible" :title="buildingForm.id ? '编辑宿舍楼' : '新增宿舍楼'" width="540px" destroy-on-close>
      <el-form ref="buildingFormRef" :model="buildingForm" :rules="buildingRules" label-width="100px">
        <el-form-item label="学校" prop="schoolId">
          <el-select v-model="buildingForm.schoolId" filterable style="width: 100%" @change="onBuildingSchoolChange">
            <el-option v-for="item in schools" :key="item.id" :label="item.name" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="校区" prop="campusId">
          <el-select v-model="buildingForm.campusId" filterable remote reserve-keyword :remote-method="searchFormCampuses" style="width: 100%">
            <el-option v-for="item in formCampuses" :key="item.id" :label="item.name" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="编码" prop="code"><el-input v-model="buildingForm.code" maxlength="40" /></el-form-item>
        <el-form-item label="名称" prop="name"><el-input v-model="buildingForm.name" maxlength="150" /></el-form-item>
        <el-form-item label="性别限制" prop="genderLimit">
          <el-select v-model="buildingForm.genderLimit" style="width: 100%">
            <el-option v-for="(text, key) in GENDER_LIMIT" :key="key" :label="text" :value="key" />
          </el-select>
        </el-form-item>
        <el-form-item label="启用"><el-switch v-model="buildingForm.enabled" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="buildingVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="saveBuilding">保存</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="roomVisible" :title="roomForm.id ? '编辑房间' : '新增房间'" width="540px" destroy-on-close>
      <el-form ref="roomFormRef" :model="roomForm" :rules="roomRules" label-width="100px">
        <el-form-item label="学校" prop="schoolId">
          <el-select v-model="roomForm.schoolId" filterable style="width: 100%" @change="onRoomFormSchoolChange">
            <el-option v-for="item in schools" :key="item.id" :label="item.name" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="宿舍楼" prop="buildingId">
          <el-select v-model="roomForm.buildingId" filterable remote reserve-keyword :remote-method="searchFormBuildings" style="width: 100%">
            <el-option v-for="item in formBuildingOptions" :key="item.id" :label="item.name" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="房号" prop="roomNo"><el-input v-model="roomForm.roomNo" maxlength="40" /></el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="楼层" prop="floor">
              <el-input-number v-model="roomForm.floor" :min="-5" :max="200" controls-position="right" style="width: 100%" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-form-item label="名称" prop="name"><el-input v-model="roomForm.name" maxlength="150" /></el-form-item>
        <el-form-item label="性别限制" prop="genderLimit">
          <el-select v-model="roomForm.genderLimit" style="width: 100%">
            <el-option v-for="(text, key) in GENDER_LIMIT" :key="key" :label="text" :value="key" />
          </el-select>
        </el-form-item>
        <el-form-item label="启用"><el-switch v-model="roomForm.enabled" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="roomVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="saveRoom">保存</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="bedVisible" :title="bedForm.id ? '编辑床位' : '新增床位'" width="540px" destroy-on-close>
      <el-form ref="bedFormRef" :model="bedForm" :rules="bedRules" label-width="100px">
        <el-form-item label="学校" prop="schoolId">
          <el-select v-model="bedForm.schoolId" filterable style="width: 100%" @change="onBedFormSchoolChange">
            <el-option v-for="item in schools" :key="item.id" :label="item.name" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="房间" prop="roomId">
          <el-select v-model="bedForm.roomId" filterable remote reserve-keyword :remote-method="searchFormBedRooms" style="width: 100%">
            <el-option v-for="item in formBedRoomOptions" :key="item.id" :label="`${item.buildingName} · ${item.roomNo}`" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="床位号" prop="bedNo"><el-input v-model="bedForm.bedNo" maxlength="30" /></el-form-item>
        <el-form-item label="启用"><el-switch v-model="bedForm.enabled" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="bedVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="saveBed">保存</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="assignVisible" title="分配床位" width="560px" destroy-on-close>
      <el-form ref="assignFormRef" :model="assignForm" :rules="assignRules" label-width="100px">
        <el-form-item label="学校" prop="schoolId">
          <el-select v-model="assignForm.schoolId" filterable style="width: 100%" @change="onAssignSchoolChange">
            <el-option v-for="item in schools" :key="item.id" :label="item.name" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="学生" prop="studentId">
          <el-select v-model="assignForm.studentId" filterable remote reserve-keyword :remote-method="searchAssignStudents" style="width: 100%">
            <el-option v-for="item in assignStudentOptions" :key="item.id" :label="`${item.name}（${item.code}）`" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="空闲床位" prop="bedId">
          <el-select v-model="assignForm.bedId" filterable remote reserve-keyword :remote-method="searchAssignBeds" style="width: 100%">
            <el-option v-for="item in freeBedOptions" :key="item.id" :label="bedOptionLabel(item)" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="入住日期" prop="checkInDate">
          <el-date-picker v-model="assignForm.checkInDate" type="date" value-format="YYYY-MM-DD" style="width: 100%" />
        </el-form-item>
        <el-form-item label="备注"><el-input v-model="assignForm.remark" maxlength="500" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="assignVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="saveAssign">分配</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="transferVisible" title="调宿" width="560px" destroy-on-close>
      <el-form ref="transferFormRef" :model="transferForm" :rules="transferRules" label-width="100px">
        <el-form-item label="当前床位">
          <el-input :model-value="transferTarget ? `${transferTarget.buildingName} ${transferTarget.roomNo} 房 · ${transferTarget.bedNo} 床` : ''" disabled />
        </el-form-item>
        <el-form-item label="新床位" prop="newBedId">
          <el-select v-model="transferForm.newBedId" filterable remote reserve-keyword :remote-method="searchTransferBeds" style="width: 100%">
            <el-option v-for="item in freeBedOptions" :key="item.id" :label="bedOptionLabel(item)" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="调宿日期" prop="transferDate">
          <el-date-picker v-model="transferForm.transferDate" type="date" value-format="YYYY-MM-DD" style="width: 100%" />
        </el-form-item>
        <el-form-item label="备注"><el-input v-model="transferForm.remark" maxlength="500" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="transferVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="saveTransfer">确认调宿</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="checkoutVisible" title="退宿" width="520px" destroy-on-close>
      <el-form ref="checkoutFormRef" :model="checkoutForm" :rules="checkoutRules" label-width="100px">
        <el-form-item label="当前床位">
          <el-input :model-value="checkoutTarget ? `${checkoutTarget.buildingName} ${checkoutTarget.roomNo} 房 · ${checkoutTarget.bedNo} 床` : ''" disabled />
        </el-form-item>
        <el-form-item label="退宿日期" prop="checkOutDate">
          <el-date-picker v-model="checkoutForm.checkOutDate" type="date" value-format="YYYY-MM-DD" style="width: 100%" />
        </el-form-item>
        <el-form-item label="备注"><el-input v-model="checkoutForm.remark" maxlength="500" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="checkoutVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="saveCheckout">确认退宿</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import GridColumnSetting, { type GridColumnItem } from '@/components/common/GridColumnSetting.vue'
import LongTextTooltip from '@/components/common/LongTextTooltip.vue'
import PaginationBar from '@/components/common/PaginationBar.vue'
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import {
  getDormBuildingsApi, getDormBuildingOptionsApi, saveDormBuildingApi, deleteDormBuildingApi,
  getDormRoomsApi, getDormRoomOptionsApi, saveDormRoomApi, deleteDormRoomApi,
  getDormBedsApi, getDormBedOptionsApi, saveDormBedApi, deleteDormBedApi,
  getDormAssignmentsApi, assignDormApi, transferDormApi, checkoutDormApi,
  type SchoolDormitoryBuildingDto, type SchoolDormitoryBuildingQuery,
  type SchoolDormitoryRoomDto, type SchoolDormitoryRoomQuery,
  type SchoolDormitoryBedDto, type SchoolDormitoryBedQuery,
  type SchoolDormitoryBuildingOptionDto, type SchoolDormitoryRoomOptionDto, type SchoolDormitoryBedOptionDto,
  type SchoolDormitoryAssignmentDto, type SchoolDormitoryAssignmentQuery
} from '@/api/school-affairs'
import {
  loadSchoolOptions, getStudentOptionsApi, getCampusOptionsApi,
  type SchoolDto, type SchoolOptionDto
} from '@/api/school-base'
import { statusTextIn, statusTagIn } from '@/views/erp/purchase/shared'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'

const GENDER_LIMIT: Record<string, string> = { MALE: '限男生', FEMALE: '限女生', MIXED: '不限' }
const ASSIGN_STATUS: Record<string, string> = { ACTIVE: '在住', TRANSFERRED: '已调宿', CHECKED_OUT: '已退宿' }

const tab = ref('buildings')
const schools = ref<SchoolDto[]>([])
const saving = ref(false)

// ---- 宿舍楼 ----
const bQuery = reactive<SchoolDormitoryBuildingQuery>({ pageIndex: 1, pageSize: 20, schoolId: undefined, campusId: undefined })
const buildings = ref<SchoolDormitoryBuildingDto[]>([])
const bTotal = ref(0)
const bLoading = ref(false)
const bError = ref(false)
const buildingVisible = ref(false)
const buildingFormRef = ref<FormInstance>()
const buildingForm = reactive<{ id?: string | null; schoolId: string; campusId: string; code: string; name: string; genderLimit: string; enabled: boolean }>({
  id: null, schoolId: '', campusId: '', code: '', name: '', genderLimit: 'MIXED', enabled: true
})
const buildingRules: FormRules = {
  schoolId: [{ required: true, message: '请选择学校', trigger: 'change' }],
  campusId: [{ required: true, message: '请选择校区', trigger: 'change' }],
  code: [{ required: true, message: '请填写编码', trigger: 'blur' }],
  name: [{ required: true, message: '请填写名称', trigger: 'blur' }]
}

// ---- 房间 ----
const rQuery = reactive<SchoolDormitoryRoomQuery>({ pageIndex: 1, pageSize: 20, schoolId: undefined, buildingId: undefined })
const rooms = ref<SchoolDormitoryRoomDto[]>([])
const rTotal = ref(0)
const rLoading = ref(false)
const rError = ref(false)
const roomVisible = ref(false)
const roomFormRef = ref<FormInstance>()
const roomForm = reactive<{ id?: string | null; schoolId: string; buildingId: string; roomNo: string; name: string; floor: number; genderLimit: string; enabled: boolean }>({
  id: null, schoolId: '', buildingId: '', roomNo: '', name: '', floor: 1, genderLimit: 'MIXED', enabled: true
})
const roomRules: FormRules = {
  schoolId: [{ required: true, message: '请选择学校', trigger: 'change' }],
  buildingId: [{ required: true, message: '请选择宿舍楼', trigger: 'change' }],
  roomNo: [{ required: true, message: '请填写房号', trigger: 'blur' }],
  name: [{ required: true, message: '请填写名称', trigger: 'blur' }]
}

// ---- 床位 ----
const bedQuery = reactive<SchoolDormitoryBedQuery>({ pageIndex: 1, pageSize: 20, schoolId: undefined, roomId: undefined })
const beds = ref<SchoolDormitoryBedDto[]>([])
const bedTotal = ref(0)
const bedLoading = ref(false)
const bedError = ref(false)
const bedVisible = ref(false)
const bedFormRef = ref<FormInstance>()
const bedForm = reactive<{ id?: string | null; schoolId: string; roomId: string; bedNo: string; enabled: boolean }>({
  id: null, schoolId: '', roomId: '', bedNo: '', enabled: true
})
const bedRules: FormRules = {
  schoolId: [{ required: true, message: '请选择学校', trigger: 'change' }],
  roomId: [{ required: true, message: '请选择房间', trigger: 'change' }],
  bedNo: [{ required: true, message: '请填写床位号', trigger: 'blur' }]
}

// ---- 入住 ----
const aQuery = reactive<SchoolDormitoryAssignmentQuery>({ pageIndex: 1, pageSize: 20, schoolId: undefined, buildingId: undefined, roomId: undefined, status: undefined })
const assignments = ref<SchoolDormitoryAssignmentDto[]>([])
const aTotal = ref(0)
const aLoading = ref(false)
const aError = ref(false)
const assignVisible = ref(false)
const assignFormRef = ref<FormInstance>()
const assignForm = reactive<{ schoolId: string; studentId: string; bedId: string; checkInDate: string; remark: string }>({
  schoolId: '', studentId: '', bedId: '', checkInDate: '', remark: ''
})
const assignRules: FormRules = {
  schoolId: [{ required: true, message: '请选择学校', trigger: 'change' }],
  studentId: [{ required: true, message: '请选择学生', trigger: 'change' }],
  bedId: [{ required: true, message: '请选择床位', trigger: 'change' }],
  checkInDate: [{ required: true, message: '请选择入住日期', trigger: 'change' }]
}
const transferVisible = ref(false)
const transferFormRef = ref<FormInstance>()
const transferTarget = ref<SchoolDormitoryAssignmentDto | null>(null)
const transferForm = reactive<{ newBedId: string; transferDate: string; remark: string }>({ newBedId: '', transferDate: '', remark: '' })
const transferRules: FormRules = {
  newBedId: [{ required: true, message: '请选择新床位', trigger: 'change' }],
  transferDate: [{ required: true, message: '请选择调宿日期', trigger: 'change' }]
}
const checkoutVisible = ref(false)
const checkoutFormRef = ref<FormInstance>()
const checkoutTarget = ref<SchoolDormitoryAssignmentDto | null>(null)
const checkoutForm = reactive<{ checkOutDate: string; remark: string }>({ checkOutDate: '', remark: '' })
const checkoutRules: FormRules = {
  checkOutDate: [{ required: true, message: '请选择退宿日期', trigger: 'change' }]
}

const campusOptions = ref<SchoolOptionDto[]>([])
const formCampuses = ref<SchoolOptionDto[]>([])
const roomBuildingOptions = ref<SchoolDormitoryBuildingOptionDto[]>([])
const formBuildingOptions = ref<SchoolDormitoryBuildingOptionDto[]>([])
const bedRoomOptions = ref<SchoolDormitoryRoomOptionDto[]>([])
const formBedRoomOptions = ref<SchoolDormitoryRoomOptionDto[]>([])
const assignmentBuildingOptions = ref<SchoolDormitoryBuildingOptionDto[]>([])
const assignmentRoomOptions = ref<SchoolDormitoryRoomOptionDto[]>([])
const assignStudentOptions = ref<SchoolOptionDto[]>([])
const freeBedOptions = ref<SchoolDormitoryBedOptionDto[]>([])

function mergeById<T extends { id: string }>(current: T[], incoming: T[], selectedId?: string | null): T[] {
  const selected = selectedId ? current.filter(item => item.id === selectedId) : []
  const merged = [...selected, ...incoming]
  return merged.filter((item, index) => merged.findIndex(other => other.id === item.id) === index)
}

function bedOptionLabel(item: SchoolDormitoryBedOptionDto): string {
  return `${item.buildingName} · ${item.roomNo} 房 · ${item.bedNo} 床`
}

async function searchCampusOptions(keyword = '') {
  const result = await getCampusOptionsApi({ pageIndex: 1, pageSize: 30, schoolId: bQuery.schoolId, keyword: keyword.trim() || undefined })
  campusOptions.value = mergeById(campusOptions.value, result.items, bQuery.campusId)
}
async function searchFormCampuses(keyword = '') {
  if (!buildingForm.schoolId) return
  const result = await getCampusOptionsApi({ pageIndex: 1, pageSize: 30, schoolId: buildingForm.schoolId, keyword: keyword.trim() || undefined })
  formCampuses.value = mergeById(formCampuses.value, result.items, buildingForm.campusId)
}
async function searchRoomBuildings(keyword = '') {
  const result = await getDormBuildingOptionsApi({ pageIndex: 1, pageSize: 30, schoolId: rQuery.schoolId, keyword: keyword.trim() || undefined })
  roomBuildingOptions.value = mergeById(roomBuildingOptions.value, result.items, rQuery.buildingId)
}
async function searchFormBuildings(keyword = '') {
  if (!roomForm.schoolId) return
  const result = await getDormBuildingOptionsApi({ pageIndex: 1, pageSize: 30, schoolId: roomForm.schoolId, keyword: keyword.trim() || undefined })
  formBuildingOptions.value = mergeById(formBuildingOptions.value, result.items, roomForm.buildingId)
}
async function searchBedRooms(keyword = '') {
  const result = await getDormRoomOptionsApi({ pageIndex: 1, pageSize: 30, schoolId: bedQuery.schoolId, keyword: keyword.trim() || undefined })
  bedRoomOptions.value = mergeById(bedRoomOptions.value, result.items, bedQuery.roomId)
}
async function searchFormBedRooms(keyword = '') {
  if (!bedForm.schoolId) return
  const result = await getDormRoomOptionsApi({ pageIndex: 1, pageSize: 30, schoolId: bedForm.schoolId, keyword: keyword.trim() || undefined })
  formBedRoomOptions.value = mergeById(formBedRoomOptions.value, result.items, bedForm.roomId)
}
async function searchAssignmentBuildings(keyword = '') {
  const result = await getDormBuildingOptionsApi({ pageIndex: 1, pageSize: 30, schoolId: aQuery.schoolId, keyword: keyword.trim() || undefined })
  assignmentBuildingOptions.value = mergeById(assignmentBuildingOptions.value, result.items, aQuery.buildingId)
}
async function searchAssignmentRooms(keyword = '') {
  const result = await getDormRoomOptionsApi({ pageIndex: 1, pageSize: 30, schoolId: aQuery.schoolId, buildingId: aQuery.buildingId, keyword: keyword.trim() || undefined })
  assignmentRoomOptions.value = mergeById(assignmentRoomOptions.value, result.items, aQuery.roomId)
}
async function searchAssignStudents(keyword = '') {
  if (!assignForm.schoolId) return
  const result = await getStudentOptionsApi({ pageIndex: 1, pageSize: 30, schoolId: assignForm.schoolId, keyword: keyword.trim() || undefined })
  assignStudentOptions.value = mergeById(assignStudentOptions.value, result.items, assignForm.studentId)
}
async function searchAssignBeds(keyword = '') {
  if (!assignForm.schoolId) return
  const result = await getDormBedOptionsApi({ pageIndex: 1, pageSize: 30, schoolId: assignForm.schoolId, availableOnly: true, keyword: keyword.trim() || undefined })
  freeBedOptions.value = mergeById(freeBedOptions.value, result.items, assignForm.bedId)
}
async function searchTransferBeds(keyword = '') {
  if (!transferTarget.value) return
  const result = await getDormBedOptionsApi({ pageIndex: 1, pageSize: 30, schoolId: transferTarget.value.schoolId, availableOnly: true, keyword: keyword.trim() || undefined })
  freeBedOptions.value = mergeById(freeBedOptions.value, result.items, transferForm.newBedId)
}

function onBSchoolChange() {
  bQuery.campusId = undefined
  campusOptions.value = []
  searchCampusOptions()
  loadBuildings()
}
function onRSchoolChange() {
  rQuery.buildingId = undefined
  roomBuildingOptions.value = []
  searchRoomBuildings()
  loadRooms()
}
function onBedSchoolChange() {
  bedQuery.roomId = undefined
  bedRoomOptions.value = []
  searchBedRooms()
  loadBeds()
}
function onASchoolChange() {
  aQuery.buildingId = undefined
  aQuery.roomId = undefined
  assignmentBuildingOptions.value = []
  assignmentRoomOptions.value = []
  Promise.all([searchAssignmentBuildings(), searchAssignmentRooms()])
  loadAssignments()
}
function onAAssignmentBuildingChange() {
  aQuery.roomId = undefined
  assignmentRoomOptions.value = []
  searchAssignmentRooms()
  loadAssignments()
}
function onBuildingSchoolChange() {
  buildingForm.campusId = ''
  formCampuses.value = []
  searchFormCampuses()
}
function onRoomFormSchoolChange() {
  roomForm.buildingId = ''
  formBuildingOptions.value = []
  searchFormBuildings()
}
function onBedFormSchoolChange() {
  bedForm.roomId = ''
  formBedRoomOptions.value = []
  searchFormBedRooms()
}
function onAssignSchoolChange() {
  assignForm.studentId = ''
  assignForm.bedId = ''
  assignStudentOptions.value = []
  freeBedOptions.value = []
  Promise.all([searchAssignStudents(), searchAssignBeds()])
}

function handlePageChange(page: { pageIndex: number; pageSize: number }) {
  bQuery.pageIndex = page.pageIndex
  bQuery.pageSize = page.pageSize
  loadBuildings()
}

async function loadBuildings() {
  bLoading.value = true
  bError.value = false
  try {
    const result = await getDormBuildingsApi({ ...bQuery, schoolId: bQuery.schoolId || undefined, campusId: bQuery.campusId || undefined })
    buildings.value = result.items
    bTotal.value = result.totalCount
  } catch {
    bError.value = true
    buildings.value = []
    bTotal.value = 0
  } finally { bLoading.value = false }
}

async function loadRooms() {
  rLoading.value = true
  rError.value = false
  try {
    const result = await getDormRoomsApi({ ...rQuery, schoolId: rQuery.schoolId || undefined, buildingId: rQuery.buildingId || undefined })
    rooms.value = result.items
    rTotal.value = result.totalCount
  } catch {
    rError.value = true
    rooms.value = []
    rTotal.value = 0
  } finally { rLoading.value = false }
}

function handleBedsPageChange(page: { pageIndex: number; pageSize: number }) {
  bedQuery.pageIndex = page.pageIndex
  bedQuery.pageSize = page.pageSize
  loadBeds()
}

async function loadBeds() {
  bedLoading.value = true
  bedError.value = false
  try {
    const result = await getDormBedsApi({ ...bedQuery, schoolId: bedQuery.schoolId || undefined, roomId: bedQuery.roomId || undefined })
    beds.value = result.items
    bedTotal.value = result.totalCount
  } catch {
    bedError.value = true
    beds.value = []
    bedTotal.value = 0
  } finally { bedLoading.value = false }
}

function handleAssignmentsPageChange(page: { pageIndex: number; pageSize: number }) {
  aQuery.pageIndex = page.pageIndex
  aQuery.pageSize = page.pageSize
  loadAssignments()
}

async function loadAssignments() {
  aLoading.value = true
  aError.value = false
  try {
    const result = await getDormAssignmentsApi({
      ...aQuery, schoolId: aQuery.schoolId || undefined, buildingId: aQuery.buildingId || undefined,
      roomId: aQuery.roomId || undefined, status: aQuery.status || undefined
    })
    assignments.value = result.items
    aTotal.value = result.totalCount
  } catch {
    aError.value = true
    assignments.value = []
    aTotal.value = 0
  } finally { aLoading.value = false }
}

function openBuildingForm(row?: SchoolDormitoryBuildingDto) {
  buildingForm.id = row?.id ?? null
  buildingForm.schoolId = row?.schoolId ?? bQuery.schoolId ?? ''
  buildingForm.campusId = row?.campusId ?? ''
  buildingForm.code = row?.code ?? ''
  buildingForm.name = row?.name ?? ''
  buildingForm.genderLimit = row?.genderLimit ?? 'MIXED'
  buildingForm.enabled = row?.enabled ?? true
  formCampuses.value = row ? [{ id: row.campusId, code: '', name: row.campusName || row.campusId }] : []
  buildingVisible.value = true
  if (buildingForm.schoolId) searchFormCampuses()
}

async function saveBuilding() {
  if (!buildingFormRef.value || !(await buildingFormRef.value.validate())) return
  saving.value = true
  try {
    await saveDormBuildingApi({ ...buildingForm, code: buildingForm.code.trim().toUpperCase(), name: buildingForm.name.trim() })
    buildingVisible.value = false
    ElMessage.success('宿舍楼已保存')
    await loadBuildings()
  } finally { saving.value = false }
}

async function removeBuilding(row: SchoolDormitoryBuildingDto) {
  try {
    await ElMessageBox.confirm(`删除宿舍楼「${row.name}」？楼下已有房间将被拒绝。`, '删除宿舍楼', { type: 'warning' })
  } catch { return }
  await deleteDormBuildingApi(row.id)
  ElMessage.success('宿舍楼已删除')
  await loadBuildings()
}

function openRoomForm(row?: SchoolDormitoryRoomDto) {
  roomForm.id = row?.id ?? null
  roomForm.schoolId = row?.schoolId ?? rQuery.schoolId ?? ''
  roomForm.buildingId = row?.buildingId ?? ''
  roomForm.roomNo = row?.roomNo ?? ''
  roomForm.name = row?.name ?? ''
  roomForm.floor = row?.floor ?? 1
  roomForm.genderLimit = row?.genderLimit ?? 'MIXED'
  roomForm.enabled = row?.enabled ?? true
  formBuildingOptions.value = row ? [{
    id: row.buildingId, schoolId: row.schoolId, campusId: '', code: '', name: row.buildingName || row.buildingId
  }] : []
  roomVisible.value = true
  if (roomForm.schoolId) searchFormBuildings()
}

async function saveRoom() {
  if (!roomFormRef.value || !(await roomFormRef.value.validate())) return
  saving.value = true
  try {
    await saveDormRoomApi({ ...roomForm, roomNo: roomForm.roomNo.trim(), name: roomForm.name.trim() })
    roomVisible.value = false
    ElMessage.success('房间已保存')
    await loadRooms()
  } finally { saving.value = false }
}

async function removeRoom(row: SchoolDormitoryRoomDto) {
  try {
    await ElMessageBox.confirm(`删除房间「${row.roomNo}」？房内已有床位将被拒绝。`, '删除房间', { type: 'warning' })
  } catch { return }
  await deleteDormRoomApi(row.id)
  ElMessage.success('房间已删除')
  await loadRooms()
}

function openBedForm(row?: SchoolDormitoryBedDto) {
  bedForm.id = row?.id ?? null
  bedForm.schoolId = row?.schoolId ?? bedQuery.schoolId ?? ''
  bedForm.roomId = row?.roomId ?? ''
  bedForm.bedNo = row?.bedNo ?? ''
  bedForm.enabled = row?.enabled ?? true
  formBedRoomOptions.value = row ? [{
    id: row.roomId, schoolId: row.schoolId, buildingId: row.buildingId,
    buildingName: row.buildingName, roomNo: row.roomNo, name: row.roomNo
  }] : []
  bedVisible.value = true
  if (bedForm.schoolId) searchFormBedRooms()
}

async function saveBed() {
  if (!bedFormRef.value || !(await bedFormRef.value.validate())) return
  saving.value = true
  try {
    await saveDormBedApi({ ...bedForm, bedNo: bedForm.bedNo.trim() })
    bedVisible.value = false
    ElMessage.success('床位已保存')
    await loadBeds()
  } finally { saving.value = false }
}

async function removeBed(row: SchoolDormitoryBedDto) {
  try {
    await ElMessageBox.confirm(`删除床位「${row.bedNo}」？已有住宿历史将被拒绝，可改为停用。`, '删除床位', { type: 'warning' })
  } catch { return }
  await deleteDormBedApi(row.id)
  ElMessage.success('床位已删除')
  await loadBeds()
}

function openAssignForm() {
  assignForm.schoolId = aQuery.schoolId ?? ''
  assignForm.studentId = ''
  assignForm.bedId = ''
  assignForm.checkInDate = new Date().toISOString().slice(0, 10)
  assignForm.remark = ''
  assignStudentOptions.value = []
  freeBedOptions.value = []
  assignVisible.value = true
  if (assignForm.schoolId) Promise.all([searchAssignStudents(), searchAssignBeds()])
}

async function saveAssign() {
  if (!assignFormRef.value || !(await assignFormRef.value.validate())) return
  saving.value = true
  try {
    await assignDormApi({
      schoolId: assignForm.schoolId, studentId: assignForm.studentId, bedId: assignForm.bedId,
      checkInDate: assignForm.checkInDate, remark: assignForm.remark.trim() || null
    })
    assignVisible.value = false
    ElMessage.success('已分配床位')
    await loadBeds()
    await loadAssignments()
  } finally { saving.value = false }
}

function openTransferForm(row: SchoolDormitoryAssignmentDto) {
  transferTarget.value = row
  transferForm.newBedId = ''
  transferForm.transferDate = new Date().toISOString().slice(0, 10)
  transferForm.remark = ''
  freeBedOptions.value = []
  transferVisible.value = true
  searchTransferBeds()
}

async function saveTransfer() {
  if (!transferFormRef.value || !(await transferFormRef.value.validate())) return
  if (!transferTarget.value) return
  saving.value = true
  try {
    await transferDormApi({
      assignmentId: transferTarget.value.id, newBedId: transferForm.newBedId,
      transferDate: transferForm.transferDate, remark: transferForm.remark.trim() || null
    })
    transferVisible.value = false
    ElMessage.success('调宿完成')
    await loadBeds()
    await loadAssignments()
  } finally { saving.value = false }
}

function openCheckoutForm(row: SchoolDormitoryAssignmentDto) {
  checkoutTarget.value = row
  checkoutForm.checkOutDate = new Date().toISOString().slice(0, 10)
  checkoutForm.remark = ''
  checkoutVisible.value = true
}

async function saveCheckout() {
  if (!checkoutFormRef.value || !(await checkoutFormRef.value.validate())) return
  if (!checkoutTarget.value) return
  saving.value = true
  try {
    await checkoutDormApi({
      assignmentId: checkoutTarget.value.id,
      checkOutDate: checkoutForm.checkOutDate, remark: checkoutForm.remark.trim() || null
    })
    checkoutVisible.value = false
    ElMessage.success('退宿完成')
    await loadBeds()
    await loadAssignments()
  } finally { saving.value = false }
}

const columns = ref<GridColumnItem[]>([
  { prop: 'code', label: '编码', visible: true },
  { prop: 'name', label: '名称', visible: true },
  { prop: '校区', label: '校区', visible: true },
  { prop: '性别限制', label: '性别限制', visible: true },
  { prop: '启用', label: '启用', visible: true },
])

function isColVisible(prop: string): boolean {
  const item = columns.value.find((c: GridColumnItem) => c.prop === prop)
  return item ? item.visible : true
}

onMounted(async () => {
  loadSchoolOptions().then(result => { schools.value = result }).catch(() => { schools.value = [] })
  await Promise.all([
    searchCampusOptions(), searchRoomBuildings(), searchBedRooms(),
    searchAssignmentBuildings(), searchAssignmentRooms()
  ])
  await loadBuildings()
  await loadRooms()
  await loadBeds()
  await loadAssignments()
})
</script>

<style scoped lang="scss">
.toolbar { display: flex; gap: 6px; margin: 4px 0 16px; flex-wrap: wrap; }
.pagination { display: flex; justify-content: flex-end; margin-top: 16px; }
</style>

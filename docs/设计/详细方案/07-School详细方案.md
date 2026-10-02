# School 详细方案

> 目标重建方案，独立school_*模型与业务审批。现有057/061/063/064/065和师生Controller用于功能覆盖对照；不把sys_user、sys_department或Workflow表当学校业务主表。

## 1. 领域与身份

School拥有学校校区、院系、专业、师生、教学、学籍与生活事务。平台账号仅通过school_account_binding映射到teacher/student；同账号可有多个学校与角色，工作区明确当前bindingId。学校数据隔离是业务授权，不自动等于平台多租户。

成绩、排课、选课、考勤、学籍和床位是不同聚合。排课模板与真实课次分开；行政班和教学班分开；教师身份与授课关系分开。所有学校关联ID必须同school_id且在有效状态。

## 2. 教务基础目标表

| 表 | 字段 | U/I/C |
|---|---|---|
| school_school | A,R,code varchar(40),name varchar(150),time_zone varchar(64),enabled bool=true | U(code) |
| school_campus | S,A,R,code varchar(40),name varchar(150),address varchar(300)?,enabled bool=true | U(school_id,code) |
| school_department | S,A,R,parent_id uuid?,code varchar(40),name varchar(150),type varchar(20),sort int=0,enabled bool=true | U(school_id,code)；父树无环 |
| school_major | S,A,R,department_id uuid,code varchar(40),name varchar(150),education_level varchar(30),duration_years int | U(school_id,code)；duration>0 |
| school_grade | S,A,R,code varchar(40),entry_year int,graduation_year int? | U(school_id,code) |
| school_class | S,A,R,major_id uuid,grade_id uuid,code varchar(40),name varchar(150),advisor_teacher_id uuid?,status varchar(20)=active | U(school_id,code) |
| school_teacher | S,A,R,department_id uuid,employee_no varchar(40),name varchar(100),title varchar(50)?,status varchar(20)=active | U(school_id,employee_no)；个人联系方式独立敏感档案权限 |
| school_student | S,A,R,student_no varchar(40),name varchar(100),major_id uuid,grade_id uuid,class_id uuid,admission_date date,academic_status varchar(20)=enrolled | U(school_id,student_no)；学籍修改由异动命令，不直接编辑主表状态 |
| school_term | S,A,R,code varchar(40),name varchar(100),start_date/end_date date,week_count int,status varchar(20)=draft | U(school_id,code)；时间有效 |
| school_teaching_calendar | term_id uuid,day date,week_no int,weekday smallint,is_teaching_day bool=true,override_weekday smallint? | U(term_id,day)；周次/调休不是客户端计算 |
| school_classroom | S,A,R,campus_id uuid,building varchar(100),room_no varchar(50),capacity int,type varchar(30),enabled bool=true | U(campus_id,building,room_no)；capacity>0 |
| school_course | S,A,R,code varchar(40),name varchar(150),credits numeric(8,2),hours int,course_type varchar(30),enabled bool=true | U(school_id,code)；credits>=0,hours>=0 |
| school_training_plan | S,A,R,major_id uuid,grade_id uuid,version_no int,status varchar(20)=draft,required_credits numeric(8,2) | U(major_id,grade_id,version_no)；发布冻结 |
| school_training_plan_item | plan_id uuid,line_no int,course_id uuid?,course_group_code varchar(40)?,semester_no int,required bool=true,min_credits numeric(8,2) | U(plan_id,line_no)；course或group二选一明确，毕业按快照判定 |
| school_account_binding | S,A,R,user_id uuid,subject_type varchar(16),subject_id uuid,enabled bool=true | U(school_id,user_id,subject_type,subject_id)；teacher/student；服务端映射验证同学校对象 |

## 3. 教学运行与资源并发

| 表 | 字段 | U/I/C |
|---|---|---|
| school_course_offering | S,A,R,term_id uuid,department_id uuid,course_id uuid,code varchar(50),capacity int,enrolled_count int=0,enrollment_start_at/end_at timestamptz?,status varchar(20)=draft | U(school_id,term_id,code)；0<=enrolled<=capacity |
| school_teaching_class | S,A,R,term_id uuid,offering_id uuid,code varchar(50),name varchar(150),capacity int,enrolled_count int=0,status varchar(20)=active | U(school_id,term_id,code)；0<=enrolled<=capacity；多教师关系独立 |
| school_teaching_class_teacher | teaching_class_id uuid,teacher_id uuid,role varchar(20)=instructor,starts_on/ends_on date? | U(teaching_class_id,teacher_id)；主教师唯一按role=lead部分约束 |
| school_course_enrollment | S,A,R,teaching_class_id uuid,student_id uuid,status varchar(20)=enrolled,enrolled_at timestamptz,dropped_at timestamptz? | U(teaching_class_id,student_id)；历史由enrollment_event追加，不删后重插 |
| school_enrollment_event | enrollment_id uuid,command_id uuid,event_type varchar(20),operator_user_id uuid,occurred_at timestamptz,reason varchar(500)? | U(command_id,enrollment_id,event_type) |
| school_schedule | S,A,R,term_id uuid,teaching_class_id uuid,teacher_id uuid,classroom_id uuid,day_of_week smallint,start_section/end_section int,week_pattern jsonb,status varchar(20)=draft | I(term_id,teacher_id),I(term_id,classroom_id)；day 1..7,section有效；week_pattern为具体周集合，支持单双周 |
| school_schedule_resource | S,term_id uuid,resource_type varchar(16),resource_id uuid,week_no int,day_of_week smallint,section_no int,schedule_id uuid | U(school_id,term_id,resource_type,resource_id,week_no,day_of_week,section_no)；teacher/classroom/class_group；排课占用唯一键提供真实并发约束 |
| school_class_session | S,A,R,term_id uuid,teaching_class_id uuid,schedule_id uuid?,session_date date,teacher_id uuid,classroom_id uuid,start_at/end_at timestamptz,status varchar(20)=scheduled,source_type varchar(20)=schedule,replaces_session_id uuid? | U(schedule_id,session_date)非NULL；I(teacher_id,session_date),I(teaching_class_id,session_date) |
| school_session_change_request | S,A,R,session_id uuid,requester_teacher_id uuid,new_teacher_id/new_classroom_id uuid?,new_start_at/new_end_at timestamptz?,change_type varchar(20),reason varchar(1000),status varchar(20)=pending | 调课/停课/补课审批后重建资源占用，新旧课次留映射 |

排课发布将周次、星期、节次与教师/教室/班组展开成resource占用，批量写唯一键；冲突整体失败，预览只辅助定位不保证最终成功。多人授课按每个教师写占用。实际日期调课占用另建school_calendar_resource（详见第8节），避免只校验周模板漏掉临时课次。

选课同事务按固定顺序锁学生主记录与教学班/开课容量，校验时间窗、先修课、重复选课和课表冲突，条件更新enrolled_count并写enrollment/event。退课释放一次；名额变更不能低于已选人数。用户不能通过班级ID选到其他学校。

## 4. 考勤、独立审批、考试成绩

| 表 | 字段 | U/I/C |
|---|---|---|
| school_attendance_record | S,A,R,session_id uuid,student_id uuid,status varchar(20)=unrecorded,recorded_by_teacher_id uuid?,recorded_at timestamptz?,remark varchar(300)? | U(session_id,student_id)；present/late/absent/leave；只有任课教师/授权教务可记 |
| school_attendance_event | attendance_id uuid,old_status/new_status varchar(20),operator_user_id uuid,reason varchar(500),command_id uuid,occurred_at timestamptz | U(command_id,attendance_id)；考勤更正可追溯 |
| school_leave_request | S,A,R,student_id uuid,leave_type varchar(30),start_at/end_at timestamptz,reason varchar(1000),status varchar(20)=draft,approval_case_id uuid?,applied_at/approved_at timestamptz? | I(student_id,status,start_at)；批准只覆盖对应课次，不直接删缺勤记录 |
| school_approval_policy | S,A,R,biz_type varchar(50),version_no int,steps jsonb,status varchar(20)=draft | U(school_id,biz_type,version_no)；受控advisor/teacher/office角色步骤，非任意Workflow图 |
| school_approval_case | S,A,R,biz_type varchar(50),biz_id uuid,policy_id uuid,policy_snapshot jsonb,starter_subject_id uuid,status varchar(20)=pending,current_step int=1 | U(biz_type,biz_id) WHERE status=pending/returned；I(school_id,status,created_at) |
| school_approval_action | case_id uuid,step_no int,attempt_no int=1,reviewer_subject_type varchar(16),reviewer_subject_id uuid,decision varchar(20),comment varchar(1000)?,command_id uuid,acted_at timestamptz | U(command_id)；只追加；decision approve/reject/return，明确终止或重提 |
| school_exam | S,A,R,term_id uuid,teaching_class_id uuid,name varchar(150),exam_type varchar(30),start_at/end_at timestamptz,classroom_id uuid?,max_score numeric(8,2)=100,status varchar(20)=draft | I(term_id,status,start_at)；发布时间校验教室/师生考试冲突 |
| school_exam_invigilator | exam_id uuid,teacher_id uuid,role varchar(20)=invigilator | U(exam_id,teacher_id)；考试排班资源同样唯一占用 |
| school_exam_score | A,R,exam_id uuid,student_id uuid,score numeric(8,2)?,status varchar(20)=unrecorded,remark varchar(300)? | U(exam_id,student_id)；未录入=NULL而非0；absent/exempt/normal分别状态 |
| school_grade_scheme | S,A,R,teaching_class_id uuid,version_no int,status varchar(20)=draft,rounding_digits smallint=2 | U(teaching_class_id,version_no)；发布冻结 |
| school_grade_component | scheme_id uuid,code varchar(40),name varchar(100),weight numeric(7,4),max_score numeric(8,2),source_type varchar(20),source_id uuid?,sort int=0 | U(scheme_id,code)；weight0..1，总和=1；比固定usual/midterm/final三列更可扩展 |
| school_grade_component_score | component_id uuid,student_id uuid,score numeric(8,2)?,status varchar(20)=unrecorded,A,R | U(component_id,student_id)；未录不得自动算0 |
| school_course_grade | S,A,R,term_id uuid,teaching_class_id uuid,student_id uuid,scheme_id uuid,total_score numeric(8,2)?,grade_point numeric(6,2)?,credits_awarded numeric(8,2)=0,status varchar(20)=draft,calculation_snapshot jsonb,submitted_at/published_at timestamptz? | U(teaching_class_id,student_id)；发布后不可普通编辑 |
| school_grade_correction | S,A,R,grade_id uuid,expected_grade_revision int,old_snapshot/new_snapshot jsonb,reason varchar(1000),approval_case_id uuid?,status varchar(20)=pending,applied_at timestamptz?,applied_by_teacher_id uuid? | 审批通过应用新版本并留旧快照；申报时保存grade_revision，应用时旧值不符重新审核 |
| school_grade_history | grade_id uuid,version_no int,snapshot jsonb,correction_id uuid?,operator_user_id uuid,occurred_at timestamptz | U(grade_id,version_no)；只追加；不是直接覆盖一条change_log |

独立approval是School的轻量业务审批，不复用wf_*也不再造完整流程平台；策略发布冻结，有需求再增加多步/会签。成绩scheme支持任意受控组成项，不能强行所有课只有三次考试。学生只见published成绩；更正历史仅本人及授权教师/教务。

## 5. 学生事务目标表

| 表 | 字段 | U/I/C |
|---|---|---|
| school_dormitory_building/room/bed | building S,A,R,campus_id,code,name,gender_policy,enabled；room S,A,R,building_id,room_no,floor,gender_policy,enabled；bed S,A,R,room_id,bed_no,enabled | 各ID均uuid；文本长度code/room/bed 40，name150，gender16；U(school_id,code)、U(building_id,room_no)、U(room_id,bed_no) |
| school_dormitory_assignment | S,A,R,student_id uuid,bed_id uuid,status varchar(20)=active,checked_in_at timestamptz,checked_out_at timestamptz?,reason varchar(500)? | U(bed_id) WHERE active；U(student_id) WHERE active；换床锁旧/新床并同事务留历史 |
| school_academic_change | S,A,R,student_id uuid,type varchar(30),old_snapshot/new_snapshot jsonb,effective_date date,reason varchar(1000),status varchar(20)=draft,approval_case_id uuid? | transfer_major/suspend/resume/withdraw；批准后同事务应用学生和班级变更 |
| school_student_status_history | student_id uuid,change_id uuid,version_no int,status_snapshot jsonb,effective_date date,occurred_at timestamptz | U(student_id,version_no)，U(change_id)；只追加 |
| school_award_discipline | S,A,R,student_id uuid,type varchar(20),code varchar(50),title varchar(200),reason varchar(1000),effective_date date,status varchar(20)=draft,revoked_at timestamptz?,approval_case_id uuid? | award/discipline；撤销追加原因与事件，不删除历史 |
| school_aid_program | S,A,R,term_id uuid,code varchar(50),name varchar(150),quota int,awarded_count int=0,total_budget numeric(20,2),awarded_amount numeric(20,2)=0,amount_per_person numeric(20,2),starts_at/ends_at timestamptz,status varchar(20)=draft | U(school_id,term_id,code)；0<=awarded_count<=quota，0<=awarded_amount<=total_budget |
| school_aid_application | S,A,R,program_id uuid,student_id uuid,reason varchar(1000),evidence_file_ids jsonb=[],status varchar(20)=draft,approval_case_id uuid?,awarded_amount numeric(20,2)=0 | U(program_id,student_id)；批准原子扣名额与预算 |
| school_fee_bill | S,A,R,student_id uuid,term_id uuid,bill_no varchar(50),total_amount/paid_amount/refunded_amount numeric(20,2),currency_code varchar(3),status varchar(20)=unpaid,due_date date | U(school_id,bill_no)；不把学校收费塞Mall订单 |
| school_fee_bill_item | bill_id uuid,line_no int,fee_code varchar(50),name varchar(150),amount numeric(20,2) | U(bill_id,line_no)；合计等于账单 |
| school_fee_payment | bill_id uuid,command_id uuid,reference_no varchar(100),provider varchar(32),amount numeric(20,2),paid_at timestamptz,status varchar(20)=confirmed | U(provider,reference_no)；模拟/线下首版，渠道后续适配 |
| school_activity | S,A,R,code varchar(50),name varchar(200),starts_at/ends_at timestamptz,credits numeric(8,2),capacity int,status varchar(20)=draft | U(school_id,code)；第二课堂独立培养规则 |
| school_activity_participation | activity_id uuid,student_id uuid,status varchar(20)=registered,credits_awarded numeric(8,2)=0,verified_by uuid?,verified_at timestamptz? | U(activity_id,student_id)；签到/审核后计学分 |
| school_graduation_check | S,A,R,student_id uuid,training_plan_id uuid,input_snapshot jsonb,rule_version varchar(32),result varchar(20),issues jsonb,checked_at timestamptz | I(student_id,checked_at DESC)；pass/fail/manual_review；固定培养与成绩快照 |

## 6. 接口与DTO

M=/api/v2/admin/school，U=/api/v2/school。均为目标契约；teacher/student端永远由当前binding确定subject，不能靠传teacherId/studentId任意查人。

| 方法路径 | 输入 | 输出/权限 |
|---|---|---|
| GET U/me | schoolId?/bindingId? | 可用绑定、当前师生身份、工作区能力；不返回其他人档案 |
| GET/POST M/schools、campuses、departments、majors、classes、teachers、students、terms、courses | Q或对应主数据字段；PUT/{id} expectedRevision | 分类型DTO与Detail；school.*.manage，学校范围 |
| POST M/course-offerings；POST M/course-offerings/{id}/publish | courseId/termId/capacity/window；C | OfferingDetail/D；课程开放校验 |
| POST M/schedules/conflict-preview | termId,items[{classId,teacherIds,classroomId,weeks,weekday,sections}] | conflicts[{resourceType,id,week,section,existingScheduleId}] |
| POST M/schedules/batch；POST M/schedules/{id}/publish | commandId,items,expectedRevisions；C | 各项结果/或整批失败模式明确；真正占用唯一键重验 |
| GET U/student/schedule、U/teacher/schedule | bindingId,from,to | 实际课次List含已调课/停课状态，不只返回模板 |
| POST U/student/enrollments；POST U/student/enrollments/{id}/drop | commandId,teachingClassId；C | EnrollmentDto/容量摘要；本人，时间窗与冲突守卫 |
| POST M/teaching-classes/{id}/enrollments/batch | commandId,studentIds,reason | 各学生结果；教务可代选但仍守容量和先修规则 |
| POST U/teacher/sessions/{id}/attendance | commandId,expectedRevision,items[{studentId,status,remark}] | sessionRevision,results；任课教师，不接受不在班学生 |
| POST U/student/leaves；POST U/student/leaves/{id}/submit | 时间类型原因附件；C | LeaveDetail/approvalCaseId；本人 |
| GET U/teacher/approval-tasks；POST U/teacher/approval-cases/{id}/decide | Q；C,decision,reason | 个人待办/CaseDto；当前策略指定审核人 |
| POST M/exams；POST M/exams/{id}/publish | 时间、教室、invigilatorIds、maxScore；C | ExamDetail/D；教师/学生/教室冲突校验 |
| POST U/teacher/teaching-classes/{id}/grade-schemes | components[{code,name,weight,maxScore,sourceType,sourceId?}],expectedRevision | schemeId/validation；权重合计=1 |
| PUT U/teacher/teaching-classes/{id}/component-scores | commandId,items[{componentId,studentId,score?,status,expectedRevision}] | 行级results；批量查/写，某行失败可定位，不静默吞掉 |
| POST U/teacher/teaching-classes/{id}/grades/submit；POST M/teaching-classes/{id}/grades/publish | C,gradeIds | 结果清单；未录/缺考处理规则明确；发布权限独立 |
| POST U/teacher/grades/{id}/corrections | C,newComponentScores,reason | CorrectionDto/approvalCaseId；不裸改published |
| GET U/student/grades、exams、attendance、academic-overview | termId?,Q/from/to | 本人已发布/有效事实；分页或摘要各固定契约 |
| POST M/dormitory-assignments；POST M/dormitory-assignments/{id}/transfer、/checkout | studentId,bedId,commandId；C,newBedId/原因 | AssignmentDetail/D；管理员+学校范围，床位唯一占用 |
| POST M/academic-changes；POST M/academic-changes/{id}/submit | studentId,type,effectiveDate,newData,reason；C | ChangeDetail/approvalCaseId；独立审批 |
| POST U/student/aid-applications；POST M/aid-applications/{id}/award | programId,reason,evidence,commandId；C,amount | ApplicationDetail/D；名额预算条件扣减 |
| GET U/student/fee-bills；POST M/fee-bills/{id}/payments | Q；C,amount,provider,referenceNo | BillDetail/PaymentDto；不接受client paid=true |
| POST M/graduation-checks | studentIds,trainingPlanVersionId,commandId | runIds/results；可解释issues，不只一个布尔passed |

teacher个人办理与教务管理分接口模块。AdminWeb/ExtJS需要教务代办时提供M路径和专门权限，不直接调用U/teacher接口越过身份边界。

## 7. 扩展、批次与验收

S1主数据身份→S2排课选课/实际课次→S3考勤请假/考试组成成绩→S4宿舍学籍资助收费→S5第二课堂毕业。LMS、门禁一卡通、图书馆和自动优化排课后置外部接入，不影响既有课程/人员所有权。

验收：两学校薄绑定隔离；非任课教师不能点名改分；周模板/调课真实资源冲突；抢最后名额与床位只一成功；未录成绩不变0分；权重冻结与更正审批；转专业旧学籍可查；奖学金名额预算不超；重复收费记录不双记；毕业按快照解释缺项。

## 8. 资源与目标字段补充

| 表 | 字段 | U/I/C |
|---|---|---|
| school_teaching_class_group | teaching_class_id uuid,administrative_class_id uuid | U(teaching_class_id,administrative_class_id)；固定班组开课的冲突资源；选修混合班仍校验学生个人课表 |
| school_calendar_resource | S,resource_type varchar(16),resource_id uuid,resource_date date,section_no int,source_type varchar(20),source_id uuid | U(school_id,resource_type,resource_id,resource_date,section_no)；source class_session/exam，教师/教室/班组共享同一日期资源表，考试不能绕过日常课堂冲突 |
| school_session_teacher | session_id uuid,teacher_id uuid,role varchar(20)=instructor | U(session_id,teacher_id)；实际多人授课名单快照，资源占用按此展开；class_session.teacher_id为主讲摘要 |
| school_dormitory_building | S,A,R,campus_id uuid,code varchar(40),name varchar(150),gender_policy varchar(16)=mixed,enabled bool=true | U(school_id,code) |
| school_dormitory_room | S,A,R,building_id uuid,room_no varchar(40),floor int,gender_policy varchar(16)=mixed,enabled bool=true | U(building_id,room_no) |
| school_dormitory_bed | S,A,R,room_id uuid,bed_no varchar(40),enabled bool=true | U(room_id,bed_no) |

日常模板发布按教学日历生成实际课次与日期资源；考试/调课同样写日期资源。周模板占用负责预览和稳定规则，日期占用负责实际事实，两者必须在发布/更改事务内一致更新，不能只写一半。发布涉及已选学生时批量读取其其他有效课表并锁学生记录，避免排课变更与选课并发产生冲突。

import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

function read(relPath) {
  return fs.readFileSync(path.join(root, relPath), 'utf8')
}

const members = read('src/views/company/MembersView.vue')
const profile = read('src/views/company/ProfileView.vue')

// 1. 邀请、变更角色、停用三个写入口各有在途守卫，连点不会重复提交
assert.match(
  members,
  /const handleCreateInvite = async \(\) => \{\s*if \(submittingInvite\.value \|\| !inviteFormRef\.value\) return/,
  '生成邀请缺少在途守卫'
)
assert.match(
  members,
  /const handleUpdateRole = async \(\) => \{\s*if \(!currentEditingMember\.value \|\| updatingRole\.value\) return/,
  '变更角色缺少在途守卫'
)
assert.match(
  members,
  /const handleDeactivate = async \(row: PartnerMemberDto\) => \{\s*if \(deactivatingId\.value\) return\s*deactivatingId\.value = row\.id/,
  '停用成员缺少行级在途锁'
)
assert.match(
  members,
  /disableMemberApi\(row\.id\)[\s\S]{0,400}?\} finally \{\s*deactivatingId\.value = ''/,
  '停用成员失败后未释放锁'
)

// 2. 停用按钮在途时禁用并显示加载态
assert.match(members, /:loading="deactivatingId === row\.id"/, '停用按钮缺少行级加载态')
assert.match(members, /:disabled="isLastOwner\(row\) \|\| !!deactivatingId"/, '停用按钮在途时未禁用')

// 3. 剪贴板失败不能留下未捕获拒绝
assert.match(
  members,
  /const copyToken = async \(token: string\) => \{[\s\S]{0,200}?await navigator\.clipboard\.writeText\(token\)[\s\S]{0,200}?catch \{/,
  '复制令牌缺少失败处理'
)
assert.doesNotMatch(members, /^\s*navigator\.clipboard\.writeText\(token\)$/m, '复制令牌不能忽略返回的 Promise')

// 4. 企业档案保存同样需要保存中的早退
assert.match(profile, /const handleSave = async \(\) => \{\s*if \(saving\.value \|\| !formRef\.value\) return/, '企业档案保存缺少在途守卫')
assert.match(profile, /:loading="saving"/, '企业档案保存按钮缺少加载态')

// 5. 成员与企业档案的加载都以公司维度票号丢弃旧响应
assert.match(members, /let memberSeq = 0/, '成员列表缺少公司维度票号')
assert.match(
  members,
  /if \(seq !== memberSeq \|\| companyStore\.currentCompanyId !== companyId\) return/,
  '成员列表未丢弃换公司后的旧响应'
)
assert.match(profile, /let profileSeq = 0/, '企业档案缺少公司维度票号')

console.log('PASS: 8 member / profile write-action assertions.')

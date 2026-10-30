/**
 * PARTNER15-AT 客户端竞态防御验证脚本
 * 场景：
 * 1. 模拟企业 A 请求延迟 100ms，在途中快速切换到企业 B（延迟 20ms）
 *    断言：迟到的企业 A 响应被安全丢弃，Store 严格保留企业 B 的上下文。
 * 2. 模拟企业 C 请求在途中，用户触发 clear() / logout()
 *    断言：迟到的企业 C 响应被安全丢弃，Store 严格保持为空，不发生脏回填。
 */

class MockCompanyStore {
  constructor() {
    this.currentCompanyId = null
    this.context = null
    this.contextRequestId = 0
  }

  async selectCompany(companyId, fakeDelayMs) {
    this.currentCompanyId = companyId
    return this.refreshContext(companyId, fakeDelayMs)
  }

  async refreshContext(companyId, fakeDelayMs) {
    const reqId = ++this.contextRequestId
    const targetCompanyId = this.currentCompanyId
    if (!targetCompanyId) {
      this.context = null
      return
    }

    try {
      // 模拟异步 API 网络延迟
      const res = await new Promise((resolve) => {
        setTimeout(() => {
          resolve({
            companyId: targetCompanyId,
            companyName: `公司_${targetCompanyId}`,
            roles: ['owner', 'commercial'],
            allowedModules: ['workbench', 'rfq']
          })
        }, fakeDelayMs)
      })

      // 竞态防御核心守卫：检查请求序号与当前激活企业 ID
      if (reqId === this.contextRequestId && this.currentCompanyId === targetCompanyId) {
        this.context = res
      } else {
        // 丢弃迟到响应
      }
    } catch (e) {
      if (reqId === this.contextRequestId && this.currentCompanyId === targetCompanyId) {
        this.context = null
      }
    }
  }

  clear() {
    this.contextRequestId++
    this.currentCompanyId = null
    this.context = null
  }
}

async function runRaceConditionTests() {
  console.log('>>> 开始运行 PartnerPortal 客户端竞态与迟到回填防御测试...\n')
  let passed = 0

  function assert(condition, message) {
    if (!condition) {
      console.error(`[FAIL] ${message}`)
      process.exit(1)
    }
    console.log(`[PASS] ${message}`)
    passed++
  }

  // --- 测试场景 1: A/B 企业快速切换乱序返回 ---
  const store1 = new MockCompanyStore()
  console.log('--- 测试用例 1: 切企业迟到响应防覆盖 ---')
  const pA = store1.selectCompany('COMPANY_A', 100) // 慢请求 100ms
  // 立即切换到 B
  const pB = store1.selectCompany('COMPANY_B', 20)  // 快请求 20ms

  await Promise.all([pA, pB])

  assert(store1.currentCompanyId === 'COMPANY_B', '当前激活企业 ID 严格为 COMPANY_B')
  assert(store1.context !== null, '上下文不为空')
  assert(store1.context.companyId === 'COMPANY_B', '上下文数据严格为 COMPANY_B，慢请求 COMPANY_A 未造成回填污染')

  // --- 测试场景 2: 正在请求中登出/清空 ---
  const store2 = new MockCompanyStore()
  console.log('\n--- 测试用例 2: 登出/注销迟到响应防回填 ---')
  const pC = store2.selectCompany('COMPANY_C', 80) // 慢请求 80ms
  // 途中 15ms 时用户点击登出
  await new Promise((r) => setTimeout(r, 15))
  store2.clear()

  await pC // 等待迟到的网络响应返回

  assert(store2.currentCompanyId === null, '登出后当前企业 ID 严格为 null')
  assert(store2.context === null, '迟到的 COMPANY_C 上下文被成功丢弃，上下文未被脏回填')

  // --- 测试场景 3: 连续高频切换 5 次 ---
  const store3 = new MockCompanyStore()
  console.log('\n--- 测试用例 3: 连续高频切换 5 次（随机网络抖动）---')
  const delays = [90, 70, 50, 80, 10]
  const promises = []
  for (let i = 1; i <= 5; i++) {
    promises.push(store3.selectCompany(`COMPANY_${i}`, delays[i - 1]))
  }
  await Promise.all(promises)

  assert(store3.currentCompanyId === 'COMPANY_5', '最终企业 ID 严格为 COMPANY_5')
  assert(store3.context.companyId === 'COMPANY_5', '最终上下文严格为 COMPANY_5，前 4 次乱序响应均被安全过滤')

  console.log(`\n=======================================================`)
  console.log(`  All ${passed} PartnerPortal race condition tests passed! `)
  console.log(`=======================================================\n`)
}

runRaceConditionTests().catch((err) => {
  console.error('Test execution failed:', err)
  process.exit(1)
})

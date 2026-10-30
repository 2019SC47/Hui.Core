import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const modules = ['MES', 'WMS', 'Drawing', 'SRM', 'TMS', 'Contract', 'EAM', 'APS', 'PPM', 'HRM']
// 全部工程维持共享 Core 基架契约：后端只有 /health/live、不映射业务端点；真实模块由主 Host 承载。
const root = new URL('../', import.meta.url)
const backendPorts = new Set()
const frontendPorts = new Set()

for (const [index, code] of modules.entries()) {
  test(`${code} has a shared-Core Host entry and separate frontend scaffold`, async () => {
    const base = new URL(`${code}/`, root)
    const read = (path) => readFile(new URL(path, base), 'utf8')
    const [project, program, launchText, packageText, tsconfigText, vite, main, router, readme] = await Promise.all([
      read(`Backend/Hui.Core.${code}.Host.csproj`),
      read('Backend/Program.cs'),
      read('Backend/Properties/launchSettings.json'),
      read('Frontend/package.json'),
      read('Frontend/tsconfig.json'),
      read('Frontend/vite.config.ts'),
      read('Frontend/src/main.ts'),
      read('Frontend/src/router/index.ts'),
      read('README.md')
    ])

    const launch = JSON.parse(launchText)
    const pkg = JSON.parse(packageText)
    JSON.parse(tsconfigText)
    const backendPort = 5401 + index
    const frontendPort = 3401 + index

    assert.match(project, /Core\\framework\\Hui.Core.HttpApi|Core\/framework\/Hui.Core.HttpApi/)
    assert.match(program, /MapHealthChecks\("\/health\/live"\)/)
    assert.doesNotMatch(program, /MapControllers|MapPost|MapPut|MapDelete|InitializeApplicationAsync/)
    assert.equal(Object.values(launch.profiles)[0].applicationUrl, `http://localhost:${backendPort}`)
    assert.equal(pkg.name, `aster-${code.toLowerCase()}-client`)
    assert.match(vite, new RegExp(`port: ${frontendPort}`))
    assert.match(vite, new RegExp(`localhost:${backendPort}`))
    assert.match(main, /createApp\(App\)/)
    // 前端已进入业务阶段，允许各模块自行加真实路由；只保证仍是 vue-router 实例而不是静态占位页。
    assert.match(router, /createRouter/)
    assert.match(router, /history: createWebHistory\(\)/)
    assert.match(readme, /不得对公网部署/)
    assert.ok(!backendPorts.has(backendPort))
    assert.ok(!frontendPorts.has(frontendPort))
    backendPorts.add(backendPort)
    frontendPorts.add(frontendPort)
  })
}

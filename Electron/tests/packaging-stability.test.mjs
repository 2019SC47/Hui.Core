import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const require = createRequire(import.meta.url);
const read = (relativePath) => readFileSync(new URL(relativePath, import.meta.url), 'utf8');

function load(relativePath) {
  const code = ts.transpileModule(read(relativePath), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  }).outputText;
  const filename = fileURLToPath(new URL(relativePath, import.meta.url));
  const module = { exports: {} };
  new Function('module', 'exports', 'require', '__filename', '__dirname', code)(
    module,
    module.exports,
    require,
    filename,
    path.dirname(filename),
  );
  return module.exports;
}

const pkg = JSON.parse(read('../package.json'));
const builder = pkg.build;

test('main entry, files and extraResources agree with the build outputs', () => {
  const tsconfig = JSON.parse(read('../tsconfig.electron.json').replace(/\/\/.*$/gm, ''));
  assert.equal(pkg.main, 'dist-electron/electron/main.js', 'package.json main 指向打包入口');
  assert.equal(tsconfig.compilerOptions.outDir, 'dist-electron', '主进程 tsc 输出目录必须与 main 一致');
  assert.ok(builder.files.includes('dist-electron/**'), 'asar 必须带主进程产物');
  assert.ok(builder.files.includes('dist/**'), 'asar 必须带渲染进程产物');
  assert.ok(builder.files.includes('package.json'), 'asar 必须带 package.json 以读取入口与版本');
});

test('runtime assets are shipped next to the app and resolved from resourcesPath', () => {
  assert.ok(Array.isArray(builder.extraResources) && builder.extraResources.length >= 1);
  const resourceRule = builder.extraResources.find((rule) => rule.to === 'resources');
  assert.ok(resourceRule, '托盘图标目录必须作为 extraResources 发布');
  for (const asset of ['tray.png', 'icon.png']) {
    const file = fileURLToPath(new URL(`../${resourceRule.from}/${asset}`, import.meta.url));
    assert.ok(statSync(file).size > 0, `${asset} 不能是空文件`);
    assert.equal(readFileSync(file).subarray(0, 8).toString('hex'), '89504e470d0a1a0a', `${asset} 必须是有效 PNG`);
  }
  const traySource = read('../electron/tray.ts');
  assert.match(traySource, /process\.resourcesPath,\s*'resources',\s*'tray\.png'/, '打包态托盘图标必须取 resourcesPath/resources');
  assert.match(traySource, /app\.getAppPath\(\),\s*'resources',\s*'tray\.png'/, '开发态托盘图标必须取项目 resources');
});

test('the Windows icon is a structurally valid ICO with a 256px entry', () => {
  const ico = readFileSync(new URL('../build/icon.ico', import.meta.url));
  assert.equal(ico.readUInt16LE(0), 0, 'ICO 保留字段必须为 0');
  assert.equal(ico.readUInt16LE(2), 1, 'ICO 类型必须为 icon');
  const count = ico.readUInt16LE(4);
  assert.ok(count >= 1, 'ICO 至少包含一个图像');
  const sizes = [];
  for (let index = 0; index < count; index += 1) {
    const entry = 6 + index * 16;
    const width = ico.readUInt8(entry) || 256;
    const height = ico.readUInt8(entry + 1) || 256;
    const bytes = ico.readUInt32LE(entry + 8);
    const offset = ico.readUInt32LE(entry + 12);
    assert.equal(width, height, 'ICO 条目必须是正方形');
    assert.ok(bytes > 0, 'ICO 条目不得声明空数据');
    assert.ok(offset + bytes <= ico.length, `条目 ${index} 声明 ${bytes} 字节但越过文件末尾，图标会被打包工具拒绝`);
    sizes.push(width);
  }
  assert.ok(sizes.includes(256), 'Windows 安装包图标必须包含 256x256 条目');
});

test('appId, productName and single-instance configuration stay consistent', () => {
  assert.equal(builder.appId, 'com.pems.aster.electron');
  assert.match(read('../electron/main.ts'), /app\.setAppUserModelId\('com\.pems\.aster\.electron'\)/);
  assert.equal(builder.productName, 'PEMS');
  assert.match(pkg.version, /^\d+\.\d+\.\d+$/, '自动更新依赖 semver 版本号');
  assert.ok(
    builder.protocols?.some((protocol) => protocol.schemes?.includes('aster')),
    '安装包必须声明 aster 协议，否则深链在冷启动时无法唤起',
  );
  const mainSource = read('../electron/main.ts');
  assert.match(mainSource, /app\.requestSingleInstanceLock\(\)/, 'Windows 必须保持单实例锁');
  assert.match(mainSource, /app\.isReady\(\)[\s\S]*app\.whenReady\(\)\.then\(open\)/, '第二个实例早于 ready 到达时不能直接创建窗口');
});

test('renderer crashes and failed loads are recovered instead of leaving an invisible window', () => {
  const windowSource = read('../electron/window.ts');
  assert.match(windowSource, /webContents\.on\('render-process-gone'/, '渲染进程崩溃后必须尝试恢复');
  assert.match(windowSource, /webContents\.on\('did-fail-load'/, '主框架加载失败后必须重试并显示窗口');
  assert.match(windowSource, /window\.show\(\)/, '重试耗尽后必须显示窗口');

  const { isIgnorableLoadFailure, shouldReloadAfterCrash } = load('../electron/windowRecovery.ts');
  assert.equal(isIgnorableLoadFailure(-3), true, 'ERR_ABORTED 是导航被接管，不应触发恢复');
  assert.equal(isIgnorableLoadFailure(-105), false);
  assert.equal(shouldReloadAfterCrash('clean-exit', 0), false);
  assert.equal(shouldReloadAfterCrash('crashed', 0), true);
  assert.equal(shouldReloadAfterCrash('crashed', 2), false, '连续崩溃必须有上限，避免无限重载');
});

test('placeholder update feeds are recognized and never auto-checked', () => {
  const { isUpdateFeedConfigured, parseUpdateFeedUrl } = load('../electron/updateFeed.ts');
  assert.ok(builder.publish?.length, 'publish 不能为空，否则 electron-updater 缺少 app-update.yml');
  const placeholder = parseUpdateFeedUrl('provider: generic\nurl: http://localhost:5000/updates/\n');
  assert.equal(placeholder, 'http://localhost:5000/updates/');
  assert.equal(isUpdateFeedConfigured(placeholder), false);
  assert.equal(isUpdateFeedConfigured('http://127.0.0.1:5000/updates/'), false);
  assert.equal(isUpdateFeedConfigured('https://updates.example.com/pems/'), true);
  assert.equal(isUpdateFeedConfigured(''), false);
  assert.equal(isUpdateFeedConfigured(null), false);
  assert.equal(isUpdateFeedConfigured('not-a-url'), false);

  const updateSource = read('../electron/update.ts');
  assert.match(updateSource, /isUpdateFeedConfigured\(packagedFeedUrl\(\)\)/, '自动检查前必须先确认 feed 不是占位地址');
  assert.match(updateSource, /'未配置更新源，无法检查更新'/, '手动检查占位 feed 时要有明确提示');
});

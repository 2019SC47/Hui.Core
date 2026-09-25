/**
 * 开发启动脚本：编译主进程 → 启动 Vite 开发服务器 → 启动 Electron。
 * 监听 electron / shared 目录变化，自动重新编译并重启 Electron。
 */
import { spawn, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { watch } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { createServer } from 'vite';

const require = createRequire(import.meta.url);
const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function buildMain(): void {
  const tsc = require.resolve('typescript/bin/tsc');
  const result = spawnSync(process.execPath, [tsc, '-p', 'tsconfig.electron.json'], {
    cwd: projectRoot,
    stdio: 'inherit',
  });
  if (result.status !== 0) {
    throw new Error('主进程编译失败，请先修复 TypeScript 错误');
  }
}

async function main(): Promise<void> {
  buildMain();

  const server = await createServer({ configFile: path.join(projectRoot, 'vite.config.ts') });
  await server.listen();
  const address = server.httpServer?.address();
  const port = typeof address === 'object' && address ? address.port : 5183;
  const devServerUrl = `http://localhost:${port}`;
  server.printUrls();

  const electronPath = require('electron') as unknown as string;
  let electron: ReturnType<typeof spawn> | null = null;
  let restarting = false;

  const startElectron = () => {
    electron = spawn(electronPath, ['.'], {
      cwd: projectRoot,
      stdio: 'inherit',
      env: { ...process.env, ASTER_DEV_SERVER_URL: devServerUrl },
    });
    electron.on('exit', () => {
      if (!restarting) {
        void server.close().then(() => process.exit(0));
      }
    });
  };

  const restart = () => {
    if (!electron) {
      return;
    }
    restarting = true;
    electron.kill();
    electron.on('exit', () => {
      restarting = false;
      startElectron();
    });
  };

  const debounce = (fn: () => void) => {
    let timer = null as NodeJS.Timeout | null;
    return () => {
      if (timer) {
        clearTimeout(timer);
      }
      timer = setTimeout(fn, 300);
    };
  };

  const rebuild = debounce(() => {
    try {
      buildMain();
      console.log('[dev] 主进程已重新编译，重启 Electron');
      restart();
    } catch (error) {
      console.error('[dev] 重新编译失败：', (error as Error).message);
    }
  });

  watch(path.join(projectRoot, 'electron'), { recursive: true }, rebuild);
  watch(path.join(projectRoot, 'shared'), { recursive: true }, rebuild);

  startElectron();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

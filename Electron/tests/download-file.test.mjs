import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const require = createRequire(import.meta.url);
const read = (relativePath) => readFileSync(new URL(relativePath, import.meta.url), 'utf8');

function load(relativePath) {
  const source = readFileSync(new URL(relativePath, import.meta.url), 'utf8');
  const code = ts.transpileModule(source, {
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

const {
  checksumFromServerHash,
  commitPartialDownload,
  hashFileSync,
  nextAvailablePath,
  partialPathFor,
  removeOrphanPartialFiles,
  removePartialFiles,
  sanitizeDownloadFileName,
} = load('../electron/downloadFile.ts');

function withTempDir(run) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'pems-download-'));
  try {
    return run(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('download file names lose every path component', () => {
  assert.equal(sanitizeDownloadFileName('../../../secret.txt'), 'secret.txt');
  assert.equal(sanitizeDownloadFileName('C:\\Windows\\System32\\cmd.exe'), 'cmd.exe');
  assert.equal(sanitizeDownloadFileName('...test.tar.gz'), 'test.tar.gz');
  assert.match(sanitizeDownloadFileName('   '), /^download-\d+$/);
});

test('partial files use a recognizable .part suffix', () => {
  assert.equal(partialPathFor('C:\\downloads\\a.zip'), 'C:\\downloads\\a.zip.part');
  assert.notEqual(partialPathFor('a.zip'), 'a.zip');
});

test('repeated downloads do not overwrite finished files but reuse a stale .part name', () => {
  withTempDir((dir) => {
    const finalPath = path.join(dir, 'report.xlsx');
    assert.equal(nextAvailablePath(finalPath), finalPath);

    writeFileSync(partialPathFor(finalPath), 'half');
    assert.equal(nextAvailablePath(finalPath), finalPath, '遗留 .part 不应把用户文件挤到 (1) 名字上');

    writeFileSync(finalPath, 'done');
    assert.equal(nextAvailablePath(finalPath), path.join(dir, 'report (1).xlsx'));
    writeFileSync(path.join(dir, 'report (1).xlsx'), 'done');
    assert.equal(nextAvailablePath(finalPath), path.join(dir, 'report (2).xlsx'));

    const taken = (candidate) => candidate === path.join(dir, 'report (2).xlsx');
    assert.equal(
      nextAvailablePath(finalPath, taken),
      path.join(dir, 'report (3).xlsx'),
      '同名文件正在下载中时也必须顺延，不能共用 .part',
    );
  });
});

test('interrupted or cancelled downloads clean both .part and Chromium .crdownload files', () => {
  withTempDir((dir) => {
    const partial = path.join(dir, 'video.mp4.part');
    writeFileSync(partial, 'half');
    writeFileSync(`${partial}.crdownload`, 'half');
    removePartialFiles(partial);
    assert.equal(existsSync(partial), false);
    assert.equal(existsSync(`${partial}.crdownload`), false);
    assert.doesNotThrow(() => removePartialFiles(partial), '文件已不存在时清理不得抛错');
  });
});

test('a complete download only becomes visible after the byte count matches', () => {
  withTempDir((dir) => {
    const finalPath = path.join(dir, 'archive.zip');
    const partial = partialPathFor(finalPath);
    writeFileSync(partial, 'x'.repeat(1024));

    const commit = commitPartialDownload(partial, finalPath, 1024, 1024);
    assert.equal(commit.ok, true);
    assert.equal(commit.path, finalPath);
    assert.equal(existsSync(partial), false);
    assert.equal(readFileSync(finalPath, 'utf8').length, 1024);
  });
});

test('a truncated download is discarded instead of being exposed as finished', () => {
  withTempDir((dir) => {
    const finalPath = path.join(dir, 'archive.zip');
    const partial = partialPathFor(finalPath);
    writeFileSync(partial, 'x'.repeat(512));

    const commit = commitPartialDownload(partial, finalPath, 512, 1024);
    assert.equal(commit.ok, false);
    assert.match(commit.reason, /不完整/);
    assert.equal(existsSync(partial), false, '残缺 .part 必须清理，不能污染下载目录');
    assert.equal(existsSync(finalPath), false, '残缺数据不得改名为最终文件');
  });
});

test('file size on disk is trusted over the reported received bytes', () => {
  withTempDir((dir) => {
    const finalPath = path.join(dir, 'archive.zip');
    const partial = partialPathFor(finalPath);
    writeFileSync(partial, 'x'.repeat(512));

    const commit = commitPartialDownload(partial, finalPath, 1024, 1024);
    assert.equal(commit.ok, false, '下载管理器报满字节但磁盘文件不足时仍算失败');
    assert.equal(existsSync(partial), false);
    assert.equal(existsSync(finalPath), false);
  });
});

test('unknown total size still commits the downloaded payload', () => {
  withTempDir((dir) => {
    const finalPath = path.join(dir, 'stream.bin');
    const partial = partialPathFor(finalPath);
    writeFileSync(partial, 'payload');

    const commit = commitPartialDownload(partial, finalPath, 7, 0);
    assert.equal(commit.ok, true);
    assert.equal(readFileSync(finalPath, 'utf8'), 'payload');
  });
});

test('a missing partial file reports failure without leaving an empty result', () => {
  withTempDir((dir) => {
    const finalPath = path.join(dir, 'gone.bin');
    const commit = commitPartialDownload(partialPathFor(finalPath), finalPath, 0, 0);
    assert.equal(commit.ok, false);
    assert.equal(commit.path, '');
    assert.equal(existsSync(finalPath), false);
  });
});

const PAYLOAD = 'pems-download-integrity-payload';

test('hashFileSync produces standard md5 and sha256 digests reading in chunks', () => {
  withTempDir((dir) => {
    const file = path.join(dir, 'chunked.bin');
    writeFileSync(file, PAYLOAD);
    const md5 = hashFileSync(file, 'md5');
    const sha256 = hashFileSync(file, 'sha256');
    assert.ok(md5?.equals(createHash('md5').update(PAYLOAD).digest()));
    assert.ok(sha256?.equals(createHash('sha256').update(PAYLOAD).digest()));
    assert.equal(hashFileSync(path.join(dir, 'missing.bin'), 'sha256'), null, '文件不可读时返回 null 而不是抛错');
  });
});

test('server file hashes become checksum targets only when they are sha256 hex', () => {
  const sha256Hex = createHash('sha256').update(PAYLOAD).digest('hex');

  const byServerHash = checksumFromServerHash(sha256Hex);
  assert.equal(byServerHash?.algorithm, 'sha256');
  assert.ok(byServerHash?.expected.equals(Buffer.from(sha256Hex, 'hex')));

  const upper = checksumFromServerHash(sha256Hex.toUpperCase());
  assert.ok(upper?.expected.equals(Buffer.from(sha256Hex, 'hex')), '大写 hex 与 Core 的小写摘要等价');

  assert.equal(checksumFromServerHash(null), null, '没有服务端摘要时回退 size 校验');
  assert.equal(checksumFromServerHash(''), null);
  assert.equal(checksumFromServerHash('   '), null);
  assert.equal(checksumFromServerHash('d41d8cd98f00b204e9800998ecf8427e'), null, '32 位 hex 是 md5，不能当 sha256 校验');
  assert.equal(checksumFromServerHash('not-a-hash'), null, '格式不受控的手填摘要不产生校验目标');
  assert.equal(checksumFromServerHash('g'.repeat(64)), null);
});

test('a completed download matching the declared checksum is committed', () => {
  withTempDir((dir) => {
    const finalPath = path.join(dir, 'verified.zip');
    const partial = partialPathFor(finalPath);
    writeFileSync(partial, PAYLOAD);

    const commit = commitPartialDownload(
      partial,
      finalPath,
      PAYLOAD.length,
      PAYLOAD.length,
      checksumFromServerHash(createHash('sha256').update(PAYLOAD).digest('hex')),
    );
    assert.equal(commit.ok, true);
    assert.equal(readFileSync(finalPath, 'utf8'), PAYLOAD);
  });
});

test('a byte-perfect download with a mismatching checksum is discarded, not exposed', () => {
  withTempDir((dir) => {
    const finalPath = path.join(dir, 'tampered.zip');
    const partial = partialPathFor(finalPath);
    writeFileSync(partial, PAYLOAD);

    const commit = commitPartialDownload(
      partial,
      finalPath,
      PAYLOAD.length,
      PAYLOAD.length,
      checksumFromServerHash(createHash('sha256').update('different-content').digest('hex')),
    );
    assert.equal(commit.ok, false, 'size 合格但摘要不匹配必须判失败');
    assert.match(commit.reason, /校验失败/);
    assert.equal(existsSync(partial), false, '校验失败的 .part 必须清理');
    assert.equal(existsSync(finalPath), false);
  });
});

test('a missing partial with a declared checksum still fails instead of committing', () => {
  withTempDir((dir) => {
    const finalPath = path.join(dir, 'unreadable.zip');
    const commit = commitPartialDownload(
      partialPathFor(finalPath),
      finalPath,
      0,
      0,
      checksumFromServerHash(createHash('sha256').update(PAYLOAD).digest('hex')),
    );
    assert.equal(commit.ok, false);
    assert.equal(existsSync(finalPath), false);
  });
});

test('orphan .part files left by a killed process are swept at startup, real files stay', () => {
  withTempDir((dir) => {
    writeFileSync(path.join(dir, 'movie.mp4.part'), 'half');
    writeFileSync(path.join(dir, 'movie.mp4.part.crdownload'), 'half');
    writeFileSync(path.join(dir, 'movie.mp4'), 'done');
    writeFileSync(path.join(dir, 'report.xlsx'), 'done');
    writeFileSync(path.join(dir, 'notes.part.txt'), '用户自己的文件，名字里恰好带 .part');

    removeOrphanPartialFiles(dir);

    const left = readdirSync(dir).sort();
    assert.deepEqual(left, ['movie.mp4', 'notes.part.txt', 'report.xlsx'], '只清 .part 残件，正常文件不受影响');
  });
});

test('a missing or unreadable download directory does not break the sweep', () => {
  assert.doesNotThrow(() => removeOrphanPartialFiles(''));
  assert.doesNotThrow(() => removeOrphanPartialFiles(path.join(os.tmpdir(), 'pems-download-not-exist')));
});

test('the main-process pipeline sweeps at startup, verifies declared checksums and never stalls rejected transfers', () => {
  const source = read('../electron/download.ts');
  assert.match(
    source,
    /if \(downloadDir\) \{\s*removeOrphanPartialFiles\(downloadDir\);\s*\}/,
    '注册下载处理器时必须先清扫上次异常退出遗留的孤儿 .part',
  );
  assert.match(
    source,
    /checksumFromServerHash\(target\.expectedSha256\)/,
    '完成提交必须按服务端声明的 SHA-256 摘要校验内容',
  );
  assert.match(
    source,
    /expectedSha256: request\?\.expectedSha256/,
    '渲染进程声明的摘要必须跟到具体下载项，不能丢失',
  );
  assert.match(
    source,
    /下载源不在允许范围内，已取消/,
    '同源白名单拒绝渲染进程发起的下载时必须回推终态，不能让界面永远停在下载中',
  );
  assert.ok(
    source.indexOf('commitPartialDownload') < source.indexOf('activePartials.delete'),
    '并发占用释放必须晚于提交改名，否则并发同名下载会删掉本笔尚未改名的 .part',
  );
});

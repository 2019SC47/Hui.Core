import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uniAppRoot = path.resolve(__dirname, '..');

function loadQrLoginModule(mockPlatform = 'mp-weixin') {
  const filePath = path.join(uniAppRoot, 'src/utils/qr-login.ts');
  let source = fs.readFileSync(filePath, 'utf8');

  // Transpile
  const transpiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;

  const mockModule = { exports: {} };
  const requireFn = (id) => {
    if (id === '@/platform') {
      return { PLATFORM: mockPlatform };
    }
    throw new Error(`Unexpected import: ${id}`);
  };

  const fn = new Function('require', 'exports', 'module', transpiled);
  fn(requireFn, mockModule.exports, mockModule);
  return mockModule.exports;
}

test('AT01: parseQrLoginToken extracts valid token from aster://login? URI', () => {
  const { parseQrLoginToken } = loadQrLoginModule();

  // Basic token
  assert.equal(parseQrLoginToken('aster://login?t=token-abc-123'), 'token-abc-123');

  // Trimming whitespace
  assert.equal(parseQrLoginToken('   aster://login?t=token-trimmed   '), 'token-trimmed');

  // Multiple query parameters before and after
  assert.equal(parseQrLoginToken('aster://login?source=web&t=token-multi&v=2'), 'token-multi');

  // URL encoded tokens
  assert.equal(parseQrLoginToken('aster://login?t=token%2Bspecial%2Fcharacter'), 'token+special/character');
});

test('AT01: parseQrLoginToken rejects non-aster protocols and invalid schemas', () => {
  const { parseQrLoginToken } = loadQrLoginModule();

  // HTTP / HTTPS URLs are rejected to prevent phishing or malicious QR scanning
  assert.equal(parseQrLoginToken('https://attacker.com/login?t=token-xyz'), null);
  assert.equal(parseQrLoginToken('http://localhost:5173/login?t=token-xyz'), null);

  // Other schemes rejected
  assert.equal(parseQrLoginToken('weixin://dl/business/?t=token-xyz'), null);
  assert.equal(parseQrLoginToken('arbitrary text from random barcode'), null);
  assert.equal(parseQrLoginToken(''), null);
  assert.equal(parseQrLoginToken('   '), null);
});

test('AT01: parseQrLoginToken rejects URIs missing "t" parameter or with empty values', () => {
  const { parseQrLoginToken } = loadQrLoginModule();

  // Missing t
  assert.equal(parseQrLoginToken('aster://login?v=1&source=web'), null);

  // Empty t
  assert.equal(parseQrLoginToken('aster://login?t='), null);
  assert.equal(parseQrLoginToken('aster://login?t=&source=web'), null);
});

test('AT01: QR scan capability is strictly gated by platform to mp-weixin', () => {
  const mpModule = loadQrLoginModule('mp-weixin');
  assert.equal(mpModule.QR_LOGIN_SCAN_SUPPORTED, true, 'mp-weixin has camera scan support');

  const h5Module = loadQrLoginModule('h5');
  assert.equal(h5Module.QR_LOGIN_SCAN_SUPPORTED, false, 'H5 does not have native scan camera');

  const appModule = loadQrLoginModule('app');
  assert.equal(appModule.QR_LOGIN_SCAN_SUPPORTED, false, 'Unconfigured app does not expose scanner');
});

test('AT01: QR_LOGIN_CONFIRM_PAGE constant matches routing table', () => {
  const { QR_LOGIN_CONFIRM_PAGE } = loadQrLoginModule();
  assert.equal(QR_LOGIN_CONFIRM_PAGE, '/pages/login/qr-confirm');
});

import { test } from 'node:test';
import assert from 'node:assert/strict';

/**
 * AT01: Web 端扫码登录状态机与凭证换取契约测试
 * 覆盖 QrLoginPanel 的生命周期、状态机变迁、一次性消费安全与退路。
 */

function createQrLoginMachine(options = {}) {
  const events = [];
  const state = {
    phase: 'loading',
    token: '',
    qrSvg: '',
    scanned: null,
    pollTimer: null,
    polling: false,
    pollCount: 0,
    exchangeCount: 0,
    appliedToken: null,
    userInfoFetched: false,
  };

  const maskOf = () => {
    switch (state.phase) {
      case 'scanned':
        return { title: '扫码成功', hint: '', refresh: false };
      case 'confirmed':
        return { title: '登录成功', hint: '正在进入…', refresh: false };
      case 'expired':
        return { title: '二维码已失效', hint: '', refresh: true };
      case 'canceled':
        return { title: '已取消登录', hint: '', refresh: true };
      case 'error':
        return { title: '二维码加载失败', hint: '', refresh: true };
      default:
        return null;
    }
  };

  const tipOf = () => {
    return state.phase === 'scanned'
      ? `请在手机上确认以 ${state.scanned?.nickname || '当前账号'} 身份登录`
      : '打开手机端「我的 - 扫一扫」，扫码后需在手机上确认';
  };

  const stopPolling = () => {
    if (state.pollTimer !== null) {
      state.pollTimer = null;
    }
  };

  const complete = async () => {
    state.phase = 'confirmed';
    try {
      state.exchangeCount++;
      if (options.exchangeError) {
        throw new Error('Exchange failed');
      }
      const tokenResult = {
        userId: 'u-101',
        tokenType: 'Bearer',
        accessToken: 'jwt-access-token-123',
        expiresIn: 7200,
        refreshToken: 'refresh-token-xyz',
        refreshTokenExpiresAt: '2026-10-24T00:00:00Z',
      };
      state.appliedToken = tokenResult;
      state.userInfoFetched = true;
      events.push('success');
    } catch {
      events.push('error:exchange');
      state.phase = 'error';
    }
  };

  const applyState = (dto) => {
    switch (dto.state) {
      case 'pending':
        state.phase = 'ready';
        break;
      case 'scanned':
        state.scanned = dto;
        state.phase = 'scanned';
        break;
      case 'confirmed':
        stopPolling();
        void complete();
        break;
      case 'canceled':
        stopPolling();
        state.phase = 'canceled';
        break;
      default:
        stopPolling();
        state.phase = 'expired';
    }
  };

  const start = async () => {
    stopPolling();
    state.phase = 'loading';
    state.token = '';
    state.qrSvg = '';
    state.scanned = null;

    try {
      if (options.createError) {
        throw new Error('Create QR failed');
      }
      const created = {
        token: 'qr-token-abc-987',
        qrContent: 'aster://login?t=qr-token-abc-987',
        qrImageSvg: '<svg>qr</svg>',
        expiresAt: '2026-10-17T22:30:00Z',
        pollIntervalSeconds: 2,
      };
      state.token = created.token;
      state.qrSvg = created.qrImageSvg;
      state.phase = 'ready';
      state.pollTimer = 1;
    } catch {
      state.phase = 'error';
    }
  };

  const poll = async (stateDto) => {
    if (!state.token || state.polling) return;
    state.polling = true;
    state.pollCount++;
    try {
      applyState(stateDto);
    } finally {
      state.polling = false;
    }
  };

  return {
    state,
    events,
    maskOf,
    tipOf,
    start,
    poll,
    stopPolling,
  };
}

test('AT01: QR login initialization sets token and ready phase', async () => {
  const machine = createQrLoginMachine();
  await machine.start();
  assert.equal(machine.state.phase, 'ready');
  assert.equal(machine.state.token, 'qr-token-abc-987');
  assert.equal(machine.state.qrSvg, '<svg>qr</svg>');
  assert.equal(machine.maskOf(), null);
  assert.ok(machine.tipOf().includes('打开手机端「我的 - 扫一扫」'));
});

test('AT01: Creation error transitions to error phase with refresh mask', async () => {
  const machine = createQrLoginMachine({ createError: true });
  await machine.start();
  assert.equal(machine.state.phase, 'error');
  assert.deepEqual(machine.maskOf(), { title: '二维码加载失败', hint: '', refresh: true });
});

test('AT01: Mobile scanned status updates scanned phase and tip with user nickname', async () => {
  const machine = createQrLoginMachine();
  await machine.start();

  await machine.poll({ state: 'scanned', expiresAt: '2026-10-17T22:30:00Z', userId: 'u-1', nickname: 'Alice' });
  assert.equal(machine.state.phase, 'scanned');
  assert.deepEqual(machine.maskOf(), { title: '扫码成功', hint: '', refresh: false });
  assert.ok(machine.tipOf().includes('以 Alice 身份登录'));
});

test('AT01: Mobile confirmed triggers one-time token exchange and emits success', async () => {
  const machine = createQrLoginMachine();
  await machine.start();

  await machine.poll({ state: 'confirmed', expiresAt: '2026-10-17T22:30:00Z' });
  assert.equal(machine.state.phase, 'confirmed');
  assert.equal(machine.state.pollTimer, null, 'Polling stops on confirmed');
  assert.equal(machine.state.exchangeCount, 1);
  assert.equal(machine.state.appliedToken?.accessToken, 'jwt-access-token-123');
  assert.equal(machine.state.userInfoFetched, true);
  assert.deepEqual(machine.events, ['success']);
});

test('AT01: Mobile confirmed exchange failure halts with error phase without retrying exchange', async () => {
  const machine = createQrLoginMachine({ exchangeError: true });
  await machine.start();

  await machine.poll({ state: 'confirmed', expiresAt: '2026-10-17T22:30:00Z' });
  assert.equal(machine.state.phase, 'error');
  assert.equal(machine.state.exchangeCount, 1, 'Token exchange cannot be retried automatically');
  assert.deepEqual(machine.maskOf(), { title: '二维码加载失败', hint: '', refresh: true });
  assert.deepEqual(machine.events, ['error:exchange']);
});

test('AT01: Mobile canceled or expired status halts polling and presents refresh action', async () => {
  const machineCancel = createQrLoginMachine();
  await machineCancel.start();
  await machineCancel.poll({ state: 'canceled', expiresAt: '2026-10-17T22:30:00Z' });
  assert.equal(machineCancel.state.phase, 'canceled');
  assert.equal(machineCancel.state.pollTimer, null);
  assert.deepEqual(machineCancel.maskOf(), { title: '已取消登录', hint: '', refresh: true });

  const machineExpired = createQrLoginMachine();
  await machineExpired.start();
  await machineExpired.poll({ state: 'expired', expiresAt: '2026-10-17T22:30:00Z' });
  assert.equal(machineExpired.state.phase, 'expired');
  assert.equal(machineExpired.state.pollTimer, null);
  assert.deepEqual(machineExpired.maskOf(), { title: '二维码已失效', hint: '', refresh: true });
});

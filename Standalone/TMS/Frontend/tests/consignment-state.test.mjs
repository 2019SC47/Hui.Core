import test from 'node:test'
import assert from 'node:assert/strict'
import { viewState } from '../src/api/view-state.ts'
import { classifyFailure, failureText } from '../src/api/failure.ts'

test('consignment page keeps one visible state', () => {
  assert.equal(viewState({ loading: true, forbidden: false, failed: false, total: 0 }), 'loading')
  assert.equal(viewState({ loading: false, forbidden: true, failed: true, total: 3 }), 'forbidden')
  assert.equal(viewState({ loading: false, forbidden: false, failed: true, total: 0 }), 'error')
  assert.equal(viewState({ loading: false, forbidden: false, failed: false, total: 0 }), 'empty')
  assert.equal(viewState({ loading: false, forbidden: false, failed: false, total: 2 }), 'ready')
})

test('api failure keeps the server message', () => {
  assert.equal(classifyFailure(401), 'forbidden')
  assert.equal(classifyFailure(403), 'forbidden')
  assert.equal(classifyFailure(500), 'error')
  assert.equal(failureText({ msg: '委托不存在。' }, '加载失败'), '委托不存在。')
  assert.equal(failureText(null, '加载失败'), '加载失败')
})

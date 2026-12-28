import test from 'node:test';
import assert from 'node:assert/strict';
import { canTransition, ORDER_STATUS } from '../src/orderStateMachine.js';

test('Order lifecycle: valid happy-path transitions', () => {
  assert.equal(canTransition(ORDER_STATUS.PLACED, ORDER_STATUS.STORE_ACCEPTED, 'store').ok, true);
  assert.equal(canTransition(ORDER_STATUS.STORE_ACCEPTED, ORDER_STATUS.PACKED, 'store').ok, true);
  assert.equal(canTransition(ORDER_STATUS.PACKED, ORDER_STATUS.OUT_FOR_DELIVERY, 'agent').ok, true);
  assert.equal(canTransition(ORDER_STATUS.OUT_FOR_DELIVERY, ORDER_STATUS.DELIVERED, 'agent').ok, true);
});

test('Order lifecycle: rejects skipping states', () => {
  const res1 = canTransition(ORDER_STATUS.PLACED, ORDER_STATUS.PACKED, 'store');
  assert.equal(res1.ok, false);

  const res2 = canTransition(ORDER_STATUS.PLACED, ORDER_STATUS.DELIVERED, 'agent');
  assert.equal(res2.ok, false);
});

test('Order lifecycle: enforces RBAC per transition', () => {
  // Customer cannot accept or pack an order
  assert.equal(canTransition(ORDER_STATUS.PLACED, ORDER_STATUS.STORE_ACCEPTED, 'customer').ok, false);
  // Store cannot mark order OUT_FOR_DELIVERY or DELIVERED
  assert.equal(canTransition(ORDER_STATUS.PACKED, ORDER_STATUS.OUT_FOR_DELIVERY, 'store').ok, false);
  assert.equal(canTransition(ORDER_STATUS.OUT_FOR_DELIVERY, ORDER_STATUS.DELIVERED, 'store').ok, false);
  // Agent cannot accept or pack store order
  assert.equal(canTransition(ORDER_STATUS.PLACED, ORDER_STATUS.STORE_ACCEPTED, 'agent').ok, false);
});

test('Order lifecycle: terminal states cannot transition', () => {
  assert.equal(canTransition(ORDER_STATUS.DELIVERED, ORDER_STATUS.CANCELLED, 'customer').ok, false);
  assert.equal(canTransition(ORDER_STATUS.CANCELLED, ORDER_STATUS.PLACED, 'store').ok, false);
});

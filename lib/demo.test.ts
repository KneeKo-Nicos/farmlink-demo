import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HUBS, QC_AT } from './seed.ts';
import {
  advanceDemoClock, advanceOrder, approveLinked, available, buyerOrders, cartQuote, closeCutoff, comparison, confirmHold,
  cutTally, decideClaim, demandByCrop, fileClaim, handover, inspectBatch, makeDemo, payout, photoPath,
  placeOrder, quantityForCart, recordHarvest, releaseHold, replaceHeld, sampleCart,
  type Demo, type Fulfillment, type Result,
} from './demo.ts';

const hub: Fulfillment = { mode: 'hub', hub: 'H01', slot: HUBS.H01.slots[0] };

function pass(result: Result): Demo {
  assert.equal(result.ok, true, result.message);
  return result.state;
}

test('an observed farmer lot instantly becomes a priceable marketplace offer', () => {
  const initial = makeDemo();
  const next = pass(recordHarvest(initial, { farmer: 'F02', crop: 'okra', harvestAt: initial.now - 60000, kg: 2.5, farmgate: 88, grade: 'B', ripeness: 'Firm and crisp' }));
  const lot = next.batches[0];
  assert.equal(lot.id, 'H001');
  assert.equal(lot.sellableG, 2500);
  assert.equal(lot.retail, 10000);
  const withCart = pass(quantityForCart(next, { kind: 'loose', batchId: lot.id, grams: 250 }, 1));
  assert.equal(cartQuote(withCart)[0].unitPrice, 2500);
});

test('loose stock and BOM allocations share the same bounded gram balance', () => {
  const loose = pass(quantityForCart(makeDemo('race'), { kind: 'loose', batchId: 'B02', grams: 250 }, 1));
  const hold = pass(placeOrder(loose, hub, 'cash'));
  assert.equal(hold.orders[0].status, 'Cart_Reserved');
  assert.equal(demandByCrop(hold).length, 0);
  assert.equal(available(hold.batches.find(lot => lot.id === 'B02')!, hold.orders), 250);
  const conflict = quantityForCart(hold, { kind: 'bundle', bundleId: 'pinakbet' }, 2);
  assert.equal(conflict.ok, false);
  assert.match(conflict.message, /Sitaw is short 50 g/);
  assert.equal(conflict.state.orders.length, 1);
  const released = pass(releaseHold(hold, 'FL-001'));
  assert.equal(released.orders[0].status, 'Expired');
  assert.equal(available(released.batches.find(lot => lot.id === 'B02')!, released.orders), 500);
});

test('cutoff expires a hold and freezes new checkout without adding phantom demand', () => {
  const basket = pass(sampleCart(makeDemo()));
  const held = pass(placeOrder(basket, hub, 'maya'));
  const closed = pass(closeCutoff(held));
  assert.equal(closed.now, QC_AT);
  assert.equal(closed.orders[0].status, 'Expired');
  assert.equal(demandByCrop(closed).length, 0);
  assert.equal(confirmHold(closed, 'FL-001').ok, false);
  assert.equal(sampleCart(closed).ok, false);
});

test('a fifteen-minute hold frees both its stock and slot while the cycle is still open', () => {
  const held = pass(placeOrder(pass(sampleCart(makeDemo())), hub, 'cash'));
  const expired = pass(advanceDemoClock(held, 15));
  assert.equal(expired.cutoff, false);
  assert.equal(expired.orders[0].status, 'Expired');
  assert.equal(expired.cart.length, 3);
  assert.equal(pass(placeOrder(expired, hub, 'cash')).orders[1].status, 'Cart_Reserved');
});

test('QC, ready, cash verification, one-time pickup and linked claim work end to end', () => {
  let state = pass(sampleCart(makeDemo()));
  state = pass(placeOrder(state, hub, 'cash'));
  state = pass(confirmHold(state, 'FL-001'));
  assert.equal(demandByCrop(state, 'F04')[0].grams, 500);
  state = pass(closeCutoff(state));
  assert.equal(advanceOrder(state, 'FL-001').ok, false);
  state = pass(approveLinked(state, 'FL-001'));
  assert.equal(state.quality.length, 3);
  assert.equal(state.orders[0].status, 'QC_Passed');
  state = pass(advanceOrder(state, 'FL-001'));
  const token = state.orders[0].token;
  assert.equal(handover(state, token, 'H02', true).ok, false);
  assert.equal(handover(state, token, 'H01', false).ok, false);
  state = pass(handover(state, token, 'H01', true));
  assert.equal(buyerOrders(state)[0].status, 'Completed');
  assert.match(handover(state, token, 'H01', true).message, /Duplicate scan/);
  state = pass(fileClaim(state, 'FL-001', 0, 'Sample bruising on the item.', photoPath('claim')));
  assert.equal(state.claims[0].evidence[0].batchId, 'B06');
  state = pass(decideClaim(state, 'CL-1', true, 'The sample claim was accepted.'));
  assert.equal(state.claims[0].refund, 6000);
  assert.equal(decideClaim(state, 'CL-1', true, 'Duplicate refund attempt.').ok, false);
});

test('QC holds prevent packing and can reallocate equivalent grower stock', () => {
  let state = pass(quantityForCart(makeDemo(), { kind: 'loose', batchId: 'B10', grams: 500 }, 1));
  state = pass(placeOrder(state, hub, 'gcash'));
  state = pass(confirmHold(state, 'FL-001'));
  state = pass(closeCutoff(state));
  const held = pass(inspectBatch(state, 'B10', { receivedG: 18000, acceptedG: 0, grade: 'A', tempC: 10, note: 'Simulated temperature excursion' }, 'held'));
  assert.equal(approveLinked(held, 'FL-001').ok, false);
  const replaced = pass(replaceHeld(held, 'FL-001'));
  assert.equal(replaced.orders[0].allocations[0].batchId, 'B10-X');
  assert.equal(pass(approveLinked(replaced, 'FL-001')).orders[0].status, 'QC_Passed');
});

test('the packing fixture matches the five-unit squash mass balance', () => {
  const state = makeDemo('packing');
  assert.equal(state.orders.length, 33);
  assert.deepEqual(cutTally(state)[0], { crop: 'kalabasa', bundled: 6900, solo: 600, required: 7500, count: 5, gross: 9000, trim: 1500, extra: 0 });
  assert.equal(demandByCrop(state).find(entry => entry.crop === 'sitaw')?.grams, 4500);
});

test('the matched basket totals and 12% commission use integer centavos', () => {
  const state = pass(sampleCart(makeDemo()));
  const pickup = comparison(cartQuote(state), false, 1.5);
  assert.deepEqual(pickup.map(row => row.total), [18400, 24900, 13900]);
  assert.deepEqual(pickup.map(row => row.adjusted), [20800, 26250, 20200]);
  assert.equal(comparison(cartQuote(state), true)[0].total, 20900);
  assert.equal(payout(18, 85, 68, 180, 90).commission, 18360);
  assert.equal(payout(18, 85, 68, 180, 90).farmer, 116640);
});

test('home delivery checks the service radius and uses a separate handover route', () => {
  let state = pass(sampleCart(makeDemo()));
  const outside: Fulfillment = { mode: 'home', area: 'Outside pilot area', slot: '09:00–10:30' };
  assert.equal(placeOrder(state, outside, 'cash').ok, false);
  state = pass(placeOrder(state, { ...outside, area: 'New Era' }, 'maya'));
  state = pass(confirmHold(state, 'FL-001'));
  state = pass(closeCutoff(state));
  state = pass(approveLinked(state, 'FL-001'));
  state = pass(advanceOrder(state, 'FL-001'));
  assert.equal(state.orders[0].status, 'Out_For_Delivery');
  assert.equal(pass(handover(state, state.orders[0].token, 'HOME', false)).orders[0].status, 'Completed');
});

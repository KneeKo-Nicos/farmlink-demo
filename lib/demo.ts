import {
  AREAS, BUNDLES, CROPS, CUTOFF, FARMERS, HANDOVER_AT, HOME_FEE, HOME_SLOTS,
  HUB_FEE, HUBS, KG, OPEN_AT, PHOTOS, PORTIONS, QC_AT, SEED_BATCHES,
} from './seed.ts';
import type { Area, Batch, BundleId, CropId, FarmerId, Grade, HubId, Ripeness } from './seed.ts';

export type Role = 'buyer' | 'farmer' | 'ops';
export type Scenario = 'market' | 'packing' | 'race';
export type Offer =
  | { kind: 'loose'; batchId: string; grams: number }
  | { kind: 'bundle'; bundleId: BundleId }
  | { kind: 'solo-cut' };
export type CartLine = { offer: Offer; qty: number };
export type Payment = 'cash' | 'gcash' | 'maya';
export type Fulfillment =
  | { mode: 'hub'; hub: HubId; slot: string }
  | { mode: 'home'; area: Area; slot: string };
export type OrderStatus = 'Cart_Reserved' | 'Expired' | 'Confirmed' | 'Locked' | 'QC_Passed' | 'Ready_For_Pickup' | 'Out_For_Delivery' | 'Completed' | 'Cancelled' | 'No_Show';
export type Allocation = { batchId: string; crop: CropId; grams: number; line: number };
export type OrderLine = { offer: Offer; qty: number; name: string; unitPrice: number; gramsEach: number; parts: { crop: CropId; grams: number; grade: Grade }[] };
export type Order = {
  id: string;
  lines: OrderLine[];
  allocations: Allocation[];
  fulfillment: Fulfillment;
  payment: Payment;
  token: string;
  status: OrderStatus;
  history: { status: OrderStatus; at: number }[];
  paymentState: 'due' | 'simulated-paid' | 'simulated-refunded';
  fee: number;
  subtotal: number;
  fixture: boolean;
  holdExpiresAt?: number;
  completedAt?: number;
};
export type QualityLog = {
  id: string; batchId: string; at: number; receivedG: number; acceptedG: number; rejectedG: number;
  tempC: number; grade: Grade; disposition: 'approved' | 'held'; note: string; photo: string;
};
export type Claim = { id: string; orderId: string; line: number; note: string; photo: string; evidence: QualityLog[]; at: number; state: 'Open' | 'Refund simulated' | 'Declined'; refund: number; decision?: string };
export type Demo = {
  schema: 1; scenario: Scenario; now: number; cutoff: boolean; batches: Batch[]; cart: CartLine[];
  orders: Order[]; quality: QualityLog[]; claims: Claim[]; follows: FarmerId[];
  favorites: Partial<Record<FarmerId, CartLine[]>>;
  farmerDraft?: BatchForm;
};
export type Result = { state: Demo; ok: boolean; message: string };
export type BatchForm = { farmer: FarmerId; crop: CropId; harvestAt: number; kg: number; farmgate: number; grade: Grade; ripeness: Ripeness };
export type Inspection = { receivedG: number; acceptedG: number; tempC: number; grade: Grade; note: string };

export const ORDER_LABELS: Record<OrderStatus, string> = {
  Cart_Reserved: 'Basket reserved', Expired: 'Reservation expired',
  Confirmed: 'Order confirmed', Locked: 'Cutoff locked', QC_Passed: 'QC passed',
  Ready_For_Pickup: 'Ready for pickup', Out_For_Delivery: 'Out for delivery', Completed: 'Completed',
  Cancelled: 'Cancelled', No_Show: 'No-show',
};

const php = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP', minimumFractionDigits: 0, maximumFractionDigits: 2 });
const kgNumber = new Intl.NumberFormat('en-PH', { maximumFractionDigits: 3 });
const manila = new Intl.DateTimeFormat('en-PH', { timeZone: 'Asia/Manila', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
export const money = (centavos: number) => php.format(centavos / 100);
export const kg = (grams: number) => `${kgNumber.format(grams / KG)} kg`;
export const portion = (grams: number) => grams >= KG ? kg(grams) : `${grams} g`;
export const time = (epoch: number) => manila.format(epoch);
export const toManila = (epoch: number) => new Date(epoch + 8 * 3600000).toISOString().slice(0, 16);
export const fromManila = (value: string) => Date.parse(`${value}:00+08:00`);
export const paymentName = (payment: Payment, mode: Fulfillment['mode']) => payment === 'cash' ? (mode === 'hub' ? 'Cash on pickup' : 'Cash on delivery') : (payment === 'gcash' ? 'GCash QR' : 'Maya QR');
export const feeFor = (fulfillment: Fulfillment) => fulfillment.mode === 'hub' ? HUB_FEE : HOME_FEE;
export const destinationName = (f: Fulfillment) => f.mode === 'hub' ? HUBS[f.hub].name : `Home delivery · ${f.area}`;
export const buyerOrders = (state: Demo) => state.orders.filter(order => !order.fixture).slice().reverse();
export const photoPath = (image: string) => `${PHOTOS}${image}.webp`;
export const hasStock = (order: Order) => order.status !== 'Cancelled' && order.status !== 'Expired';

export function offerKey(offer: Offer): string {
  if (offer.kind === 'loose') return `${offer.batchId}:${offer.grams}`;
  return offer.kind === 'bundle' ? offer.bundleId : 'solo-cut';
}

export function available(batch: Batch, orders: readonly Order[]): number {
  if (batch.qc === 'held') return 0;
  const reserved = orders.reduce((total, order) => total + (hasStock(order) ? order.allocations.reduce((sum, a) => sum + (a.batchId === batch.id ? a.grams : 0), 0) : 0), 0);
  return Math.max(0, batch.sellableG - reserved);
}

export function cropAvailable(state: Demo, crop: CropId, minimumGrade: Grade = 'A'): number {
  return state.batches.reduce((total, lot) => total + (lot.crop === crop && (minimumGrade === 'B' || lot.grade === 'A') ? available(lot, state.orders) : 0), 0);
}

export function estimatedLife(batch: Batch, now: number): string {
  const hours = CROPS[batch.crop].shelfHours;
  if (batch.harvestAt > now) return `~${Math.ceil(hours / 24)} days after harvest`;
  const remaining = Math.max(0, hours - (now - batch.harvestAt) / 3600000);
  if (remaining <= 0) return 'Quality estimate elapsed';
  return remaining < 24 ? `~${Math.floor(remaining)} h remaining` : `~${Math.floor(remaining / 24)} days remaining`;
}

export function quoteLine(state: Demo, item: CartLine): OrderLine | undefined {
  const { offer, qty } = item;
  if (offer.kind === 'bundle') {
    const bundle = BUNDLES[offer.bundleId];
    return { offer, qty, name: `${bundle.name} Kit`, unitPrice: bundle.price, gramsEach: bundle.ingredients.reduce((g, part) => g + part.grams, 0), parts: bundle.ingredients.map(({ crop, grams }) => ({ crop, grams, grade: 'A' as const })) };
  }
  if (offer.kind === 'solo-cut') return { offer, qty, name: 'Solo-cut kalabasa', unitPrice: 1800, gramsEach: 200, parts: [{ crop: 'kalabasa', grams: 200, grade: 'A' }] };
  const lot = state.batches.find(batch => batch.id === offer.batchId);
  if (!lot || !PORTIONS.some(value => value === offer.grams)) return undefined;
  return { offer, qty, name: CROPS[lot.crop].name, unitPrice: Math.round(lot.retail * offer.grams / KG), gramsEach: offer.grams, parts: [{ crop: lot.crop, grams: offer.grams, grade: lot.grade }] };
}

export const cartQuote = (state: Demo) => state.cart.flatMap(item => quoteLine(state, item) ?? []);
export const subtotal = (lines: readonly OrderLine[]) => lines.reduce((sum, line) => sum + line.unitPrice * line.qty, 0);

function allocationPlan(state: Demo, lines: readonly OrderLine[]): { allocations: Allocation[]; shortage?: string } {
  const balance = new Map(state.batches.map(lot => [lot.id, available(lot, state.orders)]));
  const lots = state.batches.slice().sort((a, b) => a.harvestAt - b.harvestAt || a.id.localeCompare(b.id));
  const allocations: Allocation[] = [];
  // Allocate named loose lots before fungible recipe ingredients to avoid a false shortage.
  const ordered = lines.map((line, index) => ({ line, index })).sort((a, b) => Number(b.line.offer.kind === 'loose') - Number(a.line.offer.kind === 'loose'));
  for (const { line, index } of ordered) {
    for (const part of line.parts) {
      let needed = part.grams * line.qty;
      for (const lot of lots) {
        const matches = line.offer.kind === 'loose' ? lot.id === line.offer.batchId : lot.crop === part.crop && lot.grade === 'A';
        if (!matches) continue;
        const fromLot = Math.min(needed, balance.get(lot.id) ?? 0);
        if (fromLot <= 0) continue;
        allocations.push({ batchId: lot.id, crop: part.crop, grams: fromLot, line: index });
        balance.set(lot.id, (balance.get(lot.id) ?? 0) - fromLot);
        needed -= fromLot;
        if (needed === 0) break;
      }
      if (needed > 0) return { allocations: [], shortage: `${CROPS[part.crop].name} is short ${portion(needed)} for this cart.` };
    }
  }
  return { allocations };
}

export function quantityForCart(state: Demo, offer: Offer, desired: number, replace = false): Result {
  if (state.cutoff || state.now >= CUTOFF) return fail(state, 'Ordering is closed for this Saturday cycle.');
  const key = offerKey(offer);
  const existing = state.cart.find(line => offerKey(line.offer) === key);
  const qty = replace ? desired : (existing?.qty ?? 0) + desired;
  const next = state.cart.filter(line => offerKey(line.offer) !== key);
  if (qty <= 0) return success({ ...state, cart: next }, 'Removed from your basket.');
  if (!Number.isSafeInteger(qty) || qty > 50 || !quoteLine(state, { offer, qty })) return fail(state, 'Choose a valid item and quantity.');
  const cart = [...next, { offer, qty }];
  if (existing && qty < existing.qty) return success({ ...state, cart }, 'Basket quantity reduced.');
  const plan = allocationPlan(state, cartQuote({ ...state, cart }));
  return plan.shortage ? fail(state, plan.shortage) : success({ ...state, cart }, 'Basket updated. Stock is reserved at checkout.');
}

export function slotUsage(state: Demo, choice: Fulfillment) {
  return state.orders.filter(order => {
    const f = order.fulfillment;
    if (!hasStock(order) || f.mode !== choice.mode || f.slot !== choice.slot) return false;
    return f.mode === 'hub' && choice.mode === 'hub' ? f.hub === choice.hub : true;
  }).length;
}

function fulfillmentProblem(state: Demo, f: Fulfillment): string | undefined {
  if (f.mode === 'hub') {
    if (!HUBS[f.hub].slots.some(slot => slot === f.slot)) return 'Select a pickup slot for this hub.';
    if (slotUsage(state, f) >= HUBS[f.hub].capacity) return 'This pickup slot is full.';
  } else {
    if (AREAS[f.area] > 5) return 'That address is outside the 5 km home delivery zone.';
    if (!HOME_SLOTS.some(slot => slot === f.slot)) return 'Select a delivery window.';
    if (slotUsage(state, f) >= 12) return 'This home delivery window is full.';
  }
}

export function placeOrder(state: Demo, f: Fulfillment, payment: Payment, fixture = false, reserve = !fixture): Result {
  if (state.cutoff || state.now >= CUTOFF) return fail(state, 'Ordering closed at the Thursday 18:00 cutoff.');
  if (!state.cart.length) return fail(state, 'Add produce to your basket first.');
  const problem = fulfillmentProblem(state, f);
  if (problem) return fail(state, problem);
  const lines = cartQuote(state);
  if (lines.length !== state.cart.length) return fail(state, 'A selected batch is unavailable. Update the basket.');
  const plan = allocationPlan(state, lines);
  if (plan.shortage) return fail(state, plan.shortage);
  const id = `FL-${String(state.orders.length + 1).padStart(3, '0')}`;
  if (reserve && state.orders.some(order => order.status === 'Cart_Reserved')) return fail(state, 'Confirm or release the existing checkout hold first.');
  const status = reserve ? 'Cart_Reserved' : 'Confirmed';
  const order: Order = {
    id, lines, allocations: plan.allocations, fulfillment: f, payment, token: `FARMLINK:SAT05:${id}:QC`,
    status, history: [{ status, at: state.now }], holdExpiresAt: reserve ? Math.min(CUTOFF, state.now + 15 * 60000) : undefined,
    paymentState: reserve || payment === 'cash' ? 'due' : 'simulated-paid', fee: feeFor(f), subtotal: subtotal(lines), fixture,
  };
  const next = { ...state, cart: [], orders: [...state.orders, order] };
  return success(next, reserve ? `Basket and slot held until ${time(order.holdExpiresAt!)}.` : `${id} confirmed.`);
}

export function confirmHold(state: Demo, orderId: string): Result {
  const order = state.orders.find(entry => entry.id === orderId && entry.status === 'Cart_Reserved');
  if (!order || state.cutoff || state.now >= (order.holdExpiresAt ?? 0)) return fail(state, 'This checkout hold has expired.');
  const orders = state.orders.map(entry => entry.id === order.id ? { ...withStatus(entry, 'Confirmed', state.now), paymentState: order.payment === 'cash' ? 'due' as const : 'simulated-paid' as const } : entry);
  const favorites = { ...state.favorites };
  for (const line of order.lines) {
    if (line.offer.kind !== 'loose') continue;
    const offer = line.offer;
    const farmer = state.batches.find(batch => batch.id === offer.batchId)?.farmer;
    if (farmer) favorites[farmer] = [...(favorites[farmer]?.filter(entry => offerKey(entry.offer) !== offerKey(offer)) ?? []), { offer, qty: line.qty }].slice(-5);
  }
  return success({ ...state, orders, favorites }, `${orderId} confirmed. Your QR pass is ready.`);
}

export function releaseHold(state: Demo, orderId: string): Result {
  const order = state.orders.find(entry => entry.id === orderId && entry.status === 'Cart_Reserved');
  if (!order) return fail(state, 'This hold is no longer open.');
  const orders = state.orders.map(entry => entry.id === orderId ? withStatus(entry, 'Expired', state.now) : entry);
  const cart = state.cart.length ? state.cart : order.lines.map(line => ({ offer: line.offer, qty: line.qty }));
  return success({ ...state, orders, cart }, 'Hold released and reserved stock returned.');
}

export function advanceDemoClock(state: Demo, minutes: number): Result {
  if (!Number.isFinite(minutes) || minutes <= 0) return fail(state, 'Choose a positive time step.');
  const now = state.now + Math.round(minutes * 60000);
  if (!state.cutoff && now >= CUTOFF) return closeCutoff(state);
  const expired = state.orders.filter(order => order.status === 'Cart_Reserved' && now >= (order.holdExpiresAt ?? 0));
  const orders = state.orders.map(order => expired.includes(order) ? withStatus(order, 'Expired', order.holdExpiresAt ?? now) : order);
  const returned = expired[0]?.lines.map(line => ({ offer: line.offer, qty: line.qty }));
  return success({ ...state, now, orders, cart: state.cart.length > 0 ? state.cart : returned ?? [] }, expired.length ? 'Checkout hold expired. Stock and slot were released.' : 'Demo clock advanced.');
}

function withStatus(order: Order, status: OrderStatus, now: number): Order {
  return { ...order, status, history: [...order.history, { status, at: now }] };
}

export function closeCutoff(state: Demo): Result {
  if (state.cutoff) return fail(state, 'The Saturday pull-sheet is already locked.');
  const orders = state.orders.map(order => {
    if (order.status === 'Confirmed') return withStatus(order, 'Locked', CUTOFF);
    if (order.status === 'Cart_Reserved') return withStatus(order, 'Expired', order.holdExpiresAt ?? CUTOFF);
    return order;
  });
  return success({ ...state, cutoff: true, now: QC_AT, orders }, 'Cutoff locked. The demo clock moved to Saturday intake.');
}

export function recordHarvest(state: Demo, input: BatchForm): Result {
  const grams = Math.round(input.kg * KG);
  if (!Number.isSafeInteger(grams) || grams < 100 || grams > 200000 || !Number.isFinite(input.farmgate) || input.farmgate < 1 || input.farmgate > 5000 || !Number.isFinite(input.harvestAt) || input.harvestAt > state.now) {
    return fail(state, 'Enter an observed harvest time and a valid weight (0.1–200 kg) and price (₱1–₱5,000/kg).');
  }
  const id = `H${String(state.batches.length - SEED_BATCHES.length + 1).padStart(3, '0')}`;
  const farmgate = Math.round(input.farmgate * 100);
  const lot: Batch = { id, farmer: input.farmer, crop: input.crop, harvestAt: input.harvestAt, grossG: grams, sellableG: grams, grade: input.grade, ripeness: input.ripeness, farmgate, retail: Math.round(farmgate / 0.88), qc: 'pending' };
  return success({ ...state, farmerDraft: undefined, batches: [lot, ...state.batches] }, `${id} listed in the marketplace. Intake QC is pending.`);
}

export function toggleFollow(state: Demo, farmer: FarmerId): Result {
  const follows = state.follows.includes(farmer) ? state.follows.filter(id => id !== farmer) : [...state.follows, farmer];
  return success({ ...state, follows }, follows.includes(farmer) ? `${FARMERS[farmer].municipality} saved to Digital Suki.` : 'Grower removed from Digital Suki.');
}

export function reorder(state: Demo, farmer: FarmerId): Result {
  const saved = state.favorites[farmer];
  if (!saved?.length) return fail(state, 'This grower has no saved basket yet.');
  let after = state;
  for (const item of saved) {
    if (item.offer.kind !== 'loose') continue;
    const priorOffer = item.offer;
    const previous = state.batches.find(lot => lot.id === priorOffer.batchId);
    if (!previous) return fail(state, 'A saved item is no longer in this catalog.');
    const freshLot = state.batches.find(lot => lot.farmer === farmer && lot.crop === previous.crop && lot.grade === previous.grade && available(lot, after.orders) >= priorOffer.grams * item.qty);
    if (!freshLot) return fail(state, 'A previously ordered item or grade is unavailable from this grower.');
    const next = quantityForCart(after, { kind: 'loose', batchId: freshLot.id, grams: priorOffer.grams }, item.qty);
    if (!next.ok) return fail(state, next.message);
    after = next.state;
  }
  return success(after, 'Suki basket added at current prices. Review it before checkout.');
}

export function demandByCrop(state: Demo, farmer?: FarmerId) {
  const totals = new Map<CropId, { grams: number; bundles: number; loose: number; lots: Set<string> }>();
  for (const order of state.orders) {
    if (!hasStock(order) || order.status === 'No_Show' || order.status === 'Cart_Reserved') continue;
    for (const item of order.allocations) {
      if (farmer && state.batches.find(lot => lot.id === item.batchId)?.farmer !== farmer) continue;
      const total = totals.get(item.crop) ?? { grams: 0, bundles: 0, loose: 0, lots: new Set<string>() };
      total.grams += item.grams;
      if (order.lines[item.line].offer.kind === 'bundle') total.bundles += item.grams;
      else total.loose += item.grams;
      total.lots.add(item.batchId);
      totals.set(item.crop, total);
    }
  }
  return [...totals].map(([crop, values]) => ({ crop, ...values })).sort((a, b) => b.grams - a.grams);
}

export function cutTally(state: Demo) {
  const profiles = [{ crop: 'kalabasa', piece: 1800, net: 1500 }, { crop: 'labanos', piece: 220, net: 180 }] as const;
  return profiles.map(({ crop, piece, net }) => {
    let bundled = 0;
    let solo = 0;
    for (const order of state.orders) {
      if (!hasStock(order) || order.status === 'No_Show' || order.status === 'Cart_Reserved') continue;
      for (const line of order.lines) {
        const offer = line.offer;
        if (offer.kind === 'bundle') bundled += BUNDLES[offer.bundleId].ingredients.filter(part => part.crop === crop && 'cut' in part && part.cut).reduce((sum, part) => sum + part.grams * line.qty, 0);
        if (offer.kind === 'solo-cut' && crop === 'kalabasa') solo += 200 * line.qty;
      }
    }
    const count = Math.ceil((bundled + solo) / net);
    return { crop, bundled, solo, required: bundled + solo, count, gross: count * piece, trim: count * (piece - net), extra: count * net - bundled - solo };
  });
}

export function payout(acceptedKg: number, farmgatePesos: number, viajeroPesos: number, farmCostsPesos: number, viajeroCostsPesos: number) {
  const gross = Math.round(acceptedKg * farmgatePesos * 100);
  const commission = Math.round(gross * 0.12);
  const farmer = gross - commission - Math.round(farmCostsPesos * 100);
  const viajero = Math.round((acceptedKg * viajeroPesos - viajeroCostsPesos) * 100);
  return { gross, commission, farmer, viajero, difference: farmer - viajero, uplift: viajero > 0 ? ((farmer - viajero) / viajero) * 100 : null };
}

const latestQc = (state: Demo, batchId: string) => state.quality.find(log => log.batchId === batchId);
export const qcRecord = latestQc;
export const crateToken = (batchId: string) => `FARMLINK:CRATE:${batchId}`;
export const cratePhoto = (crop: CropId) => photoPath(CROPS[crop].img || 'greens');

export function inspectBatch(state: Demo, batchId: string, values: Inspection, disposition: QualityLog['disposition']): Result {
  const lot = state.batches.find(batch => batch.id === batchId);
  if (!lot) return fail(state, 'Crate code not found.');
  if (!state.cutoff) return fail(state, 'Advance the demo to Saturday intake first.');
  if (state.orders.some(order => ['QC_Passed', 'Ready_For_Pickup', 'Out_For_Delivery', 'Completed'].includes(order.status) && order.allocations.some(a => a.batchId === batchId))) return fail(state, 'This lot is already packed or handed over. Its QC record is locked.');
  const { receivedG, acceptedG, tempC, grade } = values;
  if (!Number.isSafeInteger(receivedG) || receivedG <= 0 || !Number.isSafeInteger(acceptedG) || acceptedG < 0 || acceptedG > receivedG || !Number.isFinite(tempC) || tempC < -5 || tempC > 45) return fail(state, 'Enter valid net-received and accepted gram weights and a valid temperature.');
  if (disposition === 'approved' && (acceptedG === 0 || (CROPS[lot.crop].lane === 'Chilled' && (tempC < 0 || tempC > 5)))) return fail(state, 'Use Hold for zero accepted stock or a chilled-lane reading outside 0–5 °C.');
  const allocations = state.orders.filter(hasStock).flatMap(order => order.allocations.filter(a => a.batchId === batchId).map(a => ({ a, line: order.lines[a.line] })));
  if (disposition === 'approved' && (allocations.reduce((sum, item) => sum + item.a.grams, 0) > acceptedG || (grade !== lot.grade && allocations.length > 0))) return fail(state, 'Use Hold for a short lot or grade change affecting a confirmed order.');
  const log: QualityLog = { id: `QC-${state.quality.length + 1}`, batchId, at: state.now, receivedG, acceptedG: disposition === 'held' ? 0 : acceptedG, rejectedG: disposition === 'held' ? receivedG : receivedG - acceptedG, tempC, grade, disposition, note: values.note.trim().slice(0, 300) || (disposition === 'held' ? 'Held for operator review.' : 'Demo checklist and crate label verified.'), photo: cratePhoto(lot.crop) };
  const batches = state.batches.map(item => item.id === batchId ? { ...item, grossG: receivedG, sellableG: log.acceptedG, grade, qc: disposition } : item);
  return success({ ...state, batches, quality: [log, ...state.quality] }, `${batchId} ${disposition === 'held' ? 'held and hidden from sellable stock' : 'approved and tagged'}.`);
}

export function approveLinked(state: Demo, orderId: string): Result {
  const order = state.orders.find(entry => entry.id === orderId);
  if (!order || order.status !== 'Locked') return fail(state, 'Select a locked order first.');
  let next = state;
  for (const batchId of new Set(order.allocations.map(a => a.batchId))) {
    const lot = next.batches.find(item => item.id === batchId);
    if (!lot || lot.qc === 'held') return fail(state, `${batchId} is on hold. Resolve or cancel the order first.`);
    if (lot.qc === 'approved') continue;
    const qc = inspectBatch(next, batchId, { receivedG: lot.grossG, acceptedG: lot.sellableG, grade: lot.grade, tempC: CROPS[lot.crop].lane === 'Chilled' ? 4 : 13, note: 'Seeded sample intake. Weight, crate label and photo reviewed.' }, 'approved');
    if (!qc.ok) return fail(state, qc.message);
    next = qc.state;
  }
  return advanceOrder(next, orderId);
}

export function replaceHeld(state: Demo, orderId: string): Result {
  const order = state.orders.find(entry => entry.id === orderId);
  if (!order || order.status !== 'Locked') return fail(state, 'Only a locked order with a held lot can be reallocated.');
  const held = order.allocations.filter(a => state.batches.find(lot => lot.id === a.batchId)?.qc === 'held');
  if (!held.length) return fail(state, 'No held lot is linked to this order.');
  const allocations = order.allocations.filter(a => !held.includes(a));
  const remaining = new Map(state.batches.map(lot => [lot.id, available(lot, state.orders)]));
  for (const item of held) {
    const old = state.batches.find(lot => lot.id === item.batchId);
    if (!old) return fail(state, 'The original batch record is missing.');
    const replacement = state.batches.find(lot => lot.crop === item.crop && lot.grade === old.grade && lot.farmer === old.farmer && (remaining.get(lot.id) ?? 0) >= item.grams);
    if (!replacement) return fail(state, 'No equivalent same-grower lot. Resolve with the buyer or cancel before packing.');
    allocations.push({ ...item, batchId: replacement.id });
    remaining.set(replacement.id, (remaining.get(replacement.id) ?? 0) - item.grams);
  }
  const orders = state.orders.map(entry => entry.id === orderId ? { ...entry, allocations } : entry);
  return success({ ...state, orders }, 'Held quantities were reallocated to equivalent lots. Approve the replacement before packing.');
}

export function advanceOrder(state: Demo, orderId: string): Result {
  const order = state.orders.find(entry => entry.id === orderId);
  if (!order) return fail(state, 'Order not found.');
  let status: OrderStatus;
  if (order.status === 'Locked') {
    if (order.allocations.some(a => state.batches.find(lot => lot.id === a.batchId)?.qc !== 'approved')) return fail(state, 'Approve every allocated batch before marking QC passed.');
    status = 'QC_Passed';
  } else if (order.status === 'QC_Passed') status = order.fulfillment.mode === 'hub' ? 'Ready_For_Pickup' : 'Out_For_Delivery';
  else return fail(state, 'This order has no pending packing step.');
  const orders = state.orders.map(entry => entry.id === orderId ? withStatus(entry, status, state.now) : entry);
  return success({ ...state, orders }, `${orderId} · ${ORDER_LABELS[status]}.`);
}

export function handover(state: Demo, rawCode: string, hub: HubId | 'HOME', cashReceived: boolean): Result {
  const code = rawCode.trim().toUpperCase();
  const order = state.orders.find(entry => entry.token === code);
  if (!order) return fail(state, 'Pickup token not found. Paste the full code from the Buyer pass.');
  if (order.status === 'Completed') return fail(state, 'Duplicate scan blocked. This pass has already been used.');
  if (order.status !== 'Ready_For_Pickup' && order.status !== 'Out_For_Delivery') return fail(state, 'The order has not been released for handover.');
  const expectedHub = order.fulfillment.mode === 'hub' ? order.fulfillment.hub : 'HOME';
  if (hub !== expectedHub) return fail(state, 'This pass belongs to another hub or route.');
  if (order.paymentState === 'due' && !cashReceived) return fail(state, 'Confirm that the simulated cash was received first.');
  const hour = Number(order.fulfillment.slot.slice(0, 2));
  const minute = Number(order.fulfillment.slot.slice(3, 5));
  const windowStart = Date.parse('2026-12-05T00:00:00+08:00') + (hour * 60 + minute) * 60000;
  const now = Math.max(state.now, HANDOVER_AT, windowStart);
  const orders = state.orders.map(entry => entry.id === order.id ? { ...withStatus(entry, 'Completed', now), completedAt: now, paymentState: 'simulated-paid' as const } : entry);
  return success({ ...state, now, orders }, `${order.id} handed over. The QR pass has been consumed.`);
}

export function closeException(state: Demo, orderId: string, disposition: 'Cancelled' | 'No_Show'): Result {
  const order = state.orders.find(entry => entry.id === orderId);
  if (!order) return fail(state, 'Order not found.');
  const allowed = disposition === 'Cancelled' ? ['Confirmed', 'Locked'] : ['Ready_For_Pickup', 'Out_For_Delivery'];
  if (!allowed.includes(order.status)) return fail(state, 'That disposition does not apply at this stage.');
  const orders = state.orders.map(entry => entry.id === orderId ? { ...withStatus(entry, disposition, state.now), paymentState: entry.paymentState === 'simulated-paid' ? 'simulated-refunded' as const : entry.paymentState } : entry);
  return success({ ...state, orders }, disposition === 'Cancelled' ? 'Order cancelled and its stock released.' : 'No-show logged. Packed grams remain out of sellable stock.');
}

export function fileClaim(state: Demo, orderId: string, line: number, note: string, photo: string): Result {
  const order = state.orders.find(entry => entry.id === orderId);
  if (!order || order.status !== 'Completed' || order.completedAt === undefined || state.now - order.completedAt > 12 * 3600000 || !order.lines[line]) return fail(state, 'Use a completed order within 12 hours of handover and choose an order item.');
  if (state.claims.some(claim => claim.orderId === orderId && claim.line === line)) return fail(state, 'An issue already exists for that order item.');
  const usingSample = photo === photoPath('claim');
  const validPhoto = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(photo) && photo.length < 180000;
  if (note.trim().length < 6 || (!usingSample && !validPhoto)) return fail(state, 'Provide a short description and a sample photo or a small local photo.');
  const evidence = [...new Set(order.allocations.filter(a => a.line === line).map(a => a.batchId))].flatMap(id => latestQc(state, id) ?? []);
  if (!evidence.length) return fail(state, 'No pre-dispatch QC record was found for this item.');
  const claim: Claim = { id: `CL-${state.claims.length + 1}`, orderId, line, note: note.trim().slice(0, 350), photo, evidence, at: state.now, state: 'Open', refund: 0 };
  return success({ ...state, claims: [claim, ...state.claims] }, 'Claim received and linked to the pre-dispatch QC records.');
}

export function decideClaim(state: Demo, claimId: string, approve: boolean, decision: string): Result {
  const claim = state.claims.find(entry => entry.id === claimId);
  const order = state.orders.find(entry => entry.id === claim?.orderId);
  if (!claim || claim.state !== 'Open' || !order) return fail(state, 'This claim has already been reviewed.');
  if (decision.trim().length < 6) return fail(state, 'Record a review reason before deciding.');
  const line = order.lines[claim.line];
  const refund = approve ? line.unitPrice * line.qty : 0;
  const claims = state.claims.map(entry => entry.id === claimId ? { ...entry, state: approve ? 'Refund simulated' as const : 'Declined' as const, refund, decision: decision.trim().slice(0, 350) } : entry);
  return success({ ...state, claims }, approve ? `${money(refund)} item refund simulated.` : 'Claim declined with a recorded reason.');
}

export function comparison(lines: readonly OrderLine[], home: boolean, valuePerMinute = 0) {
  const demand = new Map<string, { crop: CropId; grade: Grade; grams: number }>();
  for (const line of lines) for (const part of line.parts) {
    const key = `${part.crop}:${part.grade}`;
    demand.set(key, { crop: part.crop, grade: part.grade, grams: (demand.get(key)?.grams ?? 0) + part.grams * line.qty });
  }
  let supermarket = 0;
  let wetMarket = 0;
  let superExtra = 0;
  let palengkeExtra = 0;
  for (const { crop, grade, grams: needed } of demand.values()) {
    const info = CROPS[crop];
    const gradeFactor = grade === 'B' ? 0.9 : 1;
    const superG = Math.ceil(needed / info.superPack) * info.superPack;
    const marketG = Math.ceil(needed / info.marketPack) * info.marketPack;
    supermarket += Math.round(superG * info.superPrice * gradeFactor / KG);
    wetMarket += Math.round(marketG * info.marketPrice * gradeFactor / KG);
    superExtra += superG - needed;
    palengkeExtra += marketG - needed;
  }
  const data = [
    { id: 'farm', name: 'FarmLink', service: home ? 'Scheduled home delivery' : 'QC hub pickup', produce: subtotal(lines), fulfillment: home ? HOME_FEE : HUB_FEE, travel: home ? 0 : 2000, fees: 0, minutes: home ? 7 : 16, extra: 0 },
    { id: 'super', name: 'Supermarket', service: 'Delivery app', produce: supermarket, fulfillment: 7900, travel: 0, fees: 1000, minutes: 9, extra: superExtra },
    { id: 'wet', name: 'Palengke', service: 'Wet market visit', produce: wetMarket, fulfillment: 0, travel: 2400, fees: 0, minutes: 42, extra: palengkeExtra },
  ];
  return data.map(channel => {
    const total = channel.produce + channel.fulfillment + channel.travel + channel.fees;
    return { ...channel, total, adjusted: total + Math.round(channel.minutes * valuePerMinute * 100) };
  });
}

export function makeDemo(scenario: Scenario = 'market'): Demo {
  const state: Demo = {
    schema: 1, scenario, now: OPEN_AT, cutoff: false, batches: SEED_BATCHES.map(lot => ({ ...lot })),
    cart: [], orders: [], quality: [], claims: [], follows: ['F01'], favorites: { F01: [{ offer: { kind: 'loose', batchId: 'B02', grams: 250 }, qty: 1 }] },
  };
  if (scenario === 'race') {
    state.batches = state.batches.map(lot => lot.crop === 'sitaw' ? { ...lot, grossG: 500, sellableG: 500 } : lot);
    return state;
  }
  if (scenario === 'market') return state;
  const offers: Offer[] = [
    ...Array.from({ length: 18 }, (): Offer => ({ kind: 'bundle', bundleId: 'pinakbet' })),
    ...Array.from({ length: 12 }, (): Offer => ({ kind: 'bundle', bundleId: 'ginataan' })),
    ...Array.from({ length: 3 }, (): Offer => ({ kind: 'solo-cut' })),
  ];
  return offers.reduce((current, offer, index) => {
    const hub = index % 2 === 0 ? 'H01' : 'H02';
    const result = placeOrder({ ...current, cart: [{ offer, qty: 1 }] }, { mode: 'hub', hub, slot: HUBS[hub].slots[0] }, 'cash', true);
    if (!result.ok) throw new Error(`Invalid seeded packing scenario: ${result.message}`);
    return result.state;
  }, state);
}

export function sampleCart(state: Demo): Result {
  const selection = [{ batchId: 'B06', grams: 500 }, { batchId: 'B02', grams: 250 }, { batchId: 'B09', grams: 500 }] as const;
  let current = state;
  for (const item of selection) {
    const result = quantityForCart(current, { kind: 'loose', ...item }, 1);
    if (!result.ok) return fail(state, result.message);
    current = result.state;
  }
  return success(current, 'Added the matched comparison basket.');
}

export const success = (state: Demo, message: string): Result => ({ state, message, ok: true });
export const fail = (state: Demo, message: string): Result => ({ state, message, ok: false });

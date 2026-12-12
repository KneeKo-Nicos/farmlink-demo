'use client';

import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { ArrowRight, Camera, CircleAlert, Clock3, MapPin, QrCode, Truck, Wallet } from 'lucide-react';
import { AREAS, HOME_SLOTS, HUBS } from '../lib/seed';
import type { Area, HubId } from '../lib/seed';
import { advanceDemoClock, cartQuote, confirmHold, destinationName, feeFor, fileClaim, money, paymentName, photoPath, placeOrder, releaseHold, slotUsage, subtotal, time, type Demo, type Fulfillment, type Order, type Payment } from '../lib/demo';
import type { Mutate } from './demo-app';
import { Drawer } from './ui';

export function Checkout({ state, hold, initialMode, mutate, close, confirmed }: { state: Demo; hold?: Order; initialMode: Fulfillment['mode']; mutate: Mutate; close: () => void; confirmed: () => void }) {
  const [choice, setChoice] = useState<Fulfillment>(initialMode === 'home' ? { mode: 'home', area: 'UP Campus', slot: HOME_SLOTS[0] } : { mode: 'hub', hub: 'H01', slot: HUBS.H01.slots[0] });
  const [payment, setPayment] = useState<Payment>('cash');
  const [result, setResult] = useState('');
  const amount = hold ? hold.subtotal : subtotal(cartQuote(state));
  const fee = hold?.fee ?? feeFor(choice);

  function changeHub(id: HubId) { setChoice({ mode: 'hub', hub: id, slot: HUBS[id].slots[0] }); }

  return <Drawer title={hold ? 'Confirm your reservation' : 'Saturday checkout'} detail={hold ? `${hold.id} · ${destinationName(hold.fulfillment)}` : 'Choose a location, pickup window and simulated payment.'} close={close}>
    {!hold && <form className="stack" onSubmit={event => { event.preventDefault(); const next = mutate(current => placeOrder(current, choice, payment)); setResult(next.ok ? '' : next.message); }}>
      <div className="mode-picker"><button type="button" aria-pressed={choice.mode === 'hub'} onClick={() => changeHub('H01')}><MapPin size={20} /><span>QC hub pickup</span><strong>₱30</strong></button><button type="button" aria-pressed={choice.mode === 'home'} onClick={() => setChoice({ mode: 'home', area: 'UP Campus', slot: HOME_SLOTS[0] })}><Truck size={20} /><span>Home delivery</span><strong>₱75</strong></button></div>
      {choice.mode === 'hub' ? <label className="control"><span>Pickup hub</span><select value={choice.hub} onChange={e => changeHub(e.target.value as HubId)}>{(Object.keys(HUBS) as HubId[]).map(id => <option value={id} key={id}>{HUBS[id].name}</option>)}</select><small>{HUBS[choice.hub].location}</small></label> : <label className="control"><span>Delivery barangay</span><select value={choice.area} onChange={e => setChoice({ ...choice, area: e.target.value as Area })}>{(Object.keys(AREAS) as Area[]).map(area => <option key={area}>{area}</option>)}</select><small>{AREAS[choice.area]} km on the demo route · 5 km limit</small></label>}
      <label className="control"><span>Saturday time window</span><select value={choice.slot} onChange={e => setChoice({ ...choice, slot: e.target.value })}>{(choice.mode === 'hub' ? HUBS[choice.hub].slots : HOME_SLOTS).map(slot => {
        const capacity = (choice.mode === 'hub' ? HUBS[choice.hub].capacity : 12) - slotUsage(state, { ...choice, slot });
        return <option value={slot} key={slot} disabled={capacity <= 0}>{slot} · {capacity} available</option>;
      })}</select></label>
      <fieldset className="payment-options"><legend>Payment</legend>{(['cash', 'gcash', 'maya'] as const).map(method => <label key={method}><input type="radio" name="payment" checked={payment === method} onChange={() => setPayment(method)} /> {paymentName(method, choice.mode)}{method !== 'cash' && ' (simulated)'}</label>)}</fieldset>
      <Total amount={amount} fee={fee} />
      {result && <p className="callout orange" role="alert"><CircleAlert size={16} />{result}</p>}
      <button className="btn primary full" type="submit" disabled={state.cutoff || !state.cart.length}>Reserve basket and slot <ArrowRight size={17} /></button>
    </form>}
    {hold && <div className="stack">
      <div className="callout mint"><Clock3 size={17} />Your stock and slot are held until {time(hold.holdExpiresAt ?? state.now)}.</div>
      <div className="summary-row"><span>{hold.fulfillment.slot}</span><strong>{paymentName(hold.payment, hold.fulfillment.mode)}</strong></div>
      {hold.payment !== 'cash' && <div className="mock-wallet"><QRCodeSVG value={`FARMLINK:SIMULATED:${hold.payment.toUpperCase()}:${hold.id}:${hold.subtotal + hold.fee}`} size={118} title="Nonpayable demo QR code" /><div><strong>Simulated wallet QR</strong><p>This code identifies the demo order. It cannot accept money.</p></div></div>}
      <Total amount={amount} fee={fee} />
      {result && <p className="callout orange" role="alert">{result}</p>}
      <button className="btn primary full" onClick={() => { const next = mutate(current => confirmHold(current, hold.id)); if (next.ok) confirmed(); else setResult(next.message); }}>{hold.payment === 'cash' ? <Wallet size={18} /> : <QrCode size={18} />}{hold.payment === 'cash' ? 'Confirm cash order' : 'Simulate payment & confirm'} <ArrowRight size={17} /></button>
      <button className="btn secondary full" onClick={() => { mutate(current => releaseHold(current, hold.id)); close(); }}>Release hold and return to basket</button>
      <button className="text-button" onClick={() => { mutate(current => advanceDemoClock(current, 15)); close(); }}><Clock3 size={15} /> Simulate 15 minutes passing</button>
    </div>}
  </Drawer>;
}

function Total({ amount, fee }: { amount: number; fee: number }) {
  return <dl className="checkout-totals"><div><dt>Produce</dt><dd>{money(amount)}</dd></div><div><dt>Fulfillment</dt><dd>{money(fee)}</dd></div><div><dt>Total due</dt><dd>{money(amount + fee)}</dd></div></dl>;
}

async function resizePhoto(file: File): Promise<string> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 8 * 1024 * 1024) throw new Error('Choose a JPEG, PNG or WebP photo up to 8 MB.');
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 440 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  try {
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Photo processing is unavailable. Use the sample photo.');
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const data = canvas.toDataURL('image/jpeg', 0.72);
    if (data.length >= 180000) throw new Error('This photo is too detailed for demo storage. Use the sample photo.');
    return data;
  } finally { bitmap.close(); }
}

export function BuyerClaim({ order, state, mutate, close }: { order: Order; state: Demo; mutate: Mutate; close: () => void }) {
  const [line, setLine] = useState(0);
  const [note, setNote] = useState('');
  const [photo, setPhoto] = useState('');
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(false);
  const batches = [...new Set(order.allocations.filter(a => a.line === line).map(a => a.batchId))];
  return <Drawer title="Report a quality issue" detail={`${order.id} · Eligible within 12 simulated hours of handover`} close={close}>
    <form className="stack" onSubmit={event => { event.preventDefault(); const result = mutate(current => fileClaim(current, order.id, line, note, photo)); if (result.ok) close(); else setStatus(result.message); }}>
      <label className="control"><span>Order item</span><select value={line} onChange={e => setLine(Number(e.target.value))}>{order.lines.map((item, index) => <option key={index} value={index}>{item.name}</option>)}</select></label>
      <label className="control"><span>Describe the issue</span><textarea rows={3} value={note} maxLength={350} onChange={e => setNote(e.target.value)} placeholder="For example, visible bruising on arrival" required /></label>
      <div className="callout mint"><Camera size={17} />{batches.filter(id => state.quality.some(log => log.batchId === id)).length} pre-dispatch batch records linked for review.</div>
      <label className="control"><span>Attach a photo</span><input type="file" accept="image/jpeg,image/png,image/webp" onChange={async event => {
        const file = event.target.files?.[0];
        if (!file) return;
        setLoading(true); setStatus('');
        try { setPhoto(await resizePhoto(file)); }
        catch (error) { setStatus(error instanceof Error ? error.message : 'Could not attach that photo.'); }
        finally { setLoading(false); }
      }} /></label>
      <button className="btn secondary" type="button" disabled={loading} onClick={() => { setPhoto(photoPath('claim')); if (!note.trim()) setNote('Sample: one item has visible bruising on arrival.'); setStatus(''); }}><Camera size={16} /> Use sample defect photo</button>
      {photo && <img className="evidence-photo" src={photo} alt="Buyer defect evidence" />}
      {status && <p className="callout orange" role="alert">{status}</p>}
      <button className="btn primary full" type="submit" disabled={loading || !photo}>Send for human review <ArrowRight size={17} /></button>
    </form>
  </Drawer>;
}

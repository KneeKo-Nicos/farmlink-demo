'use client';

import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { ArrowRight, Calculator, ClipboardList, Clock3, FilePlus2, Leaf, Package, ScanLine, Sprout } from 'lucide-react';
import { CROPS, FARMERS } from '../lib/seed';
import type { CropId, FarmerId, Grade, Ripeness } from '../lib/seed';
import { available, crateToken, demandByCrop, fromManila, kg, money, payout, recordHarvest, success, time, toManila, type BatchForm, type Demo } from '../lib/demo';
import type { Mutate } from './demo-app';
import { Badge, Drawer, Empty, SectionTitle } from './ui';

const ripenessOptions: Ripeness[] = ['Green', 'Just-Ripe', 'Ready-to-Cook', 'Firm and crisp'];

export default function Farmer({ state, mutate }: { state: Demo; mutate: Mutate }) {
  const [view, setView] = useState<'listing' | 'pull' | 'payout'>('listing');
  const [form, setForm] = useState<BatchForm>(() => state.farmerDraft ?? { farmer: 'F01', crop: 'kalabasa', harvestAt: state.now - 3600000, kg: 5, farmgate: 68, grade: 'A', ripeness: 'Ready-to-Cook' });
  const [showQr, setShowQr] = useState<string>();
  const [error, setError] = useState('');
  const grower = FARMERS[form.farmer];
  const lots = state.batches.filter(lot => lot.farmer === form.farmer);
  const pull = demandByCrop(state, form.farmer);
  const reservedG = pull.reduce((sum, line) => sum + line.grams, 0);
  const pendingHolds = state.orders.filter(order => order.status === 'Cart_Reserved' && order.allocations.some(a => lots.some(lot => lot.id === a.batchId))).length;
  const [accepted, setAccepted] = useState(18);
  const [rate, setRate] = useState(85);
  const [baseline, setBaseline] = useState(68);
  const [farmCosts, setFarmCosts] = useState(180);
  const [baselineCosts, setBaselineCosts] = useState(90);
  const calculator = payout(accepted, rate, baseline, farmCosts, baselineCosts);

  function update<K extends keyof BatchForm>(key: K, value: BatchForm[K]) { setForm(prev => ({ ...prev, [key]: value })); }

  return <>
    <section className="role-hero"><div><div className="hero-kicker"><Sprout size={15} /> Grower workspace</div><h1>Farmer Harvest Portal</h1><p>List a lot, see Saturday’s demand, and estimate what you take home.</p></div><span className="role-hero-icon"><Sprout size={60} strokeWidth={1.2} /></span></section>
    <div className="metrics-grid">
      <div className="metric panel"><span className="square-icon"><Package size={19} /></span><div><p>Listed lots</p><strong>{lots.length}</strong></div></div>
      <div className="metric panel"><span className="square-icon"><ClipboardList size={19} /></span><div><p>Confirmed pull</p><strong>{kg(reservedG)}</strong></div></div>
      <div className="metric panel"><span className="square-icon"><Clock3 size={19} /></span><div><p>Saturday sheet</p><strong>{state.cutoff ? 'Locked' : 'Open'}</strong></div></div>
    </div>
    <div className="buyer-nav" aria-label="Farmer tools">
      <button aria-pressed={view === 'listing'} onClick={() => setView('listing')}><Leaf size={17} /> Harvest listing</button>
      <button aria-pressed={view === 'pull'} onClick={() => setView('pull')}><ClipboardList size={17} /> Pull-sheet</button>
      <button aria-pressed={view === 'payout'} onClick={() => setView('payout')}><Calculator size={17} /> Payout estimator</button>
    </div>
    <label className="control role-picker"><span>Grower profile</span><select value={form.farmer} onChange={e => update('farmer', e.target.value as FarmerId)}>{(Object.keys(FARMERS) as FarmerId[]).map(id => <option key={id} value={id}>{FARMERS[id].municipality}, {FARMERS[id].province}</option>)}</select></label>

    {view === 'listing' && <div className="two-panel">
      <section className="panel pad"><SectionTitle title="Log a harvest batch" detail="All entries use Manila time and appear in the shared buyer catalog." />
        <form className="stack" onSubmit={event => { event.preventDefault(); const result = mutate(current => recordHarvest(current, form)); setError(result.ok ? '' : result.message); if (result.ok) setShowQr(result.state.batches[0].id); }}>
          <label className="control"><span>Crop</span><select value={form.crop} onChange={e => update('crop', e.target.value as CropId)}>{(Object.keys(CROPS) as CropId[]).map(crop => <option value={crop} key={crop}>{CROPS[crop].name}</option>)}</select></label>
          <label className="control"><span>Harvest timestamp (PHT)</span><input type="datetime-local" max={toManila(state.now)} value={Number.isFinite(form.harvestAt) ? toManila(form.harvestAt) : ''} onChange={e => update('harvestAt', fromManila(e.target.value))} required /></label>
          <div className="form-row"><label className="control"><span>Harvest weight (kg)</span><input type="number" min="0.1" max="200" step="0.001" value={form.kg || ''} onChange={e => update('kg', Number(e.target.value))} required /></label><label className="control"><span>Farmgate price (₱/kg)</span><input type="number" min="1" max="5000" step="0.01" value={form.farmgate || ''} onChange={e => update('farmgate', Number(e.target.value))} required /></label></div>
          <div className="form-row"><label className="control"><span>Proposed grade</span><select value={form.grade} onChange={e => update('grade', e.target.value as Grade)}><option value="A">Grade A</option><option value="B">Grade B · value</option></select></label><label className="control"><span>Condition</span><select value={form.ripeness} onChange={e => update('ripeness', e.target.value as Ripeness)}>{ripenessOptions.map(ripeness => <option key={ripeness}>{ripeness}</option>)}</select></label></div>
          <div className="callout mint"><Clock3 size={16} /> Demo clock · {time(state.now)} PHT</div>
          {error && <p className="callout orange" role="alert">{error}</p>}
          <div className="button-row"><button className="btn primary" type="submit"><FilePlus2 size={17} /> Publish harvest</button><button type="button" className="btn secondary" onClick={() => mutate(current => Number.isFinite(form.harvestAt) ? success({ ...current, farmerDraft: form }, 'Draft saved to this browser.') : { state: current, ok: false, message: 'Enter a harvest timestamp before saving.' })}>Save draft</button></div>
        </form>
      </section>
      <section className="panel pad"><SectionTitle title="Your local lots" detail={`${grower.municipality}, ${grower.province} · ${grower.name}`} />
        <div className="stack small-gap">{lots.map(lot => <div className="lot-row" key={lot.id}><span className="lot-emoji" aria-hidden="true">{CROPS[lot.crop].icon}</span><div><strong>{CROPS[lot.crop].name}</strong><small>{lot.id} · Grade {lot.grade} · {kg(available(lot, state.orders))} sellable</small></div><button className="icon-button" aria-label={`Show crate QR for ${lot.id}`} onClick={() => setShowQr(lot.id)}><ScanLine size={19} /></button></div>)}</div>
      </section>
    </div>}

    {view === 'pull' && <section className="panel pad role-section"><SectionTitle title="Saturday pull-sheet" detail={`${grower.municipality} lots · ${state.cutoff ? 'Confirmed pack-out version 1' : 'Live confirmed demand'}`} action={<Badge tone={state.cutoff ? 'green' : 'orange'}>{state.cutoff ? 'Locked' : 'Open'}</Badge>} />
      <p className="micro mb-4">{pendingHolds} checkout holds are pending and excluded from confirmed weights.</p>
      {!pull.length ? <Empty detail="Confirm a buyer order to create an exact pull for each allocated lot.">No confirmed demand yet</Empty> : <div className="table-scroll"><table><thead><tr><th>Crop</th><th>Batch IDs</th><th>Loose</th><th>Dish kits</th><th>Total pull</th></tr></thead><tbody>{pull.map(line => <tr key={line.crop}><th scope="row">{CROPS[line.crop].name}</th><td>{[...line.lots].join(', ')}</td><td>{kg(line.loose)}</td><td>{kg(line.bundles)}</td><td><strong>{kg(line.grams)}</strong></td></tr>)}</tbody><tfoot><tr><th colSpan={4}>Total for this grower</th><td>{kg(reservedG)}</td></tr></tfoot></table></div>}
    </section>}

    {view === 'payout' && <div className="two-panel">
      <section className="panel pad"><SectionTitle title="Net payout estimator" detail="Compare the same accepted kilograms and grade with the same-week viajero quote." />
        <div className="stack"><Numeric label="Accepted weight (kg)" value={accepted} change={setAccepted} /><div className="form-row"><Numeric label="FarmLink price (₱/kg)" value={rate} change={setRate} /><Numeric label="Viajero price (₱/kg)" value={baseline} change={setBaseline} /></div><div className="form-row"><Numeric label="FarmLink grower costs (₱)" value={farmCosts} change={setFarmCosts} /><Numeric label="Viajero grower costs (₱)" value={baselineCosts} change={setBaselineCosts} /></div></div>
      </section>
      <section className="panel pad"><SectionTitle title="Estimated take-home" detail="Simulated quotes · Saturday, 5 December 2026" />
        <dl className="checkout-totals"><div><dt>FarmLink gross</dt><dd>{money(calculator.gross)}</dd></div><div><dt>12% commission</dt><dd>−{money(calculator.commission)}</dd></div><div><dt>FarmLink grower costs</dt><dd>−{money(farmCosts * 100)}</dd></div><div><dt>FarmLink net</dt><dd>{money(calculator.farmer)}</dd></div><div><dt>Traditional viajero net</dt><dd>{money(calculator.viajero)}</dd></div><div><dt>Net difference</dt><dd>{money(calculator.difference)}{calculator.uplift === null ? '' : ` (${calculator.uplift.toFixed(1)}%)`}</dd></div></dl>
        {accepted > 0 && <p className="micro mt-4">Per accepted kilogram: FarmLink {money(calculator.farmer / accepted)} · Viajero {money(calculator.viajero / accepted)}.</p>}
      </section>
    </div>}

    {showQr && <Drawer title={`Crate tag ${showQr}`} detail="Scan or enter this batch code in the Hub & QC console." close={() => setShowQr(undefined)}><div className="qr-large"><QRCodeSVG value={crateToken(showQr)} size={172} title={`Crate tag ${showQr}`} /><code>{crateToken(showQr)}</code></div><button className="btn primary full" onClick={() => setShowQr(undefined)}>Back to grower portal <ArrowRight size={17} /></button></Drawer>}
  </>;
}

function Numeric({ label, value, change }: { label: string; value: number; change: (value: number) => void }) {
  return <label className="control"><span>{label}</span><input type="number" min="0" max="100000" step="0.01" value={value} onChange={e => change(Math.max(0, Math.min(100000, Number(e.target.value))))} /></label>;
}

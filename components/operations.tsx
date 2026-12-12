'use client';

import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { ArrowRight, Camera, Check, ClipboardCheck, Clock3, Flag, MapPin, PackageCheck, ScanLine, ShieldCheck, Truck } from 'lucide-react';
import { CROPS, FARMERS, HUBS } from '../lib/seed';
import type { Batch, Grade, HubId } from '../lib/seed';
import { advanceOrder, approveLinked, closeCutoff, closeException, cratePhoto, crateToken, cutTally, decideClaim, demandByCrop, destinationName, handover, inspectBatch, kg, money, ORDER_LABELS, paymentName, qcRecord, replaceHeld, time, type Claim, type Demo, type Inspection, type Order } from '../lib/demo';
import type { Mutate } from './demo-app';
import { Badge, Drawer, Empty, SectionTitle } from './ui';

type View = 'intake' | 'packing' | 'handover' | 'claims';
const views = [{ id: 'intake', label: 'Incoming QC', icon: ClipboardCheck }, { id: 'packing', label: 'Consolidation', icon: PackageCheck }, { id: 'handover', label: 'Handover scanner', icon: ScanLine }, { id: 'claims', label: 'Issue review', icon: Camera }] as const;

export default function Operations({ state, mutate }: { state: Demo; mutate: Mutate }) {
  const [view, setView] = useState<View>(state.scenario === 'packing' ? 'packing' : 'intake');
  const [inspection, setInspection] = useState<string>();
  const [batchCode, setBatchCode] = useState('');
  const [batchError, setBatchError] = useState('');
  const [selection, setSelection] = useState('');
  const visibleOrders = state.orders.filter(order => order.status !== 'Cart_Reserved' && order.status !== 'Expired');
  const chosen = visibleOrders.find(order => order.id === selection) ?? visibleOrders.at(-1);
  const chosenBatch = state.batches.find(lot => lot.id === inspection);
  const ordersToProcess = visibleOrders.filter(order => ['Confirmed', 'Locked', 'QC_Passed'].includes(order.status));
  const ready = visibleOrders.filter(order => ['Ready_For_Pickup', 'Out_For_Delivery'].includes(order.status));
  const completed = visibleOrders.filter(order => order.status === 'Completed');
  const held = state.batches.filter(lot => lot.qc === 'held');

  function findCrate(value: string) {
    const cleaned = value.trim().toUpperCase();
    const lot = state.batches.find(entry => entry.id === cleaned || crateToken(entry.id) === cleaned);
    if (lot) { setInspection(lot.id); setBatchError(''); }
    else setBatchError('Crate code not found. Try B01.');
  }

  return <>
    <section className="role-hero ops-hero"><div><div className="hero-kicker"><ShieldCheck size={15} /> Cross-dock and pickup</div><h1>Hub & QC Operations</h1><p>Verify incoming stock, pack Saturday orders, and record each handover.</p></div><span className="role-hero-icon"><PackageCheck size={58} strokeWidth={1.25} /></span></section>
    <div className="metrics-grid ops-metrics">
      <div className="metric panel"><span className="square-icon"><ClipboardCheck size={19} /></span><div><p>To process</p><strong>{ordersToProcess.length}</strong></div></div>
      <div className="metric panel"><span className="square-icon"><MapPin size={19} /></span><div><p>Ready or dispatched</p><strong>{ready.length}</strong></div></div>
      <div className="metric panel"><span className="square-icon"><Check size={19} /></span><div><p>Handed over</p><strong>{completed.length}</strong></div></div>
    </div>
    <div className="panel cutoff-bar"><div><Clock3 size={18} /><span><strong>{state.cutoff ? 'Intake and handover cycle' : 'Ordering window open'}</strong><small>{time(state.now)} PHT · {held.length} held crates</small></span></div><button className="btn primary" onClick={() => mutate(closeCutoff)} disabled={state.cutoff}>{state.cutoff ? 'Cutoff locked' : 'Close cutoff & start Saturday QC'} <ArrowRight size={16} /></button></div>
    <div className="buyer-nav" aria-label="Operations tools">{views.map(({ id, label, icon: Icon }) => <button key={id} aria-pressed={view === id} onClick={() => setView(id)}><Icon size={17} /> {label}</button>)}</div>

    {view === 'intake' && <div className="two-panel">
      <section className="panel pad"><SectionTitle title="Incoming crates" detail="Open a crate to check net weight, grade, temperature and the pre-dispatch photo." />
        <form className="crate-search" onSubmit={event => { event.preventDefault(); findCrate(batchCode); }}><label className="control"><span>Crate ID or QR token</span><input placeholder="B01 or FARMLINK:CRATE:B01" value={batchCode} onChange={e => setBatchCode(e.target.value)} /></label><button className="btn secondary" type="submit"><ScanLine size={17} /> Inspect</button></form>
        {batchError && <div className="callout orange" role="alert">{batchError}</div>}
        <div className="stack small-gap">{state.batches.map(lot => <button className="lot-row row-button" key={lot.id} onClick={() => setInspection(lot.id)}><span className="lot-emoji" aria-hidden="true">{CROPS[lot.crop].icon}</span><span><strong>{CROPS[lot.crop].name}</strong><small>{lot.id} · {FARMERS[lot.farmer].province} · {kg(lot.grossG)} received plan</small></span><Badge tone={lot.qc === 'held' ? 'red' : lot.qc === 'approved' ? 'green' : 'orange'}>{lot.qc}</Badge></button>)}</div>
      </section>
      <section className="panel pad"><SectionTitle title="Order to process" detail="Approve the linked sample crates in one step, then release the packed order." />
        <OrderPicker orders={visibleOrders} order={chosen} select={setSelection} />
        {chosen ? <OrderWork state={state} order={chosen} mutate={mutate} goScan={() => setView('handover')} /> : <Empty detail="Place a buyer order or choose the seeded packing scenario.">No confirmed orders</Empty>}
      </section>
    </div>}

    {view === 'packing' && <div className="stack">
      <section className="panel pad"><SectionTitle title="Bundle consolidation" detail="Confirmed recipe weights and solo-cut orders share the same lots." /><div className="table-scroll"><table><thead><tr><th>Cut crop</th><th>Dish kits</th><th>Solo-cut</th><th>Whole units</th><th>Gross pull</th><th>Trim</th><th>Edible surplus</th></tr></thead><tbody>{cutTally(state).map(row => <tr key={row.crop}><th scope="row">{CROPS[row.crop].name}</th><td>{kg(row.bundled)}</td><td>{kg(row.solo)}</td><td>{row.count}</td><td>{kg(row.gross)}</td><td>{kg(row.trim)}</td><td><Badge tone={row.extra === 0 ? 'green' : 'orange'}>{kg(row.extra)}</Badge></td></tr>)}</tbody></table></div><p className="micro mt-4">Estimated edible yield drives the whole-unit pull. Verify actual yield at intake before cutting and keep unused crop whole where practical.</p></section>
      <div className="two-panel"><section className="panel pad"><SectionTitle title="Consolidated farm pull" detail="Across loose portions and all dish kits." /><div className="table-scroll"><table><thead><tr><th>Crop</th><th>Lot or lots</th><th>Total pull</th></tr></thead><tbody>{demandByCrop(state).map(row => <tr key={row.crop}><th scope="row">{CROPS[row.crop].name}</th><td>{[...row.lots].join(', ')}</td><td>{kg(row.grams)}</td></tr>)}</tbody></table></div>{!demandByCrop(state).length && <Empty>No confirmed weights</Empty>}</section>
        <section className="panel pad"><SectionTitle title="Packing and dispatch" detail="Apply the order’s QC gate and release it to the right destination." /><OrderPicker orders={visibleOrders} order={chosen} select={setSelection} />{chosen ? <OrderWork state={state} order={chosen} mutate={mutate} goScan={() => setView('handover')} /> : <Empty>No orders to dispatch</Empty>}</section></div>
    </div>}

    {view === 'handover' && <div className="two-panel">
      <section className="panel pad"><SectionTitle title="Simulated QR handover" detail="Paste a buyer’s pickup code or load an order pass. The code is only usable once." /><Scanner key={chosen?.id ?? 'scanner'} order={chosen} mutate={mutate} /></section>
      <section className="panel pad"><SectionTitle title="Pickup and delivery queue" detail="Select an order to inspect or load a simulated scan." />
        <OrderPicker orders={visibleOrders} order={chosen} select={setSelection} />
        {chosen ? <OrderWork state={state} order={chosen} mutate={mutate} /> : <Empty>No queued handovers</Empty>}
      </section>
    </div>}

    {view === 'claims' && <section className="stack"><SectionTitle title="Photo-verified issue review" detail="Compare the submitted photo with the batch record and document a human decision." />{state.claims.length ? state.claims.map(claim => <ClaimReview key={claim.id} claim={claim} state={state} mutate={mutate} />) : <Empty detail="Report an item issue from a completed buyer order to see matched evidence here.">No submitted claims</Empty>}</section>}

    {chosenBatch && <InspectDrawer key={chosenBatch.id} batch={chosenBatch} state={state} mutate={mutate} close={() => setInspection(undefined)} />}
  </>;
}

function OrderPicker({ orders, order, select }: { orders: Order[]; order?: Order; select: (id: string) => void }) {
  if (!orders.length) return null;
  return <label className="control order-picker"><span>Order</span><select value={order?.id ?? ''} onChange={e => select(e.target.value)}>{orders.slice().reverse().map(entry => <option key={entry.id} value={entry.id}>{entry.id} · {ORDER_LABELS[entry.status]}{entry.fixture ? ' · fixture' : ''}</option>)}</select></label>;
}

function OrderWork({ state, order, mutate, goScan }: { state: Demo; order: Order; mutate: Mutate; goScan?: () => void }) {
  const lots = [...new Set(order.allocations.map(a => a.batchId))];
  const onHold = lots.some(id => state.batches.find(lot => lot.id === id)?.qc === 'held');
  const scanReady = ['Ready_For_Pickup', 'Out_For_Delivery'].includes(order.status);
  return <div className="stack mt-4">
    <div className="summary-row"><strong>{order.id}</strong><Badge tone={order.status === 'Completed' ? 'green' : 'orange'}>{ORDER_LABELS[order.status]}</Badge></div>
    <div className="ops-order-meta"><MapPin size={15} /> {destinationName(order.fulfillment)} · {order.fulfillment.slot}</div>
    <ul className="order-items">{order.lines.map((line, index) => <li key={index}>{line.qty} × {line.name}</li>)}</ul>
    <div className="badge-row">{lots.map(id => { const status = state.batches.find(lot => lot.id === id)?.qc; return <Badge key={id} tone={status === 'approved' ? 'green' : status === 'held' ? 'red' : 'neutral'}>{id} · {status ?? 'missing'}</Badge>; })}</div>
    {order.status === 'Confirmed' && <div className="callout orange">Close the ordering cutoff before packing.</div>}
    {order.status === 'Locked' && <div className="button-row">
      {onHold ? <button className="btn secondary" onClick={() => mutate(current => replaceHeld(current, order.id))}>Find replacement lot</button> : <button className="btn primary" onClick={() => mutate(current => approveLinked(current, order.id))}><ShieldCheck size={17} /> Approve linked crates & pass QC</button>}
      <button className="btn secondary" onClick={() => mutate(current => closeException(current, order.id, 'Cancelled'))}>Cancel before packing</button>
    </div>}
    {order.status === 'QC_Passed' && <button className="btn primary" onClick={() => mutate(current => advanceOrder(current, order.id))}><Truck size={17} />{order.fulfillment.mode === 'hub' ? 'Mark ready for pickup' : 'Dispatch home delivery'}</button>}
    {scanReady && <div className="button-row">{goScan && <button className="btn primary" onClick={goScan}><ScanLine size={17} /> Open scanner</button>}<button className="btn secondary" onClick={() => mutate(current => closeException(current, order.id, 'No_Show'))}>Log no-show</button></div>}
  </div>;
}

function Scanner({ order, mutate }: { order?: Order; mutate: Mutate }) {
  const defaultHub = order?.fulfillment.mode === 'hub' ? order.fulfillment.hub : order ? 'HOME' : 'H01';
  const [code, setCode] = useState('');
  const [hub, setHub] = useState<HubId | 'HOME'>(defaultHub);
  const [cash, setCash] = useState(false);
  const [message, setMessage] = useState<{ text: string; ok: boolean }>();
  return <form className="stack" onSubmit={event => { event.preventDefault(); const result = mutate(current => handover(current, code, hub, cash)); setMessage({ text: result.message, ok: result.ok }); }}>
    <label className="control"><span>Scanner location</span><select value={hub} onChange={e => setHub(e.target.value as HubId | 'HOME')}><option value="H01">{HUBS.H01.name}</option><option value="H02">{HUBS.H02.name}</option><option value="HOME">Home delivery route</option></select></label>
    <label className="control"><span>Buyer QR token</span><input value={code} onChange={e => setCode(e.target.value)} placeholder="FARMLINK:SAT05:FL-001:QC" required /></label>
    {order && <div className="summary-row"><span>{paymentName(order.payment, order.fulfillment.mode)} · {money(order.subtotal + order.fee)}</span><button className="text-button" type="button" onClick={() => { setCode(order.token); setHub(defaultHub); setMessage(undefined); }}>Load {order.id} pass</button></div>}
    <label className="check-line"><input type="checkbox" checked={cash} onChange={e => setCash(e.target.checked)} /> Simulated cash received (for cash orders)</label>
    <button className="btn primary" type="submit"><ScanLine size={19} /> Scan & confirm handover</button>
    {message && <div className={`callout ${message.ok ? 'mint' : 'orange'}`} role={message.ok ? 'status' : 'alert'}>{message.text}</div>}
  </form>;
}

function InspectDrawer({ batch, state, mutate, close }: { batch: Batch; state: Demo; mutate: Mutate; close: () => void }) {
  const crop = CROPS[batch.crop];
  const record = qcRecord(state, batch.id);
  const [values, setValues] = useState<Inspection>({ receivedG: batch.grossG, acceptedG: batch.sellableG, tempC: record?.tempC ?? (crop.lane === 'Chilled' ? 4 : 13), grade: batch.grade, note: '' });
  const [checklist, setChecklist] = useState({ label: false, handling: false, photo: false });
  const [result, setResult] = useState('');
  function submit(disposition: 'approved' | 'held') {
    const next = mutate(current => inspectBatch(current, batch.id, values, disposition));
    if (next.ok) close(); else setResult(next.message);
  }
  return <Drawer title={`${batch.id} · ${crop.name}`} detail={`${crop.lane} lane · ${FARMERS[batch.farmer].province}`} close={close}>
    <div className="qc-evidence"><QRCodeSVG value={crateToken(batch.id)} size={92} title={`Crate label ${batch.id}`} /><img src={record?.photo ?? cratePhoto(batch.crop)} alt="Simulated pre-dispatch QC photo" /><div><strong>{record?.id ?? 'Sample intake photo'}</strong><p className="micro">{record ? `${record.disposition} · ${time(record.at)}` : 'Prototype evidence'} · Crate {batch.id}</p></div></div>
    <form className="stack" onSubmit={e => { e.preventDefault(); submit('approved'); }}>
      <div className="form-row"><label className="control"><span>Net received (g)</span><input type="number" min="1" step="1" value={values.receivedG} onChange={e => setValues({ ...values, receivedG: Number(e.target.value) })} /></label><label className="control"><span>Accepted edible (g)</span><input type="number" min="0" max={values.receivedG} step="1" value={values.acceptedG} onChange={e => setValues({ ...values, acceptedG: Number(e.target.value) })} /></label></div>
      <div className="form-row"><label className="control"><span>Crate temperature (°C)</span><input type="number" min="-5" max="45" step="0.1" value={values.tempC} onChange={e => setValues({ ...values, tempC: Number(e.target.value) })} /></label><label className="control"><span>QC grade</span><select value={values.grade} onChange={e => setValues({ ...values, grade: e.target.value as Grade })}><option value="A">A</option><option value="B">B · value</option></select></label></div>
      <div className="stack small-gap">
        <label className="check-line"><input type="checkbox" checked={checklist.label} onChange={e => setChecklist({ ...checklist, label: e.target.checked })} /> Farm lot and crate label match</label>
        <label className="check-line"><input type="checkbox" checked={checklist.handling} onChange={e => setChecklist({ ...checklist, handling: e.target.checked })} /> Condition, crate and temperature reviewed</label>
        <label className="check-line"><input type="checkbox" checked={checklist.photo} onChange={e => setChecklist({ ...checklist, photo: e.target.checked })} /> Pre-dispatch sample photo linked</label>
      </div>
      <label className="control"><span>QC notes</span><textarea rows={2} maxLength={300} value={values.note} onChange={e => setValues({ ...values, note: e.target.value })} /></label>
      {!state.cutoff && <div className="callout orange">Start Saturday intake from the top bar to apply a QC decision.</div>}
      {result && <div className="callout orange" role="alert">{result}</div>}
      <div className="button-row"><button className="btn primary" type="submit" disabled={!state.cutoff || !Object.values(checklist).every(Boolean)}><Check size={17} /> Approve crate</button><button type="button" className="btn secondary" disabled={!state.cutoff} onClick={() => submit('held')}><Flag size={17} /> Flag and hold</button></div>
    </form>
  </Drawer>;
}

function ClaimReview({ claim, state, mutate }: { claim: Claim; state: Demo; mutate: Mutate }) {
  const [note, setNote] = useState('');
  const order = state.orders.find(entry => entry.id === claim.orderId);
  return <article className="panel pad"><SectionTitle title={`${claim.id} · ${claim.orderId}`} detail={`${order?.lines[claim.line].name ?? 'Order item'} · ${claim.note}`} action={<Badge tone={claim.state === 'Open' ? 'orange' : 'green'}>{claim.state}</Badge>} />
    <div className="evidence-grid"><figure><img className="evidence-photo" src={claim.photo} alt="Buyer photo showing the reported issue" /><figcaption>Buyer’s claim photo</figcaption></figure>{claim.evidence.map(item => <figure key={item.id}><img className="evidence-photo" src={item.photo} alt={`Pre-dispatch sample photo from ${item.batchId}`} /><figcaption>Pre-dispatch · {item.batchId} · {item.id}</figcaption></figure>)}</div>
    {claim.state === 'Open' ? <div className="stack mt-4"><label className="control"><span>Review decision or reason</span><textarea rows={2} maxLength={350} value={note} onChange={e => setNote(e.target.value)} placeholder="Example: Sample defect confirmed in this simulation." /></label><div className="button-row"><button className="btn primary" disabled={note.trim().length < 6} onClick={() => mutate(current => decideClaim(current, claim.id, true, note))}>Simulate item refund</button><button className="btn secondary" disabled={note.trim().length < 6} onClick={() => mutate(current => decideClaim(current, claim.id, false, note))}>Decline claim</button></div></div> : <div className="callout mint mt-4">{claim.refund > 0 && `${money(claim.refund)} · `}{claim.decision}</div>}
  </article>;
}

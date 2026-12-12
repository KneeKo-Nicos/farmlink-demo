'use client';

import { useMemo, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { ArrowDown, ArrowRight, CalendarDays, CircleCheck, Clock3, Heart, Leaf, MapPin, Minus, Plus, Search, ShoppingBasket, Sprout, Store, Tag, Truck, Wallet } from 'lucide-react';
import { BUNDLES, CROPS, FARMERS, HUBS, PORTIONS } from '../lib/seed';
import type { Batch, BundleId, FarmerId } from '../lib/seed';
import {
  available, buyerOrders, cartQuote, comparison, cropAvailable, cutTally, destinationName, estimatedLife,
  kg, money, offerKey, ORDER_LABELS, paymentName, portion, quantityForCart, reorder, sampleCart,
  subtotal, time, toggleFollow, type Demo, type Offer,
} from '../lib/demo';
import type { Mutate } from './demo-app';
import { Checkout, BuyerClaim } from './checkout';
import { Badge, Drawer, Empty, ProduceImage, SectionTitle, Step } from './ui';

type BuyerProps = { state: Demo; mutate: Mutate };
type View = 'shop' | 'orders' | 'suki';
type Filter = 'All produce' | 'Dish bundles' | 'Leafy greens' | 'Vegetables';

export default function Buyer({ state, mutate }: BuyerProps) {
  const [view, setView] = useState<View>('shop');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<Filter>('All produce');
  const [bundle, setBundle] = useState<BundleId>();
  const [checkout, setCheckout] = useState(false);
  const [claim, setClaim] = useState<string>();
  const [delivery, setDelivery] = useState(false);
  const [valueTime, setValueTime] = useState(0);
  const cart = cartQuote(state);
  const orders = buyerOrders(state).filter(order => order.status !== 'Cart_Reserved' && order.status !== 'Expired');
  const hold = state.orders.find(order => order.status === 'Cart_Reserved');
  const showClaim = orders.find(order => order.id === claim);
  const searchValue = search.trim().toLowerCase();
  const bundles = (Object.keys(BUNDLES) as BundleId[]).filter(id => `${BUNDLES[id].name} kit ${BUNDLES[id].ingredients.map(part => CROPS[part.crop].name).join(' ')}`.toLowerCase().includes(searchValue));
  const batches = state.batches.filter(lot => {
    const crop = CROPS[lot.crop];
    if (lot.qc === 'held' || (filter !== 'All produce' && filter !== crop.category)) return false;
    return `${crop.name} ${crop.english} ${FARMERS[lot.farmer].province} ${FARMERS[lot.farmer].municipality} ${lot.id}`.toLowerCase().includes(searchValue);
  });
  const add = (offer: Offer) => mutate(current => quantityForCart(current, offer, 1));

  function openBundles() {
    setView('shop');
    setFilter('Dish bundles');
    setSearch('');
    document.getElementById('catalog')?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }

  return <>
    <section className="market-hero">
      <div className="hero-copy">
        <div className="hero-kicker"><MapPin size={15} /> Quezon City pilot</div>
        <h1>Fresh from the farm.<br /><em>Closer to home.</em></h1>
        <p>Choose just what you need, trace it to a local grower, and pick it up with your neighborhood this Saturday.</p>
        <div className="hero-actions"><button className="btn pale" onClick={openBundles}>Explore dish kits <ArrowRight size={17} /></button><span><CalendarDays size={17} /> 5 December 2026</span></div>
      </div>
      <div className="hero-image" aria-hidden="true" />
    </section>

    <div className="buyer-nav" aria-label="Buyer views">
      <button aria-pressed={view === 'shop'} onClick={() => setView('shop')}><Store size={18} /> Marketplace</button>
      <button aria-pressed={view === 'orders'} onClick={() => setView('orders')}><CalendarDays size={18} /> My orders{orders.length > 0 && <span className="count">{orders.length}</span>}</button>
      <button aria-pressed={view === 'suki'} onClick={() => setView('suki')}><Heart size={18} /> Digital Suki</button>
      {view === 'shop' && <a href="#basket" className="mobile-basket"><ShoppingBasket size={17} /> Basket {cart.reduce((count, line) => count + line.qty, 0) || ''} <ArrowDown size={14} /></a>}
    </div>

    {view === 'shop' && <div className="buyer-layout" id="catalog">
      <section className="catalog" aria-label="Produce catalog">
        <SectionTitle title="From local growers" detail="Browse lots with their harvest date, grade and suggested portions." />
        <label className="search-field"><Search size={19} /><input aria-label="Search produce, dish kits or growers" value={search} onChange={event => setSearch(event.target.value)} placeholder="Search produce, dish kits or growers" /></label>
        <div className="filters" aria-label="Catalog categories">{(['All produce', 'Dish bundles', 'Leafy greens', 'Vegetables'] as const).map(item => <button key={item} aria-pressed={filter === item} onClick={() => setFilter(item)}>{item}</button>)}</div>
        {state.cutoff && <div className="callout orange"><Clock3 size={17} /> This cycle is locked. You can still browse and track existing orders.</div>}
        {(filter === 'All produce' || filter === 'Dish bundles') && bundles.length > 0 && <div className="catalog-group">
          <div className="group-name"><Leaf size={16} /> Filipino dish kits</div>
          <div className="product-grid">{bundles.map(id => <BundleCard key={id} state={state} id={id} inspect={() => setBundle(id)} add={() => add({ kind: 'bundle', bundleId: id })} />)}</div>
        </div>}
        {batches.length > 0 && <div className="catalog-group">
          <div className="group-name"><Sprout size={16} /> Loose produce</div>
          <div className="product-grid">{batches.map(lot => <ProduceCard key={lot.id} state={state} lot={lot} onSuki={() => mutate(current => toggleFollow(current, lot.farmer))} add={grams => add({ kind: 'loose', batchId: lot.id, grams })} />)}</div>
        </div>}
        {filter === 'Vegetables' && !searchValue && <div className="solo-card panel"><div><strong>Solo-cut kalabasa · 200 g</strong><p>Pair with recipe demand in the Saturday packing tally.</p></div><button className="btn secondary" onClick={() => add({ kind: 'solo-cut' })} disabled={state.cutoff || cropAvailable(state, 'kalabasa') < 200}><Plus size={16} /> {money(1800)}</button></div>}
        {batches.length === 0 && ((filter !== 'All produce' && filter !== 'Dish bundles') || bundles.length === 0) && <Empty detail="Try a different produce name or category.">No matching items</Empty>}
      </section>

      <aside className="basket-sidebar" id="basket" aria-label="Your basket">
        <div className="panel basket-panel">
          <div className="basket-header"><span className="square-icon"><ShoppingBasket size={21} /></span><div><h2>Your basket</h2><p>{cart.length ? `${cart.reduce((sum, line) => sum + line.qty, 0)} items` : 'Build a Saturday basket'}</p></div></div>
          {cart.length === 0 && !hold ? <div className="small-empty"><p>Choose a dish kit or flexible portions to compare your options.</p><button className="text-button" onClick={() => mutate(sampleCart)} disabled={state.cutoff}>Load sample basket <ArrowRight size={16} /></button></div> : <div className="basket-lines">
            {cart.map(line => <div className="basket-line" key={offerKey(line.offer)}><div><strong>{line.name}</strong><small>{portion(line.gramsEach)} · {money(line.unitPrice * line.qty)}</small></div><div className="quantity"><button aria-label={`Remove one ${line.name}`} onClick={() => mutate(current => quantityForCart(current, line.offer, -1))} disabled={state.cutoff}><Minus size={14} /></button><span>{line.qty}</span><button aria-label={`Add one ${line.name}`} onClick={() => add(line.offer)} disabled={state.cutoff}><Plus size={14} /></button></div></div>)}
          </div>}
          {hold && <div className="callout mint"><Clock3 size={16} /> Checkout hold until {time(hold.holdExpiresAt ?? state.now)}</div>}
          <div className="basket-total"><span>Produce subtotal</span><strong>{money(subtotal(cart))}</strong></div>
          <button className="btn primary full" onClick={() => setCheckout(true)} disabled={(!cart.length && !hold) || state.cutoff}>{hold ? 'Resume checkout' : 'Checkout'}<ArrowRight size={18} /></button>
          <p className="micro basket-note">Pickup from ₱30 · Home delivery ₱75</p>
        </div>
        <div className="panel compare-mini"><div className="flex items-center gap-3"><span className="square-icon"><Tag size={19} /></span><h3>Basket comparison</h3></div><p>Compare the same produce and account for pickup, delivery, or the market trip.</p><a href="#comparison" className="text-button">View price and time <ArrowDown size={16} /></a></div>
      </aside>
    </div>}

    {view === 'shop' && <section className="panel comparison" id="comparison">
      <SectionTitle title="What does your basket really cost?" detail="Seeded quotes match weights and grades, with a 10% reference discount for Grade B. Extra pack weights and travel are shown separately." />
      <div className="compare-controls"><label className="control"><span>FarmLink fulfillment</span><select value={delivery ? 'home' : 'hub'} onChange={e => setDelivery(e.target.value === 'home')}><option value="hub">QC hub pickup (₱30)</option><option value="home">Home delivery (₱75)</option></select></label><label className="control"><span>Value of your time (₱ per minute)</span><input type="number" min="0" max="100" step="0.5" value={valueTime} onChange={e => setValueTime(Math.max(0, Math.min(100, Number(e.target.value))))} /></label></div>
      {cart.length ? <Comparison state={state} home={delivery} value={valueTime} /> : <Empty detail="Add products or use the sample basket to calculate channel totals.">Your comparison updates with your basket</Empty>}
    </section>}

    {view === 'suki' && <section className="role-section">
      <SectionTitle title="Digital Suki" detail="Follow verified demo growers and refill a past basket at current prices." />
      <div className="suki-grid">{(Object.keys(FARMERS) as FarmerId[]).map(id => {
        const farmer = FARMERS[id];
        const followed = state.follows.includes(id);
        return <article className="panel suki-card" key={id}><div className="flex items-start justify-between gap-4"><span className="square-icon"><Sprout size={22} /></span><Badge tone="green"><CircleCheck size={13} /> Demo verified</Badge></div><h3>{farmer.name}</h3><p>{farmer.municipality}, {farmer.province}</p><div className="button-row"><button className="btn secondary" onClick={() => mutate(current => toggleFollow(current, id))} aria-pressed={followed}><Heart size={17} fill={followed ? 'currentColor' : 'none'} /> {followed ? 'Following' : 'Follow'}</button>{followed && <button className="btn primary" disabled={!state.favorites[id] || state.cutoff} onClick={() => { if (mutate(current => reorder(current, id)).ok) setView('shop'); }}>Reorder <ArrowRight size={16} /></button>}</div></article>;
      })}</div>
    </section>}

    {view === 'orders' && <section className="role-section">
      <SectionTitle title="My Saturday orders" detail="Your pass and fulfillment status update when the hub processes your order." />
      {hold && <div className="callout mint"><Clock3 size={16} /> Your checkout hold is open. <button className="text-button" onClick={() => setCheckout(true)}>Resume checkout <ArrowRight size={16} /></button></div>}
      {!orders.length && <Empty detail="Your confirmed orders and pickup passes appear here.">No confirmed orders yet</Empty>}
      <div className="orders-grid">{orders.map(order => {
        const claims = state.claims.filter(entry => entry.orderId === order.id);
        const inactive = ['Cancelled', 'No_Show'].includes(order.status);
        const done = order.status === 'Completed';
        return <article className="panel order-card" key={order.id}>
          <div className="order-top"><div><h3>{order.id}</h3><p>{destinationName(order.fulfillment)} · {order.fulfillment.slot}</p></div><Badge tone={inactive ? 'red' : done ? 'green' : 'orange'}>{ORDER_LABELS[order.status]}</Badge></div>
          <div className="order-overview"><div><strong>{money(order.subtotal + order.fee)}</strong><p>{paymentName(order.payment, order.fulfillment.mode)} · {order.paymentState === 'due' ? 'Amount due' : order.paymentState === 'simulated-refunded' ? 'Refund simulated' : 'Simulated paid'}</p><ul className="tracking">{order.history.map(change => <Step key={change.status} complete><strong>{ORDER_LABELS[change.status]}</strong><small>{time(change.at)}</small></Step>)}{!done && !inactive && <Step complete={false}>Handover pending</Step>}</ul></div>
            {!inactive && <div className="qr-tile"><QRCodeSVG value={order.token} size={104} title={`Handover pass for ${order.id}`} /><strong>{done ? 'Pass consumed' : order.fulfillment.mode === 'hub' ? 'Pickup pass' : 'Delivery pass'}</strong><button className="text-button micro" onClick={() => void navigator.clipboard?.writeText(order.token).catch(() => undefined)}>Copy code</button><code>{order.token}</code></div>}
          </div>
          <ul className="order-items">{order.lines.map(line => <li key={offerKey(line.offer)}>{line.qty} × {line.name} · {portion(line.gramsEach)}</li>)}</ul>
          {claims.map(entry => <div className="callout mint" key={entry.id}><CircleCheck size={16} /> {entry.id} · {entry.state}{entry.refund > 0 ? ` · ${money(entry.refund)}` : ''}</div>)}
          {done && <button className="btn secondary" onClick={() => setClaim(order.id)}>Report a quality issue</button>}
        </article>;
      })}</div>
    </section>}

    {bundle && <BundleDrawer state={state} id={bundle} close={() => setBundle(undefined)} add={() => { if (add({ kind: 'bundle', bundleId: bundle }).ok) setBundle(undefined); }} />}
    {checkout && <Checkout state={state} mutate={mutate} hold={hold} initialMode={delivery ? 'home' : 'hub'} close={() => setCheckout(false)} confirmed={() => { setCheckout(false); setView('orders'); }} />}
    {showClaim && <BuyerClaim order={showClaim} state={state} mutate={mutate} close={() => setClaim(undefined)} />}
  </>;
}

function BundleCard({ state, id, inspect, add }: { state: Demo; id: BundleId; inspect: () => void; add: () => void }) {
  const bundle = BUNDLES[id];
  const unavailable = bundle.ingredients.some(part => cropAvailable(state, part.crop) < part.grams);
  const candidateLots = state.batches.filter(lot => lot.grade === 'A' && available(lot, state.orders) > 0 && bundle.ingredients.some(part => lot.crop === part.crop));
  const oldest = candidateLots.slice().sort((a, b) => a.harvestAt - b.harvestAt)[0];
  const earliestUse = candidateLots.slice().sort((a, b) => (a.harvestAt - b.harvestAt) + (CROPS[a.crop].shelfHours - CROPS[b.crop].shelfHours) * 3600000)[0];
  return <article className="product-card">
    <button className="product-image-button" aria-label={`View ${bundle.name} bill of materials`} onClick={inspect}><ProduceImage image={bundle.img} alt={`${bundle.name} vegetables`} className="product-image" /><span className="image-label">Produce-only</span></button>
    <div className="product-info"><h3>{bundle.name} Kit</h3><p>{bundle.description}</p><div className="badge-row"><Badge tone="green">Grade A spec</Badge><Badge>Ready-to-Cook</Badge>{oldest && <Badge><Clock3 size={12} /> {oldest.harvestAt > state.now ? 'Planned' : 'Harvest'} {time(oldest.harvestAt)}</Badge>}</div>
      {earliestUse && <p className="life">Intact produce estimate: {estimatedLife(earliestUse, state.now)}. Use cut portions on pickup day in the demo.</p>}
      <button className="text-button recipe-link" onClick={inspect}>View ingredients <ArrowRight size={14} /></button>
      <div className="product-bottom"><strong>{money(bundle.price)} <small>/ kit</small></strong><button className="btn compact primary" aria-label={`Add ${bundle.name} kit`} onClick={add} disabled={unavailable || state.cutoff}><Plus size={16} /> Add</button></div>
    </div>
  </article>;
}

function ProduceCard({ lot, state, add, onSuki }: { lot: Batch; state: Demo; add: (grams: number) => void; onSuki: () => void }) {
  const [grams, setGrams] = useState<number>(250);
  const crop = CROPS[lot.crop];
  const stock = available(lot, state.orders);
  const followed = state.follows.includes(lot.farmer);
  const grower = FARMERS[lot.farmer];
  return <article className="product-card">
    <div className="product-image-wrap"><ProduceImage image={crop.img} alt={crop.english} fallback={crop.icon} className="product-image" /><Badge tone={lot.grade === 'A' ? 'green' : 'orange'}>Grade {lot.grade}</Badge><button aria-label={`${followed ? 'Unfollow' : 'Follow'} ${grower.name}`} aria-pressed={followed} className="heart-button" onClick={onSuki}><Heart size={17} fill={followed ? 'currentColor' : 'none'} /></button></div>
    <div className="product-info"><div className="flex items-baseline justify-between gap-1"><h3>{crop.name}</h3><span className="micro">{lot.id}</span></div><p>{grower.municipality}, {grower.province} · {crop.english}</p>
      <div className="badge-row"><Badge><Clock3 size={12} /> {lot.harvestAt > state.now ? 'Planned' : 'Harvested'} {time(lot.harvestAt)}</Badge><Badge>{lot.ripeness}</Badge></div>
      <p className="life">{estimatedLife(lot, state.now)} · {kg(stock)} available</p>
      <div className="portion-row" aria-label={`${crop.name} portion`}>{PORTIONS.map(size => <button key={size} onClick={() => setGrams(size)} aria-pressed={grams === size}>{portion(size)}</button>)}</div>
      <div className="product-bottom"><strong>{money(Math.round(lot.retail * grams / 1000))} <small>/ {portion(grams)}</small></strong><button className="btn compact primary" aria-label={`Add ${portion(grams)} ${crop.name} from ${lot.id}`} onClick={() => add(grams)} disabled={grams > stock || state.cutoff}><Plus size={16} /> Add</button></div>
    </div>
  </article>;
}

function BundleDrawer({ id, state, close, add }: { id: BundleId; state: Demo; close: () => void; add: () => void }) {
  const bundle = BUNDLES[id];
  const squash = cutTally(state)[0];
  return <Drawer title={`${bundle.name} kit`} detail="Exact produce portions and packing plan" close={close}>
    <ProduceImage image={bundle.img} alt={`${bundle.name} kit ingredients`} className="drawer-photo" />
    <dl className="recipe-list">{bundle.ingredients.map(part => <div key={part.crop}><dt>{CROPS[part.crop].name}{'cut' in part && part.cut && <Badge>Portioned</Badge>}</dt><dd>{portion(part.grams)}</dd></div>)}</dl>
    <div className="callout mint block-callout"><strong>Produce-only kit</strong><p>Buy separately: {bundle.separately}</p></div>
    <div className="callout orange block-callout"><strong>How fractions are packed</strong><p>We weigh portions, so “half a kalabasa” is a guide. In the packing fixture, 18 Pinakbet and 12 Ginataan kits use 6.9 kg. Three 200 g solo-cut orders use the last 600 g from five squash. Edible surplus is 0 g and 1.5 kg of peel and seeds is recorded separately.</p><p>This cycle’s confirmed squash cut demand: {kg(squash.required)}. Cutting happens at an approved packing site during the proposed pilot.</p></div>
    <button className="btn primary full" onClick={add} disabled={state.cutoff || bundle.ingredients.some(part => cropAvailable(state, part.crop) < part.grams)}><ShoppingBasket size={18} /> Add kit · {money(bundle.price)}</button>
  </Drawer>;
}

function Comparison({ state, home, value }: { state: Demo; home: boolean; value: number }) {
  const quotes = useMemo(() => comparison(cartQuote(state), home, value), [state, home, value]);
  const lowest = Math.min(...quotes.map(quote => quote.total));
  return <div className="compare-grid">{quotes.map((quote, index) => {
    const Icon = [Leaf, Truck, Store][index];
    return <article className={`compare-card${quote.id === 'farm' ? ' compare-farm' : ''}`} key={quote.id}><div className="comparison-card-top"><Icon size={21} />{quote.total === lowest && <Badge tone="green">Lowest cash total</Badge>}</div><h3>{quote.name}</h3><p>{quote.service}</p><dl><div><dt>Produce and pack sizes</dt><dd>{money(quote.produce)}</dd></div><div><dt>Pickup / delivery</dt><dd>{money(quote.fulfillment)}</dd></div><div><dt>Travel / app fees</dt><dd>{money(quote.travel + quote.fees)}</dd></div></dl><div className="compare-result"><span>Cash total</span><strong>{money(quote.total)}</strong></div><div className="compare-time"><Clock3 size={15} /> {quote.minutes} min active{quote.extra > 0 && ` · ${portion(quote.extra)} extra`}</div>{value > 0 && <div className="compare-time"><Wallet size={15} /> With time: {money(quote.adjusted)}</div>}</article>;
  })}</div>;
}

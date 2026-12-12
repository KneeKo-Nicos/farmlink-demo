'use client';

import { useEffect, useRef, useState } from 'react';
import { AlertCircle, ArrowRight, CircleCheck, FlaskConical, Leaf, PackageCheck, RotateCcw, Sprout, Store } from 'lucide-react';
import { type Demo, type Result, type Role, type Scenario, makeDemo } from '../lib/demo';
import Buyer from './buyer';
import Farmer from './farmer';
import Operations from './operations';
import { Drawer } from './ui';

export type Mutate = (action: (state: Demo) => Result) => Result;
const STORAGE_KEY = 'farmlink.prototype.v1';
const roles = [
  { id: 'buyer', title: 'Buyer', label: 'Buyer marketplace', icon: Store },
  { id: 'farmer', title: 'Farmer', label: 'Farmer portal', icon: Sprout },
  { id: 'ops', title: 'Hub & QC', label: 'Hub and quality control', icon: PackageCheck },
] as const;

const scenarios = [
  { id: 'market', title: 'Marketplace walkthrough', text: 'Start with a fresh catalog and make a new order through QC and pickup.' },
  { id: 'packing', title: 'Saturday packing fixture', text: 'Load 18 Pinakbet, 12 Ginataan, and 3 solo-cut orders for the mass balance.' },
  { id: 'race', title: 'Limited-stock fixture', text: 'Use a single 500 g sitaw lot to test demand from loose and recipe items.' },
] as const;

function parseState(raw: string | null): Demo | undefined {
  if (!raw) return;
  try {
    const data: unknown = JSON.parse(raw);
    if (data && typeof data === 'object' && 'schema' in data && data.schema === 1 && 'batches' in data && Array.isArray(data.batches) && 'orders' in data && Array.isArray(data.orders) && 'cart' in data && Array.isArray(data.cart)) return data as Demo;
  } catch { return; }
}

export default function DemoApp() {
  const [state, setState] = useState<Demo>(() => makeDemo());
  const current = useRef(state);
  const [role, setRole] = useState<Role>('buyer');
  const [activeReset, setActiveReset] = useState(false);
  const [session, setSession] = useState(0);
  const [storageError, setStorageError] = useState(false);
  const [notice, setNotice] = useState<{ text: string; ok: boolean; n: number }>();
  const noticeCount = useRef(0);

  useEffect(() => {
    function adopt(raw: string | null) {
      const next = parseState(raw);
      if (next) {
        current.current = next;
        setState(next);
      }
    }
    try { adopt(localStorage.getItem(STORAGE_KEY)); } catch { setStorageError(true); }
    function onStorage(event: StorageEvent) { if (event.key === STORAGE_KEY) adopt(event.newValue); }
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(() => setNotice(undefined), 5500);
    return () => window.clearTimeout(timeout);
  }, [notice]);

  function commit(next: Demo) {
    current.current = next;
    setState(next);
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); setStorageError(false); }
    catch { setStorageError(true); }
  }

  const mutate: Mutate = action => {
    const result = action(current.current);
    if (result.ok) commit(result.state);
    setNotice({ text: result.message, ok: result.ok, n: ++noticeCount.current });
    return result;
  };

  function switchRole(next: Role) {
    setRole(next);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function reset(scenario: Scenario) {
    commit(makeDemo(scenario));
    setSession(value => value + 1);
    setActiveReset(false);
    switchRole(scenario === 'packing' ? 'ops' : 'buyer');
    setNotice({ text: 'Demo data reset for this scenario.', ok: true, n: ++noticeCount.current });
  }

  return <>
    <header className="site-header">
      <div className="header-inner">
        <button className="brand" onClick={() => switchRole('buyer')} aria-label="FarmLink marketplace">
          <span className="brand-mark"><Leaf size={22} /></span><span>Farm<span className="brand-accent">Link</span></span>
        </button>
        <nav aria-label="Demo roles" className="role-nav">
          {roles.map(({ id, title, label, icon: Icon }) => <button key={id} onClick={() => switchRole(id)} aria-label={label} aria-pressed={role === id}><Icon size={17} /><span>{title}</span></button>)}
        </nav>
        <button type="button" className="reset-button" onClick={() => setActiveReset(true)} aria-label="Reset Demo Data"><RotateCcw size={16} /><span>Reset demo data</span></button>
      </div>
    </header>
    <main className="shell" id="main-content">
      {storageError && <div className="callout orange" role="status">Browser storage is unavailable. Changes last until this page is refreshed.</div>}
      {role === 'buyer' && <Buyer key={session} state={state} mutate={mutate} />}
      {role === 'farmer' && <Farmer key={session} state={state} mutate={mutate} />}
      {role === 'ops' && <Operations key={session} state={state} mutate={mutate} />}
    </main>
    <footer className="site-footer"><div className="footer-inner"><span><FlaskConical size={16} /> ENGTREP Group 8 Prototype · Simulated growers, transactions and fulfillment</span><span>Local Food, Brighter Future</span></div></footer>
    {activeReset && <Drawer title="Reset demo data" detail="Choose a starting point. The current browser’s demo orders, batches and claims will be replaced." close={() => setActiveReset(false)}>
      <div className="stack">{scenarios.map(scenario => <button className="scenario-button" key={scenario.id} onClick={() => reset(scenario.id)}><span><b>{scenario.title}</b><small>{scenario.text}</small></span><ArrowRight size={20} /></button>)}</div>
    </Drawer>}
    {notice && <div key={notice.n} className={`toast ${notice.ok ? '' : 'toast-error'}`} role={notice.ok ? 'status' : 'alert'}>{notice.ok ? <CircleCheck size={19} /> : <AlertCircle size={19} />}<span>{notice.text}</span></div>}
  </>;
}

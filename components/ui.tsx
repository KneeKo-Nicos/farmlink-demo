'use client';

import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { Check, ChevronRight, Leaf, Package, X } from 'lucide-react';
import { photoPath } from '../lib/demo';

export function SectionTitle({ title, detail, action }: { title: string; detail?: string; action?: ReactNode }) {
  return <div className="section-title"><div><h2>{title}</h2>{detail && <p>{detail}</p>}</div>{action}</div>;
}

export function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'green' | 'orange' | 'red' }) {
  return <span className={`badge badge-${tone}`}>{children}</span>;
}

export function Empty({ children, detail }: { children: ReactNode; detail?: string }) {
  return <div className="empty"><Package size={25} /><strong>{children}</strong>{detail && <p>{detail}</p>}</div>;
}

export function Drawer({ title, detail, close, children, wide = false }: { title: string; detail?: string; close: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return <dialog ref={ref} className={`drawer${wide ? ' drawer-wide' : ''}`} aria-label={title} onCancel={event => { event.preventDefault(); close(); }}>
    <div className="drawer-inner">
      <div className="drawer-header"><div><h2>{title}</h2>{detail && <p>{detail}</p>}</div><button type="button" className="icon-button" aria-label="Close" onClick={close}><X size={20} /></button></div>
      {children}
    </div>
  </dialog>;
}

export function ProduceImage({ image, alt, fallback = '🌿', className = '' }: { image: string; alt: string; fallback?: string; className?: string }) {
  return image
    ? <img className={className} src={photoPath(image)} alt={alt} draggable={false} />
    : <div className={`produce-fallback ${className}`} aria-label={alt} role="img"><span aria-hidden="true">{fallback}</span><Leaf aria-hidden="true" size={80} /></div>;
}

export function Step({ complete, children }: { complete: boolean; children: ReactNode }) {
  return <li className={`step${complete ? ' step-done' : ''}`}><span>{complete ? <Check size={13} /> : <ChevronRight size={13} />}</span>{children}</li>;
}

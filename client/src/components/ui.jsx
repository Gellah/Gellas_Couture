import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Loader2, X, Inbox, Check, ChevronLeft, ChevronRight, ImagePlus } from 'lucide-react';
import { label, date, STAGES, FIELDS } from '../lib/format';
import { useUI } from '../lib/context';

export const Spinner = ({ full }) => (
  <div className={`grid place-items-center ${full ? 'min-h-screen' : 'py-20'}`}>
    <div className="flex flex-col items-center gap-3 text-gold">
      <Loader2 className="h-6 w-6 animate-spin" />
      <span className="font-display text-lg italic">Gella's Couture</span>
    </div>
  </div>
);
export const Load = ({ q, children }) => {
  if (!q.data && q.error) return <div className="card text-center"><p className="text-sm text-red-300">{q.error}</p><button className="btn-line mt-4" onClick={q.reload}>Try again</button></div>;
  if (!q.data) return <Spinner />;
  return children(q.data);
};
export const Empty = ({ icon: Icon = Inbox, title, hint, children }) => (
  <div className="flex flex-col items-center rounded-2xl border border-dashed border-line px-6 py-14 text-center">
    <Icon className="h-8 w-8 text-gold/70" strokeWidth={1.2} />
    <h3 className="mt-4 text-2xl">{title}</h3>
    {hint && <p className="mt-1 max-w-sm text-sm text-mute">{hint}</p>}
    {children && <div className="mt-5">{children}</div>}
  </div>
);
const tones = {
  green: 'bg-emerald-950 text-emerald-300 border-emerald-900', amber: 'bg-amber-950 text-amber-300 border-amber-900',
  red: 'bg-red-950 text-red-300 border-red-900', gold: 'bg-gold/10 text-gold border-gold/30',
};
const toneOf = { active: 'gold', on_hold: 'amber', completed: 'green', cancelled: 'red', paid: 'green', partial: 'amber', unpaid: 'red', unpriced: 'gold', pending: 'amber', verified: 'green', rejected: 'red', approved: 'green', declined: 'red', submitted: 'gold', under_review: 'amber', changes_requested: 'amber', inactive: 'red', unverified: 'amber' };
export const Badge = ({ value, children }) => (
  <span className={`inline-block whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] ${tones[toneOf[value] || 'gold']}`}>{children || label(value)}</span>
);
export const Head = ({ title, sub, children }) => (
  <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
    <div><h1 className="text-3xl sm:text-4xl">{title}</h1>{sub && <p className="mt-1 text-sm text-mute">{sub}</p>}</div>
    {children && <div className="flex flex-wrap gap-2">{children}</div>}
  </div>
);
export function Modal({ title, onClose, children, wide }) {
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 sm:items-center sm:p-4">
      <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} role="dialog" aria-label={title}
        className={`max-h-[92dvh] w-full overflow-y-auto rounded-t-2xl border border-line bg-coal p-6 sm:rounded-2xl ${wide ? 'sm:max-w-2xl' : 'sm:max-w-lg'}`}>
        <div className="mb-5 flex items-center justify-between"><h2 className="text-2xl">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="text-mute hover:text-gold"><X className="h-5 w-5" /></button></div>
        {children}
      </motion.div>
    </div>
  );
}
export const Field = ({ label: text, children, className = '' }) => (
  <label className={`block ${className}`}><span className="label">{text}</span>{children}</label>
);
export const Select = ({ options, ...p }) => (
  <select className="input" {...p}>{options.map((o) => { const [v, t] = Array.isArray(o) ? o : [o, label(o)]; return <option key={v} value={v}>{t}</option>; })}</select>
);
export const Pager = ({ data, page, setPage }) => data.pages > 1 && (
  <div className="mt-4 flex items-center justify-end gap-3 text-xs text-mute">
    <button className="btn-line btn-sm" disabled={page <= 1} onClick={() => setPage(page - 1)} aria-label="Previous page"><ChevronLeft className="h-4 w-4" /></button>
    Page {page} of {data.pages}
    <button className="btn-line btn-sm" disabled={page >= data.pages} onClick={() => setPage(page + 1)} aria-label="Next page"><ChevronRight className="h-4 w-4" /></button>
  </div>
);
export function Table({ cols, rows, empty = 'Nothing here yet' }) {
  if (!rows.length) return <Empty title={empty} />;
  return (
    <div className="overflow-x-auto rounded-2xl border border-line bg-coal">
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead><tr className="border-b border-line">{cols.map((c) => <th key={c[0]} className="px-4 py-3 text-[11px] font-normal uppercase tracking-[0.14em] text-mute">{c[0]}</th>)}</tr></thead>
        <tbody>{rows.map((r) => <tr key={r._id} className="border-b border-line/60 last:border-0 hover:bg-char/60">{cols.map((c) => <td key={c[0]} className="px-4 py-3 align-middle">{c[1](r)}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

export function Timeline({ stage, updates = [], estimated, updatedAt, cancelled }) {
  const at = STAGES.indexOf(stage);
  const done = stage === 'Delivered';
  return (
    <div>
      <div className="mb-6 grid grid-cols-2 gap-3 text-sm">
        <div className="rounded-xl bg-char p-3"><div className="label !mb-1">Last update</div>{date(updatedAt)}</div>
        <div className="rounded-xl bg-char p-3"><div className="label !mb-1">Estimated completion</div>{date(estimated)}</div>
      </div>
      {cancelled && <p className="mb-5 rounded-xl border border-red-900 bg-red-950 p-3 text-sm text-red-300">This order was cancelled.</p>}
      <ol>
        {STAGES.map((s, i) => {
          const state = i < at || done ? 'done' : i === at ? 'now' : 'next';
          const notes = updates.filter((u) => u.stage === s && (u.note || u.delay));
          return (
            <motion.li key={s} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.04 }} className="relative flex gap-4 pb-6 last:pb-0">
              {i < STAGES.length - 1 && <span className={`absolute left-[15px] top-8 bottom-0 w-px ${state === 'done' ? 'bg-gold' : 'bg-line'}`} />}
              <span className={`relative grid h-8 w-8 shrink-0 place-items-center rounded-full border text-xs ${state === 'done' ? 'border-gold bg-gold text-ink' : state === 'now' ? 'border-gold text-gold ring-4 ring-gold/15' : 'border-line text-mute'}`}>
                {state === 'done' ? <Check className="h-4 w-4" /> : i + 1}
              </span>
              <div className="pt-1">
                <div className={state === 'next' ? 'text-mute' : ''}>{s} {state === 'now' && !cancelled && <Badge>Current stage</Badge>}</div>
                {notes.map((u, j) => (
                  <div key={u._id || j} className="mt-1.5 text-xs text-mute">
                    {date(u.createdAt)}{u.visibleToCustomer === false && ' · internal'}{u.note && `: ${u.note}`}
                    {u.delay && <span className="mt-0.5 block text-amber-300">Delay: {u.delay}</span>}
                  </div>
                ))}
              </div>
            </motion.li>
          );
        })}
      </ol>
    </div>
  );
}

export function MeasurementValues({ m }) {
  if (!m) return <p className="text-sm text-mute">No measurements recorded.</p>;
  return (
    <div>
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {FIELDS[m.category].filter((k) => m.values?.[k] != null).map((k) => (
          <div key={k} className="rounded-xl bg-char px-3 py-2"><dt className="text-[11px] text-mute">{label(k)}</dt>
            <dd className="font-display text-xl">{m.values[k]} <span className="text-xs text-gold">{k === 'age' ? 'yrs' : m.unit}</span></dd></div>
        ))}
      </dl>
      {m.other && <p className="mt-3 text-sm text-mute">Other: {m.other}</p>}
    </div>
  );
}

/* ---------- design brief (shared by the order forms and order pages) ---------- */
export const DESIGN_KEYS = ['description', 'fabric', 'colours', 'instructions', 'otherDetails'];
export const designState = (o = {}) => ({ ...Object.fromEntries(DESIGN_KEYS.map((k) => [k, o[k] || ''])), links: (o.links || []).join('\n') });

export function DesignFields({ f, setF }) {
  const bind = (k) => ({ className: 'input', value: f[k] || '', onChange: (e) => setF({ ...f, [k]: e.target.value }) });
  return (
    <>
      <Field label="Describe the style you want" className="sm:col-span-2"><textarea rows="3" placeholder="Neckline, sleeves, length, fit, occasion…" {...bind('description')} /></Field>
      <Field label="Fabric preference"><input {...bind('fabric')} /></Field>
      <Field label="Colour preference"><input {...bind('colours')} /></Field>
      <Field label="Special instructions" className="sm:col-span-2"><textarea rows="2" {...bind('instructions')} /></Field>
      <Field label="Links to designs online (one per line)" className="sm:col-span-2"><textarea rows="2" placeholder="https://" {...bind('links')} /></Field>
      <Field label="Other details" className="sm:col-span-2"><textarea rows="2" {...bind('otherDetails')} /></Field>
    </>
  );
}

export function ImagePicker({ files, setFiles, max = 6, text = 'Add photos', hint }) {
  const { toast } = useUI();
  const urls = useMemo(() => files.map((x) => URL.createObjectURL(x)), [files]);
  useEffect(() => () => urls.forEach((u) => URL.revokeObjectURL(u)), [urls]);
  const pick = (e) => {
    const next = [...files, ...e.target.files];
    if (next.length > max) toast(`You can attach up to ${max} images`, 'error');
    setFiles(next.slice(0, max)); e.target.value = '';
  };
  return (
    <div>
      <label className="btn-line cursor-pointer"><ImagePlus className="h-4 w-4" />{text}<input type="file" hidden multiple accept="image/jpeg,image/png,image/webp" onChange={pick} /></label>
      <span className="ml-3 text-xs text-mute">{hint || `Up to ${max}, 5 MB each (JPG, PNG or WEBP)`}</span>
      {files.length > 0 && <ul className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">{files.map((x, i) => (
        <li key={i} className="relative"><img src={urls[i]} alt={x.name} className="aspect-square w-full rounded-xl object-cover" />
          <button type="button" aria-label={`Remove ${x.name}`} className="absolute right-1 top-1 grid h-6 w-6 place-items-center rounded-full bg-black/70 text-white" onClick={() => setFiles(files.filter((_, j) => j !== i))}><X className="h-3.5 w-3.5" /></button></li>))}</ul>}
    </div>
  );
}

export function DesignBody({ s }) {
  const rows = [['description', 'Description'], ['fabric', 'Fabric'], ['colours', 'Colours'], ['instructions', 'Instructions'], ['otherDetails', 'Other details']].filter(([k]) => s[k]);
  if (!s.images?.length && !rows.length && !s.links?.length) return <p className="text-sm text-mute">No design details were added to this order.</p>;
  return (
    <div className="space-y-2 text-sm">
      {s.images?.length > 0 && <div className="grid grid-cols-3 gap-2">{s.images.map((i) => <a key={i.url} href={i.url} target="_blank" rel="noreferrer"><img src={i.url} alt={i.originalName || 'Reference'} className="aspect-square w-full rounded-xl object-cover" /></a>)}</div>}
      {rows.map(([k, t]) => <p key={k}><span className="text-mute">{t}: </span>{s[k]}</p>)}
      {s.links?.map((l) => <a key={l} href={l} target="_blank" rel="noreferrer noopener" className="link block break-all text-xs">{l}</a>)}
    </div>
  );
}

export function Lightbox({ items, index, onClose, onIndex }) {
  const it = items[index];
  useEffect(() => {
    const k = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') onIndex((index + 1) % items.length);
      if (e.key === 'ArrowLeft') onIndex((index - 1 + items.length) % items.length);
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [index, items.length, onClose, onIndex]);
  if (!it) return null;
  return (
    <div className="fixed inset-0 z-[60] flex flex-col items-center justify-center bg-black/90 p-4" role="dialog" aria-label={it.title} onClick={onClose}>
      <button aria-label="Close" className="absolute right-4 top-4 text-white" onClick={onClose}><X className="h-6 w-6" /></button>
      {items.length > 1 && <>
        <button aria-label="Previous photo" className="absolute left-3 top-1/2 text-white" onClick={(e) => { e.stopPropagation(); onIndex((index - 1 + items.length) % items.length); }}><ChevronLeft className="h-8 w-8" /></button>
        <button aria-label="Next photo" className="absolute right-3 top-1/2 text-white" onClick={(e) => { e.stopPropagation(); onIndex((index + 1) % items.length); }}><ChevronRight className="h-8 w-8" /></button></>}
      <img src={it.image?.url} alt={it.title} className="max-h-[80dvh] max-w-full rounded-lg object-contain" onClick={(e) => e.stopPropagation()} />
      <div className="mt-3 text-center text-white" onClick={(e) => e.stopPropagation()}><div className="font-display text-2xl">{it.title}</div>{it.description && <p className="text-sm text-white/70">{it.description}</p>}</div>
    </div>
  );
}

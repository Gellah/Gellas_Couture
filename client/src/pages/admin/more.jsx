import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Trash2, Images, History as HistoryIcon } from 'lucide-react';
import { api } from '../../lib/api';
import { useData, useUI } from '../../lib/context';
import { Badge, Empty, Field, Head, ImagePicker, Lightbox, Load, Modal, Pager, Select, Table } from '../../components/ui';
import { CATEGORIES, PERMISSIONS, date, dateTime, inputDate, label, money } from '../../lib/format';
import { SlotPicker } from '../customer';

const who = (x) => x.customer ? <span>{x.customer.fullName}<span className="block text-xs text-mute">{x.customer.customerId}</span></span> : '—';
function Filter({ value, onChange, options, all }) {
  return <div className="mb-4 max-w-xs"><Select aria-label={all} value={value} onChange={(e) => onChange(e.target.value)} options={[['', all], ...options]} /></div>;
}

export function Measurements() {
  const [verified, setVerified] = useState('');
  const [page, setPage] = useState(1);
  const q = useData(`/admin/measurements?verified=${verified}&page=${page}`);
  return (
    <>
      <Head title="Measurements" sub="Current measurements for every customer. Open a row to edit, verify or see history." />
      <Filter all="All measurements" value={verified} onChange={(v) => { setVerified(v); setPage(1); }} options={[['false', 'Awaiting verification'], ['true', 'Verified']]} />
      <Load q={q}>{(d) => <><Table empty="No measurements found" rows={d.items} cols={[['Customer', who], ['Category', (m) => label(m.category)], ['Unit', (m) => m.unit], ['Updated', (m) => date(m.updatedAt)], ['Status', (m) => <Badge value={m.verified ? 'verified' : 'unverified'} />], ['', (m) => m.customer && <Link className="btn-line btn-sm" to={`/admin/customers/${m.customer._id}`}>Open customer</Link>]]} /><Pager data={d} page={page} setPage={setPage} /></>}</Load>
    </>
  );
}

export function PaymentActions({ p, onDone }) {
  const { confirm, run } = useUI();
  const go = async (action) => {
    const verify = action === 'verify';
    if (await confirm({ title: verify ? 'Confirm you received this payment?' : p.status === 'verified' ? 'Void this payment?' : 'Reject this payment?', message: verify ? `Check that ${money(p.amount)} has actually reached you. It will count towards the order balance.` : `${money(p.amount)} will not count towards the order balance, and the customer will be notified.`, action: verify ? 'Yes, verify' : p.status === 'verified' ? 'Void' : 'Reject', danger: !verify }))
      if (await run(() => api(`/admin/payments/${p._id}/${action}`, { method: 'PATCH' }), verify ? 'Payment verified' : 'Payment rejected')) onDone();
  };
  if (p.status === 'rejected') return null;
  const online = p.provider !== 'manual';
  return <span className="flex items-center gap-2">{online && p.status === 'pending' && <span className="text-xs text-mute">Awaiting Paystack</span>}{p.status === 'pending' && !online && <button className="btn-gold btn-sm" onClick={() => go('verify')}>Verify</button>}<button className="btn-danger btn-sm" onClick={() => go('reject')}>{p.status === 'verified' ? 'Void' : 'Reject'}</button></span>;
}

export function RecordPayment({ order, onClose, onSaved }) {
  const [f, setF] = useState({ order: order?.orderNumber || '', amount: '', method: 'bank_transfer', type: 'deposit', reference: '', note: '', paidAt: inputDate(new Date()) });
  const { run } = useUI();
  const bind = (k) => ({ className: 'input', value: f[k], onChange: (e) => setF({ ...f, [k]: e.target.value }) });
  return (
    <Modal title="Record a payment" onClose={onClose}>
      <form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); if (await run(() => api('/admin/payments', { method: 'POST', body: f }), 'Payment recorded. Verify it once the money is confirmed')) { onSaved(); onClose(); } }}>
        <Field label="Order ID"><input required placeholder="GC-ORD-2026-0001" {...bind('order')} /></Field>
        <Field label="Amount (₦)"><input required type="number" min="0.01" step="any" {...bind('amount')} /></Field>
        <Field label="Payment type"><Select options={['deposit', 'instalment', 'balance', 'full']} {...bind('type')} /></Field>
        <Field label="Method"><Select options={['bank_transfer', 'cash', 'pos', 'card', 'other']} {...bind('method')} /></Field>
        <Field label="Payment date"><input required type="date" {...bind('paidAt')} /></Field>
        <Field label="Reference (optional)"><input {...bind('reference')} /></Field>
        <Field label="Note (optional)"><textarea rows="2" {...bind('note')} /></Field>
        <div className="flex justify-end gap-3"><button type="button" className="btn-line" onClick={onClose}>Cancel</button><button className="btn-gold">Record payment</button></div>
      </form>
    </Modal>
  );
}

export function Payments() {
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const q = useData(`/admin/payments?status=${status}&page=${page}`);
  const owed = useData('/admin/payments/outstanding');
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const reload = () => { q.reload(); owed.reload(); };
  return (
    <>
      <Head title="Payments" sub="A payment only counts towards a balance after you verify it."><button className="btn-gold" onClick={() => setOpen(true)}><Plus className="h-4 w-4" />Record a payment</button></Head>
      <Filter all="All payments" value={status} onChange={(v) => { setStatus(v); setPage(1); }} options={['pending', 'verified', 'rejected'].map((x) => [x, label(x)])} />
      <Load q={q}>{(d) => <><Table empty="No payments found" rows={d.items} cols={[['Date', (p) => date(p.paidAt)], ['Customer', who], ['Order', (p) => p.order?.orderNumber], ['Amount', (p) => money(p.amount)], ['Method', (p) => <>{label(p.method)}{p.reference && <span className="block text-xs text-mute">{p.reference}</span>}</>], ['Status', (p) => <Badge value={p.status} />], ['', (p) => <PaymentActions p={p} onDone={reload} />]]} /><Pager data={d} page={page} setPage={setPage} /></>}</Load>
      <h2 className="mb-3 mt-10 text-2xl">Outstanding balances {owed.data && <span className="text-gold">· {money(owed.data.total)}</span>}</h2>
      <Load q={owed}>{(d) => <Table empty="No outstanding balances" rows={d.items} cols={[['Order', (o) => <Link className="link whitespace-nowrap" to={`/admin/orders/${o._id}`}>{o.orderNumber}</Link>], ['Customer', who], ['Total', (o) => money(o.totalCost)], ['Paid', (o) => money(o.amountPaid)], ['Balance', (o) => money(o.totalCost - o.amountPaid)], ['Status', (o) => <Badge value={o.paymentStatus} />]]} />}</Load>
      {open && <RecordPayment onClose={close} onSaved={reload} />}
    </>
  );
}

function ManageAppointment({ a, onClose, onSaved }) {
  const [notes, setNotes] = useState(a.adminNotes || '');
  const [slot, setSlot] = useState('');
  const slots = useData('/admin/slots');
  const { run, confirm } = useUI();
  const act = async (path, body, msg) => { if (await run(() => api(`/admin/appointments/${a._id}/${path}`, { method: 'PATCH', body }), msg)) { onSaved(); onClose(); } };
  const status = async (s) => {
    if (['rejected', 'cancelled'].includes(s) && !(await confirm({ title: `Mark as ${s}?`, message: 'The time slot will be released and the customer notified.', danger: true }))) return;
    act('status', { status: s }, `Appointment ${s}`);
  };
  const next = { pending: [['approved', 'Approve'], ['rejected', 'Reject'], ['cancelled', 'Cancel']], approved: [['completed', 'Mark completed'], ['cancelled', 'Cancel']] }[a.status] || [];
  return (
    <Modal title={`${label(a.type)} · ${a.customer?.fullName || ''}`} onClose={onClose}>
      <div className="space-y-6">
        <div className="text-sm"><div className="font-display text-2xl">{dateTime(a.start)}</div><p className="mt-1 text-mute">{a.purpose}{a.notes && ` · ${a.notes}`}</p><div className="mt-2"><Badge value={a.status} /></div></div>
        {next.length > 0 && <div className="flex flex-wrap gap-2">{next.map(([s, t]) => <button key={s} className={['rejected', 'cancelled'].includes(s) ? 'btn-danger btn-sm' : 'btn-gold btn-sm'} onClick={() => status(s)}>{t}</button>)}</div>}
        <div><Field label="Notes (visible to the customer)"><textarea className="input" rows="3" value={notes} onChange={(e) => setNotes(e.target.value)} /></Field><button className="btn-line btn-sm mt-2" onClick={() => act('notes', { adminNotes: notes }, 'Notes saved')}>Save notes</button></div>
        {['pending', 'approved'].includes(a.status) && <div><h3 className="mb-3 text-xl">Reschedule</h3>
          <Load q={slots}>{(d) => <SlotPicker slots={d.items.filter((s) => s.status === 'open')} value={slot} onChange={setSlot} />}</Load>
          <button className="btn-line btn-sm mt-3" disabled={!slot} onClick={() => act('reschedule', { slot }, 'Appointment rescheduled')}>Move to this time</button></div>}
      </div>
    </Modal>
  );
}
export function Appointments() {
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const q = useData(`/admin/appointments?status=${status}&page=${page}`);
  const slots = useData('/admin/slots');
  const [sel, setSel] = useState(null);
  const close = useCallback(() => setSel(null), []);
  const [f, setF] = useState({ start: '', durationMinutes: 60 });
  const { run, confirm } = useUI();
  const reload = () => { q.reload(); slots.reload(); };
  const add = async (e) => {
    e.preventDefault();
    if (await run(() => api('/admin/slots', { method: 'POST', body: { ...f, start: new Date(f.start).toISOString() } }), 'Time slot opened')) { setF({ ...f, start: '' }); slots.reload(); }
  };
  const del = async (s) => {
    if (await confirm({ title: 'Remove this time slot?', message: dateTime(s.start), action: 'Remove', danger: true }))
      if (await run(() => api(`/admin/slots/${s._id}`, { method: 'DELETE' }), 'Slot removed')) slots.reload();
  };
  return (
    <>
      <Head title="Appointments" />
      <Filter all="All requests" value={status} onChange={(v) => { setStatus(v); setPage(1); }} options={['pending', 'approved', 'completed', 'rejected', 'cancelled'].map((x) => [x, label(x)])} />
      <Load q={q}>{(d) => <><Table empty="No appointments found" rows={d.items} cols={[['When', (a) => dateTime(a.start)], ['Customer', who], ['Type', (a) => label(a.type)], ['Status', (a) => <Badge value={a.status} />], ['', (a) => <button className="btn-line btn-sm" onClick={() => setSel(a)}>Manage</button>]]} /><Pager data={d} page={page} setPage={setPage} /></>}</Load>
      <h2 className="mb-3 mt-10 text-2xl">Available dates and time slots</h2>
      <form onSubmit={add} className="card mb-4 grid items-end gap-3 sm:grid-cols-[1fr_10rem_auto]">
        <Field label="Date and time"><input className="input" type="datetime-local" required value={f.start} onChange={(e) => setF({ ...f, start: e.target.value })} /></Field>
        <Field label="Length (minutes)"><input className="input" type="number" min="15" max="480" step="15" required value={f.durationMinutes} onChange={(e) => setF({ ...f, durationMinutes: e.target.value })} /></Field>
        <button className="btn-gold"><Plus className="h-4 w-4" />Open slot</button>
      </form>
      <Load q={slots}>{(d) => <Table empty="No upcoming time slots" rows={d.items} cols={[['Starts', (s) => dateTime(s.start)], ['Ends', (s) => dateTime(s.end)], ['Status', (s) => <Badge value={s.status === 'open' ? 'approved' : 'pending'}>{label(s.status)}</Badge>], ['', (s) => s.status === 'open' && <button className="btn-danger btn-sm" onClick={() => del(s)}>Remove</button>]]} />}</Load>
      {sel && <ManageAppointment a={sel} onClose={close} onSaved={reload} />}
    </>
  );
}

const settingFields = [['tagline', 'Homepage tagline'], ['about', 'About Gella\'s Couture'], ['phone', 'Phone number'], ['email', 'Contact email'], ['address', 'Atelier address'], ['hours', 'Opening hours'], ['whatsapp', 'WhatsApp number (with country code)'], ['instagram', 'Instagram link'], ['facebook', 'Facebook link'], ['tiktok', 'TikTok link']];
const toggle = (run, kind, x, q) => async () => { if (await run(() => api(`/admin/${kind}/${x._id}`, { method: 'PATCH', body: { published: !x.published } }), x.published ? 'Hidden from clients and the website' : 'Published')) q.reload(); };
const remove = (run, confirm, kind, x, q) => async () => {
  if (await confirm({ title: 'Delete this?', message: x.title || `Testimonial from ${x.name}`, action: 'Delete', danger: true }))
    if (await run(() => api(`/admin/${kind}/${x._id}`, { method: 'DELETE' }), 'Deleted')) q.reload();
};

function EditPhoto({ item, onClose, onSaved }) {
  const [f, setF] = useState({ title: item.title || '', category: item.category || '', description: item.description || '' });
  const { run } = useUI();
  const bind = (k) => ({ className: 'input', value: f[k], onChange: (e) => setF({ ...f, [k]: e.target.value }) });
  return (
    <Modal title="Edit photo" onClose={onClose}>
      <form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); if (await run(() => api(`/admin/showcase/${item._id}`, { method: 'PATCH', body: f }), 'Photo updated')) { onSaved(); onClose(); } }}>
        <img src={item.image?.url} alt="" className="h-40 w-full rounded-xl object-cover" />
        <Field label="Title"><input required {...bind('title')} /></Field>
        <Field label="Category"><input {...bind('category')} /></Field>
        <Field label="Description"><textarea rows="2" {...bind('description')} /></Field>
        <div className="flex justify-end gap-3"><button type="button" className="btn-line" onClick={onClose}>Cancel</button><button className="btn-gold">Save</button></div>
      </form>
    </Modal>
  );
}

export function Gallery() {
  const q = useData('/admin/showcase?limit=100');
  const [g, setG] = useState({ title: '', category: '', description: '' });
  const [files, setFiles] = useState([]);
  const [busy, setBusy] = useState(false);
  const [edit, setEdit] = useState(null);
  const [open, setOpen] = useState(null);
  const closeEdit = useCallback(() => setEdit(null), []);
  const closeBox = useCallback(() => setOpen(null), []);
  const { run, confirm } = useUI();
  const bind = (k) => ({ className: 'input', value: g[k], onChange: (e) => setG({ ...g, [k]: e.target.value }) });
  const add = async (e) => {
    e.preventDefault();
    if (!files.length) return;
    setBusy(true);
    const body = new FormData();
    Object.entries(g).forEach(([k, v]) => v && body.append(k, v));
    files.forEach((x) => body.append('images', x));
    if (await run(() => api('/admin/showcase', { method: 'POST', body }), `${files.length} photo${files.length > 1 ? 's' : ''} added to the gallery`)) { setG({ title: '', category: '', description: '' }); setFiles([]); q.reload(); }
    setBusy(false);
  };
  const cats = [...new Set((q.data?.items || []).map((x) => x.category).filter(Boolean))];
  return (
    <>
      <Head title="Gallery" sub="Upload photos of clothes you have sewn. Published photos are visible to your clients and on the homepage." />
      <form className="card mb-8 grid gap-4 sm:grid-cols-2" onSubmit={add}>
        <h3 className="text-2xl sm:col-span-2">Upload new photos</h3>
        <Field label="Title (shared by all photos in this upload)"><input required placeholder="e.g. Emerald lace gown" {...bind('title')} /></Field>
        <Field label="Category"><input list="gallery-cats" placeholder="Bridal, Menswear, Children…" {...bind('category')} /><datalist id="gallery-cats">{cats.map((c) => <option key={c} value={c} />)}</datalist></Field>
        <Field label="Description (optional)" className="sm:col-span-2"><input {...bind('description')} /></Field>
        <div className="sm:col-span-2"><ImagePicker files={files} setFiles={setFiles} max={10} text="Choose photos" /></div>
        <div><button className="btn-gold" disabled={busy || !files.length}>{busy ? 'Uploading…' : `Upload ${files.length || ''} photo${files.length === 1 ? '' : 's'}`.replace('  ', ' ')}</button></div>
      </form>
      <Load q={q}>{(d) => d.items.length ? <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">{d.items.map((x, i) => (
        <div key={x._id} className="overflow-hidden rounded-2xl border border-line bg-coal">
          <button className="block w-full" onClick={() => setOpen(i)} aria-label={`Open ${x.title}`}><img src={x.image?.url} alt={x.title} className={`aspect-[4/5] w-full object-cover ${x.published ? '' : 'opacity-40'}`} /></button>
          <div className="p-3"><div className="flex items-center justify-between gap-2"><div className="truncate text-sm">{x.title}</div>{!x.published && <Badge value="pending">Hidden</Badge>}</div>
            {x.category && <div className="text-xs text-mute">{x.category}</div>}
            <div className="mt-2 flex flex-wrap gap-2"><button className="btn-line btn-sm" onClick={() => setEdit(x)}>Edit</button><button className="btn-line btn-sm" onClick={toggle(run, 'showcase', x, q)}>{x.published ? 'Hide' : 'Publish'}</button><button className="btn-danger btn-sm" onClick={remove(run, confirm, 'showcase', x, q)}><Trash2 className="h-3.5 w-3.5" />Delete</button></div></div></div>))}</div>
        : <Empty icon={Images} title="No photos yet" hint="Upload your first photos above. The first published photo also becomes the homepage hero image." />}</Load>
      {edit && <EditPhoto item={edit} onClose={closeEdit} onSaved={q.reload} />}
      {open !== null && q.data && <Lightbox items={q.data.items} index={open} onClose={closeBox} onIndex={setOpen} />}
    </>
  );
}

export function Website() {
  const s = useData('/public/settings');
  const reviews = useData('/admin/testimonials');
  const [f, setF] = useState(null);
  const [t, setT] = useState({ name: '', quote: '', detail: '' });
  const { run, confirm } = useUI();
  useEffect(() => { if (s.data && !f) setF(Object.fromEntries(settingFields.map(([k]) => [k, s.data.settings[k] || '']))); }, [s.data, f]);
  const addReview = async (e) => {
    e.preventDefault();
    if (await run(() => api('/admin/testimonials', { method: 'POST', body: t }), 'Testimonial added')) { setT({ name: '', quote: '', detail: '' }); reviews.reload(); }
  };
  const bind = (state, set, k) => ({ className: 'input', value: state[k], onChange: (e) => set({ ...state, [k]: e.target.value }) });
  return (
    <>
      <Head title="Website" sub="Contact details and testimonials shown on your public homepage. Photos are managed in Gallery." />
      {f && <form className="card grid gap-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); run(() => api('/admin/settings', { method: 'PUT', body: f }), 'Website details saved'); }}>
        <h3 className="text-2xl sm:col-span-2">Details and contact</h3>
        {settingFields.map(([k, text]) => <Field key={k} label={text} className={k === 'about' ? 'sm:col-span-2' : ''}>{k === 'about' ? <textarea rows="4" {...bind(f, setF, k)} /> : <input {...bind(f, setF, k)} />}</Field>)}
        <div className="sm:col-span-2"><button className="btn-gold">Save details</button></div>
      </form>}
      <h2 className="mb-3 mt-10 text-2xl">Testimonials</h2>
      <form className="card mb-4 space-y-4" onSubmit={addReview}>
        <Field label="Customer name"><input required {...bind(t, setT, 'name')} /></Field>
        <Field label="What they said"><textarea required rows="3" {...bind(t, setT, 'quote')} /></Field>
        <Field label="Detail (optional, e.g. Bridal client)"><input {...bind(t, setT, 'detail')} /></Field>
        <button className="btn-gold">Add testimonial</button>
      </form>
      <Load q={reviews}>{(d) => d.items.length ? <div className="space-y-3">{d.items.map((x) => (
        <div key={x._id} className="card"><p className="text-sm">{x.quote}</p><div className="mt-2 text-xs text-gold">{x.name} {!x.published && <Badge value="pending">Hidden</Badge>}</div><div className="mt-3 flex gap-2"><button className="btn-line btn-sm" onClick={toggle(run, 'testimonials', x, reviews)}>{x.published ? 'Hide' : 'Publish'}</button><button className="btn-danger btn-sm" onClick={remove(run, confirm, 'testimonials', x, reviews)}>Delete</button></div></div>))}</div> : <Empty title="No testimonials yet" />}</Load>
    </>
  );
}

function StaffModal({ staff: s, onClose, onSaved }) {
  const [f, setF] = useState({ name: s?.name || '', email: s?.email || '', password: '', permissions: s?.permissions || [] });
  const { run } = useUI();
  const bind = (k) => ({ className: 'input', value: f[k], onChange: (e) => setF({ ...f, [k]: e.target.value }) });
  const submit = async (e) => {
    e.preventDefault();
    if (await run(() => api(s ? `/admin/staff/${s._id}` : '/admin/staff', { method: s ? 'PATCH' : 'POST', body: s ? { name: f.name, permissions: f.permissions } : f }), s ? 'Staff member updated' : 'Staff member added')) { onSaved(); onClose(); }
  };
  return (
    <Modal title={s ? `Edit ${s.name}` : 'Add a staff member'} onClose={onClose}>
      <form className="space-y-4" onSubmit={submit}>
        <Field label="Name"><input required {...bind('name')} /></Field>
        {!s && <><Field label="Email"><input type="email" required {...bind('email')} /></Field><Field label="Temporary password"><input type="text" required minLength="8" {...bind('password')} /></Field></>}
        <div><span className="label">Can access</span><div className="grid grid-cols-2 gap-2">{PERMISSIONS.map((p) => (
          <label key={p} className="flex items-center gap-2 text-sm"><input type="checkbox" className="accent-[#c9a96e]" checked={f.permissions.includes(p)} onChange={(e) => setF({ ...f, permissions: e.target.checked ? [...f.permissions, p] : f.permissions.filter((x) => x !== p) })} />{label(p)}</label>))}</div></div>
        <div className="flex justify-end gap-3"><button type="button" className="btn-line" onClick={onClose}>Cancel</button><button className="btn-gold">Save</button></div>
      </form>
    </Modal>
  );
}
export function Staff() {
  const q = useData('/admin/staff');
  const [modal, setModal] = useState(null);
  const close = useCallback(() => setModal(null), []);
  const { run, confirm } = useUI();
  const toggle = async (s) => { if (await run(() => api(`/admin/staff/${s._id}`, { method: 'PATCH', body: { isActive: !s.isActive } }), 'Staff member updated')) q.reload(); };
  const del = async (s) => {
    if (await confirm({ title: `Remove ${s.name}?`, message: 'They will lose access immediately.', action: 'Remove', danger: true }))
      if (await run(() => api(`/admin/staff/${s._id}`, { method: 'DELETE' }), 'Staff member removed')) q.reload();
  };
  return (
    <>
      <Head title="Staff" sub="Give team members access to only the parts of the business they need."><button className="btn-gold" onClick={() => setModal({})}><Plus className="h-4 w-4" />Add staff member</button></Head>
      <Load q={q}>{(d) => <Table rows={d.items} cols={[['Name', (s) => <>{s.name}<span className="block text-xs text-mute">{s.email}</span></>], ['Access', (s) => <span className="text-xs">{s.isSuperAdmin ? 'Owner (everything)' : s.permissions.map(label).join(', ') || 'None'}</span>], ['Status', (s) => <Badge value={s.isActive ? 'active' : 'inactive'} />], ['', (s) => !s.isSuperAdmin && <span className="flex gap-2"><button className="btn-line btn-sm" onClick={() => setModal({ staff: s })}>Edit</button><button className="btn-line btn-sm" onClick={() => toggle(s)}>{s.isActive ? 'Deactivate' : 'Reactivate'}</button><button className="btn-danger btn-sm" onClick={() => del(s)}>Remove</button></span>]]} />}</Load>
      {modal && <StaffModal staff={modal.staff} onClose={close} onSaved={q.reload} />}
    </>
  );
}

export function Audit() {
  const [page, setPage] = useState(1);
  const q = useData(`/admin/audit-logs?page=${page}`);
  return (
    <>
      <Head title="Audit log" sub="Important administrative changes: who made them, and when." />
      <Load q={q}>{(d) => d.items.length ? <><Table rows={d.items} cols={[['When', (l) => <span className="whitespace-nowrap text-xs">{dateTime(l.createdAt)}</span>], ['Who', (l) => l.actorName], ['What', (l) => <>{l.summary}{l.changes && Object.keys(l.changes).length > 0 && <details className="mt-1 text-xs text-mute"><summary className="cursor-pointer">Details</summary><pre className="mt-1 max-w-md overflow-x-auto">{JSON.stringify(l.changes, null, 2)}</pre></details>}</>]]} /><Pager data={d} page={page} setPage={setPage} /></>
        : <Empty icon={HistoryIcon} title="No activity yet" />}</Load>
    </>
  );
}

import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Users, UserPlus, ShoppingBag, Scissors, CheckCircle2, Wallet, Banknote, CalendarDays, Plus, Search } from 'lucide-react';
import { api } from '../../lib/api';
import { useAuth, useData, useUI } from '../../lib/context';
import { Badge, DesignBody, DesignFields, Empty, Field, Head, ImagePicker, Load, MeasurementValues, Modal, Pager, Select, Table, Timeline, designState, DESIGN_KEYS } from '../../components/ui';
import { CATEGORIES, STAGES, date, dateTime, inputDate, label, money } from '../../lib/format';
import { History, MeasurementForm } from '../customer';
import { PaymentActions, RecordPayment } from './more';

function Bars({ title, rows }) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <div className="card"><h3 className="mb-4 text-2xl">{title}</h3>
      <div className="space-y-3">{rows.map((r) => (
        <div key={r.name}><div className="mb-1 flex justify-between text-xs"><span className="text-mute">{label(r.name)}</span><span>{r.count}</span></div>
          <div className="h-1.5 overflow-hidden rounded-full bg-char"><div className="h-full rounded-full bg-gold transition-all duration-700" style={{ width: `${(r.count / max) * 100}%` }} /></div></div>))}</div></div>
  );
}

export function Overview() {
  const q = useData('/admin/stats');
  const { can } = useAuth();
  const nav = useNavigate();
  const [term, setTerm] = useState('');
  const meta = { totalCustomers: [Users, 'Total customers'], newRegistrations: [UserPlus, 'New registrations (30 days)'], activeOrders: [ShoppingBag, 'Active orders'], ordersInProduction: [Scissors, 'Orders in production'], completedOrders: [CheckCircle2, 'Completed orders'], pendingPayments: [Wallet, 'Pending payments', money], totalPayments: [Banknote, 'Total recorded payments', money], upcomingAppointments: [CalendarDays, 'Upcoming appointments'] };
  return <Load q={q}>{(d) => (
    <>
      <Head title="Atelier overview" sub="How the business is doing today." />
      {can('customers') && <form className="relative mb-6" onSubmit={(e) => { e.preventDefault(); nav(`/admin/customers?search=${encodeURIComponent(term)}`); }}>
        <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-mute" />
        <input className="input !pl-11" placeholder="Search customers by name, client ID, email or phone, then press Enter" value={term} onChange={(e) => setTerm(e.target.value)} /></form>}
      {Object.keys(d.cards).length ? <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{Object.entries(meta).filter(([k]) => k in d.cards).map(([k, [Icon, t, f]]) => (
        <div key={k} className="card !p-4"><Icon className="h-5 w-5 text-gold" strokeWidth={1.4} /><div className="mt-3 break-words font-display text-2xl sm:text-3xl">{f ? f(d.cards[k]) : d.cards[k]}</div><div className="text-xs text-mute">{t}</div></div>))}</div>
        : <Empty title="Welcome" hint="Use the menu to open the sections you have access to." />}
      {d.cards.paymentsAwaitingVerification > 0 && <Link to="payments" className="mt-4 block rounded-2xl border border-amber-900 bg-amber-950 p-4 text-sm text-amber-200">{d.cards.paymentsAwaitingVerification} payment(s) awaiting verification →</Link>}
      {d.production && <div className="mt-6 grid gap-6 lg:grid-cols-2"><Bars title="Production progress" rows={d.production} /><Bars title="Order status" rows={d.orderStatus} /></div>}
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        {d.recentCustomers && <div className="card"><h3 className="mb-3 text-2xl">Recent registrations</h3>{d.recentCustomers.length ? d.recentCustomers.map((c) => (
          <Link key={c._id} to={`customers/${c._id}`} className="flex justify-between gap-3 border-b border-line py-3 text-sm last:border-0 hover:text-gold"><span className="truncate">{c.fullName}</span><span className="shrink-0 text-xs text-mute">{c.customerId} · {date(c.createdAt)}</span></Link>)) : <p className="text-sm text-mute">No customers yet.</p>}</div>}
        {d.recentOrders && <div className="card"><h3 className="mb-3 text-2xl">Recent orders</h3>{d.recentOrders.length ? d.recentOrders.map((o) => (
          <Link key={o._id} to={`orders/${o._id}`} className="flex items-center justify-between gap-3 border-b border-line py-3 text-sm last:border-0 hover:text-gold"><span className="min-w-0"><span className="block truncate">{o.title}</span><span className="text-xs text-mute">{o.orderNumber} · {o.customer?.fullName}</span></span><Badge value={o.status} /></Link>)) : <p className="text-sm text-mute">No orders yet.</p>}</div>}
      </div>
    </>)}</Load>;
}

/* ---------- customers ---------- */
function CustomerModal({ customer: c, onClose, onSaved }) {
  const [f, setF] = useState({ fullName: c?.fullName || '', email: c?.email || '', phone: c?.phone || '', address: c?.address || '', category: c?.category || 'women', dateOfBirth: inputDate(c?.dateOfBirth), otherInfo: c?.otherInfo || '', adminNotes: c?.adminNotes || '' });
  const [link, setLink] = useState('');
  const { run } = useUI();
  const bind = (k) => ({ className: 'input', value: f[k], onChange: (e) => setF({ ...f, [k]: e.target.value }) });
  const submit = (e) => {
    e.preventDefault();
    run(async () => {
      const d = await api(c ? `/admin/customers/${c._id}` : '/admin/customers', { method: c ? 'PATCH' : 'POST', body: f });
      onSaved();
      if (c) onClose(); else setLink(d.passwordSetupLink);
    }, c ? 'Customer updated' : 'Customer registered');
  };
  return (
    <Modal wide title={c ? 'Edit customer' : 'Register a customer'} onClose={onClose}>
      {link ? <div className="space-y-4"><p className="text-sm">The account is ready. Send the customer this link so they can choose a password. It works once and expires in 7 days.</p><textarea className="input" readOnly rows="3" value={link} onFocus={(e) => e.target.select()} /><button className="btn-gold" onClick={onClose}>Done</button></div> : (
        <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name" className="sm:col-span-2"><input required {...bind('fullName')} /></Field>
          <Field label="Email address"><input type="email" required {...bind('email')} /></Field>
          <Field label="Phone number"><input required {...bind('phone')} /></Field>
          <Field label="Residential address" className="sm:col-span-2"><input required {...bind('address')} /></Field>
          <Field label="Clothing category"><Select options={CATEGORIES} {...bind('category')} /></Field>
          <Field label="Date of birth (optional)"><input type="date" {...bind('dateOfBirth')} /></Field>
          <Field label="Other information" className="sm:col-span-2"><textarea rows="2" {...bind('otherInfo')} /></Field>
          <Field label="Administrative notes (never shown to the customer)" className="sm:col-span-2"><textarea rows="3" {...bind('adminNotes')} /></Field>
          <div className="flex justify-end gap-3 sm:col-span-2"><button type="button" className="btn-line" onClick={onClose}>Cancel</button><button className="btn-gold">{c ? 'Save changes' : 'Register customer'}</button></div>
        </form>)}
    </Modal>
  );
}

export function Customers() {
  const [params] = useSearchParams();
  const [term, setTerm] = useState(params.get('search') || '');
  const [search, setSearch] = useState(term);
  const [f, setF] = useState({ category: '', status: '' });
  const [page, setPage] = useState(1);
  useEffect(() => { const t = setTimeout(() => { setSearch(term); setPage(1); }, 300); return () => clearTimeout(t); }, [term]);
  const q = useData(`/admin/customers?${new URLSearchParams({ search, ...f, page })}`);
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  return (
    <>
      <Head title="Customers"><button className="btn-gold" onClick={() => setOpen(true)}><Plus className="h-4 w-4" />Register a customer</button></Head>
      <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_11rem_11rem]">
        <input className="input" placeholder="Search name, client ID, email or phone" value={term} onChange={(e) => setTerm(e.target.value)} />
        <Select aria-label="Category" value={f.category} onChange={(e) => { setF({ ...f, category: e.target.value }); setPage(1); }} options={[['', 'All categories'], ...CATEGORIES]} />
        <Select aria-label="Status" value={f.status} onChange={(e) => { setF({ ...f, status: e.target.value }); setPage(1); }} options={[['', 'All statuses'], 'active', 'inactive']} />
      </div>
      <Load q={q}>{(d) => <><Table empty="No customers found" rows={d.items} cols={[
        ['Client ID', (c) => <Link className="link whitespace-nowrap" to={c._id}>{c.customerId}</Link>], ['Name', (c) => c.fullName],
        ['Contact', (c) => <span className="text-xs text-mute">{c.email}<br />{c.phone}</span>], ['Category', (c) => label(c.category)],
        ['Status', (c) => <Badge value={c.isActive ? 'active' : 'inactive'} />], ['', (c) => <Link className="btn-line btn-sm whitespace-nowrap" to={c._id}>Open</Link>],
      ]} /><Pager data={d} page={page} setPage={setPage} /></>}</Load>
      {open && <CustomerModal onClose={close} onSaved={q.reload} />}
    </>
  );
}

function CustomerOrders({ id }) {
  const q = useData(`/admin/orders?customer=${id}&limit=100`);
  return <Load q={q}>{(d) => <Table empty="No orders for this customer" rows={d.items} cols={[['Order', (o) => <Link className="link whitespace-nowrap" to={`/admin/orders/${o._id}`}>{o.orderNumber}</Link>], ['Item', (o) => o.title], ['Stage', (o) => o.stage], ['Status', (o) => <Badge value={o.status} />], ['Cost', (o) => money(o.totalCost)], ['Payment', (o) => <Badge value={o.paymentStatus} />]]} />}</Load>;
}
function CustomerPayments({ id }) {
  const q = useData(`/admin/payments?customer=${id}&limit=100`);
  return <Load q={q}>{(d) => <Table empty="No payments for this customer" rows={d.items} cols={[['Date', (p) => date(p.paidAt)], ['Order', (p) => p.order?.orderNumber], ['Amount', (p) => money(p.amount)], ['Method', (p) => label(p.method)], ['Status', (p) => <Badge value={p.status} />], ['', (p) => <PaymentActions p={p} onDone={q.reload} />]]} />}</Load>;
}
function CustomerAppointments({ id }) {
  const q = useData(`/admin/appointments?customer=${id}&limit=100`);
  return <Load q={q}>{(d) => <Table empty="No appointments for this customer" rows={d.items} cols={[['When', (a) => dateTime(a.start)], ['Type', (a) => label(a.type)], ['Purpose', (a) => a.purpose], ['Status', (a) => <Badge value={a.status} />]]} />}</Load>;
}
function CustomerMeasurements({ id }) {
  const q = useData(`/admin/customers/${id}/measurements`);
  const [v, setV] = useState(0);
  const { run } = useUI();
  return <Load q={q}>{(d) => (
    <div className="space-y-6">
      <div className="card">
        {d.measurement && <div className="mb-5 flex flex-wrap items-center gap-3">{d.measurement.verified ? <Badge value="verified">Verified {date(d.measurement.verifiedAt)}</Badge> : <><Badge value="unverified" /><button className="btn-gold btn-sm" onClick={async () => { if (await run(() => api(`/admin/customers/${id}/measurements/verify`, { method: 'PATCH' }), 'Measurements verified')) { q.reload(); setV(v + 1); } }}>Mark as verified</button></>}</div>}
        <MeasurementForm key={d.measurement?.updatedAt || 'new'} initial={d.measurement} onSave={async (body) => { await api(`/admin/customers/${id}/measurements`, { method: 'PUT', body }); await q.reload(); setV(v + 1); }} />
      </div>
      <h3 className="text-2xl">Measurement history</h3>
      <History key={v} path={`/admin/customers/${id}/measurements/history`} />
    </div>)}</Load>;
}

function MessageModal({ customer, onClose }) {
  const [f, setF] = useState({ title: '', message: '' });
  const { run } = useUI();
  return (
    <Modal title={`Message ${customer.fullName}`} onClose={onClose}>
      <form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); if (await run(() => api('/admin/notifications', { method: 'POST', body: { ...f, customer: customer._id } }), 'Notification sent')) onClose(); }}>
        <Field label="Title"><input className="input" required value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
        <Field label="Message"><textarea className="input" required rows="4" value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} /></Field>
        <div className="flex justify-end gap-3"><button type="button" className="btn-line" onClick={onClose}>Cancel</button><button className="btn-gold">Send notification</button></div>
      </form>
    </Modal>
  );
}

export function CustomerDetail() {
  const { id } = useParams();
  const q = useData(`/admin/customers/${id}`);
  const { can } = useAuth();
  const { confirm, run } = useUI();
  const nav = useNavigate();
  const [tab, setTab] = useState('View Profile');
  const [modal, setModal] = useState(null);
  const [link, setLink] = useState('');
  const close = useCallback(() => setModal(null), []);
  const toggle = async (c) => {
    if (await confirm({ title: c.isActive ? 'Deactivate this account?' : 'Reactivate this account?', message: c.isActive ? `${c.fullName} will be signed out and unable to log in until reactivated.` : `${c.fullName} will be able to log in again.`, danger: c.isActive }))
      if (await run(() => api(`/admin/customers/${id}/status`, { method: 'PATCH', body: { isActive: !c.isActive } }), 'Account updated')) q.reload();
  };
  const del = async (c) => {
    if (await confirm({ title: 'Delete this customer?', message: `${c.fullName}'s account, measurements and appointments will be permanently deleted. Customers with orders or payments cannot be deleted.`, action: 'Delete permanently', danger: true }))
      if (await run(() => api(`/admin/customers/${id}`, { method: 'DELETE' }), 'Customer deleted')) nav('/admin/customers');
  };
  const tabs = [['View Profile'], ['Edit Measurements', 'measurements'], ['View Orders', 'orders'], ['View Payments', 'payments'], ['View Appointments', 'appointments']].filter(([, p]) => !p || can(p));
  return <Load q={q}>{({ customer: c }) => (
    <>
      <Head title={c.fullName} sub={`${c.customerId} · client since ${date(c.createdAt)}`}><Badge value={c.isActive ? 'active' : 'inactive'} /></Head>
      <div className="mb-6 flex flex-wrap gap-2">
        {tabs.map(([t]) => <button key={t} onClick={() => setTab(t)} className={`btn btn-sm border ${tab === t ? 'border-gold bg-gold/10 text-gold' : 'border-line text-mute hover:text-ivory'}`}>{t}</button>)}
        <button className="btn-line btn-sm" onClick={() => setModal('edit')}>Edit Information</button>
      </div>
      {tab === 'View Profile' && (
        <div className="grid items-start gap-6 lg:grid-cols-2">
          <div className="card space-y-3 text-sm"><h3 className="text-2xl">Profile</h3>
            {[['Email', c.email], ['Phone', c.phone], ['Address', c.address], ['Category', label(c.category)], ['Date of birth', date(c.dateOfBirth)], ['Other information', c.otherInfo || '—'], ['Administrative notes', c.adminNotes || '—']].map(([k, v]) => <div key={k}><div className="label !mb-0.5">{k}</div><div className="whitespace-pre-line break-words">{v}</div></div>)}</div>
          <div className="card"><h3 className="text-2xl">Account actions</h3>
            <div className="mt-4 flex flex-wrap gap-2">
              {can('notifications') && <button className="btn-line" onClick={() => setModal('message')}>Send notification</button>}
              <button className="btn-line" onClick={() => run(async () => setLink((await api(`/admin/customers/${id}/password-link`, { method: 'POST' })).passwordSetupLink))}>Get password link</button>
              <button className="btn-line" onClick={() => toggle(c)}>{c.isActive ? 'Deactivate' : 'Reactivate'}</button>
              <button className="btn-danger" onClick={() => del(c)}>Delete</button>
            </div>
            {link && <div className="mt-4"><p className="mb-2 text-xs text-mute">Send this to the customer. It works once and expires in 24 hours.</p><textarea className="input" readOnly rows="3" value={link} onFocus={(e) => e.target.select()} /></div>}
          </div>
        </div>)}
      {tab === 'Edit Measurements' && <CustomerMeasurements id={id} />}
      {tab === 'View Orders' && <CustomerOrders id={id} />}
      {tab === 'View Payments' && <CustomerPayments id={id} />}
      {tab === 'View Appointments' && <CustomerAppointments id={id} />}
      {modal === 'edit' && <CustomerModal customer={c} onClose={close} onSaved={q.reload} />}
      {modal === 'message' && <MessageModal customer={c} onClose={close} />}
    </>)}</Load>;
}

/* ---------- orders ---------- */
function OrderModal({ order: o, onClose, onSaved }) {
  const [f, setF] = useState({ customer: '', title: o?.title || '', category: o?.category || 'women', ...designState(o), totalCost: o?.totalCost ?? '', assignedTo: o?.assignedTo || '', estimatedCompletion: inputDate(o?.estimatedCompletion), status: o?.status || 'active', method: o?.delivery?.method || '', address: o?.delivery?.address || '', refreshMeasurements: false });
  const [files, setFiles] = useState([]);
  const { run } = useUI();
  const bind = (k) => ({ className: 'input', value: f[k], onChange: (e) => setF({ ...f, [k]: e.target.value }) });
  const submit = (e) => {
    e.preventDefault();
    run(async () => {
      const { customer, status, method, address, refreshMeasurements, estimatedCompletion, ...rest } = f;
      const body = { ...rest, totalCost: Number(f.totalCost || 0), ...(estimatedCompletion && { estimatedCompletion }) };
      if (o) await api(`/admin/orders/${o._id}`, { method: 'PATCH', body: { ...body, status, refreshMeasurements, delivery: { method, address } } });
      else {
        const form = new FormData();
        Object.entries({ ...body, customer: customer.trim() }).forEach(([k, v]) => v !== '' && v != null && form.append(k, v));
        files.forEach((x) => form.append('images', x));
        await api('/admin/orders', { method: 'POST', body: form });
      }
      onSaved(); onClose();
    }, o ? 'Order updated' : 'Order created');
  };
  return (
    <Modal wide title={o ? 'Edit order' : 'Create an order'} onClose={onClose}>
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        {!o && <Field label="Customer's client ID" className="sm:col-span-2"><input required placeholder="GC-2026-0001" {...bind('customer')} /></Field>}
        <Field label="Title" className="sm:col-span-2"><input required {...bind('title')} /></Field>
        <Field label="Category"><Select options={CATEGORIES} {...bind('category')} /></Field>
        <Field label="Total cost (₦)"><input type="number" min="0" step="any" {...bind('totalCost')} /></Field>
        <Field label="Assigned to"><input placeholder="Tailor or staff member" {...bind('assignedTo')} /></Field>
        <Field label="Estimated completion"><input type="date" {...bind('estimatedCompletion')} /></Field>
        <h3 className="-mb-2 mt-2 text-xl sm:col-span-2">Design details</h3>
        <DesignFields f={f} setF={setF} />
        {!o && <div className="sm:col-span-2"><ImagePicker files={files} setFiles={setFiles} max={6} text="Add style photos" /></div>}
        {o && <>
          <Field label="Order status"><Select options={['active', 'on_hold', 'completed']} {...bind('status')} /></Field>
          <Field label="Delivery method"><input placeholder="Pickup, dispatch rider…" {...bind('method')} /></Field>
          <Field label="Delivery address" className="sm:col-span-2"><input {...bind('address')} /></Field>
          <label className="flex items-center gap-3 text-sm text-mute sm:col-span-2"><input type="checkbox" className="accent-[#c9a96e]" checked={f.refreshMeasurements} onChange={(e) => setF({ ...f, refreshMeasurements: e.target.checked })} />Replace this order's measurements with the customer's latest verified ones</label>
        </>}
        <div className="flex justify-end gap-3 sm:col-span-2"><button type="button" className="btn-line" onClick={onClose}>Cancel</button><button className="btn-gold">{o ? 'Save changes' : 'Create order'}</button></div>
      </form>
    </Modal>
  );
}

export function Orders() {
  const [term, setTerm] = useState('');
  const [search, setSearch] = useState('');
  const [f, setF] = useState({ status: '', stage: '', paymentStatus: '' });
  const [page, setPage] = useState(1);
  useEffect(() => { const t = setTimeout(() => { setSearch(term); setPage(1); }, 300); return () => clearTimeout(t); }, [term]);
  const q = useData(`/admin/orders?${new URLSearchParams({ search, ...f, page })}`);
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const sel = (k, all, opts) => <Select aria-label={all} value={f[k]} onChange={(e) => { setF({ ...f, [k]: e.target.value }); setPage(1); }} options={[['', all], ...opts]} />;
  return (
    <>
      <Head title="Orders"><button className="btn-gold" onClick={() => setOpen(true)}><Plus className="h-4 w-4" />Create an order</button></Head>
      <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <input className="input" placeholder="Search order, item or customer" value={term} onChange={(e) => setTerm(e.target.value)} />
        {sel('status', 'All statuses', ['active', 'on_hold', 'completed', 'cancelled'].map((x) => [x, label(x)]))}
        {sel('stage', 'All stages', STAGES.map((x) => [x, x]))}
        {sel('paymentStatus', 'All payment states', ['unpriced', 'unpaid', 'partial', 'paid'].map((x) => [x, label(x)]))}
      </div>
      <Load q={q}>{(d) => <><Table empty="No orders found" rows={d.items} cols={[
        ['Order', (o) => <Link className="link whitespace-nowrap" to={o._id}>{o.orderNumber}</Link>], ['Item', (o) => o.title], ['Customer', (o) => o.customer?.fullName],
        ['Stage', (o) => o.stage], ['Status', (o) => <Badge value={o.status} />], ['Payment', (o) => <Badge value={o.paymentStatus} />], ['Due', (o) => date(o.estimatedCompletion)],
      ]} /><Pager data={d} page={page} setPage={setPage} /></>}</Load>
      {open && <OrderModal onClose={close} onSaved={q.reload} />}
    </>
  );
}

function ProductionForm({ order, onDone }) {
  const empty = { stage: order.stage, note: '', delay: '', estimatedCompletion: '', visibleToCustomer: true, notifyCustomer: true };
  const [f, setF] = useState(empty);
  const { run } = useUI();
  const bind = (k) => ({ className: 'input', value: f[k], onChange: (e) => setF({ ...f, [k]: e.target.value }) });
  const check = (k, t) => <label className="flex items-center gap-3 text-sm text-mute"><input type="checkbox" className="accent-[#c9a96e]" checked={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.checked })} />{t}</label>;
  return (
    <form className="card space-y-4" onSubmit={async (e) => { e.preventDefault(); if (await run(() => api(`/admin/orders/${order._id}/production`, { method: 'POST', body: f }), 'Production updated')) { setF({ ...empty, stage: f.stage }); onDone(); } }}>
      <h3 className="text-2xl">Update production</h3>
      <Field label="Stage"><Select options={STAGES.map((s) => [s, s])} {...bind('stage')} /></Field>
      <Field label="Progress note"><textarea rows="2" {...bind('note')} /></Field>
      <Field label="Record a delay (optional)"><input placeholder="Reason for the delay" {...bind('delay')} /></Field>
      <Field label="New estimated completion date (optional)"><input type="date" {...bind('estimatedCompletion')} /></Field>
      {check('visibleToCustomer', 'Show this note to the customer')}
      {check('notifyCustomer', 'Notify the customer')}
      <button className="btn-gold">Save update</button>
    </form>
  );
}

export function OrderDetail() {
  const { id } = useParams();
  const q = useData(`/admin/orders/${id}`);
  const { can } = useAuth();
  const { confirm, run } = useUI();
  const [modal, setModal] = useState(null);
  const close = useCallback(() => setModal(null), []);
  const cancel = async (o) => {
    if (await confirm({ title: 'Cancel this order?', message: `${o.orderNumber} will be cancelled and the customer will be notified.`, action: 'Cancel order', danger: true }))
      if (await run(() => api(`/admin/orders/${id}/cancel`, { method: 'PATCH', body: {} }), 'Order cancelled')) q.reload();
  };
  return <Load q={q}>{({ order: o, updates, payments }) => (
    <>
      <Head title={o.title} sub={`${o.orderNumber} · ordered ${date(o.createdAt)}`}>
        <Badge value={o.status} />
        {o.status !== 'cancelled' && <><button className="btn-line btn-sm" onClick={() => setModal('edit')}>Edit order</button>{o.stage !== 'Delivered' && <button className="btn-danger btn-sm" onClick={() => cancel(o)}>Cancel order</button>}</>}
      </Head>
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <div className="space-y-6">
          {o.status !== 'cancelled' && <ProductionForm key={o.stage} order={o} onDone={q.reload} />}
          <div className="card"><h3 className="mb-5 text-2xl">Timeline</h3><Timeline stage={o.stage} updates={updates} estimated={o.estimatedCompletion} updatedAt={o.updatedAt} cancelled={o.status === 'cancelled'} /></div>
        </div>
        <div className="space-y-6">
          <div className="card space-y-2 text-sm"><h3 className="text-2xl">Details</h3>
            <p><span className="text-mute">Customer: </span>{o.customer && (can('customers') ? <Link className="link" to={`/admin/customers/${o.customer._id}`}>{o.customer.fullName} ({o.customer.customerId})</Link> : o.customer.fullName)}</p>
            {o.customer && <p><span className="text-mute">Contact: </span>{o.customer.phone} · {o.customer.email}</p>}
            <p><span className="text-mute">Category: </span>{label(o.category)}</p>
            <p><span className="text-mute">Assigned to: </span>{o.assignedTo || 'Unassigned'}</p>
            {o.delivery?.method && <p><span className="text-mute">Delivery: </span>{o.delivery.method} {o.delivery.address}</p>}
            {o.delivery?.deliveredAt && <p><span className="text-mute">Delivered on: </span>{date(o.delivery.deliveredAt)}</p>}
            {o.cancelReason && <p><span className="text-mute">Cancellation reason: </span>{o.cancelReason}</p>}</div>
          <div className="card"><div className="flex items-center justify-between"><h3 className="text-2xl">Payments</h3><Badge value={o.paymentStatus} /></div>
            <dl className="mt-4 space-y-2 text-sm">{[['Total cost', money(o.totalCost)], ['Paid (verified)', money(o.amountPaid)], ['Outstanding', money(Math.max(0, o.totalCost - o.amountPaid))]].map(([k, v]) => <div key={k} className="flex justify-between"><dt className="text-mute">{k}</dt><dd>{v}</dd></div>)}</dl>
            {payments.map((p) => <div key={p._id} className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-xs"><span>{date(p.paidAt)} · {label(p.type)} · {money(p.amount)}</span><span className="flex items-center gap-2"><Badge value={p.status} />{can('payments') && <PaymentActions p={p} onDone={q.reload} />}</span></div>)}
            {can('payments') && o.status !== 'cancelled' && <button className="btn-line btn-sm mt-4" onClick={() => setModal('pay')}><Plus className="h-3.5 w-3.5" />Record a payment</button>}</div>
          <div className="card"><h3 className="mb-3 text-2xl">Design details</h3><DesignBody s={o} /></div>
          <div className="card"><h3 className="mb-4 text-2xl">Measurements used {o.measurements && <Badge value={o.measurements.verified ? 'verified' : 'unverified'} />}</h3><MeasurementValues m={o.measurements} /></div>
        </div>
      </div>
      {modal === 'edit' && <OrderModal order={o} onClose={close} onSaved={q.reload} />}
      {modal === 'pay' && <RecordPayment order={o} onClose={close} onSaved={q.reload} />}
    </>)}</Load>;
}

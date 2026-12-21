import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Ruler, Images, ShoppingBag, Wallet, CalendarDays, Bell, Plus, BadgeCheck, Pencil, X } from 'lucide-react';
import { api } from '../../lib/api';
import { useAuth, useData, useUI } from '../../lib/context';
import { Badge, DesignBody, DesignFields, Empty, Field, Head, ImagePicker, Lightbox, Load, MeasurementValues, Modal, Pager, Select, Table, Timeline, designState, DESIGN_KEYS } from '../../components/ui';
import { CATEGORIES, FIELDS, date, dateTime, inputDate, label, money } from '../../lib/format';

const OrderCard = ({ o }) => (
  <Link to={`/dashboard/orders/${o._id}`} className="card block transition hover:border-gold/50">
    <div className="flex items-start justify-between gap-3"><div><div className="eyebrow">{o.orderNumber}</div><div className="mt-1 font-display text-2xl">{o.title}</div></div><Badge value={o.status} /></div>
    <div className="mt-3 flex flex-wrap justify-between gap-2 text-xs text-mute"><span>{o.stage}</span><span>Due: {date(o.estimatedCompletion)}</span></div>
    <div className="mt-2 h-1 overflow-hidden rounded-full bg-char"><div className="h-full bg-gold" style={{ width: `${(['Order Received', 'Measurement Confirmed', 'Design Approved', 'Fabric Preparation', 'Cutting', 'Sewing', 'Finishing', 'Quality Check', 'Ready for Collection', 'Delivered'].indexOf(o.stage) + 1) * 10}%` }} /></div>
  </Link>
);

export function Overview() {
  const q = useData('/me/dashboard');
  return <Load q={q}>{(d) => (
    <>
      <Head title={`Welcome, ${d.profile.fullName.split(' ')[0]}`} sub={<>Your client ID: <span className="text-gold">{d.profile.customerId}</span></>} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[[ShoppingBag, 'Active orders', d.activeOrders.length, 'orders'], [Wallet, 'Outstanding', money(d.outstandingBalance), 'payments'], [CalendarDays, 'Appointments', d.upcomingAppointments.length, 'appointments'], [Bell, 'Unread updates', d.unreadNotifications, 'notifications']].map(([Icon, t, v, to]) => (
          <Link key={t} to={to} className="card !p-4 transition hover:border-gold/50"><Icon className="h-5 w-5 text-gold" strokeWidth={1.4} /><div className="mt-3 break-words font-display text-2xl sm:text-3xl">{v}</div><div className="text-xs text-mute">{t}</div></Link>))}
      </div>
      <div className="mt-8 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div>
          <h2 className="mb-4 text-2xl">Active orders</h2>
          {d.activeOrders.length ? <div className="space-y-3">{d.activeOrders.map((o) => <OrderCard key={o._id} o={o} />)}</div>
            : <Empty icon={ShoppingBag} title="No active orders" hint="When you place an order, you can follow its progress here."><Link className="btn-gold" to="orders">Place an order</Link></Empty>}
          {d.previousOrders.length > 0 && <><h2 className="mb-4 mt-8 text-2xl">Previous orders</h2><div className="space-y-3">{d.previousOrders.map((o) => <OrderCard key={o._id} o={o} />)}</div></>}
        </div>
        <div className="space-y-6">
          <div className="card"><div className="flex items-center justify-between"><h3 className="text-2xl">Measurements</h3>{d.measurement && <Badge value={d.measurement.verified ? 'verified' : 'unverified'} />}</div>
            <p className="mt-2 text-sm text-mute">{d.measurement ? `${label(d.measurement.category)} · updated ${date(d.measurement.updatedAt)}` : "You haven't added your measurements yet."}</p>
            <Link className="btn-line btn-sm mt-4" to="measurements"><Ruler className="h-3.5 w-3.5" />{d.measurement ? 'View or update' : 'Add measurements'}</Link></div>
          <div className="card"><h3 className="text-2xl">Our gallery</h3><p className="mt-2 text-sm text-mute">Browse pieces we have sewn for other clients and get inspired for your next order.</p>
            <Link className="btn-line btn-sm mt-4" to="gallery"><Images className="h-3.5 w-3.5" />View gallery</Link></div>
          <div className="card"><h3 className="text-2xl">My profile</h3><p className="mt-2 text-sm text-mute">{d.profile.phone}<br />{d.profile.address}</p>
            <Link className="btn-line btn-sm mt-4" to="settings">Edit profile</Link></div>
        </div>
      </div>
    </>)}</Load>;
}

export function MeasurementForm({ initial, defaultCategory = 'women', onSave }) {
  const [category, setCategory] = useState(initial?.category || defaultCategory);
  const [unit, setUnit] = useState(initial?.unit || 'in');
  const [values, setValues] = useState(initial?.values || {});
  const [other, setOther] = useState(initial?.other || '');
  const [takenAt, setTakenAt] = useState(inputDate(new Date()));
  const [busy, setBusy] = useState(false);
  const { toast } = useUI();
  const switchUnit = (u) => {
    if (u === unit) return;
    const k = u === 'cm' ? 2.54 : 1 / 2.54;
    setValues(Object.fromEntries(Object.entries(values).map(([f, v]) => [f, v === '' || f === 'age' ? v : Math.round(v * k * 10) / 10])));
    setUnit(u);
  };
  const submit = async (e) => {
    e.preventDefault(); setBusy(true);
    const clean = Object.fromEntries(FIELDS[category].filter((k) => values[k] !== '' && values[k] != null).map((k) => [k, Number(values[k])]));
    try { await onSave({ category, unit, values: clean, other, takenAt }); toast('Measurements saved'); } catch (x) { toast(x.message, 'error'); }
    setBusy(false);
  };
  return (
    <form onSubmit={submit} className="space-y-5">
      <div><span className="label">Measurement category</span>
        <div className="grid grid-cols-3 gap-2">{CATEGORIES.map(([v, t]) => <button type="button" key={v} onClick={() => setCategory(v)} className={`rounded-xl border py-2.5 text-sm transition ${category === v ? 'border-gold bg-gold/10 text-gold' : 'border-line text-mute'}`}>{t}</button>)}</div></div>
      <div><span className="label">Unit</span>
        <div className="grid grid-cols-2 gap-2">{[['in', 'Inches'], ['cm', 'Centimetres']].map(([v, t]) => <button type="button" key={v} onClick={() => switchUnit(v)} className={`rounded-xl border py-2.5 text-sm transition ${unit === v ? 'border-gold bg-gold/10 text-gold' : 'border-line text-mute'}`}>{t}</button>)}</div></div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {FIELDS[category].map((k) => (
          <Field key={k} label={`${label(k)} (${k === 'age' ? 'yrs' : unit})`}><input className="input" type="number" inputMode="decimal" step="any" min="0.1" max="500" name={k} value={values[k] ?? ''} onChange={(e) => setValues({ ...values, [k]: e.target.value })} /></Field>))}
      </div>
      <Field label="Other measurements or fit notes"><textarea className="input" rows="3" value={other} onChange={(e) => setOther(e.target.value)} /></Field>
      <Field label="Date measurements were taken" className="sm:max-w-xs"><input className="input" type="date" required value={takenAt} onChange={(e) => setTakenAt(e.target.value)} /></Field>
      <button className="btn-gold" disabled={busy}>{busy ? 'Saving…' : 'Save measurements'}</button>
    </form>
  );
}

export function History({ path }) {
  const [page, setPage] = useState(1);
  const q = useData(`${path}?page=${page}&limit=10`);
  return <Load q={q}>{(d) => d.items.length ? (
    <div className="space-y-3">{d.items.map((h) => (
      <details key={h._id} className="rounded-2xl border border-line bg-coal p-4">
        <summary className="flex cursor-pointer flex-wrap items-center gap-2 text-sm">{dateTime(h.createdAt)}<span className="text-mute">· {label(h.category)} · by {h.updatedBy?.name || h.updatedByRole}</span><Badge value={h.verified ? 'verified' : 'unverified'} /></summary>
        <div className="mt-4"><p className="mb-3 text-xs text-mute">Taken on {date(h.takenAt)}</p><MeasurementValues m={h} /></div>
      </details>))}<Pager data={d} page={page} setPage={setPage} /></div>
  ) : <Empty icon={Ruler} title="No history yet" hint="Every time measurements are saved, a dated record appears here." />}</Load>;
}

export function Measurements() {
  const q = useData('/me/measurements');
  const prof = useData('/me/profile');
  const [params] = useSearchParams();
  const [v, setV] = useState(0);
  const nav = useNavigate();
  return <Load q={q}>{(d) => <Load q={prof}>{(p) => (
    <>
      <Head title="My measurements" sub={params.get('welcome') ? `Welcome to Gella's Couture! Your client ID is ${p.profile.customerId}. Step 2 of 2: choose a category and add your measurements.` : 'Saving new measurements never deletes the old ones.'}>
        {params.get('welcome') && <button className="btn-line" onClick={() => nav('/dashboard')}>I'll do this later</button>}
        {d.measurement && <Badge value={d.measurement.verified ? 'verified' : 'unverified'}>{d.measurement.verified && <BadgeCheck className="mr-1 inline h-3 w-3" />}{d.measurement.verified ? `Verified ${date(d.measurement.verifiedAt)}` : 'Awaiting verification'}</Badge>}
      </Head>
      <div className="card"><MeasurementForm key={d.measurement?.updatedAt || 'new'} initial={d.measurement} defaultCategory={p.profile.category}
        onSave={async (body) => { await api('/me/measurements', { method: 'PUT', body }); await q.reload(); setV(v + 1); }} /></div>
      <h2 className="mb-4 mt-10 text-2xl">Measurement history</h2>
      <History key={v} path="/me/measurements/history" />
    </>)}</Load>}</Load>;
}

export function Gallery() {
  const [category, setCategory] = useState('');
  const [page, setPage] = useState(1);
  const q = useData(`/public/showcase?limit=12&page=${page}&category=${encodeURIComponent(category)}`);
  const [open, setOpen] = useState(null);
  const closeBox = useCallback(() => setOpen(null), []);
  return (
    <>
      <Head title="Gallery" sub="Pieces handmade at Gella's Couture. Tap a photo to see it larger." />
      <Load q={q}>{(d) => (
        <>
          {d.categories?.length > 0 && <div className="mb-5 flex flex-wrap gap-2">{['', ...d.categories].map((c) => (
            <button key={c || 'all'} onClick={() => { setCategory(c); setPage(1); }} aria-pressed={category === c}
              className={`rounded-full border px-4 py-1.5 text-xs transition ${category === c ? 'border-gold bg-gold text-ink' : 'border-line text-mute hover:text-ivory'}`}>{c || 'All'}</button>))}</div>}
          {d.items.length ? <>
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">{d.items.map((x, i) => (
              <button key={x._id} onClick={() => setOpen(i)} className="group overflow-hidden rounded-2xl border border-line bg-coal text-left" aria-label={`Open ${x.title}`}>
                <img src={x.image?.url} alt={x.title} loading="lazy" className="aspect-[4/5] w-full object-cover transition duration-500 group-hover:scale-105" />
                <div className="p-3"><div className="truncate text-sm">{x.title}</div>{x.category && <div className="text-xs text-mute">{x.category}</div>}</div></button>))}</div>
            <Pager data={d} page={page} setPage={setPage} />
            {open !== null && <Lightbox items={d.items} index={open} onClose={closeBox} onIndex={setOpen} />}</>
            : <Empty icon={Images} title="Nothing here yet" hint="Photos of our latest work will appear here soon." />}
        </>)}</Load>
    </>
  );
}

function EditDesign({ order, onClose, onSaved }) {
  const [f, setF] = useState(designState(order));
  const { run } = useUI();
  const submit = async (e) => {
    e.preventDefault();
    if (await run(() => api(`/me/orders/${order._id}`, { method: 'PATCH', body: Object.fromEntries([...DESIGN_KEYS, 'links'].map((k) => [k, f[k]])) }), 'Design details updated')) { onSaved(); onClose(); }
  };
  return (
    <Modal wide title="Edit design details" onClose={onClose}>
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <DesignFields f={f} setF={setF} />
        <div className="flex justify-end gap-3 sm:col-span-2"><button type="button" className="btn-line" onClick={onClose}>Cancel</button><button className="btn-gold">Save changes</button></div>
      </form>
    </Modal>
  );
}

function NewOrder({ onClose }) {
  const [f, setF] = useState({ title: '', category: 'women', ...designState() });
  const [files, setFiles] = useState([]);
  const [busy, setBusy] = useState(false);
  const nav = useNavigate();
  const { run } = useUI();
  const submit = async (e) => {
    e.preventDefault(); setBusy(true);
    const body = new FormData();
    Object.entries(f).forEach(([k, v]) => body.append(k, v));
    files.forEach((x) => body.append('images', x));
    await run(async () => { const d = await api('/me/orders', { method: 'POST', body }); nav(`/dashboard/orders/${d.order._id}`); }, 'Order placed');
    setBusy(false);
  };
  return (
    <Modal wide title="Place an order" onClose={onClose}>
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <Field label="What should we make?"><input required className="input" placeholder="e.g. Silk evening gown" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
        <Field label="Clothing category"><Select options={CATEGORIES} value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })} /></Field>
        <h3 className="-mb-2 mt-2 text-xl sm:col-span-2">The style</h3>
        <DesignFields f={f} setF={setF} />
        <div className="sm:col-span-2"><ImagePicker files={files} setFiles={setFiles} max={6} text="Add style photos" /></div>
        <p className="text-xs text-mute sm:col-span-2">Your latest verified measurements will be attached automatically (or your current ones if none are verified yet).</p>
        <div className="flex justify-end gap-3 sm:col-span-2"><button type="button" className="btn-line" onClick={onClose}>Cancel</button><button className="btn-gold" disabled={busy}>{busy ? 'Placing…' : 'Place order'}</button></div>
      </form>
    </Modal>
  );
}

export function Orders() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const q = useData(`/me/orders?page=${page}&status=${status}`);
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  return (
    <>
      <Head title="My orders"><button className="btn-gold" onClick={() => setOpen(true)}><Plus className="h-4 w-4" />Place an order</button></Head>
      <div className="mb-4 max-w-xs"><Select aria-label="Filter by status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} options={[['', 'All orders'], ['active', 'Current'], ['on_hold', 'On hold'], ['completed', 'Completed'], ['cancelled', 'Cancelled']]} /></div>
      <Load q={q}>{(d) => d.items.length ? <><div className="grid gap-3 md:grid-cols-2">{d.items.map((o) => <OrderCard key={o._id} o={o} />)}</div><Pager data={d} page={page} setPage={setPage} /></>
        : <Empty icon={ShoppingBag} title="No orders to show" hint="Orders you place will appear here." />}</Load>
      {open && <NewOrder onClose={close} />}
    </>
  );
}

function PayModal({ order, onClose }) {
  const outstanding = Math.round((order.totalCost - order.amountPaid) * 100) / 100;
  const [amount, setAmount] = useState(String(outstanding));
  const [busy, setBusy] = useState(false);
  const { toast } = useUI();
  const go = async (e) => {
    e.preventDefault(); setBusy(true);
    try {
      const d = await api(`/me/orders/${order._id}/pay`, { method: 'POST', body: { amount: Number(amount) } });
      window.location.href = d.authorizationUrl;
    } catch (x) { toast(x.message, 'error'); setBusy(false); }
  };
  return (
    <Modal title="Pay online" onClose={onClose}>
      <form onSubmit={go} className="space-y-4">
        <p className="text-sm text-mute">{order.orderNumber} · outstanding balance <span className="text-ivory">{money(outstanding)}</span></p>
        <Field label="Amount to pay (₦)"><input className="input" type="number" required min="100" max={outstanding} step="any" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
        <div className="flex gap-2">{[['Pay in full', outstanding], ['Half', Math.round(outstanding / 2)]].map(([t, v]) => <button type="button" key={t} className="btn-line btn-sm" onClick={() => setAmount(String(v))}>{t}</button>)}</div>
        <p className="text-xs text-mute">You'll be taken to Paystack's secure page to pay by card or bank transfer. We never see your card details.</p>
        <div className="flex justify-end gap-3"><button type="button" className="btn-line" onClick={onClose}>Cancel</button><button className="btn-gold" disabled={busy}>{busy ? 'Opening Paystack…' : 'Continue to Paystack'}</button></div>
      </form>
    </Modal>
  );
}

export function OrderDetail() {
  const q = useData(`/me/orders/${useParams().id}`);
  const { confirm, run } = useUI();
  const [paying, setPaying] = useState(false);
  const [editing, setEditing] = useState(false);
  const closeEdit = useCallback(() => setEditing(false), []);
  const closePay = useCallback(() => setPaying(false), []);
  const cancel = async (o) => {
    if (await confirm({ title: 'Cancel this order?', message: `${o.orderNumber} will be cancelled. This can't be undone.`, action: 'Cancel order', danger: true }))
      if (await run(() => api(`/me/orders/${o._id}/cancel`, { method: 'PATCH', body: {} }), 'Order cancelled')) q.reload();
  };
  return <Load q={q}>{({ order: o, updates, payments }) => (
    <>
      <Head title={o.title} sub={`${o.orderNumber} · ordered ${date(o.createdAt)}`}><Badge value={o.status} />{o.status === 'active' && o.stage === 'Order Received' && <button className="btn-danger btn-sm" onClick={() => cancel(o)}>Cancel order</button>}</Head>
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <div className="card"><h3 className="mb-5 text-2xl">Production progress</h3><Timeline stage={o.stage} updates={updates} estimated={o.estimatedCompletion} updatedAt={o.updatedAt} cancelled={o.status === 'cancelled'} /></div>
        <div className="space-y-6">
          <div className="card"><div className="flex items-center justify-between"><h3 className="text-2xl">Payment</h3><Badge value={o.paymentStatus} /></div>
            <dl className="mt-4 space-y-2 text-sm">{[['Total cost', o.totalCost ? money(o.totalCost) : 'To be confirmed'], ['Paid', money(o.amountPaid)], ['Outstanding', money(Math.max(0, o.totalCost - o.amountPaid))]].map(([k, v]) => <div key={k} className="flex justify-between"><dt className="text-mute">{k}</dt><dd>{v}</dd></div>)}</dl>
            {payments.map((p) => <div key={p._id} className="mt-3 flex items-center justify-between border-t border-line pt-3 text-xs"><span>{date(p.paidAt)} · {label(p.type)} · {money(p.amount)}</span><Badge value={p.status} /></div>)}
            {o.status !== 'cancelled' && o.totalCost > 0 && o.totalCost - o.amountPaid > 0 && <button className="btn-gold btn-sm mt-4" onClick={() => setPaying(true)}><Wallet className="h-3.5 w-3.5" />Pay now</button>}</div>
          <div className="card space-y-2 text-sm"><h3 className="text-2xl">Details</h3>
            <p><span className="text-mute">Category: </span>{label(o.category)}</p>
            {o.assignedTo && <p><span className="text-mute">Made by: </span>{o.assignedTo}</p>}
            {o.delivery?.method && <p><span className="text-mute">Delivery: </span>{o.delivery.method} {o.delivery.address}</p>}
            {o.delivery?.deliveredAt && <p><span className="text-mute">Delivered on: </span>{date(o.delivery.deliveredAt)}</p>}
            {o.cancelReason && <p><span className="text-mute">Cancellation reason: </span>{o.cancelReason}</p>}</div>
          <div className="card"><div className="mb-3 flex items-center justify-between gap-2"><h3 className="text-2xl">Design details</h3>
            {o.status === 'active' && o.stage === 'Order Received' && <button className="btn-line btn-sm" onClick={() => setEditing(true)}><Pencil className="h-3.5 w-3.5" />Edit</button>}</div>
            <DesignBody s={o} /></div>
          <div className="card"><h3 className="mb-4 text-2xl">Measurements used</h3><MeasurementValues m={o.measurements} /></div>
        </div>
      </div>
      {paying && <PayModal order={o} onClose={closePay} />}
      {editing && <EditDesign order={o} onClose={closeEdit} onSaved={q.reload} />}
    </>)}</Load>;
}

export function Payments() {
  const q = useData('/me/payments');
  const [params, setParams] = useSearchParams();
  const { toast, run } = useUI();
  const handled = useRef(false);
  const check = useCallback(async (reference) => {
    try {
      const d = await api(`/me/payments/paystack/verify?reference=${encodeURIComponent(reference)}`);
      if (d.outcome === 'verified') toast('Payment received. Thank you!');
      else if (d.outcome === 'failed' || d.outcome === 'rejected') toast('That payment did not go through. You have not been charged.', 'error');
      else if (d.outcome === 'mismatch') toast('We could not match that payment. Please contact the atelier.', 'error');
      else toast("We haven't received confirmation from Paystack yet. Check again in a minute.");
    } catch (e) { toast(e.message, 'error'); }
    q.reload();
  }, [toast, q]);
  useEffect(() => {
    const ref = params.get('reference') || params.get('trxref');
    if (ref && !handled.current) { handled.current = true; setParams({}, { replace: true }); check(ref); }
  }, [params, setParams, check]);
  return <Load q={q}>{(d) => (
    <>
      <Head title="Payments" sub="Payments count towards your balance once the atelier has confirmed them." />
      <div className="card mb-6 flex items-center gap-4"><Wallet className="h-8 w-8 text-gold" strokeWidth={1.2} /><div><div className="text-xs text-mute">Total outstanding balance</div><div className="font-display text-3xl">{money(d.outstandingBalance)}</div></div></div>
      <h2 className="mb-3 text-2xl">By order</h2>
      <Table empty="No orders yet" rows={d.orders} cols={[['Order', (o) => <Link className="link" to={`/dashboard/orders/${o._id}`}>{o.orderNumber}</Link>], ['Item', (o) => o.title], ['Total', (o) => money(o.totalCost)], ['Paid', (o) => money(o.amountPaid)], ['Balance', (o) => money(Math.max(0, o.totalCost - o.amountPaid))], ['Status', (o) => <Badge value={o.paymentStatus} />], ['', (o) => o.totalCost > 0 && o.totalCost > o.amountPaid && <Link className="btn-gold btn-sm whitespace-nowrap" to={`/dashboard/orders/${o._id}`}>Pay now</Link>]]} />
      <h2 className="mb-3 mt-8 text-2xl">Payment history</h2>
      <Table empty="No payments recorded yet" rows={d.payments} cols={[['Date', (p) => date(p.paidAt)], ['Order', (p) => p.order?.orderNumber], ['Type', (p) => label(p.type)], ['Method', (p) => label(p.method)], ['Amount', (p) => money(p.amount)], ['Reference', (p) => <span className="break-all text-xs">{p.reference || '—'}</span>], ['Status', (p) => <Badge value={p.status} />], ['', (p) => p.provider === 'paystack' && p.status === 'pending' && <button className="btn-line btn-sm whitespace-nowrap" onClick={() => run(() => check(p.reference))}>Check status</button>]]} />
    </>)}</Load>;
}

export function SlotPicker({ slots, value, onChange }) {
  if (!slots.length) return <p className="rounded-xl bg-char p-3 text-sm text-mute">There are no open time slots right now. Please check back soon.</p>;
  const days = {};
  for (const s of slots) (days[new Date(s.start).toDateString()] ||= []).push(s);
  const keys = Object.keys(days);
  const day = keys.find((k) => days[k].some((s) => s._id === value)) || null;
  return <DaySlots days={days} initial={day || keys[0]} value={value} onChange={onChange} />;
}
function DaySlots({ days, initial, value, onChange }) {
  const [day, setDay] = useState(initial);
  return (
    <div className="space-y-4">
      <Field label="Preferred date"><Select value={day} onChange={(e) => { setDay(e.target.value); onChange(''); }} options={Object.keys(days).map((k) => [k, date(k)])} /></Field>
      <div><span className="label">Available times</span><div className="grid grid-cols-3 gap-2">{(days[day] || []).map((s) => (
        <button type="button" key={s._id} onClick={() => onChange(s._id)} className={`rounded-xl border py-2 text-sm transition ${value === s._id ? 'border-gold bg-gold/10 text-gold' : 'border-line text-mute'}`}>{new Date(s.start).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</button>))}</div></div>
    </div>
  );
}

function BookModal({ appointment, onClose, onSaved }) {
  const slots = useData('/me/slots');
  const [f, setF] = useState({ slot: '', type: 'fitting', purpose: '', notes: '' });
  const { run } = useUI();
  const bind = (k) => ({ className: 'input', value: f[k], onChange: (e) => setF({ ...f, [k]: e.target.value }) });
  const submit = async (e) => {
    e.preventDefault();
    const ok = await run(() => appointment
      ? api(`/me/appointments/${appointment._id}/reschedule`, { method: 'PATCH', body: { slot: f.slot } })
      : api('/me/appointments', { method: 'POST', body: f }), appointment ? 'New time requested' : 'Appointment requested');
    if (ok) { onSaved(); onClose(); } else slots.reload();
  };
  return (
    <Modal title={appointment ? 'Reschedule appointment' : 'Request an appointment'} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        {!appointment && <>
          <Field label="Type of appointment"><Select options={['fitting', 'measurement', 'consultation', 'collection']} {...bind('type')} /></Field>
          <Field label="Purpose"><input required placeholder="e.g. First fitting for my gown" {...bind('purpose')} /></Field>
        </>}
        <Load q={slots}>{(d) => <SlotPicker slots={d.items} value={f.slot} onChange={(slot) => setF((x) => ({ ...x, slot }))} />}</Load>
        {!appointment && <Field label="Additional notes (optional)"><textarea rows="2" {...bind('notes')} /></Field>}
        <div className="flex justify-end gap-3"><button type="button" className="btn-line" onClick={onClose}>Cancel</button><button className="btn-gold" disabled={!f.slot}>{appointment ? 'Request new time' : 'Send request'}</button></div>
      </form>
    </Modal>
  );
}

export function Appointments() {
  const [page, setPage] = useState(1);
  const q = useData(`/me/appointments?page=${page}`);
  const [modal, setModal] = useState(null);
  const close = useCallback(() => setModal(null), []);
  const { confirm, run } = useUI();
  const cancel = async (a) => {
    if (await confirm({ title: 'Cancel this appointment?', message: `${label(a.type)} on ${dateTime(a.start)}`, action: 'Cancel appointment', danger: true }))
      if (await run(() => api(`/me/appointments/${a._id}/cancel`, { method: 'PATCH' }), 'Appointment cancelled')) q.reload();
  };
  return (
    <>
      <Head title="Appointments" sub="Measurement sessions, fittings and consultations."><button className="btn-gold" onClick={() => setModal({})}><Plus className="h-4 w-4" />Request an appointment</button></Head>
      <Load q={q}>{(d) => d.items.length ? <><div className="space-y-3">{d.items.map((a) => (
        <div key={a._id} className="card"><div className="flex flex-wrap items-start justify-between gap-2"><div><div className="eyebrow">{label(a.type)}</div><div className="mt-1 font-display text-2xl">{dateTime(a.start)}</div></div><Badge value={a.status} /></div>
          <p className="mt-2 text-sm text-mute">{a.purpose}{a.notes && ` · ${a.notes}`}</p>
          {a.adminNotes && <p className="mt-2 rounded-xl bg-char p-3 text-sm"><span className="text-gold">From the atelier: </span>{a.adminNotes}</p>}
          {['pending', 'approved'].includes(a.status) && new Date(a.start) > new Date() && <div className="mt-4 flex gap-2"><button className="btn-line btn-sm" onClick={() => setModal({ appointment: a })}>Reschedule</button><button className="btn-danger btn-sm" onClick={() => cancel(a)}>Cancel</button></div>}
        </div>))}</div><Pager data={d} page={page} setPage={setPage} /></>
        : <Empty icon={CalendarDays} title="No appointments yet" hint="Book a fitting or measurement session at a time that suits you." />}</Load>
      {modal && <BookModal appointment={modal.appointment} onClose={close} onSaved={q.reload} />}
    </>
  );
}

export function Notifications() {
  const [page, setPage] = useState(1);
  const [unread, setUnread] = useState(false);
  const q = useData(`/notifications?page=${page}&unread=${unread}`);
  const { run } = useUI();
  const nav = useNavigate();
  const act = async (path, method) => { if (await run(() => api(path, { method }))) q.reload(); };
  return (
    <>
      <Head title="Notifications">
        <button className="btn-line btn-sm" onClick={() => { setUnread(!unread); setPage(1); }}>{unread ? 'Show all' : 'Unread only'}</button>
        <button className="btn-line btn-sm" onClick={() => act('/notifications/read-all', 'PATCH')}>Mark all as read</button>
      </Head>
      <Load q={q}>{(d) => d.items.length ? <><div className="space-y-2">{d.items.map((n) => (
        <div key={n._id} className={`flex items-start gap-3 rounded-2xl border p-4 ${n.read ? 'border-line bg-coal' : 'border-gold/30 bg-char'}`}>
          <Bell className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
          <div className="min-w-0 flex-1"><div className="text-sm font-normal">{n.title}</div><p className="text-sm text-mute">{n.message}</p>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs"><span className="text-mute">{dateTime(n.createdAt)}</span>
              {n.link && <button className="link" onClick={async () => { if (!n.read) await api(`/notifications/${n._id}/read`, { method: 'PATCH' }).catch(() => {}); nav(n.link); }}>Open</button>}
              {!n.read && <button className="link" onClick={() => act(`/notifications/${n._id}/read`, 'PATCH')}>Mark as read</button>}</div></div>
          <button aria-label="Delete notification" className="text-mute hover:text-red-300" onClick={() => act(`/notifications/${n._id}`, 'DELETE')}><X className="h-4 w-4" /></button>
        </div>))}</div><Pager data={d} page={page} setPage={setPage} /></>
        : <Empty icon={Bell} title={unread ? 'No unread notifications' : "You're all caught up"} />}</Load>
    </>
  );
}

export function Settings() {
  const { user, signIn } = useAuth();
  const { run } = useUI();
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '' });
  const [f, setF] = useState(null);
  const customer = user.role === 'customer';
  useEffect(() => { if (customer) run(async () => { const { profile: p } = await api('/me/profile'); setF({ fullName: p.fullName, email: p.email, phone: p.phone, address: p.address, category: p.category, dateOfBirth: inputDate(p.dateOfBirth), otherInfo: p.otherInfo || '' }); }); }, [customer, run]);
  const bind = (k) => ({ className: 'input', value: f[k], onChange: (e) => setF({ ...f, [k]: e.target.value }) });
  return (
    <>
      <Head title={customer ? 'Profile & settings' : 'Account'} />
      <div className="grid items-start gap-6 lg:grid-cols-2">
        {customer && f && <form className="card space-y-4" onSubmit={(e) => { e.preventDefault(); run(() => api('/me/profile', { method: 'PATCH', body: f }), 'Profile saved'); }}>
          <h3 className="text-2xl">My profile</h3>
          <Field label="Full name"><input required {...bind('fullName')} /></Field>
          <Field label="Email address"><input type="email" required {...bind('email')} /></Field>
          <Field label="Phone number"><input required {...bind('phone')} /></Field>
          <Field label="Residential address"><input required {...bind('address')} /></Field>
          <Field label="Clothing category"><Select options={CATEGORIES} {...bind('category')} /></Field>
          <Field label="Date of birth (optional)"><input type="date" {...bind('dateOfBirth')} /></Field>
          <Field label="Other information"><textarea rows="2" {...bind('otherInfo')} /></Field>
          <button className="btn-gold">Save profile</button>
        </form>}
        <form className="card space-y-4" onSubmit={(e) => { e.preventDefault(); run(async () => { const d = await api('/auth/change-password', { method: 'PATCH', body: pw }); signIn({ token: d.token, user }); setPw({ currentPassword: '', newPassword: '' }); }, 'Password changed'); }}>
          <h3 className="text-2xl">Change password</h3>
          <Field label="Current password"><input className="input" type="password" required autoComplete="current-password" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} /></Field>
          <Field label="New password"><input className="input" type="password" required minLength="8" autoComplete="new-password" value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} /></Field>
          <button className="btn-gold">Change password</button>
        </form>
      </div>
    </>
  );
}

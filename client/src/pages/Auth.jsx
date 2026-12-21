import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { api } from '../lib/api';
import { useAuth, useUI } from '../lib/context';
import { Field, Select, Timeline, Badge } from '../components/ui';
import { CATEGORIES } from '../lib/format';
import ThemeToggle from '../components/ThemeToggle';

function Frame({ title, sub, children, wide }) {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center px-4 py-12">
      <ThemeToggle className="absolute right-4 top-4" />
      <Link to="/" className="font-display text-3xl italic text-gold">Gella's Couture</Link>
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className={`card mt-8 w-full sm:!p-8 ${wide ? 'max-w-2xl' : 'max-w-md'}`}>
        <h1 className="text-3xl">{title}</h1>{sub && <p className="mt-1 text-sm text-mute">{sub}</p>}
        <div className="mt-6">{children}</div>
      </motion.div>
    </div>
  );
}
function useForm(initial) {
  const [v, setV] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const bind = (k) => ({ className: 'input', value: v[k], onChange: (e) => setV({ ...v, [k]: e.target.value }) });
  const submit = (fn) => async (e) => {
    e.preventDefault(); setBusy(true); setError('');
    try { await fn(v); } catch (x) { setError(x.message); }
    setBusy(false);
  };
  return { v, bind, submit, busy, error };
}
const Err = ({ children }) => children && <p role="alert" className="rounded-xl border border-red-900 bg-red-950 px-4 py-2.5 text-sm text-red-200">{children}</p>;

export function Login() {
  const { user, signIn } = useAuth();
  const loc = useLocation();
  const f = useForm({ email: '', password: '' });
  if (user) { const home = user.role === 'admin' ? '/admin' : '/dashboard'; const from = loc.state?.from; return <Navigate to={from?.startsWith(home) ? from : home} replace />; }
  return (
    <Frame title="Welcome back" sub="Log in to your account.">
      <form className="space-y-4" onSubmit={f.submit(async (v) => signIn(await api('/auth/login', { method: 'POST', body: v })))}>
        <Field label="Email"><input type="email" required autoComplete="username" {...f.bind('email')} /></Field>
        <Field label="Password"><input type="password" required autoComplete="current-password" {...f.bind('password')} /></Field>
        <Err>{f.error}</Err>
        <button className="btn-gold w-full" disabled={f.busy}>{f.busy ? 'Logging in…' : 'Log in'}</button>
        <div className="flex justify-between text-xs"><Link className="link" to="/forgot-password">Forgot your password?</Link><Link className="link" to="/register">Create an account</Link></div>
      </form>
    </Frame>
  );
}

export function Register() {
  const { user, signIn } = useAuth();
  const nav = useNavigate();
  const [done, setDone] = useState(false);
  const f = useForm({ fullName: '', email: '', phone: '', address: '', category: 'women', dateOfBirth: '', otherInfo: '', password: '', confirm: '' });
  if (user && !done) return <Navigate to={user.role === 'admin' ? '/admin' : '/dashboard'} replace />;
  return (
    <Frame wide title="Create your account" sub="Step 1 of 2: your details. You'll add your measurements next.">
      <form className="grid gap-4 sm:grid-cols-2" onSubmit={f.submit(async ({ confirm, ...v }) => {
        if (v.password !== confirm) throw new Error('The two passwords do not match');
        const d = await api('/auth/register', { method: 'POST', body: v });
        setDone(true); signIn(d); nav('/dashboard/measurements?welcome=1');
      })}>
        <Field label="Full name" className="sm:col-span-2"><input required autoComplete="name" {...f.bind('fullName')} /></Field>
        <Field label="Email address"><input type="email" required autoComplete="email" {...f.bind('email')} /></Field>
        <Field label="Phone number"><input type="tel" required autoComplete="tel" placeholder="0801 234 5678" {...f.bind('phone')} /></Field>
        <Field label="Residential address" className="sm:col-span-2"><input required autoComplete="street-address" {...f.bind('address')} /></Field>
        <Field label="Gender / clothing category"><Select options={CATEGORIES} {...f.bind('category')} /></Field>
        <Field label="Date of birth (optional)"><input type="date" {...f.bind('dateOfBirth')} /></Field>
        <Field label="Anything else we should know? (optional)" className="sm:col-span-2"><textarea rows="2" {...f.bind('otherInfo')} /></Field>
        <Field label="Password"><input type="password" required minLength="8" autoComplete="new-password" {...f.bind('password')} /></Field>
        <Field label="Confirm password"><input type="password" required autoComplete="new-password" {...f.bind('confirm')} /></Field>
        <div className="space-y-4 sm:col-span-2">
          <Err>{f.error}</Err>
          <button className="btn-gold w-full" disabled={f.busy}>{f.busy ? 'Creating your account…' : 'Create account and continue'}</button>
          <p className="text-center text-xs text-mute">Already registered? <Link className="link" to="/login">Log in</Link></p>
        </div>
      </form>
    </Frame>
  );
}

export function Forgot() {
  const [sent, setSent] = useState('');
  const f = useForm({ email: '' });
  return (
    <Frame title="Forgot your password?" sub="We'll email you a link to set a new one.">
      {sent ? <p className="text-sm">{sent}</p> : (
        <form className="space-y-4" onSubmit={f.submit(async (v) => setSent((await api('/auth/forgot-password', { method: 'POST', body: v })).message))}>
          <Field label="Email"><input type="email" required {...f.bind('email')} /></Field>
          <Err>{f.error}</Err>
          <button className="btn-gold w-full" disabled={f.busy}>Send reset link</button>
        </form>)}
      <p className="mt-5 text-center text-xs"><Link className="link" to="/login">Back to log in</Link></p>
    </Frame>
  );
}

export function Reset() {
  const [params] = useSearchParams();
  const nav = useNavigate();
  const { toast } = useUI();
  const f = useForm({ password: '', confirm: '' });
  return (
    <Frame title="Set a new password">
      <form className="space-y-4" onSubmit={f.submit(async (v) => {
        if (v.password !== v.confirm) throw new Error('The two passwords do not match');
        const d = await api('/auth/reset-password', { method: 'POST', body: { token: params.get('token') || '', password: v.password } });
        toast(d.message); nav('/login');
      })}>
        <Field label="New password"><input type="password" required minLength="8" autoComplete="new-password" {...f.bind('password')} /></Field>
        <Field label="Confirm new password"><input type="password" required autoComplete="new-password" {...f.bind('confirm')} /></Field>
        <Err>{f.error}</Err>
        <button className="btn-gold w-full" disabled={f.busy}>Save password</button>
      </form>
    </Frame>
  );
}

export function TrackForm() {
  const [order, setOrder] = useState(null);
  const f = useForm({ orderNumber: '', contact: '' });
  return (
    <div className="grid items-start gap-6 lg:grid-cols-2">
      <form className="card space-y-4" onSubmit={f.submit(async (v) => { setOrder(null); setOrder((await api('/public/track', { method: 'POST', body: v })).order); })}>
        <p className="text-sm text-mute">For your privacy we ask for your order ID and the email address or phone number on your account.</p>
        <Field label="Order ID"><input required placeholder="GC-ORD-2026-0001" {...f.bind('orderNumber')} /></Field>
        <Field label="Email or phone number"><input required {...f.bind('contact')} /></Field>
        <Err>{f.error}</Err>
        <button className="btn-gold" disabled={f.busy}>{f.busy ? 'Looking…' : 'Track my order'}</button>
      </form>
      {order && (
        <div className="card">
          <div className="mb-5 flex items-start justify-between gap-3"><div><div className="eyebrow">{order.orderNumber}</div><h3 className="mt-1 text-2xl">{order.title}</h3></div><Badge value={order.status} /></div>
          <Timeline stage={order.stage} updates={order.updates} estimated={order.estimatedCompletion} updatedAt={order.updatedAt} cancelled={order.status === 'cancelled'} />
        </div>)}
    </div>
  );
}

export function Track() {
  return <Frame wide title="Track your order"><TrackForm /></Frame>;
}

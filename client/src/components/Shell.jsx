import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { LayoutDashboard, Ruler, Images, ShoppingBag, Wallet, CalendarDays, Bell, Settings, Users, Globe, ShieldCheck, History, Menu, X, LogOut } from 'lucide-react';
import { useAuth } from '../lib/context';
import ThemeToggle from './ThemeToggle';

const customerNav = [
  ['', 'Overview', LayoutDashboard], ['gallery', 'Gallery', Images], ['measurements', 'Measurements', Ruler],
  ['orders', 'Orders', ShoppingBag], ['payments', 'Payments', Wallet], ['appointments', 'Appointments', CalendarDays],
  ['notifications', 'Notifications', Bell], ['settings', 'Profile & settings', Settings],
];
const adminNav = [
  ['', 'Overview', LayoutDashboard], ['gallery', 'Gallery', Images, 'content'], ['customers', 'Customers', Users, 'customers'], ['orders', 'Orders', ShoppingBag, 'orders'],
  ['measurements', 'Measurements', Ruler, 'measurements'], ['payments', 'Payments', Wallet, 'payments'],
  ['appointments', 'Appointments', CalendarDays, 'appointments'], ['notifications', 'Notifications', Bell], ['website', 'Website', Globe, 'content'],
  ['staff', 'Staff', ShieldCheck, 'owner'], ['audit', 'Audit log', History, 'audit'], ['settings', 'Account', Settings],
];

export default function Shell() {
  const { user, logout, can } = useAuth();
  const [open, setOpen] = useState(false);
  const nav = useNavigate();
  const { pathname } = useLocation();
  const admin = user.role === 'admin';
  const base = admin ? '/admin' : '/dashboard';
  const items = admin ? adminNav.filter(([, , , p]) => !p || (p === 'owner' ? user.isSuperAdmin : can(p))) : customerNav;
  const side = (
    <div className="flex h-full flex-col p-5">
      <Link to="/" className="font-display text-2xl italic text-gold">Gella's Couture</Link>
      <div className="mt-1 text-[11px] uppercase tracking-[0.22em] text-mute">{admin ? 'Atelier management' : 'Client lounge'}</div>
      <nav className="mt-8 flex-1 space-y-1 overflow-y-auto">
        {items.map(([to, text, Icon]) => (
          <NavLink key={to} to={to ? `${base}/${to}` : base} end={!to} onClick={() => setOpen(false)}
            className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition ${isActive ? 'bg-char text-gold' : 'text-mute hover:text-ivory'}`}>
            <Icon className="h-[18px] w-[18px]" strokeWidth={1.5} />{text}
          </NavLink>
        ))}
      </nav>
      <div className="mt-4 border-t border-line pt-4">
        <div className="truncate text-sm">{user.name}</div>
        <div className="truncate text-xs text-mute">{user.email}</div>
        <button className="btn-line btn-sm mt-3" onClick={async () => { await logout(); nav('/login'); }}><LogOut className="h-3.5 w-3.5" />Log out</button>
      </div>
    </div>
  );
  return (
    <div className="min-h-screen lg:pl-64">
      <aside className="fixed inset-y-0 left-0 hidden w-64 border-r border-line bg-coal lg:block">{side}</aside>
      <ThemeToggle className="fixed right-6 top-4 z-30 hidden lg:grid" />
      <header className="sticky top-0 z-40 flex items-center justify-between border-b border-line bg-coal px-4 py-3 lg:hidden">
        <span className="font-display text-xl italic text-gold">Gella's Couture</span>
        <div className="flex items-center gap-3">
          <ThemeToggle className="!h-9 !w-9" />
          <button onClick={() => setOpen(true)} aria-label="Open menu"><Menu className="h-6 w-6" /></button>
        </div>
      </header>
      {open && (
        <div className="fixed inset-0 z-50 bg-black/60 lg:hidden" onClick={() => setOpen(false)}>
          <motion.aside initial={{ x: -280 }} animate={{ x: 0 }} transition={{ type: 'tween', duration: 0.25 }} className="relative h-full w-72 bg-coal" onClick={(e) => e.stopPropagation()}>
            <button className="absolute right-4 top-6 text-mute" onClick={() => setOpen(false)} aria-label="Close menu"><X className="h-5 w-5" /></button>
            {side}
          </motion.aside>
        </div>
      )}
      <motion.main key={pathname} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.35 }} className="mx-auto max-w-6xl px-4 py-8 sm:px-8 lg:pb-12 lg:pt-20">
        <Outlet />
      </motion.main>
    </div>
  );
}

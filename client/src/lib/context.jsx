import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { api, getToken, setToken, setUnauthorisedHandler } from './api';

const Auth = createContext(null);
export const useAuth = () => useContext(Auth);
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(getToken()));
  useEffect(() => {
    setUnauthorisedHandler(() => { setToken(null); setUser(null); });
    if (getToken()) api('/auth/me').then((d) => setUser(d.user)).catch(() => {}).finally(() => setLoading(false));
  }, []);
  const signIn = (d) => { setToken(d.token); setUser(d.user); return d.user; };
  const logout = async () => { try { await api('/auth/logout', { method: 'POST' }); } catch { /* already signed out */ } setToken(null); setUser(null); };
  const can = (p) => user?.isSuperAdmin || user?.permissions?.includes(p);
  return <Auth.Provider value={{ user, loading, signIn, logout, can }}>{children}</Auth.Provider>;
}

const UI = createContext(null);
export const useUI = () => useContext(UI);
export function UIProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const [dialog, setDialog] = useState(null);
  const resolver = useRef();
  const toast = useCallback((message, kind = 'ok') => {
    const id = Math.random();
    setToasts((t) => [...t, { id, message, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4500);
  }, []);
  const confirm = useCallback((opts) => new Promise((res) => { resolver.current = res; setDialog(opts); }), []);
  const answer = (v) => { resolver.current?.(v); setDialog(null); };
  // Runs an async action, shows a success or error message, returns true if it worked.
  const run = useCallback(async (fn, success) => {
    try { await fn(); if (success) toast(success); return true; } catch (e) { toast(e.message, 'error'); return false; }
  }, [toast]);
  return (
    <UI.Provider value={{ toast, confirm, run }}>
      {children}
      <div className="fixed inset-x-4 bottom-4 z-[70] flex flex-col items-center gap-2 sm:left-auto sm:items-end" role="status">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div key={t.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
              className={`max-w-sm rounded-xl border px-4 py-3 text-sm shadow-xl ${t.kind === 'error' ? 'border-red-900 bg-red-950 text-red-200' : 'border-gold/40 bg-char text-ivory'}`}>{t.message}</motion.div>
          ))}
        </AnimatePresence>
      </div>
      {dialog && (
        <div className="fixed inset-0 z-[60] grid place-items-center bg-black/70 p-4" onClick={() => answer(false)}>
          <div className="card w-full max-w-md" role="alertdialog" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-2xl">{dialog.title}</h3>
            <p className="mt-2 text-sm text-mute">{dialog.message}</p>
            <div className="mt-6 flex justify-end gap-3">
              <button className="btn-line" onClick={() => answer(false)}>Go back</button>
              <button className={dialog.danger ? 'btn-danger' : 'btn-gold'} onClick={() => answer(true)}>{dialog.action || 'Confirm'}</button>
            </div>
          </div>
        </div>
      )}
    </UI.Provider>
  );
}

export function useData(path) {
  const [state, setState] = useState({ data: null, error: null });
  const latest = useRef(0);
  const reload = useCallback(async () => {
    const n = ++latest.current;
    try { const data = await api(path); if (n === latest.current) setState({ data, error: null }); }
    catch (e) { if (n === latest.current) setState((s) => ({ ...s, error: e.message })); }
  }, [path]);
  useEffect(() => { reload(); }, [reload]);
  return { ...state, reload };
}

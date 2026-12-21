import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes, useLocation, Link } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import './index.css';
import { AuthProvider, UIProvider, useAuth } from './lib/context';
import { Spinner } from './components/ui';
import Shell from './components/Shell';
import Home from './pages/Home';
import { Login, Register, Forgot, Reset, Track } from './pages/Auth';
import * as C from './pages/customer';
import * as A from './pages/admin';
import * as A2 from './pages/admin/more';

function Protected({ role, children }) {
  const { user, loading } = useAuth();
  const loc = useLocation();
  if (loading) return <Spinner full />;
  if (!user) return <Navigate to="/login" replace state={{ from: loc.pathname }} />;
  if (user.role !== role) return <Navigate to={user.role === 'admin' ? '/admin' : '/dashboard'} replace />;
  return children;
}
const NotFound = () => (
  <div className="grid min-h-screen place-items-center p-6 text-center"><div>
    <h1 className="text-6xl text-gold">404</h1><p className="mt-3 text-mute">This page doesn't exist.</p>
    <Link to="/" className="btn-line mt-6">Back to home</Link></div></div>
);

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <AuthProvider>
          <UIProvider>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route path="/forgot-password" element={<Forgot />} />
              <Route path="/reset-password" element={<Reset />} />
              <Route path="/track" element={<Track />} />
              <Route path="/dashboard" element={<Protected role="customer"><Shell /></Protected>}>
                <Route index element={<C.Overview />} />
                <Route path="measurements" element={<C.Measurements />} />
                <Route path="gallery" element={<C.Gallery />} />
                <Route path="orders" element={<C.Orders />} />
                <Route path="orders/:id" element={<C.OrderDetail />} />
                <Route path="payments" element={<C.Payments />} />
                <Route path="appointments" element={<C.Appointments />} />
                <Route path="notifications" element={<C.Notifications />} />
                <Route path="settings" element={<C.Settings />} />
              </Route>
              <Route path="/admin" element={<Protected role="admin"><Shell /></Protected>}>
                <Route index element={<A.Overview />} />
                <Route path="customers" element={<A.Customers />} />
                <Route path="customers/:id" element={<A.CustomerDetail />} />
                <Route path="orders" element={<A.Orders />} />
                <Route path="orders/:id" element={<A.OrderDetail />} />
                <Route path="measurements" element={<A2.Measurements />} />
                <Route path="payments" element={<A2.Payments />} />
                <Route path="appointments" element={<A2.Appointments />} />
                <Route path="notifications" element={<C.Notifications />} />
                <Route path="gallery" element={<A2.Gallery />} />
                <Route path="website" element={<A2.Website />} />
                <Route path="staff" element={<A2.Staff />} />
                <Route path="audit" element={<A2.Audit />} />
                <Route path="settings" element={<C.Settings />} />
              </Route>
              <Route path="*" element={<NotFound />} />
            </Routes>
          </UIProvider>
        </AuthProvider>
      </BrowserRouter>
    </MotionConfig>
  </StrictMode>
);

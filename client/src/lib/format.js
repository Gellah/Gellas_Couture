export const STAGES = ['Order Received', 'Measurement Confirmed', 'Design Approved', 'Fabric Preparation', 'Cutting', 'Sewing', 'Finishing', 'Quality Check', 'Ready for Collection', 'Delivered'];
export const FIELDS = {
  women: ['bust', 'underbust', 'waist', 'hips', 'shoulder', 'sleeveLength', 'armhole', 'topLength', 'skirtLength', 'trouserLength', 'thigh', 'knee', 'ankle'],
  men: ['neck', 'chest', 'waist', 'hips', 'shoulder', 'sleeveLength', 'armLength', 'shirtLength', 'trouserLength', 'thigh', 'knee', 'inseam', 'outseam'],
  children: ['age', 'chest', 'waist', 'hips', 'shoulder', 'sleeveLength', 'armhole', 'topLength', 'trouserLength', 'dressLength'],
};
export const CATEGORIES = [['women', 'Women'], ['men', 'Men'], ['children', 'Children']];
export const PERMISSIONS = ['customers', 'measurements', 'styles', 'orders', 'payments', 'appointments', 'notifications', 'content', 'audit'];
export const label = (s = '') => { const t = s.replace(/_/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase(); return t.charAt(0).toUpperCase() + t.slice(1); };
export const money = (n = 0) => new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 2, minimumFractionDigits: 0 }).format(n);
export const date = (d) => (d ? new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Not set');
export const dateTime = (d) => (d ? new Date(d).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '');
export const inputDate = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '');

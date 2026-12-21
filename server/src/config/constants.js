export const STAGES = [
  'Order Received', 'Measurement Confirmed', 'Design Approved', 'Fabric Preparation', 'Cutting',
  'Sewing', 'Finishing', 'Quality Check', 'Ready for Collection', 'Delivered',
];
export const CATEGORIES = ['women', 'men', 'children'];
export const MEASUREMENT_FIELDS = {
  women: ['bust', 'underbust', 'waist', 'hips', 'shoulder', 'sleeveLength', 'armhole', 'topLength', 'skirtLength', 'trouserLength', 'thigh', 'knee', 'ankle'],
  men: ['neck', 'chest', 'waist', 'hips', 'shoulder', 'sleeveLength', 'armLength', 'shirtLength', 'trouserLength', 'thigh', 'knee', 'inseam', 'outseam'],
  children: ['age', 'chest', 'waist', 'hips', 'shoulder', 'sleeveLength', 'armhole', 'topLength', 'trouserLength', 'dressLength'],
};
export const PERMISSIONS = ['customers', 'measurements', 'orders', 'payments', 'appointments', 'notifications', 'content', 'audit'];
export const ORDER_STATUSES = ['active', 'on_hold', 'completed', 'cancelled'];
export const PAYMENT_METHODS = ['cash', 'bank_transfer', 'pos', 'card', 'online', 'other'];
export const PAYMENT_TYPES = ['deposit', 'instalment', 'balance', 'full'];
export const APPOINTMENT_TYPES = ['measurement', 'fitting', 'consultation', 'collection'];
export const APPOINTMENT_STATUSES = ['pending', 'approved', 'rejected', 'completed', 'cancelled'];

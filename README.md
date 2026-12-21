# Gella's Couture

Bespoke fashion website and business management system.

- **Frontend:** React 19, React Router, Tailwind CSS 4, Framer Motion, Lucide React (`client/`)
- **Backend:** Node.js, Express 5, Mongoose 8, JWT, bcrypt (`server/`)
- **Database:** MongoDB Atlas
- **Images:** Cloudinary (local folder fallback in development)
- **API testing:** Postman collection (`postman/`, see `postman/POSTMAN-GUIDE.md`)

## Run it on your computer

You need [Node.js](https://nodejs.org) 22 LTS or newer and a free [MongoDB Atlas](https://www.mongodb.com/atlas) account.

### 1. Create the database
1. In Atlas, create a free cluster.
2. **Database Access** > add a database user with a password.
3. **Network Access** > add your current IP address.
4. **Connect** > **Drivers** > copy the connection string.

### 2. Install
From this folder:
```bash
npm run install:all
```

### 3. Configure
```bash
cp server/.env.example server/.env        # Windows: copy server\.env.example server\.env
```
Open `server/.env` and set:
- `MONGODB_URI`: your Atlas connection string, with your password filled in and `/gellas_couture` before the `?`
- `JWT_SECRET`: a long random string. Generate one with
  `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`

Cloudinary and SMTP can stay empty while developing.

### 4. Create the owner (admin) account
There is no default admin password. Create yours:
```bash
cd server
npm run create-admin -- you@example.com "ChooseAStrongPassword" "Gella"
cd ..
```

### 5. Start
Use two terminals, both in this folder:
```bash
npm run server     # API      -> http://localhost:5050/api
npm run client     # Website  -> http://localhost:5173
```
Open http://localhost:5173. Log in with the owner account to reach `/admin`. Register from the homepage to see the customer side.

## First things to do as the owner
1. **Website**: add your phone, address, social links, photos of your work and real testimonials. Your newest published photo becomes the homepage hero image.
2. **Appointments**: open some time slots, or customers will have nothing to book.
3. **Staff** (optional): add team members and tick only the sections they may access.

## Project structure
```
server/src/
  config/       environment, database connection, constants (stages, measurement fields)
  models/       Mongoose schemas
  routes/       every REST endpoint, in one readable file
  middleware/   JWT auth, roles and permissions, uploads, error handling
  validators/   Zod request validation
  controllers/  request handlers
  services/     storage, notifications, mail, audit log, orders, appointments
client/src/
  pages/        homepage, auth, customer dashboard, admin dashboard
  components/   shared UI and dashboard layout
  lib/          API client, auth context, formatting
postman/        collection, environment, guide
```

## How some rules work
- **Payments** are recorded as `pending`. Only an explicit *Verify* makes them count towards a balance. A gateway such as Paystack or Flutterwave can be added by creating a payment with its own `provider` and verifying it from a signature-checked webhook.
- **Measurements**: each save appends a `MeasurementHistory` record. New orders take a snapshot of the latest verified measurements (or the current ones if none are verified).
- **Appointments**: a slot is claimed with one atomic database update, so it cannot be booked twice.
- **Order tracking** without logging in needs the order ID *and* the account's email or phone number.
- **Deleting customers** is refused once they have orders or payments. Deactivate them instead.
- **Email**: password links are sent over SMTP when configured, and printed in the server terminal in development otherwise. In-app notifications all pass through `services/notify.js`, which is where an email channel would be added.

## Deploying (example: Render)
Express serves the built React app, so this deploys as a single web service.

1. Push the project to GitHub (`.env` is git-ignored; keep it that way).
2. Create a **Web Service** from the repository.
3. Build command: `npm run build`
4. Start command: `npm start`
5. Set environment variables:

| Variable | Value |
|---|---|
| `NODE_ENV` | `production` |
| `MONGODB_URI` | your Atlas connection string |
| `JWT_SECRET` | a new random secret (not your local one) |
| `CLIENT_URL` | your live URL, e.g. `https://gellas-couture.onrender.com` |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | from your Cloudinary dashboard (required) |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` | your email provider (needed for "forgot password") |
| `TRUST_PROXY` | `1` |

6. Allow your host to reach Atlas under **Network Access**.
7. Run `npm run create-admin -- ...` once against the production database (from your computer with that `MONGODB_URI`, or from the host's shell).

## Sample data
Nothing in the app is hardcoded sample data. If you want placeholder testimonials while developing: `npm run seed:demo` in `server/` (and `npm run seed:demo -- --remove` to delete them).

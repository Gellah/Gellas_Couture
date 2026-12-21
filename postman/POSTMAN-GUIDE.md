# Testing the API with Postman

Files in this folder:

| File | What it is |
|---|---|
| `Gellas-Couture-API.postman_collection.json` | 16 folders of requests with automated checks and a saved example response on each |
| `Gellas-Couture-Local.postman_environment.json` | Base URL, login details, tokens and IDs |
| `sample-image.png` | A small image for the upload requests |

The collection covers all 83 routes in `server/src/routes/index.js`. React does not need to be running.

## 1. Start the backend
Follow steps 1-4 in the main README, then:
```bash
npm run server
```
You should see `Gella's Couture API running at http://localhost:5050/api`.

> Running the collection creates test customers, orders and payments. Use a separate database for it, e.g. change `/gellas_couture` to `/gellas_couture_test` in `MONGODB_URI` (and run `create-admin` again for that database).

## 2. Import
1. Postman > **Import** > drop in both `.json` files.
2. Top-right environment dropdown > **Gella's Couture - Local**.

## 3. Configure the environment
| Variable | You set it? | Meaning |
|---|---|---|
| `baseUrl` | Already set | `http://localhost:5050/api` |
| `adminEmail` | **Yes** | The email you passed to `create-admin` |
| `adminPassword` | **Yes** | The password you passed to `create-admin` |
| `paystackSecretKey` | Only for folder 15 | Your Paystack **test** secret key (`sk_test_...`). Leave empty to skip folder 15 |
| `token` | No, automatic | Most recently saved main login token |
| `adminToken` | No, automatic | Saved by *Admin login* |
| `customerToken` | No, automatic | Saved by *Register customer* / *Customer login* |
| `customerId` | No, automatic | e.g. `GC-2026-0001` |
| `orderId` | No, automatic | Saved by *Customer: place an order* |

## 4. How authentication works
Login and register return a JWT:
```json
{ "success": true, "token": "eyJhbGciOi...", "user": { "role": "customer" } }
```
The request's **Scripts > Post-response** tab stores it with `pm.environment.set(...)`. Every protected request has **Authorization > Bearer Token** set to `{{adminToken}}` or `{{customerToken}}`, so you never copy a token by hand.

Logging out or changing a password invalidates that user's existing tokens. If you get a 401, run the relevant login request again.

## 5a. Testing as a customer
1. `01. Customer Registration > Register customer` (creates a fresh customer and saves its token)
2. `04. Measurements > Customer: save measurements`
3. `07. Orders > Customer: place an order` (the style details are part of the order; needs step 2)
4. `07. Orders > Customer: edit design details while Order Received`
5. `07. Orders > Customer: view one order`
6. `09. Payments > Customer: payment history and balance`
7. `11. Notifications > Customer: mark all as read`

To book an appointment, an admin must open a slot first (`10. Appointments > Admin: open slot A`).

## 5b. Testing as an administrator
1. Set `adminEmail` and `adminPassword`, then run `02. Authentication > Admin login`
2. `03. Customer Management` for listing, searching, editing, deactivating
3. `04. Measurements > Admin: verify measurements`
4. `07. Orders > Admin: price and assign an order`
5. `08. Production Tracking > Admin: move to Cutting with a note`
6. `09. Payments > Admin: record a deposit`, then `Admin: verify the deposit`
7. `10. Appointments` for slots, approval, rescheduling
8. `12. Admin Management` for statistics, staff permissions, audit log, website content

Requests that use `{{customerId}}` or `{{orderId}}` need a customer and order to exist, so run the customer steps first.

## 5c. Run everything at once
Right-click the collection > **Run collection** > keep the order as is > **Run**. It goes through registration to cleanup, including the failure cases. (Folder 15 is skipped unless `paystackSecretKey` is set.)

For folder `14. Image Uploads`, Postman needs you to pick the file first: open each `form-data` request, go to **Body**, and select `sample-image.png` for every file row. Or untick folder 14 in the runner.

From a terminal, with Newman (uploads work without picking anything):
```bash
cd postman
npx newman run Gellas-Couture-API.postman_collection.json \
  -e Gellas-Couture-Local.postman_environment.json \
  --env-var adminEmail=you@example.com --env-var 'adminPassword=YourPassword'
# add --env-var paystackSecretKey=sk_test_... to include folder 15
```

The password-reset requests need `NODE_ENV=development` and `EXPOSE_RESET_TOKEN=true` (both are the defaults in `.env.example`).

## 5d. Testing online payments (Paystack)
Folder `15. Paystack Online Payments` runs only if both of these are set to the **same test key**: `PAYSTACK_SECRET_KEY` in `server/.env` (restart the server after adding it) and `paystackSecretKey` in the Postman environment. If the Postman variable is empty, the folder is skipped and nothing fails.

What it does: creates a priced order, starts an online payment as the customer, then plays the part of Paystack by sending webhook requests signed with HMAC-SHA512 (the same method Paystack uses). It checks that a bad signature is refused, a wrong amount is not counted, a valid payment is verified once, and repeats change nothing.

This does not move real money. In a real browser test, use the website's **Pay now** button with Paystack's test card.

## 6. Request and response structure
Every request has a saved example (click the arrow beside it in the sidebar) showing a real response.

Success:
```json
{ "success": true, "order": { "orderNumber": "GC-ORD-2026-0001", "stage": "Cutting" } }
```
Paginated lists (`?page=1&limit=20`):
```json
{ "success": true, "items": [], "total": 0, "page": 1, "pages": 0 }
```
Errors:
```json
{ "success": false, "message": "Validation failed",
  "errors": [{ "field": "email", "message": "Enter a valid email address" }] }
```

| Status | Meaning |
|---|---|
| 200 / 201 | OK / created |
| 400 | Invalid input; see `message` and `errors` |
| 401 | Missing, invalid or expired token; wrong login |
| 403 | Logged in, but wrong role, missing permission or deactivated account |
| 404 | Not found (also returned for another customer's records) |
| 409 | Conflict: duplicate email, slot already booked, record must be retained, etc. |
| 429 | Rate limited; raise `AUTH_RATE_LIMIT_MAX` in `.env` if you hit this while testing |
| 500 | Server error; check the backend terminal |

## 7. Endpoint overview
All paths are relative to `{{baseUrl}}`.

| Area | Endpoints |
|---|---|
| Health and public | `POST /webhooks/paystack` (Paystack only, signature checked), `GET /health`, `GET /public/showcase`, `GET /public/testimonials`, `GET /public/settings`, `POST /public/track` |
| Auth | `POST /auth/register`, `/auth/login`, `/auth/logout`, `/auth/forgot-password`, `/auth/reset-password`; `GET /auth/me`; `PATCH /auth/change-password` |
| Notifications | `GET /notifications`, `PATCH /notifications/read-all`, `PATCH /notifications/:id/read`, `DELETE /notifications/:id` |
| Customer profile | `GET /me/dashboard`, `GET` `PATCH /me/profile` |
| Customer measurements | `GET` `PUT /me/measurements`, `GET /me/measurements/history` |
| Customer orders | `GET` `POST /me/orders` (JSON or multipart with `images`), `GET` `PATCH /me/orders/:id`, `PATCH /me/orders/:id/cancel` |
| Customer payments | `GET /me/payments`, `POST /me/orders/:id/pay` (starts Paystack checkout), `GET /me/payments/paystack/verify?reference=` |
| Customer appointments | `GET /me/slots`, `GET` `POST /me/appointments`, `PATCH /me/appointments/:id/reschedule`, `PATCH /me/appointments/:id/cancel` |
| Admin stats | `GET /admin/stats` |
| Admin customers | `GET` `POST /admin/customers`, `GET` `PATCH` `DELETE /admin/customers/:id`, `PATCH /admin/customers/:id/status`, `POST /admin/customers/:id/password-link` |
| Admin measurements | `GET /admin/measurements`, `GET` `PUT /admin/customers/:id/measurements`, `PATCH .../measurements/verify`, `GET .../measurements/history` |
| Admin orders | `GET` `POST /admin/orders`, `GET` `PATCH /admin/orders/:id`, `PATCH /admin/orders/:id/cancel` |
| Admin production | `GET` `POST /admin/orders/:id/production` |
| Admin payments | `GET` `POST /admin/payments`, `GET /admin/payments/outstanding`, `PATCH /admin/payments/:id/verify`, `PATCH /admin/payments/:id/reject` |
| Admin appointments | `GET` `POST /admin/slots`, `DELETE /admin/slots/:id`, `GET /admin/appointments`, `PATCH /admin/appointments/:id/status`, `.../reschedule`, `.../notes` |
| Admin messaging | `POST /admin/notifications` |
| Staff (owner only) | `GET` `POST /admin/staff`, `PATCH` `DELETE /admin/staff/:id` |
| Audit | `GET /admin/audit-logs` |
| Website content | `GET` `POST /admin/showcase`, `PATCH` `DELETE /admin/showcase/:id`, `GET` `POST /admin/testimonials`, `PATCH` `DELETE /admin/testimonials/:id`, `PUT /admin/settings` |

`:id` for a customer accepts `GC-2026-0001` or the database `_id`; for an order it accepts `GC-ORD-2026-0001` or the `_id`.

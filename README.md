# TravelZen 🛫

A full-stack travel booking web application built with **Node.js / Express** (backend) and **Vanilla HTML/CSS/JS** (frontend), with a **MongoDB Atlas** database.

---

## 🚀 Quick Start

### 1. Install dependencies
```bash
npm install
```

### 2. Set up environment variables
```bash
cp .env.example .env
```
Edit `.env` and fill in your actual values:
- `MONGO_URI` — Your MongoDB Atlas connection string
- `JWT_SECRET` — A strong random secret key
- `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` — Razorpay test keys (optional, Demo mode works without them)

### 3. Run the development server
```bash
npm run dev
```

Open `http://localhost:3000` in your browser.

---

## 🏗️ Project Structure

```
TravelZen/
├── backend/
│   ├── server.js          # Express app entry point
│   ├── models/
│   │   ├── User.js
│   │   ├── Package.js
│   │   ├── Booking.js
│   │   └── Review.js
│   ├── routes/
│   │   ├── auth.js
│   │   ├── packages.js
│   │   ├── bookings.js
│   │   ├── payment.js
│   │   └── wishlist.js
│   └── middleware/
│       ├── auth.js
│       ├── rateLimiter.js
│       └── errorHandler.js
├── public/
│   ├── home.html
│   ├── packages.html
│   ├── details.html
│   ├── booking.html
│   ├── payment.html
│   ├── bookings.html
│   ├── dashboard.html
│   ├── admin.html
│   ├── login.html
│   ├── css/style.css
│   └── js/main.js
├── .env                   # ⚠️ Not committed to Git
├── .env.example
├── .gitignore
└── package.json
```

---

## 🔐 Security Features
- Environment variables for all secrets (no hardcoded keys)
- JWT authentication (7-day expiry)
- Role forced to `user` on registration (can't self-assign admin)
- `helmet` security headers
- `express-rate-limit` — 10 req/15min on auth routes
- `express-mongo-sanitize` — NoSQL injection prevention
- CORS allowed origins configured
- File upload validation (type + size limits)

---

## 💳 Payment
- Integrated with **Razorpay** (test mode)
- Coupons: `TRAVEL10` (10% off), `ZEN20` (20% off)
- Demo mode: works without Razorpay keys
- Payment signature verified server-side

---

## 🧑‍💼 Admin Access

Default admin credentials (for development):
- **Email:** `jasperjas@gmail.com`
- **Password:** `jasperwin`

> ⚠️ Change this before production deployment!

---

## 📦 API Endpoints

| Method | Route | Auth | Description |
|--------|-------|------|-------------|
| POST | `/api/auth/register` | — | Register new user |
| POST | `/api/auth/login` | — | Login |
| GET | `/api/auth/me` | User | Get profile |
| GET | `/api/packages` | — | List packages (with search/filter) |
| GET | `/api/packages/:id` | — | Package details |
| POST | `/api/packages` | Admin | Add package |
| PUT | `/api/packages/:id` | Admin | Edit package |
| DELETE | `/api/packages/:id` | Admin | Delete package |
| GET | `/api/bookings/my` | User | My bookings |
| GET | `/api/bookings` | Admin | All bookings |
| GET | `/api/bookings/stats` | Admin | Analytics stats |
| POST | `/api/bookings` | User | Create booking |
| PATCH | `/api/bookings/:id/cancel` | Owner/Admin | Cancel booking |
| POST | `/api/payment/create-order` | User | Create Razorpay order |
| POST | `/api/payment/verify` | User | Verify payment |
| GET | `/api/wishlist` | User | Get wishlist |
| POST | `/api/wishlist/toggle` | User | Add/remove from wishlist |
| GET | `/api/packages/:id/reviews` | — | Package reviews |
| POST | `/api/packages/:id/reviews` | User | Submit review |

---

## 🛠️ Tech Stack

| Layer | Technology |
|-------|------------|
| Backend | Node.js, Express.js |
| Database | MongoDB Atlas (Mongoose) |
| Auth | JWT (jsonwebtoken), bcryptjs |
| Security | helmet, cors, express-rate-limit, express-mongo-sanitize |
| Payment | Razorpay |
| Frontend | Vanilla HTML, CSS, JavaScript |
| Charts | Chart.js |
| Icons | Font Awesome 6 |
| Fonts | Google Fonts (Poppins) |

---

## 📝 Scripts

```bash
npm start      # Production start
npm run dev    # Development (nodemon)
```
"# TravelZen" 
"# TravelZen" 

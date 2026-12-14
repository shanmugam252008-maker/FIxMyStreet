# FixMyStreet

**Report Locally. Escalate Automatically. Resolve Transparently.**

FixMyStreet is a full-stack MERN civic issue reporting platform that helps citizens report local infrastructure problems, routes complaints to the appropriate local authorities, and provides transparent tracking until resolution.

## Problem Statement

Citizens often struggle to report civic issues (potholes, garbage, broken streetlights, water leakage, etc.) to the right authority. Complaints get lost, there is no tracking, and accountability is unclear. FixMyStreet provides a single platform to report issues with location evidence, identify responsible authorities, notify them, and track progress publicly.

## Key Features

### Citizen
- Register/login with JWT authentication
- Report issues with category, description, severity, and photo uploads
- Auto-detect location (browser geolocation) or pick on an interactive Leaflet map
- Reverse geocoding (OpenStreetMap Nominatim) to detect address/area
- Duplicate complaint detection (nearby + text similarity) with option to support existing complaint
- Upvote/support complaints (one upvote per user per issue)
- Track complaint status timeline
- Personal dashboard and "My Complaints" view
- WhatsApp notification consent and confirmation (dev mode fallback supported)

### Admin
- Dashboard with real-time stats (total, pending, critical, resolved, overdue)
- View/search/filter all complaints
- Assign complaints to authorities/departments
- Update complaint status and view history
- Authority directory management (API)
- Notification delivery logs
- Analytics (category/status/priority/district/department breakdown)

### Authority / Officer
- Authority dashboard for assigned complaints
- Acknowledge, start work, and mark resolved
- Status updates recorded in complaint history

### Smart Platform Capabilities
- **Location & authority identification:** reverse geocode + district/category-based authority matching + constituency boundary lookup (point-in-polygon when boundary data exists)
- **Priority scoring:** transparent rule-based score (severity, upvotes, affected people, age, category urgency) normalized to 0–100
- **WhatsApp notifications:** WhatsApp Business Cloud API integration with dev-mode fallback, notification logs, duplicate suppression, and webhook status handling
- **Escalation:** scheduled background job (node-cron) flags reminders/escalations/overdue complaints based on configurable time rules
- **Public accountability dashboard:** public stats and charts from real database records

## Tech Stack

**Frontend**
- React.js (Vite)
- Tailwind CSS
- React Router DOM
- Axios
- Lucide React Icons
- React Hot Toast
- Leaflet + React-Leaflet
- Recharts

**Backend**
- Node.js + Express.js
- MongoDB + Mongoose
- JWT Authentication + bcrypt
- Socket.IO (configured)
- Multer (image uploads)
- node-cron (escalation jobs)

**Integrations**
- MongoDB Atlas (database)
- Cloudinary (image storage, with local fallback)
- OpenStreetMap + Leaflet (maps)
- Nominatim (reverse geocoding)
- WhatsApp Business Cloud API (notifications, dev-mode fallback)

## Project Structure

```text
FixMyStreet/
  frontend/                 # React + Vite app
    src/
      components/           # Reusable UI components
      pages/                # Auth, citizen, admin, authority pages
      context/              # Auth context
      services/             # API client
      utils/                # Helpers
  backend/                  # Express API
    config/                 # DB and Cloudinary config
    controllers/            # Route handlers
    models/                 # Mongoose schemas
    routes/                 # API routes
    middleware/             # Auth, role, upload, error handling
    services/               # Location, authority, priority, duplicate, WhatsApp, escalation
    jobs/                   # Scheduled escalation job
    utils/                  # Helpers (ApiError, complaint ID, seed)
  README.md
```

## Database Design (MongoDB / Mongoose)

Main collections:
- **users**: citizen/admin/authority accounts (password hashed, role-based)
- **issues**: complaints with GeoJSON location (2dsphere index), status, priority, assignment, images
- **authorities**: department/authority directory (district/category/area mapping)
- **votes**: one upvote per user per issue (unique compound index)
- **issuehistories**: status change timeline and comments
- **notifications**: WhatsApp/dev notification logs and delivery status
- **escalations**: escalation records and levels
- **constituencies**: constituency boundaries (GeoJSON) for point-in-polygon MLA/constituency lookup

## API Overview

### Auth
- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/auth/me`
- `POST /api/auth/forgot-password`

### Issues
- `POST /api/issues` (multipart, images)
- `GET /api/issues` (filters/search/sort/pagination)
- `GET /api/issues/stats/public`
- `GET /api/issues/my-reports`
- `GET /api/issues/:id`
- `PATCH /api/issues/:id/status`
- `DELETE /api/issues/:id`
- `POST /api/issues/:id/upvote`
- `DELETE /api/issues/:id/upvote`
- `POST /api/issues/check-duplicates`

### Location
- `GET /api/location/reverse-geocode?lat=&lng=`
- `GET /api/location/nearby-issues?lat=&lng=&radius=`
- `POST /api/location/identify-authority`

### Authorities
- `GET /api/authorities`
- `GET /api/authorities/:id`
- `POST /api/authorities` (admin)
- `PATCH /api/authorities/:id` (admin)
- `GET /api/authorities/dashboard/me` (authority/admin)

### Admin
- `GET /api/admin/dashboard`
- `GET /api/admin/issues`
- `PATCH /api/admin/issues/:id/assign`
- `GET /api/admin/analytics`
- `GET /api/admin/notifications`

### Notifications / Webhooks
- `GET /api/notifications` (admin)
- `POST /api/notifications/send` (admin/manual)
- `GET/POST /api/webhooks/whatsapp` (Meta webhook verification/events)

### Escalations
- `GET /api/escalations` (admin)
- `POST /api/escalations/process` (admin/manual trigger)

## Setup & Installation

### Prerequisites
- Node.js 18+
- MongoDB Atlas URI (or local MongoDB)
- (Optional) Cloudinary credentials
- (Optional) WhatsApp Business Cloud API credentials

### 1. Clone and install

```bash
# Backend
cd backend
npm install

# Frontend
cd ../frontend
npm install
```

### 2. Configure environment variables

Create `backend/.env` from `backend/.env.example` and `frontend/.env` from `frontend/.env.example`.

**Backend (`backend/.env`)**
```env
PORT=5000
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_long_random_secret
JWT_EXPIRES_IN=7d

CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=

WHATSAPP_TOKEN=
WHATSAPP_PHONE_NUMBER_ID=
WHATSAPP_VERIFY_TOKEN=
WHATSAPP_BUSINESS_ACCOUNT_ID=

CLIENT_URL=http://localhost:5173
NODE_ENV=development
WHATSAPP_DEV_MODE=true
```

**Frontend (`frontend/.env`)**
```env
VITE_API_URL=http://localhost:5000/api
```

### 3. (Optional) Seed demo authorities

```bash
cd backend
node utils/seedAuthorities.js
```

This inserts sample authority records (with placeholder contact details) for demo routing.

### 4. Run the app

```bash
# Terminal 1 - backend
cd backend
npm run dev

# Terminal 2 - frontend
cd frontend
npm run dev
```

- Frontend: http://localhost:5173
- Backend: http://localhost:5000

## WhatsApp Integration Notes

- The app uses the WhatsApp Business Cloud API when credentials are configured.
- In development, set `WHATSAPP_DEV_MODE=true` to log messages to the server console instead of sending real WhatsApp messages.
- The system **does not claim delivery** unless the API response confirms submission; all attempts are logged in the `notifications` collection.
- Webhook endpoint (`/api/webhooks/whatsapp`) supports verification and status updates.
- For production, use approved WhatsApp templates as required by Meta policies.

## Location & Authority Mapping Notes

- Reverse geocoding uses OpenStreetMap Nominatim (respecting usage policy with a User-Agent and graceful fallback).
- Authority routing uses a verified directory (district/category/authority type matching). If no confident match is found, the complaint is marked for **manual assignment**.
- Constituency identification supports GeoJSON boundary point-in-polygon matching when constituency boundary data is present.
- The project **does not fabricate official contact numbers**. Seed data uses placeholders.

## Security

- Password hashing with bcrypt
- JWT authentication
- Role-based authorization middleware (backend-enforced)
- Input validation and Mongoose schema validation
- MongoDB sanitization (`express-mongo-sanitize`)
- Rate limiting and Helmet headers
- CORS configured for client origin
- File upload type/size limits
- No secrets exposed to frontend

## Testing

Basic API tests can be added/run with Jest + Supertest (test scaffolding is included in the project structure). Recommended manual test flows:

1. Register citizen -> login -> report issue with photo + map location
2. Check duplicate detection by submitting similar nearby issue
3. Upvote issue (and verify duplicate upvote prevention)
4. Admin login -> assign authority -> update status
5. Authority dashboard -> update progress/resolve
6. Verify notification logs and escalation records

## Deployment (High-Level)

- **Frontend:** Vercel/Netlify (set `VITE_API_URL` to deployed backend API)
- **Backend:** Render/Railway/Azure App Service (set env vars, enable HTTPS)
- **Database:** MongoDB Atlas
- **Images:** Cloudinary
- Configure WhatsApp webhook URL to `https://<your-backend>/api/webhooks/whatsapp`

## Code0 AI Development Experience

This project was built with AI-assisted development (Code0/OpenCode) using a module-by-module workflow:
- Planned architecture and data models from the product spec
- Implemented backend foundation first (auth, models, services, APIs)
- Added core civic features (geolocation, duplicate detection, priority scoring, notifications, escalation)
- Built a React frontend with role-based dashboards and end-to-end complaint flows
- Iterated with practical fallbacks (local image storage and WhatsApp dev mode) to keep the app demonstrable without secrets

AI assistance accelerated scaffolding and boilerplate, while the implementation keeps key business logic explicit (priority scoring, authority routing, escalation rules, and notification logging) for maintainability.

## Known Limitations

- WhatsApp real delivery requires valid Meta credentials and approved templates; dev mode logs messages locally.
- Constituency auto-identification is only as accurate as the boundary data loaded into the database (sample boundary data not bundled).
- Authority contact data must be verified before production use; seed data uses placeholders.
- Reverse geocoding depends on Nominatim availability/rate limits; the app falls back gracefully.
- Automated tests are minimal and should be expanded for production.
- No email/SMS provider is configured for password reset (endpoint returns a safe generic response).

## Screenshots

Add screenshots after running the app:
- Landing page
- Report issue flow (map + duplicate detection)
- Complaint details & timeline
- Citizen dashboard
- Admin dashboard
- Public accountability dashboard

## License

This project is provided for educational and civic-tech demonstration purposes.
#   F I x M y S t r e e t  
 
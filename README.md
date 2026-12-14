# FixMyStreet

**Report Locally. Escalate Automatically. Resolve Transparently.**
## Features - Login - Register - Report Issues - Track Complaints

FixMyStreet is a full-stack MERN civic issue reporting platform that helps citizens report local infrastructure problems, routes complaints to the appropriate local authorities, and tracks progress transparently until resolution.

The platform is designed for issues such as potholes, uncollected garbage, damaged streetlights, and water leakage. Citizens can submit reports with photos and location details; administrators can review and assign them; and officers can update their progress.

---

## Table of Contents 

- Problem
- Features
- Technology Stack
- Application Architecture
- Project Structure
- Database Design
- API Overview
- Getting Started
- Running the Application
- WhatsApp Integration
- Location and Authority Mapping
- Security
- Testing
- Screenshots and Demo
- AI-Assisted Development with Code0
- Known Limitations
- Deployment
- License

---

## Problem

Citizens often find it difficult to identify the correct department for a civic complaint. Reports may be lost, updates can be difficult to obtain, and accountability is unclear.

FixMyStreet provides one place to report local issues, attach evidence, identify a likely responsible authority, notify the relevant team, and follow the complaint's status.

## Features

### Citizen

- Register and log in using JWT authentication.
- Submit complaints with a category, description, severity, and photos.
- Detect the user's location through browser geolocation or select a point on an interactive map.
- Convert coordinates into a readable address using OpenStreetMap Nominatim reverse geocoding.
- Detect potentially similar nearby complaints using location and text similarity.
- Support an existing complaint instead of creating a duplicate.
- Upvote complaints, with one vote per user per issue.
- View complaint status history and a personal dashboard.
- Choose whether to consent to WhatsApp notifications.

### Administrator

- View dashboard statistics, including total, pending, critical, resolved, and overdue complaints.
- Search, filter, and review submitted complaints.
- Assign complaints to authorities or departments.
- Update complaint status and review its history.
- Manage the authority directory through the API.
- Review notification delivery logs.
- View analytics by category, status, priority, district, and department.

### Authority / Officer

- View complaints assigned to the authority.
- Acknowledge a complaint, mark work as started, and mark it as resolved.
- Record progress through status updates that are added to the complaint history.

### Smart Platform Capabilities

- **Location-based routing:** Uses reverse geocoding and district/category-based matching to identify a likely authority. Constituency boundary lookup is supported when GeoJSON boundary data is available.
- **Priority scoring:** Calculates a transparent score from 0–100 using severity, upvotes, affected people, complaint age, and category urgency.
- **WhatsApp notifications:** Supports the WhatsApp Business Cloud API, development-mode fallback, notification logs, duplicate suppression, and webhook status handling.
- **Escalation workflow:** Uses scheduled background jobs to flag reminders, escalations, and overdue complaints according to configurable rules.
- **Public accountability:** Displays public statistics and charts based on database records.

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React, Vite, Tailwind CSS, React Router DOM, Axios |
| UI and visualization | Lucide React, React Hot Toast, Recharts |
| Maps and location | Leaflet, React-Leaflet, OpenStreetMap, Nominatim |
| Backend | Node.js, Express.js |
| Database | MongoDB, Mongoose |
| Authentication and security | JWT, bcrypt, Helmet, express-mongo-sanitize, rate limiting |
| File uploads | Multer, Cloudinary (with local fallback) |
| Background processing | node-cron |
| Real-time capability | Socket.IO (configured) |
| Notifications | WhatsApp Business Cloud API |

## Application Architecture

FixMyStreet follows a client-server architecture:

1. **React frontend:** Provides citizen, administrator, authority, and public-facing screens. It sends API requests to the backend.
2. **Express REST API:** Handles authentication, validation, complaint workflows, role-based access, and business logic.
3. **MongoDB database:** Stores users, complaints, authority information, votes, status history, notifications, and escalation records.
4. **Supporting services:** Integrate maps and reverse geocoding, image storage, WhatsApp notifications, and scheduled escalation jobs.

### Architecture Diagram

```text
Citizen / Admin / Officer
          |
          v
 React + Vite Frontend
          |
       REST API
          |
          v
   Node.js + Express
          |
   ---------------------
   |        |          |
MongoDB  Services   Scheduled Jobs
          |
   -----------------------------
   |             |             |
Maps/Location  Cloudinary   WhatsApp API
```

## Project Structure

```text
FixMyStreet/
├── frontend/
│   ├── src/
│   │   ├── components/    # Reusable UI components
│   │   ├── pages/         # Auth, citizen, admin, authority pages
│   │   ├── context/       # Authentication context
│   │   ├── services/      # API client and service calls
│   │   └── utils/         # Frontend helpers
│   └── .env.example
├── backend/
│   ├── config/            # Database and Cloudinary configuration
│   ├── controllers/       # Request handlers
│   ├── models/            # Mongoose schemas
│   ├── routes/            # API routes
│   ├── middleware/        # Auth, roles, uploads, error handling
│   ├── services/          # Location, authority, priority, duplicate,
│   │                      # WhatsApp and escalation logic
│   ├── jobs/              # Scheduled escalation jobs
│   ├── utils/             # Helpers, IDs and seed scripts
│   └── .env.example
└── README.md
```

## Database Design

The application uses MongoDB with Mongoose. Its main collections are:

- **users:** Citizen, administrator, and authority accounts; passwords are stored as hashes.
- **issues:** Complaint details, GeoJSON location, status, priority, assignment, and image references.
- **authorities:** Department and authority directory with district, category, and area mappings.
- **votes:** Complaint upvotes, with a unique compound index to prevent duplicate votes.
- **issuehistories:** Status changes and comments forming the complaint timeline.
- **notifications:** WhatsApp or development-mode notification logs and delivery status.
- **escalations:** Escalation records and levels.
- **constituencies:** GeoJSON constituency boundaries used for point-in-polygon lookup when data is available.

## API Overview

All routes below are relative to `/api`.

### Authentication

- `POST /auth/register`
- `POST /auth/login`
- `GET /auth/me`
- `POST /auth/forgot-password`

### Issues

- `POST /issues`
- `GET /issues`
- `GET /issues/stats/public`
- `GET /issues/my-reports`
- `GET /issues/:id`
- `PATCH /issues/:id/status`
- `DELETE /issues/:id`
- `POST /issues/:id/upvote`
- `DELETE /issues/:id/upvote`
- `POST /issues/check-duplicates`

### Location

- `GET /location/reverse-geocode`
- `GET /location/nearby-issues`
- `POST /location/identify-authority`

### Authorities

- `GET /authorities`
- `GET /authorities/:id`
- `POST /authorities`
- `PATCH /authorities/:id`
- `GET /authorities/dashboard/me`

### Admin

- `GET /admin/dashboard`
- `GET /admin/issues`
- `PATCH /admin/issues/:id/assign`
- `GET /admin/analytics`
- `GET /admin/notifications`

### Notifications / Webhooks

- `GET /notifications`
- `POST /notifications/send`
- `GET/POST /webhooks/whatsapp`

### Escalations

- `GET /escalations`
- `POST /escalations/process`

Some endpoints are restricted to administrators or authority accounts.

## Getting Started

### Prerequisites

- Node.js 18 or later
- npm
- MongoDB Atlas connection string or a local MongoDB instance
- Optional: Cloudinary credentials for cloud image storage
- Optional: WhatsApp Business Cloud API credentials for real WhatsApp integration

### 1. Clone the Repository

```bash
git clone <YOUR_PUBLIC_GITHUB_REPOSITORY_URL>
cd FixMyStreet
```

Replace the placeholder with the URL of your public GitHub repository.

### 2. Install Dependencies

Open a terminal in the project root and install the backend and frontend dependencies separately:

```bash
# Backend
cd backend
npm install

# Frontend
cd ../frontend
npm install
```

### 3. Configure Environment Variables

Create `backend/.env` using `backend/.env.example` as a template:

**Backend (backend/.env)**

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

Create `frontend/.env` using `frontend/.env.example`:

**Frontend (frontend/.env)**

```env
VITE_API_URL=http://localhost:5000/api
```

Use your own credentials. Do not commit `.env` files, passwords, API tokens, or other secrets to GitHub.

### 4. Optional: Seed Demo Authorities

If you want sample authority records for local demonstration, run:

```bash
cd backend
node utils/seedAuthorities.js
```

The seed script inserts sample records with placeholder contact details. Verify authority information before using it in a real deployment.

## Running the Application

Run the backend and frontend in two separate terminals.

### Terminal 1 — Backend

```bash
cd backend
npm run dev
```

The backend runs at:

`http://localhost:5000`

### Terminal 2 — Frontend

```bash
cd frontend
npm run dev
```

The Vite development server runs at:

`http://localhost:5173`

Open `http://localhost:5173` in your browser.

## WhatsApp Integration

- When valid credentials are configured, the application can use the WhatsApp Business Cloud API.
- For local development, set `WHATSAPP_DEV_MODE=true`. Messages are logged by the server instead of being sent to real WhatsApp users.
- The application does not report a message as delivered unless the API response confirms submission. Attempts are recorded in the `notifications` collection.
- The webhook endpoint supports Meta verification and message-status updates.
- Production use requires compliance with Meta requirements, including approved templates where applicable.

## Location and Authority Mapping

- Reverse geocoding uses OpenStreetMap Nominatim and includes graceful fallback handling.
- Authority matching uses the configured directory and district/category/authority-type information.
- If the system cannot find a sufficiently confident match, the complaint is marked for manual assignment.
- Constituency identification can use GeoJSON boundary point-in-polygon matching when boundary data has been added.
- The project does not fabricate official contact numbers. Seed data contains placeholders and must not be treated as verified contact information.

## Security

The project includes the following security measures:

- Password hashing with bcrypt.
- JWT-based authentication.
- Backend-enforced role-based authorization.
- Input and Mongoose schema validation.
- MongoDB sanitization with `express-mongo-sanitize`.
- Rate limiting and Helmet security headers.
- CORS configured for the client origin.
- File upload type and size limits.
- Secrets kept out of frontend code.

## Testing

The project includes test scaffolding intended for Jest and Supertest. Automated test coverage is currently minimal, so the following manual flows are recommended:

1. Register a citizen account and log in.
2. Submit a complaint with a photo and map location.
3. Submit a similar nearby complaint and inspect duplicate detection.
4. Upvote a complaint and verify that a user cannot upvote it twice.
5. Log in as an administrator, assign an authority, and update the complaint status.
6. Log in as an authority and update progress or resolve the complaint.
7. Review notification logs and escalation records.

## Screenshots and Demo



 Landing page / public dashboard.
 <img width="1920" height="1080" alt="image" src="https://github.com/user-attachments/assets/fe0993b6-2177-41a9-af6c-8f5b38b8744a" />

 Citizen report form with map and location selection.
 <img width="1920" height="1080" alt="image" src="https://github.com/user-attachments/assets/f0a8af61-f8b9-4292-b70e-4e2a4e660706" />

   
 Complaint details and status timeline.
 <img width="1920" height="1080" alt="image" src="https://github.com/user-attachments/assets/cf703558-f0cc-4cba-86f6-000e70f4d627" />

 Citizen dashboard.
 <img width="1920" height="1080" alt="image" src="https://github.com/user-attachments/assets/f4ed0344-e089-48b5-8539-711cd4f0b10a" />
<img width="1920" height="1080" alt="image" src="https://github.com/user-attachments/assets/f604c03b-0cb5-4944-b109-acc1688fbf63" />

 Administrator dashboard.
 <img width="1920" height="1080" alt="image" src="https://github.com/user-attachments/assets/29ec1dbd-cfaf-4728-b1aa-2f1eff406288" />
<img width="1920" height="1080" alt="image" src="https://github.com/user-attachments/assets/58006158-c97f-4b39-9d73-9f25b4170426" />

 Authority dashboard.
 <img width="1920" height="1080" alt="image" src="https://github.com/user-attachments/assets/84f05524-0fc0-408f-9910-9d4c937a9ab8" />

<img width="1920" height="1080" alt="image" src="https://github.com/user-attachments/assets/4cfa1238-7048-4321-948c-be9ce2a7521a" />




## AI-Assisted Development with Code0

Code0 was used as an AI development assistant during the implementation process. The workflow was iterative: break the application into modules, use AI assistance to plan or scaffold parts of the implementation, review the generated suggestions, integrate suitable changes, and test the resulting flows.

### Specific Tasks Where Code0 Was Used

1. **Project Planning and Architecture:** Helped break the civic issue reporting requirements into frontend pages, backend modules, data models, and API responsibilities.

2. **Backend Implementation Support:** Assisted with scaffolding and refining Express routes, controllers, Mongoose models, authentication flows, and role-based access patterns.

3. **Core Complaint Workflows:** Supported implementation work for location handling, duplicate complaint checks, priority scoring, authority matching, and complaint status updates.

4. **Frontend Development:** Assisted with building React screens and role-based dashboards and connecting them to backend APIs.

5. **Integration and Debugging Support:** Helped reason through image upload handling, WhatsApp development-mode fallback, notification logging, and scheduled escalation behavior.

AI-generated suggestions were reviewed and adapted to the project's requirements rather than treated as automatically correct. Core business rules—such as priority calculation, authority assignment fallback, escalation conditions, and notification status handling—were kept explicit so they can be inspected and maintained.

**Note:** Keep only the Code0 tasks that accurately reflect your actual development experience. Be prepared to explain what you asked Code0 to do, what it generated, what you changed, and how you tested the result.

## Known Limitations

- Real WhatsApp delivery requires valid Meta credentials and any required approved templates. Development mode logs messages locally.
- Constituency auto-identification depends on boundary data being loaded; sample boundary data is not bundled.
- Authority contact details must be verified before production use. Seed records contain placeholders.
- Reverse geocoding depends on Nominatim availability and rate limits; fallback handling is provided.
- Automated test coverage is limited and should be expanded before production use.
- No email or SMS provider is configured for password reset; the endpoint returns a safe generic response.

## Deployment

A possible deployment arrangement is:

- **Frontend:** Vercel or Netlify. Set `VITE_API_URL` to the deployed backend API URL.
- **Backend:** Render, Railway, or Azure App Service. Configure environment variables and HTTPS.
- **Database:** MongoDB Atlas.
- **Image Storage:** Cloudinary.


Deployment providers and environment variables must be configured for your own accounts.

## License

This project is provided for educational and civic-tech demonstration purposes. Add a formal license file if you intend to distribute the project under a specific open-source license.
 
 

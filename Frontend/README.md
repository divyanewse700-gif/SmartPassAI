# SmartPass frontend

React and Vite user interface for the existing Express backend in `../Backend`. The frontend uses the API's role checks and does not change backend behavior.

## Run locally

1. Start MongoDB, then start the backend from `../Backend` with `npm run dev` (port 5050 by default).
2. In this folder, run `npm install` once and then `npm run dev`.
3. Open the Vite URL (usually `http://localhost:5173`) and create an organization account, or sign in with an existing account.

Vite proxies `/api` to `http://localhost:5050`. For separate hosting, set `VITE_API_URL` to the deployed API base URL and set the backend's `FRONTEND_ORIGINS` to the exact frontend origin (comma-separated for multiple origins).

## Screens and API workflows

- Sign in and organization registration: `POST /api/auth/login`, `POST /api/auth/register`.
- Overview and analytics: dashboard summary, visits by day/purpose, and peak-hour aggregates.
- Visitors: create visitor records and enroll a consented face image.
- Visits: create and list visit records; approve, reject, or cancel requests.
- Queue: list queue entries, add approved visits, and transition queue status.
- Front desk: manually check in approved visits, view active check-ins, and check visitors out.
- Passes: create a QR pass for an approved visit; verify a pass and record a check-in.
- Documents: analyze a JPG/PNG image and update an existing visitor record.
- Team access: administrators can create staff, host, security, or resident users.

## Backend constraints reflected in the UI

The UI follows the backend's organization-scoped routes and role checks. Visitor and host selectors search organization directories; administrators can search the team directory. Visitor and team searches return at most 50 matches, while recent visits are limited to 100. Security users can select only approved visits for check-in. Analytics are unbounded aggregates with no date-range filter. Face enrollment stores an image and embedding, but there is no face-match/verification API. The `RESIDENT` role exists in the user model but currently has no permitted frontend API routes.

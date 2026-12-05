# SmartPass backend

Express API for SmartPass. It uses MongoDB and runs separately from the Vite frontend.

## Local setup

1. Use Node.js 20.19 or later.
2. Run `npm install` in this directory.
3. Copy `.env.example` to `.env`. Set `MONGO_URI` and replace `JWT_SECRET` with a long, random value. Add service credentials only when enabling those integrations.
4. Start MongoDB, then run `npm run dev`.
5. Run `npm test` for the security and organization-isolation checks.

The API listens on port `5050` by default. In production, set `FRONTEND_ORIGINS` to the exact frontend origin or a comma-separated list of allowed origins. Do not use wildcard origins.

`UPLOAD_DIR` selects where uploaded face images and visitor identity-analysis images are stored. The organization document library uses a private AWS S3 bucket in production. Set `AWS_REGION` and `S3_BUCKET` before deploying; the AWS SDK uses its standard credential chain, so prefer an IAM role and never commit credentials. Grant that role `s3:PutObject`, `s3:GetObject`, and `s3:DeleteObject` access to bucket objects. Enable S3 Block Public Access and bucket versioning/lifecycle rules in AWS. During local development, if either S3 setting is missing, organization documents are stored under the ignored `Backend/uploads/private-documents` directory and downloads still require an authenticated, organization-scoped API request. The library stores PDF, JPG, PNG, and DOCX files up to 10 MB. S3 downloads use signed URLs that expire after 60 seconds. Admins and staff can list, upload, and download organization files; only admins can delete them. Every record and storage key is scoped to the signed-in organization.

## Organization directories

- `GET /api/visitors?search=<name>` returns up to 50 matching visitor records from the signed-in user's organization. Results omit ID-document numbers, document images, face embeddings, and stored image paths.
- `GET /api/users?role=HOST&search=<name-or-email>` returns up to 50 matching host records from the signed-in user's organization. `role=VISIT_HOST` searches eligible hosts, staff, and administrators for visit assignments. Administrators may omit `role` to search the organization team; other roles may only search visit hosts.
- `GET /api/visits` returns up to 100 recent records for the signed-in organization. Hosts see their own visits; security users see only approved visits. Visitor and host names are included for operational workflows.
- `GET /api/checkins/active` returns active check-ins with visitor names and visit purposes for front-desk use.
- `GET /api/organizations/current` returns the signed-in user's organization name and type for the workspace dashboard.
- `GET /api/documents` lists the signed-in organization's document library. `POST /api/documents` accepts a multipart `document` file. `GET /api/documents/:documentId/download` returns a short-lived private download URL; `DELETE /api/documents/:documentId` is administrator-only.

Organization registration creates and signs in the first administrator. Login returns the organization's type, which selects truthful dashboard labels while all metrics continue to come from live organization-scoped records. A host creating a visit has their host identity filled from the signed-in account and enters the guest's details directly; admins and staff can still assign an employee host when scheduling on someone's behalf.

Searches are case-insensitive, limited to 100 characters, and treat user input literally.

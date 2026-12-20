# Barangay Sto. Nino System

Barangay resident and household record management system built with React, Django, and PostgreSQL.

## Prerequisites

Install Python 3.12 or newer (with `py` and `pip`), Node.js 20.19+ or 22.12+ (with `npm`), and PostgreSQL (with `psql`, `pg_dump`, and `pg_restore`). Verify installation using `py --version`, `node --version`, `npm --version`, and `psql --version`. Ensure PostgreSQL is running. These programs must be installed separately; the project commands below install the Python and JavaScript packages they need.

## Configure the database

In PostgreSQL, create a dedicated database and login, then give that login access to create tables in its database. You can do this using pgAdmin or `psql`. Use the same database name, login, and password in a `.env` file in the repository root. Fill in your own values:

```dotenv
DEBUG=True
SECRET_KEY=replace-with-your-own-secret-key
ALLOWED_HOSTS=localhost,127.0.0.1
DB_NAME=barangay_db
DB_USER=your_database_user
DB_PASSWORD=your_database_password
DB_HOST=localhost
DB_PORT=5432
```

The `.env` file is ignored by Git. Existing installations should retain their own values. PostgreSQL access is configured separately in its server settings; `ALLOWED_HOSTS` applies to Django HTTP requests. The example uses `DEBUG=True` for local development only.

## Start the Django API (PowerShell)

```powershell
cd backend
py -m venv venv
.\venv\Scripts\python.exe -m pip install -r requirements.txt
.\venv\Scripts\python.exe manage.py check
.\venv\Scripts\python.exe manage.py migrate
.\venv\Scripts\python.exe manage.py runserver 127.0.0.1:8000
```

Use the migration files included with this repository (`manage.py migrate` creates all 20 tables on an empty database). A matching schema-only PostgreSQL DDL script (no records, accounts, or passwords) is also provided at `database/schema.sql`; if you initialize an empty database by running `psql -h localhost -U your_database_user -d barangay_db -f database/schema.sql` first, run `.\venv\Scripts\python.exe manage.py migrate --fake` afterward so Django records the migrations as applied. On an existing installation, back up and review pending migrations before applying them.

For a **new empty database**, create the first application account interactively after migrating:

```powershell
.\venv\Scripts\python.exe manage.py createsuperuser
.\venv\Scripts\python.exe manage.py shell
```

In the Django shell, replace `your_username` with the username you just created:

```python
from django.contrib.auth import get_user_model
user = get_user_model().objects.get(username='your_username')
user.role = 'super_admin'
user.save(update_fields=['role'])
exit()
```

Choose a unique password at the prompt and keep it private. This project uses a separate `role` field, so `createsuperuser` alone does not assign the application's Super Admin role. Do not repeat these steps on an existing database with real accounts.

## Start the React frontend (another PowerShell terminal)

```powershell
cd frontend
npm ci
npm run dev
```

Open the local URL displayed by Vite (normally `http://localhost:5173`). Vite proxies `/api` to `http://127.0.0.1:8000` in development. The dependency lists are `backend/requirements.txt`, `frontend/package.json`, and `frontend/package-lock.json`; individual `npm install` commands are not needed for a fresh checkout.

After signing in as Super Admin, enter the current barangay officials under **Settings → Barangay Information** and confirm with your password. These names are stored in the local database and used on certificates; the Punong Barangay name is required before printing.

## Checks

Run the backend tests with `.\venv\Scripts\python.exe manage.py test api` from `backend`, and run `npm run build` from `frontend`. Keep `.env` files and database backups outside GitHub.

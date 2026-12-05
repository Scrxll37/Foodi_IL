# Foodi

Foodi is a web application for browsing restaurants, ordering meals, and coordinating delivery. It is built as two separate applications:

- `frontend/`: React and TypeScript single-page application.
- `backend/`: Laravel API and MySQL persistence.

The application has separate customer, restaurant, driver, and administrator areas. The API uses Laravel Sanctum for authenticated requests and role middleware for protected operations.

## Technology

- React, TypeScript, React Router, and Vite
- PHP 8.3+, Laravel, and Laravel Sanctum
- MySQL 8+
- Node.js 20+ and npm
- Composer 2+

## Local setup

### 1. Create a development database

Start MySQL and create an empty database:

```sql
CREATE DATABASE food_delivery_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
```

### 2. Configure and run the backend

From the repository root:

```text
cd backend
composer install
```

Copy `backend/.env.example` to `backend/.env` (PowerShell: `Copy-Item .env.example .env`) and configure the local database connection:

```dotenv
APP_URL=http://127.0.0.1:8000
DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=food_delivery_db
DB_USERNAME=your_local_mysql_user
DB_PASSWORD=your_local_mysql_password
```

Then generate the application key, create the tables, and start the API:

```text
php artisan key:generate
php artisan migrate
php artisan serve --host=127.0.0.1 --port=8000
```

Run migrations only against a fresh local development database. Keep real credentials in `.env`; do not commit that file.

### 3. Run the frontend

In a second terminal, from the repository root:

```text
cd frontend
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Vite proxies `/api` requests to the backend at `http://127.0.0.1:8000`.

## Useful commands

Run backend tests from `backend/`:

```text
php artisan test
```

Type-check and build the frontend from `frontend/`:

```text
npm run build
```

## Repository structure

```text
Foodi_IL/
├── backend/
│   ├── app/                 # Laravel models, controllers, and middleware
│   ├── database/migrations/ # Relational schema
│   ├── routes/api.php       # API endpoints and access groups
│   └── tests/               # Backend tests
├── frontend/
│   └── src/
│       ├── components/      # Shared interface components
│       ├── context/         # Shared application state
│       ├── pages/           # Customer and role-specific pages
│       └── services/        # API client
├── docker-compose.yml
└── README.md
```

## API overview

The API is defined in `backend/routes/api.php`. Public endpoints include restaurant browsing and authentication. Customer, restaurant, driver, and administrator operations are grouped behind authentication and role checks. The `/api/health` endpoint can be used to check that the backend is responding.
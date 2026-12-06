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

## License

Foodi is licensed under the [MIT License](LICENSE). You may use, modify, and
redistribute the project under its terms. Third-party dependencies and assets
may have their own licenses.

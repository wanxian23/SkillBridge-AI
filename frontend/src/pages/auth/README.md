# Shared access frontend

The auth pages use the Spring Boot API with its session cookie and CSRF header. Start the backend and MySQL before testing live authentication. See the [root README](../../../../README.md#backend-api-reference) for endpoints, Google client setup, and the Postman collection.

- `/` opens the Welcome page.
- `/login` signs in with email and password or a linked Google account.
- `/register` lets Job Seekers and Recruiters choose email or Google registration. Email registration opens verification. Google registration creates the account and opens the dashboard.
- Each workspace checks `/api/users/me` against its required role. Sign out returns to Welcome. Existing users can link Google from the workspace sidebar.
- `/verify-email` verifies pending registrations using an emailed six-digit code. Verified recruiters continue to company verification.
- `/forgot-password` sends a reset PIN to eligible accounts with a password.

Use `http://localhost:5173` for Vite and `http://localhost:8080/api` for the API with the default development configuration.

# FreeBook Exchange

A beginner-friendly MERN application for sharing free books with a local community. College and Outside members can list books, request exchanges, and chat in separate real-time communities. Admins manage records and can read/moderate chats without participating.

## Requirements

- Node.js 20.19+ and npm
- MongoDB running locally, or a MongoDB Atlas connection string
- VS Code (recommended)

## Run in VS Code

1. Open this project folder in VS Code.
2. Start MongoDB locally, or create a MongoDB Atlas database.
3. Open a VS Code terminal and configure the backend:

   ```powershell
   cd backend
   npm install
   Copy-Item .env.example .env
   ```

4. Edit `backend/.env` and set `MONGODB_URI`, a long random `JWT_SECRET`, and the first admin's `ADMIN_EMAIL` and `ADMIN_PASSWORD` (at least 12 characters). Keep `.env` private. If Node.js cannot resolve an Atlas `mongodb+srv` URI because of a local DNS resolver issue, set `MONGODB_DNS_SERVERS=8.8.8.8` to use Google Public DNS for backend SRV lookups.
5. Create the first administrator:

   ```powershell
   npm run seed
   ```

   Admin registration is disabled in the public interface. The seed command never overwrites an existing account. To add sample books, first register a regular Outside user; when there are no books, running the seed command adds sample listings for that member.
6. In the same terminal, start the API:

   ```powershell
   npm run dev
   ```

7. Open a **second** VS Code terminal for the frontend:

   ```powershell
   cd frontend
   npm install
   npm run dev
   ```


## 🔑 Demo Login Credentials

Use the following demo accounts to test the FreeBook Exchange application.

### 👤 Outside Users

| Email | Password |
|---|---|
| santhosh_outsideuser_01@gmail.com | `Outside@1` |
| santhosh_outsideuser_02@gmail.com | `Outside@2` |

### 🎓 College Users

| Email | Password |
|---|---|
| Santhosh_collegeuser_01@gmail.com | `College@1` |
| Santhosh_collegeuser_02@gmail.com | `College@2` |

### 🔐 Admin Account

| Field | Value |
|---|---|
| Email | `admin@example.com` |
| Password | SivXHAWitJLaV0BUq-E4dTx7PlkAE9Wx |

**Note:** These are demo accounts intended for testing and demonstration purposes only. Do not use these credentials for real accounts or production deployments.

MONGODB_URI=mongodb+srv://mudavathsanthosh883:santhosh8919@hope.dqejrib.mongodb.net/freebook_exchange?retryWrites=true&w=majority


8. Open the Vite URL shown in the terminal (normally `http://localhost:5173`). Register a College or Outside account to use the member features. Use the Admin link and the seeded credentials for the admin workspace.

The backend uses `http://localhost:5000` by default. If you change the frontend URL, set `CLIENT_URL` in `backend/.env`. Optional frontend overrides can be set in `frontend/.env.local` as `VITE_API_URL` and `VITE_SOCKET_URL`.

## Deploy for a public URL

This project can be deployed with the frontend on Vercel and the API on Render:

1. Import this GitHub repository into Render as a Blueprint and apply `render.yaml`. Set `MONGODB_URI` to your MongoDB Atlas connection string. Render generates `JWT_SECRET`.
2. Import the same repository into Vercel and set the project root directory to `frontend`. Set `VITE_API_URL` to `https://<your-render-service>.onrender.com/api` and `VITE_SOCKET_URL` to `https://<your-render-service>.onrender.com`.
3. After Vercel provides the frontend URL, replace `CLIENT_URL` in the Render service settings with that exact origin (for example, `https://<your-project>.vercel.app`), then redeploy the API.
4. Ensure your MongoDB Atlas network access allows the Render service to connect. Keep database credentials and other secrets in the hosting providers' environment-variable settings; never commit `.env`.

## Main features

- JWT authentication, bcrypt password hashing, role authorization, and protected admin seed setup.
- Book listing, search, category and location filters, member-owned edits/deletes, and free exchange requests.
- Member wishlists with live matching alerts for available book listings.
- Member dashboard, admin statistics, and administrative user/book/request management.
- Private Socket.IO chat with MongoDB message history, unread counts, online presence, and message/conversation deletion.
- College and Outside chats are isolated by server-side checks for user lookup, conversation creation, message reads/writes, and socket room membership. Admins cannot connect to member chat sockets.
- Admin chat review is read-only. Admin message/conversation deletion is recorded in the `AdminAudit` collection.

## REST API

- `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`
- `GET /api/books`, `POST /api/books`, `PATCH /api/books/:id`, `DELETE /api/books/:id`
- `GET /api/requests`, `POST /api/requests`, `PATCH /api/requests/:id`, `DELETE /api/requests/:id`
- `GET /api/conversations`, `POST /api/conversations`
- `GET|POST /api/conversations/:id/messages`
- `DELETE /api/messages/:id`, `DELETE /api/conversations/:id`
- Admin operations under `/api/admin` (stats, users, books, requests, and conversation moderation)

All protected endpoints expect `Authorization: Bearer <token>`. Chat events use Socket.IO with the same JWT in the connection `auth.token`.

## Project structure

```text
backend/
  config/       MongoDB connection
  middleware/   JWT and Socket.IO authentication
  models/       User, Book, ExchangeRequest, Conversation, Message, AdminAudit
  routes/       REST API route handlers
  server.js     Express and Socket.IO server
  seed.js       Secure admin and optional sample-book seeding
frontend/
  src/          React application and Tailwind styles
  index.html
```

## Security notes

- Use a unique, high-entropy `JWT_SECRET` and strong administrator password.
- Never publish `.env` or production database credentials.
- Configure `CLIENT_URL` for the trusted frontend origin before deployment; serve both applications over HTTPS in production.
- The application does not accept payment details and all listings are free.

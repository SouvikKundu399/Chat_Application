# MsgMe — Real-Time Chat Application

MsgMe is a full-stack, real-time one-to-one messaging application built with the **MERN stack** (MongoDB, Express, React, Node.js) and **Socket.IO**. It supports phone-number registration, OTP-based login, live message delivery, message editing/deletion, avatar uploads, and a persistent contact list — wrapped in a custom dark violet UI.

> Live demo: https://chat-application-tau-virid.vercel.app

Built as part of my final-year engineering portfolio to practice real-time systems, REST API design, authentication flows, and full-stack deployment beyond tutorial-level CRUD.

![MsgMe architecture](./docs/architecture.svg)

---

## Table of Contents

- [Features](#features)
- [Tech Stack](#tech-stack)
- [Architecture](#architecture)
- [Project Structure](#project-structure)
- [Data Models](#data-models)
- [API Reference](#api-reference)
- [Socket.IO Events](#socketio-events)
- [Authentication Flow](#authentication-flow)
- [Getting Started](#getting-started)
- [Environment Variables](#environment-variables)
- [Deployment Notes](#deployment-notes)
- [Known Issues / Roadmap](#known-issues--roadmap)
- [Lessons Learned](#lessons-learned)

---

## Features

- **Phone number registration, OTP login** — sign-up collects name, phone number, email, and an optional avatar and logs the user in immediately; returning users log in by requesting a one-time email code instead of a password.
- **Real-time 1:1 messaging** via Socket.IO — messages, edits, and deletions all propagate instantly to both participants over a per-chat room, no polling or refresh required.
- **Persistent chat list with previews** — each `Chat` document denormalizes a `lastMessage` (text, sender, timestamp) so the contacts screen can render a WhatsApp-style list sorted by recency without a join per row.
- **Custom contact naming (`savedAs`)** — each participant can save the other person under their own nickname, independent of that person's profile name.
- **Avatar uploads** — images are parsed in memory by `multer` and streamed straight to **Cloudinary**; the backend never writes uploaded files to disk.
- **JWT session auth** — signed on login/registration and delivered as an `httpOnly` cookie, re-verified on both REST requests and the Socket.IO handshake.
- **Client-side session persistence** — the active chat ID, peer info, saved nickname, and current user are cached in `sessionStorage` so refreshing the chat page doesn't drop context.
- **Responsive UI** — Tailwind CSS + PrimeReact, built around a consistent dark violet/purple design system across Home, Registration, Login, Profile, Contacts, and Chat screens.

---

## Tech Stack

**Frontend**
- React 19 + Vite 7
- Redux Toolkit + React-Redux
- React Router DOM v7
- Tailwind CSS v4
- PrimeReact / PrimeIcons + Lucide React icons
- Axios (REST)
- Socket.IO Client

**Backend**
- Node.js + Express 4
- MongoDB + Mongoose 8
- Socket.IO 4
- JSON Web Tokens (`jsonwebtoken`)
- Multer (in-memory multipart parsing) + Cloudinary (image hosting)
- Resend (transactional email for OTPs)
- bcrypt (OTP hashing)
- dotenv, cors, cookie-parser

**Infrastructure**
- Frontend deployed on **Vercel**
- Backend deployed on **Render**
- Database on **MongoDB Atlas**
- Media on **Cloudinary**

---

## Architecture

![MsgMe architecture diagram](./docs/architecture.svg)

The frontend talks to the backend over two separate channels, and it's important not to conflate their env vars:

| Env var | Purpose |
|---|---|
| `VITE_BACKEND_URL` | Full REST API base, e.g. `https://api.example.com/api/lt` — used by Axios |
| `VITE_SOCKET_URL` | Bare Socket.IO origin, e.g. `https://api.example.com` (**no path**) — used by `socket.io-client` |

Socket.IO treats any path segment in its URL as a custom namespace, so including `/api/lt` in `VITE_SOCKET_URL` produces an "Invalid namespace" connection error. This is a real bug I hit during deployment — see [Deployment Notes](#deployment-notes).

**Message send flow:**
1. Client emits `send-message` on its joined Socket.IO room (`roomId` = the chat's MongoDB `_id`).
2. Server persists the message and updates the parent chat's `lastMessage` in the same request.
3. Server broadcasts `new-message` to every socket in that room — both participants update instantly, with no REST round-trip.

---

## Project Structure

```
Chat_Application/
├── BACKEND/
│   ├── app.js                     # Express app: middleware, routes, global error handler
│   ├── index.js                   # HTTP + Socket.IO server bootstrap, socket event handlers
│   ├── constants.js                # DB name constant
│   ├── db/
│   │   └── index.js               # Mongoose connection
│   ├── models/
│   │   ├── user.model.js           # fullName, phoneNum (unique), mail, avatar
│   │   ├── chats.model.js          # members, lastMessage, savedAs
│   │   └── message.model.js        # chatId, senderId, message, status
│   ├── controllers/
│   │   ├── user.controller.js      # Registration, login, logout, profile updates
│   │   ├── otp.controller.js       # OTP generation, email dispatch (Resend), verification
│   │   ├── chat.controller.js      # Create chat, resolve peer name, list connections
│   │   └── message.controller.js   # Send / fetch / edit / delete messages
│   ├── middlewares/
│   │   ├── authentication.middleware.js  # REST JWT guard
│   │   ├── socketAuth.middleware.js      # Socket.IO handshake JWT guard
│   │   └── multer.middleware.js          # In-memory multipart upload handler
│   ├── utils/
│   │   ├── apiError.utils.js / apiResponse.utils.js  # Standardized response shapes
│   │   ├── asynHandler.utils.js    # Async route wrapper
│   │   └── cloudinary.utils.js     # Stream-based Cloudinary upload
│   └── routes/
│       ├── user.routes.js
│       ├── chat.routes.js
│       └── message.routes.js
│
└── FRONTEND/
    ├── src/
    │   ├── main.jsx / App.jsx / Layout.jsx
    │   ├── socket.js               # Socket.IO client singleton
    │   ├── Router/UserRouter.jsx   # Route definitions
    │   ├── redux/
    │   │   ├── store.js
    │   │   └── auth/authSlice.js   # isLoggedIn, currentUser, peerUser, chatId, roomId, savedAs
    │   ├── pages/
    │   │   ├── Home.jsx, Registration.jsx, Login.jsx (OTP screen)
    │   │   ├── ByPassPage.jsx      # Dev-only quick-registration shortcut
    │   │   ├── AllConnection.jsx   # Contact / chat list
    │   │   ├── AddNewContact.jsx, Chat.jsx, UpdateProfile.jsx
    │   └── components/
    │       ├── Button.jsx, Input.jsx, Container.jsx
    │       └── Profile.jsx, SendMsg.jsx, Logout.jsx
    └── vite.config.js
```

---

## Data Models

### User
| Field | Type | Notes |
|---|---|---|
| `fullName` | String | Required |
| `phoneNum` | Number | Required, unique, indexed — the login identifier |
| `mail` | String | Required — OTP delivery target |
| `avatar` | String | Cloudinary secure URL |

### Chat
| Field | Type | Notes |
|---|---|---|
| `members` | `[ObjectId]` (ref `User`) | Two participants |
| `lastMessage` | `{ text, sender, sentAt }` | Denormalized for fast list rendering |
| `savedAs` | `[{ user, name }]` | Per-user custom nickname for this chat |

`members` is indexed so both chat creation (checking for an existing pair) and the contact-list query are fast.

### Message
| Field | Type | Notes |
|---|---|---|
| `chatId` | `ObjectId` (ref `Chat`) | |
| `senderId` | `ObjectId` (ref `User`) | |
| `message` | String | Required |
| `date` / `time` | String | Localized (`en-IN`) display strings, set at creation |
| `status` | Enum `sent` \| `seen` | Schema supports read receipts; not yet wired to the UI |

---

## API Reference

All routes are mounted under `/api/lt`. Authenticated routes expect a JWT either as an `httpOnly` cookie (`currentUserId`) or an `Authorization: Bearer <token>` header.

### User — `/api/lt/user`
| Method | Route | Auth | Description |
|---|---|---|---|
| POST | `/registration` | ❌ | Register a new user (multipart, `avatar` field optional). Logs the user in immediately — no OTP is required at sign-up. |
| POST | `/otpSend` | ❌ | Look up the account by phone number and email a 6-digit OTP |
| POST | `/verifyOtp_login` | ❌ | Verify OTP, then log in and issue a JWT cookie |
| POST | `/bypassLogin` | ❌ | Runs the exact same `registerUser` controller as `/registration`; kept as a separate route for a quick-registration screen used during local testing |
| POST | `/logout` | ✅ | Clear the session cookie |
| PUT | `/update` | ✅ | Update profile fields |
| PUT | `/update/avatar` | ✅ | Replace avatar (multipart) |
| GET | `/getUser` | ✅ | Fetch the current authenticated user |

### Chat — `/api/lt/chat`
| Method | Route | Auth | Description |
|---|---|---|---|
| POST | `/addChat` | ✅ | Start a new chat with another user by phone number |
| POST | `/peerName` | ✅ | Resolve a phone number to that user's display name |
| GET | `/getAllConnections` | ✅ | List all chats for the logged-in user, populated with the other member's profile, sorted by most recent `lastMessage` |

### Message — `/api/lt/msg`
| Method | Route | Auth | Description |
|---|---|---|---|
| POST | `/getMsg/:chatId` | ✅ | Fetch full message history for a chat |
| DELETE | `/deleteMsg/:msgID` | ✅ | Delete a message |
| PUT | `/editMsg/:msgID` | ✅ | Edit a message |
| POST | `/sendMsg/:contactId` | ✅ | Route exists, but see [Known Issues](#known-issues--roadmap) — live sending in production goes through the socket path, not this route |
| POST | `/` | ✅ | Route exists, see [Known Issues](#known-issues--roadmap) |

Every controller is wrapped in an `asyncHandeler` higher-order function so a rejected promise is forwarded to Express's error middleware instead of crashing the process, and responses follow a consistent `{ statusCode, data, message }` shape via the `apiResponse` / `apiError` utility classes.

---

## Socket.IO Events

The Socket.IO server authenticates every connection at the handshake level (`socketAuth.middleware.js`) by parsing the `currentUserId` JWT cookie from `socket.handshake.headers.cookie` — there's no separate login step over the socket itself.

| Event (client → server) | Payload | Effect |
|---|---|---|
| `join-room` | `roomId` | Joins the caller's socket to a chat-specific room |
| `send-message` | `{ chatId, message, roomId }` | Persists the message, updates `Chat.lastMessage`, broadcasts `new-message` to the room |
| `edit-msg` | `{ editingId, editText, roomId }` | Updates a message (only if the requester is the original sender), broadcasts `updated-msg` |
| `delete-message` | `{ msgId, roomId }` | Deletes a message, broadcasts `deleted-msgId` |
| `leave-room` | `roomId` | Leaves the room, e.g. when navigating away from a chat |

| Event (server → client) | Payload |
|---|---|
| `new-message` | The newly created message document |
| `updated-msg` | `{ editMessage, msgID }` |
| `deleted-msgId` | `msgId` |
| `error` | Error string, emitted back to the originating socket only |

Rooms are keyed per-chat (`roomId` = chat ID), so a broadcast only reaches the two participants in that conversation, not every connected client.

---

## Authentication Flow

1. **Registration** — user submits name, phone number, email, and an optional avatar. The server creates the account, uploads the avatar to Cloudinary, signs a JWT (`1d` expiry), and sets it as an `httpOnly` cookie in the same response. No OTP is involved at this step.
2. **Returning login** — user enters their phone number → `/otpSend` looks up the associated email, generates a 6-digit OTP, hashes it with `bcrypt`, stores it in a short-lived in-memory `Map` (5-minute TTL), and emails it via **Resend**.
3. **Verification** — user submits the OTP → `/verifyOtp_login` compares the hash; on success, `logIn` signs a new JWT (`7d` expiry) and sets the session cookie.
4. **Subsequent REST requests** — the `authentication` middleware reads the cookie (falling back to an `Authorization` header), verifies the JWT, and attaches the resolved user to `req.user`.
5. **Socket connections** — the browser sends its cookies automatically on the WebSocket handshake; `socketAuth.middleware.js` parses and verifies the same JWT before allowing the connection, attaching the user to `socket.user`.

> The OTP store is an in-memory `Map`, which works for a single backend instance but wouldn't survive a restart or scale across multiple instances without moving to Redis or a shared cache.

---

## Getting Started

### Prerequisites
- Node.js ≥ 18
- A MongoDB instance (local or Atlas)
- A Cloudinary account (avatar uploads)
- A Resend account + API key (OTP emails)

### 1. Clone the repo
```bash
git clone https://github.com/SouvikKundu399/Chat_Application.git
cd Chat_Application
```

### 2. Backend setup
```bash
cd BACKEND
npm install
```
Create a `.env` file in `BACKEND/` (see [Environment Variables](#environment-variables)), then:
```bash
npm run dev     # nodemon, restarts on change
# or
npm start
```
The API runs on `http://localhost:8000` by default (`PORT`).

### 3. Frontend setup
```bash
cd ../FRONTEND
npm install
```
Create a `.env` file in `FRONTEND/` (see below), then:
```bash
npm run dev
```
Vite serves the app on `http://localhost:5173` by default.

---

## Environment Variables

### `BACKEND/.env`
```env
PORT=8000
DATABASE_URL=mongodb+srv://<user>:<password>@<cluster>.mongodb.net
JWT_SECRET=your_jwt_secret

VITE_FRONTEND_URL=http://localhost:5173
LOCAL_URL=http://localhost:5173

CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret

RESEND_API_KEY=your_resend_key
EMAIL_FROM=onboarding@yourdomain.com
```

### `FRONTEND/.env`
```env
VITE_BACKEND_URL=http://localhost:8000/api/lt
VITE_SOCKET_URL=http://localhost:8000
```

> ⚠️ `VITE_SOCKET_URL` must be a **bare origin**, no `/api/...` path — see [Architecture](#architecture).

---

## Deployment Notes

These are real issues encountered shipping this project, not hypotheticals:

- **Silent `localhost` fallback** — if `VITE_BACKEND_URL` isn't set in the Vercel project settings, Axios quietly falls back to `localhost`, which just fails in production with no obvious error in the UI.
- **Socket.IO "Invalid namespace"** — caused by including a path segment (`/api/lt`) in `VITE_SOCKET_URL`. Fixed by keeping the socket URL as a bare origin, separate from the REST base URL.
- **Render blocks outbound SMTP** on most plans, which is why this project sends OTP emails through the **Resend HTTP API** instead of Nodemailer over Gmail SMTP.
- **CORS** is configured with an explicit origin allow-list (`VITE_FRONTEND_URL`, `LOCAL_URL`) and `credentials: true`, since the JWT is delivered as an `httpOnly` cookie rather than a bearer token in local storage.

---

## Known Issues / Roadmap

Documenting these honestly rather than glossing over them:

- **`sendMsg` REST route is currently broken.** `message.controller.js` defines `sendMsg` as a plain helper function with the signature `(currentUserId, chatId, message)`, called directly from the Socket.IO handler in `index.js`. But `message.routes.js` also wires that same function up as an Express handler for `POST /sendMsg/:contactId`, where Express would call it as `(req, res, next)` instead. In practice, all message sending goes through the socket event, and the REST route is effectively dead/unused code that needs a proper controller wrapper if it's meant to work as a fallback.
- **`getChatByUser` queries the wrong field.** It runs `Message.find({ members: userId })`, but the `Message` schema has no `members` field (only `chatId` and `senderId`) — this route currently always returns an empty array. It needs to either query `Chat.find({ members: userId })` or be removed.
- **One-to-one chats only** — no group chat support yet.
- **OTP store is in-memory**, so it doesn't survive restarts and won't work across multiple backend instances without Redis.
- **No "seen" receipts in the UI** yet, though the `Message.status` field already supports it.
- **No typing indicators or online/offline presence.**
- **`/bypassLogin`** duplicates `/registration` exactly and should be removed or gated behind an environment flag before any public production use, since it currently offers no real security difference from the main registration endpoint.

---

## Lessons Learned

Building MsgMe end-to-end (rather than following a tutorial) surfaced debugging that doesn't show up in a "hello world" chat app:

- Keeping Socket.IO auth in sync with REST auth — same JWT, two different places it needs to be verified (cookie header parsing is different at the socket handshake level than in Express middleware).
- Handling Redux/session state loss on browser refresh by rehydrating key fields (`chatId`, `peerUser`, `savedAs`, `currentUser`) from `sessionStorage`.
- Diagnosing environment-variable mismatches between local dev and Vercel/Render production — silent `localhost` fallbacks and Socket.IO namespace errors from a malformed socket URL.
- Working around platform constraints like Render blocking SMTP, which forced a switch to an HTTP-based email API (Resend) mid-project.
- Realizing that a route existing in `routes/` doesn't mean it works end-to-end — the `sendMsg` and `getChatByUser` issues above were only caught by actually tracing the data flow, not just by the app "seeming to work" in the happy path (socket-based sending).

---

## Author

**Souvik Kundu**
4th-year Engineering Student
Built as part of an ongoing full-stack development portfolio.
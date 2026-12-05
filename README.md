# MeetFlow — WebRTC Video Conferencing

A full-stack peer-to-peer video conferencing web application built with **React**, **Node.js**, **Express**, **Socket.IO**, **WebRTC**, and **MongoDB**.

## Features

- **Peer-to-Peer Video & Audio**: Real-time WebRTC connections using standard `addTrack` / `ontrack` APIs and Google STUN servers.
- **Screen Sharing**: Share your screen during an active call (`getDisplayMedia`).
- **Live Meeting Chat**: Real-time room chat powered by Socket.IO with unread message badges.
- **Authentication & Guest Access**: Register and sign in to save meeting history, or join any room directly as a guest.
- **Meeting History & Instant Rooms**: Generate random meeting codes, join rooms by code, and rejoin past meetings from your history.

## Tech Stack

- **Frontend**: React 18, React Router v6, Material UI (MUI v5), Axios, Socket.IO Client
- **Backend**: Node.js, Express 5, Socket.IO, Mongoose, bcrypt
- **Database**: MongoDB

## Project Structure

```text
webrtc-video-conferencing/
├── backend/
│   ├── src/
│   │   ├── controllers/
│   │   │   ├── socketManager.js
│   │   │   └── user.controller.js
│   │   ├── models/
│   │   │   ├── meeting.model.js
│   │   │   └── user.model.js
│   │   ├── routes/
│   │   │   └── users.routes.js
│   │   └── app.js
│   ├── .env.example
│   └── package.json
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── contexts/AuthContext.jsx
│   │   ├── pages/
│   │   │   ├── landing.jsx
│   │   │   ├── authentication.jsx
│   │   │   ├── home.jsx
│   │   │   ├── history.jsx
│   │   │   └── VideoMeet.jsx
│   │   ├── styles/videoComponent.module.css
│   │   ├── utils/withAuth.jsx
│   │   ├── App.js
│   │   └── environment.js
│   └── package.json
└── .gitignore
```

## Getting Started

### Prerequisites

- Node.js (v20+ recommended; uses built-in `process.loadEnvFile`)
- MongoDB connection string (local MongoDB or MongoDB Atlas)

### 1. Backend Setup

```bash
cd backend
npm install
cp .env.example .env
```

Edit `backend/.env` and set your MongoDB URI:

```env
MONGO_URI=your_mongodb_connection_string
PORT=8000
```

Start the backend server:

```bash
npm start
# or for development with nodemon:
npm run dev
```

The backend runs on `http://localhost:8000`.

### 2. Frontend Setup

```bash
cd frontend
npm install
npm start
```

The frontend runs on `http://localhost:3000` and connects to `http://localhost:8000` (configured in `frontend/src/environment.js`).

## API Endpoints

Base path: `/api/v1/users`

| Method | Endpoint | Description |
| --- | --- | --- |
| `POST` | `/register` | Register a new user (`name`, `username`, `password`) |
| `POST` | `/login` | Authenticate user and receive a session token |
| `POST` | `/add_to_activity` | Save a joined meeting code to user history |
| `GET` | `/get_all_activity` | Retrieve all meetings for a user by `token` query param |

## Socket.IO Events

- `join-call`: Join a meeting room by URL/path and sync existing participants & chat history.
- `signal`: Relay WebRTC SDP offers/answers and ICE candidates between peers.
- `chat-message`: Broadcast a chat message to everyone in the room.
- `user-joined` / `user-left`: Notify participants when peers enter or leave a room.

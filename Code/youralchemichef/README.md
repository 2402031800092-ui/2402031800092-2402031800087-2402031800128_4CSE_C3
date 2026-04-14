## YourAlchemiChef (frontend + backend)

This project is split into:

- `frontend/`: static HTML/CSS/JS (run with VS Code Live Server)
- `backend/`: Node.js + Express + SQLite API

### Prereqs
- Install **Node.js LTS**
- Use **VS Code** + extension **Live Server**

### Backend setup

From `youralchemichef/backend`:

```bash
npm install
npm run seed
npm run dev
```

API runs at `http://localhost:3001`.

### Frontend setup

Open `youralchemichef/frontend/Home.html` with Live Server.

Frontend expects backend at `http://localhost:3001` (config in `frontend/app.js`).


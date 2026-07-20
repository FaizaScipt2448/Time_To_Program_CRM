# Time To Program CRM

Full-stack AI CRM dashboard built with MERN, React, Node.js, MongoDB, and Tailwind CSS.

## Run Locally

```bash
npm run install:all
npm run dev
```

Client: http://localhost:5173  
Server: http://localhost:5050

## Demo Login

Email: `alex@timetoprogram.com`  
Password: `password123`

## Environment

Create `server/.env` when connecting a real MongoDB database:

```env
PORT=5050
MONGO_URI=mongodb://127.0.0.1:27017/ttp-crm
JWT_SECRET=replace-this-secret
CLIENT_URL=http://localhost:5173
GEMINI_API_KEY=
```

# CRM Pro — Full Stack Setup Guide
## Node.js + MySQL + Express

---

## 📁 Project Structure

```
crm-project/
├── server.js          ← Express API server (main file)
├── schema.sql         ← MySQL database setup + seed data
├── package.json       ← Node.js dependencies
├── .env               ← Your database config (edit this!)
└── public/            ← All HTML files served statically
    ├── login.html
    ├── dashboard.html  ← Live data from API
    ├── all-leads.html  ← Live data from API
    ├── add-lead.html   ← POSTs to API → saves to MySQL
    └── settings.html
```

---

## ⚡ Quick Start (3 steps)

### Step 1 — Install MySQL
Make sure MySQL is installed and running on your machine.
- **Windows**: Download from https://dev.mysql.com/downloads/installer/
- **Mac**: `brew install mysql && brew services start mysql`
- **Ubuntu**: `sudo apt install mysql-server && sudo systemctl start mysql`

---

### Step 2 — Set up the database

Open your MySQL terminal and run:
```bash
mysql -u root -p < schema.sql
```

This creates the `crm_pro` database, the `leads` table, and inserts 10 sample leads.

---

### Step 3 — Configure & Run

**Edit `.env`** with your MySQL credentials:
```env
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_actual_password_here
DB_NAME=crm_pro
PORT=3000
```

**Install Node.js dependencies:**
```bash
npm install
```

**Start the server:**
```bash
npm start
# or for auto-reload during development:
npm run dev
```

**Open your browser:**
```
http://localhost:3000
```

You'll land on the login page. Use any credentials (validation is demo-only).

---

## 🔌 API Endpoints

All endpoints return JSON with `{ success: true/false, data: ... }`.

| Method   | Endpoint           | Description                          |
|----------|--------------------|--------------------------------------|
| `GET`    | `/api/dashboard`   | Stats, recent leads, chart data      |
| `GET`    | `/api/leads`       | All leads (with filter/search/sort)  |
| `GET`    | `/api/leads/:id`   | Single lead by ID                    |
| `POST`   | `/api/leads`       | Create new lead → saved to MySQL     |
| `PUT`    | `/api/leads/:id`   | Update a lead                        |
| `DELETE` | `/api/leads/:id`   | Delete one lead                      |
| `DELETE` | `/api/leads`       | Bulk delete (body: `{ ids: [1,2] }`) |

### GET /api/leads — Query Parameters

| Param    | Values                                        | Default    |
|----------|-----------------------------------------------|------------|
| `status` | `all`, `new`, `contacted`, `converted`, `lost`| `all`      |
| `source` | `Organic`, `Referral`, `Paid Ads`, etc.       | (any)      |
| `search` | any string (name, email, company)             | (none)     |
| `sort`   | `newest`, `oldest`, `name`, `score`           | `newest`   |
| `page`   | number                                        | `1`        |
| `limit`  | number                                        | `100`      |

### POST /api/leads — Body (JSON)

```json
{
  "first_name":   "Jane",
  "last_name":    "Smith",
  "email":        "jane@example.com",
  "phone":        "+1 555 1234",
  "company":      "Acme Corp",
  "job_title":    "CEO",
  "website":      "https://acme.com",
  "status":       "new",
  "source":       "Organic",
  "score":        75,
  "deal_value":   25000,
  "close_date":   "2026-06-01",
  "tags":         ["hot", "enterprise"],
  "notes":        "Met at conference",
  "avatar_color": "linear-gradient(135deg,#7c6af7,#a594ff)"
}
```

---

## 🔄 How the Flow Works

```
User fills Add Lead form
        ↓
    submitForm()
        ↓
  POST /api/leads
        ↓
  server.js validates
        ↓
  INSERT INTO leads (MySQL)
        ↓
  Returns new lead JSON
        ↓
  Toast ✅ "Lead saved!"
        ↓
Dashboard auto-refreshes on next visit
(fetches GET /api/dashboard → live counts + recent leads)
```

---

## 🛠 Troubleshooting

**"MySQL connection failed"**
- Check your `.env` file — make sure `DB_PASSWORD` is correct
- Make sure MySQL is actually running: `sudo systemctl status mysql`

**"ER_ACCESS_DENIED_ERROR"**
- Wrong username or password in `.env`
- Try: `mysql -u root -p` to test manually

**"ER_BAD_DB_ERROR: Unknown database 'crm_pro'"**
- Run `schema.sql` first: `mysql -u root -p < schema.sql`

**Port 3000 already in use**
- Change `PORT=3001` in `.env`

**Pages show but no data loads**
- Open browser DevTools → Network tab → check `/api/dashboard` response
- Make sure server is running (`node server.js`)

---

## 📦 Dependencies

| Package      | Purpose                          |
|--------------|----------------------------------|
| `express`    | HTTP server & routing            |
| `mysql2`     | MySQL driver (Promise-based)     |
| `cors`       | Allow browser → API requests     |
| `dotenv`     | Load `.env` config               |
| `body-parser`| Parse JSON request bodies        |
| `nodemon`    | Auto-restart on file changes     |

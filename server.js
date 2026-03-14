

require('dotenv').config();
const express    = require('express');
const mysql      = require('mysql2/promise');
const cors       = require('cors');
const bodyParser = require('body-parser');
const path       = require('path');

const app  = express();
const PORT = process.env.PORT || 3000;

// ── MIDDLEWARE
app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// Serve all HTML files from /public folder
app.use(express.static(path.join(__dirname, 'public')));

// ── DATABASE POOL
const pool = mysql.createPool({
  host     : process.env.DB_HOST     || 'localhost',
  port     : process.env.DB_PORT     || 3306,
  user     : process.env.DB_USER     || 'root',
  password : process.env.DB_PASSWORD || '',
  database : process.env.DB_NAME     || 'crm_pro',
  waitForConnections: true,
  connectionLimit   : 10,
  queueLimit        : 0,
  timezone          : '+00:00',
});

// Test DB on startup
(async () => {
  try {
    const conn = await pool.getConnection();
    console.log('✅  MySQL connected successfully');
    conn.release();
  } catch (err) {
    console.error('❌  MySQL connection failed:', err.message);
    console.error('   Check your .env file — DB_HOST, DB_USER, DB_PASSWORD, DB_NAME');
  }
})();

// ── HELPER
function initials(first, last) {
  return ((first[0] || '') + (last[0] || '')).toUpperCase();
}

function daysAgo(date) {
  const diff = Math.floor((Date.now() - new Date(date)) / 86400000);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  if (diff < 7)  return `${diff} days ago`;
  if (diff < 14) return '1 week ago';
  return `${Math.floor(diff / 7)} weeks ago`;
}

// Format a DB row into the shape the frontend expects
function formatLead(row) {
  return {
    id          : row.id,
    name        : `${row.first_name} ${row.last_name}`,
    first_name  : row.first_name,
    last_name   : row.last_name,
    email       : row.email,
    phone       : row.phone       || '',
    company     : row.company     || '',
    job_title   : row.job_title   || '',
    website     : row.website     || '',
    linkedin    : row.linkedin    || '',
    status      : row.status,
    source      : row.source,
    score       : row.score,
    deal_value  : row.deal_value  ? Number(row.deal_value) : null,
    close_date  : row.close_date  || null,
   tags: (() => {
  try {
    return row.tags ? JSON.parse(row.tags) : [];
  } catch {
    return [];
  }
})(),
    notes       : row.notes       || '',
    avatar_color: row.avatar_color,
    avatar      : initials(row.first_name, row.last_name),
    date        : daysAgo(row.created_at),
    created_at  : row.created_at,
    updated_at  : row.updated_at,
  };
}

// ── ROUTES 
app.get('/api/leads', async (req, res) => {
  try {
    const {
      status, source, search,
      sort = 'newest',
      page = 1, limit = 100,
    } = req.query;

    let where  = [];
    let params = [];

    if (status && status !== 'all') {
      where.push('status = ?');
      params.push(status);
    }
    if (source) {
      where.push('source = ?');
      params.push(source);
    }
    if (search) {
      where.push('(first_name LIKE ? OR last_name LIKE ? OR email LIKE ? OR company LIKE ?)');
      const q = `%${search}%`;
      params.push(q, q, q, q);
    }

    const whereClause = where.length ? 'WHERE ' + where.join(' AND ') : '';

    const orderMap = {
      newest : 'created_at DESC',
      oldest : 'created_at ASC',
      name   : 'first_name ASC, last_name ASC',
      score  : 'score DESC',
    };
    const orderClause = 'ORDER BY ' + (orderMap[sort] || 'created_at DESC');

    // Pagination
    const offset     = (parseInt(page) - 1) * parseInt(limit);
    const limitClause = `LIMIT ${parseInt(limit)} OFFSET ${parseInt(offset)}`;

    // Counts per status
    const [countRows] = await pool.query(
      `SELECT status, COUNT(*) AS cnt FROM leads GROUP BY status`
    );
    const counts = { all: 0, new: 0, contacted: 0, qualified: 0, converted: 0, lost: 0 };
    countRows.forEach(r => {
      counts[r.status] = r.cnt;
      counts.all += r.cnt;
    });

    // Leads
    const [rows] = await pool.query(
      `SELECT * FROM leads ${whereClause} ${orderClause} ${limitClause}`,
      params
    );

    // Total for pagination (without limit)
    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) AS total FROM leads ${whereClause}`,
      params
    );

    res.json({
      success: true,
      data   : rows.map(formatLead),
      counts,
      total  : parseInt(total),
      page   : parseInt(page),
      pages  : Math.ceil(total / parseInt(limit)),
    });
  } catch (err) {
    console.error('[GET /api/leads]', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

// ── GET /api/leads/:id 
app.get('/api/leads/:id', async (req, res) => {
  try {
    const [[row]] = await pool.query('SELECT * FROM leads WHERE id = ?', [req.params.id]);
    if (!row) return res.status(404).json({ success: false, error: 'Lead not found' });
    res.json({ success: true, data: formatLead(row) });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ── POST /api/leads  
app.post('/api/leads', async (req, res) => {
  try {
    const {
      first_name, last_name, email, phone,
      company, job_title, website, linkedin,
      status = 'new', source = 'Organic',
      score = 50, deal_value, close_date,
      tags = [], notes, avatar_color,
    } = req.body;

    // Validate required
    if (!first_name || !first_name.trim()) return res.status(400).json({ success: false, error: 'first_name is required' });
    if (!last_name  || !last_name.trim())  return res.status(400).json({ success: false, error: 'last_name is required' });
    if (!email      || !email.trim())      return res.status(400).json({ success: false, error: 'email is required' });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ success: false, error: 'Invalid email format' });

    const [result] = await pool.query(
      `INSERT INTO leads
         (first_name, last_name, email, phone, company, job_title, website, linkedin,
          status, source, score, deal_value, close_date, tags, notes, avatar_color)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        first_name.trim(),
        last_name.trim(),
        email.trim().toLowerCase(),
        phone     || null,
        company   || null,
        job_title || null,
        website   || null,
        linkedin  || null,
        status,
        source,
        parseInt(score),
        deal_value ? parseFloat(deal_value) : null,
        close_date || null,
        JSON.stringify(Array.isArray(tags) ? tags : []),
        notes || null,
        avatar_color || 'linear-gradient(135deg,#7c6af7,#a594ff)',
      ]
    );

    // Return the full newly created lead
    const [[newRow]] = await pool.query('SELECT * FROM leads WHERE id = ?', [result.insertId]);

    console.log(`✅  Lead created: ${first_name} ${last_name} (id=${result.insertId})`);

    res.status(201).json({
      success: true,
      message: `Lead "${first_name} ${last_name}" created successfully`,
      data   : formatLead(newRow),
    });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ success: false, error: 'A lead with this email already exists' });
    }
    console.error('[POST /api/leads]', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

// ── PUT /api/leads/:id  
app.put('/api/leads/:id', async (req, res) => {
  try {
    const {
      first_name, last_name, email, phone,
      company, job_title, website, linkedin,
      status, source, score, deal_value, close_date,
      tags, notes, avatar_color,
    } = req.body;

    const fields = [];
    const params = [];

    const set = (col, val) => { if (val !== undefined) { fields.push(`${col} = ?`); params.push(val); } };

    set('first_name',   first_name);
    set('last_name',    last_name);
    set('email',        email?.toLowerCase());
    set('phone',        phone);
    set('company',      company);
    set('job_title',    job_title);
    set('website',      website);
    set('linkedin',     linkedin);
    set('status',       status);
    set('source',       source);
    set('score',        score !== undefined ? parseInt(score) : undefined);
    set('deal_value',   deal_value !== undefined ? (deal_value ? parseFloat(deal_value) : null) : undefined);
    set('close_date',   close_date);
    set('tags',         tags !== undefined ? JSON.stringify(tags) : undefined);
    set('notes',        notes);
    set('avatar_color', avatar_color);

    if (!fields.length) return res.status(400).json({ success: false, error: 'No fields to update' });

    params.push(req.params.id);
    await pool.query(`UPDATE leads SET ${fields.join(', ')} WHERE id = ?`, params);

    const [[updated]] = await pool.query('SELECT * FROM leads WHERE id = ?', [req.params.id]);
    if (!updated) return res.status(404).json({ success: false, error: 'Lead not found' });

    res.json({ success: true, message: 'Lead updated', data: formatLead(updated) });
  } catch (err) {
    console.error('[PUT /api/leads]', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

// ── DELETE /api/leads/:id 
app.delete('/api/leads/:id', async (req, res) => {
  try {
    const [result] = await pool.query('DELETE FROM leads WHERE id = ?', [req.params.id]);
    if (result.affectedRows === 0) return res.status(404).json({ success: false, error: 'Lead not found' });
    res.json({ success: true, message: 'Lead deleted' });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ── DELETE /api/leads 
app.delete('/api/leads', async (req, res) => {
  try {
    const { ids } = req.body; // array of IDs
    if (!Array.isArray(ids) || !ids.length) return res.status(400).json({ success: false, error: 'ids array required' });
    await pool.query('DELETE FROM leads WHERE id IN (?)', [ids]);
    res.json({ success: true, message: `${ids.length} lead(s) deleted` });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ── GET /api/dashboard 
app.get('/api/dashboard', async (req, res) => {
  try {
    // Status counts
    const [statusRows] = await pool.query(
      `SELECT status, COUNT(*) AS cnt FROM leads GROUP BY status`
    );
    const counts = { total: 0, new: 0, contacted: 0, qualified: 0, converted: 0, lost: 0 };
    statusRows.forEach(r => { counts[r.status] = r.cnt; counts.total += r.cnt; });

    // Recent leads (last 5)
    const [recentRows] = await pool.query(
      `SELECT * FROM leads ORDER BY created_at DESC LIMIT 5`
    );

    // Weekly chart: leads per day for last 7 days
    const [chartRows] = await pool.query(`
      SELECT
        DATE(created_at)                                   AS day,
        COUNT(*)                                           AS leads,
        SUM(status = 'converted')                          AS converted
      FROM leads
      WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 6 DAY)
      GROUP BY DATE(created_at)
      ORDER BY day ASC
    `);

    // Fill in missing days
    const chart = [];
    const dayLabels = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
    for (let i = 6; i >= 0; i--) {
      const d   = new Date();
      d.setDate(d.getDate() - i);
      const key = d.toISOString().split('T')[0];
      const row = chartRows.find(r => r.day.toISOString().split('T')[0] === key);
      chart.push({ day: dayLabels[d.getDay()], date: key, leads: row ? row.leads : 0, converted: row ? row.converted : 0 });
    }

    // Source breakdown
    const [sourceRows] = await pool.query(
      `SELECT source, COUNT(*) AS cnt FROM leads GROUP BY source ORDER BY cnt DESC`
    );

    // Pipeline (top deals by deal_value)
    const [pipelineRows] = await pool.query(
      `SELECT * FROM leads WHERE deal_value IS NOT NULL ORDER BY deal_value DESC LIMIT 5`
    );

    res.json({
      success  : true,
      counts,
      recent   : recentRows.map(formatLead),
      chart,
      sources  : sourceRows,
      pipeline : pipelineRows.map(formatLead),
    });
  } catch (err) {
    console.error('[GET /api/dashboard]', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

// ── Serve index (login) as root 
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'login.html'));
});

// ── 404 fallback
app.use((req, res) => {
  res.status(404).json({ success: false, error: 'Route not found' });
});

// ── START
app.listen(PORT, () => {
  console.log(`\n🚀  CRM Pro server running at http://localhost:${PORT}`);
  console.log(`📂  Serving static files from /public`);
  console.log(`🗄️   API base: http://localhost:${PORT}/api\n`);
});

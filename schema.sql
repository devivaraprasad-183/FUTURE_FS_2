-- ============================================================
--  CRM Pro — MySQL Schema
--  Run this ONCE to set up your database
--  Command: mysql -u root -p < schema.sql
-- ============================================================

CREATE DATABASE IF NOT EXISTS crm_pro
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE crm_pro;

-- ── LEADS TABLE ──────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS leads (
  id            INT AUTO_INCREMENT PRIMARY KEY,

  -- Personal
  first_name    VARCHAR(100)  NOT NULL,
  last_name     VARCHAR(100)  NOT NULL,
  email         VARCHAR(255)  NOT NULL UNIQUE,
  phone         VARCHAR(30)   DEFAULT NULL,

  -- Company
  company       VARCHAR(150)  DEFAULT NULL,
  job_title     VARCHAR(100)  DEFAULT NULL,
  website       VARCHAR(255)  DEFAULT NULL,
  linkedin      VARCHAR(255)  DEFAULT NULL,

  -- Qualification
  status        ENUM('new','contacted','qualified','converted','lost') NOT NULL DEFAULT 'new',
  source        ENUM('Organic','Referral','Paid Ads','Cold Outreach','Event') NOT NULL DEFAULT 'Organic',
  score         TINYINT UNSIGNED NOT NULL DEFAULT 50,
  deal_value    DECIMAL(12,2) DEFAULT NULL,
  close_date    DATE          DEFAULT NULL,

  -- Meta
  tags          JSON          DEFAULT NULL,   -- stored as ["tag1","tag2"]
  notes         TEXT          DEFAULT NULL,
  avatar_color  VARCHAR(120)  DEFAULT 'linear-gradient(135deg,#7c6af7,#a594ff)',

  created_at    DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  INDEX idx_status  (status),
  INDEX idx_source  (source),
  INDEX idx_score   (score),
  INDEX idx_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ── SEED DATA (matches the existing dashboard sample leads) ──
INSERT IGNORE INTO leads
  (first_name, last_name, email, phone, company, job_title, status, source, score, deal_value, avatar_color, notes, created_at)
VALUES
  ('John',    'Doe',      'john.doe@email.com',       '+1 555 0101', 'Freelance',     'Designer',       'new',       'Organic',       87, NULL,    'linear-gradient(135deg,#7c6af7,#a594ff)', 'Referred by Sarah', NOW() - INTERVAL 0  DAY),
  ('Sarah',   'Wilson',   'sarah.w@company.com',      '+1 555 0202', 'TechCorp',      'Product Manager','contacted', 'Referral',      72, 15000,  'linear-gradient(135deg,#2dd4bf,#22d3ee)', 'Demo scheduled',    NOW() - INTERVAL 1  DAY),
  ('Michael', 'Brown',    'm.brown@business.com',      '+1 555 0303', 'BusinessCo',    'CEO',            'converted', 'Paid Ads',      95, 48000,  'linear-gradient(135deg,#34d399,#10b981)', 'Closed deal Q1',    NOW() - INTERVAL 2  DAY),
  ('Emily',   'Johnson',  'emily.j@startup.io',        '+1 555 0404', 'Startup.io',    'Founder',        'new',       'Organic',       61, NULL,    'linear-gradient(135deg,#fbbf24,#f59e0b)', NULL,                NOW() - INTERVAL 3  DAY),
  ('David',   'Chen',     'd.chen@tech.co',            '+1 555 0505', 'Tech.co',       'Engineer',       'contacted', 'Cold Outreach', 78, 9000,   'linear-gradient(135deg,#f43f6a,#e11d48)', 'Follow-up next week',NOW() - INTERVAL 4 DAY),
  ('Rachel',  'Collins',  'r.collins@fintech.com',     '+1 555 0606', 'Fintech Corp',  'VP Sales',       'new',       'Referral',      90, 48000,  'linear-gradient(135deg,#818cf8,#6366f1)', NULL,                NOW() - INTERVAL 5  DAY),
  ('Tyler',   'Kim',      'tyler@saasventures.io',     '+1 555 0707', 'SaaS Ventures', 'CTO',            'contacted', 'Organic',       83, 34000,  'linear-gradient(135deg,#fb923c,#ea580c)', NULL,                NOW() - INTERVAL 6  DAY),
  ('Laura',   'Pierce',   'l.pierce@devagency.com',    '+1 555 0808', 'DevAgency',     'Director',       'converted', 'Paid Ads',      91, 29000,  'linear-gradient(135deg,#a3e635,#65a30d)', NULL,                NOW() - INTERVAL 7  DAY),
  ('Alex',    'Santos',   'a.santos@growthlab.co',     '+1 555 0909', 'Growth Lab',    'CMO',            'new',       'Referral',      55, 21000,  'linear-gradient(135deg,#38bdf8,#0284c7)', NULL,                NOW() - INTERVAL 8  DAY),
  ('Nina',    'Patel',    'nina.p@scale.ai',           '+1 555 1010', 'Scale.AI',      'Analyst',        'lost',      'Cold Outreach', 40, NULL,   'linear-gradient(135deg,#f472b6,#db2777)', 'Budget constraints',NOW() - INTERVAL 10 DAY);

SELECT CONCAT('✅ Schema ready — ', COUNT(*), ' seed leads inserted') AS status FROM leads;

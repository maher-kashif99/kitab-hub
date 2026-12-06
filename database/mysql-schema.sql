-- KITAB HUB — MySQL 8 relational schema (reference design, 16 tables)
-- The live academic deployment runs on Supabase (PostgreSQL); this MySQL design
-- mirrors the same model for the Node.js/Express backend in backend/.
CREATE DATABASE IF NOT EXISTS kitab_hub CHARACTER SET utf8mb4;
USE kitab_hub;

CREATE TABLE roles (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(50) NOT NULL UNIQUE          -- librarian, member
);
CREATE TABLE users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  role_id INT NOT NULL REFERENCES roles(id),
  email VARCHAR(190) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,      -- bcrypt
  full_name VARCHAR(120) NOT NULL,
  status ENUM('active','deactivated') NOT NULL DEFAULT 'active',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE members (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  registration_no VARCHAR(50) UNIQUE,
  phone VARCHAR(30),
  department VARCHAR(120),
  member_type ENUM('Student','Staff') NOT NULL DEFAULT 'Student',
  registration_date DATE NOT NULL DEFAULT (CURRENT_DATE)
);
CREATE TABLE authors (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(160) NOT NULL UNIQUE,
  bio TEXT
);
CREATE TABLE categories (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL UNIQUE,
  description TEXT
);
CREATE TABLE books (
  id INT AUTO_INCREMENT PRIMARY KEY,
  isbn VARCHAR(20) UNIQUE,
  title VARCHAR(255) NOT NULL,
  author_id INT REFERENCES authors(id) ON DELETE SET NULL,
  category_id INT REFERENCES categories(id) ON DELETE SET NULL,
  publisher VARCHAR(160),
  publication_year INT,
  description TEXT,
  cover_url VARCHAR(500),
  shelf_location VARCHAR(30),
  times_borrowed INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_books_title (title)
);
CREATE TABLE book_copies (
  id INT AUTO_INCREMENT PRIMARY KEY,
  book_id INT NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  copy_code VARCHAR(40) NOT NULL UNIQUE,    -- e.g. KH-4-02
  status ENUM('available','issued','maintenance') NOT NULL DEFAULT 'available'
);
CREATE TABLE transactions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  member_id INT NOT NULL REFERENCES members(id),
  book_id INT REFERENCES books(id) ON DELETE SET NULL,   -- history survives deletion
  book_title VARCHAR(255) NOT NULL,                      -- snapshot
  copy_id INT REFERENCES book_copies(id) ON DELETE SET NULL,
  issue_date DATE NOT NULL DEFAULT (CURRENT_DATE),
  due_date DATE NOT NULL,
  return_date DATE NULL,
  status ENUM('issued','returned') NOT NULL DEFAULT 'issued',
  fine_amount DECIMAL(10,2) NOT NULL DEFAULT 0,
  fine_status ENUM('none','pending','paid','waived','verification_pending') NOT NULL DEFAULT 'none',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_tx_member (member_id), INDEX idx_tx_status (status)
);
CREATE TABLE fines (
  id INT AUTO_INCREMENT PRIMARY KEY,
  transaction_id INT REFERENCES transactions(id) ON DELETE SET NULL,
  member_id INT NOT NULL REFERENCES members(id),
  days_late INT NOT NULL DEFAULT 0,
  amount DECIMAL(10,2) NOT NULL,
  paid_amount DECIMAL(10,2) NOT NULL DEFAULT 0,
  status ENUM('pending','partially_paid','paid','waived','verification_pending') NOT NULL DEFAULT 'pending',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE fine_payments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  fine_id INT NOT NULL REFERENCES fines(id) ON DELETE CASCADE,
  member_email VARCHAR(190),
  book_title VARCHAR(255),
  amount DECIMAL(10,2) NOT NULL,
  method ENUM('cash','simulated','jazzcash','easypaisa','bank') NOT NULL DEFAULT 'cash',
  sender_name VARCHAR(190),
  transaction_ref VARCHAR(120),
  screenshot_url TEXT,  -- member's payment screenshot (data URL in the demo, file URL in production)
  verification_status ENUM('pending_verification','verified','rejected') NOT NULL DEFAULT 'verified',
  rejection_reason TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE book_requests (
  id INT AUTO_INCREMENT PRIMARY KEY,
  member_id INT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  book_id INT REFERENCES books(id) ON DELETE SET NULL,
  book_title VARCHAR(255) NOT NULL,
  status ENUM('pending','notified','fulfilled','cancelled') NOT NULL DEFAULT 'pending',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE notifications (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT REFERENCES users(id) ON DELETE CASCADE,
  user_email VARCHAR(190),
  message TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE email_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  recipient VARCHAR(190), subject VARCHAR(255), body TEXT,
  status ENUM('logged','sent','failed') NOT NULL DEFAULT 'logged',  -- dev mode = logged
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE library_settings (
  setting_key VARCHAR(80) PRIMARY KEY,
  setting_value VARCHAR(255) NOT NULL
);
CREATE TABLE reports (
  id INT AUTO_INCREMENT PRIMARY KEY,
  generated_by INT REFERENCES users(id) ON DELETE SET NULL,
  report_type VARCHAR(80) NOT NULL,
  parameters JSON,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE activity_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  actor_email VARCHAR(190),
  action TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO roles (name) VALUES ('librarian'), ('member');
INSERT INTO library_settings (setting_key, setting_value) VALUES
  ('fine_per_day','20'), ('loan_days','14'), ('max_books_per_member','3');

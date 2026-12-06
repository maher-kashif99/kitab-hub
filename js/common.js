/* KITAB HUB — shared layer: Supabase client, data store, auth, navigation, helpers.
   Live data comes from Supabase; a local cache + seed data keeps every workflow
   functional in development mode (e.g. before schema v2 is applied). */
const KH_CFG = window.KITAB_CONFIG || {};
const hasSb = !!(KH_CFG.SUPABASE_URL && KH_CFG.SUPABASE_ANON_KEY && window.supabase);
const sb = hasSb ? window.supabase.createClient(KH_CFG.SUPABASE_URL, KH_CFG.SUPABASE_ANON_KEY) : null;
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const on = (s, ev, fn) => { const el = $(s); if (el) el.addEventListener(ev, fn); };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get(k, d) { try { const v = JSON.parse(localStorage.getItem('kh2_' + k)); return v ?? d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('kh2_' + k, JSON.stringify(v)); } catch (e) {} }
};
const today = () => new Date().toISOString().slice(0, 10);
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };
const daysLate = due => { const t = new Date(); t.setHours(0, 0, 0, 0); const d = new Date(due); d.setHours(0, 0, 0, 0); return Math.max(0, Math.round((t - d) / 86400000)); };
const cover = b => b.isbn ? `https://covers.openlibrary.org/b/isbn/${b.isbn}-L.jpg?default=false` : '';
const COVERS = ['linear-gradient(150deg,#0e7a5f,#07332a)', 'linear-gradient(150deg,#0a5c48,#0b4536)', 'linear-gradient(150deg,#146c54,#07332a)', 'linear-gradient(150deg,#0e7a5f,#12503f)'];
function toast(msg) { let t = $('.toast'); if (!t) { t = document.createElement('div'); t.className = 'toast'; document.body.appendChild(t); } t.textContent = msg; t.classList.add('show'); setTimeout(() => t.classList.remove('show'), 3200); }

/* ---------- Seed data (mirrors supabase/schema-v2.sql) ---------- */
const B = (title, author, category, isbn, publisher, year, total, avail, shelf, borrowed) => ({ title, author, category, isbn, publisher, year, copies_total: total, copies_available: avail, shelf_location: shelf, times_borrowed: borrowed, description: '' });
const SEED_BOOKS = [
  B('The Midnight Library', 'Matt Haig', 'Fiction', '9780525559474', 'Viking', 2020, 5, 3, 'A-01', 412),
  B('Atomic Habits', 'James Clear', 'Self-Help', '9780735211292', 'Avery', 2018, 6, 4, 'S-02', 389),
  B('Project Hail Mary', 'Andy Weir', 'Sci-Fi', '9780593135204', 'Ballantine Books', 2021, 4, 2, 'F-04', 356),
  B('Introduction to Algorithms', 'Thomas H. Cormen', 'Computer Science', '9780262033848', 'MIT Press', 2009, 8, 6, 'C-01', 298),
  B('Clean Code', 'Robert C. Martin', 'Computer Science', '9780132350884', 'Prentice Hall', 2008, 5, 5, 'C-02', 274),
  B('The Alchemist', 'Paulo Coelho', 'Fiction', '9780061122415', 'HarperOne', 1988, 6, 0, 'A-02', 251),
  B('Sapiens: A Brief History of Humankind', 'Yuval Noah Harari', 'History', '9780062316097', 'Harper', 2011, 4, 3, 'H-01', 233),
  B('Database System Concepts', 'Abraham Silberschatz', 'Computer Science', '9780073523323', 'McGraw-Hill', 2010, 6, 6, 'C-03', 198),
  B('Operating System Concepts', 'Abraham Silberschatz', 'Computer Science', '9781118063330', 'Wiley', 2012, 6, 4, 'C-04', 187),
  B('The Psychology of Money', 'Morgan Housel', 'Finance', '9780857197689', 'Harriman House', 2020, 5, 2, 'E-01', 176),
  B('A Brief History of Time', 'Stephen Hawking', 'Science', '9780553380163', 'Bantam', 1988, 3, 3, 'N-01', 154),
  B('Software Engineering', 'Ian Sommerville', 'Computer Science', '9780133943030', 'Pearson', 2015, 7, 5, 'C-05', 141),
  B('The Great Gatsby', 'F. Scott Fitzgerald', 'Fiction', '9780743273565', 'Scribner', 2004, 4, 4, 'A-03', 138),
  B('To Kill a Mockingbird', 'Harper Lee', 'Fiction', '9780061120084', 'Harper Perennial', 2006, 5, 3, 'A-04', 167),
  B('Pride and Prejudice', 'Jane Austen', 'Classic', '9780141439518', 'Penguin Classics', 2002, 4, 4, 'L-01', 119),
  B('1984', 'George Orwell', 'Fiction', '9780451524935', 'Signet Classics', 1950, 6, 5, 'A-05', 204),
  B('Thinking, Fast and Slow', 'Daniel Kahneman', 'Psychology', '9780374533557', 'Farrar, Straus and Giroux', 2013, 4, 2, 'P-01', 156),
  B('The Design of Everyday Things', 'Don Norman', 'Design', '9780465050659', 'Basic Books', 2013, 3, 3, 'D-01', 98),
  B('Computer Networking: A Top-Down Approach', 'James Kurose', 'Computer Science', '9780133594140', 'Pearson', 2016, 5, 4, 'C-06', 87),
  B('Artificial Intelligence: A Modern Approach', 'Stuart Russell', 'Computer Science', '9780134610993', 'Pearson', 2020, 4, 3, 'C-07', 93),
  B('Principles of Economics', 'N. Gregory Mankiw', 'Economics', '9780357038314', 'Cengage', 2020, 5, 5, 'E-02', 76),
  B('Human Anatomy & Physiology', 'Elaine N. Marieb', 'Science', '9780134580995', 'Pearson', 2018, 3, 2, 'N-02', 64)
].map((b, i) => ({ id: i + 1, ...b }));
function seedCopies(books) { const out = []; books.forEach(b => { for (let i = 1; i <= b.copies_total; i++) out.push({ id: out.length + 1, book_id: b.id, copy_code: 'KH-' + b.id + '-' + String(i).padStart(2, '0'), status: i <= b.copies_available ? 'available' : 'issued' }); }); return out; }
const SEED_TX = [
  { id: 1, member_email: 'student@kitabhub.com', member_name: 'Demo Student', book_id: 6, book_title: 'The Alchemist', copy_id: 29, issue_date: addDays(today(), -20), due_date: addDays(today(), -6), return_date: null, status: 'issued', fine_amount: 120, fine_status: 'pending' },
  { id: 2, member_email: 'student@kitabhub.com', member_name: 'Demo Student', book_id: 1, book_title: 'The Midnight Library', copy_id: 1, issue_date: addDays(today(), -9), due_date: addDays(today(), 5), return_date: null, status: 'issued', fine_amount: 0, fine_status: 'none' },
  { id: 3, member_email: 'staff@kitabhub.com', member_name: 'Demo Staff', book_id: 4, book_title: 'Introduction to Algorithms', copy_id: 17, issue_date: addDays(today(), -30), due_date: addDays(today(), -16), return_date: addDays(today(), -14), status: 'returned', fine_amount: 40, fine_status: 'paid' },
  { id: 4, member_email: 'student@kitabhub.com', member_name: 'Demo Student', book_id: 5, book_title: 'Clean Code', copy_id: 21, issue_date: addDays(today(), -32), due_date: addDays(today(), -18), return_date: addDays(today(), -14), status: 'returned', fine_amount: 80, fine_status: 'pending' },
  { id: 5, member_email: 'student@kitabhub.com', member_name: 'Demo Student', book_id: 2, book_title: 'Atomic Habits', copy_id: 7, issue_date: addDays(today(), -40), due_date: addDays(today(), -26), return_date: addDays(today(), -23), status: 'returned', fine_amount: 60, fine_status: 'partially_paid' },
  { id: 6, member_email: 'student@kitabhub.com', member_name: 'Demo Student', book_id: 16, book_title: '1984', copy_id: 61, issue_date: addDays(today(), -50), due_date: addDays(today(), -36), return_date: addDays(today(), -34), status: 'returned', fine_amount: 40, fine_status: 'paid' },
  { id: 7, member_email: 'student@kitabhub.com', member_name: 'Demo Student', book_id: 7, book_title: 'Sapiens: A Brief History of Humankind', copy_id: 25, issue_date: addDays(today(), -24), due_date: addDays(today(), -10), return_date: addDays(today(), -5), status: 'returned', fine_amount: 100, fine_status: 'verification_pending' }
];
/* Sample dummy receipt shown with the seeded Sapiens payment, so the screenshot
   verification flow can be demonstrated end to end without a real payment. */
function sampleReceipt() {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='360' height='470'><rect width='360' height='470' rx='18' fill='#ffffff'/><rect width='360' height='86' rx='18' fill='#0e7a5f'/><text x='180' y='38' font-family='Arial' font-size='22' font-weight='bold' fill='#ffffff' text-anchor='middle'>JazzCash</text><text x='180' y='64' font-family='Arial' font-size='14' fill='#d8e9e0' text-anchor='middle'>Payment Successful</text><circle cx='180' cy='128' r='26' fill='#e3f4ec'/><text x='180' y='138' font-family='Arial' font-size='26' fill='#0a5c48' text-anchor='middle'>✓</text><text x='180' y='188' font-family='Arial' font-size='30' font-weight='bold' fill='#1f2421' text-anchor='middle'>Rs 100.00</text><text x='30' y='238' font-family='Arial' font-size='14' fill='#6b7670'>Sent to</text><text x='330' y='238' font-family='Arial' font-size='14' font-weight='bold' fill='#1f2421' text-anchor='end'>Kitab Hub Library</text><text x='30' y='268' font-family='Arial' font-size='14' fill='#6b7670'>Account</text><text x='330' y='268' font-family='Arial' font-size='14' font-weight='bold' fill='#1f2421' text-anchor='end'>0300 0000000</text><text x='30' y='298' font-family='Arial' font-size='14' fill='#6b7670'>Sent by</text><text x='330' y='298' font-family='Arial' font-size='14' font-weight='bold' fill='#1f2421' text-anchor='end'>Demo Student</text><text x='30' y='328' font-family='Arial' font-size='14' fill='#6b7670'>Transaction ID</text><text x='330' y='328' font-family='Arial' font-size='14' font-weight='bold' fill='#1f2421' text-anchor='end'>JC88412026</text><text x='30' y='358' font-family='Arial' font-size='14' fill='#6b7670'>Purpose</text><text x='330' y='358' font-family='Arial' font-size='14' font-weight='bold' fill='#1f2421' text-anchor='end'>Library fine</text><text x='180' y='410' font-family='Arial' font-size='12' fill='#6b7670' text-anchor='middle'>Dummy demo receipt — no real money was transferred.</text><text x='180' y='432' font-family='Arial' font-size='12' fill='#6b7670' text-anchor='middle'>Kitab Hub · Fine payment</text></svg>`;
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
}
const SEED_PAYMENTS = [
  { id: 9001, fine_id: 7, member_email: 'student@kitabhub.com', book_title: 'Sapiens: A Brief History of Humankind', amount: 100, method: 'jazzcash', sender_name: 'Demo Student', transaction_ref: 'JC88412026', screenshot_url: sampleReceipt(), verification_status: 'pending_verification', rejection_reason: '', created_at: addDays(today(), -1) },
  { id: 9002, fine_id: 5, member_email: 'student@kitabhub.com', book_title: 'Atomic Habits', amount: 30, method: 'cash', sender_name: '', transaction_ref: '', screenshot_url: '', verification_status: 'verified', rejection_reason: '', created_at: addDays(today(), -20) },
  { id: 9003, fine_id: 6, member_email: 'student@kitabhub.com', book_title: '1984', amount: 40, method: 'cash', sender_name: '', transaction_ref: '', screenshot_url: '', verification_status: 'verified', rejection_reason: '', created_at: addDays(today(), -33) }
];

/* ---------- Central data object ---------- */
const DB = {
  books: store.get('books', null) || JSON.parse(JSON.stringify(SEED_BOOKS)),
  copies: store.get('copies', null),
  members: store.get('members', []),
  transactions: store.get('transactions', null) || JSON.parse(JSON.stringify(SEED_TX)),
  fines: store.get('fines', []),
  finePayments: store.get('finePayments', null) || JSON.parse(JSON.stringify(SEED_PAYMENTS)),
  requests: store.get('requests', []),
  notifications: store.get('notifications', []),
  emailLogs: store.get('emailLogs', []),
  categories: store.get('categories', null),
  authors: store.get('authors', null),
  settings: Object.assign({ fine_per_day: 20, loan_days: 14, max_books_per_member: 3 }, store.get('settings', {}))
};
if (!DB.copies) DB.copies = seedCopies(DB.books);
if (!DB.categories) DB.categories = [...new Set(DB.books.map(b => b.category))].map((name, i) => ({ id: i + 1, name }));
if (!DB.authors) DB.authors = [...new Set(DB.books.map(b => b.author))].map((name, i) => ({ id: i + 1, name, bio: '' }));
if (!DB.fines.length) DB.fines = DB.transactions.filter(t => t.fine_amount > 0).map(t => ({ id: t.id, transaction_id: t.id, member_email: t.member_email, book_title: t.book_title, days_late: Math.round(t.fine_amount / 20), amount: t.fine_amount, paid_amount: t.fine_status === 'paid' ? t.fine_amount : (t.fine_status === 'partially_paid' ? Math.floor(t.fine_amount / 2) : 0), status: ['paid', 'partially_paid', 'verification_pending'].includes(t.fine_status) ? t.fine_status : 'pending', created_at: t.issue_date }));
function persist() { store.set('books', DB.books); store.set('copies', DB.copies); store.set('members', DB.members); store.set('transactions', DB.transactions); store.set('fines', DB.fines); store.set('finePayments', DB.finePayments); store.set('requests', DB.requests); store.set('notifications', DB.notifications); store.set('emailLogs', DB.emailLogs); store.set('categories', DB.categories); store.set('authors', DB.authors); store.set('settings', DB.settings); }
async function push(table, fn) { if (!sb) return; try { await fn(sb.from(table)); } catch (e) { /* v2 table may not exist yet — local cache remains authoritative in dev mode */ } }

/* ---------- Online fine payment (dummy demo accounts + screenshot verification) ---------- */
/* Demo accounts only: no real payment gateway is connected and no real money moves. */
const PAY_METHODS = [
  { id: 'jazzcash', name: 'JazzCash', account_title: 'Kitab Hub Library', account_number: '0300 0000000', hint: 'Open JazzCash, send the fine amount to this number, and save the confirmation screenshot.' },
  { id: 'easypaisa', name: 'Easypaisa', account_title: 'Kitab Hub Library', account_number: '0345 0000000', hint: 'Open Easypaisa, send the fine amount to this number, and save the confirmation screenshot.' },
  { id: 'bank', name: 'Bank Transfer', account_title: 'Kitab Hub Library', account_number: 'PK36 DUMM 0000 0000 0000 0000', hint: 'Transfer the fine amount to this IBAN from any banking app, and save the receipt screenshot.' }
];
const payMethodName = id => (PAY_METHODS.find(m => m.id === id)?.name || id || '');
/* Payments match a fine by id, or by member + book title when the payment was
   recorded against a local seed fine whose remote id differs. */
const paymentMatchesFine = (p, fine) => fine && (String(p.fine_id) === String(fine.id ?? fine) || (typeof fine === 'object' && p.book_title && p.book_title === fine.book_title && p.member_email === fine.member_email));
const pendingPaymentFor = fine => DB.finePayments.find(p => paymentMatchesFine(p, fine) && p.verification_status === 'pending_verification');
const paymentsForFine = fine => DB.finePayments.filter(p => paymentMatchesFine(p, fine));
const findFineForPayment = p => DB.fines.find(f => String(f.id) === String(p.fine_id)) || DB.fines.find(f => p.book_title && f.book_title === p.book_title && f.member_email === p.member_email);
/* Read an image file (upload, paste or drop) and shrink it so screenshots stay small in storage. */
function readScreenshot(file) {
  return new Promise((resolve, reject) => {
    if (!file || !/^image\//.test(file.type || '')) { reject(new Error('Please choose an image file (PNG or JPG).')); return; }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const max = 1100, scale = Math.min(1, max / Math.max(img.width, img.height));
      const w = Math.max(1, Math.round(img.width * scale)), h = Math.max(1, Math.round(img.height * scale));
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      cv.getContext('2d').drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);
      resolve(cv.toDataURL('image/jpeg', 0.82));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('That image could not be read. Please try another screenshot.')); };
    img.src = url;
  });
}
async function loadRemote() {
  if (!sb) return;
  try {
    const [b, p, t, f, r, s, c, cat, au, cp, fp] = await Promise.all([
      sb.from('books').select('*').order('title'), sb.from('profiles').select('*'),
      sb.from('transactions').select('*').order('id', { ascending: false }),
      sb.from('fines').select('*').order('id', { ascending: false }),
      sb.from('requests').select('*').order('id', { ascending: false }),
      sb.from('library_settings').select('*'),
      sb.from('book_copies').select('*'),
      sb.from('categories').select('*'), sb.from('authors').select('*'),
      sb.from('notifications').select('*').order('id', { ascending: false }).limit(100),
      sb.from('fine_payments').select('*').order('id', { ascending: false })
    ]);
    if (b.data?.length) DB.books = b.data;
    if (p.data?.length) DB.members = p.data.map(x => ({ id: x.id, name: x.full_name, email: x.email, phone: x.phone || '', role: x.role, registration_no: x.registration_no || '', department: x.department || '', member_type: x.member_type || 'Student', status: x.status || 'active', created_at: x.created_at }));
    if (t.data) DB.transactions = t.data;
    if (f.data?.length) { const remoteKeys = new Set(f.data.map(x => x.member_email + '|' + x.book_title + '|' + x.amount)); const localOnlyFines = DB.fines.filter(x => !remoteKeys.has(x.member_email + '|' + x.book_title + '|' + x.amount)); DB.fines = [...localOnlyFines, ...f.data]; }
    if (fp?.data?.length) { const remotePays = fp.data.map(x => ({ id: x.id, fine_id: x.fine_id, member_email: x.member_email || '', book_title: x.book_title || '', amount: x.amount, method: x.method || 'cash', sender_name: x.sender_name || '', transaction_ref: x.transaction_ref || '', screenshot_url: x.screenshot_url || '', verification_status: x.verification_status || 'verified', rejection_reason: x.rejection_reason || '', created_at: x.created_at || '' })); const remoteIds = new Set(remotePays.map(x => String(x.id))); const localOnly = DB.finePayments.filter(x => !remoteIds.has(String(x.id)) && x.screenshot_url); DB.finePayments = [...localOnly, ...remotePays]; }
    if (r.data) DB.requests = r.data;
    if (c.data?.length) DB.copies = c.data;
    if (cat.data?.length) DB.categories = cat.data;
    if (au.data?.length) DB.authors = au.data;
    if (s.data?.length) s.data.forEach(row => { const v = isNaN(+row.value) ? row.value : +row.value; DB.settings[row.key] = v; });
    persist();
  } catch (e) { console.warn('Remote load fell back to local data:', e.message || e); }
}

/* ---------- Notifications & email (dev mode: logged, never faked as sent) ---------- */
function notify(email, message) {
  DB.notifications.unshift({ id: Date.now(), user_email: email, message, created_at: today() });
  push('notifications', q => q.insert({ user_email: email, message }));
  logEmail(email, 'In-app notification', message);
  persist();
}
function logEmail(to, subject, body) {
  DB.emailLogs.unshift({ id: Date.now() + Math.random(), recipient: to, subject, body, status: 'logged', created_at: new Date().toLocaleString() });
  push('email_logs', q => q.insert({ recipient: to, subject, body, status: 'logged' }));
  persist();
}
function logActivity(action) { push('activity_logs', q => q.insert({ actor_email: user?.email || 'system', action })); }

/* ---------- Auth ---------- */
let user = store.get('user', null);
const DEMO_USERS = [
  { name: 'Library Admin', email: 'librarian@kitabhub.com', password: 'Librarian@123', role: 'librarian' },
  { name: 'Demo Student', email: 'student@kitabhub.com', password: 'Student@123', role: 'member', member_type: 'Student' },
  { name: 'Demo Staff', email: 'staff@kitabhub.com', password: 'Staff@123', role: 'member', member_type: 'Staff' }
];
function setUser(u) { user = u; store.set('user', u); }
async function syncSession() {
  if (!sb) return;
  try { const { data } = await sb.auth.getSession(); if (data?.session) { const u = data.session.user; let role = u.user_metadata?.role || 'member', name = u.user_metadata?.full_name || u.email; try { const { data: prof } = await sb.from('profiles').select('role,full_name').eq('id', u.id).single(); if (prof) { role = prof.role || role; name = prof.full_name || name; } } catch (e) {} setUser({ id: u.id, email: u.email, name, role }); } } catch (e) {}
}
async function signOut() { if (sb) { try { await sb.auth.signOut(); } catch (e) {} } setUser(null); location.href = relBase() + 'index.html'; }
function isLib() { return user && (user.role === 'librarian' || user.email === 'librarian@kitabhub.com'); }
function relBase() { const p = location.pathname; return (p.includes('/member/') || p.includes('/admin/')) ? '../' : ''; }
function requireRole(role, containerSel) {
  const ok = role === 'librarian' ? isLib() : (user && !isLib());
  if (ok) return true;
  const c = $(containerSel || '.dcontent') || document.body;
  c.innerHTML = `<div class="card" style="max-width:560px;margin:40px auto;text-align:center">
    <h2>Restricted Area</h2>
    <p style="color:var(--muted)">This section is available to ${role === 'librarian' ? 'the librarian' : 'registered members'} only. Please sign in with the appropriate account.</p>
    <div class="row" style="justify-content:center"><a class="btn" href="${relBase()}login.html">Go to Login</a><a class="btn ghost" href="${relBase()}index.html">Back to Home</a></div></div>`;
  return false;
}

/* ---------- Navigation builders ---------- */
const ICON = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>';
function publicNav(active) {
  const el = $('#pnav'); if (!el) return;
  const b = relBase();
  const links = [['index.html', 'Home'], ['catalog.html', 'Browse Books'], ['services.html', 'Services'], ['about.html', 'About'], ['contact.html', 'Contact']];
  el.innerHTML = `<div class="pnav-in"><a class="logo" href="${b}index.html"><span class="ic">${ICON}</span>Kitab<em>Hub</em></a>
  <button class="burger" id="burgerBtn" aria-label="Open menu" aria-expanded="false"><span></span><span></span><span></span></button>
  <nav class="plinks" id="plinks">${links.map(([h, t]) => `<a href="${b}${h}" class="${active === h ? 'active' : ''}">${t}</a>`).join('')}
  ${user ? `<a href="${b}${isLib() ? 'admin/dashboard.html' : 'member/dashboard.html'}">My Dashboard</a><a href="#" id="navLogout">Logout</a>` : `<a href="${b}login.html">Login</a><a class="btn small" href="${b}register.html">Sign Up</a>`}</nav></div>`;
  wireBurger('#burgerBtn', '#plinks');
  const lo = $('#navLogout'); if (lo) lo.addEventListener('click', e => { e.preventDefault(); signOut(); });
}
function wireBurger(btnSel, targetSel) {
  const btn = $(btnSel), tgt = $(targetSel); if (!btn || !tgt) return;
  btn.addEventListener('click', () => { const open = tgt.classList.toggle('open'); btn.classList.toggle('open', open); btn.setAttribute('aria-expanded', open); });
  tgt.querySelectorAll('a').forEach(a => a.addEventListener('click', () => { tgt.classList.remove('open'); btn.classList.remove('open'); }));
}
function dashShell(area, active, title, sub) {
  const side = $('#dside'), top = $('#dtop'); if (!side) return;
  const b = relBase();
  const memberLinks = [['dashboard.html', 'Dashboard'], ['../catalog.html', 'Browse Books'], ['borrowed.html', 'My Borrowed Books'], ['history.html', 'Borrowing History'], ['requests.html', 'My Requests'], ['fines.html', 'My Fines'], ['notifications.html', 'Notifications'], ['profile.html', 'My Profile'], ['settings.html', 'Account Settings']];
  const adminLinks = [['dashboard.html', 'Dashboard'], ['books.html', 'Manage Books'], ['book-add.html', 'Add New Book'], ['copies.html', 'Book Copies'], ['categories.html', 'Categories'], ['authors.html', 'Authors'], ['members.html', 'Manage Members'], ['member-add.html', 'Add New Member'], ['issue.html', 'Issue Books'], ['returns.html', 'Return Books'], ['transactions.html', 'Transactions'], ['fines.html', 'Fine Management'], ['requests.html', 'Book Requests'], ['notifications.html', 'Email & Notifications'], ['reports.html', 'Reports & Analytics'], ['settings.html', 'Library Settings'], ['profile.html', 'Profile Settings']];
  const links = area === 'admin' ? adminLinks : memberLinks;
  side.innerHTML = `<a class="logo" href="${b}index.html"><span class="ic">${ICON}</span>Kitab<em>Hub</em></a>
  <nav class="snav"><div class="grp">${area === 'admin' ? 'LIBRARIAN PANEL' : 'MEMBER AREA'}</div>
  ${links.map(([h, t]) => `<a href="${h}" class="${active === h ? 'active' : ''}">${t}</a>`).join('')}
  <div class="grp">GENERAL</div><a href="${b}index.html">Public Website</a><a href="#" id="sideLogout">Logout</a></nav>
  <div class="side-foot">${user ? esc(user.name) + '<br>' + esc(user.email) : ''}<br><span id="dbBadge">${hasSb ? 'Supabase: Connected' : 'Development Mode'}</span></div>`;
  if (top) top.innerHTML = `<button class="sburger" id="sburgerBtn" aria-label="Open navigation"><span></span><span></span><span></span></button>
  <div><strong>${esc(title)}</strong><div style="color:var(--muted);font-size:12.5px">${esc(sub || '')}</div></div>
  <div class="who"><span class="avatar">${esc((user?.name || 'G')[0].toUpperCase())}</span><span><strong>${esc(user?.name || 'Guest')}</strong><br><small style="color:var(--muted)">${user ? (isLib() ? 'Librarian' : 'Member') : ''}</small></span></div>`;
  let scrim = $('.scrim'); if (!scrim) { scrim = document.createElement('div'); scrim.className = 'scrim'; document.body.appendChild(scrim); }
  const sbBtn = $('#sburgerBtn');
  const toggle = force => { const open = force !== undefined ? force : !side.classList.contains('open'); side.classList.toggle('open', open); scrim.classList.toggle('show', open); };
  if (sbBtn) sbBtn.addEventListener('click', () => toggle());
  scrim.addEventListener('click', () => toggle(false));
  side.querySelectorAll('a').forEach(a => a.addEventListener('click', () => toggle(false)));
  const lo = $('#sideLogout'); if (lo) lo.addEventListener('click', e => { e.preventDefault(); signOut(); });
}
function bookCard(b, i, memberMode) {
  const avail = b.copies_available > 0;
  return `<article class="book"><div class="bcover" style="background:${COVERS[i % COVERS.length]}"><span>📖</span>${b.isbn ? `<img src="${cover(b)}" alt="Cover of ${esc(b.title)}" loading="lazy" onerror="this.remove()">` : ''}</div>
  <h3>${esc(b.title)}</h3><p>${esc(b.author)}</p><p>${esc(b.category)}${b.isbn ? ' · ISBN ' + esc(b.isbn) : ''}</p>
  <span class="pill ${avail ? 'ok' : 'out'}">${avail ? 'Available · ' + b.copies_available + ' of ' + b.copies_total + ' copies' : 'Unavailable — all copies issued'}</span>
  <div class="row"><a class="btn small ghost" href="${relBase()}book.html?id=${b.id}">View Details</a>
  ${avail ? '' : `<button class="btn small" onclick="requestBookById(${b.id})">Request This Book</button>`}</div></article>`;
}
window.requestBookById = function (id) {
  const b = DB.books.find(x => x.id === id); if (!b) return;
  if (!user) { toast('Please sign in to request a book.'); location.href = relBase() + 'login.html'; return; }
  if (DB.requests.some(r => r.book_title === b.title && r.member_email === user.email && r.status === 'pending')) { toast('You already have a pending request for this book.'); return; }
  const r = { id: Date.now(), member_email: user.email, book_title: b.title, status: 'pending', created_at: today() };
  DB.requests.unshift(r); push('requests', q => q.insert({ member_email: r.member_email, book_title: r.book_title }));
  notify(user.email, `Your request for "${b.title}" has been recorded. You will be notified when a copy becomes available.`);
  persist(); toast('Request submitted for "' + b.title + '".'); if (window.renderBooks) renderBooks();
};
async function initCommon() { await syncSession(); await loadRemote(); }

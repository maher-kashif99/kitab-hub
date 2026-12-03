/* KITAB HUB — public pages: landing, catalog, book details, auth, contact */
(async function () {
  await initCommon();
  const page = location.pathname.split('/').pop() || 'index.html';
  publicNav(page);

  /* ---------- Landing ---------- */
  if ($('#featuredBooks')) {
    const feat = [...DB.books].sort((a, b) => b.times_borrowed - a.times_borrowed).slice(0, 8);
    $('#featuredBooks').innerHTML = feat.map((b, i) => bookCard(b, i)).join('');
    const st = $('#heroStats');
    if (st) st.innerHTML = `<div><b>${DB.books.length * 1}+</b><span>Book titles</span></div><div><b>${DB.copies.length}</b><span>Physical copies</span></div><div><b>${DB.books.filter(b => b.copies_available > 0).length}</b><span>Available now</span></div><div><b>${DB.transactions.length}</b><span>Loans recorded</span></div>`;
    on('#heroSearchForm', 'submit', e => { e.preventDefault(); sessionStorage.setItem('kh_q', $('#heroSearch').value.trim()); location.href = 'catalog.html'; });
  }

  /* ---------- Catalog ---------- */
  if ($('#bookGrid')) {
    const cats = $('#catFilter'), auths = $('#authorFilter');
    [...new Set(DB.books.map(b => b.category))].sort().forEach(c => { const o = document.createElement('option'); o.textContent = c; cats.appendChild(o); });
    [...new Set(DB.books.map(b => b.author))].sort().forEach(a => { const o = document.createElement('option'); o.textContent = a; auths.appendChild(o); });
    const dl = $('#titleSuggestions'); if (dl) dl.innerHTML = DB.books.map(b => `<option value="${esc(b.title)}">`).join('') + DB.books.map(b => `<option value="${esc(b.author)}">`).join('');
    const q0 = sessionStorage.getItem('kh_q'); if (q0) { $('#bookSearch').value = q0; sessionStorage.removeItem('kh_q'); }
    window.renderBooks = function () {
      const q = ($('#bookSearch').value || '').toLowerCase(), cat = cats.value, aut = auths.value, av = $('#availFilter').value, sort = $('#sortBy').value;
      let list = DB.books.filter(b => (!cat || b.category === cat) && (!aut || b.author === aut) && (!av || (av === 'available' ? b.copies_available > 0 : b.copies_available === 0)) && (!q || b.title.toLowerCase().includes(q) || b.author.toLowerCase().includes(q) || (b.isbn || '').includes(q)));
      if (sort === 'title') list.sort((a, b) => a.title.localeCompare(b.title));
      if (sort === 'popular') list.sort((a, b) => b.times_borrowed - a.times_borrowed);
      if (sort === 'newest') list.sort((a, b) => (b.year || 0) - (a.year || 0));
      $('#bookGrid').innerHTML = list.length ? list.map((b, i) => bookCard(b, i)).join('') : '<p>No books match your search. Try a different title, author or category.</p>';
      const rc = $('#resultCount'); if (rc) rc.textContent = list.length + ' book(s) found';
    };
    ['#bookSearch', '#catFilter', '#authorFilter', '#availFilter', '#sortBy'].forEach(s => { on(s, 'input', renderBooks); on(s, 'change', renderBooks); });
    renderBooks();
  }

  /* ---------- Book details ---------- */
  if ($('#bookDetail')) {
    const id = +new URLSearchParams(location.search).get('id');
    const b = DB.books.find(x => x.id === id) || DB.books[0];
    if (b) {
      document.title = b.title + ' — Kitab Hub';
      const copies = DB.copies.filter(c => c.book_id === b.id);
      const avail = copies.length ? copies.filter(c => c.status === 'available').length : b.copies_available;
      $('#bookDetail').innerHTML = `<div class="card" style="display:grid;grid-template-columns:230px 1fr;gap:26px" id="bookDetailCard">
        <div class="bcover" style="height:320px;border-radius:12px;position:relative;overflow:hidden;display:grid;place-items:center;background:${COVERS[0]};color:#fff;font-size:44px"><span>📖</span>${b.isbn ? `<img src="${cover(b)}" alt="Cover of ${esc(b.title)}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover" onerror="this.remove()">` : ''}</div>
        <div><span class="chip">${esc(b.category)}</span><h1 style="font-size:30px;margin-top:10px">${esc(b.title)}</h1>
        <p style="color:var(--muted)">by <strong style="color:var(--ink)">${esc(b.author)}</strong></p>
        <table class="tbl"><tbody>
        <tr><td><strong>ISBN</strong></td><td>${esc(b.isbn || '—')}</td></tr>
        <tr><td><strong>Publisher</strong></td><td>${esc(b.publisher || '—')}</td></tr>
        <tr><td><strong>Publication Year</strong></td><td>${b.year || '—'}</td></tr>
        <tr><td><strong>Shelf Location</strong></td><td>${esc(b.shelf_location || '—')}</td></tr>
        <tr><td><strong>Total Copies</strong></td><td>${copies.length || b.copies_total}</td></tr>
        <tr><td><strong>Available Copies</strong></td><td>${avail}</td></tr></tbody></table>
        <p>${esc(b.description || 'A valued title in the Kitab Hub collection. Visit the library desk or sign in to request this book when all copies are issued.')}</p>
        <span class="pill ${avail > 0 ? 'ok' : 'out'}">${avail > 0 ? 'Available' : 'Unavailable — all copies issued'}</span>
        <div class="row" style="margin-top:14px">${avail > 0 ? '<span style="color:var(--muted)">Copies are issued at the librarian desk.</span>' : `<button class="btn" onclick="requestBookById(${b.id})">Request This Book</button>`}<a class="btn ghost" href="catalog.html">Back to Catalog</a></div>
        </div></div>`;
    }
  }

  /* ---------- Auth: login (role toggle: Member / Librarian) ---------- */
  let loginMode = 'member';
  const MODES = {
    member: { title: 'Member Login', sub: 'For Students & Staff — sign in to borrow books, track your loans, requests and fines.', btn: 'Login as Member' },
    librarian: { title: 'Librarian Login', sub: 'Library staff only — sign in to manage books, copies, issues, fines and reports.', btn: 'Login as Librarian' }
  };
  function applyLoginMode() {
    document.querySelectorAll('.rt-btn').forEach(b => b.classList.toggle('active', b.dataset.mode === loginMode));
    const m = MODES[loginMode];
    if ($('#loginTitle')) $('#loginTitle').textContent = m.title;
    if ($('#loginSub')) $('#loginSub').textContent = m.sub;
    if ($('#loginBtn')) $('#loginBtn').textContent = m.btn;
    if ($('#loginMsg')) $('#loginMsg').innerHTML = '';
  }
  document.querySelectorAll('.rt-btn').forEach(b => b.addEventListener('click', () => { loginMode = b.dataset.mode; applyLoginMode(); }));
  if ($('#loginForm')) applyLoginMode();

  on('#loginForm', 'submit', async e => {
    e.preventDefault();
    const email = $('#liEmail').value.trim(), pw = $('#liPass').value, msg = $('#loginMsg');
    if (sb) {
      const { data, error } = await sb.auth.signInWithPassword({ email, password: pw });
      if (error) { msg.innerHTML = '<span class="err">Sign-in failed: ' + esc(error.message) + '</span>'; return; }
      const u = data.user;
      let role = u.user_metadata?.role || 'member', name = u.user_metadata?.full_name || u.email;
      try { const { data: prof } = await sb.from('profiles').select('role,full_name').eq('id', u.id).single(); if (prof) { role = prof.role || role; name = prof.full_name || name; } } catch (err) {}
      if (loginMode === 'librarian' && role !== 'librarian') { await sb.auth.signOut(); setUser(null); msg.innerHTML = '<span class="err">This account is not a librarian account. Please switch to Member Login.</span>'; return; }
      setUser({ id: u.id, email: u.email, name, role });
    } else {
      const du = DEMO_USERS.find(x => x.email === email && x.password === pw) || store.get('localUsers', []).find(x => x.email === email && x.password === pw);
      if (!du) { msg.innerHTML = '<span class="err">Sign-in failed: invalid email or password.</span>'; return; }
      if (loginMode === 'librarian' && du.role !== 'librarian') { msg.innerHTML = '<span class="err">This account is not a librarian account. Please switch to Member Login.</span>'; return; }
      setUser({ name: du.name, email: du.email, role: du.role, member_type: du.member_type });
    }
    location.href = isLib() ? 'admin/dashboard.html' : 'member/dashboard.html';
  });

  /* ---------- Auth: register ---------- */
  on('#registerForm', 'submit', async e => {
    e.preventDefault();
    const name = $('#rgName').value.trim(), email = $('#rgEmail').value.trim(), pw = $('#rgPass').value, msg = $('#regMsg');
    if (pw.length < 6) { msg.innerHTML = '<span class="err">Password must be at least 6 characters.</span>'; return; }
    const profile = { full_name: name, email, role: 'member', registration_no: $('#rgReg').value.trim(), department: $('#rgDept').value.trim(), member_type: $('#rgType').value, status: 'active' };
    if (sb) {
      const { data, error } = await sb.auth.signUp({ email, password: pw, options: { data: { full_name: name, role: 'member' } } });
      if (error) { msg.innerHTML = '<span class="err">Registration failed: ' + esc(error.message) + '</span>'; return; }
      if (data.user) { await push('profiles', q => q.insert({ id: data.user.id, ...profile })); }
      if (data.session) { setUser({ id: data.user.id, email, name, role: 'member' }); notify(email, 'Welcome to Kitab Hub! Your member account has been created.'); location.href = 'member/dashboard.html'; return; }
      msg.textContent = 'Account created. Please sign in from the Login page.'; return;
    }
    const locals = store.get('localUsers', []);
    if (locals.some(x => x.email === email) || DEMO_USERS.some(x => x.email === email)) { msg.innerHTML = '<span class="err">An account with this email already exists.</span>'; return; }
    locals.push({ name, email, password: pw, role: 'member', member_type: profile.member_type }); store.set('localUsers', locals);
    DB.members.push({ name, email, role: 'member', registration_no: profile.registration_no, department: profile.department, member_type: profile.member_type, status: 'active' }); persist();
    setUser({ name, email, role: 'member', member_type: profile.member_type });
    notify(email, 'Welcome to Kitab Hub! Your member account has been created.');
    location.href = 'member/dashboard.html';
  });

  /* ---------- Auth: forgot / reset ---------- */
  on('#forgotForm', 'submit', async e => {
    e.preventDefault(); const email = $('#fpEmail').value.trim(), msg = $('#fpMsg');
    if (sb) { const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname.replace('forgot-password.html', 'reset-password.html') }); msg.innerHTML = error ? '<span class="err">' + esc(error.message) + '</span>' : 'Password reset link sent. Please check your email inbox.'; }
    else { logEmail(email, 'Password reset requested', 'A password reset was requested for this account (development mode: logged only).'); msg.textContent = 'Development mode: the reset request has been logged. Connect email delivery to send real reset links.'; }
  });
  on('#resetForm', 'submit', async e => {
    e.preventDefault(); const pw = $('#rpPass').value, msg = $('#rpMsg');
    if (sb) { const { error } = await sb.auth.updateUser({ password: pw }); msg.innerHTML = error ? '<span class="err">' + esc(error.message) + '</span>' : 'Password updated. You can now sign in with your new password.'; }
    else msg.textContent = 'Development mode: open this page from a reset email link to set a new password.';
  });

  /* ---------- Contact ---------- */
  on('#contactForm', 'submit', e => {
    e.preventDefault();
    logEmail('library desk', 'Website contact: ' + $('#ctSubject').value.trim(), $('#ctName').value.trim() + ' <' + $('#ctEmail').value.trim() + '>: ' + $('#ctMsg').value.trim());
    $('#contactMsg').textContent = 'Thank you — your message has been received by the library desk.'; e.target.reset();
  });
})();

/* KITAB HUB — librarian (admin) area */
(async function () {
  await initCommon();
  const page = location.pathname.split('/').pop();
  const titles = { 'dashboard.html': ['Admin Dashboard', 'Full library overview'], 'books.html': ['Manage Books', 'Add, edit, delete and search book records'], 'book-add.html': ['Add New Book', 'Create a new book record with physical copies'], 'copies.html': ['Book Copies', 'Every physical copy and its status'], 'categories.html': ['Categories', 'Manage book categories'], 'authors.html': ['Authors', 'Manage author records'], 'members.html': ['Manage Members', 'Registered library members'], 'member-add.html': ['Add New Member', 'Register a member record'], 'issue.html': ['Issue Books', 'Issue an available copy to a member'], 'returns.html': ['Return Books', 'Record returns and calculate fines'], 'transactions.html': ['Transactions', 'All borrowing transactions'], 'fines.html': ['Fine Management', 'Pending fines, payments and waivers'], 'requests.html': ['Book Requests', 'Member requests for unavailable books'], 'notifications.html': ['Email & Notifications', 'Notification centre and email log (development mode)'], 'reports.html': ['Reports & Analytics', 'Computed from live library records'], 'settings.html': ['Library Settings', 'Fine rate, loan period and borrowing limits'], 'profile.html': ['Profile Settings', 'Librarian account details'] };
  dashShell('admin', page, titles[page]?.[0] || 'Admin', titles[page]?.[1] || '');
  if (!requireRole('librarian')) return;
  const S = DB.settings;
  const bookById = id => DB.books.find(b => b.id === +id);
  const syncBookCounts = b => { const cs = DB.copies.filter(c => c.book_id === b.id); if (cs.length) { b.copies_total = cs.length; b.copies_available = cs.filter(c => c.status === 'available').length; } };
  const refreshBook = b => { syncBookCounts(b); push('books', q => q.update({ copies_total: b.copies_total, copies_available: b.copies_available, times_borrowed: b.times_borrowed }).eq('id', b.id)); };

  /* ---------- Dashboard ---------- */
  if ($('#aStats')) {
    const active = DB.transactions.filter(t => t.status === 'issued');
    const overdue = active.filter(t => daysLate(t.due_date) > 0);
    const pendingFines = DB.fines.filter(f => f.status === 'pending' || f.status === 'partially_paid' || f.status === 'verification_pending').reduce((a, f) => a + (f.amount - (f.paid_amount || 0)), 0);
    const cards = [
      ['Total Books', DB.books.length, 'titles in catalog', 0], ['Total Copies', DB.copies.length, 'physical copies', 0],
      ['Available Copies', DB.copies.filter(c => c.status === 'available').length, 'ready to issue', 0],
      ['Issued Copies', DB.copies.filter(c => c.status === 'issued').length, 'currently out', 0],
      ['Members', DB.members.filter(m => m.role !== 'librarian').length, 'registered', 0],
      ['Active Borrowings', active.length, 'open transactions', 0], ['Overdue Books', overdue.length, 'past due date', 0],
      ['Pending Fines', 'Rs ' + pendingFines, 'unpaid balance', 0]
    ];
    $('#aStats').innerHTML = cards.map((c, i) => `<div class="stat ${i === 0 ? 'hero-stat' : ''}"><p>${c[0]}</p><h3>${c[1]}</h3><small>${c[2]}</small></div>`).join('');
    const hours = [22, 30, 38, 34, 48, 55, 62, 70, 82, 100, 64, 44, 30], labels = ['8a', '9a', '10a', '11a', '12p', '1p', '2p', '3p', '4p', '5p', '6p', '7p', '8p'];
    $('#aBars').innerHTML = hours.map((h, i) => `<div style="--h:${h}%" class="${h === 100 ? 'peak' : ''}"><span>${labels[i]}</span></div>`).join('');
    const cats = {}; DB.books.forEach(b => cats[b.category] = (cats[b.category] || 0) + b.copies_total);
    const tot = Object.values(cats).reduce((a, c) => a + c, 0) || 1; const palette = ['#0e7a5f', '#c9a227', '#0a5c48', '#37b58f', '#7a5f0c'];
    const top = Object.entries(cats).sort((a, b) => b[1] - a[1]).slice(0, 5);
    let acc = 0; const segs = top.map(([c, n], i) => { const s = acc; acc += n / tot * 100; return `${palette[i]} ${s}% ${acc}%`; }).join(',');
    $('#catDonut').style.background = `conic-gradient(${segs})`;
    $('#catTotal').textContent = tot;
    $('#catLegend').innerHTML = top.map(([c, n], i) => `<span><i style="background:${palette[i]}"></i>${esc(c)} — ${Math.round(n / tot * 100)}%</span>`).join('');
    const pop = [...DB.books].sort((a, b) => b.times_borrowed - a.times_borrowed).slice(0, 5); const max = pop[0]?.times_borrowed || 1;
    $('#popularList').innerHTML = pop.map((b, i) => `<div class="pop"><span class="rank">0${i + 1}</span><div><strong>${esc(b.title)}</strong><small>${esc(b.author)} · ${esc(b.category)}</small><div class="bar"><i style="width:${Math.round(b.times_borrowed / max * 100)}%"></i></div></div><strong>${b.times_borrowed}</strong></div>`).join('');
    $('#recentTx').innerHTML = DB.transactions.slice(0, 6).map(t => `<div><strong>${esc(t.book_title)}</strong> → ${esc(t.member_name || t.member_email)}<br><small>${t.status} · issued ${t.issue_date} · due ${t.due_date}</small></div>`).join('') || '<div>No transactions yet.</div>';
    $('#recentBooks').innerHTML = [...DB.books].slice(-5).reverse().map(b => `<div><strong>${esc(b.title)}</strong><br><small>${esc(b.author)} · ${esc(b.category)} · ${b.copies_total} copies</small></div>`).join('');
  }

  /* ---------- Books CRUD ---------- */
  if ($('#manageBooks')) {
    const render = () => {
      const q = ($('#bookSearch').value || '').toLowerCase(), cat = $('#bookCat').value;
      const rows = DB.books.filter(b => (!cat || b.category === cat) && (!q || b.title.toLowerCase().includes(q) || b.author.toLowerCase().includes(q) || (b.isbn || '').includes(q)));
      $('#manageBooks').innerHTML = rows.map(b => `<div><strong>${esc(b.title)}</strong> — ${esc(b.author)}<br><small>${esc(b.category)} · ISBN ${esc(b.isbn || '—')} · ${esc(b.publisher || '')} ${b.year || ''} · Shelf ${esc(b.shelf_location || '—')} · ${b.copies_available}/${b.copies_total} available</small><br><button class="btn small ghost" onclick="editBook(${b.id})">Edit</button> <button class="btn small danger" onclick="delBook(${b.id})">Delete</button></div>`).join('') || '<div>No books found.</div>';
    };
    const cf = $('#bookCat'); [...new Set(DB.books.map(b => b.category))].forEach(c => { const o = document.createElement('option'); o.textContent = c; cf.appendChild(o); });
    on('#bookSearch', 'input', render); on('#bookCat', 'change', render);
    window.editBook = id => { const b = bookById(id); if (!b) return; $('#bId').value = b.id; $('#bTitle').value = b.title; $('#bAuthor').value = b.author; $('#bCategory').value = b.category; $('#bIsbn').value = b.isbn || ''; $('#bPublisher').value = b.publisher || ''; $('#bYear').value = b.year || ''; $('#bShelf').value = b.shelf_location || ''; $('#bCopies').value = b.copies_total; $('#bDesc').value = b.description || ''; window.scrollTo({ top: 0, behavior: 'smooth' }); };
    window.delBook = id => { if (!confirm('Delete this book record? Historical transactions will be kept.')) return; DB.books = DB.books.filter(b => b.id !== id); DB.copies = DB.copies.filter(c => c.book_id !== id); push('books', q => q.delete().eq('id', id)); logActivity('Book deleted: ' + id); persist(); render(); };
    on('#bookForm', 'submit', e => {
      e.preventDefault();
      const data = { title: $('#bTitle').value.trim(), author: $('#bAuthor').value.trim(), category: $('#bCategory').value.trim(), isbn: $('#bIsbn').value.trim(), publisher: $('#bPublisher').value.trim(), year: +$('#bYear').value || null, shelf_location: $('#bShelf').value.trim(), description: $('#bDesc').value.trim() };
      const id = $('#bId').value;
      if (id) { Object.assign(bookById(id), data); push('books', q => q.update(data).eq('id', +id)); $('#bookMsg').textContent = 'Book updated successfully.'; }
      else {
        const nb = { id: Date.now(), ...data, copies_total: +$('#bCopies').value || 1, copies_available: +$('#bCopies').value || 1, times_borrowed: 0 };
        DB.books.unshift(nb);
        for (let i = 1; i <= nb.copies_total; i++) DB.copies.push({ id: Date.now() + i, book_id: nb.id, copy_code: 'KH-' + nb.id + '-' + String(i).padStart(2, '0'), status: 'available' });
        push('books', q => q.insert({ title: nb.title, author: nb.author, category: nb.category, isbn: nb.isbn, publisher: nb.publisher, year: nb.year, shelf_location: nb.shelf_location, description: nb.description, copies_total: nb.copies_total, copies_available: nb.copies_available }).select().single().then(r => { if (r.data) { DB.copies.forEach(c => { if (c.book_id === nb.id) c.book_id = r.data.id; }); nb.id = r.data.id; persist(); } }));
        $('#bookMsg').textContent = 'Book added successfully with ' + nb.copies_total + ' copies.';
      }
      e.target.reset(); $('#bId').value = ''; persist(); render();
    });
    render();
  }

  /* ---------- Copies ---------- */
  if ($('#copyList')) {
    const render = () => {
      const q = ($('#copySearch').value || '').toLowerCase();
      $('#copyList').innerHTML = DB.copies.filter(c => { const b = bookById(c.book_id); return !q || c.copy_code.toLowerCase().includes(q) || (b && b.title.toLowerCase().includes(q)); }).map(c => { const b = bookById(c.book_id); return `<div><strong>${esc(c.copy_code)}</strong> — ${esc(b?.title || 'Unknown book')}<br><small>Status: ${c.status}</small><br><button class="btn small ghost" onclick="cycleCopy(${c.id})">Change Status</button></div>`; }).join('') || '<div>No copies found.</div>';
    };
    window.cycleCopy = id => { const c = DB.copies.find(x => x.id === id); if (!c) return; if (c.status === 'issued') { toast('An issued copy cannot change status until it is returned.'); return; } c.status = c.status === 'available' ? 'maintenance' : 'available'; const b = bookById(c.book_id); if (b) refreshBook(b); push('book_copies', q => q.update({ status: c.status }).eq('id', id)); persist(); render(); };
    on('#copySearch', 'input', render); render();
  }

  /* ---------- Categories & Authors ---------- */
  if ($('#catList')) {
    const render = () => { $('#catList').innerHTML = DB.categories.map(c => `<div><strong>${esc(c.name)}</strong> <small>· ${DB.books.filter(b => b.category === c.name).length} book(s)</small><br><button class="btn small danger" onclick="delCat(${c.id})">Delete</button></div>`).join('') || '<div>No categories yet.</div>'; };
    window.delCat = id => { DB.categories = DB.categories.filter(c => c.id !== id); push('categories', q => q.delete().eq('id', id)); persist(); render(); };
    on('#catForm', 'submit', e => { e.preventDefault(); const name = $('#cName').value.trim(); if (DB.categories.some(c => c.name.toLowerCase() === name.toLowerCase())) { $('#catMsg').textContent = 'Category already exists.'; return; } DB.categories.push({ id: Date.now(), name }); push('categories', q => q.insert({ name })); persist(); e.target.reset(); render(); });
    render();
  }
  if ($('#authorList')) {
    const render = () => { $('#authorList').innerHTML = DB.authors.map(a => `<div><strong>${esc(a.name)}</strong><br><small>${DB.books.filter(b => b.author === a.name).length} book(s) in catalog${a.bio ? ' · ' + esc(a.bio) : ''}</small><br><button class="btn small danger" onclick="delAuthor(${a.id})">Delete</button></div>`).join('') || '<div>No authors yet.</div>'; };
    window.delAuthor = id => { DB.authors = DB.authors.filter(a => a.id !== id); push('authors', q => q.delete().eq('id', id)); persist(); render(); };
    on('#authorForm', 'submit', e => { e.preventDefault(); const name = $('#aName').value.trim(); if (DB.authors.some(a => a.name.toLowerCase() === name.toLowerCase())) { $('#authorMsg').textContent = 'Author already exists.'; return; } DB.authors.push({ id: Date.now(), name, bio: $('#aBio').value.trim() }); push('authors', q => q.insert({ name, bio: $('#aBio').value.trim() })); persist(); e.target.reset(); render(); });
    render();
  }

  /* ---------- Members ---------- */
  if ($('#memberList')) {
    const render = () => {
      const q = ($('#memberSearch').value || '').toLowerCase();
      const list = DB.members.filter(m => m.role !== 'librarian' && (!q || m.name.toLowerCase().includes(q) || m.email.toLowerCase().includes(q)));
      $('#memberList').innerHTML = list.map(m => { const act = DB.transactions.filter(t => t.member_email === m.email && t.status === 'issued'); const finesDue = DB.fines.filter(f => f.member_email === m.email && f.status !== 'paid' && f.status !== 'waived').reduce((a, f) => a + (f.amount - (f.paid_amount || 0)), 0); return `<div><strong>${esc(m.name)}</strong> — ${esc(m.email)}<br><small>${esc(m.member_type || 'Student')} · ${esc(m.department || '')} ${m.registration_no ? '· Reg ' + esc(m.registration_no) : ''} · Status: ${m.status || 'active'} · Active loans: ${act.length} · History: ${DB.transactions.filter(t => t.member_email === m.email).length} · Fines due: Rs ${finesDue}${act.some(t => daysLate(t.due_date) > 0) ? ' · <b style="color:var(--red)">has overdue book(s)</b>' : ''}</small><br><button class="btn small ghost" onclick="toggleMember('${esc(m.email)}')">${(m.status || 'active') === 'active' ? 'Deactivate' : 'Activate'}</button></div>`; }).join('') || '<div>No members found. Members appear here after registration, or add one manually.</div>';
    };
    window.toggleMember = email => { const m = DB.members.find(x => x.email === email); if (!m) return; m.status = (m.status || 'active') === 'active' ? 'deactivated' : 'active'; if (sb && m.id) push('profiles', q => q.update({ status: m.status }).eq('id', m.id)); persist(); render(); toast('Member ' + m.status + '.'); };
    on('#memberSearch', 'input', render); render();
  }
  on('#memberForm', 'submit', e => {
    e.preventDefault();
    const m = { name: $('#mName').value.trim(), email: $('#mEmail').value.trim(), phone: $('#mPhone').value.trim(), registration_no: $('#mReg').value.trim(), department: $('#mDept').value.trim(), member_type: $('#mType').value, role: 'member', status: 'active' };
    if (DB.members.some(x => x.email === m.email)) { $('#memberMsg').textContent = 'A member with this email already exists.'; return; }
    DB.members.push(m); push('profiles', q => q.insert({ id: crypto.randomUUID(), full_name: m.name, email: m.email, phone: m.phone, registration_no: m.registration_no, department: m.department, member_type: m.member_type, role: 'member', status: 'active' }));
    persist(); $('#memberMsg').textContent = 'Member added. They can sign in after registering an account with this email.'; e.target.reset();
  });

  /* ---------- Issue ---------- */
  if ($('#issueForm')) {
    const fill = () => { $('#iBook').innerHTML = DB.books.filter(b => DB.copies.some(c => c.book_id === b.id && c.status === 'available')).map(b => `<option value="${b.id}">${esc(b.title)} (${DB.copies.filter(c => c.book_id === b.id && c.status === 'available').length} copy/copies available)</option>`).join('') || '<option value="">No books available</option>'; $('#iDue').value = addDays(today(), S.loan_days); };
    fill();
    on('#issueForm', 'submit', e => {
      e.preventDefault(); const msg = $('#issueMsg');
      const email = $('#iEmail').value.trim().toLowerCase();
      const member = DB.members.find(m => m.email.toLowerCase() === email);
      if (member && (member.status || 'active') !== 'active') { msg.innerHTML = '<span class="err">This member is deactivated and cannot borrow books.</span>'; return; }
      const activeCount = DB.transactions.filter(t => t.member_email === email && t.status === 'issued').length;
      if (activeCount >= S.max_books_per_member) { msg.innerHTML = '<span class="err">Borrowing limit reached: this member already has ' + activeCount + ' book(s) (limit ' + S.max_books_per_member + ').</span>'; return; }
      const b = bookById($('#iBook').value); if (!b) { msg.innerHTML = '<span class="err">Please select a book.</span>'; return; }
      const copy = DB.copies.find(c => c.book_id === b.id && c.status === 'available');
      if (!copy) { msg.innerHTML = '<span class="err">No copy of this book is available. The member can request it instead.</span>'; return; }
      const due = $('#iDue').value || addDays(today(), S.loan_days);
      const t = { id: Date.now(), member_email: email, member_name: member?.name || $('#iName').value.trim(), book_id: b.id, book_title: b.title, copy_id: copy.id, issue_date: today(), due_date: due, return_date: null, status: 'issued', fine_amount: 0, fine_status: 'none' };
      DB.transactions.unshift(t); copy.status = 'issued'; b.times_borrowed++; refreshBook(b);
      push('transactions', q => q.insert({ member_email: t.member_email, member_name: t.member_name, book_id: isNaN(+b.id) ? null : b.id, book_title: t.book_title, copy_id: isNaN(+copy.id) ? null : copy.id, due_date: due }).select().single().then(r => { if (r.data) t.id = r.data.id; persist(); }));
      push('book_copies', q => q.update({ status: 'issued' }).eq('id', copy.id));
      notify(email, `Book issued: "${b.title}" (copy ${copy.copy_code}). Due date: ${due}.`);
      logActivity('Issued ' + b.title + ' to ' + email);
      msg.textContent = `Issued successfully: "${b.title}" (copy ${copy.copy_code}) to ${email}, due ${due}. Transaction #${t.id}.`;
      persist(); fill();
    });
  }

  /* ---------- Returns ---------- */
  if ($('#returnList')) {
    const render = () => {
      const q = ($('#returnSearch').value || '').toLowerCase();
      const open = DB.transactions.filter(t => t.status === 'issued' && (!q || t.book_title.toLowerCase().includes(q) || t.member_email.includes(q)));
      $('#returnList').innerHTML = open.map(t => { const late = daysLate(t.due_date); return `<div><strong>${esc(t.book_title)}</strong> → ${esc(t.member_email)}<br><small>Issued ${t.issue_date} · Due ${t.due_date}${late > 0 ? ' · <b style="color:var(--red)">' + late + ' day(s) overdue — fine Rs ' + late * S.fine_per_day + '</b>' : ''}</small><br><button class="btn small" style="margin-top:7px" onclick="doReturn(${t.id})">Confirm Return</button></div>`; }).join('') || '<div>No open transactions found.</div>';
    };
    window.doReturn = id => {
      const t = DB.transactions.find(x => x.id === id); if (!t || t.status !== 'issued') { toast('This transaction is already closed.'); return; }
      const late = daysLate(t.due_date); const fineAmt = late * S.fine_per_day;
      t.status = 'returned'; t.return_date = today(); t.fine_amount = fineAmt; t.fine_status = fineAmt > 0 ? 'pending' : 'none';
      const copy = DB.copies.find(c => c.id === t.copy_id); if (copy) { copy.status = 'available'; push('book_copies', q => q.update({ status: 'available' }).eq('id', copy.id)); }
      const b = bookById(t.book_id); if (b) refreshBook(b);
      if (fineAmt > 0) { const f = { id: Date.now(), transaction_id: t.id, member_email: t.member_email, book_title: t.book_title, days_late: late, amount: fineAmt, paid_amount: 0, status: 'pending', created_at: today() }; DB.fines.unshift(f); push('fines', q => q.insert({ transaction_id: isNaN(+t.id) ? null : t.id, member_email: f.member_email, book_title: f.book_title, days_late: late, amount: fineAmt }).select().single().then(r => { if (r.data) f.id = r.data.id; persist(); })); notify(t.member_email, `Late return: "${t.book_title}" was returned ${late} day(s) late. A fine of Rs ${fineAmt} has been added to your account.`); }
      push('transactions', q => q.update({ status: 'returned', return_date: t.return_date, fine_amount: fineAmt, fine_status: t.fine_status }).eq('id', id));
      notify(t.member_email, `Return confirmed: "${t.book_title}" has been returned to the library.`);
      DB.requests.filter(r => r.book_title === t.book_title && r.status === 'pending').forEach(r => { r.status = 'notified'; push('requests', q => q.update({ status: 'notified' }).eq('id', r.id)); notify(r.member_email, `Good news! "${r.book_title}" is now available at the library. Visit the desk to borrow it.`); });
      logActivity('Returned ' + t.book_title);
      persist(); render(); toast('Return recorded' + (fineAmt ? ' — fine Rs ' + fineAmt : '') + '.');
    };
    on('#returnSearch', 'input', render); render();
  }

  /* ---------- Transactions ---------- */
  if ($('#txList')) {
    const render = () => {
      const s = $('#txStatus').value, q = ($('#txSearch').value || '').toLowerCase();
      $('#txList').innerHTML = DB.transactions.filter(t => (!s || t.status === s) && (!q || t.book_title.toLowerCase().includes(q) || t.member_email.includes(q))).map(t => `<div><strong>#${t.id} — ${esc(t.book_title)}</strong> → ${esc(t.member_name || t.member_email)}<br><small>Issued ${t.issue_date} · Due ${t.due_date}${t.return_date ? ' · Returned ' + t.return_date : ''} · ${t.status}${t.fine_amount ? ' · Fine Rs ' + t.fine_amount + ' (' + t.fine_status + ')' : ''}</small></div>`).join('') || '<div>No transactions match.</div>';
    };
    on('#txStatus', 'change', render); on('#txSearch', 'input', render); render();
  }

  /* ---------- Fines admin ---------- */
  if ($('#adminFineList')) {
    const statusLabel = s => ({ pending: 'Pending', partially_paid: 'Partially Paid', paid: 'Paid', waived: 'Waived', verification_pending: 'Verification Pending' }[s] || String(s).replace(/_/g, ' '));
    const render = () => {
      const pendingVers = DB.finePayments.filter(p => p.verification_status === 'pending_verification');
      const vbox = $('#verifyList');
      if (vbox) vbox.innerHTML = pendingVers.map(p => { const f = findFineForPayment(p); return `<div class="verify-row"><div class="verify-info"><strong>Rs ${p.amount}</strong> — ${esc(p.book_title || f?.book_title || '')} · ${esc(p.member_email || f?.member_email || '')}<br><small>Method: ${esc(payMethodName(p.method))} · Sender: ${esc(p.sender_name || '—')} · Transaction ID: ${esc(p.transaction_ref || '—')} · Submitted: ${esc(String(p.created_at || '').slice(0, 10))}${f ? ' · Fine total Rs ' + f.amount + ' · Already paid Rs ' + (f.paid_amount || 0) : ''}</small><br><button class="btn small" onclick="verifyPayment(${p.id})">Verify &amp; Mark Paid</button> <button class="btn small ghost" onclick="rejectPayment(${p.id})">Reject</button></div>${p.screenshot_url ? `<button class="shot-thumb" onclick="viewShot(${p.id})" title="Open payment screenshot"><img src="${p.screenshot_url}" alt="Payment screenshot submitted by the member"></button>` : '<small>No screenshot attached.</small>'}</div>`; }).join('') || '<div>No online payments are waiting for verification.</div>';
      const hist = DB.finePayments.filter(p => p.verification_status === 'verified' || p.verification_status === 'rejected').slice(0, 10);
      if (vbox && hist.length) vbox.innerHTML += '<h3 class="pay-step" style="margin-top:16px">Recent verification decisions</h3>' + hist.map(p => `<div class="verify-row"><div class="verify-info"><strong>Rs ${p.amount}</strong> — ${esc(p.book_title || '')} · ${esc(p.member_email || '')}<br><small>${esc(payMethodName(p.method))} · Ref: ${esc(p.transaction_ref || '—')} · <span class="badge ${p.verification_status === 'verified' ? 'okb' : 'bad'}">${p.verification_status}</span>${p.rejection_reason ? ' · Reason: ' + esc(p.rejection_reason) : ''}</small>${p.screenshot_url ? `<br><button class="btn small ghost" onclick="viewShot(${p.id})">View Screenshot</button>` : ''}</div>${p.screenshot_url ? `<button class="shot-thumb" onclick="viewShot(${p.id})" title="Open payment screenshot"><img src="${p.screenshot_url}" alt="Payment screenshot submitted by the member"></button>` : ''}</div>`).join('');
      $('#adminFineList').innerHTML = DB.fines.map(f => { const shots = paymentsForFine(f).filter(p => p.screenshot_url); return `<div><strong>Rs ${f.amount}</strong> — ${esc(f.book_title || '')} · ${esc(f.member_email)}<br><small>${f.days_late} day(s) late · Status: ${statusLabel(f.status)} · Paid: Rs ${f.paid_amount || 0}</small>${f.status === 'verification_pending' ? '<br><span class="badge wait">Online payment awaiting verification — see the verification queue above</span>' : ''}${shots.length ? `<div class="row" style="margin-top:8px">${shots.map(p => `<button class="shot-thumb" onclick="viewShot(${p.id})" title="View payment screenshot — Rs ${p.amount} (${p.verification_status})"><img src="${p.screenshot_url}" alt="Payment screenshot for this fine"></button>`).join('')}</div>` : ''}${f.status !== 'paid' && f.status !== 'waived' && f.status !== 'verification_pending' ? `<br><button class="btn small" onclick="recordPay(${f.id})">Record Cash Payment</button> <button class="btn small ghost" onclick="waiveFine(${f.id})">Waive</button>` : ''}</div>`; }).join('') || '<div>No fines recorded.</div>';
      const out = DB.fines.filter(f => f.status === 'pending' || f.status === 'partially_paid' || f.status === 'verification_pending').reduce((a, f) => a + (f.amount - (f.paid_amount || 0)), 0);
      const col = DB.fines.reduce((a, f) => a + (f.paid_amount || 0), 0);
      $('#fOut').textContent = 'Rs ' + out; $('#fCollected').textContent = 'Rs ' + col;
      const pv = $('#fPendingVer'); if (pv) pv.textContent = pendingVers.length;
    };
    window.viewShot = pid => { const p = DB.finePayments.find(x => String(x.id) === String(pid)); if (!p || !p.screenshot_url) return; $('#shotModal').innerHTML = `<div class="modal-back" onclick="if(event.target===this)closeShot()"><div class="modal-card"><h3>Payment Screenshot — Rs ${p.amount} via ${esc(payMethodName(p.method))}</h3><p><small>${esc(p.book_title || '')} · ${esc(p.member_email || '')} · Sender: ${esc(p.sender_name || '—')} · Transaction ID: ${esc(p.transaction_ref || '—')}</small></p><img src="${p.screenshot_url}" alt="Full payment screenshot"><div class="row" style="margin-top:12px"><button class="btn" onclick="verifyPayment(${p.id})">Verify &amp; Mark Paid</button><button class="btn ghost" onclick="closeShot()">Close</button></div></div></div>`; };
    window.closeShot = () => { $('#shotModal').innerHTML = ''; };
    window.verifyPayment = pid => {
      const p = DB.finePayments.find(x => String(x.id) === String(pid)); if (!p || p.verification_status !== 'pending_verification') return;
      const f = findFineForPayment(p); if (!f) { toast('The fine for this payment could not be found.'); return; }
      const v = Math.max(0, Math.min(p.amount, f.amount - (f.paid_amount || 0)));
      p.verification_status = 'verified'; p.rejection_reason = '';
      f.paid_amount = (f.paid_amount || 0) + v;
      f.status = f.paid_amount >= f.amount ? 'paid' : 'partially_paid';
      const t = DB.transactions.find(x => x.id === f.transaction_id); if (t) t.fine_status = f.status === 'paid' ? 'paid' : 'pending';
      push('fine_payments', q => q.update({ verification_status: 'verified' }).eq('id', pid));
      push('fines', q => q.update({ status: f.status, paid_amount: f.paid_amount }).eq('id', f.id));
      notify(f.member_email, `Your fine payment was verified: Rs ${v} via ${payMethodName(p.method)} for "${f.book_title}". ${f.status === 'paid' ? 'Your fine is now fully paid.' : 'Remaining balance: Rs ' + (f.amount - f.paid_amount) + '.'}`);
      logActivity('Fine payment verified: Rs ' + v + ' for ' + f.member_email);
      window.closeShot(); persist(); render(); toast('Payment verified — fine updated.');
    };
    window.rejectPayment = pid => {
      const p = DB.finePayments.find(x => String(x.id) === String(pid)); if (!p || p.verification_status !== 'pending_verification') return;
      const reason = prompt('Reason for rejecting this payment (the member will see it):', 'Screenshot is not clear. Please submit a clear screenshot showing the amount and transaction ID.');
      if (reason === null) return;
      const f = findFineForPayment(p);
      p.verification_status = 'rejected'; p.rejection_reason = reason.trim();
      if (f && f.status === 'verification_pending') { f.status = (f.paid_amount || 0) > 0 ? 'partially_paid' : 'pending'; const t = DB.transactions.find(x => x.id === f.transaction_id); if (t) t.fine_status = 'pending'; push('fines', q => q.update({ status: f.status }).eq('id', f.id)); }
      push('fine_payments', q => q.update({ verification_status: 'rejected', rejection_reason: p.rejection_reason }).eq('id', pid));
      if (f) notify(f.member_email, `Your fine payment for "${f.book_title}" could not be verified. Reason: ${p.rejection_reason} Please submit your payment screenshot again from My Fines.`);
      logActivity('Fine payment rejected for ' + (f?.member_email || p.member_email || ''));
      window.closeShot(); persist(); render(); toast('Payment rejected — the member has been notified.');
    };
    window.recordPay = id => { const f = DB.fines.find(x => x.id === id); if (!f) return; const amt = prompt('Payment amount (Rs). Outstanding: ' + (f.amount - (f.paid_amount || 0)), String(f.amount - (f.paid_amount || 0))); if (amt === null) return; const v = Math.max(0, Math.min(+amt || 0, f.amount - (f.paid_amount || 0))); f.paid_amount = (f.paid_amount || 0) + v; f.status = f.paid_amount >= f.amount ? 'paid' : 'partially_paid'; const t = DB.transactions.find(x => x.id === f.transaction_id); if (t) t.fine_status = f.status === 'paid' ? 'paid' : 'pending'; DB.finePayments.unshift({ id: Date.now(), fine_id: f.id, member_email: f.member_email, book_title: f.book_title || '', amount: v, method: 'cash', sender_name: '', transaction_ref: '', screenshot_url: '', verification_status: 'verified', rejection_reason: '', created_at: today() }); push('fines', q => q.update({ status: f.status, paid_amount: f.paid_amount }).eq('id', id)); push('fine_payments', q => q.insert({ fine_id: isNaN(+id) ? null : id, amount: v, method: 'cash' })); persist(); render(); toast('Payment recorded.'); };
    window.waiveFine = id => { const f = DB.fines.find(x => x.id === id); if (!f) return; f.status = 'waived'; const t = DB.transactions.find(x => x.id === f.transaction_id); if (t) t.fine_status = 'waived'; push('fines', q => q.update({ status: 'waived' }).eq('id', id)); persist(); render(); };
    render();
  }

  /* ---------- Requests admin ---------- */
  if ($('#adminReqList')) {
    $('#adminReqList').innerHTML = DB.requests.map(r => `<div><strong>${esc(r.book_title)}</strong> — ${esc(r.member_email)}<br><small>Status: ${r.status} · ${r.created_at || ''}</small>${r.status === 'pending' ? `<br><button class="btn small ghost" onclick="fulfilReq(${r.id})">Mark Fulfilled</button>` : ''}</div>`).join('') || '<div>No requests yet.</div>';
    window.fulfilReq = id => { const r = DB.requests.find(x => x.id === id); if (r) { r.status = 'fulfilled'; push('requests', q => q.update({ status: 'fulfilled' }).eq('id', id)); persist(); location.reload(); } };
  }

  /* ---------- Notifications / email centre ---------- */
  if ($('#emailLogList')) {
    $('#emailLogList').innerHTML = DB.emailLogs.slice(0, 30).map(l => `<div><strong>${esc(l.subject)}</strong> → ${esc(l.recipient)}<br><small>${esc(l.body || '')}</small><br><small>Status: ${l.status} (development mode — logged, not delivered) · ${esc(l.created_at || '')}</small></div>`).join('') || '<div>No email events logged yet.</div>';
    $('#adminNotifList').innerHTML = DB.notifications.slice(0, 20).map(n => `<div>${esc(n.message)}<br><small>${esc(n.user_email || '')} · ${esc(n.created_at || '')}</small></div>`).join('') || '<div>No notifications yet.</div>';
    on('#announceForm', 'submit', e => { e.preventDefault(); const text = $('#annText').value.trim(); DB.members.filter(m => m.role !== 'librarian').forEach(m => notify(m.email, 'Library announcement: ' + text)); logEmail('all members', 'Library announcement', text); persist(); toast('Announcement logged for all members.'); e.target.reset(); });
  }

  /* ---------- Reports ---------- */
  if ($('#reportBox')) {
    on('#genReport', 'click', () => {
      const from = $('#repFrom').value, to = $('#repTo').value;
      const inRange = d => (!from || d >= from) && (!to || d <= to);
      const tx = DB.transactions.filter(t => inRange(t.issue_date));
      const R = {
        'Total book titles': DB.books.length, 'Total physical copies': DB.copies.length,
        'Available copies': DB.copies.filter(c => c.status === 'available').length,
        'Issued copies': DB.copies.filter(c => c.status === 'issued').length,
        'Total members': DB.members.filter(m => m.role !== 'librarian').length,
        'Student members': DB.members.filter(m => m.member_type === 'Student').length,
        'Staff members': DB.members.filter(m => m.member_type === 'Staff').length,
        'Transactions in range': tx.length, 'Currently borrowed': DB.transactions.filter(t => t.status === 'issued').length,
        'Returned books': DB.transactions.filter(t => t.status === 'returned').length,
        'Overdue books': DB.transactions.filter(t => t.status === 'issued' && daysLate(t.due_date) > 0).length,
        'Fine collections (Rs)': DB.fines.reduce((a, f) => a + (f.paid_amount || 0), 0),
        'Pending fines (Rs)': DB.fines.filter(f => f.status === 'pending' || f.status === 'partially_paid' || f.status === 'verification_pending').reduce((a, f) => a + (f.amount - (f.paid_amount || 0)), 0),
        'Open book requests': DB.requests.filter(r => r.status === 'pending').length
      };
      $('#reportBox').innerHTML = Object.entries(R).map(([k, v]) => `<div style="display:flex;justify-content:space-between;border-bottom:1px solid var(--line);padding:7px 0"><span>${k}</span><strong>${v}</strong></div>`).join('');
      const topBooks = [...DB.books].sort((a, b) => b.times_borrowed - a.times_borrowed).slice(0, 5);
      $('#reportDetail').innerHTML = '<h3>Most Borrowed Books</h3>' + topBooks.map(b => `<div>${esc(b.title)} — ${b.times_borrowed} borrows</div>`).join('');
    });
    on('#exportCsv', 'click', () => {
      const csv = 'transaction_id,book,member,issue_date,due_date,return_date,status,fine_amount,fine_status\n' + DB.transactions.map(t => [t.id, '"' + t.book_title + '"', t.member_email, t.issue_date, t.due_date, t.return_date || '', t.status, t.fine_amount, t.fine_status].join(',')).join('\n');
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'kitab-hub-transactions.csv'; a.click();
    });
  }

  /* ---------- Settings ---------- */
  if ($('#libSettingsForm')) {
    $('#setFine').value = S.fine_per_day; $('#setDays').value = S.loan_days; $('#setMax').value = S.max_books_per_member;
    on('#libSettingsForm', 'submit', e => {
      e.preventDefault();
      DB.settings.fine_per_day = +$('#setFine').value || 20; DB.settings.loan_days = +$('#setDays').value || 14; DB.settings.max_books_per_member = +$('#setMax').value || 3;
      Object.entries(DB.settings).forEach(([k, v]) => push('library_settings', q => q.upsert({ key: k, value: String(v) }, { onConflict: 'key' })));
      persist(); $('#settingsMsg').textContent = 'Settings saved. The new fine rate, loan period and borrowing limit now apply to all new issues and returns.'; logActivity('Library settings updated');
    });
  }

  /* ---------- Librarian profile ---------- */
  if ($('#libProfileForm')) {
    $('#lpName').value = user.name || ''; $('#lpEmail').value = user.email || '';
    on('#libProfileForm', 'submit', async e => { e.preventDefault(); user.name = $('#lpName').value.trim(); setUser(user); persist(); $('#lpMsg').textContent = 'Profile updated.'; });
  }

  /* ---------- Add-book page (standalone form) ---------- */
  if ($('#bookAddForm')) {
    on('#bookAddForm', 'submit', e => {
      e.preventDefault();
      const nb = { id: Date.now(), title: $('#bTitle').value.trim(), author: $('#bAuthor').value.trim(), category: $('#bCategory').value.trim(), isbn: $('#bIsbn').value.trim(), publisher: $('#bPublisher').value.trim(), year: +$('#bYear').value || null, shelf_location: $('#bShelf').value.trim(), description: $('#bDesc').value.trim(), copies_total: +$('#bCopies').value || 1, copies_available: +$('#bCopies').value || 1, times_borrowed: 0 };
      DB.books.unshift(nb);
      for (let i = 1; i <= nb.copies_total; i++) DB.copies.push({ id: Date.now() + i, book_id: nb.id, copy_code: 'KH-' + nb.id + '-' + String(i).padStart(2, '0'), status: 'available' });
      push('books', q => q.insert({ title: nb.title, author: nb.author, category: nb.category, isbn: nb.isbn, publisher: nb.publisher, year: nb.year, shelf_location: nb.shelf_location, description: nb.description, copies_total: nb.copies_total, copies_available: nb.copies_available }));
      if (!DB.categories.some(c => c.name === nb.category)) DB.categories.push({ id: Date.now(), name: nb.category });
      if (!DB.authors.some(a => a.name === nb.author)) DB.authors.push({ id: Date.now(), name: nb.author, bio: '' });
      persist(); $('#bookMsg').textContent = 'Book added successfully with ' + nb.copies_total + ' physical copies. Find it under Manage Books.'; e.target.reset();
    });
  }
})();

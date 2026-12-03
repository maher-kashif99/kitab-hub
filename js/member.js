/* KITAB HUB — member area */
(async function () {
  await initCommon();
  const page = location.pathname.split('/').pop();
  const titles = { 'dashboard.html': ['Member Dashboard', 'Your books, fines and requests at a glance'], 'borrowed.html': ['My Borrowed Books', 'Books currently issued to you'], 'history.html': ['Borrowing History', 'Every book you have borrowed'], 'requests.html': ['My Requests', 'Unavailable books you are waiting for'], 'fines.html': ['My Fines', 'Late-return fines on your account'], 'notifications.html': ['Notifications', 'Messages from the library'], 'profile.html': ['My Profile', 'View and update your personal details'], 'settings.html': ['Account Settings', 'Password and preferences'] };
  dashShell('member', page, titles[page]?.[0] || 'Member Area', titles[page]?.[1] || '');
  if (!requireRole('member')) return;
  const myTx = () => DB.transactions.filter(t => t.member_email === user.email);
  const myFines = () => DB.fines.filter(f => f.member_email === user.email);

  if ($('#mStats')) {
    const cur = myTx().filter(t => t.status === 'issued');
    const pending = myFines().filter(f => f.status === 'pending' || f.status === 'partially_paid').reduce((a, f) => a + (f.amount - (f.paid_amount || 0)), 0);
    $('#mStats').innerHTML = `
      <div class="stat hero-stat"><span class="stat-ic">📚</span><p>Currently Borrowed</p><h3>${cur.length}</h3><small>books on loan</small></div>
      <div class="stat"><span class="stat-ic">🕘</span><p>Borrowing History</p><h3>${myTx().length}</h3><small>total transactions</small></div>
      <div class="stat"><span class="stat-ic">💰</span><p>Pending Fines</p><h3>Rs ${pending}</h3><small>unpaid balance</small></div>
      <div class="stat"><span class="stat-ic">✉️</span><p>Active Requests</p><h3>${DB.requests.filter(r => r.member_email === user.email && r.status === 'pending').length}</h3><small>books you are waiting for</small></div>`;
    $('#mCurrent').innerHTML = cur.length ? cur.map(t => txRow(t)).join('') : '<div>You have no books on loan right now. <a href="../catalog.html">Browse the catalog</a>.</div>';
    const dueSoon = cur.filter(t => daysLate(t.due_date) > 0 || (new Date(t.due_date) - new Date()) / 86400000 <= 3);
    $('#mAlerts').innerHTML = dueSoon.length ? dueSoon.map(t => `<div>${daysLate(t.due_date) > 0 ? '⚠️ <strong>Overdue:</strong>' : '⏰ <strong>Due soon:</strong>'} "${esc(t.book_title)}" — due ${t.due_date}.</div>`).join('') : '<div>No due-date alerts. Happy reading!</div>';
  }
  function txRow(t) {
    const late = t.status === 'issued' ? daysLate(t.due_date) : 0;
    return `<div><strong>${esc(t.book_title)}</strong><br><small>Issued ${t.issue_date} · Due ${t.due_date}${t.return_date ? ' · Returned ' + t.return_date : ''} · ${t.status}${late > 0 ? ' · <b style="color:var(--red)">' + late + ' day(s) overdue</b>' : ''}${t.fine_amount ? ' · Fine Rs ' + t.fine_amount + ' (' + t.fine_status + ')' : ''}</small></div>`;
  }
  if ($('#borrowedList')) $('#borrowedList').innerHTML = myTx().filter(t => t.status === 'issued').map(txRow).join('') || '<div>No books currently borrowed.</div>';
  if ($('#historyList')) {
    const f = $('#histFilter');
    const render = () => { const v = f ? f.value : ''; $('#historyList').innerHTML = myTx().filter(t => !v || t.status === v).map(txRow).join('') || '<div>No records found.</div>'; };
    if (f) f.addEventListener('change', render); render();
  }
  if ($('#myRequests')) {
    $('#myRequests').innerHTML = DB.requests.filter(r => r.member_email === user.email).map(r => `<div><strong>${esc(r.book_title)}</strong><br><small>Status: ${r.status} · Requested ${r.created_at || ''}</small>${r.status === 'pending' ? `<br><button class="btn small ghost" style="margin-top:7px" onclick="cancelRequest(${r.id})">Cancel Request</button>` : ''}</div>`).join('') || '<div>You have no book requests yet.</div>';
    window.cancelRequest = id => { const r = DB.requests.find(x => x.id === id); if (r) { r.status = 'cancelled'; push('requests', q => q.update({ status: 'cancelled' }).eq('id', id)); persist(); toast('Request cancelled.'); location.reload(); } };
  }
  if ($('#fineList')) {
    const render = () => {
      $('#fineList').innerHTML = myFines().map(f => `<div><strong>Rs ${f.amount}</strong> — ${esc(f.book_title || '')}<br><small>${f.days_late} day(s) late · Status: ${f.status.replace('_', ' ')} · Paid so far: Rs ${f.paid_amount || 0}</small>${f.status !== 'paid' && f.status !== 'waived' ? `<br><button class="btn small" style="margin-top:7px" onclick="payFine(${f.id})">Pay Now (Simulated)</button>` : ''}</div>`).join('') || '<div>No fines on your account.</div>';
      const bal = myFines().filter(f => f.status === 'pending' || f.status === 'partially_paid').reduce((a, f) => a + (f.amount - (f.paid_amount || 0)), 0);
      const el = $('#fineBalance'); if (el) el.textContent = 'Rs ' + bal;
    };
    window.payFine = id => { const f = DB.fines.find(x => x.id === id); if (!f) return; f.paid_amount = f.amount; f.status = 'paid'; const t = DB.transactions.find(x => x.id === f.transaction_id); if (t) t.fine_status = 'paid'; push('fines', q => q.update({ status: 'paid', paid_amount: f.amount }).eq('id', id)); push('fine_payments', q => q.insert({ fine_id: isNaN(+id) ? null : id, amount: f.amount, method: 'simulated' })); notify(user.email, `Payment recorded: Rs ${f.amount} for the fine on "${f.book_title}" (simulated payment — no real gateway is connected).`); persist(); render(); toast('Fine paid (simulated).'); };
    render();
  }
  if ($('#notifList')) $('#notifList').innerHTML = DB.notifications.filter(n => !n.user_email || n.user_email === user.email).map(n => `<div>${esc(n.message)}<br><small>${esc(n.created_at || '')}</small></div>`).join('') || '<div>No notifications yet.</div>';
  if ($('#profileForm')) {
    $('#pName').value = user.name || ''; $('#pEmail').value = user.email || '';
    const me = DB.members.find(m => m.email === user.email);
    if (me) { $('#pPhone').value = me.phone || ''; $('#pReg').value = me.registration_no || ''; $('#pDept').value = me.department || ''; $('#pType').value = me.member_type || 'Student'; }
    on('#profileForm', 'submit', async e => {
      e.preventDefault();
      user.name = $('#pName').value.trim();
      if (me) { Object.assign(me, { name: user.name, phone: $('#pPhone').value.trim(), registration_no: $('#pReg').value.trim(), department: $('#pDept').value.trim(), member_type: $('#pType').value }); }
      setUser(user);
      if (sb && user.id) await push('profiles', q => q.update({ full_name: user.name, phone: $('#pPhone').value.trim(), registration_no: $('#pReg').value.trim(), department: $('#pDept').value.trim(), member_type: $('#pType').value }).eq('id', user.id));
      persist(); $('#profileMsg').textContent = 'Profile updated successfully.'; toast('Profile updated.');
    });
  }
  if ($('#settingsForm')) {
    on('#settingsForm', 'submit', async e => {
      e.preventDefault(); const pw = $('#sPass').value, msg = $('#settingsMsg');
      if (pw && pw.length < 6) { msg.innerHTML = '<span class="err">Password must be at least 6 characters.</span>'; return; }
      if (sb && pw) { const { error } = await sb.auth.updateUser({ password: pw }); msg.innerHTML = error ? '<span class="err">' + esc(error.message) + '</span>' : 'Password changed successfully.'; }
      else msg.textContent = 'Preferences saved. (In development mode, password changes apply to connected accounts only.)';
    });
  }
})();

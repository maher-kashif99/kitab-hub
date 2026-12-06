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
    const pending = myFines().filter(f => f.status === 'pending' || f.status === 'partially_paid' || f.status === 'verification_pending').reduce((a, f) => a + (f.amount - (f.paid_amount || 0)), 0);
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
    let openFineId = null, shotData = '', draft = {};
    const captureDraft = () => { const a = $('#payAmount'), s = $('#paySender'), r = $('#payRef'), m = document.querySelector('input[name="payMethod"]:checked'); if (a) draft = { amount: a.value, sender: s ? s.value : '', ref: r ? r.value : '', method: m ? m.value : '' }; };
    const statusLabel = s => ({ pending: 'Pending', partially_paid: 'Partially Paid', paid: 'Paid', waived: 'Waived', verification_pending: 'Verification Pending' }[s] || s.replace(/_/g, ' '));
    const render = () => {
      $('#fineList').innerHTML = myFines().map(f => {
        const due = f.amount - (f.paid_amount || 0);
        const pend = pendingPaymentFor(f);
        const last = paymentsForFine(f)[0];
        let html = `<div><strong>Rs ${f.amount}</strong> — ${esc(f.book_title || '')}<br><small>${f.days_late} day(s) late · Status: ${statusLabel(f.status)} · Paid so far: Rs ${f.paid_amount || 0}${due > 0 && f.status !== 'waived' ? ' · Amount due: Rs ' + due : ''}</small>`;
        if (pend) html += `<br><span class="badge wait">Payment submitted — awaiting librarian verification</span><br><small>You sent Rs ${pend.amount} via ${esc(payMethodName(pend.method))}${pend.transaction_ref ? ' · Ref: ' + esc(pend.transaction_ref) : ''} on ${esc(String(pend.created_at || '').slice(0, 10))}. Your fine will be marked paid once the librarian verifies your screenshot.</small>`;
        else if (last && last.verification_status === 'rejected') html += `<br><span class="badge bad">Last payment was not verified</span>${last.rejection_reason ? `<br><small>Reason: ${esc(last.rejection_reason)}. Please check the payment and submit a clear screenshot again.</small>` : ''}`;
        else if (last && last.verification_status === 'verified') html += `<br><small>Last online payment verified: Rs ${last.amount} via ${esc(payMethodName(last.method))}.</small>`;
        const pays = paymentsForFine(f);
        if (pays.length) html += pays.map(p => `<div class="verify-row" style="margin-top:10px;border-top:1px solid var(--line);padding-top:10px"><div class="verify-info"><strong>Your payment: Rs ${p.amount}</strong> via ${esc(payMethodName(p.method))}<br><small>${p.sender_name ? 'Sender: ' + esc(p.sender_name) + ' · ' : ''}${p.transaction_ref ? 'Transaction ID: ' + esc(p.transaction_ref) + ' · ' : ''}Submitted: ${esc(String(p.created_at || '').slice(0, 10))}</small><br><span class="badge ${p.verification_status === 'verified' ? 'okb' : (p.verification_status === 'rejected' ? 'bad' : 'wait')}">${p.verification_status === 'verified' ? 'Verified' : (p.verification_status === 'rejected' ? 'Not verified' : 'Awaiting verification')}</span>${p.screenshot_url ? ` <button class="btn small ghost" onclick="viewMyShot(${p.id})">View Screenshot</button>` : ''}</div>${p.screenshot_url ? `<button class="shot-thumb" onclick="viewMyShot(${p.id})" title="View your payment screenshot"><img src="${p.screenshot_url}" alt="Your submitted payment screenshot"></button>` : ''}</div>`).join('');
        if (f.status !== 'paid' && f.status !== 'waived' && !pend) html += `<br><button class="btn small" style="margin-top:7px" onclick="payFine(${f.id})">${openFineId === f.id ? 'Close Payment Form' : 'Pay Fine Online'}</button>`;
        return html + '</div>';
      }).join('') || '<div>No fines on your account.</div>';
      const bal = myFines().filter(f => f.status === 'pending' || f.status === 'partially_paid' || f.status === 'verification_pending').reduce((a, f) => a + (f.amount - (f.paid_amount || 0)), 0);
      const el = $('#fineBalance'); if (el) el.textContent = 'Rs ' + bal;
      renderPanel();
    };
    const renderPanel = () => {
      const box = $('#payPanel'); if (!box) return;
      const f = DB.fines.find(x => x.id === openFineId);
      if (!f) { box.innerHTML = ''; return; }
      const due = f.amount - (f.paid_amount || 0);
      box.innerHTML = `<section class="pay-panel" id="payFormPanel">
        <h2>Pay Fine Online — Rs ${due} due</h2>
        <p class="psub" style="margin:4px 0 12px">Book: <strong>${esc(f.book_title || '')}</strong> · ${f.days_late} day(s) late. Follow the 3 steps below. These are dummy demo accounts — no real money is transferred.</p>
        <h3 class="pay-step">Step 1 — Choose a payment method</h3>
        <div class="pay-methods">${PAY_METHODS.map((m, i) => `<label class="pay-method"><input type="radio" name="payMethod" value="${m.id}" ${(draft.method ? draft.method === m.id : i === 0) ? 'checked' : ''}><span><strong>${m.name}</strong><br>Account Title: ${m.account_title}<br>Account / IBAN: <strong>${m.account_number}</strong><br><small>${m.hint}</small></span></label>`).join('')}</div>
        <h3 class="pay-step">Step 2 — Enter the payment details</h3>
        <div class="pay-grid">
          <label>Amount paid (Rs)<input type="number" id="payAmount" min="1" max="${due}" value="${esc(draft.amount || due)}"></label>
          <label>Your name on the sending account<input type="text" id="paySender" placeholder="e.g. Demo Student" value="${esc(draft.sender !== undefined ? draft.sender : (user.name || ''))}"></label>
          <label>Transaction ID / Reference<input type="text" id="payRef" placeholder="Shown on your payment receipt" value="${esc(draft.ref || '')}"></label>
        </div>
        <h3 class="pay-step">Step 3 — Attach the payment screenshot</h3>
        <div class="dropzone" id="shotDrop" tabindex="0">
          <p><strong>Click to upload</strong>, drag and drop the screenshot here, or press <strong>Ctrl+V</strong> to paste it.</p>
          <p><small>PNG or JPG. The screenshot must show the amount, the receiving account and the transaction ID.</small></p>
          <input type="file" id="shotFile" accept="image/png,image/jpeg,image/webp" hidden>
          <div id="shotPreview">${shotData ? `<img src="${shotData}" alt="Payment screenshot preview"><br><button type="button" class="btn small ghost" onclick="clearShot(event)">Remove screenshot</button>` : ''}</div>
        </div>
        <div class="row" style="margin-top:14px"><button class="btn" onclick="submitFinePayment(${f.id})">Submit for Verification</button><button class="btn ghost" onclick="payFine(${f.id})">Cancel</button></div>
        <p id="payMsg" class="pay-msg"></p>
      </section>`;
      const dz = $('#shotDrop'), fi = $('#shotFile');
      const take = async file => { captureDraft(); try { shotData = await readScreenshot(file); renderPanel(); toast('Screenshot attached.'); } catch (e) { const m = $('#payMsg'); if (m) m.innerHTML = '<span class="err">' + esc(e.message) + '</span>'; } };
      dz.addEventListener('click', e => { if (e.target.closest('button') || e.target.closest('input')) return; fi.click(); });
      fi.addEventListener('change', () => { if (fi.files[0]) take(fi.files[0]); });
      dz.addEventListener('dragover', e => { e.preventDefault(); dz.classList.add('over'); });
      dz.addEventListener('dragleave', () => dz.classList.remove('over'));
      dz.addEventListener('drop', e => { e.preventDefault(); dz.classList.remove('over'); const file = [...(e.dataTransfer.files || [])].find(x => /^image\//.test(x.type)); if (file) take(file); });
      dz.addEventListener('paste', e => { const item = [...(e.clipboardData?.items || [])].find(x => /^image\//.test(x.type)); if (item) { e.preventDefault(); take(item.getAsFile()); } });
      dz.focus();
    };
    window.viewMyShot = pid => { const p = DB.finePayments.find(x => String(x.id) === String(pid)); if (!p || !p.screenshot_url) return; const box = $('#shotModal'); if (box) box.innerHTML = `<div class="modal-back" onclick="if(event.target===this)closeMyShot()"><div class="modal-card"><h3>My Payment Screenshot — Rs ${p.amount} via ${esc(payMethodName(p.method))}</h3><p><small>${esc(p.book_title || '')}${p.transaction_ref ? ' · Transaction ID: ' + esc(p.transaction_ref) : ''} · Status: ${p.verification_status === 'verified' ? 'Verified' : (p.verification_status === 'rejected' ? 'Not verified' : 'Awaiting verification')}</small></p><img src="${p.screenshot_url}" alt="My submitted payment screenshot"><div class="row" style="margin-top:12px"><button class="btn ghost" onclick="closeMyShot()">Close</button></div></div></div>`; };
    window.closeMyShot = () => { const box = $('#shotModal'); if (box) box.innerHTML = ''; };
    window.clearShot = e => { if (e) e.stopPropagation(); captureDraft(); shotData = ''; renderPanel(); };
    window.payFine = id => { openFineId = openFineId === id ? null : id; shotData = ''; draft = {}; render(); const p = $('#payFormPanel'); if (p) p.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
    window.submitFinePayment = id => {
      const f = DB.fines.find(x => x.id === id); if (!f) return;
      const msg = $('#payMsg');
      const due = f.amount - (f.paid_amount || 0);
      const amount = Math.round(+$('#payAmount').value || 0);
      const method = (document.querySelector('input[name="payMethod"]:checked') || {}).value || PAY_METHODS[0].id;
      const sender = $('#paySender').value.trim();
      const ref = $('#payRef').value.trim();
      if (amount < 1 || amount > due) { msg.innerHTML = '<span class="err">Enter an amount between Rs 1 and Rs ' + due + '.</span>'; return; }
      if (!sender) { msg.innerHTML = '<span class="err">Enter the name on the sending account so the librarian can match your payment.</span>'; return; }
      if (!ref) { msg.innerHTML = '<span class="err">Enter the transaction ID / reference from your receipt.</span>'; return; }
      if (!shotData) { msg.innerHTML = '<span class="err">Attach your payment screenshot — upload it, drop it in the box, or paste it with Ctrl+V.</span>'; return; }
      const payment = { id: Date.now(), fine_id: f.id, member_email: user.email, book_title: f.book_title || '', amount, method, sender_name: sender, transaction_ref: ref, screenshot_url: shotData, verification_status: 'pending_verification', rejection_reason: '', created_at: today() };
      DB.finePayments.unshift(payment);
      f.status = 'verification_pending';
      const t = DB.transactions.find(x => x.id === f.transaction_id); if (t) t.fine_status = 'verification_pending';
      push('fines', q => q.update({ status: 'verification_pending' }).eq('id', id));
      push('fine_payments', q => q.insert({ fine_id: isNaN(+id) ? null : id, member_email: user.email, book_title: f.book_title || '', amount, method, sender_name: sender, transaction_ref: ref, screenshot_url: shotData, verification_status: 'pending_verification' }));
      notify(user.email, `Fine payment submitted for verification: Rs ${amount} via ${payMethodName(method)} for "${f.book_title}". The librarian will verify your screenshot before the fine is marked paid.`);
      logActivity('Fine payment submitted for verification: Rs ' + amount + ' (' + payMethodName(method) + ') by ' + user.email);
      openFineId = null; shotData = ''; draft = {}; persist(); render();
      toast('Payment submitted. The librarian will verify your screenshot.');
    };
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

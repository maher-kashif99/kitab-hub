// KITAB HUB — Library Management System. Supabase when configured, demo fallback otherwise.
const cfg = window.KITAB_CONFIG || {};
const hasSb = !!(cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY && window.supabase);
const sb = hasSb ? window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY) : null;
const $ = s => document.querySelector(s);
const on = (s,ev,fn)=>{ const el=$(s); if(el) el.addEventListener(ev,fn); };
const store = { get(k,d){ try{return JSON.parse(localStorage.getItem('kh_'+k)) ?? d}catch(e){return d} }, set(k,v){ localStorage.setItem('kh_'+k, JSON.stringify(v)) } };
const FINE_PER_DAY = 20, LOAN_DAYS = 14;
const COVERS = ['linear-gradient(135deg,#fb7c3c,#f96116)','linear-gradient(135deg,#1d9e75,#14714e)','linear-gradient(135deg,#f5a623,#e07f13)','linear-gradient(135deg,#7c5cd6,#5b3df0)','linear-gradient(135deg,#e5484d,#c23338)','linear-gradient(135deg,#2f9e9e,#1f7a7a)'];

let user = store.get('user', null);
let books = store.get('books', null);
const SEED_BOOKS = [
 ['The Midnight Library','Matt Haig','Fiction',5,3,412],['Atomic Habits','James Clear','Self-Help',6,4,389],
 ['Project Hail Mary','Andy Weir','Sci-Fi',4,2,356],['Introduction to Algorithms','Thomas H. Cormen','Computer Science',8,6,298],
 ['Clean Code','Robert C. Martin','Computer Science',5,5,274],['The Alchemist','Paulo Coelho','Fiction',6,0,251],
 ['Sapiens','Yuval Noah Harari','History',4,3,233],['Database System Concepts','Abraham Silberschatz','Computer Science',6,6,198],
 ['Operating System Concepts','Abraham Silberschatz','Computer Science',6,4,187],['The Psychology of Money','Morgan Housel','Finance',5,2,176],
 ['A Brief History of Time','Stephen Hawking','Science',3,3,154],['Software Engineering','Ian Sommerville','Computer Science',7,5,141]
].map((b,i)=>({id:i+1,title:b[0],author:b[1],category:b[2],copies_total:b[3],copies_available:b[4],times_borrowed:b[5]}));
if(!books){ books = SEED_BOOKS; store.set('books', books); }
let loans = store.get('loans', []), fines = store.get('fines', []), requests = store.get('requests', []), notifs = store.get('notifs', []), members = store.get('members', []);
function save(){ store.set('books',books); store.set('loans',loans); store.set('fines',fines); store.set('requests',requests); store.set('notifs',notifs); store.set('members',members); store.set('user',user); }
function isLib(){ return user && (user.role==='librarian' || user.email==='librarian@kitabhub.com'); }
function notify(email,msg){ notifs.unshift({user_email:email, message:msg, at:new Date().toLocaleString()}); if(sb){ try{ sb.from('notifications').insert({user_email:email, message:msg}); }catch(e){} } save(); }
function daysLate(due){ const t=new Date(); t.setHours(0,0,0,0); const d=new Date(due); d.setHours(0,0,0,0); return Math.max(0, Math.round((t-d)/86400000)); }

async function syncSession(){ if(!sb) return; try{ const {data}=await sb.auth.getSession(); if(data?.session){ const u=data.session.user; user={id:u.id,email:u.email,name:u.user_metadata?.full_name||u.email,role:u.user_metadata?.role||'member'}; save(); } }catch(e){} }
async function loadSb(){ if(!sb) return; try{
  const [b,l,f,r,p] = await Promise.all([ sb.from('books').select('*').order('title'), sb.from('loans').select('*').order('created_at',{ascending:false}).limit(100), sb.from('fines').select('*').order('created_at',{ascending:false}).limit(100), sb.from('requests').select('*').order('created_at',{ascending:false}).limit(50), sb.from('profiles').select('*').limit(100) ]);
  if(b.data?.length) books=b.data; if(l.data) loans=l.data; if(f.data) fines=f.data; if(r.data) requests=r.data; if(p.data?.length) members=p.data.map(x=>({name:x.full_name,email:x.email,phone:x.phone||'',role:x.role}));
  save(); }catch(e){ console.warn('Supabase load failed, using local data', e); } }

function render(){
  document.querySelectorAll('.lib-link').forEach(a=>{ a.style.display = isLib() ? '' : 'none'; });
  const ag=$('#adminGate'), ab=$('#adminBody'); if(ag&&ab){ ag.hidden = isLib(); ab.hidden = !isLib(); }
  const mg=$('#memberGate'); if(mg){ mg.hidden = isLib(); const grid=$('#memberGrid'); if(grid) grid.style.display = isLib() ? '' : 'none'; }
  const rg=$('#reportGate'); if(rg){ rg.hidden = isLib(); const rc=$('#reportCard'); if(rc) rc.style.display = isLib() ? '' : 'none'; const rd=$('#reportDetail'); if(rd) rd.style.display = isLib() ? '' : 'none'; }
  document.querySelectorAll('.snav a').forEach(a=>{ if(a.dataset.p === (location.pathname.split('/').pop()||'index.html')) a.classList.add('active'); });
  const td=$('#todayDate'); if(td) td.textContent = new Date().toLocaleDateString('en-GB',{weekday:'long', day:'numeric', month:'long', year:'numeric'});
  const bdg=$('#dbBadge'); if(bdg) bdg.textContent = sb ? 'Supabase: Connected' : 'Demo Mode';
  const ft=$('#footDb'); if(ft) ft.textContent = sb ? 'Data: Supabase (live)' : 'Data: Demo (local)';
  const ub=$('#userBtn'); if(ub) ub.textContent = user ? `${user.name} (${user.role})` : 'Guest';
  const lo=$('#logoutBtn'); if(lo) lo.hidden = !user;
  const ao=$('#authOpenBtn'); if(ao) ao.textContent = user ? user.name.split(' ')[0] : 'Login / Sign Up';
  const hl=$('#helloLine'); if(hl && user) hl.textContent = `Welcome back, ${user.name.split(' ')[0]} — here is today's library overview.`;
  // Dashboard stats
  if($('#stBooks')) $('#stBooks').textContent = books.reduce((a,b)=>a+b.copies_total,0);
  if($('#stMembers')) $('#stMembers').textContent = members.length || '—';
  if($('#stLoans')) $('#stLoans').textContent = loans.filter(l=>l.status==='issued').length;
  if($('#fOut') || $('#stFines')){ const fscope = isLib() ? fines : (user ? fines.filter(f=>f.member_email===user.email) : []); const out=fscope.filter(f=>f.status==='unpaid').reduce((a,f)=>a+f.amount,0); if($('#stFines')) $('#stFines').textContent='Rs '+out; if($('#fOut')) $('#fOut').textContent='Rs '+out; }
  if($('#fPaid')) $('#fPaid').textContent = 'Rs ' + (isLib() ? fines : (user ? fines.filter(f=>f.member_email===user.email) : [])).filter(f=>f.status==='paid').reduce((a,f)=>a+f.amount,0);
  if($('#popularList')){ const pop=[...books].sort((a,b)=>b.times_borrowed-a.times_borrowed).slice(0,5); const max=pop[0]?.times_borrowed||1;
    $('#popularList').innerHTML = pop.map((b,i)=>`<div class="pop"><span class="rank">0${i+1}</span><div><strong>${b.title}</strong><small>${b.author} · ${b.category}</small><div class="cover"><i style="width:${Math.round(b.times_borrowed/max*100)}%"></i></div></div><strong>${b.times_borrowed} ↗</strong></div>`).join(''); }
  if($('#recentLoans')) $('#recentLoans').innerHTML = loans.slice(0,5).map(l=>`<div><strong>${l.book_title}</strong> — ${l.member_email}<br><small>${l.status} · due ${l.due_date}${l.status==='issued'&&daysLate(l.due_date)>0?' · <b style="color:var(--red)">overdue '+daysLate(l.due_date)+'d</b>':''}</small></div>`).join('') || '<div>No loans yet.</div>';
  if($('#catDonut')){ const cats={}; books.forEach(b=>cats[b.category]=(cats[b.category]||0)+b.copies_total); const tot=Object.values(cats).reduce((a,c)=>a+c,0); $('#catTotal').textContent=tot;
    $('#catLegend').innerHTML = Object.entries(cats).sort((a,b)=>b[1]-a[1]).slice(0,5).map(([c,n],i)=>`<span><i style="background:${['#f97316','#2f9e9e','#7c5cd6','#e8a13a','#e5484d'][i]}"></i>${c} — ${Math.round(n/tot*100)}%</span>`).join(''); }
  if($('#homeBooks')){ const pop=[...books].sort((a,b)=>b.times_borrowed-a.times_borrowed).slice(0,8);
    $('#homeBooks').innerHTML = pop.map((b,i)=>`<div class="book"><div class="bcover" style="background:${COVERS[i%COVERS.length]}"><span>📖</span>${b.isbn?`<img src="https://covers.openlibrary.org/b/isbn/${b.isbn}-L.jpg?default=false" alt="Cover of ${b.title}" loading="lazy" onerror="this.remove()">`:''}</div><h3>${b.title}</h3><p>${b.author}</p><p>${b.category}</p><span class="pill ${b.copies_available>0?'ok':'out'}">${b.copies_available>0? b.copies_available+' available' : 'On loan'}</span>${b.copies_available>0?`<button class="btn sm" onclick="issueQuick(${b.id})">Issue Book</button>`:`<button class="btn ghost sm" onclick="requestBook('${b.title.replace(/'/g,"")}')">Request This Book</button>`}</div>`).join(''); }
  if($('#mySummary')){ if(!user) $('#mySummary').innerHTML='<div>Sign in to see your loans, fines and requests.</div>';
    else { const my=loans.filter(l=>l.member_email===user.email); const myF=fines.filter(f=>f.member_email===user.email&&f.status==='unpaid');
      $('#mySummary').innerHTML = `<div><strong>${my.filter(l=>l.status==='issued').length}</strong> book(s) currently on loan</div><div><strong>${my.length}</strong> total loans in your history</div><div><strong>Rs ${myF.reduce((a,f)=>a+f.amount,0)}</strong> outstanding fines</div>`; } }
  // Catalog
  const cf=$('#catFilter'); if(cf && cf.options.length<=1){ [...new Set(books.map(b=>b.category))].forEach(c=>{ const o=document.createElement('option'); o.textContent=c; cf.appendChild(o); }); }
  if($('#bookGrid')){ const q=($('#bookSearch')?.value||'').toLowerCase(), cat=cf?.value||'';
    $('#bookGrid').innerHTML = books.filter(b=>(!cat||b.category===cat)&&(!q||b.title.toLowerCase().includes(q)||b.author.toLowerCase().includes(q))).map((b,i)=>`<div class="book"><div class="bcover" style="background:${COVERS[i%COVERS.length]}"><span>📖</span>${b.isbn?`<img src="https://covers.openlibrary.org/b/isbn/${b.isbn}-L.jpg?default=false" alt="Cover of ${b.title}" loading="lazy" onerror="this.remove()">`:''}</div><h3>${b.title}</h3><p>${b.author}</p><p>${b.category}${b.isbn?' · ISBN '+b.isbn:''}</p><span class="pill ${b.copies_available>0?'ok':'out'}">${b.copies_available>0? b.copies_available+' available' : 'Issued — not available'}</span>
    ${b.copies_available>0?`<button class="btn sm" onclick="issueQuick(${b.id})">Issue Book</button>`:`<button class="btn ghost sm" onclick="requestBook('${b.title.replace(/'/g,"")}')">Request This Book</button>`}</div>`).join('') || '<p>No books match.</p>'; }
  if($('#iBook')) $('#iBook').innerHTML = books.filter(b=>b.copies_available>0).map(b=>`<option value="${b.id}">${b.title} (${b.copies_available} available)</option>`).join('');
  // Members
  const mf=$('#memberForm'); if(mf) mf.hidden = !isLib();
  if($('#memberGrid')) $('#memberGrid').innerHTML = members.length ? members.map(m=>`<div class="card"><h3 style="margin:0">${m.name}</h3><p style="color:var(--muted);margin:4px 0">${m.email}</p><p style="margin:2px 0">${m.phone||''} · ${m.role}</p><p style="margin:2px 0"><small>Loans: ${loans.filter(l=>l.member_email===m.email&&l.status==='issued').length} active · History: ${loans.filter(l=>l.member_email===m.email).length}</small></p>${isLib()?`<button class="btn ghost sm" onclick="delMember('${m.email}')">Delete</button>`:''}</div>`).join('') : '<p>No members yet — new sign-ups will appear here.</p>';
  // Loans
  const ie=$('#iEmail'); if(ie && user && !isLib()){ ie.value=user.email; ie.readOnly=true; const inm=$('#iName'); if(inm && !inm.value) inm.value=user.name||''; }
  const visLoans = isLib() ? loans : (user ? loans.filter(l=>l.member_email===user.email) : []);
  if($('#loanList')) $('#loanList').innerHTML = visLoans.length ? visLoans.map(l=>{ const late=l.status==='issued'?daysLate(l.due_date):0; return `<div class="${late>0?'overdue':''}"><strong>${l.book_title}</strong> → ${l.member_name||l.member_email}<br><small>Issued ${l.issue_date} · Due ${l.due_date} · ${l.status}${l.return_date?' · Returned '+l.return_date:''}${late>0?` · <b style="color:var(--red)">${late} days late — fine Rs ${late*FINE_PER_DAY}</b>`:''}${l.fine_amount?` · Fine Rs ${l.fine_amount}`:''}</small>${l.status==='issued'?`<br><button class="btn sm" style="margin-top:7px" onclick="returnBook(${l.id})">Return Book</button>`:''}</div>` }).join('') : '<div>No loans to show.</div>';
  // Fines
  const visFines = isLib() ? fines : (user ? fines.filter(f=>f.member_email===user.email) : []);
  if($('#fineList')) $('#fineList').innerHTML = visFines.length ? visFines.map(f=>`<div><strong>Rs ${f.amount}</strong> — ${f.book_title||''} · ${f.member_email}<br><small>${f.days_late} din late · ${f.status}</small>${f.status==='unpaid'?`<br><button class="btn sm" style="margin-top:7px" onclick="payFine(${f.id})">Mark Paid</button>`:''}</div>`).join('') : '<div>No fines — all books are being returned on time.</div>';
  // Requests + notifications
  const visReqs = isLib() ? requests : (user ? requests.filter(r=>r.member_email===user.email) : []);
  if($('#reqList')) $('#reqList').innerHTML = visReqs.length ? visReqs.map(r=>`<div><strong>${r.book_title}</strong> — ${r.member_email}<br><small>${r.status}</small></div>`).join('') : '<div>No requests yet.</div>';
  if($('#notifList')){ const mine = user ? notifs.filter(n=>!n.user_email||n.user_email===user.email) : notifs; $('#notifList').innerHTML = mine.slice(0,8).map(n=>`<div>${n.message}<br><small>${n.at||''}</small></div>`).join('') || '<div>No notifications yet.</div>'; }
  // Librarian manage books
  const lp=$('#libPanel'); if(lp) lp.hidden = !isLib();
  if($('#manageBooks')) $('#manageBooks').innerHTML = books.map(b=>`<div><strong>${b.title}</strong> — ${b.author}<br><small>${b.category} · ${b.copies_available}/${b.copies_total} available</small><br><button class="btn ghost sm" onclick="editBook(${b.id})">Edit</button> <button class="btn ghost sm" onclick="delBook(${b.id})">Delete</button></div>`).join('');
  // Profile
  if($('#pName') && user && !$('#pName').value){ $('#pName').value=user.name||''; $('#pEmail').value=user.email||''; }
  if($('#historyList')){ const mine=user?loans.filter(l=>l.member_email===user.email):[]; $('#historyList').innerHTML = mine.length?mine.map(l=>`<div><strong>${l.book_title}</strong><br><small>Issued ${l.issue_date} · Due ${l.due_date} · ${l.status}${l.fine_amount?' · Fine Rs '+l.fine_amount:''}</small></div>`).join(''):'<div>No borrowing history yet.</div>'; }
}
window.issueQuick = id => { location.href = 'loans.html'; sessionStorage.setItem('kh_issue_book', id); };
window.requestBook = async title => { if(!user){ openAuth(); return; }
  requests.unshift({book_title:title, member_email:user.email, status:'pending'}); if(sb){ try{ await sb.from('requests').insert({member_email:user.email, book_title:title}); }catch(e){} }
  notify(user.email, `Request recorded: "${title}" — you will be notified when it is available.`); save(); render(); alert('Request submitted: ' + title); };
window.returnBook = async id => { const l=loans.find(x=>x.id===id); if(!l) return;
  const late=daysLate(l.due_date); l.status='returned'; l.return_date=new Date().toISOString().slice(0,10); l.fine_amount=late*FINE_PER_DAY;
  const bk=books.find(b=>b.id===l.book_id || b.title===l.book_title); if(bk) bk.copies_available=Math.min(bk.copies_total, bk.copies_available+1);
  if(late>0){ const f={id:Date.now(), loan_id:l.id, member_email:l.member_email, book_title:l.book_title, days_late:late, amount:late*FINE_PER_DAY, status:'unpaid'}; fines.unshift(f);
    if(sb){ try{ await sb.from('fines').insert({loan_id:isNaN(+l.id)?null:l.id, member_email:f.member_email, book_title:f.book_title, days_late:late, amount:f.amount}); }catch(e){} }
    notify(l.member_email, `Late return: "${l.book_title}" ${late} days late — fine Rs ${f.amount}.`); }
  if(sb){ try{ await sb.from('loans').update({status:'returned', return_date:l.return_date, fine_amount:l.fine_amount}).eq('id',l.id); if(bk?.id) await sb.from('books').update({copies_available:bk.copies_available}).eq('id',bk.id); }catch(e){} }
  // pending requests for this book -> notify requesters (FR-12/14)
  requests.filter(r=>r.book_title===l.book_title && r.status==='pending').forEach(r=>{ r.status='notified'; notify(r.member_email, `Good news! "${r.book_title}" is now available at the library.`); });
  save(); render(); };
window.payFine = async id => { const f=fines.find(x=>x.id===id); if(!f) return; f.status='paid'; if(sb){ try{ await sb.from('fines').update({status:'paid'}).eq('id',id); }catch(e){} } save(); render(); };
window.delMember = async email => { members=members.filter(m=>m.email!==email); if(sb){ try{ await sb.from('profiles').delete().eq('email',email); }catch(e){} } save(); render(); };
window.editBook = id => { const b=books.find(x=>x.id===id); if(!b) return; $('#bId').value=b.id; $('#bTitle').value=b.title; $('#bAuthor').value=b.author; $('#bCategory').value=b.category; $('#bIsbn').value=b.isbn||''; $('#bYear').value=b.year||''; $('#bCopies').value=b.copies_total; window.scrollTo({top:0,behavior:'smooth'}); };
window.delBook = async id => { books=books.filter(b=>b.id!==id); if(sb){ try{ await sb.from('books').delete().eq('id',id); }catch(e){} } save(); render(); };

// AUTH POPUP
function buildAuth(){
  if($('#authModal')) return;
  const m=document.createElement('div'); m.id='authModal'; m.className='modal-back'; m.hidden=true;
  m.innerHTML=`<div class="modal-card" role="dialog" aria-modal="true">
   <button class="modal-x" id="authClose" aria-label="Close">×</button>
   <div class="brand" style="padding:0"><span class="brand-ic">📚</span> Kitab Hub</div>
   <div class="tabs"><button class="btn sm" id="mTabSignup" type="button">Sign Up</button><button class="btn sm ghost" id="mTabLogin" type="button">Login</button></div>
   <form id="mSignupForm"><label>Full name<input required id="mSuName" placeholder="Full name"></label>
   <label>Email<input required type="email" id="mSuEmail" placeholder="you@example.com"></label>
   <label>Password<input required type="password" id="mSuPass" placeholder="Minimum 6 characters"></label>
   <button class="btn big" type="submit">Create My Account</button><p class="msg" id="mSuMsg"></p></form>
   <form id="mLoginForm" hidden><label>Email<input required type="email" id="mLiEmail" placeholder="you@example.com"></label>
   <label>Password<input required type="password" id="mLiPass" placeholder="••••••••"></label>
   <button class="btn big" type="submit">Login</button><p class="msg" id="mLiMsg"></p></form>
   <p class="hint" style="color:var(--muted);font-size:13px;margin:0">For library members. The librarian signs in from the separate staff page linked in the footer.</p></div>`;
  document.body.appendChild(m);
  $('#authClose').addEventListener('click', closeAuth); m.addEventListener('click', e=>{ if(e.target===m) closeAuth(); });
  $('#mTabSignup').addEventListener('click', ()=>{ $('#mSignupForm').hidden=false; $('#mLoginForm').hidden=true; });
  $('#mTabLogin').addEventListener('click', ()=>{ $('#mSignupForm').hidden=true; $('#mLoginForm').hidden=false; });
  $('#mSignupForm').addEventListener('submit', async e=>{ e.preventDefault();
    const name=$('#mSuName').value.trim(), email=$('#mSuEmail').value.trim(), pw=$('#mSuPass').value;
    if(sb){ const {data,error}=await sb.auth.signUp({email, password:pw, options:{data:{full_name:name, role:'member'}}});
      if(error){ $('#mSuMsg').textContent='Error: '+error.message; return; }
      if(data.user){ try{ await sb.from('profiles').insert({id:data.user.id, full_name:name, email, role:'member'}); }catch(err){} }
      if(data.session){ user={id:data.user.id,name,email,role:'member'}; if(!members.find(x=>x.email===email)) members.push({name,email,role:'member',phone:''}); save(); render(); closeAuth(); alert('Account created — welcome, '+name+'!'); }
      else $('#mSuMsg').textContent='Account created — please sign in from the Login tab.';
    } else { user={name,email,role:'member'}; if(!members.find(x=>x.email===email)) members.push({name,email,role:'member',phone:''}); save(); render(); closeAuth(); } });
  $('#mLoginForm').addEventListener('submit', async e=>{ e.preventDefault();
    const email=$('#mLiEmail').value.trim(), pw=$('#mLiPass').value;
    if(sb){ const {data,error}=await sb.auth.signInWithPassword({email, password:pw});
      if(error){ $('#mLiMsg').textContent='Sign-in failed: '+error.message; return; }
      const u=data.user; user={id:u.id,email:u.email,name:u.user_metadata?.full_name||u.email,role:u.user_metadata?.role||'member'}; save(); await loadSb(); render(); closeAuth();
    } else { user={name:email,email,role:'member'}; save(); render(); closeAuth(); } });
}
function openAuth(){ buildAuth(); const m=$('#authModal'); if(m) m.hidden=false; }
function closeAuth(){ const m=$('#authModal'); if(m) m.hidden=true; }
on('#authOpenBtn','click', openAuth);
on('#logoutBtn','click', async ()=>{ if(sb){ try{ await sb.auth.signOut(); }catch(e){} } user=null; save(); render(); });
on('#globalSearch','keydown', e=>{ if(e.key==='Enter'){ const q=e.target.value.trim(); location.href='catalog.html'; sessionStorage.setItem('kh_q', q); } });

// FORMS
on('#issueForm','submit', async e=>{ e.preventDefault();
  if(!user){ openAuth(); $('#issueMsg').textContent='Please sign in first using the Login / Sign Up button above.'; return; }
  const bk=books.find(b=>b.id===+$('#iBook').value); if(!bk||bk.copies_available<1){ $('#issueMsg').textContent='This book is not available.'; return; }
  const due=$('#iDue').value || new Date(Date.now()+LOAN_DAYS*86400000).toISOString().slice(0,10);
  const l={id:Date.now(), book_id:bk.id, book_title:bk.title, member_email:$('#iEmail').value.trim(), member_name:$('#iName').value.trim(), issue_date:new Date().toISOString().slice(0,10), due_date:due, status:'issued', fine_amount:0};
  loans.unshift(l); bk.copies_available--; bk.times_borrowed++;
  if(sb){ try{ const r=await sb.from('loans').insert({book_id:bk.id, book_title:bk.title, member_email:l.member_email, member_name:l.member_name, due_date:due}).select().single(); if(r.data) l.id=r.data.id; await sb.from('books').update({copies_available:bk.copies_available, times_borrowed:bk.times_borrowed}).eq('id',bk.id); }catch(err){} }
  notify(l.member_email, `Book issued: "${bk.title}" — due date ${due}. Please return it by the due date.`);
  $('#issueMsg').textContent=`Issued! "${bk.title}" → ${l.member_email}, due ${due}.`; save(); render(); });
on('#memberForm','submit', async e=>{ e.preventDefault();
  const m={name:$('#mName').value.trim(), email:$('#mEmail').value.trim(), phone:$('#mPhone').value.trim(), role:'member'};
  if(members.find(x=>x.email===m.email)){ $('#memberMsg').textContent='This email is already registered as a member.'; return; }
  members.push(m); if(sb){ try{ await sb.from('profiles').insert({id:crypto.randomUUID(), full_name:m.name, email:m.email, phone:m.phone, role:'member'}); }catch(err){} }
  $('#memberMsg').textContent='Member added successfully.'; save(); render(); });
on('#reqForm','submit', async e=>{ e.preventDefault(); if(!user){ openAuth(); $('#reqMsg').textContent='Please sign in first.'; return; }
  const t=$('#rTitle').value.trim(); requests.unshift({book_title:t, member_email:user.email, status:'pending'});
  if(sb){ try{ await sb.from('requests').insert({member_email:user.email, book_title:t}); }catch(err){} }
  notify(user.email, `Request recorded: "${t}".`); $('#reqMsg').textContent='Request submitted — you will be notified when the book is available.'; save(); render(); });
on('#bookForm','submit', async e=>{ e.preventDefault(); if(!isLib()){ $('#bookMsg').textContent='Only the librarian can manage books.'; return; }
  const id=$('#bId').value; const data={title:$('#bTitle').value.trim(), author:$('#bAuthor').value.trim(), category:$('#bCategory').value.trim(), isbn:$('#bIsbn').value.trim(), year:+$('#bYear').value||null, copies_total:+$('#bCopies').value||1};
  if(id){ const b=books.find(x=>x.id===+id); Object.assign(b, data); if(sb){ try{ await sb.from('books').update(data).eq('id',+id); }catch(err){} } $('#bookMsg').textContent='Book updated successfully.'; }
  else { const nb={id:Date.now(), ...data, copies_available:data.copies_total, times_borrowed:0}; books.unshift(nb);
    if(sb){ try{ const r=await sb.from('books').insert(data).select().single(); if(r.data) nb.id=r.data.id; }catch(err){} } $('#bookMsg').textContent='Book added successfully.'; }
  e.target.reset(); $('#bId').value=''; save(); render(); });
on('#libLoginForm','submit', async e=>{ e.preventDefault();
  const email=$('#lEmail').value.trim(), pw=$('#lPass').value;
  if(sb){ const {data,error}=await sb.auth.signInWithPassword({email, password:pw});
    if(error){ $('#libMsg').textContent='Sign-in failed: '+error.message; return; }
    const u=data.user; if(!(email==='librarian@kitabhub.com'||u.user_metadata?.role==='librarian')){ await sb.auth.signOut(); user=null; save(); $('#libMsg').textContent='This is not a librarian account.'; render(); return; }
    user={id:u.id,email,name:'Librarian',role:'librarian'}; save(); await loadSb(); render(); $('#libMsg').textContent='Signed in successfully — the librarian panel is now open.';
  } else if(email==='librarian@kitabhub.com'){ user={name:'Librarian',email,role:'librarian'}; save(); render(); } });
on('#profileForm','submit', async e=>{ e.preventDefault(); if(!user){ openAuth(); return; }
  user.name=$('#pName').value.trim(); const m=members.find(x=>x.email===user.email); if(m){ m.name=user.name; m.phone=$('#pPhone').value.trim(); }
  if(sb&&user.id){ try{ await sb.from('profiles').update({full_name:user.name, phone:$('#pPhone').value.trim()}).eq('id',user.id); }catch(err){} }
  $('#profileMsg').textContent='Profile updated successfully.'; save(); render(); });
on('#genReport','click', ()=>{ const rb=$('#reportBox'); if(rb) rb.textContent=`Total books: ${books.reduce((a,b)=>a+b.copies_total,0)} copies (${books.length} titles) · Members: ${members.length} · Loans total: ${loans.length} · Active: ${loans.filter(l=>l.status==='issued').length} · Overdue: ${loans.filter(l=>l.status==='issued'&&daysLate(l.due_date)>0).length} · Fines outstanding: Rs ${fines.filter(f=>f.status==='unpaid').reduce((a,f)=>a+f.amount,0)} · Fines collected: Rs ${fines.filter(f=>f.status==='paid').reduce((a,f)=>a+f.amount,0)}`;
  const rd=$('#reportDetail'); if(rd) rd.innerHTML = loans.slice(0,10).map(l=>`<div>${l.book_title} → ${l.member_email} · ${l.status} · due ${l.due_date}</div>`).join(''); });
on('#exportCsv','click', ()=>{ const csv='book,member,issue_date,due_date,status,fine\n'+loans.map(l=>[l.book_title,l.member_email,l.issue_date,l.due_date,l.status,l.fine_amount].join(',')).join('\n');
  const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'})); a.download='kitab-hub-loans.csv'; a.click(); });
on('#bookSearch','input', render); on('#catFilter','change', render);
on('#refreshBooks','click', async ()=>{ await loadSb(); render(); });
(async()=>{ buildAuth(); await syncSession(); await loadSb();
  const q=sessionStorage.getItem('kh_q'); if(q && $('#bookSearch')){ $('#bookSearch').value=q; sessionStorage.removeItem('kh_q'); }
  const ib=sessionStorage.getItem('kh_issue_book'); if(ib && $('#iBook')){ $('#iBook').value=ib; sessionStorage.removeItem('kh_issue_book'); }
  if($('#iDue')) $('#iDue').value = new Date(Date.now()+LOAN_DAYS*86400000).toISOString().slice(0,10);
  render(); })();

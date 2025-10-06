/* Fully functional client-side prototype
   - Saved in localStorage
   - Pages: dashboard, goals, tracking, analytics, users, notifications, audit, settings
   - Features: Goals CRUD, KPIs, Users CRUD, progress sliders, charts (SVG), import/export, CSV, badges, logs
*/

(() => {
  const LS = {
    GOALS: 'proto_fn_goals_v1',
    USERS: 'proto_fn_users_v1',
    NOTIFS: 'proto_fn_notifs_v1',
    KPIS: 'proto_fn_kpis_v1',
    BADGES: 'proto_fn_badges_v1',
    AUDIT: 'proto_fn_audit_v1',
    SETTINGS: 'proto_fn_settings_v1'
  };

  // Demo seed
  const seedGoals = [
    { id: id(), title: 'Reduce disposal time', dept: 'Admin', desc: 'Avg disposal <48hrs', progress: 48, target: 100, created: Date.now()-86400000*10, createdBy: 'alice' },
    { id: id(), title: 'Service SLA compliance', dept: 'IT', desc: '95% SLA', progress: 72, target: 100, created: Date.now()-86400000*6, createdBy: 'bob' },
    { id: id(), title: 'Digitize records backlog', dept: 'Finance', desc: 'Digitize 60% backlogs', progress: 24, target: 100, created: Date.now()-86400000*30, createdBy: 'carol' }
  ];
  const seedUsers = [
    { id: id(), name: 'alice', role: 'Admin', dept: 'Admin' },
    { id: id(), name: 'bob', role: 'Manager', dept: 'IT' },
    { id: id(), name: 'carol', role: 'Employee', dept: 'Finance' }
  ];

  // State
  let goals = load(LS.GOALS) || seedGoals.slice();
  let users = load(LS.USERS) || seedUsers.slice();
  let notifs = load(LS.NOTIFS) || [];
  let kpis = load(LS.KPIS) || [];
  let badges = load(LS.BADGES) || {};
  let audit = load(LS.AUDIT) || [];
  let settings = load(LS.SETTINGS) || { theme: 'dark' };

  // Elements
  const pages = document.querySelectorAll('.nav-item');
  const pageEls = document.querySelectorAll('.page');
  const roleSelect = document.getElementById('roleSelect');
  const globalSearch = document.getElementById('globalSearch');
  const btnExport = document.getElementById('btnExport');
  const btnImport = document.getElementById('btnImport');
  const btnReset = document.getElementById('btnReset');

  // Dashboard refs
  const k_totalGoals = document.getElementById('k_totalGoals');
  const k_avgProgress = document.getElementById('k_avgProgress');
  const k_productivity = document.getElementById('k_productivity');
  const recentActivity = document.getElementById('recentActivity');
  const dashboardChart = document.getElementById('dashboardChart');
  const badgesList = document.getElementById('badgesList');
  const leaderboard = document.getElementById('leaderboard');

  // Goals refs
  const openNewGoal = document.getElementById('openNewGoal');
  const goalsContainer = document.getElementById('goalsContainer');
  const filterDept = document.getElementById('filterDept');
  const sortGoals = document.getElementById('sortGoals');
  const exportCSV = document.getElementById('exportCSV');

  // KPI refs
  const kpiName = document.getElementById('kpiName');
  const kpiTarget = document.getElementById('kpiTarget');
  const btnAddKpi = document.getElementById('btnAddKpi');
  const kpiList = document.getElementById('kpiList');

  // Tracking
  const trackingBoard = document.getElementById('trackingBoard');
  const btnBulk = document.getElementById('btnBulk');
  const btnApprove = document.getElementById('btnApprove');

  // Analytics
  const chartBars = document.getElementById('chartBars');
  const chartDepts = document.getElementById('chartDepts');
  const btnRefreshCharts = document.getElementById('btnRefreshCharts');

  // Users
  const userList = document.getElementById('userList');
  const openNewUser = document.getElementById('openNewUser');

  // Notifications
  const notifText = document.getElementById('notifText');
  const btnPushNotif = document.getElementById('btnPushNotif');
  const notifList = document.getElementById('notifList');

  // Audit
  const auditList = document.getElementById('auditList');
  const btnClearAudit = document.getElementById('btnClearAudit');

  // Settings
  const themeSelect = document.getElementById('themeSelect');
  const importFile = document.getElementById('importFile');

  // Modal
  const modal = document.getElementById('modal');
  const modalContent = document.getElementById('modalContent');
  const modalClose = document.getElementById('modalClose');

  // Wire events
  pages.forEach(p => p.addEventListener('click', onNav));
  roleSelect.addEventListener('change', ()=> log(`Role switched to ${roleSelect.value}`));
  globalSearch.addEventListener('input', renderAllDebounced);
  btnExport.addEventListener('click', exportJSON);
  btnImport.addEventListener('click', ()=> importFile.click());
  btnReset.addEventListener('click', resetDemo);

  openNewGoal.addEventListener('click', ()=> openModal(newGoalForm()));
  filterDept.addEventListener('change', renderGoals);
  sortGoals.addEventListener('change', renderGoals);
  exportCSV.addEventListener('click', ()=> downloadCSV('goals.csv', toCSV(goals)));
  btnAddKpi.addEventListener('click', addKpi);
  btnBulk.addEventListener('click', bulkUp);
  btnApprove.addEventListener('click', mockApprove);
  btnRefreshCharts.addEventListener('click', renderCharts);
  openNewUser.addEventListener('click', ()=> openModal(newUserForm()));
  btnPushNotif.addEventListener('click', pushNotifFromInput);
  btnClearAudit.addEventListener('click', ()=> { if(confirm('Clear logs?')) { audit=[]; save(LS.AUDIT, audit); renderAudit(); } });
  themeSelect.addEventListener('change', ()=> { settings.theme = themeSelect.value; save(LS.SETTINGS, settings); applyTheme(); });
  importFile.addEventListener('change', handleImportFile);
  modalClose.addEventListener('click', closeModal);
  modal.addEventListener('click', (e)=> { if(e.target === modal) closeModal(); });

  // Initial render
  applyTheme();
  renderAll();

  // ---- Rendering functions ----
  function renderAll(){
    renderGoals();
    renderDashboard();
    renderTracking();
    renderCharts();
    renderUsers();
    renderNotifs();
    renderAudit();
    renderKpis();
  }

  function renderDashboard(){
    k_totalGoals.textContent = goals.length;
    const avg = Math.round(goals.reduce((s,g)=>s+g.progress,0)/Math.max(1,goals.length));
    k_avgProgress.textContent = avg + '%';
    const productivity = Math.min(100, avg + goals.filter(g=>g.progress>=75).length*2);
    k_productivity.textContent = productivity;

    recentActivity.innerHTML = audit.slice().reverse().slice(0,6).map(a=>`<li>${escapeHtml(a)}</li>`).join('') || '<li class="muted">No activity</li>';
    drawBarChart(dashboardChart, goals.slice(0,8));
    badgesList.innerHTML = Object.keys(badges).length ? Object.keys(badges).map(k=>`<div class="badge">${escapeHtml(k)} (${badges[k].length})</div>`).join('') : '<div class="muted">No badges</div>';
    // leaderboard by progress sum per user
    const board = users.map(u=>({name:u.name,score: goals.filter(g=>g.createdBy===u.name).reduce((s,x)=>s+x.progress,0)})).sort((a,b)=>b.score-a.score);
    leaderboard.innerHTML = board.map(b=>`<li>${escapeHtml(b.name)} — ${b.score}</li>`).join('') || '<li class="muted">No data</li>';
  }

  function renderGoals(){
    const q = globalSearch.value.trim().toLowerCase();
    const dept = filterDept.value;
    let list = goals.slice();
    if(dept !== 'all') list = list.filter(g=>g.dept===dept);
    if(q) list = list.filter(g=>(g.title+g.desc+g.dept).toLowerCase().includes(q));
    const sort = sortGoals.value;
    if(sort==='progressDesc') list.sort((a,b)=>b.progress-a.progress);
    else if(sort==='progressAsc') list.sort((a,b)=>a.progress-b.progress);
    else list.sort((a,b)=>b.created - a.created);

    goalsContainer.innerHTML = list.length ? '' : '<div class="card">No goals found</div>';
    list.forEach(g=>{
      const el = document.createElement('div');
      el.className = 'goal-card';
      el.innerHTML = `
        <div>
          <div class="goal-title">${escapeHtml(g.title)} <span class="muted">• ${escapeHtml(g.dept)}</span></div>
          <div class="goal-desc">${escapeHtml(g.desc)}</div>
        </div>
        <div style="display:flex;flex-direction:column;align-items:flex-end">
          <div style="font-weight:700">${g.progress}%</div>
          <input type="range" class="progress" min="0" max="${g.target}" value="${g.progress}" data-id="${g.id}" />
          <div style="display:flex;gap:6px;margin-top:8px">
            <button class="btn" data-edit="${g.id}">Edit</button>
            <button class="btn ghost" data-del="${g.id}">Delete</button>
          </div>
        </div>
      `;
      goalsContainer.appendChild(el);
    });

    // listeners
    goalsContainer.querySelectorAll('.progress').forEach(r => r.addEventListener('input', onProgressChange));
    goalsContainer.querySelectorAll('[data-edit]').forEach(b => b.addEventListener('click', e => openModal(editGoalForm(b.dataset.edit))));
    goalsContainer.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', e => { if(confirm('Delete goal?')) { goals = goals.filter(x=>x.id!==b.dataset.del); save(LS.GOALS, goals); log(`Deleted goal`); renderAll(); } }));
  }

  function renderTracking(){
    trackingBoard.innerHTML = goals.map(g=>`
      <div class="tracking-item">
        <div>
          <div style="font-weight:700">${escapeHtml(g.title)}</div>
          <div class="muted">${escapeHtml(g.dept)} • ${escapeHtml(g.desc)}</div>
        </div>
        <div style="display:flex;flex-direction:column;align-items:flex-end">
          <div><strong>${g.progress}%</strong></div>
          <input type="range" class="track-range" min="0" max="${g.target}" value="${g.progress}" data-id="${g.id}" />
        </div>
      </div>
    `).join('');
    trackingBoard.querySelectorAll('.track-range').forEach(r => r.addEventListener('input', (e)=> {
      const id = e.target.dataset.id, v = +e.target.value;
      goals = goals.map(g => g.id===id ? {...g, progress:v} : g); save(LS.GOALS, goals); log(`Progress ${v}% for ${id}`); renderAllDebounced();
      if(v>=100) awardBadge('Goal Achieved');
    }));
  }

  function renderCharts(){
    drawBarChart(chartBars, goals.slice(0,8));
    drawDeptChart(chartDepts, goals);
  }

  function renderUsers(){
    userList.innerHTML = users.map(u=>`<li class="user-item"><div>${escapeHtml(u.name)} <small class="muted">(${escapeHtml(u.role)} • ${escapeHtml(u.dept)})</small></div><div><button class="btn" data-id="${u.id}" data-act="edit">Edit</button> <button class="btn ghost" data-id="${u.id}" data-act="del">Delete</button></div></li>`).join('') || '<div class="muted">No users</div>';
    userList.querySelectorAll('[data-act]').forEach(b => b.addEventListener('click', e => {
      const id = b.dataset.id, act = b.dataset.act;
      if(act==='del'){ if(confirm('Delete user?')){ users = users.filter(x=>x.id!==id); save(LS.USERS, users); log('Deleted user'); renderUsers(); } }
      else openModal(editUserForm(id));
    }));
  }

  function renderNotifs(){
    notifList.innerHTML = notifs.length ? notifs.slice().reverse().map(n=>`<li>${escapeHtml(n.text)} <small class="muted">• ${new Date(n.ts).toLocaleString()}</small></li>`).join('') : '<li class="muted">No notifications</li>';
  }

  function renderAudit(){
    auditList.innerHTML = audit.slice().reverse().map(a=>`<li>${escapeHtml(a)}</li>`).join('') || '<li class="muted">No logs</li>';
  }

  function renderKpis(){
    kpiList.innerHTML = kpis.length ? kpis.map(k=>`<li>${escapeHtml(k.name)} — target ${k.target}</li>`).join('') : '<li class="muted">No KPIs</li>';
  }

  // ---- Actions ----
  function onProgressChange(e){
    const id = e.target.dataset.id, v = +e.target.value;
    goals = goals.map(g => g.id===id ? {...g, progress:v} : g);
    save(LS.GOALS, goals);
    log(`Progress updated to ${v}%`);
    renderAllDebounced();
    if(v>=100) awardBadge('Goal Achieved');
  }

  function addKpi(){
    const name = kpiName.value.trim(); const target = +kpiTarget.value || 100;
    if(!name) { alert('KPI name required'); return; }
    kpis.push({ id: id(), name, target }); save(LS.KPIS, kpis); kpiName.value=''; kpiTarget.value=100; renderKpis(); log(`KPI ${name} added`);
  }

  function bulkUp(){
    goals = goals.map(g=> ({...g, progress: Math.min(100, g.progress + 10)}));
    save(LS.GOALS, goals); log('Bulk +10%'); renderAll();
  }

  function mockApprove(){ goals = goals.map(g=> ({...g, approved: true})); save(LS.GOALS, goals); toast('Mock approve applied'); log('Mock approve'); renderAll(); }

  function pushNotifFromInput(){ const t = notifText.value.trim(); if(!t) return; pushNotif(t); notifText.value=''; }

  function pushNotif(text){
    notifs.push({ id: id(), text, ts: Date.now(), read: false }); save(LS.NOTIFS, notifs); renderNotifs(); log(`Notif: ${text}`); toast('Notification pushed'); }

  function awardBadge(name){
    badges[name] = badges[name] || []; badges[name].push({ ts: Date.now() }); save(LS.BADGES, badges); renderDashboard(); toast('Badge: '+name); }

  // ---- Modal forms ----
  function newGoalForm(){
    const el = document.createElement('div');
    el.innerHTML = `
      <h3>New Goal</h3>
      <label>Title<input id="m_title" /></label>
      <label>Dept<select id="m_dept"><option>Admin</option><option>IT</option><option>Finance</option><option>HR</option></select></label>
      <label>Description<textarea id="m_desc"></textarea></label>
      <label>Target<input id="m_target" type="number" value="100" /></label>
      <div style="display:flex;gap:8px;margin-top:10px"><button id="m_save" class="btn primary">Save</button><button id="m_cancel" class="btn ghost">Cancel</button></div>
    `;
    el.querySelector('#m_cancel').addEventListener('click', closeModal);
    el.querySelector('#m_save').addEventListener('click', ()=>{
      const g = { id: id(), title: el.querySelector('#m_title').value || 'Untitled', dept: el.querySelector('#m_dept').value, desc: el.querySelector('#m_desc').value || '', progress: 0, target: +el.querySelector('#m_target').value || 100, created: Date.now(), createdBy: (users[0]||{}).name || 'system' };
      goals.unshift(g); save(LS.GOALS, goals); closeModal(); renderAll(); log('Created goal'); toast('Goal created');
    });
    return el;
  }

  function editGoalForm(goalId){
    const g = goals.find(x=>x.id===goalId);
    const el = document.createElement('div');
    el.innerHTML = `
      <h3>Edit Goal</h3>
      <label>Title<input id="m_title" value="${escapeHtml(g.title)}" /></label>
      <label>Dept<select id="m_dept"><option>Admin</option><option>IT</option><option>Finance</option><option>HR</option></select></label>
      <label>Description<textarea id="m_desc">${escapeHtml(g.desc)}</textarea></label>
      <label>Target<input id="m_target" type="number" value="${g.target}" /></label>
      <div style="display:flex;gap:8px;margin-top:10px"><button id="m_save" class="btn primary">Save</button><button id="m_cancel" class="btn ghost">Cancel</button></div>
    `;
    el.querySelector('#m_dept').value = g.dept;
    el.querySelector('#m_cancel').addEventListener('click', closeModal);
    el.querySelector('#m_save').addEventListener('click', ()=>{
      g.title = el.querySelector('#m_title').value || g.title;
      g.dept = el.querySelector('#m_dept').value;
      g.desc = el.querySelector('#m_desc').value;
      g.target = +el.querySelector('#m_target').value || g.target;
      save(LS.GOALS, goals);
      closeModal(); renderAll(); log('Edited goal'); toast('Goal updated');
    });
    return el;
  }

  function newUserForm(){
    const el = document.createElement('div');
    el.innerHTML = `
      <h3>New User</h3>
      <label>Name<input id="u_name" /></label>
      <label>Role<select id="u_role"><option>Admin</option><option>Manager</option><option>Employee</option></select></label>
      <label>Dept<input id="u_dept" /></label>
      <div style="display:flex;gap:8px;margin-top:10px"><button id="u_save" class="btn primary">Create</button><button id="u_cancel" class="btn ghost">Cancel</button></div>
    `;
    el.querySelector('#u_cancel').addEventListener('click', closeModal);
    el.querySelector('#u_save').addEventListener('click', ()=>{
      const u = { id: id(), name: el.querySelector('#u_name').value||'User', role: el.querySelector('#u_role').value, dept: el.querySelector('#u_dept').value||'General' };
      users.push(u); save(LS.USERS, users); closeModal(); renderUsers(); log('User created'); toast('User added');
    });
    return el;
  }

  function editUserForm(userId){
    const u = users.find(x=>x.id===userId);
    const el = document.createElement('div');
    el.innerHTML = `
      <h3>Edit User</h3>
      <label>Name<input id="u_name" value="${escapeHtml(u.name)}" /></label>
      <label>Role<select id="u_role"><option>Admin</option><option>Manager</option><option>Employee</option></select></label>
      <label>Dept<input id="u_dept" value="${escapeHtml(u.dept)}" /></label>
      <div style="display:flex;gap:8px;margin-top:10px"><button id="u_save" class="btn primary">Save</button><button id="u_cancel" class="btn ghost">Cancel</button></div>
    `;
    el.querySelector('#u_role').value = u.role;
    el.querySelector('#u_cancel').addEventListener('click', closeModal);
    el.querySelector('#u_save').addEventListener('click', ()=>{
      u.name = el.querySelector('#u_name').value || u.name;
      u.role = el.querySelector('#u_role').value;
      u.dept = el.querySelector('#u_dept').value || u.dept;
      save(LS.USERS, users); closeModal(); renderUsers(); log('User updated'); toast('User updated');
    });
    return el;
  }

  // ---- Import / Export ----
  function exportJSON(){
    const data = { goals, users, notifs, kpis, badges, audit, settings };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'eoffice_export.json'; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
    toast('Exported JSON');
  }

  function handleImportFile(e){
    const file = e.target.files[0]; if(!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const d = JSON.parse(reader.result);
        if(d.goals) goals = d.goals;
        if(d.users) users = d.users;
        if(d.notifs) notifs = d.notifs;
        if(d.kpis) kpis = d.kpis;
        if(d.badges) badges = d.badges;
        if(d.audit) audit = d.audit;
        if(d.settings) settings = d.settings;
        saveAll(); renderAll(); toast('Import successful'); log('Imported JSON');
      } catch(err) { alert('Invalid JSON'); }
    };
    reader.readAsText(file);
  }

  function toCSV(arr){
    if(!arr.length) return '';
    const keys = Object.keys(arr[0]);
    const lines = [keys.join(',')].concat(arr.map(o => keys.map(k => `"${String(o[k]||'').replace(/"/g,'""')}"`).join(',')));
    return lines.join('\n');
  }
  function downloadCSV(name, text){
    const blob = new Blob([text], { type: 'text/csv' }); const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
    toast('CSV downloaded');
  }

  // ---- Helpers: charts ----
  function drawBarChart(svgEl, data){
    const w = 700, h = 220, pad = 40;
    svgEl.setAttribute('viewBox', `0 0 ${w} ${h}`); svgEl.innerHTML = '';
    if(!data.length){ svgEl.innerHTML = `<text x="${w/2}" y="${h/2}" text-anchor="middle" fill="#9fb3c6">No data</text>`; return; }
    const bw = (w - pad*2) / data.length;
    const defs = document.createElementNS('http://www.w3.org/2000/svg','defs');
    const grad = document.createElementNS('http://www.w3.org/2000/svg','linearGradient'); grad.setAttribute('id','g1'); grad.setAttribute('x1','0'); grad.setAttribute('y1','0'); grad.setAttribute('x2','0'); grad.setAttribute('y2','1');
    const s1 = document.createElementNS('http://www.w3.org/2000/svg','stop'); s1.setAttribute('offset','0%'); s1.setAttribute('stop-color','#45e6b1');
    const s2 = document.createElementNS('http://www.w3.org/2000/svg','stop'); s2.setAttribute('offset','100%'); s2.setAttribute('stop-color','#5fb2ff');
    grad.appendChild(s1); grad.appendChild(s2); defs.appendChild(grad); svgEl.appendChild(defs);
    data.forEach((d,i) => {
      const x = pad + i*bw; const barH = (d.progress/100)*(h-pad-20); const y = h - pad - barH;
      const rect = document.createElementNS('http://www.w3.org/2000/svg','rect'); rect.setAttribute('x', x+8); rect.setAttribute('y', y); rect.setAttribute('width', Math.max(12,bw-18)); rect.setAttribute('height', barH); rect.setAttribute('rx',6); rect.setAttribute('fill','url(#g1)');
      svgEl.appendChild(rect);
      const txt = document.createElementNS('http://www.w3.org/2000/svg','text'); txt.setAttribute('x', x+8 + (Math.max(12,bw-18)/2)); txt.setAttribute('y', h-10); txt.setAttribute('text-anchor','middle'); txt.setAttribute('font-size','11'); txt.setAttribute('fill','#a9cde0'); txt.textContent = d.title.length>12? d.title.slice(0,12)+'…':d.title;
      svgEl.appendChild(txt);
    });
  }

  function drawDeptChart(svgEl, data){
    const agg = {}; data.forEach(g=>{ agg[g.dept] = agg[g.dept] || []; agg[g.dept].push(g.progress); });
    const entries = Object.keys(agg).map(k=>({dept:k, avg: Math.round(agg[k].reduce((s,x)=>s+x,0)/agg[k].length)}));
    const w = 400, h = 200, pad = 20;
    svgEl.setAttribute('viewBox', `0 0 ${w} ${h}`); svgEl.innerHTML = '';
    if(!entries.length){ svgEl.innerHTML = `<text x="${w/2}" y="${h/2}" text-anchor="middle" fill="#9fb3c6">No dept data</text>`; return; }
    const bw = (w - pad*2) / entries.length;
    entries.forEach((e,i)=> {
      const x = pad + i*bw; const barH = (e.avg/100)*(h-pad-20); const y = h - pad - barH;
      const rect = document.createElementNS('http://www.w3.org/2000/svg','rect'); rect.setAttribute('x', x+10); rect.setAttribute('y', y); rect.setAttribute('width', Math.max(8,bw-20)); rect.setAttribute('height', barH); rect.setAttribute('rx',4); rect.setAttribute('fill','#5fb2ff');
      svgEl.appendChild(rect);
      const txt = document.createElementNS('http://www.w3.org/2000/svg','text'); txt.setAttribute('x', x+10 + (Math.max(8,bw-20)/2)); txt.setAttribute('y', h-8); txt.setAttribute('text-anchor','middle'); txt.setAttribute('font-size','10'); txt.setAttribute('fill','#bfe6ef'); txt.textContent = e.dept;
      svgEl.appendChild(txt);
    });
  }

  // ---- Utilities ----
  function openModal(content){
    modalContent.innerHTML = typeof content === 'string' ? content : ''; if(content instanceof HTMLElement) modalContent.appendChild(content);
    modal.classList.remove('hide'); modal.setAttribute('aria-hidden','false');
  }
  function closeModal(){ modal.classList.add('hide'); modal.setAttribute('aria-hidden','true'); modalContent.innerHTML=''; }

  function save(key, val){ localStorage.setItem(key, JSON.stringify(val)); }
  function load(key){ try { return JSON.parse(localStorage.getItem(key)); } catch(e){ return null; } }
  function saveAll(){ save(LS.GOALS, goals); save(LS.USERS, users); save(LS.NOTIFS, notifs); save(LS.KPIS, kpis); save(LS.BADGES, badges); save(LS.AUDIT, audit); save(LS.SETTINGS, settings); }

  function log(message){ audit.push(`${new Date().toLocaleString()} — ${message}`); save(LS.AUDIT, audit); renderAudit(); }
  function toast(msg){ const t = document.createElement('div'); t.textContent = msg; Object.assign(t.style,{position:'fixed',right:16,bottom:16,background:'#023b33',color:'#dffbf0',padding:'8px 12px',borderRadius:8,zIndex:9999}); document.body.appendChild(t); setTimeout(()=>{ t.style.opacity=0; },1600); setTimeout(()=>t.remove(),2200); }

  function id(){ return Date.now().toString(36) + Math.random().toString(36).slice(2,7); }
  function escapeHtml(s){ return String(s||'').replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }

  function renderAllDebounced(){ clearTimeout(renderAllDebounced._t); renderAllDebounced._t = setTimeout(renderAll, 200); }

  function applyTheme(){ document.getElementById('app').dataset.theme = settings.theme || 'dark'; themeSelect.value = settings.theme || 'dark'; }

  function resetDemo(){
    if(!confirm('Reset demo data?')) return;
    goals = seedGoals.slice(); users = seedUsers.slice(); notifs = []; kpis = []; badges = {}; audit = []; settings = { theme: 'dark' };
    saveAll(); renderAll(); toast('Demo reset'); log('Demo reset');
  }

  // ---- Nav ----
  function onNav(e){
    document.querySelectorAll('.nav-item').forEach(n=>n.classList.remove('active'));
    e.currentTarget.classList.add('active');
    const page = e.currentTarget.dataset.page;
    document.querySelectorAll('.page').forEach(p=>p.classList.remove('active'));
    const el = document.getElementById('page-' + page);
    if(el) el.classList.add('active');
  }

  // ---- Edit forms helper references ----
  function editGoalForm(id){
    const g = goals.find(x=>x.id===id);
    const el = document.createElement('div');
    el.innerHTML = `
      <h3>Edit Goal</h3>
      <label>Title<input id="g_title" value="${escapeHtml(g.title)}" /></label>
      <label>Dept<select id="g_dept"><option>Admin</option><option>IT</option><option>Finance</option><option>HR</option></select></label>
      <label>Description<textarea id="g_desc">${escapeHtml(g.desc)}</textarea></label>
      <label>Target<input id="g_target" type="number" value="${g.target}" /></label>
      <div style="display:flex;gap:8px;margin-top:10px"><button id="g_save" class="btn primary">Save</button><button id="g_cancel" class="btn ghost">Cancel</button></div>
    `;
    el.querySelector('#g_dept').value = g.dept;
    el.querySelector('#g_cancel').addEventListener('click', closeModal);
    el.querySelector('#g_save').addEventListener('click', ()=>{
      g.title = el.querySelector('#g_title').value || g.title;
      g.dept = el.querySelector('#g_dept').value;
      g.desc = el.querySelector('#g_desc').value;
      g.target = +el.querySelector('#g_target').value || g.target;
      save(LS.GOALS, goals); closeModal(); renderAll(); log('Goal edited'); toast('Goal updated');
    });
    return el;
  }

  // ---- User edit form ----
  function editUserForm(id){
    const u = users.find(x=>x.id===id);
    const el = document.createElement('div');
    el.innerHTML = `
      <h3>Edit User</h3>
      <label>Name<input id="u_name" value="${escapeHtml(u.name)}" /></label>
      <label>Role<select id="u_role"><option>Admin</option><option>Manager</option><option>Employee</option></select></label>
      <label>Dept<input id="u_dept" value="${escapeHtml(u.dept)}" /></label>
      <div style="display:flex;gap:8px;margin-top:10px"><button id="u_save" class="btn primary">Save</button><button id="u_cancel" class="btn ghost">Cancel</button></div>
    `;
    el.querySelector('#u_role').value = u.role;
    el.querySelector('#u_cancel').addEventListener('click', closeModal);
    el.querySelector('#u_save').addEventListener('click', ()=>{
      u.name = el.querySelector('#u_name').value || u.name;
      u.role = el.querySelector('#u_role').value;
      u.dept = el.querySelector('#u_dept').value || u.dept;
      save(LS.USERS, users); closeModal(); renderUsers(); log('User updated'); toast('User saved');
    });
    return el;
  }

  function newUserForm(){
    const el = document.createElement('div');
    el.innerHTML = `
      <h3>New User</h3>
      <label>Name<input id="u_name" /></label>
      <label>Role<select id="u_role"><option>Admin</option><option>Manager</option><option>Employee</option></select></label>
      <label>Dept<input id="u_dept" /></label>
      <div style="display:flex;gap:8px;margin-top:10px"><button id="u_save" class="btn primary">Create</button><button id="u_cancel" class="btn ghost">Cancel</button></div>
    `;
    el.querySelector('#u_cancel').addEventListener('click', closeModal);
    el.querySelector('#u_save').addEventListener('click', ()=>{
      const u = { id: id(), name: el.querySelector('#u_name').value || 'User', role: el.querySelector('#u_role').value, dept: el.querySelector('#u_dept').value || 'General' };
      users.push(u); save(LS.USERS, users); closeModal(); renderUsers(); log('User created'); toast('User added');
    });
    return el;
  }

  // ---- Simple helpers ----
  function download(data, filename, type='text/plain'){
    const blob = new Blob([data], { type }); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
  }

  // ---- Start helpers ----
  function renderKpis(){ kpiList.innerHTML = kpis.length ? kpis.map(k=>`<li>${escapeHtml(k.name)} — target ${k.target}</li>`).join('') : '<li class="muted">No KPIs</li>'; }
  function renderUsers(){ userList.innerHTML = users.map(u=>`<li class="user-item"><div>${escapeHtml(u.name)} <small class="muted">(${escapeHtml(u.role)} • ${escapeHtml(u.dept)})</small></div><div><button class="btn" data-id="${u.id}" data-act="edit">Edit</button> <button class="btn ghost" data-id="${u.id}" data-act="del">Delete</button></div></li>`).join('') || '<div class="muted">No users</div>'; userList.querySelectorAll('[data-act]').forEach(b=> b.addEventListener('click', e => { const id = b.dataset.id; if(b.dataset.act==='del'){ if(confirm('Delete user?')){ users = users.filter(x=>x.id!==id); save(LS.USERS, users); log('User deleted'); renderUsers(); } } else openModal(editUserForm(id)); })); }
  function renderNotifs(){ notifList.innerHTML = notifs.length ? notifs.slice().reverse().map(n=>`<li>${escapeHtml(n.text)} <small class="muted">• ${new Date(n.ts).toLocaleString()}</small></li>`).join('') : '<li class="muted">No notifications</li>'; }
  function renderAudit(){ auditList.innerHTML = audit.slice().reverse().map(a=>`<li>${escapeHtml(a)}</li>`).join('') || '<li class="muted">No logs</li>'; }

  // ---- Finalize save and initial UI ----
  function saveAll(){ save(LS.GOALS, goals); save(LS.USERS, users); save(LS.NOTIFS, notifs); save(LS.KPIS, kpis); save(LS.BADGES, badges); save(LS.AUDIT, audit); save(LS.SETTINGS, settings); }

  // Initial save
  saveAll();

  // Initial rendering uses cached functions above
  renderAll();

  // ---- End of closure ----
})();

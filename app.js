(function(){
  const ALL = STOCKS_DATA; // from data.js
  const PAGE_SIZE = 40;

  const state = {
    query: '',
    tier: new Set(),
    index: new Set(),
    sort: 'name-asc',
    page: 1,
    peMin: null,
    peMax: null,
    roeMin: null,
    roeMax: null,
    roceMin: null,
    roceMax: null,
    onlyWithData: false
  };

  const WL_KEY = 'ff_nse_screener_watchlist_v1';
  function getWatchlist(){
    try{ return new Set(JSON.parse(localStorage.getItem(WL_KEY) || '[]')); }
    catch(e){ return new Set(); }
  }
  function saveWatchlist(set){
    localStorage.setItem(WL_KEY, JSON.stringify([...set]));
  }
  let watchlist = getWatchlist();

  // ---------- HERO STATS ----------
  function renderHeroStats(){
    const total = ALL.length;
    const large = ALL.filter(s=>s.tier==='Large Cap').length;
    const mid = ALL.filter(s=>s.tier==='Mid Cap').length;
    const idxCount = ALL.filter(s=>s.idxflag===1).length;
    const el = document.getElementById('hero-stats');
    el.innerHTML = `
      <div class="stat-box accent"><span class="num">${total.toLocaleString('en-IN')}</span><span class="lbl">EQUITY SECURITIES</span></div>
      <div class="stat-box"><span class="num">${large}</span><span class="lbl">Large cap names</span></div>
      <div class="stat-box"><span class="num">${mid}</span><span class="lbl">Mid cap names</span></div>
      <div class="stat-box"><span class="num">${idxCount}</span><span class="lbl">Index constituents</span></div>
    `;
  }

  // ---------- FILTER LOGIC ----------
  function matches(s){
    if (state.query){
      const q = state.query.toLowerCase();
      if (!(s.sym.toLowerCase().includes(q) || s.name.toLowerCase().includes(q) || s.isin.toLowerCase().includes(q))) return false;
    }
    if (state.tier.size && !state.tier.has(s.tier)) return false;
    if (state.index.size){
      const hit = s.indices.some(ix => state.index.has(ix));
      if (!hit) return false;
    }
    
    if (state.onlyWithData) {
      if (s.pe === null && s.roe === null && s.roce === null) return false;
    }
    
    if (state.peMin !== null && state.peMin !== '') {
      if (s.pe === null || s.pe < state.peMin) return false;
    }
    if (state.peMax !== null && state.peMax !== '') {
      if (s.pe === null || s.pe > state.peMax) return false;
    }
    
    if (state.roeMin !== null && state.roeMin !== '') {
      if (s.roe === null || s.roe < state.roeMin) return false;
    }
    if (state.roeMax !== null && state.roeMax !== '') {
      if (s.roe === null || s.roe > state.roeMax) return false;
    }
    
    if (state.roceMin !== null && state.roceMin !== '') {
      if (s.roce === null || s.roce < state.roceMin) return false;
    }
    if (state.roceMax !== null && state.roceMax !== '') {
      if (s.roce === null || s.roce > state.roceMax) return false;
    }
    
    return true;
  }

  function sortFn(a,b){
    switch(state.sort){
      case 'name-asc': return a.name.localeCompare(b.name);
      case 'name-desc': return b.name.localeCompare(a.name);
      case 'sym-asc': return a.sym.localeCompare(b.sym);
      case 'listyear-desc': return (b.listyear||0)-(a.listyear||0);
      case 'listyear-asc': return (a.listyear||9999)-(b.listyear||9999);
      case 'pe-asc':
        if (a.pe === null) return 1;
        if (b.pe === null) return -1;
        return a.pe - b.pe;
      case 'pe-desc':
        if (a.pe === null) return 1;
        if (b.pe === null) return -1;
        return b.pe - a.pe;
      case 'roe-desc':
        if (a.roe === null) return 1;
        if (b.roe === null) return -1;
        return b.roe - a.roe;
      case 'roe-asc':
        if (a.roe === null) return 1;
        if (b.roe === null) return -1;
        return a.roe - b.roe;
      case 'roce-desc':
        if (a.roce === null) return 1;
        if (b.roce === null) return -1;
        return b.roce - a.roce;
      case 'roce-asc':
        if (a.roce === null) return 1;
        if (b.roce === null) return -1;
        return a.roce - b.roce;
      default: return 0;
    }
  }

  function getFiltered(){
    return ALL.filter(matches).sort(sortFn);
  }

  // ---------- RENDER TABLE ----------
  function tierClass(tier){
    return 'tier-' + tier.split(' ')[0];
  }

  function rowHtml(s, starred){
    const peVal = s.pe !== null && s.pe !== undefined ? s.pe.toFixed(2).replace(/\.00$/, '') : '<span class="num-na">—</span>';
    const roeVal = s.roe !== null && s.roe !== undefined ? s.roe.toFixed(2).replace(/\.00$/, '') + '%' : '<span class="num-na">—</span>';
    const roceVal = s.roce !== null && s.roce !== undefined ? s.roce.toFixed(2).replace(/\.00$/, '') + '%' : '<span class="num-na">—</span>';
    const screenerUrl = `https://www.screener.in/company/${encodeURIComponent(s.sym)}/`;
    
    return `<tr data-sym="${s.sym}">
      <td><button class="star-btn ${starred?'active':''}" data-star="${s.sym}">${starred?'★':'☆'}</button></td>
      <td class="sym"><a href="${screenerUrl}" target="_blank" rel="noopener noreferrer" class="sym-link" onclick="event.stopPropagation()">${s.sym} ↗</a></td>
      <td class="name">${s.name}</td>
      <td><span class="tier-badge ${tierClass(s.tier)}">${s.tier}</span></td>
      <td class="num">${peVal}</td>
      <td class="num">${roeVal}</td>
      <td class="num">${roceVal}</td>
      <td class="date">${s.listdt || '—'}</td>
    </tr>`;
  }

  function renderTable(){
    const filtered = getFiltered();
    const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    if (state.page > totalPages) state.page = totalPages;
    const start = (state.page-1)*PAGE_SIZE;
    const pageItems = filtered.slice(start, start+PAGE_SIZE);

    document.getElementById('resultCount').textContent = `${filtered.length.toLocaleString('en-IN')} stock${filtered.length===1?'':'s'} matched`;

    const tbody = document.getElementById('tableBody');
    const emptyState = document.getElementById('emptyState');
    if (filtered.length === 0){
      tbody.innerHTML = '';
      emptyState.classList.remove('hidden');
    } else {
      emptyState.classList.add('hidden');
      tbody.innerHTML = pageItems.map(s=>rowHtml(s, watchlist.has(s.sym))).join('');
    }

    renderPager(totalPages);
  }

  function renderPager(totalPages){
    const pager = document.getElementById('pager');
    if (totalPages <= 1){ pager.innerHTML=''; return; }
    let html = '';
    html += `<button class="page-btn" ${state.page===1?'disabled':''} data-page="${state.page-1}">← Prev</button>`;
    const windowSize = 5;
    let startP = Math.max(1, state.page - Math.floor(windowSize/2));
    let endP = Math.min(totalPages, startP + windowSize - 1);
    startP = Math.max(1, endP - windowSize + 1);
    for (let p=startP; p<=endP; p++){
      html += `<button class="page-btn ${p===state.page?'active':''}" data-page="${p}">${p}</button>`;
    }
    html += `<button class="page-btn" ${state.page===totalPages?'disabled':''} data-page="${state.page+1}">Next →</button>`;
    pager.innerHTML = html;
    pager.querySelectorAll('.page-btn').forEach(btn=>{
      btn.addEventListener('click', ()=>{
        state.page = parseInt(btn.dataset.page,10);
        renderTable();
        window.scrollTo({top: document.querySelector('.control-deck').offsetTop - 80, behavior:'smooth'});
      });
    });
  }

  // ---------- WATCHLIST VIEW ----------
  function renderWatchlist(){
    const items = ALL.filter(s=>watchlist.has(s.sym)).sort(sortFn);
    const body = document.getElementById('watchBody');
    const empty = document.getElementById('watchEmpty');
    document.getElementById('wl-count').textContent = watchlist.size;
    if (items.length===0){
      body.innerHTML='';
      empty.style.display='block';
    } else {
      empty.style.display='none';
      body.innerHTML = items.map(s=>rowHtml(s, true)).join('');
    }
  }

  // ---------- MODAL ----------
  function openModal(sym){
    const s = ALL.find(x=>x.sym===sym);
    if (!s) return;
    const idxTags = s.indices.length ? s.indices.map(ix=>`<span class="idx-tag">${ix}</span>`).join('') : '<span class="idx-tag" style="opacity:.4">Not in a tracked index</span>';
    
    const peVal = s.pe !== null && s.pe !== undefined ? s.pe.toFixed(2).replace(/\.00$/, '') : '<span class="num-na">—</span>';
    const roeVal = s.roe !== null && s.roe !== undefined ? s.roe.toFixed(2).replace(/\.00$/, '') + '%' : '<span class="num-na">—</span>';
    const roceVal = s.roce !== null && s.roce !== undefined ? s.roce.toFixed(2).replace(/\.00$/, '') + '%' : '<span class="num-na">—</span>';
    
    document.getElementById('modalBody').innerHTML = `
      <span class="modal-sym">${s.sym}</span>
      <h3>${s.name}</h3>
      <div class="modal-grid">
        <div class="modal-field"><span class="k">ISIN</span><span class="v">${s.isin}</span></div>
        <div class="modal-field"><span class="k">Market cap tier</span><span class="v">${s.tier}</span></div>
        <div class="modal-field"><span class="k">Face value</span><span class="v">₹${s.face}</span></div>
        <div class="modal-field"><span class="k">Market lot</span><span class="v">${s.lot} share${s.lot===1?'':'s'}</span></div>
        <div class="modal-field"><span class="k">Listing date</span><span class="v">${s.listdt || 'Not recorded'}</span></div>
        <div class="modal-field"><span class="k">Corporate actions</span><span class="v">${[s.div?'Dividend':null, s.bonus?'Bonus':null, s.rights?'Rights':null].filter(Boolean).join(', ') || 'None on record'}</span></div>
        <div class="modal-field"><span class="k">Stock P/E</span><span class="v">${peVal}</span></div>
        <div class="modal-field"><span class="k">ROE</span><span class="v">${roeVal}</span></div>
        <div class="modal-field"><span class="k">ROCE</span><span class="v">${roceVal}</span></div>
      </div>
      <div class="filter-group" style="margin-bottom:20px;">
        <span class="fg-label">Index membership</span>
        <div class="idx-tags">${idxTags}</div>
      </div>
      <div class="modal-actions">
        <button class="primary" data-star-modal="${s.sym}">${watchlist.has(s.sym) ? '★ Remove from watchlist' : '☆ Add to watchlist'}</button>
        <a href="https://www.nseindia.com/get-quotes/equity?symbol=${encodeURIComponent(s.sym)}" target="_blank" rel="noopener">View on NSE ↗</a>
        <a href="https://www.screener.in/company/${encodeURIComponent(s.sym)}/" target="_blank" rel="noopener">View on Screener.in ↗</a>
      </div>
    `;
    document.getElementById('modalOverlay').classList.remove('hidden');
    document.querySelector('[data-star-modal]').addEventListener('click', (e)=>{
      toggleStar(sym);
      e.target.textContent = watchlist.has(sym) ? '★ Remove from watchlist' : '☆ Add to watchlist';
      renderTable();
      renderWatchlist();
    });
  }
  function closeModal(){
    document.getElementById('modalOverlay').classList.add('hidden');
  }

  function toggleStar(sym){
    if (watchlist.has(sym)) watchlist.delete(sym); else watchlist.add(sym);
    saveWatchlist(watchlist);
  }

  // ---------- EVENT WIRING ----------
  document.getElementById('searchInput').addEventListener('input', (e)=>{
    state.query = e.target.value.trim();
    state.page = 1;
    renderTable();
  });
  document.getElementById('sortSelect').addEventListener('change', (e)=>{
    state.sort = e.target.value;
    renderTable();
  });

  const indexWarningEl = document.getElementById('indexWarning');
  let indexWarningTimer = null;
  function showIndexWarning(){
    if (!indexWarningEl) return;
    indexWarningEl.classList.remove('hidden');
    // restart the shake animation on repeat triggers
    indexWarningEl.style.animation = 'none';
    void indexWarningEl.offsetWidth;
    indexWarningEl.style.animation = '';
    clearTimeout(indexWarningTimer);
    indexWarningTimer = setTimeout(()=>{
      indexWarningEl.classList.add('hidden');
    }, 3500);
  }
  function hideIndexWarning(){
    if (!indexWarningEl) return;
    clearTimeout(indexWarningTimer);
    indexWarningEl.classList.add('hidden');
  }

  document.querySelectorAll('.chip-row').forEach(row=>{
    const filterName = row.dataset.filter;
    row.querySelectorAll('.chip').forEach(chip=>{
      chip.addEventListener('click', ()=>{
        const val = chip.dataset.value;
        const set = state[filterName];

        if (filterName === 'index' && !set.has(val)) {
          const isSensex = val === 'SENSEX30';
          const hasSensex = set.has('SENSEX30');
          const hasOtherIndex = [...set].some(v => v !== 'SENSEX30');

          if (isSensex && hasOtherIndex) {
            showIndexWarning();
            return;
          }
          if (!isSensex && hasSensex) {
            showIndexWarning();
            return;
          }
        }

        if (set.has(val)) { set.delete(val); chip.classList.remove('active'); }
        else { set.add(val); chip.classList.add('active'); }

        if (filterName === 'index') hideIndexWarning();

        state.page = 1;
        renderTable();
      });
    });
  });

  function clearAllFilters(){
    state.query=''; state.tier.clear(); state.index.clear();
    state.peMin = null; state.peMax = null;
    state.roeMin = null; state.roeMax = null;
    state.roceMin = null; state.roceMax = null;
    state.onlyWithData = false;
    state.page = 1;
    document.getElementById('searchInput').value='';
    document.getElementById('peMin').value='';
    document.getElementById('peMax').value='';
    document.getElementById('roeMin').value='';
    document.getElementById('roeMax').value='';
    document.getElementById('roceMin').value='';
    document.getElementById('roceMax').value='';
    document.getElementById('onlyWithDataCheckbox').checked = false;
    document.querySelectorAll('.chip.active').forEach(c=>c.classList.remove('active'));
    hideIndexWarning();
    renderTable();
  }
  document.getElementById('clearFilters').addEventListener('click', clearAllFilters);
  document.getElementById('emptyClear').addEventListener('click', clearAllFilters);

  const peMinEl = document.getElementById('peMin');
  const peMaxEl = document.getElementById('peMax');
  const roeMinEl = document.getElementById('roeMin');
  const roeMaxEl = document.getElementById('roeMax');
  const roceMinEl = document.getElementById('roceMin');
  const roceMaxEl = document.getElementById('roceMax');
  const onlyWithDataEl = document.getElementById('onlyWithDataCheckbox');

  function handleRangeInput() {
    state.peMin = peMinEl.value !== '' ? parseFloat(peMinEl.value) : null;
    state.peMax = peMaxEl.value !== '' ? parseFloat(peMaxEl.value) : null;
    state.roeMin = roeMinEl.value !== '' ? parseFloat(roeMinEl.value) : null;
    state.roeMax = roeMaxEl.value !== '' ? parseFloat(roeMaxEl.value) : null;
    state.roceMin = roceMinEl.value !== '' ? parseFloat(roceMinEl.value) : null;
    state.roceMax = roceMaxEl.value !== '' ? parseFloat(roceMaxEl.value) : null;
    state.page = 1;
    renderTable();
  }

  peMinEl.addEventListener('input', handleRangeInput);
  peMaxEl.addEventListener('input', handleRangeInput);
  roeMinEl.addEventListener('input', handleRangeInput);
  roeMaxEl.addEventListener('input', handleRangeInput);
  roceMinEl.addEventListener('input', handleRangeInput);
  roceMaxEl.addEventListener('input', handleRangeInput);

  onlyWithDataEl.addEventListener('change', (e) => {
    state.onlyWithData = e.target.checked;
    state.page = 1;
    renderTable();
  });

  document.getElementById('tableBody').addEventListener('click', (e)=>{
    const starBtn = e.target.closest('[data-star]');
    if (starBtn){
      e.stopPropagation();
      toggleStar(starBtn.dataset.star);
      renderTable();
      renderWatchlist();
      return;
    }
    const row = e.target.closest('tr[data-sym]');
    if (row) openModal(row.dataset.sym);
  });

  document.getElementById('watchBody').addEventListener('click', (e)=>{
    const starBtn = e.target.closest('[data-star]');
    if (starBtn){
      e.stopPropagation();
      toggleStar(starBtn.dataset.star);
      renderTable();
      renderWatchlist();
      return;
    }
    const row = e.target.closest('tr[data-sym]');
    if (row) openModal(row.dataset.sym);
  });

  document.getElementById('modalClose').addEventListener('click', closeModal);
  document.getElementById('modalOverlay').addEventListener('click', (e)=>{
    if (e.target.id==='modalOverlay') closeModal();
  });
  document.addEventListener('keydown', (e)=>{
    if (e.key==='Escape') closeModal();
  });

  // ---------- NAV ----------
  document.querySelectorAll('.nav-btn').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      document.querySelectorAll('.nav-btn').forEach(b=>b.classList.remove('active'));
      btn.classList.add('active');
      document.querySelectorAll('.view').forEach(v=>v.classList.remove('active'));
      document.getElementById('view-'+btn.dataset.view).classList.add('active');
      if (btn.dataset.view === 'watchlist') renderWatchlist();
    });
  });

  // ---------- INIT ----------
  function updateLastUpdatedBadge(){
    const badge = document.getElementById('lastUpdatedBadge');
    if (badge && typeof LAST_UPDATED !== 'undefined'){
      badge.textContent = `⚡ Ratios Refreshed: ${LAST_UPDATED}`;
    }
  }

  renderHeroStats();
  updateLastUpdatedBadge();
  renderTable();
  renderWatchlist();
})();

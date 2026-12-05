/* Contratação Pública AO — consulta offline dos diplomas da contratação pública angolana */
(function () {
  'use strict';
  const P = window.LegalParser;
  const $ = (s, e) => (e || document).querySelector(s);
  const $$ = (s, e) => Array.from((e || document).querySelectorAll(s));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const ICON = {
    back: '<path d="M15 18l-6-6 6-6"/>', search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>', book: '<path d="M4 4h11a3 3 0 0 1 3 3v13H7a3 3 0 0 1-3-3z"/><path d="M4 17a3 3 0 0 1 3-3h11"/>',
    star: '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z"/>', note: '<path d="M5 4h10l4 4v12H5z"/><path d="M15 4v4h4M8 13h8M8 17h5"/>', cog: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>',
    home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>', up: '<path d="M12 19V5M5 12l7-7 7 7"/>', chev: '<path d="M9 18l6-6-6-6"/>', prev: '<path d="M15 18l-6-6 6-6"/>', next: '<path d="M9 18l6-6-6-6"/>',
    upload: '<path d="M12 16V4M7 9l5-5 5 5M5 20h14"/>', share: '<circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="m8.2 10.8 7.6-3.6M8.2 13.2l7.6 3.6"/>', link: '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>', edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>', copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>'
  };
  const icon = n => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' + ICON[n] + '</svg>';

  // Diplomas previstos (os textos são carregados a partir dos ficheiros oficiais)
  const PREVISTOS = [
    { slot: 'lcp', sigla: 'LCP', titulo: 'Lei n.º 41/20, de 23 de Dezembro', nome: 'Lei dos Contratos Públicos', key: 'lei 41/20' },
    { slot: 'rucp', sigla: 'UCP', titulo: 'Decreto Presidencial n.º 88/18', nome: 'Regulamento das Unidades de Contratação Pública', key: 'dp 88/18' },
    { slot: 'oge', sigla: 'REOGE', titulo: 'Regras de Execução do Orçamento Geral do Estado', nome: 'Regras de Execução do OGE (substituir todos os anos)', key: null, anual: true },
    { slot: 'cpa', sigla: 'CPA', titulo: 'Lei n.º 31/22, de 30 de Agosto', nome: 'Código do Procedimento Administrativo', key: 'lei 31/22' },
    { slot: 'cpca', sigla: 'CPCA', titulo: 'Lei n.º 33/22, de 1 de Setembro', nome: 'Código de Processo do Contencioso Administrativo', key: 'lei 33/22' }
  ];

  // ---------- armazenamento (IndexedDB) ----------
  const DB = {
    db: null,
    async open() { if (this.db) return this.db; this.db = await new Promise((res, rej) => { const r = indexedDB.open('contratacao-ao', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); return this.db; },
    async get(k, d) { const db = await this.open(); return new Promise((res, rej) => { const r = db.transaction('kv').objectStore('kv').get(k); r.onsuccess = () => res(r.result === undefined ? d : r.result); r.onerror = () => rej(r.error); }); },
    async set(k, v) { const db = await this.open(); return new Promise((res, rej) => { const tx = db.transaction('kv', 'readwrite'); tx.objectStore('kv').put(v, k); tx.oncomplete = () => res(v); tx.onerror = () => rej(tx.error); }); },
    async del(k) { const db = await this.open(); return new Promise((res, rej) => { const tx = db.transaction('kv', 'readwrite'); tx.objectStore('kv').delete(k); tx.oncomplete = res; tx.onerror = () => rej(tx.error); }); }
  };
  let META = { order: [], favs: [], notes: {}, recent: [], corr: {}, settings: { fs: 1, theme: 'light' } };   // order: ids dos diplomas
  const CACHE = {};   // id -> diploma completo
  const INDEX = [];   // resumo de cada diploma {id, sigla, titulo, nome, slot, key, artigos, importedAt}
  async function saveMeta() { await DB.set('meta', META); }
  async function loadAll() {
    META = Object.assign(META, await DB.get('meta', {}));
    INDEX.length = 0;
    for (const id of META.order) { const d = await DB.get('dip:' + id); if (d) { CACHE[id] = d; INDEX.push(summary(d)); } }
    // diplomas incluídos na própria app (se existirem)
    if (window.DIPLOMAS_INCLUIDOS) for (const inc of window.DIPLOMAS_INCLUIDOS) {
      if (META.removidos && META.removidos.includes(inc.id)) continue;
      if (CACHE[inc.id] && (CACHE[inc.id].versao || 0) >= (inc.versao || 0)) continue;
      CACHE[inc.id] = inc; await DB.set('dip:' + inc.id, inc);
      if (!META.order.includes(inc.id)) META.order.push(inc.id);
      const i = INDEX.findIndex(x => x.id === inc.id); if (i >= 0) INDEX[i] = summary(inc); else INDEX.push(summary(inc));
      await saveMeta();
    }
  }
  function summary(d) { return { id: d.id, sigla: d.sigla, titulo: d.titulo, nome: d.nome, slot: d.slot, key: d.key || P.ownKey(d.titulo), artigos: d.doc.stats.artigos, importedAt: d.importedAt, fonte: d.fonte }; }
  const dip = id => CACHE[id];
  function findArt(d, artId) { for (const s of d.doc.segments) { const a = s.artigos.find(x => x.id === artId); if (a) return { a, s }; } return null; }

  // ---------- interface base ----------
  function toast(m) { $$('.toast').forEach(t => t.remove()); const t = document.createElement('div'); t.className = 'toast'; t.textContent = m; document.body.appendChild(t); setTimeout(() => t.remove(), 3200); }
  const sheets = [];
  function sheet(html, mount) {
    const ov = document.createElement('div'); ov.className = 'ov';
    ov.innerHTML = '<div class="sheet" role="dialog"><div class="grab"></div>' + html + '</div>';
    const close = () => { ov.remove(); const i = sheets.indexOf(close); if (i >= 0) sheets.splice(i, 1); };
    ov.onclick = e => { if (e.target === ov) close(); };
    document.body.appendChild(ov); sheets.push(close);
    $$('[data-close]', ov).forEach(b => b.onclick = close);
    if (mount) mount($('.sheet', ov), close);
    return close;
  }
  function confirmBox(title, text, ok) {
    return new Promise(res => sheet('<h3>' + esc(title) + '</h3><p class="muted">' + esc(text) + '</p><div class="row mt"><button class="btn ghost" data-n>Cancelar</button><button class="btn danger" data-y>' + esc(ok) + '</button></div>', (el, c) => {
      $('[data-n]', el).onclick = () => { c(); res(false); }; $('[data-y]', el).onclick = () => { c(); res(true); };
    }));
  }
  function busy(msg) { const o = document.createElement('div'); o.className = 'ov center-ov'; o.innerHTML = '<div class="card busy"><div class="spin"></div><b data-m>' + esc(msg) + '</b><div class="bar mt"><i data-b></i></div></div>'; document.body.appendChild(o); return { set(m, f) { $('[data-m]', o).textContent = m; if (f != null) $('[data-b]', o).style.width = Math.round(f * 100) + '%'; }, close() { o.remove(); } }; }
  function top(title, sub, back, right) { return '<div class="top">' + (back ? '<button class="ib" data-go="' + back + '" aria-label="Voltar">' + icon('back') + '</button>' : '') + '<div class="t"><h2>' + esc(title) + '</h2>' + (sub ? '<div class="sub">' + esc(sub) + '</div>' : '') + '</div>' + (right || '') + '</div>'; }
  function bind(v) { $$('[data-go]', v).forEach(b => b.onclick = e => { e.preventDefault(); location.hash = b.dataset.go; }); }
  function nav(tab) {
    $('#nav').innerHTML = '<div class="in">' + [['', 'home', 'Diplomas'], ['pesquisa', 'search', 'Pesquisar'], ['favoritos', 'star', 'Guardados'], ['definicoes', 'cog', 'Definições']].map(([h, i, l]) => '<button class="' + (tab === h ? 'on' : '') + '" data-go="#/' + h + '">' + icon(i) + l + '</button>').join('') + '</div>';
    bind($('#nav'));
  }
  window.voltar = function () {
    if (sheets.length) { sheets[sheets.length - 1](); return 'x'; }
    if (location.hash && location.hash !== '#/' && location.hash !== '#') { history.length > 1 ? history.back() : (location.hash = '#/'); return 'x'; }
    return '';
  };
  function applySettings() {
    document.documentElement.dataset.theme = META.settings.theme === 'dark' ? 'dark' : 'light';
    document.documentElement.style.setProperty('--fs', META.settings.fs || 1);
  }

  // ---------- rotas ----------
  async function route() {
    applySettings();
    const raw = location.hash.replace(/^#\/?/, '');
    const [path, query] = raw.split('?');
    const p = path.split('/').map(decodeURIComponent);
    const v = $('#view');
    window.scrollTo(0, 0);
    if (p[0] === 'd' && dip(p[1])) { nav(''); return diplomaView(v, dip(p[1]), p[2]); }
    if (p[0] === 'a' && dip(p[1])) { nav(''); return articleView(v, dip(p[1]), p[2]); }
    if (p[0] === 'preambulo' && dip(p[1])) { nav(''); return preambleView(v, dip(p[1])); }
    if (p[0] === 'anexo' && dip(p[1])) { nav(''); return anexoView(v, dip(p[1]), +p[2] || 0); }
    if (p[0] === 'pesquisa') { nav('pesquisa'); return searchView(v, new URLSearchParams(query || '').get('q') || ''); }
    if (p[0] === 'favoritos') { nav('favoritos'); return savedView(v); }
    if (p[0] === 'notas') { nav(''); return notasView(v, new URLSearchParams(query || '').get('q') || ''); }
    if (p[0] === 'definicoes') { nav('definicoes'); return settingsView(v); }
    nav(''); home(v);
  }

  // ---------- início ----------
  function home(v) {
    const loadedSlots = new Set(INDEX.map(x => x.slot).filter(Boolean));
    const missing = PREVISTOS.filter(x => !loadedSlots.has(x.slot));
    const rec = (META.recent || []).map(r => ({ r, d: dip(r.d) })).filter(x => x.d && findArt(x.d, x.r.a)).slice(0, 5);
    v.innerHTML = '<div class="screen"><div class="row"><div class="logo">' + LOGO + '</div><div class="grow"><div class="brand">Contratação Pública AO</div><div class="small muted">Legislação angolana da contratação pública</div></div></div>' +
      '<form class="search mt" id="qf">' + icon('search') + '<input class="in" id="q" placeholder="Pesquisar: palavra, «art 23 LCP»…" autocomplete="off"></form>' +
      (INDEX.length ? '<div class="sec"><h3>Diplomas</h3></div><div class="list">' + INDEX.map(d => '<button class="li" data-go="#/d/' + d.id + '"><span class="sig">' + esc(d.sigla) + '</span><span class="grow"><b class="ell">' + esc(d.nome || d.titulo) + '</b><span class="tiny muted ell">' + esc(d.titulo) + ' · ' + d.artigos + ' artigos</span></span>' + icon('chev') + '</button>').join('') + '</div>' : '') +
      (missing.length ? '<div class="sec"><h3>' + (INDEX.length ? 'Por carregar' : 'Carregue os diplomas') + '</h3></div><div class="list">' + missing.map(m => '<button class="li" data-slot="' + m.slot + '"><span class="sig off">' + esc(m.sigla) + '</span><span class="grow"><b class="ell small">' + esc(m.nome) + '</b><span class="tiny muted ell">' + esc(m.titulo) + '</span></span><span class="chip">' + icon('upload') + ' Carregar</span></button>').join('') + '</div>' +
        '<p class="tiny muted mt">Toque num diploma para carregar o ficheiro oficial (PDF do Diário da República, Word ou texto). A app organiza-o por capítulos e artigos, sem alterar o texto.</p>' : '') +
      (COM.comentarios.length && INDEX.length ? '<button class="li card mt" data-go="#/notas">' + icon('note') + '<span class="grow small"><b>Notas das formações</b><span class="tiny muted" style="display:block">' + COM.comentarios.length + ' comentários de doutrina e prática associados aos artigos</span></span>' + icon('chev') + '</button>' : '') +
      (rec.length ? '<div class="sec"><h3>Consultados recentemente</h3></div><div class="list">' + rec.map(x => { const f = findArt(x.d, x.r.a); return '<button class="li" data-go="#/a/' + x.d.id + '/' + f.a.id + '"><span class="sig sm">' + esc(x.d.sigla) + '</span><span class="grow small"><b>Artigo ' + esc(f.a.num) + '</b> ' + esc(f.a.epigrafe) + '</span></button>'; }).join('') + '</div>' : '') +
      '<div class="sec"><h3>Adicionar outro diploma</h3></div><button class="btn ghost block" id="imp">' + icon('upload') + 'Importar diploma (PDF, Word, texto)</button></div>';
    bind(v);
    $('#qf').onsubmit = e => { e.preventDefault(); location.hash = '#/pesquisa?q=' + encodeURIComponent($('#q').value); };
    $$('[data-slot]', v).forEach(b => b.onclick = () => importFlow(PREVISTOS.find(x => x.slot === b.dataset.slot)));
    $('#imp').onclick = () => importFlow(null);
  }

  // ---------- diploma: índice ----------
  function diplomaView(v, d, segId) {
    const segs = d.doc.segments;
    const seg = segs.find(s => s.id === segId) || segs[segs.length > 1 && segs[0].artigos.length <= 5 ? segs.length - 1 : 0];
    const art = id => seg.artigos.find(a => a.id === id);
    const renderTree = (nodes, depth) => nodes.map(n => {
      if (n.kind === 'ARTIGO') { const a = art(n.ref); return a ? '<button class="art" data-go="#/a/' + d.id + '/' + a.id + '"><b>Art. ' + esc(a.num) + '</b> ' + esc(a.epigrafe || '') + (META.notes[d.id + '|' + a.id] ? ' <span class="dot" title="Tem nota"></span>' : '') + (META.settings.coments !== false && comCount(d, a.id) ? ' <span class="cmk" title="Tem notas das formações">F</span>' : '') + '</button>' : ''; }
      const nArts = countArts(n);
      return '<details class="node l' + depth + '"' + (depth === 0 && nodes.length <= 3 ? ' open' : '') + '><summary><span class="lbl">' + esc(n.label) + '</span><span class="epi">' + esc(n.epigrafe || '') + '</span><span class="cnt">' + nArts + '</span></summary><div class="kids">' + renderTree(n.children, depth + 1) + '</div></details>';
    }).join('');
    v.innerHTML = top(d.sigla + ' · ' + (d.nome || ''), d.titulo, '#/', '<button class="ib" id="dq" aria-label="Pesquisar neste diploma">' + icon('search') + '</button>') + '<div class="screen" style="padding-top:4px">' +
      (segs.length > 1 ? '<div class="seg">' + segs.map(s => '<button data-go="#/d/' + d.id + '/' + s.id + '" class="' + (s === seg ? 'on' : '') + '">' + esc(shortSeg(s.title)) + ' <span class="tiny">(' + s.artigos.length + ')</span></button>').join('') + '</div>' : '') +
      '<form class="row mt" id="jf"><input class="in" id="jn" type="number" inputmode="numeric" min="1" placeholder="Ir para o artigo n.º"><button class="btn" style="flex:none">Ir</button></form>' +
      (d.doc.preambulo && d.doc.preambulo.length && seg === segs[0] ? '<button class="li card mt" data-go="#/preambulo/' + d.id + '"><span class="grow small"><b>Preâmbulo</b></span>' + icon('chev') + '</button>' : '') +
      '<div class="tree mt">' + (seg.tree.length ? renderTree(seg.tree, 0) : seg.artigos.map(a => '<button class="art" data-go="#/a/' + d.id + '/' + a.id + '"><b>Art. ' + esc(a.num) + '</b> ' + esc(a.epigrafe || '') + '</button>').join('')) + '</div>' +
      (d.incluido ? '<p class="tiny muted mt">Fonte: ' + esc(d.fonte || '') + '. Texto obtido por reconhecimento óptico (OCR) da digitalização publicada no lex.ao. Pode conter pequenos erros de leitura: confirme com a publicação oficial e use «Corrigir» no artigo quando encontrar um.</p>' : '<p class="tiny muted mt">' + esc(d.fonte ? 'Fonte: ' + d.fonte + '. ' : '') + 'Carregado em ' + new Date(d.importedAt).toLocaleDateString('pt-PT') + '.</p>') +
      ((d.doc.anexos || []).length && seg === segs[segs.length - 1] ? '<div class="sec"><h3>Anexos</h3></div><div class="list">' + d.doc.anexos.map((x, i) => '<button class="li" data-go="#/anexo/' + d.id + '/' + i + '"><span class="grow small"><b>' + esc(x.titulo) + '</b><span class="tiny muted" style="display:block">' + esc(x.descricao || '') + '</span></span>' + icon('chev') + '</button>').join('') + '</div>' : '') + '</div>';
    bind(v);
    $('#jf').onsubmit = e => { e.preventDefault(); const n = +$('#jn').value; const a = seg.artigos.find(x => x.n === n && !x.suf); if (a) location.hash = '#/a/' + d.id + '/' + a.id; else toast('O artigo ' + n + '.º não existe nesta parte do diploma.'); };
    $('#dq').onclick = () => { location.hash = '#/pesquisa?q=' + encodeURIComponent(d.sigla + ' '); };
  }
  function countArts(n) { return n.kind === 'ARTIGO' ? 1 : n.children.reduce((a, c) => a + countArts(c), 0); }
  function shortSeg(t) { t = t || ''; return t.length > 34 ? t.slice(0, 32) + '…' : t; }

  function anexoView(v, d, i) {
    const x = (d.doc.anexos || [])[i];
    if (!x) { location.hash = '#/d/' + d.id; return; }
    const seg = d.doc.segments[d.doc.segments.length - 1];
    const body = (x.texto || []).map(l => '<p>' + linkify(d, seg, l) + '</p>').join('') + (x.nota ? '<p class="small muted"><i>' + esc(x.nota) + '</i></p>' : '');
    v.innerHTML = top(x.titulo, d.titulo, '#/d/' + d.id + '/' + seg.id) + '<div class="screen"><div class="card"><div class="small muted">' + esc(x.descricao || '') + '</div><div class="prose legal mt">' + body + '</div></div>' +
      '<div class="row mt">' + (i > 0 ? '<button class="btn ghost" data-go="#/anexo/' + d.id + '/' + (i - 1) + '">‹ ' + esc(d.doc.anexos[i - 1].titulo) + '</button>' : '<span class="grow"></span>') + (i < d.doc.anexos.length - 1 ? '<button class="btn ghost" data-go="#/anexo/' + d.id + '/' + (i + 1) + '">' + esc(d.doc.anexos[i + 1].titulo) + ' ›</button>' : '') + '</div></div>';
    bind(v);
  }

  function notasView(v, q) {
    const items = COM.comentarios.map(c => { const d = INDEX.map(x => dip(x.id)).find(x => x && (x.id === c.dip || 'inc-' + x.slot === c.dip)); const f = d && findArt(d, c.art); return f ? { c, d, a: f.a, s: f.s } : null; }).filter(Boolean);
    const nq = P.strip(q || '');
    const shown = nq ? items.filter(x => (P.strip(x.c.texto.join(' ') + ' ' + x.a.epigrafe + ' ' + (COM.fontes[x.c.fonte] || ''))).includes(nq)) : items;
    const byF = {}; Object.keys(COM.fontes).forEach(k => byF[k] = items.filter(x => x.c.fonte === k).length);
    v.innerHTML = top('Notas das formações', shown.length + ' notas em ' + new Set(shown.map(x => x.d.id + x.a.id)).size + ' artigos', '#/') + '<div class="screen" style="padding-top:4px">' +
      '<form class="search" id="nf">' + icon('search') + '<input class="in" id="nq" value="' + esc(q || '') + '" placeholder="Filtrar: reequilíbrio, fiscal, gestor…" autocomplete="off"></form>' +
      '<p class="tiny muted mt">Comentários feitos a partir dos slides das formações: ' + Object.keys(COM.fontes).map(k => esc(COM.fontes[k]) + ' (' + byF[k] + ')').join('; ') + '. Não substituem o texto da lei.</p>' +
      '<div class="list mt">' + shown.map(x => '<button class="li" data-go="#/a/' + x.d.id + '/' + x.a.id + '"><span class="sig sm">' + esc(x.d.sigla) + '</span><span class="grow small"><b>Art. ' + esc(x.a.num) + '</b> ' + esc(x.a.epigrafe || '') + '<span class="tiny muted" style="display:block">' + esc(x.c.texto[0].slice(0, 120)) + (x.c.texto[0].length > 120 ? '…' : '') + '</span></span>' + icon('chev') + '</button>').join('') + '</div></div>';
    bind(v);
    $('#nf').onsubmit = e => { e.preventDefault(); location.hash = '#/notas?q=' + encodeURIComponent($('#nq').value); };
  }

  function preambleView(v, d) {
    v.innerHTML = top('Preâmbulo', d.titulo, '#/d/' + d.id) + '<div class="screen"><div class="card prose">' + d.doc.preambulo.map(l => '<p>' + esc(l) + '</p>').join('') + '</div></div>';
    bind(v);
  }

  // ---------- artigo ----------
  function resolveRef(d, seg, r, n) {
    let target = null;
    if (r.dip && r.dip !== '?') {
      const own = INDEX.find(x => x.id === d.id);
      if (own && own.key === r.dip) target = d;
      else { const s = INDEX.find(x => x.key === r.dip); target = s ? dip(s.id) : null; if (!target) return { missing: r.dip }; }
    } else if (r.dip === '?') return null;
    else target = d;
    if (r.kind === 'dip') return { d: target };
    let s = target === d && !r.dip ? seg : null;
    let a = s ? s.artigos.find(x => x.n === n && !x.suf) : null;
    if (!a) { const segs = target.doc.segments.slice().reverse(); for (const sg of segs) { a = sg.artigos.find(x => x.n === n && !x.suf); if (a) break; } }
    return a ? { d: target, a } : null;
  }
  function linkify0(d, seg, text) {
    const refs = P.findRefs(text);
    let out = '', pos = 0;
    refs.forEach(r => {
      out += esc(text.slice(pos, r.start));
      const frag = text.slice(r.start, r.end);
      if (r.kind === 'art') {
        const first = resolveRef(d, seg, r, r.arts[0]);
        if (first && first.a) {
          // cada número de artigo na remissão fica clicável
          const html = esc(frag).replace(/(\d+)(\.?\s*[ºo°])/g, (m, num, rest) => { const t = resolveRef(d, seg, r, +num); return t && t.a ? '<a class="ref" href="#/a/' + t.d.id + '/' + t.a.id + '">' + num + rest + '</a>' : m; });
          out += html;
        } else if (first && first.missing) out += '<a class="ref off" data-miss="' + esc(first.missing) + '">' + esc(frag) + '</a>';
        else out += esc(frag);
      } else {
        const t = resolveRef(d, seg, r);
        out += t && t.d ? '<a class="ref dip" href="#/d/' + t.d.id + '">' + esc(frag) + '</a>' : t && t.missing ? '<a class="ref off" data-miss="' + esc(t.missing) + '">' + esc(frag) + '</a>' : esc(frag);
      }
      pos = r.end;
    });
    return out + esc(text.slice(pos));
  }
  function linkify(d, seg, text) {
    const html = linkify0(d, seg, text), ax = (d.doc && d.doc.anexos) || [];
    if (!ax.length) return html;
    return html.replace(/\b(Anexo|ANEXO)\s+([IVXL]+)\b(?![^<]*<\/(?:a|button)>)/g, (m, k, r) => { const i = ax.findIndex(x => x.titulo === 'Anexo ' + r || x.titulo.startsWith('Anexo ' + r + ' ') || (/^Anexos I a/.test(x.titulo))); return i < 0 ? m : '<a class="ref" href="#/anexo/' + d.id + '/' + i + '">' + m + '</a>'; });
  }
  function backlinks(d, a) {
    const own = INDEX.find(x => x.id === d.id);
    const res = [];
    INDEX.forEach(si => {
      const dd = dip(si.id);
      dd.doc.segments.forEach(sg => sg.artigos.forEach(x => {
        if (dd === d && x === a) return;
        const txt = x.texto.join(' ');
        if (!/\d/.test(txt)) return;
        const refs = P.findRefs(txt);
        const hit = refs.some(r => r.kind === 'art' && r.arts.includes(a.n) && (() => { const t = resolveRef(dd, sg, r, a.n); return t && t.a === a; })());
        if (hit) res.push({ d: dd, a: x });
      }));
    });
    void own;
    return res.slice(0, 40);
  }
  const COM = window.COMENTARIOS || { fontes: {}, comentarios: [] };
  const comFor = (d, artId) => (META.settings.coments === false) ? [] : COM.comentarios.filter(c => (c.dip === d.id || c.dip === 'inc-' + d.slot) && c.art === artId);
  const comCount = (d, artId) => COM.comentarios.filter(c => (c.dip === d.id || c.dip === 'inc-' + d.slot) && c.art === artId).length;
  function comCard(d, s, list, open) {
    if (!list.length) return '';
    return '<details class="card com mt"' + (open ? ' open' : '') + '><summary><span class="com-h">' + icon('note') + ' Notas das formações</span><span class="chip gold">' + list.length + '</span></summary>' +
      list.map(c => '<div class="com-i">' + c.texto.map(t => '<p>' + linkify(d, s, t) + '</p>').join('') + '<div class="tiny muted">' + esc(COM.fontes[c.fonte] || c.fonte) + '</div></div>').join('') + '</details>';
  }

  function articleView(v, d, artId) {
    const f = findArt(d, artId);
    if (!f) { location.hash = '#/d/' + d.id; return; }
    const s = f.s;
    const corr = (META.corr || {})[d.id + '|' + f.a.id];
    const a = corr ? Object.assign({}, f.a, { epigrafe: corr.epigrafe, texto: corr.texto }) : f.a;
    const idx = s.artigos.indexOf(a);
    const prev = s.artigos[idx - 1], next = s.artigos[idx + 1];
    const key = d.id + '|' + a.id;
    const fav = META.favs.includes(key);
    const note = META.notes[key];
    META.recent = [{ d: d.id, a: a.id }].concat((META.recent || []).filter(r => !(r.d === d.id && r.a === a.id))).slice(0, 20); saveMeta();
    v.innerHTML = top('Artigo ' + a.num, d.sigla + (d.doc.segments.length > 1 ? ' · ' + shortSeg(s.title) : ''), '#/d/' + d.id + '/' + s.id,
      '<button class="ib ' + (fav ? 'on' : '') + '" id="fv" aria-label="Guardar">' + icon('star') + '</button>') + '<div class="screen" style="padding-top:4px">' +
      (a.path.length ? '<div class="crumbs">' + a.path.map(p => '<span>' + esc(p) + '</span>').join('') + '</div>' : '') +
      '<div class="card art-card"><div class="art-num">Artigo ' + esc(a.num) + '</div>' + (a.epigrafe ? '<h2 class="art-epi">' + esc(a.epigrafe) + '</h2>' : '') +
      (corr ? '<div class="chip gold" style="margin-bottom:6px">Texto corrigido por si</div>' : '') + '<div class="prose legal">' + a.texto.map(t => '<p class="' + (/^[a-z]{1,2}\)\s|^[ivx]{1,5}\)\s/.test(t) ? 'al' : /^\d{1,3}\s*[.\-–]/.test(t) ? 'nr' : '') + '">' + linkify(d, s, t) + '</p>').join('') + '</div></div>' +
      comCard(d, s, comFor(d, a.id), true) +
      (note ? '<div class="card note mt"><div class="tiny muted">A minha nota</div><p class="small" style="white-space:pre-wrap;margin:4px 0 0">' + esc(note) + '</p></div>' : '') +
      '<div class="row mt wrap"><button class="btn ghost sm" id="nt">' + icon('note') + (note ? 'Editar nota' : 'Nota') + '</button><button class="btn ghost sm" id="fx">' + icon('edit') + 'Corrigir</button><button class="btn ghost sm" id="cp">' + icon('copy') + 'Copiar</button><button class="btn ghost sm" id="sh">' + icon('share') + 'Partilhar</button></div>' +
      '<div class="pn mt">' + (prev ? '<button class="btn ghost" data-go="#/a/' + d.id + '/' + prev.id + '">' + icon('prev') + 'Art. ' + esc(prev.num) + '</button>' : '<span></span>') + (next ? '<button class="btn ghost" data-go="#/a/' + d.id + '/' + next.id + '">Art. ' + esc(next.num) + icon('next') + '</button>' : '<span></span>') + '</div>' +
      '<div class="sec"><h3>Artigos que remetem para este</h3></div><div id="bl" class="small muted">A procurar…</div></div>';
    bind(v);
    $$('.ref.off', v).forEach(x => x.onclick = e => { e.preventDefault(); const m = PREVISTOS.find(p => p.key === x.dataset.miss); toast(m ? 'O diploma ' + m.titulo + ' ainda não foi carregado. Carregue-o no início.' : 'Esse diploma não está carregado na app.'); });
    $('#fv').onclick = async () => { const i = META.favs.indexOf(key); if (i >= 0) META.favs.splice(i, 1); else META.favs.unshift(key); await saveMeta(); $('#fv').classList.toggle('on'); toast(i >= 0 ? 'Retirado dos guardados.' : 'Artigo guardado.'); };
    $('#nt').onclick = () => sheet('<h3>Nota ao artigo ' + esc(a.num) + '</h3><textarea class="in" id="nx" style="min-height:160px" placeholder="Escreva a sua nota (só fica neste telemóvel)">' + esc(note || '') + '</textarea><div class="row mt"><button class="btn ghost" data-close>Cancelar</button><button class="btn" id="ns">Guardar</button></div>', (el, c) => {
      $('#ns', el).onclick = async () => { const t = $('#nx', el).value.trim(); if (t) META.notes[key] = t; else delete META.notes[key]; await saveMeta(); c(); route(); };
    });
    $('#fx').onclick = () => sheet('<h3>Corrigir o artigo ' + esc(a.num) + '</h3><p class="small muted">Use quando o texto tiver um erro de leitura. Um número ou alínea por linha.' + (d.incluido ? ' Texto original obtido por OCR da digitalização do Diário da República.' : '') + '</p>' +
      '<label class="f">Epígrafe</label><input class="in" id="fe" value="' + esc(a.epigrafe || '') + '"><label class="f">Texto</label><textarea class="in" id="ft" style="min-height:240px">' + esc(a.texto.join('\n')) + '</textarea>' +
      '<div class="row mt"><button class="btn ghost" data-close>Cancelar</button><button class="btn" id="fs">Guardar correcção</button></div>' + (corr ? '<button class="btn danger sm mt" id="fr">Repor o texto original</button>' : ''), (el, c) => {
      $('#fs', el).onclick = async () => { META.corr = META.corr || {}; META.corr[key] = { epigrafe: $('#fe', el).value.trim(), texto: $('#ft', el).value.split('\n').map(x => x.trim()).filter(Boolean), at: Date.now() }; await saveMeta(); c(); route(); toast('Correcção guardada.'); };
      if ($('#fr', el)) $('#fr', el).onclick = async () => { delete META.corr[key]; await saveMeta(); c(); route(); toast('Texto original reposto.'); };
    });
    const plain = () => d.titulo + '\nArtigo ' + a.num + (a.epigrafe ? ' (' + a.epigrafe + ')' : '') + '\n' + a.texto.join('\n');
    $('#cp').onclick = async () => { try { await navigator.clipboard.writeText(plain()); toast('Texto copiado.'); } catch (e) { if (window.AndroidBridge && AndroidBridge.copy) { AndroidBridge.copy(plain()); toast('Texto copiado.'); } else toast('Não foi possível copiar.'); } };
    $('#sh').onclick = () => { if (window.AndroidBridge && AndroidBridge.shareText) AndroidBridge.shareText(plain()); else if (navigator.share) navigator.share({ text: plain() }).catch(() => {}); else $('#cp').click(); };
    setTimeout(() => {
      const bl = backlinks(d, a);
      const box = $('#bl'); if (!box) return;
      box.innerHTML = bl.length ? '<div class="list">' + bl.map(x => { const sx = x.d.doc.segments.find(sg => sg.artigos.includes(x.a)); return '<button class="li" data-go="#/a/' + x.d.id + '/' + x.a.id + '"><span class="sig sm">' + esc(x.d.sigla) + '</span><span class="grow small"><b>Art. ' + esc(x.a.num) + '</b> ' + esc(x.a.epigrafe || '') + (x.d.doc.segments.length > 1 && sx ? ' <span class="tiny muted">(' + esc(shortSeg(sx.title)) + ')</span>' : '') + '</span></button>'; }).join('') + '</div>' : 'Nenhum artigo dos diplomas carregados remete para este.';
      bind(box);
    }, 30);
  }

  // ---------- pesquisa ----------
  function searchView(v, q0) {
    v.innerHTML = '<div class="screen"><h1>Pesquisar</h1><form class="search mt" id="qf">' + icon('search') + '<input class="in" id="q" placeholder="Palavras, ou «art 23 LCP»" value="' + esc(q0) + '" autocomplete="off"></form>' +
      '<div class="chips mt" id="fl"></div><div id="res" class="mt"></div></div>';
    let filtro = '';
    const fl = $('#fl');
    fl.innerHTML = '<button class="chip on" data-f="">Todos</button>' + INDEX.map(d => '<button class="chip" data-f="' + d.id + '">' + esc(d.sigla) + '</button>').join('');
    $$('[data-f]', fl).forEach(b => b.onclick = () => { filtro = b.dataset.f; $$('[data-f]', fl).forEach(x => x.classList.toggle('on', x === b)); run(); });
    const run = () => {
      const q = $('#q').value.trim();
      const box = $('#res');
      if (!INDEX.length) { box.innerHTML = '<div class="card muted small">Ainda não há diplomas carregados.</div>'; return; }
      if (q.length < 2) { box.innerHTML = '<p class="small muted">Escreva pelo menos duas letras. Exemplos: «caução», «ajuste directo», «art 23 LCP», «48 CPA».</p>'; return; }
      const res = search(q, filtro);
      box.innerHTML = (res.jump.length ? '<div class="sec"><h3>Ir directamente</h3></div><div class="list">' + res.jump.map(x => '<button class="li" data-go="#/a/' + x.d.id + '/' + x.a.id + '"><span class="sig sm">' + esc(x.d.sigla) + '</span><span class="grow small"><b>Artigo ' + esc(x.a.num) + '</b> ' + esc(x.a.epigrafe || '') + (x.d.doc.segments.length > 1 ? ' <span class="tiny muted">(' + esc(shortSeg(x.d.doc.segments.find(sg => sg.artigos.includes(x.a)).title)) + ')</span>' : '') + '</span>' + icon('chev') + '</button>').join('') + '</div>' : '') +
        '<div class="sec"><h3>' + res.hits.length + (res.hits.length === 1 ? ' resultado' : ' resultados') + (res.hits.length > 150 ? ' (a mostrar 150)' : '') + '</h3></div>' +
        (res.hits.length ? '<div class="list">' + res.hits.slice(0, 150).map(x => '<button class="li col" data-go="#/a/' + x.d.id + '/' + x.a.id + '"><span class="row" style="gap:8px"><span class="sig sm">' + esc(x.d.sigla) + '</span><b class="small">Art. ' + esc(x.a.num) + '</b><span class="small">' + hl(x.a.epigrafe || '', res.terms) + '</span></span><span class="tiny muted snip">' + hl(x.snip, res.terms) + '</span></button>').join('') + '</div>' : '<div class="card small muted">Nenhum artigo contém todas estas palavras.</div>');
      bind(box);
    };
    $('#qf').onsubmit = e => { e.preventDefault(); history.replaceState(null, '', '#/pesquisa?q=' + encodeURIComponent($('#q').value)); run(); };
    let t; $('#q').oninput = () => { clearTimeout(t); t = setTimeout(run, 250); };
    run();
    if (!q0) $('#q').focus();
  }
  function search(q, filtro) {
    const qs = P.strip(q);
    const jump = [];
    // «art 23 lcp», «artigo 23.º», «23 cpa»
    const jm = qs.match(/^(?:art(?:igo)?\.?\s*)?(\d+)\s*(?:\.?\s*º)?\s*([a-z]{2,6})?$/) || qs.match(/^([a-z]{2,6})\s+(?:art(?:igo)?\.?\s*)?(\d+)/);
    let terms = qs.split(/\s+/).filter(w => w.length >= 2);
    if (jm) {
      const n = +(/^\d/.test(jm[1]) ? jm[1] : jm[2]), sig = /^\d/.test(jm[1]) ? jm[2] : jm[1];
      INDEX.filter(d => (!filtro || d.id === filtro) && (!sig || P.strip(d.sigla) === sig)).forEach(si => {
        const d = dip(si.id);
        d.doc.segments.forEach(s => { const a = s.artigos.find(x => x.n === n && !x.suf); if (a) jump.push({ d, a }); });
      });
      if (sig) terms = terms.filter(w => w !== sig);
    }
    // a sigla no início filtra o diploma: «LCP caução»
    const sigs = INDEX.map(d => P.strip(d.sigla));
    let fil = filtro;
    if (!fil && terms.length > 1 && sigs.includes(terms[0])) { fil = INDEX[sigs.indexOf(terms[0])].id; terms = terms.slice(1); }
    terms = terms.filter(w => !/^(art|artigo|o|a|de|da|do|e)$/.test(w) && !(jm && /^\d+$/.test(w)));
    const hits = [];
    if (terms.length) INDEX.filter(d => !fil || d.id === fil).forEach(si => {
      const d = dip(si.id);
      d.doc.segments.forEach(s => s.artigos.forEach(a0 => {
        const cr = (META.corr || {})[d.id + '|' + a0.id];
        const a = cr ? Object.assign({}, a0, { epigrafe: cr.epigrafe, texto: cr.texto, id: a0.id }) : a0;
        const epi = P.strip(a.epigrafe || ''), body = P.strip(a.texto.join(' '));
        if (!terms.every(t => epi.includes(t) || body.includes(t))) return;
        let score = 0; terms.forEach(t => { if (epi.includes(t)) score += 10; score += Math.min(5, body.split(t).length - 1); });
        const raw = a.texto.join(' ');
        const pos = P.strip(raw).indexOf(terms[0]);
        const st = Math.max(0, pos - 60);
        hits.push({ d, a, score, snip: (st ? '…' : '') + raw.slice(st, st + 180) + (raw.length > st + 180 ? '…' : '') });
      }));
    });
    hits.sort((x, y) => y.score - x.score);
    return { jump, hits, terms };
  }
  function hl(text, terms) {
    text = String(text || '');
    const st = P.strip(text);
    if (st.length !== text.length) return esc(text);
    const marks = [];
    terms.forEach(t => { if (t.length < 2) return; let i = 0, k; while ((k = st.indexOf(t, i)) >= 0) { marks.push([k, k + t.length]); i = k + t.length; } });
    marks.sort((a, b) => a[0] - b[0]);
    let out = '', pos = 0;
    marks.forEach(([a, b]) => { if (a < pos) return; out += esc(text.slice(pos, a)) + '<mark>' + esc(text.slice(a, b)) + '</mark>'; pos = b; });
    return out + esc(text.slice(pos));
  }

  // ---------- guardados ----------
  function savedView(v) {
    const favs = META.favs.map(k => { const [di, ai] = k.split('|'); const d = dip(di); const f = d && findArt(d, ai); return f ? { d, a: f.a, k } : null; }).filter(Boolean);
    const notes = Object.keys(META.notes).map(k => { const [di, ai] = k.split('|'); const d = dip(di); const f = d && findArt(d, ai); return f ? { d, a: f.a, n: META.notes[k] } : null; }).filter(Boolean);
    v.innerHTML = '<div class="screen"><h1>Guardados</h1><div class="sec"><h3>Artigos guardados</h3></div>' +
      (favs.length ? '<div class="list">' + favs.map(x => '<button class="li" data-go="#/a/' + x.d.id + '/' + x.a.id + '"><span class="sig sm">' + esc(x.d.sigla) + '</span><span class="grow small"><b>Art. ' + esc(x.a.num) + '</b> ' + esc(x.a.epigrafe || '') + '</span>' + icon('chev') + '</button>').join('') + '</div>' : '<div class="card small muted">Toque na estrela de um artigo para o guardar aqui.</div>') +
      '<div class="sec"><h3>As minhas notas</h3></div>' + (notes.length ? '<div class="list">' + notes.map(x => '<button class="li col" data-go="#/a/' + x.d.id + '/' + x.a.id + '"><span class="row" style="gap:8px"><span class="sig sm">' + esc(x.d.sigla) + '</span><b class="small">Art. ' + esc(x.a.num) + '</b><span class="small">' + esc(x.a.epigrafe || '') + '</span></span><span class="tiny muted snip">' + esc(x.n.slice(0, 160)) + '</span></button>').join('') + '</div>' : '<div class="card small muted">Ainda não escreveu notas.</div>') + '</div>';
    bind(v);
  }

  // ---------- importar / substituir ----------
  function guessTitle(text) {
    const head = text.slice(0, 4000);
    const m = head.match(/(Lei|Decreto Presidencial|Decreto Legislativo Presidencial|Decreto Executivo|Decreto-Lei)\s+n\.?\s*º?\s*\d{1,4}\s*\/\s*\d{2,4}(?:\s*,?\s*de\s+\d{1,2}\s+de\s+[A-Za-zçÇ]+)?/i);
    return m ? m[0].replace(/\s+/g, ' ').replace(/(\d)\s*\/\s*(\d)/, '$1/$2') : '';
  }
  function importFlow(preset, replaceId) {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.pdf,.docx,.txt,.md,.html,.htm,application/pdf';
    inp.onchange = async () => {
      const file = inp.files[0]; if (!file) return;
      const b = busy('A ler ' + file.name);
      let text, doc;
      try {
        text = await window.Extract.extract(file, (m, f) => b.set(m, f));
        b.set('A organizar por capítulos e artigos…', 1);
        await new Promise(r => setTimeout(r, 30));
        doc = P.parse(text, { mainTitle: preset ? preset.titulo : guessTitle(text) });
      } catch (e) { b.close(); return sheet('<h3>Não foi possível ler o ficheiro</h3><p class="bad">' + esc(e.message) + '</p><button class="btn block mt" data-close>Fechar</button>'); }
      b.close();
      if (!doc.stats.artigos) return sheet('<h3>Não foram encontrados artigos</h3><p class="muted small">O ficheiro não tem artigos reconhecíveis («Artigo 1.º», «Artigo 2.º»…). Confirme que é o texto do diploma.</p><button class="btn block mt" data-close>Fechar</button>');
      const old = replaceId ? dip(replaceId) : (preset ? INDEX.find(x => x.slot === preset.slot) && dip(INDEX.find(x => x.slot === preset.slot).id) : null);
      const tit = old ? old.titulo : preset ? preset.titulo : guessTitle(text);
      const detected = guessTitle(text);
      sheet('<h3>' + (old ? 'Substituir diploma' : 'Confirmar diploma') + '</h3>' +
        '<div class="g3 mt"><div class="stat"><b>' + doc.stats.artigos + '</b><small>artigos</small></div><div class="stat"><b>' + doc.segments.length + '</b><small>parte(s)</small></div><div class="stat"><b>' + doc.segments.reduce((n, s) => n + s.tree.length, 0) + '</b><small>títulos/capítulos</small></div></div>' +
        (doc.warnings.length ? '<div class="warn small mt"><b>Verifique:</b><br>' + doc.warnings.slice(0, 6).map(esc).join('<br>') + (doc.warnings.length > 6 ? '<br>…' : '') + '</div>' : '<div class="ok small mt">Numeração dos artigos completa e em ordem.</div>') +
        '<div class="small mt"><b>Primeiros artigos:</b><br>' + doc.segments[0].artigos.slice(0, 4).map(a => 'Art. ' + esc(a.num) + ' ' + esc(a.epigrafe)).join('<br>') + '</div>' +
        (detected && preset && P.ownKey(detected) && preset.key && P.ownKey(detected) !== preset.key ? '<div class="warn small mt">Atenção: o ficheiro parece ser «' + esc(detected) + '», e não «' + esc(preset.titulo) + '».</div>' : '') +
        '<label class="f">Sigla</label><input class="in" id="iS" maxlength="8" value="' + esc(old ? old.sigla : preset ? preset.sigla : '') + '">' +
        '<label class="f">Diploma (número e data)</label><input class="in" id="iT" value="' + esc(preset && preset.anual && detected ? detected : (tit || detected)) + '">' +
        '<label class="f">Nome / assunto</label><input class="in" id="iN" value="' + esc(old ? old.nome : preset ? preset.nome.replace(/ \(substituir.*\)$/, '') : '') + '">' +
        (old ? '<p class="tiny muted mt">O texto anterior será substituído. As notas e os artigos guardados mantêm-se nos artigos com o mesmo número.</p>' : '') +
        '<div class="row mt"><button class="btn ghost" data-close>Cancelar</button><button class="btn" id="iOk">' + (old ? 'Substituir' : 'Guardar') + '</button></div>', (el, c) => {
        $('#iOk', el).onclick = async () => {
          const sigla = $('#iS', el).value.trim().toUpperCase(), titulo = $('#iT', el).value.trim(), nome = $('#iN', el).value.trim();
          if (!sigla || !titulo) return toast('Indique a sigla e o diploma.');
          if (INDEX.some(x => P.strip(x.sigla) === P.strip(sigla) && (!old || x.id !== old.id))) return toast('Já existe um diploma com a sigla ' + sigla + '.');
          const id = old ? old.id : uid();
          const d = { id, sigla, titulo, nome, slot: old ? old.slot : preset ? preset.slot : null, key: P.ownKey(titulo) || (preset && preset.key) || null, fonte: file.name, importedAt: Date.now(), doc };
          await DB.set('dip:' + id, d); CACHE[id] = d;
          if (!META.order.includes(id)) META.order.push(id);
          if (old) {
            // reatribui notas e guardados ao artigo com o mesmo número na nova versão
            const remap = k => { const [di, ai] = k.split('|'); if (di !== id) return k; const f0 = findArtByOld(old, ai); return f0 ? id + '|' + f0 : null; };
            META.favs = META.favs.map(remap).filter(Boolean);
            const nn = {}; Object.keys(META.notes).forEach(k => { const nk = remap(k); if (nk) nn[nk] = META.notes[k]; }); META.notes = nn;
            function findArtByOld(o, ai) { for (const s of o.doc.segments) { const a = s.artigos.find(x => x.id === ai); if (a) { const si = o.doc.segments.indexOf(s); const ns = d.doc.segments[si] || d.doc.segments[0]; const na = ns.artigos.find(x => x.n === a.n && x.suf === a.suf); return na ? na.id : null; } } return null; }
          }
          await saveMeta();
          const i = INDEX.findIndex(x => x.id === id); if (i >= 0) INDEX[i] = summary(d); else INDEX.push(summary(d));
          c(); toast(old ? 'Diploma substituído.' : 'Diploma carregado: ' + doc.stats.artigos + ' artigos.');
          location.hash = '#/d/' + id;
        };
      });
    };
    inp.click();
  }

  // ---------- definições ----------
  function settingsView(v) {
    const st = META.settings;
    v.innerHTML = '<div class="screen"><h1>Definições</h1>' +
      '<div class="sec"><h3>Diplomas carregados</h3></div>' + (INDEX.length ? '<div class="list">' + INDEX.map(d => '<div class="li" style="cursor:default"><span class="sig sm">' + esc(d.sigla) + '</span><span class="grow small"><b class="ell">' + esc(d.titulo) + '</b><span class="tiny muted">' + d.artigos + ' artigos · ' + new Date(d.importedAt).toLocaleDateString('pt-PT') + '</span></span><button class="btn ghost sm" data-rep="' + d.id + '">Substituir</button><button class="btn ghost sm" data-ed="' + d.id + '" aria-label="Editar">' + icon('edit') + '</button><button class="btn danger sm" data-rm="' + d.id + '" aria-label="Apagar">' + icon('trash') + '</button></div>').join('') + '</div>' : '<div class="card small muted">Ainda não há diplomas.</div>') +
      '<button class="btn ghost block mt" id="imp">' + icon('upload') + 'Importar outro diploma</button>' +
      '<p class="tiny muted">Para as Regras de Execução do OGE de um novo ano, toque em «Substituir» e escolha o novo diploma.</p>' +
      '<div class="sec"><h3>Leitura</h3></div><div class="card"><label class="f" style="margin-top:0">Tamanho do texto</label><div class="seg">' + [[0.92, 'Pequeno'], [1, 'Normal'], [1.12, 'Grande'], [1.25, 'Muito grande']].map(([k, l]) => '<button data-fs="' + k + '" class="' + ((st.fs || 1) == k ? 'on' : '') + '">' + l + '</button>').join('') + '</div>' +
      '<label class="f">Notas das formações nos artigos</label><div class="seg"><button data-cm="1" class="' + (st.coments !== false ? 'on' : '') + '">Mostrar</button><button data-cm="0" class="' + (st.coments === false ? 'on' : '') + '">Esconder</button></div>' +
      '<label class="f">Tema</label><div class="seg"><button data-t="light" class="' + (st.theme !== 'dark' ? 'on' : '') + '">Claro</button><button data-t="dark" class="' + (st.theme === 'dark' ? 'on' : '') + '">Escuro</button></div></div>' +
      '<div class="sec"><h3>Cópia de segurança</h3></div><div class="list"><button class="li" id="ex">' + icon('share') + '<span class="grow small">Exportar notas, guardados e diplomas</span></button><button class="li" id="im">' + icon('upload') + '<span class="grow small">Restaurar uma cópia</span></button></div>' +
      '<p class="tiny muted center mt">Contratação Pública AO · versão 1.0<br>Funciona sem Internet. Os textos são os dos ficheiros carregados; confirme sempre com a publicação oficial no Diário da República.</p></div>';
    $$('[data-cm]', v).forEach(b => b.onclick = async () => { META.settings.coments = b.dataset.cm === '1'; await saveMeta(); route(); });
    $('#imp').onclick = () => importFlow(null);
    $$('[data-rep]', v).forEach(b => b.onclick = () => importFlow(null, b.dataset.rep));
    $$('[data-ed]', v).forEach(b => b.onclick = () => {
      const d = dip(b.dataset.ed);
      sheet('<h3>Editar diploma</h3><label class="f">Sigla</label><input class="in" id="eS" value="' + esc(d.sigla) + '"><label class="f">Diploma</label><input class="in" id="eT" value="' + esc(d.titulo) + '"><label class="f">Nome</label><input class="in" id="eN" value="' + esc(d.nome || '') + '"><div class="row mt"><button class="btn ghost" data-close>Cancelar</button><button class="btn" id="eOk">Guardar</button></div>', (el, c) => {
        $('#eOk', el).onclick = async () => { d.sigla = $('#eS', el).value.trim().toUpperCase() || d.sigla; d.titulo = $('#eT', el).value.trim() || d.titulo; d.nome = $('#eN', el).value.trim(); d.key = P.ownKey(d.titulo) || d.key; await DB.set('dip:' + d.id, d); const i = INDEX.findIndex(x => x.id === d.id); INDEX[i] = summary(d); c(); route(); };
      });
    });
    $$('[data-rm]', v).forEach(b => b.onclick = async () => {
      const d = dip(b.dataset.rm);
      if (!await confirmBox('Apagar diploma', 'O diploma ' + d.titulo + ' será retirado da app, com as notas e os artigos guardados.', 'Apagar')) return;
      await DB.del('dip:' + d.id); delete CACHE[d.id];
      META.order = META.order.filter(x => x !== d.id); META.favs = META.favs.filter(k => !k.startsWith(d.id + '|'));
      Object.keys(META.notes).forEach(k => { if (k.startsWith(d.id + '|')) delete META.notes[k]; });
      META.removidos = (META.removidos || []).concat(d.id);
      INDEX.splice(INDEX.findIndex(x => x.id === d.id), 1);
      await saveMeta(); route();
    });
    $$('[data-fs]', v).forEach(b => b.onclick = async () => { st.fs = +b.dataset.fs; await saveMeta(); route(); });
    $$('[data-t]', v).forEach(b => b.onclick = async () => { st.theme = b.dataset.t; await saveMeta(); route(); });
    $('#ex').onclick = async () => {
      const data = { app: 'ContratacaoPublicaAO', version: 1, meta: META, diplomas: INDEX.map(x => dip(x.id)) };
      const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
      const name = 'contratacao-publica-copia-' + new Date().toISOString().slice(0, 10) + '.json';
      if (window.AndroidBridge && AndroidBridge.save) { const b64 = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(String(fr.result).split(',')[1]); fr.readAsDataURL(blob); }); AndroidBridge.save(name, b64, 'application/json'); }
      else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); toast('Cópia criada.'); }
    };
    $('#im').onclick = () => {
      const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json';
      inp.onchange = async () => {
        try {
          const o = JSON.parse(await inp.files[0].text());
          if (o.app !== 'ContratacaoPublicaAO') throw new Error();
          if (!await confirmBox('Restaurar cópia', 'Os diplomas, notas e guardados da cópia substituem os actuais.', 'Restaurar')) return;
          for (const d of o.diplomas) await DB.set('dip:' + d.id, d);
          META = o.meta; await saveMeta(); await loadAll(); toast('Cópia restaurada.'); location.hash = '#/';
        } catch (e) { toast('Ficheiro de cópia inválido.'); }
      };
      inp.click();
    };
  }

  const LOGO = '<svg viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="#14213D"/><path d="M32 12 14 21h36z" fill="#C9973B"/><rect x="17" y="24" width="5" height="18" rx="1.5" fill="#fff"/><rect x="29.5" y="24" width="5" height="18" rx="1.5" fill="#fff"/><rect x="42" y="24" width="5" height="18" rx="1.5" fill="#fff"/><rect x="13" y="45" width="38" height="5" rx="1.5" fill="#C9973B"/><circle cx="48" cy="48" r="9" fill="#B3261E" stroke="#14213D" stroke-width="2.5"/><path d="m44.5 48 2.5 2.5 4.5-5" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  window.addEventListener('hashchange', route);
  document.addEventListener('DOMContentLoaded', async () => { await loadAll(); route(); });
  window.__cp = { search, get index() { return INDEX; }, dip, P };
})();

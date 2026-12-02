/* Presenças — controlo de participação em formações (igreja, empresa, escola…) */
(function () {
  'use strict';
  const KEY = 'presencas-v1';
  const MARKS = { P: 'Presente', F: 'Falta', J: 'Falta justificada', A: 'Atraso' };
  const TIPOS = ['Igreja', 'Empresa', 'Escola', 'Associação', 'Outro'];
  const $ = (s, e) => (e || document).querySelector(s);
  const $$ = (s, e) => Array.from((e || document).querySelectorAll(s));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const ICONS = {
    list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>', users: '<circle cx="9" cy="8" r="3.5"/><path d="M2 20c0-3.6 3-6 7-6s7 2.4 7 6"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M22 20c0-3-1.8-5.2-4.5-5.8"/>',
    cog: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    back: '<path d="M15 18l-6-6 6-6"/>', plus: '<path d="M12 5v14M5 12h14"/>', pdf: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M12 18v-6M9 15l3 3 3-3"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>', cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>', search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    check: '<path d="m5 12 5 5 9-10"/>', chev: '<path d="M9 18l6-6-6-6"/>', award: '<circle cx="12" cy="9" r="6"/><path d="M8.5 14 7 22l5-3 5 3-1.5-8"/>'
  };
  const icon = n => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' + ICONS[n] + '</svg>';
  const colorFor = s => { const c = ['#1F3A5F', '#2E9E6A', '#C9973B', '#3A7BD5', '#8A5CD0', '#D64545', '#2A8C9E']; let h = 0; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return c[h % c.length]; };
  const fmtD = d => d ? new Date(d + 'T00:00').toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '';
  const today = () => new Date().toISOString().slice(0, 10);

  // ---------- dados ----------
  // Lista inicial de participantes (actualização de 02/12/2026): acrescentada uma única vez, sem duplicar nomes já existentes
  const SEED_NAMES = ["Rev. Bartolomeu Dias Sapalo", "Pr. Suzana Sapalo", "Pr. José Molimo", "Pr. Celestino Lava", "Pr. Serafim Martins", "Rev. Osvaldo Machado", "Rev. Luís Sebastião", "Pedro Cauende", "Maria Milagre Cauende", "Conceição Machado", "Filipe Kunga", "Madalena Feijó", "Celeste Feijó", "Celma Feijó", "Hilário Shili", "Rosa Shili", "Nhinguica Buanha", "José da Silva", "Armando Martins", "Tchissola Buanha", "Rosário Buanha"];
  let S = load();
  if (!S.seed20261202) {
    SEED_NAMES.forEach(n => { if (!S.people.some(p => p.nome.toLowerCase() === n.toLowerCase())) S.people.push({ id: uid(), nome: n, tel: '', email: '', grupo: '', funcao: /^(Rev|Pr)\./.test(n) ? (n.startsWith('Rev') ? 'Reverendo' : 'Pastor') : '' }); });
    S.seed20261202 = true;
    save();
  }
  // Formação com os formandos da lista já inscritos (criada uma única vez; o nome pode ser alterado na app)
  if (!S.seedFormacao20261202) {
    const ids = SEED_NAMES.map(n => {
      let p = S.people.find(x => x.nome.toLowerCase() === n.toLowerCase());
      if (!p) { p = { id: uid(), nome: n, tel: '', email: '', grupo: '', funcao: /^(Rev|Pr)\./.test(n) ? (n.startsWith('Rev') ? 'Reverendo' : 'Pastor') : '' }; S.people.push(p); }
      return p.id;
    });
    S.trainings.unshift({ id: uid(), nome: 'A Fé vem pelo ouvir', tipo: 'Igreja', org: S.settings.org || '', local: '', formadores: '', descricao: '',
      inicio: new Date().toISOString().slice(0, 10), fim: '', carga: '', minimo: S.settings.minimo || 75, participantes: ids, sessoes: [], arquivada: false });
    S.seedFormacao20261202 = true;
    save();
  }
  // Timbre da Igreja Metodista Global e comissão promotora (aplicado uma única vez)
  if (!S.timbre20261202) {
    if (!S.settings.org || S.settings.org === 'Igreja X') S.settings.org = 'IGREJA METODISTA GLOBAL';
    if (!S.settings.org2) S.settings.org2 = 'CONFERÊNCIA ANUAL DE ANGOLA';
    if (!S.settings.logo) S.settings.logo = 'padrao';
    S.trainings.forEach(t => { if (t.nome === 'A Fé vem pelo ouvir' || t.nome === 'Formação 2026') { t.promotor = t.promotor || 'Comissão de Evangelismo, Multiplicação de Igrejas, Mobilização Missional e Respostas a Desastres'; t.org = ''; t.formadores = t.formadores || 'Sociedade Bíblica de Angola'; } });
    S.timbre20261202 = true;
    save();
  }
  // Lista completa de formandos (folha de presenças de 02/12/2026): junta os que faltam à formação
  // «Fé vem pelo ouvir», sem duplicar (compara sem títulos, acentos nem maiúsculas) e sem alterar o que já existe.
  const LISTA_29 = ['Armando Martins', 'Bartolomeu Dias Sapalo', 'Carla de Oliveira', 'Celeste Feijó', 'Celestino Lava', 'Celma Feijó', 'Conceição Machado',
    'Dorivaldo Francisco', 'Filipe Kunga', 'Garcia Pedro Castelo Francisco', 'Helena de Oliveira', 'Hilário Shili', 'José da Silva', 'José Molimo',
    'Luís Sebastião', 'Madalena Feijó', 'Manuel Pedro Castelo Francisco', 'Maria Milagre Cauende', 'Nhinguica Buanha', 'Olímpio de Oliveira',
    'Osvaldo Machado', 'Pedro Cauende', 'Preciosa Francisco', 'Rosa Shili', 'Rosário Buanha', 'Serafim Martins', 'Silva Pedro Francisco',
    'Suzana Sapalo', 'Tchissola Buanha'];
  const FUNCOES = { 'bartolomeu dias sapalo': 'Reverendo', 'osvaldo machado': 'Reverendo', 'luis sebastiao': 'Reverendo',
    'suzana sapalo': 'Pastor', 'jose molimo': 'Pastor', 'celestino lava': 'Pastor', 'serafim martins': 'Pastor' };
  const chave = n => String(n).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/^(rev|pr|pra|pastor|pastora|reverendo|reverenda)\.?\s+/, '').replace(/chily/g, 'shili').replace(/\s+/g, ' ').trim();
  if (!S.lista29) {
    let t = S.trainings.find(x => chave(x.nome).replace(/^a /, '') === 'fe vem pelo ouvir');
    if (!t) { t = { id: uid(), nome: 'A Fé vem pelo ouvir', tipo: 'Igreja', org: '', local: '', formadores: 'Sociedade Bíblica de Angola', descricao: '', inicio: new Date().toISOString().slice(0, 10), fim: '', carga: '', minimo: S.settings.minimo || 75, participantes: [], sessoes: [], arquivada: false }; S.trainings.unshift(t); }
    LISTA_29.forEach(n => {
      let p = S.people.find(x => chave(x.nome) === chave(n));
      if (!p) { p = { id: uid(), nome: n, tel: '', email: '', grupo: '', funcao: '' }; S.people.push(p); }
      if (!p.funcao && FUNCOES[chave(n)]) p.funcao = FUNCOES[chave(n)];
      if (!t.participantes.includes(p.id)) t.participantes.push(p.id);
    });
    if (!t.promotor) t.promotor = 'Comissão de Evangelismo, Multiplicação de Igrejas, Mobilização Missional e Respostas a Desastres';
    S.settings.org = 'IGREJA METODISTA GLOBAL';
    S.settings.org2 = 'CONFERÊNCIA ANUAL DE ANGOLA';
    if (S.settings.logo == null) S.settings.logo = 'padrao';
    S.lista29 = true;
    save();
  }
  // Lista de funções gerida pelo utilizador
  if (!Array.isArray(S.settings.funcoes)) {
    const base = ['Reverendo', 'Pastor', 'Evangelista', 'Diácono', 'Líder', 'Missionário', 'Membro'];
    S.people.forEach(p => { if (p.funcao && !base.some(f => f.toLowerCase() === p.funcao.toLowerCase())) base.push(p.funcao); });
    S.settings.funcoes = base;
    save();
  }
  // Classe de cada função: Clérigos ou Leigos
  if (!S.settings.funcClasse) {
    S.settings.funcClasse = {};
    (S.settings.funcoes || []).forEach(f => { S.settings.funcClasse[f] = /^(reverend|pastor|pastora|bispo|superintendente)/i.test(f) ? 'Clérigo' : 'Leigo'; });
    save();
  }
  // Nome definitivo da formação (para quem já tinha a versão com o nome provisório)
  if (!S.renomeFe) {
    S.trainings.forEach(t => { if (t.nome === 'Formação 2026') t.nome = 'A Fé vem pelo ouvir'; });
    S.renomeFe = true;
    save();
  }
  function load() {
    try { const d = JSON.parse(localStorage.getItem(KEY)); if (d && d.trainings) return d; } catch (e) { /* */ }
    return { settings: { org: '', responsavel: '', minimo: 75, justCount: false, theme: 'light' }, people: [], trainings: [] };
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); }
    catch (e) { toast('Não foi possível guardar: o armazenamento está cheio.'); }
  }
  const person = id => S.people.find(p => p.id === id);
  const training = id => S.trainings.find(t => t.id === id);

  // ---------- estatísticas ----------
  function sessionsDone(t) { return t.sessoes.filter(s => Object.keys(s.presencas || {}).length > 0).sort(bySess); }
  function bySess(a, b) { return (a.data + (a.hora || '')).localeCompare(b.data + (b.hora || '')); }
  function personStats(t, pid) {
    const done = sessionsDone(t);
    const c = { P: 0, F: 0, J: 0, A: 0, n: done.length, horas: 0 };
    done.forEach(s => { const m = (s.presencas[pid] || {}).s || 'F'; c[m]++; if (m === 'P' || m === 'A') c.horas += +s.duracao || 0; });
    const pres = c.P + c.A + (S.settings.justCount ? c.J : 0);
    c.taxa = c.n ? Math.round(pres / c.n * 100) : null;
    c.apto = c.taxa != null && c.taxa >= (t.minimo || S.settings.minimo);
    return c;
  }
  function trainingStats(t) {
    const done = sessionsDone(t);
    const per = t.participantes.map(pid => personStats(t, pid));
    const taxas = per.filter(x => x.taxa != null).map(x => x.taxa);
    return { sessoes: t.sessoes.length, feitas: done.length, inscritos: t.participantes.length,
      media: taxas.length ? Math.round(taxas.reduce((a, b) => a + b, 0) / taxas.length) : null, aptos: per.filter(x => x.apto).length };
  }
  function sessStats(s, t) { const c = { P: 0, F: 0, J: 0, A: 0 }; t.participantes.forEach(pid => { const m = (s.presencas[pid] || {}).s; if (m) c[m]++; }); return c; }

  // ---------- interface base ----------
  function toast(m) { $$('.toast').forEach(t => t.remove()); const t = document.createElement('div'); t.className = 'toast'; t.textContent = m; document.body.appendChild(t); setTimeout(() => t.remove(), 3000); }
  const sheets = [];
  function sheet(html, mount) {
    const ov = document.createElement('div'); ov.className = 'ov';
    ov.innerHTML = '<div class="sheet" role="dialog"><div class="grab"></div>' + html + '</div>';
    const close = () => { ov.remove(); sheets.splice(sheets.indexOf(close), 1); };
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
  function top(title, sub, back, right) {
    return '<div class="top">' + (back ? '<button class="ib" data-go="' + back + '" aria-label="Voltar">' + icon('back') + '</button>' : '') + '<div class="t"><h2>' + esc(title) + '</h2>' + (sub ? '<div class="sub">' + esc(sub) + '</div>' : '') + '</div>' + (right || '') + '</div>';
  }
  function bind(v) { $$('[data-go]', v).forEach(b => b.onclick = () => { location.hash = b.dataset.go; }); }
  function nav(tab) {
    const n = $('#nav');
    n.innerHTML = '<div class="in">' + [['', 'list', 'Formações'], ['pessoas', 'users', 'Pessoas'], ['definicoes', 'cog', 'Definições']].map(([h, i, l]) => '<button class="' + (tab === h ? 'on' : '') + '" data-go="#/' + h + '">' + icon(i) + l + '</button>').join('') + '</div>';
    bind(n);
  }
  window.voltar = function () {
    if (sheets.length) { sheets[sheets.length - 1](); return 'x'; }
    const h = location.hash;
    if (h.startsWith('#/s/')) { location.hash = '#/f/' + h.split('/')[2]; return 'x'; }
    if (h && h !== '#/' && h !== '#') { location.hash = '#/'; return 'x'; }
    return '';
  };

  // ---------- rotas ----------
  function route() {
    document.documentElement.dataset.theme = S.settings.theme === 'dark' ? 'dark' : 'light';
    const p = location.hash.replace(/^#\/?/, '').split('/');
    const v = $('#view');
    window.scrollTo(0, 0);
    if (p[0] === 'f' && training(p[1])) { nav(''); return trainingView(v, training(p[1]), p[2] || 'sessoes'); }
    if (p[0] === 's' && training(p[1])) { nav(''); return rollCall(v, training(p[1]), p[2]); }
    if (p[0] === 'p' && person(p[1])) { nav('pessoas'); return personView(v, person(p[1])); }
    if (p[0] === 'pessoas') { nav('pessoas'); return peopleView(v); }
    if (p[0] === 'definicoes') { nav('definicoes'); return settingsView(v); }
    nav(''); home(v);
  }

  // ---------- início: formações ----------
  function home(v) {
    const act = S.trainings.filter(t => !t.arquivada), arc = S.trainings.filter(t => t.arquivada);
    const totalSess = act.reduce((a, t) => a + sessionsDone(t).length, 0);
    v.innerHTML = '<div class="screen"><div class="row"><div class="grow"><div class="brand" style="font-size:1.35rem">Presenças</div><div class="small muted">' + esc(S.settings.org || 'Controlo de participação em formações') + '</div></div><button class="btn sm gold" id="nf">' + icon('plus') + 'Formação</button></div>' +
      '<div class="card hero mt"><div class="g3"><div class="stat"><b>' + act.length + '</b><small>formações activas</small></div><div class="stat"><b>' + S.people.length + '</b><small>pessoas</small></div><div class="stat"><b>' + totalSess + '</b><small>sessões registadas</small></div></div></div>' +
      '<div class="sec"><h3>Formações</h3></div>' + (act.length ? '<div class="list">' + act.map(rowT).join('') + '</div>' : '<div class="card empty">' + icon('cal') + '<p>Ainda não há formações.<br>Toque em «+ Formação» para começar.</p></div>') +
      (arc.length ? '<div class="sec"><h3>Arquivadas</h3></div><div class="list">' + arc.map(rowT).join('') + '</div>' : '') + '</div>';
    bind(v);
    $('#nf').onclick = () => editTraining(null);
  }
  function rowT(t) {
    const st = trainingStats(t);
    return '<button class="li" data-go="#/f/' + t.id + '"><span class="av" style="background:' + colorFor(t.nome) + '">' + esc(t.nome[0] || '?') + '</span><span class="grow"><b class="ell">' + esc(t.nome) + '</b><span class="tiny muted">' + esc([t.tipo, t.org, fmtD(t.inicio)].filter(Boolean).join(' · ')) + '</span><br><span class="tiny muted">' + st.inscritos + ' inscritos · ' + st.feitas + '/' + st.sessoes + ' sessões</span></span>' +
      (st.media != null ? '<span class="chip ' + (st.media >= (t.minimo || S.settings.minimo) ? 'ok' : 'warn') + '">' + st.media + '%</span>' : '') + '</button>';
  }
  function editTraining(t) {
    const n = !t;
    t = t || { id: uid(), nome: '', tipo: 'Igreja', org: S.settings.org, local: '', formadores: '', descricao: '', inicio: today(), fim: '', carga: '', minimo: S.settings.minimo, participantes: [], sessoes: [], arquivada: false };
    sheet('<h3>' + (n ? 'Nova formação' : 'Editar formação') + '</h3>' +
      '<label class="f">Nome da formação</label><input class="in" id="tN" value="' + esc(t.nome) + '" placeholder="Ex.: Escola de Líderes 2026">' +
      '<div class="g2"><div><label class="f">Tipo</label><select class="in" id="tT">' + TIPOS.map(x => '<option ' + (x === t.tipo ? 'selected' : '') + '>' + x + '</option>').join('') + '</select></div><div><label class="f">Organização / igreja</label><input class="in" id="tO" value="' + esc(t.org) + '"></div>' +
      '<div><label class="f">Data de início</label><input class="in" type="date" id="tI" value="' + esc(t.inicio) + '"></div><div><label class="f">Data de fim</label><input class="in" type="date" id="tF" value="' + esc(t.fim) + '"></div>' +
      '<div><label class="f">Local</label><input class="in" id="tL" value="' + esc(t.local) + '"></div><div><label class="f">Carga horária (h)</label><input class="in" type="number" min="0" id="tC" value="' + esc(t.carga) + '"></div></div>' +
      '<label class="f">Iniciativa / comissão promotora (aparece no cabeçalho dos PDF)</label><input class="in" id="tP" value="' + esc(t.promotor || '') + '">' +
      '<label class="f">Formador(es)</label><input class="in" id="tFo" value="' + esc(t.formadores) + '">' +
      '<label class="f">Assiduidade mínima para aprovação/certificado (%)</label><input class="in" type="number" min="0" max="100" id="tM" value="' + esc(t.minimo) + '">' +
      '<label class="f">Descrição (opcional)</label><textarea class="in" id="tD">' + esc(t.descricao) + '</textarea>' +
      '<div class="row mt"><button class="btn ghost" data-close>Cancelar</button><button class="btn" id="tS">Guardar</button></div>' +
      (n ? '' : '<div class="row mt"><button class="btn ghost sm" id="tA">' + (t.arquivada ? 'Retirar do arquivo' : 'Arquivar') + '</button><button class="btn danger sm" id="tX">Eliminar</button></div>'), (el, close) => {
      $('#tS', el).onclick = () => {
        const nome = $('#tN', el).value.trim();
        if (!nome) return toast('Indique o nome da formação.');
        Object.assign(t, { nome, tipo: $('#tT', el).value, org: $('#tO', el).value.trim(), inicio: $('#tI', el).value, fim: $('#tF', el).value, local: $('#tL', el).value.trim(),
          carga: $('#tC', el).value, promotor: $('#tP', el).value.trim(), formadores: $('#tFo', el).value.trim(), minimo: Math.max(0, Math.min(100, +$('#tM', el).value || 0)), descricao: $('#tD', el).value.trim() });
        if (n) S.trainings.unshift(t);
        save(); close();
        if (n) location.hash = '#/f/' + t.id; else route();
      };
      if (!n) {
        $('#tA', el).onclick = () => { t.arquivada = !t.arquivada; save(); close(); route(); };
        $('#tX', el).onclick = async () => { close(); if (await confirmBox('Eliminar formação', 'A formação «' + t.nome + '» e todos os registos de presença serão eliminados. As pessoas continuam na lista de Pessoas.', 'Eliminar')) { S.trainings = S.trainings.filter(x => x !== t); save(); location.hash = '#/'; } };
      }
    });
  }

  // ---------- formação ----------
  function trainingView(v, t, tab) {
    const st = trainingStats(t);
    v.innerHTML = top(t.nome, [t.tipo, t.org, t.local].filter(Boolean).join(' · '), '#/', '<button class="ib" id="eT" aria-label="Editar">' + icon('edit') + '</button>') + '<div class="screen" style="padding-top:4px">' +
      '<div class="card hero"><div class="g4"><div class="stat"><b>' + st.inscritos + '</b><small>inscritos</small></div><div class="stat"><b>' + st.feitas + '/' + st.sessoes + '</b><small>sessões</small></div><div class="stat"><b>' + (st.media != null ? st.media + '%' : '—') + '</b><small>assiduidade</small></div><div class="stat"><b>' + st.aptos + '</b><small>aptos (≥' + (t.minimo || S.settings.minimo) + '%)</small></div></div>' +
      '<div class="small muted center">' + esc([t.inicio ? fmtD(t.inicio) + (t.fim ? ' a ' + fmtD(t.fim) : '') : '', t.formadores ? 'Formador: ' + t.formadores : ''].filter(Boolean).join(' · ')) + '</div></div>' +
      '<div class="seg mt">' + [['sessoes', 'Sessões'], ['participantes', 'Participantes'], ['relatorios', 'Relatórios']].map(([k, l]) => '<button data-go="#/f/' + t.id + '/' + k + '" class="' + (tab === k ? 'on' : '') + '">' + l + '</button>').join('') + '</div><div id="tab"></div></div>';
    bind(v);
    $('#eT').onclick = () => editTraining(t);
    const box = $('#tab');
    if (tab === 'participantes') return participantsTab(box, t);
    if (tab === 'relatorios') return reportsTab(box, t);
    sessionsTab(box, t);
  }
  function sessionsTab(box, t) {
    const list = t.sessoes.slice().sort(bySess);
    box.innerHTML = '<div class="sec"><h3>Sessões</h3><button id="ns">+ Nova sessão</button></div>' + (list.length ? '<div class="list">' + list.map(s => {
      const c = sessStats(s, t), feito = Object.keys(s.presencas).length > 0;
      return '<button class="li" data-go="#/s/' + t.id + '/' + s.id + '"><span class="av" style="background:' + (feito ? 'var(--P)' : '#9AA3B2') + ';font-size:.8rem;line-height:1.05;text-align:center">' + (s.data ? s.data.slice(8, 10) + '<br>' + s.data.slice(5, 7) : '?') + '</span><span class="grow"><b class="ell">' + esc(s.tema || 'Sessão') + '</b><span class="tiny muted">' + esc([fmtD(s.data), s.hora, s.formador].filter(Boolean).join(' · ')) + '</span><br>' +
        (feito ? '<span class="tiny"><span style="color:var(--P)">' + c.P + ' P</span> · <span style="color:var(--A)">' + c.A + ' A</span> · <span style="color:var(--J)">' + c.J + ' J</span> · <span style="color:var(--F)">' + c.F + ' F</span></span>' : '<span class="tiny muted">Presenças por registar</span>') + '</span>' + icon('chev') + '</button>';
    }).join('') + '</div>' : '<div class="card empty">' + icon('cal') + '<p>Crie a primeira sessão (aula, encontro, módulo) para registar presenças.</p></div>');
    $('#ns').onclick = () => {
      if (!t.participantes.length) toast('Dica: adicione primeiro os participantes no separador «Participantes».');
      editSession(t, null);
    };
  }
  function editSession(t, s) {
    const n = !s;
    s = s || { id: uid(), data: today(), hora: '', tema: '', formador: t.formadores || '', duracao: '', presencas: {} };
    sheet('<h3>' + (n ? 'Nova sessão' : 'Editar sessão') + '</h3><label class="f">Tema / módulo</label><input class="in" id="sT" value="' + esc(s.tema) + '" placeholder="Ex.: Módulo 1 — Introdução">' +
      '<div class="g2"><div><label class="f">Data</label><input class="in" type="date" id="sD" value="' + esc(s.data) + '"></div><div><label class="f">Hora</label><input class="in" type="time" id="sH" value="' + esc(s.hora) + '"></div>' +
      '<div><label class="f">Formador</label><input class="in" id="sF" value="' + esc(s.formador) + '"></div><div><label class="f">Duração (h)</label><input class="in" type="number" min="0" step="0.5" id="sU" value="' + esc(s.duracao) + '"></div></div>' +
      '<div class="row mt"><button class="btn ghost" data-close>Cancelar</button><button class="btn" id="sS">' + (n ? 'Criar e registar presenças' : 'Guardar') + '</button></div>' + (n ? '' : '<button class="btn danger sm mt" id="sX">Eliminar sessão</button>'), (el, close) => {
      $('#sS', el).onclick = () => {
        if (!$('#sD', el).value) return toast('Indique a data.');
        Object.assign(s, { tema: $('#sT', el).value.trim(), data: $('#sD', el).value, hora: $('#sH', el).value, formador: $('#sF', el).value.trim(), duracao: $('#sU', el).value });
        if (n) t.sessoes.push(s);
        save(); close();
        if (n) location.hash = '#/s/' + t.id + '/' + s.id; else route();
      };
      if (!n) $('#sX', el).onclick = async () => { close(); if (await confirmBox('Eliminar sessão', 'Os registos de presença desta sessão serão eliminados.', 'Eliminar')) { t.sessoes = t.sessoes.filter(x => x !== s); save(); location.hash = '#/f/' + t.id; } };
    });
  }

  // ---------- chamada ----------
  function rollCall(v, t, sid) {
    const s = t.sessoes.find(x => x.id === sid);
    if (!s) { location.hash = '#/f/' + t.id; return; }
    let q = '';
    const people = () => t.participantes.map(person).filter(Boolean).sort((a, b) => a.nome.localeCompare(b.nome, 'pt'));
    v.innerHTML = top(s.tema || 'Sessão', fmtD(s.data) + (s.hora ? ' · ' + s.hora : '') + ' · ' + t.nome, '#/f/' + t.id, '<button class="ib" id="eS" aria-label="Editar sessão">' + icon('edit') + '</button>') + '<div class="screen" style="padding-top:4px">' +
      '<div class="card" id="cnt"></div>' +
      '<div class="legend mt">' + Object.entries(MARKS).map(([k, l]) => '<span><b style="background:var(--' + k + ')">' + k + '</b>' + l + '</span>').join('') + '</div>' +
      (t.participantes.length ? '<div class="search mt">' + icon('search') + '<input class="in" id="q" placeholder="Procurar participante…"></div><div class="row mt"><button class="btn ghost sm" id="allP">Marcar todos presentes</button><button class="btn ghost sm" id="rest">Restantes como falta</button></div><div class="list mt" id="rl"></div>'
        : '<div class="card empty mt">' + icon('users') + '<p>Esta formação ainda não tem participantes.</p><button class="btn" data-go="#/f/' + t.id + '/participantes">Adicionar participantes</button></div>') +
      '<div class="sticky-bottom"><div class="row"><button class="btn gold" id="pdfS">' + icon('pdf') + 'Folha de presenças (PDF)</button></div></div></div>';
    bind(v);
    $('#eS').onclick = () => editSession(t, s);
    const count = () => {
      const c = sessStats(s, t), tot = t.participantes.length, done = c.P + c.F + c.J + c.A;
      $('#cnt').innerHTML = '<div class="g4"><div class="stat"><b style="color:var(--P)">' + c.P + '</b><small>presentes</small></div><div class="stat"><b style="color:var(--A)">' + c.A + '</b><small>atrasos</small></div><div class="stat"><b style="color:var(--J)">' + c.J + '</b><small>justificadas</small></div><div class="stat"><b style="color:var(--F)">' + c.F + '</b><small>faltas</small></div></div>' +
        '<div class="bar"><i style="width:' + (tot ? done / tot * 100 : 0) + '%"></i></div><div class="tiny muted center" style="margin-top:4px">' + done + ' de ' + tot + ' registados</div>';
    };
    const draw = () => {
      const box = $('#rl'); if (!box) return;
      const ql = q.toLowerCase();
      box.innerHTML = people().filter(p => !ql || (p.nome + ' ' + (p.funcao || '')).toLowerCase().includes(ql)).map(p => {
        const m = (s.presencas[p.id] || {}).s, obs = (s.presencas[p.id] || {}).obs;
        return '<div class="li" style="cursor:default"><span class="grow"><b class="ell small">' + esc(p.nome) + '</b><span class="tiny muted ell">' + esc(p.funcao || '') + (obs ? ' · ' + esc(obs) : '') + '</span></span><span class="marks">' +
          Object.keys(MARKS).map(k => '<button class="mk ' + k + (m === k ? ' on' : '') + '" data-p="' + p.id + '" data-m="' + k + '" aria-label="' + MARKS[k] + '">' + k + '</button>').join('') + '</span></div>';
      }).join('') || '<div class="empty small">Nenhum participante encontrado.</div>';
      $$('[data-m]', box).forEach(b => {
        b.onclick = () => {
          const pid = b.dataset.p, k = b.dataset.m, cur = s.presencas[pid] || {};
          if (cur.s === k) delete s.presencas[pid]; else s.presencas[pid] = Object.assign(cur, { s: k, at: Date.now() });
          save(); draw(); count();
          if ((k === 'J' || k === 'A') && s.presencas[pid]) askObs(pid);
        };
      });
    };
    const askObs = pid => sheet('<h3>' + esc(person(pid).nome) + '</h3><label class="f">Observação (motivo da justificação, hora de chegada…)</label><input class="in" id="ob" value="' + esc((s.presencas[pid] || {}).obs || '') + '"><div class="row mt"><button class="btn ghost" data-close>Sem observação</button><button class="btn" id="obS">Guardar</button></div>', (el, c) => {
      setTimeout(() => $('#ob', el).focus(), 80);
      $('#obS', el).onclick = () => { if (s.presencas[pid]) s.presencas[pid].obs = $('#ob', el).value.trim(); save(); c(); draw(); };
    });
    count(); draw();
    if ($('#q')) $('#q').oninput = e => { q = e.target.value; draw(); };
    if ($('#allP')) $('#allP').onclick = () => { t.participantes.forEach(pid => { if (!s.presencas[pid]) s.presencas[pid] = { s: 'P', at: Date.now() }; }); save(); draw(); count(); toast('Participantes sem registo marcados como presentes.'); };
    if ($('#rest')) $('#rest').onclick = () => { t.participantes.forEach(pid => { if (!s.presencas[pid]) s.presencas[pid] = { s: 'F', at: Date.now() }; }); save(); draw(); count(); toast('Restantes marcados com falta.'); };
    $('#pdfS').onclick = () => pdfSessao(t, s);
  }

  // ---------- participantes da formação ----------
  function participantsTab(box, t) {
    const ps = t.participantes.map(person).filter(Boolean).sort((a, b) => a.nome.localeCompare(b.nome, 'pt'));
    box.innerHTML = '<div class="sec"><h3>Participantes</h3><span><button id="ef">Funções</button> <button id="ap">+ Adicionar</button></span></div>' + (ps.length ? '<div class="list">' + ps.map(p => {
      const c = personStats(t, p.id);
      return '<button class="li" data-go="#/p/' + p.id + '"><span class="av" style="background:' + colorFor(p.nome) + '">' + esc(p.nome[0]) + '</span><span class="grow"><b class="ell small">' + esc(p.nome) + '</b><span class="tiny muted">' + esc([p.funcao, classeDe(p) ? CLASSES_PL[classeDe(p)] : '', p.oficial ? (p.cargo || 'Oficial') : ''].filter(Boolean).join(' · ')) + (c.n ? ' · ' + (c.P + c.A) + '/' + c.n + ' presenças' : '') + '</span></span>' +
        (c.taxa != null ? '<span class="chip ' + (c.apto ? 'ok' : 'bad') + '">' + c.taxa + '%</span>' : '') + '</button>';
    }).join('') + '</div>' : '<div class="card empty">' + icon('users') + '<p>Adicione os participantes desta formação.</p></div>');
    bind(box);
    $('#ap').onclick = () => addParticipants(t);
    $('#ef').onclick = () => {
      if (!ps.length) return toast('Ainda não há participantes.');
      sheet('<h3>Função de cada inscrito</h3><p class="small muted">Escolha a função de cada pessoa e marque quem é também oficial. <button class="chip gold" id="gf" style="border:0;cursor:pointer">Gerir lista de funções</button></p>' +
        ps.map(p => '<label class="f">' + esc(p.nome) + '</label>' + funcSelect('data-fp="' + p.id + '"', p.funcao) +
          '<div class="row" style="margin-top:6px"><label class="check" style="margin:0;flex:none"><input type="checkbox" data-of="' + p.id + '" ' + (p.oficial ? 'checked' : '') + '><span class="small">Oficial</span></label>' +
          '<input class="in" data-cg="' + p.id + '" placeholder="Cargo (opcional)" value="' + esc(p.cargo || '') + '" style="min-height:38px;padding:7px 10px;' + (p.oficial ? '' : 'display:none') + '"></div>').join('') +
        '<div class="row mt"><button class="btn ghost" data-close>Cancelar</button><button class="btn" id="fS">Guardar</button></div>', (el, c) => {
        $$('[data-of]', el).forEach(c => c.onchange = () => { $('[data-cg="' + c.dataset.of + '"]', el).style.display = c.checked ? '' : 'none'; });
        const guardarOf = () => $$('[data-of]', el).forEach(c => { const p = person(c.dataset.of); if (p) { p.oficial = c.checked; p.cargo = c.checked ? $('[data-cg="' + p.id + '"]', el).value.trim() : ''; } });
        $('#fS', el).onclick = () => { $$('[data-fp]', el).forEach(i => { const p = person(i.dataset.fp); if (p) p.funcao = i.value.trim(); }); guardarOf(); save(); c(); route(); toast('Funções actualizadas.'); };
        $('#gf', el).onclick = () => { $$('[data-fp]', el).forEach(i => { const p = person(i.dataset.fp); if (p) p.funcao = i.value.trim(); }); guardarOf(); save(); c(); manageFunctions(() => $('#ef') && $('#ef').click()); };
      });
    };
  }
  function addParticipants(t) {
    const others = S.people.filter(p => !t.participantes.includes(p.id)).sort((a, b) => a.nome.localeCompare(b.nome, 'pt'));
    sheet('<h3>Adicionar participantes</h3><div class="seg mt"><button data-m="lista" class="on">Da lista de pessoas</button><button data-m="nova">Nova pessoa</button><button data-m="colar">Colar lista</button></div><div id="am" class="mt"></div>', (el, close) => {
      const done = () => { save(); close(); route(); };
      const modes = {
        lista() {
          $('#am', el).innerHTML = others.length ? '<div class="search">' + icon('search') + '<input class="in" id="aq" placeholder="Procurar…"></div><div id="al" class="mt" style="max-height:45vh;overflow:auto"></div><button class="btn block mt" id="aok">Adicionar seleccionados</button>' : '<p class="muted small">Todas as pessoas registadas já estão nesta formação. Use «Nova pessoa» ou «Colar lista».</p>';
          if (!others.length) return;
          const sel = new Set();
          const draw = q => { $('#al', el).innerHTML = others.filter(p => !q || p.nome.toLowerCase().includes(q.toLowerCase())).map(p => '<label class="check"><input type="checkbox" value="' + p.id + '" ' + (sel.has(p.id) ? 'checked' : '') + '><span>' + esc(p.nome) + ' <span class="tiny muted">' + esc(p.funcao || '') + '</span></span></label>').join(''); $$('input', $('#al', el)).forEach(c => c.onchange = () => c.checked ? sel.add(c.value) : sel.delete(c.value)); };
          draw(''); $('#aq', el).oninput = e => draw(e.target.value);
          $('#aok', el).onclick = () => { if (!sel.size) return toast('Seleccione pelo menos uma pessoa.'); t.participantes.push(...sel); done(); toast(sel.size + ' participante(s) adicionado(s).'); };
        },
        nova() {
          $('#am', el).innerHTML = personForm({}) + '<button class="btn block mt" id="aok">Adicionar</button>';
          $('#aok', el).onclick = () => { const p = readPerson(el, {}); if (!p) return; p.id = uid(); S.people.push(p); t.participantes.push(p.id); done(); toast(p.nome + ' adicionado(a).'); };
        },
        colar() {
          $('#am', el).innerHTML = '<p class="small muted">Uma pessoa por linha. Pode acrescentar o telefone a seguir a um ponto e vírgula:<br><i>Maria João; 923 000 000</i></p><textarea class="in" id="pasteList" style="min-height:170px"></textarea><button class="btn block mt" id="aok">Importar</button>';
          $('#aok', el).onclick = () => {
            let n = 0, dup = 0;
            $('#pasteList', el).value.split('\n').map(l => l.trim()).filter(Boolean).forEach(l => {
              const [nome, tel] = l.split(/[;\t]/).map(x => (x || '').trim());
              if (!nome) return;
              let p = S.people.find(x => x.nome.toLowerCase() === nome.toLowerCase());
              if (!p) { p = { id: uid(), nome, tel: tel || '', email: '', grupo: '', funcao: '' }; S.people.push(p); }
              if (t.participantes.includes(p.id)) dup++; else { t.participantes.push(p.id); n++; }
            });
            if (!n && !dup) return toast('Não foram encontrados nomes.');
            done(); toast(n + ' participante(s) adicionado(s)' + (dup ? ', ' + dup + ' já estavam inscritos' : '') + '.');
          };
        }
      };
      $$('[data-m]', el).forEach(b => b.onclick = () => { $$('[data-m]', el).forEach(x => x.classList.toggle('on', x === b)); modes[b.dataset.m](); });
      modes.lista();
    });
  }
  function personForm(p) {
    return '<label class="f">Nome completo</label><input class="in" id="pN" value="' + esc(p.nome || '') + '">' +
      '<div class="g2"><div><label class="f">Telefone</label><input class="in" id="pT" type="tel" value="' + esc(p.tel || '') + '"></div><div><label class="f">E-mail</label><input class="in" id="pE" type="email" value="' + esc(p.email || '') + '"></div>' +
      '<div><label class="f">Função</label>' + funcSelect('id="pF"', p.funcao) + '</div></div>' +
      '<label class="check"><input type="checkbox" id="pO" ' + (p.oficial ? 'checked' : '') + ' onchange="document.getElementById(\'pCg\').style.display=this.checked?\'\':\'none\'"><span>É também oficial</span></label>' +
      '<input class="in" id="pCg" placeholder="Cargo de oficial (opcional, ex.: Secretário da Conferência)" value="' + esc(p.cargo || '') + '" style="' + (p.oficial ? '' : 'display:none') + '">';
  }
  function readPerson(el, p) {
    const nome = $('#pN', el).value.trim();
    if (!nome) { toast('Indique o nome.'); return null; }
    const oficial = $('#pO', el).checked;
    return Object.assign(p, { nome, tel: $('#pT', el).value.trim(), email: $('#pE', el).value.trim(), funcao: $('#pF', el).value.trim(), oficial, cargo: oficial ? $('#pCg', el).value.trim() : '' });
  }

  // ---------- pessoas ----------
  function peopleView(v) {
    let q = '';
    v.innerHTML = '<div class="screen"><div class="row"><h1 class="grow">Pessoas</h1><button class="btn sm gold" id="np">' + icon('plus') + 'Pessoa</button></div><div class="search mt">' + icon('search') + '<input class="in" id="q" placeholder="Procurar por nome ou função…"></div><div id="pl" class="mt"></div></div>';
    const draw = () => {
      const ql = q.toLowerCase();
      const ps = S.people.filter(p => !ql || (p.nome + ' ' + (p.funcao || '') + ' ' + p.tel).toLowerCase().includes(ql)).sort((a, b) => a.nome.localeCompare(b.nome, 'pt'));
      $('#pl').innerHTML = ps.length ? '<div class="list">' + ps.map(p => { const n = S.trainings.filter(t => t.participantes.includes(p.id)).length; return '<button class="li" data-go="#/p/' + p.id + '"><span class="av" style="background:' + colorFor(p.nome) + '">' + esc(p.nome[0]) + '</span><span class="grow"><b class="ell small">' + esc(p.nome) + '</b><span class="tiny muted">' + esc([p.funcao, p.tel].filter(Boolean).join(' · ')) + '</span></span><span class="chip">' + n + ' form.</span></button>'; }).join('') + '</div>'
        : '<div class="card empty">' + icon('users') + '<p>' + (S.people.length ? 'Ninguém corresponde à pesquisa.' : 'Ainda não há pessoas registadas.') + '</p></div>';
      bind($('#pl'));
    };
    $('#q').oninput = e => { q = e.target.value; draw(); };
    $('#np').onclick = () => sheet('<h3>Nova pessoa</h3>' + personForm({}) + '<div class="row mt"><button class="btn ghost" data-close>Cancelar</button><button class="btn" id="ok">Guardar</button></div>', (el, c) => {
      $('#ok', el).onclick = () => { const p = readPerson(el, {}); if (!p) return; p.id = uid(); S.people.push(p); save(); c(); draw(); };
    });
    draw();
  }
  function personView(v, p) {
    const ts = S.trainings.filter(t => t.participantes.includes(p.id));
    v.innerHTML = top(p.nome, [p.funcao, p.oficial ? (p.cargo || 'Oficial') : ''].filter(Boolean).join(' · '), '#/pessoas', '<button class="ib" id="eP" aria-label="Editar">' + icon('edit') + '</button>') + '<div class="screen" style="padding-top:4px">' +
      '<div class="card small">' + (p.tel ? '<div>📞 <a href="tel:' + esc(p.tel.replace(/\s/g, '')) + '">' + esc(p.tel) + '</a></div>' : '') + (p.email ? '<div>✉ ' + esc(p.email) + '</div>' : '') + (!p.tel && !p.email ? '<span class="muted">Sem contactos registados.</span>' : '') + '</div>' +
      '<div class="sec"><h3>Formações</h3></div>' + (ts.length ? ts.map(t => {
        const c = personStats(t, p.id);
        return '<div class="card"><div class="row"><div class="grow"><b>' + esc(t.nome) + '</b><div class="tiny muted">' + esc(t.org || '') + '</div></div>' + (c.taxa != null ? '<span class="chip ' + (c.apto ? 'ok' : 'bad') + '">' + c.taxa + '%</span>' : '<span class="chip">sem registos</span>') + '</div>' +
          (c.n ? '<div class="bar mt"><i style="width:' + c.taxa + '%"></i></div><div class="tiny muted mt">' + c.P + ' presenças · ' + c.A + ' atrasos · ' + c.J + ' justificadas · ' + c.F + ' faltas em ' + c.n + ' sessões' + (c.horas ? ' · ' + c.horas + ' h' : '') + '</div>' : '') +
          '<div class="row mt wrap"><button class="btn ghost sm" data-ficha="' + t.id + '">' + icon('pdf') + 'Ficha PDF</button>' + (c.apto ? '<button class="btn gold sm" data-cert="' + t.id + '">' + icon('award') + 'Certificado</button>' : '') + '<button class="btn ghost sm" data-rm="' + t.id + '">Retirar</button></div></div>';
      }).join('') : '<div class="card muted small">Não está inscrito(a) em nenhuma formação.</div>') +
      '<button class="btn danger block mt2" id="xP">Eliminar pessoa</button></div>';
    bind(v);
    $('#eP').onclick = () => sheet('<h3>Editar pessoa</h3>' + personForm(p) + '<div class="row mt"><button class="btn ghost" data-close>Cancelar</button><button class="btn" id="ok">Guardar</button></div>', (el, c) => {
      $('#ok', el).onclick = () => { if (readPerson(el, p)) { save(); c(); route(); } };
    });
    $$('[data-ficha]', v).forEach(b => b.onclick = () => pdfFicha(training(b.dataset.ficha), p));
    $$('[data-cert]', v).forEach(b => b.onclick = () => pdfCertificado(training(b.dataset.cert), [p]));
    $$('[data-rm]', v).forEach(b => b.onclick = async () => {
      const t = training(b.dataset.rm);
      if (!await confirmBox('Retirar da formação', p.nome + ' deixa de constar em «' + t.nome + '». Os registos de presença desta pessoa nesta formação são apagados.', 'Retirar')) return;
      t.participantes = t.participantes.filter(x => x !== p.id); t.sessoes.forEach(s => delete s.presencas[p.id]); save(); route();
    });
    $('#xP').onclick = async () => {
      if (!await confirmBox('Eliminar pessoa', p.nome + ' será retirado(a) de todas as formações e os seus registos apagados.', 'Eliminar')) return;
      S.trainings.forEach(t => { t.participantes = t.participantes.filter(x => x !== p.id); t.sessoes.forEach(s => delete s.presencas[p.id]); });
      S.people = S.people.filter(x => x !== p); save(); location.hash = '#/pessoas';
    };
  }

  // ---------- relatórios ----------
  function reportsTab(box, t) {
    const done = sessionsDone(t);
    box.innerHTML = '<div class="sec"><h3>Relatórios em PDF</h3></div><div class="list">' +
      '<button class="li" id="r0">' + icon('users') + '<span class="grow"><b class="small">Lista de membros inscritos e função</b><br><span class="tiny muted">Dividida em clérigos e leigos, com resumo</span></span></button>' +
      '<button class="li" id="r1">' + icon('pdf') + '<span class="grow"><b class="small">Relatório completo da formação</b><br><span class="tiny muted">Dados, sessões, mapa de presenças e assiduidade de cada participante</span></span></button>' +
      '<button class="li" id="r2">' + icon('check') + '<span class="grow"><b class="small">Lista de aptos e não aptos</b><br><span class="tiny muted">Segundo a assiduidade mínima de ' + (t.minimo || S.settings.minimo) + '%</span></span></button>' +
      '<button class="li" id="r3">' + icon('cal') + '<span class="grow"><b class="small">Folha de presenças de uma sessão</b><br><span class="tiny muted">Com coluna para assinaturas</span></span></button>' +
      '<button class="li" id="r4">' + icon('users') + '<span class="grow"><b class="small">Folha em branco para assinaturas</b><br><span class="tiny muted">Para imprimir antes da sessão</span></span></button>' +
      '<button class="li" id="r5">' + icon('award') + '<span class="grow"><b class="small">Certificados dos participantes aptos</b><br><span class="tiny muted">Um certificado por página</span></span></button>' +
      '<button class="li" id="r6">' + icon('list') + '<span class="grow"><b class="small">Exportar para Excel (CSV)</b><br><span class="tiny muted">Mapa de presenças em folha de cálculo</span></span></button></div>' +
      (done.length ? '' : '<p class="small muted mt">Ainda não há presenças registadas. Os relatórios ficam mais completos depois da primeira chamada.</p>');
    $('#r0').onclick = () => pdfInscritos(t);
    $('#r1').onclick = () => pdfRelatorio(t);
    $('#r2').onclick = () => pdfAptos(t);
    const pickSess = (cb, all) => {
      const ss = t.sessoes.slice().sort(bySess);
      if (!ss.length) return toast('Crie primeiro uma sessão.');
      sheet('<h3>Escolha a sessão</h3><div class="list mt">' + ss.map(s => '<button class="li" data-s="' + s.id + '"><span class="grow small"><b>' + esc(s.tema || 'Sessão') + '</b><br><span class="tiny muted">' + fmtD(s.data) + '</span></span></button>').join('') + '</div>', (el, c) => {
        $$('[data-s]', el).forEach(b => b.onclick = () => { c(); cb(t.sessoes.find(x => x.id === b.dataset.s)); });
      });
      void all;
    };
    $('#r3').onclick = () => pickSess(s => pdfSessao(t, s));
    $('#r4').onclick = () => pickSess(s => pdfSessao(t, s, true));
    $('#r5').onclick = () => { const ap = t.participantes.map(person).filter(p => p && personStats(t, p.id).apto); if (!ap.length) return toast('Ainda não há participantes aptos.'); pdfCertificado(t, ap); };
    $('#r6').onclick = () => csv(t);
  }

  // ---------- logótipo para os PDF ----------
  let LOGO = null;
  async function loadLogo() {
    LOGO = null;
    const l = S.settings.logo;
    if (!l) return;
    if (l.startsWith('data:')) { LOGO = l; return; }
    try {
      const b = await (await fetch('img/logo-igreja.png')).blob();
      LOGO = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(b); });
    } catch (e) { LOGO = null; }
  }
  loadLogo();
  const funcList = () => S.settings.funcoes || [];
  const CLASSES = ['Clérigo', 'Leigo'];
  const CLASSES_PL = { 'Clérigo': 'Clérigos', 'Leigo': 'Leigos' };
  function classeDe(p) {
    if (!p.funcao) return null;
    const m = S.settings.funcClasse || {};
    const k = Object.keys(m).find(f => f.toLowerCase() === p.funcao.toLowerCase());
    return k ? m[k] : null;
  }
  function funcSelect(attr, cur) {
    const list = funcList().slice();
    if (cur && !list.some(f => f.toLowerCase() === cur.toLowerCase())) list.push(cur);
    return '<select class="in" ' + attr + '><option value="">— sem função —</option>' + list.map(f => '<option ' + (cur && f.toLowerCase() === cur.toLowerCase() ? 'selected' : '') + '>' + esc(f) + '</option>').join('') + '</select>';
  }
  function manageFunctions(after) {
    sheet('<h3>Lista de funções</h3><p class="small muted">Acrescente, retire, mude o nome ou a ordem. Toque na etiqueta Clérigos/Leigos para mudar a classe da função. A ordem é usada na lista de inscritos.</p><div id="fl" class="list mt"></div>' +
      '<div class="row mt"><input class="in" id="fn" placeholder="Nova função (ex.: Presbítero)"><select class="in" id="fc" style="flex:none;width:auto"><option value="Leigo">Leigos</option><option value="Clérigo">Clérigos</option></select></div><button class="btn sm block mt" id="fa">Acrescentar função</button>' +
      '<button class="btn block mt" data-close>Concluído</button>', (el, close) => {
      const draw = () => {
        const fs = funcList();
        $('#fl', el).innerHTML = fs.length ? fs.map((f, i) => {
          const n = S.people.filter(p => (p.funcao || '').toLowerCase() === f.toLowerCase()).length;
          const cl = (S.settings.funcClasse || {})[f] || 'Leigo';
          return '<div class="li" style="cursor:default;flex-wrap:wrap"><span class="grow small"><b>' + esc(f) + '</b><br><span class="tiny muted">' + n + (n === 1 ? ' pessoa' : ' pessoas') + '</span></span>' +
            '<button class="chip ' + (cl === 'Clérigo' ? 'gold' : 'ok') + '" data-cl="' + i + '" style="border:0;cursor:pointer" aria-label="Mudar classe">' + CLASSES_PL[cl] + ' ⇄</button>' +
            '<button class="btn ghost sm" data-up="' + i + '" aria-label="Subir" ' + (i ? '' : 'disabled') + '>↑</button><button class="btn ghost sm" data-rn="' + i + '">Mudar</button><button class="btn danger sm" data-rm="' + i + '">Retirar</button></div>';
        }).join('') : '<div class="empty small">Ainda não há funções.</div>';
        $$('[data-cl]', el).forEach(b => b.onclick = () => { const f = S.settings.funcoes[+b.dataset.cl]; S.settings.funcClasse = S.settings.funcClasse || {}; S.settings.funcClasse[f] = ((S.settings.funcClasse[f] || 'Leigo') === 'Clérigo') ? 'Leigo' : 'Clérigo'; save(); draw(); });
        $$('[data-up]', el).forEach(b => b.onclick = () => { const i = +b.dataset.up; const a = S.settings.funcoes; [a[i - 1], a[i]] = [a[i], a[i - 1]]; save(); draw(); });
        $$('[data-rn]', el).forEach(b => b.onclick = () => {
          const i = +b.dataset.rn, old = S.settings.funcoes[i];
          sheet('<h3>Mudar o nome</h3><input class="in" id="nn" value="' + esc(old) + '"><div class="row mt"><button class="btn ghost" data-close>Cancelar</button><button class="btn" id="nk">Guardar</button></div>', (e2, c2) => {
            $('#nk', e2).onclick = () => {
              const nv = $('#nn', e2).value.trim();
              if (!nv) return toast('Escreva o nome da função.');
              if (funcList().some((f, k) => k !== i && f.toLowerCase() === nv.toLowerCase())) return toast('Essa função já existe.');
              S.settings.funcoes[i] = nv;
              if (S.settings.funcClasse) { S.settings.funcClasse[nv] = S.settings.funcClasse[old] || 'Leigo'; delete S.settings.funcClasse[old]; }
              S.people.forEach(p => { if ((p.funcao || '').toLowerCase() === old.toLowerCase()) p.funcao = nv; });
              save(); c2(); draw(); toast('Nome alterado também nas pessoas com esta função.');
            };
          });
        });
        $$('[data-rm]', el).forEach(b => b.onclick = async () => {
          const i = +b.dataset.rm, f = S.settings.funcoes[i];
          const n = S.people.filter(p => (p.funcao || '').toLowerCase() === f.toLowerCase()).length;
          if (!await confirmBox('Retirar função', 'A função «' + f + '» sai da lista.' + (n ? ' As ' + n + ' pessoa(s) que a têm ficam sem função.' : ''), 'Retirar')) return;
          S.settings.funcoes.splice(i, 1);
          if (S.settings.funcClasse) delete S.settings.funcClasse[f];
          S.people.forEach(p => { if ((p.funcao || '').toLowerCase() === f.toLowerCase()) p.funcao = ''; });
          save(); draw();
        });
      };
      $('#fa', el).onclick = () => {
        const nv = $('#fn', el).value.trim();
        if (!nv) return toast('Escreva o nome da função.');
        if (funcList().some(f => f.toLowerCase() === nv.toLowerCase())) return toast('Essa função já existe.');
        S.settings.funcoes.push(nv); S.settings.funcClasse = S.settings.funcClasse || {}; S.settings.funcClasse[nv] = $('#fc', el).value; save(); $('#fn', el).value = ''; draw();
      };
      draw();
      const obs = new MutationObserver(() => { if (!document.body.contains(el)) { obs.disconnect(); after && after(); } });
      obs.observe(document.body, { childList: true });
    });
  }
  function orgLines(t) {
    return [S.settings.org, S.settings.org2, t && t.promotor].filter(Boolean);
  }

  // ---------- PDF ----------
  const pdfSafe = s => String(s == null ? '' : s).replace(/[—–]/g, '-').replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/[^\x00-\xFF€…]/g, '');
  function newDoc(orient) {
    const { jsPDF } = window.jspdf;
    return new jsPDF({ orientation: orient || 'portrait', unit: 'mm', format: 'a4' });
  }
  function header(doc, title, t) {
    const W = doc.internal.pageSize.getWidth();
    const lines = orgLines(t);
    let y = 14;
    if (LOGO) doc.addImage(LOGO, 'PNG', 14, 9, 22, 22);
    doc.setTextColor(31, 58, 95);
    lines.forEach((ln, i) => {
      doc.setFont('helvetica', 'bold'); doc.setFontSize(i === 0 ? 13 : i === 1 ? 10.5 : 9);
      const parts = doc.splitTextToSize(pdfSafe(i === 2 ? ln.toUpperCase() : ln), W - 90);
      parts.forEach(pt => { doc.text(pt, W / 2, y, { align: 'center' }); y += i === 0 ? 5.6 : 4.6; });
    });
    y = Math.max(y, 33);
    doc.setDrawColor(201, 151, 59); doc.setLineWidth(0.8); doc.line(14, y, W - 14, y);
    doc.setDrawColor(31, 58, 95); doc.setLineWidth(0.3); doc.line(14, y + 1.2, W - 14, y + 1.2);
    y += 9;
    doc.setTextColor(23, 38, 59); doc.setFont('helvetica', 'bold'); doc.setFontSize(14);
    doc.text(pdfSafe(title.toUpperCase()), W / 2, y, { align: 'center' });
    y += 6;
    doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.setTextColor(80, 90, 105);
    doc.text(pdfSafe('Formação: «' + t.nome + '»'), W / 2, y, { align: 'center' });
    doc.setTextColor(23, 38, 59);
    return y + 9;
  }
  function footer(doc) {
    const n = doc.getNumberOfPages(), W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight();
    for (let i = 1; i <= n; i++) {
      doc.setPage(i); doc.setFontSize(7.5); doc.setTextColor(124, 135, 153);
      doc.text(pdfSafe('Gerado pela app Presenças em ' + new Date().toLocaleString('pt-PT') + (S.settings.responsavel ? '  |  Responsável: ' + S.settings.responsavel : '')), 14, H - 7);
      doc.text('Página ' + i + ' de ' + n, W - 14, H - 7, { align: 'right' });
    }
  }
  function info(doc, y, pairs) {
    doc.setFontSize(9.5);
    pairs.filter(p => p[1]).forEach(([k, v]) => { doc.setFont('helvetica', 'bold'); doc.text(pdfSafe(k + ':'), 14, y); doc.setFont('helvetica', 'normal'); doc.text(pdfSafe(String(v)), 50, y); y += 5.5; });
    return y + 2;
  }
  const tableStyle = { styles: { fontSize: 8.5, cellPadding: 1.8, lineColor: [227, 230, 237], lineWidth: 0.2 }, headStyles: { fillColor: [31, 58, 95], textColor: 255, fontStyle: 'bold' }, alternateRowStyles: { fillColor: [246, 247, 250] }, margin: { left: 14, right: 14, bottom: 14 } };
  const markColor = { P: [46, 158, 106], F: [214, 69, 69], J: [217, 154, 30], A: [58, 123, 213] };
  async function out(doc, name) {
    footer(doc);
    const file = name.replace(/[^\p{L}\p{N} _-]+/gu, '').replace(/\s+/g, '-').slice(0, 80) + '.pdf';
    await saveFile(file, doc.output('blob'), 'application/pdf');
  }
  async function saveFile(name, blob, mime) {
    if (window.AndroidBridge && AndroidBridge.save) {
      const b64 = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(String(fr.result).split(',')[1]); fr.readAsDataURL(blob); });
      AndroidBridge.save(name, b64, mime); return;
    }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500); toast('Ficheiro criado: ' + name);
  }
  function pdfSessao(t, s, blank) {
    const doc = newDoc();
    let y = header(doc, blank ? 'Folha de presenças (assinaturas)' : 'Folha de presenças', t);
    y = info(doc, y, [['Sessão', s.tema || '-'], ['Data', fmtD(s.data) + (s.hora ? ', ' + s.hora : '')], ['Formador', s.formador], ['Local', t.local], ['Duração', s.duracao ? s.duracao + ' h' : '']]);
    const ps = t.participantes.map(person).filter(Boolean).sort((a, b) => a.nome.localeCompare(b.nome, 'pt'));
    const body = ps.map((p, i) => blank ? [i + 1, p.nome, p.funcao || '', ''] : [i + 1, p.nome, p.funcao || '', MARKS[(s.presencas[p.id] || {}).s] || 'Por registar', (s.presencas[p.id] || {}).obs || '', '']);
    doc.autoTable(Object.assign({}, tableStyle, {
      startY: y, head: [blank ? ['N.º', 'Nome', 'Função', 'Assinatura'] : ['N.º', 'Nome', 'Função', 'Estado', 'Observação', 'Assinatura']], body,
      columnStyles: blank ? { 0: { cellWidth: 10 }, 3: { cellWidth: 60, minCellHeight: 9 } } : { 0: { cellWidth: 10 }, 3: { cellWidth: 26 }, 5: { cellWidth: 38, minCellHeight: 8 } },
      didParseCell: d => { if (!blank && d.section === 'body' && d.column.index === 3) { const k = (s.presencas[ps[d.row.index].id] || {}).s; if (k) { d.cell.styles.textColor = markColor[k]; d.cell.styles.fontStyle = 'bold'; } } }
    }));
    if (!blank) {
      const c = sessStats(s, t);
      let yy = doc.lastAutoTable.finalY + 8;
      doc.setFontSize(10); doc.setFont('helvetica', 'bold');
      doc.text(pdfSafe('Resumo: ' + c.P + ' presentes, ' + c.A + ' atrasos, ' + c.J + ' faltas justificadas, ' + c.F + ' faltas (total ' + ps.length + ').'), 14, yy);
      yy += 16; doc.setFont('helvetica', 'normal'); doc.setFontSize(9);
      doc.line(14, yy, 84, yy); doc.text('O(A) Formador(a)', 14, yy + 5); doc.line(120, yy, 196, yy); doc.text(pdfSafe('O(A) Responsável'), 120, yy + 5);
    }
    out(doc, (blank ? 'Assinaturas ' : 'Presencas ') + (s.tema || 'Sessao') + ' ' + s.data);
  }
  function pdfRelatorio(t) {
    const doc = newDoc('landscape');
    let y = header(doc, 'Relatório de assiduidade', t);
    const st = trainingStats(t);
    y = info(doc, y, [['Formação', t.nome], ['Tipo', t.tipo], ['Período', [fmtD(t.inicio), fmtD(t.fim)].filter(Boolean).join(' a ')], ['Local', t.local], ['Formador(es)', t.formadores], ['Carga horária', t.carga ? t.carga + ' h' : ''],
      ['Resumo', st.inscritos + ' inscritos, ' + st.feitas + ' sessões realizadas, assiduidade média ' + (st.media != null ? st.media + '%' : '-') + ', ' + st.aptos + ' aptos (mínimo ' + (t.minimo || S.settings.minimo) + '%)']]);
    const done = sessionsDone(t);
    const ps = t.participantes.map(person).filter(Boolean).sort((a, b) => a.nome.localeCompare(b.nome, 'pt'));
    const head = ['N.º', 'Nome'].concat(done.map(s => s.data.slice(8, 10) + '/' + s.data.slice(5, 7))).concat(['P', 'A', 'J', 'F', '%', 'Situação']);
    const body = ps.map((p, i) => { const c = personStats(t, p.id); return [i + 1, p.nome].concat(done.map(s => (s.presencas[p.id] || {}).s || 'F')).concat([c.P, c.A, c.J, c.F, c.taxa != null ? c.taxa + '%' : '-', c.apto ? 'Apto' : 'Não apto']); });
    const nCols = head.length;
    doc.autoTable(Object.assign({}, tableStyle, {
      startY: y, head: [head], body, styles: Object.assign({}, tableStyle.styles, { fontSize: done.length > 14 ? 6.5 : 8, halign: 'center' }),
      columnStyles: { 0: { cellWidth: 9 }, 1: { halign: 'left', cellWidth: done.length > 14 ? 42 : 60 } },
      didParseCell: d => {
        if (d.section !== 'body') return;
        const ci = d.column.index;
        if (ci >= 2 && ci < 2 + done.length) { const k = d.cell.raw; d.cell.styles.textColor = markColor[k] || [23, 38, 59]; d.cell.styles.fontStyle = 'bold'; }
        if (ci === nCols - 1) d.cell.styles.textColor = d.cell.raw === 'Apto' ? markColor.P : markColor.F;
      }
    }));
    let yy = doc.lastAutoTable.finalY + 6;
    doc.setFontSize(8); doc.setTextColor(124, 135, 153);
    doc.text(pdfSafe('Legenda: P = Presente, A = Atraso, J = Falta justificada, F = Falta. A assiduidade conta presenças e atrasos' + (S.settings.justCount ? ' e faltas justificadas' : '') + '.'), 14, yy);
    if (done.length) {
      doc.autoTable(Object.assign({}, tableStyle, {
        startY: yy + 6, head: [['Sessão', 'Data', 'Hora', 'Formador', 'Presentes', 'Atrasos', 'Justif.', 'Faltas']],
        body: done.map(s => { const c = sessStats(s, t); return [s.tema || 'Sessão', fmtD(s.data), s.hora || '', s.formador || '', c.P, c.A, c.J, t.participantes.length - c.P - c.A - c.J]; })
      }));
    }
    out(doc, 'Relatorio ' + t.nome);
  }
  const FUNC_ORDER = ['bispo', 'superintendente', 'reverendo', 'pastor', 'evangelista', 'diácono', 'líder', 'presbítero', 'missionário', 'professor', 'membro'];
  function funcRank(p) { const f = (p.funcao || '').toLowerCase(); if (!f) return 999; const i = funcList().findIndex(x => x.toLowerCase() === f); return i < 0 ? 500 : i; }
  function pdfInscritos(t) {
    const doc = newDoc();
    let y = header(doc, 'Lista de membros inscritos', t);
    y = info(doc, y, [['Período', [fmtD(t.inicio), fmtD(t.fim)].filter(Boolean).join(' a ')], ['Local', t.local], ['Formador(es)', t.formadores], ['Total de inscritos', t.participantes.length]]);
    const ps = t.participantes.map(person).filter(Boolean).sort((a, b) => funcRank(a) - funcRank(b) || a.nome.localeCompare(b.nome, 'pt'));
    const grupos = [['Clérigos', ps.filter(p => classeDe(p) === 'Clérigo')], ['Leigos', ps.filter(p => classeDe(p) === 'Leigo')], ['Sem função indicada', ps.filter(p => !classeDe(p))]].filter(g => g[1].length);
    let n = 0;
    grupos.forEach(([titulo, lista]) => {
      if (y > 255) { doc.addPage(); y = 20; }
      doc.setFillColor(201, 151, 59); doc.rect(14, y, 182, 7, 'F');
      doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold'); doc.setFontSize(10.5);
      doc.text(pdfSafe(titulo.toUpperCase() + ' (' + lista.length + ')'), 17, y + 5);
      doc.setTextColor(23, 38, 59);
      doc.autoTable(Object.assign({}, tableStyle, { startY: y + 7, head: [['N.º', 'Nome', 'Função', 'Oficial / cargo', 'Contacto']],
        body: lista.map(p => [++n, p.nome, p.funcao || '-', p.oficial ? (p.cargo || 'Sim') : '', p.tel || '']), columnStyles: { 0: { cellWidth: 11, halign: 'center' }, 1: { cellWidth: 70 }, 2: { cellWidth: 32 }, 3: { cellWidth: 42 } } }));
      y = doc.lastAutoTable.finalY + 6;
    });
    const cont = {};
    ps.forEach(p => { const f = p.funcao || 'Sem função indicada'; cont[f] = (cont[f] || 0) + 1; });
    let yy = y + 2;
    if (yy > 250) { doc.addPage(); yy = 20; }
    doc.setFontSize(9.5); doc.setFont('helvetica', 'bold'); doc.text('Resumo por classe:', 14, yy); doc.setFont('helvetica', 'normal');
    doc.text(pdfSafe(grupos.map(([g, l]) => g + ': ' + l.length).join('   |   ') + '   |   Total: ' + ps.length), 52, yy);
    const ofs = ps.filter(p => p.oficial);
    if (ofs.length) {
      yy += 6; doc.setFont('helvetica', 'bold'); doc.text('Oficiais:', 14, yy); doc.setFont('helvetica', 'normal');
      doc.text(pdfSafe(ofs.length + ' (' + ofs.filter(p => classeDe(p) === 'Clérigo').length + ' clérigos, ' + ofs.filter(p => classeDe(p) === 'Leigo').length + ' leigos' + (ofs.some(p => !classeDe(p)) ? ', ' + ofs.filter(p => !classeDe(p)).length + ' sem função' : '') + ')'), 52, yy);
    }
    yy += 6; doc.setFont('helvetica', 'bold'); doc.text('Resumo por função:', 14, yy); doc.setFont('helvetica', 'normal');
    doc.text(doc.splitTextToSize(pdfSafe(Object.entries(cont).map(([f, k]) => f + ': ' + k).join('   |   ')), 144), 52, yy);
    yy += 22; doc.line(120, yy, 196, yy); doc.setFontSize(9); doc.text(pdfSafe(S.settings.responsavel || 'O(A) Responsável'), 158, yy + 5, { align: 'center' });
    out(doc, 'Inscritos ' + t.nome);
  }
  function pdfAptos(t) {
    const doc = newDoc();
    let y = header(doc, 'Lista de aptos', t);
    const min = t.minimo || S.settings.minimo;
    y = info(doc, y, [['Critério', 'Assiduidade igual ou superior a ' + min + '%'], ['Sessões realizadas', sessionsDone(t).length]]);
    const rows = t.participantes.map(person).filter(Boolean).map(p => ({ p, c: personStats(t, p.id) })).sort((a, b) => a.p.nome.localeCompare(b.p.nome, 'pt'));
    [['Aptos', rows.filter(r => r.c.apto)], ['Não aptos', rows.filter(r => !r.c.apto)]].forEach(([title, list]) => {
      doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.text(pdfSafe(title + ' (' + list.length + ')'), 14, y + 4);
      doc.autoTable(Object.assign({}, tableStyle, { startY: y + 7, head: [['N.º', 'Nome', 'Função', 'Presenças', 'Assiduidade']], body: list.map((r, i) => [i + 1, r.p.nome, r.p.funcao || '', (r.c.P + r.c.A) + '/' + r.c.n, r.c.taxa != null ? r.c.taxa + '%' : '-']) }));
      y = doc.lastAutoTable.finalY + 8;
    });
    out(doc, 'Aptos ' + t.nome);
  }
  function pdfFicha(t, p) {
    const doc = newDoc();
    let y = header(doc, 'Ficha individual de assiduidade', t);
    const c = personStats(t, p.id);
    y = info(doc, y, [['Nome', p.nome], ['Função', p.funcao], ['Oficial', p.oficial ? (p.cargo || 'Sim') : ''], ['Telefone', p.tel], ['Assiduidade', c.taxa != null ? c.taxa + '% (' + (c.apto ? 'apto' : 'não apto') + ')' : 'sem registos'], ['Horas frequentadas', c.horas ? c.horas + ' h' : '']]);
    const done = sessionsDone(t);
    doc.autoTable(Object.assign({}, tableStyle, { startY: y, head: [['Data', 'Sessão', 'Estado', 'Observação']],
      body: done.map(s => [fmtD(s.data), s.tema || 'Sessão', MARKS[(s.presencas[p.id] || {}).s || 'F'], (s.presencas[p.id] || {}).obs || '']),
      didParseCell: d => { if (d.section === 'body' && d.column.index === 2) { const k = (done[d.row.index].presencas[p.id] || {}).s || 'F'; d.cell.styles.textColor = markColor[k]; d.cell.styles.fontStyle = 'bold'; } } }));
    out(doc, 'Ficha ' + p.nome);
  }
  function pdfCertificado(t, people) {
    const doc = newDoc('landscape');
    const W = 297, H = 210;
    people.forEach((p, i) => {
      if (i) doc.addPage();
      const c = personStats(t, p.id);
      doc.setDrawColor(201, 151, 59); doc.setLineWidth(1.6); doc.rect(10, 10, W - 20, H - 20); doc.setLineWidth(0.4); doc.rect(14, 14, W - 28, H - 28);
      if (LOGO) doc.addImage(LOGO, 'PNG', W / 2 - 10, 18, 20, 20);
      doc.setTextColor(31, 58, 95); doc.setFont('helvetica', 'bold');
      let cy = LOGO ? 44 : 30;
      orgLines(t).forEach((ln, k) => { doc.setFontSize(k === 0 ? 12 : k === 1 ? 10 : 8.5); doc.splitTextToSize(pdfSafe(ln.toUpperCase()), 220).forEach(pt => { doc.text(pt, W / 2, cy, { align: 'center' }); cy += 4.6; }); });
      const ty = Math.max(62, cy + 12);
      doc.setFontSize(30); doc.text('CERTIFICADO', W / 2, ty, { align: 'center' });
      doc.setFontSize(13); doc.setFont('helvetica', 'normal'); doc.setTextColor(60, 70, 85); doc.text('de participação', W / 2, ty + 9, { align: 'center' });
      doc.setFontSize(12); doc.text('Certifica-se que', W / 2, ty + 24, { align: 'center' });
      doc.setFont('helvetica', 'bold'); doc.setFontSize(24); doc.setTextColor(23, 38, 59); doc.text(pdfSafe(p.nome), W / 2, ty + 37, { align: 'center' });
      doc.setFont('helvetica', 'normal'); doc.setFontSize(12); doc.setTextColor(60, 70, 85);
      const per = t.inicio && t.fim ? ', realizada de ' + fmtD(t.inicio) + ' a ' + fmtD(t.fim) : t.inicio ? ', iniciada a ' + fmtD(t.inicio) : '';
      const txt = 'participou na formação «' + t.nome + '»' + per + (t.local ? ', em ' + t.local : '') + ', com uma assiduidade de ' + c.taxa + '%' + (t.carga ? ' e carga horária de ' + t.carga + ' horas' : '') + '.';
      doc.text(doc.splitTextToSize(pdfSafe(txt), 210), W / 2, ty + 50, { align: 'center' });
      doc.setFontSize(10); doc.text(pdfSafe(new Date().toLocaleDateString('pt-PT', { day: 'numeric', month: 'long', year: 'numeric' })), W / 2, ty + 72, { align: 'center' });
      doc.line(40, 172, 120, 172); doc.line(177, 172, 257, 172);
      doc.text(pdfSafe(t.formadores ? t.formadores : 'O(A) Formador(a)'), 80, 178, { align: 'center' });
      doc.text(pdfSafe(S.settings.responsavel || 'O(A) Responsável'), 217, 178, { align: 'center' });
    });
    const { jsPDF } = window.jspdf; void jsPDF;
    // certificados não levam rodapé técnico
    const file = ('Certificado' + (people.length > 1 ? 's ' + t.nome : ' ' + people[0].nome)).replace(/[^\p{L}\p{N} _-]+/gu, '').replace(/\s+/g, '-') + '.pdf';
    saveFile(file, doc.output('blob'), 'application/pdf');
  }
  function csv(t) {
    const done = sessionsDone(t);
    const q = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    const rows = [['Nome', 'Função', 'Oficial / cargo', 'Telefone'].concat(done.map(s => fmtD(s.data) + ' ' + (s.tema || ''))).concat(['Presenças', 'Atrasos', 'Justificadas', 'Faltas', 'Assiduidade %', 'Situação'])];
    t.participantes.map(person).filter(Boolean).sort((a, b) => a.nome.localeCompare(b.nome, 'pt')).forEach(p => {
      const c = personStats(t, p.id);
      rows.push([p.nome, p.funcao, p.oficial ? (p.cargo || 'Sim') : '', p.tel].concat(done.map(s => (s.presencas[p.id] || {}).s || 'F')).concat([c.P, c.A, c.J, c.F, c.taxa, c.apto ? 'Apto' : 'Não apto']));
    });
    const text = '﻿' + rows.map(r => r.map(q).join(';')).join('\r\n');
    saveFile(('Presencas ' + t.nome).replace(/[^\p{L}\p{N} _-]+/gu, '').replace(/\s+/g, '-') + '.csv', new Blob([text], { type: 'text/csv' }), 'text/csv');
  }

  // ---------- definições ----------
  function settingsView(v) {
    const st = S.settings;
    v.innerHTML = '<div class="screen"><h1>Definições</h1><div class="card mt">' +
      '<label class="f" style="margin-top:0">Cabeçalho, 1.ª linha (organização / igreja)</label><input class="in" id="o" value="' + esc(st.org) + '">' +
      '<label class="f">Cabeçalho, 2.ª linha</label><input class="in" id="o2" value="' + esc(st.org2 || '') + '">' +
      '<label class="f">Logótipo dos documentos</label><div class="row"><span id="lgPrev" style="width:56px;height:56px;border-radius:12px;border:1px solid var(--line);display:grid;place-items:center;overflow:hidden;flex:none"></span><button class="btn ghost sm" id="lgCh">Escolher imagem</button><button class="btn ghost sm" id="lgRm">Sem logótipo</button></div><input type="file" id="lgF" accept="image/*" hidden>' +
      '<label class="f">Responsável (assina relatórios e certificados)</label><input class="in" id="r" value="' + esc(st.responsavel) + '">' +
      '<label class="f">Assiduidade mínima predefinida (%)</label><input class="in" id="m" type="number" min="0" max="100" value="' + esc(st.minimo) + '">' +
      '<label class="check"><input type="checkbox" id="j" ' + (st.justCount ? 'checked' : '') + '><span>Contar as faltas justificadas como presença no cálculo da assiduidade</span></label>' +
      '<label class="f">Tema</label><div class="seg"><button data-t="light" class="' + (st.theme !== 'dark' ? 'on' : '') + '">Claro</button><button data-t="dark" class="' + (st.theme === 'dark' ? 'on' : '') + '">Escuro</button></div>' +
      '<button class="btn block mt" id="sv">Guardar</button></div>' +
      '<div class="sec"><h3>Funções</h3></div><div class="list"><button class="li" id="gfu">' + icon('users') + '<span class="grow small">Gerir lista de funções<br><span class="tiny muted">' + esc(funcList().join(', ') || 'sem funções') + '</span></span></button></div>' +
      '<div class="sec"><h3>Cópia de segurança</h3></div><div class="list"><button class="li" id="ex">' + icon('pdf') + '<span class="grow small">Exportar todos os dados (ficheiro .json)</span></button><button class="li" id="im">' + icon('plus') + '<span class="grow small">Restaurar a partir de uma cópia</span></button><button class="li" id="wp" style="color:var(--F)">' + icon('edit') + '<span class="grow small">Apagar todos os dados</span></button></div>' +
      '<input type="file" id="imf" accept=".json,application/json" hidden><p class="tiny muted center mt2">Presenças · versão 1.0 · os dados ficam guardados apenas neste telemóvel.<br>Faça cópias de segurança regularmente.</p></div>';
    const prev = () => { $('#lgPrev').innerHTML = st.logo ? '<img src="' + (st.logo.startsWith('data:') ? st.logo : 'img/logo-igreja.png') + '" style="width:100%;height:100%;object-fit:contain">' : '<span class="tiny muted">nenhum</span>'; };
    prev();
    $('#lgCh').onclick = () => $('#lgF').click();
    $('#lgRm').onclick = () => { st.logo = ''; save(); loadLogo(); prev(); toast('Os documentos passam a sair sem logótipo.'); };
    $('#lgF').onchange = e => {
      const f = e.target.files[0]; if (!f) return;
      const img = new Image(); const url = URL.createObjectURL(f);
      img.onload = () => { const c = document.createElement('canvas'); const sz = 300, sc = Math.min(sz / img.width, sz / img.height); c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); st.logo = c.toDataURL('image/png'); URL.revokeObjectURL(url); save(); loadLogo(); prev(); toast('Logótipo actualizado.'); };
      img.onerror = () => toast('Não foi possível abrir a imagem.');
      img.src = url;
    };
    $('#sv').onclick = () => { st.org = $('#o').value.trim(); st.org2 = $('#o2').value.trim(); st.responsavel = $('#r').value.trim(); st.minimo = Math.max(0, Math.min(100, +$('#m').value || 0)); st.justCount = $('#j').checked; save(); toast('Definições guardadas.'); };
    $$('[data-t]', v).forEach(b => b.onclick = () => { st.theme = b.dataset.t; save(); route(); });
    $('#gfu').onclick = () => manageFunctions(() => route());
    $('#ex').onclick = () => saveFile('presencas-copia-' + today() + '.json', new Blob([JSON.stringify({ app: 'Presencas', version: 1, data: S })], { type: 'application/json' }), 'application/json');
    $('#im').onclick = () => $('#imf').click();
    $('#imf').onchange = async e => {
      const f = e.target.files[0]; if (!f) return;
      try {
        const o = JSON.parse(await f.text());
        if (o.app !== 'Presencas' || !o.data || !o.data.trainings) throw new Error();
        if (!await confirmBox('Restaurar cópia', 'Os dados actuais serão substituídos pelos da cópia de segurança.', 'Restaurar')) return;
        S = o.data; save(); toast('Cópia restaurada.'); location.hash = '#/'; route();
      } catch (err) { toast('Ficheiro de cópia inválido.'); }
    };
    $('#wp').onclick = async () => { if (await confirmBox('Apagar tudo', 'Todas as formações, pessoas e presenças serão apagadas deste telemóvel.', 'Apagar tudo')) { localStorage.removeItem(KEY); S = load(); route(); toast('Dados apagados.'); } };
  }

  window.addEventListener('hashchange', route);
  document.addEventListener('DOMContentLoaded', route);
  window.__presencas = { get state() { return S; }, personStats, trainingStats };
})();

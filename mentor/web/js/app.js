/* MENTOR IA — aplicação: navegação, início, biblioteca, nova aula, perfis e definições */
(function (root) {
  'use strict';
  const LEVELS = ['Ensino Primário', 'Ensino Secundário — 1.º ciclo', 'Ensino Secundário — 2.º ciclo', 'Ensino Técnico-Profissional', 'Ensino Superior', 'Pós-graduação', 'Formação Profissional'];
  const GOALS = ['Compreender a matéria', 'Preparar um teste ou exame', 'Rever matéria já estudada', 'Resolver exercícios', 'Preparar uma apresentação'];

  const App = root.App = {
    account: null, profile: null, profiles: [], index: [], lessonCache: {}, LEVELS, GOALS,
    session: null,

    async init() {
      await Store.open();
      this.account = await Store.get('account', null);
      this.profiles = await Store.get('profiles', []);
      this.applySettings();
      window.addEventListener('hashchange', () => this.route());
      window.addEventListener('online', () => { document.body.classList.remove('offline'); AI.flush().then(n => n && UI.toast(n + ' resultado(s) sincronizado(s) com o servidor.')); });
      window.addEventListener('offline', () => document.body.classList.add('offline'));
      if (!navigator.onLine) document.body.classList.add('offline');
      document.addEventListener('visibilitychange', () => { if (document.hidden) this.endSession(); else this.resumeSession(); });
      document.addEventListener('click', e => {
        const r = e.target.closest('[data-ref]');
        if (r && this.current && this.current.lesson) { e.preventDefault(); e.stopPropagation(); Modules.showSource(this.current.lesson, r.dataset.ref); }
      }, true);
      root.voltar = () => this.back();
      const lastPid = await Store.get('lastProfile', null);
      if (!this.account || !this.profiles.length) { this.hideSplash(); return this.onboarding(); }
      const p = this.profiles.find(x => x.id === lastPid) || this.profiles[0];
      if (p.pinHash) { this.hideSplash(); return this.chooseProfile(); }
      await this.useProfile(p);
      this.hideSplash();
    },
    hideSplash() { const s = $('#splash'); if (s) { s.style.opacity = 0; setTimeout(() => s.remove(), 500); } },
    applySettings() {
      const st = (this.account && this.account.settings) || {};
      const prefDark = root.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches;
      const theme = st.theme === 'dark' || (st.theme !== 'light' && prefDark) ? 'dark' : 'light';
      document.documentElement.dataset.theme = theme;
      document.documentElement.style.setProperty('--fs', st.fontScale || 1);
      const meta = $('meta[name=theme-color]'); if (meta) meta.content = theme === 'dark' ? '#0A1124' : '#F3F5FA';
    },
    async saveAccount() { await Store.set('account', this.account); this.applySettings(); },
    async saveProfiles() { await Store.set('profiles', this.profiles); },

    async useProfile(p) {
      this.endSession();
      this.profile = p; this.lessonCache = {};
      await Store.set('lastProfile', p.id);
      this.index = await Store.pget('lessons', []);
      if (!location.hash || location.hash === '#/' || location.hash.startsWith('#/onboarding')) location.hash = '#/inicio';
      else this.route();
      AI.flush();
    },

    // ---------- dados das aulas ----------
    async getLesson(id) {
      if (this.lessonCache[id]) return this.lessonCache[id];
      const l = await Store.pget('lesson:' + id, null);
      if (l) this.lessonCache[id] = l;
      return l;
    },
    async saveLesson(l) {
      l.updatedAt = Date.now();
      this.lessonCache[l.id] = l;
      await Store.pset('lesson:' + l.id, l);
      const meta = { id: l.id, title: l.title, subject: l.subject, area: l.area, course: l.course, theme: l.theme, chapter: l.chapter, level: l.level, goal: l.goal,
        createdAt: l.createdAt, updatedAt: l.updatedAt, archived: !!l.archived, sourceType: l.sourceType, sourceName: l.sourceName,
        nConcepts: l.analysis.keywords.length, words: l.analysis.stats.words, lastOpened: l.lastOpened || null };
      const i = this.index.findIndex(x => x.id === l.id);
      if (i >= 0) this.index[i] = meta; else this.index.unshift(meta);
      await Store.pset('lessons', this.index);
    },
    async deleteLesson(id) {
      this.index = this.index.filter(x => x.id !== id);
      await Store.pset('lessons', this.index);
      await Store.del(Store.pkey('lesson:' + id));
      delete this.lessonCache[id];
      const m = await Store.pget('mastery', {}); delete m[id]; await Store.pset('mastery', m);
      const s = await Store.pget('srs', {}); Object.keys(s).forEach(k => { if (k.startsWith(id + '|')) delete s[k]; }); await Store.pset('srs', s);
    },
    async createLesson(src, meta) {
      const id = 'l' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      const analysis = Analyse.analyse(src.blocks, { title: meta.title, sourceType: src.type });
      const l = Object.assign({ id, createdAt: Date.now(), sourceType: src.type, sourceName: src.name || null, blocks: src.blocks, analysis, conceptStatus: {}, chats: [] }, meta);
      await this.saveLesson(l);
      await this.evidence(id, [], 'view');
      return l;
    },

    // ---------- evidências de aprendizagem ----------
    async evidence(lessonId, keys, kind, ok) {
      const m = await Store.pget('mastery', {});
      m[lessonId] = m[lessonId] || {};
      (Array.isArray(keys) ? keys : [keys]).filter(Boolean).forEach(k => { m[lessonId][k] = Assess.addEvidence(m[lessonId][k], kind, ok); });
      await Store.pset('mastery', m);
      return m[lessonId];
    },
    async addResult(r) {
      const res = await Store.pget('results', []);
      r.at = Date.now(); res.push(r);
      await Store.pset('results', res.slice(-2000));
      await AI.queue('result', r);
      AI.flush();
    },

    // ---------- sessões de estudo (tempo real com a app aberta numa aula) ----------
    startSession(lessonId, activity) {
      if (this.session && this.session.lessonId === lessonId && this.session.activity === activity) return;
      this.endSession();
      this.session = { lessonId, activity, start: Date.now() };
    },
    resumeSession() { if (this.session && this.session.paused) { this.session.start = Date.now(); this.session.paused = false; } },
    async endSession() {
      const s = this.session;
      if (!s || s.paused) return;
      const min = (Date.now() - s.start) / 60000;
      if (document.hidden) s.paused = true; else this.session = null;
      if (min < 0.2 || min > 240 || !this.profile) return;
      const list = await Store.pget('sessions', []);
      list.push({ lessonId: s.lessonId, activity: s.activity, start: s.start, minutes: +min.toFixed(2) });
      await Store.pset('sessions', list.slice(-3000));
    },

    // ---------- navegação ----------
    go(h) { location.hash = h; },
    back() {
      if (UI._sheets.length) { UI._sheets[UI._sheets.length - 1](); return 'x'; }
      const st = $('.stage.full'); if (st) { st.classList.remove('full'); return 'x'; }
      const h = location.hash;
      if (/^#\/aula\/[^/]+\/.+/.test(h)) { location.hash = h.replace(/\/[^/]+$/, ''); return 'x'; }
      if (h && h !== '#/inicio' && this.profile) { location.hash = '#/inicio'; return 'x'; }
      return '';
    },
    async route() {
      if (!this.profile) return;
      Platform.stopSpeaking();
      Modules.cleanup && Modules.cleanup();
      const h = location.hash.replace(/^#\/?/, '');
      const parts = h.split('/');
      const view = $('#view');
      this.current = {};
      const tab = { inicio: 'inicio', biblioteca: 'biblioteca', nova: 'nova', progresso: 'progresso', perfil: 'perfil', revisao: 'progresso', pesquisa: 'nova', aula: 'biblioteca' }[parts[0]] || 'inicio';
      this.renderNav(tab);
      window.scrollTo(0, 0);
      try {
        if (parts[0] === 'aula' && parts[1]) {
          const l = await this.getLesson(parts[1]);
          if (!l) { view.innerHTML = this.empty('Aula não encontrada.'); return; }
          this.current.lesson = l;
          if (!parts[2]) { l.lastOpened = Date.now(); this.saveLesson(l); this.endSession(); return Modules.hub(view, l); }
          this.startSession(l.id, parts[2]);
          return Modules.open(view, l, parts[2], parts.slice(3));
        }
        this.endSession();
        const fn = { inicio: this.home, biblioteca: this.library, nova: this.newLesson, progresso: Modules.progress, perfil: this.profileScreen, revisao: Modules.review, pesquisa: Modules.research }[parts[0]] || this.home;
        await fn.call(fn === Modules.progress || fn === Modules.review || fn === Modules.research ? Modules : this, view, parts.slice(1));
      } catch (e) {
        console.error(e);
        view.innerHTML = '<div class="screen"><div class="bad"><b>Ocorreu um erro.</b><p class="small">' + esc(e.message) + '</p></div><button class="btn ghost mt" onclick="location.hash=\'#/inicio\'">Voltar ao início</button></div>';
      }
    },
    renderNav(tab) {
      const nav = $('#nav');
      const items = [['inicio', 'home', 'Início'], ['biblioteca', 'library', 'Biblioteca'], ['nova', 'plus', 'Nova Aula'], ['progresso', 'chart', 'Progresso'], ['perfil', 'user', 'Perfil']];
      nav.innerHTML = '<div class="in">' + items.map(([k, ic, l]) => k === 'nova'
        ? '<button class="navbtn plus ' + (tab === k ? 'on' : '') + '" data-go="#/' + k + '" aria-label="' + l + '"><span class="bub">' + icon(ic) + '</span>' + l + '</button>'
        : '<button class="navbtn ' + (tab === k ? 'on' : '') + '" data-go="#/' + k + '" aria-label="' + l + '">' + icon(ic) + l + '</button>').join('') + '</div>';
      nav.style.display = '';
      $$('[data-go]', nav).forEach(b => b.onclick = () => this.go(b.dataset.go));
    },
    top(title, sub, backTo, right) {
      return '<div class="topbar">' + (backTo ? '<button class="iconbtn" data-back="' + backTo + '" aria-label="Voltar">' + icon('back') + '</button>' : '') +
        '<div class="t"><h2>' + esc(title) + '</h2>' + (sub ? '<div class="sub">' + esc(sub) + '</div>' : '') + '</div>' + (right || '') + '</div>';
    },
    bindBack(el) { $$('[data-back]', el).forEach(b => b.onclick = () => this.go(b.dataset.back)); },
    empty(msg, ic) { return '<div class="empty">' + icon(ic || 'book') + '<p>' + esc(msg) + '</p></div>'; },

    // ---------- primeira utilização ----------
    onboarding() {
      $('#nav').style.display = 'none';
      const v = $('#view');
      v.innerHTML = '<div class="screen"><div class="center mt2"><div style="width:96px;margin:0 auto">' + LOGO('ob') + '</div><h1 class="mt">MENTOR IA</h1><p class="muted">Aprende. Compreende. Domina.</p></div>' +
        '<div class="card mt2"><h3>Configuração inicial</h3><p class="small muted">A conta principal pertence ao responsável e pode gerir vários perfis de aprendizagem (por exemplo, para os filhos).</p>' +
        '<label class="f">Nome do responsável</label><input class="input" id="obName" autocomplete="name">' +
        '<label class="f">PIN do responsável (4 a 8 dígitos, opcional mas recomendado)</label><input class="input" id="obPin" type="password" inputmode="numeric" maxlength="8">' +
        '<label class="f">Nível de ensino do primeiro perfil</label><select class="input" id="obLevel">' + LEVELS.map(l => '<option>' + esc(l) + '</option>').join('') + '</select>' +
        '<label class="check"><input type="checkbox" id="obSelf" checked> O primeiro perfil de aprendizagem é para mim</label>' +
        '<p class="note mt">Os documentos e o progresso ficam guardados neste telemóvel. Só são enviados para o servidor quando usar funções de IA ou sincronização, depois de as configurar.</p>' +
        '<button class="btn block mt2" id="obGo">Começar</button></div></div>';
      $('#obGo').onclick = async () => {
        const name = $('#obName').value.trim();
        const pin = $('#obPin').value.trim();
        if (!name) return UI.toast('Indique o nome do responsável.');
        if (pin && !/^\d{4,8}$/.test(pin)) return UI.toast('O PIN deve ter entre 4 e 8 dígitos.');
        this.account = { created: Date.now(), owner: name, adminPinHash: pin ? await sha256(pin) : null, settings: { theme: 'system', fontScale: 1, rate: 1 } };
        await this.saveAccount();
        if ($('#obSelf').checked) {
          const p = this.newProfileObj(name, $('#obLevel').value, false);
          p.isOwner = true;
          this.profiles = [p]; await this.saveProfiles(); await this.useProfile(p);
        } else { this.profiles = []; await this.saveProfiles(); this.editProfile(null, true); }
      };
    },
    newProfileObj(name, level, minor) {
      return { id: 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), name, level, minor: !!minor, color: UI.colorFor(name + Date.now()), created: Date.now(),
        pinHash: null, prefs: { rate: 1, voice: '', dailyMinutes: 30 }, permissions: { allowAI: !minor, allowWeb: !minor, parentCanView: true }, subjects: [] };
    },
    async requireAdmin() {
      if (!this.account.adminPinHash) return true;
      const pin = await UI.prompt('PIN do responsável', 'Introduza o PIN do responsável', '', { type: 'password' });
      if (pin == null) return false;
      if (await sha256(pin) === this.account.adminPinHash) return true;
      UI.toast('PIN incorrecto.'); return false;
    },
    chooseProfile() {
      $('#nav').style.display = 'none';
      const v = $('#view');
      v.innerHTML = '<div class="screen"><div class="center mt2"><div style="width:76px;margin:0 auto">' + LOGO('cp') + '</div><h2 class="mt">Quem vai estudar?</h2></div><div class="list mt2">' +
        this.profiles.map(p => '<button class="li" data-p="' + p.id + '"><span class="av" style="background:' + p.color + '">' + esc(p.name[0] || '?') + '</span><span class="grow"><b>' + esc(p.name) + '</b><br><span class="small muted">' + esc(p.level) + '</span></span>' + (p.pinHash ? icon('lock', 'chev') : icon('chev', 'chev')) + '</button>').join('') + '</div></div>';
      $$('[data-p]', v).forEach(b => b.onclick = async () => {
        const p = this.profiles.find(x => x.id === b.dataset.p);
        if (p.pinHash) {
          const pin = await UI.prompt('Perfil de ' + p.name, 'PIN do perfil', '', { type: 'password' });
          if (pin == null) return;
          if (await sha256(pin) !== p.pinHash) return UI.toast('PIN incorrecto.');
        }
        this.useProfile(p);
      });
    },

    // ---------- INÍCIO ----------
    async home(v) {
      const p = this.profile;
      const hr = new Date().getHours();
      const greet = hr < 12 ? 'Bom dia' : hr < 20 ? 'Boa tarde' : 'Boa noite';
      const active = this.index.filter(l => !l.archived);
      const last = active.slice().sort((a, b) => (b.lastOpened || b.createdAt) - (a.lastOpened || a.createdAt))[0];
      const stats = await Modules.globalStats();
      const recs = await Modules.recommendations(stats);
      v.innerHTML = '<div class="screen">' +
        '<div class="row mb"><div class="logo-sm">' + LOGO('hm') + '</div><div class="grow"><div class="brand" style="font-size:1.05rem">MENTOR IA</div><div class="tiny muted">Aprende. Compreende. Domina.</div></div>' +
        '<span class="chip a offline-pill">Sem Internet</span><button class="iconbtn" data-go="#/perfil" aria-label="Perfil" style="background:' + p.color + ';color:#fff;border:0;font-weight:800">' + esc(p.name[0]) + '</button></div>' +
        '<h1 style="margin-top:14px">' + greet + ', ' + esc(p.name.split(' ')[0]) + '.</h1><p class="muted">' + (stats.due ? 'Tens ' + stats.due + ' conceito' + (stats.due > 1 ? 's' : '') + ' para rever hoje.' : 'O que vamos aprender hoje?') + '</p>' +
        (last ? '<div class="card hero mt"><div class="small sub">Última aula estudada</div><h2 style="margin:4px 0 2px;color:#fff">' + esc(last.title) + '</h2><div class="small sub">' + esc([last.subject, last.level].filter(Boolean).join(' · ')) + '</div>' +
          '<div class="btnrow mt"><button class="btn white" data-go="#/aula/' + last.id + '">Continuar</button><button class="btn" style="background:rgba(255,255,255,.14)" data-go="#/nova">' + icon('plus') + 'Nova Aula</button></div></div>'
          : '<div class="card hero mt"><h2 style="color:#fff">Cria a tua primeira aula</h2><p class="sub small">Carrega um PDF, Word, PowerPoint, fotografa apontamentos ou escreve um texto. O MENTOR IA organiza a matéria para ti.</p><button class="btn white mt" data-go="#/nova">' + icon('plus') + 'Nova Aula</button></div>') +
        '<div class="sec"><h3>Acesso rápido</h3></div><div class="grid3">' +
        [['mapa', 'map', 'Mapas mentais', 'v'], ['resumo', 'summary', 'Resumos', 't'], ['audio', 'audio', 'Aulas áudio', 'd'], ['video', 'video', 'Videoaulas', 'a'], ['professor', 'tutor', 'Professor IA', 'v'], ['mestre', 'master', 'Modo Mestre', 't']]
          .map(([m, ic, l, c]) => '<button class="tile" data-mod="' + m + '"><span class="ic ' + c + '">' + icon(ic) + '</span><b style="font-size:.82rem">' + l + '</b></button>').join('') + '</div>' +
        '<div class="sec"><h3>Progresso global</h3><button class="link" data-go="#/progresso">Ver tudo</button></div>' + Modules.stateCard(stats) +
        '<div class="sec"><h3>Recomendações de estudo</h3></div>' + (recs.length ? '<div class="list">' + recs.map(r => '<button class="li" data-go="' + r.go + '"><span class="ic ' + (r.c || 'v') + '" style="width:38px;height:38px;border-radius:12px;display:grid;place-items:center;flex:none">' + icon(r.icon) + '</span><span class="grow"><b class="small">' + esc(r.title) + '</b><br><span class="tiny muted">' + esc(r.text) + '</span></span>' + icon('chev', 'chev') + '</button>').join('') + '</div>' : '<div class="card flat small muted">Ainda não há recomendações. Começa por criar uma aula.</div>') +
        '</div>';
      $$('[data-go]', v).forEach(b => b.onclick = () => this.go(b.dataset.go));
      $$('[data-mod]', v).forEach(b => b.onclick = () => this.pickLesson(b.dataset.mod));
    },
    pickLesson(mod) {
      const list = this.index.filter(l => !l.archived).sort((a, b) => (b.lastOpened || b.createdAt) - (a.lastOpened || a.createdAt));
      if (!list.length) { UI.toast('Primeiro cria uma aula em «Nova Aula».'); return this.go('#/nova'); }
      if (list.length === 1) return this.go('#/aula/' + list[0].id + '/' + mod);
      UI.sheet('<h3>Escolhe a aula</h3><div class="list mt">' + list.slice(0, 40).map(l => '<button class="li" data-l="' + l.id + '"><span class="grow"><b class="small">' + esc(l.title) + '</b><br><span class="tiny muted">' + esc(l.subject || 'Sem disciplina') + '</span></span>' + icon('chev', 'chev') + '</button>').join('') + '</div>', (el, close) => {
        $$('[data-l]', el).forEach(b => b.onclick = () => { close(); this.go('#/aula/' + b.dataset.l + '/' + mod); });
      });
    },

    // ---------- BIBLIOTECA ----------
    async library(v) {
      const st = this._lib || (this._lib = { by: 'subject', q: '', archived: false });
      const groups = { subject: 'Disciplina', area: 'Área', course: 'Curso', theme: 'Tema', chapter: 'Capítulo', date: 'Data' };
      v.innerHTML = '<div class="screen">' + this.top('Biblioteca', this.index.length + ' aula' + (this.index.length === 1 ? '' : 's')).replace('class="topbar"', 'class="topbar" style="padding:0 0 6px;position:static"') +
        '<div class="search mt">' + icon('search') + '<input class="input" id="libQ" placeholder="Pesquisar matérias, disciplinas, temas…" value="' + esc(st.q) + '"></div>' +
        '<div class="seg mt">' + Object.entries(groups).map(([k, l]) => '<button data-by="' + k + '" class="' + (st.by === k ? 'on' : '') + '">' + l + '</button>').join('') + '</div>' +
        '<label class="check small"><input type="checkbox" id="libArc" ' + (st.archived ? 'checked' : '') + '> Mostrar aulas arquivadas</label><div id="libList"></div></div>';
      const draw = () => {
        const q = Analyse.stripAccents(st.q.toLowerCase());
        let list = this.index.filter(l => !!l.archived === st.archived || (st.archived && !l.archived && false));
        if (st.archived) list = this.index.filter(l => l.archived);
        if (q) list = list.filter(l => Analyse.stripAccents([l.title, l.subject, l.area, l.course, l.theme, l.chapter, l.sourceName].join(' ').toLowerCase()).includes(q));
        const box = $('#libList');
        if (!list.length) { box.innerHTML = this.empty(this.index.length ? 'Nenhuma aula corresponde à pesquisa.' : 'A biblioteca está vazia. Cria uma aula em «Nova Aula».'); return; }
        const keyOf = l => st.by === 'date' ? new Date(l.createdAt).toLocaleDateString('pt-PT', { month: 'long', year: 'numeric' }) : (l[st.by] || 'Sem ' + groups[st.by].toLowerCase());
        const g = {};
        list.slice().sort((a, b) => b.createdAt - a.createdAt).forEach(l => (g[keyOf(l)] = g[keyOf(l)] || []).push(l));
        box.innerHTML = Object.keys(g).sort((a, b) => st.by === 'date' ? 0 : a.localeCompare(b, 'pt')).map(k => '<div class="sec"><h3>' + esc(k.charAt(0).toUpperCase() + k.slice(1)) + '</h3><span class="tiny muted">' + g[k].length + '</span></div><div class="list">' +
          g[k].map(l => '<div class="li" data-open="' + l.id + '"><span class="av" style="background:' + UI.colorFor(l.subject || l.title) + '">' + icon({ pdf: 'pdf', docx: 'word', pptx: 'ppt', image: 'camera', web: 'globe', link: 'link' }[l.sourceType] || 'text') + '</span>' +
            '<span class="grow"><b class="small ellipsis" style="display:block">' + esc(l.title) + '</b><span class="tiny muted">' + esc([l.subject, l.theme, UI.fmtDate(l.createdAt)].filter(Boolean).join(' · ')) + ' · ' + l.nConcepts + ' conceitos</span></span>' +
            '<button class="iconbtn" data-more="' + l.id + '" aria-label="Opções" style="width:36px;height:36px">' + icon('edit') + '</button></div>').join('') + '</div>').join('');
        $$('[data-open]', box).forEach(b => b.onclick = e => { if (!e.target.closest('[data-more]')) this.go('#/aula/' + b.dataset.open); });
        $$('[data-more]', box).forEach(b => b.onclick = () => this.lessonActions(b.dataset.more, () => draw()));
      };
      $('#libQ').oninput = e => { st.q = e.target.value; draw(); };
      $('#libArc').onchange = e => { st.archived = e.target.checked; draw(); };
      $$('[data-by]', v).forEach(b => b.onclick = () => { st.by = b.dataset.by; $$('[data-by]', v).forEach(x => x.classList.toggle('on', x === b)); draw(); });
      draw();
    },
    async lessonActions(id, after) {
      const l = await this.getLesson(id);
      UI.sheet('<h3>' + esc(l.title) + '</h3><div class="list mt">' +
        '<button class="li" data-a="open">' + icon('book') + '<span class="grow">Abrir</span></button>' +
        '<button class="li" data-a="edit">' + icon('edit') + '<span class="grow">Editar informação</span></button>' +
        '<button class="li" data-a="arch">' + icon('archive') + '<span class="grow">' + (l.archived ? 'Retirar do arquivo' : 'Arquivar') + '</span></button>' +
        '<button class="li" data-a="del" style="color:var(--red)">' + icon('trash') + '<span class="grow">Eliminar</span></button></div>', (el, close) => {
        $$('[data-a]', el).forEach(b => b.onclick = async () => {
          close();
          const a = b.dataset.a;
          if (a === 'open') this.go('#/aula/' + id);
          if (a === 'edit') { const meta = await this.metaForm(l); if (meta) { Object.assign(l, meta); await this.saveLesson(l); after && after(); UI.toast('Informação actualizada.'); } }
          if (a === 'arch') { l.archived = !l.archived; await this.saveLesson(l); after && after(); UI.toast(l.archived ? 'Aula arquivada.' : 'Aula retirada do arquivo.'); }
          if (a === 'del' && await UI.confirm('Eliminar aula', 'A aula «' + l.title + '», o seu progresso e as revisões serão eliminados deste telemóvel. Esta acção não pode ser desfeita.', 'Eliminar', true)) { await this.deleteLesson(id); after && after(); UI.toast('Aula eliminada.'); }
        });
      });
    },
    metaForm(init) {
      init = init || {};
      const uniq = k => Array.from(new Set(this.index.map(l => l[k]).filter(Boolean)));
      const dl = (id, k) => '<datalist id="' + id + '">' + uniq(k).map(x => '<option value="' + esc(x) + '">').join('') + '</datalist>';
      return new Promise(res => {
        UI.sheet('<h3>' + (init.id ? 'Editar aula' : 'Organizar a nova aula') + '</h3>' +
          '<label class="f">Título</label><input class="input" id="mTitle" value="' + esc(init.title || '') + '">' +
          '<div class="grid2"><div><label class="f">Disciplina</label><input class="input" id="mSubject" list="dlS" value="' + esc(init.subject || '') + '">' + dl('dlS', 'subject') + '</div>' +
          '<div><label class="f">Área de conhecimento</label><input class="input" id="mArea" list="dlA" value="' + esc(init.area || '') + '">' + dl('dlA', 'area') + '</div>' +
          '<div><label class="f">Curso</label><input class="input" id="mCourse" list="dlC" value="' + esc(init.course || '') + '">' + dl('dlC', 'course') + '</div>' +
          '<div><label class="f">Tema</label><input class="input" id="mTheme" list="dlT" value="' + esc(init.theme || '') + '">' + dl('dlT', 'theme') + '</div></div>' +
          '<label class="f">Capítulo</label><input class="input" id="mChapter" value="' + esc(init.chapter || '') + '">' +
          '<label class="f">Nível de ensino</label><select class="input" id="mLevel">' + LEVELS.map(l => '<option ' + ((init.level || this.profile.level) === l ? 'selected' : '') + '>' + esc(l) + '</option>').join('') + '</select>' +
          '<label class="f">Objectivo da aprendizagem</label><select class="input" id="mGoal">' + GOALS.map(l => '<option ' + (init.goal === l ? 'selected' : '') + '>' + esc(l) + '</option>').join('') + '</select>' +
          '<div class="btnrow mt2"><button class="btn ghost" data-no>Cancelar</button><button class="btn" data-ok>' + (init.id ? 'Guardar' : 'Analisar matéria') + '</button></div>', (el, close) => {
          el.querySelector('[data-no]').onclick = () => { close(); res(null); };
          el.querySelector('[data-ok]').onclick = () => {
            const t = $('#mTitle').value.trim();
            if (!t) return UI.toast('Indique um título.');
            const out = { title: t, subject: $('#mSubject').value.trim(), area: $('#mArea').value.trim(), course: $('#mCourse').value.trim(), theme: $('#mTheme').value.trim(), chapter: $('#mChapter').value.trim(), level: $('#mLevel').value, goal: $('#mGoal').value };
            close();
            res(out);
          };
        });
      });
    },

    // ---------- NOVA AULA ----------
    newLesson(v) {
      const opts = [
        ['pdf', 'pdf', 'Carregar PDF', 'Texto e PDF digitalizado (OCR)', 'v', '.pdf,application/pdf'],
        ['docx', 'word', 'Carregar Word', 'Ficheiros .docx', 't', '.docx'],
        ['pptx', 'ppt', 'Carregar PowerPoint', 'Diapositivos e notas (.pptx)', 'a', '.pptx'],
        ['photo', 'camera', 'Fotografar apontamentos', 'Reconhecimento de texto', 'd'],
        ['text', 'text', 'Introduzir texto', 'Escrever ou colar', 'v'],
        ['link', 'link', 'Introduzir link', 'Página web', 't', null, true],
        ['web', 'globe', 'Pesquisar na Internet', 'Fontes com referências', 'a', null, true],
        ['voice', 'mic', 'Gravar ou ditar', 'Ditado em português', 'd']
      ];
      v.innerHTML = '<div class="screen">' + this.top('Nova Aula', 'Escolhe de onde vem a matéria').replace('class="topbar"', 'class="topbar" style="padding:0 0 6px;position:static"') +
        '<div class="grid2 mt">' + opts.map(o => '<button class="tile" data-src="' + o[0] + '"><span class="ic ' + o[4] + '">' + icon(o[1]) + '</span><b>' + o[2] + '</b><small>' + o[3] + (o[6] ? ' · requer Internet' : '') + '</small></button>').join('') + '</div>' +
        '<p class="note mt2">Os ficheiros são lidos no próprio telemóvel (limite de 40 MB). A análise identifica títulos, definições, palavras-chave, fórmulas, exemplos e relações, sempre com referência à página ou diapositivo de origem.</p>' +
        '<input type="file" id="fPick" hidden></div>';
      const pick = $('#fPick');
      $$('[data-src]', v).forEach(b => b.onclick = () => {
        const s = b.dataset.src, o = opts.find(x => x[0] === s);
        if (['pdf', 'docx', 'pptx'].includes(s)) { pick.accept = o[5]; pick.multiple = false; pick.removeAttribute('capture'); pick.onchange = () => pick.files[0] && this.importFile(pick.files[0]); pick.value = ''; pick.click(); }
        else if (s === 'photo') this.photoSheet();
        else if (s === 'text') this.textSheet(false);
        else if (s === 'voice') this.textSheet(true);
        else if (s === 'link') this.linkSheet();
        else if (s === 'web') this.go('#/pesquisa');
      });
    },
    async importFile(file) {
      const bz = UI.busy('A ler ' + file.name);
      let src;
      try { src = await Extract.extract(file, (m, f) => bz.set(m, f)); src.name = file.name; }
      catch (e) { bz.close(); return UI.sheet('<h3>Não foi possível importar</h3><div class="bad mt">' + esc(e.message) + '</div><button class="btn block mt2" data-close>Fechar</button>'); }
      bz.close();
      this.finishImport(src, file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '));
    },
    async finishImport(src, defTitle) {
      const firstH = src.blocks.find(b => b.kind === 'h');
      const meta = await this.metaForm({ title: ['pdf', 'docx', 'pptx'].includes(src.type) && firstH && firstH.text.length < 80 && !/^Diapositivo \d+$/.test(firstH.text) ? firstH.text : defTitle });
      if (!meta) return;
      const bz = UI.busy('A analisar a matéria…'); bz.set(null, 0.5);
      await new Promise(r => setTimeout(r, 60));
      try {
        const l = await this.createLesson(src, meta);
        bz.close();
        const nk = l.analysis.keywords.length, ns = l.analysis.sections.length;
        UI.toast('Aula criada: ' + nk + (nk === 1 ? ' conceito' : ' conceitos') + ' e ' + ns + (ns === 1 ? ' secção identificados.' : ' secções identificados.'));
        this.go('#/aula/' + l.id);
      } catch (e) { bz.close(); UI.toast('Erro na análise: ' + e.message); }
    },
    photoSheet() {
      UI.sheet('<h3>Fotografar apontamentos</h3><p class="small muted">Para melhores resultados: boa luz, folha direita e texto legível. Pode juntar várias fotografias numa só aula.</p>' +
        '<div class="btnrow mt"><button class="btn" data-cam>' + icon('camera') + 'Tirar fotografia</button><button class="btn ghost" data-gal>Escolher da galeria</button></div>' +
        '<input type="file" id="phCam" accept="image/*" capture="environment" hidden><input type="file" id="phGal" accept="image/*" multiple hidden>', (el, close) => {
        const go = async files => {
          if (!files || !files.length) return;
          close();
          const bz = UI.busy('A reconhecer o texto (OCR)…');
          try {
            const blocks = await Extract.fromImages(Array.from(files), (m, f) => bz.set(m, f));
            bz.close();
            if (!blocks.length) throw new Error('Não foi encontrado texto legível na fotografia.');
            // permite rever o texto reconhecido antes de analisar
            const txt = blocks.map(b => (b.kind === 'h' ? '# ' : '') + b.text).join('\n\n');
            const edited = await UI.prompt('Rever texto reconhecido', 'Corrija eventuais erros do reconhecimento antes de continuar', txt, { multiline: true });
            if (edited == null) return;
            this.finishImport({ type: 'image', blocks: Analyse.textToBlocks(edited, files.length > 1 ? 'fotos' : 'foto'), name: 'Fotografia' }, 'Apontamentos de ' + new Date().toLocaleDateString('pt-PT'));
          } catch (e) { bz.close(); UI.sheet('<h3>OCR</h3><div class="bad">' + esc(e.message) + '</div><button class="btn block mt2" data-close>Fechar</button>'); }
        };
        el.querySelector('[data-cam]').onclick = () => { const i = $('#phCam'); i.onchange = () => go(i.files); i.click(); };
        el.querySelector('[data-gal]').onclick = () => { const i = $('#phGal'); i.onchange = () => go(i.files); i.click(); };
      });
    },
    textSheet(voice) {
      UI.sheet('<h3>' + (voice ? 'Gravar ou ditar conteúdos' : 'Introduzir texto') + '</h3>' +
        (voice ? '<p class="small muted">Toque no microfone e fale. Cada ditado é acrescentado ao texto. Pode corrigir antes de analisar.' + (Platform.canListen() ? '' : ' <b>O ditado por voz não está disponível neste dispositivo.</b>') + '</p>' : '<p class="small muted">Escreva ou cole a matéria. Use linhas curtas para títulos (ou comece com #).</p>') +
        '<textarea class="input" id="txIn" style="min-height:220px" placeholder="Ex.: 1. Introdução&#10;A fotossíntese é o processo…"></textarea>' +
        '<div class="btnrow mt">' + (voice || Platform.canListen() ? '<button class="btn ' + (voice ? '' : 'ghost') + '" data-mic>' + icon('mic') + (voice ? 'Ditar' : 'Ditar') + '</button>' : '') + '<button class="btn teal" data-ok>Continuar</button></div>', (el, close) => {
        const ta = el.querySelector('#txIn');
        const mic = el.querySelector('[data-mic]');
        if (mic) mic.onclick = async () => {
          mic.disabled = true; mic.innerHTML = icon('mic') + 'A ouvir…';
          try { const t = await Platform.listen(); ta.value = (ta.value ? ta.value.trim() + (/[.!?]$/.test(ta.value.trim()) ? ' ' : '. ') : '') + t; }
          catch (e) { UI.toast(e.message); }
          mic.disabled = false; mic.innerHTML = icon('mic') + 'Ditar';
        };
        el.querySelector('[data-ok]').onclick = () => {
          const t = ta.value.trim();
          if (t.length < 40) return UI.toast('O texto é demasiado curto para criar uma aula (mínimo 40 caracteres).');
          close();
          const firstLine = t.split('\n')[0].replace(/^#+\s*/, '').slice(0, 70);
          this.finishImport({ type: voice ? 'voice' : 'text', blocks: Analyse.textToBlocks(t, null), name: voice ? 'Ditado' : 'Texto' }, firstLine);
        };
      });
    },
    linkSheet() {
      if (!Platform.online()) return UI.toast('Sem ligação à Internet. Esta função exige Internet.');
      if (this.profile.minor && !this.profile.permissions.allowWeb) return UI.toast('O acesso à Internet não está autorizado para este perfil.');
      UI.sheet('<h3>Introduzir link</h3><p class="small muted">Cole o endereço de uma página com a matéria (artigo, apontamentos online, enciclopédia).</p><input class="input" id="lkU" type="url" placeholder="https://…" inputmode="url">' +
        '<button class="btn block mt2" data-ok>Obter conteúdo</button>', (el, close) => {
        el.querySelector('[data-ok]').onclick = async () => {
          let u = el.querySelector('#lkU').value.trim();
          if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
          let url; try { url = new URL(u); } catch (e) { return UI.toast('Endereço inválido.'); }
          close();
          const bz = UI.busy('A obter a página…');
          try {
            const wiki = url.hostname.match(/^(\w+)\.(m\.)?wikipedia\.org$/);
            let src;
            if (wiki && /\/wiki\//.test(url.pathname)) src = await Modules.wikiArticle(wiki[1], decodeURIComponent(url.pathname.split('/wiki/')[1]));
            else {
              let html;
              try { html = await Platform.fetchUrl(url.href); }
              catch (e) {
                if (AI.configured()) { const r = await AI.call('/documents/fetch-url', { url: url.href }); html = r.html; }
                else throw new Error(Platform.isAndroid() ? e.message : 'O navegador bloqueou o acesso a esta página. No APK Android funciona directamente; noutro dispositivo configure o servidor.');
              }
              src = Modules.htmlToSource(html, url);
            }
            bz.close();
            if (!src.blocks.length) throw new Error('Não foi encontrado texto útil nesta página.');
            this.finishImport(src, src.title || url.hostname);
          } catch (e) { bz.close(); UI.sheet('<h3>Link</h3><div class="bad">' + esc(e.message) + '</div><button class="btn block mt2" data-close>Fechar</button>'); }
        };
      });
    },

    // ---------- PERFIL ----------
    async profileScreen(v) {
      const p = this.profile, a = this.account, st = a.settings;
      const isAdminView = true;
      const voices = Platform.voices();
      v.innerHTML = '<div class="screen">' +
        '<div class="card"><div class="row"><span class="li" style="padding:0;border:0;width:auto;cursor:default"><span class="av" style="background:' + p.color + ';width:56px;height:56px;font-size:1.4rem">' + esc(p.name[0]) + '</span></span><div class="grow"><h2>' + esc(p.name) + '</h2><div class="small muted">' + esc(p.level) + (p.minor ? ' · Perfil de menor' : '') + '</div></div></div>' +
        '<div class="btnrow mt"><button class="btn soft sm" id="pfSwitch">' + icon('family') + 'Mudar de perfil</button><button class="btn ghost sm" id="pfEdit">' + icon('edit') + 'Editar</button></div></div>' +
        '<div class="sec"><h3>Perfis familiares</h3><button class="link" id="pfAdd">+ Adicionar</button></div><div class="list">' +
        this.profiles.map(x => '<button class="li" data-pf="' + x.id + '"><span class="av" style="background:' + x.color + '">' + esc(x.name[0]) + '</span><span class="grow"><b class="small">' + esc(x.name) + (x.id === p.id ? ' (activo)' : '') + '</b><br><span class="tiny muted">' + esc(x.level) + (x.minor ? ' · menor' : '') + (x.pinHash ? ' · com PIN' : '') + '</span></span>' + icon('chev', 'chev') + '</button>').join('') + '</div>' +
        '<div class="sec"><h3>Aparência e acessibilidade</h3></div><div class="card">' +
        '<label class="f" style="margin-top:0">Tema</label><div class="seg" id="sTheme">' + [['system', 'Automático'], ['light', 'Claro'], ['dark', 'Escuro']].map(([k, l]) => '<button data-v="' + k + '" class="' + ((st.theme || 'system') === k ? 'on' : '') + '">' + l + '</button>').join('') + '</div>' +
        '<label class="f">Tamanho do texto</label><div class="seg" id="sFont">' + [[0.92, 'Pequeno'], [1, 'Normal'], [1.12, 'Grande'], [1.25, 'Muito grande']].map(([k, l]) => '<button data-v="' + k + '" class="' + ((st.fontScale || 1) == k ? 'on' : '') + '">' + l + '</button>').join('') + '</div>' +
        '<label class="f">Voz das aulas áudio</label><select class="input" id="sVoice"><option value="">Voz predefinida (português)</option>' + voices.map(x => '<option value="' + esc(x.name) + '" ' + (p.prefs.voice === x.name ? 'selected' : '') + '>' + esc(x.name + ' (' + x.lang + ')') + '</option>').join('') + '</select>' +
        (voices.length ? '' : '<p class="tiny muted">As vozes disponíveis dependem do motor de síntese de voz do telemóvel. Para português de Portugal, instale «Português (Portugal)» em Definições › Idioma › Saída de texto para voz.</p>') +
        '<label class="f">Velocidade da voz: <span id="rateV">' + (p.prefs.rate || 1).toFixed(2) + '×</span></label><input type="range" id="sRate" min="0.6" max="1.6" step="0.05" value="' + (p.prefs.rate || 1) + '" style="width:100%;accent-color:var(--violet)">' +
        '<button class="btn ghost sm mt" id="sTest">' + icon('speaker') + 'Ouvir exemplo</button></div>' +
        '<div class="sec"><h3>Objectivos pessoais</h3></div><div class="card"><label class="f" style="margin-top:0">Minutos de estudo por dia</label><input class="input" id="sDaily" type="number" min="5" max="600" value="' + (p.prefs.dailyMinutes || 30) + '"></div>' +
        '<div class="sec"><h3>Servidor e Inteligência Artificial</h3></div><div class="card">' +
        '<p class="small muted" style="margin-top:0">O Professor IA, a avaliação científica do Modo Mestre, as explicações personalizadas e a geração de exercícios avançados usam o servidor MENTOR IA (backend FastAPI). As chaves dos modelos de IA ficam apenas no servidor, nunca nesta app.</p>' +
        '<label class="f">Endereço do servidor</label><input class="input" id="sUrl" type="url" placeholder="https://mentor-ia.exemplo.com" value="' + esc(st.backendUrl || '') + '">' +
        '<label class="f">Código de acesso da família</label><input class="input" id="sTok" type="password" value="' + esc(st.backendToken || '') + '" autocomplete="off">' +
        '<div class="btnrow mt"><button class="btn sm" id="sSave">Guardar</button><button class="btn ghost sm" id="sPing">Testar ligação</button></div><p class="small" id="sStatus"></p></div>' +
        '<div class="sec"><h3>Privacidade e dados</h3></div><div class="list">' +
        '<button class="li" id="dExp">' + icon('download') + '<span class="grow">Exportar cópia de segurança</span></button>' +
        '<button class="li" id="dImp">' + icon('save') + '<span class="grow">Restaurar cópia de segurança</span></button>' +
        '<button class="li" id="dDelP" style="color:var(--red)">' + icon('trash') + '<span class="grow">Eliminar os dados deste perfil</span></button>' +
        '<button class="li" id="dDelAll" style="color:var(--red)">' + icon('trash') + '<span class="grow">Eliminar todos os dados da app</span></button></div>' +
        '<input type="file" id="dImpF" accept=".json,application/json" hidden>' +
        '<div class="card flat mt2 center small muted"><div style="width:44px;margin:0 auto">' + LOGO('ab') + '</div><b>MENTOR IA</b> · versão ' + (root.MENTOR_VERSION || '1.0') + '<br>Aprende. Compreende. Domina.<br><span class="tiny">Conta principal: ' + esc(a.owner) + '</span></div></div>';
      void isAdminView;
      $('#pfSwitch').onclick = () => this.profiles.length > 1 ? this.chooseProfile() : UI.toast('Só existe um perfil. Adicione outro em «Perfis familiares».');
      $('#pfEdit').onclick = () => this.editProfile(p);
      $('#pfAdd').onclick = async () => { if (await this.requireAdmin()) this.editProfile(null); };
      $$('[data-pf]', v).forEach(b => b.onclick = async () => {
        const x = this.profiles.find(y => y.id === b.dataset.pf);
        if (x.id === p.id) return this.editProfile(x);
        if (!await this.requireAdmin()) return;
        UI.sheet('<h3>' + esc(x.name) + '</h3><div class="list mt"><button class="li" data-a="prog">' + icon('chart') + '<span class="grow">Acompanhar progresso</span></button><button class="li" data-a="edit">' + icon('edit') + '<span class="grow">Editar perfil e permissões</span></button><button class="li" data-a="use">' + icon('user') + '<span class="grow">Entrar neste perfil</span></button><button class="li" data-a="del" style="color:var(--red)">' + icon('trash') + '<span class="grow">Eliminar perfil</span></button></div>', (el, close) => {
          $$('[data-a]', el).forEach(bb => bb.onclick = async () => {
            close();
            const act = bb.dataset.a;
            if (act === 'prog') { if (!x.permissions.parentCanView && x.id !== p.id) return UI.toast('Este perfil não autorizou a consulta do progresso.'); Modules.parentView(x); }
            if (act === 'edit') this.editProfile(x, false, true);
            if (act === 'use') this.useProfile(x);
            if (act === 'del' && await UI.confirm('Eliminar perfil', 'Todos os dados de «' + x.name + '» (aulas, progresso, avaliações) serão eliminados deste telemóvel.', 'Eliminar', true)) {
              await Store.deleteProfileData(x.id); this.profiles = this.profiles.filter(y => y.id !== x.id); await this.saveProfiles(); this.route(); UI.toast('Perfil eliminado.');
            }
          });
        });
      });
      $$('#sTheme button').forEach(b => b.onclick = async () => { st.theme = b.dataset.v; await this.saveAccount(); this.route(); });
      $$('#sFont button').forEach(b => b.onclick = async () => { st.fontScale = +b.dataset.v; await this.saveAccount(); this.route(); });
      $('#sVoice').onchange = async e => { p.prefs.voice = e.target.value; await this.saveProfiles(); };
      $('#sRate').oninput = e => { $('#rateV').textContent = (+e.target.value).toFixed(2) + '×'; };
      $('#sRate').onchange = async e => { p.prefs.rate = +e.target.value; await this.saveProfiles(); };
      $('#sTest').onclick = () => { Platform.stopSpeaking(); Platform.speak('Olá! Eu sou o MENTOR IA. Aprende, compreende, domina.', { rate: p.prefs.rate, voice: p.prefs.voice, onError: () => UI.toast('A síntese de voz não está disponível.') }); };
      $('#sDaily').onchange = async e => { p.prefs.dailyMinutes = Math.max(5, Math.min(600, +e.target.value || 30)); await this.saveProfiles(); UI.toast('Objectivo guardado.'); };
      $('#sSave').onclick = async () => {
        const u = $('#sUrl').value.trim();
        if (u && !/^https:\/\//i.test(u) && !/^http:\/\/(localhost|127\.|10\.|192\.168\.)/i.test(u)) return UI.toast('Use um endereço seguro (https://).');
        if (!await this.requireAdmin()) return;
        st.backendUrl = u; st.backendToken = $('#sTok').value.trim(); await this.saveAccount(); UI.toast('Configuração do servidor guardada.');
      };
      $('#sPing').onclick = async () => {
        const out = $('#sStatus'); out.textContent = 'A testar…';
        try { const r = await AI.health(); out.innerHTML = '<span style="color:var(--teal)">● Ligado.</span> Fornecedor de IA: ' + esc(r.ai_provider || '—') + (r.ai_ready ? '' : ' (sem chave configurada no servidor)'); }
        catch (e) { out.innerHTML = '<span style="color:var(--red)">● ' + esc(e.message) + '</span>'; }
      };
      $('#dExp').onclick = async () => {
        if (!await this.requireAdmin()) return;
        const data = await Store.exportAll();
        await Platform.saveFile('mentor-ia-copia-' + new Date().toISOString().slice(0, 10) + '.json', new Blob([JSON.stringify(data)], { type: 'application/json' }), 'application/json');
        UI.toast('Cópia de segurança criada.');
      };
      $('#dImp').onclick = async () => { if (await this.requireAdmin()) $('#dImpF').click(); };
      $('#dImpF').onchange = async e => {
        const f = e.target.files[0]; if (!f) return;
        try {
          const obj = JSON.parse(await f.text());
          if (!await UI.confirm('Restaurar cópia', 'Os dados da cópia serão juntos aos actuais, substituindo os que tiverem o mesmo identificador.', 'Restaurar')) return;
          await Store.importAll(obj); UI.toast('Cópia restaurada. A reiniciar…'); setTimeout(() => location.reload(), 900);
        } catch (err) { UI.toast(err.message || 'Ficheiro inválido.'); }
      };
      $('#dDelP').onclick = async () => {
        if (!await UI.confirm('Eliminar dados do perfil', 'Serão eliminadas todas as aulas, avaliações e progresso de «' + p.name + '». O perfil mantém-se.', 'Eliminar', true)) return;
        await Store.deleteProfileData(p.id); this.index = []; this.lessonCache = {}; UI.toast('Dados eliminados.'); this.go('#/inicio');
      };
      $('#dDelAll').onclick = async () => {
        if (!await this.requireAdmin()) return;
        if (!await UI.confirm('Eliminar tudo', 'Todos os perfis, aulas e progresso serão eliminados deste telemóvel. Esta acção não pode ser desfeita.', 'Eliminar tudo', true)) return;
        await Store.wipe(); location.hash = ''; location.reload();
      };
    },
    editProfile(x, first, asAdmin) {
      const isNew = !x;
      x = x || this.newProfileObj('', this.profile ? this.profile.level : LEVELS[1], false);
      UI.sheet('<h3>' + (isNew ? 'Novo perfil de aprendizagem' : 'Editar perfil') + '</h3>' +
        '<label class="f">Nome de apresentação</label><input class="input" id="peName" value="' + esc(x.name) + '">' +
        '<label class="f">Nível de ensino</label><select class="input" id="peLevel">' + LEVELS.map(l => '<option ' + (x.level === l ? 'selected' : '') + '>' + esc(l) + '</option>').join('') + '</select>' +
        '<label class="f">Disciplinas (separadas por vírgulas)</label><input class="input" id="peSubj" value="' + esc((x.subjects || []).join(', ')) + '">' +
        '<label class="check"><input type="checkbox" id="peMinor" ' + (x.minor ? 'checked' : '') + '> Perfil de um menor de 18 anos</label>' +
        '<div id="peMinorBox" style="display:' + (x.minor ? 'block' : 'none') + '" class="card flat tight"><b class="small">Controlo parental</b>' +
        '<label class="check small"><input type="checkbox" id="peAI" ' + (x.permissions.allowAI ? 'checked' : '') + '> Permitir o Professor IA e funções que enviam texto para o servidor</label>' +
        '<label class="check small"><input type="checkbox" id="peWeb" ' + (x.permissions.allowWeb ? 'checked' : '') + '> Permitir pesquisa na Internet e links</label>' +
        '<label class="check small"><input type="checkbox" id="peConsent" ' + (x.consentAt ? 'checked' : '') + '> Sou o responsável legal e autorizo a criação deste perfil e o tratamento dos dados de aprendizagem descrito nesta app</label></div>' +
        '<label class="check"><input type="checkbox" id="peView" ' + (x.permissions.parentCanView ? 'checked' : '') + '> O responsável pode acompanhar o progresso deste perfil</label>' +
        '<label class="f">PIN do perfil (opcional, 4 a 8 dígitos; deixe vazio para manter' + (x.pinHash ? ' — escreva 0 para remover' : '') + ')</label><input class="input" id="pePin" type="password" inputmode="numeric" maxlength="8">' +
        '<div class="btnrow mt2">' + (first ? '' : '<button class="btn ghost" data-close>Cancelar</button>') + '<button class="btn" id="peSave">Guardar</button></div>', (el, close) => {
        $('#peMinor').onchange = e => { $('#peMinorBox').style.display = e.target.checked ? 'block' : 'none'; };
        $('#peSave').onclick = async () => {
          const name = $('#peName').value.trim();
          if (!name) return UI.toast('Indique o nome.');
          const minor = $('#peMinor').checked;
          if (minor && !$('#peConsent').checked) return UI.toast('Para um perfil de menor é necessário o consentimento do responsável.');
          const pin = $('#pePin').value.trim();
          if (pin && pin !== '0' && !/^\d{4,8}$/.test(pin)) return UI.toast('O PIN deve ter entre 4 e 8 dígitos.');
          // alterações de permissões de um menor exigem o responsável
          if (!isNew && x.minor && !asAdmin && (($('#peAI').checked !== x.permissions.allowAI) || ($('#peWeb').checked !== x.permissions.allowWeb) || !minor) && !await this.requireAdmin()) return;
          x.name = name; x.level = $('#peLevel').value; x.minor = minor;
          x.subjects = $('#peSubj').value.split(',').map(s => s.trim()).filter(Boolean);
          x.permissions = { allowAI: minor ? $('#peAI').checked : true, allowWeb: minor ? $('#peWeb').checked : true, parentCanView: $('#peView').checked };
          if (minor && !x.consentAt) x.consentAt = Date.now();
          if (pin === '0') x.pinHash = null; else if (pin) x.pinHash = await sha256(pin);
          if (isNew) this.profiles.push(x);
          await this.saveProfiles();
          close();
          if (first || !this.profile) return this.useProfile(x);
          UI.toast(isNew ? 'Perfil criado.' : 'Perfil actualizado.');
          this.route();
        };
      });
    }
  };

  document.addEventListener('DOMContentLoaded', () => App.init().catch(e => {
    document.body.innerHTML = '<div style="padding:24px;font-family:sans-serif"><h2>MENTOR IA</h2><p>Não foi possível iniciar a aplicação: ' + esc(e.message) + '</p></div>';
  }));
})(window);

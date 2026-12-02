/* MENTOR IA — módulos de estudo (parte 1) */
(function (root) {
  'use strict';
  const M = root.Modules = {};
  const SELF = ['Ainda não aprendi', 'Estou a aprender', 'Já compreendo', 'Preciso de rever', 'Domino o conceito'];
  const SELF_C = ['r', '', 'v', 'a', 't'];
  M.SELF = SELF;
  const STATE_C = ['#C9CFDD', '#9C93EA', '#6556D9', '#2FB5C9', '#20B8A5'];

  M.open = function (v, l, mod, args) {
    const map = { analise: M.analysis, resumo: M.summary, mapa: M.mindmap, conceitos: M.concepts, flashcards: M.flashcards, professor: M.tutor, audio: M.audio, video: M.video, avaliacao: M.quiz, mestre: M.master, original: M.original };
    const fn = map[mod];
    if (!fn) { v.innerHTML = App.empty('Módulo desconhecido.'); return; }
    return fn(v, l, args || []);
  };
  M.head = function (l, title, sub, right) { return App.top(title, sub || l.title, '#/aula/' + l.id, right); };
  M.bind = function (v) { App.bindBack(v); $$('[data-go]', v).forEach(b => b.onclick = () => App.go(b.dataset.go)); };

  // ---------- estado de domínio por aula ----------
  M.lessonStates = async function (l, pid) {
    const m = (await Store.pget('mastery', {}, pid))[l.id] || {};
    const counts = [0, 0, 0, 0, 0];
    const per = {};
    l.analysis.keywords.forEach(k => { const s = Assess.masteryState(m[k.key]); per[k.key] = s; counts[s]++; });
    return { counts, per, ev: m };
  };
  M.stateBar = function (counts) {
    const tot = counts.reduce((a, b) => a + b, 0) || 1;
    return '<div class="stack" role="img" aria-label="Distribuição dos conceitos por estado">' + counts.map((c, i) => c ? '<i class="st' + i + '" style="width:' + (c / tot * 100) + '%"></i>' : '').join('') + '</div>' +
      '<div class="legend">' + Assess.STATES.map((s, i) => '<span style="--c:' + STATE_C[i] + '">' + s + ': <b>' + counts[i] + '</b></span>').join('') + '</div>';
  };
  M.stateCard = function (stats) {
    return '<div class="card"><div class="grid3" style="margin-bottom:12px"><div class="stat"><b>' + stats.lessons + '</b><small>matérias</small></div><div class="stat"><b>' + stats.counts[4] + '</b><small>conceitos dominados</small></div><div class="stat"><b>' + stats.due + '</b><small>revisões pendentes</small></div></div>' +
      M.stateBar(stats.counts) + '<p class="tiny muted" style="margin-bottom:0">Os estados dependem de evidências (respostas correctas, aplicação e explicações no Modo Mestre), não do tempo de utilização.</p></div>';
  };

  // ---------- painel da aula ----------
  M.hub = async function (v, l) {
    const A = l.analysis;
    const st = await M.lessonStates(l);
    const steps = [['COMPREENDER', 'resumo'], ['RELACIONAR', 'mapa'], ['MEMORIZAR', 'flashcards'], ['EXPLICAR', 'mestre'], ['APLICAR', 'avaliacao'], ['DOMINAR', 'mestre']];
    const results = (await Store.pget('results', [])).filter(r => r.lessonId === l.id);
    const done = { resumo: !!(l.seen && l.seen.resumo), mapa: !!(l.seen && l.seen.mapa), flashcards: st.counts.slice(1).some(x => x) && Object.values(st.ev).some(e => e.studied), mestre: results.some(r => r.type === 'mestre'), avaliacao: results.some(r => r.type === 'avaliacao') };
    const stepState = [done.resumo, done.mapa, done.flashcards, done.mestre, done.avaliacao, st.counts[4] > 0];
    const nextI = stepState.findIndex(x => !x);
    const mods = [
      ['analise', 'spark', 'Análise', A.docType, 'd'], ['resumo', 'summary', 'Resumos', '3 níveis', 't'], ['mapa', 'map', 'Mapa mental', 'Interactivo', 'v'],
      ['conceitos', 'key', 'Conceitos', A.keywords.length + ' palavras-chave', 'a'], ['flashcards', 'flip', 'Flashcards', 'Memorização activa', 't'], ['professor', 'tutor', 'Professor IA', AI.configured() ? 'Texto e voz' : 'Modo documento', 'v'],
      ['audio', 'audio', 'Aula áudio', 'Narração', 'd'], ['video', 'video', 'Videoaula', 'Diapositivos animados', 'a'], ['avaliacao', 'quiz', 'Avaliação', '5 níveis', 'r'],
      ['mestre', 'master', 'Modo Mestre', 'Ensina-me a ensinar', 't'], ['original', 'book', 'Documento', 'Texto original', 'd']
    ];
    v.innerHTML = '<div class="screen" style="padding-top:0">' + App.top(l.title, [l.subject, l.level].filter(Boolean).join(' · '), '#/biblioteca', '<button class="iconbtn" id="hubMore" aria-label="Opções">' + icon('edit') + '</button>') +
      '<div class="card hero"><div class="chips"><span class="chip" style="background:rgba(255,255,255,.14);color:#fff">' + esc(A.docType) + '</span>' + (l.sourceName ? '<span class="chip" style="background:rgba(255,255,255,.1);color:#fff">' + esc(l.sourceName) + '</span>' : '') + '</div>' +
      '<div class="grid3 mt"><div class="stat"><b>' + A.sections.length + '</b><small class="sub">secções</small></div><div class="stat"><b>' + A.keywords.length + '</b><small class="sub">conceitos</small></div><div class="stat"><b>' + A.stats.readingMinutes + ' min</b><small class="sub">leitura</small></div></div></div>' +
      '<div class="sec"><h3>Percurso de aprendizagem</h3></div><div class="card tight"><div class="chips">' + steps.map((s, i) => '<button class="chip ' + (stepState[i] ? 't' : i === nextI ? 'v' : '') + '" data-go="#/aula/' + l.id + '/' + s[1] + '">' + (stepState[i] ? '✓ ' : '') + s[0] + '</button>' + (i < 5 ? '<span class="tiny muted">→</span>' : '')).join('') + '</div>' +
      (nextI >= 0 ? '<p class="small" style="margin-bottom:0">Próximo passo recomendado: <b>' + steps[nextI][0].toLowerCase() + '</b>.</p>' : '<p class="small" style="margin-bottom:0">Percurso completo. Mantém as revisões em dia.</p>') + '</div>' +
      '<div class="sec"><h3>Domínio desta matéria</h3></div><div class="card">' + M.stateBar(st.counts) + '</div>' +
      '<div class="sec"><h3>Estudar</h3></div><div class="grid2 wide">' + mods.map(m => '<button class="tile" data-go="#/aula/' + l.id + '/' + m[0] + '"><span class="ic ' + m[4] + '">' + icon(m[1]) + '</span><b>' + m[2] + '</b><small>' + esc(m[3]) + '</small></button>').join('') + '</div>' +
      (A.gaps.length ? '<div class="sec"><h3>Limitações detectadas no documento</h3></div><div class="warn">' + A.gaps.slice(0, 3).map(g => esc(g.text)).join('<br>') + (A.gaps.length > 3 ? '<br><a href="#/aula/' + l.id + '/analise">Ver todas</a>' : '') + '</div>' : '') +
      '</div>';
    M.bind(v);
    $('#hubMore').onclick = () => App.lessonActions(l.id, () => App.route());
  };

  // ---------- fonte original ----------
  M.showSource = function (l, ref) {
    const base = String(ref).replace(/\s*\(notas\)$/, '');
    let blocks = l.blocks.filter(b => b.ref === ref || b.ref === base || (b.ref && b.ref.startsWith(base + '–')));
    if (!blocks.length) blocks = l.blocks.filter(b => b.ref && b.ref.includes(base));
    UI.sheet('<h3>Fonte original</h3><p class="small muted">' + esc(l.sourceName || l.title) + ' · ' + esc(ref) + '</p><div class="prose small">' +
      (blocks.length ? blocks.slice(0, 80).map(b => b.kind === 'h' ? '<h3>' + esc(b.text) + '</h3>' : '<p>' + esc(b.text) + '</p>').join('') : '<p class="muted">Não foi possível localizar o excerto.</p>') + '</div><button class="btn block mt" data-close>Fechar</button>');
  };
  M.original = function (v, l) {
    v.innerHTML = '<div class="screen" style="padding-top:0">' + M.head(l, 'Documento original') + '<div class="card prose">' +
      l.blocks.map(b => b.kind === 'h' ? '<h3>' + esc(b.text) + ' ' + UI.refs(b.ref) + '</h3>' : '<p>' + (b.bullet ? '• ' : '') + esc(b.text) + '</p>').join('') + '</div></div>';
    M.bind(v);
  };

  // ---------- análise ----------
  M.analysis = function (v, l) {
    const A = l.analysis;
    const sec = (t, body, n) => '<div class="sec"><h3>' + t + '</h3>' + (n != null ? '<span class="tiny muted">' + n + '</span>' : '') + '</div>' + body;
    v.innerHTML = '<div class="screen" style="padding-top:0">' + M.head(l, 'Análise da matéria') +
      '<div class="card"><div class="row"><div class="grow"><b>' + esc(A.docType) + '</b><div class="small muted">' + A.stats.words + ' palavras · ' + A.stats.sentences + ' frases · ' + A.sections.length + ' secções</div></div></div></div>' +
      sec('Objectivos de aprendizagem', '<div class="card"><ul class="prose" style="margin:0;padding-left:1.1rem">' + A.objectives.map(o => '<li>' + esc(o.explicit ? o.text : 'Compreender: ' + o.text) + UI.refs(o.ref) + '</li>').join('') + '</ul><p class="tiny muted" style="margin-bottom:0">' + (A.objectives.some(o => o.explicit) ? 'Objectivos indicados no próprio documento.' : 'O documento não indica objectivos; foram derivados dos títulos das secções.') + '</p></div>') +
      sec('Estrutura', '<div class="list">' + A.sections.map(s => '<div class="li" style="cursor:default;padding-left:' + (10 + (s.level - 1) * 14) + 'px"><span class="grow small"><b>' + esc(s.title) + '</b><br><span class="tiny muted">' + s.sentences.length + ' frases</span></span>' + UI.refs(s.ref) + '</div>').join('') + '</div>', A.sections.length) +
      sec('Definições', A.definitions.length ? A.definitions.map(d => '<div class="def small"><b>' + esc(d.term) + '</b> — ' + esc(d.def) + UI.refs(d.ref) + '</div>').join('') : '<div class="note">Não foram encontradas definições explícitas.</div>', A.definitions.length) +
      sec('Palavras-chave', '<div class="chips">' + A.keywords.map(k => '<span class="chip ' + (k.defined ? 't' : '') + '">' + esc(k.term) + '</span>').join('') + '</div><p class="tiny muted">A verde: termos com definição no documento.</p>', A.keywords.length) +
      (A.formulas.length ? sec('Fórmulas', A.formulas.map(f => '<div class="card tight flat small" style="font-family:monospace;margin-bottom:6px">' + esc(f.text) + UI.refs(f.ref) + '</div>').join(''), A.formulas.length) : '') +
      sec('Exemplos', A.examples.length ? A.examples.slice(0, 12).map(e => '<p class="small">• ' + esc(e.text) + UI.refs(e.ref) + '</p>').join('') : '<div class="note">Sem exemplos explícitos no documento.</div>', A.examples.length) +
      sec('Relações entre conceitos', A.relations.length ? '<div class="list">' + A.relations.slice(0, 20).map(r => '<div class="li" style="cursor:default"><span class="grow small"><b>' + esc(r.a) + '</b> <span class="chip v">' + esc(r.type) + '</span> <b>' + esc(r.b) + '</b></span>' + UI.refs(r.ref) + '</div>').join('') + '</div>'
        : (A.associations.length ? '<p class="small muted">Sem relações causais explícitas. Conceitos que aparecem associados:</p><div class="chips">' + A.associations.slice(0, 12).map(a => '<span class="chip">' + esc(a.a) + ' ↔ ' + esc(a.b) + '</span>').join('') + '</div>' : '<div class="note">Não foram detectadas relações explícitas.</div>')) +
      sec('Possíveis lacunas', A.gaps.length ? A.gaps.map(g => '<div class="warn small" style="margin-bottom:6px">' + esc(g.text) + '</div>').join('') : '<div class="ok small">Não foram detectadas lacunas evidentes.</div>') +
      '<p class="note mt2">A análise é feita no telemóvel e usa apenas o conteúdo do documento. Nenhuma informação é inventada; cada elemento indica a sua origem.</p></div>';
    M.bind(v);
  };

  // ---------- resumos ----------
  M.summary = function (v, l, args) {
    let level = +(args[0] || 1);
    l.seen = l.seen || {}; if (!l.seen.resumo) { l.seen.resumo = Date.now(); App.saveLesson(l); }
    App.evidence(l.id, l.analysis.keywords.slice(0, 8).map(k => k.key), 'study');
    const draw = () => {
      const S = Analyse.buildSummary(l, level);
      const terms = l.analysis.keywords.map(k => k.term);
      const ai = (l.aiSummary || {})[level];
      v.innerHTML = '<div class="screen" style="padding-top:0">' + M.head(l, 'Resumos', null, '<button class="iconbtn" id="sPdf" aria-label="Exportar PDF">' + icon('download') + '</button>') +
        '<div class="seg">' + [1, 2, 3].map(n => '<button data-l="' + n + '" class="' + (n === level ? 'on' : '') + '">' + ['', 'Rápido', 'Explicativo', 'Aprofundado'][n] + '</button>').join('') + '</div>' +
        '<div class="card mt prose"><div class="lvl">Nível ' + level + ' — ' + S.label + '</div><h2 style="margin:4px 0 8px">' + esc(S.title) + '</h2>' +
        '<h3>Objectivos de aprendizagem</h3><ul>' + S.objectives.map(o => '<li>' + esc(o.t) + '</li>').join('') + '</ul>' +
        '<h3>Introdução</h3>' + (S.intro.length ? S.intro.map(x => '<p>' + UI.highlight(x.t, terms) + UI.refs(x.ref) + '</p>').join('') : '<p class="muted">Sem introdução identificável.</p>') +
        '<h3>Conceitos principais</h3>' + S.concepts.map(c => c.def ? '<div class="def"><b>' + esc(c.term) + '</b>: ' + esc(c.def) + UI.refs(c.ref) + '</div>' : '<p>• <b>' + esc(c.term) + '</b> <span class="tiny muted">(sem definição explícita no documento)</span></p>').join('') +
        '<h3>Desenvolvimento</h3>' + S.development.map(d => (S.development.length > 1 ? '<h4 style="margin:.8rem 0 .2rem">' + esc(d.title) + UI.refs(d.ref) + '</h4>' : '') + d.sentences.map(x => '<p>' + UI.highlight(x.t, terms) + UI.refs(x.ref) + '</p>').join('') +
          (d.formulas || []).map(f => '<p style="font-family:monospace;font-size:.9em">' + esc(f.t) + UI.refs(f.ref) + '</p>').join('') + (d.examples || []).map(e => '<p class="small"><i>Exemplo:</i> ' + esc(e.t) + UI.refs(e.ref) + '</p>').join('')).join('') +
        (S.relations.length ? '<h3>Relações</h3><ul>' + S.relations.map(r => '<li><b>' + esc(r.a) + '</b> ' + esc(r.type) + ' <b>' + esc(r.b) + '</b>' + UI.refs(r.ref) + '</li>').join('') + '</ul>' : '') +
        '<h3>Palavras-chave</h3><div class="chips">' + S.keywords.map(k => '<span class="chip v">' + esc(k) + '</span>').join('') + '</div>' +
        '<h3>Exemplos</h3>' + (S.examples.length ? S.examples.map(e => '<p>• ' + esc(e.t) + UI.refs(e.ref) + '</p>').join('') : '<p class="muted small">O documento não apresenta exemplos.</p>') +
        '<h3>Conclusões</h3>' + (S.conclusions.length ? S.conclusions.map(c => '<p>' + esc(c.t) + UI.refs(c.ref) + '</p>').join('') : '<p class="muted small">Não foi identificada uma conclusão no documento.</p>') +
        '<h3>Perguntas de revisão</h3><ol>' + S.questions.map(q => '<li>' + esc(q.q) + '</li>').join('') + '</ol>' +
        '<p class="note">' + esc(S.note) + '</p></div>' +
        '<div class="card mt"><div class="row"><span class="ic v" style="width:38px;height:38px;border-radius:12px;display:grid;place-items:center">' + icon('tutor') + '</span><div class="grow"><b class="small">Resumo redigido pelo Professor IA</b><div class="tiny muted">Reescreve o resumo de forma explicativa, adaptada ao nível ' + esc(l.level || '') + ', com base apenas no documento.</div></div></div>' +
        (ai ? '<div class="prose small mt" style="white-space:pre-wrap">' + esc(ai.text) + '</div><p class="tiny muted">Gerado em ' + UI.fmtDate(ai.at) + ' · ' + esc(ai.model || '') + '</p>' : '') +
        '<button class="btn soft block mt" id="sAi">' + (ai ? 'Gerar de novo' : 'Gerar com IA') + '</button><p class="tiny muted" id="sAiSt">' + (AI.status().ok ? '' : esc(AI.status().why)) + '</p></div></div>';
      M.bind(v);
      $$('[data-l]', v).forEach(b => b.onclick = () => { level = +b.dataset.l; history.replaceState(null, '', '#/aula/' + l.id + '/resumo/' + level); draw(); });
      $('#sPdf').onclick = () => M.summaryPdf(l, S, ai);
      $('#sAi').onclick = async () => {
        const b = $('#sAi'); b.disabled = true; b.textContent = 'A gerar…';
        try {
          const r = await AI.call('/lessons/analyse', { task: 'summary', level, title: l.title, text: M.lessonText(l, 24000), education_level: l.level });
          l.aiSummary = l.aiSummary || {}; l.aiSummary[level] = { text: r.text, model: r.model, at: Date.now() }; await App.saveLesson(l); draw();
        } catch (e) { $('#sAiSt').textContent = e.message; b.disabled = false; b.textContent = 'Gerar com IA'; }
      };
    };
    draw();
  };
  M.lessonText = function (l, max) {
    let t = l.blocks.map(b => (b.kind === 'h' ? '\n## ' : '') + b.text + (b.ref ? ' [' + b.ref + ']' : '')).join('\n');
    return max && t.length > max ? t.slice(0, max) + '\n[…texto truncado…]' : t;
  };
  M.pdfSafe = s => String(s || '').replace(/[→⇒]/g, '->').replace(/[←]/g, '<-').replace(/[↔]/g, '<->').replace(/[•]/g, '-').replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/[^\x00-\xFF€…—–«»]/g, '');
  M.summaryPdf = async function (l, S, ai) {
    const { jsPDF } = root.jspdf;
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    const W = 210, mx = 18, maxW = W - 2 * mx;
    let y = 20;
    const page = () => { if (y > 275) { doc.addPage(); y = 20; } };
    const text = (t, size, style, color, gap) => {
      doc.setFont('helvetica', style || 'normal'); doc.setFontSize(size || 10.5); doc.setTextColor.apply(doc, color || [16, 26, 51]);
      doc.splitTextToSize(M.pdfSafe(t), maxW).forEach(line => { page(); doc.text(line, mx, y); y += (size || 10.5) * 0.45; });
      y += gap == null ? 1.5 : gap;
    };
    doc.setFillColor(16, 26, 51); doc.rect(0, 0, W, 14, 'F');
    doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.text('MENTOR IA', mx, 9); doc.setFont('helvetica', 'normal'); doc.text('Aprende. Compreende. Domina.', W - mx, 9, { align: 'right' });
    y = 26;
    text(S.label + ' (nível ' + S.level + ')', 9, 'bold', [101, 86, 217], 0);
    text(S.title, 18, 'bold', null, 3);
    text([l.subject, l.level, UI.fmtDate(Date.now())].filter(Boolean).join(' · '), 9, 'normal', [132, 144, 168], 4);
    const h = t => { y += 2; text(t, 12.5, 'bold', [101, 86, 217], 1); };
    const r = x => x.ref ? ' [' + x.ref + ']' : '';
    h('Objectivos de aprendizagem'); S.objectives.forEach(o => text('- ' + o.t));
    h('Introdução'); S.intro.forEach(x => text(x.t + r(x)));
    h('Conceitos principais'); S.concepts.forEach(c => text(c.def ? c.term + ': ' + c.def + r(c) : '- ' + c.term + ' (sem definição explícita no documento)'));
    h('Desenvolvimento'); S.development.forEach(d => { if (S.development.length > 1) text(d.title, 11, 'bold', null, 0.5); d.sentences.forEach(x => text(x.t + r(x))); (d.formulas || []).forEach(f => text(f.t + r(f), 10, 'italic')); (d.examples || []).forEach(e => text('Exemplo: ' + e.t + r(e), 10, 'italic')); });
    if (S.relations.length) { h('Relações'); S.relations.forEach(x => text('- ' + x.a + ' ' + x.type + ' ' + x.b + r(x))); }
    h('Palavras-chave'); text(S.keywords.join(' · '));
    h('Exemplos'); S.examples.length ? S.examples.forEach(e => text('- ' + e.t + r(e))) : text('O documento não apresenta exemplos.', 10, 'italic');
    h('Conclusões'); S.conclusions.length ? S.conclusions.forEach(c => text(c.t + r(c))) : text('Não foi identificada uma conclusão no documento.', 10, 'italic');
    h('Perguntas de revisão'); S.questions.forEach((q, i) => text((i + 1) + '. ' + q.q));
    if (ai) { h('Resumo redigido pelo Professor IA'); text(ai.text); }
    y += 4; text(S.note + ' Fonte: ' + (l.sourceName || l.title) + '.', 8.5, 'italic', [132, 144, 168]);
    const n = doc.getNumberOfPages();
    for (let i = 1; i <= n; i++) { doc.setPage(i); doc.setFontSize(8); doc.setTextColor(132, 144, 168); doc.text('Página ' + i + ' de ' + n, W / 2, 290, { align: 'center' }); }
    const name = 'Resumo-' + S.level + '-' + l.title.replace(/[^\p{L}\p{N}]+/gu, '-').slice(0, 50) + '.pdf';
    await Platform.saveFile(name, doc.output('blob'), 'application/pdf');
    if (!Platform.isAndroid()) UI.toast('PDF exportado: ' + name);
  };

  // ---------- laboratório de conceitos ----------
  M.concepts = async function (v, l) {
    const A = l.analysis;
    const st = await M.lessonStates(l);
    v.innerHTML = '<div class="screen" style="padding-top:0">' + M.head(l, 'Laboratório de conceitos', A.keywords.length + ' palavras-chave') +
      '<button class="btn teal block" data-go="#/aula/' + l.id + '/flashcards">' + icon('flip') + 'Estudar com flashcards</button>' +
      '<div class="list mt">' + A.keywords.map(k => {
        const self = l.conceptStatus[k.key];
        return '<button class="li" data-k="' + esc(k.key) + '"><span class="grow"><b class="small">' + esc(k.term) + '</b><br><span class="tiny muted">' + Assess.STATES[st.per[k.key]] + (self != null ? ' · ' + SELF[self] : '') + '</span></span>' +
          '<span style="width:10px;height:10px;border-radius:50%;background:' + STATE_C[st.per[k.key]] + '"></span>' + icon('chev', 'chev') + '</button>';
      }).join('') + '</div></div>';
    M.bind(v);
    $$('[data-k]', v).forEach(b => b.onclick = () => M.conceptSheet(l, b.dataset.k, () => M.concepts(v, l)));
  };
  M.conceptSheet = function (l, key, after) {
    const A = l.analysis;
    const k = A.keywords.find(x => x.key === key);
    const d = A.definitions.find(x => Analyse.norm(x.term) === key);
    const ex = A.examples.find(e => Analyse.termRegex(key).test(e.text));
    const rels = A.relations.filter(r => Analyse.norm(r.a) === key || Analyse.norm(r.b) === key);
    const assoc = A.associations.filter(a => Analyse.norm(a.a) === key || Analyse.norm(a.b) === key).map(a => Analyse.norm(a.a) === key ? a.b : a.a);
    const ctx = Analyse.searchLesson(l, k.term, 2);
    const ai = (l.conceptAI || {})[key];
    const q = d ? 'Sem olhar para o documento: o que é «' + k.term + '»?' : 'Em que contexto aparece «' + k.term + '» nesta matéria?';
    App.evidence(l.id, key, 'view');
    const row = (n, t, body) => '<div class="mt"><div class="lvl">' + n + '. ' + t + '</div><div class="small" style="margin-top:4px">' + body + '</div></div>';
    const aiMissing = '<span class="muted">' + (AI.status().ok ? 'Toque em «Completar com IA».' : 'Requer o Professor IA. ' + esc(AI.status().why)) + '</span>';
    UI.sheet('<h2>' + esc(k.term) + '</h2><div class="chips mt">' + (k.ref ? UI.refs(k.ref) : '') + '<span class="chip">' + k.freq + ' ocorrências</span></div>' +
      row(1, 'Termo técnico', '<b>' + esc(k.term) + '</b>') +
      row(2, 'Definição académica', d ? '<div class="def">' + esc(d.def) + UI.refs(d.ref) + '</div>' : '<span class="muted">O documento não apresenta uma definição explícita deste termo.</span>' + (ctx[0] ? '<div class="note mt">Contexto no documento: ' + esc(ctx[0].text) + UI.refs(ctx[0].ref) + '</div>' : '')) +
      row(3, 'Explicação em linguagem simples', ai && ai.simple ? esc(ai.simple) + ' <span class="chip v">IA</span>' : aiMissing) +
      row(4, 'Sinónimos', ai && ai.synonyms ? (ai.synonyms.length ? esc(ai.synonyms.join(', ')) : 'Não se aplica.') + ' <span class="chip v">IA</span>' : aiMissing) +
      row(5, 'Exemplo prático', ex ? esc(ex.text) + UI.refs(ex.ref) : ai && ai.example ? esc(ai.example) + ' <span class="chip v">IA · conhecimento externo</span>' : '<span class="muted">O documento não apresenta um exemplo.</span>') +
      row(6, 'Aplicação', ai && ai.application ? esc(ai.application) + ' <span class="chip v">IA</span>' : aiMissing) +
      row(7, 'Relação com outros conceitos', rels.length ? rels.map(r => '<div>• <b>' + esc(r.a) + '</b> ' + esc(r.type) + ' <b>' + esc(r.b) + '</b>' + UI.refs(r.ref) + '</div>').join('') : assoc.length ? 'Aparece associado a: ' + assoc.map(esc).join(', ') + '.' : '<span class="muted">Sem relações detectadas.</span>') +
      row(8, 'Pergunta de verificação', esc(q) + (d ? '<details class="mt"><summary class="small" style="cursor:pointer;color:var(--violet)">Ver resposta</summary><p>' + esc(d.def) + '</p></details>' : '')) +
      '<div class="mt2"><div class="lvl">Como te sentes com este conceito?</div><div class="chips mt">' + SELF.map((s, i) => '<button class="chip ' + (l.conceptStatus[key] === i ? (SELF_C[i] || 'v') : '') + '" data-self="' + i + '">' + s + '</button>').join('') + '</div>' +
      '<p class="tiny muted">A auto-avaliação ajuda a organizar o estudo, mas o «domínio demonstrado» só é atribuído com evidências (avaliações e Modo Mestre).</p></div>' +
      '<div class="btnrow mt"><button class="btn soft" id="cAi">' + icon('spark') + 'Completar com IA</button><button class="btn ghost" data-close>Fechar</button></div><p class="tiny muted" id="cAiSt"></p>', (el, close) => {
      $$('[data-self]', el).forEach(b => b.onclick = async () => {
        l.conceptStatus[key] = +b.dataset.self; await App.saveLesson(l);
        await App.evidence(l.id, key, 'study');
        const srs = await Store.pget('srs', {}); const ck = l.id + '|' + key;
        if (!srs[ck]) { srs[ck] = Assess.srsNew(); await Store.pset('srs', srs); }
        $$('[data-self]', el).forEach(x => x.className = 'chip ' + (x === b ? (SELF_C[+b.dataset.self] || 'v') : ''));
      });
      el.querySelector('#cAi').onclick = async () => {
        const s = el.querySelector('#cAiSt'); s.textContent = 'A consultar o Professor IA…';
        try {
          const r = await AI.call('/lessons/analyse', { task: 'concept', term: k.term, definition: d ? d.def : null, context: ctx.map(c => c.context).join(' '), title: l.title, education_level: l.level });
          l.conceptAI = l.conceptAI || {}; l.conceptAI[key] = r; await App.saveLesson(l);
          close(); M.conceptSheet(l, key, after);
        } catch (e) { s.textContent = e.message; }
      };
      const obs = new MutationObserver(() => { if (!document.body.contains(el)) { obs.disconnect(); after && after(); } });
      obs.observe(document.body, { childList: true });
    });
  };

  // ---------- flashcards (com revisão espaçada) ----------
  M.flashcards = async function (v, l, args) {
    const A = l.analysis;
    const mode = args[0] || 'todos';
    const srs = await Store.pget('srs', {});
    let deck = A.keywords.map(k => ({ k, d: A.definitions.find(x => Analyse.norm(x.term) === k.key), card: srs[l.id + '|' + k.key] }));
    if (mode === 'rever') deck = deck.filter(x => l.conceptStatus[x.k.key] === 3 || (x.card && x.card.due <= Date.now()));
    if (mode === 'novos') deck = deck.filter(x => l.conceptStatus[x.k.key] == null || l.conceptStatus[x.k.key] === 0);
    deck = Assess.shuffle(deck);
    let i = 0, flipped = false;
    const shell = () => '<div class="screen" style="padding-top:0">' + M.head(l, 'Flashcards') +
      '<div class="seg">' + [['todos', 'Todos'], ['rever', 'Para rever'], ['novos', 'Ainda não aprendi']].map(([k, t]) => '<button data-m="' + k + '" class="' + (k === mode ? 'on' : '') + '">' + t + '</button>').join('') + '</div><div id="fc"></div></div>';
    v.innerHTML = shell();
    M.bind(v);
    $$('[data-m]', v).forEach(b => b.onclick = () => App.go('#/aula/' + l.id + '/flashcards/' + b.dataset.m));
    const draw = () => {
      const box = $('#fc');
      if (!deck.length) { box.innerHTML = App.empty('Não há cartões neste grupo.', 'flip'); return; }
      if (i >= deck.length) { box.innerHTML = '<div class="card mt center"><h3>Sessão concluída</h3><p class="muted">Reviste ' + deck.length + ' cartões. As próximas revisões foram agendadas.</p><button class="btn mt" data-go="#/revisao">Ver calendário de revisão</button></div>'; $$('[data-go]', box).forEach(b => b.onclick = () => App.go(b.dataset.go)); return; }
      const c = deck[i];
      const back = c.d ? esc(c.d.def) + UI.refs(c.d.ref) : (() => { const s = Analyse.searchLesson(l, c.k.term, 1)[0]; return '<span class="tiny muted">Sem definição explícita. No documento:</span><br>' + (s ? esc(s.text) + UI.refs(s.ref) : ''); })();
      box.innerHTML = '<p class="small muted center mt">' + (i + 1) + ' de ' + deck.length + '</p><div class="flash' + (flipped ? ' flip' : '') + '" id="fcCard" role="button" aria-label="Virar cartão"><div class="inner"><div class="face front"><span class="tiny" style="opacity:.7;letter-spacing:.1em">CONCEITO</span><b>' + esc(c.k.term) + '</b><span class="tiny" style="opacity:.6;margin-top:14px">Toque para ver a definição</span></div><div class="face back"><div>' + back + '</div></div></div></div>' +
        (flipped ? '<p class="small center muted">Quão bem te lembraste?</p><div class="grid2"><button class="btn danger" data-g="1">Não sabia</button><button class="btn ghost" data-g="3">Difícil</button><button class="btn soft" data-g="4">Sabia</button><button class="btn teal" data-g="5">Fácil</button></div>'
          : '<button class="btn block" id="fcFlip">' + icon('flip') + 'Mostrar resposta</button>');
      $('#fcCard').onclick = () => { flipped = !flipped; draw(); };
      if ($('#fcFlip')) $('#fcFlip').onclick = () => { flipped = true; draw(); };
      $$('[data-g]', box).forEach(b => b.onclick = async () => {
        const g = +b.dataset.g;
        const all = await Store.pget('srs', {});
        const ck = l.id + '|' + c.k.key;
        all[ck] = Assess.srsReview(all[ck], g);
        await Store.pset('srs', all);
        await App.evidence(l.id, c.k.key, 'study');
        if (g <= 1) { l.conceptStatus[c.k.key] = 3; await App.saveLesson(l); }
        i++; flipped = false; draw();
      });
    };
    draw();
  };

  // ---------- Professor IA ----------
  M.tutor = function (v, l) {
    l.chats = l.chats || [];
    const st = AI.status();
    const sugg = ['Explica este assunto de forma simples.', 'Dá-me exemplos práticos.', 'Qual é a diferença entre estes conceitos?', 'Explica como se eu estivesse a aprender pela primeira vez.', 'Relaciona esta matéria com a anterior.', 'Faz-me perguntas para testar a minha compreensão.', 'Ajuda-me a resolver este exercício.', 'Explica o raciocínio passo a passo.'];
    v.innerHTML = '<div class="screen" style="padding-top:0">' + M.head(l, 'Professor IA', st.ok ? 'Usa prioritariamente o teu documento' : 'Modo documento (sem IA)', '<button class="iconbtn" id="tClear" aria-label="Limpar conversa">' + icon('trash') + '</button>') +
      (st.ok ? '' : '<div class="warn small">' + esc(st.why) + ' Enquanto isso, o professor responde com os <b>excertos mais relevantes do teu documento</b>, com a respectiva referência.</div>') +
      '<div class="chat mt" id="chat"></div><div class="suggest">' + sugg.map(s => '<button class="chip v" data-s="' + esc(s) + '">' + esc(s) + '</button>').join('') + '</div>' +
      '<div class="composer"><textarea class="input" id="tIn" rows="1" placeholder="Pergunta ao professor…"></textarea>' + (Platform.canListen() ? '<button class="iconbtn" id="tMic" aria-label="Ditar pergunta" style="height:48px;width:48px">' + icon('mic') + '</button>' : '') + '<button class="btn" id="tSend" aria-label="Enviar" style="min-width:48px;padding:0 14px">' + icon('chev') + '</button></div></div>';
    M.bind(v);
    const chat = $('#chat');
    const drawMsg = m => {
      const div = document.createElement('div');
      div.className = 'msg ' + (m.role === 'user' ? 'me' : 'ai');
      div.innerHTML = esc(m.text) + (m.sources && m.sources.length ? '<div class="src">Fontes no documento: ' + m.sources.map(s => UI.refs(s)).join(' ') + '</div>' : '') +
        (m.external ? '<div class="src">⚠ Esta resposta inclui conhecimento externo ao documento.</div>' : '') + (m.offline ? '<div class="src">Excertos do teu documento (sem IA).</div>' : '') +
        (m.role !== 'user' && Platform.ttsAvailable() ? '<div class="src"><button class="chip" data-speak>' + icon('speaker') + ' Ouvir</button></div>' : '');
      const sp = div.querySelector('[data-speak]');
      if (sp) sp.onclick = () => { Platform.stopSpeaking(); Platform.speak(m.text, { rate: App.profile.prefs.rate, voice: App.profile.prefs.voice }); };
      chat.appendChild(div);
    };
    if (!l.chats.length) drawMsg({ role: 'ai', text: 'Olá! Sou o teu professor para «' + l.title + '». Pergunta-me o que quiseres sobre esta matéria. Vou basear-me primeiro no teu documento e avisar-te sempre que usar conhecimento externo.' });
    l.chats.forEach(drawMsg);
    const send = async text => {
      text = (text || '').trim(); if (!text) return;
      $('#tIn').value = '';
      const um = { role: 'user', text, at: Date.now() };
      l.chats.push(um); drawMsg(um);
      const wait = document.createElement('div'); wait.className = 'msg ai'; wait.textContent = 'A pensar…'; chat.appendChild(wait);
      wait.scrollIntoView({ behavior: 'smooth' });
      const passages = Analyse.searchLesson(l, text + ' ' + l.title, 6);
      let am;
      if (AI.status().ok) {
        try {
          const r = await AI.call('/tutor/chat', {
            lesson: { title: l.title, subject: l.subject, education_level: l.level, keywords: l.analysis.keywords.slice(0, 25).map(k => k.term),
              definitions: l.analysis.definitions.slice(0, 20).map(d => ({ term: d.term, def: d.def, ref: d.ref })),
              passages: (passages.length ? passages : Analyse.searchLesson(l, l.analysis.keywords.slice(0, 5).map(k => k.term).join(' '), 6)).map(p => ({ text: p.context, ref: p.ref })) },
            messages: l.chats.slice(-12).map(m => ({ role: m.role === 'user' ? 'user' : 'assistant', content: m.text }))
          });
          am = { role: 'ai', text: r.reply, sources: r.sources || [], external: !!r.used_external_knowledge, at: Date.now() };
        } catch (e) { am = { role: 'ai', text: 'Não foi possível contactar o Professor IA: ' + e.message, at: Date.now(), error: true }; }
      } else {
        am = passages.length
          ? { role: 'ai', offline: true, text: 'Encontrei isto no teu documento:\n\n' + passages.slice(0, 3).map((p, i) => (i + 1) + '. ' + p.context).join('\n\n'), sources: passages.slice(0, 3).map(p => p.ref).filter(Boolean), at: Date.now() }
          : { role: 'ai', offline: true, text: 'Não encontrei no documento informação sobre essa pergunta. Tenta usar palavras que aparecem na matéria, ou configura o servidor de IA para explicações personalizadas.', at: Date.now() };
      }
      wait.remove();
      if (!am.error) l.chats.push(am);
      drawMsg(am);
      chat.lastChild.scrollIntoView({ behavior: 'smooth' });
      await App.saveLesson(l);
      App.evidence(l.id, l.analysis.keywords.filter(k => Analyse.termRegex(k.key).test(text)).map(k => k.key), 'study');
    };
    $('#tSend').onclick = () => send($('#tIn').value);
    $('#tIn').onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(e.target.value); } };
    $$('[data-s]', v).forEach(b => b.onclick = () => send(b.dataset.s));
    if ($('#tMic')) $('#tMic').onclick = async () => { try { $('#tIn').value = await Platform.listen(); } catch (e) { UI.toast(e.message); } };
    $('#tClear').onclick = async () => { if (await UI.confirm('Limpar conversa', 'A conversa com o professor nesta aula será apagada.', 'Limpar')) { l.chats = []; await App.saveLesson(l); M.tutor(v, l); } };
    if (chat.lastChild) chat.lastChild.scrollIntoView();
  };

  // ---------- Modo Mestre ----------
  M.master = async function (v, l, args) {
    const A = l.analysis;
    const st = await M.lessonStates(l);
    const target = args[0];
    if (!target) {
      v.innerHTML = '<div class="screen" style="padding-top:0">' + M.head(l, 'Modo Mestre', 'Ensina-me a ensinar') +
        '<div class="card hero"><h3 style="color:#fff">Explica a matéria pelas tuas palavras</h3><p class="small sub">Escolhe um conceito ou uma secção. O documento fica escondido: tens de explicar como se estivesses a ensinar alguém. Repetir definições decoradas não conta como domínio.</p></div>' +
        '<div class="sec"><h3>Conceitos</h3></div><div class="list">' + A.keywords.slice(0, 20).map(k => '<button class="li" data-t="k:' + esc(k.key) + '"><span class="grow small"><b>' + esc(k.term) + '</b><br><span class="tiny muted">' + Assess.STATES[st.per[k.key]] + '</span></span><span style="width:10px;height:10px;border-radius:50%;background:' + STATE_C[st.per[k.key]] + '"></span>' + icon('chev', 'chev') + '</button>').join('') + '</div>' +
        '<div class="sec"><h3>Secções</h3></div><div class="list">' + A.sections.filter(s => s.sentences.length >= 2).map(s => '<button class="li" data-t="s:' + s.id + '"><span class="grow small"><b>' + esc(s.title) + '</b></span>' + icon('chev', 'chev') + '</button>').join('') + '</div></div>';
      M.bind(v);
      $$('[data-t]', v).forEach(b => b.onclick = () => App.go('#/aula/' + l.id + '/mestre/' + encodeURIComponent(b.dataset.t)));
      return;
    }
    const t = decodeURIComponent(target);
    let title, expected, source, keys;
    if (t.startsWith('k:')) {
      const key = t.slice(2), k = A.keywords.find(x => x.key === key);
      const d = A.definitions.find(x => Analyse.norm(x.term) === key);
      const ctx = Analyse.searchLesson(l, k.term, 3);
      title = k.term; keys = [key];
      source = [d ? d.def : ''].concat(ctx.map(c => c.context)).join(' ');
      const assoc = A.associations.filter(a => Analyse.norm(a.a) === key || Analyse.norm(a.b) === key).slice(0, 2).map(a => Analyse.norm(Analyse.norm(a.a) === key ? a.b : a.a));
      expected = [key].concat(assoc).concat(Analyse.contentWords(d ? d.def : '').filter(w => w.length > 5 && !key.includes(w)).slice(0, 3));
    } else {
      const s = A.sections.find(x => x.id === t.slice(2));
      title = s.title;
      source = s.sentences.map(x => x.t).join(' ');
      keys = A.keywords.filter(k => k.sec === s.id).map(k => k.key);
      expected = keys.slice(0, 6);
      if (expected.length < 3) expected = expected.concat(A.keywords.filter(k => Analyse.termRegex(k.key).test(source) && !expected.includes(k.key)).slice(0, 4 - expected.length).map(k => k.key));
    }
    expected = Array.from(new Set(expected));
    v.innerHTML = '<div class="screen" style="padding-top:0">' + M.head(l, 'Modo Mestre', title) +
      '<div class="card"><div class="lvl">O teu desafio</div><h3 class="mt" style="margin-top:4px">Ensina-me «' + esc(title) + '»</h3><p class="small muted">Explica como se eu estivesse a aprender pela primeira vez. Relaciona ideias e dá pelo menos um exemplo.</p>' +
      '<textarea class="input mt" id="mIn" style="min-height:190px" placeholder="Escreve ou dita a tua explicação…"></textarea>' +
      '<div class="btnrow mt">' + (Platform.canListen() ? '<button class="btn ghost" id="mMic">' + icon('mic') + 'Ditar</button>' : '') + '<button class="btn teal" id="mGo">Avaliar explicação</button></div></div><div id="mRes"></div></div>';
    M.bind(v);
    if ($('#mMic')) $('#mMic').onclick = async () => { const b = $('#mMic'); b.disabled = true; try { const x = await Platform.listen(); const ta = $('#mIn'); ta.value = (ta.value ? ta.value.trim() + ' ' : '') + x; } catch (e) { UI.toast(e.message); } b.disabled = false; };
    $('#mGo').onclick = async () => {
      const text = $('#mIn').value.trim();
      if (Analyse.words(text).length < 8) return UI.toast('Escreve uma explicação com pelo menos algumas frases.');
      const local = Assess.evaluateExplanation(text, { expected, source, needsExample: true });
      let ai = null, aiErr = null;
      if (AI.status().ok) {
        $('#mRes').innerHTML = '<div class="card mt center"><div class="spinner"></div><p class="small">O Professor IA está a avaliar a exactidão científica…</p></div>';
        try { ai = await AI.call('/mastery/evaluate', { concept: title, explanation: text, reference_text: source.slice(0, 8000), expected_keywords: expected, education_level: l.level }); }
        catch (e) { aiErr = e.message; }
      }
      const pass = ai ? (ai.score >= 0.7 && !local.copied && ai.mastery_demonstrated !== false) : (local.score >= 0.75 && !local.copied);
      await App.evidence(l.id, keys, 'master', pass);
      await App.addResult({ lessonId: l.id, type: 'mestre', target: title, score: ai ? ai.score : local.score, ok: pass, ai: !!ai });
      const list = (arr, cls) => arr && arr.length ? '<ul style="margin:.3rem 0;padding-left:1.1rem">' + arr.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>' : '<p class="muted small" style="margin:.2rem 0">—</p>';
      const crit = ai && ai.criteria ? ai.criteria : local.criteria;
      $('#mRes').innerHTML = '<div class="card mt"><div class="row"><div class="grow"><div class="lvl">Resultado</div><h3>' + esc(ai ? ai.verdict : local.verdict) + '</h3></div><span class="chip ' + (pass ? 't' : 'a') + '">' + (pass ? 'Domínio demonstrado' : 'Continua a praticar') + '</span></div>' +
        '<div class="mt">' + Object.entries(crit).map(([k, val]) => '<div class="row small" style="margin:6px 0"><span class="grow">' + esc(k) + '</span><div class="bar" style="width:45%"><i style="width:' + Math.round(val * 100) + '%"></i></div></div>').join('') + '</div><hr>' +
        '<b class="small">O que explicaste correctamente</b>' + list(ai ? ai.correct : local.found.map(f => 'Usaste o conceito «' + f + '».')) +
        '<b class="small">O que ficou incompleto</b>' + list(ai ? ai.incomplete : local.notes.filter(n => !/^Usaste/.test(n))) +
        '<b class="small">Conceitos mal interpretados</b>' + (ai ? list(ai.misconceptions) : '<p class="small muted" style="margin:.2rem 0">A verificação da exactidão científica exige o Professor IA' + (aiErr ? ' (' + esc(aiErr) + ')' : '') + '.</p>') +
        '<b class="small">Palavras-chave omitidas</b>' + list(ai ? ai.missing_keywords : local.missing) +
        '<b class="small">O que precisas de rever</b>' + list(ai ? ai.to_review : (local.missing.length ? local.missing.map(m => 'Rever «' + m + '» no documento.') : [local.advice])) +
        (local.copied ? '<div class="bad small mt">A tua explicação repete o documento quase palavra por palavra (' + Math.round(local.copyRatio * 100) + '%). Para demonstrar domínio tens de explicar com as tuas palavras.</div>' : '') +
        '<p class="tiny muted mt">' + (ai ? 'Avaliação feita pelo Professor IA com base no documento.' : esc(local.disclaimer)) + '</p>' +
        '<details class="mt"><summary class="small" style="cursor:pointer;color:var(--violet)">Ver a matéria de referência</summary><p class="small">' + esc(source) + '</p></details>' +
        '<div class="btnrow mt"><button class="btn" id="mAgain">Nova oportunidade</button><button class="btn ghost" data-go="#/aula/' + l.id + '/mestre">Outro tema</button></div></div>';
      M.bind($('#mRes'));
      $('#mAgain').onclick = () => { $('#mRes').innerHTML = ''; $('#mIn').focus(); window.scrollTo({ top: 0, behavior: 'smooth' }); };
      $('#mRes').scrollIntoView({ behavior: 'smooth' });
    };
  };
})(window);

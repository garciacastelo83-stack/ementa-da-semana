/* MENTOR IA — Avaliação, Modo Mestre (avaliação local), Índice de Domínio e Revisão Espaçada */
(function (root) {
  'use strict';
  const A = (typeof module !== 'undefined' && module.exports) ? require('./analyse.js') : root.Analyse;

  const LEVELS = ['Conhecimento', 'Compreensão', 'Aplicação', 'Análise', 'Avaliação crítica'];

  function shuffle(arr, seed) {
    const a = arr.slice();
    let s = seed || Math.floor(Math.random() * 1e9);
    const rnd = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  function maskTerm(text, term) {
    const re = new RegExp(A.termRegex(A.norm(term)).source, 'giu');
    return text.replace(re, (m, p1) => p1 + '_____');
  }

  function normAns(s) { return A.stripAccents(A.norm(s)).replace(/[^\p{L}\p{N} ]/gu, '').replace(/\s+/g, ' ').trim(); }
  function sameTerm(a, b) {
    const x = normAns(a), y = normAns(b);
    if (!x || !y) return false;
    if (x === y) return true;
    const st = w => w.replace(/(oes|aes|ais|eis|is|es|s)$/, '');
    if (x.split(' ').map(st).join(' ') === y.split(' ').map(st).join(' ')) return true;
    // tolerância a pequenos erros ortográficos (distância de edição)
    return y.length > 5 && lev(x, y) <= Math.floor(y.length / 6);
  }
  function lev(a, b) {
    const m = a.length, n = b.length; if (!m) return n; if (!n) return m;
    let prev = Array.from({ length: n + 1 }, (_, j) => j);
    for (let i = 1; i <= m; i++) {
      const cur = [i];
      for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = cur;
    }
    return prev[n];
  }

  /** Gera uma avaliação a partir dos conteúdos analisados. Só usa frases do documento. */
  function generate(lesson, opts) {
    opts = opts || {};
    const An = lesson.analysis;
    const want = opts.count || 10;
    const levels = opts.levels || [0, 1, 2, 3];
    const defs = An.definitions.filter(d => A.termRegex(A.norm(d.term)).test(d.def));
    const allTerms = Array.from(new Set(An.keywords.map(k => k.term).concat(An.definitions.map(d => d.term))));
    const qs = [];
    let n = 0;
    const id = () => 'q' + (++n);
    const seed = opts.seed;

    // Conhecimento: escolha múltipla (definição → termo) e verdadeiro/falso
    if (levels.includes(0)) {
      shuffle(defs, seed).forEach(d => {
        const distract = shuffle(allTerms.filter(t => A.norm(t) !== A.norm(d.term) && !A.norm(t).includes(A.norm(d.term)) && !A.norm(d.term).includes(A.norm(t))), seed).slice(0, 3);
        if (distract.length < 2) return;
        const options = shuffle([d.term].concat(distract), seed);
        qs.push({ id: id(), type: 'mcq', level: 0, prompt: 'A que conceito corresponde esta descrição?', stem: maskTerm(d.def, d.term),
          options, answer: d.term, explain: d.def, ref: d.ref, concept: A.norm(d.term) });
      });
      shuffle(defs, seed).forEach((d, i) => {
        const other = allTerms.find(t => A.norm(t) !== A.norm(d.term) && !A.norm(t).includes(A.norm(d.term)) && !A.norm(d.term).includes(A.norm(t)));
        const makeFalse = i % 2 === 1 && other;
        const statement = makeFalse ? maskTerm(d.def, d.term).replace(/_____/, other) : d.def;
        qs.push({ id: id(), type: 'tf', level: 0, prompt: 'Verdadeiro ou falso?', stem: statement, answer: makeFalse ? 'Falso' : 'Verdadeiro',
          options: ['Verdadeiro', 'Falso'], explain: 'No documento: «' + d.def + '»' + (makeFalse ? ' A afirmação trocou «' + d.term + '» por «' + other + '».' : ''), ref: d.ref, concept: A.norm(d.term) });
      });
    }
    // Compreensão: correspondência e preenchimento de espaços
    if (levels.includes(1)) {
      if (defs.length >= 3) {
        const pairs = shuffle(defs, seed).slice(0, Math.min(4, defs.length)).map(d => ({ term: d.term, def: A.shortLabel(maskTerm(d.def, d.term), 160), ref: d.ref }));
        qs.push({ id: id(), type: 'match', level: 1, prompt: 'Faz corresponder cada conceito à sua descrição.', pairs,
          explain: pairs.map(p => p.term + ' → ' + p.def).join('\n'), concept: pairs.map(p => A.norm(p.term)) });
      }
      const sents = [];
      An.sections.forEach(s => s.sentences.forEach(x => sents.push(x)));
      const ranked = sents.slice().sort((a, b) => b.score - a.score);
      const usedK = new Set();
      ranked.forEach(x => {
        if (qs.filter(q => q.type === 'cloze').length >= 6) return;
        const k = An.keywords.find(k => !usedK.has(k.key) && A.termRegex(k.key).test(x.t));
        if (!k || A.words(x.t).length < 8) return;
        usedK.add(k.key);
        qs.push({ id: id(), type: 'cloze', level: 1, prompt: 'Completa o espaço em branco.', stem: maskTerm(x.t, k.key), answer: k.term,
          hint: 'Começa por «' + k.term.charAt(0).toUpperCase() + '» e tem ' + k.term.length + ' caracteres.', explain: x.t, ref: x.ref, concept: k.key });
      });
    }
    // Aplicação: explicar e exemplificar (resposta aberta)
    if (levels.includes(2)) {
      shuffle(An.keywords.slice(0, 10), seed).slice(0, 3).forEach(k => {
        const d = An.definitions.find(x => A.norm(x.term) === k.key);
        const ex = An.examples.find(e => A.termRegex(k.key).test(e.text));
        qs.push({ id: id(), type: 'open', level: 2, prompt: 'Explica por palavras tuas o que é «' + k.term + '» e dá um exemplo de aplicação.',
          model: [d ? d.def : null, ex ? ex.text : null].filter(Boolean).join(' '), expected: expectedTerms(An, k.key, d ? d.def : ''),
          ref: d ? d.ref : k.ref, concept: k.key, needsExample: true });
      });
    }
    // Análise: relações entre conceitos
    if (levels.includes(3)) {
      const labels = ['causa', 'leva a', 'influencia', 'permite', 'implica', 'inclui', 'contrasta com'];
      shuffle(An.relations, seed).slice(0, 4).forEach(r => {
        const opts2 = shuffle([r.type].concat(shuffle(labels.filter(l => l !== r.type), seed).slice(0, 3)), seed);
        qs.push({ id: id(), type: 'mcq', level: 3, prompt: 'Segundo o documento, qual é a relação entre os dois conceitos?', stem: '«' + r.a + '» ___ «' + r.b + '»',
          options: opts2, answer: r.type, explain: r.sentence, ref: r.ref, concept: [A.norm(r.a), A.norm(r.b)] });
      });
      if (!An.relations.length && An.associations.length) {
        An.associations.slice(0, 2).forEach(as => qs.push({ id: id(), type: 'open', level: 3, prompt: 'Analisa a relação entre «' + as.a + '» e «' + as.b + '». Como se ligam?',
          model: (A.searchLesson({ analysis: An }, as.a + ' ' + as.b, 2).map(x => x.text).join(' ')), expected: [A.norm(as.a), A.norm(as.b)], concept: [A.norm(as.a), A.norm(as.b)] }));
      }
    }
    // Avaliação crítica (exige IA para avaliar com rigor; localmente só verifica estrutura)
    if (levels.includes(4) && An.conclusions.length) {
      const c = An.conclusions[0];
      qs.push({ id: id(), type: 'open', level: 4, prompt: 'Concordas com esta conclusão? Justifica com argumentos da matéria.', stem: c.text,
        model: c.text, expected: A.contentWords(c.text).slice(0, 6), ref: c.ref, concept: null, critical: true });
    }
    // equilíbrio entre tipos e níveis
    const byType = {};
    qs.forEach(q => (byType[q.type + q.level] = byType[q.type + q.level] || []).push(q));
    const out = [];
    const buckets = Object.values(byType);
    let i = 0;
    while (out.length < want && buckets.some(b => b.length)) { const b = buckets[i % buckets.length]; if (b.length) out.push(b.shift()); i++; }
    return out.sort((a, b) => a.level - b.level);
  }

  function expectedTerms(An, key, def) {
    const set = new Set([key]);
    A.contentWords(def || '').filter(w => w.length > 4 && !key.includes(w)).slice(0, 6).forEach(w => set.add(w));
    An.associations.filter(a => A.norm(a.a) === key || A.norm(a.b) === key).slice(0, 2).forEach(a => set.add(A.norm(A.norm(a.a) === key ? a.b : a.a)));
    return Array.from(set);
  }

  /** Corrige uma resposta. Devolve {ok, partial, feedback:{result, correct, explain, error, advice}} */
  function check(q, answer) {
    if (q.type === 'mcq' || q.type === 'tf') {
      const ok = answer === q.answer;
      return { ok, score: ok ? 1 : 0, result: ok ? 'Correcto' : 'Incorrecto', correct: q.answer, explain: q.explain, ref: q.ref,
        error: ok ? null : 'Escolheste «' + answer + '».' + (q.type === 'mcq' && q.level === 0 ? ' Este conceito não corresponde à descrição apresentada.' : ''),
        advice: ok ? null : 'Revê a definição na origem (' + (q.ref || 'documento') + ') e cria um flashcard para este conceito.' };
    }
    if (q.type === 'cloze') {
      const ok = sameTerm(answer, q.answer);
      return { ok, score: ok ? 1 : 0, result: ok ? 'Correcto' : 'Incorrecto', correct: q.answer, explain: q.explain, ref: q.ref,
        error: ok ? null : (answer ? 'Escreveste «' + answer + '».' : 'Não respondeste.'), advice: ok ? null : 'Relê a frase completa e repara no contexto em que o termo aparece.' };
    }
    if (q.type === 'match') {
      const res = q.pairs.map(p => ({ term: p.term, ok: answer && answer[p.term] === p.def }));
      const nOk = res.filter(r => r.ok).length;
      const ok = nOk === q.pairs.length;
      return { ok, score: nOk / q.pairs.length, result: nOk + ' de ' + q.pairs.length + ' correspondências correctas', correct: q.pairs.map(p => p.term + ' → ' + p.def).join('\n'),
        explain: null, error: ok ? null : 'Erraste: ' + res.filter(r => !r.ok).map(r => r.term).join(', ') + '.', advice: ok ? null : 'Estuda estes conceitos no Laboratório de Conceitos.' };
    }
    if (q.type === 'open') {
      const ev = evaluateExplanation(answer, { expected: q.expected, source: q.model, needsExample: q.needsExample });
      return { ok: ev.score >= 0.6 && !ev.copied, partial: ev.score >= 0.35, score: ev.score, result: ev.verdict, correct: q.model || null,
        explain: ev.notes.join(' '), error: ev.missing.length ? 'Faltou referir: ' + ev.missing.join(', ') + '.' : null,
        advice: ev.advice, local: true };
    }
    return { ok: false, score: 0, result: 'Tipo de pergunta desconhecido' };
  }

  /** Avaliação local de uma explicação (Modo Mestre e respostas abertas).
   *  Mede cobertura de palavras-chave, relações, exemplos, clareza e cópia literal.
   *  NÃO avalia exactidão científica — isso exige o Professor IA (backend). */
  function evaluateExplanation(text, ctx) {
    text = A.clean(text || '');
    const W = A.words(text);
    const nW = W.length;
    const expected = (ctx.expected || []).map(A.norm);
    const found = [], missing = [];
    expected.forEach(t => { (A.termRegex(t).test(text) || A.termRegex(A.stripAccents(t)).test(A.stripAccents(text)) ? found : missing).push(t); });
    const coverage = expected.length ? found.length / expected.length : 0;
    const connectors = (text.match(/\b(porque|pois|logo|portanto|por isso|assim|então|consequentemente|devido a|causa|provoca|leva a|resulta|depende|permite|enquanto|ao contrário|tal como|ou seja|isto é|significa)\b/gi) || []).length;
    const hasExample = /\b(por exemplo|exemplo|imagina|imagine|como quando|é o caso|na prática|no dia a dia|tal como)\b/i.test(text);
    const sents = A.splitSentences(text);
    const avgLen = sents.length ? nW / sents.length : nW;
    // cópia literal: proporção de sequências de 5 palavras iguais ao texto de origem
    const src = A.words(ctx.source || '');
    const sh = new Set();
    for (let i = 0; i + 5 <= src.length; i++) sh.add(src.slice(i, i + 5).join(' '));
    let same = 0, tot = 0;
    for (let i = 0; i + 5 <= W.length; i++) { tot++; if (sh.has(W.slice(i, i + 5).join(' '))) same++; }
    const copyRatio = tot ? same / tot : 0;
    const copied = copyRatio > 0.55 && nW >= 8;

    const crit = {
      'Domínio das palavras-chave': coverage,
      'Relação entre ideias': Math.min(1, connectors / 3),
      'Utilização de exemplos': hasExample ? 1 : 0,
      'Clareza': nW < 12 ? 0.2 : (avgLen > 45 ? 0.5 : 1),
      'Desenvolvimento': Math.min(1, nW / 60)
    };
    let score = crit['Domínio das palavras-chave'] * 0.4 + crit['Relação entre ideias'] * 0.2 + crit['Utilização de exemplos'] * (ctx.needsExample === false ? 0.05 : 0.15) + crit['Clareza'] * 0.1 + crit['Desenvolvimento'] * 0.15;
    if (copied) score = Math.min(score, 0.3);
    score = +Math.min(1, score).toFixed(2);
    const notes = [];
    if (found.length) notes.push('Usaste correctamente: ' + found.join(', ') + '.');
    if (copied) notes.push('Grande parte da tua resposta repete literalmente o documento. Para demonstrar domínio, explica com as tuas palavras.');
    if (!hasExample && ctx.needsExample !== false) notes.push('Não apresentaste nenhum exemplo.');
    if (connectors === 0 && nW > 10) notes.push('Não relacionaste as ideias entre si (usa «porque», «logo», «leva a»…).');
    if (nW < 12) notes.push('A explicação é demasiado curta.');
    const advice = copied ? 'Fecha o documento e tenta explicar como se estivesses a ensinar um colega.'
      : score >= 0.75 ? 'Muito bem. Agora tenta aplicar o conceito a uma situação nova.'
      : missing.length ? 'Revê ' + missing.slice(0, 3).join(', ') + ' e tenta de novo.' : 'Desenvolve mais a explicação e relaciona as ideias.';
    const verdict = copied ? 'Repetição do documento — domínio não demonstrado'
      : score >= 0.75 ? 'Explicação sólida' : score >= 0.5 ? 'Explicação parcial' : score >= 0.3 ? 'Explicação incompleta' : 'Explicação insuficiente';
    return { score, verdict, found, missing, copied, copyRatio: +copyRatio.toFixed(2), hasExample, connectors, words: nW, criteria: crit, notes, advice,
      disclaimer: 'Avaliação automática local (palavras-chave, estrutura e originalidade). A exactidão científica só é avaliada com o Professor IA ligado.' };
  }

  // ---------- Índice de domínio ----------
  const STATES = ['Por iniciar', 'Em aprendizagem', 'Em consolidação', 'Bem compreendido', 'Domínio demonstrado'];
  function emptyEvidence() { return { viewed: 0, studied: 0, quizOk: 0, quizFail: 0, applied: 0, masterOk: 0, masterFail: 0, last: null, recent: [] }; }
  function addEvidence(ev, kind, ok) {
    ev = ev || emptyEvidence();
    if (kind === 'view') ev.viewed++;
    else if (kind === 'study') ev.studied++;
    else if (kind === 'quiz') ok ? ev.quizOk++ : ev.quizFail++;
    else if (kind === 'apply') ok ? (ev.applied++, ev.quizOk++) : ev.quizFail++;
    else if (kind === 'master') ok ? ev.masterOk++ : ev.masterFail++;
    if (kind === 'quiz' || kind === 'apply' || kind === 'master') { ev.recent = (ev.recent || []).concat([ok ? 1 : 0]).slice(-6); }
    ev.last = Date.now();
    return ev;
  }
  /** Estado 0..4 baseado apenas em evidências; o tempo de utilização não conta. */
  function masteryState(ev) {
    if (!ev) return 0;
    const recent = ev.recent || [];
    const recentFails = recent.slice(-3).filter(x => x === 0).length;
    let st = 0;
    if (ev.viewed || ev.studied) st = 1;
    if (ev.quizOk >= 1) st = 2;
    if (ev.quizOk >= 2 && ev.applied >= 1) st = 3;
    if (st >= 3 && ev.masterOk >= 1) st = 4;
    if (recentFails >= 2 && st > 2) st = 2; // erros recentes: volta a consolidação
    return st;
  }

  // ---------- Revisão espaçada (SM-2) ----------
  const DAY = 86400000;
  function srsNew() { return { ef: 2.5, interval: 0, reps: 0, due: Date.now(), lapses: 0, last: null }; }
  function srsReview(c, grade) { // grade 0..5
    c = Object.assign(srsNew(), c || {});
    if (grade < 3) { c.reps = 0; c.interval = 1; c.lapses++; }
    else {
      c.reps++;
      c.interval = c.reps === 1 ? 1 : c.reps === 2 ? 3 : Math.round(c.interval * c.ef);
    }
    c.ef = Math.max(1.3, c.ef + (0.1 - (5 - grade) * (0.08 + (5 - grade) * 0.02)));
    c.last = Date.now();
    c.due = startOfDay(Date.now()) + c.interval * DAY;
    return c;
  }
  function startOfDay(t) { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); }
  function isForgetting(c) { if (!c || !c.last) return false; const over = Date.now() - c.due; return over > Math.max(2, c.interval) * DAY || c.lapses >= 3; }

  const API = { LEVELS, STATES, generate, check, evaluateExplanation, sameTerm, emptyEvidence, addEvidence, masteryState, srsNew, srsReview, isForgetting, startOfDay, shuffle, DAY };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.Assess = API;
})(typeof window !== 'undefined' ? window : globalThis);

/* MENTOR IA — Motor de análise inteligente (local, determinístico)
 * Princípio: só usa o que está no documento. Nada é inventado.
 * Cada elemento produzido guarda a referência à origem (página, diapositivo ou secção).
 * Funciona no navegador (window.Analyse) e no Node (module.exports) para testes. */
(function (root) {
  'use strict';

  const STOP = new Set(('a à às ao aos as o os um uma uns umas de da das do dos dum duma num numa em no na nos nas ' +
    'por pela pelas pelo pelos para pra com sem sob sobre entre até após ante contra desde perante ' +
    'e ou mas nem que se porque pois porém contudo todavia entretanto logo portanto assim como quando onde ' +
    'enquanto embora caso conforme segundo também já ainda mais menos muito muita muitos muitas pouco pouca ' +
    'poucos poucas tão tanto tanta tantos tantas todo toda todos todas outro outra outros outras mesmo mesma ' +
    'mesmos mesmas cada qual quais cujo cuja cujos cujas este esta estes estas esse essa esses essas aquele ' +
    'aquela aqueles aquelas isto isso aquilo ele ela eles elas eu tu nós vós você vocês lhe lhes me te nos vos ' +
    'meu minha meus minhas teu tua teus tuas seu sua seus suas nosso nossa nossos nossas é são ser sendo sido ' +
    'era eram foi foram será serão seria seriam estar está estão estava estavam esteve estiveram ter tem têm ' +
    'tinha tinham teve tiveram haver há havia houve pode podem poderá poderão podia deve devem dever fazer faz ' +
    'fazem feito feita feitos feitas não sim só apenas bem mal muito sempre nunca aqui ali lá cá então depois antes ' +
    'agora hoje ontem amanhã cerca vez vezes tal tais através etc ex pág págs fig figura tabela capítulo secção ' +
    'seção parte ponto pontos exemplo exemplos forma formas modo tipo tipos caso casos maneira lado nível níveis ' +
    'grande grandes pequeno pequena novo nova novos novas primeiro primeira segundo segunda terceiro último última ' +
    'dois duas três quatro cinco seis sete oito nove dez qualquer quaisquer algum alguma alguns algumas nenhum ' +
    'nenhuma demais devido relação acordo base respeito através diz dizer dito sejam seja fosse fossem tenha tenham ' +
    'possa possam haja hajam vai vão ir sobretudo inclusive quanto quanta quantos quantas the of and to in is for').split(/\s+/));

  const PRONOUN_START = /^(isto|isso|aquilo|ele|ela|eles|elas|este|esta|estes|estas|esse|essa|esses|essas|que|o que|também|não|já|ainda|assim|aqui|ali|há|tal|onde|quando|como|porque|mas|se|nem|ou|e|é|isto é)$/i;

  const ABBR = ['Sr', 'Sra', 'Dr', 'Dra', 'Prof', 'Profª', 'Eng', 'Arq', 'art', 'Art', 'arts', 'n', 'nº', 'n.º', 'p', 'pp', 'pág', 'cf', 'etc', 'ex', 'Ex', 'vol', 'cap', 'fig', 'Fig', 'séc', 'a.C', 'd.C', 'i.e', 'e.g', 'al', 'Lda', 'S.A', 'aprox', 'min', 'máx', 'mín', 'obs', 'Obs'];

  // ---------- utilidades de texto ----------
  function clean(s) {
    return String(s || '')
      .replace(/­/g, '')
      .replace(/[‘’]/g, "'")
      .replace(/[“”]/g, '"')
      .replace(/\s+/g, ' ')
      .trim();
  }
  function norm(s) { return clean(s).toLowerCase(); }
  function stripAccents(s) { return s.normalize('NFD').replace(/[̀-ͯ]/g, ''); }

  function splitSentences(text) {
    let t = clean(text);
    if (!t) return [];
    // protege abreviaturas e números decimais
    const guard = '\u0001';
    ABBR.forEach(a => {
      const re = new RegExp('(^|[\\s(])(' + a.replace(/\./g, '\\.') + ')\\.(?=\\s)', 'g');
      t = t.replace(re, (m, p1, p2) => p1 + p2 + guard);
    });
    t = t.replace(/(\d)\.(\d)/g, '$1' + guard + '$2');
    t = t.replace(/\b([A-Z])\.(?=\s?[A-Z]\.)/g, '$1' + guard); // siglas A.B.C.
    const parts = t.split(/(?<=[.!?…])\s+(?=["'(«]?[A-ZÁÉÍÓÚÂÊÔÃÕÇÀ0-9•\-–])/u);
    return parts.map(p => p.split(guard).join('.').trim()).filter(p => p.length > 1);
  }

  function words(s) {
    return (norm(s).match(/[\p{L}\p{N}][\p{L}\p{N}'-]*/gu) || []);
  }
  function contentWords(s) { return words(s).filter(w => w.length >= 3 && !STOP.has(w) && !/^\d+$/.test(w)); }

  // ---------- detecção de títulos em texto simples ----------
  function looksLikeHeading(line, next, isolated) {
    const l = line.trim();
    if (!l || l.length > 90) return 0;
    if (/^#{1,6}\s/.test(l)) return l.match(/^#+/)[0].length;
    if (/^(cap[íi]tulo|parte|m[óo]dulo|unidade|tema|li[çc][ãa]o|sec[çc][ãa]o)\s+[\divxlc]+/i.test(l)) return 1;
    if (/^\d+(\.\d+){0,3}\.?\s+\S/.test(l) && !/[.;:,]$/.test(l) && l.split(' ').length <= 12) {
      const depth = (l.match(/^\d+(\.\d+)*/)[0].match(/\./g) || []).length;
      return Math.min(3, depth + 1);
    }
    const letters = l.replace(/[^\p{L}]/gu, '');
    if (letters.length >= 4 && letters === letters.toUpperCase() && l.split(' ').length <= 10) return 1;
    if (!/[.;,!?]$/.test(l) && l.split(' ').length <= 12 && /^[\p{Lu}]/u.test(l) && isolated) return 1;
    if (!/[.;:,!?]$/.test(l) && l.split(' ').length <= 8 && /^[\p{Lu}]/u.test(l) && next && next.trim().length > l.length * 1.5) return 2;
    return 0;
  }

  /** Converte texto simples em blocos {kind,level,text,ref} */
  function textToBlocks(text, ref) {
    const lines = String(text || '').replace(/\r/g, '').split('\n');
    const blocks = [];
    let buf = [];
    const flush = () => {
      if (buf.length) { blocks.push({ kind: 'p', text: clean(buf.join(' ').replace(/-\s+(?=\p{Ll})/gu, '')), ref: ref || null }); buf = []; }
    };
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (!line.trim()) { flush(); continue; }
      let next = '';
      for (let j = i + 1; j < lines.length; j++) if (lines[j].trim()) { next = lines[j]; break; }
      const isolated = (i === 0 || !lines[i - 1].trim()) && (i === lines.length - 1 || !lines[i + 1].trim());
      const h = looksLikeHeading(line, next, isolated);
      if (h && (buf.length === 0 || !line.trim().match(/^[\p{Ll}]/u))) {
        flush();
        blocks.push({ kind: 'h', level: h, text: clean(line.replace(/^#+\s*/, '')), ref: ref || null });
      } else if (/^\s*([-•*▪●◦]|\d+[).])\s+/.test(line)) {
        flush();
        blocks.push({ kind: 'p', text: clean(line.replace(/^\s*([-•*▪●◦])\s+/, '')), ref: ref || null, bullet: true });
      } else buf.push(line.trim());
    }
    flush();
    return blocks.filter(b => b.text);
  }

  // ---------- definições ----------
  const DEF_PATTERNS = [
    { re: /^(?:Designa-se|Denomina-se|Chama-se|Entende-se|Define-se)\s+(?:por\s+)?(.{2,60}?)\s+(?:o|a|os|as|ao|à|aos|às|como)\s+(.{10,})$/iu, t: 1, d: 2 },
    { re: /^(.{2,70}?)\s+(?:consiste|consistem)\s+(?:em|no|na|nos|nas|num|numa|nuns|numas)\s+(.{8,})$/iu, t: 1, d: 0 },
    { re: /^(.{2,70}?)\s+(?:corresponde|correspondem|refere-se|referem-se|diz respeito)\s+(?:a|ao|à|aos|às)\s+(.{8,})$/iu, t: 1, d: 0 },
    { re: /^(.{2,70}?)\s+(?:define-se|definem-se|caracteriza-se|caracterizam-se)\s+(?:como|por|pela|pelo)\s+(.{8,})$/iu, t: 1, d: 0 },
    { re: /^(.{2,70}?)\s+(?:significa|significam|designa|designam|representa|representam)\s+(.{8,})$/iu, t: 1, d: 0 },
    { re: /^(.{2,60}?)\s+(?:é|são)\s+(?:um|uma|uns|umas|o|a|os|as|o conjunto|a capacidade|a ciência|o processo|todo|toda)\b\s*(.{8,})$/iu, t: 1, d: 0 },
    { re: /^(?:O|A|Os|As)\s+((?:[\p{L}-]+\s+){0,3}[\p{L}-]+)\s+(?:é|são)\s+(?!exemplos?\b|muito\b|mais\b|também\b|important|fundamenta|essencia|necessári|frequente|usad|utilizad|considerad)(.{8,})$/u, t: 1, d: 0, article: true },
    { re: /^(.{2,50}?)\s*[:–—-]\s+(.{12,})$/u, t: 1, d: 0, glossary: true }
  ];

  function cleanTerm(t) {
    let s = clean(t).replace(/^[\s"'«(]+|[\s"'»),;:.]+$/g, '');
    for (let k = 0; k < 3; k++) {
      s = s.replace(/^(em suma|assim|portanto|logo|por isso|deste modo|desta forma|neste sentido|ora|então|contudo|além disso|por outro lado|deste modo),?\s+/i, '');
      s = s.replace(/^(o|a|os|as|um|uma|uns|umas|ao|à)\s+/i, '');
    }
    return s;
  }

  function findDefinition(sentence) {
    const s = clean(sentence);
    if (s.length < 20 || s.length > 420 || s.endsWith('?')) return null;
    for (const p of DEF_PATTERNS) {
      const m = s.match(p.re);
      if (!m) continue;
      const term = cleanTerm(m[p.t]);
      const nWords = term.split(/\s+/).length;
      if (!term || nWords > (p.glossary ? 6 : 7) || term.length < 3) continue;
      const firstWord = term.split(/\s+/)[0].toLowerCase();
      if (PRONOUN_START.test(firstWord) || PRONOUN_START.test(term) || STOP.has(term.toLowerCase())) continue;
      if (/^\d/.test(term) || /[,;]/.test(term)) continue;
      if (p.glossary && !/^[\p{Lu}]/u.test(term)) continue;
      if (!contentWords(term).length) continue;
      return { term, def: s };
    }
    return null;
  }

  // ---------- classificadores ----------
  const RE_EXAMPLE = /(por exemplo|exemplo:|exemplos:|ex\.:|e\.g\.|a título de exemplo|imagine(-se)?\s|considere(-se)?\s|é o caso d[eoa]|tal como)/i;
  const RE_CONCL = /^(portanto|em suma|em conclusão|conclui-se|concluindo|em síntese|em resumo|deste modo|desta forma|assim sendo|logo,|resumindo|finalmente)/i;
  const RE_CONCL_ANY = /(conclui-se que|em suma|em conclusão|em síntese|em resumo)/i;
  const RE_FORMULA = /([\p{L}\p{N})\]]\s*[=≈≠≤≥<>]\s*[\p{L}\p{N}(√∑π-])|[∑∫√±×÷≤≥≈∆∂πµ]|\b[a-zA-Z]\s*\^\s*\d|\b\d+\s*[×x*/]\s*\d+\s*=|[→⇌]/u;
  const RE_OBJECTIVE = /(objectivos?|objetivos?)\s+(desta|deste|da|do|de)?\s*(aula|lição|capítulo|módulo|unidade|tema|sessão)|no final (desta|deste|da|do).*(dever[áa]|ser[áa] capaz)|pretende-se que|o aluno dever[áa]|ser capaz de/i;
  const CAUSAL = [
    { re: /\b(causa|causam|causou|causaram|provoca|provocam|provocou|provocaram|origina|originam|originou|gera|geram|gerou)\b/i, label: 'causa' },
    { re: /\b(leva a|levam a|levou a|conduz a|conduzem a|conduziu a|resulta em|resultam em|resultou em|dá origem a|deu origem a)\b/i, label: 'leva a' },
    { re: /\b(resulta de|resultam de|resultou de|deve-se a|devem-se a|deveu-se a|é consequência de|são consequência de|decorre de|decorrem de)\b/i, label: 'resulta de', reverse: true },
    { re: /\b(depende de|dependem de|é influenciad[oa] por|é determinad[oa] por)\b/i, label: 'depende de', reverse: true },
    { re: /\b(influencia|influenciam|afecta|afeta|afectam|afetam|determina|determinam|condiciona|condicionam)\b/i, label: 'influencia' },
    { re: /\b(permite|permitem|possibilita|possibilitam|facilita|facilitam)\b/i, label: 'permite' },
    { re: /\b(implica|implicam|exige|exigem|requer|requerem)\b/i, label: 'implica' },
    { re: /\b(é composto por|é constituíd[oa] por|inclui|incluem|compreende|compreendem|divide-se em|dividem-se em)\b/i, label: 'inclui' },
    { re: /\b(diferente de|ao contrário de|distingue-se de|opõe-se a|enquanto que)\b/i, label: 'contrasta com' }
  ];

  function detectDocType(blocks, sourceType, fullText) {
    const t = fullText.slice(0, 20000);
    if (sourceType === 'pptx') return 'Apresentação de diapositivos';
    if (sourceType === 'image') return 'Apontamentos fotografados';
    if ((t.match(/\bartigo\s+\d+|\bart\.\s*\d+/gi) || []).length >= 4) return 'Texto legislativo ou regulamentar';
    if ((t.match(/\?/g) || []).length > 12 && /exerc[ií]cio|quest[ãa]o|pergunta/i.test(t)) return 'Ficha de exercícios';
    if (/resumo|abstract/i.test(t.slice(0, 3000)) && /refer[êe]ncias|bibliografia/i.test(t)) return 'Texto científico ou académico';
    if (blocks.filter(b => b.bullet).length > blocks.length * 0.4) return 'Apontamentos esquemáticos';
    if (blocks.filter(b => b.kind === 'h').length >= 3) return 'Manual ou texto estruturado';
    return 'Texto corrido';
  }

  // ---------- análise principal ----------
  function analyse(blocks, opts) {
    opts = opts || {};
    blocks = (blocks || []).filter(b => b && clean(b.text));
    const sections = [];
    let cur = null;
    let partN = 0;
    const startSection = (title, ref, level, derived) => {
      cur = { id: 's' + (sections.length + 1), title: clean(title), ref: ref || null, level: level || 1, derived: !!derived, sentences: [] };
      sections.push(cur);
    };
    blocks.forEach(b => {
      if (b.kind === 'h') { startSection(b.text, b.ref, b.level); return; }
      if (!cur) startSection(opts.title ? 'Introdução' : 'Início do documento', b.ref, 1, true);
      splitSentences(b.text).forEach(st => cur.sentences.push({ t: st, ref: b.ref || cur.ref, bullet: !!b.bullet }));
    });
    // documentos sem títulos e extensos: dividir em partes, preservando referências
    if (sections.length === 1 && sections[0].derived && sections[0].sentences.length > 30) {
      const all = sections[0].sentences; sections.length = 0;
      for (let i = 0; i < all.length; i += 18) {
        partN++;
        const chunk = all.slice(i, i + 18);
        const r1 = chunk[0].ref, r2 = chunk[chunk.length - 1].ref;
        sections.push({ id: 's' + partN, title: 'Parte ' + partN + (r1 ? ' (' + (r1 === r2 ? r1 : r1 + ' – ' + r2) + ')' : ''), ref: r1, level: 1, derived: true, sentences: chunk });
      }
    }
    // remove secções vazias sem filhos úteis (mantém título como contexto da seguinte)
    const secs = sections.filter((s, i) => s.sentences.length || (sections[i + 1] && sections[i + 1].level > s.level));
    secs.forEach((s, i) => { s.id = 's' + (i + 1); s.sentences.forEach((x, j) => { x.id = s.id + '.' + (j + 1); }); });

    const allSent = [];
    secs.forEach(s => s.sentences.forEach(x => allSent.push(Object.assign({ sec: s.id }, x))));
    const fullText = allSent.map(s => s.t).join(' ');
    const totalWords = words(fullText).length;

    // ----- definições -----
    const definitions = [];
    const seenDef = new Set();
    allSent.forEach(s => {
      const d = findDefinition(s.t);
      if (d) {
        const key = norm(d.term);
        if (!seenDef.has(key)) { seenDef.add(key); definitions.push({ term: d.term, def: d.def, ref: s.ref, sec: s.sec, sid: s.id }); }
      }
    });

    // ----- palavras-chave (TF-IDF por secção + n-gramas) -----
    const df = new Map(), tf = new Map(), display = new Map(), raw = new Map();
    const nDocs = Math.max(1, secs.length);
    const addTerm = (key, disp, secId, weight) => {
      tf.set(key, (tf.get(key) || 0) + weight);
      raw.set(key, (raw.get(key) || 0) + 1);
      if (!df.has(key)) df.set(key, new Set());
      df.get(key).add(secId);
      const dm = display.get(key) || new Map();
      dm.set(disp, (dm.get(disp) || 0) + 1);
      display.set(key, dm);
    };
    const tokenRe = /[\p{L}\p{N}][\p{L}\p{N}'-]*/gu;
    const processText = (text, secId, weight) => {
      const toks = text.match(tokenRe) || [];
      for (let i = 0; i < toks.length; i++) {
        const w = toks[i], lw = w.toLowerCase();
        const okUni = lw.length >= 4 && !STOP.has(lw) && !/^\d+$/.test(lw);
        if (okUni) addTerm(lw, w, secId, weight);
        // bigramas e trigramas (permitindo de/da/do no meio)
        if (!okUni) continue;
        for (let n = 2; n <= 3; n++) {
          const span = toks.slice(i, i + n);
          if (span.length < n) break;
          const last = span[n - 1].toLowerCase();
          if (STOP.has(last) || last.length < 3 || /^\d+$/.test(last)) continue;
          const mids = span.slice(1, n - 1).map(x => x.toLowerCase());
          if (mids.some(m => STOP.has(m) && !/^(de|da|do|das|dos|e|a)$/.test(m))) continue;
          if (n === 2 && STOP.has(span[1].toLowerCase())) continue;
          addTerm(span.map(x => x.toLowerCase()).join(' '), span.join(' '), secId, weight * (n === 2 ? 1.6 : 1.9));
        }
      }
    };
    secs.forEach(s => {
      processText(s.title, s.id, 2.5);
      s.sentences.forEach(x => processText(x.t, s.id, 1));
    });
    definitions.forEach(d => { const k = norm(d.term); if (tf.has(k)) tf.set(k, tf.get(k) + 4); else addTerm(k, d.term, d.sec, 4); });

    const scored = [];
    tf.forEach((f, key) => {
      const isMulti = key.includes(' ');
      const rawCount = f;
      if (!isMulti && rawCount < 2 && !seenDef.has(key)) return;
      if (isMulti && rawCount < 3.2 && !seenDef.has(key)) return; // n-grama tem de se repetir
      const idf = Math.log(1 + nDocs / df.get(key).size);
      let score = Math.log(1 + f) * (0.6 + idf);
      if (seenDef.has(key)) score *= 1.8;
      if (isMulti) score *= 1.25;
      const dm = display.get(key);
      let best = key, bestN = 0;
      dm.forEach((n, k) => { if (n > bestN) { bestN = n; best = k; } });
      // forma de apresentação: minúsculas excepto nomes próprios/siglas consistentes
      const disp = (best === best.toUpperCase() && best.length <= 8) ? best : (/^[\p{Lu}]/u.test(best) && ![...dm.keys()].some(k => /^[\p{Ll}]/u.test(k)) ? best : key);
      scored.push({ key, term: disp, score, freq: raw.get(key) || 1 });
    });
    scored.sort((a, b) => b.score - a.score);
    const maxK = Math.max(12, Math.min(40, Math.round(totalWords / 120)));
    const chosen = [];
    for (const k of scored) {
      if (chosen.length >= maxK) break;
      // evita redundâncias: unigrama contido num n-grama já escolhido com frequência semelhante, ou vice-versa
      const redundant = chosen.some(c => {
        if (c.key.includes(' ') && (' ' + c.key + ' ').includes(' ' + k.key + ' ')) return k.freq - c.freq < 2;
        if (k.key.includes(' ') && (' ' + k.key + ' ').includes(' ' + c.key + ' ')) return false;
        return stripAccents(c.key).replace(/s$/, '') === stripAccents(k.key).replace(/s$/, '');
      });
      if (redundant) continue;
      // n-grama que contém um unigrama já escolhido: substitui se mais forte
      chosen.push(k);
    }
    const keywords = chosen.map(k => {
      const re = termRegex(k.key);
      const first = allSent.find(s => re.test(s.t));
      const def = definitions.find(d => norm(d.term) === k.key || norm(d.term).replace(/s$/, '') === k.key.replace(/s$/, ''));
      return { term: k.term, key: k.key, score: +k.score.toFixed(3), freq: k.freq, ref: first ? first.ref : null, sec: first ? first.sec : null, sid: first ? first.id : null, defined: !!def };
    });

    // ----- fórmulas, exemplos, conclusões, objectivos -----
    const formulas = [], examples = [], conclusions = [], objectives = [];
    allSent.forEach(s => {
      if (RE_FORMULA.test(s.t) && s.t.length < 300) formulas.push({ text: s.t, ref: s.ref, sec: s.sec, sid: s.id });
      if (RE_EXAMPLE.test(s.t)) examples.push({ text: s.t, ref: s.ref, sec: s.sec, sid: s.id });
      if (RE_CONCL.test(s.t) || RE_CONCL_ANY.test(s.t)) conclusions.push({ text: s.t, ref: s.ref, sec: s.sec, sid: s.id });
      if (RE_OBJECTIVE.test(s.t)) objectives.push({ text: s.t, ref: s.ref, explicit: true });
    });
    const conclSec = secs.find(s => /conclus|considera[çc][õo]es finais|s[íi]ntese|resumo final/i.test(s.title));
    if (conclSec) conclSec.sentences.slice(0, 4).forEach(x => { if (!conclusions.some(c => c.sid === x.id)) conclusions.push({ text: x.t, ref: x.ref, sec: conclSec.id, sid: x.id }); });
    if (!objectives.length) {
      secs.filter(s => !s.derived && s.sentences.length && !/^(\d+(\.\d+)*\.?\s*)?(introdu|conclus|considera[çc][õo]es finais|bibliografia|refer[êe]ncias|[íi]ndice|sum[áa]rio)/i.test(s.title))
        .slice(0, 6).forEach(s => objectives.push({ text: s.title.replace(/^\d+(\.\d+)*\.?\s+/, ''), ref: s.ref, explicit: false }));
    }

    // ----- relações entre conceitos -----
    const kwRes = keywords.map(k => ({ k, re: termRegex(k.key) }));
    const relations = [];
    const cooc = new Map();
    allSent.forEach(s => {
      const present = kwRes.filter(x => x.re.test(s.t)).map(x => x.k);
      for (let i = 0; i < present.length; i++) for (let j = i + 1; j < present.length; j++) {
        const a = present[i].key, b = present[j].key;
        if (a.includes(b) || b.includes(a)) continue;
        const key = a < b ? a + '|' + b : b + '|' + a;
        cooc.set(key, (cooc.get(key) || 0) + 1);
      }
      if (present.length < 2) return;
      for (const c of CAUSAL) {
        const m = s.t.match(c.re);
        if (!m) continue;
        const pos = m.index;
        const before = present.filter(k => { const i = s.t.toLowerCase().indexOf(k.key.split(' ')[0]); return i >= 0 && i < pos; });
        const after = present.filter(k => { const i = s.t.toLowerCase().lastIndexOf(k.key.split(' ')[0]); return i > pos; });
        if (before.length && after.length) {
          let a = before[before.length - 1], b = after[0];
          if (a.key === b.key) continue;
          const label = c.reverse ? (c.label === 'resulta de' ? 'causa' : 'influencia') : c.label;
          if (c.reverse) { const t = a; a = b; b = t; }
          if (!relations.some(r => r.a === a.term && r.b === b.term && r.type === label))
            relations.push({ a: a.term, b: b.term, type: label, causal: /causa|leva a|influencia/.test(label), sentence: s.t, ref: s.ref, sec: s.sec, sid: s.id });
          break;
        }
      }
    });
    const associations = [];
    cooc.forEach((n, key) => { if (n >= 2) { const [a, b] = key.split('|'); associations.push({ a: termOf(keywords, a), b: termOf(keywords, b), n }); } });
    associations.sort((x, y) => y.n - x.n);

    // ----- lacunas -----
    const gaps = [];
    keywords.filter(k => !k.defined && k.freq >= 3).slice(0, 6).forEach(k =>
      gaps.push({ type: 'sem-definicao', text: 'O termo «' + k.term + '» aparece ' + k.freq + ' vezes, mas o documento não apresenta uma definição explícita.', term: k.term }));
    secs.filter(s => !s.derived && s.sentences.length > 0 && s.sentences.length < 2).forEach(s =>
      gaps.push({ type: 'seccao-curta', text: 'A secção «' + s.title + '» tem muito pouco conteúdo (' + s.sentences.length + ' frase).', ref: s.ref }));
    if (!examples.length) gaps.push({ type: 'sem-exemplos', text: 'O documento não apresenta exemplos explícitos.' });
    if (!conclusions.length) gaps.push({ type: 'sem-conclusao', text: 'Não foi identificada uma conclusão ou síntese no documento.' });
    if (totalWords < 150) gaps.push({ type: 'pouco-texto', text: 'O conteúdo é curto (' + totalWords + ' palavras). A análise, os resumos e as avaliações terão alcance limitado.' });

    // ----- pontuação de frases (para resumos) -----
    const kwScore = new Map(keywords.map(k => [k.key, k.score]));
    const defSids = new Set(definitions.map(d => d.sid));
    const conclSids = new Set(conclusions.map(c => c.sid));
    secs.forEach(s => s.sentences.forEach((x, i) => {
      const nW = words(x.t).length;
      let sc = 0;
      kwRes.forEach(({ k, re }) => { if (re.test(x.t)) sc += kwScore.get(k.key); });
      sc = sc / Math.sqrt(Math.max(6, nW));
      if (i === 0) sc *= 1.35;
      if (defSids.has(x.id)) sc *= 1.6;
      if (conclSids.has(x.id)) sc *= 1.3;
      if (nW < 6) sc *= 0.4;
      if (nW > 60) sc *= 0.6;
      if (/\?$/.test(x.t)) sc *= 0.5;
      x.score = +sc.toFixed(4);
    }));

    return {
      version: 2,
      docType: detectDocType(blocks, opts.sourceType, fullText),
      stats: { words: totalWords, sentences: allSent.length, sections: secs.length, readingMinutes: Math.max(1, Math.round(totalWords / 200)) },
      sections: secs, definitions, keywords, formulas: formulas.slice(0, 40), examples: examples.slice(0, 60),
      conclusions: conclusions.slice(0, 20), objectives: objectives.slice(0, 8), relations: relations.slice(0, 60),
      associations: associations.slice(0, 80), gaps
    };
  }

  function termOf(keywords, key) { const k = keywords.find(x => x.key === key); return k ? k.term : key; }

  const reCache = new Map();
  function termRegex(key) {
    if (reCache.has(key)) return reCache.get(key);
    const esc = key.split(/\s+/).map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s+');
    const re = new RegExp('(^|[^\\p{L}\\p{N}])' + esc + '(s|es)?(?![\\p{L}\\p{N}])', 'iu');
    reCache.set(key, re);
    return re;
  }

  // ---------- resumos (extractivos, 3 níveis) ----------
  function topSentences(list, n) {
    return list.slice().sort((a, b) => b.score - a.score).slice(0, n).sort((a, b) => order(a) - order(b));
  }
  function order(x) { const m = String(x.id).match(/^s(\d+)\.(\d+)$/); return m ? (+m[1]) * 10000 + (+m[2]) : 0; }

  function buildSummary(lesson, level) {
    const A = lesson.analysis;
    const L = level || 1;
    const all = [];
    A.sections.forEach(s => s.sentences.forEach(x => all.push(Object.assign({ sec: s.id }, x))));
    const perSec = L === 1 ? 0 : L === 2 ? 2 : 4;
    const intro = (A.sections[0] ? topSentences(A.sections[0].sentences, L === 1 ? 2 : 3) : []).map(pick);
    const concepts = A.keywords.slice(0, L === 1 ? 6 : L === 2 ? 12 : 25).map(k => {
      const d = A.definitions.find(x => norm(x.term) === k.key);
      return { term: k.term, def: d ? d.def : null, ref: d ? d.ref : k.ref };
    });
    const development = L === 1
      ? [{ title: 'Ideias principais', ref: null, sentences: topSentences(all, Math.min(7, Math.max(3, Math.round(all.length / 12)))).map(pick) }]
      : A.sections.filter(s => s.sentences.length).map(s => ({
          title: s.title, ref: s.ref,
          sentences: topSentences(s.sentences, Math.min(perSec + (s.sentences.length > 15 && L === 3 ? 2 : 0), s.sentences.length)).map(pick),
          examples: L === 3 ? A.examples.filter(e => e.sec === s.id).slice(0, 2).map(e => ({ t: e.text, ref: e.ref })) : [],
          formulas: L >= 2 ? A.formulas.filter(f => f.sec === s.id).slice(0, L === 3 ? 4 : 1).map(f => ({ t: f.text, ref: f.ref })) : []
        }));
    const relations = L === 3 ? A.relations.slice(0, 12) : L === 2 ? A.relations.slice(0, 5) : [];
    const examples = A.examples.slice(0, L === 1 ? 1 : L === 2 ? 3 : 8).map(e => ({ t: e.text, ref: e.ref }));
    const conclusions = A.conclusions.slice(0, L === 1 ? 2 : 4).map(c => ({ t: c.text, ref: c.ref }));
    const questions = reviewQuestions(A, L === 1 ? 3 : L === 2 ? 5 : 8);
    return {
      level: L, title: lesson.title,
      label: ['', 'Resumo rápido', 'Resumo explicativo', 'Resumo aprofundado'][L],
      objectives: A.objectives.map(o => ({ t: o.explicit ? o.text : 'Compreender: ' + o.text, explicit: o.explicit, ref: o.ref })),
      intro, concepts, development, relations, examples, conclusions, questions,
      keywords: A.keywords.slice(0, L === 1 ? 8 : 20).map(k => k.term),
      note: 'Resumo extractivo: todas as frases foram retiradas do documento original, com a respectiva referência.'
    };
    function pick(x) { return { t: x.t, ref: x.ref }; }
  }

  function reviewQuestions(A, n) {
    const qs = [];
    A.definitions.slice(0, n).forEach(d => qs.push({ q: 'O que é ' + d.term + '?', ref: d.ref }));
    A.relations.slice(0, 3).forEach(r => qs.push({ q: 'Qual é a relação entre «' + r.a + '» e «' + r.b + '»?', ref: r.ref }));
    A.sections.filter(s => !s.derived).slice(0, 4).forEach(s => qs.push({ q: 'Explica, pelas tuas palavras, o tema «' + s.title + '».', ref: s.ref }));
    A.keywords.filter(k => !k.defined).slice(0, 2).forEach(k => qs.push({ q: 'Dá um exemplo concreto de «' + k.term + '».', ref: k.ref }));
    return qs.slice(0, n);
  }

  // ---------- mapa mental ----------
  function shortLabel(s, n) { s = clean(s); return s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : s; }

  function buildMindMap(lesson) {
    const A = lesson.analysis;
    let nid = 0;
    const node = (label, kind, extra) => Object.assign({ id: 'n' + (++nid), label: shortLabel(label, 46), full: clean(label), kind, children: [], collapsed: false }, extra || {});
    const rootN = node(lesson.title, 'root');
    const usedKw = new Set();
    const topSecs = A.sections.filter(s => s.sentences.length || !s.derived);
    // agrupa subsecções debaixo da secção de nível superior
    const branches = [];
    topSecs.forEach(s => {
      const parent = branches.length && s.level > branches[branches.length - 1].level ? branches[branches.length - 1] : null;
      const n = node(s.title, parent ? 'sub' : 'branch', { ref: s.ref, sec: s.id, level: s.level });
      if (parent) { if (parent.node.children.length < 7) parent.node.children.push(n); }
      else branches.push({ level: s.level, node: n });
      const secKws = A.keywords.filter(k => k.sec === s.id && !usedKw.has(k.key)).slice(0, 4);
      secKws.forEach(k => {
        usedKw.add(k.key);
        const d = A.definitions.find(x => norm(x.term) === k.key);
        const kn = node(k.term, 'concept', { ref: k.ref, detail: d ? d.def : null });
        const ex = A.examples.find(e => e.sec === s.id && termRegex(k.key).test(e.text));
        if (ex) kn.children.push(node('Exemplo: ' + ex.text, 'example', { ref: ex.ref, detail: ex.text }));
        n.children.push(kn);
      });
      A.relations.filter(r => r.sec === s.id && r.causal).slice(0, 2).forEach(r =>
        n.children.push(node(r.a + ' → ' + r.b, 'relation', { ref: r.ref, detail: r.sentence })));
    });
    let br = branches.map(b => b.node);
    if (br.length > 9) { // muitos capítulos: agrupa para manter o mapa legível
      const groups = [];
      for (let i = 0; i < br.length; i += 4) {
        const g = node('Secções ' + (i + 1) + '–' + Math.min(br.length, i + 4), 'branch');
        g.children = br.slice(i, i + 4); groups.push(g);
      }
      br = groups;
    }
    rootN.children = br;
    // palavras-chave não colocadas
    const rest = A.keywords.filter(k => !usedKw.has(k.key)).slice(0, 6);
    if (rest.length) {
      const kb = node('Outros conceitos-chave', 'branch');
      rest.forEach(k => { const d = A.definitions.find(x => norm(x.term) === k.key); kb.children.push(node(k.term, 'concept', { ref: k.ref, detail: d ? d.def : null })); });
      rootN.children.push(kb);
    }
    return rootN;
  }

  // ---------- pesquisa no documento (BM25) para o Professor offline ----------
  function searchLesson(lesson, query, n) {
    const A = lesson.analysis;
    const q = contentWords(query).map(w => stripAccents(w));
    if (!q.length) return [];
    const docs = [];
    A.sections.forEach(s => s.sentences.forEach((x, i) => docs.push({ s, x, i, toks: contentWords(x.t).map(stripAccents) })));
    const N = docs.length || 1, avg = docs.reduce((a, d) => a + d.toks.length, 0) / N;
    const dfq = {};
    q.forEach(t => { dfq[t] = docs.filter(d => d.toks.some(w => w.startsWith(t.slice(0, Math.max(4, t.length - 2))))).length; });
    const res = docs.map(d => {
      let sc = 0;
      q.forEach(t => {
        const stem = t.slice(0, Math.max(4, t.length - 2));
        const f = d.toks.filter(w => w.startsWith(stem)).length;
        if (!f) return;
        const idf = Math.log(1 + (N - dfq[t] + 0.5) / (dfq[t] + 0.5));
        sc += idf * (f * 2.2) / (f + 1.2 * (0.25 + 0.75 * d.toks.length / avg));
      });
      if (A.definitions.some(df => df.sid === d.x.id)) sc *= 1.3;
      return { sc, d };
    }).filter(r => r.sc > 0).sort((a, b) => b.sc - a.sc).slice(0, n || 4);
    return res.map(r => ({ text: r.d.x.t, ref: r.d.x.ref, section: r.d.s.title, score: +r.sc.toFixed(3),
      context: r.d.s.sentences.slice(Math.max(0, r.d.i - 1), r.d.i + 2).map(z => z.t).join(' ') }));
  }

  // ---------- guião pedagógico (áudio e videoaula) ----------
  function buildScript(lesson, mode) {
    const A = lesson.analysis;
    const deep = mode === 'deep';
    const chapters = [];
    const kwTerms = A.keywords.slice(0, 8).map(k => k.term);
    chapters.push({
      title: 'Introdução', ref: null,
      lines: [
        'Bem-vindo a esta aula sobre ' + lesson.title + '.',
        A.objectives.length ? 'Nesta aula vamos trabalhar ' + A.objectives.length + ' tema' + (A.objectives.length > 1 ? 's' : '') + ': ' + A.objectives.slice(0, 5).map(o => o.explicit ? '' : o.text).filter(Boolean).join('; ') + '.' : '',
        kwTerms.length ? 'Presta atenção às palavras-chave: ' + kwTerms.join(', ') + '.' : ''
      ].filter(Boolean),
      bullets: A.objectives.slice(0, 5).map(o => o.text), keywords: kwTerms
    });
    const secs = A.sections.filter(s => s.sentences.length);
    const nPer = deep ? 6 : 2;
    secs.forEach((s, i) => {
      const top = topSentences(s.sentences, Math.min(nPer, s.sentences.length));
      const defs = A.definitions.filter(d => d.sec === s.id).slice(0, deep ? 3 : 1);
      const exs = A.examples.filter(e => e.sec === s.id).slice(0, deep ? 2 : 0);
      const lines = [(i === 0 ? 'Começamos por ' : 'Passamos agora a ') + s.title + '.'];
      top.forEach(t => { if (!defs.some(d => d.sid === t.id)) lines.push(t.t); });
      defs.forEach(d => lines.push('Atenção a esta definição. ' + d.def));
      exs.forEach(e => lines.push('Vejamos um exemplo. ' + e.text));
      const kws = A.keywords.filter(k => k.sec === s.id).slice(0, 3).map(k => k.term);
      if (deep && kws.length) lines.push('Pergunta de reflexão: consegues explicar por palavras tuas o que significa ' + kws[0] + '?');
      chapters.push({ title: s.title, ref: s.ref, lines, bullets: top.map(t => shortLabel(t.t, 110)).slice(0, 4), keywords: kws, defs: defs.map(d => ({ term: d.term, def: d.def })) });
    });
    const rec = ['Vamos recapitular.'];
    A.keywords.slice(0, deep ? 8 : 5).forEach(k => {
      const d = A.definitions.find(x => norm(x.term) === k.key);
      rec.push(d ? d.def : 'Lembra-te do conceito ' + k.term + '.');
    });
    A.conclusions.slice(0, 2).forEach(c => rec.push(c.text));
    rec.push('Agora experimenta explicar esta matéria pelas tuas palavras no Modo Mestre.');
    chapters.push({ title: 'Recapitulação', ref: null, lines: rec, bullets: A.keywords.slice(0, 6).map(k => k.term), keywords: kwTerms });
    let wordsN = 0; chapters.forEach(c => c.lines.forEach(l => wordsN += words(l).length));
    return { mode: deep ? 'deep' : 'short', chapters, words: wordsN, estMinutes: +(wordsN / 145).toFixed(1) };
  }

  const API = { analyse, textToBlocks, splitSentences, findDefinition, buildSummary, buildMindMap, searchLesson, buildScript,
    termRegex, words, contentWords, norm, clean, stripAccents, shortLabel, reviewQuestions, STOP };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.Analyse = API;
})(typeof window !== 'undefined' ? window : globalThis);

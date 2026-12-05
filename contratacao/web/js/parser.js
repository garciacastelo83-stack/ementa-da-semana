/* Contratação Pública AO — leitura de diplomas legais angolanos.
 * Converte texto corrido (PDF, Word, Markdown) numa estrutura navegável:
 * Partes/Títulos/Capítulos/Secções → Artigos (número, epígrafe, números e alíneas),
 * e detecta remissões para outros artigos e outros diplomas.
 * O texto dos artigos é mantido tal como está na fonte (só se juntam linhas partidas). */
(function (root) {
  'use strict';

  const ROMAN = /^(?:[IVXLC]+|ÚNIC[OA]|UNIC[OA]|PRIMEIR[OA]|SEGUND[OA]|TERCEIR[OA]|QUART[OA]|QUINT[OA]|SEXT[OA]|S[ÉE]TIM[OA]|OITAV[OA]|NON[OA]|D[ÉE]CIM[OA]|\d+(?:\.º|º)?)$/i;
  const LEVELS = { 'PARTE': 1, 'LIVRO': 1, 'TÍTULO': 2, 'TITULO': 2, 'CAPÍTULO': 3, 'CAPITULO': 3, 'SECÇÃO': 4, 'SECCAO': 4, 'SECÇAO': 4, 'SECÇÃO': 4, 'SUBSECÇÃO': 5, 'SUBSECCAO': 5, 'SUBSECÇAO': 5, 'ANEXO': 1 };
  const HEAD_RE = /^(PARTE|LIVRO|T[ÍI]TULO|CAP[ÍI]TULO|SEC[ÇC][ÃA]O|SUBSEC[ÇC][ÃA]O|ANEXO)(?:\s+([^\s\-–—.:]+))?\s*[\-–—.:]?\s*(.*)$/i;
  const ART_RE = /^(?:ARTIGO|Artigo|Art\.?º?)\s+(\d+)\s*(?:\.?\s*º|\.º|º|°|o\b)?\s*(?:[\-–]\s*([A-Z])\b)?\s*(.*)$/;

  function clean(s) { return String(s || '').replace(/­/g, '').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[ \t ]+/g, ' ').trim(); }
  function strip(s) { return String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); }

  /** Remove cabeçalhos e rodapés do Diário da República e outras linhas de paginação. */
  function isNoise(l) {
    const u = strip(l);
    if (!u) return true;
    if (/^i+\s*serie\s*[–\-—]?\s*n\.?\s*º?\s*\d+/.test(u)) return true;            // I SÉRIE – N.º 208 – DE 23 ...
    if (/^diario da republica\b/.test(u) && u.length < 80) return true;
    if (/^\d{1,5}$/.test(u)) return true;                                        // número de página
    if (/^pagina \d+( de \d+)?$/.test(u)) return true;
    if (/^(o|a) presidente da republica,?\s*$/.test(u)) return false;
    return false;
  }

  function preprocess(text) {
    let lines = String(text || '').replace(/\r/g, '').split('\n').map(l => clean(l.replace(/^#{1,6}\s+/, '').replace(/^\*\*(.+)\*\*$/, '$1').replace(/^[-*]\s+(?=\d+\.|[a-z]\))/, '')));
    lines = lines.filter(l => !isNoise(l));
    // junta palavras hifenizadas no fim da linha
    const out = [];
    for (const l of lines) {
      const prev = out[out.length - 1];
      if (prev && /[a-zà-ú]-$/.test(prev) && /^[a-zà-ú]/.test(l)) out[out.length - 1] = prev.slice(0, -1) + l;
      else out.push(l);
    }
    return out;
  }

  function fixRoman(l) {
    // «CAPÍTULO!», «CAPÍTULO Il», «TÍTULO 1V» → numeração romana correcta
    return l.replace(/^(PARTE|LIVRO|T[ÍI]TULO|CAP[ÍI]TULO|SEC[ÇC][ÃA]O|SUBSEC[ÇC][ÃA]O)\s*([IVXLl1!|\]\[]{1,6})(\s*[\-–—.:]?\s*.*)?$/i, (m, k, r, rest) => k + ' ' + r.replace(/[l1!|\]\[]/g, 'I') + (rest || ''));
  }
  function isHeading(l) {
    l = fixRoman(l);
    const m = l.match(HEAD_RE);
    if (!m) return null;
    const kind = m[1].toUpperCase().replace('TITULO', 'TÍTULO').replace('CAPITULO', 'CAPÍTULO').replace(/SEC[ÇC][ÃA]O/, 'SECÇÃO').replace(/SUBSEC[ÇC][ÃA]O/, 'SUBSECÇÃO');
    const num = m[2] || '';
    if (kind !== 'ANEXO' && !num && l.trim().toUpperCase() === l.trim() && l.trim().split(/\s+/).length === 1) return { kind, level: LEVELS[kind] || 3, num: '', label: kind, epigrafe: '' };   // número ilegível
    if (kind !== 'ANEXO' && !ROMAN.test(num)) return null;     // evita «Capítulo» dentro de uma frase
    if (l.length > 160) return null;
    if (kind === 'ANEXO' && num && !ROMAN.test(num) && !/^[A-Z]$/.test(num)) return null;
    const rest = clean(m[3]).replace(/^[\-–—.:]\s*/, '');
    if (m[1] !== m[1].toUpperCase() && /[.;,]\s*$/.test(l)) return null;   // «… regime previsto no Título IV.»
    if (/^[a-zà-ÿ]/.test(rest) || /^(n\.º|al[íi]nea)/i.test(rest)) return null;   // «… previsto no Capítulo VI do presente Diploma.»
    return { kind, level: LEVELS[kind] || 3, num, label: (kind + (num ? ' ' + num.toUpperCase() : '')).trim(), epigrafe: rest };
  }
  function isArticle(l) {
    const m = l.match(ART_RE);
    if (!m) return null;
    let rest = clean(m[3]);
    // «Artigo 23.º (Epígrafe)» ou «Artigo 23.º - Epígrafe» ou «Artigo 23.º» sozinho
    let epi = '', body = '';
    const p = rest.match(/^\((.+?)\)\s*(.*)$/);
    if (p) { epi = p[1]; body = p[2]; }
    else if (/^[\-–—]\s*/.test(rest)) epi = rest.replace(/^[\-–—]\s*/, '');
    else if (rest && rest.length < 120 && !/[.;:]$/.test(rest) && /^[A-ZÁÉÍÓÚÂÊÔÃÕÇ]/.test(rest)) epi = rest;
    else if (rest) { if (/^(da|do|dos|das|de|n\.º|e|a|o)\b/i.test(rest)) return null; body = rest; } // «artigo 23.º da Lei…» numa frase
    return { n: +m[1], suf: m[2] || '', epigrafe: clean(epi), body: clean(body) };
  }

  /** Começo de um número ou alínea: «1.», «1 -», «2 –», «a)», «b)», «i)» */
  const ITEM_RE = /^(?:\d{1,3}\s*[.\-–—)]\s|\d{1,3}\.\s*[ºo°]?\s*[\-–—]\s|[a-z]{1,2}\)\s|[ivx]{1,5}\)\s|[•·▪]\s)/;

  function parse(text, opts) {
    opts = opts || {};
    const lines = preprocess(text);
    const doc = { segments: [], preambulo: [] };
    let seg = null, art = null, headStack = [], pendingHead = null, pendingArtEpi = false;
    const newSeg = (title) => { seg = { id: 's' + (doc.segments.length + 1), title: title || '', tree: [], artigos: [] }; doc.segments.push(seg); headStack = []; };
    const pushLine = (arr, l) => {
      const prev = arr[arr.length - 1];
      if (prev !== undefined && !ITEM_RE.test(l + ' ') && !/[.:;!?»"]$/.test(prev)) arr[arr.length - 1] = prev + ' ' + l;
      else arr.push(l);
    };
    let inFecho = false;
    const FECHO = /^(Vist[oa] e aprovad[oa]|Publique-se|Luanda,? aos|O Presidente da Rep[úu]blica,|A Presidente da Assembleia Nacional|O Presidente da Assembleia Nacional|Promulgad[oa],? aos|Promulgad[oa] em)/i;
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i];
      if (FECHO.test(l) && seg && seg.artigos.length) { inFecho = true; art = null; }
      if (inFecho) {
        if (isHeading(l) || isArticle(l) || (/^(C[ÓO]DIGO|REGULAMENTO|REGRAS|REGIME|ESTATUTO|ANEXO|LEI)\b/.test(l) && l === l.toUpperCase())) inFecho = false;
        else { (seg.fecho = seg.fecho || []).push(l); continue; }
      }
      // título de um código anexo (ex.: «CÓDIGO DO PROCEDIMENTO ADMINISTRATIVO»), em maiúsculas
      const isCodeTitle = /^(C[ÓO]DIGO|REGULAMENTO|REGRAS|REGIME|ESTATUTO|LEI)\s+(D[OAE]S?\s+)?[A-ZÁÉÍÓÚÂÊÔÃÕÇ ,]{6,}$/.test(l) && l === l.toUpperCase() && l.length < 140;
      const h = isHeading(l);
      if (h) {
        art = null; pendingArtEpi = false;
        if (!seg) newSeg(opts.mainTitle || '');
        else if (pendingHead && seg.artigos.length) { newSeg(pendingHead); pendingHead = null; }   // capítulos de um código anexo
        // epígrafe na linha seguinte, se não for artigo nem outro título
        if (!h.epigrafe && lines[i + 1] && !isArticle(lines[i + 1]) && !isHeading(lines[i + 1]) && lines[i + 1].length < 160) { h.epigrafe = lines[i + 1].replace(/^[\-–—]\s*/, ''); i++; }
        const node = { kind: h.kind, level: h.level, label: h.label, epigrafe: h.epigrafe, children: [] };
        while (headStack.length && headStack[headStack.length - 1].level >= h.level) headStack.pop();
        (headStack.length ? headStack[headStack.length - 1].children : seg.tree).push(node);
        headStack.push(node);
        continue;
      }
      const a = isArticle(l);
      if (a) {
        if (!seg) newSeg(opts.mainTitle || '');
        // numeração que recomeça: início de um código ou regulamento anexo
        const last = seg.artigos[seg.artigos.length - 1];
        if (last && a.n <= 1 && last.n >= 2 && !a.suf) newSeg(pendingHead || 'Anexo');
        pendingHead = null;
        const num = a.n + '.º' + (a.suf ? '-' + a.suf : '');
        art = { id: seg.id + '-' + a.n + (a.suf ? a.suf : ''), n: a.n, suf: a.suf, num, epigrafe: a.epigrafe, texto: [], path: headStack.map(x => x.label + (x.epigrafe ? ' — ' + x.epigrafe : '')) };
        if (a.body) art.texto.push(a.body);
        seg.artigos.push(art);
        (headStack.length ? headStack[headStack.length - 1].children : seg.tree).push({ kind: 'ARTIGO', ref: art.id });
        pendingArtEpi = !a.epigrafe && !a.body;
        continue;
      }
      if (isCodeTitle && (!art || art.texto.length)) {
        // guarda como título do próximo segmento (se a numeração recomeçar); junta a 2.ª linha se também estiver em maiúsculas
        pendingHead = l.replace(/\s+/g, ' ');
        const nx = lines[i + 1];
        if (nx && nx === nx.toUpperCase() && /^[A-ZÁÉÍÓÚÂÊÔÃÕÇ ,]{4,}$/.test(nx) && !isHeading(nx) && !isArticle(nx)) { pendingHead += ' ' + nx.trim(); i++; }
        art = null;
        continue;
      }
      if (art) {
        if (pendingArtEpi) {
          pendingArtEpi = false;
          // epígrafe entre parênteses que continua nas linhas seguintes
          if (/^\(/.test(l) && !/\)\s*$/.test(l)) {
            let ep = l, k = i;
            while (k + 1 < lines.length && k - i < 3 && !/\)\s*$/.test(ep)) { k++; ep += ' ' + lines[k]; }
            if (/\)\s*$/.test(ep)) { art.epigrafe = clean(ep.replace(/^\(|\)\s*$/g, '')); i = k; continue; }
          }
          const pm = l.match(/^\((.+)\)$/) || (l.length < 110 && !/[.;:]$/.test(l) && !ITEM_RE.test(l + ' ') ? [null, l] : null);
          if (pm) { art.epigrafe = clean(pm[1]); continue; }
        }
        pushLine(art.texto, l);
      } else if (!seg) doc.preambulo.push(l);
      else if (headStack.length) {
        // texto solto após um título (raro): acrescenta à epígrafe se curto
        const hn = headStack[headStack.length - 1];
        if (!hn.epigrafe && l.length < 160) hn.epigrafe = l;
        else if (!hn.children.length && l.length < 160 && (hn.epigrafe + ' ' + l).length < 240) hn.epigrafe = clean(hn.epigrafe + ' ' + l);   // epígrafe em várias linhas
        else (doc.soltos = doc.soltos || []).push(l);
      } else (doc.soltos = doc.soltos || []).push(l);
    }
    // títulos dos segmentos
    doc.segments.forEach((s, i) => { if (!s.title) s.title = i === 0 ? (opts.mainTitle || 'Diploma') : 'Anexo ' + i; });
    // remove segmentos vazios
    doc.segments = doc.segments.filter(s => s.artigos.length);
    const total = doc.segments.reduce((n, s) => n + s.artigos.length, 0);
    doc.stats = { artigos: total, segmentos: doc.segments.length };
    doc.warnings = checks(doc);
    return doc;
  }

  /** Verificações: artigos em falta ou repetidos, artigos sem texto. */
  function checks(doc) {
    const w = [];
    doc.segments.forEach(s => {
      let prev = 0;
      s.artigos.forEach(a => {
        if (!a.suf && a.n !== prev + 1 && a.n > prev) w.push((s.title ? s.title + ': ' : '') + 'faltam os artigos ' + (prev + 1) + '.º a ' + (a.n - 1) + '.º (antes do ' + a.num + ').');
        if (!a.suf && a.n <= prev) w.push((s.title ? s.title + ': ' : '') + 'o artigo ' + a.num + ' aparece fora de ordem ou repetido.');
        if (!a.texto.length) w.push((s.title ? s.title + ': ' : '') + 'o artigo ' + a.num + ' ficou sem texto.');
        if (!a.suf) prev = Math.max(prev, a.n);
      });
    });
    return w.slice(0, 30);
  }

  // ---------------- remissões ----------------
  /** Identificador normalizado de um diploma citado: «lei 41/20», «dp 88/18», «decreto presidencial 88/18» */
  function diplomaKey(tipo, num) {
    const t = strip(tipo).replace(/\s+/g, ' ');
    let k = t.includes('presidencial') && t.includes('legislativo') ? 'dlp' : t.includes('presidencial') ? 'dp' : t.includes('executivo') ? 'dex' : t.includes('decreto-lei') || t.includes('decreto lei') ? 'dl' : t.startsWith('lei') ? 'lei' : t.includes('despacho') ? 'desp' : t;
    return k + ' ' + String(num).replace(/\s/g, '');
  }
  const DIP_RE = /\b(Lei|Decreto[\s-]Lei|Decreto Presidencial|Decreto Legislativo Presidencial|Decreto Executivo|Despacho Presidencial)\s+n\.?\s*º?\s*(\d{1,4}\s*[-\/]\s*[A-Z]?\s*\/?\s*\d{2,4}|\d{1,4}\/\d{2,4})/g;
  const NAMED = [
    { re: /\bC[óo]digo do Procedimento Administrativo\b/g, key: 'lei 31/22' },
    { re: /\bC[óo]digo de Processo do Contencioso Administrativo\b/g, key: 'lei 33/22' },
    { re: /\bLei dos Contratos P[úu]blicos\b/g, key: 'lei 41/20' }
  ];

  /** Encontra remissões num texto de artigo. Devolve [{start,end,kind:'art'|'dip',arts:[n],dip:key|null}] */
  function findRefs(text) {
    const refs = [];
    // artigos: «artigo 23.º», «artigos 23.º e 24.º», «artigos 10.º a 12.º», «n.º 2 do artigo 5.º»
    const re = /\b(artigos?|art\.º?s?)\s+(\d+\.?\s*[ºo°](?:\s*[-–]\s*[A-Z])?(?:\s*(?:,|e|a|ou)\s*\d+\.?\s*[ºo°](?:\s*[-–]\s*[A-Z])?)*)/gi;
    let m;
    while ((m = re.exec(text))) {
      const nums = [];
      const list = m[2];
      const parts = list.split(/\s*(,|\be\b|\bou\b|\ba\b)\s*/);
      let rangeFrom = null;
      parts.forEach((p, i) => {
        const nm = p.match(/^(\d+)/);
        if (nm) {
          const v = +nm[1];
          if (rangeFrom != null) { for (let k = rangeFrom + 1; k <= v && k - rangeFrom < 60; k++) nums.push(k); rangeFrom = null; }
          else nums.push(v);
        } else if (p === 'a') rangeFrom = nums[nums.length - 1];
      });
      // a que diploma se refere? olha para o que vem a seguir
      const after = text.slice(m.index + m[0].length, m.index + m[0].length + 140);
      let dip = null;
      const am = after.match(/^\s*(?:,\s*)?(?:n\.?º\s*\d+\s*,?\s*)?(?:d[aoe]s?|da presente|do presente)\s+(.{0,120})/i);
      if (am) {
        const tail = am[1];
        if (/^(presente|mesm[ao])\s+(lei|diploma|c[óo]digo|regulamento|decreto)/i.test(tail) || /^presente\b/i.test(tail)) dip = null;
        else {
          DIP_RE.lastIndex = 0;
          const dm = /^(Lei|Decreto[\s-]Lei|Decreto Presidencial|Decreto Legislativo Presidencial|Decreto Executivo|Despacho Presidencial)\s+n\.?\s*º?\s*(\d{1,4}\s*[-\/]\s*[A-Z]?\s*\/?\s*\d{2,4}|\d{1,4}\/\d{2,4})/.exec(tail);
          if (dm) dip = diplomaKey(dm[1], dm[2]);
          else for (const n of NAMED) { n.re.lastIndex = 0; const nm2 = new RegExp('^' + n.re.source).exec(tail); if (nm2) { dip = n.key; break; } }
          if (!dip && /^(Lei|Decreto|C[óo]digo|Regulamento|Regime|Constitui[çc][ãa]o)\b/.test(tail)) dip = '?';   // outro diploma não identificado
        }
      }
      refs.push({ start: m.index, end: m.index + m[0].length, kind: 'art', arts: nums, dip });
    }
    // menções a diplomas
    DIP_RE.lastIndex = 0;
    while ((m = DIP_RE.exec(text))) {
      const s = m.index, e = s + m[0].length;
      if (refs.some(r => s < r.end && e > r.start)) continue;
      refs.push({ start: s, end: e, kind: 'dip', dip: diplomaKey(m[1], m[2]) });
    }
    NAMED.forEach(n => { n.re.lastIndex = 0; while ((m = n.re.exec(text))) { const s = m.index, e = s + m[0].length; if (!refs.some(r => s < r.end && e > r.start)) refs.push({ start: s, end: e, kind: 'dip', dip: n.key }); } });
    return refs.sort((a, b) => a.start - b.start);
  }

  /** Chave do próprio diploma a partir do título: «Lei n.º 41/20, de 23 de Dezembro» → «lei 41/20» */
  function ownKey(titulo) {
    DIP_RE.lastIndex = 0;
    const m = DIP_RE.exec(titulo || '');
    return m ? diplomaKey(m[1], m[2]) : null;
  }

  const API = { parse, findRefs, ownKey, diplomaKey, preprocess, strip, isArticle, isHeading };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.LegalParser = API;
})(typeof window !== 'undefined' ? window : globalThis);

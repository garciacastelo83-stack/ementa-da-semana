// Constrói os diplomas a partir do OCR do Diário da República: corta, limpa erros típicos de OCR, organiza e verifica.
// Uso: node build.js  → escreve diplomas.json e relatorio.txt
const fs = require('fs');
const P = require('/home/claude/contrat/web/js/parser.js');
const CFG = JSON.parse(fs.readFileSync(__dirname + '/cfg.json', 'utf8'));

function pagesText(pre) {
  const dir = (process.env.PAGES || __dirname + '/pages') + '/' + pre;
  return fs.readdirSync(dir).filter(f => f.endsWith('.txt')).sort().map(f => fs.readFileSync(dir + '/' + f, 'utf8')).join('\n');
}

// correcções mecânicas de OCR (não mudam palavras, só sinais e marcadores)
function cleanOcr(t) {
  return t
    .replace(/\r/g, '')
    .replace(/^(PARTE|LIVRO|T[ÍI]TULO|CAP[ÍI]TULO|SEC[ÇC][ÃA]O|SUBSEC[ÇC][ÃA]O|ANEXO)\s*([IVXL|!\]\[]{1,6})\s*$/gm, (m, k, r) => k + ' ' + r.replace(/[|!\]\[]/g, 'I'))
    .replace(/[|]/g, '')
    .replace(/(\d)\s?\.\s?[°ºª˚o](?=[\s,;:.)\-–]|$)/gm, '$1.º')     // 5.° 5. º 5.o → 5.º
    .replace(/\b([nN])\s?\.\s?[°ºª˚]\s?/g, '$1.º ')                 // n.° → n.º
    .replace(/\b([nN])\.º\s+(?=\d)/g, '$1.º ')
    .replace(/[“”]/g, '"').replace(/[‘’]/g, "'")
    .replace(/ﬁ/g, 'fi').replace(/ﬂ/g, 'fl')
    .replace(/^\s*[.,'‘’`´:;\-—–]*\s*ARTIGO\s*(\d+)\s*[.,:]?\s*[°ºª˚o]?\s*:?\s*$/gm, 'ARTIGO $1.º')
    .replace(/^.*DI[ÁA]RIO DA REP[ÚU]BLICA DE \d+ DE [A-ZÇ]+ DE \d{4}.*$/gm, '')
    .replace(/^\s*\|\s*(?=ARTIGO)/gm, '')
    .replace(/^O\. E\. \d+ - .*$/gm, '').replace(/^\d+ ex\. - .*$/gm, '')
    .replace(/^[1lI][!|]\)\s/gm, 'l) ')
    .replace(/\b(Anexo|ANEXO)\s+(?:\[L|1\[|\[1|I\[|1\]|\[|l)(?![0-9A-Za-z])/g, '$1 I')
    .replace(/alíneas \]\) e k\)/g, 'alíneas j) e k)')
    .replace(/ € /g, ' e ')
    .replace(/[ \t]+$/gm, '');
}

// letras de alíneas mal lidas: corrige pela sequência a), b), c)…
const NEXT = 'abcdefghijklmnopqrstuvwxyz';
function fixAlineas(art) {
  let prev = null;
  art.texto = art.texto.map(l => {
    l = l.replace(/^\/([a-z]?)[º°]\s/, (x, c) => (c || 'z') + ') ');
    const m = l.match(/^([a-zA-Z£€$]{1,2}|[0-9]{1,2}|[0-9a-z][!|]|[a-z]\])\s*[)\]}]?\s+(?=\S)/);
    const ok = l.match(/^([a-z])\)\s/);
    if (ok && prev && (ok[1] === prev || ok[1] === 'z') && NEXT[NEXT.indexOf(prev) + 1]) { prev = NEXT[NEXT.indexOf(prev) + 1]; return prev + ') ' + l.slice(3); }
    if (ok) { prev = ok[1]; return l; }
    if (/^\d{1,3}\s*[.\-–]\s/.test(l)) { prev = null; return l; }    // novo número: reinicia alíneas
    if (prev && m && m[0].length <= 5) {
      const exp = NEXT[NEXT.indexOf(prev) + 1];
      const tok = m[1];
      // aceita como alínea mal lida: 'ff', '£', 'g]', '8)', 'j)' quando se espera outra letra, etc.
      const looks = /[)\]}]/.test(m[0]) || /^(ff|fl|f|£|€|\$)$/.test(tok);
      if (exp && looks && tok.length <= 2) { prev = exp; return exp + ') ' + l.slice(m[0].length); }
    }
    return l;
  });
}

// vocabulário de todos os diplomas para corrigir palavras partidas («per fil») ou coladas («informaçãorelevante»)
const VOC = new Map();
const WORD = /[A-Za-zÀ-ÿ]+/g;
for (const c of CFG) { const tx = cleanOcr(pagesText(c.pre)).replace(/-\n(?=[a-zà-ÿ])/g, ''); (tx.match(WORD) || []).forEach(w => { const k = w.toLowerCase(); VOC.set(k, (VOC.get(k) || 0) + 1); }); }
const cnt = w => VOC.get(w.toLowerCase()) || 0;
const SHORT = new Set(['e', 'a', 'o', 'é', 'à', 'ao', 'as', 'os', 'de', 'da', 'do', 'em', 'na', 'no', 'nas', 'nos', 'que', 'se', 'por', 'para', 'com', 'um', 'uma']);
const fixes = [], FRAGS = new Set(['contr']);
function fixWords(line) {
  // juntar fragmentos: «per fil» → «perfil» quando «perfil» existe e os pedaços são raros
  let t = line.replace(/\b([A-Za-zÀ-ÿ]{2,})\s([a-zà-ÿ]{2,})\b/g, (m, a, b) => {
    const j = a + b;
    if (cnt(j) >= 2 && (cnt(a) <= 1 || cnt(b) <= 1 || (Math.min(cnt(a), cnt(b)) <= 3 && cnt(j) >= 4 * Math.min(cnt(a), cnt(b)))) && !SHORT.has(a.toLowerCase()) && !SHORT.has(b.toLowerCase())) { fixes.push(m + ' → ' + j); FRAGS.add(a.toLowerCase()); FRAGS.add(b.toLowerCase()); return j; }
    return m;
  });
  // separar palavras coladas: só se a palavra colada é única e as duas partes são frequentes
  t = t.replace(/\b[a-zà-ÿ]{7,}\b/g, w => {
    if (cnt(w) > 1) return w;
    for (let k = 1; k < w.length - 1; k++) {
      const a = w.slice(0, k), b = w.slice(k);
      if (FRAGS.has(a) || FRAGS.has(b)) continue;
      if (/^(sobre|contra|sub|super|inter|auto|anti|extra|semi|micro|macro|multi|infra|entre|ultra|retro|co)$/i.test(a)) continue;
      if (a.length >= 4 && b.length >= 4 && cnt(a) >= 4 && cnt(b) >= 4) { fixes.push(w + ' → ' + a + ' ' + b); return a + ' ' + b; }
    }
    return w;
  });
  return t;
}

function post(l) {
  return l.replace(/alíneas \]\) e k\)/g, 'alíneas j) e k)').replace(/ € /g, ' e ').replace(/iín/g, 'ín').replace(/([A-Za-zÀ-ÿ]+)- ([A-Za-zÀ-ÿ]+)/g, (m, x, y) => {
    const j = x + y.toLowerCase();
    if (/^[A-ZÀ-Ý]/.test(y) && cnt(j) >= 1) return j;                      // «pro- Jectos» → «projectos»
    if (/^(co|contra|auto|ex|pós|pré|vice|sub|anti|recém|ultra)$/i.test(x)) return x + '-' + y;
    if (cnt(j) >= 1) return j;
    return x + '-' + y;
  }).replace(/Anexo1I\b/g, 'Anexo I').replace(/([A-Za-zÀ-ÿ]+)1-\s-/g, '$1i-')
   .replace(/([A-Za-zÀ-ÿ]+)1-?\s?([a-zà-ÿ]+)/g, (m, x, y) => { for (const r of ['i', '', 'l']) if (cnt(x + r + y)) return x + r + y; return x + 'i' + y; });
}
// palavras raras que, trocando uma letra frequentemente confundida pelo OCR, dão uma palavra comum
const CONF = [['A', 'Â'], ['O', 'Ó'], ['E', 'É'], ['T', 'I'], ['Tl', 'Il'], ['np', 'mp'], ['nb', 'mb'], ['rn', 'm'], ['l', 'i'], ['i', 'l'], ['1', 'l'], ['0', 'o'], ['c', 'e'], ['e', 'c'], ['ç', 'g'], ['ã', 'á'], ['á', 'ã'], ['u', 'n'], ['n', 'u']];
function fixTypos(line) {
  return line.replace(/[A-Za-zÀ-ÿ0-9]{5,}/g, w => {
    if (/\d/.test(w) && !/[A-Za-z]/.test(w)) return w;
    if (cnt(w) > 1) return w;
    for (const [x, y] of CONF) { let k = w.indexOf(x); while (k >= 0) { const v = w.slice(0, k) + y + w.slice(k + x.length); if (cnt(v) >= 5) { fixes.push(w + ' → ' + v); return v; } k = w.indexOf(x, k + 1); } }
    return w;
  });
}
function fixHead(t) {
  return fixTypos(t.replace(/\b([A-Za-zÀ-ÿ]{1,})\s([a-zà-ÿ]{2,})\b/g, (m, a, b) => { const j = a + b; if (!SHORT.has(a.toLowerCase()) && !SHORT.has(b.toLowerCase()) && cnt(j) >= 3 && cnt(j) >= Math.min(cnt(a), cnt(b))) { fixes.push(m + ' → ' + j); return j; } return m; }));
}
const out = [], rep = [];
for (const c of CFG) {
  let t = cleanOcr(pagesText(c.pre));
  const lines = t.split('\n');
  let s = lines.findIndex((l, i) => new RegExp(c.start).test(l.trim()) && (!c.startAfter || i > lines.findIndex(x => new RegExp(c.startAfter).test(x.trim()))));
  if (s < 0) { rep.push(c.sigla + ': INÍCIO NÃO ENCONTRADO'); continue; }
  let e = c.end ? lines.findIndex((l, i) => i > s && new RegExp(c.end).test(l.trim())) : -1;
  if (e < 0) e = lines.length;
  // alínea cuja letra o OCR perdeu: linha entre duas alíneas, a anterior terminada em «;»
  const AL = /^([a-z]|ff|£|€)\s?[)\]}]\s/;
  const nb = (k, dir) => { k += dir; while (k >= 0 && k < lines.length && !lines[k].trim()) k += dir; return k; };
  for (let k = s; k < e; k++) {
    const l = lines[k].trim(); if (!l || AL.test(l) || P.isArticle(l) || P.isHeading(l)) continue;
    const pk = nb(k, -1);
    let j = k; while (j < e && j < k + 8 && !/[;.]\s*$/.test(lines[j])) j++;
    const nk = nb(j, 1);
    if (!(pk >= s && nk < e && /;\s*$/.test(lines[pk]) && /;\s*$/.test(lines[j]) && AL.test(lines[nk].trim()))) continue;
    // há uma alínea antes, no mesmo artigo?
    let q = pk, seen = false; while (q >= s && q > k - 40) { const t = lines[q].trim(); if (AL.test(t)) { seen = true; break; } if (P.isArticle(t) || /^\d+\.\s/.test(t)) break; q--; }
    if (!seen) continue;
    if (l === l.toUpperCase()) continue;            // cabeçalho de página
    const lp = (lines[q].trim().match(/^([a-z])\)/) || [])[1], ln = (lines[nk].trim().match(/^([a-z])\)/) || [])[1];
    if (lp && ln && ln.charCodeAt(0) !== lp.charCodeAt(0) + 2) continue;   // não falta letra nenhuma
    const tok = l.split(/\s+/)[0], rest = l.slice(tok.length).trim();
    if (tok.length <= 3 && rest && /^[A-ZÀ-Ýa-zà-ý]/.test(rest) && (/[^A-Za-zÀ-ÿ]/.test(tok) || /^([A-Z])\1$/.test(tok) || (cnt(tok) < 3 && !SHORT.has(tok.toLowerCase())))) { fixes.push('marca de alínea ilegível: ' + l.slice(0, 50)); lines[k] = 'z) ' + rest; }
    else if (/^[A-ZÀ-Ý]/.test(l)) { fixes.push('alínea sem letra: ' + l.slice(0, 50)); lines[k] = 'z) ' + l; }
  }
  const body = lines.slice(s, e).join('\n');
  const doc = P.parse(body, { mainTitle: c.titulo });
  if (c.segTitles) doc.segments.forEach((sg, i) => { if (c.segTitles[i]) sg.title = c.segTitles[i]; });
  if (c.anexos) doc.anexos = JSON.parse(fs.readFileSync(__dirname + '/' + c.anexos, 'utf8'));
  // número de artigo mal lido (ex.: 441 lido como 411): corrige quando o anterior e o seguinte o confirmam
  doc.segments.forEach(sg => sg.artigos.forEach((a, i, arr) => {
    const p = arr[i - 1], n = arr[i + 1];
    if (p && n && !a.suf && !p.suf && !n.suf && a.n !== p.n + 1 && n.n === p.n + 2) { fixes.push('artigo ' + a.num + ' → ' + (p.n + 1) + '.º'); a.n = p.n + 1; a.num = a.n + '.º'; a.id = a.id.replace(/\d+$/, a.n); }
  }));
  doc.segments.forEach(sg => sg.artigos.forEach(a => { fixAlineas(a); a.texto = a.texto.map(l => post(l)).map(l => fixWords(l.replace(/^[lI|]\.\s/, '1. ').replace(/^[lI|]([0-9])\.\s/, '1$1. ').replace(/^([0-9])[lI|]\.\s/, '$11. '))); a.epigrafe = fixHead(fixWords(a.epigrafe || '')); a.texto = a.texto.map(fixTypos); }));
  const para = arr => { const o = []; (arr || []).forEach((l, i) => { if (o.length > 2 && !/[.;:!?]$/.test(o[o.length - 1]) && !/^[A-ZÀ-Ý ]{6,}$/.test(l)) o[o.length - 1] = (o[o.length - 1] + ' ' + l).replace(/([a-zà-ÿ])- ([a-zà-ÿ])/g, '$1$2'); else o.push(l); }); return o; };
  doc.preambulo = para(doc.preambulo).map(post);
  const ROM = ['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII','XIII','XIV','XV','XVI','XVII','XVIII','XIX','XX'];
  const fixTree = nodes => { let last = {}; nodes.forEach(n => { if (n.kind === 'ARTIGO') return; n.epigrafe = fixHead(fixWords(post(n.epigrafe || '')));
      const m = n.label.match(/^(\S+)\s+([IVXL]+)$/);
      if (m) last[n.kind] = ROM.indexOf(m[2]);
      else if (n.label === n.kind) { const k = (last[n.kind] ?? -1) + 1; n.label = n.kind + ' ' + ROM[k]; last[n.kind] = k; fixes.push('título sem número → ' + n.label + ' ' + n.epigrafe); }
      fixTree(n.children); }); };
  doc.segments.forEach(sg => { fixTree(sg.tree); sg.artigos.forEach(a => { a.path = []; }); });
  // caminho (path) dos artigos, recalculado depois das correcções
  doc.segments.forEach(sg => { const byId = new Map(sg.artigos.map(a => [a.id, a])); const walk = (ns, st) => ns.forEach(n => { if (n.kind === 'ARTIGO') { const a = byId.get(n.ref); if (a) a.path = st.map(x => x.label + (x.epigrafe ? ' — ' + x.epigrafe : '')); } else walk(n.children, st.concat(n)); }); walk(sg.tree, []); });
  doc.warnings = doc.warnings;
  out.push({ id: 'inc-' + c.slot, slot: c.slot, sigla: c.sigla, titulo: c.titulo, nome: c.nome, key: c.key, fonte: c.fonte, versao: c.versao || 1, importedAt: Date.now(), incluido: true, doc });
  rep.push('== ' + c.sigla + ' (' + c.titulo + '): linhas ' + s + '-' + e + ' de ' + lines.length + ' | ' + doc.segments.map(x => x.title + ': ' + x.artigos.length + ' arts (1.º a ' + x.artigos[x.artigos.length - 1].num + ')').join(' ; '));
  doc.warnings.forEach(w => rep.push('   ! ' + w));
  doc.segments.forEach(sg => { let prev = 0; sg.artigos.forEach(a => { if (!a.suf && a.n !== prev + 1) rep.push('   ! ' + sg.title + ': depois do ' + prev + '.º vem o ' + a.num); if (!a.suf) prev = a.n; if (!a.epigrafe) rep.push('   ! sem epígrafe: art. ' + a.num); if (!a.texto.length) rep.push('   ! sem texto: art. ' + a.num); }); });
}
fs.writeFileSync(__dirname + '/diplomas.json', JSON.stringify(out));
fs.writeFileSync(__dirname + '/relatorio.txt', rep.join('\n'));
fs.writeFileSync(__dirname + '/correccoes.txt', fixes.join('\n'));
rep.push(fixes.length + ' correcções de palavras (ver correccoes.txt)');
console.log(rep.join('\n'));

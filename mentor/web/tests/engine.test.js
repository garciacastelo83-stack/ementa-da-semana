// Testes unitários do motor de análise e avaliação: node tests/engine.test.js
const assert = require('assert');
const fs = require('fs');
const A = require('../js/analyse.js');
const S = require('../js/assess.js');
let n = 0; const t = (name, fn) => { fn(); n++; console.log('ok -', name); };

const text = fs.readFileSync(__dirname + '/sample.txt', 'utf8');
const blocks = A.textToBlocks(text);
const an = A.analyse(blocks, { title: 'A Célula' });
const lesson = { title: 'A Célula', analysis: an };

t('divide frases sem partir abreviaturas e decimais', () => {
  const s = A.splitSentences('O Dr. Silva mediu 3.5 kg. Depois saiu. Ver p. 4 do manual.');
  assert.deepStrictEqual(s, ['O Dr. Silva mediu 3.5 kg.', 'Depois saiu.', 'Ver p. 4 do manual.']);
});
t('detecta títulos e secções', () => {
  assert.ok(an.sections.length >= 4);
  assert.ok(an.sections.some(s => /Organelos celulares/.test(s.title)));
});
t('extrai definições sem pronomes', () => {
  const terms = an.definitions.map(d => d.term.toLowerCase());
  ['célula', 'células procariontes', 'membrana plasmática', 'mitocôndrias'].forEach(x => assert.ok(terms.includes(x), x));
  assert.strictEqual(A.findDefinition('Isto é uma coisa importante para todos.'), null);
  const d = A.findDefinition('Designa-se por inflação o aumento generalizado dos preços.');
  assert.strictEqual(d.term, 'inflação');
});
t('palavras-chave com referência e sem duplicados', () => {
  const keys = an.keywords.map(k => k.key);
  assert.strictEqual(new Set(keys).size, keys.length);
  assert.ok(keys.includes('respiração celular'));
});
t('fórmulas e exemplos identificados', () => {
  assert.ok(an.formulas.some(f => /6CO2/.test(f.text)));
  assert.ok(an.examples.length >= 1);
});
t('não inventa: todas as frases dos resumos existem no documento', () => {
  const all = new Set(); an.sections.forEach(s => s.sentences.forEach(x => all.add(x.t)));
  [1, 2, 3].forEach(L => {
    const sm = A.buildSummary(lesson, L);
    sm.development.forEach(d => d.sentences.forEach(x => assert.ok(all.has(x.t), x.t)));
  });
});
t('mapa mental com tema central e ramos', () => {
  const m = A.buildMindMap(lesson);
  assert.strictEqual(m.kind, 'root');
  assert.ok(m.children.length >= 3);
  assert.ok(m.children.every(c => c.label.length <= 46));
});
t('pesquisa no documento encontra a passagem certa', () => {
  const r = A.searchLesson(lesson, 'Onde ocorre a fotossíntese?', 3);
  assert.ok(/cloroplastos/.test(r[0].text));
});
t('avaliação gera vários tipos e corrige', () => {
  const qs = S.generate(lesson, { count: 12, seed: 7, levels: [0, 1, 2, 3, 4] });
  const types = new Set(qs.map(q => q.type));
  ['mcq', 'tf', 'cloze', 'open', 'match'].forEach(x => assert.ok(types.has(x), x));
  const mcq = qs.find(q => q.type === 'mcq' && q.level === 0);
  assert.ok(S.check(mcq, mcq.answer).ok);
  assert.ok(!S.check(mcq, mcq.options.find(o => o !== mcq.answer)).ok);
  const cl = qs.find(q => q.type === 'cloze');
  assert.ok(S.check(cl, cl.answer.toUpperCase()).ok, 'cloze tolera maiúsculas');
});
t('modo mestre detecta cópia literal e premeia explicação própria', () => {
  const src = 'As mitocôndrias são organelos responsáveis pela respiração celular, que produz energia na forma de ATP.';
  const copy = S.evaluateExplanation(src, { expected: ['mitocôndrias', 'respiração celular', 'atp'], source: src });
  assert.ok(copy.copied);
  const own = S.evaluateExplanation('As mitocôndrias funcionam como a central eléctrica da célula, porque fazem a respiração celular e assim libertam energia em ATP. Por exemplo, os músculos têm muitas mitocôndrias porque gastam muita energia.', { expected: ['mitocôndrias', 'respiração celular', 'atp'], source: src });
  assert.ok(!own.copied && own.score > copy.score && own.score >= 0.6, JSON.stringify(own));
});
t('índice de domínio exige evidências (tempo/visualização não chega)', () => {
  let ev = S.emptyEvidence();
  for (let i = 0; i < 20; i++) ev = S.addEvidence(ev, 'view');
  assert.strictEqual(S.masteryState(ev), 1);
  ev = S.addEvidence(ev, 'quiz', true); ev = S.addEvidence(ev, 'apply', true);
  assert.strictEqual(S.masteryState(ev), 3);
  ev = S.addEvidence(ev, 'master', true);
  assert.strictEqual(S.masteryState(ev), 4);
  ev = S.addEvidence(ev, 'quiz', false); ev = S.addEvidence(ev, 'quiz', false);
  assert.strictEqual(S.masteryState(ev), 2);
});
t('revisão espaçada SM-2', () => {
  let c = S.srsReview(null, 5); assert.strictEqual(c.interval, 1);
  c = S.srsReview(c, 5); assert.strictEqual(c.interval, 3);
  c = S.srsReview(c, 4); assert.ok(c.interval >= 7);
  c = S.srsReview(c, 1); assert.strictEqual(c.interval, 1); assert.strictEqual(c.lapses, 1);
});
t('documento longo sem títulos é dividido em partes com páginas', () => {
  const bl = []; for (let p = 1; p <= 10; p++) bl.push({ kind: 'p', text: Array(8).fill('O sistema financeiro canaliza a poupança para o investimento produtivo da economia.').join(' '), ref: 'p. ' + p });
  const r = A.analyse(bl, {});
  assert.ok(r.sections.length > 1 && /Parte 1 \(p\. 1/.test(r.sections[0].title));
});
console.log('\n' + n + ' testes passaram');

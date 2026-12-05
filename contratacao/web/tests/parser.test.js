const assert = require('assert');
const P = require('../js/parser.js');
const fs = require('fs');
let n = 0; const t = (name, fn) => { fn(); n++; console.log('ok -', name); };
const doc = P.parse(fs.readFileSync(__dirname + '/amostra.txt', 'utf8'), { mainTitle: 'Lei n.º 99/99' });
const s1 = doc.segments[0], s2 = doc.segments[1];
t('cabeçalhos do DR e números de página removidos', () => { assert.ok(!JSON.stringify(doc).includes('1235')); assert.ok(!JSON.stringify(doc).includes('I SÉRIE')); });
t('preâmbulo separado', () => assert.ok(doc.preambulo.some(l => /Considerando/.test(l))));
t('9 artigos na lei e 2 no código anexo', () => { assert.strictEqual(s1.artigos.length, 9); assert.strictEqual(s2.artigos.length, 2); assert.strictEqual(s2.title, 'CÓDIGO DE TESTE ANEXO'); });
t('epígrafes nos três formatos', () => {
  assert.strictEqual(s1.artigos[0].epigrafe, 'Objecto');
  assert.strictEqual(s1.artigos[2].epigrafe, 'Prazos');
  assert.strictEqual(s1.artigos[3].epigrafe, 'Escolha do procedimento');
});
t('linhas partidas juntas, números e alíneas separados', () => {
  assert.deepStrictEqual(s1.artigos[0].texto, ['A presente Lei estabelece o regime de teste aplicável às entidades públicas.']);
  assert.deepStrictEqual(s1.artigos[1].texto.slice(0, 3), ['1. A presente Lei aplica-se:', 'a) Ao Estado;', 'b) Às autarquias locais.']);
});
t('árvore: Título > Capítulo > Secção > Artigo', () => {
  const tit = s1.tree[0]; assert.strictEqual(tit.label, 'TÍTULO I'); assert.strictEqual(tit.epigrafe, 'PRINCÍPIOS GERAIS');
  const cap2 = tit.children[1]; assert.strictEqual(cap2.label, 'CAPÍTULO II'); assert.strictEqual(cap2.epigrafe, 'Procedimentos');
  assert.strictEqual(cap2.children[0].label, 'SECÇÃO I');
  assert.ok(s1.artigos[2].path.join(' / ').includes('SECÇÃO I — Regras comuns'));
});
t('sem avisos de artigos em falta', () => assert.deepStrictEqual(doc.warnings, []));
t('remissões internas, intervalos e externas', () => {
  const r = P.findRefs(s1.artigos[1].texto.join(' '));
  assert.deepStrictEqual(r.filter(x => x.kind === 'art').map(x => x.arts), [[5], [7, 8, 9]]);
  const r3 = P.findRefs(s1.artigos[2].texto.join(' '));
  assert.strictEqual(r3[0].dip, 'lei 31/22'); assert.deepStrictEqual(r3[0].arts, [48]);
  assert.ok(r3.some(x => x.kind === 'dip' && x.dip === 'lei 31/22'));
  const r4 = P.findRefs(s1.artigos[3].texto.join(' ')); assert.strictEqual(r4[0].dip, null); assert.deepStrictEqual(r4[0].arts, [2]);
  const r5 = P.findRefs(s1.artigos[4].texto.join(' ')); assert.strictEqual(r5[0].dip, 'dp 88/18');
  const r6 = P.findRefs(s1.artigos[5].texto.join(' ')); assert.strictEqual(r6[0].dip, null); assert.strictEqual(r6[1].dip, 'lei 41/20');
});
t('frase com «artigo 5.º da Lei» não é tomada por início de artigo', () => assert.strictEqual(P.isArticle('artigo 5.º da Lei n.º 41/20'), null));
t('chave do diploma a partir do título', () => { assert.strictEqual(P.ownKey('Lei n.º 41/20, de 23 de Dezembro'), 'lei 41/20'); assert.strictEqual(P.ownKey('Decreto Presidencial n.º 88/18'), 'dp 88/18'); });
t('capítulos do código anexo ficam no código, não na lei', () => {
  assert.strictEqual(s2.tree[0].label, 'CAPÍTULO I'); assert.strictEqual(s2.tree[0].epigrafe, 'Princípios');
  assert.ok(!JSON.stringify(s1.tree).includes('Princípios'));
  assert.ok(s2.artigos[0].path[0].startsWith('CAPÍTULO I'));
});
console.log(n + ' testes passaram');

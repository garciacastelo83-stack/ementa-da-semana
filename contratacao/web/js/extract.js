/* Extracção de texto de diplomas: PDF (incluindo páginas em duas colunas do Diário da República), Word (.docx), texto, Markdown e HTML */
(function (root) {
  'use strict';
  async function fromPdf(file, onP) {
    const lib = root.pdfjsLib;
    lib.GlobalWorkerOptions.workerSrc = 'vendor/pdf.worker.min.js';
    const doc = await lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false }).promise;
    const out = [];
    let chars = 0;
    for (let p = 1; p <= doc.numPages; p++) {
      onP && onP('A ler a página ' + p + ' de ' + doc.numPages, p / doc.numPages);
      const page = await doc.getPage(p);
      const vp = page.getViewport({ scale: 1 });
      const W = vp.width, mid = W / 2;
      const tc = await page.getTextContent();
      // agrupa em linhas por coordenada vertical, guardando início e fim horizontais
      const items = tc.items.filter(it => it.str && it.str.trim()).map(it => ({ x: it.transform[4], y: it.transform[5], w: it.width, h: Math.abs(it.transform[3]) || 9, s: it.str }));
      items.sort((a, b) => b.y - a.y || a.x - b.x);
      // separa por coluna: cada item vai para a coluna onde começa; linhas que atravessam o meio ficam a toda a largura
      const rows = [];
      items.forEach(it => {
        let r = rows.find(r => Math.abs(r.y - it.y) <= Math.max(2, it.h * 0.35));
        if (!r) { r = { y: it.y, items: [] }; rows.push(r); }
        r.items.push(it);
      });
      rows.sort((a, b) => b.y - a.y);
      const isTwoCol = rows.filter(r => r.items.some(i => i.x > mid + 5) && r.items.some(i => i.x < mid - 40)).length > rows.length * 0.25;
      const bands = []; let band = { full: [], L: [], R: [] };
      const flush = () => { if (band.L.length || band.R.length) bands.push(band); band = { full: [], L: [], R: [] }; };
      rows.forEach(r => {
        r.items.sort((a, b) => a.x - b.x);
        const minX = r.items[0].x, maxX = Math.max(...r.items.map(i => i.x + i.w));
        const left = r.items.filter(i => i.x < mid - 3), right = r.items.filter(i => i.x >= mid - 3);
        const spans = isTwoCol && left.length && right.length && left.some(i => i.x + i.w > mid + 8);
        if (!isTwoCol || (minX < mid - 40 && maxX > mid + 40 && spans) || (!left.length && !right.length)) {
          flush(); bands.push({ text: joinItems(r.items) }); return;
        }
        if (left.length) band.L.push(joinItems(left));
        if (right.length) band.R.push(joinItems(right));
      });
      flush();
      bands.forEach(b => { if (b.text != null) out.push(b.text); else { out.push(...b.L); out.push(...b.R); } });
      chars += items.reduce((n, i) => n + i.s.length, 0);
    }
    if (chars / Math.max(1, doc.numPages) < 30) throw new Error('Este PDF parece ser uma digitalização (imagem) sem texto. Use um PDF com texto seleccionável ou o ficheiro Word do diploma.');
    return out.join('\n');
  }
  function joinItems(items) {
    let s = '', lastEnd = null;
    items.forEach(i => { if (lastEnd != null && i.x - lastEnd > 1.5 && !s.endsWith(' ') && !i.s.startsWith(' ')) s += ' '; s += i.s; lastEnd = i.x + i.w; });
    return s.replace(/\s+/g, ' ').trim();
  }
  async function fromDocx(file) {
    const zip = await root.JSZip.loadAsync(await file.arrayBuffer());
    const f = zip.file('word/document.xml');
    if (!f) throw new Error('Ficheiro Word inválido.');
    const xml = new DOMParser().parseFromString(await f.async('string'), 'application/xml');
    const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
    const out = [];
    Array.from(xml.getElementsByTagNameNS(W, 'p')).forEach(p => {
      let t = '';
      const walk = n => { for (let c = n.firstChild; c; c = c.nextSibling) { if (c.nodeType !== 1) continue; if (c.localName === 't') t += c.textContent; else if (c.localName === 'tab') t += ' '; else if (c.localName === 'br') t += '\n'; else walk(c); } };
      walk(p);
      if (t.trim()) out.push(t);
    });
    return out.join('\n');
  }
  function fromHtml(html) {
    const d = new DOMParser().parseFromString(html, 'text/html');
    d.querySelectorAll('script,style,nav,header,footer,aside').forEach(e => e.remove());
    const rootEl = d.querySelector('article') || d.querySelector('main') || d.body;
    const out = [];
    rootEl.querySelectorAll('h1,h2,h3,h4,h5,p,li,div').forEach(e => { if (e.children.length && e.tagName === 'DIV') return; const t = e.textContent.replace(/\s+/g, ' ').trim(); if (t) out.push(t); });
    return out.join('\n');
  }
  async function extract(file, onP) {
    const ext = (file.name.split('.').pop() || '').toLowerCase();
    if (file.size > 60 * 1024 * 1024) throw new Error('Ficheiro demasiado grande (máximo 60 MB).');
    if (ext === 'pdf') return fromPdf(file, onP);
    if (ext === 'docx') return fromDocx(file);
    if (ext === 'doc') throw new Error('O formato .doc antigo não é suportado. Guarde o ficheiro como .docx ou PDF.');
    if (ext === 'html' || ext === 'htm') return fromHtml(await file.text());
    if (ext === 'txt' || ext === 'md') return file.text();
    throw new Error('Formato não suportado. Use PDF, Word (.docx), HTML ou texto.');
  }
  root.Extract = { extract, fromHtml };
})(window);

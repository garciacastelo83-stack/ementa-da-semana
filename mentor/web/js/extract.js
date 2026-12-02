/* MENTOR IA — Extracção de texto de documentos (no próprio telemóvel, sem enviar ficheiros para fora)
 * Saída: lista de blocos {kind:'h'|'p', level, text, ref} preservando páginas e diapositivos. */
(function (root) {
  'use strict';
  const MAX_BYTES = 40 * 1024 * 1024;
  const TYPES = {
    pdf: { ext: ['pdf'], mime: ['application/pdf'], magic: [0x25, 0x50, 0x44, 0x46] },
    docx: { ext: ['docx'], mime: ['application/vnd.openxmlformats-officedocument.wordprocessingml.document'], magic: [0x50, 0x4B, 0x03, 0x04] },
    pptx: { ext: ['pptx'], mime: ['application/vnd.openxmlformats-officedocument.presentationml.presentation'], magic: [0x50, 0x4B, 0x03, 0x04] },
    image: { ext: ['jpg', 'jpeg', 'png', 'webp', 'bmp'], mime: ['image/jpeg', 'image/png', 'image/webp', 'image/bmp'] },
    txt: { ext: ['txt', 'md'], mime: ['text/plain', 'text/markdown'] }
  };

  function detectType(file) {
    const ext = (file.name.split('.').pop() || '').toLowerCase();
    for (const k in TYPES) if (TYPES[k].ext.includes(ext)) return k;
    for (const k in TYPES) if (TYPES[k].mime.includes(file.type)) return k;
    if (/^(doc|ppt)$/.test(ext)) throw new Error('O formato antigo .' + ext + ' não é suportado. Guarde o ficheiro como .' + ext + 'x e tente de novo.');
    throw new Error('Tipo de ficheiro não suportado: ' + (ext || file.type || 'desconhecido') + '.');
  }

  async function validate(file, type) {
    if (file.size > MAX_BYTES) throw new Error('Ficheiro demasiado grande (' + (file.size / 1048576).toFixed(1) + ' MB). O limite é 40 MB.');
    if (file.size === 0) throw new Error('O ficheiro está vazio.');
    const magic = TYPES[type].magic;
    if (magic) {
      const head = new Uint8Array(await file.slice(0, 4).arrayBuffer());
      if (!magic.every((b, i) => head[i] === b)) throw new Error('O conteúdo do ficheiro não corresponde a um ' + type.toUpperCase() + ' válido. Pode estar corrompido.');
    }
  }

  async function extract(file, onProgress) {
    const type = detectType(file);
    await validate(file, type);
    const p = onProgress || function () {};
    let blocks;
    if (type === 'pdf') blocks = await fromPdf(file, p);
    else if (type === 'docx') blocks = await fromDocx(file, p);
    else if (type === 'pptx') blocks = await fromPptx(file, p);
    else if (type === 'image') blocks = await fromImages([file], p);
    else blocks = Analyse.textToBlocks(await file.text(), null);
    if (!blocks.some(b => b.text && b.text.length > 2)) throw new Error('Não foi possível encontrar texto neste ficheiro.');
    return { type, blocks };
  }

  // ---------- PDF ----------
  async function fromPdf(file, p) {
    const pdfjsLib = root.pdfjsLib;
    pdfjsLib.GlobalWorkerOptions.workerSrc = 'vendor/pdf.worker.min.js';
    const doc = await pdfjsLib.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false }).promise;
    const pages = [];
    const sizes = [];
    for (let i = 1; i <= doc.numPages; i++) {
      p('A ler página ' + i + ' de ' + doc.numPages, i / doc.numPages * 0.8);
      const page = await doc.getPage(i);
      const tc = await page.getTextContent();
      const lines = [];
      let cur = null;
      tc.items.forEach(it => {
        if (!it.str || !it.str.trim()) { if (cur && it.hasEOL) cur.eol = true; return; }
        const y = Math.round(it.transform[5]);
        const h = Math.abs(it.transform[3]) || it.height || 10;
        if (cur && Math.abs(cur.y - y) <= Math.max(2, h * 0.4) && !cur.eol) { cur.text += (cur.text.endsWith(' ') || it.str.startsWith(' ') ? '' : ' ') + it.str; cur.h = Math.max(cur.h, h); }
        else { cur = { y, h, text: it.str }; lines.push(cur); }
        if (it.hasEOL) cur.eol = true;
      });
      lines.forEach(l => { l.text = l.text.replace(/\s+/g, ' ').trim(); if (l.text) sizes.push(l.h); });
      pages.push({ n: i, lines: lines.filter(l => l.text), page });
    }
    const chars = pages.reduce((a, pg) => a + pg.lines.reduce((b, l) => b + l.text.length, 0), 0);
    if (chars / Math.max(1, pages.length) < 25) {
      // PDF digitalizado: OCR página a página
      const out = [];
      const maxP = Math.min(pages.length, 40);
      for (let i = 0; i < maxP; i++) {
        p('PDF digitalizado: reconhecimento de texto (OCR) na página ' + (i + 1) + ' de ' + maxP, i / maxP);
        const canvas = document.createElement('canvas');
        const vp = pages[i].page.getViewport({ scale: 2 });
        canvas.width = vp.width; canvas.height = vp.height;
        await pages[i].page.render({ canvasContext: canvas.getContext('2d'), viewport: vp }).promise;
        const txt = await ocr(canvas, f => p('OCR página ' + (i + 1), (i + f) / maxP));
        out.push.apply(out, Analyse.textToBlocks(txt, 'p. ' + (i + 1)));
      }
      if (pages.length > maxP) out.push({ kind: 'p', text: '[Nota: apenas as primeiras ' + maxP + ' páginas digitalizadas foram processadas por OCR.]', ref: null });
      return out;
    }
    sizes.sort((a, b) => a - b);
    const median = sizes[Math.floor(sizes.length / 2)] || 10;
    const blocks = [];
    // remove cabeçalhos/rodapés repetidos e números de página
    const freq = {};
    pages.forEach(pg => { const s = new Set(pg.lines.map(l => l.text)); s.forEach(t => freq[t] = (freq[t] || 0) + 1); });
    const repeated = t => pages.length >= 4 && freq[t] >= Math.max(3, pages.length * 0.5);
    pages.forEach(pg => {
      const ref = 'p. ' + pg.n;
      let buf = [], lastY = null, lastH = null;
      const flush = () => { if (buf.length) { blocks.push.apply(blocks, Analyse.textToBlocks(buf.join('\n'), ref).map(b => b.kind === 'h' && b.level === 2 && b.text.split(' ').length > 6 ? { kind: 'p', text: b.text, ref } : b)); buf = []; } };
      pg.lines.forEach(l => {
        if (repeated(l.text) || /^(p[áa]g(ina)?\.?\s*)?\d{1,4}(\s*(de|\/)\s*\d{1,4})?$/i.test(l.text)) return;
        const big = l.h >= median * 1.18 && l.text.length < 120 && !/[.;,]$/.test(l.text);
        if (big) {
          flush();
          const prev = blocks[blocks.length - 1];
          if (prev && prev.kind === 'h' && prev.ref === ref && Math.abs(prev._h - l.h) < 0.5 && lastY !== null && Math.abs(lastY - l.y) < l.h * 1.8) prev.text += ' ' + l.text; // título em 2 linhas
          else blocks.push({ kind: 'h', level: l.h >= median * 1.6 ? 1 : 2, text: l.text, ref, _h: l.h });
        } else {
          if (lastY !== null && Math.abs(lastY - l.y) > (lastH || median) * 1.9) buf.push('');
          buf.push(l.text);
        }
        lastY = l.y; lastH = l.h;
      });
      flush();
    });
    blocks.forEach(b => delete b._h);
    return mergeParagraphsAcrossPages(blocks);
  }
  function mergeParagraphsAcrossPages(blocks) {
    const out = [];
    blocks.forEach(b => {
      const prev = out[out.length - 1];
      if (prev && prev.kind === 'p' && b.kind === 'p' && !prev.bullet && !b.bullet && prev.ref !== b.ref && !/[.!?:]$/.test(prev.text) && /^[\p{Ll}]/u.test(b.text)) {
        prev.text = prev.text.replace(/-$/, '') + (prev.text.endsWith('-') ? '' : ' ') + b.text; prev.ref = prev.ref + '–' + b.ref.replace('p. ', '');
      } else out.push(b);
    });
    return out;
  }

  // ---------- Word (.docx) ----------
  const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  async function fromDocx(file, p) {
    p('A abrir documento Word', 0.2);
    const zip = await root.JSZip.loadAsync(await file.arrayBuffer());
    const xmlF = zip.file('word/document.xml');
    if (!xmlF) throw new Error('Documento Word inválido (falta word/document.xml).');
    const xml = new DOMParser().parseFromString(await xmlF.async('string'), 'application/xml');
    // estilos de título (nomes podem estar traduzidos: «Título 1», «Heading 1»)
    const headingStyles = {};
    const st = zip.file('word/styles.xml');
    if (st) {
      const sx = new DOMParser().parseFromString(await st.async('string'), 'application/xml');
      Array.from(sx.getElementsByTagNameNS(W, 'style')).forEach(s => {
        const id = s.getAttributeNS(W, 'styleId') || s.getAttribute('w:styleId');
        const nameEl = s.getElementsByTagNameNS(W, 'name')[0];
        const name = nameEl ? (nameEl.getAttributeNS(W, 'val') || nameEl.getAttribute('w:val') || '') : '';
        const ol = s.getElementsByTagNameNS(W, 'outlineLvl')[0];
        let lvl = null;
        const m = (name + ' ' + id).match(/(heading|t[íi]tulo|cabe[çc]alho)\s*(\d)/i);
        if (m) lvl = +m[2];
        else if (/^(title|t[íi]tulo)$/i.test(name)) lvl = 1;
        else if (ol) lvl = +(ol.getAttributeNS(W, 'val') || ol.getAttribute('w:val')) + 1;
        if (lvl) headingStyles[id] = Math.min(3, lvl);
      });
    }
    p('A extrair texto', 0.6);
    const body = xml.getElementsByTagNameNS(W, 'body')[0];
    const blocks = [];
    let pn = 0;
    const paraText = para => {
      let t = '';
      const walk = n => {
        for (let c = n.firstChild; c; c = c.nextSibling) {
          if (c.nodeType !== 1) continue;
          const ln = c.localName;
          if (ln === 't') t += c.textContent;
          else if (ln === 'tab') t += ' ';
          else if (ln === 'br' || ln === 'cr') t += '\n';
          else if (ln === 'delText' || ln === 'instrText') continue;
          else walk(c);
        }
      };
      walk(para);
      return t;
    };
    const handlePara = (para, inTable) => {
      const text = paraText(para).replace(/\s+\n/g, '\n').trim();
      if (!text) return;
      pn++;
      const pPr = para.getElementsByTagNameNS(W, 'pPr')[0];
      let level = 0, bullet = false;
      if (pPr) {
        const ps = pPr.getElementsByTagNameNS(W, 'pStyle')[0];
        const sid = ps ? (ps.getAttributeNS(W, 'val') || ps.getAttribute('w:val')) : null;
        if (sid && headingStyles[sid]) level = headingStyles[sid];
        else if (sid && /^(heading|ttulo|titulo)(\d)$/i.test(sid)) level = Math.min(3, +sid.match(/\d$/)[0]);
        const ol = pPr.getElementsByTagNameNS(W, 'outlineLvl')[0];
        if (!level && ol) level = Math.min(3, +(ol.getAttributeNS(W, 'val') || ol.getAttribute('w:val')) + 1);
        bullet = !!pPr.getElementsByTagNameNS(W, 'numPr')[0];
      }
      if (!level && !inTable && text.length < 90 && !/[.;:,]$/.test(text)) {
        // parágrafo todo a negrito e curto: provável título
        const runs = Array.from(para.getElementsByTagNameNS(W, 'r'));
        const allBold = runs.length && runs.every(r => { const rp = r.getElementsByTagNameNS(W, 'rPr')[0]; return !r.textContent.trim() || (rp && rp.getElementsByTagNameNS(W, 'b')[0]); });
        if (allBold && text.split(/\s+/).length <= 12) level = 2;
      }
      const ref = '§ ' + pn;
      if (level) blocks.push({ kind: 'h', level, text: text.replace(/\n/g, ' '), ref });
      else text.split('\n').forEach(t => t.trim() && blocks.push({ kind: 'p', text: t.trim(), ref, bullet }));
    };
    for (let c = body.firstChild; c; c = c.nextSibling) {
      if (c.nodeType !== 1) continue;
      if (c.localName === 'p') handlePara(c, false);
      else if (c.localName === 'tbl') {
        Array.from(c.getElementsByTagNameNS(W, 'tr')).forEach(tr => {
          const cells = Array.from(tr.getElementsByTagNameNS(W, 'tc')).map(tc => Array.from(tc.getElementsByTagNameNS(W, 'p')).map(paraText).join(' ').trim()).filter(Boolean);
          if (cells.length) { pn++; blocks.push({ kind: 'p', text: cells.join(' — ') + (/[.!?]$/.test(cells[cells.length - 1]) ? '' : '.'), ref: '§ ' + pn, table: true }); }
        });
      } else if (c.localName === 'sdt') Array.from(c.getElementsByTagNameNS(W, 'p')).forEach(pp => handlePara(pp, false));
    }
    return blocks;
  }

  // ---------- PowerPoint (.pptx) ----------
  const AN = 'http://schemas.openxmlformats.org/drawingml/2006/main';
  const PN = 'http://schemas.openxmlformats.org/presentationml/2006/main';
  async function fromPptx(file, p) {
    const zip = await root.JSZip.loadAsync(await file.arrayBuffer());
    const slides = Object.keys(zip.files).filter(n => /^ppt\/slides\/slide\d+\.xml$/.test(n))
      .sort((a, b) => +a.match(/(\d+)\.xml$/)[1] - +b.match(/(\d+)\.xml$/)[1]);
    if (!slides.length) throw new Error('A apresentação não contém diapositivos.');
    const blocks = [];
    for (let i = 0; i < slides.length; i++) {
      p('A ler diapositivo ' + (i + 1) + ' de ' + slides.length, (i + 1) / slides.length);
      const num = +slides[i].match(/(\d+)\.xml$/)[1];
      const ref = 'diap. ' + (i + 1);
      const xml = new DOMParser().parseFromString(await zip.file(slides[i]).async('string'), 'application/xml');
      const shapes = Array.from(xml.getElementsByTagNameNS(PN, 'sp'));
      let title = null;
      const body = [];
      shapes.forEach(sp => {
        const ph = sp.getElementsByTagNameNS(PN, 'ph')[0];
        const phType = ph ? ph.getAttribute('type') : null;
        const paras = Array.from(sp.getElementsByTagNameNS(AN, 'p')).map(pp => Array.from(pp.getElementsByTagNameNS(AN, 't')).map(t => t.textContent).join('').trim()).filter(Boolean);
        if (!paras.length) return;
        if ((phType === 'title' || phType === 'ctrTitle') && !title) title = paras.join(' ');
        else if (phType === 'sldNum' || phType === 'dt' || phType === 'ftr') return;
        else body.push.apply(body, paras);
      });
      // tabelas
      Array.from(xml.getElementsByTagNameNS(AN, 'tr')).forEach(tr => {
        const cells = Array.from(tr.getElementsByTagNameNS(AN, 'tc')).map(tc => tc.textContent.trim()).filter(Boolean);
        if (cells.length) body.push(cells.join(' — '));
      });
      blocks.push({ kind: 'h', level: 1, text: title || ('Diapositivo ' + (i + 1)), ref });
      body.forEach(t => blocks.push({ kind: 'p', text: /[.!?:]$/.test(t) ? t : t + '.', ref, bullet: true }));
      // notas do orador
      const relF = zip.file('ppt/slides/_rels/slide' + num + '.xml.rels');
      if (relF) {
        const rel = (await relF.async('string')).match(/Target="\.\.\/notesSlides\/(notesSlide\d+\.xml)"/);
        const nf = rel && zip.file('ppt/notesSlides/' + rel[1]);
        if (nf) {
          const nx = new DOMParser().parseFromString(await nf.async('string'), 'application/xml');
          const notes = Array.from(nx.getElementsByTagNameNS(PN, 'sp')).filter(sp => { const ph = sp.getElementsByTagNameNS(PN, 'ph')[0]; return ph && ph.getAttribute('type') === 'body'; })
            .map(sp => Array.from(sp.getElementsByTagNameNS(AN, 'p')).map(pp => Array.from(pp.getElementsByTagNameNS(AN, 't')).map(t => t.textContent).join('')).join(' ')).join(' ').trim();
          if (notes) blocks.push({ kind: 'p', text: notes, ref: ref + ' (notas)' });
        }
      }
    }
    return blocks;
  }

  // ---------- Fotografias (OCR em português) ----------
  let worker = null;
  async function getWorker(progress) {
    if (worker) return worker;
    const T = root.Tesseract;
    if (!T) throw new Error('O módulo de OCR não está disponível.');
    worker = await T.createWorker('por', 1, {
      workerPath: 'vendor/ocr/worker.min.js',
      corePath: 'vendor/ocr/tesseract-core-lstm.wasm.js',
      langPath: 'vendor/ocr',
      gzip: false,
      cacheMethod: 'none',
      workerBlobURL: false,
      logger: m => { if (progress && m.status === 'recognizing text') progress(m.progress); }
    });
    return worker;
  }
  let ocrProgress = null;
  async function ocr(image, onP) {
    ocrProgress = onP;
    const w = await getWorker(f => ocrProgress && ocrProgress(f));
    const { data } = await w.recognize(image);
    return data.text || '';
  }
  async function prepareImage(file) {
    // reduz e converte para tons de cinzento com contraste para melhorar o OCR
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('Não foi possível abrir a imagem.')); i.src = url; });
      const max = 2200, sc = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc);
      const ctx = c.getContext('2d');
      ctx.drawImage(img, 0, 0, c.width, c.height);
      const d = ctx.getImageData(0, 0, c.width, c.height);
      for (let i = 0; i < d.data.length; i += 4) {
        const g = 0.299 * d.data[i] + 0.587 * d.data[i + 1] + 0.114 * d.data[i + 2];
        const v = Math.max(0, Math.min(255, (g - 128) * 1.35 + 128));
        d.data[i] = d.data[i + 1] = d.data[i + 2] = v;
      }
      ctx.putImageData(d, 0, 0);
      return c;
    } finally { URL.revokeObjectURL(url); }
  }
  async function fromImages(files, p) {
    const blocks = [];
    for (let i = 0; i < files.length; i++) {
      await validate(files[i], 'image');
      p('A preparar a fotografia ' + (i + 1), i / files.length);
      const canvas = await prepareImage(files[i]);
      const txt = await ocr(canvas, f => p('Reconhecimento de texto (OCR) ' + Math.round(f * 100) + '%', (i + f) / files.length));
      blocks.push.apply(blocks, Analyse.textToBlocks(txt, files.length > 1 ? 'foto ' + (i + 1) : 'foto'));
    }
    return blocks;
  }

  root.Extract = { extract, fromImages, detectType, MAX_BYTES };
})(window);

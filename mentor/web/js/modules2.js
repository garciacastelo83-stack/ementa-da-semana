/* MENTOR IA — módulos de estudo (parte 2) */
(function (root) {
  'use strict';
  const M = root.Modules;
  let cleanups = [];
  M.cleanup = () => { cleanups.forEach(f => { try { f(); } catch (e) { /* */ } }); cleanups = []; };

  // ================= MAPA MENTAL =================
  const PAL = {
    light: { bg: '#FFFFFF', root: ['#101A33', '#FFFFFF'], branch: ['#6556D9', '#FFFFFF'], sub: ['#EEEBFC', '#3B2FA0'], concept: ['#E6F7F4', '#0F6E62'], example: ['#FFF4E3', '#8A5A0B'], relation: ['#FDECEF', '#A3263C'], stroke: '#C9CFDD', link: '#8490A8' },
    dark: { bg: '#141F3D', root: ['#6556D9', '#FFFFFF'], branch: ['#3A2F8F', '#FFFFFF'], sub: ['#25306A', '#D9D4FF'], concept: ['#123B45', '#9BF0E2'], example: ['#3D2F14', '#F6D49B'], relation: ['#43202B', '#F8B4C0'], stroke: '#2C3A63', link: '#5B6A92' }
  };
  const NW = { root: 180, branch: 160, sub: 150, concept: 140, example: 160, relation: 150 };
  function wrap(text, width, fs) {
    const maxC = Math.floor(width / (fs * 0.56));
    const out = []; let cur = '';
    String(text).split(/\s+/).forEach(w => {
      if ((cur + ' ' + w).trim().length > maxC) { if (cur) out.push(cur); cur = w.length > maxC ? w.slice(0, maxC - 1) + '…' : w; } else cur = (cur + ' ' + w).trim();
    });
    if (cur) out.push(cur);
    if (out.length > 3) { out.length = 3; out[2] = out[2].replace(/.{0,2}$/, '…'); }
    return out;
  }
  function layout(rootN) {
    const GAPX = 44, GAPY = 12;
    const measure = n => {
      n.w = NW[n.kind] || 140; n.fs = n.kind === 'root' ? 14 : 12.5;
      n.lines = wrap(n.label, n.w - 20, n.fs); n.h = n.lines.length * (n.fs * 1.3) + 18;
      const kids = n.collapsed ? [] : n.children;
      kids.forEach(measure);
      n.sub = Math.max(n.h, kids.reduce((a, c) => a + c.sub, 0) + Math.max(0, kids.length - 1) * GAPY);
    };
    measure(rootN);
    rootN.x = -rootN.w / 2; rootN.y = -rootN.h / 2;
    const kids = rootN.collapsed ? [] : rootN.children;
    // equilibra os ramos à esquerda e à direita
    const right = [], left = []; let hr = 0, hl = 0;
    kids.forEach(c => { if (hr <= hl) { right.push(c); hr += c.sub + GAPY; } else { left.push(c); hl += c.sub + GAPY; } });
    const place = (n, side, xEdge, yTop) => {
      n.side = side;
      n.x = side > 0 ? xEdge : xEdge - n.w;
      n.y = yTop + n.sub / 2 - n.h / 2;
      let y = yTop + (n.sub - ((n.collapsed ? [] : n.children).reduce((a, c) => a + c.sub, 0) + Math.max(0, n.children.length - 1) * GAPY)) / 2;
      if (!n.collapsed) n.children.forEach(c => { place(c, side, side > 0 ? n.x + n.w + GAPX : n.x - GAPX, y); y += c.sub + GAPY; });
    };
    [[right, 1, hr], [left, -1, hl]].forEach(([arr, side, tot]) => {
      let y = -(tot - GAPY) / 2;
      arr.forEach(c => { place(c, side, side > 0 ? rootN.x + rootN.w + GAPX + 10 : rootN.x - GAPX - 10, y); y += c.sub + GAPY; });
    });
  }
  function eachVisible(n, fn, parent) { fn(n, parent); if (!n.collapsed) n.children.forEach(c => eachVisible(c, fn, n)); }
  function pos(n) { return { x: n.x + (n.dx || 0), y: n.y + (n.dy || 0) }; }
  function svgFor(rootN, pal, forExport) {
    let minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
    eachVisible(rootN, n => { const p = pos(n); minX = Math.min(minX, p.x); minY = Math.min(minY, p.y); maxX = Math.max(maxX, p.x + n.w); maxY = Math.max(maxY, p.y + n.h); });
    let links = '', nodes = '';
    eachVisible(rootN, (n, par) => {
      const p = pos(n);
      if (par) {
        const q = pos(par);
        const side = n.side;
        const x1 = side > 0 ? q.x + par.w : q.x, y1 = q.y + par.h / 2, x2 = side > 0 ? p.x : p.x + n.w, y2 = p.y + n.h / 2;
        const mx = (x1 + x2) / 2;
        links += '<path class="mm-link" d="M' + x1 + ',' + y1 + ' C' + mx + ',' + y1 + ' ' + mx + ',' + y2 + ' ' + x2 + ',' + y2 + '" stroke="' + (par.kind === 'root' ? pal.branch[0] : pal.link) + '" fill="none" stroke-width="2" opacity=".6"/>';
      }
      const c = pal[n.kind] || pal.concept;
      const hasKids = n.children.length > 0;
      nodes += '<g class="mm-node" data-id="' + n.id + '" transform="translate(' + p.x + ',' + p.y + ')"><rect width="' + n.w + '" height="' + n.h + '" rx="' + (n.kind === 'root' ? 16 : 11) + '" fill="' + c[0] + '" stroke="' + (n.kind === 'root' || n.kind === 'branch' ? 'none' : pal.stroke) + '"/>' +
        n.lines.map((ln, i) => '<text x="' + n.w / 2 + '" y="' + (12 + n.fs + i * n.fs * 1.3 - 3) + '" text-anchor="middle" font-size="' + n.fs + '" font-weight="' + (n.kind === 'root' || n.kind === 'branch' ? 700 : 500) + '" fill="' + c[1] + '" font-family="Inter, Arial, sans-serif">' + esc(ln) + '</text>').join('') +
        (hasKids && !forExport ? '<g transform="translate(' + (n.side < 0 ? -9 : n.w - 9) + ',' + (n.h / 2 - 9) + ')"><circle cx="9" cy="9" r="9" fill="' + pal.bg + '" stroke="' + pal.stroke + '"/><text x="9" y="13" text-anchor="middle" font-size="12" font-weight="700" fill="' + pal.link + '">' + (n.collapsed ? '+' : '–') + '</text></g>' : '') +
        (n.kind === 'root' && hasKids && !forExport ? '' : '') + '</g>';
    });
    return { inner: links + nodes, box: { x: minX - 30, y: minY - 30, w: maxX - minX + 60, h: maxY - minY + 60 } };
  }

  M.mindmap = function (v, l) {
    l.seen = l.seen || {}; if (!l.seen.mapa) { l.seen.mapa = Date.now(); App.saveLesson(l); }
    if (!l.mindmap) { l.mindmap = Analyse.buildMindMap(l); App.saveLesson(l); }
    const tree = l.mindmap;
    const theme = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
    v.innerHTML = '<div class="screen" style="padding-top:0">' + M.head(l, 'Mapa mental', 'Toque num conceito · arraste para mover', '<button class="iconbtn" id="mmExp" aria-label="Exportar">' + icon('download') + '</button>') +
      '<div class="mmwrap" id="mmw"><div class="mmtools"><button class="iconbtn" id="mmIn" aria-label="Aproximar">' + icon('zoomin') + '</button><button class="iconbtn" id="mmOut" aria-label="Afastar">' + icon('zoomout') + '</button><button class="iconbtn" id="mmFit" aria-label="Ajustar ao ecrã">' + icon('fit') + '</button></div><svg id="mmsvg" xmlns="http://www.w3.org/2000/svg"></svg></div>' +
      '<div class="btnrow mt"><button class="btn ghost sm" id="mmAll">Expandir tudo</button><button class="btn ghost sm" id="mmNone">Recolher tudo</button><button class="btn ghost sm" id="mmReset">Regenerar</button></div></div>';
    M.bind(v);
    const svg = $('#mmsvg'), wrapEl = $('#mmw');
    let view = null; // {x,y,w,h}
    const byId = {}; const index = n => { byId[n.id] = n; n.children.forEach(index); }; index(tree);
    let saveT = null;
    const persist = () => { clearTimeout(saveT); saveT = setTimeout(() => App.saveLesson(l), 400); };
    const render = (fit) => {
      layout(tree);
      const out = svgFor(tree, PAL[theme], false);
      svg.innerHTML = '<rect x="-100000" y="-100000" width="200000" height="200000" fill="' + PAL[theme].bg + '"/>' + out.inner;
      if (fit || !view) {
        const r = wrapEl.getBoundingClientRect();
        const ar = r.width / Math.max(1, r.height);
        let { x, y, w, h } = out.box;
        if (w / h < ar) { const nw = h * ar; x -= (nw - w) / 2; w = nw; } else { const nh = w / ar; y -= (nh - h) / 2; h = nh; }
        // na abertura, num ecrã estreito, mostra o centro do mapa com texto legível
        const maxW = r.width * 1.2;
        if (fit !== 'all' && w > maxW) { w = maxW; h = w / ar; x = -w / 2; y = -h / 2; }
        view = { x, y, w, h };
      }
      svg.setAttribute('viewBox', [view.x, view.y, view.w, view.h].join(' '));
    };
    render(true);
    const zoom = (f, cx, cy) => {
      const r = svg.getBoundingClientRect();
      const px = cx == null ? 0.5 : (cx - r.left) / r.width, py = cy == null ? 0.5 : (cy - r.top) / r.height;
      const nw = Math.max(120, Math.min(20000, view.w / f)), nh = nw * view.h / view.w;
      view.x += (view.w - nw) * px; view.y += (view.h - nh) * py; view.w = nw; view.h = nh;
      svg.setAttribute('viewBox', [view.x, view.y, view.w, view.h].join(' '));
    };
    $('#mmIn').onclick = () => zoom(1.3); $('#mmOut').onclick = () => zoom(1 / 1.3); $('#mmFit').onclick = () => render('all');
    svg.addEventListener('wheel', e => { e.preventDefault(); zoom(e.deltaY < 0 ? 1.12 : 1 / 1.12, e.clientX, e.clientY); }, { passive: false });
    // gestos: arrastar fundo = deslocar; arrastar nó = mover; dois dedos = zoom
    const pts = new Map();
    let drag = null, pinch = null;
    const toSvg = (cx, cy) => { const r = svg.getBoundingClientRect(); return { x: view.x + (cx - r.left) / r.width * view.w, y: view.y + (cy - r.top) / r.height * view.h }; };
    svg.addEventListener('pointerdown', e => {
      svg.setPointerCapture(e.pointerId);
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) }; drag = null; return; }
      const g = e.target.closest('.mm-node');
      drag = { node: g ? byId[g.dataset.id] : null, sx: e.clientX, sy: e.clientY, moved: false, vx: view.x, vy: view.y, ndx: g ? (byId[g.dataset.id].dx || 0) : 0, ndy: g ? (byId[g.dataset.id].dy || 0) : 0, toggle: !!e.target.closest('g g') };
    });
    svg.addEventListener('pointermove', e => {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinch && pts.size === 2) {
        const [a, b] = [...pts.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y);
        zoom(d / pinch.d, (a.x + b.x) / 2, (a.y + b.y) / 2); pinch.d = d; return;
      }
      if (!drag) return;
      const r = svg.getBoundingClientRect();
      const dx = (e.clientX - drag.sx) * view.w / r.width, dy = (e.clientY - drag.sy) * view.h / r.height;
      if (Math.abs(e.clientX - drag.sx) + Math.abs(e.clientY - drag.sy) > 6) drag.moved = true;
      if (!drag.moved) return;
      if (drag.node && drag.node.kind !== 'root') {
        const shift = (n, ddx, ddy) => { n.dx = (n.dx || 0) + ddx; n.dy = (n.dy || 0) + ddy; n.children.forEach(c => shift(c, ddx, ddy)); };
        const ddx = drag.ndx + dx - (drag.node.dx || 0), ddy = drag.ndy + dy - (drag.node.dy || 0);
        shift(drag.node, ddx, ddy);
        const out = svgFor(tree, PAL[theme], false);
        svg.innerHTML = '<rect x="-100000" y="-100000" width="200000" height="200000" fill="' + PAL[theme].bg + '"/>' + out.inner;
      } else { view.x = drag.vx - dx; view.y = drag.vy - dy; svg.setAttribute('viewBox', [view.x, view.y, view.w, view.h].join(' ')); }
    });
    const up = e => {
      pts.delete(e.pointerId);
      if (pts.size < 2) pinch = null;
      if (!drag) return;
      const d = drag; drag = null;
      if (d.moved) { if (d.node) persist(); return; }
      if (!d.node) return;
      if (d.toggle && d.node.children.length) { d.node.collapsed = !d.node.collapsed; persist(); render(false); return; }
      nodeSheet(d.node);
    };
    svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);
    void toSvg;
    const nodeSheet = n => {
      UI.sheet('<div class="lvl">' + ({ root: 'Tema central', branch: 'Ramo principal', sub: 'Sub-ramo', concept: 'Conceito', example: 'Exemplo', relation: 'Relação' }[n.kind] || '') + '</div><h3 class="mt" style="margin-top:4px">' + esc(n.full || n.label) + '</h3>' +
        (n.detail ? '<div class="def small">' + esc(n.detail) + UI.refs(n.ref) + '</div>' : n.ref ? '<p>' + UI.refs(n.ref) + '</p>' : '') +
        '<div class="btnrow mt">' + (n.children.length ? '<button class="btn soft sm" data-a="tog">' + (n.collapsed ? 'Expandir' : 'Recolher') + '</button>' : '') + '<button class="btn ghost sm" data-a="edit">' + icon('edit') + 'Editar</button><button class="btn ghost sm" data-a="add">+ Sub-ramo</button>' + (n.kind !== 'root' ? '<button class="btn danger sm" data-a="del">' + icon('trash') + '</button>' : '') + '</div>', (el, close) => {
        $$('[data-a]', el).forEach(b => b.onclick = async () => {
          const a = b.dataset.a; close();
          if (a === 'tog') n.collapsed = !n.collapsed;
          if (a === 'edit') { const t = await UI.prompt('Editar conceito', 'Texto', n.full || n.label); if (t == null || !t.trim()) return; n.full = t.trim(); n.label = Analyse.shortLabel(t, 46); }
          if (a === 'add') { const t = await UI.prompt('Novo sub-ramo', 'Texto', ''); if (!t || !t.trim()) return; const c = { id: 'u' + Date.now(), label: Analyse.shortLabel(t, 46), full: t.trim(), kind: 'concept', children: [], collapsed: false }; n.children.push(c); byId[c.id] = c; n.collapsed = false; }
          if (a === 'del') { if (!await UI.confirm('Remover', 'Remover «' + n.label + '» e os seus sub-ramos do mapa?', 'Remover', true)) return; const rm = p => { p.children = p.children.filter(c => c !== n); p.children.forEach(rm); }; rm(tree); }
          await App.saveLesson(l); render(false);
        });
      });
    };
    const setAll = (n, c) => { if (n.kind !== 'root') n.collapsed = c && n.children.length > 0; n.children.forEach(x => setAll(x, c)); };
    $('#mmAll').onclick = () => { setAll(tree, false); persist(); render(true); };
    $('#mmNone').onclick = () => { setAll(tree, true); tree.children.forEach(c => c.collapsed = true); persist(); render(true); };
    $('#mmReset').onclick = async () => { if (!await UI.confirm('Regenerar mapa', 'As alterações feitas ao mapa serão substituídas por um mapa novo gerado a partir da análise.', 'Regenerar')) return; l.mindmap = Analyse.buildMindMap(l); await App.saveLesson(l); M.mindmap(v, l); };
    $('#mmExp').onclick = () => UI.sheet('<h3>Exportar mapa mental</h3><div class="btnrow mt"><button class="btn" data-f="png">Imagem PNG</button><button class="btn ghost" data-f="pdf">Documento PDF</button></div>', (el, close) => {
      $$('[data-f]', el).forEach(b => b.onclick = async () => { close(); try { await M.exportMap(l, b.dataset.f); } catch (e) { UI.toast('Erro ao exportar: ' + e.message); } });
    });
    const onResize = () => render(true);
    window.addEventListener('resize', onResize); cleanups.push(() => window.removeEventListener('resize', onResize));
  };
  M.mapPng = async function (tree, scale) {
    const T = JSON.parse(JSON.stringify(tree));
    layout(T);
    const out = svgFor(T, PAL.light, true);
    const b = out.box;
    const svgStr = '<svg xmlns="http://www.w3.org/2000/svg" width="' + b.w + '" height="' + b.h + '" viewBox="' + [b.x, b.y, b.w, b.h].join(' ') + '"><rect x="' + b.x + '" y="' + b.y + '" width="' + b.w + '" height="' + b.h + '" fill="#FFFFFF"/>' + out.inner + '</svg>';
    const img = new Image();
    await new Promise((res, rej) => { img.onload = res; img.onerror = () => rej(new Error('falha ao desenhar o mapa')); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgStr); });
    const s = Math.min(scale || 2, 8000 / Math.max(b.w, b.h));
    const c = document.createElement('canvas'); c.width = Math.round(b.w * s); c.height = Math.round(b.h * s);
    const ctx = c.getContext('2d'); ctx.scale(s, s); ctx.drawImage(img, 0, 0);
    return { canvas: c, w: b.w, h: b.h };
  };
  M.exportMap = async function (l, fmt) {
    const { canvas, w, h } = await M.mapPng(l.mindmap, 2);
    const name = 'Mapa-mental-' + l.title.replace(/[^\p{L}\p{N}]+/gu, '-').slice(0, 50);
    if (fmt === 'png') { const blob = await new Promise(r => canvas.toBlob(r, 'image/png')); await Platform.saveFile(name + '.png', blob, 'image/png'); }
    else {
      const { jsPDF } = root.jspdf;
      const land = w >= h;
      const doc = new jsPDF({ orientation: land ? 'landscape' : 'portrait', unit: 'mm', format: 'a4' });
      const PW = land ? 297 : 210, PH = land ? 210 : 297, m = 10;
      doc.setFontSize(12); doc.setFont('helvetica', 'bold'); doc.text(M.pdfSafe(l.title + ' — Mapa mental'), m, m + 4);
      const sc = Math.min((PW - 2 * m) / w, (PH - 2 * m - 10) / h);
      doc.addImage(canvas.toDataURL('image/png'), 'PNG', m, m + 9, w * sc, h * sc);
      doc.setFontSize(8); doc.setFont('helvetica', 'normal'); doc.setTextColor(132, 144, 168); doc.text('MENTOR IA', PW - m, PH - 5, { align: 'right' });
      await Platform.saveFile(name + '.pdf', doc.output('blob'), 'application/pdf');
    }
    if (!Platform.isAndroid()) UI.toast('Mapa exportado.');
  };

  // ================= NARRAÇÃO (partilhada por áudio e vídeo) =================
  function Narrator(script, hooks) {
    const flat = [];
    script.chapters.forEach((c, ci) => c.lines.forEach((t, li) => flat.push({ ci, li, t })));
    const st = { i: 0, playing: false, token: 0 };
    const p = App.profile.prefs;
    const speakCur = () => {
      if (st.i >= flat.length) { st.playing = false; hooks.onEnd && hooks.onEnd(); hooks.onState(st); return; }
      const tk = ++st.token;
      hooks.onLine(flat[st.i], st.i, flat.length);
      Platform.speak(flat[st.i].t, {
        rate: st.rate || p.rate || 1, voice: p.voice,
        onEnd: () => { if (tk !== st.token || !st.playing) return; st.i++; speakCur(); },
        onError: err => { if (tk !== st.token) return; st.playing = false; hooks.onState(st); UI.toast('A síntese de voz não está disponível (' + err + '). Instale uma voz portuguesa nas definições do telemóvel.'); }
      });
    };
    return {
      flat, st,
      play() { if (st.playing) return; if (st.i >= flat.length) st.i = 0; st.playing = true; hooks.onState(st); speakCur(); },
      pause() { st.playing = false; st.token++; Platform.stopSpeaking(); hooks.onState(st); },
      seek(i) { const was = st.playing; st.token++; Platform.stopSpeaking(); st.i = Math.max(0, Math.min(flat.length - 1, i)); hooks.onLine(flat[st.i], st.i, flat.length); if (was) { st.playing = true; speakCur(); } },
      chapter(d) { const cur = flat[st.i] ? flat[st.i].ci : 0; const t = Math.max(0, Math.min(script.chapters.length - 1, cur + d)); this.seek(flat.findIndex(x => x.ci === t)); },
      setRate(r) { st.rate = r; if (st.playing) this.seek(st.i); },
      stop() { st.playing = false; st.token++; Platform.stopSpeaking(); }
    };
  }

  // ================= AULA ÁUDIO =================
  M.audio = function (v, l, args) {
    const mode = args[0] === 'deep' ? 'deep' : 'short';
    const script = Analyse.buildScript(l, mode);
    const terms = l.analysis.keywords.map(k => k.term);
    v.innerHTML = '<div class="screen" style="padding-top:0">' + M.head(l, 'Aula áudio', script.chapters.length + ' capítulos · cerca de ' + Math.max(1, Math.round(script.estMinutes)) + ' min') +
      '<div class="seg"><button data-m="short" class="' + (mode === 'short' ? 'on' : '') + '">Aula curta</button><button data-m="deep" class="' + (mode === 'deep' ? 'on' : '') + '">Aula aprofundada</button></div>' +
      (Platform.ttsAvailable() ? '' : '<div class="warn mt small">A síntese de voz não está disponível neste dispositivo.</div>') +
      '<div class="card mt"><div class="center"><div class="lvl" id="auCh">Capítulo 1</div><h3 id="auChT" style="margin-top:4px">' + esc(script.chapters[0].title) + '</h3></div>' +
      '<div class="bar mt"><i id="auBar" style="width:0%"></i></div><div class="row tiny muted" style="margin-top:4px"><span class="grow" id="auPos">1 / ' + script.chapters.reduce((a, c) => a + c.lines.length, 0) + '</span><span>Velocidade</span><select id="auRate" class="input" style="width:auto;min-height:32px;padding:4px 8px">' + [0.75, 0.9, 1, 1.15, 1.3, 1.5].map(r => '<option value="' + r + '" ' + (r === (App.profile.prefs.rate || 1) ? 'selected' : '') + '>' + r + '×</option>').join('') + '</select></div>' +
      '<div class="player"><button class="iconbtn" id="auPrevC" aria-label="Capítulo anterior">' + icon('prev') + '</button><button class="iconbtn" id="auBack" aria-label="Recuar">' + icon('back') + '</button><button class="play" id="auPlay" aria-label="Reproduzir">' + icon('play') + '</button><button class="iconbtn" id="auFwd" aria-label="Avançar">' + icon('chev') + '</button><button class="iconbtn" id="auNextC" aria-label="Capítulo seguinte">' + icon('next') + '</button></div></div>' +
      '<div class="sec"><h3>Guião da aula</h3><button class="link" id="auSave">' + (Platform.isAndroid() ? 'Guardar em ficheiro' : 'Disponível offline') + '</button></div><div class="card lines prose small" id="auLines">' +
      script.chapters.map((c, ci) => '<h3 data-ch="' + ci + '" style="cursor:pointer">' + (ci + 1) + '. ' + esc(c.title) + (c.ref ? ' ' + UI.refs(c.ref) : '') + '</h3>' + c.lines.map((t, li) => '<div class="ln" data-ln="' + ci + '-' + li + '">' + UI.highlight(t, terms) + '</div>').join('')).join('') + '</div>' +
      '<p class="note mt">A aula é narrada pelo motor de voz do telemóvel e funciona sem Internet. A narração inclui explicações, definições, exemplos, perguntas de reflexão e recapitulação, todos retirados do documento.</p></div>';
    M.bind(v);
    $$('[data-m]', v).forEach(b => b.onclick = () => App.go('#/aula/' + l.id + '/audio/' + b.dataset.m));
    const nar = Narrator(script, {
      onLine(x, i, n) {
        $('#auBar').style.width = (i / n * 100) + '%'; $('#auPos').textContent = (i + 1) + ' / ' + n;
        $('#auCh').textContent = 'Capítulo ' + (x.ci + 1) + ' de ' + script.chapters.length; $('#auChT').textContent = script.chapters[x.ci].title;
        $$('.ln.cur', v).forEach(e => e.classList.remove('cur'));
        const e = $('[data-ln="' + x.ci + '-' + x.li + '"]', v); if (e) { e.classList.add('cur'); e.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
      },
      onState(s) { $('#auPlay').innerHTML = icon(s.playing ? 'pause' : 'play'); },
      onEnd() { App.evidence(l.id, l.analysis.keywords.slice(0, 10).map(k => k.key), 'study'); UI.toast('Aula áudio concluída.'); }
    });
    cleanups.push(() => nar.stop());
    $('#auPlay').onclick = () => nar.st.playing ? nar.pause() : nar.play();
    $('#auPrevC').onclick = () => nar.chapter(-1); $('#auNextC').onclick = () => nar.chapter(1);
    $('#auBack').onclick = () => nar.seek(nar.st.i - 1); $('#auFwd').onclick = () => nar.seek(nar.st.i + 1);
    $('#auRate').onchange = e => nar.setRate(+e.target.value);
    $$('[data-ln]', v).forEach(e => e.onclick = () => { const [ci, li] = e.dataset.ln.split('-').map(Number); nar.seek(nar.flat.findIndex(x => x.ci === ci && x.li === li)); });
    $$('[data-ch]', v).forEach(e => e.onclick = () => nar.seek(nar.flat.findIndex(x => x.ci === +e.dataset.ch)));
    $('#auSave').onclick = () => {
      if (!Platform.isAndroid()) return UI.toast('Esta aula fica guardada na app e pode ser ouvida sem Internet.');
      UI.sheet('<h3>Guardar áudio</h3><p class="small muted">Cada capítulo é gravado num ficheiro WAV em Transferências › MENTOR IA, para ouvir em qualquer leitor, sem Internet.</p><div class="list mt">' +
        script.chapters.map((c, i) => '<button class="li" data-c="' + i + '">' + icon('download') + '<span class="grow small">' + (i + 1) + '. ' + esc(c.title) + '</span></button>').join('') + '</div>', (el) => {
        $$('[data-c]', el).forEach(b => b.onclick = () => {
          const c = script.chapters[+b.dataset.c];
          const name = (l.title + ' - ' + (+b.dataset.c + 1) + ' ' + c.title).replace(/[^\p{L}\p{N} -]+/gu, '').slice(0, 80) + '.wav';
          Platform.saveSpeech(c.lines.join(' ').slice(0, 3900), nar.st.rate || App.profile.prefs.rate || 1, name, App.profile.prefs.voice);
          b.disabled = true; UI.toast('A gravar «' + c.title + '»…');
        });
      });
    };
  };

  // ================= VIDEOAULA =================
  function miniMap(l, ci, chapter) {
    // pequeno mapa conceptual do capítulo (palavras-chave à volta do título)
    const kws = (chapter.keywords || []).slice(0, 5);
    if (!kws.length) return '';
    const cx = 200, cy = 95, R = 72;
    let s = '<svg viewBox="0 0 400 190" style="width:100%;max-height:52%">';
    kws.forEach((k, i) => { const a = -Math.PI / 2 + i * 2 * Math.PI / kws.length; const x = cx + Math.cos(a) * R * 2, y = cy + Math.sin(a) * R; s += '<line x1="' + cx + '" y1="' + cy + '" x2="' + x + '" y2="' + y + '" stroke="#4FD6C4" stroke-width="2" opacity=".6"/>'; });
    s += '<rect x="' + (cx - 80) + '" y="' + (cy - 18) + '" width="160" height="36" rx="12" fill="#6556D9"/><text x="' + cx + '" y="' + (cy + 5) + '" fill="#fff" font-size="13" font-weight="700" text-anchor="middle" font-family="Inter,Arial">' + esc(Analyse.shortLabel(chapter.title, 24)) + '</text>';
    kws.forEach((k, i) => { const a = -Math.PI / 2 + i * 2 * Math.PI / kws.length; const x = cx + Math.cos(a) * R * 2, y = cy + Math.sin(a) * R; s += '<rect x="' + (x - 62) + '" y="' + (y - 14) + '" width="124" height="28" rx="10" fill="#123B45" stroke="#20B8A5"/><text x="' + x + '" y="' + (y + 4) + '" fill="#CFF7F1" font-size="11" text-anchor="middle" font-family="Inter,Arial">' + esc(Analyse.shortLabel(k, 20)) + '</text>'; });
    void l; void ci;
    return s + '</svg>';
  }
  M.video = function (v, l, args) {
    const mode = args[0] === 'deep' ? 'deep' : 'short';
    const script = Analyse.buildScript(l, mode);
    const est = script.estMinutes;
    const target = mode === 'deep' ? [10, 20] : [3, 5];
    // diapositivos: cada capítulo tem um diapositivo de título+tópicos, e um de definições/mapa se existir
    const slides = [];
    script.chapters.forEach((c, ci) => {
      const lines = c.lines.map((t, li) => ({ ci, li, t }));
      const defsAt = lines.findIndex(x => /^Atenção a esta definição/.test(x.t));
      const split = defsAt > 0 ? defsAt : lines.length;
      slides.push({ ci, kind: ci === 0 ? 'intro' : ci === script.chapters.length - 1 ? 'recap' : 'main', from: 0, to: split - 1, c });
      if (split < lines.length) slides.push({ ci, kind: 'defs', from: split, to: lines.length - 1, c });
    });
    const slideFor = (ci, li) => slides.findIndex(s => s.ci === ci && li >= s.from && li <= s.to);
    const renderSlide = (s, si) => {
      const c = s.c;
      let body = '';
      if (s.kind === 'intro') body = '<div class="tiny" style="letter-spacing:.12em;opacity:.7;margin-bottom:2%">MENTOR IA · VIDEOAULA</div><h2>' + esc(l.title) + '</h2><ul>' + c.bullets.map(b => '<li>' + esc(b) + '</li>').join('') + '</ul>';
      else if (s.kind === 'defs') body = '<h2>' + esc(c.title) + '</h2>' + (c.defs || []).map(d => '<div class="dfn"><b>' + esc(d.term) + '</b><br>' + esc(Analyse.shortLabel(d.def, 220)) + '</div>').join('') + miniMap(l, s.ci, c);
      else if (s.kind === 'recap') body = '<h2>Recapitulação</h2><div class="kwc">' + c.bullets.map(b => '<span>' + esc(b) + '</span>').join('') + '</div><ul style="margin-top:4%"><li>Explica a matéria no Modo Mestre</li><li>Testa-te na Avaliação</li></ul>';
      else body = '<h2>' + esc(c.title) + '</h2><ul>' + c.bullets.map(b => '<li>' + esc(b) + '</li>').join('') + '</ul>' + (c.keywords.length ? '<div class="kwc">' + c.keywords.map(k => '<span>' + esc(k) + '</span>').join('') + '</div>' : '');
      return '<div class="slide" data-si="' + si + '">' + body + '</div>';
    };
    const tooShort = est < target[0];
    v.innerHTML = '<div class="screen" style="padding-top:0">' + M.head(l, 'Videoaula', (mode === 'deep' ? 'Aula aprofundada' : 'Vídeo curto') + ' · ' + slides.length + ' diapositivos') +
      '<div class="seg"><button data-m="short" class="' + (mode === 'short' ? 'on' : '') + '">Curta (3–5 min)</button><button data-m="deep" class="' + (mode === 'deep' ? 'on' : '') + '">Aprofundada (10–20 min)</button></div>' +
      '<div class="stage mt" id="stage">' + slides.map(renderSlide).join('') + '<div class="chapter-tag" id="vTag"></div><div class="caption" id="vCap">Toque em reproduzir para começar a aula.</div>' +
      '<button class="iconbtn exitfs" id="vExit" aria-label="Sair de ecrã inteiro" style="background:rgba(0,0,0,.4);color:#fff;border:0">' + icon('close') + '</button></div>' +
      '<div class="bar mt"><i id="vBar" style="width:0%"></i></div>' +
      '<div class="player"><button class="iconbtn" id="vPrev" aria-label="Capítulo anterior">' + icon('prev') + '</button><button class="play" id="vPlay" aria-label="Reproduzir">' + icon('play') + '</button><button class="iconbtn" id="vNext" aria-label="Capítulo seguinte">' + icon('next') + '</button><button class="iconbtn" id="vFull" aria-label="Ecrã inteiro">' + icon('expand') + '</button><label class="iconbtn" style="width:auto;padding:0 10px;gap:6px;display:flex" title="Legendas"><input type="checkbox" id="vSub" checked style="accent-color:var(--violet)"><span class="tiny">Legendas</span></label></div>' +
      '<div class="sec"><h3>Capítulos</h3><span class="tiny muted">duração estimada ' + Math.max(1, Math.round(est)) + ' min</span></div><div class="list">' +
      script.chapters.map((c, i) => '<button class="li" data-c="' + i + '"><span class="chip v">' + (i + 1) + '</span><span class="grow small">' + esc(c.title) + '</span>' + icon('play', 'chev') + '</button>').join('') + '</div>' +
      (tooShort ? '<div class="warn mt small">O documento não tem conteúdo suficiente para uma aula de ' + target[0] + ' a ' + target[1] + ' minutos; a duração estimada é de ' + Math.max(1, Math.round(est)) + ' min. Não foi acrescentado conteúdo inventado.</div>' : '') +
      '<p class="note mt">Videoaula gerada no telemóvel com guião pedagógico, narração, diapositivos animados, definições, mapas de conceitos, legendas e capítulos. Fica disponível sem Internet. A exportação para ficheiro de vídeo (MP4) e a geração audiovisual avançada ficam a cargo do servidor quando configurado.</p></div>';
    M.bind(v);
    $$('[data-m]', v).forEach(b => b.onclick = () => App.go('#/aula/' + l.id + '/video/' + b.dataset.m));
    let curSlide = -1;
    const show = si => {
      if (si === curSlide) return;
      curSlide = si;
      $$('.slide', v).forEach(e => e.classList.toggle('on', +e.dataset.si === si));
    };
    show(0);
    const nar = Narrator(script, {
      onLine(x, i, n) {
        const si = slideFor(x.ci, x.li); show(si);
        const s = slides[si];
        const el = $('.slide[data-si="' + si + '"]', v);
        const lis = $$('li', el);
        const span = s.to - s.from + 1;
        const k = Math.ceil((x.li - s.from + 1) / span * lis.length);
        lis.forEach((e, j) => e.classList.toggle('in', j < Math.max(1, k)));
        $('#vCap').textContent = x.t; $('#vCap').style.display = $('#vSub').checked ? '' : 'none';
        $('#vTag').textContent = 'Capítulo ' + (x.ci + 1) + ' · ' + script.chapters[x.ci].title;
        $('#vBar').style.width = (i / n * 100) + '%';
      },
      onState(s) { $('#vPlay').innerHTML = icon(s.playing ? 'pause' : 'play'); },
      onEnd() { App.evidence(l.id, l.analysis.keywords.slice(0, 10).map(k => k.key), 'study'); $('#vCap').textContent = 'Fim da videoaula.'; }
    });
    cleanups.push(() => nar.stop());
    $$('.slide li', v).forEach(e => e.classList.add('in'));
    $('#vPlay').onclick = () => nar.st.playing ? nar.pause() : nar.play();
    $('#vPrev').onclick = () => nar.chapter(-1); $('#vNext').onclick = () => nar.chapter(1);
    $('#vFull').onclick = () => $('#stage').classList.add('full');
    $('#vExit').onclick = () => $('#stage').classList.remove('full');
    $('#vSub').onchange = e => { $('#vCap').style.display = e.target.checked ? '' : 'none'; };
    $$('[data-c]', v).forEach(b => b.onclick = () => { nar.seek(nar.flat.findIndex(x => x.ci === +b.dataset.c)); if (!nar.st.playing) nar.play(); });
  };

  // ================= AVALIAÇÃO =================
  M.quiz = function (v, l) {
    const cfg = { count: 10, levels: [0, 1, 2, 3] };
    v.innerHTML = '<div class="screen" style="padding-top:0">' + M.head(l, 'Avaliação inteligente') +
      '<div class="card"><h3>Configurar avaliação</h3><label class="f">Número de perguntas</label><div class="seg" id="qN">' + [5, 10, 15, 20].map(n => '<button data-n="' + n + '" class="' + (n === 10 ? 'on' : '') + '">' + n + '</button>').join('') + '</div>' +
      '<label class="f">Níveis</label><div class="chips" id="qL">' + Assess.LEVELS.map((x, i) => '<button class="chip ' + (cfg.levels.includes(i) ? 'v' : '') + '" data-l="' + i + '">' + (i + 1) + '. ' + x + '</button>').join('') + '</div>' +
      '<p class="tiny muted">Tipos: escolha múltipla, verdadeiro/falso, correspondência, preenchimento de espaços, perguntas abertas e de análise — todos baseados no documento.</p>' +
      '<button class="btn block mt" id="qGo">Começar avaliação</button></div>' +
      '<div class="card mt"><h3>Exercícios práticos e estudos de caso</h3><p class="small muted">Gerados pelo Professor IA a partir da matéria, adaptados ao nível ' + esc(l.level || '') + '.</p><button class="btn soft block" id="qAi">' + icon('spark') + 'Gerar com IA</button><p class="tiny muted" id="qAiSt">' + (AI.status().ok ? '' : esc(AI.status().why)) + '</p></div>' +
      '<div id="qHist"></div></div>';
    M.bind(v);
    $$('#qN button').forEach(b => b.onclick = () => { cfg.count = +b.dataset.n; $$('#qN button').forEach(x => x.classList.toggle('on', x === b)); });
    $$('#qL [data-l]').forEach(b => b.onclick = () => { const i = +b.dataset.l; cfg.levels = cfg.levels.includes(i) ? cfg.levels.filter(x => x !== i) : cfg.levels.concat(i); b.classList.toggle('v'); });
    $('#qGo').onclick = () => {
      if (!cfg.levels.length) return UI.toast('Escolhe pelo menos um nível.');
      const qs = Assess.generate(l, cfg);
      if (!qs.length) return UI.toast('A matéria não tem definições ou conceitos suficientes para gerar perguntas destes níveis.');
      runQuiz(v, l, qs, 'local');
    };
    $('#qAi').onclick = async () => {
      const b = $('#qAi'); b.disabled = true; b.textContent = 'A gerar…';
      try {
        const r = await AI.call('/assessments', { title: l.title, text: M.lessonText(l, 20000), count: 6, types: ['practical', 'case_study', 'open', 'critical'], levels: [2, 3, 4], education_level: l.level });
        const qs = (r.questions || []).map((q, i) => ({ id: 'ai' + i, type: q.options && q.options.length ? 'mcq' : 'open', level: q.level || 2, prompt: q.prompt, stem: q.stem || '', options: q.options, answer: q.answer, model: q.model_answer || '', explain: q.explanation, ref: q.ref || null, expected: q.expected_keywords || [], ai: true, kind: q.type }));
        if (!qs.length) throw new Error('O servidor não devolveu perguntas.');
        runQuiz(v, l, qs, 'ia');
      } catch (e) { $('#qAiSt').textContent = e.message; b.disabled = false; b.innerHTML = icon('spark') + 'Gerar com IA'; }
    };
    Store.pget('results', []).then(rs => {
      const h = rs.filter(r => r.lessonId === l.id && r.type === 'avaliacao').slice(-5).reverse();
      if (h.length) $('#qHist').innerHTML = '<div class="sec"><h3>Resultados anteriores</h3></div><div class="list">' + h.map(r => '<div class="li" style="cursor:default"><span class="grow small">' + UI.fmtDate(r.at) + '</span><b>' + r.correct + '/' + r.total + '</b></div>').join('') + '</div>';
    });
  };
  function runQuiz(v, l, qs, origin) {
    let i = 0; const answers = [];
    const byLevel = Assess.LEVELS.map(() => ({ ok: 0, n: 0 }));
    const draw = () => {
      if (i >= qs.length) return finish();
      const q = qs[i];
      let sel = null;
      let html = '<div class="screen" style="padding-top:0">' + M.head(l, 'Pergunta ' + (i + 1) + ' de ' + qs.length) + '<div class="bar"><i style="width:' + (i / qs.length * 100) + '%"></i></div><div class="card mt">' +
        '<div class="lvl">' + Assess.LEVELS[q.level] + (q.ai ? ' · IA' : '') + '</div><h3 style="margin-top:6px">' + esc(q.prompt) + '</h3>' + (q.stem ? '<div class="stem">' + esc(q.stem) + '</div>' : '');
      if (q.type === 'mcq' || q.type === 'tf') html += q.options.map((o, k) => '<button class="opt" data-o="' + k + '">' + esc(o) + '</button>').join('');
      else if (q.type === 'cloze') html += '<input class="input" id="qA" placeholder="Escreve a palavra em falta" autocomplete="off"><button class="chip mt" id="qHint">Pista</button><p class="small muted" id="qHintT"></p>';
      else if (q.type === 'match') { const defs = Assess.shuffle(q.pairs.map(p => p.def)); html += q.pairs.map((p, k) => '<label class="f">' + esc(p.term) + '</label><select class="input" data-m="' + k + '"><option value="">— escolhe —</option>' + defs.map(d => '<option>' + esc(d) + '</option>').join('') + '</select>').join(''); }
      else html += '<textarea class="input" id="qA" placeholder="Escreve a tua resposta…"></textarea>' + (Platform.canListen() ? '<button class="chip mt" id="qMic">' + icon('mic') + ' Ditar</button>' : '');
      html += '<button class="btn block mt2" id="qOk">Responder</button></div><div id="qFb"></div></div>';
      v.innerHTML = html;
      M.bind(v);
      $$('[data-o]', v).forEach(b => b.onclick = () => { sel = q.options[+b.dataset.o]; $$('[data-o]', v).forEach(x => x.classList.toggle('sel', x === b)); });
      if ($('#qHint')) $('#qHint').onclick = () => { $('#qHintT').textContent = q.hint; };
      if ($('#qMic')) $('#qMic').onclick = async () => { try { $('#qA').value = (($('#qA').value || '') + ' ' + await Platform.listen()).trim(); } catch (e) { UI.toast(e.message); } };
      $('#qOk').onclick = async () => {
        let ans;
        if (q.type === 'mcq' || q.type === 'tf') { if (sel == null) return UI.toast('Escolhe uma opção.'); ans = sel; }
        else if (q.type === 'match') { ans = {}; $$('[data-m]', v).forEach(s => { ans[q.pairs[+s.dataset.m].term] = s.value; }); }
        else { ans = $('#qA').value.trim(); if (!ans) return UI.toast('Escreve a tua resposta.'); }
        $('#qOk').disabled = true;
        let fb = q.ai && q.type === 'open' ? null : Assess.check(q, ans);
        if (q.type === 'open' && AI.status().ok) {
          $('#qFb').innerHTML = '<div class="card mt center"><div class="spinner"></div><p class="small">O Professor IA está a corrigir…</p></div>';
          try {
            const r = await AI.call('/mastery/evaluate', { concept: q.prompt, explanation: ans, reference_text: (q.model || '') + ' ' + (q.stem || ''), expected_keywords: q.expected || [], education_level: l.level });
            fb = { ok: r.score >= 0.6, partial: r.score >= 0.35, score: r.score, result: r.verdict, correct: q.model || null, explain: (r.correct || []).join(' '), error: (r.misconceptions || []).concat(r.incomplete || []).join(' ') || null, advice: (r.to_review || []).join(' ') || null };
          } catch (e) { if (!fb) fb = Assess.check(q, ans); fb.explain = (fb.explain || '') + ' (IA indisponível: ' + e.message + ')'; }
        }
        if (!fb) fb = Assess.check(q, ans);
        answers.push({ q, ans, fb });
        byLevel[q.level].n++; if (fb.ok) byLevel[q.level].ok++;
        if (q.type === 'mcq' || q.type === 'tf') $$('[data-o]', v).forEach(b => { const o = q.options[+b.dataset.o]; if (o === q.answer) b.classList.add('right'); else if (o === ans) b.classList.add('wrong'); });
        $('#qFb').innerHTML = '<div class="' + (fb.ok ? 'ok' : fb.partial ? 'warn' : 'bad') + ' mt"><b>' + esc(fb.result) + '</b>' +
          (fb.correct && !fb.ok ? '<p class="small"><b>Resposta correcta:</b> ' + esc(fb.correct).replace(/\n/g, '<br>') + '</p>' : '') +
          (fb.explain ? '<p class="small"><b>Explicação:</b> ' + esc(fb.explain) + (fb.ref || q.ref ? UI.refs(fb.ref || q.ref) : '') + '</p>' : '') +
          (fb.error ? '<p class="small"><b>Onde está o erro:</b> ' + esc(fb.error) + '</p>' : '') +
          (fb.advice ? '<p class="small"><b>Recomendação:</b> ' + esc(fb.advice) + '</p>' : '') +
          (fb.local && !AI.status().ok ? '<p class="tiny muted">Correcção local por palavras-chave. Com o Professor IA ligado, a correcção avalia também a exactidão científica.</p>' : '') +
          '</div><button class="btn block mt" id="qNext">' + (i + 1 < qs.length ? 'Pergunta seguinte' : 'Ver resultado') + '</button>';
        $('#qNext').onclick = () => { i++; draw(); };
        $('#qNext').scrollIntoView({ behavior: 'smooth', block: 'center' });
        // evidências e revisão espaçada
        const keys = [].concat(q.concept || []).filter(Boolean);
        if (keys.length) {
          await App.evidence(l.id, keys, q.level >= 1 && q.type !== 'tf' ? 'apply' : 'quiz', !!fb.ok);
          const srs = await Store.pget('srs', {});
          keys.forEach(k => { srs[l.id + '|' + k] = Assess.srsReview(srs[l.id + '|' + k], fb.ok ? 4 : 1); });
          await Store.pset('srs', srs);
        }
      };
    };
    const finish = async () => {
      const correct = answers.filter(a => a.fb.ok).length;
      await App.addResult({ lessonId: l.id, type: 'avaliacao', origin, correct, total: answers.length, byLevel: byLevel.map(x => [x.ok, x.n]) });
      const wrongs = answers.filter(a => !a.fb.ok);
      v.innerHTML = '<div class="screen" style="padding-top:0">' + M.head(l, 'Resultado da avaliação') +
        '<div class="card hero center"><div class="sub small">Respostas correctas</div><div style="font-family:Manrope;font-size:2.6rem;font-weight:800">' + correct + ' / ' + answers.length + '</div></div>' +
        '<div class="sec"><h3>Por nível</h3></div><div class="card">' + byLevel.map((x, k) => x.n ? '<div class="row small" style="margin:8px 0"><span class="grow">' + (k + 1) + '. ' + Assess.LEVELS[k] + '</span><b>' + x.ok + '/' + x.n + '</b><div class="bar" style="width:35%"><i style="width:' + (x.ok / x.n * 100) + '%"></i></div></div>' : '').join('') + '</div>' +
        (wrongs.length ? '<div class="sec"><h3>A rever</h3></div><div class="list">' + wrongs.map(a => '<div class="li" style="cursor:default;flex-direction:column;align-items:flex-start"><b class="small">' + esc(a.q.prompt) + '</b>' + (a.q.stem ? '<span class="tiny muted">' + esc(Analyse.shortLabel(a.q.stem, 140)) + '</span>' : '') + (a.fb.advice ? '<span class="tiny">→ ' + esc(a.fb.advice) + '</span>' : '') + '</div>').join('') + '</div>' : '<div class="ok mt">Excelente! Acertaste em todas as perguntas.</div>') +
        '<div class="btnrow mt2"><button class="btn" data-go="#/aula/' + l.id + '/avaliacao">Nova avaliação</button><button class="btn ghost" data-go="#/aula/' + l.id + '/mestre">Modo Mestre</button></div>' +
        (Platform.online() ? '' : '<p class="tiny muted center mt">Resultado guardado. Será sincronizado quando a Internet regressar (se o servidor estiver configurado).</p>') + '</div>';
      M.bind(v);
    };
    draw();
  }

  // ================= ESTATÍSTICAS, PROGRESSO, REVISÃO =================
  M.globalStats = async function (pid) {
    const index = pid ? await Store.pget('lessons', [], pid) : App.index;
    const mastery = await Store.pget('mastery', {}, pid);
    const srs = await Store.pget('srs', {}, pid);
    const sessions = await Store.pget('sessions', [], pid);
    const results = await Store.pget('results', [], pid);
    const counts = [0, 0, 0, 0, 0];
    const perLesson = {};
    for (const meta of index.filter(x => !x.archived)) {
      const l = pid ? await Store.pget('lesson:' + meta.id, null, pid) : await App.getLesson(meta.id);
      if (!l) continue;
      const c = [0, 0, 0, 0, 0];
      l.analysis.keywords.forEach(k => { const s = Assess.masteryState((mastery[l.id] || {})[k.key]); c[s]++; counts[s]++; });
      perLesson[l.id] = { meta, counts: c };
    }
    const now = Date.now();
    const endToday = Assess.startOfDay(now) + Assess.DAY;
    const due = Object.entries(srs).filter(([k, c]) => c.due < endToday && index.some(m => !m.archived && k.startsWith(m.id + '|'))).length;
    const forgetting = Object.entries(srs).filter(([k, c]) => Assess.isForgetting(c)).map(([k]) => k);
    const today = Assess.startOfDay(now);
    const minutesToday = sessions.filter(s => s.start >= today).reduce((a, s) => a + s.minutes, 0);
    const weekStart = today - 6 * Assess.DAY;
    const minutesWeek = sessions.filter(s => s.start >= weekStart).reduce((a, s) => a + s.minutes, 0);
    return { lessons: index.filter(x => !x.archived).length, counts, due, forgetting, minutesToday, minutesWeek, sessions, results, perLesson, srs, index };
  };
  M.recommendations = async function (S) {
    const recs = [];
    if (S.due) recs.push({ icon: 'review', c: 'v', title: 'Revisão espaçada', text: S.due + ' conceito' + (S.due > 1 ? 's' : '') + ' para rever hoje', go: '#/revisao' });
    if (S.forgetting.length) recs.push({ icon: 'flip', c: 'r', title: 'Conceitos a esquecer', text: S.forgetting.length + ' conceito(s) com revisões em atraso ou erros repetidos', go: '#/revisao' });
    Object.values(S.perLesson).forEach(p => {
      const tot = p.counts.reduce((a, b) => a + b, 0);
      if (!tot) return;
      const done = S.results.some(r => r.lessonId === p.meta.id && r.type === 'avaliacao');
      if (!done) recs.push({ icon: 'quiz', c: 'a', title: 'Testa-te: ' + p.meta.title, text: 'Ainda não fizeste nenhuma avaliação desta matéria', go: '#/aula/' + p.meta.id + '/avaliacao' });
      else if (p.counts[3] > 0 && p.counts[4] < p.counts[3]) recs.push({ icon: 'master', c: 't', title: 'Modo Mestre: ' + p.meta.title, text: p.counts[3] + ' conceito(s) bem compreendidos. Explica-os para demonstrar domínio', go: '#/aula/' + p.meta.id + '/mestre' });
    });
    const goal = App.profile.prefs.dailyMinutes || 30;
    if (S.lessons && S.minutesToday < goal) recs.push({ icon: 'target', c: 'd', title: 'Objectivo diário', text: Math.round(S.minutesToday) + ' de ' + goal + ' minutos de estudo hoje', go: '#/progresso' });
    return recs.slice(0, 5);
  };
  M.progress = async function (v) {
    const S = await M.globalStats();
    const p = App.profile;
    const days = [];
    for (let d = 6; d >= 0; d--) { const t = Assess.startOfDay(Date.now()) - d * Assess.DAY; days.push({ t, m: S.sessions.filter(s => s.start >= t && s.start < t + Assess.DAY).reduce((a, s) => a + s.minutes, 0) }); }
    const maxM = Math.max(10, ...days.map(d => d.m));
    const evals = S.results.filter(r => r.type === 'avaliacao');
    const last30 = evals.filter(r => r.at > Date.now() - 30 * Assess.DAY);
    const acc = last30.length ? last30.reduce((a, r) => a + r.correct, 0) + ' / ' + last30.reduce((a, r) => a + r.total, 0) : '—';
    const studied = new Set(S.sessions.map(s => s.lessonId)).size;
    const bySubj = {};
    Object.values(S.perLesson).forEach(x => { const k = x.meta.subject || 'Sem disciplina'; bySubj[k] = bySubj[k] || { lessons: [], counts: [0, 0, 0, 0, 0] }; bySubj[k].lessons.push(x); x.counts.forEach((c, i) => bySubj[k].counts[i] += c); });
    const goals = await Store.pget('goals', []);
    const hist = S.results.slice(-12).reverse();
    v.innerHTML = '<div class="screen">' + App.top('Progresso', p.name).replace('class="topbar"', 'class="topbar" style="padding:0 0 6px;position:static"') +
      '<div class="grid2 mt"><div class="card stat"><b>' + studied + '</b><small>matérias estudadas</small></div><div class="card stat" style="margin-top:0"><b>' + UI.fmtMin(S.minutesWeek) + '</b><small>tempo de estudo (7 dias)</small></div>' +
      '<div class="card stat" style="margin-top:0"><b>' + acc + '</b><small>respostas certas (30 dias)</small></div><div class="card stat" style="margin-top:0"><b>' + S.due + '</b><small>revisões pendentes</small></div></div>' +
      '<div class="sec"><h3>Estado dos conceitos</h3></div>' + M.stateCard(S) +
      '<div class="sec"><h3>Evolução semanal</h3><span class="tiny muted">minutos por dia</span></div><div class="card"><div class="bars">' + days.map(d => '<div class="b"><em>' + (d.m ? Math.round(d.m) : '') + '</em><i style="height:' + (d.m / maxM * 100) + '%"></i><small>' + new Date(d.t).toLocaleDateString('pt-PT', { weekday: 'short' }).replace('.', '') + '</small></div>').join('') + '</div>' +
      '<p class="tiny muted" style="margin-bottom:0">Conta apenas o tempo com uma aula aberta. O tempo não altera o índice de domínio.</p></div>' +
      '<div class="sec"><h3>Objectivos pessoais</h3><button class="link" id="gAdd">+ Adicionar</button></div><div class="card"><div class="row small"><span class="grow">Estudo hoje: <b>' + Math.round(S.minutesToday) + '</b> de ' + (p.prefs.dailyMinutes || 30) + ' min</span></div><div class="bar mt"><i style="width:' + Math.min(100, S.minutesToday / (p.prefs.dailyMinutes || 30) * 100) + '%"></i></div>' +
      goals.map((g, i) => '<label class="check"><input type="checkbox" data-g="' + i + '" ' + (g.done ? 'checked' : '') + '><span class="grow" style="' + (g.done ? 'text-decoration:line-through;opacity:.6' : '') + '">' + esc(g.text) + (g.date ? ' <span class="tiny muted">até ' + UI.fmtDate(g.date) + '</span>' : '') + '</span><button class="chip" data-gd="' + i + '">✕</button></label>').join('') + '</div>' +
      '<div class="sec"><h3>Por disciplina e matéria</h3></div>' + (Object.keys(bySubj).length ? Object.entries(bySubj).map(([k, x]) => '<div class="card"><h4>' + esc(k) + '</h4>' + M.stateBar(x.counts) + '<div class="list mt" style="box-shadow:none">' + x.lessons.map(y => '<button class="li" data-go="#/aula/' + y.meta.id + '"><span class="grow small">' + esc(y.meta.title) + '</span><span class="tiny muted">' + y.counts[4] + '/' + y.counts.reduce((a, b) => a + b, 0) + ' dominados</span>' + icon('chev', 'chev') + '</button>').join('') + '</div></div>').join('') : '<div class="card flat small muted">Ainda não há matérias.</div>') +
      '<div class="sec"><h3>Histórico</h3><button class="link" data-go="#/revisao">Calendário de revisão</button></div>' + (hist.length ? '<div class="list">' + hist.map(r => { const m = S.index.find(x => x.id === r.lessonId); return '<div class="li" style="cursor:default"><span class="ic ' + (r.type === 'mestre' ? 't' : 'a') + '" style="width:34px;height:34px;border-radius:10px;display:grid;place-items:center;flex:none">' + icon(r.type === 'mestre' ? 'master' : 'quiz') + '</span><span class="grow small"><b>' + (r.type === 'mestre' ? 'Modo Mestre: ' + esc(r.target) : 'Avaliação') + '</b><br><span class="tiny muted">' + esc(m ? m.title : 'Aula eliminada') + ' · ' + UI.fmtDate(r.at) + '</span></span><b class="small">' + (r.type === 'mestre' ? (r.ok ? '✓' : '…') : r.correct + '/' + r.total) + '</b></div>'; }).join('') + '</div>' : '<div class="card flat small muted">Sem actividades registadas.</div>') + '</div>';
    M.bind(v);
    $('#gAdd').onclick = async () => { const t = await UI.prompt('Novo objectivo', 'Ex.: Dominar o capítulo 3 de Biologia até sexta', ''); if (!t || !t.trim()) return; goals.push({ text: t.trim(), done: false, created: Date.now() }); await Store.pset('goals', goals); M.progress(v); };
    $$('[data-g]', v).forEach(c => c.onchange = async () => { goals[+c.dataset.g].done = c.checked; await Store.pset('goals', goals); M.progress(v); });
    $$('[data-gd]', v).forEach(c => c.onclick = async e => { e.preventDefault(); goals.splice(+c.dataset.gd, 1); await Store.pset('goals', goals); M.progress(v); });
  };
  M.review = async function (v) {
    const S = await M.globalStats();
    const today = Assess.startOfDay(Date.now());
    const cards = Object.entries(S.srs).filter(([k]) => S.index.some(m => !m.archived && k.startsWith(m.id + '|')));
    const cal = [];
    for (let d = 0; d < 14; d++) { const t = today + d * Assess.DAY; cal.push({ t, n: cards.filter(([, c]) => d === 0 ? c.due < t + Assess.DAY : c.due >= t && c.due < t + Assess.DAY).length }); }
    const due = cards.filter(([, c]) => c.due < today + Assess.DAY);
    const forget = cards.filter(([, c]) => Assess.isForgetting(c));
    const label = async ck => { const [lid, key] = ck.split('|'); const l = await App.getLesson(lid); const k = l && l.analysis.keywords.find(x => x.key === key); return { l, k, key, lid }; };
    const forgetInfo = await Promise.all(forget.slice(0, 12).map(([ck, c]) => label(ck).then(x => Object.assign(x, { c }))));
    v.innerHTML = '<div class="screen" style="padding-top:0">' + App.top('Revisão e memorização', 'Repetição espaçada · recuperação activa', '#/progresso') +
      '<div class="card hero"><h2 style="color:#fff">' + due.length + ' para rever hoje</h2><p class="sub small">O calendário agenda cada conceito no momento certo, antes de o esqueceres.</p>' + (due.length ? '<button class="btn white mt" id="rGo">' + icon('play') + 'Rever agora</button>' : '') + '</div>' +
      '<div class="sec"><h3>Calendário (14 dias)</h3></div><div class="cal">' + cal.map((d, i) => '<div class="' + (d.n ? 'has ' : '') + (i === 0 ? 'today' : '') + '">' + new Date(d.t).toLocaleDateString('pt-PT', { weekday: 'short' }).replace('.', '') + '<b>' + new Date(d.t).getDate() + '</b><i>' + (d.n || '') + '</i></div>').join('') + '</div>' +
      '<div class="sec"><h3>Conceitos que estás a esquecer</h3></div>' + (forgetInfo.filter(x => x.k).length ? '<div class="list">' + forgetInfo.filter(x => x.k).map(x => '<div class="li" style="cursor:default;flex-wrap:wrap"><span class="grow small"><b>' + esc(x.k.term) + '</b><br><span class="tiny muted">' + esc(x.l.title) + ' · ' + (x.c.lapses >= 3 ? x.c.lapses + ' erros' : 'revisão em atraso') + '</span></span><span class="chips"><button class="chip v" data-go="#/aula/' + x.lid + '/flashcards/rever">Flashcards</button><button class="chip t" data-go="#/aula/' + x.lid + '/mestre/' + encodeURIComponent('k:' + x.key) + '">Explicar</button></span></div>').join('') + '</div>' : '<div class="card flat small muted">Nenhum conceito em risco de esquecimento.</div>') +
      '<div class="sec"><h3>Metodologias usadas</h3></div><div class="card small"><p><b>Active Recall / recuperação activa</b> — flashcards e perguntas sem ver a resposta.</p><p><b>Spaced Repetition</b> — algoritmo SM-2 ajusta o intervalo a cada resposta.</p><p><b>Técnica de Feynman</b> — Modo Mestre: explicar por palavras próprias.</p><p><b>Mapas conceptuais</b> — mapa mental de cada aula.</p><p><b>Interrogação elaborativa</b> — perguntas «porquê» e de relação na avaliação.</p><p style="margin-bottom:0"><b>Prática intercalada</b> — a revisão de hoje mistura conceitos de várias matérias.</p></div></div>';
    M.bind(v);
    if ($('#rGo')) $('#rGo').onclick = async () => {
      const items = (await Promise.all(Assess.shuffle(due).slice(0, 30).map(([ck]) => label(ck)))).filter(x => x.k);
      let i = 0, flipped = false;
      const draw = () => {
        if (i >= items.length) { UI.toast('Revisão concluída.'); return M.review(v); }
        const x = items[i];
        const d = x.l.analysis.definitions.find(y => Analyse.norm(y.term) === x.key);
        const ctx = d ? null : Analyse.searchLesson(x.l, x.k.term, 1)[0];
        v.innerHTML = '<div class="screen" style="padding-top:0">' + App.top('Revisão', (i + 1) + ' de ' + items.length + ' · ' + x.l.title, '#/revisao') +
          '<div class="flash' + (flipped ? ' flip' : '') + '" id="rc"><div class="inner"><div class="face front"><span class="tiny" style="opacity:.7">' + esc(x.l.subject || x.l.title) + '</span><b>' + esc(x.k.term) + '</b><span class="tiny" style="opacity:.6;margin-top:14px">Lembra-te da definição e toca para confirmar</span></div><div class="face back"><div>' + (d ? esc(d.def) : ctx ? esc(ctx.text) : '') + '</div></div></div></div>' +
          (flipped ? '<div class="grid2"><button class="btn danger" data-g="1">Não sabia</button><button class="btn ghost" data-g="3">Difícil</button><button class="btn soft" data-g="4">Sabia</button><button class="btn teal" data-g="5">Fácil</button></div>' : '<button class="btn block" id="rf">Mostrar resposta</button>') + '</div>';
        App.bindBack(v);
        $('#rc').onclick = () => { flipped = !flipped; draw(); };
        if ($('#rf')) $('#rf').onclick = () => { flipped = true; draw(); };
        $$('[data-g]', v).forEach(b => b.onclick = async () => {
          const all = await Store.pget('srs', {}); const ck = x.lid + '|' + x.key;
          all[ck] = Assess.srsReview(all[ck], +b.dataset.g); await Store.pset('srs', all);
          await App.evidence(x.lid, x.key, +b.dataset.g >= 3 ? 'quiz' : 'study', +b.dataset.g >= 3);
          i++; flipped = false; draw();
        });
      };
      draw();
    };
  };
  M.parentView = async function (p) {
    const S = await M.globalStats(p.id);
    const evals = S.results.filter(r => r.type === 'avaliacao').slice(-5).reverse();
    UI.sheet('<h3>Progresso de ' + esc(p.name) + '</h3><p class="small muted">' + esc(p.level) + '</p>' + M.stateCard(S) +
      '<div class="grid2 mt"><div class="card stat"><b>' + UI.fmtMin(S.minutesWeek) + '</b><small>estudo (7 dias)</small></div><div class="card stat" style="margin-top:0"><b>' + S.due + '</b><small>revisões pendentes</small></div></div>' +
      '<div class="sec"><h3>Matérias</h3></div><div class="list">' + (Object.values(S.perLesson).map(x => '<div class="li" style="cursor:default"><span class="grow small">' + esc(x.meta.title) + '</span><span class="tiny muted">' + x.counts[4] + ' dominados · ' + x.counts[3] + ' compreendidos</span></div>').join('') || '<div class="li small muted">Sem matérias.</div>') + '</div>' +
      '<div class="sec"><h3>Últimas avaliações</h3></div><div class="list">' + (evals.map(r => '<div class="li" style="cursor:default"><span class="grow small">' + UI.fmtDate(r.at) + '</span><b>' + r.correct + '/' + r.total + '</b></div>').join('') || '<div class="li small muted">Sem avaliações.</div>') + '</div>' +
      '<button class="btn block mt2" data-close>Fechar</button>');
  };

  // ================= PESQUISA NA INTERNET =================
  const INTERP = /\b(segundo|de acordo com|para (alguns|muitos|outros)|alguns (autores|historiadores|investigadores)|considera-se|consideram|defende|defendem|argumenta|argumentam|interpreta|interpretam|sugere|sugerem|é possível que|provavelmente|terá sido|acredita-se)\b/i;
  M.wikiArticle = async function (lang, title) {
    const u = 'https://' + lang + '.wikipedia.org/w/api.php?action=query&prop=extracts|info&inprop=url&explaintext=1&redirects=1&format=json&origin=*&titles=' + encodeURIComponent(title);
    const r = await fetch(u); if (!r.ok) throw new Error('Wikipédia indisponível (' + r.status + ').');
    const j = await r.json();
    const pg = Object.values(j.query.pages)[0];
    if (!pg || pg.missing !== undefined || !pg.extract) throw new Error('Artigo não encontrado.');
    const blocks = [];
    let sec = 'Introdução', skip = false;
    pg.extract.split('\n').forEach(line => {
      const m = line.match(/^(=+)\s*(.+?)\s*=+$/);
      if (m) { sec = m[2]; skip = /^(refer[êe]ncias|liga[çc][õo]es externas|ver tamb[ée]m|bibliografia|notas|leitura adicional|fontes)$/i.test(sec); if (!skip) blocks.push({ kind: 'h', level: Math.min(3, m[1].length - 1), text: sec, ref: 'Wikipédia: ' + pg.title }); return; }
      if (!skip && line.trim().length > 30) blocks.push({ kind: 'p', text: line.trim(), ref: 'Wikipédia: ' + pg.title });
    });
    return { type: 'web', blocks, name: 'Wikipédia — ' + pg.title, title: pg.title, url: pg.fullurl };
  };
  M.htmlToSource = function (html, url) {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    $$('script,style,noscript,nav,footer,header,aside,form,iframe,svg,button', doc).forEach(e => e.remove());
    const rootEl = doc.querySelector('article') || doc.querySelector('main') || doc.querySelector('[role=main]') || doc.body;
    const title = (doc.querySelector('meta[property="og:title"]') || {}).content || (doc.querySelector('title') || {}).textContent || url.hostname;
    const blocks = [];
    $$('h1,h2,h3,h4,p,li,blockquote', rootEl).forEach(e => {
      const t = e.textContent.replace(/\s+/g, ' ').trim();
      if (!t) return;
      if (/^H/.test(e.tagName)) { if (t.length < 120) blocks.push({ kind: 'h', level: Math.min(3, +e.tagName[1]), text: t, ref: url.hostname }); }
      else if (t.length > 40 && !e.closest('li li')) blocks.push({ kind: 'p', text: t, ref: url.hostname, bullet: e.tagName === 'LI' });
    });
    return { type: 'link', blocks, name: url.hostname, title: title.trim().slice(0, 120), url: url.href };
  };
  M.research = function (v) {
    const p = App.profile;
    v.innerHTML = '<div class="screen" style="padding-top:0">' + App.top('Pesquisar na Internet', 'Fontes credíveis, com referências', '#/nova') +
      '<div class="card"><label class="f" style="margin-top:0">O que queres aprender?</label><textarea class="input" id="rQ" style="min-height:80px" placeholder="Ex.: Explica as causas da Revolução Industrial."></textarea>' +
      '<button class="btn block mt" id="rGo">' + icon('search') + 'Pesquisar</button></div><div id="rOut"></div></div>';
    App.bindBack(v);
    $('#rGo').onclick = async () => {
      const q = $('#rQ').value.trim();
      if (q.length < 3) return UI.toast('Escreve a pergunta.');
      if (!Platform.online()) return UI.toast('Sem ligação à Internet. A pesquisa exige Internet.');
      if (p.minor && !p.permissions.allowWeb) return UI.toast('A pesquisa na Internet não está autorizada para este perfil.');
      const out = $('#rOut');
      out.innerHTML = '<div class="card mt center"><div class="spinner"></div><p class="small">A pesquisar fontes…</p></div>';
      try {
        if (AI.status().ok) {
          const r = await AI.call('/research', { query: q, education_level: p.level }, 120000);
          out.innerHTML = '<div class="card mt prose"><h3 style="margin-top:0">Explicação</h3>' + (r.sections || []).map(s => '<h4>' + esc(s.title) + '</h4>' + (s.paragraphs || []).map(x => '<p>' + esc(x.text) + (x.kind === 'interpretation' ? ' <span class="chip a">interpretação</span>' : '') + (x.source ? ' <span class="ref">[' + esc(x.source) + ']</span>' : '') + '</p>').join('')).join('') +
            '<h3>Referências</h3><ol>' + (r.sources || []).map(s => '<li><a href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.title) + '</a> <span class="tiny muted">' + esc(s.publisher || '') + '</span></li>').join('') + '</ol></div>' +
            '<button class="btn teal block mt" id="rMake">Criar aula com esta pesquisa</button>';
          $('#rMake').onclick = () => App.finishImport({ type: 'web', name: 'Pesquisa: ' + q, blocks: (r.sections || []).flatMap(s => [{ kind: 'h', level: 1, text: s.title, ref: null }].concat((s.paragraphs || []).map(x => ({ kind: 'p', text: x.text, ref: x.source || null })))) }, q);
          return;
        }
        // sem servidor: Wikipédia em português (API pública)
        const sr = await fetch('https://pt.wikipedia.org/w/api.php?action=query&list=search&srlimit=5&format=json&origin=*&srsearch=' + encodeURIComponent(q.replace(/^(explica|explique|o que (é|são)|quais são|como|porque)\s+/i, '').replace(/[?.!]$/, '')));
        if (!sr.ok) throw new Error('Não foi possível contactar a Wikipédia.');
        const hits = (await sr.json()).query.search || [];
        if (!hits.length) { out.innerHTML = '<div class="warn mt">Não foram encontradas fontes para esta pesquisa. Tenta outras palavras.</div>'; return; }
        const arts = [];
        for (const h of hits.slice(0, 3)) { try { arts.push(await M.wikiArticle('pt', h.title)); } catch (e) { /* ignora */ } }
        const qWords = Analyse.contentWords(q).map(Analyse.stripAccents);
        const relevant = a => {
          const ps = a.blocks.filter(b => b.kind === 'p');
          const scored = ps.map((b, i) => ({ b, i, s: (i < 3 ? 2 : 0) + qWords.filter(w => Analyse.stripAccents(b.text.toLowerCase()).includes(w.slice(0, Math.max(4, w.length - 2)))).length }));
          return scored.sort((x, y) => y.s - x.s).slice(0, 4).sort((x, y) => x.i - y.i).map(x => x.b);
        };
        out.innerHTML = '<div class="card mt prose"><h3 style="margin-top:0">Explicação organizada</h3><p class="tiny muted">Texto retirado das fontes abaixo, sem alterações. As frases que exprimem opiniões ou interpretações estão assinaladas.</p>' +
          arts.map((a, i) => '<h4>' + esc(a.title) + ' <span class="ref">[' + (i + 1) + ']</span></h4>' + relevant(a).map(b => Analyse.splitSentences(b.text).map(s => INTERP.test(s) ? '<span style="background:rgba(232,164,58,.15)">' + esc(s) + '</span> <span class="chip a">interpretação</span>' : esc(s)).join(' ')).map(t => '<p>' + t + '</p>').join('')).join('') +
          '<h3>Referências</h3><ol>' + arts.map(a => '<li>«' + esc(a.title) + '». <i>Wikipédia, a enciclopédia livre</i>. <a href="' + esc(a.url) + '" target="_blank" rel="noopener">' + esc(a.url) + '</a> (consultado em ' + new Date().toLocaleDateString('pt-PT') + ').</li>').join('') + '</ol>' +
          '<p class="note">A Wikipédia é uma enciclopédia colaborativa: útil para uma primeira abordagem, mas confirma a informação em manuais, artigos científicos ou fontes institucionais. Com o servidor configurado, a pesquisa compara várias fontes académicas e institucionais.</p></div>' +
          '<div class="list mt">' + arts.map((a, i) => '<button class="li" data-mk="' + i + '">' + icon('plus') + '<span class="grow small">Criar aula com «' + esc(a.title) + '»</span></button>').join('') + '</div>';
        $$('[data-mk]', out).forEach(b => b.onclick = () => { const a = arts[+b.dataset.mk]; App.finishImport(a, a.title); });
      } catch (e) { out.innerHTML = '<div class="bad mt">' + esc(e.message) + '</div>'; }
    };
  };
})(window);

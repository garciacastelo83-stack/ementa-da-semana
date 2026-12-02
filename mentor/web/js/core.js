/* MENTOR IA — núcleo: armazenamento, plataforma, backend IA, utilidades de interface */
(function (root) {
  'use strict';

  // ================= Armazenamento (IndexedDB, isolado por perfil) =================
  const Store = {
    db: null,
    async open() {
      if (this.db) return this.db;
      this.db = await new Promise((res, rej) => {
        const r = indexedDB.open('mentor-ia', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('kv');
        r.onsuccess = () => res(r.result);
        r.onerror = () => rej(r.error);
      });
      return this.db;
    },
    async get(key, def) {
      const db = await this.open();
      return new Promise((res, rej) => {
        const r = db.transaction('kv').objectStore('kv').get(key);
        r.onsuccess = () => res(r.result === undefined ? def : r.result);
        r.onerror = () => rej(r.error);
      });
    },
    async set(key, val) {
      const db = await this.open();
      return new Promise((res, rej) => {
        const tx = db.transaction('kv', 'readwrite');
        tx.objectStore('kv').put(val, key);
        tx.oncomplete = () => res(val);
        tx.onerror = () => rej(tx.error);
      });
    },
    async del(key) {
      const db = await this.open();
      return new Promise((res, rej) => { const tx = db.transaction('kv', 'readwrite'); tx.objectStore('kv').delete(key); tx.oncomplete = res; tx.onerror = () => rej(tx.error); });
    },
    async keys() {
      const db = await this.open();
      return new Promise((res, rej) => { const r = db.transaction('kv').objectStore('kv').getAllKeys(); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    },
    // chaves do perfil activo
    pkey(k, pid) { return 'p:' + (pid || App.profile.id) + ':' + k; },
    async pget(k, def, pid) { return this.get(this.pkey(k, pid), def); },
    async pset(k, v, pid) { return this.set(this.pkey(k, pid), v); },
    async exportAll() {
      const out = {}; for (const k of await this.keys()) out[k] = await this.get(k);
      return { app: 'MENTOR IA', version: 1, exported: new Date().toISOString(), data: out };
    },
    async importAll(obj) {
      if (!obj || obj.app !== 'MENTOR IA' || !obj.data) throw new Error('Ficheiro de cópia de segurança inválido.');
      for (const k of Object.keys(obj.data)) await this.set(k, obj.data[k]);
    },
    async deleteProfileData(pid) { for (const k of await this.keys()) if (String(k).startsWith('p:' + pid + ':')) await this.del(k); },
    async wipe() { for (const k of await this.keys()) await this.del(k); }
  };

  async function sha256(text) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('mentor-ia:' + text));
    return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
  }

  // ================= Plataforma (Android nativo ou navegador) =================
  const B = () => root.AndroidBridge;
  const ttsCallbacks = {};
  let ttsSeq = 0;
  root.onTtsEvent = function (id, ev) { const cb = ttsCallbacks[id]; if (!cb) return; if (ev === 'start') cb.onStart && cb.onStart(); else { delete ttsCallbacks[id]; ev === 'done' ? cb.onEnd && cb.onEnd() : cb.onError && cb.onError(ev); } };
  let speechCb = null;
  root.onSpeechResult = function (text) { if (speechCb) { speechCb.ok(text); speechCb = null; } };
  root.onSpeechError = function (msg) { if (speechCb) { speechCb.fail(new Error(msg || 'Não foi possível reconhecer a voz.')); speechCb = null; } };
  const fetchCbs = {};
  root.onUrlFetched = function (id, ok, body) { const cb = fetchCbs[id]; if (cb) { delete fetchCbs[id]; ok ? cb.ok(body) : cb.fail(new Error(body || 'Falha ao obter a página.')); } };
  root.onTtsFileSaved = function (name, ok) { UI.toast(ok ? 'Áudio guardado em Transferências › MENTOR IA: ' + name : 'Não foi possível guardar o áudio.'); };

  const Platform = {
    isAndroid: () => !!B(),
    online: () => navigator.onLine !== false,
    voices() {
      if (B() && B().ttsVoices) { try { return JSON.parse(B().ttsVoices() || '[]'); } catch (e) { return []; } }
      if (!root.speechSynthesis) return [];
      return speechSynthesis.getVoices().filter(v => /^pt/i.test(v.lang)).map(v => ({ name: v.name, lang: v.lang, local: v.localService }));
    },
    ttsAvailable() { return !!(B() && B().speak) || !!root.speechSynthesis; },
    speak(text, opts) {
      opts = opts || {};
      const rate = opts.rate || 1;
      if (B() && B().speak) {
        const id = 'u' + (++ttsSeq);
        ttsCallbacks[id] = opts;
        B().speak(text, rate, id, opts.voice || '');
        return;
      }
      if (!root.speechSynthesis) { opts.onError && opts.onError('sem-voz'); return; }
      const u = new SpeechSynthesisUtterance(text);
      const vs = speechSynthesis.getVoices();
      u.lang = 'pt-PT';
      u.voice = vs.find(v => v.name === opts.voice) || vs.find(v => v.lang === 'pt-PT') || vs.find(v => /^pt/i.test(v.lang)) || null;
      u.rate = rate;
      u.onstart = () => opts.onStart && opts.onStart();
      u.onend = () => opts.onEnd && opts.onEnd();
      u.onerror = e => opts.onError && opts.onError(e.error);
      speechSynthesis.speak(u);
    },
    stopSpeaking() {
      Object.keys(ttsCallbacks).forEach(k => delete ttsCallbacks[k]);
      if (B() && B().stopSpeaking) B().stopSpeaking();
      else if (root.speechSynthesis) speechSynthesis.cancel();
    },
    saveSpeech(text, rate, name, voice) {
      if (B() && B().saveSpeech) { B().saveSpeech(text, rate || 1, name, voice || ''); return true; }
      return false;
    },
    canListen() { return !!(B() && B().listen) || !!(root.SpeechRecognition || root.webkitSpeechRecognition); },
    listen() {
      return new Promise((ok, fail) => {
        if (B() && B().listen) { speechCb = { ok, fail }; B().listen('pt-PT'); return; }
        const SR = root.SpeechRecognition || root.webkitSpeechRecognition;
        if (!SR) return fail(new Error('O ditado por voz não está disponível neste dispositivo.'));
        const r = new SR(); r.lang = 'pt-PT'; r.interimResults = false; r.maxAlternatives = 1;
        r.onresult = e => ok(e.results[0][0].transcript);
        r.onerror = e => fail(new Error('Erro no reconhecimento de voz: ' + e.error));
        r.start();
      });
    },
    fetchUrl(url) {
      if (B() && B().fetchUrl) return new Promise((ok, fail) => { const id = 'f' + Date.now() + Math.random().toString(16).slice(2); fetchCbs[id] = { ok, fail }; B().fetchUrl(url, id); });
      return fetch(url).then(r => { if (!r.ok) throw new Error('A página respondeu com o erro ' + r.status + '.'); return r.text(); });
    },
    async saveFile(name, blob, mime) {
      const b64 = await new Promise(res => { const fr = new FileReader(); fr.onload = () => res(String(fr.result).split(',')[1]); fr.readAsDataURL(blob); });
      if (B() && B().save) { B().save(name, b64, mime); return; }
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
    }
  };

  // ================= Backend / IA (opcional; nenhuma chave fica na app) =================
  const AI = {
    cfg() { return (App.account && App.account.settings) || {}; },
    configured() { return !!this.cfg().backendUrl; },
    allowed() { const p = App.profile; return !p || !p.minor || (p.permissions && p.permissions.allowAI); },
    status() {
      if (!this.configured()) return { ok: false, why: 'O servidor do MENTOR IA ainda não está configurado (Perfil › Servidor e IA).' };
      if (!this.allowed()) return { ok: false, why: 'A utilização da IA não está autorizada para este perfil pelo responsável.' };
      if (!Platform.online()) return { ok: false, why: 'Sem ligação à Internet. Esta função exige Internet.' };
      return { ok: true };
    },
    async call(path, body, timeoutMs) {
      const st = this.status();
      if (!st.ok) throw new Error(st.why);
      const c = this.cfg();
      const ctl = new AbortController();
      const to = setTimeout(() => ctl.abort(), timeoutMs || 90000);
      try {
        const r = await fetch(c.backendUrl.replace(/\/+$/, '') + path, {
          method: body ? 'POST' : 'GET', signal: ctl.signal,
          headers: Object.assign({ 'Content-Type': 'application/json' }, c.backendToken ? { Authorization: 'Bearer ' + c.backendToken } : {}),
          body: body ? JSON.stringify(Object.assign({ profile_level: App.profile ? App.profile.level : null }, body)) : undefined
        });
        const data = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(data.detail ? (typeof data.detail === 'string' ? data.detail : JSON.stringify(data.detail)) : 'O servidor respondeu com o erro ' + r.status + '.');
        return data;
      } catch (e) {
        if (e.name === 'AbortError') throw new Error('O servidor demorou demasiado a responder.');
        if (e instanceof TypeError) throw new Error('Não foi possível contactar o servidor. Verifique o endereço e a ligação.');
        throw e;
      } finally { clearTimeout(to); }
    },
    health() { return this.call('/health', null, 15000); },
    // fila de sincronização para resultados feitos offline
    async queue(kind, payload) {
      const q = await Store.pget('syncQueue', []);
      q.push({ kind, payload, at: Date.now() });
      await Store.pset('syncQueue', q.slice(-500));
    },
    async flush() {
      if (!this.configured() || !Platform.online() || !App.profile) return 0;
      const q = await Store.pget('syncQueue', []);
      if (!q.length) return 0;
      try { await this.call('/sync/results', { profile_id: App.profile.id, items: q }, 30000); await Store.pset('syncQueue', []); return q.length; }
      catch (e) { return 0; }
    }
  };

  // ================= Utilidades de interface =================
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const $ = (sel, el) => (el || document).querySelector(sel);
  const $$ = (sel, el) => Array.from((el || document).querySelectorAll(sel));

  const P = {
    home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
    library: '<path d="M4 19.5V5a2 2 0 0 1 2-2h13v16H6.5A2.5 2.5 0 0 0 4 21.5 2.5 2.5 0 0 1 6.5 19H19"/><path d="M8 7h7M8 11h5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    chart: '<path d="M3 3v18h18"/><path d="M7 15l4-5 3 3 5-7"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
    back: '<path d="M15 18l-6-6 6-6"/>', chev: '<path d="M9 18l6-6-6-6"/>', close: '<path d="M18 6 6 18M6 6l12 12"/>',
    pdf: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>',
    word: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="m8.5 12 1.2 5 1.3-3.5 1.3 3.5 1.2-5"/>',
    ppt: '<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8M12 17v4M8 8h5a2 2 0 0 1 0 4H8z"/>',
    camera: '<path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.5" r="3.5"/>',
    text: '<path d="M4 6h16M4 12h16M4 18h10"/>', link: '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
    summary: '<path d="M5 4h14v16H5z"/><path d="M8 8h8M8 12h8M8 16h5"/>',
    map: '<circle cx="12" cy="12" r="3"/><circle cx="4.5" cy="5" r="2"/><circle cx="19.5" cy="5" r="2"/><circle cx="4.5" cy="19" r="2"/><circle cx="19.5" cy="19" r="2"/><path d="M6 6.4 9.8 10M18 6.4 14.2 10M6 17.6 9.8 14M18 17.6 14.2 14"/>',
    key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M17 6l3 3M15 8l2 2"/>',
    tutor: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/><path d="M9 10h6M9 13.5h4"/>',
    audio: '<path d="M4 14v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="4" height="7" rx="1.5"/><rect x="17" y="14" width="4" height="7" rx="1.5"/>',
    video: '<rect x="3" y="5" width="13" height="14" rx="2"/><path d="m16 10 5-3v10l-5-3"/>',
    quiz: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17.5v.01"/>',
    master: '<path d="M12 3 2 8l10 5 10-5z"/><path d="M6 10.5V16c0 1.5 3 3 6 3s6-1.5 6-3v-5.5M22 8v6"/>',
    review: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/>',
    play: '<path d="M7 4.5v15l12-7.5z" fill="currentColor" stroke="none"/>', pause: '<rect x="6" y="4.5" width="4" height="15" rx="1" fill="currentColor" stroke="none"/><rect x="14" y="4.5" width="4" height="15" rx="1" fill="currentColor" stroke="none"/>',
    prev: '<path d="M19 20 9 12l10-8zM5 19V5"/>', next: '<path d="m5 4 10 8-10 8zM19 5v14"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>', edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>', archive: '<rect x="3" y="4" width="18" height="5" rx="1"/><path d="M5 9v11h14V9M10 13h4"/>',
    download: '<path d="M12 4v12M7 11l5 5 5-5M5 20h14"/>', share: '<circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="m8.2 10.8 7.6-3.6M8.2 13.2l7.6 3.6"/>',
    zoomin: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5M8 11h6M11 8v6"/>', zoomout: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5M8 11h6"/>',
    fit: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>', expand: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>', lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    server: '<rect x="3" y="4" width="18" height="7" rx="2"/><rect x="3" y="13" width="18" height="7" rx="2"/><path d="M7 7.5h.01M7 16.5h.01"/>',
    family: '<circle cx="8" cy="7" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M2 20c0-3.5 2.7-6 6-6s6 2.5 6 6M14 20c0-2.8 1.4-5 3.5-5s4.5 2.2 4.5 5"/>',
    check: '<path d="m5 12 5 5 9-10"/>', target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    spark: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>', info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.01"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', book: '<path d="M2 5c3-1.5 7-1.5 10 1 3-2.5 7-2.5 10-1v14c-3-1.5-7-1.5-10 1-3-2.5-7-2.5-10-1z"/><path d="M12 6v14"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>', save: '<path d="M5 3h11l3 3v15H5z"/><path d="M8 3v5h7M8 21v-7h8v7"/>',
    flip: '<path d="M4 12a8 8 0 0 1 14-5.3L20 9M20 12a8 8 0 0 1-14 5.3L4 15"/><path d="M20 4v5h-5M4 20v-5h5"/>', speaker: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>'
  };
  const icon = (n, cls) => '<svg class="' + (cls || '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (P[n] || '') + '</svg>';

  const LOGO = (id) => {
    const g = 'lg' + (id || Math.random().toString(36).slice(2, 7));
    return '<svg viewBox="0 0 120 120" class="logo" role="img" aria-label="MENTOR IA"><defs>' +
      '<linearGradient id="' + g + 'a" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8A7DF0"/><stop offset="1" stop-color="#6556D9"/></linearGradient>' +
      '<linearGradient id="' + g + 'b" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#20B8A5"/><stop offset="1" stop-color="#4FD6C4"/></linearGradient></defs>' +
      // cérebro: dois hemisférios
      '<g fill="none" stroke="url(#' + g + 'a)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M58 22c-8-6-21-3-23 7-9 1-14 10-10 18-6 5-4 15 4 18 1 8 10 11 17 8 4 4 9 4 12 1z"/>' +
      '<path d="M62 22c8-6 21-3 23 7 9 1 14 10 10 18 6 5 4 15-4 18-1 8-10 11-17 8-4 4-9 4-12 1z"/>' +
      '<path d="M60 24v50" stroke-width="3" opacity=".55"/>' +
      '</g>' +
      // circuito (inteligência artificial) assimétrico
      '<g stroke="#4FD6C4" stroke-width="3" stroke-linecap="round" fill="none"><path d="M60 34h10l5-5"/><path d="M60 48H47"/><path d="M60 61h9l4 4"/></g>' +
      '<g fill="#4FD6C4"><circle cx="77" cy="27" r="3.6"/><circle cx="44" cy="48" r="3.6"/><circle cx="75" cy="67" r="3.6"/></g>' +
      // livro aberto
      '<path d="M14 82c15-6 31-5 46 4 15-9 31-10 46-4v20c-15-6-31-5-46 4-15-9-31-10-46-4z" fill="url(#' + g + 'b)"/>' +
      '<path d="M60 86v20" stroke="#101A33" stroke-width="2.4" opacity=".55"/>' +
      '<path d="M22 89c10-3 20-2 30 2M68 91c10-4 20-5 30-2" stroke="#101A33" stroke-width="2" fill="none" opacity=".35" stroke-linecap="round"/></svg>';
  };

  const UI = {
    toast(msg, ms) {
      $$('.toast').forEach(t => t.remove());
      const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg;
      document.body.appendChild(t); setTimeout(() => t.remove(), ms || 3200);
    },
    sheet(html, onMount) {
      const ov = document.createElement('div'); ov.className = 'overlay';
      ov.innerHTML = '<div class="sheet" role="dialog" aria-modal="true"><div class="grab"></div>' + html + '</div>';
      const close = () => { ov.remove(); UI._sheets = UI._sheets.filter(s => s !== close); };
      ov.addEventListener('click', e => { if (e.target === ov) close(); });
      document.body.appendChild(ov);
      UI._sheets.push(close);
      $$('[data-close]', ov).forEach(b => b.onclick = close);
      if (onMount) onMount(ov.querySelector('.sheet'), close);
      return close;
    },
    _sheets: [],
    confirm(title, text, okLabel, danger) {
      return new Promise(res => {
        let done = false;
        const close = UI.sheet('<h3>' + esc(title) + '</h3><p class="muted">' + esc(text) + '</p><div class="btnrow mt2"><button class="btn ghost" data-no>Cancelar</button><button class="btn ' + (danger ? 'danger' : '') + '" data-yes>' + esc(okLabel || 'Confirmar') + '</button></div>', (el, c) => {
          el.querySelector('[data-no]').onclick = () => { done = true; c(); res(false); };
          el.querySelector('[data-yes]').onclick = () => { done = true; c(); res(true); };
        });
        void close; void done;
      });
    },
    prompt(title, label, value, opts) {
      opts = opts || {};
      return new Promise(res => {
        UI.sheet('<h3>' + esc(title) + '</h3><label class="f">' + esc(label) + '</label>' +
          (opts.multiline ? '<textarea class="input" data-v>' + esc(value || '') + '</textarea>' : '<input class="input" data-v type="' + (opts.type || 'text') + '" value="' + esc(value || '') + '" ' + (opts.type === 'password' ? 'inputmode="numeric" autocomplete="off"' : '') + '>') +
          '<div class="btnrow mt2"><button class="btn ghost" data-no>Cancelar</button><button class="btn" data-yes>OK</button></div>', (el, c) => {
          const inp = el.querySelector('[data-v]'); setTimeout(() => inp.focus(), 100);
          el.querySelector('[data-no]').onclick = () => { c(); res(null); };
          el.querySelector('[data-yes]').onclick = () => { c(); res(inp.value); };
        });
      });
    },
    busy(msg) {
      const ov = document.createElement('div'); ov.className = 'progress-ov';
      ov.innerHTML = '<div class="card"><div class="spinner"></div><b data-m>' + esc(msg || 'A processar…') + '</b><div class="bar mt"><i data-b style="width:0%"></i></div><p class="small muted" data-s></p></div>';
      document.body.appendChild(ov);
      return {
        set(m, f) { if (m) ov.querySelector('[data-m]').textContent = m; if (f != null) ov.querySelector('[data-b]').style.width = Math.round(f * 100) + '%'; },
        sub(s) { ov.querySelector('[data-s]').textContent = s; },
        close() { ov.remove(); }
      };
    },
    refs(ref) { return ref ? '<button class="ref" data-ref="' + esc(ref) + '">' + esc(ref) + '</button>' : ''; },
    highlight(text, terms) {
      let h = esc(text);
      (terms || []).slice(0, 30).forEach(t => {
        const re = new RegExp('(^|[^\\p{L}])(' + esc(t).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')(?![\\p{L}])', 'giu');
        h = h.replace(re, '$1<span class="kw">$2</span>');
      });
      return h;
    },
    fmtDate(t) { return new Date(t).toLocaleDateString('pt-PT', { day: 'numeric', month: 'short', year: 'numeric' }); },
    fmtMin(m) { m = Math.round(m); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h ' + (m % 60 ? (m % 60) + ' min' : ''); },
    colorFor(s) { const cs = ['#6556D9', '#20B8A5', '#E8A43A', '#E2566B', '#3B82C4', '#8A5CD0', '#2E9E6A', '#C2569B']; let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return cs[h % cs.length]; }
  };

  root.Store = Store; root.Platform = Platform; root.AI = AI; root.UI = UI;
  root.esc = esc; root.$ = $; root.$$ = $$; root.icon = icon; root.LOGO = LOGO; root.sha256 = sha256;
})(window);

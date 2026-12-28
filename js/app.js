(function () {
  'use strict';
  const LS_KEY = 'photoWall:v2';
  const OLD_KEY = 'photoWall:state';
  const $ = function (s, r) { return (r || document).querySelector(s); };
  const clamp = function (v, a, b) { return Math.min(b, Math.max(a, v)); };
  const uid = function (p) { return p + Date.now().toString(36).slice(-4) + Math.random().toString(36).slice(2, 5); };
  const icon = function (id) { return '<svg class="ico" aria-hidden="true"><use href="#' + id + '"></use></svg>'; };
  const fmtDate = function (d) { return d ? String(d).slice(0, 10).replace(/-/g, '.') : ''; };

  const THEMES = [
    { key: 'cork', name: '奶油软木' },
    { key: 'cream', name: '米白纸张' },
    { key: 'peach', name: '蜜桃淡杏' },
    { key: 'rose', name: '樱粉奶油' },
    { key: 'sage', name: '抹茶奶绿' },
    { key: 'dusk', name: '暮紫奶白' }
  ];

  const TRACKS = [
    {
      name: '午后阳光', mood: '分解和弦，像下午四点的光', step: 0.68, lead: 'triangle', leadGain: 0.062, padGain: 0.03,
      chords: [261.63, 220.0, 174.61, 196.0],
      melody: [523.25, 659.25, 783.99, 659.25, 587.33, 783.99, 880.0, 783.99, 659.25, 587.33, 523.25, 659.25, 783.99, 1046.5, 880.0, 783.99]
    },
    {
      name: '微风回廊', mood: '轻快上行，像穿过走廊的风', step: 0.58, lead: 'triangle', leadGain: 0.055, padGain: 0.026,
      chords: [174.61, 196.0, 130.81, 146.83],
      melody: [698.46, 783.99, 880.0, 1046.5, 932.33, 880.0, 783.99, 698.46, 783.99, 880.0, 932.33, 1046.5, 1174.66, 1046.5, 932.33, 880.0]
    },
    {
      name: '旧相册', mood: '慢三拍，翻页的沙沙声', step: 0.82, lead: 'sine', leadGain: 0.066, padGain: 0.034,
      chords: [146.83, 185.0, 110.0, 123.47],
      melody: [587.33, 440.0, 493.88, 587.33, 659.25, 587.33, 493.88, 440.0, 587.33, 493.88, 440.0, 392.0, 440.0, 493.88, 587.33, 659.25]
    },
    {
      name: '窗边小调', mood: '跳一点，手指敲桌面的节奏', step: 0.62, lead: 'triangle', leadGain: 0.058, padGain: 0.028,
      chords: [196.0, 164.81, 130.81, 146.83],
      melody: [783.99, 659.25, 783.99, 880.0, 659.25, 783.99, 1046.5, 880.0, 783.99, 659.25, 587.33, 659.25, 783.99, 880.0, 987.77, 1046.5]
    }
  ];

  let state = null;
  let sel = null;
  let topZ = 1;
  let press = null;
  let openItemId = null;
  let saveTimer = null;
  let widgetTimer = null;
  let rotateTimer = null;
  const urlCache = {};
  const history = { past: [], future: [] };

  /* ================= 数据 ================= */
  function safeParse(raw) { try { return raw ? JSON.parse(raw) : null; } catch (e) { return null; } }

  // 旧示例图（picsum / 旧远程图）换成本地图，老访客的已保存墙面也会跟着更新
  const DEMO_IMAGES = {
    'https://picsum.photos/seed/shiguang-seaside/1200/900': 'images/seaside.png',
    'https://picsum.photos/seed/shiguang-window/1200/900': 'images/window.png',
    'https://picsum.photos/seed/shiguang-street/1200/900': 'images/street.png',
    'https://entertain.bj.bcebos.com/2026-11-18/1794991207226396936_image.png': 'images/seaside.png',
    'https://entertain.bj.bcebos.com/2026-11-18/1794991192054166606_image.png': 'images/window.png',
    'https://entertain.bj.bcebos.com/2026-11-18/1794991194902138098_image.png': 'images/street.png'
  };

  function seed() {
    const W = Math.max(320, document.documentElement.clientWidth);
    const pad = W < 640 ? 22 : 56;
    const gapX = W < 640 ? 22 : 46;
    const cols = W >= 1000 ? 3 : (W >= 620 ? 2 : 1);
    const w = Math.round(clamp((W - pad * 2 - gapX * (cols - 1)) / cols, 180, 300));
    const h = Math.round(w * 0.72) + 47;
    const list = [
      { id: 'p-seaside', name: '海边.jpg', date: '2023-07-21', place: '青岛', remote: 'images/seaside.png', murmur: '第一次看到海，风把头发吹得乱七八糟，还是站了很久。' },
      { id: 'p-window', name: '窗台.jpg', date: '2023-08-04', place: '家里', remote: 'images/window.png', murmur: '下午四点的光，正好落在桌角那盆绿萝上。' },
      { id: 'p-street', name: '巷口.jpg', date: '2024-04-12', place: '南京', remote: 'images/street.png', murmur: '巷口那家小面馆，老板记得我不要葱。' }
    ];
    const items = list.map(function (p, i) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      return {
        id: p.id, kind: 'photo', name: p.name, date: p.date, place: p.place, remote: p.remote, murmur: p.murmur,
        w: w, h: h,
        x: cols === 1 ? Math.max(8, Math.round((W - w) / 2)) : pad + col * (w + gapX),
        y: cols === 1 ? 42 + i * (h + 42) : 46 + row * (h + 60) + (col % 2 ? 34 : 0),
        rot: [-1.6, 1.8, -1.2][i], z: i + 1
      };
    });
    items.push({
      id: 'n-welcome', kind: 'note', text: '记得按时吃饭。', w: 168, h: 140,
      x: cols === 1 ? Math.max(12, W - 190) : pad,
      y: cols === 1 ? 42 + 3 * (h + 42) : 46 + Math.ceil(3 / cols) * (h + 60) + 18,
      rot: 2.4, z: 9
    });
    return {
      v: 2, wall: { name: '时光一角' }, items: items, trash: [],
      albums: [{ id: 'a-seaside', name: '夏天的海', ids: ['p-seaside', 'p-window', 'p-street'], created: '2024-07-21T10:00:00.000Z' }],
      settings: { musicVolume: 0.35, musicMuted: false, reduceMotion: false, bg: 'cork', track: 0, pageSoundOff: false }
    };
  }

  function normalize(raw) {
    const src = Array.isArray(raw.items) ? raw.items : [];
    const mapOne = function (it, i) {
      return {
        id: it.id || uid('i'), kind: it.kind, name: it.name || '', date: it.date || '',
        place: it.place || '', remote: DEMO_IMAGES[it.remote] || it.remote || '', murmur: it.murmur || '', text: it.text || '',
        w: Number(it.w) || 280, h: Number(it.h) || 240,
        x: Number(it.x) || 0, y: Number(it.y) || 0,
        rot: Number(it.rot) || 0, z: Number(it.z) || i + 1,
        deletedAt: it.deletedAt || ''
      };
    };
    const keep = function (it) { return it && (it.kind === 'note' || it.kind === 'photo'); };
    const items = src.filter(keep).map(mapOne);
    const trashSrc = Array.isArray(raw.trash) ? raw.trash : [];
    const trash = trashSrc.filter(keep).map(mapOne);
    const albumSrc = Array.isArray(raw.albums) ? raw.albums : [];
    const albums = albumSrc.filter(function (a) { return a && a.id; }).map(function (a) {
      return {
        id: a.id,
        name: a.name || '相册',
        ids: Array.isArray(a.ids) ? a.ids.filter(function (id) { return typeof id === 'string'; }) : [],
        created: a.created || ''
      };
    });
    return {
      v: 2,
      wall: { name: (raw.wall && raw.wall.name) || '时光一角' },
      items: items,
      trash: trash,
      albums: albums,
      settings: Object.assign({ musicVolume: 0.35, musicMuted: false, reduceMotion: false, bg: 'cork', track: 0, pageSoundOff: false }, raw.settings || {})
    };
  }

  function migrate(old) {
    const W = Math.max(320, document.documentElement.clientWidth);
    const wide = W >= 900;
    const captions = {};
    (old.frames || []).forEach(function (f) { if (f.photoId && f.caption) captions[f.photoId] = f.caption; });
    const w = wide ? 290 : Math.round(W * 0.62);
    const items = [];
    (old.photos || []).forEach(function (p, i) {
      const h = Math.round(w * 0.72) + 47;
      items.push({
        id: p.id, kind: 'photo', name: p.name || '照片', date: p.date || '', place: p.place || '',
        remote: p.remote || '', murmur: captions[p.id] || p.note || '',
        w: w, h: h,
        x: wide ? 56 + (i % 3) * (w + 46) : Math.round((W - w) / 2),
        y: (wide ? 46 + Math.floor(i / 3) * (h + 60) : 42 + i * (h + 42)),
        rot: (i % 3 - 1) * 1.6, z: i + 1
      });
    });
    (old.frames || []).filter(function (f) { return f.kind === 'note'; }).forEach(function (n, j) {
      items.push({
        id: n.id || uid('n'), kind: 'note', text: n.text || '', w: 168, h: 140,
        x: 24 + (j % 2) * 190, y: 60 + items.length * 150, rot: n.rotate || 0, z: j + 20
      });
    });
    return {
      v: 2,
      wall: { name: (old.wall && old.wall.name) || '时光一角' },
      items: items,
      trash: [],
      albums: [],
      settings: { musicVolume: 0.35, musicMuted: false, reduceMotion: false, bg: 'cork', track: 0, pageSoundOff: false }
    };
  }

  function loadState() {
    const cur = safeParse(localStorage.getItem(LS_KEY));
    if (cur && Array.isArray(cur.items)) return normalize(cur);
    const old = safeParse(localStorage.getItem(OLD_KEY));
    if (old && Array.isArray(old.photos) && old.photos.length) return migrate(old);
    return seed();
  }

  function snap() { return JSON.stringify({ wall: state.wall, items: state.items, trash: state.trash, albums: state.albums || [] }); }
  function pushHistory(before) {
    history.past.push(before);
    if (history.past.length > 20) history.past.shift();
    history.future.length = 0;
    updateUndo();
  }
  function edit(fn) {
    const before = snap();
    fn();
    if (before !== snap()) { pushHistory(before); save(); }
    updateUndo();
  }
  function save(now) {
    clearTimeout(saveTimer);
    if (now) { persistNow(); return; }
    saveTimer = setTimeout(persistNow, 420);
  }
  function persistNow() {
    try { localStorage.setItem(LS_KEY, JSON.stringify(state)); } catch (e) { toast('本地空间不太够了，先删几张照片吧'); }
  }
  function applySnap(str) {
    const o = safeParse(str);
    if (!o) return;
    state.items = o.items || [];
    state.trash = o.trash || [];
    if (Array.isArray(o.albums)) state.albums = o.albums;
    state.wall = o.wall || state.wall;
    persistNow();
    render();
  }
  function undo() {
    if (!history.past.length) { toast('已经到头了，没有更早的一步'); return; }
    history.future.push(snap());
    applySnap(history.past.pop());
  }
  function redo() {
    if (!history.future.length) return;
    history.past.push(snap());
    applySnap(history.future.pop());
  }
  function updateUndo() {
    const btn = $('#btnUndo');
    if (btn) btn.disabled = history.past.length === 0;
  }

  /* ================= 本地照片 ================= */
  let dbp = null;
  function openDB() {
    if (!dbp) {
      dbp = new Promise(function (res, rej) {
        const rq = indexedDB.open('photoWall', 1);
        rq.onupgradeneeded = function () {
          const d = rq.result;
          if (!d.objectStoreNames.contains('photos')) d.createObjectStore('photos');
        };
        rq.onsuccess = function () { res(rq.result); };
        rq.onerror = function () { rej(rq.error); };
      });
    }
    return dbp;
  }
  function idbPut(key, val) {
    return openDB().then(function (d) {
      return new Promise(function (res, rej) {
        const tx = d.transaction('photos', 'readwrite');
        tx.objectStore('photos').put(val, key);
        tx.oncomplete = function () { res(); };
        tx.onerror = function () { rej(tx.error); };
      });
    });
  }
  function idbGet(key) {
    return openDB().then(function (d) {
      return new Promise(function (res) {
        const rq = d.transaction('photos', 'readonly').objectStore('photos').get(key);
        rq.onsuccess = function () { res(rq.result || null); };
        rq.onerror = function () { res(null); };
      });
    }).catch(function () { return null; });
  }
  function idbDel(key) {
    return openDB().then(function (d) {
      return new Promise(function (res) {
        const tx = d.transaction('photos', 'readwrite');
        tx.objectStore('photos').delete(key);
        tx.oncomplete = function () { res(); };
        tx.onerror = function () { res(); };
      });
    }).catch(function () {});
  }
  function srcOf(it) {
    if (it.remote) return it.remote;
    return urlCache[it.id] || '';
  }
  async function loadUrls() {
    const all = state.items.concat(state.trash || []);
    for (let i = 0; i < all.length; i += 1) {
      const it = all[i];
      if (it.kind !== 'photo' || it.remote) continue;
      const blob = await idbGet(it.id);
      if (blob) urlCache[it.id] = URL.createObjectURL(blob);
    }
  }

  function compress(file) {
    return new Promise(function (resolve, reject) {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = function () {
        const max = 1600;
        let w = img.naturalWidth || 1200;
        let h = img.naturalHeight || 900;
        const scale = Math.min(1, max / Math.max(w, h));
        w = Math.round(w * scale);
        h = Math.round(h * scale);
        const cv = document.createElement('canvas');
        cv.width = w;
        cv.height = h;
        cv.getContext('2d').drawImage(img, 0, 0, w, h);
        cv.toBlob(function (blob) {
          URL.revokeObjectURL(url);
          if (blob) resolve({ blob: blob, w: w, h: h });
          else reject(new Error('encode failed'));
        }, 'image/jpeg', 0.82);
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('decode failed')); };
      img.src = url;
    });
  }

  function readDate(file) {
    return new Promise(function (resolve) {
      const fallback = new Date(file.lastModified || Date.now());
      const pad = function (n) { return (n < 10 ? '0' : '') + n; };
      const fallbackStr = fallback.getFullYear() + '-' + pad(fallback.getMonth() + 1) + '-' + pad(fallback.getDate());
      if (!file.slice) { resolve(fallbackStr); return; }
      const reader = new FileReader();
      reader.onload = function () {
        try {
          const buf = new Uint8Array(reader.result);
          let text = '';
          for (let i = 0; i < buf.length && i < 260000; i += 1) text += String.fromCharCode(buf[i]);
          const m = text.match(/\d{4}:\d{2}:\d{2} \d{2}:\d{2}:\d{2}/);
          if (m) {
            const d = m[0].slice(0, 10).split(':').join('-');
            resolve(d);
            return;
          }
        } catch (e) { /* 忽略 */ }
        resolve(fallbackStr);
      };
      reader.onerror = function () { resolve(fallbackStr); };
      reader.readAsArrayBuffer(file.slice(0, 256 * 1024));
    });
  }

  async function addFiles(files, at) {
    const list = Array.prototype.slice.call(files || []).filter(function (f) { return f.type && f.type.indexOf('image/') === 0; });
    if (!list.length) { toast('只认得图片，换一张试试'); return; }
    const before = snap();
    let count = 0;
    for (let i = 0; i < list.length; i += 1) {
      const file = list[i];
      if (file.size > 5 * 1024 * 1024) { toast(file.name + ' 超过 5MB，先压一下再挂'); continue; }
      try {
        const shot = await compress(file);
        const id = uid('p');
        await idbPut(id, shot.blob);
        urlCache[id] = URL.createObjectURL(shot.blob);
        const width = Math.round(clamp(document.documentElement.clientWidth * 0.42, 220, 340));
        const height = Math.round(width * (shot.h / shot.w)) + 47;
        const spot = findSpot(width, height, at);
        state.items.push({
          id: id, kind: 'photo', name: file.name || '照片', date: await readDate(file), place: '', murmur: '',
          w: width, h: height, x: spot.x, y: spot.y,
          rot: Math.round((Math.random() * 5 - 2.5) * 10) / 10, z: ++topZ
        });
        count += 1;
      } catch (e) { toast('这张没挂上，再试一次'); }
    }
    if (count) {
      pushHistory(before);
      save();
      render();
      toast('挂上 ' + count + ' 张，点开能写碎碎念');
    }
  }

  function findSpot(w, h, at) {
    const W = document.documentElement.clientWidth;
    const x = Math.round(clamp((at && at.x ? at.x : W / 2) - w / 2, 12, Math.max(12, W - w - 12)));
    let y = Math.max(14, Math.round((at && at.y ? at.y : 60) - h / 2));
    for (let guard = 0; guard < 120; guard += 1) {
      const clash = state.items.some(function (it) {
        return !(x + w + 12 < it.x || x > it.x + it.w + 12 || y + h + 12 < it.y || y > it.y + it.h + 12);
      });
      if (!clash) break;
      y += 38;
    }
    return { x: x, y: y };
  }

  /* ================= 渲染 ================= */
  function itemNode(it) {
    const W = document.documentElement.clientWidth;
    const el = document.createElement('div');
    el.className = 'item ' + (it.kind === 'note' ? 'note-item' : 'photo-item') + (sel === it.id ? ' sel' : '');
    el.dataset.id = it.id;
    el.style.width = Math.round(it.w) + 'px';
    el.style.height = Math.round(it.h) + 'px';
    el.style.transform = 'translate(' + Math.round(clamp(it.x, 8, Math.max(8, W - it.w - 8))) + 'px,' + Math.round(Math.max(0, it.y)) + 'px) rotate(' + (it.rot || 0) + 'deg)';
    el.style.zIndex = String(it.z || 1);
    el.setAttribute('role', 'button');
    el.setAttribute('tabindex', '0');
    if (it.kind === 'note') {
      const n = document.createElement('div');
      n.className = 'note';
      n.textContent = it.text || '写一句吧';
      el.setAttribute('aria-label', '便签，点开可以写字');
      el.appendChild(n);
    } else {
      const card = document.createElement('div');
      card.className = 'photo';
      const box = document.createElement('div');
      box.className = 'photo__box';
      const img = document.createElement('img');
      const url = srcOf(it);
      if (url) img.src = url;
      img.alt = it.name || '照片';
      img.draggable = false;
      img.loading = 'lazy';
      img.addEventListener('error', function () {
        box.classList.add('is-failed');
      });
      box.appendChild(img);
      const cap = document.createElement('div');
      cap.className = 'photo__cap';
      if (it.murmur) {
        const dot = document.createElement('i');
        dot.className = 'dot';
        cap.appendChild(dot);
      }
      const span = document.createElement('span');
      span.textContent = it.murmur ? it.murmur.slice(0, 26) : ([fmtDate(it.date), it.place].filter(Boolean).join(' · ') || '点开看看');
      cap.appendChild(span);
      card.appendChild(box);
      card.appendChild(cap);
      el.setAttribute('aria-label', '照片，点开看背后的碎碎念');
      el.appendChild(card);
    }
    const resize = document.createElement('div');
    resize.className = 'resize';
    resize.dataset.act = 'resize';
    el.appendChild(resize);
    const rot = document.createElement('div');
    rot.className = 'rot';
    rot.dataset.act = 'rot';
    el.appendChild(rot);
    el.addEventListener('pointerdown', onDown);
    el.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openMurmur(it.id); }
    });
    return el;
  }

  function render() {
    const stage = $('#stage');
    if (!stage) return;
    stage.innerHTML = '';
    state.items.forEach(function (it) { stage.appendChild(itemNode(it)); });
    const bottom = state.items.reduce(function (m, it) { return Math.max(m, it.y + it.h); }, 0);
    const min = Math.max(window.innerHeight - 56 + 220, 780);
    stage.style.height = Math.round(Math.max(min, bottom + 300)) + 'px';
    const hint = $('#hint');
    if (hint) hint.classList.toggle('gone', state.items.length > 0);
    updateUndo();
    updateTrash();
    updateAlbums();
  }

  function fitItems() {
    const W = document.documentElement.clientWidth;
    let changed = false;
    state.items.concat(state.trash || []).forEach(function (it) {
      const maxW = Math.max(140, W - 16);
      if (it.w > maxW) {
        const r = maxW / it.w;
        it.w = Math.round(maxW);
        it.h = Math.max(90, Math.round(it.h * r));
        changed = true;
      }
      const maxX = Math.max(8, W - it.w - 8);
      if (it.x > maxX) { it.x = Math.round(maxX); changed = true; }
    });
    return changed;
  }

  function paint() {
    const p = press;
    if (!p) return;
    const W = document.documentElement.clientWidth;
    p.el.style.width = Math.round(p.it.w) + 'px';
    p.el.style.height = Math.round(p.it.h) + 'px';
    p.el.style.transform = 'translate(' + Math.round(clamp(p.it.x, 8, Math.max(8, W - p.it.w - 8))) + 'px,' + Math.round(Math.max(0, p.it.y)) + 'px) rotate(' + (p.it.rot || 0) + 'deg)';
  }

  function onDown(e) {
    if (e.button && e.button !== 0) return;
    const el = e.currentTarget;
    const it = state.items.filter(function (x) { return x.id === el.dataset.id; })[0];
    if (!it) return;
    const act = e.target && e.target.dataset ? e.target.dataset.act : '';
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const isTouch = e.pointerType && e.pointerType !== 'mouse';
    const isHandle = act === 'resize' || act === 'rot';
    press = {
      el: el, it: it, pid: e.pointerId, mode: act || 'move',
      sx: e.clientX, sy: e.clientY,
      x0: it.x, y0: it.y, w0: it.w, h0: it.h, rot0: it.rot || 0,
      cx: cx, cy: cy,
      startAngle: Math.atan2(e.clientY - cy, e.clientX - cx),
      moved: false, armed: !isTouch || isHandle, touch: !!isTouch, timer: null, before: snap()
    };
    if (!press.armed) {
      press.timer = setTimeout(function () {
        if (press) { press.armed = true; press.el.classList.add('moving'); press.el.style.touchAction = 'none'; }
      }, 260);
    } else {
      el.classList.add('moving');
      if (isTouch) el.style.touchAction = 'none';
    }
    try { el.setPointerCapture(e.pointerId); } catch (err) { /* 忽略 */ }
    sel = it.id;
    it.z = ++topZ;
    el.style.zIndex = String(it.z);
    Array.prototype.forEach.call(document.querySelectorAll('.item.sel'), function (n) { n.classList.remove('sel'); });
    el.classList.add('sel');
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
  }

  function onMove(e) {
    if (!press || e.pointerId !== press.pid) return;
    const dx = e.clientX - press.sx;
    const dy = e.clientY - press.sy;
    if (!press.moved && (Math.abs(dx) > 9 || Math.abs(dy) > 9)) {
      press.moved = true;
      if (!press.armed) { cancelPress(); return; }
    }
    if (!press.armed) return;
    if (press.mode === 'move') {
      press.it.x = press.x0 + dx;
      press.it.y = press.y0 + dy;
    } else if (press.mode === 'resize') {
      const W = document.documentElement.clientWidth;
      const maxW = Math.max(200, Math.min(960, W - 28), Math.ceil(press.w0));
      const minW = Math.min(130, maxW);
      const w = clamp(press.w0 + dx, minW, maxW);
      press.it.w = Math.round(w);
      press.it.h = Math.round(press.h0 * (w / press.w0));
      press.it.x = Math.round(clamp(press.x0, 8, Math.max(8, W - press.it.w - 8)));
    } else if (press.mode === 'rot') {
      const ang = Math.atan2(e.clientY - press.cy, e.clientX - press.cx) - press.startAngle;
      press.it.rot = Math.round(clamp(press.rot0 + ang * 180 / Math.PI, -15, 15) * 10) / 10;
    }
    paint();
  }

  function endListeners() {
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onCancel);
  }
  function cancelPress() {
    if (!press) return;
    clearTimeout(press.timer);
    press.el.classList.remove('moving');
    press.el.style.touchAction = '';
    press = null;
    endListeners();
    render();
  }
  function onCancel() { cancelPress(); }
  function onUp(e) {
    if (!press || e.pointerId !== press.pid) return;
    const p = press;
    press = null;
    clearTimeout(p.timer);
    endListeners();
    p.el.classList.remove('moving');
    p.el.style.touchAction = '';
    const dragged = p.moved && p.armed;
    if (!dragged) {
      if (p.mode === 'move') { openMurmur(p.it.id); return; }
      render();
      return;
    }
    const W = document.documentElement.clientWidth;
    p.it.x = Math.round(clamp(p.it.x, 8, Math.max(8, W - p.it.w - 8)));
    p.it.y = Math.round(Math.max(0, p.it.y));
    p.it.z = ++topZ;
    pushHistory(p.before || '');
    save();
    render();
  }

  /* ================= 碎碎念 ================= */
  function openMurmur(id) {
    const it = state.items.filter(function (x) { return x.id === id; })[0];
    if (!it) return;
    openItemId = id;
    const fig = $('#murmurFig');
    const text = $('#murmurText');
    const meta = $('#murmurMeta');
    const del = $('#murmurDel');
    const label = $('#murmurLabel');
    const tip = $('#murmurTip');
    fig.innerHTML = '';
    if (it.kind === 'note') {
      const paper = document.createElement('div');
      paper.className = 'note';
      paper.style.position = 'relative';
      paper.style.width = '100%';
      paper.style.height = '240px';
      paper.style.transform = 'rotate(-1.6deg)';
      paper.textContent = it.text || '';
      fig.appendChild(paper);
      label.textContent = '纸条上的碎碎念';
      meta.textContent = '钉在墙上的那张纸';
      del.textContent = '撕下便签';
      tip.textContent = '写完点「收起」，字会留在纸条上。';
      text.value = it.text || '';
    } else {
      const img = document.createElement('img');
      const url = srcOf(it);
      if (url) img.src = url;
      img.alt = it.name || '照片';
      fig.appendChild(img);
      label.textContent = '照片背后的碎碎念';
      meta.textContent = [fmtDate(it.date), it.place].filter(Boolean).join(' · ') || '想不起是哪天了';
      del.textContent = '删掉这张照片';
      tip.textContent = '写完点「收起」，字会自己留在照片背面。';
      text.value = it.murmur || '';
    }
    text.oninput = function () {
      if (it.kind === 'note') it.text = text.value;
      else it.murmur = text.value;
      save();
    };
    $('#murmur').classList.add('on');
    lockScroll(true);
  }

  function closeMurmur() {
    const it = state.items.filter(function (x) { return x.id === openItemId; })[0];
    if (it) {
      const value = ($('#murmurText').value || '').trim();
      if (it.kind === 'note') it.text = value; else it.murmur = value;
      save(true);
    }
    openItemId = null;
    $('#murmur').classList.remove('on');
    lockScroll(false);
    render();
  }

  function removeItem(it) {
    const before = snap();
    state.items = state.items.filter(function (x) { return x.id !== it.id; });
    it.deletedAt = new Date().toISOString();
    state.trash = [it].concat(state.trash || []);
    pushHistory(before);
    save();
    sel = null;
    render();
    renderTrash();
    toast('放进垃圾桶了，需要时能放回来');
  }

  function updateTrash() {
    const n = (state.trash || []).length;
    Array.prototype.forEach.call(document.querySelectorAll('[data-trash-count]'), function (el) { el.textContent = String(n); });
    const pill = $('#trashPill');
    if (pill) pill.classList.toggle('on', n > 0);
    const emptyBtn = $('#trashEmptyBtn');
    if (emptyBtn) emptyBtn.disabled = n === 0;
  }

  function renderTrash() {
    const grid = $('#trashGrid');
    if (!grid) return;
    grid.innerHTML = '';
    const list = state.trash || [];
    list.forEach(function (it) {
      const card = document.createElement('div');
      card.className = 'tcard';
      const fig = document.createElement('div');
      fig.className = 'tcard__fig';
      if (it.kind === 'note') {
        const n = document.createElement('div');
        n.className = 'tcard__note';
        n.textContent = (it.text || '（空白便签）').slice(0, 42);
        fig.appendChild(n);
      } else {
        const img = document.createElement('img');
        const url = srcOf(it);
        if (url) img.src = url;
        img.alt = it.name || '照片';
        fig.appendChild(img);
      }
      const body = document.createElement('div');
      body.className = 'tcard__body';
      const meta = document.createElement('div');
      meta.className = 'tcard__meta';
      const label = it.kind === 'note' ? '便签' : (it.name || '照片');
      meta.textContent = label.slice(0, 16) + ' · ' + fmtDate(it.deletedAt);
      const acts = document.createElement('div');
      acts.className = 'tcard__acts';
      const back = document.createElement('button');
      back.type = 'button';
      back.className = 'btn btn--ghost btn--sm';
      back.textContent = '放回去';
      back.addEventListener('click', function () { restoreItem(it.id); });
      const wipe = document.createElement('button');
      wipe.type = 'button';
      wipe.className = 'btn btn--ghost btn--sm';
      wipe.textContent = '彻底删掉';
      wipe.addEventListener('click', function () { purgeItem(it.id); });
      acts.appendChild(back);
      acts.appendChild(wipe);
      body.appendChild(meta);
      body.appendChild(acts);
      card.appendChild(fig);
      card.appendChild(body);
      grid.appendChild(card);
    });
    const empty = $('#trashEmpty');
    if (empty) empty.classList.toggle('is-hidden', list.length > 0);
    updateTrash();
  }

  function openTrash() {
    renderTrash();
    $('#trash').classList.add('on');
    lockScroll(true);
  }
  function closeTrash() {
    $('#trash').classList.remove('on');
    lockScroll(false);
  }

  function restoreItem(id) {
    const it = state.trash.filter(function (x) { return x.id === id; })[0];
    if (!it) return;
    const before = snap();
    state.trash = state.trash.filter(function (x) { return x.id !== id; });
    const w = it.w || 280;
    const h = it.h || 240;
    const spot = findSpot(w, h, { x: document.documentElement.clientWidth / 2, y: window.scrollY + 180 });
    it.w = w;
    it.h = h;
    it.x = spot.x;
    it.y = spot.y;
    it.z = ++topZ;
    it.deletedAt = '';
    state.items.push(it);
    pushHistory(before);
    save();
    render();
    renderTrash();
    toast('放回墙上了');
  }

  function purgeItem(id) {
    const it = state.trash.filter(function (x) { return x.id === id; })[0];
    if (!it) return;
    state.trash = state.trash.filter(function (x) { return x.id !== id; });
    if (!it.remote) idbDel(it.id);
    if (urlCache[it.id]) { URL.revokeObjectURL(urlCache[it.id]); delete urlCache[it.id]; }
    stripFromAlbums(id);
    save();
    renderTrash();
    toast('已经彻底删掉了');
  }

  function emptyTrash() {
    if (!(state.trash || []).length) { toast('垃圾桶已经是空的'); return; }
    ask('清空垃圾桶？', '里面的照片和便签会彻底删掉，找不回来了。', '清空垃圾桶').then(function (ok) {
      if (!ok) return;
      state.trash.forEach(function (it) {
        if (!it.remote) idbDel(it.id);
        if (urlCache[it.id]) { URL.revokeObjectURL(urlCache[it.id]); delete urlCache[it.id]; }
        stripFromAlbums(it.id);
      });
      state.trash = [];
      save();
      renderTrash();
      toast('垃圾桶清空了');
    });
  }

  function addNote() {
    const W = document.documentElement.clientWidth;
    const w = 170;
    const h = 150;
    const spot = findSpot(w, h, { x: W / 2, y: 120 });
    const before = snap();
    state.items.push({ id: uid('n'), kind: 'note', text: '', w: w, h: h, x: spot.x, y: spot.y, rot: Math.round((Math.random() * 5 - 2.5) * 10) / 10, z: ++topZ });
    pushHistory(before);
    save();
    render();
    toast('便签贴上了，点一下就能写字');
  }

  /* ================= 确认 ================= */
  function ask(title, desc, okText) {
    return new Promise(function (resolve) {
      const box = $('#confirm');
      if (!box) { resolve(false); return; }
      $('#cfTitle').textContent = title;
      $('#cfText').textContent = desc;
      $('#cfYes').textContent = okText;
      box.classList.add('on');
      $('#cfYes').onclick = function () { box.classList.remove('on'); resolve(true); };
      $('#cfNo').onclick = function () { box.classList.remove('on'); resolve(false); };
    });
  }

  /* ================= 音乐 ================= */
  const Music = {
    ctx: null, master: null, timer: null, next: 0, step: 0, playing: false,
    volume: 0.35, muted: false, t: 0,
    ensure: function () {
      if (this.ctx) return;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : this.volume;
      this.master.connect(this.ctx.destination);
    },
    tone: function (freq, at, dur, gain, type, detune) {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.value = freq;
      if (detune) osc.detune.value = detune;
      g.gain.setValueAtTime(0.0001, at);
      g.gain.linearRampToValueAtTime(gain, at + 0.07);
      g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
      osc.connect(g);
      g.connect(this.master);
      osc.start(at);
      osc.stop(at + dur + 0.1);
    },
    playStep: function (i, t) {
      const T = TRACKS[this.t] || TRACKS[0];
      if (i % 8 === 0) {
        const root = T.chords[Math.floor(i / 8) % 4];
        for (let k = 0; k < 4; k += 1) this.tone(root * Math.pow(2, [0, 4, 7, 11][k] / 12), t, 5.4, T.padGain, 'sine', -5);
        this.tone(root / 2, t, 2.6, T.padGain * 1.5, 'sine', 0);
      }
      if (i % 2 === 0) {
        const f = T.melody[(i / 2) % 16];
        this.tone(f, t, 1.15, T.leadGain, T.lead, 5);
        this.tone(f * 2, t, 0.9, 0.01, 'sine', 0);
      }
    },
    tick: function () {
      if (!this.ctx || !this.playing) return;
      while (this.next < this.ctx.currentTime + 1.2) {
        this.playStep(this.step, this.next);
        this.next += (TRACKS[this.t] || TRACKS[0]).step;
        this.step = (this.step + 1) % 32;
      }
    },
    play: function () {
      this.ensure();
      if (!this.ctx) { toast('这个浏览器放不出声音，换个试试'); return; }
      if (this.ctx.state === 'suspended') this.ctx.resume();
      if (this.master) this.master.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.05);
      this.playing = true;
      if (!this.timer) {
        this.next = this.ctx.currentTime + 0.15;
        this.step = 0;
        this.tick();
        this.timer = setInterval(function () { Music.tick(); }, 280);
      }
      syncMusic();
    },
    pause: function () {
      this.playing = false;
      clearInterval(this.timer);
      this.timer = null;
      syncMusic();
    },
    setTrack: function (i) {
      this.t = clamp(Number(i) || 0, 0, TRACKS.length - 1);
      state.settings.track = this.t;
      if (this.playing) { this.pause(); this.play(); }
      syncTrack();
      save();
      toast('换成「' + TRACKS[this.t].name + '」了');
    },
    setVolume: function (v) {
      this.volume = clamp(v, 0, 1);
      state.settings.musicVolume = this.volume;
      if (this.master && this.ctx) this.master.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.05);
      const slider = $('#vol');
      if (slider && document.activeElement !== slider) slider.value = String(Math.round(this.volume * 100));
      save();
    },
    setMuted: function (m) {
      this.muted = !!m;
      state.settings.musicMuted = this.muted;
      if (this.master && this.ctx) this.master.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.04);
      syncMusic();
      save();
    }
  };

  function syncMusic() {
    const play = $('#btnPlay');
    if (play) {
      play.setAttribute('aria-pressed', Music.playing ? 'true' : 'false');
      play.setAttribute('aria-label', Music.playing ? '暂停背景音乐' : '播放背景音乐');
      play.innerHTML = icon(Music.playing ? 'i-pause' : 'i-play');
    }
    const mute = $('#btnMute');
    if (mute) {
      mute.setAttribute('aria-pressed', Music.muted ? 'true' : 'false');
      mute.setAttribute('aria-label', Music.muted ? '取消静音' : '静音');
      mute.innerHTML = icon(Music.muted ? 'i-mute' : 'i-vol');
    }
    const slider = $('#vol');
    if (slider && document.activeElement !== slider) slider.value = String(Math.round(Music.volume * 100));
  }

  function syncTrack() {
    const T = TRACKS[Music.t] || TRACKS[0];
    const play = $('#btnPlay');
    if (play) play.title = '背景音乐：' + T.name;
    const box = $('#tracks');
    if (box) {
      Array.prototype.forEach.call(box.querySelectorAll('.tk'), function (b) {
        b.setAttribute('aria-checked', String(Number(b.dataset.key) === Music.t));
      });
    }
  }

  function renderSwatches() {
    const box = $('#swatches');
    if (!box) return;
    box.innerHTML = '';
    THEMES.forEach(function (t) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'sw';
      b.dataset.key = t.key;
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', String(state.settings.bg === t.key));
      b.setAttribute('aria-label', '背景：' + t.name);
      b.innerHTML = '<span class="sw__chip"><i class="sw__mini"></i></span><span class="sw__name"></span>';
      b.querySelector('.sw__name').textContent = t.name;
      b.addEventListener('click', function () { applyBg(t.key); });
      box.appendChild(b);
    });
  }

  function applyBg(key) {
    const hit = THEMES.filter(function (t) { return t.key === key; })[0] || THEMES[0];
    state.settings.bg = hit.key;
    document.documentElement.dataset.bg = hit.key;
    renderSwatches();
    save();
    toast('换成「' + hit.name + '」了');
  }

  function renderTracks() {
    const box = $('#tracks');
    if (!box) return;
    box.innerHTML = '';
    TRACKS.forEach(function (t, i) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'tk';
      b.dataset.key = String(i);
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', String(i === Music.t));
      b.innerHTML = '<span class="tk__name"></span><span class="tk__mood"></span><span class="tk__mark" aria-hidden="true">✓</span>';
      b.querySelector('.tk__name').textContent = t.name;
      b.querySelector('.tk__mood').textContent = t.mood;
      b.addEventListener('click', function () {
        if (i === Music.t && Music.playing) { syncTrack(); return; }
        Music.setTrack(i);
        if (!Music.playing) Music.play();
      });
      box.appendChild(b);
    });
    syncTrack();
  }

  /* ================= 挂件 ================= */
  function applyHash() {
    const isWidget = location.hash.indexOf('widget') >= 0;
    document.body.classList.toggle('is-widget', isWidget);
    if (isWidget) {
      document.title = (state.wall.name || '时光一角') + ' · 挂件';
      renderWidget();
    }
  }

  function renderWidget() {
    const stage = $('#widgetStage');
    if (!stage) return;
    if (widgetTimer) { clearInterval(widgetTimer); widgetTimer = null; }
    const list = state.items.filter(function (it) { return it.kind === 'photo' && srcOf(it); }).slice(0, 8);
    stage.innerHTML = '';
    $('#widgetFoot').textContent = (state.wall.name || '时光一角') + ' · 今天也在';
    if (!list.length) {
      const p = document.createElement('p');
      p.className = 'widgetview__empty';
      p.textContent = '这面墙还空着，先挂一张吧。';
      stage.appendChild(p);
      return;
    }
    const imgs = list.map(function (it, i) {
      const img = document.createElement('img');
      img.src = srcOf(it);
      img.alt = it.name || '照片';
      img.style.transform = 'rotate(' + [-1.6, 1.4, -1.1, 1.8][i % 4] + 'deg)';
      if (i === 0) img.classList.add('on');
      stage.appendChild(img);
      return img;
    });
    let index = 0;
    widgetTimer = setInterval(function () {
      imgs[index].classList.remove('on');
      index = (index + 1) % imgs.length;
      imgs[index].classList.add('on');
    }, 6000);
  }

  function openWidgetWindow() {
    const base = location.href.split('#')[0];
    const win = window.open(base + '#widget', 'photoWallWidget', 'width=360,height=420,menubar=no,toolbar=no,location=no,status=no');
    if (!win) { toast('浏览器挡住了小窗，允许弹出窗口再试'); return; }
    toast('小窗打开了，可固定到桌面');
  }

  /* ================= 提示 ================= */
  function lockScroll(on) { document.documentElement.classList.toggle('no-scroll', !!on); }

  function toast(msg) {
    const box = $('#toasts');
    if (!box) return;
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(function () { el.remove(); }, 2400);
  }

  /* ================= 事件 ================= */
  function bind() {
    const file = $('#file');
    $('#btnAdd').addEventListener('click', function () { file.click(); });
    file.addEventListener('change', function () {
      if (file.files && file.files.length) addFiles(file.files, { x: document.documentElement.clientWidth / 2, y: 120 });
      file.value = '';
    });

    $('#btnUndo').addEventListener('click', undo);
    $('#btnPlay').addEventListener('click', function () { if (Music.playing) Music.pause(); else Music.play(); });
    $('#btnMute').addEventListener('click', function () { Music.setMuted(!Music.muted); });
    $('#vol').addEventListener('input', function (e) { Music.setVolume(Number(e.target.value) / 100); });

    const name = $('#wallName');
    name.addEventListener('input', function () {
      state.wall.name = name.value.slice(0, 16);
      save();
      const foot = $('#widgetFoot');
      if (foot) foot.textContent = (state.wall.name || '时光一角') + ' · 今天也在';
    });
    name.addEventListener('blur', function () {
      if (!name.value.trim()) { state.wall.name = '时光一角'; name.value = '时光一角'; save(); }
    });

    $('#btnMore').addEventListener('click', function () {
      renderSwatches();
      renderTracks();
      $('#sheet').classList.add('on');
    });
    $('#sheetOk').addEventListener('click', function () { $('#sheet').classList.remove('on'); });
    $('#sheet').addEventListener('click', function (e) { if (e.target.id === 'sheet') $('#sheet').classList.remove('on'); });
    $('#btnNote').addEventListener('click', function () { $('#sheet').classList.remove('on'); addNote(); });
    $('#btnWidget').addEventListener('click', function () { $('#sheet').classList.remove('on'); openWidgetWindow(); });
    $('#btnMotion').addEventListener('click', function () {
      state.settings.reduceMotion = !state.settings.reduceMotion;
      document.documentElement.classList.toggle('reduce-motion', state.settings.reduceMotion);
      save();
      toast(state.settings.reduceMotion ? '动效关掉了' : '动效回来了');
    });
    $('#btnReset').addEventListener('click', function () {
      $('#sheet').classList.remove('on');
      ask('恢复示例墙？', '现在的照片和便签会被换掉，写过的话也会消失。', '恢复示例').then(function (ok) {
        if (!ok) return;
        state = seed();
        urlCacheReset();
        persistNow();
        renderDrawerReset();
        render();
        toast('示例墙回来了');
      });
    });

    $('#btnClear').addEventListener('click', function () {
      $('#sheet').classList.remove('on');
      if (!state.items.length) { toast('墙上已经空了'); return; }
      ask('清空这面墙？', '照片和便签会先放进垃圾桶，随时都能捡回来。', '清空').then(function (ok) {
        if (!ok) return;
        const before = snap();
        state.items.forEach(function (it) { it.deletedAt = new Date().toISOString(); state.trash.unshift(it); });
        state.items = [];
        albumStore().forEach(function (a) { a.ids = []; });
        pushHistory(before);
        save();
        render();
        renderTrash();
        renderAlbumGrid();
        toast('墙面清空了，东西都在垃圾桶里');
      });
    });

    $('#tourClose').addEventListener('click', function () { tourClose(); });
    $('#tourFab').addEventListener('click', function () { tourOpen(); });
    $('#btnTourOpen').addEventListener('click', function () {
      $('#sheet').classList.remove('on');
      tourOpen();
    });
    Array.prototype.forEach.call(document.querySelectorAll('#tour [data-tour]'), function (b) {
      b.addEventListener('click', function () { tourGo(b.dataset.tour); });
    });
    $('#btnTrash').addEventListener('click', function () {
      $('#sheet').classList.remove('on');
      openTrash();
    });
    $('#trashPill').addEventListener('click', openTrash);
    $('#trashClose').addEventListener('click', closeTrash);
    $('#trashEmptyBtn').addEventListener('click', emptyTrash);
    $('#trash').addEventListener('click', function (e) { if (e.target.id === 'trash') closeTrash(); });

    $('#btnAlbums').addEventListener('click', function () {
      $('#sheet').classList.remove('on');
      openAlbums();
    });
    $('#albumsClose').addEventListener('click', closeAlbums);
    $('#albums').addEventListener('click', function (e) { if (e.target.id === 'albums') closeAlbums(); });
    $('#albumNew').addEventListener('click', newAlbum);
    $('#albumDone').addEventListener('click', closeAlbumEdit);
    $('#albumEdit').addEventListener('click', function (e) { if (e.target.id === 'albumEdit') closeAlbumEdit(); });
    $('#albumDelete').addEventListener('click', function () { removeAlbum(editAlbumId); });
    $('#albumName').addEventListener('input', function (e) {
      const a = albumById(editAlbumId);
      if (!a) return;
      a.name = e.target.value.slice(0, 14);
      save();
    });

    $('#readerBack').addEventListener('click', closeAlbumReader);
    $('#readerPrev').addEventListener('click', function () { turnPage(-1); });
    $('#readerNext').addEventListener('click', function () { turnPage(1); });
    $('#readerSave').addEventListener('click', function () { if (reader) downloadAlbum(reader.id); });
    $('#readerSound').addEventListener('click', function () {
      state.settings.pageSoundOff = !state.settings.pageSoundOff;
      save();
      syncSoundBtn();
      if (!state.settings.pageSoundOff) AlbumSound.rustle(0.8);
    });
    window.addEventListener('resize', function () {
      if (!reader) return;
      const per = readerPer();
      if (per === reader.per) return;
      reader.per = per;
      const total = readerTotal();
      reader.start = Math.max(0, Math.min(Math.floor(reader.start / per) * per, total - per));
      renderSpread();
    });
    (function () {
      const stage = $('#readerStage');
      let sx = 0, sy = 0, tracking = false;
      stage.addEventListener('pointerdown', function (e) {
        if (e.pointerType === 'mouse') return;
        tracking = true;
        sx = e.clientX;
        sy = e.clientY;
      });
      stage.addEventListener('pointerup', function (e) {
        if (!tracking) return;
        tracking = false;
        const dx = e.clientX - sx;
        const dy = e.clientY - sy;
        if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.3) turnPage(dx < 0 ? 1 : -1);
      });
      stage.addEventListener('pointercancel', function () { tracking = false; });
    }());

    $('#murmurClose').addEventListener('click', closeMurmur);
    $('#murmurOk').addEventListener('click', closeMurmur);
    $('#murmur').addEventListener('click', function (e) { if (e.target.id === 'murmur') closeMurmur(); });
    $('#murmurDel').addEventListener('click', function () {
      const it = state.items.filter(function (x) { return x.id === openItemId; })[0];
      if (!it) return;
      const isNote = it.kind === 'note';
      ask(isNote ? '把这张便签放进垃圾桶？' : '把这张照片放进垃圾桶？', '会先放进垃圾桶，之后想找还能放回来。', isNote ? '放进垃圾桶' : '放进垃圾桶').then(function (ok) {
        if (!ok) return;
        removeItem(it);
        openItemId = null;
        $('#murmur').classList.remove('on');
        lockScroll(false);
      });
    });

    document.addEventListener('keydown', function (e) {
      if ($('#reader').classList.contains('on')) {
        if (e.key === 'Escape') { closeAlbumReader(); return; }
        if (e.key === 'ArrowRight') { e.preventDefault(); turnPage(1); return; }
        if (e.key === 'ArrowLeft') { e.preventDefault(); turnPage(-1); return; }
        return;
      }
      if ($('#albumEdit').classList.contains('on') && e.key === 'Escape') { closeAlbumEdit(); return; }
      if ($('#albums').classList.contains('on') && e.key === 'Escape') { closeAlbums(); return; }
      const box = $('#murmur');
      if (e.key === 'Escape') {
        if ($('#trash').classList.contains('on')) { closeTrash(); return; }
        if (box.classList.contains('on')) { closeMurmur(); return; }
        if ($('#sheet').classList.contains('on')) { $('#sheet').classList.remove('on'); return; }
        if ($('#confirm') && $('#confirm').classList.contains('on')) $('#confirm').classList.remove('on');
        return;
      }
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); }
    });

    let depth = 0;
    window.addEventListener('dragenter', function (e) {
      if (!e.dataTransfer || Array.prototype.indexOf.call(e.dataTransfer.types, 'Files') < 0) return;
      depth += 1;
      $('#dropmask').classList.add('on');
    });
    window.addEventListener('dragleave', function (e) {
      if (!e.dataTransfer || Array.prototype.indexOf.call(e.dataTransfer.types, 'Files') < 0) return;
      depth = Math.max(0, depth - 1);
      if (!depth) $('#dropmask').classList.remove('on');
    });
    window.addEventListener('dragover', function (e) {
      if (e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types, 'Files') >= 0) e.preventDefault();
    });
    window.addEventListener('drop', function (e) {
      if (!e.dataTransfer || Array.prototype.indexOf.call(e.dataTransfer.types, 'Files') < 0) return;
      e.preventDefault();
      depth = 0;
      $('#dropmask').classList.remove('on');
      addFiles(e.dataTransfer.files, { x: e.clientX, y: e.clientY + window.scrollY });
    });

    let resizeTimer = null;
    window.addEventListener('resize', function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () {
        if (fitItems()) save();
        render();
      }, 150);
    });

    window.addEventListener('hashchange', applyHash);
    window.addEventListener('storage', function (e) {
      if (e.key !== LS_KEY) return;
      const next = safeParse(e.newValue);
      if (!next) return;
      state = normalize(next);
      urlCacheReset();
      loadUrls().then(render);
    });
    window.addEventListener('beforeunload', persistNow);
  }

  function urlCacheReset() {
    Object.keys(urlCache).forEach(function (k) {
      URL.revokeObjectURL(urlCache[k]);
      delete urlCache[k];
    });
  }
  function renderDrawerReset() {
    const slider = $('#vol');
    if (slider) slider.value = String(Math.round(Music.volume * 100));
    topZ = state.items.reduce(function (m, it) { return Math.max(m, it.z || 1); }, 1);
  }

  function ensureConfirm() {
    const box = document.createElement('div');
    box.className = 'sheet';
    box.id = 'confirm';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.innerHTML =
      '<div class="sheet__card">' +
        '<h2 class="sheet__title" id="cfTitle"></h2>' +
        '<p class="sheet__text" id="cfText"></p>' +
        '<div class="sheet__row">' +
          '<span class="grow"></span>' +
          '<button class="btn btn--ghost btn--sm" id="cfNo" type="button">再想想</button>' +
          '<button class="btn btn--danger btn--sm" id="cfYes" type="button"></button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(box);
    box.addEventListener('click', function (e) { if (e.target.id === 'confirm') box.classList.remove('on'); });
  }

  /* ================= 导出海报 ================= */
  function loadImg(url) {
    return new Promise(function (res) {
      if (!url) { res(null); return; }
      const img = new Image();
      let done = false;
      const fin = function (v) { if (!done) { done = true; res(v); } };
      if (/^https?:/i.test(url)) img.crossOrigin = 'anonymous';
      img.onload = function () { fin(img); };
      img.onerror = function () { fin(null); };
      setTimeout(function () { fin(null); }, 4000);
      img.src = url;
    });
  }
  function rr(ctx, x, y, w, h, r) {
    const q = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + q, y);
    ctx.arcTo(x + w, y, x + w, y + h, q);
    ctx.arcTo(x + w, y + h, x, y + h, q);
    ctx.arcTo(x, y + h, x, y, q);
    ctx.arcTo(x, y, x + w, y, q);
    ctx.closePath();
  }
  function fitText(ctx, text, maxW) {
    let t = String(text || '');
    if (ctx.measureText(t).width <= maxW) return t;
    while (t.length > 1 && ctx.measureText(t + '…').width > maxW) t = t.slice(0, -1);
    return t + '…';
  }
  function wrapText(ctx, text, maxW, maxLines) {
    const out = [];
    String(text || '').split(/\n/).forEach(function (para) {
      let line = '';
      for (let i = 0; i < para.length; i++) {
        const ch = para[i];
        if (line && ctx.measureText(line + ch).width > maxW) { out.push(line); line = ch; }
        else line += ch;
      }
      out.push(line);
    });
    if (out.length > maxLines) {
      const cut = out.slice(0, maxLines);
      cut[maxLines - 1] = fitText(ctx, cut[maxLines - 1] + '…', maxW);
      return cut;
    }
    return out;
  }
  function drawCover(ctx, img, x, y, w, h) {
    const s = Math.max(w / img.naturalWidth, h / img.naturalHeight);
    const dw = img.naturalWidth * s, dh = img.naturalHeight * s;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
    ctx.restore();
  }

  async function exportPoster() {
    const btn = $('#btnExport');
    const items = state.items.slice().sort(function (a, b) { return (a.z || 0) - (b.z || 0); });
    if (!items.length) { toast('墙上还空着，先挂一张照片吧'); return; }
    if (btn) { btn.disabled = true; btn.setAttribute('aria-busy', 'true'); }
    toast('正在合成海报…');
    try {
      if (document.fonts && document.fonts.ready) {
        try {
          await Promise.race([document.fonts.ready, new Promise(function (r) { setTimeout(r, 1200); })]);
        } catch (e) { /* 字体加载失败就用系统字体 */ }
      }

      const cs = getComputedStyle(document.documentElement);
      const handFont = cs.getPropertyValue('--hand').trim() || 'STKaiti, KaiTi, serif';
      const serifFont = cs.getPropertyValue('--serif').trim() || 'Georgia, serif';
      const cWallTop = cs.getPropertyValue('--wall-top').trim() || '#F1E1CC';
      const cWall = cs.getPropertyValue('--wall').trim() || '#EAD6BC';
      const cWallDeep = cs.getPropertyValue('--wall-deep').trim() || '#DDC3A2';
      const cDotA = cs.getPropertyValue('--dot-a').trim() || 'rgba(255,255,255,.42)';
      const cDotB = cs.getPropertyValue('--dot-b').trim() || 'rgba(150,110,75,.12)';

      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      items.forEach(function (it) {
        const a = (it.rot || 0) * Math.PI / 180;
        const hw = it.w / 2, hh = it.h / 2;
        const cx = it.x + hw, cy = it.y + hh;
        [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].forEach(function (p) {
          const px = cx + p[0] * Math.cos(a) - p[1] * Math.sin(a);
          const py = cy + p[0] * Math.sin(a) + p[1] * Math.cos(a);
          minX = Math.min(minX, px); maxX = Math.max(maxX, px);
          minY = Math.min(minY, py); maxY = Math.max(maxY, py);
        });
      });

      const padX = 130, padTop = 230, padBot = 150;
      const W = Math.round(maxX - minX + padX * 2);
      const H = Math.round(maxY - minY + padTop + padBot);
      let scale = 2;
      const maxSide = 4200;
      scale = Math.max(1, Math.min(scale, maxSide / Math.max(W, H)));

      const cv = document.createElement('canvas');
      cv.width = Math.round(W * scale);
      cv.height = Math.round(H * scale);
      const ctx = cv.getContext('2d');
      if (!ctx) throw new Error('no-canvas');
      ctx.scale(scale, scale);

      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, cWallTop);
      g.addColorStop(0.55, cWall);
      g.addColorStop(1, cWallDeep);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);

      let seed = 20261118;
      const rnd = function () { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
      for (let y = 10; y < H; y += 16) {
        for (let x = 10; x < W; x += 16) {
          const r = rnd();
          ctx.fillStyle = r > 0.62 ? cDotA : cDotB;
          ctx.globalAlpha = 0.35 + r * 0.45;
          ctx.fillRect(x + rnd() * 8, y + rnd() * 8, 1.4 + rnd() * 1.4, 1.4 + rnd() * 1.4);
        }
      }
      ctx.globalAlpha = 1;

      const vg = ctx.createRadialGradient(W / 2, H * 0.42, Math.min(W, H) * 0.25, W / 2, H / 2, Math.max(W, H) * 0.78);
      vg.addColorStop(0, 'rgba(255,244,224,.22)');
      vg.addColorStop(0.62, 'rgba(255,244,224,0)');
      vg.addColorStop(1, 'rgba(112,74,44,.16)');
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, W, H);

      const photos = items.filter(function (it) { return it.kind !== 'note'; });
      const notes = items.filter(function (it) { return it.kind === 'note'; });
      const imgs = await Promise.all(photos.map(function (it) { return loadImg(srcOf(it)); }));
      const imgMap = {};
      photos.forEach(function (it, i) { imgMap[it.id] = imgs[i]; });

      const ox = padX - minX, oy = padTop - minY;
      items.forEach(function (it) {
        const cx = ox + it.x + it.w / 2;
        const cy = oy + it.y + it.h / 2;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate((it.rot || 0) * Math.PI / 180);
        const x = -it.w / 2, y = -it.h / 2;

        ctx.shadowColor = 'rgba(58,38,24,.26)';
        ctx.shadowBlur = 24;
        ctx.shadowOffsetY = 11;

        if (it.kind === 'note') {
          ctx.fillStyle = '#F7E1C6';
          rr(ctx, x, y, it.w, it.h, 2);
          ctx.fill();
          ctx.shadowColor = 'transparent';
          const pad = 14;
          ctx.fillStyle = '#6B4A32';
          ctx.font = '18px ' + handFont;
          ctx.textBaseline = 'top';
          const lh = 18 * 1.36;
          const maxLines = Math.max(1, Math.floor((it.h - pad - 10) / lh));
          wrapText(ctx, it.text || '写一句吧', it.w - pad * 2, maxLines).forEach(function (ln, k) {
            ctx.fillText(ln, x + pad, y + pad + k * lh);
          });
        } else {
          ctx.fillStyle = '#FFFBF3';
          rr(ctx, x, y, it.w, it.h, 2);
          ctx.fill();
          ctx.shadowColor = 'transparent';

          const pad = 9, capH = 32;
          const bx = x + pad, by = y + pad;
          const bw = it.w - pad * 2, bh = it.h - pad - capH - 6;
          const img = imgMap[it.id];
          if (img) {
            drawCover(ctx, img, bx, by, bw, bh);
          } else {
            ctx.fillStyle = '#E7DCCB';
            ctx.fillRect(bx, by, bw, bh);
            ctx.fillStyle = 'rgba(107,85,68,.7)';
            ctx.font = '13px ' + serifFont;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(fitText(ctx, it.name || '照片', bw - 16), bx + bw / 2, by + bh / 2);
            ctx.textAlign = 'left';
          }
          ctx.fillStyle = 'rgba(90,60,38,.16)';
          ctx.fillRect(bx, by + bh, bw, 1);

          const cyCap = y + it.h - 6 - capH / 2;
          ctx.font = '15px ' + handFont;
          ctx.fillStyle = '#6B5544';
          ctx.textBaseline = 'middle';
          let tx = bx + 3;
          if (it.murmur) {
            ctx.fillStyle = '#C98B5E';
            ctx.beginPath();
            ctx.arc(bx + 6, cyCap, 3, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#6B5544';
            tx = bx + 15;
          }
          const label = it.murmur ? it.murmur : ([fmtDate(it.date), it.place].filter(Boolean).join(' · ') || '点开看看');
          ctx.fillText(fitText(ctx, label, bw - (tx - bx) - 4), tx, cyCap);
        }
        ctx.restore();
      });

      ctx.save();
      ctx.textBaseline = 'alphabetic';
      const name = ($('#wallName') && $('#wallName').value.trim()) || state.wall.name || '时光一角';
      ctx.fillStyle = '#5B3D28';
      ctx.font = '54px ' + handFont;
      ctx.fillText(fitText(ctx, name, W - padX * 2 - 220), padX, padTop - 128);
      ctx.fillStyle = 'rgba(90,60,38,.18)';
      ctx.fillRect(padX, padTop - 104, 84, 1.5);
      ctx.fillStyle = '#7D6657';
      ctx.font = '15px ' + serifFont;
      ctx.fillText('照片 ' + photos.length + ' 张 · 便签 ' + notes.length + ' 张', padX, padTop - 76);

      const now = new Date();
      const stamp = now.getFullYear() + '.' + String(now.getMonth() + 1).padStart(2, '0') + '.' + String(now.getDate()).padStart(2, '0');
      ctx.textAlign = 'right';
      ctx.fillStyle = '#7D6657';
      ctx.font = '15px ' + serifFont;
      ctx.fillText(stamp, W - padX, padTop - 76);
      ctx.textAlign = 'left';

      ctx.fillStyle = 'rgba(90,60,38,.5)';
      ctx.font = '15px ' + handFont;
      ctx.fillText((state.wall.name || '时光一角') + ' · 把日子挂起来', padX, H - 82);
      ctx.textAlign = 'right';
      ctx.fillText(String(photos.length + notes.length) + ' 件小事', W - padX, H - 82);
      ctx.textAlign = 'left';

      ctx.strokeStyle = 'rgba(90,60,38,.2)';
      ctx.lineWidth = 1;
      ctx.strokeRect(26.5, 26.5, W - 53, H - 53);
      ctx.restore();

      const blob = await new Promise(function (res) { cv.toBlob(function (b) { res(b); }, 'image/png'); });
      if (!blob) throw new Error('no-blob');
      const file = (state.wall.name || '照片墙').replace(/[\\/:*?"<>|]/g, '') + '-' + stamp.replace(/\./g, '') + '.png';
      const href = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = href;
      a.download = file;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(href); }, 6000);
      toast('海报已经存进下载了');
    } catch (err) {
      toast('海报没合成出来，换掉那几张网络照片再试试');
    } finally {
      if (btn) { btn.disabled = false; btn.removeAttribute('aria-busy'); }
    }
  }

  const exportBtn = $('#btnExport');
  if (exportBtn) exportBtn.addEventListener('click', function () { if (!exportBtn.disabled) exportPoster(); });

  /* ================= 相册集 ================= */
  const AlbumSound = {
    ac: null,
    init: function () {
      if (!this.ac) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        try { this.ac = new AC(); } catch (e) { return null; }
      }
      if (this.ac.state === 'suspended') { try { this.ac.resume(); } catch (e) { /* 忽略 */ } }
      return this.ac;
    },
    burst: function (ac, at, dur, f1, f2, amp) {
      const buffer = ac.createBuffer(1, Math.ceil(ac.sampleRate * dur), ac.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        const p = i / data.length;
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - p, 1.7);
      }
      const src = ac.createBufferSource();
      src.buffer = buffer;
      const bp = ac.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 0.7;
      bp.frequency.setValueAtTime(f1, at);
      bp.frequency.exponentialRampToValueAtTime(f2, at + dur);
      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(amp, at + Math.min(0.05, dur * 0.3));
      g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
      src.connect(bp);
      bp.connect(g);
      g.connect(ac.destination);
      src.start(at);
      src.stop(at + dur + 0.02);
    },
    rustle: function (power) {
      if (state.settings && state.settings.pageSoundOff) return;
      const ac = this.init();
      if (!ac) return;
      const t = ac.currentTime + 0.01;
      const p = typeof power === 'number' ? power : 1;
      this.burst(ac, t, 0.34, 1700, 460, 0.19 * p);
      this.burst(ac, t + 0.11, 0.24, 2700, 900, 0.1 * p);
    }
  };

  function albumStore() {
    if (!Array.isArray(state.albums)) state.albums = [];
    return state.albums;
  }
  function albumById(id) {
    return albumStore().filter(function (a) { return a && a.id === id; })[0] || null;
  }
  function albumPhotos(a) {
    const ids = (a && a.ids) || [];
    return ids.map(function (id) {
      return state.items.filter(function (x) { return x.id === id; })[0];
    }).filter(Boolean);
  }
  function albumCoverSrc(a) {
    const p = albumPhotos(a)[0];
    return p ? srcOf(p) : '';
  }
  function stripFromAlbums(id) {
    let changed = false;
    albumStore().forEach(function (a) {
      const i = (a.ids || []).indexOf(id);
      if (i >= 0) { a.ids.splice(i, 1); changed = true; }
    });
    if (changed) { save(); renderAlbumGrid(); updateAlbums(); }
  }

  function updateAlbums() {
    const n = albumStore().length;
    Array.prototype.forEach.call(document.querySelectorAll('[data-album-count]'), function (el) {
      el.textContent = String(n);
    });
  }

  function renderAlbumGrid() {
    const grid = $('#albumGrid');
    if (!grid) return;
    grid.innerHTML = '';
    const list = albumStore();
    const empty = $('#albumEmpty');
    if (empty) empty.classList.toggle('is-hidden', list.length > 0);
    list.forEach(function (a) {
      const photos = albumPhotos(a);
      const card = document.createElement('div');
      card.className = 'acard';
      const fig = document.createElement('div');
      fig.className = 'acard__fig' + (photos.length ? '' : ' acard__fig--empty');
      const src = albumCoverSrc(a);
      if (src) {
        const img = document.createElement('img');
        img.src = src;
        img.alt = (a.name || '相册') + '封面';
        fig.appendChild(img);
      } else {
        fig.textContent = '还没装照片';
      }
      const name = document.createElement('div');
      name.className = 'acard__name';
      name.textContent = a.name || '没起名字';
      const meta = document.createElement('div');
      meta.className = 'acard__meta';
      meta.textContent = photos.length ? (photos.length + ' 张' + (photos[0].date ? ' · ' + fmtDate(photos[0].date) : '')) : '空的';
      const acts = document.createElement('div');
      acts.className = 'acard__acts';
      const openBtn = document.createElement('button');
      openBtn.type = 'button';
      openBtn.className = 'btn btn--ghost btn--sm';
      openBtn.textContent = '翻开';
      openBtn.addEventListener('click', function () {
        if (!photos.length) { toast('这本还是空的，先挑几张照片'); return; }
        closeAlbums();
        openAlbumReader(a.id);
      });
      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'btn btn--ghost btn--sm';
      editBtn.textContent = '装照片';
      editBtn.addEventListener('click', function () { openAlbumEdit(a.id); });
      acts.appendChild(openBtn);
      acts.appendChild(editBtn);
      card.appendChild(fig);
      card.appendChild(name);
      card.appendChild(meta);
      card.appendChild(acts);
      grid.appendChild(card);
    });
  }

  function openAlbums() {
    renderAlbumGrid();
    updateAlbums();
    $('#albums').classList.add('on');
    lockScroll(true);
  }
  function closeAlbums() {
    $('#albums').classList.remove('on');
    if (!$('#albumEdit').classList.contains('on')) lockScroll(false);
  }

  let editAlbumId = null;
  function newAlbum() {
    const a = { id: uid('a'), name: '我的相册', ids: [], created: new Date().toISOString() };
    albumStore().push(a);
    save();
    updateAlbums();
    openAlbumEdit(a.id);
  }
  function openAlbumEdit(id) {
    const a = albumById(id);
    if (!a) return;
    editAlbumId = id;
    $('#albumName').value = a.name || '';
    renderAlbumPick();
    $('#albumEdit').classList.add('on');
  }
  function closeAlbumEdit() {
    const a = albumById(editAlbumId);
    if (a && !(a.name || '').trim()) a.name = '我的相册';
    $('#albumEdit').classList.remove('on');
    editAlbumId = null;
    save();
    renderAlbumGrid();
    updateAlbums();
    if (!$('#albums').classList.contains('on')) lockScroll(false);
  }
  function removeAlbum(id) {
    const a = albumById(id);
    if (!a) return;
    ask('删掉这本相册？', '照片还留在墙上，只是这一本不在了。', '删掉相册').then(function (ok) {
      if (!ok) return;
      state.albums = albumStore().filter(function (x) { return x.id !== id; });
      save();
      closeAlbumEdit();
      toast('相册删掉了');
    });
  }
  function renderAlbumPick() {
    const a = albumById(editAlbumId);
    const box = $('#albumPick');
    if (!box || !a) return;
    box.innerHTML = '';
    const photos = state.items.filter(function (x) { return x.kind === 'photo'; });
    if (!photos.length) {
      const p = document.createElement('p');
      p.className = 'apick__empty';
      p.textContent = '墙上还没有照片，先去挂几张吧。';
      box.appendChild(p);
      return;
    }
    photos.forEach(function (it) {
      const on = a.ids.indexOf(it.id) >= 0;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'apick__b' + (on ? ' on' : '');
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.setAttribute('aria-label', (it.name || '照片') + (on ? '，已收进相册' : '，未收进相册'));
      const src = srcOf(it);
      if (src) {
        const img = document.createElement('img');
        img.src = src;
        img.alt = '';
        b.appendChild(img);
      }
      b.addEventListener('click', function () {
        const i = a.ids.indexOf(it.id);
        if (i >= 0) a.ids.splice(i, 1); else a.ids.push(it.id);
        b.classList.toggle('on', i < 0);
        b.setAttribute('aria-pressed', i < 0 ? 'true' : 'false');
        save();
        updateAlbums();
      });
      box.appendChild(b);
    });
  }

  /* ---------- 翻书阅读 ---------- */
  let reader = null;
  function readerPer() {
    return window.matchMedia('(min-width: 768px)').matches ? 2 : 1;
  }
  function readerTotal() { return reader ? reader.photos.length + 1 : 0; }
  function syncSoundBtn() {
    const on = !(state.settings && state.settings.pageSoundOff);
    const btn = $('#readerSound');
    if (!btn) return;
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    const txt = $('#readerSoundTxt');
    if (txt) txt.textContent = on ? '音效开' : '音效关';
  }
  function openAlbumReader(id) {
    const a = albumById(id);
    if (!a) return;
    const photos = albumPhotos(a);
    if (!photos.length) { toast('这本相册还是空的'); return; }
    reader = { id: id, photos: photos, per: readerPer(), start: 0, busy: false };
    $('#readerTitle').textContent = a.name || '相册';
    $('#reader').classList.add('on');
    lockScroll(true);
    syncSoundBtn();
    const leaf = $('#leaf');
    leaf.style.transition = 'none';
    leaf.style.transform = 'rotateY(0deg)';
    leaf.classList.add('is-hidden');
    leaf.classList.remove('turning');
    renderSpread();
  }
  function closeAlbumReader() {
    const box = $('#reader');
    if (!box.classList.contains('on')) return;
    box.classList.remove('on');
    const leaf = $('#leaf');
    leaf.style.transition = 'none';
    leaf.style.transform = 'rotateY(0deg)';
    leaf.classList.add('is-hidden');
    leaf.classList.remove('turning');
    reader = null;
    lockScroll(false);
  }
  function renderCoverFace(node) {
    const a = albumById(reader.id);
    node.classList.add('pageface--cover');
    node.insertAdjacentHTML('afterbegin',
      '<svg class="pageface__doodle pageface__doodle--a" width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.6l2.4 4.9 5.4.8-3.9 3.8.9 5.4-4.8-2.6-4.8 2.6.9-5.4L4.2 9.3l5.4-.8z"></path></svg>' +
      '<svg class="pageface__doodle pageface__doodle--b" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><path d="M4 18c3-7 5-9 8-9s5 2 8 9"></path><path d="M8 12.4c1.2-2.4 2.4-3.6 4-3.6s2.8 1.2 4 3.6"></path></svg>');
    const title = document.createElement('div');
    title.className = 'pageface__coverTitle';
    title.textContent = (a && a.name) || '相册';
    const badge = document.createElement('div');
    badge.className = 'pageface__badge';
    badge.textContent = reader.photos.length + ' 张';
    const sub = document.createElement('div');
    sub.className = 'pageface__coverSub';
    sub.textContent = '翻开看看';
    node.appendChild(title);
    node.appendChild(badge);
    node.appendChild(sub);
  }
  function renderPageFace(node, idx) {
    if (!node || !reader) return;
    node.className = 'pageface';
    node.innerHTML = '';
    const total = readerTotal();
    if (idx < 0 || idx >= total) {
      node.classList.add('pageface--blank');
      const f = document.createElement('div');
      f.className = 'pageface__foot';
      f.textContent = '·';
      node.appendChild(f);
      return;
    }
    if (idx === 0) { renderCoverFace(node); return; }
    const it = reader.photos[idx - 1];
    const top = document.createElement('div');
    top.className = 'pageface__top';
    const left = document.createElement('span');
    left.textContent = [fmtDate(it.date), it.place].filter(Boolean).join(' · ') || '某一天';
    const right = document.createElement('span');
    right.textContent = it.name || '照片';
    top.appendChild(left);
    top.appendChild(right);

    const box = document.createElement('div');
    box.className = 'pageface__photo';
    const tape = document.createElement('div');
    tape.className = 'pageface__tape';
    box.appendChild(tape);
    const src = srcOf(it);
    if (src) {
      const img = document.createElement('img');
      img.src = src;
      img.alt = it.name || '照片';
      box.appendChild(img);
    } else {
      box.classList.add('pageface__photo--empty');
      box.textContent = '这张照片没找到';
    }
    const cap = document.createElement('p');
    cap.className = 'pageface__cap' + (it.murmur ? '' : ' pageface__cap--muted');
    cap.textContent = it.murmur || '这一页只放照片，什么也不说。';
    const foot = document.createElement('div');
    foot.className = 'pageface__foot';
    foot.textContent = '第 ' + idx + ' 页';

    node.appendChild(top);
    node.appendChild(box);
    node.appendChild(cap);
    node.appendChild(foot);
  }
  function updatePager() {
    if (!reader) return;
    const total = readerTotal();
    const s = reader.start;
    const end = Math.min(s + reader.per, total);
    $('#readerPager').textContent = reader.per === 2 ? (s + 1) + '–' + end + ' / ' + total : (s + 1) + ' / ' + total;
    $('#readerPrev').disabled = s <= 0;
    $('#readerNext').disabled = s + reader.per >= total;
  }
  function renderSpread() {
    if (!reader) return;
    renderPageFace($('#faceL'), reader.per === 2 ? reader.start : -1);
    renderPageFace($('#faceR'), reader.per === 2 ? reader.start + 1 : reader.start);
    updatePager();
  }
  function turnPage(dir) {
    if (!reader || reader.busy) return;
    const total = readerTotal();
    const per = reader.per;
    const start = reader.start;
    const next = dir > 0 ? start + per : start - per;
    if (next < 0 || next >= total) return;
    reader.busy = true;
    AlbumSound.rustle(1);
    setTimeout(function () { AlbumSound.rustle(0.6); }, 230);

    const leaf = $('#leaf');
    const front = $('#leafFront');
    const back = $('#leafBack');
    const move = 'transform .72s cubic-bezier(.33,.05,.32,1)';
    leaf.classList.remove('is-hidden', 'turning');
    leaf.style.transition = 'none';
    leaf.style.transform = 'rotateY(' + (dir > 0 ? '0deg' : '-180deg') + ')';
    void leaf.offsetWidth;

    if (per === 2) {
      if (dir > 0) {
        renderPageFace(front, start + 1 <= total - 1 ? start + 1 : -1);
        renderPageFace(back, next);
        renderPageFace($('#faceR'), next + 1 <= total - 1 ? next + 1 : -1);
      } else {
        renderPageFace(front, next + 1 <= total - 1 ? next + 1 : -1);
        renderPageFace(back, start);
        renderPageFace($('#faceL'), next);
      }
    } else {
      if (dir > 0) {
        renderPageFace(front, start);
        renderPageFace($('#faceR'), next);
        renderPageFace(back, -1);
      } else {
        renderPageFace(front, next);
        renderPageFace($('#faceR'), next);
        renderPageFace(back, -1);
      }
    }

    leaf.classList.add('turning');
    leaf.style.transition = move;
    leaf.style.transform = 'rotateY(' + (dir > 0 ? '-180deg' : '0deg') + ')';

    setTimeout(function () {
      if (!reader) return;
      leaf.style.transition = 'none';
      leaf.style.transform = 'rotateY(0deg)';
      leaf.classList.add('is-hidden');
      leaf.classList.remove('turning');
      reader.start = next;
      renderSpread();
      reader.busy = false;
    }, 740);
  }

  /* ---------- 整本下载 ---------- */
  function crcTable() {
    if (crcTable.t) return crcTable.t;
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      t[n] = c >>> 0;
    }
    crcTable.t = t;
    return t;
  }
  function crc32(u8) {
    const t = crcTable();
    let crc = 0xFFFFFFFF;
    for (let i = 0; i < u8.length; i++) crc = (crc >>> 8) ^ t[(crc ^ u8[i]) & 0xFF];
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }
  function zipStore(files) {
    const enc = new TextEncoder();
    const parts = [];
    const central = [];
    let offset = 0;
    const now = new Date();
    const dosTime = ((now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1)) & 0xFFFF;
    const dosDate = (((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate()) & 0xFFFF;
    files.forEach(function (f) {
      const nameBytes = enc.encode(f.name);
      const crc = crc32(f.data);
      const size = f.data.length;
      const lh = new DataView(new ArrayBuffer(30));
      lh.setUint32(0, 0x04034b50, true);
      lh.setUint16(4, 20, true);
      lh.setUint16(6, 0x0800, true);
      lh.setUint16(8, 0, true);
      lh.setUint16(10, dosTime, true);
      lh.setUint16(12, dosDate, true);
      lh.setUint32(14, crc, true);
      lh.setUint32(18, size, true);
      lh.setUint32(22, size, true);
      lh.setUint16(26, nameBytes.length, true);
      lh.setUint16(28, 0, true);
      parts.push(new Uint8Array(lh.buffer), nameBytes, f.data);

      const ch = new DataView(new ArrayBuffer(46));
      ch.setUint32(0, 0x02014b50, true);
      ch.setUint16(4, 20, true);
      ch.setUint16(6, 20, true);
      ch.setUint16(8, 0x0800, true);
      ch.setUint16(10, 0, true);
      ch.setUint16(12, dosTime, true);
      ch.setUint16(14, dosDate, true);
      ch.setUint32(16, crc, true);
      ch.setUint32(20, size, true);
      ch.setUint32(24, size, true);
      ch.setUint16(28, nameBytes.length, true);
      ch.setUint16(30, 0, true);
      ch.setUint16(32, 0, true);
      ch.setUint16(34, 0, true);
      ch.setUint16(36, 0, true);
      ch.setUint32(38, 0, true);
      ch.setUint32(42, offset, true);
      central.push(new Uint8Array(ch.buffer), nameBytes);
      offset += 30 + nameBytes.length + size;
    });
    const cdSize = central.reduce(function (n, b) { return n + b.length; }, 0);
    const eo = new DataView(new ArrayBuffer(22));
    eo.setUint32(0, 0x06054b50, true);
    eo.setUint16(8, files.length, true);
    eo.setUint16(10, files.length, true);
    eo.setUint32(12, cdSize, true);
    eo.setUint32(16, offset, true);
    return new Blob(parts.concat(central, [new Uint8Array(eo.buffer)]), { type: 'application/zip' });
  }

  async function albumPageCanvas(a, photos, idx, imgMap) {
    await Promise.race([
      document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve(),
      new Promise(function (r) { setTimeout(r, 1200); })
    ]);
    const cs = getComputedStyle(document.documentElement);
    const handFont = cs.getPropertyValue('--hand').trim() || 'STKaiti, KaiTi, serif';
    const serifFont = cs.getPropertyValue('--serif').trim() || 'Georgia, serif';
    const W = 1240;
    const H = 1650;
    const cv = document.createElement('canvas');
    cv.width = W;
    cv.height = H;
    const ctx = cv.getContext('2d');
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#FFFBF1');
    bg.addColorStop(1, '#FCEFDB');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = 'rgba(178,128,88,.4)';
    ctx.lineWidth = 2;
    ctx.setLineDash([14, 10]);
    rr(ctx, 54, 54, W - 108, H - 108, 26);
    ctx.stroke();
    ctx.setLineDash([]);

    if (idx === 0) {
      ctx.fillStyle = '#A9855F';
      ctx.font = '24px ' + serifFont;
      ctx.textAlign = 'center';
      ctx.fillText('相册集', W / 2, 190);
      ctx.fillStyle = '#7B4A2C';
      ctx.font = '84px ' + handFont;
      const lines = wrapText(ctx, (a && a.name) || '我的相册', W - 260, 3);
      lines.forEach(function (ln, i) {
        ctx.fillText(ln, W / 2, 420 + i * 112);
      });
      ctx.strokeStyle = 'rgba(160,110,70,.55)';
      ctx.setLineDash([10, 9]);
      ctx.beginPath();
      ctx.arc(W / 2, 980, 118, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#9A7452';
      ctx.font = '46px ' + handFont;
      ctx.fillText(photos.length + ' 张', W / 2, 998);
      ctx.fillStyle = '#A9855F';
      ctx.font = '26px ' + serifFont;
      ctx.fillText('把日子收进这本小册子', W / 2, 1260);
      const now = new Date();
      ctx.font = '22px ' + serifFont;
      ctx.fillText(now.getFullYear() + '.' + String(now.getMonth() + 1).padStart(2, '0') + '.' + String(now.getDate()).padStart(2, '0'), W / 2, 1320);
      return cv;
    }

    const it = photos[idx - 1];
    ctx.textAlign = 'left';
    ctx.fillStyle = '#A9855F';
    ctx.font = '24px ' + handFont;
    const stamp = [fmtDate(it.date), it.place].filter(Boolean).join(' · ') || '某一天';
    ctx.fillText(fitText(ctx, stamp, W - 400), 110, 148);
    ctx.textAlign = 'right';
    ctx.fillText(fitText(ctx, it.name || '照片', 260), W - 110, 148);
    ctx.textAlign = 'left';

    const img = (imgMap && imgMap[it.id]) || (await loadImg(srcOf(it)));
    const px = 110;
    const py = 200;
    const pw = W - 220;
    const ph = 1030;
    ctx.save();
    ctx.translate(px + pw / 2, py + ph / 2);
    ctx.rotate(-1.1 * Math.PI / 180);
    ctx.shadowColor = 'rgba(58,38,24,.24)';
    ctx.shadowBlur = 30;
    ctx.shadowOffsetY = 14;
    ctx.fillStyle = '#FFFDF8';
    rr(ctx, -pw / 2, -ph / 2, pw, ph, 10);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    const inner = 30;
    const iw = pw - inner * 2;
    const ih = ph - inner - 100;
    if (img) {
      drawCover(ctx, img, -pw / 2 + inner, -ph / 2 + inner, iw, ih);
    } else {
      ctx.fillStyle = '#E7DCCB';
      ctx.fillRect(-pw / 2 + inner, -ph / 2 + inner, iw, ih);
      ctx.fillStyle = 'rgba(107,85,68,.7)';
      ctx.font = '26px ' + serifFont;
      ctx.textAlign = 'center';
      ctx.fillText('照片没找到', 0, 40);
      ctx.textAlign = 'left';
    }
    ctx.fillStyle = 'rgba(226,200,160,.8)';
    ctx.fillRect(-42, -ph / 2 - 16, 84, 34);
    ctx.restore();

    ctx.fillStyle = '#6B4A32';
    ctx.font = '34px ' + handFont;
    const cap = it.murmur || '这一页只放照片，什么也不说。';
    const capLines = wrapText(ctx, cap, W - 240, 2);
    capLines.forEach(function (ln, i) {
      ctx.fillText(ln, 120, 1360 + i * 50);
    });
    ctx.fillStyle = '#B08863';
    ctx.font = '24px ' + handFont;
    ctx.textAlign = 'center';
    ctx.fillText('第 ' + idx + ' 页 · 共 ' + photos.length + ' 页', W / 2, H - 92);
    ctx.textAlign = 'left';
    return cv;
  }

  async function downloadAlbum(id) {
    const a = albumById(id);
    const photos = albumPhotos(a);
    if (!a || !photos.length) { toast('这本还是空的，先装几张照片'); return; }
    const btn = $('#readerSave');
    if (btn) btn.disabled = true;
    toast('正在装订相册…');
    try {
      const files = [];
      const loaded = await Promise.all(photos.map(function (p) { return loadImg(srcOf(p)); }));
      const imgMap = {};
      photos.forEach(function (p, i) { imgMap[p.id] = loaded[i]; });
      for (let i = 0; i < photos.length + 1; i += 1) {
        const cv = await albumPageCanvas(a, photos, i, imgMap);
        const blob = await new Promise(function (r) { cv.toBlob(function (b) { r(b); }, 'image/png'); });
        if (!blob) throw new Error('no-blob');
        const buf = new Uint8Array(await blob.arrayBuffer());
        const nm = (i === 0 ? '00-封面' : ('0' + i).slice(-2) + '-第' + i + '页') + '.png';
        files.push({ name: nm, data: buf });
      }
      const zip = zipStore(files);
      const now = new Date();
      const date = '' + now.getFullYear() + String(now.getMonth() + 1).padStart(2, '0') + String(now.getDate()).padStart(2, '0');
      const safe = (a.name || '相册').replace(/[\\/:*?"<>|]/g, '');
      const href = URL.createObjectURL(zip);
      const link = document.createElement('a');
      link.href = href;
      link.download = safe + '-相册-' + date + '.zip';
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(function () { URL.revokeObjectURL(href); }, 8000);
      toast('相册打包好了，解压就是一页一页的图');
    } catch (e) {
      toast('打包没成功，换几张本地照片再试试');
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  /* ================= 作品导览 ================= */
  function syncTourFab() {
    const fab = $('#tourFab');
    const panel = $('#tour');
    if (!fab || !panel) return;
    fab.classList.toggle('is-hidden', panel.classList.contains('on'));
  }

  function tourOpen() {
    if (document.body.classList.contains('is-widget')) return;
    const el = $('#tour');
    if (el) el.classList.add('on');
    syncTourFab();
  }

  function tourClose() {
    const el = $('#tour');
    if (el) el.classList.remove('on');
    syncTourFab();
  }

  function tourGo(step) {
    tourClose();
    if (step === 'photo' || step === 'note') {
      const kind = step === 'note' ? 'note' : 'photo';
      const it = state.items.filter(function (x) { return x.kind === kind; })[0] ||
        state.items.filter(function (x) { return x.kind === 'photo'; })[0];
      if (!it) { toast('墙上还空着，先添一张吧'); return; }
      setTimeout(function () { openMurmur(it.id); }, 80);
      return;
    }
    if (step === 'album') {
      const a = albumStore()[0];
      if (!a) { toast('还没有相册，设置里可以做一本'); return; }
      if (state.settings.pageSoundOff) { state.settings.pageSoundOff = false; save(); }
      setTimeout(function () { openAlbumReader(a.id); }, 80);
      return;
    }
    if (step === 'poster') { exportPoster(); }
  }

  async function boot() {
    ensureConfirm();
    state = loadState();
    if (fitItems()) save();
    await loadUrls();
    $('#wallName').value = state.wall.name || '时光一角';
    if (state.settings.reduceMotion) document.documentElement.classList.add('reduce-motion');
    Music.volume = typeof state.settings.musicVolume === 'number' ? clamp(state.settings.musicVolume, 0, 1) : 0.35;
    Music.muted = !!state.settings.musicMuted;
    const bgKey = THEMES.filter(function (t) { return t.key === state.settings.bg; })[0] ? state.settings.bg : THEMES[0].key;
    state.settings.bg = bgKey;
    document.documentElement.dataset.bg = bgKey;
    Music.t = clamp(Number(state.settings.track) || 0, 0, TRACKS.length - 1);
    topZ = state.items.reduce(function (m, it) { return Math.max(m, it.z || 1); }, 1);
    syncMusic();
    bind();
    render();
    renderSwatches();
    renderTracks();
    renderTrash();
    applyHash();
    persistNow();
    setTimeout(function () { const h = $('#hint'); if (h && state.items.length === 0) h.classList.add('gone'); }, 3000);
    if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) {
      navigator.serviceWorker.register('./sw.js').catch(function () { /* 预览环境可能不支持 */ });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
}());

/* Nova TV - arayüz bileşenleri: odak yönetimi, sanal ızgara, diyaloglar */
var UI = (function () {
  var layers = [];
  var overlay = document.getElementById('overlay');

  /* ---------- Katman yığını (diyaloglar, menüler) ---------- */
  function push(layer) { layers.push(layer); return layer; }
  function pop(layer) {
    var i = layer ? layers.indexOf(layer) : layers.length - 1;
    if (i < 0) return;
    var l = layers.splice(i, 1)[0];
    if (l.el && l.el.parentNode) {
      l.el.classList.add('closing');
      setTimeout(function () { if (l.el.parentNode) l.el.parentNode.removeChild(l.el); }, 160);
    }
    if (l.onClose) l.onClose();
  }
  function top() { return layers[layers.length - 1]; }
  function count() { return layers.length; }

  /* ---------- Uzamsal odak bölgesi ---------- */
  function rectOf(el) { return el.getBoundingClientRect(); }

  function FocusZone(root, opt) {
    this.root = root; this.opt = opt || {}; this.cur = null;
    this.sel = this.opt.selector || '.fx';
  }
  FocusZone.prototype.items = function () {
    return U.$$(this.sel, this.root).filter(function (e) { return e.offsetParent !== null && !e.classList.contains('disabled'); });
  };
  FocusZone.prototype.focus = function (el, silent) {
    if (typeof el === 'number') el = this.items()[el];
    if (!el) el = this.items()[0];
    if (!el) return;
    if (this.cur && this.cur !== el) this.cur.classList.remove('focus');
    this.cur = el; el.classList.add('focus');
    scrollIntoView(el);
    if (!silent && this.opt.onFocus) this.opt.onFocus(el);
  };
  FocusZone.prototype.blur = function () { if (this.cur) this.cur.classList.remove('focus'); };
  FocusZone.prototype.refocus = function () { if (this.cur && this.root.contains(this.cur)) this.focus(this.cur, true); else this.focus(0, true); };
  FocusZone.prototype.move = function (dir) {
    var items = this.items(); if (!items.length) return false;
    if (!this.cur || items.indexOf(this.cur) < 0) { this.focus(items[0]); return true; }
    var a = rectOf(this.cur), best = null, bd = 1e9;
    var ax = a.left + a.width / 2, ay = a.top + a.height / 2;
    for (var i = 0; i < items.length; i++) {
      var e = items[i]; if (e === this.cur) continue;
      var b = rectOf(e), bx = b.left + b.width / 2, by = b.top + b.height / 2, d;
      if (dir === 'right') { if (b.left < a.right - 4 && bx <= ax + 4) continue; d = Math.max(0, b.left - a.right) + Math.abs(by - ay) * 2.5 + (overlapY(a, b) ? 0 : 400); }
      else if (dir === 'left') { if (b.right > a.left + 4 && bx >= ax - 4) continue; d = Math.max(0, a.left - b.right) + Math.abs(by - ay) * 2.5 + (overlapY(a, b) ? 0 : 400); }
      else if (dir === 'down') { if (b.top < a.bottom - 4 && by <= ay + 4) continue; d = Math.max(0, b.top - a.bottom) + Math.abs(bx - ax) * 1.2 + (overlapX(a, b) ? 0 : 300); }
      else { if (b.bottom > a.top + 4 && by >= ay - 4) continue; d = Math.max(0, a.top - b.bottom) + Math.abs(bx - ax) * 1.2 + (overlapX(a, b) ? 0 : 300); }
      if (d < bd) { bd = d; best = e; }
    }
    if (!best) return false;
    this.focus(best); return true;
  };
  FocusZone.prototype.onKey = function (k) {
    if (k === 'up' || k === 'down' || k === 'left' || k === 'right') {
      if (this.opt.onDir && this.opt.onDir(k, this.cur)) return true;
      return this.move(k);
    }
    if (k === 'enter' && this.cur) {
      if (this.cur.tagName === 'INPUT') { openIME(this.cur); return true; }
      if (this.opt.onEnter) { this.opt.onEnter(this.cur); return true; }
    }
    return false;
  };
  function overlapY(a, b) { return b.top < a.bottom && b.bottom > a.top; }
  function overlapX(a, b) { return b.left < a.right && b.right > a.left; }

  function scrollIntoView(el) {
    var p = el.parentNode;
    while (p && p !== document.body && !(p.classList && p.classList.contains('scroll'))) p = p.parentNode;
    if (!p || p === document.body) return;
    var k = window.innerWidth / 1920; // getBoundingClientRect ölçekli
    var pr = p.getBoundingClientRect(), er = el.getBoundingClientRect();
    var pad = 60;
    if (er.top < pr.top + pad * k) p.scrollTop -= (pr.top + pad * k - er.top) / k;
    else if (er.bottom > pr.bottom - pad * k) p.scrollTop += (er.bottom - pr.bottom + pad * k) / k;
  }

  /* ---------- Sanal ızgara / liste (binlerce öğe için) ---------- */
  function VGrid(el, opt) {
    this.el = el; this.opt = opt; this.items = []; this.idx = 0; this.scroll = 0; this.active = false;
    this.cols = opt.cols || 1; this.rowH = opt.rowH; this.gap = opt.gap || 0; this.pad = opt.pad || 0;
    el.classList.add('vgrid');
    el.innerHTML = '<div class="vg-in"></div>' + (opt.empty ? '<div class="vg-empty">' + opt.empty + '</div>' : '');
    this.inner = el.firstChild; this.nodes = {};
    if (this.pad) { this.inner.style.left = this.pad + 'px'; this.inner.style.right = this.pad + 'px'; this.inner.style.top = this.pad + 'px'; }
  }
  VGrid.prototype.setItems = function (items, keepIdx) {
    this.items = items || [];
    if (!keepIdx) { this.idx = 0; this.scroll = 0; }
    this.idx = U.clamp(this.idx, 0, Math.max(0, this.items.length - 1));
    this.inner.innerHTML = ''; this.nodes = {};
    this.el.classList.toggle('is-empty', !this.items.length);
    this.render();
  };
  VGrid.prototype.cellW = function () { return (this.el.clientWidth - 2 * this.pad - this.gap * (this.cols - 1)) / this.cols; };
  VGrid.prototype.render = function () {
    var H = (this.el.clientHeight || 800) - this.pad, rowH = this.rowH + this.gap;
    var vis = Math.ceil(H / rowH);
    var row = Math.floor(this.idx / this.cols), rows = Math.ceil(this.items.length / this.cols);
    var anchor = this.opt.anchor != null ? this.opt.anchor : Math.floor((vis - 1) / 2);
    var first = U.clamp(row - anchor, 0, Math.max(0, rows - vis + (this.cols > 1 ? 1 : 0)));
    if (rows * rowH <= H) first = 0;
    this.scroll = first * rowH;
    this.inner.style.transform = 'translate3d(0,' + (-this.scroll) + 'px,0)';
    var from = Math.max(0, (first - 1) * this.cols), to = Math.min(this.items.length, (first + vis + 2) * this.cols);
    var cw = this.cellW(), keep = {};
    for (var i = from; i < to; i++) {
      keep[i] = 1;
      var n = this.nodes[i];
      if (!n) {
        n = document.createElement('div');
        n.className = 'cell';
        n.style.width = cw + 'px'; n.style.height = this.rowH + 'px';
        n.style.transform = 'translate3d(' + (i % this.cols) * (cw + this.gap) + 'px,' + Math.floor(i / this.cols) * rowH + 'px,0)';
        n.innerHTML = this.opt.render(this.items[i], i);
        this.inner.appendChild(n); this.nodes[i] = n;
      }
      n.classList.toggle('focus', this.active && i === this.idx);
      n.classList.toggle('sel', i === this.idx);
    }
    for (var k in this.nodes) if (!keep[k]) { this.inner.removeChild(this.nodes[k]); delete this.nodes[k]; }
  };
  VGrid.prototype.refreshItem = function (i) {
    var n = this.nodes[i]; if (n) n.innerHTML = this.opt.render(this.items[i], i);
  };
  VGrid.prototype.refreshAll = function () { for (var k in this.nodes) this.nodes[k].innerHTML = this.opt.render(this.items[k], +k); };
  VGrid.prototype.setActive = function (a) { this.active = a; this.render(); };
  VGrid.prototype.current = function () { return this.items[this.idx]; };
  VGrid.prototype.go = function (i) {
    if (!this.items.length) return;
    this.idx = U.clamp(i, 0, this.items.length - 1); this.render();
    if (this.opt.onFocus) this.opt.onFocus(this.items[this.idx], this.idx);
  };
  VGrid.prototype.onKey = function (k) {
    var c = this.cols, i = this.idx, n = this.items.length;
    if (!n) return false;
    if (k === 'left') { if (i % c === 0) return false; this.go(i - 1); return true; }
    if (k === 'right') { if (i % c === c - 1 || i === n - 1) return false; this.go(i + 1); return true; }
    if (k === 'up') { if (i < c) return false; this.go(i - c); return true; }
    if (k === 'down') {
      if (Math.floor(i / c) >= Math.floor((n - 1) / c)) return false;
      this.go(Math.min(n - 1, i + c)); return true;
    }
    if (k === 'chup') { this.go(i - c * 5); return true; }
    if (k === 'chdown') { this.go(i + c * 5); return true; }
    if (k === 'enter') { if (this.opt.onEnter) this.opt.onEnter(this.items[i], i); return true; }
    return false;
  };

  /* ---------- Ekran klavyesi (Tizen IME) ---------- */
  function openIME(input) {
    input.focus();
    if (window.NovaAndroid) { try { NovaAndroid.showKeyboard(); } catch (e) {} }
    try { input.setSelectionRange(input.value.length, input.value.length); } catch (e) {}
  }

  /* ---------- Diyaloglar ---------- */
  function modal(html, cls) {
    var el = document.createElement('div');
    el.className = 'modal ' + (cls || '');
    el.innerHTML = '<div class="modal-box">' + html + '</div>';
    overlay.appendChild(el);
    return el;
  }

  // Seçim listesi
  function select(o) {
    var html = '<div class="m-title">' + U.esc(o.title || '') + '</div>' + (o.desc ? '<div class="m-desc">' + U.esc(o.desc) + '</div>' : '') +
      '<div class="m-list scroll">' + o.options.map(function (op, i) {
        var on = o.value !== undefined && op.value === o.value;
        return '<div class="m-opt fx' + (on ? ' on' : '') + (op.disabled ? ' disabled' : '') + '" data-i="' + i + '">' +
          (op.icon ? U.icon(op.icon) : '') + '<span class="lbl">' + U.esc(op.label) + '</span>' +
          (op.sub ? '<span class="sub">' + U.esc(op.sub) + '</span>' : '') + (on ? U.icon('check', 'chk') : '') + '</div>';
      }).join('') + '</div>';
    var el = modal(html, o.side ? 'side' : '');
    var z = new FocusZone(el, { onEnter: function (e) {
      var op = o.options[+e.getAttribute('data-i')];
      if (!o.keepOpen) pop(layer);
      if (o.onSelect) o.onSelect(op.value, op);
    } });
    var layer = push({ el: el, onKey: function (k) {
      if (k === 'back' || (o.side && k === 'left' && o.leftCloses)) { pop(layer); return true; }
      return z.onKey(k) || true;
    }, onClose: o.onClose });
    var cur = U.$('.m-opt.on', el);
    z.focus(cur || 0, true);
    return layer;
  }

  function confirm(msg, onYes, o) {
    o = o || {};
    var el = modal('<div class="m-title">' + U.esc(o.title || t('ui.confirm')) + '</div><div class="m-desc">' + U.esc(msg) + '</div>' +
      '<div class="m-btns"><div class="btn fx primary" data-a="y">' + U.esc(o.yes || t('ui.yes')) + '</div><div class="btn fx" data-a="n">' + U.esc(o.no || t('ui.no')) + '</div></div>', 'small');
    var z = new FocusZone(el, { onEnter: function (e) { pop(layer); if (e.getAttribute('data-a') === 'y') onYes && onYes(); else o.onNo && o.onNo(); } });
    var layer = push({ el: el, onKey: function (k) { if (k === 'back') { pop(layer); o.onNo && o.onNo(); return true; } return z.onKey(k) || true; } });
    z.focus(o.focusNo ? 1 : 0, true);
  }

  function alert(msg, title) {
    var el = modal('<div class="m-title">' + U.esc(title || t('ui.info')) + '</div><div class="m-desc">' + U.esc(msg) + '</div><div class="m-btns"><div class="btn fx primary">' + t('ui.ok') + '</div></div>', 'small');
    var z = new FocusZone(el, { onEnter: function () { pop(layer); } });
    var layer = push({ el: el, onKey: function (k) { if (k === 'back') { pop(layer); return true; } return z.onKey(k) || true; } });
    z.focus(0, true);
  }

  // Metin girişi (Tizen ekran klavyesi açılır)
  function input(o) {
    var el = modal('<div class="m-title">' + U.esc(o.title) + '</div>' + (o.desc ? '<div class="m-desc">' + U.esc(o.desc) + '</div>' : '') +
      '<input class="m-input fx" type="' + (o.type || 'text') + '" spellcheck="false" autocomplete="off" placeholder="' + U.esc(o.placeholder || '') + '">' +
      (o.chips ? '<div class="chips">' + o.chips.map(function (c, i) { return '<div class="chip fx" data-c="' + i + '">' + U.esc(c.label) + '</div>'; }).join('') + '</div>' : '') +
      '<div class="m-btns"><div class="btn fx primary" data-a="ok">' + t('ui.ok') + '</div><div class="btn fx" data-a="no">' + t('ui.cancel') + '</div></div>', 'wide');
    var inp = U.$('input', el); inp.value = o.value || '';
    function done() { pop(layer); o.onDone && o.onDone(inp.value.trim()); }
    var z = new FocusZone(el, { onEnter: function (e) {
      var a = e.getAttribute('data-a');
      if (a === 'ok') done(); else if (a === 'no') pop(layer);
      else if (e.hasAttribute('data-c')) { var c = o.chips[+e.getAttribute('data-c')]; inp.value = c.append ? inp.value + c.value : c.value; }
    } });
    inp.addEventListener('keydown', function (e) {
      if (e.keyCode === 13 || e.keyCode === 65376) { e.preventDefault(); e.stopPropagation(); inp.blur(); z.focus(U.$('[data-a=ok]', el)); }
      else if (e.keyCode === 65385 || e.keyCode === 10009 || e.keyCode === 27) { e.preventDefault(); e.stopPropagation(); inp.blur(); z.focus(inp); }
      else if (e.keyCode === 40) { e.preventDefault(); e.stopPropagation(); inp.blur(); z.move('down'); }
      else e.stopPropagation();
    });
    var layer = push({ el: el, onKey: function (k) {
      if (document.activeElement === inp) return true;
      if (k === 'back') { pop(layer); return true; }
      return z.onKey(k) || true;
    } });
    z.focus(inp, true);
    if (!o.noAutoOpen) setTimeout(function () { openIME(inp); }, 250);
  }

  // PIN girişi (kumanda rakam tuşları)
  function pin(o) {
    var val = '';
    var el = modal('<div class="m-title">' + U.esc(o.title || t('pin.enter')) + '</div><div class="m-desc">' + U.esc(o.desc || t('pin.desc')) + '</div>' +
      '<div class="pin">' + '<i></i><i></i><i></i><i></i>' + '</div><div class="pad">' +
      [1, 2, 3, 4, 5, 6, 7, 8, 9, 'del', 0, 'ok'].map(function (d) { return '<div class="key fx" data-d="' + d + '">' + (d === 'del' ? '⌫' : d === 'ok' ? '✓' : d) + '</div>'; }).join('') + '</div>', 'small');
    function draw() { U.$$('.pin i', el).forEach(function (n, i) { n.classList.toggle('on', i < val.length); }); }
    function add(d) {
      if (d === 'del') val = val.slice(0, -1);
      else if (d === 'ok') { if (val.length === 4) finish(); }
      else if (val.length < 4) { val += d; if (val.length === 4) setTimeout(finish, 150); }
      draw();
    }
    function finish() {
      if (o.check && val !== o.check) { val = ''; draw(); el.classList.add('shake'); setTimeout(function () { el.classList.remove('shake'); }, 400); toast(t('pin.wrong')); return; }
      pop(layer); o.onOk && o.onOk(val);
    }
    var z = new FocusZone(el, { onEnter: function (e) { add(e.getAttribute('data-d')); } });
    var layer = push({ el: el, onKey: function (k) {
      if (/^\d$/.test(k)) { add(k); return true; }
      if (k === 'back') { pop(layer); o.onCancel && o.onCancel(); return true; }
      return z.onKey(k) || true;
    } });
    z.focus(0, true);
  }

  // PIN tanımlıysa önce doğrula
  function guard(fn) {
    var p = S.get('parent.pin');
    if (!p) return fn();
    pin({ check: p, onOk: fn });
  }

  /* ---------- Bildirim ---------- */
  var toastEl = document.getElementById('toast'), toastT;
  function toast(msg, ms) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastT);
    toastT = setTimeout(function () { toastEl.classList.remove('show'); }, ms || 2600);
  }

  /* ---------- Kartlar ---------- */
  function poster(it, cls) {
    var name = it.name || '';
    var fb = '<div class="ph" style="--h:' + U.hue(name) + '"><span>' + U.esc(U.initials(name)) + '</span></div>';
    var img = it.logo ? '<img src="' + U.esc(it.logo) + '" loading="lazy" onerror="this.remove()">' : '';
    return fb + img;
  }

  return {
    push: push, pop: pop, top: top, count: count, FocusZone: FocusZone, VGrid: VGrid,
    select: select, confirm: confirm, alert: alert, input: input, pin: pin, guard: guard,
    toast: toast, poster: poster, modal: modal, openIME: openIME, scrollIntoView: scrollIntoView
  };
})();

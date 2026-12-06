/* engine.js — "live gebouwd": meerdere cursors bouwen de pagina bij het laden.
   Gebruik:
   - Zet in <head>: <script>matchMedia('(prefers-reduced-motion: reduce)').matches||document.documentElement.classList.add('sb');setTimeout(()=>{window.SB_started||document.documentElement.classList.remove('sb')},2500)</script>
   - Markeer elementen met data-b="box|type|paint|pop|drag|draw|fade|click".
     data-o="volgorde", data-a="index van de agent die het doet", data-after="all" (pas als de rest klaar is),
     data-d="vertraging in ms" (alleen voor fade: verschijnt zonder cursor).
     type: alleen op elementen met platte tekst. click: klikt en stuurt event 'sb:click' naar het element.
   - SiteBuilder({agents:[{name,color,ink}], speed, dims, once, curve, rest, ripple, cps, typeMax, exit, linger, onDone}).
     Op document komen de events 'sb:start' en 'sb:done'.
   Alleen wat in het eerste scherm staat wordt "gebouwd"; de rest staat er meteen.
   Scrollen, klikken, tikken of een toets slaat de animatie over. */
(function () {
  const css = `
html.sb [data-b]:not(.on):not([data-b=click]){opacity:0}
.sb-layer{position:fixed;inset:0;pointer-events:none;z-index:9999;overflow:hidden}
.sb-cur{position:absolute;left:0;top:0;will-change:transform}
.sb-cur svg{display:block;fill:var(--c);stroke:#fff;stroke-width:1.5;stroke-linejoin:round;transform-origin:3px 3px}
.sb-cur span{position:absolute;left:15px;top:19px;background:var(--c);color:var(--k,#fff);font:600 13px/1 system-ui,sans-serif;padding:5px 8px;border-radius:3px 11px 11px 11px;white-space:nowrap}
.sb-sel{position:absolute;border:1.5px solid var(--c);background:color-mix(in srgb,var(--c) 12%,transparent)}
.sb-sel b{position:absolute;left:-1.5px;top:100%;margin-top:5px;background:var(--c);color:var(--k,#fff);font:600 13px/1 ui-monospace,Menlo,monospace;padding:4px 6px;border-radius:3px;white-space:nowrap}
.sb-ring{position:absolute;width:28px;height:28px;margin:-14px 0 0 -14px;border:2px solid var(--c);border-radius:50%}
.sb-tr{color:transparent}
.sb-car{display:inline-block;width:2px;height:1.05em;vertical-align:-.16em;margin-right:-2px}`;
  const st = document.createElement('style');
  st.textContent = css;
  document.head.append(st);

  const ARROW = '<svg width="22" height="24" viewBox="0 0 22 24"><path d="M3 2.5V19.5L7.6 15.4L10.7 22L14 20.6L10.9 14.1L17.4 13.8Z"/></svg><span></span>';
  const EASE = 'cubic-bezier(.55,0,.15,1)';
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  window.SiteBuilder = function (opt) {
    const o = Object.assign({ agents: [{ name: 'Agent', color: '#e4002b' }], speed: 1, dims: false, once: false, curve: 0, rest: 0, ripple: true, cps: 0, typeMax: 620, exit: 'fly', linger: 180, onDone: null }, opt || {});
    const root = document.documentElement;
    const live = new Set();
    let layer = null, cursors = [], skipped = false, running = false, skipRes = null, skipP = null;
    const all = () => [...document.querySelectorAll('[data-b]')];
    const show = el => el.classList.add('on');
    const div = cls => { const d = document.createElement('div'); d.className = cls; return d; };
    const span = cls => { const d = document.createElement('span'); d.className = cls; return d; };

    function anim(el, kf, dur, extra) {
      const a = el.animate(kf, Object.assign({ duration: skipped ? 1 : Math.max(1, dur / o.speed), easing: EASE, fill: 'forwards' }, extra));
      live.add(a);
      return a.finished.catch(() => {}).then(() => { live.delete(a); return a; });
    }
    function place(c, x, y) { c.x = x; c.y = y; c.el.style.transform = `translate(${x}px,${y}px)`; }
    async function move(c, x, y, d) {
      const dist = Math.hypot(x - c.x, y - c.y);
      if (d == null) d = Math.min(330, Math.max(110, dist * 0.42));
      let kf = [{ transform: `translate(${c.x}px,${c.y}px)` }, { transform: `translate(${x}px,${y}px)` }];
      if (o.curve && dist > 40) {
        // gebogen pad: kwadratische bezier, bocht loodrecht op de beweging
        const side = (c.flip = !c.flip) ? 1 : -1, bend = dist * o.curve * side;
        const mx = (c.x + x) / 2 - ((y - c.y) / dist) * bend, my = (c.y + y) / 2 + ((x - c.x) / dist) * bend;
        kf = [];
        for (let i = 0; i <= 12; i++) {
          const t = i / 12, u = 1 - t;
          kf.push({ transform: `translate(${u * u * c.x + 2 * u * t * mx + t * t * x}px,${u * u * c.y + 2 * u * t * my + t * t * y}px)` });
        }
      }
      const a = await anim(c.el, kf, d);
      place(c, x, y);
      try { a.cancel(); } catch (e) {}
    }
    function click(c) {
      if (skipped) return;
      c.svg.animate([{ transform: 'scale(1)' }, { transform: 'scale(.72)' }, { transform: 'scale(1)' }], { duration: 150 });
      if (!o.ripple) return;
      const g = div('sb-ring');
      g.style.cssText = `left:${c.x + 3}px;top:${c.y + 3}px;--c:${c.a.color}`;
      layer.append(g);
      g.animate([{ transform: 'scale(.3)', opacity: 1 }, { transform: 'scale(1.5)', opacity: 0 }], { duration: 340, easing: 'ease-out' })
        .finished.then(() => g.remove(), () => g.remove());
    }

    const FX = {
      async box(c, el, r) {
        await move(c, r.left, r.top);
        click(c);
        const s = div('sb-sel');
        s.style.cssText = `left:${r.left}px;top:${r.top}px;width:0;height:0;--c:${c.a.color};--k:${c.a.ink || '#fff'}`;
        if (o.dims) { const b = document.createElement('b'); b.textContent = `${Math.round(r.width)} × ${Math.round(r.height)}`; s.append(b); }
        layer.append(s);
        const d = Math.min(300, Math.max(140, (r.width + r.height) * 0.2));
        await Promise.all([
          move(c, r.right, r.bottom, d),
          anim(s, [{ width: '0px', height: '0px' }, { width: r.width + 'px', height: r.height + 'px' }], d)
        ]);
        show(el);
        await anim(el, [{ opacity: 0 }, { opacity: 1 }], 200, { fill: 'none' });
        anim(s, [{ opacity: 1 }, { opacity: 0 }], o.dims ? 420 : 200).then(() => s.remove());
      },
      async type(c, el, r) {
        const txt = el._txt;
        await move(c, r.left, r.top + Math.min(r.height, 44) / 2);
        click(c);
        const a = span('sb-tw'), k = span('sb-car'), b = span('sb-tr');
        k.style.background = c.a.color;
        el.textContent = '';
        b.textContent = txt;
        el.append(a, k, b);
        show(el);
        const dur = (o.cps ? Math.min(o.typeMax, txt.length / o.cps * 1000) : Math.min(620, Math.max(150, txt.length * 11))) / o.speed;
        const t0 = performance.now();
        await new Promise(res => {
          const f = t => {
            const p = skipped ? 1 : Math.min(1, (t - t0) / dur);
            const n = Math.round(p * txt.length);
            a.textContent = txt.slice(0, n);
            b.textContent = txt.slice(n);
            const kr = k.getBoundingClientRect();
            place(c, kr.right + 1, kr.top + kr.height * 0.55);
            p < 1 ? requestAnimationFrame(f) : res();
          };
          requestAnimationFrame(f);
        });
        el.textContent = txt;
      },
      async paint(c, el, r) {
        const y = r.top + Math.min(r.height / 2, innerHeight / 2);
        await move(c, r.left, y);
        click(c);
        show(el);
        const d = Math.min(380, Math.max(180, r.width * 0.32));
        await Promise.all([
          move(c, r.right, y, d),
          anim(el, [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)' }], d, { fill: 'none' })
        ]);
      },
      async pop(c, el, r) {
        await move(c, r.left + r.width / 2, r.top + r.height / 2);
        click(c);
        show(el);
        await anim(el, [{ opacity: 0, transform: 'scale(.4)' }, { opacity: 1, transform: 'scale(1.07)', offset: 0.7 }, { opacity: 1, transform: 'scale(1)' }], 230, { fill: 'none', easing: 'ease-out' });
      },
      async drag(c, el, r) {
        const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        const dx = c.x - cx, dy = c.y - cy;
        click(c);
        show(el);
        const d = Math.min(360, Math.max(170, Math.hypot(dx, dy) * 0.4));
        await Promise.all([
          move(c, cx, cy, d),
          anim(el, [{ transform: `translate(${dx}px,${dy}px) scale(.35)`, opacity: 0.4 }, { transform: 'none', opacity: 1 }], d, { fill: 'none' })
        ]);
      },
      async click(c, el, r) {
        await move(c, r.left + r.width / 2, r.top + r.height / 2);
        click(c);
        el.dispatchEvent(new CustomEvent('sb:click', { bubbles: true }));
        el._clicked = true;
        await sleep(skipped ? 0 : 260 / o.speed);
      },
      async draw(c, el, r) {
        await move(c, r.left, r.top + r.height / 2);
        click(c);
        show(el);
        const d = Math.min(520, Math.max(220, r.width * 0.45));
        el.querySelectorAll('path,line,polyline,polygon,rect,circle').forEach(p => {
          let L = 0;
          try { L = p.getTotalLength(); } catch (e) {}
          if (!L) return;
          p.style.strokeDasharray = L;
          anim(p, [{ strokeDashoffset: L }, { strokeDashoffset: 0 }], d, { fill: 'none' }).then(() => { p.style.strokeDasharray = ''; });
        });
        await move(c, r.right, r.top + r.height / 2, d);
      }
    };

    function mkLayer() {
      if (layer) layer.remove();
      layer = div('sb-layer');
      document.body.append(layer);
      const W = innerWidth, H = innerHeight, n = o.agents.length;
      cursors = o.agents.map((a, i) => {
        const el = div('sb-cur');
        el.innerHTML = ARROW;
        el.style.setProperty('--c', a.color);
        if (a.ink) el.style.setProperty('--k', a.ink);
        el.querySelector('span').textContent = a.name;
        layer.append(el);
        // start net buiten beeld, verdeeld rondom
        const ang = (i / n) * Math.PI * 2 + 0.7, dx = Math.cos(ang), dy = Math.sin(ang), t = 1 / Math.max(Math.abs(dx), Math.abs(dy));
        const c = { el, svg: el.querySelector('svg'), a, x: 0, y: 0 };
        place(c, W / 2 + dx * t * (W / 2 + 80), H / 2 + dy * t * (H / 2 + 60));
        return c;
      });
    }

    function skip() { if (!running || skipped) return; skipped = true; skipRes && skipRes(); live.forEach(a => { try { a.finish(); } catch (e) {} }); }
    const EVTS = ['wheel', 'touchstart', 'keydown', 'pointerdown'];
    const listen = on => EVTS.forEach(e => (on ? addEventListener : removeEventListener)(e, skip, { passive: true }));

    function finish(ms) {
      all().forEach(el => { if (el.dataset.b === 'click' && !el._clicked) { el._clicked = true; el.dispatchEvent(new CustomEvent('sb:click', { bubbles: true })); } });
      all().forEach(el => {
        if (el.dataset.b === 'type' && el._txt != null && el.querySelector('.sb-tw')) el.textContent = el._txt;
        show(el);
      });
      layer.querySelectorAll('.sb-sel,.sb-ring').forEach(n => n.remove());
      root.classList.add('sb-done');
      const W = innerWidth, H = innerHeight, L = layer;
      cursors.forEach((c, i) => {
        const ang = Math.atan2(c.y - H / 2, c.x - W / 2), soft = o.exit === 'fade';
        const ex = c.x + Math.cos(ang) * (soft ? 40 : W), ey = c.y + Math.sin(ang) * (soft ? 40 : H);
        c.el.animate([
          { transform: `translate(${c.x}px,${c.y}px)`, opacity: 1 },
          { transform: `translate(${ex}px,${ey}px)`, opacity: 0 }
        ], { duration: skipped ? 220 : soft ? 700 : 650, delay: skipped ? 0 : o.linger + i * (soft ? 90 : 30), easing: soft ? 'ease-in-out' : 'cubic-bezier(.5,0,.75,0)', fill: 'forwards' });
      });
      setTimeout(() => { L.remove(); if (layer === L) layer = null; }, 1500 + o.linger + cursors.length * 90);
      listen(false);
      running = false;
      if (o.onDone) o.onDone({ ms, agents: cursors.length, skipped });
      document.dispatchEvent(new CustomEvent('sb:done', { detail: { ms, skipped } }));
    }

    async function run() {
      if (running) return;
      window.SB_started = true;
      const els = all();
      els.forEach(el => {
        if (el.dataset.b === 'type') { if (el._txt == null) el._txt = el.textContent; else el.textContent = el._txt; }
        el.classList.remove('on');
        el._done = false;
      });
      root.classList.remove('sb-done');
      root.classList.add('sb');
      els.forEach(el => { el._clicked = false; });
      document.dispatchEvent(new CustomEvent('sb:start'));
      running = true;
      skipped = false;
      skipP = new Promise(r => { skipRes = r; });
      const H = innerHeight, q = [];
      els.forEach(el => {
        const r = el.getBoundingClientRect();
        if (r.bottom < 0 || r.top > H || (r.width === 0 && r.height === 0)) { show(el); el._done = true; } else q.push(el);
      });
      const fades = q.filter(el => el.dataset.b === 'fade');
      fades.forEach(el => q.splice(q.indexOf(el), 1));
      q.forEach((el, i) => { el._i = i; });
      q.sort((a, b) => (+a.dataset.o || 0) - (+b.dataset.o || 0) || a._i - b._i);
      const ready = el => { const p = el.parentElement && el.parentElement.closest('[data-b]'); return !p || p._done; };
      let busy = 0;
      const mine = (el, ci) => el.dataset.a == null || +el.dataset.a === ci;
      const after = el => el.dataset.after !== 'all' || (busy === 0 && q.every(x => x.dataset.after === 'all'));
      const pick = async ci => {
        for (;;) {
          if (skipped || !q.some(el => mine(el, ci))) return null;
          const i = q.findIndex(el => mine(el, ci) && ready(el) && after(el));
          if (i >= 0) return q.splice(i, 1)[0];
          await sleep(16);
        }
      };
      mkLayer();
      setTimeout(() => running && listen(true), 60);
      const t0 = performance.now();
      const fading = fades.map(async el => {
        await Promise.race([sleep((+el.dataset.d || 0) / o.speed), skipP]);
        show(el);
        await anim(el, [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], 520, { fill: 'none', easing: 'cubic-bezier(.2,.6,.2,1)' });
        el._done = true;
      });
      await Promise.all(fading.concat(cursors.map(async (c, i) => {
        await sleep(i * 35 / o.speed);
        let el;
        while ((el = await pick(i))) {
          busy++;
          try { await (FX[el.dataset.b] || FX.box)(c, el, el.getBoundingClientRect()); } catch (e) { show(el); }
          el._done = true;
          busy--;
          if (o.rest && !skipped) await sleep(o.rest / o.speed);
        }
      })));
      finish(performance.now() - t0);
    }

    function replay() {
      if (running) return;
      scrollTo({ top: 0, behavior: 'instant' });
      requestAnimationFrame(() => run());
    }

    let seen = false;
    try { seen = o.once && sessionStorage.getItem('sb-seen') === '1'; sessionStorage.setItem('sb-seen', '1'); } catch (e) {}
    if (!root.classList.contains('sb') || seen) {
      root.classList.remove('sb');
      root.classList.add('sb-done');
      window.SB_started = true;
    } else {
      const go = () => Promise.race([document.fonts ? document.fonts.ready : null, sleep(700)]).then(() => requestAnimationFrame(run));
      document.readyState === 'loading' ? addEventListener('DOMContentLoaded', go) : go();
    }
    return { replay, skip };
  };
})();

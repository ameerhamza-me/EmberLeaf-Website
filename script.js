/* =========================================================
   Emberleaf — shared script
   - Lenis smooth scroll + one rAF loop
   - Scroll-driven scenes: each .scene[data-scene] gets a progress 0..1
   - Background colour blending between sections (data-bg / data-bg2)
   - Navbar, mobile menu, drop page transitions, cart drawer
   ========================================================= */
{
  /* ---------- helpers ---------- */
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const seg = (p, a, b) => clamp((p - a) / (b - a));
  const E = {
    out: t => 1 - (1 - t) ** 3,
    in: t => t * t * t,
    inOut: t => (t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
    back: t => { const c = 1.70158; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2; },
    bounce: t => {
      const n = 7.5625, d = 2.75;
      if (t < 1 / d) return n * t * t;
      if (t < 2 / d) return n * (t -= 1.5 / d) * t + .75;
      if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + .9375;
      return n * (t -= 2.625 / d) * t + .984375;
    }
  };
  /** Position an absolutely placed .el by its centre. Transform + opacity only. */
  const put = (el, x, y, s = 1, r = 0, o = 1) => {
    el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) translate(-50%,-50%) rotate(${r.toFixed(2)}deg) scale(${s.toFixed(4)})`;
    el.style.opacity = o.toFixed(3);
  };
  /** non-uniform scale (squash & stretch) */
  const put2 = (el, x, y, sx, sy, r = 0, o = 1) => {
    el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) translate(-50%,-50%) rotate(${r.toFixed(2)}deg) scale(${sx.toFixed(4)},${sy.toFixed(4)})`;
    el.style.opacity = o.toFixed(3);
  };
  /** like put(), plus a soft cast shadow and motion blur from per-frame velocity */
  const putM = (el, x, y, s = 1, r = 0, o = 1, depth = 0) => {
    if (lite) { el.style.filter = depth ? 'brightness(.88)' : ''; put(el, x, y, s, r, o); return; }
    const dx = x - (el._x ?? x), dy = y - (el._y ?? y); el._x = x; el._y = y;
    const b = Math.min(Math.hypot(dx, dy) * .03, 2.4) + depth;
    el.style.filter = `drop-shadow(0 ${(9 * s).toFixed(1)}px ${(10 * s).toFixed(1)}px rgba(58,36,20,.3))${b > .25 ? ` blur(${b.toFixed(2)}px)` : ''}${depth ? ' brightness(.88)' : ''}`;
    put(el, x, y, s, r, o);
  };
  const bez = (a, c, b, t) => (1 - t) * (1 - t) * a + 2 * (1 - t) * t * c + t * t * b;
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, t) => { const A = hex(a), B = hex(b); return `rgb(${A.map((v, i) => Math.round(lerp(v, B[i], t))).join(',')})`; };
  const store = {
    get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { } }
  };
  const IMG = 'assets/img/';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const lite = matchMedia('(pointer: coarse)').matches || innerWidth < 760;
  if (lite) document.documentElement.classList.add('lite');
  if (reduced) document.documentElement.classList.add('reduced');

  /* admin-managed content: store details and announcement */
  if (window.EmberData) {
    const st = EmberData.stores();
    $$('.store-card').forEach((c, i) => { const d = st[i]; if (!d) return; const ps = c.querySelectorAll('p'); c.querySelector('h3').textContent = d.name.toUpperCase(); ps[0].textContent = d.address; ps[1].textContent = d.hours; });
    $$('.pin text').forEach((t, i) => { if (st[i]) t.textContent = st[i].city; });
    const ann = EmberData.settings().announcement;
    if (ann) {
      const a = document.createElement('div'); a.className = 'announce'; a.setAttribute('role', 'status');
      a.innerHTML = '<span></span><button aria-label="Dismiss">✕</button>'; a.firstChild.textContent = ann;
      a.lastChild.onclick = () => { a.remove(); try { sessionStorage.setItem('ember-ann', ann); } catch { } };
      let seen = null; try { seen = sessionStorage.getItem('ember-ann'); } catch { }
      if (seen !== ann) document.body.appendChild(a);
    }
  }

  /* =========================================================
     SCENES — each returns { resize(W,H), update(p) }
     ========================================================= */
  const SCENES = {};

  /* ---------- shared: leaf hills ---------- */
  function hills(stage) {
    const L = ['back', 'mid', 'front'].map(n => $('.hill.' + n, stage)).filter(Boolean);
    let W, H, hw;
    return {
      resize(w, h) {
        W = w; H = h; hw = Math.max(W * 1.1, H * (H > W * 1.3 ? 2.1 : 1.55));
        L.forEach(l => { l.style.width = hw + 'px'; l.style.left = (W - hw) / 2 + 'px'; });
      },
      height: () => hw * 520 / 1600,
      /** parallax: drift 0..1 (light), out 0..1 (slide away) */
      update(drift, out) {
        const sp = [.06, .14, .26], os = [.35, .55, .8], base = H < 520 && W > H ? hw * 520 / 1600 * .32 : 0;
        L.forEach((l, i) => {
          l.style.transform = `translate3d(0,${(base + drift * sp[i] * H + out * os[i] * H).toFixed(1)}px,0)`;
          l.style.opacity = (1 - seg(out, .6, 1)).toFixed(3);
        });
      }
    };
  }

  /* ---------- HOME: the whole scroll story in one stage ---------- */
  SCENES.home = stage => {
    const hl = hills(stage);
    const taste = $('#taste', stage), blendsWord = $('#blends-word', stage);
    const ings = $$('.ing', stage), labels = $$('.label', stage);
    const mgL = $('#mg-l', stage), mgR = $('#mg-r', stage);
    const funnel = $('#funnel', stage), drop = $('#drop', stage), ripple = $('#ripple', stage);
    const jar = { t: $('#jar-t', stage), c: $('#jar-c', stage), a: $('#jar-a', stage) };
    const lid = { t: $('#lid-t', stage), c: $('#lid-c', stage), a: $('#lid-a', stage) };
    const peds = $$('.pedestal', stage);
    const finTitle = $('#fin-title', stage), finBtn = $('#fin-btn', stage);
    const splashes = $$('.splash', stage), steams = $$('.steam', stage), motes = $$('.mote', stage), sun = $('.sun', stage);
    const moteSeed = motes.map((_, i) => ({ x: (i * 61.8 % 100) / 100, y: (i * 37.3 % 100) / 100, sp: .6 + (i % 5) * .2, sz: 3 + (i % 4) * 1.5 }));
    const restRot = [-14, 10, -8, 14, -6, 12];
    let W, H, S, F, J, Jf, rest = [], grid = [], clus = [], tasteH, finH, pedH = [], pedX = [], PW, mob;

    return {
      resize(w, h) {
        W = w; H = h; mob = W < 640;
        hl.resize(W, H);
        S = clamp(Math.min(W * .13, H * .17), 70, 165);
        F = clamp(Math.min(W * .4, H * .42), 190, 380);
        J = clamp(Math.min(W * .3, H * .3), 130, 280);
        Jf = H < 520 ? clamp(H * .19, 56, 110) : clamp(Math.min(W * .22, H * .23), 92, 250);
        stage.style.setProperty('--s', S + 'px');
        funnel.style.width = F + 'px';
        Object.values(jar).forEach(j => j.style.width = J + 'px');
        Object.values(lid).forEach(l => l.style.width = J + 'px');
        [mgL, mgR].forEach(m => m.style.width = clamp(W * .2, 120, 300) + 'px');
        tasteH = taste.offsetHeight; finH = finTitle.offsetHeight;
        if (sun) sun.style.width = sun.style.height = Math.max(W, H) * .9 + 'px';
        const hh = hl.height();
        const xs = mob ? [.12, .3, .5, .7, .88, .5] : [.14, .3, .44, .58, .72, .86];
        rest = xs.map((x, i) => [x * W, H - hh * (mob ? .3 : .36) + (i % 2 ? -1 : 1) * hh * .05 + (mob && i === 5 ? hh * .12 : 0)]);
        const gx = Math.min(W * .28, S * 2.3), gy = Math.min(H * .3, S * 1.85);
        grid = ings.map((_, i) => [W / 2 + (i % 3 - 1) * gx, H * .52 + (Math.floor(i / 3) - .5) * gy - S * .1]);
        const cy = H * .25;
        clus = ings.map((_, i) => { const a = i / 6 * Math.PI * 2 - Math.PI / 2; return [W / 2 + Math.cos(a) * S * .3, cy + Math.sin(a) * S * .22]; });
        PW = Jf * 1.18;
        pedH = H < 520 ? [H * .1, H * .15, H * .07] : [H * .19, H * .28, H * .14];
        const gap = Math.min(W * .3, Jf * 1.7);
        pedX = [W / 2 - gap, W / 2, W / 2 + gap];
        peds.forEach((pd, i) => { pd.style.width = PW + 'px'; pd.style.height = pedH[i] + 30 + 'px'; });
      },
      update(p) {
        /* 1 · hero — hills parallax, heading */
        const out = E.inOut(seg(p, .05, .2));
        hl.update(seg(p, 0, .2), out);
        if (sun) put(sun, W * .7, H * .62 + seg(p, 0, .2) * H * .05, 1, 0, .9 * (1 - out));
        motes.forEach((m, i) => {
          const d = moteSeed[i], yy = ((d.y * (H + 40) - p * H * 3 * d.sp) % (H + 40) + H + 40) % (H + 40) - 20;
          m.style.width = m.style.height = d.sz + 'px';
          put(m, d.x * W + Math.sin(p * 18 * d.sp + i) * 24, yy, 1, 0, .55 * (1 - seg(p, .58, .64)) + .35 * seg(p, .86, .95));
        });
        put(taste, W / 2, Math.max(96, H * .13) + tasteH / 2 - seg(p, .05, .16) * H * .12, 1, 0, 1 - seg(p, .06, .14));
        put(mgL, clamp(W * .2, 120, 300) * .35 - out * W * .3, H - clamp(W * .2, 120, 300) * .45, 1, -8, 1 - out);
        put(mgR, W - clamp(W * .2, 120, 300) * .35 + out * W * .3, H - clamp(W * .2, 120, 300) * .4, 1, 8, 1 - out);

        /* camera pan for the drop → jar move */
        const cam = E.inOut(seg(p, .6, .68)) * H * .62;
        const fY = H * .57, mouthY = fY - F * .5, tipY = fY + F * .55, stemY = fY + F * .32;

        /* 2–4 · ingredients: rest → grid → cluster → into funnel */
        ings.forEach((el, i) => {
          const drift = seg(p, 0, .2) * H * .14;
          let [x, y] = [rest[i][0], rest[i][1] + drift], s = mob ? .6 : .72, r = restRot[i], o = 1;
          const tr = E.inOut(seg(p, .07 + i * .012, .19 + i * .012));
          x = lerp(x, grid[i][0], tr); y = lerp(y, grid[i][1], tr) - Math.sin(tr * Math.PI) * H * .08;
          s = lerp(s, 1, tr); r = lerp(r, 0, tr);
          const tc = E.inOut(seg(p, .29 + i * .008, .41 + i * .008));
          if (tc > 0) {
            const [gx, gy] = grid[i], [cx, cy] = clus[i];
            const side = gx < W / 2 - 1 ? -1 : gx > W / 2 + 1 ? 1 : (i < 3 ? -1 : 1);
            const mx = (gx + cx) / 2 + side * Math.abs(gy - cy) * .45, my = (gy + cy) / 2 + Math.abs(gx - cx) * .15;
            x = bez(gx, mx, cx, tc); y = bez(gy, my, cy, tc); s = lerp(1, .62, tc); r = side * Math.sin(tc * Math.PI) * 24;
          }
          const tf = E.in(seg(p, .47 + i * .011, .54 + i * .011));
          if (tf > 0) {
            x = lerp(clus[i][0], W / 2 + (clus[i][0] - W / 2) * .2, tf); y = lerp(clus[i][1], mouthY + F * .18, tf);
            s = lerp(.62, .28, tf); o = 1 - seg(tf, .55, 1); r += tf * 40 * (i % 2 ? 1 : -1);
          }
          putM(el, x, y, s, r, o);
          const lo = seg(p, .17, .22) * (1 - seg(p, .26, .3));
          put(labels[i], grid[i][0], grid[i][1] + S * .62 + (1 - seg(p, .17, .22)) * 14, 1, 0, lo);
        });

        /* 4 · funnel + BLENDS behind the stem */
        const fr = E.out(seg(p, .37, .47));
        put(funnel, W / 2, lerp(H + F, fY, fr) - cam * 1.3, 1, 0, (fr > 0 ? 1 : 0) * (1 - seg(p, .65, .7)));
        const bw = seg(p, .5, .57);
        put(blendsWord, W / 2, stemY - cam * 1.3, lerp(.88, 1, E.out(bw)), 0, bw * (1 - seg(p, .64, .69)));

        /* 5 · amber drop forms at the tip and falls */
        const jarWorld = H * .66 + H * .62;
        const jarMouth = jarWorld - J * .42;
        const form = E.back(seg(p, .56, .6)), hang = seg(p, .585, .612), fall = E.in(seg(p, .612, .69));
        const dropWorld = lerp(tipY + 14 + hang * 10, jarMouth, fall);
        const stretch = 1 + hang * .28 * (1 - seg(p, .612, .625)) + Math.sqrt(fall) * .32 * (1 - seg(p, .684, .69));
        put2(drop, W / 2, dropWorld - cam, form / Math.sqrt(stretch), form * stretch, 0, (form > 0 ? 1 : 0) * (1 - seg(p, .686, .694)));
        const rk = seg(p, .69, .74);
        put2(ripple, W / 2, jarMouth - cam, lerp(.3, 1.8, rk), lerp(.3, 1.4, rk), 0, rk > 0 && rk < 1 ? 1 - rk : 0);
        const sk = seg(p, .688, .73);
        splashes.forEach((d, i) => {
          const a = Math.PI * (.12 + .76 * i / (splashes.length - 1)), R = J * (.32 + (i % 3) * .1);
          const x = W / 2 + Math.cos(a) * R * sk, y = jarMouth - cam - Math.sin(a) * R * 1.3 * sk + sk * sk * R * 1.1;
          put(d, x, y, 1 - sk * .5, 0, sk > 0 && sk < 1 ? 1 - sk * sk : 0);
        });

        /* 6–7 · jar, lid bounce, finale on pedestals */
        const fin = E.inOut(seg(p, .8, .92));
        const sc = lerp(1, Jf / J, fin);
        const tY = lerp(jarWorld - cam, H - pedH[1] - Jf * 1.2 * .5, fin);
        const imp = Math.sin(seg(p, .69, .72) * Math.PI) + Math.sin(seg(p, .762, .78) * Math.PI) * .6;
        put2(jar.t, W / 2, tY + imp * J * .012, sc * (1 + imp * .035), sc * (1 - imp * .045), 0, 1);
        const seat = y => y - J * sc * .613;
        const ld = E.bounce(seg(p, .72, .79)), wob = seg(p, .785, .84);
        put(lid.t, W / 2, lerp(-J * .6, seat(tY), ld) + imp * J * .02, sc, (1 - ld) * 10 + Math.sin(wob * Math.PI * 4) * 5 * (1 - wob), p > .715 ? 1 : 0);
        const vis = seg(p, .9, .96);
        steams.forEach((st, i) => {
          const ph = (p * 16 + i / steams.length) % 1;
          st.style.width = Jf * .32 + 'px';
          put(st, W / 2 + Math.sin(ph * Math.PI * 2 + i * 2) * Jf * .1, tY - Jf * 1.05 - ph * Jf * .35, .45 + ph * .4, Math.sin(ph * 6 + i) * 8, Math.sin(ph * Math.PI) * .45 * vis);
        });

        const sideJar = (k, i, from, a, b) => {
          const t = E.out(seg(p, a, b));
          const y = H - pedH[i] - Jf * 1.2 * .5;
          const x = lerp(from, pedX[i], t);
          put(jar[k], x, y, Jf / J, (1 - t) * (from < W / 2 ? -14 : 14), t > 0 ? 1 : 0);
          put(lid[k], x, y - Jf * .613, Jf / J, (1 - t) * (from < W / 2 ? -14 : 14), t > 0 ? 1 : 0);
        };
        sideJar('c', 0, -J, .84, .93);
        sideJar('a', 2, W + J, .86, .95);
        peds.forEach((pd, i) => {
          const t = E.out(seg(p, .8 + i * .02, .9 + i * .02));
          pd.style.transform = `translate3d(${(pedX[i] - PW / 2).toFixed(1)}px,${lerp(H + 40, H - pedH[i], t).toFixed(1)}px,0)`;
        });
        const top = H < 520 ? 56 : Math.max(90, H * .12);
        put(finTitle, W / 2, top + finH / 2 + (1 - seg(p, .86, .93)) * 30, 1, 0, seg(p, .86, .93));
        put(finBtn, W / 2, top + finH + (H < 520 ? 30 : 50) + (1 - seg(p, .9, .96)) * 20, 1, 0, seg(p, .9, .96));
        finBtn.style.pointerEvents = p > .9 ? 'auto' : 'none';
      }
    };
  };

  /* ---------- BLENDS: intro with floating ingredients ---------- */
  SCENES.floatIntro = stage => {
    const ings = $$('.ing', stage), head = $('.intro-copy', stage);
    const hl = $('.hill', stage) ? hills(stage) : null;
    let W, H, S, pos;
    return {
      resize(w, h) {
        W = w; H = h; S = clamp(Math.min(W * .12, H * .16), 64, 150);
        stage.style.setProperty('--s', S + 'px');
        hl && hl.resize(W, H);
        const rx = Math.min(W * .4, 560), ry = H * .33;
        if (H < 520 && W > H) {
          const slots = [[.07, .32], [.07, .58], [.07, .84], [.93, .32], [.93, .58], [.93, .84]];
          pos = ings.map((_, i) => slots[i % 6].map((v, k) => v * (k ? H : W)));
          S = clamp(H * .16, 44, 70); stage.style.setProperty('--s', S + 'px');
        } else if (W < 640) {
          const slots = [[.18, .17], [.5, .13], [.82, .19], [.2, .86], [.52, .9], [.82, .84]];
          pos = ings.map((_, i) => [slots[i % 6][0] * W, slots[i % 6][1] * H + 30]);
          S = clamp(W * .16, 52, 80); stage.style.setProperty('--s', S + 'px');
        } else pos = ings.map((_, i) => { const a = i / ings.length * Math.PI * 2 + .3; return [W / 2 + Math.cos(a) * rx, H * .5 + Math.sin(a) * ry]; });
      },
      update(p) {
        hl && hl.update(p, E.inOut(seg(p, .35, 1)) * .6);
        ings.forEach((el, i) => {
          const a = p * Math.PI * 1.2 + i;
          const sp = 1 + E.inOut(seg(p, .4, 1)) * .5;
          const x = W / 2 + (pos[i][0] - W / 2) * sp + Math.sin(a) * 18;
          const y = H * .5 + (pos[i][1] - H * .5) * sp + Math.cos(a * 1.3) * 22 - p * H * .1;
          putM(el, x, y, .9, Math.sin(a) * 14 + p * 40 * (i % 2 ? 1 : -1), 1 - seg(p, .7, 1));
        });
        put(head, W / 2, H * (hl && H > W * 1.3 ? .38 : .5) - E.inOut(seg(p, .4, 1)) * H * .2, lerp(1, .94, seg(p, .4, 1)), 0, 1 - seg(p, .75, 1));
      }
    };
  };

  /* ---------- BLENDS: one pinned scene per blend ---------- */
  SCENES.blend = stage => {
    const jar = $('.jar', stage), lid = $('.lid', stage), ings = $$('.ing', stage), copy = $('.copy', stage);
    let W, H, J, S, jx, jy, mob;
    return {
      resize(w, h) {
        W = w; H = h; mob = W < 760;
        if (mob) {
          copy.style.left = '6vw'; copy.style.width = '88vw';
          const top = Math.max(H * .44, H - copy.offsetHeight - 22), room = top - 78;
          copy.style.top = top + 'px';
          J = clamp(Math.min(W * .38, room * .5), 84, 200);
          jx = W / 2; jy = 78 + room * .62;
        } else { J = clamp(Math.min(W * .24, H * .36), 120, 300); jx = W * .27; jy = H * .56; }
        S = J * .5;
        jar.style.width = lid.style.width = J + 'px';
        ings.forEach(i => i.style.width = S + 'px');
        if (mob) { /* placed above */ }
        else { copy.style.left = W * .56 + 'px'; copy.style.top = H * .5 - copy.offsetHeight / 2 + 'px'; copy.style.width = Math.min(W * .4, 460) + 'px'; }
      },
      update(p) {
        const tin = E.out(seg(p, .02, .22));
        const x = lerp(-J, jx, tin), r = (1 - tin) * -16;
        put(jar, x, jy, 1, r, tin > 0 ? 1 : 0);
        const seat = jy - J * .613, lift = E.back(seg(p, .2, .34));
        put(lid, x + lift * J * .2, Math.max(seat - lift * J * .36, mob ? 70 + J * .3 : 0), 1, r - lift * 16, tin > 0 ? 1 : 0);
        const mouth = [jx, jy - J * .45];
        ings.forEach((el, i) => {
          const e = E.out(seg(p, .28 + i * .05, .44 + i * .05));
          const th = i / ings.length * Math.PI * 2 + p * Math.PI * 3;
          const ox = jx + Math.cos(th) * J * (mob ? .95 : .9), oy = jy - J * .12 + Math.sin(th) * J * .34;
          const front = Math.sin(th) > 0;
          el.style.zIndex = front ? 4 : 1;
          putM(el, lerp(mouth[0], ox, e), lerp(mouth[1], oy, e) - Math.sin(e * Math.PI) * J * .3, e * (.85 + .18 * Math.sin(th)), th * 20, e > 0 ? 1 : 0, front ? 0 : 1.1);
        });
        const c = seg(p, .34, .48);
        copy.style.opacity = c; copy.style.transform = `translate3d(0,${((1 - c) * 30).toFixed(1)}px,0)`;
      }
    };
  };

  /* ---------- line-up of jars (blends ending / shop hero) ---------- */
  SCENES.lineup = (stage, sec) => {
    const jars = $$('.jar', stage), lids = $$('.lid', stage), peds = $$('.pedestal', stage), head = $('.lineup-copy', stage);
    const drop = sec.dataset.mode === 'drop';
    let W, H, J, PW, pedH, xs, hh;
    return {
      resize(w, h) {
        W = w; H = h;
        J = H < 520 ? clamp(H * .2, 56, 110) : clamp(Math.min(W * .22, H * .24), 92, 250); PW = J * 1.18;
        const gap = Math.min(W * .3, J * 1.7);
        xs = [W / 2 - gap, W / 2, W / 2 + gap];
        pedH = peds.length ? (H < 520 ? [H * .12, H * .17, H * .09] : [H * .2, H * .28, H * .15]) : [H * .14, H * .14, H * .14];
        if (H < 520) xs = [W / 2 - Math.min(W * .3, J * 2.2), W / 2, W / 2 + Math.min(W * .3, J * 2.2)];
        jars.concat(lids).forEach(e => e.style.width = J + 'px');
        peds.forEach((pd, i) => { pd.style.width = PW + 'px'; pd.style.height = pedH[i] + 30 + 'px'; pd.style.transform = `translate3d(${xs[i] - PW / 2}px,${H - pedH[i]}px,0)`; });
        hh = head.offsetHeight;
      },
      update(p) {
        put(head, W / 2, (H < 520 ? 64 : Math.max(100, H * .14)) + hh / 2, 1, 0, drop ? 1 : seg(p, .05, .3));
        jars.forEach((j, i) => {
          const y = H - pedH[i] - J * .6;
          let t, yy, o;
          if (drop) { t = E.bounce(seg(p, .1 + i * .2, .3 + i * .2)); yy = lerp(-J * 1.2, y, t); o = seg(p, .1 + i * .2, .12 + i * .2); }
          else { t = E.out(seg(p, .1 + i * .12, .45 + i * .12)); yy = lerp(H + J, y, t); o = t > 0 ? 1 : 0; }
          const u = seg(p, .1 + i * .2, .3 + i * .2), hit = drop ? Math.max(0, 1 - Math.abs(u - .364) / .06) + Math.max(0, 1 - Math.abs(u - .727) / .05) * .5 : 0;
          put2(j, xs[i], yy + hit * J * .02, 1 + hit * .05, 1 - hit * .06, 0, o);
          put(lids[i], xs[i], yy - J * .613 + hit * J * .05, 1, drop ? Math.sin(seg(u, .72, 1) * Math.PI * 3) * 4 * (1 - u) : 0, o);
        });
      }
    };
  };

  /* ---------- HARVESTS: seasonal timeline across the hills ---------- */
  SCENES.timeline = stage => {
    const track = $('.track', stage), far = $('.far', stage), strip = $('.strip', stage);
    const stations = $$('.station', stage), leaves = $$('.fall-leaf', stage);
    const month = $('#month', stage), monthBar = $('#month-bar', stage);
    const path = $('#route', stage), maskPath = $('#route-mask', stage), svg = $('svg.route', stage);
    const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    const mOf = stations.map(s => +s.dataset.month);
    const seed = leaves.map((_, i) => ({ x: (i * 137.5 % 100) / 100, sp: .7 + (i * 53 % 7) / 10, ph: (i * 29 % 11) / 11, d: i % 2 ? 1 : -1, sz: 18 + (i * 7 % 18) }));
    let W, H, S, sp, xs, camEnd, hillH, ground, stemH, plen = 1, trackW;
    return {
      resize(w, h) {
        W = w; H = h;
        S = clamp(Math.min(W * .14, H * .17), 70, 150);
        sp = Math.max(W * .62, 420);
        xs = stations.map((_, i) => W * .78 + i * sp);
        camEnd = xs[xs.length - 1] - W / 2;
        trackW = camEnd + W + 40;
        hillH = clamp(H * .4, 180, 400);
        ground = H - hillH * .4; stemH = clamp(H * .12, 50, 120);
        track.style.width = trackW + 'px';
        strip.style.height = hillH + 'px'; strip.style.backgroundSize = `auto ${hillH}px`;
        far.style.width = trackW * .5 + W + 'px'; far.style.height = hillH * 1.1 + 'px'; far.style.backgroundSize = `auto ${hillH * 1.1}px`;
        stations.forEach((s, i) => {
          s.style.left = xs[i] + 'px'; s.style.top = ground + 'px';
          s.style.setProperty('--s', S + 'px'); s.style.setProperty('--stem', stemH + 'px');
        });
        const yTop = ground - stemH - S - 90;
        const pts = xs.map((x, i) => [x, yTop + (i % 2 ? -26 : 18)]);
        let d = `M${pts[0][0]} ${pts[0][1]}`;
        for (let i = 1; i < pts.length; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]; const mx = (x0 + x1) / 2; d += ` C${mx} ${y0 - 60} ${mx} ${y1 - 60} ${x1} ${y1}`; }
        svg.setAttribute('width', trackW); svg.setAttribute('height', H); svg.setAttribute('viewBox', `0 0 ${trackW} ${H}`);
        path.setAttribute('d', d); maskPath.setAttribute('d', d);
        plen = maskPath.getTotalLength();
        maskPath.style.strokeDasharray = plen;
      },
      update(p) {
        const q = seg(p, .02, .9), cam = (q * .8 + (q * q * (3 - 2 * q)) * .2) * camEnd, cw = cam + W / 2;
        track.style.transform = `translate3d(${-cam.toFixed(1)}px,0,0)`;
        far.style.transform = `translate3d(${(-cam * .5).toFixed(1)}px,0,0)`;
        let m;
        if (cw <= xs[0]) m = lerp(0, mOf[0] - 1, clamp(cw / xs[0]));
        else if (cw >= xs[xs.length - 1]) m = lerp(mOf[mOf.length - 1] - 1, 11, seg(p, .9, 1));
        else { let k = 0; while (cw > xs[k + 1]) k++; m = lerp(mOf[k] - 1, mOf[k + 1] - 1, (cw - xs[k]) / (xs[k + 1] - xs[k])); }
        const mi = clamp(Math.floor(m + .5), 0, 11);
        if (month.textContent !== MONTHS[mi]) month.textContent = MONTHS[mi];
        monthBar.style.transform = `scaleX(${((m + 1) / 12).toFixed(3)})`;
        stations.forEach((s, i) => {
          const g = seg(cw, xs[i] - sp * .55, xs[i] - sp * .05);
          s.style.setProperty('--g1', E.out(seg(g, 0, .5)).toFixed(3));
          s.style.setProperty('--g2', E.back(seg(g, .35, .85)).toFixed(3));
          s.style.setProperty('--g3', seg(g, .7, 1).toFixed(3));
        });
        maskPath.style.strokeDashoffset = (plen * (1 - clamp((cw - xs[0]) / (xs[xs.length - 1] - xs[0])))).toFixed(1);
        leaves.forEach((l, i) => {
          const s = seed[i];
          const y = ((p * s.sp * H * 7 + s.ph * (H + 140)) % (H + 140)) - 70;
          const x = s.x * W + Math.sin(p * 14 * s.sp + s.ph * 6) * 50;
          l.style.width = s.sz + 'px';
          const flip = Math.cos(p * 40 * s.sp + s.ph * 9);
          put2(l, x, y, .3 + .7 * Math.abs(flip), 1, p * 600 * s.d + s.ph * 360 + flip * 25, .9);
        });
      }
    };
  };

  /* ---------- HARVESTS: ingredients gather into a basket ---------- */
  SCENES.basket = stage => {
    const ings = $$('.ing', stage), basket = $('.basket', stage), head = $('.basket-copy', stage);
    let W, H, S, B, start, heap, hh;
    return {
      resize(w, h) {
        W = w; H = h; S = clamp(Math.min(W * .13, H * .15), 64, 140); B = clamp(Math.min(W * .5, H * .5), 240, 520);
        stage.style.setProperty('--s', S + 'px'); basket.style.width = B + 'px';
        start = ings.map((_, i) => [W * (.1 + i * .16), H * .62 + (i % 2 ? -1 : 1) * H * .08]);
        const rim = H - B * .7 * .55 - B * .2;
        heap = ings.map((_, i) => [W / 2 + (i - 2.5) * B * .12, rim + (i % 2 ? -S * .25 : S * .05) - Math.abs(i - 2.5) * -4]);
        hh = head.offsetHeight;
      },
      update(p) {
        put(basket, W / 2, H - B * .7 * .5 + (1 - E.out(seg(p, 0, .25))) * B, 1, 0, 1);
        ings.forEach((el, i) => {
          const t = E.inOut(seg(p, .15 + i * .06, .5 + i * .06));
          const [x0, y0] = start[i], [x1, y1] = heap[i];
          putM(el, bez(x0, (x0 + x1) / 2, x1, t), bez(y0, Math.min(y0, y1) - H * .3, y1, t), lerp(.9, .8, t), (1 - t) * (i % 2 ? 20 : -20) + Math.sin(t * Math.PI) * 120 * (i % 2 ? 1 : -1), 1);
        });
        put(head, W / 2, Math.max(100, H * .14) + hh / 2, 1, 0, seg(p, .55, .8));
        head.style.pointerEvents = p > .6 ? 'auto' : 'none';
      }
    };
  };

  /* ---------- STORES: teapot pours, colour fills the screen ---------- */
  SCENES.pour = stage => {
    const pot = $('.teapot', stage), stream = $('.stream', stage), fill = $('.fill', stage), head = $('.pour-copy', stage), drops = $$('.splash', stage);
    let W, H, T, px, py, D, hh;
    return {
      resize(w, h) {
        W = w; H = h; T = clamp(Math.min(W * .42, H * .4), H < 520 ? 110 : 200, 460);
        pot.style.width = T + 'px';
        px = W < 700 ? W * .42 : W * .36; py = Math.max(H * .3, 66 + T * .42);
        D = Math.hypot(W, H) * 2.3; fill.style.width = fill.style.height = D + 'px';
        hh = head.offsetHeight;
      },
      update(p) {
        const tilt = E.inOut(seg(p, .04, .28)) * 40;
        put(pot, px, py, 1, tilt, 1);
        const a = tilt * Math.PI / 180, k = T / 360, lx = 168 * k, ly = -58 * k;
        const tx = px + lx * Math.cos(a) - ly * Math.sin(a), ty = py + lx * Math.sin(a) + ly * Math.cos(a);
        const len = H - ty + 20, g = E.in(seg(p, .2, .4));
        stream.style.height = len + 'px';
        stream.style.transform = `translate3d(${(tx - 6).toFixed(1)}px,${ty.toFixed(1)}px,0) scale(${(1 + Math.sin(p * 160) * .18 - g * .1).toFixed(3)},${g.toFixed(3)})`;
        const sv = seg(p, .36, .4) * (1 - seg(p, .5, .56));
        drops.forEach((d, i) => {
          const ph = (p * 40 + i / drops.length) % 1, a = Math.PI * (.2 + .6 * ((i * 37) % drops.length) / drops.length), R = 60 + (i % 3) * 30;
          put(d, tx + Math.cos(a) * R * ph, H - 8 - Math.sin(a) * R * 1.4 * ph + ph * ph * R * 1.2, 1 - ph * .5, 0, sv * (1 - ph));
        });
        stream.style.opacity = g > 0 ? 1 - seg(p, .8, .9) : 0;
        const f = E.inOut(seg(p, .38, .85));
        fill.style.transform = `translate3d(${(tx - D / 2).toFixed(1)}px,${(H - D / 2).toFixed(1)}px,0) scale(${f.toFixed(4)})`;
        const dist = Math.hypot(W / 2 - tx, H * .66 - H), c = clamp((f * D / 2 - dist + 80) / 160);
        head.style.color = mix('#5A3A2E', '#FFF8F1', c);
        put(head, W / 2, H * .66, 1, 0, 1);
        put(pot, px, py - E.inOut(seg(p, .82, 1)) * H * .6, 1, tilt * (1 - seg(p, .82, 1)), 1);
      }
    };
  };

  /* ---------- STORES: route draws, pins fall and ripple ---------- */
  SCENES.map = stage => {
    const svg = $('svg.map', stage), segs = $$('.route-seg', stage), pins = $$('.pin', stage), rips = $$('.rip', stage);
    const cards = $$('.store-card', stage), eyebrow = $('.map-eyebrow', stage);
    const ts = pins.map((_, i) => .12 + i * .22);
    const P = pins.map(p => [+p.dataset.x, +p.dataset.y]);
    let W, H, mob, short, lens, ch;
    cards.forEach((c, i) => c.addEventListener('click', () => {
      cards.forEach(k => k.classList.toggle('active', k === c));
      pins.forEach((k, j) => k.classList.toggle('active', j === i));
    }));
    return {
      resize(w, h) {
        W = w; H = h; mob = H > W * 1.1 || W < 560; short = !mob && H < 560;
        svg.setAttribute('viewBox', mob ? '95 50 790 700' : '0 0 1000 760');
        if (mob) Object.assign(svg.style, { left: '2vw', top: '64px', width: '96vw', height: H * .54 + 'px' });
        else if (short) Object.assign(svg.style, { left: '2vw', top: '60px', width: W * .5 + 'px', height: H - 70 + 'px' });
        else Object.assign(svg.style, { left: '3vw', top: '80px', width: W * .56 + 'px', height: H - 120 + 'px' });
        lens = segs.map(s => { const l = s.getTotalLength(); s.style.strokeDasharray = l; return l; });
        const cw = mob ? Math.min(W * .88, 380) : short ? Math.min(W * .4, 340) : Math.min(W * .34, 360);
        cards.forEach(c => c.style.width = cw + 'px');
        ch = cards[0].offsetHeight;
      },
      update(p) {
        segs.forEach((s, k) => { s.style.strokeDashoffset = (lens[k] * (1 - seg(p, ts[k] + .04, ts[k + 1] - .04))).toFixed(1); });
        pins.forEach((pin, i) => {
          const f = E.in(seg(p, ts[i] - .05, ts[i]));
          const sq = Math.sin(seg(p, ts[i], ts[i] + .03) * Math.PI);
          pin.setAttribute('transform', `translate(${P[i][0]} ${(P[i][1] - (1 - f) * 260).toFixed(1)}) scale(${(1 + .2 * sq).toFixed(3)} ${(f < 1 ? 1 + (1 - f) * .25 : 1 - .3 * sq).toFixed(3)})`);
          pin.style.opacity = f > 0 ? 1 : 0;
          const r = seg(p, ts[i], ts[i] + .07);
          rips[i].setAttribute('transform', `translate(${P[i][0]} ${P[i][1]}) scale(${lerp(.2, 2.6, r).toFixed(3)})`);
          rips[i].style.opacity = r > 0 && r < 1 ? 1 - r : 0;
        });
        if (eyebrow) put(eyebrow, mob ? W / 2 : short ? W * .55 + eyebrow.offsetWidth / 2 : W * .62 + eyebrow.offsetWidth / 2, mob ? H * .62 : short ? H * .3 : Math.max(96, H * .12), 1, 0, seg(p, .02, .1));
        cards.forEach((c, i) => {
          const a = E.out(seg(p, ts[i] - .04, ts[i] + .04));
          if (mob || short) {
            const next = ts[i + 1] ?? 2;
            const o = a * (1 - seg(p, next - .04, next));
            if (short) put(c, W * .55 + c.offsetWidth / 2, H * .3 + 30 + ch / 2 + (1 - a) * 30, 1, 0, o);
            else put(c, W / 2, H * .62 + 40 + ch / 2 + (1 - a) * 30, 1, 0, o);
            c.style.pointerEvents = o > .5 ? 'auto' : 'none';
          } else {
            put(c, W * .62 + c.offsetWidth / 2 + (1 - a) * 60, Math.max(96, H * .12) + 44 + i * (ch + 14) + ch / 2, 1, 0, a);
            c.style.pointerEvents = a > .5 ? 'auto' : 'none';
          }
        });
      }
    };
  };

  /* =========================================================
     ENGINE
     ========================================================= */
  const scenes = $$('.scene[data-scene]').map(sec => {
    const ctl = SCENES[sec.dataset.scene]?.($('.stage', sec), sec);
    return ctl ? { sec, ctl, top: 0, h: 0, last: -1 } : null;
  }).filter(Boolean);
  const bgSecs = $$('[data-bg]');
  const nav = $('.nav');
  let vh = innerHeight, dirty = true, lastY = -1;

  function measure() {
    vh = innerHeight;
    const y = scrollY;
    scenes.forEach(s => {
      const st = $('.stage', s.sec);
      s.ctl.resize(st.clientWidth, st.clientHeight);
      const r = s.sec.getBoundingClientRect();
      s.top = r.top + y; s.h = s.sec.offsetHeight; s.last = -1;
    });
    bgSecs.forEach(b => { const r = b.getBoundingClientRect(); b._top = r.top + y; b._h = b.offsetHeight; });
    dirty = true;
  }

  let settle = 0;
  function frame() {
    const y = scrollY;
    if (y === lastY && !dirty) {
      /* one extra pass after scrolling stops so motion blur settles to sharp */
      if (settle > 0 && --settle === 0) scenes.forEach(s => { if (s.last >= 0 && s.last <= 1 && !reduced) s.ctl.update(s.last); });
      return;
    }
    lastY = y; dirty = false; settle = 3;
    scenes.forEach(s => {
      if (reduced) return;
      if (y + vh < s.top - vh || y > s.top + s.h + vh) return;
      const p = clamp((y - s.top) / Math.max(1, s.h - vh));
      if (p !== s.last) { s.last = p; s.ctl.update(p); }
    });
    /* background colour blending */
    let cur = -1;
    bgSecs.forEach((b, i) => { if (b._top <= y + vh * .5) cur = i; });
    if (cur >= 0) {
      const b = bgSecs[cur], prev = bgSecs[cur - 1];
      const from = prev ? (prev.dataset.bg2 || prev.dataset.bg) : b.dataset.bg;
      let c = mix(from, b.dataset.bg, clamp((y + vh * .5 - b._top) / (vh * .6)));
      if (b.dataset.bg2) {
        const p = clamp((y - b._top) / Math.max(1, b._h - vh));
        const t = seg(p, +(b.dataset.bgAt || .5), 1);
        if (t > 0) c = mix(b.dataset.bg, b.dataset.bg2, t);
      }
      document.body.style.backgroundColor = c;
    }
    nav && nav.classList.toggle('solid', y > 30);
    lazy(y);
    rises();
  }

  /* lazy-load: images with data-src load when their section is within 2.5 screens */
  const lazies = $$('[data-src]');
  function lazy(y) {
    for (const img of lazies) {
      if (img.src && img.dataset.loaded) continue;
      const r = img.closest('section')?.getBoundingClientRect();
      if (!r || r.top < vh * 2.5) { img.src = img.dataset.src; img.dataset.loaded = 1; }
    }
  }

  /* scroll-driven rise for normal-flow cards (.rise) */
  function rises() {
    for (const el of $$('.rise')) {
      const r = el.getBoundingClientRect();
      const t = reduced ? 1 : E.out(clamp((vh - r.top) / (vh * .28) - (+el.dataset.col || 0) * .14));
      el.style.opacity = t; el.style.transform = `translate3d(0,${((1 - t) * 60).toFixed(1)}px,0)`;
    }
  }

  /* Lenis smooth scrolling */
  let lenis = null;
  if (!reduced && window.Lenis) {
    lenis = new Lenis({ lerp: .14, smoothWheel: true, wheelMultiplier: 1.35, touchMultiplier: 1.5 });
  }
  function raf(t) { lenis && lenis.raf(t); frame(); requestAnimationFrame(raf); }

  /* reduced motion: final state of each scene, simple fade */
  function initReduced() {
    scenes.forEach(s => { const st = $('.stage', s.sec); s.ctl.resize(st.clientWidth, st.clientHeight); s.ctl.update(1); st.classList.add('fade-in'); });
  }

  let rt;
  addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { measure(); reduced && initReduced(); }, 120); });
  addEventListener('load', measure);
  document.fonts?.ready.then(measure);
  measure();
  if (reduced) initReduced();
  requestAnimationFrame(raf);

  /* =========================================================
     NAV, MENU, PAGE TRANSITIONS
     ========================================================= */
  const menuBtn = $('.menu-btn');
  menuBtn && menuBtn.addEventListener('click', () => {
    const open = document.body.classList.toggle('menu-open');
    menuBtn.setAttribute('aria-expanded', open);
    open ? lenis?.stop() : lenis?.start();
  });

  /* terracotta drop expands from the click point, then the new page fades in from it */
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href]');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || a.target === '_blank') return;
    const href = a.getAttribute('href');
    if (!/^[\w-]+\.html(#.*)?$/.test(href) || reduced) return;
    e.preventDefault();
    const d = document.createElement('div');
    d.className = 'drop-fx';
    const size = Math.hypot(innerWidth, innerHeight) * 2.2;
    Object.assign(d.style, { left: e.clientX + 'px', top: e.clientY + 'px', width: size + 'px', height: size + 'px' });
    document.body.appendChild(d);
    store.set('ember-transition', 1);
    const anim = d.animate([{ transform: 'translate(-50%,-50%) scale(0)', borderRadius: '50% 50% 50% 50% / 60% 60% 40% 40%' }, { transform: 'translate(-50%,-50%) scale(1)', borderRadius: '50%' }], { duration: 650, easing: 'cubic-bezier(.7,0,.3,1)', fill: 'forwards' });
    anim.onfinish = () => { location.href = href; };
  });
  if (store.get('ember-transition', 0)) {
    store.set('ember-transition', 0);
    const o = document.createElement('div'); o.className = 'page-in';
    document.body.appendChild(o); setTimeout(() => o.remove(), 900);
  }
  addEventListener('pageshow', e => { if (e.persisted) $$('.drop-fx').forEach(d => d.remove()); });

  /* =========================================================
     CART (front-end only)
     ========================================================= */
  const ED = window.EmberData;
  const PRODUCTS = ED.products().filter(p => p.visible !== false);
  const SETTINGS = ED.settings();
  const rs = n => 'Rs ' + n.toLocaleString('en-PK');
  let cart = store.get('emberleaf-cart', {});
  const countEl = $('.cart-count'), list = $('.cart-items'), totalEl = $('#cart-total');
  const thumb = p => ({ jar: `jar-${p.color}`, set: 'jar-terracotta', kit: 'jar-terracotta', pouch: 'pouch', spice: p.ing[0] }[p.kind] || 'tin');
  function renderCart() {
    const ids = Object.keys(cart).filter(id => cart[id] > 0 && PRODUCTS.find(p => p.id === id));
    const n = ids.reduce((s, id) => s + cart[id], 0);
    if (countEl) { countEl.textContent = n; countEl.hidden = n === 0; }
    if (!list) return;
    list.innerHTML = ids.length ? ids.map(id => {
      const p = PRODUCTS.find(x => x.id === id);
      return `<li><img src="${IMG}${thumb(p)}.svg" alt=""><div><b>${p.name}</b><div class="qty"><button data-q="-1" data-id="${id}" aria-label="Fewer">−</button><span>${cart[id]}</span><button data-q="1" data-id="${id}" aria-label="More">+</button></div></div><span>${rs(p.price * cart[id])}</span></li>`;
    }).join('') : '<li class="cart-empty" style="display:block">Your cart is empty — the blends are waiting.</li>';
    const note = $('#demo-note'); if (note && !note.dataset.lock) note.textContent = `Free delivery on orders over ${rs(SETTINGS.freeDelivery)}.`;
    totalEl.textContent = rs(ids.reduce((s, id) => s + PRODUCTS.find(p => p.id === id).price * cart[id], 0));
  }
  function add(id) { cart[id] = (cart[id] || 0) + 1; store.set('emberleaf-cart', cart); renderCart(); countEl.classList.remove('pop'); void countEl.offsetWidth; countEl.classList.add('pop'); }
  list && list.addEventListener('click', e => {
    const b = e.target.closest('[data-q]'); if (!b) return;
    cart[b.dataset.id] = Math.max(0, (cart[b.dataset.id] || 0) + +b.dataset.q);
    store.set('emberleaf-cart', cart); renderCart();
  });
  const openCart = o => { document.body.classList.toggle('cart-open', o); o ? lenis?.stop() : lenis?.start(); };
  $('.cart-btn')?.addEventListener('click', () => openCart(true));
  $$('[data-close-cart]').forEach(b => b.addEventListener('click', () => openCart(false)));
  addEventListener('keydown', e => { if (e.key === 'Escape') { openCart(false); document.body.classList.remove('menu-open'); lenis?.start(); } });
  const coForm = $('#checkout-form');
  $('#checkout')?.addEventListener('click', () => {
    if (!Object.values(cart).some(n => n > 0)) { $('#demo-note').textContent = 'Add something to your cart first.'; return; }
    coForm.hidden = false; $('#checkout').hidden = true; $('#co-name').focus();
  });
  coForm?.addEventListener('submit', e => {
    e.preventDefault();
    if (!coForm.reportValidity()) return;
    const items = Object.keys(cart).filter(id => cart[id] > 0).map(id => { const p = PRODUCTS.find(x => x.id === id); return p && { id, name: p.name, qty: cart[id], price: p.price }; }).filter(Boolean);
    const total = items.reduce((t, i) => t + i.qty * i.price, 0);
    const o = ED.addOrder({ date: new Date().toISOString(), customer: { name: $('#co-name').value.trim(), phone: $('#co-phone').value.trim(), city: $('#co-city').value.trim(), address: $('#co-address').value.trim() }, items, total, status: 'New' });
    const prods = ED.products(); items.forEach(i => { const p = prods.find(x => x.id === i.id); if (p) p.stock = Math.max(0, (p.stock ?? 0) - i.qty); }); ED.saveProducts(prods);
    cart = {}; store.set('emberleaf-cart', cart); renderCart();
    coForm.reset(); coForm.hidden = true; $('#checkout').hidden = false;
    const note = $('#demo-note'); note.dataset.lock = 1;
    note.textContent = `Order ${o.id} placed — thank you! (Demo shop: no payment taken.)`;
    setTimeout(() => { delete note.dataset.lock; }, 8000);
  });
  renderCart();

  /* product grid (shopping page) */
  const grid = $('#products');
  if (grid) {
    grid.innerHTML = PRODUCTS.map((p, i) => {
      const g = (imgs) => `<div class="group">${imgs}</div>`;
      const art = {
        jar: `<img class="peek a" src="${IMG}${p.ing[0]}.svg" alt="" style="bottom:130px"><img class="peek b" src="${IMG}${p.ing[1]}.svg" alt="" style="bottom:130px"><img class="p-jar" src="${IMG}jar-${p.color}.svg" alt="${p.name} jar"><img class="p-lid" src="${IMG}lid-${p.color}.svg" alt="" style="bottom:137px">`,
        set: g(`<img src="${IMG}jar-cream.svg" alt=""><img src="${IMG}jar-terracotta.svg" alt="" style="width:104px;position:relative;z-index:1"><img src="${IMG}jar-amber.svg" alt="">`),
        kit: g(`<img src="${IMG}jar-terracotta.svg" alt="" style="width:110px;position:relative;z-index:1"><img src="${IMG}tin.svg" alt="" style="width:76px">`),
        tin: g(`<img src="${IMG}tin.svg" alt="" style="width:80px"><img src="${IMG}tin.svg" alt="" style="width:96px;position:relative;z-index:1"><img src="${IMG}tin.svg" alt="" style="width:80px">`),
        tin1: g(`<img src="${IMG}tin.svg" alt="" style="width:120px">`),
        pouch: `<img class="peek a" src="${IMG}${p.ing[0]}.svg" alt="" style="bottom:120px"><img class="peek b" src="${IMG}${p.ing[1]}.svg" alt="" style="bottom:120px">` + g(`<img src="${IMG}pouch.svg" alt="" style="width:150px;position:relative;z-index:2">`),
        spice: `<div class="group" style="bottom:20px"><img src="${IMG}dish.svg" alt="" style="width:200px"></div><img class="p-spice" src="${IMG}${p.ing[0]}.svg" alt="${p.name}">`
      }[p.kind];
      return `<article class="product rise" data-i="${i}" data-cat="${p.cat}">
        <div class="p-art">${art}</div>
        <h3>${p.name}</h3><p>${p.desc}</p>
        <div class="p-foot"><span class="price">${rs(p.price)}</span>${p.stock > 0 ? `<button class="btn" data-add="${p.id}">Add to cart</button>` : '<button class="btn" disabled>Sold out</button>'}</div>${p.stock > 0 && p.stock < 10 ? `<p class="low">Only ${p.stock} left</p>` : ''}
      </article>`;
    }).join('');
    const setCols = () => { const n = getComputedStyle(grid).gridTemplateColumns.split(' ').length; $$('.product:not([hidden])', grid).forEach((c, i) => c.dataset.col = i % n); };
    const countEl2 = $('#shop-count');
    const filterBy = cat => {
      let n = 0;
      $$('.product', grid).forEach(c => { const show = cat === 'all' || c.dataset.cat === cat; c.hidden = !show; n += show; });
      $$('.shop-filters button').forEach(b => b.setAttribute('aria-pressed', b.dataset.cat === cat));
      countEl2.textContent = `${n} product${n === 1 ? '' : 's'}`;
      setCols(); dirty = true; lastY = -1; measure();
    };
    $$('.shop-filters button').forEach(b => b.addEventListener('click', () => filterBy(b.dataset.cat)));
    filterBy('all'); addEventListener('resize', setCols);
    grid.addEventListener('click', e => {
      const b = e.target.closest('[data-add]'); if (!b) return;
      const p = PRODUCTS.find(x => x.id === b.dataset.add);
      const from = b.closest('.product').querySelector('.p-art').getBoundingClientRect();
      const to = $('.cart-btn').getBoundingClientRect();
      flyTo(`${IMG}${p.ing[0]}.svg`, from.left + from.width / 2, from.top + from.height / 2, to.left + to.width / 2, to.top + to.height / 2, () => add(p.id));
    });
  }
  /** an ingredient flies in an arc into the cart icon */
  function flyTo(src, x0, y0, x1, y1, done) {
    if (reduced) { done(); return; }
    const img = new Image(); img.src = src; img.alt = '';
    Object.assign(img.style, { position: 'fixed', left: 0, top: 0, width: '80px', zIndex: 90, pointerEvents: 'none' });
    document.body.appendChild(img);
    const cx = (x0 + x1) / 2, cy = Math.min(y0, y1) - 180, frames = [];
    for (let i = 0; i <= 16; i++) {
      const t = i / 16;
      frames.push({ transform: `translate(${bez(x0, cx, x1, t) - 40}px,${bez(y0, cy, y1, t) - 40}px) rotate(${t * 300}deg) scale(${lerp(1, .25, t)})`, opacity: t > .92 ? 0 : 1 });
    }
    img.animate(frames, { duration: 900, easing: 'cubic-bezier(.45,0,.55,1)' }).onfinish = () => { img.remove(); done(); };
  }

  /* store search (UI only) */
  const sf = $('#store-search');
  sf && sf.addEventListener('submit', e => {
    e.preventDefault();
    const q = $('#store-q').value.trim().toLowerCase(), out = $('#search-result');
    const hit = $$('.store-card').find(c => c.textContent.toLowerCase().includes(q));
    out.textContent = !q ? 'Type a city to search.' : hit ? `Nearest tea room: ${hit.querySelector('h3').textContent} — ${hit.querySelector('p').textContent}` : `No tea room in “${q}” yet. We ship nationwide in 2–4 days.`;
  });
  $$('.year').forEach(y => y.textContent = new Date().getFullYear());
}

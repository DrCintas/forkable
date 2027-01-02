(async () => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  // "Updated 12 min ago"
  const agoText = (d) => { const m = Math.round((Date.now() - Date.parse(d)) / 60000); return m < 1 ? 'just now' : m < 60 ? `${m}m ago` : m < 1440 ? `${Math.round(m / 60)}h ago` : `${Math.round(m / 1440)}d ago`; };
  const paintAgo = () => $$('time[data-ago]').forEach((t) => (t.textContent = agoText(t.getAttribute('datetime'))));
  paintAgo(); setInterval(paintAgo, 30000);

  // Live bar. Only a dozen items are in the page at a time: when the first one has slid off,
  // it goes to the back of the queue. Starts before any data loads.
  const tk = $('#ticker');
  let addToBar = () => {};
  if (tk) {
    const bar = tk.parentElement, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isAd = (a) => a.classList.contains('tk-ad');
    const seen = new Set();
    const ads = [...tk.children].filter((a) => isAd(a) && !seen.has(a.outerHTML) && seen.add(a.outerHTML));
    let queue = [...tk.children], held = false, slide, timer, ad = 0;
    tk.replaceChildren();
    const fill = () => {
      while (queue.length && tk.children.length < 12) {
        const a = queue.shift(), t = $('time', a);
        if (t) t.textContent = agoText(t.getAttribute('datetime'));
        tk.append(a);
      }
    };
    const step = () => {
      const [first, second] = tk.children;
      if (!first || !second) return;
      const done = () => { first.remove(); queue.push(first); fill(); slide?.cancel(); step(); };
      // With "reduce motion" on, the headline changes every few seconds instead of sliding.
      if (calm) { timer = setTimeout(function tick() { if (held) timer = setTimeout(tick, 1000); else done(); }, 5000); return; }
      const px = second.getBoundingClientRect().left - first.getBoundingClientRect().left;
      slide = tk.animate([{ transform: 'translateX(0)' }, { transform: `translateX(${-px}px)` }], { duration: px / 55 * 1000, fill: 'forwards' });
      slide.onfinish = done;
      if (held) slide.pause();
    };
    const hold = (on) => { held = on; if (slide) on ? slide.pause() : slide.play(); };
    bar.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') hold(true); });
    bar.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') hold(false); });
    bar.addEventListener('focusin', (e) => { if (e.target.matches(':focus-visible')) hold(true); });
    bar.addEventListener('focusout', () => hold(false));
    // Mix extra items into the queue, keeping a sponsor in every fifth spot.
    addToBar = (htmls) => {
      const extra = htmls.map((h) => { const d = document.createElement('div'); d.innerHTML = h; return d.firstElementChild; });
      const content = [];
      queue.filter((a) => !isAd(a)).forEach((a, i) => { content.push(a); if (i % 3 === 2 && extra.length) content.push(extra.shift()); });
      content.push(...extra);
      const shown = [...tk.children];
      let since = shown.length - 1 - shown.findLastIndex(isAd);
      queue = [];
      for (const a of content) {
        if (ads.length && since >= 4) { queue.push(ads[ad++ % ads.length].cloneNode(true)); since = 0; }
        queue.push(a); since++;
      }
      fill();
    };
    fill(); step();
  }

  const boot = JSON.parse($('#fk-data').textContent);
  let D;
  try { D = await (await fetch(`${boot.base}/data.json?v=${boot.v}`)).json(); } catch { D = { cats: {}, tools: [] }; }
  D.base = boot.base;
  const L = (p) => D.base + p;
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const k = (n) => n >= 1e6 ? (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M' : n >= 1000 ? (n / 1000).toFixed(1).replace(/\.0$/, '') + 'k' : String(n);
  const hot = (t) => (t.w != null ? 1e9 + t.w : t.d);
  const sorters = { picks: (a, b) => a.p - b.p || a.ci - b.ci, hot: (a, b) => hot(b) - hot(a), new: (a, b) => a.a - b.a };

  function spark(s) {
    if (!s || s.length < 3) return '';
    const w = 84, h = 24, min = Math.min(...s), max = Math.max(...s), sp = max - min || 1;
    return `<svg class="spark" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true"><polyline points="${s.map((v, i) => `${(i / (s.length - 1) * w).toFixed(1)},${(h - 2 - (v - min) / sp * (h - 4)).toFixed(1)}`).join(' ')}"/></svg>`;
  }
  const favUrl = (u) => `https://www.google.com/s2/favicons?domain=${new URL(u).hostname}&sz=64`;
  const pickCard = ([n, u, line, badge]) => `<a class="pick" href="${esc(u)}" target="_blank" rel="noopener"><img class="pick-logo" src="${favUrl(u)}" width="36" height="36" alt="" loading="lazy"><span class="pick-body"><span class="pick-name">${esc(n)}${badge ? ` <span class="pick-badge">${esc(badge)}</span>` : ''}</span><span class="pick-line">${esc(line)}</span></span><span class="pick-go" aria-hidden="true">↗</span></a>`;
  function card(t) {
    const c = D.cats[t.c];
    return `<a class="card" href="${L(t.u)}" style="--c:${c.c}">
  <div class="card-top">${t.av ? `<img class="av" src="${esc(t.av)}&s=64" width="32" height="32" alt="" loading="lazy">` : ''}<div class="card-id"><span class="card-name">${esc(t.n)}</span><span class="card-repo">${esc(t.r)}</span></div></div>
  <p>${esc(t.t)}</p>
  <span class="sticker" style="--c:${c.c}">${c.e} ${esc(c.n)}</span>
  <div class="chips-row"><span class="chip">★ ${k(t.s)}</span>${t.w > 0 ? `<span class="chip hot">🔥 +${k(t.w)}/wk</span>` : `<span class="chip">⚡ ${k(t.d)}/day</span>`}${t.a <= 60 ? '<span class="chip new">New</span>' : ''}${spark(t.sp)}</div>
</a>`;
  }

  // What's on Hacker News right now, added to the live bar
  if (tk) {
    const AIre = /\b(ai|llms?|agents?|agentic|claude|gpt|openai|anthropic|gemini|mcp|models?|deepseek|qwen|llama|mistral|codex|cursor|copilot|chatbot|inference|transformers?|diffusion|rag|embeddings?|open[- ]?source|open[- ]?weights?)\b/i;
    const byRepo = new Map(D.tools.map((t) => [t.r.toLowerCase(), t]));
    const repoOf = (u) => { const m = /github\.com\/([\w.-]+\/[\w.-]+)/i.exec(u || ''); return m && byRepo.get(m[1].replace(/\.git$/, '').toLowerCase()); };
    const since = Math.floor(Date.now() / 1000) - 3 * 86400;
    Promise.all([
      fetch('https://hn.algolia.com/api/v1/search?tags=front_page&hitsPerPage=50').then((r) => r.json()).catch(() => ({ hits: [] })),
      fetch(`https://hn.algolia.com/api/v1/search_by_date?tags=story&query=github.com&hitsPerPage=100&numericFilters=created_at_i>${since},points>5`).then((r) => r.json()).catch(() => ({ hits: [] })),
    ]).then(([front, gh]) => {
      const seen = new Set(), out = [];
      const add = (h, t) => {
        if (seen.has(h.objectID)) return; seen.add(h.objectID);
        const title = esc(h.title || '').slice(0, 110);
        out.push(`<a class="tk hn" href="https://news.ycombinator.com/item?id=${h.objectID}" target="_blank" rel="noopener"><span class="tk-e">Y</span>${t ? `<b>${esc(t.n)}</b> is on Hacker News:` : 'On Hacker News:'} ${t ? title : `<b>${title}</b>`}</a>`);
      };
      gh.hits.forEach((h) => { const t = repoOf(h.url); if (t) add(h, t); });
      front.hits.filter((h) => AIre.test(h.title || '')).sort((a, b) => b.points - a.points).slice(0, 8).forEach((h) => add(h, repoOf(h.url)));
      if (out.length) addToBar(out.slice(0, 6));
    });
  }

  // Count-up numbers
  const countUp = (el) => {
    const to = +el.dataset.count, t0 = performance.now(), dur = 1200;
    const step = (t) => { const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3); el.textContent = Math.round(to * e).toLocaleString('en-US'); if (p < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  };
  // Animate leaderboards and counters when they scroll into view
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    if (e.target.dataset.count) countUp(e.target); else e.target.classList.add('in');
    io.unobserve(e.target);
  }), { threshold: 0.2 });
  $$('[data-count], .lb').forEach((el) => io.observe(el));

  // Leaderboard toggle
  $$('.lb-toggle button').forEach((b) => b.addEventListener('click', () => {
    const lb = b.closest('.lb'); lb.dataset.mode = b.dataset.mode;
    $$('.lb-toggle button', lb).forEach((x) => x.classList.toggle('on', x === b));
    $$('.lb-val', lb).forEach((v) => (v.textContent = v.dataset[b.dataset.mode === 'week' ? 'week' : 'total']));
  }));

  // Hero deck: this week's top 10, one card at a time
  const deck = $('#deck');
  if (deck) {
    const cards = $$('.dcard', deck), dots = $$('.deck-dots button', deck);
    let cur = 0, timer;
    const show = (n) => {
      cur = (n + cards.length) % cards.length;
      cards.forEach((c, i) => { const d = (i - cur + cards.length) % cards.length; c.dataset.pos = d < 3 ? d : 'x'; });
      dots.forEach((b, i) => b.classList.toggle('on', i === cur));
    };
    const play = () => { clearInterval(timer); if (!matchMedia('(prefers-reduced-motion: reduce)').matches) timer = setInterval(() => show(cur + 1), 4000); };
    $$('[data-deck]', deck).forEach((b) => b.addEventListener('click', () => { show(cur + +b.dataset.deck); play(); }));
    dots.forEach((b, i) => b.addEventListener('click', () => { show(i); play(); }));
    if (matchMedia('(hover: hover)').matches) { deck.addEventListener('mouseenter', () => clearInterval(timer)); deck.addEventListener('mouseleave', play); }
    let x0 = null;
    deck.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
    deck.addEventListener('touchend', (e) => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 40) { show(cur + (dx < 0 ? 1 : -1)); play(); } x0 = null; });
    show(0); play();
  }

  // Goal picker + sort (home)
  const grid = $('#grid');
  if (grid) {
    let goal = 'gems', sort = 'picks', shown = 18;
    const title = $('#grid-title'), more = $('#grid-more'), catLink = $('#grid-cat'), picksEl = $('#grid-picks');
    const render = () => {
      const list = D.tools.filter((t) => goal === 'gems' ? !t.e : t.c === goal).sort(sorters[sort]);
      const cards = list.slice(0, shown).map(card);
      grid.innerHTML = cards.join('');
      const picks = goal === 'gems' ? [] : D.cats[goal].p || [];
      picksEl.innerHTML = picks.length ? `<p class="picks-label">⭐ Best-known apps for this <small>paid or free</small></p><div class="picks">${picks.map(pickCard).join('')}</div><p class="picks-label">🧩 Best open-source tools</p>` : '';
      more.hidden = list.length <= shown;
      catLink.hidden = goal === 'gems';
      if (goal !== 'gems') catLink.href = L(`/category/${goal}/`);
      const btn = $(`.goal[data-goal="${goal}"]`);
      title.textContent = goal === 'gems' ? '⭐ Our top picks right now' : `${D.cats[goal].e} ${btn.querySelector('span:last-child').textContent.trim()}: ${list.length} tools`;
    };
    $$('.goal').forEach((b) => b.addEventListener('click', () => {
      goal = b.dataset.goal; shown = 18;
      $$('.goal').forEach((x) => x.classList.toggle('on', x === b));
      render();
      history.replaceState(null, '', goal === 'gems' ? location.pathname : '#' + goal);
      // Bring the results into view so the change is obvious (especially on phones).
      const bar = title.closest('.grid-bar'), r = bar.getBoundingClientRect();
      if (r.top < 80 || r.top > innerHeight * 0.45) bar.scrollIntoView({ behavior: 'smooth', block: 'start' });
      bar.classList.remove('flash'); void bar.offsetWidth; bar.classList.add('flash');
    }));
    $$('#pick .sorts button').forEach((b) => b.addEventListener('click', () => {
      sort = b.dataset.sort; $$('#pick .sorts button').forEach((x) => x.classList.toggle('on', x === b)); render();
    }));
    more.addEventListener('click', () => { shown += 18; render(); });
    const h = location.hash.slice(1);
    if (D.cats[h]) { const b = $(`.goal[data-goal="${h}"]`); if (b) b.click(); }
  }

  // Sort on category pages
  const ranked = $('.ranked[data-cat]');
  if (ranked) {
    $$('[data-local-sort] button').forEach((b) => b.addEventListener('click', () => {
      $$('[data-local-sort] button').forEach((x) => x.classList.toggle('on', x === b));
      const list = D.tools.filter((t) => t.c === ranked.dataset.cat).sort(sorters[b.dataset.sort]);
      ranked.innerHTML = list.map((t, i) => `<li><span class="rank">${i + 1}</span>${card(t)}</li>`).join('');
    }));
  }

  // Command palette search
  const pal = $('#palette'), pq = $('#pq'), pr = $('#pr');
  let sel = 0, results = [];
  const score = (t, q) => {
    const n = t.n.toLowerCase(), hay = (t.n + ' ' + t.r + ' ' + t.t + ' ' + D.cats[t.c].n).toLowerCase();
    const terms = q.split(/\s+/).filter(Boolean);
    if (!terms.every((w) => hay.includes(w))) return -1;
    return (n.startsWith(q) ? 1000 : n.includes(q) ? 500 : 0) + Math.log10(t.s + 1) * 10 + (t.w || 0) / 500;
  };
  const search = () => {
    const q = pq.value.toLowerCase().trim();
    results = q ? D.tools.map((t) => [score(t, q), t]).filter((x) => x[0] >= 0).sort((a, b) => b[0] - a[0]).slice(0, 12).map((x) => x[1])
                : D.tools.slice().sort(sorters.hot).slice(0, 8);
    sel = 0; paint();
  };
  const paint = () => {
    pr.innerHTML = results.length ? results.map((t, i) => `<li class="${i === sel ? 'sel' : ''}"><a href="${L(t.u)}">${t.av ? `<img class="av" src="${esc(t.av)}&s=56" width="28" height="28" alt="">` : '<span></span>'}<span><b>${esc(t.n)}</b><small>${esc(t.t)}</small></span><span class="sticker" style="--c:${D.cats[t.c].c}">${D.cats[t.c].e} ${esc(D.cats[t.c].n)}</span></a></li>`).join('')
      : `<li style="padding:14px;color:#74706a">Nothing yet. <a href="${L('/submit/')}">Suggest a tool →</a></li>`;
    const s = pr.querySelector('.sel'); if (s) s.scrollIntoView({ block: 'nearest' });
  };
  const open = (q = '') => { pal.hidden = false; pq.value = q; search(); pq.focus(); };
  const close = () => { pal.hidden = true; pq.blur(); };
  $$('[data-open-search]').forEach((b) => b.addEventListener('click', () => open()));
  pq.addEventListener('input', search);
  pal.addEventListener('click', (e) => { if (e.target === pal) close(); });
  document.addEventListener('keydown', (e) => {
    const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
    if (pal.hidden && ((e.key === '/' && !typing) || (e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey)))) { e.preventDefault(); open(); return; }
    if (pal.hidden) return;
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(sel + 1, results.length - 1); paint(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(sel - 1, 0); paint(); }
    else if (e.key === 'Enter' && results[sel]) location.href = L(results[sel].u);
  });
  const q0 = new URLSearchParams(location.search).get('q');
  if (q0) open(q0);

  // Tabs
  $$('[data-tabs]').forEach((tabs) => {
    const btns = $$('.tab-btns button', tabs), panels = $$('.tab-panel', tabs);
    btns.forEach((b, i) => b.addEventListener('click', () => { btns.forEach((x) => x.classList.toggle('on', x === b)); panels.forEach((p, j) => (p.hidden = j !== i)); }));
  });

  // Copy + share
  $$('[data-copy]').forEach((btn) => btn.addEventListener('click', async () => {
    const el = $(btn.dataset.copy);
    try { await navigator.clipboard.writeText(el.textContent.trim()); btn.textContent = 'Copied ✓'; } catch {}
    setTimeout(() => (btn.textContent = 'Copy'), 1800);
  }));
  $$('[data-share]').forEach((btn) => btn.addEventListener('click', async () => {
    const url = location.href.split('#')[0];
    if (navigator.share) { try { await navigator.share({ title: document.title, url }); return; } catch {} }
    try { await navigator.clipboard.writeText(url); btn.textContent = 'Link copied ✓'; setTimeout(() => (btn.textContent = 'Share'), 1800); } catch {}
  }));

  // Newsletter: hide the fallback once Beehiiv's form has sized itself; thank existing subscribers.
  $$('.nl-form').forEach((form) => {
    const embed = $('.nl-embed', form);
    const update = () => {
      const script = embed.querySelector('script[data-beehiiv-form]');
      if (script && script.getAttribute('data-bhv-suppressed')) { form.classList.add('is-subbed'); form.classList.remove('has-embed'); return; }
      const f = embed.querySelector('iframe');
      form.classList.toggle('has-embed', !!(f && f.getAttribute('data-bhv-sized')));
    };
    new MutationObserver(update).observe(embed, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-bhv-sized', 'data-bhv-suppressed'] });
    update();
  });
})();

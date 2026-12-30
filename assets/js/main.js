/* ==========================================================================
   Vetrik — interactions & scroll animations (no dependencies)
   ========================================================================== */
(() => {
  "use strict";

  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const isDesktop = () => window.innerWidth > 860;
  let vh = window.innerHeight;

  /* ---------- Page transition ---------- */
  const veil = document.createElement("div");
  veil.className = "page-transition";
  document.body.appendChild(veil);
  if (!reduced && sessionStorageGet("vetrik-nav")) {
    veil.classList.add("is-entering");
    requestAnimationFrame(() => requestAnimationFrame(() => {
      veil.classList.remove("is-entering");
      veil.classList.add("is-entered");
    }));
  }
  sessionStorageSet("vetrik-nav", "");
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) veil.className = "page-transition";
  });
  document.addEventListener("click", (e) => {
    const a = e.target.closest("a[href]");
    if (!a || reduced || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    const url = new URL(a.href, location.href);
    if (a.target === "_blank" || url.origin !== location.origin || url.protocol.indexOf("http") !== 0) return;
    if (url.pathname === location.pathname && url.hash) return;
    if (a.hasAttribute("download")) return;
    e.preventDefault();
    sessionStorageSet("vetrik-nav", "1");
    veil.className = "page-transition is-leaving";
    setTimeout(() => { location.href = url.href; }, 480);
  });

  function sessionStorageGet(k) { try { return sessionStorage.getItem(k); } catch (_) { return null; } }
  function sessionStorageSet(k, v) { try { sessionStorage.setItem(k, v); } catch (_) { /* ignore */ } }

  /* ---------- Header / progress / mobile menu ---------- */
  const header = $(".header");
  const progress = $(".progress");
  let lastY = window.scrollY;

  const burger = $(".burger");
  if (burger) {
    burger.addEventListener("click", () => {
      const open = document.documentElement.classList.toggle("menu-open");
      burger.setAttribute("aria-expanded", String(open));
    });
    $$(".mobile-menu a").forEach((a) => a.addEventListener("click", () => {
      document.documentElement.classList.remove("menu-open");
    }));
  }

  /* ---------- Split text into animated words ---------- */
  let wordIndex = 0;
  function splitNode(node, wrapClass) {
    Array.from(node.childNodes).forEach((child) => {
      if (child.nodeType === 3) {
        const parts = child.textContent.split(/(\s+)/);
        const frag = document.createDocumentFragment();
        parts.forEach((p) => {
          if (!p) return;
          if (/^\s+$/.test(p)) { frag.appendChild(document.createTextNode(" ")); return; }
          const outer = document.createElement("span");
          outer.className = wrapClass;
          const inner = document.createElement("span");
          inner.textContent = p;
          inner.style.setProperty("--i", wordIndex++);
          outer.appendChild(inner);
          frag.appendChild(outer);
        });
        child.replaceWith(frag);
      } else if (child.nodeType === 1 && child.tagName !== "BR") {
        splitNode(child, wrapClass);
      }
    });
  }
  $$("[data-split]").forEach((el) => {
    wordIndex = 0;
    const d = el.getAttribute("data-split-delay");
    if (d) el.style.setProperty("--d", d + "ms");
    splitNode(el, "split-word");
    el.setAttribute("aria-label", el.textContent.replace(/\s+/g, " ").trim());
  });

  /* Scroll-lit statement words */
  const statements = $$("[data-statement]").map((el) => {
    const words = [];
    const walk = (node, hl) => {
      Array.from(node.childNodes).forEach((c) => {
        if (c.nodeType === 3) {
          const frag = document.createDocumentFragment();
          c.textContent.split(/(\s+)/).forEach((p) => {
            if (!p) return;
            if (/^\s+$/.test(p)) { frag.appendChild(document.createTextNode(" ")); return; }
            const s = document.createElement("span");
            s.className = "w" + (hl ? " hl" : "");
            s.textContent = p;
            words.push(s);
            frag.appendChild(s);
          });
          c.replaceWith(frag);
        } else if (c.nodeType === 1) {
          walk(c, hl || c.tagName === "MARK");
        }
      });
    };
    walk(el, false);
    $$("mark", el).forEach((m) => m.replaceWith(...m.childNodes));
    return { el, words };
  });

  /* ---------- Stagger groups ---------- */
  $$("[data-stagger]").forEach((group) => {
    const step = parseInt(group.getAttribute("data-stagger"), 10) || 90;
    $$("[data-reveal]", group).forEach((el, i) => el.style.setProperty("--delay", i * step + "ms"));
  });

  /* ---------- Reveal on view ---------- */
  const revealEls = $$("[data-reveal], [data-split], [data-inview]");
  if ("IntersectionObserver" in window && !reduced) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) {
          en.target.classList.add("is-in");
          io.unobserve(en.target);
        }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
    revealEls.forEach((el) => io.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add("is-in"));
  }

  /* ---------- Counters ---------- */
  const counters = $$("[data-count]");
  const runCounter = (el) => {
    const target = parseFloat(el.getAttribute("data-count"));
    const dec = (el.getAttribute("data-count").split(".")[1] || "").length;
    const dur = 1800;
    const t0 = performance.now();
    const tick = (t) => {
      const p = clamp((t - t0) / dur);
      const e = 1 - Math.pow(1 - p, 4);
      el.textContent = (target * e).toFixed(dec);
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };
  if ("IntersectionObserver" in window && !reduced) {
    const cio = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) { runCounter(en.target); cio.unobserve(en.target); }
      });
    }, { threshold: 0.6 });
    counters.forEach((c) => cio.observe(c));
  }

  /* ---------- Horizontal scroll section ---------- */
  const hscrolls = $$("[data-hscroll]").map((sec) => ({
    sec,
    track: $(".hscroll__track", sec),
    bar: $(".hscroll__bar span", sec),
    counter: $(".hscroll__counter b", sec),
    total: $$(".pcard", sec).length,
    dist: 0,
  }));
  function sizeHscroll() {
    hscrolls.forEach((h) => {
      if (!isDesktop() || reduced) { h.sec.style.height = ""; h.track.style.transform = ""; return; }
      h.dist = Math.max(0, h.track.scrollWidth - window.innerWidth);
      h.sec.style.height = (h.dist + vh) + "px";
    });
  }

  /* ---------- Stacking cards ---------- */
  const stackItems = $$(".stack__item");
  stackItems.forEach((el, i) => el.style.setProperty("--i", i));

  /* ---------- Process timeline ---------- */
  const processes = $$("[data-process]").map((el) => ({
    el,
    line: $(".process__line span", el),
    steps: $$(".process__step", el),
  }));

  /* ---------- Sticky storytelling ---------- */
  const stories = $$("[data-story]").map((el) => ({
    el,
    steps: $$(".story__step", el),
    screens: $$(".story__screen", el),
    bar: $(".story__progress span", el),
    active: -1,
  }));
  function setStory(s, idx) {
    if (s.active === idx) return;
    s.active = idx;
    s.steps.forEach((st, i) => st.classList.toggle("is-active", i === idx));
    s.screens.forEach((sc, i) => {
      sc.classList.toggle("is-active", i === idx);
      if (i === idx) $$("[data-inview]", sc).concat(sc).forEach((n) => n.classList.add("is-in"));
    });
  }
  stories.forEach((s) => setStory(s, 0));

  // Phones: instead of one sticky picture, each chapter gets its own copy of its picture
  // (CSS shows these only on small screens and hides the sticky panel there).
  stories.forEach((s) => {
    s.steps.forEach((step, i) => {
      const src = s.screens[i];
      if (!src) return;
      const copy = src.cloneNode(true);
      copy.classList.add("is-active", "story__inline");
      copy.setAttribute("aria-hidden", "true");
      $$("[id]", copy).forEach((n) => {
        const id = n.id;
        const nid = id + "-m" + i;
        n.id = nid;
        $$('[href="#' + id + '"]', copy).forEach((r) => r.setAttribute("href", "#" + nid));
      });
      $$("[data-inview]", copy).concat(copy).forEach((n) => n.classList.add("is-in"));
      step.prepend(copy);
    });
  });

  /* ---------- Scroll-linked transforms ---------- */
  const tilts = $$("[data-tilt-scroll]");
  const parallaxes = $$("[data-parallax]");

  function onScroll() {
    const y = window.scrollY;

    if (progress) {
      const max = document.documentElement.scrollHeight - vh;
      progress.style.transform = `scaleX(${max > 0 ? y / max : 0})`;
    }
    if (header) {
      header.classList.toggle("is-scrolled", y > 20);
      const goingDown = y > lastY && y > 400;
      if (!document.documentElement.classList.contains("menu-open")) header.classList.toggle("is-hidden", goingDown);
    }
    lastY = y;

    // statements
    statements.forEach(({ el, words }) => {
      const r = el.getBoundingClientRect();
      const p = reduced ? 1 : clamp((vh * 0.85 - r.top) / (r.height + vh * 0.35));
      const n = Math.round(p * words.length);
      words.forEach((w, i) => w.classList.toggle("on", i < n));
    });

    if (reduced) return;

    // hero tilt
    tilts.forEach((el) => {
      const r = el.parentElement.getBoundingClientRect();
      const p = clamp(1 - (r.top - vh * 0.1) / (vh * 0.7));
      const rot = lerp(22, 0, p);
      const sc = lerp(0.88, 1, p);
      el.style.transform = `rotateX(${rot}deg) scale(${sc})`;
    });

    // parallax
    parallaxes.forEach((el) => {
      const f = parseFloat(el.getAttribute("data-parallax")) || 0.15;
      const r = el.getBoundingClientRect();
      const c = r.top + r.height / 2 - vh / 2;
      el.style.transform = `translate3d(0, ${(-c * f).toFixed(1)}px, 0)`;
    });

    // horizontal scroll
    hscrolls.forEach((h) => {
      if (!isDesktop()) return;
      const r = h.sec.getBoundingClientRect();
      const p = clamp(-r.top / (h.dist || 1));
      h.track.style.transform = `translate3d(${(-p * h.dist).toFixed(1)}px,0,0)`;
      if (h.bar) h.bar.style.transform = `scaleX(${p})`;
      if (h.counter) h.counter.textContent = String(Math.min(h.total, Math.floor(p * h.total * 0.999) + 1)).padStart(2, "0");
    });

    // process timeline
    processes.forEach(({ el, line, steps }) => {
      const r = el.getBoundingClientRect();
      const p = clamp((vh * 0.6 - r.top) / r.height);
      if (line) line.style.transform = `scaleY(${p})`;
      steps.forEach((s) => {
        const sr = s.getBoundingClientRect();
        s.classList.toggle("is-active", sr.top + 40 < vh * 0.6);
      });
    });

    // storytelling
    stories.forEach((s) => {
      let idx = 0;
      s.steps.forEach((st, i) => {
        const r = st.getBoundingClientRect();
        if (r.top + r.height / 2 < vh * 0.62) idx = i;
      });
      setStory(s, idx);
      if (s.bar) {
        const r = s.el.getBoundingClientRect();
        s.bar.style.transform = `scaleY(${clamp((vh * 0.5 - r.top) / r.height)})`;
      }
    });
  }

  let ticking = false;
  const requestTick = () => {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(() => { onScroll(); ticking = false; });
    }
  };
  window.addEventListener("scroll", requestTick, { passive: true });
  window.addEventListener("resize", () => { vh = window.innerHeight; sizeHscroll(); requestTick(); });
  window.addEventListener("load", () => { sizeHscroll(); requestTick(); });
  sizeHscroll();
  onScroll();

  /* ---------- Pointer effects ---------- */
  const finePointer = window.matchMedia("(pointer: fine)").matches;
  if (finePointer && !reduced) {
    // card spotlight
    document.addEventListener("pointermove", (e) => {
      const card = e.target.closest(".card");
      if (!card) return;
      const r = card.getBoundingClientRect();
      card.style.setProperty("--mx", e.clientX - r.left + "px");
      card.style.setProperty("--my", e.clientY - r.top + "px");
    });

    // magnetic buttons
    $$("[data-magnetic]").forEach((el) => {
      el.addEventListener("pointermove", (e) => {
        const r = el.getBoundingClientRect();
        const x = e.clientX - r.left - r.width / 2;
        const y = e.clientY - r.top - r.height / 2;
        el.style.transform = `translate(${x * 0.25}px, ${y * 0.35}px)`;
      });
      el.addEventListener("pointerleave", () => { el.style.transform = ""; });
    });

    // hero orb follows the cursor softly
    const orb = $("[data-orb]");
    if (orb) {
      let tx = 0, ty = 0, cx = 0, cy = 0;
      window.addEventListener("pointermove", (e) => {
        tx = (e.clientX / window.innerWidth - 0.5) * 120;
        ty = (e.clientY / window.innerHeight - 0.5) * 80;
      });
      const loop = () => {
        cx = lerp(cx, tx, 0.05); cy = lerp(cy, ty, 0.05);
        orb.style.transform = `translate3d(${cx}px, ${cy}px, 0)`;
        requestAnimationFrame(loop);
      };
      loop();
    }

    // subtle 3D tilt on hover
    $$("[data-hover-tilt]").forEach((el) => {
      el.addEventListener("pointermove", (e) => {
        const r = el.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5;
        const y = (e.clientY - r.top) / r.height - 0.5;
        el.style.transform = `perspective(900px) rotateY(${x * 8}deg) rotateX(${-y * 8}deg)`;
      });
      el.addEventListener("pointerleave", () => { el.style.transform = ""; });
    });
  }

  /* ---------- FAQ ---------- */
  $$(".faq__item").forEach((item) => {
    const q = $(".faq__q", item);
    q.addEventListener("click", () => {
      const open = item.classList.toggle("is-open");
      q.setAttribute("aria-expanded", String(open));
    });
  });

  /* ---------- Contact form ---------- */
  const form = $("[data-contact-form]");
  if (form) {
    const params = new URLSearchParams(location.search);
    const pre = params.get("product");
    if (pre) {
      const opt = $(`input[name="interest"][value="${CSS.escape(pre)}"]`, form);
      if (opt) opt.checked = true;
    }
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      if (!form.reportValidity()) return;
      const data = new FormData(form);
      const body = [
        `Name: ${data.get("name")}`,
        `Company: ${data.get("company") || "-"}`,
        `Email: ${data.get("email")}`,
        `Phone: ${data.get("phone") || "-"}`,
        `${form.getAttribute("data-subject") ? "App" : "Interested in"}: ${data.getAll("interest").join(", ") || "-"}`,
        "",
        String(data.get("message") || ""),
      ].join("\n");
      const to = form.getAttribute("data-mailto");
      const subject = form.getAttribute("data-subject")
        ? `${form.getAttribute("data-subject")} — ${data.get("name")}`
        : `Enquiry from ${data.get("name")} — ${data.getAll("interest").join(", ") || "General"}`;
      form.classList.add("is-sent");
      window.location.href = `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    });
  }

  /* ---------- Live sensor log (Chef2Comply page) ---------- */
  $$("[data-live-log]").forEach((panel) => {
    if (reduced) return;
    const sensors = $$("[data-sensor]", panel);
    const log = $("[data-log]", panel);
    let visible = false;
    let turn = 0;
    if ("IntersectionObserver" in window) {
      new IntersectionObserver((entries) => { visible = entries[0].isIntersecting; }).observe(panel);
    }
    const pad = (n) => String(n).padStart(2, "0");
    const hhmm = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
    // starting rows read as "a minute or two ago" in the visitor's own time
    $$("time", log).forEach((t, i) => { t.textContent = hhmm(new Date(Date.now() - (i + 1) * 60000)); });
    setInterval(() => {
      if (!visible || document.hidden) return;
      const el = sensors[turn++ % sensors.length];
      const min = parseFloat(el.dataset.min);
      const max = parseFloat(el.dataset.max);
      const valueEl = $("[data-value]", el);
      // drift a little, staying inside the sensor's normal range
      const next = clamp(parseFloat(valueEl.textContent) + (Math.random() - 0.5) * 0.6, min, max);
      valueEl.textContent = next.toFixed(1);
      el.classList.add("is-tick");
      setTimeout(() => el.classList.remove("is-tick"), 600);

      const now = new Date();
      const row = document.createElement("li");
      row.className = "is-new";
      row.innerHTML = `<time>${hhmm(now)}</time><span></span><b>${next.toFixed(1)}°C</b><i>✓ Auto</i>`;
      row.querySelector("span").textContent = el.dataset.name;
      log.prepend(row);
      while (log.children.length > 4) log.lastElementChild.remove();
    }, 2400);
  });

  /* ---------- Pricing: monthly / yearly toggle ---------- */
  $$("[data-pricing]").forEach((root) => {
    $$("[data-period-btn]", root).forEach((btn) => {
      btn.addEventListener("click", () => {
        root.setAttribute("data-period", btn.dataset.periodBtn);
        $$("[data-period-btn]", root).forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
      });
    });
  });

  /* ---------- Product tour (billing page): tabs that auto-advance while visible ---------- */
  $$("[data-tour]").forEach((tour) => {
    const tabs = $$("[data-tour-tab]", tour);
    const screens = $$(".tour__screen", tour);
    const title = $("[data-tour-title]", tour);
    const tabList = $(".tour__tabs", tour);
    const stage = $(".tour__stage", tour);
    const ms = 6000;
    let idx = 0;
    let visible = false;
    let timer = null;
    tour.style.setProperty("--tour-ms", ms + "ms");

    const show = (n, focus) => {
      idx = (n + tabs.length) % tabs.length;
      tabs.forEach((t, i) => {
        const on = i === idx;
        t.classList.toggle("is-active", on);
        t.setAttribute("aria-selected", String(on));
        t.tabIndex = on ? 0 : -1;
        const bar = $(".tour__bar i", t);
        if (bar && on) { bar.style.animation = "none"; void bar.offsetWidth; bar.style.animation = ""; }
      });
      screens.forEach((sc, i) => {
        const on = i === idx;
        sc.classList.toggle("is-active", on);
        sc.hidden = !on;
      });
      if (title) title.textContent = screens[idx].dataset.title;
      if (tabList.scrollWidth > tabList.clientWidth) {
        tabList.scrollTo({ left: tabs[idx].offsetLeft - 8, behavior: reduced ? "auto" : "smooth" });
      }
      if (focus) tabs[idx].focus();
    };
    const stop = () => { clearTimeout(timer); timer = null; };
    const play = () => {
      stop();
      if (reduced || !visible || tour.classList.contains("is-paused")) return;
      timer = setTimeout(() => { show(idx + 1); play(); }, ms);
    };

    tabs.forEach((t, i) => t.addEventListener("click", () => { show(i); play(); }));
    tabList.addEventListener("keydown", (e) => {
      const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!step) return;
      e.preventDefault();
      show(idx + step, true);
      play();
    });
    stage.addEventListener("pointerenter", (e) => {
      if (e.pointerType !== "mouse") return;
      tour.classList.add("is-paused"); stop();
    });
    stage.addEventListener("pointerleave", (e) => {
      if (e.pointerType !== "mouse") return;
      tour.classList.toggle("is-paused", false); show(idx); play();
    });
    if ("IntersectionObserver" in window) {
      new IntersectionObserver((entries) => {
        visible = entries[0].isIntersecting;
        if (visible) { show(idx); play(); } else stop();
      }, { threshold: 0.35 }).observe(tour);
    }
    if (reduced) tour.classList.add("is-paused");
  });

  /* ---------- Heading mask reveal ---------- */
  const heads = $$(".h-display, .h1, .h2").filter((h) => !h.closest("[data-reveal], .cta, .hscroll__head") && !h.hasAttribute("data-reveal"));
  if ("IntersectionObserver" in window && !reduced) {
    // a fully masked element counts as invisible, so watch its parent instead
    const owners = new Map();
    const hio = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        (owners.get(en.target) || []).forEach((h) => h.classList.add("is-in"));
        hio.unobserve(en.target);
      });
    }, { threshold: 0, rootMargin: "0px 0px -12% 0px" });
    heads.forEach((h) => {
      h.classList.add("rv-head");
      const par = h.parentElement;
      if (!owners.has(par)) { owners.set(par, []); hio.observe(par); }
      owners.get(par).push(h);
    });
  }

  /* ---------- Hero: a bill that builds itself ---------- */
  const bill = $("[data-bill]");
  if (bill) {
    const rows = $$(".bill-demo__items li", bill);
    const totalEl = $("[data-bill-total]", bill);
    const card = $("[data-bill-card]", bill);
    const fmt = (n) => Math.round(n).toLocaleString("en-IN");
    const finalTotal = rows.reduce((a, r) => a + (+$("[data-amt]", r).dataset.amt), 0);
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    let visible = false, running = false, shown = 0;

    const countTo = (from, to, ms) => new Promise((res) => {
      const t0 = performance.now();
      const step = (t) => {
        const p = Math.min(1, (t - t0) / ms);
        totalEl.textContent = fmt(from + (to - from) * (1 - Math.pow(1 - p, 3)));
        p < 1 ? requestAnimationFrame(step) : res();
      };
      requestAnimationFrame(step);
    });
    const setStatus = (t) => { $("[data-bill-status]", bill).textContent = t; };

    const reset = () => {
      bill.classList.add("is-reset");
      bill.classList.remove("is-paying", "is-paid", "is-synced");
      rows.forEach((r) => r.classList.remove("is-on", "is-new"));
      totalEl.textContent = "0"; shown = 0; setStatus("Billing");
    };

    const loop = async () => {
      if (running) return;
      running = true;
      while (visible) {
        reset();
        await wait(700);
        bill.classList.remove("is-reset");
        for (const r of rows) {
          if (!visible) break;
          r.classList.add("is-on", "is-new");
          const amt = +$("[data-amt]", r).dataset.amt;
          await countTo(shown, shown + amt, 500);
          shown += amt;
          setTimeout(() => r.classList.remove("is-new"), 500);
          await wait(250);
        }
        if (!visible) break;
        await wait(400);
        bill.classList.add("is-paying"); setStatus("UPI · waiting");
        await wait(1100);
        bill.classList.add("is-paid"); setStatus("Paid");
        await wait(500);
        bill.classList.add("is-synced");
        await wait(4800);
      }
      running = false;
    };

    if (reduced || !("IntersectionObserver" in window)) {
      rows.forEach((r) => r.classList.add("is-on"));
      totalEl.textContent = fmt(finalTotal);
      bill.classList.add("is-paying", "is-paid", "is-synced"); setStatus("Paid");
    } else {
      new IntersectionObserver((entries) => {
        visible = entries[0].isIntersecting;
        if (visible) loop();
      }, { threshold: 0.3 }).observe(bill);

      // gentle tilt toward the pointer
      if (window.matchMedia("(hover: hover)").matches) {
        bill.addEventListener("pointermove", (e) => {
          const r = bill.getBoundingClientRect();
          const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
          card.style.transform = `rotateY(${x * 8}deg) rotateX(${-y * 8}deg)`;
        });
        bill.addEventListener("pointerleave", () => { card.style.transform = ""; });
      }
    }
  }

  /* ---------- Footer year ---------- */
  $$("[data-year]").forEach((el) => { el.textContent = new Date().getFullYear(); });
})();

(() => {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");

  /* ------------------------------------------------------------------------
   * 0. Day / Night Theme Toggle (暗夜暗房 <-> 晨光标本馆)
   * ------------------------------------------------------------------------ */
  const root = document.documentElement;
  const themeBtn = document.querySelector(".theme-toggle");
  const syncThemeMeta = () => {
    const isLight = root.dataset.theme === "light";
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", isLight ? "#e7e4dc" : "#08080b");
    if (themeBtn) {
      const label = isLight ? "当前：白昼，点击切换暗夜" : "当前：暗夜，点击切换白昼";
      themeBtn.title = label;
      themeBtn.setAttribute("aria-label", label);
    }
  };
  syncThemeMeta();
  themeBtn?.addEventListener("click", () => {
    const next = root.dataset.theme === "light" ? "dark" : "light";
    root.dataset.theme = next;
    localStorage.setItem("blog-theme", next);
    syncThemeMeta();
  });

  /* ------------------------------------------------------------------------
   * 1. Header Scroll Separation & Mobile Menu
   * ------------------------------------------------------------------------ */
  const syncScroll = () => {
    document.body.classList.toggle("is-scrolled", window.scrollY > 24);
  };
  syncScroll();
  window.addEventListener("scroll", syncScroll, { passive: true });

  const menuToggle = document.querySelector(".menu-toggle");
  const nav = document.querySelector(".atelier-nav");
  if (menuToggle && nav) {
    menuToggle.addEventListener("click", () => {
      const open = nav.classList.toggle("is-open");
      menuToggle.setAttribute("aria-expanded", String(open));
      menuToggle.setAttribute("aria-label", open ? "关闭导航" : "打开导航");
    });
    nav.addEventListener("click", (event) => {
      if (!event.target.closest("a")) return;
      nav.classList.remove("is-open");
      menuToggle.setAttribute("aria-expanded", "false");
      menuToggle.setAttribute("aria-label", "打开导航");
    });
  }

  /* ------------------------------------------------------------------------
   * 2. Home Living 26-Second Photographic Botanical Cycle (Zero Synthetic Lines)
   * ------------------------------------------------------------------------ */
  const stage = document.querySelector(".cycle-stage");
  if (stage) {
    const sproutEl        = document.getElementById("layer-sprout");
    const bloomEl         = document.getElementById("layer-bloom");
    const witherEl        = document.getElementById("layer-wither");
    const groundDormantEl = document.getElementById("ground-dormant");
    const groundLushEl    = document.getElementById("ground-lush");
    const petalCanvas     = document.getElementById("petal-canvas");
    const petalCtx        = petalCanvas?.getContext("2d");
    const phaseLabels     = [...stage.querySelectorAll(".phase-bar span")];

    if (sproutEl && bloomEl && witherEl && groundDormantEl && groundLushEl && petalCanvas && petalCtx) {
      const layersBase = (stage.dataset.layersBase || "/layers/").replace(/\/?$/, "/");
      const params = new URLSearchParams(window.location.search);
      const forcedPhase = params.has("phase")
        ? Math.max(0, Math.min(1, parseFloat(params.get("phase")) || 0))
        : null;

      const sprites = [0, 1, 2, 3, 4, 5].map((idx) => {
        const img = new Image();
        img.onload = () => {
          if (forcedPhase !== null || reduced.matches) requestAnimationFrame(render);
        };
        img.src = `${layersBase}petal-${idx}.webp`;
        return img;
      });

      const CYCLE_SECONDS = 26;
      let cycleTime = forcedPhase !== null ? forcedPhase * CYCLE_SECONDS : 2.6;
      let W = 0, H = 0, DPR = 1;
      let mx = 0, my = 0, cx = 0, cy = 0;
      let realPetals = [];
      let stageVisible = true;

      const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
      const smoother = (t) => {
        const c = clamp(t);
        return c * c * c * (c * (c * 6 - 15) + 10);
      };

      const BLOSSOM_ORIGINS = [
        { x: 0.54, y: 0.54 },
        { x: 0.62, y: 0.47 },
        { x: 0.72, y: 0.36 },
        { x: 0.79, y: 0.29 },
        { x: 0.90, y: 0.35 },
        { x: 0.70, y: 0.50 },
        { x: 0.84, y: 0.52 },
      ];

      const buildPetals = () => {
        const compact = W < 780;
        const count = compact ? 14 : 22;
        realPetals = Array.from({ length: count }, (_, i) => {
          const origin = BLOSSOM_ORIGINS[i % BLOSSOM_ORIGINS.length];
          const spriteIdx = i % sprites.length;
          const isDandelion = spriteIdx === 0 || spriteIdx === 5;
          const startX = (compact ? 0.36 + origin.x * 0.6 : origin.x) * W + (Math.random() - 0.5) * 44;
          const startY = origin.y * H + (Math.random() - 0.5) * 32;
          const soilTargetY = H * (0.83 + Math.random() * 0.11);
          return {
            spriteIdx,
            isDandelion,
            x0: startX,
            y0: startY,
            size: (isDandelion ? 34 : 28) + Math.random() * (compact ? 18 : 28),
            delay: Math.random() * 0.16,
            dx: isDandelion ? -(110 + Math.random() * 190) : -(40 + Math.random() * 150),
            dy: isDandelion ? -(80 + Math.random() * 150) : Math.max(90, soilTargetY - startY),
            rot0: Math.random() * Math.PI * 2,
            spin: (Math.random() - 0.5) * 1.9,
            wobbleAmp: 16 + Math.random() * 24,
            wobbleFreq: 1.5 + Math.random() * 1.8,
          };
        });
      };

      const resize = () => {
        const bounds = stage.getBoundingClientRect();
        W = Math.max(1, Math.round(bounds.width));
        H = Math.max(1, Math.round(bounds.height));
        DPR = Math.min(window.devicePixelRatio || 1, 2);
        petalCanvas.width = Math.round(W * DPR);
        petalCanvas.height = Math.round(H * DPR);
        petalCtx.setTransform(DPR, 0, 0, DPR, 0, 0);
        buildPetals();
      };

      const updatePhaseUI = (p) => {
        let active = 0;
        if (p < 0.11 || p >= 0.90) active = 0;
        else if (p < 0.35) active = 1;
        else if (p < 0.60) active = 2;
        else active = 3;
        phaseLabels.forEach((el, i) => el.classList.toggle("is-active", i === active));
      };

      let lastTs = 0;
      let rafId = 0;

      function render(ts) {
        rafId = 0;
        const dt = Math.min(0.05, lastTs ? (ts - lastTs) / 1000 : 0.016);
        lastTs = ts;

        if (!reduced.matches && forcedPhase === null) {
          cycleTime += dt;
          if (cycleTime >= CYCLE_SECONDS) {
            cycleTime -= CYCLE_SECONDS;
            buildPetals();
          }
        } else if (reduced.matches && forcedPhase === null) {
          cycleTime = CYCLE_SECONDS * 0.46;
        }

        const p = cycleTime / CYCLE_SECONDS;
        updatePhaseUI(p);

        cx += (mx - cx) * 0.045;
        cy += (my - cy) * 0.045;

        const windDeg = (reduced.matches || forcedPhase !== null)
          ? 0
          : Math.sin(ts * 0.0007) * 0.65 + Math.sin(ts * 0.0016) * 0.25 + cx * 0.7;
        const driftX = cx * 8;
        const driftY = cy * 4;

        // Ground cycle
        const lushOp = smoother((p - 0.12) / 0.22) * (1 - smoother((p - 0.66) / 0.22));
        groundDormantEl.style.transform = `translate3d(${(driftX * 0.65).toFixed(1)}px, ${(driftY * 0.5).toFixed(1)}px, 0)`;
        groundLushEl.style.opacity = lushOp.toFixed(3);
        groundLushEl.style.transform = `translate3d(${(driftX * 0.65).toFixed(1)}px, ${(driftY * 0.5).toFixed(1)}px, 0)`;

        // Sprout: emerges intact tip-first from behind the foreground soil mound (zero horizontal clip-path slicing!)
        const sproutOp = smoother((p - 0.08) / 0.14) * (1 - smoother((p - 0.32) / 0.15));
        const sproutGrow = smoother((p - 0.08) / 0.24);
        const sproutRiseY = (1 - sproutGrow) * 190;
        const sproutScaleX = 0.94 + sproutGrow * 0.06;
        const sproutScaleY = 0.84 + sproutGrow * 0.16;
        sproutEl.style.opacity = sproutOp.toFixed(3);
        sproutEl.style.clipPath = "none";
        sproutEl.style.transform = `translate3d(${driftX.toFixed(1)}px, ${(driftY + sproutRiseY).toFixed(1)}px, 0) scale(${sproutScaleX.toFixed(4)}, ${sproutScaleY.toFixed(4)}) rotate(${windDeg.toFixed(2)}deg)`;

        // Bloom
        const bloomOp = smoother((p - 0.31) / 0.16) * (1 - smoother((p - 0.56) / 0.15));
        const bloomBreath = 1 + Math.sin(p * Math.PI * 2) * 0.006;
        bloomEl.style.opacity = bloomOp.toFixed(3);
        bloomEl.style.transform = `translate3d(${driftX.toFixed(1)}px, ${driftY.toFixed(1)}px, 0) scale(${bloomBreath.toFixed(4)}) rotate(${windDeg.toFixed(2)}deg)`;

        // Wither
        const witherOp = smoother((p - 0.55) / 0.15) * (1 - smoother((p - 0.76) / 0.18));
        const witherSink = smoother((p - 0.76) / 0.18) * 14;
        witherEl.style.opacity = witherOp.toFixed(3);
        witherEl.style.transform = `translate3d(${driftX.toFixed(1)}px, ${(driftY + witherSink).toFixed(1)}px, 0) rotate(${(windDeg * 1.15).toFixed(2)}deg)`;

        // Real falling photographic petals & dandelion wisps
        petalCtx.clearRect(0, 0, W, H);
        if (p > 0.56 && p < 0.96) {
          for (const pt of realPetals) {
            const img = sprites[pt.spriteIdx];
            if (!img || !img.complete || !img.naturalWidth) continue;
            const t = clamp((p - 0.57 - pt.delay) / 0.28);
            if (t <= 0 || t >= 1) continue;

            const alpha = smoother(t / 0.18) * (1 - smoother((t - 0.72) / 0.28)) * 0.92;
            if (alpha <= 0.01) continue;

            const moveT = pt.isDandelion ? (0.3 * t + 0.7 * t * t) : smoother(t);
            const wobble = Math.sin(t * Math.PI * pt.wobbleFreq) * pt.wobbleAmp * (1 - t * 0.45);
            const px = pt.x0 + pt.dx * moveT + wobble + cx * 22;
            const py = pt.y0 + pt.dy * moveT + cy * 14;
            const aspect = img.naturalWidth / img.naturalHeight;
            const drawW = pt.size * (0.88 + 0.12 * Math.sin(t * Math.PI));
            const drawH = drawW / aspect;

            petalCtx.save();
            petalCtx.globalAlpha = alpha;
            petalCtx.translate(px, py);
            petalCtx.rotate(pt.rot0 + moveT * pt.spin);
            petalCtx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
            petalCtx.restore();
          }
        }

        if (!reduced.matches && forcedPhase === null && !document.hidden && stageVisible) {
          rafId = requestAnimationFrame(render);
        }
      }

      const start = () => {
        if (rafId) cancelAnimationFrame(rafId);
        lastTs = performance.now();
        rafId = requestAnimationFrame(render);
      };

      stage.addEventListener("pointermove", (e) => {
        mx = (e.clientX / window.innerWidth - 0.5) * 2;
        my = (e.clientY / window.innerHeight - 0.5) * 2;
      }, { passive: true });
      stage.addEventListener("pointerleave", () => { mx = 0; my = 0; });

      const observer = new IntersectionObserver((entries) => {
        stageVisible = entries[0]?.isIntersecting ?? true;
        if (stageVisible && !reduced.matches && forcedPhase === null) start();
      }, { rootMargin: "15% 0px" });
      observer.observe(stage);

      document.addEventListener("visibilitychange", () => { if (!document.hidden && stageVisible) start(); });
      window.addEventListener("resize", () => { resize(); start(); }, { passive: true });

      resize();
      start();
    }
  }

  /* ------------------------------------------------------------------------
   * 3. Organic Inner-Page Stagger, Colophon Reveal, Reading Progress & Copy Code
   * ------------------------------------------------------------------------ */
  document.querySelectorAll(".posts-row").forEach((row, index) => {
    row.style.setProperty("--row-i", String(Math.min(index, 10)));
  });

  const colophon = document.querySelector(".article-colophon");
  if (colophon) {
    if (reduced.matches || !("IntersectionObserver" in window)) {
      colophon.classList.add("is-visible");
    } else {
      const colObs = new IntersectionObserver((entries) => {
        if (entries[0]?.isIntersecting) {
          colophon.classList.add("is-visible");
          colObs.disconnect();
        }
      }, { threshold: 0.15 });
      colObs.observe(colophon);
    }
  }

  const progress = document.querySelector(".reading-progress span");
  if (progress && document.querySelector(".article")) {
    const updateProgress = () => {
      const scrollable = document.documentElement.scrollHeight - window.innerHeight;
      const pct = scrollable > 0 ? Math.min(100, (window.scrollY / scrollable) * 100) : 0;
      progress.style.width = `${pct}%`;
    };
    updateProgress();
    window.addEventListener("scroll", updateProgress, { passive: true });
  }

  document.querySelectorAll(".post-content pre").forEach((block) => {
    const button = document.createElement("button");
    button.className = "copy-code";
    button.type = "button";
    button.textContent = "复制";
    button.addEventListener("click", async () => {
      const text = block.querySelector("code")?.innerText || block.innerText;
      await navigator.clipboard.writeText(text);
      button.textContent = "已复制";
      window.setTimeout(() => { button.textContent = "复制"; }, 1400);
    });
    block.appendChild(button);
  });

  /* ------------------------------------------------------------------------
   * 4. Posts Pagination
   * ------------------------------------------------------------------------ */
  const list = document.querySelector(".posts-list[data-page-size]");
  const pagination = document.querySelector(".posts-pagination");
  if (list && pagination) {
    const rows = [...list.querySelectorAll(".posts-row")];
    const pageSize = Math.max(1, Number.parseInt(list.dataset.pageSize || "8", 10));
    const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
    const previous = pagination.querySelector(".posts-pagination__previous");
    const next = pagination.querySelector(".posts-pagination__next");
    const pages = pagination.querySelector(".posts-pagination__pages");

    if (previous && next && pages && totalPages > 1) {
      const pageHref = (page) => {
        const url = new URL(window.location.href);
        if (page <= 1) url.searchParams.delete("page");
        else url.searchParams.set("page", String(page));
        return `${url.pathname}${url.search}${url.hash}`;
      };
      const requestedPage = () => {
        const val = Number.parseInt(new URL(window.location.href).searchParams.get("page") || "1", 10);
        return Math.min(totalPages, Math.max(1, Number.isFinite(val) ? val : 1));
      };
      const pageItems = (current) => {
        if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i + 1);
        const items = [1];
        const start = Math.max(2, current - 1);
        const end = Math.min(totalPages - 1, current + 1);
        if (start > 2) items.push("ellipsis-start");
        for (let p = start; p <= end; p += 1) items.push(p);
        if (end < totalPages - 1) items.push("ellipsis-end");
        items.push(totalPages);
        return items;
      };
      const updateControl = (ctrl, target, disabled) => {
        ctrl.href = pageHref(target);
        ctrl.dataset.page = String(target);
        ctrl.setAttribute("aria-disabled", disabled ? "true" : "false");
        ctrl.tabIndex = disabled ? -1 : 0;
      };
      const renderPage = (current, push = false, scroll = false) => {
        const page = Math.min(totalPages, Math.max(1, current));
        const first = (page - 1) * pageSize;
        rows.forEach((row, index) => { row.hidden = index < first || index >= first + pageSize; });
        pages.replaceChildren();
        for (const item of pageItems(page)) {
          if (typeof item !== "number") {
            const el = document.createElement("span");
            el.textContent = "…";
            el.setAttribute("aria-hidden", "true");
            pages.append(el);
            continue;
          }
          const node = document.createElement(item === page ? "span" : "a");
          node.textContent = String(item);
          if (item === page) node.setAttribute("aria-current", "page");
          else {
            node.href = pageHref(item);
            node.dataset.page = String(item);
            node.setAttribute("aria-label", `第 ${item} 页`);
          }
          pages.append(node);
        }
        updateControl(previous, page - 1, page === 1);
        updateControl(next, page + 1, page === totalPages);
        pagination.hidden = false;
        if (push) window.history.pushState({ postsPage: page }, "", pageHref(page));
        if (scroll) window.scrollTo({ top: 0, behavior: reduced.matches ? "auto" : "smooth" });
      };
      pagination.addEventListener("click", (e) => {
        const link = e.target.closest("a[data-page]");
        if (!link || link.getAttribute("aria-disabled") === "true") return;
        e.preventDefault();
        renderPage(Number.parseInt(link.dataset.page, 10), true, true);
      });
      window.addEventListener("popstate", () => renderPage(requestedPage()));
      renderPage(requestedPage());
    }
  }

  /* ------------------------------------------------------------------------
   * 5. Gallery Loader & Lightbox
   * ------------------------------------------------------------------------ */
  const gallery = document.querySelector("[data-gallery]");
  if (gallery) {
    const count = document.querySelector(".gallery-count");
    const empty = document.querySelector(".gallery-empty");
    const dialog = document.querySelector(".lightbox");
    const lightboxImage = dialog?.querySelector("img");
    const lightboxTitle = dialog?.querySelector("strong");
    const lightboxDate = dialog?.querySelector("figcaption span");
    const lightboxLink = dialog?.querySelector("figcaption a");

    const show = (item) => {
      if (!dialog || !lightboxImage || !lightboxTitle || !lightboxDate || !lightboxLink) return;
      lightboxImage.src = item.src;
      lightboxImage.alt = item.alt;
      lightboxTitle.textContent = item.title;
      lightboxDate.textContent = item.date;
      lightboxLink.href = item.href;
      dialog.showModal();
    };

    fetch(gallery.dataset.source)
      .then((res) => { if (!res.ok) throw new Error(res.statusText); return res.json(); })
      .then((items) => {
        if (count) count.textContent = `共 ${items.length} 张影像`;
        if (empty) empty.hidden = items.length > 0;
        items.forEach((item, index) => {
          const figure = document.createElement("figure");
          figure.className = "gallery-item";
          figure.tabIndex = 0;
          const image = document.createElement("img");
          image.src = item.src;
          image.alt = item.alt;
          image.loading = index < 6 ? "eager" : "lazy";
          const caption = document.createElement("figcaption");
          const title = document.createElement("span");
          title.textContent = item.title;
          const date = document.createElement("time");
          date.textContent = item.date;
          caption.append(title, date);
          figure.append(image, caption);
          figure.addEventListener("click", () => show(item));
          figure.addEventListener("keydown", (e) => { if (e.key === "Enter") show(item); });
          gallery.append(figure);
        });
      })
      .catch(() => {
        if (count) count.textContent = "影像载入失败";
        if (empty) empty.hidden = false;
      });

    dialog?.querySelector(".lightbox__close")?.addEventListener("click", () => dialog.close());
    dialog?.addEventListener("click", (e) => { if (e.target === dialog) dialog.close(); });
  }
})();

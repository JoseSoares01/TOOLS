/**
 * Home — movimento e detalhes de app web.
 * Só acrescenta comportamento visual; a pesquisa, os filtros e a navegação
 * continuam em tools-home.js e script-tools.js.
 *
 *  - saudação conforme a hora
 *  - pílula que desliza nos filtros
 *  - cartões: inclinação 3D + brilho que segue o rato (só com rato)
 *  - cartões voltam com animação ao filtrar/pesquisar, e aviso "sem resultados"
 *  - abrir uma ferramenta: círculo na cor dela a partir do clique
 *  - "Continuar": últimas ferramentas abertas, guardadas neste navegador
 */
(function initHomeMotion() {
    "use strict";

    const body = document.body;
    if (!body.classList.contains("home-app")) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

    const grid = document.getElementById("toolsGrid");
    const cards = Array.from(document.querySelectorAll(".app-card"));
    const overlay = document.querySelector(".overlay");
    const RECENT_KEY = "homeRecentTools";

    /* ---------- Saudação ---------- */
    const greetEl = document.getElementById("homeGreeting");
    if (greetEl) {
        const h = new Date().getHours();
        greetEl.textContent = h < 6 ? "Boa noite" : h < 12 ? "Bom dia" : h < 20 ? "Boa tarde" : "Boa noite";
    }

    /* ---------- Ordem de entrada dos cartões + acessibilidade ---------- */
    cards.forEach((card, i) => {
        card.style.setProperty("--i", String(i));
        card.setAttribute("tabindex", "0");
        card.setAttribute("role", "link");
        const title = card.querySelector(".card-title");
        if (title) card.setAttribute("aria-label", "Abrir " + title.textContent.trim());
        card.addEventListener("keydown", (e) => {
            if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                const r = card.getBoundingClientRect();
                prepareOverlay(card, r.left + r.width / 2, r.top + r.height / 2);
                card.click();
            }
        });
    });

    /* ---------- Pílula dos filtros ---------- */
    const filterBar = document.querySelector(".portal-filters");
    const pill = filterBar ? filterBar.querySelector(".portal-filters__pill") : null;

    function movePill() {
        if (!filterBar || !pill) return;
        const active = filterBar.querySelector(".portal-filter.is-active");
        if (!active) return;
        filterBar.style.setProperty("--pill-x", active.offsetLeft + "px");
        filterBar.style.setProperty("--pill-w", active.offsetWidth + "px");
    }

    if (pill) {
        body.classList.add("has-pill");
        movePill();
        window.addEventListener("resize", movePill);
        if (document.fonts && document.fonts.ready) document.fonts.ready.then(movePill);
    }

    /* ---------- Reanimar cartões ao filtrar / pesquisar ---------- */
    let emptyEl = null;

    function afterFilter() {
        movePill();
        const visible = cards.filter((c) => !c.classList.contains("is-hidden"));

        if (!reduceMotion) {
            visible.forEach((card, j) => {
                card.classList.remove("is-entering");
                card.style.setProperty("--j", String(j));
                void card.offsetWidth; // reinicia a animação
                card.classList.add("is-entering");
            });
        }

        if (!grid) return;
        if (!visible.length) {
            if (!emptyEl) {
                emptyEl = document.createElement("div");
                emptyEl.className = "home-empty";
                emptyEl.innerHTML = "<strong>Nenhuma ferramenta encontrada</strong><span>Experimente outra palavra ou a categoria Todas.</span>";
            }
            if (!emptyEl.isConnected) grid.appendChild(emptyEl);
        } else if (emptyEl && emptyEl.isConnected) {
            emptyEl.remove();
        }
    }

    document.querySelectorAll(".portal-filter").forEach((btn) => {
        // corre depois do tools-home.js (que já aplicou o filtro)
        btn.addEventListener("click", () => requestAnimationFrame(afterFilter));
    });

    const search = document.getElementById("toolSearch");
    if (search) {
        let t = 0;
        search.addEventListener("input", () => {
            clearTimeout(t);
            t = setTimeout(afterFilter, 90);
        });
    }

    /* ---------- Inclinação 3D + brilho (só com rato) ---------- */
    if (finePointer && !reduceMotion) {
        const MAX_TILT = 6; // graus

        cards.forEach((card) => {
            let raf = 0;
            card.addEventListener("pointermove", (e) => {
                const r = card.getBoundingClientRect();
                const px = (e.clientX - r.left) / r.width;
                const py = (e.clientY - r.top) / r.height;
                cancelAnimationFrame(raf);
                raf = requestAnimationFrame(() => {
                    card.style.setProperty("--mx", (px * 100).toFixed(1) + "%");
                    card.style.setProperty("--my", (py * 100).toFixed(1) + "%");
                    card.style.setProperty("--ry", ((px - 0.5) * MAX_TILT * 2).toFixed(2) + "deg");
                    card.style.setProperty("--rx", ((0.5 - py) * MAX_TILT * 2).toFixed(2) + "deg");
                });
            });
            card.addEventListener("pointerleave", () => {
                cancelAnimationFrame(raf);
                card.style.setProperty("--rx", "0deg");
                card.style.setProperty("--ry", "0deg");
            });
        });
    }

    /* ---------- Abrir ferramenta: círculo na cor dela ---------- */
    function toolRgb(card) {
        return (getComputedStyle(card).getPropertyValue("--tool-rgb") || "0, 113, 227").trim();
    }

    function prepareOverlay(card, x, y) {
        if (overlay) {
            overlay.style.setProperty("--ov-x", x + "px");
            overlay.style.setProperty("--ov-y", y + "px");
            overlay.style.setProperty("--ov-rgb", toolRgb(card));
        }
        rememberTool(card);
    }

    cards.forEach((card) => {
        // pointerdown corre antes do click que o script-tools.js usa para navegar
        card.addEventListener("pointerdown", (e) => prepareOverlay(card, e.clientX, e.clientY));
    });

    /* ---------- "Continuar": últimas ferramentas ---------- */
    function readRecent() {
        try {
            const list = JSON.parse(localStorage.getItem(RECENT_KEY) || "[]");
            return Array.isArray(list) ? list : [];
        } catch (_) {
            return [];
        }
    }

    function rememberTool(card) {
        const url = card.getAttribute("data-url");
        if (!url) return;
        const list = readRecent().filter((item) => item && item.url !== url);
        list.unshift({ url: url, at: Date.now() });
        try {
            localStorage.setItem(RECENT_KEY, JSON.stringify(list.slice(0, 4)));
        } catch (_) { /* armazenamento indisponível: ignora */ }
    }

    function timeAgo(ts) {
        const min = Math.round((Date.now() - ts) / 60000);
        if (min < 1) return "agora";
        if (min < 60) return "há " + min + " min";
        const h = Math.round(min / 60);
        if (h < 24) return "há " + h + " h";
        const d = Math.round(h / 24);
        return d === 1 ? "ontem" : "há " + d + " dias";
    }

    function renderRecent() {
        const listEl = document.getElementById("homeRecentList");
        if (!listEl) return;
        const items = readRecent()
            .map((item) => ({ item: item, card: cards.find((c) => c.getAttribute("data-url") === item.url) }))
            .filter((x) => x.card)
            .slice(0, 3);
        if (!items.length) return; // fica a mensagem vazia do HTML

        listEl.innerHTML = "";
        items.forEach((x, j) => {
            const card = x.card;
            const name = card.querySelector(".card-title")?.textContent.trim() || x.item.url;
            const icon = card.querySelector(".card-icon img")?.getAttribute("src") || "";
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "home-recent__item";
            btn.style.setProperty("--tool", getComputedStyle(card).getPropertyValue("--tool").trim());
            btn.style.setProperty("--tool-rgb", toolRgb(card));
            btn.style.setProperty("--j", String(j));
            btn.innerHTML =
                '<span class="home-recent__icon"><img alt="" src="' + icon + '"></span>' +
                '<span class="home-recent__name"></span>' +
                '<span class="home-recent__when"></span>' +
                '<span class="home-recent__go" aria-hidden="true">→</span>';
            btn.querySelector(".home-recent__name").textContent = name;
            btn.querySelector(".home-recent__when").textContent = timeAgo(x.item.at);
            btn.setAttribute("aria-label", "Abrir " + name);
            btn.addEventListener("click", (e) => {
                const r = btn.getBoundingClientRect();
                const cx = e.clientX || r.left + r.width / 2;
                const cy = e.clientY || r.top + r.height / 2;
                prepareOverlay(card, cx, cy);
                card.click(); // usa a mesma navegação dos cartões
            });
            listEl.appendChild(btn);
        });
    }

    renderRecent();

    /* ---------- Barra superior mais sólida ao descer ---------- */
    let ticking = false;
    window.addEventListener(
        "scroll",
        () => {
            if (ticking) return;
            ticking = true;
            requestAnimationFrame(() => {
                body.classList.toggle("is-scrolled", window.scrollY > 24);
                ticking = false;
            });
        },
        { passive: true }
    );

    /* Voltar à página pelo botão "atrás" do browser: limpar o estado de saída */
    window.addEventListener("pageshow", (e) => {
        if (!e.persisted) return;
        body.classList.remove("fade-out");
        cards.forEach((c) => c.classList.remove("expanding"));
        if (overlay) {
            overlay.classList.remove("active");
            overlay.style.display = "none";
        }
    });
})();

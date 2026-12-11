/**
 * Trivalor — botões da barra superior.
 *  - Sol/Lua: tema claro / escuro (guardado neste navegador)
 *  - Sino: novidades do portal (changelog-data.js); o número mostra as que ainda não viu
 *  - Avatar: nome do utilizador, ir para a Home e terminar sessão
 */
(function initTrivalorTopbar() {
    "use strict";

    const root = document.documentElement;
    const $ = (id) => document.getElementById(id);

    /* ---------- Tema ---------- */
    const themeBtn = $("tvThemeBtn");
    function paintTheme() {
        const dark = root.classList.contains("tv-dark");
        if (!themeBtn) return;
        themeBtn.setAttribute("aria-pressed", String(dark));
        themeBtn.setAttribute("aria-label", dark ? "Mudar para tema claro" : "Mudar para tema escuro");
        themeBtn.title = dark ? "Tema claro" : "Tema escuro";
    }
    if (themeBtn) {
        themeBtn.addEventListener("click", () => {
            const dark = root.classList.toggle("tv-dark");
            try { localStorage.setItem("tvTheme", dark ? "dark" : "light"); } catch (_) { /* ignora */ }
            paintTheme();
        });
        paintTheme();
    }

    /* ---------- Painéis (sino e utilizador) ---------- */
    const pops = [];
    function setupPop(btn, panel, onOpen) {
        if (!btn || !panel) return;
        const entry = { btn, panel };
        pops.push(entry);
        btn.addEventListener("click", (e) => {
            e.stopPropagation();
            const willOpen = panel.hidden;
            closeAll();
            if (willOpen) {
                panel.hidden = false;
                btn.setAttribute("aria-expanded", "true");
                requestAnimationFrame(() => panel.classList.add("is-open"));
                if (onOpen) onOpen();
            }
        });
    }
    function closeAll() {
        pops.forEach(({ btn, panel }) => {
            panel.classList.remove("is-open");
            panel.hidden = true;
            btn.setAttribute("aria-expanded", "false");
        });
    }
    document.addEventListener("click", (e) => {
        if (!pops.some(({ panel }) => panel.contains(e.target))) closeAll();
    });
    document.addEventListener("keydown", (e) => {
        if (e.key !== "Escape") return;
        const open = pops.find(({ panel }) => !panel.hidden);
        closeAll();
        if (open) open.btn.focus();
    });

    /* ---------- Notificações ---------- */
    const SEEN_KEY = "tvNotifSeen";
    const news = Array.isArray(window.APP_CHANGELOG) ? window.APP_CHANGELOG.slice() : [];
    news.sort((a, b) => String(b.date).localeCompare(String(a.date)));
    const badge = $("tvBellBadge");
    const bellList = $("tvBellList");

    function seenIds() {
        try { return new Set(JSON.parse(localStorage.getItem(SEEN_KEY) || "[]")); } catch (_) { return new Set(); }
    }
    function paintBadge() {
        if (!badge) return;
        const seen = seenIds();
        const unread = news.filter((n) => !seen.has(n.id)).length;
        badge.hidden = unread === 0;
        badge.textContent = unread > 9 ? "9+" : String(unread);
        const bell = $("tvBellBtn");
        if (bell) bell.setAttribute("aria-label", unread ? `Notificações: ${unread} por ler` : "Notificações");
    }
    function fmtDate(d) {
        const t = Date.parse(d);
        return Number.isFinite(t) ? new Date(t).toLocaleDateString("pt-PT", { day: "numeric", month: "short", year: "numeric" }) : "";
    }
    function renderNews() {
        if (!bellList) return;
        const seen = seenIds();
        bellList.innerHTML = "";
        if (!news.length) {
            bellList.innerHTML = '<p class="tv-pop__empty">Sem novidades por agora.</p>';
            return;
        }
        news.forEach((n) => {
            const item = document.createElement("div");
            item.className = "tv-pop__news" + (seen.has(n.id) ? "" : " is-unread");
            const meta = document.createElement("span");
            meta.className = "tv-pop__meta";
            meta.textContent = [n.type, fmtDate(n.date)].filter(Boolean).join(" · ");
            const title = document.createElement("strong");
            title.textContent = n.title || "";
            const sum = document.createElement("p");
            sum.textContent = n.summary || "";
            item.append(meta, title, sum);
            bellList.appendChild(item);
        });
    }
    function markAllSeen() {
        try { localStorage.setItem(SEEN_KEY, JSON.stringify(news.map((n) => n.id))); } catch (_) { /* ignora */ }
        paintBadge();
    }
    setupPop($("tvBellBtn"), $("tvBellPanel"), () => {
        renderNews();   // mostra destacadas as que eram novas...
        markAllSeen();  // ...e a partir de agora ficam lidas
    });
    paintBadge();

    /* ---------- Utilizador ---------- */
    let user = {};
    try { user = JSON.parse(localStorage.getItem("usuarioLogado") || "{}") || {}; } catch (_) { user = {}; }
    const name = String(user.usuario || user.nome || user.name || "").trim();
    const shown = name.replace(/SVF$/i, "") || "Utilizador";
    const initials = (shown.match(/[A-Za-zÀ-ÿ]/g) || ["?"]).slice(0, 2).join("").toUpperCase();
    [$("tvUserInitials"), $("tvUserAvatarBig")].forEach((el) => { if (el) el.textContent = initials; });
    if ($("tvUserName")) $("tvUserName").textContent = name || "Utilizador";
    if ($("tvUserEmail")) $("tvUserEmail").textContent = user.email || (user.tipo ? String(user.tipo) : "Sessão iniciada");
    const userBtn = $("tvUserBtn");
    if (userBtn && name) userBtn.title = name;

    setupPop(userBtn, $("tvUserPanel"));
    const logoutBtn = $("tvLogoutBtn");
    if (logoutBtn) {
        logoutBtn.addEventListener("click", () => {
            closeAll();
            if (typeof window.logout === "function") {
                window.logout();
            } else {
                localStorage.removeItem("usuarioLogado");
                window.location.replace(window.APP && typeof window.APP.loginUrl === "function" ? window.APP.loginUrl() : "/index.html");
            }
        });
    }
})();

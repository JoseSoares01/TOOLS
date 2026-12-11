/**
 * Home — secção "Notícias" (Mundo / Brasil / Europa).
 * Lê feeds RSS públicos através do rss2json.com (gratuito, sem chave)
 * e guarda o resultado 15 minutos neste navegador para não pedir sempre.
 */
(function initHomeNews() {
    "use strict";

    const list = document.getElementById("homeNewsList");
    if (!list) return;

    const API = "https://api.rss2json.com/v1/api.json?rss_url=";
    const CACHE_MS = 15 * 60 * 1000;
    const FIRST = 5;        // quantas aparecem logo
    const MAX = 16;         // máximo depois de "Mais notícias"
    const REGION_KEY = "homeNewsRegion";

    const FEEDS = {
        mundo: [
            { name: "BBC News Brasil", site: "bbc.com", url: "https://feeds.bbci.co.uk/portuguese/rss.xml" },
            { name: "RTP Mundo", site: "rtp.pt", url: "https://www.rtp.pt/noticias/rss/mundo" }
        ],
        brasil: [
            { name: "g1", site: "g1.globo.com", url: "https://g1.globo.com/rss/g1/" },
            { name: "Agência Brasil", site: "agenciabrasil.ebc.com.br", url: "https://agenciabrasil.ebc.com.br/rss/ultimasnoticias/feed.xml" }
        ],
        europa: [
            { name: "Euronews", site: "euronews.com", url: "https://pt.euronews.com/rss" },
            { name: "RTP", site: "rtp.pt", url: "https://www.rtp.pt/noticias/rss/pais" }
        ]
    };

    const tabs = Array.from(document.querySelectorAll(".home-news__tab"));
    const tabBar = document.querySelector(".home-news__tabs");
    const moreBtn = document.getElementById("homeNewsMore");
    const refreshBtn = document.getElementById("homeNewsRefresh");

    let region = localStorage.getItem(REGION_KEY);
    if (!FEEDS[region]) region = "mundo";
    let expanded = false;
    let current = [];
    let requestId = 0;

    /* ---------- utilidades ---------- */
    function plain(html) {
        // converte entidades (&amp;, &quot;...) em texto, sem executar nada
        return new DOMParser().parseFromString(String(html || ""), "text/html").body.textContent.trim();
    }

    function safeUrl(u) {
        try {
            const url = new URL(String(u || "").replace(/&amp;/g, "&"));
            return url.protocol === "https:" || url.protocol === "http:" ? url.href : "";
        } catch (_) {
            return "";
        }
    }

    function parseDate(s) {
        // rss2json devolve "AAAA-MM-DD HH:MM:SS" em UTC
        const t = Date.parse(String(s || "").replace(" ", "T") + "Z");
        return Number.isFinite(t) ? t : 0;
    }

    function timeAgo(ts) {
        if (!ts) return "";
        const min = Math.max(0, Math.round((Date.now() - ts) / 60000));
        if (min < 1) return "agora";
        if (min < 60) return "há " + min + " min";
        const h = Math.round(min / 60);
        if (h < 24) return "há " + h + (h === 1 ? " hora" : " horas");
        const d = Math.round(h / 24);
        return d === 1 ? "há 1 dia" : "há " + d + " dias";
    }

    function pickImage(item) {
        const enc = item.enclosure || {};
        const candidates = [item.thumbnail, enc.link && /image/i.test(enc.type || "image") ? enc.link : ""];
        const html = (item.description || "") + (item.content || "");
        const re = /<img[^>]+src=["']([^"']+)["']/gi;
        let m;
        while ((m = re.exec(html))) candidates.push(m[1]);
        for (const c of candidates) {
            const u = safeUrl(c);
            if (u && !/logo|\.svg(\?|$)|pixel|1x1/i.test(u)) return u;
        }
        return "";
    }

    /* ---------- dados ---------- */
    async function loadFeed(feed) {
        const res = await fetch(API + encodeURIComponent(feed.url));
        if (!res.ok) throw new Error("HTTP " + res.status);
        const data = await res.json();
        if (data.status !== "ok" || !Array.isArray(data.items)) throw new Error("feed");
        return data.items.map((it) => ({
            title: plain(it.title),
            link: safeUrl(it.link),
            date: parseDate(it.pubDate),
            image: pickImage(it),
            source: feed.name,
            site: feed.site
        })).filter((x) => x.title && x.link);
    }

    async function loadRegion(key, force) {
        const cacheKey = "homeNews:" + key;
        if (!force) {
            try {
                const cached = JSON.parse(localStorage.getItem(cacheKey) || "null");
                if (cached && Date.now() - cached.at < CACHE_MS && cached.items.length) return cached.items;
            } catch (_) { /* cache estragada: ignora */ }
        }
        const results = await Promise.allSettled(FEEDS[key].map(loadFeed));
        const items = results.filter((r) => r.status === "fulfilled").flatMap((r) => r.value);
        if (!items.length) throw new Error("sem notícias");
        // juntar as fontes, mais recentes primeiro, sem títulos repetidos
        const seen = new Set();
        const merged = items
            .sort((a, b) => b.date - a.date)
            .filter((x) => {
                const k = x.title.toLowerCase();
                if (seen.has(k)) return false;
                seen.add(k);
                return true;
            })
            .slice(0, MAX);
        try {
            localStorage.setItem(cacheKey, JSON.stringify({ at: Date.now(), items: merged }));
        } catch (_) { /* sem espaço: ignora */ }
        return merged;
    }

    /* ---------- desenho ---------- */
    function skeleton() {
        list.setAttribute("aria-busy", "true");
        list.innerHTML = Array.from({ length: 4 }, () =>
            '<div class="home-news__item is-skeleton" aria-hidden="true"><div class="home-news__body"><span></span><span></span><span></span></div><div class="home-news__thumb"></div></div>'
        ).join("");
        moreBtn.hidden = true;
    }

    function render() {
        list.setAttribute("aria-busy", "false");
        list.innerHTML = "";
        const shown = expanded ? current : current.slice(0, FIRST);
        shown.forEach((n, j) => {
            const a = document.createElement("a");
            a.className = "home-news__item";
            a.href = n.link;
            a.target = "_blank";
            a.rel = "noopener noreferrer";
            a.style.setProperty("--j", String(j));

            const body = document.createElement("div");
            body.className = "home-news__body";

            const src = document.createElement("span");
            src.className = "home-news__source";
            const fav = document.createElement("img");
            fav.alt = "";
            fav.loading = "lazy";
            fav.src = "https://www.google.com/s2/favicons?domain=" + encodeURIComponent(n.site) + "&sz=32";
            src.append(fav, document.createTextNode(n.source));

            const h = document.createElement("span");
            h.className = "home-news__headline";
            h.textContent = n.title;

            const when = document.createElement("span");
            when.className = "home-news__when";
            when.textContent = timeAgo(n.date);

            body.append(src, h, when);
            a.appendChild(body);

            const thumb = document.createElement("div");
            thumb.className = "home-news__thumb";
            if (n.image) {
                const img = document.createElement("img");
                img.alt = "";
                img.loading = "lazy";
                img.referrerPolicy = "no-referrer";
                img.src = n.image;
                img.onerror = () => { img.remove(); thumb.classList.add("is-empty"); thumb.textContent = n.source.charAt(0); };
                thumb.appendChild(img);
            } else {
                thumb.classList.add("is-empty");
                thumb.textContent = n.source.charAt(0);
            }
            a.appendChild(thumb);
            list.appendChild(a);
        });

        moreBtn.hidden = current.length <= FIRST;
        moreBtn.classList.toggle("is-open", expanded);
        moreBtn.querySelector("span").textContent = expanded ? "Ver menos" : "Mais notícias";
    }

    function renderError() {
        list.setAttribute("aria-busy", "false");
        list.innerHTML =
            '<div class="home-news__error"><strong>Não foi possível carregar as notícias.</strong>' +
            '<span>Verifique a ligação à internet.</span><button type="button">Tentar outra vez</button></div>';
        list.querySelector("button").addEventListener("click", () => show(region, true));
        moreBtn.hidden = true;
    }

    async function show(key, force) {
        const id = ++requestId;
        expanded = false;
        skeleton();
        refreshBtn.classList.add("is-spinning");
        try {
            const items = await loadRegion(key, force);
            if (id !== requestId) return; // o utilizador já mudou de separador
            current = items;
            render();
        } catch (_) {
            if (id === requestId) renderError();
        } finally {
            if (id === requestId) refreshBtn.classList.remove("is-spinning");
        }
    }

    /* ---------- separadores ---------- */
    function movePill() {
        const active = tabs.find((t) => t.dataset.region === region);
        if (!active || !tabBar) return;
        tabBar.style.setProperty("--np-x", active.offsetLeft + "px");
        tabBar.style.setProperty("--np-w", active.offsetWidth + "px");
    }

    function selectTab(key) {
        region = key;
        try { localStorage.setItem(REGION_KEY, key); } catch (_) { /* ignora */ }
        tabs.forEach((t) => {
            const on = t.dataset.region === key;
            t.setAttribute("aria-selected", String(on));
            t.tabIndex = on ? 0 : -1;
        });
        movePill();
        show(key, false);
    }

    tabs.forEach((t, i) => {
        t.addEventListener("click", () => { if (t.dataset.region !== region) selectTab(t.dataset.region); });
        t.addEventListener("keydown", (e) => {
            if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
            const next = tabs[(i + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length];
            next.focus();
            selectTab(next.dataset.region);
        });
    });

    moreBtn.addEventListener("click", () => {
        expanded = !expanded;
        render();
    });
    refreshBtn.addEventListener("click", () => show(region, true));
    window.addEventListener("resize", movePill);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(movePill);

    selectTab(region);
})();

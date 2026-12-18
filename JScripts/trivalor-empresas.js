/**
 * Trivalor — "NIF da empresa" com lista de empresas.
 * Ao clicar no campo (ou na seta) abre a lista; ao escolher, o NIF é preenchido.
 * Também dá para escrever: filtra por nome, razão social ou NIF.
 * Para acrescentar uma empresa, basta juntar uma linha a EMPRESAS.
 */
(function initTrivalorEmpresas() {
    "use strict";

    const EMPRESAS = [
        { nome: "A TEMPORARIA",      razao: "A TEMPORARIA",                                                nif: "502530537" },
        { nome: "B2B",               razao: "B2B - SERVIÇOS PARTILHADOS, LDA",                              nif: "502734914" },
        { nome: "GERTAL",            razao: "GERTAL - COMPANHIA GERAL DE RESTAURANTES E ALIMENTAÇÃO, SA.",  nif: "500126623" },
        { nome: "IBERLIM",           razao: "Sociedade Técnica de Limpezas, S.A.",                          nif: "502117281" },
        { nome: "ITAU",              razao: "ITAU",                                                         nif: "500142858" },
        { nome: "SERDIAL",           razao: "SERDIAL",                                                      nif: "503537314" },
        { nome: "SINAL MAIS",        razao: "SINAL MAIS",                                                   nif: "507166620" },
        { nome: "SOGENAVE",          razao: "SOGENAVE S.A.",                                                nif: "500271518" },
        { nome: "STRONG CHARON",     razao: "STRONG CHARON - Soluções de Segurança, S.A.",                  nif: "503257567" },
        { nome: "TICKET RESTAURANT", razao: "TICKET RESTAURANT DE PORTUGAL, S.A.",                          nif: "500423849" },
        { nome: "TRIVALOR",          razao: "TRIVALOR S.A.",                                                nif: "502145820" }
    ];

    const input = document.getElementById("nif_empresa");
    const list = document.getElementById("nifEmpresaList");
    const toggle = document.getElementById("nifEmpresaToggle");
    const picker = document.getElementById("nifEmpresaPicker");
    if (!input || !list || !picker) return;

    let shown = [];
    let active = -1;
    let filterText = "";

    const norm = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

    function render() {
        const q = norm(filterText).replace(/\s+/g, " ").trim();
        const qDigits = q.replace(/\D/g, "");
        shown = EMPRESAS.filter((e) =>
            !q ||
            norm(e.nome).includes(q) ||
            norm(e.razao).includes(q) ||
            (qDigits && e.nif.includes(qDigits))
        );
        list.innerHTML = "";
        if (!shown.length) {
            const empty = document.createElement("div");
            empty.className = "nif-picker__empty";
            empty.textContent = "Nenhuma empresa encontrada — pode escrever o NIF à mão.";
            list.appendChild(empty);
            return;
        }
        shown.forEach((e, i) => {
            const opt = document.createElement("div");
            opt.className = "nif-picker__opt" + (i === active ? " is-active" : "") + (input.value.trim() === e.nif ? " is-selected" : "");
            opt.id = "nifEmpresaOpt" + i;
            opt.setAttribute("role", "option");
            opt.setAttribute("aria-selected", String(input.value.trim() === e.nif));
            const txt = document.createElement("span");
            txt.className = "nif-picker__txt";
            const name = document.createElement("strong");
            name.textContent = e.nome;
            const razao = document.createElement("span");
            razao.textContent = e.razao;
            txt.append(name, razao);
            const nif = document.createElement("span");
            nif.className = "nif-picker__nif";
            nif.textContent = e.nif;
            opt.append(txt, nif);
            // mousedown para escolher antes de o campo perder o foco
            opt.addEventListener("mousedown", (ev) => { ev.preventDefault(); choose(e); });
            list.appendChild(opt);
        });
    }

    function open(withFilter) {
        filterText = withFilter ? input.value : "";
        active = -1;
        render();
        list.hidden = false;
        picker.classList.add("is-open");
        input.setAttribute("aria-expanded", "true");
        const sel = list.querySelector(".is-selected");
        if (sel) sel.scrollIntoView({ block: "nearest" });
    }

    function close() {
        list.hidden = true;
        picker.classList.remove("is-open");
        input.setAttribute("aria-expanded", "false");
        input.removeAttribute("aria-activedescendant");
        active = -1;
    }

    function choose(e) {
        input.value = e.nif;
        input.title = e.razao;
        input.dispatchEvent(new Event("input", { bubbles: true }));
        input.dispatchEvent(new Event("change", { bubbles: true }));
        close();
        picker.classList.remove("just-picked");
        void picker.offsetWidth;
        picker.classList.add("just-picked");
    }

    function move(delta) {
        if (list.hidden) open(false);
        if (!shown.length) return;
        active = (active + delta + shown.length) % shown.length;
        render();
        const el = document.getElementById("nifEmpresaOpt" + active);
        if (el) {
            el.scrollIntoView({ block: "nearest" });
            input.setAttribute("aria-activedescendant", el.id);
        }
    }

    input.addEventListener("focus", () => open(false));
    input.addEventListener("click", () => { if (list.hidden) open(false); });
    input.addEventListener("input", (ev) => {
        if (!ev.isTrusted) return; // ignorado quando é a própria lista a preencher
        input.title = "";
        open(true);
    });
    input.addEventListener("keydown", (ev) => {
        if (ev.key === "ArrowDown") { ev.preventDefault(); move(1); }
        else if (ev.key === "ArrowUp") { ev.preventDefault(); move(-1); }
        else if (ev.key === "Enter" && !list.hidden && active >= 0 && shown[active]) { ev.preventDefault(); choose(shown[active]); }
        else if (ev.key === "Escape" && !list.hidden) { ev.preventDefault(); close(); }
        else if (ev.key === "Tab") close();
    });
    input.addEventListener("blur", () => setTimeout(close, 120));
    if (toggle) {
        toggle.addEventListener("mousedown", (ev) => {
            ev.preventDefault();
            if (list.hidden) { input.focus(); open(false); } else close();
        });
    }
})();

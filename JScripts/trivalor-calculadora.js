/**
 * Trivalor — Calculadora de IVA com várias linhas
 * (antes era uma ferramenta à parte: "Calculadora IVA").
 *  - Cada linha: taxa + valor com IVA → valor sem IVA e IVA.
 *  - Totais em baixo; resultados ficam a verde.
 *  - "Passar bases para o QR" soma os valores sem IVA por tipo de taxa
 *    e preenche Base isenta / reduzida / intermédia / normal.
 */
(function initTrivalorCalculadora() {
    "use strict";

    const body = document.getElementById("tvcBody");
    if (!body) return;

    /* Taxas por região; "tipo" indica a base do QR que cada uma alimenta */
    const TAXAS = [
        { grupo: "Isento", opcoes: [{ v: 0, t: "isenta", l: "0% (isento)" }] },
        { grupo: "Continente", opcoes: [{ v: 6, t: "reduzida", l: "6%" }, { v: 13, t: "intermedia", l: "13%" }, { v: 23, t: "normal", l: "23%" }] },
        { grupo: "Madeira", opcoes: [{ v: 5, t: "reduzida", l: "5% (Madeira)" }, { v: 12, t: "intermedia", l: "12% (Madeira)" }, { v: 22, t: "normal", l: "22% (Madeira)" }] },
        { grupo: "Açores", opcoes: [{ v: 4, t: "reduzida", l: "4% (Açores)" }, { v: 9, t: "intermedia", l: "9% (Açores)" }, { v: 16, t: "normal", l: "16% (Açores)" }] }
    ];
    const TIPO = {};
    TAXAS.forEach((g) => g.opcoes.forEach((o) => { TIPO[o.v] = o.t; }));

    const fmt = (n) => n.toLocaleString("pt-PT", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
    const r2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

    function parseValor(raw) {
        if (typeof parseDecimalInput === "function") return parseDecimalInput(raw) || 0;
        const n = parseFloat(String(raw || "").replace(/\s/g, "").replace(",", "."));
        return Number.isFinite(n) ? n : 0;
    }

    function selectHtml(selected) {
        return TAXAS.map((g) =>
            `<optgroup label="${g.grupo}">` +
            g.opcoes.map((o) => `<option value="${o.v}"${o.v === selected ? " selected" : ""}>${o.l}</option>`).join("") +
            `</optgroup>`
        ).join("");
    }

    function addRow(taxa) {
        const tr = document.createElement("tr");
        tr.className = "tvc-row";
        tr.innerHTML = `
            <td><select class="tvc-taxa" aria-label="Taxa de IVA">${selectHtml(taxa == null ? 23 : taxa)}</select></td>
            <td><input type="text" inputmode="decimal" class="tvc-com" placeholder="Ex: 2033,10" aria-label="Valor com IVA"></td>
            <td class="tvc-sem">0,00 €</td>
            <td class="tvc-iva">0,00 €</td>
            <td class="tvc-col-act"><button type="button" class="tvc-remove" title="Remover linha" aria-label="Remover linha">×</button></td>`;
        body.appendChild(tr);
        calc();
        return tr;
    }

    function calc() {
        let tCom = 0, tSem = 0, tIva = 0;
        body.querySelectorAll(".tvc-row").forEach((tr) => {
            const com = parseValor(tr.querySelector(".tvc-com").value);
            const taxa = Number(tr.querySelector(".tvc-taxa").value) || 0;
            const sem = com / (1 + taxa / 100);
            const iva = com - sem;
            const semCell = tr.querySelector(".tvc-sem");
            const ivaCell = tr.querySelector(".tvc-iva");
            semCell.textContent = fmt(com ? sem : 0);
            ivaCell.textContent = fmt(com ? iva : 0);
            semCell.classList.toggle("is-calculado", !!com);
            ivaCell.classList.toggle("is-calculado", !!com && taxa > 0);
            tCom += com; tSem += sem; tIva += iva;
        });
        const has = tCom !== 0;
        [["tvcTotalCom", tCom], ["tvcTotalSem", tSem], ["tvcTotalIva", tIva]].forEach(([id, v]) => {
            const el = document.getElementById(id);
            el.textContent = fmt(has ? v : 0);
            el.classList.toggle("is-calculado", has);
        });
        document.getElementById("tvcToQr").disabled = !has;
    }

    function bases() {
        const out = { isenta: 0, reduzida: 0, intermedia: 0, normal: 0 };
        body.querySelectorAll(".tvc-row").forEach((tr) => {
            const com = parseValor(tr.querySelector(".tvc-com").value);
            const taxa = Number(tr.querySelector(".tvc-taxa").value) || 0;
            if (!com) return;
            out[TIPO[taxa] || "normal"] += com / (1 + taxa / 100);
        });
        return out;
    }

    function toQr() {
        const b = bases();
        const map = { isenta: "base_isenta", reduzida: "base_reduzida", intermedia: "base_intermedia", normal: "base_normal" };
        const filled = [];
        Object.keys(map).forEach((k) => {
            const el = document.getElementById(map[k]);
            if (!el) return;
            const v = r2(b[k]);
            el.value = v ? v.toFixed(2).replace(".", ",") : "";
            el.dispatchEvent(new Event("input", { bubbles: true }));
            el.dispatchEvent(new Event("change", { bubbles: true }));
            if (v) filled.push(el);
        });
        const note = document.getElementById("tvcNote");
        note.textContent = filled.length
            ? "Bases preenchidas no formulário do QR. Confirme a taxa e o espaço fiscal antes de gerar."
            : "Não há valores para passar.";
        if (filled[0]) {
            filled[0].scrollIntoView({ behavior: "smooth", block: "center" });
            filled.forEach((el) => {
                el.classList.remove("tvc-flash");
                void el.offsetWidth;
                el.classList.add("tvc-flash");
            });
        }
    }

    body.addEventListener("input", (e) => { if (e.target.classList.contains("tvc-com")) calc(); });
    body.addEventListener("change", (e) => { if (e.target.classList.contains("tvc-taxa")) calc(); });
    body.addEventListener("click", (e) => {
        const btn = e.target.closest(".tvc-remove");
        if (!btn) return;
        const rows = body.querySelectorAll(".tvc-row");
        if (rows.length > 1) btn.closest("tr").remove();
        else btn.closest("tr").querySelector(".tvc-com").value = "";
        calc();
    });
    document.getElementById("tvcAdd").addEventListener("click", () => {
        const last = body.querySelector(".tvc-row:last-child .tvc-taxa");
        addRow(last ? Number(last.value) : 23).querySelector(".tvc-com").focus();
    });
    document.getElementById("tvcClear").addEventListener("click", () => {
        body.innerHTML = "";
        addRow(23);
        document.getElementById("tvcNote").textContent = "";
    });
    document.getElementById("tvcToQr").addEventListener("click", toQr);

    addRow(23);

    /* Vindo da antiga página "Calculadora IVA" */
    if (location.hash === "#calculadora") {
        setTimeout(() => {
            document.getElementById("calculadora").scrollIntoView({ behavior: "smooth", block: "start" });
            const note = document.getElementById("tvcNote");
            note.textContent = "A Calculadora IVA agora está aqui, dentro do Gerador QR.";
        }, 300);
    }
})();

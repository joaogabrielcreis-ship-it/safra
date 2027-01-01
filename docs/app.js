import { janelaDe, urgencia, JAN_LABEL, JAN_ORDER } from "./janela.js";
import { renderNum } from "./stats.js";

// No GitHub Pages fala com a função do Supabase; rodando local, com o servidor de desenvolvimento.
const API = location.hostname.endsWith("github.io")
  ? "https://khevvlkznbewbktlmryt.supabase.co/functions/v1/cellar/"
  : "/api/";

/* ================= estado ================= */
const S = {
  wines: [], trips: [], tripBy: new Map(), readAt: null, opts: null,
  view: "adega",
  f: { q: "", kind: null, status: null, zone: null, sort: "urg" },
  zone: "CLI", color: "tipo", move: null, flash: null, abrirPor: "fase",
  at: "cellar", hadN: 60, scroll: {},      // Adega: "cellar" ou "had" (já bebidos) · rolagem guardada de cada aba
};
const PIN_KEY = "cellar-pin", CACHE_KEY = "cellar-cache-v1", OPTS_KEY = "cellar-opts-v1";
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  del(k) { try { localStorage.removeItem(k); } catch {} },
};

/* ================= constantes ================= */
const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const ZONES = {
  CLI: { label: "Climatizada", cols: 5, rows: 5, basket: 7 },
  // top: colunas que têm um vão de apoio em cima do último tijolo, pela metade (em B e D não cabe)
  AMB: { label: "Ambiente", profile: [6, 6, 6, 6, 6, 5, 4, 3, 3, 2, 2, 1, 1], top: [0, 2, 4, 5, 6, 7, 8, 9, 10, 11, 12] },
};
// vãos de apoio: aceitam garrafa, mas não entram na contagem nem nas sugestões (só cabem garrafas pequenas)
const topCodes = (z) => (ZONES[z].top || []).map((c) => codeOf(z, c, ZONES[z].profile[c]));
const codeOf = (z, c, r) => `${z}-${LETTERS[c]}${r + 1}`;
function codesOf(z) {
  const Z = ZONES[z], out = [];
  if (Z.profile) Z.profile.forEach((h, c) => { for (let r = 0; r < h; r++) out.push(codeOf(z, c, r)); });
  else for (let r = 0; r < Z.rows; r++) for (let c = 0; c < Z.cols; c++) out.push(codeOf(z, c, r));
  for (let i = 0; i < (Z.basket || 0); i++) out.push(`${z}-CESTO${i + 1}`);
  return out;
}
const KIND_VAR = { Tinto: "--k-tinto", Branco: "--k-branco", Laranja: "--k-laranja", "Rosé": "--k-rose", Espumante: "--k-espumante", Fortificado: "--k-fortificado" };
const LIGHT_KINDS = new Set(["Branco", "Rosé", "Espumante", "Laranja"]);   // fundo claro: texto escuro
const KIND_LIST = ["Tinto", "Branco", "Laranja", "Rosé", "Espumante", "Fortificado"];
const KIND_EN = { Tinto: "Red", Branco: "White", Laranja: "Orange", "Rosé": "Rosé", Espumante: "Sparkling", Fortificado: "Fortified" };
// grupos do resumo da Adega: um toque filtra as duas fases juntas
const ST_GROUP = { logo: ["passou", "ultimo"], espera: ["cedo", "guardar"] };
const inStatus = (w, st) => !st || (ST_GROUP[st] || [st]).includes(w.j?.status);
const ST_VAR = { passou: "--crit", ultimo: "--warn", ponto: "--good", cedo: "--soon", guardar: "--keep" };
const PT = { Argentina: "Argentina", Spain: "Espanha", Portugal: "Portugal", France: "França", Brazil: "Brasil", Chile: "Chile", Italy: "Itália", "United States": "EUA",
  Germany: "Alemanha", China: "China", "South Africa": "África do Sul", Austria: "Áustria", Uruguay: "Uruguai", Israel: "Israel", Greece: "Grécia", Slovenia: "Eslovênia",
  Romania: "Romênia", Moldova: "Moldávia", Peru: "Peru", Croatia: "Croácia", "New Zealand": "Nova Zelândia", Mexico: "México", "Czech Republic": "Tchéquia",
  Slovakia: "Eslováquia", Australia: "Austrália", Hungary: "Hungria", Georgia: "Geórgia", Lebanon: "Líbano", Turkey: "Turquia", Switzerland: "Suíça", Albania: "Albânia",
  Bulgaria: "Bulgária", Serbia: "Sérvia", Japan: "Japão", Canada: "Canadá", "North Macedonia": "Macedônia do Norte", Montenegro: "Montenegro", "Bosnia and Herzegovina": "Bósnia" };
const FLAG = { Argentina: "🇦🇷", Spain: "🇪🇸", Portugal: "🇵🇹", France: "🇫🇷", Brazil: "🇧🇷", Chile: "🇨🇱", Italy: "🇮🇹", "United States": "🇺🇸", Germany: "🇩🇪", China: "🇨🇳",
  "South Africa": "🇿🇦", Austria: "🇦🇹", Uruguay: "🇺🇾", Israel: "🇮🇱", Greece: "🇬🇷", Slovenia: "🇸🇮", Romania: "🇷🇴", Moldova: "🇲🇩", Peru: "🇵🇪", Croatia: "🇭🇷",
  "New Zealand": "🇳🇿", Mexico: "🇲🇽", "Czech Republic": "🇨🇿", Slovakia: "🇸🇰", Australia: "🇦🇺", Hungary: "🇭🇺", Georgia: "🇬🇪", Lebanon: "🇱🇧", Turkey: "🇹🇷",
  Switzerland: "🇨🇭", Albania: "🇦🇱", Montenegro: "🇲🇪", "Bosnia and Herzegovina": "🇧🇦", Serbia: "🇷🇸", "North Macedonia": "🇲🇰", Bulgaria: "🇧🇬", Japan: "🇯🇵", Canada: "🇨🇦" };
const notaNum = (v) => { const x = NOTAS.find(([n]) => n === v); return x ? parseFloat(x[1].replace("½", ".5")) : 0; };
// taça que enche até a nota, balança e assenta
const tacaY = (n) => (30 - 23 * (n / 5)).toFixed(1);
function starsField(id, nota) {
  return `<div class="field"><label>Nota</label><div class="notarow">
    <svg class="taca" viewBox="0 0 40 60" aria-hidden="true"><defs><clipPath id="tc-${id}"><path d="M9.6 5.6h20.8c0 14.6-4.3 22.2-10.4 22.2S9.6 20.2 9.6 5.6z"/></clipPath></defs>
      <g clip-path="url(#tc-${id})"><g class="liq" style="transform:translateY(${tacaY(notaNum(nota))}px)"><path class="wave" d="M-30 0q5-2 10 0t10 0t10 0t10 0t10 0t10 0t10 0t10 0t10 0V40H-30z"/></g></g>
      <path class="glass" d="M9 5h22c0 15-4.5 23.5-11 23.5S9 20 9 5zM20 28.5V52M12.5 53.5h15"/></svg>
    <div class="stars" id="${id}">${NOTAS.map(([v, l]) => `<button type="button" data-n="${v}" aria-pressed="${v === nota}">${l}★</button>`).join("")}</div></div></div>`;
}
function bindStars(root, id, nota, onChange) {
  const box = $("#" + id, root), taca = box.parentElement.querySelector(".taca");
  $$("button", box).forEach((b) => b.onclick = () => {
    nota = nota === b.dataset.n ? "" : b.dataset.n; onChange(nota);
    $$("button", box).forEach((x) => x.setAttribute("aria-pressed", x.dataset.n === nota));
    $(".liq", taca).style.transform = `translateY(${tacaY(notaNum(nota))}px)`;
    taca.classList.remove("slosh"); void taca.getBBox(); taca.classList.add("slosh");
  });
}
const NOTAS = [["⭐️ ⭐️ ⭐️ ⭐️ ⭐️", "5"], ["⭐️ ⭐️ ⭐️ ⭐️½", "4½"], ["⭐️ ⭐️ ⭐️ ⭐️", "4"], ["⭐️ ⭐️ ⭐️½", "3½"], ["⭐️ ⭐️ ⭐️", "3"], ["⭐️ ⭐️", "2"], ["⭐️", "1"]];
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

/* ================= utilidades ================= */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const norm = (s) => String(s || "").normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase();
const brl = (v) => v == null ? "—" : v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
const pais = (c) => c ? `${FLAG[c] || ""} ${PT[c] || c}`.trim() : "";
const garrafasTxt = (n) => `${n} ${n === 1 ? "garrafa" : "garrafas"}`;
const nBottles = (w) => Math.max(1, w.b || 1);
const todayISO = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
const fmtDate = (iso) => { if (!iso) return "—"; const [y, m, d] = iso.slice(0, 10).split("-"); return `${+d} ${MESES[+m - 1]} ${y}`; };
const kindColor = (k) => `var(${KIND_VAR[k] || "--k-sem"})`;
const isCellar = (w) => w.tag === "Cellar";

// aviso no rodapé; com "action" ganha um botão (ex.: Desfazer) e fica mais tempo na tela
function toast(msg, err, action) {
  const t = $("#toast");
  t.innerHTML = `<span>${esc(msg)}</span>${action ? `<button type="button">${esc(action.label)}</button>` : ""}`;
  t.classList.toggle("err", !!err); t.classList.toggle("act", !!action); t.classList.add("on");
  if (action) $("button", t).onclick = () => { t.classList.remove("on"); action.fn(); };
  clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove("on"), action ? 7000 : err ? 4200 : 2400);
}
// desfaz pelo servidor e relê o Notion
async function undoOp(u, msg = "Desfeito") {
  let ok = true;
  try { await api("undo", u); toast(msg); } catch (e) { ok = false; toast(e.message, true); }
  refresh(true);
  return ok;
}

/* ================= API ================= */
// writing/writeSeq: gravações em andamento e já feitas; uma leitura que começou antes de uma gravação
// traria a adega antiga de volta para a tela, então refresh() a descarta e lê de novo
let writing = 0, writeSeq = 0;
async function api(path, body) {
  const isWrite = !!body && !path.startsWith("push/"), hold = isWrite && path !== "scan";
  if (hold) writing++;
  try { return await request(path, body); }
  finally { if (hold) writing--; if (isWrite) writeSeq++; }
}
async function request(path, body) {
  const pin = store.get(PIN_KEY);
  let res;
  // sem limite de tempo, um pedido que o iPhone congelou em segundo plano travaria o app em "atualizando…"
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), path === "scan" ? 240000 : 60000);
  try {
    res = await fetch(API + path, {
      signal: ctl.signal,
      method: body ? "POST" : "GET",
      headers: { "x-cellar-pin": pin || "", ...(body ? { "Content-Type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    clearTimeout(timer);
    throw Object.assign(new Error(navigator.onLine ? "Não consegui falar com o servidor." : "Sem internet. Tente de novo quando conectar."), { net: true });
  }
  const json = await res.json().catch(() => null);
  clearTimeout(timer);
  if (!json) throw Object.assign(new Error("A resposta do servidor veio incompleta."), res.ok ? { net: true } : { status: res.status });
  if (res.status === 401) { logout(json.error); throw Object.assign(new Error(json.error || "Senha incorreta."), { status: 401 }); }
  if (!res.ok) throw Object.assign(new Error(json.error || `Erro ${res.status}`), { status: res.status });
  return json;
}

/* ================= fila sem internet ================= */
// Tudo que muda a adega (bebi, bebi fora, mover, editar) passa por send(). Sem conexão fica guardado no
// aparelho e é enviado quando a internet volta. O que o servidor não conseguiu gravar também fica (op.err),
// para tentar de novo ou descartar: nada some sem você mandar.
const OUTBOX_KEY = "safra-outbox-v1";
const outbox = { get: () => store.get(OUTBOX_KEY) || [], set: (v) => { store.set(OUTBOX_KEY, v); drawOutbox(); } };
const waiting = () => outbox.get().filter((x) => !x.err);
const isLocal = (w) => String(w.id).startsWith("local-");
function drawOutbox() {
  const all = outbox.get(), bad = all.filter((x) => x.err).length, n = all.length, el = $("#outbox");
  el.hidden = !n;
  el.classList.toggle("bad", bad > 0);
  el.innerHTML = `<svg class="i" viewBox="0 0 24 24"><path d="M3 3l18 18M8.5 8.5A5 5 0 0 0 6 18h11M17.5 12.5A4 4 0 0 1 20 16M12 6a6 6 0 0 1 5.6 4"/></svg>${bad ? `${bad} ${bad === 1 ? "registro não gravou" : "registros não gravaram"} · ver` : `${n} ${n === 1 ? "registro esperando" : "registros esperando"} internet · ver`}`;
}
const outWines = (b) => S.wines.filter((w) => w.tag === "Had" && w.n === b.name && w.had === b.out?.date && !isLocal(w)).length;
function newOp(path, body, label) {
  const w = byId(body.id);
  // n: como estava antes, para saber depois se um envio sem resposta chegou a gravar
  return { opId: crypto.randomUUID?.() || `${Date.now()}-${Math.random()}`, path, body, label, at: todayISO(),
    n: path === "drink" ? (w ? nBottles(w) : undefined) : path === "wine" ? outWines(body) : undefined };
}
const enqueue = (op) => outbox.set([...outbox.get(), op]);
// manda um op criado ANTES de mudar a tela; devolve a resposta, ou { queued } se ficou guardado
async function send(op) {
  writing++;
  try {
    if (navigator.onLine && waiting().length) await flushOutbox();
    if (!navigator.onLine || waiting().length) { enqueue(op); return { queued: true }; }
    try { return await api(op.path, op.body); }
    catch (e) {
      if (e.net) { enqueue({ ...op, tried: true }); return { queued: true }; }
      if (e.status >= 500 || e.status === 429) { enqueue({ ...op, tried: true, err: e.message }); e.kept = true; }
      throw e;
    }
  } finally { writing--; }
}
const QUEUED_MSG = "Sem conexão: guardado no celular, envio quando a internet voltar.";
function alreadyDone(op, wines) {
  if (op.path === "drink") { const w = wines.find((x) => x.id === op.body.id); return !!w && (w.tag === "Had" || (op.n != null && nBottles(w) < op.n)); }
  if (op.path === "wine") return wines.filter((w) => w.tag === "Had" && w.n === op.body.name && w.had === op.body.out?.date).length > (op.n || 0);
  return false;                                             // mover e editar podem ser repetidos sem problema
}
let flushing = null;
function flushOutbox(force = false) {
  if (flushing) return flushing;
  if (!(force === true ? outbox.get() : waiting()).length) return Promise.resolve();
  flushing = (async () => {
    let sent = 0;
    try {
      for (const op of outbox.get()) {
        if (op.err && force !== true) continue;
        try {
          const done = op.tried && (op.path === "drink" || op.path === "wine") && alreadyDone(op, (await api("wines")).wines);
          if (!done) await api(op.path, op.body);
          sent++;
        } catch (e) {
          if (e.net || e.status === 401) {                  // ainda sem rede (ou sem senha): tenta depois
            if (e.net && navigator.onLine) outbox.set(outbox.get().map((x) => (x.opId === op.opId ? { ...x, tried: true } : x)));
            break;
          }
          outbox.set(outbox.get().map((x) => (x.opId === op.opId ? { ...x, tried: true, err: e.message } : x)));
          toast(`${op.label}: ${e.message}`, true);
          continue;
        }
        outbox.set(outbox.get().filter((x) => x.opId !== op.opId));
      }
    } finally { flushing = null; }
    if (sent) { toast(sent === 1 ? "Registro enviado ao Notion" : `${sent} registros enviados ao Notion`); refresh(true); }
  })();
  return flushing;
}
const OP_LABEL = { drink: "Bebi", wine: "Bebi fora", position: "Posição", update: "Edição" };
function openOutbox() {
  const ops = outbox.get();
  if (!ops.length) return closeSheet();
  openSheet(`<p class="eyebrow">Guardado no celular</p><h2>Falta enviar ao Notion</h2>
    <p class="sub">Os que esperam internet vão sozinhos quando a conexão voltar.</p>
    <div class="stack">${ops.map((op) => `<div class="card" data-op="${esc(op.opId)}"><p class="eyebrow">${OP_LABEL[op.path] || ""} · ${fmtDate(op.at)}</p><h3>${esc(op.label)}</h3>
      ${op.err ? `<p class="err" style="margin:4px 0 0">${esc(op.err)}</p>` : `<p class="cap">Esperando internet</p>`}
      <div class="btnrow" style="margin-top:8px"><button class="btn quiet small" data-drop>Descartar</button></div></div>`).join("")}</div>
    <div class="btnrow" style="margin-top:14px"><button class="btn" id="obx">Fechar</button><button class="btn primary" id="obs">Enviar agora</button></div>`, (root) => {
    $("#obx", root).onclick = closeSheet;
    $("#obs", root).onclick = async (e) => { e.currentTarget.disabled = true; await flushOutbox(true); if (outbox.get().length) { toast("Ainda não consegui enviar tudo.", true); openOutbox(); } else closeSheet(); };
    $$("[data-drop]", root).forEach((b) => b.onclick = () => {
      if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = "Toque de novo para descartar"; return; }
      const id = b.closest("[data-op]").dataset.op;
      outbox.set(outbox.get().filter((x) => x.opId !== id)); refresh(true); openOutbox();
    });
  });
}
window.addEventListener("online", () => flushOutbox());

/* ================= dados ================= */
function setData(d) {
  S.wines = d.wines.filter((w) => !isLocal(w)).map((w) => {
    const x = { ...w, k: kindOf(w) };
    return isCellar(x) ? { ...x, j: janelaDe(x) } : x;
  });
  S.trips = d.trips || [];
  S.tripBy = new Map(S.trips.map((t) => [t.id, t]));
  S.readAt = d.readAt;
  // o que ainda está na fila continua valendo na tela, mesmo relendo o Notion ou reabrindo o app
  for (const op of waiting()) applyLocal(op.path, op.body);
}
// guarda no aparelho a adega como está na tela (depois de mover ou editar, sem esperar a próxima leitura)
const saveCache = () => { if (!outbox.get().length) store.set(CACHE_KEY, { wines: S.wines.filter((w) => !isLocal(w)), trips: S.trips, readAt: S.readAt }); };
// "Sparkling" + "White" é espumante, não branco: borbulha e fortificação valem mais que a cor
const kindOf = (w) => { const k = w.kinds || []; return k.includes("Fortified") ? "Fortificado" : k.includes("Sparkling") || k.includes("Brut") ? "Espumante" : w.k; };
function applyLocal(path, b) {
  if (path === "position") {
    for (const ch of b.changes) {
      const w = byId(ch.id); if (!w) continue;
      w.pos = w.pos.filter((c) => !(ch.remove || []).includes(c));
      for (const c of ch.add || []) if (!w.pos.includes(c)) w.pos.push(c);
      if (isCellar(w)) w.j = janelaDe(w);
    }
  } else if (path === "drink") { const w = byId(b.id); if (w && isCellar(w)) drankLocally(w, b.code, b); }
  else if (path === "update") { const w = byId(b.id); if (w) editLocally(w, b.fields); }
  else if (path === "wine" && b.out) {
    S.wines.push({ id: "local-" + Math.random().toString(36).slice(2), url: "", n: b.name, w: b.winery || null, c: b.country || null, reg: b.region || [], kinds: b.kinds || [],
      k: Object.keys(KIND_EN).find((k) => (b.kinds || []).includes(KIND_EN[k])) || null, g: b.grapes || [], s: b.safra || null, v: b.value === "" || b.value == null ? null : +b.value, viv: null, abv: null, b: 1,
      tag: "Had", had: b.out.date, srv: b.out.serving, ven: b.out.where || null, ppl: b.out.people || [], nota: b.out.nota || null, com: b.comment || null, pos: [], ct: todayISO() });
  }
}
const cellar = () => S.wines.filter(isCellar);
const byId = (id) => S.wines.find((w) => w.id === id);
function occupancy() {
  const m = new Map();
  for (const w of cellar()) for (const c of w.pos) if (!m.has(c)) m.set(c, w);
  return m;
}
// dois vinhos no mesmo vão, código que não existe no desenho ou mais vãos que garrafas (edições feitas direto no Notion)
function positionProblems() {
  const all = new Set(["CLI", "AMB"].flatMap((z) => [...codesOf(z), ...topCodes(z)])), by = new Map(), out = [];
  for (const w of cellar()) for (const c of w.pos) by.set(c, [...(by.get(c) || []), w]);
  for (const w of cellar()) {
    const why = [];
    for (const c of w.pos) {
      if (!all.has(c)) why.push(`${c} não existe no desenho`);
      const other = by.get(c).find((x) => x !== w); if (other) why.push(`${c} também está com ${other.n}`);
    }
    if (w.pos.length > nBottles(w)) why.push(`${garrafasTxt(nBottles(w))}, mas ${w.pos.length} vãos marcados`);
    if (why.length) out.push([w, why.join(" · ")]);
  }
  return out;
}
// o que mais ganha indo da ambiente para a climatizada: num vão livre ou no lugar de um tinto que está para ser aberto
function trocasDeAdega() {
  const occ = occupancy(), livres = codesOf("CLI").filter((c) => !occ.has(c)), tops = new Set(topCodes("AMB")), out = [];
  const sobe = cellar().filter((w) => w.j?.ganhoCli >= 1.2 && !w.pos.every((c) => tops.has(c))).sort((a, b) => b.j.ganhoCli - a.j.ganhoCli);
  const desce = cellar().filter((w) => w.j && w.k === "Tinto" && (w.v || 0) < 250 && w.pos.length === 1 && w.pos[0].startsWith("CLI") && ["passou", "ultimo", "ponto"].includes(w.j.status) && w.j.sobram < 3.5)
    .sort((a, b) => a.j.sobram - b.j.sobram);
  for (const w of sobe) {
    if (out.length === 3) break;
    const de = w.pos.find((c) => c.startsWith("AMB") && !tops.has(c));
    if (livres.length) out.push({ w, de, para: livres.shift() });
    else if (desce.length) { const x = desce.shift(); out.push({ w, de, para: x.pos[0], x }); }
    else break;
  }
  return out;
}
const unplaced = (w) => Math.max(0, nBottles(w) - w.pos.length);

let refreshing = null;
async function refresh(quiet) {
  if (refreshing) return refreshing;
  setSync("busy");
  refreshing = (async () => {
    try {
      let d;
      for (let i = 0; i < 4; i++) {
        while (writing) await new Promise((ok) => setTimeout(ok, 120));
        const seq = writeSeq;
        d = await api("wines");
        if (seq === writeSeq && !writing) break;
      }
      setData(d); store.set(CACHE_KEY, d);
      setSync("ok"); render();
      if (!S.opts) loadOptions();
    } catch (e) {
      setSync("err");
      if (!S.wines.length) render();
      if (!quiet) toast(e.message, true);
    } finally { refreshing = null; }
  })();
  return refreshing;
}
async function loadOptions() {
  try { S.opts = await api("options"); store.set(OPTS_KEY, S.opts); } catch {}
}
function setSync(state) {
  const b = $("#syncBtn");
  // terminou de atualizar: a seta vira ✓ com desfoque por um instante
  if (b.dataset.state === "busy" && state !== "busy" && state !== "err") {
    b.classList.add("done"); clearTimeout(b._done); b._done = setTimeout(() => b.classList.remove("done"), 1500);
  }
  b.classList.toggle("busy", state === "busy"); b.classList.toggle("err", state === "err");
  b.dataset.state = state; syncLabel();
}
function syncText() {
  const st = $("#syncBtn").dataset.state;
  if (st === "busy") return "atualizando…";
  if (st === "err") return "sem conexão · última leitura " + (S.readAt ? fmtDate(S.readAt) : "—");
  if (!S.readAt) return "";
  const min = Math.round((Date.now() - new Date(S.readAt)) / 60000);
  return "Notion " + (min < 1 ? "agora" : min < 60 ? `há ${min} min` : min < 1440 ? `há ${Math.round(min / 60)} h` : fmtDate(S.readAt));
}
function syncLabel() {
  const subs = {
    adega: [syncText()],
    abrir: ["pela janela estimada de cada vinho"],
    mapa: ["toque num vão para ver ou mover"],
    num: ["o que entra, sai e fica"],
  };
  $("#viewSub").textContent = (subs[S.view] || []).filter(Boolean).join(" · ");
}

/* ================= login ================= */
// A chave pode vir no link (…/cellar/#k=…), como no Grifo e no Fila. O #k= fica no endereço de
// propósito: no iPhone, o app da Tela de Início tem armazenamento próprio, então o "Adicionar à
// Tela de Início" precisa guardar o endereço com a chave.
function keyFromLink() {
  const m = location.hash.match(/[#&]k=([^&]+)/);
  if (!m) return null;
  try { return decodeURIComponent(m[1]); } catch { return m[1]; }
}
function logout(msg) {
  store.del(PIN_KEY);
  // chave do link recusada: tira do endereço para não voltar a usá-la no próximo carregamento
  if (keyFromLink()) history.replaceState(null, "", location.pathname + location.search);
  $("#app").hidden = true; $("#login").hidden = false;
  $("#loginErr").textContent = msg && msg !== "Senha incorreta." ? msg : "";
}
$("#loginForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const pin = $("#pin").value.trim(); if (!pin) return;
  const btn = e.submitter; btn.disabled = true; $("#loginErr").textContent = "";
  store.set(PIN_KEY, pin);
  try {
    const d = await api("wines");
    setData(d); store.set(CACHE_KEY, d);
    start();
  } catch (err) {
    store.del(PIN_KEY);
    $("#loginErr").textContent = err.message;
  } finally { btn.disabled = false; }
});

/* ================= navegação ================= */
// iPad: "largo" usa duas colunas e a folha vira painel à direita; "lado" (deitado) tem coluna fixa ao lado da lista
const LARGO = matchMedia("(min-width:700px) and (min-height:500px)"), LADO = matchMedia("(min-width:1000px) and (min-height:500px)");
const ladoTop = (root) => $(".lado-in", root)?.scrollTop || 0;
const ladoVolta = (root, y) => { const el = $(".lado-in", root); if (el && y) el.scrollTop = y; };
const TITLES = { adega: "Adega", abrir: "Quando abrir", mapa: "Posições", num: "Números" };
function go(v, opts = {}) {
  if (S.view !== v) S.scroll[S.view] = window.scrollY;
  S.view = v;
  $$(".tabbar button").forEach((b) => b.classList.toggle("on", b.dataset.v === v));
  $$(".view").forEach((s) => (s.hidden = s.id !== "v-" + v));
  $("#viewTitle").textContent = TITLES[v];
  $("#bellBtn").hidden = v !== "adega";
  render();
  // volta para onde a aba estava; o cabeçalho encolhe antes, senão a lista anda depois de rolar
  const y = opts.top ? 0 : S.scroll[v] || 0;
  $(".head").classList.toggle("scrolled", y > 8);
  window.scrollTo(0, y);
}
$$(".tabbar button").forEach((b) => b.addEventListener("click", () => {
  const v = b.dataset.v;
  if (v === S.view) {                                       // tocar na aba aberta sobe ao topo
    window.scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    // se a rolagem suave não chegar (aparelho que não a faz), pula; quem já pôs o dedo na tela manda
    let dedo = false; window.addEventListener("touchstart", () => { dedo = true; }, { once: true, passive: true });
    setTimeout(() => { if (!dedo && S.view === v && window.scrollY > 0) window.scrollTo(0, 0); }, 700);
    return;
  }
  if (v !== "mapa") S.move = null;
  if ($("#sheet").classList.contains("on")) closeSheet();   // deitado no iPad, as abas continuam à mão com o painel aberto
  go(v);
}));

// pílula deslizante: um fundo só que escorrega até a opção escolhida (barra de abas e segmentos).
// A borda da frente vai primeiro e a de trás alcança. Lembra a posição por grupo, então desliza
// mesmo quando o segmento é redesenhado.
const glideMem = new Map();
const glideKey = (c) => c.classList.contains("tabbar") ? "tabbar" : [...c.children].map((b) => Object.values(b.dataset || {}).join()).join("|");
function glide(c) {
  const on = c.querySelector(':scope > button.on, :scope > button[aria-pressed="true"]');
  let g = c.querySelector(":scope > .glider");
  if (!on || !on.offsetWidth) { if (g) g.style.opacity = 0; return; }
  if (!g) { g = document.createElement("i"); g.className = "glider"; g.setAttribute("aria-hidden", "true"); c.prepend(g); c.classList.add("glides"); }
  const pos = { l: on.offsetLeft, r: c.clientWidth - on.offsetLeft - on.offsetWidth, t: on.offsetTop, h: on.offsetHeight };
  const key = glideKey(c), cur = c._glide, prev = cur || glideMem.get(key);
  glideMem.set(key, pos);
  if (cur && cur.l === pos.l && cur.r === pos.r && cur.t === pos.t && cur.h === pos.h) return;
  c._glide = pos;
  const put = (q) => Object.assign(g.style, { left: q.l + "px", right: q.r + "px", top: q.t + "px", height: q.h + "px", opacity: 1 });
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!prev || calm || (prev.l === pos.l && prev.r === pos.r && prev.t === pos.t)) { g.style.transition = "none"; put(pos); return; }
  g.style.transition = "none"; put(prev); void g.offsetWidth;
  const fast = ".26s cubic-bezier(.3,.9,.3,1)", slow = ".42s cubic-bezier(.3,.9,.3,1) .05s";
  g.style.transition = pos.t !== prev.t ? `top ${fast}` : pos.l > prev.l ? `right ${fast}, left ${slow}` : `left ${fast}, right ${slow}`;
  put(pos);
}
let glideRaf = 0;
const glideAll = () => { cancelAnimationFrame(glideRaf); glideRaf = requestAnimationFrame(() => $$(".tabbar, .seg").forEach(glide)); };
new MutationObserver(glideAll).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["class", "aria-pressed", "hidden"] });
window.addEventListener("resize", () => { $$(".tabbar, .seg").forEach((c) => (c._glide = null)); glideMem.clear(); glideAll(); });
glideAll();
$("#syncBtn").addEventListener("click", () => refresh());
$("#newBtn").addEventListener("click", () => { haptic(); openNovo(); });
$("#bellBtn").addEventListener("click", openNotify);
$("#outbox").addEventListener("click", openOutbox);
window.addEventListener("scroll", () => $(".head").classList.toggle("scrolled", window.scrollY > 8), { passive: true });

function render() {
  if (S.view === "adega") renderAdega();
  else if (S.view === "abrir") renderAbrir();
  else if (S.view === "mapa") renderMapa();
  else if (S.view === "num") renderNum($("#v-num"), H);
  syncLabel();
}

/* ================= componentes ================= */
function statusPill(w) {
  const j = w.j;
  if (!j) return `<span class="pill st-none">sem safra</span>`;
  return `<span class="pill st-${j.status}"><i></i>${JAN_LABEL[j.status]}</span>`;
}
// na lista a etiqueta é curta (a cor diz a fase, o ano diz até quando); na ficha vai por extenso
function quandoCurto(j) {
  const now = anoAgora(), ate = Math.floor, de = (x) => (x <= now ? Math.floor(x) : Math.round(x));
  return { passou: "abrir já", ultimo: `até ${ate(j.anoFim)}`, ponto: `até ${ate(j.anoAugeFim)}`, cedo: `auge ${de(j.anoAuge)}`, guardar: `em ${de(j.anoIni)}` }[j.status];
}
function shortPill(w) {
  const j = w.j;
  if (!j) return `<span class="pill st-none">sem safra</span>`;
  return `<span class="pill st-${j.status}" title="${JAN_LABEL[j.status]}"><i></i><span class="vh">${JAN_LABEL[j.status]}: </span>${quandoCurto(j)}</span>`;
}
// segunda linha: só o que o nome ainda não diz, com o mais útil primeiro
function rowMeta(w) {
  const n = norm(w.n), prod = (w.w || "").replace(/\s*\([^)]*\)/g, "").trim();
  const dito = norm(prod).split(/[^a-z0-9]+/).filter((x) => x.length > 2).every((x) => n.includes(x));
  return [pais(w.c), w.s && !n.includes(w.s) && w.s, prod && !dito && prod].filter(Boolean).join(" · ");
}
// pulso de confirmação: o vinho que acabou de mudar pisca quando a folha fecha
function markPulse(id, hero = false) { S.pulse = { id, hero, t: null }; }
function firePulse() {
  const p = S.pulse; if (!p || p.t) return;
  p.t = Date.now(); setTimeout(() => { if (S.pulse === p) S.pulse = null; }, 1400);
  requestAnimationFrame(() => {
    const els = [...$$(`.view:not([hidden]) .wine[data-id="${CSS.escape(String(p.id))}"]`), ...(p.hero ? $$(".view:not([hidden]) .hero .big") : [])];
    els.forEach((el) => { el.classList.remove("pulse"); void el.offsetWidth; el.classList.add("pulse"); });
  });
}
const pulseCls = (w) => { const p = S.pulse; return p?.t && p.id === w.id && Date.now() - p.t < 1200 ? ` pulse" style="animation-delay:-${Date.now() - p.t}ms` : ""; };
function wineRow(w, opts = {}) {
  const meta = rowMeta(w);
  const right = opts.had
    ? `${w.srv === "Taça" ? `<span class="pill srv">taça</span>` : ""}<span class="qty">${fmtDate(w.had)}</span>${w.nota ? `<span class="qty">${esc(w.nota.replace(/⭐️ ?/g, "★").replace(/ /g, ""))}</span>` : ""}`
    : `${shortPill(w)}<span class="qty">${nBottles(w) > 1 ? `${nBottles(w)}× ` : ""}${w.pos.length ? `<span class="code codes">${esc(w.pos[0])}${w.pos.length > 1 ? ` +${w.pos.length - 1}` : ""}</span>` : `<span class="codes">sem lugar</span>`}</span>`;
  return `<button class="wine${S.openId === w.id ? " aberto" : ""}${pulseCls(w)}" data-id="${w.id}">
    ${bottleIcon(w)}
    <span><span class="nm">${esc(w.n)}</span><span class="meta">${esc(meta)}</span></span>
    <span class="side">${right}</span></button>`;
}
function bindRows(root) {
  $$(".wine", root).forEach((b) => b.addEventListener("click", () => openWine(byId(b.dataset.id))));
}
function chip(label, pressed, attrs = "", dot) {
  return `<button class="chip" aria-pressed="${!!pressed}" ${attrs}>${dot ? `<span class="dot" style="background:${dot}"></span>` : ""}${esc(label)}</button>`;
}
const bottleIcon = (w) => `<span class="bottle${LIGHT_KINDS.has(w.k) ? " light" : ""}" style="background:${kindColor(w.k)}"><svg viewBox="0 0 16 30"><path d="M6 1h4v7c0 1.5 4 3 4 7v12.5a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 2 27.5V15c0-4 4-5.5 4-7z"/></svg></span>`;
const searchBox = (val, ph) => `<div class="search glass"><svg class="i" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>
  <input type="search" value="${esc(val)}" placeholder="${esc(ph)}" autocomplete="off" enterkeyhint="search"><button type="button" class="sx" aria-label="Limpar busca"><svg class="i" viewBox="0 0 24 24"><path d="M7 7l10 10M17 7L7 17"/></svg></button></div>`;
document.addEventListener("click", (e) => {
  const b = e.target.closest(".search .sx"); if (!b) return;
  const i = b.parentElement.querySelector("input"); i.value = ""; i.dispatchEvent(new Event("input", { bubbles: true }));
});
// no iPhone, tocar no ✕ não pode fechar o teclado de quem ainda está digitando
document.addEventListener("pointerdown", (e) => { if (e.target.closest(".search .sx")) e.preventDefault(); });
// procura em qualquer dado do vinho; com várias palavras, todas precisam aparecer ("malbec 2024 joão")
const hay = (w) => norm([w.n, w.w, w.c, PT[w.c], w.s, ...(w.g || []), ...(w.reg || []), ...(w.pos || []), w.k, w.nat && "natural",
  S.tripBy.get(w.t)?.n, w.ven, ...(w.ppl || []), w.com, w.nota && w.nota.replace(/⭐️ ?/g, "★"), w.bought,
  w.had, w.had && fmtDate(w.had), w.had && MESES[+w.had.slice(5, 7) - 1], w.tag === "Had" ? `bebido bebi ${w.srv === "Taça" ? "taça taca fora" : "garrafa"}` : "adega",
  w.v != null && `R$${Math.round(w.v)} ${Math.round(w.v)}`, w.viv != null && `vivino ${w.viv}`].filter(Boolean).join(" "));
const matches = (w, q) => { const t = norm(q).split(/\s+/).filter(Boolean); if (!t.length) return true; const h = hay(w); return t.every((x) => h.includes(x)); };
// campo de busca que não é recriado a cada letra (recriar o campo faz o iPhone "comer" letras e o corretor)
function liveSearch(inp, onChange) {
  let t = null, composing = false;
  const fire = () => { clearTimeout(t); t = setTimeout(() => onChange(inp.value), 90); };
  inp.addEventListener("compositionstart", () => { composing = true; });
  inp.addEventListener("compositionend", () => { composing = false; fire(); });
  inp.addEventListener("input", (e) => { if (!composing && !e.isComposing) fire(); });
}
const typing = (root) => { const i = $(".search input", root); return i && i === document.activeElement; };

/* ================= ADEGA ================= */
// esqueleto enquanto a adega não chega; quando chega, o brilho "varre" e revela os vinhos de verdade
const skeleton = () => `<div class="skel" aria-label="Carregando a adega…"><div class="sk sk-busca"></div><div class="sk sk-hero"></div><div class="sk sk-sect"></div>
  <div class="list">${Array.from({ length: 7 }, () => `<div class="wine"><i class="sk sk-ic"></i><span><i class="sk sk-l1"></i><i class="sk sk-l2"></i></span><i class="sk sk-r"></i></div>`).join("")}</div></div>`;
function revealAfterSkeleton(root) {
  if (!S.skel) return;
  S.skel = false;
  root.classList.add("reveal");
  setTimeout(() => root.classList.remove("reveal"), 1400);
}
function renderAdega() {
  const root = $("#v-adega");
  const all = cellar();
  if (!S.wines.length) {
    if ($("#syncBtn").dataset.state === "err") {
      root.innerHTML = `<div class="card" style="text-align:center"><h3>Não consegui carregar a adega</h3><p class="cap">Confira a internet e tente de novo.</p><button class="btn primary" id="retry">Tentar de novo</button></div>`;
      $("#retry", root).onclick = () => { root.innerHTML = skeleton(); S.skel = true; refresh(); };
    } else { root.innerHTML = skeleton(); S.skel = true; }
    return;
  }
  const f = S.f, had = S.at === "had";
  let rows = all.filter((w) => matches(w, f.q)
    && (!f.kind || w.k === f.kind) && inStatus(w, f.status)
    && (!f.zone || (f.zone === "none" ? !w.pos.length : w.pos.some((c) => c.startsWith(f.zone)))));
  const sorters = {
    urg: (a, b) => urgencia(a.j) - urgencia(b.j) || a.n.localeCompare(b.n),
    nome: (a, b) => a.n.localeCompare(b.n),
    safra: (a, b) => (a.s || "9999").localeCompare(b.s || "9999"),
    preco: (a, b) => (b.v || 0) - (a.v || 0),
    novo: (a, b) => (b.ct || "").localeCompare(a.ct || ""),
  };
  rows.sort(sorters[f.sort]);
  const soma = (ws) => ws.reduce((s, w) => s + nBottles(w), 0);
  const garrafas = soma(all), cnt = (st) => soma(all.filter((w) => inStatus(w, st)));
  const valor = all.reduce((s, w) => s + (w.v || 0) * nBottles(w), 0);
  // bebidos: a busca vale para as duas listas, e o seletor mostra quantos há em cada uma
  const hist = S.wines.filter((w) => w.tag === "Had" && matches(w, f.q)).sort((a, b) => (b.had || "").localeCompare(a.had || ""));
  const naAdega = f.q ? all.filter((w) => matches(w, f.q)).length : all.length;
  const seg = `<div class="seg glass" id="atseg"><button data-at="cellar" aria-pressed="${!had}">Na adega <span class="ct">${naAdega}</span></button><button data-at="had" aria-pressed="${had}">Já bebidos <span class="ct">${hist.length}</span></button></div>`;
  const stBtn = (st, n, l) => `<button data-hs="${st}" aria-pressed="${f.status === st}" ${n ? "" : "disabled"}><b>${n}</b>${l}</button>`;
  const stTot = JAN_ORDER.map((st) => [st, cnt(st)]).filter(([, n]) => n);
  // no iPad deitado o resumo e os filtros ficam sempre à vista, na coluna ao lado
  const top = seg + `<div class="lado"><div class="lado-in"><div${had || f.q || f.kind || f.zone ? ' class="so-lado"' : ""}><div class="hero">
      <div class="hl"><span class="big">${garrafas}</span><span class="lbl">${garrafas === 1 ? "garrafa" : "garrafas"} em ${all.length} ${all.length === 1 ? "rótulo" : "rótulos"}</span>${valor ? `<span class="val">${brl(valor)}</span>` : ""}</div>
      <div class="statusbar">${stTot.map(([st, n]) => `<i style="width:${(n / garrafas) * 100}%;background:var(${ST_VAR[st]})"></i>`).join("")}</div>
      <div class="hs">${stBtn("logo", cnt("logo"), "abrir logo")}${stBtn("ponto", cnt("ponto"), "no auge")}${stBtn("espera", cnt("espera"), "podem esperar")}</div></div>
    ${completeCard()}</div>${had ? "" : `<div class="so-lado">${filterGroups()}</div>`}</div></div>`;
  const filtrado = f.q || f.kind || f.zone || f.status;
  const body = had ? bebidosHtml(hist) : `
    ${filterRow()}
    ${filtrado ? `<div class="sect sm"><h2>Resultado</h2><span>${garrafasTxt(soma(rows))} · ${rows.length} ${rows.length === 1 ? "rótulo" : "rótulos"}</span></div>` : ""}
    ${rows.length ? `<div class="list">${rows.map((w) => wineRow(w)).join("")}</div>` : `<p class="empty">Nenhuma garrafa na adega com ${f.q ? "essa busca" : "esses filtros"}.</p>`}
    ${f.q && hist.length ? `<button class="btn" id="verHad" style="margin-top:12px;width:100%">Ver ${hist.length} já ${hist.length === 1 ? "bebido" : "bebidos"}</button>` : ""}`;
  const ly = ladoTop(root);
  if (typing(root) && $("#adTop", root)) { $("#adTop", root).innerHTML = top; $("#adBody", root).innerHTML = body; }
  else {
    root.innerHTML = `${searchBox(f.q, "Vinho, uva, ano, com quem…")}<div id="adTop">${top}</div><div id="adBody">${body}</div>`; revealAfterSkeleton(root);
    liveSearch($(".search input", root), (v) => { S.f.q = v; S.hadN = 60; renderAdega(); });
  }
  ladoVolta(root, ly);
  if (!had) { bindFilterRow(root); bindFilterGroups(root, renderAdega); }
  const show = (at) => { haptic(); S.at = at; S.hadN = 60; renderAdega(); };
  $$("[data-at]", root).forEach((b) => b.onclick = () => { if (b.dataset.at !== S.at) show(b.dataset.at); });
  $$("[data-hs]", root).forEach((b) => b.onclick = () => { haptic(); f.status = f.status === b.dataset.hs && !had ? null : b.dataset.hs; S.at = "cellar"; renderAdega(); });
  $("#verHad", root)?.addEventListener("click", () => { show("had"); window.scrollTo(0, 0); });
  $("#complete", root)?.addEventListener("click", () => openComplete());
  $("#hadMore", root)?.addEventListener("click", () => { S.hadN += 120; renderAdega(); });
  bindRows(root);
}
// já bebidos, do mais recente para o mais antigo, separados por mês
const MES_L = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
function bebidosHtml(hist) {
  if (!hist.length) return `<p class="empty">${S.f.q ? "Nada bebido com essa busca." : "Nada registrado ainda."}</p>`;
  const mes = (w) => (w.had || "").slice(0, 7), tot = new Map();
  hist.forEach((w) => tot.set(mes(w), (tot.get(mes(w)) || 0) + 1));
  const by = new Map(); hist.slice(0, S.hadN).forEach((w) => by.set(mes(w), [...(by.get(mes(w)) || []), w]));
  return [...by].map(([m, ws], i) => `<div class="sect sm"${i ? "" : ' style="margin-top:10px"'}><h2>${m ? `${MES_L[+m.slice(5) - 1]} ${m.slice(0, 4)}` : "Sem data"}</h2><span>${tot.get(m)}</span></div>
    <div class="list">${ws.map((w) => wineRow(w, { had: true })).join("")}</div>`).join("")
    + (hist.length > S.hadN ? `<button class="btn" id="hadMore" style="margin-top:12px;width:100%">Mostrar mais · faltam ${hist.length - S.hadN}</button>` : "");
}

/* ================= FILTROS (um botão só, menos opções na tela) ================= */
const SORTS = [["urg", "Abrir primeiro"], ["nome", "Nome"], ["safra", "Safra"], ["preco", "Preço"], ["novo", "Recentes"]];
const ZONE_L = { CLI: "Climatizada", AMB: "Ambiente", none: "Sem posição" };
const activeFilters = () => [
  S.f.kind && { k: "kind", l: S.f.kind, dot: kindColor(S.f.kind) },
  S.f.zone && { k: "zone", l: ZONE_L[S.f.zone] },
  S.f.status && { k: "status", l: { logo: "Abrir logo", espera: "Podem esperar" }[S.f.status] || JAN_LABEL[S.f.status] },
].filter(Boolean);
function filterRow() {
  const act = activeFilters();
  return `<div class="chips" id="frow">
    <button class="chip filterbtn" id="fopen" aria-pressed="${act.length > 0}"><svg class="i" viewBox="0 0 24 24" style="width:17px;height:17px"><path d="M4 6h16M7 12h10M10 18h4"/></svg>Filtros${act.length ? `<span class="n">${act.length}</span>` : ""}</button>
    ${act.map((a) => chip(`${a.l} ✕`, true, `data-clear="${a.k}"`, a.dot)).join("")}
    <button class="chip" id="fsort">${esc(SORTS.find(([k]) => k === S.f.sort)[1])} ▾</button>
  </div>`;
}
function bindFilterRow(root) {
  $("#fopen", root).onclick = () => openFilters();
  $("#fsort", root).onclick = () => openFilters();
  $$("[data-clear]", root).forEach((b) => b.onclick = () => { S.f[b.dataset.clear] = null; renderAdega(); });
}
function filterGroups() {
  const all = cellar(), f = S.f;
  const kinds = KIND_LIST.filter((k) => all.some((w) => w.k === k));
  return `<p class="fgroup">Tipo</p><div class="chips wrapchips">${chip("Todos", !f.kind, 'data-fk=""')}${kinds.map((k) => chip(k, f.kind === k, `data-fk="${k}"`, kindColor(k))).join("")}</div>
    <p class="fgroup">Onde está</p><div class="chips wrapchips">${chip("Qualquer lugar", !f.zone, 'data-fz=""')}${Object.entries(ZONE_L).map(([k, l]) => chip(l, f.zone === k, `data-fz="${k}"`)).join("")}</div>
    <p class="fgroup">Quando abrir</p><div class="chips wrapchips">${chip("Todos", !f.status, 'data-fs=""')}${JAN_ORDER.map((st) => chip(JAN_LABEL[st], f.status === st || ST_GROUP[f.status]?.includes(st), `data-fs="${st}"`, `var(${ST_VAR[st]})`)).join("")}</div>
    <p class="fgroup">Ordenar por</p><div class="chips wrapchips">${SORTS.map(([k, l]) => chip(l, f.sort === k, `data-fo="${k}"`)).join("")}</div>`;
}
function bindFilterGroups(root, done) {
  const on = (at, k, vazio) => $$(`[data-${at}]`, root).forEach((b) => b.onclick = () => { haptic(); S.f[k] = b.dataset[at] || vazio; done(); });
  on("fk", "kind", null); on("fz", "zone", null); on("fs", "status", null); on("fo", "sort", "urg");
}
function openFilters() {
  const all = cellar(), f = S.f;
  const n = all.filter((w) => (!f.kind || w.k === f.kind) && inStatus(w, f.status)
    && (!f.zone || (f.zone === "none" ? !w.pos.length : w.pos.some((c) => c.startsWith(f.zone))))).length;
  openSheet(`<p class="eyebrow">Adega</p><h2>Filtros</h2>
    ${filterGroups()}
    <div class="btnrow" style="margin-top:20px"><button class="btn" id="fclear">Limpar</button><button class="btn primary" id="fdone">Ver ${n} ${n === 1 ? "rótulo" : "rótulos"}</button></div>`, (root) => {
    bindFilterGroups(root, () => { renderAdega(); openFilters(); });
    $("#fclear", root).onclick = () => { Object.assign(f, { kind: null, zone: null, status: null, sort: "urg" }); renderAdega(); openFilters(); };
    $("#fdone", root).onclick = closeSheet;
  });
}

/* ================= QUANDO ABRIR ================= */
function renderAbrir() {
  const root = $("#v-abrir");
  const all = cellar();
  const groups = JAN_ORDER.map((st) => ({ st, rows: all.filter((w) => w.j?.status === st).sort((a, b) => urgencia(a.j) - urgencia(b.j)) }));
  const semSafra = all.filter((w) => !w.j);
  const HINT = {
    passou: "Pela estimativa já passaram da janela. Abra logo — muitos ainda estão bons.",
    ultimo: "O auge já ficou para trás. Ainda bons, mas só perdem daqui para a frente.",
    ponto: "Na melhor fase. Em cima, os que saem do auge primeiro.",
    cedo: "Já dá para abrir, mas ainda melhoram com o tempo.",
    guardar: "Fechados demais para abrir agora.",
  };
  const porFase = groups.map((g) => g.rows.length ? `
    <div class="sect"><h2><span class="pill st-${g.st}"><i></i>${JAN_LABEL[g.st]}</span></h2><span>${garrafasTxt(g.rows.reduce((s, w) => s + nBottles(w), 0))}</span></div>
    <p class="note" style="margin-top:-4px">${HINT[g.st]}</p>
    <div class="list">${g.rows.map((w) => wineRow(w)).join("")}</div>` : "").join("");
  const ly = ladoTop(root);
  root.innerHTML = `<div class="lado"><div class="lado-in">${tonightCard()}</div></div>`
    + `<div class="seg glass" style="margin-top:18px"><button data-por="fase" aria-pressed="${S.abrirPor === "fase"}">Por fase</button><button data-por="ano" aria-pressed="${S.abrirPor === "ano"}">Por ano</button><button data-por="linha" aria-pressed="${S.abrirPor === "linha"}">Gráfico</button></div>`
    + (S.abrirPor === "ano" ? planoPorAno(all) : S.abrirPor === "linha" ? linhaDoTempo(all) : porFase)
    + (semSafra.length ? `<div class="sect"><h2>Sem safra</h2><span>${semSafra.length}</span></div><div class="list">${semSafra.map((w) => wineRow(w)).join("")}</div>` : "")
    + `<p class="note">A janela é uma estimativa pelo estilo: tipo, casta, safra, região, preço, Vivino e onde a garrafa está guardada. Toque num vinho para ver o porquê e a margem de erro.</p>`;
  ladoVolta(root, ly);
  bindRows(root);
  $$("[data-por]", root).forEach((b) => b.onclick = () => { S.abrirPor = b.dataset.por; renderAbrir(); });
  bindTonight(root, renderAbrir);
  if (S.abrirPor === "linha") bindLinha(root, all);
}
const anoAgora = () => { const d = new Date(); return d.getFullYear() + d.getMonth() / 12 + d.getDate() / 365; };
// em que ano abrir cada vinho: o último ano do auge. Quem já saiu do auge entra em "Agora"
function planoPorAno(all) {
  const now = anoAgora(), y0 = Math.floor(now), MAX = y0 + 8, by = new Map();
  for (const w of all) {
    if (!w.j) continue;
    const k = w.j.status === "passou" || w.j.status === "ultimo" ? 0 : Math.min(MAX, Math.floor(w.j.anoAugeFim));
    by.set(k, [...(by.get(k) || []), w]);
  }
  const anos = [...by.keys()].sort((a, b) => a - b); if (!anos.length) return "";
  const soma = (rows) => rows.reduce((s, w) => s + nBottles(w), 0), top = Math.max(...[...by.values()].map(soma));
  // ritmo que dá conta de tudo dentro do auge: o ponto mais apertado da fila
  let cum = 0, ritmo = 0, ate = y0;
  for (const w of all.filter((x) => x.j).sort((a, b) => a.j.anoAugeFim - b.j.anoAugeFim)) {
    cum += nBottles(w); const r = cum / Math.max(1, w.j.anoAugeFim - now);
    if (r > ritmo) { ritmo = r; ate = Math.max(y0 + 1, Math.floor(w.j.anoAugeFim)); }
  }
  const d365 = new Date(Date.now() - 365 * 864e5).toISOString().slice(0, 10);
  const casa = S.wines.filter((w) => w.tag === "Had" && w.srv !== "Taça" && w.had >= d365 && /^casa$/i.test((w.ven || "").trim())).length;
  const preciso = Math.ceil(ritmo);
  return `<p class="note">Ano em que cada vinho sai do auge: abra até lá. O trecho mais puxado vai até ${ate}: cerca de <b>${preciso} garrafas por ano</b>${by.has(0) ? `, contando ${soma(by.get(0))} que já ${soma(by.get(0)) === 1 ? "saiu" : "saíram"} do auge` : ""}.${casa ? ` Nos últimos 12 meses você registrou ${garrafasTxt(casa)} em casa${casa >= preciso ? ", então dá conta" : ""}.` : ""}</p>
    <div class="card plano">${anos.map((k) => { const rows = by.get(k).sort((a, b) => urgencia(a.j) - urgencia(b.j) || a.j.anoAugeFim - b.j.anoAugeFim), n = soma(rows);
      return `<details class="yr"><summary><span class="y">${k === 0 ? "Agora" : k === MAX ? `${k}+` : k}</span><span class="b"><i style="width:${(n / top) * 100}%;background:var(${k === 0 ? "--warn" : "--good"})"></i></span><span class="n">${n}</span></summary><div>${rows.map((w) => wineRow(w)).join("")}</div></details>`; }).join("")}</div>`;
}

/* linha do tempo: uma barra por vinho (a janela), com o auge cheio; arrastar o ano mostra a adega naquele momento */
const faseEm = (j, t) => t < j.anoIni ? "guardar" : t > j.anoFim ? "passou" : t >= j.anoAugeFim ? "ultimo" : t < j.anoAuge ? "cedo" : "ponto";
const FASE_L = { passou: ["passou", "passaram"], ultimo: ["nos últimos anos", "nos últimos anos"], ponto: ["no auge", "no auge"], cedo: ["pode esperar", "podem esperar"], guardar: ["para guardar", "para guardar"] };
function eixoLinha(all) {
  const now = anoAgora(), y0 = Math.floor(now), fins = all.filter((w) => w.j).map((w) => w.j.anoFim).sort((a, b) => a - b);
  // até onde vai a maioria; barras mais longas seguem para fora da borda
  const hi = Math.min(y0 + 14, Math.max(y0 + 6, Math.ceil(fins[Math.floor(fins.length * 0.9)] || y0) + 1)), lo = y0 - 2;
  return { now, y0, lo, hi, x: (y) => Math.min(100, Math.max(0, ((y - lo) / (hi - lo)) * 100)), t: (y) => (y <= y0 ? now : y + 0.5) };
}
function linhaDoTempo(all) {
  const ws = all.filter((w) => w.j); if (!ws.length) return "";
  const E = eixoLinha(all), passo = E.hi - E.lo > 9 ? 2 : 1, anos = [];
  for (let y = E.y0; y < E.hi; y += passo) anos.push(y);
  const ordem = (w) => (w.j.status === "passou" ? 0 : 1);
  ws.sort((a, b) => ordem(a) - ordem(b) || a.j.anoAugeFim - b.j.anoAugeFim || a.j.anoFim - b.j.anoFim);
  const trecho = (a, b) => `left:${E.x(a)}%;width:${Math.max(0, E.x(b) - E.x(a))}%`;
  return `<p class="note">Cada barra é a janela de um vinho; a parte cheia é o auge. Arraste o ano para ver como a adega estará se nada for aberto até lá.</p>
    <div class="linha" id="linha">
      <div class="lt"><div class="ltop"><b id="ltAno"></b><span id="ltMsg"></span></div>
        <div class="statusbar" id="ltBar"></div><div class="ltleg" id="ltLeg"></div>
        <div class="eixo" id="ltEixo" role="slider" tabindex="0" aria-label="Ano" aria-valuemin="${E.y0}" aria-valuemax="${E.hi - 1}">
          ${anos.map((y) => `<span style="left:${E.x(y === E.y0 ? E.now : y + 0.5)}%">${y === E.y0 ? "hoje" : passo > 1 ? `’${String(y).slice(2)}` : y}</span>`).join("")}<i id="ltPino"><svg class="i" viewBox="0 0 24 24"><path d="M9 7l-5 5 5 5M15 7l5 5-5 5"/></svg></i></div></div>
      <div class="lrows"><div class="lgrid" aria-hidden="true">${anos.slice(1).map((y) => `<i style="left:${E.x(y)}%"></i>`).join("")}<i class="cur" id="ltCur"></i></div>
        ${ws.map((w) => `<button class="lrow" data-id="${w.id}"><span class="ln"><span class="nm">${esc(w.n)}</span>${nBottles(w) > 1 ? `<span class="q">${nBottles(w)}×</span>` : ""}<span class="qd">${quandoCurto(w.j)}</span></span>
          <span class="lb"><i class="win" style="${trecho(w.j.anoIni, w.j.anoFim)}"></i><i class="peak" style="${trecho(w.j.anoAuge, w.j.anoAugeFim)}"></i>${E.x(w.j.anoFim) === 0 ? `<i class="fora"></i>` : ""}</span></button>`).join("")}</div></div>`;
}
function bindLinha(root, all) {
  const eixo = $("#ltEixo", root); if (!eixo) return;
  const E = eixoLinha(all), rows = $$(".lrow", root).map((el) => [el, byId(el.dataset.id)]);
  rows.forEach(([el, w]) => el.addEventListener("click", () => openWine(w)));
  let ano = null;
  const pinta = (y) => {
    y = Math.min(E.hi - 1, Math.max(E.y0, y)); if (y === ano) return;
    const antes = ano; ano = S.linhaAno = y;
    const t = E.t(y), n = {}; let tot = 0;
    for (const [el, w] of rows) { const f = faseEm(w.j, t); el.style.setProperty("--f", `var(${ST_VAR[f]})`); n[f] = (n[f] || 0) + nBottles(w); tot += nBottles(w); }
    const on = JAN_ORDER.filter((f) => n[f]), rot = y === E.y0 ? "Hoje" : `Em ${y}`;
    $("#ltAno", root).textContent = rot; $("#ltMsg", root).textContent = `${n.ponto || 0} de ${tot} no auge`;
    $("#ltBar", root).innerHTML = on.map((f) => `<i style="width:${(n[f] / tot) * 100}%;background:var(${ST_VAR[f]})"></i>`).join("");
    $("#ltLeg", root).innerHTML = on.map((f) => `<span><i style="background:var(${ST_VAR[f]})"></i><b>${n[f]}</b> ${FASE_L[f][n[f] === 1 ? 0 : 1]}</span>`).join("");
    const x = E.x(t) + "%"; $("#ltPino", root).style.left = x; $("#ltCur", root).style.left = x;
    eixo.setAttribute("aria-valuenow", y); eixo.setAttribute("aria-valuetext", `${rot}: ${on.map((f) => `${n[f]} ${FASE_L[f][n[f] === 1 ? 0 : 1]}`).join(", ")}`);
    if (antes != null) haptic();
  };
  const doDedo = (e) => { const r = eixo.getBoundingClientRect(); pinta(Math.floor(E.lo + ((e.clientX - r.left) / r.width) * (E.hi - E.lo))); };
  let arrasta = false;
  eixo.addEventListener("pointerdown", (e) => { arrasta = true; try { eixo.setPointerCapture(e.pointerId); } catch {} doDedo(e); });
  eixo.addEventListener("pointermove", (e) => { if (arrasta) doDedo(e); });
  for (const ev of ["pointerup", "pointercancel"]) eixo.addEventListener(ev, () => { arrasta = false; });
  eixo.addEventListener("keydown", (e) => {
    const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
    const y = d ? ano + d : e.key === "Home" ? E.y0 : e.key === "End" ? E.hi - 1 : null;
    if (y != null) { e.preventDefault(); pinta(y); }
  });
  pinta(S.linhaAno ?? E.y0);
}

/* ================= FICHA ================= */
// vibração curta: Android usa vibrate; no iPhone (iOS 18+) tocar num switch escondido dá o "tique" do sistema
const haptic = (() => {
  let lab;
  return () => {
    try {
      if (navigator.vibrate) return void navigator.vibrate(8);
      if (!lab) {
        lab = document.createElement("label"); lab.setAttribute("aria-hidden", "true");
        lab.style.cssText = "position:fixed;left:-200px;top:0;width:1px;height:1px;overflow:hidden;opacity:0";
        const i = document.createElement("input"); i.type = "checkbox"; i.setAttribute("switch", ""); i.tabIndex = -1;
        lab.appendChild(i); document.body.appendChild(lab);
      }
      lab.click();
    } catch {}
  };
})();
let novoEl = null, foraEl = null, novoModo = "adega";   // os formulários sobrevivem a fechar a folha
// a folha entra no histórico do aparelho: o gesto (ou botão) de voltar fecha a folha em vez de sair do app
const nav = { in: !!history.state?.sheet, skip: false, want: false };
const navPush = () => { history.pushState({ sheet: 1 }, ""); nav.in = true; };
const navBack = () => { nav.in = false; nav.skip = true; history.back(); };
window.addEventListener("popstate", (e) => {
  if (nav.skip) { nav.skip = false; if (nav.want) { nav.want = false; navPush(); } return; }
  if (e.state?.sheet) return navBack();                     // "avançar" para uma folha que já fechou
  nav.in = false;
  if ($("#sheet").classList.contains("on")) closeSheet();
});
// deitado no iPad o painel de consulta não trava a tela: dá para tocar em outro vinho da lista. Formulário trava, para não perder o que foi digitado
function sheetMode() {
  const on = $("#sheet").classList.contains("on"), form = !!$("#sheetBody textarea, #sheetBody input:not([type=search]), #sheetBody select");
  const solto = LADO.matches && !form;
  document.body.classList.toggle("solto", on && solto);
  document.body.style.overflow = on && !solto ? "hidden" : "";
  $("#sheet").setAttribute("aria-modal", String(!solto));
}
function marcaAberto(id) {
  S.openId = id;
  $$("main .wine").forEach((b) => b.classList.toggle("aberto", !!id && b.dataset.id === id));
}
function openSheet(html, onMount) {
  const sh = $("#sheet"), bg = $("#sheetBg");
  if (!nav.in) { if (nav.skip) nav.want = true; else navPush(); }
  novoEl?.remove(); foraEl?.remove();
  $("#sheetBody").innerHTML = html;
  const m = $("main"); m.style.transformOrigin = `50% ${window.scrollY + innerHeight / 2}px`;
  document.body.classList.add("sheeted");
  sh.hidden = false; bg.hidden = false; sh.scrollTop = 0;
  // força o layout e abre já: com requestAnimationFrame, fechar logo em seguida deixava a folha reabrir sozinha
  void sh.offsetHeight; sh.classList.add("on"); bg.classList.add("on");
  sh.setAttribute("aria-label", $("h2", sh)?.textContent || "Detalhes");
  marcaAberto(null);
  onMount && onMount($("#sheetBody"));
  sheetMode();
}
function closeSheet() {
  const sh = $("#sheet"), bg = $("#sheetBg");
  sh.classList.remove("on"); bg.classList.remove("on");
  document.body.classList.remove("sheeted");
  marcaAberto(null); sheetMode();
  setTimeout(() => { if (!sh.classList.contains("on")) { sh.hidden = true; bg.hidden = true; } }, 260);
  setTimeout(firePulse, 180);
  // tira a folha do histórico só se ela continuar fechada (muita ação fecha uma e abre outra em seguida)
  clearTimeout(nav.t);
  nav.t = setTimeout(() => { nav.want = false; if (nav.in && !sh.classList.contains("on")) navBack(); }, 320);
}
$("#sheetBg").addEventListener("click", closeSheet);
$("#sheetX").addEventListener("click", () => { haptic(); closeSheet(); });
// arrastar a folha para baixo fecha
(() => {
  let y0 = null, dy = 0; const sh = $("#sheet");
  sh.addEventListener("touchstart", (e) => { if (!LARGO.matches && sh.scrollTop <= 0) { y0 = e.touches[0].clientY; dy = 0; } }, { passive: true });
  sh.addEventListener("touchmove", (e) => { if (y0 == null) return; dy = e.touches[0].clientY - y0; if (dy > 0) { sh.style.transition = "none"; sh.style.transform = `translateY(${dy}px)`; } }, { passive: true });
  sh.addEventListener("touchend", () => { if (y0 == null) return; sh.style.transition = ""; sh.style.transform = ""; if (dy > 110) { haptic(); closeSheet(); } y0 = null; });
})();
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeSheet(); });

function janelaBlock(w) {
  const j = w.j;
  if (!j) return isCellar(w) ? `<div class="jan"><span class="pill st-none">sem safra</span><p class="note" style="margin:6px 0 0">Sem safra nem data de compra não dá para estimar a janela.</p></div>` : "";
  const now = anoAgora(), ate = (x) => Math.floor(x), de = (x) => (x <= now ? Math.floor(x) : Math.round(x));   // o que já começou não pode aparecer como ano que vem
  const lo = Math.min(j.safra || 9999, Math.floor(j.anoIni), Math.floor(now)), hi = Math.max(Math.ceil(j.anoFim), Math.floor(now) + 1);
  const pct = (x) => Math.min(100, Math.max(0, ((x - lo) / (hi - lo)) * 100));
  const auge = de(j.anoAuge) >= ate(j.anoAugeFim) ? `${ate(j.anoAugeFim)}` : `${de(j.anoAuge)} a ${ate(j.anoAugeFim)}`;
  const txt = { guardar: `Espere até ${de(j.anoIni)}`, cedo: `Melhora até ${de(j.anoAuge)}`, ponto: `No auge até ${ate(j.anoAugeFim)}`,
    ultimo: `Abra até ${ate(j.anoFim)}`, passou: `Abra logo: ia até ${ate(j.anoFim)}` }[j.status];
  const n = nBottles(w), abrirEm = Math.max(now, j.anoAuge);
  const dica = n > 1 && !["passou", "ultimo"].includes(j.status) && ate(j.anoAugeFim) > Math.floor(abrirEm)
    ? `São ${n} garrafas: abra a primeira ${abrirEm > now + 0.5 ? `em ${de(abrirEm)}` : "agora"} e a última até ${ate(j.anoAugeFim)}, para acompanhar a evolução.` : "";
  return `<div class="jan">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">${statusPill(w)}<span style="font-size:13px;color:var(--ink2)">${txt}</span></div>
    <div class="bar"><div class="win" style="left:${pct(j.anoIni)}%;width:${pct(j.anoFim) - pct(j.anoIni)}%"></div><div class="peak" style="left:${pct(j.anoAuge)}%;width:${Math.max(2, pct(j.anoAugeFim) - pct(j.anoAuge))}%"></div><div class="now" style="left:calc(${pct(now)}% - 2px)"></div></div>
    <div class="years"><span>${lo}</span><span>auge ${auge}</span><span>${hi}</span></div>
    ${dica ? `<p class="dica">${dica}</p>` : ""}
    <p class="conf">Estimativa pelo estilo: pode variar cerca de ${j.margem} ${j.margem >= 2 ? "anos" : "ano"} para mais ou para menos.${j.falta.length ? ` Fica mais certa preenchendo ${j.falta.join(", ").replace(/, ([^,]*)$/, " e $1")}.` : ""}</p>
    <details><summary>Por que essa janela</summary><ul>${j.porque.map((p) => `<li>${esc(p)}</li>`).join("")}${j.ganhoCli >= 1 ? `<li>na climatizada duraria cerca de ${Math.round(j.ganhoCli)} ${Math.round(j.ganhoCli) === 1 ? "ano" : "anos"} a mais</li>` : ""}</ul></details></div>`;
}

function openWine(w, ctxCode) {
  if (!w) return;
  const trip = S.tripBy.get(w.t);
  const facts = [
    ["País", [pais(w.c), (w.reg || []).join(", ")].filter(Boolean).join(" · ")],
    ["Uvas", (w.g || []).join(", ")],
    ["Safra", w.s], ["Tipo", [w.k, w.nat ? "natural" : ""].filter(Boolean).join(", ")],
    ["Preço", w.v != null ? brl(w.v) : ""], ["Vivino", w.viv], ["Álcool", w.abv != null ? `${String(w.abv).replace(".", ",")}%` : ""],
    ["Viagem", trip ? trip.n : ""], ["Comprado", [w.bought, w.pur && fmtDate(w.pur)].filter(Boolean).join(" · ")],
    ...(isCellar(w) ? [] : [["Bebido", fmtDate(w.had)], ["Como", w.srv === "Taça" ? "Taça (fora de casa)" : "Garrafa"], ["Onde", w.ven], ["Com", (w.ppl || []).join(", ")], ["Nota", w.nota]]),
  ].filter(([, v]) => v != null && v !== "");
  const garr = nBottles(w);
  const posHtml = isCellar(w) ? `
    <div class="sect sm"><h2>Posição</h2><span>${garr} ${garr > 1 ? "garrafas" : "garrafa"}</span></div>
    <div class="posrow">
      ${w.pos.map((c) => `<button class="poschip" data-code="${c}"><span class="code">${c}</span><span style="font-size:12px;color:var(--ink2)">ver · mover</span></button>`).join("")}
      ${unplaced(w) ? (() => { const sg = suggestSlot(w); return `${sg ? `<button class="btn primary small" id="placeSug" data-code="${sg.code}">Guardar em ${sg.code}</button>` : ""}<button class="btn small" id="place">${sg ? "Outro vão" : w.pos.length ? `Posicionar mais ${unplaced(w)}` : "Escolher posição"}</button>`; })() : ""}
    </div>` : "";
  openSheet(`
    ${w.img ? `<div class="labelbox"><img class="labelimg" src="${esc(w.img)}" alt="" onerror="this.parentNode.hidden = true"></div>` : ""}
    <p class="eyebrow">${esc([w.k, pais(w.c)].filter(Boolean).join(" · ") || "Vinho")}</p>
    <h2>${esc(w.n)}</h2>
    <p class="sub">${esc([w.w, w.s].filter(Boolean).join(" · "))}</p>
    ${isCellar(w) ? `<button class="btn primary big" id="drink">Bebi esta garrafa</button>` : !w.nota && !isLocal(w) ? `<button class="btn primary big" id="rate">Dar nota</button>` : ""}
    ${posHtml}
    ${janelaBlock(w)}
    <dl class="facts">${facts.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join("")}</dl>
    ${w.com ? `<div class="card"><p class="comment">${esc(w.com)}</p></div>` : ""}
    <div class="btnrow" style="margin-top:12px">
      ${isLocal(w) ? `<p class="note">Ainda sendo enviado ao Notion.</p>` : `<button class="btn ghost small" id="edit" type="button">Editar</button>
      <a class="btn ghost small" href="${esc(w.url)}" target="_blank" rel="noopener">Abrir no Notion</a>`}
      ${w.link ? `<a class="btn ghost small" href="${esc(w.link)}" target="_blank" rel="noopener">Vivino</a>` : ""}
    </div>`, (root) => {
    $("#drink", root)?.addEventListener("click", () => openDrink(w, ctxCode));
    $("#place", root)?.addEventListener("click", () => { closeSheet(); startMove(w, null); });
    $("#placeSug", root)?.addEventListener("click", (e) => { const c = e.currentTarget.dataset.code; closeSheet(); savePositions([{ id: w.id, add: [c] }], `Guardado em ${c}`); });
    $("#edit", root)?.addEventListener("click", () => openEdit(w));
    $("#rate", root)?.addEventListener("click", () => openEdit(w, { focus: "nota" }));
    $$(".poschip", root).forEach((b) => b.addEventListener("click", () => openSlotActions(w, b.dataset.code)));
  });
  marcaAberto(w.id);
}

function openSlotActions(w, code) {
  openSheet(`
    <h2><span class="code" style="font-size:18px">${code}</span></h2>
    <p class="sub">${esc(w.n)}</p>
    <div class="form">
      <button class="btn" id="see">Ver no mapa</button>
      <button class="btn" id="mv">Mover para outro vão</button>
      <button class="btn" id="rm">Tirar desta posição</button>
      <button class="btn ghost" id="back">Voltar</button>
    </div>`, (root) => {
    $("#see", root).onclick = () => { closeSheet(); S.zone = code.slice(0, 3); S.flash = code; go("mapa", { top: true }); };
    $("#mv", root).onclick = () => { closeSheet(); startMove(w, code); };
    $("#rm", root).onclick = async () => { closeSheet(); await savePositions([{ id: w.id, remove: [code] }], `${code} liberado`); };
    $("#back", root).onclick = () => openWine(w, code);
  });
}

/* ================= COM QUEM (igual em "Bebi", "Bebi fora" e "Editar") ================= */
function allPeople() { return [...new Set([...(S.opts?.people || []), ...S.wines.flatMap((x) => x.ppl || [])])].sort((a, b) => a.localeCompare(b)); }
// as 10 companhias mais frequentes, mais quem esteve nas últimas garrafas e quem já está no registro
function shownPeople(sel = []) {
  const freq = new Map(); S.wines.forEach((x) => (x.ppl || []).forEach((p) => freq.set(p, (freq.get(p) || 0) + 1)));
  const top = allPeople().sort((a, b) => (freq.get(b) || 0) - (freq.get(a) || 0)).slice(0, 10);
  const last = S.wines.filter((x) => x.had && x.ppl?.length).sort((a, b) => b.had.localeCompare(a.had)).slice(0, 5).flatMap((x) => x.ppl);
  return [...new Set([...top, ...last, ...sel])];
}
const personChip = (p, on) => chip(p, on, `type="button" data-p="${esc(p)}"`);
function peopleField(id, sel = []) {
  return `<div class="field"><label for="${id}x">Com quem</label>
    <div class="tagpick" id="${id}">${shownPeople(sel).map((p) => personChip(p, sel.includes(p))).join("")}</div>
    <div class="addrow"><input id="${id}x" list="${id}l" placeholder="Nova pessoa…" autocomplete="off" autocapitalize="words" enterkeyhint="done"><button class="btn" type="button" id="${id}b" disabled>Adicionar</button></div>
    <datalist id="${id}l">${allPeople().map((v) => `<option value="${esc(v)}">`).join("")}</datalist></div>`;
}
function bindPeople(root, id, start = []) {
  const sel = new Set(start), box = $("#" + id, root), inp = $(`#${id}x`, root), btn = $(`#${id}b`, root);
  box.addEventListener("click", (e) => {
    const b = e.target.closest(".chip"); if (!b) return;
    const p = b.dataset.p; sel.has(p) ? sel.delete(p) : sel.add(p); b.setAttribute("aria-pressed", sel.has(p));
  });
  const add = () => {
    for (const typed of inp.value.split(",").map((x) => x.trim()).filter(Boolean)) {
      // "luana" ou "Octavio" marca quem já existe, em vez de criar outra tag no Notion
      const p = [...allPeople(), ...sel].find((x) => norm(x) === norm(typed)) || typed;
      sel.add(p);
      const old = $$(".chip", box).find((c) => c.dataset.p === p);
      if (old) old.setAttribute("aria-pressed", "true"); else box.insertAdjacentHTML("beforeend", personChip(p, true));
    }
    inp.value = ""; btn.disabled = true;
  };
  inp.addEventListener("input", () => { btn.disabled = !inp.value.trim(); });
  inp.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); add(); } });
  btn.onclick = () => { haptic(); add(); inp.focus(); };
  return () => { add(); return [...sel]; };      // o que ficou digitado sem tocar em "Adicionar" também vale
}

/* ================= BEBI ================= */
function openDrink(w, ctxCode) {
  const venues = [...new Set(S.wines.map((x) => x.ven).filter(Boolean))];
  let code = ctxCode && w.pos.includes(ctxCode) ? ctxCode : w.pos[w.pos.length - 1] || null;
  let nota = "";
  openSheet(`
    <h2>Bebi esta garrafa</h2>
    <p class="sub">${esc(w.n)}${nBottles(w) > 1 ? ` · ficam ${nBottles(w) - 1} na adega` : " · última garrafa"}</p>
    <form class="form" id="df">
      ${w.pos.length > 1 ? `<div class="field"><label>De qual vão saiu</label><div class="tagpick" id="dcode">${w.pos.map((c) => chip(c, c === code, `type="button" data-c="${c}"`)).join("")}</div></div>` : ""}
      <div class="two">
        <div class="field"><label for="dd">Quando</label><input id="dd" type="date" value="${todayISO()}" max="${todayISO()}" required></div>
        <div class="field"><label for="dw">Onde</label><input id="dw" list="dvl" value="Casa" autocomplete="off"></div>
      </div>
      <datalist id="dvl">${venues.map((v) => `<option value="${esc(v)}">`).join("")}</datalist>
      ${peopleField("dp")}
      ${starsField("dn", "")}
      <div class="field"><label for="dc">Comentário</label><textarea id="dc" placeholder="Como estava, com o que comeu…"></textarea></div>
      <p class="err" id="derr"></p>
      <div class="btnrow"><button class="btn" type="button" id="dx">Cancelar</button><button class="btn primary" type="submit">Registrar</button></div>
    </form>`, (root) => {
    $$("#dcode .chip", root).forEach((b) => b.onclick = () => { code = b.dataset.c; $$("#dcode .chip", root).forEach((x) => x.setAttribute("aria-pressed", x === b)); });
    const getPeople = bindPeople(root, "dp");
    bindStars(root, "dn", nota, (n) => (nota = n));
    $("#dx", root).onclick = () => openWine(w, ctxCode);
    $("#df", root).addEventListener("submit", async (e) => {
      e.preventDefault();
      const btn = e.submitter; btn.disabled = true; btn.textContent = "Gravando…"; $("#derr", root).textContent = "";
      const body = { id: w.id, code, date: $("#dd", root).value, where: $("#dw", root).value.trim(), people: getPeople(), nota, comment: $("#dc", root).value.trim() };
      // a tela muda na hora; o Notion é gravado por trás (responder em menos de 400 ms)
      const op = newOp("drink", body, w.n);
      haptic();
      markPulse(w.id, true);
      drankLocally(w, code, body); render();
      closeSheet();
      if (navigator.onLine) toast("Saúde! Gravando no Notion…");
      try {
        const r = await send(op);
        if (r.queued) return toast(QUEUED_MSG);
        toast("Registrado no Notion. Saúde!", false, r.undo ? { label: "Desfazer", fn: () => undoOp(r.undo, "Bebida desfeita, garrafa de volta na adega") } : null);
      } catch (err) {
        toast(err.kept ? "O Notion não gravou agora. Guardei no celular para tentar de novo." : `Não gravou: ${err.message}`, true);
      }
      refresh(true);                                      // confere com o Notion (e volta a tela, se não gravou)
    });
  });
}

// botão que vira barra de progresso enquanto grava; no fim volta a ser botão com ✓
function progressBtn(btn) {
  const label = btn.innerHTML;
  btn.style.setProperty("--h", btn.offsetHeight + "px");
  btn.style.setProperty("--p", 0);
  btn.disabled = true; btn.classList.add("prog");
  let p = 0; const t = setInterval(() => { p += (0.92 - p) * 0.06; btn.style.setProperty("--p", p.toFixed(3)); }, 120);
  return {
    done(text = "Gravado") {
      clearInterval(t); btn.style.setProperty("--p", 1);
      return new Promise((ok) => setTimeout(() => { btn.classList.add("ok"); btn.innerHTML = `✓ ${text}`; haptic(); setTimeout(ok, 550); }, 260));
    },
    fail() { clearInterval(t); btn.classList.remove("prog", "ok"); btn.style.removeProperty("--p"); btn.innerHTML = label; btn.disabled = false; },
  };
}

// aplica na tela o "bebi" que ficou na fila, para a adega não mostrar a garrafa que já saiu
function drankLocally(w, code, body) {
  const n = nBottles(w);
  const had = { ...w, id: "local-" + Math.random().toString(36).slice(2), tag: "Had", srv: "Garrafa", had: body.date, ven: body.where, ppl: body.people, nota: body.nota || null, com: [w.com, body.comment].filter(Boolean).join(" · ") || null, pos: [], b: 1, j: undefined };
  if (n > 1) { w.b = n - 1; w.pos = w.pos.filter((c) => c !== (code || w.pos[w.pos.length - 1])); w.j = janelaDe(w); S.wines.push(had); }
  else Object.assign(w, { tag: "Had", srv: "Garrafa", had: body.date, ven: body.where, ppl: body.people, nota: body.nota || null, com: had.com, pos: [], j: undefined });
}

/* ================= POSIÇÕES ================= */
function startMove(w, from) {
  S.move = { id: w.id, from };
  if (from) S.zone = from.slice(0, 3);
  go("mapa", { top: true });
  toast(from ? `Toque no vão de destino para ${from}` : "Toque num vão livre");
}
async function savePositions(changes, okMsg) {
  haptic();
  // o vão pode ter sido ocupado desde que a sugestão (ou o "Desfazer") apareceu
  const occ = occupancy(), ids = new Set(changes.map((c) => c.id));
  for (const ch of changes) for (const c of ch.add || []) {
    const there = occ.get(c), leaving = there && changes.some((x) => x.id === there.id && (x.remove || []).includes(c));
    if (there && !leaving && !(ids.has(there.id) && there.id === ch.id)) { toast(`${c} já está com ${there.n}. Escolha outro vão.`, true); return false; }
  }
  // aplica já na tela e grava no Notion; se falhar, relê do Notion
  const body = { changes }, op = newOp("position", body, okMsg || byId(changes[0].id)?.n || "Posição");
  applyLocal("position", body);
  render();
  try {
    const r = await send(op);
    if (r.queued) { toast(QUEUED_MSG); return true; }
    saveCache();
    const inverse = changes.map((c) => ({ id: c.id, add: c.remove || [], remove: c.add || [] }));
    toast(okMsg || "Gravado no Notion", false, { label: "Desfazer", fn: () => savePositions(inverse, "Posição desfeita") });
    return true;
  } catch (e) { toast(e.kept ? "O Notion não gravou agora. Guardei no celular para tentar de novo." : e.message, true); refresh(true); return false; }
}
function onSlot(code, occ) {
  const here = occ.get(code);
  if (S.move) {
    const w = byId(S.move.id), from = S.move.from;
    S.move = null;
    if (!w || code === from) { render(); return; }
    if (here && here.id === w.id) { toast(`${code} já tem uma garrafa deste vinho — escolha outro vão`, true); S.move = { id: w.id, from }; return; }
    if (here && here.id !== w.id) {
      if (!from) { toast(`${code} está ocupado — escolha um vão livre`, true); S.move = { id: w.id, from }; return; }
      savePositions([{ id: w.id, remove: [from], add: [code] }, { id: here.id, remove: [code], add: [from] }], `Trocados: ${from} ⇄ ${code}`);
    } else {
      savePositions([{ id: w.id, remove: from ? [from] : [], add: [code] }], from ? `${from} → ${code}` : `Colocado em ${code}`);
    }
    return;
  }
  if (here) openWine(here, code);
  else openPicker(code);
}
function openPicker(code) {
  const cand = cellar().slice().sort((a, b) => unplaced(b) - unplaced(a) || a.n.localeCompare(b.n));
  const draw = (q, root) => {
    const list = cand.filter((w) => matches(w, q)).slice(0, 60);
    $("#pl", root).innerHTML = list.length ? list.map((w) => `<button class="wine" data-id="${w.id}">
      <span class="bottle" style="background:${kindColor(w.k)}"></span>
      <span><span class="nm">${esc(w.n)}</span><span class="meta">${esc([w.s, pais(w.c)].filter(Boolean).join(" · "))}</span></span>
      <span class="side"><span class="qty">${unplaced(w) ? `${unplaced(w)} sem lugar` : esc(w.pos.join(", "))}</span></span></button>`).join("") : `<p class="empty">Nada encontrado.</p>`;
    $$("#pl .bottle", root).forEach((b) => b.outerHTML = bottleIcon(byId(b.closest(".wine").dataset.id)));
    $$("#pl .wine", root).forEach((b) => b.onclick = () => {
      const w = byId(b.dataset.id); closeSheet();
      if (unplaced(w)) savePositions([{ id: w.id, add: [code] }], `${w.n.slice(0, 30)} em ${code}`);
      else if (w.pos.length === 1) savePositions([{ id: w.id, remove: [w.pos[0]], add: [code] }], `${w.pos[0]} → ${code}`);
      else { S.move = null; toast(`Esse rótulo já está em ${w.pos.join(", ")}. Mova pelo vão de origem.`, true); }
    });
  };
  openSheet(`<h2>Vão <span class="code" style="font-size:18px">${code}</span> livre</h2>
    <p class="sub">Escolha o vinho que vai aqui. Os que ainda não têm lugar aparecem primeiro.</p>
    ${searchBox("", "Buscar vinho…")}<div class="list" id="pl"></div>`, (root) => {
    const inp = $("input", root); draw("", root);
    inp.addEventListener("input", () => draw(inp.value, root));
  });
}

function slotHtml(code, w, extraClass = "", style = "") {
  const mv = S.move;
  let cls = "slot " + extraClass, bg = "";
  if (w) {
    const st = w.j?.status;
    const col = S.color === "tipo" ? kindColor(w.k) : st ? `var(${ST_VAR[st]})` : "var(--k-sem)";
    cls += " full" + (S.color !== "tipo" ? " fase" : LIGHT_KINDS.has(w.k) ? " light" : "");
    bg = `background:${col};`;
    if (mv && mv.id === w.id && mv.from === code) cls += " sel";
    if (S.f.hl && !matches(w, S.f.hl)) cls += " dim";
  } else if (mv) cls += " target";
  if (S.flash === code) cls += " flash";
  const short = w ? w.n.replace(/\b(Vinho|Wine|Vino)\b/gi, "").trim() : "";
  return `<button class="${cls}" data-code="${code}" style="${bg}${style}" aria-label="${code}${w ? ": " + esc(w.n) : " livre"}">
    <span class="c">${code.replace(/^(CLI|AMB)-/, "").replace("CESTO", "Cesto ")}</span>${w ? `<span class="w">${esc(short)}</span>` : ""}</button>`;
}

function renderMapa() {
  const root = $("#v-mapa");
  const occ = occupancy();
  const z = S.zone, Z = ZONES[z];
  const codes = codesOf(z);
  const used = codes.filter((c) => occ.has(c)).length;
  const semLugar = cellar().reduce((s, w) => s + unplaced(w), 0);
  const mvW = S.move && byId(S.move.id);
  const bad = positionProblems(), trocas = S.move || S.f.hl ? [] : trocasDeAdega();
  let rack = "";
  if (!Z.profile) {
    rack = `<div class="rack"><span></span>${[...Array(Z.cols)].map((_, c) => `<span class="lab">${LETTERS[c]}</span>`).join("")}`;
    for (let r = Z.rows - 1; r >= 0; r--) {
      rack += `<span class="lab">${r + 1}</span>`;
      for (let c = 0; c < Z.cols; c++) { const code = codeOf(z, c, r); rack += slotHtml(code, occ.get(code)); }
    }
    rack += `</div><div class="basket"><div class="cap">Cesto do fundo</div><div class="row">${[...Array(Z.basket)].map((_, i) => { const code = `${z}-CESTO${i + 1}`; return slotHtml(code, occ.get(code)); }).join("")}</div></div>`;
  } else rack = `<div class="hexscroll" id="hexscroll"><div class="hexwrap" id="hexwrap"></div><div class="hexcols" id="hexcols"></div></div>`;

  const legend = S.color === "tipo"
    ? KIND_LIST.map((k) => `<span><i style="background:${kindColor(k)}"></i>${k}</span>`).join("")
    : JAN_ORDER.map((s) => `<span><i style="background:var(${ST_VAR[s]})"></i>${JAN_LABEL[s]}</span>`).join("");
  const head = `
    ${mvW ? `<div class="movebar"><span>${S.move.from ? `Movendo ${S.move.from}` : "Posicionando"}: ${esc(mvW.n.slice(0, 26))}${mvW.n.length > 26 ? "…" : ""}</span><button id="mvx">Cancelar</button></div>` : ""}
    <div class="seg glass">${Object.entries(ZONES).map(([k, v]) => `<button data-z="${k}" aria-pressed="${k === z}">${v.label}</button>`).join("")}</div>
    ${searchBox(S.f.hl || "", "Destacar vinho, uva, país…")}<div id="mpBody">`;
  const body = `
    <div class="sect" style="margin-top:4px"><h2 style="font-size:15px">${Z.label}</h2><span>${used}/${codes.length} ocupados</span></div>
    ${rack}
    <div class="lado"><div class="lado-in"><div class="chips" style="margin-top:12px">${chip("Cor por tipo", S.color === "tipo", 'data-cm="tipo"')}${chip("Cor por quando abrir", S.color === "quando", 'data-cm="quando"')}</div>
    <div class="legend">${legend}</div>
    ${Z.profile ? `<p class="note">Embaixo da escada: a coluna A é a da parede; o número é a altura contando de baixo.</p>` : `<p class="note">A prateleira 1 é a de baixo, encostada no cesto.</p>`}
    ${bad.length ? `<div class="sect"><h2 style="font-size:15px">Conferir posição</h2><span>${bad.length}</span></div>
      <div class="list">${bad.map(([w, why]) => `<button class="wine" data-id="${w.id}">${bottleIcon(w)}<span><span class="nm">${esc(w.n)}</span><span class="meta" style="white-space:normal">${esc(why)}</span></span></button>`).join("")}</div>` : ""}
    ${trocas.length ? `<div class="sect"><h2 style="font-size:15px">Vale trocar de adega</h2><span>${trocas.length}</span></div>
      <div class="card trocas">${trocas.map((t, i) => { const g = Math.round(t.w.j.ganhoCli * 2) / 2; return `<div class="troca"><div><strong>${esc(t.w.n)}</strong><p class="m">${t.de} → ${t.para}: dura cerca de ${String(g).replace(".", ",")} ${g >= 2 ? "anos" : "ano"} a mais na climatizada.${t.x ? ` No lugar dele vai ${esc(t.x.n)}, que é para abrir ${Math.floor(t.x.j.anoFim) <= Math.floor(anoAgora()) ? "logo" : `até ${Math.floor(t.x.j.anoFim)}`}.` : ""}</p></div><button class="btn small" data-troca="${i}">${t.x ? "Trocar" : "Mover"}</button></div>`; }).join("")}</div>
      <p class="note">Toque depois de mudar as garrafas de lugar. O app grava os dois vãos no Notion.</p>` : ""}
    ${semLugar ? `<div class="sect"><h2 style="font-size:15px">Sem posição</h2><span>${garrafasTxt(semLugar)}</span></div>
      <div class="list">${cellar().filter(unplaced).map((w) => wineRow(w)).join("")}</div>
      <p class="note">Toque num vinho e em “Escolher posição”, ou toque num vão livre do desenho.</p>` : ""}</div></div>`;
  const live = typing(root) && $("#mpBody", root), ly = ladoTop(root);
  const hexX = $("#hexscroll", root)?.scrollLeft || 0;      // redesenhar não pode voltar o desenho para o começo
  if (live) $("#mpBody", root).innerHTML = body; else root.innerHTML = head + body + "</div>";

  if (Z.profile) { drawHex(root, z, occ); $("#hexscroll", root).scrollLeft = hexX; }
  ladoVolta(root, ly);
  $("#mvx", root)?.addEventListener("click", () => { S.move = null; renderMapa(); });
  $$(".seg button", root).forEach((b) => b.onclick = () => { S.zone = b.dataset.z; renderMapa(); });
  $$("[data-cm]", root).forEach((b) => b.onclick = () => { S.color = b.dataset.cm; renderMapa(); });
  if (!live) liveSearch($(".search input", root), (v) => { S.f.hl = v; renderMapa(); });
  $$("[data-troca]", root).forEach((b) => b.onclick = () => {
    const { w, x, de, para } = trocas[+b.dataset.troca];
    savePositions([{ id: w.id, remove: [de], add: [para] }, ...(x ? [{ id: x.id, remove: [para], add: [de] }] : [])], x ? `Trocados: ${de} ⇄ ${para}` : `${de} → ${para}`);
  });
  $$(".slot", root).forEach((b) => b.onclick = () => onSlot(b.dataset.code, occ));
  bindRows(root);
  if (S.flash) {
    const el = $(`.slot[data-code="${S.flash}"]`, root);
    el?.scrollIntoView({ block: "center", inline: "center", behavior: "smooth" });
    setTimeout(() => { S.flash = null; }, 2600);
  }
}
function drawHex(root, z, occ) {
  const prof = ZONES[z].profile, n = prof.length;
  const host = $("#hexwrap", root), cols = $("#hexcols", root);
  // vão com pelo menos 46 px de largura (alvo de toque confortável); se não couber, o desenho rola de lado
  const avail = ($("#hexscroll", root)?.clientWidth || root.clientWidth || 340) - 32;
  const cw = Math.max(avail, 46 * (1 + 0.75 * (n - 1)));
  host.style.width = cols.style.width = cw + "px";
  const W = cw / (1 + 0.75 * (n - 1)), H = W * 0.8660254, GAP = 2.5;
  host.classList.toggle("nomes", W >= 60);                  // no iPad o vão é grande o bastante para mostrar o nome
  const off = (c) => (c % 2 ? H / 2 : 0);
  const tops = new Set(ZONES[z].top || []);
  const totalH = Math.max(...prof.map((h, c) => (h + (tops.has(c) ? 0.5 : 0)) * H + off(c)));
  host.style.height = totalH + "px";
  let html = "";
  prof.forEach((h, c) => {
    for (let r = 0; r < h; r++) {
      const code = codeOf(z, c, r);
      html += slotHtml(code, occ.get(code), "hex", `width:${W - GAP}px;height:${H - GAP}px;left:${c * 0.75 * W + GAP / 2}px;top:${totalH - (r + 1) * H - off(c) + GAP / 2}px;`);
    }
    if (tops.has(c)) {
      // meio favo: a metade de baixo de um hexágono, encaixada no vale entre os vizinhos
      const code = codeOf(z, c, h);
      html += slotHtml(code, occ.get(code), "apoio", `width:${W - GAP}px;height:${H / 2 - GAP}px;left:${c * 0.75 * W + GAP / 2}px;top:${totalH - h * H - off(c) - H / 2 + GAP / 2}px;`);
    }
  });
  host.innerHTML = html;
  cols.innerHTML = prof.map((_, c) => `<span style="left:${c * 0.75 * W}px;width:${W}px">${LETTERS[c]}</span>`).join("");
}

/* ================= NOVA GARRAFA ================= */
function tagField(id, label, options, ph) {
  return `<div class="field"><label for="${id}">${label}</label>
    <input id="${id}" list="${id}-l" placeholder="${esc(ph)}" autocomplete="off" enterkeyhint="done">
    <datalist id="${id}-l">${(options || []).map((o) => `<option value="${esc(o)}">`).join("")}</datalist>
    <div class="tagpick" id="${id}-t"></div></div>`;
}
function bindTag(root, id) {
  const vals = [], inp = $("#" + id, root), box = $(`#${id}-t`, root);
  const draw = () => { box.innerHTML = vals.map((v, i) => chip(`${v} ✕`, true, `type="button" data-i="${i}"`)).join(""); $$(".chip", box).forEach((b) => b.onclick = () => { vals.splice(+b.dataset.i, 1); draw(); }); };
  const add = () => { inp.value.split(",").map((x) => x.trim()).filter(Boolean).forEach((v) => { if (!vals.includes(v)) vals.push(v); }); inp.value = ""; draw(); };
  inp.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === ",") { e.preventDefault(); add(); } });
  inp.addEventListener("change", add);
  return () => { add(); return vals; };
}
function openNovo(modo = novoModo) {
  novoModo = modo;
  if (modo === "adega" && novoEl) novoEl._fresh();
  if (modo === "adega" && !novoEl) { novoEl = document.createElement("div"); renderNovo(novoEl); }   // mantém o que foi digitado
  if (modo === "fora" && !foraEl) { foraEl = document.createElement("div"); renderFora(foraEl); }
  const fora = modo === "fora";
  openSheet(`<div class="seg glass" style="margin:2px 0 14px"><button data-m="adega" aria-pressed="${!fora}">Guardar na adega</button><button data-m="fora" aria-pressed="${fora}">Bebi fora</button></div>
    <p class="eyebrow">${fora ? "Fora de casa" : "Adega"}</p><h2>${fora ? "Bebi fora" : "Nova garrafa"}</h2>
    <p class="sub">${fora ? "Taça ou garrafa num restaurante, bar ou casa de alguém. Não mexe na adega." : "Por foto ou à mão, direto no Notion."}</p>`, (root) => {
    root.appendChild(fora ? foraEl : novoEl);
    $$(".seg [data-m]", root).forEach((b) => b.onclick = () => { if (b.dataset.m !== novoModo) { haptic(); openNovo(b.dataset.m); } });
  });
}

/* ================= BEBI FORA (taça ou garrafa fora de casa) ================= */
function renderFora(root) {
  const venues = [...new Set(S.wines.map((x) => x.ven).filter((v) => v && v !== "Casa"))].sort();
  const o = S.opts || store.get(OPTS_KEY) || {};
  const countries = (o.country?.length ? o.country : [...new Set(S.wines.map((w) => w.c).filter(Boolean))]).slice().sort((a, b) => (PT[a] || a).localeCompare(PT[b] || b));
  const grapes = o.grapes?.length ? o.grapes : [...new Set(S.wines.flatMap((w) => w.g))].sort();
  const wineries = [...new Set(S.wines.map((w) => w.w).filter(Boolean))].sort();
  let serving = "Taça", kind = "Tinto", nota = "";
  root.innerHTML = `<form class="form" id="ff">
    <div class="field"><label>Como</label><div class="tagpick" id="fsv">${chip("Taça", true, 'type="button" data-s="Taça"')}${chip("Garrafa", false, 'type="button" data-s="Garrafa"')}</div></div>
    <div class="field"><label for="fn">Vinho *</label><input id="fn" required placeholder="Ex.: Catena Malbec 2022" autocomplete="off"></div>
    <div class="two">
      <div class="field"><label for="fd">Quando</label><input id="fd" type="date" value="${todayISO()}" required></div>
      <div class="field"><label for="fw">Onde</label><input id="fw" list="fwl" placeholder="Restaurante, bar…" autocomplete="off"><datalist id="fwl">${venues.map((v) => `<option value="${esc(v)}">`).join("")}</datalist></div>
    </div>
    <div class="field"><label>Tipo</label><div class="tagpick" id="fk">${KIND_LIST.map((k) => chip(k, k === kind, `type="button" data-k="${k}"`, kindColor(k))).join("")}</div></div>
    ${peopleField("fp")}
    ${starsField("fnt", "")}
    <details class="more"><summary>Mais detalhes <span>produtor, safra, país, preço, uvas, comentário</span></summary>
    <div class="two">
      <div class="field"><label for="fwi">Produtor</label><input id="fwi" list="fwil" autocomplete="off"><datalist id="fwil">${wineries.map((v) => `<option value="${esc(v)}">`).join("")}</datalist></div>
      <div class="field"><label for="fs">Safra</label><input id="fs" type="number" inputmode="numeric" min="1900" max="2100"></div>
    </div>
    <div class="two">
      <div class="field"><label for="fc">País</label><select id="fc"><option value="">—</option>${countries.map((c) => `<option value="${esc(c)}">${esc(pais(c))}</option>`).join("")}</select></div>
      <div class="field"><label for="fv" id="fvl">Preço da taça R$</label><input id="fv" type="number" inputmode="decimal" step="0.01" min="0"></div>
    </div>
    ${tagField("fg", "Uvas", grapes, "Malbec, Syrah…")}
    <div class="field"><label for="fcm">Comentário</label><textarea id="fcm" placeholder="Como estava, com o que comeu…"></textarea></div>
    </details>
    <p class="err" id="ferr"></p>
    <button class="btn primary" type="submit">Registrar</button>
  </form>`;
  const getG = bindTag(root, "fg");
  $$("#fsv .chip", root).forEach((b) => b.onclick = () => { serving = b.dataset.s; $$("#fsv .chip", root).forEach((x) => x.setAttribute("aria-pressed", x === b)); $("#fvl", root).textContent = serving === "Taça" ? "Preço da taça R$" : "Preço da garrafa R$"; });
  $$("#fk .chip", root).forEach((b) => b.onclick = () => { kind = kind === b.dataset.k ? null : b.dataset.k; $$("#fk .chip", root).forEach((x) => x.setAttribute("aria-pressed", x.dataset.k === kind)); });
  const getPeople = bindPeople(root, "fp");
  bindStars(root, "fnt", nota, (n) => (nota = n));
  $("#ff", root).addEventListener("submit", async (e) => {
    e.preventDefault(); haptic();
    const pb = progressBtn(e.submitter); $("#ferr", root).textContent = "";
    const v = (id) => $("#" + id, root)?.value.trim() || "";
    const body = {
      name: v("fn"), winery: v("fwi"), country: v("fc"), safra: v("fs"), kinds: kind ? [KIND_EN[kind]] : [], grapes: getG(), value: v("fv"), comment: v("fcm"),
      out: { date: v("fd"), where: v("fw"), people: getPeople(), nota, serving },
    };
    try {
      const r = await send(newOp("wine", body, body.name));
      await pb.done(r.queued ? "Guardado" : "Registrado");
      foraEl = null; novoModo = "adega";
      closeSheet();
      if (r.queued) { applyLocal("wine", body); render(); toast(QUEUED_MSG); return; }
      toast(serving === "Taça" ? "Taça registrada no Notion. Saúde!" : "Garrafa registrada no Notion. Saúde!", false, { label: "Desfazer", fn: () => undoOp(r.undo, "Registro desfeito") });
      refresh(true);
    } catch (err) {
      if (err.kept) { foraEl = null; closeSheet(); toast("O Notion não gravou agora. Guardei no celular para tentar de novo.", true); return; }
      $("#ferr", root).textContent = err.message; pb.fail();
    }
  });
}
function renderNovo(root) {
  const o = S.opts || store.get(OPTS_KEY) || {};
  const countries = (o.country?.length ? o.country : [...new Set(S.wines.map((w) => w.c).filter(Boolean))]).slice().sort((a, b) => (PT[a] || a).localeCompare(PT[b] || b));
  const grapes = o.grapes?.length ? o.grapes : [...new Set(S.wines.flatMap((w) => w.g))].sort();
  const regions = o.region?.length ? o.region : [...new Set(S.wines.flatMap((w) => w.reg))].sort();
  const wineries = [...new Set(S.wines.map((w) => w.w).filter(Boolean))].sort();
  const shops = [...new Set(S.wines.map((w) => w.bought).filter(Boolean))].sort();
  let kind = "Tinto", natural = false;
  root.innerHTML = `${scanCard()}
    <div class="section-title">Ou preencha à mão</div>
    <form class="form" id="nf" style="margin-top:6px">
      <div class="field"><label for="nn">Nome do vinho *</label><input id="nn" required placeholder="Ex.: Zuccardi Tito 2021" autocomplete="off"></div>
      <div class="field"><label for="nw">Produtor</label><input id="nw" list="nwl" autocomplete="off"><datalist id="nwl">${wineries.map((v) => `<option value="${esc(v)}">`).join("")}</datalist></div>
      <div class="field"><label>Tipo</label><div class="tagpick" id="nk">${KIND_LIST.map((k) => chip(k, k === kind, `type="button" data-k="${k}"`, kindColor(k))).join("")}${chip("Natural", false, 'type="button" id="nnat"')}</div></div>
      <div class="two">
        <div class="field"><label for="nc">País</label><select id="nc"><option value="">—</option>${countries.map((c) => `<option value="${esc(c)}">${esc(pais(c))}</option>`).join("")}</select></div>
        <div class="field"><label for="ns">Safra</label><input id="ns" type="number" inputmode="numeric" min="1900" max="2100" placeholder="2021"></div>
      </div>
      ${tagField("ng", "Uvas", grapes, "Malbec, Syrah…")}
      ${tagField("nr", "Região", regions, "Valle del Uco…")}
      <div class="three">
        <div class="field"><label for="nb">Garrafas</label><input id="nb" type="number" inputmode="numeric" min="1" value="1"></div>
        <div class="field"><label for="nv">Preço R$</label><input id="nv" type="number" inputmode="decimal" step="0.01" min="0"></div>
        <div class="field"><label for="nvi">Vivino</label><input id="nvi" type="number" inputmode="decimal" step="any" min="0" max="5"></div>
      </div>
      <div class="two">
        <div class="field"><label for="na">Álcool %</label><input id="na" type="number" inputmode="decimal" step="any" min="0" max="25"></div>
        <div class="field"><label for="npd">Data da compra</label><input id="npd" type="date" value="${todayISO()}"></div>
      </div>
      <div class="field"><label for="nba">Comprado em</label><input id="nba" list="nbal" autocomplete="off"><datalist id="nbal">${shops.map((v) => `<option value="${esc(v)}">`).join("")}</datalist></div>
      ${S.trips.length ? `<div class="field"><label for="nt">Viagem</label><select id="nt"><option value="">—</option>${S.trips.slice().reverse().map((t) => `<option value="${t.id}">${esc(t.n)}${t.d0 ? ` · ${t.d0.slice(0, 4)}` : ""}</option>`).join("")}</select></div>` : ""}
      <div class="field"><label for="np">Posição</label><select id="np"></select><p class="note" id="nphint" style="margin:6px 4px 0"></p></div>
      <div class="field"><label for="ncm">Comentário</label><textarea id="ncm"></textarea></div>
      <p class="err" id="nerr"></p>
      <button class="btn primary" type="submit">Cadastrar no Notion</button>
    </form>`;
  const getG = bindTag(root, "ng"), getR = bindTag(root, "nr");
  bindScan(root);
  // posição sugerida conforme o tipo, a safra e o preço (até você escolher outra)
  let posTouched = false;
  const fillPos = () => {
    const occ = occupancy(), sel = $("#np", root), was = sel.value, grp = (l, cs) => { const f = cs.filter((c) => !occ.has(c)); return f.length ? `<optgroup label="${l}">${f.map((c) => `<option>${c}</option>`).join("")}</optgroup>` : ""; };
    sel.innerHTML = `<option value="">Decidir depois</option>${grp("Climatizada", codesOf("CLI"))}${grp("Ambiente", codesOf("AMB"))}${grp("Apoio (garrafa pequena)", ["CLI", "AMB"].flatMap(topCodes))}`;
    sel.value = was; if (sel.selectedIndex < 0) { sel.value = ""; posTouched = false; }
  };
  const updSug = () => {
    if (posTouched) return;
    const sg = suggestSlot({ n: $("#nn", root).value, k: kind, s: $("#ns", root).value || null, v: +$("#nv", root).value || null, g: [], reg: [], kinds: [], pos: [], nat: natural });
    $("#np", root).value = sg ? sg.code : ""; $("#nphint", root).textContent = sg ? `Sugerido: ${sg.why}.` : "";
  };
  root._fresh = () => { fillPos(); updSug(); root._redraw?.(); };   // ao reabrir a folha, os vãos podem ter mudado
  $("#np", root).addEventListener("change", () => { posTouched = true; $("#nphint", root).textContent = ""; });
  ["#ns", "#nv", "#nn"].forEach((sel) => $(sel, root).addEventListener("change", updSug));
  root.addEventListener("click", (e) => { if (e.target.closest("#nk")) setTimeout(updSug); });
  fillPos(); updSug();
  $$("#nk .chip[data-k]", root).forEach((b) => b.onclick = () => { kind = kind === b.dataset.k ? null : b.dataset.k; $$("#nk .chip[data-k]", root).forEach((x) => x.setAttribute("aria-pressed", x.dataset.k === kind)); });
  $("#nnat", root).onclick = (e) => { natural = !natural; e.currentTarget.setAttribute("aria-pressed", natural); };
  $("#nf", root).addEventListener("submit", async (e) => {
    e.preventDefault();
    const pb = progressBtn(e.submitter); $("#nerr", root).textContent = "";
    const v = (id) => $("#" + id, root)?.value.trim() || "";
    const body = {
      name: v("nn"), winery: v("nw"), country: v("nc"), safra: v("ns"),
      kinds: [kind && KIND_EN[kind], natural && "Natural"].filter(Boolean),
      grapes: getG(), region: getR(), bottles: v("nb"), value: v("nv"), vivino: v("nvi"), abv: v("na"),
      purchase: v("npd"), boughtAt: v("nba"), trip: v("nt"), comment: v("ncm"), codes: v("np") ? [v("np")] : [],
    };
    try {
      const r = await api("wine", body);
      await pb.done("Cadastrado");
      novoEl = null;
      toast("Garrafa cadastrada no Notion", false, { label: "Desfazer", fn: () => undoOp(r.undo, "Cadastro desfeito") });
      await refresh(true);
      S.at = "cellar"; go("adega", { top: true });
      const w = byId(r.id); if (w) openWine(w);
    } catch (err) {
      $("#nerr", root).textContent = err.message; pb.fail();
    }
  });
}

/* ================= SUGESTÃO DE VÃO ================= */
// climatizada para guarda, brancos, laranjas, espumantes e garrafas caras; ambiente para tintos de beber logo
const COOL_KINDS = new Set(["Branco", "Espumante", "Rosé", "Laranja"]);
function suggestSlot(w, exclude = []) {
  const j = w.j !== undefined ? w.j : janelaDe(w);
  const cool = !j || j.status === "guardar" || j.status === "cedo" || COOL_KINDS.has(w.k) || (w.v || 0) >= 250;
  const occ = occupancy();
  for (const z of cool ? ["CLI", "AMB"] : ["AMB", "CLI"]) {
    const free = codesOf(z).filter((c) => !occ.has(c) && !exclude.includes(c));
    if (free.length) return { code: free[0], why: z === "CLI" ? (cool ? "climatizada: vinho de guarda ou que pede frio" : "climatizada: a ambiente está cheia") : (cool ? "ambiente: a climatizada está cheia" : "ambiente: tinto para beber logo") };
  }
  return null;
}

/* ================= O QUE ABRIR HOJE ================= */
const FOOD = {
  carne: { l: "Carne", kinds: { Tinto: 25, Fortificado: -10, Espumante: -10 }, grapes: ["Malbec", "Cabernet Sauvignon", "Syrah", "Tannat", "Tempranillo", "Plavac Mali", "Vranac", "Primitivo", "Touriga Nacional", "Cabernet Franc", "Carménère"] },
  massa: { l: "Massa", kinds: { Tinto: 15, Branco: 5 }, grapes: ["Sangiovese", "Barbera", "Pinot Noir", "Nebbiolo", "Montepulciano", "Garnacha/Grenache", "Merlot"] },
  peixe: { l: "Peixe", kinds: { Branco: 25, Espumante: 15, Laranja: 10, "Rosé": 10, Tinto: -15 }, grapes: ["Pinot Noir", "Chardonnay", "Sauvignon Blanc", "Riesling", "Albariño"] },
  queijo: { l: "Queijo", kinds: { Fortificado: 25, Laranja: 15, Tinto: 10, Branco: 5 }, grapes: [] },
  petisco: { l: "Petisco", kinds: { Espumante: 25, "Rosé": 15, Branco: 10, Laranja: 10 }, grapes: [] },
};
const BUDGET = { dia: { l: "Dia a dia", ok: (v) => v <= 150 }, bom: { l: "Algo bom", ok: (v) => v > 120 && v <= 300 }, especial: { l: "Especial", ok: (v) => v >= 250 } };
function pickTonight(o) {
  const out = [];
  for (const w of cellar()) {
    if (o.kind && w.k !== o.kind) continue;
    let sc = 0; const why = [];
    const st = w.j?.status;
    if (st === "passou") { sc += 40; why.push("passou do ponto: melhor abrir logo"); }
    else if (st === "ultimo") { sc += 30; why.push(`passou do auge: abrir até ${Math.floor(w.j.anoFim)}`); }
    else if (st === "ponto") { sc += 18; why.push(`no auge até ${Math.floor(w.j.anoAugeFim)}`); }
    else if (st === "cedo") { sc -= 5; why.push(`já abre, mas melhora até ${Math.round(w.j.anoAuge)}`); }
    else if (st === "guardar") { sc -= 30; }
    const f = FOOD[o.food];
    if (f) {
      const kb = f.kinds[w.k] || 0; sc += kb;
      const gr = (w.g || []).find((g) => f.grapes.includes(g));
      if (gr) { sc += 10; why.push(`${gr} vai bem com ${f.l.toLowerCase()}`); }
      else if (kb > 10) why.push(`${w.k.toLowerCase()} combina com ${f.l.toLowerCase()}`);
    }
    const b = BUDGET[o.budget];
    if (b) { if (w.v == null) sc -= 5; else if (b.ok(w.v)) sc += 10; else sc -= 40; }
    if (!w.pos.length) sc -= 5;
    out.push({ w, sc, why });
  }
  return out.sort((a, b) => b.sc - a.sc || urgencia(a.w.j) - urgencia(b.w.j)).slice(0, 3);
}
// sorteio: qualquer vinho da adega que respeite os filtros marcados, menos os que ainda são para guardar
function luckyPool(o) {
  const f = FOOD[o.food], b = BUDGET[o.budget];
  return cellar().filter((w) => !["guardar", "cedo"].includes(w.j?.status) && (!o.kind || w.k === o.kind)
    && (!f || (f.kinds[w.k] || 0) >= 0) && (!b || w.v == null || b.ok(w.v)));
}
function sortear(o) {
  const pool = luckyPool(o);
  const outros = pool.length > 1 ? pool.filter((w) => w.id !== o.lucky) : pool;
  o.lucky = outros.length ? outros[Math.floor(Math.random() * outros.length)].id : null;
  o.luckyNone = !pool.length;
}
function tonightCard() {
  const o = S.tonight || (S.tonight = { kind: null, food: null, budget: null, open: null });
  const picks = pickTonight(o);
  const G = {
    kind: { l: "Tipo", v: o.kind, opts: KIND_LIST.filter((k) => k === o.kind || cellar().some((w) => w.k === k)).map((k) => [k, k, kindColor(k)]) },
    food: { l: "Comida", v: FOOD[o.food]?.l, opts: Object.entries(FOOD).map(([k, f]) => [k, f.l]) },
    budget: { l: "Ocasião", v: BUDGET[o.budget]?.l, opts: Object.entries(BUDGET).map(([k, b]) => [k, b.l]) },
  };
  const ab = G[o.open];
  return `<div class="card tonight">
    <h3>O que abrir hoje</h3>
    <div class="ranks">${picks.map((p, i) => `<button class="rank" data-id="${p.w.id}"><span class="n">${i + 1}</span><span style="min-width:0"><span class="t" style="display:block">${esc(p.w.n)}</span><span class="m" style="display:block;white-space:normal">${esc(p.why.slice(0, 2).join(" · ") || [p.w.k, pais(p.w.c)].filter(Boolean).join(" · "))}</span></span><span class="v">${p.w.pos[0] ? `<span class="code">${p.w.pos[0]}</span>` : "sem lugar"}${p.w.v ? `<small>${brl(p.w.v)}</small>` : ""}</span></button>`).join("") || `<p class="note">Nada com esses filtros.</p>`}</div>
    <div class="pick3">${Object.entries(G).map(([k, g]) => `<button class="chip" data-tg="${k}" aria-pressed="${!!g.v}" aria-expanded="${o.open === k}"><span>${g.v || g.l}</span><svg class="i" viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg></button>`).join("")}</div>
    ${ab ? `<div class="chips wrapchips" id="topts">${chip("Qualquer", !ab.v, 'data-to=""')}${ab.opts.map(([k, l, d]) => chip(l, o[o.open] === k, `data-to="${k}"`, d)).join("")}</div>` : ""}
    ${luckyBlock(o)}
  </div>`;
}
function luckyBlock(o) {
  const w = o.lucky && byId(o.lucky);
  const ok = w && isCellar(w);
  const res = ok ? `<div class="lucky"><p class="cap" style="margin:0 0 6px">Sorteado</p>
      <button class="rank" data-lucky="${w.id}"><span class="n">🎲</span><span style="min-width:0"><span class="t" style="display:block">${esc(w.n)}</span><span class="m" style="display:block;white-space:normal">${esc([w.k, pais(w.c), w.s].filter(Boolean).join(" · "))}</span></span><span class="v">${w.pos[0] ? `<span class="code">${w.pos[0]}</span>` : "sem lugar"}${w.v ? `<small>${brl(w.v)}</small>` : ""}</span></button>
      <div class="btnrow" style="margin-top:8px"><button class="btn primary" id="luckyDrink">Bebi esta</button><button class="btn" id="luckyAgain">🎲 De novo</button></div></div>`
    : o.luckyNone ? `<p class="note">Nenhum vinho pronto com esses filtros para sortear.</p>` : "";
  return `<div style="margin-top:12px">${ok ? "" : `<button class="btn" id="luckyGo" style="width:100%">🎲 Sortear um vinho</button>`}${res}</div>`;
}
function bindTonight(root, rerender) {
  const o = S.tonight;
  $$("[data-tg]", root).forEach((b) => b.onclick = () => { o.open = o.open === b.dataset.tg ? null : b.dataset.tg; rerender(); });
  $$("[data-to]", root).forEach((b) => b.onclick = () => { haptic(); o[o.open] = b.dataset.to || null; o.open = null; rerender(); });
  $$(".tonight .rank", root).forEach((b) => b.onclick = () => openWine(byId(b.dataset.id || b.dataset.lucky)));
  const roll = () => { haptic(); sortear(o); rerender(); };
  $("#luckyGo", root)?.addEventListener("click", roll);
  $("#luckyAgain", root)?.addEventListener("click", roll);
  $("#luckyDrink", root)?.addEventListener("click", () => openDrink(byId(o.lucky)));
}

/* ================= COMPLETAR DADOS / EDITAR ================= */
const MISSING = [
  ["v", "preço", (w) => w.v == null], ["s", "safra", (w) => !w.s], ["viv", "Vivino", (w) => w.viv == null],
  ["g", "uvas", (w) => !(w.g || []).length], ["c", "país", (w) => !w.c], ["abv", "álcool", (w) => w.abv == null],
];
const missingOf = (w) => MISSING.filter(([, , f]) => f(w)).map(([, l]) => l);
function toRate() {
  const d60 = new Date(Date.now() - 60 * 864e5).toISOString().slice(0, 10);
  return S.wines.filter((w) => w.tag === "Had" && w.had && w.had >= d60 && !w.nota && !String(w.id).startsWith("local-")).sort((a, b) => b.had.localeCompare(a.had));
}
function completeCard() {
  const inc = cellar().filter((w) => missingOf(w).length), rate = toRate();
  if (!inc.length && !rate.length) return "";
  return `<button class="ctaline" id="complete"><svg class="i" viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4"/></svg>
    <span><b>Completar dados</b> ${[inc.length && `${inc.length} ${inc.length === 1 ? "ficha" : "fichas"}`, rate.length && `${rate.length} ${rate.length === 1 ? "nota" : "notas"}`].filter(Boolean).join(" · ")}</span><svg class="i go" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg></button>`;
}
function openComplete(tab = "adega") {
  const inc = cellar().filter((w) => missingOf(w).length).sort((a, b) => missingOf(b).length - missingOf(a).length);
  const rate = toRate();
  const list = tab === "nota" ? rate : inc;
  openSheet(`<p class="eyebrow">Completar dados</p><h2>O que falta</h2><p class="sub">Preço, safra e nota deixam a janela de consumo e os Números mais certos.</p>
    <div class="seg glass"><button data-ct="adega" aria-pressed="${tab === "adega"}">Na adega · ${inc.length}</button><button data-ct="nota" aria-pressed="${tab === "nota"}">Sem nota · ${rate.length}</button></div>
    ${list.length ? `<div class="list">${list.map((w) => `<button class="wine" data-id="${w.id}">${bottleIcon(w)}<span><span class="nm">${esc(w.n)}</span><span class="meta">${esc(tab === "nota" ? `bebido em ${fmtDate(w.had)}${w.ppl?.length ? ` · ${w.ppl.join(", ")}` : ""}` : "falta " + missingOf(w).join(", "))}</span></span><span class="side"><span class="qty">${tab === "nota" ? "dar nota" : "editar"}</span></span></button>`).join("")}</div>` : `<p class="empty">Tudo completo.</p>`}`, (root) => {
    $$("[data-ct]", root).forEach((b) => b.onclick = () => openComplete(b.dataset.ct));
    $$(".wine", root).forEach((b) => b.onclick = () => openEdit(byId(b.dataset.id), { back: () => openComplete(tab), focus: tab === "nota" ? "nota" : null }));
  });
}
function editLocally(w, f) {
  const num = (v) => (v === "" || v == null ? null : +v);
  Object.assign(w, {
    ...(f.name != null && { n: f.name }), ...(f.winery != null && { w: f.winery }), ...(f.country != null && { c: f.country || null }),
    ...(f.safra != null && { s: f.safra || null }), ...(f.value != null && { v: num(f.value) }), ...(f.vivino != null && { viv: num(f.vivino) }),
    ...(f.abv != null && { abv: num(f.abv) }), ...(f.grapes && { g: f.grapes }), ...(f.region && { reg: f.region }), ...(f.bottles != null && { b: num(f.bottles) }),
    ...(f.boughtAt != null && { bought: f.boughtAt }), ...(f.link != null && { link: f.link }), ...(f.comment != null && { com: f.comment }), ...(f.nota != null && { nota: f.nota || null }),
    ...(f.date != null && { had: f.date || null }), ...(f.where != null && { ven: f.where || null }), ...(f.people && { ppl: f.people }), ...(f.serving && { srv: f.serving }),
    ...(f.kinds && { kinds: f.kinds, k: Object.keys(KIND_EN).find((k) => f.kinds.includes(KIND_EN[k])) || null }),
  });
  if (isCellar(w)) w.j = janelaDe(w);
}
function openEdit(w, { back, focus } = {}) {
  if (!w) return;
  const o = S.opts || {};
  const countries = (o.country?.length ? o.country : [...new Set(S.wines.map((x) => x.c).filter(Boolean))]).slice().sort((a, b) => (PT[a] || a).localeCompare(PT[b] || b));
  const isHad = !isCellar(w);
  let nota = w.nota || "";
  const orig = { name: w.n, winery: w.w || "", country: w.c || "", safra: w.s || "", value: w.v ?? "", vivino: w.viv ?? "", abv: w.abv ?? "", grapes: (w.g || []).join(", "), region: (w.reg || []).join(", "), link: w.link || "", comment: w.com || "", ...(isHad ? { date: w.had || "", where: w.ven || "" } : { bottles: nBottles(w), boughtAt: w.bought || "" }) };
  let kind = w.k, serving = w.srv || "";
  const ppl = w.ppl || [];
  const venues = [...new Set(S.wines.map((x) => x.ven).filter(Boolean))].sort();
  openSheet(`<p class="eyebrow">${isHad ? "Bebido" : "Na adega"}</p><h2>${esc(w.n)}</h2><p class="sub">Só o que você mudar vai para o Notion.</p>
    <form class="form" id="ef">
      ${isHad ? `${starsField("en", nota)}
      <div class="two"><div class="field"><label for="e-date">Quando</label><input id="e-date" type="date" value="${esc(orig.date)}" max="${todayISO()}" ${orig.date ? "required" : ""}></div>
        <div class="field"><label for="e-where">Onde</label><input id="e-where" list="e-wl" value="${esc(orig.where)}" placeholder="Casa, bar…" autocomplete="off"><datalist id="e-wl">${venues.map((v) => `<option value="${esc(v)}">`).join("")}</datalist></div></div>
      ${peopleField("ep", ppl)}
      <div class="field"><label>Como</label><div class="tagpick" id="esv">${["Garrafa", "Taça"].map((x) => chip(x, x === serving, `type="button" data-s="${x}"`)).join("")}</div></div>` : ""}
      <div class="field"><label for="e-name">Nome</label><input id="e-name" value="${esc(orig.name)}" required></div>
      ${isHad ? "" : `<div class="two"><div class="field"><label for="e-bottles">Garrafas</label><input id="e-bottles" type="number" inputmode="numeric" min="1" step="1" required value="${orig.bottles}"></div>
        <div class="field"><label for="e-boughtAt">Comprado em</label><input id="e-boughtAt" value="${esc(orig.boughtAt)}"></div></div>`}
      <div class="field"><label>Tipo</label><div class="tagpick" id="ek">${KIND_LIST.map((k) => chip(k, k === kind, `type="button" data-k="${k}"`, kindColor(k))).join("")}</div></div>
      <div class="two"><div class="field"><label for="e-value">Preço R$</label><input id="e-value" type="number" inputmode="decimal" step="any" min="0" value="${esc(orig.value)}"></div>
        <div class="field"><label for="e-safra">Safra</label><input id="e-safra" inputmode="numeric" value="${esc(orig.safra)}"></div></div>
      <div class="two"><div class="field"><label for="e-vivino">Vivino</label><input id="e-vivino" type="number" inputmode="decimal" step="any" min="0" max="5" value="${esc(orig.vivino)}"></div>
        <div class="field"><label for="e-abv">Álcool %</label><input id="e-abv" type="number" inputmode="decimal" step="any" min="0" max="25" value="${esc(orig.abv)}"></div></div>
      <div class="field"><label for="e-country">País</label><select id="e-country"><option value="">—</option>${countries.map((c) => `<option value="${esc(c)}" ${c === orig.country ? "selected" : ""}>${esc(pais(c))}</option>`).join("")}</select></div>
      <div class="field"><label for="e-winery">Produtor</label><input id="e-winery" value="${esc(orig.winery)}"></div>
      <div class="field"><label for="e-grapes">Uvas (separadas por vírgula)</label><input id="e-grapes" value="${esc(orig.grapes)}"></div>
      <div class="field"><label for="e-region">Região</label><input id="e-region" value="${esc(orig.region)}"></div>
      <div class="field"><label for="e-link">Link do Vivino</label><input id="e-link" type="url" value="${esc(orig.link)}"></div>
      <div class="field"><label for="e-comment">Comentário</label><textarea id="e-comment">${esc(orig.comment)}</textarea></div>
      <p class="err" id="eerr"></p>
      <div class="btnrow"><button class="btn" type="button" id="ex">Voltar</button><button class="btn primary" type="submit">Salvar</button></div>
    </form>`, (root) => {
    if ($("#en", root)) bindStars(root, "en", nota, (n) => (nota = n));
    $$("#ek .chip", root).forEach((b) => b.onclick = () => { kind = b.dataset.k; $$("#ek .chip", root).forEach((x) => x.setAttribute("aria-pressed", x === b)); });
    const getPeople = isHad ? bindPeople(root, "ep", ppl) : null;
    $$("#esv .chip", root).forEach((b) => b.onclick = () => { serving = b.dataset.s; $$("#esv .chip", root).forEach((x) => x.setAttribute("aria-pressed", x === b)); });
    $("#ex", root).onclick = () => (back ? back() : openWine(w));
    if (focus && focus !== "nota") $(`#e-${focus}`, root)?.focus();
    $("#ef", root).addEventListener("submit", async (e) => {
      e.preventDefault();
      const fields = {};
      for (const k of Object.keys(orig)) { const v = $(`#e-${k}`, root).value.trim(); if (v !== String(orig[k])) fields[k] = ["grapes", "region"].includes(k) ? v.split(",").map((x) => x.trim()).filter(Boolean) : v; }
      if (isHad && nota !== (w.nota || "")) fields.nota = nota;
      if (isHad && serving !== (w.srv || "")) fields.serving = serving;
      if (isHad) { const now = getPeople(); if (now.length !== ppl.length || now.some((p) => !ppl.includes(p))) fields.people = now; }
      // troca só o tipo e mantém marcações como "Natural"
      if (kind && kind !== w.k) fields.kinds = [KIND_EN[kind], ...(w.kinds || []).filter((k) => ![...Object.values(KIND_EN), "Brut"].includes(k))];
      if (!Object.keys(fields).length) return back ? back() : openWine(w);
      // aplica na tela já e grava por trás; se o Notion recusar, relê e avisa
      const op = newOp("update", { id: w.id, fields }, w.n);
      editLocally(w, fields);
      markPulse(w.id);
      render();
      back ? back() : openWine(w);
      try { const r = await send(op); if (r.queued) toast(QUEUED_MSG); else { saveCache(); toast("Gravado no Notion"); } }
      catch (err) { toast(err.kept ? "O Notion não gravou agora. Guardei no celular para tentar de novo." : `Não gravou: ${err.message}`, true); refresh(true); }
    });
  });
}

/* ================= CADASTRO POR FOTO ================= */
// reduz cada foto para ~1600 px em JPEG antes de mandar (bem menor e suficiente para ler o rótulo)
async function shrink(file) {
  const bmp = await createImageBitmap(file).catch(() => null);
  if (!bmp) throw new Error(`Não consegui abrir ${file.name}.`);
  const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas"); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.85);
}
function scanCard() {
  return `<label class="card scan" id="scanBox">
    <input type="file" id="scanIn" accept="image/*" multiple hidden>
    <span class="scan-ico"><svg class="i" viewBox="0 0 24 24"><path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2"/><circle cx="12" cy="12" r="3.5"/></svg></span>
    <span class="scan-t">Cadastrar por foto</span>
    <span class="scan-s">Tire ou escolha fotos dos rótulos (frente e verso, várias garrafas de uma vez). A IA lê, busca a nota no Vivino e grava no Notion.</span>
  </label><div id="scanOut"></div>`;
}
function bindScan(root) {
  const inp = $("#scanIn", root);
  inp.addEventListener("change", async () => {
    const files = [...inp.files].slice(0, 8); inp.value = "";
    if (!files.length) return;
    const out = $("#scanOut", root);
    if (!navigator.onLine) { toast("O cadastro por foto precisa de internet.", true); return; }
    out.innerHTML = `<div class="card scanning"><div class="thumbs">${files.map(() => `<i></i>`).join("")}</div><p><span class="spin"></span> Lendo ${files.length === 1 ? "o rótulo" : `${files.length} fotos`} e buscando no Vivino… pode levar até um minuto.</p><div class="pbar"><i></i></div></div>`;
    const bar = $(".pbar i", out); let p = 0;
    const tick = setInterval(() => { p += (0.92 - p) * (0.025 / files.length ** 0.5); bar.style.width = (p * 100).toFixed(1) + "%"; }, 200);
    try {
      const images = await Promise.all(files.map(shrink));
      $$(".thumbs i", out).forEach((el, i) => (el.style.backgroundImage = `url(${images[i]})`));
      const r = await api("scan", { images });
      clearInterval(tick); bar.style.width = "100%";
      await refresh(true);
      root._redraw = () => drawScanResult(out, r);
      root._redraw();
    } catch (e) {
      clearInterval(tick);
      out.innerHTML = `<div class="card"><p class="err" style="margin:0">${esc(e.message)}</p></div>`;
    }
  });
}
function drawScanResult(out, r) {
  if (!r.items.length) { out.innerHTML = ""; return; }
  const taken = [];
  out.innerHTML = `<div class="section-title">Cadastrados<span class="count">${r.items.length}</span></div>
    ${r.demo ? `<p class="note">Modo demonstração: sem chave da IA no servidor local, entrou um vinho de exemplo.</p>` : ""}
    <div class="stack">${r.items.map((it, i) => {
      const w = byId(it.id);
      // todo vinho que ficou sem lugar pode ser posicionado daqui: sugestão (se houver) e escolha livre no mapa
      const free = w ? unplaced(w) : 0;
      const sug = free ? suggestSlot(w, taken) : null;
      if (sug) taken.push(sug.code);
      return `<div class="card result" data-i="${i}">
        <p class="eyebrow">${it.action === "added" ? `+${it.bottles} ${it.bottles > 1 ? "garrafas" : "garrafa"} num vinho que já estava na adega` : `${it.bottles > 1 ? `${it.bottles} garrafas` : "Novo"}`}</p>
        <h3 style="font-family:var(--serif)">${esc(it.name)}</h3>
        <p class="cap">${esc(w ? [w.w, w.s, pais(w.c), w.viv ? `Vivino ${String(w.viv).replace(".", ",")}` : ""].filter(Boolean).join(" · ") : "")}</p>
        <div class="btnrow">
          ${sug ? `<button class="btn primary small" data-place="${sug.code}" title="${esc(sug.why)}">Guardar em ${sug.code}</button>` : ""}
          ${free ? `<button class="btn ${sug ? "" : "primary "}small" data-pick>${sug ? "Outro vão" : "Escolher posição"}</button>` : ""}
          <button class="btn small" data-see>Ver ficha</button>
          <button class="btn quiet small" data-undo>Desfazer</button>
        </div>${sug ? `<p class="note" style="margin:8px 2px 0">${esc(sug.why)}</p>` : ""}</div>`;
    }).join("")}</div>`;
  $$(".result", out).forEach((card) => {
    const it = r.items[+card.dataset.i];
    $("[data-see]", card).onclick = () => openWine(byId(it.id));
    $("[data-undo]", card).onclick = async () => { card.style.opacity = .4; if (await undoOp(it.undo, it.action === "added" ? "Garrafas removidas" : "Cadastro desfeito")) { r.items = r.items.filter((x) => x !== it); drawScanResult(out, r); } else card.style.opacity = 1; };
    $("[data-pick]", card)?.addEventListener("click", () => { const w = byId(it.id); if (w) { closeSheet(); startMove(w, null); } });
    const pl = $("[data-place]", card);
    if (pl) pl.onclick = async () => { pl.disabled = true; await savePositions([{ id: it.id, add: [pl.dataset.place] }], `${it.name.slice(0, 28)} em ${pl.dataset.place}`); drawScanResult(out, r); };
  });
}

/* ================= AVISOS NO CELULAR ================= */
const pushSupported = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
const standalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone;
const b64ToBytes = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));
async function currentSub() { try { return await (await navigator.serviceWorker.ready).pushManager.getSubscription(); } catch { return null; } }
async function openNotify() {
  const sub = pushSupported() ? await currentSub() : null;
  const on = !!sub && Notification.permission === "granted";
  const ios = /iPhone|iPad/.test(navigator.userAgent);
  openSheet(`<p class="eyebrow">Avisos</p><h2>Avisos no celular</h2>
    <p class="sub">Dois avisos, às 20h: no dia seguinte a uma garrafa bebida sem nota ("Como estava?") e aos domingos um resumo da adega com uma sugestão do que abrir.</p>
    ${!pushSupported() || (ios && !standalone()) ? `<div class="card"><p class="comment">${ios ? "No iPhone os avisos só funcionam com o app na Tela de Início: Safari → Compartilhar → Adicionar à Tela de Início, e abra por lá." : "Este navegador não aceita avisos."}</p></div>` : `
    <div class="btnrow">${on ? `<button class="btn" id="nt">Mandar um teste</button><button class="btn danger" id="noff">Desligar</button>` : `<button class="btn primary big" id="non">Ligar avisos</button>`}</div>`}
    <p class="err" id="nerr"></p>`, (root) => {
    $("#non", root)?.addEventListener("click", async (e) => {
      const btn = e.currentTarget; btn.disabled = true;     // depois de um await, e.currentTarget é null
      try {
        if ((await Notification.requestPermission()) !== "granted") throw new Error("Permissão negada. Libere nos ajustes do celular.");
        const { key } = await api("push/key");
        const reg = await navigator.serviceWorker.ready;
        const s = (await reg.pushManager.getSubscription()) || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(key) });
        await api("push/subscribe", { subscription: s.toJSON() });
        toast("Avisos ligados"); openNotify();
      } catch (err) { $("#nerr", root).textContent = err.message; btn.disabled = false; }
    });
    $("#nt", root)?.addEventListener("click", async () => { try { const r = await api("push/test", {}); toast(r.sent ? "Teste enviado" : "Nenhum aparelho inscrito", !r.sent); } catch (err) { toast(err.message, true); } });
    $("#noff", root)?.addEventListener("click", async () => {
      const s = await currentSub();
      if (s) { await api("push/unsubscribe", { endpoint: s.endpoint }).catch(() => {}); await s.unsubscribe(); }
      toast("Avisos desligados"); openNotify();
    });
  });
}
// links dos avisos: ?open=nota:ID (dar nota) ou ?open=abrir
function routeOpen(href) {
  let t = null; try { t = new URL(href).searchParams.get("open"); } catch {}
  if (!t) return false;
  if (t === "abrir") go("abrir", { top: true });
  else if (t.startsWith("nota:")) { const show = () => { const w = byId(t.slice(5)); if (w) openEdit(w, { focus: "nota" }); return !!w; }; if (!show()) refresh(true).then(show); }
  return true;
}

/* ================= NÚMEROS ================= */
// os painéis do antigo dashboard ficam em stats.js; aqui só o que eles precisam do app
const H = {
  S, esc, pais, brl, fmtDate, kindColor, openSheet, matches, searchBox, liveSearch, typing, nBottles, isCellar, wineRow, bindRows, openWine, chip, KIND_LIST, ST_VAR, JAN_LABEL, JAN_ORDER, PT, FLAG,
  rerender: () => renderNum($("#v-num"), H),
  toAdega: (patch) => { Object.assign(S.f, { q: "", kind: null, status: null, zone: null }, patch); S.at = "cellar"; go("adega", { top: true }); },
  toBebidos: () => { S.f.q = ""; S.at = "had"; S.hadN = 60; go("adega", { top: true }); },
};

/* ================= início ================= */
function start() {
  $("#login").hidden = true; $("#app").hidden = false;
  go(S.view);
  drawOutbox();
  // vindo de um aviso (?open=…): abre a tela certa depois de ler o Notion, e limpa o endereço (mantém o #k=)
  const opening = new URL(location.href).searchParams.has("open") ? location.href : null;
  if (opening) history.replaceState(null, "", location.pathname + location.hash);
  refresh(true).then(() => { flushOutbox(); if (opening) routeOpen(opening); });
}
navigator.serviceWorker?.addEventListener("message", (e) => { if (e.data?.go) routeOpen(e.data.go); });
(function boot() {
  const linkKey = keyFromLink();
  if (linkKey) store.set(PIN_KEY, linkKey);
  const pin = store.get(PIN_KEY);
  const cache = store.get(CACHE_KEY);
  S.opts = store.get(OPTS_KEY);
  if (!pin) { $("#login").hidden = false; return; }
  if (cache) setData(cache);
  start();
})();
setInterval(syncLabel, 30000);
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "visible" || !store.get(PIN_KEY)) return;
  flushOutbox();
  if (!S.readAt || Date.now() - new Date(S.readAt) > 120000) refresh(true);
});
window.addEventListener("resize", () => { if (S.view === "mapa" && ZONES[S.zone].profile) renderMapa(); });
LADO.addEventListener("change", sheetMode);                 // girar o iPad com o painel aberto
if ("serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js").catch(() => {});
// é um app, não uma página: sem zoom de pinça (o iPhone ignora user-scalable=no, então bloqueia o gesto)
for (const ev of ["gesturestart", "gesturechange", "gestureend"]) document.addEventListener(ev, (e) => e.preventDefault(), { passive: false });

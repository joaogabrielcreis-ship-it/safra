// Quando abrir: janela de consumo estimada para cada vinho. Serve para ordenar prioridade, não para decretar que um vinho morreu.
//
// 1. O estilo escolhe a curva: tinto, branco, laranja, rosé, espumante, doce, fortificado.
// 2. A estrutura da casta (0 = leve … 2 = firme) e o potencial (0 = simples … 3 = grande vinho; sai de preço, Vivino,
//    região e classificação) dizem onde ele cai na curva. Os dois são contínuos: R$ 1 a mais não muda o vinho de categoria.
// 3. Cada curva dá três idades, contadas da colheita: quando abre, quando chega ao auge e quando acaba.
// 4. O tempo passado na adega ambiente conta mais rápido, só a partir da entrada da garrafa.

export const JAN_LABEL = { passou: "Passou do ponto", ultimo: "Últimos anos", ponto: "No auge", cedo: "Pode esperar", guardar: "Guardar" };
export const JAN_ORDER = ["passou", "ultimo", "ponto", "cedo", "guardar"];

/* ---------- curvas: [abre, auge, acaba], em anos desde a colheita, para potencial 0, 1, 2 e 3 ---------- */
const TINTO = [
  [[0.3, 0.8, 4], [0.8, 1.5, 6], [1.5, 3, 10], [3, 5, 16]],          // leve: Gamay, Pinot Noir, Cinsault
  [[0.3, 1, 5.5], [1.2, 2.5, 8.5], [2.5, 4.5, 13], [4, 7, 19]],      // média: Malbec, Merlot, Grenache
  [[0.7, 1.8, 6.5], [2, 3.5, 10.5], [3, 6, 16], [4.5, 8.5, 23]],     // firme: Cabernet, Nebbiolo, Tannat
];
const BRANCO = [
  [[0, 0.3, 2.5], [0, 0.5, 3.5], [0.5, 1, 5], [1, 2, 8]],            // fresco: Sauvignon Blanc, Trebbiano
  [[0.2, 0.5, 3], [0.5, 1, 5], [1, 2, 8], [2, 4, 13]],               // médio: Chardonnay, Malvasia
  [[0.3, 1, 4.5], [0.7, 2, 8], [1.5, 4, 13], [3, 6, 20]],            // longevo: Riesling, Chenin, Furmint
];
const LARANJA = [[[0.2, 0.7, 3.5], [0.3, 1, 4.5], [0.7, 2, 7], [1.5, 3, 10]], [[0.3, 1, 4], [0.7, 2, 6], [1.5, 3, 9], [2, 4, 13]]];
const ROSE = [[[0, 0.2, 2], [0, 0.5, 3], [0, 1, 4.5], [0.5, 1.5, 7]]];
const DOCE = [[[0, 1, 7], [1, 3, 12], [2, 6, 20], [4, 10, 35]]];

const mapa = (o) => new Map(Object.entries(o).flatMap(([e, nomes]) => nomes.split(",").map((n) => [n.trim(), +e])));
const EST_TINTO = mapa({
  0: "Gamay, Cinsault, Frappato, Dolcetto, Schiava, Grignolino, Romé, Rose Honey, Zweigelt, Kadarka, Lambrusco",
  0.4: "Pinot Noir, Barbera, Jaen, Mencía, Blatina, Vlosh, Teroldego, Castelao, Castelão, Bonarda, Corvina, Darnekuša, Prokupac, Trnjak, Pinotage",
  0.8: "Merlot, Garnacha/Grenache, Grenache, Garnacha, Primitivo, Zinfandel, Montepulciano, Nero d'Avola, Carménère, Blaufrankisch/Kékfrankos, Kratošija, Shesh i Zi, Carignan, Trincadeira, Refošk, Teran",
  1.1: "Malbec, Vranac, Sangiovese, Negroamaro, Graciano, Alicante Bouschet, Plavac Mali, Saperavi",
  1.6: "Syrah, Tempranillo, Tinta Roriz, Aragonez, Touriga Franca, Cabernet Franc, Brunello, Mourvedre, Monastrell",
  2: "Cabernet Sauvignon, Nebbiolo, Tannat, Touriga Nacional, Aglianico, Petit Verdot, Baga, Sagrantino, Xinomavro",
});
const EST_BRANCO = mapa({
  0: "Sauvignon Blanc, Pinot Grigio, Pinot Gris, Trebbiano, Moscato/Moscatel, Moscato, Torrontés, Loureiro, Albariño, Alvarinho, Verdejo, Airén, Zlatarica Vrgorska, Müller-Thurgau, Bogdanjuša, Glera",
  0.6: "Fernão Pires, Vital, Viosinho, Viognier, Vermentino, Zelen, Greco, Grillo, Pulës/Puls, Peverella, Gewürztraminer, Pinot Blanc, Arinto, Antão Vaz",
  1: "Chardonnay, Malvasia, Friulano, Rebula, Ribolla Gialla, Shesh i Bardhë, Pošip, Grk, Grüner Veltliner, Garganega, Encruzado, Roussanne, Marsanne, Bical",
  1.4: "Žilavka, Vitovska, Semillon, Petit Manseng, Fiano",
  2: "Riesling, Chenin Blanc, Furmint, Hárslevelű, Assyrtiko, Savagnin",
});
const REGIAO_GUARDA = new Set(["Ribera del Duero", "Rioja", "Priorat", "Toro", "Barolo", "Barbaresco", "Brunello di Montalcino", "Montalcino", "Chianti Classico", "Chianti Rùfina", "Bolgheri", "Taurasi",
  "Douro", "Dão", "Bairrada", "Bordeaux", "Bourgogne", "Saint-Joseph", "Côte-Rôtie", "Hermitage", "Napa Valley", "Gualtallary", "Paraje Altamira", "Dingač", "Pelješac", "Mosel", "Tokaj", "Maury"]);
const REGIAO_JOVEM = new Set(["Beaujolais", "Vinho Verde", "Rias Baixas", "Rueda", "Txakoli", "Valdobbiadene", "Prosecco", "Asti", "Lambrusco", "Casablanca", "Leyda Valley", "San Antonio Valley", "Marlborough", "Vin de France", "Méditerranée"]);
const SUL = new Set(["Argentina", "Chile", "Brazil", "Uruguay", "South Africa", "Australia", "New Zealand", "Peru", "Bolivia"]);

const VINHA = /vinhas velhas|viñas viejas|old vines|vieilles vignes|single vineyard|gran enemigo|grand select/i;
const ESP_TRAD = /m[ée]todo tradicional|méthode traditionnelle|traditional method|champenoise|millésime|millesim|franciacorta|\bcava\b|champagne|trento|crémant|brut nature|extra brut|sur lie|aut[óo]lise|sobre (as )?borras/i;
const ESP_JOVEM = /prosecco|moscato|moscatel|\basti\b|lambrusco|frisante|frizzante|charmat|dulce|doce\b|demi-sec/i;
const NOBRE = /sauternes|barsac|asz[úu]|eszencia|beerenauslese|eiswein|ice ?wine|botrytis|botritizad/i;
const DOCES = /late harvest|colheita tardia|cosecha tard[íi]a|vendanges? tardives?|sp[äa]tlese|auslese|passito|recioto|vin santo|vinho doce|vinho de sobremesa|szamorodni/i;
// estes dois valem só no nome: comentário de degustação fala de abacaxi, mirtilo e madeira o tempo todo
const FRUTA = /pineapple|abacaxi|fruit wine|vinho de fruta|jabuticaba|blueberry|mirtilo/i, MADEIRA = /\bmadeira\b/i;

const lim = (x, a, b) => Math.min(b, Math.max(a, x));
const mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
// posição na tabela com estrutura e potencial quebrados (interpola entre as linhas vizinhas)
function curva(tab, e, q) {
  const linha = (l) => { const i = Math.min(2, Math.floor(q)); return mix(l[i], l[i + 1], q - i); };
  if (tab.length === 1) return linha(tab[0]);
  e = lim(e, 0, tab.length - 1); const i = Math.min(tab.length - 2, Math.floor(e));
  return mix(linha(tab[i]), linha(tab[i + 1]), e - i);
}
const media = (xs) => xs.reduce((s, x) => s + x, 0) / xs.length;
const anoDe = (iso) => { const m = /^(\d{4})(?:-(\d{2}))?/.exec(iso || ""); return m ? +m[1] + ((m[2] ? +m[2] : 7) - 1) / 12 : null; };
const agora = () => { const d = new Date(); return d.getFullYear() + d.getMonth() / 12 + d.getDate() / 365; };
const num = (x, d = 1) => x.toFixed(d).replace(".", ",").replace(/,0$/, "");

// adega ambiente envelhece ~25% mais rápido; "mista" = garrafas nos dois lugares
const RITMO = { ambiente: 1.25, mista: 1.12, climatizada: 1 };
function zonaDe(w) {
  const codes = w.pos || [];
  if (!codes.length) return null;
  const amb = codes.some((c) => c.startsWith("AMB")), cli = codes.some((c) => c.startsWith("CLI"));
  return amb && cli ? "mista" : amb ? "ambiente" : "climatizada";
}

// potencial de guarda, 0 a 3
function potencial(r, porque) {
  const nome = r.n || "", c = r.c, ps = [];
  // preço em escala logarítmica: 70 → 0,2 · 150 → 1 · 300 → 1,8 · 600 → 2,5
  const qp = r.v > 0 ? lim(0.2 + 0.75 * Math.log2(r.v / 70), 0, 3) : null, qv = r.viv != null ? lim(1 + (r.viv - 3.9) * 2.8, 0, 3) : null;
  let q = qp != null && qv != null ? 0.45 * qp + 0.55 * qv : qp != null || qv != null ? 0.7 * (qp ?? qv) + 0.3 : 0.9;
  if (qp != null) ps.push(`R$ ${Math.round(r.v)}`);
  if (qv != null) ps.push(`Vivino ${num(r.viv)}`);
  const mais = (d, t) => { q += d; ps.push(t); };
  const rg = (r.reg || []).find((x) => REGIAO_GUARDA.has(x)), rj = (r.reg || []).find((x) => REGIAO_JOVEM.has(x));
  if (rg) mais(0.3, `região de guarda (${rg})`); else if (rj) mais(-0.5, `região de vinho jovem (${rj})`);
  // só vale onde a palavra é regulada por lei
  if (c === "Spain") { if (/gran reserva/i.test(nome)) mais(0.8, "gran reserva"); else if (/\breserva\b/i.test(nome)) mais(0.5, "reserva"); else if (/crianza/i.test(nome)) mais(0.2, "crianza"); }
  else if (c === "Italy" && /riserva/i.test(nome)) mais(0.4, "riserva");
  else if (c === "France" && /grand cru|premier cru|1er cru/i.test(nome)) mais(0.6, "grand/premier cru");
  else if (c === "Portugal" && /garrafeira|\breserva\b/i.test(nome)) mais(0.3, "reserva/garrafeira");
  if (VINHA.test(nome)) mais(0.2, "vinha velha ou parcela única");
  q = lim(q, 0, 3);
  porque.push(`potencial ${q < 0.7 ? "simples" : q < 1.5 ? "médio" : q < 2.3 ? "alto" : "muito alto"}${ps.length ? `: ${ps.join(", ")}` : " por falta de preço e nota: usei a média"}`);
  return q;
}

export function janelaDe(r) {
  const hoje = agora(), nome = r.n || "", texto = `${nome} ${r.com || ""}`, tipo = r.k || "Sem tipo", uvas = r.g || [], porque = [];
  const entrada = anoDe(r.pur) ?? anoDe(r.ct), colheita = SUL.has(r.c) ? 0.2 : 0.7;
  const temSafra = /^(19|20)\d{2}$/.test(String(r.s || ""));
  let base = temSafra ? +r.s + colheita : null;                // ano em que o relógio começa
  let nv = false, estim = false, estilo = false, c;             // nv: conta da compra · estim: safra suposta
  const daCompra = () => { nv = true; base = entrada; };

  if (FRUTA.test(nome)) {
    daCompra(); if (base == null) return null;
    estilo = true; c = [0, 0, 2]; porque.push("vinho de fruta: feito para beber em até 2 anos da compra");
  } else if (tipo === "Fortificado") {
    estilo = true;
    if (MADEIRA.test(`${nome} ${(r.reg || []).join(" ")}`)) { daCompra(); c = [0, 0, 50]; porque.push("Madeira: praticamente não estraga"); }
    else if (temSafra && /\bLBV\b|late bottled/i.test(texto)) { c = [4, 7, 18]; porque.push("Porto LBV: 4 a 18 anos da safra"); }
    else if (temSafra && /vintage|maury|banyuls/i.test(`${nome} ${(r.reg || []).join(" ")}`)) { c = [6, 15, 40]; porque.push("fortificado vintage: evolui na garrafa por décadas"); }
    else { daCompra(); c = [0, 0, 8]; porque.push("tawny/reserva já envelheceu no barril: pronto na compra, segura ~8 anos fechado"); }
    if (base == null) return null;
  } else if (tipo === "Espumante") {
    estilo = true;
    const meses = +(/(\d{2,3})\s*(?:meses|months)/i.exec(nome)?.[1] || /(\d{2,3})\s*(?:meses|months)[^.;]{0,25}(?:borras|aut[óo]lise|lees|lias)/i.exec(texto)?.[1] || 0), trad = ESP_TRAD.test(texto) || meses >= 12, q = potencial(r, porque);
    if (ESP_JOVEM.test(nome)) { if (!temSafra) daCompra(); c = [0, 0, 2.5]; porque.unshift("espumante doce ou charmat: a graça é o frescor, até 2,5 anos"); }
    else if (trad) {
      // o tempo sobre as borras protege: o relógio só anda depois que a garrafa sai de lá
      const saida = base != null ? base + (meses ? meses / 12 : 1.5) + 0.3 : null;
      if (saida != null && saida <= hoje + 0.1) base = saida; else daCompra();
      c = [0, 0.3, 3 + 1.6 * q]; porque.unshift(`espumante de método tradicional${meses ? `, ${meses} meses sobre as borras` : ""}: conta ${nv ? "da compra" : "de quando saiu das borras"}`);
    } else { if (!temSafra) daCompra(); c = [0, 0.3, 3 + 0.7 * q]; porque.unshift("espumante sem método declarado: melhor em até 3 ou 4 anos"); }
    if (base == null) return null;
  } else {
    if (base == null) {
      if (entrada == null) return null;
      estim = true; base = Math.floor(entrada) - (tipo === "Tinto" ? 2 : 1) + colheita;
      porque.push(`safra não informada: supus ${Math.floor(base)}, pela data de compra`);
    }
    let q = potencial(r, porque);
    const nobre = NOBRE.test(texto);
    if (nobre || DOCES.test(texto)) {
      estilo = true;
      q = lim(q + (nobre ? 0.4 : -0.2), 0, 3); c = curva(DOCE, 0, q);
      porque.unshift(nobre ? "doce de uva botritizada ou congelada: açúcar e acidez seguram por décadas" : "vinho doce: o açúcar conserva, dura mais que um seco");
    } else {
      const tinto = tipo === "Tinto" || tipo === "Sem tipo", tab = tinto ? EST_TINTO : EST_BRANCO;
      const conh = uvas.filter((g) => tab.has(g));
      let e = conh.length ? media(conh.map((g) => tab.get(g))) : tinto ? 1 : 0.6;
      estilo = conh.length > 0;
      const quais = conh.length ? conh.slice(0, 3).join(", ") : "casta não informada ou sem referência: usei a média";
      if (tinto) {
        if (r.abv != null) e += lim((r.abv - 13.8) * 0.12, -0.25, 0.2);
        c = curva(TINTO, e, q); porque.unshift(`tinto de estrutura ${e < 0.6 ? "leve" : e < 1.35 ? "média" : "firme"} (${quais})`);
      } else if (tipo === "Laranja") { c = curva(LARANJA, e, q); porque.unshift(`laranja (${quais}): o tanino das cascas ajuda a guardar`); }
      else if (tipo === "Rosé") { c = curva(ROSE, 0, q); porque.unshift("rosé: melhor jovem"); estilo = true; }
      else { c = curva(BRANCO, e, q); porque.unshift(`branco ${e < 0.5 ? "fresco" : e < 1.2 ? "de corpo médio" : "longevo"} (${quais})`); }
    }
    if (r.nat && tipo !== "Laranja") { c = [c[0] * 0.8, c[1] * 0.85, c[2] * 0.85]; porque.push("natural, com pouco sulfito: janela 15% mais curta"); }
    if (/\b375\s*ml|meia garrafa|half bottle/i.test(texto)) { c = c.map((x) => x * 0.85); porque.push("meia garrafa evolui mais rápido: 15% mais curta"); }
  }

  // idades viram anos do calendário; a partir da entrada, a adega ambiente acelera o relógio
  const zona = zonaDe(r), ritmo = RITMO[zona] || 1, desde = Math.max(base, entrada ?? hoje);
  const ano = (idade) => { const y = base + idade; return y <= desde ? y : desde + (y - desde) / ritmo; };
  const anoIni = ano(c[0]), anoAuge = ano(c[1]), anoFim = Math.max(ano(c[2]), anoIni + 1);
  const reta = lim((anoFim - anoIni) * 0.3, 0.6, 4), anoAugeFim = Math.max(anoFim - reta, anoAuge);
  if (ritmo > 1) porque.push(`${zona === "mista" ? "parte na" : "na"} adega ambiente desde a compra: envelhece mais rápido`);
  // quanto ganharia indo hoje para a climatizada
  const ganhoCli = zona === "ambiente" && anoFim > hoje ? (anoFim - hoje) * (ritmo - 1) : 0;

  const status = hoje < anoIni ? "guardar" : hoje > anoFim ? "passou" : hoje >= anoAugeFim ? "ultimo" : hoje < anoAuge ? "cedo" : "ponto";
  // margem: maior quando falta o que mais pesa
  const falta = [!temSafra && !nv && "safra", !estilo && "uvas", r.v == null && "preço", r.viv == null && "Vivino"].filter(Boolean);
  const pts = (temSafra || nv ? 2 : 0) + (estilo ? 1 : 0) + (r.v != null ? 0.5 : 0) + (r.viv != null ? 0.5 : 0);
  const conf = pts >= 3.5 ? "alta" : pts >= 2.5 ? "média" : "baixa";
  const margem = Math.max(1, Math.round((anoFim - anoIni) * { alta: 0.18, "média": 0.25, baixa: 0.35 }[conf]));
  return { safra: temSafra && !nv ? +r.s : null, nv, estim, zona, status, porque, conf, margem, falta, ganhoCli, idade: hoje - base,
    anoIni, anoAuge, anoAugeFim, anoFim, faltam: anoIni - hoje, sobram: anoFim - hoje, passou: hoje - anoFim };
}

// ordem de abrir: 0 ou menos = já; quanto maior, mais dá para esperar
export function urgencia(j) {
  if (!j) return 3.5;
  if (j.status === "passou") return -j.passou;
  if (j.status === "ultimo") return 1 + Math.min(0.9, j.sobram / 10);
  if (j.status === "ponto") return 2 + Math.min(0.9, (j.sobram) / 30);
  if (j.status === "cedo") return 3 + Math.min(0.9, j.sobram / 40);
  return 4 + j.faltam / 10;
}

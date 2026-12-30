const ID = "compcon-watcher";
const { DialogV2 } = foundry.applications.api;
const esc = s => foundry.utils.escapeHTML(String(s ?? ""));
const get = k => game.settings.get(ID, k);
const set = (k, v) => game.settings.set(ID, k, v);
const num = v => Number(v) || 0;
export const acc = p => ({ manna: 0, suministros: 0, log: [], ...p.flags?.[ID] });
export const pilots = () => game.actors.filter(a => a.type === "pilot" && a.hasPlayerOwner && !get("cementerio").some(c => c.pilotId === a.id));
const sold = id => game.actors.filter(a => a.type === "pilot").reduce((t, a) => t + num(acc(a).compras?.[id]), 0);
// null = ilimitado
const left = i => i.stock === undefined || i.stock === "" ? null : Math.max(0, num(i.stock) - (sold(i.id) - num(i.vendidoBase)));
const base = () => ({ manna: 0, suministros: 0, repairs: 0, deuda: 0, mes: 1, atraso: 0, vence: "", log: [], ...get("base") });
const entry = text => `${new Date().toLocaleDateString()} ${game.user.name}: ${text}`;
const move = (p, delta, text, sum = 0, extra = {}) => { const d = acc(p); return p.update({ [`flags.${ID}`]: { ...d, manna: d.manna + delta, suministros: d.suministros + sum, log: [entry(text), ...d.log].slice(0, 100), ...extra } }); };
const btn = (action, label, id = "", extra = "") => `<button type="button" data-action="${action}" data-id="${id}" ${extra}>${label}</button>`;
const input = (n, l, v = "", type = "text") => `<div class="form-group"><label>${l}</label><input type="${type}" name="${n}" value="${esc(v)}"></div>`;
const area = (n, l, v) => `<div class="form-group"><label>${l}</label><textarea name="${n}" rows="5">${esc(v)}</textarea></div>`;
const image = (n, v) => `<div class="form-group"><label>Imagen</label><file-picker name="${n}" type="image" value="${esc(v)}"></file-picker></div>`;
const form = (title, content) => DialogV2.prompt({ classes: ["compcon-watcher-dlg"], window: { title }, position: { width: 480 }, content, rejectClose: false,
  ok: { label: "Guardar", callback: (_e, b) => new foundry.applications.ux.FormDataExtended(b.form).object } });
const confirm = text => DialogV2.confirm({ window: { title: "Confirmar" }, content: `<p>${esc(text)}</p>`, rejectClose: false });

export const settings = [["facciones", Array, []], ["npcs", Array, []], ["npcGrupos", Array, []], ["npcPos", Object, {}], ["vendedor", Object, {}], ["cementerio", Array, []], ["base", Object, {}], ["catalogo", Array, []]];
export const tabs = [["facciones", "squad", "Facciones"], ["npcs", "npc", "NPCs"], ["base", "mech", "Base"], ["tienda", "license", "Black Market"], ["cementerio", "pilot", "Cementerio"], ["logs", "events", "Logs"]];
export const signed = id => game.users.filter(u => u.flags?.[ID]?.anotado?.[id]).map(u => game.actors.get(u.flags[ID].anotado[id])).filter(Boolean);

export function section(tab, app) {
  const gm = game.user.isGM;
  const card = (kind, x, more) => `<article>${x.img ? `<img src="${esc(x.img)}" alt="">` : ""}<h3>${esc(x.nombre)}</h3>${more}<p class="pre">${esc(x.texto)}</p>
    ${gm ? btn("edit", "Editar", x.id, `data-kind="${kind}"`) + btn("remove", "Borrar", x.id, `data-kind="${kind}"`) : ""}</article>`;
  if (tab === "npcs") return npcBoard(gm);
  if (tab === "cementerio") {
    const cards = get(tab).map(x => card(tab, x, `<p><b>Cayó en:</b> ${esc(x.mision)}</p><p><b>Últimas palabras:</b></p>`)).join("");
    return `${gm ? btn("edit", "Agregar caído", "", 'data-kind="cementerio"') : ""}<div class="cards">${cards || "<p>Nadie ha caído todavía.</p>"}</div>`;
  }
  if (tab === "facciones") {
    const cards = get(tab).map(x => {
      const members = (x.miembros ?? []).map(id => game.actors.get(id)).filter(Boolean).map(a =>
        `<figure><img src="${esc(a.img)}" alt=""><figcaption>${esc(a.system.callsign || a.name)}</figcaption>${gm ? btn("unmember", "Quitar", x.id, `data-actor="${a.id}"`) : ""}</figure>`).join("");
      return `<article><details data-open="${x.id}" ${app.open?.has(x.id) ? "open" : ""}><summary>${x.img ? `<img src="${esc(x.img)}" alt="">` : ""}<b>${esc(x.nombre)}</b><span>Reputación: ${x.rep > 0 ? "+" : ""}${num(x.rep)}</span></summary>
        <p class="pre">${esc(x.texto)}</p><div class="members">${members}</div>
        ${gm ? btn("rep", "−", x.id, 'data-d="-1"') + btn("rep", "+", x.id, 'data-d="1"') + btn("member", "Agregar piloto", x.id) + btn("edit", "Editar", x.id, 'data-kind="facciones"') + btn("remove", "Borrar", x.id, 'data-kind="facciones"') : ""}</details></article>`;
    }).join("");
    return `${gm ? btn("edit", "Agregar", "", 'data-kind="facciones"') : ""}<div class="cards">${cards}</div>`;
  }
  if (tab === "base") {
    const b = base();
    const stats = [["Fondos", b.manna], ["Deuda", b.deuda], ["Falta cubrir", Math.max(0, b.deuda - b.manna)], ["Suministros", b.suministros], ["Repairs", b.repairs]]
      .map(([l, v]) => `<article><small>${l}</small><h3>${v}</h3></article>`).join("");
    return `<h2>Mes fiscal ${b.mes} ${esc(b.vence)}</h2>${b.atraso ? `<p class="bank">Perseguidos por los bancos (${b.atraso} ${b.atraso > 1 ? "meses" : "mes"})</p>` : ""}
      <div class="cards">${stats}</div>${gm ? btn("baseEdit", "Movimiento") + btn("grant", "Entregar a piloto") + btn("pay", "Pagar deuda") + btn("month", "Cerrar mes") : ""}
      <ul>${b.log.map(l => `<li>${esc(l)}</li>`).join("")}</ul>`;
  }
  if (tab === "tienda") {
    const mine = pilots().filter(p => p.isOwner);
    const p = mine.find(x => x.id === app.pilotId) ?? mine[0];
    const all = get("catalogo").map((i, n) => ({ ...i, n }));
    const list = TIPOS.map(t => {
      const items = all.filter(i => (TIPOS.includes(i.tipo) ? i.tipo : "Otros") === t).map(i => {
        const cur = i.moneda === "suministros" ? "suministros" : "manna";
        return `<details><summary>${i.img ? `<img src="${esc(i.img)}" alt="">` : ""}<b>${esc(i.nombre)}</b><span>${num(i.precio)} ${cur}${left(i) === null ? "" : left(i) ? ` · Quedan ${left(i)}` : " · Agotado"}</span></summary>
          <p class="pre">${esc(i.texto)}</p>${p ? btn("buy", "Comprar", i.n, acc(p)[cur] < num(i.precio) || left(i) === 0 ? "disabled" : "") : ""}${gm ? btn("edit", "Editar", i.id, 'data-kind="catalogo"') + btn("remove", "Borrar", i.id ?? i.n, 'data-kind="catalogo"') : ""}</details>`;
      }).join("");
      return items ? `<h3>${t}</h3>${items}` : "";
    }).join("");
    const v = get("vendedor");
    return `<div class="market"><aside>${v.img ? `<img src="${esc(v.img)}" alt="">` : ""}<h3>${esc(v.nombre || "Vendedor misterioso")}</h3>${gm ? btn("vendor", "Cambiar vendedor") : ""}</aside>
      <div>${p ? `<p>${mine.map(x => btn("choose", esc(x.system.callsign || x.name), x.id, x === p ? 'class="on"' : "")).join("")}</p>
      <h3>Manna: ${acc(p).manna} · Suministros: ${acc(p).suministros}</h3>${gm ? btn("give", "Ajustar manna y suministros", p.id) : ""}` : "<p>No tenés un piloto asignado.</p>"}
      ${gm ? btn("edit", "Agregar producto", "", 'data-kind="catalogo"') : ""}${list}
      <ul>${(p ? acc(p).log : []).map(l => `<li>${esc(l)}</li>`).join("")}</ul></div></div>`;
  }
  return get("misiones").filter(m => m.cerrada).reverse().map(m => `<article><h3>${esc(m.nombre)} (${esc(m.estado)})</h3>
    <p><b>Participaron:</b> ${esc(m.participantes)}</p><p class="pre">${esc(m.reporte)}</p>${gm ? btn("report", "Editar reporte", m.id) + btn("remove", "Borrar", m.id, 'data-kind="misiones"') : ""}</article>`).join("") || "<p>Todavía no hay reportes.</p>";
}

export const actions = {
  async history(_e, t) {
    const p = game.actors.get(t.dataset.id), h = acc(p).historial ?? [];
    const count = e => h.filter(x => x.estado === e).length;
    await DialogV2.prompt({ classes: ["compcon-watcher-dlg"], window: { title: `Historial de ${p.system.callsign || p.name}` }, rejectClose: false, ok: { label: "Cerrar" },
      content: `<p>Misiones: ${h.length} (éxitos ${count("Éxito")}, parciales ${count("Parcial")}, fracasos ${count("Fracaso")})<br>Manna ganado: ${h.reduce((a, x) => a + num(x.manna), 0)}</p>
        <ul>${[...h].reverse().map(x => `<li>${esc(x.mision)} (${esc(x.estado)}): ${num(x.manna)} manna</li>`).join("")}</ul>` });
  },
  async bury(_e, t) {
    if (!game.user.isGM) return;
    const p = game.actors.get(t.dataset.id);
    const r = await form(`Enviar al cementerio: ${p.system.callsign || p.name}`, input("mision", "Misión donde cayó") + area("texto", "Últimas palabras", ""));
    if (r) await set("cementerio", [...get("cementerio"), { id: foundry.utils.randomID(), pilotId: p.id, nombre: `${p.system.callsign || p.name} (${p.name})`, img: p.img, ...r }]);
  },
  async member(_e, t) {
    const group = (label, list) => `<optgroup label="${label}">${list.sort((a, b) => a.name.localeCompare(b.name))
      .map(a => `<option value="${a.id}">${esc(a.system.callsign || a.name)}</option>`).join("")}</optgroup>`;
    const opts = group("Pilotos del roster", pilots()) + group("NPCs", game.actors.filter(a => a.type === "npc"));
    const r = await form("Agregar a la facción", `<div class="form-group"><label>Piloto o NPC</label><select name="actor">${opts}</select></div>`);
    if (r?.actor) await set("facciones", get("facciones").map(x => x.id === t.dataset.id ? { ...x, miembros: [...new Set([...(x.miembros ?? []), r.actor])] } : x));
  },
  async unmember(_e, t) {
    await set("facciones", get("facciones").map(x => x.id === t.dataset.id ? { ...x, miembros: (x.miembros ?? []).filter(id => id !== t.dataset.actor) } : x));
  },
  view(_e, t) { this.pin = this.pin === t.dataset.id ? undefined : t.dataset.id; this.render(); },
  async vendor() {
    const v = get("vendedor");
    const r = await form("Vendedor", input("nombre", "Nombre", v.nombre) + image("img", v.img));
    if (r) await set("vendedor", r);
  },
  async box(_e, t) {
    const all = get("npcGrupos"), old = all.find(x => x.id === t.dataset.id);
    const r = await form("Cuadro", input("nombre", "Nombre del cuadro", old?.nombre));
    if (!r?.nombre) return;
    await set("npcGrupos", old ? all.map(x => x === old ? { ...x, nombre: r.nombre } : x) : [...all, { id: foundry.utils.randomID(), nombre: r.nombre }]);
  },
  async unbox(_e, t) {
    if (await confirm("¿Borrar este cuadro? Sus NPCs vuelven a Sin clasificar.")) await set("npcGrupos", get("npcGrupos").filter(x => x.id !== t.dataset.id));
  },
  scan(_e, t) { game.journal.get(t.dataset.id)?.sheet.render(true); },
  choose(_e, t) { this.pilotId = t.dataset.id; this.render(); },
  async edit(_e, t) {
    const kind = t.dataset.kind, all = get(kind), old = all.find(x => x.id === t.dataset.id) ?? {};
    const select = (n, l, opts, v) => `<div class="form-group"><label>${l}</label><select name="${n}">${opts.map(o => `<option ${o === v ? "selected" : ""}>${o}</option>`).join("")}</select></div>`;
    const extra = kind === "catalogo" ? select("tipo", "Tipo", TIPOS, old.tipo) + input("precio", "Precio", old.precio, "number")
      + select("moneda", "Se paga con", ["manna", "suministros"], old.moneda) + input("stock", "Stock (vacío = ilimitado)", old.id ? left(old) ?? "" : "") + image("img", old.img)
      : image("img", old.img) + (kind === "npcs" ? input("faccion", "Afiliación", old.faccion) : "") + (kind === "cementerio" ? input("mision", "Misión donde cayó", old.mision) : "");
    const r = await form("Editar", input("nombre", "Nombre", old.nombre) + extra + area("texto", kind === "cementerio" ? "Últimas palabras" : "Descripción", old.texto));
    if (!r?.nombre) return;
    if (kind === "catalogo") { r.precio = Math.max(0, num(r.precio)); r.stock = String(r.stock).trim() === "" ? "" : Math.max(0, num(r.stock)); r.vendidoBase = old.id ? sold(old.id) : 0; }
    const item = { rep: 0, ...old, ...r, id: old.id ?? foundry.utils.randomID() };
    await set(kind, old.id ? all.map(x => x.id === old.id ? item : x) : [...all, item]);
  },
  async remove(_e, t) {
    if (!await confirm("¿Borrar este elemento?")) return;
    await set(t.dataset.kind, get(t.dataset.kind).filter((x, n) => String(x.id ?? n) !== t.dataset.id));
  },
  async rep(_e, t) { await set("facciones", get("facciones").map(x => x.id === t.dataset.id ? { ...x, rep: num(x.rep) + num(t.dataset.d) } : x)); },
  async baseEdit() {
    const b = base();
    const r = await form("Movimiento (negativo resta)", ["manna", "deuda", "suministros", "repairs"].map(k => input(k, k, 0, "number")).join("")
      + input("vence", "Vencimiento del mes", b.vence) + input("motivo", "Motivo o aviso del banco"));
    if (!r) return;
    for (const k of ["manna", "deuda", "suministros", "repairs"]) b[k] += num(r[k]);
    b.deuda = Math.max(0, b.deuda);
    if (!b.deuda) b.atraso = 0;
    b.vence = r.vence;
    b.log = [entry(`${r.motivo} (manna ${num(r.manna)}, deuda ${num(r.deuda)})`), ...b.log].slice(0, 100);
    await set("base", b);
  },
  async pay() {
    const b = base(), n = Math.max(0, Math.min(b.manna, b.deuda));
    if (!n || !await confirm(`¿Pagar ${n} de la deuda con los fondos de la empresa?`)) return;
    b.manna -= n; b.deuda -= n;
    if (!b.deuda) b.atraso = 0;
    b.log = [entry(`Pago de deuda: ${n}`), ...b.log].slice(0, 100);
    await set("base", b);
  },
  async month() {
    const b = base();
    if (!await confirm(`¿Cerrar el mes ${b.mes}? Deuda pendiente: ${b.deuda}`)) return;
    b.log = [entry(`Cierre del mes ${b.mes}, deuda ${b.deuda}`), ...b.log].slice(0, 100);
    b.atraso = b.deuda ? b.atraso + 1 : 0; b.mes += 1; b.vence = "";
    await set("base", b);
  },
  async report(_e, t) {
    const m = get("misiones").find(x => x.id === t.dataset.id);
    const opts = ["Éxito", "Parcial", "Fracaso"].map(e => `<option ${e === m.estado ? "selected" : ""}>${e}</option>`).join("");
    const r = await form("Editar reporte", `<select name="estado">${opts}</select>${input("participantes", "Participantes", m.participantes)}${area("reporte", "Reporte", m.reporte)}`);
    if (r) await set("misiones", get("misiones").map(x => x.id === m.id ? { ...x, ...r } : x));
  },
  async give(_e, t) {
    const r = await form("Ajustar piloto (negativo resta)", input("n", "Manna", 0, "number") + input("s", "Suministros", 0, "number") + input("motivo", "Motivo"));
    if (r) await move(game.actors.get(t.dataset.id), num(r.n), `Ajuste: manna ${num(r.n)}, suministros ${num(r.s)}. ${r.motivo}`, num(r.s));
  },
  async grant() {
    if (!game.user.isGM) return;
    const opts = pilots().map(p => `<option value="${p.id}">${esc(p.system.callsign || p.name)}</option>`).join("");
    const r = await form("Entregar desde la base", `<div class="form-group"><label>Piloto</label><select name="id">${opts}</select></div>`
      + input("n", "Manna", 0, "number") + input("s", "Suministros", 0, "number") + input("motivo", "Motivo"));
    const p = r && game.actors.get(r.id);
    if (!p) return;
    const b = base(), n = Math.max(0, num(r.n)), s = Math.max(0, num(r.s));
    if (n > b.manna || s > b.suministros) return ui.notifications.warn("La base no tiene tanto.");
    const text = `Entrega de la base a ${p.system.callsign || p.name}: manna ${n}, suministros ${s}. ${r.motivo}`;
    b.manna -= n; b.suministros -= s;
    b.log = [entry(text), ...b.log].slice(0, 100);
    await set("base", b);
    await move(p, n, text, s);
  },
  async buy(_e, t) {
    if (this.busy) return;
    this.busy = true;
    try {
      const mine = pilots().filter(p => p.isOwner), p = mine.find(x => x.id === this.pilotId) ?? mine[0];
      const item = get("catalogo")[t.dataset.id];
      const cur = item.moneda === "suministros" ? "suministros" : "manna", cost = num(item.precio);
      if (!await confirm(`¿Comprar ${item.nombre} por ${cost} ${cur}?`)) return;
      if (left(item) === 0) return ui.notifications.warn("Agotado.");
      if (acc(p)[cur] >= cost) await move(p, cur === "manna" ? -cost : 0, `Compra: ${item.nombre} (-${cost} ${cur})`, cur === "suministros" ? -cost : 0, { compras: { ...acc(p).compras, [item.id]: num(acc(p).compras?.[item.id]) + 1 } });
    } finally { this.busy = false; }
  },
  async join(_e, t) {
    const p = pilots().find(x => x.isOwner && x.id === game.user.character?.id) ?? pilots().find(x => x.isOwner);
    if (!p) return ui.notifications.warn("No tenés un piloto asignado.");
    const on = game.user.flags?.[ID]?.anotado?.[t.dataset.id];
    await game.user.update({ [`flags.${ID}.anotado.${t.dataset.id}`]: on ? "" : p.id });
    this.render();
  },
  async finish(_e, t) {
    const m = get("misiones").find(x => x.id === t.dataset.id), joined = signed(m.id);
    const checks = pilots().map(p => `<label style="display:block"><input type="checkbox" name="p_${p.id}" ${joined.includes(p) ? "checked" : ""}> ${esc(p.system.callsign || p.name)}</label>`).join("");
    const r = await form("Cerrar misión y pagar", `<select name="estado"><option>Éxito</option><option>Parcial</option><option>Fracaso</option></select>${checks}
      ${input("manna", "Manna para cada piloto", num(m.manna), "number")}${input("suministros", "Suministros para la base", num(m.suministros), "number")}
      ${input("repairs", "Repairs para la base", num(m.repairs), "number")}${area("reporte", "Reporte", "")}`);
    if (!r || get("misiones").find(x => x.id === m.id).cerrada) return;
    const who = pilots().filter(p => r[`p_${p.id}`]);
    await set("misiones", get("misiones").map(x => x.id === m.id ? { ...x, cerrada: true, estado: r.estado, reporte: r.reporte,
      participantes: who.map(p => p.system.callsign || p.name).join(", ") } : x));
    for (const p of who) await move(p, num(r.manna), `Misión ${m.nombre}: ${num(r.manna)}`, 0, { historial: [...(acc(p).historial ?? []), { mision: m.nombre, estado: r.estado, manna: num(r.manna) }] });
    const b = base();
    b.suministros += num(r.suministros); b.repairs += num(r.repairs);
    await set("base", b);
  }
};

const TIPOS = ["Exótico", "Licencia", "Reserva", "Otros"];

function scans() {
  const inside = f => f ? (f.name === "SCAN Database" || inside(f.folder)) : false;
  return game.journal.filter(j => inside(j.folder) && j.testUserPermission(game.user, "LIMITED")).map(j => {
    const f = j.flags?.["lancer-automations"]?.scan;
    const nombre = j.name.replace(/^SCAN:\s*\d+\s*-\s*/i, "");
    return { id: j.id, nombre, img: f?.actorImg ?? game.actors.getName(nombre)?.img, scan: true };
  });
}

function npcBoard(gm) {
  const groups = get("npcGrupos"), pos = get("npcPos");
  const all = [...scans(), ...get("npcs")];
  const tile = x => `<div class="npc" data-npc="${x.id}" draggable="${gm}">
    <button type="button" ${x.scan ? `data-action="scan" data-id="${x.id}"` : ""}>${x.img ? `<img src="${esc(x.img)}" alt="">` : ""}<b>${esc(x.nombre)}</b></button>
    ${!x.scan ? `<p class="pre">${esc(x.texto)}</p>` + (gm ? btn("edit", "Editar", x.id, 'data-kind="npcs"') + btn("remove", "Borrar", x.id, 'data-kind="npcs"') : "") : ""}</div>`;
  const box = (id, name) => {
    const items = all.filter(x => (groups.some(g => g.id === pos[x.id]) ? pos[x.id] : "") === id).map(tile).join("");
    return `<fieldset class="box" data-box="${id}"><legend>${esc(name)}</legend>${gm && id ? btn("box", "Renombrar", id) + btn("unbox", "Borrar cuadro", id) : ""}<div>${items}</div></fieldset>`;
  };
  return `${gm ? btn("box", "Nuevo cuadro") + btn("edit", "Agregar NPC manual", "", 'data-kind="npcs"') : ""}${groups.map(g => box(g.id, g.nombre)).join("")}${box("", "Sin clasificar")}`;
}

const refActor = r => {
  if (r?.value?.documentName === "Actor") return r.value;
  const id = typeof r === "string" ? r : r?.id;
  return id ? game.actors.get(id.split(".").pop()) : null;
};

function mechCard(p) {
  const m = refActor(p.system.active_mech) ?? game.actors.find(a => a.type === "mech" && refActor(a.system.pilot)?.id === p.id);
  if (!m) return "";
  const f = m.system.loadout?.frame?.value;
  const lic = f && p.items.find(i => i.type === "license" && (i.system.key === f.system.license || f.name.toLowerCase().includes(i.name.toLowerCase())));
  const bar = (l, v) => `<span>${l}: ${v?.value ?? "?"}/${v?.max ?? "?"}</span>`;
  return `<button type="button" class="card" data-action="sheet" data-id="${m.id}"><img src="${esc(m.img)}" alt=""><b>${esc(m.name)}</b>
    <span>${esc(f ? `${f.system.manufacturer ?? ""} ${f.name}` : "Sin frame")}</span><span>Licencia: ${lic ? `${esc(lic.name)} ${lic.system.curr_rank ?? ""}` : "—"}</span>
    ${bar("Repairs", m.system.repairs)}${bar("Estructura", m.system.structure)}${bar("Estrés", m.system.stress)}</button>`;
}

export function hangar(app, pilotCards) {
  const v = app.pin ?? "pilots";
  const face = (html, view, on) => html.replace('class="card"', `class="card${on ? "" : " off"}" data-view="${view}"`);
  const cards = pilotCards.map(([p, card]) => {
    const mech = mechCard(p);
    const tools = `<div>${btn("history", "Historial", p.id)}${game.user.isGM ? btn("bury", "Enviar al cementerio", p.id) : ""}</div>`;
    return `<div class="pc">` + (mech ? `<div class="flip">${face(card, "pilots", v === "pilots")}${face(mech, "mechs", v === "mechs")}</div>` : `<div>${card}</div>`) + tools + `</div>`;
  }).join("");
  return `<div class="toggle">${btn("view", "Pilotos", "pilots", app.pin === "pilots" ? 'class="on"' : "")}${btn("view", "Mechas", "mechs", app.pin === "mechs" ? 'class="on"' : "")}</div>
    <div class="pilots">${cards || "<p>Todavía no hay pilotos con un jugador como dueño.</p>"}</div>`;
}

export function wire(app, root) {
  clearInterval(app.timer);
  const grid = root.querySelector(".pilots");
  let tick = 0;
  if (grid && !app.pin) app.timer = setInterval(() => {
    if (!grid.isConnected) return clearInterval(app.timer);
    tick++;
    // Cada ficha cambia cada 8 s, con 1 s de desfase respecto de la anterior.
    grid.querySelectorAll(".flip").forEach((card, i) => {
      if ((tick + i) % 8 || card.matches(":hover")) return;
      for (const face of card.children) face.classList.toggle("off");
    });
  }, 1000);
  app.open ??= new Set();
  for (const d of root.querySelectorAll("details[data-open]")) d.addEventListener("toggle", () => app.open[d.open ? "add" : "delete"](d.dataset.open));
  if (!game.user.isGM) return;
  for (const el of root.querySelectorAll(".npc")) el.addEventListener("dragstart", e => e.dataTransfer.setData("text/plain", el.dataset.npc));
  for (const el of root.querySelectorAll(".box")) {
    el.addEventListener("dragover", e => e.preventDefault());
    el.addEventListener("drop", async e => {
      e.preventDefault(); e.stopPropagation();
      const id = e.dataTransfer.getData("text/plain");
      if (root.querySelector(`[data-npc="${CSS.escape(id)}"]`)) await set("npcPos", { ...get("npcPos"), [id]: el.dataset.box });
    });
  }
}

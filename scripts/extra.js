const ID = "compcon-watcher";
const { DialogV2 } = foundry.applications.api;
const esc = s => foundry.utils.escapeHTML(String(s ?? ""));
const get = k => game.settings.get(ID, k);
const set = (k, v) => game.settings.set(ID, k, v);
const num = v => Number(v) || 0;
const acc = p => ({ manna: 0, suministros: 0, log: [], ...p.flags?.[ID] });
const pilots = () => game.actors.filter(a => a.type === "pilot" && a.hasPlayerOwner);
const base = () => ({ manna: 0, suministros: 0, repairs: 0, deuda: 0, mes: 1, atraso: 0, vence: "", log: [], ...get("base") });
const entry = text => `${new Date().toLocaleDateString()} ${game.user.name}: ${text}`;
const move = (p, delta, text) => { const d = acc(p); return p.update({ [`flags.${ID}`]: { ...d, manna: d.manna + delta, log: [entry(text), ...d.log].slice(0, 100) } }); };
const btn = (action, label, id = "", extra = "") => `<button type="button" data-action="${action}" data-id="${id}" ${extra}>${label}</button>`;
const input = (n, l, v = "", type = "text") => `<div class="form-group"><label>${l}</label><input type="${type}" name="${n}" value="${esc(v)}"></div>`;
const area = (n, l, v) => `<div class="form-group"><label>${l}</label><textarea name="${n}" rows="5">${esc(v)}</textarea></div>`;
const image = (n, v) => `<div class="form-group"><label>Imagen</label><file-picker name="${n}" type="image" value="${esc(v)}"></file-picker></div>`;
const form = (title, content) => DialogV2.prompt({ window: { title }, position: { width: 480 }, content, rejectClose: false,
  ok: { label: "Guardar", callback: (_e, b) => new foundry.applications.ux.FormDataExtended(b.form).object } });
const confirm = text => DialogV2.confirm({ window: { title: "Confirmar" }, content: `<p>${esc(text)}</p>`, rejectClose: false });

export const settings = [["facciones", Array, []], ["npcs", Array, []], ["base", Object, {}], ["catalogo", Array, []]];
export const tabs = [["facciones", "squad", "Facciones"], ["npcs", "npc", "NPCs"], ["base", "mech", "Base"], ["tienda", "license", "Misterioso"], ["logs", "events", "Logs"]];
export const signed = id => game.users.filter(u => u.flags?.[ID]?.anotado?.[id]).map(u => game.actors.get(u.flags[ID].anotado[id])).filter(Boolean);

export function section(tab, app) {
  const gm = game.user.isGM;
  const card = (kind, x, more) => `<article>${x.img ? `<img src="${esc(x.img)}" alt="">` : ""}<h3>${esc(x.nombre)}</h3>${more}<p class="pre">${esc(x.texto)}</p>
    ${gm ? btn("edit", "Editar", x.id, `data-kind="${kind}"`) + btn("remove", "Borrar", x.id, `data-kind="${kind}"`) : ""}</article>`;
  if (tab === "facciones" || tab === "npcs") {
    const cards = get(tab).map(x => card(tab, x, tab === "npcs" ? `<p><b>${esc(x.faccion)}</b></p>`
      : `<p>Reputación: <b>${x.rep > 0 ? "+" : ""}${num(x.rep)}</b> ${gm ? btn("rep", "−", x.id, 'data-d="-1"') + btn("rep", "+", x.id, 'data-d="1"') : ""}</p>`)).join("");
    return `${gm ? btn("edit", "Agregar", "", `data-kind="${tab}"`) : ""}<div class="cards">${cards}</div>`;
  }
  if (tab === "base") {
    const b = base();
    const stats = [["Fondos", b.manna], ["Deuda", b.deuda], ["Falta cubrir", Math.max(0, b.deuda - b.manna)], ["Suministros", b.suministros], ["Repairs", b.repairs]]
      .map(([l, v]) => `<article><small>${l}</small><h3>${v}</h3></article>`).join("");
    return `<h2>Mes fiscal ${b.mes} ${esc(b.vence)}</h2>${b.atraso ? `<p class="bank">Perseguidos por los bancos (${b.atraso} ${b.atraso > 1 ? "meses" : "mes"})</p>` : ""}
      <div class="cards">${stats}</div>${gm ? btn("baseEdit", "Movimiento") + btn("pay", "Pagar deuda") + btn("month", "Cerrar mes") : ""}
      <ul>${b.log.map(l => `<li>${esc(l)}</li>`).join("")}</ul>`;
  }
  if (tab === "tienda") {
    const mine = pilots().filter(p => p.isOwner);
    const p = mine.find(x => x.id === app.pilotId) ?? mine[0];
    const items = get("catalogo").map((i, n) => `<article><h3>${esc(i.nombre)}</h3><p class="pre">${esc(i.texto)}</p><p>${num(i.precio)} manna</p>
      ${p ? btn("buy", "Comprar", n, acc(p).manna < i.precio ? "disabled" : "") : ""}${gm ? btn("remove", "Borrar", i.id ?? n, 'data-kind="catalogo"') : ""}</article>`).join("");
    return `<h2>El hombre misterioso</h2>${p ? `<p>${mine.map(x => btn("choose", esc(x.system.callsign || x.name), x.id, x === p ? 'class="on"' : "")).join("")}</p>
      <h3>Manna: ${acc(p).manna}</h3>${gm ? btn("give", "Ajustar manna", p.id) : ""}` : "<p>No tenés un piloto asignado.</p>"}
      ${gm ? btn("edit", "Agregar producto", "", 'data-kind="catalogo"') : ""}<div class="cards">${items}</div>
      <ul>${(p ? acc(p).log : []).map(l => `<li>${esc(l)}</li>`).join("")}</ul>`;
  }
  return get("misiones").filter(m => m.cerrada).reverse().map(m => `<article><h3>${esc(m.nombre)} (${esc(m.estado)})</h3>
    <p><b>Participaron:</b> ${esc(m.participantes)}</p><p class="pre">${esc(m.reporte)}</p>${gm ? btn("report", "Editar reporte", m.id) : ""}</article>`).join("") || "<p>Todavía no hay reportes.</p>";
}

export const actions = {
  choose(_e, t) { this.pilotId = t.dataset.id; this.render(); },
  async edit(_e, t) {
    const kind = t.dataset.kind, all = get(kind), old = all.find(x => x.id === t.dataset.id) ?? {};
    const extra = kind === "catalogo" ? input("precio", "Precio en manna", old.precio, "number")
      : image("img", old.img) + (kind === "npcs" ? input("faccion", "Afiliación", old.faccion) : "");
    const r = await form("Editar", input("nombre", "Nombre", old.nombre) + extra + area("texto", "Descripción", old.texto));
    if (!r?.nombre) return;
    if (kind === "catalogo") r.precio = Math.max(0, num(r.precio));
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
    const r = await form("Ajustar manna", input("n", "Cantidad (negativo resta)", 0, "number") + input("motivo", "Motivo"));
    if (r) await move(game.actors.get(t.dataset.id), num(r.n), `Ajuste ${num(r.n)}. ${r.motivo}`);
  },
  async buy(_e, t) {
    if (this.busy) return;
    this.busy = true;
    try {
      const mine = pilots().filter(p => p.isOwner), p = mine.find(x => x.id === this.pilotId) ?? mine[0];
      const item = get("catalogo")[t.dataset.id];
      if (!await confirm(`¿Comprar ${item.nombre} por ${item.precio} manna?`)) return;
      if (acc(p).manna >= item.precio) await move(p, -item.precio, `Compra: ${item.nombre} (-${item.precio})`);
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
    for (const p of who) await move(p, num(r.manna), `Misión ${m.nombre}: ${num(r.manna)}`);
    const b = base();
    b.suministros += num(r.suministros); b.repairs += num(r.repairs);
    await set("base", b);
  }
};

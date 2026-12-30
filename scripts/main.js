import { settings as extraSettings, acc, pilots, hangar, wire, tabs, section, actions, signed } from "./extra.js";
const ID = "compcon-watcher";
const { ApplicationV2, DialogV2 } = foundry.applications.api;
const esc = s => foundry.utils.escapeHTML(String(s ?? ""));
const DEF = { principal: "#7dbbbb", fondo: "#0c090b", texto: "#e8efef", logo: "",
  nombre: "Armant Underdog", subtitulo: "Mercenary Company", planeta: "Heiligtum-6 'Deep Blue'",
  anio: "5017u", titulo: "#000000", fuenteTitulo: "", fuenteTexto: "", planetaImg: "", contrato: "Contract work // Sierra-Whiskey-Alpha-Golf", sistema: "Heiligtum", gate: "Rào Cỏ", ring: "Annamite", reservas: "", relojes: "" };
const cfg = () => ({ ...DEF, ...game.settings.get(ID, "config") });
const missions = () => game.settings.get(ID, "misiones");
const DIFICULTADES = ["I. Paseo por el parque", "II. Flecha de Trueno", "III. Flor de Hierro", "IV. Lobo de Acero", "V. Cuervo Sangriento"];
const fonts = () => [...new Set([...Object.keys(CONFIG.fontDefinitions), ...Object.keys(game.settings.get("core", "fonts"))])].sort();
const PREMIOS = [["manna", "Manna"], ["suministros", "Suministros"], ["repairs", "Repairs"]];
const reward = m => [...PREMIOS.filter(([k]) => Number(m[k]) > 0).map(([k, l]) => `${Number(m[k])} ${l.toLowerCase()}`),
  m.mejora, m.recompensa].filter(Boolean).join(", ") || "Sin definir";
const ESTADOS = ["Disponible", "En curso", "Éxito", "Parcial", "Fracaso"];

async function form(title, content) {
  return DialogV2.prompt({ classes: ["compcon-watcher-dlg"], window: { title }, position: { width: 500 }, content, rejectClose: false,
    ok: { label: "Guardar", callback: (_e, b) => new foundry.applications.ux.FormDataExtended(b.form).object } });
}
const field = (label, html) => `<div class="form-group"><label>${label}</label>${html}</div>`;
const input = (n, l, v, type = "text") => field(l, `<input type="${type}" name="${n}" value="${esc(v)}">`);
const area = (n, l, v) => field(l, `<textarea name="${n}" rows="5">${esc(v)}</textarea>`);

const planet = src => /\.(webm|mp4|ogv)(\?.*)?$/i.test(src)
  ? `<video class="planet" src="${esc(src)}" autoplay loop muted playsinline></video>`
  : `<img class="planet" src="${esc(src)}" alt="">`;

class Briefing extends ApplicationV2 {
  static DEFAULT_OPTIONS = {
    id: ID, classes: [ID], window: { title: "Briefing", resizable: true },
    position: { width: Math.min(1600, window.innerWidth - 80), height: Math.min(900, window.innerHeight - 60) },
    actions: { ...actions, seccion: this.#tab, pick: this.#pick, mission: this.#mission, config: this.#config,
      export: this.#export, import: this.#import, sheet: this.#sheet }
  };
  tab = "estado";
  selected = null;

  async _renderHTML() {
    const c = cfg(), gm = game.user.isGM;
    const list = [...missions()].reverse();
    const m = list.find(x => x.id === this.selected) ?? list[0];
    const nav = [["estado", "orbital", "Briefing general"], ["pilotos", "pilot", "Pilots"], ...tabs]
      .map(([id, icon, label]) => `<button type="button" data-action="seccion" data-tab="${id}" class="${this.tab === id ? "on" : ""}"><img src="modules/${ID}/assets/${icon}.svg" alt="">${label}</button>`).join("");
    const panel = (title, body, cls = "") => `<section class="${cls}"><h2>${title}</h2><div>${body}</div></section>`;
    let body;
    if (this.tab === "pilotos") {
      const cards = pilots().map(a => [a,
        `<button type="button" class="card" data-action="sheet" data-id="${a.id}"><img src="${esc(a.img)}" alt=""><b>${esc(a.system.callsign || a.name)}</b><span>${esc(a.name)}</span><span>LL ${a.system.level}</span><span>Manna: ${acc(a).manna}</span><span>Suministros: ${acc(a).suministros}</span></button>`]);
      body = hangar(this, cards);
    } else if (this.tab !== "estado") {
      body = section(this.tab, this);
    } else {
      const log = list.map(x => `<button type="button" class="row ${x === m ? "on" : ""}" data-action="pick" data-id="${x.id}"><b>${esc(x.nombre)}</b><span>${esc(x.estado)}</span></button>`).join("");
      const current = m ? `<h3>${esc(m.nombre)}</h3><p><b>Contratista:</b> ${esc(m.contratista || "Sin definir")}<br><b>Dificultad:</b> ${esc(m.dificultad || "Sin definir")}</p><p class="pre">${esc(m.texto)}</p><p><b>Recompensa:</b> ${esc(reward(m))}</p>
        <p><b>Anotados:</b> ${esc(signed(m.id).map(p => p.system.callsign || p.name).join(", ") || "nadie")}</p>
        ${!m.cerrada ? `<button type="button" data-action="join" data-id="${m.id}">${game.user.flags?.[ID]?.anotado?.[m.id] ? "Bajarme" : "Anotarme"}</button>` : ""}
        ${gm ? `<button type="button" data-action="mission" data-id="${m.id}">Editar misión</button><button type="button" data-action="remove" data-kind="misiones" data-id="${m.id}">Borrar misión</button>${!m.cerrada ? `<button type="button" data-action="finish" data-id="${m.id}">Cerrar y pagar</button>` : ""}` : ""}` : "<p>No hay misiones cargadas.</p>";
      body = `<div class="status">${panel("Mission log", log + (gm ? `<button type="button" data-action="mission">Nueva misión</button>` : ""))}
        ${panel("Current assignment", current)}</div>`;
    }
    const info = [["Deployment info", c.planeta], ["Year", c.anio], ["System", c.sistema], ["Gate", c.gate], ["Ring", c.ring]]
      .map(([l, v]) => `<span><small>${l}</small>${esc(v)}</span>`).join("");
    return `<div class="root" style="--p:${esc(c.principal)};--bg:${esc(c.fondo)};--t:${esc(c.texto)};--tt:${esc(c.titulo)};${c.fuenteTitulo ? `--ft:'${esc(c.fuenteTitulo)}';` : ""}${c.fuenteTexto ? `--fb:'${esc(c.fuenteTexto)}';` : ""}">
      <header>${c.logo ? `<img src="${esc(c.logo)}" alt="">` : `<i class="fa-solid fa-shield-halved"></i>`}
      <div><h1>${esc(c.nombre)} <em>${esc(c.subtitulo)}</em></h1><h4>${esc(c.contrato)}</h4></div>${planet(c.planetaImg || `modules/${ID}/assets/planet.webm`)}<div class="info">${info}</div></header>
      <canvas></canvas>
      <nav>${nav}</nav>
      <main>${body}</main></div>`;
  }
  async _onRender() {
    const close = this.element.querySelector('.window-header [data-action="close"]');
    if (!game.user.isGM || this.element.querySelector('.window-header [data-action="config"]')) return;
    for (const [action, icon, label] of [["config", "fa-gear", "Ajustes"], ["export", "fa-download", "Exportar"], ["import", "fa-upload", "Importar"]])
      close.insertAdjacentHTML("beforebegin", `<button type="button" class="header-control icon fa-solid ${icon}" data-action="${action}" data-tooltip="${label}" aria-label="${label}"></button>`);
  }
  _replaceHTML(html, content) {
    content.innerHTML = html;
    globe(content.querySelector("canvas"), cfg().principal);
    wire(this, content);
  }

  static #tab(_e, t) { this.tab = t.dataset.tab; this.render(); }
  static #pick(_e, t) { this.selected = t.dataset.id; this.render(); }
  static #sheet(_e, t) {
    const a = game.actors.get(t.dataset.id);
    if (a.testUserPermission(game.user, "OBSERVER")) a.sheet.render(true);
  }
  static async #mission(_e, t) {
    const all = missions(), old = all.find(x => x.id === t.dataset.id) ?? {};
    const opts = ESTADOS.map(s => `<option ${s === old.estado ? "selected" : ""}>${s}</option>`).join("");
    const levels = DIFICULTADES.map(d => `<option ${d === old.dificultad ? "selected" : ""}>${d}</option>`).join("");
    const r = await form("Misión", input("nombre", "Nombre", old.nombre) + field("Estado", `<select name="estado">${opts}</select>`)
      + input("contratista", "Contratista", old.contratista) + field("Dificultad", `<select name="dificultad">${levels}</select>`)
      + area("texto", "Resumen y objetivos", old.texto) + "<h3>Recompensas</h3>"
      + PREMIOS.map(([k, l]) => input(k, l, old[k] ?? 0, "number")).join("")
      + input("mejora", "Mejora especial (opcional, ej. un talento o licencia)", old.mejora)
      + input("recompensa", "Otra recompensa", old.recompensa));
    if (!r?.nombre) return;
    const item = { ...old, ...r, id: old.id ?? foundry.utils.randomID() };
    await game.settings.set(ID, "misiones", old.id ? all.map(x => x.id === old.id ? item : x) : [...all, item]);
  }
  static async #config() {
    const c = cfg();
    const pickFont = (n, l) => field(l, `<select name="${n}"><option value="">Por defecto</option>${fonts().map(f => `<option ${f === c[n] ? "selected" : ""}>${esc(f)}</option>`).join("")}</select>`);
    const texts = [["contrato", "Línea bajo el nombre"], ["nombre", "Empresa"], ["subtitulo", "Subtítulo"], ["planeta", "Planeta"], ["anio", "Año"], ["sistema", "Sistema"], ["gate", "Gate"], ["ring", "Ring"]];
    const r = await form("Ajustes del briefing",
      input("principal", "Color principal", c.principal, "color") + input("fondo", "Color de fondo", c.fondo, "color") + input("texto", "Color de texto", c.texto, "color")
      + input("titulo", "Color de los títulos (izquierda)", c.titulo, "color") + pickFont("fuenteTitulo", "Tipografía de títulos") + pickFont("fuenteTexto", "Tipografía de texto")
      + field("Planeta (imagen o video)", `<file-picker name="planetaImg" type="imagevideo" value="${esc(c.planetaImg)}"></file-picker>`)
      + field("Logo", `<file-picker name="logo" type="image" value="${esc(c.logo)}"></file-picker>`)
      + texts.map(([n, l]) => input(n, l, c[n])).join(""));
    if (r) await game.settings.set(ID, "config", r);
  }
  static #export() {
    const d = { config: cfg(), misiones: missions() };
    for (const [k] of extraSettings) d[k] = game.settings.get(ID, k);
    d.pilotos = game.actors.filter(x => x.type === "pilot" && x.flags?.[ID]).map(x => ({ id: x.id, cuentas: x.flags[ID] }));
    foundry.utils.saveDataToFile(JSON.stringify(d, null, 2), "application/json", "briefing.json");
  }
  static async #import() {
    const r = await form("Importar (reemplaza lo actual)", area("json", "Contenido de briefing.json", ""));
    if (!r) return;
    let d;
    try { d = JSON.parse(r.json); if (!d.config || !Array.isArray(d.misiones)) throw new Error(); }
    catch { return ui.notifications.error("Ese texto no es una exportación válida."); }
    await game.settings.set(ID, "config", d.config);
    await game.settings.set(ID, "misiones", d.misiones);
    for (const [k] of extraSettings) if (d[k]) await game.settings.set(ID, k, d[k]);
    for (const x of d.pilotos ?? []) await game.actors.get(x.id)?.update({ [`flags.${ID}`]: x.cuentas });
  }
}

// Esfera de alambre giratoria del fondo; se detiene sola al redibujar o cerrar.
function globe(canvas, color) {
  const g = canvas.getContext("2d");
  const draw = time => {
    if (!canvas.isConnected) return;
    const w = canvas.width = canvas.clientWidth, h = canvas.height = canvas.clientHeight;
    const R = h * 0.75, spin = time / 9000;
    const point = (lat, lon) => {
      const x = Math.cos(lat) * Math.sin(lon + spin), z = Math.cos(lat) * Math.cos(lon + spin), y = Math.sin(lat);
      return [w * 0.72 + R * x, h * 0.55 + R * (y * 0.92 - z * 0.39)];
    };
    const line = f => { g.beginPath(); for (let i = 0; i <= 48; i++) g.lineTo(...f(i / 48)); g.stroke(); };
    g.strokeStyle = color; g.globalAlpha = 0.18;
    for (let k = 1; k < 10; k++) line(t => point(-Math.PI / 2 + k * Math.PI / 10, t * 2 * Math.PI));
    for (let k = 0; k < 16; k++) line(t => point(-Math.PI / 2 + t * Math.PI, k * Math.PI / 8));
    requestAnimationFrame(draw);
  };
  requestAnimationFrame(draw);
}

let app;
const open = () => (app ??= new Briefing()).render({ force: true });
const refresh = () => { if (app?.rendered) app.render(); };
Hooks.once("init", () => {
  for (const [key, type, def] of [["config", Object, {}], ["misiones", Array, []], ...extraSettings])
    game.settings.register(ID, key, { scope: "world", config: false, type, default: def, onChange: refresh });
});
Hooks.on("updateActor", refresh);
for (const h of ["createJournalEntry", "updateJournalEntry", "deleteJournalEntry", "updateItem"]) Hooks.on(h, refresh);
  Hooks.on("updateUser", refresh);
Hooks.on("renderSceneControls", () => {
  const menu = document.querySelector("#scene-controls-layers");
  if (!menu || menu.querySelector(`.${ID}-open`)) return;
  const li = document.createElement("li");
  li.innerHTML = `<button type="button" class="control ui-control icon fa-solid fa-satellite-dish ${ID}-open" data-tooltip="Briefing" aria-label="Briefing"></button>`;
  li.firstChild.addEventListener("click", open);
  menu.append(li);
});

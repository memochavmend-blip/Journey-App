// Arnés de pruebas de Denha: monta index.html en jsdom con fecha, estado y red controlados.
// Uso: cd tests && npm install && npm test
const { JSDOM, VirtualConsole } = require("jsdom");
const fs = require("fs");
const path = require("path");

const RAIZ = path.join(__dirname, "..");
const HTML = fs.readFileSync(process.env.DENHA_HTML || path.join(RAIZ, "index.html"), "utf8");

/* fetch falso que sirve los archivos del repo (cartas/, pasos/) con un retraso, como la red.
   `red: false` simula estar sin conexión. */
function fetchFalso(w, { retraso = 120, red = true, llamadas = [] } = {}) {
  return (url) => new w.Promise((res, rej) => {
    const rel = String(url).replace(/^https?:\/\/[^/]+\//, "").split("?")[0];
    llamadas.push(rel);
    setTimeout(() => {
      if (!red) return rej(new w.TypeError("sin red"));
      const f = path.join(RAIZ, rel);
      if (!f.startsWith(RAIZ) || !fs.existsSync(f)) return res({ ok: false, status: 404, json: async () => null, text: async () => "" });
      const txt = fs.readFileSync(f, "utf8");
      res({ ok: true, status: 200, json: async () => JSON.parse(txt), text: async () => txt });
    }, retraso);
  });
}

function montar({ fecha = null, hora = null, estado = null, retraso = 120, red = true, zona = "America/Mexico_City", espera = 400 } = {}) {
  if (!fecha) fecha = [2026, 11, 1, hora == null ? 9 : hora, 0];
  return new Promise((resolver) => {
    const errores = [];
    const llamadas = [];
    const vc = new VirtualConsole();
    vc.on("jsdomError", (e) => { const m = String((e && (e.message || e)) || ""); if (!/Not implemented|scrollTo|scrollIntoView|HTMLMediaElement/.test(m)) errores.push(m); });
    vc.on("error", (e) => errores.push("console.error " + String(e)));
    const dom = new JSDOM(HTML, {
      runScripts: "dangerously", pretendToBeVisual: true, url: "https://denha.test/", virtualConsole: vc,
      beforeParse(w) {
        // Reloj fijo que avanza en tiempo real desde `fecha`
        const RD = w.Date, base = new RD(...fecha).getTime(), t0 = RD.now();
        class FD extends RD { constructor(...a) { if (a.length) super(...a); else super(base + (RD.now() - t0)); } static now() { return base + (RD.now() - t0); } }
        w.Date = FD;
        // Zona horaria del sistema (decide el país de las fiestas)
        const DTF = w.Intl.DateTimeFormat;
        w.Intl.DateTimeFormat = function (...a) { const o = new DTF(...a); const r = o.resolvedOptions.bind(o); o.resolvedOptions = () => Object.assign(r(), { timeZone: zona }); return o; };
        w.matchMedia = (q) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
        w.AudioContext = undefined; w.webkitAudioContext = undefined;
        w.requestAnimationFrame = (f) => setTimeout(() => f(Date.now()), 16);
        w.cancelAnimationFrame = (i) => clearTimeout(i);
        w.Element.prototype.scrollTo = function () {}; w.Element.prototype.scrollIntoView = function () {}; w.scrollTo = function () {};
        w.HTMLMediaElement.prototype.play = function () { return w.Promise.resolve(); };
        w.HTMLMediaElement.prototype.pause = function () {};
        w.fetch = fetchFalso(w, { retraso, red, llamadas });
        if (estado) w.localStorage.setItem("practica:estado:v1", JSON.stringify(estado));
      },
    });
    setTimeout(() => resolver({ dom, w: dom.window, d: dom.window.document, errores, llamadas }), espera);
  });
}

// Estado de alguien que ya terminó el alta
function est(ajustes = {}, perfil = {}, extra = {}) {
  return Object.assign({
    v: 2,
    ajustes: Object.assign({ idioma: "es", idiomaElegido: true, onboarded: true, voz: false, pad: false, ambienteApp: false }, ajustes),
    perfil: Object.assign({ hecho: true, tono: "mezcla", categorias: [], cultivar: [], sub: {}, dirige: "" }, perfil),
    registro: {},
  }, extra);
}

const espera = (ms) => new Promise((r) => setTimeout(r, ms));
let fallos = 0;
const ok = (c, m) => { console.log((c ? "  ✓ " : "  ✗ ") + m); if (!c) fallos++; };
const fin = () => { console.log(fallos ? fallos + " FALLOS" : "TODO OK"); process.exit(fallos ? 1 : 0); };

module.exports = { montar, est, espera, ok, fin, RAIZ };

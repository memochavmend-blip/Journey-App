// v9.3: arreglos de la auditoría de noviembre (carta del día, «Ahora mismo», caché, idiomas, accesibilidad, contenido).
const fs = require("fs");
const path = require("path");
const { montar, est, espera, ok, fin, RAIZ } = require("./arnes.js");

const desdeBib = (w, id) => !w.eval("CARTAS.some(c => c.id === " + JSON.stringify(id) + ")");

(async () => {
  // ── H1 · La biblioteca llega: una persona católica en México abre la app un día a la vez ──
  {
    let estado = est({ idioma: "es" }, { tono: "cristiano", catolico: true });
    const dias = [];
    for (let d = 1; d <= 14; d++) dias.push([2026, 11, d, 9, 0]);
    const entregas = {};
    for (const f of dias) {
      const { w, errores } = await montar({ fecha: f, estado, espera: 700 });
      const iso = `2026-12-${String(f[2]).padStart(2, "0")}`;
      const id = w.eval(`(E.registro.cartas && E.registro.cartas.entregadas || {})["${iso}"] || ""`);
      entregas[iso] = { id, bib: id ? desdeBib(w, id) : false };
      if (errores.length) ok(false, "sin errores " + iso + ": " + errores.slice(0, 2).join(" | "));
      estado = JSON.parse(w.localStorage.getItem("practica:estado:v1"));
      w.close();
    }
    const deBib = Object.values(entregas).filter(x => x.bib).length;
    ok(Object.values(entregas).every(x => x.id), "cada día hay carta entregada");
    ok(deBib >= 10, `la biblioteca sí llega: ${deBib} de 14 cartas vienen de ella`);
    ok(entregas["2026-12-08"].id === "f-k-inmaculada", "8 de diciembre: la Inmaculada (" + entregas["2026-12-08"].id + ")");
    ok(entregas["2026-12-12"].id === "f-k-patrona", "12 de diciembre: Guadalupe (" + entregas["2026-12-12"].id + ")");
  }
  // Sin red ni biblioteca: igual hay carta (de las de adentro), a más tardar a los 6 s
  {
    const { w } = await montar({ fecha: [2026, 11, 3, 9, 0], estado: est({ idioma: "es" }, { tono: "espiritual" }), red: false, espera: 700 });
    const id = w.eval(`(E.registro.cartas && E.registro.cartas.entregadas || {})["2026-12-03"] || ""`);
    ok(!!id, "sin conexión también hay carta: " + id);
    w.close();
  }
  // La carta de hoy, si vino de la biblioteca, no se cambia por otra mientras la biblioteca vuelve a cargar
  {
    const st = est({ idioma: "es" }, { tono: "cristiano", catolico: true }, { registro: { cartas: { entregadas: { "2026-12-12": "f-k-patrona" }, leidas: {}, guardadas: [], semilla: 7 } } });
    const { w } = await montar({ fecha: [2026, 11, 12, 10, 0], estado: st, retraso: 900, espera: 300 });
    ok(w.eval(`E.registro.cartas.entregadas["2026-12-12"]`) === "f-k-patrona", "antes de que llegue la biblioteca no se reemplaza la de hoy");
    await espera(900);
    ok(w.eval(`E.registro.cartas.entregadas["2026-12-12"]`) === "f-k-patrona", "y sigue siendo la misma cuando llega");
    w.close();
  }

  // ── H2 · La primera carta respeta la tradición elegida en el alta ──
  for (const [trad, voz] of [["espiritual", "universal"], ["budista", "budista"], ["cristiano", "cristiano"]]) {
    const { w } = await montar({ fecha: [2026, 11, 2, 9, 0], estado: null, espera: 700 });
    // El alta, como la hace una persona: idioma ya detectado, elige tradición y termina
    w.eval(`E.ajustes.idioma = "es"; E.ajustes.idiomaElegido = true; render();`);
    ok(!w.eval(`Object.keys((E.registro.cartas && E.registro.cartas.entregadas) || {}).length`), `[${trad}] durante el alta no se fija ninguna carta`);
    w.eval(`elegirTrad("${trad}"); E.perfil.tradElegida = true; aplicarTradicionPerfil(); terminarOnb();`);
    await espera(300);
    const id = w.eval(`E.registro.cartas.entregadas["2026-12-02"] || ""`);
    const v = w.eval(`(cartaPorId(${JSON.stringify(id)}) || {}).voz`);
    ok(v === voz, `[${trad}] la primera carta es de su voz: ${id} (${v})`);
    w.eval("try{ Tour.fin(); }catch(e){}");
    w.close();
  }

  // ── H3 y H4 · «Ahora mismo» ──
  {
    const { w, d, errores } = await montar({ estado: est({ idioma: "es" }, { tono: "cristiano" }) });
    w.eval("abrirSOS()");
    const sos = d.getElementById("sos");
    ok(sos.getAttribute("role") === "dialog" && sos.getAttribute("aria-modal") === "true", "es un diálogo con aria-modal");
    ok(d.getElementById("appShell").hasAttribute("inert"), "el fondo queda inerte");
    ok(!!d.getElementById("sosX") && !d.getElementById("sosX").closest(".oculto"), "hay botón de salida desde la primera pantalla");
    // Recorrer todas las frases con «Otra»: ninguna deja etiquetas a la vista
    w.eval("P.sosProposito = 'calma'; pausaAntes = 7; sosBreath();");
    let html = false; const vistas = new Set();
    for (let i = 0; i < 40; i++) {
      d.getElementById("sosOtra").click(); await espera(400);
      const tx = d.getElementById("sosLinea").textContent; vistas.add(tx);
      if (/<\/?span|class=/.test(tx)) html = true;
    }
    ok(!html, `ninguna frase deja HTML a la vista (${vistas.size} vistas)`);
    d.dispatchEvent(new w.KeyboardEvent("keydown", { key: "Escape" }));
    await espera(50);
    ok(sos.classList.contains("oculto") && !d.getElementById("appShell").hasAttribute("inert"), "Escape cierra y devuelve el fondo");
    // Atrás del teléfono cierra «Ahora mismo» y no saca de la app
    w.eval("abrirSOS()"); await espera(30);
    // Como el navegador: Atrás saca la entrada { sos:1 } y avisa con popstate
    w.history.replaceState(null, ""); w.dispatchEvent(new w.PopStateEvent("popstate", { state: null }));
    await espera(30);
    ok(sos.classList.contains("oculto"), "Atrás cierra «Ahora mismo»");
    ok(errores.length === 0, "sin errores " + errores.slice(0, 2).join(" | "));
    w.eval("try{ breathStop(); }catch(e){}");
    w.close();
  }
  // Línea de crisis con su país
  {
    const { w, d } = await montar({ estado: est({ idioma: "es" }, { tono: "espiritual" }), zona: "America/Chicago" });
    w.eval("abrirSOS()");
    d.querySelector('#sosProposito [data-prop="mal"]').click(); await espera(30);
    const nv = d.querySelector('#sosNivelA [data-int="9"]'); if (nv) nv.click(); await espera(60);
    const inl = d.getElementById("sosAyudaInline");
    const paises = [...inl.querySelectorAll(".ayuda-inline-pais")].map(x => x.textContent);
    ok(paises.length >= 2 && paises.every(Boolean), "cada línea dice de qué país es: " + paises.join(", "));
    w.eval("try{ breathStop(); }catch(e){}");
    w.close();
  }

  // ── 2.4 · sw.js solo borra cachés de Denha ──
  {
    const sw = fs.readFileSync(path.join(RAIZ, "sw.js"), "utf8");
    ok(/k\.startsWith\("denha-"\) && k !== VERSION/.test(sw), "activate borra solo cachés con prefijo denha-");
    ok(/const VERSION = "denha-v9-3"/.test(sw), "versión del service worker al día");
  }

  // ── 2.5 · Idiomas, interruptores, contraste ──
  for (const l of ["en", "pt"]) {
    const { w, d } = await montar({ estado: est({ idioma: l }, { tono: "cristiano" }) });
    for (const fn of ["hojaAfirmaciones()", "hojaHistorias()"]) {
      w.eval(fn); await espera(80);
      const tx = (d.getElementById("hojas").textContent || "");
      ok(!/Ver también otras tradiciones|Ver solo mi tradición/.test(tx), `[${l}] ${fn} sin español suelto`);
      w.eval("try{ cerrarHoja(); }catch(e){}"); await espera(40);
    }
    w.close();
  }
  {
    const { w, d } = await montar({ estado: est({ idioma: "es" }, { tono: "cristiano" }) });
    w.eval("hojaAjustes()"); await espera(150);
    const sws = [...d.querySelectorAll("#hojas button.switch")];
    const malos = sws.filter(b => !b.getAttribute("aria-checked") || !(b.getAttribute("aria-label") || (b.getAttribute("aria-labelledby") && d.getElementById(b.getAttribute("aria-labelledby")))));
    ok(sws.length >= 5 && malos.length === 0, `los ${sws.length} interruptores de Ajustes tienen nombre y estado`);
    const s0 = sws[0], antes = s0.getAttribute("aria-checked"); s0.click(); await espera(30);
    ok(s0.getAttribute("aria-checked") !== antes, "el estado se actualiza al tocarlo");
    s0.click(); await espera(30);
    w.close();
  }
  {
    const lum = (h) => { const [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(c => c <= .03928 ? c / 12.92 : Math.pow((c + .055) / 1.055, 2.4)); return .2126 * r + .7152 * g + .0722 * b; };
    const cr = (a) => (1.05) / (lum(a) + .05);
    const html = fs.readFileSync(path.join(RAIZ, "index.html"), "utf8");
    const cols = [...html.matchAll(/\.cn-c\d\{background:(#[0-9A-Fa-f]{6})\}/g)].map(m => m[1]);
    ok(cols.length === 5 && cols.every(c => cr(c) >= 4.5), "«Arma la tuya»: blanco sobre cada color pasa 4.5:1 (" + cols.map(c => cr(c).toFixed(2)).join(", ") + ")");
  }

  // ── H5 · Contenido que respeta la tradición ──
  {
    const { w } = await montar({ fecha: [2026, 11, 1, 8, 0], estado: est({ idioma: "es" }, { tono: "cristiano", catolico: true }) });
    const af = w.eval("afirmacionesActivas().map(a => a.x)");
    ok(!af.some(x => /el camino se abre solo|algo más grande que yo/.test(x)), "ruta cristiana: sin «fe» genérica de autoayuda");
    ok(af.some(x => w.eval("IDENTIDAD_CRIST").indexOf(x) >= 0), "ruta cristiana: la identidad ante Dios está en Afirmaciones");
    ok(!af.some(x => /esta noche|a esta hora|dormir en paz/.test(x)), "de mañana no salen afirmaciones de noche");
    ok(w.eval("IDENTIDAD_CRIST.indexOf('Soy tuyo, y eso me basta.')") < 0, "sin «Soy tuyo» (lenguaje neutro)");
    ok(w.eval("versionBiblia()") === "RV1909, adaptada", "la cita dice «RV1909, adaptada»");
    // Ritual de la mañana: ninguna línea de noche
    let nocheEnManana = [];
    for (let k = 0; k < 15; k++) {
      const l = w.eval(`(()=>{ E.ritos = {}; E.ritosIdioma = {}; E.ritosIdioma[LANG] = E.ritos; const p = construirRitual("manana"); return p.bloques.flatMap(b => (b.lineas||[]).map(o => o && o.t || "")); })()`);
      nocheEnManana = nocheEnManana.concat(l.filter(x => /esta noche|a esta hora|dormir/.test(x)));
    }
    ok(nocheEnManana.length === 0, "el ritual de la mañana no trae frases de noche " + nocheEnManana.slice(0, 2).join(" | "));
    w.close();
  }
  {
    const { w } = await montar({ estado: est({ idioma: "en" }, { tono: "espiritual" }) });
    const m = w.eval("manifestacionesActivas().map(a => a.x)");
    ok(!m.some(x => /Money flows/.test(x)), "«Money flows to me easily» no llega a quien no eligió abundancia");
    w.eval("E.perfil.sub.manifestacion = ['abundancia']");
    ok(w.eval("manifestacionesActivas().some(a => a.t === 'abundancia')"), "y sí llega a quien la eligió");
    w.close();
  }

  // ── H12 · La numeración del ritual no salta ──
  {
    const { w } = await montar({ estado: est({ idioma: "es" }, { tono: "espiritual" }) });
    const nums = w.eval(`(()=>{ E.vision = { ser:"", hacer:"", tener:"", fecha:null }; return construirRitual("manana").bloques.map(b => b.ver); })()`);
    ok(nums.join(",") === "·,I,II,III,IV,V,VI", "sin Propósito, la mañana va de I a VI sin saltos: " + nums.join(","));
    w.close();
  }

  // ── H16 · «Una mezcla» no viene elegida ──
  {
    const { w, d } = await montar({ estado: null, espera: 600 });
    w.eval(`E.ajustes.idiomaElegido = true; onbIdx = onbSeq.indexOf("tradicion"); onbRender();`);
    ok(!d.querySelector("#onbTrad .onb-opt.on"), "ninguna tradición viene marcada");
    ok(d.getElementById("onbNext").disabled, "Continuar espera a que elijas");
    d.querySelector('#onbTrad [data-trad="espiritual"]').click();
    ok(!d.getElementById("onbNext").disabled && w.eval("E.perfil.tono") === "espiritual", "al elegir, se puede seguir");
    w.close();
  }

  // ── Revisión independiente ──
  // La carta pendiente (enlace ?carta=1 con red lenta) no se abre encima de «Ahora mismo»
  {
    const { w, d } = await montar({ fecha: [2026, 11, 4, 9, 0], estado: est({ idioma: "es" }, { tono: "espiritual" }), retraso: 800, espera: 200 });
    w.eval("abrirCarta()"); w.eval("abrirSOS()"); await espera(1000);
    ok(d.getElementById("cartaVista").classList.contains("oculto") && !d.getElementById("sos").classList.contains("oculto"), "la carta pendiente no tapa «Ahora mismo»");
    w.eval("try{ cerrarSOS(); }catch(e){}"); w.close();
  }
  {
    const { w } = await montar({ fecha: [2026, 11, 4, 9, 0], estado: est({ idioma: "es" }, { tono: "espiritual" }), retraso: 600, espera: 200 });
    w.eval("abrirCarta()"); await espera(900);
    ok(!w.document.getElementById("cartaVista").classList.contains("oculto"), "si no hay nada encima, la carta pendiente sí se abre");
    w.close();
  }
  // Ampliar tradiciones suma y no quita la identidad; la identidad va primero
  {
    const { w } = await montar({ fecha: [2026, 11, 1, 9, 0], estado: est({ idioma: "es" }, { tono: "cristiano" }) });
    const n0 = w.eval("afirmacionesActivas(false).filter(a => a.t === 'identidad').length"), n1 = w.eval("afirmacionesActivas(true).filter(a => a.t === 'identidad').length");
    ok(n0 > 0 && n1 === n0, `«Ver también otras tradiciones» conserva las ${n0} de identidad (${n1})`);
    let primeras = 0; for (let i = 0; i < 50; i++) if (w.eval("afirmacionesActivas()[0].t") === "identidad") primeras++;
    ok(primeras === 50, `la identidad va primero (${primeras} de 50)`);
    w.close();
  }
  // La noche en inglés tampoco sale de día
  {
    const { w } = await montar({ fecha: [2026, 11, 1, 8, 0], estado: est({ idioma: "en" }, { tono: "espiritual" }) });
    ok(!w.eval("afirmacionesActivas().some(a => /peaceful night|sleep/.test(a.x))"), "en inglés, de día no salen afirmaciones de noche");
    w.close();
  }
  // Los rituales ya guardados pierden las afirmaciones de noche del banco, pero no lo escrito por la persona
  {
    const num = "IV";
    const st = est({ idioma: "es" }, { tono: "espiritual" }, { ritosV: 2, ritosIdioma: { es: { manana: { [num]: ["Estoy a salvo, y puedo dormir en paz.", "Mi frase: esta noche no, esta mañana."] } } } });
    const { w } = await montar({ estado: st });
    const l = w.eval(`(E.ritosIdioma.es.manana["${num}"] || []).join(" | ")`);
    ok(!/puedo dormir en paz/.test(l) && /Mi frase/.test(l) && w.eval("E.ajustes.migAfNoche") === 1, "migración: se quita la del banco y se queda la propia: " + l);
    w.close();
  }
  // Atrás y Escape en «Ahora mismo» con la hoja de ayuda encima: primero se cierra la hoja
  {
    const { w, d } = await montar({ estado: est({ idioma: "es" }, { tono: "espiritual" }) });
    w.eval("abrirSOS()"); w.eval("hojaAyuda()"); await espera(40);
    d.dispatchEvent(new w.KeyboardEvent("keydown", { key: "Escape" })); await espera(30);
    ok(!d.getElementById("hojas").children.length && !d.getElementById("sos").classList.contains("oculto"), "Escape cierra la hoja de ayuda y deja «Ahora mismo»");
    d.dispatchEvent(new w.KeyboardEvent("keydown", { key: "Escape" })); await espera(30);
    ok(d.getElementById("sos").classList.contains("oculto"), "un segundo Escape cierra «Ahora mismo»");
    // Cerrar con ✕ y reabrir enseguida: Atrás sigue funcionando
    w.eval("abrirSOS()"); d.getElementById("sosX").click(); w.eval("abrirSOS()"); await espera(30);
    w.history.replaceState(null, ""); w.dispatchEvent(new w.PopStateEvent("popstate", { state: null })); await espera(30);
    ok(d.getElementById("sos").classList.contains("oculto") && !d.getElementById("appShell").hasAttribute("inert"), "cerrar y reabrir rápido no deja Atrás sin efecto");
    w.close();
  }
  // aria-pressed con valor real en la pantalla de tradición
  {
    const { w, d } = await montar({ estado: null, espera: 600 });
    w.eval(`E.ajustes.idiomaElegido = true; onbIdx = onbSeq.indexOf("tradicion"); onbRender();`);
    ok([...d.querySelectorAll("#onbTrad .onb-opt")].every(b => b.getAttribute("aria-pressed") === "false"), "aria-pressed es «false», no «undefined»");
    w.close();
  }

  fin();
})();

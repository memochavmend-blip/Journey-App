// v9.1: botón «repetir» en la práctica, recorrido guiado (primera vez y desde Ajustes) y enlaces al manual.
const fs = require("fs");
const path = require("path");
const { montar, est, ok, espera, fin } = require("./arnes.js");
(async()=>{
 for(const [l, primero, ultimo, saltar] of [["es","Te muestro Denha en un minuto","Ajustes","Saltar"],["en","Here's Denha in one minute","Settings","Skip"],["pt","O Denha em um minuto","Ajustes","Pular"]]){
   const {w, errores}=await montar({hora:9, estado:est({idioma:l},{tono:"cristiano"})}); const d=w.document;
   // jsdom no calcula diseño: cada elemento visible mide 200×40
   w.Element.prototype.getBoundingClientRect = function(){ return {top:100,left:20,width:200,height:40,bottom:140,right:220,x:20,y:100}; };
   ok(!w.eval("Tour.activo()"), "["+l+"] quien ya usaba la app no ve el recorrido solo");
   w.eval("terminarOnb()"); await espera(1100);
   ok(w.eval("Tour.activo()") && d.getElementById("tourT").textContent===primero, "["+l+"] al terminar el onboarding arranca el recorrido: "+(d.getElementById("tourT")||{}).textContent);
   ok(!!d.getElementById("tourSaltar") && d.getElementById("tourSaltar").textContent===saltar, "["+l+"] tiene «"+saltar+"»");
   const n=w.eval("Tour.pasos().length"); ok(n>=9, "["+l+"] "+n+" pasos: "+w.eval("Tour.pasos().join(' · ')"));
   for(let i=0;i<n-1;i++){ d.getElementById("tourSig").click(); await espera(30); }
   ok(d.getElementById("tourT").textContent===ultimo && !d.getElementById("tourSaltar"), "["+l+"] el último paso es "+ultimo+" y ya no ofrece saltar");
   d.getElementById("tourSig").click(); await espera(30);
   ok(!w.eval("Tour.activo()") && w.eval("E.ajustes.tourVisto")===true && !d.getElementById("tour"), "["+l+"] al terminar se cierra y queda visto");
   w.eval("terminarOnb()"); await espera(1100); ok(!w.eval("Tour.activo()"), "["+l+"] no se repite solo");
   // Ajustes: volver a verlo y el manual
   w.hojaAjustes(); await espera(60);
   const man=d.querySelector('a.fila-link[href^="manual.html"]'), pdf=d.querySelector('a.fila-link[href$=".pdf"]');
   ok(man && man.getAttribute("href")==="manual.html?l="+l && pdf && pdf.getAttribute("href")==="manual/denha-manual-"+l+".pdf" && pdf.hasAttribute("download"), "["+l+"] Ajustes enlaza el manual y el PDF en su idioma");
   d.getElementById("sTour").click(); await espera(500);
   ok(w.eval("Tour.activo()"), "["+l+"] Ajustes → Recorrido de inicio lo abre otra vez");
   d.dispatchEvent(new w.KeyboardEvent("keydown",{key:"Escape"})); await espera(30);
   ok(!w.eval("Tour.activo()"), "["+l+"] Escape lo cierra");
   ok(errores.length===0, "["+l+"] sin errores "+errores.slice(0,2).join(" | "));
   w.close();
 }
 // Católico: el paso de Explorar menciona el Rosario
 { const {w}=await montar({hora:9, estado:est({idioma:"es"},{tono:"cristiano", catolico:true})}); const d=w.document;
   w.Element.prototype.getBoundingClientRect = function(){ return {top:100,left:20,width:200,height:40,bottom:140,right:220,x:20,y:100}; };
   w.eval("Tour.iniciar()"); await espera(50);
   let txt=""; for(let i=0;i<14 && w.eval("Tour.activo()");i++){ if(d.getElementById("tourT").textContent==="Explorar"){ txt=d.querySelector(".tour-x").textContent; break; } d.getElementById("tourSig").click(); await espera(20); }
   ok(/Rosario/.test(txt), "[católico] Explorar menciona el Rosario: "+txt); w.eval("Tour.fin()"); w.close(); }
 // Repetir la frase
 for(const l of ["es","en"]){
   const {w, errores}=await montar({hora:21, estado:est({idioma:l},{tono:"espiritual"})}); const d=w.document;
   ok(!!d.getElementById("pFbRep") && d.querySelectorAll("#pFb .p-fb-btn").length===4, "["+l+"] cuatro botones bajo la frase: 👍 ↻ Otra 👎");
   w.eval("abrirRitual('noche'); P.vozOn=false; iniciarMovimientos()"); await espera(60);
   for(let k=0;k<10 && !w.eval("!!(P.plan[P.i] && P.plan[P.i].t && !P.plan[P.i].nota)");k++){ w.eval("saltar(1)"); await espera(20); }
   const i0=w.eval("P.i"), t0=w.eval("P.plan[P.i].t");
   w.eval("P.karTick && clearInterval(P.karTick); document.querySelectorAll('#pLinea .kw').forEach(n=>n.classList.add('on'))");
   const on0=d.querySelectorAll("#pLinea .kw.on").length;
   d.getElementById("pFbRep").click();
   const on1=d.querySelectorAll("#pLinea .kw.on").length;
   ok(w.eval("P.i")===i0 && d.getElementById("pLinea").textContent===t0 && on1 <= Math.min(on0, 1), "["+l+"] ↻ vuelve a leer la misma línea desde el principio ("+on0+" → "+on1+" palabras): "+t0.slice(0,40));
   ok(errores.length===0, "["+l+"] sin errores "+errores.slice(0,2).join(" | "));
   w.eval("P.corriendo=false; clearInterval(P.karTick); clearTimeout(P.raf); try{ cancelAnimationFrame(P.raf); }catch(e){}"); await espera(60); w.close();
 }
 // Service worker: el manual no se reemplaza por la app
 { const sw=fs.readFileSync(path.join(__dirname, "..", "sw.js"),"utf8");
   ok(/base !== alcance && base !== alcance \+ "index\.html"/.test(sw) && /denha-v9-[1-9]/.test(sw), "sw.js deja pasar manual.html y sube la versión"); }
 fin();
})();

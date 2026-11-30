// v9.2: «Otra frase» en la práctica (y 👎 que también la cambia).
const { montar, est, ok, espera, fin } = require("./arnes.js");
const parar = w => { try{ w.eval("P.corriendo=false; clearInterval(P.karTick); clearTimeout(P.raf); try{ cancelAnimationFrame(P.raf); }catch(e){}"); }catch(e){} };
(async()=>{
 for(const [l, tono, cat, rit] of [["es","cristiano",true,"manana"],["en","espiritual",false,"noche"],["pt","budista",false,"nucleo"]]){
   const {w, errores}=await montar({hora:9, estado:est({idioma:l},{tono, catolico:cat})}); const d=w.document;
   const ids=[...d.querySelectorAll("#pFb .p-fb-btn")].map(b=>b.id);
   ok(ids.join(",")==="pFbUp,pFbRep,pFbOtra,pFbDown", "["+l+"] cuatro botones en orden: "+ids.join(" "));
   // Sin avance automático: la prueba mueve la práctica a mano
   w.eval("esperar=function(){}; arrancarRitual('"+rit+"'); P.vozOn=false; iniciarMovimientos()"); await espera(40);
   const plan=w.eval("P.plan.map(o=>({t:o.t||'', slot:o.slot||'', n:candidatosFrase(o).length}))");
   const fijas=plan.filter(o=>o.t && o.n===0).map(o=>o.t);
   ok(plan.some(o=>o.n>0), "["+l+"] hay frases que se pueden cambiar ("+plan.filter(o=>o.n>0).length+" de "+plan.filter(o=>o.t).length+")");
   ok(!plan.some(o=>/^(Amén|Amen|Amém)\.?$/.test(o.t) && o.n>0), "["+l+"] «Amén» nunca se cambia");
   if(rit==="manana") ok(fijas.some(t=>/En el nombre del Padre|Santa María/.test(t)), "[es católico] señal de la cruz y Santa María quedan fijas");
   // Ir a una frase cambiable
   const i0=plan.findIndex(o=>o.n>0); w.eval("P.i="+i0+"; P.corriendo=true; mostrar()"); await espera(20);
   ok(!d.getElementById("pFbOtra").classList.contains("oculto"), "["+l+"] «Otra» visible en una frase del contenido");
   const antes=w.eval("({t:P.plan[P.i].t, orig:P.plan[P.i].orig, num:P.plan[P.i].bloque.num})");
   const guardadaAntes=w.eval("(()=>{ const a=(E.ritos['"+rit+"']||{})["+JSON.stringify(antes.num)+"]; return Array.isArray(a) && a.indexOf("+JSON.stringify(antes.orig)+")>=0; })()");
   d.getElementById("pFbOtra").click(); await espera(280);
   const nueva=w.eval("P.plan["+i0+"].t");
   ok(nueva && nueva!==antes.t && !plan.some(o=>o.t===nueva), "["+l+"] «Otra» la cambia por una que no está en el ritual: "+antes.t.slice(0,30)+" → "+nueva.slice(0,30));
   if(guardadaAntes) ok(w.eval("(E.ritos['"+rit+"']["+JSON.stringify(antes.num)+"]).indexOf(P.plan["+i0+"].orig)>=0"), "["+l+"] el cambio se guarda en el ritual");
   // 👎 también cambia, y la marca para no volver
   parar(w); w.eval("P.i="+i0+"; P.corriendo=true; mostrar()"); await espera(20);
   const t1=w.eval("P.plan["+i0+"].t"); d.getElementById("pFbDown").click(); await espera(700);
   ok(w.eval("P.plan["+i0+"].t")!==t1 && w.eval("fbOculto("+JSON.stringify(t1)+")"), "["+l+"] 👎 la marca y la cambia al instante");
   // Un puente o una línea fija no ofrece «Otra»
   const iF=w.eval("P.plan.findIndex(o=>o.t && !candidatosFrase(o).length && !o.nota)");
   if(iF>=0){ parar(w); w.eval("P.i="+iF+"; P.corriendo=true; mostrar()"); await espera(20); ok(d.getElementById("pFbOtra").classList.contains("oculto"), "["+l+"] en una línea fija «Otra» no aparece: "+w.eval("P.plan["+iF+"].t").slice(0,30)); }
   parar(w);
   ok(errores.length===0, "["+l+"] sin errores "+errores.slice(0,2).join(" | ")); await espera(40); w.close();
 }
 // Una frase escrita por la persona no se ofrece para cambiar (es suya)
 { const {w}=await montar({hora:9, estado:Object.assign(est({idioma:"es"},{tono:"espiritual"}),{ritosV:2, ritosIdioma:{es:{manana:{I:["Mi propia frase para soltar el día."]}}}})});
   w.eval("arrancarRitual('manana'); P.vozOn=false"); const o=w.eval("(()=>{ const o=P.plan.find(x=>x.t==='Mi propia frase para soltar el día.'); return o ? candidatosFrase(o).length : -1; })()");
   ok(o===0, "frase propia: sin «Otra» ("+o+")"); parar(w); w.close(); }
 // El recorrido explica los cuatro botones
 { const {w}=await montar({hora:9, estado:est({idioma:"es"},{tono:"cristiano"})});
   ok(/«Otra»/.test(w.eval("TOUR.es.pasos.find(p=>p.icono).x")), "el recorrido menciona «Otra»"); w.close(); }
 fin();
})();

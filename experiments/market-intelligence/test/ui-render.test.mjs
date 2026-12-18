// Ejecuta el script real de ui.html contra el servidor HTTP real, con DOM mínimo y Gemini simulado.
// No sustituye la prueba visual/interacción en navegador.
import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {createContext,runInContext} from "node:vm";
import {createApp} from "../server.mjs";
import {openStore} from "../storage.mjs";
import {importCsv} from "../store.mjs";
class Element {
  constructor(tag,txt=""){this.tagName=tag.toUpperCase();this.nodeType=tag==="#text"?3:1;this.children=[];this.listeners={};this.attributes={};this._txt=txt;this.disabled=false;this.hidden=false;this.className="";}
  get childNodes(){return this.children}
  get textContent(){return this._txt+this.children.map(c=>c.textContent).join("")}
  set textContent(t){this.replaceChildren();this._txt=String(t)}
  append(...children){for(const x of children){const c=x instanceof Element?x:new Element("#text",String(x));c.parentElement=this;this.children.push(c)}}
  replaceChildren(...children){this._txt="";this.children=[];this.append(...children)}
  setAttribute(k,v){this.attributes[k]=v}
  addEventListener(k,fn){this.listeners[k]=fn}
  scrollIntoView(){}
  querySelectorAll(q){const tokens=q.split(" ");const found=[];const match=(n,t)=>t.startsWith("#")?n.id===t.slice(1):t.startsWith(".")?n.className.split(" ").includes(t.slice(1)):n.tagName===t.toUpperCase();
    const walk=n=>{for(const k of n.children){if(match(k,tokens.at(-1))&&(tokens.length===1||match(k.parentElement,tokens[0])))found.push(k);walk(k)}};walk(this);return found}
  querySelector(q){return this.querySelectorAll(q)[0]||null}
}
const waitFor=async fn=>{for(let i=0;i<150;i++){const v=fn();if(v)return v;await new Promise(r=>setTimeout(r,10))}throw Error("no se cumplió condición DOM")};
const free={GEMINI_ENABLED:"1",GEMINI_TIER:"free",GEMINI_NO_BILLING_CONFIRMED:"1",GEMINI_API_KEY:"fake"};
for(const [name,env] of [["gratuito",free],["desactivado",{}]])test("ficha y borrador desde UI real, modo "+name,async()=>{
 const dir=mkdtempSync(join(tmpdir(),"mi-ui-dom-"));const store=openStore({path:join(dir,"db.json")});const db=store.load();
 importCsv(db,readFileSync(new URL("../data/synthetic.csv",import.meta.url),"utf8"));store.save(db);
 let calls=0;const app=createApp({store,env,fetchImpl:async()=>{calls++;return {ok:true,json:async()=>({candidates:[{content:{parts:[{text:"Hola {EMPRESA}, somos MasterTech. Podemos revisar opciones para la gestión de su operación. Si prefiere no recibir mensajes, avísenos."}]}}],usageMetadata:{promptTokenCount:11,candidatesTokenCount:7}})}}});
 try {
 const port=await app.listen();const origin="http://127.0.0.1:"+port;
 const html=await (await fetch(origin)).text();const code=html.match(/<script nonce="[^"]+">([\s\S]*?)<\/script>/)[1];
 const body=new Element("body");for(const id of ["mode","gem","tabs","msg","main","view","side"]){const e=new Element("div");e.id=id;body.append(e)}
 const doc={body,createElement:t=>new Element(t),createTextNode:t=>new Element("#text",t),querySelector:q=>body.querySelector(q),querySelectorAll:q=>body.querySelectorAll(q)};
 const context=createContext({document:doc,location:{hash:""},window:{matchMedia:()=>({matches:false})},fetch:(p,o)=>fetch(origin+p,o),URLSearchParams,Date,setTimeout:()=>0,navigator:{}});
 runInContext(code,context);
 const findButton=(txt,root=body)=>root.querySelectorAll("button").find(x=>x.textContent===txt);
 const company=await waitFor(()=>findButton("Transportes Demo Cuatro S.A."));company.listeners.click();
 const side=doc.querySelector("#side");const gemini=await waitFor(()=>findButton("Generar con Gemini",side));
 assert.match(side.textContent,/Transportes Demo Cuatro/);assert.match(side.textContent,/Necesidades/);assert.equal(gemini.disabled,name==="desactivado");
 if(name==="gratuito"){gemini.listeners.click();await waitFor(()=>doc.querySelector("#dtxt"));assert.match(doc.querySelector("#dtxt").textContent,/Transportes Demo Cuatro/);assert.match(side.textContent,/fuente: gemini/);assert.equal((await (await fetch(origin+"/api/status")).json()).gemini.restantes.porDia,19);findButton("Configuración").listeners.click();await waitFor(()=>doc.querySelector("#view").textContent.includes("19 de 20"));assert.equal(calls,1)}
 else {findButton("Generar (plantilla)",side).listeners.click();await waitFor(()=>doc.querySelector("#dtxt"));assert.match(side.textContent,/fuente: plantilla/);assert.equal(calls,0)}
 assert.equal(doc.querySelector("#msg").textContent,"");
 }finally{await app.close();rmSync(dir,{recursive:true,force:true})}
});

test("flujo UI de cuentas: alta CEO, invitación y vista restringida de vendedor",async()=>{
 const {createTeamAuth}=await import("../team-auth.mjs");const dir=mkdtempSync(join(tmpdir(),"mi-team-ui-"));const store=openStore({path:join(dir,"db.json")});const db=store.load();importCsv(db,readFileSync(new URL("../data/synthetic.csv",import.meta.url),"utf8"));store.save(db);
 const auth=createTeamAuth({file:join(dir,"accounts.json"),bootstrapCode:"setup-test"});const app=createApp({store,auth,env:free});let cookie="";
 try{
 const port=await app.listen(),origin="http://127.0.0.1:"+port,html=await(await fetch(origin)).text(),code=html.match(/<script nonce="[^"]+">([\s\S]*?)<\/script>/)[1];
 const run=()=>{const body=new Element("body");for(const id of ["mode","gem","tabs","msg","main","view","side","workspace","account"]){const e=new Element("div");e.id=id;body.append(e)}
 const doc={body,createElement:t=>new Element(t),createTextNode:t=>new Element("#text",t),querySelector:q=>body.querySelector(q),querySelectorAll:q=>body.querySelectorAll(q)};
 const context=createContext({document:doc,location:{hash:""},window:{matchMedia:()=>({matches:false})},fetch:async(p,o={})=>{const r=await fetch(origin+p,{...o,headers:{...(o.headers||{}),...(cookie?{cookie}:{})}});const c=r.headers.get("set-cookie");if(c)cookie=c.split(";")[0];return r},URLSearchParams,Date,setTimeout:()=>0,navigator:{}});
 runInContext(code,context);return {doc,body,btn:txt=>body.querySelectorAll("button").find(x=>x.textContent===txt)}};
 const owner=run();const form=await waitFor(()=>owner.doc.querySelector("form"));const inputs=form.querySelectorAll("input");["Andres Demo","owner","demo-password-key","setup-test"].forEach((v,i)=>inputs[i].value=v);await form.listeners.submit({preventDefault(){}});
 const team=await waitFor(()=>owner.btn("Equipo"));team.listeners.click();
 const invite=await waitFor(()=>owner.btn("Generar invitación"));owner.doc.querySelector("#view").querySelector("select").value="seller";await invite.listeners.click();
 const secret=await waitFor(()=>owner.doc.querySelector("#view").querySelector(".draft"));assert.ok(secret.textContent.length>20);
 const res=await fetch(origin+"/api/auth/claim",{method:"POST",headers:{"content-type":"application/json","x-mi-token":app.token},body:JSON.stringify({code:secret.textContent,name:"Comercial Demo",username:"seller",password:"demo-long-password"})});assert.equal(res.status,200);cookie=res.headers.get("set-cookie").split(";")[0];
 const seller=run();await waitFor(()=>seller.btn("Registrar prospecto"));await waitFor(()=>seller.doc.querySelector("#view").textContent.includes("Comercial"));assert.ok(!seller.btn("Configuración"));assert.ok(!seller.btn("Cobros posibles"));assert.ok(!seller.btn("Equipo"));assert.ok(!seller.btn("Importar"));assert.match(seller.doc.querySelector("#view").textContent,/Comercial/);assert.equal(seller.doc.querySelector("#msg").textContent,"");
 }finally{await app.close();rmSync(dir,{recursive:true,force:true})}
});

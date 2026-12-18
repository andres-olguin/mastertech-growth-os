import { fileURLToPath } from "node:url";
import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {openStore} from "../storage.mjs";
import {importCsv} from "../store.mjs";
import {createTeamAuth} from "../team-auth.mjs";
import {createApp} from "../server.mjs";
const PASSWORD="synthetic-long-password";
test("cuentas: bootstrap, invitación única, RBAC, alcance por propietario, finanzas, auditoría y revocación HTTP",async()=>{
 const dir=mkdtempSync(join(tmpdir(),"growth-team-"));const file=join(dir,"accounts.json");
 const store=openStore({path:join(dir,"db.json")});const d=store.load();importCsv(d,readFileSync(new URL("../data/synthetic.csv",import.meta.url),"utf8"));store.save(d);
 const auth=createTeamAuth({file,bootstrapCode:"test-code"});let providerCalls=0;
 const app=createApp({store,auth,env:{GEMINI_ENABLED:"1",GEMINI_TIER:"free",GEMINI_NO_BILLING_CONFIRMED:"1",GEMINI_API_KEY:"fake"},fetchImpl:async()=>{providerCalls++;throw Error("never")}});const port=await app.listen();
 try {
 const origin="http://127.0.0.1:"+port,req=(path,body,cookie,extra={})=>fetch(origin+path,{method:body===undefined?"GET":"POST",headers:{...(body===undefined?{}:{"content-type":"application/json","x-mi-token":app.token}),...(cookie?{cookie}:{}),...extra},body:body===undefined?undefined:JSON.stringify(body)});
 const get=async(p,c)=>{const r=await req(p,undefined,c);assert.equal(r.status,200,p);return r.json()};
 const post=async(p,b,c,status=200)=>{const r=await req(p,b,c);assert.equal(r.status,status,p);return r.json()};
 const loginResult=async r=>{assert.equal(r.status,200);const header=r.headers.get("set-cookie");assert.match(header,/HttpOnly/);assert.match(header,/SameSite=Strict/);return {cookie:header.split(";")[0],user:(await r.json()).user}};
 const open=(p,b)=>req(p,b);
 for(const p of ["/api/status","/api/priority","/api/companies","/api/followups","/api/cobros","/api/export","/api/team","/api/audit"])assert.equal((await req(p)).status,401,p);
 assert.equal((await get("/api/session")).needsSetup,true);
 assert.equal((await open("/api/auth/setup",{code:"wrong",username:"owner",name:"Owner",password:PASSWORD})).status,401);
 const ceo=await loginResult(await open("/api/auth/setup",{code:"test-code",username:"owner",name:"Owner",password:PASSWORD}));
 assert.equal(ceo.user.role,"ceo");assert.equal((await open("/api/auth/setup",{code:"test-code",username:"owner2",name:"Owner2",password:PASSWORD})).status,401);
 const invite=async(role,username)=>{const inv=await post("/api/team/invite",{role},ceo.cookie,201);const a=await loginResult(await open("/api/auth/claim",{code:inv.code,username,name:username,password:PASSWORD}));assert.equal(a.user.role,role);return {...a,code:inv.code}};
 const coo=await invite("coo","ops"),seller=await invite("seller","sales"),hr=await invite("hr","human"),reader=await invite("reader","reader");
 assert.equal((await open("/api/auth/claim",{code:seller.code,username:"another",name:"Another",password:PASSWORD})).status,401);
 assert.ok(!readFileSync(file,"utf8").includes(PASSWORD));assert.ok(!readFileSync(file,"utf8").includes(seller.code));
 assert.equal((await req("/api/team/invite",{role:"ceo"},ceo.cookie)).status,403);
 assert.equal((await req("/api/team/invite",{role:"coo"},coo.cookie)).status,403);
 assert.equal((await req("/api/team/deactivate",{id:ceo.user.id},ceo.cookie)).status,403);
 const all=(await get("/api/companies",ceo.cookie)).items;assert.ok(all.length>3);
 const a=all[0],other=all[1];const id="/api/company/"+a.id,otherId="/api/company/"+other.id;
 assert.equal((await get("/api/companies",seller.cookie)).items.length,0);assert.deepEqual((await get("/api/companies",seller.cookie)).facets.country,{});
 assert.equal((await req(id,undefined,seller.cookie)).status,404);
 await post(id+"/assign",{ownerId:seller.user.id},coo.cookie);
 const mine=(await get("/api/companies",seller.cookie)).items;assert.equal(mine.length,1);assert.equal(mine[0].id,a.id);
 assert.equal((await req(otherId+"/contact",{basis:"test"},seller.cookie)).status,404);
 await post(id+"/opportunity",{service:"T01",amount:250000,currency:"CLP",payDate:"2027-01-01"},ceo.cookie);
 const detail=await get(id,seller.cookie);assert.equal(detail.opp.amount,undefined);assert.equal(detail.opp.payDate,undefined);assert.equal(detail.sources,undefined);assert.equal((await get(id,coo.cookie)).opp.amount,250000);
 await post(id+"/opportunity",{service:"T01",decisionDate:"2027-01-02"},coo.cookie);
 assert.equal((await req(id+"/opportunity",{amount:0},coo.cookie)).status,403);
 assert.equal((await req(id+"/opportunity",{amount:0},seller.cookie)).status,403);
 assert.equal((await req(id+"/stage",{stage:"ganado"},seller.cookie)).status,403);
 assert.equal((await req(id+"/draft",{gemini:true},seller.cookie)).status,403);
 assert.equal(providerCalls,0);assert.equal((await req("/api/cobros",undefined,seller.cookie)).status,403);
 assert.equal((await req("/api/export?ids="+a.id,undefined,seller.cookie)).status,403);
 assert.equal((await req("/api/import",{text:""},seller.cookie)).status,403);
 assert.equal((await get("/api/status",seller.cookie)).gemini.modelo,undefined);
 const registered=await post("/api/register",{nombre:"Empresa Nueva Demo",pais:"CL",ciudad:"Viña del Mar",industria:"logistica"},seller.cookie,201);
 assert.ok(registered.id);assert.equal((await get("/api/companies",seller.cookie)).items.length,2);
 assert.equal((await req("/api/register",{nombre:"Empresa Nueva Demo",pais:"CL"},seller.cookie)).status,409);
 assert.equal((await req("/api/companies",undefined,hr.cookie)).status,403);
 assert.ok((await get("/api/team",hr.cookie)).users.length===5);
 assert.equal((await req("/api/audit",undefined,hr.cookie)).status,403);
 assert.ok((await get("/api/companies",reader.cookie)).items.length>3);
 assert.equal((await req(id+"/contact",{basis:"test"},reader.cookie)).status,403);
 assert.equal((await req("/api/export",undefined,reader.cookie)).status,403);
 assert.equal((await req("/api/cobros",undefined,reader.cookie)).status,403);
 assert.equal((await req(id+"/stage",{stage:"ganado"},ceo.cookie,{origin:"http://evil.example"})).status,403);
 const logs=await get("/api/audit",ceo.cookie);assert.ok(logs.some(x=>x.actor==="ops"&&x.action==="company.assign"));assert.ok(logs.some(x=>x.actor==="sales"&&x.action==="company.register"));
 await post("/api/team/deactivate",{id:seller.user.id},ceo.cookie);
 assert.equal((await req("/api/companies",undefined,seller.cookie)).status,401);
 assert.equal((await open("/api/auth/login",{username:"sales",password:PASSWORD})).status,401);
 await post("/api/auth/logout",{},ceo.cookie);assert.equal((await req("/api/status",undefined,ceo.cookie)).status,401);
 }finally{await app.close();rmSync(dir,{recursive:true,force:true})}
});
test("cuentas con datos reales: solo sobre la base cifrada y nunca dentro de un repositorio Git",()=>{
 const dir=mkdtempSync(join(tmpdir(),"growth-team-"));try{
 const env={MI_PASSPHRASE:"frase-de-prueba-larga"};
 assert.throws(()=>openStore({real:true,path:fileURLToPath(new URL("../.data/real.json",import.meta.url)),env}),/Git/);
 assert.throws(()=>openStore({real:true,path:join(dir,"r.json"),env:{MI_PASSPHRASE:"corta"}}),/MI_PASSPHRASE/);
 const auth=createTeamAuth({file:join(dir,"accounts.json")});const store=openStore({real:true,path:join(dir,"r.json"),env});
 assert.doesNotThrow(()=>createApp({store,auth}));
 }finally{rmSync(dir,{recursive:true,force:true})}
});
test("puerto ocupado devuelve rechazo en lugar de abrir una instancia fantasma",async()=>{
 const dir=mkdtempSync(join(tmpdir(),"growth-port-"));const a=createApp({store:openStore({path:join(dir,"a.json")})}),b=createApp({store:openStore({path:join(dir,"b.json")})});
 try{const port=await a.listen();await assert.rejects(b.listen(port),{code:"EADDRINUSE"})}finally{await a.close();rmSync(dir,{recursive:true,force:true})}
});

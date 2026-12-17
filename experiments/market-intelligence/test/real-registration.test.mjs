import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openStore } from "../storage.mjs";
import { createTeamAuth } from "../team-auth.mjs";
import { createApp } from "../server.mjs";

test("registro desde la interfaz en modo real conserva procedencia csv_manual y nunca sintetico", async () => {
  const folder=mkdtempSync(join(tmpdir(),"mt-real-registration-"));
  const store=openStore({real:true,path:join(folder,"companies.enc"),env:{MI_PASSPHRASE:"frase-de-pruebas-segura-2026"}});
  const auth=createTeamAuth({file:join(folder,"accounts.json"),bootstrapCode:"setup-1234"});
  const app=createApp({store,auth,env:{}});const port=await app.listen();
  const origin="http://127.0.0.1:"+port;
  const post=(path,body,cookie="")=>fetch(origin+path,{method:"POST",headers:{"content-type":"application/json","x-mi-token":app.token,...(cookie?{cookie}:{})},body:JSON.stringify(body)});
  try {
    const created=await post("/api/auth/setup",{code:"setup-1234",username:"directora",name:"Dirección",password:"password-largo-para-pruebas"});
    assert.equal(created.status,200);
    const cookie=created.headers.get("set-cookie").split(";")[0];
    const r=await post("/api/register",{nombre:"Ferretería verificada",sitio_web:"ferreteria.example",pais:"CL",ciudad:"Viña del Mar",industria:"comercio_minorista"},cookie);
    assert.equal(r.status,201,await r.text());
    const db=store.load();
    assert.equal(db.mode,"real");
    const company=Object.values(db.companies)[0];
    assert.equal(company.sources[0].name,"csv_manual");
    assert.equal(company.registeredBy,auth.current({headers:{cookie}}).id);
    assert.equal(Object.keys(db.companies).length,1);
  } finally {
    await app.close();
    rmSync(folder,{recursive:true,force:true});
  }
});

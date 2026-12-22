// Laboratorio local de cuentas individuales; nunca exponer este servidor a una red.
import { randomBytes, randomUUID, createHash, scryptSync, timingSafeEqual } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync, renameSync, chmodSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { assertExportOutsideGit } from "./storage.mjs";

export const ROLE_NAMES = Object.freeze({ ceo:"Dirección general", coo:"Operaciones", hr:"Recursos humanos", seller:"Comercial", reader:"Lector" });
const rolePermissions = Object.freeze({
 ceo:["portfolio","finance","price","close","edit","register","assign","import","export","ai","team","audit","settings","alliances","alliances_admin"],
 coo:["portfolio","finance","edit","register","assign","import","alliances"],
 hr:["directory"],
 seller:["portfolio","edit","register"],
 reader:["portfolio"]
});
export const permissions = role => [...(Object.hasOwn(rolePermissions,role) ? rolePermissions[role] : [])];
export const has = (user,p) => !!user && permissions(user.role).includes(p);
export const maySee = (user,c) => has(user,"portfolio") && (user.role !== "seller" || c.ownerId === user.id);
const digest = s => createHash("sha256").update(s).digest("hex");
const safeEq = (a,b) => typeof a==="string" && typeof b==="string" && a.length===b.length && timingSafeEqual(Buffer.from(a),Buffer.from(b));
const newSecret = () => randomBytes(32).toString("base64url");
const hashPass = (password,salt) => scryptSync(password,Buffer.from(salt,"hex"),32,{N:2**15,r:8,p:1,maxmem:64*1024*1024}).toString("hex");
const userView = u => ({id:u.id,tenantId:"local",username:u.username,name:u.name,role:u.role,roleLabel:ROLE_NAMES[u.role],active:u.active});
const COOKIE="growth_team_session";
const LOGIN_TTL=8*60*60*1000;
const INVALID="Credenciales o código de acceso inválidos.";
const canonical = u => String(u??"").trim().toLowerCase();
export function createTeamAuth({file,now=()=>Date.now(),bootstrapCode=newSecret()}={}) {
 if(!file)throw new Error("ruta privada de cuentas obligatoria");
 file=resolve(file);assertExportOutsideGit(file);
 const state=existsSync(file)?JSON.parse(readFileSync(file,"utf8")):{version:1,users:[],invites:[],audit:[]};
 if(state.version!==1||!Array.isArray(state.users)||!Array.isArray(state.invites)||!Array.isArray(state.audit))throw Error("archivo de cuentas inválido");
 const sessions=new Map();let attempts=[];
 const dummySalt=randomBytes(16).toString("hex"),dummyHash=hashPass(newSecret(),dummySalt);
 const persist=()=>{mkdirSync(dirname(file),{recursive:true});const temp=file+".tmp";writeFileSync(temp,JSON.stringify(state,null,2),{mode:0o600});try{chmodSync(temp,0o600)}catch{}renameSync(temp,file)};
 const limit=()=>{attempts=attempts.filter(t=>now()-t<60_000);if(attempts.length>=10)throw Object.assign(Error("Demasiados intentos. Espere un minuto."),{statusCode:429});attempts.push(now())};
 const fail=()=>{throw Object.assign(Error(INVALID),{statusCode:401})};
 const log=(actor,action,target="")=>{state.audit.push({at:new Date(now()).toISOString(),actorId:actor.id,actor:actor.username,action,target:String(target).slice(0,100)});persist()};
 const validate=(username,name,password)=>{
  username=canonical(username);name=String(name??"").trim();
  if(!/^[a-z0-9][a-z0-9._-]{2,39}$/.test(username)||!name||name.length>80)throw Error("Usuario de 3–40 caracteres (letras, números, . _ -) y nombre de máximo 80.");
  if(typeof password!=="string"||password.length<14||password.length>128)throw Error("La contraseña debe contener entre 14 y 128 caracteres.");
  if(state.users.some(u=>u.username===username))throw Error("No se pudo crear la cuenta.");
  return {username,name,password};
 };
 const issue=(user)=>{
  for(const [k,v] of sessions)if(v.expires<=now())sessions.delete(k);
  if(sessions.size>=100)throw Error("Demasiadas sesiones activas.");
  const raw=newSecret();sessions.set(digest(raw),{userId:user.id,expires:now()+LOGIN_TTL});
  return {user:userView(user),cookie:COOKIE+"="+raw+"; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800"};
 };
 const find=req=>{const c=String(req.headers.cookie||"").split(";").map(x=>x.trim()).find(x=>x.startsWith(COOKIE+"="));return c?.slice(COOKIE.length+1)||""};
 const current=req=>{const raw=find(req);if(!raw)return null;const key=digest(raw),s=sessions.get(key);if(!s||s.expires<=now()){sessions.delete(key);return null}const u=state.users.find(x=>x.id===s.userId&&x.active);return u?userView(u):null};
 const create=(input,role)=>{const {username,name,password}=validate(input.username,input.name,input.password);const salt=randomBytes(16).toString("hex");
  const u={id:randomUUID(),username,name,role,active:true,salt,passwordHash:hashPass(password,salt),createdAt:new Date(now()).toISOString()};state.users.push(u);return u};
 return {
  get needsSetup(){return state.users.length===0},
  get bootstrapCode(){return state.users.length===0?bootstrapCode:null},
  current, permissions:rolePermissions, 
  setup(input){limit();if(state.users.length||!safeEq(digest(String(input.code||"")),digest(bootstrapCode)))fail();const u=create(input,"ceo");log(u,"account.bootstrap",u.id);return issue(u)},
  login(input){limit();const username=canonical(input.username), password=typeof input.password==="string"&&input.password.length<=128?input.password:"";const u=state.users.find(x=>x.username===username&&x.active);if(!safeEq(hashPass(password,u?.salt||dummySalt),u?.passwordHash||dummyHash)||!u)fail();log(u,"session.login");return issue(u)},
  claim(input){limit();const i=state.invites.find(x=>!x.used&&!x.revoked&&x.expires>now()&&safeEq(digest(String(input.code||"")),x.hash));if(!i)fail();const u=create(input,i.role);i.used=true;log(u,"invite.claim",i.id);return issue(u)},
  logout(req){sessions.delete(digest(find(req)));return COOKIE+"=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0"},
  list(){return state.users.map(userView)},
  invite(actor,role){if(!has(actor,"team")||!Object.hasOwn(ROLE_NAMES,role)||role==="ceo")throw Object.assign(Error("Permiso o rol inválido."),{statusCode:403});
   if(state.users.length>=100||state.invites.filter(i=>!i.used&&!i.revoked&&i.expires>now()).length>=30)throw Error("Límite de cuentas o invitaciones activas.");
   const code=newSecret(),i={id:randomUUID(),role,hash:digest(code),expires:now()+24*60*60*1000,used:false,revoked:false};state.invites.push(i);log(actor,"invite.create",i.id);return {code,role,expires:new Date(i.expires).toISOString()}},
  deactivate(actor,id){if(!has(actor,"team")||actor.id===id)throw Object.assign(Error("No puede desactivar esa cuenta."),{statusCode:403});const u=state.users.find(x=>x.id===id&&x.role!=="ceo");if(!u)throw Error("Usuario no encontrado");u.active=false;for(const [k,s] of sessions)if(s.userId===id)sessions.delete(k);log(actor,"account.deactivate",id);return userView(u)},
  revokeInvite(actor,id){if(!has(actor,"team"))throw Object.assign(Error("Permiso insuficiente."),{statusCode:403});const i=state.invites.find(x=>x.id===id&&!x.used&&!x.revoked);if(!i)throw Error("Invitación no disponible.");i.revoked=true;log(actor,"invite.revoke",id)},
  invites(){return state.invites.filter(i=>!i.used&&!i.revoked&&i.expires>now()).map(i=>({id:i.id,role:i.role,expires:new Date(i.expires).toISOString()}))},
  audit(){return state.audit.slice(-200).reverse()},
  record(actor,action,target){log(actor,action,target)}
 };
}

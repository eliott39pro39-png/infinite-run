import http from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import {randomBytes,scryptSync,timingSafeEqual} from 'node:crypto';
import {readFileSync,mkdirSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=dirname(fileURLToPath(import.meta.url));
const dbpath=process.env.DB_PATH||resolve(root,'data/game.sqlite');mkdirSync(dirname(dbpath),{recursive:true});
const db=new DatabaseSync(dbpath);db.exec(`PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,name TEXT UNIQUE COLLATE NOCASE,pass TEXT,save TEXT DEFAULT '{}',best INTEGER DEFAULT 0); CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,uid INTEGER,expires INTEGER); CREATE TABLE IF NOT EXISTS runs(id TEXT PRIMARY KEY,uid INTEGER,started INTEGER,seed INTEGER);`);
const rooms=new Map();const token=()=>randomBytes(24).toString('hex');const hash=(p,s)=>scryptSync(p,s,64).toString('hex');
const reply=(res,status,data)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data))};
async function body(req){let s='';for await(const c of req){s+=c;if(s.length>16000)throw Error('Requête trop grande')}return JSON.parse(s||'{}')}
const safeNum=(x,max)=>Number.isFinite(x)?Math.max(0,Math.min(max,Math.floor(x))):0;
const publicFiles={'/':'index.html','/game.js':'game.js','/style.css':'style.css'};
const server=http.createServer(async(req,res)=>{try{const path=new URL(req.url,'http://localhost').pathname;
if(req.method==='GET'&&publicFiles[path]){const f=publicFiles[path];res.writeHead(200,{'Content-Type':f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.js')?'text/javascript; charset=utf-8':'text/css; charset=utf-8','X-Content-Type-Options':'nosniff'});return res.end(readFileSync(resolve(root,'public',f)))}
const now=Date.now();const auth=req.headers.authorization?.replace(/^Bearer /,'');const user=auth&&db.prepare('SELECT users.* FROM users JOIN sessions ON users.id=sessions.uid WHERE token=? AND expires>?').get(auth,now);
if(path==='/api/leaderboard'&&req.method==='GET')return reply(res,200,db.prepare('SELECT name,best FROM users ORDER BY best DESC LIMIT 50').all());
if(req.method!=='POST')return reply(res,404,{error:'Introuvable'});
const b=await body(req);
if(path==='/api/register'||path==='/api/login'){const name=String(b.name||'').trim(),pass=String(b.password||'');if(!/^[a-zA-Z0-9_-]{3,20}$/.test(name)||pass.length<8||pass.length>128)return reply(res,400,{error:'Pseudo : 3–20 caractères. Mot de passe : 8–128 caractères.'});let u=db.prepare('SELECT * FROM users WHERE name=?').get(name);if(path.endsWith('register')){if(u)return reply(res,409,{error:'Pseudo déjà utilisé'});const salt=token();db.prepare('INSERT INTO users(name,pass) VALUES(?,?)').run(name,salt+':'+hash(pass,salt));u=db.prepare('SELECT * FROM users WHERE name=?').get(name)}else{if(!u)return reply(res,401,{error:'Identifiants incorrects'});const [s,h]=u.pass.split(':');if(!timingSafeEqual(Buffer.from(h,'hex'),Buffer.from(hash(pass,s),'hex')))return reply(res,401,{error:'Identifiants incorrects'})}const t=token();db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(t,u.id,now+30*86400000);return reply(res,200,{token:t,name:u.name,save:JSON.parse(u.save),best:u.best})}
if(!user)return reply(res,401,{error:'Connecte-toi d’abord'});
if(path==='/api/save'){const save=b.save;if(!save||typeof save!=='object')return reply(res,400,{error:'Sauvegarde invalide'});db.prepare('UPDATE users SET save=? WHERE id=?').run(JSON.stringify(save),user.id);return reply(res,200,{ok:true})}
if(path==='/api/run/start'){const id=token(),seed=safeNum(b.seed,2147483647)||Math.floor(Math.random()*2147483647);db.prepare('DELETE FROM runs WHERE uid=?').run(user.id);db.prepare('INSERT INTO runs VALUES(?,?,?,?)').run(id,user.id,now,seed);return reply(res,200,{id,seed})}
if(path==='/api/run/end'){const r=db.prepare('SELECT * FROM runs WHERE id=? AND uid=?').get(String(b.id),user.id);if(!r)return reply(res,400,{error:'Partie inconnue'});const seconds=(now-r.started)/1000;const score=safeNum(b.score,100000000);if(score>Math.ceil(seconds*100+100)||seconds>86400)return reply(res,400,{error:'Score incohérent'});db.prepare('DELETE FROM runs WHERE id=?').run(r.id);db.prepare('UPDATE users SET best=MAX(best,?) WHERE id=?').run(score,user.id);return reply(res,200,{ok:true})}
if(path==='/api/room/create'){let code=randomBytes(3).toString('hex').toUpperCase();rooms.set(code,{host:user.id,seed:Math.floor(Math.random()*2147483647),start:0,players:new Map([[user.id,{name:user.name,seen:now,score:0,lane:1}]])});return reply(res,200,{code})}
if(path.startsWith('/api/room/')){const code=String(b.code||'').toUpperCase(),r=rooms.get(code);if(!r)return reply(res,404,{error:'Salon introuvable'});for(const [id,p] of r.players)if(now-p.seen>120000)r.players.delete(id);if(!r.players.has(user.id)){if(path!='/api/room/join'||r.start||r.players.size>=8)return reply(res,403,{error:'Salon indisponible'});r.players.set(user.id,{name:user.name,score:0,lane:1,seen:now})}const p=r.players.get(user.id);p.seen=now;if(path.endsWith('/start')){if(r.host!==user.id)return reply(res,403,{error:'Seul l’hôte peut lancer'});if(!r.start)r.start=now+3500}if(path.endsWith('/state')){p.score=safeNum(b.score,100000000);p.lane=safeNum(b.lane,2);p.dead=!!b.dead}return reply(res,200,{code,seed:r.seed,start:r.start,now,host:r.host===user.id,players:[...r.players.values()].map(({name,score,lane,dead})=>({name,score,lane,dead}))})}
return reply(res,404,{error:'Introuvable'});}catch(e){return reply(res,400,{error:'Requête invalide'})}});
setInterval(()=>{const n=Date.now();for(const [k,r] of rooms)if([...r.players.values()].every(p=>n-p.seen>120000))rooms.delete(k);db.prepare('DELETE FROM sessions WHERE expires<?').run(n)},60000).unref();
server.listen(Number(process.env.PORT||3000),'0.0.0.0',()=>console.log('INFINITE RUN : http://localhost:'+server.address().port));

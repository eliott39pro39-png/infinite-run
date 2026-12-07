import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
test('Postgres: concurrent course submissions and idempotent retry',{timeout:90000},async()=>{
 assert.ok(process.env.DATABASE_URL,'Use an isolated test database');
 const env={...process.env,PORT:'0'};delete env.DB_PATH;const proc=spawn(process.execPath,['server.mjs'],{env});proc.stderr.pipe(process.stderr);
 try{const port=await new Promise((ok,no)=>{proc.stdout.on('data',d=>{const m=String(d).match(/localhost:(\d+)/);if(m)ok(m[1])});proc.once('exit',()=>no(Error('server exited')))});async function api(path,data,token){const res=await fetch('http://127.0.0.1:'+port+'/api/'+path,{method:data===undefined?'GET':'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...(data===undefined?{}:{body:JSON.stringify(data)}),signal:AbortSignal.timeout(20000)});return [res.status,await res.json()]}
 const users=await Promise.all(Array.from({length:8},(_,i)=>api('register',{name:'PgRunner'+i,password:'password123'})));for(const u of users)assert.equal(u[0],200,JSON.stringify(u[1]));
 const tickets=await Promise.all(users.map(u=>api('run/start',{version:'6.0'},u[1].token)));for(const r of tickets)assert.equal(r[0],200,JSON.stringify(r[1]));
 const submit=i=>api('run/end',{id:tickets[i][1].id,frames:60,actions:[]},users[i][1].token);const results=await Promise.all([...users.map((_,i)=>submit(i)),submit(0),submit(0)]);for(const r of results)assert.equal(r[0],200,JSON.stringify(r[1]));assert.equal(results.filter(r=>r[1].alreadyVerified).length,2);
 for(const u of users){const r=await api('login',{name:u[1].name,password:'password123'});assert.equal(r[0],200);assert.equal(r[1].save.runs,1)}
 }finally{proc.kill()}
});

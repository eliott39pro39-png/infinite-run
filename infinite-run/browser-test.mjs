import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {chromium,webkit,devices} from 'playwright';
test('Mobile browsers: solo pause, reload recovery and scrolling dialogs',{timeout:150000},async()=>{
 const dir=mkdtempSync(join(tmpdir(),'ir-browser-'));const proc=spawn(process.execPath,['server.mjs'],{env:{...process.env,PORT:'0',DB_PATH:join(dir,'test.sqlite')}});
 try{
 const port=await new Promise((ok,no)=>{proc.stdout.on('data',d=>{const m=String(d).match(/localhost:(\d+)/);if(m)ok(m[1])});proc.once('exit',()=>no(Error('server exited')))});
 for(const [engine,profile] of [[chromium,'Pixel 7'],[webkit,'iPhone 13']]){
 const browser=await engine.launch({headless:true});try{
 const page=await browser.newPage({...devices[profile]});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:'+port);await page.locator('#play').click();await page.locator('#pause').waitFor({state:'visible'});await page.waitForTimeout(300);await page.locator('#pause').click();await page.getByRole('heading',{name:'Pause',exact:true}).waitFor();const before=await page.evaluate(()=>JSON.parse(localStorage.getItem('ir-paused-solo-v1')));assert.ok(before.state.frames>0);
 await page.reload();await page.getByRole('heading',{name:'Pause',exact:true}).waitFor();const after=await page.evaluate(()=>JSON.parse(localStorage.getItem('ir-paused-solo-v1')));assert.equal(after.state.frames,before.state.frames);assert.equal(after.rng,before.rng);
 await page.getByRole('button',{name:'Quitter la course',exact:true}).click();await page.getByRole('button',{name:'Menu principal',exact:true}).click();await page.locator('[data-panel="shop"]').click();const panel=page.locator('#modal .panel');await panel.waitFor();await panel.evaluate(e=>{e.scrollTop=e.scrollHeight});const close=page.locator('#close');assert.ok(await close.isVisible());const bounds=await close.boundingBox();const view=page.viewportSize();assert.ok(bounds.y>=0&&bounds.y+bounds.height<=view.height);await close.click();await page.locator('#modal').waitFor({state:'hidden'});assert.deepEqual(errors,[]);
 const player='Mobile'+profile.replace(/[^a-zA-Z0-9]/g,'');await page.evaluate(async name=>{const r=await fetch('/api/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name,password:'mobileTest123'})});const j=await r.json();if(!r.ok)throw Error(j.error);localStorage.setItem('ir-auth',JSON.stringify({name:j.name,token:j.token}));localStorage.setItem('ir-save',JSON.stringify(j.save));localStorage.setItem('ir-save-owner',j.name)},player);
 await page.reload();await page.locator('#play').click();await page.locator('#pause').waitFor({state:'visible'});await page.waitForTimeout(500);await page.locator('#pause').click();await page.getByRole('heading',{name:'Pause',exact:true}).waitFor();const official=await page.evaluate(()=>JSON.parse(localStorage.getItem('ir-paused-solo-v1')));assert.ok(official.state.id);assert.ok(official.state.frames>0);
 await page.evaluate(()=>{const a=JSON.parse(localStorage.getItem('ir-auth'));a.token='expired-test-token';localStorage.setItem('ir-auth',JSON.stringify(a))});await page.reload();await page.getByRole('button',{name:'Me reconnecter',exact:true}).click();assert.equal(await page.locator('#login-username').inputValue(),player);await page.locator('#login-password').fill('mobileTest123');await page.getByRole('button',{name:'Me connecter',exact:true}).click();await page.getByRole('button',{name:'Reprendre',exact:true}).waitFor();const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('ir-paused-solo-v1')));assert.equal(saved.state.id,official.state.id);assert.equal(saved.state.frames,official.state.frames);
 await page.getByRole('button',{name:'Quitter la course',exact:true}).click();await page.waitForFunction(()=>/Validé|déjà enregistrée/.test(document.getElementById('verified-score')?.textContent||''));assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('ir-save')).runs),1);assert.deepEqual(errors,[]);

 // Test-only module hook in isolated browser. Never served by production.
 const fast=await browser.newPage({...devices[profile]});const fastErrors=[];fast.on('pageerror',e=>fastErrors.push(e.message));await fast.route('**/game.js?*',async route=>{const response=await route.fetch();await route.fulfill({response,body:(await response.text())+'\nwindow.__speedTest={start:async()=>{await start(123,0,null,{map:[["coin","coin","coin"]],spacing:14,biome:3});run.t=300;run.d=12000;run.next=12010;run.objects=[];updateRunHud()},state:()=>({frames:run.frames,d:run.d,speed:speed(run.t),lane:run.lane,mode,quality:lowDetail(),pixels:canvas.width*canvas.height})};'})});
 await fast.goto('http://127.0.0.1:'+port);await fast.waitForFunction(()=>!!window.__speedTest);await fast.evaluate(()=>window.__speedTest.start());const first=await fast.evaluate(()=>window.__speedTest.state());assert.equal(first.speed,67.5);assert.equal(first.quality,true);assert.ok(first.pixels<=552000);
 await fast.locator('[data-move="right"]').tap();await fast.waitForTimeout(1400);const second=await fast.evaluate(()=>window.__speedTest.state());assert.equal(second.mode,'running');assert.equal(second.lane,2);assert.ok(second.frames>first.frames+15);assert.ok(second.d>first.d+15);assert.equal(second.speed,67.5);await fast.locator('#pause').tap();await fast.getByRole('heading',{name:'Pause',exact:true}).waitFor();assert.deepEqual(fastErrors,[]);await fast.close();


 }finally{await browser.close()}}
 }finally{proc.kill();rmSync(dir,{recursive:true,force:true})}
});

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {chromium,webkit,devices} from 'playwright';
test('Mobile browsers: solo pause, reload recovery and scrolling dialogs',{timeout:90000},async()=>{
 const dir=mkdtempSync(join(tmpdir(),'ir-browser-'));const proc=spawn(process.execPath,['server.mjs'],{env:{...process.env,PORT:'0',DB_PATH:join(dir,'test.sqlite')}});
 try{
 const port=await new Promise((ok,no)=>{proc.stdout.on('data',d=>{const m=String(d).match(/localhost:(\d+)/);if(m)ok(m[1])});proc.once('exit',()=>no(Error('server exited')))});
 for(const [engine,profile] of [[chromium,'Pixel 7'],[webkit,'iPhone 13']]){
 const browser=await engine.launch({headless:true});try{
 const page=await browser.newPage({...devices[profile]});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:'+port);await page.locator('#play').click();await page.locator('#pause').waitFor({state:'visible'});await page.waitForTimeout(300);await page.locator('#pause').click();await page.getByRole('heading',{name:'Pause',exact:true}).waitFor();const before=await page.evaluate(()=>JSON.parse(localStorage.getItem('ir-paused-solo-v1')));assert.ok(before.state.frames>0);
 await page.reload();await page.getByRole('heading',{name:'Pause',exact:true}).waitFor();const after=await page.evaluate(()=>JSON.parse(localStorage.getItem('ir-paused-solo-v1')));assert.equal(after.state.frames,before.state.frames);assert.equal(after.rng,before.rng);
 await page.getByRole('button',{name:'Quitter la course',exact:true}).click();await page.getByRole('button',{name:'Menu principal',exact:true}).click();await page.locator('[data-panel="shop"]').click();const panel=page.locator('#modal .panel');await panel.waitFor();await panel.evaluate(e=>{e.scrollTop=e.scrollHeight});const close=page.locator('#close');assert.ok(await close.isVisible());const bounds=await close.boundingBox();const view=page.viewportSize();assert.ok(bounds.y>=0&&bounds.y+bounds.height<=view.height);await close.click();await page.locator('#modal').waitFor({state:'hidden'});assert.deepEqual(errors,[]);
 }finally{await browser.close()}}
 }finally{proc.kill();rmSync(dir,{recursive:true,force:true})}
});

// Run after building the test page. The page clock is manual, the input is real.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { readFile, mkdir } from 'node:fs/promises';

const out = process.env.NO_GL?'tests/output/low-classes':'tests/output/classes';
await mkdir(out, { recursive: true });
const html = await readFile('dist/Test.html');
const browser = await chromium.launch({
  executablePath:process.env.CHROME||'/usr/bin/chromium',headless:true,
  args: [process.env.NO_GL?'--disable-webgl':'--enable-unsafe-swiftshader','--disable-dev-shm-usage']
});
const page = await browser.newPage({ offline:true,viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', err => errors.push(String(err)));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
page.setDefaultTimeout(80000);
const url = 'http://127.0.0.1:8137/';
await page.route('**/*', route => route.request().url()===url ?
  route.fulfill({contentType:'text/html',body:html}) : route.abort());
const action = a => page.locator('[data-act="'+a+'"]').first();
const pick = a => action(a).click();
const shot = name => page.screenshot({ animations:'disabled',path: out+'/'+name+'.png' });
const inspect = () => page.evaluate(() => {
  const g = window.__game;
  return {role:g.save.role??0, run:!!g.save.run, mode:g.screen, hero:g.engine?.data?.hero,
    shots:g.engine?.data?.shots, damage:g.stage?.meter?.total, power:g.engine?.data?.power, buff:g.engine?.data?.buff};
});
const step = n => page.evaluate(n => {
  const g = window.__game;
  for (let i=0;i<n;i++) g.play(1/90,null,i===n-1);
},n);
const hold = async (key,n) => {
  await page.keyboard.down(key);
  await step(n);
  await page.keyboard.up(key);
};
const aim = async (x,z) => {
  const p = await page.evaluate(([x,z]) => window.__game.view.project(x,1.05,z),[x,z]);
  assert.ok(p && Number.isFinite(p.x) && Number.isFinite(p.y));
  await page.mouse.move(p.x,p.y);
};
const boot = async () => {
  await page.goto(url);
  await page.waitForFunction(() => !!window.__game);
  await page.evaluate(()=>{ const g=window.__game; g.manual=true; g.setOption('muted',true); });
  await action('classes').waitFor({state:'visible'});
};
try {
  await boot();
  assert.equal((await inspect()).role,0,'first character must be a Warrior');
  await shot('title');
  await pick('classes');
  for (let id=0;id<5;id++) {
    await pick('view-role:'+id);
    await shot('class-'+id);
  }
  await pick('view-role:2');
  await page.setViewportSize({width:1024,height:600});
  await shot('small-gallery');
  await pick('pick-role:2');
  assert.equal((await inspect()).role,2);
  await page.setViewportSize({width:1280,height:800});
  await boot();
  assert.equal((await inspect()).role,2,'class stays selected after reload');
  await pick('armory');
  await pick('armtab:arts');
  await shot('archer-arts');
  await pick('armtab:discipline');
  await shot('archer-discipline');
  await page.keyboard.press('Escape');
  await pick('practice');
  await pick('tier:max');
  await pick('spar:dummy');
  await page.locator('body[data-page="play"]').waitFor();
  await step(3);
  assert.equal(await page.locator('#compat-world').count(),process.env.NO_GL?1:0);
  const start = (await inspect()).hero;
  await aim(start.x+3.2,start.z-1);
  await page.mouse.down();
  await step(23);
  await page.mouse.up();
  const miss = await inspect();
  assert.ok(miss.shots.some(s=>s.kind===7 && s.dx>0.8),
    'a deliberate miss must send the arrow to the right');
  await step(90);
  assert.equal((await inspect()).damage,0,'a miss must stay a miss');
  await aim(0,3);
  await page.mouse.down();
  await step(24);
  await page.mouse.up();
  await step(58);
  assert.ok((await inspect()).damage>0,'correct aim should hit the dummy');
  await aim(start.x+3.2,start.z-1);
  await page.keyboard.down('Tab');
  await step(3);
  await shot('landing');
  await page.keyboard.up('Tab');
  await hold('e',1);
  await step(96);
  const air=(await inspect()).hero;
  assert.ok(Math.abs(air.x-start.x)<0.08 && start.z-air.z>5,'camera should be independent of aim');
  await hold('g',1);
  await step(5);
  const power=await inspect();
  assert.ok(power.buff>0 && power.power>0,'Quickdraw should start its buff and cooldown');
  await page.keyboard.press('i');
  await pick('armtab:discipline');
  await pick('path:0');
  await shot('training-path');
  await boot();
  assert.equal((await inspect()).role,2);
  await pick('begin');
  await page.locator('body[data-page="play"]').waitFor();
  await step(4);
  await page.keyboard.press('Escape');
  await pick('title');
  await pick('classes');
  await pick('view-role:1');
  assert.ok(await action('pick-role:1').isDisabled(),'prevent switching mid-run');
  assert.ok(await action('try-role:1').isEnabled(),'allow trying another role in practice');
  await pick('try-role:1');
  await pick('spar:dummy');
  await page.locator('body[data-page="play"]').waitFor();
  await step(4);
  assert.equal(await page.evaluate(()=>window.__game.kit.role),1,'hall should actually equip the Paladin');
  await boot();
  assert.equal((await inspect()).role,2);
  assert.ok((await inspect()).run,'training must preserve resume');
  assert.deepEqual(errors,[]);
  console.log('PASS class portraits, persistence, manual hit and miss, camera leap, power, discipline and protected active run');
} catch(e) {
  console.error(await inspect().catch(()=>null), errors);
  await shot('error').catch(()=>{});
  throw e;
} finally { await browser.close(); }

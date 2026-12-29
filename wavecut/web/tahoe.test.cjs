'use strict';
// Exercise Tahoe's real shell with an isolated, in-memory profile and simulated microphone.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const origin='http://127.0.0.1:8754', browser=await chromium.launch({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});
 try{
  const context=await browser.newContext({viewport:{width:1440,height:960},serviceWorkers:'block'});
  const page=await context.newPage();
  page.setDefaultTimeout(12000);
  page.on('pageerror',e=>console.warn('Shell error',e.message));
  await page.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
  await page.goto(origin+'/tahoe84/',{waitUntil:'domcontentloaded'});
  const launch=page.locator('#wavecutLauncher');
  await page.waitForFunction(()=>typeof canUseDesktopApps==='function'&&!!document.querySelector('#wavecutLauncher').onpointerup);
  assert.equal(await launch.isVisible(),false);
  await page.evaluate(()=>{
    state.profile={authenticated:true,anonymous:false,email:'wavecut-test@example.invalid'};
    firebaseRuntime.currentAccess={pro:false};updateShellAccess();openDesktopApp('wavecut');
  });
  assert.equal(await page.locator('#wavecutWindow').isVisible(),false);
  await page.evaluate(()=>{firebaseRuntime.currentAccess={pro:true};updateShellAccess()});
  await launch.waitFor({state:'visible'});
  await page.waitForTimeout(250);
  assert.equal(await page.locator('#wavecutFrame').getAttribute('src'),'about:blank');
  await launch.click();
  const windowEl=page.locator('#wavecutWindow');
  await windowEl.waitFor({state:'visible'});
  const frame=page.frameLocator('#wavecutFrame');
  const record=frame.locator('#transport [data-act=record]');
  await record.waitFor({state:'visible'});
  const actual=page.frames().find(f=>f.url()===origin+'/tahoe84/wavecut/');
  assert(actual);
  await record.click();
  await actual.waitForFunction(()=>recording?.frames>=16384&&document.querySelector('#takePlot'));
  await page.waitForSelector('#wavecutLauncher.recording');
  await frame.locator('#recbar [data-act=finish]').click();
  await actual.waitForFunction(()=>!recording&&!busy&&lengthFrames>=16384);
  await page.waitForSelector('#wavecutLauncher.recording',{state:'detached'});
  const count=await actual.evaluate(()=>lengthFrames);
  await page.click('#wavecutMin');
  await windowEl.waitFor({state:'hidden'});
  await launch.click();
  assert.equal(await actual.evaluate(()=>lengthFrames),count);
  await page.click('#wavecutZoom');
  assert.equal(await windowEl.getAttribute('data-zoomed'),'1');
  await page.click('#wavecutZoom');
  const h=page.locator('#wavecutWindow .desktop-app-resize.se');
  const size=await windowEl.boundingBox(),r=await h.boundingBox();
  await page.mouse.move(r.x+r.width/2,r.y+r.height/2);
  await page.mouse.down();await page.mouse.move(r.x-50,r.y-50,{steps:8});await page.mouse.up();
  assert((await windowEl.boundingBox()).width<size.width-10);
  await frame.locator('#mtSwitch').click();
  await frame.locator('#mt .mtBar').waitFor({state:'visible'});
  let prompted=false;
  page.once('dialog',d=>{prompted=true;return d.dismiss()});
  await page.click('#wavecutClose');
  assert(prompted&&await windowEl.isVisible());
  page.once('dialog',d=>d.accept());
  await page.click('#wavecutClose');
  assert.equal(await page.locator('#wavecutFrame').getAttribute('src'),'about:blank');
  assert.equal(await windowEl.isVisible(),false);
  console.log('PASS Pro gate, lazy launch, capture, recording indicator, restore, zoom, resize, multitrack, discard protection and close');
  // The web link works before publication. Gate installer links on all five real assets.
  await page.click('#pspro-desktop-get');
  await page.locator('#wavecut-software').waitFor();
  assert.equal(await page.locator('#pspro-download-box a[href*="wavecut-v1.3.0-preview8/"]').count(),0);
  await page.keyboard.press('Escape');
  const tag='wavecut-v1.3.0-preview8',names=['Windows-x64.msi','Windows-x64.zip','macOS-arm64.dmg','macOS-x86_64.dmg'].map(n=>'Wavecut-1.3.0-preview8-'+n);
  names.push('SHA256SUMS.txt');
  await page.route('https://api.github.com/repos/thythet/thythet/releases?per_page=100',route=>route.fulfill({json:[{
    tag_name:tag,prerelease:true,published_at:'2026-12-29',assets:names.map(name=>({name,state:'uploaded',size:1024,
     browser_download_url:'https://github.com/thythet/thythet/releases/download/'+tag+'/'+name}))
  }]}));
  await page.click('#pspro-desktop-get');
  await page.locator('#pspro-download-box a[href*="wavecut-v1.3.0-preview8/SHA256SUMS.txt"]').waitFor();
  const section=page.locator('#wavecut-software');
  await section.scrollIntoViewIfNeeded();
  assert.equal(await section.locator('a').getAttribute('href'),'wavecut/');
  const links=await page.locator('#pspro-download-box a').evaluateAll(nodes=>nodes.map(n=>n.href));
  assert.equal(links.filter(l=>/wavecut-v1.3.0-preview8\/Wavecut-.*\.(zip|msi|dmg)$/.test(l)).length,4);
  assert(links.some(l=>l.includes('wavecut-v1.3.0-preview8/SHA256SUMS.txt')));
  assert(links.some(l=>l.includes('bibleapp-v')));
  assert(links.some(l=>l.toLowerCase().includes('powerslidesuper')));
  console.log('PASS Get Software web, four installers, SHA-256 and existing apps');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

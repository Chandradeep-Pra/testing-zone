import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
const base = process.env.COURSE_TEST_BASE_URL || 'http://127.0.0.1:3101';
if (!['localhost','127.0.0.1'].includes(new URL(base).hostname)) throw new Error('Only local fixture tests are allowed');
const artifacts = path.resolve('.course-test-artifacts');
fs.mkdirSync(artifacts,{recursive:true});
const chrome = ['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(fs.existsSync);
const browser = await puppeteer.launch({executablePath:chrome,headless:true,args:['--autoplay-policy=no-user-gesture-required']});
let activePage;
try {
  const creator = await browser.newPage();
  const bytes = await creator.evaluate(async () => {
    const canvas = document.createElement('canvas'); canvas.width=640; canvas.height=360;
    const context=canvas.getContext('2d'); const chunks=[];
    const recorder=new MediaRecorder(canvas.captureStream(5),{mimeType:'video/webm;codecs=vp8'});
    recorder.ondataavailable=e=>chunks.push(e.data);
    const done=new Promise(resolve=>recorder.onstop=resolve);
    recorder.start();
    for(let frame=0;frame<45;frame++) {
      context.fillStyle='#071014';context.fillRect(0,0,640,360);
      context.fillStyle='#94a3b8';context.font='16px sans-serif';context.textAlign='center';
      context.fillText('Video playback test',320,180);
      await new Promise(resolve=>setTimeout(resolve,200));
    }
    recorder.stop();await done;
    return Array.from(new Uint8Array(await new Blob(chunks).arrayBuffer()));
  });
  const media=Buffer.from(bytes); await creator.close();
  for(const [width,theme] of [[390,'dark'],[390,'light'],[1440,'dark'],[320,'light'],[768,'dark']]) {
    console.log(`Checking ${width}px ${theme}`);
    const context=await browser.createBrowserContext();
    const page=await context.newPage();activePage=page;
    await page.setViewport({width,height:width<500?844:1000,hasTouch:width<500,isMobile:width<500});
    await page.evaluateOnNewDocument(theme=>{
      localStorage.setItem('urologics-testing-zone-theme',theme);
      localStorage.setItem('urologics-testing-zone-auth',JSON.stringify({uid:'fixture',email:'fixture@example.test',name:'Course Tester',idToken:'fixture-token',refreshToken:'fixture-refresh',expiresAt:Date.now()+3600000,tier:'paid',activeCourseIds:[]}));
    },theme);
    const errors=[];page.on('console',m=>{if(m.text().includes('COURSE_RESUME'))console.log(m.text())});page.on('pageerror',e=>errors.push(e.message));
    const titles=['Introduction to urological assessment','Bladder cancer: diagnosis and staging','Flexible cystoscopy: clinical technique','Renal imaging essentials','Restricted surgical masterclass','YouTube case discussion'];
    const videos=Array.from({length:16},(_,i)=>({id:`lesson-${i+1}`,title:titles[i]||`Clinical case discussion ${i+1}`,sectionId:'urology',provider:i===5?'youtube':'storage',durationSeconds:9,access:{allowed:i!==4,mode:i===4?'locked':'full'}}));
    const rows=new Map([
      ['lesson-1',{videoId:'lesson-1',watchedSeconds:9,durationSeconds:9,lastPositionSeconds:9,percentComplete:100,completed:true}],
      ['lesson-2',{videoId:'lesson-2',watchedSeconds:3,durationSeconds:9,lastPositionSeconds:2,percentComplete:33.33,completed:false}],
    ]);
    let rejectLesson=false,certificateState='locked'; const writes=[];
    await page.setRequestInterception(true);
    page.on('request',request=>void(async()=>{
      const url=new URL(request.url());
      const json=(body,status=200)=>request.respond({status,contentType:'application/json',body:JSON.stringify(body)});
      if(url.pathname.endsWith('/api/urologics/access')) return json({tier:'paid',profile:{uid:'fixture',email:'fixture@example.test',name:'Course Tester'}});
      if(url.pathname.endsWith('/videos/library')) return json({sections:[{id:'urology',title:'Urology Core Curriculum',videoCount:videos.length,videos},{id:'other',title:'Unrelated Course',videoCount:1,videos:[{...videos[0],id:'other-video',title:'Unrelated lesson'}]}]});
      if(url.pathname.endsWith('/me/video-progress')) return json({items:[...rows.values()]});
      if(url.pathname.endsWith('/me/certificates')) return json({courses:[{courseId:'enrollment',title:'Urology Core Curriculum',lastVideoId:'lesson-16',remaining:certificateState==='locked'?15:0,eligible:certificateState==='eligible',endsAt:'2099-01-01T00:00:00Z'}],certificates:certificateState==='issued'?[{id:'award',kind:'course',sourceId:'enrollment',title:'Urology Core Curriculum',delivery:'sent'}]:[]});
      if(url.pathname.endsWith('/play')) {
        const id=url.pathname.split('/').at(-2); const video=videos.find(v=>v.id===id);
        if(rejectLesson&&id==='lesson-4')return json({error:'Unable to prepare this lesson.'},403);
        await new Promise(resolve=>setTimeout(resolve,150));
        return json({video,playback:video.provider==='youtube'?{provider:'youtube',url:'https://www.youtube.com/embed/fixture'}:{provider:'storage',url:`https://storage.test/${id}.webm`,expiresAt:Date.now()+900000}});
      }
      if(url.pathname.endsWith('/progress')&&request.method()==='POST') {
        const id=url.pathname.split('/').at(-2);const body=JSON.parse(request.postData());writes.push({id,...body});
        const prev=rows.get(id);const watched=Math.max(prev?.watchedSeconds||0,body.watchedSeconds);
        const progress={videoId:id,...body,watchedSeconds:watched,percentComplete:Math.min(100,100*watched/body.durationSeconds),completed:prev?.completed||body.completed||watched/body.durationSeconds>=0.9};rows.set(id,progress);return json({progress});
      }
      if(url.hostname==='storage.test')return request.respond({status:200,contentType:'video/webm',headers:{'access-control-allow-origin':'*'},body:media});
      if(url.pathname.includes('/api/'))return json({});
      if(url.hostname==='www.youtube.com')return request.respond({status:200,contentType:'text/html',body:'<body style="background:black;color:white">YouTube provider fixture</body>'});
      if(url.origin!==base&&!['data:','blob:'].includes(url.protocol))return request.abort();
      return request.continue();
    })().catch(e=>{if(!/already handled|Invalid InterceptionId|Target closed/i.test(e.message))errors.push(e.message)}));
    const open=async(id='lesson-2')=>{await page.goto(`${base}/web/courses/urology-core-curriculum--urology?lesson=${id}`,{waitUntil:'networkidle0'});await page.waitForSelector('video');await page.waitForFunction(()=>document.querySelector('video').readyState>=2);await page.$eval('video',v=>v.pause());};
    const clickLabel=label=>page.click(`[aria-label="${label}"]`);
    const openContents=async()=>{if(width<1024){await page.evaluate(()=>[...document.querySelectorAll('button')].find(b=>b.textContent.startsWith('Lesson contents')).click());await page.waitForSelector('dialog[open]');}};
    const selectLesson=async(title)=>{await page.evaluate(title=>[...document.querySelectorAll('nav[aria-label="Course lessons"] button')].find(b=>b.textContent.includes(title)&&b.getClientRects().length).click(),title);};
    await open();
    assert.equal(await page.evaluate(()=>document.body.textContent.includes('Unrelated lesson')),false);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
    console.log('Initial media',await page.$eval('video',v=>({position:v.currentTime,duration:v.duration,ready:v.readyState})));assert.ok(await page.$eval('video',v=>v.currentTime>=2),'restores saved position');
    await page.screenshot({path:path.join(artifacts,`course-${width}-${theme}.png`),fullPage:true});
    await openContents();
    const scope=width<1024?'dialog[open]':'aside';
    assert.ok(await page.$(`${scope} [aria-label="Completed"]`));
    assert.ok(await page.$(`${scope} [aria-label="Not started"]`));
    await page.screenshot({path:path.join(artifacts,`lessons-${width}-${theme}.png`),fullPage:true});
    await page.type(`${scope} input[type="search"]`,'not-a-lesson');
    assert.ok(await page.$eval(scope,e=>e.textContent.includes('No lessons match')));
    await page.$eval(`${scope} input[type="search"]`,e=>{const setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;setter.call(e,'');e.dispatchEvent(new Event('input',{bubbles:true}));});
    if(width<1024){await page.keyboard.press('Escape');await page.waitForFunction(()=>!document.querySelector('dialog[open]'));assert.ok(await page.evaluate(()=>document.activeElement.textContent.includes('Lesson contents')));await openContents();}
    await selectLesson(titles[2]);
    await page.waitForFunction(()=>document.querySelector('video')?.src.includes('lesson-3'));
    await page.$eval('video',v=>{v.loop=true;void v.play();});
    assert.equal(await page.$('dialog[open]'),null);
    await page.mouse.move(0,0);
    await page.waitForFunction(()=>document.querySelector('[data-player-controls]')?.getAttribute('aria-hidden')==='true',{timeout:10000});
    await page.$eval('video',v=>v.pause());
    await clickLabel('Playback settings');await page.select('select[aria-label="Playback speed"]','1.5');
    assert.equal(await page.$eval('video',v=>v.playbackRate),1.5);
    await page.evaluate(()=>[...document.querySelectorAll('button')].find(b=>b.textContent==='Done').click());
    await clickLabel('Mute');assert.equal(await page.$eval('video',v=>v.muted),true);
    await clickLabel('Unmute');
    await clickLabel('Enter fullscreen');
    await page.waitForFunction(()=>!!document.fullscreenElement);
    await clickLabel('Open lesson contents');await page.waitForSelector('dialog[open]');
    await page.screenshot({path:path.join(artifacts,`fullscreen-${width}-${theme}.png`)});
    await selectLesson(titles[0]);await page.waitForFunction(()=>document.querySelector('video')?.src.includes('lesson-1'));
    assert.equal(await page.evaluate(()=>!!document.fullscreenElement),true,'lesson switching keeps fullscreen');
    await page.$eval('video',v=>v.pause());await clickLabel('Exit fullscreen');
    await page.waitForFunction(()=>!document.fullscreenElement);
    assert.ok(rows.get('lesson-3')?.watchedSeconds>0,'watch time persisted on switch');
    await page.reload({waitUntil:'networkidle0'});await page.waitForSelector('video');
    assert.ok(page.url().includes('lesson=lesson-1'),'deep link survives reload');
    if(width===390&&theme==='dark'){
      rejectLesson=true;await openContents();await selectLesson(titles[3]);await page.waitForSelector('[role="alert"]');
      rejectLesson=false;await page.evaluate(()=>[...document.querySelectorAll('button')].find(b=>b.textContent==='Try again').click());await page.waitForSelector('video');
      await openContents();await selectLesson(titles[4]);await page.waitForFunction(()=>document.body.textContent.includes('Restricted content'));
      assert.equal(await page.$('video'),null);
      await openContents();await selectLesson(titles[5]);await page.waitForSelector('iframe');
      await clickLabel('Enter fullscreen');await page.waitForFunction(()=>!!document.fullscreenElement);await clickLabel('Open lesson contents');await page.waitForSelector('dialog[open]');await selectLesson(titles[0]);await page.waitForSelector('video');await page.$eval('video',v=>v.pause());await clickLabel('Exit fullscreen');
      certificateState='eligible';await open();
      assert.equal(await page.evaluate(()=>[...document.querySelectorAll('button')].find(b=>b.textContent==='Get your certificate').disabled),false);
      certificateState='issued';await open();assert.ok(await page.evaluate(()=>document.body.textContent.includes('Download PDF')));
      await page.goto(`${base}/web/courses/does-not-exist`,{waitUntil:'networkidle0'});assert.ok(await page.evaluate(()=>document.body.textContent.includes('Course not found')));
    }
    assert.deepEqual(errors,[]);
    console.log(`PASS ${width}px ${theme}: isolated route, resume, sheet/search/focus, autohide, controls, fullscreen switch, persistence, no overflow/errors`);
    await context.close();activePage=null;
  }
} catch(error) {
  if(activePage)await activePage.screenshot({path:path.join(artifacts,'failure.png'),fullPage:true}).catch(()=>{});
  throw error;
} finally {await browser.close();}

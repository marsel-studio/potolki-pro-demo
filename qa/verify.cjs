const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const url=process.env.QA_URL||'http://127.0.0.1:18943/';
(async()=>{
  const browser=await chromium.launch({executablePath:'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',headless:true,args:['--mute-audio','--no-first-run']});
  const context=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce'});
  const page=await context.newPage();
  const errors=[],failed=[],outgoing=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('requestfailed',r=>{if(r.failure()?.errorText!=='net::ERR_ABORTED')failed.push(r.url());});
  page.on('response',r=>{if(r.status()>=400)failed.push(r.status()+' '+r.url());});
  page.on('request',r=>{if(r.method()==='POST')outgoing.push(r.url());});
  const response=await page.goto(url,{waitUntil:'networkidle'});assert.equal(response.status(),200);
  assert.match(await page.title(),/ПОТОЛКИ.PRO/);
  const amount=async()=>Number((await page.locator('#total').innerText()).replace(/\D/g,''));
  assert.equal(await amount(),13700);
  await page.locator('#area').fill('40');assert.equal(await amount(),23500);
  await page.locator('input[name=ceiling][value=shadow]').check();assert.equal(await amount(),39500);
  await page.locator('#calc-next').click();assert.match(await page.locator('#step-label').innerText(),/Шаг 2\/3/);
  await page.locator('input[name=light][value=track]').check();
  await page.locator('#light-quantity').fill('4');assert.equal(await amount(),45600);
  await page.locator('#calc-next').click();assert.match(await page.locator('#step-label').innerText(),/Шаг 3\/3/);
  await page.locator('input[name=curtain][value=led]').check();await page.locator('#curtain-length').fill('3.5');assert.equal(await amount(),53650);
  await page.locator('#calc-back').click();assert.match(await page.locator('#step-label').innerText(),/Шаг 2\/3/);
  await page.locator('input[name=light][value=none]').check();assert.equal(await amount(),43650);
  assert.equal(await page.locator('#light-quantity-row').isVisible(),false);
  await page.locator('[data-step="0"]').click();assert.equal(await page.locator('#area').inputValue(),'40');
  await page.locator('#area').fill('5');assert.equal(await amount(),12500);
  await page.locator('#area').fill('100');assert.equal(await amount(),97050);
  await page.locator('#faq details').first().locator('summary').click();assert.equal(await page.locator('#faq details').first().getAttribute('open'),'');
  await page.locator('#name').fill('Марсель');await page.locator('#phone').fill('123');await page.locator('#phone').dispatchEvent('input');assert.equal(await page.locator('#phone').evaluate(e=>e.checkValidity()),false);
  await page.locator('#phone').fill('+7 (900) 000-00-00');await page.locator('input[name=demo-consent]').check();await page.locator('#contact-form button[type=submit]').click();
  assert.equal(await page.locator('#demo-dialog').isVisible(),true);assert.match(await page.locator('#request-preview').innerText(),/97\s*050 ₽/);assert.match(await page.locator('#request-preview').innerText(),/Марсель/);assert.equal(outgoing.length,0);
  await page.locator('#dialog-done').click();await page.getByRole('button',{name:'VK',exact:true}).click();assert.match(await page.locator('#dialog-title').innerText(),/VK/);await page.keyboard.press('Escape');
  for(const size of [{width:1440,height:1000},{width:1024,height:900},{width:768,height:1024},{width:390,height:844},{width:320,height:740}]){
    await page.setViewportSize(size);await page.goto(url,{waitUntil:'networkidle'});
    for(let y=0;y<await page.evaluate(()=>document.body.scrollHeight);y+=800){await page.evaluate(y=>window.scrollTo(0,y),y);await page.waitForTimeout(20);}
    const overflow=await page.evaluate(()=>({w:innerWidth,scroll:document.documentElement.scrollWidth,bad:[...document.querySelectorAll('body *')].filter(el=>{const r=el.getBoundingClientRect();return r.width>0&&(r.right>innerWidth+1||r.left< -1)&&getComputedStyle(el).position!=='fixed'&&el.tagName!=='DIALOG';}).map(el=>el.tagName+'.'+el.className).slice(0,8)}));
    assert.ok(overflow.scroll<=overflow.w+1,JSON.stringify({size,overflow}));
    assert.equal(await page.locator('img').evaluateAll(imgs=>imgs.every(i=>i.complete&&i.naturalWidth>0)),true);
    await page.evaluate(()=>window.scrollTo(0,0));
    fs.mkdirSync(path.join(__dirname,'screenshots'),{recursive:true});
    if([1440,390].includes(size.width))await page.screenshot({path:path.join(__dirname,'screenshots',`home-${size.width}.png`),fullPage:true});
    if(size.width===390){await page.locator('.menu-button').click();assert.equal(await page.locator('#mobile-nav').isVisible(),true);await page.locator('#mobile-nav a[href="#calculator"]').click();assert.equal(await page.locator('#mobile-nav').isVisible(),false);}
  }
  assert.deepEqual(errors,[]);assert.deepEqual(failed,[]);
  console.log(JSON.stringify({ok:true,url,checks:['HTTP 200','calculator arithmetic and area boundaries','all 3 steps and back navigation','light and curtain selections','FAQ','phone validation','form preview with estimate','no outbound form requests','messenger demo state','mobile menu','no horizontal overflow at 320/390/768/1024/1440','all images loaded','no JS errors'],outboundPosts:outgoing.length},null,2));
  await browser.close();
})().catch(err=>{console.error(err);process.exit(1);});

import { test, expect } from '@playwright/test';
import sharp from 'sharp';

test('arcade theme ignores old light preferences and CRT persists across game and dialogs',async({page})=>{
  await page.addInitScript(()=>{
    localStorage.setItem('nyambung-theme:browser','light');
    localStorage.setItem('nyambung-theme:discord','light');
  });
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-theme','arcade');
  await expect(page.locator('.site-header').getByRole('button',{name:'Efek CRT'})).toHaveCount(0);
  await page.getByRole('button',{name:'Pengaturan'}).click();
  const crt=page.getByRole('button',{name:'Efek CRT',exact:true});
  await expect(crt).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('.crt-screen')).toHaveCSS('filter','none');
  await expect(page.locator('.daily-lobby')).toHaveCSS('filter','none');
  await expect(page.getByRole('dialog')).toHaveCSS('filter','none');
  await expect(page.locator('feDisplacementMap')).toHaveCount(0);
  expect(await page.locator('.brand').evaluate(el=>getComputedStyle(el).textShadow)).not.toBe('none');
  expect(await page.locator('body').evaluate(el=>getComputedStyle(el,'::after').backgroundImage)).toContain('repeating-linear-gradient');
  expect(await page.locator('body').evaluate(el=>getComputedStyle(el,'::after').pointerEvents)).toBe('none');
  // Bloom and phosphor remain active without distorting content or controls.
  await expect(page.locator('main')).toHaveCSS('filter','none');
  await page.evaluate(()=>document.fonts.ready);
  expect(await page.evaluate(()=>document.fonts.check('24px "Arcade Pixel"'))).toBe(true);
  // Reading text uses Pixelify Sans; Press Start 2P stays on display type only.
  expect(await page.evaluate(()=>document.fonts.check('16px "Pixelify Sans Variable"'))).toBe(true);
  expect(await page.locator('.lobby-card-text').first().evaluate(el=>getComputedStyle(el).fontFamily)).toContain('Pixelify Sans');
  expect(await page.locator('.lobby-card-title').first().evaluate(el=>getComputedStyle(el).fontFamily)).toContain('Arcade Pixel');
  expect(await page.locator('body *').evaluateAll(nodes=>nodes.filter(el=>el.textContent?.trim()&&el.getClientRects().length).every(el=>getComputedStyle(el).fontStyle==='normal'))).toBe(true);
  await expect(page.locator('.site-footer,.lobby-example,.lobby-rules')).toHaveCount(0);
  await crt.click();
  await expect(page.locator('html')).toHaveAttribute('data-crt','off');
  await expect(page.locator('.crt-screen')).toHaveCSS('filter','none');
  await expect(page.locator('.daily-lobby')).toHaveCSS('filter','none');
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content','#0e0c1a');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme','arcade');
  await page.getByRole('button',{name:'Pengaturan'}).click();
  await expect(crt).toHaveAttribute('aria-pressed','false');
  await page.getByRole('button',{name:'Tutup',exact:true}).click();
  await page.getByRole('button',{name:'Cara bermain'}).click();
  await expect(page.getByRole('dialog')).toHaveCSS('background-color','rgb(23, 20, 42)');
  await page.screenshot({path:'test-results/arcade-help.png'});
  await page.getByRole('button',{name:'Tutup',exact:true}).click();
  await page.getByRole('button',{name:'Main',exact:true}).click();
  await expect(page.locator('.game-paper')).toHaveCSS('background-color','rgb(23, 20, 42)');
  await expect(page.getByRole('textbox')).toHaveCSS('color','rgb(243, 236, 210)');
  await page.screenshot({path:'test-results/arcade-crt-off.png'});
  await page.getByRole('button',{name:'Pengaturan'}).click();
  await crt.click();
  await page.getByRole('button',{name:'Tutup',exact:true}).click();
  await expect(page.locator('html')).toHaveAttribute('data-crt','on');
  await page.screenshot({path:'test-results/arcade-crt-on.png'});
  await page.getByRole('textbox').fill('restoran');await page.getByRole('textbox').press('Enter');
  await expect(page.getByRole('region',{name:'Hasil tebakan'})).toBeVisible();
  await expect(page.locator('.next-button')).toHaveCSS('background-color','rgb(142, 224, 122)');
});

test('arcade controls work when embedded storage is unavailable',async({page})=>{
  await page.addInitScript(()=>{
    Object.defineProperty(Storage.prototype,'getItem',{value:()=>{throw new DOMException('Blocked','SecurityError');}});
    Object.defineProperty(Storage.prototype,'setItem',{value:()=>{throw new DOMException('Blocked','SecurityError');}});
  });
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-theme','arcade');
  await page.getByRole('button',{name:'Pengaturan'}).click();
  await page.getByRole('button',{name:'Efek CRT',exact:true}).click();
  await page.getByRole('button',{name:'Tutup',exact:true}).click();
  await expect(page.locator('html')).toHaveAttribute('data-crt','off');
  await page.getByRole('button',{name:'Main',exact:true}).click();
  await expect(page.getByRole('textbox')).toBeVisible();
});

test('CRT light moves smoothly over content and stops with Motion, reduced motion, or CRT off',async({page})=>{
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.goto('/');
  await expect(page.locator('.crt-sweep')).toHaveCount(0);
  const beam=page.locator('.crt-scan-beam');
  await expect(page.locator('#crt-signal')).toHaveCount(0);
  await expect(page.locator('html')).toHaveAttribute('data-crt-signal','on');
  await expect(page.locator('.crt-scan-beam')).toHaveCSS('animation-name','crt-scan');
  expect(await page.locator('.crt-scan-beam').evaluate(el=>getComputedStyle(el).pointerEvents)).toBe('none');
  await expect(beam).toHaveCSS('backdrop-filter','none');
  const beamY=await page.locator('.crt-scan-beam').evaluate(el=>el.getBoundingClientRect().y);
  await expect.poll(()=>page.locator('.crt-scan-beam').evaluate(el=>el.getBoundingClientRect().y)).toBeGreaterThan(beamY+1);
  await expect(page.locator('.crt-screen')).toHaveCSS('filter','none');
  const frames=await beam.evaluate(el=>new Promise<number[]>(resolve=>{
    const positions:number[]=[];
    const sample=()=>{positions.push(el.getBoundingClientRect().y);if(positions.length<30)requestAnimationFrame(sample);else resolve(positions);};
    requestAnimationFrame(sample);
  }));
  expect(new Set(frames.map(y=>y.toFixed(2))).size).toBeGreaterThan(24);
  await page.getByRole('button',{name:'Main',exact:true}).click();
  await expect(page.locator('main')).toHaveAttribute('data-scene-state','idle');
  const bounds=await page.evaluate(()=>{
    const probe=document.createElement('div');probe.id='signal-probe';
    probe.style.cssText='position:absolute;left:50%;top:60%;width:48px;height:32px;background:#367844;pointer-events:none;z-index:90';
    document.querySelector('main')!.append(probe);
    const animation=document.querySelector('.crt-scan-beam')!.getAnimations()[0];
    animation.pause();animation.currentTime=0;
    return probe.getBoundingClientRect().toJSON();
  });
  const before=await page.screenshot({scale:'css'});
  await beam.evaluate((el,y)=>{el.getAnimations()[0].currentTime=((y/innerHeight+.08)/1.16)*12000;},bounds.y+bounds.height/2);
  const after=await page.screenshot({scale:'css'});
  const green=async(buffer:Buffer)=>{
    const {data,info}=await sharp(buffer).extract({left:Math.round(bounds.x)+12,top:Math.round(bounds.y)+10,width:16,height:12}).removeAlpha().raw().toBuffer({resolveWithObject:true});
    let sum=0;for(let i=1;i<data.length;i+=info.channels)sum+=data[i];
    return sum/(info.width*info.height);
  };
  expect(await green(after)-await green(before)).toBeGreaterThan(3);
  expect(await page.locator('#signal-probe').boundingBox()).toMatchObject({x:bounds.x,y:bounds.y,width:bounds.width,height:bounds.height});
  await page.evaluate(()=>{
    document.querySelector('#signal-probe')!.remove();
    document.querySelector('.crt-scan-beam')!.getAnimations()[0].play();
  });
  await page.getByRole('button',{name:'Pengaturan'}).click();
  await page.getByRole('button',{name:'Motion on',exact:true}).click();
  await expect(page.locator('html')).toHaveAttribute('data-crt-signal','off');
  await expect(page.locator('.crt-scan-beam')).toHaveCSS('display','none');
  await expect(page.locator('.crt-screen')).toHaveCSS('filter','none');
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.getByRole('button',{name:'Motion off',exact:true}).click();
  await expect(page.locator('html')).toHaveAttribute('data-crt-signal','off');
  await page.getByRole('button',{name:'Tutup',exact:true}).click();
  await page.emulateMedia({reducedMotion:'no-preference'});
  await expect(page.locator('html')).toHaveAttribute('data-crt-signal','on');
  await page.getByRole('button',{name:'Pengaturan'}).click();
  await page.getByRole('button',{name:'Efek CRT',exact:true}).click();
  await page.getByRole('button',{name:'Tutup',exact:true}).click();
  await expect(page.locator('html')).toHaveAttribute('data-crt-signal','off');
  await expect(page.locator('.crt-screen')).toHaveCSS('filter','none');
});


test('statistics stay readable inside narrow and short viewports',async({page})=>{
  await page.route('**/api/me/stats',route=>route.fulfill({json:{completed:123456,streak:1234,best:4228,average:3885}}));
  await page.goto('/');
  await page.getByRole('button',{name:'Statistik',exact:true}).click();
  await expect(page.locator('.stats-grid strong').first()).toHaveText('123456');
  for(const [width,height] of [[320,568],[360,640],[390,844],[844,390],[320,320]]){
    await page.setViewportSize({width,height});
    await page.evaluate(()=>document.fonts.ready);
    await expect.poll(()=>page.getByRole('dialog').evaluate(dialog=>{
      const box=dialog.getBoundingClientRect();
      const nodes=[dialog,...dialog.querySelectorAll<HTMLElement>('.modal-inner,header,h2,.stats-grid,.stats-grid>div,.stats-grid strong,.stats-grid span,.help-small')];
      return nodes.every(el=>el.scrollWidth<=el.clientWidth+1)&&box.left>=0&&box.right<=innerWidth;
    })).toBe(true);
    await expect(page.getByRole('button',{name:'Tutup',exact:true})).toBeInViewport();
  }
  await page.getByRole('button',{name:'Tutup',exact:true}).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});


test('CRT keeps painted corner controls aligned with hover and click targets',async({page},testInfo)=>{
  await page.setViewportSize(testInfo.project.name==='desktop'?{width:1920,height:1080}:{width:390,height:844});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/');await page.evaluate(()=>document.fonts.ready);
  await expect(page.locator('.daily-lobby')).toBeVisible();
  // Painted probes detect visual displacement; DOM bounds alone miss this bug.
  const probes=await page.locator('.site-header button').evaluateAll(buttons=>buttons.map(button=>{
    const el=button as HTMLElement;el.style.position='relative';
    const probe=document.createElement('span');probe.dataset.crtProbe='';
    probe.style.cssText='position:absolute;left:5px;top:5px;width:8px;height:8px;background:#ff00ff;pointer-events:none;z-index:1';el.append(probe);
    const r=probe.getBoundingClientRect();return {x:r.x+3,y:r.y+3};
  }));
  const screenshot=await page.screenshot({scale:'css'});
  const {data,info}=await sharp(screenshot).removeAlpha().raw().toBuffer({resolveWithObject:true});
  for(const p of probes){
    const index=(Math.floor(p.y)*info.width+Math.floor(p.x))*info.channels;
    expect(data[index]).toBeGreaterThan(100);expect(data[index+1]).toBeLessThan(70);expect(data[index+2]).toBeGreaterThan(100);
  }
  await page.locator('[data-crt-probe]').evaluateAll(nodes=>nodes.forEach(n=>n.remove()));
  for(const name of ['Cara bermain','Statistik','Pengaturan']){
    const button=page.locator('.site-header').getByRole('button',{name,exact:true});
    const bounds=(await button.boundingBox())!;
    for(const [x,y] of [[bounds.x+4,bounds.y+4],[bounds.x+bounds.width-4,bounds.y+bounds.height-4]]){
      await page.mouse.move(x,y);
      expect(await button.evaluate(el=>el.matches(':hover'))).toBe(true);
      expect(await button.evaluate((el,p)=>el.contains(document.elementFromPoint(p.x,p.y)),{x,y})).toBe(true);
    }
    await page.mouse.click(bounds.x+bounds.width-4,bounds.y+4);
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.getByRole('button',{name:'Tutup',exact:true}).click();
  }
});


test('home and navbar logos flicker, and Motion preferences stop them but keep bloom',async({page})=>{
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.goto('/');
  const brand=page.locator('.brand'),brandLamp=page.locator('.brand .marquee-flicker').first(),lamp=page.locator('.start-logo .marquee-flicker').first();
  await expect(brand).toHaveCSS('animation-name','none');
  await expect(brandLamp).toHaveCSS('animation-name','crt-logo-flicker');
  await expect(page.locator('.brand-period')).toHaveCSS('animation-name','brand-cursor');
  await expect(lamp).toHaveCSS('animation-name','crt-logo-flicker');
  expect(await lamp.evaluate(el=>parseFloat(getComputedStyle(el).animationDuration))).toBeLessThan(4);
  expect(await brand.evaluate(el=>getComputedStyle(el).textShadow)).toContain('20px');
  await page.getByRole('button',{name:'Pengaturan',exact:true}).click();
  await page.getByRole('button',{name:'Motion on',exact:true}).click();
  await expect(brandLamp).toHaveCSS('animation-name','none');await expect(lamp).toHaveCSS('animation-name','none');
  await expect(page.locator('.brand-period')).toHaveCSS('animation-name','none');
  expect(await brand.evaluate(el=>getComputedStyle(el).textShadow)).not.toBe('none');
  await page.getByRole('button',{name:'Motion off',exact:true}).click();
  await page.emulateMedia({reducedMotion:'reduce'});
  await expect(brandLamp).toHaveCSS('animation-name','none');await expect(lamp).toHaveCSS('animation-name','none');
  await page.emulateMedia({reducedMotion:'no-preference'});
  await expect(brandLamp).toHaveCSS('animation-name','crt-logo-flicker');
  await page.getByRole('button',{name:'Efek CRT',exact:true}).click();
  await expect(brandLamp).toHaveCSS('animation-name','none');await expect(brand).toHaveCSS('text-shadow','none');
});

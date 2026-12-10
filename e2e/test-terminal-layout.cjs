
async function walletButton(page, name) {
  const fa=await page.locator('html').getAttribute('lang')==='fa';
  if(fa) name=({'Sign in':'ورود به اوپن‌فاند','Account':'حساب من','Network: Arbitrum One':'شبکه: Arbitrum One','Network: Sepolia':'شبکه: Sepolia'})[name] || name;
  const button=page.getByRole('button',{name,exact:true,includeHidden:true}).first();
  await button.waitFor({state:'attached'});
  const menu=button.locator('xpath=ancestor::details[contains(@class,"rk-account-menu")]');
  if(await menu.count() && !await menu.evaluate(el=>el.open)) await menu.locator('summary').click();
  return button;
}
/* Real browser layout acceptance. Public market feeds remain live; no financial
 * responses, wallet records, prices or liquidity are invented by this test. */
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const BASE = process.env.TEST_FRONTEND_URL || (process.env.CI ? 'http://localhost:8080' : process.exit(console.error('TEST_FRONTEND_URL is required outside CI: point it at a disposable test server, never the official app on :8080') || 2));
const AUTH = process.env.TEST_LAYOUT_AUTH === '1';
const OUT = path.resolve(__dirname, '../output/playwright/terminal-layout' + (AUTH ? '-authenticated' : ''));
fs.mkdirSync(OUT, {recursive: true});
const viewports = [[1920,1080],[1440,900],[1366,768],[1280,720]];
const results = [], errors = [], consoleErrors = [], screenshots = [];
function check(name, value) { assert.ok(value, name); results.push(name); }
async function metrics(page) {
  const outer = await page.evaluate(() => ({
    width: innerWidth, height: innerHeight,
    scrollWidth: document.documentElement.scrollWidth,
    scrollHeight: document.documentElement.scrollHeight,
    headerHeight: document.querySelector('.of-terminal-header').getBoundingClientRect().height,
    controlsHeight: document.querySelector('.of-terminal-top').getBoundingClientRect().height,
    warningFits: (() => {
      const warning=document.querySelector('.of-release-mismatch')?.getBoundingClientRect();
      const header=document.querySelector('.of-terminal-header').getBoundingClientRect();
      const controls=document.querySelector('.of-terminal-top').getBoundingClientRect();
      return !warning || (warning.top>=controls.bottom-1 && warning.bottom<=header.bottom+1 && warning.left>=-1 && warning.right<=innerWidth+1);
    })(),
    mainFollowsHeader: document.querySelector('#terminal-main').getBoundingClientRect().top>=document.querySelector('.of-terminal-header').getBoundingClientRect().bottom-1,
    headerOverflow: document.querySelector('.of-terminal-top').scrollWidth > innerWidth,
  }));
  const inner = await page.frameLocator('iframe').locator('body').evaluate(body => {
    const rect = e => {const r=e.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height,right:r.right,bottom:r.bottom};};
    const panel = body.querySelector('.trade-panel'), bounds=rect(panel);
    const required = ['#acct-strip','.side-group','.otype-group','.lev-box','#of-collateral','#of-size','#of-sl','#of-tp','#of-err','#lev-err','#rk-liq','#rk-margin','#rk-fee','#rk-maxloss','#submit-order'];
    if (!body.querySelector('#of-price').disabled) required.push('#of-price');
    return {
      width: innerWidth, height: innerHeight,
      scrollWidth: document.documentElement.scrollWidth,
      scrollHeight: document.documentElement.scrollHeight,
      panelHeight: panel.clientHeight, panelScrollHeight: panel.scrollHeight,
      panelScrollWidth: panel.scrollWidth, panelWidth: panel.clientWidth,
      tickerHeight: body.querySelector('.market-bar').getBoundingClientRect().height,
      chart: rect(body.querySelector('.chart-panel')),
      book: rect(body.querySelector('.book-panel')), panel: bounds,
      visibleControls: required.map(selector => {
        const e=body.querySelector(selector), r=rect(e);
        return {selector, visible:!e.hidden && getComputedStyle(e).display!=='none', rect:r,
          contained:r.x>=bounds.x-1 && r.right<=bounds.right+1 && r.y>=bounds.y-1 && r.bottom<=bounds.bottom+1 && r.bottom<=innerHeight};
      }),
      controlOverflow: [...body.querySelectorAll('.field input,.field > span,.lev-presets,.book-controls,.acct-row')].filter(e=>e.getBoundingClientRect().height && e.scrollWidth>e.clientWidth+1).map(e=>e.id||e.className),
      numericDirections: ['#cur-pair','#of-collateral','#of-sl','#rk-margin'].map(selector=>getComputedStyle(body.querySelector(selector)).direction),
    };
  });
  return {outer, inner};
}
(async () => {
  const browser = await chromium.launch({headless:true});
  const page = await browser.newPage({viewport:{width:1440,height:900}});
  page.on('pageerror',e=>errors.push(e.stack||e.message));
  page.on('console',m=>{if(m.type()==='error')consoleErrors.push(m.text());});
  if (AUTH) {
    const { createRequire } = require('node:module');
    const appRequire = createRequire(path.resolve(__dirname, '../apps/backend/package.json'));
    const { generatePrivateKey, privateKeyToAccount } = appRequire('viem/accounts');
    const wallet = privateKeyToAccount(generatePrivateKey());
    await page.exposeFunction('layoutSign', raw => wallet.signMessage({message:{raw}}));
    await page.addInitScript(address => {
      const events={}; let chain='0xaa36a7';
      window.ethereum={isMetaMask:true,
        on:(name,fn)=>(events[name] ||= []).push(fn),
        removeListener:(name,fn)=>events[name]=(events[name]||[]).filter(x=>x!==fn),
        request:async({method,params})=>{
          if(['eth_accounts','eth_requestAccounts'].includes(method))return [address];
          if(method==='eth_chainId')return chain;
          if(method==='net_version')return String(parseInt(chain,16));
          if(method==='personal_sign')return window.layoutSign(params[0]);
          if(method==='eth_getBalance')return '0x0'; // Test-signer native balance fixture, not a real wallet capture.
          if(method==='eth_blockNumber')return '0x1';
          if(method==='wallet_requestPermissions')return [{parentCapability:'eth_accounts'}];
          if(method==='wallet_switchEthereumChain'){chain=params[0].chainId;(events.chainChanged||[]).forEach(fn=>fn(chain));return null;}
          return null;
        }};
    },wallet.address);
    await page.goto(`${BASE}/en/prop/trade`);
    await page.getByRole('button',{name:'Connect Wallet',exact:true}).click();
    await page.locator('[data-wallet-picker] [data-wallet-id]').first().click();
    await (await walletButton(page, 'Sign in')).click();
    await (await walletButton(page, 'Account')).waitFor();
    await page.keyboard.press('Escape');
    await page.waitForFunction(()=>!!window.__ofServerTP?.serverMode);

  }
  const captures=[], geometries={};
  try {
    for(const product of ['prop','perpetual']) for(const locale of (product==='perpetual'?['fa']:['en','fa'])) {
      await page.goto(`${BASE}/${locale}/${product}/trade`);
      const frame=page.frameLocator('iframe');
      await frame.locator('#submit-order').waitFor();
      await frame.locator('canvas').first().waitFor({timeout:20000});
      await page.waitForTimeout(1200);
      for(const [width,height] of viewports) {
        await page.setViewportSize({width,height});
        for(const type of ['market','limit','stop']) {
          await frame.locator(`[data-otype="${type}"]`).click();
          const state=await metrics(page), label=`${product}/${locale} ${width}x${height} ${type}`;
          check(`${label}: document fits`,state.outer.scrollWidth<=width+1 && state.outer.scrollHeight<=height+1);
          check(`${label}: iframe fits`,state.inner.scrollWidth<=width+1 && state.inner.scrollHeight<=state.inner.height+1);
          check(`${label}: shared controls are 39px, header contains diagnostics and ticker is 34px ${JSON.stringify(state.outer)}`,state.outer.controlsHeight===39 && state.outer.headerHeight>=40 && state.outer.warningFits && state.outer.mainFollowsHeader && state.inner.tickerHeight===34 && !state.outer.headerOverflow);
          check(`${label}: order entry has no overflow`,state.inner.panelScrollHeight<=state.inner.panelHeight+1 && state.inner.panelScrollWidth<=state.inner.panelWidth+1);
          check(`${label}: required controls and warnings fit`,state.inner.visibleControls.every(c=>!c.visible||c.contained));
          check(`${label}: input labels fit (${state.inner.controlOverflow.join(", ") || "no overflow"})`,state.inner.controlOverflow.length===0);
          check(`${label}: numbers stay LTR`,state.inner.numericDirections.every(d=>d==='ltr'));
          check(`${label}: chart dominates`,state.inner.chart.width>width*.5 && state.inner.chart.height>300);
          const key=`${product}:${width}:${type}`;
          const geometry=[state.inner.chart,state.inner.book,state.inner.panel].map(r=>[r.x,r.width]);
          if(locale==='en')geometries[key]=geometry;
          else if(product==='prop') check(`${label}: Persian preserves English columns`,JSON.stringify(geometry)===JSON.stringify(geometries[key]));
          captures.push({product,locale,width,height,type,...state});
        }
        await frame.locator('[data-otype="market"]').click();
        const file=`after-${product}-${locale}-${width}x${height}.png`;
        await page.screenshot({path:path.join(OUT,file)});
        screenshots.push({file,product,locale,width,height,capturedAt:new Date().toISOString()});
      }
      // Disclosures must not move, cover or scroll the essential controls.
      await frame.locator('.order-details summary').click();
      check(`${product}/${locale}: details open with entry/index/impact visible`,await frame.locator('#rk-entry').isVisible() && await frame.locator('#rk-oracle').isVisible());
      const open=await metrics(page);
      check(`${product}/${locale}: disclosure keeps action contained`,open.inner.visibleControls.every(c=>!c.visible||c.contained) && open.inner.scrollWidth<=open.inner.width);
      await frame.locator('.order-details summary').press('Escape');
      check(`${product}/${locale}: Escape closes order details`,!(await frame.locator('.order-details').evaluate(e=>e.open)));
      await frame.locator('.market-details summary').click();
      check(`${product}/${locale}: secondary statistics stay accessible`,await frame.locator('#st-oi').isVisible() && await frame.locator('#st-funding').isVisible());
      await frame.locator('.market-details summary').click();
      await frame.locator('#side-short').click();
      check(`${product}/${locale}: short direction preserved`,await frame.locator('#side-short').getAttribute('aria-pressed')==='true');
      await frame.locator('[data-lev="10"]').click();
      check(`${product}/${locale}: leverage presets preserved`,await frame.locator('#lev-range').inputValue()==='10');
      await frame.locator('#of-collateral').fill('150');
      check(`${product}/${locale}: collateral remains editable`,await frame.locator('#of-collateral').inputValue()==='150');
      for(const tab of ['positions','orders','history','fills','funding']) {
        await frame.locator(`[data-bt="${tab}"]`).click();
        check(`${product}/${locale}: ${tab} tab preserved`,await frame.locator(`[data-bt="${tab}"]`).getAttribute('aria-selected')==='true');
      }
      if (!AUTH || product==='perpetual') check(`${product}/${locale}: unavailable execution stays disabled`,await frame.locator('#submit-order').isDisabled());
      if (!AUTH) check(`${product}/${locale}: signed-out equity stays unknown`,(await frame.locator('#ac-equity').innerText())==='—');
      if (AUTH && product==='prop') {
        check(`${product}/${locale}: real Prop account is loaded`,await frame.locator('body').evaluate(()=>!!window.__ofServerTP?.serverMode));
        // Exercise a long validation message in the shortest supported desktop.
        await frame.locator('#of-collateral').fill('999999999999');
        await frame.locator('#of-sl').fill('1');
        await page.waitForTimeout(350);
        const invalid=await metrics(page);
        check(`${product}/${locale}: invalid-order warnings and action fit`,invalid.inner.panelScrollHeight<=invalid.inner.panelHeight+1 && invalid.inner.visibleControls.every(c=>!c.visible||c.contained));
        await frame.locator('#submit-order').click();
        check(`${product}/${locale}: invalid order cannot open confirmation`,!(await frame.locator('#review-dialog').evaluate(e=>e.open)));
        await frame.locator('#of-sl').fill('');
        await frame.locator('#of-collateral').fill('150');
      }
      /* The viewport loop ends at 1280, where long labels fold the tabs into
         the menu trigger. Secondary routes are part of the desktop More menu,
         so open them at a width where that row fits. */
      /* "More" never leaves the header row: at every desktop width either the
         tabs and More sit inside the row's band, or the row is folded into
         the menu trigger (owner reports 2026-12-07 and 2026-12-08) */
      for(let width=1104;width<=1920;width+=24) {
        await page.setViewportSize({width,height:900});
        await page.waitForTimeout(60);
        const row=await page.evaluate(()=>{const top=document.querySelector('.of-terminal-top');const nav=document.querySelector('#terminal-navigation');
          if(!top||!nav||getComputedStyle(nav).display==='none')return {ok:true};const band=top.getBoundingClientRect();
          const off=[...nav.children].filter(e=>getComputedStyle(e).display!=='none').map(e=>e.getBoundingClientRect()).filter(b=>b.height&&(b.top<band.top-1||b.bottom>band.bottom+1));
          return {ok:off.length===0&&top.scrollWidth<=top.clientWidth+1};});
        check(`${product}/${locale}: header tabs and More stay in the row at ${width}px`,row.ok);
      }
      await page.setViewportSize({width:1920,height:1080});
      /* diagnostic: when "More" is not visible at 1920 px, print the header row as it is */
      if(!await page.locator('.of-terminal-more summary').isVisible()) console.log('[layout-diagnostic] '+JSON.stringify(await page.evaluate(()=>{
        const root=document.querySelector('.of-terminal-compact'),top=document.querySelector('.of-terminal-top'),s=document.querySelector('.of-terminal-more > summary');
        const chain=[];for(let n=s;n&&n!==document.body;n=n.parentElement){const c=getComputedStyle(n);chain.push([n.tagName,n.id||n.className,c.display,c.visibility,Math.round(n.getBoundingClientRect().width)]);}
        return {url:location.pathname+location.search,inner:[innerWidth,innerHeight],rootClass:root?.className,topWidth:[top?.clientWidth,top?.scrollWidth],
          items:[...top.children].map(e=>[e.tagName,e.id||e.className,getComputedStyle(e).display,Math.round(e.getBoundingClientRect().width),e.scrollWidth,(e.textContent||'').trim().slice(0,80)]),
          nav:[...(document.querySelector('#terminal-navigation')?.children||[])].map(e=>[e.className,Math.round(e.getBoundingClientRect().width),(e.textContent||'').trim().slice(0,60)]),chain};
      })));
      await page.locator('.of-terminal-more summary').click();
      check(`${product}/${locale}: secondary routes preserved`,await page.locator(`.of-terminal-more-links a[href$="/${product==='prop'?'certificates':'rewards'}"]`).isVisible());
      /* the More list opens on screen, under its trigger, on every reopen
         and at every desktop width (owner report 2026-12-09: it opened at
         the far window edge, left -138px) */
      for(const width of [1920,1889,1440]) {
        await page.setViewportSize({width,height:1080});
        for(let round=0;round<2;round++) {
          if(!await page.locator('.of-terminal-more[open]').count()) await page.locator('.of-terminal-more summary').click();
          await page.waitForTimeout(250);
          const at=await page.evaluate(()=>{const s=document.querySelector('.of-terminal-more > summary').getBoundingClientRect(),l=document.querySelector('.of-terminal-more-links').getBoundingClientRect();
            return {onScreen:l.left>=0&&l.right<=innerWidth,under:l.left<=s.right&&l.right>=s.left&&Math.abs(l.top-s.bottom)<=8};});
          check(`${product}/${locale}: More list opens under its trigger at ${width}px (open ${round+1})`,at.onScreen&&at.under);
          await page.locator('.of-terminal-more summary').click();
        }
      }
      /* signed-in header (owner report on 0.13.0): a long account name and a
         wider wallet chip must leave "More" in the row, full height, apart
         from the account box, at every desktop width */
      await page.evaluate(()=>{const s=document.querySelector('.of-header-account .of-account-switch-name');if(s){s.textContent='Free Trial Challenge Account · 32679d96';s.closest('.of-header-account').dataset.ready='true'}
        const w=document.querySelector('.of-terminal-actions');if(w){const pad=document.createElement('span');pad.className='e2e-wallet-pad';pad.style.cssText='display:inline-block;inline-size:60px';w.append(pad)}});
      for(let width=1150;width<=1920;width+=30) {
        await page.setViewportSize({width,height:1080});await page.waitForTimeout(140);
        const m=await page.evaluate(()=>{const R=s=>{const e=document.querySelector(s);return e&&e.getBoundingClientRect()};if(document.querySelector('.of-terminal-compact').classList.contains('of-nav-collapsed'))return {ok:true};
          const row=R('.of-terminal-top'),sm=R('.of-terminal-more > summary'),ac=R('.of-header-account');if(!sm||!sm.width)return {ok:false,why:'no trigger'};
          const apart=!ac||!ac.width||sm.right<=ac.left-4||sm.left>=ac.right+4;return {ok:Math.abs(sm.top-row.top)<=1&&Math.abs(sm.height-row.height)<=1&&apart,sm:[sm.top,sm.height,sm.left,sm.right],ac:ac&&[ac.left,ac.right]}});
        check(`${product}/${locale}: More stays in the signed-in header row at ${width}px ${m.ok?'':JSON.stringify(m)}`,m.ok);
      }
      await page.evaluate(()=>document.querySelector('.e2e-wallet-pad')?.remove());
      await page.setViewportSize({width:1920,height:1080});
      // Deliberate alternative for short desktops and narrow/touch screens.
      for(const [width,height] of [[1280,600],[1024,768],[390,844]]) {
        await page.setViewportSize({width,height});
        for(const view of ['chart','book','trade','activity']) {
          await frame.locator(`button[data-workspace-view="${view}"]`).click();
          check(`${product}/${locale}: ${width}x${height} ${view} view is accessible`,await frame.locator(view==='activity'?'.bottom-panel':`.${view==='trade'?'trade':view}-panel`).isVisible());
          if(view==='trade') {
            const state=await metrics(page);
            check(`${product}/${locale}: ${width}x${height} alternative form fits`,state.inner.panelScrollHeight<=state.inner.panelHeight+1 && state.inner.visibleControls.every(c=>!c.visible||c.contained));
            const key=`compact:${product}:${width}`;
            const geometry=state.inner.visibleControls.filter(c=>['#acct-strip','.side-group','.otype-group','.lev-box','#of-collateral','#of-sl','#submit-order'].includes(c.selector)).map(c=>[c.rect.x,c.rect.width]);
            if(locale==='en')geometries[key]=geometry;
            else if(product==='prop') check(`${product}/${locale}: ${width}x${height} alternative geometry matches English`,JSON.stringify(geometry)===JSON.stringify(geometries[key]));
            if(width===1280||width===390) await page.screenshot({path:path.join(OUT,`compact-${product}-${locale}-${width}x${height}.png`)});

          }
        }
      }
      await page.setViewportSize({width:1440,height:900});
    }
    /* Open Chart inside the terminal (owner report on 0.13.0): the terminal's
       element defaults must not reach the tab bar, so tabs and their close
       buttons keep the standalone page's geometry; the timeframe menu closes
       when another chart control is pressed (Vela left it open over the
       indicators dialog). */
    {
      const tabGeometry = async url => {
        await page.goto(url,{waitUntil:'load'});await page.waitForSelector('.oc-tab');
        const doc=page.frames().find(f=>f.url()==='about:srcdoc');await doc.waitForFunction(()=>!!window.__openChart);
        await doc.evaluate(()=>{window.__openChart.add('XAU/USD');window.__openChart.add('ETH/USD')});
        await page.waitForFunction(()=>document.querySelectorAll('.oc-tab').length>=3);
        /* compare the styles the terminal defaults used to override, not
           content widths (prices and icons depend on live data) */
        return {doc,tabs:await page.evaluate(()=>[...document.querySelectorAll('.oc-tab')].map(t=>{const c=t.querySelector('.oc-tab-close'),m=t.querySelector('.oc-tab-main');
          const st=e=>{const s=getComputedStyle(e);return [s.paddingTop,s.paddingRight,s.paddingBottom,s.paddingLeft,s.borderTopWidth,s.backgroundColor,s.borderRadius,s.marginLeft,s.marginRight].join(' ')};
          const tb=t.getBoundingClientRect(),cb=c&&c.getBoundingClientRect();
          return {height:Math.round(tb.height),main:st(m),close:c&&st(c),closeSize:cb&&[Math.round(cb.width),Math.round(cb.height)],inside:!cb||(cb.left>=tb.left-0.5&&cb.right<=tb.right+0.5&&cb.top>=tb.top-0.5&&cb.bottom<=tb.bottom+0.5)}}))};
      };
      await page.setViewportSize({width:1440,height:900});
      const standalone=(await tabGeometry(`${BASE}/fa/openchart`)).tabs;
      const {doc,tabs:inTerminal}=await tabGeometry(`${BASE}/fa/prop/openchart`);
      /* saved tabs carry over between the two pages (same origin), so compare
         every tab with the standalone page's tab style, not the tab count */
      const sameStyle=standalone.length>=3&&inTerminal.length>=3&&[...standalone,...inTerminal].every(t=>JSON.stringify(t)===JSON.stringify(standalone[0]));
      if(!sameStyle)console.error('Open Chart tabs differ',JSON.stringify({inTerminal,standalone}));
      check('Open Chart in the terminal: tab and close-button styles match the Open Chart page',sameStyle);
      check('Open Chart in the terminal: every close button sits inside its tab',inTerminal.every(t=>t.inside&&t.closeSize&&t.closeSize[0]===22));
      /* on screen, not merely un-[hidden]: a closed menu that a stylesheet still
         displayed passed an attribute check while it stayed visible (0.14.0) */
      const openMenus=()=>doc.evaluate(()=>[...document.querySelectorAll('ul.vela-menu')].filter(l=>{const r=l.getBoundingClientRect();if(!r.height)return false;const h=document.elementFromPoint(r.left+r.width/2,r.top+Math.min(r.height/2,40));return !!h&&l.contains(h)}).length);
      await doc.locator('#vela-topbar-tf').click();await page.waitForTimeout(300);
      check('Timeframe menu opens',await openMenus()===1);
      await doc.locator('button:has-text("Indicators")').first().click();await page.waitForTimeout(500);
      check('Timeframe menu closes when another chart control is pressed',await openMenus()===0);
      await page.keyboard.press('Escape');await page.waitForTimeout(300);
      await doc.locator('#vela-topbar-tf').click();await page.waitForTimeout(300);
      check('Timeframe menu opens again on the next press',await openMenus()===1);
      await doc.locator('#vela-topbar-tf').click();await page.waitForTimeout(500);
      check('Timeframe menu closes from its own button and leaves the screen',await openMenus()===0);
      await page.keyboard.press('Escape');await doc.locator('#vela-topbar-tf').click();await page.waitForTimeout(300);
      await doc.locator('ul.vela-menu .vela-menu-item[data-vei-id="240"]').click();await page.waitForTimeout(800);
      check('A timeframe pick closes the menu and charts it',await openMenus()===0&&(await doc.locator('#vela-topbar-tf').textContent()).trim()==='4h');
    }
    check('No uncaught browser exceptions',errors.length===0);
    fs.writeFileSync(path.join(OUT,'results.json'),JSON.stringify({authenticated:AUTH,passed:results.length,results,captures,screenshots,errors,consoleErrors},null,2));
    console.log(`${results.length} layout and interaction checks passed; ${screenshots.length} viewport screenshots.`);
  } catch(error) {
    await page.screenshot({path:path.join(OUT,'failure.png')});
    fs.writeFileSync(path.join(OUT,'results.json'),JSON.stringify({passed:results.length,results,captures,screenshots,errors,consoleErrors,failure:String(error)},null,2));
    throw error;
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});

import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {JSDOM} from 'jsdom'
const source=readFileSync(new URL('../public/legacy/market-depth.js',import.meta.url),'utf8')
const markup=readFileSync(new URL('../src/pages/terminal-body.html',import.meta.url),'utf8')
const gainsAdapterSource=readFileSync(new URL('../public/legacy/gains-adapter.js',import.meta.url),'utf8')
const book=(market='BTC/USD')=>({market,markPrice:'100',timestamp:Date.now(),asks:[{price:'101',size:'2',sizeUsd:'202',cumulativeUsd:'202'}],bids:[{price:'99',size:'3',sizeUsd:'297',cumulativeUsd:'297'}]})
async function setup({oracle=false,skew=0,age=0}={}){
 const dom=new JSDOM(markup,{url:'http://localhost/react/',runScripts:'outside-only'}),w=dom.window,sockets=[];
 class Socket{constructor(){sockets.push(this);this.sent=[]}send(s){this.sent.push(JSON.parse(s))}close(){this.onclose?.()}}
 w.WebSocket=Socket;const server=()=>Date.now();
 if(skew){const real=w.Date.now.bind(w.Date);w.Date.now=()=>real()+skew;w.eval(gainsAdapterSource)}
 const headers={get:k=>k==='date'?new Date(server()).toUTCString():null};
 w.fetch=async url=>(!oracle&&url.startsWith('/api/oracle/'))?{ok:false,status:404,json:async()=>({error:'not_found'})}:({ok:true,...(skew?{headers}:{}),json:async()=>url.includes('/book')?(()=>{const market=decodeURIComponent(url.split('/markets/')[1].split('/')[0]);const b=book(market);b.timestamp-=age;if(market==='ETH/USD'){b.markPrice='200';b.asks[0].price='201';b.bids[0].price='199'}return b})():{data:[]}});w.eval(source);await w.OpenfundDepth.select('BTC/USD');
 return {w,sockets,close(){w.dispatchEvent(new w.Event('pagehide'));w.close()}}
}
test('restores Book/Trades and ignores acknowledgement or malformed trade payloads',async()=>{
 const a=await setup();try{const s=a.sockets[0];s.onopen();assert.deepEqual(s.sent.map(x=>x.channel),['book','trades']);assert.deepEqual([...a.w.document.querySelectorAll('[data-book-tab]:not([hidden])')].map(x=>x.dataset.bookTab),['book','trades']);assert.equal(a.w.document.querySelector('[data-book-tab="community"]').hidden,true,'community news stays hidden until the server covers the market');
 for(const data of [undefined,null,{},[null,undefined,{}]])assert.doesNotThrow(()=>s.onmessage({data:JSON.stringify({op:'subscribed',channel:'trades',data})}));
 assert.equal(a.w.document.querySelectorAll('#trades-list .tr-row').length,0);
 const envelopeBook=book();delete envelopeBook.market;envelopeBook.asks[0].price='102';s.onmessage({data:JSON.stringify({channel:'book',market:'BTC/USD',snapshot:true,seq:1,data:envelopeBook})});assert.ok(a.w.document.querySelector('#book-asks').textContent.includes('102'));
 const trade={market:'BTC/USD',price:'101',sizeUsd:'202',side:'long',action:'TradeOpenedMarket',timestamp:Date.now(),txHash:'0x'+'a'.repeat(64)};
 s.onmessage({data:JSON.stringify({channel:'trades',snapshot:true,data:[trade,trade]})});assert.equal(a.w.document.querySelectorAll('#trades-list .tr-row').length,1);
 s.onmessage({data:JSON.stringify({channel:'trades',data:[{...trade,price:'NaN'},{...trade,market:'ETH/USD'}]})});assert.equal(a.w.document.querySelectorAll('#trades-list .tr-row').length,1);
 }finally{a.close()}
})
test('sequence gaps clear stale ladders and resubscribe; symbol switches cannot leak old levels',async()=>{
 const a=await setup();try{const old=a.sockets[0];old.onopen();old.onmessage({data:JSON.stringify({channel:'book',snapshot:true,seq:1,data:book()})});assert.equal(a.w.document.querySelectorAll('#book-asks .bk-row').length,1);
 old.onmessage({data:JSON.stringify({channel:'book',seq:3,data:book()})});assert.equal(a.w.document.querySelectorAll('#book-asks .bk-row').length,0);assert.equal(old.sent.at(-2).op,'unsubscribe');assert.equal(old.sent.at(-1).op,'subscribe');
 await a.w.OpenfundDepth.select('ETH/USD');old.onmessage({data:JSON.stringify({channel:'book',snapshot:true,seq:4,data:book()})});assert.ok(a.w.document.querySelector('#book-asks').textContent.includes('201'));
 const socket=a.sockets.at(-1);socket.onmessage({data:JSON.stringify({channel:'book',snapshot:true,seq:1,data:{...book('ETH/USD'),asks:[{price:'NaN',size:'1',sizeUsd:'1',cumulativeUsd:'1'}]}})});assert.ok(!a.w.document.querySelector('#book-asks').textContent.includes('NaN'));
 socket.onmessage({data:JSON.stringify({op:'ping'})});assert.equal(socket.sent.at(-1).op,'pong');
 }finally{a.close()}
})
test('shared workspace retains real feed integration and does not hide Book/Trades controls',()=>{
 const workspace=readFileSync(new URL('../src/features/terminal/TradingPages.tsx',import.meta.url),'utf8');assert.ok(workspace.includes('legacy/market-depth.js'));assert.ok(!workspace.includes('.book-panel .panel-tabs,.book-tools'));assert.ok(workspace.includes('legacy/react-boot.js'));assert.ok(workspace.includes('workspace.css?raw'));const styles=readFileSync(new URL('../src/features/terminal/workspace.css',import.meta.url),'utf8');assert.ok(styles.includes('prefers-reduced-motion'));
 /* v0.3.1: the boot logic moved to the external CSP-safe react-boot.js;
    synthetic market data must stay disabled there */
 const boot=readFileSync(new URL('../public/legacy/react-boot.js',import.meta.url),'utf8');assert.ok(boot.includes('syntheticMarketData: false'));assert.ok(boot.includes('openfund-display'));assert.ok(boot.includes('of-boot-data'));
})
test('a dropped socket keeps the last verified ladder marked stale, then reconnects and resubscribes',async()=>{
 const a=await setup();try{const s=a.sockets[0];s.onopen();s.onmessage({data:JSON.stringify({channel:'book',snapshot:true,seq:1,data:book()})});
 const panel=a.w.document.querySelector('.book-panel');assert.equal(a.w.document.querySelectorAll('#book-asks .bk-row').length,1);assert.ok(!panel.classList.contains('is-stale'));
 s.close();assert.equal(a.w.document.querySelectorAll('#book-asks .bk-row').length,1,'ladder retained through a brief disconnect');assert.ok(panel.classList.contains('is-stale'),'retained ladder is marked stale');
 await new Promise(r=>setTimeout(r,1700));const next=a.sockets.at(-1);assert.notEqual(next,s,'a new socket was opened');next.onopen();assert.deepEqual(next.sent.map(x=>x.channel),['book','trades']);
 next.onmessage({data:JSON.stringify({channel:'book',snapshot:true,seq:1,data:book()})});assert.ok(!panel.classList.contains('is-stale'),'fresh snapshot clears the stale mark');
 }finally{a.close()}
})

/* Real-time price pipeline: Gains adapter socket → PriceBoard. Only the
   transport is faked; the shipped scripts run unmodified. */
const terminalDataSource=readFileSync(new URL('../public/legacy/terminal-data.js',import.meta.url),'utf8')
function setupFeed({failFirstBoot=false}={}){
 const dom=new JSDOM('<!doctype html><body></body>',{url:'http://localhost/react/',runScripts:'outside-only'}),w=dom.window,sockets=[];let calls=0
 class Socket{constructor(){sockets.push(this);this.sent=[];this.readyState=0}send(s){this.sent.push(JSON.parse(s))}close(){this.readyState=3;this.onclose?.()}}
 w.WebSocket=Socket
 /* this origin serves no Open Oracle: the adapter uses the Gains socket (fallback path) */
 w.fetch=async url=>{if(url.includes('/api/oracle/'))return{ok:false,status:404,json:async()=>({error:'not_found'})};calls++;if(failFirstBoot&&calls<=2)return{ok:false,status:503,json:async()=>({})};return{ok:true,json:async()=>({data:url.endsWith('/markets')?[{symbol:'BTC/USD',base:'BTC',pricePrecision:2}]:[{market:'BTC/USD',mark:'100',index:'100',updatedAt:1000}]})}}
 w.eval(gainsAdapterSource);w.eval(terminalDataSource)
 return {w,sockets,close(){w.close()}}
}
test('older price updates never overwrite a newer mark',async()=>{
 const a=setupFeed();try{const board=new a.w.OpenfundTerminal.PriceBoard();await board.boot();const s=a.sockets[0];s.readyState=1;s.onopen()
 const push=(mark,updatedAt,seq)=>s.onmessage({data:JSON.stringify({channel:'prices',seq,data:[{market:'BTC/USD',mark,index:mark,updatedAt}]})})
 push('105',3000,1);assert.equal(board.getMark('BTC/USD'),105)
 push('101',2000,2);assert.equal(board.getMark('BTC/USD'),105,'out-of-order replay ignored')
 push('106',4000,3);assert.equal(board.getMark('BTC/USD'),106)
 }finally{a.close()}
})
test('board listeners learn which market changed so unrelated ticks can be skipped',async()=>{
 const a=setupFeed();try{const board=new a.w.OpenfundTerminal.PriceBoard();await board.boot();const seen=[];board.on((_,changed)=>seen.push(changed&&changed.market));const s=a.sockets[0];s.onopen()
 s.onmessage({data:JSON.stringify({channel:'prices',seq:1,data:[{market:'ETH/USD',mark:'5',updatedAt:5000}]})});assert.ok(seen.includes('ETH/USD'))
 }finally{a.close()}
})
test('a failed boot is retryable instead of caching the rejection',async()=>{
 const a=setupFeed({failFirstBoot:true});try{const board=new a.w.OpenfundTerminal.PriceBoard()
 await assert.rejects(board.boot());await board.boot();assert.equal(board.getMark('BTC/USD'),100)
 }finally{a.close()}
})

test('with Open Oracle on the origin the book is read from /api/oracle and polled, without a venue socket',async()=>{
 const a=await setup({oracle:true});try{
  assert.equal(a.sockets.length,0);
  assert.equal(a.w.document.querySelectorAll('#book-asks .bk-row').length,1);
  assert.ok(a.w.document.querySelector('.of-oracle-badge'));
 }finally{a.close()}
})

const rowsOf=(w,side)=>[...w.document.querySelectorAll(`#book-${side} .bk-row`)].map(r=>[...r.querySelectorAll('span')].map(x=>x.textContent))
test('low-priced and forex levels keep the market precision, and grouping sums the levels of a price step',async()=>{
 const a=await setup();try{
  const level=(price,size,cumulativeUsd)=>({price,size,sizeUsd:String(Number(price)*size),cumulativeUsd:String(cumulativeUsd)})
  const show=async(market,precision,data)=>{await a.w.OpenfundDepth.select(market,precision);const s=a.sockets.at(-1);s.onmessage({data:JSON.stringify({channel:'book',market,snapshot:true,seq:1,data:{market,timestamp:Date.now(),...data}})})}
  const pick=v=>{const g=a.w.document.querySelector('#book-group');g.value=v;g.dispatchEvent(new a.w.Event('change'))}
  await show('PEPE/USD',8,{markPrice:'0.00000415',asks:[level('0.00000416',1000000,4.16),level('0.00000417',2000000,12.5)],bids:[level('0.00000414',1000000,4.14),level('0.00000413',2000000,12.4)]})
  assert.deepEqual(rowsOf(a.w,'asks').map(r=>r[0]),['0.00000417','0.00000416'])
  assert.deepEqual(rowsOf(a.w,'bids').map(r=>r[0]),['0.00000414','0.00000413'])
  assert.equal(a.w.document.querySelector('#book-mid-price').textContent,'0.00000415')
  assert.ok(a.w.document.querySelector('#book-spread').textContent.endsWith('0.00000002'))
  assert.equal(rowsOf(a.w,'asks')[0][1],'2,000,000','a size is not written with price decimals')
  pick('10')
  assert.deepEqual(rowsOf(a.w,'asks'),[['0.0000042','3,000,000','3,000,000']],'asks round up into one step')
  assert.deepEqual(rowsOf(a.w,'bids'),[['0.0000041','3,000,000','3,000,000']],'bids round down into one step')
  await show('EUR/USD',5,{markPrice:'1.17000',asks:[level('1.17004',10,11.7),level('1.17012',20,35.1),level('1.17019',5,41)],bids:[level('1.16996',10,11.7)]})
  assert.deepEqual(rowsOf(a.w,'asks').map(r=>[r[0],r[1],r[2]]),[['1.1702','25','35'],['1.1701','10','10']])
  pick('1')
  assert.deepEqual(rowsOf(a.w,'asks').map(r=>r[0]),['1.17019','1.17012','1.17004'])
  /* the details of a market can arrive after its book */
  await show('LATE/USD',null,{markPrice:'0.1234',asks:[level('0.1235',1,1)],bids:[level('0.1233',1,1)]})
  assert.equal(rowsOf(a.w,'asks')[0][0],'0.1235')
  await a.w.OpenfundDepth.select('LATE/USD',5);a.w.OpenfundDepth.renderBook()
  assert.equal(rowsOf(a.w,'asks')[0][0],'0.12350')
 }finally{a.close()}
})

test('a wrong computer clock does not hide a live book, and an old book stays refused',async()=>{
 for(const skew of [-300000,-5000,-1500,16000,300000]){
  const live=await setup({oracle:true,skew});try{assert.equal(live.w.document.querySelectorAll('#book-asks .bk-row').length,1,`clock off by ${skew} ms`)}finally{live.close()}
  const old=await setup({oracle:true,skew,age:20000});try{assert.equal(old.w.document.querySelectorAll('#book-asks .bk-row').length,0,`old book, clock off by ${skew} ms`)}finally{old.close()}
 }
})

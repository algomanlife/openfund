import test from 'node:test'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs'
import vm from 'node:vm'
import pg from 'pg'
import { Engine } from '../engine.js'
import { ChallengeService, normalizeRules } from '../evaluation.js'
import { shiftRiskBasis } from '../rewards.js'
import { D } from '../trading-math.js'
import { PLAN_SEEDS } from '../plan-catalog.js'
const url=process.env.DATABASE_URL
if (!/test|audit|_ci/.test(url || '')) throw Error('Use a disposable test DATABASE_URL')
test('FP engine: preview, market and pending fills, partial close, caps and old snapshots', async () => {
  const pool=new pg.Pool({connectionString:url})
  /* the CI server runs its own engine on this database with the real catalog: the markets that hold
     resting orders use names it does not list, so it can never fill them first at a live price */
  const metas=new Map([
    ['EUR/USD',{symbol:'EUR/USD',base:'EUR',quote:'USD',group:'forex',maxLeverage:1000,sizePrecision:8}],
    ['ETH/USD',{symbol:'ETH/USD',base:'ETH',quote:'USD',group:'crypto',maxLeverage:1000,sizePrecision:8,pricePrecision:2}],
    ['AAPL-TEST/USD',{symbol:'AAPL-TEST/USD',base:'AAPL',quote:'USD',group:'stocks',maxLeverage:1000,sizePrecision:8}],
    ['WHEAT-TEST/USD',{symbol:'WHEAT-TEST/USD',base:'WHEAT',quote:'USD',group:'commodities',maxLeverage:1000,sizePrecision:8}],
    ['SPX-TEST/USD',{symbol:'SPX-TEST/USD',base:'SPX',quote:'USD',group:'indices',maxLeverage:1000,sizePrecision:8}],
  ])
  const marks=new Map([['EUR/USD',1.1],['ETH/USD',2600],['SPX-TEST/USD',30000],['AAPL-TEST/USD',200],['WHEAT-TEST/USD',500]])
  const md={markets:metas,marketMeta:s=>metas.get(s),mark:s=>({mark:String(marks.get(s)),at:Date.now()}),tradeable:s=>marks.has(s)?{ok:true,mark:String(marks.get(s)),meta:metas.get(s)}:{ok:false,reason:'unknown_market'}} /* other suites' pending orders in the shared DB are on unpriced markets */
  const engine=new Engine(pool,md), service=new ChallengeService(pool)
  const ids=[]
  try {
    const {rows:[plan]}=await pool.query("SELECT id FROM challenge_plans WHERE slug='standard'")
    const create=async(funded=false,old=false,instant=false)=>{
      const {rows:[u]}=await pool.query('INSERT INTO openfund_users(wallet_address) VALUES($1) RETURNING id',['0x'+crypto.randomBytes(20).toString('hex')]);ids.push(u.id)
      const snapshot=normalizeRules({...PLAN_SEEDS.find(p=>p.slug===(instant?'instant':'standard')).configuration,conduct:{}})
      snapshot.funded=funded;snapshot.conduct={};if(old){delete snapshot.fpParityVersion;snapshot.rulesVersion=3;snapshot.referenceLeverageX=null}
      const {rows:[c]}=await pool.query(`INSERT INTO openfund_challenges(user_id,challenge_plan_id,status,account_size_usd,stage,rules_snapshot) VALUES($1,$2,'created',100000,$3,$4) RETURNING *`,[u.id,plan.id,funded?0:1,JSON.stringify(snapshot)])
      const db=await pool.connect();try{await db.query('BEGIN');await service.startTx(db,c);await db.query('COMMIT')}finally{db.release()}
      const challenge=(await pool.query('SELECT * FROM openfund_challenges WHERE id=$1',[c.id])).rows[0]
      return {user:u.id,account:challenge.demo_account_id,challenge}
    }
    const a=await create()
    const req={market:'EUR/USD',side:'long',order_type:'market',size_mode:'lots',lots:'1',leverage:100}
    const preview=await engine.previewOrder(a.user,req,a.account)
    assert.equal(preview.open_fee,'5');assert.equal(preview.required_margin,'1100')
    const opened=await engine.submitOrder(a.user,req,crypto.randomUUID(),a.account)
    assert.equal(opened.ok,true);assert.equal(Number(opened.position.open_fee),5)
    await engine.closePosition(a.user,opened.position.id,{fraction:'0.5',idempotencyKey:crypto.randomUUID()})
    const closeRows=(await pool.query("SELECT close_fee FROM trading_positions WHERE account_id=$1 AND status<>'open'",[a.account])).rows
    assert.equal(Number(closeRows[0].close_fee),2.5)
    const excess=await engine.submitOrder(a.user,{market:'ETH/USD',side:'long',margin:2601,leverage:2},crypto.randomUUID(),a.account)
    assert.equal(excess.ok,false);assert.equal(excess.reason,'above_lot_max')
    /* D2: markets without a FundingPips class trade under the Openfund terms, on every account stage */
    for (const account of [a, await create(true), await create(true,false,true)]) for (const market of ['AAPL-TEST/USD','WHEAT-TEST/USD']) {
      const order={market,side:'long',order_type:'market',margin:100,leverage:50}
      const view=await engine.previewOrder(account.user,order,account.account)
      assert.equal(view.required_margin,'100');assert.equal(Number(view.open_fee),3)
      const filled=await engine.submitOrder(account.user,order,crypto.randomUUID(),account.account)
      assert.equal(filled.ok,true,filled.reason)
      const row=(await pool.query('SELECT * FROM trading_positions WHERE id=$1',[filled.position.id])).rows[0]
      assert.equal(Number(row.margin),100);assert.equal(Number(row.open_fee),3);assert.equal(row.commission_model,null)
      await engine.closePosition(account.user,row.id,{fraction:'0.5',idempotencyKey:crypto.randomUUID()})
      const slice=(await pool.query("SELECT * FROM trading_positions WHERE parent_position_id=$1",[row.id])).rows[0]
      assert.equal(Number(slice.close_fee),1.5);assert.equal(slice.commission_model,null)
      await engine.closePosition(account.user,row.id,{idempotencyKey:crypto.randomUUID()})
      const over=await engine.submitOrder(account.user,{...order,leverage:51},crypto.randomUUID(),account.account)
      assert.equal(over.ok,false);assert.equal(over.reason,'leverage_exceeded')
    }
    const wheat=await create()
    const lots=await engine.submitOrder(wheat.user,{market:'WHEAT-TEST/USD',side:'long',order_type:'market',size_mode:'lots',lots:'25',leverage:50},crypto.randomUUID(),wheat.account)
    assert.equal(lots.ok,true,lots.reason);assert.equal(Number(lots.position.quantity),25)
    const resting=await engine.submitOrder(wheat.user,{market:'AAPL-TEST/USD',side:'long',order_type:'limit',target_price:200,margin:100,leverage:50},crypto.randomUUID(),wheat.account)
    assert.equal(resting.pending,true)
    engine.running=true;await engine.loop();engine.running=false
    const hit=(await pool.query("SELECT * FROM trading_positions WHERE account_id=$1 AND market='AAPL-TEST/USD'",[wheat.account])).rows[0]
    assert.ok(hit,'a pending stock order fills');assert.equal(Number(hit.open_fee),3);assert.equal(hit.commission_model,null)
    const capped=await engine.submitOrder(a.user,{...req,lots:'21'},crypto.randomUUID(),a.account).catch(e=>({ok:false,reason:e.message}))
    assert.equal(capped.ok,false);assert.equal(capped.reason,'above_lot_max')
    const m=await create(true)
    /* D1: the ticket's margin (browser module) is the engine's, in every size mode */
    const ctx={window:{}};for(const file of ['prop-leverage','position-sizing']) vm.runInNewContext(fs.readFileSync(new URL(`../../web-react/public/legacy/${file}.js`,import.meta.url),'utf8'),ctx)
    const spx=metas.get('SPX-TEST/USD'),PS=ctx.window.OpenfundPositionSizing
    const tiers=ctx.window.OpenfundPropLeverage.marginTiers(spx,'SPX-TEST/USD',{fpParityVersion:1,model:'standard',funded:true})
    for(const lots of ['0.05','0.10','0.50','1.0']) {
      const shown=PS.ticketFigures({mode:'lots',quantity:lots,leverage:50,price:'30000',quantityPrecision:8,tiers,contractSize:'1'})
      for(const size of [{size_mode:'lots',lots},{size_mode:'quantity',quantity:lots},{margin:Number(shown.margin)}]) {
        const p=await engine.previewOrder(m.user,{market:'SPX-TEST/USD',side:'long',order_type:'market',leverage:50,...size},m.account)
        assert.equal(D(p.required_margin).toFixed(10),shown.margin,`${lots} ${JSON.stringify(size)}`)
        assert.equal(D(p.quantity).toFixed(8),D(lots).toFixed(8))
      }
    }
    const tierReq={market:'SPX-TEST/USD',side:'long',size_mode:'quantity',quantity:'0.5',leverage:50,order_type:'limit',target_price:30000}
    const tierPreview=await engine.previewOrder(m.user,tierReq,m.account)
    assert.equal(tierPreview.required_margin,'1040');assert.equal(tierPreview.open_fee,'0')
    const pending=await engine.submitOrder(m.user,tierReq,crypto.randomUUID(),m.account)
    assert.equal(pending.pending,true)
    engine.running=true
    await engine.loop()
    engine.running=false
    const pos=(await pool.query("SELECT * FROM trading_positions WHERE account_id=$1 AND status='open'",[m.account])).rows[0]
    assert.ok(pos);assert.equal(Number(pos.margin),1040);assert.equal(Number(pos.quantity),0.5)
    const old=await create(false,true)
    const legacy=await engine.previewOrder(old.user,{market:'ETH/USD',side:'long',margin:100,leverage:20},old.account)
    assert.equal(legacy.open_fee,'0.7')
    const instant=await create(true,false,true)
    const beforeSnapshot=JSON.stringify(instant.challenge.rules_snapshot)
    await service.observeEquityTx(pool,instant.challenge,'105000','105000')
    const locked=(await pool.query('SELECT * FROM challenge_trailing WHERE challenge_id=$1',[instant.challenge.id])).rows[0]
    assert.equal(Number(locked.trailing_floor),100000);assert.equal(locked.locked_breakeven,true)
    await shiftRiskBasis(pool,instant.challenge,103000,D(-2000))
    const afterReward=(await pool.query('SELECT * FROM challenge_trailing WHERE challenge_id=$1',[instant.challenge.id])).rows[0]
    assert.equal(afterReward.trailing_floor,locked.trailing_floor);assert.equal(afterReward.peak_equity,locked.peak_equity);assert.equal(afterReward.locked_breakeven,true)
    await service.observeEquityTx(pool,instant.challenge,'150000','150000')
    const later=(await pool.query('SELECT * FROM challenge_trailing WHERE challenge_id=$1',[instant.challenge.id])).rows[0]
    assert.equal(later.trailing_floor,locked.trailing_floor);assert.equal(later.locked_breakeven,true)
    assert.equal(JSON.stringify((await pool.query('SELECT rules_snapshot FROM openfund_challenges WHERE id=$1',[instant.challenge.id])).rows[0].rules_snapshot),beforeSnapshot)

  } finally {
    await engine.stop()
    for(const id of ids) {
      await pool.query('DELETE FROM trading_ledger WHERE user_id=$1',[id])
      await pool.query('DELETE FROM position_close_requests WHERE account_id IN (SELECT id FROM demo_accounts WHERE user_id=$1)',[id])
      await pool.query('DELETE FROM trading_positions WHERE user_id=$1',[id])
      await pool.query('DELETE FROM trading_orders WHERE user_id=$1',[id])
    }
    await pool.end()
  }
})

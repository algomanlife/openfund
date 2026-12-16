import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
import { FP_BASE_LEVERAGE, FP_LEVERAGE, FP_TIERS, fpCommission, tierMargin, fpOrderEconomics } from '../fp-policy.js'
import { propMaxLeverage, PROP_LEVERAGE_POLICY } from '../prop-leverage.js'
import { normalizeRules, evaluateRules } from '../evaluation.js'
import { cycleEligibility, shiftRiskBasis } from '../rewards.js'
import { contractSpec } from '../contract-specs.js'
import { D, closingFee, feePct } from '../trading-math.js'
import { PLAN_SEEDS } from '../plan-catalog.js'
const fixture = JSON.parse(fs.readFileSync(new URL('./fixtures/fundingpips/2026-12-01.json', import.meta.url)))
const meta = (group, base) => ({ group, base, symbol: `${base}/USD`, quote: 'USD', sizePrecision: 8, pricePrecision: 2, maxLeverage: 1000 })
const assets = { forex: meta('forex','EUR'), metals: meta('commodities','XAU'), energies: meta('commodities','WTI'), indices: meta('indices','SPX'), crypto: meta('crypto','BTC') }
const rules = (model, funded = false) => ({ fpParityVersion: 1, model, funded })
test('FP1–3: official base and phase matrices, catalog and browser agree field by field', () => {
  assert.deepEqual(FP_BASE_LEVERAGE, fixture.base)
  assert.deepEqual(FP_TIERS, fixture.masterTiers)
  const ctx = { window: {} }
  vm.runInNewContext(fs.readFileSync(new URL('../../web-react/public/legacy/prop-leverage.js', import.meta.url), 'utf8'), ctx)
  assert.deepEqual(JSON.parse(JSON.stringify(ctx.window.OpenfundPropLeverage.FP)), FP_LEVERAGE)
  for (const model of Object.keys(fixture.base)) {
    const actualModel=PLAN_SEEDS.find(p=>p.slug===model).configuration.model
    assert.deepEqual(PLAN_SEEDS.find(p => p.slug === model).configuration.referenceLeverageX, fixture.base[model])
    for (const funded of [false, true]) for (const [asset, m] of Object.entries(assets)) {
      if (model === 'instant' && !funded) continue
      const expected = funded ? (asset === 'crypto' ? fixture.masterCrypto[model] : asset === 'forex' ? fixture.base[model].forex : 50) : fixture.base[model][asset]
      assert.equal(propMaxLeverage(m,m.symbol,null,rules(actualModel,funded)), expected, `${model} ${funded} ${asset}`)
      assert.equal(ctx.window.OpenfundPropLeverage.maxLeverage(m,m.symbol,null,rules(actualModel,funded)), expected)
    }
  }
})
test('D2: a market without a FundingPips class keeps Openfund leverage, fee and size rules', () => {
  const ctx = { window: {} }
  vm.runInNewContext(fs.readFileSync(new URL('../../web-react/public/legacy/prop-leverage.js', import.meta.url), 'utf8'), ctx)
  for (const m of [meta('stocks','AAPL'), meta('commodities','WHEAT')]) {
    const cap = PROP_LEVERAGE_POLICY.groups[m.group]
    for (const r of [rules('standard'), rules('standard',true), rules('one-phase'), rules('instant',true)]) {
      assert.equal(propMaxLeverage(m,m.symbol,null,r), cap)
      assert.equal(ctx.window.OpenfundPropLeverage.maxLeverage(m,m.symbol,null,r), cap)
      assert.equal(propMaxLeverage({...m,maxLeverage:7},m.symbol,null,r), 7, 'the market limit still wins')
      assert.equal(fpOrderEconomics({meta:m,market:m.symbol,rules:r,price:200,leverage:10,margin:100}), null)
    }
    assert.equal(fpCommission(m,m.symbol,1,200,'standard'), null)
    assert.equal(contractSpec(m,m.symbol).lotMax, null)
    const md={marketMeta:()=>m}, p={market:m.symbol,margin:100,leverage:10,quantity:5,entry_price:200}
    const legacy=D(1000).times(feePct(m,m.symbol)).div(100).toString()
    for (const commission_model of [null,'standard']) assert.equal(closingFee({...p,commission_model},md).toString(), legacy)
  }
  for (const m of Object.values(assets)) assert.ok(contractSpec(m,m.symbol).lotMax, 'mapped classes keep their lot ceiling')
})
test('FP3: cumulative margin uses hand-calculated tier boundary amounts, including above the last tier', () => {
  for (const [lots, expected] of [['0.05','30'],['0.10','80'],['0.15','140'],['0.25','290'],['0.50','1040'],['0.60','1640']]) {
    assert.equal(tierMargin(lots,1,30000).toFixed(10), D(expected).toFixed(10))
    const input = { meta: assets.indices, market:'SPX/USD', rules:rules('standard',true), price:30000, leverage:50 }
    const sized = fpOrderEconomics({ ...input, quantity:lots })
    assert.equal(sized.margin.toFixed(10), D(expected).toFixed(10))
    assert.equal(fpOrderEconomics({ ...input, margin:expected }).quantity.toString(), D(lots).toString())
  }
})
test('FP7: lot limits cover quantity and collateral modes with exact allowed boundaries', () => {
  for (const [asset, price, cap] of [['crypto',100,1],['forex',1,20]]) {
    const m=assets[asset], spec=contractSpec(m,m.symbol), input={meta:m,market:m.symbol,rules:rules('standard'),price,leverage:asset==='crypto'?2:100}
    const quantity = D(cap).times(spec.contractSize)
    assert.equal(fpOrderEconomics({...input,quantity}).lots.toString(),String(cap))
    assert.throws(()=>fpOrderEconomics({...input,quantity:quantity.plus(spec.contractSize)}), /above_lot_max/)
    assert.throws(()=>fpOrderEconomics({...input,margin:quantity.plus(spec.contractSize).times(price).div(input.leverage)}), /above_lot_max/)
    assert.equal(spec.lotMax,String(cap))
  }
})
test('FP9: commissions use independent per-lot constants and the official crypto example', () => {
  for (const model of ['standard','one-phase','instant']) {
    const fee=model==='instant'?'7.00':'5.00'
    assert.equal(fpCommission(assets.forex,'EUR/USD',100000,1.1,model).toFixed(2),fee)
    assert.equal(fpCommission(assets.metals,'XAU/USD',100,2000,model).toFixed(2),fee)
    assert.equal(fpCommission(assets.energies,'WTI/USD',1000,70,model).toFixed(2),'0.00')
    assert.equal(fpCommission(assets.indices,'SPX/USD',1,30000,model).toFixed(2),'0.00')
    assert.equal(fpCommission(meta('crypto','ETH'),'ETH/USD',1,2600,model).toFixed(2),'1.04')
  }
})
test('FP4–5: Instant cushion and largest-loss condition block rewards without breaching the account', () => {
  const r={...rules('instant'),minPayoutPct:1,rewardCycles:[{key:'biweekly',splitPct:95,firstAfterDays:14,everyDays:14}]}
  const decide=(balance,tradeNets)=>cycleEligibility({rules:r,cycleKey:'biweekly',startingBalance:10000,balance,tradeNets,firstFillAt:'2026-01-01T00:00:00Z',now:Date.parse('2026-01-16T00:00:00Z')})
  assert.equal(decide(10300,[100,-50]).eligible,false)
  assert.equal(decide(10400,[100,-101]).eligible,false)
  const pass=decide(10400,[100,-100])
  assert.equal(pass.eligible,true);assert.equal(pass.reward,'95.00');assert.equal(pass.grossProfit,'100.00')
  assert.equal(pass.safetyCushion,'300.00')
  assert.equal(cycleEligibility({rules:{...r,fpParityVersion:undefined},cycleKey:'biweekly',startingBalance:10000,balance:10400}).reward,'380.00')
})
test('FP6: reward shifts never reset a new floor; old snapshot behavior and bytes are preserved', async () => {
  for (const parity of [undefined,1]) {
    const snapshot={drawdownMode:'trailing',maxTotalLossPct:5,...(parity?{fpParityVersion:parity}:{})}, before=JSON.stringify(snapshot), writes=[]
    await shiftRiskBasis({query:async(sql,args)=>{writes.push({sql,args});return {rows:[]}}},{id:'synthetic',rules_snapshot:snapshot},10300,D(-700))
    assert.equal(writes.some(w=>w.sql.includes('UPDATE challenge_trailing')),!parity)
    assert.equal(JSON.stringify(snapshot),before)
  }
  const r=normalizeRules({model:'instant',drawdownMode:'trailing',dailyLossPct:99,maxTotalLossPct:5,trailingLockAtProfitPct:5})
  for (const peak of [10500,11000,50000]) {
    const result=evaluateRules({rules:r,stage:0,startingBalance:10000,balance:10300,equity:10300,trailing:{peakEquity:peak}})
    assert.equal(result.metrics.trailing.floor,'10000.00');assert.equal(result.status,'none')
  }
  const legacy={...r,fpParityVersion:undefined,rulesVersion:3}
  assert.equal(evaluateRules({rules:legacy,stage:0,startingBalance:10000,balance:20000,equity:20000,trailing:{peakEquity:11000}}).metrics.trailing.floor,'10500.00')
})
test('FP8: previously issued payout cycles remain readable without replacing their snapshot', () => {
  const snapshot={rulesVersion:3,fundedPayoutVersion:'funded-v1',rewardCycles:[{key:'biweekly',intervalDays:14,splitPct:85}],minPayoutPct:1}
  const before=JSON.stringify(snapshot)
  const result=cycleEligibility({rules:snapshot,cycleKey:'biweekly',startingBalance:10000,balance:11000,activatedAt:'2026-01-01T00:00:00Z',now:Date.parse('2026-01-16T00:00:00Z')})
  assert.equal(result.eligible,true);assert.equal(result.reward,'850.00')
  assert.equal(result.checks.find(c=>c.key==='waiting_period').from,'funded_activation')
  assert.equal(JSON.stringify(snapshot),before)
})
test('FP10: no sold add-on field and daily Master auto-close is retained', () => {
  for(const plan of PLAN_SEEDS) assert.equal(Object.keys(plan.configuration).some(k=>/add.?on|swap.?free|swing/i.test(k)),false)
  for(const model of ['standard','one-phase']) assert.equal(PLAN_SEEDS.find(p=>p.slug===model).configuration.conduct.holding.mode,'auto_close_daily')
  const copy=fs.readFileSync(new URL('../../web-react/src/features/rulebook/content.ts',import.meta.url),'utf8')
  assert.doesNotMatch(copy,/Swing add-on|Swap-Free add-on/i)
})

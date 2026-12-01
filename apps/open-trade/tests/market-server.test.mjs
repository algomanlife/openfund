import test from 'node:test';
import assert from 'node:assert/strict';
import { recordedMarketServer } from './fixtures/market-server.mjs';
import { publicOracleResponse } from '../electron/public-oracle.mjs';

test('recorded native chart acceptance uses the actual read bridge and refuses financial writes', async () => {
  const fixture = await recordedMarketServer();
  try {
    for (const path of ['/api/oracle/markets', '/api/oracle/prices', '/api/oracle/markets/BTC-USD/candles?interval=1m']) {
      const response = await publicOracleResponse(new Request('open-trade://app' + path), fixture.origin);
      assert.equal(response.status, 200);
      const data = await response.json();
      assert.equal(data.fixture, 'gains-btc-usd.json');
      assert.ok(data.data.length > 0);
      if (path.includes('candles')) assert.ok(data.data.length > 100);
      if (path.includes('prices')) assert.equal(data.data[0].stale, true);
    }
    assert.equal((await fetch(fixture.origin + '/orders', { method: 'POST' })).status, 405);
    assert.equal((await fetch(fixture.origin + '/auth/me')).status, 404);
    assert.equal((await fetch(fixture.origin + '/api/oracle/stream')).status, 503);
  } finally { await fixture.close(); }
});

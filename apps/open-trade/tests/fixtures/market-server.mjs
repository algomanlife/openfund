/* Read-only recorded chart transport for native UI acceptance. Never used by
   the packaged application or by wallet/financial lifecycle acceptance. */
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
const recording = JSON.parse(readFileSync(new URL('../../../../packages/openfund-charts/test/fixtures/gains-btc-usd.json', import.meta.url), 'utf8'));

export async function recordedMarketServer() {
  const reads = [];
  const server = createServer((req, res) => {
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Cache-Control', 'no-store');
    if (req.method !== 'GET') { res.writeHead(405); return res.end('{"error":"read_only_chart_fixture"}'); }
    const { pathname } = new URL(req.url, 'http://127.0.0.1');
    const last = recording.bars.at(-1);
    let data;
    if (pathname === '/api/oracle/markets') data = [{ ...recording.info, symbol: 'BTC/USD', base: 'BTC', quote: 'USD', group: 'crypto' }];
    else if (pathname === '/api/oracle/prices') data = [{ market: 'BTC/USD', price: String(last.close), at: last.time, stale: true, mode: 'recorded-fixture' }];
    else if (pathname === '/api/oracle/markets/BTC-USD/candles') data = recording.bars;
    else if (pathname === '/api/oracle/stream') { res.writeHead(503); return res.end('{"error":"no_live_stream_in_recording"}'); }
    else if (pathname === '/health') return res.end('{"ok":true,"scope":"recorded-chart-test"}');
    else { res.writeHead(404); return res.end('{"error":"not_in_chart_fixture"}'); }
    reads.push(pathname);
    res.end(JSON.stringify({ data, fixture: 'gains-btc-usd.json' }));
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  return {
    origin: 'http://127.0.0.1:' + server.address().port, reads,
    close: () => new Promise(resolve => { server.close(resolve); server.closeAllConnections(); }),
  };
}

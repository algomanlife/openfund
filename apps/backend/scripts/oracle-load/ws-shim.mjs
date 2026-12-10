/** The Gains price socket, pointed at the fake providers (see preload.mjs). */
import WebSocket from 'ws'

const port = Number(process.env.ORACLE_LOAD_PROVIDER_PORT)
export default class LoadTestSocket extends WebSocket {
  constructor(url, ...rest) {
    super(String(url).startsWith('wss://api.gains.trade/') ? `ws://127.0.0.1:${port}/gains/ws` : url, ...rest)
  }
}

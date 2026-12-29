/* Pure product, selection and wallet-error rules for the Open Trade renderer.
 * No network, storage or wallet access lives here, so every rule is covered
 * by tests/desktop-model.test.mjs. The backend remains the only source of
 * record: these functions only decide what may be shown or requested. */

export const PRODUCTS = Object.freeze(["prop", "perpetual"]);
const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
const WALLET = /^0x[0-9a-f]{40}$/;

export const isProduct = (value) => PRODUCTS.includes(value);

/** Simulated Prop accounts in the signed-in wallet's directory. */
export function propAccounts(accounts) {
  return (Array.isArray(accounts) ? accounts : []).filter(
    (a) => a?.product === "prop" && UUID.test(String(a.id)),
  );
}

/** The wallet's read-only Gains entry, only when it matches the session wallet. */
export function perpetualAccount(accounts, wallet) {
  const w = String(wallet || "").toLowerCase();
  if (!WALLET.test(w)) return null;
  return (
    (Array.isArray(accounts) ? accounts : []).find(
      (a) =>
        a?.product === "perpetual" &&
        String(a.id).toLowerCase() === `gains:arbitrum:${w}`,
    ) || null
  );
}

/** A stored selection is restored only if it still belongs to this directory. */
export function restoreSelection(saved, accounts, wallet) {
  if (!saved || typeof saved !== "object") return null;
  if (saved.wallet !== String(wallet || "").toLowerCase()) return null;
  if (saved.product === "perpetual") {
    const p = perpetualAccount(accounts, wallet);
    return p ? { product: "perpetual", account: p } : null;
  }
  if (saved.product === "prop") {
    const a = propAccounts(accounts).find((x) => x.id === saved.id);
    return a ? { product: "prop", account: a } : null;
  }
  return null;
}

/** Gains snapshots are shown only for the authenticated wallet. */
export function perpetualSnapshotFor(snapshot, wallet) {
  const w = String(wallet || "").toLowerCase();
  return !!snapshot &&
    snapshot.source === "gains:arbitrum" &&
    String(snapshot.wallet).toLowerCase() === w &&
    snapshot.capabilities?.readOnly === true
    ? snapshot
    : null;
}

/** Workspace preference key, separated by wallet and product. */
export function preferenceKey(name, { wallet, product }) {
  const w = WALLET.test(String(wallet || "").toLowerCase())
    ? String(wallet).toLowerCase()
    : "guest";
  return `ot-${isProduct(product) ? product : "explore"}-${w}-${name}`;
}

/** Trading controls are only ever enabled for a writable Prop account. */
export const canSimulateTrade = (product, account) =>
  product === "prop" && !!account && account.readOnly !== true;

/** Classify a wallet or sign-in failure into a stable, translatable code. */
export function walletErrorCode(error) {
  const code = error?.code ?? error?.cause?.code;
  const text = String(error?.message || error || "").toLowerCase();
  if (code === 4001 || code === 5000 || code === 5002 || /user rejected|rejected by user|user denied|request rejected|user disapproved/.test(text))
    return "rejected";
  if (/proposal expired|pairing expired|expired/.test(text)) return "expired";
  if (/project ?id|unauthorized|403|invalid key/.test(text)) return "project";
  if (/relay|websocket|socket stalled|network|fetch failed|failed to fetch/.test(text)) return "relay";
  if (/chain|arbitrum/.test(text)) return "chain";
  if (/mismatch/.test(text)) return "mismatch";
  return "unknown";
}

/** Repeats the connection check. Every successful check restores the session,
 *  also the first one after a failure, so a trader who started offline is not
 *  left on the sign-in page until the next regular check. */
export function watchConnection({ check, restore, onUnavailable, retryDelay, interval = 30000 }) {
  let stopped = false, attempt = 0, timer;
  const run = async () => {
    try {
      const network = await check();
      if (stopped) return;
      attempt = network === "online" ? 0 : attempt + 1;
      if (network === "online") await restore();
    } catch {
      if (stopped) return;
      attempt++;
      onUnavailable();
    }
    if (!stopped) timer = setTimeout(run, attempt ? retryDelay(attempt) : interval);
  };
  void run();
  return () => { stopped = true; clearTimeout(timer); };
}

/** Loads the market catalog and keeps trying until it answers, so an app that
 *  started offline fills its market list when the network returns. */
export function loadCatalog({ load, onLoaded, onFailed, retryDelay, network = globalThis }) {
  let stopped = false, loading = false, attempt = 0, timer;
  const run = async () => {
    if (stopped || loading) return;
    loading = true;
    clearTimeout(timer);
    try {
      const catalog = await load();
      if (stopped) return;
      stop();
      onLoaded(catalog);
    } catch {
      if (stopped) return;
      timer = setTimeout(run, retryDelay(++attempt));
      onFailed();
    } finally { loading = false; }
  };
  const stop = () => { stopped = true; clearTimeout(timer); network.removeEventListener("online", run); };
  network.addEventListener("online", run);
  void run();
  return { retry: run, stop };
}

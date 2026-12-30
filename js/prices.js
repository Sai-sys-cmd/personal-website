// Live bitcoin prices, straight from the exchanges: Kraken's order book and
// Coinbase's best prices. Both are public and need no key. Some networks block
// them, so there's a saved copy of real prices to show instead.

const KRAKEN = "wss://ws.kraken.com/v2";
const COINBASE = "wss://ws-feed.exchange.coinbase.com";
const DEPTH = 100;
const PATIENCE = 5000; // milliseconds

export function listen(tell) {
  const bids = new Map();
  const asks = new Map();
  const news = { book: null, kraken: null, coinbase: null };
  let done = false;
  let waiting = false;

  // Prices arrive hundreds of times a second, so pass them on ten times a second
  function changed() {
    if (waiting || done) return;
    waiting = true;
    setTimeout(() => {
      waiting = false;
      if (done) return;
      if (bids.size && asks.size) {
        const best = [...bids].sort((a, b) => b[0] - a[0]).slice(0, DEPTH);
        const lowest = [...asks].sort((a, b) => a[0] - b[0]).slice(0, DEPTH);
        for (const [side, kept] of [[bids, best], [asks, lowest]]) {
          side.clear();
          for (const [price, amount] of kept) side.set(price, amount);
        }
        news.book = { bids: best, asks: lowest };
        news.kraken = { bid: best[0][0], ask: lowest[0][0] };
      }
      tell({ ...news });
    }, 100);
  }

  function stop() {
    done = true;
    for (const socket of sockets) socket.close();
  }

  const saved = fetch("js/saved-prices.json").then((answer) => answer.json()).catch(() => null);
  // Something to look at until the live ones arrive
  saved.then((prices) => { if (prices && !done && !news.book) tell(prices); });

  async function useSaved() {
    stop();
    tell((await saved) ?? { failed: true });
  }

  function open(address, hello, heard) {
    const socket = new WebSocket(address);
    socket.onopen = () => socket.send(JSON.stringify(hello));
    socket.onmessage = (message) => heard(JSON.parse(message.data));
    // Old prices aren't live prices, so if either exchange drops, drop both
    socket.onclose = () => {
      if (!done) useSaved();
    };
    return socket;
  }

  const sockets = [
    open(KRAKEN, { method: "subscribe", params: { channel: "book", symbol: ["BTC/USD"], depth: DEPTH } }, ({ channel, type, data }) => {
      if (channel !== "book") return;
      if (type === "snapshot") { bids.clear(); asks.clear(); }
      for (const [side, levels] of [[bids, data[0].bids], [asks, data[0].asks]]) {
        for (const { price, qty } of levels) qty ? side.set(price, qty) : side.delete(price);
      }
      changed();
    }),
    open(COINBASE, { type: "subscribe", product_ids: ["BTC-USD"], channels: ["ticker"] }, ({ type, best_bid: bid, best_ask: ask }) => {
      if (type !== "ticker") return;
      news.coinbase = { bid: Number(bid), ask: Number(ask) };
      changed();
    }),
  ];
  setTimeout(() => { if (!done && !(news.kraken && news.coinbase)) useSaved(); }, PATIENCE);
  return stop;
}

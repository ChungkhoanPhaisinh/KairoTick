import WebSocket, { WebSocketServer } from "ws";

const wss = new WebSocketServer({ port: 7001 });
const data = {
  "DU_MUA": [],
  "DU_BAN": [],
  "FOREIGN_BUY": [],
  "FOREIGN_SELL": []
};

function insertOrUpdate(array, newItem, max_length = 1000) {
  if (array.length == 0)
    return array.push(newItem);

  if (array[array.length - 1].time < newItem.time) {
    if (array.push(newItem) > max_length)
      array.unshift();
  }
  else
    array[array.length - 1] = newItem;

  return array.length;
}

let last_minute_timestamp = 0;
function CheckMinuteTimestamp(value) { // Check if 1-minute have passed since last timestamp
    const current_timestamp = Math.floor(value / 60000);

    if (current_timestamp > last_minute_timestamp)
        last_minute_timestamp = current_timestamp;

    return last_minute_timestamp * 60000;
}

export function OnMessage(topic, message) { // message should be a JSON object
  let timestamp;

  switch (topic) {
    case "plaintext/quotes/krx/mdds/topprice/v1/roundlot/symbol/VN30F2509":
      timestamp = CheckMinuteTimestamp(Date.parse(message.sendingTime));

      insertOrUpdate(data.DU_MUA, { time: timestamp, value: message.totalBidQtty });
      insertOrUpdate(data.DU_BAN, { time: timestamp, value: message.totalOfferQtty });

      return { time: timestamp, totalBidQtty: message.totalBidQtty, totalOfferQtty: message.totalOfferQtty, bid: message.bid, offer: message.offer };

    case "plaintext/quotes/krx/mdds/stockinfo/v1/roundlot/symbol/VN30F2509":
      timestamp = CheckMinuteTimestamp(Date.parse(message.tradingTime));

      insertOrUpdate(data.FOREIGN_BUY, { time: timestamp, value: message.buyForeignQuantity });
      insertOrUpdate(data.FOREIGN_SELL, { time: timestamp, value: message.sellForeignQuantity });

      return { time: timestamp, buyForeignQuantity: message.buyForeignQuantity, sellForeignQuantity: message.sellForeignQuantity };

    case "plaintext/quotes/krx/mdds/v2/ohlc/derivative/1/VN30F1M":
      timestamp = parseInt(message.time) * 1000;
      return { time: timestamp, open: message.open, high: message.high, low: message.low, close: message.close };

    case "plaintext/quotes/krx/mdds/v2/ohlc/index/1/VN30":
      timestamp = parseInt(message.time) * 1000;
      return { time: timestamp, value: message.close };

    default:
      break;
  }
}

wss.on('connection', function connection(ws) {
    console.log('New client connected');
    ws.send(JSON.stringify(data), { binary: false });

    // Optional: Handle client disconnect
    ws.on('close', () => console.log('Client disconnected'));
});

export function BroadcastToAll(message) {
  wss.clients.forEach(function each(client) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(message, { binary: false });
    }
  });
}

export default wss;
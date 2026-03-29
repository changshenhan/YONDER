/**
 * Webpack alias for `isows` when the installed package is incomplete.
 * viem does `require("isows").WebSocket`.
 */
let WS;
if (typeof globalThis !== "undefined" && globalThis.WebSocket) {
  WS = globalThis.WebSocket;
} else {
  try {
    WS = require("ws").WebSocket;
  } catch {
    WS = class WebSocketShim {};
  }
}

module.exports = { WebSocket: WS };

const { EventEmitter } = require("events");

class SafeEventEmitter extends EventEmitter {}

module.exports = { default: SafeEventEmitter };

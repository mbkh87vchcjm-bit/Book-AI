'use strict';
function isTrustedRenderer(event, expectedWebContents) {
  const frame = event && event.senderFrame;
  return Boolean(expectedWebContents && event && event.sender === expectedWebContents &&
    frame && frame === expectedWebContents.mainFrame &&
    typeof frame.url === 'string' && frame.url.startsWith('file://'));
}
function createTrustedHandler(isTrusted, handler) {
  if (typeof isTrusted !== 'function' || typeof handler !== 'function') {
    throw new TypeError('Trusted IPC handler requires validation and handler functions.');
  }
  return function trustedIpcHandler(event, ...args) {
    if (!isTrusted(event)) return {ok: false, error: 'untrusted-renderer'};
    return handler(event, ...args);
  };
}
module.exports = {isTrustedRenderer, createTrustedHandler};

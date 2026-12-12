import https from "node:https";

// LiveKit's worker and ElevenLabs connect with the `ws` package. It opens its own sockets and so bypasses the proxy
// Node uses with NODE_USE_ENV_PROXY. Without its createConnection, Node's agent connects, through the proxy if set.
const request = https.request as (...args: unknown[]) => ReturnType<typeof https.request>;

https.request = ((options: https.RequestOptions, ...rest: unknown[]) => {
  const isWebSocket = options.headers && "Upgrade" in options.headers;
  return request(isWebSocket ? { ...options, createConnection: undefined } : options, ...rest);
}) as typeof https.request;

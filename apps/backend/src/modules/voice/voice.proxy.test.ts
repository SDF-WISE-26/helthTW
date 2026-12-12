import { once } from "node:events";
import http from "node:http";
import https from "node:https";
import { createRequire } from "node:module";
import type { AddressInfo } from "node:net";
import { afterAll, expect, it } from "vite-plus/test";
import "./voice.proxy";

// The same `ws` that LiveKit uses, it is not a dependency of ours.
const require = createRequire(import.meta.url);
const { WebSocket } = createRequire(require.resolve("@livekit/agents"))("ws") as {
  WebSocket: new (url: string) => NodeJS.EventEmitter;
};

const proxy = http.createServer();
const { globalAgent } = https;

afterAll(() => {
  https.globalAgent = globalAgent;
  proxy.close();
});

it("sends ws connections through the proxy", async () => {
  proxy.listen(0, "127.0.0.1");
  await once(proxy, "listening");
  const { port } = proxy.address() as AddressInfo;
  // What NODE_USE_ENV_PROXY=1 does at start.
  https.globalAgent = new https.Agent({ proxyEnv: { HTTPS_PROXY: `http://127.0.0.1:${port}` } });

  const asked = new Promise<string | undefined>((resolve) => {
    proxy.on("connect", (req, socket) => {
      resolve(req.url);
      socket.destroy();
    });
    // Without the patch, ws looks up the host itself and fails here.
    new WebSocket("wss://livekit.invalid").on("error", (error: Error) => resolve(error.message));
  });

  expect(await asked).toBe("livekit.invalid:443");
});

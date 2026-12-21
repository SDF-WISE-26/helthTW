import { once } from "node:events";
import http from "node:http";
import net, { type AddressInfo } from "node:net";
import tls from "node:tls";
import { afterEach, expect, it } from "vite-plus/test";
import { createTunnel } from "./voice.tunnel";

const servers: net.Server[] = [];

afterEach(() => {
  for (const server of servers.splice(0)) server.close();
});

async function listen<T extends net.Server>(server: T) {
  servers.push(server);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  return (server.address() as AddressInfo).port;
}

// Stands in for LiveKit's relay: answers the first bytes it gets with their first byte.
async function startRelay() {
  const received: Buffer[] = [];
  const port = await listen(
    net.createServer((socket) => {
      socket.on("error", () => {});
      socket.once("data", (chunk) => {
        received.push(chunk);
        socket.end(Buffer.from([chunk[0] ?? 0]));
      });
    }),
  );
  return { port, received };
}

// Stands in for HTW's proxy: notes what it is asked for and connects to the relay instead.
async function startProxy(relayPort: number) {
  const asked: string[] = [];
  const proxy = http.createServer();
  proxy.on("connect", (req, client) => {
    asked.push(req.url ?? "");
    const upstream = net.connect(relayPort, "127.0.0.1", () => {
      client.write("HTTP/1.1 200 Connection established\r\n\r\n");
      upstream.pipe(client);
      client.pipe(upstream);
    });
    upstream.on("error", () => client.destroy());
    client.on("error", () => upstream.destroy());
  });
  return { port: await listen(proxy), asked };
}

// The first message a real TLS client sends for this server name.
async function clientHello(servername: string) {
  const hello = new Promise<Buffer>((resolve) => {
    let data = Buffer.alloc(0);
    const capture = net.createServer((socket) => {
      socket.on("error", () => {});
      socket.on("data", (chunk) => {
        data = Buffer.concat([data, chunk]);
        if (data.length < 5 || data.length < 5 + data.readUInt16BE(3)) return;
        socket.destroy();
        resolve(data);
      });
    });
    void listen(capture).then((port) =>
      tls.connect({ port, host: "127.0.0.1", servername }).on("error", () => {}),
    );
  });
  return hello;
}

// Sends that message to the tunnel and returns what comes back, null if the tunnel just hangs up.
async function sayHello(port: number, servername: string) {
  const hello = await clientHello(servername);
  return new Promise<Buffer | null>((resolve) => {
    const socket = net.connect(port, "127.0.0.1", () => socket.write(hello));
    let answer: Buffer | null = null;
    socket.on("data", (chunk) => (answer = chunk));
    socket.on("close", () => resolve(answer));
    socket.on("error", () => resolve(null));
  });
}

it("passes a connection for a LiveKit name on through the proxy", async () => {
  const relay = await startRelay();
  const proxy = await startProxy(relay.port);
  const port = await listen(createTunnel({ proxy: `http://127.0.0.1:${proxy.port}` }));

  const answer = await sayHello(port, "project.eu.turn.livekit.cloud");

  expect(proxy.asked).toEqual(["project.eu.turn.livekit.cloud:443"]);
  // 0x16 starts a TLS handshake: the relay got the client's bytes and its answer came back.
  expect(relay.received[0]?.[0]).toBe(0x16);
  expect(answer?.[0]).toBe(0x16);
});

it("refuses names outside livekit.cloud without asking the proxy", async () => {
  const relay = await startRelay();
  const proxy = await startProxy(relay.port);
  const port = await listen(createTunnel({ proxy: `http://127.0.0.1:${proxy.port}` }));

  const answer = await sayHello(port, "example.com");

  expect(answer).toBeNull();
  expect(proxy.asked).toEqual([]);
});

it("refuses a first message that is not a TLS handshake", async () => {
  const relay = await startRelay();
  const proxy = await startProxy(relay.port);
  const port = await listen(createTunnel({ proxy: `http://127.0.0.1:${proxy.port}` }));

  const socket = net.connect(port, "127.0.0.1", () => socket.write("GET / HTTP/1.1\r\n\r\n"));
  socket.on("error", () => {});
  await once(socket, "close");

  expect(proxy.asked).toEqual([]);
});

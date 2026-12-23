import net from "node:net";
import { fileURLToPath } from "node:url";

// The prod-vm reaches the internet only through HTW's proxy, and LiveKit's WebRTC client can't use one for audio.
// compose.yml gives this container the names of LiveKit's TURN servers, so the worker's TURN/TLS connection
// (TCP 443) lands here. The tunnel reads the server name from the TLS handshake and passes the bytes on through
// the proxy. The audio stays encrypted end to end, the tunnel can't read it.
const ALLOWED = /(^|\.)livekit\.cloud$/;
const MAX_HELLO_BYTES = 16 * 1024;
const HELLO_TIMEOUT_MS = 10_000;

export function createTunnel({ proxy }: { proxy: string }) {
  const { hostname, port } = new URL(proxy);
  return net.createServer((client) => {
    client.on("error", () => client.destroy());
    let hello = Buffer.alloc(0);
    const timer = setTimeout(() => client.destroy(), HELLO_TIMEOUT_MS);

    const onData = (chunk: Buffer) => {
      hello = Buffer.concat([hello, chunk]);
      const name = serverName(hello);
      // undefined: the handshake's first message is not complete yet.
      if (name === undefined && hello.length < MAX_HELLO_BYTES) return;
      clearTimeout(timer);
      client.off("data", onData);
      if (!name || !ALLOWED.test(name)) {
        client.destroy();
        return;
      }
      client.pause();
      connect(client, hello, name, hostname, Number(port) || 80);
    };
    client.on("data", onData);
    client.on("close", () => clearTimeout(timer));
  });
}

function connect(
  client: net.Socket,
  hello: Buffer,
  name: string,
  proxyHost: string,
  proxyPort: number,
) {
  const upstream = net.connect(proxyPort, proxyHost, () =>
    upstream.write(`CONNECT ${name}:443 HTTP/1.1\r\nHost: ${name}:443\r\n\r\n`),
  );
  const fail = () => {
    upstream.destroy();
    client.destroy();
  };
  upstream.on("error", fail);
  upstream.on("close", () => client.destroy());
  client.on("close", () => upstream.destroy());

  let head = Buffer.alloc(0);
  const onHead = (chunk: Buffer) => {
    head = Buffer.concat([head, chunk]);
    const end = head.indexOf("\r\n\r\n");
    if (end === -1) {
      if (head.length > MAX_HELLO_BYTES) fail();
      return;
    }
    upstream.off("data", onHead);
    if (!/^HTTP\/1\.[01] 200/.test(head.toString("latin1", 0, end))) {
      console.error(`voice tunnel: the proxy refused ${name}`);
      fail();
      return;
    }
    upstream.write(hello);
    const rest = head.subarray(end + 4);
    if (rest.length > 0) client.write(rest);
    upstream.pipe(client);
    client.pipe(upstream);
  };
  upstream.on("data", onHead);
}

// The server name (SNI) of a TLS ClientHello. undefined if more bytes are needed, null if there is none.
export function serverName(data: Buffer): string | null | undefined {
  if (data.length < 5) return undefined;
  if (data[0] !== 0x16) return null;
  const recordEnd = 5 + data.readUInt16BE(3);
  if (data.length < recordEnd) return undefined;
  try {
    if (data[5] !== 0x01) return null;
    // Handshake header (4), version (2), random (32).
    let at = 5 + 4 + 2 + 32;
    at += 1 + data.readUInt8(at); // session id
    at += 2 + data.readUInt16BE(at); // cipher suites
    at += 1 + data.readUInt8(at); // compression methods
    const end = Math.min(at + 2 + data.readUInt16BE(at), recordEnd);
    at += 2;
    while (at + 4 <= end) {
      const type = data.readUInt16BE(at);
      const length = data.readUInt16BE(at + 2);
      // Extension 0 is server_name: list length (2), name type (1), name length (2), name.
      if (type === 0) {
        const nameLength = data.readUInt16BE(at + 7);
        return data.toString("latin1", at + 9, at + 9 + nameLength).toLowerCase();
      }
      at += 4 + length;
    }
    return null;
  } catch {
    return null;
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const proxy = process.env.HTTPS_PROXY;
  if (!proxy) {
    console.error("voice tunnel: HTTPS_PROXY is not set");
    process.exit(1);
  }
  const port = Number(process.env.TUNNEL_PORT ?? 443);
  createTunnel({ proxy }).listen(port, () => console.log(`voice tunnel: listening on ${port}`));
}

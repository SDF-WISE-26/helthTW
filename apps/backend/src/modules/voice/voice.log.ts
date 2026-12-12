// LiveKit logs what is said, also in errors, in fields named "lk.pii.*". Production logs are readable in Dozzle,
// so the content is removed there. Only `start` logs JSON, the readable logs of `dev` stay complete.
const write = process.stdout.write.bind(process.stdout) as (...args: unknown[]) => boolean;

process.stdout.write = ((chunk: unknown, ...rest: unknown[]) =>
  write(
    typeof chunk === "string" && chunk.includes('"lk.pii.') ? redact(chunk) : chunk,
    ...rest,
  )) as typeof process.stdout.write;

function redact(line: string) {
  try {
    const redacted = JSON.stringify(JSON.parse(line), (key, value: unknown) =>
      key.startsWith("lk.pii.") ? "[redacted]" : value,
    );
    return `${redacted}\n`;
  } catch {
    return "[redacted log line]\n";
  }
}

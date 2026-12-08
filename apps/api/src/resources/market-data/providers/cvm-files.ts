import { createWriteStream } from "node:fs";
import { mkdir, mkdtemp, readdir, rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";

const root = fileURLToPath(new URL("../../../../../../.cache/", import.meta.url));
const temporaryRoot = path.join(root, "cvm-tmp");
let queue: Promise<unknown> = Promise.resolve();
let initialized: Promise<void> | undefined;

async function prepare() {
  await mkdir(temporaryRoot, { recursive: true });
  for (const name of await readdir(temporaryRoot)) {
    const match = /^run-(\d+)-[A-Za-z0-9]+$/.exec(name);
    if (!match) continue;
    try {
      process.kill(Number(match[1]), 0);
      continue;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ESRCH") continue;
    }
    const directory = path.resolve(temporaryRoot, name);
    if (path.dirname(directory) !== path.resolve(temporaryRoot))
      throw new Error("Caminho temporário inválido.");
    await rm(directory, { recursive: true, force: true });
  }
}

export function serializeCvm<T>(operation: () => Promise<T>): Promise<T> {
  const task = queue.then(async () => {
    initialized ??= prepare();
    await initialized;
    return operation();
  });
  queue = task.catch(() => undefined);
  return task;
}

export async function withCvmArchive<T>(
  url: string,
  consume: (file: string, fetchedAt: string) => Promise<T>,
): Promise<T> {
  const directory = await mkdtemp(path.join(temporaryRoot, `run-${process.pid}-`));
  const file = path.join(directory, "archive.zip");
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(90000), redirect: "error" });
    if (!response.ok || !response.body) throw new Error(`CVM respondeu HTTP ${response.status}.`);
    let bytes = 0;
    const limit = new Transform({
      transform(chunk: Buffer, encoding, callback) {
        bytes += chunk.length;
        callback(
          bytes > 100 * 1024 * 1024
            ? new Error("Arquivo CVM excede 100 MB; transferência interrompida.")
            : null,
          chunk,
        );
      },
    });
    await pipeline(Readable.fromWeb(response.body as never), limit, createWriteStream(file));
    return await consume(file, new Date().toISOString());
  } finally {
    if (path.dirname(path.resolve(directory)) !== path.resolve(temporaryRoot))
      throw new Error("Caminho temporário inválido.");
    await rm(directory, { recursive: true, force: true });
  }
}

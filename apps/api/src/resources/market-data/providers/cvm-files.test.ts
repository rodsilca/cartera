import { expect, it, vi, afterEach } from "vitest";
import { access, readdir } from "node:fs/promises";
import { serializeCvm, withCvmArchive } from "./cvm-files.js";

afterEach(() => vi.unstubAllGlobals());

it("serializa consumidores e remove ZIP após sucesso ou falha de leitura", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockImplementation(async () => new Response("zip-test")),
  );
  let firstFile = "";
  const order: number[] = [];
  await Promise.all([
    serializeCvm(() =>
      withCvmArchive("https://example.com/test.zip", async (file) => {
        firstFile = file;
        await access(file);
        order.push(1);
      }),
    ),
    serializeCvm(async () => {
      await expect(access(firstFile)).rejects.toThrow();
      order.push(2);
    }),
  ]);
  expect(order).toEqual([1, 2]);
  let failedFile = "";
  await expect(
    serializeCvm(() =>
      withCvmArchive("https://example.com/test.zip", async (file) => {
        failedFile = file;
        throw new Error("parse failed");
      }),
    ),
  ).rejects.toThrow("parse failed");
  await expect(access(failedFile)).rejects.toThrow();
  expect(
    (await readdir(".cache/cvm-tmp")).filter((name) => name.startsWith(`run-${process.pid}-`)),
  ).toEqual([]);
});

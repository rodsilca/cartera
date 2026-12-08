import yauzl from "yauzl";
import { parse } from "csv-parse";
export type CvmRow = Record<string, string>;

export async function readCvmRows(
  filePath: string,
  acceptedNames: Set<string>,
  accept: (row: CvmRow, fileName: string) => void,
  relaxQuotes = false,
) {
  const zip = await new Promise<yauzl.ZipFile>((resolve, reject) =>
    yauzl.open(filePath, { lazyEntries: true }, (error, value) =>
      error ? reject(error) : resolve(value),
    ),
  );
  await new Promise<void>((resolve, reject) => {
    const fail = (error: unknown) => {
      zip.close();
      reject(error);
    };
    zip.on("error", fail);
    zip.on("end", resolve);
    zip.on("entry", (entry: yauzl.Entry) => {
      if (!acceptedNames.has(entry.fileName)) {
        zip.readEntry();
        return;
      }
      zip.openReadStream(entry, async (error, stream) => {
        if (error || !stream) {
          fail(error ?? new Error("CSV não pôde ser aberto."));
          return;
        }
        try {
          const parser = stream.pipe(
            parse({
              delimiter: ";",
              columns: true,
              encoding: "latin1",
              bom: true,
              relax_quotes: relaxQuotes,
              skip_empty_lines: true,
            }),
          );
          for await (const row of parser) accept(row as CvmRow, entry.fileName);
          zip.readEntry();
        } catch (error) {
          fail(error);
        }
      });
    });
    zip.readEntry();
  });
}

import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

const roots = ["apps/web", "apps/api", "packages/contracts", "packages/valuation"];
const failures = [];
for (const root of roots) {
  const files = await readdir(`${root}/src`, { recursive: true });
  for (const file of files.filter((file) => /\.(ts|tsx)$/.test(file))) {
    const filename = path.join(root, "src", file);
    const contents = await readFile(filename, "utf8");
    for (const match of contents.matchAll(
      /(?:\bfrom\s*|\bimport\s*(?:\(\s*)?)["']([^"'\n]+)["']/g,
    )) {
      const specifier = match[1];
      if (specifier.startsWith(".")) {
        const resolved = path.resolve(path.dirname(filename), specifier);
        if (!resolved.startsWith(path.resolve(root) + path.sep) && !file.endsWith(".test.ts"))
          failures.push(`${filename}: importação fora do workspace: ${specifier}`);
      }
      if (root === "packages/contracts" && specifier.startsWith("@carteira/"))
        failures.push(`${filename}: contratos dependem de outro pacote interno`);
      if (
        root.startsWith("packages/") &&
        /^(?:(next|react|pg|drizzle-orm)(\/|$)|node:)/.test(specifier)
      )
        failures.push(`${filename}: pacote compartilhado depende de infraestrutura: ${specifier}`);
    }
  }
}
if (failures.length) throw new Error(failures.join("\n"));
console.log("Fronteiras entre web, api e pacotes compartilhados verificadas.");

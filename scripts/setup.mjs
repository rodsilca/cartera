import { randomBytes } from "node:crypto";
import { writeFile } from "node:fs/promises";

const password = randomBytes(24).toString("hex");
const contents = `POSTGRES_DB=carteira\nPOSTGRES_USER=carteira\nPOSTGRES_PASSWORD=${password}\nPOSTGRES_PORT=5434\nDATABASE_URL=postgresql://carteira:${password}@127.0.0.1:5434/carteira\nBRAPI_TOKEN=\nCVM_FIRST_YEAR=2021\n`;

try {
  await writeFile(".env", contents, { flag: "wx" });
  console.log(
    ".env criado com senha local aleatória. Adicione BRAPI_TOKEN para ampliar as cotações.",
  );
} catch (error) {
  if (error.code !== "EEXIST") throw error;
  console.log(".env já existe e foi preservado.");
}

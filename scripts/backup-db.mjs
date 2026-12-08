import { statSync } from "node:fs";

import { databaseName, dump, localDatabaseUrl, timestamp } from "./lib/pg.mjs";

try {
  const url = localDatabaseUrl();
  const file = dump(url, `${databaseName(url)}_${timestamp()}.dump`);
  console.log(`Zaxira nusxa tayyor: ${file} (${Math.ceil(statSync(file).size / 1024)} KB)`);
} catch (error) {
  console.error(`XATO: ${error.message}`);
  process.exitCode = 1;
}

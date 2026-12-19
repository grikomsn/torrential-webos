// Checks that what goes in the package is ES5, which old TVs need, and that the other scripts parse.
import { execFileSync } from "node:child_process";
import { globSync, readFileSync } from "node:fs";
import { parse } from "acorn";

let failed = false;
for (const file of globSync("app/**/*.js")) {
  try {
    parse(readFileSync(file, "utf8"), { ecmaVersion: 5 });
  } catch (error) {
    failed = true;
    console.error(`${file}: not ES5: ${error.message}`);
  }
}
for (const file of globSync("{scripts,test}/*.js")) {
  try {
    execFileSync(process.execPath, ["--check", file], { stdio: "inherit" });
  } catch {
    failed = true;
  }
}
process.exit(failed ? 1 : 0);

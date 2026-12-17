import { test } from "node:test";
import assert from "node:assert/strict";
import { main } from "../cli.mjs";

test("portal rechaza arranques sin cuentas individuales y sin datos reales", async () => {
  for (const args of [
    ["serve"],
    ["serve", "--team"],
    ["serve", "--real"],
    ["serve", "--team", "--synthetic"]
  ]) {
    await assert.rejects(main(args, {out: () => {}}), /requiere serve --team --real/);
  }
});

test("comandos operativos no aceptan el modo sintético implícito", async () => {
  for (const cmd of ["report", "import", "webaudit", "list"]) {
    await assert.rejects(main([cmd], {out: () => {}}), /modo ficticio fue retirado/);
  }
});

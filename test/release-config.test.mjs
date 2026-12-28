import assert from "node:assert/strict";
import test from "node:test";
import { createRequire } from "node:module";

const { build } = createRequire(import.meta.url)("../package.json");

// GitHub renames uploaded assets containing spaces ("Quota Window" becomes
// "Quota.Window"), so latest-mac.yml would point the updater at a missing file.
test("release artifact names survive a GitHub upload unchanged", () => {
  for (const target of ["mac", "dmg", "nsis", "portable"]) {
    const name = build[target].artifactName.replace(/\$\{\w+\}/g, "x");
    assert.match(name, /^[A-Za-z0-9.-]+$/, target);
  }
});

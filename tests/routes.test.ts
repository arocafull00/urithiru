import test from "node:test";
import assert from "node:assert/strict";
import { legacyRoute } from "../src/lib/routes";

test("las URL antiguas con ?view= llevan a la ruta nueva", () => {
  assert.equal(legacyRoute("", ""), null);
  assert.equal(legacyRoute("overview", ""), "/");
  assert.equal(legacyRoute("overview", "prj_1"), "/projects/prj_1");
  assert.equal(legacyRoute("", "prj_1"), "/projects/prj_1");
  assert.equal(legacyRoute("projects", ""), "/projects");
  assert.equal(legacyRoute("errors", "prj_1"), "/logs?project=prj_1");
  assert.equal(legacyRoute("errors", ""), "/logs");
  assert.equal(legacyRoute("logs", "prj 1"), "/logs?level=all&project=prj%201");
  for (const view of ["users", "activity", "transcriber", "leads", "effects", "settings"])
    assert.equal(legacyRoute(view, "prj_1"), `/${view}`);
  assert.equal(legacyRoute("desconocida", ""), "/");
});

import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  readFileSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { decide, classify } from "../scripts/release-scope.mjs";
const s1 =
  "src/arena-staging.ts src/sie/admin.ts src/sie/catalogue.ts src/sie/workflow.ts src/sie/store.ts src/arena-staging/sie/cycles.ts src/arena-staging/sie/budgets.ts migrations/arena-staging/0003_sie_budget_reservations.sql migrations/arena-staging/0002_sie_cycles.sql test/sie-cycles.node.test.mjs migrations/arena-staging/0002_sie_autopilot.sql scripts/verify-sie-staging.mjs test/sie-staging.test.ts test/sie-migration.node.test.mjs wrangler.arena-staging.jsonc".split(
    " ",
  );
const rec = (...paths) =>
  Buffer.from(paths.map((p) => `:100644 100644 ab cd M\0${p}\0`).join(""));
const prod = ["src/index.ts", "src/config/env.ts", "src/admin/dashboard.ts", "wrangler.jsonc", "src/ai/freemodel.ts"];
for (const p of prod)
  test(p + " is production; mixed change blocked", () => {
    assert.equal(classify(rec(p)), "production");
    assert.throws(() => classify(rec(...s1, p)));
  });
test("exact S1 with accompanying documentation", () =>
  assert.equal(classify(rec(...s1, "docs/README.md")), "arena"));
for (const [p, t] of [
  ["docs/README.md", "validation"],
  ["web/index.html", "web"],
  ["wrangler.m14-staging.jsonc", "m14"],
  ["scripts/release-scope.mjs", "policy"],
  ["scripts/release-path-owners.json", "policy"],
  [".github/workflows/m14-staging-deploy.yml", "policy"],
])
  test(p + " selects " + t, () => {
    assert.equal(classify(rec(p)), t);
    if (t !== "validation") assert.throws(() => classify(rec(...s1, p)));
  });
test("unknown, newline, unsupported type, empty, truncated, invalid UTF-8 fail closed", () => {
  for (const raw of [
    rec("not-owned"),
    rec("src/index.ts\n"),
    Buffer.alloc(0),
    rec(prod[0]).subarray(0, -1),
    Buffer.from([255]),
    Buffer.from(":100644 120000 aa bb T\0src/index.ts\0"),
  ])
    assert.throws(() => classify(raw));
});
test("large complete diff never trims final path", () =>
  assert.throws(() => classify(rec(...Array(10001).fill(prod[0]), s1[0]))));
for (const status of ["R100", "C100"])
  test(status + " validates both endpoints", () => {
    const pair = (a, b) =>
      Buffer.from(`:100644 100644 ab ab ${status}\0${a}\0${b}\0`);
    assert.equal(classify(pair(s1[1], s1[2])), "arena");
    assert.throws(() => classify(pair(prod[0], "docs/README.md")));
    assert.throws(() => classify(pair(prod[0], s1[0])));
  });
const params = (base, head) => ({
  base,
  head,
  event: "push",
  ref: "refs/heads/main",
  artifact: head,
});
for (const short of ["8a98a33a", "0bf15ab5"])
  test("actual production release " + short, () => {
    const rev = (x) =>
      execFileSync("git", ["rev-parse", x], { encoding: "utf8" }).trim();
    assert.equal(
      decide(params(rev(short + "^"), rev(short)), process.cwd()),
      "production",
    );
  });
test("Git fixture: marker irrelevant, deletion, squash range, replay and unsafe refs", (t) => {
  const cwd = mkdtempSync(join(tmpdir(), "release-scope-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const git = (...a) =>
    execFileSync("git", a, {
      cwd,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    }).trim();
  git("init", "-q");
  git("config", "user.name", "fixture");
  git("config", "user.email", "fixture@example.invalid");
  const commit = (msg) => {
    git("add", "-A");
    git("commit", "--allow-empty", "-qm", msg);
    return git("rev-parse", "HEAD");
  };
  const base = commit("base");
  mkdirSync(join(cwd, "src"));
  writeFileSync(join(cwd, s1[0]), "staging");
  const a = commit("[staging-only] first");
  rmSync(join(cwd, s1[0]));
  const b = commit("ordinary deletion");
  writeFileSync(join(cwd, prod[0]), "runtime");
  const c = commit("production");
  for (const [x, y] of [
    [base, a],
    [a, b],
    [a, b],
  ])
    assert.equal(decide(params(x, y), cwd), "arena");
  assert.throws(() => decide(params(a, c), cwd));
  assert.equal(
    decide({ ...params(b, c), event: "pull_request" }, cwd),
    "production",
  );
  for (const changes of [
    { event: "workflow_dispatch" },
    { ref: "refs/heads/feature" },
    { base: "" },
    { base: "f".repeat(40) },
    { forced: "true" },
    { artifact: a },
    { base: c, head: b, artifact: b },
  ])
    assert.throws(() => decide({ ...params(b, c), ...changes }, cwd));
});
test("every deploying job depends on explicit scope, matching SHA and main push", () => {
  for (const [file, job, tag] of [
    ["release-validation", "deploy-web", "web"],
    ["release-validation", "deploy-production", "production"],
    ["arena-staging-deploy", "deploy-arena-staging", "arena"],
    ["m14-staging-deploy", "deploy-staging", "m14"],
  ]) {
    const y = readFileSync(`.github/workflows/${file}.yml`, "utf8");
    const head = y.slice(y.indexOf("\n  " + job + ":")).split("    steps:")[0];
    assert.match(head, /needs: .*release-scope/);
    assert.match(head, /github.event_name == 'push'/);
    assert.match(head, /refs\/heads\/main/);
    const expression = head.match(/^    if: (.+)$/m)[1].replaceAll('needs.release-scope.outputs.', 'scope.');
    // Evaluate the actual Actions guard, restricted to its small boolean grammar.
    assert.match(expression, /^(?:github\.(?:event_name|ref|sha)|scope\.(?:sha|target)|[() =]|&&|\|\||'[a-zA-Z0-9/-]+')+$/);
    const allows = Function('github', 'scope', `return (${expression})`);
    const event = {event_name:'push',ref:'refs/heads/main',sha:'abc'};
    for (const target of ['arena','production','m14','web','policy','validation','unknown']) {
      const scope = {target,sha:event.sha};
      assert.equal(allows(event, scope), target === tag);
      assert.equal(allows({...event,event_name:'pull_request'}, scope), false);
      assert.equal(allows(event, {...scope,sha:'other'}), false);
    }
    assert.match(head, /outputs.sha == github.sha/);
    assert.ok(head.includes(`outputs.target == '${tag}'`));
    assert.match(head, /environment:/);
    assert.ok(!head.includes("workflow_dispatch"));
  }
});
test("real workflow output validator rejects malformed/mismatched records", () => {
  const y = readFileSync(".github/workflows/release-scope.yml", "utf8");
  const checks = y
    .slice(y.indexOf('          [[ "$result"'), y.indexOf("          printf"))
    .trim();
  const HEAD = "a".repeat(40);
  for (const result of [
    `target=arena\nsha=${HEAD}`,
    `target=arena\nsha=${HEAD}\ntarget=production`,
    "target=all",
    `target=web\nsha=${"b".repeat(40)}`,
  ]) {
    const run = () =>
      execFileSync("bash", ["-ec", checks], { env: { HEAD, result } });
    if (result === `target=arena\nsha=${HEAD}`) run();
    else assert.throws(run);
  }
});

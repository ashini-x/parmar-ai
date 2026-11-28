import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

// Loaded relative to the trusted policy revision, never from the candidate tree.
const manifest = JSON.parse(
  readFileSync(new URL("./release-path-owners.json", import.meta.url)),
);
const owners = new Map();
const targets = [
  "validation",
  "docs",
  "policy",
  "m14",
  "arena",
  "web",
  "production",
  "production-web",
];
if (manifest.version !== 1) throw Error("Unsupported ownership manifest");
for (const [target, paths] of Object.entries(manifest.owners))
  for (const path of paths) {
    if (owners.has(path) || !targets.includes(target))
      throw Error("Invalid ownership manifest");
    owners.set(path, target);
  }
export function classify(raw) {
  const fields = new TextDecoder("utf-8", { fatal: true })
    .decode(raw)
    .split("\0");
  if (fields.pop() !== "" || !fields.length)
    throw Error("Empty or incomplete diff");
  const groups = new Set();
  for (let i = 0; i < fields.length;) {
    const header =
      /^:(000000|100644|100755) (000000|100644|100755) [a-f0-9]+ [a-f0-9]+ (A|M|D|[RC](?:100|[0-9]{1,2}))$/.exec(
        fields[i++],
      );
    if (!header) throw Error("Unsupported file type or diff record");
    const pair = /^[RC]/.test(header[3]);
    const paths = pair ? [fields[i++], fields[i++]] : [fields[i++]];
    const tags = paths.map((path) => {
      if (!owners.has(path)) throw Error("Unknown path or incomplete record");
      return owners.get(path);
    });
    if (pair && tags[0] !== tags[1]) throw Error("Cross-owner rename/copy");
    for (const tag of tags)
      if (!["validation", "docs"].includes(tag)) groups.add(tag);
  }
  if (groups.has("production-web")) {
    groups.delete("web");
    groups.delete("production");
  }
  if (groups.size > 1) throw Error("Mixed release; split the change");
  return [...groups][0] ?? "validation";
}
export function decide({ event, ref, base, head, artifact, forced }, cwd) {
  const git = (...args) =>
    execFileSync("git", args, { cwd, maxBuffer: 128 * 1024 * 1024 });
  if (
    ![base, head, artifact].every((x) => /^[0-9a-f]{40}$/.test(x)) ||
    forced === "true"
  )
    throw Error("Invalid range");
  if (!["push", "pull_request"].includes(event) || ref !== "refs/heads/main")
    throw Error("Not an authorized release event");
  if (git("rev-parse", "--is-shallow-repository").toString().trim() !== "false")
    throw Error("Incomplete history");
  for (const id of [base, head])
    if (git("cat-file", "-t", id).toString().trim() !== "commit")
      throw Error("Invalid object");
  if (event === "pull_request")
    base = git("merge-base", base, head).toString().trim();
  else if (head !== artifact) throw Error("Artifact mismatch");
  git("merge-base", "--is-ancestor", base, head);
  return classify(
    git(
      "diff",
      "--raw",
      "-z",
      "--no-ext-diff",
      "--no-textconv",
      "-M",
      "-C",
      "--find-copies-harder",
      "-l0",
      base,
      head,
      "--",
    ),
  );
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const {
    EVENT: event,
    REF: ref,
    BASE: base,
    HEAD: head,
    ARTIFACT: artifact,
    FORCED: forced,
  } = process.env;
  console.log(
    `target=${decide({ event, ref, base, head, artifact, forced }, process.cwd())}\nsha=${head}`,
  );
}

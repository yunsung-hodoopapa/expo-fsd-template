import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmod, copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const sourcePath = fileURLToPath(new URL("./check-push.mjs", import.meta.url));
const wrapperSource = await readFile(sourcePath, "utf8");
const phase = "feature/BOOTSTRAP/tooling";
const epic = "feature/BOOTSTRAP/base";

function shellQuote(value) {
  return `'${value.replaceAll("'", "'\\''")}'`;
}

/** Each fixture owns its Git config, origin, worktree, and real pre-push hook. */
async function fixture(t) {
  const root = await mkdtemp(join(tmpdir(), "blog-maker-push-hook-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const seed = join(root, "seed");
  const origin = join(root, "origin.git");
  const worktree = join(root, "worktree");
  const runtime = join(root, "runtime");
  const config = join(root, "gitconfig");
  await writeFile(
    config,
    [
      "[user]",
      "  name = Policy Fixture",
      "  email = policy-fixture@example.invalid",
      "[commit]",
      "  gpgsign = false",
      "[protocol]",
      "  allow = never",
      '[protocol "file"]',
      "  allow = always",
      "",
    ].join("\n"),
  );
  const env = {
    ...Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith("GIT_"))),
    GIT_CONFIG_GLOBAL: config,
    GIT_CONFIG_NOSYSTEM: "1",
    GIT_TERMINAL_PROMPT: "0",
  };
  const run = (cwd, args) =>
    spawnSync("git", args, {
      cwd,
      env,
      encoding: "utf8",
      timeout: 15_000,
    });
  const git = (cwd, args) => {
    const execution = run(cwd, args);
    assert.ifError(execution.error);
    assert.equal(execution.status, 0, `${args.join(" ")}\n${execution.stderr}`);
    return execution.stdout.trim();
  };
  git(root, ["init", "--initial-branch=main", seed]);
  await writeFile(join(seed, "README.md"), "Fixture initial state\n");
  git(seed, ["add", "README.md"]);
  git(seed, ["commit", "-m", "Initial fixture state"]);
  git(root, ["clone", "--bare", seed, origin]);
  git(root, ["clone", origin, worktree]);
  await mkdir(runtime);
  await writeFile(join(runtime, "check-push.mjs"), wrapperSource);
  await copyFile(join(dirname(sourcePath), "git-policy.mjs"), join(runtime, "git-policy.mjs"));
  const hookPath = join(worktree, ".git", "hooks", "pre-push");
  await writeFile(
    hookPath,
    `#!/bin/sh\nexec ${shellQuote(process.execPath)} ${shellQuote(join(runtime, "check-push.mjs"))} "$@"\n`,
  );
  await chmod(hookPath, 0o755);
  const inWorktree = (args) => git(worktree, args);
  const remoteRef = (branch) => {
    const output = git(root, ["ls-remote", "--heads", origin, `refs/heads/${branch}`]);
    return output ? output.split(/\s+/)[0] : null;
  };
  const allRemoteRefs = () => git(root, ["ls-remote", "--refs", origin]);
  const commit = async (text = "Fixture phase change\n") => {
    await writeFile(join(worktree, "README.md"), text);
    inWorktree(["add", "README.md"]);
    inWorktree(["commit", "-m", "Update fixture content"]);
    return inWorktree(["rev-parse", "HEAD"]);
  };
  const assertRejectedPush = (args, expectedMessage) => {
    const before = allRemoteRefs();
    const execution = run(worktree, ["push", "origin", ...args]);
    assert.ifError(execution.error);
    assert.equal(execution.status, 1, execution.stderr);
    assert.match(execution.stderr, expectedMessage);
    assert.equal(allRemoteRefs(), before, "A rejected push must not change any origin ref");
    return execution;
  };
  return {
    root,
    origin,
    worktree,
    git,
    inWorktree,
    remoteRef,
    commit,
    assertRejectedPush,
  };
}

test("real hook allows a clean current phase creation and fast-forward push", async (t) => {
  const f = await fixture(t);
  f.inWorktree(["switch", "-c", phase]);
  const firstSha = await f.commit();
  f.inWorktree(["push", "origin", phase]);
  assert.equal(f.remoteRef(phase), firstSha);
  const secondSha = await f.commit("Another fixture phase change\n");
  f.inWorktree(["push", "origin", phase]);
  assert.equal(f.remoteRef(phase), secondSha);
});

test("real hook allows a new Epic exactly at freshly tracked origin/main", async (t) => {
  const f = await fixture(t);
  const mainSha = f.inWorktree(["rev-parse", "refs/remotes/origin/main"]);
  assert.equal(f.remoteRef("main"), mainSha);
  f.inWorktree(["switch", "-c", epic, "origin/main"]);
  f.inWorktree(["push", "origin", epic]);
  assert.equal(f.remoteRef(epic), mainSha);
  assert.equal(f.remoteRef("main"), mainSha);
});

test("real hook rejects untracked, unstaged, and staged dirty worktrees without changing refs", async (t) => {
  for (const state of ["untracked", "unstaged", "staged"]) {
    await t.test(state, async (subtest) => {
      const f = await fixture(subtest);
      f.inWorktree(["switch", "-c", phase]);
      await f.commit();
      const file = join(f.worktree, state === "untracked" ? "draft.txt" : "README.md");
      const draft = "Local draft that must survive a rejected push\n";
      await writeFile(file, draft);
      if (state === "staged") f.inWorktree(["add", "README.md"]);
      const statusBefore = f.inWorktree(["status", "--porcelain", "--untracked-files=all"]);
      f.assertRejectedPush([phase], /미커밋 변경/u);
      assert.equal(await readFile(file, "utf8"), draft);
      assert.equal(f.inWorktree(["status", "--porcelain", "--untracked-files=all"]), statusBefore);
    });
  }
});

test("real hook rejects an older commit or a destination different from the current branch", async (t) => {
  const f = await fixture(t);
  f.inWorktree(["switch", "-c", phase]);
  const head = await f.commit();
  f.assertRejectedPush([`HEAD~1:refs/heads/${phase}`], /현재 브랜치의 HEAD만/u);
  assert.equal(f.inWorktree(["rev-parse", "HEAD"]), head);
  assert.equal(f.remoteRef(phase), null);
  f.assertRejectedPush([`${phase}:refs/heads/feature/BOOTSTRAP/another-phase`], /같은 이름/u);
  assert.equal(f.remoteRef("feature/BOOTSTRAP/another-phase"), null);
});

test("real hook rejects stale origin/main for a new Epic and accepts a new Epic after fetch", async (t) => {
  const f = await fixture(t);
  const oldMain = f.inWorktree(["rev-parse", "refs/remotes/origin/main"]);
  f.inWorktree(["switch", "-c", epic, "origin/main"]);
  const tree = f.git(f.root, ["--git-dir", f.origin, "rev-parse", "main^{tree}"]);
  // Simulate a server-side PR merge entirely inside the temporary bare origin.
  const newMain = f.git(f.root, [
    "--git-dir",
    f.origin,
    "commit-tree",
    tree,
    "-p",
    oldMain,
    "-m",
    "Simulated remote merge",
  ]);
  f.git(f.root, ["--git-dir", f.origin, "update-ref", "refs/heads/main", newMain, oldMain]);
  assert.notEqual(newMain, oldMain);
  assert.equal(f.remoteRef("main"), newMain);
  assert.equal(f.inWorktree(["rev-parse", "refs/remotes/origin/main"]), oldMain);
  f.assertRejectedPush([epic], /origin\/main이 오래됐습니다/u);
  assert.equal(f.remoteRef(epic), null);
  f.inWorktree(["fetch", "origin"]);
  f.inWorktree(["switch", "-c", "feature/FRESH/base", "origin/main"]);
  f.inWorktree(["push", "origin", "feature/FRESH/base"]);
  assert.equal(f.remoteRef("feature/FRESH/base"), newMain);
});

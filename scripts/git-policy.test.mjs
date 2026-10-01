import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  parseBranch,
  validateCommitBranch,
  validatePrRoute,
  validatePushUpdate,
} from "./git-policy.mjs";

const REPOSITORY = "yunsung-hodoopapa/blog-maker";
const MAIN_SHA = "a".repeat(40);
const NEXT_SHA = "b".repeat(40);
const ZERO_SHA = "0".repeat(40);

const validPr = {
  baseRef: "feature/BOOTSTRAP/base",
  headRef: "feature/BOOTSTRAP/tooling",
  baseRepository: REPOSITORY,
  headRepository: REPOSITORY,
  title: "[Chore/BOOTSTRAP] 개발 도구 추가",
};

function expectAllowed(validation) {
  assert.equal(validation.ok, true, validation.message);
  assert.equal(typeof validation.message, "string");
}

function expectRejected(validation) {
  assert.equal(validation.ok, false, validation.message);
  assert.equal(typeof validation.message, "string");
  assert.notEqual(validation.message, "");
}

test("every supported branch type allows matching phase and epic PRs", () => {
  for (const type of ["feature", "bugfix", "refactor", "chore", "docs", "test"]) {
    for (const workId of ["BOOTSTRAP", "PRD-123", "image-picker", "123"]) {
      const epicRef = `${type}/${workId}/base`;
      const phaseRef = `${type}/${workId}/image-picker-v2`;
      const title = `[Docs/${workId}] 선택 흐름 문서 추가`;
      expectAllowed(
        validatePrRoute({ ...validPr, baseRef: epicRef, headRef: phaseRef, title }, REPOSITORY),
      );
      expectAllowed(
        validatePrRoute({ ...validPr, baseRef: "main", headRef: epicRef, title }, REPOSITORY),
      );
      expectAllowed(validateCommitBranch(phaseRef));
      expectRejected(validateCommitBranch(epicRef));
    }
  }
});

test("PR identity follows explicit trusted context for original, template, and new owners", () => {
  for (const repository of [
    REPOSITORY,
    "yunsung-hodoopapa/expo-fsd-template",
    "new-owner/new-app",
  ]) {
    const input = { ...validPr, baseRepository: repository, headRepository: repository };
    expectAllowed(validatePrRoute(input, repository));
    expectAllowed(
      validatePrRoute({ ...input, baseRef: "main", headRef: "feature/BOOTSTRAP/base" }, repository),
    );
    expectRejected(validatePrRoute({ ...input, headRepository: "attacker/new-app" }, repository));
    expectRejected(validatePrRoute({ ...input, baseRepository: "attacker/new-app" }, repository));
    expectRejected(validatePrRoute(input, "another-owner/another-app"));
    expectRejected(validatePrRoute(input, repository.toUpperCase()));
  }
});

test("PR identity fails closed without a canonical trusted repository slug", () => {
  for (const repository of [
    undefined,
    null,
    "",
    "blog-maker",
    "/blog-maker",
    "owner/",
    "owner/repo/extra",
    "https://github.com/owner/repo",
    "owner/repo\n",
    " owner/repo",
    "owner/repo ",
    "owner/..",
    "owner/.",
    "-owner/repo",
    "owner-/repo",
    "owner--name/repo",
    "owner/repo name",
    "owner/repo?query",
    `${"a".repeat(40)}/repo`,
    `owner/${"a".repeat(101)}`,
    123,
    {},
  ]) {
    expectRejected(validatePrRoute(validPr, repository));
    expectRejected(
      validatePrRoute(
        { ...validPr, baseRepository: repository, headRepository: repository },
        repository,
      ),
    );
  }
  expectRejected(validatePrRoute(validPr));
});

test("PR title type describes the change independently from the branch type", () => {
  for (const type of ["Feature", "Bugfix", "Refactor", "Chore", "Docs", "Test"]) {
    expectAllowed(
      validatePrRoute({ ...validPr, title: `[${type}/BOOTSTRAP] 동작 수정` }, REPOSITORY),
    );
  }
});

test("PRs reject forbidden routes and cross-repository heads or bases", () => {
  const cases = [
    { baseRef: "main", headRef: "main" },
    { baseRef: "main" },
    { baseRef: "feature/OTHER/base" },
    { baseRef: "docs/BOOTSTRAP/base" },
    { headRef: "feature/BOOTSTRAP/base" },
    { baseRef: "feature/OTHER/base", headRef: "feature/BOOTSTRAP/base" },
    { baseRef: "feature/BOOTSTRAP/review" },
    { headRepository: "attacker/blog-maker" },
    { baseRepository: "yunsung-hodoopapa/another-repo" },
    { headRepository: null },
    { baseRepository: undefined },
  ];
  for (const overrides of cases) {
    expectRejected(validatePrRoute({ ...validPr, ...overrides }, REPOSITORY));
  }
});

test("malformed refs cannot enter PR, commit, or push validation", () => {
  const malformed = [
    "",
    "HEAD",
    "develop",
    "release/1.0",
    "bundle/1.0",
    "fix/BOOTSTRAP/tooling",
    "Feature/BOOTSTRAP/tooling",
    "feature/BOOTSTRAP",
    "feature/BOOTSTRAP/tooling/extra",
    "feature/BOOTSTRAP/Tooling",
    "feature/BOOTSTRAP/-tooling",
    "feature/BOOTSTRAP/tooling-",
    "feature/BOOTSTRAP/tooling--step",
    "feature/BOOTSTRAP/tooling_step",
    "feature/BOOTSTRAP/1tooling",
    "feature/-BOOTSTRAP/tooling",
    "feature/BOOTSTRAP-/tooling",
    "feature/PRD--123/tooling",
    "feature/work id/tooling",
    "feature/work.id/tooling",
    "feature/$(whoami)/tooling",
    "feature/`whoami`/tooling",
    "feature/id;whoami/tooling",
    "feature/BOOTSTRAP/tooling\n",
    " feature/BOOTSTRAP/tooling",
    "feature/BOOTSTRAP/tooling ",
    null,
    undefined,
    123,
    {},
  ];
  for (const branch of malformed) {
    assert.equal(parseBranch(branch), null);
    expectRejected(validateCommitBranch(branch));
    expectRejected(validatePrRoute({ ...validPr, headRef: branch }, REPOSITORY));
    expectRejected(validatePrRoute({ ...validPr, baseRef: branch }, REPOSITORY));
    if (typeof branch === "string") {
      expectRejected(
        validatePushUpdate({
          remoteRef: `refs/heads/${branch}`,
          localSha: NEXT_SHA,
          remoteSha: ZERO_SHA,
        }),
      );
    }
  }
  assert.deepEqual(parseBranch("main"), { kind: "main" });
  expectRejected(validateCommitBranch("main"));
});

test("PR titles require supported case-sensitive types, matching IDs, and one description line", () => {
  for (const title of [
    "[Feature] 도구 추가",
    "[Fix/BOOTSTRAP] 도구 추가",
    "[feature/BOOTSTRAP] 도구 추가",
    "[Chore/OTHER] 도구 추가",
    "[Chore/bootstrap] 도구 추가",
    "[Chore/BOOTSTRAP]",
    "[Chore/BOOTSTRAP] ",
    "[Chore/BOOTSTRAP]도구 추가",
    "[Chore/BOOTSTRAP] \t",
    "[Chore/BOOTSTRAP] 도구\n추가",
    "[Chore/BOOTSTRAP] 도구 추가\n",
    "[Chore/BOOTSTRAP] 도구\r추가",
    "[Chore/BOOTSTRAP] 도구\u2028추가",
    null,
    42,
  ]) {
    expectRejected(validatePrRoute({ ...validPr, title }, REPOSITORY));
  }
  for (const input of [null, undefined, [], "invalid"]) {
    expectRejected(validatePrRoute(input, REPOSITORY));
    expectRejected(validatePushUpdate(input));
  }
});

test("main cannot be pushed, created, or deleted", () => {
  for (const [localSha, remoteSha] of [
    [NEXT_SHA, MAIN_SHA],
    [MAIN_SHA, ZERO_SHA],
    [ZERO_SHA, MAIN_SHA],
  ]) {
    expectRejected(
      validatePushUpdate({
        remoteRef: "refs/heads/main",
        localSha,
        remoteSha,
        mainSha: MAIN_SHA,
        isFastForward: true,
      }),
    );
  }
});

test("Epic push allows only a new ref at a known, nonzero main SHA", () => {
  const update = {
    remoteRef: "refs/heads/feature/BOOTSTRAP/base",
    localSha: MAIN_SHA,
    remoteSha: ZERO_SHA,
    mainSha: MAIN_SHA,
  };
  expectAllowed(validatePushUpdate(update));
  for (const overrides of [
    { localSha: NEXT_SHA },
    { mainSha: undefined },
    { mainSha: ZERO_SHA },
    { mainSha: "main" },
    { mainSha: `${MAIN_SHA}\n` },
    { remoteSha: NEXT_SHA, isFastForward: true },
    { remoteSha: MAIN_SHA, isFastForward: false },
    { localSha: ZERO_SHA, remoteSha: MAIN_SHA },
    { localSha: ZERO_SHA },
  ]) {
    expectRejected(validatePushUpdate({ ...update, ...overrides }));
  }
});

test("phase push allows creation, fast-forward updates, and deletion only", () => {
  const update = {
    remoteRef: "refs/heads/feature/BOOTSTRAP/tooling",
    localSha: NEXT_SHA,
    remoteSha: MAIN_SHA,
  };
  expectAllowed(validatePushUpdate({ ...update, remoteSha: ZERO_SHA }));
  expectAllowed(validatePushUpdate({ ...update, isFastForward: true }));
  expectAllowed(validatePushUpdate({ ...update, localSha: ZERO_SHA, isFastForward: false }));
  for (const isFastForward of [false, undefined, null, "true", 1]) {
    expectRejected(validatePushUpdate({ ...update, isFastForward }));
  }
  expectRejected(validatePushUpdate({ ...update, localSha: ZERO_SHA, remoteSha: ZERO_SHA }));
});

test("push requires canonical branch refs and full SHAs in one object format", () => {
  const update = {
    remoteRef: "refs/heads/feature/BOOTSTRAP/tooling",
    localSha: NEXT_SHA,
    remoteSha: ZERO_SHA,
  };
  for (const remoteRef of ["feature/BOOTSTRAP/tooling", "refs/tags/v1", "refs/notes/test", null]) {
    expectRejected(validatePushUpdate({ ...update, remoteRef }));
  }
  for (const sha of [
    "",
    "HEAD",
    "abc123",
    "g".repeat(40),
    "a".repeat(39),
    `${MAIN_SHA}\n`,
    `${ZERO_SHA}\n`,
    null,
  ]) {
    expectRejected(validatePushUpdate({ ...update, localSha: sha }));
    expectRejected(validatePushUpdate({ ...update, remoteSha: sha }));
  }
  expectRejected(validatePushUpdate({ ...update, remoteSha: "0".repeat(64) }));
  expectAllowed(
    validatePushUpdate({
      ...update,
      localSha: "b".repeat(64),
      remoteSha: "0".repeat(64),
    }),
  );
});

test("CLI validates GitHub events as data and exits with status 1 for invalid input", async (t) => {
  const directory = await mkdtemp(join(tmpdir(), "blog-maker-pr-policy-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const eventPath = join(directory, "event.json");
  const cliPath = fileURLToPath(new URL("./check-pr-route.mjs", import.meta.url));
  const event = {
    pull_request: {
      base: { ref: validPr.baseRef, repo: { full_name: REPOSITORY } },
      head: { ref: validPr.headRef, repo: { full_name: REPOSITORY } },
      title: "[Chore/BOOTSTRAP] $(exit 73) `exit 74` 도구 추가",
    },
  };
  const run = (path = eventPath) =>
    spawnSync(process.execPath, [cliPath], {
      encoding: "utf8",
      env: { ...process.env, GITHUB_EVENT_PATH: path, GITHUB_REPOSITORY: REPOSITORY },
    });
  await writeFile(eventPath, JSON.stringify(event));
  const accepted = run();
  assert.equal(accepted.status, 0, accepted.stderr);
  assert.equal(accepted.stderr, "");
  for (const input of [
    "not json",
    "null",
    "{}",
    JSON.stringify({
      ...event,
      pull_request: { ...event.pull_request, head: { ref: validPr.headRef } },
    }),
  ]) {
    await writeFile(eventPath, input);
    const rejected = run();
    assert.equal(rejected.status, 1);
    assert.notEqual(rejected.stderr, "");
  }
  assert.equal(run("").status, 1);
  assert.equal(run(join(directory, "missing.json")).status, 1);
});

test("CLI trusts GITHUB_REPOSITORY and never repository names supplied only by event data", async (t) => {
  const directory = await mkdtemp(join(tmpdir(), "blog-maker-pr-context-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const eventPath = join(directory, "event.json");
  const cliPath = fileURLToPath(new URL("./check-pr-route.mjs", import.meta.url));
  const eventFor = (repository) => ({
    repository: { full_name: repository },
    pull_request: {
      base: { ref: validPr.baseRef, repo: { full_name: repository } },
      head: { ref: validPr.headRef, repo: { full_name: repository } },
      title: validPr.title,
    },
  });
  const run = (repository) => {
    const env = { ...process.env, GITHUB_EVENT_PATH: eventPath };
    delete env.GITHUB_REPOSITORY;
    if (repository !== undefined) {
      env.GITHUB_REPOSITORY = repository;
    }
    return spawnSync(process.execPath, [cliPath], { encoding: "utf8", env });
  };
  for (const repository of [
    REPOSITORY,
    "yunsung-hodoopapa/expo-fsd-template",
    "new-owner/new-app",
  ]) {
    await writeFile(eventPath, JSON.stringify(eventFor(repository)));
    const accepted = run(repository);
    assert.equal(accepted.status, 0, accepted.stderr);
    assert.equal(accepted.stderr, "");
  }
  await writeFile(eventPath, JSON.stringify(eventFor(REPOSITORY)));
  for (const repository of [undefined, "", "bad-slug", `${REPOSITORY}\n`, "attacker/blog-maker"]) {
    const rejected = run(repository);
    assert.equal(rejected.status, 1);
    assert.notEqual(rejected.stderr, "");
  }
  const trustedEvent = eventFor(REPOSITORY);
  trustedEvent.repository.full_name = "attacker/blog-maker";
  await writeFile(eventPath, JSON.stringify(trustedEvent));
  assert.equal(run(REPOSITORY).status, 0);
  await writeFile(eventPath, JSON.stringify(eventFor("attacker/blog-maker")));
  assert.equal(run(REPOSITORY).status, 1);
});

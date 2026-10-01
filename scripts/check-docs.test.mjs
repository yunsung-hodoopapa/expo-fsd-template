import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const checker = fileURLToPath(new URL("./check-docs.mjs", import.meta.url));
const required = {
  "AGENTS.md": "# Agent entry\n",
  "CLAUDE.md": "# Wrapper\n",
  "docs/sot/GIT_WORKFLOW.md": "# Workflow\n",
  "code_convention/README.md": "# Conventions\n",
};
const requiredLinks = [
  "[Agent](../AGENTS.md)",
  "[Wrapper](../CLAUDE.md)",
  "[Workflow](sot/GIT_WORKFLOW.md)",
  "[Conventions](../code_convention/README.md)",
].join("\n");

function run(extraFiles = {}, extraIndex = "") {
  const root = mkdtempSync(join(tmpdir(), "blog-maker-docs-"));
  try {
    for (const [file, content] of Object.entries({
      ...required,
      "docs/README.md": `${requiredLinks}\n${extraIndex}\n`,
      ...extraFiles,
    })) {
      const path = join(root, file);
      mkdirSync(dirname(path), { recursive: true });
      if (content !== null) writeFileSync(path, content);
    }
    return spawnSync(process.execPath, [checker], { cwd: root, encoding: "utf8" });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

test("new root, hidden and nested documents pass only through direct index links", () => {
  const result = run(
    {
      "README.md": "# Project\n",
      ".github/PULL_REQUEST_TEMPLATE.md": "# Pull request\n",
      "docs/new/deep/decision.md": '```json\n{"valid":true}\n```\n',
      "node_modules/ignored/readme.md": "[broken](missing.md)\n",
      ".git/ignored.md": "not indexed\n",
    },
    "[Project](../README.md)\n[PR](../.github/PULL_REQUEST_TEMPLATE.md)\n[Decision](new/deep/decision.md#not-validated)",
  );
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /문서 8개/);
  assert.match(result.stdout, /중앙 인덱스/);
});

test("a real document reachable through another document still needs its own index link", () => {
  const result = run({
    "AGENTS.md": "[New](docs/new/decision.md)\n",
    "docs/new/decision.md": "# New decision\n",
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /문서 인덱스 링크 누락 docs\/new\/decision\.md/);
});

test("comments, fenced/indented/inline code and images cannot masquerade as index links", () => {
  const link = "[Decision](new.md)";
  for (const fake of [
    `<!-- ${link} -->`,
    `<!--\n${link}\n-->`,
    `\`\`\`md\n${link}\n\`\`\``,
    `~~~md\n${link}\n~~~`,
    `> \`\`\`md\n> ${link}\n> \`\`\``,
    `- \`\`\`md\n  ${link}\n  \`\`\``,
    `    ${link}`,
    `\t${link}`,
    `\`${link}\``,
    `!${link}`,
    `\\${link}`,
    "[Decision]<!-- interruption -->(new.md)",
    "[Decision]`interruption`(new.md)",
    "[Decision][new]\n[new]: new.md",
  ]) {
    const result = run({ "docs/new.md": "# Decision\n" }, fake);
    assert.equal(result.status, 1, fake);
    assert.match(result.stderr, /문서 인덱스 링크 누락 docs\/new\.md/, fake);
  }
});

test("missing required index and broken links remain CLI failures", () => {
  const missing = run({ "docs/README.md": null });
  assert.equal(missing.status, 1);
  assert.match(missing.stderr, /필수 작업 규칙 파일 없음: docs\/README\.md/);
  const broken = run({}, "[Missing](gone.md)");
  assert.equal(broken.status, 1);
  assert.match(broken.stderr, /찾을 수 없는 링크 gone\.md/);
});

test("invalid JSON and an unclosed fence still fail", () => {
  for (const [content, message] of [
    ["```json\n{invalid}\n```\n", /올바르지 않은 JSON 예시/],
    ["```text\nopen fence\n", /닫히지 않은 코드 블록/],
  ]) {
    const result = run({ "docs/example.md": content }, "[Example](example.md)");
    assert.equal(result.status, 1);
    assert.match(result.stderr, message);
  }
});

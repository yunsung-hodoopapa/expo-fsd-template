import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

const ignored = new Set([".git", "node_modules", ".expo", ".claude", ".codex", "coverage", "dist"]);
const files = [];
const failures = [];
const indexPath = resolve("docs/README.md");
const indexed = new Set();
let localLinks = 0;

function indexProse(text) {
  // This is a navigation-index subset, not a full Markdown renderer. Index
  // entries use ordinary inline links outside comments and code examples.
  const lines = text
    .replace(/<!--[\s\S]*?(?:-->|$)/g, (comment) => comment.replace(/[^\n]/g, " "))
    .split("\n");
  const prose = [];
  let fence;
  for (const line of lines) {
    if (/^\s*>/.test(line)) continue;
    const candidate = line.replace(/^ {0,3}(?:[-+*]|\d+[.)])\s+/, "");
    const marker = candidate.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
    if (fence) {
      if (
        marker &&
        marker[1][0] === fence[0] &&
        marker[1].length >= fence.length &&
        !marker[2].trim()
      )
        fence = undefined;
    } else if (marker) {
      fence = marker[1];
    } else if (!/^(?: {4}|\t)/.test(line)) {
      prose.push(line);
    }
  }
  return prose.join("\n").replace(/(?<!`)(`+)(?!`)[\s\S]*?(?<!`)\1(?!`)/g, " ");
}

function localPath(file, target) {
  if (/^[a-z][a-z\d+.-]*:/i.test(target) || target.startsWith("#") || target.startsWith("//"))
    return;
  return resolve(dirname(file), target.split("#")[0]);
}

function collect(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (ignored.has(entry.name)) continue;
    const path = join(directory, entry.name);
    if (entry.isDirectory()) collect(path);
    else if (entry.isFile() && path.endsWith(".md")) files.push(path);
  }
}

collect(".");
for (const file of files) {
  const text = readFileSync(file, "utf8");
  if ((text.match(/^```/gm)?.length ?? 0) % 2 !== 0)
    failures.push(`${file}: 닫히지 않은 코드 블록`);
  for (const match of text.matchAll(/```json\n([\s\S]*?)\n```/g)) {
    try {
      JSON.parse(match[1]);
    } catch {
      failures.push(`${file}: 올바르지 않은 JSON 예시`);
    }
  }
  for (const match of text.matchAll(/\]\(([^)]+)\)/g)) {
    const target = match[1];
    const path = localPath(file, target);
    if (!path) continue;
    if (!existsSync(path)) failures.push(`${file}: 찾을 수 없는 링크 ${target}`);
    localLinks += 1;
  }
  if (resolve(file) === indexPath) {
    // Images, escaped brackets, reference links and HTML anchors are not direct
    // document navigation. Absolute paths cannot serve as portable index links.
    for (const match of indexProse(text).matchAll(/(?<!!)(?<!\\)\[[^\]\n]*\]\(([^\s)]+)\)/g)) {
      const target = match[1];
      if (target.startsWith("/")) continue;
      const path = localPath(file, target);
      if (path) indexed.add(path);
    }
  }
}

for (const file of [
  "AGENTS.md",
  "CLAUDE.md",
  "docs/README.md",
  "docs/sot/GIT_WORKFLOW.md",
  "code_convention/README.md",
]) {
  if (!existsSync(file)) failures.push(`필수 작업 규칙 파일 없음: ${file}`);
}

if (existsSync(indexPath)) {
  for (const file of files) {
    if (resolve(file) !== indexPath && !indexed.has(resolve(file)))
      failures.push(`docs/README.md: 문서 인덱스 링크 누락 ${file}`);
  }
}

if (failures.length > 0) {
  for (const failure of failures) console.error(failure);
  process.exit(1);
}
console.log(
  `문서 ${files.length}개, 로컬 링크 ${localLinks}개, 중앙 인덱스·JSON 예시·코드 블록 검사 통과`,
);

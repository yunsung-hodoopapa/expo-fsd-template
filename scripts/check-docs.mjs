import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

const ignored = new Set([".git", "node_modules", ".expo", ".claude", ".codex", "coverage", "dist"]);
const files = [];
const failures = [];
let localLinks = 0;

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
    if (/^[a-z][a-z\d+.-]*:/i.test(target) || target.startsWith("#")) continue;
    const path = target.split("#")[0];
    if (!existsSync(resolve(dirname(file), path)))
      failures.push(`${file}: 찾을 수 없는 링크 ${target}`);
    localLinks += 1;
  }
}

for (const file of [
  "AGENTS.md",
  "CLAUDE.md",
  "docs/sot/GIT_WORKFLOW.md",
  "code_convention/README.md",
]) {
  if (!existsSync(file)) failures.push(`필수 작업 규칙 파일 없음: ${file}`);
}

if (failures.length > 0) {
  for (const failure of failures) console.error(failure);
  process.exit(1);
}
console.log(`문서 ${files.length}개, 로컬 링크 ${localLinks}개, JSON 예시·코드 블록 검사 통과`);

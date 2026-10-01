import { execFileSync, spawnSync } from "node:child_process";
import { validateCommitBranch } from "./git-policy.mjs";

const branch = execFileSync("git", ["branch", "--show-current"], { encoding: "utf8" }).trim();
const result = validateCommitBranch(branch);
if (!result.ok) {
  console.error(result.message);
  process.exit(1);
}

const changes = spawnSync("git", ["diff", "--quiet"], { stdio: "inherit" });
if (changes.status !== 0) {
  console.error(
    "검사할 작업 파일과 커밋할 내용이 다릅니다. 변경을 보존하고 완성된 phase로 나눠주세요.",
  );
  process.exit(1);
}

const whitespace = spawnSync("git", ["diff", "--cached", "--check"], { stdio: "inherit" });
process.exit(whitespace.status ?? 1);

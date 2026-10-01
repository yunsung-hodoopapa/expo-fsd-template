import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { parseBranch, validatePushUpdate } from "./git-policy.mjs";

const input = readFileSync(0, "utf8").trim();
if (!input) process.exit(0);

if (process.argv[2] !== "origin") {
  console.error("이 저장소의 전송 대상은 origin입니다.");
  process.exit(1);
}

const git = (args) =>
  execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();

const branch = git(["branch", "--show-current"]);
const headSha = git(["rev-parse", "HEAD"]);
if (git(["status", "--porcelain", "--untracked-files=all"])) {
  console.error(
    "전송할 HEAD와 검증할 파일을 맞춰주세요. 미커밋 변경은 보존하고 별도 phase로 나누세요.",
  );
  process.exit(1);
}

for (const line of input.split("\n")) {
  const fields = line.trim().split(/\s+/);
  if (fields.length !== 4) {
    console.error("전송 ref 정보를 해석할 수 없습니다.");
    process.exit(1);
  }
  const [localRef, localSha, remoteRef, remoteSha] = fields;
  const deleting = /^0+$/.test(localSha);
  if (!deleting && (localSha !== headSha || remoteRef !== `refs/heads/${branch}`)) {
    console.error(
      `${localRef}: 현재 브랜치의 HEAD만 같은 이름의 원격 브랜치로 전송할 수 있습니다.`,
    );
    process.exit(1);
  }

  let mainSha;
  const remoteBranch = remoteRef.startsWith("refs/heads/")
    ? parseBranch(remoteRef.slice("refs/heads/".length))
    : null;
  if (remoteBranch?.kind === "epic" && /^0+$/.test(remoteSha) && !deleting) {
    try {
      const advertised = git(["ls-remote", "--heads", "origin", "refs/heads/main"]);
      const [sha, ref] = advertised.split(/\s+/);
      const trackedMain = git(["rev-parse", "refs/remotes/origin/main"]);
      if (ref !== "refs/heads/main" || sha !== trackedMain) {
        throw new Error("main ref가 최신 상태가 아닙니다.");
      }
      mainSha = sha;
    } catch {
      console.error(
        "원격 main 확인에 실패했거나 origin/main이 오래됐습니다. fetch 후 다시 시도하세요.",
      );
      process.exit(1);
    }
  }
  let isFastForward = true;
  if (!/^0+$/.test(localSha) && !/^0+$/.test(remoteSha)) {
    const ancestry = spawnSync("git", ["merge-base", "--is-ancestor", remoteSha, localSha], {
      stdio: "ignore",
    });
    isFastForward = ancestry.status === 0;
  }
  const result = validatePushUpdate({ remoteRef, localSha, remoteSha, mainSha, isFastForward });
  if (!result.ok) {
    console.error(`${remoteRef}: ${result.message}`);
    process.exit(1);
  }
}

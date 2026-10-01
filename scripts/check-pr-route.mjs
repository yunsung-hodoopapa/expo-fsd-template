import { readFile } from "node:fs/promises";
import { validatePrRoute } from "./git-policy.mjs";

try {
  const eventPath = process.argv[2] ?? process.env.GITHUB_EVENT_PATH;
  if (!eventPath) {
    throw new Error("GITHUB_EVENT_PATH가 필요합니다.");
  }
  const event = JSON.parse(await readFile(eventPath, "utf8"));
  const pullRequest = event?.pull_request;
  const validation = validatePrRoute(
    {
      baseRef: pullRequest?.base?.ref,
      headRef: pullRequest?.head?.ref,
      baseRepository: pullRequest?.base?.repo?.full_name,
      headRepository: pullRequest?.head?.repo?.full_name,
      title: pullRequest?.title,
    },
    process.env.GITHUB_REPOSITORY,
  );
  if (!validation.ok) {
    console.error(validation.message);
    process.exitCode = 1;
  } else {
    console.log(validation.message);
  }
} catch {
  console.error("PR 이벤트 파일을 읽을 수 없거나 JSON 형식이 올바르지 않습니다.");
  process.exitCode = 1;
}

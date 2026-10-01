import { fileURLToPath } from "node:url";
import { checkWorkspace } from "./architecture/check-project.mjs";

try {
  const result = await checkWorkspace(fileURLToPath(new URL("../", import.meta.url)));
  if (result.skipped) {
    console.log(result.reason);
    console.log("정책 회귀 fixture는 pnpm test:architecture에서 별도로 실행합니다.");
  } else if (result.violations.length) {
    for (const violation of result.violations) {
      console.error(
        `[${violation.rule}] ${violation.platform ?? "source"} ${violation.from}${violation.to ? ` → ${violation.to}` : ""}${violation.message ? `: ${violation.message}` : ""}`,
      );
    }
    process.exitCode = 1;
  } else {
    console.log(`앱 경계 검사 통과: apps/client/src, ${result.files}개 소스, iOS·Android 그래프.`);
  }
} catch (error) {
  console.error(`아키텍처 검사 실패: ${error.message}`);
  process.exitCode = 1;
}

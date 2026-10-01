const branchPattern =
  /^(feature|bugfix|refactor|chore|docs|test)\/([A-Za-z0-9]+(?:-[A-Za-z0-9]+)*)\/([a-z][a-z0-9]*(?:-[a-z0-9]+)*)$/u;
const titlePattern =
  /^\[(Feature|Bugfix|Refactor|Chore|Docs|Test)\/([A-Za-z0-9]+(?:-[A-Za-z0-9]+)*)\] (.+)$/u;
const shaPattern = /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/u;
const zeroShaPattern = /^(?:0{40}|0{64})$/u;
const repositoryPattern = /^([A-Za-z0-9]+(?:-[A-Za-z0-9]+)*)\/([A-Za-z0-9_.-]+)$/u;

function result(ok, message) {
  return { ok, message };
}

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isSha(value) {
  return (
    typeof value === "string" &&
    (value.length === 40 || value.length === 64) &&
    shaPattern.test(value)
  );
}

function isZeroSha(value) {
  return isSha(value) && zeroShaPattern.test(value);
}

function isRepository(value) {
  if (typeof value !== "string") {
    return false;
  }
  const match = repositoryPattern.exec(value);
  return (
    match !== null &&
    match[0] === value &&
    match[1].length <= 39 &&
    match[2].length <= 100 &&
    match[2] !== "." &&
    match[2] !== ".."
  );
}

/** Parse a short branch name. Invalid or detached refs return null. */
export function parseBranch(branch) {
  if (branch === "main") {
    return { kind: "main" };
  }
  if (typeof branch !== "string") {
    return null;
  }
  const match = branchPattern.exec(branch);
  if (!match || match[0] !== branch) {
    return null;
  }
  const [, type, workId, phase] = match;
  return {
    kind: phase === "base" ? "epic" : "phase",
    type,
    workId,
    phase,
  };
}

/**
 * Validate repository identity, branch route, and title without Git or I/O.
 * expectedRepository must come from trusted runner context, never the PR payload.
 */
export function validatePrRoute(input, expectedRepository) {
  if (!isRepository(expectedRepository)) {
    return result(false, "신뢰할 GITHUB_REPOSITORY가 없거나 owner/repo 형식이 아닙니다.");
  }
  if (!isRecord(input)) {
    return result(false, "PR 입력이 올바르지 않습니다.");
  }
  const { baseRef, headRef, baseRepository, headRepository, title } = input;
  if (baseRepository !== expectedRepository || headRepository !== expectedRepository) {
    return result(false, "PR의 base와 head는 신뢰한 저장소와 정확히 같아야 합니다.");
  }
  const base = parseBranch(baseRef);
  const head = parseBranch(headRef);
  if (!base || !head) {
    return result(false, "브랜치 이름이 정책에 맞지 않습니다.");
  }
  if (head.kind === "main") {
    return result(false, "main은 PR의 head 브랜치로 사용할 수 없습니다.");
  }
  const validRoute =
    (head.kind === "epic" && base.kind === "main") ||
    (head.kind === "phase" &&
      base.kind === "epic" &&
      base.type === head.type &&
      base.workId === head.workId);
  if (!validRoute) {
    return result(false, "Phase는 같은 Epic으로, Epic은 main으로 PR을 만드세요.");
  }
  const titleMatch = typeof title === "string" ? titlePattern.exec(title) : null;
  if (
    !titleMatch ||
    titleMatch[0] !== title ||
    /\p{Control}/u.test(title) ||
    titleMatch[3].trim().length === 0
  ) {
    return result(false, "PR 제목은 [Type/workId] 설명 형식으로 작성하세요.");
  }
  if (titleMatch[2] !== head.workId) {
    return result(false, "PR 제목의 workId를 head 브랜치와 맞추세요.");
  }
  return result(true, "PR 경로와 제목이 정책에 맞습니다.");
}

/** Only a phase branch may receive a local commit. */
export function validateCommitBranch(branch) {
  if (parseBranch(branch)?.kind !== "phase") {
    return result(false, "커밋은 Phase 브랜치에서만 만들 수 있습니다.");
  }
  return result(true, "커밋할 수 있는 Phase 브랜치입니다.");
}

/**
 * Validate one pre-push update. Callers compute isFastForward from Git ancestry.
 * A zero SHA means ref creation/deletion, using the repository's object format.
 */
export function validatePushUpdate(input) {
  if (!isRecord(input)) {
    return result(false, "push 입력이 올바르지 않습니다.");
  }
  const { remoteRef, localSha, remoteSha, mainSha, isFastForward } = input;
  if (typeof remoteRef !== "string" || !remoteRef.startsWith("refs/heads/")) {
    return result(false, "정책에 맞는 branch ref만 push할 수 있습니다.");
  }
  const branch = parseBranch(remoteRef.slice("refs/heads/".length));
  if (!branch) {
    return result(false, "push 대상 브랜치 이름이 정책에 맞지 않습니다.");
  }
  if (branch.kind === "main") {
    return result(false, "main 직접 push와 삭제는 허용하지 않습니다.");
  }
  if (!isSha(localSha) || !isSha(remoteSha) || localSha.length !== remoteSha.length) {
    return result(false, "push의 커밋 SHA가 올바르지 않습니다.");
  }
  const creating = isZeroSha(remoteSha);
  const deleting = isZeroSha(localSha);
  if (creating && deleting) {
    return result(false, "존재하지 않는 브랜치는 삭제할 수 없습니다.");
  }
  if (branch.kind === "epic") {
    if (deleting) {
      return result(false, "Epic 브랜치는 삭제할 수 없습니다.");
    }
    if (!creating) {
      return result(false, "Epic 변경은 Phase PR로 반영하세요.");
    }
    if (!isSha(mainSha) || isZeroSha(mainSha) || localSha !== mainSha) {
      return result(false, "새 Epic은 확인된 main 커밋에서만 만들 수 있습니다.");
    }
    return result(true, "main 커밋에서 새 Epic을 만들 수 있습니다.");
  }
  if (deleting) {
    return result(true, "Phase 브랜치를 삭제할 수 있습니다.");
  }
  if (creating) {
    return result(true, "새 Phase 브랜치를 push할 수 있습니다.");
  }
  if (isFastForward !== true) {
    return result(false, "Phase push는 fast-forward 업데이트만 허용합니다.");
  }
  return result(true, "Phase를 fast-forward로 push할 수 있습니다.");
}

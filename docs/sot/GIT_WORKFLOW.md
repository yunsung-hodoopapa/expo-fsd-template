# Git 워크플로우

이 저장소는 `main`을 유일한 trunk로 하는 Trunk-Based Development(TBD)를 따른다. 사용자의 작업 단위별 Epic 요구는 유지하되 Epic과 phase를 짧게 유지하고 작은 단위로 자주 main에 통합한다. 주간 release, develop, bundle 브랜치는 사용하지 않는다.

Epic을 여러 주 동안 격리하거나 주간 릴리스 묶음으로 쌓아두지 않는다. 작업이 커지면 독립적으로 검증·통합할 수 있는 다음 작업 단위로 나눈다. phase → Epic → main 경로는 생략하지 않는다.

## 브랜치와 PR 경로

```text
main
└── {type}/{workId}/base          Epic
    └── {type}/{workId}/{phase}  변경 작업
```

- type: `feature`, `bugfix`, `refactor`, `chore`, `docs`, `test`
- workId: 같은 작업을 식별하는 값. `BOOTSTRAP` 같은 로컬 작업 ID를 사용할 수 있으며 외부 티켓이 있다고 가장하지 않는다.
- phase의 type과 workId는 대상 Epic과 정확히 같아야 한다. `base`는 Epic 전용 이름이다.
- 새 Epic은 최신 `origin/main`의 검증한 커밋에서, phase는 해당 Epic에서 만든다.
- 문서만 바꾸거나 한 phase로 끝나는 작은 작업도 Epic을 거친다.

| PR | 허용 경로 | 병합 방식 |
| --- | --- | --- |
| Phase | `{type}/{workId}/{phase}` → 같은 `{type}/{workId}/base` | Merge commit |
| Epic | `{type}/{workId}/base` → `main` | Squash merge |

Phase에서 main으로 바로 보내거나 다른 Epic으로 보내지 않는다. main에서 Epic으로 동기화가 필요하면 같은 Epic의 새 phase에 main을 병합하고 phase PR의 merge commit으로 반영한다. 기존 Epic을 강제 재작성하지 않는다.

최초 기반 작업은 `chore/BOOTSTRAP/governance`와 tooling phase를 같은 Epic에 통합한 뒤 main에 병합했다. 이후 작업은 새 작업 ID를 사용한다.

## 직접 커밋·push 경계

- 변경은 phase에서만 커밋한다. main과 Epic의 내용 변경은 GitHub PR 병합으로 반영한다.
- main 직접 push는 금지한다. 로컬에서 병합한 뒤 main/Epic으로 push하는 방법도 사용하지 않는다.
- 새 Epic 원격 ref 생성만 예외다. 해당 원격 ref가 아직 없고 전송할 SHA가 새로 fetch한 `origin/main`과 같아야 한다. 기존 Epic ref 수정·삭제를 이 예외로 처리하지 않는다.
- pre-commit은 추적 파일의 unstaged 변경이 남으면 중단한다. pre-push는 미커밋·미추적 변경이 없는 현재 브랜치 HEAD를 같은 이름의 origin ref로 전송할 때만 허용한다. 새 Epic 생성 시 원격 main을 직접 조회하여 `origin/main`의 최신 여부도 확인한다.
- main/Epic의 force push와 hook 우회를 하지 않는다. phase의 이력 변경도 다른 작업자의 사용 여부와 사용자 범위를 먼저 확인한다.
- 병합 뒤 브랜치를 다시 사용하지 않는다. 정리할 때 미병합 변경과 다른 작업자의 checkout을 확인한다.

## 커밋·PR 제목

```text
[{Type}/{workId}] 구체적인 한국어 변경 제목
```

Type은 실제 변경에 맞게 `Feature`, `Bugfix`, `Refactor`, `Chore`, `Docs`, `Test` 중 고른다. 브랜치 type을 그대로 복사할 필요는 없다. 예를 들어 `chore/BOOTSTRAP/governance`의 문서 PR은 `[Docs/BOOTSTRAP] 작업과 검증 규칙 추가`로 쓸 수 있다. workId는 브랜치와 일치해야 한다.

사용하지 않은 도구·사람을 co-author로 적지 않는다. 특정 모델 이름이나 다른 도구의 이메일 trailer를 복사하지 않는다. 본문은 [PR 작성 지침](PR_GUIDELINES.md)을 따른다.

## 검증과 병합 순서

1. 변경 범위·base/head·workId를 확인하고 자체 리뷰한다.
2. 로컬 필수 검증과 Husky를 통과한 phase를 push하고 Epic 대상 PR을 연다.
3. 현재 PR head의 `Quality`, `PR route` 결과와 남은 검증을 확인하고 phase를 merge commit으로 병합한다.
4. 필요한 phase가 모두 통합되면 Epic → main PR에서 전체 diff·최신 CI·증거를 다시 확인한다. 이전 phase CI만으로 통합 결과를 통과 처리하지 않는다.
5. 사용자 승인 범위 안에서 Epic을 squash merge하고 main의 실제 결과를 확인한다. 병합은 배포나 외부 발행 완료가 아니다.

병합 직전에 PR의 base/head SHA와 검사 대상이 바뀌지 않았는지 확인한다. 새 변경이 있으면 새 결과로 판단한다. 앱 코드가 없을 때 타입 검사·네이티브 실행을 통과했다는 placeholder 검사를 만들지 않는다.

## 로컬·CI·서버 정책의 차이

| 계층 | 게이트 | 한계 |
| --- | --- | --- |
| Husky pre-commit | phase 브랜치 검사 + `pnpm verify` | 로컬 설치 상태를 확인해야 함 |
| Husky pre-push | 전송 ref·새 Epic 예외 검사 + `pnpm verify` | 서버의 직접 push 차단을 대신하지 않음 |
| Quality CI | Biome·Git/FSD 정책 회귀·앱 의존성·문서 검사 | 실제 실행 범위만 증명. 앱 없는 준비 상태는 미검사를 명시 |
| PR route CI | 신뢰할 base 규칙으로 base/head·동일 작업 검사 | 브랜치 이름 검사는 모든 변경의 출처까지 증명하지 않음 |
| GitHub 보호 규칙 | main/Epic의 PR·필수 검사 요구 | 요금제·권한·실제 적용 결과 확인 필요 |

명령의 정본은 구현된 `package.json`, 검사 내용의 정본은 hook과 workflow다. 기반 구축 중 아직 없는 명령·게이트는 미구현으로 기록한다. 권장 필수 검사명은 `Quality`, `PR route`이며 실제 check 결과와 일치시킨다.

1인 개발에서는 필수 approval 수를 0으로 두고 PR·검사를 요구하는 것을 목표로 한다. 에이전트 리뷰를 사람의 GitHub approval로 세지 않는다. 리뷰어가 추가되면 승인 정책을 별도로 바꾼다.

현재 상태(2026-10-01): 개인 비공개 저장소의 ruleset 생성은 HTTP 403과 `Upgrade to GitHub Pro or make this repository public to enable this feature.` 응답으로 거절됐다. 저장소는 비공개를 유지하며 요금제나 공개 범위를 변경하지 않았다. 따라서 PR·필수 검사·직접 push 금지의 **원격 강제는 미적용**이다. 저장소의 merge commit·squash는 허용하고 rebase merge는 비활성화했다.

로컬 hook·CI·PR route는 저장소에 포함하며 실제 검사 결과를 확인한 뒤 병합한다. 향후 적용할 [보호 설정 JSON](../../.github/branch-ruleset.json)의 존재를 GitHub 적용 완료로 취급하지 않는다. 기능이 지원되는 조건에서 적용할 때 응답을 다시 조회해 적용 범위·필수 검사·관리자 예외를 기록한다.

## 최초 bootstrap 예외

빈 저장소에 PR base를 만들기 위해 `44deaba` 기준 커밋을 main에 한 번 생성했다. 이 커밋은 빈 기준 커밋이며 앱 기능을 포함하지 않는다. 첫 Epic은 이 main에서 생성했다.

가드가 신뢰할 base에 설치되기 전 PR은 base/head·제목·검증 결과를 수동 확인하고 자동 강제 미적용을 기록한다. 최초 가드 설치와 검증 후 이 예외를 반복 사용하지 않는다. 이후 로컬 hook 실패나 보호 규칙 미지원은 우회 승인이 아니다.

설치된 `PR route` workflow는 PR 번호를 입력한 수동 실행도 지원한다. 최초 main 통합 후 실제 PR 메타데이터로 가드의 실행을 확인하는 용도다. 이 수동 실행을 해당 PR head의 자동 필수 검사 결과로 대체하지 않는다.

---

[문서 인덱스](../README.md)

# 코드 컨벤션

이 인덱스를 먼저 읽고 작업 유형에 해당하는 정본을 확인한다. 파일을 추가·삭제하면 이 인덱스를 갱신한다. 다른 저장소의 구조·라이브러리·특정 에이전트 실행 방식을 자동으로 가져오지 않는다.

| 문서 | 적용 범위 |
| --- | --- |
| [공통 구현·검증 규칙](common.md) | TypeScript, Biome, 외부 경계, 오류 처리, 자체 리뷰 |
| [Expo + React Native FSD 구조](../docs/react-native-fsd.md) | 앱 레이어, public API, 상태·저장·모션 소유권, 초기 구조 |
| [FSD 의존성 자동 검증](../docs/architecture-validation.md) | import 경계, 정책 fixture, 앱 검사·CI 연결 |
| [Git 워크플로우](../docs/sot/GIT_WORKFLOW.md) | Epic/phase, 커밋, hook, CI, 병합 |
| [PR 작성 지침](../docs/sot/PR_GUIDELINES.md) | 제목·본문·검증·UI 증거 |
| [문서 모델](../docs/document-model-and-image-placement.md) | 블록 문서, revision, 이미지 준비, 저장·발행 |
| [네이티브 모션](../docs/native-motion.md) | 전환·편집 효과, 한국어 입력, 동작 줄이기 |
| [당일 POC 범위](../docs/poc-2026-10-01.md) | 단일 기기 저장 예외, fixture/실제 API 구분 |

공통 규칙은 기반 코드·스크립트에도 적용한다. 앱 기능이 추가되면 실제 구현과 반복되는 판단을 근거로 필요한 규칙만 확장한다. 아직 없는 앱 구조·테스트를 이미 도입한 컨벤션처럼 작성하지 않는다.

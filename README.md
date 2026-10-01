# 블로그 메이커

전문직 고객 50명에게 글감 추천, 본문 검토, 이미지 선택, 블로그 발행을 제공하는 모바일 앱.

개인 비공개 저장소: [yunsung-hodoopapa/blog-maker](https://github.com/yunsung-hodoopapa/blog-maker).

현재 단계는 앱 개발에 앞선 저장소·에이전트 규칙·검증 환경 준비다. 앱 기능·클라우드·스토어 설정은 아직 구현하지 않았다.

개발 환경은 Node.js `24.14.1`, pnpm `11.9.0`, Biome `2.5.15`로 고정했다. 저장소를 clone한 뒤 아래 명령으로 설치와 검증을 진행한다. 설치 시 Husky 훅도 연결된다.

```sh
pnpm install --frozen-lockfile
pnpm verify
```

`pnpm verify`는 Biome, Git 정책 회귀, FSD 의존성 정책 회귀·앱 검사, 문서 링크·JSON 예제 검사를 실행한다. 현재 앱 소스가 없어 FSD는 fixture 검증과 앱 미검사를 명시적으로 구분한다. 앱의 타입 검사·네이티브 빌드·실기기 검증은 앱 코드가 생기는 단계에서 추가한다. [Quality](.github/workflows/quality.yml)와 [PR route](.github/workflows/pr-route.yml)는 각각 코드 검증과 PR 경로를 검사한다.

작업 경로는 `main → {type}/{workId}/base → {type}/{workId}/{phase}`다. phase PR을 같은 Epic에 merge commit으로 병합한 뒤 Epic PR을 main에 squash merge한다. 변경은 phase에서만 커밋하며, 작업 트리가 깨끗한 현재 HEAD만 같은 이름의 원격 브랜치로 push한다.

비공개 저장소의 서버 보호 규칙은 현재 GitHub 요금제 제한(HTTP 403)으로 **미적용**이다. 로컬 훅과 CI는 서버의 직접 push 차단을 대신하지 않는다. 향후 적용할 [ruleset 설정](.github/branch-ruleset.json)과 현황은 [Git 워크플로우](docs/sot/GIT_WORKFLOW.md)에 기록했다.

- [에이전트 지침](AGENTS.md), [코드 컨벤션](code_convention/README.md)
- [TBD와 Epic PR 워크플로우](docs/sot/GIT_WORKFLOW.md), [PR 작성 지침](docs/sot/PR_GUIDELINES.md)
- [Expo + React Native FSD 구조](docs/react-native-fsd.md): 레이어, public API, 편집·저장·모션 책임
- [FSD 의존성 자동 검증](docs/architecture-validation.md): Biome과 dependency-cruiser, 회귀 fixture, 첫 앱 PR의 필수 전환
- [Expo MCP 설정](docs/expo-mcp.md): 서버 등록·인증·로컬 연결 단계와 검증 현황

- [오늘의 POC 실행 계획](docs/poc-2026-10-01.md): 작업 순서·시간 예산·수용 조건·기획 미결정 사항
- [선정 스택과 설계 결정](docs/technical-decisions.md): 앱·서버·저장·50명 권한·작업 처리
- [50명 고객의 앱 배포 방식](docs/distribution.md): Unlisted, Ad Hoc, TestFlight, APK, Google Play 비교
- [개발·테스트·배포 운영 절차](docs/development-release.md): 환경, PR 검사, 빌드, 출시, 업데이트, 복구
- [이미지 검색과 제안 구현 설계](docs/image-search-and-recommendation.md): 검색엔진 API, 본문별 검색어·이미지 후보, 네이티브 선택·삽입
- [텍스트·이미지 문서 모델과 위치 편집](docs/document-model-and-image-placement.md): 블록 순서, 문단 사이 배치, 통합 저장, 준비 중 편집·발행
- [네이티브 전환·편집 모션](docs/native-motion.md): 화면 전환, 이미지 재배치·교체, 입력 보존과 모션 수용 조건

기준일: 2026-10-01. 사용성에 대한 사용자 결정에 따라 iOS·Android 네이티브 앱으로 확정했다. 초기 3명 검증도 네이티브 앱으로 진행하며, PWA와 사용자용 웹앱은 개발 범위에서 제외한다.

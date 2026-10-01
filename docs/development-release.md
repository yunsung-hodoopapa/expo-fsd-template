# 개발·테스트·배포 운영 절차

2026-10-01 · 제품 개발·배포 프로세스 명세. 앱과 클라우드는 아직 구현하지 않았다. 저장소 기반 설정과 현재 실행 가능한 검사는 README·package.json을 따른다. 아래 앱/EAS/배포 설정은 구현할 예시다.

기본 스택은 [기술 결정](technical-decisions.md), 고객 전달 경로는 [배포 비교](distribution.md)를 따른다. 개발 담당자가 빌드·배포·복구를 책임지고 기획 담당자는 글 품질·핵심 사용 흐름을 확인한다. 출시를 실행하는 사람을 지정해 두고 CI 통과와 고객 공개를 별도 단계로 기록한다.

당일 이미지 편집 POC는 [별도 실행 계획](poc-2026-10-01.md)에 따라 단일 기기의 로컬 저장과 개발 프록시로 범위를 줄인다. 아래 운영 환경·고객 파일럿 절차를 모두 구축해야 POC를 시작할 수 있다는 뜻은 아니다.

## 개발 구조와 브랜치

한 저장소, pnpm workspace로 시작한다. 앱 내부의 확정 기준은 [Expo + FSD 구조](react-native-fsd.md)다. 아래는 단계별 예정 경로이며 현재 존재하는 디렉터리 목록이 아니다. 첫 앱 단계에는 `apps/client`만 만들고 서버·공유 패키지는 실제 소비자가 생길 때 추가한다.

```text
apps/client/          iOS·Android Expo 앱, 네이티브 UI와 SQLite 초안 저장
apps/server/          Fastify API와 worker의 서로 다른 entry point
packages/contracts/  앱·서버가 실제 공유하는 API 스키마가 생길 때 추출
packages/domain/     앱·서버가 같은 순수 규칙을 실행해야 할 때 검토
supabase/migrations/ DB 변경과 권한 정책
supabase/seed.sql     가상 개발 데이터
maestro/             네이티브 핵심 시나리오
docs/                결정과 운영 절차
```

TBD(Trunk-Based Development)를 사용한다. `main`은 유일한 장기 기준 브랜치다. 각 작업 단위는 최신 main에서 `{type}/{workId}/base` Epic을 만들고, 그 아래 `{type}/{workId}/{phase}`를 분기한다. phase → 같은 Epic → main의 PR·검증·병합을 거쳐 작은 단위로 자주 통합한다. Epic도 단기로 유지하며 develop·release·bundle 브랜치는 사용하지 않는다. 정본은 [Git 워크플로우](sot/GIT_WORKFLOW.md), [PR 지침](sot/PR_GUIDELINES.md)이다.

## 환경 분리

| 환경 | 앱 | 서버·데이터 | 외부 동작 |
| --- | --- | --- | --- |
| local | 개발 빌드·시뮬레이터·실기기 | 로컬 Supabase와 API/worker | AI·이미지·발행은 기본 fixture/mock |
| staging | 이름·아이콘이 다른 preview/beta 앱 | 별도 Supabase 프로젝트, 별도 Render 서비스/큐/Storage | 허용한 테스트 계정만; 실제 발행 기본 비활성 |
| production | 정식 iOS·Android 앱 | 운영 프로젝트·서버·큐·Storage | 활성 고객과 승인된 요청만 |

staging/production은 같은 DB의 컬럼 하나로 분리하지 않는다. 앱 ID와 스킴도 구분해 같은 기기에서 두 앱을 설치한다. 예를 들어 정식 ID에 preview 접미사를 붙이되 실제 조직 도메인은 설정 시 정한다. 링크 callback, 이메일 로그인, Storage, API, 앱 알림 설정도 환경별로 대응시킨다.

외부 3명 파일럿 전에 Resend 발신 도메인 인증과 Supabase custom SMTP를 준비한다. OTP·초대 메일의 수신, 만료, 재전송 제한을 실제 테스트 주소로 확인한다. 기본 Supabase SMTP로 외부 고객 메일이 전송된다고 가정하지 않는다. [Custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp).

`EXPO_PUBLIC_*`에는 API URL 같은 공개 설정만 넣는다. AI 키, 발행 자격 증명, DB 관리자키, EAS 토큰, 서명키는 서버/CI 비밀 저장소에 둔다. 환경 변수 이름이 secret이라도 공개 접두사로 번들에 들어가면 비밀이 아니다. [EAS 환경 변수](https://docs.expo.dev/eas/environment-variables/usage/).

Supabase migration은 파일을 정본으로 관리하고 원격 대시보드에서 운영 스키마를 수동 변경하지 않는다. 로컬에 전체 migration을 적용해 재현성을 검사한 뒤 staging과 production에 같은 순서로 적용한다. Supabase의 예시 브랜치 전략은 그대로 복사하지 않고 위의 main + 명시적 환경 배포에 맞춘다. [환경 관리](https://supabase.com/docs/guides/deployment/managing-environments), [DB migration](https://supabase.com/docs/guides/local-development/database-migrations).

## 한 작업을 개발하는 순서

1. 사용자 행동과 완료 조건을 적는다. 예: 이미지 교체 후 앱을 닫아도 선택한 이미지가 복구된다.
2. API/문서 스키마와 실제 fixture를 먼저 정한다. 서버를 기다릴 때도 앱은 같은 계약의 mock으로 개발한다.
3. 앱의 순수 문서 규칙은 `entities/document/model`에, 편집·저장 큐는 `features/edit-document`에 구현하고 실패 경로를 검증한다. 서버 권한·좌석 규칙은 서버의 책임으로 둔다.
4. Expo development build에서 화면과 실제 한국어 입력을 확인한다. Expo Go만으로 네이티브 기능 검증을 끝내지 않는다.
5. 로컬 검사 후 PR을 열고 CI와 화면 증거를 확인한다. 작동하지 않는 외부 발행을 mock 성공으로 표시한 채 완료 처리하지 않는다.
6. main 병합 후 선택한 SHA를 staging에 배포하고 영향을 받는 실기기 흐름을 확인한다.

현재 실행 가능한 명령은 루트 package.json이 정본이다. Biome를 코드 포맷·lint·import 정리에 사용한다. 앱 도입 단계에서 `pnpm dev`, `pnpm typecheck`, `pnpm test:api`, `pnpm test:native`를 실제 검사와 함께 추가한다. 없는 앱 검사에 성공하는 빈 스크립트를 두지 않는다. `pnpm dev`는 로컬 앱/API와 환경 안내를 제공하도록 구현한다.

## CI에서 자동으로 확인할 것

| 시점 | 검사 | 외부 비용/효과 |
| --- | --- | --- |
| 모든 코드 PR | lockfile 설치, 타입, lint, domain·계약·API 검사 | 유료 AI 호출·실제 발행 없음 |
| UI/계약 PR | jest-expo 컴포넌트·계약 검사 | 가상 데이터 |
| DB 변경 PR | 로컬 DB 전체 migration, 소유자 접근·권한 차단 | 로컬 서비스만 |
| 릴리스 후보 | EAS preview build, Maestro, 실기기 수동 확인 | 명시적으로 실행하는 빌드 |
| 모델/프롬프트 변경 | fixture 회귀 + 승인된 소규모 실모델 평가 | 실호출은 별도 실행과 비용 기록 |

순수 로직과 API 검사는 Jest, RN 컴포넌트는 jest-expo, 네이티브 흐름은 Maestro를 사용한다. 전체 UI snapshot을 무작정 늘리기보다 초안 유실·권한·중복 발행에 집중한다. [Expo Jest](https://docs.expo.dev/develop/unit-testing/), [Expo Maestro](https://docs.expo.dev/eas/workflows/examples/e2e-tests/).

첫 출시 전 필수 시나리오는 다음과 같다.

- 초대 없는 계정·정지 계정의 접근 차단, 50석의 마지막 자리를 동시에 수락할 때 한도 유지.
- 다른 고객의 문서·이미지·작업에 접근할 수 없음. 관리자키 경로도 별도 검증.
- 한국어 조합 입력과 키보드 위 버튼, 긴 본문 스크롤, 이미지 선택 후 복귀.
- 저장 확인된 초안의 강제 종료·재진입 복구, 오프라인 수정 후 동기화 충돌 보존.
- 생성 중 앱 종료, worker 재시작, 타임아웃 후 상태 회복.
- 발행 연속 탭, 동일 작업 재전달, 발행 성공 뒤 응답 유실. 결과 미확인 상태에서 재발행 차단.
- 승인 revision과 실제 외부 게시물·이미지·URL의 일치.
- 문단·이미지 순서가 이동·저장·재실행·발행을 거쳐 유지됨. 한국어 입력과 이미지 조작은 같은 문서 변경 큐를 사용하고 커서·스크롤·로컬 변경을 보존.
- 화면 왕복·이미지 재배치·교체가 자연스럽게 이어지며 한국어 입력, 빠른 연속 조작, 뒤로가기, 동작 줄이기 설정에서도 문서·포커스를 보존. [모션 수용 조건](native-motion.md)의 M1~M6을 확인하고 실기기 성능 측정과 시뮬레이터 관찰을 구분.
- 이미지 A→B 연속 선택에서 늦게 끝난 A가 B를 덮지 않음. 준비 중 위치 이동·삭제도 유지되며 교체 실패 후 이전 이미지만 복원할 때 이후 작성한 문장은 보존. 상세 계약은 [문서 모델](document-model-and-image-placement.md)과 [이미지 검색 설계](image-search-and-recommendation.md)를 따른다.
- 이전 앱 버전의 서버 접근, 업데이트 후 로컬 DB 접근, 호환 가능한 코드 복구.

## EAS 빌드 설정의 기준

이 JSON은 완성된 프로젝트 설정이 아니라 프로필의 핵심 예시다. 실제 프로젝트 ID·앱 ID·서명·환경 설정을 완료한 뒤 사용한다.

```json
{
  "build": {
    "development": {
      "developmentClient": true,
      "distribution": "internal",
      "environment": "development"
    },
    "preview": {
      "distribution": "internal",
      "channel": "preview",
      "environment": "preview"
    },
    "beta": {
      "distribution": "store",
      "channel": "beta",
      "environment": "preview",
      "env": { "APP_VARIANT": "staging" }
    },
    "production": {
      "distribution": "store",
      "channel": "production",
      "environment": "production"
    }
  },
  "submit": {
    "beta": {
      "android": { "track": "internal", "releaseStatus": "draft" }
    },
    "production": {
      "android": { "track": "internal", "releaseStatus": "draft" }
    }
  }
}
```

preview는 Android APK / iOS Ad Hoc로 개발팀에게 전달한다. 외부 3명은 beta 프로필로 빌드한 네이티브 앱을 iOS 무료 TestFlight 외부 테스트 / Android Play internal test로 검증한다. beta는 store 서명이지만 preview 환경·별도 staging 앱 ID를 사용하며, 해당 앱 ID의 App Store Connect/Play Console 앱 레코드를 준비한다. iOS 외부 테스트의 Beta App Review와 Android internal draft의 테스트 공개 절차를 완료한 뒤 초대한다. 프로필 이름만으로 staging 앱 ID가 자동 선택되지는 않으므로 app config와 환경 값의 매핑을 구현하고 빌드에서 확인한다. EAS internal distribution과 Play internal test는 서로 다른 단계다. [빌드 프로필](https://docs.expo.dev/build/eas-json/), [내부 배포](https://docs.expo.dev/build/internal-distribution/).

`APP_VARIANT=staging`을 iOS bundleIdentifier·Android package·앱 이름·아이콘·스킴에 연결하고 preview에도 같은 값을 설정한다. production과 development에는 각 variant를 명시한다. `submit.beta.ios.ascAppId`는 staging 앱 레코드, production의 값은 정식 앱 레코드로 고정한다. 위 JSON에서 생략한 실제 식별자와 설정은 구현 때 채운다. [Expo 앱 variant](https://docs.expo.dev/build-reference/variants/).

preview와 beta가 같은 staging 앱 ID면 같은 기기에서 설치 교체 관계다. 동시에 설치할 필요가 생길 때만 ID를 추가 분리한다. OTA 채널은 preview와 beta를 분리해 개발팀 업데이트가 외부 파일럿에게 바로 전달되지 않게 한다. beta 업데이트도 preview 환경과 staging variant를 사용한다.

iOS 외부 고객을 App Store Connect 팀원으로 등록하지 않고 TestFlight 외부 그룹으로 초대한다. Android는 internal draft 업로드 뒤 Console에서 테스트 rollout·테스터 등록·참여 링크 제공을 완료해야 설치할 수 있다. 무료 파일럿은 참가비를 받지 않는다는 뜻이며 개발자 계정·빌드 비용이 없다는 의미가 아니다. [Apple 외부 테스터](https://developer.apple.com/help/app-store-connect/test-a-beta-version/invite-external-testers/).

3명 파일럿의 완료 조건은 실제 앱 설치·로그인·staging 연결·한국어 입력·이미지 선택·종료 후 초안 복구다. staging 테스트 결과는 production 앱의 테스트·심사 요건을 대신하지 않는다. 앱 ID와 서버가 다르므로 파일럿 초안이 정식 앱으로 자동 이전된다고 약속하지 않으며, 필요 시 사용자 동의를 받은 데이터 이전 절차를 별도로 설계한다.

프로젝트에 버전 고정한 EAS CLI를 기준으로 `eas build --platform all --profile preview`, `eas build --platform all --profile beta`, `eas build --platform all --profile production`을 실행한다. main의 최신 코드를 무조건 쓰지 않고 검증한 커밋을 checkout한 깨끗한 작업 디렉터리에서 실행한다. 매 PR마다 유료 네이티브 빌드를 자동 실행하지 않는다.

## staging 배포

CI에 `deploy-staging` 수동 실행을 만들고 main에 포함된 SHA를 입력받는다. DB의 추가적 migration → API/worker → preview 또는 beta 앱 빌드 순서로 배포한다. API와 worker가 동시에 읽는 작업 스키마는 구버전과 공존하도록 만든다. worker 교체 시 새 메시지 수신을 멈추고 진행 중 작업의 종료/lease 만료 후 회복을 처리한다. [Render 배포·종료 신호](https://render.com/docs/deploys).

테스트 앱에서 실제 staging API 주소와 앱 ID를 확인한다. 실제 외부 발행은 staging 계정과 테스트 블로그를 명시한 경우에만 실행하며, production 고객 자격 증명을 staging에 복제하지 않는다.

## 첫 유료 출시

1. Apple/Google 조직·개인 계정 유형, 앱 ID, 서명 소유자, 결제 경로, 개인정보/계정 삭제 동선, 심사용 계정과 초대 설명을 준비한다. 유료 구독 정책 확인과 실제 대상 블로그 발행 POC를 끝낸다.
2. 해당하는 Play 개인 계정 사전 테스트, Apple 심사, Unlisted 신청을 일정에 반영한다. 3명 앱 테스트만으로 새 개인 Play 계정의 12명·14일 등 production 사전 요건을 충족했다고 간주하지 않는다.
3. 검증한 SHA를 출시 후보로 기록하고 production DB의 백업 상태와 이미지 백업 범위를 확인한다. 추가적 migration과 이전 앱 호환 서버를 먼저 배포한다.
4. 같은 SHA를 production 환경으로 EAS Build한다. staging 바이너리는 서버 주소·앱 ID·서명이 다르므로 이를 그대로 스토어에 승격한다고 표현하지 않는다.
5. iOS는 정확한 production build ID를 App Store Connect에 제출하고 TestFlight에서 내부 검증 후 그 빌드를 심사에 사용한다. Android는 정확한 AAB를 internal draft에 올린 뒤 검증 트랙에서 시험하고 그 artifact를 production으로 승격한다.
6. 자동 공개를 끄고 앱 검증·심사 후 담당자가 출시한다. iOS Unlisted 승인 실패 시 일반 App Store + 초대 제한을 선택한다. Android는 production 사용 권한을 확보한 뒤 공개한다.
7. 고객 설치 링크를 준비하고 초대 고객부터 활성화한다. 서버 기능 플래그로 소수 파일럿 계정을 먼저 활성화할 수 있지만 이것이 특정 고객만 새 바이너리를 받게 하는 기능은 아니다.
8. 출시 직후 초대·로그인·초안 복구·이미지 선택·서버 작업을 smoke 확인한다. 실제 발행 smoke는 운영 테스트 계정의 지정 게시물로 진행하고 발행 URL과 상태를 기록한다.

EAS Submit은 iOS에서 업로드와 심사·출시가 분리되지만 Android에서는 지정 track·releaseStatus에 따라 배포가 발생할 수 있다. 위의 internal/draft 설정과 실제 CLI 프로필을 확인하고 `--latest` 대신 검증한 build ID를 지정한다. [EAS Submit](https://docs.expo.dev/deploy/submit-to-app-stores/).

## 일반 업데이트의 분류

| 변경 | 배포 경로 | 먼저 확인할 것 |
| --- | --- | --- |
| 프롬프트·서버 로직 | 서버 배포 | 기존 작업/앱 호환, 모델 평가, 비용 변화 |
| RN JS·이미지 등 에셋 | 초기에는 새 스토어 빌드; 검증 후 OTA 허용 | native runtime, 앱/서버/로컬 DB 호환 |
| Expo SDK·네이티브 모듈·권한·플러그인·서명 | 새 네이티브 빌드와 마켓 경로 | 앱 version·build number·versionCode |
| DB 스키마 | 별도 migration | 이전 앱과 worker, 백업·복원, 삭제 지연 |

API/worker production은 Render의 자동 main 배포를 끄고 승인된 SHA를 지정한다. 호스팅 플랫폼의 CI 통과 자동 배포와 우리 출시 결정을 혼동하지 않는다. 배포 성공은 생성·발행 작업의 정상 동작을 따로 확인한 뒤 기록한다.

## EAS Update를 활성화하는 조건과 절차

첫 유료 출시는 스토어 빌드로 운영한다. 이후 JS 수정의 전달 시간을 줄일 필요가 생기면 초안·로컬 DB를 만든 상태에서 update → 재시작 → 복구 시험을 통과한 뒤 EAS Update를 활성화한다.

처음에는 `runtimeVersion: { "policy": "appVersion" }`을 사용하고 네이티브 변경 때 앱 version을 올려 새 바이너리를 만든다. OTA 릴리스는 update ID와 소스 SHA로 식별하며 JS 수정마다 앱 version을 임의로 올려 기존 설치와 runtime을 끊지 않는다. fingerprint 정책은 선택한 SDK·문서의 지원 상태를 확인한 뒤 별도 변경으로 도입한다. [runtime](https://docs.expo.dev/eas-update/runtime-versions/), [배포 가이드](https://docs.expo.dev/eas-update/deployment/).

staging에서 `eas update --channel preview --environment preview --message "변경 설명"`으로 확인한다. production에는 같은 SHA를 production 환경으로 다시 묶어 내보낸다. preview 번들에는 staging 주소가 들어 있을 수 있으므로 그대로 production에 재배포하지 않는다. SDK 55 이상은 `--environment`가 필요하다. 운영 전달 전에 실제 production 설정과 지원 runtime을 확인하고 되돌릴 update ID를 기록한다.

채널이 같다고 모든 설치가 즉시 새 코드를 실행하는 것은 아니다. 내려받기·다음 시작·업데이트 적용 정책을 고려하고 편집 중 강제 재시작하지 않는다. 네이티브 변경이나 지원되지 않는 기능 추가를 OTA로 우회하지 않으며 마켓 정책 범위도 유지한다.

## 실패와 복구

| 실패 | 즉시 조치 | 복구할 때 주의 |
| --- | --- | --- |
| API 장애 | 이전 검증 deploy/image로 복구 | 새 DB 스키마가 이전 코드와 호환되는지 확인 |
| worker/발행 이상 | 발행 worker의 새 수신과 기능 플래그 중지 | 진행 중 요청은 취소됐다고 가정하지 않고 결과 조회 |
| 중복·응답 유실 | job을 결과 미확인으로 고정 | 원격 게시물 확인 전 재발행 금지 |
| 잘못된 OTA | 호환되는 이전 update 재제공 또는 수정 update | 이미 변경된 기기/서버 DB는 자동 복구되지 않음 |
| 잘못된 스토어 바이너리 | rollout 중지, 기능 비활성, 새 버전 제출 | 이미 설치된 바이너리를 원격으로 즉시 다운그레이드할 수 없음 |
| DB 손상 | 쓰기 중지, 별도 복원 환경에 백업 복구 | 코드 롤백과 별개; 이후 정상 데이터 유실 범위를 검토 |

DB 변경은 새 필드 추가 → 양쪽 버전 동작 → 데이터 이전 → 구버전 사용 종료 확인 → 삭제 순서로 진행한다. SQLite도 이전 코드가 읽을 수 없는 파괴적 변경이면 OTA 롤백을 복구책으로 두지 않는다. [EAS 오류 복구](https://docs.expo.dev/eas-update/error-recovery/).

Render 복구는 이전 artifact가 남아 있어야 하며 환경 변수·환경 그룹·외부 DB는 동일하게 되돌아가는지 별도 확인한다. Docker를 사용할 경우 mutable tag 대신 digest를 기록한다. Supabase DB 백업은 Storage의 이미지 bytes를 포함하지 않으므로 각각 복구 시험한다. [Render rollback](https://render.com/docs/rollbacks), [Supabase 백업 범위](https://supabase.com/docs/guides/platform/backups).

## 매 출시 기록과 최소 운영 점검

출시 기록에는 source SHA, 환경, DB migration 목록, API/worker deploy ID, EAS build ID, 앱 버전·build number/versionCode·runtime, OTA update ID(사용 시), 설정 변경, 검증 결과, 공개 시각과 담당자, 복구 대상을 남긴다. staging과 production이 같은 SHA라도 동일 artifact라고 부르지 않는다. 정확한 production artifact의 검증 결과를 따로 연결한다.

운영 화면은 초대·좌석, 실패/지연 작업, 발행 결과 미확인, 계정 정지, 기능 비활성 정도로 제한한다. 초기에는 권한 있는 운영 도구와 작은 내부 화면으로 시작한다. 오류·작업 대기시간·발행 실패·AI 사용량을 관측하되 고객용 마케팅 성과 대시보드는 만들지 않는다. API health와 worker heartbeat를 구분하고, worker가 멈췄는데 API만 정상이라 정상 운영으로 표시하지 않는다.

고객별 생성/재생성 횟수, 모델 사용량, 이미지 검색 호출을 기록해 공급자 오류나 반복 요청으로 비용이 급증하지 않게 제한한다. 숫자 제한은 상품에 포함된 사용량을 확정한 뒤 설정한다. 50명은 고객 수의 한도이지 AI 호출·발행 재시도의 한도가 아니다.

## 실행할 첫 작업 묶음

| 순서 | 산출물 | 완료 조건 |
| --- | --- | --- |
| 1 | Expo/서버 workspace, 로컬 개발, CI | 클린 설치·타입·테스트·iOS/Android 개발 빌드 재현 |
| 2 | 초대·로그인·블록 문서·revision·로컬 저장 | 권한 차단, fixture 이미지의 삽입·이동·재실행 후 순서와 초안 복구 검증 |
| 3 | 큐·worker·생성 후보·검색엔진 이미지 선택 | 실제 후보 선택·파일 준비, 앱/worker 중단 후 회복, 사용자 수정·이미지 위치 보존 |
| 4 | 실제 대상 플랫폼 발행 한 경로 | 이미지 포함 발행·URL 확인·중복/응답 유실 처리 |
| 5 | 3명 네이티브 앱 검증 | 반복 사용 시간·품질·키보드·복구 증거 |
| 6 | 스토어/결제 조건, production 후보 | 정확한 artifact 검증·심사·초대·복구 준비 |

외부 발행 경로 조사는 1번과 병행해 일정의 가장 앞에서 시작한다. 경로가 없는 상태를 마지막 주에 발견하지 않도록 한다. 위 순서는 작업 의존성이고 보장된 개발 기간이나 심사 소요 시간이 아니다.

---

[문서 인덱스](README.md)

# 블로그 메이커 — 스택과 설계 결정

2026-10-01 · 제품 구현 기준 · 앱·클라우드 진행 상태는 저장소 README를 따른다

[기획 원문](https://app.notion.com/p/hodoopapa/3e54aefb7a50802ba74fd586eb243e92)의 모바일 앱, 성능, 글감 추천, 본문 생성·검토, 이미지 1~2장 선택, 발행, 레퍼럴 고객 50명 요구를 유지한다. 사용자의 후속 결정에 따라 초기 3명 프로토타입도 네이티브 앱으로 검증한다. 고객용 성과 대시보드는 제외한다. 이 문서는 앞선 스택 후보 검토를 대체한다.

기본 조건은 한국 고객의 개인 소유 iPhone·Android, 소규모 개발팀, 기존 시스템이 없는 신규 서비스다. 고객의 실제 국가·기기가 다르면 배포 경로를 다시 확인한다. 사용자가 사용성을 이유로 네이티브 앱을 확정했다. PWA·Expo Web·사용자용 웹앱은 범위에서 제외한다.

## 선정 결과

| 영역 | 선택 | 이유와 경계 |
| --- | --- | --- |
| 앱·빌드 기반 | Expo + React Native + TypeScript — 사용자 확정 | iOS·Android 네이티브 UI와 공통 도메인 로직, Expo development build와 EAS 빌드 체계 |
| 앱 구조 | FSD, Expo Router 어댑터 분리 | 화면·사용자 기능·도메인의 의존 방향과 public API를 명시. [프로젝트 구조](react-native-fsd.md)를 정본으로 사용 |
| 내비게이션 | Expo Router | 공통 화면 이동, 딥링크, 플랫폼별 화면 분리 |
| 전환·편집 모션 | Native stack + React Native Reanimated | 화면 왕복, 이미지 삽입·이동·삭제·교체의 자연스러운 전환과 입력 보존 |
| 서버 상태 | TanStack Query | 조회 캐시, 재접속 조회, 작업 상태 polling |
| 입력 상태 | React 로컬 상태 + 초안 저장 계층 | 서버 재조회가 입력 중인 문장을 덮지 않도록 분리 |
| 기기 저장 | expo-sqlite | 두 OS의 재진입·오프라인 초안 복구 |
| 이미지 검색·선택 | AI 기반 이미지 추천 API 계약 + expo-image | 이미지 적합성·추천 순서는 API 책임, 앱은 선택·배치·편집·복구 담당 |
| API 계약 | REST + OpenAPI, 런타임 스키마 검증 | 앱과 서버의 독립 개발 및 실제 응답 검사 |
| 백엔드 | Node.js LTS + Fastify + TypeScript | 생성 요청 접수, 권한 확인, 문서·발행 API를 작은 서버로 유지 |
| 인증·데이터·이미지 | Supabase Auth + PostgreSQL + Storage | 초대 사용자 인증과 운영 데이터 관리 통합 |
| 인증 메일 | Resend SMTP → Supabase Auth | 외부 고객의 초대·OTP 발송, 발신 도메인 인증 |
| 오래 걸리는 작업 | Supabase Queues(pgmq) + Node worker | 앱 종료와 HTTP 연결 종료에서 독립된 생성·발행 |
| 서버 실행 | Render Web Service + Background Worker | 같은 코드베이스의 API와 worker를 별도 프로세스로 실행 |
| 앱 빌드·제출 | EAS Build + EAS Submit | 개발/검증/스토어 빌드 구분과 서명 관리 |
| JS 업데이트 | EAS Update, 첫 출시 뒤 복구 검증 후 활성화 | 네이티브 변경은 새 바이너리, OTA는 호환되는 JS·에셋만 |
| CI | GitHub Actions | PR 검사와 명시적인 배포 실행. 병합과 고객 공개 분리 |
| 코드 품질 | Biome | 포맷·lint·import 정리의 단일 도구. 타입 검사와 행동 테스트는 별도 검증 |
| Git 흐름 | TBD, main + 단기 Epic/phase PR | 단계 → 동일 Epic → main으로 작은 변경을 자주 통합. 번들·릴리즈 브랜치 없음 |
| 테스트 | Jest/jest-expo + Maestro + 실기기 검증 | 로직·API 계약·컴포넌트·네이티브 핵심 흐름 검증 |

Expo의 React·React Native 버전은 선택한 안정 SDK 조합을 따른다. 구현 시작 시 Node·pnpm·Expo·EAS CLI 버전을 고정하고 lockfile을 커밋한다. 문서의 `latest` 링크를 운영에서 매번 최신 의존성을 설치하라는 뜻으로 사용하지 않는다. pnpm workspace만 사용하고 초기에는 Turborepo, 마이크로서비스, 별도 Redis를 추가하지 않는다.

2026-10-01 사용자 결정으로 Expo 앱·빌드와 FSD 구조를 확정했다. Node와 pnpm은 이미 루트 설정에 고정되어 있다. 앱 scaffold 단계에서 Expo SDK와 호환 패키지를 확정하고, [Expo MCP](expo-mcp.md)는 개발자 도구로 연결한다. 이번 결정과 문서 작성은 앱 생성·EAS 프로젝트 개설·빌드 실행을 의미하지 않는다.

[Expo Router](https://docs.expo.dev/router/introduction/), [Expo monorepo](https://docs.expo.dev/guides/monorepos/), [Fastify](https://fastify.dev/docs/latest/), [Supabase Queues](https://supabase.com/docs/guides/queues), [Render worker](https://render.com/docs/background-workers).

이 서버 스택은 새 백엔드를 함께 구축할 경우의 기준안이다. 별도 백엔드 담당자가 이미 사용하는 스택이 있다면 앱은 REST 계약을 유지하고 서버 구현을 수용한다. 앱 개발자가 서버 구현 언어까지 강제하는 경계는 두지 않는다.

Expo를 선택하는 근거는 두 OS의 네이티브 UI를 React Native로 구현하고 TypeScript 도메인 로직·빌드·배포 체계를 공유할 수 있다는 점이다. 웹 코드 재사용은 선정 이유에서 제외한다. Flutter도 가능한 대안이지만 현재 서버·계약과 다른 언어를 추가할 필요성이 확인되지 않았고, Swift·Kotlin을 각각 구현하면 두 코드베이스를 유지해야 한다. OS별 키보드·뒤로가기·권한·화면 전환은 실제 플랫폼 동작에 맞게 구현한다. 성능과 사용성은 실기기로 검증한다.

제품 화면은 React Native의 네이티브 컴포넌트와 내비게이션으로 구성한다. 전체 화면을 웹사이트 WebView로 감싸는 구조는 채택하지 않는다. 한국어 입력 중 커서·선택 영역 유지, 키보드와 하단 버튼의 간섭 방지, 사진 선택 후 편집 위치 복귀, 앱 전환 후 초안 복구를 공통 완료 조건으로 둔다.

사용자의 추가 요구에 따라 유려한 화면 전환과 이미지 편집 모션을 필수 완료 조건으로 둔다. 배치 변화는 Reanimated로 표현하고 문서 저장은 모션 완료와 독립적으로 처리한다. 키보드·스크롤·연속 조작·동작 줄이기 설정까지 검증한다. [네이티브 모션 명세](native-motion.md).

## 배포 결정

초기 3명은 iOS 무료 TestFlight 외부 테스트 / Android Google Play internal test로 네이티브 앱을 검증한다. 테스트 앱은 staging 서버에 연결하며 기획·품질 검증 비용을 고객에게 청구하는 상용 채널로 사용하지 않는다. 정식 네이티브 제품은 iOS Unlisted App Store, Android Google Play production + 서버 초대 제한으로 제공한다. Unlisted 승인은 보장하지 않으며, 승인되지 않으면 일반 App Store + 동일한 초대 제한으로 배포한다. 검색 노출 여부와 서비스 이용 권한을 구분한다.

배포 경로는 설치와 업데이트의 사용성을 기준으로 정한다. 개발팀의 iOS Ad Hoc와 Android APK 직접 설치는 내부 검증에 한정하고 고객에게는 마켓의 설치·업데이트 경로를 제공한다. 50명 권한은 서버에서 관리한다. [네이티브 배포 방식 비교](distribution.md)에 조건과 운영 부담을 정리했다.

## 사용자 흐름과 저장 형식

초대 수락 → 직군·말투 설정 → 글감 선택 → 생성 결과 검토 → 문단 수정/재생성 → 이미지 1~2장 선택·배치 → 최종 승인 → 발행 상태 확인으로 고정한다. 초기 편집기는 제목과 문단 입력, 문단 사이 이미지 삽입·이동·교체를 제공한다. 자유 배치형 편집기와 실시간 공동 편집은 필요성이 확인될 때 추가한다.

문서는 `schemaVersion`, `revision`, 제목, 안정적인 ID를 가진 문단·이미지가 섞인 `blocks` 배열로 저장한다. 배열 순서가 실제 본문 순서이며 이미지 블록은 `mediaId`를 참조한다. 자산에는 공급원, 원문 URL, 가능한 작가·이용 조건 정보와 선택 시각을 보관한다. 파일 bytes는 Storage, 문서는 PostgreSQL JSONB와 기기의 SQLite에 저장한다. 미리보기와 외부 플랫폼 출력은 같은 블록 문서에서 생성한다. [문서 모델과 위치 편집](document-model-and-image-placement.md).

텍스트 autosave와 이미지 삽입·이동·교체를 문서별 변경 큐에서 직렬화한다. 이미지 선택 시 준비 중인 자산을 문서에 먼저 참조하고, worker는 파일의 준비 상태만 갱신한다. 늦게 완료된 다운로드가 사용자의 이미지 선택이나 위치를 바꾸지 않는다. 발행은 참조 자산이 준비된 승인 revision과 불변 파일을 고정해 수행한다.

재생성 결과는 후보 revision으로 보관하고 사용자 적용으로 본문을 변경한다. 발행 요청은 승인한 revision을 고정한다. 사용자가 수정하면 이전 승인을 그대로 새 내용에 적용하지 않는다. 동시 수정은 revision 충돌로 반환하고 로컬 수정본을 보존한다.

## 50명 제한의 구현

배포 링크의 비밀 여부와 무관하게 서버에서 제한한다. 인증된 사용자라도 활성 membership이 없으면 문서·생성·발행 기능에 접근할 수 없다. 고객 좌석과 운영자·심사·테스트 계정을 구분한다.

- 공개 회원가입을 닫고 운영자가 초대를 발급한다. 이메일 OTP로 로그인하며 토큰을 검증한다.
- `invited → active → suspended/revoked` 상태를 관리한다. 초대 토큰은 만료·단회 사용을 지원한다.
- 활성 고객과 유효한 예약 초대의 합이 50을 넘지 않게 좌석 예약을 DB 트랜잭션에서 직렬화한다. 단순한 `count < 50` 후 삽입으로 경쟁 조건을 만들지 않는다.
- API는 모든 요청에서 membership과 문서 소유자를 검사한다. 대기 중 발행 작업도 실행 직전에 현재 권한을 다시 확인한다.
- 로그아웃·계정 전환 시 로컬 초안과 인증 상태를 계정 단위로 분리한다. 계정 정지 시 앱 재설치 없이 서버 작업을 차단한다.

Supabase의 이메일 OTP 기능과 별개로 초대·좌석 규칙은 우리 도메인 규칙이다. [이메일 OTP](https://supabase.com/docs/guides/auth/auth-email-passwordless).

외부 고객을 초대하기 전 Resend 발신 도메인과 custom SMTP를 연결하고 실제 수신을 검증한다. Supabase 기본 SMTP는 프로젝트 팀 주소 중심의 테스트 용도이므로 3명 외부 파일럿도 기본 메일러만으로 진행하지 않는다. [Custom SMTP 요건](https://supabase.com/docs/guides/auth/auth-smtp).

## 서버와 작업의 경계

```mermaid
flowchart LR
    A[iOS · Android 앱] --> B[Fastify API]
    A --> H[Supabase Auth]
    B --> C[(문서 · revision · membership)]
    B --> Q[(영속 작업 큐)]
    Q --> W[Node worker]
    W --> AI[AI 공급자]
    W --> I[이미지 공급자]
    W --> P[발행 플랫폼]
    W --> C
    B --> S[이미지 Storage]
```

API는 요청 검증과 권한 확인 후 작업 레코드와 큐 메시지를 한 DB 트랜잭션에서 생성하고 job ID를 반환한다. 큐는 로그가 남는 durable 종류를 사용한다. worker는 lease/visibility timeout을 가진 메시지를 처리하고 완료 상태 저장 뒤 ack한다. 작업 중 lease 연장, 재시도 횟수 제한, 실패 보관, 종료 신호 처리까지 구현한다. 전달 직후 삭제하는 방식으로 긴 작업을 처리하지 않는다. [큐의 내구성과 종류](https://supabase.com/docs/guides/queues/quickstart).

내부 요청 키의 unique 제약으로 중복 탭을 제거한다. 외부 발행 성공 후 응답이 유실되면 `outcome_unknown`으로 두고 플랫폼 조회 또는 운영자 확인 전까지 재발행하지 않는다. 큐의 전달 보장은 외부 게시물의 정확히 한 번 생성을 보장하지 않는다.

인증 토큰을 검증한 API가 사용자 범위의 문서 접근을 실행하고, DB RLS를 추가 방어로 적용한다. 관리자/worker의 service-role은 RLS를 우회할 수 있으므로 앱에 배포하지 않으며 별도 소유자·작업 권한 검사를 한다. 로그에는 문서 원문·인증 토큰을 기본 수집하지 않는다. 공급자 키와 블로그 발행 자격 증명은 서버에서 관리한다.

## 성능과 복구를 위해 지키는 것

목표는 선택·수정·승인이 빠르고 초안이 남는 것이다. 초기 목표는 캐시된 초안의 조작 가능 시점 p95 1초, 일반 입력·선택 반응 p95 100ms로 제안한다. 실제 고객 기기를 정해 release 빌드로 측정하고, 소수 테스트 결과를 상용 신뢰성 수치로 과장하지 않는다. [React Native 성능 측정](https://reactnative.dev/docs/performance).

화면은 필요한 문단·썸네일만 렌더링하고 큰 이미지는 업로드 전에 제한한다. AI 생성과 발행은 기기의 백그라운드 실행에 의존하지 않는다. 포그라운드에서는 상태를 조회하고 재진입 시 다시 동기화한다. [모바일 백그라운드 제약](https://docs.expo.dev/versions/latest/sdk/background-task/).

초안은 기기에 저장한 상태와 서버에 저장한 상태를 별도로 표시한다. 서버 저장 전 기기 삭제/분실까지 복구 가능하다고 약속하지 않는다. 두 OS 모두 expo-sqlite를 사용하고 저장 확인·동기화 완료 상태를 구분한다. [Expo SQLite](https://docs.expo.dev/versions/latest/sdk/sqlite/).

## 기획을 바꾸지 않고 남겨야 할 외부 의존성

- 발행 대상이 네이버라면 종료된 공개 글쓰기 API를 사용할 수 없다. 허용된 실제 발행 경로를 먼저 실증한다. 복사·공유를 자동 발행 완료로 표시하지 않는다. WordPress에서의 성공도 네이버 발행 검증을 대체하지 않는다. [네이버 종료 공지](https://developers.naver.com/notice/article/7527), [공유 방식](https://developers.naver.com/docs/share/share/).
- 이미지는 생성하지 않고 AI 기반 추천 API에서 검색된 기존 이미지 후보를 받는다. 사용자 결정에 따라 적합성 판단과 추천 순서는 API 측 책임으로 둔다. 실제 API와 응답 계약은 확인이 필요하며, SerpAPI/Brave는 API 내부의 검색 공급원 후보로 남긴다. 이들의 검색 결과만으로 AI 적합성 판정이 구현됐다고 보지 않는다. 최종 선택·배치·저장은 앱이 담당한다. [이미지 검색과 제안 설계](image-search-and-recommendation.md).
- 모델은 동일한 직군별 평가 세트로 번역투·사실성·수정 시간·비용을 비교해 정한다. API 제공자 교체가 앱 배포를 요구하지 않도록 서버에 둔다.
- 구독의 구매 경로는 판매 국가와 실제 상품 구성을 정한 뒤 마켓 정책에 맞춰 구현한다. 초대 50명이라는 이유로 결제 예외를 전제하지 않는다. 미결제 파일럿과 유료 출시를 구분하며, 결제 정책 확인은 유료 출시의 필수 조건이다. [Apple 결제 정책](https://developer.apple.com/app-store/review/guidelines/#payments), [Google 결제 정책 설명](https://support.google.com/googleplay/android-developer/answer/10281818?hl=en-EN).

프레임워크·저장·작업 처리·배포 체계는 위와 같이 선정한다. 발행 연동·모델·구매 흐름은 실제 외부 조건을 확인해 넣는 접점이며, 이를 이유로 앱 기본 설계를 다시 열어두지는 않는다.

개발과 배포의 구체적인 실행 순서는 [개발·배포 운영 절차](development-release.md)를 따른다.

---

[문서 인덱스](README.md)

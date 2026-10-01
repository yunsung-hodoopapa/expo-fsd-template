# Expo 앱의 FSD 구조

2026-10-01 · Expo와 FSD 사용자 결정에 따른 앱 구조 기준 · 앱 구현 전

블로그 메이커의 네이티브 앱은 **Expo Router + FSD**로 구성한다. 첫 구현은 문서 편집·이미지 검색·미리보기 세 화면에 집중한다. 라우트, 사용자 행동, 문서 규칙, 기기·네트워크 접근을 구분해 작은 앱에서도 실제 변경 경계를 학습한다. 이 문서는 만들 구조의 기준이며, 아래 모듈이나 검사가 이미 구현됐다는 의미는 아니다.

제품 동작은 [기술 결정](technical-decisions.md), [문서 모델](document-model-and-image-placement.md), [이미지 추천 API 경계](image-search-and-recommendation.md), [네이티브 모션](native-motion.md)을 유지한다. 앱은 API의 이미지 추천 순서를 표시하고 선택·편집·복구를 담당한다. 이미지의 적합성을 앱에서 다시 판정하거나 검색 공급자를 새로 결정하지 않는다.

## 결정과 선택 이유

| 항목 | 결정 | 얻는 점과 비용 |
| --- | --- | --- |
| 앱 위치 | 기존 계획의 `apps/client` 유지 | 문서·빌드 경로를 일관되게 유지 |
| 라우트 | `src/app`에 Expo 라우트·layout만 둠 | Expo 기본 규칙을 따름. 실제 화면과 연결하는 얇은 파일이 추가됨 |
| FSD App | `src/application`로 이름 변경 | Router의 `app`과 충돌하지 않음. 학습 시 FSD App에 해당한다는 설명이 필요 |
| FSD Pages | 표준 이름인 `src/pages` 유지 | 공식 FSD 문서와 대응하기 쉬움. 네이티브 화면도 이 레이어에 둠 |
| 초기 레이어 | App, Pages, Features, Entities, Shared | 문서·이미지 편집에 필요한 경계만 사용. Widgets는 실제 재사용이 생기면 추가 |
| 사용자 행동 | `edit-document`, `choose-image` 두 feature로 시작 | 편집 순서와 후보 검색을 분리하되 삽입·삭제 버튼마다 slice를 늘리지 않음 |
| 공유 패키지 | 초기 `packages/domain`·`packages/contracts` 생성 보류 | 아직 소비자가 하나인 코드를 패키지로 분리하지 않음. 실제 서버와 공유할 때 추출 비용은 남음 |
| 코드 검사 | Biome + dependency-cruiser | 같은 `pnpm verify`에서 포맷·lint와 FSD 의존성 검사를 실행. ESLint는 도입하지 않음 |

FSD는 모든 레이어를 처음부터 만들도록 요구하지 않는다. 같은 레이어의 slice를 독립시키고 아래 레이어에만 의존하는 구조를 적용한다. 공식 Pages의 개념에는 네이티브 화면도 포함되므로 `screens`로 바꿔야 할 기술적 이유는 없다. 위 이름 선택과 구체적인 모듈 분해는 이 앱의 결정이다. [FSD Layers](https://feature-sliced.design/docs/reference/layers)

## Expo Router와 FSD App의 이름 충돌

Expo Router는 `app` 또는 `src/app`을 라우트 디렉터리로 사용한다. 둘 다 있으면 `src/app`을 사용하며, custom root 설정은 공식 문서에서 권장하지 않는다. 따라서 루트 `app/`을 라우트로 쓰면서 `src/app/providers`를 FSD 코드로 쓰는 구조도 선택하지 않는다. [Expo src directory](https://docs.expo.dev/router/reference/src-directory/)

이 프로젝트에서 `src/app`은 FSD App의 **프레임워크 진입 부분**, `src/application`은 FSD App의 **provider·초기화 부분**이다. 서로 다른 두 아키텍처 레이어를 추가하는 것이 아니다. 하위 레이어는 어느 쪽도 import하지 않는다. Provider 구현을 `src/app/providers.tsx`에 두면 일반 모듈이 라우트로 해석될 수 있으므로 `src/application/providers`에 둔다.

루트 `_layout.tsx`는 앱 초기화와 provider를 연결하기에 적합한 지점이다. 여기서는 provider 구현을 가져와 native stack을 감싸는 정도로 유지한다. [Expo navigation layouts](https://docs.expo.dev/router/basics/navigation-layouts/)

## 초기 디렉터리

아래는 첫 편집 POC에 필요한 배치다. 폴더 안에 실제 코드가 생길 때 생성하며 빈 `api`, `model`, `ui` 세트를 미리 만들지 않는다.

```text
apps/client/
  app.config.ts
  package.json
  tsconfig.json
  src/
    app/                              # Expo 라우트와 layout 전용
      _layout.tsx
      index.tsx
      drafts/[draftId]/
        _layout.tsx
        index.tsx                     # 편집 화면 연결
        images.tsx                    # 후보 검색 화면 연결
        preview.tsx                   # 미리보기 화면 연결
    application/                      # FSD App
      providers/
      bootstrap/
    pages/
      editor/
        ui/
        model/
        index.ts
      image-search/
        ui/
        model/
        index.ts
      preview/
        ui/
        index.ts
    features/
      edit-document/
        model/
        api/
        ui/
        index.ts
      choose-image/
        model/
        api/
        ui/
        index.ts
    entities/
      document/
        model/
        ui/
        index.ts
      media/
        model/
        ui/
        index.ts
    shared/
      api/
      storage/
      ui/
      config/
      lib/motion/
  __tests__/                          # Router 통합 테스트·통합 fixture
```

`src/app`의 파일은 URL 파라미터 확인, navigation callback 연결, 화면 선택, route option을 담당한다. 본문 편집 규칙이나 HTTP 요청은 여기에 쓰지 않는다. 파라미터에 전체 원고·후보 배열·이미지 bytes를 실어 나르지 않고 `draftId` 등 작은 식별자를 전달한다.

한 문서의 editor·images·preview를 감싸는 `drafts/[draftId]/_layout.tsx`에서 문서 세션 provider를 연결한다. 세션은 이미지 검색 왕복 동안 유지하며, 계정 또는 문서가 바뀔 때만 수명을 바꾼다. revision이나 media 상태 변화로 provider·TextInput을 재마운트하지 않는다. 프로세스 종료 복구는 provider 유지가 아니라 SQLite 저장으로 해결한다.

`pages/editor`의 입력·선택 영역·복귀 스크롤처럼 편집 화면에만 필요한 상태는 해당 page에 둔다. 세 화면이 함께 사용하는 문서와 미저장 변경 큐는 `features/edit-document`에 둔다. 검색 화면에도 같은 편집 세션을 연결해 별도 본문 사본이 생기지 않게 한다.

## import와 public API 규칙

```text
app + application (FSD App)
        ↓
      pages
        ↓
     features
        ↓
     entities
        ↓
      shared
```

위에서 아래로 건너뛰는 import는 허용한다. 예를 들어 page가 entity나 shared UI를 직접 사용하는 것은 가능하다. 같은 slice 내부에서는 상대 경로를 쓰며, 다른 slice에서는 `@/features/edit-document`처럼 공개 진입점만 사용한다. `@/*`는 앱의 `src/*`를 가리킨다.

다음 규칙을 초기부터 지킨다.

- `pages/editor`와 `pages/image-search`는 서로 import하지 않는다. 함께 필요한 행동은 feature의 public API로 사용한다.
- `features/choose-image`는 `features/edit-document`를 import하지 않는다. 이미지 선택과 문서 변경을 연결하는 책임은 `pages/image-search`에 있다.
- `entities/document`와 `entities/media`는 서로 import하지 않는다. 문서는 불투명한 `mediaId`를 저장하고 상위 레이어가 실제 자산을 결합한다. 초기에는 `@x` 예외가 필요하지 않다.
- `shared`에는 문서·이미지 개수·revision·고객 좌석 같은 제품 규칙을 넣지 않는다.
- slice 바깥에서 `@/features/edit-document/model/...` 같은 내부 경로로 들어가지 않는다. `import type`도 같은 경계를 적용한다.

각 slice의 `index.ts`는 필요한 타입·함수·컴포넌트만 명시적으로 export한다. slice 내부 파일은 자기 `index.ts`를 거쳐 서로를 참조하지 않는다. `features/index.ts`나 전체 `shared`를 모은 거대한 barrel은 만들지 않는다. Shared에서는 `@/shared/api`, `@/shared/ui/button`, `@/shared/lib/motion`처럼 작은 진입점을 사용한다. [FSD slices/segments](https://feature-sliced.design/docs/reference/slices-segments), [FSD public API](https://feature-sliced.design/docs/reference/public-api)

App과 Shared는 사업 영역별 slice가 없는 예외 레이어다. 이 예외가 다른 레이어의 교차 import를 허용하는 뜻은 아니다. `application/providers`에서 하위 feature의 provider를 조립할 수 있지만 page가 이 조립 모듈을 역으로 가져오면 안 된다.

## 문서·이미지·모션을 어디에 두는가

| 대상 | 위치 | 책임 |
| --- | --- | --- |
| 블록 문서와 순수 편집 | `entities/document/model` | schemaVersion, revision, 안정적인 block ID, ordered blocks, 삽입·이동·교체·삭제 규칙, 개수 제한, 불변 snapshot |
| 자산 모델 | `entities/media/model` | media ID, preparing/ready/failed, 출처, 파일 식별 정보. 문서 순서는 변경하지 않음 |
| 문서 표시 | `entities/document/ui` | 동일한 블록을 순서대로 표현. 자산 표시 정보는 props/slot으로 받아 다른 entity를 직접 import하지 않음 |
| 자산 표시 | `entities/media/ui` | expo-image를 통한 표시, 비율 확보, 준비/실패 상태, 이미지 내용 crossfade |
| 편집 세션 | `features/edit-document/model` | 현재 원고·미저장 변경, 문서별 직렬 큐, 오래된 완료 처리, 복구·충돌 상태, 편집 명령 |
| 편집 저장과 파일 준비 | `features/edit-document/api` | SQLite 문서·자산 예약 트랜잭션, 기기 파일 준비, 실제 API 연결 시 편집 요청과 응답 검사 |
| 이미지 후보 선택 | `features/choose-image` | 검색 입력, AI 추천 API 호출·응답 검증, 요청 ID/revision 연결, 후보 순서 유지, 선택 이벤트 |
| 화면 조립 | `pages/*` | 제목·본문·후보·저장 상태 조합, feature 간 연결, 취소·복귀·오류 행동 |
| 앱 초기화 | `application/providers`, `application/bootstrap` | QueryClient·저장소 수명, 계정 범위 정리, 문서 세션 연결, fixture/실제 어댑터 선택 |
| 기초 접근 수단 | `shared/api`, `shared/storage` | HTTP·오류 전달, SQLite 연결/transaction·파일 I/O. 도메인 테이블과 편집 규칙은 소유하지 않음 |
| 공통 모션 설정 | `shared/lib/motion` | duration·easing·동작 줄이기 처리. 문서 상태나 저장 성공 조건은 갖지 않음 |

SQLite의 `drafts`·`media_assets`를 함께 바꾸는 POC 트랜잭션은 두 entity를 조합하는 `features/edit-document/api`가 소유한다. `shared/storage`에 업무 SQL을 모으거나 entity끼리 서로의 저장소를 import해 트랜잭션을 흉내 내지 않는다. 원격 제품 단계에서는 이 원자성을 서버가 책임지며 앱의 큐와 로컬 복구 상태는 계속 유지한다.

HTTP 응답, SQLite JSON, 복구 파일을 `unknown`에서 검사한다. 공통 HTTP client는 전송 성공을 다루고, 도메인 응답 검증은 그 응답을 사용하는 slice에 둔다. API 필드가 없거나 잘못됐을 때 타입 단언·가짜 기본값으로 정상 문서를 만들지 않는다.

초기 `features/choose-image`는 공통 `ImageCandidate` 계약으로 fixture와 실제 추천 API를 교체할 수 있게 한다. 공급자 키·검색엔진 adapter·적합성 판정 모델은 모바일에 포함하지 않는다. 후보 순서는 API를 따르며, 선택 시 candidate ID를 편집 명령으로 넘긴다. signed URL·기기 URI·candidate ID를 최종 문서의 영구 media ID로 혼용하지 않는다.

이미지 선택 시 `pages/image-search`가 선택 이벤트를 받아 `edit-document`의 명령을 호출한다. 명령은 같은 문서 큐에서 자산 예약과 블록 참조를 저장한다. 늦게 끝나는 파일 준비는 해당 media의 상태만 바꾸며, 현재 블록의 위치나 선택을 다시 쓰지 않는다. A 다음에 B를 선택했으면 A의 완료 순서와 무관하게 B가 남아야 한다.

화면 전환은 Expo Router stack이 처리한다. 이미지 삽입·이동·삭제의 layout transition은 편집 UI, 교체 crossfade는 자산 UI에 둔다. 공통 설정만 Shared에서 가져온다. 문서 규칙과 저장 큐에는 Reanimated를 import하지 않으며, animation 완료 callback에서 문서를 확정하지 않는다. [기존 모션 수용 조건](native-motion.md)을 구현 위치만 나누어 적용한다.

## 첫 구현에서 만들 것과 미룰 것

첫 변경은 Expo 앱의 실행과 세 route 연결, FSD public API, 최소 provider를 만든다. 이어 문서·자산 모델과 로컬 저장, 문서 편집 feature, 후보 선택 feature를 차례로 붙여 한 흐름을 완성한다. 기술 검증용 빈 화면만으로 편집 POC가 완료됐다고 표시하지 않는다.

초기에는 별도 Widgets, process layer, 전역 `utils/hooks/types`, 범용 command bus, 모든 버튼마다의 feature slice를 만들지 않는다. 한 화면에서만 쓰는 작은 UI는 page 안에 둔다. 여러 화면이 동일한 문서 편집·이미지 선택을 쓰는 지점 때문에 위 두 feature를 분리한다. FSD의 얇은 route·실제 page 분리와 점진적인 추출 원칙을 적용한 선택이다. [FSD migration guide](https://feature-sliced.design/docs/guides/migration/from-custom)

기존 POC·개발 절차의 `packages/domain`, `packages/contracts`는 예정 경로였으며 현재 코드가 아니다. 초기 앱에서는 순수 규칙을 `entities/document/model`, 해당 응답 스키마를 소유 slice에 둔다. API 서버가 실제로 같은 스키마를 사용하면 `packages/contracts`로 정본을 옮기고 앱은 그 export를 사용한다. 동일한 편집 규칙을 서버에서도 실행해야 할 때 `packages/domain` 추출을 검토한다. 같은 타입·규칙을 앱과 패키지 양쪽에 복제하지 않는다.

서버·worker에는 모바일 FSD 레이어를 강제하지 않는다. 앱의 FSD `shared`와 저장소 공용 `packages`는 같은 뜻이 아니다. 실제 호출 경로가 필요한 시점에 `apps/server`를 추가하며, fixture로 앱을 실행하기 위해 빈 서버와 공유 패키지를 선행 생성하지 않는다.

## 테스트와 경계 검사

| 검사 | 위치·수단 | 확인할 행동 |
| --- | --- | --- |
| 순수 규칙 | 모델 옆 테스트, Jest | block ID·순서·이미지 개수·snapshot 불변·대상 없는 anchor 거절 |
| 저장·경합 | 편집 feature 테스트 | 직렬 큐, A/B 역전 완료, 준비 중 이동·삭제, 실패 복원, SQLite round trip |
| API 계약 | 후보 feature의 fixture 테스트 | 잘못된 응답, 선택 필드 누락, 오래된 요청·revision, API 순서 유지 |
| 화면 행동 | jest-expo + React Native Testing Library | 후보 선택·취소·실패 화면, 현재 편집본 보존 |
| 라우트 통합 | `apps/client/__tests__`, Expo Router testing-library | 문서→이미지→미리보기 이동과 동일 문서 세션 연결 |
| 네이티브 | Maestro + 실기기 기록 | 한국어 조합·커서·키보드·스크롤, 종료 복구, 동작 줄이기와 M1~M6 |

Jest에서 mock한 native 모듈로 SQLite·파일 시스템의 실제 지속성을 증명하지 않는다. 실제 저장·프로세스 종료·복구는 기기에서 검증한다. fixture API와 실제 추천 API의 증거도 분리한다.

Router 테스트는 `src/app` 안에 두지 않는다. Expo는 그 디렉터리의 파일을 route/layout으로 다룬다. [Expo Router testing](https://docs.expo.dev/router/reference/testing/)

Biome의 포맷·lint와 dependency-cruiser의 아키텍처 검사를 `pnpm verify`에 연결한다. 검사 대상은 상향 의존, 같은 레이어의 다른 slice import, public API 우회, 순환, 미해결 경로와 지원 구조 밖 소스다. alias·상대 경로·`import type`·re-export와 플랫폼별 파일도 같은 기준으로 검사한다. 계산식 모듈 경로는 정적으로 판정할 수 없어 거절한다.

정상·위반 fixture로 정책을 회귀 검증하며 현재 앱 소스가 없다는 상태를 구분해 출력한다. 첫 앱 PR에서 필수 소스 검사로 전환한다. 라우트의 테스트·provider 보조 파일은 검사하지만 화면 코드의 업무 의미까지 자동 판정하지 않는다. 구현·명령·범위와 한계는 [FSD 의존성 자동 검증](architecture-validation.md)을 따른다.

## 아직 열려 있는 결정

| 항목 | 현재 기준 | 결정 시점 |
| --- | --- | --- |
| 정확한 Expo SDK와 호환 의존성 버전 | 안정 SDK 조합을 선택·고정 | 앱 생성 전 |
| 실제 AI 추천 API의 DTO와 오류 계약 | 같은 앱 경계의 fixture로 선행 개발 | 실제 연동 전 |
| 원격 저장·로그인 연결 | 당일 POC는 SQLite와 기기 파일 | 고객 파일럿 준비 단계 |
| 추가 widget·공유 패키지 | 사용처와 독립성이 확인될 때 추출 | 실제 두 번째 소비자 발생 시 |

레이어 배치·import 방향·공개 진입점과 문서/추천 API/모션의 책임은 이 문서를 기준으로 고정한다. 열린 항목은 해당 접점의 구체화이며, 앱 전체 폴더 구조를 계속 다시 고르는 조건으로 두지 않는다.

---

[문서 인덱스](README.md)

# FSD 의존성 자동 검증

2026-10-01 · 앱 구현 전 검증 인프라

[FSD 구조](react-native-fsd.md)를 코드의 의존 그래프에 적용한다. Biome은 포맷·lint·import 정리를, dependency-cruiser는 파일 사이의 의존 관계 검증을 맡는다. 두 검사는 같은 `pnpm verify`에서 실행하므로 커밋·push·PR에서 같은 기준을 사용한다.

사용자가 공유한 [우아한형제들 글](https://techblog.woowahan.com/26835/)의 핵심인 ‘문서 규칙을 자동 검사로 실행한다’를 적용했다. 그 글의 Java ArchUnit이나 기존 부채 동결 설정을 그대로 가져오지는 않는다. 이 저장소는 신규 TypeScript 앱이므로 초기부터 위반을 거절하고, 위반 목록을 누적하는 예외 파일은 만들지 않는다.

## 선택한 도구

| 도구 | 책임 |
| --- | --- |
| Biome 2.5.15 | 포맷, 일반 lint, import 정리 |
| dependency-cruiser 18.5.0 | 실제 파일로 해석한 의존 그래프와 FSD 경계 검사 |
| TypeScript 6.0.3 parser | 지원 소스의 문법 오류, 정적으로 해석할 수 없는 모듈 경로 검사 |
| Node 내장 테스트 | 정상·위반 프로젝트 fixture로 검사기 자체의 회귀 방지 |

dependency-cruiser의 해당 버전은 Node 24를 지원하며 TypeScript 지원 범위는 7 미만이다. 그래서 검사 도구용 TypeScript는 6.0.3으로 고정했다. 앱 도입 시 Expo가 권장하는 TypeScript 버전과도 다시 맞춘다. [버전·지원 범위](https://github.com/sverweij/dependency-cruiser/blob/v18.5.0/package.json)

FSD의 App을 `src/app`과 `src/application`로 나눈 현재 결정을 경로 규칙으로 표현할 수 있어 dependency-cruiser를 선택했다. ESLint를 함께 설치하거나 별도의 모듈 경로 해석기를 직접 만들지 않는다. 타입을 지운 뒤 사라지는 의존도 포함하도록 `tsPreCompilationDeps`를 사용한다.

## 강제하는 규칙

| 규칙 | 허용 | 거절 |
| --- | --- | --- |
| 레이어 방향 | App → Pages → Features → Entities → Shared, 중간 생략 | 하위에서 상위 레이어 참조 |
| 같은 레이어의 slice | 같은 slice 안의 상대 경로 | Pages·Features·Entities의 다른 slice 참조 |
| 공개 진입점 | 다른 slice의 `index` 사용 | 다른 slice 내부 `model`, `ui` 직접 접근 |
| 자기 slice | 내부 파일끼리 직접 상대 참조 | 내부에서 자기 public barrel을 돌아 참조하거나 alias 사용 |
| 순환 | 단방향 그래프 | 같은 slice와 Shared 안의 순환, 타입 전용 순환 포함 |
| 경로 해석 | `@/*`, 실제 tsconfig의 별칭, 상대 경로 | 미해결 모듈·설정 누락을 외부 코드로 간주하고 통과 |
| 정적 모듈 경로 | 문자열 literal의 import·re-export·require | 실행 중 계산하는 import/require 경로 |
| 코드 배치 | 확정한 레이어와 slice 구조 | 전역 `utils`·레이어 전체 barrel·미도입 Widgets·src 밖 앱 코드 참조 |
| 라우트 배치 | Expo 화면·layout 파일 | 라우트 디렉터리의 테스트·provider 보조 파일 |

`app`과 `application`은 같은 최상위 App으로 다루며, Shared의 작은 모듈끼리 참조할 수 있다. 이 두 레이어에는 업무별 slice 격리를 적용하지 않는다.

외부 패키지는 경로를 해석하되 패키지 내부 전체를 FSD로 검사하지 않는다. 앱 루트 `assets`의 정적 이미지·폰트 참조는 허용한다. 지원 확장자·플랫폼을 추가하거나 공유 패키지를 도입할 때는 해당 경계와 fixture를 먼저 갱신한다. 소스 symlink로 검사 경로를 우회하지 않는다.

일반 import뿐 아니라 `import type`, type query, re-export, 문자열 literal dynamic import도 같은 경계로 검사한다. iOS·Android·native 파일과 범용 파일을 검사해 플랫폼별 구현에 숨은 위반을 놓치지 않게 한다. 규칙·검사 구현의 정본은 [검사 스크립트](../scripts/check-architecture.mjs)와 [아키텍처 검사 디렉터리](../scripts/architecture)다.

계산식 import는 dependency-cruiser의 정적 분석 범위 밖이므로 작은 parser 가드에서 거절한다. 동적 모듈 선택이 필요하면 literal import를 사용하는 명시적 매핑으로 작성한다. [dependency-cruiser FAQ](https://github.com/sverweij/dependency-cruiser/blob/v18.5.0/doc/faq.md)

## 실행과 앱 도입

```sh
pnpm test:architecture
pnpm check:architecture
pnpm verify
```

`test:architecture`는 실제 파일과 경로 설정을 가진 fixture를 만든 뒤 앱과 같은 정책으로 검사한다. 정상 그래프가 비어 있지 않은지, 위반이 기대한 규칙으로 실패했는지 함께 확인한다. parser 오류만 나도 통과하는 ‘실패하면 성공’ 테스트를 만들지 않는다.

현재는 앱 소스가 없어 [프로젝트 상태](../scripts/architecture/project-state.json)를 `pre-scaffold`로 둔다. 출력에서 **정책 fixture 검증과 실제 앱 미검사**를 구분한다. 폴더가 없다는 이유로 언제나 통과시키는 게이트는 아니다.

첫 Expo 앱 PR에서는 다음을 한 변경으로 수행한다.

1. `apps/client`를 생성하고 실제 `tsconfig.json`에 `@/*`를 `src/*`로 연결한다.
2. `scripts/architecture/project-state.json`의 `mode`를 `required`로 전환한다.
3. 정상 앱에 대해 실제 의존 검사를 통과시키고, 위반을 넣으면 `pnpm verify`가 실패하는지 확인한다.
4. Expo 타입 검사·빌드·기기 실행을 별도로 추가한다. 아키텍처 검사를 이들 검증으로 대체하지 않는다.

앱 폴더가 생겼는데 준비 모드에 남아 있으면 실패한다. 필수 검사로 전환한 뒤에는 소스 삭제·빈 소스·tsconfig 누락이 실패해야 한다. 앱 생성 후 준비 모드로 되돌려 검사 실패를 숨기지 않는다.

## 검사 범위와 변경 절차

정적 의존 검사는 코드 배치와 import 경계를 확인한다. 화면 파일 안에 업무 로직이 들어 있는지, public API의 의미가 적절한지까지 자동 판정하지 않는다. Expo Metro의 모든 런타임 동작, 타입 정확성, 실제 SQLite 저장, 한국어 입력과 모션은 별도 검증이다.

레이어·별칭·public API 예외가 필요하면 같은 PR에서 구조 문서와 정책을 변경하고 정상·거절 fixture를 추가한다. 앱 변경을 통과시키려고 디렉터리를 통째로 제외하거나 오류를 경고로 낮추지 않는다. 정책 변경 자체도 phase → Epic → main PR을 거친다.

로컬 훅과 GitHub `Quality` 작업이 같은 `pnpm verify`를 호출한다. 현재 비공개 저장소의 서버 보호 규칙은 요금제 제한으로 미적용이므로, CI 실패와 원격 병합 버튼 차단을 같은 상태로 보고하지 않는다. [Git 워크플로우](sot/GIT_WORKFLOW.md)

---

[문서 인덱스](README.md)

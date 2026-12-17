# Expo FSD Template

윤성 호두파파가 만든 iOS·Android용 React Native 템플릿이다. [앱](apps/client)은 Expo SDK 58과 Expo Router를 사용한다. 첫 화면은 [홈 페이지](apps/client/src/pages/home/ui/HomePage.tsx)에서 수정한다.

개발 환경은 Node.js `24.14.1`, pnpm `11.9.0`, TypeScript `6.0.3`, Biome `2.5.15`로 고정했다. 저장소를 clone한 뒤 아래 명령으로 설치와 검증을 진행한다. 설치 시 Husky 훅도 연결된다.

```sh
pnpm install --frozen-lockfile
pnpm verify
pnpm start
```

`pnpm start`로 개발 서버를 연 뒤 Expo Go로 접속한다. iOS 시뮬레이터는 `pnpm ios`, Android 에뮬레이터는 `pnpm android`로 바로 시작할 수 있다.

개발 빌드가 설치된 기기는 `pnpm dev:client`로 연결한다. `pnpm build:client`는 iOS·Android용 JS 번들과 에셋을 `apps/client/dist`에 생성한다. 네이티브 서명과 EAS Update 배포는 새 프로젝트에서 별도로 설정한다.

## 서버 없이 첫 요청 보내기

설치 후 저장소 루트에서 `pnpm demo:api`를 실행한다. [연습 코드](apps/client/examples/api.mts)가 내 컴퓨터에 임시 서버를 열고 할 일을 하나 저장한 뒤 목록을 읽는다. 아래 두 줄이 나오면 성공이다. 서버는 자동으로 종료되고 연습 데이터도 사라진다.

```text
저장한 할 일 → 산책하기
전체 할 일 → 장보기, 산책하기
```

연습 코드 아래쪽의 `산책하기`를 원하는 문구로 바꾸고 다시 실행해 보자. 따로 가입하거나 API 키를 발급받을 필요가 없다.

## 내 앱의 서버 연결하기

1. [환경 변수 예시](apps/client/.env.example)를 같은 폴더에 `.env`라는 이름으로 복사한다. 파일 위치는 `apps/client/.env`다.
2. `EXPO_PUBLIC_API_URL=` 뒤에 실제 서버 주소를 적고 앱을 새로고침한다. 예를 들어 주소가 `https://example.com/v1`이면 `/tasks` 요청은 `https://example.com/v1/tasks`로 간다. 휴대폰에서 `localhost`는 휴대폰 자체를 가리킨다. [앱에 공개되는 값](https://docs.expo.dev/guides/environment-variables/)이므로 비밀번호나 비밀 키는 넣지 않는다.
3. VS Code로 저장소 루트를 열고 빈 TypeScript 파일에서 `api-list`를 입력해 자동 완성을 선택한다. Tab 키로 요청 경로와 필드 이름을 바꾼다. 다른 편집기에서는 아래 코드를 사용한다.

```ts
import { z } from "zod";
import { fetcher } from "@/shared/api/fetcher";

const path = "/tasks";
const item = z.object({ title: z.string() });

export function getItems() {
  return fetcher(path, z.array(item));
}

export function addItem(value: string) {
  return fetcher(path, item, { method: "POST", json: { title: value } });
}
```

이 예시는 조회할 때 `[{"title":"장보기"}]`, 저장할 때 `{"title":"장보기"}`를 돌려주는 서버를 가정한다. 실제 응답이 다르면 `item`과 `z.array(item)`을 서버 형식에 맞춘다. [fetcher](apps/client/src/shared/api/fetcher.ts)는 Zod로 응답을 검사하고 TypeScript가 반환 타입을 추론한다.

| 문제가 생기면 | 먼저 확인할 것 |
| --- | --- |
| 서버 주소 오류 | `.env` 위치, 변수 이름, 주소 앞의 `https://` 또는 `http://` |
| HTTP 404 | 서버 기본 주소와 요청 경로가 중복되거나 빠지지 않았는지 |
| 응답 형식 오류 | 서버가 돌려준 JSON의 필드 이름과 타입, 배열 여부 |
| 응답 시간 초과 | 기기에서 서버에 접속할 수 있는지. 기본 대기 시간은 10초다. |

`fetcher`는 실패한 요청을 자동으로 다시 보내지 않는다. HTTP 오류는 `ApiError.status`로 구분한다. 내용이 없는 204 응답은 `z.undefined()`로 받는다. 상태 코드나 헤더를 직접 확인해야 할 때는 같은 파일의 `http.get(전체주소)`를 쓰고 `response.ok`를 확인한다.

## 기본 구성

- [앱 루트](apps/client/src/app/_layout.tsx)에서 Expo Router와 [공통 프로바이더](apps/client/src/application/providers/index.tsx)를 연결한다. TanStack Query, Overlay Kit, Gesture Handler를 바로 사용할 수 있다.
- 클라이언트 상태는 Zustand, HTTP 요청은 Ky, 데이터 검증은 Zod를 사용한다. 저장과 파일 처리를 위해 SecureStore, SQLite, FileSystem, Crypto를 포함한다.
- 이미지 표시·선택, WebView와 브리지, 외부 브라우저, Reanimated와 Worklets를 포함한다. 전체 목록은 [앱 패키지 설정](apps/client/package.json)에서 확인한다.

`pnpm verify`는 Biome, 앱 타입 검사, [첫 화면 라우팅 테스트](apps/client/__tests__/home.test.tsx), Git·FSD 정책 회귀 테스트, iOS·Android의 FSD 의존성 검사, 문서 링크·JSON 예제 검사를 실행한다. [Quality](.github/workflows/quality.yml)와 [PR route](.github/workflows/pr-route.yml)는 각각 코드 검증과 PR 경로를 검사한다.

작업 경로는 `main → {type}/{workId}/base → {type}/{workId}/{phase}`다. phase PR을 같은 Epic에 merge commit으로 병합한 뒤 Epic PR을 main에 squash merge한다. 변경은 phase에서만 커밋하며, 작업 트리가 깨끗한 현재 HEAD만 같은 이름의 원격 브랜치로 push한다.

문서는 [문서 인덱스](docs/README.md)에서 작업 유형별로 찾는다. 에이전트는 [공통 지침](AGENTS.md)을 읽고 필요한 정본만 선택한다. 설계 문서·날짜별 계획·현재 구현 상태를 구분하며, 인덱스의 링크를 전부 읽을 필요는 없다.

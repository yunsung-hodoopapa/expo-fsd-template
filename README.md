# Expo FSD Template

윤성 호두파파가 만든 iOS·Android용 React Native 템플릿이다. [앱](apps/client)은 Expo SDK 58과 Expo Router를 사용한다. 첫 화면은 [홈 페이지](apps/client/src/pages/home/ui/HomePage.tsx)에서 수정한다.

개발 환경은 Node.js `24.14.1`, pnpm `11.9.0`, Biome `2.5.15`로 고정했다. 저장소를 clone한 뒤 아래 명령으로 설치와 검증을 진행한다. 설치 시 Husky 훅도 연결된다.

```sh
pnpm install --frozen-lockfile
pnpm verify
pnpm start
```

`pnpm start`로 개발 서버를 연 뒤 Expo Go로 접속한다. iOS 시뮬레이터는 `pnpm ios`, Android 에뮬레이터는 `pnpm android`로 바로 시작할 수 있다.

개발 빌드가 설치된 기기는 `pnpm dev:client`로 연결한다. `pnpm build:client`는 iOS·Android용 JS 번들과 에셋을 `apps/client/dist`에 생성한다. 네이티브 서명과 EAS Update 배포는 새 프로젝트에서 별도로 설정한다.

## 기본 구성

- [앱 루트](apps/client/src/app/_layout.tsx)에서 Expo Router와 [공통 프로바이더](apps/client/src/application/providers/index.tsx)를 연결한다. TanStack Query, Overlay Kit, Gesture Handler를 바로 사용할 수 있다.
- 클라이언트 상태는 Zustand, 데이터 검증은 Zod를 사용한다. 저장과 파일 처리를 위해 SecureStore, SQLite, FileSystem, Crypto를 포함한다.
- 이미지 표시·선택, WebView와 브리지, 외부 브라우저, Reanimated와 Worklets를 포함한다. 전체 목록은 [앱 패키지 설정](apps/client/package.json)에서 확인한다.

`pnpm verify`는 Biome, 앱 타입 검사, [첫 화면 라우팅 테스트](apps/client/__tests__/home.test.tsx), Git·FSD 정책 회귀 테스트, iOS·Android의 FSD 의존성 검사, 문서 링크·JSON 예제 검사를 실행한다. [Quality](.github/workflows/quality.yml)와 [PR route](.github/workflows/pr-route.yml)는 각각 코드 검증과 PR 경로를 검사한다.

작업 경로는 `main → {type}/{workId}/base → {type}/{workId}/{phase}`다. phase PR을 같은 Epic에 merge commit으로 병합한 뒤 Epic PR을 main에 squash merge한다. 변경은 phase에서만 커밋하며, 작업 트리가 깨끗한 현재 HEAD만 같은 이름의 원격 브랜치로 push한다.

문서는 [문서 인덱스](docs/README.md)에서 작업 유형별로 찾는다. 에이전트는 [공통 지침](AGENTS.md)을 읽고 필요한 정본만 선택한다. 설계 문서·날짜별 계획·현재 구현 상태를 구분하며, 인덱스의 링크를 전부 읽을 필요는 없다.

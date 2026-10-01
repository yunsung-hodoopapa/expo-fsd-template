# Expo MCP 설정과 검증

2026-10-01 · Expo + React Native를 앱 개발·빌드 기반으로 확정한다. MCP는 개발 도구이며 앱 번들에 넣는 서비스가 아니다.

## 현재 상태

- Codex 전역 설정에 `expo` 서버를 등록했다. `codex mcp get expo --json`에서 enabled, Streamable HTTP, `https://mcp.expo.dev/mcp`를 확인했다.
- Expo 계정으로 OAuth 인증을 완료했다. CLI의 `Successfully logged in to MCP server 'expo'.`와 `codex mcp list`의 OAuth 상태를 확인했다.
- 새 Codex CLI 세션에서 `mcp__expo__read_documentation`을 한 번 호출해 `Introduction to Expo Router` 문서를 받았다. 원격 문서 읽기까지 검증했으며, 기존 대화는 MCP 도구 목록을 갱신하기 위해 다시 연결해야 할 수 있다.
- 이 저장소에는 앱을 생성하지 않았다. `expo-mcp` 패키지와 Metro의 로컬 기능도 아직 설치·실행하지 않았다.
- 이 저장소의 EAS 프로젝트 연결, 계정 요금제 변경, 원격 빌드, 스토어 제출은 실행하지 않았다. 브라우저 온보딩의 프로젝트와 이 저장소가 연결됐다고 가정하지 않는다.

등록, OAuth 인증, 도구 호출, 시뮬레이터 연결은 서로 다른 완료 단계다. 서버 설정만으로 전체 연결을 완료했다고 보고하지 않는다.

## 다른 개발 환경에서 연결

공식 서버는 OAuth 인증을 사용한다. 서버가 없다면 등록하고, 이미 등록되어 있다면 로그인만 진행한다.

```sh
codex mcp get expo
codex mcp add expo --url https://mcp.expo.dev/mcp
codex mcp login expo
```

위 세 명령은 순서대로 무조건 재실행하는 설치 스크립트가 아니다. `get`으로 먼저 확인하고 필요한 명령을 고른다. 등록 명령이 OAuth를 완료했다면 별도 login은 필요 없다. 인증 뒤 Codex의 MCP 연결을 다시 연결하거나 세션을 새로 열어 도구가 노출되는지 확인한다.

Codex 서버 설정과 OAuth 인증 상태는 개발자 환경에 보관한다. 계정 토큰, 인증 URL, 개인 Codex 설정 전체를 저장소에 복사하지 않는다. 팀원은 각자 자신의 계정을 연결한다.

## 앱을 만든 뒤 로컬 기능 연결

다음은 앱 생성 단계에서 실행할 명령이다. 현재 저장소에서는 실행하지 않았다.

```sh
cd apps/client
pnpm exec expo install expo-mcp --dev
pnpm exec expo whoami
EXPO_UNSTABLE_MCP_SERVER=1 pnpm exec expo start --dev-client
```

CLI 계정은 MCP에서 인증한 Expo 계정과 같아야 한다. `whoami`가 실패하거나 다른 계정이면 올바른 계정으로 로그인한 뒤 진행한다. 호환 패키지는 선택한 Expo SDK의 `expo install`로 설치하고 lockfile을 커밋한다. 개발 서버를 시작하거나 종료하면 MCP를 재연결해 기능 목록을 갱신한다.

## 연결 완료 조건

| 단계 | 확인할 증거 |
| --- | --- |
| 서버 등록 | 이름 `expo`, 공식 URL, enabled 상태 |
| 인증 | Codex OAuth 성공 결과 |
| 원격 기능 | 공식 Expo 문서 한 페이지를 읽는 MCP 도구 성공 |
| 로컬 기능 | 해당 앱의 Metro 연결, route 목록 또는 DevTools 호출 성공 |
| UI 확인 | 개발 빌드의 testID 조회·화면 캡처 성공, 사용한 기기/시뮬레이터 기록 |

문서 검색 도구는 현재 EAS 유료 플랜 조건이 있다. 이 도구를 위해 요금제를 변경하지 않으며 문서 읽기와 공식 웹 문서를 사용할 수 있다. iOS 로컬 자동화는 macOS의 시뮬레이터 범위이므로 실기기의 한국어 입력·키보드·모션 검증을 대체하지 않는다.

MCP의 빌드·제출 도구가 보이는 것과 해당 작업을 실행하는 것은 별개다. 저장소 준비 단계에서는 연결과 문서 조회까지 확인한다. 앱 화면 캡처 등 로컬 기능을 사용할 때는 가상 원고·fixture를 사용한다.

공식 근거: [Expo MCP 설치·기능·제한](https://docs.expo.dev/mcp/), [Codex와 Expo](https://docs.expo.dev/agents/codex/).

---

[문서 인덱스](README.md)

# 템플릿으로 새 프로젝트 시작하기

문서 인덱스와 Expo·FSD 검증 인프라를 갖춘 앱 구현 전 상태를 [expo-fsd-template](https://github.com/yunsung-hodoopapa/expo-fsd-template)에 복제해 보존하기 위한 가이드다. 완료 여부는 원본·대상 main의 SHA 일치와 대상 CI 결과로 확인한다. 별도의 비공개 GitHub Template repository이며, GitHub fork 관계를 갖는 저장소는 아니다. 원본 blog-maker의 origin과 개발 이력은 유지한다.

## 포함 범위

Biome·Husky·GitHub Actions, TBD의 Epic/phase PR 규칙, FSD 의존성 검사, 에이전트 지침과 문서 인덱스를 포함한다. 아직 Expo 앱·서명·클라우드·배포 설정은 없으며 FSD 실제 앱 검사는 준비 모드다. [첫 앱을 추가할 때의 전환](architecture-validation.md)을 따른다.

현재 Blog Maker 이름·제품 기획·설계·날짜별 POC 문서도 함께 보존한다. 범용 제품 요구사항으로 확정된 것은 아니다. 새 프로젝트에서는 첫 준비 PR에서 해당 문서를 검토해 이름·제품 범위·배포 결정을 바꾸거나 불필요한 제품 문서를 제거하고 [문서 인덱스](README.md)를 함께 갱신한다.

## 새 저장소 생성

GitHub의 **Use this template → Create a new repository**에서 새 이름과 비공개 범위를 선택한다. 모든 브랜치 포함은 선택하지 않고 기본 브랜치만 사용한다. 또는 인증된 GitHub CLI에서 다음과 같이 생성한다.

```sh
gh repo create OWNER/NEW-REPOSITORY --private --template yunsung-hodoopapa/expo-fsd-template
gh repo clone OWNER/NEW-REPOSITORY
cd NEW-REPOSITORY
pnpm install --frozen-lockfile
pnpm verify
```

`OWNER/NEW-REPOSITORY`는 새 계정·저장소 이름으로 바꾼다. Node 버전은 `.node-version`, pnpm 버전은 `package.json`에 맞춘다. 새 프로젝트는 별도 디렉터리에서 작업하며 기존 blog-maker의 origin을 바꾸지 않는다.

GitHub 템플릿으로 생성한 프로젝트는 하나의 초기 커밋으로 시작한다. 템플릿의 이후 변경이 새 프로젝트에 자동 병합되지는 않는다. 필요한 개선은 각 프로젝트의 PR로 가져온다. [GitHub 템플릿 문서](https://docs.github.com/en/repositories/creating-and-managing-repositories/creating-a-repository-from-a-template)

## 생성 직후 확인할 것

- 기본 브랜치 `main`과 실제 origin 주소를 확인하고 [Git 워크플로우](sot/GIT_WORKFLOW.md)에 따라 첫 Epic/phase를 만든다. GitHub가 생성한 초기 커밋 이후 변경부터 PR 경로를 적용한다.
- PR 검사는 `GITHUB_REPOSITORY`를 신뢰 기준으로 현재 저장소 안의 base/head만 허용한다. 원본 저장소 이름을 코드에서 바꿀 필요가 없으며, 해당 환경 값이 없으면 검사가 실패한다.
- merge commit·squash 허용, rebase merge 비활성화, Actions 토큰의 read 권한, PR·필수 검사 보호 설정을 새 저장소에서 확인한다. 코드 복제는 서버 설정을 복사하지 않으며 요금제에 따른 보호 규칙 제한도 별도로 확인한다.
- Expo MCP OAuth, EAS 프로젝트·앱 식별자·서명, API 키·Secrets는 복제되지 않는다. 필요한 단계에서 새 프로젝트에 맞춰 연결한다. [Expo MCP](expo-mcp.md)
- `pnpm verify`와 새 저장소의 PR·main CI를 실제 실행해 확인한다. 앱 생성 전 검사 통과를 타입 검사·앱 빌드·실기기 검증으로 보고하지 않는다.

이 절차는 새 프로젝트 생성 안내다. 이미 작업 중인 저장소의 main 직접 push나 hook 우회를 허용하는 규칙이 아니다.

[문서 인덱스](README.md)

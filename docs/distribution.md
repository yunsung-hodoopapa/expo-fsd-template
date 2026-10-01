# 고객 50명에게 앱을 제공하는 배포 방식

2026-10-01 공식 문서 확인 기준. 한국 거주 개인 고객의 iPhone·Android를 기본으로 비교했다. 아래 적합성 평가는 공식 기능·조건을 바탕으로 한 설계 판단이다.

## 결론과 기본 결정

50명이라는 숫자가 앱 마켓 이용 여부를 결정하지 않는다. 설치 파일을 전달하는 경로, 앱을 업데이트하는 경로, 서비스를 쓸 수 있는 권한은 별개다. 이용 권한은 모든 방식에서 서버의 초대·membership으로 50명만 허용한다.

사용성에 대한 사용자 결정에 따라 정식 배포 경로는 **iOS Unlisted App Store + Android Google Play production**이다. 초기 3명에게는 **iOS 무료 TestFlight 외부 테스트 / Android Google Play internal test**를 제공한다. 둘 다 staging 서버에 연결한다. 스토어 검색에 노출될 필요는 없지만 iOS Unlisted도 Apple 심사와 App Store 설치·업데이트를 거친다. Unlisted가 승인되지 않으면 일반 App Store + 초대 제한을 사용한다.

PWA와 사용자용 웹앱은 검토 대상에서 제외한다. 스토어 외부 네이티브 배포가 기술적으로 가능한 경우는 있지만, 고객의 설치·업데이트 부담 때문에 정식 서비스에서는 마켓 경로를 선택한다. 50명이라는 이유만으로 iOS 배포·심사 요건이 면제되지는 않는다.

## 배포 방법 비교

| 방법 | 스토어 없이 설치 | 설치/업데이트 부담 | 이 프로젝트의 용도 |
| --- | --- | --- | --- |
| iOS Ad Hoc | 가능, 등록 기기만 | 기기 ID 수집·등록, 서명·프로필 만료 관리, 재설치 안내 | 개발팀 실기기 검증 |
| TestFlight | App Store 정식 출시 전 베타 | TestFlight 설치, 초대, 빌드 최대 90일 | 무료 베타 검증 |
| iOS Unlisted | 불가, App Store 경유 | 링크로 설치; 통상 App Store 업데이트 | 네이티브 정식 서비스 기본안 |
| iOS Custom Apps | 조직용 배포 | 지정 조직의 Apple Business 환경 등 필요 | 조직 단위 구매 계약일 때 재검토 |
| iOS Enterprise | 사내 배포 | 기업 가입요건·내부 직원용 제한 | 외부 고객 서비스에 채택하지 않음 |
| Android APK 직접 배포 | 가능 | 출처별 설치 허용, 직접 업데이트, 서명키 유지 | 스토어를 제외해야 할 때의 대안 |
| Play internal/closed test | Google Play 경유 | 초대 계정·참여 절차 | 개발·파일럿 테스트 |
| Play production + 초대 | Google Play 경유 | 일반 설치·업데이트, 사용 시 초대 확인 | Android 정식 서비스 기본안 |

## iOS Ad Hoc를 50명 상용 배포 기본안으로 잡지 않는 이유

기술적으로 링크를 통한 설치는 가능하지만 Apple에 등록한 기기만 설치할 수 있다. 한도는 회원연도당 제품군별 100기기이며 100명이 아니다. 기기 교체도 추가 등록이고, 비활성화해도 같은 연도 슬롯은 복구되지 않는다. 프로필과 서명 자산의 실제 만료일을 확인해 만료 전 재서명·재배포해야 한다. 모든 고객이 설치한 날부터 정확히 1년을 보장한다고 쓰지 않는다. [기기 한도](https://developer.apple.com/help/account/devices/devices-overview), [프로필 재생성](https://developer.apple.com/help/account/provisioning-profiles/edit-download-or-delete-profiles/).

현행 계약 §7.3은 등록 기기를 사용하는 회사·조직·그룹 또는 관련된 사람에 대한 배포를 다룬다. 외부 유료 고객은 전부 금지라고 단정하지 않지만, 고객 수가 50명이라는 사실만으로 일반적인 상용 배포에 적합하다고 판단할 수도 없다. 고객 기기 관리와 계약 적용 확인을 떠안는 이점을 찾기 어려워 개발팀 검증용으로 제한한다. [등록 기기 배포](https://developer.apple.com/documentation/xcode/distributing-your-app-to-registered-devices), [Apple 계약 §7.3](https://developer.apple.com/support/terms/apple-developer-program-license-agreement/).

EAS의 iOS internal distribution도 이 제약을 없애지 않는다. 등록 기기가 늘면 프로필 갱신과 재빌드 또는 재서명이 필요하다. EAS 설치 링크를 일반 고객용 iOS 앱스토어처럼 취급하지 않는다. [EAS 내부 배포](https://docs.expo.dev/build/internal-distribution/).

## TestFlight를 계속 갱신하면 되는가

빌드는 최대 90일간 테스트할 수 있다. 기간 문제 외에도 계약 §7.4.2는 베타 참여나 사전 출시 버전 사용에 요금을 부과하지 못하도록 하며, 품질 개선과 무관한 연속 데모로 App Store를 우회하는 사용을 제한한다. 따라서 유료 50명 서비스를 상시 TestFlight로 제공하지 않는다. 초기 3명의 무료 네이티브 검증과 이후 출시 후보 검증에 사용한다. 외부 테스터 배포에는 TestFlight의 Beta App Review 등 요건을 반영한다. [TestFlight](https://developer.apple.com/help/app-store-connect/test-a-beta-version/testflight-overview/), [Apple 계약 §7.4.2](https://developer.apple.com/support/terms/apple-developer-program-license-agreement/).

## iOS Unlisted 운영 흐름

완성된 앱을 App Store Connect에 등록하고 심사에 제출하면서 Unlisted 배포를 신청한다. 승인 전에는 이 경로를 확보했다고 표시하지 않는다. 승인 후 설치 링크를 고객에게 제공하고, 앱은 로그인 후 membership을 확인한다. 링크를 전달받은 비고객도 다운로드할 수 있으므로 링크 자체를 보안 수단으로 쓰지 않는다. 업데이트와 결제 등 App Store 요건도 적용된다. [Unlisted 공식 안내](https://developer.apple.com/support/unlisted-app-distribution/).

서로 무관한 전문직 개인 50명을 위해 각자 조직 배포 체계를 갖추게 하는 것은 기본안으로 적절하지 않다. Custom Apps는 병원·법인 등 조직 계약으로 제품이 바뀔 때 검토하고, 외부 고객에게 Enterprise 인증서를 빌려 배포하는 방식은 채택하지 않는다. [배포 방식](https://developer.apple.com/help/app-store-connect/manage-your-apps-availability/set-distribution-methods/), [Enterprise 요건](https://developer.apple.com/programs/enterprise/).

EU 등 일부 지역의 대체 마켓·웹사이트를 통한 네이티브 앱 배포 제도는 지역·계정·실제 위치 등의 조건이 붙는다. 한국 고객에게 일반적인 IPA 다운로드 경로를 제공하는 근거로 사용하지 않는다. [Apple 지역별 대체배포 안내](https://support.apple.com/en-us/118110).

## Android는 APK를 직접 줄 수 있다

HTTPS 다운로드 링크로 release 서명 APK를 제공할 수 있다. 사용자는 브라우저 등 해당 출처의 앱 설치를 허용해야 한다. 이후 같은 applicationId·호환되는 서명키로 versionCode를 올린 APK를 설치해야 한다. 배포자가 키를 보관하고 버전 확인·다운로드·재설치 안내를 담당한다. 앱 파일은 재전달될 수 있으므로 서버 권한 검사는 여전히 필요하다. [대안 배포](https://developer.android.com/distribute/marketing-tools/alternative-distribution), [서명 관리](https://developer.android.com/studio/publish/app-signing), [버전 관리](https://developer.android.com/studio/publish/versioning).

기본안은 Play App Signing과 production 트랙이다. APK와 Play를 병행하려면 서명 전략을 처음부터 맞춰야 한다. Google 생성 앱 서명 키를 나중에 내려받아 임의 APK에 서명할 수 있다고 가정하지 않는다. 자체 키를 제공하는 선택과 키 백업·접근 담당을 사전에 결정한다.

Play internal은 최대 100명의 초기 검증, closed는 지정 테스터의 출시 전 검증이다. 테스트 인원이 고객 수와 같다는 이유로 유료 정식 서비스를 테스트 트랙에 고정하지 않는다. 2023-11-13 이후 생성된 새 개인 개발자 계정에는 production 신청 전 최소 12명이 14일 연속 참여하는 closed test 조건이 있다. 조건 충족 후 별도 신청·검토가 있으므로 3명 POC가 이 조건을 충족한다고 계획하지 않는다. [Play 테스트](https://support.google.com/googleplay/android-developer/answer/9845334?hl=en), [새 개인 계정 요건](https://support.google.com/googleplay/android-developer/answer/14151465?hl=en).

2026-10-01 조회한 Android 개발자 확인 개요는 일부 국가에서 2026-09-30 시행을 시작하고 2027년 전 세계로 확대할 계획을 설명한다. 한국의 모든 직접 APK 배포에 동일 의무가 이미 적용된다고 쓰지 않는다. 직접 배포를 실제 선택할 때 최신 지역·스토어·기기 적용 범위를 재확인한다. 무료 limited distribution의 20기기 경로는 고객 50명의 대안이 아니다. [시행 범위](https://developer.android.com/developer-verification), [limited distribution](https://developer.android.com/developer-verification/guides/limited-distribution).

## 용어 구분

이 문서의 앱 마켓은 App Store와 Google Play다. Microsoft Visual Studio App Center를 뜻했다면 해당 서비스는 2025-03-31 종료됐고 연장 기능도 2026-06-30까지였으므로 새 스택에 포함하지 않는다. EAS Build/Submit은 빌드·제출 도구이며 Apple·Google의 배포 규칙을 우회하는 서비스가 아니다. [Microsoft 종료 공지](https://learn.microsoft.com/en-us/appcenter/retirement).

---

[문서 인덱스](README.md)

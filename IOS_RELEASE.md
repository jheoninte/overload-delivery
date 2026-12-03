# iOS 앱 출시 준비

## 브랜치와 현재 상태

- GitHub: https://github.com/jheoninte/overload-delivery
- `main`: 웹 게임 소스·리소스·문서·개발 스킬·검증 자료의 기준 브랜치.
- `codex/ios-release`: 같은 게임을 iOS 앱으로 전환하고 출시 준비를 진행할 브랜치.
- 현재는 브랜치 분리와 준비 문서까지 완료한 상태다. 네이티브 프로젝트·IPA 생성·TestFlight 배포·App Store 출시는 아직 수행하지 않았다.
- 초기 기준 검증: `npm test` 44개 통과, `npm run build` 통과. iOS 실기기 검증은 별도로 필요하다.

## 구현 방향

기존 Three.js 렌더러와 Planck 고정 물리 스텝을 재사용하고 Capacitor의 WKWebView 앱으로 패키징하는 방향을 우선 검토한다. 게임의 `dist/`를 앱에 포함해 실행하고 공개 웹사이트를 단순히 원격으로 여는 방식에 의존하지 않는다. Capacitor 의존성과 Xcode 프로젝트는 아직 추가하지 않았다.

구현 시 다음 순서로 진행한다.

1. 사용할 Capacitor·Node·Xcode 버전의 호환 조건을 확인하고 core/cli/ios 버전을 맞춰 잠금 파일에 고정한다.
2. Apple Developer 계정에서 사용할 Bundle ID와 표시 이름을 확정한다. `capacitor.config.ts`의 `webDir`은 `dist`로 지정하고 개발 서버 URL은 배포 설정에 넣지 않는다.
3. macOS와 Xcode에서 iOS 프로젝트를 생성하고 `npm run build` 후 `npx cap sync ios`로 로컬 웹 리소스를 반영한다. 생성된 프로젝트와 공유 빌드 설정은 이 브랜치에 커밋한다.
4. 앱 백그라운드 전환·복귀, 입력 해제, 오디오 중단·복구, 안전 영역, 화면 회전, WebGL 메모리와 발열을 검증한다. 현재 웹의 탭 숨김 처리만으로 네이티브 수명주기 검증을 대신하지 않는다.
5. Poki 웹 SDK와 iOS 플랫폼 연동을 분리한다. 현재 `VITE_POKI_SDK=true`는 iOS 빌드에서 사용하지 않는다. 네이티브 보상형 광고를 도입한다면 실제 SDK 완료 응답 이후에만 되감기·추가 보상을 허용하고 production에서 개발 무료 연습을 활성화하지 않는다.
6. 앱 내 저장 유지와 버전 업데이트 후 복원을 검증한다. 웹 localStorage 저장이 새 iOS 앱으로 자동 이전된다고 가정하지 않는다.

## 출시 전 필요한 작업

- macOS, 지원되는 Xcode/iOS SDK, Apple Developer Program과 App Store Connect 접근 권한 준비.
- 서명 팀·Bundle ID·앱 버전·빌드 번호 설정 및 앱 아이콘·런치 화면 제작.
- 실제 iPhone/iPad에서 적재·주행·15개 코스·저장·오디오·백그라운드 복귀·장시간 성능 확인.
- TestFlight 빌드 업로드 및 베타 검증.
- 실제 수집 데이터와 SDK 동작에 맞는 개인정보처리방침·App Privacy·Privacy Manifest·필요 시 ATT 설정 검토.
- 스토어 설명·지원 URL·연령 등급·스크린샷·심사 메모 준비 후 제출.

개인 서명 키·인증서·프로비저닝 프로파일·App Store Connect API 키는 Git에 올리지 않는다. 의존성 캐시와 생성 빌드 산출물은 재생성하고, 배포 가능한 IPA는 서명된 빌드 과정에서 별도로 보관한다. Windows의 웹 빌드 성공은 Xcode 아카이브 성공이나 App Store 승인을 의미하지 않는다.

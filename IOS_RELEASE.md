# iOS 앱 출시 준비

기준일: 2026-12-03. 작업 브랜치: `codex/ios-release`. Bundle ID: `com.interest.overloaddelivery`(사용자 지정). 표시 이름: `Overload Delivery`. 네이티브 버전: `1.0.0`, 빌드: `1`.

## 구현한 범위

- Capacitor core/cli/ios `8.6.3`, App 플러그인 `8.1.2`를 정확한 버전으로 잠갔다. 현재 Node 22를 지원하는 계열이다. Capacitor 9 CLI는 Node 24 이상을 요구하므로 이번 구성에 채택하지 않았다.
- Xcode 프로젝트와 공유 App scheme은 `ios/App/App.xcodeproj`에 있다. Swift Package Manager가 Capacitor를 exact 8.6.3으로 참조하고 App 플러그인은 상대 경로로 참조한다. CocoaPods는 필요 없다.
- 웹 빌드는 `dist/`, iOS 빌드는 `dist-ios/`로 분리했다. 앱에는 로컬 리소스를 복사하며 원격 개발 서버 URL이 없다. 저장 origin은 `capacitor://localhost`로 유지한다.
- iPhone/iPad, iOS 15 이상, 세로/가로 화면을 지원하도록 구성했다. 상태 표시줄을 숨기고 기존 안전 영역 처리가 짧은 가로 화면에서도 유지되도록 수정했다.
- 네이티브 appStateChange와 document visibility/pagehide를 함께 처리한다. 비활성화 시 입력·화물 드래그·물리·렌더링·게임 소리를 멈춘다. 복귀 시 시간 누적을 버리고 사용자가 계속하기를 눌러야 주행을 재개한다. 첫 네이티브 실행에서도 앱 상태 확인 중에는 일시정지한다.
- iOS 빌드와 네이티브 런타임은 Poki SDK를 로드/호출하지 않는다. `VITE_POKI_SDK=true`나 `?debug=1`로 네이티브 개발 무료 광고 보상을 켤 수 없다. 공식 Google Mobile Ads 네이티브 SDK로 되감기와 결과2배를 연결했다. TestFlight 빌드3은 테스트 광고를 사용한다. 코인·업그레이드·15개 코스의 기존 정산 정책은 유지한다.
- 사용자 제공 배송 상자 이미지의 iOS용 크기별 아이콘 16개(40~1024px)를 AppIcon asset catalog에 연결했다. 모두 불투명 RGB PNG이며 1024px App Store 아이콘을 포함한다. 런치 이미지는 기존 게임 로고를 유지한다. 앱 PrivacyInfo.xcprivacy, 런타임 라이선스, 설정의 개인정보처리방침과 고객 지원 링크를 제공한다.
- npm 개발 도구 tar 의존성을 8.1.0으로 override했다. 설치 시 보고된 취약점을 해소했고 Capacitor 프로젝트 생성·sync가 이 버전으로 실행되었다.

## 재현 명령

Node.js 22 이상에서 프로젝트 루트에서 실행한다.

```sh
npm ci
npm test
npm run ios:sync
npm run ios:check
npm run test:ios-browser
```

`ios:sync`는 타입 검사 → iOS production 빌드 → cap sync ios 순서다. 복사된 public/와 capacitor.config.json은 생성물이므로 Git에 저장하지 않는다. 새로 체크아웃한 Mac에서도 Xcode를 열기 전에 sync를 실행해야 한다. `ios:check`는 복사된 파일과 빌드 원본의 SHA-256, Bundle ID, SDK/개발 probe 제외, SPM 버전, 개인정보 리소스, RGB 아이콘을 검사한다. 이 검사는 네이티브 컴파일을 대신하지 않는다.

브라우저 production 검증은 Chromium 모바일 크기에서 실행하며 WKWebView/실기기 검증이 아니다. 실제 앱은 패키지 내부 자원을 로드한다. 브라우저 offline 전환 테스트는 이미 로드한 게임의 조작을 확인하며 앱의 비행기 모드 첫 실행을 검증하지 않는다.

`npm run ios:branding`은 기존 게임 로고의 런치 이미지만 재생성한다(Chromium 필요). 사용자 제공 앱 아이콘은 덮어쓰지 않는다. 앱 아이콘 교체 시 `ios/App/App/Assets.xcassets/AppIcon.appiconset/`의 PNG와 `Contents.json`을 함께 갱신한다. `ios:check`는 catalog에 연결된 모든 아이콘의 실제 픽셀 크기와 불투명 RGB 형식을 검사한다.

## Mac에서 다음으로 할 일

지원되는 macOS, Xcode 26 이상 및 Apple Developer Program/App Store Connect 접근이 필요하다. 제출 시점의 Apple 최소 SDK 요구사항도 확인한다.

1. 이 브랜치를 체크아웃하고 위 명령을 실행한다. `npm run ios:open`으로 프로젝트를 연다.
2. App target → Signing & Capabilities에서 INTEREST LLC. Team `79978S7426`을 확인한다. `com.interest.overloaddelivery`는 해당 Apple Developer 계정에 등록 완료했고 Debug/Release 모두 이 Team을 사용하도록 설정했다. Mac에서 계정 로그인·서명 인증서/프로비저닝 생성은 별도로 필요하다. 인증서나 개인 키를 저장소에 넣지 않는다.
3. unsigned 시뮬레이터 컴파일을 확인한다.

```sh
xcodebuild -project ios/App/App.xcodeproj -scheme App -configuration Release \
  -destination 'generic/platform=iOS Simulator' \
  -derivedDataPath ios/DerivedData CODE_SIGNING_ALLOWED=NO build
```

4. 실기기에서 아래 수용 항목을 검증한다. General의 version/build를 제출마다 관리하고 기존 설치 위에 덮어써 저장 유지도 확인한다.
5. Any iOS Device를 선택하고 Product → Archive → Validate App → Distribute App → App Store Connect로 TestFlight에 업로드한다. 업로드 후 내부/외부 테스터로 검증한다.
6. `IOS_STORE_METADATA.md`의 제출 항목과 실제 개인정보 흐름을 최종 확인한 뒤 심사 제출한다. 이 작업에서는 서명·업로드·심사 제출을 하지 않았다.

`.github/workflows/ios.yml`에는 Mac의 unsigned Release 시뮬레이터 빌드 게이트를 추가했다. 원격 실행 결과는 아직 없다. 인증서·서명 권한은 사용하지 않으며 IPA나 TestFlight 배포를 생성하지 않는다.

## 실기기 출시 게이트 — 모두 미검증

- [ ] iPhone 최소 지원 OS/최신 OS 및 iPad에서 첫 실행, 적재·회전·브레이크·가속, 모든 15개 코스와 업그레이드 확인.
- [ ] 노치/홈 인디케이터, 작은 화면, iPhone/iPad 세로 방향 고정, 7개 언어의 설정/정산/실패 창 확인.
- [ ] 홈 이동, 화면 잠금, 알림/제어 센터, 전화/오디오 중단, 빠른 반복 전환 후 입력 고착·물리 점프·중복 루프 없음.
- [ ] 음소거 스위치/무음 모드, 이어폰·Bluetooth 전환, 앱 복귀 후 첫 사용자 입력으로 오디오 복구 및 실기기 청음.
- [ ] 앱 강제 종료/재실행 및 새 빌드 덮어쓰기 후 코인·업그레이드·언어·소리 저장 유지. 브라우저 웹 저장은 새 앱으로 자동 이전되지 않는다.
- [ ] 비행기 모드에서 최초 실행/재실행과 모든 기본 플레이. 개인정보 페이지/이메일은 외부 연결이 필요함을 구분.
- [ ] 장시간 실행 시 WebGL 메모리·발열·배터리, context loss 복구. OS 프로세스 종료 시 진행 중 배달은 복구되지 않고 마지막 저장된 성장 데이터부터 다시 시작한다.
- [ ] Dynamic Type/텍스트 확대, VoiceOver 기본 조작, 동작 줄이기. 전체 게임의 접근성 지원을 보증하지 않는다.
- [ ] 개인정보 링크가 Safari로, 고객 지원이 메일 앱으로 열리고 돌아오면 안전하게 일시정지되는지 확인.
- [ ] Xcode Archive의 Privacy Report에 앱 및 모든 SDK 매니페스트가 포함되는지 확인. App Store Connect의 App Privacy/수출 규정 답변과 실제 동작 일치 확인.

## 개인정보·스토어 자료

사용자 제공 URL은 https://www.comino.app/girl-privacy 이고 지원 이메일은 cs@comino.app 이다. 2026-12-03 본문 확인: COMINO 게임 전반의 정책이며 외부 SDK는 앱에 따라 다르다고 명시한다. 광고·선택적 분석 SDK가 추가되었으며 게임 저장은 로컬 WebKit 저장소에 있다. 이메일 문의 시 사용자가 보내는 정보는 별도다. 세부 내용과 앱별 보충 문안은 `IOS_PRIVACY_REVIEW.md`에 기록했다.

Windows에서 수행한 웹 빌드·테스트·프로젝트 생성은 Xcode 아카이브 성공, 실기기 검증, 실제 광고 송출 또는 App Store 승인을 의미하지 않는다.

## 이번 작업의 로컬 검증 결과

단위47개, 관련 개발 브라우저11시나리오(일시적인 Vite 재로딩 실패 후 관련5개 재실행 통과), iOS production 브라우저1시나리오와 스모크를 통과했다. 최종 iOS 웹 payload는1,027,440바이트다. 작은 전화기·가로 화면·태블릿 설정 캡처를 확인했다. 상세 근거와 한계는 `VALIDATION.md`, 패키지 검사 결과는 `artifacts/ios-package-validation.json`을 참고한다.

## Apple 계정 설정 진행 — 2026-12-03

로그인된 INTEREST LLC. 계정에서 App ID `com.interest.overloaddelivery`를 등록하고 App Store Connect 앱 Apple ID `6842263887`, SKU `overloaddelivery-ios`를 생성했다. 영어/한국어 설명·프로모션·키워드·부제와 심사 연락처, 게임/시뮬레이션/캐주얼 카테고리를 저장했다. 버전1.0.0, 수동 출시, 제한된 사용자 액세스로 준비했다. 현재 상태는 제출 준비 중이다.

Apple 연령 설문 결과4+(대한민국 전체)를 저장했다. 정책 URL은 저장했고, 데이터 수집 안 함은 초안 저장만 했으며 개인정보 표시는 게시하지 않았다. 가격/지역, 저작권/콘텐츠 권한 선언과 최종 빌드/실기기 스크린샷은 남아 있다. 서명·TestFlight 업로드·심사 제출은 수행하지 않았다.

지원 페이지 접속은 최초 자동 승인 심사에서 거절되었으나, 이후 사용자가 명시적으로 승인했다. COMINO 공통 문의 페이지 `https://www.comino.app/contactus`의 문의 양식·회사 연락처를 확인하고 영어(미국)·한국어 지원 URL로 저장했다. 문의 양식 제출이나 사이트 변경은 하지 않았다. 관리 URL과 상세 상태는 `IOS_STORE_METADATA.md`, `artifacts/ios-store-registration.json`을 참고한다.

## Google SDK 후속 연동 — 2026-12-03

위 초기 등록 기록 이후 Firebase/GA4/AdMob를 연결했다. 설정과 검증 근거는 `GOOGLE_SERVICES.md`에 기록했다. 개인정보 초안은 7개 수집 항목으로 갱신했다. 정식 App Store 제출 전 최종 검토·공개가 필요하다. TestFlight는 빌드3으로 배포한다.

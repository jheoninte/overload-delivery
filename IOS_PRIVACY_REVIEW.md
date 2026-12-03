# iOS 개인정보 검토

기준일: 2026-12-03. 대상: `com.interest.overloaddelivery`의 Google SDK 연동 빌드. 이전 광고·분석 SDK 없는 빌드의 “Data Not Collected” 제안은 폐기한다.

정책 URL: https://www.comino.app/girl-privacy · 지원: cs@comino.app. 기존 공통 정책은 광고·분석·단말 식별자·플레이 기록 및 앱별 외부 SDK 사용을 설명한다. 외부 정책 사이트를 수정하지 않았다.

| 데이터 | 현재 처리 |
|---|---|
| 코인·업그레이드·정산·언어·소리 저장 | 기존 WebKit localStorage 유지. 클라우드 저장 없음 |
| 플레이 통계 | 설정에서 선택적으로 켜면 Firebase Analytics로 코스 시작/완료, 업그레이드, 광고 결과 전송. 언제든 끄면 수집 비활성화 및 Analytics 데이터 초기화 |
| 광고 | 사용자가 되감기·2배를 요청할 때 Google Mobile Ads와 UMP 사용. 현재 TestFlight는 테스트 광고. SDK 완료 콜백만 보상 인정 |
| 식별자 | FirebaseAnalyticsCore, IDFV 수집 비활성화, 개발자 user ID 설정 없음. AdMob publisher first-party ID 비활성화. SDK의 앱 범위 식별자 처리가 완전히 없다는 주장은 하지 않음 |
| 위치 | 위치 권한 요청 없음, SDK 위치 권한 기반 수집 비활성화. 광고 네트워크는 IP로 대략적인 위치를 추정할 수 있음 |
| 광고 상호작용·진단 | Google SDK가 광고 노출/시청·성능·오류 등을 처리할 수 있음 |
| 계정·구매·Crashlytics | 추가하지 않음. SDK 자체 진단과 별개 |
| 문의 | 사용자가 메일 앱에서 보낸 주소·본문은 지원 업무에 사용될 수 있음 |

UMP는 매 실행과 광고 요청에서 최신 동의 정보를 확인하고, 필요한 동의 화면과 설정의 재선택 진입점을 제공한다. 개인정보 동의와 광고 참여는 선택 사항이다. 광고 요청은 비개인화(PPT disabled, npa=1), 콘텐츠 등급 G를 사용한다. ATT 요청이나 IDFA 동의 획득은 하지 않는다. 이 설정이 광고 SDK의 모든 네트워크 전송을 없애는 것은 아니다.

앱 매니페스트에는 ProductInteraction, AdvertisingData, DeviceID, CoarseLocation, CrashData, PerformanceData, OtherDiagnosticData와 광고/분석 목적을 기록했다. 네이티브 분석 선호 저장을 위한 UserDefaults 이유 `CA92.1`을 추가했다. Firebase·AdMob·UMP 등 SDK 매니페스트가 아카이브에 포함되는지도 검증한다. App Privacy 설문은 매니페스트와 별개다.

App Store Connect의 기존 “Data Not Collected” 초안을 수집 7개 유형으로 갱신했다. 광고/분석 목적, 위치·식별자·사용기록은 연결됨, 진단은 연결 안 됨, 모든 항목은 추적에 사용 안 함으로 저장했다. 공개하지 않았으며 정식 제출 전에 최종 검토한다. 현재 TestFlight 테스트 범위와 정식 App Store 출시 심사 제출을 구분한다.

공식 대조 자료:
- https://developers.google.com/admob/ios/privacy/data-disclosure
- https://firebase.google.com/docs/ios/app-store-data-collection
- https://firebase.google.com/docs/analytics/ios/configure-data-collection

일반 OS 암호화만 사용하므로 `ITSAppUsesNonExemptEncryption=false`를 유지한다. 인증서·개인 키·서비스 계정·OAuth 토큰은 저장소에 넣지 않는다. 식별자, 콘솔 링크, 검증 결과와 남은 실기기/지역별 검증은 GOOGLE_SERVICES.md를 따른다.

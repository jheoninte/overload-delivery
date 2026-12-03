# Google SDK 후속 변경 안내

2026-12-03: 아래 초기 등록 문안의 SDK 없음/데이터 수집 안 함 설명은 폐기한다. 현재 Firebase Analytics는 선택적 동의 후 수집하며 AdMob 보상 광고를 사용한다. TestFlight 빌드3은 테스트 광고다. App Privacy는 7개 수집 항목 초안으로 갱신했으며 공개 전이다. 정식 제출 전 심사 문안을 `GOOGLE_SERVICES.md`, `IOS_PRIVACY_REVIEW.md` 기준으로 갱신해야 한다.

# App Store 제출 자료 — 검토용 초안

기준일: 2026-12-03. App Store Connect에 앱을 생성하고 영어·한국어 메타데이터와 심사 연락처를 저장했다. 실제 빌드 업로드·심사 제출은 아직 하지 않았다. 게임에 없는 광고·클라우드 저장·결제·보상 지급을 홍보하지 않는다.

## 기본 정보

| 항목 | 값 |
| --- | --- |
| 앱 이름 | Overload Delivery |
| Bundle ID | com.interest.overloaddelivery |
| Apple ID | 6842263887 |
| Apple Team | INTEREST LLC. / 79978S7426 |
| SKU | overloaddelivery-ios |
| 출시 버전 / 빌드 | 1.0.0 / 1 |
| 개발자/심사 연락 담당자 | JUN IENTAE |
| 지원/심사 이메일 | cs@comino.app |
| 심사 연락 전화 | +81 90-4777-5310 — 일본 국내 번호 090-4777-5310을 국제 형식으로 입력 |
| 개인정보처리방침 URL | https://www.comino.app/girl-privacy |
| 지원 URL | https://www.comino.app/contactus — 영어(미국)·한국어 버전에 저장 완료 |
| 기본 언어 | English (U.S.) |
| 카테고리 | Games / Simulation / Casual — 저장 완료 |
| 스토어 현지화 | 영어(미국), 한국어 설명·부제·프로모션·키워드 저장 완료 |
| 연령 등급 | 현재 콘텐츠 기준 설문 저장, Apple 계산 4+ / 대한민국 전체 |
| 지원 기기 | iPhone, iPad / iOS 15 이상 |
| 게임 언어 | English, French, Italian, German, Spanish, Turkish, Korean |
| 가격·판매 지역·출시 방식 | 가격·지역 미확정 / 수동 출시로 저장 |

관리 화면: https://appstoreconnect.apple.com/apps/6842263887/distribution/ios/version/inflight

계정 내 사용자 액세스는 제한된 액세스로 생성했으며 추가 사용자를 지정하지 않았다. 개인정보처리방침 URL은 저장했다. 현재 SDK 없는 빌드 기준으로 데이터 수집 안 함을 초안에 저장했으나 최종 아카이브 검증 전에는 게시하지 않았다. 콘텐츠 권한·저작권 소유자 선언은 아직 확정하지 않았다.

사용자의 명시적 승인 후 `https://www.comino.app/contactus`를 열어 COMINO 문의 양식과 회사 연락처가 있는 공개 지원 페이지임을 확인했다. 영어(미국)·한국어 버전에 지원 URL을 저장했다. 현재 페이지는 회사 공통 문의 창구이며 게임 전용 안내는 없다. 문의 양식을 제출하거나 사이트를 수정하지 않았다.

App Store의 판매자/개발자 표시는 Apple 계정의 법적 주체에 따라 결정된다. 위 담당자명만으로 판매자 이름이 변경되지는 않는다. 전화는 심사 담당 연락용이며 앱 내에는 노출하지 않는다.

## English listing

Subtitle: Stack, drive, deliver

Promotional text: Stack a wobbly load, tackle miniature mountain roads, and earn upgrades for your delivery truck.

Description:

Load up your tiny truck and take on a mountain delivery run. Drag and rotate parcels into the cargo bed, then balance speed and care to keep your load on board.

Explore 15 handcrafted courses with slopes, bridges, seesaws, muddy ground, tunnels, and jumps. Carry five cargo types, from cardboard boxes to heavy safes and fragile glass. Earn in-game coins from deliveries and improve your truck in the garage.

• Hands-on cargo stacking and physics-based driving
• A miniature 3D world with moving suspension and synthesized sound
• Truck upgrades that change driving and loading performance
• Touch controls, portrait and landscape play, and seven languages
• Core play without an account or an internet connection

Progress is stored on your device. The current iOS version does not include advertising, in-app purchases, cloud saves, or rewarded-ad rewind and double rewards.

Keywords: truck,delivery,physics,cargo,driving,stacking,miniature,casual,simulation

## 한국어 설명

부제: 쌓고 달리는 미니어처 배송

작은 트럭에 화물을 쌓고 산길 배송에 도전하세요. 화물을 드래그하고 회전해 짐칸에 싣고, 속도를 조절하며 화물이 떨어지지 않게 목적지까지 운반하세요.

언덕·다리·시소·진흙·터널·점프가 있는 15개 코스와 종이 상자·금고·유리·드럼통·가전 등 5종 화물을 만나보세요. 배송으로 얻은 게임 코인으로 트럭을 업그레이드할 수 있습니다.

계정 없이 기본 플레이를 즐길 수 있으며 진행 기록은 해당 기기에 저장됩니다. 현재 iOS 버전에는 광고·인앱결제·클라우드 저장이 없고 광고형 되감기·결과2배 보상은 제공되지 않습니다.

## App Review Notes (English)

This is a bundled offline physics driving game built with Three.js/Planck and Capacitor WKWebView, containing 15 courses and truck upgrades. It does not open a remote game website. No login or demo account is required.

To play, drag at least one parcel onto the truck. Use the rotate control while holding cargo, then tap Drive. Use the on-screen Gas and Brake controls. Courses are available in the stage selector. Open Settings for language, sound, Privacy Policy, and Contact Support. Returning from the background leaves the game paused until Continue is tapped.

This iOS build includes no advertising, analytics, in-app purchases, or account SDKs. Rewarded-ad rewind and double payout are unavailable; no reward is granted by pretending an ad completed. In-game coins are earned through gameplay and have no real-world cash value.

Game progress and preferences remain on the device. The Privacy Policy opens the developer website in the system browser; Contact Support opens the user's email app.

## 提出用メモ

共通プライバシーポリシー: https://www.comino.app/girl-privacy 。本アプリの現在のiOSビルドには広告・解析・課金・アカウント連携SDKは含まれません。ゲームの進行状況と言語・サウンド設定は端末内に保存されます。お問い合わせは cs@comino.app へお願いします。

## 제출 전 남은 자료

- [x] 승인된 COMINO 공통 문의 페이지를 확인하고 영어·한국어 지원 URL로 저장.
- [ ] 실제 서명 빌드의 iPhone/iPad 스크린샷. `artifacts/ios-package-*.png`는 Chromium 검토 캡처이며 App Store 실기기 스크린샷으로 제출하지 않는다.
- [ ] 가격·지역·저작권 연도/권리자·수동 출시 여부를 소유자 결정에 따라 입력.
- [x] 현재 광고 없는 앱 기준으로 연령 등급 질문지 작성. Apple 계산4+, 대한민국 전체로 저장했다. 운전·화물 충돌·유리 파손은 있으나 인물에 대한 공격·부상·무기·도박·사용자 간 경쟁은 없다. 최종 빌드가 바뀌면 재검토한다.
- [ ] App Privacy, 개인정보처리방침, Xcode privacy report를 실제 빌드와 대조.
- [x] 심사 전화는 일본 국제 형식으로 입력했고 Apple 계정의 법적 주체 INTEREST LLC.를 확인했다.
- [ ] 실기기/TestFlight 검증 결과, 개인정보·지원 링크 동작, 모든 코스 플레이 결과 확보.

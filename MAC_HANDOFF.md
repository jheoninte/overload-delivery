# Mac 작업 재개 — 2026-12-03

브랜치: `codex/ios-release`

## 최신 변경

- iOS 청록 에나멜 패널·크림 테두리·입체 버튼, 압축된 정산/구매 배치.
- 지갑·정산·가격·부족금·도착 예상금·위로금에 SVG 금화와 굵은 숫자 적용. 구매 문구는 시각 표시에서 제거하고 접근성 이름은 유지.
- 결과 영수증이 있는 창의 우측 상단 닫기 제거. 일반 정비실 닫기와 하단 복귀는 유지.
- 붉은 느낌표 브레이크와 녹색 속도계/전진 화살표 가속. 기존 누름·해제·취소 입력 유지.
- iPhone/iPad Portrait 고정, iPad 전체 화면. safe-area 기반 상하·좌우 간격.
- Three.js 하늘·설산·숲·목조 배송소·트럭 재질과 세로 카메라 조정.
- iOS 아이콘 카탈로그와 생성·검증 스크립트 변경 포함.
- `src/game/audio/kit.ts`는 보관 중인 프로필 초안이다. 파일의 존재만으로 해당 오디오가 런타임에 연결되었다고 해석하지 않는다.

## Mac에서 실행

Mac의 기존 작업은 먼저 보존한다. Node.js 22 이상과 Xcode 26 이상으로 진행한다.

```sh
git switch codex/ios-release
git pull --ff-only origin codex/ios-release
npm ci
npm run ios:sync
npm run ios:check
npm run ios:open
```

`dist-ios/`, `ios/App/App/public/`, 로컬 Capacitor 설정·Xcode 사용자 상태·서명 파일은 Git에서 제외하므로 Mac에서 다시 생성한다. 서명·업로드 절차는 `IOS_RELEASE.md`를 참고한다.

## 검증과 남은 확인

- iOS TypeScript/Vite 빌드, 자산 복사, 패키지 일치·Portrait 설정 검사를 통과한 실행이 있다.
- 세로 UI 중간 버전에서 패키지/실제 적재·페달·ST01 배송/구매·저장/안전영역 브라우저 검사4개가 통과했다.
- **최신 재실행은 전체 통과가 아니다.** 패키지는 통과했으나 적재 후 출발 버튼 미활성화, 뒤쪽 일시정지 패널을 포함한 UI lint 경고, 검사 worker의 메모리 부족 종료가 발생했다. 이후 운영체제 셸에서도 메모리 초기화 오류가 관찰되었다. 각 실패의 원인을 모두 환경 문제로 확정하지 않았으며 Mac에서 단독 재검증이 필요하다.
- Mac 재검증: `npm test`, `npm run build:ios`, `npm run test:ios-browser`. 필요하면 `npx playwright install chromium`을 먼저 실행한다. 다른 자동 브라우저 검사와 병렬로 돌리지 않는다.
- `artifacts/ios-polish-*.png`, `ios-portrait-*.png`와 validation JSON에는 이전 실행 기록도 포함된다. 존재만으로 최신 소스 전체 통과를 의미하지 않는다.
- 모의 CSS 안전영역 검사와 실제 iPhone/iPad 검사를 구별한다. Portrait 잠금·WKWebView 입력·VoiceOver·텍스트 확대·GPU 성능·오디오 청음은 실기기에서 확인한다.
- 이 Windows 후속 작업에서는 Xcode 컴파일·서명·Archive·TestFlight 업로드를 수행하지 않았다. 기존 Mac 릴리스 로그는 해당 시점 기록이다.

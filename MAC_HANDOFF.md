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

### 2026-12-03 채팅 작업 통합 후 재검증

- GitHub `origin/codex/ios-release` 최신 상태를 fetch로 확인했다. 동일 폴더를 사용하는 채팅의 미커밋 변경인 압축 차고 UI, 웹 파비콘/홈 화면 아이콘, 관련 명세·브라우저 검사를 함께 반영했다. 기존 iOS 아이콘·그래픽·화물 적재 작업은 기존 커밋에 보존되어 있다.
- `npm test` 47개, `npm run build`, `npm run build:ios`, `npm run ios:check`, `npm run test:ios-browser` 4개가 통과했다. iOS preview의 load/idle/input 스모크도 console error·예외·크래시 없이 통과했다.
- 아래의 과거 브라우저 실패 기록 이후 위 4개 검사가 이번 실행에서 모두 통과했다. 실기기·Xcode 검증 범위는 변하지 않는다.
- 사운드 채팅에서 중단된 `src/game/audio/kit.ts` 초안은 기존 커밋 `bd3efbe`에 보존되어 있으며 런타임 연결 완료로 간주하지 않는다.

- iOS TypeScript/Vite 빌드, 자산 복사, 패키지 일치·Portrait 설정 검사를 통과한 실행이 있다.
- 세로 UI 중간 버전에서 패키지/실제 적재·페달·ST01 배송/구매·저장/안전영역 브라우저 검사4개가 통과했다.
- 과거 재실행에서는 패키지는 통과했으나 적재 후 출발 버튼 미활성화, 뒤쪽 일시정지 패널을 포함한 UI lint 경고, 검사 worker의 메모리 부족 종료가 발생했다. 이후 운영체제 셸에서도 메모리 초기화 오류가 관찰되었다. 각 실패의 원인을 모두 환경 문제로 확정하지 않았다. 이번 통합 후 재검증은 위 기록처럼 4개 모두 통과했으며 Mac에서도 단독 재검증한다.
- Mac 재검증: `npm test`, `npm run build:ios`, `npm run test:ios-browser`. 필요하면 `npx playwright install chromium`을 먼저 실행한다. 다른 자동 브라우저 검사와 병렬로 돌리지 않는다.
- `artifacts/ios-polish-*.png`, `ios-portrait-*.png`와 validation JSON에는 이전 실행 기록도 포함된다. 존재만으로 최신 소스 전체 통과를 의미하지 않는다.
- 모의 CSS 안전영역 검사와 실제 iPhone/iPad 검사를 구별한다. Portrait 잠금·WKWebView 입력·VoiceOver·텍스트 확대·GPU 성능·오디오 청음은 실기기에서 확인한다.
- 이 Windows 후속 작업에서는 Xcode 컴파일·서명·Archive·TestFlight 업로드를 수행하지 않았다. 기존 Mac 릴리스 로그는 해당 시점 기록이다.

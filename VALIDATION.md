# Visual upgrade validation

## 경제 개편 검증 (2026-12-03)

- 단위·물리 테스트40/40 및 strict TypeScript/Vite 빌드 통과. 화물별 가치, 소수 합계, 재도전60%, 정상/추가/실패 보상의 중복 방지, 기존 저장 호환을 확인했다.
- 경제 브라우저2종에서 광고 응답 false/예외/true, 광고 중 정지·음소거, 새로고침 후 수령 상태, 구매 피드백, 모바일 무료 연습 표시를 확인했다. SDK는 테스트 응답이며 실제 광고 송출 검증은 아니다.
- 기존16개 브라우저 시나리오는 전체 실행14개 통과 후 중단된 되감기·소형 터치2개를 각각 재실행해 통과했다. 전체16개가 단일 실행에서 통과했다는 의미는 아니다. 이후 Ghost 적재 검증은 아래 별도 기록을 따른다.
- 데스크톱·세로·작은 가로 화면에서 Oil UI lint 경고0. 독립 시각/UX 리뷰 후 구매 행의 장착 완료 표시와 작은 가로 화면의2배 버튼 공간을 보완했다. 최종 가로 영수증·광고 대기·광고 미완료 화면을 직접 확인했다. 근거는 `.oil-ui/economy-audit/`, `.oil-ui/economy-review/`, `artifacts/economy-*.png`다.
- 마지막 소수 합계 수정 후 스모크 재실행 통과: 로딩·3초 대기·6초 혼합 입력 중 콘솔 오류·예외·충돌 없음. 해당 수정은 단위 테스트와 빌드로도 확인했다.
- 현재 화물 구성에서15코스 전량 배송 합계65,327코인, 전부2배는130,654코인이다. 제공 표와의 차이와 안전 배송 범위는 `ECONOMY_BALANCE.md`에 기록했다. 기본 보상값은 유지하며 권장Lv8을 입장 조건으로 강제하지 않는다. 반복 플레이 가능 여부와 물리 난이도 적절성은 별개의 검증 항목이다.

- `npm test`: 33/33. 기존 트럭·코스·부품·경제·되감기30개에 오디오 옵저버의 물리 동일성·휴식 시 침묵, 파손/되감기 후 재파손음, 광고/사용자/숨김 음소거 독립성3개를 추가했다.
- 브라우저 시나리오9종을 통과했다. 기존5종(포인터·키보드·터치·15코스 전환·ST04 주행·월드 교체 입력), 실제 차고 구매/잔액 부족/새로고침, 저장 접근 거절, Lv4·7·10 외형/터보/reduced-motion, 실제 ST01 배송→80코인 영수증→다음 코스→새로고침이다. 초기8종 실행에서 구매 테스트의 비활성 버튼 재클릭이 실패하여 해당 테스트를 수정하고 구매·외형2종을 재실행해 통과했다. 다음 코스 위치 수정 후 ST01 경로와 터보 후속 변경 후 외형 검사를 각각 다시 통과했다.
- 되감기를 포함한 브라우저11종 전체 실행에서10종 통과,1종은 작업 중 HMR로 페이지가 교체되어 중단됐다. 수정 완료 후 슬라이더 검사를 재실행해 통과했고, 최종 광고 입력 잠금 변경 후 되감기2종을 다시 통과했다. SDK 응답 fixture로 true/false/exception, 광고 중 물리 정지·음소거·모달 포커스 해제, 정지 복원·재개를 확인했다. 모바일은 무료 연습·재적재·history 초기화·reduced-motion을 확인했다. 낙하 재현은 테스트 응답에만 삽입한 명시적 fixture이며 제품 probe에는 쓰기 훅이 없다. 실제 광고 송출 성공의 근거는 아니다.
- 합성 오디오 후속 변경에서 전체 브라우저13종이 한 번에13/13 통과했다. 실제 OfflineAudioContext 신호의 음색·강도·RPM·음계·음소거·피크/24소스 상한과 키보드/터치 unlock·설정 저장·장치 거절을 추가 확인했다. 실제 주행의 엔진 활성/정지, 배송 콤보1회, 광고 중 모든 소스 정지·되감기음 연결도 통과했다. 이후 interrupted/closed 컨텍스트 복구를 보완하고 오디오3종을 재실행해3/3 통과했다(고유 브라우저 시나리오 총14종). `artifacts/audio-validation.json`은 측정치, `sound-demo.wav`는9초 비교 샘플이며 실제 스피커 청음 검증을 뜻하지 않는다.
- `npm run test:smoke`: 로딩, 3초 대기, 6초 혼합 입력에서 콘솔 오류·예외·충돌 없음.
- `npm run build`: strict TypeScript + Vite production build 통과. 전체 배포 디렉토리는1MB 미만이며 Three.js, Planck, 라이선스와 WebGL 미지원 대체 이미지를 포함한다.
- Production preview: 외부 리소스 요청 0, 브라우저 오류 0, 개발 probe 제거 확인. WebGL 비활성 Chromium에서도 대체 장면·안내를 확인했다.
- Oil UI 화면 검사: 데스크톱·모바일에서 콘솔 오류, 가로 넘침, 이미지 로딩 실패 없음. 초기 11px 미만 보조 텍스트 지적은 수정했다.
- 15개 스테이지 최종 화면 검사: 1440×900, 390×844, 640×360 모두 issues/lint 0. 모바일 코스 선택 글자를 16px로 조정해 iOS 포커스 확대 원인을 해소했다. 근거는 `.oil-ui/stages-final/report.json`과 같은 폴더의 화면 캡처다.
- 정비실 화면 검사도1440×900, 390×844, 640×360 모두 issues/lint 0 (`.oil-ui/upgrades-final/`). 독립 시각 리뷰8/10 후 가로 첫 구매 가시성·트럭 구도·위계를 보완했고, 독립 UX 검토는 실제 배송 정산을 완료했다. 지적된 다음 코스 위치를 영수증 바로 아래로 수정했다. 독립 검토 기록은 `.oil-ui/upgrades-review/visual.md`, `ux.md`다.
- 기존 HUD에 스피커 버튼을 추가한 후1440×900,390×844,640×360의 Oil UI 검사도 issues/lint0이며 직접 화면을 확인했다 (`.oil-ui/audio-final/`). 작은 기존 스타일 재사용 변경으로 별도 독립 리뷰는 하지 않았다.
- 실패 팝업도1280×800, 390×844, 640×360에서 Oil UI 원본 `lintPage()`를 실제 열린 상태에 실행해 가독성 경고0·넘침 없음 (`.oil-ui/rewind-audit/`). 독립 시각 리뷰는 차단 문제 없음, 버튼의 시간과 가용 기록 일치를 권고하여 반영했다. 독립 UX는 실제 ST01 배송을 완료했으나 자연 실패가 없어 되감기 자체는 미검증이다. `.oil-ui/rewind-review/visual.md`, `ux.md`에 범위를 구분한다.
- 독립 시각 리뷰: 수정 전 7/10. 트럭·화물 재질·그림자는 보존하고 세로의 장면 크기, 작은 가로의 패널 겹침, 반복 숲을 수정했다. 후속 이미지 확인에서 두 반응형 차단 문제가 해소됐고 구체적 겹침은 없다고 확인했다. 최종판의 새 점수를 주장하지 않는다.
- 독립 UX 검토: 적재→출발→약 60m 운반 경로 완료. 작은 세로 화물의 선택 크기 지적은 확대 구도와 22px 터치 보완 선택 반경에 반영했다.

## Limits

격리된 헤드리스 Chromium 주행 측정에서는 자동 품질 하향 후에도 12–14 fps가 관측됐다. 이는 실제 이용 기기의 GPU 성능 측정이 아니며, 실기기 프레임 예산 달성은 아직 확인하지 않았다. 물리 60 Hz와 렌더링 fps를 구분한다. 실제 GPU와 저사양 모바일에서 성능 확인이 필요하다. 근거는 `.oil-ui/performance.json`에 보관한다.

RPM 엔진·재질별 충돌·유리 파손·코인 콤보·되감기 합성음과 SDK 어댑터를 구현했다. 실제 Poki 광고 송출·실기기/Safari 청취 품질·무한 모드·장시간 안정성은 미검증/범위 밖이다. SDK 공식 문서 서버는HTTP522로 접근 실패했다. 모든 후반 적재/업그레이드 조합, 첫3분 몰입·광고 전환율을 입증한 테스트는 아니다. `STAGES.md`, `UPGRADES.md`, `REWIND.md`, `AUDIO.md`에 실제 구현과 한계를 구분한다.

오디오 적용 당시 기본 배포 디렉토리는954,355바이트다. 이전 되감기 빌드945,499바이트보다8,856바이트 증가했으며, 외부 오디오 파일은0바이트다.432,044바이트의 비교 WAV는 artifacts에만 있어 배포물에 들어가지 않는다.

서스펜션 외형 후속 보정은 실제 포인터 적재/주행/정지와 Lv4·7·10 모델 브라우저2종 통과 후 연결점 간격을 소폭 보완했다. 최종 데스크톱·모바일 화면을 직접 확인하고 strict 빌드·스모크 검사를 통과했다. 물리 파일은 변경하지 않았으며 새 물리 테스트는 추가하지 않았다. 대표 화면은 `artifacts/suspension-refined-desktop.png`, `suspension-refined-detail.png`, `suspension-refined-mobile.png`다.

대표 화면: `artifacts/visual-upgrade-desktop.png`, `visual-upgrade-driving.png`, `visual-upgrade-390.png`, `visual-upgrade-640.png` 및 `*-tuning.png`. 독립 리뷰와 임시 증거는 `.oil-ui/`에 보관한다.


## Ghost 적재 검증 (2026-12-03)

- 단위 테스트 40/40 통과. 기존 물리·코스·경제·되감기·오디오 회귀에 고스트의 비활성 충돌, 겹침·경계 거부, 놓는 순간 재검사, 기존 적재물에 충격 없이 통과, 회전·배치 속도·안전 복귀 검사를 포함한다.
- 관련 기존 브라우저 6종 통과(키보드/터치 오디오, 모바일 보상·되감기 재적재, 월드 교체 직후 포인터, 마우스 적재·회전·주행·정지, 소형 터치 레이아웃). 새 Ghost 시나리오 2/2 통과: Space 회전 중 비일시정지·무효 드롭·pointercancel과 모바일 0.9m 오프셋·두 번째 손가락 회전·정상 적재·버튼 숨김. 전체 브라우저 스위트 재실행을 뜻하지 않는다.
- 모바일 테스트에서 CDP touchEnd 대상과 두 번째 터치의 click 생략 경로를 확인해 테스트 이벤트 대상과 제품의 pointerdown 회전을 수정했다. 최종 두 Ghost 시나리오를 재실행해 통과했다.
- 1280×800, 390×844 고스트 캡처를 시각 확인했다. 모바일 안내와 회전 버튼 간격을 수정하고 최소 8px 분리 검사까지 통과했다. 캡처: `artifacts/packing-desktop-ghost.png`, `artifacts/packing-mobile-ghost.png`. 터치는 Chromium 에뮬레이션이며 실기기 검증은 아니다.
- 최종 `npm run build` 및 `npm run test:smoke` 통과. 스모크 범위는 로드·3초 대기·6초 혼합 입력이며 콘솔 오류·예외·충돌 없음이다.
- Windows 샌드박스의 상위 경로 접근 제한 때문에 Vite 빌드·브라우저 실행은 승인된 제한 밖 명령으로 검증했다. 기존 되감기 브라우저 테스트의 Playwright assertion 메시지 인자 위치를 수정해 strict TypeScript 검사를 복구했다.


## 공개 UI·언어·모바일 검증 (2026-12-03)

- 일반 UI에서 디버그를 숨기고 재적재·언어·소리를 정지 화면으로 이동했다. 적재 시 비활성 페달과 주행 시 불필요한 출발 버튼을 숨긴다. 공개 빌드에서 `?debug=1`도 디버그/개발 연습 보상을 켜지 못한다.
- 단위 테스트42/42 통과. 언어 우선순위·지역 코드·SDK 미지원 언어의 영어 fallback·번역 placeholder 일치 검사를 포함한다.
- EN/FR/IT/DE/ES/TR과 KO의 안내·설정·코스15개·정비·정산·실패·되감기·접근성 이름을 연결했다. 저장 불가 환경에서는 세션 내 동작을 유지한다. 번역은 코드 작성 단계에서 제공한 것이며 별도 원어민 감수는 받지 않았다.
- production 정적 서버의7개 언어를 실제 Chromium390×844에서 검사했다. WebGL2 표시, 언어 선택 새로고침 유지, 개발 probe 제거, 디버그 비표시, 가로 넘침0, 오류0, 외부 요청0을 확인했다. 배포 파일은 약0.98MB다. `artifacts/release-production.json`과 `scripts/verify-release.mjs`가 근거다.
- 1440×900와390×844의 적재/설정/차고6장 최종 production 캡처와 Oil UI 검사에서 issues/lint0. 640×360,844×390,768×1024의 독일어 화면도 브라우저 테스트로 확인했다. 가로 안내가 트럭을 덮지 않도록 위로 이동했다.
- Oil UI 지침에 따른 독립 시각 리뷰 `/root/visual_release_review`는 모바일 모델 크기·소리 라벨·차고 가격 안내를 지적했다. 모바일 월드 확대, 중립적인 소리 라벨, 부족금14px 별도 행과 모바일 스크롤 중 닫기 고정으로 보완했다. 새로 캡처한 화면은 `.oil-ui/release-production/`, 리뷰는 `.oil-ui/release-final/visual-review.md`다.
- 독립 UX 리뷰 `/root/ux_release_review`는 실제 브라우저390×844에서 화물 적재→주행→140m 배송→30코인 영수증→다음 코스·잔액 유지를 완료했다. 초기1회 드래그 미스는 재현되지 않아 확정 제품 결함으로 분류하지 않았다. 근거는 `.oil-ui/release-final/ux-review.md` 및 같은 폴더의 ux-* 캡처다.
- production 스모크 통과(로드·3초 대기·6초 혼합 입력). 실제 폰/태블릿 기기 성능·스피커 청음·실광고 송출·전체15코스의 수동 완주는 별도 미검증이다.

- 최종 전체 브라우저 회귀22/22 통과(7.5분). 공개 UI·7개 언어·스마트폰/태블릿, 고스트, 정산·광고 응답 fixture, 되감기,15코스 전환, 업그레이드, 실제ST01배송을 포함한다.

- Cloudflare Pages 공개 배포 완료: https://overload-delivery.pages.dev/ (배포 f423c3ff). 실사이트에서도7개 언어의 WebGL2·언어 저장·디버그/probe 제거·외부 요청0·오류0 및 스모크를 통과했다. 최종 배포 디렉토리982,128바이트. 정확한 배포 정보는 `DEPLOYMENT.md`, 실사이트 결과는 `artifacts/release-production.json`이다.


## 모바일 버튼 길게 누르기 수정 (2026-12-03)

버튼과 자식 요소·게임 캔버스에 user-select/-webkit-user-select:none 및 -webkit-touch-callout:none을 적용했다. 버튼의 contextmenu/selectstart/dblclick 기본 동작을 차단한다. 기존 touch-action:manipulation(일반 버튼)과 none(페달/회전/캔버스)은 유지한다. 문서 전체의 확대를 금지하는 viewport 설정은 추가하지 않았다.

모바일 Chromium 회귀: 실제 터치 적재→출발→페달을1300ms 이상 길게 누르기에서 가속 유지, 텍스트 선택 없음, viewport 배율1, 메뉴 이벤트 취소, 손을 뗀 뒤 가속0, 더블탭 후 배율1, 정지/재적재 탭 작동을 통과했다. 초기 headless-shell은 페이지 생성 전에 크래시해 별도 Chromium 채널로 실행했다. 이는 실제 iOS의 확대경을 직접 검증한 결과는 아니다.

빌드·production 스모크 통과 후 Cloudflare Pages 배포59ad77ff에 반영했다.

## 그래픽·적재 편의 수정 (2026-12-03)

- 고정 물리·경제·저장·되감기·오디오·코스 단위 검사44/44 통과. 새 검사는 기본 짐칸의3개 한 줄 적재와 초기 가속 유지, 가장자리/바닥/쌓기 오차 보정, 큰 겹침/먼 위치 거부를 확인한다. 기존 테스트의 Lv10 길이 기대값은4.6m로 갱신했다.
- 관련 브라우저13개 시나리오를 통과했다(한 번에 전체 통과한 실행이 아니라 수정 후 실패 항목 재실행 포함). 마우스3개 한 줄 적재, 모바일 터치·회전·취소, 실제 주행·카메라·정지,15코스 월드 교체, 차고 구매·저장 거부·Lv4/7/10 외형, 실제ST01배송·코인 새로고침 보존을 확인했다. 차고 구매 테스트의 이전2.55m 기대값은3.62m로 갱신했다.
- 그래픽 회귀 검사는5종 화물의 렌더 픽셀 밝기, 저사양 전환 전후 그림자 픽셀 변화, 그림자 해제 상태, 월드 재구성과 Ghost 적재 복귀를 검사한다. 검사 fixture에서 공중에 나란히 놓은 다른 화물이 동시에 짐칸으로 떨어지는 문제를 월드 초기화로 분리한 뒤 재실행해 통과했다. 제거된 그림자 API 경고·콘솔 오류도 없어야 한다.
-1280×800/390×844의 실제3개 적재 화면을 시각 확인했다. 모바일은 시야 너비14.2m로 트럭 전면 잘림을 줄였다. `artifacts/packing-wide-bed-desktop.png`, `packing-wide-bed-mobile.png`, `graphics-low-quality-verified.png`를 보관한다.
- strict TypeScript·Vite 빌드 및 개발 서버 스모크 통과. Chromium 에뮬레이션과 자동 물리 검사이며, 실제 사용자 기기에서의 원래 검은 화면 재현이나15코스 모든 적재 조합 완주를 뜻하지 않는다.
- 최종 production 로컬7개 언어 검사·스모크 통과 후 Cloudflare Pages `09f638d3` 배포 완료. 공개 주소의 JavaScript/CSS 참조가 로컬 검증 빌드와 일치하며, 실사이트7개 언어에서 WebGL2·언어 저장·디버그/probe 제거·외부 요청0·콘솔 오류0을 확인했다. 용량982,857바이트. 로컬 검사 근거는 `artifacts/graphics-production-local.json`, 실사이트 검사는 `artifacts/release-production.json`이다.

## 적재 윤곽선 발광 폴리싱 (2026-12-03)

- strict TypeScript·Vite 빌드 통과. 물리·입력·적재 판정을 변경하지 않은 표현 작업이다.
- 관련 브라우저6/6 통과: PC1280×800·모바일 크기390×844의 가능/불가 발광·정지 포인터의 위치 유지·모션 감소·놓기 복귀, 기존3개 한 줄 적재·회전·무효 드롭·pointercancel·실제 터치,5종 재질/저사양 전환 회귀를 포함한다. `artifacts/highlight-{1280,390}-{valid,invalid,reduced,released}.png`를 보관한다.
- 녹색/빨간색의 실제 PC·모바일 캡처를 확인했다. 밝은 숲과 어두운 배송소 앞에서도 중심선·색선·halo를 구별하며, 상자 면과 수직 점선이 읽힌다. 새 full-screen bloom이나 그림자 효과는 없고, 고정 크기의 선 버퍼를 재사용한다.
- 최종 production 빌드 스모크 통과(로드·3초 대기·6초 입력, 콘솔 오류/예외/크래시0). 실기기 성능·모션 감상 검증을 뜻하지 않는다.
- Cloudflare Pages `cab6b799` 배포 완료. 공개 주소가 검증한 새 JavaScript/CSS를 제공하며,390×844에서 실제 마우스 입력으로 녹색→빨간색→녹색→놓기 후1/4개 적재까지 통과했다. 콘솔 오류0, 배포 크기1,011,725바이트. `artifacts/highlight-live-validation.json`과 `highlight-live-{valid,invalid}.png`에 근거를 보관한다. 실제 터치 조작은 앞의 개발 브라우저 회귀에서 별도로 검사했다.

## iOS 패키징 검증 — 2026-12-03

`codex/ios-release`, Bundle ID `com.interest.overloaddelivery`에 Capacitor 앱 프로젝트와 전용 production 빌드를 추가했다.

- 최종 단위 테스트47개 통과. 새 수명주기 테스트3개는 네이티브 비활성/웹 가시성의 독립 처리, 초기 상태 응답 경합, page cache 복귀를 검사한다.
- 관련 개발 브라우저11시나리오에서 모바일·언어·오디오·되감기와 새 네이티브 브리지 모의 입력 해제를 확인했다. 최초 오디오1건은 Vite 의존성 갱신 중 페이지 재로딩으로 중단되었고, 오디오/수명주기5건 재실행은 모두 통과했다.
- iOS production 브라우저1시나리오 통과: WebGL2, 개발 probe/디버그 숨김, 주입된 Poki SDK 미호출, 외부 요청0·오류0, 언어/소리 저장, 이미 로드한 게임의 오프라인 조작.
- 375×667,844×390,768×1024에서 독일어 설정 링크의44px 이상 터치 높이와 가로 잘림 없음을 확인했다. 캡처를 직접 검토해 가로 화면 버튼/링크 흐름을 보정했다. `artifacts/ios-settings-*.png`는 Chromium 캡처다.
- `npm run build`, `npm run ios:sync`, `npm run ios:check` 통과. 로컬 웹 payload1,027,440바이트. 복사본과 원본 해시, Bundle ID, SPM 고정 버전, SDK/probe 제외, RGB1024 앱 아이콘 검사 통과.
- 최종 iOS production 스모크: load/idle3초/input6초, 콘솔 오류·예외·충돌0.
- Capacitor 프로젝트 생성·동기화는 tar8.1.0 override로 수행했고 의존성 설치 후 npm audit 보고 취약점0.

근거: `artifacts/ios-package-validation.json`, `artifacts/ios-readiness-validation.json`, `artifacts/ios-package-portrait.png`, `artifacts/ios-package-landscape.png`, `artifacts/ios-settings-375.png`, `artifacts/ios-settings-844.png`, `artifacts/ios-settings-768.png`.

네이티브 이벤트는 브라우저에서 모의 브리지로 검사했다. 이 결과는 실제 WKWebView 수명주기·광고·실기기 청음·모든 코스 클리어·Xcode 컴파일·TestFlight 성공을 입증하지 않는다. `.github/workflows/ios.yml`의 unsigned Mac 빌드는 추가했으나 원격 실행하지 않았다. 서명/IPA/스토어 제출은 아직 없다.

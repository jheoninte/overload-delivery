# Cloudflare Pages — Overload Delivery

공개 주소: https://overload-delivery.pages.dev/

한국어 시작 주소: https://overload-delivery.pages.dev/?lang=ko

게시 시각 기준일: 2026-12-03 (Asia/Seoul)
프로젝트: overload-delivery / production branch: main
현재 배포: https://cab6b799.overload-delivery.pages.dev/

최신 적재 윤곽선 폴리싱: 녹색/빨간색 발광 윤곽선, 고정 픽셀 굵기·대비 테두리·밝은 중심,0.22초 상태 전환 강조·1.8초 halo 맥동, 모션 감소 시 정적 발광,2.2px 허용 위치 점선을 반영했다. 빌드·관련 브라우저6종·production 스모크 통과 후 배포했다. 공개 주소의 asset 참조 일치와 모바일 크기에서 가능→불가→가능→실제1개 적재를 확인했으며 콘솔 오류0이다. 배포 크기는1,011,725바이트이고 근거는 `artifacts/highlight-live-validation.json`, `highlight-live-valid.png`, `highlight-live-invalid.png`다.

직전 그래픽·적재 편의 수정(`09f638d3`): PCF 그림자 호환성 및 저사양 전환 셰이더 갱신, 금속/드럼통 명암 보정, 기본3.5m–Lv10 4.6m 짐칸과 작은 적재 오차 보정, 모바일14.2m 시야를 반영했다. 기존 코인·업그레이드 저장을 보존한다. 당시 배포 디렉토리982,857바이트이며 단위44종·관련 브라우저13시나리오(수정 후 재실행 포함)·로컬 production7언어 검사·production 스모크를 통과한 빌드다.

배포 후 공개 주소에서도 새 빌드의 asset 참조 일치,7개 언어의 WebGL2·언어 저장·디버그/probe 제거·외부 요청0·콘솔 오류0을 확인했다.

정적 산출물 `dist/`만 업로드했다. 서버를 계속 켜둘 필요가 없다. 게임 진행과 언어·소리 선택은 해당 브라우저 localStorage에 저장되므로 기기 사이에서 자동 동기화되지는 않는다. 기본 공개 빌드는 Poki SDK를 외부에서 로드하지 않으며 광고가 없는 환경에서도 플레이된다. 개발 연습 광고 보상은 일반/공개 빌드에서 숨긴다.

재배포: `npm run build`, 이후 `npm run deploy`. Pages 로그인은 공식 Wrangler 기기 인증을 사용했다. OAuth 자격증명은 Wrangler가 관리하며 저장소나 게임 빌드에 포함하지 않는다. 최신 CLI가 Pages 생성 명령을 Workers로 전환하여 최초 생성에만 `pages project create overload-delivery --production-branch main --force`를 사용했다. 생성 후에는 일반 Pages deploy를 사용한다.

공개 주소 검사: `node scripts/verify-release.mjs https://overload-delivery.pages.dev`. 검증 결과는 `artifacts/release-production.json`에 저장한다. 이 검사는 모바일 Chromium 에뮬레이션이며 실기기·원어민 번역 감수·실광고 인증을 대신하지 않는다.

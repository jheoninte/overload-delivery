# 게임 개발 지침

## 개발 명세와 마일스톤

사용자가 제공한 프로젝트 명세는 `PROJECT_SPECIFICATION.md`에 보관한다. **Milestone 1 이후 그래픽·물리·15개 코스·업그레이드·되감기·합성 게임 오디오 요청이 추가되었다.** 기존 M2/M3 기능과 rewardedBreak 연결에 RPM 엔진·재질 충돌·유리 파손·정산 콤보·되감기음을 연결한다. 보상 공식은 스테이지 기본 보상 × 도착 화물 적재 배수다. 안전 로프·광고2배·상업 광고·무한 모드는 별도 요청 전 확장하지 않는다. 업그레이드는 `UPGRADES.md`, 되감기는 `REWIND.md`, 오디오는 `AUDIO.md`를 따른다. 외부 음원0바이트를 합성 코드/런타임 메모리0으로 표현하거나 실제 광고·실기기 청음 검증을 주장하지 않는다.

1. **Milestone 1 — Physics Sandbox**: Vite + strict TypeScript + Planck, 실제 WheelJoint 서스펜션 트럭, 드래그 가능한 상자, 경사 지형 1개, 부드러운 카메라. 우측 상단 디버그 슬라이더에서 서스펜션 주파수·감쇠와 상자 마찰력을 실시간 변경한다. 고정 물리 스텝 1/60초, velocityIterations 10, positionIterations 8을 사용한다.
2. **Milestone 2 — Visuals & Juice**: Toy-Box 렌더러 고도화, 패럴랙스, 드라이버·스프링 연출, 파티클, Web Audio, 되감기 버퍼.
3. **Milestone 3 — Progression**: 5가지 화물, 15개 스테이지, 차고·업그레이드·저장.
4. **Milestone 4 — Poki Polish**: SDK와 광고 수명주기, 모바일·태블릿 완성도, 6개 언어, 배포 용량·호환성 검증.

다음 마일스톤 기능은 별도 요청 전 구현하지 않는다. 기본적인 렌더링, 입력, 일시정지·초기화 및 디버그 UI는 Milestone 1 검증에 포함한다.

최신 경제 후속 요청은 위의 이전 보상식·광고2배 보류를 대체한다. `economy.ts`에서 화물별 가치 합계 × 개수 배수 × 재도전60%를 계산한다. 실패 위로금은 다시 적재를 선택할 때 한 번, 결과2배는 SDK true 응답 또는 명시적인 개발 무료 연습에서 추가분을 한 번만 지급한다. 기존 저장은 보존한다. 반복 플레이로 성장해 돌파하는 것도 사용자가 허용했으므로 제공 baseReward를 유지하고 Lv8 필수 제한을 만들지 않는다. 정책은 `ECONOMY.md`, 코드 생성표는 `ECONOMY_BALANCE.md`를 따른다. 실제 광고 송출과 모든 코스 클리어를 보증하지 않는다.

사용자가 기존 단순 Canvas2D 그래픽을 거절했으므로 표현 계층은 Three.js WebGL 기반 2.5D 미니어처로 교체한다. Planck 물리 계층과 고정 시간 간격은 유지한다. 현재 방향은 `VISUAL_DESIGN.md`, 효과 예산은 `FEEL_TUNING.md`를 따른다. 원본 명세의 초기 Canvas2D·팔레트보다 이 후속 아트 요청이 우선한다.

스테이지 단일 원본은 `src/game/levels/stages.ts`다. `TerrainProfile`의 같은 샘플과 gap 정보로 충돌·렌더링을 구성한다. 전환 때 월드·화물·동적 지형 모델을 교체하고 이전 GPU 자원을 해제한다. ST15 황금 VIP와 광고 계획은 `STAGE_BALANCE`에 보존한다. 게임 코인은 실제 정산한다. 되감기는 실제 SDK의 true 응답 또는 명시적인 개발 전용 무료 연습에서만 허용하며 실광고 검증·현금 지급을 주장하지 않는다. 코스 문서는 `STAGES.md`를 참고한다.

이 프로젝트는 아래 게임 및 UI 디자인 스킬을 기반으로 개발한다. 스킬은 `.agents/skills/`에 설치되어 있다. 작업에 해당하는 `SKILL.md`와 필요한 참조 문서를 읽고 적용한다.

- `directing-game-visuals`: 시각 방향, 색상 역할, 화면 구성, 전투 가독성을 설계할 때 적용한다. 결정 사항은 `VISUAL_DESIGN.md`에 기록한다.
- `maximizing-game-feel`: 작동하는 액션과 충돌 판정을 확보한 뒤 조작 반응, 타격 피드백, 연출을 개선할 때 적용한다. 표현 효과와 실제 게임 판정을 구분한다.
- `generating-dot-assets`: 이미지 생성 기반 픽셀 에셋이 필요할 때 적용한다. 생성 도구와 ImageMagick을 확인하고 원본과 최종 스프라이트를 구분해 보관한다.
- `styling-web-game-typography`: 게임 텍스트와 HUD를 구현할 때 적용한다. 초기에는 시스템 폰트를 사용하고, 외부 폰트를 채택하면 출처와 라이선스를 함께 관리한다.
- `smoke-testing-web-games`: 브라우저 실행에 영향을 주는 구현을 완료한 뒤 적용한다. Node.js 18 이상과 프로젝트에서 사용할 수 있는 Playwright/Chromium이 필요하다. 스모크 테스트와 실제 플레이 검증을 구분한다.

## 타이틀 화면, 카드 모달, HUD

- `frontend-design`: 타이틀 화면, 선택 카드, 모달, 리워드 광고 HUD의 미학적 방향과 레이아웃을 정할 때 적용한다. 게임의 소재와 시각 방향을 바탕으로 구체적인 선택을 한다.
- `oil-ui`: UI 디자인과 리뷰에 적용한다. 실제 데스크톱·모바일 브라우저 화면으로 확인하고, 사용자가 디자인 비교를 요청하면 서로 구별되는 시안을 나란히 제시한다. 부속 도구와 참조 자료는 해당 스킬 폴더에 함께 설치되어 있다.
- `ui-ux-pro-max`: UI 구현 전에 필요한 스타일·색상·타이포그래피·UX 지침을 로컬 검색한다. 검색 결과는 게임 콘셉트와 기존 디자인에 맞는지 검토한 뒤 적용한다. 검색 명령은 프로젝트 루트에서 `python .agents/skills/ui-ux-pro-max/scripts/search.py "검색어" --domain ux` 형식으로 실행할 수 있다.

게임 전체의 색상 역할과 플레이 가독성은 `VISUAL_DESIGN.md`를 기준으로 UI와 일치시킨다. 외부 폰트 채택과 배포 라이선스는 `styling-web-game-typography` 지침을 따른다. 스킬별 권고를 검토해 하나의 일관된 디자인으로 구현한다.

사용자가 정한 게임 콘셉트와 제약을 우선한다. 스킬 설치만으로 특정 제목, 장르, 엔진, 이미지 생성 방식이 확정되었다고 가정하지 않는다.

스킬 출처:

- https://github.com/abagames/agentic-gamedev-skills
- https://github.com/anthropics/skills/tree/main/skills/frontend-design
- https://github.com/oil-oil/oil-ui
- https://github.com/nextlevelbuilder/ui-ux-pro-max-skill

# PROJECT SPECIFICATION: OVERLOAD DELIVERY (Poki Web Game)

You are a senior HTML5/WebGL game engineer and technical artist building **"Overload Delivery"**, a high-craft 2D physics cargo-stacking & delivery driving game designed specifically to pass **Poki** curation and maximize Pure Game Time, Replayability, and Rewarded Ad engagement.

**CRITICAL QUALITY MANDATE:**
Poki rejects generic, stiff, or "AI-assembled" prototypes. Every mechanic must prioritize **tactile Game Feel (Juice), deterministic physics stability, instant 3-second comprehension, and crisp stylized visuals**.

---

## 1. TECH STACK & ARCHITECTURE
- **Language & Build:** TypeScript + Vite (strict mode, zero runtime CDN dependencies).
- **Rendering:** HTML5 Canvas 2D with DevicePixelRatio (HiDPI) crisp scaling.
- **Physics Engine:** `planck` (Planck.js / Box2D port) for rock-solid rigid-body stacking and true `WheelJoint` spring suspension. (Do NOT use naive custom physics; use fixed timestep `1/60` with `velocityIterations: 10`, `positionIterations: 8`).
- **Audio:** Procedural Web Audio API synthesizer (`src/audio/sfx.ts`) — zero external MP3/WAV bloat, instant load, pitch-modulated engine RPM and collision impacts.
- **Target Bundle Size:** Total initial build **< 5 MB** (ideally < 2 MB). All assets/fonts bundled locally.

### Recommended Folder Structure
- `src/main.ts` — Bootstrap, DPR resize, input lock, PokiSDK init
- `src/sdk/poki.ts` — PokiSDK wrapper + local mock fallback
- `src/i18n/locales.ts` — EN, FR, IT, DE, ES, TR (under 30 short strings)
- `src/game/physics/` — Planck world, Truck builder (`WheelJoint`), Cargo factory, Terrain generator
- `src/game/render/` — Procedural Toy-Box renderer, Parallax background, Particle system, Dynamic camera
- `src/game/audio/` — Procedural engine sound, thuds, glass shatter, coin/combo chimes
- `src/game/levels/` — 15+ hand-crafted terrain & cargo stage definitions (JSON/TS)
- `src/game/state/` — Save data (`try/catch` localStorage), Upgrade economy, State machine (`LOADING_DOCK` -> `DRIVING` -> `RESULT` -> `GARAGE`)

---

## 2. CORE GAMEPLAY LOOP & MECHANICS

### Phase 1: Loading Dock (Risk vs. Reward Packing)
- The truck sits parked at a cozy loading dock. A staging tray shows 4–8 cargo items for the current stage.
- **Controls:** Drag & drop cargo directly onto the truck bed (Mouse or Touch). Tap `R` / on-screen rotate button (or right-click) to rotate 90°.
- **Cargo Archetypes (Distinct Physics & Visuals):**
  1. **Cardboard Box:** Light, medium friction, standard value.
  2. **Heavy Safe:** Very heavy (lowers center of gravity if placed at bottom, crushes fragile items), high value.
  3. **Fragile Glass Crate:** Medium weight, breaks if impact impulse > threshold, 2x value bonus if delivered intact.
  4. **Rolling Barrel:** Round shape (rolls unless wedged between boxes), medium-high value.
  5. **Tall Appliance (Fridge/TV):** Tall awkward center of mass, hilarious wobble, high value.
- **Risk/Reward Rule:** Player only needs **1 item** to press **GO**, but every additional item stacked multiplies payout (`1x`, `1.3x`, `1.7x`, `2.2x`, `3.0x`).
- **Pre-Departure Rewarded Ad Hook:** Optional glowing button: **"Safety Rope"** (adds a forgiving spring-tether holding the stack slightly tighter for 1 run) or **"Golden VIP Cargo"** (spawns a 3x value golden crate).

### Phase 2: Driving Delivery (2D Physics Skill)
- **Controls:**
  - Desktop: `D` / `Right Arrow` = Gas, `A` / `Left Arrow` = Brake/Reverse, `W/S` or `Up/Down` = Mid-air pitch tilt, `Space`/`ESC` = Pause.
  - Mobile/Tablet (auto-detected & forced on touch devices): Large ergonomic translucent left/right pedals at bottom corners.
- **Terrain Hazards:** Rolling hills, wooden plank bridges (slight flex), speed bumps, dirt ramps, mud pits (extra drag), and low overhangs.
- **Win Condition:** Cross the checkered finish arch and remain upright for `1.2s`. Surviving cargo in the bed (or touching truck) is tallied one-by-one with escalating pitch chimes.
- **Fail Condition:** Truck flips upside down for `2.0s`, falls into a pit, or loses 100% of cargo.
  - Offer **Rewarded Ad: "Rewind 5s"** (restores a rolling state snapshot taken every 0.5s!) OR instant **Retry** (triggers `commercialBreak()`).

### Phase 3: Garage & Upgrades (Retention Meta)
4 upgrades with **visible changes on the truck sprite**:
1. **Engine (Lv 1–10):** Higher torque & hill-climbing speed (adds bigger exhaust pipe/turbo).
2. **Suspension (Lv 1–10):** Tuned spring frequency & damping ratio (thicker colored coil springs).
3. **Truck Bed (Lv 1–10):** Longer bed & taller side rails (visibly extends cargo rack).
4. **Tires (Lv 1–10):** Higher friction & larger radius (chunkier off-road treads).

---

## 3. VISUAL DIRECTION, ART STYLE & GAME FEEL (JUICE)

### Art Style: "Tactile Toy-Box Vector"
- **Palette:** High-contrast, sunlit, joyful palette designed to pop in a tiny Poki animated thumbnail:
  - Sky: Warm daylight gradient (`#6EC6FF` -> `#DFF5FF` -> `#FFF6DC` near horizon) with soft drifting clouds.
  - Truck Chassis: Vibrant Coral-Red (`#FF5436`) with glossy highlight strip and dark charcoal-brown outline (`#26201D`, `2.5px` stroke — NEVER pure `#000000`).
  - Terrain: Lush layered grass (`#59C149` top strip, `#3D9E36` trim, `#8B5A3C` soil with subtle pebble pattern).
  - Parallax: 3 background layers (distant soft mountains, mid-ground pine trees/windmills, foreground grass tufts).
- **Procedural Character & Motion Details:**
  - Draw actual compressing/stretching zig-zag **coil springs** connecting chassis anchors to wheel hubs.
  - Draw a cute stylized **driver head with cap** inside the cab that bobs/tilts dynamically using a damped spring based on truck acceleration.
  - Animated spinning wheel rims + dirt/grass particle kicks proportional to wheel slip.
  - Exhaust smoke puffs scaling with engine throttle.

### Mandatory Game Feel (Juice) Checklist
- **Drop Impact:** Squash-and-stretch (`scaleX/Y` tween) + dust puff when placing cargo into the bed.
- **Dynamic Camera:** Smooth velocity look-ahead + subtle zoom-out as stack height increases or truck catches air.
- **Danger Telemetry:** When a cargo piece tilts > 35° or slips near the rear tailgate, show a tiny animated "!" wobble indicator so players feel the tension.
- **Impact Feedback:** Micro screen-shake + 30ms hit-stop + flying glass/wood particles when fragile cargo shatters.
- **Zero-Friction Flow:** No multi-screen menus. Opening the game places the player **directly at the live Loading Dock** with an animated hand icon pointing "Drag box -> Press GO".

---

## 4. POKI HARD REQUIREMENTS (STRICT COMPLIANCE)
1. **Aspect Ratio & Responsive Scaling:** Full-viewport canvas supporting `16:9` desktop (`640x360`, `836x470`, `1031x580` proportional scaling) AND full-screen mobile/tablet (auto-adapt layout, force touch controls on tablets).
2. **No External Requests:** Zero Google Fonts, zero CDN scripts, zero external image URLs. Use system sans-serif stack (`"Fredoka", "Nunito", system-ui, sans-serif`) or bundled subset `.woff2`.
3. **Incognito Safe:** Wrap ALL `localStorage.getItem/setItem` calls in `try { ... } catch {}`.
4. **No External Links / No Splash / No Ad-Block Nag:** Never detect ad blockers; keep game 100% playable if `PokiSDK` fails or ads are blocked.
5. **Prevent Parent Page Scroll:** Call `e.preventDefault()` on Arrow keys, Spacebar, and canvas touch events.
6. **Exact PokiSDK Event Lifecycle (`src/sdk/poki.ts`):**
   - Init: `PokiSDK.init()` -> when ready call `PokiSDK.gameLoadingFinished()`.
   - Start driving/packing: `PokiSDK.gameplayStart()`.
   - Pause / Win / Fail / Menu: `PokiSDK.gameplayStop()`.
   - Retry / Next Stage: `gameplayStop()` -> mute audio -> `await PokiSDK.commercialBreak()` -> unmute -> `gameplayStart()`.
   - Rewarded Ad (Rewind / Safety Rope / 2x Cash): `gameplayStop()` -> mute audio -> `const success = await PokiSDK.rewardedBreak()` -> unmute -> grant reward only if `success === true` -> `gameplayStart()`.
7. **Localization:** Detect language via `PokiSDK.getLanguage()`, map to `en`, `fr`, `it`, `de`, `es`, `tr`, fallback to `en`. Prefer icons over text everywhere.

---

## 5. DEVELOPMENT MILESTONES (BUILD INCREMENTALLY)
Do NOT dump an untested monolith. Build and verify in 4 clean milestones:
1. **Milestone 1 (Physics Sandbox):** Vite + TS + Planck.js truck with `WheelJoint` suspension, draggable cargo boxes, 1 hilly terrain, smooth camera. Verify stacking feels heavy, fun, and zero-jitter.
2. **Milestone 2 (Visuals & Juice):** Toy-Box vector renderer, parallax hills, coil springs, bobbing driver, particles, Web Audio engine/collision SFX, Rewind snapshot buffer.
3. **Milestone 3 (Progression & 15 Stages):** 5 cargo archetypes, 15 escalating stages with distinct terrain gimmicks, Garage 4-stat upgrade system + visual truck upgrades, `try/catch` save system.
4. **Milestone 4 (Poki Polish & Compliance):** `PokiSDK` wrapper + mock test HUD, responsive mobile/tablet controls, 6-language i18n, bundle size check (< 5 MB), zero-console-error verification.


## 후속 요청 — Ghost 화물 적재

MouseJoint 대신 드래그 화물을 충돌에서 제외하고 Three.js 반투명 고스트로 표시한다. 실제 화물 치수와 업그레이드 짐칸 경계, 센서 제외 AABB 검사를 통과한 위치만 배치한다. 유효 위치에는 수직 점선 가이드를 표시한다. PC 마우스와 모바일 터치(+Y 0.9m), R/Space/우클릭/모바일 버튼의 90° 회전, 기존 적재 화물 재배치를 지원한다. 무효 드롭과 입력 취소는 적재대의 빈 위치로 복귀한다. 배치 속도는 (0, -0.4)m/s이며 0.12초 (1.12, 0.88)→(1,1) 변형은 렌더링에만 적용한다. 적재 중 모터 0과 주차 토크를 유지한다. 바디 ID·VIP·보상·되감기 메타데이터는 유지한다.


## 후속 요청 — 공개 UI·다국어·스마트폰 웹 배포

디버그·불필요한 버튼을 일반 화면에서 숨기고 버튼과 글자의 가독성 및 그래픽을 폴리싱한다. 명세의 EN/FR/IT/DE/ES/TR을 지원하고 기존 KO도 유지한다. 언어는 저장된 선택, Poki SDK, 브라우저, 영어 기본값 순으로 결정하며 지원하지 않는 SDK 언어는 영어로 대체한다. 공개 빌드에는 개발 연습 보상을 노출하지 않는다. 스마트폰에서 접속할 수 있도록 사용자가 선택한 Cloudflare Pages에 정적 빌드를 배포한다. 이 우선 작업 이후의 출시 점검은 검증 범위를 명시하며 실기기·실광고 확인을 대신했다고 주장하지 않는다.

## 후속 요청 — 그래픽 오류와 적재 편의 (2026-12-03)

검게 보이는 상자·일부 오브젝트와 그래픽 깨짐을 수정하고, 짧은 적재함과 엄격한 배치 판정 때문에 적재가 불편한 문제를 개선한다. 기본 짐칸은 3.5m, Lv10은 4.6m로 확장하며 기존 레벨·비용·저장을 유지한다. 적재 중에만 작은 위치 오차를 보정하고 보정 결과를 Ghost에 그대로 보여준다. 주행 시 무게·마찰·전복·코스 장애물과 기존 보상식을 유지해 적재 편의와 운반 난이도를 구분한다. PCF 그림자 호환성, 저사양 전환 시 재질 셰이더 갱신, 금속·목재 화물의 명암과 모바일 화면 잘림을 확인한다.

## 후속 요청 — 적재 윤곽선 발광 폴리싱 (2026-12-03)

쌓을 수 있을 때의 녹색 윤곽선과 쌓을 수 없을 때의 빨간 윤곽선을 더 선명하고 빛나게 다듬는다. 화면 픽셀 기준 굵기·밝은 중심선·색 번짐·대비 테두리와 제한적인 상태 전환 광량 효과를 사용한다. 실제 Ghost 위치·회전·적재 유효 판정은 유지한다. 모션 감소에서는 정적인 발광을 사용하고 모바일·저사양 품질에서도 판독 가능해야 한다.
# iOS 출시 후속 요청 (2026-12-03)

기존 iOS 전용 `codex/ios-release` 브랜치에서 출시 준비를 수행한다. 사용자가 지정한 Bundle ID는 `com.interest.overloaddelivery`다. 앱 표시 이름은 `Overload Delivery`를 사용한다. 기존 물리·코스·성장·저장 정책을 유지하고 Capacitor의 로컬 WKWebView 패키징, 앱 수명주기, 네이티브 빌드와 웹 광고 분리, 출시 자료를 준비한다. 사용자 제공 개인정보처리방침은 https://www.comino.app/girl-privacy 이며 지원 이메일은 cs@comino.app, 담당자는 JUN IENTAE다. 서명·실기기·TestFlight/App Store 제출은 실제 Mac/Apple 계정 검증을 거쳐야 한다. 상세 구성과 남은 게이트는 `IOS_RELEASE.md`를 따른다.

## iOS 그래픽 UI 후속 요청 (2026-12-03)

사용자 첨부 시안 기준으로 iOS 버튼·UI 디자인과 실시간 게임 장면의 아트 품질을 높인다. 짙은 청록색 입체 패널, 크림 테두리와 안내 카드, 두께 있는 주황색 행동 버튼을 사용한다. 결과 화면은 영수증과 다음 스테이지 버튼의 상하 간격을 줄인다. 정비실 구매·레벨 표시와 설정·페달에도 같은 재질을 적용한다. 게임 장면은 푸른 하늘·구름·설산·숲·목조 배송소와 주황색 미니어처 트럭을 중심으로 개선한다. 기존 저장·경제·물리 규칙은 유지한다. Windows에서는 iOS 패키지 브라우저 검증과 로컬 웹 자산 복사까지 수행하며 네이티브 Xcode 빌드·실기기 품질 검증은 별도다.
## iOS 세로 전용과 조작 아이콘 후속 요청 (2026-12-03)

스마트폰을 세로로 들고 플레이한다. iPhone·iPad의 지원 방향을 Portrait로 한정하고 iPad는 전체 화면을 사용한다. iOS 가로 전용 UI와 카메라 보정을 제거한다. 상단 로고·설정·코스·지갑, 하단 조작판·페달·회전 버튼과 모달은 노치·홈 표시줄 safe-area에 여유를 더해 배치한다. 결과 영수증이 있는 팝업에서는 우측 상단 닫기 버튼을 제거하고 다음 스테이지·적재대 복귀로 이동한다. 일반 정비실의 닫기는 유지한다. 금액은 공통 금화 아이콘과 굵은 숫자로, 가격 버튼은 ‘구매’ 없이 아이콘·숫자로 표현한다. 브레이크는 원형 느낌표 아이콘과 붉은 버튼, 가속은 속도계·전진 화살표와 녹색 버튼이다. 페달 설명은 접근성 이름으로 유지한다. 저장·보상·입력 판정은 바꾸지 않는다.
## 정비실 팝업 간소화 후속 (2026-12-03)

우측 상단 코인 버튼으로 여는 팝업에서 ‘정비실’ 보조 제목과 즉시 장착/재적재 안내문, 장착 완료·장착 가능 등의 상태 문구를 제거한다. ‘내 트럭 키우기’는 가운데 정렬하고 보유 금화 아이콘과 숫자는 붙여 오른쪽 정렬한다. 각 부품의 구매 버튼은 제목과 같은 행 오른쪽에 배치하며 항목 상하 간격을 줄인다. 실제 구매·장착·적재 초기화·저장 동작은 유지한다.

## 2026-12-03 사용자 후속 요청 — iOS Google SDK
공식 AdMob 보상 광고, Firebase와 GA4를 연결하고 설정에서 선택적 분석 동의를 제공한다. 실제 SDK 완료만 보상을 허용한다. TestFlight에서 Google 테스트 광고로 검증하고 최신 원격 변경을 보존해 GitHub에 올린다. 상세 설정은 GOOGLE_SERVICES.md를 따른다.

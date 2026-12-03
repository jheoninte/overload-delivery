import { mkdirSync, writeFileSync } from 'node:fs';
import { STAGES } from '../src/game/levels/stages';
import { calculateDeliveryPayout, CARGO_VALUE_MULT, type RewardCargo } from '../src/game/state/economy';
import { UPGRADE_COSTS } from '../src/game/state/upgrades';

let minSafe = 0, maxSafe = 0, full = 0;
const rows = STAGES.map((stage) => {
  const pool: RewardCargo[] = [...stage.cargoPool, ...(stage.id === 15 ? ['vip' as const] : [])];
  const count = Math.max(1, Math.round(pool.length * .7));
  const sorted = [...pool].sort((a, b) => CARGO_VALUE_MULT[a] - CARGO_VALUE_MULT[b]);
  const low = calculateDeliveryPayout(stage.baseReward, sorted.slice(0, count), false).total;
  const high = calculateDeliveryPayout(stage.baseReward, sorted.slice(-count), false).total;
  const payout = calculateDeliveryPayout(stage.baseReward, pool, false).total;
  minSafe += low; maxSafe += high; full += payout;
  return { stage: stage.id, baseReward: stage.baseReward, cargo: pool, safeCount: count, safeMin: low, safeMax: high,
    full: payout, doubled: payout * 2, cumulativeSafeMin: minSafe, cumulativeSafeMax: maxSafe, cumulativeFull: full };
});
const costs = Array.from({ length: 10 }, (_, i) => ({ level: i + 1, allStats: UPGRADE_COSTS.slice(0, i + 1).reduce<number>((a, b) => a + b, 0) * 4 }));
const report = { policy: 'round(70% of cargo count), all possible surviving values bounded, first clear only; no physics/skill success assumption',
  rows, costs, totals: { safeMin: minSafe, safeMax: maxSafe, full, doubled: full * 2 } };
mkdirSync('artifacts', { recursive: true }); writeFileSync('artifacts/economy-balance.json', JSON.stringify(report, null, 2));
const md = [
  '# 경제 밸런스 계산표', '',
  '`npm run balance:report`로 현재 코스 데이터에서 생성한다. 초회 클리어 기준이며, 안전 주행은 화물 개수의70%를 반올림한 개수가 남았을 때 가장 저렴한/비싼 화물 조합의 범위다. 실제 운전 성공률을 뜻하지 않는다.', '',
  '| ST | 화물당 기본 보상 | 약70% 배송 개수 | 안전 보상 범위 | 전량 배송 | 전량 ×2 |',
  '| --- | --- | --- | --- | --- | --- |',
  ...rows.map((r) => `| ${r.stage} | ${r.baseReward} | ${r.safeCount} | ${r.safeMin}–${r.safeMax} | ${r.full} | ${r.doubled} |`), '',
  `15회 누적 안전 보상 범위: **${minSafe}–${maxSafe}**, 전량 **${full}**, 전량2배 **${full * 2}**코인.`, '',
  '| 전 스탯 목표 | 누적 비용 |', '| --- | --- |', ...costs.map((r) => `| Lv.${r.level} | ${r.allStats} |`), '',
  '## 해석', '',
  `ST14까지 안전 보상은 ${rows[13]!.cumulativeSafeMin}–${rows[13]!.cumulativeSafeMax}코인으로, 전 스탯Lv8 비용${costs[7]!.allStats}보다 적다. Lv8 입장/클리어 제한은 없으며, 재도전60% 보상과 실패 위로금으로 추가 성장할 수 있다. 사용자가 반복 플레이를 허용하는 방향으로 확인하여 기본 보상 수치는 유지한다.`, '',
  '제공 표와 차이: ST14/15는 기존 혼합 화물 구성을 유지했으므로 전량11934/18270코인이다. 원문의64895 합계와 달리 현재 실제 합계는65327이다. 안전 주행34018은 고정 지급액이 아니며 생존 화물 가치에 따라 달라진다. 실패2~3회가 모든 레벨의 업그레이드를 보장하지 않는다.', '',
  '계산식·저장·광고·위로금 정책은 ECONOMY.md, 업그레이드 성능은 UPGRADES.md를 따른다.', '',
];
writeFileSync('ECONOMY_BALANCE.md', md.join('\n'));
console.log(JSON.stringify(report.totals));
console.log(`All stats Lv8 cost ${costs[7]!.allStats}, Lv10 cost ${costs[9]!.allStats}`);

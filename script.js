'use strict';
/*
  북부대공 — HTML판 · script.js (동작)

  위에서 아래로 읽습니다.
    1. CFG          숫자표. 규칙 안에 숫자를 박지 않고 여기서만 고칩니다.
    2. 씨앗 난수     같은 씨앗이면 같은 마을이 됩니다.
    3. newState     처음 상태와 사람 · 모험가를 만드는 함수
    4. 규칙 함수     stepDay 와 그 안에서 부르는 것들. 화면(document)을 건드리지 않습니다.
    5. 명령 함수     영주가 누르는 단추 하나 = 함수 하나. 조건을 보고, 한 번에 바꿉니다.
                    집사에게 맡긴 일도 같은 함수를 부릅니다.
    6. 영주 칸의 셈  다음 목표 · 지금 할 일 (상태를 읽기만 함)
    7. 저장          save · load · 옛 저장 이어받기
    8. selfTest     콘솔에서 selfTest() — 규칙만 60년을 돌려 값이 깨지지 않는지 봅니다.
    9. 화면          render · 그림(캔버스) · 단추 잇기 · 시계 (document 가 있을 때만)

  ◆ 표시는 Rust 판 숫자표에 없어 AI가 정한 값입니다. 작가님이 바꾸실 수 있습니다.
*/

// ─────────────────────────────────────────────────────────────
// 1. CFG — 숫자표
// ─────────────────────────────────────────────────────────────
const CFG = {
  // 설명 페이지(explain.html)의 액자 속 게임은 주소에 ?demo 가 붙어, 진짜 판과 따로 저장한다
  saveKey: typeof location !== 'undefined' && /[?&]demo\b/.test(location.search) ? 'bukbu-html-demo' : 'bukbu-html',
  saveVersion: 2,
  logKeep: 60,

  // ── 시간 ──
  dayMs: 6000,                 // 하루_실제초 6 (1배일 때)
  seasonDays: 12,
  yearDays: 48,
  seasons: ['봄', '여름', '가을', '겨울'],
  speeds: [0, 1, 3, 8, 16, 32],
  maxStepsPerTick: 8,          // ◆ 창을 내려 두었다 돌아와도 한꺼번에 몰아 흐르지 않게

  // ── 시작할 때 ──
  startFood: 170, startWood: 60, startIron: 4,
  startFund: 10,               // ◆
  startHouseholds: 5,          // ◆ 처음 사는 가구
  startAdventurers: 3,

  // ── 가구와 사람 ──
  hhBase: 8,                   // 가구_기본
  hhPerHouse: 2,               // 가구_집당
  granaryBase: 300, granaryPer: 250,
  workAge: 12, adultAge: 16, elderAge: 60,
  fertileMax: 45,              // ◆ 아이를 얻는 나이의 끝
  birthDays: 60,               // 출산_평균일수
  kidsMax: 2,                  // 가구_아이상한
  elderDeath: 0.03,            // 노환_해마다 (예순부터 한 살마다)
  immigrantChance: 0.45,       // 유랑민_정착확률 (계절마다 한 번의 기회. 기회 = 1 + 작위 + 장터)
  income: { worker: 5, soldier: 7, knight: 12 },     // 벌이
  upkeep: { adult: 3, child: 2, elder: 2 },          // 씀씀이
  prosperPerAdv: 1.2, prosperMax: 2,                 // 주민의 벌이 배수
  youthAdvChance: 0.3, youthLeaveChance: 0.35,       // 청년_모험가확률 · 청년_떠남확률

  // ── 일과 먹을 것 ──
  gather: 2.0, gatherSeason: [0.9, 1.2, 1.5, 0.15],  // 채집 (눈썰미 5 기준)
  woodBase: 1.6, woodWinter: 0.7,                    // 벌목 (힘 5 기준)
  ironBase: 0.28, ironWinter: 0.6,                   // 채광
  fieldRate: 0.15,             // ◆ 밭 한 단계마다 채집 +15%
  sawmillRate: 0.15, mineRate: 0.2,
  woodShare: 0.6,              // ◆ 식량에 들지 않은 일꾼 가운데 나무로 가는 몫 (나머지는 철)
  foodStockDays: 25,           // ◆ 집사가 곳간에 쌓아 두려는 날 수 (겨울 열이틀을 넘기려고)
  eat: { adult: 1.0, child: 0.5, soldier: 1.1, knight: 1.2, adventurer: 1.2 },
  fuelWinter: 0.4,             // 땔감_겨울_1인
  starveAfter: 3, coldAfter: 2, starveDeath: 0.03, coldDeath: 0.03,
  exchange: { wood: 10, iron: 1.5, food: 10 },       // 살림 마석 1을 바꿔 받는 양
  marketRate: 0.1,             // 장터_시세
  fundKeep: 10,                // ◆ 집사가 먹을 것을 사려고 늘 남겨 두는 살림
  stewardEvery: 3,             // 사흘마다 시설을 본다
  soldierShare: 0.2,           // 어른 가운데 병사로 두는 몫

  // ── 사람의 힘 ──
  statMin: 3, statMax: 9,      // ◆ 힘 · 눈썰미 · 담력
  expHalf: 150,                // 경험_전력환산 (150이면 2배)
  expCap: 2.0,                 // 경험_전력상한 (병영 한 단계마다 +0.1)
  yardCapRate: 0.1,
  roleMul: { worker: 0.25, soldier: 1.0, knight: 1.8, adventurer: 0.9 },  // 범람을 막을 때
  knightDelve: 1.4,            // ◆ 기사가 구멍에 내려갔을 때의 배수
  soldierExpDay: 0.35, knightExpDay: 0.30,
  yardExpRate: 0.3, knightTeach: 0.15, knightTeachMax: 4,
  trainDays: 20, trainBase: 10, trainPerYard: 2, trainMax: 24,   // 훈련으로 닿는 힘+담력은 24까지
  battleExpWin: 8, battleExpLose: 5,
  knightNeedPower: 12,         // 전투자질_기준 (힘 + 담력)
  knightNeedExp: 30,           // 기사_필요경험
  knightCost: 12,              // ◆ 서임 값 (마석. Rust 판의 철 15 + 마석 2를 마석으로 쳐서)
  knightCostMul: 1.15,         // 기사_값배수
  knightLead: 6, knightLeadRate: 0.3, leadDiv: 16, leadGear: 0.1,
  hallPer: 1,                  // 기사관_단계당

  // ── 장비 ──
  gearPower: 0.2,              // 한 단계마다 전력 +20%
  gearPrice: 6, gearPriceMul: 1.5,
  gearDropTeam: 0.3, gearDropFree: 0.15, gearGuideMul: 1.5,
  gearBossBonus: 2, gearSell: 0.7, marketSlots: 16, smithForge: 1,

  // ── 모험가 ──
  innBase: 3, innPer: 2,
  visitChance: 0.5,            // 계절마다 한 번의 기회에 올 확률. 기회 = 1 + 여관 + 작위
  visitRumorMin: 0.2, visitRumorMax: 1.5,   // ◆ 소문 — 오는 확률에 (신뢰가 머무는 곳 ÷ 신뢰_기본)
  newAgeMin: 18, newAgeSpread: 14,
  newExpPerDepth: 12,          // ◆ 구멍이 깊을수록 이름난 사람이 온다
  retireGuest: 42, retireAnnex: 50,
  spend: 0.5, spendNoTavern: 0.5, spendToFund: 0.6,  // 모험가_씀씀이 · 성_시설수입
  partySize: 4, teamSize: 6,
  teamNames: ['서리늑대', '흰매', '곰발', '눈여우', '까마귀'],

  // ── 신뢰 ──
  trustBase: 40, trustTavern: 5, trustInn: 1.5, trustFunCap: 25,
  trustAnnex: 15, trustTeam: 5, trustGearPer: 2, trustGearMax: 5, trustMate: 10,
  trustHurt: -10, trustStarve: -30,
  trustPull: 0.35, trustMax: 150, trustLeave: 30, leavePerPoint: 0.03, villageBornLeave: 0.4,
  loyal: 100,
  trustSafe: 3, trustRelic: 8, trustNewFloor: 5, trustComrade: -14, trustGift: 6,
  trustBossWin: 12, trustBossLose: -12, trustUnannex: -35,
  taxFair: 20, taxTrust: 1.2, taxChoices: [10, 20, 35], taxToFund: 0.5,
  rewardMin: 5, rewardDiv: 5, rewardTrust: 8,
  annexCost: 20, annexPer: 2,
  childMax: 3,                 // 별채 부부가 얻는 아이

  // ── 싸우는 법 · 성향 ──
  styles: ['칼잡이', '방패잡이', '길잡이', '약초꾼'],
  styleDesc: ['구멍에서 제 전력 +12%', '일행이 다칠 확률 −35%', '캐 오는 양 +15%, 유물 · 새 길 · 장비를 잘 찾음', '죽을 확률 −50%, 다친 사람이 절반의 날에 나음'],
  styleSword: 0.12, styleShield: 0.35, styleGuide: 0.15, styleHerb: 0.5, styleBalanced: 0.1,
  traits: ['의리파', '셈이 밝다', '대담하다', '신중하다', '떠돌이'],
  traitDesc: ['신뢰가 머무는 곳 +10', '세율이 신뢰를 움직이는 폭 1.6배', '구멍에서 전력 +10%, 위험 1.3배', '위험 0.7배, 전력 −5%', '경험 1.5배, 신뢰가 머무는 곳 −10'],
  loyalTrust: 10, shrewdTax: 1.6, boldPower: 0.10, boldRisk: 1.3, carefulRisk: 0.7, carefulPower: 0.05,
  wandererExp: 1.5, wandererTrust: 10,

  // ── 영입 ──
  recruitCount: 3, scoutBase: 15,
  recruitTiers: [{ name: '수수한 사람', exp: 0, gear: 0, mul: 1 }, { name: '이름난 사람', exp: 60, gear: 1, mul: 2 }, { name: '명성 높은 사람', exp: 150, gear: 3, mul: 4 }],   // ◆

  // ── 구멍 ──
  delveBaseDays: 3, delveExtraDays: 2, restDays: 4,
  floorBase: 30, floorMul: 1.45, safeRatio: 1.6,
  stanceNames: ['안전하게', '다치면 돌아온다', '끝까지 간다'],
  stanceMinRatio: [1.6, 1.0, 0.8],   // ◆ 방침마다, 그 층에 필요한 전력의 몇 배가 있어야 내려가는가
  stanceDeath: [0.05, 0.10, 0.30],   // ◆ 다친 사람이 돌아오지 못할 확률
  hurtAgainDeath: 2.0,               // ◆ 다친 채로 더 가서 또 다치면 죽을 확률이 이 배
  hurtBase: 0.10, hurtMax: 0.9, hurtDaysMin: 6, hurtDaysSpread: 6,
  sections: [0.2, 0.3, 0.5],         // 원정의 세 구간 (초입 · 중간 · 목표)
  lootBase: 1.4, lootMul: 1.35, lootCapRatio: 1.2,
  advExpBase: 4, advExpPerFloor: 2,  // ◆ 한 번 다녀올 때마다 쌓이는 경험
  relicPerFloor: 0.02, relicDef: 0.01, relicCap: 30,
  exploreStep: 0.12,
  stewardMargin: [1.35, 1.35, 1.0],  // 집사_여유 — 떠돌이 일행을 그 층으로 보내는 조건. 「끝까지」는 여유 없음 ◆

  // ── 층의 주인 ──
  bossEvery: 5, bossPowerMul: 3, bossLootMul: 4, raidAutoRatio: 1.2,
  bossNames: ['호수 밑의 눈', '깊이의 문지기', '거꾸로 선 왕', '숨 없는 것', '이름 없는 주인'],

  // ── 범람 ──
  waveFirstYear: 2, ratPower: 14,
  waveBase: 90, waveFloorMul: 2.5, waveJitter: 0.2,   // ◆ 범람_기본전력 30 → 90 (30이면 방어력이 늘 4~12배라 싱거움)
  greatEvery: 5, greatMul: 1.6,
  noticeBase: 3, noticePerTower: 3,
  fallAfter: 3, crushRatio: 0.5,
  pressure: 0.55, hurtWin: 0.4, hurtLose: 0.55,
  deathBigWin: 0, deathWin: 0.12, deathLose: 0.3, deathCrush: 0.45,
  knightSoloHurt: 0.9,
  lossFood: 0.4, lossWood: 0.3, lossIron: 0.2, loseFund: 0.4, crushFund: 0.7,
  crushVillagerDeath: 0.05,    // ◆ 크게 뚫리면 일꾼이 이만큼 죽는다
  wallFlat: 18, wallRate: 0.08, keepRate: 0.05, smithyRate: 0.08,

  // ── 시설 (첫 단계의 값: 나무 · 철 · 마석. 단계마다 1.3배) ──
  buildMul: 1.4,               // ◆ 시설_값배수 1.3 → 1.4 (1.3이면 60년에 모든 시설이 20단계를 넘어 범람이 싱거워짐)
  buildings: [
    { key: 'house',   name: '집',     desc: '가구 자리 +2',                       cost: [40, 0, 2] },
    { key: 'granary', name: '곳간',   desc: '식량을 250 더 쌓는다',               cost: [50, 0, 2] },
    { key: 'field',   name: '밭',     desc: '채집 +15%',                          cost: [30, 0, 2] },
    { key: 'sawmill', name: '제재소', desc: '나무 +15%',                          cost: [45, 0, 2] },
    { key: 'mine',    name: '갱도',   desc: '철 +20%',                            cost: [40, 5, 2] },
    { key: 'market',  name: '장터',   desc: '바꿔 받는 양 +10%, 유랑민이 더 온다', cost: [60, 8, 4] },
    { key: 'keep',    name: '영주관', desc: '방어력 +5%. 작위의 조건',            cost: [200, 60, 20] },
    { key: 'wall',    name: '방벽',   desc: '방어력 +18, +8%',                    cost: [30, 15, 2] },
    { key: 'tower',   name: '망루',   desc: '범람을 사흘 더 일찍 안다',           cost: [40, 6, 3] },
    { key: 'yard',    name: '병영',   desc: '병사 경험 +30%, 훈련 한계 +2',       cost: [40, 12, 3] },
    { key: 'smithy',  name: '대장간', desc: '싸우는 사람 +8%, 계절마다 장비를 벼림', cost: [20, 25, 4] },
    { key: 'inn',     name: '여관',   desc: '모험가 자리 +2, 쉬는 날이 준다',      cost: [60, 4, 3] },
    { key: 'tavern',  name: '선술집', desc: '신뢰 · 모험가의 씀씀이 · 인연',       cost: [50, 4, 3] },
    { key: 'annex',   name: '별채',   desc: '충성하는 모험가 둘의 집',             cost: [80, 10, 8] },
    { key: 'hall',    name: '기사관', desc: '기사 한 명의 집',                     cost: [70, 15, 6] },
  ],

  // ── 집사의 운영 전략 ──
  strategies: [
    { name: '고르게',      desc: '싼 것부터 고르게',                         keys: [],                             soldier: 1.0 },
    { name: '군비 확충',   desc: '방벽 · 병영 · 기사관을 먼저, 더 싸게. 병사 1.3배', keys: ['wall', 'yard', 'hall'],  soldier: 1.3 },
    { name: '가구와 살림', desc: '집 · 밭 · 제재소를 먼저, 더 싸게. 병사 0.8배',     keys: ['house', 'field', 'sawmill'], soldier: 0.8 },
    { name: '모험가 우대', desc: '여관 · 선술집 · 별채를 먼저, 더 싸게',            keys: ['inn', 'tavern', 'annex'], soldier: 1.0 },
  ],
  strategyDiscount: 0.35, strategyWeight: 2.5,

  // ── 작위 (model.rs 의 RANKS) ──
  ranks: [
    { name: '변방의 영주', pop: 0,   won: 0,  knights: 0, keep: 0, great: 0, depth: 0 },
    { name: '남작',        pop: 20,  won: 3,  knights: 1, keep: 1, great: 0, depth: 2 },
    { name: '자작',        pop: 35,  won: 6,  knights: 2, keep: 2, great: 2, depth: 4 },
    { name: '백작',        pop: 55,  won: 10, knights: 4, keep: 3, great: 4, depth: 5 },
    { name: '후작',        pop: 85,  won: 15, knights: 6, keep: 4, great: 5, depth: 6 },
    { name: '북부대공',    pop: 120, won: 20, knights: 8, keep: 5, great: 7, depth: 8 },
  ],

  // ── 밸런스 목표 — targetTest() 가 이 범위로 판정한다 ──
  targets: {
    crownYear: [30, 40],     // ◆ 기사에게 맡기고 보통 세금(20%)이면 북부대공이 되는 해 (여러 판의 가운데값)
    heavyNotFaster: true,    // 무거운 세금(35%) 판이 보통 세금 판보다 빨리 대공이 되면 안 된다
  },
  closeCall: 0.15,           // ◆ 막았어도 여유가 적의 전력의 이 비율보다 적으면 보고 창에 「아슬아슬」

  names: ['한스', '브론', '엘다', '카린', '토르벤', '미라', '오스카', '레나', '굴드', '이바',
          '세린', '다그', '에릭', '하랄', '시그리드', '볼카', '루네', '페터', '앙카', '토마',
          '잉그리드', '비요른', '아스트리드', '울프', '헬가', '스벤', '프레야', '군나르', '리브', '올라프',
          '케틸', '솔베이', '닐스', '마그나', '욘', '테아', '라그나', '에바', '핀', '힐다',
          '아르네', '보딜', '칼레', '다니카', '에길', '피오나', '게르트', '하코', '이다', '요룬',
          '크누트', '레아', '모르텐', '노라', '오드', '페르닐라', '퀸', '로알', '시브', '트뤼그베'],
  families: ['서리', '자작나무', '곰가죽', '얼음샘', '잿빛', '늑대골', '바위', '눈길', '검은솔', '찬바람'],
};

const BKEYS = CFG.buildings.map(b => b.key);
const BDEF = Object.fromEntries(CFG.buildings.map(b => [b.key, b]));

// ─────────────────────────────────────────────────────────────
// 2. 씨앗 난수 — 상태 안에 난수의 자리(rng)를 두어, 저장하고 다시 열어도 이어진다
// ─────────────────────────────────────────────────────────────
function R(s) {
  let t = (s.rng = (s.rng + 0x6D2B79F5) >>> 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
function ri(s, lo, hi) { return lo + Math.floor(R(s) * (hi - lo + 1)); }
function rpick(s, arr) { return arr[Math.floor(R(s) * arr.length)]; }
function chance(s, p) { return R(s) < p; }
function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
function sum(arr, f) { let t = 0; for (const x of arr) t += f(x); return t; }

// ─────────────────────────────────────────────────────────────
// 3. newState — 처음 상태
// ─────────────────────────────────────────────────────────────
/*
  state 의 모양 (형이 없으니 여기 적어 둡니다)
  {
    v, seed, rng                판 번호 · 씨앗 · 난수의 자리
    day, speed, phase, rank, crowned
    stone, fund                 영주의 금고 · 성의 살림 (마석)
    food, wood, iron            곳간
    tax, stance, strategy       세율 · 모험 방침(떠돌이 일행) · 집사의 운영 전략
    reserve                     금고에 남길 돈 (맡긴 일은 이만큼은 남긴다)
    delegate: { annex, fill, gear, raid, knight }   집사에게 맡긴 일
    priority                    「먼저 올리게」 짚어 둔 시설 (한 번)
    options: { skipWonReport, noScene }
    buildings: { house: 단계, … }
    households: [{ id, name, heir }]
    people:  [{ kind:'p', id, name, age, hh, role, str, nerve, eye, exp, train, hurt, gear, floor, restUntil, mate }]
             role: 'child' | 'worker' | 'soldier' | 'knight' | 'elder'
    adventurers: [{ kind:'a', id, name, age, str, nerve, eye, exp, gear, style, trait, trust, mood, purse,
                    hurt, floor, restUntil, annex, mate, kids, born }]
    teams: [{ name, members: ['a12', 'p5', …], floor (0 = 알아서), stance }]
    trips: [{ id, members, floor, back, team (-1 = 떠돌이), raid, stance }]   구멍에 내려간 일행
    store: [단계, …]            영주의 창고 (장비)
    market: [{ lvl, seller }]   장터. seller 는 모험가 id 또는 'smith' · 'lord'
    recruits: [{ …모험가, tier, price }]   여관에 이름을 건 떠돌이
    depth, explore, boss, bossDown, raid, relics
    stir: { sum, n }, wave: { day, year, great, rats, jitter }
    losses, won, greatWon, greatDepth
    starve, cold                굶은 날 · 언 날
    log, lastBattle, steward, nextId
  }
*/
function newState(seed) {
  if (!Number.isFinite(seed)) seed = Math.floor(Math.random() * 1e9);
  seed = seed >>> 0;
  const s = {
    v: CFG.saveVersion, seed, rng: seed,
    day: 0, speed: 1, phase: 'play', rank: 0, crowned: false,
    stone: 0, fund: CFG.startFund, food: CFG.startFood, wood: CFG.startWood, iron: CFG.startIron,
    tax: 20, stance: 1, strategy: 0, reserve: 0, priority: null,
    delegate: { annex: true, fill: true, gear: true, raid: true, knight: false },
    options: { skipWonReport: false, noScene: false },
    buildings: Object.fromEntries(BKEYS.map(k => [k, 0])),
    households: [], people: [], adventurers: [],
    teams: CFG.teamNames.map(name => ({ name, members: [], floor: 0, stance: 1 })),
    trips: [], store: [], market: [], recruits: [],
    depth: 1, explore: 0, boss: 0, bossDown: 0, raid: null, relics: 0,
    stir: { sum: 0, n: 0 }, wave: null,
    losses: 0, won: 0, greatWon: 0, greatDepth: 0,
    starve: 0, cold: 0,
    log: [], lastBattle: null, steward: '영지를 둘러보고 있습니다.', nextId: 1,
  };
  for (let i = 0; i < CFG.startHouseholds; i++) {
    const hh = newHousehold(s);
    addPerson(s, hh.id, ri(s, 24, 40), 'worker');
    addPerson(s, hh.id, ri(s, 22, 38), 'worker');
    const kids = ri(s, 0, 2);
    for (let k = 0; k < kids; k++) addPerson(s, hh.id, ri(s, 0, 11), 'child');
  }
  for (let i = 0; i < CFG.startAdventurers; i++) s.adventurers.push(newAdventurer(s));
  scheduleWave(s, 1);
  postRecruits(s);
  say(s, '구멍 가장자리에 마을을 세웠다. 가구 ' + s.households.length + ' · 모험가 ' + s.adventurers.length + '명.');
  return s;
}

function newHousehold(s) {
  const hh = { id: s.nextId++, name: rpick(s, CFG.families) + '네', heir: 0 };
  s.households.push(hh);
  return hh;
}

// 모험가와 기사는 이름이 겹치지 않게 (명단 · 팀 · 싸움 보고에서 가려 보려고)
function namedOnes(s) { return s.adventurers.map(a => a.name).concat(s.people.filter(p => p.role === 'knight').map(p => p.name), s.recruits.map(r => r.name)); }
function nameTaken(s, n) { return namedOnes(s).includes(n); }
function freshName(s) {
  const used = new Set(namedOnes(s));
  const free = CFG.names.filter(n => !used.has(n));
  if (free.length) return rpick(s, free);
  for (let gen = 2; ; gen++) {
    const n = rpick(s, CFG.names) + ' ' + gen + '세';
    if (!used.has(n)) return n;
  }
}

function stat(s) { return ri(s, CFG.statMin, CFG.statMax); }

function addPerson(s, hhId, age, role, from) {
  const p = {
    kind: 'p', id: s.nextId++, name: rpick(s, CFG.names), age, hh: hhId, role,   // 마을 사람은 이름이 겹쳐도 된다
    str: from ? from.str : stat(s), nerve: from ? from.nerve : stat(s), eye: from ? from.eye : stat(s),
    exp: 0, train: 0, hurt: 0, gear: 0, floor: 0, restUntil: 0, mate: 0,
  };
  s.people.push(p);
  return p;
}

function newAdventurer(s, opts) {
  opts = opts || {};
  const trait = ri(s, 0, CFG.traits.length - 1);
  const mood = (R(s) * 2 - 1) * 10 + (trait === 0 ? CFG.loyalTrust : 0) - (trait === 4 ? CFG.wandererTrust : 0);
  return {
    kind: 'a', id: s.nextId++, name: opts.name && !nameTaken(s, opts.name) ? opts.name : freshName(s),
    age: opts.age || CFG.newAgeMin + ri(s, 0, CFG.newAgeSpread - 1),
    str: opts.str || stat(s), nerve: opts.nerve || stat(s), eye: opts.eye || stat(s),
    exp: opts.exp !== undefined ? opts.exp : (s.depth - 1) * CFG.newExpPerDepth * R(s),
    gear: opts.gear || 0,
    style: opts.style !== undefined ? opts.style : ri(s, 0, 3),
    trait, mood,
    trust: opts.trust || 45 + (R(s) * 2 - 1) * 10,
    purse: 0, hurt: 0, floor: 0, restUntil: 0,
    annex: false, mate: 0, kids: 0, born: opts.born || 'outside',
  };
}

// ─────────────────────────────────────────────────────────────
// 4. 규칙 함수 — 화면을 모릅니다
// ─────────────────────────────────────────────────────────────

// 하루가 흐른다
function stepDay(s) {
  if (s.phase !== 'play') return;          // 마을을 잃은 뒤에는 시간도 멈춘다
  s.day += 1;
  heal(s);
  village(s);                               // 일 · 먹기 · 땔감 · 아이 · 병사 훈련
  returnTrips(s);
  if (s.day % CFG.seasonDays === 0) season(s);
  if (s.day % CFG.yearDays === 0) year(s);
  arrive(s);
  if (s.day === s.wave.day) wave(s);
  if (s.phase !== 'play') return;
  steward(s);
  stewardErrands(s);                        // 집사에게 맡긴 일 (영주의 금고로)
  delve(s);
  checkRank(s);
}

// 다친 사람이 하루씩 낫는다 (구멍 속에서는 낫지 않는다)
function heal(s) {
  for (const a of s.adventurers) if (a.hurt > 0 && a.floor === 0) a.hurt -= 1;
  for (const p of s.people) if (p.hurt > 0 && p.floor === 0) p.hurt -= 1;
}

// ── 마을의 하루 ──
function village(s) {
  const b = s.buildings;
  const se = seasonOf(s.day);
  const workers = s.people.filter(p => p.role === 'worker' && p.hurt === 0);
  const need = dailyFood(s);

  // 일꾼 나누기: 먼저 먹을 것, 남으면 나무와 철
  const gatherOne = CFG.gather * CFG.gatherSeason[se] * (1 + CFG.fieldRate * b.field);
  const stockFull = Math.min(foodCap(s) * 0.95, need * CFG.foodStockDays * 1.5);
  const wantFood = s.food < need * CFG.foodStockDays ? need * 1.6 : need * 0.8;
  let nFood = gatherOne < 0.5 ? 0 : Math.min(workers.length, Math.ceil(wantFood / gatherOne));
  if (s.food >= stockFull) nFood = 0;
  const sorted = workers.slice().sort((x, y) => y.eye - x.eye);
  const winter = se === 3;
  let food = 0, wood = 0, iron = 0;
  sorted.forEach((p, i) => {
    if (i < nFood) food += gatherOne * p.eye / 5;
    else if ((i - nFood) % 10 < CFG.woodShare * 10) wood += CFG.woodBase * (winter ? CFG.woodWinter : 1) * (1 + CFG.sawmillRate * b.sawmill) * p.str / 5;
    else iron += CFG.ironBase * (winter ? CFG.ironWinter : 1) * (1 + CFG.mineRate * b.mine);
  });
  s.food = Math.min(foodCap(s), s.food + food);
  s.wood += wood;
  s.iron += iron;

  // 먹기
  s.food -= need;
  if (s.food < 0) { s.food = 0; s.starve += 1; } else s.starve = 0;
  // 겨울 땔감
  if (winter) {
    s.wood -= CFG.fuelWinter * (s.people.length + homeAdventurers(s).length);
    if (s.wood < 0) { s.wood = 0; s.cold += 1; } else s.cold = 0;
  } else s.cold = 0;
  // 굶주림 · 추위
  const deathP = (s.starve >= CFG.starveAfter ? CFG.starveDeath : 0) + (s.cold >= CFG.coldAfter ? CFG.coldDeath : 0);
  if (deathP > 0) {
    const gone = s.people.filter(() => chance(s, deathP));
    if (gone.length) {
      removePeople(s, gone, false);
      say(s, (s.starve >= CFG.starveAfter ? '굶주림' : '추위') + '으로 ' + gone.length + '명이 눈을 감았다.');
    }
  }

  // 병사와 기사의 하루: 경험과 훈련
  const knights = s.people.filter(p => p.role === 'knight' && p.floor === 0).length;
  const teach = 1 + CFG.knightTeach * Math.min(knights, CFG.knightTeachMax);
  const limit = Math.min(CFG.trainMax, CFG.trainBase + CFG.trainPerYard * b.yard);
  for (const p of s.people) {
    if (p.role === 'soldier') {
      p.exp += CFG.soldierExpDay * (1 + CFG.yardExpRate * b.yard) * teach;
      p.train += 1;
      if (p.train >= CFG.trainDays) {
        p.train = 0;
        if (p.str + p.nerve < limit) { if (p.str <= p.nerve) p.str += 1; else p.nerve += 1; }
      }
    } else if (p.role === 'knight' && p.floor === 0) {
      p.exp += CFG.knightExpDay;
    }
  }

  // 아이: 젊은 어른이 있고, 벌이에서 씀씀이를 빼고 아이 하나 몫이 남는 가구
  for (const hh of s.households) {
    const m = s.people.filter(p => p.hh === hh.id);
    const young = m.filter(p => p.age >= CFG.adultAge && p.age <= CFG.fertileMax && p.role !== 'child').length;
    const kids = m.filter(p => p.role === 'child').length;
    if (young < 2 || kids >= CFG.kidsMax) continue;
    if (householdIncome(s, m) - householdUpkeep(m) < CFG.upkeep.child) continue;
    if (chance(s, 1 / CFG.birthDays)) {
      addPerson(s, hh.id, 0, 'child');
      if (chance(s, 0.25)) say(s, hh.name + '에 아이가 태어났다.');
    }
  }
}

function seasonOf(day) { return Math.floor((day % CFG.yearDays) / CFG.seasonDays); }
function yearOf(day) { return Math.floor(day / CFG.yearDays) + 1; }

function dailyFood(s) {
  let n = 0;
  for (const p of s.people) n += p.role === 'child' ? CFG.eat.child : p.role === 'soldier' ? CFG.eat.soldier : p.role === 'knight' ? CFG.eat.knight : CFG.eat.adult;
  n += CFG.eat.adventurer * s.adventurers.length;
  return n;
}

function foodCap(s) { return CFG.granaryBase + CFG.granaryPer * s.buildings.granary; }

function prosper(s) {
  const adults = s.people.filter(p => p.role === 'worker').length || 1;
  const m = 1 + CFG.prosperPerAdv * s.adventurers.length * (1 - s.tax / 100) / adults;
  return Math.min(CFG.prosperMax, s.buildings.tavern > 0 ? m : 1 + (m - 1) / 2);
}

function householdIncome(s, members) {
  const pr = prosper(s);
  return sum(members, p => p.role === 'worker' ? CFG.income.worker * pr : p.role === 'soldier' ? CFG.income.soldier : p.role === 'knight' ? CFG.income.knight : 0);
}

function householdUpkeep(members) {
  return sum(members, p => p.role === 'child' ? CFG.upkeep.child : p.role === 'elder' ? CFG.upkeep.elder : CFG.upkeep.adult);
}

function hhCap(s) { return CFG.hhBase + CFG.hhPerHouse * s.buildings.house; }

// 사람을 마을에서 지운다. withGear 면 장비는 창고로 돌아온다 (늙어 죽음 · 칼을 놓음)
function removePeople(s, list, withGear) {
  if (!list.length) return;
  const gone = new Set(list.map(p => p.id));
  for (const p of list) {
    if (withGear && p.gear > 0) s.store.push(p.gear);
    dropFromTeams(s, 'p' + p.id);
    if (p.mate) { const m = s.people.find(x => x.id === p.mate); if (m) m.mate = 0; }
  }
  s.people = s.people.filter(p => !gone.has(p.id));
  cleanHouseholds(s);
}

function cleanHouseholds(s) {
  const live = new Set(s.people.map(p => p.hh));
  s.households = s.households.filter(h => live.has(h.id));
}

// ── 계절이 바뀔 때 ──
function season(s) {
  // 신뢰가 머무는 곳으로 다가가고, 너무 낮으면 떠난다
  const leaving = [];
  for (const a of s.adventurers) {
    a.trust = clamp(a.trust + (trustTarget(s, a) - a.trust) * CFG.trustPull, 0, CFG.trustMax);
    if (a.floor === 0 && !a.annex && !a.mate && a.trust < CFG.trustLeave) {
      const p = CFG.leavePerPoint * (CFG.trustLeave - a.trust) * (a.born === 'village' ? CFG.villageBornLeave : 1);
      if (chance(s, p)) leaving.push(a);
    }
  }
  if (leaving.length) {
    removeAdventurers(s, leaving, 'take');
    const why = s.tax > CFG.taxFair ? '세금이 무겁다며 (세율 ' + s.tax + '%)' : '마을에 정이 붙지 않아';
    say(s, leaving.map(a => a.name).join(' · ') + '이 ' + why + ' 떠났다.');
  }

  // 모험가가 번 것을 마을에서 쓴다 → 성의 살림
  let spent = 0;
  for (const a of s.adventurers) {
    const part = a.purse * CFG.spend * (s.buildings.tavern > 0 ? 1 : CFG.spendNoTavern);
    a.purse -= part;
    spent += part;
  }
  s.fund += spent * CFG.spendToFund;

  // 대장간이 한 벌을 벼려 장터에 내놓는다
  if (s.buildings.smithy > 0) {
    for (let i = 0; i < CFG.smithForge; i++) marketPut(s, Math.max(1, Math.round(s.buildings.smithy / 2)), 'smith');
  }
  // 모험가들이 장터에서 제 것보다 좋은 것을 사 입는다
  marketTrade(s);

  // 선술집의 인연 — 모험가의 아이가 마을 사람의 집에서 자란다
  if (s.buildings.tavern > 0) {
    for (const a of s.adventurers) {
      if (a.floor > 0 || !chance(s, 0.03 * s.buildings.tavern)) continue;
      const hh = s.households.find(h => s.people.filter(p => p.hh === h.id && p.role === 'child').length < CFG.kidsMax);
      if (!hh) break;
      addPerson(s, hh.id, 0, 'child', { str: a.str, nerve: a.nerve, eye: a.eye });
    }
  }

  // 유랑민이 빈 가구 자리에 정착한다
  const chances = 1 + s.rank + s.buildings.market;
  for (let i = 0; i < chances; i++) {
    if (s.households.length >= hhCap(s) || !chance(s, CFG.immigrantChance)) continue;
    const hh = newHousehold(s);
    addPerson(s, hh.id, ri(s, 18, 35), 'worker');
    addPerson(s, hh.id, ri(s, 18, 35), 'worker');
    if (chance(s, 0.5)) addPerson(s, hh.id, ri(s, 0, 8), 'child');
    say(s, '유랑민 ' + hh.name + '이 마을에 자리를 잡았다.');
  }

  // 여관에 떠돌이 셋이 새로 이름을 건다
  postRecruits(s);
}

// ── 해가 바뀔 때 ──
function year(s) {
  // 나이를 먹는다
  for (const a of s.adventurers) a.age += 1;
  for (const p of s.people) {
    p.age += 1;
    if (p.role === 'child' && p.age >= CFG.workAge) p.role = 'worker';
  }
  // 예순부터 일을 놓고, 노환으로 눈을 감는다
  const retiredKnights = [];
  for (const p of s.people) {
    if (p.age >= CFG.elderAge && p.role !== 'elder') {
      if (p.role === 'knight') retiredKnights.push(p.name);
      if (p.gear > 0) { s.store.push(p.gear); p.gear = 0; }
      dropFromTeams(s, 'p' + p.id);
      p.role = 'elder';
    }
  }
  if (retiredKnights.length) say(s, '기사 ' + retiredKnights.join(' · ') + '이 칼을 내려놓았다. 장비는 창고로 돌아왔다.');
  const dying = s.people.filter(p => p.age >= CFG.elderAge && p.floor === 0 && chance(s, CFG.elderDeath * (p.age - CFG.elderAge + 1)));
  if (dying.length) {
    removePeople(s, dying, true);
    say(s, dying.length + '명이 노환으로 눈을 감았다.');
  }
  // 다 자란 자식: 분가 · 대를 이음 · 구멍으로 · 떠남
  const leaving = [], toAdv = [];
  for (const p of s.people) {
    if (p.role !== 'worker' || p.age < CFG.adultAge || p.age > 30 || p.mate) continue;
    const hh = s.households.find(h => h.id === p.hh);
    if (!hh) continue;
    const founders = s.people.filter(x => x.hh === hh.id && x.id !== p.id && x.age >= p.age + 14).length;
    if (founders === 0) continue;                 // 제 집의 어른이다
    if (s.households.length < hhCap(s)) {
      const nh = newHousehold(s);
      p.hh = nh.id;
      const spouse = addPerson(s, nh.id, clamp(p.age + ri(s, -3, 3), CFG.adultAge, 40), 'worker');
      p.mate = spouse.id; spouse.mate = p.id;
    } else if (!hh.heir || !s.people.some(x => x.id === hh.heir)) {
      hh.heir = p.id;
      const spouse = addPerson(s, hh.id, clamp(p.age + ri(s, -3, 3), CFG.adultAge, 40), 'worker');
      p.mate = spouse.id; spouse.mate = p.id;
    } else if (s.adventurers.length < rooms(s) && chance(s, CFG.youthAdvChance)) {
      toAdv.push(p);
    } else if (chance(s, CFG.youthLeaveChance)) {
      leaving.push(p);
    }
  }
  for (const p of toAdv) {
    const a = newAdventurer(s, { name: p.name, age: p.age, str: p.str, nerve: p.nerve, eye: p.eye, exp: 0, born: 'village', trust: 60 });
    s.adventurers.push(a);
  }
  if (toAdv.length) say(s, '마을에서 자란 ' + toAdv.map(p => p.name).join(' · ') + '이 구멍으로 가겠다며 여관에 들었다.');
  removePeople(s, toAdv.concat(leaving), false);
  if (leaving.length) say(s, '분가할 집이 없는 젊은이 ' + leaving.length + '명이 마을을 떠났다.');

  // 모험가의 은퇴 (마을에 있을 때. 구멍 속이면 돌아와서)
  retireAdventurers(s, s.adventurers.filter(a => a.floor === 0));

  // 별채의 부부는 아이를 얻는다
  for (const a of s.adventurers) {
    if (!a.annex || !a.mate || a.id > a.mate || a.kids >= CFG.childMax) continue;
    const m = s.adventurers.find(x => x.id === a.mate);
    if (!m || !chance(s, 0.35)) continue;
    let hh = s.households.find(h => h.name === a.name + '네 별채');
    if (!hh) { hh = newHousehold(s); hh.name = a.name + '네 별채'; }
    addPerson(s, hh.id, 0, 'child', { str: Math.max(a.str, m.str), nerve: Math.max(a.nerve, m.nerve), eye: Math.max(a.eye, m.eye) });
    a.kids += 1; m.kids += 1;
    say(s, a.name + '와 ' + m.name + '에게 아이가 생겼다. 마을 사람으로 자란다.');
  }
  say(s, yearOf(s.day) + '년이 밝았다.');
}

function retireAdventurers(s, list) {
  const guests = list.filter(a => !a.annex && a.age >= CFG.retireGuest);
  const annexed = list.filter(a => a.annex && a.age >= CFG.retireAnnex);
  if (guests.length) {
    removeAdventurers(s, guests, 'market');
    say(s, guests.map(a => a.name).join(' · ') + '이 칼을 내려놓고 마을을 떠났다.');
  }
  if (annexed.length) {
    for (const a of annexed) {
      const hh = s.households.slice().sort((x, y) => s.people.filter(p => p.hh === x.id).length - s.people.filter(p => p.hh === y.id).length)[0] || newHousehold(s);
      const p = addPerson(s, hh.id, a.age, 'worker', a);
      p.name = a.name;
    }
    removeAdventurers(s, annexed, 'store');
    say(s, annexed.map(a => a.name).join(' · ') + '이 칼을 내려놓고 마을 사람이 되었다. 장비는 창고로.');
  }
}

// 모험가를 지운다. gear: 'take' 가지고 떠남 · 'market' 장터에 내놓음 · 'store' 창고로 · 'lost' 잃음
function removeAdventurers(s, list, gear) {
  if (!list.length) return;
  const gone = new Set(list.map(a => a.id));
  for (const a of list) {
    if (a.gear > 0) {
      if (gear === 'market') marketPut(s, a.gear, 'none');
      else if (gear === 'store') s.store.push(a.gear);
    }
    dropFromTeams(s, 'a' + a.id);
    if (a.mate) { const m = s.adventurers.find(x => x.id === a.mate); if (m) m.mate = 0; }
  }
  s.adventurers = s.adventurers.filter(a => !gone.has(a.id));
}

function dropFromTeams(s, ref) {
  for (const t of s.teams) t.members = t.members.filter(r => r !== ref);
}

// ── 모험가가 찾아온다 ──
function arrive(s) {
  if (guestCount(s) >= rooms(s)) return;
  const chances = 1 + s.buildings.inn + s.rank;
  const rumor = clamp(trustTarget(s, { mood: 0, trait: -1 }) / CFG.trustBase, CFG.visitRumorMin, CFG.visitRumorMax);
  if (chance(s, CFG.visitChance * chances * rumor / CFG.seasonDays)) {
    const a = newAdventurer(s);
    s.adventurers.push(a);
    say(s, a.name + '(' + a.age + '살 · ' + CFG.styles[a.style] + ')이 여관에 짐을 풀었다.');
  }
}

function rooms(s) { return CFG.innBase + CFG.innPer * s.buildings.inn; }
function guestCount(s) { return s.adventurers.filter(a => !a.annex).length; }
function annexRooms(s) { return CFG.annexPer * s.buildings.annex; }
function annexCount(s) { return s.adventurers.filter(a => a.annex).length; }
function hallRooms(s) { return CFG.hallPer * s.buildings.hall; }
function knightsOf(s) { return s.people.filter(p => p.role === 'knight'); }
function homeAdventurers(s) { return s.adventurers.filter(a => a.floor === 0); }

function trustTarget(s, a) {
  const b = s.buildings;
  const fun = Math.min(CFG.trustFunCap, CFG.trustTavern * Math.sqrt(b.tavern) + CFG.trustInn * Math.sqrt(b.inn));
  const taxMul = a.trait === 1 ? CFG.shrewdTax : 1;
  let t = CFG.trustBase + (a.mood || 0) + fun - (s.tax - CFG.taxFair) * CFG.taxTrust * taxMul;
  if (a.annex) t += CFG.trustAnnex;
  if (a.id && teamOf(s, 'a' + a.id) >= 0) t += CFG.trustTeam;
  t += CFG.trustGearPer * Math.min(a.gear || 0, CFG.trustGearMax);
  if (a.mate) t += CFG.trustMate;
  if (a.hurt > 0) t += CFG.trustHurt;
  if (s.starve > 0) t += CFG.trustStarve;
  return t;
}

// ── 힘의 셈 ──
function expMul(s, e) { return 1 + Math.min(e.exp / CFG.expHalf, CFG.expCap - 1 + CFG.yardCapRate * s.buildings.yard); }
function gearMul(e) { return 1 + CFG.gearPower * (e.gear || 0); }
function smithyMul(s) { return 1 + CFG.smithyRate * s.buildings.smithy; }
function baseOf(e) { return e.str + e.nerve; }

// 구멍 속에서의 힘 (대장간은 일행 전체에 곱함)
function delvePower(s, e) {
  let p = baseOf(e) * expMul(s, e) * gearMul(e);
  if (e.kind === 'p') return p * CFG.knightDelve;
  if (e.style === 0) p *= 1 + CFG.styleSword;
  if (e.trait === 2) p *= 1 + CFG.boldPower;
  if (e.trait === 3) p *= 1 - CFG.carefulPower;
  return p;
}

// 범람을 막을 때의 힘
function fightPower(s, e) {
  const role = e.kind === 'a' ? 'adventurer' : e.role;
  const mul = CFG.roleMul[role] || 0;
  return baseOf(e) * mul * expMul(s, e) * gearMul(e);
}

function leadOf(p) { return baseOf(p) / CFG.leadDiv * (1 + CFG.leadGear * (p.gear || 0)); }

function partyPower(s, members) {
  const st = new Set(members.filter(m => m.kind === 'a').map(m => m.style));
  const balanced = st.size === 4 ? 1 + CFG.styleBalanced : 1;
  return sum(members, m => delvePower(s, m)) * smithyMul(s) * balanced;
}

function floorNeed(f) { return CFG.floorBase * Math.pow(CFG.floorMul, f - 1); }

// 범람을 막는 부대. 기사단 · 병사대 · 모험단
function squads(s, without) {
  const skip = new Set((without || []).map(e => e.kind + e.id));
  const ok = e => e.floor === 0 && e.hurt === 0 && !skip.has(e.kind + e.id);
  const out = [];
  const knights = s.people.filter(p => p.role === 'knight' && ok(p)).sort((x, y) => leadOf(y) - leadOf(x));
  const soldiers = s.people.filter(p => p.role === 'soldier' && ok(p)).sort((x, y) => fightPower(s, y) - fightPower(s, x));
  let si = 0;
  for (const k of knights) {
    const led = soldiers.slice(si, si + CFG.knightLead);
    si += led.length;
    const bonus = 1 + CFG.knightLeadRate * leadOf(k);
    out.push({ name: '기사단 ' + k.name, kind: 'knight', knight: k, members: led, power: fightPower(s, k) + sum(led, p => fightPower(s, p)) * bonus });
  }
  for (let n = 1; si < soldiers.length; n++) {
    const led = soldiers.slice(si, si + CFG.knightLead);
    si += led.length;
    out.push({ name: '병사대 ' + n, kind: 'soldier', knight: null, members: led, power: sum(led, p => fightPower(s, p)) });
  }
  const used = new Set();
  s.teams.forEach(t => {
    const m = t.members.map(r => byRef(s, r)).filter(e => e && e.kind === 'a' && ok(e));
    if (!m.length) return;
    m.forEach(e => used.add(e.id));
    out.push({ name: '모험단 ' + t.name, kind: 'adv', knight: null, members: m, power: sum(m, e => fightPower(s, e)) });
  });
  const rest = s.adventurers.filter(a => ok(a) && !used.has(a.id)).sort((x, y) => fightPower(s, y) - fightPower(s, x));
  for (let i = 0, n = 1; i < rest.length; i += 6, n++) {
    const m = rest.slice(i, i + 6);
    out.push({ name: '모험가 ' + n + '패', kind: 'adv', knight: null, members: m, power: sum(m, e => fightPower(s, e)) });
  }
  const sm = smithyMul(s);
  for (const u of out) u.power *= sm;
  return out;
}

function wallHelpers(s) {
  return sum(s.people.filter(p => p.role === 'worker' && p.hurt === 0), p => fightPower(s, p)) * smithyMul(s);
}

function defenseMul(s) {
  const b = s.buildings;
  return 1 + CFG.wallRate * b.wall + CFG.keepRate * b.keep + CFG.relicDef * Math.min(s.relics, CFG.relicCap);
}

function defense(s, without) {
  const flat = sum(squads(s, without), u => u.power) + wallHelpers(s) + CFG.wallFlat * s.buildings.wall;
  return flat * defenseMul(s);
}

// 지난 범람 뒤로 건드린 층의 평균. 아직 아무도 안 내려갔으면 지난번의 평균을 쓴다 (예고 줄이 해마다 1층으로 떨어지지 않게)
function stirAverage(s) { return s.stir.n ? s.stir.sum / s.stir.n : (s.lastStir || 1); }

// 건드린 층의 평균이 avg 일 때 다음 범람의 전력
function waveAt(s, avg) {
  if (s.wave.rats) return CFG.ratPower * s.wave.jitter;
  const great = s.wave.great ? CFG.greatMul : 1;
  return CFG.waveBase * Math.pow(CFG.waveFloorMul, Math.max(0, avg - 1)) * s.wave.jitter * great;
}

function waveName(w) { return w.rats ? '굴쥐 떼' : w.great ? '대범람' : '이름 없는 것들'; }

function noticeDays(s) { return CFG.noticeBase + CFG.noticePerTower * s.buildings.tower; }

function scheduleWave(s, year) {
  let y = Math.max(1, year);
  let day;
  for (;;) {
    day = (y - 1) * CFG.yearDays + 3 * CFG.seasonDays + ri(s, 0, CFG.seasonDays - 1);   // 그해 겨울 어느 날
    if (day > s.day) break;
    y += 1;
  }
  s.wave = {
    day, year: y,
    rats: y < CFG.waveFirstYear,
    great: y >= CFG.waveFirstYear && y % CFG.greatEvery === 0,
    jitter: 1 + (R(s) * 2 - 1) * CFG.waveJitter,
  };
}

// ── 구멍: 떠나기 ──
function byRef(s, r) {
  const id = Number(r.slice(1));
  return r[0] === 'a' ? s.adventurers.find(a => a.id === id) : s.people.find(p => p.id === id);
}
function refOf(e) { return e.kind + e.id; }
function teamOf(s, r) { return s.teams.findIndex(t => t.members.includes(r)); }
function isReady(s, e) { return e && e.floor === 0 && e.hurt === 0 && s.day >= e.restUntil; }

function delve(s) {
  // 1. 토벌대 — 묶인 팀이 모두 돌아와 쉬고 나면 함께 떠난다
  if (s.raid && !s.raid.departed) {
    const m = raidMembers(s);
    if (!s.boss || !m.length) s.raid = null;
    else if (m.every(e => isReady(s, e))) {
      const days = CFG.delveBaseDays + s.boss + CFG.delveExtraDays;
      if (s.day + days < s.wave.day) {
        startTrip(s, m, s.boss, days, -1, true, 2);
        s.raid.departed = true;
        say(s, '토벌대 ' + s.raid.teams.map(i => s.teams[i].name).join(' · ') + '가 ' + s.boss + '층의 주인을 잡으러 내려갔다.');
      }
    }
  }
  // 2. 영주의 팀
  const raidTeams = s.raid ? s.raid.teams : [];
  s.teams.forEach((t, i) => {
    if (raidTeams.includes(i) || !t.members.length) return;
    const m = t.members.map(r => byRef(s, r)).filter(Boolean);
    if (!m.length || !m.every(e => isReady(s, e))) return;
    const plan = chooseFloor(s, m, t.stance, t.floor, false);
    if (plan) startTrip(s, m, plan.floor, plan.days, i, false, t.stance);
  });
  // 3. 팀이 없는 모험가는 저희끼리 일행을 짠다
  const ready = s.adventurers
    .filter(a => isReady(s, a) && teamOf(s, 'a' + a.id) < 0)
    .sort((x, y) => delvePower(s, y) - delvePower(s, x));
  if (!ready.length || (ready.length === 1 && s.adventurers.length > 1)) return;
  for (let i = 0; i < ready.length; i += CFG.partySize) {
    const m = ready.slice(i, i + CFG.partySize);
    if (m.length === 1 && ready.length > 1) break;
    const plan = chooseFloor(s, m, s.stance, 0, true);
    if (plan) startTrip(s, m, plan.floor, plan.days, -1, false, s.stance);
  }
}

// 내려갈 층: 방침 · (떠돌이면) 집사의 여유 · 범람 전에 돌아올 수 있는가
function chooseFloor(s, members, stance, fixed, steward) {
  const p = partyPower(s, members);
  const left = steward ? defense(s, members) : 0;
  const top = fixed ? Math.min(fixed, s.depth) : s.depth;
  for (let f = top; f >= 1; f--) {
    if (!fixed && f > 1 && p / floorNeed(f) < CFG.stanceMinRatio[stance]) continue;
    if (steward && f > 1 && waveAt(s, f) * CFG.stewardMargin[stance] > left) continue;
    const days = CFG.delveBaseDays + f + ri(s, 0, CFG.delveExtraDays);
    if (s.day + days >= s.wave.day) continue;
    return { floor: f, days };
  }
  return null;
}

function startTrip(s, members, floor, days, team, raid, stance) {
  const trip = { id: s.nextId++, members: members.map(refOf), floor, back: s.day + days, team, raid, stance };
  for (const e of members) e.floor = floor;
  s.trips.push(trip);
}

function raidMembers(s) {
  if (!s.raid) return [];
  const out = [];
  for (const i of s.raid.teams) for (const r of s.teams[i].members) { const e = byRef(s, r); if (e) out.push(e); }
  return out;
}

// ── 구멍: 돌아오기 ──
function returnTrips(s) {
  const due = s.trips.filter(t => s.day >= t.back);
  if (!due.length) return;
  s.trips = s.trips.filter(t => s.day < t.back);
  for (const t of due) {
    const members = t.members.map(r => byRef(s, r)).filter(Boolean);
    if (!members.length) continue;
    if (t.raid) settleRaid(s, t, members);
    else settleTrip(s, t, members);
  }
}

function settleTrip(s, trip, members) {
  const f = trip.floor;
  const ratio = partyPower(s, members) / floorNeed(f);
  const styles = new Set(members.filter(m => m.kind === 'a').map(m => m.style));
  const shield = styles.has(1), guide = styles.has(2), herb = styles.has(3);
  const baseHurt = ratio >= CFG.safeRatio ? 0
    : Math.min(CFG.hurtMax, CFG.hurtBase * Math.pow(CFG.safeRatio / ratio, 2)) * (shield ? 1 - CFG.styleShield : 1);
  const hurt = new Set(), dead = new Set();
  let progress = 0;
  for (const w of CFG.sections) {
    let fresh = false;
    for (const m of members) {
      if (dead.has(m)) continue;
      const risk = m.trait === 2 ? CFG.boldRisk : m.trait === 3 ? CFG.carefulRisk : 1;
      if (!chance(s, baseHurt * w * risk)) continue;
      const dieP = CFG.stanceDeath[trip.stance] * risk * (herb ? 1 - CFG.styleHerb : 1) * (hurt.has(m) ? CFG.hurtAgainDeath : 1);
      if (chance(s, Math.min(0.9, dieP))) { dead.add(m); hurt.delete(m); }
      else { hurt.add(m); fresh = true; }
    }
    progress += w;
    if (trip.stance < 2 && (fresh || dead.size)) break;   // 다치면 거기서 돌아선다
  }
  const alive = members.filter(m => !dead.has(m));
  const days = CFG.delveBaseDays + f;
  let loot = alive.length * CFG.lootBase * Math.pow(CFG.lootMul, f - 1) * days * progress
    * clamp(ratio / CFG.lootCapRatio, 0.3, 1) * (guide ? 1 + CFG.styleGuide : 1);
  const complete = progress >= 0.999;

  // 몫 나누기: 모험가의 몫에서 세금, 기사의 몫은 모두 영주의 것
  const share = alive.length ? loot / alive.length : 0;
  let tax = 0, lord = 0;
  const rest = Math.max(1, CFG.restDays - Math.floor(s.buildings.inn / 2));
  for (const m of alive) {
    if (m.kind === 'a') {
      const t = share * s.tax / 100;
      tax += t;
      m.purse += share - t;
      m.exp += (CFG.advExpBase + CFG.advExpPerFloor * f) * (m.trait === 4 ? CFG.wandererExp : 1) * (hurt.has(m) ? 0.5 : 1);
      if (!hurt.has(m) && !dead.size) m.trust = Math.min(CFG.trustMax, m.trust + CFG.trustSafe);
      if (dead.size) m.trust = Math.max(0, m.trust + CFG.trustComrade);
    } else {
      lord += share;
      m.exp += CFG.advExpBase + CFG.advExpPerFloor * f;
    }
    m.floor = 0;
    m.restUntil = s.day + rest;
    if (hurt.has(m)) m.hurt = Math.round((CFG.hurtDaysMin + ri(s, 0, CFG.hurtDaysSpread)) * (herb ? 0.5 : 1));
  }
  s.stone += tax * (1 - CFG.taxToFund) + lord;
  s.fund += tax * CFG.taxToFund;
  s.stir.sum += f; s.stir.n += 1;

  let text = (trip.team >= 0 ? s.teams[trip.team].name + ' 팀이 ' : '일행 ' + members.length + '명이 ') + f + '층에서 돌아왔다'
    + (complete ? '' : ' (중간에 돌아섬)') + '. 마석 ' + Math.round(loot) + '.';
  if (hurt.size) text += ' 다침: ' + [...hurt].map(m => m.name).join(' · ') + '.';
  if (dead.size) text += ' ' + [...dead].map(m => m.name).join(' · ') + '은 돌아오지 못했다.';

  // 유물
  if (complete && alive.length && chance(s, CFG.relicPerFloor * f * (guide ? CFG.gearGuideMul : 1))) {
    s.relics += 1;
    const finder = rpick(s, alive);
    if (finder.kind === 'a') finder.trust = Math.min(CFG.trustMax, finder.trust + CFG.trustRelic);
    text += ' ' + finder.name + '이 유물을 찾아왔다.';
  }
  // 장비: 영주의 팀은 창고로, 떠돌이는 찾은 사람이 입거나 장터에
  if (complete && alive.length) {
    const p = (trip.team >= 0 ? CFG.gearDropTeam : CFG.gearDropFree) * (guide ? CFG.gearGuideMul : 1);
    if (chance(s, p)) {
      const lvl = Math.max(1, f + ri(s, -1, 1));
      if (trip.team >= 0) { s.store.push(lvl); text += ' 장비 ' + lvl + '단계를 창고에 들였다.'; }
      else {
        const finder = rpick(s, alive.filter(m => m.kind === 'a')) || alive[0];
        if (lvl > (finder.gear || 0)) { if (finder.gear) marketPut(s, finder.gear, finder.id); finder.gear = lvl; }
        else marketPut(s, lvl, finder.id);
      }
    }
  }
  say(s, text);
  removeFallen(s, [...dead]);
  retireAdventurers(s, alive.filter(m => m.kind === 'a'));

  // 가장 깊은 층을 드나들면 다음 층 쪽으로 길이 드러난다
  if (complete && f === s.depth && !s.boss) {
    s.explore += CFG.exploreStep * (guide ? CFG.gearGuideMul : 1);
    if (s.explore >= 1) openNextFloor(s);
  }
}

function openNextFloor(s) {
  if (s.depth % CFG.bossEvery === 0 && s.bossDown < s.depth) {
    s.explore = 1;
    s.boss = s.depth;
    say(s, s.depth + '층 끝에 층의 주인 「' + bossName(s.depth) + '」이 모습을 드러냈다. 토벌대를 보내야 더 내려간다.');
    return;
  }
  s.explore = 0;
  s.depth += 1;
  for (const a of s.adventurers) a.trust = Math.min(CFG.trustMax, a.trust + CFG.trustNewFloor);
  say(s, s.depth + '층으로 내려가는 길이 열렸다.');
}

function bossName(f) { return CFG.bossNames[Math.min(CFG.bossNames.length - 1, Math.floor(f / CFG.bossEvery) - 1)]; }

// 구멍이나 싸움에서 죽은 사람 — 장비도 함께 잃는다
function removeFallen(s, list) {
  for (const e of list) e.gear = 0;
  removeAdventurers(s, list.filter(e => e.kind === 'a'), 'lost');
  removePeople(s, list.filter(e => e.kind === 'p'), false);
}

function settleRaid(s, trip, members) {
  const f = trip.floor;
  const need = floorNeed(f) * CFG.bossPowerMul;
  const ratio = partyPower(s, members) / need * (0.85 + R(s) * 0.3);
  const win = ratio >= 1;
  const hurt = [], dead = [];
  for (const m of members) {
    const hp = win ? Math.min(0.6, 0.15 / ratio) : Math.min(0.9, 0.5 / ratio);
    if (!chance(s, hp)) continue;
    if (!win && chance(s, Math.min(0.8, 0.35 / ratio))) dead.push(m); else hurt.push(m);
  }
  const alive = members.filter(m => !dead.includes(m));
  for (const m of alive) {
    m.floor = 0;
    m.restUntil = s.day + CFG.restDays;
    if (hurt.includes(m)) m.hurt = CFG.hurtDaysMin + ri(s, 0, CFG.hurtDaysSpread);
    if (m.kind === 'a') m.trust = clamp(m.trust + (win ? CFG.trustBossWin : CFG.trustBossLose), 0, CFG.trustMax);
    m.exp += (CFG.advExpBase + CFG.advExpPerFloor * f) * 2;
  }
  let text;
  if (win) {
    const loot = alive.length * CFG.lootBase * Math.pow(CFG.lootMul, f - 1) * (CFG.delveBaseDays + f) * CFG.bossLootMul;
    const tax = loot * s.tax / 100;
    s.stone += tax * (1 - CFG.taxToFund);
    s.fund += tax * CFG.taxToFund;
    for (const m of alive) if (m.kind === 'a') m.purse += (loot - tax) / alive.length;
    s.relics += 2;
    s.store.push(f + CFG.gearBossBonus);
    s.bossDown = f;
    s.boss = 0;
    s.explore = 0;
    s.depth = f + 1;
    for (const a of s.adventurers) a.trust = Math.min(CFG.trustMax, a.trust + CFG.trustNewFloor);
    text = '토벌대가 「' + bossName(f) + '」을 쓰러뜨렸다! ' + (f + 1) + '층이 열렸다. 유물 둘과 장비 ' + (f + CFG.gearBossBonus) + '단계를 창고에.';
  } else {
    text = '토벌대가 「' + bossName(f) + '」에게 밀려 돌아왔다.';
  }
  if (dead.length) text += ' ' + dead.map(m => m.name).join(' · ') + '은 돌아오지 못했다.';
  say(s, text);
  removeFallen(s, dead);
  s.raid = null;
}

// ── 범람 날 ──
function wave(s) {
  const W = Math.round(waveAt(s, stirAverage(s)));
  const units = squads(s);
  const helpers = wallHelpers(s);
  const D = Math.round(defense(s));
  const held = D >= W;
  const crushed = !held && D < W * CFG.crushRatio;
  const bigWin = D >= W * 2;
  const lostFrac = Math.min(1, CFG.pressure * W / Math.max(1, D) * (crushed ? 1.5 : 1));
  const hurtShare = held ? CFG.hurtWin : CFG.hurtLose;
  const deathP = bigWin ? CFG.deathBigWin : held ? CFG.deathWin : crushed ? CFG.deathCrush : CFG.deathLose;
  const hurt = [], dead = [];
  const hit = e => { if (chance(s, deathP)) dead.push(e); else hurt.push(e); };

  // 부대의 체력: 병사(모험가)가 먼저 깎이고, 바닥나야 기사가 깎인다
  for (const u of units) {
    const n = u.members.length + (u.knight ? 1 : 0);
    const lost = lostFrac * n;
    if (u.members.length) {
      const p = Math.min(1, lost / u.members.length) * hurtShare;
      for (const m of u.members) if (chance(s, p)) hit(m);
    }
    if (u.knight) {
      const over = u.members.length ? Math.max(0, lost - u.members.length) : lostFrac;
      if (chance(s, Math.min(1, over) * CFG.knightSoloHurt)) hit(u.knight);
    }
  }
  const total = sum(units, u => u.power) || 1;
  const report = units.map(u => ({ name: u.name, kind: u.kind, n: u.members.length + (u.knight ? 1 : 0), power: Math.round(u.power), merit: Math.round(W * u.power / total) }))
    .sort((x, y) => y.merit - x.merit);

  for (const e of hurt) e.hurt = CFG.hurtDaysMin + ri(s, 0, CFG.hurtDaysSpread);
  for (const p of s.people) if (p.role === 'soldier' || p.role === 'knight') p.exp += held ? CFG.battleExpWin : CFG.battleExpLose;

  let lostFund = 0;
  const name = waveName(s.wave);
  if (held) {
    s.won += 1;
    s.losses = 0;
    if (s.wave.great) {
      s.greatWon += 1;
      s.greatDepth = Math.max(s.greatDepth, Math.round(stirAverage(s)));
    }
  } else {
    s.losses += 1;
    lostFund = Math.floor(s.fund * (crushed ? CFG.crushFund : CFG.loseFund));
    s.fund -= lostFund;
    const k = crushed ? 1.5 : 1;
    s.food *= 1 - Math.min(0.9, CFG.lossFood * k);
    s.wood *= 1 - Math.min(0.9, CFG.lossWood * k);
    s.iron *= 1 - Math.min(0.9, CFG.lossIron * k);
    if (crushed) for (const p of s.people) if (p.role === 'worker' && chance(s, CFG.crushVillagerDeath)) dead.push(p);
    // 뚫리면 팀에 내린 지침을 거둔다
    for (const t of s.teams) { t.floor = 0; t.stance = Math.max(0, t.stance - 1); }
  }
  // 놓친 한 수: 얼마나 모자랐나(남았나), 싸울 사람 한 명 · 방벽 한 단계가 방어력을 얼마나 보태나
  const mul = defenseMul(s);
  const fighters = sum(units, u => u.members.length + (u.knight ? 1 : 0));
  const hint = {
    gap: W - D,
    perFighter: fighters ? Math.round(sum(units, u => u.power) * mul / fighters) : 0,
    wallStep: Math.round((D / mul + CFG.wallFlat) * (mul + CFG.wallRate) - D),
  };
  s.lastBattle = {
    day: s.day, name, great: s.wave.great, power: W, defense: D, held, crushed, bigWin, hint,
    units: report, helpers: Math.round(helpers * defenseMul(s)),
    hurt: hurt.filter(e => !dead.includes(e)).map(e => e.name), dead: [...new Set(dead)].map(e => e.name), lostFund,
  };
  removeFallen(s, [...new Set(dead)]);
  if (held) say(s, name + '을 막아냈다. (전력 ' + W + ' · 방어력 ' + D + ')' + (report[0] ? ' 전공 1등 ' + report[0].name + '.' : ''));
  else say(s, name + '에 방벽이 뚫렸다. (전력 ' + W + ' · 방어력 ' + D + ') 연이어 ' + s.losses + '번째. 팀의 지침을 거두었다.');

  s.lastStir = stirAverage(s);
  s.stir = { sum: 0, n: 0 };
  if (s.losses >= CFG.fallAfter) {
    s.phase = 'fallen';
    s.speed = 0;
    say(s, '범람에 연이어 ' + CFG.fallAfter + '번 뚫려 마을을 잃었다.');
    return;
  }
  scheduleWave(s, yearOf(s.day) + 1);
}

// ── 장비 · 장터 ──
function gearPrice(lvl) { return Math.round(CFG.gearPrice * Math.pow(CFG.gearPriceMul, lvl - 1)); }

function marketPut(s, lvl, seller) {
  s.market.push({ lvl, seller });
  if (s.market.length > CFG.marketSlots) {
    s.market.sort((x, y) => y.lvl - x.lvl);
    const out = s.market.pop();                      // 가장 낮은 것은 떠돌이 상인이 반값에 걷어 간다
    payMarketSeller(s, out.seller, gearPrice(out.lvl) / 2);
  }
}

function payMarketSeller(s, seller, amount) {
  if (seller === 'smith') s.fund += amount;
  else if (seller === 'lord') s.stone += amount;
  else { const a = s.adventurers.find(x => x.id === seller); if (a) a.purse += amount; }
}

function marketTrade(s) {
  s.market.sort((x, y) => y.lvl - x.lvl);
  for (const a of s.adventurers.slice().sort((x, y) => y.purse - x.purse)) {
    const i = s.market.findIndex(m => m.lvl > a.gear && a.purse >= gearPrice(m.lvl) * 1.2 && m.seller !== a.id);
    if (i < 0) continue;
    const item = s.market.splice(i, 1)[0];
    const price = gearPrice(item.lvl);
    a.purse -= price;
    payMarketSeller(s, item.seller, price);
    if (a.gear > 0) s.market.push({ lvl: a.gear, seller: a.id });
    a.gear = item.lvl;
  }
}

// ── 영입 ──
function postRecruits(s) {
  s.recruits = CFG.recruitTiers.slice(0, CFG.recruitCount).map((tier, i) => {
    const a = newAdventurer(s, { exp: tier.exp * (0.7 + R(s) * 0.6) + (s.depth - 1) * CFG.newExpPerDepth, gear: tier.gear ? tier.gear + Math.floor(s.depth / 3) : 0 });
    a.tier = i;
    return a;
  });
}

function recruitPrice(s, a) {
  const tier = CFG.recruitTiers[a.tier] || CFG.recruitTiers[0];
  return Math.round(CFG.scoutBase * tier.mul * (1 + s.adventurers.length / 20) * (1 + s.depth / 10));
}

// ── 집사: 병사 · 사 오기 · 시설 ──
function steward(s) {
  // 병사: 어른의 2할쯤 (전략에 따라). 한 번 창을 들면 일꾼으로 돌아가지 않는다
  const adults = s.people.filter(p => (p.role === 'worker' || p.role === 'soldier') && p.age >= CFG.adultAge);
  const target = Math.round(adults.length * CFG.soldierShare * CFG.strategies[s.strategy].soldier);
  let soldiers = adults.filter(p => p.role === 'soldier').length;
  if (soldiers < target) {
    const cand = adults.filter(p => p.role === 'worker' && p.age <= 40).sort((x, y) => baseOf(y) - baseOf(x));
    for (const p of cand) { if (soldiers >= target) break; p.role = 'soldier'; soldiers += 1; }
  }

  // 곳간이 비거나 겨울 땔감이 모자라면 살림으로 사 온다
  const need = dailyFood(s);
  const rate = 1 + CFG.marketRate * s.buildings.market;
  if (s.food < need * 6 && s.fund > 1) {
    const buy = Math.min(s.fund, (need * 12 - s.food) / (CFG.exchange.food * rate));
    if (buy > 0) { s.fund -= buy; s.food = Math.min(foodCap(s), s.food + buy * CFG.exchange.food * rate); }
  }
  const se = seasonOf(s.day), dayIn = s.day % CFG.seasonDays;
  const fuel = CFG.fuelWinter * (s.people.length + s.adventurers.length);
  const fuelNeed = se === 3 ? fuel * (CFG.seasonDays - dayIn + 2) : se === 2 && dayIn >= 6 ? fuel * CFG.seasonDays : 0;
  if (s.wood < fuelNeed && s.fund > 1) {
    const buy = Math.min(s.fund, (fuelNeed - s.wood) / (CFG.exchange.wood * rate));
    s.fund -= buy; s.wood += buy * CFG.exchange.wood * rate;
  }

  if (s.day % CFG.stewardEvery !== 0) return;
  const key = pickBuilding(s);
  const c = buildCost(s, key);
  const pay = fundNeeded(s, c);
  if (pay + CFG.fundKeep <= s.fund && s.wood + 0.001 >= 0) {
    payBuild(s, c, 'fund');
    s.buildings[key] += 1;
    if (s.priority === key) s.priority = null;
    s.steward = BDEF[key].name + '을 ' + s.buildings[key] + '단계로 올렸습니다.';
    say(s, '집사가 ' + BDEF[key].name + '을 ' + s.buildings[key] + '단계로 올렸다.');
  } else {
    s.steward = stewardAdvice(s) || ('살림이 ' + Math.ceil(pay + CFG.fundKeep) + ' 모이면 ' + BDEF[key].name + '을 올리겠습니다. (지금 ' + Math.floor(s.fund) + ')');
  }
}

function stewardAdvice(s) {
  if (s.starve > 0) return '곳간이 비었습니다. 살림으로 먹을 것을 사 오고 있습니다.';
  const left = s.wave.day - s.day;
  const W = waveAt(s, stirAverage(s)), D = defense(s);
  if (left <= noticeDays(s) && D < W) return '범람이 ' + left + '일 남았는데 방어력이 모자랍니다. 떠돌이는 얕은 층으로만 보내겠습니다.';
  if (s.boss && !s.raid) return s.boss + '층의 주인이 길을 막고 있습니다. 토벌대를 보내 주십시오.';
  const loyal = s.adventurers.find(a => !a.annex && a.trust >= CFG.loyal);
  if (loyal && annexCount(s) < annexRooms(s) && !s.delegate.annex) return loyal.name + '이 충성을 바칩니다. 모험가 칸 → 별채에 들일 수 있습니다.';
  const k = knightsOf(s);
  for (const kn of k) {
    if (!squads(s).some(u => u.knight === kn && u.members.length) && kn.floor === 0 && kn.hurt === 0) return '기사 ' + kn.name + '에게 이끌 병사가 없습니다 — 제 몸으로 받아냅니다.';
  }
  return '';
}

// 집사가 고르는 시설: 「먼저 올리게」 → 전략 → 마석으로 쳐서 가장 싼 것
function pickBuilding(s) {
  if (s.priority) return s.priority;
  const need = dailyFood(s);
  const strat = CFG.strategies[s.strategy].keys;
  const goal = nextGoal(s);
  const keepNeeded = goal && goal.checks.some(c => c.label === '영주관' && c.have < c.need);
  let best = null, bestV = Infinity;
  for (const k of BKEYS) {
    let v = costValue(s, buildCost(s, k));
    if (strat.includes(k)) v /= CFG.strategyWeight;
    if (k === 'granary') v *= foodCap(s) < need * CFG.foodStockDays ? 0.7 : foodCap(s) >= need * CFG.foodStockDays * 1.5 ? 20 : 3;   // ◆ 모자라면 앞당기고, 넉넉하면 뒤로
    if (k === 'keep' && keepNeeded) v /= CFG.strategyWeight;                            // ◆ 작위에 영주관이 걸리면 앞당긴다
    if (k === 'annex' && !s.adventurers.some(a => a.trust >= CFG.loyal * 0.8)) v *= 3;    // ◆ 충성에 가까운 사람이 없으면 미룬다
    if (k === 'hall' && s.buildings.hall >= 1 && knightsOf(s).length < hallRooms(s)) v *= 3; // ◆ 빈 기사관이 있으면 미룬다
    if (v < bestV) { bestV = v; best = k; }
  }
  return best;
}

function buildCost(s, key) {
  const d = BDEF[key];
  const m = Math.pow(CFG.buildMul, s.buildings[key]) * (CFG.strategies[s.strategy].keys.includes(key) ? 1 - CFG.strategyDiscount : 1);
  return { wood: Math.round(d.cost[0] * m), iron: Math.round(d.cost[1] * m), stone: Math.round(d.cost[2] * m) };
}

// 마석으로 쳤을 때의 값
function costValue(s, c) {
  const rate = 1 + CFG.marketRate * s.buildings.market;
  return c.stone + c.wood / (CFG.exchange.wood * rate) + c.iron / (CFG.exchange.iron * rate);
}

// 곳간에 있는 나무 · 철을 먼저 쓰고, 모자라는 것만 마석으로 사 온다
function fundNeeded(s, c) {
  const rate = 1 + CFG.marketRate * s.buildings.market;
  const wood = Math.max(0, c.wood - Math.max(0, s.wood - winterFuelReserve(s)));
  const iron = Math.max(0, c.iron - s.iron);
  return c.stone + wood / (CFG.exchange.wood * rate) + iron / (CFG.exchange.iron * rate);
}

function winterFuelReserve(s) {
  const se = seasonOf(s.day);
  return se >= 2 ? CFG.fuelWinter * (s.people.length + s.adventurers.length) * CFG.seasonDays : 0;
}

function payBuild(s, c, from) {
  const pay = fundNeeded(s, c);
  const useWood = Math.min(c.wood, Math.max(0, s.wood - winterFuelReserve(s)));
  s.wood -= useWood;
  s.iron -= Math.min(c.iron, s.iron);
  s[from] -= pay;
}

// ── 집사에게 맡긴 일 (영주의 금고로, 남길 돈은 남기고) ──
function stewardErrands(s) {
  const d = s.delegate;
  if (d.annex) {
    const a = welcomeCandidate(s);
    if (a && welcomeCost(s, a) <= s.stone - s.reserve) welcome(s, a.id);
  }
  if (d.fill) fillTeams(s);
  if (d.gear && s.day % 2 === 0) { autoEquip(s); sellSurplus(s); buyForTeams(s); }
  if (d.raid && s.boss && !s.raid) {
    const plan = raidPlan(s);
    if (plan && plan.power >= floorNeed(s.boss) * CFG.bossPowerMul * CFG.raidAutoRatio) orderRaid(s);
  }
  if (d.knight) {
    const c = knightCandidates(s).find(p => p.kind === 'p');
    if (c && knightsOf(s).length < hallRooms(s) && knightCost(s) <= s.stone - s.reserve) dub(s, 'p' + c.id);
  }
}

// ── 작위 ──
function rankChecks(s, r) {
  const n = CFG.ranks[r];
  return [
    { label: '주민', have: s.people.length, need: n.pop },
    { label: '막아낸 범람', have: s.won, need: n.won },
    { label: '기사', have: knightsOf(s).length, need: n.knights },
    { label: '영주관', have: s.buildings.keep, need: n.keep },
    { label: '대범람을 막아낸 깊이', have: s.greatDepth, need: n.great },
    { label: '연 층', have: s.depth, need: n.depth },
  ];
}

function checkRank(s) {
  while (s.rank < CFG.ranks.length - 1 && rankChecks(s, s.rank + 1).every(c => c.have >= c.need)) {
    s.rank += 1;
    say(s, '왕국이 영주를 ' + CFG.ranks[s.rank].name + '으로 올렸다.');
  }
  if (s.rank === CFG.ranks.length - 1) s.crowned = true;
}

// ── 글 ──
function dateText(day) {
  return yearOf(day) + '년 · ' + CFG.seasons[seasonOf(day)] + ' · ' + ((day % CFG.seasonDays) + 1) + '일';
}

function say(s, text) {
  const d = s.day;
  s.log.unshift(yearOf(d) + '년 ' + CFG.seasons[seasonOf(d)] + ' ' + ((d % CFG.seasonDays) + 1) + '일 — ' + text);
  if (s.log.length > CFG.logKeep) s.log.length = CFG.logKeep;
}

// ─────────────────────────────────────────────────────────────
// 5. 명령 함수 — 단추 하나 = 함수 하나. 조건을 확인하고, 한 번에 바꾼다.
//    받아들이면 '' 를, 거절하면 그 까닭을 돌려준다 (화면이 한 줄로 띄움).
// ─────────────────────────────────────────────────────────────
const FALLEN = '마을을 잃었습니다. 「다시 시작」만 할 수 있습니다.';

function setTax(s, n) {
  if (s.phase !== 'play') return FALLEN;
  if (!CFG.taxChoices.includes(n)) return '고를 수 없는 세율입니다.';
  if (s.tax === n) return '';
  s.tax = n;
  say(s, '세율을 ' + n + '%로 정했다.');
  return '';
}

// 모험 방침 — 모든 팀과 떠돌이 일행에 한 번에
function setStance(s, n) {
  if (s.phase !== 'play') return FALLEN;
  if (![0, 1, 2].includes(n)) return '고를 수 없는 방침입니다.';
  s.stance = n;
  for (const t of s.teams) t.stance = n;
  say(s, '모든 팀에 「' + CFG.stanceNames[n] + '」를 내렸다.');
  return '';
}

function setStrategy(s, n) {
  if (s.phase !== 'play') return FALLEN;
  if (!CFG.strategies[n]) return '고를 수 없는 전략입니다.';
  if (s.strategy === n) return '';
  s.strategy = n;
  say(s, '집사에게 「' + CFG.strategies[n].name + '」으로 꾸리라고 일렀다.');
  return '';
}

function setSpeed(s, n) {
  if (s.phase !== 'play') return '마을을 잃어 시간이 멈췄습니다.';
  if (!CFG.speeds.includes(n)) return '고를 수 없는 빠르기입니다.';
  s.speed = n;
  return '';
}

function toggleDelegate(s, key) {
  if (s.phase !== 'play') return FALLEN;
  if (!(key in s.delegate)) return '맡길 수 없는 일입니다.';
  s.delegate[key] = !s.delegate[key];
  return '';
}

function setReserve(s, delta) {
  if (s.phase !== 'play') return FALLEN;
  s.reserve = clamp(s.reserve + delta, 0, 9990);
  return '';
}

function toggleOption(s, key) {
  if (!(key in s.options)) return '';
  s.options[key] = !s.options[key];
  return '';
}

// ── 시설 ──
function setPriority(s, key) {
  if (s.phase !== 'play') return FALLEN;
  if (!BDEF[key]) return '없는 시설입니다.';
  s.priority = s.priority === key ? null : key;
  if (s.priority) say(s, '집사에게 ' + BDEF[key].name + '을 먼저 올리라고 짚어 두었다.');
  return '';
}

function buildNow(s, key) {
  if (s.phase !== 'play') return FALLEN;
  if (!BDEF[key]) return '없는 시설입니다.';
  const c = buildCost(s, key);
  const pay = Math.ceil(fundNeeded(s, c));
  if (s.stone < pay) return '금고가 ' + (pay - Math.floor(s.stone)) + ' 모자랍니다. (' + BDEF[key].name + ' 마석 ' + pay + ')';
  payBuild(s, c, 'stone');
  s.buildings[key] += 1;
  if (s.priority === key) s.priority = null;
  say(s, '영주가 금고를 열어 ' + BDEF[key].name + '을 ' + s.buildings[key] + '단계로 올렸다.');
  return '';
}

// ── 별채 · 포상 · 혼인 · 내보내기 ──
function rewardCost(a) { return Math.max(CFG.rewardMin, Math.round(gearPrice(Math.max(1, a.gear)) / CFG.rewardDiv)); }

function welcomeCandidate(s) {
  if (annexCount(s) >= annexRooms(s)) return null;
  return s.adventurers.filter(a => !a.annex).sort((x, y) => y.trust - x.trust)[0] || null;
}

function welcomeCost(s, a) {
  const n = Math.ceil(Math.max(0, CFG.loyal - a.trust) / CFG.rewardTrust);
  return n * rewardCost(a) + CFG.annexCost;
}

// 맞아들인다: 포상으로 충성을 받고 별채에 들이기까지 한 번에. 모자라면 한 푼도 쓰지 않는다
function welcome(s, id) {
  if (s.phase !== 'play') return FALLEN;
  const a = s.adventurers.find(x => x.id === id);
  if (!a || a.annex) return '맞아들일 사람이 없습니다.';
  if (annexCount(s) >= annexRooms(s)) return '별채에 빈자리가 없습니다. 별채를 올리세요.';
  const cost = welcomeCost(s, a);
  if (s.stone < cost) return '금고가 ' + Math.ceil(cost - s.stone) + ' 모자랍니다. (맞아들이는 값 ' + cost + ')';
  const n = Math.ceil(Math.max(0, CFG.loyal - a.trust) / CFG.rewardTrust);
  s.stone -= cost;
  a.trust = Math.min(CFG.trustMax, a.trust + n * CFG.rewardTrust);
  a.annex = true;
  say(s, a.name + '이 충성을 맹세하고 별채에 들었다.' + (n ? ' (포상 ' + n + '번)' : ''));
  return '';
}

function reward(s, id) {
  if (s.phase !== 'play') return FALLEN;
  const a = s.adventurers.find(x => x.id === id);
  if (!a) return '없는 사람입니다.';
  const c = rewardCost(a);
  if (s.stone < c) return '금고가 ' + Math.ceil(c - s.stone) + ' 모자랍니다. (포상 ' + c + ')';
  s.stone -= c;
  a.trust = Math.min(CFG.trustMax, a.trust + CFG.rewardTrust);
  say(s, a.name + '에게 포상을 내렸다. (마석 ' + c + ')');
  return '';
}

function unannex(s, id) {
  if (s.phase !== 'play') return FALLEN;
  const a = s.adventurers.find(x => x.id === id);
  if (!a || !a.annex) return '별채에 사는 사람이 아닙니다.';
  if (a.floor > 0) return a.name + '은 구멍 속에 있습니다.';
  if (guestCount(s) >= rooms(s)) return '여관에 빈방이 없어 별채를 거둘 수 없습니다.';
  a.annex = false;
  a.trust = Math.max(0, a.trust + CFG.trustUnannex);
  if (a.gear > 0) { s.store.push(a.gear); a.gear = 0; }
  dropFromTeams(s, 'a' + a.id);
  say(s, a.name + '의 별채를 거두었다. 장비는 창고로.');
  return '';
}

function dismiss(s, id) {
  if (s.phase !== 'play') return FALLEN;
  const a = s.adventurers.find(x => x.id === id);
  if (!a) return '없는 사람입니다.';
  if (a.floor > 0) return a.name + '은 구멍 속에 있습니다.';
  removeAdventurers(s, [a], a.annex ? 'store' : 'take');
  say(s, a.name + '을 마을에서 내보냈다.');
  return '';
}

function marry(s, id) {
  if (s.phase !== 'play') return FALLEN;
  const a = s.adventurers.find(x => x.id === id);
  if (!a || !a.annex) return '별채에 사는 사람만 맺어 줄 수 있습니다.';
  if (a.mate) return a.name + '은 이미 짝이 있습니다.';
  const b = s.adventurers.filter(x => x.annex && !x.mate && x.id !== a.id).sort((x, y) => y.trust - x.trust)[0];
  if (!b) return '별채에 짝이 될 사람이 없습니다.';
  a.mate = b.id; b.mate = a.id;
  say(s, '영주가 ' + a.name + '와 ' + b.name + '를 맺어 주었다.');
  return '';
}

function recruit(s, idx) {
  if (s.phase !== 'play') return FALLEN;
  const r = s.recruits[idx];
  if (!r) return '그 사람은 이미 떠났습니다.';
  if (guestCount(s) >= rooms(s)) return '여관에 빈방이 없습니다.';
  const price = recruitPrice(s, r);
  if (s.stone < price) return '금고가 ' + Math.ceil(price - s.stone) + ' 모자랍니다. (영입 ' + price + ')';
  s.stone -= price;
  s.recruits.splice(idx, 1);
  delete r.tier;
  r.trust = Math.max(r.trust, 55);
  s.adventurers.push(r);
  say(s, r.name + '(' + CFG.styles[r.style] + ' · ' + CFG.traits[r.trait] + ')을 마석 ' + price + '에 불러들였다.');
  return '';
}

// ── 팀 ──
function teamCandidates(s) {
  const inTeam = new Set(s.teams.flatMap(t => t.members));
  return s.adventurers.filter(a => a.annex && !inTeam.has('a' + a.id))
    .concat(knightsOf(s).filter(p => !inTeam.has('p' + p.id)));
}

function raidLocked(s, i) { return s.raid && s.raid.departed && s.raid.teams.includes(i); }

function teamAdd(s, i) {
  if (s.phase !== 'play') return FALLEN;
  const t = s.teams[i];
  if (!t) return '없는 팀입니다.';
  if (raidLocked(s, i)) return t.name + ' 팀은 토벌에 나가 있습니다.';
  if (t.members.length >= CFG.teamSize) return t.name + ' 팀이 꽉 찼습니다 (' + CFG.teamSize + '명).';
  const cand = teamCandidates(s);
  if (!cand.length) return '팀에 넣을 사람이 없습니다 — 별채에 든 모험가와 기사만 넣을 수 있습니다.';
  const have = new Set(t.members.map(r => byRef(s, r)).filter(e => e && e.kind === 'a').map(e => e.style));
  cand.sort((x, y) => (have.has(x.style) ? 1 : 0) - (have.has(y.style) ? 1 : 0) || delvePower(s, y) - delvePower(s, x));
  t.members.push(refOf(cand[0]));
  return '';
}

function teamRemove(s, i, ref) {
  if (s.phase !== 'play') return FALLEN;
  const t = s.teams[i];
  if (!t) return '없는 팀입니다.';
  if (raidLocked(s, i)) return t.name + ' 팀은 토벌에 나가 있습니다.';
  t.members = t.members.filter(r => r !== ref);
  return '';
}

function teamFloor(s, i, delta) {
  if (s.phase !== 'play') return FALLEN;
  const t = s.teams[i];
  if (!t) return '없는 팀입니다.';
  t.floor = clamp(t.floor + delta, 0, s.depth);
  return '';
}

function teamStance(s, i) {
  if (s.phase !== 'play') return FALLEN;
  const t = s.teams[i];
  if (!t) return '없는 팀입니다.';
  t.stance = (t.stance + 1) % 3;
  return '';
}

function fillTeams(s) {
  for (let i = 0; i < s.teams.length; i++) {
    if (raidLocked(s, i)) continue;
    const t = s.teams[i];
    while (t.members.length < CFG.teamSize) {
      const cand = teamCandidates(s).filter(e => e.kind === 'a');     // 집사는 기사를 팀에 넣지 않는다
      if (!cand.length) return;
      const have = new Set(t.members.map(r => byRef(s, r)).filter(e => e && e.kind === 'a').map(e => e.style));
      cand.sort((x, y) => (have.has(x.style) ? 1 : 0) - (have.has(y.style) ? 1 : 0) || delvePower(s, y) - delvePower(s, x));
      t.members.push(refOf(cand[0]));
    }
  }
}

// ── 층의 주인 토벌 ──
function raidPlan(s) {
  const teams = s.teams.map((t, i) => ({ i, m: t.members.map(r => byRef(s, r)).filter(Boolean) }))
    .filter(x => x.m.length)
    .sort((x, y) => partyPower(s, y.m) - partyPower(s, x.m))
    .slice(0, 3);
  if (!teams.length) return null;
  return { teams: teams.map(x => x.i), power: partyPower(s, teams.flatMap(x => x.m)) };
}

function orderRaid(s) {
  if (s.phase !== 'play') return FALLEN;
  if (!s.boss) return '길을 막고 있는 층의 주인이 없습니다.';
  if (s.raid) return '토벌대가 이미 꾸려져 있습니다.';
  const plan = raidPlan(s);
  if (!plan) return '토벌대로 묶을 팀이 없습니다. 팀부터 꾸리세요.';
  s.raid = { teams: plan.teams, departed: false };
  say(s, '토벌 명령: ' + plan.teams.map(i => s.teams[i].name).join(' · ') + ' (전력 ' + Math.round(plan.power) + ' / 주인 ' + Math.round(floorNeed(s.boss) * CFG.bossPowerMul) + '). 모두 돌아와 쉬면 떠난다.');
  return '';
}

function cancelRaid(s) {
  if (s.phase !== 'play') return FALLEN;
  if (!s.raid) return '꾸려진 토벌대가 없습니다.';
  if (s.raid.departed) return '토벌대는 이미 내려갔습니다.';
  s.raid = null;
  say(s, '토벌 명령을 거두었다.');
  return '';
}

// ── 기사 ──
function knightCost(s) { return Math.round(CFG.knightCost * Math.pow(CFG.knightCostMul, knightsOf(s).length)); }

function knightCandidates(s) {
  const soldiers = s.people.filter(p => p.role === 'soldier' && p.floor === 0 && baseOf(p) >= CFG.knightNeedPower && p.exp >= CFG.knightNeedExp);
  const loyal = s.adventurers.filter(a => a.floor === 0 && a.trust >= CFG.loyal);
  return soldiers.concat(loyal).sort((x, y) => fightPower(s, y) - fightPower(s, x));
}

function dub(s, ref) {
  if (s.phase !== 'play') return FALLEN;
  const e = byRef(s, ref);
  if (!e) return '없는 사람입니다.';
  if (knightsOf(s).length >= hallRooms(s)) return '기사관에 자리가 없습니다. 기사관을 올리세요.';
  if (!knightCandidates(s).includes(e)) return e.name + '은 아직 기사가 될 만하지 않습니다.';
  const c = knightCost(s);
  if (s.stone < c) return '금고가 ' + Math.ceil(c - s.stone) + ' 모자랍니다. (서임 ' + c + ')';
  s.stone -= c;
  if (e.kind === 'p') {
    if (nameTaken(s, e.name)) e.name = freshName(s);
    e.role = 'knight';
  } else {
    const hh = s.households.length < hhCap(s) ? newHousehold(s)
      : s.households.slice().sort((x, y) => s.people.filter(p => p.hh === x.id).length - s.people.filter(p => p.hh === y.id).length)[0];
    if (!hh) return '기사가 살 가구 자리가 없습니다.';
    const p = addPerson(s, hh.id, e.age, 'knight', e);
    p.name = e.name; p.exp = e.exp; p.gear = e.gear;
    const old = 'a' + e.id;
    for (const t of s.teams) t.members = t.members.map(r => r === old ? 'p' + p.id : r);
    e.gear = 0;
    s.adventurers = s.adventurers.filter(a => a.id !== e.id);
  }
  say(s, '영주가 ' + e.name + '을 기사로 세웠다. (마석 ' + c + ')');
  return '';
}

function unknight(s, id) {
  if (s.phase !== 'play') return FALLEN;
  const p = s.people.find(x => x.id === id && x.role === 'knight');
  if (!p) return '기사가 아닙니다.';
  if (p.floor > 0) return p.name + '은 구멍 속에 있습니다.';
  p.role = 'soldier';
  if (p.gear > 0) { s.store.push(p.gear); p.gear = 0; }
  dropFromTeams(s, 'p' + p.id);
  say(s, '기사 ' + p.name + '을 해임했다. 병사로 돌아갔고 장비는 창고로.');
  return '';
}

// ── 창고와 장터 ──
// 영주가 장비를 입힐 수 있는 사람: 별채의 모험가와 기사 (구멍 속에 있으면 못 입힘)
function gearTargets(s) {
  return s.adventurers.filter(a => a.annex && a.floor === 0).concat(knightsOf(s).filter(p => p.floor === 0));
}

function wear(s, e, idx) {
  const lvl = s.store[idx];
  s.store.splice(idx, 1);
  if (e.gear > 0) s.store.push(e.gear);
  e.gear = lvl;
  if (e.kind === 'a') e.trust = Math.min(CFG.trustMax, e.trust + CFG.trustGift);
}

function bestStore(s) {
  let bi = -1;
  s.store.forEach((l, i) => { if (bi < 0 || l > s.store[bi]) bi = i; });
  return bi;
}

// 좋은 것부터 입힌다: 창고의 가장 좋은 것을 가장 허술한 사람에게
function autoEquip(s) {
  if (s.phase !== 'play') return FALLEN;
  let n = 0;
  for (let guard = 0; guard < 200; guard++) {
    const bi = bestStore(s);
    const t = gearTargets(s).sort((x, y) => (x.gear || 0) - (y.gear || 0))[0];
    if (bi < 0 || !t || s.store[bi] <= (t.gear || 0)) break;
    wear(s, t, bi);
    n += 1;
  }
  if (n) say(s, '창고의 장비 ' + n + '벌을 입혔다.');
  return n ? '' : '입혀서 나아질 사람이 없습니다.';
}

function equipPerson(s, ref) {
  if (s.phase !== 'play') return FALLEN;
  const e = byRef(s, ref);
  if (!e) return '없는 사람입니다.';
  if (e.floor > 0) return e.name + '은 구멍 속에 있습니다.';
  if (!gearTargets(s).includes(e)) return '별채의 모험가와 기사에게만 입힐 수 있습니다.';
  const bi = bestStore(s);
  if (bi < 0 || s.store[bi] <= (e.gear || 0)) return '창고에 ' + e.name + '의 것보다 좋은 장비가 없습니다.';
  const lvl = s.store[bi];
  wear(s, e, bi);
  say(s, e.name + '에게 장비 ' + lvl + '단계를 입혔다.');
  return '';
}

function sellItem(s, idx) {
  if (s.phase !== 'play') return FALLEN;
  const lvl = s.store[idx];
  if (!lvl) return '창고에 없는 장비입니다.';
  s.store.splice(idx, 1);
  const got = Math.round(gearPrice(lvl) * CFG.gearSell);
  s.stone += got;
  marketPut(s, lvl, 'none');
  say(s, '장비 ' + lvl + '단계를 장터에 넘기고 마석 ' + got + '을 받았다.');
  return '';
}

// 남는 것을 판다: 입을 사람 누구의 것보다도 좋지 않은 것
function sellSurplus(s) {
  if (s.phase !== 'play') return FALLEN;
  const t = gearTargets(s).concat(s.adventurers.filter(a => a.annex && a.floor > 0), knightsOf(s).filter(p => p.floor > 0));
  if (!t.length) return '입을 사람이 없어 무엇이 남는지 알 수 없습니다.';
  const worst = Math.min(...t.map(e => e.gear || 0));
  let n = 0, got = 0;
  for (let i = s.store.length - 1; i >= 0; i--) {
    if (s.store[i] > worst) continue;
    const lvl = s.store.splice(i, 1)[0];
    got += Math.round(gearPrice(lvl) * CFG.gearSell);
    marketPut(s, lvl, 'none');
    n += 1;
  }
  s.stone += got;
  if (n) say(s, '남는 장비 ' + n + '벌을 팔아 마석 ' + got + '을 받았다.');
  return n ? '' : '남는 장비가 없습니다.';
}

function buyItem(s, idx) {
  if (s.phase !== 'play') return FALLEN;
  const item = s.market[idx];
  if (!item) return '장터에 없는 장비입니다.';
  const price = gearPrice(item.lvl);
  if (s.stone < price) return '금고가 ' + Math.ceil(price - s.stone) + ' 모자랍니다. (장비 ' + price + ')';
  s.market.splice(idx, 1);
  s.stone -= price;
  payMarketSeller(s, item.seller, price);
  s.store.push(item.lvl);
  say(s, '장터에서 장비 ' + item.lvl + '단계를 마석 ' + price + '에 사 창고에 들였다.');
  return '';
}

// 맡긴 「장비」: 가장 허술한 사람보다 나은 것 가운데 가장 싼 것을 하루 한 벌까지
function buyForTeams(s) {
  const t = gearTargets(s);
  if (!t.length) return;
  const worst = Math.min(...t.map(e => e.gear || 0));
  if (s.store.some(l => l > worst)) { autoEquip(s); return; }
  const money = s.stone - s.reserve;
  const i = s.market.map((m, k) => ({ m, k })).filter(x => x.m.lvl > worst && gearPrice(x.m.lvl) <= money / 2)
    .sort((x, y) => x.m.lvl - y.m.lvl)[0];
  if (i && buyItem(s, i.k) === '') autoEquip(s);
}

// ─────────────────────────────────────────────────────────────
// 6. 영주 칸의 셈 — 상태를 읽기만 한다
// ─────────────────────────────────────────────────────────────
function nextGoal(s) {
  if (s.rank >= CFG.ranks.length - 1) return null;
  return { name: CFG.ranks[s.rank + 1].name, checks: rankChecks(s, s.rank + 1) };
}

// 지금 할 일: 한 줄 + 단추 하나. 맡기지 않은 일과 영주만 할 수 있는 일
function todoList(s) {
  const out = [];
  const money = Math.floor(s.stone);
  if (s.boss && !s.raid && !s.delegate.raid) {
    const plan = raidPlan(s);
    out.push(plan
      ? { text: '층의 주인 「' + bossName(s.boss) + '」이 ' + s.boss + '층을 막고 있습니다', sub: '센 팀 셋을 묶어 전력 ' + Math.round(plan.power) + ' · 주인 ' + Math.round(floorNeed(s.boss) * CFG.bossPowerMul), label: '토벌대를 보낸다', act: 'raid' }
      : { text: '층의 주인 「' + bossName(s.boss) + '」이 ' + s.boss + '층을 막고 있습니다', sub: '토벌대로 묶을 팀이 없습니다 — 별채의 모험가로 팀을 꾸리십시오', label: '팀을 꾸린다', act: 'goto', arg: 'adv:team' });
  }
  const g = nextGoal(s);
  const needKnights = g && g.checks.find(c => c.label === '기사' && c.have < c.need);
  if (knightsOf(s).length < hallRooms(s) && !s.delegate.knight) {
    const c = knightCandidates(s)[0];
    if (c) out.push({ text: c.name + '은 기사가 될 만합니다', sub: (c.kind === 'p' ? '병사' : '충성하는 모험가') + ' · 전력 ' + Math.round(fightPower(s, c)) + ' · 기사 한 명이 병사 여섯을 이끕니다', label: '서임한다 · ' + knightCost(s), act: 'dub', arg: refOf(c), cost: knightCost(s) });
  } else if (needKnights && hallRooms(s) <= knightsOf(s).length && s.priority !== 'hall') {
    out.push({ text: '작위에 기사가 ' + needKnights.need + '명 필요합니다', sub: '기사관 한 단계에 기사 한 명 — 기사관이 모자랍니다', label: '기사관부터 올리게', act: 'priority', arg: 'hall' });
  }
  if (!s.delegate.annex) {
    const a = welcomeCandidate(s);
    if (a) out.push({ text: a.name + '을 별채로 맞아들일 수 있습니다', sub: '신뢰 ' + Math.round(a.trust) + ' · ' + (a.trust >= CFG.loyal ? '충성을 맹세했습니다' : '포상으로 충성을 받고') + ' 별채를 내줍니다 — 그래야 팀에 넣을 수 있습니다', label: '맞아들인다 · ' + welcomeCost(s, a), act: 'welcome', arg: a.id, cost: welcomeCost(s, a) });
  }
  if (!s.delegate.fill && teamCandidates(s).some(e => e.kind === 'a') && s.teams.some(t => t.members.length < CFG.teamSize)) {
    const i = s.teams.findIndex(t => t.members.length < CFG.teamSize);
    out.push({ text: '팀 없는 별채 모험가가 있습니다', sub: '빈자리에, 그 팀에 없는 갈래부터 넣습니다', label: s.teams[i].name + ' 팀에 넣는다', act: 'teamAdd', arg: i });
  }
  if (!s.delegate.gear && s.store.length && gearTargets(s).some(e => s.store.some(l => l > (e.gear || 0)))) {
    out.push({ text: '창고에 입힐 만한 장비가 있습니다', sub: '가장 좋은 것 ' + Math.max(...s.store) + '단계 · 별채의 모험가와 기사에게', label: '좋은 것부터 입힌다', act: 'autoEquip' });
  }
  if (s.buildings.annex === 0 && s.adventurers.some(a => a.trust >= CFG.loyal * 0.8) && s.priority !== 'annex') {
    out.push({ text: '충성에 가까운 모험가가 있습니다', sub: '별채가 없으면 맞아들일 수 없습니다', label: '별채부터 올리게', act: 'priority', arg: 'annex' });
  }
  const low = s.adventurers.filter(a => !a.annex && a.trust < CFG.trustLeave + 5).length;
  if (s.tax > CFG.taxFair && low >= Math.max(2, s.adventurers.length / 3)) {
    out.push({ text: '신뢰가 바닥난 모험가 ' + low + '명 — 곧 짐을 쌉니다', sub: '지금 세율 ' + s.tax + '%', label: '세금을 가볍게', act: 'tax', arg: 10 });
  }
  const r = s.recruits.map((x, i) => ({ x, i, p: recruitPrice(s, x) })).filter(o => o.p <= money)[0];
  if (r && guestCount(s) < rooms(s)) out.push({ text: '여관에 ' + CFG.recruitTiers[r.x.tier].name + ' ' + r.x.name + '이 이름을 걸었습니다', sub: CFG.styles[r.x.style] + ' · ' + CFG.traits[r.x.trait] + ' · 마석 ' + r.p, label: '만나 본다', act: 'goto', arg: 'adv:recruit' });
  return out;
}

// ─────────────────────────────────────────────────────────────
// 7. 저장 — localStorage. 앞에 판 번호(v)를 붙이고, 옛 판(1)은 이어받는다
//    · 깨진 저장은 지우지 않고 「…-broken」 칸에 따로 남긴다
//    · 저장이 안 되면 saveInfo.ok 가 false — 화면이 경고를 띄운다
//    · 다른 창이 같은 마을을 저장하면 saveInfo.yielded — 이 창은 멈추고 저장하지 않는다
// ─────────────────────────────────────────────────────────────
const saveInfo = { ok: true, checked: false, yielded: false };
const brokenKey = () => CFG.saveKey + '-broken';

function saveState(s) {
  if (saveInfo.yielded) return false;                  // 다른 창에 넘겨준 동안은 덮어쓰지 않는다
  try {
    const str = JSON.stringify(s);
    localStorage.setItem(CFG.saveKey, str);
    if (!saveInfo.checked) {                           // 처음 한 번은 다시 읽어 정말 남았는지 본다
      if (localStorage.getItem(CFG.saveKey) !== str) throw new Error('다시 읽으니 다름');
      saveInfo.checked = true;
    }
    saveInfo.ok = true;
  } catch (e) {
    saveInfo.ok = false;                               // 저장을 막은 브라우저 · 자리가 찬 브라우저
  }
  return saveInfo.ok;
}

// 저장 글자 → 마을. 모양이 다르면 던진다 (불러오기 파일도 같은 검사를 거친다)
function parseSave(raw) {
  const data = JSON.parse(raw);
  if (data && data.v === CFG.saveVersion && looksLikeState(data)) return data;
  if (data && data.v === 1 && data.state) return migrateV1(data.state);
  throw new Error('모양이 다름');
}

function loadState() {
  let raw = null;
  try { raw = localStorage.getItem(CFG.saveKey); } catch (e) { raw = null; }
  if (!raw) return newState();
  try {
    return parseSave(raw);
  } catch (e) {
    let kept = false;
    try { localStorage.setItem(brokenKey(), raw); kept = true; } catch (e2) { kept = false; }
    const s = newState();
    say(s, kept ? '저장이 깨져 있어 새 판으로 시작했다. 깨진 저장은 지우지 않고 따로 남겨 두었다 (기록 탭 → 저장).'
                : '저장이 깨져 있어 새 판으로 시작했다.');
    return s;
  }
}

function brokenSave() {
  try { return localStorage.getItem(brokenKey()); } catch (e) { return null; }
}

function looksLikeState(s) {
  const nums = ['seed', 'rng', 'day', 'speed', 'rank', 'stone', 'fund', 'food', 'wood', 'iron', 'tax', 'stance', 'strategy', 'depth', 'explore', 'losses', 'won', 'nextId'];
  if (!nums.every(k => Number.isFinite(s[k]))) return false;
  const arrays = ['adventurers', 'people', 'households', 'teams', 'trips', 'store', 'market', 'recruits', 'log'];
  if (!arrays.every(k => Array.isArray(s[k]))) return false;
  if (!s.buildings || !BKEYS.every(k => Number.isFinite(s.buildings[k]))) return false;
  if (!s.wave || !Number.isFinite(s.wave.day) || !s.stir || !s.delegate || !s.options) return false;
  return s.phase === 'play' || s.phase === 'fallen';
}

// 1판(첫 판)의 저장: 금고 · 살림 · 세율 · 층 · 막아낸 범람 · 시설 다섯 · 모험가를 이어받고, 마을 사람은 새로 들인다
function migrateV1(old) {
  const s = newState();
  if (!Number.isFinite(old.day) || !Array.isArray(old.adventurers)) throw new Error('1판 저장이 깨짐');
  s.day = old.day;
  s.stone = old.stone || 0; s.fund = old.fund || 0;
  s.tax = CFG.taxChoices.includes(old.tax) ? old.tax : 20;
  s.stance = [0, 1, 2].includes(old.stance) ? old.stance : 1;
  s.depth = Math.max(1, old.depth || 1);
  s.won = old.won || 0; s.losses = old.losses || 0;
  s.rank = Math.min(old.rank || 0, CFG.ranks.length - 1);          // ◆ 작위는 깎지 않는다
  for (const k of ['inn', 'tavern', 'wall', 'yard', 'smithy']) s.buildings[k] = (old.buildings && old.buildings[k]) || 0;
  s.adventurers = old.adventurers.map(o => {
    const base = clamp(Math.round(o.power || 12), 6, 18);
    const a = newAdventurer(s, { name: o.name, age: o.age, str: Math.ceil(base / 2), nerve: Math.floor(base / 2), exp: Math.max(0, ((o.power || 12) / base - 1) * CFG.expHalf), trust: o.trust });
    a.purse = o.purse || 0;
    return a;
  });
  s.teams.forEach(t => { t.stance = s.stance; });
  s.log = [];
  scheduleWave(s, yearOf(s.day));
  say(s, '옛 저장(1판)을 이어받았다. 마을 사람과 가구는 새로 들였다.');
  return s;
}

// ─────────────────────────────────────────────────────────────
// 8. selfTest — 콘솔에서 selfTest() · selfTest(60, 10) · selfTest(60, 5, { knight: true, tax: 35 })
//    화면과 지금 판은 건드리지 않고, 새 마을을 years 해 동안 돌린다.
//    opts: tax · stance · strategy · knight(기사 서임도 맡김) · seed
// ─────────────────────────────────────────────────────────────
function selfTest(years = 60, runs = 1, opts = {}) {
  const results = [];
  for (let r = 0; r < runs; r++) {
    const s = newState(opts.seed !== undefined ? opts.seed + r : undefined);
    if (opts.tax !== undefined) s.tax = opts.tax;
    if (opts.stance !== undefined) setStance(s, opts.stance);
    if (opts.strategy !== undefined) s.strategy = opts.strategy;
    if (opts.knight) s.delegate.knight = true;
    const problems = [], table = [];
    let crownYear = '-', breaches = 0, prevLoss = 0, peakPop = 0;
    for (let d = 0; d < years * CFG.yearDays && s.phase === 'play'; d++) {
      stepDay(s);
      const bad = findBroken(s);
      if (bad.length) { problems.push(dateText(s.day) + ': ' + bad.join(', ')); if (problems.length > 20) break; }
      if (s.crowned && crownYear === '-') crownYear = yearOf(s.day);
      if (s.losses > prevLoss) breaches += 1;
      prevLoss = s.losses;
      peakPop = Math.max(peakPop, s.people.length);
      if (s.day % (CFG.yearDays * (years > 30 ? 5 : 1)) === 0 && runs === 1) table.push(summaryRow(s));
    }
    if (runs === 1 && !opts.quiet) console.table(table);
    results.push({
      판: r + 1, 씨앗: s.seed, 끝: s.phase === 'play' ? '살아 있음' : '잃음 ' + dateText(s.day),
      주민: s.people.length, 모험가: s.adventurers.length, 기사: knightsOf(s).length, 연층: s.depth,
      막음: s.won, 뚫림: breaches, 작위: CFG.ranks[s.rank].name, 대공된해: crownYear, 문제: problems.length,
    });
    if (problems.length && !opts.quiet) console.warn('깨진 값', problems);
  }
  if (runs > 1 && !opts.quiet) console.table(results);
  const broken = results.reduce((t, x) => t + x.문제, 0);
  if (!opts.quiet) console.log(broken ? '깨진 값이 ' + broken + '번 나왔습니다.' : years + '년 × ' + runs + '판: NaN · 음수 없음.');
  return results;
}

// 밸런스 목표 시험 — 콘솔에서 targetTest() · targetTest(60, 10)
// CFG.targets 의 범위를 벗어나면 「실패」라고 알린다. 「너무 쉬움」 같은 약점이 시험 실패로 드러나게 한다.
function targetTest(years = 60, runs = 5) {
  const T = CFG.targets;
  const crownYears = rs => rs.map(r => (r.대공된해 === '-' ? Infinity : r.대공된해));
  const median = a => { const b = [...a].sort((x, y) => x - y), m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; };
  const show = y => (Number.isFinite(y) ? y + '년' : years + '년 안에 못 됨');
  const normal = median(crownYears(selfTest(years, runs, { knight: true, tax: 20, seed: 1000, quiet: true })));
  const heavy = median(crownYears(selfTest(years, runs, { knight: true, tax: 35, seed: 1000, quiet: true })));
  const [lo, hi] = T.crownYear;
  const rows = [{
    목표: '기사에게 맡기고 보통 세금이면 대공이 되는 해', 기준: lo + '~' + hi + '년', 실제: show(normal),
    판정: normal < lo ? '실패 — 너무 쉬움' : normal > hi ? '실패 — 너무 어려움' : '통과',
  }];
  if (T.heavyNotFaster) rows.push({
    목표: '무거운 세금이 보통 세금보다 빠르지 않음', 기준: '35% ≥ 20%', 실제: show(heavy) + ' / ' + show(normal),
    판정: heavy >= normal ? '통과' : '실패 — 무거운 세금이 늘 정답',
  });
  console.table(rows);
  const pass = rows.every(r => r.판정 === '통과');
  console.log(pass ? '밸런스 목표를 모두 지켰습니다.' : '밸런스 목표를 벗어났습니다 (' + years + '년 × ' + runs + '판). CFG 숫자를 고칠 때입니다.');
  return { pass, rows };
}

function summaryRow(s) {
  return {
    해: yearOf(s.day) - 1, 가구: s.households.length, 주민: s.people.length,
    병사: s.people.filter(p => p.role === 'soldier').length, 기사: knightsOf(s).length,
    모험가: s.adventurers.length, 별채: annexCount(s), 연층: s.depth,
    금고: Math.floor(s.stone), 살림: Math.floor(s.fund), 식량: Math.floor(s.food), 나무: Math.floor(s.wood), 철: Math.floor(s.iron),
    방어력: Math.round(defense(s)), 막음: s.won, 작위: CFG.ranks[s.rank].name,
    시설: BKEYS.map(k => s.buildings[k]).join('·'),
  };
}

function findBroken(s) {
  const bad = [];
  const check = (name, v, min) => { if (!Number.isFinite(v) || v < (min === undefined ? 0 : min) - 1e-9) bad.push(name + '=' + v); };
  ['day', 'stone', 'fund', 'food', 'wood', 'iron', 'won', 'losses', 'explore', 'relics'].forEach(k => check(k, s[k]));
  check('depth', s.depth, 1);
  for (const k of BKEYS) check(k, s.buildings[k]);
  for (const a of s.adventurers) {
    ['str', 'nerve', 'exp', 'trust', 'purse', 'hurt', 'age', 'gear'].forEach(k => check(a.name + '.' + k, a[k]));
  }
  for (const p of s.people) ['str', 'nerve', 'exp', 'hurt', 'age', 'gear'].forEach(k => check(p.name + '.' + k, p[k]));
  if (guestCount(s) > rooms(s)) bad.push('여관 자리보다 손님이 많음');
  if (annexCount(s) > annexRooms(s)) bad.push('별채 자리보다 많음');
  if (knightsOf(s).length > hallRooms(s)) bad.push('기사관 자리보다 기사가 많음');
  if (s.households.length > hhCap(s) + 1) bad.push('가구 자리보다 가구가 많음');
  for (const t of s.teams) if (t.members.some(r => !byRef(s, r))) bad.push(t.name + ' 팀에 없는 사람');
  for (const p of s.people) if (!s.households.some(h => h.id === p.hh)) bad.push(p.name + '의 가구가 없음');
  return bad;
}

// 창고의 장비 한 벌을, 그것으로 나아질 가장 허술한 사람에게 입힌다
function equipItem(s, idx) {
  if (s.phase !== 'play') return FALLEN;
  const lvl = s.store[idx];
  if (!lvl) return '창고에 없는 장비입니다.';
  const t = gearTargets(s).filter(e => (e.gear || 0) < lvl).sort((x, y) => (x.gear || 0) - (y.gear || 0))[0];
  if (!t) return '이 장비로 나아질 사람이 없습니다 (별채의 모험가 · 기사, 마을에 있을 때).';
  wear(s, t, idx);
  say(s, t.name + '에게 장비 ' + lvl + '단계를 입혔다.');
  return '';
}


// 모든 잔일을 한꺼번에 맡기거나 거둔다
function delegateAll(s, on) {
  if (s.phase !== 'play') return FALLEN;
  for (const k of Object.keys(s.delegate)) s.delegate[k] = !!on;
  return '';
}

// 팀의 방침을 바로 정한다 (팀 카드의 세 단추)
function setTeamStance(s, i, n) {
  if (s.phase !== 'play') return FALLEN;
  const t = s.teams[i];
  if (!t || ![0, 1, 2].includes(n)) return '고를 수 없는 방침입니다.';
  t.stance = n;
  return '';
}

// ─────────────────────────────────────────────────────────────
// 9. 화면 — 상태를 읽어 그린다. 상태를 바꾸는 것은 명령 함수뿐이다
//    색 · 모양은 Rust 판 0.4의 웹 껍데기를 본떴다 (styles.css)
// ─────────────────────────────────────────────────────────────
let state = null;
const ui = { tab: 'lord', sub: 'team', why: '', scene: null, holding: false, dirty: false, advMin: false, seenRank: -1 };
const $ = id => document.getElementById(id);
const n0 = v => Math.floor(v).toLocaleString('ko-KR');
function big(v) {
  v = Math.floor(v);
  if (v >= 1e8) return (v / 1e8).toFixed(1) + '억';
  if (v >= 1e5) return Math.round(v / 1e4).toLocaleString('ko-KR') + '만';
  if (v >= 1e4) return (v / 1e4).toFixed(1) + '만';
  return v.toLocaleString('ko-KR');
}

const STANCE_TIP = [
  '아무도 다치지 않을 만큼 넉넉한 층까지만 내려갑니다. 캐 오는 것은 적습니다.',
  '감당할 수 있는 층까지. 누가 다치면 거기서 돌아섭니다.',
  '누가 다쳐도 끝까지 갑니다. 떠돌이 일행에 집사의 여유도 두지 않아 범람이 세질 수 있습니다.',
];
const DELEG = [
  ['annex', '별채 맞이', '신뢰가 가장 높은 손님부터, 금고가 되면 포상해서 충성을 받고 별채에 들입니다'],
  ['fill', '팀 채우기', '별채에 든 사람을 팀의 빈자리에, 그 팀에 없는 갈래부터 넣습니다 (이미 짠 팀은 건드리지 않습니다)'],
  ['gear', '장비', '창고의 좋은 것부터 팀과 기사에게 입히고, 남는 것은 팔고, 남길 돈을 빼고 남으면 장터에서 사서 입힙니다'],
  ['raid', '토벌', '층의 주인을 넉넉히 잡을 만하면 센 팀을 셋까지 묶어 보냅니다'],
  ['knight', '기사 서임', '기사관에 자리가 나면 될 만한 병사를 기사로 올립니다 (모험가는 영주가 손수 올립니다). 처음에는 꺼져 있습니다'],
];

function el(tag, props, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'text') e.textContent = v;
    else if (k === 'disabled') e.disabled = true;
    else e.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of kids.flat()) if (c !== null && c !== undefined && c !== false) e.append(c instanceof Node ? c : String(c));
  return e;
}

function btn(label, act, arg, o) {
  o = o || {};
  return el('button', { type: 'button', class: o.cls, 'data-act': act, 'data-arg': arg, disabled: o.disabled, title: o.title, 'aria-pressed': o.pressed === undefined ? undefined : String(o.pressed) }, label);
}

// 금고가 모자라면 흐리게, 까닭은 단추 위에
function payBtn(label, act, arg, cost, s, cls) {
  const short = cost > s.stone;
  return btn(label, act, arg, { cls, disabled: short, title: short ? '금고가 ' + Math.ceil(cost - s.stone) + ' 모자랍니다' : undefined });
}

function chip(text, cls) { return el('span', { class: 'chip' + (cls ? ' ' + cls : ''), text }); }

function statusOf(s, e) {
  if (e.floor > 0) {
    const trip = s.trips.find(t => t.members.includes(refOf(e)));
    return (trip && trip.raid ? '토벌 ' : '구멍 속 ') + e.floor + '층' + (trip ? ' · ' + Math.max(0, trip.back - s.day) + '일 뒤' : '');
  }
  if (e.hurt > 0) return '다침 ' + e.hurt + '일';
  if (s.day < e.restUntil) return '쉼';
  return '마을';
}
function statusChip(s, e) { return chip(statusOf(s, e), e.floor > 0 ? 'away' : e.hurt > 0 ? 'hurt' : ''); }

function verdict(D, W) {
  if (D >= W * 1.5) return ['넉넉히 막아낸다', 'good'];
  if (D >= W) return ['아슬아슬하게 막아낸다', 'tight'];
  if (D >= W * CFG.crushRatio) return ['뚫린다', 'bad'];
  return ['크게 뚫린다', 'bad'];
}

function toast(text, bad) {
  const t = $('toast');
  t.textContent = text;
  t.className = 'show' + (bad ? ' bad' : '');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { t.className = ''; }, 2600);
}

// ── 머리 · 자원 카드 · 그림 위 · 소식 ──
function render(s) {
  const need = dailyFood(s);
  const D = Math.round(defense(s));
  const W = waveAt(s, stirAverage(s));
  const g = nextGoal(s);
  $('date').textContent = dateText(s.day);
  for (const b of document.querySelectorAll('[data-act="speed"]')) b.classList.toggle('on', Number(b.dataset.arg) === s.speed);

  $('r-stone').textContent = big(s.stone);
  $('r-stone-d').textContent = '세금 ' + s.tax + '% · 남길 돈 ' + big(s.reserve);
  $('r-fund').textContent = big(s.fund);
  $('r-fund-d').textContent = s.priority ? '먼저: ' + BDEF[s.priority].name : '집사: ' + CFG.strategies[s.strategy].name;
  $('r-food').replaceChildren(big(s.food), el('small', { text: ' / ' + big(foodCap(s)) }));
  $('r-food-d').textContent = s.starve > 0 ? '굶는 중 — 살림으로 사 오는 중' : '하루 −' + Math.round(need) + ' · ' + Math.floor(s.food / Math.max(1, need)) + '일 치';
  $('r-mat').textContent = big(s.wood) + ' · ' + big(s.iron);
  $('r-mat-d').textContent = s.cold > 0 ? '땔감이 바닥났다' : '제재소 ' + s.buildings.sawmill + ' · 갱도 ' + s.buildings.mine;
  $('r-pop').textContent = s.people.length;
  $('r-pop-d').textContent = '가구 ' + s.households.length + '/' + hhCap(s) + ' · 병사 ' + s.people.filter(p => p.role === 'soldier').length;
  $('r-adv').textContent = s.adventurers.length;
  $('r-adv-d').textContent = '별채 ' + annexCount(s) + '/' + annexRooms(s) + ' · 구멍 속 ' + s.trips.reduce((n, t) => n + t.members.length, 0);
  $('r-def').textContent = big(D);
  $('r-def-d').textContent = '다음 범람 ' + big(W);
  $('p-def').classList.toggle('warn', D < W);
  $('r-rank').textContent = CFG.ranks[s.rank].name;
  $('r-rank-d').textContent = g ? '다음: ' + g.name + ' (' + g.checks.filter(c => c.have >= c.need).length + '/' + g.checks.length + ')' : '가장 높은 작위';

  // 그림 위: 범람 예고 (자리 고정)
  const left = s.wave.day - s.day;
  const near = left <= noticeDays(s);
  const [vText, vCls] = verdict(D, W);
  const raid = $('raid');
  if (s.phase !== 'play') {
    raid.className = 'near';
    raid.replaceChildren(el('b', { text: '마을을 잃었습니다' }));
  } else {
    raid.className = near ? (D < W ? 'near hot' : 'near') : '';
    raid.replaceChildren(el('b', { text: waveName(s.wave) }),
      (near ? left + '일 뒤' : s.wave.year + '년 겨울 무렵') + ' · 전력 ' + big(W) + ' · 방어력 ' + big(D) + ' — ',
      el('span', { class: 'tag ' + vCls, text: vText }));
  }
  $('advice').classList.toggle('min', ui.advMin);
  $('steward').textContent = '「' + s.steward + '」';

  const rows = $('ticker').children;
  for (let i = 0; i < rows.length; i++) rows[i].textContent = s.log[i] || '';
  $('why').textContent = ui.why;

  // 탭
  $('t-adv').textContent = s.adventurers.length;
  $('t-pit').textContent = s.depth + '층' + (s.boss ? ' !' : '');
  $('t-army').textContent = knightsOf(s).length + '/' + hallRooms(s);
  for (const b of document.querySelectorAll('#tabs [data-act="tab"]')) b.setAttribute('aria-selected', String(b.dataset.arg === ui.tab));
  for (const p of document.querySelectorAll('.tab-panel')) p.hidden = p.id !== 'tab-' + ui.tab;
  ({ lord: renderLord, adv: renderAdv, pit: renderPit, army: renderArmy, castle: renderCastle, log: renderLog })[ui.tab](s);

  // 마을을 잃었으면 탭과 「처음부터」 말고는 누를 수 없다
  if (s.phase !== 'play') {
    for (const b of document.querySelectorAll('[data-act]')) {
      if (!['tab', 'sub', 'goto', 'restart', 'option'].includes(b.dataset.act)) b.disabled = true;
    }
  }
}

function setOn(selector, fn) {
  for (const b of document.querySelectorAll(selector)) b.classList.toggle('on', !!fn(b.dataset.arg));
}

// ── 영주 — 이 칸 하나로 다 된다 ──
function renderLord(s) {
  const g = nextGoal(s);
  $('lord-head').textContent = CFG.ranks[s.rank].name + ' · ' + yearOf(s.day) + '년째';
  $('goal-hint').replaceChildren(...(g ? ['다음 작위 ', el('b', { style: 'color:var(--gold)', text: '「' + g.name + '」' }), '까지']
    : ['북부대공 — 더 높은 자리는 없습니다. 구멍은 아직 끝을 보여 주지 않았습니다.']));
  $('goal').replaceChildren(...(g ? g.checks.map(c => el('span', { class: c.have >= c.need ? 'ok' : '', text: (c.have >= c.need ? '✓ ' : '') + c.label + ' ' + n0(c.have) + '/' + n0(c.need) })) : []));

  // 지금 할 일 — 늘 세 줄 (아래 단추가 오르내리지 않게)
  const todo = todoList(s).slice(0, 3);
  const rows = $('todo').children;
  for (let i = 0; i < rows.length; i++) {
    const t = todo[i], row = rows[i];
    if (!t) {
      row.className = 'todo empty';
      row.replaceChildren(el('div', { text: i === 0 ? '지금은 영주가 손댈 일이 없습니다. 지켜보셔도 마을은 굴러갑니다.' : '' }));
      continue;
    }
    row.className = 'todo';
    row.replaceChildren(el('div', { title: t.text }, t.text, t.sub ? el('small', { text: t.sub }) : null),
      t.cost ? payBtn(t.label, t.act, t.arg, t.cost, s, 'gold') : btn(t.label, t.act, t.arg, { cls: 'gold' }));
  }
  setOn('#tab-lord [data-act="tax"]', a => Number(a) === s.tax);
  setOn('#tab-lord [data-act="strategy"]', a => Number(a) === s.strategy);
  const same = s.teams.every(t => t.stance === s.stance);
  setOn('#tab-lord [data-act="stance"]', a => same && Number(a) === s.stance);
  $('strategy-desc').textContent = CFG.strategies[s.strategy].desc + '.';
  $('stance-desc').textContent = same ? STANCE_TIP[s.stance] : '팀마다 다르게 정해 두었습니다 (모험가 칸 → 팀).';

  $('delegates').replaceChildren(...DELEG.map(([k, name, tip]) => el('div', { class: 'toggle' },
    btn(s.delegate[k] ? '맡김' : '내가', 'delegate', k, { cls: s.delegate[k] ? 'on' : '' }),
    el('div', null, name, el('div', { class: 'hint', text: tip })))));
  $('reserve').textContent = big(s.reserve);
}

// ── 모험가 ──
function renderAdv(s) {
  setOn('#tab-adv [data-act="sub"]', a => a === ui.sub);
  const body = $('adv-body');
  const parts = ({ team: advTeams, annex: advAnnex, recruit: advRecruit, roster: advRoster, store: advStore })[ui.sub](s);
  body.replaceChildren(...parts.filter(Boolean));
}

function personChips(s, a) {
  return [
    chip(CFG.styles[a.style], 's' + a.style),
    chip(CFG.traits[a.trait], 'mood'),
    a.annex ? chip('별채', 'res') : null,
    teamOf(s, 'a' + a.id) >= 0 ? chip(s.teams[teamOf(s, 'a' + a.id)].name, 'team') : null,
    a.trust >= CFG.loyal ? chip('충성', 'loyal') : a.trust < CFG.trustLeave ? chip('떠날 듯', 'bad') : null,
    a.mate ? chip('짝 ' + ((s.adventurers.find(x => x.id === a.mate) || {}).name || ''), '') : null,
  ];
}

function trustBar(s, a) {
  const target = trustTarget(s, a);
  return el('span', { class: 'tbar', title: '신뢰 ' + Math.round(a.trust) + ' · 머무는 곳 ' + Math.round(target) },
    el('i', { class: a.trust >= CFG.loyal ? 'loyal' : a.trust < CFG.trustLeave ? 'low' : '', style: 'width:' + Math.min(100, a.trust / 1.5) + '%' }),
    el('u', { style: 'left:' + Math.min(100, Math.max(0, target / 1.5)) + '%' }));
}

function advTeams(s) {
  const out = [];
  if (s.boss) out.push(bossCard(s));
  out.push(el('p', { class: 'hint', text: '팀에는 별채에 든 모험가와 기사만 넣을 수 있습니다. 팀이 없는 손님은 저희끼리 일행을 짜서 다닙니다.' }));
  s.teams.forEach((t, i) => {
    const m = t.members.map(r => byRef(s, r)).filter(Boolean);
    const power = m.length ? partyPower(s, m) : 0;
    const raiding = s.raid && s.raid.teams.includes(i);
    const f = t.floor || Math.max(1, s.depth);
    const ratio = m.length ? power / floorNeed(f) : 0;
    const v = ratio >= CFG.safeRatio ? ['safe', '넉넉하다 — 아무도 다치지 않는다'] : ratio >= 1 ? ['ok', '해볼 만하다'] : ratio >= 0.8 ? ['hard', '위험하다'] : ['mad', '무모하다'];
    out.push(el('div', { class: 'team' + (raiding ? ' raiding' : '') },
      el('div', { class: 'hd' }, el('b', { text: t.name }), chip(CFG.stanceNames[t.stance], ''), chip(t.floor ? t.floor + '층' : '층은 알아서', ''),
        raiding ? chip('토벌대', 'bad') : null, el('span', { class: 'pw', text: m.length ? '전력 ' + big(power) + ' · ' + m.length + '/' + CFG.teamSize + '명' : '비어 있음' })),
      el('div', { class: 'bd' },
        el('div', { class: 'ord' }, el('label', { text: '층' }),
          btn('−', 'teamFloor', i + ':-1', { disabled: t.floor === 0 }), el('b', { text: t.floor ? t.floor + '층' : '알아서' }), btn('＋', 'teamFloor', i + ':1', { disabled: t.floor >= s.depth })),
        el('div', { class: 'ord' }, el('label', { text: '방침' }),
          CFG.stanceNames.map((n, k) => btn(n, 'teamStanceSet', i + ':' + k, { cls: t.stance === k ? 'on' : '' }))),
        m.length ? el('div', { class: 'verdict ' + v[0], text: (t.floor ? f + '층' : '가장 깊은 ' + f + '층') + ' — 필요한 전력 ' + big(floorNeed(f)) + ' · ' + v[1] }) : null,
        m.map(e => el('div', { class: 'mem' },
          el('div', { class: 'who' }, el('b', { text: e.name }), e.kind === 'p' ? chip('기사', 'knight') : chip(CFG.styles[e.style], 's' + e.style), e.gear ? ' 장비 ' + e.gear : '', ' · 전력 ' + Math.round(delvePower(s, e) * smithyMul(s))),
          statusChip(s, e),
          btn('빼기', 'teamRemove', i + ':' + refOf(e), { disabled: raidLocked(s, i) }))),
        el('div', { class: 'row-btns' }, btn('＋ 넣기', 'teamAdd', i, { cls: 'gold', disabled: t.members.length >= CFG.teamSize || raidLocked(s, i) || !teamCandidates(s).length,
          title: !teamCandidates(s).length ? '넣을 사람이 없습니다 — 별채에 들이거나 기사를 세우세요' : undefined })))));
  });
  return out;
}

function bossCard(s) {
  const need = floorNeed(s.boss) * CFG.bossPowerMul;
  const plan = raidPlan(s);
  return el('div', { class: 'card', style: 'border-color:#b5483c' },
    el('h2', { style: 'color:var(--red)', text: '층의 주인 「' + bossName(s.boss) + '」 — ' + s.boss + '층' }),
    el('div', { class: 'hint', text: '필요한 전력 ' + big(need) + (plan ? ' · 센 팀 셋을 묶으면 ' + big(plan.power) : ' · 묶을 팀이 없습니다') + '. 주인을 잡아야 더 내려갑니다. 떠돌이 일행은 잡지 못합니다.' }),
    el('div', { class: 'row-btns' },
      s.raid ? el('span', { class: 'hint', text: '토벌대 ' + s.raid.teams.map(i => s.teams[i].name).join(' · ') + (s.raid.departed ? ' — 내려갔습니다' : ' — 모두 돌아와 쉬면 떠납니다') }) : btn('토벌대를 보낸다', 'raid', undefined, { cls: 'gold', disabled: !plan }),
      s.raid && !s.raid.departed ? btn('토벌을 거둔다', 'raidCancel') : null));
}

function advAnnex(s) {
  const roomsA = annexRooms(s), n = annexCount(s);
  const pay = Math.ceil(fundNeeded(s, buildCost(s, 'annex')));
  const living = s.adventurers.filter(a => a.annex);
  const guests = s.adventurers.filter(a => !a.annex).sort((x, y) => y.trust - x.trust).slice(0, 6);
  return [
    el('div', { class: 'card' },
      el('h2', null, '별채', el('span', { class: 'sub-h', text: s.buildings.annex + '단계 · 사는 사람 ' + n + ' / ' + roomsA })),
      el('p', { class: 'hint', text: '① 별채를 짓는다 → ② 신뢰를 100까지 올린다 → ③ 별채에 들인다. 별채에 사는 사람은 떠나지 않고, 팀에 넣을 수 있고, 쉰까지 구멍에 내려갑니다.' }),
      el('div', { class: 'row-btns' }, btn('집사에게 먼저 올리게', 'priority', 'annex', { cls: s.priority === 'annex' ? 'on' : '' }), payBtn('금고로 지금 올린다 · ' + pay, 'build', 'annex', pay, s))),
    el('div', { class: 'card' }, el('h2', { text: '별채에 사는 사람' }),
      living.length ? living.map(a => el('div', { class: 'p res' },
        el('div', { class: 'top' }, el('span', { class: 'nm', text: a.name }), el('span', { class: 'ag', text: a.age + '살' }), personChips(s, a)),
        el('div', { class: 'st' }, '신뢰 ', trustBar(s, a), el('b', { text: Math.round(a.trust) }), '전력 ', el('b', { text: Math.round(delvePower(s, a) * smithyMul(s)) }), '장비 ', el('b', { text: a.gear || '—' }), statusChip(s, a)),
        el('div', { class: 'act' }, a.mate ? null : btn('혼인', 'marry', a.id), btn('장비 ▲', 'equip', 'a' + a.id), btn('별채를 거둔다', 'unannex', a.id), btn('해고', 'dismiss', a.id, { cls: 'danger' }))))
        : el('p', { class: 'hint', text: '아직 없습니다.' })),
    el('div', { class: 'card' }, el('h2', { text: '충성까지 얼마나 남았나' }),
      guests.length ? guests.map(a => {
        const cost = welcomeCost(s, a);
        return el('div', { class: 'p' },
          el('div', { class: 'top' }, el('span', { class: 'nm', text: a.name }), el('span', { class: 'ag', text: a.age + '살' }), personChips(s, a)),
          el('div', { class: 'st' }, '신뢰 ', trustBar(s, a), el('b', { text: Math.round(a.trust) + ' / 100' })),
          el('div', { class: 'act' }, payBtn('포상 · ' + rewardCost(a), 'reward', a.id, rewardCost(a), s),
            n >= roomsA ? btn('맞아들인다 · ' + cost, 'welcome', a.id, { disabled: true, title: '별채에 빈자리가 없습니다' }) : payBtn('맞아들인다 · ' + cost, 'welcome', a.id, cost, s, 'gold')));
      }) : el('p', { class: 'hint', text: '여관에 손님이 없습니다.' })),
  ];
}

function advRecruit(s) {
  const full = guestCount(s) >= rooms(s);
  return [
    el('p', { class: 'hint', text: '계절마다 떠돌이 셋이 여관에 이름을 겁니다. 금고의 마석으로 불러들입니다. 모험가가 많을수록 값이 오릅니다.' + (full ? ' — 지금 여관에 빈방이 없습니다.' : '') }),
    el('div', { class: 'cand' }, s.recruits.length ? s.recruits.map((r, i) => {
      const price = recruitPrice(s, r);
      const tier = CFG.recruitTiers[r.tier] || CFG.recruitTiers[0];
      return el('div', { class: 'c' },
        el('b', { text: r.name }), ' ', chip(tier.name, r.tier === 2 ? 'knight' : r.tier === 1 ? 'team' : ''),
        el('small', { text: r.age + '살 · 칼을 놓기까지 ' + Math.max(0, CFG.retireGuest - r.age) + '년 (별채면 ' + Math.max(0, CFG.retireAnnex - r.age) + '년)' }),
        el('small', { text: CFG.traits[r.trait] + ' — ' + CFG.traitDesc[r.trait] }),
        el('small', { text: CFG.styles[r.style] + ' — ' + CFG.styleDesc[r.style] }),
        el('small', { text: '힘 ' + r.str + ' · 눈썰미 ' + r.eye + ' · 담력 ' + r.nerve + ' · 경험 ' + Math.round(r.exp) + ' · 장비 ' + r.gear }),
        el('small', { text: '전력 ' + Math.round(delvePower(s, r) * smithyMul(s)) + ' · 신뢰가 머무는 곳 ' + Math.round(trustTarget(s, r)) }),
        full ? btn('불러들인다 · ' + price, 'recruit', i, { disabled: true, title: '여관에 빈방이 없습니다' }) : payBtn('불러들인다 · ' + price, 'recruit', i, price, s, 'gold'));
    }) : el('p', { class: 'hint', text: '다음 계절에 새 사람이 옵니다.' })),
  ];
}

function advRoster(s) {
  const list = s.adventurers.slice().sort((x, y) => (y.annex - x.annex) || delvePower(s, y) - delvePower(s, x));
  return [
    el('p', { class: 'hint', text: '여관 ' + guestCount(s) + '/' + rooms(s) + ' · 별채 ' + annexCount(s) + '/' + annexRooms(s) + ' — 신뢰 막대의 흰 줄은 신뢰가 머무는 곳입니다.' }),
    ...list.map(a => el('div', { class: 'p' + (a.annex ? ' res' : '') },
      el('div', { class: 'top' }, el('span', { class: 'nm', text: a.name }), el('span', { class: 'ag', text: a.age + '살' }), personChips(s, a)),
      el('div', { class: 'st' }, '신뢰 ', trustBar(s, a), el('b', { text: Math.round(a.trust) }), '전력 ', el('b', { text: Math.round(delvePower(s, a) * smithyMul(s)) }), '장비 ', el('b', { text: a.gear || '—' }), '주머니 ', el('b', { text: big(a.purse) }), statusChip(s, a)),
      el('div', { class: 'act' }, payBtn('포상 · ' + rewardCost(a), 'reward', a.id, rewardCost(a), s), btn(a.annex ? '해고' : '내보낸다', 'dismiss', a.id, { cls: 'danger', disabled: a.floor > 0 })))),
  ];
}

function advStore(s) {
  const st = s.store.map((l, i) => ({ l, i })).sort((x, y) => y.l - x.l);
  const mk = s.market.map((m, i) => ({ m, i })).sort((x, y) => y.m.lvl - x.m.lvl);
  const seller = m => m.seller === 'smith' ? '대장간' : m.seller === 'none' || m.seller === 'lord' ? '떠돌이 상인' : ((s.adventurers.find(a => a.id === m.seller) || {}).name || '떠난 사람');
  return [
    el('div', { class: 'card' }, el('h2', null, '영주의 창고', el('span', { class: 'sub-h', text: '영주의 팀이 구멍에서 들고 온 장비' })),
      el('div', { class: 'row-btns' }, btn('좋은 것부터 입힌다', 'autoEquip', undefined, { cls: 'gold' }), btn('남는 것을 판다', 'sellSurplus')),
      el('div', { class: 'trades' }, st.length ? st.map(x => el('div', null,
        el('span', null, '장비 ', el('span', { class: 'lv', text: x.l + '단계' }), ' · 값 ' + big(gearPrice(x.l))),
        el('span', null, btn('입힌다', 'equipItem', x.i), btn('판다 · ' + big(gearPrice(x.l) * CFG.gearSell), 'sell', x.i))))
        : el('div', { class: 'hint', text: '비어 있습니다.' }))),
    el('div', { class: 'card' }, el('h2', null, '장터', el('span', { class: 'sub-h', text: '모험가끼리 사고팝니다 · ' + s.market.length + '/' + CFG.marketSlots + '벌' })),
      el('div', { class: 'trades' }, mk.length ? mk.map(x => el('div', null,
        el('span', null, '장비 ', el('span', { class: 'lv', text: x.m.lvl + '단계' }), ' · ' + seller(x.m)),
        el('span', null, payBtn('산다 · ' + big(gearPrice(x.m.lvl)), 'buy', x.i, gearPrice(x.m.lvl), s))))
        : el('div', { class: 'hint', text: '비어 있습니다.' }))),
  ];
}

// ── 구멍 ──
function renderPit(s) {
  const out = [];
  out.push(el('div', { class: 'card gold-edge' },
    el('h2', null, '대공동', el('span', { class: 'sub-h', text: '연 층 ' + s.depth + (s.boss ? ' · 주인이 막고 있음' : ' · 다음 층까지 ' + Math.round(s.explore * 100) + '%') })),
    el('div', { class: 'hint', text: '가장 깊은 층을 드나들수록 다음 층이 드러납니다. 다섯 층마다 층의 주인이 길을 막습니다. 깊이 건드릴수록 깊은 것이 올라옵니다.' }),
    el('div', { class: 'kv', style: 'margin-top:8px' },
      el('span', { text: '지난 범람 뒤 건드린 층의 평균' }), el('span', { text: stirAverage(s).toFixed(1) + '층' }),
      el('span', { text: '다음 범람' }), el('span', { text: waveName(s.wave) + ' · 전력 ' + big(waveAt(s, stirAverage(s))) }),
      el('span', { text: '유물' }), el('span', { text: s.relics + '개 (방어력 +' + Math.min(s.relics, CFG.relicCap) + '%)' }))));
  if (s.boss) out.push(bossCard(s));
  const floors = [];
  const top = Math.min(s.depth + 1, 99);
  for (let f = top; f >= Math.max(1, top - 14); f--) {
    const isBoss = f % CFG.bossEvery === 0;
    const off = f > s.depth;
    floors.push(el('div', { class: 'fl' + (f === s.depth ? ' here' : '') + (off ? ' off' : '') + (isBoss ? ' boss' : '') },
      el('b', { text: f + '층' }),
      el('span', { class: 'nm', text: isBoss ? '주인 「' + bossName(f) + '」' + (s.bossDown >= f ? ' — 쓰러뜨림' : '') : off ? '아직 길이 드러나지 않음' : f === s.depth ? '가장 깊은 곳' : '' }),
      el('span', { text: '필요 ' + big(floorNeed(f)) }),
      el('span', { text: '1인 하루 ' + (CFG.lootBase * Math.pow(CFG.lootMul, f - 1)).toFixed(1) })));
  }
  out.push(el('div', { class: 'card' }, el('h2', null, '층', el('span', { class: 'sub-h', text: '그 층을 무사히 다녀오는 데 필요한 일행의 전력 · 한 사람이 하루에 캐는 마석' })), floors));
  const trips = s.trips.slice().sort((x, y) => x.back - y.back);
  out.push(el('div', { class: 'card' }, el('h2', null, '지금 구멍 속', el('span', { class: 'sub-h', text: trips.length + '일행' })),
    trips.length ? trips.map(t => el('div', { class: 'unit' },
      chip(t.raid ? '토벌' : t.team >= 0 ? '팀' : '떠돌이', t.raid ? 'bad' : t.team >= 0 ? 'team' : ''),
      el('span', null, t.raid ? '토벌대' : t.team >= 0 ? s.teams[t.team].name : '일행', el('small', { text: ' · ' + t.members.length + '명 · ' + CFG.stanceNames[t.stance] })),
      el('span', { class: 'n', text: t.floor + '층 · ' + Math.max(0, t.back - s.day) + '일 뒤' })))
      : el('p', { class: 'hint', text: '모두 마을에 있습니다.' })));
  $('pit-body').replaceChildren(...out);
}

// ── 기사단 ──
function renderArmy(s) {
  const ks = knightsOf(s);
  const units = squads(s);
  const cost = knightCost(s);
  const full = ks.length >= hallRooms(s);
  const cands = knightCandidates(s).slice(0, 8);
  const sorted = units.slice().sort((x, y) => y.power - x.power);
  $('army-body').replaceChildren(
    el('div', { class: 'card gold-edge' }, el('h2', null, '기사', el('span', { class: 'sub-h', text: ks.length + ' / 기사관 ' + hallRooms(s) + ' · 다음 서임 마석 ' + cost })),
      el('p', { class: 'hint', text: '기사는 영주만 세웁니다. 기사 한 명이 병사 여섯을 이끌고, 부대의 체력은 병사부터 깎입니다. 혼자 선 기사는 제 몸으로 받아냅니다.' }),
      ks.length ? ks.map(k => {
        const u = units.find(x => x.knight === k);
        const ti = teamOf(s, 'p' + k.id);
        return el('div', { class: 'p knight' },
          el('div', { class: 'top' }, el('span', { class: 'nm', text: '기사 ' + k.name }), el('span', { class: 'ag', text: k.age + '살' }), ti >= 0 ? chip(s.teams[ti].name, 'team') : null,
            u && !u.members.length ? chip('이끌 병사가 없다', 'bad') : null),
          el('div', { class: 'st' }, '힘 ', el('b', { text: k.str }), '담력 ', el('b', { text: k.nerve }), '통솔 ', el('b', { text: leadOf(k).toFixed(2) }), '장비 ', el('b', { text: k.gear || '—' }),
            '병사 ', el('b', { text: u ? u.members.length + '명' : '—' }), statusChip(s, k)),
          el('div', { class: 'act' }, btn('장비 ▲', 'equip', 'p' + k.id), btn('해임', 'unknight', k.id, { cls: 'danger', disabled: k.floor > 0 })));
      }) : el('p', { class: 'hint', text: '아직 기사가 없습니다. 기사관을 짓고 아래에서 서임하세요. 작위에는 기사가 필요합니다.' })),
    el('div', { class: 'card' }, el('h2', null, '서임할 만한 사람', el('span', { class: 'sub-h', text: '병사(힘+담력 ' + CFG.knightNeedPower + ', 경험 ' + CFG.knightNeedExp + ') · 충성하는 모험가' })),
      cands.length ? el('div', { class: 'cand' }, cands.map(e => el('div', { class: 'c' },
        el('b', { text: e.name }), ' ', chip(e.kind === 'p' ? '병사' : '충성하는 모험가', e.kind === 'p' ? 'soldier' : 'loyal'),
        el('small', { text: e.age + '살 · 힘 ' + e.str + ' · 담력 ' + e.nerve + ' · 경험 ' + Math.round(e.exp) }),
        el('small', { text: '범람을 막는 전력 ' + Math.round(fightPower(s, e)) + ' → 기사가 되면 ' + Math.round(baseOf(e) * CFG.roleMul.knight * expMul(s, e) * gearMul(e)) }),
        full ? btn('서임 · ' + cost, 'dub', refOf(e), { disabled: true, title: '기사관에 자리가 없습니다' }) : payBtn('서임 · ' + cost, 'dub', refOf(e), cost, s, 'gold'))))
        : el('p', { class: 'hint', text: '아직 없습니다. 병사가 경험을 쌓으면 나옵니다.' })),
    el('div', { class: 'card' }, el('h2', null, '진용', el('span', { class: 'sub-h', text: '범람이 오면 이렇게 섭니다' })),
      sorted.slice(0, 5).map((u, i) => el('div', { class: 'unit' },
        el('span', { class: 'medal' + (i < 3 ? ' m' + (i + 1) : ''), text: (i + 1) + '' }),
        el('span', null, u.name, el('small', { text: ' · ' + (u.members.length + (u.knight ? 1 : 0)) + '명' })),
        el('span', { class: 'n', text: big(u.power) }))),
      sorted.length > 5 ? el('div', { class: 'unit' }, el('span', { class: 'medal', text: '…' }), el('span', { text: '그 밖에 ' + (sorted.length - 5) + '부대' }), el('span', { class: 'n', text: big(sum(sorted.slice(5), u => u.power)) })) : null,
      el('div', { class: 'unit' }, el('span', { class: 'medal', text: '벽' }), el('span', { text: '방벽 위의 주민 · 방벽' }), el('span', { class: 'n', text: big(wallHelpers(s) + CFG.wallFlat * s.buildings.wall) })),
      el('div', { class: 'unit' }, el('span', { class: 'medal', text: '×' }), el('span', { text: '방벽 · 영주관 · 유물 ×' + defenseMul(s).toFixed(2) }), el('b', { class: 'n', text: '방어력 ' + big(defense(s)) }))));
}

// ── 성 ──
function renderCastle(s) {
  const by = r => s.people.filter(p => p.role === r).length;
  const facts = [
    ['가구', s.households.length + ' / ' + hhCap(s)], ['주민', s.people.length], ['일꾼 · 병사 · 기사', by('worker') + ' · ' + by('soldier') + ' · ' + by('knight')],
    ['아이 · 노인', by('child') + ' · ' + by('elder')], ['하루 먹는 양', dailyFood(s).toFixed(1)], ['주민의 벌이', '×' + prosper(s).toFixed(2)],
    ['범람을 아는 날', noticeDays(s) + '일 전'],
  ];
  const strat = CFG.strategies[s.strategy];
  $('castle-body').replaceChildren(
    el('div', { class: 'card' }, el('h2', { text: '주민' }), el('div', { class: 'kv' }, facts.flatMap(([k, v]) => [el('span', { text: k }), el('span', { text: String(v) })]))),
    el('div', { class: 'card' }, el('h2', null, '시설', el('span', { class: 'sub-h', text: '집사의 운영 전략: ' + strat.name })),
      el('p', { class: 'hint', text: '집사가 사흘마다 하나씩 올립니다. 「먼저」로 차례를 짚거나, 금고를 열어 바로 올릴 수 있습니다 (곳간의 나무 · 철을 먼저 쓰고 모자라는 것만 마석으로).' }),
      CFG.buildings.map(d => {
        const lvl = s.buildings[d.key];
        const c = buildCost(s, d.key);
        const pay = Math.ceil(fundNeeded(s, c));
        const pips = el('span', { class: 'pips' }, '●'.repeat(Math.min(lvl, 10)), el('i', { text: '●'.repeat(Math.max(0, 10 - Math.min(lvl, 10))) }));
        return el('div', { class: 'bld3' },
          el('div', null, el('span', { class: 'nm', text: d.name }), el('span', { class: 'lv', text: lvl + '단계' }), lvl > 10 ? null : pips,
            strat.keys.includes(d.key) ? ' ' : null, strat.keys.includes(d.key) ? chip('전략', 'team') : null,
            el('small', { text: d.desc }), el('small', { text: '다음 — 나무 ' + big(c.wood) + ' · 철 ' + big(c.iron) + ' · 마석 ' + big(c.stone) })),
          el('div', { class: 'bt' }, btn('먼저', 'priority', d.key, { cls: s.priority === d.key ? 'on' : '' }), payBtn('금고로 · ' + big(pay), 'build', d.key, pay, s)));
      })));
}

// ── 기록 ──
function renderLog(s) {
  for (const b of document.querySelectorAll('#tab-log [data-act="option"]')) {
    const on = b.dataset.arg === 'noScene' ? !s.options.noScene : s.options.skipWonReport;
    b.classList.toggle('on', on);
    b.textContent = on ? '켬' : '끔';
  }
  $('seed').textContent = s.seed;
  $('chronicle').replaceChildren(...s.log.map(t => {
    const i = t.indexOf(' — ');
    return el('div', null, el('span', { class: 'd', text: i > 0 ? t.slice(0, i) : '' }), i > 0 ? t.slice(i + 3) : t);
  }));
}

// ─────────────────────────────────────────────────────────────
// 그림 — 480 × 270 의 작은 판에 네모로 찍고, 화면에서는 픽셀이 보이게 키운다.
// 상태는 읽기만 한다. 글자는 그림에 쓰지 않는다 (그림 위의 HTML이 맡음)
// ─────────────────────────────────────────────────────────────
const SKY = [['#24344a', '#2f4560', '#3d5878', '#4f6d8f'], ['#284465', '#33557a', '#43698f', '#5a83a8'], ['#2e2a3c', '#433a4e', '#5e4e5e', '#7a6468'], ['#141a24', '#1b2330', '#24303f', '#30404f']];
const GROUND = ['#6f8a6a', '#64805a', '#86775c', '#c9d4de'];
const ROOF = { house: '#8a4030', granary: '#9a7a32', sawmill: '#6b4a2a', mine: '#4a4a56', market: '#9a6030', keep: '#5a2e3a',
  inn: '#7a3b2e', tavern: '#9a3a2a', annex: '#3e5a86', hall: '#8a7428', yard: '#4a5e4a', smithy: '#333338' };
const BACK = ['house', 'granary', 'field', 'sawmill', 'mine', 'market', 'keep'];
const FRONT = ['inn', 'tavern', 'annex', 'hall', 'yard', 'smithy'];

function hash(i) { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
function px(ctx, c, x, y, w, h) { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }

function drawScene(ctx, s, t) {
  const W = 480, H = 270, se = seasonOf(s.day);
  // 하늘 — 띠 넷
  SKY[se].forEach((c, i) => px(ctx, c, 0, i * 33, W, 33));
  // 해 (겨울에는 달) 와 구름
  const sunX = 380, sunY = 30;
  px(ctx, se === 3 ? '#e8eef6' : '#f6e3a8', sunX - 6, sunY - 4, 12, 8); px(ctx, se === 3 ? '#e8eef6' : '#f6e3a8', sunX - 4, sunY - 6, 8, 12);
  for (let i = 0; i < 4; i++) {
    const cxl = ((hash(i + 40) * W + t / (300 + 200 * i)) % (W + 60)) - 30, cyl = 18 + 22 * i;
    px(ctx, 'rgba(220,230,240,0.18)', cxl, cyl, 34, 4); px(ctx, 'rgba(220,230,240,0.18)', cxl + 8, cyl - 3, 18, 3);
  }
  // 먼 산
  ctx.fillStyle = se === 3 ? '#1e2733' : '#28323f';
  for (let x = 0; x < W; x += 4) { const h = 20 + 20 * hash(Math.floor(x / 24)) + 5 * hash(x); px(ctx, ctx.fillStyle, x, 132 - h, 4, h); }
  ctx.fillStyle = se === 3 ? '#dfe7ee' : '#3a4656';
  for (let x = 0; x < W; x += 4) { const h = 20 + 20 * hash(Math.floor(x / 24)); if (hash(Math.floor(x / 24) + 3) > 0.55) px(ctx, ctx.fillStyle, x, 132 - h, 4, 3); }
  // 땅
  px(ctx, GROUND[se], 0, 130, W, H - 130);
  for (let y = 134; y < H; y += 6) px(ctx, 'rgba(0,0,0,0.05)', 0, y, W, 1);
  // 마을 길
  px(ctx, 'rgba(90,70,50,0.25)', 176, 246, W - 176, 4);

  // 구멍 — 연 층만큼 고리가 깊어진다 (네모를 쌓아 타원을 만든다)
  const cx = 100, cy = 204;
  const rings = Math.min(s.depth, 10) + 1;
  for (let i = 0; i < rings; i++) {
    const rx = 74 * (1 - i * 0.075), ry = 26 * (1 - i * 0.075);
    const c = 'rgb(' + Math.max(0, 74 - i * 7) + ',' + Math.max(0, 62 - i * 6) + ',' + Math.max(0, 54 - i * 5) + ')';
    for (let y = -ry; y <= ry; y += 2) {
      const half = rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry)));
      px(ctx, c, cx - half, cy + i * 1.2 + y, half * 2, 2);
    }
  }
  for (let y = -6; y <= 6; y += 2) { const half = 20 * Math.sqrt(Math.max(0, 1 - (y * y) / 36)); px(ctx, '#000', cx - half, cy + 12 + y, half * 2, 2); }
  const left = s.wave.day - s.day;
  if (s.phase === 'play' && left <= noticeDays(s) && Math.floor(t / 300) % 2) {
    for (let a = 0; a < 64; a++) { const th = a / 64 * Math.PI * 2; px(ctx, '#ff7b6b', cx + Math.cos(th) * 76, cy + Math.sin(th) * 28, 2, 2); }
  }
  if (s.boss) {   // 층의 주인의 눈
    const r = 5 + Math.round(Math.sin(t / 400));
    px(ctx, '#ff7b6b', cx - r * 2, cy + 10, r * 4, r + 1);
    px(ctx, '#200', cx - 2, cy + 10, 4, r + 1);
  }
  // 구멍 속의 모험가 (불빛)
  const below = s.trips.reduce((n, tr) => n + tr.members.length, 0);
  for (let i = 0; i < Math.min(below, 24); i++) {
    const a = hash(i) * Math.PI * 2 + t / 4000, rr = 12 + 46 * hash(i + 50);
    if (Math.sin(t / 300 + i) > -0.3) px(ctx, '#ffc878', cx + Math.cos(a) * rr, cy + 6 + Math.sin(a) * rr * 0.3, 2, 2);
  }

  // 방벽 · 망루
  const wl = s.buildings.wall;
  if (wl > 0) {
    const h = 8 + Math.min(wl, 14) * 3;
    px(ctx, '#8d97a2', 186, 262 - h, 12, h);
    for (let y = 262 - h; y < 262; y += 5) px(ctx, '#6f7984', 186, y, 12, 1);
    for (let x = 186; x < 198; x += 4) px(ctx, '#8d97a2', x, 259 - h, 2, 3);
  } else {
    for (let x = 186; x < 198; x += 3) px(ctx, '#6b5d50', x, 250, 1, 12);   // 말뚝 울타리
  }
  if (s.buildings.tower > 0) {
    const h = 20 + Math.min(s.buildings.tower, 10) * 3;
    px(ctx, '#6b5d50', 208, 236 - h, 6, h);
    px(ctx, '#4a3f36', 205, 233 - h, 12, 4);
  }

  // 시설
  BACK.forEach((k, i) => building(ctx, k, s.buildings[k], 240 + i * 34, 176, t));
  FRONT.forEach((k, i) => building(ctx, k, s.buildings[k], 252 + i * 38, 240, t));

  // 사람: 마을 사람 · 병사 · 기사 · 마을에 있는 모험가
  const pop = Math.min(40, Math.ceil(s.people.length / 4));
  for (let i = 0; i < pop; i++) px(ctx, '#2e3644', 226 + 240 * hash(i + 7) + Math.round(3 * Math.sin(t / 1500 + i)), 182 + 10 * hash(i + 3), 1, 2);
  const soldiers = s.people.filter(p => p.role === 'soldier').length;
  for (let i = 0; i < Math.min(soldiers, 24); i++) px(ctx, '#5a86b0', 398 + (i % 8) * 3, 256 - Math.floor(i / 8) * 4, 2, 3);
  const ks = knightsOf(s).filter(k => k.floor === 0).length;
  for (let i = 0; i < Math.min(ks, 12); i++) px(ctx, '#f0c674', 356 + i * 3, 256, 2, 3);
  const home = s.adventurers.filter(a => a.floor === 0).length;
  for (let i = 0; i < Math.min(home, 20); i++) {
    const p = (Math.sin(t / 3000 + i * 1.7) + 1) / 2;
    px(ctx, '#ffb066', 176 + (250 - 176) * p, 224 + 18 * hash(i + 99), 1, 2);
  }
  // 겨울에는 눈
  if (se === 3) {
    for (let i = 0; i < 70; i++) {
      const x = (hash(i) * W + t / 60 * (0.3 + hash(i + 5))) % W, y = (hash(i + 9) * H + t / 40 * (0.5 + hash(i + 2))) % H;
      px(ctx, 'rgba(255,255,255,0.85)', x, y, 1, 1);
    }
  }
}

function building(ctx, key, lvl, x, base, t) {
  if (lvl === 0) {   // 아직 없는 터 — 점선
    for (let i = -8; i < 8; i += 3) px(ctx, 'rgba(40,50,62,0.35)', x + i, base - 1, 1, 1);
    return;
  }
  if (key === 'field') {
    for (let r = 0; r < Math.min(lvl, 6); r++) px(ctx, r % 2 ? '#7f9a44' : '#5f7a34', x - 12, base - 2 - r * 2, 24, 2);
    return;
  }
  const w = 15 + Math.round(Math.min(lvl, 10) * 1.2);
  const h = 9 + Math.round(Math.min(lvl, 14) * 2.6);
  const body = key === 'keep' ? '#8c8478' : key === 'mine' ? '#5c5c66' : key === 'annex' ? '#9a8a74' : '#8b6a4c';
  px(ctx, body, x - w / 2, base - h, w, h);
  px(ctx, 'rgba(0,0,0,0.18)', x + w / 2 - 2, base - h, 2, h);
  const rh = 3 + Math.min(lvl, 8) / 2;
  for (let r = 0; r < rh; r++) px(ctx, ROOF[key] || '#7a3b2e', x - w / 2 - 1 + r, base - h - r - 1, w + 2 - r * 2, 1);
  for (let i = 0; i < Math.min(lvl, 6); i++) px(ctx, '#ffd27a', x - w / 2 + 3 + (i % 3) * Math.floor((w - 6) / 3), base - h + 3 + Math.floor(i / 3) * 5, 2, 2);
  if (key === 'smithy' && Math.floor(t / 200) % 3) px(ctx, '#ff9a40', x - 1, base - 3, 2, 2);
  if (key === 'keep') { px(ctx, body, x - w / 2 - 2, base - h - 4, 3, 4); px(ctx, body, x + w / 2 - 1, base - h - 4, 3, 4); px(ctx, '#f0c674', x, base - h - rh - 6, 1, 5); px(ctx, '#ff7b6b', x + 1, base - h - rh - 6, 3, 2); }
}

// 싸움 장면 (그림): 범람이 구멍에서 기어올라 방벽에 부딪힌다. 막으면 물러가고, 뚫리면 마을로 쏟아진다
function drawBattle(ctx, b, p, t) {
  px(ctx, 'rgba(8,10,14,' + Math.min(0.4, p * 2) + ')', 0, 0, 480, 270);
  const n = clamp(Math.round(Math.log2(b.power + 1) * 3), 8, 44);
  for (let i = 0; i < n; i++) {
    const d = hash(i + 3), lane = 166 + 90 * hash(i + 11);
    let x, show = true;
    if (p < 0.2) { x = 100 + 40 * d; show = p > 0.2 * d; }
    else if (p < 0.5) x = 100 + 40 * d + (180 - 100 - 40 * d) * ((p - 0.2) / 0.3);
    else if (p < 0.8) x = 176 + 3 * Math.sin(t / 50 + i);
    else if (b.held) { x = 176 - (p - 0.8) * 300 * d; show = (p - 0.8) * 5 < 0.4 + 0.6 * d; }
    else x = 176 + (p - 0.8) * 1200 * (0.4 + d);
    if (!show) continue;
    const y = p < 0.5 ? lane + 16 * (1 - Math.min(1, p / 0.5)) * d : lane;
    px(ctx, '#3a1418', x - 3, y - 2, 7, 4);
    px(ctx, '#ff7b6b', x - 2, y - 1, 1, 1); px(ctx, '#ff7b6b', x + 1, y - 1, 1, 1);
  }
  // 부대의 깃발 (전공 다섯까지)
  (b.units || []).slice(0, 5).forEach((u, i) => {
    const x = 214 + i * 46, y = 150;
    px(ctx, '#c9d2dc', x, y, 1, 22);
    px(ctx, u.kind === 'knight' ? '#f0c674' : u.kind === 'soldier' ? '#5a86b0' : '#ffb066', x + 1, y, 9, 5);
    if (p > 0.5 && p < 0.8 && Math.floor(t / 90 + i) % 2) px(ctx, '#fff', x - 4 + 8 * hash(i + t), y + 12, 1, 1);   // 칼날의 번쩍임
  });
}

// 싸움 머리띠 (HTML): 우리와 올라온 것의 힘, 전공 1 · 2 · 3등 부대의 체력
function fightHud(b, p) {
  const share = Math.max(6, Math.min(94, b.defense / (b.defense + b.power) * 100));
  const e = p < 0.5 ? 0 : Math.min(1, (p - 0.5) / 0.35);
  const to = b.held ? 100 : Math.max(3, share * 0.25);
  $('f-duel').style.width = (share + (to - share) * e) + '%';
  const lost = Math.min(1, CFG.pressure * b.power / Math.max(1, b.defense));
  Array.prototype.forEach.call($('f-sqs').children, (span, i) => {
    if (p > 0.05 + i * 0.06) span.classList.add('in');
    const hp = span.querySelector('.hp i');
    if (hp) hp.style.width = (100 - lost * 100 * e) + '%';
  });
}

// ─────────────────────────────────────────────────────────────
// 단추를 명령에 잇는다 — data-act 하나에 명령 하나
// ─────────────────────────────────────────────────────────────
const ACTS = {
  speed: (s, a) => setSpeed(s, Number(a)),
  tax: (s, a) => setTax(s, Number(a)),
  stance: (s, a) => setStance(s, Number(a)),
  strategy: (s, a) => setStrategy(s, Number(a)),
  delegate: (s, a) => toggleDelegate(s, a),
  delegateAll: (s, a) => delegateAll(s, a === '1'),
  reserve: (s, a) => setReserve(s, Number(a)),
  option: (s, a) => toggleOption(s, a),
  priority: (s, a) => setPriority(s, a),
  build: (s, a) => buildNow(s, a),
  welcome: (s, a) => welcome(s, Number(a)),
  reward: (s, a) => reward(s, Number(a)),
  unannex: (s, a) => unannex(s, Number(a)),
  dismiss: (s, a) => dismiss(s, Number(a)),
  marry: (s, a) => marry(s, Number(a)),
  recruit: (s, a) => recruit(s, Number(a)),
  teamAdd: (s, a) => teamAdd(s, Number(a)),
  teamRemove: (s, a) => { const [i, r] = a.split(':'); return teamRemove(s, Number(i), r); },
  teamFloor: (s, a) => { const [i, d] = a.split(':'); return teamFloor(s, Number(i), Number(d)); },
  teamStanceSet: (s, a) => { const [i, k] = a.split(':'); return setTeamStance(s, Number(i), Number(k)); },
  raid: s => orderRaid(s),
  raidCancel: s => cancelRaid(s),
  dub: (s, a) => dub(s, a),
  unknight: (s, a) => unknight(s, Number(a)),
  equip: (s, a) => equipPerson(s, a),
  equipItem: (s, a) => equipItem(s, Number(a)),
  autoEquip: s => autoEquip(s),
  sellSurplus: s => sellSurplus(s),
  sell: (s, a) => sellItem(s, Number(a)),
  buy: (s, a) => buyItem(s, Number(a)),
};
// 되돌릴 수 없는 일은 한 번 더 묻는다
const CONFIRM = {
  dismiss: (s, a) => { const x = s.adventurers.find(v => v.id === Number(a)); return x && (x.annex ? x.name + '을 해고할까요? 별채를 비우고 마을을 떠납니다.' : x.name + '을 내보낼까요?'); },
  unannex: (s, a) => { const x = s.adventurers.find(v => v.id === Number(a)); return x && x.name + '에게서 별채를 거둘까요? 여관의 손님으로 돌아가고 신뢰가 크게 꺾입니다.'; },
  unknight: (s, a) => { const x = s.people.find(v => v.id === Number(a)); return x && '기사 ' + x.name + '을 해임할까요? 병사로 내려가고, 장비는 창고로 거둡니다.'; },
};

function boot() {
  state = loadState();
  let acc = 0, last = performance.now();
  let shownBattle = state.lastBattle ? state.lastBattle.day : -1;   // 이미 본 싸움은 다시 띄우지 않는다
  let wasCrowned = state.crowned;
  ui.seenRank = state.rank;
  let battleTimer = null;
  const canvas = $('scene');
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  const draw = () => { if (ui.holding) { ui.dirty = true; return; } ui.dirty = false; render(state); };
  const busy = () => !$('battle').hidden || !$('ending').hidden || !$('promo').hidden || !!ui.scene;
  // 운영체제에서 「동작 줄이기」를 켰으면 싸움 장면 없이 바로 보고 창을 띄운다
  const calmMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  // 단추를 누르고 있는 동안에는 다시 그리지 않는다 (단추가 달아나지 않게)
  document.addEventListener('pointerdown', () => { ui.holding = true; });
  const release = () => { ui.holding = false; if (ui.dirty) setTimeout(draw, 40); };
  document.addEventListener('pointerup', release);
  document.addEventListener('pointercancel', release);

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-act]');
    if (!b || b.disabled) return;
    const act = b.dataset.act, arg = b.dataset.arg;
    if (act === 'tab') { ui.tab = arg; ui.why = ''; $('panel').scrollTop = 0; render(state); return; }
    if (act === 'sub') { ui.sub = arg; $('panel').scrollTop = 0; render(state); return; }
    if (act === 'goto') { const [t, sb] = arg.split(':'); ui.tab = t; if (sb) ui.sub = sb; $('panel').scrollTop = 0; render(state); return; }
    if (saveInfo.yielded) { toast('다른 창에서 이 마을이 열려 있어 이 창은 멈춰 있습니다', true); return; }
    if (act === 'restart') { doRestart(true); return; }
    const fn = ACTS[act];
    if (!fn) return;
    if (CONFIRM[act]) { const q = CONFIRM[act](state, arg); if (q && !confirm(q)) return; }
    ui.why = fn(state, arg) || '';
    if (ui.why) toast(ui.why, true);
    save();
    ui.holding = false;
    render(state);
  });
  $('advice').addEventListener('click', () => { ui.advMin = !ui.advMin; render(state); });

  // 띄어쓰기 = 멈춤, 1 2 3 4 5 = 빠르기
  document.addEventListener('keydown', e => {
    if (busy() || saveInfo.yielded || e.target.tagName === 'INPUT') return;
    if (e.code === 'Space') { e.preventDefault(); setSpeed(state, state.speed === 0 ? 1 : 0); render(state); return; }
    const k = { 1: 1, 2: 3, 3: 8, 4: 16, 5: 32 }[e.key];
    if (k) { setSpeed(state, k); render(state); }
  });

  function doRestart(ask) {
    if (ask && state.phase === 'play' && !confirm('모든 기록을 지우고 처음부터 시작할까요?')) return;
    const raw = ($('seed-input') ? $('seed-input').value : '').trim();
    const seed = /^\d+$/.test(raw) ? Number(raw) : undefined;
    adopt(newState(seed));
  }

  // 마을을 통째로 바꿔 끼운다 — 처음부터 · 파일에서 불러오기 · 다른 창에서 이어 하기
  function adopt(next) {
    closeBattle(true);
    closePromo(true);
    $('ending').hidden = true;
    endSceneQuiet();
    state = next;
    shownBattle = state.lastBattle ? state.lastBattle.day : -1;
    wasCrowned = !!state.crowned; ui.seenRank = state.rank; acc = 0; ui.why = '';
    save();
    render(state);
  }

  // ── 저장 지키기: 경고 줄 · 파일로 내보내기 · 불러오기 · 다른 창 ──
  function save() {
    saveState(state);
    $('save-warn').hidden = saveInfo.ok || saveInfo.yielded;
    $('tab-warn').hidden = !saveInfo.yielded;
  }
  function showBroken() { $('save-broken-row').hidden = !brokenSave(); }

  function download(text, name) {
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const a = el('a', { href: url, download: name });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const today = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); };
  const exportNow = () => { download(JSON.stringify(state), '북부대공-저장-' + today() + '.json'); toast('마을을 파일로 내보냈습니다'); };

  $('save-export').addEventListener('click', exportNow);
  $('save-warn-export').addEventListener('click', exportNow);
  $('save-broken').addEventListener('click', () => { const raw = brokenSave(); if (raw) download(raw, '북부대공-깨진저장-' + today() + '.json'); });
  $('save-import').addEventListener('click', () => {
    if (saveInfo.yielded) { toast('다른 창에서 이 마을이 열려 있어 이 창은 멈춰 있습니다', true); return; }
    $('save-file').value = ''; $('save-file').click();
  });
  $('save-file').addEventListener('change', async () => {
    const f = $('save-file').files[0];
    if (!f) return;
    let next;
    try { next = parseSave(await f.text()); }
    catch (e) { toast('북부대공 저장 파일이 아니거나 깨져 있어 불러오지 못했습니다', true); return; }
    if (!confirm('지금 마을을 이 파일의 마을(' + dateText(next.day) + ')로 바꿀까요?\n지금 마을은 사라집니다. 필요하면 먼저 「파일로 내보내기」를 하십시오.')) return;
    adopt(next);
    toast('파일에서 마을을 불러왔습니다');
  });

  // 다른 창이 같은 칸에 저장하면 이 창은 물러난다 (두 창이 0.1초마다 서로 덮어쓰지 않게)
  window.addEventListener('storage', e => {
    if (e.key !== CFG.saveKey || e.newValue === null || saveInfo.yielded) return;
    saveInfo.yielded = true;
    save();
  });
  $('tab-take').addEventListener('click', () => {
    let next = null;
    try { const raw = localStorage.getItem(CFG.saveKey); if (raw) next = parseSave(raw); } catch (e) { next = null; }
    saveInfo.yielded = false;
    adopt(next || state);                              // 다른 창이 마지막에 남긴 마을을 받아 이어 간다
    toast('이 창에서 이어 합니다. 다른 창은 멈춥니다');
  });
  showBroken();
  save();
  $('ending-restart').addEventListener('click', () => doRestart(false));
  $('ending-continue').addEventListener('click', () => { $('ending').hidden = true; });

  // 싸움 보고 창 — 5초 뒤 저절로 닫힌다 (나머지 부대를 펼치면, 마을을 잃었으면 닫히지 않는다)
  function openBattle(b) {
    const fallen = state.phase !== 'play';
    const T = fallen ? ['마을을 잃었다', 'lose'] : b.held ? [b.bigWin ? '대승' : '막아냈다', 'win'] : [b.crushed ? '크게 뚫렸다' : '뚫렸다', 'lose'];
    $('battle-title').textContent = T[0];
    $('battle-title').className = T[1];
    $('battle-sub').textContent = dateText(b.day) + ' · ' + b.name;
    $('battle-us').textContent = '우리 ' + big(b.defense);
    $('battle-them').textContent = '올라온 것 ' + big(b.power);
    $('battle-bar').style.width = Math.max(4, Math.min(96, b.defense / (b.defense + b.power) * 100)) + '%';
    const units = b.units || [];
    const line = (u, i) => el('div', { class: 'unit' }, el('span', { class: 'medal' + (i < 3 ? ' m' + (i + 1) : ''), text: (i + 1) + '등' }),
      el('span', null, u.name, el('small', { text: ' · ' + u.n + '명 · 전력 ' + big(u.power) })), el('span', { class: 'n', text: '전공 ' + big(u.merit) }));
    $('battle-units').replaceChildren(...units.slice(0, 3).map(line));
    const more = $('battle-more');
    more.hidden = units.length <= 3;
    more.textContent = '나머지 ' + Math.max(0, units.length - 3) + '부대 보기';
    more.onclick = () => { $('battle-units').replaceChildren(...units.map(line)); more.hidden = true; stopCount(); };
    const lines = [];
    lines.push('다친 사람 — ' + (b.hurt.length ? b.hurt.join(' · ') : '없음'));
    lines.push('죽은 사람 — ' + (b.dead.length ? b.dead.join(' · ') : '없음'));
    if (b.lostFund) lines.push('짓밟히고 불탄 살림 — 마석 ' + big(b.lostFund) + ', 곳간의 식량 · 나무 · 철도 잃었다');
    if (!b.held && !fallen) lines.push('연이어 ' + state.losses + '번째 — ' + CFG.fallAfter + '번이면 마을을 잃는다. 팀의 지침을 거두었다.');
    const missed = missedMove(b);
    $('battle-lines').replaceChildren(...(missed ? [el('li', { class: 'missed', text: missed })] : []), ...lines.map(t => el('li', { text: t })));
    $('battle').hidden = false;
    const close = $('battle-close');
    close.textContent = fallen ? '폐허를 뒤로한다' : '확인';
    if (fallen) return;
    let left = 5;
    close.textContent = '확인 (' + left + ')';
    battleTimer = setInterval(() => {
      left -= 1;
      close.textContent = '확인 (' + left + ')';
      if (left <= 0) closeBattle();
    }, 1000);
  }
  // 놓친 한 수 — 보고 창 맨 위의 한 줄 (옛 저장의 싸움에는 숫자가 없어 건너뛴다)
  function missedMove(b) {
    const h = b.hint;
    if (!h) return '';
    if (b.held) {
      const margin = -h.gap, pct = Math.round(margin / Math.max(1, b.power) * 100);
      return margin < b.power * CFG.closeCall
        ? '아슬아슬 — 여유가 ' + big(margin) + '(' + pct + '%)뿐이었어요. 다음 범람은 더 셀 수 있으니 방벽이나 싸울 사람을 보태 두세요.'
        : '여유 — 방어력이 ' + big(margin) + '(' + pct + '%) 남았어요.';
    }
    const ways = [];
    if (h.perFighter > 0) ways.push('싸울 사람 약 ' + Math.ceil(h.gap / h.perFighter) + '명 더');
    if (h.wallStep > 0) ways.push('방벽 ' + Math.ceil(h.gap / h.wallStep) + '단계 더');
    const far = b.power >= b.defense * 2;            // 적이 두 배 넘게 셌으면, 한 번에 메울 수 없다고 솔직히 말한다
    return '놓친 한 수 — ' + (far ? '적의 전력이 우리 방어력의 ' + (b.power / Math.max(1, b.defense)).toFixed(1) + '배였어요. ' : '') +
      '방어력이 ' + big(h.gap) + ' 모자랐어요.' + (ways.length ? ' ' + ways.join(', 또는 ') + '였으면 막을 수 있었어요.' : '') +
      (far ? ' 한 번에 메우기 어려운 차이라, 다음 범람까지 조금씩 쌓아 두세요.' : '');
  }
  function stopCount() { if (battleTimer) clearInterval(battleTimer); battleTimer = null; if (state.phase === 'play') $('battle-close').textContent = '확인'; }
  function closeBattle(silent) {
    stopCount();
    $('battle').hidden = true;
    if (!silent) afterBattle();
  }
  $('battle-close').addEventListener('click', () => closeBattle());

  function openEnding(won) {
    $('ending-title').textContent = won ? '북부대공' : '마을의 끝';
    $('ending-title').className = won ? 'win' : 'lose';
    $('ending-sub').textContent = dateText(state.day) + (won ? ' · 왕도의 사자가 눈길을 달려왔습니다.' : ' · 범람에 연이어 ' + CFG.fallAfter + '번 뚫렸습니다.');
    $('ending-name').textContent = won ? '「북부대공」' : '';
    const lines = won
      ? ['북부의 모든 깃발이 이 성을 향해 고개를 숙입니다.', '구멍은 아직 바닥을 보여 주지 않았습니다. 성은 계속 자랍니다.']
      : [yearOf(state.day) + '년을 지켰고, 범람을 ' + state.won + '번 막았습니다.', '마을은 구멍에 삼켜졌습니다.'];
    $('ending-lines').replaceChildren(...lines.map(t => el('li', { text: t })));
    $('ending-continue').hidden = !won;
    $('ending').hidden = false;
  }
  function afterBattle() {
    if (state.phase === 'fallen') openEnding(false);
    else if (state.crowned && !wasCrowned) { wasCrowned = true; ui.seenRank = state.rank; openEnding(true); }
    else if (state.rank > ui.seenRank) { ui.seenRank = state.rank; openPromo(); }
  }

  // 승급 창 — 무엇이 달라졌고, 다음 작위까지 무엇이 남았나
  let promoTimer = null;
  function openPromo() {
    const r = state.rank;
    $('promo-title').textContent = '「' + CFG.ranks[r].name + '」이 되었습니다';
    $('promo-sub').textContent = dateText(state.day) + ' · 왕국이 영주의 작위를 올렸습니다.';
    $('promo-lines').replaceChildren(
      el('li', { text: '해마다 유랑민이 정착하러 올 기회가 한 번 더 늘었어요.' }),
      el('li', { text: '모험가가 이 마을을 더 자주 찾아와요.' }));
    const g = nextGoal(state);
    $('promo-next-card').hidden = !g;
    if (g) {
      $('promo-next-title').textContent = '다음 작위 「' + g.name + '」까지';
      $('promo-next').replaceChildren(...g.checks.map(c => el('li', { class: c.have >= c.need ? 'done' : '',
        text: c.label + ' ' + big(c.have) + ' / ' + big(c.need) + (c.have >= c.need ? ' ✓' : '') })));
    }
    $('promo').hidden = false;
    let left = 8;                                     // ◆ 8초 뒤 저절로 닫힌다 (싸움 보고 창은 5초)
    const close = $('promo-close');
    close.textContent = '확인 (' + left + ')';
    promoTimer = setInterval(() => { left -= 1; close.textContent = '확인 (' + left + ')'; if (left <= 0) closePromo(); }, 1000);
  }
  function closePromo(silent) {
    if (promoTimer) clearInterval(promoTimer);
    promoTimer = null;
    $('promo').hidden = true;
    if (!silent) afterBattle();
  }
  $('promo-close').addEventListener('click', () => closePromo());

  // 싸움 장면이 끝나면 보고 창
  function startScene(b) {
    const sp = state.speed || 1;
    const dur = sp >= 32 ? 1600 : sp >= 16 ? 2400 : sp >= 8 ? 3600 : sp >= 3 ? 5200 : 6800;
    ui.scene = { b, start: performance.now(), dur };
    $('f-us').textContent = '우리 방어력 ' + big(b.defense);
    $('f-them').textContent = b.name + ' ' + big(b.power);
    const colors = ['#f0c674', '#c9d1dc', '#c98b52'];
    const units = b.units || [];
    $('f-sqs').replaceChildren(...units.slice(0, 3).map((u, i) => el('span', { style: 'border-left-color:' + colors[i] }, (i + 1) + '등 ' + u.name + ' · ' + u.n + '명', el('span', { class: 'hp' }, el('i', { style: 'width:100%' })))),
      units.length > 3 ? el('span', { style: 'border-left-color:#56637a', text: '그 밖에 ' + (units.length - 3) + '부대' }) : '');
    $('fight').hidden = false;
    $('skip').hidden = false;
    $('stage').classList.add('fighting');
  }
  function endSceneQuiet() {
    ui.scene = null;
    $('fight').hidden = true;
    $('skip').hidden = true;
    $('stage').classList.remove('fighting');
  }
  function endScene() {
    const b = ui.scene.b;
    endSceneQuiet();
    report(b);
  }
  function report(b) {
    if (b.held && state.options.skipWonReport && state.phase === 'play') {
      toast((b.bigWin ? '대승' : '막아냈다') + ' — ' + b.name + ' ' + big(b.power) + ' · 우리 ' + big(b.defense));
      afterBattle();
      return;
    }
    openBattle(b);
  }
  $('skip').addEventListener('click', () => { if (ui.scene) endScene(); });
  canvas.addEventListener('click', () => { if (ui.scene) endScene(); });

  // 그림은 초당 서른 번쯤
  let lastFrame = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    if (now - lastFrame < 33) return;
    lastFrame = now;
    drawScene(ctx, state, now);
    if (ui.scene) {
      const p = Math.min(1, (now - ui.scene.start) / ui.scene.dur);
      drawBattle(ctx, ui.scene.b, p, now);
      fightHud(ui.scene.b, p);
      if (p >= 1) endScene();
    }
  }
  requestAnimationFrame(frame);

  // 시계
  setInterval(() => {
    const now = performance.now();
    const dt = now - last;
    last = now;
    if (state.phase !== 'play' || state.speed === 0 || busy() || saveInfo.yielded) return;   // 창이나 싸움 장면이 떠 있는 동안 · 다른 창에 넘겨준 동안 시간은 멈춘다
    acc += dt * state.speed;
    let steps = 0;
    while (acc >= CFG.dayMs && steps < CFG.maxStepsPerTick) {
      acc -= CFG.dayMs;
      stepDay(state);
      steps += 1;
      if ((state.lastBattle && state.lastBattle.day !== shownBattle) || state.phase !== 'play') break;
    }
    if (steps >= CFG.maxStepsPerTick) acc = 0;
    if (!steps) return;
    save();
    draw();
    if (state.lastBattle && state.lastBattle.day !== shownBattle) {
      shownBattle = state.lastBattle.day;
      acc = 0;
      if (state.options.noScene || calmMotion()) report(state.lastBattle); else startScene(state.lastBattle);
    } else {
      afterBattle();
    }
  }, 100);

  window.addEventListener('beforeunload', () => saveState(state));
  render(state);
  if (state.phase === 'fallen') openEnding(false);
}

if (typeof document !== 'undefined') boot();

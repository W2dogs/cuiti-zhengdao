/* ============================================================
   淬体证道 · 修仙健身录  —  核心逻辑
   ============================================================ */
'use strict';

/* 调试钩子（供自动化测试读取状态，不影响正常游戏） */
window.__consoleErrors = [];
window.addEventListener('error', e => window.__consoleErrors.push(String(e.message)));
window.addEventListener('unhandledrejection', e => window.__consoleErrors.push('Promise: ' + String(e.reason)));

/* ---------- 存档 ---------- */
const SAVE_KEY = 'cuinti_zhengdao_save_v1';
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));

function todayStr(d = new Date()) {
  const y = d.getFullYear(), m = String(d.getMonth() + 1).padStart(2, '0'), day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}
function weekKey(d = new Date()) {
  const t = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const wd = (t.getDay() + 6) % 7;
  t.setDate(t.getDate() - wd);
  return todayStr(t);
}
function daysBetween(a, b) {
  return Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 86400000);
}
function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
function esc(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

/* ---------- 境界 ---------- */
// need 为当前境界内四阶所需的累计修为：初期→中期→后期→圆满→可突破
const REALMS = [
  { name: '凡胎境', color: '#8b95a6', need: [0, 40, 100, 180], unlock: '初入道途', desc: '破凡胎，方知修行' },
  { name: '引气境', color: '#7bb43a', need: [0, 70, 160, 280], unlock: '基础日课 · 引气诀', desc: '引气入体，感知周身' },
  { name: '锻体境', color: '#3fae5a', need: [0, 110, 240, 420], unlock: '炼体术 · 日课进阶', desc: '淬炼皮肉筋骨的起始' },
  { name: '通脉境', color: '#1faaa0', need: [0, 160, 340, 600], unlock: '吐纳术 · 周常历练', desc: '打通经脉，气息绵长' },
  { name: '凝元境', color: '#2f8fd9', need: [0, 230, 480, 850], unlock: '装备栏 · 丹药系统', desc: '凝气成元，内力渐生' },
  { name: '筑基境', color: '#5a67e8', need: [0, 320, 660, 1180], unlock: '功法库 · 蓄势诀', desc: '道基初成，修行步入正轨' },
  { name: '金丹境', color: '#8e5fd8', need: [0, 450, 920, 1650], unlock: '真元护体 · 金丹特效', desc: '结成金丹，寿元渐长' },
  { name: '元婴境', color: '#d8a41a', need: [0, 620, 1280, 2300], unlock: '神通被动 · 新道场', desc: '元婴既成，神游太虚' },
  { name: '化神境', color: '#e8762a', need: [0, 850, 1750, 3200], unlock: '心魔劫 · 自创功法', desc: '化神出窍，与天地共鸣' },
  { name: '渡劫境', color: '#e0334f', need: [0, 1200, 2500, 4500], unlock: '飞升传说 · 专属道号', desc: '渡尽劫波，证道飞升' },
];
const STAGES = ['初期', '中期', '后期', '圆满'];
function realmStageIndex(culti, realmIdx) {
  const need = REALMS[realmIdx].need;
  for (let i = 3; i >= 0; i--) if (culti >= need[i]) return i;
  return 0;
}

/* ---------- 属性 ---------- */
const ATTRS = [
  { key: 'li', name: '膂力', short: '力' },
  { key: 'gen', name: '根骨', short: '骨' },
  { key: 'xi', name: '气息', short: '息' },
  { key: 'shenFa', name: '身法', short: '法' },
  { key: 'shenShi', name: '神识', short: '识' },
  { key: 'yuanQi', name: '元气', short: '元' },
];
const CAT_META = {
  strength: { name: '无氧', full: '无氧 · 炼体术', color: '#a8322a', ico: '力', attrs: ['li', 'gen'] },
  cardio: { name: '有氧', full: '有氧 · 吐纳术', color: '#2f8fd9', ico: '息', attrs: ['xi', 'gen'] },
  yoga: { name: '瑜伽', full: '瑜伽 · 导引术', color: '#1faaa0', ico: '引', attrs: ['shenFa', 'shenShi'] },
  hiit: { name: 'HIIT', full: 'HIIT · 燃血术', color: '#e8762a', ico: '燃', attrs: ['xi', 'li', 'shenShi'] },
};

/* ---------- 动作库 ---------- */
const MOVES = [
  // 无氧 · 炼体术
  { id: 'squat', name: '杠铃深蹲', alias: '撼山式', cat: 'strength', part: '腿/臀', equip: '杠铃', met: 6.0, diff: 3, unlock: 0 },
  { id: 'bench', name: '杠铃卧推', alias: '推山式', cat: 'strength', part: '胸/臂', equip: '杠铃', met: 5.0, diff: 2, unlock: 0 },
  { id: 'deadlift', name: '硬拉', alias: '拔鼎式', cat: 'strength', part: '背/腿', equip: '杠铃', met: 6.0, diff: 3, unlock: 2 },
  { id: 'pullup', name: '引体向上', alias: '攀天式', cat: 'strength', part: '背/臂', equip: '单杠', met: 5.0, diff: 3, unlock: 1 },
  { id: 'shoulder', name: '哑铃肩推', alias: '举鼎式', cat: 'strength', part: '肩', equip: '哑铃', met: 5.0, diff: 2, unlock: 0 },
  { id: 'pushup', name: '俯卧撑', alias: '伏虎式', cat: 'strength', part: '胸/臂', equip: '徒手', met: 4.0, diff: 1, unlock: 0 },
  { id: 'row', name: '哑铃划船', alias: '挽弓式', cat: 'strength', part: '背', equip: '哑铃', met: 5.0, diff: 2, unlock: 0 },
  { id: 'legpress', name: '腿举', alias: '蹬山式', cat: 'strength', part: '腿', equip: '器械', met: 5.5, diff: 2, unlock: 1 },
  { id: 'plank', name: '平板支撑', alias: '定桩式', cat: 'strength', part: '核心', equip: '徒手', met: 3.0, diff: 1, unlock: 0 },
  { id: 'curl', name: '哑铃弯举', alias: '淬臂式', cat: 'strength', part: '臂', equip: '哑铃', met: 4.0, diff: 1, unlock: 0 },
  { id: 'chestpress', name: '坐姿推胸', alias: '破阵式', cat: 'strength', part: '胸', equip: '器械', met: 5.0, diff: 1, unlock: 1 },
  { id: 'latpulldown', name: '高位下拉', alias: '引泉式', cat: 'strength', part: '背', equip: '器械', met: 5.0, diff: 1, unlock: 1 },
  { id: 'bulgarian', name: '保加利亚分腿蹲', alias: '独立式', cat: 'strength', part: '腿/臀', equip: '哑铃', met: 5.5, diff: 3, unlock: 2 },
  { id: 'facepull', name: '绳索面拉', alias: '展翼式', cat: 'strength', part: '肩/背', equip: '器械', met: 4.0, diff: 1, unlock: 2 },
  { id: 'glutebridge', name: '臀桥', alias: '拱桥式', cat: 'strength', part: '臀/核心', equip: '徒手', met: 4.0, diff: 1, unlock: 0 },
  // 有氧 · 吐纳术
  { id: 'walk', name: '快走', alias: '行气步', cat: 'cardio', part: '全身', equip: '无', met: 4.3, diff: 1, unlock: 0 },
  { id: 'run', name: '慢跑', alias: '追风步', cat: 'cardio', part: '全身', equip: '无', met: 9.8, diff: 2, unlock: 0 },
  { id: 'cycle', name: '骑行', alias: '风轮诀', cat: 'cardio', part: '腿', equip: '单车', met: 7.5, diff: 2, unlock: 0 },
  { id: 'swim', name: '游泳', alias: '游龙式', cat: 'cardio', part: '全身', equip: '泳池', met: 8.0, diff: 3, unlock: 2 },
  { id: 'rope', name: '跳绳', alias: '流星索', cat: 'cardio', part: '全身', equip: '跳绳', met: 11.8, diff: 2, unlock: 1 },
  { id: 'stairs', name: '爬楼梯', alias: '登云梯', cat: 'cardio', part: '腿/心肺', equip: '无', met: 8.8, diff: 2, unlock: 0 },
  { id: 'elliptical', name: '椭圆机', alias: '圆转诀', cat: 'cardio', part: '全身', equip: '器械', met: 7.0, diff: 1, unlock: 1 },
  { id: 'rowing', name: '划船机', alias: '逆流舟', cat: 'cardio', part: '背/腿', equip: '器械', met: 7.0, diff: 2, unlock: 2 },
  { id: 'briskwalk', name: ' uphill 登山快走', alias: '踏云步', cat: 'cardio', part: '腿', equip: '无', met: 6.0, diff: 2, unlock: 1 },
  // 瑜伽 · 导引术
  { id: 'mountain', name: '山式', alias: '立岳式', cat: 'yoga', part: '全身', equip: '瑜伽垫', met: 2.0, diff: 1, unlock: 0 },
  { id: 'downdog', name: '下犬式', alias: '伏溪式', cat: 'yoga', part: '腿/背', equip: '瑜伽垫', met: 2.5, diff: 2, unlock: 0 },
  { id: 'warrior3', name: '战士三式', alias: '悬空式', cat: 'yoga', part: '腿/核心', equip: '瑜伽垫', met: 3.0, diff: 3, unlock: 1 },
  { id: 'tree', name: '树式', alias: '扎根式', cat: 'yoga', part: '腿/平衡', equip: '瑜伽垫', met: 2.5, diff: 2, unlock: 0 },
  { id: 'catcow', name: '猫牛式', alias: '伸缩式', cat: 'yoga', part: '脊柱', equip: '瑜伽垫', met: 2.0, diff: 1, unlock: 0 },
  { id: 'sun Salutation', name: '拜日式', alias: '朝阳诀', cat: 'yoga', part: '全身', equip: '瑜伽垫', met: 3.0, diff: 3, unlock: 2 },
  { id: 'boat', name: '船式', alias: '稳舟式', cat: 'yoga', part: '核心', equip: '瑜伽垫', met: 3.0, diff: 2, unlock: 1 },
  { id: 'bridgeY', name: '桥式', alias: '飞虹式', cat: 'yoga', part: '臀/背', equip: '瑜伽垫', met: 2.5, diff: 1, unlock: 0 },
  { id: 'cobra', name: '眼镜蛇式', alias: '仰蛇式', cat: 'yoga', part: '背', equip: '瑜伽垫', met: 2.5, diff: 2, unlock: 1 },
  { id: 'child', name: '婴儿式', alias: '归元式', cat: 'yoga', part: '全身', equip: '瑜伽垫', met: 2.0, diff: 1, unlock: 0 },
  // HIIT · 燃血术
  { id: 'burpee', name: '波比跳', alias: '焚身式', cat: 'hiit', part: '全身', equip: '徒手', met: 9.0, diff: 3, unlock: 1 },
  { id: 'mountainclimb', name: '登山跑', alias: '攀峰式', cat: 'hiit', part: '核心/腿', equip: '徒手', met: 8.0, diff: 2, unlock: 0 },
  { id: 'battle', name: '战绳', alias: '震雷索', cat: 'hiit', part: '全身', equip: '战绳', met: 10.0, diff: 3, unlock: 2 },
  { id: 'highknees', name: '高抬腿', alias: '提膝式', cat: 'hiit', part: '腿/心肺', equip: '徒手', met: 8.0, diff: 2, unlock: 0 },
  { id: 'jumpingjacks', name: '开合跳', alias: '展翅式', cat: 'hiit', part: '全身', equip: '徒手', met: 8.0, diff: 1, unlock: 0 },
  { id: 'tabata', name: 'Tabata 间歇', alias: '爆气诀', cat: 'hiit', part: '全身', equip: '徒手', met: 10.0, diff: 3, unlock: 3 },
  { id: 'squatjump', name: '深蹲跳', alias: '奔雷式', cat: 'hiit', part: '腿', equip: '徒手', met: 9.0, diff: 3, unlock: 1 },
  { id: 'plankjack', name: '平板开合', alias: '伏浪式', cat: 'hiit', part: '核心', equip: '徒手', met: 8.5, diff: 2, unlock: 1 },
];
function getMove(id) { return MOVES.find(m => m.id === id); }

/* ---------- 任务定义 ---------- */
const DAILY_TASKS = [
  { id: 'd_train', name: '今日修炼', desc: '完成至少一次修炼', target: 1, unit: '次', rew: { cult: 20, stone: 5 }, metric: () => recordsOn(todayStr()).length },
  { id: 'd_kcal', name: '焚脂功', desc: '当日累计消耗 150 千卡', target: 150, unit: '千卡', rew: { cult: 30, stone: 8 }, metric: () => sum(recordsOn(todayStr()), r => r.totalKcal) },
  { id: 'd_power', name: '淬体炼力', desc: '完成一次无氧或 HIIT', target: 1, unit: '次', rew: { cult: 25, stone: 6 }, metric: () => recordsOn(todayStr()).filter(r => r.items.some(i => { const m = getMove(i.moveId); return m && (m.cat === 'strength' || m.cat === 'hiit'); })).length },
  { id: 'd_flow', name: '导引吐纳', desc: '完成一次有氧或瑜伽', target: 1, unit: '次', rew: { cult: 20, stone: 5 }, metric: () => recordsOn(todayStr()).filter(r => r.items.some(i => { const m = getMove(i.moveId); return m && (m.cat === 'cardio' || m.cat === 'yoga'); })).length },
];
const WEEKLY_TASKS = [
  { id: 'w_3', name: '周行三练', desc: '本周修炼 3 次', target: 3, unit: '次', rew: { cult: 80, stone: 20, dao: 1 }, metric: () => recordsInWeek().length },
  { id: 'w_500', name: '焚脂五百', desc: '本周累计消耗 500 千卡', target: 500, unit: '千卡', rew: { cult: 60, stone: 15 }, metric: () => sum(recordsInWeek(), r => r.totalKcal) },
  { id: 'w_qi', name: '气机通畅', desc: '本周完成 3 次起身运功', target: 3, unit: '次', rew: { cult: 40, stone: 10 }, metric: () => S.sedentary.weekClear[weekKey()] || 0 },
];
const ACHIEVEMENTS = [
  { id: 'a_first', name: '初入道途', desc: '完成首次修炼', ico: '炼', cond: () => S.records.length >= 1 },
  { id: 'a_streak7', name: '七日不辍', desc: '连续修炼 7 日', ico: '七', cond: () => S.streak.count >= 7 },
  { id: 'a_kcal1000', name: '焚脂千斤', desc: '累计消耗 1000 千卡', ico: '焚', cond: () => totalKcal() >= 1000 },
  { id: 'a_realm5', name: '筑基有成', desc: '抵达筑基境', ico: '基', cond: () => S.character.realmIndex >= 5 },
  { id: 'a_rec20', name: '功簿盈册', desc: '累计 20 条功行', ico: '册', cond: () => S.records.length >= 20 },
  { id: 'a_qi5', name: '气机通畅', desc: '累计 5 次起身运功', ico: '气', cond: () => S.sedentary.clearCount >= 5 },
  { id: 'a_crit', name: '顿悟天道', desc: '触发一次顿悟暴击', ico: '悟', cond: () => S.stats.critCount >= 1 },
  { id: 'a_realm8', name: '化神出游', desc: '抵达化神境', ico: '神', cond: () => S.character.realmIndex >= 8 },
];

/* ---------- 状态 ---------- */
let S = null;
let selectedMoves = []; // {moveId, sets, reps, weight, duration}
let calViewMonth = new Date();
let sedTimer = null;

function newSave(profile) {
  const base = 10;
  const attrs = { li: base, gen: base, xi: base, shenFa: base, shenShi: base, yuanQi: base };
  if (profile.body === '力') { attrs.li += 3; attrs.gen += 1; }
  if (profile.body === '敏') { attrs.shenFa += 3; attrs.xi += 1; }
  if (profile.body === '心') { attrs.shenShi += 3; attrs.yuanQi += 1; }
  if (profile.body === '均衡') { attrs.gen += 2; attrs.yuanQi += 2; }
  return {
    version: 1,
    createdAt: Date.now(),
    profile,
    character: {
      realmIndex: 0, cultivation: 0, level: 1, exp: 0, daoPoints: 0,
      attrs, enlightenment: 0,
    },
    currency: { stones: 0 },
    streak: { count: 0, lastDate: null, best: 0 },
    claimed: {}, // taskId -> periodKey
    records: [],
    prs: {},
    achievements: [],
    stats: { totalKcal: 0, totalCulti: 0, critCount: 0 },
    sedentary: { enabled: true, intervalMin: 45, lastActivityAt: Date.now(), stagnation: 0, clearCount: 0, weekClear: {}, reminded: false },
    settings: { quietOn: false, quietStart: 22, quietEnd: 7 },
  };
}
function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || !data.profile || !data.character) return null;
    // 兼容字段
    data.stats = data.stats || { totalKcal: 0, totalCulti: 0, critCount: 0 };
    data.sedentary.weekClear = data.sedentary.weekClear || {};
    data.character.enlightenment = data.character.enlightenment || 0;
    return data;
  } catch (e) { console.warn('读取存档失败', e); return null; }
}
function saveGame() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); }
  catch (e) { console.warn('保存存档失败', e); toast('存档空间不足，请清理浏览器数据'); }
}
function sum(arr, fn) { return arr.reduce((a, b) => a + fn(b), 0); }
function recordsOn(date) { return S.records.filter(r => r.date === date); }
function recordsInWeek() { const wk = weekKey(); return S.records.filter(r => weekKey(new Date(r.date + 'T00:00:00')) === wk); }
function totalKcal() { return S.stats.totalKcal; }
function charLevel() { return S.character.level; }
function expNeeded(level) { return 100 + (level - 1) * 60; }
function powerScore() {
  const a = S.character.attrs;
  return Math.round(a.li * 1.2 + a.gen * 1.1 + a.xi * 1.0 + a.shenFa * 0.9 + a.shenShi * 0.8 + a.yuanQi * 1.0 + S.character.realmIndex * 12 + S.character.level * 3);
}

/* ============================================================
   角色立绘 SVG
   ============================================================ */
function characterSVG() {
  const realm = S.character.realmIndex;
  const color = REALMS[realm].color;
  const glow = realm === 0 ? '#9a9a8f' : color;
  const halo = realm === 0 ? '' : `
    <g class="halo" style="transform-origin:75px 78px;animation:spin 18s linear infinite">
      <circle cx="75" cy="78" r="60" fill="none" stroke="${glow}" stroke-width="1" stroke-dasharray="4 10" opacity=".55"/>
      <circle cx="75" cy="78" r="52" fill="none" stroke="${glow}" stroke-width=".6" opacity=".3"/>
    </g>`;
  const particles = realm >= 5 ? `
    <g fill="${glow}" opacity=".8">
      <circle cx="34" cy="60" r="2"/><circle cx="118" cy="92" r="1.6"/><circle cx="108" cy="44" r="1.4"/>
      <circle cx="45" cy="120" r="1.5"/><circle cx="122" cy="130" r="2"/>
    </g>` : '';
  return `<svg viewBox="0 0 150 180" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="robe" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#3d4a47"/><stop offset="1" stop-color="#1f2725"/>
      </linearGradient>
      <radialGradient id="haloGlow"><stop offset="0" stop-color="${glow}" stop-opacity=".25"/><stop offset="1" stop-color="${glow}" stop-opacity="0"/></radialGradient>
    </defs>
    <circle cx="75" cy="82" r="66" fill="url(#haloGlow)"/>
    ${halo}${particles}
    <!-- 远山 -->
    <path d="M8 150 Q30 120 52 148 Q78 118 104 146 Q126 124 144 150 L144 172 L8 172 Z" fill="#6b7874" opacity=".18"/>
    <!-- 人物：盘坐 -->
    <g>
      <ellipse cx="75" cy="52" rx="12" ry="13" fill="#2b3431"/>
      <ellipse cx="75" cy="39" rx="7" ry="5" fill="#232b29"/>
      <circle cx="75" cy="34" r="3.4" fill="#232b29"/>
      <path d="M75 65 Q57 70 54 100 Q51 118 40 132 L110 132 Q99 118 96 100 Q93 70 75 65 Z" fill="url(#robe)"/>
      <path d="M62 74 Q75 84 88 74 L90 96 Q75 104 60 96 Z" fill="#5a6d68" opacity=".55"/>
      <path d="M40 132 Q75 120 110 132 Q118 146 75 150 Q32 146 40 132 Z" fill="#2a3330"/>
      <path d="M40 132 Q75 124 110 132" fill="none" stroke="#81918c" stroke-width="1" opacity=".5"/>
      <line x1="55" y1="96" x2="40" y2="130" stroke="#5a6d68" stroke-width="6" stroke-linecap="round" opacity=".85"/>
      <line x1="95" y1="96" x2="110" y2="130" stroke="#5a6d68" stroke-width="6" stroke-linecap="round" opacity=".85"/>
    </g>
    <!-- 竹叶 -->
    <g stroke="#4a6b63" stroke-width="1" fill="none" opacity=".6">
      <path d="M128 170 Q126 130 134 96"/>
      <path d="M132 120 Q142 112 146 116" fill="#4a6b63" opacity=".4"/>
      <path d="M131 140 Q122 132 118 136" fill="#4a6b63" opacity=".4"/>
    </g>
  </svg>`;
}

/* ============================================================
   渲染：顶栏 / 洞府
   ============================================================ */
function renderTop() {
  const c = S.character, ri = c.realmIndex, st = realmStageIndex(c.cultivation, ri);
  $('#topRealmName').textContent = `${REALMS[ri].name} · ${STAGES[st]}`;
  const need = REALMS[ri].need;
  const prev = st === 0 ? 0 : need[st - 1];
  const pct = st === 3 ? 100 : clamp((c.cultivation - prev) / (need[st + 1] - prev) * 100, 0, 100);
  $('#topCultiFill').style.width = pct + '%';
  $('#topCultiLabel').textContent = `修为 ${c.cultivation} / ${need[3]}`;
  $('#topStones').textContent = S.currency.stones;
  const dot = $('#sedentaryDot');
  dot.classList.toggle('on', S.sedentary.stagnation >= 60);
}
function renderHome() {
  const c = S.character, ri = c.realmIndex, st = realmStageIndex(c.cultivation, ri);
  $('#heroCharacter').innerHTML = characterSVG();
  $('#heroRealmBadge').textContent = REALMS[ri].name;
  $('#heroStage').textContent = STAGES[st];
  $('#heroLevel').textContent = `炼气 ${c.level} 层`;
  $('#heroName').textContent = S.profile.name;
  $('#heroGoal').textContent = `志在${S.profile.goal} · ${S.profile.body === '均衡' ? '根骨均衡' : '先天' + S.profile.body + '骨'}`;
  const need = REALMS[ri].need;
  $('#heroCultiFill').style.width = (clamp(c.cultivation / need[3] * 100, 0, 100)) + '%';
  $('#heroCultiText').textContent = `修为 ${c.cultivation} / ${need[3]}`;
  $('#statStreak').textContent = S.streak.count;
  $('#statPower').textContent = powerScore();
  $('#statTotalKcal').textContent = Math.round(S.stats.totalKcal);
  $('#statRecords').textContent = S.records.length;
  const d = new Date();
  $('#todayDate').textContent = `${d.getMonth() + 1}月${d.getDate()}日 · ${['日','一','二','三','四','五','六'][d.getDay()]}`;

  const list = DAILY_TASKS.map(t => {
    const val = t.metric(), done = val >= t.target;
    return `<div class="dmini ${done ? 'done' : ''}"><div class="dmini-box">✓</div><div class="dmini-txt">${t.name}</div><div class="dmini-rew">+${t.rew.cult}修为</div></div>`;
  }).join('');
  $('#homeDailyList').innerHTML = list;

  $('#qiValue').textContent = S.sedentary.stagnation + '%';
  $('#qiFill').style.width = S.sedentary.stagnation + '%';
  $('#qiDesc').textContent = qiDescription(S.sedentary.stagnation);
}
function qiDescription(v) {
  if (v >= 80) return '气血严重瘀滞！修炼效率下降，速起身导引。';
  if (v >= 50) return '经脉渐滞，宜起身活动片刻。';
  if (v >= 25) return '气机略有凝滞，当心久坐伤身。';
  return '气机通畅，经脉无阻。';
}

/* ============================================================
   渲染：修炼
   ============================================================ */
function renderTrain() {
  const box = $('#selectedMoves');
  if (!selectedMoves.length) {
    box.innerHTML = '<div class="empty-tip">尚无功法入单。<br>从右侧藏经阁择取功法，开始今日修炼。</div>';
  } else {
    box.innerHTML = selectedMoves.map((it, idx) => {
      const m = getMove(it.moveId), meta = CAT_META[m.cat];
      const isStr = m.cat === 'strength';
      const fields = isStr
        ? `<div class="sm-field">组<input type="number" min="1" max="30" value="${it.sets}" data-idx="${idx}" data-f="sets"></div>
           <div class="sm-field">次<input type="number" min="1" max="200" value="${it.reps}" data-idx="${idx}" data-f="reps"></div>
           <div class="sm-field">重(kg)<input type="number" min="0" max="500" step="0.5" value="${it.weight}" data-idx="${idx}" data-f="weight"></div>`
        : `<div class="sm-field">时长(分)<input type="number" min="1" max="300" value="${it.duration}" data-idx="${idx}" data-f="duration"></div>`;
      const kcal = Math.round(moveKcal(m, it));
      return `<div class="sm-move">
        <div class="sm-top"><span class="sm-name">${m.name} <span style="font-size:11px;color:var(--ink-3)">${m.alias}</span></span>
        <span><span class="sm-cat" style="background:${meta.color}">${meta.name}</span>
        <button class="sm-remove" data-remove="${idx}" title="移除">×</button></span></div>
        <div class="sm-fields">${fields}<span class="sm-kcal">≈ ${kcal} 千卡</span></div>
      </div>`;
    }).join('');
  }
  const kcal = selectedMoves.reduce((a, it) => a + moveKcal(getMove(it.moveId), it), 0);
  const vol = selectedMoves.reduce((a, it) => { const m = getMove(it.moveId); return a + (m.cat === 'strength' ? it.sets * it.reps * it.weight : 0); }, 0);
  $('#trainSummary').innerHTML = `<span>预计焚脂 <b class="ts-kcal">${Math.round(kcal)}</b> 千卡</span><span>总容量 ${Math.round(vol)} kg</span>`;
  $('#btnFinishTrain').disabled = selectedMoves.length === 0;

  renderPickList($('#trainFilter .filter-btn.active').dataset.cat);
}
function moveKcal(m, it) {
  const wkg = S.profile.weight || 65;
  let minutes;
  if (m.cat === 'strength') minutes = (it.sets || 1) * 2.5;
  else minutes = it.duration || 1;
  return m.met * wkg * (minutes / 60);
}
function renderPickList(cat) {
  const list = MOVES.filter(m => cat === 'all' || m.cat === cat);
  $('#movePickList').innerHTML = list.map(m => {
    const meta = CAT_META[m.cat];
    const added = selectedMoves.some(x => x.moveId === m.id);
    const locked = m.unlock > S.character.realmIndex;
    return `<button class="pick-move ${added ? 'added' : ''}" data-move="${m.id}" ${locked ? 'data-locked="1"' : ''}>
      <span class="pm-ico" style="background:${meta.color}">${meta.ico}</span>
      <span class="pm-info"><span class="pm-name">${m.name}</span><span class="pm-meta">${m.alias} · ${m.part} · MET ${m.met}</span></span>
      <span class="pm-add">${locked ? '锁' : (added ? '✓' : '+')}</span>
    </button>`;
  }).join('');
}
function defaultParams(m) {
  if (m.cat === 'strength') return { moveId: m.id, sets: 4, reps: 10, weight: 20, duration: 10 };
  if (m.cat === 'cardio') return { moveId: m.id, sets: 0, reps: 0, weight: 0, duration: 20 };
  if (m.cat === 'yoga') return { moveId: m.id, sets: 0, reps: 0, weight: 0, duration: 15 };
  return { moveId: m.id, sets: 0, reps: 0, weight: 0, duration: 10 };
}

/* ============================================================
   渲染：历练
   ============================================================ */
function taskPeriod(t) { return t.id.startsWith('w_') ? weekKey() : todayStr(); }
function taskClaimed(t) { return S.claimed[t.id] === taskPeriod(t); }
function renderQuest() {
  const d = new Date();
  $('#questDate').textContent = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  const renderList = (tasks, boxId) => {
    $(boxId).innerHTML = tasks.map(t => {
      const val = t.metric(), done = val >= t.target, claimed = taskClaimed(t);
      const pct = clamp(val / t.target * 100, 0, 100);
      const rew = `修为+${t.rew.cult} 灵石+${t.rew.stone}${t.rew.dao ? ' 道点+' + t.rew.dao : ''}`;
      let btn;
      if (claimed) btn = '<button class="task-claim claimed" disabled>已领取</button>';
      else if (done) btn = `<button class="task-claim" data-claim="${t.id}">领取</button>`;
      else btn = '<button class="task-claim" disabled>未达成</button>';
      return `<div class="task-item ${done ? 'done' : ''}">
        <div class="task-check">✓</div>
        <div class="task-body">
          <div class="task-name">${t.name}</div>
          <div class="task-meta">${t.desc} · ${Math.min(val, t.target)}/${t.target} ${t.unit}</div>
          <div class="task-prog"><div class="task-prog-fill" style="width:${pct}%"></div></div>
        </div>
        <div class="task-rew">${rew}</div>${btn}
      </div>`;
    }).join('');
  };
  renderList(DAILY_TASKS, '#dailyTaskList');
  renderList(WEEKLY_TASKS, '#weeklyTaskList');
  $('#achieveList').innerHTML = ACHIEVEMENTS.map(a => {
    const un = S.achievements.includes(a.id);
    return `<div class="achv ${un ? 'unlocked' : ''}"><div class="achv-ico">${a.ico}</div><div class="achv-name">${a.name}</div><div class="achv-desc">${a.desc}</div></div>`;
  }).join('');
}

/* ============================================================
   渲染：道途
   ============================================================ */
function renderPath() {
  const c = S.character, ri = c.realmIndex, st = realmStageIndex(c.cultivation, ri);
  const canBreak = ri < REALMS.length - 1 && c.cultivation >= REALMS[ri].need[3];
  $('#btRealm').textContent = `${REALMS[ri].name} · ${STAGES[st]}`;
  const btn = $('#btnBreakthrough');
  btn.disabled = !canBreak;
  if (ri >= REALMS.length - 1) $('#btHint').textContent = '已臻渡劫之境，道途圆满，飞升在望。';
  else if (canBreak) $('#btHint').textContent = `修为圆满！可发起突破试炼，冲击「${REALMS[ri + 1].name}」。`;
  else {
    const left = REALMS[ri].need[3] - c.cultivation;
    $('#btHint').textContent = `修为尚缺 ${left}，可突破还需 ${REALMS[ri].need[3]}。勤修不辍，自有水到渠成之日。`;
  }

  $('#realmPath').innerHTML = REALMS.map((r, i) => {
    const cls = i < ri ? 'passed' : (i === ri ? 'current' : '');
    const s = i < ri ? '圆满' : (i === ri ? STAGES[st] : '未至');
    return `<div class="rp-node ${cls}"><div class="rp-dot" style="${i > ri ? 'border-color:#8b95a6' : ''}">${i < ri ? '✓' : (i + 1)}</div><div class="rp-name">${r.name}</div><div class="rp-stage">${s}</div></div>`;
  }).join('');

  $('#daoPointsText').textContent = `可用道点 ${c.daoPoints}`;
  $('#attrList').innerHTML = ATTRS.map(a => `
    <div class="attr-row">
      <span class="attr-name">${a.name}</span>
      <span class="attr-bar"><span class="attr-bar-fill" style="width:${clamp(c.attrs[a.key] / 40 * 100, 0, 100)}%"></span></span>
      <span class="attr-num">${c.attrs[a.key]}</span>
      <button class="attr-add" data-attr="${a.key}" ${c.daoPoints <= 0 ? 'disabled' : ''} title="消耗 1 道点 +2">+</button>
    </div>`).join('');
  drawRadar();

  const needExp = expNeeded(c.level);
  const rows = [
    ['角色等级', `炼气 ${c.level} 层`],
    ['等级经验', `${c.exp} / ${needExp}`],
    ['战力评分', powerScore()],
    ['累计修为', S.stats.totalCulti],
    ['累计焚脂', Math.round(S.stats.totalKcal) + ' 千卡'],
    ['连续修炼', S.streak.count + ' 日（最佳 ' + S.streak.best + '）'],
    ['突破悟性', '+' + c.enlightenment + '%'],
    ['功行记录', S.records.length + ' 条'],
  ];
  $('#overviewList').innerHTML = rows.map(r => `<div class="ov-row"><span class="ov-key">${r[0]}</span><span class="ov-val">${r[1]}</span></div>`).join('');
}
function drawRadar() {
  const cv = $('#radarCanvas'); if (!cv) return;
  const ctx = cv.getContext('2d');
  const W = cv.width, H = cv.height, cx = W / 2, cy = H / 2 + 6, R = 100;
  ctx.clearRect(0, 0, W, H);
  const n = ATTRS.length;
  const pt = (i, r) => {
    const ang = -Math.PI / 2 + i * 2 * Math.PI / n;
    return [cx + Math.cos(ang) * r, cy + Math.sin(ang) * r];
  };
  // 网格
  for (let ring = 1; ring <= 4; ring++) {
    ctx.beginPath();
    for (let i = 0; i < n; i++) { const p = pt(i, R * ring / 4); i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); }
    ctx.closePath(); ctx.strokeStyle = 'rgba(43,43,43,.13)'; ctx.lineWidth = 1; ctx.stroke();
  }
  for (let i = 0; i < n; i++) {
    const p = pt(i, R);
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(p[0], p[1]);
    ctx.strokeStyle = 'rgba(43,43,43,.13)'; ctx.stroke();
  }
  // 数据
  const vals = ATTRS.map(a => clamp(S.character.attrs[a.key] / 40, 0.04, 1));
  ctx.beginPath();
  for (let i = 0; i < n; i++) { const p = pt(i, R * vals[i]); i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); }
  ctx.closePath();
  ctx.fillStyle = 'rgba(74,107,99,.25)'; ctx.fill();
  ctx.strokeStyle = '#4a6b63'; ctx.lineWidth = 2; ctx.stroke();
  for (let i = 0; i < n; i++) {
    const p = pt(i, R * vals[i]);
    ctx.beginPath(); ctx.arc(p[0], p[1], 3, 0, Math.PI * 2);
    ctx.fillStyle = '#a8322a'; ctx.fill();
    const lp = pt(i, R + 18);
    ctx.fillStyle = '#4a4741'; ctx.font = '13px "KaiTi","STKaiti",serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(ATTRS[i].name, lp[0], lp[1]);
  }
}

/* ============================================================
   渲染：功簿
   ============================================================ */
function renderLog() {
  const stats = [
    ['功行总数', S.records.length],
    ['累计焚脂', Math.round(S.stats.totalKcal) + ' kcal'],
    ['累计修为', S.stats.totalCulti],
    ['最佳连击', S.streak.best + ' 日'],
  ];
  $('#logStats').innerHTML = stats.map(s => `<div class="log-stat"><span class="ls-num">${s[1]}</span><span class="ls-label">${s[0]}</span></div>`).join('');
  renderCalendar();

  const recs = [...S.records].reverse();
  $('#recordList').innerHTML = recs.length ? recs.map(r => {
    const movesTxt = r.items.map(i => { const m = getMove(i.moveId); return m ? `${m.name}×${m.sets ? m.sets + '组' : m.duration + '分'}` : ''; }).join('、');
    return `<div class="rec-item">
      <div class="rec-top"><span class="rec-date">${r.date} ${r.time || ''} ${r.note ? '· ' + esc(r.note) : ''}</span><span class="rec-culti">+${r.cultivation} 修为</span></div>
      <div class="rec-moves">${movesTxt}</div>
      <div class="rec-foot"><span>焚脂 ${Math.round(r.totalKcal)} kcal · 时长 ${r.duration || 0} 分</span>
      <span><button class="rec-del" data-del="${r.id}">删除</button></span></div>
    </div>`;
  }).join('') : '<div class="empty-tip">尚无功行记录。完成一次修炼后，此处将留下你的足迹。</div>';

  const prEntries = Object.entries(S.prs);
  $('#prList').innerHTML = prEntries.length ? prEntries.map(([id, v]) => {
    const m = getMove(id); if (!m) return '';
    return `<div class="pr-item"><div class="pr-name">${m.name}</div><div class="pr-val">${v.value} ${m.cat === 'strength' ? 'kg' : '分钟'}</div></div>`;
  }).join('') : '<div class="empty-tip" style="grid-column:1/-1">暂无个人最佳，快去创造纪录。</div>';
}
function renderCalendar() {
  const y = calViewMonth.getFullYear(), mo = calViewMonth.getMonth();
  $('#calMonthLabel').textContent = `${y} 年 ${mo + 1} 月`;
  const first = new Date(y, mo, 1);
  const startWd = (first.getDay() + 6) % 7;
  const days = new Date(y, mo + 1, 0).getDate();
  let html = ['一','二','三','四','五','六','日'].map(w => `<div class="cal-weekday">${w}</div>`).join('');
  for (let i = 0; i < startWd; i++) html += '<div class="cal-cell empty"></div>';
  const today = todayStr();
  for (let d = 1; d <= days; d++) {
    const ds = `${y}-${String(mo+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
    const kcal = sum(recordsOn(ds), r => r.totalKcal);
    let lv = 0;
    if (kcal > 0) lv = 1; if (kcal >= 150) lv = 2; if (kcal >= 350) lv = 3; if (kcal >= 600) lv = 4;
    html += `<div class="cal-cell l${lv} ${ds === today ? 'today' : ''}" data-date="${ds}" title="${ds} · ${Math.round(kcal)} kcal">${d}</div>`;
  }
  $('#calendar').innerHTML = html;
}

/* ============================================================
   渲染：藏经阁
   ============================================================ */
function renderLib() {
  const cat = $('#libFilter .filter-btn.active').dataset.cat;
  const kw = ($('#libSearch').value || '').trim().toLowerCase();
  const list = MOVES.filter(m => (cat === 'all' || m.cat === cat) && (!kw || (m.name + m.alias + m.part + m.equip).toLowerCase().includes(kw)));
  $('#libGrid').innerHTML = list.map(m => {
    const meta = CAT_META[m.cat];
    const locked = m.unlock > S.character.realmIndex;
    return `<div class="lib-card ${locked ? 'lib-locked' : ''}">
      <div class="lib-top"><span class="lib-ico" style="background:${meta.color}">${meta.ico}</span>
        <div><div class="lib-name">${m.name} ${locked ? '<span class="lock-flag">锁·' + REALMS[m.unlock].name + '</span>' : ''}</div><div class="lib-alias">${m.alias} · ${meta.full}</div></div></div>
      <div class="lib-tags"><span class="lib-tag">部位 ${m.part}</span><span class="lib-tag">器械 ${m.equip}</span><span class="lib-tag">难度 ${m.diff}</span></div>
      <div class="lib-meta"><span>MET <b>${m.met}</b></span><span>修习所得 <b>${meta.attrs.map(k => ATTRS.find(a => a.key === k).name).join('/')}</b></span></div>
    </div>`;
  }).join('') || '<div class="empty-tip" style="grid-column:1/-1">未检索到相符功法。</div>';
}

function renderAll() {
  renderTop(); renderHome(); renderTrain(); renderQuest(); renderPath(); renderLog(); renderLib();
}

/* ============================================================
   弹窗与提示
   ============================================================ */
function openModal(html) {
  $('#modalBox').innerHTML = '<button class="modal-close" data-close="1">×</button>' + html;
  $('#modalLayer').classList.remove('hidden');
}
function closeModal() { $('#modalLayer').classList.add('hidden'); $('#modalBox').innerHTML = ''; }
let toastTimer = null;
function toast(msg, ms = 2200) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), ms);
}

/* ============================================================
   训练结算
   ============================================================ */
function finishTraining() {
  if (!selectedMoves.length) { toast('请先选择功法'); return; }
  const items = selectedMoves.map(it => {
    const m = getMove(it.moveId);
    return {
      moveId: it.moveId, name: m.name, cat: m.cat, met: m.met,
      sets: it.sets || 0, reps: it.reps || 0, weight: it.weight || 0,
      duration: m.cat === 'strength' ? (it.sets || 1) * 2.5 : (it.duration || 0),
      kcal: Math.round(moveKcal(m, it)),
    };
  });
  const totalKcal = sum(items, i => i.kcal);
  const totalVolume = sum(items, i => i.cat === 'strength' ? i.sets * i.reps * i.weight : 0);
  const duration = Math.round(sum(items, i => i.duration));

  // 基础功力
  const basePower = totalKcal * 0.12 + totalVolume * 0.02;
  // 连击系数
  const comboFactor = 1 + Math.min(S.streak.count, 30) * 0.01;
  // 滞气惩罚
  const stagPenalty = S.sedentary.stagnation > 80 ? (1 - 0.05 - (S.sedentary.stagnation - 80) * 0.005) : 1;
  // 暴击
  const r = Math.random();
  let critMult = 1, critLabel = '';
  if (r < 0.01) { critMult = 3; critLabel = '顿悟 · 三倍修为'; S.stats.critCount++; }
  else if (r < 0.06) { critMult = 1.5; critLabel = '顿悟 · 一倍半修为'; S.stats.critCount++; }

  const cultivation = Math.max(1, Math.round(basePower * comboFactor * stagPenalty * critMult));
  const expGain = Math.round(cultivation * 0.8);

  // 属性增长（按流派）
  const attrGains = {};
  items.forEach(it => {
    const meta = CAT_META[it.cat];
    meta.attrs.forEach(k => { attrGains[k] = (attrGains[k] || 0) + 1; });
  });
  const attrGainedList = [];
  Object.entries(attrGains).forEach(([k, times]) => {
    const gain = Math.max(1, Math.round(cultivation * 0.06 * times));
    S.character.attrs[k] += gain;
    attrGainedList.push(`${ATTRS.find(a => a.key === k).name}+${gain}`);
  });

  // 写入角色
  S.character.cultivation += cultivation;
  S.character.exp += expGain;
  S.stats.totalCulti += cultivation;
  S.stats.totalKcal += totalKcal;
  S.currency.stones += Math.round(totalKcal / 30) + 2;

  // 升级
  let leveled = 0;
  while (S.character.exp >= expNeeded(S.character.level)) {
    S.character.exp -= expNeeded(S.character.level);
    S.character.level++; S.character.daoPoints++; leveled++;
  }

  // 连击
  const today = todayStr();
  if (S.streak.lastDate !== today) {
    const gap = S.streak.lastDate ? daysBetween(S.streak.lastDate, today) : 999;
    S.streak.count = gap === 1 ? S.streak.count + 1 : 1;
    S.streak.lastDate = today;
    S.streak.best = Math.max(S.streak.best, S.streak.count);
  }

  // 记录
  const now = new Date();
  const rec = {
    id: 'r' + now.getTime() + Math.floor(Math.random() * 1000),
    date: today,
    time: `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`,
    items, totalKcal, cultivation, duration, note: '',
  };
  S.records.push(rec);

  // PR
  items.forEach(it => {
    const value = it.cat === 'strength' ? it.weight : it.duration;
    if (value > 0 && (!S.prs[it.moveId] || value > S.prs[it.moveId].value)) {
      S.prs[it.moveId] = { value, date: today };
    }
  });

  // 活动信号：训练后气滞清零一部分
  S.sedentary.lastActivityAt = Date.now();
  S.sedentary.stagnation = Math.max(0, S.sedentary.stagnation - 30);
  S.sedentary.reminded = false;

  // 成就检测
  checkAchievements();
  saveGame();
  selectedMoves = [];
  renderAll();

  // 结算弹窗
  openModal(`
    <div class="settle-hero">
      <div class="settle-seal">悟</div>
      <div class="settle-culti">+${cultivation}</div>
      <div class="settle-culti-label">本次所得修为</div>
      ${critLabel ? `<div class="settle-crit">${critLabel}</div>` : ''}
    </div>
    <div class="settle-rows">
      <div class="settle-row"><span>消耗热量</span><span>${totalKcal} kcal</span></div>
      <div class="settle-row"><span>训练容量</span><span>${Math.round(totalVolume)} kg</span></div>
      <div class="settle-row"><span>连击加成</span><span>×${comboFactor.toFixed(2)}</span></div>
      ${stagPenalty < 1 ? `<div class="settle-row"><span>气滞影响</span><span style="color:var(--cinnabar)">×${stagPenalty.toFixed(2)}</span></div>` : ''}
      <div class="settle-row"><span>获得灵石</span><span>◈ ${Math.round(totalKcal / 30) + 2}</span></div>
      <div class="settle-row"><span>等级经验</span><span>+${expGain}${leveled ? ` · 升至 ${S.character.level} 层（道点+${leveled}）` : ''}</span></div>
    </div>
    <div class="settle-attr">${attrGainedList.map(x => `<span>${x}</span>`).join('')}</div>
    <button class="ink-btn modal-action" data-close="1">收 功</button>
  `);
  playGainFx('#a8322a');
}

/* ============================================================
   任务领取 / 成就
   ============================================================ */
function claimTask(id) {
  const t = [...DAILY_TASKS, ...WEEKLY_TASKS].find(x => x.id === id);
  if (!t || taskClaimed(t)) return;
  if (t.metric() < t.target) { toast('功课尚未达成'); return; }
  S.claimed[t.id] = taskPeriod(t);
  S.character.cultivation += t.rew.cult;
  S.stats.totalCulti += t.rew.cult;
  S.currency.stones += t.rew.stone;
  if (t.rew.dao) S.character.daoPoints += t.rew.dao;
  checkAchievements(); saveGame(); renderAll();
  toast(`领取成功：修为+${t.rew.cult} 灵石+${t.rew.stone}${t.rew.dao ? ' 道点+' + t.rew.dao : ''}`);
}
function checkAchievements() {
  ACHIEVEMENTS.forEach(a => {
    if (!S.achievements.includes(a.id) && a.cond()) {
      S.achievements.push(a.id);
      setTimeout(() => toast(`🏅 解锁成就：${a.name}`), 900);
    }
  });
}

/* ============================================================
   境界突破
   ============================================================ */
function openBreakthroughTrial() {
  const c = S.character, ri = c.realmIndex;
  const rate = clamp(55 + c.attrs.gen * 0.5 + c.attrs.yuanQi * 0.3 + (100 - S.sedentary.stagnation) * 0.1 + c.enlightenment, 20, 95);
  openModal(`
    <div class="bt-trial">
      <h3 class="modal-title">突破试炼</h3>
      <p class="bt-trial-desc">修为已满，真元激荡。<br>长按「蓄力」凝聚全身之气，冲破桎梏，踏入「${REALMS[ri + 1].name}」。</p>
      <div class="bt-rate">预计成功率 ${Math.round(rate)}% · 悟性 +${c.enlightenment}%</div>
      <div class="bt-charge" id="btCharge" style="--charge:0%">
        <button class="bt-charge-btn" id="btChargeBtn">蓄力</button>
      </div>
      <p class="bt-trial-desc" style="font-size:11px;color:var(--ink-3)">失败不损修为，反增悟性（下次成功率 +5%）</p>
    </div>
  `);
  bindCharge(rate);
}
function bindCharge(rate) {
  const btn = $('#btChargeBtn'), ring = $('#btCharge');
  if (!btn) return;
  let charging = false, start = 0, raf = null, charge = 0;
  const tick = () => {
    if (!charging) return;
    charge = clamp((Date.now() - start) / 1500 * 100, 0, 100);
    ring.style.setProperty('--charge', charge + '%');
    btn.textContent = charge >= 100 ? '破！' : '蓄力…';
    if (charge >= 100) { charging = false; cancelAnimationFrame(raf); doBreakthrough(rate); return; }
    raf = requestAnimationFrame(tick);
  };
  const begin = (e) => { e.preventDefault(); if (charging) return; charging = true; start = Date.now(); raf = requestAnimationFrame(tick); };
  const end = () => {
    if (!charging) return;
    if (charge < 100) { charging = false; cancelAnimationFrame(raf); ring.style.setProperty('--charge', '0%'); btn.textContent = '蓄力'; charge = 0; toast('蓄力未满，真元溃散'); }
  };
  btn.addEventListener('pointerdown', begin);
  btn.addEventListener('pointerup', end);
  btn.addEventListener('pointerleave', end);
  btn.addEventListener('pointercancel', end);
}
function doBreakthrough(rate) {
  closeModal();
  const success = Math.random() * 100 < rate;
  if (!success) {
    S.character.enlightenment += 5;
    saveGame(); renderAll();
    toast('突破失败 · 真元溃散，悟性 +5%，修为未损', 3200);
    return;
  }
  const oldRealm = S.character.realmIndex;
  const newRealm = oldRealm + 1;
  S.character.realmIndex = newRealm;
  S.character.cultivation = 0;
  S.currency.stones += 50;
  S.character.daoPoints += 2;
  checkAchievements(); saveGame(); renderAll();
  playBreakthroughFx(REALMS[newRealm]);
}

/* ============================================================
   全屏特效
   ============================================================ */
function playGainFx(color) {
  const cv = $('#fxCanvas'); cv.classList.remove('hidden');
  const ctx = cv.getContext('2d');
  let W = cv.width = innerWidth, H = cv.height = innerHeight;
  const parts = Array.from({ length: 40 }, () => ({
    x: W / 2 + (Math.random() - .5) * 120, y: H / 2,
    vx: (Math.random() - .5) * 4, vy: -Math.random() * 5 - 1,
    r: Math.random() * 3 + 1, life: 1, color,
  }));
  let frame = 0;
  const tick = () => {
    ctx.clearRect(0, 0, W, H); frame++;
    parts.forEach(p => {
      p.x += p.vx; p.y += p.vy; p.vy += 0.06; p.life -= 0.012;
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
    });
    ctx.globalAlpha = 1;
    if (frame < 90) requestAnimationFrame(tick);
    else { ctx.clearRect(0, 0, W, H); cv.classList.add('hidden'); }
  };
  requestAnimationFrame(tick);
}
function playBreakthroughFx(realm) {
  const ov = $('#breakthroughOverlay');
  $('#btNewRealm').textContent = realm.name;
  $('#btUnlock').textContent = `解锁：${realm.unlock}`;
  ov.classList.remove('hidden');
  // 强制重启动画
  ov.querySelectorAll('*').forEach(el => { el.style.animation = 'none'; void el.offsetWidth; el.style.animation = ''; });

  const cv = $('#fxCanvas'); cv.classList.remove('hidden');
  const ctx = cv.getContext('2d');
  const W = cv.width = innerWidth, H = cv.height = innerHeight;
  const colors = ['#a8322a', '#d8a41a', '#f5e6c8', realm.color];
  const parts = Array.from({ length: 160 }, () => {
    const a = Math.random() * Math.PI * 2, sp = Math.random() * 9 + 2;
    return { x: W / 2, y: H / 2, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1, r: Math.random() * 4 + 1, life: 1, color: colors[Math.floor(Math.random() * colors.length)] };
  });
  let frame = 0;
  const tick = () => {
    ctx.clearRect(0, 0, W, H); frame++;
    parts.forEach(p => {
      p.x += p.vx; p.y += p.vy; p.vy += 0.04; p.vx *= 0.99; p.life -= 0.008;
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
    });
    ctx.globalAlpha = 1;
    if (frame < 210) requestAnimationFrame(tick);
    else { ctx.clearRect(0, 0, W, H); cv.classList.add('hidden'); }
  };
  requestAnimationFrame(tick);
  setTimeout(() => ov.classList.add('hidden'), 3600);
}

/* ============================================================
   久坐提醒
   ============================================================ */
function isQuietTime() {
  const s = S.settings;
  if (!s.quietOn) return false;
  const h = new Date().getHours();
  return s.quietStart > s.quietEnd ? (h >= s.quietStart || h < s.quietEnd) : (h >= s.quietStart && h < s.quietEnd);
}
function checkSedentary() {
  if (!S || !S.sedentary.enabled) return;
  const elapsed = Date.now() - S.sedentary.lastActivityAt;
  const intervalMs = S.sedentary.intervalMin * 60000;
  if (elapsed >= intervalMs && !S.sedentary.reminded && !isQuietTime()) {
    S.sedentary.reminded = true;
    S.sedentary.stagnation = clamp(S.sedentary.stagnation + 20, 0, 100);
    saveGame(); renderTop(); renderHome();
    openSedentaryModal();
  }
}
function openSedentaryModal() {
  openModal(`
    <div style="text-align:center">
      <span class="sed-icon">莲</span>
      <h3 class="modal-title">气 血 瘀 滞</h3>
      <p class="sed-qi">久坐伤身，气滞${S.sedentary.stagnation}% · ${qiDescription(S.sedentary.stagnation)}</p>
      <div class="gong-wrap">
        <div class="gong-circle">起身导引</div>
        <div class="gong-count" id="gongCount" style="display:none">5</div>
      </div>
      <p class="bt-trial-desc" style="margin-top:14px">起身活动片刻，伸展筋骨、转动颈肩，<br>令气血复畅，可获神识与灵石。</p>
      <button class="ink-btn modal-action" id="btnGong">运 功 · 疏 导 气 血</button>
      <button class="mini-btn modal-action" id="btnSnooze" style="margin-top:8px">稍后再说（5 分钟后）</button>
    </div>
  `);
  $('#btnGong').addEventListener('click', doQigong);
  $('#btnSnooze').addEventListener('click', () => {
    S.sedentary.lastActivityAt = Date.now() - (S.sedentary.intervalMin - 5) * 60000;
    S.sedentary.reminded = false;
    saveGame(); closeModal(); toast('五分钟后再提醒你');
  });
}
function doQigong() {
  const btn = $('#btnGong'), circle = $('.gong-circle'), count = $('#gongCount');
  if (!btn) return;
  btn.disabled = true; circle.style.display = 'none'; count.style.display = 'block';
  let n = 5;
  count.textContent = n;
  const timer = setInterval(() => {
    n--; count.textContent = n > 0 ? n : '成';
    if (n <= 0) {
      clearInterval(timer);
      S.sedentary.stagnation = 0;
      S.sedentary.lastActivityAt = Date.now();
      S.sedentary.reminded = false;
      S.sedentary.clearCount++;
      const wk = weekKey();
      S.sedentary.weekClear[wk] = (S.sedentary.weekClear[wk] || 0) + 1;
      S.character.attrs.shenShi += 2;
      S.character.attrs.yuanQi += 1;
      S.currency.stones += 2;
      checkAchievements(); saveGame(); renderAll(); closeModal();
      toast('气血复畅 · 神识+2 元气+1 灵石+2');
    }
  }, 700);
}
function previewSedentary() {
  S.sedentary.lastActivityAt = Date.now() - S.sedentary.intervalMin * 60000 - 1000;
  S.sedentary.reminded = false;
  saveGame();
  closeModal();
  checkSedentary();
}

/* ============================================================
   设置
   ============================================================ */
function openSettings() {
  const sed = S.sedentary, st = S.settings;
  openModal(`
    <h3 class="modal-title">设 置</h3>
    <p class="modal-sub">调和修行与日常</p>
    <div class="set-row">
      <div class="set-label">久坐提醒<small>到时提示起身导引</small></div>
      <button class="toggle ${sed.enabled ? 'on' : ''}" id="toggleSed"></button>
    </div>
    <div class="set-row">
      <div class="set-label">提醒间隔（分钟）<small>默认 45 分钟</small></div>
      <input id="setInterval" class="finput" type="number" min="1" max="180" value="${sed.intervalMin}" style="width:80px">
    </div>
    <div class="set-row">
      <div class="set-label">静默时段<small>夜间免打扰（22:00–07:00）</small></div>
      <button class="toggle ${st.quietOn ? 'on' : ''}" id="toggleQuiet"></button>
    </div>
    <button class="mini-btn modal-action" id="btnPreviewSed" style="margin-top:14px">预览久坐提醒</button>
    <button class="ink-btn modal-action" id="btnSaveSet" style="margin-top:8px">保 存</button>
  `);
  $('#toggleSed').addEventListener('click', e => { e.currentTarget.classList.toggle('on'); });
  $('#toggleQuiet').addEventListener('click', e => { e.currentTarget.classList.toggle('on'); });
  $('#btnPreviewSed').addEventListener('click', previewSedentary);
  $('#btnSaveSet').addEventListener('click', () => {
    sed.enabled = $('#toggleSed').classList.contains('on');
    st.quietOn = $('#toggleQuiet').classList.contains('on');
    const v = parseInt($('#setInterval').value, 10);
    if (v >= 1 && v <= 180) sed.intervalMin = v;
    sed.lastActivityAt = Date.now(); sed.reminded = false;
    saveGame(); closeModal(); renderAll(); toast('设置已保存');
  });
}

/* ============================================================
   视图切换
   ============================================================ */
function switchView(view) {
  if (!S) return;
  $$('.view').forEach(v => v.classList.toggle('active', v.id === 'view-' + view));
  $$('.tab').forEach(t => t.classList.toggle('active', t.dataset.view === view));
  window.scrollTo({ top: 0, behavior: 'smooth' });
  if (view === 'path') renderPath();
  if (view === 'log') renderLog();
  if (view === 'quest') renderQuest();
  if (view === 'lib') renderLib();
}

/* ============================================================
   事件绑定
   ============================================================ */
function bindCreate() {
  const segBind = (id, key) => {
    $$(`#${id} .seg-btn`).forEach(btn => btn.addEventListener('click', () => {
      $$(`#${id} .seg-btn`).forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
    }));
  };
  segBind('segGender'); segBind('segGoal'); segBind('segBody');

  $('#createForm').addEventListener('submit', e => {
    e.preventDefault();
    const name = $('#inpName').value.trim();
    const height = parseFloat($('#inpHeight').value);
    const weight = parseFloat($('#inpWeight').value);
    if (!name) { toast('请填写道号'); return; }
    if (!height || height < 120 || height > 230) { toast('请填写有效身高（120-230cm）'); return; }
    if (!weight || weight < 30 || weight > 200) { toast('请填写有效体重（30-200kg）'); return; }
    const profile = {
      name,
      gender: $('#segGender .active').dataset.val,
      height, weight,
      goal: $('#segGoal .active').dataset.val,
      body: $('#segBody .active').dataset.val,
    };
    S = newSave(profile);
    saveGame();
    $('#createScreen').classList.add('hidden');
    $('#app').classList.remove('hidden');
    renderAll();
    toast(`道友 ${name}，修行之路自此始`, 3000);
    playGainFx('#a8322a');
  });
}
function bindApp() {
  // Tab
  $$('.tab').forEach(t => t.addEventListener('click', () => switchView(t.dataset.view)));
  $$('[data-goto]').forEach(b => b.addEventListener('click', () => switchView(b.dataset.goto)));

  // 弹窗关闭
  $('#modalLayer').addEventListener('click', e => { if (e.target.dataset.close) closeModal(); });

  // 修炼：筛选
  $('#trainFilter').addEventListener('click', e => {
    const b = e.target.closest('.filter-btn'); if (!b) return;
    $$('#trainFilter .filter-btn').forEach(x => x.classList.remove('active'));
    b.classList.add('active'); renderPickList(b.dataset.cat);
  });
  $('#movePickList').addEventListener('click', e => {
    const b = e.target.closest('.pick-move'); if (!b) return;
    const m = getMove(b.dataset.move);
    if (m.unlock > S.character.realmIndex) { toast(`需抵达「${REALMS[m.unlock].name}」方可修习`); return; }
    const existing = selectedMoves.findIndex(x => x.moveId === m.id);
    if (existing >= 0) selectedMoves.splice(existing, 1);
    else selectedMoves.push(defaultParams(m));
    renderTrain();
  });
  $('#selectedMoves').addEventListener('click', e => {
    const rm = e.target.closest('[data-remove]'); if (!rm) return;
    selectedMoves.splice(parseInt(rm.dataset.remove, 10), 1); renderTrain();
  });
  $('#selectedMoves').addEventListener('change', e => {
    const inp = e.target.closest('[data-f]'); if (!inp) return;
    const idx = parseInt(inp.dataset.idx, 10), f = inp.dataset.f;
    let v = parseFloat(inp.value); if (isNaN(v) || v < 0) v = 0;
    selectedMoves[idx][f] = v; renderTrain();
  });
  $('#btnClearMoves').addEventListener('click', () => { selectedMoves = []; renderTrain(); });
  $('#btnFinishTrain').addEventListener('click', finishTraining);

  // 历练领取
  $('#dailyTaskList').addEventListener('click', e => { const b = e.target.closest('[data-claim]'); if (b) claimTask(b.dataset.claim); });
  $('#weeklyTaskList').addEventListener('click', e => { const b = e.target.closest('[data-claim]'); if (b) claimTask(b.dataset.claim); });

  // 道途
  $('#btnBreakthrough').addEventListener('click', () => { if (!$('#btnBreakthrough').disabled) openBreakthroughTrial(); });
  $('#attrList').addEventListener('click', e => {
    const b = e.target.closest('[data-attr]'); if (!b || S.character.daoPoints <= 0) return;
    S.character.attrs[b.dataset.attr] += 2;
    S.character.daoPoints--;
    saveGame(); renderPath(); renderTop(); toast(`参悟成功 · ${ATTRS.find(a => a.key === b.dataset.attr).name}+2`);
  });

  // 功簿
  $('#btnPrevMonth').addEventListener('click', () => { calViewMonth.setMonth(calViewMonth.getMonth() - 1); renderCalendar(); });
  $('#btnNextMonth').addEventListener('click', () => { calViewMonth.setMonth(calViewMonth.getMonth() + 1); renderCalendar(); });
  $('#recordList').addEventListener('click', e => {
    const b = e.target.closest('[data-del]'); if (!b) return;
    openModal(`<h3 class="modal-title">删除功行</h3><p class="modal-sub">此记录将永久删除，不可恢复。</p>
      <button class="ink-btn cinnabar modal-action" id="btnDelYes">确认删除</button>
      <button class="mini-btn modal-action" data-close="1" style="margin-top:8px">取消</button>`);
    $('#btnDelYes').addEventListener('click', () => {
      const id = b.dataset.del;
      const idx = S.records.findIndex(r => r.id === id);
      if (idx >= 0) {
        const rec = S.records[idx];
        S.stats.totalKcal = Math.max(0, S.stats.totalKcal - rec.totalKcal);
        S.stats.totalCulti = Math.max(0, S.stats.totalCulti - rec.cultivation);
        S.records.splice(idx, 1);
        saveGame(); renderAll(); closeModal(); toast('功行已删除');
      }
    });
  });
  $('#btnExport').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `淬体证道-${S.profile.name}-${todayStr()}.json`;
    a.click(); URL.revokeObjectURL(a.href);
    toast('存档已导出');
  });
  $('#btnReset').addEventListener('click', () => {
    openModal(`<h3 class="modal-title">重修大道</h3><p class="modal-sub">这将清空所有修行进度、角色与记录，且不可恢复。<br>三思而后行。</p>
      <button class="ink-btn cinnabar modal-action" id="btnResetYes">确认重修</button>
      <button class="mini-btn modal-action" data-close="1" style="margin-top:8px">我再想想</button>`);
    $('#btnResetYes').addEventListener('click', () => {
      localStorage.removeItem(SAVE_KEY);
      location.reload();
    });
  });

  // 藏经阁
  $('#libFilter').addEventListener('click', e => {
    const b = e.target.closest('.filter-btn'); if (!b) return;
    $$('#libFilter .filter-btn').forEach(x => x.classList.remove('active'));
    b.classList.add('active'); renderLib();
  });
  $('#libSearch').addEventListener('input', renderLib);

  // 顶栏
  $('#btnSedentary').addEventListener('click', () => {
    if (S.sedentary.reminded || S.sedentary.stagnation > 0) openSedentaryModal();
    else toast('气机通畅，暂无需运功。若久坐可点此导引。');
  });
  $('#btnSettings').addEventListener('click', openSettings);

  // 全局活动信号
  ['pointerdown', 'keydown'].forEach(ev => document.addEventListener(ev, () => {
    if (S) { S.sedentary.lastActivityAt = Date.now(); }
  }, { passive: true }));

  // 页面可见时检查久坐
  document.addEventListener('visibilitychange', () => { if (!document.hidden) checkSedentary(); });
}

/* ============================================================
   初始化
   ============================================================ */
function init() {
  bindCreate(); bindApp();
  S = loadSave();
  if (S) {
    $('#createScreen').classList.add('hidden');
    $('#app').classList.remove('hidden');
    renderAll();
  } else {
    $('#createScreen').classList.remove('hidden');
    $('#app').classList.add('hidden');
  }
  // 跨天重置提醒标记
  setInterval(() => { if (S) { checkSedentary(); } }, 5000);
  checkSedentary();
}
document.addEventListener('DOMContentLoaded', init);

/* 暴露只读状态与函数引用，便于自动化测试 */
window.__game = {
  get state() { return S; },
  get selected() { return selectedMoves; },
  REALMS, ATTRS, MOVES,
  saveGame, renderAll, doBreakthrough, previewSedentary, openSedentaryModal,
};


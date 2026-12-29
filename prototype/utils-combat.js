// v901 模組化第5段：狀態/弱點/Boss階段/資源標籤工具（自 home.js 拆出，行為不變）
const STATUS_DEFS = {
  poison: { label: '中毒', icon: '☠', kind: 'dot', dotPct: 0.025, powerScale: 0.12, className: 'status-poison' },
  burn: { label: '灼燒', icon: '🔥', kind: 'dot', dotPct: 0.035, powerScale: 0.12, className: 'status-burn' },
  weaken: { label: '弱化', icon: '🗡', kind: 'debuff', damageTakenMult: 1.15, defMult: 0.85, className: 'status-weaken' },
  slow: { label: '緩速', icon: '💧', kind: 'debuff', spRegenMult: 0.55, className: 'status-slow' },
  stun: { label: '暈眩', icon: '💫', kind: 'control', skipTurn: true, className: 'status-stun' }
};
const STATUS_HINTS = {
  poison: '持續毒素傷害',
  burn: '持續灼燒傷害',
  weaken: '受到傷害提升、防禦下降',
  slow: 'SP 回復減半',
  stun: '跳过行動'
};
const BOSS_PHASE_HINT = 'Boss 階段：HP ≤70% 進入 P2（減傷 9%、攻擊 +8%、攻速 +12%）；HP ≤40% 進入 P3（減傷 18%、攻擊 +20%、攻速 +25%）。';

const RESOURCE_LABELS = {
  food: '食物', wood: '木材', stone: '石頭', iron: '鐵礦', leather: '皮革',
  dust: '魔力粉塵', essence: '結晶', coin: '金幣', ore: '強化礦石',
  shard: '卡片碎片', scrap: '裝備碎片', plank: '精製木材', stoneblock: '砌石', godmetal: '神色金屬' // v1218 傳說以上精煉材料
};
// v848：13 顆資源 chip 原本自動換行成 5+4+3+1，最後一顆「砌石」孤零零一行，
// 而且生產資源與素材混在一起看不出分類。改成三組橫排（生產／素材／建材）＋通貨。
const RESOURCE_GROUPS = [
  { key: 'produce', label: '生產', ids: ['food', 'wood', 'stone', 'iron', 'leather'] },
  { key: 'material', label: '素材', ids: ['dust', 'essence', 'ore', 'shard', 'scrap', 'godmetal'] },
  { key: 'build', label: '建材', ids: ['plank', 'stoneblock'] }
];
const POTION_DEFS = {
  hp: { name: '紅色體力藥水', icon: '紅', heal: 18 },
  sp: { name: '藍色魔力藥水', icon: '藍', restore: 30 }
};
const RESOURCE_ICONS = {
  food: '食', wood: '木', stone: '石', iron: '鐵', leather: '皮',
  dust: '塵', essence: '精', coin: '金', ore: '礦',
  shard: '片', scrap: '廢', plank: '板', stoneblock: '磚', godmetal: '神'
};
const ATTACK_TYPE_LABELS = {
  physical: '物理', pierce: '穿刺', fire: '火焰', holy: '神聖', poison: '毒素',
  ice: '冰霜', wind: '風', lightning: '雷電', water: '水流', dark: '暗影'
};
function weaknessLabelText(weakness) {
  if (!Array.isArray(weakness)) return '';
  return weakness.map(w => ATTACK_TYPE_LABELS[w] || w).join('／');
}
function exploitsWeakness(attacker, target) {
  return Array.isArray(target?.weakness) && target.weakness.includes(attacker?.attackType);
}
function attackTypeLabel(type) {
  return ATTACK_TYPE_LABELS[type] || type || '物理';
}

function normalizeStatuses(unit) {
  if (!unit) return [];
  if (!Array.isArray(unit.statuses)) unit.statuses = [];
  unit.statuses = unit.statuses.filter(status =>
    status && STATUS_DEFS[status.type] && Number.isInteger(status.turns) && status.turns > 0
  ).map(status => ({
    type: status.type,
    turns: Math.min(4, Math.max(1, status.turns)),
    power: Number.isFinite(Number(status.power)) ? Number(status.power) : 0
  }));
  return unit.statuses;
}

function applyCombatStatus(target, type, turns = 2, power = 0) {
  if (!target || !STATUS_DEFS[type]) return;
  normalizeStatuses(target);
  const existing = target.statuses.find(status => status.type === type);
  const nextTurns = Math.min(4, Math.max(1, Number(turns) || 2));
  const nextPower = Number(power) || 0;
  if (existing) {
    existing.turns = Math.max(existing.turns, nextTurns);
    existing.power = Math.max(existing.power || 0, nextPower);
  } else {
    target.statuses.push({ type, turns: nextTurns, power: nextPower });
  }
}

function statusList(unit) {
  return normalizeStatuses(unit).map(status => ({ ...status, def: STATUS_DEFS[status.type] }));
}

function statusTypeForAttack(attackType) {
  if (attackType === 'poison') return 'poison';
  if (attackType === 'fire') return 'burn';
  if (attackType === 'dark') return 'weaken';
  if (attackType === 'ice' || attackType === 'water') return 'slow';
  return null;
}

function applyAttackStatus(attacker, target) {
  const type = statusTypeForAttack(attacker?.attackType);
  if (type) {
    applyCombatStatus(target, type, 2, attacker?.atk || attacker?.power || 0);
    state.stats.statusApplied = (state.stats.statusApplied || 0) + 1;
  }
}

function statusDamageTakenMult(unit) {
  return statusList(unit).reduce((mult, status) => mult * (status.def.damageTakenMult || 1), 1);
}

function statusDefMult(unit) {
  return statusList(unit).reduce((mult, status) => mult * (status.def.defMult || 1), 1);
}

function statusSpRegenMult(unit) {
  return statusList(unit).reduce((mult, status) => mult * (status.def.spRegenMult || 1), 1);
}

function statusSkipsTurn(unit) {
  return statusList(unit).some(status => status.def.skipTurn);
}

function tickUnitStatuses(unit) {
  const tick = { damage: 0, statuses: [] };
  if (!unit || unit.dead || unit.hp <= 0) return tick;
  const statuses = normalizeStatuses(unit);
  statuses.forEach(status => {
    const def = STATUS_DEFS[status.type];
    if (def.kind === 'dot') {
      const damage = Math.max(2, Math.round((unit.maxHp || unit.hp || 1) * def.dotPct + status.power * def.powerScale));
      unit.hp = Math.max(0, unit.hp - damage);
      status.turns -= 1;
      tick.damage += damage;
      tick.statuses.push(status.type);
      unit.lastDamage = damage;
      unit.lastStatus = status.type;
      unit.lastCrit = false;
    } else {
      status.turns -= 1;
    }
  });
  unit.statuses = statuses.filter(status => status.turns > 0);
  if (unit.hp <= 0) {
    unit.hp = 0;
    unit.dead = true;
  }
  return tick;
}

function statusBubbles(unit) {
  return statusList(unit).map(status =>
    `<span class="skill-bubble status ${status.def.className}">${status.def.icon} ${status.def.label} ${status.turns}</span>`
  ).join('');
}

const BOSS_PHASE_THRESHOLDS = [0.7, 0.4];

function bossPhaseIndex(enemy) {
  if (!enemy?.boss) return 1;
  const pct = Number.isFinite(Number(enemy.maxHp)) && enemy.maxHp > 0 ? enemy.hp / enemy.maxHp : 1;
  if (pct <= BOSS_PHASE_THRESHOLDS[1]) return 3;
  if (pct <= BOSS_PHASE_THRESHOLDS[0]) return 2;
  return 1;
}

function bossPhaseReduction(enemy) {
  const phase = bossPhaseIndex(enemy);
  return phase === 3 ? 0.18 : phase === 2 ? 0.09 : 0;
}

function bossPhaseAttackMult(enemy) {
  const phase = bossPhaseIndex(enemy);
  return phase === 3 ? 1.2 : phase === 2 ? 1.08 : 1;
}

function bossPhaseSpeedMult(enemy) {
  const phase = bossPhaseIndex(enemy);
  return phase === 3 ? 1.25 : phase === 2 ? 1.12 : 1;
}

function incomingDamageTakenMult(target) {
  return statusDamageTakenMult(target) * (1 - bossPhaseReduction(target));
}

function bossPhaseSnapshot(enemy) {
  const phase = bossPhaseIndex(enemy);
  return {
    phase,
    phaseCount: enemy?.boss ? 3 : 1,
    enraged: phase >= 2,
    phaseText: phase === 3 ? '滅壓階段' : phase === 2 ? '狂暴階段' : '鎮壓階段'
  };
}

function finalGuardianText(hero) {
  const draft = Boolean(hero.jobBase?.draft || hero.draft);
  if (draft || (hero.type !== 'final' && hero.jobBase?.type !== 'final')) return '';
  return hero.assignment === 'defense'
    ? '守城強化：生命 +15%、防禦 +25%，稀有數值生效'
    : '大世界或休息：守城強化與稀有數值加成暫停，以一般同伴狀態運作';
}


// 答题战斗引擎（纯函数，可测试）——回合制：玩家答题（答对造成伤害、答错受反噬），怪物释放技能。
// 状态效果（灼烧/中毒/流血/眩晕/虚弱/护盾）在回合内结算。
// 设计为纯数据 + 纯函数，不依赖 Vue / localStorage，便于单元测试与复用（爬塔 / 副本共用）。
import { MONSTER_SKILLS, STATUS_EFFECTS } from './skills.js'

// 创建一场战斗
export function createBattle(monster, { atk, hp, spirit = 100, def = 0 }) {
  return {
    monster: {
      ...monster,
      hp: monster.hp,
      maxHp: monster.hp,
      statuses: []
    },
    player: {
      hp, maxHp: hp, atk, spirit, def, statuses: []
    },
    turn: 1,
    log: [],
    over: false,
    victory: false
  }
}

function pushLog(battle, text) {
  battle.log.push(`【第${battle.turn}回合】${text}`)
}

// 目标是否被眩晕（跳过本回合）
function isStunned(target) {
  return target.statuses.some((s) => s.key === 'stun')
}

// 目标的虚弱系数（多个虚弱叠加，最多减半）
function weakenFactor(target) {
  let f = 0
  for (const s of target.statuses) {
    if (s.key === 'weaken') f += STATUS_EFFECTS.weaken.atkReduce
  }
  return Math.max(0.5, 1 - f)
}

// 目标的护盾吸收量
function shieldAmount(target) {
  let total = 0
  for (const s of target.statuses) {
    if (s.key === 'shield') total += STATUS_EFFECTS.shield.blockAmount
  }
  return total
}

// 对目标造成伤害（护盾先吸收，伤害至少 0）
function dealDamage(target, amount, battle) {
  const shield = shieldAmount(target)
  if (shield > 0) {
    const absorbed = Math.min(shield, amount)
    amount -= absorbed
    if (battle) pushLog(battle, `护盾吸收了 ${absorbed} 点伤害`)
  }
  target.hp = Math.max(0, target.hp - Math.max(0, amount))
  return amount
}

// 施加状态效果
export function applyStatus(target, key, battle) {
  const def = STATUS_EFFECTS[key]
  if (!def) return target
  target.statuses.push({ key, name: def.name, turns: def.turns })
  if (battle) {
    const who = target === battle.player ? '你' : target.name
    pushLog(battle, `${who}陷入「${def.name}」`)
  }
  return target
}

// 玩家答题行动：答对造成知识伤害（受连击倍率与虚弱影响），答错受怪物反噬
export function playerAnswer(battle, correct, combo = 0) {
  if (battle.over) return battle
  const p = battle.player
  const m = battle.monster

  if (correct) {
    const comboMult = combo >= 5 ? 1.5 : combo >= 3 ? 1.2 : 1
    const atk = Math.round(p.atk * weakenFactor(p) * comboMult)
    const dmg = Math.max(1, atk - m.def)
    dealDamage(m, dmg, battle)
    pushLog(battle, `你答对了，知识冲击造成 ${dmg} 点伤害`)
  } else {
    const dmg = Math.max(1, Math.round(m.atk * weakenFactor(m)) - p.def)
    dealDamage(p, dmg, battle)
    pushLog(battle, `你答错了，受到 ${dmg} 点反噬`)
  }
  return battle
}

// 怪物行动：释放技能或普攻（可指定技能，便于测试）
export function monsterAct(battle, skillId = null) {
  if (battle.over || battle.monster.hp <= 0) return battle
  const m = battle.monster
  const p = battle.player

  // 被眩晕则跳过本回合
  if (isStunned(m)) {
    pushLog(battle, `${m.name} 被眩晕，无法行动`)
    return battle
  }

  const id = skillId || (m.skills && m.skills.length ? m.skills[Math.floor(Math.random() * m.skills.length)] : null)
  const skill = id ? MONSTER_SKILLS[id] : null
  const mult = skill ? skill.atkMult : 1
  const dmg = Math.max(1, Math.round(m.atk * weakenFactor(m) * mult) - p.def)
  dealDamage(p, dmg, battle)
  pushLog(battle, skill ? `${m.name} 使用「${skill.name}」造成 ${dmg} 点伤害` : `${m.name} 造成 ${dmg} 点伤害`)

  if (skill && skill.effect) applyStatus(p, skill.effect, battle)
  if (skill && skill.selfHeal) {
    m.hp = Math.min(m.maxHp, m.hp + skill.selfHeal)
    pushLog(battle, `${m.name} 恢复了 ${skill.selfHeal} 点生命`)
  }
  if (skill && skill.selfBuff) {
    m.statuses.push({ key: 'selfBuff', name: '狂暴', turns: 2, buff: skill.selfBuff })
  }
  return battle
}

// 结算状态效果（目标回合开始时触发持续伤害，然后递减回合数）
export function tickStatuses(target, battle) {
  for (const s of target.statuses) {
    const def = STATUS_EFFECTS[s.key]
    if (def && def.perTurn > 0) {
      const dmg = Math.min(target.hp, def.perTurn)
      target.hp -= dmg
      if (battle) pushLog(battle, `「${s.name}」持续伤害 ${dmg} 点`)
    }
    s.turns -= 1
  }
  target.statuses = target.statuses.filter((s) => s.turns > 0)
  return target
}

// 判定胜负
export function resolve(battle) {
  if (battle.monster.hp <= 0) {
    battle.over = true
    battle.victory = true
  } else if (battle.player.hp <= 0) {
    battle.over = true
    battle.victory = false
  }
  return battle
}

// 完整回合：玩家答题 → 玩家状态结算 → 怪物行动 → 怪物状态结算 → 判定胜负
export function fullTurn(battle, correct, combo = 0, skillId = null) {
  if (battle.over) return battle
  playerAnswer(battle, correct, combo)
  resolve(battle)
  if (battle.over) return battle

  tickStatuses(battle.player, battle)
  resolve(battle)
  if (battle.over) return battle

  monsterAct(battle, skillId)
  resolve(battle)
  if (battle.over) return battle

  tickStatuses(battle.monster, battle)
  resolve(battle)

  battle.turn += 1
  return battle
}

// 计算战斗奖励（怪物掉落 + 金币）
export function battleRewards(monster, rng = Math.random) {
  const drops = []
  for (const d of monster.drops || []) {
    if (rng() < (d.chance || 0)) drops.push({ name: d.name, qty: d.qty || 1 })
  }
  return { drops, coins: monster.coins || 0 }
}

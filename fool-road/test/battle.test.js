import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import {
  createBattle, playerAnswer, monsterAct, applyStatus,
  tickStatuses, resolve, fullTurn, battleRewards
} from '../src/data/battle.js'
import { monsterById } from '../src/data/monsters.js'
import { buildTower, towerFloor, floorReward } from '../src/data/tower.js'

const demoMonster = {
  id: 'demo', name: '测试怪物', title: '', desc: '',
  chapter: 'chapter1', region: '', seq: 9,
  hp: 100, atk: 10, def: 2,
  skills: ['gear_slash'],
  drops: [{ name: '星水晶', qty: 1, chance: 1.0 }],
  coins: 50
}

const player = { atk: 20, hp: 100, spirit: 100, def: 1 }

describe('战斗创建与基本行动', () => {
  test('createBattle 初始化怪物与玩家状态', () => {
    const b = createBattle(demoMonster, player)
    assert.equal(b.monster.hp, 100)
    assert.equal(b.monster.maxHp, 100)
    assert.equal(b.player.hp, 100)
    assert.equal(b.over, false)
  })

  test('答对造成伤害（攻击力 - 防御，至少 1）', () => {
    const b = createBattle(demoMonster, player)
    playerAnswer(b, true, 0)
    assert.equal(b.monster.hp, 82) // 100 - (20 - 2)
  })

  test('答错受反噬', () => {
    const b = createBattle(demoMonster, player)
    playerAnswer(b, false, 0)
    assert.equal(b.player.hp, 91) // 100 - (10 - 1)
  })

  test('连击提升伤害倍率', () => {
    const b = createBattle(demoMonster, player)
    playerAnswer(b, true, 3) // 3 连击 ×1.2
    assert.equal(b.monster.hp, 100 - (Math.round(20 * 1.2) - 2)) // 100 - 22
  })

  test('怪物行动造成伤害', () => {
    const b = createBattle(demoMonster, player)
    monsterAct(b, 'gear_slash')
    assert.ok(b.player.hp < 100)
  })
})

describe('状态效果', () => {
  test('灼烧每回合持续掉血', () => {
    const b = createBattle(demoMonster, player)
    applyStatus(b.monster, 'burn', b)
    tickStatuses(b.monster, b)
    assert.equal(b.monster.hp, 97) // 100 - 3（灼烧）
  })

  test('眩晕使怪物跳过回合', () => {
    const b = createBattle(demoMonster, player)
    const before = b.player.hp
    applyStatus(b.monster, 'stun', b)
    monsterAct(b, 'gear_slash')
    assert.equal(b.player.hp, before) // 被眩晕，未行动
  })

  test('虚弱降低攻击伤害', () => {
    const b = createBattle(demoMonster, player)
    applyStatus(b.monster, 'weaken', b)
    monsterAct(b, 'gear_slash')
    // 虚弱 30%：atk 10 → 7，伤害 = 7 - 1 = 6
    assert.equal(b.player.hp, 100 - 6)
  })
})

describe('胜负判定', () => {
  test('怪物血量归零 → 胜利', () => {
    const b = createBattle(demoMonster, player)
    b.monster.hp = 0
    resolve(b)
    assert.equal(b.over, true)
    assert.equal(b.victory, true)
  })

  test('玩家血量归零 → 失败', () => {
    const b = createBattle(demoMonster, player)
    b.player.hp = 0
    resolve(b)
    assert.equal(b.over, true)
    assert.equal(b.victory, false)
  })

  test('fullTurn 完整执行回合', () => {
    const b = createBattle(demoMonster, player)
    fullTurn(b, true, 0, 'gear_slash')
    assert.equal(b.turn, 2)
    assert.ok(b.log.length >= 2)
  })
})

describe('战斗奖励', () => {
  test('battleRewards 按概率掉落', () => {
    const r = battleRewards(demoMonster, () => 0.5) // 概率 1.0 的掉落必掉
    assert.deepEqual(r.drops, [{ name: '星水晶', qty: 1 }])
    assert.equal(r.coins, 50)
  })
})

describe('爬塔配置', () => {
  test('buildTower 按难度递增', () => {
    const tower = buildTower()
    assert.ok(tower.length >= 30)
    // 第一层最弱（序列 9），最后一层最强（序列 0）
    assert.equal(tower[0].monster.seq, 9)
    assert.equal(tower[tower.length - 1].monster.seq, 0)
  })

  test('towerFloor 精确查找', () => {
    assert.equal(towerFloor(1).floor, 1)
    assert.equal(towerFloor(999), null)
  })

  test('floorReward 随层数提升', () => {
    const f1 = floorReward(1)
    const f30 = floorReward(30)
    assert.ok(f30.coins > f1.coins)
  })

  test('monsterById 查找真实怪物', () => {
    const m = monsterById('clockwork_golem')
    assert.equal(m.name, '发条傀儡')
    assert.ok(m.hp > 0)
  })
})

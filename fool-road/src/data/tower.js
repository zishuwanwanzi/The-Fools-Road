// 爬塔（无尽试炼）配置——按怪物难度递增排列，每一层一只怪物。
// 玩家从第 1 层开始挑战，通关进入下一层；层数越高，怪物越强、奖励越丰厚。
import { monsters } from './monsters.js'

// 按难度排序：序列数字越小越强（9→0），同序列按血量递增
function sortByDifficulty(list) {
  return [...list].sort((a, b) => {
    if (a.seq !== b.seq) return b.seq - a.seq
    return a.hp - b.hp
  })
}

// 构建爬塔楼层
export function buildTower() {
  const sorted = sortByDifficulty(monsters)
  return sorted.map((m, i) => ({
    floor: i + 1,
    monsterId: m.id,
    monster: m,
    // 每 5 层奖励提升 20%
    rewardMult: 1 + Math.floor(i / 5) * 0.2
  }))
}

// 获取指定层
export function towerFloor(floor) {
  const tower = buildTower()
  return tower.find((f) => f.floor === floor) || null
}

// 计算某层的实际奖励（金币 × 倍率）
export function floorReward(floor) {
  const f = towerFloor(floor)
  if (!f) return { coins: 0, drops: [] }
  return { coins: Math.round(f.monster.coins * f.rewardMult), drops: f.monster.drops || [] }
}

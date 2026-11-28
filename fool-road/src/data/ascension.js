// 物品分发与晋升材料校验 · 数据层
// 核心约束：掉落材料 = 该职业该序列晋升所需材料，直接引用《八职业晋升路径与材料全表》，
// 不手写第二份，避免掉落的魔药/材料与晋升校验不一致。
import { pathways, rarityOf } from './compendium'

// 清理「（游戏补全…）」等标注，保留材料本体
const FILLED_TAG = /[（(][^（）()]*游戏补全[^（）()]*[）)]/g

// 拆分材料文本：先清理标注，再按中文顿号切分
function splitMaterials(text) {
  if (!text) return []
  return String(text)
    .replace(FILLED_TAG, '')
    .split('、')
    .map((s) => s.trim())
    .filter(Boolean)
}

// 晋升套装：ascensionSets[职业][序列] = { career, seq, potion, main[], aux[], ritual }
export const ascensionSets = {}

for (const p of pathways) {
  const bySeq = {}
  for (const s of p.sequences) {
    bySeq[s.seq] = {
      career: p.career,
      seq: s.seq,
      name: s.potion, // 序列名（如「小丑」），不含「魔药」后缀
      potion: `${s.potion}魔药`,
      main: splitMaterials(s.main),
      aux: splitMaterials(s.aux),
      ritual: s.ritual,
    }
  }
  ascensionSets[p.career] = bySeq
}

export function getAscensionSet(career, seq) {
  return (ascensionSets[career] && ascensionSets[career][seq]) || null
}

// 晋升所需材料名称清单：魔药 + 主材料 + 辅助材料（顺序固定）
export function requiredMaterials(career, seq) {
  const set = getAscensionSet(career, seq)
  if (!set) return []
  return [set.potion, ...set.main, ...set.aux]
}

// 全部职业全部序列的晋升材料名（去重），用于生成干扰项
export function allMaterialNames() {
  const names = new Set()
  for (const career of Object.keys(ascensionSets)) {
    for (const seq of Object.keys(ascensionSets[career])) {
      const set = ascensionSets[career][seq]
      names.add(set.potion)
      set.main.forEach((m) => names.add(m))
      set.aux.forEach((m) => names.add(m))
    }
  }
  return [...names]
}

// 生成 n 个干扰材料名：来自其他职业/序列，且非本次晋升所需、不与背包已有材料重复
export function getDistractors(career, seq, n = 4, extraExclude = []) {
  const set = getAscensionSet(career, seq)
  const exclude = new Set([...(set ? [set.potion, ...set.main, ...set.aux] : []), ...extraExclude])
  const pool = allMaterialNames().filter((name) => !exclude.has(name))
  // Fisher–Yates 洗牌后取前 n 个
  const arr = [...pool]
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr.slice(0, n)
}

// 章节封印物掉落（第一~七章，各一件；第八章剧情内晋升，不发套装）
export const chapterArtifacts = {
  chapter1: { name: '阿勒苏霍德之笔残影', no: '0-08 复刻 · 低阶版', rarity: '传说', effect: '书写既成事实，代价是遗忘写下的一切。' },
  chapter2: { name: '安提哥努斯家族的木偶', no: '2-049', rarity: '史诗', effect: '木偶替身替你承受一次致命反噬。' },
  chapter3: { name: '海神权杖碎片', no: '海神权杖残片', rarity: '史诗', effect: '唤起海雾，短暂遮蔽命运的窥探。' },
  chapter4: { name: '恶魔油画', no: '门途径秘法师特性', rarity: '史诗', effect: '将一件物品封入画中，代价是梦境失真。' },
  chapter5: { name: '荣耀冠冕碎片', no: '荣耀冠冕残片', rarity: '传说', effect: '短暂压制失控，代价是傲慢的念头滋长。' },
  chapter6: { name: '大地的恩赐残片', no: '大地恩赐残片', rarity: '史诗', effect: '催生一片丰饶之地，地底埋着细碎低语。' },
  chapter7: { name: '诡秘侍者遗物', no: '序列1遗物', rarity: '传说', effect: '一丝序列1的气息，靠近它的人听见历史的回声。' },
}

// 构建某章通关的掉落物品清单（材料直接取自全表，不手写）
export function buildLoot(career, seq, chapterId) {
  const set = getAscensionSet(career, seq)
  const items = []
  if (set) {
    items.push({
      name: set.potion,
      type: 'potion',
      role: 'potion',
      career,
      seq,
      rarity: rarityOf(seq).name,
      use: `${career}途径 · 序列${seq}晋升魔药`,
      desc: `服下并完成仪式，可尝试晋升序列${seq}「${set.potion.replace('魔药', '')}」。`,
    })
    set.main.forEach((m) => {
      items.push({
        name: m,
        type: 'material',
        role: 'main',
        career,
        seq,
        rarity: '普通',
        use: `${career}途径 · 序列${seq}主材料`,
        desc: '',
      })
    })
    set.aux.forEach((m) => {
      items.push({
        name: m,
        type: 'material',
        role: 'aux',
        career,
        seq,
        rarity: '普通',
        use: `${career}途径 · 序列${seq}辅助材料`,
        desc: '',
      })
    })
  }
  const art = chapterArtifacts[chapterId]
  if (art) {
    items.push({
      name: art.name,
      no: art.no,
      type: 'artifact',
      role: null,
      career: null,
      seq: null,
      rarity: art.rarity,
      use: art.no,
      desc: art.effect,
    })
  }
  return items
}

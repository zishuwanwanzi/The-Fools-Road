// 玩家能力雷达图 · 纯函数计算模块（可单测）
// 文档：《玩家能力雷达图功能设计文档》

// ========== 维度定义 ==========

// 八学科（轴序固定，与雷达图渲染顺序一致）
export const SUBJECTS = [
  { key: 'algorithm', name: '算法设计', profession: '占卜家' },
  { key: 'dataStructure', name: '数据结构', profession: '通识者' },
  { key: 'os', name: '操作系统', profession: '仲裁人' },
  { key: 'computerOrg', name: '组成原理', profession: '学徒' },
  { key: 'advMath', name: '高等数学', profession: '窥秘人' },
  { key: 'linearAlgebra', name: '线性代数', profession: '观众' },
  { key: 'probability', name: '概率论', profession: '怪物' },
  { key: 'statistics', name: '数理统计', profession: '阅读者' }
]

// 角色六维（轴序固定）
export const ATTRIBUTES = [
  { key: 'spirituality', name: '灵性', en: 'Spirituality' },
  { key: 'insight', name: '洞察', en: 'Insight' },
  { key: 'will', name: '意志', en: 'Will' },
  { key: 'charisma', name: '魅力', en: 'Charisma' },
  { key: 'resistance', name: '抗污染', en: 'Resistance' },
  { key: 'acting', name: '扮演', en: 'Acting' }
]

// ========== 映射表 ==========

// 职业 → 本命学科 key
const PROFESSION_SUBJECT = {
  '占卜家': 'algorithm',
  '通识者': 'dataStructure',
  '仲裁人': 'os',
  '学徒': 'computerOrg',
  '窥秘人': 'advMath',
  '观众': 'linearAlgebra',
  '怪物': 'probability',
  '阅读者': 'statistics'
}

// 现代身份 → 学科特长加成（+5 ~ +15，见设计文档 4.2）
const IDENTITY_SUBJECT_BONUS = {
  '苏晚': { advMath: 10, linearAlgebra: 5 },
  '顾笙': { statistics: 10, probability: 5 },
  '白砚': {},
  '沈星': {},
  '林深': { algorithm: 15 },
  '陈默': {},
  '江屿': { os: 10, computerOrg: 5 },
  '周野': { computerOrg: 15 },
  '程野': { algorithm: 15 },
  '林见夏': { advMath: 15 },
  '卫青云': { computerOrg: 15 },
  '贺知白': {}
}

// 现代身份 → 角色六维加成（由性格 + 特长映射，0 ~ +10，见设计文档 5.2）
const IDENTITY_ATTR_BONUS = {
  '苏晚': { insight: 5, will: 3 },
  '顾笙': { charisma: 8, insight: 2 },
  '白砚': { insight: 5, acting: 3 },
  '沈星': { charisma: 10, insight: 2 },
  '林深': { insight: 5, will: 3 },
  '陈默': { charisma: 5, acting: 3 },
  '江屿': { will: 8, insight: 2 },
  '周野': { will: 5, resistance: 3 },
  '程野': { insight: 5, will: 5 },
  '林见夏': { will: 8, insight: 2 },
  '卫青云': { will: 5, charisma: 3 },
  '贺知白': { insight: 5, acting: 3 }
}

// 塔罗身份 → 角色六维偏向（偏向 +15 / 次要 +8）
// 前 12 条为设计文档 4.3 摘录；其余 10 张按象征领域补齐
const TAROT_ATTR_BONUS = {
  '愚者': { major: 'acting', minor: 'will' },
  '魔术师': { major: 'will', minor: 'insight' },
  '女祭司': { major: 'insight', minor: 'spirituality' },
  '皇后': { major: 'charisma', minor: 'acting' },
  '皇帝': { major: 'will', minor: 'charisma' },
  '教皇': { major: 'will', minor: 'insight' },
  '恋人': { major: 'charisma', minor: 'acting' },
  '战车': { major: 'will', minor: 'charisma' },
  '力量': { major: 'will', minor: 'resistance' },
  '隐者': { major: 'insight', minor: 'will' },
  '命运之轮': { major: 'spirituality', minor: 'insight' },
  '正义': { major: 'insight', minor: 'will' },
  '倒吊人': { major: 'insight', minor: 'will' },
  '死神': { major: 'resistance', minor: 'will' },
  '节制': { major: 'resistance', minor: 'spirituality' },
  '恶魔': { major: 'will', minor: 'resistance' },
  '塔': { major: 'will', minor: 'resistance' },
  '星星': { major: 'acting', minor: 'insight' },
  '月亮': { major: 'insight', minor: 'spirituality' },
  '太阳': { major: 'charisma', minor: 'acting' },
  '审判': { major: 'will', minor: 'insight' },
  '世界': { major: 'acting', minor: 'charisma' }
}

// 章节 → 主学科（章节成长：本章主学科 +10、其余 +5）
// chapter1 主学科为本命学科（动态）；'all' 表示跨学科综合（全体 +10）
const CHAPTER_MAIN_SUBJECTS = {
  chapter1: null,
  chapter2: ['dataStructure', 'statistics'],
  chapter3: ['algorithm', 'probability'],
  chapter4: ['computerOrg', 'algorithm', 'advMath'],
  chapter5: ['os'],
  chapter6: ['statistics', 'probability', 'algorithm'],
  chapter7: 'all',
  chapter8: 'all'
}

// 题目 subject 标签 → 八学科分类（用于答题熟练度计数）
const SUBJECT_CLASSIFY = [
  { key: 'os', re: /操作系统|进程|调度|死锁|同步|资源|锁|分配/ },
  { key: 'computerOrg', re: /组成原理|编码|解码|密码|二进制|机器|硬件|电路|时序|机关/ },
  { key: 'dataStructure', re: /数据结构|树|图|堆|栈|哈希|链表|队列|拓扑/ },
  { key: 'algorithm', re: /算法|递归|动态规划|最优|复杂度|排序|图论|遍历|流程/ },
  { key: 'linearAlgebra', re: /线性代数|矩阵|特征值|空间|坐标|变换|向量/ },
  { key: 'probability', re: /概率|贝叶斯|随机|期望/ },
  { key: 'statistics', re: /数理统计|统计|样本|方差|均值/ },
  { key: 'advMath', re: /高等数学|傅里叶|微积分|积分|导数|极限|级数/ }
]

// 基础值
const SUBJECT_BASE = 20
const ATTR_BASE = 15

// ========== 纯函数 ==========

// 答题熟练度换算：某学科累计答对 n 题
function proficiencyOf(n) {
  if (n <= 0) return 0
  if (n <= 4) return n * 2
  if (n <= 14) return 8 + (n - 4) * 1
  return Math.min(40, 18 + (n - 14) * 0.5)
}

const clamp = (v) => Math.max(0, Math.min(100, Math.round(v)))

// 章节成长：对每个已通关章节，主学科 +10、其余 +5
function chapterGrowth(careerSubjectKey, chapterProgress) {
  const growth = {}
  SUBJECTS.forEach((s) => (growth[s.key] = 0))
  const cleared = Object.keys(chapterProgress || {}).filter((id) => chapterProgress[id]?.cleared)
  cleared.forEach((id) => {
    const main = CHAPTER_MAIN_SUBJECTS[id]
    SUBJECTS.forEach((s) => {
      if (main === 'all') growth[s.key] += 10
      else if (main === null) growth[s.key] += s.key === careerSubjectKey ? 10 : 5
      else if (main.includes(s.key)) growth[s.key] += 10
      else growth[s.key] += 5
    })
  })
  return growth
}

/**
 * 计算八学科能力
 * @param {Object} input { career, identity, chapterProgress, subjectCorrect }
 * @returns {{ values: Object, breakdown: Object }}
 */
export function calcSubjectAbility(input = {}) {
  const { career = '', identity = '', chapterProgress = {}, subjectCorrect = {} } = input
  const nativeKey = PROFESSION_SUBJECT[career] || null
  const idBonus = IDENTITY_SUBJECT_BONUS[identity] || {}
  const growth = chapterGrowth(nativeKey, chapterProgress)

  const values = {}
  const breakdown = {}
  SUBJECTS.forEach((s) => {
    const base = SUBJECT_BASE
    const native = nativeKey === s.key ? 30 : 0
    const ident = idBonus[s.key] || 0
    const ch = growth[s.key] || 0
    const prof = proficiencyOf(subjectCorrect[s.key] || 0)
    values[s.key] = clamp(base + native + ident + ch + prof)
    breakdown[s.key] = {
      base,
      native,
      identity: ident,
      chapter: ch,
      proficiency: prof,
      correct: subjectCorrect[s.key] || 0
    }
  })
  return { values, breakdown }
}

/**
 * 计算角色六维属性
 * @param {Object} input { tarot, identity, sequence, lossOfControl, combo }
 * @returns {{ values: Object, breakdown: Object }}
 */
export function calcAttribute(input = {}) {
  const { tarot = '', identity = '', sequence = 9, lossOfControl = 0, combo = 0 } = input
  const tBonus = TAROT_ATTR_BONUS[tarot] || null
  const idBonus = IDENTITY_ATTR_BONUS[identity] || {}

  // 序列成长：序列 9 为第 1 层（+1），序列 0 为第 10 层（+10）
  const levels = 9 - Number(sequence) + 1
  const seqGrowth = (key) => (key === 'spirituality' ? levels * 6 : levels * 3)

  // 动态修正：抗污染 = 100 - 失控值；扮演 = 连续正确率 × 40（5 连击视为满）
  const streakRate = Math.min(1, Math.max(0, combo) / 5)

  const values = {}
  const breakdown = {}
  ATTRIBUTES.forEach((a) => {
    // 抗污染与失控值直接负相关：基准 = 100 − 失控值（唯一「会掉」的轴）
    const isResistance = a.key === 'resistance'
    const base = isResistance ? 100 - clamp(lossOfControl) : ATTR_BASE
    let tarot = 0
    if (tBonus) {
      if (tBonus.major === a.key) tarot = 15
      else if (tBonus.minor === a.key) tarot = 8
    }
    const ident = idBonus[a.key] || 0
    const seq = seqGrowth(a.key)
    let dynamic = 0
    if (a.key === 'acting') dynamic = Math.round(streakRate * 40)

    values[a.key] = clamp(base + tarot + ident + seq + dynamic)
    breakdown[a.key] = {
      base,
      tarot,
      identity: ident,
      sequence: seq,
      dynamic,
      tarotTag: tarot === 15 ? '偏向' : tarot === 8 ? '次要' : ''
    }
  })
  return { values, breakdown }
}

/**
 * 将题目 subject 标签归类到八学科之一；无法归类返回 null
 * @param {string} text
 * @returns {string|null}
 */
export function classifySubject(text = '') {
  if (!text) return null
  for (const r of SUBJECT_CLASSIFY) {
    if (r.re.test(text)) return r.key
  }
  return null
}

// 综合战力星级：八学科均值折算为 1 ~ 5 星
export function powerStars(subjectValues) {
  const keys = SUBJECTS.map((s) => s.key)
  const avg = keys.reduce((sum, k) => sum + (subjectValues[k] || 0), 0) / keys.length
  return Math.max(1, Math.min(5, Math.round(avg / 20)))
}

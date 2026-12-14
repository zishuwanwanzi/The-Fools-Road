// 实时对决娱乐题池。
// 规则：答案只存服务端，绝不下发。pickQuestions 抽题时可注入随机数发生器，便于测试。

export const DUEL_POOL = [
  { id: 'dl1', question: '占卜家最常用的占卜工具是？', options: [
    { key: 'A', text: '水晶球' }, { key: 'B', text: '塔罗牌' },
    { key: 'C', text: '咖啡渣' }, { key: 'D', text: '龟壳' }
  ], answer: 'B' },
  { id: 'dl2', question: '「愚者」是哪个神秘组织的首领？', options: [
    { key: 'A', text: '极光会' }, { key: 'B', text: '塔罗会' },
    { key: 'C', text: '玫瑰学派' }, { key: 'D', text: '值夜者' }
  ], answer: 'B' },
  { id: 'dl3', question: '占卜家途径的序列 8 叫什么？', options: [
    { key: 'A', text: '魔术师' }, { key: 'B', text: '占星师' },
    { key: 'C', text: '小丑' }, { key: 'D', text: '密偶师' }
  ], answer: 'C' },
  { id: 'dl4', question: '克莱恩常去的「灰雾之上」属于哪里？', options: [
    { key: 'A', text: '源堡' }, { key: 'B', text: '教堂' },
    { key: 'C', text: '银行' }, { key: 'D', text: '车站' }
  ], answer: 'A' },
  { id: 'dl5', question: '塔罗会成员如何尊称「愚者」？', options: [
    { key: 'A', text: '陛下' }, { key: 'B', text: '大人' },
    { key: 'C', text: '愚者先生' }, { key: 'D', text: '老板' }
  ], answer: 'C' },
  { id: 'dl6', question: '掌管风暴的神明是哪一位？', options: [
    { key: 'A', text: '永恒烈阳' }, { key: 'B', text: '风暴之主' },
    { key: 'C', text: '黑夜女神' }, { key: 'D', text: '蒸汽与机械之神' }
  ], answer: 'B' },
  { id: 'dl7', question: '克莱恩加入的第一个神秘组织是？', options: [
    { key: 'A', text: '塔罗会' }, { key: 'B', text: '极光会' },
    { key: 'C', text: '玫瑰学派' }, { key: 'D', text: '值夜者' }
  ], answer: 'D' },
  { id: 'dl8', question: '灵性越高的人越容易？', options: [
    { key: 'A', text: '感知神秘' }, { key: 'B', text: '睡得更香' },
    { key: 'C', text: '食欲大增' }, { key: 'D', text: '感冒' }
  ], answer: 'A' },
  { id: 'dl9', question: '值夜者对付失控者的常规手段是？', options: [
    { key: 'A', text: '请吃饭' }, { key: 'B', text: '说服教育' },
    { key: 'C', text: '封印' }, { key: 'D', text: '罚款' }
  ], answer: 'C' },
  { id: 'dl10', question: '晋升失败最可怕的后果是？', options: [
    { key: 'A', text: '扣工资' }, { key: 'B', text: '掉头发' },
    { key: 'C', text: '失眠' }, { key: 'D', text: '失控' }
  ], answer: 'D' },
  { id: 'dl11', question: '占卜家途径的序列 7 是？', options: [
    { key: 'A', text: '小丑' }, { key: 'B', text: '魔术师' },
    { key: 'C', text: '密偶师' }, { key: 'D', text: '占星师' }
  ], answer: 'B' },
  { id: 'dl12', question: '神秘学中「灵摆」的用途是？', options: [
    { key: 'A', text: '称重' }, { key: 'B', text: '开锁' },
    { key: 'C', text: '跳绳' }, { key: 'D', text: '占卜' }
  ], answer: 'D' },
  { id: 'dl13', question: '「黑夜女神」在故事里常被视为？', options: [
    { key: 'A', text: '太阳的化身' }, { key: 'B', text: '隐秘的庇护者' },
    { key: 'C', text: '海神' }, { key: 'D', text: '财神' }
  ], answer: 'B' },
  { id: 'dl14', question: '失控者最显著的特征是？', options: [
    { key: 'A', text: '失去理智' }, { key: 'B', text: '特别健谈' },
    { key: 'C', text: '特别有钱' }, { key: 'D', text: '突然长高' }
  ], answer: 'A' },
  { id: 'dl15', question: '在《愚者之路》里，答错题会累积什么值？', options: [
    { key: 'A', text: '金币' }, { key: 'B', text: '经验' },
    { key: 'C', text: '失控值' }, { key: 'D', text: '好感度' }
  ], answer: 'C' },
  { id: 'dl16', question: '序列晋升通常需要准备什么？', options: [
    { key: 'A', text: '一篇作文' }, { key: 'B', text: '材料与仪式' },
    { key: 'C', text: '一首诗' }, { key: 'D', text: '一段代码' }
  ], answer: 'B' },
  { id: 'dl17', question: '塔罗会成员通常在何处聚会？', options: [
    { key: 'A', text: '咖啡馆' }, { key: 'B', text: '灰雾之上' },
    { key: 'C', text: 'KTV' }, { key: 'D', text: '操场' }
  ], answer: 'B' },
  { id: 'dl18', question: '值夜者主要的工作时段是？', options: [
    { key: 'A', text: '夜晚' }, { key: 'B', text: '朝九晚五' },
    { key: 'C', text: '周末' }, { key: 'D', text: '节假日' }
  ], answer: 'A' },
  { id: 'dl19', question: '神秘世界里看到不该看的东西可能会？', options: [
    { key: 'A', text: '中彩票' }, { key: 'B', text: '长见识' },
    { key: 'C', text: '减肥' }, { key: 'D', text: '失控' }
  ], answer: 'D' },
  { id: 'dl20', question: '塔罗牌「愚者」的编号是？', options: [
    { key: 'A', text: '1' }, { key: 'B', text: '21' },
    { key: 'C', text: '0' }, { key: 'D', text: '13' }
  ], answer: 'C' }
]

// 随机抽 n 道（Fisher-Yates 洗牌后取前 n）。rng 可注入，默认 Math.random。
export function pickQuestions(n = 5, rng = Math.random) {
  const pool = [...DUEL_POOL]
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[pool[i], pool[j]] = [pool[j], pool[i]]
  }
  return pool.slice(0, Math.min(Math.max(0, n), pool.length))
}

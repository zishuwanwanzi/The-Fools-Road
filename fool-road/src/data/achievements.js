// 成就定义（娱乐板块）
export const achievementList = [
  { id: 'first', name: '初次洞察', desc: '第一次答对' },
  { id: 'combo3', name: '三连击', desc: '连续答对 3 次' },
  { id: 'combo5', name: '气运加身', desc: '连续答对 5 次' },
  { id: 'score500', name: '小有积蓄', desc: '积分达到 500' },
  { id: 'flawless', name: '无瑕之路', desc: '零失误通关一个章节' },
  { id: 'clear1', name: '初出茅庐', desc: '首次通关一个章节' },
  { id: 'allclear', name: '愚者之路', desc: '通关全部八章' },
  { id: 'endingA', name: '愚者 · 继承', desc: '抵达结局 A · 继承之路' },
  { id: 'endingB', name: '愚者 · 守望', desc: '抵达结局 B · 人性之路' },
  { id: 'endingC', name: '愚者 · 隐线', desc: '抵达隐藏结局 C · 火种' }
]

// 职业能力（娱乐板块通用三式，按职业改名）
export const abilityNames = {
  '占卜家': { insight: '预演', exclude: '剪除', reveal: '窥见' },
  '通识者': { insight: '拆解', exclude: '剔除', reveal: '通晓' },
  '仲裁人': { insight: '审视', exclude: '裁定', reveal: '终审' },
  '学徒': { insight: '下潜', exclude: '排除', reveal: '贯通' },
  '窥秘人': { insight: '逼近', exclude: '排除', reveal: '真知' },
  '观众': { insight: '换视角', exclude: '排除', reveal: '观照' },
  '怪物': { insight: '重掷', exclude: '排除', reveal: '命定' },
  '阅读者': { insight: '取样', exclude: '排除', reveal: '全知' }
}

// 通用能力配置：基础灵性消耗
export const abilityConfig = {
  insight: { cost: 10, label: '洞察', tip: '看清题目的关键' },
  exclude: { cost: 15, label: '排除', tip: '排除一个错误选项' },
  reveal: { cost: 30, label: '透析', tip: '直接揭示真相' }
}

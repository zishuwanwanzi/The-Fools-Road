export const professions = [
  { name: '占卜家', pathway: '占卜家', seq0: '愚者', subject: '算法设计', action: '预演', strategy: '先看后果再决定',
    abilities: { low: '预演一条分支后果', mid: '预演整条因果链，可比较两条路径', high: '看见全局最优，代价不可逆' } },
  { name: '通识者', pathway: '通识者', seq0: '完美者', subject: '数据结构', action: '拆解', strategy: '分解复杂对象',
    abilities: { low: '拆出一层结构', mid: '拆出完整结构树，可局部重组', high: '一眼看穿骨架，无法再「看不见」' } },
  { name: '仲裁人', pathway: '仲裁人', seq0: '审判者', subject: '操作系统', action: '重排', strategy: '调整先后与优先级',
    abilities: { low: '重排自己的行动序', mid: '干预环境调度与优先级', high: '重写规则本身，规则反噬己身' } },
  { name: '学徒', pathway: '学徒', seq0: '门', subject: '组成原理', action: '下潜', strategy: '追一层原理',
    abilities: { low: '下潜一层抽象', mid: '多层穿梭，可对照', high: '成为「门」，永久居于层间' } },
  { name: '窥秘人', pathway: '窥秘人', seq0: '隐者', subject: '高等数学', action: '逼近', strategy: '渐进式求解',
    abilities: { low: '逼近一步', mid: '跨过不可达点', high: '直达真相，一次只能问一个问题' } },
  { name: '观众', pathway: '观众', seq0: '空想家', subject: '线性代数', action: '变位', strategy: '换参照系重述',
    abilities: { low: '换一次视角', mid: '同时持有两个视角并对照', high: '凭空创造视角，真假难辨' } },
  { name: '怪物', pathway: '怪物', seq0: '命运之轮', subject: '概率论', action: '重掷', strategy: '再试一次',
    abilities: { low: '重掷一次', mid: '改变概率分布本身', high: '成为命运，但再也无法计算' } },
  { name: '阅读者', pathway: '阅读者', seq0: '白塔', subject: '数理统计', action: '取样', strategy: '从有限信息榨取证据',
    abilities: { low: '多取一份样本', mid: '从残缺数据反推全貌', high: '全知，但知识即污染' } }
]

// 通用代价机制（SRS 4.2.2）
export const professionCost = {
  spirituality: '每次使用能力消耗灵性，额度随能力等级递增',
  overdraft: '灵性不足可透支使用，每透支 1 点灵性，失控值 +3',
  bonus: '本命学科场景中，灵性消耗 −30%，效果 +1 档'
}

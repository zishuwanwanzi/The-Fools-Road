// 八章主线元信息（对齐《题目要求说明.md》章节大纲）
// seqFrom / seqTo：本章通关前 / 通关后的序列；route：章节游玩页路由（未开发为 null）
export const chapters = [
  { id: 'chapter1', no: '第一章', title: '初醒', region: '廷根', seqFrom: 9, seqTo: 8, subject: '所选途径主学科入门', route: '/chapter1' },
  { id: 'chapter2', no: '第二章', title: '入局', region: '贝克兰德', seqFrom: 8, seqTo: 7, subject: '数据结构 + 数理统计', route: '/chapter2' },
  { id: 'chapter3', no: '第三章', title: '越界', region: '苏尼亚海', seqFrom: 7, seqTo: 6, subject: '图论 + 概率 + 调度', route: '/chapter3' },
  { id: 'chapter4', no: '第四章', title: '归返', region: '因蒂斯', seqFrom: 6, seqTo: 5, subject: '组成原理 + 算法 + 傅里叶', route: '/chapter4' },
  { id: 'chapter5', no: '第五章', title: '对峙', region: '弗萨克', seqFrom: 5, seqTo: 4, subject: '操作系统（深挖）', route: '/chapter5' },
  { id: 'chapter6', no: '第六章', title: '登神', region: '费内波特 + 南大陆', seqFrom: 4, seqTo: 3, subject: '数理统计 + 概率 + 图论', route: '/chapter6' },
  { id: 'chapter7', no: '第七章', title: '终局前夜', region: '神弃之地', seqFrom: 3, seqTo: 2, subject: '跨学科综合', route: '/chapter7' },
  { id: 'chapter8', no: '第八章', title: '愚者', region: '星界', seqFrom: 2, seqTo: 0, subject: '跨学科综合 + 本质统一', route: '/chapter8' }
]

export function chapterById(id) {
  return chapters.find(c => c.id === id)
}

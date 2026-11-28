// 仪式室 · 晋升仪式配置（对齐《仪式室功能设计与剧情改造开发文档》）
// 第一~七章：晋升考核从剧情内移至仪式室；晋升仪式复用各章晋升 quiz（learn=晋升综合题，fun=仪式步骤）
import { chapter1Quizzes } from './chapter1'
import { chapter2Quizzes } from './chapter2'
import { chapter3Quizzes } from './chapter3'
import { chapter4Quizzes } from './chapter4'
import { chapter5Quizzes } from './chapter5'
import { chapter6Quizzes } from './chapter6'
import { chapter7Quizzes } from './chapter7'

const BANKS = {
  chapter1: chapter1Quizzes,
  chapter2: chapter2Quizzes,
  chapter3: chapter3Quizzes,
  chapter4: chapter4Quizzes,
  chapter5: chapter5Quizzes,
  chapter6: chapter6Quizzes,
  chapter7: chapter7Quizzes
}

// 各章晋升仪式元信息
export const RITUALS = [
  { id: 'chapter1', no: '第一章', title: '初醒', quizKey: 'q7', from: 9, to: 8, host: '邓恩队长', hostTitle: '值夜者 · 队长' },
  { id: 'chapter2', no: '第二章', title: '入局', quizKey: 'q6', from: 8, to: 7, host: '教皇', hostTitle: '源堡 · 仪式室' },
  { id: 'chapter3', no: '第三章', title: '越界', quizKey: 'q5', from: 7, to: 6, host: '教皇', hostTitle: '源堡 · 仪式室' },
  { id: 'chapter4', no: '第四章', title: '归返', quizKey: 'q5', from: 6, to: 5, host: '教皇', hostTitle: '源堡 · 仪式室' },
  { id: 'chapter5', no: '第五章', title: '对峙', quizKey: 'q4', from: 5, to: 4, host: '教皇', hostTitle: '源堡 · 仪式室' },
  { id: 'chapter6', no: '第六章', title: '登神', quizKey: 'q5', from: 4, to: 3, host: '教皇', hostTitle: '源堡 · 仪式室' },
  { id: 'chapter7', no: '第七章', title: '终局前夜', quizKey: 'q5', from: 3, to: 2, host: '教皇', hostTitle: '源堡 · 仪式室' }
]

export function ritualById(id) {
  return RITUALS.find((r) => r.id === id)
}

// 获取某章晋升仪式的题目：mode = 'learn'（晋升综合题）| 'fun'（仪式步骤）
export function getRitualQuiz(id, mode) {
  const r = ritualById(id)
  const bank = BANKS[id]
  if (!r || !bank) return null
  const quiz = bank[r.quizKey]
  if (!quiz) return null
  return quiz[mode]
}

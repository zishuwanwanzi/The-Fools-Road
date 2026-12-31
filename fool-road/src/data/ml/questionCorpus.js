// 题目语料库（从八章真实题库扁平化）——供「相似题推荐」构建 TF-IDF 向量。
// 从 chapterNQuizzes 抽出所有 learn/fun 分支的题干 + 学科标签，作为推荐器的文档集。
import { chapter1Quizzes } from '../chapter1'
import { chapter2Quizzes } from '../chapter2'
import { chapter3Quizzes } from '../chapter3'
import { chapter4Quizzes } from '../chapter4'
import { chapter5Quizzes } from '../chapter5'
import { chapter6Quizzes } from '../chapter6'
import { chapter7Quizzes } from '../chapter7'
import { chapter8Quizzes } from '../chapter8'
import { chapters } from '../chapters'
import { questionBank } from '../questionBank'

const BANKS = {
  chapter1: chapter1Quizzes,
  chapter2: chapter2Quizzes,
  chapter3: chapter3Quizzes,
  chapter4: chapter4Quizzes,
  chapter5: chapter5Quizzes,
  chapter6: chapter6Quizzes,
  chapter7: chapter7Quizzes,
  chapter8: chapter8Quizzes
}

// 扁平化题库为 [{ id, chapterId, quizKey, mode, subject, text, chapterNo }]
export function buildQuestionCorpus() {
  const corpus = []
  for (const ch of chapters) {
    const quizzes = BANKS[ch.id]
    if (!quizzes) continue
    for (const [quizKey, q] of Object.entries(quizzes)) {
      for (const mode of ['learn', 'fun']) {
        const branch = q && q[mode]
        if (branch && branch.question) {
          corpus.push({
            id: `${ch.id}:${quizKey}:${mode}`,
            chapterId: ch.id,
            chapterNo: ch.no,
            quizKey,
            mode,
            subject: branch.subject || '',
            text: branch.question
          })
        }
      }
    }
  }
  // 追加 408 选择题题库：让「相似题推荐」语料更充足（原本只有章节题约 80 条）
  for (const q of questionBank) {
    corpus.push({
      id: `bank:${q.id}`,
      chapterId: 'bank',
      chapterNo: '408题库',
      quizKey: q.id,
      mode: 'bank',
      subject: q.subject || '',
      text: q.question
    })
  }
  return corpus
}

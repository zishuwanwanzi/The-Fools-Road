<script setup>
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { useGame, markChapterStoryCleared } from '../store/game'
import { chapter2Scenes, chapter2Quizzes } from '../data/chapter2'
import { resolveQuiz } from '../data/admin'
import QuizPanel from './QuizPanel.vue'
import { useChapterPlayer } from '../composables/useChapterPlayer'

const router = useRouter()
const game = useGame()
game.progress = 'chapter2' // 进入第二章即记录进度，中断后可从入口继续

const quizActive = ref(false)
const quizKey = ref('')
const quiz = computed(() => (quizActive.value ? resolveQuiz('chapter2', quizKey.value, game.mode, chapter2Quizzes[quizKey.value][game.mode]) : null))

const player = useChapterPlayer({
  scenes: chapter2Scenes,
  chapterId: 'chapter2',
  isBlocked: () => quizActive.value,
  onAdvance: (ln) => {
    if (ln.type === 'quiz') { startQuiz(ln.quiz); return true }
    return false
  },
  onFinish: finish
})

const scene = player.scene
const line = player.line
const isEmphasis = computed(() => line.value?.type === 'emphasis')
const isSpeech = computed(() => line.value?.type === 'speech')

// 背景图：行级 img 可覆盖场景级 img（用于车厢→全景、贫民窟→流水线、历史之镜→大雾霾等转场）
const bgImg = computed(() => line.value?.img || scene.value.img || null)
// 人物立绘（竖图），仅在场景配置了 portrait 时显示
const portrait = computed(() => scene.value.portrait || null)

function startQuiz(key) {
  quizKey.value = key
  quizActive.value = true
}

function onQuizContinue() {
  quizActive.value = false
  player.next()
}

// 通关：标记通关 + 晋升序列 → 进入结算页
function finish() {
  markChapterStoryCleared('chapter2')
  game.progress = 'sourceburg'
  router.push({ path: '/chapter-clear', query: { chapter: 'chapter2' } })
}

function skip() {
  player.skipToInteractive()
}

// 关卡内返回源堡：保存当前进度，下次续玩
function backToSourceburg() {
  player.save()
  router.push('/sourceburg')
}

// 初始化：续玩时若停在出题点，直接弹出题目
if (line.value?.type === 'quiz') startQuiz(line.value.quiz)
</script>

<template>
  <div class="page chapter2" @click="player.onPageClick">
    <div class="bg-layer">
      <img v-if="bgImg" :key="bgImg" :src="bgImg" class="show" :alt="scene.title" />
      <div v-else class="bg-placeholder">
        <span class="ph-mark">✦</span>
        <span class="ph-title">{{ scene.title }}</span>
      </div>
    </div>
    <div class="veil"></div>

    <!-- 人物立绘 -->
    <img v-if="portrait" :key="portrait" :src="portrait" class="portrait" alt="立绘" />

    <div class="top" @click.stop>
      <button class="back-btn" @click.stop="backToSourceburg">⌂ 源 堡</button>
      <span class="scene-tag">第二章 · {{ scene.title }}</span>
      <div class="top-ctl">
        <button class="ctl-btn" :class="{ on: player.auto }" @click.stop="player.toggleAuto">{{ player.auto ? '自动 · 开' : '自动' }}</button>
        <button class="ctl-btn" @click.stop="player.prev">◂ 上一句</button>
        <button class="skip-btn" @click.stop="skip">跳过 ▸▸</button>
      </div>
    </div>

    <transition name="quiz">
      <div v-if="quizActive" class="quiz-overlay" @click.stop>
        <QuizPanel :key="quizKey" :quiz="quiz" :mode="game.mode" :quiz-key="quizKey" @continue="onQuizContinue" />
      </div>
    </transition>

    <!-- 底部大对话框：文字一次性完整显示 -->
    <div v-if="!quizActive" class="dialog" :class="{ emphasis: isEmphasis }" @click.stop="player.next">
      <div v-if="isSpeech" class="speaker">{{ line.speaker }}</div>
      <div class="line-text" :class="{ emphasis: isEmphasis }">{{ line.text }}</div>
      <div class="continue-hint">
        <span>点 击 或 空 格 继 续</span><span class="arrow">▸</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.chapter2 { cursor: pointer; }
.bg-layer { position: absolute; inset: 0; z-index: 0; }
.bg-layer img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; animation: bgIn 0.4s ease; }
@keyframes bgIn { from { opacity: 0; } to { opacity: 1; } }
.bg-placeholder {
  position: absolute; inset: 0; display: flex; flex-direction: column;
  align-items: center; justify-content: center; gap: 12px;
  background:
    radial-gradient(ellipse at 50% 30%, rgba(201, 164, 92, 0.16), transparent 55%),
    radial-gradient(ellipse at 50% 90%, rgba(90, 122, 154, 0.14), transparent 50%),
    #1b1a20;
}
.ph-mark { font-size: 30px; color: var(--gold); text-shadow: 0 0 24px rgba(201, 164, 92, 0.7); }
.ph-title { font-size: 26px; letter-spacing: 10px; color: var(--gold-bright); }

.veil {
  position: absolute; inset: 0; z-index: 1;
  background: linear-gradient(180deg, rgba(20, 20, 26, 0.22) 0%, transparent 30%, transparent 48%, rgba(20, 20, 26, 0.94) 100%);
}

/* 人物立绘：底部升起，对话框盖住其下缘 */
.portrait {
  position: absolute; z-index: 1; right: 6px; bottom: 0;
  height: 58%; max-height: 540px; object-fit: contain;
  pointer-events: none; animation: bgIn 0.4s ease;
  filter: drop-shadow(0 0 26px rgba(0, 0, 0, 0.65));
}

.top {
  position: absolute; z-index: 3; top: 0; left: 0; right: 0;
  display: flex; align-items: center; justify-content: space-between;
  padding: 18px 20px calc(18px + env(safe-area-inset-top));
}
.scene-tag {
  font-size: 13px; letter-spacing: 3px; color: var(--gold-bright);
  padding: 6px 14px; border: 1px solid rgba(201, 164, 92, 0.4); border-radius: 20px;
  background: rgba(20, 20, 26, 0.4);
}
.skip-btn { font-size: 12px; color: var(--muted-light); letter-spacing: 2px; padding: 6px 12px; }
.top-ctl { display: flex; align-items: center; gap: 8px; }
.ctl-btn {
  font-size: 12px; color: var(--muted-light); letter-spacing: 1px; padding: 6px 12px;
  border: 1px solid rgba(138, 138, 146, 0.3); border-radius: 20px; background: rgba(20, 20, 26, 0.4);
  transition: color .18s ease, border-color .18s ease, transform .18s ease;
}
.ctl-btn:hover { color: var(--gold-bright); border-color: var(--gold); transform: translateY(-2px); }
.ctl-btn.on { color: var(--gold-bright); border-color: var(--gold); background: rgba(201, 164, 92, 0.16); }
.back-btn {
  font-size: 12px; color: var(--gold-bright); letter-spacing: 2px; padding: 7px 14px;
  border: 1px solid rgba(201, 164, 92, 0.45); border-radius: 20px; background: rgba(20, 20, 26, 0.4);
  transition: color .18s ease, border-color .18s ease, transform .18s ease;
}
.back-btn:hover { color: var(--gold); border-color: var(--gold); transform: translateY(-2px); }

/* 底部大对话框 */
.dialog {
  position: absolute; z-index: 2;
  left: 50%; transform: translateX(-50%);
  bottom: calc(26px + env(safe-area-inset-bottom));
  width: min(760px, calc(100% - 32px));
  padding: 26px 30px 18px;
  background: rgba(12, 12, 18, 0.9);
  border: 1px solid rgba(201, 164, 92, 0.42);
  border-radius: 14px;
  box-shadow: 0 -12px 40px rgba(0, 0, 0, 0.5), inset 0 0 30px rgba(201, 164, 92, 0.04);
  display: flex; flex-direction: column; align-items: center;
}
.speaker { font-size: 17px; color: var(--gold); letter-spacing: 4px; margin-bottom: 12px; }
.line-text {
  width: 100%; text-align: center; font-size: 23px; line-height: 1.9;
  color: var(--paper); text-shadow: 0 2px 10px rgba(0, 0, 0, 0.85);
  word-break: break-word;
}
.line-text.emphasis {
  color: #f0e6d0; font-size: 27px; letter-spacing: 2px; font-weight: 600;
  text-shadow: 0 0 26px rgba(201, 164, 92, 0.55);
}
.continue-hint {
  margin-top: 18px; font-size: 13px; color: rgba(233, 224, 203, 0.55);
  letter-spacing: 3px; display: flex; align-items: center; gap: 6px;
}
.arrow { color: var(--gold); }

.quiz-overlay {
  position: absolute; z-index: 5; inset: 0;
  display: flex; align-items: center; justify-content: center; padding: 20px;
  background: rgba(10, 10, 14, 0.72); backdrop-filter: blur(3px);
}
.quiz-enter-active, .quiz-leave-active { transition: opacity 0.3s ease; }
.quiz-enter-from, .quiz-leave-to { opacity: 0; }

/* 窄屏适配 */
@media (max-width: 560px) {
  .dialog { padding: 22px 20px 16px; }
  .line-text { font-size: 20px; line-height: 1.85; }
  .line-text.emphasis { font-size: 23px; }
  .portrait { height: 50%; right: 0; }
}
</style>

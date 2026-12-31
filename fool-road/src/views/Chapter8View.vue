<script setup>
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { useGame, markChapterCleared, grantChapterLoot, allPriorCleared, unlockAchievement } from '../store/game'
import { chapter8Scenes, chapter8Quizzes } from '../data/chapter8'
import { resolveQuiz } from '../data/admin'
import QuizPanel from './QuizPanel.vue'
import { useChapterPlayer } from '../composables/useChapterPlayer'

const router = useRouter()
const game = useGame()
game.progress = 'chapter8'

const quizActive = ref(false)
const quizKey = ref('')
const quiz = computed(() => (quizActive.value ? resolveQuiz('chapter8', quizKey.value, game.mode, chapter8Quizzes[quizKey.value][game.mode]) : null))

const endingActive = ref(false)
const canEndingC = computed(() => allPriorCleared())

const player = useChapterPlayer({
  scenes: chapter8Scenes,
  chapterId: 'chapter8',
  isBlocked: () => quizActive.value || endingActive.value,
  onAdvance: (ln) => {
    if (ln.type === 'quiz') { startQuiz(ln.quiz); return true }
    if (ln.type === 'ending') { endingActive.value = true; return true }
    return false
  },
  onFinish: finish
})

const scene = player.scene
const line = player.line
const isEmphasis = computed(() => line.value?.type === 'emphasis')
const isSpeech = computed(() => line.value?.type === 'speech')
const isEnding = computed(() => line.value?.type === 'ending')

const bgImg = computed(() => line.value?.img || scene.value.img || null)
const portrait = computed(() => scene.value.portrait || null)

function startQuiz(key) {
  quizKey.value = key
  quizActive.value = true
}

function onQuizContinue() {
  quizActive.value = false
  player.next()
}

function chooseEnding(code) {
  game.ending = code
  unlockAchievement(`ending${code}`)
  endingActive.value = false
  if (code === 'A') { player.sceneIndex.value = 5; player.lineIndex.value = 0 }
  else if (code === 'B') { player.sceneIndex.value = 6; player.lineIndex.value = 0 }
  else if (code === 'C') { player.sceneIndex.value = 7; player.lineIndex.value = 0 }
}

function finish() {
  markChapterCleared('chapter8', game.ending === 'A' ? 0 : null)
  grantChapterLoot('chapter8')
  game.progress = 'chapter8'
  router.push({ path: '/chapter-clear', query: { chapter: 'chapter8' } })
}

function skip() {
  player.skipToInteractive()
}

function backToSourceburg() {
  player.save()
  router.push('/sourceburg')
}

if (line.value?.type === 'quiz') startQuiz(line.value.quiz)
else if (line.value?.type === 'ending') endingActive.value = true
</script>

<template>
  <div class="page chapter8" @click="player.onPageClick">
    <div class="bg-layer">
      <img v-if="bgImg" :key="bgImg" :src="bgImg" class="show" :alt="scene.title" />
      <div v-else class="bg-placeholder">
        <span class="ph-mark">✦</span>
        <span class="ph-title">{{ scene.title }}</span>
      </div>
    </div>
    <div class="veil"></div>

    <img v-if="portrait" :key="portrait" :src="portrait" class="portrait" alt="立绘" />

    <div class="top" @click.stop>
      <button class="back-btn" @click.stop="backToSourceburg">⌂ 源 堡</button>
      <span class="scene-tag">第八章 · {{ scene.title }}</span>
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

    <transition name="quiz">
      <div v-if="endingActive" class="quiz-overlay" @click.stop>
        <div class="ending-panel">
          <div class="ending-head">
            <span class="ending-subject">最后的抉择</span>
            <span class="ending-mode">{{ game.mode === 'learn' ? '概念辨析' : '情境选择' }}</span>
          </div>
          <div class="ending-question">成为神，还是，继续做人？</div>
          <div class="ending-hint">知识，是你唯一的依靠，也是你最大的危险。</div>
          <div class="ending-options">
            <button class="ending-opt opt-a" @click="chooseEnding('A')">
              <span class="eo-title">登临 · 继承愚者</span>
              <span class="eo-desc">成为新的愚者，守护世界，代价是永远失去一部分人性。</span>
            </button>
            <button class="ending-opt opt-b" @click="chooseEnding('B')">
              <span class="eo-title">守望 · 回归人间</span>
              <span class="eo-desc">以凡人之躯燃尽知识与生命，修复封印，回到灰雾之下。</span>
            </button>
            <button class="ending-opt opt-c" :class="{ locked: !canEndingC }" :disabled="!canEndingC" @click="chooseEnding('C')">
              <span class="eo-title">隐线 · 命运的另一条路</span>
              <span class="eo-desc">{{ canEndingC ? '揭开愚者位格被掩埋的最初真相，接过传承的火种。' : '需集齐全部历史回响与知识（通关前七章）方可解锁。' }}</span>
            </button>
          </div>
        </div>
      </div>
    </transition>

    <div v-if="!quizActive && !endingActive" class="dialog" :class="{ emphasis: isEmphasis }" @click.stop="player.next">
      <div v-if="isSpeech" class="speaker">{{ line.speaker }}</div>
      <div class="line-text" :class="{ emphasis: isEmphasis }">{{ line.text }}</div>
      <div class="continue-hint">
        <span>点 击 或 空 格 继 续</span><span class="arrow">▸</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.chapter8 { cursor: pointer; }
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

/* 抉择面板 */
.ending-panel {
  width: min(620px, 94vw); max-height: 86vh; overflow-y: auto;
  padding: 26px 26px 22px; border-radius: 16px;
  background: linear-gradient(180deg, rgba(35, 32, 39, 0.98), rgba(27, 26, 32, 0.98));
  border: 1px solid var(--gold);
  box-shadow: 0 24px 70px rgba(0, 0, 0, 0.6), 0 0 40px rgba(201, 164, 92, 0.15);
}
.ending-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; }
.ending-subject { font-size: 15px; letter-spacing: 3px; color: var(--gold-bright); }
.ending-mode { font-size: 11px; color: var(--muted); letter-spacing: 1px; }
.ending-question { font-size: 24px; line-height: 1.5; color: var(--paper); text-align: center; margin-bottom: 8px; letter-spacing: 2px; }
.ending-hint { font-size: 13px; color: var(--muted-light); text-align: center; margin-bottom: 18px; letter-spacing: 1px; }
.ending-options { display: flex; flex-direction: column; gap: 12px; }
.ending-opt {
  display: flex; flex-direction: column; align-items: flex-start; gap: 4px; text-align: left;
  padding: 16px 18px; border-radius: 12px; cursor: pointer;
  background: rgba(20, 20, 26, 0.6); border: 1px solid rgba(138, 138, 146, 0.35);
  transition: transform .16s ease, border-color .16s ease, box-shadow .16s ease;
}
.ending-opt:hover:not(:disabled) { transform: translateY(-2px); border-color: var(--gold); box-shadow: 0 8px 22px rgba(0,0,0,.45); }
.eo-title { font-size: 17px; color: var(--gold-bright); letter-spacing: 2px; }
.eo-desc { font-size: 13px; color: var(--muted-light); line-height: 1.6; }
.ending-opt.opt-a:hover:not(:disabled) { border-color: #c9a45c; }
.ending-opt.opt-b:hover:not(:disabled) { border-color: #9bbf8a; }
.ending-opt.opt-c:hover:not(:disabled) { border-color: #7fa4c4; }
.ending-opt.locked { opacity: 0.5; cursor: not-allowed; }
.ending-opt.locked .eo-title { color: var(--muted); }

@media (max-width: 560px) {
  .dialog { padding: 22px 20px 16px; }
  .line-text { font-size: 20px; line-height: 1.85; }
  .line-text.emphasis { font-size: 23px; }
  .ending-question { font-size: 20px; }
  .portrait { height: 50%; right: 0; }
}
</style>

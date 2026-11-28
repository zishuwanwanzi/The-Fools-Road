import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { getChapterProgress, saveChapterProgress } from '../store/game'

// 自动播放：文字显示满该间隔后推进下一句
const AUTO_DELAY = 2500

/**
 * 章节 / 序章剧情播放器：
 * - 维护 sceneIndex / lineIndex 播放指针（章节支持续玩）
 * - 前进 next()、回退上一句 prev()（跳过答题/结局等交互行）
 * - 自动播放 auto（遇交互行自动暂停）
 * - 统一处理空格推进与点击推进
 *
 * @param {object} options
 * @param {Array}  options.scenes     场景数组（每场景含 lines）
 * @param {string} options.chapterId  章节 id（用于续玩；序章传 null）
 * @param {() => boolean} [options.isBlocked] 返回 true 表示当前处于答题/结局等需阻止手动推进的状态
 * @param {(line) => boolean} [options.onAdvance] 推进到新行时回调，返回 true 表示需要中断自动播放（如答题/结局）
 * @param {() => void} [options.onFinish]  推进到结尾时回调
 */
export function useChapterPlayer({ scenes, chapterId = null, isBlocked, onAdvance, onFinish }) {
  const cp = chapterId ? getChapterProgress(chapterId) : null
  const sceneIndex = ref(cp && !cp.cleared ? cp.scene : 0)
  const lineIndex = ref(cp && !cp.cleared ? cp.line : 0)

  const scene = computed(() => scenes[sceneIndex.value] || scenes[0])
  const line = computed(() => scene.value.lines[lineIndex.value])

  const auto = ref(false)
  let autoTimer = null

  function stopAuto() {
    auto.value = false
    if (autoTimer) { clearTimeout(autoTimer); autoTimer = null }
  }
  function scheduleAuto() {
    if (!auto.value) return
    if (autoTimer) clearTimeout(autoTimer)
    autoTimer = setTimeout(advance, AUTO_DELAY)
  }
  function toggleAuto() {
    if (auto.value) stopAuto()
    else { auto.value = true; scheduleAuto() }
  }

  function advance() {
    if (lineIndex.value < scene.value.lines.length - 1) {
      lineIndex.value += 1
    } else if (sceneIndex.value < scenes.length - 1) {
      sceneIndex.value += 1
      lineIndex.value = 0
    } else {
      stopAuto()
      if (onFinish) onFinish()
      return
    }
    const interrupt = onAdvance ? onAdvance(line.value) : false
    if (interrupt) stopAuto()
    else if (auto.value) scheduleAuto()
  }

  function next() {
    if (isBlocked && isBlocked()) return
    stopAuto()
    advance()
  }

  // 回退上一句：跳过答题/结局等交互行，只回退到纯剧情文字
  function prev() {
    stopAuto()
    while (true) {
      if (lineIndex.value > 0) {
        lineIndex.value -= 1
      } else if (sceneIndex.value > 0) {
        sceneIndex.value -= 1
        lineIndex.value = scenes[sceneIndex.value].lines.length - 1
      } else {
        break
      }
      const t = line.value && line.value.type
      if (t !== 'quiz' && t !== 'ending') break
    }
  }

  // 跳过：快速推进到下一个交互行（答题/结局），途中自动略过纯剧情文字；
  // 到达结尾则正常收尾。「跳过」不会绕过答题与结局，只略过剧情。
  function skipToInteractive() {
    if (isBlocked && isBlocked()) return
    stopAuto()
    while (true) {
      if (lineIndex.value < scene.value.lines.length - 1) {
        lineIndex.value += 1
      } else if (sceneIndex.value < scenes.length - 1) {
        sceneIndex.value += 1
        lineIndex.value = 0
      } else {
        if (onFinish) onFinish()
        return
      }
      const t = line.value && line.value.type
      if (t === 'quiz' || t === 'ending') {
        if (onAdvance) onAdvance(line.value)
        return
      }
    }
  }

  function onKeydown(e) {
    if (e.code === 'Space' || e.key === ' ' || e.key === 'Spacebar') {
      if (isBlocked && isBlocked()) return
      e.preventDefault()
      if (auto.value) stopAuto()
      else next()
    }
  }
  function onPageClick() {
    if (isBlocked && isBlocked()) return
    if (auto.value) stopAuto()
    else next()
  }

  function save() {
    if (chapterId) saveChapterProgress(chapterId, sceneIndex.value, lineIndex.value)
  }

  onMounted(() => window.addEventListener('keydown', onKeydown))
  onBeforeUnmount(() => { window.removeEventListener('keydown', onKeydown); stopAuto() })

  return {
    scene, line, sceneIndex, lineIndex, auto,
    next, prev, skipToInteractive, toggleAuto, stopAuto, save, onPageClick
  }
}

<script setup>
import { ref, onMounted } from 'vue'
import { getTuningConfig, saveTuningConfig } from '../../data/admin'
import { useGame } from '../../store/game'

const game = useGame()
const form = ref({ spiritualityMax: 100, lossOfControlMax: 100, scoreMultiplier: 1, comboCap: 1000 })
const saved = ref(false)

onMounted(async () => {
  try { form.value = await getTuningConfig() } catch { /* 保留默认值 */ }
})

async function save() {
  const merged = await saveTuningConfig({
    spiritualityMax: Number(form.value.spiritualityMax) || 100,
    lossOfControlMax: Number(form.value.lossOfControlMax) || 100,
    scoreMultiplier: Number(form.value.scoreMultiplier) || 1,
    comboCap: Number(form.value.comboCap) || 1000
  })
  form.value = merged
  // 立即应用到当前存档
  game.spiritualityMax = merged.spiritualityMax
  if (game.spirituality > merged.spiritualityMax) game.spirituality = merged.spiritualityMax
  saved.value = true
  setTimeout(() => { saved.value = false }, 1500)
}
</script>

<template>
  <div>
    <div class="adm-card" style="max-width: 560px">
      <h3 class="adm-card-title">数值配置 · 热更新</h3>
      <p class="adm-hint" style="margin-bottom: 16px">保存后对玩家端即时生效（灵性上限、失控上限等全局数值）。</p>

      <div class="adm-field">
        <label class="adm-label">灵性上限</label>
        <input class="adm-input" type="number" v-model="form.spiritualityMax" />
      </div>
      <div class="adm-field">
        <label class="adm-label">失控上限</label>
        <input class="adm-input" type="number" v-model="form.lossOfControlMax" />
      </div>
      <div class="adm-field">
        <label class="adm-label">全局积分倍率</label>
        <input class="adm-input" type="number" step="0.1" v-model="form.scoreMultiplier" />
      </div>
      <div class="adm-field">
        <label class="adm-label">连击展示上限</label>
        <input class="adm-input" type="number" v-model="form.comboCap" />
      </div>

      <div class="adm-toolbar" style="margin-top: 4px">
        <button class="adm-btn primary" @click="save">保存并生效</button>
        <span v-if="saved" class="adm-ok">已保存，玩家端即时生效</span>
      </div>
    </div>
  </div>
</template>

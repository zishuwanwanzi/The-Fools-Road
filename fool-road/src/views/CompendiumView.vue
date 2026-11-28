<script setup>
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { useGame } from '../store/game'
import { chapters } from '../data/chapters'
import { pathways, materials, sealedArtifacts, rarityOf, isFilled } from '../data/compendium'
import '../styles/library.css'

const router = useRouter()
const game = useGame()

const careers = pathways.map((p) => p.career)
const activeCareer = ref(careers.includes(game.profession) ? game.profession : careers[0])
const activePath = computed(() => pathways.find((p) => p.career === activeCareer.value) || pathways[0])
const openSeq = ref(null)
const showMaterials = ref(false)
const showArtifacts = ref(false)
const searchInput = ref('')

// 搜索结果：在所有职业 / 序列的魔药、主材料、辅助材料、仪式中匹配关键词
const searchResults = computed(() => {
  const kw = searchInput.value.trim()
  if (!kw) return []
  const out = []
  for (const p of pathways) {
    for (const s of p.sequences) {
      const haystack = [s.potion, s.main, s.aux, s.ritual].filter(Boolean).join(' ')
      if (haystack.includes(kw)) {
        out.push({ career: p.career, seq: s.seq, potion: s.potion, main: s.main, aux: s.aux, ritual: s.ritual })
      }
    }
  }
  return out
})

// 序列 s 由哪一章晋升而来
function chapterOfSeq(seq) {
  return chapters.find((c) => c.seqFrom >= seq && seq >= c.seqTo) || null
}
// 剧透保护：剧情未读到的章节对应序列遮蔽配方（读完剧情即可查晋升材料）
function seqUnlocked(seq) {
  if (seq >= 9) return true
  const ch = chapterOfSeq(seq)
  return ch ? !!game.chapterProgress[ch.id]?.storyCleared : true
}
function seqLockTip(seq) {
  const ch = chapterOfSeq(seq)
  return ch ? `通关${ch.no}「${ch.title}」后显现` : '尚未显现'
}
function toggleSeq(row) {
  openSeq.value = openSeq.value === row.seq ? null : row.seq
}

const back = () => router.push('/library')
</script>

<template>
  <div class="page lb">
    <div class="fog-bg"></div>

    <header class="lb-head">
      <button class="btn btn-ghost lb-back" @click="back">← 返回藏书室</button>
      <div class="lb-title">
        <h2>途径全典</h2>
        <p>女祭司 · 塞西莉亚 · 知识之联系</p>
      </div>
    </header>

    <div class="lb-body">
      <div class="cp-search">
        <input v-model="searchInput" class="cp-search-input" type="text" placeholder="搜索魔药 / 材料，如「小丑」「心脏」" />
        <button v-if="searchInput" class="cp-search-clear" @click="searchInput = ''">✕</button>
      </div>

      <template v-if="!searchInput.trim()">
      <div class="cp-bar">
        <div class="cp-careers">
          <button v-for="c in careers" :key="c" class="career-btn"
            :class="{ active: activeCareer === c }" @click="activeCareer = c">{{ c }}</button>
        </div>
      </div>

      <div class="cp-main">
        <div class="cp-head">
          <div>
            <div class="cph-title">{{ activePath.career }}途径</div>
            <div class="cph-sub">序列 0 · {{ activePath.pathway }} ｜ 主学科 {{ activePath.subject }}</div>
          </div>
          <div class="cph-seq">当前序列 {{ game.sequence }}</div>
        </div>

        <div class="seq-list">
          <div v-for="row in activePath.sequences" :key="row.seq" class="seq-row"
            :class="{ locked: !seqUnlocked(row.seq), current: row.seq === game.sequence }">
            <button class="seq-head" @click="toggleSeq(row)">
              <span class="seq-no">{{ row.seq }}</span>
              <span class="seq-potion">{{ seqUnlocked(row.seq) ? row.potion : '未显现' }}</span>
              <span class="seq-rarity" :class="rarityOf(row.seq).key">{{ rarityOf(row.seq).name }}</span>
              <span v-if="row.seq === game.sequence" class="seq-now">当前</span>
              <span class="seq-arrow">{{ openSeq === row.seq ? '▾' : '▸' }}</span>
            </button>

            <div v-if="openSeq === row.seq" class="seq-body">
              <template v-if="seqUnlocked(row.seq)">
                <div class="sb-row">
                  <div class="sb-label">魔药</div>
                  <div class="sb-text">
                    {{ row.potion }}
                    <span v-if="isFilled(row.potion) || isFilled(row.main) || isFilled(row.aux) || isFilled(row.ritual)"
                      class="sb-filled">游戏补全</span>
                  </div>
                </div>
                <div class="sb-row">
                  <div class="sb-label">主材料</div>
                  <div class="sb-text">{{ row.main }}</div>
                </div>
                <div class="sb-row">
                  <div class="sb-label">辅助材料</div>
                  <div class="sb-text">{{ row.aux }}</div>
                </div>
                <div class="sb-row">
                  <div class="sb-label">仪式</div>
                  <div class="sb-text" :class="{ none: row.ritual === '无' }">{{ row.ritual }}</div>
                </div>
                <div class="sb-foot">集齐材料后，可前往仪式室完成晋升。</div>
              </template>
              <div v-else class="sb-locked">
                <div class="sbl-icon">◈</div>
                <div>{{ seqLockTip(row.seq) }}</div>
              </div>
            </div>
          </div>
        </div>

        <div class="appendix">
          <button class="ap-toggle" @click="showMaterials = !showMaterials">
            <span class="ap-title">附录一 · 非凡材料总表</span>
            <span class="ap-count">{{ materials.length }} 条</span>
            <span class="ap-arrow">{{ showMaterials ? '▾' : '▸' }}</span>
          </button>
          <div v-if="showMaterials" class="ap-body">
            <div v-for="(m, i) in materials" :key="`m-${i}`" class="ap-row">
              <span class="ap-name">{{ m.name }}</span>
              <span class="ap-use">{{ m.use }}</span>
            </div>
          </div>

          <button class="ap-toggle" @click="showArtifacts = !showArtifacts">
            <span class="ap-title">附录二 · 封印物与神奇物品</span>
            <span class="ap-count">{{ sealedArtifacts.length }} 件</span>
            <span class="ap-arrow">{{ showArtifacts ? '▾' : '▸' }}</span>
          </button>
          <div v-if="showArtifacts" class="ap-body">
            <div v-for="(a, i) in sealedArtifacts" :key="`a-${i}`" class="ap-row artifact">
              <span class="ap-name">{{ a.name }}</span>
              <span class="ap-no">{{ a.no }}</span>
              <span class="ap-use">{{ a.effect }}</span>
            </div>
          </div>
        </div>
      </div>
      </template>

      <div v-else class="search-panel">
        <p class="search-count">共找到 <b>{{ searchResults.length }}</b> 条相关序列</p>
        <div v-if="searchResults.length" class="search-list">
          <div v-for="r in searchResults" :key="r.career + '-' + r.seq" class="search-item">
            <div class="si-head">
              <span class="si-career">{{ r.career }}途径</span>
              <span class="si-seq">序列 {{ r.seq }}</span>
              <span class="si-name">{{ seqUnlocked(r.seq) ? r.potion : '未显现' }}</span>
            </div>
            <template v-if="seqUnlocked(r.seq)">
              <div class="si-row"><span>主材料</span><span>{{ r.main }}</span></div>
              <div class="si-row"><span>辅助材料</span><span>{{ r.aux }}</span></div>
              <div class="si-row"><span>仪式</span><span>{{ r.ritual }}</span></div>
            </template>
            <div v-else class="si-locked">{{ seqLockTip(r.seq) }}</div>
          </div>
        </div>
        <div v-else class="search-empty">未找到匹配的材料，换个关键词试试。</div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { api, hasUserToken } from '../api'
import { useGame, pushToast } from '../store/game'
import { tarotList } from '../data/tarot'

// 命运卡池：收集 22 张大阿卡纳（本命牌开局即拥有），软保底 + 硬保底。
// 抽到重复牌自动折算金币返还。稀有度分档用于卡面光效（与服务端 TAROT_POOL 一致）。
const router = useRouter()
const game = useGame()

const info = ref(null)
const results = ref([])
const history = ref([])
const collection = ref({})
const busy = ref(false)
const showResult = ref(false)

const RARITY_COLOR = { common: '#8a8a94', rare: '#5a7a9a', epic: '#9a5a7a', legend: '#c9a45c' }
const RARITY_LABEL = { common: '普通', rare: '稀有', epic: '史诗', legend: '传说' }
const RARITY_GLOW = { common: 'rgba(138,138,148,0.35)', rare: 'rgba(90,122,154,0.55)', epic: 'rgba(154,90,122,0.55)', legend: 'rgba(201,164,92,0.6)' }

// 大阿卡纳稀有度分档（仅用于收集册光效展示，抽卡概率由服务端决定）
const RARITY_OF = {
  0: 'legend', 21: 'legend',
  10: 'epic', 15: 'epic', 16: 'epic', 20: 'epic',
  1: 'rare', 2: 'rare', 3: 'rare', 4: 'rare', 5: 'rare', 13: 'rare',
  6: 'common', 7: 'common', 8: 'common', 9: 'common', 11: 'common',
  12: 'common', 14: 'common', 17: 'common', 18: 'common', 19: 'common'
}

const toPity = computed(() => info.value ? Math.max(0, info.value.hardPity - info.value.pity) : 0)
const pityPercent = computed(() => info.value ? Math.min(100, (info.value.pity / info.value.hardPity) * 100) : 0)

function rarityOf(t) {
  return RARITY_OF[t.num] || 'common'
}

// 牌的拥有状态：抽到过 || 本命牌
function ownedOf(t) {
  return (collection.value[t.num] || 0) > 0 || t.name === game.tarotIdentity
}
function countOf(t) {
  const n = collection.value[t.num] || 0
  return t.name === game.tarotIdentity ? n + 1 : n
}
const ownedCount = computed(() => tarotList.filter(ownedOf).length)
const ownedPercent = computed(() => Math.round((ownedCount.value / tarotList.length) * 100))

async function loadInfo() {
  if (!hasUserToken()) return
  try {
    const r = await api.gacha.info()
    info.value = r && r.data
  } catch (e) { /* 忽略 */ }
}

async function loadHistory() {
  if (!hasUserToken()) return
  try {
    const r = await api.gacha.history()
    history.value = (r && r.data && r.data.list) || []
  } catch (e) { /* 忽略 */ }
}

async function loadCollection() {
  if (!hasUserToken()) return
  try {
    const r = await api.gacha.collection()
    collection.value = (r && r.data && r.data.collection) || {}
  } catch (e) { /* 忽略 */ }
}

async function pull(count) {
  if (busy.value) return
  busy.value = true
  try {
    const r = await (count === 10 ? api.gacha.pull10() : api.gacha.pull())
    const d = r && r.data
    results.value = d.results || []
    game.coins = d.balance
    const msgs = []
    if (d.legendCount > 0) msgs.push(`传说显现 ${d.legendCount} 张`)
    if (d.refundTotal > 0) msgs.push(`重复牌折算 +${d.refundTotal} 金币`)
    pushToast(msgs.length ? msgs.join(' · ') : '命运之轮转动了', 'loot')
    showResult.value = true
    await Promise.all([loadInfo(), loadHistory(), loadCollection()])
  } catch (e) {
    pushToast((e && e.message) || '抽卡失败', 'error')
  } finally {
    busy.value = false
  }
}

function tarotOfResult(r) {
  return tarotList.find((t) => t.num === r.num) || null
}

const back = () => router.push('/sourceburg')

onMounted(() => { loadInfo(); loadHistory(); loadCollection() })
</script>

<template>
  <div class="gacha">
    <!-- 灰雾氛围头部 -->
    <header class="gacha-hero">
      <button class="btn btn-ghost hero-back" @click="back">← 返回源堡</button>
      <div class="hero-title">
        <h1>命运卡池</h1>
        <p>转动命运之轮 · 集齐二十二张大阿卡纳</p>
      </div>
      <div class="hero-stats">
        <div class="hero-coin">
          <span class="coin-ic">◈</span>
          <span>金币</span>
          <b>{{ game.coins }}</b>
        </div>
        <div class="hero-collect">
          <span>收集</span>
          <b>{{ ownedCount }}</b><i>/ {{ tarotList.length }}</i>
          <div class="collect-bar"><div class="collect-fill" :style="{ width: ownedPercent + '%' }"></div></div>
        </div>
      </div>
    </header>

    <!-- 未登录 -->
    <div class="gacha-login" v-if="!hasUserToken()">
      <div class="login-veil">✦</div>
      <p>踏入灰雾之上，方能窥见命运的轨迹。</p>
      <p class="login-sub">登录后即可抽取大阿卡纳。</p>
    </div>

    <template v-else>
      <div class="gacha-main">
        <!-- 左：抽卡操作区 -->
        <section class="gacha-panel">
          <div class="panel-wheel">
            <span class="wheel-ring">≋</span>
            <span class="wheel-core">✦</span>
          </div>
          <h2 class="panel-title">命运之轮</h2>

          <!-- 概率 -->
          <div class="panel-rates" v-if="info">
            <span v-for="(rate, r) in info.rates" :key="r" class="rate-chip" :style="{ color: RARITY_COLOR[r], borderColor: RARITY_GLOW[r] }">
              {{ RARITY_LABEL[r] }} {{ (rate * 100).toFixed(0) }}%
            </span>
          </div>

          <!-- 保底进度 -->
          <div class="panel-pity" v-if="info">
            <div class="pity-text">
              距传说保底还差 <b>{{ toPity }}</b> 抽
              <span class="pity-hint">（{{ info.softPity }} 抽起概率提升）</span>
            </div>
            <div class="pity-track">
              <div class="pity-fill" :style="{ width: pityPercent + '%' }"></div>
              <div class="pity-soft" :style="{ left: (info.softPity / info.hardPity) * 100 + '%' }"></div>
            </div>
            <div class="pity-refund">重复牌自动折算金币返还</div>
          </div>

          <!-- 按钮 -->
          <div class="panel-actions">
            <button class="btn pull-btn" :disabled="busy" @click="pull(1)">
              <span class="pull-label">单 抽</span>
              <span class="pull-cost">◈ {{ info ? info.pullCost : 100 }}</span>
            </button>
            <button class="btn pull-btn ten" :disabled="busy" @click="pull(10)">
              <span class="pull-label">十 连</span>
              <span class="pull-cost">◈ {{ info ? info.tenPullCost : 900 }}</span>
            </button>
          </div>
          <div class="panel-tip" v-if="busy">命运之轮转动中…</div>
        </section>

        <!-- 右：收集册 -->
        <section class="gacha-album">
          <div class="album-head">
            <h2>大阿卡纳图鉴</h2>
            <span class="album-count">{{ ownedCount }} / {{ tarotList.length }}</span>
          </div>
          <div class="album-grid">
            <div
              v-for="t in tarotList"
              :key="t.num"
              class="card"
              :class="[`r-${rarityOf(t)}`, { owned: ownedOf(t), main: t.name === game.tarotIdentity }]"
              :style="{ '--glow': RARITY_GLOW[rarityOf(t)], '--accent': RARITY_COLOR[rarityOf(t)] }"
            >
              <template v-if="ownedOf(t)">
                <img v-if="t.img" :src="t.img" class="card-img" :alt="t.name" />
                <div class="card-shade"></div>
                <span class="card-roman">{{ t.roman }}</span>
                <span v-if="t.name === game.tarotIdentity" class="card-badge main">本命</span>
                <span v-else-if="countOf(t) > 1" class="card-badge">×{{ countOf(t) }}</span>
                <div class="card-name">{{ t.name }}</div>
              </template>
              <template v-else>
                <div class="card-back">
                  <span class="card-roman dim">{{ t.roman }}</span>
                  <span class="card-question">✦</span>
                  <span class="card-unknown">未收录</span>
                </div>
              </template>
            </div>
          </div>
        </section>
      </div>

      <!-- 历史 -->
      <section class="gacha-history" v-if="history.length">
        <h2>命运轨迹</h2>
        <div class="history-list">
          <div v-for="(h, i) in history" :key="i" class="history-item">
            <span class="history-name">{{ h.itemName }}</span>
            <span class="history-rarity" :style="{ color: RARITY_COLOR[h.rarity] }">{{ RARITY_LABEL[h.rarity] }}</span>
          </div>
        </div>
      </section>
    </template>

    <!-- 抽卡结果弹层 -->
    <transition name="fade">
      <div v-if="showResult" class="result-overlay" @click.self="showResult = false">
        <div class="result-panel">
          <div class="result-head">
            <h2>命运之轮停驻</h2>
            <button class="result-close" @click="showResult = false">收下 ✦</button>
          </div>
          <div class="result-grid" :class="{ single: results.length === 1 }">
            <div
              v-for="(r, i) in results"
              :key="i"
              class="result-card"
              :class="{ dup: r.dup }"
              :style="{ animationDelay: (i * 60) + 'ms', '--glow': RARITY_GLOW[r.rarity], '--accent': RARITY_COLOR[r.rarity] }"
            >
              <img v-if="tarotOfResult(r) && tarotOfResult(r).img" :src="tarotOfResult(r).img" class="result-img" :alt="r.name" />
              <div class="result-name">{{ r.name }}</div>
              <div class="result-rarity" :style="{ color: RARITY_COLOR[r.rarity] }">{{ r.label }}</div>
              <div v-if="r.dup" class="result-dup">重复 · 折算 +{{ r.refund }}</div>
              <div v-else class="result-new">新收录 ✦</div>
            </div>
          </div>
        </div>
      </div>
    </transition>
  </div>
</template>

<style scoped>
.gacha {
  height: 100%;
  overflow-y: auto;
  overflow-x: hidden;
  -webkit-overflow-scrolling: touch;
  background:
    radial-gradient(1100px 520px at 50% -180px, rgba(201, 164, 92, 0.14), transparent 60%),
    radial-gradient(760px 420px at 12% 18%, rgba(90, 122, 154, 0.10), transparent 60%),
    var(--bg);
}

/* ---------- 头部 ---------- */
.gacha-hero {
  position: relative;
  display: flex;
  align-items: center;
  gap: 20px;
  padding: 22px 32px;
  border-bottom: 1px solid rgba(201, 164, 92, 0.18);
  background: linear-gradient(180deg, rgba(35, 32, 39, 0.55), rgba(20, 20, 26, 0.35));
}
.hero-back { flex-shrink: 0; }
.hero-title h1 {
  margin: 0;
  font-family: var(--serif);
  font-size: 26px;
  letter-spacing: 4px;
  color: var(--gold-bright);
  text-shadow: 0 0 18px rgba(201, 164, 92, 0.35);
}
.hero-title p {
  margin: 4px 0 0;
  font-size: 12px;
  letter-spacing: 2px;
  color: var(--muted-light);
}
.hero-stats {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 22px;
}
.hero-coin {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 16px;
  border: 1px solid rgba(201, 164, 92, 0.35);
  border-radius: 999px;
  background: rgba(201, 164, 92, 0.08);
  color: var(--muted-light);
  font-size: 13px;
}
.hero-coin .coin-ic { color: var(--gold); }
.hero-coin b { color: var(--gold-bright); font-size: 17px; }
.hero-collect {
  display: flex;
  align-items: baseline;
  gap: 6px;
  font-size: 13px;
  color: var(--muted-light);
}
.hero-collect b { color: var(--gold-bright); font-size: 22px; font-family: var(--serif); }
.hero-collect i { font-style: normal; color: var(--muted); }
.collect-bar {
  position: absolute;
  margin-top: 30px;
  width: 110px;
  height: 3px;
  border-radius: 3px;
  background: rgba(201, 164, 92, 0.15);
  overflow: hidden;
}
.collect-fill {
  height: 100%;
  background: linear-gradient(90deg, var(--gold-dim), var(--gold-bright));
  transition: width 0.5s ease;
}

/* ---------- 未登录 ---------- */
.gacha-login {
  padding: 90px 24px;
  text-align: center;
  color: var(--muted-light);
}
.login-veil { font-size: 40px; color: var(--gold-dim); animation: spin 8s linear infinite; }
.gacha-login p { margin: 14px 0 0; font-size: 15px; letter-spacing: 1px; }
.login-sub { font-size: 13px; color: var(--muted); }

/* ---------- 主布局 ---------- */
.gacha-main {
  display: grid;
  grid-template-columns: 340px 1fr;
  gap: 24px;
  padding: 24px 32px;
  max-width: 1280px;
  margin: 0 auto;
  align-items: start;
}
@media (max-width: 900px) {
  .gacha-main { grid-template-columns: 1fr; }
  .gacha-panel { position: static; max-height: none; overflow: visible; }
}

/* ---------- 抽卡面板 ---------- */
.gacha-panel {
  position: sticky;
  top: 20px;
  max-height: calc(100vh - 40px);
  overflow-y: auto;
  padding: 26px 22px;
  border: 1px solid rgba(201, 164, 92, 0.22);
  border-radius: 14px;
  background: linear-gradient(180deg, rgba(35, 32, 39, 0.9), rgba(27, 26, 32, 0.9));
  text-align: center;
  box-shadow: 0 14px 40px rgba(0, 0, 0, 0.4);
}
.panel-wheel {
  position: relative;
  width: 84px;
  height: 84px;
  margin: 0 auto 6px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.wheel-ring {
  position: absolute;
  inset: 0;
  font-size: 78px;
  line-height: 1;
  color: var(--gold-dim);
  animation: spin 14s linear infinite;
}
.wheel-core { font-size: 22px; color: var(--gold-bright); text-shadow: 0 0 14px rgba(201, 164, 92, 0.7); }
.panel-title {
  margin: 0 0 18px;
  font-family: var(--serif);
  font-size: 20px;
  letter-spacing: 5px;
  color: var(--gold-bright);
}
.panel-rates {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
  margin-bottom: 18px;
}
.rate-chip {
  padding: 3px 10px;
  font-size: 12px;
  border: 1px solid;
  border-radius: 999px;
  background: rgba(20, 20, 26, 0.5);
}
.panel-pity { margin-bottom: 20px; }
.pity-text { font-size: 13px; color: var(--muted-light); }
.pity-text b { color: var(--gold-bright); font-size: 16px; }
.pity-hint { display: block; margin-top: 3px; font-size: 11px; color: var(--muted); }
.pity-track {
  position: relative;
  height: 8px;
  margin: 12px 0 8px;
  border-radius: 6px;
  background: rgba(201, 164, 92, 0.12);
  overflow: hidden;
}
.pity-fill {
  height: 100%;
  border-radius: 6px;
  background: linear-gradient(90deg, var(--gold-dim), var(--gold-bright));
  transition: width 0.5s ease;
}
.pity-soft {
  position: absolute;
  top: -2px;
  width: 2px;
  height: 12px;
  background: var(--spirit);
  opacity: 0.9;
}
.pity-refund { font-size: 11px; color: var(--muted); letter-spacing: 1px; }
.panel-actions { display: flex; flex-direction: column; gap: 12px; }
.pull-btn {
  width: 100%;
  flex-direction: column;
  padding: 14px 20px;
  border: 1px solid var(--gold);
  border-radius: 12px;
  background: linear-gradient(180deg, rgba(201, 164, 92, 0.18), rgba(201, 164, 92, 0.05));
  color: var(--gold-bright);
  transition: all 0.2s ease;
}
.pull-btn:hover {
  background: linear-gradient(180deg, rgba(201, 164, 92, 0.3), rgba(201, 164, 92, 0.1));
  box-shadow: 0 0 24px rgba(201, 164, 92, 0.35);
  transform: translateY(-1px);
}
.pull-btn.ten {
  border-color: #9a5a7a;
  background: linear-gradient(180deg, rgba(154, 90, 122, 0.22), rgba(154, 90, 122, 0.05));
  color: #e0b8cc;
}
.pull-btn.ten:hover {
  background: linear-gradient(180deg, rgba(154, 90, 122, 0.34), rgba(154, 90, 122, 0.12));
  box-shadow: 0 0 24px rgba(154, 90, 122, 0.4);
}
.pull-label { font-size: 16px; letter-spacing: 6px; font-weight: 600; }
.pull-cost { font-size: 12px; opacity: 0.85; margin-top: 3px; }
.panel-tip { margin-top: 14px; font-size: 12px; color: var(--gold); letter-spacing: 2px; }

/* ---------- 收集册 ---------- */
.gacha-album {
  border: 1px solid rgba(201, 164, 92, 0.18);
  border-radius: 14px;
  padding: 20px;
  background: rgba(20, 20, 26, 0.55);
}
.album-head {
  display: flex;
  align-items: baseline;
  gap: 12px;
  margin-bottom: 16px;
}
.album-head h2 {
  margin: 0;
  font-family: var(--serif);
  font-size: 18px;
  letter-spacing: 3px;
  color: var(--paper);
}
.album-count { font-size: 13px; color: var(--gold); }
.album-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(118px, 1fr));
  gap: 14px;
}

/* 卡牌 */
.card {
  position: relative;
  aspect-ratio: 3 / 5;
  border-radius: 10px;
  overflow: hidden;
  border: 1px solid rgba(138, 138, 146, 0.28);
  background: rgba(27, 26, 32, 0.85);
  transition: transform 0.22s ease, box-shadow 0.22s ease, border-color 0.22s ease;
  cursor: default;
}
.card:hover { transform: translateY(-4px); }
.card.owned { border-color: var(--glow); }
.card.owned:hover { box-shadow: 0 8px 26px var(--glow); }
.card.main {
  border-color: var(--gold);
  box-shadow: 0 0 18px rgba(201, 164, 92, 0.45);
}
.card-img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.card-shade {
  position: absolute;
  inset: 0;
  background: linear-gradient(180deg, transparent 55%, rgba(10, 10, 14, 0.88));
}
.card-roman {
  position: absolute;
  top: 8px;
  left: 10px;
  z-index: 1;
  font-family: var(--serif);
  font-size: 13px;
  color: var(--accent);
  text-shadow: 0 1px 4px #000;
}
.card-badge {
  position: absolute;
  top: 8px;
  right: 8px;
  z-index: 1;
  padding: 2px 7px;
  font-size: 10px;
  border-radius: 999px;
  background: rgba(15, 15, 20, 0.82);
  border: 1px solid var(--accent);
  color: var(--accent);
}
.card-badge.main { background: var(--gold); border-color: var(--gold-bright); color: #14141a; font-weight: 600; }
.card-name {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 8px;
  z-index: 1;
  text-align: center;
  font-size: 13px;
  letter-spacing: 2px;
  color: var(--paper);
  text-shadow: 0 1px 4px #000;
}

/* 未收录卡背 */
.card-back {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  background:
    radial-gradient(circle at 50% 42%, rgba(201, 164, 92, 0.08), transparent 55%),
    repeating-linear-gradient(135deg, rgba(201, 164, 92, 0.04) 0 8px, transparent 8px 16px);
}
.card-roman.dim { position: static; font-size: 20px; color: rgba(138, 138, 146, 0.5); text-shadow: none; }
.card-question { font-size: 26px; color: var(--accent); opacity: 0.55; }
.card-unknown { font-size: 11px; letter-spacing: 2px; color: var(--muted); }

/* ---------- 历史 ---------- */
.gacha-history {
  max-width: 1280px;
  margin: 0 auto 28px;
  padding: 0 32px;
}
.gacha-history h2 {
  margin: 0 0 12px;
  font-family: var(--serif);
  font-size: 16px;
  letter-spacing: 3px;
  color: var(--paper);
}
.history-list {
  border: 1px solid rgba(201, 164, 92, 0.14);
  border-radius: 10px;
  background: rgba(20, 20, 26, 0.5);
  padding: 6px 16px;
}
.history-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 9px 0;
  border-bottom: 1px solid rgba(201, 164, 92, 0.08);
}
.history-item:last-child { border-bottom: none; }
.history-name { font-size: 14px; color: var(--paper); letter-spacing: 1px; }
.history-rarity { font-size: 12px; }

/* ---------- 结果弹层 ---------- */
.result-overlay {
  position: fixed;
  inset: 0;
  z-index: 100;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: rgba(8, 8, 12, 0.82);
  backdrop-filter: blur(6px);
}
.result-panel {
  width: min(880px, 100%);
  max-height: 88vh;
  overflow: auto;
  padding: 26px 28px 30px;
  border: 1px solid rgba(201, 164, 92, 0.4);
  border-radius: 16px;
  background: linear-gradient(180deg, #232027, #14141a);
  box-shadow: 0 20px 70px rgba(0, 0, 0, 0.7);
}
.result-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 20px;
}
.result-head h2 {
  margin: 0;
  font-family: var(--serif);
  font-size: 20px;
  letter-spacing: 4px;
  color: var(--gold-bright);
  text-shadow: 0 0 14px rgba(201, 164, 92, 0.4);
}
.result-close {
  padding: 9px 22px;
  border: 1px solid var(--gold);
  border-radius: 999px;
  background: linear-gradient(180deg, #d6b26a, #b8924a);
  color: #1a160d;
  font-size: 14px;
  letter-spacing: 2px;
  cursor: pointer;
  transition: all 0.2s;
}
.result-close:hover { box-shadow: 0 0 18px rgba(201, 164, 92, 0.5); }
.result-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
  gap: 14px;
}
.result-grid.single { grid-template-columns: minmax(160px, 220px); justify-content: center; }
.result-card {
  position: relative;
  text-align: center;
  padding: 10px 10px 12px;
  border: 1px solid var(--accent);
  border-radius: 12px;
  background: rgba(20, 20, 26, 0.7);
  box-shadow: 0 0 16px var(--glow);
  animation: card-in 0.5s ease both;
}
.result-card.dup { opacity: 0.82; }
.result-img { width: 100%; aspect-ratio: 3 / 5; object-fit: cover; border-radius: 8px; }
.result-name { margin-top: 9px; font-size: 15px; letter-spacing: 2px; color: var(--paper); }
.result-rarity { margin-top: 3px; font-size: 12px; }
.result-dup { margin-top: 4px; font-size: 11px; color: var(--gold); }
.result-new { margin-top: 4px; font-size: 11px; color: var(--spirit); letter-spacing: 1px; }

@keyframes card-in {
  from { opacity: 0; transform: translateY(18px) scale(0.92); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}
@keyframes spin { to { transform: rotate(360deg); } }
@keyframes fade { from { opacity: 0; } to { opacity: 1; } }
.fade-enter-active, .fade-leave-active { transition: opacity 0.25s ease; }
.fade-enter-from, .fade-leave-to { opacity: 0; }
</style>

<script setup>
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { useGame, progressRoute } from '../store/game'
import { worldMapImg, regions, searchPlaces } from '../data/map'

const router = useRouter()
const game = useGame()

const toast = ref('')
let toastTimer = null

function showToast(msg) {
  toast.value = msg
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => (toast.value = ''), 1600)
}
function locked(name) { showToast(`「${name}」尚未开启 · 敬请期待`) }

function goRegion(r) { router.push(`/region/${r.id}`) }

function backToMain() {
  router.push(progressRoute[game.progress] || '/sourceburg')
}
function backToSourceburg() { router.push('/sourceburg') }

// 搜索：输入即实时模糊匹配（支持只输入一部分）
const keyword = ref('')
const hits = computed(() => searchPlaces(keyword.value))
function clearSearch() { keyword.value = '' }
</script>

<template>
  <div class="page map">
    <div class="fog-bg"></div>

    <!-- 顶栏 -->
    <header class="topbar">
      <div class="topbar-left">
        <button class="ctl text" @click="backToMain">← 返回主线</button>
        <button class="ctl text" @click="backToSourceburg">◈ 回源堡</button>
      </div>
      <div class="topbar-title">地 图</div>
      <div class="topbar-right">
        <button class="ctl" @click="locked('菜单')">☰</button>
        <button class="ctl" @click="locked('设置')">⚙</button>
      </div>
    </header>

    <!-- 左右两栏主体 -->
    <div class="map-body">
      <!-- 左栏：世界地图 + 地方简介 -->
      <section class="col map-left">
        <div class="world-box">
          <img :src="worldMapImg" class="world-img" alt="愚者之路世界地图" />
          <button
            v-for="r in regions" :key="r.id"
            class="hotspot"
            :style="{ left: r.pos.x + '%', top: r.pos.y + '%' }"
            @click="goRegion(r)"
          >
            <span class="hs-dot"></span>
            <span class="hs-name">{{ r.name }}</span>
          </button>
        </div>

        <div class="region-list">
          <button v-for="r in regions" :key="r.id" class="region-item" @click="goRegion(r)">
            <span class="ri-name">{{ r.name }}</span>
            <span class="ri-intro">{{ r.intro }}</span>
          </button>
        </div>
      </section>

      <!-- 右栏：搜索框 + 结果 -->
      <aside class="col map-right">
        <div class="search-box">
          <span class="search-icon">🔍</span>
          <input
            class="search-input"
            v-model="keyword"
            placeholder="搜索游戏内地点（支持模糊）…"
          />
          <button v-if="keyword" class="search-clear" @click="clearSearch">×</button>
        </div>

        <div class="search-result">
          <p v-if="!keyword.trim()" class="sr-idle">输入地点名，搜索它在世界中的归属<br /><span>（例如：贝克兰德 / 特里尔 / 白银城）</span></p>
          <template v-else-if="hits.length">
            <div class="sr-count">命中 {{ hits.length }} 个地点</div>
            <button v-for="h in hits" :key="h.place" class="sr-item" @click="goRegion(h.region)">
              <span class="sr-place">{{ h.place }}</span>
              <span class="sr-region">{{ h.region.name }} →</span>
            </button>
          </template>
          <div v-else class="sr-none">未 知</div>
        </div>
      </aside>
    </div>

    <transition name="fade">
      <div class="toast" v-if="toast">{{ toast }}</div>
    </transition>
  </div>
</template>

<style scoped>
.map { display: flex; flex-direction: column; }

/* 顶栏 */
.topbar {
  position: relative; z-index: 2; display: flex; align-items: center; justify-content: space-between;
  gap: 12px; padding: 12px 16px; flex-wrap: wrap;
  border-bottom: 1px solid rgba(201,164,92,0.2); background: rgba(20,20,26,0.5);
}
.topbar-left, .topbar-right { display: flex; align-items: center; gap: 8px; }
.topbar-title { font-size: 18px; color: var(--gold-bright); letter-spacing: 8px; }
.ctl { padding: 6px 10px; font-size: 13px; color: var(--muted-light); border: 1px solid rgba(138,138,146,0.3); border-radius: 7px; transition: transform .18s ease, box-shadow .18s ease, border-color .18s ease, color .18s ease; }
.ctl:hover { transform: translateY(-2px); box-shadow: 0 6px 14px rgba(0,0,0,.35); border-color: rgba(201,164,92,.5); color: var(--gold-bright); }
.ctl.text { letter-spacing: 1px; }

/* 主体 */
.map-body {
  position: relative; z-index: 2; flex: 1; min-height: 0;
  display: grid; grid-template-columns: 60% 40%; gap: 12px; padding: 12px;
}
.col { min-height: 0; display: flex; flex-direction: column; }

/* 左栏 */
.map-left { gap: 12px; }
.world-box {
  position: relative; flex: 1; min-height: 0; border-radius: 12px; overflow: hidden;
  border: 1px solid rgba(201,164,92,0.4); background: #14141a;
  box-shadow: 0 12px 30px rgba(0,0,0,.5);
}
.world-img { width: 100%; height: 100%; object-fit: contain; display: block; background: #0f0f14; }

.hotspot {
  position: absolute; transform: translate(-50%, -50%); z-index: 3;
  display: flex; align-items: center; gap: 4px; padding: 3px 8px 3px 3px;
  border-radius: 20px; background: rgba(20,20,26,0.78); border: 1px solid rgba(201,164,92,0.55);
  color: var(--gold-bright); white-space: nowrap;
  transition: background .18s ease, box-shadow .18s ease, border-color .18s ease, transform .18s ease;
}
.hotspot:hover { background: rgba(35,32,39,0.95); border-color: var(--gold); box-shadow: 0 0 14px rgba(201,164,92,.45); transform: translate(-50%, -50%) scale(1.08); }
.hs-dot { width: 8px; height: 8px; border-radius: 50%; background: var(--gold); box-shadow: 0 0 8px rgba(201,164,92,.8); }
.hs-name { font-size: 11px; letter-spacing: 1px; }

/* 地方简介列表 */
.region-list {
  flex-shrink: 0; max-height: 30%; overflow-y: auto;
  display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px;
}
.region-item {
  display: flex; flex-direction: column; align-items: flex-start; gap: 2px; text-align: left;
  padding: 9px 12px; border-radius: 10px; border: 1px solid rgba(138,138,146,0.3);
  background: rgba(35,32,39,0.7); transition: transform .18s ease, border-color .18s ease, box-shadow .18s ease;
}
.region-item:hover { transform: translateY(-3px); border-color: rgba(201,164,92,.6); box-shadow: 0 8px 18px rgba(0,0,0,.45); }
.ri-name { font-size: 14px; color: var(--gold-bright); letter-spacing: 1px; }
.ri-intro { font-size: 11px; color: var(--muted); line-height: 1.5; }

/* 右栏 */
.map-right {
  background: linear-gradient(180deg, rgba(35,32,39,0.6), rgba(27,26,32,0.6));
  border: 1px solid var(--line); border-radius: 12px; padding: 16px; gap: 14px;
}
.search-box { position: relative; display: flex; align-items: center; }
.search-icon { position: absolute; left: 12px; font-size: 14px; pointer-events: none; opacity: 0.7; }
.search-input {
  width: 100%; padding: 12px 40px 12px 36px; background: rgba(20,20,26,0.7);
  border: 1px solid rgba(201,164,92,0.28); border-radius: 8px; color: var(--paper); font-size: 14px;
  transition: border-color .2s, box-shadow .2s;
}
.search-input:focus { border-color: var(--gold); box-shadow: 0 0 0 3px rgba(201,164,92,0.12); }
.search-input::placeholder { color: #5b5b63; }
.search-clear {
  position: absolute; right: 10px; width: 22px; height: 22px; line-height: 1;
  border-radius: 50%; font-size: 15px; color: var(--muted-light);
  background: rgba(138,138,146,0.25); transition: color .18s ease, background .18s ease;
}
.search-clear:hover { color: var(--paper); background: rgba(138,138,146,0.45); }

.search-result { flex: 1; min-height: 0; overflow-y: auto; display: flex; flex-direction: column; gap: 8px; }
.sr-count { font-size: 12px; color: var(--muted); letter-spacing: 1px; }
.sr-item {
  display: flex; align-items: center; justify-content: space-between; gap: 10px; width: 100%;
  padding: 10px 14px; border-radius: 9px; text-align: left;
  border: 1px solid rgba(138,138,146,0.3); background: rgba(35,32,39,0.7);
  transition: transform .18s ease, border-color .18s ease, box-shadow .18s ease;
}
.sr-item:hover { transform: translateX(3px); border-color: rgba(201,164,92,.6); box-shadow: 0 6px 14px rgba(0,0,0,.4); }
.sr-place { font-size: 15px; color: var(--gold-bright); letter-spacing: 1px; }
.sr-region { font-size: 12px; color: var(--muted); }
.sr-none { flex: 1; display: flex; align-items: center; justify-content: center; font-size: 26px; color: var(--muted); letter-spacing: 8px; }
.sr-idle { font-size: 13px; color: var(--muted); line-height: 1.9; text-align: center; }
.sr-idle span { color: #5b5b63; font-size: 12px; }

.toast {
  position: fixed; top: 18%; left: 50%; transform: translateX(-50%); z-index: 60;
  padding: 12px 22px; background: rgba(20,20,26,0.92); border: 1px solid var(--gold);
  border-radius: 10px; color: var(--gold-bright); font-size: 14px; letter-spacing: 2px;
  box-shadow: 0 8px 30px rgba(0,0,0,0.5);
}

@media (max-width: 900px) {
  .map-body { grid-template-columns: 1fr; overflow-y: auto; }
  .world-box { flex: none; aspect-ratio: 4 / 3; }
  .region-list { max-height: none; }
}
</style>

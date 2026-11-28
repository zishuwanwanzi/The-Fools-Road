<script setup>
import { computed } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { regionById } from '../data/map'

const router = useRouter()
const route = useRoute()

const region = computed(() => regionById(route.params.id))

function backToMap() { router.push('/map') }
function backToSourceburg() { router.push('/sourceburg') }
</script>

<template>
  <div class="page region" v-if="region">
    <div class="fog-bg"></div>

    <!-- 顶栏 -->
    <header class="topbar">
      <div class="topbar-left">
        <button class="ctl text" @click="backToMap">← 返回地图</button>
        <button class="ctl text" @click="backToSourceburg">◈ 回源堡</button>
      </div>
      <div class="topbar-title">{{ region.name }}</div>
      <div class="topbar-right">
        <span class="ctl tag">序列 · {{ region.name }}</span>
      </div>
    </header>

    <!-- 国家地图 + 文档介绍 -->
    <div class="region-body">
      <div class="region-map">
        <img v-if="region.map" :src="region.map" :alt="region.name" />
        <div v-else class="region-ph">
          <div class="ph-mark">✦</div>
          <div class="ph-title">灰雾之上 · 源堡</div>
          <div class="ph-sub">连接所有区域的枢纽，无固定地理坐标</div>
        </div>
      </div>

      <div class="region-doc">
        <section class="doc-block">
          <h3 class="doc-title">定位</h3>
          <p class="doc-text">{{ region.positioning }}</p>
        </section>

        <section class="doc-block">
          <h3 class="doc-title">区域总览</h3>
          <ul class="doc-areas">
            <li v-for="a in region.areas" :key="a.name">
              <span class="da-name">{{ a.name }}</span>
              <span class="da-note">{{ a.note }}</span>
            </li>
          </ul>
        </section>

        <section class="doc-block">
          <h3 class="doc-title">知识覆盖</h3>
          <p class="doc-text">{{ region.knowledge }}</p>
        </section>

        <section class="doc-block" v-if="region.places.length">
          <h3 class="doc-title">可搜索地点</h3>
          <div class="doc-places">
            <span v-for="p in region.places" :key="p" class="dp-chip">{{ p }}</span>
          </div>
        </section>
      </div>
    </div>
  </div>
</template>

<style scoped>
.region { display: flex; flex-direction: column; }

.topbar {
  position: relative; z-index: 2; display: flex; align-items: center; justify-content: space-between;
  gap: 12px; padding: 12px 16px; flex-wrap: wrap;
  border-bottom: 1px solid rgba(201,164,92,0.2); background: rgba(20,20,26,0.5);
}
.topbar-left, .topbar-right { display: flex; align-items: center; gap: 8px; }
.topbar-title { font-size: 18px; color: var(--gold-bright); letter-spacing: 6px; }
.ctl { padding: 6px 10px; font-size: 13px; color: var(--muted-light); border: 1px solid rgba(138,138,146,0.3); border-radius: 7px; transition: transform .18s ease, box-shadow .18s ease, border-color .18s ease, color .18s ease; }
.ctl:hover { transform: translateY(-2px); box-shadow: 0 6px 14px rgba(0,0,0,.35); border-color: rgba(201,164,92,.5); color: var(--gold-bright); }
.ctl.text { letter-spacing: 1px; }
.ctl.tag { color: var(--gold-dim); border-color: rgba(201,164,92,.35); cursor: default; }
.ctl.tag:hover { transform: none; box-shadow: none; color: var(--gold-dim); }

.region-body {
  position: relative; z-index: 2; flex: 1; min-height: 0;
  display: flex; flex-direction: column; padding: 12px; gap: 12px;
}

/* 地图占上 55% */
.region-map {
  flex: 0 0 55%; min-height: 0; border-radius: 12px; overflow: hidden;
  border: 1px solid rgba(201,164,92,0.4); background: #14141a;
  box-shadow: 0 12px 30px rgba(0,0,0,.5);
}
.region-map img { width: 100%; height: 100%; object-fit: contain; display: block; background: #0f0f14; }

.region-ph {
  width: 100%; height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px;
  background: radial-gradient(ellipse at 50% 40%, rgba(201,164,92,0.14), transparent 60%), #0f0f14;
}
.ph-mark { font-size: 32px; color: var(--gold); text-shadow: 0 0 20px rgba(201,164,92,.7); }
.ph-title { font-size: 20px; color: var(--gold-bright); letter-spacing: 4px; }
.ph-sub { font-size: 12px; color: var(--muted); }

/* 文档介绍占 45%，可滚动 */
.region-doc {
  flex: 0 0 45%; min-height: 0; overflow-y: auto;
  background: linear-gradient(180deg, rgba(35,32,39,0.6), rgba(27,26,32,0.6));
  border: 1px solid var(--line); border-radius: 12px; padding: 16px 20px;
}
.doc-block { margin-bottom: 16px; }
.doc-title {
  font-size: 15px; color: var(--gold); letter-spacing: 2px; margin-bottom: 8px;
  padding-bottom: 6px; border-bottom: 1px dashed rgba(201,164,92,0.3);
}
.doc-text { font-size: 14px; color: var(--paper); line-height: 1.9; }

.doc-areas { list-style: none; display: flex; flex-direction: column; gap: 6px; }
.doc-areas li { display: flex; gap: 10px; font-size: 13px; line-height: 1.7; padding: 6px 10px; background: rgba(201,164,92,0.05); border-radius: 6px; }
.da-name { flex-shrink: 0; color: var(--gold-bright); font-weight: 600; }
.da-note { color: var(--muted-light); }

.doc-places { display: flex; flex-wrap: wrap; gap: 8px; }
.dp-chip {
  padding: 5px 12px; border-radius: 16px; font-size: 12px; color: var(--paper);
  border: 1px solid rgba(201,164,92,0.35); background: rgba(201,164,92,0.08); letter-spacing: 1px;
}

@media (max-width: 900px) {
  .region-map { flex: none; aspect-ratio: 16 / 9; }
  .region-doc { flex: none; max-height: 60vh; }
}
</style>

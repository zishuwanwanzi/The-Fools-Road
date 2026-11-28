import { createRouter, createWebHashHistory } from 'vue-router'

const routes = [
  { path: '/', name: 'opening', component: () => import('../views/OpeningView.vue') },
  { path: '/login', name: 'login', component: () => import('../views/LoginView.vue') },
  { path: '/admin', name: 'admin', component: () => import('../views/AdminView.vue') },
  { path: '/guide', name: 'guide', component: () => import('../views/GuideView.vue') },
  { path: '/nickname', name: 'nickname', component: () => import('../views/NicknameView.vue') },
  { path: '/modern-identity', name: 'modern', component: () => import('../views/ModernIdentityView.vue') },
  { path: '/tarot', name: 'tarot', component: () => import('../views/TarotView.vue') },
  { path: '/player-card', name: 'player-card', component: () => import('../views/PlayerCardView.vue') },
  { path: '/mode', name: 'mode', component: () => import('../views/ModeView.vue') },
  { path: '/profession', name: 'profession', component: () => import('../views/ProfessionView.vue') },
  { path: '/prologue', name: 'prologue', component: () => import('../views/PrologueView.vue') },
  { path: '/sourceburg', name: 'sourceburg', component: () => import('../views/SourceburgView.vue') },
  { path: '/prologue-end', name: 'prologue-end', component: () => import('../views/PrologueEndView.vue') },
  { path: '/chapter1', name: 'chapter1', component: () => import('../views/Chapter1View.vue') },
  { path: '/chapter2', name: 'chapter2', component: () => import('../views/Chapter2View.vue') },
  { path: '/chapter3', name: 'chapter3', component: () => import('../views/Chapter3View.vue') },
  { path: '/chapter4', name: 'chapter4', component: () => import('../views/Chapter4View.vue') },
  { path: '/chapter5', name: 'chapter5', component: () => import('../views/Chapter5View.vue') },
  { path: '/chapter6', name: 'chapter6', component: () => import('../views/Chapter6View.vue') },
  { path: '/chapter7', name: 'chapter7', component: () => import('../views/Chapter7View.vue') },
  { path: '/chapter8', name: 'chapter8', component: () => import('../views/Chapter8View.vue') },
  { path: '/chapter-clear', name: 'chapter-clear', component: () => import('../views/ChapterClearView.vue') },
  { path: '/chapter-select', name: 'chapter-select', component: () => import('../views/ChapterSelectView.vue') },
  { path: '/peak-duel', name: 'peak-duel', component: () => import('../views/PeakDuelView.vue') },
  { path: '/community', name: 'community', component: () => import('../views/CommunityView.vue') },
  { path: '/leaderboard', name: 'leaderboard', component: () => import('../views/LeaderboardView.vue') },
  { path: '/history-mirror', name: 'history-mirror', component: () => import('../views/HistoryMirrorView.vue') },
  { path: '/seal-room', name: 'seal-room', component: () => import('../views/SealRoomView.vue') },
  { path: '/astrology', name: 'astrology', component: () => import('../views/AstrologyView.vue') },
  { path: '/ritual-room', name: 'ritual-room', component: () => import('../views/RitualRoomView.vue') },
  { path: '/inventory', name: 'inventory', component: () => import('../views/InventoryView.vue') },
  { path: '/newspaper', name: 'newspaper', component: () => import('../views/NewspaperView.vue') },
  { path: '/newspaper/:id', name: 'newspaper-detail', component: () => import('../views/NewspaperDetailView.vue') },
  { path: '/library', name: 'library', component: () => import('../views/LibraryView.vue') },
  { path: '/library/codex', name: 'library-codex', component: () => import('../views/CodexView.vue') },
  { path: '/library/compendium', name: 'library-compendium', component: () => import('../views/CompendiumView.vue') },
  { path: '/map', name: 'map', component: () => import('../views/MapView.vue') },
  { path: '/region/:id', name: 'region', component: () => import('../views/RegionView.vue') },
  { path: '/:pathMatch(.*)*', redirect: '/' }
]

const router = createRouter({
  history: createWebHashHistory(),
  routes
})

export default router

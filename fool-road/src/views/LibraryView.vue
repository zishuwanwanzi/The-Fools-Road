<script setup>
import { useRouter } from 'vue-router'
import hallImg from '../assets/library/藏书室.png'
import codexImg from '../assets/library/亵渎石板.png'
import compendiumImg from '../assets/library/途径全典.png'
import '../styles/library.css'

const router = useRouter()
const back = () => router.push('/sourceburg')
const openCodex = () => router.push('/library/codex')
const openCompendium = () => router.push('/library/compendium')
</script>

<template>
  <div class="page lb">
    <div class="fog-bg"></div>

    <header class="lb-head">
      <button class="btn btn-ghost lb-back" @click="back">← 返回源堡</button>
      <div class="lb-title">
        <h2>藏书室</h2>
        <p>女祭司 · 塞西莉亚 · 知识之联系</p>
      </div>
    </header>

    <div class="lb-body lb-entrance">
      <figure class="lb-hall">
        <img :src="hallImg" alt="藏书室" />
      </figure>

      <div class="lb-shelf">
        <button class="lb-book" @click="openCodex">
          <img :src="codexImg" alt="亵渎石板" />
          <span class="lb-book-name">
            <b>亵渎石板</b>
            <i>TABLET OF DESECRATION · 知识图谱</i>
          </span>
        </button>
        <button class="lb-book" @click="openCompendium">
          <img :src="compendiumImg" alt="途径全典" />
          <span class="lb-book-name">
            <b>途径全典</b>
            <i>COMPENDIUM OF PATHWAYS · 晋升图鉴</i>
          </span>
        </button>
      </div>
    </div>
  </div>
</template>

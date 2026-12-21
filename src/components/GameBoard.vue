<script setup>
import { computed } from 'vue';
import { SIZE, LETTERS } from '../game/config.js';
import { canPlaceShip } from '../game/board.js';

const props = defineProps({
  title: String,
  grid: Array,
  ships: Array,
  isEnemy: Boolean,
  isPlacing: Boolean,
  hoverPos: Object,
  placingLength: Number,
  isVertical: Boolean
});

const emit = defineEmits(['shot', 'place', 'hover', 'leave', 'rotate']);

// Вычисляем клетки предпросмотра реактивно
const previewMap = computed(() => {
  const map = new Map();
  if (!props.isPlacing || !props.hoverPos || !props.placingLength) return map;

  const { r: row, c: col } = props.hoverPos;
  const valid = canPlaceShip(props.grid, row, col, props.placingLength, props.isVertical);
  const className = valid ? 'preview-valid' : 'preview-invalid';

  for (let i = 0; i < props.placingLength; i++) {
    const r = props.isVertical ? row + i : row;
    const c = props.isVertical ? col : col + i;
    if (r >= 0 && r < SIZE && c >= 0 && c < SIZE) {
      map.set(`${r}-${c}`, className);
    }
  }
  return map;
});

function getCellClasses(r, c, cellData) {
  const classes = ['cell'];
  if (cellData === 'miss') {
    classes.push('miss');
  } else if (typeof cellData === 'object' && cellData !== null) {
    if (!props.isEnemy) classes.push('ship');
    if (cellData.hit) {
      classes.push('hit');
      if (props.ships[cellData.shipIndex]?.sunk) {
        classes.push('sunk');
      }
    }
  }

  const preview = previewMap.value.get(`${r}-${c}`);
  if (preview) classes.push(preview);

  return classes;
}

function handleCellClick(r, c) {
  if (props.isEnemy) emit('shot', r, c);
  else if (props.isPlacing) emit('place', r, c);
}
</script>

<template>
  <div class="board-wrapper">
    <div class="board-title">{{ title }}</div>
    <div
      class="grid"
      :class="{ placing: !isEnemy && isPlacing }"
      @mouseleave="!isEnemy && isPlacing && emit('leave')"
    >
      <div class="label"></div>
      <div v-for="letter in LETTERS" :key="letter" class="label">{{ letter }}</div>

      <template v-for="(row, r) in grid" :key="r">
        <div class="label">{{ r + 1 }}</div>
        <div
          v-for="(cell, c) in row"
          :key="c"
          :class="getCellClasses(r, c, cell)"
          @click="handleCellClick(r, c)"
          @mouseenter="!isEnemy && isPlacing && emit('hover', r, c)"
          @contextmenu.prevent="!isEnemy && isPlacing && emit('rotate')"
        ></div>
      </template>
    </div>
  </div>
</template>

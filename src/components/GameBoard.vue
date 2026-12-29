<script setup lang="ts">
import { computed } from 'vue';
import { SIZE, LETTERS } from '../game/config';
import { canPlaceShip, isShipIntact } from '../game/board';
import type { CellValue, Coord, Grid, Ship } from '../game/types';

const props = defineProps<{
  title: string;
  grid: Grid;
  ships: Ship[];
  isEnemy: boolean;
  isPlacing?: boolean;
  hoverPos?: Coord | null;
  placingLength?: number | null;
  isVertical?: boolean;
  selectedShipIndex?: number | null;
  canSelectShips?: boolean;
}>();

const emit = defineEmits<{
  shot: [r: number, c: number];
  place: [r: number, c: number];
  hover: [r: number, c: number];
  leave: [];
  rotate: [];
  selectShip: [shipIndex: number];
}>();

const previewMap = computed(() => {
  const map = new Map<string, string>();
  if (!props.isPlacing || !props.hoverPos || !props.placingLength) return map;

  const { r: row, c: col } = props.hoverPos;
  const vertical = Boolean(props.isVertical);
  const valid = canPlaceShip(props.grid, row, col, props.placingLength, vertical);
  const className = valid ? 'preview-valid' : 'preview-invalid';

  for (let i = 0; i < props.placingLength; i++) {
    const r = vertical ? row + i : row;
    const c = vertical ? col : col + i;
    if (r >= 0 && r < SIZE && c >= 0 && c < SIZE) {
      map.set(`${r}-${c}`, className);
    }
  }
  return map;
});

function getCellClasses(r: number, c: number, cellData: CellValue): string[] {
  const classes = ['cell'];
  if (cellData === 'miss') {
    classes.push('miss');
  } else if (typeof cellData === 'object' && cellData !== null) {
    if (!props.isEnemy) {
      classes.push('ship');

      const ship = props.ships[cellData.shipIndex];
      if (props.canSelectShips && ship && isShipIntact(props.grid, ship)) {
        classes.push('selectable-ship');
      }
      if (cellData.shipIndex === props.selectedShipIndex) {
        classes.push('selected-ship');
      }
    }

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

function handleCellClick(r: number, c: number): void {
  if (props.isEnemy) {
    emit('shot', r, c);
  } else if (props.isPlacing) {
    emit('place', r, c);
  } else if (props.canSelectShips) {
    const cell = props.grid[r][c];
    if (typeof cell === 'object' && cell !== null) {
      emit('selectShip', cell.shipIndex);
    }
  }
}
</script>

<template>
  <div class="board-wrapper">
    <div class="board-title">{{ title }}</div>
    <div
      class="grid"
      :class="{ enemy: isEnemy, placing: !isEnemy && isPlacing }"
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

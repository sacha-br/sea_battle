<script setup lang="ts">
import type { DockShip, GameState } from '../game/types';

defineProps<{
  gameMode: 'bot' | 'online';
  gameState: GameState;
  isMyReady: boolean;
  isPlacing: boolean;
  isVertical: boolean;
  isFleetReady: boolean;
  isManualMode: boolean;
  dockShips: DockShip[];
  selectedDockIndex: number | null;
}>();

const emit = defineEmits<{
  randomize: [];
  manual: [];
  rotate: [];
  start: [];
  restart: [];
  selectDock: [index: number];
}>();
</script>

<template>
  <div class="controls">
    <template v-if="gameState === 'setup' && !isMyReady">
      <button @click="emit('randomize')">Случайная расстановка</button>
      <button @click="emit('manual')">Ручная расстановка</button>
      <button v-if="isPlacing" @click="emit('rotate')">
        Повернуть ({{ isVertical ? 'Вертикально' : 'Горизонтально' }})
      </button>
      <button :disabled="!isFleetReady" @click="emit('start')">
        {{ gameMode === 'online' ? 'Готов к бою' : 'Начать игру' }}
      </button>
    </template>

    <button v-if="gameState === 'gameOver'" @click="emit('restart')">
      {{ gameMode === 'online' ? 'Сыграть реванш' : 'Новая игра' }}
    </button>
  </div>

  <div v-if="isManualMode && !isMyReady" class="ship-dock">
    <div
      v-for="(ship, idx) in dockShips"
      :key="ship.id"
      class="dock-item"
      :class="{ placed: ship.placed, selected: idx === selectedDockIndex && !ship.placed }"
      @click="emit('selectDock', idx)"
    >
      <div v-for="n in ship.length" :key="n" class="dock-cell"></div>
    </div>
  </div>
</template>

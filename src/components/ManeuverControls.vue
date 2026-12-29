<script setup lang="ts">
import type { MoveDirection } from '../game/types';

defineProps<{
  availableMoves: MoveDirection[];
}>();

const emit = defineEmits<{
  move: [direction: MoveDirection];
  cancel: [];
}>();
</script>

<template>
  <div v-if="availableMoves.length > 0" class="maneuver-controls">
    <span>Сдвинуть корабль:</span>
    <button v-if="availableMoves.includes('up')" @click="emit('move', 'up')">⬆️ Вверх</button>
    <button v-if="availableMoves.includes('down')" @click="emit('move', 'down')">⬇️ Вниз</button>
    <button v-if="availableMoves.includes('left')" @click="emit('move', 'left')">⬅️ Влево</button>
    <button v-if="availableMoves.includes('right')" @click="emit('move', 'right')">➡️ Вправо</button>
    <button class="btn-secondary" @click="emit('cancel')">Отмена</button>
  </div>
</template>

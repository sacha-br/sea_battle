<script setup lang="ts">
import { ref } from 'vue';
import type { GameState } from '../game/types';
import type { PlayerRole } from '../game/firebaseNetwork';

defineProps<{
  gameMode: 'bot' | 'online';
  gameState: GameState;
  roomId: string;
  myRole: PlayerRole;
  isGuestJoined: boolean;
  isOpponentReady: boolean;
  copiedLink: boolean;
}>();

const emit = defineEmits<{
  selectBot: [];
  createRoom: [];
  joinRoom: [code: string];
  copyLink: [];
}>();

const joinCodeInput = ref('');

function handleJoin(): void {
  if (!joinCodeInput.value.trim()) return;
  emit('joinRoom', joinCodeInput.value);
  joinCodeInput.value = '';
}
</script>

<template>
  <div class="mode-bar">
    <button :class="{ active: gameMode === 'bot' }" @click="emit('selectBot')">
      🤖 Против бота
    </button>
    <button
      :class="{ active: gameMode === 'online' && !roomId }"
      @click="emit('createRoom')"
    >
      🌐 Создать комнату
    </button>

    <div v-if="!roomId" class="join-group">
      <input
        v-model="joinCodeInput"
        type="text"
        maxlength="6"
        placeholder="Код комнаты"
        @keyup.enter="handleJoin"
      />
      <button :disabled="!joinCodeInput.trim()" @click="handleJoin">Войти</button>
    </div>
  </div>

  <div v-if="gameMode === 'online' && roomId" class="room-banner">
    <div>
      <strong>Комната:</strong> {{ roomId }} |
      <strong>Роль:</strong> {{ myRole === 'host' ? 'Создатель' : 'Гость' }} |
      <strong>Соперник:</strong>
      <span v-if="!isGuestJoined">Ожидание подключения...</span>
      <span v-else-if="gameState === 'setup'">
        {{ isOpponentReady ? '✅ Готов' : '⏳ Расставляет корабли' }}
      </span>
      <span v-else>В бою</span>
    </div>

    <div class="room-actions">
      <button v-if="myRole === 'host' && !isGuestJoined" @click="emit('copyLink')">
        {{ copiedLink ? '✓ Ссылка скопирована!' : '🔗 Скопировать ссылку' }}
      </button>
      <button class="btn-secondary" @click="emit('selectBot')">Выйти из комнаты</button>
    </div>
  </div>
</template>

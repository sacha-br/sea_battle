<script setup lang="ts">
import { ref } from 'vue';
import type { GameState, RuleSet } from '../game/types';
import type { PlayerRole } from '../game/firebaseNetwork';

const props = defineProps<{
  gameMode: 'bot' | 'online';
  ruleSet: RuleSet;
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
  'update:ruleSet': [value: RuleSet];
}>();

const joinCodeInput = ref('');

function handleJoin(): void {
  if (!joinCodeInput.value.trim()) return;
  emit('joinRoom', joinCodeInput.value);
  joinCodeInput.value = '';
}

function handleRuleChange(event: Event): void {
  const target = event.target as HTMLSelectElement;
  emit('update:ruleSet', target.value as RuleSet);
}
</script>

<template>
  <div class="mode-bar">
    <select
      class="rule-select"
      :value="props.ruleSet"
      :disabled="props.gameState !== 'setup' || Boolean(props.roomId)"
      title="Правила игры"
      @change="handleRuleChange"
    >
      <option value="classic">⚓ Классика</option>
      <option value="maneuver">🧭 Манёвр (сдвиг корабля)</option>
    </select>

    <button :class="{ active: props.gameMode === 'bot' }" @click="emit('selectBot')">
      🤖 Против бота
    </button>

    <button
      :class="{ active: props.gameMode === 'online' && !props.roomId }"
      @click="emit('createRoom')"
    >
      🌐 Создать комнату
    </button>

    <div v-if="!props.roomId" class="join-group">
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

  <div v-if="props.gameMode === 'online' && props.roomId" class="room-banner">
    <div>
      <strong>Комната:</strong> {{ props.roomId }} |
      <strong>Режим:</strong> {{ props.ruleSet === 'maneuver' ? 'Манёвр' : 'Классика' }} |
      <strong>Роль:</strong> {{ props.myRole === 'host' ? 'Создатель' : 'Гость' }} |
      <strong>Соперник:</strong>
      <span v-if="!props.isGuestJoined">Ожидание подключения...</span>
      <span v-else-if="props.gameState === 'setup'">
        {{ props.isOpponentReady ? '✅ Готов' : '⏳ Расставляет корабли' }}
      </span>
      <span v-else>В бою</span>
    </div>

    <div class="room-actions">
      <button v-if="props.myRole === 'host' && !props.isGuestJoined" @click="emit('copyLink')">
        {{ props.copiedLink ? '✓ Ссылка скопирована!' : '🔗 Скопировать ссылку' }}
      </button>
      <button class="btn-secondary" @click="emit('selectBot')">Выйти из комнаты</button>
    </div>
  </div>
</template>

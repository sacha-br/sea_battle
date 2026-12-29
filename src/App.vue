<script setup lang="ts">
import { ref, onMounted } from 'vue';
import type { GameState, RuleSet } from './game/types';
import { useShipPlacement } from './composables/useShipPlacement';
import { useOnlineRoom } from './composables/useOnlineRoom';
import { useBattleEngine } from './composables/useBattleEngine';
import GameBoard from './components/GameBoard.vue';
import MultiplayerHeader from './components/MultiplayerHeader.vue';
import SetupControls from './components/SetupControls.vue';
import ManeuverControls from './components/ManeuverControls.vue';

const DB_URL = import.meta.env.VITE_FIREBASE_DB_URL as string;

const gameMode = ref<'bot' | 'online'>('bot');
const ruleSet = ref<RuleSet>('classic');
const gameState = ref<GameState>('setup');
const statusText = ref('');

const online = useOnlineRoom(DB_URL, {
  onRoomReady: (role, code, roomRuleSet) => {
    gameMode.value = 'online';
    ruleSet.value = roomRuleSet;
    gameState.value = 'setup';
    placement.resetRandomly(true);
    battle.resetEnemyBoard(false);

    const modeLabel = roomRuleSet === 'maneuver' ? 'Манёвр' : 'Классика';
    statusText.value =
      role === 'host'
        ? `Комната ${code} (${modeLabel}) создана! Отправьте ссылку другу и расставьте флот.`
        : `Вы в комнате ${code} (${modeLabel})! Расставьте корабли и нажмите «Готов к бою».`;
  },
  onMatchStart: (firstTurn) => {
    placement.isManualMode.value = false;
    gameState.value = firstTurn === online.myRole.value ? 'playerTurn' : 'enemyTurn';
    statusText.value =
      gameState.value === 'playerTurn'
        ? battle.getTurnPrompt('Бой начался! Ваш первый ход.')
        : 'Бой начался! Ожидание хода соперника...';
  },
  onIncomingAction: (action) => battle.handleIncomingOnlineAction(action),
  onStatus: (text) => (statusText.value = text)
});

const placement = useShipPlacement(
  gameState,
  online.isMyReady,
  (text) => (statusText.value = text)
);

const battle = useBattleEngine({
  gameMode,
  ruleSet,
  gameState,
  playerGrid: placement.playerGrid,
  playerShips: placement.playerShips,
  roomInstance: online.roomInstance,
  onStatus: (text) => (statusText.value = text)
});

function switchToBotMode(): void {
  online.leaveRoom();
  gameMode.value = 'bot';
  gameState.value = 'setup';
  placement.resetRandomly(true);
  battle.resetEnemyBoard(true);
  statusText.value = 'Режим против бота. Расставьте корабли и нажмите «Начать игру».';
}

async function startGame(): Promise<void> {
  if (!placement.isFleetReady.value) return;
  placement.isManualMode.value = false;

  if (gameMode.value === 'bot') {
    gameState.value = 'playerTurn';
    statusText.value = battle.getTurnPrompt('Игра началась!');
  } else {
    await online.confirmReady();
  }
}

async function restartGame(): Promise<void> {
  if (gameMode.value === 'bot') {
    switchToBotMode();
  } else {
    gameState.value = 'setup';
    placement.resetRandomly(true);
    battle.resetEnemyBoard(false);
    await online.resetForRematch();
    statusText.value = 'Новая партия! Расставьте флот и нажмите «Готов к бою».';
  }
}

onMounted(() => {
  const roomParam = new URLSearchParams(window.location.search).get('room');
  if (roomParam) {
    online.joinRoom(roomParam, () => gameState.value === 'setup');
  } else {
    switchToBotMode();
  }
});
</script>

<template>
  <h1>Морской бой</h1>

  <MultiplayerHeader
    v-model:rule-set="ruleSet"
    :game-mode="gameMode"
    :game-state="gameState"
    :room-id="online.roomId.value"
    :my-role="online.myRole.value"
    :is-guest-joined="online.isGuestJoined.value"
    :is-opponent-ready="online.isOpponentReady.value"
    :copied-link="online.copiedLink.value"
    @select-bot="switchToBotMode"
    @create-room="online.createRoom(ruleSet, () => gameState === 'setup')"
    @join-room="(code) => online.joinRoom(code, () => gameState === 'setup')"
    @copy-link="online.copyInviteLink"
  />

  <div id="status">{{ statusText }}</div>

  <SetupControls
    :game-mode="gameMode"
    :game-state="gameState"
    :is-my-ready="online.isMyReady.value"
    :is-placing="placement.isPlacing.value"
    :is-vertical="placement.isVertical.value"
    :is-fleet-ready="placement.isFleetReady.value"
    :is-manual-mode="placement.isManualMode.value"
    :dock-ships="placement.dockShips.value"
    :selected-dock-index="placement.selectedDockIndex.value"
    @randomize="placement.resetRandomly()"
    @manual="placement.startManual"
    @rotate="placement.toggleOrientation"
    @start="startGame"
    @restart="restartGame"
    @select-dock="placement.selectDockShip"
  />

  <ManeuverControls
    :available-moves="battle.availableMoves.value"
    @move="battle.executeShipMove"
    @cancel="battle.cancelShipSelection"
  />

  <div class="boards-container">
    <GameBoard
      title="Ваш флот"
      :grid="placement.playerGrid.value"
      :ships="placement.playerShips.value"
      :is-enemy="false"
      :is-placing="placement.isPlacing.value"
      :hover-pos="placement.hoverPos.value"
      :placing-length="placement.placingLength.value"
      :is-vertical="placement.isVertical.value"
      :selected-ship-index="battle.selectedMoveShipIndex.value"
      :can-select-ships="battle.canSelectShipsToMove.value"
      @hover="(r, c) => (placement.hoverPos.value = { r, c })"
      @leave="placement.hoverPos.value = null"
      @place="placement.handlePlace"
      @rotate="placement.toggleOrientation"
      @select-ship="battle.selectShipToMove"
    />
    <GameBoard
      title="Флот противника"
      :grid="battle.enemyGrid.value"
      :ships="battle.enemyShips.value"
      :is-enemy="true"
      @shot="battle.handlePlayerShot"
    />
  </div>
</template>

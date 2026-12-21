<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { createEmptyGrid, placeShipsRandomly, markSurroundingAsMiss } from './game/board';
import { BotAI } from './game/ai';
import type { GameAction } from './game/firebaseNetwork';
import type { GameState, Grid, Ship } from './game/types';
import { useShipPlacement } from './composables/useShipPlacement';
import { useOnlineRoom } from './composables/useOnlineRoom';
import GameBoard from './components/GameBoard.vue';
import MultiplayerHeader from './components/MultiplayerHeader.vue';
import SetupControls from './components/SetupControls.vue';

const DB_URL = import.meta.env.VITE_FIREBASE_DB_URL as string;
const bot = new BotAI();

const gameMode = ref<'bot' | 'online'>('bot');
const gameState = ref<GameState>('setup');
const statusText = ref('');
const enemyGrid = ref<Grid>([]);
const enemyShips = ref<Ship[]>([]);
const awaitingShotResponse = ref(false);

const online = useOnlineRoom(DB_URL, {
  onRoomReady: (role, code) => {
    gameMode.value = 'online';
    gameState.value = 'setup';
    placement.resetRandomly(true);
    enemyGrid.value = createEmptyGrid();
    enemyShips.value = [];
    statusText.value =
      role === 'host'
        ? `Комната ${code} создана! Отправьте ссылку другу и расставьте флот.`
        : `Вы в комнате ${code}! Расставьте корабли и нажмите «Готов к бою».`;
  },
  onMatchStart: (firstTurn) => {
    placement.isManualMode.value = false;
    gameState.value = firstTurn === online.myRole.value ? 'playerTurn' : 'enemyTurn';
    statusText.value =
      gameState.value === 'playerTurn'
        ? 'Бой начался! Ваш первый ход.'
        : 'Бой начался! Ожидание выстрела соперника...';
  },
  onIncomingAction: handleIncomingOnlineAction,
  onStatus: (text) => (statusText.value = text)
});

const placement = useShipPlacement(gameState, online.isMyReady, (text) => (statusText.value = text));

function switchToBotMode(): void {
  online.leaveRoom();
  gameMode.value = 'bot';
  gameState.value = 'setup';
  awaitingShotResponse.value = false;
  bot.reset();

  placement.resetRandomly(true);
  const eData = placeShipsRandomly();
  enemyGrid.value = eData.grid;
  enemyShips.value = eData.ships;
  statusText.value = 'Режим против бота. Расставьте корабли и нажмите «Начать игру».';
}

async function startGame(): Promise<void> {
  if (!placement.isFleetReady.value) return;
  placement.isManualMode.value = false;

  if (gameMode.value === 'bot') {
    gameState.value = 'playerTurn';
    statusText.value = 'Игра началась! Стреляйте по полю противника.';
  } else {
    await online.confirmReady();
  }
}

async function handlePlayerShot(r: number, c: number): Promise<void> {
  if (gameState.value !== 'playerTurn' || awaitingShotResponse.value) return;
  const cell = enemyGrid.value[r][c];
  if (cell === 'miss' || (cell && cell.hit)) return;

  if (gameMode.value === 'bot') {
    handleBotModeShot(r, c);
  } else if (online.roomInstance.value) {
    awaitingShotResponse.value = true;
    statusText.value = 'Выстрел отправлен...';
    await online.roomInstance.value.sendShot(r, c);
  }
}

function handleBotModeShot(r: number, c: number): void {
  const cell = enemyGrid.value[r][c];
  if (cell && typeof cell === 'object') {
    cell.hit = true;
    const ship = enemyShips.value[cell.shipIndex];
    const isSunk = ship.cells.every(pos => {
      const target = enemyGrid.value[pos.r][pos.c];
      return typeof target === 'object' && target !== null && target.hit;
    });

    if (isSunk) {
      ship.sunk = true;
      markSurroundingAsMiss(enemyGrid.value, ship);
      statusText.value = 'Убил! Ваш ход продолжается.';
    } else {
      statusText.value = 'Попадание! Стреляйте ещё раз.';
    }

    if (enemyShips.value.every(s => s.sunk)) endGame(true);
  } else {
    enemyGrid.value[r][c] = 'miss';
    gameState.value = 'enemyTurn';
    statusText.value = 'Мимо! Ход противника...';
    setTimeout(handleBotTurn, 600);
  }
}

function handleBotTurn(): void {
  if (gameState.value !== 'enemyTurn') return;
  const { r, c } = bot.getNextShot(placement.playerGrid.value);
  const cell = placement.playerGrid.value[r][c];

  if (cell && typeof cell === 'object') {
    cell.hit = true;
    const ship = placement.playerShips.value[cell.shipIndex];
    const isSunk = ship.cells.every(pos => {
      const target = placement.playerGrid.value[pos.r][pos.c];
      return typeof target === 'object' && target !== null && target.hit;
    });

    if (isSunk) {
      ship.sunk = true;
      bot.reset();
      markSurroundingAsMiss(placement.playerGrid.value, ship);
      statusText.value = 'Противник потопил ваш корабль!';
    } else {
      statusText.value = 'Противник попал в ваш корабль!';
      bot.registerHit(r, c);
    }

    if (placement.playerShips.value.every(s => s.sunk)) endGame(false);
    else setTimeout(handleBotTurn, 700);
  } else {
    placement.playerGrid.value[r][c] = 'miss';
    gameState.value = 'playerTurn';
    statusText.value = 'Противник промахнулся. Ваш ход!';
  }
}

async function handleIncomingOnlineAction(action: GameAction): Promise<void> {
  const room = online.roomInstance.value;
  if (!room) return;

  if (action.type === 'SHOT' && action.r !== undefined && action.c !== undefined) {
    const { r, c } = action;
    const cell = placement.playerGrid.value[r][c];

    if (cell && typeof cell === 'object') {
      cell.hit = true;
      const ship = placement.playerShips.value[cell.shipIndex];
      const isSunk = ship.cells.every(pos => {
        const target = placement.playerGrid.value[pos.r][pos.c];
        return typeof target === 'object' && target !== null && target.hit;
      });

      if (isSunk) {
        ship.sunk = true;
        markSurroundingAsMiss(placement.playerGrid.value, ship);
        const allSunk = placement.playerShips.value.every(s => s.sunk);
        await room.sendShotResult(r, c, 'sunk', ship.cells, allSunk);
        if (allSunk) endGame(false);
        else statusText.value = 'Соперник потопил ваш корабль! Его ход продолжается...';
      } else {
        await room.sendShotResult(r, c, 'hit');
        statusText.value = 'Соперник попал в ваш корабль! Его ход продолжается...';
      }
    } else {
      placement.playerGrid.value[r][c] = 'miss';
      await room.sendShotResult(r, c, 'miss');
      gameState.value = 'playerTurn';
      statusText.value = 'Соперник промахнулся! Ваш ход.';
    }
  }

  if (action.type === 'RESULT' && action.r !== undefined && action.c !== undefined) {
    const { r, c, outcome, sunkCells, isGameOver } = action;
    awaitingShotResponse.value = false;

    if (outcome === 'miss') {
      enemyGrid.value[r][c] = 'miss';
      gameState.value = 'enemyTurn';
      statusText.value = 'Мимо! Ход соперника...';
    } else if (outcome === 'hit') {
      enemyGrid.value[r][c] = { shipIndex: -1, hit: true };
      gameState.value = 'playerTurn';
      statusText.value = 'Попадание! Стреляйте ещё раз.';
    } else if (outcome === 'sunk' && sunkCells) {
      const sunkShip: Ship = { cells: sunkCells, sunk: true };
      const idx = enemyShips.value.push(sunkShip) - 1;
      for (const pos of sunkCells) {
        enemyGrid.value[pos.r][pos.c] = { shipIndex: idx, hit: true };
      }
      markSurroundingAsMiss(enemyGrid.value, sunkShip);

      if (isGameOver) endGame(true);
      else {
        gameState.value = 'playerTurn';
        statusText.value = 'Убил! Ваш ход продолжается.';
      }
    }
  }
}

function endGame(playerWon: boolean): void {
  gameState.value = 'gameOver';
  awaitingShotResponse.value = false;
  statusText.value = playerWon
    ? '🎉 Победа! Вы потопили весь флот противника!'
    : '💥 Поражение! Ваш флот уничтожен.';
}

async function restartGame(): Promise<void> {
  if (gameMode.value === 'bot') {
    switchToBotMode();
  } else {
    gameState.value = 'setup';
    placement.resetRandomly(true);
    enemyGrid.value = createEmptyGrid();
    enemyShips.value = [];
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
    :game-mode="gameMode"
    :game-state="gameState"
    :room-id="online.roomId.value"
    :my-role="online.myRole.value"
    :is-guest-joined="online.isGuestJoined.value"
    :is-opponent-ready="online.isOpponentReady.value"
    :copied-link="online.copiedLink.value"
    @select-bot="switchToBotMode"
    @create-room="online.createRoom(() => gameState === 'setup')"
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
      @hover="(r, c) => (placement.hoverPos.value = { r, c })"
      @leave="placement.hoverPos.value = null"
      @place="placement.handlePlace"
      @rotate="placement.toggleOrientation"
    />
    <GameBoard
      title="Флот противника"
      :grid="enemyGrid"
      :ships="enemyShips"
      :is-enemy="true"
      @shot="handlePlayerShot"
    />
  </div>
</template>


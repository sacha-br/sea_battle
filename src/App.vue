<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue';
import { SHIPS_CONFIG } from './game/config.js';
import {
  createEmptyGrid,
  canPlaceShip,
  placeShipOnGrid,
  placeShipsRandomly,
  markSurroundingAsMiss
} from './game/board.js';
import { BotAI } from './game/ai.js';
import GameBoard from './components/GameBoard.vue';

const bot = new BotAI();

const gameState = ref('setup'); // setup, playerTurn, enemyTurn, gameOver
const statusText = ref('');
const playerGrid = ref([]);
const enemyGrid = ref([]);
const playerShips = ref([]);
const enemyShips = ref([]);

// Состояние ручной расстановки
const isManualMode = ref(false);
const dockShips = ref([]);
const selectedDockIndex = ref(null);
const isVertical = ref(false);
const hoverPos = ref(null);

const isPlacing = computed(() =>
  gameState.value === 'setup' && isManualMode.value && selectedDockIndex.value !== null
);

const placingLength = computed(() => {
  if (!isPlacing.value) return null;
  const ship = dockShips.value[selectedDockIndex.value];
  return ship && !ship.placed ? ship.length : null;
});

function setupGame() {
  gameState.value = 'setup';
  isManualMode.value = false;
  bot.reset();

  const pData = placeShipsRandomly();
  playerGrid.value = pData.grid;
  playerShips.value = pData.ships;

  const eData = placeShipsRandomly();
  enemyGrid.value = eData.grid;
  enemyShips.value = eData.ships;

  statusText.value = 'Расставьте корабли (вручную или случайно) и нажмите «Начать игру»';
}

function randomizeShips() {
  if (gameState.value !== 'setup') return;
  isManualMode.value = false;
  const pData = placeShipsRandomly();
  playerGrid.value = pData.grid;
  playerShips.value = pData.ships;
  statusText.value = 'Корабли расставлены случайно. Нажмите «Начать игру».';
}

function startManualPlacement() {
  if (gameState.value !== 'setup') return;
  isManualMode.value = true;
  playerGrid.value = createEmptyGrid();
  playerShips.value = [];
  dockShips.value = SHIPS_CONFIG.map((length, id) => ({ id, length, placed: false }));
  selectedDockIndex.value = 0;
  isVertical.value = false;
  hoverPos.value = null;
  statusText.value = 'Выберите корабль сверху и кликните по своему полю (R — поворот)';
}

function toggleOrientation() {
  if (!isManualMode.value || gameState.value !== 'setup') return;
  isVertical.value = !isVertical.value;
}

function handleManualPlace(row, col) {
  if (!isPlacing.value) return;
  const dockShip = dockShips.value[selectedDockIndex.value];
  if (!dockShip || dockShip.placed) return;

  if (!canPlaceShip(playerGrid.value, row, col, dockShip.length, isVertical.value)) return;

  placeShipOnGrid(playerGrid.value, playerShips.value, row, col, dockShip.length, isVertical.value);
  dockShip.placed = true;

  const nextIndex = dockShips.value.findIndex(s => !s.placed);
  selectedDockIndex.value = nextIndex !== -1 ? nextIndex : null;

  if (selectedDockIndex.value === null) {
    statusText.value = 'Все корабли расставлены! Нажмите «Начать игру».';
  }
}

function startGame() {
  if (playerShips.value.length !== SHIPS_CONFIG.length) return;
  gameState.value = 'playerTurn';
  isManualMode.value = false;
  statusText.value = 'Игра началась! Стреляйте по полю противника.';
}

function handlePlayerShot(r, c) {
  if (gameState.value !== 'playerTurn') return;
  const cell = enemyGrid.value[r][c];
  if (cell === 'miss' || (cell && cell.hit)) return;

  if (cell && typeof cell === 'object') {
    cell.hit = true;
    const ship = enemyShips.value[cell.shipIndex];
    if (ship.cells.every(pos => enemyGrid.value[pos.r][pos.c].hit)) {
      ship.sunk = true;
      markSurroundingAsMiss(enemyGrid.value, ship);
      statusText.value = 'Убил! Ваш ход продолжается.';
    } else {
      statusText.value = 'Попадание! Стреляйте ещё раз.';
    }

    if (enemyShips.value.every(s => s.sunk)) {
      endGame(true);
    }
  } else {
    enemyGrid.value[r][c] = 'miss';
    gameState.value = 'enemyTurn';
    statusText.value = 'Мимо! Ход противника...';
    setTimeout(handleEnemyTurn, 600);
  }
}

function handleEnemyTurn() {
  if (gameState.value !== 'enemyTurn') return;

  const { r, c } = bot.getNextShot(playerGrid.value);
  const cell = playerGrid.value[r][c];

  if (cell && typeof cell === 'object') {
    cell.hit = true;
    const ship = playerShips.value[cell.shipIndex];
    if (ship.cells.every(pos => playerGrid.value[pos.r][pos.c].hit)) {
      ship.sunk = true;
      bot.reset();
      markSurroundingAsMiss(playerGrid.value, ship);
      statusText.value = 'Противник потопил ваш корабль!';
    } else {
      statusText.value = 'Противник попал в ваш корабль!';
      bot.registerHit(r, c);
    }

    if (playerShips.value.every(s => s.sunk)) {
      endGame(false);
    } else {
      setTimeout(handleEnemyTurn, 700);
    }
  } else {
    playerGrid.value[r][c] = 'miss';
    gameState.value = 'playerTurn';
    statusText.value = 'Противник промахнулся. Ваш ход!';
  }
}

function endGame(playerWon) {
  gameState.value = 'gameOver';
  statusText.value = playerWon
    ? '🎉 Победа! Вы потопили весь флот противника!'
    : '💥 Поражение! Ваш флот уничтожен.';
}

function onKeyDown(e) {
  if (e.code === 'KeyR') toggleOrientation();
}

onMounted(() => {
  setupGame();
  window.addEventListener('keydown', onKeyDown);
});

onUnmounted(() => {
  window.removeEventListener('keydown', onKeyDown);
});
</script>

<template>
  <h1>Морской бой</h1>
  <div id="status">{{ statusText }}</div>

  <div class="controls">
    <template v-if="gameState === 'setup'">
      <button @click="randomizeShips">Случайная расстановка</button>
      <button @click="startManualPlacement">Ручная расстановка</button>
      <button v-if="isPlacing" @click="toggleOrientation">
        Повернуть ({{ isVertical ? 'Вертикально' : 'Горизонтально' }})
      </button>
      <button :disabled="playerShips.length !== SHIPS_CONFIG.length" @click="startGame">
        Начать игру
      </button>
    </template>
    <button v-if="gameState === 'gameOver'" @click="setupGame">Новая игра</button>
  </div>

  <div v-if="isManualMode" class="ship-dock">
    <div
      v-for="(ship, idx) in dockShips"
      :key="ship.id"
      class="dock-item"
      :class="{ placed: ship.placed, selected: idx === selectedDockIndex && !ship.placed }"
      @click="!ship.placed && (selectedDockIndex = idx)"
    >
      <div v-for="n in ship.length" :key="n" class="dock-cell"></div>
    </div>
  </div>

  <div class="boards-container">
    <GameBoard
      title="Ваш флот"
      :grid="playerGrid"
      :ships="playerShips"
      :is-enemy="false"
      :is-placing="isPlacing"
      :hover-pos="hoverPos"
      :placing-length="placingLength"
      :is-vertical="isVertical"
      @hover="(r, c) => (hoverPos = { r, c })"
      @leave="hoverPos = null"
      @place="handleManualPlace"
      @rotate="toggleOrientation"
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

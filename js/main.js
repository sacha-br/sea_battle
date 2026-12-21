import { SHIPS_CONFIG } from './config.js';
import {
  createEmptyGrid,
  canPlaceShip,
  placeShipOnGrid,
  placeShipsRandomly,
  markSurroundingAsMiss
} from './board.js';
import { BotAI } from './ai.js';
import {
  renderBoard,
  renderDock,
  clearPreview,
  renderPreview
} from './ui.js';

const bot = new BotAI();

const state = {
  gameState: 'setup', // setup, playerTurn, enemyTurn, gameOver
  playerGrid: [],
  enemyGrid: [],
  playerShips: [],
  enemyShips: [],
  isManualMode: false,
  dockShips: [],
  selectedDockIndex: null,
  isVertical: false,
  hoverPos: null
};

const dom = {
  status: document.getElementById('status'),
  playerBoard: document.getElementById('player-board'),
  enemyBoard: document.getElementById('enemy-board'),
  btnRandomize: document.getElementById('btn-randomize'),
  btnManual: document.getElementById('btn-manual'),
  btnRotate: document.getElementById('btn-rotate'),
  btnStart: document.getElementById('btn-start'),
  btnRestart: document.getElementById('btn-restart'),
  shipDock: document.getElementById('ship-dock')
};

function updatePreview() {
  if (!state.isManualMode || state.selectedDockIndex === null) {
    clearPreview(dom.playerBoard);
    return;
  }
  const ship = state.dockShips[state.selectedDockIndex];
  const length = ship && !ship.placed ? ship.length : null;
  renderPreview(dom.playerBoard, state.playerGrid, state.hoverPos, length, state.isVertical);
}

function updateUI() {
  const isPlacing = state.gameState === 'setup' && state.isManualMode && state.selectedDockIndex !== null;

  renderBoard(dom.playerBoard, state.playerGrid, state.playerShips, {
    isEnemy: false,
    isPlacing,
    handlers: {
      onHover: (r, c) => {
        state.hoverPos = { r, c };
        updatePreview();
      },
      onLeave: () => {
        state.hoverPos = null;
        clearPreview(dom.playerBoard);
      },
      onPlace: handleManualPlace,
      onRotate: toggleOrientation
    }
  });

  renderBoard(dom.enemyBoard, state.enemyGrid, state.enemyShips, {
    isEnemy: true,
    handlers: {
      onShot: handlePlayerShot
    }
  });

  if (isPlacing) {
    updatePreview();
  }
}

function toggleOrientation() {
  if (!state.isManualMode || state.gameState !== 'setup') return;
  state.isVertical = !state.isVertical;
  dom.btnRotate.textContent = state.isVertical
    ? 'Повернуть (Вертикально)'
    : 'Повернуть (Горизонтально)';
  updatePreview();
}

function startManualPlacement() {
  state.isManualMode = true;
  state.playerGrid = createEmptyGrid();
  state.playerShips = [];
  state.dockShips = SHIPS_CONFIG.map((length, id) => ({ id, length, placed: false }));
  state.selectedDockIndex = 0;
  state.isVertical = false;
  state.hoverPos = null;

  dom.shipDock.hidden = false;
  dom.btnRotate.hidden = false;
  dom.btnRotate.textContent = 'Повернуть (Горизонтально)';
  dom.btnStart.disabled = true;
  dom.status.textContent = 'Выберите корабль сверху и кликните по своему полю (R — поворот)';

  renderDock(dom.shipDock, state.dockShips, state.selectedDockIndex, selectDockShip);
  updateUI();
}

function selectDockShip(idx) {
  state.selectedDockIndex = idx;
  renderDock(dom.shipDock, state.dockShips, state.selectedDockIndex, selectDockShip);
  updatePreview();
}

function handleManualPlace(row, col) {
  if (!state.isManualMode || state.gameState !== 'setup' || state.selectedDockIndex === null) return;

  const dockShip = state.dockShips[state.selectedDockIndex];
  if (!dockShip || dockShip.placed) return;

  if (!canPlaceShip(state.playerGrid, row, col, dockShip.length, state.isVertical)) {
    return;
  }

  placeShipOnGrid(state.playerGrid, state.playerShips, row, col, dockShip.length, state.isVertical);
  dockShip.placed = true;

  const nextIndex = state.dockShips.findIndex(s => !s.placed);
  state.selectedDockIndex = nextIndex !== -1 ? nextIndex : null;

  if (state.selectedDockIndex === null) {
    dom.btnStart.disabled = false;
    dom.btnRotate.hidden = true;
    dom.status.textContent = 'Все корабли расставлены! Нажмите «Начать игру».';
  }

  renderDock(dom.shipDock, state.dockShips, state.selectedDockIndex, selectDockShip);
  updateUI();
}

function handlePlayerShot(r, c) {
  if (state.gameState !== 'playerTurn') return;
  const cell = state.enemyGrid[r][c];
  if (cell === 'miss' || (cell && cell.hit)) return;

  if (cell && typeof cell === 'object') {
    cell.hit = true;
    const ship = state.enemyShips[cell.shipIndex];
    if (ship.cells.every(pos => state.enemyGrid[pos.r][pos.c].hit)) {
      ship.sunk = true;
      markSurroundingAsMiss(state.enemyGrid, ship);
      dom.status.textContent = 'Убил! Ваш ход продолжается.';
    } else {
      dom.status.textContent = 'Попадание! Стреляйте ещё раз.';
    }

    updateUI();
    if (state.enemyShips.every(s => s.sunk)) {
      endGame(true);
    }
  } else {
    state.enemyGrid[r][c] = 'miss';
    state.gameState = 'enemyTurn';
    dom.status.textContent = 'Мимо! Ход противника...';
    updateUI();
    setTimeout(handleEnemyTurn, 600);
  }
}

function handleEnemyTurn() {
  if (state.gameState !== 'enemyTurn') return;

  const { r, c } = bot.getNextShot(state.playerGrid);
  const cell = state.playerGrid[r][c];

  if (cell && typeof cell === 'object') {
    cell.hit = true;
    const ship = state.playerShips[cell.shipIndex];
    if (ship.cells.every(pos => state.playerGrid[pos.r][pos.c].hit)) {
      ship.sunk = true;
      bot.reset();
      markSurroundingAsMiss(state.playerGrid, ship);
      dom.status.textContent = 'Противник потопил ваш корабль!';
    } else {
      dom.status.textContent = 'Противник попал в ваш корабль!';
      bot.registerHit(r, c);
    }

    updateUI();
    if (state.playerShips.every(s => s.sunk)) {
      endGame(false);
    } else {
      setTimeout(handleEnemyTurn, 700);
    }
  } else {
    state.playerGrid[r][c] = 'miss';
    state.gameState = 'playerTurn';
    dom.status.textContent = 'Противник промахнулся. Ваш ход!';
    updateUI();
  }
}

function endGame(playerWon) {
  state.gameState = 'gameOver';
  dom.status.textContent = playerWon
    ? '🎉 Победа! Вы потопили весь флот противника!'
    : '💥 Поражение! Ваш флот уничтожен.';
  dom.btnRestart.hidden = false;
}

function setupGame() {
  state.gameState = 'setup';
  state.isManualMode = false;
  bot.reset();

  const pData = placeShipsRandomly();
  state.playerGrid = pData.grid;
  state.playerShips = pData.ships;

  const eData = placeShipsRandomly();
  state.enemyGrid = eData.grid;
  state.enemyShips = eData.ships;

  dom.btnRandomize.hidden = false;
  dom.btnManual.hidden = false;
  dom.btnRotate.hidden = true;
  dom.shipDock.hidden = true;
  dom.btnStart.hidden = false;
  dom.btnStart.disabled = false;
  dom.btnRestart.hidden = true;

  dom.status.textContent = 'Расставьте корабли (вручную или случайно) и нажмите «Начать игру»';
  updateUI();
}

// Инициализация событий
dom.btnRandomize.addEventListener('click', () => {
  if (state.gameState !== 'setup') return;
  state.isManualMode = false;
  dom.shipDock.hidden = true;
  dom.btnRotate.hidden = true;
  dom.btnStart.disabled = false;

  const pData = placeShipsRandomly();
  state.playerGrid = pData.grid;
  state.playerShips = pData.ships;
  dom.status.textContent = 'Корабли расставлены случайно. Нажмите «Начать игру».';
  updateUI();
});

dom.btnManual.addEventListener('click', () => {
  if (state.gameState !== 'setup') return;
  startManualPlacement();
});

dom.btnRotate.addEventListener('click', toggleOrientation);

document.addEventListener('keydown', (e) => {
  if (e.code === 'KeyR') {
    toggleOrientation();
  }
});

dom.btnStart.addEventListener('click', () => {
  if (state.playerShips.length !== SHIPS_CONFIG.length) return;
  state.gameState = 'playerTurn';
  state.isManualMode = false;
  dom.btnRandomize.hidden = true;
  dom.btnManual.hidden = true;
  dom.btnRotate.hidden = true;
  dom.shipDock.hidden = true;
  dom.btnStart.hidden = true;
  dom.status.textContent = 'Игра началась! Стреляйте по полю противника.';
  updateUI();
});

dom.btnRestart.addEventListener('click', setupGame);

setupGame();

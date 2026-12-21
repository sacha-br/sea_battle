const SIZE = 10;
const LETTERS = ['А', 'Б', 'В', 'Г', 'Д', 'Е', 'Ж', 'З', 'И', 'К'];
const SHIPS_CONFIG = new Array(4, 3, 3, 2, 2, 2, 1, 1, 1, 1);

let playerGrid = [];
let enemyGrid = [];
let playerShips = [];
let enemyShips = [];
let gameState = 'setup'; // setup, playerTurn, enemyTurn, gameOver
let aiTargets = [];

const statusEl = document.getElementById('status');
const playerBoardEl = document.getElementById('player-board');
const enemyBoardEl = document.getElementById('enemy-board');
const btnRandomize = document.getElementById('btn-randomize');
const btnStart = document.getElementById('btn-start');
const btnRestart = document.getElementById('btn-restart');

function createEmptyGrid() {
  return Array.from({ length: SIZE }, () => Array(SIZE).fill(null));
}

function canPlaceShip(grid, row, col, length, isVertical) {
  for (let i = 0; i < length; i++) {
    const r = isVertical ? row + i : row;
    const c = isVertical ? col : col + i;
    if (r >= SIZE || c >= SIZE) return false;

    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= 0 && nr < SIZE && nc >= 0 && nc < SIZE) {
          if (grid[nr][nc] !== null) return false;
        }
      }
    }
  }
  return true;
}

function placeShipsRandomly() {
  const grid = createEmptyGrid();
  const ships = [];

  for (const length of SHIPS_CONFIG) {
    let placed = false;
    while (!placed) {
      const isVertical = Math.random() < 0.5;
      const row = Math.floor(Math.random() * SIZE);
      const col = Math.floor(Math.random() * SIZE);

      if (canPlaceShip(grid, row, col, length, isVertical)) {
        const shipCells = [];
        for (let i = 0; i < length; i++) {
          const r = isVertical ? row + i : row;
          const c = isVertical ? col : col + i;
          grid[r][c] = { shipIndex: ships.length, hit: false };
          shipCells.push({ r, c });
        }
        ships.push({ cells: shipCells, sunk: false });
        placed = true;
      }
    }
  }
  return { grid, ships };
}

function createLabel(text) {
  const div = document.createElement('div');
  div.className = 'label';
  div.textContent = text;
  return div;
}

function renderBoard(boardEl, grid, isEnemy) {
  boardEl.innerHTML = '';
  boardEl.appendChild(createLabel(''));
  for (let c = 0; c < SIZE; c++) {
    boardEl.appendChild(createLabel(LETTERS[c]));
  }

  for (let r = 0; r < SIZE; r++) {
    boardEl.appendChild(createLabel(r + 1));
    for (let c = 0; c < SIZE; c++) {
      const cellEl = document.createElement('div');
      cellEl.className = 'cell';
      cellEl.dataset.r = r;
      cellEl.dataset.c = c;

      const cellData = grid[r][c];
      if (cellData) {
        if (cellData === 'miss') {
          cellEl.classList.add('miss');
        } else if (typeof cellData === 'object') {
          if (!isEnemy) cellEl.classList.add('ship');
          if (cellData.hit) {
            cellEl.classList.add('hit');
            const shipList = isEnemy ? enemyShips : playerShips;
            if (shipList[cellData.shipIndex].sunk) {
              cellEl.classList.add('sunk');
            }
          }
        }
      }

      if (isEnemy) {
        cellEl.addEventListener('click', () => handlePlayerShot(r, c));
      }
      boardEl.appendChild(cellEl);
    }
  }
}

function renderBoards() {
  renderBoard(playerBoardEl, playerGrid, false);
  renderBoard(enemyBoardEl, enemyGrid, true);
}

function markSurroundingAsMiss(grid, ship) {
  for (const { r, c } of ship.cells) {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= 0 && nr < SIZE && nc >= 0 && nc < SIZE && grid[nr][nc] === null) {
          grid[nr][nc] = 'miss';
        }
      }
    }
  }
}

function handlePlayerShot(r, c) {
  if (gameState !== 'playerTurn') return;
  const cell = enemyGrid[r][c];
  if (cell === 'miss' || (cell && cell.hit)) return;

  if (cell && typeof cell === 'object') {
    cell.hit = true;
    const ship = enemyShips[cell.shipIndex];
    if (ship.cells.every(pos => enemyGrid[pos.r][pos.c].hit)) {
      ship.sunk = true;
      markSurroundingAsMiss(enemyGrid, ship);
      statusEl.textContent = 'Убил! Ваш ход продолжается.';
    } else {
      statusEl.textContent = 'Попадание! Стреляйте ещё раз.';
    }

    renderBoards();
    if (enemyShips.every(s => s.sunk)) {
      endGame(true);
    }
  } else {
    enemyGrid[r][c] = 'miss';
    gameState = 'enemyTurn';
    statusEl.textContent = 'Мимо! Ход противника...';
    renderBoards();
    setTimeout(handleEnemyTurn, 600);
  }
}

function handleEnemyTurn() {
  if (gameState !== 'enemyTurn') return;

  let r, c;
  while (aiTargets.length > 0) {
    const target = aiTargets.shift();
    if (
      target.r >= 0 && target.r < SIZE &&
      target.c >= 0 && target.c < SIZE &&
      playerGrid[target.r][target.c] !== 'miss' &&
      !(typeof playerGrid[target.r][target.c] === 'object' && playerGrid[target.r][target.c]?.hit)
    ) {
      r = target.r;
      c = target.c;
      break;
    }
  }

  if (r === undefined) {
    do {
      r = Math.floor(Math.random() * SIZE);
      c = Math.floor(Math.random() * SIZE);
    } while (
      playerGrid[r][c] === 'miss' ||
      (typeof playerGrid[r][c] === 'object' && playerGrid[r][c]?.hit)
    );
  }

  const cell = playerGrid[r][c];
  if (cell && typeof cell === 'object') {
    cell.hit = true;
    const ship = playerShips[cell.shipIndex];
    if (ship.cells.every(pos => playerGrid[pos.r][pos.c].hit)) {
      ship.sunk = true;
      aiTargets = [];
      markSurroundingAsMiss(playerGrid, ship);
      statusEl.textContent = 'Противник потопил ваш корабль!';
    } else {
      statusEl.textContent = 'Противник попал в ваш корабль!';
      aiTargets.push(
        { r: r - 1, c },
        { r: r + 1, c },
        { r, c: c - 1 },
        { r, c: c + 1 }
      );
    }

    renderBoards();
    if (playerShips.every(s => s.sunk)) {
      endGame(false);
    } else {
      setTimeout(handleEnemyTurn, 700);
    }
  } else {
    playerGrid[r][c] = 'miss';
    gameState = 'playerTurn';
    statusEl.textContent = 'Противник промахнулся. Ваш ход!';
    renderBoards();
  }
}

function endGame(playerWon) {
  gameState = 'gameOver';
  statusEl.textContent = playerWon
    ? '🎉 Победа! Вы потопили весь флот противника!'
    : '💥 Поражение! Ваш флот уничтожен.';
  btnRestart.hidden = false;
}

function setupGame() {
  gameState = 'setup';
  aiTargets = [];
  const pData = placeShipsRandomly();
  playerGrid = pData.grid;
  playerShips = pData.ships;

  const eData = placeShipsRandomly();
  enemyGrid = eData.grid;
  enemyShips = eData.ships;

  btnRandomize.hidden = false;
  btnStart.hidden = false;
  btnRestart.hidden = true;
  statusEl.textContent = 'Нажмите «Случайная расстановка» или «Начать игру»';
  renderBoards();
}

btnRandomize.addEventListener('click', () => {
  if (gameState !== 'setup') return;
  const pData = placeShipsRandomly();
  playerGrid = pData.grid;
  playerShips = pData.ships;
  renderBoards();
});

btnStart.addEventListener('click', () => {
  gameState = 'playerTurn';
  btnRandomize.hidden = true;
  btnStart.hidden = true;
  statusEl.textContent = 'Игра началась! Стреляйте по полю противника.';
});

btnRestart.addEventListener('click', setupGame);

setupGame();

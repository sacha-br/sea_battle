import { SIZE, SHIPS_CONFIG } from './config';
import type { Coord, Grid, MoveDirection, Ship } from './types';

export function createEmptyGrid(): Grid {
  return Array.from({ length: SIZE }, () => Array<null>(SIZE).fill(null));
}

export function canPlaceShip(
  grid: Grid,
  row: number,
  col: number,
  length: number,
  isVertical: boolean
): boolean {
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

export function placeShipOnGrid(
  grid: Grid,
  ships: Ship[],
  row: number,
  col: number,
  length: number,
  isVertical: boolean
): void {
  const shipCells: Coord[] = [];
  const shipIndex = ships.length;

  for (let i = 0; i < length; i++) {
    const r = isVertical ? row + i : row;
    const c = isVertical ? col : col + i;
    grid[r][c] = { shipIndex, hit: false };
    shipCells.push({ r, c });
  }

  ships.push({ cells: shipCells, sunk: false });
}

export function placeShipsRandomly(): { grid: Grid; ships: Ship[] } {
  const grid = createEmptyGrid();
  const ships: Ship[] = [];

  for (const length of SHIPS_CONFIG) {
    let placed = false;
    while (!placed) {
      const isVertical = Math.random() < 0.5;
      const row = Math.floor(Math.random() * SIZE);
      const col = Math.floor(Math.random() * SIZE);

      if (canPlaceShip(grid, row, col, length, isVertical)) {
        placeShipOnGrid(grid, ships, row, col, length, isVertical);
        placed = true;
      }
    }
  }

  return { grid, ships };
}

export function markSurroundingAsMiss(grid: Grid, ship: Ship): void {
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

export function isShipIntact(grid: Grid, ship: Ship): boolean {
  if (ship.sunk) return false;
  return ship.cells.every(({ r, c }) => {
    const cell = grid[r][c];
    return typeof cell === 'object' && cell !== null && !cell.hit;
  });
}

export function getShipOrientation(ship: Ship): 'horizontal' | 'vertical' | 'single' {
  if (ship.cells.length <= 1) return 'single';
  return ship.cells[0].r === ship.cells[1].r ? 'horizontal' : 'vertical';
}

export function getAvailableMoves(grid: Grid, ships: Ship[], shipIndex: number): MoveDirection[] {
  const ship = ships[shipIndex];
  if (!ship || !isShipIntact(grid, ship)) return [];

  const orientation = getShipOrientation(ship);
  const candidates: MoveDirection[] =
    orientation === 'horizontal'
      ? ['left', 'right']
      : orientation === 'vertical'
      ? ['up', 'down']
      : ['up', 'down', 'left', 'right'];

  return candidates.filter(dir => canMoveShip(grid, ship, shipIndex, dir));
}

export function canMoveShip(
  grid: Grid,
  ship: Ship,
  shipIndex: number,
  direction: MoveDirection
): boolean {
  const dr = direction === 'up' ? -1 : direction === 'down' ? 1 : 0;
  const dc = direction === 'left' ? -1 : direction === 'right' ? 1 : 0;

  for (const { r, c } of ship.cells) {
    const nr = r + dr;
    const nc = c + dc;
    if (nr < 0 || nr >= SIZE || nc < 0 || nc >= SIZE) return false;
    // Нельзя наезжать на промахи
    if (grid[nr][nc] === 'miss') return false;

    // Проверяем окружение 3x3, игнорируя клетки самого двигаемого корабля
    for (let ar = -1; ar <= 1; ar++) {
      for (let ac = -1; ac <= 1; ac++) {
        const checkR = nr + ar;
        const checkC = nc + ac;
        if (checkR >= 0 && checkR < SIZE && checkC >= 0 && checkC < SIZE) {
          const neighbor = grid[checkR][checkC];
          if (typeof neighbor === 'object' && neighbor !== null && neighbor.shipIndex !== shipIndex) {
            return false;
          }
        }
      }
    }
  }
  return true;
}

export function moveShipOnGrid(
  grid: Grid,
  ships: Ship[],
  shipIndex: number,
  direction: MoveDirection
): boolean {
  const ship = ships[shipIndex];
  if (!ship || !canMoveShip(grid, ship, shipIndex, direction)) return false;

  const dr = direction === 'up' ? -1 : direction === 'down' ? 1 : 0;
  const dc = direction === 'left' ? -1 : direction === 'right' ? 1 : 0;

  // Очищаем старые клетки
  for (const { r, c } of ship.cells) {
    grid[r][c] = null;
  }

  // Записываем новые координаты
  const newCells: Coord[] = ship.cells.map(({ r, c }) => ({ r: r + dr, c: c + dc }));
  for (const { r, c } of newCells) {
    grid[r][c] = { shipIndex, hit: false };
  }
  ship.cells = newCells;

  return true;
}
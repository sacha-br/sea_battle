import { SIZE, SHIPS_CONFIG } from './config';
import type { Coord, Grid, Ship } from './types';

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

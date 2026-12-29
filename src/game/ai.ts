import { SIZE } from './config';
import { getAvailableMoves } from './board';
import type { Coord, Grid, MoveDirection, Ship } from './types';

export class BotAI {
  private hitsOnCurrentShip: Coord[] = [];
  private priorityTargets: Coord[] = [];

  reset(): void {
    this.hitsOnCurrentShip = [];
    this.priorityTargets = [];
  }

  getNextShot(playerGrid: Grid): Coord {
    // 1. Добиваем раненый корабль по вычисленным целям
    while (this.priorityTargets.length > 0) {
      const target = this.priorityTargets.shift()!;
      if (this.isValidTarget(playerGrid, target.r, target.c)) {
        return target;
      }
    }

    // 2. Если остались непотопленные попадания (например, игрок сдвинул корабль в режиме Манёвр),
    // перестраиваем цели вокруг них
    if (this.hitsOnCurrentShip.length > 0) {
      this.rebuildTargets(playerGrid);
      while (this.priorityTargets.length > 0) {
        const target = this.priorityTargets.shift()!;
        if (this.isValidTarget(playerGrid, target.r, target.c)) {
          return target;
        }
      }
      // Если вокруг не осталось доступных клеток — сбрасываем фокус
      this.reset();
    }

    // 3. Поиск по шахматной сетке (находит все 2-, 3- и 4-палубные корабли в 2 раза быстрее)
    const checkerboardCells: Coord[] = [];
    const remainingCells: Coord[] = [];

    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        if (this.isValidTarget(playerGrid, r, c)) {
          if ((r + c) % 2 === 0) {
            checkerboardCells.push({ r, c });
          } else {
            remainingCells.push({ r, c });
          }
        }
      }
    }

    const pool = checkerboardCells.length > 0 ? checkerboardCells : remainingCells;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  registerHit(r: number, c: number, playerGrid?: Grid): void {
    this.hitsOnCurrentShip.push({ r, c });
    if (playerGrid) {
      this.rebuildTargets(playerGrid);
    } else {
      this.priorityTargets.push(
        { r: r - 1, c },
        { r: r + 1, c },
        { r, c: c - 1 },
        { r, c: c + 1 }
      );
    }
  }

  // Выбор умного манёвра для бота (отдаёт приоритет крупным целым кораблям)
  chooseManeuver(enemyGrid: Grid, enemyShips: Ship[]): { shipIndex: number; direction: MoveDirection } | null {
    // Если бот прямо сейчас добивает корабль игрока — он сосредоточен на атаке
    if (this.hitsOnCurrentShip.length > 0) return null;

    // Вероятность совершить манёвр: ~25%
    if (Math.random() > 0.25) return null;

    const candidates: { shipIndex: number; length: number; moves: MoveDirection[] }[] = [];

    for (let i = 0; i < enemyShips.length; i++) {
      const moves = getAvailableMoves(enemyGrid, enemyShips, i);
      if (moves.length > 0) {
        candidates.push({
          shipIndex: i,
          length: enemyShips[i].cells.length,
          moves
        });
      }
    }

    if (candidates.length === 0) return null;

    // Сортируем так, чтобы чаще двигать крупные корабли (4 и 3 палубы)
    candidates.sort((a, b) => b.length - a.length);
    const topPool = candidates.slice(0, Math.min(3, candidates.length));
    const chosen = topPool[Math.floor(Math.random() * topPool.length)];
    const direction = chosen.moves[Math.floor(Math.random() * chosen.moves.length)];

    return { shipIndex: chosen.shipIndex, direction };
  }

  private rebuildTargets(grid: Grid): void {
    this.priorityTargets = [];
    if (this.hitsOnCurrentShip.length === 0) return;

    // Если попадание пока одно — проверяем 4 соседние клетки
    if (this.hitsOnCurrentShip.length === 1) {
      const { r, c } = this.hitsOnCurrentShip[0];
      const neighbors: Coord[] = [
        { r: r - 1, c },
        { r: r + 1, c },
        { r, c: c - 1 },
        { r, c: c + 1 }
      ];
      this.priorityTargets = neighbors.filter(p => this.isValidTarget(grid, p.r, p.c));
      return;
    }

    // Если попаданий 2 и больше — определяем ось корабля и бьём строго в торцы
    const first = this.hitsOnCurrentShip[0];
    const second = this.hitsOnCurrentShip[1];
    const isHorizontal = first.r === second.r;

    if (isHorizontal) {
      const row = first.r;
      const cols = this.hitsOnCurrentShip.map(h => h.c);
      const minCol = Math.min(...cols);
      const maxCol = Math.max(...cols);

      const ends: Coord[] = [
        { r: row, c: minCol - 1 },
        { r: row, c: maxCol + 1 }
      ];
      this.priorityTargets = ends.filter(p => this.isValidTarget(grid, p.r, p.c));
    } else {
      const col = first.c;
      const rows = this.hitsOnCurrentShip.map(h => h.r);
      const minRow = Math.min(...rows);
      const maxRow = Math.max(...rows);

      const ends: Coord[] = [
        { r: minRow - 1, c: col },
        { r: maxRow + 1, c: col }
      ];
      this.priorityTargets = ends.filter(p => this.isValidTarget(grid, p.r, p.c));
    }
  }

  private isValidTarget(grid: Grid, r: number, c: number): boolean {
    if (r < 0 || r >= SIZE || c < 0 || c >= SIZE) return false;
    const cell = grid[r][c];
    if (cell === 'miss') return false;
    if (typeof cell === 'object' && cell !== null && cell.hit) return false;
    return true;
  }
}

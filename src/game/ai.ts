import { SIZE } from './config';
import type { Coord, Grid } from './types';

export class BotAI {
  private targets: Coord[] = [];

  reset(): void {
    this.targets = [];
  }

  getNextShot(playerGrid: Grid): Coord {
    while (this.targets.length > 0) {
      const target = this.targets.shift()!;
      if (this.isValidTarget(playerGrid, target.r, target.c)) {
        return target;
      }
    }

    let r: number;
    let c: number;
    do {
      r = Math.floor(Math.random() * SIZE);
      c = Math.floor(Math.random() * SIZE);
    } while (!this.isValidTarget(playerGrid, r, c));

    return { r, c };
  }

  registerHit(r: number, c: number): void {
    this.targets.push(
      { r: r - 1, c },
      { r: r + 1, c },
      { r, c: c - 1 },
      { r, c: c + 1 }
    );
  }

  private isValidTarget(grid: Grid, r: number, c: number): boolean {
    if (r < 0 || r >= SIZE || c < 0 || c >= SIZE) return false;
    const cell = grid[r][c];
    if (cell === 'miss') return false;
    if (typeof cell === 'object' && cell !== null && cell.hit) return false;
    return true;
  }
}

export type RuleSet = 'classic' | 'maneuver';
export type MoveDirection = 'up' | 'down' | 'left' | 'right';

export interface Coord {
  r: number;
  c: number;
}

export interface ShipCellData {
  shipIndex: number;
  hit: boolean;
}

export type CellValue = null | 'miss' | ShipCellData;

export type Grid = CellValue[][];

export interface Ship {
  cells: Coord[];
  sunk: boolean;
}

export interface DockShip {
  id: number;
  length: number;
  placed: boolean;
}

export type GameState = 'setup' | 'playerTurn' | 'enemyTurn' | 'gameOver';

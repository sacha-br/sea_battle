import { ref, computed, type Ref, type ShallowRef } from 'vue';
import {
  createEmptyGrid,
  placeShipsRandomly,
  markSurroundingAsMiss,
  getAvailableMoves,
  moveShipOnGrid
} from '../game/board';
import { BotAI } from '../game/ai';
import type { FirebaseRoom, GameAction } from '../game/firebaseNetwork';
import type { GameState, Grid, MoveDirection, RuleSet, Ship } from '../game/types';

export function useBattleEngine(options: {
  gameMode: Ref<'bot' | 'online'>;
  ruleSet: Ref<RuleSet>;
  gameState: Ref<GameState>;
  playerGrid: Ref<Grid>;
  playerShips: Ref<Ship[]>;
  roomInstance: ShallowRef<FirebaseRoom | null>;
  onStatus: (text: string) => void;
}) {
  const { gameMode, ruleSet, gameState, playerGrid, playerShips, roomInstance, onStatus } = options;

  const bot = new BotAI();
  const enemyGrid = ref<Grid>([]);
  const enemyShips = ref<Ship[]>([]);
  const awaitingShotResponse = ref(false);
  const selectedMoveShipIndex = ref<number | null>(null);

  const canSelectShipsToMove = computed(
    () =>
      ruleSet.value === 'maneuver' &&
      gameState.value === 'playerTurn' &&
      !awaitingShotResponse.value
  );

  const availableMoves = computed<MoveDirection[]>(() => {
    if (!canSelectShipsToMove.value || selectedMoveShipIndex.value === null) return [];
    return getAvailableMoves(playerGrid.value, playerShips.value, selectedMoveShipIndex.value);
  });

  function getTurnPrompt(prefix: string): string {
    return ruleSet.value === 'maneuver'
      ? `${prefix} Стреляйте или кликните по своему целому кораблю для сдвига.`
      : prefix;
  }

  function resetEnemyBoard(populateForBot: boolean): void {
    bot.reset();
    awaitingShotResponse.value = false;
    selectedMoveShipIndex.value = null;

    if (populateForBot) {
      const { grid, ships } = placeShipsRandomly();
      enemyGrid.value = grid;
      enemyShips.value = ships;
    } else {
      enemyGrid.value = createEmptyGrid();
      enemyShips.value = [];
    }
  }

  function selectShipToMove(shipIndex: number): void {
    if (!canSelectShipsToMove.value) return;

    if (selectedMoveShipIndex.value === shipIndex) {
      selectedMoveShipIndex.value = null;
      onStatus(getTurnPrompt('Выбор отменён.'));
      return;
    }

    const moves = getAvailableMoves(playerGrid.value, playerShips.value, shipIndex);
    if (moves.length === 0) {
      selectedMoveShipIndex.value = null;
      onStatus('Этот корабль нельзя сдвинуть (повреждён или заблокирован).');
      return;
    }

    selectedMoveShipIndex.value = shipIndex;
    onStatus('Выберите направление сдвига или выстрелите по врагу.');
  }

  function cancelShipSelection(): void {
    selectedMoveShipIndex.value = null;
    if (gameState.value === 'playerTurn') {
      onStatus(getTurnPrompt('Выбор отменён.'));
    }
  }

  async function executeShipMove(direction: MoveDirection): Promise<void> {
    if (!canSelectShipsToMove.value || selectedMoveShipIndex.value === null) return;

    const moved = moveShipOnGrid(
      playerGrid.value,
      playerShips.value,
      selectedMoveShipIndex.value,
      direction
    );
    if (!moved) return;

    selectedMoveShipIndex.value = null;
    gameState.value = 'enemyTurn';
    onStatus('Вы совершили манёвр! Ход перешёл к противнику...');

    if (gameMode.value === 'bot') {
      setTimeout(handleBotTurn, 600);
    } else if (roomInstance.value) {
      await roomInstance.value.sendShipMoved();
    }
  }

  async function handlePlayerShot(r: number, c: number): Promise<void> {
    if (gameState.value !== 'playerTurn' || awaitingShotResponse.value) return;
    const cell = enemyGrid.value[r][c];
    if (cell === 'miss' || (cell && cell.hit)) return;

    selectedMoveShipIndex.value = null;

    if (gameMode.value === 'bot') {
      handleBotModeShot(r, c);
    } else if (roomInstance.value) {
      awaitingShotResponse.value = true;
      onStatus('Выстрел отправлен...');
      await roomInstance.value.sendShot(r, c);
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
        onStatus('Убил! Ваш ход продолжается.');
      } else {
        onStatus('Попадание! Стреляйте ещё раз.');
      }

      if (enemyShips.value.every(s => s.sunk)) finishMatch(true);
    } else {
      enemyGrid.value[r][c] = 'miss';
      gameState.value = 'enemyTurn';
      onStatus('Мимо! Ход противника...');
      setTimeout(handleBotTurn, 600);
    }
  }

  function handleBotTurn(): void {
    if (gameState.value !== 'enemyTurn') return;

    if (ruleSet.value === 'maneuver') {
      const maneuver = bot.chooseManeuver(enemyGrid.value, enemyShips.value);
      if (
        maneuver &&
        moveShipOnGrid(enemyGrid.value, enemyShips.value, maneuver.shipIndex, maneuver.direction)
      ) {
        gameState.value = 'playerTurn';
        onStatus(getTurnPrompt('Противник совершил манёвр!'));
        return;
      }
    }

    const { r, c } = bot.getNextShot(playerGrid.value);
    const cell = playerGrid.value[r][c];

    if (cell && typeof cell === 'object') {
      cell.hit = true;
      const ship = playerShips.value[cell.shipIndex];
      const isSunk = ship.cells.every(pos => {
        const target = playerGrid.value[pos.r][pos.c];
        return typeof target === 'object' && target !== null && target.hit;
      });

      if (isSunk) {
        ship.sunk = true;
        bot.reset();
        markSurroundingAsMiss(playerGrid.value, ship);
        onStatus('Противник потопил ваш корабль!');
      } else {
        onStatus('Противник попал в ваш корабль!');
        bot.registerHit(r, c, playerGrid.value);
      }

      if (playerShips.value.every(s => s.sunk)) finishMatch(false);
      else setTimeout(handleBotTurn, 700);
    } else {
      playerGrid.value[r][c] = 'miss';
      gameState.value = 'playerTurn';
      onStatus(getTurnPrompt('Противник промахнулся.'));
    }
  }

  async function handleIncomingOnlineAction(action: GameAction): Promise<void> {
    const room = roomInstance.value;
    if (!room) return;

    if (action.type === 'MOVE') {
      gameState.value = 'playerTurn';
      onStatus(getTurnPrompt('Соперник передислоцировал один из кораблей!'));
      return;
    }

    if (action.type === 'SHOT' && action.r !== undefined && action.c !== undefined) {
      const { r, c } = action;
      const cell = playerGrid.value[r][c];

      if (cell && typeof cell === 'object') {
        cell.hit = true;
        const ship = playerShips.value[cell.shipIndex];
        const isSunk = ship.cells.every(pos => {
          const target = playerGrid.value[pos.r][pos.c];
          return typeof target === 'object' && target !== null && target.hit;
        });

        if (isSunk) {
          ship.sunk = true;
          markSurroundingAsMiss(playerGrid.value, ship);
          const allSunk = playerShips.value.every(s => s.sunk);
          await room.sendShotResult(r, c, 'sunk', ship.cells, allSunk);
          if (allSunk) finishMatch(false);
          else onStatus('Соперник потопил ваш корабль! Его ход продолжается...');
        } else {
          await room.sendShotResult(r, c, 'hit');
          onStatus('Соперник попал в ваш корабль! Его ход продолжается...');
        }
      } else {
        playerGrid.value[r][c] = 'miss';
        await room.sendShotResult(r, c, 'miss');
        gameState.value = 'playerTurn';
        onStatus(getTurnPrompt('Соперник промахнулся!'));
      }
    }

    if (action.type === 'RESULT' && action.r !== undefined && action.c !== undefined) {
      const { r, c, outcome, sunkCells, isGameOver } = action;
      awaitingShotResponse.value = false;

      if (outcome === 'miss') {
        enemyGrid.value[r][c] = 'miss';
        gameState.value = 'enemyTurn';
        onStatus('Мимо! Ход соперника...');
      } else if (outcome === 'hit') {
        enemyGrid.value[r][c] = { shipIndex: -1, hit: true };
        gameState.value = 'playerTurn';
        onStatus('Попадание! Стреляйте ещё раз.');
      } else if (outcome === 'sunk' && sunkCells) {
        const sunkShip: Ship = { cells: sunkCells, sunk: true };
        const idx = enemyShips.value.push(sunkShip) - 1;
        for (const pos of sunkCells) {
          enemyGrid.value[pos.r][pos.c] = { shipIndex: idx, hit: true };
        }
        markSurroundingAsMiss(enemyGrid.value, sunkShip);

        if (isGameOver) finishMatch(true);
        else {
          gameState.value = 'playerTurn';
          onStatus('Убил! Ваш ход продолжается.');
        }
      }
    }
  }

  function finishMatch(playerWon: boolean): void {
    gameState.value = 'gameOver';
    selectedMoveShipIndex.value = null;
    awaitingShotResponse.value = false;
    onStatus(
      playerWon
        ? '🎉 Победа! Вы потопили весь флот противника!'
        : '💥 Поражение! Ваш флот уничтожен.'
    );
  }

  return {
    enemyGrid,
    enemyShips,
    selectedMoveShipIndex,
    canSelectShipsToMove,
    availableMoves,
    getTurnPrompt,
    resetEnemyBoard,
    selectShipToMove,
    cancelShipSelection,
    executeShipMove,
    handlePlayerShot,
    handleIncomingOnlineAction
  };
}

import { ref, computed, onMounted, onUnmounted, type Ref } from 'vue';
import { SHIPS_CONFIG } from '../game/config';
import {
  createEmptyGrid,
  canPlaceShip,
  placeShipOnGrid,
  placeShipsRandomly
} from '../game/board';
import type { Coord, DockShip, GameState, Grid, Ship } from '../game/types';

export function useShipPlacement(
  gameState: Ref<GameState>,
  isLocked: Ref<boolean>,
  onStatusChange: (text: string) => void
) {
  const playerGrid = ref<Grid>([]);
  const playerShips = ref<Ship[]>([]);

  const isManualMode = ref(false);
  const dockShips = ref<DockShip[]>([]);
  const selectedDockIndex = ref<number | null>(null);
  const isVertical = ref(false);
  const hoverPos = ref<Coord | null>(null);

  const isPlacing = computed(
    () =>
      gameState.value === 'setup' &&
      !isLocked.value &&
      isManualMode.value &&
      selectedDockIndex.value !== null
  );

  const placingLength = computed<number | null>(() => {
    if (!isPlacing.value || selectedDockIndex.value === null) return null;
    const ship = dockShips.value[selectedDockIndex.value];
    return ship && !ship.placed ? ship.length : null;
  });

  const isFleetReady = computed(() => playerShips.value.length === SHIPS_CONFIG.length);

  function resetRandomly(silent = false): void {
    isManualMode.value = false;
    const { grid, ships } = placeShipsRandomly();
    playerGrid.value = grid;
    playerShips.value = ships;
    if (!silent) {
      onStatusChange('Корабли расставлены случайно.');
    }
  }

  function startManual(): void {
    if (gameState.value !== 'setup' || isLocked.value) return;
    isManualMode.value = true;
    playerGrid.value = createEmptyGrid();
    playerShips.value = [];
    dockShips.value = SHIPS_CONFIG.map((length, id) => ({ id, length, placed: false }));
    selectedDockIndex.value = 0;
    isVertical.value = false;
    hoverPos.value = null;
    onStatusChange('Выберите корабль сверху и кликните по своему полю (R — поворот)');
  }

  function toggleOrientation(): void {
    if (!isManualMode.value || gameState.value !== 'setup' || isLocked.value) return;
    isVertical.value = !isVertical.value;
  }

  function selectDockShip(idx: number): void {
    const ship = dockShips.value[idx];
    if (ship && !ship.placed) {
      selectedDockIndex.value = idx;
    }
  }

  function handlePlace(row: number, col: number): void {
    if (!isPlacing.value || selectedDockIndex.value === null) return;
    const dockShip = dockShips.value[selectedDockIndex.value];
    if (!dockShip || dockShip.placed) return;

    if (!canPlaceShip(playerGrid.value, row, col, dockShip.length, isVertical.value)) return;

    placeShipOnGrid(playerGrid.value, playerShips.value, row, col, dockShip.length, isVertical.value);
    dockShip.placed = true;

    const nextIndex = dockShips.value.findIndex(s => !s.placed);
    selectedDockIndex.value = nextIndex !== -1 ? nextIndex : null;

    if (selectedDockIndex.value === null) {
      onStatusChange('Все корабли расставлены! Можно начинать.');
    }
  }

  function onKeyDown(e: KeyboardEvent): void {
    if (e.code === 'KeyR') toggleOrientation();
  }

  onMounted(() => window.addEventListener('keydown', onKeyDown));
  onUnmounted(() => window.removeEventListener('keydown', onKeyDown));

  return {
    playerGrid,
    playerShips,
    isManualMode,
    dockShips,
    selectedDockIndex,
    isVertical,
    hoverPos,
    isPlacing,
    placingLength,
    isFleetReady,
    resetRandomly,
    startManual,
    toggleOrientation,
    selectDockShip,
    handlePlace
  };
}

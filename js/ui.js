import { SIZE, LETTERS } from './config.js';
import { canPlaceShip } from './board.js';

function createLabel(text) {
  const div = document.createElement('div');
  div.className = 'label';
  div.textContent = text;
  return div;
}

export function renderBoard(boardEl, grid, ships, options = {}) {
  const { isEnemy = false, isPlacing = false, handlers = {} } = options;

  boardEl.innerHTML = '';
  if (!isEnemy) {
    boardEl.classList.toggle('placing', isPlacing);
  }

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
      if (cellData === 'miss') {
        cellEl.classList.add('miss');
      } else if (typeof cellData === 'object' && cellData !== null) {
        if (!isEnemy) cellEl.classList.add('ship');
        if (cellData.hit) {
          cellEl.classList.add('hit');
          if (ships[cellData.shipIndex]?.sunk) {
            cellEl.classList.add('sunk');
          }
        }
      }

      if (isEnemy && handlers.onShot) {
        cellEl.addEventListener('click', () => handlers.onShot(r, c));
      } else if (isPlacing) {
        if (handlers.onHover) {
          cellEl.addEventListener('mouseenter', () => handlers.onHover(r, c));
        }
        if (handlers.onPlace) {
          cellEl.addEventListener('click', () => handlers.onPlace(r, c));
        }
        if (handlers.onRotate) {
          cellEl.addEventListener('contextmenu', (e) => {
            e.preventDefault();
            handlers.onRotate();
          });
        }
      }

      boardEl.appendChild(cellEl);
    }
  }

  if (!isEnemy && isPlacing && handlers.onLeave) {
    boardEl.onmouseleave = handlers.onLeave;
  } else {
    boardEl.onmouseleave = null;
  }
}

export function renderDock(dockEl, dockShips, selectedIndex, onSelect) {
  dockEl.innerHTML = '';
  dockShips.forEach((ship, idx) => {
    const item = document.createElement('div');
    item.className = 'dock-item';
    if (ship.placed) item.classList.add('placed');
    if (idx === selectedIndex && !ship.placed) item.classList.add('selected');

    for (let i = 0; i < ship.length; i++) {
      const cell = document.createElement('div');
      cell.className = 'dock-cell';
      item.appendChild(cell);
    }

    if (!ship.placed) {
      item.addEventListener('click', () => onSelect(idx));
    }

    dockEl.appendChild(item);
  });
}

export function clearPreview(boardEl) {
  boardEl.querySelectorAll('.cell').forEach(cell => {
    cell.classList.remove('preview-valid', 'preview-invalid');
  });
}

export function renderPreview(boardEl, grid, hoverPos, shipLength, isVertical) {
  clearPreview(boardEl);
  if (!hoverPos || !shipLength) return;

  const { r: row, c: col } = hoverPos;
  const valid = canPlaceShip(grid, row, col, shipLength, isVertical);

  for (let i = 0; i < shipLength; i++) {
    const r = isVertical ? row + i : row;
    const c = isVertical ? col : col + i;
    if (r >= 0 && r < SIZE && c >= 0 && c < SIZE) {
      const cellEl = boardEl.querySelector(`.cell[data-r="${r}"][data-c="${c}"]`);
      if (cellEl) {
        cellEl.classList.add(valid ? 'preview-valid' : 'preview-invalid');
      }
    }
  }
}

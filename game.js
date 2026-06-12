/* ============================================================
   TETRIS — Luna Build v1.0
   Vanilla JS, HTML5 Canvas, zero dependencies
   ============================================================ */

// ========== CONSTANTS ==========
const COLS = 10;
const ROWS = 20;
const BLOCK_SIZE = 30;
const NEXT_BLOCK_SIZE = 24;

const COLORS = {
  I: '#00f0f0',
  O: '#f0f000',
  T: '#a000f0',
  S: '#00f000',
  Z: '#f00000',
  J: '#0000f0',
  L: '#f0a000',
  GHOST: 'rgba(255,255,255,0.15)',
  GRID: 'rgba(255,255,255,0.04)',
  BORDER: 'rgba(255,255,255,0.08)'
};

const SHAPES = {
  I: [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]],
  O: [[1,1],[1,1]],
  T: [[0,1,0],[1,1,1],[0,0,0]],
  S: [[0,1,1],[1,1,0],[0,0,0]],
  Z: [[1,1,0],[0,1,1],[0,0,0]],
  J: [[1,0,0],[1,1,1],[0,0,0]],
  L: [[0,0,1],[1,1,1],[0,0,0]]
};

const WALL_KICKS = {
  '0->1': [[0,0],[-1,0],[-1,1],[0,-2],[-1,-2]],
  '1->0': [[0,0],[1,0],[1,-1],[0,2],[1,2]],
  '1->2': [[0,0],[1,0],[1,-1],[0,2],[1,2]],
  '2->1': [[0,0],[-1,0],[-1,1],[0,-2],[-1,-2]],
  '2->3': [[0,0],[1,0],[1,1],[0,-2],[1,-2]],
  '3->2': [[0,0],[-1,0],[-1,-1],[0,2],[-1,2]],
  '3->0': [[0,0],[-1,0],[-1,-1],[0,2],[-1,2]],
  '0->3': [[0,0],[1,0],[1,1],[0,-2],[1,-2]]
};

const I_WALL_KICKS = {
  '0->1': [[0,0],[-2,0],[1,0],[-2,-1],[1,2]],
  '1->0': [[0,0],[2,0],[-1,0],[2,1],[-1,-2]],
  '1->2': [[0,0],[-1,0],[2,0],[-1,2],[2,-1]],
  '2->1': [[0,0],[1,0],[-2,0],[1,-2],[-2,1]],
  '2->3': [[0,0],[2,0],[-1,0],[2,1],[-1,-2]],
  '3->2': [[0,0],[-2,0],[1,0],[-2,-1],[1,2]],
  '3->0': [[0,0],[1,0],[-2,0],[1,-2],[-2,1]],
  '0->3': [[0,0],[-1,0],[2,0],[-1,2],[2,-1]]
};

// ========== GAME STATE ==========
let board = [];
let currentPiece = null;
let nextPiece = null;
let score = 0;
let lines = 0;
let level = 1;
let gameRunning = false;
let gamePaused = false;
let gameOver = false;
let dropCounter = 0;
let lastTime = 0;
let animationId = null;
let softDropping = false;

// ========== DOM ELEMENTS ==========
const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const nextCanvas = document.getElementById('next-canvas');
const nextCtx = nextCanvas.getContext('2d');
const scoreEl = document.getElementById('score');
const levelEl = document.getElementById('level');
const linesEl = document.getElementById('lines');
const overlay = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlay-title');
const overlaySubtitle = document.getElementById('overlay-subtitle');
const btnStart = document.getElementById('btn-start');
const btnPause = document.getElementById('btn-pause');
const btnReset = document.getElementById('btn-reset');
const btnNewGame = document.getElementById('btn-new-game');

// ========== PIECE CLASS ==========
class Piece {
  constructor(type) {
    this.type = type;
    this.shape = SHAPES[type].map(row => [...row]);
    this.color = COLORS[type];
    this.x = Math.floor((COLS - this.shape[0].length) / 2);
    this.y = 0;
    this.rotation = 0;
  }

  clone() {
    const p = new Piece(this.type);
    p.x = this.x;
    p.y = this.y;
    p.rotation = this.rotation;
    p.shape = this.shape.map(row => [...row]);
    return p;
  }
}

// ========== INITIALIZATION ==========
function createBoard() {
  return Array.from({ length: ROWS }, () => Array(COLS).fill(0));
}

function randomPiece() {
  const types = Object.keys(SHAPES);
  const type = types[Math.floor(Math.random() * types.length)];
  return new Piece(type);
}

function initGame() {
  board = createBoard();
  score = 0;
  lines = 0;
  level = 1;
  gameRunning = false;
  gamePaused = false;
  gameOver = false;
  dropCounter = 0;
  currentPiece = null;
  nextPiece = randomPiece();
  updateUI();
  drawBoard();
  drawNext();
  hideOverlay();
}

// ========== COLLISION & MOVEMENT ==========
function isValidPosition(piece, offsetX = 0, offsetY = 0, newShape = null) {
  const shape = newShape || piece.shape;
  for (let y = 0; y < shape.length; y++) {
    for (let x = 0; x < shape[y].length; x++) {
      if (shape[y][x]) {
        const newX = piece.x + x + offsetX;
        const newY = piece.y + y + offsetY;
        if (newX < 0 || newX >= COLS || newY >= ROWS) return false;
        if (newY >= 0 && board[newY][newX]) return false;
      }
    }
  }
  return true;
}

function rotateShape(shape) {
  const N = shape.length;
  const rotated = Array.from({ length: N }, () => Array(N).fill(0));
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      rotated[x][N - 1 - y] = shape[y][x];
    }
  }
  return rotated;
}

function rotatePiece() {
  if (!currentPiece || gamePaused || gameOver) return;
  const rotated = rotateShape(currentPiece.shape);
  const kicks = currentPiece.type === 'I' ? I_WALL_KICKS : WALL_KICKS;
  const key = `${currentPiece.rotation}->${(currentPiece.rotation + 1) % 4}`;
  const tests = kicks[key] || [[0,0]];

  for (const [dx, dy] of tests) {
    if (isValidPosition(currentPiece, dx, dy, rotated)) {
      currentPiece.x += dx;
      currentPiece.y += dy;
      currentPiece.shape = rotated;
      currentPiece.rotation = (currentPiece.rotation + 1) % 4;
      return;
    }
  }
}

function movePiece(dx, dy) {
  if (!currentPiece || gamePaused || gameOver) return false;
  if (isValidPosition(currentPiece, dx, dy)) {
    currentPiece.x += dx;
    currentPiece.y += dy;
    return true;
  }
  return false;
}

function hardDrop() {
  if (!currentPiece || gamePaused || gameOver) return;
  while (movePiece(0, 1)) {
    score += 2;
  }
  lockPiece();
}

function lockPiece() {
  if (!currentPiece) return;
  for (let y = 0; y < currentPiece.shape.length; y++) {
    for (let x = 0; x < currentPiece.shape[y].length; x++) {
      if (currentPiece.shape[y][x]) {
        const boardY = currentPiece.y + y;
        const boardX = currentPiece.x + x;
        if (boardY >= 0) board[boardY][boardX] = currentPiece.type;
      }
    }
  }
  clearLines();
  spawnPiece();
}

function spawnPiece() {
  currentPiece = nextPiece;
  nextPiece = randomPiece();
  if (!isValidPosition(currentPiece)) {
    gameOver = true;
    gameRunning = false;
    showOverlay('GAME OVER', `Pontuação: ${score}`, true);
    return;
  }
  drawNext();
}

// ========== LINE CLEARING ==========
function clearLines() {
  let linesCleared = 0;
  for (let y = ROWS - 1; y >= 0; y--) {
    if (board[y].every(cell => cell !== 0)) {
      board.splice(y, 1);
      board.unshift(Array(COLS).fill(0));
      linesCleared++;
      y++;
    }
  }
  if (linesCleared > 0) {
    const points = [0, 100, 300, 500, 800];
    score += points[linesCleared] * level;
    lines += linesCleared;
    level = Math.floor(lines / 10) + 1;
    updateUI();
  }
}

// ========== DROP LOGIC ==========
function getDropInterval() {
  return Math.max(100, 1000 - (level - 1) * 80);
}

function update(time = 0) {
  if (!gameRunning || gamePaused || gameOver) return;

  const deltaTime = time - lastTime;
  lastTime = time;

  const interval = softDropping ? getDropInterval() / 8 : getDropInterval();
  dropCounter += deltaTime;

  if (dropCounter > interval) {
    if (!movePiece(0, 1)) {
      lockPiece();
    }
    dropCounter = 0;
  }

  draw();
  animationId = requestAnimationFrame(update);
}

// ========== DRAWING ==========
function drawBlock(ctx, x, y, size, color, ghost = false) {
  if (ghost) {
    ctx.fillStyle = COLORS.GHOST;
    ctx.fillRect(x, y, size, size);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, size - 2, size - 2);
    return;
  }

  ctx.fillStyle = color;
  ctx.fillRect(x, y, size, size);

  // Inner highlight
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(x, y, size, 3);
  ctx.fillRect(x, y, 3, size);

  // Inner shadow
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.fillRect(x + size - 3, y, 3, size);
  ctx.fillRect(x, y + size - 3, size, 3);

  // Border
  ctx.strokeStyle = 'rgba(0,0,0,0.4)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, size, size);
}

function drawBoard() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Grid lines
  ctx.strokeStyle = COLORS.GRID;
  ctx.lineWidth = 1;
  for (let x = 0; x <= COLS; x++) {
    ctx.beginPath();
    ctx.moveTo(x * BLOCK_SIZE, 0);
    ctx.lineTo(x * BLOCK_SIZE, canvas.height);
    ctx.stroke();
  }
  for (let y = 0; y <= ROWS; y++) {
    ctx.beginPath();
    ctx.moveTo(0, y * BLOCK_SIZE);
    ctx.lineTo(canvas.width, y * BLOCK_SIZE);
    ctx.stroke();
  }

  // Board cells
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (board[y][x]) {
        drawBlock(ctx, x * BLOCK_SIZE, y * BLOCK_SIZE, BLOCK_SIZE, COLORS[board[y][x]]);
      }
    }
  }
}

function drawGhost() {
  if (!currentPiece) return;
  const ghost = currentPiece.clone();
  while (isValidPosition(ghost, 0, 1)) {
    ghost.y++;
  }
  for (let y = 0; y < ghost.shape.length; y++) {
    for (let x = 0; x < ghost.shape[y].length; x++) {
      if (ghost.shape[y][x]) {
        drawBlock(ctx, (ghost.x + x) * BLOCK_SIZE, (ghost.y + y) * BLOCK_SIZE, BLOCK_SIZE, currentPiece.color, true);
      }
    }
  }
}

function drawPiece() {
  if (!currentPiece) return;
  for (let y = 0; y < currentPiece.shape.length; y++) {
    for (let x = 0; x < currentPiece.shape[y].length; x++) {
      if (currentPiece.shape[y][x]) {
        drawBlock(ctx, (currentPiece.x + x) * BLOCK_SIZE, (currentPiece.y + y) * BLOCK_SIZE, BLOCK_SIZE, currentPiece.color);
      }
    }
  }
}

function drawNext() {
  nextCtx.clearRect(0, 0, nextCanvas.width, nextCanvas.height);
  if (!nextPiece) return;
  const offsetX = (nextCanvas.width - nextPiece.shape[0].length * NEXT_BLOCK_SIZE) / 2;
  const offsetY = (nextCanvas.height - nextPiece.shape.length * NEXT_BLOCK_SIZE) / 2;
  for (let y = 0; y < nextPiece.shape.length; y++) {
    for (let x = 0; x < nextPiece.shape[y].length; x++) {
      if (nextPiece.shape[y][x]) {
        drawBlock(nextCtx, offsetX + x * NEXT_BLOCK_SIZE, offsetY + y * NEXT_BLOCK_SIZE, NEXT_BLOCK_SIZE, nextPiece.color);
      }
    }
  }
}

function draw() {
  drawBoard();
  drawGhost();
  drawPiece();
}

// ========== UI ==========
function updateUI() {
  scoreEl.textContent = score.toLocaleString();
  levelEl.textContent = level;
  linesEl.textContent = lines;
}

function showOverlay(title, subtitle, showButton = false) {
  overlayTitle.textContent = title;
  overlaySubtitle.textContent = subtitle;
  btnNewGame.style.display = showButton ? 'inline-block' : 'none';
  overlay.classList.remove('hidden');
}

function hideOverlay() {
  overlay.classList.add('hidden');
}

// ========== GAME CONTROL ==========
function startGame() {
  if (gameRunning) return;
  if (gameOver) initGame();
  gameRunning = true;
  gamePaused = false;
  gameOver = false;
  if (!currentPiece) spawnPiece();
  hideOverlay();
  lastTime = performance.now();
  dropCounter = 0;
  animationId = requestAnimationFrame(update);
}

function pauseGame() {
  if (!gameRunning || gameOver) return;
  gamePaused = !gamePaused;
  if (gamePaused) {
    cancelAnimationFrame(animationId);
    showOverlay('PAUSADO', 'Pressione P para continuar');
  } else {
    hideOverlay();
    lastTime = performance.now();
    dropCounter = 0;
    animationId = requestAnimationFrame(update);
  }
}

function resetGame() {
  cancelAnimationFrame(animationId);
  initGame();
  showOverlay('TETRIS', 'Pressione Iniciar ou Space para jogar');
}

// ========== INPUT ==========
function handleKey(e) {
  if (e.key === 'p' || e.key === 'P') {
    pauseGame();
    return;
  }
  if (!gameRunning || gamePaused || gameOver) {
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      startGame();
    }
    return;
  }

  switch (e.key) {
    case 'ArrowLeft':
    case 'a':
      e.preventDefault();
      movePiece(-1, 0);
      break;
    case 'ArrowRight':
    case 'd':
      e.preventDefault();
      movePiece(1, 0);
      break;
    case 'ArrowDown':
    case 's':
      e.preventDefault();
      softDropping = true;
      break;
    case 'ArrowUp':
    case 'w':
      e.preventDefault();
      rotatePiece();
      break;
    case ' ':
      e.preventDefault();
      hardDrop();
      break;
  }
  draw();
}

function handleKeyUp(e) {
  if (e.key === 'ArrowDown' || e.key === 's') {
    softDropping = false;
  }
}

// ========== MOBILE CONTROLS ==========
document.getElementById('btn-left').addEventListener('click', () => {
  if (gameRunning && !gamePaused && !gameOver) { movePiece(-1, 0); draw(); }
});
document.getElementById('btn-right').addEventListener('click', () => {
  if (gameRunning && !gamePaused && !gameOver) { movePiece(1, 0); draw(); }
});
document.getElementById('btn-rotate').addEventListener('click', () => {
  if (gameRunning && !gamePaused && !gameOver) { rotatePiece(); draw(); }
});
document.getElementById('btn-down').addEventListener('click', () => {
  if (gameRunning && !gamePaused && !gameOver) { movePiece(0, 1); draw(); }
});
document.getElementById('btn-drop').addEventListener('click', () => {
  if (gameRunning && !gamePaused && !gameOver) { hardDrop(); draw(); }
});

// ========== BUTTON LISTENERS ==========
btnStart.addEventListener('click', startGame);
btnPause.addEventListener('click', pauseGame);
btnReset.addEventListener('click', resetGame);
btnNewGame.addEventListener('click', () => {
  initGame();
  startGame();
});

// ========== KEYBOARD ==========
document.addEventListener('keydown', handleKey);
document.addEventListener('keyup', handleKeyUp);

// ========== INIT ==========
initGame();
showOverlay('TETRIS', 'Pressione Iniciar ou Space para jogar 🎮');

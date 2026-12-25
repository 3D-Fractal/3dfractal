// a1 is 0. Positive pieces are white and move towards rank eight.
export const PAWN = 1, KNIGHT = 2, BISHOP = 3, ROOK = 4, QUEEN = 5, KING = 6;
const letters = ' pnbrqk';
const start = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const rights = [2,0,0,0,3,0,0,1, ...Array(48).fill(0), 8,0,0,0,12,0,0,4];
export const name = i => 'abcdefgh'[i % 8] + (1 + (i >> 3));
export const square = s => 'abcdefgh'.indexOf(s[0]) + (Number(s[1])-1)*8;
export const notation = move => name(move.from) + name(move.to) + (letters[move.promotion] || '');

function parse(fen) {
  const [rows, side, castles, target, half] = fen.split(' ');
  const board = [];
  for (const row of rows.split('/').reverse()) {
    for (const c of row) {
      if (+c) board.push(...Array(+c).fill(0));
      else board.push(letters.indexOf(c.toLowerCase()) * (c === c.toUpperCase() ? 1 : -1));
    }
  }
  const castle = [...'KQkq'].reduce((mask, c, i) => mask | (castles.includes(c) ? 1 << i : 0), 0);
  return { board, turn:side === 'w' ? 1 : -1, castle, ep:target === '-' ? -1 : square(target), half:+half };
}

// Precompute each ray to the edge of the board and the knight destinations.
const directions = [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
const leaps = [[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]];
function ray(i,[dx,dy]) {
  const cells = [];
  for (let x=i%8+dx, y=(i>>3)+dy; x>=0 && x<8 && y>=0 && y<8; x+=dx,y+=dy)
    cells.push(x+y*8);
  return cells;
}
const rays = Array.from({length:64}, (_, i) => directions.map(dir => ray(i,dir)));
const knights = Array.from({length:64}, (_, i) => leaps.flatMap(dir => ray(i,dir).slice(0,1)));

export function attacked(board, i, side) {
  for (const from of knights[i]) if (board[from] === side*KNIGHT) return true;
  for (let j=0; j<8; j++) {
    const line = rays[i][j];
    for (const from of line) {
      const piece = board[from]*side;
      if (!piece) continue;
      if (piece === QUEEN || piece === (j<4 ? ROOK : BISHOP)) return true;
      if (from === line[0] && (piece === KING || (piece === PAWN && j>=4 && (i-from)*side>0))) return true;
      break;
    }
  }
  return false;
}

export function inCheck({board, turn}) {
  return attacked(board, board.indexOf(KING*turn), -turn);
}

function moveBoard(position, {from, to, promotion}) {
  const {turn, ep} = position;
  const board = position.board.slice();
  const piece = board[from];
  board[from] = 0;
  board[to] = promotion ? promotion*turn : piece;
  if (piece === PAWN*turn && to === ep) board[to-8*turn] = 0;
  if (piece === KING*turn && Math.abs(to-from) === 2) {
    board[to>from ? from+3 : from-4] = 0;
    board[(from+to)/2] = ROOK*turn;
  }
  return board;
}

export function after(position, move) {
  const {board, turn, castle, half} = position, {from,to} = move;
  const pawn = board[from] === PAWN*turn;
  return {
    board:moveBoard(position,move), turn:-turn, castle:castle & ~(rights[from] | rights[to]),
    ep:pawn && Math.abs(from-to) === 16 ? (from+to)/2 : -1,
    half:pawn || board[to] ? 0 : half+1,
  };
}

export function legalMoves(position) {
  const {board, turn, castle, ep} = position;
  const king = board.indexOf(KING*turn);
  const moves = [];
  function add(from, to, promotion) {
    const move = {from,to,promotion};
    // This also removes the captured pawn before checking en passant pins.
    if (!attacked(moveBoard(position,move), from === king ? to : king, -turn)) moves.push(move);
  }
  function pawn(from,to) {
    if (to<8 || to>=56) for (const piece of [QUEEN,ROOK,BISHOP,KNIGHT]) add(from,to,piece);
    else add(from,to);
  }
  for (let from=0; from<64; from++) {
    const type = board[from]*turn;
    if (type<=0) continue;
    if (type === PAWN) {
      const next = from+turn*8;
      if (!board[next]) {
        pawn(from,next);
        if ((from>>3) === (turn>0 ? 1 : 6) && !board[next+turn*8]) add(from,next+turn*8);
      }
      for (const to of [next-1,next+1]) {
        if (Math.abs(to%8 - from%8) !== 1) continue;
        if (board[to]*turn<0 || (to === ep && board[to-turn*8] === -turn*PAWN)) pawn(from,to);
      }
    } else if (type === KNIGHT) {
      for (const to of knights[from]) if (board[to]*turn<=0) add(from,to);
    } else {
      for (let j=type===BISHOP?4:0; j<(type===ROOK?4:8); j++) {
        for (const to of rays[from][j]) {
          if (board[to]*turn<=0) add(from,to);
          if (board[to] || type === KING) break;
        }
      }
      if (type !== KING || !(castle & rights[king]) || inCheck(position)) continue;
      for (const dir of [-1,1]) {
        const rook = from + (dir<0 ? -4 : 3);
        if (!(castle & rights[rook]) || board[rook] !== turn*ROOK) continue;
        if (board[from+dir] || board[from+2*dir] || (dir<0 && board[from-3])) continue;
        if (!attacked(board,from+dir,-turn)) add(from,from+2*dir);
      }
    }
  }
  return moves;
}

export function insufficient(board) {
  let minors = 0, bishopColors = 0, knight = false;
  for (let i=0; i<64; i++) {
    const type = Math.abs(board[i]);
    if (!type || type === KING) continue;
    if (type === KNIGHT) knight = true;
    else if (type === BISHOP) bishopColors |= 1 << ((i + (i>>3)) % 2);
    else return false;
    minors++;
  }
  return minors<2 || (!knight && bishopColors !== 3);
}

// Positions repeat only if the same moves are available. An en passant
// target that no pawn can legally capture does not distinguish two positions.
function keyOf(position, moves) {
  const {board, turn, castle, ep} = position;
  const canTake = ep>=0 && moves.some(m => m.to === ep && board[m.from] === turn*PAWN);
  return [board.join(','), turn, castle, canTake ? ep : '-'].join('/');
}

export class Chess {
  constructor(fen = start) {
    this.initial = fen;
    this.stack = [];
    this.set(parse(fen));
  }
  set(position) {
    this.position = position;
    this.moves = legalMoves(position);
    this.check = inCheck(position);
    this.key = keyOf(position,this.moves);
    this.result = !this.moves.length ? (this.check ? 'mate' : 'stalemate')
      : insufficient(position.board) ? 'material'
      : position.half>=100 ? 'fifty'
      : this.stack.filter(entry => entry.key === this.key).length>=2 ? 'repetition' : '';
  }
  get board() { return this.position.board; }
  get turn() { return this.position.turn; }
  get last() { return this.stack.at(-1)?.move; }
  play(code) {
    if (this.result) return false;
    const move = this.moves.find(m => notation(m) === code);
    if (!move) return false;
    this.stack.push({position:this.position,key:this.key,move});
    this.set(after(this.position,move));
    return true;
  }
  undo() {
    if (!this.last) return false;
    this.set(this.stack.pop().position);
    return true;
  }
  toJSON() { return this.stack.map(entry => notation(entry.move)); }
  static fromJSON(data) {
    if (!Array.isArray(data)) throw new Error('Invalid game');
    const game = new Chess();
    for (const code of data) if (!game.play(code)) throw new Error('Invalid move');
    return game;
  }
}

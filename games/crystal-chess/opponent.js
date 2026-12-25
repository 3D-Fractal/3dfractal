import { after, legalMoves, inCheck, insufficient, notation, PAWN, KNIGHT, BISHOP, KING } from './rules.js';

const value = [0,100,320,334,500,930,20000];
function evaluate({board,turn}) {
  let score = 0;
  for (let i=0; i<64; i++) {
    const side = Math.sign(board[i]);
    if (!side) continue;
    const type = Math.abs(board[i]);
    const x = i%8, y = side>0 ? i>>3 : 7-(i>>3);
    const centre = 7-Math.abs(x-3.5)-Math.abs(y-3.5);
    let bonus = centre;
    if (type===PAWN) bonus = y*y*2 + centre*3 + (x>=3 && x<=4 && y>=3 ? 14 : 0);
    if (type===KNIGHT || type===BISHOP) bonus = centre*6 - (y===0 ? 9 : 0);
    if (type===KING) bonus = y===0 && (x===2 || x===6) ? 45 : -centre*5;
    score += side*(value[type]+bonus);
  }
  return turn*score;
}

function priority(board, move) {
  return value[Math.abs(board[move.to])]*10 + (value[move.promotion] || 0)
    - value[Math.abs(board[move.from])];
}

// Iterative deepening keeps the last complete result on slower phones.
// After the final ply, resolve short capture sequences before scoring.
export function chooseMove(position, millis = 360) {
  const stop = performance.now()+millis;
  const timeout = Symbol();
  let nodes = 0;
  function search(pos, depth, alpha, beta, ply) {
    if (++nodes%64===0 && performance.now()>=stop) throw timeout;
    let moves = legalMoves(pos);
    const check = inCheck(pos);
    if (!moves.length) return check ? ply-100000 : 0;
    if (pos.half>=100 || insufficient(pos.board)) return 0;
    if (depth<=0) {
      const score = evaluate(pos);
      if (depth<=-2) return score;
      if (!check) {
        if (score>=beta) return score;
        alpha = Math.max(alpha,score);
        moves = moves.filter(m => pos.board[m.to] || m.promotion);
      }
    }
    moves.sort((a,b) => priority(pos.board,b)-priority(pos.board,a));
    for (const m of moves) {
      const score = -search(after(pos,m),depth-1,-beta,-alpha,ply+1);
      if (score>alpha) alpha = score;
      if (alpha>=beta) break;
    }
    return alpha;
  }
  const root = legalMoves(position);
  if (!root.length) return null;
  let best = root[0];
  for (let depth=1; depth<=4; depth++) {
    let score = -Infinity, pick;
    root.sort((a,b) => Number(b===best)-Number(a===best));
    try {
      for (const move of root) {
        const result = -search(after(position,move),depth-1,-Infinity,-score,1);
        if (result>score) { score = result; pick = move; }
      }
    } catch (error) {
      if (error===timeout) break;
      throw error;
    }
    best = pick;
    if (score>99000 || performance.now()>=stop) break;
  }
  return notation(best);
}

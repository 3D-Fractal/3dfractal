import { chooseMove } from './opponent.js';

self.onmessage = ({data}) => self.postMessage(chooseMove(data));

import { Game } from './game.js';

const canvas = document.querySelector('#game');
const menu = document.querySelector('#menu');
const result = document.querySelector('#result');
const deploy = document.querySelector('#deploy');
const again = document.querySelector('#again');
const resultTitle = document.querySelector('#resultTitle');
const resultText = document.querySelector('#resultText');

const game = new Game(canvas);

game.onEnd = win => {
  resultTitle.textContent = win ? 'VICTORY' : 'ELIMINATED';
  resultText.textContent = win
    ? `Last one standing — ${game.player.kills} kills.`
    : `The storm got you — ${game.player.kills} kills.`;
  result.classList.remove('hidden');
};

function start() {
  menu.classList.add('hidden');
  result.classList.add('hidden');
  game.start();
}

deploy.addEventListener('click', start);
again.addEventListener('click', start);
game.draw();

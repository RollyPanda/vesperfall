import {Game} from './game.js'
try{
  const game=new Game()
  if(__TEST__)window.__game=game
}catch(err){
  console.error(err)
  document.querySelector('#ui').textContent='Vesperfall could not start. Open in current Chrome. '+err.message
}

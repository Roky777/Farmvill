import {Willowbank} from './src/willow/main.js?v=af70ec6dc8d4';
import {IslandGame} from './src/willow/island-main.js?v=af70ec6dc8d4';

const campaign=new URLSearchParams(location.search).has('campaign');
const game=campaign?new Willowbank():new IslandGame();
game.boot();

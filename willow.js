import {Willowbank} from './src/willow/main.js?v=280f8a5f1a5c';
import {IslandGame} from './src/willow/island-main.js?v=280f8a5f1a5c';

const campaign=new URLSearchParams(location.search).has('campaign');
const game=campaign?new Willowbank():new IslandGame();
game.boot();

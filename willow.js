import {Willowbank} from './src/willow/main.js?v=86fe5c1e4001';
import {IslandGame} from './src/willow/island-main.js?v=86fe5c1e4001';

const campaign=new URLSearchParams(location.search).has('campaign');
const game=campaign?new Willowbank():new IslandGame();
game.boot();

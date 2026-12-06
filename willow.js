import {Willowbank} from './src/willow/main.js?v=127b04d7071c';
import {IslandGame} from './src/willow/island-main.js?v=127b04d7071c';

const campaign=new URLSearchParams(location.search).has('campaign');
const game=campaign?new Willowbank():new IslandGame();
game.boot();

import {Willowbank} from './src/willow/main.js?v=36075d9a957d';
import {IslandGame} from './src/willow/island-main.js?v=36075d9a957d';

const campaign=new URLSearchParams(location.search).has('campaign');
const game=campaign?new Willowbank():new IslandGame();
game.boot();

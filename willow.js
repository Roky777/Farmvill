import {Willowbank} from './src/willow/main.js?v=5a0d9271967d';
import {IslandGame} from './src/willow/island-main.js?v=5a0d9271967d';

const campaign=new URLSearchParams(location.search).has('campaign');
const game=campaign?new Willowbank():new IslandGame();
game.boot();

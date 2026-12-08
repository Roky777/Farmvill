import {Willowbank} from './src/willow/main.js?v=027cc1f78632';
import {IslandGame} from './src/willow/island-main.js?v=027cc1f78632';

const campaign=new URLSearchParams(location.search).has('campaign');
const game=campaign?new Willowbank():new IslandGame();
game.boot();

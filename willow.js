import {Willowbank} from './src/willow/main.js?v=5789130d45d5';
import {IslandGame} from './src/willow/island-main.js?v=5789130d45d5';

const campaign=new URLSearchParams(location.search).has('campaign');
const game=campaign?new Willowbank():new IslandGame();
game.boot();

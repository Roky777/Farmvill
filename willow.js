import {Willowbank} from './src/willow/main.js?v=bba021223772';
import {IslandGame} from './src/willow/island-main.js?v=bba021223772';

const campaign=new URLSearchParams(location.search).has('campaign');
const game=campaign?new Willowbank():new IslandGame();
game.boot();

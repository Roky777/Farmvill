import {Willowbank} from './src/willow/main.js?v=798b5319893e';
import {IslandGame} from './src/willow/island-main.js?v=798b5319893e';

const campaign=new URLSearchParams(location.search).has('campaign');
const game=campaign?new Willowbank():new IslandGame();
game.boot();

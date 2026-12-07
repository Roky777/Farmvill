import {Willowbank} from './src/willow/main.js?v=2d3d22fe575e';
import {IslandGame} from './src/willow/island-main.js?v=2d3d22fe575e';

const campaign=new URLSearchParams(location.search).has('campaign');
const game=campaign?new Willowbank():new IslandGame();
game.boot();

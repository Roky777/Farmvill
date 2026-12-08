import {Willowbank} from './src/willow/main.js?v=258f4564df77';
import {IslandGame} from './src/willow/island-main.js?v=258f4564df77';

const campaign=new URLSearchParams(location.search).has('campaign');
const game=campaign?new Willowbank():new IslandGame();
game.boot();

import {Willowbank} from './src/willow/main.js?v=80a5ad2ab6f0';
import {IslandGame} from './src/willow/island-main.js?v=80a5ad2ab6f0';

const campaign=new URLSearchParams(location.search).has('campaign');
const game=campaign?new Willowbank():new IslandGame();
game.boot();

import {Willowbank} from './src/willow/main.js?v=f3e9a17460b5';
import {IslandGame} from './src/willow/island-main.js?v=f3e9a17460b5';

const campaign=new URLSearchParams(location.search).has('campaign');
const game=campaign?new Willowbank():new IslandGame();
game.boot();

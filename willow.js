import {Willowbank} from './src/willow/main.js?v=f4f2b50d9b5e';
import {IslandGame} from './src/willow/island-main.js?v=f4f2b50d9b5e';

const campaign=new URLSearchParams(location.search).has('campaign');
const game=campaign?new Willowbank():new IslandGame();
game.boot();

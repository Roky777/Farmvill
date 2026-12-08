import {Willowbank} from './src/willow/main.js?v=8103868da91b';
import {IslandGame} from './src/willow/island-main.js?v=8103868da91b';

const campaign=new URLSearchParams(location.search).has('campaign');
const game=campaign?new Willowbank():new IslandGame();
game.boot();

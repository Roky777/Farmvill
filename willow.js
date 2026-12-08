import {Willowbank} from './src/willow/main.js?v=1cdddde123d9';
import {IslandGame} from './src/willow/island-main.js?v=1cdddde123d9';

const campaign=new URLSearchParams(location.search).has('campaign');
const game=campaign?new Willowbank():new IslandGame();
game.boot();

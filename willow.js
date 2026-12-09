import {Willowbank} from './src/willow/main.js?v=e8ea2ee6b74e';
import {IslandGame} from './src/willow/island-main.js?v=e8ea2ee6b74e';

const campaign=new URLSearchParams(location.search).has('campaign');
const game=campaign?new Willowbank():new IslandGame();
game.boot();

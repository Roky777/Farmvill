import {Willowbank} from './src/willow/main.js?v=bdcc4ebb3975';
import {IslandGame} from './src/willow/island-main.js?v=bdcc4ebb3975';

const campaign=new URLSearchParams(location.search).has('campaign');
const game=campaign?new Willowbank():new IslandGame();
game.boot();

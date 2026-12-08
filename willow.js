import {Willowbank} from './src/willow/main.js?v=d84868909e72';
import {IslandGame} from './src/willow/island-main.js?v=d84868909e72';

const campaign=new URLSearchParams(location.search).has('campaign');
const game=campaign?new Willowbank():new IslandGame();
game.boot();

import {Willowbank} from './src/willow/main.js?v=bbff8b4067c6';
import {IslandGame} from './src/willow/island-main.js?v=bbff8b4067c6';

const campaign=new URLSearchParams(location.search).has('campaign');
const game=campaign?new Willowbank():new IslandGame();
game.boot();

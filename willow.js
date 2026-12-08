import {Willowbank} from './src/willow/main.js?v=b59d47c9eca9';
import {IslandGame} from './src/willow/island-main.js?v=b59d47c9eca9';

const campaign=new URLSearchParams(location.search).has('campaign');
const game=campaign?new Willowbank():new IslandGame();
game.boot();

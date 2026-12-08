import {Willowbank} from './src/willow/main.js?v=2ac0a9ca5a31';
import {IslandGame} from './src/willow/island-main.js?v=2ac0a9ca5a31';

const campaign=new URLSearchParams(location.search).has('campaign');
const game=campaign?new Willowbank():new IslandGame();
game.boot();

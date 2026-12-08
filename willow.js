import {Willowbank} from './src/willow/main.js?v=a053d5d286a6';
import {IslandGame} from './src/willow/island-main.js?v=a053d5d286a6';

const campaign=new URLSearchParams(location.search).has('campaign');
const game=campaign?new Willowbank():new IslandGame();
game.boot();

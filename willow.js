import {Willowbank} from './src/willow/main.js?v=543c0d908562';
import {IslandGame} from './src/willow/island-main.js?v=543c0d908562';

const campaign=new URLSearchParams(location.search).has('campaign');
const game=campaign?new Willowbank():new IslandGame();
game.boot();

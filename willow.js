import {Willowbank} from './src/willow/main.js?v=49ed300c7c33';
import {IslandGame} from './src/willow/island-main.js?v=49ed300c7c33';

const campaign=new URLSearchParams(location.search).has('campaign');
const game=campaign?new Willowbank():new IslandGame();
game.boot();

import {Willowbank} from './src/willow/main.js?v=a2122b7e1359';
import {IslandGame} from './src/willow/island-main.js?v=a2122b7e1359';

const campaign=new URLSearchParams(location.search).has('campaign');
const game=campaign?new Willowbank():new IslandGame();
game.boot();

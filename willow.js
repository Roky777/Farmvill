import {Willowbank} from './src/willow/main.js?v=c0cbeeb78831';
import {IslandGame} from './src/willow/island-main.js?v=c0cbeeb78831';

const campaign=new URLSearchParams(location.search).has('campaign');
const game=campaign?new Willowbank():new IslandGame();
game.boot();

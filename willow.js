import {Willowbank} from './src/willow/main.js?v=c6d1ee7a6804';
import {IslandGame} from './src/willow/island-main.js?v=c6d1ee7a6804';

const campaign=new URLSearchParams(location.search).has('campaign');
const game=campaign?new Willowbank():new IslandGame();
game.boot();

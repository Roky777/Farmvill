import {Willowbank} from './src/willow/main.js?v=603c7d60c11e';
import {IslandGame} from './src/willow/island-main.js?v=603c7d60c11e';

const campaign=new URLSearchParams(location.search).has('campaign');
const game=campaign?new Willowbank():new IslandGame();
game.boot();

import {Willowbank} from './src/willow/main.js?v=69b2d61b601f';
import {IslandGame} from './src/willow/island-main.js?v=69b2d61b601f';

const campaign=new URLSearchParams(location.search).has('campaign');
const game=campaign?new Willowbank():new IslandGame();
game.boot();

import {Willowbank} from './src/willow/main.js?v=b77f1ffc333c';
import {IslandGame} from './src/willow/island-main.js?v=b77f1ffc333c';

const campaign=new URLSearchParams(location.search).has('campaign');
const game=campaign?new Willowbank():new IslandGame();
game.boot();

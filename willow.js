import {Willowbank} from './src/willow/main.js?v=7f289c34384f';
import {IslandGame} from './src/willow/island-main.js?v=7f289c34384f';

const campaign=new URLSearchParams(location.search).has('campaign');
const game=campaign?new Willowbank():new IslandGame();
game.boot();

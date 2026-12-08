import {Willowbank} from './src/willow/main.js?v=fad05a1c2894';
import {IslandGame} from './src/willow/island-main.js?v=fad05a1c2894';

const campaign=new URLSearchParams(location.search).has('campaign');
const game=campaign?new Willowbank():new IslandGame();
game.boot();

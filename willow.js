import {Willowbank} from './src/willow/main.js?v=ce09adc30d9a';
import {IslandGame} from './src/willow/island-main.js?v=ce09adc30d9a';

const campaign=new URLSearchParams(location.search).has('campaign');
const game=campaign?new Willowbank():new IslandGame();
game.boot();

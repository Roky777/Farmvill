import {Willowbank} from './src/willow/main.js?v=cf5ae656b274';
import {IslandGame} from './src/willow/island-main.js?v=cf5ae656b274';

const campaign=new URLSearchParams(location.search).has('campaign');
const game=campaign?new Willowbank():new IslandGame();
game.boot();

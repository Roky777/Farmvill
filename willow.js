import {Willowbank} from './src/willow/main.js?v=cd7dcbc90a13';
import {IslandGame} from './src/willow/island-main.js?v=cd7dcbc90a13';

const campaign=new URLSearchParams(location.search).has('campaign');
const game=campaign?new Willowbank():new IslandGame();
game.boot();

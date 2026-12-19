import {circuit,links,padAt} from './circuit.js';

// A real local SmolLM2 q8 replay, one visible output piece per step.
// The example also runs offline and when AI replies are disabled.
const pieces=['A',' computer',' bit',' is',' the',' smallest',' unit',' of',' information',' that',
  ' computers',' process',' and',' store','.', ' It',"'s",' like',' a',' switch',' that',' can',
  ' be',' turned',' on',' or',' off',' to',' represent',' either',' 0',' or',' 1','.', ' This',
  ' binary',' system',' allows',' computers',' to',' perform',' calculations',' and',' store',
  ' data',' efficiently','.'];
export const example={
  prompt:'What is a computer bit?',
  tokens:pieces.map((_,i)=>pieces.slice(0,i+1).join(''))
};

// With no directional input, guide a tap along the shortest real sequence
// of links. Aimed jumps and jetpack flight are still fully manual.
export function defenseAim(player,target){
  const from=player.node>=0?player.node:padAt(player.x,player.z);
  if(from===undefined||from===target)return;
  const queue=[target],seen=new Set(queue);
  for(const index of queue){
    for(const [a,b] of links){
      if(index!==a&&index!==b)continue;
      const other=index===a?b:a;
      if(other===from)return {dx:circuit[index].x-player.x,dz:circuit[index].z-player.z};
      if(!seen.has(other)){queue.push(other);seen.add(other);}
    }
  }
}

export class Defense{
  constructor(exchange=example){
    this.exchange=exchange;
    this.onlineTime=0;this.age=0;this.saved=0;this.count=0;
    this.state='online';this.from=1;this.target=2;
    // Pace the replay for playability, independently of inference speed.
    this.interval=Math.max(.36,20/exchange.tokens.length);
  }
  get text(){return this.exchange.tokens[this.count-1]??'';}
  get blocked(){return this.state==='blocked';}
  get done(){return this.state==='complete';}
  tick(dt,standing){
    if(this.done)return;
    this.age+=dt;
    if(!this.blocked){
      this.onlineTime+=dt;
      this.count=Math.min(this.exchange.tokens.length,Math.floor(this.onlineTime/this.interval));
      if(this.count===this.exchange.tokens.length){this.state='complete';return 'complete';}
    }
    if(this.age>=1.65&&standing===this.target){
      this.saved++;
      this.from=this.target;
      const patrol=[2,3,6,8,10,12,9,7,5,4,1];
      this.target=patrol[this.saved%patrol.length];
      const result=this.blocked?'repair':'intercept';
      this.state='online';this.age=0;
      return result;
    }
    if(!this.blocked&&this.age>=3.6){this.state='blocked';return 'block';}
  }
}

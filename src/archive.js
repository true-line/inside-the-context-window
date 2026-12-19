import {t} from './i18n.js';
import * as T from 'three';
import {paint,label} from './art.js';
import {islands} from './islands.js';

const signals={
  online:['LIVE','#7fffff'],
  blocked:['BLOCKED','#ff9186'],
  complete:['DELIVERED','#8affb4']
};
const graphemes=Intl.Segmenter&&new Intl.Segmenter();
function signalLines(c,text){
  const lines=[];
  for(const paragraph of text.split(/\n+/)){
    let line='';
    for(const word of paragraph.match(/\S+/gu)??[]){
      const next=line?line+' '+word:word;
      if(c.measureText(next).width<=946){line=next;continue;}
      if(line)lines.push(line);
      line=word;
      if(c.measureText(word).width<=946)continue;
      // Long URLs and scripts without spaces can exceed the whole panel.
      line='';
      for(const part of graphemes?graphemes.segment(word):word){
        const glyph=part.segment??part;
        if(line&&c.measureText(line+glyph).width>946){lines.push(line);line='';}
        line+=glyph;
      }
    }
    if(line)lines.push(line);
  }
  return lines.slice(-3);
}

// A finished trail becomes a physical memory. Keep references to the current
// exchanges so replies arriving after collection fill the same books.
export function archive(scene,fx){
  const memories=[], grove=islands[0];
  // Books are reused when a new exchange shifts the memory list.
  const caught=new WeakSet();
  let caughtThisJump=false;
  const books=Array.from({length:6},(_,i)=>{
    const group=new T.Group();
    const cover=new T.MeshStandardMaterial({color:[0xd14267,0x37b096,0x4985cf,0xeb7728,0x9b67ed,0x3dbabe][i]});
    const gold=new T.MeshBasicMaterial({color:0xffdc72});
    function slab(x,y,z,w,h,d,mat){
      const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),mat);
      mesh.position.set(x,y,z);group.add(mesh);
    }
    slab(0,0,0,.35,.47,.11,new T.MeshStandardMaterial({color:0xffedc2}));
    for(const side of [-1,1]){
      slab(0,0,side*.067,.4,.51,.027,cover);
      slab(0,0,side*.087,.109,.109,.018,gold);
      slab(0,side*.186,.09,.31,.014,.016,gold);
    }
    slab(-.192,0,0,.04,.51,.14,cover);
    group.add(fx.glow(0,0,-.12,1.5,0xff9621,.64));scene.add(group);
    return group;
  });
  const shadows=books.map(()=>fx.shadow(0,0,1.03,.7,.86,grove.y+.036));
  const x=16,z=-56.81;
  const {block,soft,glow}=fx;
  for(let s of [-1,1]){
    const a=x+2.15*s;
    soft(a,7.73,z,.51,3.5,.56,0x624255);
    for(const h of [6.27,6.68,9.04,9.21])soft(a,h,z,.66,.14,.7,0xee9e40);
    soft(a,7.77,z+.29,.073,1.92,.045,0x59ffff,true);
    soft(a,9.72,z,.36,.36,.36,0x74ffff,true,Math.PI/4);
    glow(a,9.71,z+.14,2.7,0x23ccff,.8);
  }
  soft(x,7.92,z,4.38,2.15,.37,0xe7a042);
  block(x,7.92,z+.21,4.16,1.94,.13,0x301f3f);
  const display=label(scene,x,7.92,z+.3,4,1.8,paint(1024,460,()=>{}));
  const c=display.material.map.image.getContext('2d');
  let signal=null,status;
  function write(){
    const text=memories[0]?.prompt??t('Where will words take you?');
    c.clearRect(0,0,1024,460);
    c.shadowBlur=0;
    c.fillStyle='#ffd586';c.font='bold 50px sans-serif';c.textAlign='center';
    c.fillText('✦   CROWN TERRACE   ✦',512,107);
    c.font='bold 65px sans-serif';c.fillStyle='#adffff';c.shadowColor='#0edaff';c.shadowBlur=18;
    const lines=Array.from(text);
    if(lines.length>48)lines.splice(47,Infinity,'…');
    const at=lines.length>26?Math.ceil(lines.length/2):lines.length;
    c.fillText(lines.slice(0,at).join(''),512,at===lines.length?287:245,946);
    c.fillText(lines.slice(at).join(''),512,332,946);
    display.material.map.needsUpdate=true;
  }
  write();
  if(typeof window!=='undefined')window.addEventListener('languagechange',()=>{
    if(signal===null)write();
    else status=undefined;
  });
  return {
    memories,
    setSignal(text,state='online'){
      if(text===null){
        if(signal!==null){signal=null;write();}
        return;
      }
      text=text.trim();
      if(signal===text&&status===state)return;
      signal=text;status=state;
      const [message,color]=signals[state];
      c.clearRect(0,0,1024,460);
      c.font='bold 50px sans-serif';c.shadowBlur=0;c.fillStyle='#ffd586';
      c.fillText('CROWN TERRACE',280,88,460);
      c.fillStyle=c.shadowColor=color;c.shadowBlur=18;
      c.fillText('●  '+t(message),782,88,380);
      c.fillRect(44,121,936,4);
      c.font='bold 62px sans-serif';c.fillStyle='#efffff';c.shadowBlur=9;
      const lines=signalLines(c,text||'…');
      lines.forEach((line,i)=>c.fillText(line,512,309+(i-(lines.length-1)/2)*92,946));
      display.material.map.needsUpdate=true;
    },
    add(entry){
      memories.unshift(entry);memories.length=Math.min(memories.length,books.length);
      if(signal===null)write();
    },
    update(t,player){
      if(player&&!player.air)caughtThisJump=false;
      let pickup;
      books.forEach((book,i)=>{
        const entry=memories[i];
        const shadow=shadows[i];
        shadow.visible=book.visible=!!entry&&!caught.has(entry);
        const a=.4*t+i*Math.PI*2/Math.max(memories.length,1);
        if(!book.visible)return;
        book.position.set(grove.x+Math.sin(a)*1.52,grove.y+1.55+Math.sin(2*a)*.17,grove.z+Math.cos(a)*1.52);
        book.rotation.set(.2,-a,.16);
        shadow.position.x=book.position.x;
        shadow.position.z=book.position.z;
        shadow.rotation.z=-a;
        shadow.renderOrder=2;
        if(!player?.air||caughtThisJump)return;
        // Motion tracks the courier's feet. Check reach around the torso.
        const {x,y,z}=book.position;
        if(Math.hypot(player.x-x,player.z-z)<.7&&Math.abs(player.y+.6-y)<.82){
          pickup=entry;
          caught.add(entry);
          shadow.visible=book.visible=false;
          caughtThisJump=true;
        }
      });
      return pickup;
    }
  };
}

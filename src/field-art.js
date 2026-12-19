import * as T from 'three';

// A single front surface lets the suit, status badges and exhaust show through.
// The angle between the surface and the camera determines the luminous rim.
export function createField(player){
  const primary={value:new T.Color()}, glow={value:new T.Color()};
  const sweep={value:new T.Vector2()}, hit={value:0};
  const material=new T.ShaderMaterial({
    uniforms:{primary,glow,sweep,hit},
    transparent:true,depthWrite:false,
    vertexShader:`
      varying vec3 eye, surface;
      varying vec2 cell;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        eye=-p.xyz;
        surface=normalMatrix*normal;
        cell=uv*vec2(24.,12.);
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec3 eye, surface;
      varying vec2 cell;
      uniform vec3 primary, glow;
      uniform vec2 sweep;
      uniform float hit;

      // Staggered rows of hexagons, softened as the grid recedes at the rim.
      float lattice(){
        vec2 stepSize=vec2(1.,1.73205);
        vec2 a=mod(cell,stepSize)-.5*stepSize;
        vec2 b=mod(cell+.5*stepSize,stepSize)-.5*stepSize;
        vec2 q=abs(dot(a,a)<dot(b,b)?a:b);
        float dist=.5-max(q.x,dot(q,vec2(.5,.866025)));
        float pixel=max(.012,.8*length(fwidth(cell)));
        float line=1.-smoothstep(.006,.006+pixel,dist);
        return line*(1.-smoothstep(.14,.37,pixel))*smoothstep(0.,1.6,min(cell.y,12.-cell.y));
      }

      void main(){
        vec3 n=normalize(surface);
        float facing=clamp(dot(n,normalize(eye)),0.,1.);
        float r=1.-facing*facing;
        float rim=smoothstep(.54,1.,r);
        float rimLight=smoothstep(1.-clamp(2.*fwidth(r),.042,.19),1.,r);
        float glint=smoothstep(.56,.99,abs(dot(n.xy,sweep)));
        float grid=lattice()*smoothstep(.22,.81,r);
        float ripple=smoothstep(0.,.24,hit)*(1.-smoothstep(.012,.095,abs(r-1.+.72*hit)));
        float energy=grid*(.29+.41*glint+hit)+.22*glint*rim+rimLight+ripple;
        vec3 color=mix(primary,glow,min(energy,1.))+.23*rimLight*glint;
        float alpha=.012+.05*r+rim*(.31+.12*glint)+.67*energy;
        gl_FragColor=vec4(color,min(alpha,.96));
        #include <colorspace_fragment>
      }`
  });
  const shell=new T.Mesh(new T.SphereGeometry(.7,36,24),material);
  shell.position.y=.64;
  shell.renderOrder=2;
  shell.raycast=()=>{};
  shell.visible=false;
  player.add(shell);

  function setTeam(team){
    primary.value.set(team?.primary??0x1671fa);
    glow.value.set(team?.glow??0x71fff7);
  }
  setTeam(null);
  let pending=false, start=-Infinity, disposed=false;
  function update(time,active,reduced=false){
    shell.visible=!!active;
    if(!active||reduced)start=-Infinity;
    else if(pending)start=time;
    pending=false;
    if(!active)return;
    const angle=reduced ? .72 : time*.69;
    sweep.value.set(Math.cos(angle),Math.sin(angle));
    hit.value=Math.max(0,1-(time-start)/.46);
  }
  function dispose(){
    if(disposed)return;
    disposed=true;
    shell.removeFromParent();
    shell.geometry.dispose();
    material.dispose();
  }
  return {setTeam,update,impact(){pending=true;},dispose};
}

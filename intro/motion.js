/* First Aid. Three vector opening sequences. Shapes are in local book,
   dial and badge coordinates, and all tracks share one monotonic clock. */
(() => {
  "use strict";
  const PI = Math.PI, {sin, cos, pow, min, max} = Math;
  const KEY = "pp-intro", duration = 2400, choices = ["book","pulse","badge"];
  const unit = x => min(1,max(0,x));
  const phase = (s,a,b) => unit((s-a)/(b-a));
  function smooth(s,a,b) {const t=phase(s,a,b); return t*t*(3-2*t);}
  function out(s,a,b) {return 1-pow(1-phase(s,a,b),3);}
  const num = n=>Math.round(n*10000)/10000;
  const many = (n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join("");
  const P = (d,fill,attr="")=>`<path d="${d}" fill="${fill}" ${attr}/>`;
  const line = (d,c,w=1,attr="")=>P(d,"none",`stroke="${c}" stroke-width="${w}" ${attr}`);
  const el = (x,y,w,h,fill,attr="")=>`<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${h}" fill="${fill}" ${attr}/>`;
  const ring = (r,c,w=1,attr="")=>el(0,0,r,r,"none",`stroke="${c}" stroke-width="${w}" ${attr}`);
  const group = (name,inner,attr="")=>`<g data-f="${name}" ${attr}>${inner}</g>`;
  const at = (transform,inner)=>`<g transform="${transform}">${inner}</g>`;
  const shine = (x,y,r,c)=>at(`translate(${x} ${y}) scale(${r/10})`,P("M0 -12Q1 -1 10 0Q1 1 0 12Q-1 1 -10 0Q-1 -1 0 -12",c));
  const flip = (body)=>at("scale(-1 1)",body);
  const repeatPair = body=>body+flip(body);
  const set = (node,key,value) => {const v=String(value);if(node.getAttribute(key)!==v)node.setAttribute(key,v);};
  const move = (el,tr) => set(el,"transform",tr);
  const fade = (el,x) => set(el,"opacity",num(unit(x)));
  let serial = 0;
  function paint() {
    const prefix = "faIntro"+(++serial)+"-";
    const defs = [];
    function grad(name,colors,coords,radial=false){
      const tag = radial ? "radialGradient" : "linearGradient";
      const stops = colors.map((shade,i)=>{
        const [hex,alpha=1,pos=i/(colors.length-1)]=shade.split("/");
        return `<stop offset="${pos}" stop-color="#${hex}" stop-opacity="${alpha}"/>`;
      }).join("");
      defs.push(`<${tag} id="${prefix+name}" ${coords}>${stops}</${tag}>`);
      return "url(#"+prefix+name+")";
    }
    function clip(name,shape) {
      defs.push(`<clipPath id="${prefix+name}">${shape}</clipPath>`);
      return 'clip-path="url(#'+prefix+name+')"';
    }
    const linear=(n,c,angle="x")=>grad(n,c,angle==="x"?"":angle==="y"?'x1="0" x2="0" y1="0" y2="1"':angle==="d"?'x1="0" x2="1" y1="0" y2="1"':angle);
    const radial=(n,c,coords="")=>grad(n,c,coords,true);
    const shadow=radial("shade",["1b0e08/.48","2c1400/.25","301900/0"]);
    const gold=linear("brass",["885021","ce8f3c","ffeebe","c9802a","995119","efbc65","fff1b6","af6a26"],"d");
    const red=linear("leather",["5b1511","a42518","eb4f2c","b22b15","7b1a14"],"d");
    return {defs,linear,radial,shadow,gold,red,clip};
  }
  function ticks(n,r,h,color,width) {
    return many(n,i=>line(`M0 ${-r}v${h*(i%6 ? 0.38 : 1)}`,color,i%6?width:width*1.65,`transform="rotate(${360*i/n})"`));
  }
  function foilBook(c) {
    return repeatPair(P("M0 -12 Q13 -24 36 -17 V17 Q16 10 0 22Z",c) +
      line("M0 26 Q21 15 41 22 V-12",c,3));
  }

  function book(p) {
    const {linear,radial,shadow,gold,red} = p;
    const sheets = linear("block",["ae6e3d","dec38e","fff0cc","c99456","fbe4ab","96532b"],"y");
    const paper = linear("paper",["906540","d6b684/1/.045","f6dfb9/1/.15","fffae8/1/.43","fffef6/1/.70","f5e3bf"]);
    const leaf = linear("leaf",["b99258","f0dbaf","fff6d9","fffef4","dcc08e"]);
    const leather = linear("cover",["59110c","b73620/1/.05","802215/1/.09","ad341d/1/.14","c54329/1/.42","93220f"]);
    const ribbon = linear("silk",["701109","c82e12/1/.09","f05429/1/.45","b9230d/1/.93","751205"]);
    const ribbonShade = linear("fold",["4a0907/.65","520d0b/0","ffe8bd/.21","912313/0"],"y");
    const glow = radial("warm",["fff7c0","ffe6a1/.42","ffcc53/0"]);
    const board = "M0 -83 Q67 -132 171 -102 Q177 -100 177 -94 V112 Q177 119 171 117 Q76 95 8 130 H0Z";
    const edge = "M0 -87 C46 -119 109 -121 166 -99 L166 109 C102 87 48 91 0 123Z";
    const page = "M0 -89 C43 -123 106 -127 162 -103 V93 C111 72 43 73 0 112Z";
    const base = at("translate(0 7)",P(board,"#43170e")) +
      at("translate(0 3)",P(board,red)) + P(board,leather,'stroke="#751c0f" stroke-width="1.7"') +
      line("M4 126 Q71 91 172 114 V-92", gold,2) + P(edge,sheets,'stroke="#9e6843" stroke-width="1.5"')+
      many(5,i=>line(`M1 ${118-2.7*i} Q61 ${75-2.7*i} 165 ${105-2.7*i}`,i%2?"#a47b4f":"#ffefbf",1.3)) +
      at("translate(2 5)",P(page,"#b58f5f"))+at("translate(1 3)",P(page,"#fff2d6"))+P(page,paper,'stroke="#daba82" stroke-width="1.35"');
    const inkLines = (top,n,offset=0)=>many(n,i=>{
      const y=top+i*10;
      return line(`M${22+offset} ${y} Q${80+offset/2} ${y-32} ${i===n-1?109:140} ${y-(i===n-1?20:12)}`,"#604a38",i===0?2.35:1.55,'opacity=".51" stroke-linecap="round"');
    });
    const illustration = P("M-79 -80 L-51 -66 L-51 -44 Q-51 -23 -79 -8 Q-107 -23 -107 -44 V-66Z","#942719")+
      line("M-79 -77 L-54 -64 V-44 Q-54 -26 -79 -12 Q-104 -26 -104 -44 V-64 Z","#f8b85b",1.4)+
      at("translate(-79 -45) scale(.45)",foilBook("#ffeed1")+line("M0 -14V21","#af3b22",3));
    const pagePrint=at("translate(0 4)",inkLines(-58,6))+inkLines(11,5)+
      line("M23 -71 Q64 -94 112 -88","#9a2c15",3.3,'stroke-linecap="round"');
    const fold = "M90 -116 Q108 -117 126 -112 V37 L108 20 L90 34Z";
    const star = repeatPair(P("M0 -14 L3 -3 13 0 3 3 0 14Z","#ffeebe"));
    const textile = at("translate(3 5)",P(fold,"#56140d",'opacity=".17"'))+P(fold,ribbon)+P(fold,ribbonShade)+
      line("M93 -112 V28 L108 15 123 31 V-110","#ffe8a6",1.2,'opacity=".83"')+
      at("translate(108 -38)",star);
    const front = P(board,leather,'stroke="#63160f" stroke-width="3"')+
      line("M19 -84 Q82 -117 164 -93 V106 Q83 87 19 115Z",gold,2.1)+
      line("M25 -80 Q82 -108 158 -87 V98 Q82 81 25 107Z","#ffe9ae",.85)+
      at("translate(91 0) rotate(-5)",ring(49,gold,1.3)+ring(44,gold,1,'stroke-dasharray="1 3"')+foilBook(gold)+line("M0 -13V21","#9f2713",2.5))+
      at("translate(91 -62)",star)+many(4,i=>P(`M0 ${-66+53*i}l13 -5v6l-13 6z`,gold));
    const horizon = ring(178,"#bd8946",.9)+ring(184,"#c29657",.9,'stroke-dasharray="1 5"')+
      ticks(72,174,11,"#bc8f55",1)+repeatPair(shine(200,0,9,"#aa722a"))+
      repeatPair(shine(146,-139,6,"#ab7b35"))+shine(0,-178,14,"#b97920");
    const fly = many(4,i=>group("leaf"+i,
      `<path data-f="page${i}" fill="${leaf}" stroke="#c89d60" stroke-width="1.35"/>`+
      `<path data-f="type${i}" fill="none" stroke="#996b3d" stroke-width="1.3" stroke-linecap="round" opacity=".48"/>`));
    const art = group("dial",horizon) + group("dust",many(12,i=>at(`rotate(${i*30+6})`,
      el(0,-194,1.7,1.7,"#c58832") + shine(0,-162,(i%3)*1.8,"#9f6b2a"))))+
      group("tome",group("shadow",el(3,126,218,49,shadow)+el(0,111,200,39,shadow))+
        group("right",base+pagePrint+group("ribbon",textile))+
        group("left",flip(base+inkLines(14,6))+illustration)+
        group("spine",line("M0 -89V112","#68442a",2,'opacity=".8"')+P("M-12 123Q0 128 12 123 L10 132 Q0 138 -10 132Z",red))+
        fly+group("cover",front))+
      group("glint",el(0,0,29,29,glow)+shine(0,0,10,"#fff9c9"));
    // A sheet is sampled across its width. The free edge lags the spine,
    // rises off the page block and casts into perspective before settling.
    function sheet(u) {
      const turn=u*PI, bend=sin(turn);
      let d="",text="";
      const samples=[];
      for(let j=0;j<2;j++) {
        for(let i=0;i<13;i++) {
          const s=(j?12-i:i)/12, theta=turn-.61*bend*sin(s*2.35);
          const z=161*s*sin(theta)+18*bend*sin(PI*s), k=1/(1-z/1030);
          const arch=21*sin(PI*s);
          const x=161*s*cos(theta)*k, y=((j?112:-89)-(j?19:14)*s-arch-z*.48)*k;
          if(!j)samples.push([num(x),y,k]);
          d+=(i||j?"L":"M")+num(x)+" "+num(y);
        }
      }
      for(let row=0; row<11; row++){
        for(let i=2;i<(row===4||row===10?9:12);i++){
          const [x,y,k]=samples[i];
          text+=(i===2?"M":"L")+x+" "+num(y+(33+row*11+(row>=5?20:0))*k);
        }
      }
      return [d+"Z",text];
    }
    function draw(n,t) {
      const r=out(t,0,.52), a=smooth(t,.23,1.04)*PI;
      fade(n.dial,out(t,.05,1.12)*.77);
      move(n.dial,`scale(${num(.69+.31*out(t,0,1.35))}) rotate(${num(-34*(1-out(t,0,1.35)))})`);
      fade(n.dust,smooth(t,.47,1.14)*.9);
      move(n.dust,`rotate(${num(t*4)})`);
      const turn=cos(a), pos=-85*(1-smooth(t,.22,.85));
      move(n.tome,`translate(${num(pos)} ${num(17*(1-r)-5+2*sin(PI*t*.84))}) rotate(${num(-11*(1-out(t,.04,1.12)))}) scale(${num(.71+.29*r+.014*sin(PI*t*.91))})`);
      fade(n.tome,out(t,0,.28));
      const open=max(0,-turn);
      move(n.shadow,`translate(${num(87*(1-open))} 0) scale(${num(.54+.46*open)} 1)`);
      move(n.left,`matrix(${num(max(.0001,-turn))} ${num(turn<0?.36*sin(a):0)} 0 1 0 0)`);
      fade(n.left,turn<0?1:0);
      move(n.cover,`matrix(${num(max(.0001,turn))} ${num(-.36*sin(a))} 0 1 0 0)`);
      fade(n.cover,turn>0?1:0);
      fade(n.spine,smooth(t,.76,1.07));
      for(let i=0;i<4;i++) {
        const u=smooth(t,.556+(.104*(3-i)),1.158+(.104*(3-i)));
        const node=n["leaf"+i];
        if(u>0&&u<1) {
          const [path,ink]=sheet(u);
          set(n["page"+i],"d",path);set(n["type"+i],"d",ink);
          fade(node,min(1,u*19,(1-u)*14));
        } else fade(node,0);
      }
      const silk=out(t,1.02,1.64);
      move(n.ribbon,`translate(0 -116) scale(1 ${num(silk+.055*sin(PI*phase(t,1.15,1.81)))}) translate(0 116)`);
      fade(n.ribbon,silk);
      move(n.glint,`translate(108 -45) scale(${num(sin(PI*phase(t,1.31,2.04)))})`);
    }
    return {art,draw};
  }

  function pulse(p) {
    const {linear,radial,clip} = p;
    const aura=radial("aura",["00ecee/.4","00dcca/.25","0ad0cb/0"]);
    const spark=radial("spark",["ffffff","d2fff9/.8/.1","55fbe9/.44/.27","00eacc/0"]);
    const glass=linear("glass",["abfff9/.93","03f3de/.39/.21","42e6fa/.1/.49","0088c5/.26/.71","6efff4/.7"],"d");
    const gloss=linear("gloss",["c5ffff/.99","30fff5/0/.41","a6efff/.43/.86","feffff/.91"],"d");
    const tissue=radial("tissue",["093853/.14","006f8d/.15","2cd8f0/.25","15ffe5/.54"],'cx=".46" cy=".4" r=".72"');
    const flow=linear("flow",["71caff/0","3cefff/1/.17","ebffff/1/.41","f6fffe/1/.61","26fcd4/1/.83","51e4ff/0"]);
    const heart="M0 -71 C-48 -133 -129 -102 -128 -32 C-127 18 -86 53 -8 113 Q0 120 8 113 C86 53 127 18 128 -32 C129 -102 48 -133 0 -71Z";
    const core=clip("heart",P(heart,"white"));
    const path="M-254 4 H-123 C-107 4 -104 -16 -93 -16 S-79 4 -67 4 H-46 L-31 31 -7 -61 14 57 33 -8 47 4 H61 C76 4 77 -20 93 -20 S110 4 130 4 H254";
    const contour = line(heart,"#00dcde",17,'opacity=".075"')+
       line(heart,"#2cefed",8,'opacity=".12"')+P(heart,tissue)+P(heart,glass,'opacity=".88"')+
       group("raster",many(19,i=>line(`M-145 ${-110+i*12}Q-100 ${-140+i*12} -34 ${-94+i*12} T150 ${-112+i*12}`,
        "#7df9ff",1,'opacity=".21"'))+P("M-145 -122H145V-93Q0 -90 -121 5Z",gloss,'opacity=".5"'),core)+
       line(heart,"#5bfaf3",2.5)+line(heart,gloss,4)+at("scale(.936)",line(heart,gloss,1.3))+
       line("M-112 -52Q-103 -84 -72 -86 M44 72 Q99 26 106 9","#eeffff",3,'stroke-linecap="round" opacity=".8"');
    const dial=ring(151,"#77edea",.8,'opacity=".35"')+
      ring(174,"#46d8da",.9,'opacity=".38"')+ticks(120,169,10,"#32c0db",1.3)+
      ring(181,"#8efff0",2.7,'stroke-dasharray="16 26 44 58 124 300.6" stroke-linecap="round"') +
      many(4,i=>at(`rotate(${i*90})`,el(0,-181,3,3,"#a8fff4")+el(0,-181,11,11,spark)));
    const ellipseLines=many(4,i=>at(`rotate(${-36+i*12})`,
      el(0,0,196,129,"none",`stroke="#32ced4" stroke-width=".92" opacity="${.10+.044*i}"`)));
    const flecks=many(72,i=>{
      const a=i*2.39996,r=133+62*((i*11)%23)/23;
      return el(num(r*cos(a)),num(r*sin(a)),i%9?1:1.75,i%9?1:1.75,"#89ffee",`opacity="${.29+(i%6)/10}"`);
    });
    const trace = many(4,i=>line(path,flow,[24,12,7,3.8][i],
       `opacity="${[.05,.14,.3,1][i]}" pathLength="1" stroke-dasharray="1" stroke-linejoin="round" stroke-linecap="round"`));
    const art = group("aura",el(0,0,238,210,aura))+group("specks",flecks)+
      group("dial",dial)+group("meridian",ellipseLines)+
      group("echo1",ring(163,"#3df8f3",1.7))+group("echo2",ring(163,"#75ceee",1.3))+
      group("heart",contour)+group("trace",trace)+
      group("bead",el(0,0,39,39,spark)+el(0,0,5.4,5.4,"#fff")+shine(0,0,13,"#fff"))+
      group("glint",el(0,0,19,19,spark)+shine(0,0,8,"#f0ffff"));
    let length=0;
    function draw(n,t) {
      const deploy=out(t,0,.94);
      const up=phase(t,.08,1.55);
      const beat = t0=>{
        const x=t-t0;
        return x<0 ? 0 : sin(x*21)*Math.exp(-x*6.2);
      };
      const a=beat(.78)+.75*beat(1.71);
      move(n.dial,`rotate(${num(-70+65*deploy+t*6)}) scale(${num(.75+.25*deploy)})`);
      fade(n.dial,.79*deploy);
      move(n.meridian,`rotate(${num(13-20*t)}) scale(${num(.82+.18*deploy)})`);
      fade(n.meridian,deploy);
      move(n.specks,`scale(${num(.51+.49*deploy)}) rotate(${num(14*t)})`);
      fade(n.specks,smooth(t,.1,.76));
      fade(n.aura,.47*deploy+.7*a+.25);
      for(let i=1;i<=2;i++){
        const f=out(t,i===1?.79:1.72,i===1?1.69:2.56);
        move(n["echo"+i],`scale(${num(.55+.84*f)})`); fade(n["echo"+i],sin(PI*f)*.64);
      }
      move(n.heart,`scale(${(.64+.36*out(t,.33,1.05)+.152*a).toFixed(4)})`);
      fade(n.heart,smooth(t,.32,.88));
      if(!length) length=n.trace.lastElementChild.getTotalLength();
      for (const path of n.trace.children) set(path,"stroke-dashoffset",(1-up).toFixed(5));
      const pos=n.trace.lastElementChild.getPointAtLength(length*up);
      move(n.bead,`translate(${num(pos.x)} ${num(pos.y)})`);
      fade(n.bead,min(1,up*10,(1-up)*8));
      move(n.glint,`translate(-93 -94) scale(${num(1.4*sin(PI*phase(t,1.18,2.1)))})`);
    }
    return {art,draw};
  }

  function badge(p) {
    const {linear,radial,gold,clip,shadow} = p;
    const enamel=radial("enamel",["ef613b","bc311e","840e12","52091a","320515"],'cx=".38" cy=".19" r=".89"');
    const highlight=linear("light",["fff7c0/0","fff0ac/.08","fffdf3/.73","fff5c3/.25","ffe58f/0"]);
    const chrome=linear("chrome",["663619","ffe5a0/1/.12","fffdda/1/.22","b5722b/1/.35","633615/1/.49","cc8034/1/.68","fff1b1/1/.81","aa6929/1/.9","4f2215"],"d");
    const gilt=linear("gilt",["f8bd57","fdf0be","fffce5","f5ca7a","c38836","ffedb4"],"y");
    const fire=radial("fire",["fffcea","fff3a4/.58/.14","ff9254/.17/.52","f99731/0"]);
    const outline="M0 -161 Q55 -123 130 -116 Q137 -115 137 -108 L134 -3 C133 69 84 125 0 165 C-84 125 -133 69 -134 -3 L-137 -108 Q-137 -115 -130 -116 Q-55 -123 0 -161Z";
    const flush = clip("crest",P(outline,"white"));
    const base=at("translate(0 6)",P(outline,"#261114"))+
      P(outline,chrome,'stroke="#ffeeb2" stroke-width="1.7"')+
      at("scale(.976)",P(outline,"#71380d")+line(outline,"#804c20",2))+
      at("scale(.965)",P(outline,gold)+line(outline,"#ffe9a8",1.3))+
      at("scale(.9)",P(outline,"#4f190a")+line(outline,"#fff9ab",2.4))+
      at("scale(.873)",P(outline,enamel)+line(outline,"#eab15f",1.5));
    const engraving=at("scale(.842)",line(outline,"#fdb55e",1.6,'opacity=".84"')+
      at("scale(.965)",line(outline,"#efaa64",1.15,'stroke-dasharray="2 5" opacity=".8"')));
    const sunburst=group("rays",many(60,i=>at(`rotate(${6*i})`,P("M0 0 L-2 -160 H2 Z","#ffb371",'opacity=".10"'))),clip("inside",at("scale(.807)",P(outline,"white"))));
    const relief=at("translate(0 3)",repeatPair(
      P("M3 -22 Q32 -50 77 -31 V36 Q35 22 3 48Z",gilt,'stroke="#6e2912" stroke-width="1.1"')+
      line("M2 54 Q38 29 85 45 V-25",gilt,4.1,'stroke-linecap="round"')+
      line("M7 39V-16 Q30 -39 70 -27","#fffcdb",1.8)+
      many(5,i=>line(`M17 ${-15+10*i}Q35 ${-28+10*i} 64 ${-21+10*i}`,i===0?"#9e551f":"#ae6f2c",1.8,'stroke-linecap="round" opacity=".86"'))));
    const star=P("M0 -24 L6 -6 L24 0 6 6 0 24 -6 6 -24 0 -6 -6Z",gilt)+
      P("M0 -24 L6 -6 0 0 -6 6 -24 0 0 0 6 6 0 24 0 0Z",gold);
    const crest=base+sunburst+engraving+
      P("M0 -123 Q57 -94 105 -87 L105 -47 Q43 -35 -100 74 Q-114 51 -115 -94Z","white",'opacity=".065"')+
      group("pages",relief+at("translate(0 -75)",star)+
        at("translate(0 77) scale(.43)",star)+repeatPair(line("M17 76l20 -8",gilt,2)))+
      group("sweep",at("rotate(26)",`<rect data-f="beam" x="-360" y="-240" width="104" height="480" fill="${highlight}"/>`),flush);
    const laurelLeaf=(i,side)=>{
      const s=1-.43*pow(i/11,2);
      const leaf = P("M0 0 Q16 -13 46 0 C31 1 16 15 0 0Z",i%2===0?gold:chrome)+
        P("M0 0 Q16 -13 46 0 Q20 -3 0 0Z",gilt,'opacity=".82"')+
        line("M0 0 Q16 -3 39 -1","#7f440c",.7);
      return at(`rotate(${-10-10*i}) translate(0 174) rotate(${side===0?25:-32}) scale(${s})`,
         group(`sprig${i}a${side}`,leaf));
    };
    const branch=line("M-12 180 Q152 148 172 29 Q183 -28 149 -90",gold,3,'pathLength="1" stroke-dasharray="1" data-f="branch"')+
      many(12,i=>laurelLeaf(i,0)+laurelLeaf(i,1));
    const halo=ring(199,"#eabb64",1.1,'opacity=".47"')+
      ring(205,"#ffdd8f",1,'stroke-dasharray="1 5" opacity=".37"')+
      many(70,i=>at(`rotate(${-69+i*2})`,line("M0 -195v"+(i%4?7:16),"#ffda78",1,'opacity=".41"')))+shine(0,-199,7,"#ffdea0");
    const art = group("halo",halo)+group("shade",el(1,63,212,154,shadow))+
      group("branches",repeatPair(branch)+at("translate(0 179) scale(.59)",star))+
      group("metal",group("side",P(outline,"#784212",'stroke="#cd9651" stroke-width="3"'))+crest)+
      group("facet",el(0,0,45,45,fire)+shine(0,0,23,"#fff9da")+at("rotate(45)",shine(0,0,8,"#ffe9b0")));
    function draw(n,t) {
      const turn=out(t,0,1.22), angle=(-1.36*(1-turn)+.06*sin(phase(t,1.02,2.4)*PI));
      const size=.7+.3*out(t,.04,.96)+.018*sin(phase(t,.61,1.18)*PI);
      move(n.metal,`translate(0 ${num((1-turn)*24-5)}) scale(${(size*cos(angle)).toFixed(4)} ${size.toFixed(4)}) skewY(${num(-9*(1-turn))})`);
      move(n.side,`translate(${num(19*Math.tan(angle))} 4)`);
      fade(n.metal,out(t,0,.26));
      const open=out(t,.38,1.24);
      fade(n.pages,open);
      move(n.pages,`scale(${num(.78+.22*open)})`);
      fade(n.halo,smooth(t,.31,1.36));
      move(n.halo,`scale(${num(.78+.22*out(t,.15,1.44))})`);
      fade(n.shade,turn);
      fade(n.branches,smooth(t,.35,.72));
      const growth=smooth(t,.36,1.41);
      for(const path of n.both) set(path,"stroke-dashoffset",num(1-growth));
      for(let i=0;i<12;i++){
        const s=out(t,.46+.069*i,.94+.069*i);
        const tr=`scale(${num(s)}) rotate(${num(-28*(1-s))})`;
        for(const leaf of n.leaves[i])move(leaf,tr);
      }
      set(n.beam,"x",num(-367+631*smooth(t,.63,1.9)));
      const blink=sin(PI*phase(t,1.38,2.18));
      move(n.facet,`translate(128 -117) scale(${num(blink)})`);
    }
    return {art,draw};
  }

  const makers={book,pulse,badge};
  function selected() {
    try {
      const value=localStorage.getItem(KEY);
      if(choices.includes(value))return value;
    } catch { /* The default remains usable with storage blocked. */ }
    return "badge";
  }
  function allowed() {
    if(matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.motion==="off")return false;
    try{return localStorage.getItem("pp-motion")!=="0";}catch{return false;}
  }
  function scene(container,id,lang) {
    if(!choices.includes(id))id="badge";
    const p=paint(), {art,draw}=makers[id](p);
    const copy=lang==="zh"?["急救","面向警务人员"]:lang==="en"?["First aid","For police officers"]:["Первая помощь","Сотрудникам полиции"];
    container.classList.add("fa-cinema");
    container.dataset.scene=id;
    container.innerHTML=`<div class="fa-film" aria-hidden="true">
      <svg class="fa-drawing" viewBox="-260 -214 520 428" xmlns="http://www.w3.org/2000/svg" focusable="false">
        <defs>${p.defs.join("")}</defs>${art}
      </svg>
      <div class="fa-word">${copy[0]}</div>
      <div class="fa-caption">${copy[1]}</div>
      <div class="fa-ornament"><i></i></div>
    </div>`;
    const n={};
    for (const e of container.querySelectorAll("[data-f]"))n[e.dataset.f]=e;
    if(id==="badge") {
      n.both=container.querySelectorAll('[data-f="branch"]');
      n.leaves=Array.from({length:12},(_,i)=>container.querySelectorAll('[data-f^="sprig'+i+'a"]'));
    }
    const word=container.querySelector(".fa-word"),sub=container.querySelector(".fa-caption"),rule=container.querySelector(".fa-ornament");
    function render(ms){
      const t=ms/1000;
      draw(n,t);
      const f=out(t,.38,1.16),g=out(t,.61,1.37),h=out(t,.84,1.72);
      word.style.opacity=String(f);word.style.transform=`translateY(${(1-f)*38}%)`;
      sub.style.opacity=String(g);sub.style.transform=`translateY(${(1-g)*72}%)`;
      rule.style.opacity=String(h);rule.style.transform=`scaleX(${h})`;
    }
    return render;
  }
  function play(id,lang,done) {
    const doc=document.documentElement;
    if(!allowed()||document.querySelector(".pp-splash"))return false;
    const el=document.createElement("div");
    el.className="pp-splash";
    el.setAttribute("aria-hidden","true");
    document.body.appendChild(el);
    const mql=matchMedia("(prefers-reduced-motion: reduce)");
    let start, raf, auto, cleanup, leaving=false, finished=false;
    function finish(){
      if(finished)return;
      finished=true;cancelAnimationFrame(raf);clearTimeout(auto);clearTimeout(cleanup);
      document.removeEventListener("keydown",key,true);
      window.removeEventListener("pagehide",finish);
      window.removeEventListener("storage",motionChange);
      mql.removeEventListener?.("change",motionChange);
      el.remove();
      doc.classList.remove("pp-splash-pending","pp-splash-leaving");
      doc.removeAttribute("data-intro-paint");
      if(done) done();
    }
    function leave(){
      if(leaving||finished)return;
      leaving=true;cancelAnimationFrame(raf);
      doc.classList.add("pp-splash-leaving");
      el.classList.add("is-leaving");
      cleanup=setTimeout(finish,340);
    }
    function key(e){
      if(["Escape","Enter","Tab"," "].includes(e.key)) finish();
    }
    function motionChange() {if(!allowed())finish();}
    try {
      const render=scene(el,id,lang);
      render(0);
      function tick(time){
        if(finished||leaving)return;
        if(start===undefined)start=time;
        const elapsed=min(duration,max(0,time-start));
        render(elapsed);
        if(elapsed<duration)raf=requestAnimationFrame(tick);
      }
      doc.classList.add("pp-splash-pending");
      el.addEventListener("click",leave);
      document.addEventListener("keydown",key,true);
      window.addEventListener("pagehide",finish);
      window.addEventListener("storage",motionChange);
      mql.addEventListener?.("change",motionChange);
      raf=requestAnimationFrame(tick);
      auto=setTimeout(leave,duration);
      return true;
    } catch {
      finish();
      return false;
    }
  }
  window.PP_INTRO=Object.freeze({KEY,scene,selected,play,allowed,duration});
})();

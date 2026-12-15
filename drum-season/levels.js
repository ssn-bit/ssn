function drawFestival(c,id,beat,power,key,progress,next,view={sx:1,sy:1,holding:null,lead:0,hits:0}) {
  id=+id;
  if (![2,3,4,5].includes(id)) return;
  c.save();
  c.lineJoin=c.lineCap='round';
  const ink='#512f25',cream='#fff4d3',ivory='#fffbe8',gold='#ffbf38',red='#e64931',wine='#a93329',jade='#188878',deep='#195d57',mint='#91d8ad';
  const {sin,cos,PI}=Math, tau=2*PI,t=beat*PI,b=sin(2*t),p=power,dir=k=>k==='L'?-1:k==='R'?1:0;
  const soon=next&&next.type!=='avoid'?Math.max(0,1-Math.abs(next.until)/.52):0;
  const look=dir(key)*p+dir(next?.key)*soon*(1-p), lift=(key==='U'?1:key==='D'?-1:0)*p;
  function group(x,y,s,r,fn,sy=s){c.save();c.translate(x,y);c.rotate(r);c.scale(s,sy);fn();c.restore()}
  function draw(path,f,s,w){if(f){c.fillStyle=f;c.fill(path)}if(s){c.strokeStyle=s;c.lineWidth=w;c.stroke(path)}}
  function shape(d,f,s=ink,w=4){draw(new Path2D(d),f,s,w)}
  function line(d,s=ink,w=3){shape(d,null,s,w)}
  function oval(x,y,a,h,f,s=null,w=3,r=0){const z=new Path2D();z.ellipse(x,y,a,h,r,0,tau);draw(z,f,s,w)}
  function dot(x,y,a,f,s,w){oval(x,y,a,a,f,s,w)}
  function rect(x,y,w,h,f){c.fillStyle=f;c.fillRect(x,y,w,h)}
  function wash(y,h,...cols){let g=c.createLinearGradient(0,y,0,y+h);cols.forEach((v,i)=>g.addColorStop(i/(cols.length-1),v));return g}
  function glint(x,y,s,f=ivory){group(x,y,s,0,()=>shape('M0 -13 Q1 -2 9 0 Q1 2 0 13 Q-1 2 -9 0 Q-1 -2 0 -13',f,null))}
  function clouds(x,y,s){group(x,y,s,0,()=>{
    shape('M-95 9 Q-58 8 -54 0 Q-48 -18 -28 -10 C-25 -45 22 -46 24 -19 Q54 -29 56 -3 L96 0 Q88 9 62 9Z','#fff9e2cf','#e6bc7e',2);
    line('M-38 2 H-1 C17 2 13 -19 1 -16 Q-7 -14 -4 -8 M26 16 H69','#e6bc7e',2)
  })}
  function lantern(x,y,s){group(x,y,s,.055*sin(t*.57+x),()=>{
    line('M0 -170 V-30 M0 33 V67',ink,3);rect(-5,47,10,24,red);
    oval(0,0,34,38,red,ink,4);oval(0,0,22,37,'#ff703a',wine,2);oval(0,0,10,36,null,gold,2);
    for(let j of [-1,1]){rect(-17,34*j-5,34,10,ink);rect(-13,34*j-2,26,4,gold)}dot(0,43,5,gold,ink,2)
  })}
  function splash(x,y,s){group(x,y,s,0,()=>{
    shape('M-48 8 Q-39 -4 -17 0 Q-47 -30 -26 -24 Q-15 -21 -7 -8 C-7 -49 25 -39 9 -13 Q38 -34 24 -8 Q57 -13 54 6 Q12 17 -48 8',ivory,'#338e88',2.5);
    oval(-29,-40,4,8,ivory,jade,2,-.46);dot(24,-32,4,ivory);line('M-23 6 Q-3 1 18 6',mint,3)
  })}
  function eyes(x,y,r){dot(x,y,r,ivory,ink,4);dot(x+look*4,y+1-lift*3,r*.59,ink);dot(x+look*4-3,y-3-lift*3,r*.19,ivory)}
  function spark(x,y){if(p>.01){c.save();c.globalAlpha*=p;for(let i=0;i<9;i++){
    let a=tau*i/9+.3;glint(x+(90+55*(1-p))*cos(a),y+(75+35*(1-p))*sin(a),.8+p*.48,i%2?gold:ivory)
  }c.restore()}}
  const cue=next?Math.max(0,1-Math.abs(next.until)/.62):0;
  function marker(x,y,label,active,scale=1){group(x,y,scale,0,()=>{
    if(active)dot(0,0,25+23*(1-active),null,gold,5);
    dot(0,0,20,active?red:deep,ivory,3);
    c.textAlign='center';c.textBaseline='middle';c.fillStyle=ivory;c.font='bold 25px sans-serif';c.fillText(label,0,0);
  })}
  c.save();c.translate(600,300);c.scale(view.sx*1.5,view.sy*1.5);c.translate(-600,-300);
  rect(0,0,1200,600,wash(0,600,id===3?'#ed9d76':'#f7d496',cream,'#f9dfae'));
  if(id!==5){
    const sun=id===3?600:740-progress*210;
    dot(sun,188,110,id===3?'#fff7d8':'#ffbd6988');dot(sun,188,99,null,'#fff5d8',3);
    for(let i=0;i<6;i++)clouds(27+218*i+15*sin(t*.16+i),100+53*sin(i*4),.7+i%3*.24);
    for(let k=0;k<2;k++)for(let i=-1;i<7;i++){
      const x=i*242+k*87-60*progress;
      group(x,300+k*18,1,0,()=>{
        shape('M-216 4 Q-120 -27 -83 -91 Q-39 -152 -7 -116 C34 -95 43 -23 213 3Z',k?'#77b3a1':'#b9d4ae',null);
        line('M-87 -70 Q-48 -129 -20 -116 M-41 -83 L-29 -102 M-28 -78 L-18 -93','#fffce34d',5)
      },.55+.48*cos(i*3+k)**2)
    }
    if(id!==3){
      rect(0,309,1200,291,wash(309,291,'#c4e5c4','#78c7ba','#369d99'));
      for(let i=0;i<90;i++){
        const x=(i*193+1200-(id===4?progress*840:0))%1200,y=316+(i*71)%280;
        oval(x+10*sin(i+t*.4),y,8+i%6*7,1.6,i%3?'#fffce595':'#25868450')
      }
    }
  }
  c.restore();
  if(id===2){
    // Curled lily leaves and layered lotus petals.
    function leaf(x,y,s,r=0){group(x,y,s,r,()=>{
      oval(1,9,78,28,'#22696377');shape('M-2 2 L-59 -20 C-12 -47 82 -29 81 2 C80 38 -46 42 -76 13 Q-86 4 -76 -9Z','#59ae76',deep,4);
      line('M-60 12 L-2 2 L43 -20 M-11 25 L-2 2 L64 10 M21 22 L-2 2','#bde481',3);oval(34,-6,8,4,ivory);dot(49,-9,2.6,ivory)
    })}
    function lotus(x,y,s,a){group(x,y,s,0,()=>{
      for(let j of [0,-1,1,-2,2,-3,3])group(0,0,1,j*(.39+.075*a),()=>{
        shape('M0 3 C-29 -10 -22 -44 0 -70 C21 -41 30 -19 0 3Z',wash(-70,72,'#f85566','#ffb2a3',cream),'#963d3a',3);
        line('M0 -48 Q-7 -28 0 -6',ivory,2)
      },1-Math.abs(j)*.06);
      oval(0,-3,21,10,gold,ink,3);for(let i=-2;i<=2;i++)dot(i*7,-6+(i%2)*3,2.6,ivory)
    })}
    for(let d of [-1,1]){
      group(600,0,d,0,()=>{
        for(let i=0;i<8;i++)group(300+i*45,425,1,.25*sin(i*8)+.03*b,()=>{
          line('M0 0 Q-20 -102 0 -217',deep,5);shape('M-1 -35 Q-66 -101 -55 -162 Q-20 -139 -1 -35','#45956e',deep,3);
          oval(0,-227,10,34,'#ac5833',ink,3)
        },.5+i%4*.19);
        leaf(393,345,.84);lotus(390,336,.75,.2);leaf(525,438,1.6);lotus(520,417,1.41,.4);
        leaf(299,506,1.4,.1);leaf(94,560,1.23,-.11);
      },1);
      let x=600+d*161,y=371+4*sin(t+d),a=key==='S'||dir(key)===d?p:0;
      oval(x,y+10,103+16*a,31,null,ivory,3);leaf(x,y,1.03,d*.07);lotus(x,y-13-a*12,1.16+a*.16,a);
      if(a)spark(x,y-54);
      if(!view.menu){
        const catching=dir(next?.key)===d?cue:0;
        if(catching){oval(x,y+1,89,37,null,gold,5);lotus(x,y-45-133*(1-catching),.62+.25*catching,catching)}
        marker(x,y+13,d===-1?'←':'→',catching);
      }
      group(x+17*sin(t*.4),218+d*14+10*sin(t*.76),.72,d*.18,()=>{
        for(let j of [-1,1])for(let k of [-1,1])oval(j*21,k*6,23,6,'#fffbe9db',deep,2,j*k*(.24+.14*b));
        oval(0,7,4,23,red,ink,2);dot(0,-12,8,gold,ink,2);dot(-4,-14,3,ink);dot(4,-14,3,ink)
      })
    }
    oval(600,412,135,35,null,ivory,4);leaf(600,400+4*b,1.41);
    group(600+look*32,317+6*b-42*p-12*lift,1,-.12*look,()=>{
      for(let d of [-1,1])oval(d*50,47,34,22,'#79bc55',ink,5,-d*.7);
      oval(0,25,60,58,'#81c355',ink,5);oval(0,37,43,40,cream,ink,3);
      shape('M-44 0 Q-85 42 -96 10 L-91 32 L-117 36 Q-79 59 -33 18',red,ink,4);
      oval(0,8,60,18,red,ink,5);dot(0,23,11,gold,ink,3);line('M0 26 V33');
      shape('M-69 -50 C-83 -112 -14 -110 -15 -75 Q0 -80 15 -75 C24 -115 83 -103 69 -50 C112 35 -111 35 -69 -50Z','#95d858',ink,6);
      for(let d of [-1,1]){
        eyes(d*44,-68,22);oval(d*54,-26,13,7,'#ff9676');dot(d*6,-43,2.5,ink);
        group(d*45,45,d,-d*(.2+Math.max(0,d*look)*1.6+p*.42),()=>{
          shape('M-12 -10 Q-17 9 -12 25 C-26 39 -6 43 -4 33 C-5 49 13 46 9 33 C21 46 29 29 13 25 L11 -9','#95d858',ink,4)
        },1)
      }
      if(p>.25){oval(0,-22,22,12,ink);oval(0,-17,12,5,'#ff9780')}else line('M-23 -28 Q0 -9 23 -28',ink,4);
      group(0,-83,.42,.1*b,()=>lotus(0,0,1,.2))
    });
    if(next?.type==='avoid'&&cue)marker(600,195-20*cue,'×',cue,1.4);
    if(p>.1)for(let d of [-1,1])splash(600+d*89,410,p*.7)
  }
  function dragon(x,y,s,r,color){group(x,y,s,r,()=>{
    for(let j=0;j<2;j++)group(-50+56*j,-39,.8,-.24+j*.18,()=>{
      shape('M3 7 Q-26 -8 -30 -30 C-65 -32 -62 -54 -50 -48 L-33 -44 C-45 -88 -21 -77 -21 -55 L-13 -33 Q2 -58 8 -46 L-5 -23 L15 -3Z',gold,ink,5)
    });
    shape('M-48 49 Q-101 64 -119 29 L-88 30 Q-124 6 -132 -32 L-91 -18 Q-120 -58 -104 -82 Q-73 -44 -48 -60 L-7 -23Z',red,ink,5);
    line('M-95 -44 Q-68 -21 -53 -23 M-100 -7 L-63 9 M-93 39 L-67 36',gold,5);
    shape('M-56 31 Q-41 85 53 72 Q85 70 78 41 L68 27Z',gold,ink,5);
    shape('M-29 21 Q-8 69 69 51 L61 22',wine,ink,4);
    shape('M1 31 L13 51 L21 29 M42 34 L56 51 L61 33',ivory,ink,3);
    shape('M-76 6 C-81 -40 -57 -64 -8 -56 Q33 -75 55 -23 C105 -33 109 29 68 38 Q22 46 -14 31 Q-61 67 -76 6Z',color,ink,6);
    oval(-45,15,15,9,'#ff9170');eyes(25,-28,24);eyes(-28,-23,29);
    shape('M-63 -40 Q-70 -80 -34 -64 L-2 -48 Q-4 -36 -21 -42 Q-54 -56 -63 -40 M4 -48 Q36 -83 52 -53 L49 -42 Q39 -58 11 -37Z',red,ink,4);
    oval(54,12,40,23,gold,ink,4);oval(36,10,6,8,ink);oval(71,7,6,8,ink);
    const whisk='M23 21 C-8 15 -39 96 -94 61 Q-114 42 -93 42 M81 19 C112 41 129 -18 105 -9';
    line(whisk,ink,8);line(whisk,cream,4);
    group(3,70,1,.18*b,()=>shape('M-24 -6 Q-43 21 -77 11 Q-62 36 -31 28 L-45 45 Q-5 47 11 -3',red,ink,4));
    for(let j=0;j<3;j++)dot(-66+j*6,-3+j%2*6,2,gold)
  })}
  if(id===3){
    rect(-1200,316,3600,1200,wash(316,284,'#72b3a2','#216c6a'));
    for(let i=0;i<10;i++){
      let x=120*i+55,y=373+31*sin(i*5);
      group(x,y,1,0,()=>{
        rect(-53,0,106,125,'#9c5141');shape('M-72 1 Q-34 2 0 -55 Q31 0 72 1 L50 14 H-50Z',deep,ink,3);
        line('M-64 2 Q0 14 64 2',gold,3);for(let j=-2;j<=2;j++)rect(j*18-6,24,12,30,'#ffcd66')
      });
      clouds(x,470+35*sin(i),1.6);clouds(x,568+18*cos(i),2)
    }
    line('M0 56 Q291 169 600 42 Q887 170 1200 56',ink,4);
    for(let d of [-1,1])for(let i=0;i<4;i++)lantern(600+d*(288+86*i),175+30*cos(i)-i*5,1.23-i*.14);
    for(let i=0;i<36;i++)glint(i*321%1200,90+(i*77%326),.62+.35*sin(t+i));
    const sustain=view.holding;
    const rx=view.menu?569:sustain!==null?680-236*sustain:680+170*(1-cue)-180*p,ry=295-17*p;
    function hoop(side){group(rx,ry,side,0,()=>{
      const arc='M0 -132 C75 -132 75 132 0 132';
      line(arc,ink,24);line(arc,red,16);line(arc,gold,7);
      for(let j=-4;j<=4;j++){let a=j*.34;dot(56*cos(a),132*sin(a),7,gold,ink,2);dot(56*cos(a)-2,132*sin(a)-2,2,ivory)}
    },1)}
    hoop(1);
    const dx=680+24*p+10*progress,dy=282+13*sin(t)-28*p;
    for(let i=13;i>=0;i--){
      const x=dx-21*i,y=dy+sin(i*.52)*41+sin(t-i*.39)*15;
      group(x,y,1-i*.032,0,()=>{
        if(i===13)shape('M0 0 C-48 7 -55 -31 -61 -73 L-33 -47 L-34 -82 Q-4 -57 10 -16',red,ink,5);
        shape('M-21 -22 L-31 -62 Q-9 -55 6 -27',gold,ink,4);
        oval(0,0,30,44,i%2?red:jade,ink,4);oval(4,0,20,40,null,gold,4);
        shape('M-20 13 Q-12 38 14 21 L17 36 Q-7 54 -20 28Z',cream,ink,3);glint(-10,-9,.72,gold)
      })
    }
    dragon(dx,dy,.91,-.07+.085*b-.13*p,jade);hoop(-1);spark(dx,dy);
    if(sustain!==null){
      line('M452 425 H748',ink,19);line('M452 425 H748',cream,12);line(`M452 425 H${452+296*sustain}`,red,12);
      glint(452+296*sustain,425,1.8,gold);
      for(let i=0;i<10;i++)glint(rx+76*cos(i*.628+t),ry+148*sin(i*.628+t),1.3);
    }
    group(811,214+24*sin(t*.65),1,.2*t,()=>{
      dot(0,0,27,gold,ink,4);shape('M0 -25 C-49 12 25 -8 0 25 C45 -9 -26 4 0 -25',red,ink,2);glint(10,-12,.7)
    })
  }
  if(id===4){
    for(let i=0;i<16;i++)group(i*94-100-progress*140,300,1,0,()=>{
      line('M0 4 V-99','#895841',3);shape('M0 -97 Q-26 -107 -63 -90 L-45 -83 L-62 -68 Q-26 -81 0 -67Z',i%2?red:gold,ink,2);dot(0,-101,4,gold)
    });
    for(let d of [-1,1])group(600+d*327-196*view.lead+16*sin(t*.34+d),245+20*d,.58,0,()=>{
      for(let i=-2;i<=2;i++){
        dot(i*49,-29,20,cream,ink,3);oval(i*49,-44,24,8,jade,ink,3);dot(i*49+9,-28,3,ink)
      }
      shape('M-170 -34 Q-33 15 170 -35 L119 24 H-115Z',d>0?red:jade,ink,4);
      for(let i=-2;i<=2;i++)line(`M${i*49} -9 l${-20-28*sin(t)} 63`,ink,6)
    });
    oval(600,411,247,30,'#217f7866');
    group(589+10*look+9*p+24*view.lead,332+5*b,1,.021*cos(t),()=>{
      shape('M-169 31 Q-245 23 -234 -79 L-209 -53 L-202 -94 Q-160 -45 -169 31',jade,ink,5);line('M-186 7 L-211 -42',gold,6);
      for(let i=-1;i<=1;i++)group(i*92-38,-4,1,.11*cos(t)-.09*p,()=>{
        const tunic=[jade,red,'#e1922b'][i+1];
        shape('M-32 24 L-31 -19 Q-22 -52 23 -37 Q42 -28 35 24Z',tunic,ink,5);
        line('M-19 -30 L4 -5 L24 -32',cream,5);
        for(let d of [-1,1]){dot(d*30,-102,15,cream,ink,4);dot(d*30,-102,8,'#e99977')}
        oval(0,-72,45,41,cream,ink,5);
        shape('M-44 -82 Q-8 -94 43 -83 L39 -98 Q0 -112 -41 -97Z',tunic,ink,4);
        shape('M-42 -86 L-66 -106 L-63 -91 L-78 -89 Q-65 -77 -42 -80',tunic,ink,3);
        dot(1,-94,7,gold,ink,2);
        for(let d of [-1,1]){oval(9+d*18,-68,5,8,ink);oval(6+d*27,-55,8,5,'#ff9979')}
        dot(11,-57,4,ink);line('M1 -51 Q8 -45 11 -53 Q17 -45 22 -52',ink,2.5)
      });
      shape('M-214 -9 Q-57 16 111 -2 Q149 -9 137 -70 L198 -59 Q212 82 114 84 L-145 84 Q-187 73 -214 -9Z',red,ink,6);
      shape('M-202 9 Q-25 41 151 6 Q153 56 117 61 H-159Z',jade,ink,4);
      for(let i=0;i<10;i++)group(-155+30*i,27+7*cos((i-5)*.45),1,0,()=>line('M-15 0 Q0 30 15 0 M-8 0 Q0 16 8 0',gold,3));
      line('M-206 -2 Q-8 24 136 0 M-144 73 H111',gold,6);
      dragon(169,-60,.66,-.14+.08*b,'#68b877');
      for(let j=-1;j<=1;j++){
        const a=.26+.52*cos(t)-.34*look, x=j*92-33+12*sin(t),y=-9+9*b;
        group(x,y,1,a,()=>{
          line('M0 -40 V91',ink,13);line('M0 -40 V91','#ebaa58',6);
          shape('M-5 59 Q-22 74 -15 118 Q0 128 15 118 Q22 79 5 59Z',gold,ink,4);line('M0 71 V112',red,4);
          dot(0,-26,12,cream,ink,4);dot(0,8,12,cream,ink,4)
        });
        splash(x-105*sin(a),100,.5+.33*p+.1*b)
      }
      splash(186,72,.87+.3*p);spark(164,-70)
    });
    if(!view.menu)for(const d of [-1,1])marker(600+d*169,431,d<0?'←':'→',dir(next?.key)===d?cue:0);
    for(let i=0;i<14;i++)group(i*102-80-progress*95,503+40*sin(i*8)+7*b,1.12,0,()=>{
      shape('M-80 42 Q-41 40 -28 -7 Q-16 -51 22 -36 Q47 -23 20 -6 Q28 -22 8 -17 Q-15 -4 42 19 L88 48',jade,deep,4);
      line('M-59 39 Q-29 28 -20 -7 Q-11 -32 12 -30 M-13 15 Q-4 35 29 39',cream,5)
    })
  }
  if(id===5){
    c.save();c.translate(600,300);c.scale(view.sx*1.5,view.sy*1.5);c.translate(-600,-300);
    const light=c.createRadialGradient(600,300,60,600,300,630);
    light.addColorStop(0,ivory);light.addColorStop(.54,'#ffe3a2');light.addColorStop(1,'#bb592f');rect(0,0,1200,600,light);
    c.restore();
    for(let r of [203,214,250])dot(600,306,r,null,'#db8e423d',3);
    for(let i=0;i<32;i++)group(600,306,1,i*PI/16,()=>shape('M0 216 L14 231 L0 247 L-14 231Z',null,'#db8e4244',3));
    for(let d of [-1,1])group(600,0,d,0,()=>{
      shape('M0 0 H620 V600 H463 Q433 452 512 323 Q306 241 298 103 Q81 144 0 0',wine,ink,7);
      shape('M0 0 H607 V596 H539 L558 308 Q372 188 392 46 Q90 109 0 0',red,ink,5);
      line('M19 0 Q111 128 306 88 Q341 255 525 313 Q463 414 477 600 M440 0 Q419 144 574 303',gold,6);
      lantern(368,215,1.34);lantern(477,157,.92);
      for(let i=0;i<8;i++)glint(290+i*24,340+53*sin(i),1,gold)
    },1);
    rect(-1200,469,3600,1200,ink);rect(-1200,479,3600,1200,wine);rect(-1200,484,3600,6,gold);
    for(let i=0;i<20;i++)group(60*i,533,1,0,()=>line('M0 5 L30 -25 L60 5 L30 35Z M13 5 L30 -12 L47 5 L30 22Z',gold,3));
    for(let d of [-1,1])group(600+213*d,153,d,0,()=>{
      rect(-11,0,22,315,ink);rect(-5,0,10,315,red);shape('M-29 313 L-15 284 H15 L29 313Z',jade,ink,4);
      for(let j of [42,252,278]){rect(-15,j,30,12,ink);rect(-13,j+3,26,6,gold)}
    },1);
    shape('M360 132 Q399 158 444 144 H756 Q801 158 840 132 L820 173 H380Z',red,ink,6);line('M380 154 Q600 165 820 154',gold,5);
    for(let i=0;i<4;i++){
      const k='LUDR'[i],a=key===k?p:0,x=450+i*100,h=1.13-i*.083;
      group(x,173,1,a*.22*cos(13*p),()=>{
        oval(0,15,11,17,null,ink,7);oval(0,15,11,17,null,gold,3);
        group(0,26,1,0,()=>{
          shape('M-29 0 Q0 -10 29 0 L42 104 Q0 81 -42 104Z',wash(0,100,a>.3?gold:'#b6b461',jade,deep),ink,5);
          shape('M-31 9 Q0 0 31 9 L32 22 Q0 14 -32 22Z M-39 82 Q0 66 39 82 L41 96 Q0 77 -41 96Z',gold,ink,3);
          shape('M0 20 L12 48 L0 74 L-12 48Z',a>.2?ivory:red,ink,3);dot(0,48,5,gold);
          for(let d of [-1,1])for(let j=0;j<3;j++)dot(d*(20+j*2),32+j*15,5,gold,ink,2)
        },h);
        if(!view.menu)marker(0,26+45*h,'←↑↓→'[i],next?.key===k?cue:0,.91);
        if(a>.02)for(let d of [-1,1])for(let j=0;j<3;j++)glint(d*(42+j*5),58+j*24,a,gold)
      })
    }
    // Two articulated cut-paper musicians.
    for(let d of [-1,1]){
      const side=d===1?'LU':'RD',a=side.includes(key)?p:0,inner=side[1]===key,cloth=d===1?red:jade;
      group(600-d*120,395+3*b,d,-d*.06*sin(t),()=>{
        line('M-24 52 L-35 74 H-14 M11 49 L19 72 H40',ink,11);
        shape('M-29 -15 Q-4 -32 22 -16 Q24 29 49 55 Q-17 72 -64 46 Q-29 29 -29 -15Z',cloth,ink,5);
        line('M-48 43 Q-18 57 32 49 M-20 -7 L9 17 L17 0',gold,4);
        for(let i=-1;i<=1;i++)glint(-7+i*22,34,.76);
        line('M-22 -6 L-59 11 L-75 -14',ink,16);line('M-22 -6 L-59 11 L-75 -14',cloth,9);dot(-59,11,5,gold);
        shape('M-31 -21 Q-68 -63 -29 -81 Q12 -106 29 -61 L40 -50 L30 -44 Q32 -14 -2 -16Z',cream,ink,5);
        shape('M-26 -27 Q-17 -56 20 -69 Q-16 -113 -56 -65 L-72 -75 Q-61 -42 -40 -43 L-63 -13Z',ink,ink,4);
        line('M4 -55 Q12 -62 20 -56 M18 -32 L26 -36',ink,3);dot(15,-49,4,ink);oval(3,-38,9,5,'#f28e6e');
        shape('M-53 -66 L-54 -97 L-31 -81 L-15 -109 L-4 -83 L15 -97 L16 -70Z',cloth,ink,4);
        for(let i=0;i<3;i++)dot(-45+i*24,-80-(i===1?15:0),6,gold,ink,2);
        dot(-23,-54,11,red,ink,3);glint(-23,-54,.73);line('M-23 -42 V-11',gold,4);
        const ex=53+7*b,ey=-14-19*a;
        line(`M10 -7 L38 5 L${ex} ${ey}`,ink,20);line(`M10 -7 L38 5 L${ex} ${ey}`,cloth,12);dot(38,5,5,gold);
        const mx=85+(inner?-15:-115)*a,my=-57-39*a;
        line(`M${ex} ${ey} L${mx} ${my}`,ink,7);dot(mx,my,11,red,ink,4);dot(ex,ey,9,cream,ink,3);
        line(`M${ex} ${ey+9} L94 125 M-75 -14 L-103 124`,'#54332999',2)
      },1)
    }
  }
  for(let i=0;i<540;i++)rect(i*487%1200,(i*i*17+i*97)%599,1+i%4,1,i%2?'#71391513':'#ffffee42');
  c.restore();
}

// Each cell is half a beat. H starts a two-beat sustain, X is a rest with a frog.
const levels=[
 ['击鼓迎春',96,'S','红点中心与金圈重合时，按空格或点鼓。先听四拍，再跟着虎仔敲。',['S...S...','S.S.S...','S.S.S.S.','S...S.S.','S.S.SS..']],
 ['荷塘采莲',94,'LR','点左右荷叶或按对应方向键接莲花。绿底叉号是青蛙，这一拍不要按任何键。',['L...R...','L.R.X...','R.L.L.R.','X.R.L...','R.R.X.L.']],
 ['灯笼舞龙',112,'S','点击龙灯或按空格，长条从头按到尾，让龙灯穿环。提前松开会漏拍。',['H.....S.','S.S.SS..','S.H.....','S.S.S.S.','H....SS.']],
 ['龙舟竞渡',120,'LR','点船身左右侧或按左右键交替划桨，命中可超越对手。后半程会有连续半拍，注意冲刺！',['A.A.A.A.','A.A.A...','A.A.AA..','A.A.A.A.','AAAAA.A.']],
 ['编钟皮影',108,'LUDR','点击亮起的编钟或按对应方向键。相邻箭头也要逐个按，不用同时按。',['L.U.R...','D.R.U.L.','U.D.LR..','R.U.D.U.','LUR.D.R.']]
].map(([name,bpm,keys,tip,bars],i)=>{
 const beat=60/bpm,notes=[],visualEvents=[],order=[0,0,1,0,2,1,3,2,1,4,2,3,4,2,4,0];let side=0;
 order.forEach((bar,j)=>{
  visualEvents.push({time:(4+j*4)*beat,type:j%4?'pulse':'bloom'});
  [...bars[bar]].forEach((v,k)=>{if(v==='.')return;
   const type=v==='H'?'hold':v==='X'?'avoid':'tap';
   notes.push({time:(4+j*4+k/2)*beat,type,key:v==='A'?'LR'[side++%2]:v==='X'||v==='H'?'S':v,length:type==='hold'?2*beat:0});
  });
 });
 return {id:i+1,name,bpm,keys,tip,beat,notes,visualEvents,duration:70*beat,audioUrl:null};
});

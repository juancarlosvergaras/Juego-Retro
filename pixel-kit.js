(function(root){
  'use strict';
  // Biblioteca de pixel art de la interfaz, común a todas las misiones.
  // Cada pieza se escribe como una rejilla de letras sobre una sola paleta, se
  // convierte una vez en lienzo y después solo se copia. Para añadir una pieza:
  //   ArcadePixelKit.define('mi-icono',['..kk..','.kwwk.',…]);
  // Para usarla:
  //   ArcadePixelKit.draw(ctx,'mi-icono',x,y,{scale:2});      // centrada en (x, y)
  //   ArcadePixelKit.icon('mi-icono',2)                       // <canvas> para la interfaz
  // Los retratos de la radio salen de una hoja (assets/sprites/build-pixel-kit.py).
  const palette={
    k:'#0b1420',w:'#ffffff',g:'#a9bbc6',d:'#4f616e',
    r:'#e8503c',R:'#8e2326',p:'#ffab94',
    o:'#f7b64c',O:'#b8651c',y:'#ffe9a3',
    c:'#8ff0dc',C:'#2f8f88',b:'#6bb8ec',B:'#274f7c',
    n:'#9be3a2',N:'#3f7a4a',v:'#b58cff',V:'#5a3a96',t:'#7c4c2a'
  };
  const art={},cache=new Map();
  function define(id,rows,group='propio'){
    const width=Math.max(...rows.map(row=>row.length));
    art[id]={id,group,width,height:rows.length,rows:rows.map(row=>row.padEnd(width,'.'))};
    for(const key of cache.keys())if(key.startsWith(id+'|'))cache.delete(key);
    return art[id];
  }

  // ── Estado del cazador ──
  define('heart',['.kkk..kkk.','krrrkkrrrk','krpprrrrrk','krprrrrrrk','krrrrrrrrk','.krrrrrRk.','..krrrRk..','...krRk...','....kk....'],'estado');
  define('shield',['kkkkkkkkkk','kbbbbwbbbk','kbwbbbbbBk','kbwbbbbbBk','kbbbbbbbBk','.kbbbbbBk.','.kBbbbBBk.','..kBbBBk..','...kBBk...','....kk....'],'estado');
  define('jump',['....kk....','...kyyk...','..kyooyk..','.kyooooyk.','kkkkooOkkk','...kooOk..','...kooOk..','...kOOOk..','...kkkkk..'],'estado');
  define('fuel',['..kkkkkkk.','.kddkkkrrk','kkkkkkkkrk','krrrrrrrkk','krwwwrrRk.','krrrwrrRk.','krrwrrrRk.','krrwrrrRk.','krrrrrrRk.','kRRRRRRRk.','kkkkkkkkk.'],'estado');
  define('life',['...kkkkkk...','..kNnnNNNk..','.kNnnNNNNNk.','.kNnNNNNdNk.','kNNNNNNNNNNk','kkkkkkkkkkkk','.kpppppppOk.','.kpkkppkkOk.','.kpppppppOk.','..kpppppOk..','...kkkkkk...'],'estado');
  define('medkit',['...kkkk...','..kg..gk..','kkkkkkkkkk','kwwwrrwwwk','kwwwrrwwgk','kwrrrrrrgk','kwrrrrrrgk','kwwwrrwwgk','kggggggggk','kkkkkkkkkk'],'estado');
  // ── Munición y golpes ──
  define('bullet',['..kk..','.kOOk.','.kOok.','kOOook','kkkkkk','koyyok','koyoOk','koyoOk','koyoOk','kOOOOk','kkkkkk'],'munición');
  define('shell',['.kkkk.','krrprk','krrprk','krrprk','krrprk','krrprk','kRRRRk','koyyok','kOooOk','kkkkkk'],'munición');
  define('rocket',['....kkk','...kwrk','..kwwrk','.kgwwk.','.kgwgk.','kkgggk.','krkgkk.','krRkrk.','.kykRk.','kyok.k.','.k.....'],'munición');
  define('arrow',['.....kkkk','.....kggk','....kkwgk','...ktkkkk','..ktk....','.ktk.....','krkk.....','krrk.....','kkkk.....'],'munición');
  define('grenade',['..kkkk..','.kddkook','..kkkkok','.kNNNkok','kNnNkNk.','kNNNNkk.','kNkNkNk.','kNNNNNk.','.kNNNk..','..kkk...'],'munición');
  define('blade',['.......kk','......kwk','.....kwgk','....kwgk.','...kwgk..','kk.kgk...','kokkk....','.kook....','ktkok....','ktk.k....','.k.......'],'munición');
  define('claw',['k..k..k..','kwkkwkkwk','kwkkwkkwk','.kwkkwkkw','.kwkkwkkw','..kwkkwkk','..kwkkwk.','...kk.kk.'],'munición');
  define('fist',['..kkkkkkk.','.krrkrrkrk','krprrprrrk','krrkkkkkkk','krrkpprrrk','krrrkkkkkk','kRrrrrrrRk','.kRRRRRRk.','.kwwwwwgk.','.kkkkkkkk.']);
  define('boot',['...kkkkk..','..kOooook.','..kOoooOk.','..kOoooOk.','.kOooooOk.','kOooooookk','koyooooook','kOOOOOOOOk','kdkdkdkddk','kkkkkkkkkk']);
  define('sweep',['.........k','.......kkk','kkk...kyyk','kyyk.kyyok','kyyykyyok.','.kyyyyok..','..kyyook..','...kkkk...','.kwwwwwwk.','kkkkkkkkkk']);
  define('spin',['...kkkk...','.kkyyyykk.','kyykkkkyyk','kyk.kkkkyk','kkkkyyykkk','kkkyykkkkk','kykkkk.kyk','kyykkkkyyk','.kkyyyykk.','...kkkk...']);
  define('bolt',['....kkkk','...kyyk.','..kyyk..','.kyyokk.','kyyyyyk.','kkkyok..','..kyok..','..kok...','.kok....','.kk.....'],'munición');
  define('infinite',['.kkk..kkk.','kyyokkyyok','kykkoyokok','kykkyoykok','kyyokkyyok','.kkk..kkk.'],'munición');
  // ── Combate y misión ──
  define('skull',['..kkkkkk..','.kwwwwwwk.','kwwwwwwwgk','kwkkwwkkgk','kwkkwwkkgk','kwwwkkwwgk','.kwwwwwgk.','..kwkwkgk.','..kwkwkgk.','...kkkkk..'],'combate');
  define('headshot',['...kkkk...','.kkrrrrkk.','.krkkkkrk.','krk.rr.krk','krkrwwrkrk','krkrwwrkrk','krk.rr.krk','.krkkkkrk.','.kkrrrrkk.','...kkkk...'],'combate');
  define('alert',['.kkkk.','.krrk.','.krrk.','.krrk.','.krRk.','.krRk.','.kkkk.','.krrk.','.krRk.','.kkkk.'],'combate');
  define('chevron',['kk....','kok...','kook..','kyook.','kyyook','kyook.','kook..','kok...','kk....'],'combate');
  define('wheel',['...kkkk...','.kkwggdkk.','.kwkggkdk.','kwgkggkgdk','kggkoOkggk','kggkOOkggk','kdgkddkgdk','.kdkddkdk.','.kkdgddkk.','...kkkk...'],'misión');
  define('star',['....kk....','...kyok...','...kyok...','kkkyyookkk','kyyyyooook','.kyyyoook.','..kyyook..','.kyyooook.','.kyokkook.','kook..kook','kkk....kkk'],'misión');
  define('clock',['..kkkkk..','.kwwwwwk.','kwwwkwwgk','kwwwkwwgk','kwwwkkwgk','kwwwwwwgk','kwwwwwggk','.kggggdk.','..kkkkk..'],'misión');
  define('flag',['kkkkkkkk..','kgknnnnkkk','kgknnnnnnk','kgknNnnnNk','kgkNNNNkk.','kgkkkkkk..','kgk.......','kgk.......','kgk.......','kkk.......'],'misión');
  define('tower',['......kkkk','kkkkkkkook','kookokookk','kkkkkkookk','...kgkOkk.','..kggdkOk.','..kkgdkOk.','..kggdkOk.','..kkgdkOk.','..kggdkOk.','..kkkkkkk.'],'misión');
  define('coin',['..kkkk..','.kyyook.','kyoooook','kyokkoOk','kyokkoOk','kooooOOk','.koOOOk.','..kkkk..'],'misión');
  define('heli',['kkkkkkkkkkkk','kggggggggggk','kkkkkkgkkkkk','.....kgk....','kk.kkNNkkk..','kNkNnnNNkck.','kNNNNNNNkcck','.kkkNNNNNNNk','...kkkkkkkk.','...k....k...','..kkkkkkkk..'],'misión');
  define('radio',['k......kkk..','kk....kcccck','.k...kck.k.k','kkkkkkkk.k..','kggggggdk...','kgkckckdk...','kgkkkkkdk...','kgggooggdk..','kgkkkkkddk..','kddddddddk..','kkkkkkkkkk..'],'misión');
  // ── Controles ──
  define('mouse-left',['..kkkkkk..','.krrkwwwk.','krrrkwwwwk','krrrkwwwwk','kkkkkkkkkk','kwwwwwwwgk','kwwwwwwwgk','kwwwwwwwgk','kwwwwwwggk','.kwwwwggk.','..kkkkkk..'],'controles');
  define('mouse-right',['..kkkkkk..','.kwwkrrrk.','kwwwkrrrrk','kwwwkrrrrk','kkkkkkkkkk','kwwwwwwwgk','kwwwwwwwgk','kwwwwwwwgk','kwwwwwwggk','.kwwwwggk.','..kkkkkk..'],'controles');
  define('mouse-wheel',['..kkkkkk..','.kwwrrwwk.','kwwkrrkwwk','kwwkrrkwwk','kkkkkkkkkk','kwwwwwwwgk','kwwwwwwwgk','kwwwwwwwgk','kwwwwwwggk','.kwwwwggk.','..kkkkkk..'],'controles');
  define('mouse-move',['.....k.....','....kok....','...kkkkk...','.k.kwwwk.k.','kokkwkwkkok','.k.kwwwk.k.','...kwwwk...','...kkkkk...','....kok....','.....k.....'],'controles');
  define('tools',['kkkkkkkkkkk','kddokdddddk','kkkokkkkkkk','kdddddokddk','kkkkkkokkkk','kdokddddddk','kkokkkkkkkk','kddddddkokk','kkkkkkkkokk'],'controles');
  // ── Miras: una por familia de arma, dibujadas en su punto de reposo ──
  define('sight-dot',['kkk','kwk','kkk'],'miras');
  define('sight-tick',['kkk','kck','kck','kck','kck','kkk'],'miras');
  define('sight-corner',['kkkkkk','kcccck','kckkkk','kck...','kck...','kkk...'],'miras');
  define('sight-blade',['kk.....','kck....','kcck...','.kcck..','..kcck.','...kkk.'],'miras');
  define('hit',['kk.....kk','kwk...kwk','.kwk.kwk.','..kk.kk..','.........','..kk.kk..','.kwk.kwk.','kwk...kwk','kk.....kk'],'miras');

  // Munición y mira que corresponden a cada arma (mismo orden que ArcadeArsenal.weapons).
  const ammoIcon=[null,'blade','blade','bullet','shell','bullet','rocket','arrow','arrow','grenade'];
  const formIcon={wolf:'claw',fighter:'claw',zombie:'bolt',hero:'bolt',tank:'rocket'};
  const sightStyle=[null,'blade','blade','cross','wide','cross','lock','dot','dot','lock'];

  function bitmap(id,scale=1,tint=null){
    const piece=art[id],key=id+'|'+scale+'|'+(tint||'');if(!piece||!root.document?.createElement)return null;
    if(cache.has(key))return cache.get(key);
    const canvas=root.document.createElement('canvas');canvas.width=piece.width*scale;canvas.height=piece.height*scale;
    const c=canvas.getContext('2d');
    piece.rows.forEach((row,y)=>{for(let x=0;x<row.length;x++){const ink=row[x];if(ink==='.')continue;c.fillStyle=tint&&ink!=='k'?tint:palette[ink]||'#f0f';c.fillRect(x*scale,y*scale,scale,scale);}});
    cache.set(key,canvas);return canvas;
  }
  function draw(c,id,x,y,{scale=1,tint=null,alpha=1,rotate=0,flip=false,anchor='center'}={}){
    const image=bitmap(id,scale,tint);if(!image)return false;
    c.save();c.imageSmoothingEnabled=false;c.globalAlpha*=alpha;c.translate(Math.round(x),Math.round(y));
    if(rotate)c.rotate(rotate);if(flip)c.scale(-1,1);
    const top=anchor==='top'?0:anchor==='bottom'?-image.height:-Math.floor(image.height/2);
    c.drawImage(image,-Math.floor(image.width/2),top);c.restore();return true;
  }
  // Copia independiente para insertar en la página.
  function icon(id,scale=2,tint=null){
    const image=bitmap(id,scale,tint);if(!image)return null;
    const canvas=root.document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;canvas.className='pixel-icon';canvas.dataset.icon=id;canvas.setAttribute('aria-hidden','true');
    canvas.getContext('2d').drawImage(image,0,0);return canvas;
  }

  // ── Retratos de la radio ──
  const FACE=64,faces={vega:0,cap:1,capataz:2,negro:3,comandante:4,ines:5,policia:6,obrero:7,rey:8,reyvivo:9,voz:10,heraldo:11,centinela:12,convoy:13,capitan:14,megafonia:15,soberano:16,contramaestre:17,cenit:18,testigo:19,notario:20,hollin:21,nadia:22,comprador:23};
  let sheet=null;
  function portraitSheet(){if(!sheet&&root.Image){sheet=new root.Image();sheet.src='assets/sprites/retratos-radio-v2.webp';}return sheet;}
  // «VEGA · PILOTO», «EL CAPATAZ», «EL COMANDANTE»… → retrato. Sin retrato, null.
  function faceFor(speaker=''){
    const name=speaker.toLowerCase();
    if(name.includes('vega'))return 'vega';if(name.includes('notario'))return 'notario';if(name.includes('hollín'))return 'hollin';if(name.includes('nadia'))return 'nadia';if(name.includes('cénit'))return 'cenit';if(name.includes('canal abierto'))return 'testigo';if(name.includes('cap dollar'))return 'cap';if(name.includes('contramaestre'))return 'contramaestre';if(name.includes('capataz')||name.includes('lobo blanco'))return 'capataz';
    if(name.includes('lobo negro'))return 'negro';if(name.includes('comandante'))return 'comandante';if(name.includes('policía'))return 'policia';if(/in[eé]s/.test(name))return 'ines';
    if(name.includes('voz bajo la tierra'))return 'voz';if(name.includes('heraldo'))return 'heraldo';if(name.includes('centinela'))return 'centinela';if(name.includes('jefe del convoy'))return 'convoy';if(name.includes('capitán del abismo'))return 'capitan';if(name.includes('megafonía del centro')||name.includes('la subasta'))return 'megafonia';if(name.includes('el comprador'))return 'comprador';if(name.includes('voz del vacío'))return 'soberano';
    if(/\brey\b/.test(name))return name.includes('putrefacto')?'reyvivo':'rey';return null;
  }
  function portrait(c,id,x,y,size=FACE,frame=0){
    const image=portraitSheet(),row=faces[id];if(row===undefined||!image?.naturalWidth)return false;
    c.save();c.imageSmoothingEnabled=false;c.drawImage(image,(frame%2)*FACE,row*FACE,FACE,FACE,x,y,size,size);c.restore();return true;
  }

  // Muestrario para el panel de desarrollo: todo lo disponible, con su nombre.
  function gallery(host){
    const doc=root.document,box=doc.createElement('div');box.className='pixel-gallery';
    const card=(name,image)=>{const item=doc.createElement('figure'),label=doc.createElement('figcaption');label.textContent=name;item.append(image,label);box.append(item);};
    for(const id of Object.keys(faces)){const canvas=doc.createElement('canvas');canvas.width=canvas.height=FACE;canvas.className='pixel-icon pixel-face';const paint=()=>portrait(canvas.getContext('2d'),id,0,0);if(!paint())portraitSheet()?.addEventListener?.('load',paint,{once:true});card(id,canvas);}
    for(const id of Object.keys(art))card(id,icon(id,2));
    host.append(box);return box;
  }
  const api={palette,art,define,bitmap,draw,icon,portrait,portraitSheet,faceFor,faces,FACE,ammoIcon,formIcon,sightStyle,gallery};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadePixelKit=api;
})(typeof window!=='undefined'?window:globalThis);

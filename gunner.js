(function(root){
 'use strict';
 // Quien apunta desde un vehículo: el piloto de la carretera (misión 4) y el cañón del mini tanque,
 // en tierra, en el aire y como submarino. Una sola cuenta coloca el hombro, la mano y la boca
 // del arma: con ella se dibuja el brazo y de ella salen los disparos, así nunca van cada uno por su lado.
 // Las piezas las recorta assets/sprites/build-piloto-tirador.py de los dibujos de siempre.
 const node=typeof module!=='undefined'&&module.exports;
 const parts=node?require('./piloto-tirador'):root.ArcadePilotParts;
 const arsenal=()=>node?require('./arsenal'):root.ArcadeArsenal;
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),{sin,cos,PI}=Math;
 // En la moto las personas van más grandes que a pie, y el arma con ellas.
 const GUN=1.3,NEAR=34,LIMIT=1.8,HOLD=.9;
 const rest={turned:false,angle:0};
 const unit=(d,[x,y])=>({x:(x-d.center)*d.scale,y:(y-d.floor)*d.scale});
 const spin=(at,by,a)=>({x:at.x+by.x*cos(a)-by.y*sin(a),y:at.y+by.x*sin(a)+by.y*cos(a)});
 const axis=d=>(d.torso.axis-d.center)*d.scale;
 // El héroe no gira un brazo sino la cabeza, y solo una parte del ángulo.
 const nod=angle=>clamp(angle*.45,-.5,.4);
 const has=form=>!!parts[form];
 function shoulder(form,arm=0){const d=parts[form],part=form==='hero'?d.torso:arm&&d.far||d.arm;return unit(d,part.pivot);}
 // Mano del piloto en su propio marco, mirando siempre a la derecha.
 function hand(form,angle,arm=0){
  const d=parts[form],part=arm&&d.far||d.arm,from=unit(d,part.pivot),to=unit(d,part.hand);
  return spin(from,{x:to.x-from.x,y:to.y-from.y},angle);
 }
 function tip(p,angle,slot,arm=0){
  const form=p.form,d=parts[form];
  if(form==='hero'){const neck=shoulder(form),eye=unit(d,d.torso.eyes);return spin(neck,{x:eye.x-neck.x,y:eye.y-neck.y},nod(angle));}
  if(form==='tank'&&p.leap!=null)return spin(unit(parts.leap,parts.leap.base.roots[p.leap]),{x:(d.arm.hand[0]-d.arm.pivot[0])*d.scale,y:0},angle);
  const at=hand(form,angle,arm);if(form==='zombie'||form==='tank')return at;
  const barrel=arsenal().barrel(p,slot);return spin(at,{x:barrel.x*GUN,y:barrel.y*GUN},angle);
 }
 // Al saltar, el mini tanque usa sus cuadros de suspensión, con la torreta pintada al frente.
 function leapFrame(s,p){
  if(p.form!=='tank'||!(s.jump>0||s.landing>0))return null;
  const forms=node?require('./advanced-forms'):root.ArcadeAdvancedForms;
  return forms.tankJumpFrame({grounded:!s.jump,vy:-s.jumpV,tankAirAge:s.jumpAge??.2,landing:s.landing||0});
 }
 const side=(p,turned)=>turned&&p.leap!=null?{...p,leap:null}:p;
 const mirror=(d,q,turned)=>turned?{x:2*axis(d)-q.x,y:q.y}:q;
 const out=(pose,q)=>spin(pose,q,pose.angle);
 const into=(pose,q)=>spin({x:0,y:0},{x:q.x-pose.x,y:q.y-pose.y},-pose.angle);
 // Postura para apuntar a un punto del nivel. Encima o debajo del piloto conserva el lado al que miraba.
 function at(p,pose,target,slot,last=rest){
  const d=parts[p.form],from=shoulder(p.form),q=into(pose,target),away=q.x-axis(d);
  const turned=Math.abs(away)<12?!!last.turned:away<0,to=mirror(d,q,turned);p=side(p,turned);
  let angle=Math.atan2(to.y-from.y,to.x-from.x);
  // La bala nace en la boca del arma, no en el hombro: unas pasadas llevan su línea hasta la mira.
  const reach=tip(p,0,slot),far=Math.hypot(to.x-from.x,to.y-from.y)>Math.hypot(reach.x-from.x,reach.y-from.y)+NEAR;
  if(far)for(let i=0,step=1;i<30&&step>1e-13;i++){const m=tip(p,clamp(angle,-LIMIT,LIMIT),slot),next=Math.atan2(to.y-m.y,to.x-m.x);step=Math.abs(next-angle);angle=next;}
  return{turned,angle:clamp(angle,-LIMIT,LIMIT)};
 }
 function along(p,pose,aim,last=rest){
  const turned=Math.abs(aim.x)<.05?!!last.turned:aim.x<0,a=Math.atan2(aim.y,aim.x)-pose.angle;
  return{turned,angle:clamp(Math.atan2(sin(a),turned?-cos(a):cos(a)),-LIMIT,LIMIT)};
 }
 function direction(pose,gun){const a=gun.turned?PI-gun.angle:gun.angle;return{x:cos(a+pose.angle),y:sin(a+pose.angle)};}
 function muzzle(p,pose,gun,slot,arm=0){return out(pose,mirror(parts[p.form],tip(side(p,gun.turned),gun.angle,slot,arm),gun.turned));}
 // Con el mouse o el stick el arma sigue a la mira; con teclas se enseña al disparar y luego vuelve al manillar.
 function raised(s,p){return has(p.form)&&(s.armed>0||!!s.tracking&&(p.form==='tank'||p.form!=='zombie'&&!s.jump&&!p.roadBoost));}
 // El cañón del mini tanque. `cannonPose` baja de .65 a 0 tras cada disparo: da el retroceso y el fogonazo.
 const SHOT=.65,recoil=left=>left>0?6*Math.max(0,1-(SHOT-left)/.3):0;
 function barrelAngle(p){
  const a=p.aim||{x:p.facing||1,y:0},tilt=p.swimming||p.submersible?p.swimPitch||0:0;
  return clamp(Math.atan2(a.y,a.x*(p.facing||1))-tilt,-LIMIT,LIMIT);
 }
 // Arranque del cañón según el cuadro: al saltar la suspensión sube, baja e inclina la torreta.
 function cannonRoot(p){
  if(p.submersible||p.swimming)return unit(parts.sub,parts.sub.arm.pivot);
  const forms=node?require('./advanced-forms'):root.ArcadeAdvancedForms,leaping=p.grounded===false||p.landing>0;
  return leaping?unit(parts.leap,parts.leap.base.roots[forms.tankJumpFrame(p)]):unit(parts.tank,parts.tank.arm.pivot);
 }
 function cannonTip(p,angle=barrelAngle(p)){
  const d=p.submersible||p.swimming?parts.sub:parts.tank,length=(d.arm.hand[0]-d.arm.pivot[0])*d.scale;
  return spin(cannonRoot(p),{x:length,y:0},angle);
 }
 function cannonMouth(p){const t=cannonTip(p);return{x:p.x+t.x*(p.facing||1),y:p.y+t.y};}
 let sheet=null;
 function setSheet(image){sheet=image;}
 function piece(c,img,d,part,frame=0){const [x,y,w,h]=part.rect;c.drawImage(img,x+frame*w,y,w,h,(part.at[0]-d.center)*d.scale,(part.at[1]-d.floor)*d.scale,w*d.scale,h*d.scale);}
 function cannon(c,img,d,from,angle,left){
  const own=unit(d,d.arm.pivot),reach=(d.arm.hand[0]-d.arm.pivot[0])*d.scale,age=SHOT-left,back=recoil(left);
  c.save();c.translate(from.x,from.y);c.rotate(angle);c.save();c.translate(-own.x-back,-own.y);piece(c,img,d,d.arm);c.restore();
  if(left>0&&age<.2){const grow=.45+Math.min(1,age/.06)*.55,[x,y,w,h]=parts.tank.blast.rect;c.globalAlpha*=clamp((.2-age)/.09,0,1);c.translate(reach-back,0);c.scale(grow,grow);c.drawImage(img,x,y,w,h,-8,-h*.17,w*.34,h*.34);}
  c.restore();
 }
 // Mini tanque a pie: devuelve false si basta su dibujo de siempre (cañón al frente y sin disparar).
 function drawTank(c,p){
  const angle=barrelAngle(p),left=p.cannonPose||0;if(!sheet||!left&&Math.abs(angle)<.02)return false;
  const leaping=p.grounded===false||p.landing>0,d=leaping?parts.leap:parts.tank,phase=Math.abs(p.vx||0)>8?p.walkCycle||0:(p.anim||0)*.55;
  const frame=leaping?(node?require('./advanced-forms'):root.ArcadeAdvancedForms).tankJumpFrame(p):Math.floor((phase-Math.floor(phase))*12)%12;
  c.save();c.imageSmoothingEnabled=false;c.translate(Math.round(p.x),Math.round(p.y));c.scale(p.facing||1,1);if(p.hurt>0)c.filter='brightness(1.35)';
  if(!leaping)piece(c,sheet,d,d.base,frame);
  cannon(c,sheet,parts.tank,cannonRoot(p),angle,left);
  if(leaping)piece(c,sheet,d,d.base,frame);else piece(c,sheet,d,d.torso);
  c.restore();return true;
 }
 // Como submarino, en el marco del casco ya colocado, girado y vuelto.
 function drawSub(c,p,frame){
  if(!sheet)return false;const d=parts.sub;c.save();c.imageSmoothingEnabled=false;piece(c,sheet,d,d.base,frame);
  cannon(c,sheet,d,cannonRoot(p),barrelAngle(p),0);piece(c,sheet,d,d.torso);c.restore();return true;
 }
 function draw(c,img,s,p,pose){
  const d=parts[p.form],gun=s.gun||rest,slot=s.inventory?.selected,flash=s.shotFlash||0;
  const put=(part,frame=0)=>piece(c,img,d,part,frame);
  const limb=(part,arm,back)=>{
   const from=unit(d,part.pivot);c.save();c.translate(from.x,from.y);c.rotate(gun.angle);c.translate(-from.x-back,-from.y);put(part);
   if(p.form==='soldier'||p.form==='robot')weapon(part,arm);c.restore();
  };
  const weapon=(part,arm)=>{
   const inv=s.inventory||{},held=arm?root.ArcadeRobotForm?.secondary(inv)||slot:slot;if(!held||p.form==='robot'&&held<3)return;
   const grip=unit(d,part.hand),act=s.weaponAction,action=act&&(p.form==='robot'||act.slot===held)?{...act,slot:held}:null;
   c.save();c.translate(grip.x,grip.y);c.scale(GUN,GUN);
   root.ArcadeWeaponRenderer.draw(c,{...p,form:'soldier',x:0,y:0,facing:1,aim:{x:1,y:0}},{inventory:{...inv,selected:held},weaponAction:action,hand:{x:0,y:0},robotArm:p.form==='robot'?arm+1:0,chrome:p.form==='robot'});c.restore();
  };
  c.save();c.translate(pose.x,pose.y);c.rotate(pose.angle);
  const leap=gun.turned?null:leapFrame(s,p);
  if(leap!=null){cannon(c,img,d,unit(parts.leap,parts.leap.base.roots[leap]),gun.angle,flash);piece(c,img,parts.leap,parts.leap.base,leap);c.restore();return;}
  put(d.base,d.base.frames?Math.floor(s.time*19)%d.base.frames:0);
  if(gun.turned){c.translate(2*axis(d),0);c.scale(-1,1);}
  if(p.form==='hero'){const neck=shoulder('hero');c.translate(neck.x,neck.y);c.rotate(nod(gun.angle));c.translate(-neck.x,-neck.y);put(d.torso);}
  else if(p.form==='tank'){
   cannon(c,img,d,unit(d,d.arm.pivot),gun.angle,flash);
   put(d.torso);
  }else{
   const kick=clamp(flash/.12,0,1)*(p.form==='zombie'?0:1.6);
   limb(d.far||d.arm,d.far?1:0,kick);put(d.torso);if(d.far)limb(d.arm,0,kick);
  }
  c.restore();
 }
 const api={GUN,HOLD,LIMIT,has,leapFrame,barrelAngle,cannonTip,cannonMouth,setSheet,drawTank,drawSub,at,along,direction,muzzle,raised,draw,shoulder,hand};
 if(node)module.exports=api;else root.ArcadeGunner=api;
})(typeof window!=='undefined'?window:globalThis);

(function(root){
  'use strict';
  // Hojas del cazador, sus formas, armas y poderes para una misión que no usa el dibujo de
  // Nueva York como escenario. step() avisa de cada imagen lista.
  const COMMON=['enemy','knife','ramHit','alienPower','soldier','walk','climb','slide','melee','crouch','kicks','transformation','wolf','wolfClimb','wolfSprint','wolfWalk','wolfActions','wolfCombos','wolfRam','wolfJump','formTransition','powerSheet','orbitalSheet','impact','jetMk2'];
  const ZOMBIE=['zombiePlayer','zombieExtra','zombieSoldier','zombieSoldierExtra','zombieCast','zombieIdle','zombieRun','shock'];
  function list(p){return p.zombieUnlocked||p.form==='zombie'?[...COMMON,...ZOMBIE]:COMMON.slice();}
  async function load(images,p,step=()=>{}){
    await Promise.all([ArcadeAdvancedForms.load(p),p.robotUnlocked||p.form==='robot'?ArcadeRobotForm.load():null,...list(p).map(async id=>{
      if(!images[id]){const img=new Image();img.src=id==='alienPower'?'assets/sprites/poder-alien-v1.png':ArcadeNewYorkRenderer.paths[id];await img.decode();images[id]=prepareWhiteDeath(img);}
      step();
    })]);
    ArcadeFormTransition.setSheet(images.formTransition);
    ArcadeImpact.setSheet(images.impact);ArcadePowerSprites.setSpriteSheet(images.powerSheet);
    ArcadePowerSprites.setOrbitalSheet(images.orbitalSheet);ArcadePowerSprites.setAlienSheet(images.alienPower);ArcadeJetpackRenderer.setSheet(images.jetMk2);
    if(images.zombiePlayer){
      ArcadeZombieForm.setSheet(images.zombiePlayer);ArcadeZombieForm.setExtra(images.zombieExtra);
      ArcadeZombieForm.setPlayerSheets(images.zombieSoldier,images.zombieSoldierExtra);
      ArcadeZombieForm.setIdleSheet(images.zombieIdle);ArcadeZombieForm.setCastSheet(images.zombieCast);
      ArcadeZombieForm.setRunSheet(images.zombieRun);ArcadeZombieForm.setShockSheet(images.shock);
    }
    ArcadeFormTransition.setEndpoint('wolf',images.wolfActions,ArcadeSoldierAnimation.wolfActionFrames[0][0],ArcadeSoldierAnimation.wolfActionFrames[0][0][3]*ArcadeSoldierAnimation.wolfActionScale);
  }
  root.ArcadeRigInterface={list,load};
})(window);

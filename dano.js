(function(root){
  'use strict';
  // Tabla única de vida y daño. El cazador empieza todas las misiones con 100 y aquí se lee, de un vistazo,
  // cuánto quita cada cosa en Normal: el enemigo pequeño ronda los 10, los fuertes hacen más y los jefes,
  // más que nadie. La dificultad multiplica después (difficulty.js).
  // La resistencia de los enemigos se cuenta en «heridas»; en pantalla se enseña en la misma escala: 1 herida = 10.
  const LIFE=100,HEART=10,SHOWN=10;
  const foe={
    // Enemigos pequeños
    turret:8,bat:8,fan:8,burst:9,rifle:10,touch:10,laser:11,jet:11,knife:12,zombie:12,plasma:12,diver:10,spider:10,web:12,pilot:13,crash:14,
    // Fuertes y peligros del escenario
    spit:14,steam:14,strike:15,torpedo:18,slam:20,shell:22,mine:20,grenade:24,car:24,bite:28,mineClose:32,
    // Subjefes: el tanque, el Heraldo, el mecha, el Buitre y el blindado
    chopperGun:9,chopperRocket:18,mechaGun:9,mechaMissile:24,mechaTouch:18,tankTouch:18,tankMissile:22,tankShell:26,stormPlasma:14,stormRay:20,stormRing:22,truckGun:9,truckShell:20,truckBash:26,
    // Jefes
    chiefTouch:16,chiefGun:13,chiefKick:24,blackKick:24,blackClaw:22,blackMissile:20,wolfClaw:26,wolfDash:30,wolfSlam:34,
    kingPool:12,kingFluid:15,kingRain:18,kingWave:22,kingShard:20,kingBone:26,kingCrown:28,kingClaw:28,kingQuake:28,kingWall:30,kingBlade:34,kingSword:34,kingRock:40,
    roadGun:14,roadRam:30,captainSweep:9,captainShot:14,captainWave:18,captainMissile:24,captainElectric:26,captainRush:28,captainLand:32,
    giantRock:22,giantWave:24,giantThrow:26,giantFist:32,voidDefault:24,voidBite:28,voidRise:26,voidDrop:34,
    commanderGun:12,commanderSlide:18,commanderVault:28,titanWave:22,titanBlast:22,titanMissile:26,titanFist:34,
    widowTouch:14,widowWave:15,widowStab:20,widowLeap:26,widowCharge:30,widowFall:34,silkBall:26
  };
  // Lo que quita rozar a cada clase de enemigo.
  const touches={knife:foe.knife,bat:foe.bat,zombie:foe.zombie,stormZombie:foe.stormPlasma,mecha:foe.mechaTouch,arana:foe.spider,tejedora:foe.web,colgada:foe.spider,jetSoldier:foe.jet};
  const touch=kind=>touches[kind]??foe.touch;
  // Golpes propios: una caída larga y la granada que estalla cerca.
  const own={fall:15,blastNear:25,blastFar:12};
  const heal={small:10,food:20,kit:20,big:30,feast:40};
  // Resistencia y daño a los enemigos tal como se leen en el marcador.
  const show=n=>Math.max(0,Math.ceil(n*SHOWN-1e-6));
  const api={LIFE,HEART,SHOWN,foe,touch,own,heal,show};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ArcadeDamage=api;
})(typeof window!=='undefined'?window:globalThis);

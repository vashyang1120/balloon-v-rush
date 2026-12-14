'use strict';
(function (root) {
  const pointsPerBalloon = Object.freeze({H:12, He:10, U:12});
  const minimum = 34;
  const well = 120;
  const equivalent = 1000;
  const enough = (points, threshold) => points + 1e-7 >= threshold;
  const count = (gas, threshold) => Math.ceil(threshold / pointsPerBalloon[gas]);
  const inflation = Object.freeze({goodMin:24, goodMax:44, standard:34, burst:53});
  function liftMultiplier(gas, size) {
    if (gas === 'U') return 1;
    const {goodMin, goodMax, standard, burst} = inflation;
    if (!Number.isFinite(size) || size < goodMin/standard || size >= burst/standard) return 0;
    // Saves retain the original inflation ratio for appearance. Every green ratio yields one standard balloon.
    return size <= goodMax/standard ? 1 : size;
  }
  const lift = (gas, sizes, used) =>
    sizes.slice(0,used).reduce((sum,size)=>sum+liftMultiplier(gas,size),0)*pointsPerBalloon[gas];
  const baseHeight = 50, heightPerPoint = 1.8;
  const wallClearance = height => height-1;
  // At 120 points continuous lift is governed by terrain and remaining airtime.
  const normalHeight = points => enough(points,well)?Infinity:baseHeight+points*heightPerPoint;
  const clearsWall = (points,height) => enough(normalHeight(points),wallClearance(height));
  const wallCount = (gas,height) =>
    Math.ceil((wallClearance(height)-baseHeight)/(heightPerPoint*pointsPerBalloon[gas]));
  const flightFrames = points => Math.ceil(240+points*2);
  // Same speed curve in every region; 120 points retains 3.2 px/tick.
  // Approach (but never plateau at) 5 px/tick so H stays faster than He
  // for equal standard counts even with a large supply.
  const ascentSpeed = points => points<well?3.2+(points-well)*.012:
    3.2+1.8*(points-well)/(points-well+1.8/.035);
  const wellSpeed = ascentSpeed;
  function ascentStep(y,vy,origin,points,ceiling){
    const limit=Math.max(ceiling,origin-normalHeight(points));
    // A pop or change in terrain may raise the limiting Y above the player.
    // Drift down at a bounded speed rather than snapping or teleporting.
    if(y<limit){
      const down=Math.min(5,Math.max(0,vy)+.55),next=Math.min(limit,y+down);
      return {y:next,vy:next===limit?0:down,limit};
    }
    const up=Math.max(-ascentSpeed(points),vy-.78),next=Math.max(limit,y+up);
    return {y:next,vy:next===limit?0:up,limit};
  }
  const remainingFrames = (points,elapsed,remaining) =>
    Math.max(0,Math.min(remaining,flightFrames(points)-elapsed));
  const heatLoss = Object.freeze({H:'accident',He:'one-balloon',U:'accident'});
  // Tie offsets from the raised hand, drawn back to front. The third value is depth scale.
  const layouts=[
    [],[[0,-18,1]],
    [[-10,-22,.98],[10,-18,1.03]],
    [[0,-39,.97],[-11,-21,1],[11,-17,1.04]],
    [[-8,-47,.94],[12,-39,.98],[-16,-22,1],[7,-16,1.05]],
    [[1,-56,.94],[-15,-39,.96],[14,-35,.99],[-19,-19,1.01],[7,-15,1.05]],
    [[1,-63,.93],[-14,-47,.96],[14,-42,.97],[-23,-22,.99],[23,-22,1.01],[0,-15,1.05]],
  ];
  const foilLayouts=[
    [],[[0,-18,1]],
    [[-12,-23,.97],[12,-17,1.03]],
    [[1,-43,.95],[-14,-22,1],[13,-17,1.03]],
    [[-7,-51,.93],[17,-42,.98],[-18,-23,1],[9,-16,1.04]],
    [[0,-60,.92],[-18,-43,.97],[18,-38,.99],[-21,-21,1],[8,-16,1.04]],
    [[0,-67,.92],[-17,-49,.95],[16,-44,.97],[-25,-23,1],[24,-23,1.01],[0,-16,1.05]],
  ];
  const visible=(number,gas='H')=>(gas==='U'?foilLayouts:layouts)[Math.max(0,Math.min(6,number))];
  function calculate(expression) {
    const input=expression.replace(/\s/g,'').replace(/×/g,'*').replace(/÷/g,'/').replace(/−/g,'-');
    if(!/^-?(?:\d+(?:\.\d*)?|\.\d+)(?:[+*/-]-?(?:\d+(?:\.\d*)?|\.\d+))*$/.test(input))return null;
    const pieces=input.match(/^-?(?:\d+(?:\.\d*)?|\.\d+)|[+*/-]|(?:\d+(?:\.\d*)?|\.\d+)/g);
    let total=0, term=Number(pieces[0]);
    for(let i=1;i<pieces.length;){
      const op=pieces[i++];
      const sign=pieces[i]==='-'?-1:1;
      if(sign<0)i++;
      const value=sign*Number(pieces[i++]);
      if(op==='*')term*=value;
      else if(op==='/')term/=value;
      else {total+=term;term=op==='-'?-value:value;}
    }
    const result=total+term;
    return Number.isFinite(result)?Number(result.toPrecision(12)):null;
  }
  const model=Object.freeze({pointsPerBalloon,minimum,well,equivalent,enough,count,inflation,lift,
    normalHeight,clearsWall,wallCount,flightFrames,wellSpeed,ascentSpeed,ascentStep,remainingFrames,heatLoss,visible,calculate});
  if(typeof module!=='undefined'&&module.exports)module.exports=model;
  else root.c35FlightModel=model;
})(globalThis);

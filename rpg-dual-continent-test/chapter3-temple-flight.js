'use strict';
(function (root) {
  const pointsPerBalloon = Object.freeze({H:11, He:10, U:11});
  const minimum = 110;
  const well = 150;
  const practice = Object.freeze([120,130,140]);
  const equivalent = 100;
  const enough = (points, threshold) => points + 1e-7 >= threshold;
  const count = (gas, threshold) => Math.ceil(threshold / pointsPerBalloon[gas]);
  const lift = (gas, sizes, used) =>
    sizes.slice(0,used).reduce((sum,size)=>sum+size,0)*pointsPerBalloon[gas];
  const normalHeight = points => Math.min(250, 106+(points-minimum)*4.1);
  const flightFrames = points => Math.ceil(240+points*2);
  const wellSpeed = points => Math.min(5,3.2+(points-well)*.035);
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
  const model=Object.freeze({pointsPerBalloon,minimum,well,practice,equivalent,enough,count,lift,
    normalHeight,flightFrames,wellSpeed,heatLoss,visible,calculate});
  if(typeof module!=='undefined'&&module.exports)module.exports=model;
  else root.c35FlightModel=model;
})(globalThis);

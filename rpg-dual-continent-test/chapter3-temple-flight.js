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
  // Offsets measure the position of each knot from the raised hand.
  const layouts = [
    [], [[0,-25]], [[-21,-27],[21,-27]],
    [[-18,-48],[-27,-23],[21,-26]],
    [[-17,-58],[23,-49],[-33,-25],[14,-22]],
    [[0,-76],[-25,-49],[24,-48],[-32,-21],[22,-22]],
    [[5,-91],[-24,-62],[27,-60],[-47,-28],[-2,-20],[45,-27]]
  ];
  const visible = number => layouts[Math.max(0,Math.min(layouts.length-1,number))];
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

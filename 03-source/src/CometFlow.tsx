import {useId, useLayoutEffect, useRef, type RefObject} from 'react';
import type {LineStyle} from './appearance';
import './comet-flow.css';

type Frame = (time:number, coarse:boolean) => void;
const frames = new Set<Frame>();
let request = 0;
let lastDraw = 0;
let measurementsLeft = 0;

function tick(time:number) {
 request = 0;
 if (!frames.size) return;
 if (!document.hidden && time-lastDraw >= (frames.size > 45 ? 31 : 14)) {
  lastDraw = time;
  if (!document.querySelector('.app .modal-backdrop')) {
   const coarse = !!document.querySelector('.app .canvas-detail.coarse');
   measurementsLeft = 3;
   for (const draw of frames) draw(time,coarse);
  }
 }
 request = requestAnimationFrame(tick);
}

type Point = {x:number;y:number};
type Track = {length:number;duration:number;samples:Point[]};
type Props = {
 path:string;active:boolean;reverse:boolean;selected:boolean;speed:number;
 style:LineStyle;twoWay:boolean;
 labelRef?:RefObject<HTMLElement|null>;
 labelPosition?:Point;
 onComplete?:()=>void;
};

const clamp = (value:number) => Math.max(0,Math.min(1,value));
const smooth = (value:number, start:number, end:number) => {
 const t = clamp((value-start)/(end-start));
 return t*t*(3-2*t);
};
const tailLength = 78;
const tailSections = 12;
const pauseMs = 1000;

function pointAt(track:Track,distance:number,reverse:boolean):Point {
 const offset = clamp(distance/track.length);
 const index = (reverse ? 1-offset : offset)*(track.samples.length-1);
 const from = track.samples[Math.floor(index)];
 const to = track.samples[Math.ceil(index)];
 const mix = index-Math.floor(index);
 return {x:from.x+(to.x-from.x)*mix,y:from.y+(to.y-from.y)*mix};
}

function setGradient(gradient:SVGLinearGradientElement, start:Point, end:Point){
 gradient.setAttribute('x1',String(start.x));
 gradient.setAttribute('y1',String(start.y));
 gradient.setAttribute('x2',String(end.x));
 gradient.setAttribute('y2',String(end.y));
}

function ribbon(track:Track, start:number, end:number, reverse:boolean, sections:number, radius:(portion:number)=>number){
 const upper:string[] = [], lower:string[] = [];
 for(let i=0;i<=sections;i++){
  const portion=i/sections, distance=start+(end-start)*portion;
  const center=pointAt(track,distance,reverse);
  const before=pointAt(track,distance-1,reverse), after=pointAt(track,distance+1,reverse);
  const dx=after.x-before.x, dy=after.y-before.y;
  const normal=radius(portion)/(Math.hypot(dx,dy)||1);
  upper.push(`${(center.x-dy*normal).toFixed(1)} ${(center.y+dx*normal).toFixed(1)}`);
  lower.push(`${(center.x+dy*normal).toFixed(1)} ${(center.y-dx*normal).toFixed(1)}`);
 }
 return `M${upper.join('L')}L${lower.reverse().join('L')}Z`;
}

function drawParticle(particle:SVGGElement, track:Track, travel:number, reverse:boolean, width:number, opacity:number, tailSize=tailLength){
 particle.setAttribute('opacity',String(opacity));
 if(opacity<=0)return;
 const start=Math.max(0,travel-tailSize);
 const front=pointAt(track,travel,reverse);
 const back=pointAt(track,start,reverse);
 const gradient=particle.querySelector('linearGradient')!;
 setGradient(gradient,back,front);
 particle.querySelector('path')!.setAttribute('d',ribbon(track,start,travel,reverse,tailSections,portion=>width*portion**1.25));
 particle.querySelector('[data-head]')!.setAttribute('transform',`translate(${front.x} ${front.y})`);
}

function drawWave(tail:SVGPathElement, track:Track, position:number, reverse:boolean, twoWay:boolean, brightness:number){
 const half=track.length/2;
 const envelope=smooth(position,0,.045)*(1-smooth(position,.91,1));
 const incoming=half*(1-smooth(position,0,.52));
 const outgoing=half*smooth(position,.43,.98);
 const turning=smooth(position,.38,.62);
 const confluence=smooth(position,.28,.49)*(1-smooth(position,.53,.78));
 const tailSize=Math.min(87,half*.65);
 const front=track.length*smooth(position,0,.98);
 const sampleCount=Math.max(12,Math.min(64,Math.ceil(track.length/9)));
 tail.setAttribute('opacity',String(envelope*brightness));
 tail.setAttribute('d',ribbon(track,0,track.length,reverse,sampleCount,portion=>{
  const distance=portion*track.length;
  if(!twoWay){
   const offset=distance-front;
   return 3.3*Math.exp(-((offset/(offset<0?tailSize:13))**2));
  }
  const fromCenter=Math.abs(distance-half);
  const before=fromCenter-incoming, after=fromCenter-outgoing;
  const enter=Math.exp(-((before/(before>0?tailSize:10+confluence*19))**2));
  const leave=Math.exp(-((after/(after<0?Math.min(105,18+outgoing*.53):16))**2));
  const overlap=confluence*Math.exp(-((fromCenter/Math.min(48,half*.64))**2));
  return 3.5*clamp(enter*(1-turning)+leave*turning+overlap*.12);
 }));
}

function Particle({gradient,secondary=false}:{gradient:string;secondary?:boolean}){
 return <g data-particle="" className={secondary?'response-flow':undefined} opacity="0">
  <defs><linearGradient id={gradient} gradientUnits="userSpaceOnUse">
   <stop offset="0" stopOpacity="0"/><stop offset=".35" stopOpacity=".32"/>
   <stop offset=".7" stopOpacity=".68"/><stop offset="1"/>
  </linearGradient></defs>
  <path fill={`url(#${gradient})`}/>
  <g data-head=""><circle r="6.7" opacity=".15"/><circle r="4.3"/></g>
 </g>;
}

function CometFlow({path,active,reverse,selected,speed,style,twoWay,labelRef,labelPosition,onComplete}:Props) {
 const measure = useRef<SVGPathElement>(null);
 const root = useRef<SVGGElement>(null);
 const track = useRef<Track|null|undefined>(undefined);
 const startedAt = useRef<number|null>(null);
 const gradient = useId();
 const labelX=labelPosition?.x,labelY=labelPosition?.y;

 useLayoutEffect(()=>{
  track.current=undefined;
 },[path,speed]);

 useLayoutEffect(()=>{
  startedAt.current=null;
  root.current?.querySelector('[data-comet]')?.setAttribute('opacity','0');
 },[path,speed,style,twoWay,reverse]);

 useLayoutEffect(()=>{
  const element=measure.current;
  const group=root.current?.querySelector<SVGGElement>('[data-comet]');
  if(!group||!element)return;
  const particles=group.querySelectorAll<SVGGElement>('[data-particle]');
  const meeting=group.querySelector<SVGGElement>('[data-meeting]');
  const wave=group.querySelector<SVGPathElement>('[data-wave]');
  const waveGradient=group.querySelector<SVGLinearGradientElement>('[data-wave-gradient]');
  let litLabel:HTMLElement|null=null;
  function clearLabel(){
   litLabel?.style.removeProperty('--comet-label-x');
   litLabel?.style.removeProperty('--comet-label-y');
   litLabel?.removeAttribute('data-comet-lit');
   litLabel=null;
  }
  function lightLabel(front:Point){
   const label=labelRef?.current;
   if(!label||labelX===undefined||labelY===undefined)return;
   const x=front.x-labelX,y=front.y-labelY;
   if(Math.abs(x)>120||Math.abs(y)>48){clearLabel();return;}
   if(litLabel!==label){
    clearLabel();
    label.setAttribute('data-comet-lit','');
    litLabel=label;
   }
   label.style.setProperty('--comet-label-x',`calc(50% + ${x}px)`);
   label.style.setProperty('--comet-label-y',`calc(50% + ${y}px)`);
  }
  const show = (time:number, coarse:boolean) => {
   if (coarse&&!selected&&!active) {
    if(group.getAttribute('opacity')!=='0')group.setAttribute('opacity','0');
    clearLabel();
    return;
   }
   if (track.current===undefined) {
    if(measurementsLeft===0)return;
    measurementsLeft--;
    const length=element.getTotalLength();
    const divisions=Math.max(24,Math.min(320,Math.ceil(length/4)));
    track.current=length>=1?{
     length,
     duration:Math.max(1200,Math.min(5400,length/(.145*speed))),
     samples:Array.from({length:divisions+1},(_,i)=>element.getPointAtLength(length*i/divisions)),
    }:null;
   }
   const geometry=track.current;
   if(!geometry)return;
   const roundTrip=style==='comet'&&twoWay;
   const duration=geometry.duration*(roundTrip?2:twoWay?1.5:1);
   startedAt.current??=time;
   const elapsed=time-startedAt.current;
   const age = onComplete ? elapsed : elapsed % (duration + pauseMs/speed);
   if (age>=duration) {
    group.setAttribute('opacity','0');
    clearLabel();
    if(onComplete){
     frames.delete(show);
     onComplete();
    }
    return;
   }
   const brightness=active?.85:.72;
   group.setAttribute('opacity','1');
   const progress=age/duration;
   if(wave&&waveGradient){
    const start=pointAt(geometry,0,reverse);
    const end=pointAt(geometry,geometry.length,reverse);
    const finish=Math.hypot(end.x-start.x,end.y-start.y)>=1?end:pointAt(geometry,geometry.length/2,reverse);
    setGradient(waveGradient,start,finish);
    drawWave(wave,geometry,progress,reverse,twoWay,brightness);
    return;
   }
   if(meeting){
    const half=geometry.length/2;
    const returning=progress>=.5;
    const distance=half*(returning?smooth(progress,.51,.96):smooth(progress,.0,.49));
    const opacity=brightness*(returning?smooth(progress,.53,.62)*(1-smooth(progress,.93,1)):smooth(progress,0,.05)*(1-smooth(progress,.43,.50)));
    const motionReverse=reverse!==returning;
    drawParticle(particles[0],geometry,returning?half+distance:distance,motionReverse,2.3,opacity,32);
    drawParticle(particles[1],geometry,returning?half+distance:distance,!motionReverse,2.3,opacity,32);
    const center=pointAt(geometry,half,reverse);
    meeting.setAttribute('transform',`translate(${center.x} ${center.y})`);
    meeting.setAttribute('opacity',String(brightness*smooth(progress,.40,.49)*(1-smooth(progress,.52,.64))));
    return;
   }
   const returning=roundTrip&&age>=geometry.duration;
   const travel=geometry.length*(age%geometry.duration)/geometry.duration;
   const direction=reverse!==returning;
   if(labelRef)lightLabel(pointAt(geometry,travel,direction));
   const opacity=(active?.72:.60)*clamp(travel/Math.min(15,geometry.length/3))*clamp((geometry.length-travel)/Math.min(20,geometry.length/3));
   drawParticle(particles[0],geometry,travel,direction,style==='merge'?2.3:3.8,opacity,style==='merge'?32:tailLength);
  };
  frames.add(show);
  if (!request) request=requestAnimationFrame(tick);
  return ()=>{
   frames.delete(show);
   clearLabel();
   if (!frames.size && request) {cancelAnimationFrame(request);request=0;}
  };
 },[path,speed,active,selected,reverse,style,twoWay,labelRef,labelX,labelY,onComplete]);

 return <g ref={root} className="comet-track" aria-hidden="true">
  <path ref={measure} d={path} fill="none" stroke="none"/>
  <g data-comet opacity="0">
    {style==='wave'?<>
     <defs><linearGradient id={gradient} data-wave-gradient="" gradientUnits="userSpaceOnUse">
      <stop offset="0" className="wave-request"/>
      {twoWay&&<><stop offset=".5" className="wave-mixed"/><stop offset="1" className="wave-response"/></>}
     </linearGradient></defs>
     <path data-wave="" fill={`url(#${gradient})`} opacity="0"/>
    </>:<>
     <Particle gradient={gradient}/>
     {style==='merge'&&twoWay&&<>
      <Particle gradient={gradient+'-response'} secondary/>
      <g data-meeting="" className="meeting-flow" opacity="0"><circle r="10" opacity=".24"/><circle r="4.8"/></g>
     </>}
    </>}
  </g>
 </g>;
}

export function ConnectionSignal(props:Props){
 const {path,active,reverse,style,onComplete}=props;
 if(style!=='dash')return <CometFlow {...props}/>;
 return <path d={path} className={'flow-signal'+(active?' flow-active':'')+(reverse?' flow-reverse':'')}
  fill="none" vectorEffect="non-scaling-stroke" aria-hidden="true"
  style={onComplete?{animationIterationCount:1}:undefined} onAnimationEnd={onComplete}/>;
}

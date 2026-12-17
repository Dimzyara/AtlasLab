import type {Figure,FigureKind,StrokeStyle} from './domain';

export const isLine=(kind:FigureKind)=>kind==='line'||kind==='arrow';

export function figureObstacles(figures:readonly Figure[]=[]){
 return figures.flatMap(figure=>{
  if(figure.behind&&figure.kind!=='text')return [];
  const {x,y,width,height}=figure;
  if(!isLine(figure.kind)||!figure.angle)return [{x,y,width,height}];
  const radians=figure.angle*Math.PI/180;
  const rotatedWidth=Math.abs(width*Math.cos(radians))+Math.abs(height*Math.sin(radians));
  const rotatedHeight=Math.abs(width*Math.sin(radians))+Math.abs(height*Math.cos(radians));
  const boundsWidth=Math.max(width,rotatedWidth),boundsHeight=Math.max(height,rotatedHeight);
  return [{x:x+(width-boundsWidth)/2,y:y+(height-boundsHeight)/2,width:boundsWidth,height:boundsHeight}];
 });
}

export function dashPattern(style?:StrokeStyle){return style==='dashed'?'7 5':style==='dotted'?'2 4':undefined;}

export function figurePath(f:Figure):string {
 const {width:w,height:h,kind}=f;
 if(isLine(kind))return `M 6 ${h/2} H ${w-6}`;
 if(kind==='ellipse')return `M 1 ${h/2} a ${(w-2)/2} ${(h-2)/2} 0 1 0 ${w-2} 0 a ${(w-2)/2} ${(h-2)/2} 0 1 0 ${2-w} 0`;
 if(kind==='diamond')return `M ${w/2} 1 L ${w-1} ${h/2} ${w/2} ${h-1} 1 ${h/2} Z`;
 const r=Math.min(f.paint.radius??0,(w-2)/2,(h-2)/2);
 return `M ${1+r} 1 H ${w-1-r} Q ${w-1} 1 ${w-1} ${1+r} V ${h-1-r} Q ${w-1} ${h-1} ${w-1-r} ${h-1} H ${1+r} Q 1 ${h-1} 1 ${h-1-r} V ${1+r} Q 1 1 ${1+r} 1 Z`;
}

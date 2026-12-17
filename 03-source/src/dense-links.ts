import type {Point} from './route-model';

type Link = {id:string;from:string;to:string;projected?:boolean};
export type LinkBundle = {id:string;from:string;to:string;members:string[];label:string};

const plural = new Intl.PluralRules('ru');
function bundleLabel(count:number){
 const form=plural.select(count);
 return count+' '+(form==='one'?'связь':form==='few'?'связи':'связей');
}

export function linkBundles(links:Link[]):LinkBundle[]{
 const pairs=new Map<string,Link[]>();
 const usedIds=new Set(links.map(link=>link.id));
 for(const link of links){
  if(link.projected)continue;
  const key=JSON.stringify([link.from,link.to]);
  const group=pairs.get(key);
  if(group)group.push(link);else pairs.set(key,[link]);
 }
 const bundles:LinkBundle[]=[];
 for(const [key,group] of pairs){
  if(group.length<2)continue;
  let id='atlas-bundle-'+encodeURIComponent(key);
  while(usedIds.has(id))id+='-';
  usedIds.add(id);
  const {from,to}=group[0];
  bundles.push({id,from,to,members:group.map(link=>link.id),label:bundleLabel(group.length)});
 }
 return bundles;
}

export function crossingGaps(routes:Iterable<readonly [string,{points:Point[]}]>):Map<string,Point[]>{
 type Segment={id:string;fixed:number;lo:number;hi:number};
 const horizontal:Segment[]=[],vertical:Segment[]=[];
 // Leave clearance around bends and ports. A touch at a corner isn't a crossing.
 const margin=9;
 for(const [id,{points}] of routes){
  for(let i=1;i<points.length;i++){
   const a=points[i-1],b=points[i];
   if(Math.abs(a.y-b.y)<.01&&Math.abs(a.x-b.x)>2*margin){
    horizontal.push({id,fixed:a.y,lo:Math.min(a.x,b.x)+margin,hi:Math.max(a.x,b.x)-margin});
   }else if(Math.abs(a.x-b.x)<.01&&Math.abs(a.y-b.y)>2*margin){
    vertical.push({id,fixed:a.x,lo:Math.min(a.y,b.y)+margin,hi:Math.max(a.y,b.y)-margin});
   }
  }
 }
 vertical.sort((a,b)=>a.fixed-b.fixed);
 const result=new Map<string,Point[]>();
 for(const row of horizontal){
  let left=0,right=vertical.length;
  while(left<right){
   const mid=(left+right)>>>1;
   if(vertical[mid].fixed<row.lo)left=mid+1;else right=mid;
  }
  let last=-Infinity;
  for(let i=left;i<vertical.length&&vertical[i].fixed<=row.hi;i++){
   const column=vertical[i];
   if(column.id===row.id||row.fixed<column.lo||row.fixed>column.hi||column.fixed-last<.5)continue;
   const point={x:column.fixed,y:row.fixed};
   const gaps=result.get(row.id);
   if(gaps)gaps.push(point);else result.set(row.id,[point]);
   last=column.fixed;
  }
 }
 return result;
}

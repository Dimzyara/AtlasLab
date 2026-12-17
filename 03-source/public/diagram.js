window.addEventListener('message',function init(event){
  if(event.source!==parent||event.data?.type!=='atlas-open')return
  window.removeEventListener('message',init)
  openDiagram(event.data.project)
})
function openDiagram(initialProject){

const $=id=>document.getElementById(id),map=$('map'),panel=$('panel')
const types=['Ноутбук','Рабочая станция','IP-камера','Точка Wi-Fi','Коммутатор','PoE-коммутатор','Маршрутизатор','Сервер приложений','База данных','Видеорегистратор','Хранилище NAS','Приложение'],verbs=['Связь','Поток данных','Резерв']
const mint='#38edbe',blue='#329fff',lav='#b996ff',sun='#ffbd59',cyan='#53cee9',ink='#354965',dark='#101f35',white='#edf4ff',bg='#060f20',steel='#516988',colors=[mint,mint,sun,cyan,cyan,sun,cyan,blue,lav,sun,lav,mint]
function icon(t){
let out='',c=colors[t]
function r(x,y,w,h,f,a=0){out+='<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+a+'" fill="'+f+'"/>'}
function el(y,f){out+='<ellipse cy="'+y+'" rx="57" ry="16" fill="'+f+'"/>'}
function led(x,y,f){for(let i=0;i<3;i++)r(x+15*i,y,9,9,f)}
function px(x,y,s,rows,f=c){rows.split('/').forEach((row,j)=>[...row].forEach((p,i)=>{if(p==='x')r(x+i*s,y+j*s,s,s,f)}))}
function code(){px(-35,-23,5,'..x....x...x../.x.....x....x./x.....x......x/.x....x.....x./..x..x.....x..')}
if(t===0||t===1){
r(-65,-50,130,86,ink,13);r(-56,-41,112,65,dark,6)
if(!t){code();r(-80,31,160,14,mint,7);r(-16,31,32,5,'#117366')}
else{r(-12,33,24,18,steel);r(-38,47,76,9,mint,4);r(-56,-41,112,14,c);r(-48,-14,22,29,steel);for(let i=0;i<3;i++)r(-19,-14+i*13,56-i*14,6,i?steel:c)}
}else if(t===2){r(-14,12,28,38,steel);r(-48,43,96,12,c,6);r(-65,-42,130,70,ink,13);r(-68,-46,136,18,c,8);r(-24,-27,52,52,bg,26);r(-15,-18,34,34,steel,17);r(-6,-9,16,16,cyan);r(-6,-9,7,7,white);r(43,-12,8,8,c)}
else if(t===3){r(-70,-12,140,43,ink,13);r(-70,-12,140,13,c,6);led(-48,10,c);r(24,10,26,8,dark);px(-51,-78,6,'....xxxxxxxxx/..xx.........xx/.x.............x/x....xxxxxxx....x/...xx.......xx/..x...........x/......xxxxx/.....x.....x/........x/........x')}
else if(t===4||t===5){r(-80,-35,160,76,ink,13);r(-80,-35,160,23,c,9);r(-80,-22,160,10,c);for(let i=0;i<6;i++){let x=-69+i*24;r(x,0,18,17,bg);r(x+4,15,10,5,bg);r(x+5,26,8,5,i<4?c:steel)}if(t===5)px(-15,-60,5,'...xx/..xx/.xx/.xxxx/..xx/.xx/x')}
else if(t===6){r(-78,-53,156,111,ink,13);r(-78,-53,156,20,c,9);led(-57,35,c);px(-34,-26,4,'xxxx.........xxxx/xx.............xx/x.x...........x.x/x..x.........x..x/....x.......x/.....x.....x/./.....x.....x/....x.......x/x..x.........x..x/x.x...........x.x/xx.............xx/xxxx.........xxxx')}
else if(t===7){for(let i=0;i<2;i++){let y=i?3:-52;r(-73,y,146,47,i?ink:c,13);led(-59,y+19,i?c:white);for(let j=0;j<5;j++)r(9+j*11,y+11,6,25,bg)}}
else if(t===8){for(let j=2;j>=0;j--){let y=-40+j*34,f=j===1?'#815ad3':ink;r(-57,y,114,27,f);el(y+27,f);el(y,j?bg:c);r(-36,y+14,9,9,white)}}
else if(t===9){r(-77,-41,154,84,ink,13);r(-64,-27,68,54,dark,5);px(-43,-20,5,'x/xx/xxxx/xxxxxx/xxxx/xx/x');led(15,-19,c);r(15,4,43,6,steel);r(15,16,43,6,steel)}
else if(t===10){r(-74,-73,148,146,ink,13);for(let j=0;j<4;j++){let x=-62+32*j;r(x,-59,26,98,dark,5);r(x+6,-48,14,6,c);r(x+6,10,14,18,steel);r(x+8,49,10,9,c)}}
else{r(-70,-60,140,120,ink,16);r(-70,-60,140,28,c,12);r(-70,-46,140,14,c);led(-58,-50,dark);out+='<g transform="translate(0 22)">';code();out+='</g>'}
return out}
const icons=types.map((_,t)=>t===3?'<g transform="translate(0 14)">'+icon(t)+'</g>':icon(t)),mini=t=>'<svg viewBox="-87 -87 174 174" aria-hidden="true">'+icons[t]+'</svg>'
let data={nodes:[],edges:[],areas:[]},selected=null,edge=null,source=null,mode='map',pos,zoom=1,cx=620,cy=285,drag,timer,paused=matchMedia('(prefers-reduced-motion: reduce)').matches
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;'),node=id=>data.nodes.find(n=>n.id===id),wire=id=>data.edges.find(e=>e.id===id),next=a=>Math.max(-1,...a.map(n=>n.id))+1
function message(t){clearTimeout(timer);$('notice').textContent=t;timer=setTimeout(()=>$('notice').textContent='',2400)}
function command(name,extra={}){
  parent.postMessage({type:'atlas-command',name,...extra},'*')
}
let updating=false,queued=false,sequence=0
function record(){
  if(queued)return
  queued=true
  queueMicrotask(()=>{
    queued=false
    storeView()
    for(const e of data.edges)if(e.key==null||e.edited||e.reconnected)e.token??=String(++sequence)
    parent.postMessage({type:'atlas-change',project},'*')
  })
}
// All geometry is in viewBox coordinates. Side order is clockwise from east.
const dirs=[[1,0],[0,1],[-1,0],[0,-1]]
function facing(n,b){let dx=b.x-n.x,dy=b.y-n.y;return Math.abs(dx)>=Math.abs(dy)*.95?(dx>0?0:2):(dy>0?1:3)}
function port(n,k,offset=0){
  let [dx,dy]=dirs[k],reach=[64,90,64,58][k]
  return [n.x+dx*reach+(dy?offset:0),n.y+dy*reach+(dx?offset:0)]
}
const caption=n=>n.name.length>21?n.name.slice(0,19)+'…':n.name
const measure=document.createElement('canvas').getContext('2d')
measure.font='600 16px "Segoe UI",sans-serif'
const half=n=>Math.ceil(Math.max(78,Math.min(104,measure.measureText(caption(n)).width/2+10)))
function blockedPlace(n){return data.nodes.some(b=>n.id!==b.id&&Math.abs(n.y-b.y)<180&&Math.abs(n.x-b.x)<half(n)+half(b)+20)}
function compact(points){
  let out=[]
  for(let p of points){
    let a=out.at(-2),b=out.at(-1)
    if(b&&b[0]===p[0]&&b[1]===p[1])continue
    if(a&&((a[0]===b[0]&&b[0]===p[0])||(a[1]===b[1]&&b[1]===p[1])))out.pop()
    out.push(p)
  }
  return out
}
function pathD(points,arrowInset=0){
  let d='M'+points[0].join(' ')
  for(let i=1;i<points.length-1;i++){
    let [x,y]=points[i],a=points[i-1],b=points[i+1]
    let r=Math.min(9,Math.hypot(a[0]-x,a[1]-y)/2,Math.hypot(b[0]-x,b[1]-y)/2)
    const near=p=>[x+Math.sign(p[0]-x)*r,y+Math.sign(p[1]-y)*r].join(' ')
    d+=' L'+near(a)+' Q'+x+' '+y+' '+near(b)
  }
  const [x,y]=points.at(-1),[prevX,prevY]=points.at(-2)
  const inset=Math.min(arrowInset,Math.hypot(x-prevX,y-prevY)/2)
  return d+' L'+[x-Math.sign(x-prevX)*inset,y-Math.sign(y-prevY)*inset].join(' ')
}
// A* on rectangular corridors. Direction is part of the state so bends have a cost.
function searchPath(a,b,startAxis,endAxis,boxes,used,edge,local=false){
  const lo=[0,1].map(k=>Math.min(a[k],b[k])-140), hi=[0,1].map(k=>Math.max(a[k],b[k])+140)
  if(!local&&boxes.length>30){
    const near=boxes.filter(r=>r[0]<=hi[0]&&r[2]>=lo[0]&&r[1]<=hi[1]&&r[3]>=lo[1])
    const lanes=used.filter(s=>s.lo<=hi[s.axis]&&s.hi>=lo[s.axis]&&s.at>=lo[1-s.axis]&&s.at<=hi[1-s.axis])
    const result=searchPath(a,b,startAxis,endAxis,near,lanes,edge,true)
    if(result)return result
  }
  let axes=[0,1].map(k=>{
    let vals=new Set([a[k],b[k],Math.round((a[k]+b[k])/2)])
    for(let box of boxes){vals.add(box[k]);vals.add(box[k+2]);vals.add(box[k]-13);vals.add(box[k+2]+13)}
    for(let s of used)if(s.axis!==k){vals.add(s.at-13);vals.add(s.at+13)}
    return [...vals].filter(v=>!local||v>=lo[k]&&v<=hi[k]).sort((x,y)=>x-y)
  })
  let [xs,ys]=axes,W=xs.length,H=ys.length,heap=[],cost=new Map(),prev=new Map()
  function push(q){
    let i=heap.length
    while(i&&heap[(i-1)>>1].f>q.f){heap[i]=heap[(i-1)>>1];i=(i-1)>>1}
    heap[i]=q
  }
  function pop(){
    let q=heap[0],last=heap.pop()
    if(heap.length){let i=0;while(i*2+1<heap.length){
      let j=i*2+1;if(j+1<heap.length&&heap[j+1].f<heap[j].f)j++
      if(heap[j].f>=last.f)break
      heap[i]=heap[j];i=j
    }heap[i]=last}
    return q
  }
  function visit(i,j,axis,g,parent){
    let id=2*(j*W+i)+axis
    if(g>=(cost.get(id)??Infinity))return
    cost.set(id,g);prev.set(id,parent)
    push({id,i,j,axis,g,f:g+Math.abs(xs[i]-b[0])+Math.abs(ys[j]-b[1])})
  }
  visit(xs.indexOf(a[0]),ys.indexOf(a[1]),startAxis,0,null)
  while(heap.length){
    let q=pop(),x=xs[q.i],y=ys[q.j]
    if(q.g!==cost.get(q.id))continue
    if(x===b[0]&&y===b[1]){
      let points=[]
      for(let id=q.id;id!=null;id=prev.get(id))points.push([xs[(id>>1)%W],ys[Math.floor((id>>1)/W)]])
      return points.reverse()
    }
    for(let [dx,dy] of dirs){
      let i=q.i+dx,j=q.j+dy
      if(i<0||j<0||i>=W||j>=H)continue
      let X=xs[i],Y=ys[j],axis=dx?0:1,at=dx?y:x,lo=dx?Math.min(x,X):Math.min(y,Y),hi=dx?Math.max(x,X):Math.max(y,Y)
      if(boxes.some(r=>at>r[1-axis]&&at<r[3-axis]&&lo<r[axis+2]&&hi>r[axis]))continue
      let g=q.g+hi-lo+(axis===1&&boxes.some(r=>(Math.abs(at-r[0])<13||Math.abs(at-r[2])<13)&&hi>r[1]&&lo<r[3])?0.25*(hi-lo):0)+(axis===q.axis?0:28)
      if(axis===startAxis&&axis===0&&a[1]!==b[1]&&Math.abs(a[0]-b[0])>300)g+=.08*(hi-lo)*Math.min(1,Math.abs(at-a[1])/Math.abs(a[1]-b[1]));if(axis===0&&endAxis===1&&startAxis===0&&Math.abs(a[0]-b[0])>300&&Math.abs(at-b[1])<10)g+=.06*(hi-lo);if(X===b[0]&&Y===b[1]&&axis!==endAxis)g+=28; if(axis!==q.axis&&axis!==startAxis)g+=Math.abs((axis?x:y)-(a[startAxis]+b[startAxis])/2)*.08
      for(let s of used){
        if(s.axis===axis){
          let overlap=Math.min(hi,s.hi)-Math.max(lo,s.lo)
          if(overlap>0&&Math.abs(s.at-at)<12)g+=overlap*(at===s.at?80:8)
        }else if(s.at>lo&&s.at<=hi&&at>=s.lo&&at<=s.hi)g+=s.a===edge.a&&s.b===edge.b?300:58
      }
      visit(i,j,axis,g,q.id)
    }
  }
  return null
}
function clearRun(a,b,boxes){
  if(a[0]!==b[0]&&a[1]!==b[1])return false
  return !boxes.some(([l,t,r,d])=>Math.min(a[0],b[0])<r&&Math.max(a[0],b[0])>l&&Math.min(a[1],b[1])<d&&Math.max(a[1],b[1])>t)
}
function customRoute(a,b,boxes,used,e){
  const stops=[a.stub,...e.bends,b.stub]
  let path=[a.stub],axis=a.side%2
  for(let i=1;i<stops.length;i++){
    const start=stops[i-1],end=stops[i]
    if(!clearRun(end,end,boxes))return null
    if(clearRun(start,end,boxes))path.push(end)
    else{
      const next=stops[i+1]
      const endAxis=next?Number(next[0]===end[0]):b.side%2
      const section=searchPath(start,end,axis,endAxis,boxes,used,e)
      if(!section)return null
      path.push(...section.slice(1))
    }
    if(path.length>1)axis=Number(path.at(-1)[0]===path.at(-2)[0])
  }
  return path
}
function sideOf(p,q){
  return dirs.findIndex(([x,y])=>x===Math.sign(q[0]-p[0])&&y===Math.sign(q[1]-p[1]))
}
function shiftRun(points,index,delta){
  const path=points.map(p=>[...p])
  const a=path[index],b=path[index+1]
  const axis=Number(a[1]===b[1])
  const along=1-axis
  const gap=Math.sign(b[along]-a[along])*Math.min(34,Math.floor(Math.abs(b[along]-a[along])/3))
  const run=[]
  if(index===0){
    const stub=[...a]
    stub[along]+=gap
    run.push(a,stub,[...stub])
  }else run.push(a)
  run.at(-1)[axis]+=delta
  if(index===path.length-2){
    const stub=[...b]
    stub[along]-=gap
    const corner=[...stub]
    corner[axis]+=delta
    run.push(corner,stub,b)
  }else{
    b[axis]+=delta
    run.push(b)
  }
  return compact([...path.slice(0,index),...run,...path.slice(index+2)])
}
let editingPoints=null
function edgeHandles(points){
  const pieces=[]
  function handle(p,key,label,shape,cursor,hidden=false){
    pieces.push('<g class="edgeHandle" data-grip="'+key+'" transform="translate('+p.join(' ')+')" style="cursor:'+cursor+(hidden?';display:none':'')+'"><title>'+label+'</title><g class="gripSize"><circle r="11" fill="transparent"/>'+shape+'</g></g>')
  }
  for(let i=0;i<points.length-1;i++){
    const a=points[i],b=points[i+1],length=Math.hypot(b[0]-a[0],b[1]-a[1])
    if(length<36)continue
    handle([(a[0]+b[0])/2,(a[1]+b[1])/2],i,'Сдвинуть участок','<rect x="-5" y="-5" width="10" height="10" rx="2" fill="#ffb856" stroke="#091526" stroke-width="2"/>',a[0]===b[0]?'ew-resize':'ns-resize',length*map.getScreenCTM().a<24)
  }
  const ring='<circle r="6" stroke="#ffb856" stroke-width="3" fill="#0b1729"/>'
  handle(points[0],'a','Перенести начало',ring,'crosshair')
  handle(points.at(-1),'b','Перенести конец',ring,'crosshair')
  return '<g id="edgeHandles">'+pieces.join('')+'</g>'
}
function beginEdgeDrag(e,grip){
  if(pending()||!editingPoints)return
  const old=wire(edge)
  gesture={edit:true,old,grip,points:editingPoints,start:point(e),x:e.clientX,y:e.clientY,hint:$('hint').textContent}
  map.setPointerCapture(e.pointerId)
  map.classList.add('edgeDragging')
}
function wireTarget(p){
  let hit=null,k=null,min=Infinity
  const radius=Math.min(22,14/map.getScreenCTM().a)
  for(const b of data.nodes){
    if(!visibleIds.has(b.id)||foldedMembers.has(b.id))continue
    for(let i=0;i<4;i++){
      const [x,y]=port(b,i),distance=Math.hypot(p.x-x,p.y-y)
      if(distance<=radius&&distance<min){hit=b;k=i;min=distance}
    }
    if(min===Infinity&&Math.abs(b.x-p.x)<=68&&p.y>=b.y-61&&p.y<=b.y+86)hit=b
  }
  return {hit,k}
}
function previewEdge(e){
  const g=gesture,{old,grip,points}=g
  if(!g.moved&&Math.hypot(e.clientX-g.x,e.clientY-g.y)<4)return
  g.moved=true
  const p=point(e),updated={...old}
  let path,reason=''
  if(grip==='a'||grip==='b'){
    const {hit,k}=wireTarget(p),sourceEnd=grip==='a'
    for(const el of map.querySelectorAll('.node'))el.classList.toggle('target',+el.dataset.n===hit?.id)
    const anchor=sourceEnd?points.at(-1):points[0]
    const end=[p.x,p.y]
    path=sourceEnd?[end,[p.x,anchor[1]],anchor]:[anchor,[p.x,anchor[1]],end]
    if(!hit)reason='Отпустите на объекте или порте'
    else{
      updated[grip]=hit.id
      updated[sourceEnd?'fromSide':'toSide']=k
      if(updated.a===updated.b)reason='Выберите другой объект'
      else if(data.edges.some(t=>t!==old&&t.a===updated.a&&t.b===updated.b&&t.v===old.v))reason='Такая связь уже есть'
      else if(data.edges.some(t=>t!==old&&t.b===updated.a&&t.a===updated.b))reason='Уже есть обратная связь'
      if(!reason){
        const key=hit.id+':'+k
        if(g.key!==key){
          g.key=key
          g.route=layout(data.edges.map(t=>t===old?updated:t)).get(old.id)
        }
        if(g.route)path=g.route
        else reason='Недостаточно места для связи'
      }
    }
  }else{
    const index=Number(grip)
    const vertical=points[index][0]===points[index+1][0]
    const delta=Math.round(vertical?p.x-g.start.x:p.y-g.start.y)
    path=shiftRun(points,index,delta)
    updated.fromSide=sideOf(points[0],points[1])
    updated.toSide=sideOf(points.at(-1),points.at(-2))
    updated.bends=path.slice(1,-1)
    const boxes=data.nodes.map(n=>[n.x-half(n),n.y-71,n.x+half(n),n.y+103])
    if(!delta)reason='Тяните поперёк линии'
    else if(path.length<2||sideOf(path[0],path[1])!==updated.fromSide||sideOf(path.at(-1),path.at(-2))!==updated.toSide||
      updated.bends.some((p,i)=>!clearRun(p,updated.bends[i+1]||p,boxes)))reason='Линия пересекает объект'
  }
  g.updated=reason?null:updated
  g.reason=reason
  const color=reason?'#ff8b89':mint
  $('ghost').innerHTML='<path d="'+pathD(path)+'" stroke="'+bg+'" stroke-width="9"/><path d="'+pathD(path)+'" stroke="'+color+'" stroke-width="4"/><circle cx="'+path[0][0]+'" cy="'+path[0][1]+'" r="6" fill="'+color+'"/><circle cx="'+path.at(-1)[0]+'" cy="'+path.at(-1)[1]+'" r="6" fill="'+color+'"/>'
  $('hint').textContent=reason||node(updated.a).name+arrow(updated)+node(updated.b).name+' · Отпустите для применения · Esc — отмена'
}
function finishEdgeDrag(g,commit){
  map.classList.remove('edgeDragging')
  $('hint').textContent=g.hint
  if(!commit||!g.updated){
    draw()
    if(commit&&g.reason)message(g.reason)
    return
  }
  if(g.updated.a!==g.old.a||g.updated.b!==g.old.b)g.updated.reconnected=true
  const nextEdges=data.edges.map(t=>t===g.old?g.updated:t)
  const routes=layout(nextEdges),before=geometry(data.edges)
  if(nextEdges.some(t=>before.get(t.id)&&!routes.get(t.id))){
    draw()
    return message('Не удалось проложить связи')
  }
  record()
  data.edges=nextEdges
  visibleGraph()
  if(!visibleEdgeIds.has(edge))clearSelection()
  else show()
  message(g.updated.bends?'Маршрут изменён':'Связь обновлена')
}
function layout(edges,nodes=data.nodes){
  let groups=new Map(),anchors=new Map(),used=[],routes=new Map()
  const byId=new Map(nodes.map(n=>[n.id,n]))
  let boxes=nodes.map(n=>[n.x-half(n),n.y-71,n.x+half(n),n.y+103])
  for(let e of edges){
    let pair=[]
    for(let end of [0,1]){
      let n=byId.get(end?e.b:e.a),other=byId.get(end?e.a:e.b)
      let side=(end?e.toSide:e.fromSide)??facing(n,other),key=n.id+':'+side
      if(end&&e.toSide==null&&side%2===0&&Math.abs(n.y-other.y)>155&&Math.abs(n.x-other.x)>400&&(groups.get(key)?.length||0)>=1){side=other.y<n.y?3:1;key=n.id+':'+side}let pin={n,side,order:side%2?other.x:other.y,id:end&&side%2===1&&((other.x<n.x)===(other.y<n.y))?-e.id:e.id}
      if(!groups.has(key))groups.set(key,[])
      groups.get(key).push(pin);pair.push(pin)
    }
    anchors.set(e.id,pair)
  }
  for(let group of groups.values())group.sort((a,b)=>a.order-b.order||a.id-b.id).forEach((p,i)=>{
    let offset=(i-(group.length-1)/2)*Math.min(20,72/Math.max(1,group.length-1))
    p.tip=port(p.n,p.side,Math.round(offset))
    let reach=p.side%2?13:half(p.n)-64
    p.stub=p.tip.map((v,k)=>v+dirs[p.side][k]*reach)
  })
  for(let e of edges){
    let [a,b]=anchors.get(e.id)
    let route=e.bends?.length?customRoute(a,b,boxes,used,e):null
    if(!route)route=searchPath(a.stub,b.stub,a.side%2,b.side%2,boxes,used,e)
    if(!route){routes.set(e.id,null);continue}
    let points=compact([a.tip,...route,b.tip])
    for(let i=1;i<points.length;i++){
      let p=points[i-1],q=points[i],axis=p[0]===q[0]?1:0
      used.push({a:e.a,b:e.b,axis,at:p[1-axis],lo:Math.min(p[axis],q[axis]),hi:Math.max(p[axis],q[axis])})
    }
    routes.set(e.id,points)
  }
  return routes
}
let routeMs=0,cachedKey='',cachedRoutes
function geometry(edges){
  let key=JSON.stringify([data.nodes,edges])
  if(key!==cachedKey){let t=performance.now();cachedRoutes=layout(edges);routeMs=performance.now()-t;cachedKey=key}
  return cachedRoutes
}
let gesture=null
function ports(n){
  let z=1
  return dirs.map((_,k)=>'<g class="port" data-port="'+k+'" transform="translate('+port({x:0,y:0},k).join(' ')+') scale('+z+')"><circle r="13" fill="transparent"/><rect x="-7" y="-7" width="14" height="14" rx="4" fill="'+bg+'" stroke="'+mint+'" stroke-width="2.5"/><path d="M-4 0H4M0 -4V4" stroke="'+mint+'" stroke-width="1.8" pointer-events="none"/></g>').join('')
}
function allowed(a,b){
  if(a===b)return 'Выберите другой объект'
  if(data.edges.some(e=>e.a===b&&e.b===a))return 'Есть обратная связь. Направление меняется в свойствах линии'
  if(data.edges.filter(e=>e.a===a&&e.b===b).length>=3)return 'Все три типа связей уже есть'
  return ''
}
function candidate(a,b,fromSide,toSide){
  let v=[0,1,2].find(k=>!data.edges.some(t=>t.a===a&&t.b===b&&t.v===k))
  return {id:next(data.edges),a,b,v,fromSide,toSide}
}
function connect(a,b,fromSide,toSide){
  let reason=allowed(a,b)
  if(reason)return message(reason)
  let e=candidate(a,b,fromSide,toSide)
  if(!geometry([...data.edges,e]).get(e.id))return message('Недостаточно места. Раздвиньте объекты')
  record();data.edges.push(e);visibleGraph();edit(e.id);message(e.v===0?'Связь создана':'Добавлена параллельная связь · '+verbs[e.v])
}
function beginWire(e,id,side){
  if(pending())return
  gesture={id,side,x:e.clientX,y:e.clientY,moved:false,hint:$('hint').textContent}
  map.setPointerCapture(e.pointerId);map.classList.add('wiring')
  $('hint').textContent='Отпустите на объекте или в пустом месте для создания нового · Esc — отмена'
}
function preview(e){
  let g=gesture
  if(g.label)return previewLabel(e,g)
  if(g.edit)return previewEdge(e)
  if(!g.moved&&Math.hypot(e.clientX-g.x,e.clientY-g.y)<4)return
  g.moved=true
  const p=point(e),n=node(g.id),{hit,k}=wireTarget(p)
  g.target=hit?.id;g.toSide=k;g.reason=hit?allowed(g.id,hit.id):''
  let route
  if(hit&&!g.reason){
    let temp=candidate(n.id,hit.id,g.side,k)
    route=geometry([...data.edges,temp]).get(temp.id)
    if(!route)g.reason='Недостаточно места'
  }
  if(!route){
    let a=port(n,g.side),b=a.map((t,i)=>t+dirs[g.side][i]*18)
    route=compact([a,b,g.side%2?[p.x,b[1]]:[b[0],p.y],[p.x,p.y]])
    if(route.length<2)route=[a,b]
  }
  for(let el of map.querySelectorAll('.node')){
    el.classList.toggle('target',+el.dataset.n===g.target)
    el.classList.toggle('invalid',+el.dataset.n===g.target&&!!g.reason)
  }
  let color=g.reason?'#ff8b89':mint,[x,y]=route.at(-1),q=route.at(-2),angle=Math.atan2(y-q[1],x-q[0])*180/Math.PI
  let d=pathD(route)
  $('ghost').innerHTML='<path d="'+d+'" stroke="'+bg+'" stroke-width="10"/><path d="'+d+'" stroke="'+color+'" stroke-width="3" '+(hit?'':'stroke-dasharray="7 5"')+'/><path transform="translate('+x+' '+y+') rotate('+angle+')" d="M0 0L-12 -7V7Z" fill="'+color+'"/>'
  $('hint').textContent=g.reason||(hit?n.name+' → '+hit.name+' · отпустите для создания':'Отпустите для создания объекта со связью · Esc — отмена')
}
function stopWire(commit,event){
  let g=gesture;gesture=null
  if(g.label)return finishLabel(g,commit)
  if(g.edit)return finishEdgeDrag(g,commit)
  map.classList.remove('wiring');$('hint').textContent=g.hint;draw()
  if(!commit)return
  if(!g.moved){source=selected=g.id;edge=null;mode='link';firstSide=g.side;show();return}
  if(g.target!=null)connect(g.id,g.target,g.side,g.toSide)
  else if(map.contains(document.elementFromPoint(event.clientX,event.clientY)))openPalette(event,g)
}
let firstSide=null
window.addEventListener('blur',()=>{if(gesture)stopWire(false);if(drag)cancel()})
map.onlostpointercapture=()=>{if(gesture)stopWire(false);if(drag)cancel()}
let large=true,running=false,abortTest=false,autoFit=true

// View state is kept separate from the topology and undo history.

let summaryMode=true,groupName=null,focusId=null,focusDepth=1,trail=[],visibleIds=new Set(),visibleEdgeIds=new Set(),bundles=[],miniBounds,miniDrag=null
const groupOf=n=>n.group||'Без группы'
function collectGroups(){
  const m=new Map()
  for(let n of data.nodes){let k=groupOf(n);if(!m.has(k))m.set(k,[]);m.get(k).push(n)}
  return [...m].map(([name,members],index)=>({name,members,index}))
}
function dependencyGraph(root,depth){
  const adjacent=new Map(data.nodes.map(n=>[n.id,[]]))
  for(const e of data.edges){
    adjacent.get(e.a).push(e)
    if(e.a!==e.b)adjacent.get(e.b).push(e)
  }
  const ids=new Set([root]),edges=new Set()
  let frontier=[root]
  for(let level=0;frontier.length&&level<depth;level++){
    const nextLevel=[]
    for(const id of frontier){
      for(const e of adjacent.get(id)){
        edges.add(e)
        const neighbor=e.a===id?e.b:e.a
        if(ids.has(neighbor))continue
        ids.add(neighbor)
        nextLevel.push(neighbor)
      }
    }
    frontier=nextLevel
  }
  return {ids,edges:data.edges.filter(e=>edges.has(e))}
}
const areaEditor=$('areaEditor')
const areas=()=>data.areas||[]
const areaById=id=>areas().find(a=>a.id===id)
let editingArea=null,areaMembers=[],areaView=[]
const foldedMembers=new Set()
const areaAction=document.createElement('button')
areaAction.id='areaAction'
areaAction.textContent='＋ Область'
areaAction.title='Объединить выделенные объекты в область (Ctrl + G)'
$('groupSelect').after(areaAction)
function sameMembers(a,ids){
  return a.members.length===ids.size&&a.members.every(id=>ids.has(id))
}
function openAreaEditor(area=null){
  if(changing()||summaryMode)return
  const ids=area?new Set(area.members):selectionIds()
  if(!area&&ids.size<2)return message('Выделите несколько объектов рамкой с Shift или щелчками с Ctrl')
  editingArea=area||areas().find(a=>sameMembers(a,ids))
  areaMembers=[...ids]
  $('areaTitle').textContent=editingArea?'Свойства области':'Новая область'
  $('areaCount').textContent='Объектов — '+ids.size
  $('areaList').textContent=areaMembers.map(id=>node(id).name).join(' · ')
  $('areaName').value=editingArea?.name||''
  $('areaColor').value=editingArea?.color||['#38edbe','#77afff','#c49aff','#ffbd59'][areas().length%4]
  $('areaSave').textContent=editingArea?'Применить':'Создать'
  $('areaRemove').hidden=!editingArea
  $('areaError').textContent=''
  areaEditor.showModal()
  $('areaName').select()
}
areaAction.onclick=()=>openAreaEditor()
areaEditor.onkeydown=e=>e.stopPropagation()
$('areaCancel').onclick=()=>areaEditor.close()
$('areaRemove').onclick=()=>removeArea(editingArea)
function removeArea(area){
  record()
  data.areas=areas().filter(a=>a!==area)
  if(areaEditor.open)areaEditor.close()
  clearSelection()
  message('Область убрана · Объекты и связи сохранены')
}
$('areaForm').onsubmit=e=>{
  e.preventDefault()
  const name=$('areaName').value.trim(),color=$('areaColor').value
  if(!name||areas().some(a=>a!==editingArea&&a.name.toLowerCase()===name.toLowerCase())){
    $('areaError').textContent='Введите уникальное название области'
    return
  }
  const ids=new Set(areaMembers)
  for(const a of areas()){
    const common=a.members.filter(id=>ids.has(id)).length
    if(common&&common<ids.size&&common<a.members.length){
      $('areaError').textContent='Выделите всю область «'+a.name+'» или только объекты внутри неё.'
      return
    }
  }
  record()
  if(editingArea)Object.assign(editingArea,{name,color})
  else data.areas=[...areas(),{id:next(areas()),name,color,members:areaMembers}]
  areaEditor.close()
  clearSelection()
  if(autoFit)fit()
}
function toggleArea(a){
  if(changing())return
  record()
  a.collapsed=!a.collapsed
  clearSelection()
  if(autoFit)fit()
}
function areaProjection(graph){
  areaView=[]
  foldedMembers.clear()
  if(focusId!=null||running||!areas().length)return graph
  const proxy=new Map()
  const ordered=areas().filter(a=>a.members.every(id=>visibleIds.has(id))).sort((a,b)=>b.members.length-a.members.length)
  for(const a of ordered){
    if(proxy.has(a.members[0]))continue
    const members=a.members.map(node)
    const xs=members.map(n=>n.x),ys=members.map(n=>n.y)
    const centerX=(Math.min(...xs)+Math.max(...xs))/2,centerY=(Math.min(...ys)+Math.max(...ys))/2
    const distance=n=>Math.hypot(n.x-centerX,n.y-centerY)
    const anchor=members.reduce((best,n)=>distance(n)<distance(best)?n:best)
    const collapsed=a.collapsed&&!a.members.some(id=>arrangement?.scope?.has(id))
    if(collapsed)for(const id of a.members){
      proxy.set(id,anchor.id)
      foldedMembers.add(id)
    }
    areaView.push({a,anchor,collapsed,members})
  }
  for(const view of [...areaView].reverse()){
    const {a,collapsed,anchor,members}=view
    const children=areaView.filter(v=>v.a.members.length<a.members.length&&a.members.includes(v.a.members[0]))
    const shown=collapsed?[anchor]:members.filter(n=>!proxy.has(n.id)||proxy.get(n.id)===n.id)
    view.children=children.filter(c=>!children.some(p=>p.a.members.length>c.a.members.length&&p.a.members.includes(c.a.members[0])))
    view.shown=shown
    view.padding=children.length?12:0
    view.left=Math.min(...shown.map(n=>n.x-105),...children.map(c=>c.left-12))
    view.right=Math.max(...shown.map(n=>n.x+105),...children.map(c=>c.right+12))
    view.top=Math.min(...shown.map(n=>n.y-110),...children.map(c=>c.top-40))
    view.bottom=Math.max(...shown.map(n=>n.y+103),...children.map(c=>c.bottom+10))
  }
  areaContours(graph.nodes.filter(n=>!proxy.has(n.id)||proxy.get(n.id)===n.id))
  if(!proxy.size)return graph
  const nodes=graph.nodes.filter(n=>!proxy.has(n.id)||proxy.get(n.id)===n.id)
  const edges=[]
  for(const e of graph.edges){
    const a=proxy.get(e.a)??e.a,b=proxy.get(e.b)??e.b
    if(a!==b)edges.push({...e,a,b,bends:proxy.has(e.a)||proxy.has(e.b)?null:e.bends,fromSide:proxy.has(e.a)?null:e.fromSide,toSide:proxy.has(e.b)?null:e.toSide})
  }
  return {nodes,edges,projected:true}
}
function excludeBox(tiles,[left,top,right,bottom]){
  return tiles.flatMap(([l,t,r,b])=>{
    if(r<=left||l>=right||b<=top||t>=bottom)return [[l,t,r,b]]
    const x1=Math.max(l,left),x2=Math.min(r,right)
    return [[l,t,x1,b],[x2,t,r,b],[x1,t,x2,top],[x1,bottom,x2,b]]
      .filter(([x,y,u,v])=>x<u&&y<v)
  })
}
// Build a stepped outline from occupied rows. A non-member breaks the row.
function areaContours(nodes){
  const headers=[]
  const placed=[]
  for(const v of [...areaView].reverse()){
    const ids=new Set(v.shown.map(n=>n.id))
    let tiles=[]
    const first=[...v.shown].sort((a,b)=>a.y-b.y||a.x-b.x)[0]
    const pad=v.padding
    const width=Math.min(300,Math.max(210,measure.measureText(v.a.name).width+108))
    let hx=first.x-105-pad,hy=v.top
    const clashes=()=>headers.some(h=>hx<h.x+h.w+8&&hx+width+8>h.x&&hy<h.y+39&&hy+39>h.y)||
      nodes.some(n=>hx<n.x+82&&hx+width>n.x-82&&hy<n.y+90&&hy+32>n.y-64)
    while(clashes())hy-=40
    v.header={x:hx,y:hy,w:width}
    headers.push(v.header)
    v.top=Math.min(v.top,hy)
    v.right=Math.max(v.right,hx+width)
    for(const n of v.shown){
      let left=n.x-105-pad,right=n.x+105+pad,top=n.y-94-pad,bottom=n.y+103+pad
      for(const b of nodes){
        if(b===n||ids.has(b.id))continue
        const dx=b.x-n.x,dy=b.y-n.y
        if(Math.abs(dy)<180){
          if(dx>0)right=Math.min(right,n.x+dx/2-5)
          if(dx<0)left=Math.max(left,n.x+dx/2+5)
        }
        if(Math.abs(dx)<205){
          if(dy>0)bottom=Math.min(bottom,n.y+dy/2-5)
          if(dy<0)top=Math.max(top,n.y+dy/2+5)
        }
      }
      tiles.push([left,top,right,bottom])
      for(const axis of ['x','y']){
        const cross=axis==='x'?'y':'x'
        const next=nodes.filter(b=>b[axis]>n[axis]&&Math.abs(b[cross]-n[cross])<85)
          .sort((a,b)=>a[axis]-b[axis])[0]
        if(!next||!ids.has(next.id))continue
        if(axis==='x')tiles.push([n.x,Math.max(top,next.y-94-pad),next.x,Math.min(bottom,next.y+103+pad)])
        else tiles.push([Math.max(left,next.x-105-pad),n.y,Math.min(right,next.x+105+pad),next.y])
      }
    }
    tiles.push([first.x-92,hy+16,first.x+92,first.y-64])
    for(const child of v.children)tiles.push(...child.tiles.map(([l,t,r,b])=>[l-10,t-10,r+10,b+10]))
    for(const n of nodes){
      if(!ids.has(n.id))tiles=excludeBox(tiles,[n.x-86,n.y-70,n.x+86,n.y+94])
    }
    for(const other of placed){
      if(v.a.members.includes(other.a.members[0]))continue
      for(const [l,t,r,b] of other.tiles)tiles=excludeBox(tiles,[l-6,t-6,r+6,b+6])
    }
    placed.push(v)
    v.tiles=tiles
    v.left=Math.min(v.left,...tiles.map(t=>t[0]))
    v.top=Math.min(v.top,...tiles.map(t=>t[1]))
    v.right=Math.max(v.right,...tiles.map(t=>t[2]))
    v.bottom=Math.max(v.bottom,...tiles.map(t=>t[3]))
  }
}
function contourPath(tiles){
  const events=new Map()
  // Shared sides cancel, leaving only the outside of each occupied strip.
  const xs=[...new Set(tiles.flatMap(t=>[t[0],t[2]]))].sort((a,b)=>a-b)
  const ys=[...new Set(tiles.flatMap(t=>[t[1],t[3]]))].sort((a,b)=>a-b)
  function side(x,y,u,v){
    const from=x+','+y,to=u+','+v
    if(!events.get(to)?.delete(from)){
      if(!events.has(from))events.set(from,new Set())
      events.get(from).add(to)
    }
  }
  for(let i=1;i<xs.length;i++)for(let j=1;j<ys.length;j++){
    const l=xs[i-1],r=xs[i],t=ys[j-1],b=ys[j]
    if(!tiles.some(box=>box[0]<=l&&box[2]>=r&&box[1]<=t&&box[3]>=b))continue
    side(l,t,r,t);side(r,t,r,b);side(r,b,l,b);side(l,b,l,t)
  }
  let path=''
  for(const [start,ends] of events)while(ends.size){
    let current=start
    const loop=[]
    do{
      loop.push(current.split(',').map(Number))
      const choices=events.get(current)
      current=choices.values().next().value
      choices.delete(current)
    }while(current!==start)
    const corners=loop.filter(([x,y],i)=>{
      const prev=loop.at(i-1),next=loop[(i+1)%loop.length]
      return prev[0]!==next[0]&&prev[1]!==next[1]
    })
    for(let i=0;i<corners.length;i++){
      const [x,y]=corners[i],a=corners.at(i-1),b=corners[(i+1)%corners.length]
      const radius=Math.min(14,Math.hypot(x-a[0],y-a[1])/2,Math.hypot(x-b[0],y-b[1])/2)
      const near=p=>[x+Math.sign(p[0]-x)*radius,y+Math.sign(p[1]-y)*radius].join(' ')
      path+=(i?'L':'M')+near(a)+'Q'+x+' '+y+' '+near(b)
    }
    path+='Z'
  }
  return path
}
function areaShape(view){
  const {a,collapsed,anchor,header:{x:left,y:top,w}}=view
  const name=esc(a.name)
  const tool=(x,action,label,icon)=>'<g class="areaTool" data-tool="'+action+'" role="button" tabindex="0" aria-label="'+label+' · '+name+'" transform="translate('+x+' 0)"><rect width="32" height="32" rx="8" fill="#192d43" stroke="'+a.color+'"/><text x="16" y="21" text-anchor="middle">'+icon+'</text></g>'
  const title=a.name+' · '+a.members.length
  const squeeze=measure.measureText(title).width>w-86?' textLength="'+(w-86)+'" lengthAdjust="spacingAndGlyphs"':''
  const head='<g class="areaHead" data-area="'+a.id+'" role="button" tabindex="0" aria-label="Выделить область '+name+'" transform="translate('+left+' '+top+')"><title>'+name+' · Тяните за название для перемещения</title><rect width="'+w+'" height="32" rx="9" stroke="'+a.color+'" fill="#102238"/><text x="10" y="21"'+squeeze+'>'+esc(title)+'</text>'+tool(w-68,'edit','Свойства','•••')+tool(w-32,'fold',collapsed?'Развернуть':'Свернуть',collapsed?'＋':'−')+'</g>'
  const frame='<path data-frame="'+a.id+'" class="areaFrame" d="'+contourPath(view.tiles)+'" stroke="'+a.color+'" fill="'+a.color+'"/>'
  const badge=collapsed?'<g class="areaHead" data-area="'+a.id+'" transform="translate('+anchor.x+' '+anchor.y+')"><rect x="-64" y="-58" width="128" height="116" rx="16" stroke="'+a.color+'" fill="#102238"/><path d="M-23 -22h35v25h-35z M-12 -12h35v25h-35z" fill="#142d43" stroke="'+a.color+'" stroke-width="3"/><text y="38" text-anchor="middle">Объекты · '+a.members.length+'</text></g>':''
  return {frame,head:head+badge}
}
function visibleGraph(){
  bundles=collectGroups()
  if(focusId!=null&&!node(focusId))focusId=null
  if(groupName&&!bundles.some(g=>g.name===groupName))groupName=null
  const filtered=focusId!=null?dependencyGraph(focusId,focusDepth):null
  visibleIds=filtered?.ids??new Set(data.nodes.filter(n=>!groupName||groupOf(n)===groupName).map(n=>n.id))
  const edges=filtered?.edges??data.edges.filter(e=>visibleIds.has(e.a)&&visibleIds.has(e.b))
  visibleEdgeIds=new Set(edges.map(e=>e.id))
  return {nodes:data.nodes.filter(n=>visibleIds.has(n.id)),edges}
}
let marked=new Set(),fragment=null
const mapState=()=>({cx,cy,zoom,autoFit,summaryMode,groupName,focusId,focusDepth,selected,edge,mode,marked:new Set(marked)})
function restoreState(s){
  ;({cx,cy,zoom,autoFit,summaryMode,groupName,focusId,focusDepth,selected,edge,mode}=s)
  source=null
  marked=s.marked
  if(mode==='multi'){
    visibleGraph()
    return selectNodes([...marked].filter(id=>visibleIds.has(id)))
  }
  if(!['node','edge','all'].includes(mode)||mode==='node'&&!node(selected)||mode==='edge'&&!wire(edge)){mode='map';selected=edge=null}
  show()
}
function changing(){return running||drag||gesture||pending()}
function backView(){
  if(changing())return
  if(innerWidth<=760)window.scrollTo(0,0)
  let s=trail.pop()
  if(s)restoreState(s);else allObjects()
}
function showGroups(){
  if(changing()||summaryMode)return
  trail.push(mapState());summaryMode=true;groupName=null;focusId=null
  clearSelection()
}
function allObjects(){
  if(changing())return
  trail=[];summaryMode=false;groupName=null;focusId=null;clearSelection();fit()
}
function openGroup(i){
  if(changing()||!bundles[i])return
  trail.push(mapState());groupName=bundles[i].name;focusId=null;summaryMode=false
  clearSelection();fit()
}
function isolate(id){
  if(changing())return
  if(innerWidth<=760)window.scrollTo(0,0)
  if(id===focusId)return backView()
  trail.push(mapState());groupName=null;focusId=id;focusDepth=1;summaryMode=false
  choose(id);fit()
}
function reveal(id){
  for(const a of areas())if(a.collapsed&&a.members.includes(id))a.collapsed=false
  if(summaryMode||!visibleIds.has(id)){
    trail.push(mapState());summaryMode=false;groupName=null;focusId=null
    let n=node(id);if(n){cx=n.x;cy=n.y;autoFit=false;zoom=Math.max(zoom,1.05)}
  }
}
function zoomAt(x,y){
  if(changing())return
  if(summaryMode)trail.push(mapState())
  groupName=null;focusId=null;summaryMode=false;autoFit=false;cx=x;cy=y;zoom=Math.max(.82,zoom)
  clearSelection()
}
function sceneHint(){
  if(summaryMode)return 'Нажмите на группу, чтобы открыть её · Числа на линиях показывают количество связей'
  if(focusId!=null)return 'Учитываются входящие и исходящие связи · Назад возвращает прежний вид'
  return 'Двойной щелчок — новый объект · Shift + рамка — выделить · Ctrl + щелчок — изменить выделение'
}
function layerUI(graph){
  $('arrange').disabled=graph.nodes.length<2||mode==='link'||mode==='add'
  areaAction.hidden=summaryMode||focusId!=null
  areaAction.textContent=mode==='multi'&&areas().some(a=>sameMembers(a,marked))?'Свойства области':'＋ Область'
  $('clusters').hidden=!summaryMode;map.toggleAttribute('hidden',summaryMode)
  $('locator').hidden=summaryMode||running
  $('groups').classList.toggle('chosen',summaryMode)
  $('devices').classList.toggle('chosen',!summaryMode&&!groupName&&focusId==null)
  $('backView').hidden=!trail.length
  $('focusControls').hidden=focusId==null
  $('focusDepth').value=focusDepth===Infinity?'all':String(focusDepth)
  $('scope').textContent=focusId!=null?'Связи · '+node(focusId).name:groupName||''
  $('groupSelect').innerHTML='<option value="">Открыть группу</option>'+bundles.map((g,i)=>'<option value="'+i+'" '+(g.name===groupName?'selected':'')+'>'+esc(g.name)+' ('+g.members.length+')</option>').join('')
  $('visibleSummary').innerHTML='<b>'+esc(focusId!=null?'Связи '+node(focusId).name:groupName||'Все объекты')+'</b><br>Объекты · '+graph.nodes.length+' &nbsp; Связи · '+graph.edges.length+'<br>Перейти по мини-карте →'
  $('count').textContent='Объекты: '+graph.nodes.length+'   /   Связи: '+graph.edges.length
  $('fit').disabled=summaryMode;$('minus').disabled=summaryMode
  $('zoom').textContent=summaryMode?'Обзор':Math.round(zoom*100)+'%'
  if(!running)$('report').hidden=true
}
$('groupSelect').onchange=e=>{if(e.target.value!=='')openGroup(+e.target.value)}
$('focusDepth').onchange=({target})=>{
  if(changing()){
    target.value=focusDepth===Infinity?'all':String(focusDepth)
    return
  }
  focusDepth=target.value==='all'?Infinity:Number(target.value)
  fit()
  if(mode==='multi')return selectNodes([...marked].filter(id=>visibleIds.has(id)))
  if((selected!=null&&!visibleIds.has(selected))||(edge!=null&&!visibleEdgeIds.has(edge)))choose(focusId)
}
$('groups').onclick=showGroups;$('devices').onclick=allObjects;$('backView').onclick=backView
function drawGroups(){
  const area=$('clusters'),narrow=area.clientWidth<780
  let cols=2,rows=Math.max(1,Math.ceil(bundles.length/cols)),w=narrow?232:382,gap=narrow?96:198,
      step=narrow?149:131,H=rows*step+4,W=w*2+gap+48,h=narrow?98:84
  const byId=new Map(),edges=new Map()
  bundles.forEach((g,i)=>{
    g.x=24+(i%cols)*(w+gap);g.y=Math.floor(i/cols)*step+20
    g.inner=0;g.members.forEach(n=>byId.set(n.id,i))
  })
  for(let e of data.edges){
    let a=byId.get(e.a),b=byId.get(e.b)
    if(a===b){bundles[a].inner++;continue}
    const k=a+'/'+b
    if(!edges.has(k))edges.set(k,{a,b,total:0,active:0})
    let z=edges.get(k);z.total++;if(e.v===1)z.active++
    if(e.bidirectional)z.both=true
  }
  let svg='',labels=''
  for(let z of edges.values()){
    const a=bundles[z.a],b=bundles[z.b],same=a.x===b.x,flat=a.y===b.y
    let x,y,X,Y
    if(same){
      let dir=Math.sign(b.y-a.y)
      x=X=a.x+w*.48;y=a.y+(dir>0?h:0);Y=b.y+(dir>0?0:h)
    }else{
      let dir=Math.sign(b.x-a.x)
      x=a.x+(dir>0?w:0);X=b.x+(dir>0?0:w)
      y=a.y+h*(flat?.5:.8);Y=b.y+h*(flat?.5:.2)
    }
    let color=z.active?mint:'#91a9ce',mx=(x+X)/2,my=(y+Y)/2,angle=Math.atan2(Y-y,X-x)*180/Math.PI
    let d='M'+x+' '+y+' L'+X+' '+Y
    svg+='<path d="'+d+'" stroke="'+color+'" opacity=".65" stroke-width="2.5"/>'+(z.active?'<path class="packet" stroke="'+mint+'" stroke-width="4" d="'+d+'"/>':'')+'<path transform="translate('+X+' '+Y+') rotate('+angle+')" d="M0 0L-9 -5V5Z" fill="'+color+'"/>'
    if(z.both)svg+='<path transform="translate('+x+' '+y+') rotate('+(angle+180)+')" d="M0 0L-9 -5V5Z" fill="'+color+'"/>'
    labels+='<g transform="translate('+mx+' '+my+')"><title>'+esc(a.name+(z.both?' ↔ ':' → ')+b.name)+' · '+z.total+'</title><rect x="-14" y="-11" width="28" height="22" rx="8" fill="#132941" stroke="#35526b"/><text text-anchor="middle" y="5" font-size="14" fill="'+color+'">'+z.total+'</text></g>'
  }
  svg+=labels
  for(let g of bundles){
    let c=g.index%2?lav:cyan,count=g.members.length
    let name=g.name.length>21?g.name.slice(0,20)+'…':g.name
    svg+='<g tabindex="0" role="button" aria-label="Открыть '+esc(g.name)+'" class="cluster" data-group="'+g.index+'" transform="translate('+g.x+' '+g.y+')"><rect class="frame" width="'+w+'" height="'+h+'" rx="15" fill="#102037" stroke="#2b435e" stroke-width="1.6"/><rect x="0" y="20" width="4" height="'+(h-40)+'" rx="2" fill="'+c+'"/><text x="17" y="30" fill="#eff6ff" font-weight="600" font-size="19" '+(name.length>14?'textLength="157" lengthAdjust="spacingAndGlyphs"':'')+'>'+esc(name)+'</text><text x="17" y="53" font-size="14" fill="#b0c6dc">Узлы '+count+'  ·  Связи '+g.inner+'</text><text x="'+(w-24)+'" y="32" fill="'+c+'" font-size="24">›</text>'
    let unique=[...new Set(g.members.map(n=>n.type))].slice(0,5)
    unique.forEach((t,i)=>{svg+='<g transform="translate('+((narrow?31:193)+i*(narrow?38:34))+' '+(narrow?76:44)+') scale(.175)">'+icons[t]+'</g>'})
    svg+='</g>'
  }
  area.innerHTML='<svg style="min-height:'+Math.min(H,rows*(narrow?107:82))+'px" viewBox="0 0 '+W+' '+H+'" xmlns="http://www.w3.org/2000/svg">'+svg+'</svg>'
  $('scaleName').textContent='Группы · '+bundles.length
  $('hint').textContent=sceneHint()
  area.classList.toggle('paused',paused)
}
$('clusters').onclick=e=>{const g=e.target.closest('.cluster');if(g)openGroup(+g.dataset.group)}
$('clusters').onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();$('clusters').onclick(e)}}
$('clusters').onwheel=e=>{
  if(e.deltaY>=0||e.ctrlKey)return
  let el=e.target.closest('.cluster')
  if(!el)return
  if($('clusters').scrollTop>0)return
  e.preventDefault();openGroup(+el.dataset.group)
}

function buildMini({nodes,edges}){
  let xs=nodes.map(n=>n.x),ys=nodes.map(n=>n.y)
  const l=Math.min(...xs)-138,t=Math.min(...ys)-128,r=Math.max(...xs)+138,b=Math.max(...ys)+150
  if(!nodes.length){$('locator').hidden=true;return}
  const width=Math.max(r-l,(b-t)*1.55,660),height=width/1.55
  miniBounds={x:(l+r-width)/2,y:(t+b-height)/2,w:width,h:height}
  const radar=$('radar'),u=width/174
  radar.setAttribute('viewBox',[miniBounds.x,miniBounds.y,width,height].join(' '))
  let dot=nodes.length>40?3.5:6,links=''
  for(let e of edges)links+='M'+node(e.a).x+' '+node(e.a).y+' L'+node(e.b).x+' '+node(e.b).y
  radar.innerHTML='<path d="'+links+'" stroke="#456081" opacity=".58" stroke-width="'+u+'"/>'+nodes.map(n=>'<circle cx="'+n.x+'" cy="'+n.y+'" r="'+u*(n.id===selected||n.id===focusId?dot:dot*.55)+'" fill="'+colors[n.type]+'" stroke="'+(n.id===selected?white:'none')+'" stroke-width="'+u+'"/>').join('')+'<rect id="miniFrame" fill="#38edbe" fill-opacity=".08" stroke="#52f5cb" stroke-width="'+(2*u)+'" rx="'+(3*u)+'"/>'
  syncMini()
}
function syncMini(){
  let f=$('miniFrame'),b=miniBounds
  if(!b||!f||summaryMode||$('radar').hidden)return
  let scale=Math.min(map.clientWidth/1240,map.clientHeight/570)*zoom
  let dx=map.clientWidth/(2*scale),dy=map.clientHeight/(2*scale)
  let x=Math.max(b.x,cx-dx),y=Math.max(b.y,cy-dy)
  f.setAttribute('x',x);f.setAttribute('y',y)
  f.setAttribute('width',Math.max(0,Math.min(cx+dx,b.x+b.w)-x))
  f.setAttribute('height',Math.max(0,Math.min(cy+dy,b.y+b.h)-y))
}
function radarPoint(e){return new DOMPoint(e.clientX,e.clientY).matrixTransform($('radar').getScreenCTM().inverse())}
function panRadar(e){
  if(!miniDrag)return
  let p=radarPoint(e),b=miniBounds
  autoFit=false
  cx=Math.min(b.x+b.w,Math.max(b.x,p.x+miniDrag.x))
  cy=Math.min(b.y+b.h,Math.max(b.y,p.y+miniDrag.y))
  viewport()
}
$('radar').onpointerdown=e=>{
  if(e.button||gesture||drag||running)return
  let p=radarPoint(e),inside=e.target.id==='miniFrame'&&!autoFit
  miniDrag=inside?{x:cx-p.x,y:cy-p.y}:{x:0,y:0}
  $('radar').setPointerCapture(e.pointerId)
  if(autoFit)zoom=Math.max(zoom,1)
  panRadar(e)
}
$('radar').onpointermove=panRadar
$('radar').onlostpointercapture=()=>miniDrag=null
$('radar').onkeydown=e=>{
  let d=['ArrowRight','ArrowDown','ArrowLeft','ArrowUp'].indexOf(e.key)
  if(d<0)return
  e.preventDefault();autoFit=false;cx+=dirs[d][0]*120/zoom;cy+=dirs[d][1]*120/zoom;viewport()
}
$('miniToggle').onclick=()=>{
  const svg=$('radar');svg.hidden=!svg.hasAttribute('hidden');svg.toggleAttribute('hidden',svg.hidden)
  $('miniToggle').setAttribute('aria-expanded',!svg.hidden)
  $('miniToggle').lastElementChild.textContent=svg.hidden?'＋':'−';syncMini()
}
const protocols=['HTTP','HTTPS','TCP','UDP','SSH','DNS','LDAP','LDAPS','SMB','SMTP','RDP','ICMP']
const actions=['Проверка','Доставка','Отправка','Получение','Чтение','Запись','Синхронизация','Репликация','Резервное копирование','Авторизация','Уведомление']
const labelFields=['port','purpose']
const linkKind=e=>e.action||e.protocol||e.label||''
function kindOptions(e){
  const value=linkKind(e)
  const custom=value&&!protocols.includes(value)&&!actions.includes(value)
  const group=(title,values)=>'<optgroup label="'+title+'">'+values.map(v=>'<option '+(value===v?'selected':'')+'>'+v+'</option>').join('')+'</optgroup>'
  return '<option value="">Не указано</option>'+group('Протоколы',protocols)+group('Действия',actions)+'<option value="custom" '+(custom?'selected':'')+'>Свой вариант…</option>'
}
function readKind(){
  return $('protocol').value==='custom'?$('customKind').value.trim():$('protocol').value
}
const arrow=e=>e.bidirectional?' ↔ ':' → '
const purposeOf=e=>e.purpose||(e.bidirectional?'Запрос ↔ Ответ':'')
function linkText(e){
  return [linkKind(e),e.port,purposeOf(e)].filter(Boolean).join(' · ')
}
function edgeDirty(e){
  return ($('direction').value==='both')!==!!e.bidirectional||+$('verb').value!==e.v||readKind()!==linkKind(e)||labelFields.some(key=>$(key).value!==String(e[key]??''))
}
function applyEdge(e,reverse){
  const next={...e,v:Number($('verb').value)}
  if($('direction').value==='both')next.bidirectional=true
  else delete next.bidirectional
  const kind=readKind()
  if($('protocol').value==='custom'&&!kind){
    $('customKind').focus()
    return message('Введите свой вариант или выберите «Не указано»')
  }
  if(kind!==linkKind(e)){
    delete next.protocol
    delete next.action
    delete next.label
    if(protocols.includes(kind))next.protocol=kind
    else if(actions.includes(kind))next.action=kind
    else if(kind)next.label=kind
  }
  for(const key of labelFields){
    const value=$(key).value.trim()
    if(value)next[key]=value
    else delete next[key]
  }
  if(next.port){
    if(!/^\d{1,5}$/.test(next.port)||Number(next.port)<1||Number(next.port)>65535){
      $('port').setCustomValidity('Введите номер порта от 1 до 65535')
      $('port').reportValidity()
      return
    }
    next.port=Number(next.port)
  }
  if(!linkText(next))delete next.labelPosition
  if(reverse){
    if(next.labelPosition!=null)next.labelPosition=1-next.labelPosition
    ;[next.a,next.b]=[e.b,e.a]
    ;[next.fromSide,next.toSide]=[e.toSide,e.fromSide]
    if(e.bends)next.bends=[...e.bends].reverse()
  }
  if((reverse||e.v!==next.v)&&data.edges.some(t=>t!==e&&t.a===next.a&&t.b===next.b&&t.v===next.v))return message('Такая связь уже есть')
  if(!reverse&&!edgeDirty(e))return
  record()
  next.edited=true
  data.edges=data.edges.map(t=>t===e?next:t)
  show()
  message('Связь обновлена')
}
const labelMeasure=document.createElement('canvas').getContext('2d')
labelMeasure.font='600 12px "Segoe UI",sans-serif'
function shortLabel(text,limit){
  if(labelMeasure.measureText(text).width<=limit)return text
  const chars=Array.from(text)
  while(chars.length&&labelMeasure.measureText(chars.join('')+'…').width>limit)chars.pop()
  return chars.join('')+'…'
}
let labelScene=null
function labelRuns(points){
  let total=0
  const runs=points.slice(1).map((b,i)=>{
    const a=points[i],length=Math.hypot(a[0]-b[0],a[1]-b[1])
    const start=total
    total+=length
    return {a,b,length,start,horizontal:a[1]===b[1]}
  })
  return {runs,total}
}
function beginLabel(e,id){
  if(pending())return
  const route=labelRuns(labelScene.routes.get(id))
  const anchor=labelScene.anchors.get(id)
  gesture={label:true,id,route,anchor,start:point(e),x:e.clientX,y:e.clientY,hint:$('hint').textContent}
  map.setPointerCapture(e.pointerId)
}
function previewLabel(e,g){
  if(!g.moved&&Math.hypot(e.clientX-g.x,e.clientY-g.y)<4)return
  g.moved=true
  map.classList.add('labelDrag')
  const p=point(e)
  const x=g.anchor.x+p.x-g.start.x,y=g.anchor.y+p.y-g.start.y
  let best=Infinity
  for(const {a,b,length,start} of g.route.runs){
    const dx=b[0]-a[0],dy=b[1]-a[1]
    const t=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/(length*length)))
    const distance=Math.hypot(x-a[0]-t*dx,y-a[1]-t*dy)
    if(distance>=best)continue
    best=distance
    g.position=(start+t*length)/g.route.total
  }
  labelScene.unit=null
  placeLabels(map.getScreenCTM().a)
  $('hint').textContent='Отпустите для закрепления подписи · Esc — отмена'
}
function finishLabel(g,commit){
  map.classList.remove('labelDrag')
  $('hint').textContent=g.hint
  if(!g.moved){
    if(commit)edit(g.id)
    return
  }
  const link=wire(g.id)
  if(commit&&link.labelPosition!==g.position){
    record()
    link.labelPosition=g.position
    $('undo').disabled=false
    $('redo').disabled=true
    if(mode==='edge'&&edge===g.id)$('resetLabel').hidden=false
  }
  draw()
}
function placeLabels(unit){
  if(!labelScene||summaryMode||unit<=0||labelScene.unit===unit)return
  const {graph,routes}=labelScene
  labelScene.unit=unit
  const layer=$('linkLabels')
  if(!layer)return
  labelScene.anchors=new Map()
  const dragging=gesture?.label&&gesture.moved?gesture.id:null
  const occupied=graph.nodes.map(n=>[n.x-half(n),n.y-64,n.x+half(n),n.y+92])
  for(const {header:h} of areaView)occupied.push([h.x,h.y,h.x+h.w,h.y+32])
  const result=[]
  const priority=e=>e.id===dragging?3:e.labelPosition!=null?2:e.id===edge?1:0
  const links=graph.edges.filter(e=>linkText(e)&&routes.get(e.id)).sort((a,b)=>priority(b)-priority(a))
  for(const e of links){
    const active=e.id===edge
    if(unit<.48&&!active)continue
    const points=routes.get(e.id)
    const {runs,total}=labelRuns(points)
    const position=e.id===dragging?gesture.position:e.labelPosition
    const distance=position*total
    const pinned=position!=null&&runs.find(r=>r.start+r.length>=distance)
    runs.sort((a,b)=>b.length-a.length)
    const main=[linkKind(e),e.port].filter(Boolean).join(' · ')
    let choice=null
    search:for(const limit of [active?190:145,104,78,56,36]){
      const lines=main?[shortLabel(main,limit)]:[]
      if(purposeOf(e)){
        const words=purposeOf(e).split(/\s+/)
        let first=words.shift()
        while(words.length&&labelMeasure.measureText(first+' '+words[0]).width<=limit)first+=' '+words.shift()
        lines.push(shortLabel(first,limit))
        if(words.length&&limit>=56)lines.push(shortLabel(words.join(' '),limit))
      }
      const width=Math.ceil(Math.max(...lines.map(s=>labelMeasure.measureText(s).width)))+14
      const height=lines.length*15+7
      const w=width/unit,h=height/unit
      for(const run of pinned?[pinned]:runs){
        const {a,b,horizontal}=run
        const ratios=pinned?[(distance-run.start)/run.length]:[.5,.32,.68]
        for(const ratio of ratios){
          const x=a[0]+(b[0]-a[0])*ratio,y=a[1]+(b[1]-a[1])*ratio
          let closest=Infinity
          for(const side of [-1,1]){
            const dx=horizontal?0:side*(w/2+10/unit),dy=horizontal?side*(h/2+10/unit):0
            const l=x+dx-w/2,t=y+dy-h/2,r=l+w,bottom=t+h
            const blocked=[]
            for(const box of occupied){
              if(horizontal&&t<box[3]&&bottom>box[1])blocked.push([box[0]-r,box[2]-l])
              if(!horizontal&&l<box[2]&&r>box[0])blocked.push([box[1]-bottom,box[3]-t])
            }
            // Slide only as far as the nearest clear boundary, keeping the anchor on the route.
            const shifts=pinned?[0,...blocked.flat()]:[0]
            for(const shift of shifts){
              if(Math.abs(shift)>=closest||Math.abs(shift)*unit>84)continue
              if(blocked.some(([lo,hi])=>shift>lo&&shift<hi))continue
              closest=Math.abs(shift)
              choice={x,y,dx:dx+(horizontal?shift:0),dy:dy+(horizontal?0:shift),lines,width,height}
            }
            if(closest<Infinity)break
          }
          if(choice){
            const l=x+choice.dx-w/2,t=y+choice.dy-h/2
            occupied.push([l-4/unit,t-3/unit,l+w+4/unit,t+h+3/unit])
            break search
          }
        }
      }
    }
    if(!choice&&e.bidirectional&&!pinned){
      const {a,b,horizontal}=runs[0]
      const x=(a[0]+b[0])/2,y=(a[1]+b[1])/2
      const text=shortLabel(main||purposeOf(e),142)
      const width=Math.ceil(labelMeasure.measureText(text).width)+14
      for(const side of [-1,1]){
        const dx=horizontal?0:side*(92+width/(2*unit))
        const dy=horizontal?side*((side<0?68:96)+11/unit):0
        const l=x+dx-width/(2*unit),t=y+dy-11/unit,r=l+width/unit,bottom=t+22/unit
        if(occupied.some(box=>l<box[2]&&r>box[0]&&t<box[3]&&bottom>box[1]))continue
        choice={x,y,dx,dy,lines:[text],width,height:22}
        occupied.push([l,t,r,bottom])
        break
      }
    }
    if(!choice&&pinned){
      const {a,b,horizontal,start,length}=pinned
      const t=(distance-start)/length
      const text=shortLabel(main||purposeOf(e),104)
      const width=Math.ceil(labelMeasure.measureText(text).width)+14
      choice={x:a[0]+(b[0]-a[0])*t,y:a[1]+(b[1]-a[1])*t,dx:horizontal?0:(width/2+10)/unit,dy:horizontal?-22/unit:0,lines:[text],width,height:22}
    }
    if(!choice)continue
    const {x,y,dx,dy,lines,width,height}=choice
    labelScene.anchors.set(e.id,{x,y})
    const text=lines.map((s,i)=>'<text y="'+(4+(i-(lines.length-1)/2)*15)+'">'+esc(s)+'</text>').join('')
    const title=esc(node(e.a).name+arrow(e)+node(e.b).name+' · '+linkText(e))
    result.push('<g class="wireLabel'+(active?' current':'')+'" data-e="'+e.id+'" transform="translate('+x+' '+y+') scale('+(1/unit)+')"><title>'+title+'</title><path d="M0 0L'+dx*unit+' '+dy*unit+'"/><g transform="translate('+dx*unit+' '+dy*unit+')"><rect x="'+(-width/2)+'" y="'+(-height/2)+'" width="'+width+'" height="'+height+'" rx="6"/>'+text+'</g></g>')
  }
  layer.innerHTML=result.join('')
  if(dragging!=null)layer.querySelector('[data-e="'+dragging+'"]')?.classList.add('dragging')
}
function level(){
  if(summaryMode)return
  const unit=Math.min(map.clientWidth/1240,map.clientHeight/570)*zoom
  map.classList.toggle('details',unit>=1.02)
  placeLabels(unit)
  $('scaleName').textContent=unit>=1.02?'Свойства':unit<.48?'Обзор сети':'Оборудование'
  syncMini()
}

// Only the active view uses the flat representation required by the renderer.
function sharedFields({id,name,type,note}){return {id,name,note,type}}
function placement({id,x,y,group,pinned}){return {objectId:id,x,y,group,pinned}}
let project=initialProject
const currentView=()=>project.views.find(v=>v.id===project.activeView)
function catalog(){
  const byId=new Map(project.objects.map(n=>[n.id,n]))
  for(const n of data.nodes)byId.set(n.id,sharedFields(n))
  return [...byId.values()]
}
function viewsOf(id){
  return project.views.filter(v=>v===currentView()?!!node(id):v.placements.some(p=>p.objectId===id))
}
function storeView(){
  project.objects=catalog()
  // Propagate relation details, leaving the route and label position local.
  const shared=new Map(data.edges.filter(e=>e.key!=null&&e.edited).map(e=>[e.key,e]))
  for(const view of project.views)if(view!==currentView())for(const other of view.edges){
    const e=shared.get(other.key)
    if(!e||e.a!==other.a||e.b!==other.b)continue
    for(const field of ['v','protocol','action','label','purpose','port','bidirectional'])other[field]=e[field]
  }
  Object.assign(currentView(),{placements:data.nodes.map(placement),edges:data.edges,areas:areas()})
}
function refreshViews(){
  $('viewSelect').innerHTML=project.views.map(v=>'<option value="'+v.id+'">'+esc(v.name)+'</option>').join('')
  $('viewSelect').value=project.activeView
}
function loadView(id,switching=true){
  project.activeView=id
  const view=currentView(),objects=new Map(project.objects.map(n=>[n.id,n]))
  const nodes=view.placements.map(({objectId,...position})=>({...objects.get(objectId),...position}))
  data={nodes,edges:view.edges,areas:view.areas}
  large=nodes.length>40
  if(switching){
    trail=[]
    groupName=focusId=null
    summaryMode=large&&new Set(nodes.map(groupOf)).size>1
    focusDepth=1
  }
  if(!nodes.length)summaryMode=false
  refreshViews()
  clearSelection()
  fit()
}
refreshViews()
$('viewSelect').onchange=e=>{
  if(changing()){e.target.value=project.activeView;return}
  storeView()
  command('view',{value:Number(e.target.value)})
}
$('newView').onclick=()=>{
  if(changing())return
  $('viewForm').reset()
  $('viewError').textContent=''
  $('viewDialog').showModal()
}
$('cancelView').onclick=()=>$('viewDialog').close()
$('viewForm').onsubmit=e=>{
  e.preventDefault()
  const name=$('viewName').value.trim()
  if(!name||project.views.some(v=>v.name.toLowerCase()===name.toLowerCase())){
    $('viewError').textContent='Введите уникальное название схемы'
    return
  }
  $('viewDialog').close()
  record()
  const id=next(project.views)
  project.views.push({id,name,placements:[],edges:[],areas:[]})
  loadView(id)
}
function viewport(){
  map.setAttribute('viewBox',[cx-620/zoom,cy-285/zoom,1240/zoom,570/zoom].join(' '))
  $('zoom').textContent=Math.round(zoom*100)+'%'
  const unit=Math.min(map.clientWidth/1240,map.clientHeight/570)*zoom
  map.classList.toggle('overview',unit<.48&&large);level()
  map.style.setProperty('--pin',Math.min(2.55,Math.max(.7,1/Math.max(.01,unit))))
  if(mode==='edge'&&editingPoints&&$('edgeHandles')&&!gesture){
    for(const grip of $('edgeHandles').querySelectorAll('[data-grip]')){
      const index=Number(grip.dataset.grip)
      if(!Number.isInteger(index))continue
      const a=editingPoints[index],b=editingPoints[index+1]
      grip.style.display=Math.hypot(a[0]-b[0],a[1]-b[1])*unit<24?'none':''
    }
  }
}
let hover=null
function inspectArea(view){
  map.classList.toggle('inspectArea',!!view)
  for(const el of map.querySelectorAll('.node')){
    const yes=view?.a.members.includes(+el.dataset.n)??false
    el.classList.toggle('member',yes)
    if(yes)el.style.setProperty('--area',view.a.color)
  }
  for(const el of map.querySelectorAll('[data-frame],[data-area]')){
    const area=areaById(Number(el.dataset.frame??el.dataset.area))
    el.classList.toggle('inspect',!!view&&area.members.every(id=>view.a.members.includes(id)))
  }
}
map.addEventListener('pointerover',e=>{
  if(drag||gesture)return
  const head=e.target.closest('.areaHead')
  if(head||map.classList.contains('inspectArea'))inspectArea(head&&areaView.find(v=>v.a.id===+head.dataset.area))
})
map.addEventListener('pointerleave',()=>inspectArea(null))
function highlight(id){
  if(hover===id)return
  hover=id
  if(large&&mode==='map'&&!running)$('hint').textContent=id==null?sceneHint():node(id).name+' · '+node(id).note+' · Связи: '+data.edges.filter(e=>e.a===id||e.b===id).length
  map.classList.toggle('tracing',id!=null)
  const ids=new Set([id])
  for(const label of map.querySelectorAll('.wireLabel')){
    const link=wire(+label.dataset.e)
    label.classList.toggle('near',link.a===id||link.b===id)
  }
  for(const g of map.querySelectorAll('.edge')){
    const yes=+g.dataset.a===id||+g.dataset.b===id
    g.classList.toggle('near',yes)
    if(yes){ids.add(+g.dataset.a);ids.add(+g.dataset.b)}
  }
  for(const g of map.querySelectorAll('.node'))g.classList.toggle('near',ids.has(+g.dataset.n))
}
map.addEventListener('pointerover',e=>{
  if(!large||gesture||drag||running||mode==='multi')return
  let g=e.target.closest('.node')
  highlight(g?+g.dataset.n:null)
})
map.addEventListener('pointerleave',()=>highlight(null))
function focusNode(id){if(pending())return;reveal(id);
  let n=node(id)
  if(large&&n){autoFit=false;cx=n.x;cy=n.y;zoom=Math.max(zoom,1.35)}
  pick(id)
}
function selectionIds(){
  if(mode==='multi')return new Set(marked)
  return new Set(mode==='node'?[selected]:[])
}
function paintSelection(ids){
  for(const el of map.querySelectorAll('.areaHead')){
    el.classList.toggle('marked',areaById(+el.dataset.area).members.every(id=>ids.has(id)))
  }
  for(const el of map.querySelectorAll('.node')){
    const yes=ids.has(Number(el.dataset.n))
    el.classList.toggle('marked',yes)
    el.setAttribute('aria-pressed',String(yes))
  }
}
function selectNodes(ids){
  marked=new Set(ids)
  if(!marked.size)return clearSelection()
  if(marked.size===1)return choose([...marked][0])
  selected=edge=source=null
  mode='multi'
  show()
}
function toggleNode(id){
  const ids=selectionIds()
  if(ids.has(id))ids.delete(id)
  else ids.add(id)
  selectNodes(ids)
}
function boxSelection(d,p){
  const left=Math.min(d.start.x,p.x),top=Math.min(d.start.y,p.y)
  const width=Math.abs(p.x-d.start.x),height=Math.abs(p.y-d.start.y)
  d.ids=new Set(d.base)
  const inside=n=>n.x>=left&&n.x<=left+width&&n.y>=top&&n.y<=top+height
  for(const n of data.nodes){
    if(visibleIds.has(n.id)&&!foldedMembers.has(n.id)&&inside(n))d.ids.add(n.id)
  }
  for(const view of areaView){
    if(view.collapsed&&inside(view.anchor))for(const id of view.a.members)d.ids.add(id)
  }
  paintSelection(d.ids)
  $('ghost').innerHTML='<rect class="marquee" x="'+left+'" y="'+top+'" width="'+width+'" height="'+height+'"/>'
}
function snapshotFragment(ids){
  const nodes=data.nodes.filter(n=>ids.has(n.id))
  const edges=data.edges.filter(e=>ids.has(e.a)&&ids.has(e.b))
  return structuredClone({nodes,edges})
}
function makeCopies(part){
  const names=new Set(catalog().map(n=>n.name.toLowerCase()))
  const ids=new Map()
  let nodeId=next(catalog()),edgeId=next(data.edges)
  const nodes=part.nodes.map(n=>{
    const digits=n.name.match(/\d+$/)?.[0]||''
    const prefix=digits?n.name.slice(0,-digits.length):n.name+'-'
    let index=BigInt(digits||0),name
    do{
      const suffix=String(++index).padStart(digits.length||2,'0').slice(-60)
      name=prefix.slice(0,60-suffix.length)+suffix
    }while(names.has(name.toLowerCase()))
    names.add(name.toLowerCase())
    ids.set(n.id,nodeId++)
    const copy={...n,id:ids.get(n.id),name,group:groupName||n.group}
    delete copy.pinned
    return copy
  })
  const edges=part.edges.map(e=>({...e,key:undefined,token:undefined,id:edgeId++,a:ids.get(e.a),b:ids.get(e.b)}))
  return {nodes,edges}
}
function freeAt(items,others,dx,dy){
  return !items.some(n=>others.some(b=>Math.abs(n.y+dy-b.y)<180&&Math.abs(n.x+dx-b.x)<half(n)+half(b)+20))
}
// Rank a directed graph by layers. Parallel links count once. For a cycle,
// start with the least constrained vertex and retain all links in the model.
function flowLayers(items,edges,vertical){
  const axis=vertical?'y':'x',cross=vertical?'x':'y'
  const vertices=new Map(items.map(n=>[n.id,{n,parents:new Set(),children:new Set(),rank:0}]))
  const internal=edges.filter(e=>vertices.has(e.a)&&vertices.has(e.b)&&e.a!==e.b)
  // Preserve parallel chains if they already cover the selection. Cross-links
  // still get routed, but do not add a new layer to every downstream branch.
  function lanes(along,across){
    const rows=new Set(),covered=new Set()
    const links=internal.filter(e=>{
      const a=vertices.get(e.a).n,b=vertices.get(e.b).n
      if(a[along]>=b[along]||a[across]!==b[across])return false
      covered.add(a.id);covered.add(b.id);rows.add(a[across])
      return true
    })
    return rows.size>=2&&covered.size===items.length?links:null
  }
  const horizontalLanes=lanes('x','y'),verticalLanes=lanes('y','x')
  const backbone=(horizontalLanes?.length||0)>=(verticalLanes?.length||0)?horizontalLanes:verticalLanes
  const laneOrder=backbone===verticalLanes&&backbone?'x':'y'
  for(const e of backbone||internal){
    const from=vertices.get(e.a),to=vertices.get(e.b)
    from.children.add(to)
    to.parents.add(from)
  }
  const isolated=[],remaining=new Set()
  for(const vertex of vertices.values()){
    vertex.degree=vertex.parents.size
    if(!vertex.degree&&!vertex.children.size)isolated.push(vertex.n)
    else remaining.add(vertex)
  }
  const layers=[]
  while(remaining.size){
    const level=[...remaining].filter(v=>!v.degree)
    if(!level.length){
      const sorted=[...remaining].sort((a,b)=>a.degree-b.degree||a.n[axis]-b.n[axis]||a.n.id-b.n.id)
      level.push(sorted[0])
    }
    const order=backbone?laneOrder:cross
    level.sort((a,b)=>a.n[order]-b.n[order]||a.n.id-b.n.id)
    for(const vertex of level){
      remaining.delete(vertex)
      for(const child of vertex.children)child.degree--
    }
    layers.push(level)
  }
  // Alternate passes to keep branches close to their neighbours.
  function reorder(levels,field){
    const position=new Map()
    for(const level of levels){
      for(const v of level){
        const neighbors=[...v[field]].filter(other=>position.has(other))
        if(neighbors.length)v.rank=neighbors.reduce((sum,n)=>sum+position.get(n),0)/neighbors.length
      }
      level.sort((a,b)=>a.rank-b.rank)
      level.forEach((v,i)=>position.set(v,i-(level.length-1)/2))
    }
  }
  for(let i=0;!backbone&&i<2;i++){
    reorder(layers,'parents')
    reorder([...layers].reverse(),'children')
  }
  return {layers,isolated}
}
function placementPlan(items,edges,operation,spacing){
  const [stepX,stepY]={compact:[248,202],regular:[310,244],wide:[390,304]}[spacing]
  const result=new Map()
  const xs=items.map(n=>n.x),ys=items.map(n=>n.y)
  const minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys)
  const midX=(minX+maxX)/2,midY=(minY+maxY)/2
  function put(n,x,y){result.set(n.id,{...n,x:Math.round(x),y:Math.round(y)})}
  function grid(nodes,startY){
    const cols=Math.ceil(Math.sqrt(nodes.length*1.35))
    const rows=Math.ceil(nodes.length/cols)
    const top=startY??midY-(rows-1)*stepY/2
    const sorted=[...nodes].sort((a,b)=>a.y-b.y||a.x-b.x||a.id-b.id)
    for(let i=0;i<sorted.length;i+=cols){
      const row=sorted.slice(i,i+cols).sort((a,b)=>a.x-b.x||a.id-b.id)
      row.forEach((n,j)=>put(n,midX+(j-(row.length-1)/2)*stepX,top+i/cols*stepY))
    }
  }
  if(operation==='grid')grid(items)
  else if(operation==='flowX'||operation==='flowY'){
    const vertical=operation==='flowY'
    const {layers,isolated}=flowLayers(items,edges,vertical)
    layers.forEach((level,i)=>level.forEach(({n},j)=>{
      const along=i-(layers.length-1)/2,across=j-(level.length-1)/2
      put(n,midX+(vertical?across:along)*stepX,midY+(vertical?along:across)*stepY)
    }))
    if(isolated.length){
      grid(isolated,layers.length?Math.max(...[...result.values()].map(n=>n.y))+stepY:undefined)
      const ys=[...result.values()].map(n=>n.y)
      const shift=Math.round(midY-(Math.max(...ys)+Math.min(...ys))/2)
      for(const n of result.values())n.y+=shift
    }
  }else{
    const horizontal=['row','top','bottom','spaceX'].includes(operation)
    const distribute=operation==='spaceX'||operation==='spaceY'
    const axis=horizontal?'x':'y',cross=horizontal?'y':'x'
    const order=[...items].sort((a,b)=>a[axis]-b[axis]||a[cross]-b[cross]||a.id-b.id)
    const fixed={top:minY,bottom:maxY,row:midY,left:minX,right:maxX,column:midX}[operation]
    const first=order[0][axis],last=order.at(-1)[axis]
    const minimum=horizontal?Math.max(...items.map(n=>half(n)))*2+32:192
    const step=Math.max((last-first)/(order.length-1),minimum)
    const spread=distribute||order.some((n,i)=>i&&n[axis]-order[i-1][axis]<minimum)
    order.forEach((n,i)=>{
      const along=spread?(first+last)/2+(i-(order.length-1)/2)*step:n[axis]
      const across=distribute?n[cross]:fixed
      put(n,horizontal?along:across,horizontal?across:along)
    })
  }
  return result
}
// Test translations against all other placements, including those outside the filter.
function clearPlacement(plan,others){
  if(!others.length)return
  const boxes=[]
  for(const n of plan.values())for(const other of others){
    const gap=half(n)+half(other)+24
    const x=other.x-n.x,y=other.y-n.y
    boxes.push({left:x-gap,right:x+gap,top:y-184,bottom:y+184})
  }
  const ys=[...new Set([0,...boxes.flatMap(b=>[b.top,b.bottom])])].sort((a,b)=>Math.abs(a)-Math.abs(b))
  let best=Infinity,dx=0,dy=0
  for(const y of ys){
    if(y*y>=best)break
    const spans=boxes.filter(b=>b.top<y&&y<b.bottom).sort((a,b)=>a.left-b.left)
    let x=0
    for(let i=0;i<spans.length;i++){
      const left=spans[i].left
      let right=spans[i].right
      while(i+1<spans.length&&spans[i+1].left<right)right=Math.max(right,spans[++i].right)
      if(left<0&&right>0){x=-left<right?left:right;break}
    }
    if(x*x+y*y<best){best=x*x+y*y;dx=x;dy=y}
  }
  for(const n of plan.values()){n.x+=dx;n.y+=dy}
}
const pinIcon='<circle r="12"/><path transform="rotate(35)" d="M-5-7H5V-5H4V0L6 2V3H1L0 9L-1 3H-6V2L-4 0V-5H-5Z"/>'
function pinMarker(n){
  const label=n.pinned?'Открепить объект':'Закрепить при расстановке'
  return '<g class="placementPin'+(n.pinned?' fixed':'')+'" transform="translate(53 -49)"><title>'+label+'</title><g style="transform:scale(var(--pin,1))">'+pinIcon+'</g></g>'
}
function setPinned(selection,pinned){
  const ids=new Set(selection)
  if(changing()||arrangement)return
  record()
  for(const id of ids){
    if(pinned)node(id).pinned=true
    else delete node(id).pinned
  }
  show()
  message(pinned?'Закреплено на этой схеме — '+ids.size:'Снято закреплений — '+ids.size)
}
// Anchor the proposed layout to the fixed nodes, then resolve collisions
// locally so one misplaced neighbour does not shift the entire graph.
function anchorPlan(plan,pins,others){
  const offset=axis=>{
    const values=pins.map(n=>n[axis]-plan.get(n.id)[axis]).sort((a,b)=>a-b)
    return Math.round((values[Math.floor((values.length-1)/2)]+values[Math.floor(values.length/2)])/2)
  }
  const dx=offset('x'),dy=offset('y')
  for(const n of pins)plan.delete(n.id)
  const occupied=others.concat(pins),blocked=[]
  for(const n of plan.values()){
    n.x+=dx;n.y+=dy
    if(freeAt([n],occupied,0,0))occupied.push(n)
    else blocked.push(n)
  }
  for(const n of blocked){
    clearPlacement(new Map([[n.id,n]]),occupied)
    occupied.push(n)
  }
}
let arrangement=null
const arrangeBar=$('arrangeBar')
function openArrange(area=null){
  if(changing()||arrangement||mode==='link'||mode==='add')return
  const scopes=new Map()
  const ids=selectionIds()
  if(area)scopes.set('Область «'+area.name+'»',new Set(area.members))
  else if(ids.size>=2)scopes.set('Выделение',ids)
  const visible=new Set(visibleIds)
  if(visible.size>=2&&(!scopes.size||visible.size!==[...scopes.values()][0].size)){
    scopes.set(groupName?'Группа «'+groupName+'»':focusId!=null?'Показанные объекты':'Вся схема',visible)
  }
  if(!scopes.size)return message('Нужно хотя бы два объекта')
  arrangement={original:data,view:{cx,cy,zoom,autoFit,summaryMode},scopes:[...scopes.values()],
    focus:document.activeElement,hint:$('hint').textContent}
  $('arrangeScope').replaceChildren(...[...scopes].map(([name,set],i)=>new Option(name+' · '+set.size,String(i))))
  $('arrangeScope').disabled=scopes.size===1
  $('arrangeMode').value='flowX'
  $('density').value='regular'
  $('notice').textContent=''
  highlight(null)
  $('hint').textContent='Предпросмотр · Esc — отменить расстановку'
  for(const el of document.querySelectorAll('header,aside,#stage,footer'))el.inert=true
  arrangeBar.hidden=false
  summaryMode=false
  $('arrangeMode').focus()
  previewArrangement()
}
function adjustedEdges(original,plan){
  const before=new Map(original.nodes.map(n=>[n.id,n]))
  return original.edges.map(e=>{
    if(!e.bends?.length||(!plan.has(e.a)&&!plan.has(e.b)))return e
    const a=before.get(e.a),b=before.get(e.b)
    const u=plan.get(e.a)||a,v=plan.get(e.b)||b
    // Equal coordinates stay equal so that manual bends remain orthogonal.
    function move(value,axis){
      const span=b[axis]-a[axis]
      const ratio=span?Math.min(1,Math.max(0,(value-a[axis])/span)):.5
      return Math.round(value+(u[axis]-a[axis])*(1-ratio)+(v[axis]-b[axis])*ratio)
    }
    return {...e,bends:e.bends.map(([x,y])=>[move(x,'x'),move(y,'y')])}
  })
}
function previewArrangement(){
  const {original,scopes}=arrangement
  const scope=scopes[Number($('arrangeScope').value)]
  arrangement.scope=scope
  const items=original.nodes.filter(n=>scope.has(n.id))
  const pins=items.filter(n=>n.pinned),movable=items.filter(n=>!n.pinned)
  $('distributeModes').disabled=movable.length<3
  $('alignModes').disabled=movable.length<2
  if(movable.length<3&&$('arrangeMode').value.startsWith('space'))$('arrangeMode').value='row'
  if(movable.length<2&&$('arrangeMode').selectedOptions[0].parentElement===$('alignModes'))$('arrangeMode').value='flowX'
  const operation=$('arrangeMode').value
  const automatic=['flowX','flowY','grid'].includes(operation)
  $('densityField').hidden=!automatic
  const status=$('arrangeStatus')
  if(!movable.length){
    data=original
    status.classList.remove('error')
    status.textContent='Все объекты закреплены. Снимите закрепление для расстановки.'
    $('applyArrange').disabled=true
    fit()
    return
  }
  const plan=placementPlan(automatic?items:movable,original.edges,operation,$('density').value)
  const outside=original.nodes.filter(n=>!scope.has(n.id))
  if(automatic&&pins.length)anchorPlan(plan,pins,outside)
  else clearPlacement(plan,outside.concat(pins))
  const moved=movable.filter(n=>plan.get(n.id).x!==n.x||plan.get(n.id).y!==n.y).length
  const nodes=original.nodes.map(n=>plan.get(n.id)||n)
  const edges=adjustedEdges(original,plan)
  const candidate={...original,nodes,edges}
  const started=performance.now()
  const routes=layout(edges,nodes)
  const elapsed=performance.now()-started
  const failed=edges.some(e=>!routes.get(e.id))
  status.classList.toggle('error',failed)
  status.textContent=failed?'Не удалось проложить все связи. Выберите другую расстановку.':
    moved?'Сменят положение — '+moved+' из '+items.length:'Объекты уже расставлены'
  if(pins.length)status.textContent+=' · Закреплено — '+pins.length
  $('applyArrange').disabled=failed||!moved
  data=failed?original:candidate
  if(!failed){
    cachedKey=JSON.stringify([nodes,edges])
    cachedRoutes=routes
    routeMs=elapsed
  }
  fit()
}
function finishArrange(apply){
  if(!arrangement||apply&&$('applyArrange').disabled)return
  const {original,view,focus,hint}=arrangement
  const candidate=data
  data=original
  arrangement=null
  if(apply){
    record()
    data=candidate
    $('undo').disabled=false
    $('redo').disabled=true
  }else{
    ;({cx,cy,zoom,autoFit,summaryMode}=view)
  }
  arrangeBar.hidden=true
  for(const el of document.querySelectorAll('header,aside,#stage,footer'))el.inert=false
  $('hint').textContent=mode==='map'?sceneHint():hint
  if(autoFit&&!summaryMode)fit()
  else draw()
  if(focus?.isConnected)focus.focus({preventScroll:true})
  if(apply)message('Расстановка применена · Ctrl + Z для отмены')
}
$('arrange').onclick=()=>openArrange()
arrangeBar.onchange=previewArrangement
arrangeBar.onsubmit=e=>{e.preventDefault();finishArrange(true)}
$('cancelArrange').onclick=()=>finishArrange(false)
function commitFragment(part,copy,dx,dy){
  const moved=part.nodes.map(n=>({...n,x:n.x+dx,y:n.y+dy}))
  const changes=new Map(moved.map(n=>[n.id,n]))
  const nodes=copy?[...data.nodes,...moved]:data.nodes.map(n=>changes.get(n.id)||n)
  const edges=(copy?[...data.edges,...part.edges]:data.edges).map(e=>{
    if(!e.bends||!changes.has(e.a)||!changes.has(e.b))return e
    return {...e,bends:e.bends.map(([x,y])=>[x+dx,y+dy])}
  })
  const previous=geometry(data.edges)
  const started=performance.now()
  const routes=layout(edges,nodes)
  const elapsed=performance.now()-started
  if(edges.some(e=>!routes.get(e.id)&&(previous.get(e.id)||!previous.has(e.id)))){
    draw()
    return message('Не удалось проложить связи. Выберите другое место')
  }
  if(copy&&focusId!=null){
    trail.push(mapState())
    focusId=null
  }
  record()
  data={...data,nodes,edges}
  cachedKey=JSON.stringify([nodes,edges])
  cachedRoutes=routes
  routeMs=elapsed
  autoFit=false
  if(copy){
    selectNodes(changes.keys())
    const xs=moved.map(n=>n.x),ys=moved.map(n=>n.y)
    const left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...ys),bottom=Math.max(...ys)
    const unit=map.getScreenCTM().a
    if(Math.max(cx-left,right-cx)+90>map.clientWidth/(2*unit)||Math.max(cy-top,bottom-cy)+100>map.clientHeight/(2*unit)){
      cx=(left+right)/2;cy=(top+bottom)/2
      zoom=Math.min(zoom,Math.min(map.clientWidth/(right-left+220),map.clientHeight/(bottom-top+220))/Math.min(map.clientWidth/1240,map.clientHeight/570))
      viewport()
    }
    message('Создано объектов — '+moved.length+' · Связей — '+part.edges.length)
  }else{
    draw()
    $('undo').disabled=false
    $('redo').disabled=true
  }
}
function pasteFragment(part,center={x:cx,y:cy}){
  const copies=makeCopies(part)
  const xs=copies.nodes.map(n=>n.x),ys=copies.nodes.map(n=>n.y)
  const x=Math.round(center.x-(Math.min(...xs)+Math.max(...xs))/2)
  const y=Math.round(center.y-(Math.min(...ys)+Math.max(...ys))/2)
  // Search outwards from the insertion point, keeping the fragment rigid.
  for(let ring=0;ring<=data.nodes.length+1;ring++){
    for(let i=-ring;i<=ring;i++)for(let j=-ring;j<=ring;j++){
      if(Math.max(Math.abs(i),Math.abs(j))!==ring)continue
      const dx=x+i*240,dy=y+j*200
      if(freeAt(copies.nodes,data.nodes,dx,dy))return commitFragment(copies,true,dx,dy)
    }
  }
  message('Нет места для вставки')
}
function prepareMove(d){
  const ids=selectionIds()
  d.ids=d.area?new Set(d.area.members):ids.has(d.n.id)?ids:new Set([d.n.id])
  d.frames=[]
  if(!d.copy)for(const view of areaView){
    if(!view.a.members.every(id=>d.ids.has(id)))continue
    for(const el of map.querySelectorAll('[data-area="'+view.a.id+'"],[data-frame="'+view.a.id+'"]')){
      d.frames.push({el,transform:el.getAttribute('transform')||''})
    }
  }
  const part=snapshotFragment(d.ids)
  d.part=d.copy?makeCopies(part):part
  d.others=data.nodes.filter(n=>d.copy||!d.ids.has(n.id))
  d.targets=d.others.filter(n=>visibleIds.has(n.id)&&!foldedMembers.has(n.id))
  d.elements=new Map()
  d.lines=[]
  const ghost=$('ghost')
  for(const el of map.querySelectorAll('.edge')){
    const a=Number(el.dataset.a),b=Number(el.dataset.b)
    if(!d.ids.has(a)&&!d.ids.has(b))continue
    if(d.copy&&!(d.ids.has(a)&&d.ids.has(b)))continue
    if(!d.copy)el.style.visibility='hidden'
    d.lines.push([node(a),node(b)])
  }
  ghost.innerHTML='<g id="moveGuides"></g>'
  for(const [index,n] of part.nodes.entries()){
    let el=map.querySelector('[data-n="'+n.id+'"]')
    if(!el)continue
    if(d.copy){
      el=el.cloneNode(true)
      el.removeAttribute('tabindex')
      el.removeAttribute('data-n')
      el.querySelector('.caption').textContent=caption(d.part.nodes[index])
      ghost.append(el)
    }
    el.classList.add('marked')
    d.elements.set(n.id,el)
  }
  map.classList.add('moving')
  map.classList.toggle('copying',d.copy)
}
function movePreview(d,x,y){
  let guides=''
  for(const axis of ['x','y']){
    const value=axis==='x'?x:y
    let best=7*d.unit,offset=value,guide=null
    for(const n of d.part.nodes)for(const other of d.targets){
      const diff=other[axis]-n[axis]-value
      if(Math.abs(diff)>=best)continue
      best=Math.abs(diff)
      offset=value+diff
      guide=other[axis]
    }
    if(axis==='x')d.dx=Math.round(offset)
    else d.dy=Math.round(offset)
    if(guide!=null){
      const box=map.viewBox.baseVal
      const path=axis==='x'?'M'+guide+' '+box.y+'v'+box.height:'M'+box.x+' '+guide+'h'+box.width
      guides+='<path class="guide" d="'+path+'"/>'
    }
  }
  d.valid=freeAt(d.part.nodes,d.others,d.dx,d.dy)
  for(const {el,transform} of d.frames){
    el.setAttribute('transform','translate('+d.dx+' '+d.dy+') '+transform)
    el.classList.toggle('invalid',!d.valid)
  }
  for(const [id,el] of d.elements){
    const n=node(id)
    el.setAttribute('transform','translate('+(n.x+d.dx)+' '+(n.y+d.dy)+')')
    el.classList.toggle('invalid',!d.valid)
  }
  const position=n=>d.ids.has(n.id)?[n.x+d.dx,n.y+d.dy]:[n.x,n.y]
  $('moveGuides').innerHTML=guides+d.lines.map(([a,b])=>'<path stroke="#78babe" stroke-dasharray="9 7" stroke-width="3" d="M'+position(a).join(' ')+'L'+position(b).join(' ')+'"/>').join('')
}
const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve))
async function sample(pan){
  let originX=cx,start=await frame(),last=start,dt=[]
  while(last-start<2300&&!abortTest){
    if(pan){cx=originX+Math.sin((last-start)*Math.PI/1150)*130;viewport()}
    let t=await frame()
    dt.push(t-last);last=t
    if(document.hidden){abortTest=true;message('Для замера оставьте вкладку активной')}
  }
  if(abortTest)return '—'
  dt.sort((a,b)=>a-b)
  return (1000*dt.length/(last-start)).toFixed(1)+' кадр/с · p95 '+dt[Math.ceil(dt.length*.95)-1].toFixed(1)+' мс'
}
async function bench(){
  if(running){abortTest=true;return}
  if(pending()||drag||gesture)return
  running=true;abortTest=false
  highlight(null);const state={cx,cy,zoom,paused,autoFit,summaryMode,groupName,focusId};summaryMode=false;groupName=null;focusId=null,hint=$('hint').textContent
  const label=$('bench'),out=$('report')
  out.hidden=true;label.textContent='Стоп'
  document.body.classList.add('testing')
  const runs=[],routes=[]
  try{
    paused=false;animate();fit()
    $('hint').textContent='1 / 3 · Три полных построения карты'
    await frame();await frame()
    for(let i=0;i<3;i++){
      cachedKey='';let t=performance.now();draw()
      map.getBoundingClientRect()
      runs.push(performance.now()-t);routes.push(routeMs)
      await frame()
    }
    $('hint').textContent='2 / 3 · Движение пакетов'
    const packets=await sample(false)
    $('hint').textContent='3 / 3 · Перемещение карты с анимацией'
    const pan=await sample(true)
    if(!abortTest){
      const median=a=>a.sort((a,b)=>a-b)[1].toFixed(1)
      $('numbers').innerHTML='<b>'+data.nodes.length+' объектов · '+[...cachedRoutes.values()].filter(Boolean).length+' из '+data.edges.length+' маршрутов · Потоки: '+data.edges.filter(e=>e.v===1).length+'</b><br>Маршрутизация · '+median(routes)+' мс<br>Построение с разметкой · '+median(runs)+' мс<br>Анимация · '+packets+'<br>Перемещение · '+pan+'<br><small>Медиана трёх построений. Для кадров — интервалы requestAnimationFrame за 2,3 с на режим.</small>'
      out.hidden=false
    }
  }finally{
    ;({cx,cy,zoom,paused,autoFit,summaryMode,groupName,focusId}=state);animate();const hasReport=!out.hidden;running=false;draw();out.hidden=!hasReport
    $('hint').textContent=hint;label.textContent='Замер';document.body.classList.remove('testing');running=false
  }
}
$('bench').onclick=bench;$('dismiss').onclick=()=>$('report').hidden=true
new ResizeObserver(()=>{if(!running&&!drag&&!gesture){if(!summaryMode){if(autoFit)fit();else viewport()}}}).observe(map)
new ResizeObserver(()=>{if(summaryMode&&!running)drawGroups()}).observe($('stage'))

function fit(){
  if(summaryMode)return draw()
  map.removeAttribute('hidden')
  autoFit=true
  const {nodes}=areaProjection(visibleGraph())
  if(!nodes.length){cx=620;cy=285;zoom=1}
  else{
    const left=Math.min(...nodes.map(n=>n.x-115),...areaView.map(v=>v.left-15))
    const right=Math.max(...nodes.map(n=>n.x+115),...areaView.map(v=>v.right+15))
    const top=Math.min(...nodes.map(n=>n.y-99),...areaView.map(v=>v.top-15))
    const bottom=Math.max(...nodes.map(n=>n.y+117),...areaView.map(v=>v.bottom+15))
    cx=(left+right)/2;cy=(top+bottom)/2
    const w=map.clientWidth,h=map.clientHeight,unit=Math.min(w/1240,h/570)
    zoom=Math.min(1.7,w/(right-left)/unit,h/(bottom-top)/unit)
  }
  draw()
}
function draw(){
labelScene=null
if(!summaryMode)map.removeAttribute('hidden');viewport();hover=null;map.classList.remove('tracing','inspectArea')
$('emptyView').hidden=summaryMode||data.nodes.length>0
$('groups').disabled=!data.nodes.length
$('groupSelect').disabled=!data.nodes.length
$('bench').disabled=!data.nodes.length
document.title='Service Atlas · B15 · '+currentView().name
if(!running)$('report').hidden=true
const full=visibleGraph();layerUI(full);if(summaryMode){map.innerHTML='';drawGroups();return}
const graph=areaProjection(full)
const shapes=areaView.map(areaShape)
let scene=shapes.map(s=>s.frame).join('')
const routes=graph.projected?layout(graph.edges,graph.nodes):geometry(data.edges)
for(let e of [...graph.edges].sort((a,b)=>Number(a.id===edge)-Number(b.id===edge))){
let points=routes.get(e.id)
if(!points)continue
let a=node(e.a),b=node(e.b),[x,y]=points[0],[X,Y]=points.at(-1),q=points.at(-2),angle=Math.atan2(Y-q[1],X-q[0])*180/Math.PI
let d=pathD(points,9)
let col=edge===e.id?'#ffad50':['#799aba',mint,lav][e.v],label=esc(a.name+arrow(e)+b.name+' · '+verbs[e.v]+(linkText(e)?' · '+linkText(e):''))
const startAngle=Math.atan2(y-points[1][1],x-points[1][0])*180/Math.PI
const startMark=e.bidirectional?'<path class="returnArrow" transform="translate('+x+' '+y+') rotate('+startAngle+')" d="M0 0L-11 -6V6Z"/>':'<rect x="'+(x-3.5)+'" y="'+(y-3.5)+'" width="7" height="7"/>'
const reply=e.bidirectional&&e.v===1?'<path class="packet returnPacket" d="'+d+'" fill="none" stroke="'+col+'" stroke-width="5"/>':''
scene+='<g class="edge" data-a="'+e.a+'" data-b="'+e.b+'" data-e="'+e.id+'" role="button" aria-label="'+label+'" tabindex="0" fill="'+col+'"><title>'+label+'</title><path fill="none" stroke="transparent" stroke-width="18" d="'+d+'"/><path fill="none" stroke="#060f20" stroke-width="10" d="'+d+'" pointer-events="none"/><path class="line" fill="none" d="'+d+'" stroke="'+(e.v===1&&edge!==e.id?'#307b77':col)+'" stroke-width="3" '+(e.v===2?'stroke-dasharray="9 6"':'')+'/>'+(e.v===1?'<path class="packet" d="'+d+'" fill="none" stroke="'+col+'" stroke-width="6"/>':'')+reply+startMark+'<path transform="translate('+X+' '+Y+') rotate('+angle+')" d="M0 0L-11 -6V6Z"/></g>'
}
for(let n of graph.nodes){
if(areaView.some(v=>v.collapsed&&v.anchor.id===n.id))continue
let c=colors[n.type],active=n.id===selected||n.id===source
scene+='<g class="node '+(active?'active':'')+(focusId===n.id?' center':'')+'" role="button" tabindex="0" aria-label="'+esc(n.name)+'" data-n="'+n.id+'" transform="translate('+n.x+' '+n.y+')"><title>'+esc(n.name+' · '+types[n.type])+'</title><rect class="rim" x="-64" y="-58" width="128" height="116" rx="14" fill="'+c+'" fill-opacity=".09" stroke="'+c+'" stroke-width="2"/><rect fill="transparent" x="-66" y="-60" width="132" height="152"/><g class="shape"><g transform="scale(.67)">'+icons[n.type]+'</g></g><text class="caption" y="78" '+(measure.measureText(caption(n)).width>188?'textLength="188" lengthAdjust="spacingAndGlyphs"':'')+'>'+esc(caption(n))+'</text><text class="detail" y="84">'+esc(types[n.type])+'</text>'+ports(n)+pinMarker(n)+'</g>'
}
editingPoints=mode==='edge'?routes.get(edge):null
map.innerHTML=scene+'<g id="linkLabels"></g>'+shapes.map(s=>s.head).join('')+(editingPoints?edgeHandles(editingPoints):'')+'<g id="ghost"></g>'
labelScene={graph,routes}
if(editingPoints)map.querySelector('[data-e="'+edge+'"]')?.classList.add('editing')
buildMini(graph);level()
if(arrangement)paintSelection(arrangement.scope.size<full.nodes.length?arrangement.scope:new Set())
else if(mode==='multi')paintSelection(marked)
if($('palette').open)previewPlace()
}
function animate(){$('clusters').classList.toggle('paused',paused);map.classList.toggle('paused',paused);$('pause').textContent=paused?'▷ Запустить поток':'Ⅱ Пауза';$('pause').title=paused?'Включить анимацию пакетов':'Остановить анимацию пакетов'}
$('pause').onclick=()=>{paused=!paused;animate()}
function clearSelection(){selected=edge=source=null;mode='map';show()}
const opts=(a,v)=>a.map((s,i)=>'<option value="'+i+'" '+(i===v?'selected':'')+'>'+s+'</option>').join('')
function item(n,sub='',attr='data-node="'+n.id+'"'){return '<button class="list" '+attr+'>'+mini(n.type)+'<span>'+esc(n.name)+'<small>'+sub+'</small></span><i></i>›</button>'}
function pending(){if($('groupInput')&&$('groupInput').value!==$('groupInput').defaultValue){message('Примените изменение группы или нажмите Esc');return true}
let n=node(selected),e=wire(edge)
let dirty=mode==='add'?($('name').value||$('note').value||+$('type').value!==7):mode==='node'?($('name').value!==n.name||$('note').value!==n.note||+$('type').value!==n.type):mode==='edge'?edgeDirty(e):false
if(dirty)message('Сначала примените изменения или нажмите Esc для отмены')
return !!dirty
}
function show(){
if(mode!=='multi')marked=new Set()
draw()
if(!updating)queueMicrotask(()=>{
  const e=wire(edge)
  command('select',{node:selected??-1,key:e?.key,token:e?.token})
})
$('hint').textContent=mode==='link'?'Выберите '+(source==null?'начало':'конец')+' связи · Esc — отмена':mode==='add'?'Двойной щелчок задаёт место на карте':'Тяните за ＋ для связи · За значок для перемещения'
$('hint').classList.toggle('on',mode==='link')
if(mode==='map'){panel.innerHTML='';$('hint').textContent=sceneHint();return}
if(mode==='edge')$('hint').textContent='Круг — перенести конец связи · Квадрат — сдвинуть участок · Esc — отмена'
if(mode==='node')$('hint').textContent='Ctrl + щелчок — изменить выделение · Ctrl + перетаскивание — копировать · Ctrl + D — дублировать'
if(mode==='multi'){
  panel.innerHTML=''
  $('hint').textContent='Выделено объектов — '+marked.size+' · Ctrl + G — область · Ctrl + C / V — копировать и вставить · Esc — снять выделение'
  return
}
if(focusId!=null&&mode==='node')$('hint').textContent=sceneHint()
let n=node(selected),e=wire(edge),html='<div class="row"><span class="tag">'+({node:'Объект',add:'Новый объект',link:'Новая связь',edge:'Свойства связи',all:esc(currentView().name)})[mode]+'</span><i></i>'+('<button class="plain" data-close aria-label="Закрыть">✕</button>')+'</div>'
if(mode==='all'||mode==='link'){
html+='<h2>'+(mode==='all'?'Инфраструктура':source==null?'Откуда?':'Куда?')+'</h2>'+(mode==='all'?'<p>Объекты · '+data.nodes.length+' &nbsp; Связи · '+data.edges.length+'</p>':'<p>'+(source==null?'Выберите первый объект':esc(node(source).name)+' → выберите второй объект')+' на карте или в списке.</p>')+'<input id="query" placeholder="Поиск по названию" aria-label="Поиск"><div id="results"></div>'
}else if(mode==='edge'){
let a=node(e.a),b=node(e.b)
html+='<p id="ruleStatus" role="status"></p><button class="full" id="inspectRule">Проверить зависимость</button>'
html+='<h2>Направление</h2><select id="direction" aria-label="Направление"><option value="one">→ В одну сторону</option><option value="both" '+(e.bidirectional?'selected':'')+'>↔ Запрос и ответ</option></select>'+item(a,e.bidirectional?'Инициатор запроса':'Начало')+'<label for="verb">Тип связи</label><select id="verb">'+opts(verbs,e.v)+'</select>'+item(b,e.bidirectional?'Отправитель ответа':'Конец')+'<button class="full" id="reverse">⇅ Поменять местами</button>'
html+='<form id="edgeForm"><div id="edgeFields"><label>Протокол или действие<select id="protocol">'+kindOptions(e)+'</select></label><label>Порт<input id="port" inputmode="numeric" autocomplete="off" placeholder="443" value="'+esc(e.port??'')+'"></label></div>'
html+='<div id="customField" hidden><label for="customKind">Свой вариант</label><input id="customKind" maxlength="64" autocomplete="off" value="'+esc(e.label||(!protocols.includes(e.protocol)?e.protocol:'')||'')+'"></div>'
html+='<label for="purpose">Назначение связи</label><input id="purpose" maxlength="160" placeholder="Например, передача заказов" value="'+esc(e.purpose??'')+'"><button class="primary full" id="apply" disabled>Применить изменения</button></form><hr><button class="plain danger" id="remove">Удалить связь</button>'
}else{
let fresh=mode==='add';if(fresh)n={name:'',type:7,note:'',group:groupName||'Без группы'}
html+='<div id="preview"><div class="titleIcon" id="sample">'+mini(n.type)+'</div><h2>'+(fresh?'Добавить на карту':esc(n.name))+'</h2></div>'+(fresh?'':'<button id="isolate" class="full">'+(selected===focusId?'← Вернуть прежний вид':'Только связи объекта')+'</button>')+'<form id="form"><label for="name">Название</label><input id="name" required maxlength="60" placeholder="Например, WEB-01" value="'+esc(n.name)+'"><label for="type">Тип объекта</label><select id="type">'+opts(types,n.type)+'</select><label for="groupInput">Группа</label><input id="groupInput" list="groupNames" maxlength="30" value="'+esc(groupOf(n))+'" placeholder="Выберите или введите новую"><datalist id="groupNames">'+bundles.map(g=>'<option value="'+esc(g.name)+'"></option>').join('')+'</datalist><label for="note">Описание</label><textarea rows="2" id="note" placeholder="Назначение или комментарий">'+esc(n.note)+'</textarea><button class="full '+(fresh?'primary':'')+'" id="submit" '+(fresh?'':'disabled')+'>'+(fresh?'Добавить на карту':'Применить изменения')+'</button></form>'
if(!fresh){
let edges=data.edges.filter(e=>e.a===selected||e.b===selected)
html+='<button class="full primary" id="connect">＋ Создать связь</button><h3>Связи · '+edges.length+'</h3>'+edges.map(e=>item(node(e.a===selected?e.b:e.a),(e.bidirectional?'↔ Запрос и ответ · '+verbs[e.v]:e.a===selected?'→ '+verbs[e.v]:'← '+verbs[e.v]+' · входящая')+(linkText(e)?'<br>'+esc(linkText(e)):''),'data-edge="'+e.id+'"')).join('')+'<hr><button class="plain danger" id="remove">Убрать со схемы</button>'
}}
panel.innerHTML=html;panel.scrollTop=0
if($('inspectRule'))$('inspectRule').onclick=()=>{if(!pending())command('inspect',{key:e.key,token:e.token})}
if(mode==='node'){
  const views=viewsOf(selected)
  const info=document.createElement('div')
  info.className='sharedNote'
  info.textContent=views.length>1?'Название, тип и описание общие для схем «'+views.map(v=>v.name).join('», «')+'». Группа задаётся на этой схеме.':'Объект доступен в каталоге проекта.'
  $('preview').after(info)
  const pin=document.createElement('button')
  pin.id='pinObject'
  pin.setAttribute('aria-pressed',String(!!n.pinned))
  pin.innerHTML='<svg viewBox="-14 -14 28 28" aria-hidden="true">'+pinIcon+'</svg>'+(n.pinned?'Открепить объект':'Закрепить при расстановке')
  pin.onclick=()=>setPinned([n.id],!n.pinned)
  info.after(pin)
}
if($('query')){let search=()=>$('results').innerHTML=data.nodes.filter(n=>n.id!==source&&n.name.toLowerCase().includes($('query').value.toLowerCase())).map(n=>item(n,types[n.type])).join('')||'<p>Нет подходящих объектов</p>';$('query').oninput=search;search()}
if($('form')){$('type').onchange=()=>$('sample').innerHTML=mini(+$('type').value);$('form').oninput=()=>$('submit').disabled=false;$('form').onsubmit=saveNode;if(mode==='add')$('name').focus()}
if($('isolate'))$('isolate').onclick=()=>isolate(selected);if($('connect'))$('connect').onclick=start
if($('remove'))$('remove').onclick=remove
if(mode==='edge'){
  const reset=document.createElement('button')
  reset.className='full'
  reset.id='autoRoute'
  reset.textContent='Автоматический маршрут'
  reset.disabled=!e.bends?.length&&e.fromSide==null&&e.toSide==null
  reset.onclick=()=>{
    if(pending())return
    record()
    delete e.bends
    delete e.fromSide
    delete e.toSide
    show()
  }
  $('edgeForm').after(reset)
  const resetLabel=document.createElement('button')
  resetLabel.id='resetLabel'
  resetLabel.className='full'
  resetLabel.textContent='Авторазмещение подписи'
  resetLabel.hidden=e.labelPosition==null
  resetLabel.onclick=()=>{
    if(pending())return
    record()
    delete e.labelPosition
    show()
  }
  reset.after(resetLabel)
  const updateEdgeForm=()=>{
    $('port').setCustomValidity('')
    $('apply').disabled=!edgeDirty(e)
  }
  $('edgeForm').oninput=updateEdgeForm
  $('customField').hidden=$('protocol').value!=='custom'
  $('protocol').onchange=()=>{
    $('customField').hidden=$('protocol').value!=='custom'
    if(!$('customField').hidden)$('customKind').focus()
    updateEdgeForm()
  }
  $('verb').onchange=updateEdgeForm
  $('direction').onchange=updateEdgeForm
  $('edgeForm').onsubmit=event=>{event.preventDefault();applyEdge(e,false)}
  $('reverse').onclick=()=>applyEdge(e,true)
}

}
function browse(){selected=edge=source=null;mode='all';show()}
function choose(id){selected=id;edge=source=null;mode='node';show()}
function edit(id){let w=wire(id);if(w)for(const a of areas())if(a.collapsed&&(a.members.includes(w.a)||a.members.includes(w.b)))a.collapsed=false;if(w&&!visibleEdgeIds.has(id)){trail.push(mapState());focusId=null;groupName=null;summaryMode=false;autoFit=false;cx=(node(w.a).x+node(w.b).x)/2;cy=(node(w.a).y+node(w.b).y)/2;zoom=Math.min(1.4,1100/(250+Math.abs(node(w.a).x-node(w.b).x)),550/(200+Math.abs(node(w.a).y-node(w.b).y)))}edge=id;selected=source=null;mode='edge';show()}
function start(){if(pending())return;if(summaryMode||focusId!=null||groupName){trail.push(mapState());summaryMode=false;focusId=groupName=null;autoFit=true}firstSide=null;source=selected;edge=null;mode='link';show()}

function pick(id){if(pending())return;
if(mode!=='link')return choose(id)
if(source==null){source=selected=id;return show()}
connect(source,id,firstSide,null)
}
function add(p){if(pending())return;if(summaryMode||focusId!=null){trail.push(mapState());summaryMode=false;focusId=groupName=null;fit()}pos=p;selected=edge=source=null;mode='add';show()}
function saveNode(event){
event.preventDefault();let name=$('name').value.trim(),type=+$('type').value,note=$('note').value,group=$('groupInput').value.trim()||'Без группы'
if(!name||name!==node(selected)?.name&&catalog().some(n=>n.id!==selected&&n.name.toLowerCase()===name.toLowerCase()))return message('Введите уникальное название')
if(mode==='add'&&pos&&blockedPlace({x:pos.x,y:pos.y,name})){pos=null;return message('Здесь тесно. Повторите добавление для автовыбора места')}
if(mode==='node'&&name!==node(selected).name&&blockedPlace({...node(selected),name}))return message('Длинная подпись мешает соседнему объекту')
record();let id=selected
if(mode==='add'){
id=next(catalog());let p=pos
if(!p){search:for(let r=0;r<=data.nodes.length+1;r++)for(let j of Array.from({length:2*r+1},(_,i)=>i%2?(i+1)/2:-i/2))for(let k=-r;k<=r;k++)if(Math.max(Math.abs(j),Math.abs(k))===r){let spot={x:cx+258*j,y:cy-9+190*k};if(data.nodes.every(n=>Math.abs(spot.x-n.x)>230||Math.abs(spot.y-n.y)>=180)){p=spot;break search}}}
data.nodes.push({id,name,type,note,group,x:Math.round(p.x),y:Math.round(p.y)})
}else Object.assign(node(id),{name,type,note,group})
if(groupName&&groupName!==group){groupName=group;autoFit=true}
if(mode==='add'||autoFit)fit()
choose(id);message('Изменения применены')
}
function remove(){
let count=data.edges.filter(e=>e.a===selected||e.b===selected).length
if(selected!=null&&!confirm('Убрать «'+node(selected).name+'» с этой схемы? Связей на схеме будет удалено: '+count+'. Объект останется в каталоге.'))return
record();data.nodes=data.nodes.filter(n=>n.id!==selected);data.edges=data.edges.filter(e=>e.id!==edge&&e.a!==selected&&e.b!==selected)
if(selected!=null&&data.areas){
  for(const a of areas())a.members=a.members.filter(id=>id!==selected)
  data.areas=areas().filter((a,i,list)=>a.members.length>0&&!list.slice(0,i).some(b=>sameMembers(b,new Set(a.members))))
}
browse();message('Удалено · Ctrl+Z для отмены')
}
function closePanel(){$('notice').textContent='';if(mode==='link'&&source!=null)choose(source);else clearSelection()}
panel.onclick=e=>{let b=e.target.closest('button');if(!b)return;let d=b.dataset;if('node'in d)focusNode(+d.node);if('edge'in d&&!pending())edit(+d.edge);if('close'in d)closePanel()}
$('all').onclick=()=>{if(!pending())browse()};$('join').onclick=start;$('add').onclick=()=>add(null)
$('undo').onclick=()=>!changing()&&command('undo')
$('redo').onclick=()=>!changing()&&command('redo')
$('fit').onclick=fit
function scale(k,e){
if(summaryMode){if(k>1){let n=data.nodes[Math.floor(data.nodes.length/2)];zoomAt(n?(Math.min(...data.nodes.map(n=>n.x))+Math.max(...data.nodes.map(n=>n.x)))/2:620,n?(Math.min(...data.nodes.map(n=>n.y))+Math.max(...data.nodes.map(n=>n.y)))/2:285)}return}
autoFit=false;let old=zoom,p=e?point(e):null;zoom=Math.min(3,Math.max(.08,zoom*k));if(p){cx+=(p.x-cx)*(1-old/zoom);cy+=(p.y-cy)*(1-old/zoom)}viewport()}
$('plus').onclick=()=>scale(1.2);$('minus').onclick=()=>scale(1/1.2)
map.onwheel=e=>{e.preventDefault();if(gesture||drag)return;scale(e.deltaY<0?1.16:1/1.16,e)}
function point(e){return new DOMPoint(e.clientX,e.clientY).matrixTransform(map.getScreenCTM().inverse())}
const palette=$('palette')
let draft=null
function placePalette(){
  const {x,y}=new DOMPoint(draft.x,draft.y).matrixTransform(map.getScreenCTM())
  const gap=76*map.getScreenCTM().a+12,width=palette.offsetWidth,height=palette.offsetHeight
  const left=x+gap+width<=innerWidth-8?x+gap:x-gap-width
  palette.style.left=Math.max(8,Math.min(innerWidth-width-8,left))+'px'
  palette.style.top=Math.max(8,Math.min(innerHeight-height-8,y-height/2))+'px'
}
function previewPlace(){
  const {origin,from}=draft
  const candidate={...origin,name:$('quickName').value.trim(),id:null}
  // Project the requested point onto nearby free rows and columns.
  const xs=new Set([origin.x]),ys=new Set([origin.y])
  for(const n of data.nodes){
    const gap=half(n)+half(candidate)+24
    xs.add(n.x-gap).add(n.x+gap)
    ys.add(n.y-184).add(n.y+184)
  }
  let best=Infinity
  for(const x of xs)for(const y of ys){
    const distance=(x-origin.x)**2+(y-origin.y)**2
    if(distance>=best||blockedPlace({...candidate,x,y}))continue
    best=distance
    draft.x=x
    draft.y=y
  }
  $('placement').textContent=best?'Здесь тесно. Отмечено ближайшее свободное место.':''
  const {x,y}=draft
  const bounds=map.getBoundingClientRect()
  const unit=map.getScreenCTM().a
  const marginX=Math.max(0,bounds.width/(2*unit)-84)
  const marginY=Math.max(0,bounds.height/(2*unit)-100)
  cx=Math.max(x-marginX,Math.min(x+marginX,draft.view.cx))
  cy=Math.max(y-marginY,Math.min(y+marginY,draft.view.cy))
  viewport()
  const start=from?port(from,draft.side):null
  const line=start?'<path d="M'+start.join(' ')+' L'+x+' '+y+'" stroke="'+mint+'" stroke-dasharray="7 6" stroke-width="3"/>':''
  const symbol=draft.type==null?'<path d="M-14 0H14 M0 -14V14" stroke="'+mint+'" stroke-width="5"/>':'<g transform="scale(.67)" fill="'+bg+'">'+icons[draft.type]+'</g>'
  $('ghost').innerHTML=line+'<g transform="translate('+x+' '+y+')"><rect x="-64" y="-58" width="128" height="116" rx="14" fill="'+bg+'" stroke="'+mint+'" stroke-width="3" stroke-dasharray="8 5"/>'+symbol+'</g>'
  placePalette()
}
function listTypes(){
  const query=$('typeSearch').value.trim().toLowerCase()
  if(draft.existing){
    const items=catalog().filter(n=>(n.name+' '+types[n.type]).toLowerCase().includes(query))
    items.sort((a,b)=>Number(!!node(a.id))-Number(!!node(b.id))||a.name.localeCompare(b.name,'ru',{numeric:true}))
    $('catalogResults').innerHTML=items.map(n=>item(n,node(n.id)?'Уже на схеме':types[n.type],
      'data-existing="'+n.id+'"'+(node(n.id)?' disabled':''))).join('')||'<p>Объекты не найдены</p>'
  }else $('typeList').innerHTML=types.map((name,i)=>name.toLowerCase().includes(query)?
    '<button data-type="'+i+'">'+mini(i)+'<span>'+name+'</span></button>':'').join('')||'<p>Тип не найден</p>'
  if(palette.open)placePalette()
}
function pickerTab(existing){
  draft.existing=existing
  draft.object=null
  draft.type=null
  $('paletteTitle').textContent=existing?'Добавить из каталога':'Новый объект'
  $('paletteSource').textContent=draft.from?'Связать с «'+draft.from.name+'»':''
  $('newTab').classList.toggle('chosen',!existing)
  $('catalogTab').classList.toggle('chosen',existing)
  $('newTab').setAttribute('aria-pressed',String(!existing))
  $('catalogTab').setAttribute('aria-pressed',String(existing))
  $('typeList').hidden=existing
  $('catalogResults').hidden=!existing
  $('quickForm').hidden=true
  $('typePicker').hidden=false
  $('typeSearch').value=''
  $('typeSearch').placeholder=existing?'Название или тип объекта':'Поиск типа объекта'
  $('typeSearch').setAttribute('aria-label',$('typeSearch').placeholder)
  $('quickName').value=''
  $('quickName').readOnly=existing
  $('paletteError').textContent=''
  listTypes()
  if(palette.open){previewPlace();$('typeSearch').focus()}
}
$('newTab').onclick=()=>pickerTab(false)
$('catalogTab').onclick=()=>pickerTab(true)
function centeredPalette(existing){
  if(changing())return
  if(summaryMode)allObjects()
  const r=map.getBoundingClientRect()
  const origin=new DOMPoint(cx,cy).matrixTransform(map.getScreenCTM())
  if(data.nodes.length&&data.nodes.length<12){
    const anchor=node(selected)||data.nodes.at(-1)
    const spot=new DOMPoint(anchor.x+300,anchor.y).matrixTransform(map.getScreenCTM())
    if(spot.x<r.right-70&&spot.y>r.top+70&&spot.y<r.bottom-90){
      return openPalette({clientX:spot.x,clientY:spot.y},null,existing)
    }
  }
  openPalette({clientX:origin.x,clientY:origin.y},null,existing)
}
$('existing').onclick=$('emptyExisting').onclick=()=>centeredPalette(true)
$('emptyNew').onclick=()=>centeredPalette(false)
function openPalette(event,wireStart,existing=false){
  if(changing()||palette.open)return
  const p=point(event)
  const from=wireStart?node(wireStart.id):null
  draft={origin:{x:Math.round(p.x),y:Math.round(p.y)},from,side:wireStart?.side,type:null,view:{cx,cy,autoFit}}
  autoFit=false
  $('quickForm').reset()
  $('quickLink').hidden=!from
  $('quickVerb').innerHTML=opts(verbs,0)
  pickerTab(existing)
  palette.showModal()
  previewPlace()
  $('typeSearch').focus()
}
$('typeSearch').oninput=listTypes
$('typeSearch').onkeydown=e=>{
  if(e.key==='Enter'){e.preventDefault();$(draft.existing?'catalogResults':'typeList').querySelector('button:enabled')?.click()}
}
$('catalogResults').onclick=$('typeList').onclick=e=>{
  const button=e.target.closest('button')
  if(!button||button.disabled)return
  if(draft.existing){
    draft.object=catalog().find(n=>n.id===Number(button.dataset.existing))
    draft.type=draft.object.type
    $('quickName').value=draft.object.name
    const views=viewsOf(draft.object.id)
    $('paletteSource').textContent=views.length?'Уже используется на схемах: '+views.map(v=>v.name).join(', '):'Из каталога проекта'
  }else draft.type=Number(button.dataset.type)
  $('quickCreate').textContent=(draft.existing?'Добавить':'Создать')+(draft.from?' и связать':'')
  $('changeType').innerHTML=mini(draft.type)+'<span>'+types[draft.type]+'</span><i></i><small>Сменить</small>'
  $('typePicker').hidden=true
  $('quickForm').hidden=false
  previewPlace()
  $(draft.existing?'quickCreate':'quickName').focus()
}
$('changeType').onclick=()=>pickerTab(draft.existing)
$('quickName').oninput=()=>{$('paletteError').textContent='';previewPlace()}
function dismissPalette(){
  palette.close()
  ;({cx,cy,autoFit}=draft.view)
  viewport()
  draft=null
  $('ghost').replaceChildren()
}
$('dismissPalette').onclick=dismissPalette
palette.oncancel=e=>{e.preventDefault();dismissPalette()}
palette.onkeydown=e=>{
  e.stopPropagation()
  if(e.key==='Escape'){e.preventDefault();dismissPalette()}
}
palette.onclick=e=>{
  if(e.target!==palette)return
  const box=palette.getBoundingClientRect()
  if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)dismissPalette()
}
$('quickForm').onsubmit=e=>{
  e.preventDefault()
  const name=$('quickName').value.trim()
  if(draft.object&&node(draft.object.id))return
  if(!name||(!draft.object&&catalog().some(n=>n.name.toLowerCase()===name.toLowerCase()))){
    $('paletteError').textContent='Введите уникальное название'
    $('quickName').select()
    return
  }
  const {from,side,x,y,type}=draft
  const object=draft.object||{id:next(catalog()),name,type,note:''}
  const n={...object,x,y,group:groupName||(from?groupOf(from):'Без группы')}
  const link=from?{...candidate(from.id,n.id,side,null),v:Number($('quickVerb').value)}:null
  if(link&&$('quickDirection').value==='both')link.bidirectional=true
  const nodes=[...data.nodes,n],edges=link?[...data.edges,link]:data.edges
  const routes=layout(edges,nodes)
  const oldRoutes=geometry(data.edges)
  if(edges.some(edge=>!routes.get(edge.id)&&(edge===link||oldRoutes.get(edge.id)))){
    $('paletteError').textContent='Не хватает места для линий. Выберите другую точку на схеме.'
    return
  }
  dismissPalette()
  record()
  data={...data,nodes,edges}
  if(focusId!=null&&!dependencyGraph(focusId,focusDepth).ids.has(n.id)){
    trail.push(mapState())
    focusId=null
  }
  autoFit=false
  choose(n.id)
  const screen=new DOMPoint(x,y).matrixTransform(map.getScreenCTM())
  const box=map.getBoundingClientRect()
  if(screen.x<box.left+70||screen.x>box.right-70||screen.y<box.top+65||screen.y>box.bottom-95){
    cx=x;cy=y;viewport()
  }
  message(link?'Объект и связь добавлены':'Объект добавлен на схему')
}
window.addEventListener('resize',()=>{if(palette.open)requestAnimationFrame(()=>{if(palette.open)previewPlace()})})
map.ondblclick=e=>{if(!e.target.closest('.edge,.wireLabel,.node,.areaHead,.edgeHandle')&&mode!=='link'){if(mode==='add'){pos=point(e);message('Место выбрано')}else openPalette(e)}}
function copyNodes(ids){
  fragment=snapshotFragment(ids)
  message('Скопировано объектов — '+fragment.nodes.length+' · Связей — '+fragment.edges.length)
}
const menu=$('contextMenu')
let menuOrigin=null
function dismissMenu(restore=false){
  if(menu.hidden)return
  menu.hidden=true
  menu.replaceChildren()
  if(restore&&menuOrigin?.isConnected)menuOrigin.focus({preventScroll:true})
  menuOrigin=null
}
function menuCommand(title,action,{key='',disabled=false,danger=false}={}){
  const button=document.createElement('button')
  button.type='button'
  button.setAttribute('role','menuitem')
  button.tabIndex=-1
  button.disabled=disabled
  button.textContent=title
  if(danger)button.className='danger'
  if(key){
    const shortcut=document.createElement('kbd')
    shortcut.setAttribute('aria-hidden','true')
    button.setAttribute('aria-keyshortcuts',key.replace('Ctrl','Control').replaceAll(' ',''))
    shortcut.textContent=key
    button.append(shortcut)
  }
  button.onclick=()=>{
    dismissMenu()
    if(!changing())action()
  }
  menu.append(button)
}
function menuGroup(){
  const rule=document.createElement('hr')
  rule.setAttribute('role','separator')
  menu.append(rule)
}
function nodeCommands(id){
  const selectedIds=selectionIds()
  const multi=selectedIds.size>1&&selectedIds.has(id)
  const ids=multi?selectedIds:new Set([id])
  menuCommand('Свойства объекта',()=>choose(id))
  const pinned=[...ids].every(key=>node(key).pinned)
  menuCommand((pinned?'Открепить':'Закрепить')+(multi?' выделение':' объект'),()=>setPinned(ids,!pinned))
  menuCommand('Создать связь отсюда',()=>{choose(id);start()})
  menuCommand(id===focusId?'Вернуть прежний вид':'Только связи объекта',()=>isolate(id))
  menuGroup()
  menuCommand(selectedIds.has(id)?'Исключить из выделения':'Добавить к выделению',()=>toggleNode(id))
  if(multi&&focusId==null)menuCommand(areaAction.textContent,()=>openAreaEditor(),{key:'Ctrl + G'})
  if(multi)menuCommand('Расставить выделение…',()=>openArrange())
  menuCommand(multi?'Копировать выделение':'Копировать',()=>copyNodes(ids),{key:'Ctrl + C'})
  menuCommand(multi?'Дублировать выделение':'Дублировать',()=>pasteFragment(snapshotFragment(ids)),{key:'Ctrl + D'})
  menuGroup()
  menuCommand('Убрать со схемы…',()=>{choose(id);remove()},{danger:true})
  return node(id).name+(multi?' · Выделено '+ids.size:'')
}
function edgeCommands(link){
  menuCommand('Свойства связи',()=>edit(link.id))
  menuCommand(linkText(link)?'Изменить подпись':'Добавить подпись',()=>{
    edit(link.id)
    $('protocol').focus()
  })
  menuCommand(link.bidirectional?'Сделать однонаправленной':'Запрос ↔ Ответ',()=>{
    edit(link.id)
    $('direction').value=link.bidirectional?'one':'both'
    applyEdge(link,false)
  })
  menuCommand(link.bidirectional?'Сменить инициатора':'Поменять направление',()=>{edit(link.id);$('reverse').click()})
  if(link.bends?.length||link.fromSide!=null||link.toSide!=null)
    menuCommand('Автоматический маршрут',()=>{edit(link.id);$('autoRoute').click()})
  if(link.labelPosition!=null)
    menuCommand('Авторазмещение подписи',()=>{edit(link.id);$('resetLabel').click()})
  menuGroup()
  menuCommand('Удалить связь',()=>{edit(link.id);remove()},{danger:true})
  return node(link.a).name+arrow(link)+node(link.b).name
}
function areaCommands(area){
  menuCommand('Свойства области',()=>openAreaEditor(area))
  if(area.members.length>1)menuCommand('Расставить содержимое…',()=>openArrange(area))
  menuCommand(area.collapsed?'Развернуть область':'Свернуть область',()=>toggleArea(area))
  menuCommand('Выделить содержимое',()=>{
    if(area.collapsed)area.collapsed=false
    selectNodes(area.members)
  })
  menuCommand('Копировать содержимое',()=>copyNodes(new Set(area.members)))
  menuGroup()
  menuCommand('Убрать область, оставить объекты',()=>removeArea(area),{danger:true})
  return area.name+' · '+area.members.length
}
function canvasCommands(pointer){
  const at=point(pointer)
  if(visibleIds.size>1)menuCommand('Расстановка…',()=>openArrange())
  menuCommand('Создать объект здесь',()=>openPalette(pointer))
  menuCommand('Добавить из каталога',()=>openPalette(pointer,null,true))
  menuCommand('Вставить здесь',()=>pasteFragment(fragment,at),{key:'Ctrl + V',disabled:!fragment})
  if(mode==='multi'&&focusId==null)menuCommand(areaAction.textContent,()=>openAreaEditor(),{key:'Ctrl + G'})
  if(selected!=null||edge!=null||mode==='multi')menuCommand('Снять выделение',clearSelection)
  menuGroup()
  menuCommand('Отменить',()=>$('undo').click(),{key:'Ctrl + Z',disabled:$('undo').disabled})
  menuCommand('Повторить',()=>$('redo').click(),{key:'Ctrl + Y',disabled:$('redo').disabled})
  menuGroup()
  menuCommand('Вписать в окно',fit)
  if(trail.length)menuCommand('Вернуть прежний вид',backView)
  menuCommand('Обзор групп',showGroups)
  return groupName||'Полотно'
}
function showMenu(target,pointer,keyboard=false){
  dismissMenu()
  if(changing()||summaryMode)return
  if(mode==='link')return message('Завершите создание связи или нажмите Esc')
  const n=target.closest('.node'),line=target.closest('.edge,.wireLabel'),head=target.closest('.areaHead')
  const linkId=target.closest('[data-grip]')?edge:line?.dataset.e
  let area=head&&areaById(+head.dataset.area)
  if(!area&&!n&&linkId==null&&!keyboard){
    const p=point(pointer)
    const frame=[...map.querySelectorAll('.areaFrame')].reverse().find(el=>el.isPointInFill(p))
    if(frame)area=areaById(+frame.dataset.frame)
  }
  const subject=document.createElement('small')
  subject.className='subject'
  menu.append(subject)
  let title
  if(n)title=nodeCommands(+n.dataset.n)
  else if(linkId!=null)title=edgeCommands(wire(+linkId))
  else if(area)title=areaCommands(area)
  else title=canvasCommands(pointer)
  subject.textContent=title
  subject.title=title
  menu.setAttribute('aria-label',title)
  menuOrigin=target.closest('[tabindex]')||map
  menu.hidden=false
  menu.style.left=Math.max(8,Math.min(pointer.clientX,innerWidth-menu.offsetWidth-8))+'px'
  menu.style.top=Math.max(8,Math.min(pointer.clientY,innerHeight-menu.offsetHeight-8))+'px'
  menu.scrollTop=0
  menu.querySelector('button:enabled').focus({preventScroll:true})
}
map.oncontextmenu=e=>{
  e.preventDefault()
  showMenu(e.target,e)
}
menu.oncontextmenu=e=>e.preventDefault()
menu.onkeydown=e=>{
  e.stopPropagation()
  if(e.ctrlKey&&!e.altKey&&!e.shiftKey&&e.code.startsWith('Key')){
    const shortcut=menu.querySelector('[aria-keyshortcuts="Control+'+e.code.slice(3)+'"]')
    if(shortcut){
      e.preventDefault()
      if(!e.repeat)shortcut.click()
    }
    return
  }
  if(e.key==='Escape'||e.key==='Tab'){
    e.preventDefault()
    return dismissMenu(true)
  }
  const items=[...menu.querySelectorAll('button:enabled')]
  const current=items.indexOf(document.activeElement)
  const indices={ArrowDown:(current+1)%items.length,ArrowUp:(current+items.length-1)%items.length,Home:0,End:items.length-1}
  if(Object.hasOwn(indices,e.key)){
    e.preventDefault()
    items[indices[e.key]].focus()
  }
}
document.addEventListener('pointerdown',e=>{if(!menu.contains(e.target))dismissMenu()},true)
document.addEventListener('wheel',e=>{if(!menu.contains(e.target))dismissMenu()},{capture:true,passive:true})
window.addEventListener('blur',()=>dismissMenu())
window.addEventListener('resize',()=>dismissMenu())
let spaceDown=false
window.addEventListener('blur',()=>{spaceDown=false})
document.addEventListener('keyup',e=>{if(e.code==='Space')spaceDown=false})
map.onpointerdown=e=>{
  if(e.button!==0||gesture||drag||running)return
  highlight(null)
  $('report').hidden=true
  const grip=e.target.closest('[data-grip]')
  if(grip)return beginEdgeDrag(e,grip.dataset.grip)
  const g=e.target.closest('.node,.edge,.wireLabel')
  const id=g?.dataset.n,link=g?.dataset.e
  const handle=e.target.closest('.port')
  const head=e.target.closest('.areaHead')
  const area=head&&areaById(+head.dataset.area)
  const pan=spaceDown||e.pointerType==='touch'&&!g&&!head
  if(!pan){
    if(e.target.closest('.placementPin')&&mode!=='link')return setPinned([+id],!node(+id).pinned)
    if(g?.classList.contains('wireLabel')&&mode!=='link')return beginLabel(e,+link)
    if(area){
      if(changing()||mode==='link')return
      const tool=e.target.closest('[data-tool]')?.dataset.tool
      if(tool==='edit'){
        e.preventDefault()
        return openAreaEditor(area)
      }
      if(tool==='fold')return toggleArea(area)
    }
    if(handle&&!(mode==='link'&&source!=null))return beginWire(e,+id,+handle.dataset.port)
    if(link!=null){if(mode!=='link'&&!pending())edit(+link);return}
    if(mode==='link'){if(id!=null)pick(+id);return}
  }
  const n=pan?null:area?node(area.members[0]):id!=null?node(+id):null
  const box=!pan&&!n&&(e.shiftKey||e.ctrlKey)
  if((box||n)&&pending())return
  drag={n,box,pan,area:pan?null:area,copy:e.ctrlKey&&!area,base:e.ctrlKey?selectionIds():new Set(),start:point(e),
    x:e.clientX,y:e.clientY,a:cx,b:cy,autoFit,unit:1/map.getScreenCTM().a}
  map.setPointerCapture(e.pointerId)
}
map.onpointermove=e=>{
  if(gesture)return preview(e)
  if(!drag)return
  const d=drag,x=e.clientX-d.x,y=e.clientY-d.y
  if(!d.moved){
    if(Math.hypot(x,y)<4)return
    d.moved=true
    if(d.n)prepareMove(d)
    if(d.box)map.classList.add('boxing')
  }
  if(d.box)boxSelection(d,point(e))
  else if(d.n)movePreview(d,x*d.unit,y*d.unit)
  else{autoFit=false;cx=d.a-x*d.unit;cy=d.b-y*d.unit;viewport()}
}
function finishDrag(){
  const d=drag
  drag=null
  map.classList.remove('boxing','moving','copying')
  return d
}
map.onpointerup=e=>{
  if(gesture){preview(e);return stopWire(true,e)}
  if(!drag)return
  if(drag.moved)map.onpointermove(e)
  const d=finishDrag()
  if(!d.moved){
    if(d.area)return selectNodes(e.ctrlKey?[...selectionIds(),...d.area.members]:d.area.members)
    if(d.n)return d.copy?toggleNode(d.n.id):pick(d.n.id)
    if(!d.pan&&!d.copy&&mode==='multi')clearSelection()
    return
  }
  if(d.box)return selectNodes(d.ids)
  if(!d.n)return
  if(!d.valid){draw();return message('Слишком близко к соседнему объекту')}
  if(!d.dx&&!d.dy)return draw()
  commitFragment(d.part,d.copy,d.dx,d.dy)
}
function cancel(){
  if(gesture)return stopWire(false)
  if(!drag)return closePanel()
  const d=finishDrag()
  cx=d.a;cy=d.b;autoFit=d.autoFit
  draw()
}
map.onpointercancel=()=>{if(gesture||drag)cancel()}
map.onkeydown=e=>{
  if(e.key==='ContextMenu'||(e.shiftKey&&e.key==='F10')){
    e.preventDefault()
    const r=e.target.getBoundingClientRect()
    return showMenu(e.target,{clientX:r.left+r.width/2,clientY:r.top+r.height/2},true)
  }
  if(!['Enter',' '].includes(e.key))return
  e.preventDefault()
  const d=e.target.dataset
  const head=e.target.closest('.areaHead')
  if(head){
    if(changing())return
    const a=areaById(+head.dataset.area)
    if(d.tool==='fold')return toggleArea(a)
    if(d.tool==='edit')return openAreaEditor(a)
    return selectNodes(a.members)
  }
  if(d.n!=null&&e.ctrlKey&&!pending())toggleNode(+d.n)
  else if(d.n!=null)pick(+d.n)
  else if(d.e!=null&&!pending())edit(+d.e)
}
document.onkeydown=e=>{
  if(arrangement){
    if(e.key==='Escape'){e.preventDefault();finishArrange(false)}
    return
  }
  if(areaEditor.open||palette.open||$('viewDialog').open)return
  if(running){if(e.key==='Escape')abortTest=true;e.preventDefault();return}
  if(e.key==='Escape'){
    if(!drag&&!gesture&&mode==='map'&&trail.length)return backView()
    return cancel()
  }
  if(gesture||drag||e.target.closest('input,textarea,select,[contenteditable]'))return
  if(e.code==='Space'&&!e.target.closest('button,[role="button"]')){
    e.preventDefault()
    spaceDown=true
  }
  if(!e.ctrlKey)return
  if(e.code==='KeyG'&&!summaryMode&&focusId==null){
    e.preventDefault()
    return openAreaEditor()
  }
  if(['KeyZ','KeyY'].includes(e.code)){
    e.preventDefault()
    $(e.code==='KeyZ'?'undo':'redo').click()
    return
  }
  if(summaryMode||!['KeyC','KeyV','KeyD'].includes(e.code))return
  const ids=selectionIds()
  if(e.code==='KeyV'?!fragment:!ids.size)return
  e.preventDefault()
  if(e.repeat||pending()||mode==='link')return
  if(e.code==='KeyV')return pasteFragment(fragment)
  if(e.code==='KeyD')return pasteFragment(snapshotFragment(ids))
  copyNodes(ids)
}

function save(as=false){
  if(changing()||arrangement)return
  command(as?'saveAs':'save')
}
$('save').onclick=()=>save()
document.addEventListener('keydown',e=>{
  if(!(e.ctrlKey||e.metaKey))return
  const action={KeyO:'open',KeyN:'new',KeyK:'catalogue'}[e.code]
  if(action){
    e.preventDefault()
    if(!changing()&&!arrangement)command(action)
    return
  }
  if(e.code!=='KeyS')return
  e.preventDefault()
  save(e.shiftKey)
},true)
function restore(next,first=false){
  updating=true
  if(arrangement)finishArrange(false)
  if(drag||gesture)cancel()
  dismissMenu()
  const changed=first||project.activeView!==next.activeView
  const camera={cx,cy,zoom,autoFit}
  project=next
  loadView(project.activeView,changed)
  if(!changed&&!camera.autoFit){
    ;({cx,cy,zoom,autoFit}=camera)
    draw()
  }
  updating=false
}
window.addEventListener('message',e=>{
  if(e.source!==parent)return
  const m=e.data
  if(m.type==='atlas-open')restore(m.project)
  if(m.type==='atlas-keys'){
    for(const edge of data.edges)if(edge.token&&m.keys.has(edge.token)){
      edge.key=m.keys.get(edge.token)
      delete edge.edited
      delete edge.reconnected
    }
  }
  if((m.type==='atlas-state'||m.type==='atlas-rule')&&$('ruleStatus'))$('ruleStatus').textContent=m.rule
  if(m.type==='atlas-state'){
    $('status').textContent=m.busy?'Сохранение…':m.dirty?'Есть изменения':''
    $('save').disabled=m.busy
    $('undo').disabled=!m.undo
    $('redo').disabled=!m.redo
  }
  if(m.type==='atlas-select'&&!changing()&&!arrangement){
    updating=true
    const link=data.edges.find(e=>e.key===m.edge)
    if(node(m.node)){reveal(m.node);choose(m.node)}
    else if(link)edit(link.id)
    else clearSelection()
    updating=false
  }
  if(m.type==='atlas-error')message(m.message)
})
restore(project,true)
animate()
}

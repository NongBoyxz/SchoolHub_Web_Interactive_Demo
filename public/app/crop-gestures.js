// Shared direct manipulation of a cover-cropped image. Coordinates are in output pixels.
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
export function cropRect(photo,tile){
 const [x,y,w,h]=tile,im=photo.image;
 const iw=im.naturalWidth||im.width,ih=im.naturalHeight||im.height;
 const scale=Math.max(w/iw,h/ih)*photo.zoom;
 const width=iw*scale,height=ih*scale;
 return {left:x+(w-width)*(photo.x+1)/2,top:y+(h-height)*(photo.y+1)/2,width,height};
}
export function moveCrop(photo,tile,dx,dy){
 const r=cropRect(photo,tile),w=tile[2],h=tile[3];
 if(r.width-w>1e-7)photo.x=clamp(photo.x-2*dx/(r.width-w),-1,1);else photo.x=0;
 if(r.height-h>1e-7)photo.y=clamp(photo.y-2*dy/(r.height-h),-1,1);else photo.y=0;
}
export function zoomCrop(photo,tile,next,anchor,destination=anchor){
 const old=cropRect(photo,tile),[x,y,w,h]=tile;
 const zoom=clamp(next,1,3);
 if(!Number.isFinite(zoom))return;
 const ratio=zoom/photo.zoom;
 const left=destination.x-(anchor.x-old.left)*ratio,top=destination.y-(anchor.y-old.top)*ratio;
 photo.zoom=zoom;
 const width=old.width*ratio,height=old.height*ratio;
 photo.x=width-w>1e-7?clamp(2*(left-x)/(w-width)-1,-1,1):0;
 photo.y=height-h>1e-7?clamp(2*(top-y)/(h-height)-1,-1,1):0;
}
export function tileAt(tiles,p){return tiles.findIndex(([x,y,w,h])=>p.x>=x&&p.x<x+w&&p.y>=y&&p.y<y+h);}
export function bindCropGestures(element,{width=1200,height=900,tiles,photos,change,select=()=>{}}){
 const active=new Map();let index=-1;
 const point=e=>{const r=element.getBoundingClientRect();return {x:(e.clientX-r.left)*width/r.width,y:(e.clientY-r.top)*height/r.height};};
 const mid=(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
 const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 function clear(){for(const id of active.keys()){try{element.releasePointerCapture(id);}catch{}}active.clear();index=-1;}
 element.addEventListener('pointerdown',e=>{
  if(e.pointerType==='mouse'&&e.button!==0)return;
  const p=point(e),hit=tileAt(tiles(),p);
  if(hit<0||!photos()[hit]||active.size>=2||(active.size&&hit!==index))return;
  e.preventDefault();
  if(!active.size){index=hit;select(index);if(e.pointerType==='mouse')element.focus({preventScroll:true});}
  active.set(e.pointerId,p);try{element.setPointerCapture(e.pointerId);}catch{}
  element.style.cursor='grabbing';
 });
 element.addEventListener('pointermove',e=>{
  if(!active.has(e.pointerId))return;
  const photo=photos()[index],tile=tiles()[index];if(!photo||!tile){clear();return;}
  e.preventDefault();
  const before=active.get(e.pointerId),after=point(e);
  if(active.size===2){
   const other=[...active].find(([id])=>id!==e.pointerId)[1];
   const d=distance(before,other),n=distance(after,other);
   if(d>1e-6)zoomCrop(photo,tile,photo.zoom*n/d,mid(before,other),mid(after,other));
  }else moveCrop(photo,tile,after.x-before.x,after.y-before.y);
  active.set(e.pointerId,after);change();
 });
 const finish=e=>{active.delete(e.pointerId);if(!active.size){index=-1;element.style.cursor=photos().length?'grab':'default';}};
 for(const name of ['pointerup','pointercancel','lostpointercapture'])element.addEventListener(name,finish);
 element.addEventListener('wheel',e=>{
  const p=point(e),i=tileAt(tiles(),p),photo=photos()[i];if(!photo)return;
  e.preventDefault();select(i);
  const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?800:1);
  zoomCrop(photo,tiles()[i],photo.zoom*Math.exp(-clamp(delta,-1000,1000)*.0015),p);change();
 },{passive:false});
 return {clear};
}

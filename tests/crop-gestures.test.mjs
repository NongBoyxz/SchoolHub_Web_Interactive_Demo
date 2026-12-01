import test from 'node:test';
import assert from 'node:assert/strict';
import {cropRect,moveCrop,zoomCrop,tileAt,bindCropGestures} from '../public/app/crop-gestures.js';
import {photoTiles} from '../public/app/activity-book.js';
const photo=(w=1600,h=1000)=>({image:{naturalWidth:w,naturalHeight:h},zoom:1,x:0,y:0});
const approx=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} != ${b}`);
function covers(p,t){const r=cropRect(p,t);assert.ok(r.left<=t[0]+1e-6&&r.top<=t[1]+1e-6&&r.left+r.width>=t[0]+t[2]-1e-6&&r.top+r.height>=t[1]+t[3]-1e-6);}
test('drag moves the image in the requested direction, clamped at crop edges',()=>{const p=photo(),t=photoTiles(2)[0];const a=cropRect(p,t);moveCrop(p,t,40,40);const b=cropRect(p,t);approx(b.left-a.left,40);approx(b.top,a.top);moveCrop(p,t,1e6,-1e6);covers(p,t);moveCrop(p,t,-1e6,1e6);covers(p,t);});
test('zoom follows anchor point and clamps from 100 to 300 percent',()=>{const p=photo(),t=photoTiles(1)[0],a={x:530,y:400},r=cropRect(p,t);zoomCrop(p,t,2,a);const b=cropRect(p,t);approx((a.x-r.left)*2,a.x-b.left);approx((a.y-r.top)*2,a.y-b.top);zoomCrop(p,t,90,a);assert.equal(p.zoom,3);zoomCrop(p,t,0,a);assert.equal(p.zoom,1);covers(p,t);});
test('pinch changes position and scale around moving midpoint',()=>{const p=photo(),t=photoTiles(1)[0],a={x:600,y:450},b={x:620,y:470},r=cropRect(p,t);zoomCrop(p,t,2,a,b);const n=cropRect(p,t);approx(b.x-n.left,(a.x-r.left)*2);approx(b.y-n.top,(a.y-r.top)*2);});
test('all layouts preserve full coverage for extreme pan and zoom, including portrait images',()=>{for(let n=1;n<=4;n++)for(const t of photoTiles(n))for(const [w,h] of [[400,2000],[2000,400],[600,600]]){const p=photo(w,h);for(const zoom of [1,1.3,2,3,1]){zoomCrop(p,t,zoom,{x:t[0]+10,y:t[1]+10});moveCrop(p,t,9999,-9999);covers(p,t);moveCrop(p,t,-9999,9999);covers(p,t);}}});
test('tile hit testing does not select white gaps',()=>{const t=photoTiles(4);assert.equal(tileAt(t,{x:100,y:100}),0);assert.equal(tileAt(t,{x:700,y:100}),1);assert.equal(tileAt(t,{x:100,y:600}),2);assert.equal(tileAt(t,{x:700,y:600}),3);assert.equal(tileAt(t,{x:600,y:100}),-1);});

test('direct pointer and wheel events select only their own tile, including pinch and cancel',()=>{
 const element=new EventTarget();element.style={};element.getBoundingClientRect=()=>({left:0,top:0,width:600,height:450});element.focus=()=>{};element.setPointerCapture=()=>{};element.releasePointerCapture=()=>{};
 const items=[photo(),photo()];let selected=-1,changes=0;
 bindCropGestures(element,{tiles:()=>photoTiles(2),photos:()=>items,select:i=>selected=i,change:()=>changes++});
 function send(type,props){const e=new Event(type,{cancelable:true});Object.assign(e,props);element.dispatchEvent(e);return e;}
 const pt=(type,id,x,y,pointerType='mouse')=>send(type,{pointerId:id,clientX:x,clientY:y,pointerType,button:0});
 assert.ok(send('wheel',{clientX:100,clientY:150,deltaY:-300,deltaMode:0}).defaultPrevented);
 assert.equal(selected,0);assert.ok(items[0].zoom>1);assert.equal(items[1].zoom,1);
 const old=items[0].x;pt('pointerdown',1,100,150);pt('pointermove',1,120,160);pt('pointerup',1,120,160);assert.ok(items[0].x<old);
 pt('pointerdown',2,400,150,'touch');pt('pointerdown',3,450,150,'touch');pt('pointermove',3,500,150,'touch');assert.equal(selected,1);approx(items[1].zoom,2);
 pt('pointercancel',2,400,150,'touch');pt('pointercancel',3,500,150,'touch');const last=items[1].x;pt('pointermove',3,550,150,'touch');assert.equal(items[1].x,last);assert.equal(changes,3);
});

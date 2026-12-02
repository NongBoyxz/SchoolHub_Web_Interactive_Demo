// SchoolHub local URL routing. Hash routes keep /app/ as the Cloudflare Pages entry point.
// Only navigation context (never student names, search text, or credentials) is serialized.
const paths={dashboard:'dashboard',students:'students',rooms:'students/rooms',import:'students/import',archived:'students/archived',export:'students/export',forms:'students/forms','attendance-room':'students/attendance',clubs:'clubs','club-transfer':'clubs/transfer','club-import':'clubs/import','attendance-club':'clubs/attendance','community-attendance':'community/attendance','attendance-scout':'scout/attendance',calendar:'settings/calendar',users:'settings/users',audit:'settings/audit','photo-club':'clubs/photos','photo-community':'community/photos'};
for(const kind of ['club','community','scout'])for(const page of ['cover','schedule','assessment','photos','export'])paths[`book-${kind}-${page}`]=`${kind==='club'?'clubs':kind}/book/${page}`;
const tabs=Object.fromEntries(Object.entries(paths).map(([tab,path])=>[path,tab]));
const attendance=new Set(['attendance-room','attendance-club','community-attendance','attendance-scout']);
const ids=v=>typeof v==='string'&&/^[\w.:-]{1,128}$/.test(v)?v:'';
const integer=(v,min,max)=>/^\d+$/.test(String(v??''))&&Number(v)>=min&&Number(v)<=max?String(Number(v)):'';
const validDate=v=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(String(v||'')))return '';const d=new Date(v+'T00:00:00Z');return !Number.isNaN(+d)&&d.toISOString().slice(0,10)===v?v:'';};
export function normalizeRoute(tab,values={}){
 if(!Object.hasOwn(paths,tab))tab='dashboard';const params={};const put=(k,v)=>{if(v)params[k]=v;};
 if(tab==='dashboard'){
  put('activity',['club','community','scout'].includes(values.activity)?values.activity:'');put('year',integer(values.year,2500,2700));put('term',integer(values.term,1,2));put('room',ids(values.room));
 }else if(tab.startsWith('book-')||attendance.has(tab)){
  put('target',ids(values.target));put('term',integer(values.term,1,2));if(attendance.has(tab))put('date',validDate(values.date));
 }else if(tab==='calendar'){put('year',integer(values.year,2500,2700));put('term',integer(values.term,1,2));}
 else if(['students','club-transfer','archived'].includes(tab)){
  put('room',tab!=='archived'?ids(values.room):'');put('club',tab!=='archived'?ids(values.club):'');put('page',Number(values.page)>1?integer(values.page,1,100000):'');if(tab==='club-transfer'&&String(values.unassigned)==='1'){delete params.club;put('unassigned','1');}
 }
 return {tab,params};
}
export function parseRoute(hash=''){
 const [path,query='']=String(hash).replace(/^#\/?/,'').split('?');
 return normalizeRoute(Object.hasOwn(tabs,path)?tabs[path]:'dashboard',Object.fromEntries(new URLSearchParams(query)));
}
export function formatRoute(tab,params={}){const route=normalizeRoute(tab,params),query=new URLSearchParams(route.params).toString();return '#/'+paths[route.tab]+(query?'?'+query:'');}
export function allowedRoute(tab,{admin=false,studentImport=false,clubImport=false}={}){
 if(!Object.hasOwn(paths,tab))return 'dashboard';if(['archived','calendar','users','audit'].includes(tab)&&!admin)return 'dashboard';if(tab==='import'&&!studentImport)return 'dashboard';if(tab==='club-import'&&!clubImport)return 'dashboard';return tab;
}

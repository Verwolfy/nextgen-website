/* NextGen — pure, browser-independent project calculation helpers.
 * Never turn comparison-market consumption rates into certified FENEK yields. */
export function netAreaZones(zones){
  if(!Array.isArray(zones)||!zones.length||zones.length>40)throw Error('INVALID_ZONES');
  let total=0;
  for(const zone of zones){
    const length=Number(zone.length),width=Number(zone.width),openings=Number(zone.openings??0);
    if(!Number.isFinite(length)||length<=0||length>10000||
       !Number.isFinite(width)||width<=0||width>10000||
       !Number.isFinite(openings)||openings<0||openings>=length*width)
      throw Error('INVALID_ZONE_DIMENSIONS');
    total+=length*width-openings;
  }
  if(!Number.isFinite(total)||total<=0||total>1e7)throw Error('INVALID_AREA');
  return total;
}
export function inverseCoverage({mode,packages,capacity,rate,coats=1,thickness=1,waste=0}){
  const n=Number(packages),size=Number(capacity),r=Number(rate),c=Number(coats),t=Number(thickness),w=Number(waste);
  if(!['surface','thickness'].includes(mode))throw Error('UNSUPPORTED_INVERSE');
  if(![n,size,r,c,t,w].every(Number.isFinite)||!Number.isInteger(n)||n<1||n>100000||
     size<=0||r<=0||c<1||c>10||!Number.isInteger(c)||t<=0||t>1000||w<0||w>50)
    throw Error('INVALID_INVERSE');
  return n*size/(r*(mode==='surface'?c:t)*(1+w/100));
}
export function normalizeProjectLine(line){
  if(!line||typeof line!=='object')throw Error('INVALID_LINE');
  const {code,name,unit,quantity,base,packages,source,method,application,context}=line;
  if(!/^[A-Z0-9-]{3,48}$/.test(code)||typeof name!=='string'||name.length>160||
     !['kg','L','mL'].includes(unit)||!Number.isFinite(quantity)||quantity<=0||quantity>1e9||
     !Number.isFinite(base)||base<=0||base>quantity||
     !Array.isArray(packages)||!packages.length||packages.length>15)
    throw Error('INVALID_LINE');
  const safePacks=packages.map(p=>{
    if(!p||typeof p.format!=='string'||p.format.length>120||
       !Number.isInteger(p.count)||p.count<1||p.count>1e8)throw Error('INVALID_PACKAGE');
    return {format:p.format,count:p.count};
  });
  return {code,name,unit,quantity,base,packages:safePacks,
    source:typeof source==='string'&&/^https:\/\//.test(source)?source:'',
    method:typeof method==='string'?method.slice(0,300):'',
    application:typeof application==='string'?application.slice(0,120):'',
    context:typeof context==='string'?context.slice(0,200):''};
}
export function projectTotals(lines){
  if(!Array.isArray(lines)||lines.length>40)throw Error('PROJECT_LIMIT');
  const valid=lines.map(normalizeProjectLine);
  const totals={kg:0,L:0,mL:0};
  for(const line of valid)totals[line.unit]+=line.quantity;
  return {lines:valid,totals,items:valid.length,packs:valid.reduce((n,l)=>n+l.packages.reduce((x,p)=>x+p.count,0),0)};
}
export function quoteText(lines,title='NextGen — estimation de chantier'){
  const p=projectTotals(lines);
  return [String(title).slice(0,150),...p.lines.flatMap((l,i)=>[
    (i+1)+'. '+l.name+' — '+l.quantity.toFixed(2)+' '+l.unit,
    ...l.packages.map(x=>'   '+x.count+' × '+x.format),
    ...(l.application?['   '+l.application]:[]),
    ...(l.context?['   '+l.context]:[]),
    ...(l.source?['   '+l.source]:[])
  ]),'Estimation indicative — prix, disponibilité et livraison à confirmer par le vendeur.'].join('\n');
}

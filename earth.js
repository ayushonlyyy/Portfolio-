// 3D Earth: real satellite imagery on a globe that zooms from space down to streets.
// No API keys. Imagery: Esri World Imagery · Night lights: NASA GIBS · Names and roads: OpenFreeMap (OpenStreetMap).
const old=document.getElementById('earth-canvas'),$=i=>document.getElementById(i);
const LIB='https://cdn.jsdelivr.net/npm/maplibre-gl@5.24.2/dist/maplibre-gl';

const load=(tag,props)=>new Promise((ok,no)=>{const el=Object.assign(document.createElement(tag),props,{onload:ok,onerror:no});document.head.append(el)});
const raster=(url,maxzoom,attribution)=>({type:'raster',tiles:[url],tileSize:256,maxzoom,attribution});
const text=(id,filter,size,extra={})=>({id,type:'symbol',source:'osm','source-layer':'place',filter,...extra,
  layout:{'text-field':['coalesce',['get','name:en'],['get','name:latin'],['get','name']],'text-font':['Noto Sans Bold'],'text-size':size,'text-max-width':8},
  paint:{'text-color':'#fff','text-halo-color':'#000c','text-halo-width':1.4}});

const haze=k=>['interpolate',['linear'],['zoom'],0,k,5,k,7,0];
const STYLE={version:8,projection:{type:'globe'},
  glyphs:'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
  sources:{
    sat:raster('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',18,'Imagery © Esri, Maxar, Earthstar Geographics'),
    lights:raster('https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_Black_Marble/default/2016-01-01/GoogleMapsCompatible_Level8/{z}/{y}/{x}.png',8,'Night lights: NASA GIBS'),
    osm:{type:'vector',url:'https://tiles.openfreemap.org/planet',attribution:'OpenFreeMap © OpenMapTiles © OpenStreetMap'}
  },
  sky:{'atmosphere-blend':haze(.35)},
  light:{anchor:'map',position:[1.5,210,35]},
  layers:[
    {id:'sat',type:'raster',source:'sat'},
    {id:'lights',type:'raster',source:'lights',layout:{visibility:'none'},paint:{'raster-opacity':['interpolate',['linear'],['zoom'],6,1,10,0]}},
    // Roads only. Country border lines are deliberately left out.
    {id:'roads',type:'line',source:'osm','source-layer':'transportation',minzoom:8,
      filter:['match',['get','class'],['motorway','trunk','primary','secondary'],true,false],
      paint:{'line-color':'#ffe2a8','line-opacity':.55,'line-width':['interpolate',['exponential',1.5],['zoom'],8,.5,18,7]}},
    {id:'streets',type:'line',source:'osm','source-layer':'transportation',minzoom:13,
      filter:['match',['get','class'],['tertiary','minor','service'],true,false],
      paint:{'line-color':'#fff','line-opacity':.35,'line-width':['interpolate',['exponential',1.5],['zoom'],13,.5,18,4]}},
    {id:'road-names',type:'symbol',source:'osm','source-layer':'transportation_name',minzoom:13,
      layout:{'symbol-placement':'line','text-field':['coalesce',['get','name:en'],['get','name:latin'],['get','name']],'text-font':['Noto Sans Regular'],'text-size':11},
      paint:{'text-color':'#fff','text-halo-color':'#000c','text-halo-width':1.2}},
    text('countries',['==',['get','class'],'country'],['interpolate',['linear'],['zoom'],2,10,5,15],{minzoom:2,maxzoom:7}),
    text('cities',['==',['get','class'],'city'],['interpolate',['linear'],['zoom'],4,11,12,20],{minzoom:4,maxzoom:15}),
    text('towns',['match',['get','class'],['town','village','suburb','neighbourhood'],true,false],12,{minzoom:9})
  ]};

const CSS=`.earth-visual{display:block!important;overflow:hidden}
#globe{position:relative;z-index:2;width:100%;max-width:680px;aspect-ratio:1;margin:auto}
.globe-mode{position:absolute;z-index:3;top:12px;right:12px;display:flex;gap:4px;padding:4px;border-radius:99px;background:#0b0e17cc;border:1px solid #ffffff2e}
.globe-mode button,.globe-places button{border:0;border-radius:99px;background:none;color:#f0e9dc;font:600 11px 'Space Grotesk',sans-serif;cursor:pointer;padding:8px 12px}
.globe-mode button[aria-pressed=true]{background:#f0e9dc;color:#17171c}
.globe-places{position:relative;z-index:3;display:flex;flex-wrap:wrap;gap:6px;justify-content:center;padding:10px}
.globe-places button{border:1px solid #ffffff2e}
#globe .maplibregl-ctrl-attrib{font-size:9px}`;

const PLACES={Delhi:[77.209,28.6139],Mumbai:[72.8777,19.076],Tokyo:[139.6917,35.6895],'New York':[-74.006,40.7128],Paris:[2.3522,48.8566]};

async function start(){let box,map;try{
  await Promise.all([load('link',{rel:'stylesheet',href:LIB+'.css'}),load('script',{src:LIB+'.js'})]);
  document.head.append(Object.assign(document.createElement('style'),{textContent:CSS}));
  box=Object.assign(document.createElement('div'),{id:'globe'});old.before(box);old.style.display='none';
  // Zoom level at which the whole globe fills about 80% of the box.
  const home=()=>({center:[78,20],zoom:Math.log2(box.clientWidth*.8*Math.PI*Math.cos(20*Math.PI/180)/512),bearing:0,pitch:0});
  map=new maplibregl.Map({container:box,style:STYLE,...home(),maxZoom:18,cooperativeGestures:true,attributionControl:{compact:true}});
  map.getCanvas().setAttribute('aria-label','3D Earth. Drag or use arrow keys to move, plus and minus to zoom.');

  const mode=document.createElement('div');mode.className='globe-mode';mode.setAttribute('role','group');mode.setAttribute('aria-label','Day or night view');
  mode.innerHTML='<button type="button" data-m="day" aria-pressed="true">☀ Day</button><button type="button" data-m="night" aria-pressed="false">☾ Night</button>';
  box.append(mode);
  const setMode=night=>{
    map.setLayoutProperty('lights','visibility',night?'visible':'none');
    map.setPaintProperty('sat','raster-brightness-max',night?.28:1);
    map.setPaintProperty('sat','raster-saturation',night?-.45:0);
    map.setSky({'atmosphere-blend':haze(night?.08:.35)});
  };
  let night=false;
  mode.onclick=e=>{const b=e.target.closest('button');if(!b)return;night=b.dataset.m==='night';
    for(const x of mode.children)x.setAttribute('aria-pressed',x===b);
    if(map.getLayer('lights'))setMode(night)};
  map.once('style.load',()=>setMode(night));

  const still=matchMedia('(prefers-reduced-motion:reduce)').matches;
  const places=document.createElement('div');places.className='globe-places';
  for(const [name,center] of Object.entries(PLACES)){
    const b=Object.assign(document.createElement('button'),{type:'button',textContent:name});
    b.onclick=()=>map.flyTo({center,zoom:12.5,duration:still?0:4500,essential:true});
    places.append(b);
  }
  box.after(places);

  const z=$('earth-zoom');
  if(z){Object.assign(z,{min:0,max:18,step:.1});z.value=map.getZoom();z.addEventListener('input',()=>map.jumpTo({zoom:+z.value}))}
  const readout=()=>{const c=map.getCenter().wrap();
    $('earth-longitude').textContent=c.lng.toFixed(2)+'°';$('earth-latitude').textContent=c.lat.toFixed(2)+'°';
    if(z)z.value=map.getZoom()};
  map.on('move',readout);map.once('load',readout);

  let spin=!still,held=false,seen=true,last=0;
  $('earth-spin')?.addEventListener('click',()=>spin=!spin);
  $('earth-reset')?.addEventListener('click',()=>map.flyTo({...home(),duration:still?0:1800}));
  box.addEventListener('pointerdown',()=>held=true);
  addEventListener('pointerup',()=>held=false);addEventListener('pointercancel',()=>held=false);
  new IntersectionObserver(e=>{const v=e[0].isIntersecting;if(v&&!seen)requestAnimationFrame(tick);seen=v}).observe(box);
  const tick=t=>{const dt=Math.min(t-last,50);last=t;
    // Spin only while far out, so a city never drifts away while you look at it.
    if(spin&&seen&&!held&&!map.isMoving()&&map.getZoom()<3.5){const c=map.getCenter();map.jumpTo({center:[c.lng+dt*.004,c.lat]})}
    if(seen)requestAnimationFrame(tick)};
  requestAnimationFrame(tick);
}catch(e){console.warn('3D Earth unavailable, keeping the 2D globe',e);map?.remove();box?.remove();old.style.display=''}}
if(old)new IntersectionObserver((e,o)=>{if(e[0].isIntersecting){o.disconnect();start()}},{rootMargin:'600px'}).observe(old);

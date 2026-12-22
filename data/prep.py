import json,gzip,math,numpy as np,random
from PIL import Image
LAT0,LON0=37.42262,31.84710
MX=111320*math.cos(math.radians(LAT0)); MY=110980
def P(lat,lon): return (round((lon-LON0)*MX,2), round(-(lat-LAT0)*MY,2))   # x=east, z=south
def area(p): return 0.5*sum(p[i][0]*p[(i+1)%len(p)][1]-p[(i+1)%len(p)][0]*p[i][1] for i in range(len(p)))
def cen(p): return (sum(q[0] for q in p)/len(p),sum(q[1] for q in p)/len(p))
def inside(pt,p):
  x,y=pt;c=False;j=len(p)-1
  for i in range(len(p)):
    if (p[i][1]>y)!=(p[j][1]>y) and x<(p[j][0]-p[i][0])*(y-p[i][1])/(p[j][1]-p[i][1])+p[i][0]: c=not c
    j=i
  return c
def norm(p):
  if p[0]==p[-1]: p=p[:-1]
  q=[p[0]]
  for a in p[1:]:
    if math.dist(a,q[-1])>0.3:q.append(a)
  if len(q)>3 and math.dist(q[0],q[-1])<0.3:q.pop()
  return q if area(q)>0 else q[::-1]
def dseg(p,a,b):
  dx,dy=b[0]-a[0],b[1]-a[1];L=dx*dx+dy*dy
  t=0 if L==0 else max(0,min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/L))
  return math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy)
els=json.load(open('data/osm.json'))['elements']
seen=set();E=[]
for e in els:
  k=(e['type'],e['id'])
  if k not in seen: seen.add(k);E.append(e)
W={'trunk':9,'trunk_link':6,'primary':9,'secondary':8.5,'secondary_link':6,'tertiary':8,'tertiary_link':6,'residential':6.2,'unclassified':6,'living_street':5,'service':4.2,'track':3.2,'footway':2.4,'path':1.6,'pedestrian':5,'steps':2}
roads=[];areas=[];pois=[];osmb=[];water=[]
for e in E:
  t=e.get('tags',{})
  if e['type']=='node':
    if 'name' in t or 'amenity' in t or 'shop' in t:
      x,z=P(e['lat'],e['lon']); pois.append(dict(x=x,z=z,name=t.get('name') or t.get('brand') or '',kind=t.get('amenity') or t.get('shop') or t.get('place') or t.get('tourism') or t.get('office') or 'poi',brand=t.get('brand','')))
    continue
  if e['type']=='relation':
    for m in e.get('members',[]):
      if m.get('role')=='outer' and len(m.get('geometry',[]))>3 and m['geometry'][0]==m['geometry'][-1]:
        osmb.append((norm([P(g['lat'],g['lon']) for g in m['geometry']]),t))
    continue
  g=[P(q['lat'],q['lon']) for q in e.get('geometry',[])]
  if len(g)<2: continue
  if 'highway' in t:
    h=t['highway']; w=float(t['width']) if t.get('width','').replace('.','').isdigit() else W.get(h,5)
    if t.get('lanes','').isdigit() and int(t['lanes'])>=2 : w=max(w,int(t['lanes'])*3.4)
    if h in('footway','path','pedestrian') and g[0]==g[-1] and t.get('area')=='yes': areas.append(dict(k='plaza',p=norm(g),name=t.get('name','')));continue
    roads.append(dict(k=h,w=w,n=t.get('name',''),o=1 if t.get('oneway')=='yes' else 0,b=1 if t.get('bridge') else 0,s=t.get('surface',''),p=g));continue
  if 'waterway' in t: water.append(dict(k=t['waterway'],n=t.get('name',''),p=g));continue
  closed=g[0]==g[-1] and len(g)>3
  if not closed: continue
  p=norm(g);c=cen(p)
  if t.get('name'): pois.append(dict(x=round(c[0],1),z=round(c[1],1),name=t['name'],kind=t.get('amenity') or t.get('building') or t.get('leisure') or t.get('landuse') or 'poi',brand=t.get('brand',''),area=1))
  if 'building' in t: osmb.append((p,t))
  else:
    k=t.get('landuse') or t.get('leisure') or t.get('natural') or t.get('amenity')
    if k: areas.append(dict(k=k,p=p,name=t.get('name','')))
print('osm b',len(osmb),'roads',len(roads),'areas',len(areas))
for r in roads:
  if r['n']=='' and r['k']=='secondary' and all(-60<q[0]<140 and -1000<q[1]<420 for q in r['p']): r['n']='Seyit Harun Bulvarı'
SH=[r for r in roads if 'arun' in r['n']]; print({(r['n'],r['o'],r['k'],r['w']) for r in SH})
mainr=[r for r in roads if r['k'] in('secondary','tertiary','primary') ]
def seggrid(rs,cell=60):
  G={}
  for r in rs:
    for a,b in zip(r['p'],r['p'][1:]):
      n=int(math.dist(a,b)//cell)+1
      for i in range(n+1):
        x=a[0]+(b[0]-a[0])*i/n;y=a[1]+(b[1]-a[1])*i/n
        G.setdefault((int(x//cell),int(y//cell)),set()).add((tuple(a),tuple(b)))
  return G
Gm,Gs=seggrid(mainr),seggrid(SH)
def dist(G,p,cell=60):
  cx,cy=int(p[0]//cell),int(p[1]//cell);m=999
  for i in range(-1,2):
    for j in range(-1,2):
      for a,b in G.get((cx+i,cy+j),()): m=min(m,dseg(p,a,b))
  return m
B=[(p,t) for p,t in osmb if abs(area(p))>8]
og={}
for i,(p,t) in enumerate(B):
  c=cen(p);og.setdefault((int(c[0]//100),int(c[1]//100)),[]).append(i)
nO=len(B)
def hits(p):
  c=cen(p);k=(int(c[0]//100),int(c[1]//100))
  for i in range(-2,3):
    for j in range(-2,3):
      for bi in og.get((k[0]+i,k[1]+j),()):
        q=B[bi][0]
        if inside(c,q) or inside(cen(q),p): return True
  return False
fuel=[a for a in areas if a['k']=='fuel' and 'Bilir' in a['name']]; print('fuel poly',fuel)
for l in gzip.open('data/ms.csv.gz','rt'):
  f=json.loads(l);r=f['geometry']['coordinates'][0]
  if not(31.815<r[0][0]<31.88 and 37.395<r[0][1]<37.45): continue
  p=norm([P(y,x) for x,y in r])
  if len(p)<3 or abs(area(p))<14 or hits(p): continue
  B.append((p,{}))
def clip(p,nx,ny,d): # keep n.x<=d
  o=[]
  for i in range(len(p)):
    a,b=p[i],p[(i+1)%len(p)];da=a[0]*nx+a[1]*ny-d;db=b[0]*nx+b[1]*ny-d
    if da<=0:o.append(a)
    if (da<0<db) or (db<0<da):
      t=da/(da-db);o.append((round(a[0]+t*(b[0]-a[0]),2),round(a[1]+t*(b[1]-a[1]),2)))
  return o
out=[]
for i,(p,t) in enumerate(B):
  A=abs(area(p));c=cen(p);rnd=random.Random(int(c[0]*7)*7919+int(c[1]*13))
  if fuel and (inside(c,fuel[0]['p'])): print('skip in fuel',c,A); continue
  dm,ds=dist(Gm,c),dist(Gs,c); bt=t.get('building','yes');nm=t.get('name','');am=t.get('amenity','')
  kind=None
  if am=='place_of_worship' or bt in('mosque','religious'): kind='mosque'
  elif am in('school','university','kindergarten','college') or bt in('school','university','dormitory'): kind='school'
  elif am in('hospital','clinic','townhall','courthouse','police','community_centre','government','bus_station') or bt in('public','government','civic','hospital','sports_centre'): kind='public'
  elif bt in('industrial','warehouse','hangar') : kind='industrial'
  if kind is None and nm:
    if 'Pazar' in nm or 'Halısaha' in nm: kind='public';t=dict(t);t['building:levels']='1'
    elif 'Salon' in nm or 'Düğün' in nm: kind='public';t=dict(t);t['building:levels']='2'
    elif 'Tapu' in nm: kind='public'
  town=c[1]<360 and c[1]>-1000 and abs(c[0])<900   # new-town apartment district
  north=c[1]<340
  if kind is None:
    if ds<62 and north and A>150: kind='apt'
    elif A>900 and (c[0]<-1900 or c[1]>2500 or c[1]<-1900): kind='industrial'
    elif A<38: kind='shed'
    elif A>240 and town: kind='apt'
    elif A>200 and dm<45: kind='apt'
    elif A>330: kind='apt'
    else: kind='house'
  if t.get('building:levels','').isdigit(): fl=int(t['building:levels'])
  elif kind=='apt': fl=rnd.choice([7,8,8,8,9]) if ds<62 and north else (rnd.choice([5,6,6,7]) if town and A>240 else rnd.choice([3,4,4,5]))
  elif kind=='house': fl=rnd.choice([2,2,3]) if dm<30 else rnd.choice([1,1,2,2,2,3])
  elif kind=='school': fl=3 
  elif kind=='public': fl=4
  elif kind=='shed': fl=1
  else: fl=1 if kind!='mosque' else 2
  parts=[p]
  if kind=='apt' and A>420:
    # principal axis via longest edge
    e=max(range(len(p)),key=lambda q:math.dist(p[q],p[(q+1)%len(p)]));a,b=p[e],p[(e+1)%len(p)]
    L=math.dist(a,b);ux,uy=(b[0]-a[0])/L,(b[1]-a[1])/L
    pr=[q[0]*ux+q[1]*uy for q in p];lo,hi=min(pr),max(pr);n=max(1,round((hi-lo)/19))
    if n>1:
      parts=[]
      for s in range(n):
        d0=lo+(hi-lo)*s/n;d1=lo+(hi-lo)*(s+1)/n
        q=clip(clip(p,ux,uy,d1),-ux,-uy,-d0)
        if len(q)>2 and abs(area(q))>30: parts.append(norm(q))
  for s,q in enumerate(parts):
    f=fl if s==0 else max(2,fl+(rnd.choice([-1,0,0,0,1]) if 'building:levels' not in t else 0))
    out.append(dict(p=q,f=f,k=kind,n=nm if s==0 else '',m=1 if dm<34 or ds<62 else 0,sh=1 if ds<62 else 0))
for b in out:
  b['lm']=1 if b['k']=='mosque' or b['n'] in('Seydişehir Belediyesi Binası',) else 0
for q in pois:
  if 'Hükümet Kona' in q['name'] or 'Otogar' in q['name']:
    cand=sorted(out,key=lambda b:math.dist(cen(b['p']),(q['x'],q['z'])));b=[b for b in cand[:12] if abs(area(b['p']))>150][0];b['n']=q['name'];b['k']='public';b['lm']=1;print('LM',q['name'],cen(b['p']),area(b['p']))
areas.append(dict(k='park',p=[(-100,604),(-22,600),(-2,640),(-4,690),(-30,712),(-92,706),(-108,660)],name='Seyyid Harun Külliyesi')) # KULLIYE
print('buildings',len(out)); 
from collections import Counter; print(Counter(b['k'] for b in out))
# DEM
Z=12;X0,Y0,NX,NY=2408,1585,5,6
dem=np.zeros((NY*256,NX*256),np.float32);sat=Image.new('RGB',(NX*256,NY*256))
for i in range(NX):
  for j in range(NY):
    a=np.asarray(Image.open(f'data/dem/12_{X0+i}_{Y0+j}.png').convert('RGB')).astype(np.float32)
    dem[j*256:(j+1)*256,i*256:(i+1)*256]=a[...,0]*256+a[...,1]+a[...,2]/256-32768
    sat.paste(Image.open(f'data/sat/{X0+i}_{Y0+j}.jpg'),(i*256,j*256))
def pix(lat,lon,z=Z,x0=X0,y0=Y0):
  n=2**z*256;return (lon+180)/360*n-x0*256,(1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*n-y0*256
def blur(a,s):
  r=int(3*s);k=np.exp(-np.arange(-r,r+1)**2/(2*s*s));k/=k.sum()
  a=np.apply_along_axis(lambda m:np.convolve(np.pad(m,r,'edge'),k,'valid'),0,a)
  return np.apply_along_axis(lambda m:np.convolve(np.pad(m,r,'edge'),k,'valid'),1,a)
ds_=blur(dem,2.6)
N=321;S=20.0
g=np.zeros((N,N),np.float32)
def samp(a,px,py):
  x=int(px-.5);y=int(py-.5);fx=px-.5-x;fy=py-.5-y
  return (a[y,x]*(1-fx)+a[y,x+1]*fx)*(1-fy)+(a[y+1,x]*(1-fx)+a[y+1,x+1]*fx)*fy
for j in range(N):
  for i in range(N):
    x=(i-160)*S;z=(j-160)*S;g[j,i]=samp(ds_,*pix(LAT0-z/MY,LON0+x/MX))
base=float(g[160,160]);g-=base;print('base elev',base,'range',g.min(),g.max())
g.astype('<f4').tofile('public/data/near.bin')
# far grid (every 4 px)
far=blur(dem,1.2)[2::4,2::4]-base;print('far',far.shape,far.min(),far.max());far.astype('<f4').tofile('public/data/far.bin')
n=2**Z*256
def ll(px,py):
  lon=(px+X0*256)/n*360-180;lat=math.degrees(math.atan(math.sinh(math.pi*(1-2*(py+Y0*256)/n))));return P(lat,lon)
fa=ll(0,0);fb=ll(NX*256,NY*256)
sat.save('public/data/sat_far.jpg',quality=90)
s2=Image.new('RGB',(4*256,5*256))
for i in range(4):
  for j in range(5): s2.paste(Image.open(f'data/sat/z14_{9640+i}_{6351+j}.jpg'),(i*256,j*256))
s2.save('public/data/sat_near.jpg',quality=92)
n14=2**14*256
def ll14(px,py):
  lon=(px+9640*256)/n14*360-180;lat=math.degrees(math.atan(math.sinh(math.pi*(1-2*(py+6351*256)/n14))));return P(lat,lon)
na,nb=ll14(0,0),ll14(1024,1280)
json.dump(dict(origin=[LAT0,LON0],elev=base,near=dict(n=N,step=S,min=-3200),far=dict(w=far.shape[1],h=far.shape[0],x0=fa[0],z0=fa[1],x1=fb[0],z1=fb[1]),satNear=dict(x0=na[0],z0=na[1],x1=nb[0],z1=nb[1]),buildings=out,roads=roads,areas=areas,water=water,pois=pois),open('public/data/city.json','w'),ensure_ascii=False,separators=(',',':'))
for b in out:
  c=cen(b['p'])
  if math.hypot(*c)<75: print([round(v) for v in c],round(abs(area(b['p']))),b['k'],b['f'],b['n'])
print([ (a['k'],len(a['p'])) for a in areas if math.hypot(*cen(a['p']))<300], Counter(a['k'] for a in areas))
for q in pois:
  if any(s in q['name'] for s in('Harun Vel','Belediyesi Binası','Hükümet','Otogar','Bilir','Kaymakaml','Müzesi','Hastanesi')): print(q)

import json,subprocess,concurrent.futures as cf,os
T={'asphalt':'asphalt_02','pave':'concrete_pavement_02','brickpave':'herringbone_pavement_03','plaster':'painted_plaster_wall','roof':'clay_roof_tiles_02','grass':'leafy_grass','dirt':'gravel_ground_01','stone':'plaster_stone_wall_01','bark':'bark_brown_02'}
def j(u): return json.loads(subprocess.check_output(['curl','-s','-A','three-proto',u]))
def one(kv):
  k,a=kv; f=j('https://api.polyhaven.com/files/'+a); out=[]
  for m,s in(('Diffuse','d'),('nor_gl','n'),('Rough','r')):
    if m in f:
      u=f[m]['1k']['jpg']['url']; subprocess.run(['curl','-s','-A','three-proto','-o',f'public/tex/{k}_{s}.jpg',u]); out.append(m)
  return k,a,out
def hd(kv):
  k,a=kv; f=j('https://api.polyhaven.com/files/'+a); u=f['hdri']['2k']['hdr']['url']; subprocess.run(['curl','-s','-A','three-proto','-o',f'public/tex/{k}.hdr',u]); return k,a
H={'day':'kloofendal_48d_partly_cloudy_puresky','sunset':'belfast_sunset_puresky','night':'qwantani_moon_noon_puresky'}
with cf.ThreadPoolExecutor(12) as ex:
  for r in list(ex.map(one,T.items()))+list(ex.map(hd,H.items())): print(r)

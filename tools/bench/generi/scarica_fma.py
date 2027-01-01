"""Scarica circa 880 estratti FMA (al massimo 50 per genere, un brano per artista) senza prendere l'archivio intero da 93 GB.
In più, fino a 3 per artista e con artisti non presenti sopra: 128 brani di funk vero (niente elettronica né hip hop) in fma_funk/<artista>-<brano>.mp3 e 90 con etichetta elettronica in fma_funk_el/; circa 2900 brani degli altri generi in fma_piu/.
Uso: python scarica_fma.py <cartella dati>   (serve: pip install remotezip pandas)"""
import sys
import re,ast,os,time
import pandas as pd
from remotezip import RemoteZip
from concurrent.futures import ThreadPoolExecutor
D=sys.argv[1]; B='https://os.unil.cloud.switch.ch/fma/'
if not os.path.exists(D+'/fma/meta/fma_metadata/tracks.csv'):
    with RemoteZip(B+'fma_metadata.zip') as z: z.extract('fma_metadata/tracks.csv',D+'/fma/meta')
t=pd.read_csv(D+'/fma/meta/fma_metadata/tracks.csv',index_col=0,header=[0,1],low_memory=False)
G=t[('track','genres_all')].map(ast.literal_eval); top=t[('track','genre_top')]; art=t[('artist','id')]; tit=t[('track','title')].fillna('')
L=t[('track','duration')]>=35; t0=time.time()
has=lambda *i: G.map(lambda g: any(x in g for x in i)); T=lambda n: top==n
Q={'classical':T('Classical')&~has(187,322),'jazz':T('Jazz')&~has(74,97),'swing':has(179),'blues':T('Blues'),'reggae':has(79)&~has(38),'latino':has(46,504,502)&~has(38,12,21),
 'valzer':tit.str.contains(r'\b(?:waltz|valse|vals|valzer|walzer)\b',case=False,regex=True),'techno':has(181)&~has(38),'house':has(182)&~has(38),'dnb':has(337),'hiphop':T('Hip-Hop'),'rock':T('Rock')&~has(27,53),'metal':has(31),
 'pop':T('Pop'),'disco':has(11),'country':T('Country'),'folk':T('Folk'),'ambient':has(107)&~has(38,1),'parlato':T('Spoken')}
jobs=[];used=set()
for k,q in Q.items():
    d=t[q&L].sample(frac=1,random_state=7); a=art[d.index]; d=d[~a.duplicated()]; ids=[i for i in d.index if i not in used][:50]; used|=set(ids); jobs+=[(k,i) for i in ids]; os.makedirs(f'{D}/fma/audio/{k}',exist_ok=True); print(k,len(ids),end='; ')
nuovi=~art.isin(set(art[list(used)]))&L; jobs=[(f'{D}/fma/audio/{k}/{i:06d}.mp3',i) for k,i in jobs]
for k,q in {'funk':has(19)&~has(15,21),'funk_el':has(19)&has(15)&~has(21)}.items():
    f=t[q&nuovi].sample(frac=1,random_state=11); a=art[f.index]; f=f[a.groupby(a).cumcount()<3]; os.makedirs(f'{D}/fma_{k}',exist_ok=True); print(k,len(f),end='; ')
    jobs+=[(f'{D}/fma_{k}/{int(art[i]):06d}-{i:06d}.mp3',i) for i in f.index]
# altri brani per i generi, fino a 220 l'uno e 2 per artista; fma/artisti.json serve a non avere lo stesso artista in allenamento e in verifica
usati={i for _,i in jobs}; Q5={k:q for k,q in Q.items() if k not in('parlato','valzer','swing')}
Q5['house']&=~has(11,19); Q5['techno']&=~has(11,19); Q5['disco']&=~has(181,182); Q5['hiphop']&=~has(19); Q5['funk']=has(19)&~has(15,21); Q5['funk_el']=has(19)&has(15)&~has(21)
for k,q in Q5.items():
    d=t[q&L&~t.index.isin(usati)].sample(frac=1,random_state=21); a=art[d.index]; d=d[a.groupby(a).cumcount()<2]; ids=list(d.index)[:220]; usati|=set(ids); print(k,len(ids),end='; ')
    os.makedirs(f'{D}/fma_piu/{k}',exist_ok=True); jobs+=[(f'{D}/fma_piu/{k}/{int(art[i]):06d}-{i:06d}.mp3',i) for i in ids]
import json; json.dump({f'{i:06d}':int(art[i]) for i in usati},open(f'{D}/fma/artisti.json','w'))
def w(js):
    with RemoteZip('https://os.unil.cloud.switch.ch/fma/fma_large.zip') as z:
        for o,i in js:
            if os.path.exists(o): continue
            try: open(o,'wb').write(z.read(f'fma_large/{i//1000:03d}/{i:06d}.mp3'))
            except Exception as e: print('no',o,repr(e)[:80])
with ThreadPoolExecutor(8) as p: list(p.map(w,[jobs[j::8] for j in range(8)]))
print(len(jobs),time.time()-t0)

"""Генератор фонового відео для головної сторінки (frontend/public/video).

Малює абстрактні червоні світлові плями й боке на темному тлі, безшовний цикл 12 с.
Запуск:  python3 scripts/generate-hero-video.py /tmp/master.mkv
Далі кодування (команди в коментарі внизу файлу). Потрібні numpy і ffmpeg.
"""
import numpy as np, subprocess, sys
W,H,FPS,T = 640,360,25,12.0
N=int(FPS*T)
rng=np.random.default_rng(9)
yy,xx=np.mgrid[0:H,0:W].astype(np.float32)
# large glows: (cx,cy,ax,ay,kx,ky,phase,radius,color,intensity)
glows=[]
pal=[(0.65,0.02,0.02),(0.45,0.0,0.02),(0.85,0.12,0.08),(0.3,0.0,0.0),(0.7,0.05,0.12)]
for i in range(6):
    glows.append(dict(cx=rng.uniform(0.1,0.9)*W, cy=rng.uniform(0.15,0.85)*H, ax=rng.uniform(40,110), ay=rng.uniform(25,70),
        kx=rng.choice([1,1,2]), ky=rng.choice([1,2]), px=rng.uniform(0,6.28), py=rng.uniform(0,6.28),
        r=rng.uniform(70,150), c=np.array(pal[i%len(pal)],np.float32), a=rng.uniform(0.16,0.34)))
# bokeh discs drifting upward
bok=[]
for i in range(46):
    bok.append(dict(x=rng.uniform(0,W), y=rng.uniform(0,H), r=rng.uniform(3,14), n=int(rng.choice([1,1,2])),
        sway=rng.uniform(5,25), k=int(rng.choice([1,2,3])), ph=rng.uniform(0,6.28), a=rng.uniform(0.05,0.2),
        c=np.array([1.0, rng.uniform(0.25,0.6), rng.uniform(0.25,0.5)],np.float32)))
base=np.zeros((H,W,3),np.float32); base[...,0]=0.035; base[...,1]=0.008; base[...,2]=0.01
vign=1-0.55*(((xx-W/2)/(W/2))**2*0.6+((yy-H/2)/(H/2))**2*0.8); vign=np.clip(vign,0.25,1)[...,None]
out=sys.argv[1]
ff=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r',str(FPS),'-i','-',
    '-c:v','ffv1',out],stdin=subprocess.PIPE)
for f in range(N):
    th=2*np.pi*f/N
    img=base.copy()
    for g in glows:
        x=g['cx']+g['ax']*np.sin(g['kx']*th+g['px']); y=g['cy']+g['ay']*np.sin(g['ky']*th+g['py'])
        pulse=0.85+0.15*np.sin(th*2+g['px'])
        d=np.exp(-((xx-x)**2+(yy-y)**2)/(2*g['r']**2))
        img+=d[...,None]*g['c']*g['a']*pulse
    for b in bok:
        span=H+60
        y=(b['y']-b['n']*span*f/N)%span-30
        x=b['x']+b['sway']*np.sin(b['k']*th+b['ph'])
        r=b['r']; x0,x1=int(max(0,x-r-3)),int(min(W,x+r+4)); y0,y1=int(max(0,y-r-3)),int(min(H,y+r+4))
        if x1<=x0 or y1<=y0: continue
        sx,sy=xx[y0:y1,x0:x1],yy[y0:y1,x0:x1]
        dist=np.sqrt((sx-x)**2+(sy-y)**2)
        disc=np.clip((r-dist)/2.0+0.5,0,1)*(0.7+0.3*np.clip(dist/r,0,1))  # soft disc, brighter rim
        tw=0.6+0.4*np.sin(b['k']*th*2+b['ph'])
        img[y0:y1,x0:x1]+=disc[...,None]*b['c']*b['a']*tw
    img*=vign
    img=1-np.exp(-img*1.6)  # tone map
    ff.stdin.write((np.clip(img,0,1)**(1/1.1)*255).astype(np.uint8).tobytes())
ff.stdin.close(); ff.wait()
print('frames',N)

# Кодування з майстер-файлу (1280x720, без звуку):
#   ffmpeg -i master.mkv -vf scale=1280:720:flags=lanczos,format=yuv420p -c:v libx264 -preset slow -crf 24 -movflags +faststart -an public/video/hero.mp4
#   ffmpeg -i master.mkv -vf scale=1280:720:flags=lanczos,format=yuv420p -c:v libvpx-vp9 -b:v 0 -crf 36 -row-mt 1 -an public/video/hero.webm
#   ffmpeg -i master.mkv -frames:v 1 -vf scale=1280:720:flags=lanczos -q:v 4 public/video/hero-poster.jpg

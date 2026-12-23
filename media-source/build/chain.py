# Joins the shots into one loop that ends on its own first picture.
import subprocess,sys,glob,os
F=.4; H='work/hov/'
def chain(name,trans='fade'):
    parts=sorted(glob.glob(H+f'seg/{name}-*.mp4')); first=H+f'seg/{name}-first.png'
    subprocess.run(['ffmpeg','-v','error','-y','-i',parts[0],'-frames:v','1',first],check=True)
    d=[float(subprocess.run(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',p],capture_output=True,text=True).stdout) for p in parts]
    a=[]; f=''
    for p in parts: a+=['-i',p]
    a+=['-loop','1','-framerate','24','-t','0.4167','-i',first]; n=len(parts)+1
    for i in range(n): f+=f'[{i}]format=yuv420p,setsar=1,settb=1/24,setpts=PTS-STARTPTS,fps=24[s{i}];'
    at=0; prev='s0'
    for i in range(1,n):
        at+=d[i-1]-F; f+=f'[{prev}][s{i}]xfade=transition={trans}:duration={F}:offset={at:.3f}[x{i}];'; prev=f'x{i}'
    subprocess.run(['ffmpeg','-v','error','-y',*a,'-filter_complex',f.rstrip(';'),'-map',f'[{prev}]','-r','24','-c:v','libx264','-crf','12',H+f'{name}.mp4'],check=True)
    out=H+f'../depth/f/{name}h'; os.makedirs(out,exist_ok=True)
    for x in glob.glob(out+'/*'): os.remove(x)
    subprocess.run(['ffmpeg','-v','error','-y','-i',H+f'{name}.mp4','-q:v','2',out+'/%03d.jpg'],check=True); print(name,round(sum(d)-F*(n-2)+.0167,2),'s',len(os.listdir(out)),'frames')
for n in ['kontiki','eidsvoll','delta','selpak']: chain(n)
chain('facematik','fadewhite')

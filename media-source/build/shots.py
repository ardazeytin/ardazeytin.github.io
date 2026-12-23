import subprocess, sys
from concurrent.futures import ThreadPoolExecutor
R='./'; S='work/'
G=R+'src/assets/glitch/'; P=R+'src/assets/projects/'; T=R+'src/assets/stills/'; W=R+'public/media/window/'; M=S+'glitch/m/'; O=S+'originals/'
X='-an -r 24 -c:v libx264 -crf 12 -preset veryfast -pix_fmt yuv420p'.split(); FIT='scale=1280:720:flags=lanczos,setsar=1'
def run(inp,vf,t,out): subprocess.run(['ffmpeg','-v','error','-y',*inp,'-vf',vf,'-t',str(t),*X,S+f'hov/seg/{out}.mp4'],check=True)
def push(src,t,a,b,fx,fy,out):
    n=round(t*24); run(['-i',src],f"scale=5120:2880:force_original_aspect_ratio=increase:flags=lanczos,crop=5120:2880,zoompan=z='{a}+({b}-{a})*on/{n}':x='(iw-iw/zoom)*{fx}':y='(ih-ih/zoom)*{fy}':d={n}:s=1280x720:fps=24,setsar=1",t,out)
def look(src,start,turn,t,pitch,out):
    run(['-loop','1','-framerate','24','-i',src],f"scale=3840:1920,scroll=h={turn/360/(t*24):.6f}:hpos={(start/360)%1:.4f},v360=e:rectilinear:h_fov=92:v_fov=60.4:pitch={pitch}:w=1280:h=720:interp=lanczos,setsar=1",t,out)
def cut(src,at,t,vf,out): run(['-ss',str(at),'-i',src],vf+','+FIT,t,out)
jobs=[
 (push,G+'kontiki-whales.jpg',2.4,1,1.08,.4,.4,'kontiki-1'),(look,W+'kontiki-raft-360.jpg',78,62,3.4,2,'kontiki-2'),(push,G+'kontiki-under.jpg',1.8,1.12,1,.5,.3,'kontiki-3'),(look,W+'kontiki-office-360.jpg',-10,40,2.6,-6,'kontiki-4'),
 (push,G+'eidsvoll-manor.jpg',2.2,1,1.08,.4,.5,'eidsvoll-1'),(look,W+'eidsvoll-hall.jpg',-62,48,3.2,0,'eidsvoll-2'),(cut,M+'ei-cook.mp4',.6,3.8,'crop=2200:1238:0:170','eidsvoll-3'),
 (push,G+'delta-eva.jpg',2.2,1,1.07,.3,.3,'delta-1'),(run,['-loop','1','-framerate','24','-i',M+'de-pano.jpg'],"scale=2202:720:flags=lanczos,crop=1280:720:x='(iw-1280)*(0.1+0.75*t/2.8)':y=0,setsar=1",2.8,'delta-2'),(cut,M+'de-process.mp4',2.4,3.2,'setpts=PTS/1.4,crop=966:543:0:60','delta-3'),(cut,M+'de-eva.mp4',1,2.2,'null','delta-4'),
 (push,P+'facematik-product-photo-3.jpg',2.2,1,1.09,.5,.4,'facematik-1'),(push,P+'facematik-product-photo-1.jpg',2.4,1.09,1,.5,.4,'facematik-2'),(push,P+'facematik-product-photo-2.jpg',2.4,1,1.09,.5,.4,'facematik-3'),
 (cut,O+'selpak.mp4',49.7,2.4,'null','selpak-1'),(cut,O+'selpak.mp4',8,2.2,'null','selpak-2'),(cut,O+'selpak.mp4',28.4,2.6,'null','selpak-3'),(cut,O+'selpak.mp4',33,2.2,'null','selpak-4')]
pick=sys.argv[1:]
with ThreadPoolExecutor(4) as e: list(e.map(lambda j:j[0](*j[1:]),[j for j in jobs if not pick or j[-1] in pick]))

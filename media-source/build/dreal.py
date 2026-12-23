import subprocess
R='./'; H='work/hov/'; T=R+'src/assets/stills/'; C='crop=610:1174:15:140'
for src,crop,a,b,n,fy,i in [(R+'public/media/window/dreal.jpg','null',1,1.03,82,.5,1),(T+'dreal-hippodrome.jpg',C,1,1.12,50,.7,2),(T+'dreal-palace.jpg',C,1.12,1,50,.3,3),(T+'dreal-galata.jpg',C,1,1.12,54,.2,4)]:
    subprocess.run(['ffmpeg','-v','error','-y','-i',src,'-vf',f"{crop},scale=2160:4160:flags=lanczos,zoompan=z='{a}+({b}-{a})*on/{n}':x='(iw-iw/zoom)*.5':y='(ih-ih/zoom)*{fy}':d={n}:s=540x1040:fps=24,setsar=1,format=yuv420p",'-frames:v',str(n),'-r','24','-c:v','libx264','-crf','12',H+f'seg/dreal-{i}.mp4'],check=True)
s=open(H+'chain.py').read(); exec(s[:s.index("for n in ['kontiki'")]+"chain('dreal')\n")

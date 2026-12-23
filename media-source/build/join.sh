O=public/media/window; c=$1
D="scale=1280:360:flags=bicubic,gblur=sigma=1.2"
ffmpeg -v error -y -framerate 24 -i f/${c}h/%03d.jpg -framerate 24 -i d/${c}h/%03d.pgm -filter_complex "[1]${D},format=yuv420p[d];[0]scale=out_range=tv,format=yuv420p[c];[c][d]vstack,setsar=1" -an -c:v libx264 -preset slow -crf 26 -threads 4 -pix_fmt yuv420p -movflags +faststart $O/$c.mp4
ffmpeg -v error -y -i f/${c}h/001.jpg -i d/${c}h/001.pgm -filter_complex "[1]${D},format=yuvj420p[d];[0]format=yuvj420p[c];[c][d]vstack" -frames:v 1 -q:v 3 $O/$c.jpg

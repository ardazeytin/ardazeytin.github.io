# Media source

Full-quality originals behind the project videos, kept in case the studios’ websites disappear. The clips stay on this computer only: `.gitignore` keeps them out of the public repository, so back them up yourself.

- `fitxr/`: two films from fitxr.com, saved December 2026
- `glitch/`: clips from Glitch Studios' case studies, saved through the Internet Archive
- `build/`: the scripts that cut the header loops (ffmpeg) and estimate their depth (Depth Anything V2). Run them from the top folder of the repository; `work/` stands for a folder of your own with the raw clips.

The finished loops are in `public/media/window/`: the picture is in the top two thirds of each frame and its depth is below. Phone videos have no depth.

The original Canoe, Beatmodeon and Selpak films are in this repository's git history under `assets/videos/`.

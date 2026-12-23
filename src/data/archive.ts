export interface ArchiveItem { title: string; year: string; note: string; /** Turkish note, and title where it is not a name. */ tr?: string; titleTr?: string; href?: string; }

const film = (name: string) => `/media/film/${name}.mp4`;

export const archive: ArchiveItem[] = [
  { title: 'HoloLens game prototype', year: '2017', note: 'Mixed reality, made as a Microsoft Student Partner', tr: 'Karma gerçeklik, Microsoft Student Partner iken yaptım', titleTr: 'HoloLens oyun prototipi', href: film('holoshoot-course-project-2017') },
  { title: 'Mr. P', year: '2017', note: 'Third-person PC platformer, modelled in Blender', tr: 'Üçüncü şahıs PC platform oyunu, modelleri Blender’da', href: film('mr-p-course-project-2018') },
  { title: 'Magic Arena Online', year: '2016', note: 'Third-person multiplayer arena game', tr: 'Üçüncü şahıs çok oyunculu arena oyunu', href: film('magic-arena-online-vr') },
  { title: 'Dungeon Online', year: '2016', note: 'Top-down multiplayer shooter on Photon', tr: 'Photon ile kuşbakışı çok oyunculu nişancı oyunu' },
  { title: 'Steam Ball', year: '2016', note: '3D platformer for Windows 10', tr: 'Windows 10 için 3D platform oyunu', href: 'https://www.microsoft.com/store/productId/9NBLGGH4T5QP' },
  { title: 'Warrior', year: '2016', note: '3D character model', tr: '3D karakter modeli', href: 'https://www.youtube.com/watch?v=S41thqtGX-g' },
  { title: 'Zombie', year: '2016', note: '3D character animation', tr: '3D karakter animasyonu', href: 'https://www.youtube.com/watch?v=9Jf4Fc_TDGc' },
  { title: 'Vehicle Repair Management System', year: '2016', note: 'Software specification and design document', tr: 'Yazılım gereksinim ve tasarım dokümanı', titleTr: 'Araç Onarım Yönetim Sistemi' },
  { title: 'Bestaurant', year: '2016', note: 'Software project management document', tr: 'Yazılım proje yönetimi dokümanı' },
  { title: 'Teknoseyir 2.0', year: '2014', note: 'Social app for Windows and Windows Phone', tr: 'Windows ve Windows Phone için sosyal uygulama', href: 'https://www.microsoft.com/store/apps/9nblggh1zzdr' },
  { title: 'Download Upload Time Calculator', year: '2014', note: 'Utility for Windows and Windows Phone', tr: 'Windows ve Windows Phone için yardımcı uygulama', href: 'https://www.microsoft.com/store/productId/9WZDNCRDNMTV' },
];

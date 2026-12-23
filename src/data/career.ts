export const linkedin = 'https://www.linkedin.com/in/arda-zeytin-0b0ab187/';

export const place = 'Türkiye';

/** How I work, shown beside the email address. */
export const terms = [
  { en: ['Work', 'Contract and project-based'], tr: ['Çalışma şekli', 'Sözleşmeli ve proje bazlı'] },
  { en: ['Role', 'Lead or hands-on Unity engineer'], tr: ['Rol', 'Ekip lideri veya geliştirici'] },
  { en: ['Where', `Remote, from ${place} (UTC+3)`], tr: ['Konum', `${place}, uzaktan (UTC+3)`] },
  { en: ['Availability', 'Open to new projects now'], tr: ['Uygunluk', 'Yeni projelere hemen açığım'] },
];

/** Short excerpts from recommendations on LinkedIn, word for word, with a Turkish translation. */
export const praise = [
  { quote: 'He’s great at optimizing device performance.', name: 'Riccardo Tramma', who: 'Managed Arda at FitXR', tr: ['Cihaz performansını optimize etmekte çok başarılı.', 'FitXR’da Arda’nın yöneticisi'] },
  { quote: 'He has been a great asset to several of our projects.', name: 'Sami Hamid', who: 'XR producer, managed Arda', tr: ['Birçok projemize büyük katkı sağladı.', 'XR yapımcısı, Arda’nın yöneticisi'] },
  { quote: 'His leadership, technical depth, and calm problem-solving made a big difference to our team.', name: 'Mehmet Can Çiçek', who: 'Software engineer on Arda’s team', tr: ['Liderliği, teknik derinliği ve sakin problem çözme yaklaşımı ekibimiz için büyük fark yarattı.', 'Arda’nın ekibinde yazılım mühendisi'] },
];

export interface Job {
  /** 'YYYY-MM'. Leave out `end` while the job is current. */
  start: string; end?: string; contract?: boolean; place: string; role: string; text: string; /** Turkish text. Job titles stay as they are, except student ones. */ tr?: string; roleTr?: string;
}

/** Engineers led at Virtual Projects. */
export const teamLed = 10;

/** Newest first. The title, years and durations across the site come from this list. */
export const career: Job[] = [
  { start: '2026-03', contract: true, place: 'Playops', role: 'Lead Unity Engineer',
    text: 'Lead Unity engineering and shared game technology at an AI- and data-driven mobile game studio. Take game features from concept to live release, design architecture and production tools that several games share, and set technical direction with backend, product and QA. Also lead release and quality practices, from automated workflows to testing on real devices.', tr: 'Yapay zekâ ve veri odaklı bir mobil oyun stüdyosunda Unity mühendisliğine ve ortak oyun teknolojisine liderlik ediyorum. Oyun özelliklerini fikirden canlı sürüme taşıyor, birden çok oyunun paylaştığı mimariyi ve üretim araçlarını tasarlıyor, backend, ürün ve QA ekipleriyle teknik yönü belirliyorum. Otomatik iş akışlarından gerçek cihaz testlerine kadar sürüm ve kalite süreçlerini de yönetiyorum.' },
  { start: '2022-03', end: '2025-10', contract: true, place: 'FitXR', role: 'Senior Unity Engineer',
    text: 'Improved VR performance across Meta Quest and Pico headsets. Led Meta XR SDK integrations and upgrades, and an avatar system with full body tracking. Worked on gameplay, multiplayer, cross-platform SDKs, automated testing and build processes, and led business initiatives such as Horizon Managed Services.', tr: 'Meta Quest ve Pico başlıklarında VR performansını iyileştirdim. Meta XR SDK entegrasyonlarına ve güncellemelerine, ayrıca tam vücut takipli avatar sistemine liderlik ettim. Oynanış, çok oyunculu sistem, platformlar arası SDK’lar, otomatik testler ve derleme süreçleri üzerinde çalıştım; Horizon Managed Services gibi iş girişimlerini yönettim.' },
  { start: '2020-09', end: '2022-02', place: 'Virtual Projects', role: 'Lead Engineer',
    text: `Led ${teamLed} engineers in mobile game development. Ran research and development to improve game technology and process, and led technically demanding XR projects.`, tr: `Mobil oyun geliştirmede ${teamLed} mühendise liderlik ettim. Oyun teknolojisini ve süreçleri geliştirmek için Ar-Ge çalışmaları yürüttüm, teknik açıdan zorlu XR projelerini yönettim.` },
  { start: '2019-07', end: '2020-08', place: 'Glitch Studios', role: 'VR Developer',
    text: 'Built cross-platform VR experiences with Unity, multiplayer networking, the Oculus ecosystem and photogrammetry. Worked on 360° video and WebGL.', tr: 'Unity, çok oyunculu ağ altyapısı, Oculus ekosistemi ve fotogrametri ile platformlar arası VR deneyimleri geliştirdim. 360° video ve WebGL üzerinde çalıştım.' },
  { start: '2018-07', end: '2019-07', place: 'Codemodeon', role: 'Software & Game Developer',
    text: 'Developed cross-platform VR applications and Unity games for PC, OpenVR, Oculus, Android and iOS. Led project management, specification, verification and validation.', tr: 'PC, OpenVR, Oculus, Android ve iOS için platformlar arası VR uygulamaları ve Unity oyunları geliştirdim. Proje yönetimi, gereksinim belirleme, doğrulama ve geçerleme süreçlerini yürüttüm.' },
];

/** Internships and student roles, not counted as professional experience. */
export const earlier: Job[] = [
  { start: '2017-01', end: '2018-06', place: 'Microsoft', role: 'Microsoft Student Partner', text: 'Community development and peer mentoring at university level.', tr: 'Üniversitede topluluk geliştirme ve öğrenciler arası mentorluk.' },
  { start: '2017-07', end: '2017-08', place: 'Codemodeon', role: 'Intern', text: 'Research and development in VR, AR and image processing for Unity projects.', tr: 'Unity projeleri için VR, AR ve görüntü işleme alanlarında araştırma ve geliştirme.', roleTr: 'Stajyer' },
  { start: '2016-08', end: '2016-08', place: 'Microsoft', role: 'Developer Experience', text: 'Built casual games for Windows 10 devices and supported developer initiatives.', tr: 'Windows 10 cihazları için basit oyunlar geliştirdim ve geliştirici etkinliklerine destek verdim.' },
];

/** First professional job: years of experience count from here. */
export const firstJob = career.map((job) => job.start).sort()[0];

/** Current title, or the most recent one between jobs. */
export const title = (career.find((job) => !job.end) ?? career[0]).role;
/** The same title inside a sentence: 'lead Unity engineer'. */
export const titleInText = title.split(' ').map((word) => /^(Unity|[A-Z]{2,})$/.test(word) ? word : word.toLowerCase()).join(' ');
export const aTitle = `${/^[aeiou]/i.test(titleInText) ? 'an' : 'a'} ${titleInText}`;

// The few words shown in the game, in the player's own language. Everything else on screen is icons and numbers.
// Order: stronger blaster, hits all 3 lanes, zap jumps between ghosts, bones fly to you, double points, Zoomies fill faster, extra heart, tap, share of players beaten, T-shirt offer, discount (# is the number), how to unlock it, type your own name.
const KEYS = ['power', 'twin', 'chain', 'magnet', 'double', 'zoomer', 'heart', 'tap', 'beat', 'tee', 'off', 'win', 'name'];
const W = {
  en: ['Bigger blast', 'Hits 3 lanes', 'Chain zap', 'Bone magnet', 'Double points', 'Faster Zoomies', 'Extra heart', 'Tap!', 'You beat % of players', 'Get a Ghostbarkers T‑shirt', '#% off', 'Beat the giant cat!', 'Add your name'],
  es: ['Más potencia', 'Dispara a 3 carriles', 'Rayo en cadena', 'Imán de huesos', 'Puntos dobles', 'Zoomies más rápido', 'Corazón extra', '¡Toca!', 'Superas al % de jugadores', 'Llévate la camiseta Ghostbarkers', '#% de descuento', '¡Vence al gato gigante!', 'Pon tu nombre'],
  pt: ['Mais potência', 'Atinge 3 faixas', 'Raio em cadeia', 'Ímã de ossos', 'Pontos em dobro', 'Zoomies mais rápido', 'Coração extra', 'Toque!', 'Você superou % dos jogadores', 'Garanta a camiseta Ghostbarkers', '#% de desconto', 'Vença o gato gigante!', 'Ponha seu nome'],
  fr: ['Tir plus fort', 'Tire sur 3 voies', 'Éclair en chaîne', 'Aimant à os', 'Points doublés', 'Zoomies plus vite', 'Cœur en plus', 'Touche !', 'Tu bats % des joueurs', 'Prends ton T‑shirt Ghostbarkers', '-#%', 'Bats le chat géant !', 'Mets ton nom'],
  de: ['Stärkerer Strahl', 'Trifft 3 Spuren', 'Kettenblitz', 'Knochenmagnet', 'Doppelte Punkte', 'Zoomies schneller', 'Extra-Herz', 'Tippen!', 'Besser als % der Spieler', 'Hol dir das Ghostbarkers-T‑Shirt', '#% Rabatt', 'Besiege die Riesenkatze!', 'Namen eingeben'],
  it: ['Raggio più forte', 'Colpisce 3 corsie', 'Fulmine a catena', 'Calamita per ossi', 'Punti doppi', 'Zoomies più veloce', 'Cuore extra', 'Tocca!', 'Hai battuto il % dei giocatori', 'Prendi la T‑shirt Ghostbarkers', 'Sconto #%', 'Batti il gatto gigante!', 'Scrivi il tuo nome'],
  nl: ['Sterkere straal', 'Raakt 3 banen', 'Kettingbliksem', 'Bottenmagneet', 'Dubbele punten', 'Sneller Zoomies', 'Extra hart', 'Tik!', 'Beter dan % van de spelers', 'Scoor het Ghostbarkers-T‑shirt', '#% korting', 'Versla de reuzenkat!', 'Vul je naam in'],
  pl: ['Silniejszy promień', 'Trafia 3 pasy', 'Łańcuch błyskawic', 'Magnes na kości', 'Podwójne punkty', 'Szybsze Zoomies', 'Dodatkowe serce', 'Dotknij!', 'Lepiej niż % graczy', 'Zgarnij koszulkę Ghostbarkers', '#% taniej', 'Pokonaj wielkiego kota!', 'Wpisz swoje imię'],
  ru: ['Мощнее луч', 'Бьёт по 3 полосам', 'Цепная молния', 'Магнит для костей', 'Двойные очки', 'Быстрее Zoomies', 'Ещё одно сердце', 'Нажми!', 'Лучше, чем % игроков', 'Забери футболку Ghostbarkers', 'Скидка #%', 'Победи кота-гиганта!', 'Впиши своё имя'],
  tr: ['Daha güçlü ışın', '3 şeridi vurur', 'Zincir şimşek', 'Kemik mıknatısı', 'Çift puan', 'Daha hızlı Zoomies', 'Ekstra kalp', 'Dokun!', 'Oyuncuların % kadarını geçtin', 'Ghostbarkers tişörtünü kap', '%# indirim', 'Dev kediyi yen!', 'Adını yaz'],
  id: ['Tembakan lebih kuat', 'Kena 3 jalur', 'Petir berantai', 'Magnet tulang', 'Poin ganda', 'Zoomies lebih cepat', 'Hati tambahan', 'Ketuk!', 'Mengalahkan % pemain', 'Dapatkan kaus Ghostbarkers', 'Diskon #%', 'Kalahkan kucing raksasa!', 'Tulis namamu'],
  vi: ['Tia mạnh hơn', 'Bắn cả 3 làn', 'Sét lan', 'Nam châm xương', 'Nhân đôi điểm', 'Zoomies nhanh hơn', 'Thêm tim', 'Chạm!', 'Bạn hơn % người chơi', 'Sắm áo thun Ghostbarkers', 'Giảm #%', 'Hạ mèo khổng lồ!', 'Nhập tên bạn'],
  ja: ['ビーム強化', '3レーン攻撃', '連鎖ビリビリ', 'ホネ磁石', 'スコア2倍', 'Zoomiesが早くたまる', 'ハート+1', 'タップ！', '%のプレイヤーに勝利', 'Ghostbarkers Tシャツをゲット', '#%オフ', '巨大ネコを倒そう！', '名前を入れる'],
  ko: ['더 강한 빔', '3개 차선 공격', '연쇄 번개', '뼈다귀 자석', '점수 2배', 'Zoomies 더 빨리', '하트 추가', '탭!', '플레이어 %를 이겼어요', 'Ghostbarkers 티셔츠 사기', '#% 할인', '거대 고양이를 이겨요!', '이름 쓰기'],
  zh: ['光束更强', '攻击三条道', '连锁闪电', '骨头磁铁', '双倍得分', 'Zoomies更快', '多一颗心', '点一下！', '超过了%的玩家', '入手 Ghostbarkers T恤', '立减#%', '打败巨猫！', '写上名字'],
  'zh-tw': ['光束更強', '攻擊三條道', '連鎖閃電', '骨頭磁鐵', '雙倍得分', 'Zoomies更快', '多一顆心', '點一下！', '超越了%的玩家', '入手 Ghostbarkers T恤', '現省#%', '打敗巨貓！', '寫上名字'],
  th: ['ลำแสงแรงขึ้น', 'ยิงทั้ง 3 เลน', 'สายฟ้าลูกโซ่', 'แม่เหล็กกระดูก', 'คะแนนสองเท่า', 'Zoomies เร็วขึ้น', 'หัวใจเพิ่ม', 'แตะ!', 'คุณชนะผู้เล่น %', 'รับเสื้อยืด Ghostbarkers', 'ลด #%', 'ปราบแมวยักษ์!', 'ใส่ชื่อของคุณ'],
  hi: ['ज़्यादा ताकत', '3 लेन पर वार', 'चेन बिजली', 'हड्डी चुंबक', 'दोगुने अंक', 'तेज़ Zoomies', 'एक और दिल', 'टैप करें!', 'आपने % खिलाड़ियों को हराया', 'Ghostbarkers टी-शर्ट पाएँ', '#% छूट', 'विशाल बिल्ली को हराएँ!', 'अपना नाम लिखें'],
  ar: ['شعاع أقوى', 'يصيب 3 مسارات', 'برق متسلسل', 'مغناطيس العظام', 'نقاط مضاعفة', 'Zoomies أسرع', 'قلب إضافي', 'اضغط!', 'تفوقت على % من اللاعبين', 'احصل على تيشيرت Ghostbarkers', 'خصم #%', 'اهزم القط العملاق!', 'اكتب اسمك'],
};
const find = l => { l = l.toLowerCase(); if (/^zh-(tw|hk|mo|hant)/.test(l)) return 'zh-tw'; const s = l.split('-')[0]; return W[s] ? s : ''; };
const asked = new URLSearchParams(location.search).get('lang');   // ?lang=ja shows another language, for testing
export const LANG = (asked && find(asked)) || (navigator.languages || [navigator.language || 'en']).map(find).find(Boolean) || 'en';
export const word = k => W[LANG][KEYS.indexOf(k)];
export const RTL = LANG === 'ar';

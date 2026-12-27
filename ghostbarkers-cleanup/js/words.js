// The few words in the game, in the player's own language. Every one sits next to a picture that says the same.
// Order: wipe the slime, stroke the cats, put things back, soap the dog, rinse the dog, wash the dog (both in one), rest, no hurry.
const KEYS = ['clean', 'pet', 'tidy', 'soap', 'rinse', 'wash', 'rest', 'calm'];
const W = {
  en: ['Hold and wipe the slime away', 'Stroke the sleepy cat ghosts', 'Drag the sparkling things back into place', 'Rub the dog with soap', 'Hold to rinse the bubbles off', 'Wash the dog: rub, then rinse', 'All done. Relax, stroke the cats, take a picture', 'No rush. You can’t lose.'],
  es: ['Mantén pulsado y limpia el moco', 'Acaricia a los gatos fantasma', 'Arrastra lo que brilla a su sitio', 'Frota al perro con jabón', 'Mantén pulsado para aclararlo', 'Lava al perro: frota y aclara', 'Listo. Relájate, acaricia a los gatos, haz una foto', 'Sin prisa. No puedes perder.'],
  pt: ['Segure e limpe a gosma', 'Faça carinho nos gatos fantasmas', 'Arraste o que brilha para o lugar', 'Esfregue o cachorro com sabão', 'Segure para enxaguar', 'Dê banho no cachorro: esfregue e enxágue', 'Pronto. Relaxe, faça carinho nos gatos, tire uma foto', 'Sem pressa. Não dá para perder.'],
  fr: ['Reste appuyé et essuie le slime', 'Caresse les chats fantômes', 'Remets à leur place les objets qui brillent', 'Frotte le chien avec du savon', 'Reste appuyé pour rincer', 'Lave le chien : frotte, puis rince', 'C’est fini. Détends-toi, caresse les chats, prends une photo', 'Rien ne presse. On ne peut pas perdre.'],
  de: ['Halten und den Schleim wegwischen', 'Streichle die Geisterkatzen', 'Zieh die funkelnden Dinge an ihren Platz', 'Seife den Hund ein', 'Halten, um ihn abzuspülen', 'Wasch den Hund: einseifen, abspülen', 'Fertig. Entspann dich, streichle die Katzen, mach ein Foto', 'Keine Eile. Du kannst nicht verlieren.'],
  it: ['Tieni premuto e pulisci lo slime', 'Accarezza i gatti fantasma', 'Rimetti a posto gli oggetti che brillano', 'Strofina il cane col sapone', 'Tieni premuto per sciacquare', 'Lava il cane: strofina e sciacqua', 'Fatto. Rilassati, accarezza i gatti, scatta una foto', 'Senza fretta. Non puoi perdere.'],
  nl: ['Houd vast en veeg het slijm weg', 'Aai de spookkatten', 'Sleep wat glinstert terug op zijn plek', 'Zeep de hond in', 'Houd vast om af te spoelen', 'Was de hond: inzepen en afspoelen', 'Klaar. Ontspan, aai de katten, maak een foto', 'Geen haast. Je kunt niet verliezen.'],
  pl: ['Przytrzymaj i zetrzyj szlam', 'Pogłaszcz kocie duszki', 'Przeciągnij błyszczące rzeczy na miejsce', 'Namydl psa', 'Przytrzymaj, aby spłukać', 'Umyj psa: namydl i spłucz', 'Gotowe. Odpocznij, pogłaszcz koty, zrób zdjęcie', 'Bez pośpiechu. Nie można przegrać.'],
  ru: ['Удерживай и стирай слизь', 'Погладь котиков-призраков', 'Перетащи блестящие вещи на место', 'Намыль собаку', 'Удерживай, чтобы смыть пену', 'Помой собаку: намыль и смой', 'Готово. Отдохни, погладь котиков, сделай фото', 'Не спеши. Проиграть нельзя.'],
  tr: ['Basılı tut ve balçığı sil', 'Hayalet kedileri okşa', 'Parlayan eşyaları yerine sürükle', 'Köpeği sabunla', 'Durulamak için basılı tut', 'Köpeği yıka: sabunla, durula', 'Bitti. Rahatla, kedileri okşa, fotoğraf çek', 'Acele yok. Kaybedemezsin.'],
  id: ['Tahan dan usap lendirnya', 'Elus kucing hantu', 'Seret benda berkilau ke tempatnya', 'Gosok anjing dengan sabun', 'Tahan untuk membilas', 'Mandikan anjing: gosok, lalu bilas', 'Selesai. Santai, elus kucing, ambil foto', 'Tidak perlu buru-buru. Kamu tidak bisa kalah.'],
  vi: ['Giữ và lau sạch chất nhờn', 'Vuốt ve mèo ma', 'Kéo đồ lấp lánh về chỗ cũ', 'Xoa xà phòng cho chó', 'Giữ để xả bọt', 'Tắm cho chó: xoa rồi xả', 'Xong rồi. Thư giãn, vuốt ve mèo, chụp ảnh', 'Cứ từ từ. Bạn không thể thua.'],
  ja: ['長押ししてスライムをふき取ろう', 'おばけネコをなでよう', 'キラキラする物を元の場所へ', 'イヌを石けんで洗おう', '長押しで泡を流そう', 'イヌを洗おう：こすって流す', 'おしまい。ネコをなでたり写真をとったり、ごゆっくり', '急がなくて大丈夫。負けはありません。'],
  ko: ['꾹 누르고 슬라임을 닦아요', '유령 고양이를 쓰다듬어요', '반짝이는 물건을 제자리로 끌어요', '강아지를 비누로 문질러요', '꾹 눌러 거품을 헹궈요', '강아지 목욕: 문지르고 헹구기', '끝! 쉬면서 고양이를 쓰다듬고 사진을 찍어요', '서두르지 않아도 돼요. 지는 일은 없어요.'],
  zh: ['按住并擦掉黏液', '摸摸幽灵猫', '把闪光的东西拖回原位', '给狗狗抹肥皂', '按住冲掉泡沫', '给狗狗洗澡：先搓再冲', '完成了。放松一下，摸摸猫，拍张照', '不用急，不会输。'],
  'zh-tw': ['按住並擦掉黏液', '摸摸幽靈貓', '把閃光的東西拖回原位', '幫狗狗抹肥皂', '按住沖掉泡泡', '幫狗狗洗澡：先搓再沖', '完成了。放鬆一下，摸摸貓，拍張照', '不用急，不會輸。'],
  th: ['กดค้างแล้วเช็ดเมือกออก', 'ลูบแมวผี', 'ลากของที่ส่องประกายกลับที่เดิม', 'ถูสบู่ให้น้องหมา', 'กดค้างเพื่อล้างฟอง', 'อาบน้ำน้องหมา: ถูแล้วล้าง', 'เสร็จแล้ว พักผ่อน ลูบแมว ถ่ายรูป', 'ไม่ต้องรีบ ไม่มีแพ้'],
  hi: ['दबाकर रखें और चिपचिपा कीचड़ पोंछें', 'भूत बिल्लियों को सहलाएँ', 'चमकती चीज़ों को उनकी जगह पर खींचें', 'कुत्ते को साबुन लगाएँ', 'झाग धोने के लिए दबाकर रखें', 'कुत्ते को नहलाएँ: मलें, फिर धोएँ', 'हो गया। आराम करें, बिल्लियों को सहलाएँ, फ़ोटो लें', 'कोई जल्दी नहीं। आप हार नहीं सकते।'],
  ar: ['اضغط مطولًا وامسح المادة اللزجة', 'داعب القطط الأشباح', 'اسحب الأشياء اللامعة إلى مكانها', 'افرك الكلب بالصابون', 'اضغط مطولًا لشطف الرغوة', 'اغسل الكلب: افرك ثم اشطف', 'انتهيت. استرخِ وداعب القطط والتقط صورة', 'لا داعي للعجلة. لا يمكنك أن تخسر.'],
};
const find = l => { l = l.toLowerCase(); if (/^zh-(tw|hk|mo|hant)/.test(l)) return 'zh-tw'; const s = l.split('-')[0]; return W[s] ? s : ''; };
const asked = new URLSearchParams(location.search).get('lang');   // ?lang=ja shows another language, for testing
export const LANG = (asked && find(asked)) || (navigator.languages || [navigator.language || 'en']).map(find).find(Boolean) || 'en';
export const word = k => W[LANG][KEYS.indexOf(k)];
export const RTL = LANG === 'ar';

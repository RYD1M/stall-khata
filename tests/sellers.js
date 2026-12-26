// Third set of stall sentences: names saved in one script and spoken in another, street Bangla, self-corrections.
// Row: [text, [[productName, qty, total], ...], { customer, credit, paid, doubtful }?]
//   "new:X"  = not in the menu, should be offered as a new item called X
//   customer '' / credit false / paid null when left out
//   doubtful = a native speaker could argue about it (often only about the customer); do not use as a gate
const m = (name, price, more) => ({ id: name, name, aliases: [], priceMode: 'usual', price, cost: null, learned: [], ...more });
const menu = (o) => Object.entries(o).map(([n, p]) => m(n, p));

export const MENUS = {
  // (a) saved in English / Banglish
  food: menu({ 'Eggy Garbanzo': 60, 'Chicken Roll': 80, 'Egg Roll': 50, Fuchka: 60, Chotpoti: 50, Jhalmuri: 20, 'Lemon juice': 40, Singara: 10,
    Samucha: 10, 'Cold coffee': 90, 'Milk tea': 25, Cola: 30, Cake: 35, '7up': 40 }),
  cloth: menu({ 'T-shirt': 250, Lungi: 450, Panjabi: 1200, 'Three piece': 1500, Saree: 1800, Gamcha: 120, Orna: 200, Jeans: 900, Moja: 50, Tupi: 100 }),
  gadget: menu({ 'Mobile cover': 150, Charger: 350, Earphone: 200, 'Data cable': 120, 'Power bank': 1200, 'Screen protector': 100, 'Memory card': 600 }),
  // (b) saved in Bangla
  bnFood: menu({ 'ফুচকা': 60, 'চটপটি': 50, 'ঝালমুড়ি': 20, 'লেবুর শরবত': 30, 'সিঙ্গারা': 10, 'চা': 10, 'পরোটা': 10, 'রুটি': 10, 'কোল্ড কফি': 90, 'চিকেন রোল': 80 }),
  bnCloth: menu({ 'টি-শার্ট': 250, 'লুঙ্গি': 450, 'পাঞ্জাবি': 1200, 'থ্রি পিস': 1500, 'শাড়ি': 1800, 'গামছা': 120 }),
  bnGrocery: menu({ 'চাল': 60, 'ডাল': 130, 'আলু': 30, 'পেঁয়াজ': 90, 'চিনি': 130, 'জিলাপি': 200, 'বাদাম': 300, 'ডিম': 12, 'কলা': 8, 'বেগুন': 50 }), // per kg; eggs and bananas each
  // (c) names that look alike
  similar: menu({ Shirt: 500, 'T-shirt': 250, Shorts: 300, Egg: 12, 'Egg roll': 50, 'Eggy Garbanzo': 60, Tea: 10, 'Milk tea': 25, 'Small cup': 40, 'Large cup': 70 }),
  // (d) one product
  one: menu({ Fuchka: 60 }),
  // (e) a long menu
  big: menu({ Samucha: 10, Singara: 10, Fuchka: 60, Chotpoti: 50, Jhalmuri: 20, 'Chicken Roll': 80, Burger: 150, Pizza: 250, Sandwich: 80, Noodles: 50,
    Chips: 20, Cake: 35, Coke: 30, 'Cold coffee': 90, 'Lemon juice': 40, 'Mango juice': 50, 'Water bottle': 20, Biscuit: 10, Chocolate: 5, 'Ice cream': 40,
    Pan: 10, Porota: 10, Halim: 70, Tehari: 120, Khichuri: 80, Kabab: 60, Nan: 20, Shirt: 500, 'T-shirt': 250, Lungi: 450, Panjabi: 1200, 'Three piece': 1500,
    Saree: 1800, Gamcha: 120, Orna: 200, Jeans: 900, Belt: 300, Tupi: 100, Moja: 50, Sandal: 400, Juta: 1500, Bag: 700, Cover: 150, Charger: 350, Earphone: 200,
    'Data cable': 120, 'Power bank': 1200, Shaban: 60, Shampoo: 5, Toothbrush: 40, Chiruni: 30, Ayna: 80, Churi: 60, Lipstick: 150, Kolom: 10, Khata: 40,
    Scale: 15, Balloon: 10, 'Toy car': 150, Putul: 200, Chata: 300, Torch: 180, Battery: 25, Tala: 120 }),
};

export const SETS = {
  /* ---------- (a) English / Banglish names, Bangla speech ---------- */
  'a food / Bangla': ['food', [
    ['দুইটা চিকেন রোল একটা কোল্ড কফি', [['Chicken Roll', 2, 160], ['Cold coffee', 1, 90]]],
    ['২ প্লেট ফুচকা ১ প্লেট চটপটি', [['Fuchka', 2, 120], ['Chotpoti', 1, 50]]],
    ['চটপটি তিনটা দেড়শ টাকা', [['Chotpoti', 3, 150]]],
    ['এক প্লেট ফুচকা ষাট টাকা আর একটা লেমন জুস চল্লিশ টাকা', [['Fuchka', 1, 60], ['Lemon juice', 1, 40]]],
    ['১০টা সিঙ্গারা ১০০টাকা', [['Singara', 10, 100]]],
    ['দশটা সিঙ্গারা ৮০ টাকা', [['Singara', 10, 80]]],
    ['পাঁচটা সিঙ্গারা ২৫ টাকা', [['Singara', 5, 25]]],
    ['৫০ টাকার ঝালমুড়ি', [['Jhalmuri', 1, 50]]],
    ['২০ টাকার ঝালমুড়ি ৩০ টাকার চটপটি', [['Jhalmuri', 1, 20], ['Chotpoti', 1, 30]]],
    ['১০০ টাকার ফুচকা ২০ টাকার সিঙ্গারা', [['Fuchka', 1, 100], ['Singara', 1, 20]], { doubtful: true }], // singara: 1 line of 20, or 2 pieces
    ['ঝাল মুড়ি দুইটা', [['Jhalmuri', 2, 40]]],
    ['আচ্ছা দুইটা ফুচকা', [['Fuchka', 2, 120]]],
    ['দুইটা না না তিনটা চিকেন রোল', [['Chicken Roll', 3, 240]]],
    ['দুইটা ফুচকা না তিনটা', [['Fuchka', 3, 180]]],
    ['দুইটা এগ রোল সরি তিনটা এগ রোল', [['Egg Roll', 3, 150]]],
    ['একটা সিঙ্গারা না না একটা চিকেন রোল', [['Chicken Roll', 1, 80]]],
    ['চিকেন রোল ৮০ না ৭০ টাকা', [['Chicken Roll', 1, 70]]],
    ['হাফ প্লেট ফুচকা ৩০ টাকা', [['Fuchka', 0.5, 30]]],
    ['এক প্লেট ফুচকা হাফ প্লেট চটপটি', [['Fuchka', 1, 60], ['Chotpoti', 0.5, 25]]],
    ['চিকেন রোল দুইটা একশ ষাট সিঙ্গারা চারটা চল্লিশ', [['Chicken Roll', 2, 160], ['Singara', 4, 40]]],
    ['রহিম ভাইকে দুইটা চিকেন রোল বাকি', [['Chicken Roll', 2, 160]], { customer: 'রহিম ভাই', credit: true }],
    ['রহিম ভাই দুইটা চিকেন রোল নিছে ১০০ টাকা দিছে', [['Chicken Roll', 2, 160]], { customer: 'রহিম ভাই', paid: 100 }],
    ['একটা চিকেন গ্রিল ১২০ টাকা', [['new:চিকেন গ্রিল', 1, 120]]],
    ['একটা চিকেন বল ৩০ টাকা', [['new:চিকেন বল', 1, 30]]],
    ['এক প্লেট ফুচকা একটা কোল্ড কফি টোটাল ১৪০ টাকা', [['Fuchka', 1, 56], ['Cold coffee', 1, 84]]],
    ['দুইটা ফুচকা দুইটা চটপটি সব মিলিয়ে ২০০ টাকা', [['Fuchka', 2, 109.09], ['Chotpoti', 2, 90.91]]],
    ['চারটা সিঙ্গারা দুইটা সমুচা', [['Singara', 4, 40], ['Samucha', 2, 20]]],
    ['দুইটা চিকেন রোল একটা সিঙ্গারা ফ্রি', [['Chicken Roll', 2, 160], ['Singara', 1, 0]]],
    ['ভাই দুইটা লেমন জুস দিলাম আশি টাকা', [['Lemon juice', 2, 80]]],
    ['দুইটা ফুচকা ২০০ টাকার নোট দিছে', [['Fuchka', 2, 120]], { paid: 200 }],
    ['ফুচকা ফুচকা দুই প্লেট', [['Fuchka', 2, 120]]],
    ['একটা এগি গারবানজো ৫৫ টাকা দুইটা সিঙ্গারা', [['Eggy Garbanzo', 1, 55], ['Singara', 2, 20]]],
    ['তিনটা মিল্ক টি পঁচাত্তর টাকা', [['Milk tea', 3, 75]]],
    ['একটা চিকেন রোল দিছি আশি টাকা', [['Chicken Roll', 1, 80]]],
    ['দুইটা চিকেন রোল দেড়শোটাকা', [['Chicken Roll', 2, 150]]],
    ['খালা দুইটা সিঙ্গারা নিছে বাকি', [['Singara', 2, 20]], { customer: 'খালা', credit: true }],
    ['কাকা একটা চিকেন রোল নিছে', [['Chicken Roll', 1, 80]], { customer: 'কাকা', doubtful: true }],
    ['ফুচকা ৩ প্লেট ১৫০ টাকা রাখছি', [['Fuchka', 3, 150]]],
    ['কোল্ড কফি দুটো একশ আশি', [['Cold coffee', 2, 180]]],
    ['টু চিকেন রোল ওয়ান ফিফটি', [['Chicken Roll', 2, 150]]],
    ['ভাই দুইটা ফুচকা দেন বাকি', [['Fuchka', 2, 120]], { credit: true }],
    ['আচ্ছা দুইটা ফুচকা রহিম বাকি', [['Fuchka', 2, 120]], { customer: 'রহিম', credit: true }],
    ['কাল রহিম একটা কোল্ড কফি নিছে বাকি', [['Cold coffee', 1, 90]], { customer: 'রহিম', credit: true }],
    ['দুইটা বিফ রোল ১০০ টাকা', [['new:বিফ রোল', 2, 100]]],
    ['দুইটা সেভেন আপ আশি টাকা', [['7up', 2, 80]]],
    ['দুইটা চিকেন রোল না এগ রোল', [['Egg Roll', 2, 100]]],
  ]],
  'a cloth / Bangla': ['cloth', [
    ['একটা টি শার্ট ২৫০ টাকা', [['T-shirt', 1, 250]]],
    ['দুইটা টিশার্ট ৪৫০ টাকা', [['T-shirt', 2, 450]]],
    ['তিনটা টি-শার্ট দুইশ টাকা করে', [['T-shirt', 3, 600]]],
    ['একটা লুঙ্গি ৫০০ না ৪৫০ টাকা', [['Lungi', 1, 450]]],
    ['লুঙ্গি দুইটা নয়শ পাঞ্জাবি একটা বারোশ', [['Lungi', 2, 900], ['Panjabi', 1, 1200]]],
    ['একটা থ্রি পিস পনেরশ টাকা', [['Three piece', 1, 1500]]],
    ['থ্রিপিস দুইটা আটাশশ টাকা', [['Three piece', 2, 2800]]],
    ['একটা শাড়ি পঁচিশশো টাকা', [['Saree', 1, 2500]]],
    ['একটা পাঞ্জাবি এগারোশ টাকা স্যার', [['Panjabi', 1, 1100]]],
    ['একটা লুঙ্গি সরি একটা গামছা ১২০ টাকা', [['Gamcha', 1, 120]]],
    ['জনি ভাই একটা লুঙ্গি বাকি', [['Lungi', 1, 450]], { customer: 'জনি ভাই', credit: true }],
    ['টিপু দুইটা গামছা নিছে ২০০ টাকা দিছে', [['Gamcha', 2, 240]], { customer: 'টিপু', paid: 200 }],
    ['দুইটা জিন্স সতেরোশ টাকা', [['Jeans', 2, 1700]]],
    ['এক জোড়া মোজা ৫০ টাকা', [['Moja', 1, 50]]],
    ['তিন জোড়া মোজা একশ বিশ', [['Moja', 3, 120]]],
    ['রহিমরে একটা পাঞ্জাবি বাকিতে দিছি', [['Panjabi', 1, 1200]], { customer: 'রহিম', credit: true }],
    ['রহিমের বাকি একটা লুঙ্গি', [['Lungi', 1, 450]], { customer: 'রহিম', credit: true }],
    ['করিম চাচা দুইটা লুঙ্গি নিছে ৫০০ টাকা দিছে বাকি ৪০০', [['Lungi', 2, 900]], { customer: 'করিম চাচা', paid: 500, credit: true }],
    ['একটা থ্রি পিস ১৪০০ একটা ওড়না ১৫০', [['Three piece', 1, 1400], ['Orna', 1, 150]]],
    ['শাড়ি একটা আড়াই হাজার টাকা', [['Saree', 1, 2500]]],
    ['দুইটা পাঞ্জাবি ২২০০ টাকা ১০০০ টাকা দিছে', [['Panjabi', 2, 2200]], { paid: 1000 }],
    ['একটা পাঞ্জাবি রহিম ভাই টাকা দেয় নাই', [['Panjabi', 1, 1200]], { customer: 'রহিম ভাই', credit: true }],
    ['তিনটা গামছা তিনশ', [['Gamcha', 3, 300]]],
    ['পাঞ্জাবি এক হাজার বিশ টাকা', [['Panjabi', 1, 1020]]],
    ['দুই পিস লুঙ্গি সাড়ে আটশ', [['Lungi', 2, 850]]],
    ['এক সেট থ্রি পিস ১৬০০ টাকা', [['Three piece', 1, 1600]]],
    ['দুইটা লুঙ্গি চারশ করে আর গামছা একটা একশ', [['Lungi', 2, 800], ['Gamcha', 1, 100]]],
    ['একটা টি শার্ট একটা লুঙ্গি মোট সাড়ে ছয়শ', [['T-shirt', 1, 232.14], ['Lungi', 1, 417.86]]],
    ['একটা লুঙ্গি ৪৫০ টাকা বাকি না', [['Lungi', 1, 450]], { credit: false }],
    ['দুইটা পাঞ্জাবি রহিম ভাই নিছে', [['Panjabi', 2, 2400]], { customer: 'রহিম ভাই' }],
    ['ওয়ান লুঙ্গি ফোর ফিফটি', [['Lungi', 1, 450]]],
    ['দুইটা ছাতা ৪০০ টাকা', [['new:ছাতা', 2, 400]]],
    ['একটা লুঙ্গি ৪৫০ গামছা ১২০', [['Lungi', 1, 450], ['Gamcha', 1, 120]]],
    ['একটা লুঙ্গি ৪৫০ টাকা একটা গামছা ১২০ টাকা মোট ৫৫০ টাকা', [['Lungi', 1, 434.21], ['Gamcha', 1, 115.79]]],
    ['একটা লুঙ্গি সাড়ে চারশ দুইটা গামছা দুইশ', [['Lungi', 1, 450], ['Gamcha', 2, 200]]],
    ['রহিমের কাছে দুইটা লুঙ্গি বেচছি', [['Lungi', 2, 900]], { customer: 'রহিম' }],
  ]],
  'a gadget / Bangla': ['gadget', [
    ['একটা মোবাইল কভার দেড়শ টাকা', [['Mobile cover', 1, 150]]],
    ['দুইটা চার্জার সাতশ টাকা', [['Charger', 2, 700]]],
    ['একটা ডাটা ক্যাবল একশ', [['Data cable', 1, 100]]],
    ['পাওয়ার ব্যাংক একটা এগারোশ পঞ্চাশ', [['Power bank', 1, 1150]]],
    ['কবির ভাই একটা মোবাইল কভার বাকি', [['Mobile cover', 1, 150]], { customer: 'কবির ভাই', credit: true }],
    ['একটা ইয়ারফোন একশ আশি টাকা', [['Earphone', 1, 180]]],
    ['দুইটা স্ক্রিন প্রটেক্টর দুইশ', [['Screen protector', 2, 200]]],
    ['মেমোরি কার্ড একটা সাড়ে পাঁচশ', [['Memory card', 1, 550]]],
    ['মোবাইলের কভার তিনটা চারশ টাকা', [['Mobile cover', 3, 400]]],
  ]],
  /* ---------- (a) English / Banglish names, English or Banglish speech ---------- */
  'a food / English': ['food', [
    ['two chicken rolls one fifty', [['Chicken Roll', 2, 150]]],
    ['one chicken roll eighty two samucha twenty', [['Chicken Roll', 1, 80], ['Samucha', 2, 20]], { doubtful: true }],
    ['three lemon juice forty each and one cold coffee', [['Lemon juice', 3, 120], ['Cold coffee', 1, 90]]],
    ['one hot coffee 50', [['new:Hot coffee', 1, 50]]],
    ['two chicken ball 40 each', [['new:Chicken ball', 2, 80]]],
    ['one jhal muri 20', [['Jhalmuri', 1, 20]]],
    ['two plate fuchka one twenty', [['Fuchka', 2, 120]]],
    ['two phuchka 120', [['Fuchka', 2, 120]]],
    ['one shingara two samucha', [['Singara', 1, 10], ['Samucha', 2, 20]]],
    ['three egg rolls sorry two egg rolls', [['Egg Roll', 2, 100]]],
    ['umm two milk tea fifty taka', [['Milk tea', 2, 50]]],
    ['fuchka 2 for 100', [['Fuchka', 2, 100]]],
    ['two two singara', [['Singara', 2, 20]]],
    ['half plate fuchka 30', [['Fuchka', 0.5, 30]]],
    ['two chotpoti hundred taka', [['Chotpoti', 2, 100]]],
    ['chicken roll 3 240 cold coffee 1 90', [['Chicken Roll', 3, 240], ['Cold coffee', 1, 90]]],
    ['five singara thirty taka', [['Singara', 5, 30]]],
    ['one cake forty five', [['Cake', 1, 45]]],
  ]],
  'a cloth / English': ['cloth', [
    ['1 t-shirt 250 1 lungi 450', [['T-shirt', 1, 250], ['Lungi', 1, 450]]],
    ['two t shirts four fifty', [['T-shirt', 2, 450]]],
    ['one punjabi twelve fifty', [['Panjabi', 1, 1250]]],
    ['one three piece fifteen hundred', [['Three piece', 1, 1500]]],
    ['two three piece twenty eight hundred', [['Three piece', 2, 2800]]],
    ['two pair moja 90', [['Moja', 2, 90]]],
    ['Johny took one jeans 900 paid 500', [['Jeans', 1, 900]], { customer: 'Johny', paid: 500 }],
    ['one lungi 500 no 450', [['Lungi', 1, 450]]],
    ['one lungi 450 one gamcha 120 total 550', [['Lungi', 1, 434.21], ['Gamcha', 1, 115.79]]],
    ['a couple of gamcha 200', [['Gamcha', 2, 200]]],
  ]],
  'a mixed / Banglish': ['food', [
    ['dui plate fuchka ek plate chotpoti', [['Fuchka', 2, 120], ['Chotpoti', 1, 50]]],
    ['tinta singara trish taka', [['Singara', 3, 30]]],
    ['rahim bhai ke duita chicken roll baki', [['Chicken Roll', 2, 160]], { customer: 'Rahim bhai', credit: true }],
    ['duita na tinta singara', [['Singara', 3, 30]]],
    ['ekta chicken roll ashi taka ar duita singara bish taka', [['Chicken Roll', 1, 80], ['Singara', 2, 20]]],
    ['bhai ekta cold coffee den', [['Cold coffee', 1, 90]]],
  ]],
  'a cloth / Banglish': ['cloth', [
    ['ekta lungi sare charsho taka', [['Lungi', 1, 450]]],
    ['ekta saree dui hajar taka', [['Saree', 1, 2000]]],
    ['duita t shirt dilam 500 taka', [['T-shirt', 2, 500]]],
    ['ekta panjabi egarosho taka', [['Panjabi', 1, 1100]]],
    ['moja tin jora dersho taka', [['Moja', 3, 150]]],
    ['Das babu ekta lungi baki', [['Lungi', 1, 450]], { customer: 'Das babu', credit: true }],
  ]],
  /* ---------- (b) Bangla names ---------- */
  'b food / English+Banglish': ['bnFood', [
    ['two fuchka one chatpati', [['ফুচকা', 2, 120], ['চটপটি', 1, 50]]],
    ['3 jhal muri 60', [['ঝালমুড়ি', 3, 60]]],
    ['one jhalmuri 20 taka', [['ঝালমুড়ি', 1, 20]]],
    ['5 porota 50 taka', [['পরোটা', 5, 50]]],
    ['two ruti one cha', [['রুটি', 2, 20], ['চা', 1, 10]]],
    ['one lebur shorbot 30', [['লেবুর শরবত', 1, 30]]],
    ['chicken roll two one sixty', [['চিকেন রোল', 2, 160]]],
    ['10 singara 100 taka', [['সিঙ্গারা', 10, 100]]],
    ['cold coffee ekta nobboi taka', [['কোল্ড কফি', 1, 90]]],
    ['dui plate fuchka dersho taka', [['ফুচকা', 2, 150]]],
  ]],
  'b cloth / English+Banglish': ['bnCloth', [
    ['one t-shirt 250', [['টি-শার্ট', 1, 250]]],
    ['two tshirt 450', [['টি-শার্ট', 2, 450]]],
    ['one punjabi 1200', [['পাঞ্জাবি', 1, 1200]]],
    ['one three piece 1500', [['থ্রি পিস', 1, 1500]]],
    ['two saree 3500', [['শাড়ি', 2, 3500]]],
    ['lungi duita 900 taka', [['লুঙ্গি', 2, 900]]],
    ['Karim ke ekta shari baki', [['শাড়ি', 1, 1800]], { customer: 'Karim', credit: true }],
    ['one gamcha 100 taka', [['গামছা', 1, 100]]],
  ]],
  'b food / Bangla': ['bnFood', [
    ['একটা চটপটি আর দুই প্লেট ফুচকা', [['চটপটি', 1, 50], ['ফুচকা', 2, 120]]],
    ['তিনটা পরোটা আর একটা ডিম ভাজি', [['পরোটা', 3, 30], ['new:ডিম ভাজি', 1, null]]],
    ['চা দুইটা বিশ টাকা সিঙ্গারা চারটা চল্লিশ টাকা', [['চা', 2, 20], ['সিঙ্গারা', 4, 40]]],
    ['ঝাল মুড়ি ২টা ৫০টাকা', [['ঝালমুড়ি', 2, 50]]],
    ['চারটা রুটি দুইটা চা', [['রুটি', 4, 40], ['চা', 2, 20]]],
    ['একটা চা দশ টাকা একটা পানির বোতল বিশ টাকা', [['চা', 1, 10], ['new:পানির বোতল', 1, 20]]],
  ]],
  'b cloth / Bangla': ['bnCloth', [
    ['দুইটা টিশার্ট ৫০০', [['টি-শার্ট', 2, 500]]],
    ['আপা দুইটা শাড়ি নিলেন ৩৫০০ টাকা', [['শাড়ি', 2, 3500]], { customer: 'আপা', doubtful: true }],
    ['পাঞ্জাবী একটা এক হাজার টাকা', [['পাঞ্জাবি', 1, 1000]]],
    ['গামছা তিনটা তিনশ লুঙ্গি একটা চারশ', [['গামছা', 3, 300], ['লুঙ্গি', 1, 400]]],
    ['একটা শাড়ি আঠারোশ টাকা দুইটা গামছা দুইশ টাকা', [['শাড়ি', 1, 1800], ['গামছা', 2, 200]]],
  ]],
  'b grocery / Bangla': ['bnGrocery', [
    ['৫০০ গ্রাম চিনি ৬৫ টাকা', [['চিনি', 0.5, 65]]],
    ['আড়াইশ গ্রাম জিলাপি', [['জিলাপি', 0.25, 50]]],
    ['হাফ কেজি ডাল', [['ডাল', 0.5, 65]]],
    ['এক পোয়া বাদাম ৭৫ টাকা', [['বাদাম', 0.25, 75]]],
    ['দুই কেজি আলু ষাট টাকা এক কেজি পেঁয়াজ নব্বই টাকা', [['আলু', 2, 60], ['পেঁয়াজ', 1, 90]]],
    ['দেড় কেজি চিনি দুইশ টাকা', [['চিনি', 1.5, 200]]],
    ['আলু ৫ কেজি ২৫ টাকা করে', [['আলু', 5, 125]]],
    ['তিন হালি ডিম দেড়শ টাকা', [['ডিম', 12, 150]]],
    ['ডিম এক ডজন ১৪০ টাকা', [['ডিম', 12, 140]]],
    ['সাড়ে তিন কেজি আলু একশ টাকা', [['আলু', 3.5, 100]]],
    ['সোয়া কেজি চাল', [['চাল', 1.25, 75]]],
    ['৩০টা ডিম ৩৩০ টাকা', [['ডিম', 30, 330]]],
    ['একশ গ্রাম বাদাম ত্রিশ টাকা', [['বাদাম', 0.1, 30]]],
    ['চাল পাঁচ কেজি তিনশ ডাল এক কেজি একশ ত্রিশ', [['চাল', 5, 300], ['ডাল', 1, 130]]],
    ['এক ডজন ডিম দুই ডজন কলা', [['ডিম', 12, 144], ['কলা', 24, 192]]],
    ['একটা বেগুনি ১০ টাকা', [['new:বেগুনি', 1, 10]]],
    ['দুইটা বেলুন ২০ টাকা', [['new:বেলুন', 2, 20]]],
  ]],
  /* ---------- (c) similar names ---------- */
  'c similar / Bangla': ['similar', [
    ['দুইটা শার্ট', [['Shirt', 2, 1000]]],
    ['একটা টি শার্ট', [['T-shirt', 1, 250]]],
    ['একটা টিশার্ট দুইটা শার্ট', [['T-shirt', 1, 250], ['Shirt', 2, 1000]]],
    ['একটা শর্টস ৩০০ টাকা', [['Shorts', 1, 300]]],
    ['দুইটা এগ রোল একটা এগি গার্বানজো', [['Egg roll', 2, 100], ['Eggy Garbanzo', 1, 60]]],
    ['একটা মিল্ক টি পঁচিশ টাকা', [['Milk tea', 1, 25]]],
    ['দুইটা স্মল কাপ একটা লার্জ কাপ', [['Small cup', 2, 80], ['Large cup', 1, 70]]],
    ['২টি শার্ট', [['Shirt', 2, 1000]]],
  ]],
  'c similar / English': ['similar', [
    ['two shirts one t shirt', [['Shirt', 2, 1000], ['T-shirt', 1, 250]]],
    ['one shorts two shirts', [['Shorts', 1, 300], ['Shirt', 2, 1000]]],
    ['two eggs one egg roll', [['Egg', 2, 24], ['Egg roll', 1, 50]]],
    ['two teas one milk tea', [['Tea', 2, 20], ['Milk tea', 1, 25]]],
    ['three small cups one large cup', [['Small cup', 3, 120], ['Large cup', 1, 70]]],
    ['one skirt 400', [['new:Skirt', 1, 400]]],
    ['one egg roll one eggy garbanzo', [['Egg roll', 1, 50], ['Eggy Garbanzo', 1, 60]]],
    ['five egg sixty', [['Egg', 5, 60]]],
    ['two large', [['Large cup', 2, 140]]],
    ['two shirts seven hundred', [['Shirt', 2, 700]]],
  ]],
  /* ---------- (d) one product ---------- */
  'd one product': ['one', [
    ['ফুচকা দিছি তিন প্লেট একশ আশি টাকা', [['Fuchka', 3, 180]]],
    ['একটা ফুসকা ৬০ টাকা', [['Fuchka', 1, 60]]],
    ['পাঁচ প্লেট ফুচকা আড়াইশ টাকা রহিম ভাই বাকি', [['Fuchka', 5, 250]], { customer: 'রহিম ভাই', credit: true }],
    ['one plate fuchka 60 rahim baki', [['Fuchka', 1, 60]], { customer: 'Rahim', credit: true }],
    ['two plate fuchka and one water bottle 20', [['Fuchka', 2, 120], ['new:Water bottle', 1, 20]]],
    ['একটা ঝালমুড়ি ২০ টাকা', [['new:ঝালমুড়ি', 1, 20]]],
    ['দুইটা ১২০ টাকা', [['Fuchka', 2, 120]], { doubtful: true }], // nothing named, but nothing else is sold
  ]],
  /* ---------- (e) 64 products ---------- */
  'e big / Bangla': ['big', [
    ['কবির দুইটা সমুচা বাকি', [['Samucha', 2, 20]], { customer: 'কবির', credit: true }],
    ['দুইটা পান বিশ টাকা', [['Pan', 2, 20]]],
    ['এক গ্লাস পানি ১০ টাকা', [['new:পানি', 1, 10]]],
    ['খালা একটা সাবান নিছে ৬০ টাকা', [['Shaban', 1, 60]], { customer: 'খালা', doubtful: true }],
    ['কাকা দুইটা সিঙ্গারা নিলো', [['Singara', 2, 20]], { customer: 'কাকা', doubtful: true }],
    ['একটা কলম দশ টাকা একটা খাতা চল্লিশ টাকা', [['Kolom', 1, 10], ['Khata', 1, 40]]],
    ['রহিমের খাতায় একটা পিজ্জা বাকি', [['Pizza', 1, 250]], { customer: 'রহিম', credit: true }],
    ['দুইটা চিপস একটা কোক', [['Chips', 2, 40], ['Coke', 1, 30]]],
    ['একটা কেক ত্রিশ টাকা', [['Cake', 1, 30]]],
    ['একটা স্যান্ডউইচ ৮০ টাকা', [['Sandwich', 1, 80]]],
    ['দুইটা নুডলস একশ টাকা', [['Noodles', 2, 100]]],
    ['একটা বার্গার দেড়শ একটা কোল্ড কফি নব্বই', [['Burger', 1, 150], ['Cold coffee', 1, 90]]],
    ['বেল্ট একটা তিনশ টুপি একটা একশ', [['Belt', 1, 300], ['Tupi', 1, 100]]],
    ['দুই হাজার টাকার শাড়ি একটা', [['Saree', 1, 2000]]],
    ['তিনটা পরোটা একটা হালিম একশ টাকা', [['Porota', 3, 30], ['Halim', 1, 100]], { doubtful: true }], // 100 may be for both
    ['একটা ঘড়ি ৫০০ টাকা', [['new:ঘড়ি', 1, 500]]],
  ]],
  'e big / English': ['big', [
    ['one pizza two fifty two coke sixty', [['Pizza', 1, 250], ['Coke', 2, 60]]],
    ['two burger three hundred one chips twenty', [['Burger', 2, 300], ['Chips', 1, 20]]],
    ['one belt 300 and two moja 100', [['Belt', 1, 300], ['Moja', 2, 100]]],
    ['one orange juice 60', [['new:Orange juice', 1, 60]]],
    ['two coke one cake', [['Coke', 2, 60], ['Cake', 1, 35]]],
    ['one toy car 150 one toy gun 200', [['Toy car', 1, 150], ['new:Toy gun', 1, 200]]],
  ]],
};

/** outcome: right | noisy (right, but a needless "Not understood") | flagged (wrong, the seller is asked or warned) | hint (wrong, only a small grey note) | silent */
export function check(parseSale, [text, items, more = {}], menu, opts = { spoken: true }) {
  const r = parseSale(text, menu, opts);
  const got = { items: r.items.map((i) => [i.productId ?? `new:${i.name}`, i.qty, i.total]), customer: r.customer, credit: r.credit, paid: r.paid };
  const want = { items, customer: more.customer ?? '', credit: more.credit ?? false, paid: more.paid ?? null };
  const ok = JSON.stringify(got) === JSON.stringify(want);
  const wantNew = items.filter((i) => i[0].startsWith('new:')).length;
  const asked = r.items.filter((i) => !i.productId).length > wantNew || r.leftover.length > 0 || r.notes.length > 0 || (!r.items.length && items.length > 0);
  const wrongLines = r.items.filter((i, n) => JSON.stringify(got.items[n]) !== JSON.stringify(items[n]));
  const outcome = ok ? (r.leftover.length ? 'noisy' : 'right') : asked ? 'flagged' : wrongLines.some((l) => l.note) ? 'hint' : 'silent';
  return { text, outcome, got, want, leftover: r.leftover, notes: [...r.notes, ...r.items.map((i) => i.note).filter(Boolean)], doubtful: !!more.doubtful };
}
export function runAll(parseSale) {
  const out = {};
  for (const [set, [menu, rows]] of Object.entries(SETS)) out[set] = rows.map((row) => check(parseSale, row, MENUS[menu]));
  return out;
}

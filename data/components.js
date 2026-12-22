// Semantic Radicals (部首) + Phonetic Families (形声字声旁) + Pinyin Texting Picker Quiz
// Designed to unlock 80%+ of Chinese characters through meaning clues + sound clues
window.HSK_COMPONENTS = {
  // ========================================================================
  // 1. 72 High-Leverage Semantic Radicals (部首 · Clues to the Meaning)
  // Format: { id, glyph, variant, pinyin, nameEn, nameTh, cat, pos, hint, examples: [[char, pinyin, en, th], ...] }
  // Categories: "people" | "nature" | "action" | "home" | "life" | "mind"
  // ========================================================================
  radicals: [
    // --- People & Body (คนและร่างกาย) ---
    { id:"r-ren", glyph:"亻", variant:"人", pinyin:"rén", nameEn:"person", nameTh:"คน / บุคคล", cat:"people", pos:"Left", hint:"Standing person — appears in pronouns, roles, and human actions", examples:[["你","nǐ","you","คุณ"],["他","tā","he","เขา"],["们","men","plural (people)","พวก"],["休","xiū","rest (person by tree)","พักผ่อน"],["住","zhù","live / stay","อาศัย"],["作","zuò","work / make","ทำ/งาน"]] },
    { id:"r-nv", glyph:"女", variant:"", pinyin:"nǚ", nameEn:"woman / female", nameTh:"ผู้หญิง / ครอบครัว", cat:"people", pos:"Left / Bottom", hint:"Female relatives, marriage, beauty, and nurturing concepts", examples:[["妈","mā","mom","แม่"],["姐","jiě","older sister","พี่สาว"],["妹","mèi","younger sister","น้องสาว"],["她","tā","she","เธอ"],["好","hǎo","good (woman+child)","ดี"],["婚","hūn","marriage","แต่งงาน"]] },
    { id:"r-zi", glyph:"子", variant:"", pinyin:"zǐ", nameEn:"child / offspring", nameTh:"เด็ก / ลูก", cat:"people", pos:"Left / Bottom", hint:"Children, learning, smallness, and noun suffixes", examples:[["孩","hái","child","เด็ก"],["学","xué","study","เรียน"],["字","zì","character (child under roof)","ตัวอักษร"],["孙","sūn","grandchild","หลาน"],["孝","xiào","filial piety","กตัญญู"]] },
    { id:"r-kou", glyph:"口", variant:"", pinyin:"kǒu", nameEn:"mouth / speech / sound", nameTh:"ปาก / กิน / เสียง", cat:"people", pos:"Left / Top", hint:"Eating, drinking, speaking, exclamations, and openings", examples:[["吃","chī","eat","กิน"],["喝","hē","drink","ดื่ม"],["叫","jiào","call / shout","เรียก"],["唱","chàng","sing","ร้องเพลง"],["吗","ma","question particle","ไหม"],["问","wèn","ask","ถาม"]] },
    { id:"r-mu", glyph:"目", variant:"", pinyin:"mù", nameEn:"eye / vision", nameTh:"ตา / การมองเห็น", cat:"people", pos:"Left / Bottom", hint:"Eyes, looking, sleeping, and visual states", examples:[["眼","yǎn","eye","ตา"],["睛","jīng","eyeball","ลูกตา"],["看","kàn","look (hand over eye)","ดู/มอง"],["睡","shuì","sleep","นอนหลับ"],["盼","pàn","hope / gaze","เฝ้ารอ"]] },
    { id:"r-er", glyph:"耳", variant:"", pinyin:"ěr", nameEn:"ear / hearing", nameTh:"หู / การได้ยิน", cat:"people", pos:"Left / Top", hint:"Hearing, listening, jobs, and connections", examples:[["闻","wén","hear / smell","ได้ยิน/ได้กลิ่น"],["聪","cōng","clever (sharp ear)","ฉลาด"],["聊","liáo","chat","คุยเล่น"],["职","zhí","job / duty","อาชีพ"],["联","lián","connect","เชื่อมต่อ"]] },
    { id:"r-ye", glyph:"页", variant:"", pinyin:"yè", nameEn:"head / page", nameTh:"ศีรษะ / หน้ากระดาษ", cat:"people", pos:"Right", hint:"Head, face, thoughts, topics, and order", examples:[["颜","yán","color / face","สี/ใบหน้า"],["题","tí","topic / question","หัวข้อ/โจทย์"],["顺","shùn","smooth / follow","ราบรื่น"],["烦","fán","annoyed (fire in head)","รำคาญ"],["领","lǐng","collar / lead","นำ/ปกเสื้อ"]] },
    { id:"r-rou", glyph:"月", variant:"肉", pinyin:"ròu / yuè", nameEn:"flesh / body (or moon)", nameTh:"ร่างกาย / เนื้อ (หรือดวงจันทร์)", cat:"people", pos:"Left", hint:"On the left side, 月 almost always means flesh/body parts (from 肉)!", examples:[["脸","liǎn","face","ใบหน้า"],["脑","nǎo","brain","สมอง"],["脚","jiǎo","foot","เท้า"],["胖","pàng","chubby","อ้วน"],["肚","dù","belly / stomach","ท้อง"],["服","fú","clothes / serve","เสื้อผ้า/บริการ"]] },
    { id:"r-zu", glyph:"⻊", variant:"足", pinyin:"zú", nameEn:"foot / leg", nameTh:"เท้า / การวิ่งกระโดด", cat:"people", pos:"Left / Bottom", hint:"Foot movements: running, jumping, kicking, roads", examples:[["跑","pǎo","run","วิ่ง"],["跳","tiào","jump / dance","กระโดด/เต้น"],["踢","tī","kick","เตะ"],["路","lù","road","ถนน"],["跟","gēn","follow / with","ตาม/กับ"]] },
    { id:"r-bing", glyph:"疒", variant:"", pinyin:"nè / bìng", nameEn:"sickness / pain", nameTh:"ความเจ็บป่วย / โรค", cat:"people", pos:"Top-Left", hint:"Illness, aches, tiredness, and physical symptoms", examples:[["病","bìng","sick / illness","ป่วย/โรค"],["疼","téng","ache / hurt","ปวด/เจ็บ"],["痛","tòng","pain","เจ็บปวด"],["瘦","shòu","thin / lean","ผอม"],["疲","pí","fatigued","เหนื่อยล้า"]] },
    { id:"r-shen", glyph:"身", variant:"", pinyin:"shēn", nameEn:"body / self", nameTh:"ร่างกาย / ลำตัว", cat:"people", pos:"Left", hint:"Posture, lying down, hiding, or shooting", examples:[["躺","tǎng","lie down","นอนเหยียด"],["躲","duǒ","hide / dodge","หลบซ่อน"],["射","shè","shoot","ยิง"],["躯","qū","body / torso","ลำตัว"]] },
    { id:"r-gu", glyph:"骨", variant:"", pinyin:"gǔ", nameEn:"bone", nameTh:"กระดูก", cat:"people", pos:"Left", hint:"Skeleton, body frame, and smoothness", examples:[["骼","gé","skeleton","โครงกระดูก"],["体","tǐ","body (simplified)","ร่างกาย"],["髓","suǐ","marrow","ไขกระดูก"],["滑","huá","slippery (water+bone)","ลื่น"]] },

    // --- Nature & Elements (ธรรมชาติและธาตุ) ---
    { id:"r-shui", glyph:"氵", variant:"水", pinyin:"shuǐ", nameEn:"water / liquid", nameTh:"น้ำ / ของเหลว", cat:"nature", pos:"Left", hint:"Three water drops — liquids, washing, rivers, ocean, clarity", examples:[["海","hǎi","sea","ทะเล"],["河","hé","river","แม่น้ำ"],["洗","xǐ","wash","ล้าง"],["游","yóu","swim","ว่ายน้ำ"],["清","qīng","clear / pure","ใสสะอาด"],["渴","kě","thirsty","หิวน้ำ"]] },
    { id:"r-bing2", glyph:"冫", variant:"", pinyin:"bīng", nameEn:"ice / cold", nameTh:"น้ำแข็ง / ความเย็น", cat:"nature", pos:"Left", hint:"Two drops = ice (vs 3 drops = water) — cold, freezing, calm", examples:[["冷","lěng","cold","หนาว"],["冰","bīng","ice","น้ำแข็ง"],["凉","liáng","cool","เย็นสบาย"],["冻","dòng","freeze","แช่แข็ง"],["准","zhǔn","accurate / prepare","แม่นยำ/เตรียม"]] },
    { id:"r-huo", glyph:"火", variant:"灬", pinyin:"huǒ", nameEn:"fire / heat", nameTh:"ไฟ / ความร้อน", cat:"nature", pos:"Left / Bottom", hint:"Flames (火) or 4 fire dots underneath (灬) — cooking, light, heat", examples:[["热","rè","hot","ร้อน"],["灯","dēng","lamp","โคมไฟ"],["炒","chǎo","stir-fry","ผัด"],["烧","shāo","burn / fever","เผา/เป็นไข้"],["点","diǎn","dot / ignite","จุด/โมง"],["照","zhào","shine / photo","ส่อง/ถ่ายรูป"]] },
    { id:"r-ri", glyph:"日", variant:"", pinyin:"rì", nameEn:"sun / day / time", nameTh:"ดวงอาทิตย์ / วัน / เวลา", cat:"nature", pos:"Left / Top", hint:"Sunlight, time periods, weather clarity, and warmth", examples:[["明","míng","bright (sun+moon)","สว่าง/พรุ่งนี้"],["时","shí","time","เวลา"],["早","zǎo","early / morning","เช้า"],["晚","wǎn","evening / late","ค่ำ/สาย"],["晴","qíng","sunny","แดดออก"],["春","chūn","spring","ฤดูใบไม้ผลิ"]] },
    { id:"r-yu", glyph:"雨", variant:"", pinyin:"yǔ", nameEn:"rain / weather", nameTh:"ฝน / สภาพอากาศ", cat:"nature", pos:"Top", hint:"Weather phenomena falling from the sky", examples:[["雪","xuě","snow","หิมะ"],["云","yún","cloud","เมฆ"],["零","líng","zero (raindrops)","ศูนย์"],["雷","léi","thunder","ฟ้าร้อง"],["需","xū","need","ต้องการ"]] },
    { id:"r-tu", glyph:"土", variant:"", pinyin:"tǔ", nameEn:"earth / soil / place", nameTh:"ดิน / สถานที่", cat:"nature", pos:"Left / Bottom", hint:"Ground, buildings, cities, places, and sitting", examples:[["地","dì","ground / place","พื้นดิน"],["城","chéng","city wall","เมือง"],["场","chǎng","field / plaza","สนาม/ลาน"],["坐","zuò","sit (2 people on earth)","นั่ง"],["块","kuài","lump / piece","ก้อน/ชิ้น"],["坏","huài","broken / bad","เสีย/พัง"]] },
    { id:"r-shan", glyph:"山", variant:"", pinyin:"shān", nameEn:"mountain / hill", nameTh:"ภูเขา / เนินเขา", cat:"nature", pos:"Left / Top", hint:"Peaks, islands, cliffs, and landscapes", examples:[["岛","dǎo","island","เกาะ"],["岁","suì","year of age","อายุ/ปี"],["峰","fēng","mountain peak","ยอดเขา"],["岸","àn","shore / bank","ฝั่งน้ำ"],["岭","lǐng","mountain range","เทือกเขา"]] },
    { id:"r-shi", glyph:"石", variant:"", pinyin:"shí", nameEn:"stone / rock", nameTh:"หิน / ของแข็ง", cat:"nature", pos:"Left", hint:"Rocks, hardness, breaking, and research", examples:[["破","pò","broken","แตก/พัง"],["碗","wǎn","bowl","ชาม"],["硬","yìng","hard","แข็ง"],["研","yán","grind / research","วิจัย"],["码","mǎ","number / code","รหัส/หมายเลข"]] },
    { id:"r-jin", glyph:"钅", variant:"金", pinyin:"jīn", nameEn:"metal / gold / money", nameTh:"โลหะ / ทอง / เงิน", cat:"nature", pos:"Left", hint:"Metals, coins, tools, clocks, and keys", examples:[["钱","qián","money","เงิน"],["钟","zhōng","clock / bell","นาฬิกา"],["铁","tiě","iron / subway","เหล็ก/รถไฟใต้ดิน"],["银","yín","silver / bank","เงิน/ธนาคาร"],["错","cuò","wrong / mistake","ผิดพลาด"],["钥","yào","key","กุญแจ"]] },
    { id:"r-feng", glyph:"风", variant:"", pinyin:"fēng", nameEn:"wind", nameTh:"ลม / อากาศพัด", cat:"nature", pos:"Right / Frame", hint:"Wind, drifting, hurricanes", examples:[["飘","piāo","float in wind","ปลิวลอย"],["刮","guā","blow (wind)","พัด (ลม)"],["飓","jù","hurricane","พายุเฮอริเคน"],["飒","sà","breezy / crisp","เย็นสบาย"]] },
    { id:"r-qi", glyph:"气", variant:"", pinyin:"qì", nameEn:"air / gas / breath", nameTh:"อากาศ / ก๊าซ", cat:"nature", pos:"Top-Right", hint:"Gases, atmosphere, and chemical elements", examples:[["氧","yǎng","oxygen","ออกซิเจน"],["氮","dàn","nitrogen","ไนโตรเจน"],["氛","fēn","atmosphere","บรรยากาศ"],["氢","qīng","hydrogen","ไฮโดรเจน"]] },
    { id:"r-tian", glyph:"田", variant:"", pinyin:"tián", nameEn:"field / farm", nameTh:"ทุ่งนา / ขอบเขต", cat:"nature", pos:"Top / Left", hint:"Farmland, boundaries, men (strength + field), thought", examples:[["男","nán","man (field+strength)","ผู้ชาย"],["界","jiè","world / boundary","โลก/ขอบเขต"],["思","sī","think (field+heart)","คิด"],["留","liú","stay / keep","อยู่ต่อ/เก็บไว้"],["画","huà","draw / painting","วาดภาพ"]] },

    // --- Actions, Speech & Movement (การกระทำ พูด และเดินทาง) ---
    { id:"r-shou", glyph:"扌", variant:"手", pinyin:"shǒu", nameEn:"hand / manual action", nameTh:"มือ / การกระทำด้วยมือ", cat:"action", pos:"Left", hint:"One of the most common radicals — grabbing, hitting, pushing, holding", examples:[["打","dǎ","hit / call / play","ตี/โทร"],["找","zhǎo","look for","หา"],["把","bǎ","grasp / handle","จับ/เอา...มา"],["换","huàn","exchange","เปลี่ยน/แลก"],["接","jiē","receive / pick up","รับ"],["提","tí","lift / mention","ยก/เอ่ยถึง"]] },
    { id:"r-yan", glyph:"讠", variant:"言", pinyin:"yán", nameEn:"speech / words / language", nameTh:"คำพูด / ภาษา", cat:"action", pos:"Left", hint:"Speaking, asking, thanking, reading, discussions, and apologies", examples:[["说","shuō","speak","พูด"],["话","huà","words","คำพูด"],["请","qǐng","please / invite","เชิญ/กรุณา"],["谢","xiè","thank","ขอบคุณ"],["读","dú","read aloud","อ่าน"],["记","jì","remember / record","จดจำ"]] },
    { id:"r-chuo", glyph:"辶", variant:"辵", pinyin:"chuò", nameEn:"walk / road / motion", nameTh:"การเดิน / เส้นทาง", cat:"action", pos:"Left-Bottom", hint:"Walking, arriving, distance, passing, choosing, and moving", examples:[["这","zhè","this","นี้"],["进","jìn","enter","เข้า"],["送","sòng","send / deliver","ส่ง/มอบ"],["远","yuǎn","far","ไกล"],["近","jìn","near","ใกล้"],["道","dào","way / road","ทาง"]] },
    { id:"r-chi", glyph:"彳", variant:"", pinyin:"chì", nameEn:"step / street", nameTh:"ก้าวเดิน / การเดินทาง", cat:"action", pos:"Left", hint:"Walking steps, going toward, waiting, very", examples:[["很","hěn","very","มาก"],["得","de / děi","get / must","ได้/ต้อง"],["往","wǎng","toward","มุ่งไปทาง"],["行","xíng","walk / okay","เดิน/ได้"],["街","jiē","street","ถนน"]] },
    { id:"r-zou", glyph:"走", variant:"", pinyin:"zǒu", nameEn:"walk / run / move", nameTh:"เดิน / วิ่ง / ลุกขึ้น", cat:"action", pos:"Left-Bottom", hint:"Getting up, hurrying, surpassing, and fun", examples:[["起","qǐ","rise / get up","ลุกขึ้น"],["超","chāo","exceed / super","เกิน/ซูเปอร์"],["越","yuè","cross / more...","ยิ่ง..."],["趣","qù","interest / fun","น่าสนใจ"],["赶","gǎn","rush / catch up","รีบเร่ง"]] },
    { id:"r-dao", glyph:"刂", variant:"刀", pinyin:"dāo", nameEn:"knife / cut / separate", nameTh:"มีด / การตัดแบ่ง", cat:"action", pos:"Right", hint:"Cutting, dividing, arriving, differentiating, and rules", examples:[["到","dào","arrive","ถึง"],["别","bié","separate / don't","อย่า/แยก"],["刻","kè","carve / quarter hour","แกะสลัก/15นาที"],["利","lì","sharp / benefit","ประโยชน์"],["划","huà","plan / slice","วางแผน"],["刚","gāng","just now / firm","เพิ่งจะ"]] },
    { id:"r-li", glyph:"力", variant:"", pinyin:"lì", nameEn:"power / effort", nameTh:"พลัง / ความพยายาม", cat:"action", pos:"Right / Bottom", hint:"Strength, working, helping, moving, and handling", examples:[["动","dòng","move","เคลื่อนไหว"],["助","zhù","assist","ช่วยเหลือ"],["办","bàn","handle / do","จัดการ"],["加","jiā","add","เพิ่ม"],["努","nǔ","strive","พยายาม"],["功","gōng","merit / success","ความสำเร็จ"]] },
    { id:"r-you", glyph:"又", variant:"", pinyin:"yòu", nameEn:"right hand / again", nameTh:"มือขวา / กระทำซ้ำ", cat:"action", pos:"Left / Right", hint:"Friendship, taking, receiving, opposites, and reactions", examples:[["友","yǒu","friend","เพื่อน"],["对","duì","correct / pair","ถูกต้อง"],["受","shòu","receive / endure","ได้รับ"],["取","qǔ","fetch / take","เอา/รับ"],["反","fǎn","reverse / oppose","ตรงข้าม"]] },
    { id:"r-pu", glyph:"攵", variant:"攴", pinyin:"pū", nameEn:"tap / action / teach", nameTh:"การลงมือ / สอน / ปรับ", cat:"action", pos:"Right", hint:"Doing, releasing, teaching, changing, and collecting", examples:[["做","zuò","do / make","ทำ"],["放","fàng","put / release","วาง/ปล่อย"],["教","jiāo","teach","สอน"],["改","gǎi","change / correct","แก้ไข"],["收","shōu","receive / collect","รับ/เก็บ"],["故","gù","story / reason","เรื่องราว"]] },
    { id:"r-jian", glyph:"见", variant:"", pinyin:"jiàn", nameEn:"see / perceive", nameTh:"มองเห็น / รู้สึก", cat:"action", pos:"Right / Bottom", hint:"Seeing, feeling, observing, and viewpoints", examples:[["觉","jué","feel / sleep","รู้สึก/นอน"],["视","shì","watch / TV","มอง/ทีวี"],["观","guān","observe / view","ชม/ทัศนะ"],["规","guī","rule / compass","กฎระเบียบ"],["亲","qīn","close / parent","ใกล้ชิด"]] },
    { id:"r-qian", glyph:"欠", variant:"", pinyin:"qiàn", nameEn:"yawn / lack / breath", nameTh:"หาว / ขาด / อารมณ์", cat:"action", pos:"Right", hint:"Breathing out, liking, singing, apologizing, and times", examples:[["欢","huān","joyous / welcome","ยินดี"],["歌","gē","song","เพลง"],["次","cì","time / order","ครั้ง"],["歉","qiàn","apologize","ขออภัย"],["吹","chuī","blow","เป่า"]] },
    { id:"r-cun", glyph:"寸", variant:"", pinyin:"cùn", nameEn:"inch / hand measure", nameTh:"นิ้ว / การวัดและจัดการ", cat:"action", pos:"Right / Bottom", hint:"Precision, guiding, waiting, facing, and respect", examples:[["对","duì","correct / toward","ถูก/ต่อ"],["时","shí","time","เวลา"],["导","dǎo","guide / direct","ชี้แนะ/กำกับ"],["封","fēng","seal / envelope","ปิดผนึก"],["尊","zūn","respect","เคารพ"]] },

    // --- Home, Food & Everyday Objects (บ้าน อาหาร และสิ่งของ) ---
    { id:"r-mian", glyph:"宀", variant:"", pinyin:"mián", nameEn:"roof / house", nameTh:"หลังคา / บ้าน", cat:"home", pos:"Top", hint:"Home, safety, rooms, guests, and completeness", examples:[["家","jiā","home / family","บ้าน"],["安","ān","safe / peaceful","ปลอดภัย"],["客","kè","guest","แขก"],["完","wán","finish","เสร็จสิ้น"],["定","dìng","fixed / decide","แน่นอน"],["实","shí","real / solid","จริง"]] },
    { id:"r-guang", glyph:"广", variant:"", pinyin:"guǎng", nameEn:"shelter / building", nameTh:"อาคาร / ร้านค้า", cat:"home", pos:"Top-Left", hint:"Shops, beds, degrees, courtyards, and seats", examples:[["店","diàn","shop / store","ร้านค้า"],["床","chuáng","bed","เตียงนอน"],["座","zuò","seat","ที่นั่ง"],["度","dù","degree / spend","องศา/ระดับ"],["府","fǔ","mansion / gov.","รัฐบาล/จวน"]] },
    { id:"r-men", glyph:"门", variant:"", pinyin:"mén", nameEn:"door / gate", nameTh:"ประตู / ทางเข้า", cat:"home", pos:"Frame", hint:"Doors, rooms, asking, listening, and leisure", examples:[["间","jiān","room / between","ห้อง/ระหว่าง"],["问","wèn","ask (mouth at door)","ถาม"],["闻","wén","hear / news","ได้ยิน/ข่าว"],["闲","xián","idle / free time","ว่าง"],["闹","nào","noisy / lively","คึกคัก"]] },
    { id:"r-shi2", glyph:"饣", variant:"食", pinyin:"shí", nameEn:"food / eating", nameTh:"อาหาร / การกิน", cat:"home", pos:"Left", hint:"Meals, hunger, fullness, restaurants, and drinks", examples:[["饭","fàn","rice / meal","ข้าว/อาหาร"],["饿","è","hungry","หิว"],["饱","bǎo","full (ate enough)","อิ่ม"],["馆","guǎn","restaurant / hall","ร้านอาหาร/หอ"],["饮","yǐn","drink / beverage","เครื่องดื่ม"],["饺","jiǎo","dumpling","เกี๊ยว"]] },
    { id:"r-mi", glyph:"米", variant:"", pinyin:"mǐ", nameEn:"rice / grain", nameTh:"ข้าว / เมล็ดพืช", cat:"home", pos:"Left / Bottom", hint:"Grains, sweets, porridge, flour, and refinement", examples:[["糖","táng","sugar / candy","น้ำตาล/ลูกอม"],["粉","fěn","powder / noodles","แป้ง/ก๋วยเตี๋ยว"],["精","jīng","refined / spirit","ละเอียด/ยอดเยี่ยม"],["料","liào","ingredient / material","วัตถุดิบ"],["糕","gāo","cake / pastry","ขนมเค้ก"]] },
    { id:"r-yi", glyph:"衤", variant:"衣", pinyin:"yī", nameEn:"clothing / fabric", nameTh:"เสื้อผ้า / เครื่องนุ่งห่ม", cat:"home", pos:"Left", hint:"Clothing items (notice 2 dots vs 1 dot in 礻 spirit!)", examples:[["裤","kù","pants","กางเกง"],["衬","chèn","shirt / lining","เสื้อเชิ้ต"],["裙","qún","skirt","กระโปรง"],["被","bèi","quilt / passive 'by'","ผ้าห่ม/ถูก"],["初","chū","beginning (knife+cloth)","แรกเริ่ม"]] },
    { id:"r-si", glyph:"纟", variant:"丝", pinyin:"sī", nameEn:"silk / thread / tie", nameTh:"เส้นด้าย / ความเชื่อมโยง", cat:"home", pos:"Left", hint:"Threads, colors, giving, practicing, organizing, and endings", examples:[["红","hóng","red","สีแดง"],["给","gěi","give","ให้"],["经","jīng","pass / already","ผ่าน/แล้ว"],["练","liàn","practice","ฝึกฝน"],["结","jié","tie / end / marry","ผูก/สรุป"],["级","jí","level / grade","ระดับ"]] },
    { id:"r-jin2", glyph:"巾", variant:"", pinyin:"jīn", nameEn:"cloth / towel", nameTh:"ผ้า / หมวก / ตลาด", cat:"home", pos:"Left / Bottom", hint:"Hats, markets, 常 often, help, and banners", examples:[["帽","mào","hat","หมวก"],["市","shì","market / city","ตลาด/เมือง"],["常","cháng","often","บ่อยๆ"],["帮","bāng","help","ช่วย"],["布","bù","cloth","ผ้า"]] },
    { id:"r-che", glyph:"车", variant:"", pinyin:"chē", nameEn:"vehicle / wheel", nameTh:"รถ / ยานพาหนะ", cat:"home", pos:"Left", hint:"Vehicles, lightness, turning, transporting, and softness", examples:[["轻","qīng","lightweight","เบา"],["较","jiào","compare / relatively","ค่อนข้าง"],["输","shū","transport / lose","แพ้/ขนส่ง"],["辆","liàng","mw. for vehicles","คัน (รถ)"],["转","zhuǎn","turn / transfer","เลี้ยว/เปลี่ยน"]] },
    { id:"r-zhou", glyph:"舟", variant:"", pinyin:"zhōu", nameEn:"boat / ship", nameTh:"เรือ / การเดินเรือ", cat:"home", pos:"Left", hint:"Boats, navigation, airlines, and types", examples:[["船","chuán","boat / ship","เรือ"],["航","háng","sail / flight","การบิน/เดินเรือ"],["般","bān","sort / generally","ทั่วไป/แบบ"],["舰","jiàn","warship","เรือรบ"]] },
    { id:"r-bei", glyph:"贝", variant:"", pinyin:"bèi", nameEn:"shell / money / value", nameTh:"เปลือกหอย / เงินตรา", cat:"home", pos:"Left / Bottom", hint:"Ancient shell currency — buying, prices, wealth, gifts, and duties", examples:[["贵","guì","expensive","แพง"],["费","fèi","fee / spend","ค่าใช้จ่าย"],["负","fù","bear / responsible","รับผิดชอบ"],["责","zé","duty","หน้าที่"],["赚","zhuàn","earn money","หาเงิน"],["贺","hè","congratulate","แสดงความยินดี"]] },
    { id:"r-wang", glyph:"王", variant:"玉", pinyin:"yù / wáng", nameEn:"jade / precious / ball", nameTh:"หยก / อัญมณี / ทรงกลม", cat:"home", pos:"Left", hint:"Gems, glass, balls, playing, and reason/logic", examples:[["玩","wán","play / fun","เล่น"],["球","qiú","ball","ลูกบอล"],["现","xiàn","appear / present","ปัจจุบัน"],["理","lǐ","reason / logic","เหตุผล"],["班","bān","class / shift","ชั้นเรียน/กะ"],["环","huán","ring / environment","สิ่งแวดล้อม"]] },
    { id:"r-min", glyph:"皿", variant:"", pinyin:"mǐn", nameEn:"dish / vessel", nameTh:"ภาชนะ / ถ้วยชาม", cat:"home", pos:"Bottom", hint:"Containers, lids, boxes, and abundance", examples:[["盘","pán","plate / dish","จาน"],["盒","hé","box","กล่อง"],["盖","gài","lid / cover","ฝาปิด"],["盛","shèng","hold / flourishing","ตักใส่/รุ่งเรือง"],["益","yì","benefit","ผลประโยชน์"]] },
    { id:"r-you2", glyph:"酉", variant:"", pinyin:"yǒu", nameEn:"wine jar / fermented", nameTh:"ไหเหล้า / หมักดอง", cat:"home", pos:"Left", hint:"Alcohol, sourness, waking up, and matching", examples:[["酒","jiǔ","alcohol / wine","เหล้า/ไวน์"],["醒","xǐng","wake up / sober","ตื่น"],["酸","suān","sour","เปรี้ยว"],["配","pèi","match / pair","จับคู่"],["醋","cù","vinegar","น้ำส้มสายชู"]] },

    // --- Plants, Wood & Animals (พืช ไม้ และสัตว์) ---
    { id:"r-mu2", glyph:"木", variant:"", pinyin:"mù", nameEn:"wood / tree", nameTh:"ไม้ / ต้นไม้", cat:"life", pos:"Left / Bottom", hint:"Trees, furniture, fruit, buildings, and structures", examples:[["树","shù","tree","ต้นไม้"],["桌","zhuō","table","โต๊ะ"],["椅","yǐ","chair","เก้าอี้"],["楼","lóu","building / floor","ตึก/ชั้น"],["果","guǒ","fruit","ผลไม้"],["杯","bēi","cup","แก้ว"]] },
    { id:"r-cao", glyph:"艹", variant:"草", pinyin:"cǎo", nameEn:"grass / plant", nameTh:"หญ้า / พืช / ดอกไม้", cat:"life", pos:"Top", hint:"Flowers, vegetables, tea, medicine, fruit, and botanical words", examples:[["花","huā","flower","ดอกไม้"],["茶","chá","tea","ชา"],["菜","cài","vegetable / dish","ผัก/กับข้าว"],["药","yào","medicine","ยา"],["草","cǎo","grass","หญ้า"],["蓝","lán","blue (indigo plant)","สีน้ำเงิน"]] },
    { id:"r-zhu", glyph:"⺮", variant:"竹", pinyin:"zhú", nameEn:"bamboo", nameTh:"ไม้ไผ่ / เครื่องเขียน", cat:"life", pos:"Top", hint:"Pens, chopsticks, baskets, counting, and simple/answers", examples:[["笔","bǐ","pen / brush","ปากกา"],["答","dá","answer","ตอบ"],["等","děng","wait / rank","รอ"],["笑","xiào","laugh","หัวเราะ"],["简","jiǎn","simple","เรียบง่าย"],["算","suàn","calculate / plan","คำนวณ"]] },
    { id:"r-he", glyph:"禾", variant:"", pinyin:"hé", nameEn:"grain / crop", nameTh:"รวงข้าว / พืชผล", cat:"life", pos:"Left", hint:"Harvests, autumn, harmony, science, and renting", examples:[["和","hé","and / harmony","และ/สงบ"],["秋","qiū","autumn","ฤดูใบไม้ร่วง"],["种","zhǒng","kind / plant","ชนิด/ปลูก"],["科","kē","science / subject","วิทยาศาสตร์"],["租","zū","rent","เช่า"],["程","chéng","journey / process","ขั้นตอน"]] },
    { id:"r-quan", glyph:"犭", variant:"犬", pinyin:"quǎn", nameEn:"animal / dog", nameTh:"สัตว์สี่เท้า / สุนัข", cat:"life", pos:"Left", hint:"Mammals, pets, guessing, and uniqueness", examples:[["狗","gǒu","dog","สุนัข"],["猫","māo","cat","แมว"],["猪","zhū","pig","หมู"],["猴","hóu","monkey","ลิง"],["猜","cāi","guess","เดา"],["独","dú","alone / unique","โดดเดี่ยว"]] },
    { id:"r-ma", glyph:"马", variant:"", pinyin:"mǎ", nameEn:"horse", nameTh:"ม้า / การขี่", cat:"life", pos:"Left", hint:"Riding, driving, testing, and pride", examples:[["骑","qí","ride (bike/horse)","ขี่"],["验","yàn","test / experience","ทดสอบ/ประสบการณ์"],["驾","jià","drive","ขับขี่"],["骄","jiāo","proud","ภาคภูมิใจ"],["骗","piàn","deceive","หลอกลวง"]] },
    { id:"r-niao", glyph:"鸟", variant:"", pinyin:"niǎo", nameEn:"bird", nameTh:"นก / สัตว์ปีก", cat:"life", pos:"Right", hint:"Birds, chickens, ducks, and chirping", examples:[["鸡","jī","chicken","ไก่"],["鸭","yā","duck","เป็ด"],["鹅","é","goose","ห่าน"],["鸣","míng","chirp / ring","ร้อง (นก)"]] },
    { id:"r-yu2", glyph:"鱼", variant:"", pinyin:"yú", nameEn:"fish", nameTh:"ปลา / ของสด", cat:"life", pos:"Left", hint:"Fish species and freshness (fish + sheep = 鲜 fresh!)", examples:[["鲜","xiān","fresh (fish+sheep)","สดใหม่"],["鲤","lǐ","carp","ปลาคาร์ป"],["鲸","jīng","whale","วาฬ"],["鲁","lǔ","Shandong / Lu","แคว้นหลู่"]] },
    { id:"r-chong", glyph:"虫", variant:"", pinyin:"chóng", nameEn:"insect / bug", nameTh:"แมลง / สัตว์เลื้อยคลาน", cat:"life", pos:"Left", hint:"Bugs, eggs, honey, and crabs", examples:[["蛋","dàn","egg","ไข่"],["蜜","mì","honey","น้ำผึ้ง"],["蝶","dié","butterfly","ผีเสื้อ"],["蛇","shé","snake","งู"],["蚂","mǎ","ant","มด"]] },
    { id:"r-niu", glyph:"牛", variant:"牜", pinyin:"niú", nameEn:"cow / ox", nameTh:"วัว / สิ่งของ", cat:"life", pos:"Left", hint:"Cattle, things/objects, and special", examples:[["物","wù","thing / object","สิ่งของ"],["特","tè","special","พิเศษ"],["牧","mù","herd cattle","เลี้ยงสัตว์"],["牲","shēng","livestock","ปศุสัตว์"]] },

    // --- Mind, Emotion, Society & Values (จิตใจ สังคม และค่านิยม) ---
    { id:"r-xin", glyph:"忄", variant:"心", pinyin:"xīn", nameEn:"heart / emotion / mind", nameTh:"ใจ / อารมณ์ความรู้สึก", cat:"mind", pos:"Left / Bottom", hint:"Standing heart (忄) or bottom heart (心) — feelings, thoughts, speed", examples:[["快","kuài","fast / happy","เร็ว/สุข"],["慢","màn","slow","ช้า"],["忙","máng","busy","ยุ่ง"],["怕","pà","afraid","กลัว"],["情","qíng","feeling","อารมณ์"],["想","xiǎng","think / miss","คิด/อยาก"]] },
    { id:"r-shi3", glyph:"礻", variant:"示", pinyin:"shì", nameEn:"spirit / ritual / blessing", nameTh:"พิธีกรรม / พร / มารยาท", cat:"mind", pos:"Left", hint:"Only 1 dot on top-right (vs 2 in 衤 clothes) — blessings, society, gifts", examples:[["祝","zhù","wish / bless","อวยพร"],["福","fú","blessing / fortune","ความสุข/โชค"],["礼","lǐ","gift / etiquette","ของขวัญ/มารยาท"],["社","shè","society","สังคม"],["神","shén","god / spirit","เทพเจ้า"],["视","shì","look / view","มอง/ทีวี"]] },
    { id:"r-er2", glyph:"阝(L)", variant:"阜", pinyin:"fù", nameEn:"mound / steps (LEFT)", nameTh:"เนินดิน / ขั้นบันได (ด้านซ้าย)", cat:"mind", pos:"Left", hint:"On the LEFT side, 阝 means hill/steps — 院 courtyard, 阳 sun-side, 阴 shade", examples:[["院","yuàn","courtyard / hospital","โรงพยาบาล"],["阳","yáng","sun / positive","ดวงอาทิตย์"],["阴","yīn","cloudy / shade","ฟ้าครึ้ม"],["除","chú","remove / except","นอกจาก"],["陪","péi","accompany","อยู่เป็นเพื่อน"],["阿","ā","prefix (auntie)","อา (คำนำหน้า)"]] },
    { id:"r-er3", glyph:"阝(R)", variant:"邑", pinyin:"yì", nameEn:"city / district (RIGHT)", nameTh:"เมือง / เขตแดน (ด้านขวา)", cat:"mind", pos:"Right", hint:"On the RIGHT side, 阝 means city/place — 都 capital/all, 那 that, 哪 which", examples:[["都","dōu / dū","all / capital city","ทั้งหมด/เมืองหลวง"],["那","nà","that","นั้น"],["哪","nǎ","which / where","ไหน"],["邻","lín","neighbor","เพื่อนบ้าน"],["邮","yóu","post / mail","ไปรษณีย์"],["部","bù","part / department","ส่วน/แผนก"]] },
    { id:"r-wei", glyph:"囗", variant:"", pinyin:"wéi", nameEn:"enclosure / border", nameTh:"กรอบล้อม / อาณาเขต", cat:"mind", pos:"Frame", hint:"Outer box enclosing things — country, garden, return, because", examples:[["国","guó","country","ประเทศ"],["园","yuán","park / garden","สวน"],["回","huí","return","กลับ"],["因","yīn","because","เพราะว่า"],["图","tú","picture / map","ภาพ/แผนที่"],["圆","yuán","round","กลม"]] },
    { id:"r-da", glyph:"大", variant:"", pinyin:"dà", nameEn:"big / person outstretched", nameTh:"ใหญ่ / เกินขนาด", cat:"mind", pos:"Top / Bottom", hint:"Scale, excess, beauty, and wonder", examples:[["太","tài","too / extremely","เกินไป"],["天","tiān","sky / day","ท้องฟ้า/วัน"],["夫","fū","husband","สามี"],["奇","qí","strange / wonder","แปลกมหัศจรรย์"],["奖","jiǎng","prize / award","รางวัล"]] },
    { id:"r-xiao", glyph:"小", variant:"⺌", pinyin:"xiǎo", nameEn:"small / few", nameTh:"เล็ก / น้อย", cat:"mind", pos:"Top / Bottom", hint:"Smallness, scarcity, sharpness, and 常 often", examples:[["少","shǎo","few / little","น้อย"],["尖","jiān","sharp (small+big)","แหลม"],["尘","chén","dust (small+earth)","ฝุ่น"],["尚","shàng","still / esteem","ยังคง/นิยม"],["当","dāng","when / serve as","เมื่อ/เป็น"]] },
    { id:"r-si2", glyph:"厶", variant:"", pinyin:"sī", nameEn:"private / cocoon", nameTh:"ส่วนตัว / เฉพาะตน", cat:"mind", pos:"Top / Bottom", hint:"Self, going, participating, and public", examples:[["去","qù","go","ไป"],["私","sī","private","ส่วนตัว"],["公","gōng","public","สาธารณะ"],["参","cān","participate","เข้าร่วม"],["台","tái","platform / stage","เวที/เครื่อง"]] },
    { id:"r-li2", glyph:"立", variant:"", pinyin:"lì", nameEn:"stand / establish", nameTh:"ยืน / ก่อตั้ง", cat:"mind", pos:"Left / Top", hint:"Standing upright — stations, seats, competition, and kids", examples:[["站","zhàn","stand / station","ยืน/สถานี"],["位","wèi","seat / polite mw.","ตำแหน่ง/ท่าน"],["音","yīn","sound","เสียง"],["竞","jìng","compete","แข่งขัน"],["童","tóng","child","เด็ก"]] },
    { id:"r-bai", glyph:"白", variant:"", pinyin:"bái", nameEn:"white / clear", nameTh:"สีขาว / ชัดเจน", cat:"mind", pos:"Left / Top", hint:"Clarity, brightness, hundred, and 's particle 的", examples:[["的","de","possessive 's","ของ/ที่"],["百","bǎi","hundred","หนึ่งร้อย"],["皇","huáng","emperor","จักรพรรดิ"],["皆","jiē","all","ล้วนแต่"]] },
    { id:"r-ge", glyph:"戈", variant:"", pinyin:"gē", nameEn:"halberd / weapon / guard", nameTh:"อาวุธ / ปกป้อง / สงคราม", cat:"mind", pos:"Right", hint:"Ancient polearm — 'I' (我), succeed (成), or (或), find (找), war (战)", examples:[["我","wǒ","I / me","ฉัน"],["成","chéng","succeed / become","สำเร็จ"],["或","huò","or / perhaps","หรือ"],["找","zhǎo","look for","หา"],["战","zhàn","war / battle","สงคราม"]] },
    { id:"r-shi4", glyph:"士", variant:"", pinyin:"shì", nameEn:"scholar / soldier", nameTh:"บัณฑิต / ผู้รู้", cat:"mind", pos:"Top", hint:"Upper stroke longer than lower (vs 土 earth) — luck, voice, selling", examples:[["吉","jí","auspicious / lucky","เป็นมงคล"],["声","shēng","voice / sound","เสียง"],["壳","ké","shell","เปลือก"],["壮","zhuàng","strong","แข็งแรง"]] }
  ],

  // ========================================================================
  // 2. 30 Iconic Phonetic Families (形声字 · Swap the Radical Lab!)
  // Each phonetic base unlocks 4–7 everyday characters!
  // ========================================================================
  phonetics: [
    {
      id:"ph-qing", base:"青", pinyin:"qīng", meaningEn:"blue-green / youth", meaningTh:"สีเขียวคราม / วัยเยาว์",
      note:"The #1 classic phono-semantic family! Keep 青 on the right (sound ~ qīng / jīng) and swap the left semantic radical to unlock 7 super-common words.",
      members:[
        { char:"请", pinyin:"qǐng", radical:"讠", radEn:"speech", radTh:"คำพูด", en:"please / invite", th:"กรุณา / เชิญ", word:"请问 (qǐngwèn · excuse me)", hsk:1 },
        { char:"清", pinyin:"qīng", radical:"氵", radEn:"water", radTh:"น้ำ", en:"clear / pure", th:"ใสสะอาด / ชัดเจน", word:"清楚 (qīngchu · clear)", hsk:3 },
        { char:"晴", pinyin:"qíng", radical:"日", radEn:"sun", radTh:"ดวงอาทิตย์", en:"sunny / clear sky", th:"แดดออก / แจ่มใส", word:"晴天 (qíngtiān · sunny day)", hsk:2 },
        { char:"情", pinyin:"qíng", radical:"忄", radEn:"heart", radTh:"หัวใจ/อารมณ์", en:"feeling / emotion", th:"อารมณ์ / ความรัก", word:"心情 (xīnqíng · mood)", hsk:2 },
        { char:"睛", pinyin:"jīng", radical:"目", radEn:"eye", radTh:"ตา", en:"eyeball", th:"ลูกตา / ดวงตา", word:"眼睛 (yǎnjing · eyes)", hsk:2 },
        { char:"精", pinyin:"jīng", radical:"米", radEn:"rice/grain", radTh:"ข้าว", en:"refined / spirit", th:"ประณีต / ยอดเยี่ยม", word:"精彩 (jīngcǎi · wonderful)", hsk:4 },
        { char:"蜻", pinyin:"qīng", radical:"虫", radEn:"insect", radTh:"แมลง", en:"dragonfly", th:"แมลงปอ", word:"蜻蜓 (qīngtíng · dragonfly)", hsk:6 }
      ]
    },
    {
      id:"ph-ma", base:"马", pinyin:"mǎ", meaningEn:"horse", meaningTh:"ม้า",
      note:"Swap the left radical onto 马 (mǎ) and every single character stays in the 'ma' sound family (mā / má / mǎ / mà / ma)!",
      members:[
        { char:"妈", pinyin:"mā", radical:"女", radEn:"woman", radTh:"ผู้หญิง", en:"mom / mother", th:"แม่", word:"妈妈 (māma · mom)", hsk:1 },
        { char:"吗", pinyin:"ma", radical:"口", radEn:"mouth", radTh:"ปาก", en:"yes/no question", th:"ไหม / เหรอ", word:"好吗 (hǎo ma · okay?)", hsk:1 },
        { char:"骂", pinyin:"mà", radical:"口口", radEn:"two mouths", radTh:"สองปาก", en:"scold / curse", th:"ดุ / ด่า", word:"骂人 (màrén · scold)", hsk:5 },
        { char:"码", pinyin:"mǎ", radical:"石", radEn:"stone", radTh:"หิน", en:"number / code", th:"รหัส / หมายเลข", word:"密码 (mìmǎ · password)", hsk:4 },
        { char:"蚂", pinyin:"mǎ", radical:"虫", radEn:"insect", radTh:"แมลง", en:"ant", th:"มด", word:"蚂蚁 (mǎyǐ · ant)", hsk:5 }
      ]
    },
    {
      id:"ph-ba", base:"巴", pinyin:"bā", meaningEn:"cling to / hope", meaningTh:"เกาะติด / คาดหวัง",
      note:"The 巴 (bā) family gives you dad, suggestion particle, bar, scar, and climbing — almost all pronounced 'ba'!",
      members:[
        { char:"爸", pinyin:"bà", radical:"父", radEn:"father", radTh:"พ่อ", en:"dad / father", th:"คุณพ่อ", word:"爸爸 (bàba · dad)", hsk:1 },
        { char:"吧", pinyin:"ba", radical:"口", radEn:"mouth", radTh:"ปาก", en:"suggestion particle", th:"เถอะ / นะ", word:"好吧 (hǎo ba · alright)", hsk:2 },
        { char:"把", pinyin:"bǎ", radical:"扌", radEn:"hand", radTh:"มือ", en:"hold / handle / bǎ", th:"จับ / เอา...มา...", word:"把手 (bǎshǒu · handle)", hsk:3 },
        { char:"爬", pinyin:"pá", radical:"爪", radEn:"claw", radTh:"กรงเล็บ", en:"climb / crawl", th:"ปีน / คลาน", word:"爬山 (páshān · hike)", hsk:3 },
        { char:"疤", pinyin:"bā", radical:"疒", radEn:"sickness", radTh:"เจ็บป่วย", en:"scar", th:"แผลเป็น", word:"伤疤 (shāngbā · scar)", hsk:6 }
      ]
    },
    {
      id:"ph-bao", base:"包", pinyin:"bāo", meaningEn:"wrap / bag", meaningTh:"ห่อ / กระเป๋า",
      note:"Add radicals to 包 (bāo) to get full stomach (food), hug (hand), run (foot), soak (water), and firecracker (fire)!",
      members:[
        { char:"饱", pinyin:"bǎo", radical:"饣", radEn:"food", radTh:"อาหาร", en:"full (after eating)", th:"อิ่ม", word:"吃饱 (chībǎo · eat full)", hsk:3 },
        { char:"抱", pinyin:"bào", radical:"扌", radEn:"hand", radTh:"มือ", en:"hug / hold", th:"กอด / อุ้ม", word:"抱歉 (bàoqiàn · sorry)", hsk:4 },
        { char:"跑", pinyin:"pǎo", radical:"⻊", radEn:"foot", radTh:"เท้า", en:"run", th:"วิ่ง", word:"跑步 (pǎobù · jog)", hsk:2 },
        { char:"泡", pinyin:"pào", radical:"氵", radEn:"water", radTh:"น้ำ", en:"soak / steep / bubble", th:"แช่ / ชงชา / ฟอง", word:"泡茶 (pàochá · brew tea)", hsk:5 },
        { char:"炮", pinyin:"pào", radical:"火", radEn:"fire", radTh:"ไฟ", en:"firecracker / cannon", th:"ประทัด / ปืนใหญ่", word:"鞭炮 (biānpào · firecrackers)", hsk:5 }
      ]
    },
    {
      id:"ph-fang", base:"方", pinyin:"fāng", meaningEn:"direction / square", meaningTh:"ทิศทาง / สี่เหลี่ยม",
      note:"Super clean sound family: 方 (fāng) powers room, visit, prevent, put/release, and fragrant!",
      members:[
        { char:"房", pinyin:"fáng", radical:"户", radEn:"door/home", radTh:"บ้าน/ประตู", en:"house / room", th:"บ้าน / ห้อง", word:"房间 (fángjiān · room)", hsk:2 },
        { char:"访", pinyin:"fǎng", radical:"讠", radEn:"speech", radTh:"คำพูด", en:"visit / interview", th:"เยี่ยมเยือน / สัมภาษณ์", word:"采访 (cǎifǎng · interview)", hsk:5 },
        { char:"防", pinyin:"fáng", radical:"阝", radEn:"mound/wall", radTh:"กำแพง/เนิน", en:"defend / prevent", th:"ป้องกัน", word:"防止 (fángzhǐ · prevent)", hsk:5 },
        { char:"放", pinyin:"fàng", radical:"攵", radEn:"hand action", radTh:"ลงมือทำ", en:"put / release", th:"วาง / ปล่อย", word:"放心 (fàngxīn · relax)", hsk:3 },
        { char:"芳", pinyin:"fāng", radical:"艹", radEn:"grass/flower", radTh:"ดอกไม้", en:"fragrant", th:"หอมกรุ่น", word:"芳香 (fāngxiāng · fragrant)", hsk:6 }
      ]
    },
    {
      id:"ph-fen", base:"分", pinyin:"fēn", meaningEn:"divide / minute", meaningTh:"แบ่ง / นาที",
      note:"分 (fēn) sounds like 'fen/pan' across powder, share/portion, atmosphere, and hope!",
      members:[
        { char:"份", pinyin:"fèn", radical:"亻", radEn:"person", radTh:"คน", en:"portion / share / copy", th:"ส่วน / ฉบับ", word:"一份 (yí fèn · one serving)", hsk:4 },
        { char:"粉", pinyin:"fěn", radical:"米", radEn:"rice", radTh:"ข้าว", en:"powder / pink / noodles", th:"แป้ง / สีชมพู / เส้น", word:"粉丝 (fěnsī · fan / noodles)", hsk:5 },
        { char:"纷", pinyin:"fēn", radical:"纟", radEn:"silk", radTh:"เส้นด้าย", en:"numerous / tangled", th:"มากมายต่อเนื่อง", word:"纷纷 (fēnfēn · one after another)", hsk:5 },
        { char:"氛", pinyin:"fēn", radical:"气", radEn:"air/gas", radTh:"อากาศ", en:"atmosphere", th:"บรรยากาศ", word:"气氛 (qìfēn · atmosphere)", hsk:4 },
        { char:"盼", pinyin:"pàn", radical:"目", radEn:"eye", radTh:"ตา", en:"long for / hope", th:"ตั้งตารอคอย", word:"盼望 (pànwàng · look forward)", hsk:5 }
      ]
    },
    {
      id:"ph-gong", base:"工", pinyin:"gōng", meaningEn:"work / labor", meaningTh:"งาน / ช่าง",
      note:"工 (gōng) acts as the sound core for red, empty, success, river, and rainbow!",
      members:[
        { char:"红", pinyin:"hóng", radical:"纟", radEn:"silk", radTh:"เส้นด้าย", en:"red", th:"สีแดง", word:"红色 (hóngsè · red)", hsk:2 },
        { char:"空", pinyin:"kōng", radical:"穴", radEn:"cave/space", radTh:"โพรง/ว่าง", en:"empty / sky / free time", th:"ว่าง / ท้องฟ้า", word:"空调 (kōngtiáo · AC)", hsk:3 },
        { char:"功", pinyin:"gōng", radical:"力", radEn:"power", radTh:"พลัง", en:"merit / achievement", th:"ความสำเร็จ / ผลงาน", word:"成功 (chénggōng · succeed)", hsk:4 },
        { char:"江", pinyin:"jiāng", radical:"氵", radEn:"water", radTh:"น้ำ", en:"large river", th:"แม่น้ำสายใหญ่", word:"长江 (Chángjiāng · Yangtze)", hsk:5 },
        { char:"虹", pinyin:"hóng", radical:"虫", radEn:"creature", radTh:"แมลง/สัตว์", en:"rainbow", th:"สายรุ้ง", word:"彩虹 (cǎihóng · rainbow)", hsk:5 }
      ]
    },
    {
      id:"ph-gu", base:"古", pinyin:"gǔ", meaningEn:"ancient / old", meaningTh:"โบราณ / เก่าแก่",
      note:"古 (gǔ) builds story, aunt, estimate, solid, and bitter — notice how cleanly the sound carries!",
      members:[
        { char:"故", pinyin:"gù", radical:"攵", radEn:"action", radTh:"การกระทำ", en:"story / old / reason", th:"เรื่องราว / สาเหตุ", word:"故事 (gùshi · story)", hsk:3 },
        { char:"姑", pinyin:"gū", radical:"女", radEn:"woman", radTh:"ผู้หญิง", en:"aunt / young girl", th:"อาหญิง / หญิงสาว", word:"姑娘 (gūniang · girl)", hsk:5 },
        { char:"估", pinyin:"gū", radical:"亻", radEn:"person", radTh:"คน", en:"estimate / guess", th:"ประเมิน / คาดคะเน", word:"估计 (gūjì · estimate)", hsk:4 },
        { char:"苦", pinyin:"kǔ", radical:"艹", radEn:"grass/herb", radTh:"พืชสมุนไพร", en:"bitter / hardship", th:"ขม / ลำบาก", word:"辛苦 (xīnkǔ · hard work)", hsk:4 },
        { char:"固", pinyin:"gù", radical:"囗", radEn:"enclosure", radTh:"กรอบล้อม", en:"solid / firm", th:"มั่นคง / แข็งแรง", word:"固定 (gùdìng · fixed)", hsk:5 }
      ]
    },
    {
      id:"ph-guo", base:"果", pinyin:"guǒ", meaningEn:"fruit / result", meaningTh:"ผลไม้ / ผลลัพธ์",
      note:"Swap radicals on 果 (guǒ) to learn lesson (speech), small round item (head/page), wrap (clothes), and nest!",
      members:[
        { char:"课", pinyin:"kè", radical:"讠", radEn:"speech", radTh:"คำพูด", en:"lesson / class", th:"บทเรียน / คาบเรียน", word:"上课 (shàngkè · attend class)", hsk:2 },
        { char:"颗", pinyin:"kē", radical:"页", radEn:"head/bead", radTh:"เม็ด/หัว", en:"mw. for small round things", th:"เม็ด / ดวง", word:"一颗星 (yì kē xīng · a star)", hsk:5 },
        { char:"棵", pinyin:"kē", radical:"木", radEn:"tree", radTh:"ต้นไม้", en:"mw. for trees/plants", th:"ต้น (ลักษณนาม)", word:"一棵树 (yì kē shù · a tree)", hsk:4 },
        { char:"裹", pinyin:"guǒ", radical:"衣", radEn:"clothes", radTh:"เสื้อผ้า", en:"wrap / parcel", th:"ห่อ / พัสดุ", word:"包裹 (bāoguǒ · parcel)", hsk:5 }
      ]
    },
    {
      id:"ph-hu", base:"胡", pinyin:"hú", meaningEn:"reckless / beard", meaningTh:"มั่ว / หนวด",
      note:"Almost 100% identical pronunciation 'hú' across lake, butterfly, paste, and gourd!",
      members:[
        { char:"湖", pinyin:"hú", radical:"氵", radEn:"water", radTh:"น้ำ", en:"lake", th:"ทะเลสาบ", word:"西湖 (Xīhú · West Lake)", hsk:4 },
        { char:"蝴", pinyin:"hú", radical:"虫", radEn:"insect", radTh:"แมลง", en:"butterfly", th:"ผีเสื้อ", word:"蝴蝶 (húdié · butterfly)", hsk:5 },
        { char:"糊", pinyin:"hú", radical:"米", radEn:"rice", radTh:"ข้าว", en:"paste / blurry / muddled", th:"แป้งเปียก / เลอะเลือน", word:"模糊 (móhu · blurry)", hsk:5 },
        { char:"葫", pinyin:"hú", radical:"艹", radEn:"plant", radTh:"พืช", en:"bottle gourd", th:"น้ำเต้า", word:"葫芦 (húlu · gourd)", hsk:6 }
      ]
    },
    {
      id:"ph-ji", base:"几", pinyin:"jǐ", meaningEn:"how many / small table", meaningTh:"กี่ / โต๊ะเล็ก",
      note:"Super useful HSK 1–3 family: 几 (jǐ) gives machine/phone, hungry, muscle, and讥!",
      members:[
        { char:"机", pinyin:"jī", radical:"木", radEn:"wood/device", radTh:"ไม้/เครื่อง", en:"machine / opportunity", th:"เครื่อง / โอกาส", word:"手机 (shǒujī · phone)", hsk:1 },
        { char:"饥", pinyin:"jī", radical:"饣", radEn:"food", radTh:"อาหาร", en:"hungry / famine", th:"หิวโหย", word:"饥饿 (jī'è · hunger)", hsk:6 },
        { char:"肌", pinyin:"jī", radical:"月", radEn:"flesh/body", radTh:"เนื้อ/ร่างกาย", en:"muscle / skin", th:"กล้ามเนื้อ", word:"肌肉 (jīròu · muscle)", hsk:5 },
        { char:"讥", pinyin:"jī", radical:"讠", radEn:"speech", radTh:"คำพูด", en:"mock / ridicule", th:"เยาะเย้ย", word:"讥笑 (jīxiào · mock)", hsk:6 }
      ]
    },
    {
      id:"ph-jia", base:"加", pinyin:"jiā", meaningEn:"add / plus", meaningTh:"เพิ่ม / บวก",
      note:"加 (jiā) unlocks coffee (mouth), shelf (wood), congratulate (money/shell), and drive (horse)!",
      members:[
        { char:"咖", pinyin:"kā", radical:"口", radEn:"mouth", radTh:"ปาก", en:"coffee (phonetic)", th:"กาแฟ (คำทับศัพท์)", word:"咖啡 (kāfēi · coffee)", hsk:2 },
        { char:"架", pinyin:"jià", radical:"木", radEn:"wood", radTh:"ไม้", en:"shelf / frame / fight", th:"ชั้นวาง / ทะเลาะ", word:"书架 (shūjià · bookshelf)", hsk:4 },
        { char:"贺", pinyin:"hè", radical:"贝", radEn:"shell/gift", radTh:"เงิน/ของขวัญ", en:"congratulate", th:"แสดงความยินดี", word:"祝贺 (zhùhè · congratulate)", hsk:4 },
        { char:"驾", pinyin:"jià", radical:"马", radEn:"horse", radTh:"ม้า", en:"drive / pilot", th:"ขับขี่", word:"驾驶 (jiàshǐ · drive)", hsk:5 }
      ]
    },
    {
      id:"ph-jiao", base:"交", pinyin:"jiāo", meaningEn:"cross / hand over / exchange", meaningTh:"แลกเปลี่ยน / มอบ / คบหา",
      note:"交 (jiāo) sounds like jiào/xiào/jiǎo across school, relatively, dumpling, and suburbs!",
      members:[
        { char:"校", pinyin:"xiào", radical:"木", radEn:"wood", radTh:"ไม้", en:"school", th:"โรงเรียน", word:"学校 (xuéxiào · school)", hsk:1 },
        { char:"较", pinyin:"jiào", radical:"车", radEn:"vehicle", radTh:"รถ", en:"compare / relatively", th:"ค่อนข้าง / เปรียบเทียบ", word:"比较 (bǐjiào · fairly)", hsk:3 },
        { char:"饺", pinyin:"jiǎo", radical:"饣", radEn:"food", radTh:"อาหาร", en:"dumpling", th:"เกี๊ยว", word:"饺子 (jiǎozi · dumplings)", hsk:4 },
        { char:"效", pinyin:"xiào", radical:"攵", radEn:"action", radTh:"ลงมือทำ", en:"effect / result", th:"ผลลัพธ์ / ประสิทธิภาพ", word:"效果 (xiàoguǒ · effect)", hsk:4 },
        { char:"郊", pinyin:"jiāo", radical:"阝(R)", radEn:"district", radTh:"เมือง/เขต", en:"suburbs", th:"ชานเมือง", word:"郊区 (jiāoqū · suburbs)", hsk:5 }
      ]
    },
    {
      id:"ph-ke", base:"可", pinyin:"kě", meaningEn:"can / may / approve", meaningTh:"สามารถ / ได้",
      note:"One of the most reliable HSK 1–3 sound clues: 可 (kě) unlocks older brother, song, river, and what!",
      members:[
        { char:"哥", pinyin:"gē", radical:"可可", radEn:"double 可", radTh:"เสียงร้องซ้อน", en:"older brother", th:"พี่ชาย", word:"哥哥 (gēge · older bro)", hsk:2 },
        { char:"歌", pinyin:"gē", radical:"欠", radEn:"breath/sing", radTh:"ลมหายใจ", en:"song", th:"เพลง", word:"唱歌 (chànggē · sing)", hsk:2 },
        { char:"河", pinyin:"hé", radical:"氵", radEn:"water", radTh:"น้ำ", en:"river", th:"แม่น้ำ", word:"黄河 (Huánghé · Yellow River)", hsk:3 },
        { char:"何", pinyin:"hé", radical:"亻", radEn:"person", radTh:"คน", en:"what / how / any", th:"อะไร / อย่างไร", word:"如何 (rúhé · how)", hsk:4 },
        { char:"奇", pinyin:"qí", radical:"大", radEn:"big", radTh:"ใหญ่", en:"strange / amazing", th:"แปลก / มหัศจรรย์", word:"奇怪 (qíguài · strange)", hsk:3 }
      ]
    },
    {
      id:"ph-liang", base:"良", pinyin:"liáng", meaningEn:"good / fine", meaningTh:"ดีงาม",
      note:"良 (liáng) gives you wave (water), bright/clear (moon), wolf (animal), and mother/girl (woman)!",
      members:[
        { char:"浪", pinyin:"làng", radical:"氵", radEn:"water", radTh:"น้ำ", en:"wave / romantic / waste", th:"คลื่น / โรแมนติก", word:"浪漫 (làngmàn · romantic)", hsk:4 },
        { char:"朗", pinyin:"lǎng", radical:"月", radEn:"moon", radTh:"ดวงจันทร์", en:"bright / cheerful / read aloud", th:"สดใส / อ่านออกเสียง", word:"朗读 (lǎngdú · read aloud)", hsk:5 },
        { char:"狼", pinyin:"láng", radical:"犭", radEn:"animal", radTh:"สัตว์", en:"wolf", th:"หมาป่า", word:"狼狈 (lángbèi · in a tight spot)", hsk:6 },
        { char:"娘", pinyin:"niáng", radical:"女", radEn:"woman", radTh:"ผู้หญิง", en:"mother / young woman", th:"แม่ / หญิงสาว", word:"姑娘 (gūniang · girl)", hsk:5 },
        { char:"粮", pinyin:"liáng", radical:"米", radEn:"rice", radTh:"ข้าว", en:"grain / food supplies", th:"เสบียงธัญพืช", word:"粮食 (liángshi · grain)", hsk:5 }
      ]
    },
    {
      id:"ph-ling", base:"令", pinyin:"lìng", meaningEn:"order / command / make", meaningTh:"คำสั่ง / ทำให้",
      note:"令 (lìng) gives cold (ice), zero (rain), neighbor (district), collar/lead (head), and age (teeth)!",
      members:[
        { char:"冷", pinyin:"lěng", radical:"冫", radEn:"ice", radTh:"น้ำแข็ง", en:"cold", th:"หนาว", word:"很冷 (hěn lěng · very cold)", hsk:1 },
        { char:"零", pinyin:"líng", radical:"雨", radEn:"rain", radTh:"ฝน", en:"zero", th:"ศูนย์", word:"零下 (língxià · below zero)", hsk:2 },
        { char:"邻", pinyin:"lín", radical:"阝(R)", radEn:"city/place", radTh:"เขต/เมือง", en:"neighbor", th:"เพื่อนบ้าน", word:"邻居 (línjū · neighbor)", hsk:3 },
        { char:"领", pinyin:"lǐng", radical:"页", radEn:"head", radTh:"ศีรษะ", en:"collar / lead / receive", th:"นำ / ปกเสื้อ / รับ", word:"领导 (lǐngdǎo · leader)", hsk:5 },
        { char:"龄", pinyin:"líng", radical:"齿", radEn:"teeth", radTh:"ฟัน", en:"age (years)", th:"อายุ", word:"年龄 (niánlíng · age)", hsk:4 }
      ]
    },
    {
      id:"ph-men", base:"门", pinyin:"mén", meaningEn:"door / gate", meaningTh:"ประตู",
      note:"门 (mén) isn't just a door — it's also a phonetic core in 们 (plural), 闷 (stuffy/bored), and 问 (ask)!",
      members:[
        { char:"们", pinyin:"men", radical:"亻", radEn:"person", radTh:"คน", en:"plural suffix", th:"พวก (พหูพจน์)", word:"我们 (wǒmen · we)", hsk:1 },
        { char:"闷", pinyin:"mēn / mèn", radical:"心", radEn:"heart", radTh:"หัวใจ", en:"stuffy / bored / depressed", th:"อึดอัด / เบื่อหน่าย", word:"闷热 (mēnrè · muggy)", hsk:5 },
        { char:"问", pinyin:"wèn", radical:"口", radEn:"mouth", radTh:"ปาก", en:"ask", th:"ถาม", word:"问题 (wèntí · question)", hsk:2 },
        { char:"闻", pinyin:"wén", radical:"耳", radEn:"ear", radTh:"หู", en:"hear / smell / news", th:"ได้ยิน / ข่าว", word:"新闻 (xīnwén · news)", hsk:3 }
      ]
    },
    {
      id:"ph-pi", base:"皮", pinyin:"pí", meaningEn:"skin / leather / peel", meaningTh:"ผิวหนัง / เปลือก",
      note:"皮 (pí) creates wave (water), broken (stone), quilt/passive (clothes), and tired (sickness)!",
      members:[
        { char:"波", pinyin:"bō", radical:"氵", radEn:"water", radTh:"น้ำ", en:"wave / ripple", th:"คลื่น", word:"微波炉 (wēibōlú · microwave)", hsk:5 },
        { char:"破", pinyin:"pò", radical:"石", radEn:"stone", radTh:"หิน", en:"broken / break", th:"แตก / พัง", word:"打破 (dǎpò · break)", hsk:4 },
        { char:"被", pinyin:"bèi", radical:"衤", radEn:"clothes", radTh:"เสื้อผ้า", en:"quilt / passive 'by'", th:"ผ้าห่ม / ถูก(กระทำ)", word:"被子 (bèizi · quilt)", hsk:3 },
        { char:"疲", pinyin:"pí", radical:"疒", radEn:"sickness", radTh:"เจ็บป่วย", en:"fatigued / exhausted", th:"เหน็ดเหนื่อย", word:"疲劳 (píláo · fatigue)", hsk:5 },
        { char:"坡", pinyin:"pō", radical:"土", radEn:"earth", radTh:"ดิน", en:"slope / hillside", th:"เนินลาด", word:"山坡 (shānpō · hillside)", hsk:5 }
      ]
    },
    {
      id:"ph-ping", base:"平", pinyin:"píng", meaningEn:"flat / calm / equal", meaningTh:"เรียบ / สงบ / เท่าเทียม",
      note:"Super high-consistency sound family: almost every 平 character is pronounced píng!",
      members:[
        { char:"苹", pinyin:"píng", radical:"艹", radEn:"plant", radTh:"พืช", en:"apple", th:"แอปเปิล", word:"苹果 (píngguǒ · apple)", hsk:1 },
        { char:"评", pinyin:"píng", radical:"讠", radEn:"speech", radTh:"คำพูด", en:"evaluate / comment", th:"วิจารณ์ / ประเมิน", word:"评价 (píngjià · review)", hsk:4 },
        { char:"坪", pinyin:"píng", radical:"土", radEn:"earth", radTh:"ดิน", en:"flat ground / lawn", th:"สนามหญ้า / ลาน", word:"草坪 (cǎopíng · lawn)", hsk:5 },
        { char:"秤", pinyin:"chèng", radical:"禾", radEn:"grain", radTh:"รวงข้าว", en:"weighing scale", th:"ตาชั่ง", word:"电子秤 (diànzǐchèng · scale)", hsk:6 }
      ]
    },
    {
      id:"ph-qi", base:"其", pinyin:"qí", meaningEn:"that / his / other", meaningTh:"นั้น / อื่นๆ",
      note:"其 (qí) unlocks week/period (moon), ride (horse), chess (wood), flag (banner), and cheat (lack)!",
      members:[
        { char:"期", pinyin:"qī", radical:"月", radEn:"moon/time", radTh:"เดือน/เวลา", en:"period / week / expect", th:"ช่วงเวลา / สัปดาห์", word:"星期 (xīngqī · week)", hsk:1 },
        { char:"骑", pinyin:"qí", radical:"马", radEn:"horse", radTh:"ม้า", en:"ride (bike / horse)", th:"ขี่ (จักรยาน/ม้า)", word:"骑车 (qíchē · ride bike)", hsk:3 },
        { char:"棋", pinyin:"qí", radical:"木", radEn:"wood", radTh:"ไม้", en:"chess / board game", th:"หมากรุก", word:"下棋 (xiàqí · play chess)", hsk:5 },
        { char:"旗", pinyin:"qí", radical:"方", radEn:"banner", radTh:"ธง", en:"flag", th:"ธง", word:"国旗 (guóqí · national flag)", hsk:5 },
        { char:"欺", pinyin:"qī", radical:"欠", radEn:"breath", radTh:"ลมหายใจ", en:"bully / deceive", th:"รังแก / หลอกลวง", word:"欺负 (qīfu · bully)", hsk:5 }
      ]
    },
    {
      id:"ph-shen", base:"申", pinyin:"shēn", meaningEn:"extend / apply / state", meaningTh:"ยื่นคำร้อง / อธิบาย",
      note:"申 (shēn) gives spirit/god (ritual), stretch (person), examine (roof), and lightning/electricity (simplified 电)!",
      members:[
        { char:"神", pinyin:"shén", radical:"礻", radEn:"spirit", radTh:"เทพ/วิญญาณ", en:"god / spirit / mind", th:"เทพเจ้า / จิตใจ", word:"精神 (jīngshen · spirit)", hsk:4 },
        { char:"伸", pinyin:"shēn", radical:"亻", radEn:"person", radTh:"คน", en:"stretch / extend", th:"ยืด / ยื่นออก", word:"伸手 (shēnshǒu · reach out)", hsk:5 },
        { char:"审", pinyin:"shěn", radical:"宀", radEn:"roof", radTh:"หลังคา", en:"examine / trial / review", th:"ตรวจสอบ / พิจารณา", word:"审美 (shěnměi · aesthetics)", hsk:6 },
        { char:"绅", pinyin:"shēn", radical:"纟", radEn:"silk", radTh:"ผ้าไหม", en:"gentleman / gentry", th:"สุภาพบุรุษ", word:"绅士 (shēnshì · gentleman)", hsk:6 }
      ]
    },
    {
      id:"ph-sheng", base:"生", pinyin:"shēng", meaningEn:"life / birth / grow", meaningTh:"เกิด / ชีวิต",
      note:"生 (shēng) builds surname (woman), personality (heart), star (sun), and victory (flesh/moon)!",
      members:[
        { char:"姓", pinyin:"xìng", radical:"女", radEn:"woman", radTh:"ผู้หญิง", en:"surname / family name", th:"นามสกุล / แซ่", word:"贵姓 (guìxìng · your surname?)", hsk:2 },
        { char:"性", pinyin:"xìng", radical:"忄", radEn:"heart", radTh:"หัวใจ", en:"nature / personality / gender", th:"นิสัย / เพศ / ลักษณะ", word:"性格 (xìnggé · personality)", hsk:4 },
        { char:"星", pinyin:"xīng", radical:"日", radEn:"sun", radTh:"ดวงอาทิตย์", en:"star / week", th:"ดวงดาว / สัปดาห์", word:"星星 (xīngxing · star)", hsk:1 },
        { char:"胜", pinyin:"shèng", radical:"月", radEn:"strength/flesh", radTh:"พลัง/เนื้อ", en:"victory / win", th:"ชัยชนะ", word:"胜利 (shènglì · victory)", hsk:5 },
        { char:"醒", pinyin:"xǐng", radical:"酉", radEn:"wine jar", radTh:"ไหเหล้า", en:"wake up / sober up", th:"ตื่น / ได้สติ", word:"提醒 (tíxǐng · remind)", hsk:4 }
      ]
    },
    {
      id:"ph-tai", base:"台", pinyin:"tái", meaningEn:"platform / stage / mw.", meaningTh:"เวที / แท่น / เครื่อง",
      note:"台 (tái) gives lift (hand), begin (woman), treat/govern (water), and attitude (heart)!",
      members:[
        { char:"抬", pinyin:"tái", radical:"扌", radEn:"hand", radTh:"มือ", en:"lift / raise", th:"ยก / เงยหน้า", word:"抬头 (táitóu · look up)", hsk:4 },
        { char:"始", pinyin:"shǐ", radical:"女", radEn:"woman", radTh:"ผู้หญิง", en:"begin / start", th:"เริ่มต้น", word:"开始 (kāishǐ · start)", hsk:2 },
        { char:"治", pinyin:"zhì", radical:"氵", radEn:"water", radTh:"น้ำ", en:"cure / govern / control", th:"รักษา / ปกครอง", word:"治疗 (zhìliáo · medical treat)", hsk:5 },
        { char:"态", pinyin:"tài", radical:"心", radEn:"heart", radTh:"หัวใจ", en:"attitude / state", th:"ทัศนคติ / ท่าที", word:"态度 (tàidu · attitude)", hsk:4 }
      ]
    },
    {
      id:"ph-tong", base:"同", pinyin:"tóng", meaningEn:"same / together", meaningTh:"เหมือนกัน / ร่วมกัน",
      note:"同 (tóng) unlocks cylinder/tube (bamboo), copper (metal), cave (water), and alley/hutong (step)!",
      members:[
        { char:"筒", pinyin:"tǒng", radical:"⺮", radEn:"bamboo", radTh:"ไม้ไผ่", en:"tube / cylinder", th:"กระบอก / ท่อ", word:"话筒 (huàtǒng · microphone)", hsk:5 },
        { char:"铜", pinyin:"tóng", radical:"钅", radEn:"metal", radTh:"โลหะ", en:"copper / bronze", th:"ทองแดง", word:"铜牌 (tóngpái · bronze medal)", hsk:6 },
        { char:"洞", pinyin:"dòng", radical:"氵", radEn:"water", radTh:"น้ำ", en:"cave / hole", th:"ถ้ำ / รู", word:"山洞 (shāndòng · cave)", hsk:5 },
        { char:"桐", pinyin:"tóng", radical:"木", radEn:"tree", radTh:"ต้นไม้", en:"paulownia / plane tree", th:"ต้นอู๋ถง", word:"梧桐 (wútóng · parasol tree)", hsk:6 }
      ]
    },
    {
      id:"ph-yang", base:"羊", pinyin:"yáng", meaningEn:"sheep / goat", meaningTh:"แกะ / แพะ",
      note:"羊 (yáng) gives manner/kind (wood), ocean (water), detailed (speech), raise/care (food), and fresh (fish)!",
      members:[
        { char:"样", pinyin:"yàng", radical:"木", radEn:"wood", radTh:"ไม้", en:"kind / manner / look", th:"แบบ / ลักษณะ", word:"怎么样 (zěnmeyàng · how is it)", hsk:1 },
        { char:"洋", pinyin:"yáng", radical:"氵", radEn:"water", radTh:"น้ำ", en:"ocean / foreign", th:"มหาสมุทร / ต่างชาติ", word:"海洋 (hǎiyáng · ocean)", hsk:4 },
        { char:"详", pinyin:"xiáng", radical:"讠", radEn:"speech", radTh:"คำพูด", en:"detailed", th:"ละเอียดชัดเจน", word:"详细 (xiángxì · detailed)", hsk:4 },
        { char:"养", pinyin:"yǎng", radical:"食", radEn:"food/feed", radTh:"อาหาร", en:"raise / cultivate / rest", th:"เลี้ยงดู / ปลูก", word:"养成 (yǎngchéng · form habit)", hsk:4 },
        { char:"鲜", pinyin:"xiān", radical:"鱼", radEn:"fish", radTh:"ปลา", en:"fresh / delicious", th:"สดใหม่", word:"新鲜 (xīnxiān · fresh)", hsk:3 }
      ]
    },
    {
      id:"ph-ye", base:"也", pinyin:"yě", meaningEn:"also / too", meaningTh:"ก็ / ด้วย",
      note:"The legendary HSK 1 starter family! Swap just 4 radicals on 也 to unlock 他, 她, 它, 地, and 池!",
      members:[
        { char:"他", pinyin:"tā", radical:"亻", radEn:"person", radTh:"คน", en:"he / him", th:"เขา (ผู้ชาย)", word:"他们 (tāmen · they)", hsk:1 },
        { char:"她", pinyin:"tā", radical:"女", radEn:"woman", radTh:"ผู้หญิง", en:"she / her", th:"เธอ (ผู้หญิง)", word:"她们 (tāmen · they fem.)", hsk:1 },
        { char:"地", pinyin:"dì / de", radical:"土", radEn:"earth", radTh:"ดิน", en:"earth / place / -ly", th:"พื้นดิน / อย่าง", word:"地方 (dìfang · place)", hsk:3 },
        { char:"池", pinyin:"chí", radical:"氵", radEn:"water", radTh:"น้ำ", en:"pond / pool", th:"สระน้ำ / บ่อ", word:"游泳池 (yóuyǒngchí · pool)", hsk:4 },
        { char:"驰", pinyin:"chí", radical:"马", radEn:"horse", radTh:"ม้า", en:"gallop / speed", th:"ควบเร็ว / โด่งดัง", word:"奔驰 (bēnchí · speed along)", hsk:6 }
      ]
    },
    {
      id:"ph-zhu", base:"主", pinyin:"zhǔ", meaningEn:"master / host / main", meaningTh:"เจ้าของ / หลัก",
      note:"Ultra-reliable 'zhu' sound family: live (person), pay attention (water), pillar (wood), and stay/station (horse)!",
      members:[
        { char:"住", pinyin:"zhù", radical:"亻", radEn:"person", radTh:"คน", en:"live / stay / stop", th:"พักอาศัย / อยู่", word:"住在 (zhù zài · live at)", hsk:1 },
        { char:"注", pinyin:"zhù", radical:"氵", radEn:"water", radTh:"น้ำ", en:"pour / pay attention / note", th:"ใส่ใจ / หมายเหตุ", word:"注意 (zhùyì · pay attention)", hsk:3 },
        { char:"柱", pinyin:"zhù", radical:"木", radEn:"wood", radTh:"ไม้", en:"pillar / column", th:"เสา", word:"柱子 (zhùzi · pillar)", hsk:6 },
        { char:"驻", pinyin:"zhù", radical:"马", radEn:"horse", radTh:"ม้า", en:"be stationed at", th:"ประจำการ", word:"驻华 (zhù Huá · stationed in China)", hsk:6 },
        { char:"往", pinyin:"wǎng", radical:"彳", radEn:"step", radTh:"ก้าวเดิน", en:"toward / past", th:"มุ่งไปทาง", word:"往往 (wǎngwǎng · often)", hsk:4 }
      ]
    },
    {
      id:"ph-zhong", base:"中", pinyin:"zhōng", meaningEn:"middle / China", meaningTh:"กลาง / จีน",
      note:"中 (zhōng) gives clock (metal), kind/plant (grain), loyal (heart), and rush/rinse (ice/water)!",
      members:[
        { char:"钟", pinyin:"zhōng", radical:"钅", radEn:"metal", radTh:"โลหะ", en:"clock / bell / o'clock", th:"นาฬิกา / ระฆัง", word:"分钟 (fēnzhōng · minute)", hsk:1 },
        { char:"种", pinyin:"zhǒng / zhòng", radical:"禾", radEn:"grain", radTh:"รวงข้าว", en:"kind / seed / plant", th:"ชนิด / ปลูก", word:"这种 (zhè zhǒng · this kind)", hsk:3 },
        { char:"忠", pinyin:"zhōng", radical:"心", radEn:"heart", radTh:"หัวใจ", en:"loyal / devoted", th:"ซื่อสัตย์ภักดี", word:"忠诚 (zhōngchéng · loyal)", hsk:6 },
        { char:"冲", pinyin:"chōng", radical:"冫", radEn:"ice/water", radTh:"น้ำ/ความแรง", en:"rinse / rush / brew", th:"พุ่งชน / ชง / ล้าง", word:"冲刺 (chōngcì · sprint)", hsk:5 },
        { char:"肿", pinyin:"zhǒng", radical:"月", radEn:"flesh", radTh:"เนื้อ", en:"swollen", th:"บวม", word:"红肿 (hóngzhǒng · red & swollen)", hsk:6 }
      ]
    },
    {
      id:"ph-xiao", base:"肖", pinyin:"xiāo", meaningEn:"resemble / likeness", meaningTh:"คล้ายคลึง",
      note:"肖 (xiāo) powers disappear/news (water), slightly (grain), quiet (heart), and night/lantern (roof)!",
      members:[
        { char:"消", pinyin:"xiāo", radical:"氵", radEn:"water", radTh:"น้ำ", en:"vanish / consume / news", th:"หายไป / ข่าวสาร / บริโภค", word:"消息 (xiāoxi · news)", hsk:4 },
        { char:"稍", pinyin:"shāo", radical:"禾", radEn:"grain", radTh:"รวงข้าว", en:"slightly / a bit", th:"เล็กน้อย / สักครู่", word:"稍微 (shāowēi · slightly)", hsk:4 },
        { char:"悄", pinyin:"qiāo", radical:"忄", radEn:"heart", radTh:"หัวใจ", en:"quiet / softly", th:"เงียบเชียบ", word:"悄悄 (qiāoqiāo · quietly)", hsk:5 },
        { char:"销", pinyin:"xiāo", radical:"钅", radEn:"metal", radTh:"โลหะ", en:"sell / cancel", th:"จำหน่าย / ยกเลิก", word:"销售 (xiāoshòu · sales)", hsk:5 },
        { char:"宵", pinyin:"xiāo", radical:"宀", radEn:"roof", radTh:"หลังคา", en:"night / evening", th:"ยามค่ำคืน", word:"元宵节 (Yuánxiāojié · Lantern Fest)", hsk:5 }
      ]
    },
    {
      id:"ph-zhao", base:"兆", pinyin:"zhào", meaningEn:"omen / million", meaningTh:"ลางบอกเหตุ / ล้าน",
      note:"兆 (zhào) gives jump/dance (foot), choose/pick (hand), peach (wood), and escape (walk)!",
      members:[
        { char:"跳", pinyin:"tiào", radical:"⻊", radEn:"foot", radTh:"เท้า", en:"jump / dance", th:"กระโดด / เต้นรำ", word:"跳舞 (tiàowǔ · dance)", hsk:2 },
        { char:"挑", pinyin:"tiāo", radical:"扌", radEn:"hand", radTh:"มือ", en:"choose / pick / carry", th:"เลือก / คัดสรร", word:"挑战 (tiǎozhàn · challenge)", hsk:5 },
        { char:"桃", pinyin:"táo", radical:"木", radEn:"tree", radTh:"ต้นไม้", en:"peach", th:"ลูกท้อ / พีช", word:"桃子 (táozi · peach)", hsk:5 },
        { char:"逃", pinyin:"táo", radical:"辶", radEn:"walk/run", radTh:"เดิน/หนี", en:"escape / flee", th:"หลบหนี", word:"逃跑 (táopǎo · run away)", hsk:5 }
      ]
    }
  ],

  // ========================================================================
  // 3. Pinyin Texting Picker Scenarios (Real-world IME Character Recognition!)
  // Practice choosing the right character by reading its semantic radical clue!
  // ========================================================================
  pinyinPicker: [
    { sentence:"今天天气很 ____，我们去公园吧！", typed:"qíng", meaningTh:"วันนี้อากาศแจ่มใสมาก ไปสวนสาธารณะกันเถอะ!", options:["请","清","晴","情"], answer:2, clue:"晴 = 日 (sun) + 青 (qīng) → sunny weather / แดดออกแจ่มใส" },
    { sentence:"____ 问，去火车站怎么走？", typed:"qǐng", meaningTh:"ขอถามหน่อยครับ ไปสถานีรถไฟไปทางไหน?", options:["晴","情","请","清"], answer:2, clue:"请 = 讠 (speech) + 青 (qīng) → polite asking / กรุณา·ขอถาม" },
    { sentence:"这条河的水非常 ____ 澈。", typed:"qīng", meaningTh:"น้ำในแม่น้ำสายนี้ใสสะอาดมาก", options:["清","晴","请","睛"], answer:0, clue:"清 = 氵 (water) + 青 (qīng) → clear water / ใสสะอาด" },
    { sentence:"考完试以后，我的心 ____ 特别轻松。", typed:"qíng", meaningTh:"หลังสอบเสร็จ อารมณ์ของฉันผ่อนคลายมาก", options:["晴","情","清","请"], answer:1, clue:"情 = 忄 (heart) + 青 (qīng) → emotion / mood / อารมณ์" },
    { sentence:"看书时间太长，眼 ____ 会很累。", typed:"jīng", meaningTh:"อ่านหนังสือนานเกินไป ดวงตาจะเหนื่อยล้ามาก", options:["清","精","睛","情"], answer:2, clue:"睛 = 目 (eye) + 青 (qīng) → eyeball / ดวงตา" },
    { sentence:"这件衣服是 ____ 色的，很漂亮。", typed:"hóng", meaningTh:"เสื้อตัวนี้เป็นสีแดง สวยมาก", options:["江","空","红","功"], answer:2, clue:"红 = 纟 (silk/dyed fabric) + 工 (gōng) → red color / สีแดง" },
    { sentence:"你吃 ____ 了吗？还要不要再来一碗？", typed:"bǎo", meaningTh:"คุณกินอิ่มหรือยัง? เอาอีกชามไหม?", options:["抱","饱","泡","跑"], answer:1, clue:"饱 = 饣 (food) + 包 (bāo) → full after eating / อิ่ม" },
    { sentence:"____ 歉，我刚才在开会，没接到你的电话。", typed:"bào", meaningTh:"ขออภัยครับ เมื่อกี้ฉันประชุมอยู่เลยไม่ได้รับสายคุณ", options:["饱","跑","抱","泡"], answer:2, clue:"抱 = 扌 (hand) + 包 (bāo) → hold/embrace (抱歉 sorry / ขออภัย)" },
    { sentence:"我每天早上都会去公园 ____ 步。", typed:"pǎo", meaningTh:"ทุกเช้าฉันจะไปวิ่งออกกำลังกายที่สวนสาธารณะ", options:["饱","泡","抱","跑"], answer:3, clue:"跑 = ⻊ (foot) + 包 (bāo) → run / วิ่ง" },
    { sentence:"请给我 ____ 一杯热绿茶，谢谢。", typed:"pào", meaningTh:"รบกวนชงชาเขียวร้อนให้ฉันหนึ่งแก้ว ขอบคุณครับ", options:["泡","跑","饱","抱"], answer:0, clue:"泡 = 氵 (water) + 包 (bāo) → steep/soak in water / ชงชา" },
    { sentence:"你昨天去 ____ 山了吗？累不累？", typed:"pá", meaningTh:"เมื่อวานคุณไปปีนเขามาเหรอ? เหนื่อยไหม?", options:["爸","吧","把","爬"], answer:3, clue:"爬 = 爪 (claw/hands & feet) + 巴 (bā) → climb / ปีนเขา" },
    { sentence:"明天早上八点我们有汉语 ____。", typed:"kè", meaningTh:"พรุ่งนี้แปดโมงเช้าเรามีคาบเรียนภาษาจีน", options:["果","课","棵","颗"], answer:1, clue:"课 = 讠 (speech/teaching) + 果 (guǒ) → lesson / class / บทเรียน" },
    { sentence:"公园里有很多 ____ 大树。", typed:"kē", meaningTh:"ในสวนสาธารณะมีต้นไม้ใหญ่หลายต้น", options:["课","颗","棵","果"], answer:2, clue:"棵 = 木 (tree) + 果 (guǒ) → measure word for trees / ต้น" },
    { sentence:"你忘了手机密 ____ 了吗？", typed:"mǎ", meaningTh:"คุณลืมรหัสผ่านมือถือแล้วเหรอ?", options:["妈","吗","码","骂"], answer:2, clue:"码 = 石 (counting stone) + 马 (mǎ) → code / number / รหัส" },
    { sentence:"那个 ____ 里的水特别干净，有很多小鱼。", typed:"hú", meaningTh:"น้ำในทะเลสาบนั้นสะอาดมาก มีปลาตัวเล็กๆ เยอะเลย", options:["胡","湖","蝴","糊"], answer:1, clue:"湖 = 氵 (water) + 胡 (hú) → lake / ทะเลสาบ" },
    { sentence:"周末我想去海边吹海风，听海 ____ 的声音。", typed:"làng", meaningTh:"สุดสัปดาห์ฉันอยากไปทะเลรับลม ฟังเสียงคลื่นทะเล", options:["朗","狼","浪","娘"], answer:2, clue:"浪 = 氵 (water) + 良 (liáng) → ocean wave / คลื่นทะเล" },
    { sentence:"冬天北京很 ____，出门记得多穿衣服。", typed:"lěng", meaningTh:"หน้าหนาวปักกิ่งหนาวมาก ออกข้างนอกอย่าลืมใส่เสื้อเยอะๆ", options:["令","冷","零","领"], answer:1, clue:"冷 = 冫 (ice) + 令 (lìng) → cold / หนาว" },
    { sentence:"我们住在三楼，____ 居是一对很热情的夫妇。", typed:"lín", meaningTh:"เราพักอยู่ชั้นสาม เพื่อนบ้านเป็นคู่สามีภรรยาที่อัธยาศัยดีมาก", options:["冷","零","邻","领"], answer:2, clue:"邻 = 阝(R) (city/neighborhood) + 令 (lìng) → neighbor / เพื่อนบ้าน" },
    { sentence:"我买了一个红 ____ 果和一个香蕉。", typed:"píng", meaningTh:"ฉันซื้อแอปเปิลสีแดงหนึ่งลูกกับกล้วยหนึ่งลูก", options:["平","评","苹","坪"], answer:2, clue:"苹 = 艹 (plant/fruit) + 平 (píng) → apple / แอปเปิล" },
    { sentence:"大家对这家新餐厅的 ____ 价都很高。", typed:"píng", meaningTh:"ทุกคนให้คะแนนรีวิวร้านอาหารเปิดใหม่นี้สูงมาก", options:["苹","评","坪","平"], answer:1, clue:"评 = 讠 (speech) + 平 (píng) → review / comment / ประเมินวิจารณ์" },
    { sentence:"我喜欢周末和爷爷一起下 ____。", typed:"qí", meaningTh:"ฉันชอบเล่นหมากรุกกับคุณปู่ในวันสุดสัปดาห์", options:["期","骑","棋","旗"], answer:2, clue:"棋 = 木 (wooden board) + 其 (qí) → chess / หมากรุก" },
    { sentence:"每天 ____ 自行车上班既环保又健康。", typed:"qí", meaningTh:"ปั่นจักรยานไปทำงานทุกวันทั้งรักษ์โลกและดีต่อสุขภาพ", options:["棋","期","骑","旗"], answer:2, clue:"骑 = 马 (horse/ride) + 其 (qí) → ride / ขี่" },
    { sentence:"请问您贵 ____？", typed:"xìng", meaningTh:"ขอทราบแซ่/นามสกุลของคุณหน่อยครับ?", options:["性","姓","星","胜"], answer:1, clue:"姓 = 女 (woman/lineage) + 生 (shēng) → surname / นามสกุล" },
    { sentence:"她的 ____ 格非常开朗，大家都很喜欢她。", typed:"xìng", meaningTh:"นิสัยของเธอร่าเริงสดใสมาก ใครๆ ก็ชอบเธอ", options:["姓","星","性","胜"], answer:2, clue:"性 = 忄 (heart) + 生 (shēng) → personality / นิสัยใจคอ" },
    { sentence:"请大家 ____ 意安全，过马路要看红绿灯。", typed:"zhù", meaningTh:"ขอให้ทุกคนระมัดระวังความปลอดภัย ข้ามถนนต้องดูไฟจราจร", options:["住","注","柱","主"], answer:1, clue:"注 = 氵 (water/pour attention) + 主 (zhǔ) → pay attention / ใส่ใจระวัง" },
    { sentence:"现在是下午三点半 ____。", typed:"zhōng", meaningTh:"ตอนนี้บ่ายสามโมงครึ่งแล้ว", options:["中","种","钟","忠"], answer:2, clue:"钟 = 钅 (metal) + 中 (zhōng) → clock / o'clock / นาฬิกา" },
    { sentence:"这家超市的蔬菜非常新 ____。", typed:"xiān", meaningTh:"ผักในซูเปอร์มาร์เก็ตนี้สดใหม่มาก", options:["洋","样","详","鲜"], answer:3, clue:"鲜 = 鱼 (fish) + 羊 (sheep) → fresh & tasty / สดใหม่" },
    { sentence:"请给我 ____ 细介绍一下这个项目。", typed:"xiáng", meaningTh:"รบกวนแนะนำโปรเจกต์นี้ให้ฉันอย่างละเอียดหน่อย", options:["样","洋","详","养"], answer:2, clue:"详 = 讠 (speech) + 羊 (yáng) → detailed / ละเอียด" },
    { sentence:"她很喜欢 ____ 舞，每天晚上都去练习。", typed:"tiào", meaningTh:"เธอชอบเต้นรำมาก ทุกเย็นจะไปฝึกซ้อม", options:["挑","桃","跳","逃"], answer:2, clue:"跳 = ⻊ (foot) + 兆 (zhào) → jump / dance / เต้นรำ" },
    { sentence:"你听到那个好 ____ 息了吗？我们放假三天！", typed:"xiāo", meaningTh:"คุณได้ยินข่าวดีนั้นหรือยัง? เราได้หยุดสามวัน!", options:["稍","悄","消","销"], answer:2, clue:"消 = 氵 (water/flow) + 肖 (xiāo) → news (消息) / ข่าวสาร" }
  ]
};

# NexaFlow Distribution ERP

## Files
- `index.html` — app shell and library references
- `styles.css` — visual styling
- `app.js` — ERP functionality and business logic

## Run locally
Keep all three files in the same folder and open `index.html` in a modern browser. External font and PDF/Excel libraries require internet access.

## GitHub Pages
Upload all files to the repository root (same folder), then enable GitHub Pages from repository Settings.

## Design update
The default theme is now **NexaFlow Modern** with a forest-green / mint palette, Manrope typography, softer cards, refreshed navigation and updated login styling. This is a presentation/theme change; core ERP business logic was not intentionally changed. Browser end-to-end checks are still required before production use.

## Offline-first orders, Sync and booker Day End
- Har booker ka order pehle phone ki **IndexedDB** (`nexaflow_orders`) mein UUID aur status `pending` ke saath save hota hai, phir internet ho to foran Firestore par upload ki koshish hoti hai (8-9 sec timeout; fail ho to `pending` rehta hai, booker block nahi hota).
- Upar status bar: green **Online** ya red **Offline — X orders pending**. Orders ke saath **Synced ✓ / Pending ⏳** badge.
- Internet wapas aane par pending orders khud upload **nahi** hote; booker **Sync** dabata hai. Document ID = order UUID, is liye dobara Sync par duplicate nahi banta.
- Synced orders phone se delete nahi hote; woh Day End tak IndexedDB mein rehte hain. `navigator.storage.persist()` mangi jati hai.
- **Day End** (Sales → Sync & Day End): pending orders hon to band. Tasdeeq ke baad woh date us booker ke liye lock (sirf view). Day End Firestore (`dayEnds/{bookerId}_{date}`) mein bhi save hota hai aur admin ko dikhta hai.
- Sirf developer: **Order sync settings** (Developer group) mein is device ka **Client code** daalein (har device par ek baar). Firebase project (`nexaflow-5f265`) ka web config ab app mein default hai. Admin aur booker ko yeh screen nahi dikhti.
- Admin:  **Booker orders (live)** mein sab bookers ke synced orders real-time dikhte hain.

### Firebase setup (ek baar)
1. Firestore Database banayein. 2. Authentication → **Anonymous** aur **Email/Password** enable karein; master ka email/password user banayein. 3. `firestore.rules` mein `fatimatech96@gmail.com` ko master email se badal kar Rules tab mein publish karein.
Automatic deployment test
Rules band date par orders ka create/update rokte hain aur `dayEnds` ko create-only rakhte hain. Note: app ka login Firebase Auth se juda nahi, is liye rules yeh nahi pehchan sakte ke request kis booker ne bheji; woh sirf (booker, date) ke Day End lock ko enforce karte hain.

## Windows .exe (client laptop) + Day End cloud backup
- `desktop/` mein Electron wrapper hai. App laptop par offline bhi chalti hai; data usi laptop par rehta hai.
- **.exe kaise milega:** GitHub → Actions → **Build Windows exe** → *Run workflow*. 5-10 min baad us run ke neeche **Artifacts → NexaFlow-Windows-Setup** download karein (zip ke andar `NexaFlow Setup x.y.z.exe`). Wohi client laptop par chalayein.
- **Firebase config exe mein kaise jaye:** repo Settings → Secrets and variables → Actions → New secret → naam `FIREBASE_CONFIG`, value = Firebase ka `firebaseConfig` JSON (keys double quotes mein). Phir exe dobara build karein. Config na ho to bhi app chalti hai (baad mein Developer → Order sync settings se dal sakte hain).
- **Har Day End par:** admin "Backup & day end → Day end + backup" dabata hai to (1) backup `.json` khud `Documents\NexaFlow Backups` mein save hota hai, (2) poora data gzip hokar Firestore `backups` collection mein jata hai. Internet na ho to laptop par queue rehta hai aur net aate hi khud chala jata hai.
- **Owner ke liye:** Firebase → Authentication → Email/Password enable karein, apna user banayein, `firestore.rules` Publish karein. Phir NexaFlow mein Developer login → **Cloud backups** → apna email/password → har Day End ki backup list se **Download**.

## Multi-client (ek Firebase project, har client ka alag data) + expiry / fees
- Sab clients ek hi Firebase project par hain. Har client ka data `clients/{CODE}/orders|dayEnds|backups` ke neeche alag jata hai. Code lamba random hota hai (`NX-XXXXXXXXXX`) taake andaza na lag sake.
- **Master panel:** Developer login → **Clients (master)** → master email/password → **Naya client** (naam, fee, expiry). Code copy karke client ke laptop par Developer → **Order sync settings** mein daalein.
- **Expiry / fees:** "+1 mahina" / "+1 saal" dabane se expiry aage barhti hai aur payment record hoti hai. "Band" karne par client foran block ho jata hai. Expire hone par client (admin/booker/...) ko "NexaFlow band hai" screen dikhti hai; **data delete nahi hota**. Developer login kabhi block nahi hota. Device license online hone par check karke yaad rakhta hai, isliye offline mein bhi expiry ki tareekh par band hota hai.
- **Cloud backups** screen master login se sab clients ke backups dikhati hai (Client column ke saath).
- Nota: client ka login Firebase Auth se juda nahi (anonymous auth), is liye client ka code hi uski hifazat hai; code kisi ko na batayein.

## Windows .exe: app andar band + "Update" button (master jise chahe usi ko)
- `.exe` ab web app ko apne andar rakhta hai (`app://nexaflow`), isliye internet ke bina bhi khulta hai aur website mein hone wali tabdeeli **khud sab ko nahi** milti. Nayi version sirf **Update** button se aati hai.
- **Naya release banana:** GitHub → Actions → **Release Windows exe** → Run workflow → version likhein (jaise `1.1.0`, pichli se bari). Isse GitHub Release `v1.1.0` ban jata hai (installer + `latest.yml`). Pehle PRs merge kar lein, phir release karein.
- **Sirf ek client ko bhejna:** Developer login → Clients (master) → master login → us client ki row mein **⬆️ Update** → version (`1.1.0`) → Bhejein. Sirf us ki app mein upar **⬆️ Update v1.1.0** button aayega.
- **Sab clients ko bhejna:** Clients (master) ke upar "Sab clients ke liye update version" mein `1.1.0` likh kar **Sab ko update bhejein**.
- **Client ke liye:** Update button dabaye → "Update karein?" Yes → download hota hai → app khud install karke dobara khulti hai. Data wahi rehta hai.
- Master table mein har client ki **installed version** aur aakhri baar dekhne ki tareekh dikhti hai. Update wapas lene ke liye version khali karke bhejein.
- **Pehli baar (ek hi martaba):** nayi `.exe` manually install karni hai (Actions → Release Windows exe se banne wale Release se `NexaFlow Setup x.y.z.exe`). Ye app ka local data alag jagah rakhta hai, isliye purane exe ka data **backup file** (Backup & day end) ya **Cloud restore** (pehli screen) se wapas laayein. Uske baad kabhi dobara install nahi karna, sirf Update button.
- Browser mein (developer) website hamesha live version dikhati hai.

## Multi-company (ek client, 3-4 companies) + Master sheet
- **On kaise karein:** Developer login → Clients (master) → us client ki row **Edit** → "Multi-company" = **Haan** → Save. Baqi clients par kuch nahi badalta. Client ka app agli license check par (ya dobara kholne par) feature on kar leta hai.
- Har company ka **apna alag data** hota hai: products/stock, shops, sales, purchases, expenses, investment, profit, invoice numbers, naam/logo/print format. Pehli company wohi purana data hai (kuch nahi mitta).
- Header mein 🏢 box se company badalte hain. Menu **Companies** (Admin/Developer) se nayi company banti hai.
- **Users:** Users & access mein har user (booker, delivery boy / supply man, store manager, KPO...) ke liye "Company access": **Sab companies (same user)** ya sirf chuni hui companies. Admin ke ikhtiyar mein. Login ek hi hota hai; user ko sirf apni companies nazar aati hain.
- **Master sheet (Reports → Master sheet):** muddat chun kar sab companies ek jagah: sales value aur %, investment (COGS), gross profit, margin, expenses, net profit, purchases, stock value, total, graph, Print / Excel / PDF.
- **Backup:** Day End / Backup file mein saari companies ek saath jati hain; restore par saari wapas aati hain. Booker orders (cloud) company ke tag ke saath jate hain; Booker Day End lock booker + date par hota hai (company-wise nahi).
- Android APK (Field) abhi sirf pehli (main) company ke saath chalti hai.

## Round 1: Activity log, Cash register, Commission, Customer groups
- **Activity log (kisne kya badla)** — System menu, sirf admin. Date / user / module / Edit-Delete-Naya filter. Edit aur delete par *purani* aur *nayi* value likhi jati hai (invoice, purchase, product, shop, user, expense, return, recovery).
- **Cash register vs actual** — Accounts menu. Din ke end par system batata hai cash kitni honi chahiye (pichli cash + aayi - gayi), aap asli cash likhte hain, farq (kami/zyada) save aur history/print/Excel.
- **Booker commission** — Staff menu. Shared basis (Recovery / Sale / Dono) + shared %, har booker ka alag basis/% bhi. Mahana statement (sab bookers ya ek booker ki detail), print/Excel. Default: recovery par 1%.
- **Customer groups & rates** — Customers menu. Groups (Wholesale/Retail/Special), rate Trade ya Retail se +/-%, product ka khaas rate, shop ya poori route ko group. POS mein shop ka group rate khud aata hai. (Android Field app abhi purane rate use karti hai.)

## Recovery upgrade + JPG receipt
- Market recovery form: customer auto-fetch (ID, mobile, outstanding, total sale/paid/due, opening Cr/Dr), method (Cash/Bank/Other), date+time, account, optional document and note. Zero/minus amount reject, duplicate (same customer+amount+method+account within 5 min) reject, excess amount par warning.
- Save par professional **JPG receipt** khud banti hai (View, Download, Share — sharing optional, sirf device ki normal share / WhatsApp chooser, koi WhatsApp API nahi). Ledger, account balance aur reports records se khud update hote hain.
- History: View, Edit, Void (wajah ke saath, hisab wapas), Delete (admin), JPG, Share. Edit/void sirf admin; sab Activity log mein purani/nayi value ke saath.
- Recovery reports menu: Daily, Date-wise, Monthly, Customer-wise, Cash, Bank, User-wise.

## Round 2: Master sheet mein har company ka scorecard
Har company ke liye: bara PROFIT / LOSS nishan, pichle mahine se sale aur net profit ka % muqabla, pichle 6 mahine ka graph (sale + net), recovery aur baqaya udhaar, top 5 brands aur top 5 shops.

## Round 3
- **Quotation & drafts** (Sales): quotation / draft banayein, print, "Invoice banayein" se items POS mein; invoice save hote hi quotation "Converted".
- **Stock transfer (company se company)** (Purchase & stock; sirf multi-company): maal ek company se doosri mein (cost par), history dono mein.
- **Executive pulse** (Main): 0-100 health score (munafa, sale raftaar, udhaar/recovery, stock, kharche, daily kaam) har company ka.
- **Tax report** (Reports): sales tax mahine-wise aur invoice-wise, ek ya sab companies.
- **Field app (Android)**: ab multi-company backup samajhti hai: company chunne ka dropdown, har entry company ke tag ke saath sync hoti hai, customer-group rate bhi.

## Naye device par login (developer ke baghair)
- Naye laptop par .exe kholne par (ya pehla login try karne par) window aati hai: **Client code + username + password**. App cloud ke aakhri Day End backup se password ka *hash* check karti hai (plain password kahin save nahi hota). Theek ho to data aur users khud wapas aate hain aur login ho jata hai. Developer / admin password nahi poochha jata.
- Admin apna Client code **Backup & day end** screen par dekh sakta hai. Client ko bas code + username + password dena hai.
- Shart: us client ka kam az kam ek cloud backup (Day End) bana hona chahiye, aur naye users / password ki tabdeeli aakhri Day End backup tak cloud mein pahunchti hai.
- Bilkul naye client (jis ka backup nahi) ke liye window mein "Developer / bilkul naya setup" ka button hai, ya developer logo (5 click) se login.

## Order screens ek jagah (Sales menu)
- Sales menu mein ab sirf **Order booking / POS** hai. Booker ho ya Admin, order yahin punch hota hai. Upar tabs: **Naya order**, **Sales invoices**, **Booker orders (live)**, **Mobile inbox (APK)** (aakhri do sirf Admin/Developer ko).
- Invoice banne par (cash ho ya udhaar) wo seedha **Sales invoices** mein hota hai.
- Booker orders (live) mein har order ke saamne **Invoice banayein** (ya upar "Sab nayi orders ke Sales invoice banayein") hai: order Sales invoices mein chali jati hai (stock/udhaar khud update). Jo pehle se invoice ban chuki ho wahan "Sales invoice ✓" dikhta hai.

## Supply man (bina app / login) — "Supply man hisab"
- Supply man ko app ya login nahi chahiye. Users & access mein role **Supply man (no login)** se sirf naam banta hai.
- Flow: invoice / picklist mein supply man chunein → print le kar supply man jata hai → wapas aa kar hisab deta hai → Admin (ya KPO) **Recovery → Supply man hisab** kholta hai.
- Is screen par: us supply man ki bills (cash / udhaar), har udhaar bill ki mili hui cash likh kar **Cash save karein** (Supply man collection mein darj hoti hai), wapas aaya maal **Return save karein** (Returns mein supply man ke naam se), aur upar **"Supply man se cash milni chahiye"** (cash bills + udhaar se wasool − cash wapas) dikhta hai. Print ka button bhi hai.

## NexaFlow Field — Android app (Order Booker + Store Manager)
Alag APK (`mobile/` folder, Capacitor). **Laptop / Windows app mein koi tabdeeli nahi hui** — woh pehle jaisi chalti hai.
- **Login:** ek hi app; username/password se role ke hisaab se screens khulti hain (laptop par jo Booker / Store Manager users banaye hain wahi).
- **Data kahan se:** phone laptop ke maujooda **Cloud backup** (har "Day end + backup" par Firestore mein jata hai) se users, shops, products, stock aur shop balances download karta hai (pehli baar **Client Code** daal kar; baad mein menu ⋮ → *Data refresh*). Is liye data utna taaza hai jitna laptop ka aakhri Day End backup.
- **Booker:** shops, naya order (offline bhi), apne orders, **Sync** (manual, laptop wale flow jaisa), **Day End** (date lock), market recovery, shop balance. Orders usi `clients/{CODE}/orders` + `dayEnds` mein jate hain, to laptop ka "Booker orders (live)" unhein dikhata hai.
- **Store Manager:** live stock (low/out filter), maal receive (purchase), shop return, company claim, stock count. Yeh entries `clients/{CODE}/inbox` mein jati hain.
- **Zaroori (ek baar):** naye `firestore.rules` Firebase console → Firestore → Rules mein **Publish** karein (is mein `inbox` ka rule hai). Iske baghair booker orders/Day End chalte hain, lekin recovery/store entries sync nahi hongi (403).
- **Laptop par import:** menu **Sales → Mobile inbox (APK)** (sirf Admin/Developer). Refresh dabayein → entries tick karke **Selected import**. Order → sales invoice (naya INV number, stock/balance khud update), Recovery → *Pending* (Market recovery mein approve karein), Purchase → purchase invoice, Return, Claim → claim, Stock count → stock adjustment (farq). Ek entry dobara import nahi hoti; ghalat entry **🚫 Ignore** karein. Agar shop/product laptop par nahi milta ya Day End lock hai to entry "Tayyar" nahi hoti aur wajah dikhti hai.
- **APK sirf ek baar banani hai:** GitHub → Actions → **Build Android APK (NexaFlow Field)** → Run workflow → Artifacts → `NexaFlow-Field.apk`. Phone mein install karein ("Install unknown apps" allow karna hoga). Is ke baad app **khud update** hoti hai (neeche "Automatic updates"); APK dobara sirf tab chahiye jab `mobile/www/loader.js`, icon ya `capacitor.config.json` badle.
- **APK signing (optional):** 4 secrets (`ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`) hon to APK fixed key se sign hoti hai (nayi APK purani ke upar install ho jati hai). Na hon to debug-signed APK banti hai, jo pehli install ke liye theek hai. Keystore aur password ki copy repo ke bahar mehfooz rakhein.

## Automatic updates (laptop + mobile)
GitHub `main` mein jo bhi tabdeeli merge hoti hai, wo khud clients tak pahunchti hai — koi button ya secret nahi.
- **Mobile (NexaFlow Field):** app online hone par `https://fatima-technology.github.io/NexaFlow/mobile/www/` (GitHub Pages) se naya code dekhti hai, syntax check karke phone mein rakhti hai. Login/setup screen par foran restart; kaam ke beech mein sirf "Naya update tayyar — Abhi lagayein" banner. Agar naya code start na ho to khud hata kar purani bundled copy chalti hai. Menu ⋮ mein app ka version nazar aata hai. Pages ki build ~1-2 minute leti hai.
- **Laptop (Windows exe):** `index.html`, `icons/`, `desktop/` badalne par workflow **Release Windows exe** khud nayi version (v1.0.2 → v1.0.3 …) banata aur Release mein publish karta hai. Pehle ek syntax check hota hai; fail ho to release nahi hoti. Laptop app har 30 minute (aur khulte waqt) GitHub ki sab se nayi release dekhti hai: app khulne ke pehle 2 minute mein nayi version ho to khud install shuru; warna upar Update ka button aata hai. Data wahi rehta hai. Master ka per-client / sab ko Update bhejna ab bhi chalta hai (jo version zyada ho wohi lagti hai).
- **Update mode (har client ke liye):** Developer → Clients (master) mein har row par dropdown. **Auto** = nayi version khud lagti hai (laptop aur mobile). **Manual** = laptop par sirf wohi version lagti hai jo aap us client ko ⬆️ Update se bhejein ("Sab ko update" aur khud-update us par nahi lagte); us ke phones par naya mobile code bhi ruka rehta hai. Mobile par sirf rokna mumkin hai, kisi khaas purani mobile version par pin karna nahi (Pages par ek hi copy hoti hai). Naye client ka default Auto hai.
- **Update icon:** laptop app mein ⬆ icon tab aata hai jab GitHub par nayi version ho. Check khulte waqt, har 10 minute, aur window par wapas aane par (3 minute se zyada gap ho to) hota hai. Foran dekhna ho to upar **"NexaFlow v1.x.x" wale chip par click** karein. Phone ki APK mein bhi wahi ⬆ icon aata hai jab naya app-code tayyar ho (dabane par update lagta hai). Naya release banne mein 2-3 minute lagte hain, us se pehle icon nahi aayega.
- **Nayi version ka pata kaise chalta hai:** exe ka main process `https://github.com/fatima-technology/NexaFlow/releases/latest/download/latest.yml` parhta hai (wohi file jo electron-updater istemal karta hai). GitHub API nahi: us ki rate limit (60/ghanta per IP) shared internet par jaldi khatam ho jati hai aur icon kabhi nahi aata. Ye tareeqa sirf us exe mein hai jis mein yeh badlav ho (v1.0.8 ya naya); purane exe API se check karte hain.
- Manual release ab bhi: Actions → Release Windows exe → Run workflow (version khali = agla number).
- **Dhyan:** ab har merge clients tak jata hai, is liye `main` mein sirf test ki hui tabdeeli merge karein.

## NexaFlow — poori app ki Android APK (exe jaisi, mobile par)
Folder `mobile-full/`. Ye wohi NexaFlow app hai jo Windows exe mein chalti hai (wohi `index.html`, har screen), phone ke andar.
- **APK banana (ek baar):** GitHub → Actions → **Build Android APK (NexaFlow full app)** → Run workflow → Artifacts → `NexaFlow-App.apk`. Phone mein install karein.
- **Phone par kaun kya dekhe:** **Admin aur Developer** ko phone par bhi poora system (sab screens aur data) nazar aata hai, laptop jaisa. Baqi users (booker, store manager, KPO...) ko sirf wohi screens jo admin laptop par **Users & access** mein un ke liye select kare (select na ho to un ke role ki default screens). Booker ke liye aam taur par: order booking, Sync & Day End, invoices, My Reports.
- **PDF:** reports ka PDF button aur invoices ka 🖨️ (phone par PDF file banata hai, ek ya kai invoices) — file phone mein save ho kar Share list khulti hai. Urdu/Unicode naam PDF mein nahi chalte (jsPDF ki hadd; laptop ke PDF mein bhi yehi hai).
- **Data phone mein kaise aaye:** pehli screen par **Cloud se restore** (Client Code daal kar): laptop ke aakhri **Day end + backup** ka poora data phone mein aa jata hai. Phone ka database alag hota hai; phone par kiya hua kaam laptop mein khud wapas nahi jata (laptop aur phone ka live sync nahi hai).
- **Backup / Excel / PDF downloads:** phone par file save hoti hai aur "Save / Share" ki list khulti hai (Drive, WhatsApp, Files...). Excel/PDF ki libraries APK ke andar hain, internet ke baghair bhi chalti hain.
- **Print:** phone se seedha print abhi nahi chalta (Android WebView ki hadd); laptop se print karein.
- **Auto-update:** app internet par GitHub Pages se naya `index.html` dekhti hai, check karke phone mein rakhti hai; login screen par foran restart, kaam ke beech mein "Abhi lagayein" banner. Naya code start na ho to 15 second baad khud hata diya jata hai. **Update mode Manual** wale client par naya code nahi aata (Clients master panel). APK dobara sirf tab chahiye jab `mobile-full/www/loader.js`, icon ya plugins badlein.
- Signing ke secrets optional (upar "APK signing (optional)").

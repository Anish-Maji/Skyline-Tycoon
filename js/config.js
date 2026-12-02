"use strict";
/* ================= RULES DATA ================= */
const N = 32, START_CASH = 1500, GO_BONUS = 200, BAIL = 50;
/* Selling a property to the bank pays this share of what was spent on it */
const SELL_RATE = .5;
const MULT = [0.1, 0.35, 0.8, 1.4, 2.2];
/* First lap rule: until a player passes Start once, they can build up to this level. 1 Land, 2 House 1, 3 House 2, 4 House 3, 5 Hotel. */
const FIRST_LAP_MAX_LEVEL = 3;   // House 2: House 3 and Hotels wait until the first lap is done
/* Festivals: when a game starts, "count" random cities get a festival for the whole game. Their rent is multiplied by rentMult. */
const FESTIVALS = {count:3, rentMult:2};
/* ================= QUICK SETTINGS =================
   The host sets these in the character picker before the game starts. These are the defaults.
   playTime        minutes until time runs out (0 = no limit). The round then finishes and the richest tycoon wins.
   startCash       money each player starts with (in thousands, like all money)
   lapBonus        money for passing Start
   festivals       how many cities hold a festival for the whole game
   lineMonopoly    win by owning every city on one side of the board. Each side is only two color sets, so it is off by default.
   tripleMonopoly  win by owning three full color sets
   beachMonopoly   win by owning all four beaches
   islandRent      players stuck on Lost Island still collect rent (default No: no rent while stuck)
   botBuild        bots build houses and Hotels (No: bots only buy land)
   directBuild     build several levels in one visit (No: one level each time you land)
   doublesAgain    roll again after any doubles (doubles also get you off Lost Island) */
const DEFAULT_SETTINGS = {playTime:60, startCash:START_CASH, lapBonus:GO_BONUS, festivals:FESTIVALS.count,
  lineMonopoly:false, tripleMonopoly:true, beachMonopoly:true, islandRent:false, botBuild:true, directBuild:true, doublesAgain:true};
/* Slider ranges in the Quick settings panel, and the play time choices (0 = no limit) */
const SETTING_RANGES = {startCash:{min:200, max:10000, step:100}, lapBonus:{min:0, max:2000, step:50}, festivals:{min:0, max:10, step:1}};
const PLAY_TIMES = [20, 60, 120, 0];
const LEVEL_NAMES = ["", "Land", "House 1", "House 2", "House 3", "Hotel"];
/* Cities whose top building is their own landmark instead of a Hotel, by city code. It costs, earns and is protected
   exactly like a Hotel; only the building and its name differ. name is shown in the game, style is the drawing
   (LANDMARK_ART in js/landmarks.js), and wall, window and so on are colors (soft: lighter shadows, for white marble). A city that isn't listed gets the Hotel.
   "lake", "fort", "tiers", "royal", "clocktower", "lighthouse", "bridge", "toytrain" and "houseboat" work for any city;
   the others are drawings of one real place. Temples, gurdwaras and churches are left out on purpose, because
   buildings here get wiped out by earthquakes and meteors. */
const LANDMARKS = {
  /* one of a kind */
  CCU: {name:"Victoria Memorial", style:"victoria", soft:true},       // Kolkata
  DEL: {name:"India Gate", style:"indiagate"},             // Delhi
  BOM: {name:"Gateway of India", style:"gateway"},         // Mumbai
  AGR: {name:"Taj Mahal", style:"taj", soft:true},                    // Agra
  HYD: {name:"Charminar", style:"charminar"},              // Hyderabad
  JAI: {name:"Hawa Mahal", style:"hawa"},                  // Jaipur
  LKO: {name:"Rumi Darwaza", style:"rumi"},                // Lucknow
  PAT: {name:"Golghar", style:"golghar"},                  // Patna
  BLR: {name:"Vidhana Soudha", style:"soudha"},            // Bengaluru
  MAA: {name:"Chennai Central", style:"station"},          // Chennai
  COK: {name:"Fishing Nets", style:"nets"},                // Kochi
  VTZ: {name:"Submarine Museum", style:"submarine"},       // Vizag: INS Kursura
  SLV: {name:"Viceregal Lodge", style:"lodge"},            // Shimla
  AMD: {name:"Teen Darwaza", style:"threegates"},          // Ahmedabad
  WGC: {name:"Kakatiya Arch", style:"thoranam"},           // Warangal
  PNQ: {name:"Shaniwar Wada", style:"wada"},               // Pune
  IXL: {name:"Leh Palace", style:"lehpalace"},             // Leh
  /* bridges. kind: cantilever, truss, cable or suspension */
  HWH: {name:"Howrah Bridge", style:"bridge", kind:"cantilever", wall:"#7f93a3"},
  GAU: {name:"Saraighat Bridge", style:"bridge", kind:"truss", wall:"#c4574a"},                              // Guwahati
  PYJ: {name:"New Yamuna Bridge", style:"bridge", kind:"cable", wall:"#dfe3e6", cable:"#e8a33c"},            // Prayagraj
  RSK: {name:"Lakshman Jhula", style:"bridge", kind:"suspension", wall:"#b55a3c", cable:"#5f6a72"},          // Rishikesh
  /* lighthouses, trains, houseboats and clock towers */
  PNY: {name:"Old Lighthouse", style:"lighthouse", wall:"#fff6e6", band:"#f0b429"},                          // Puducherry
  GOI: {name:"Aguada Lighthouse", style:"lighthouse", wall:"#fffdf6", band:"#e8dcc4"},                       // Panaji
  PUI: {name:"Puri Lighthouse", style:"lighthouse", wall:"#ffffff", band:"#d9463c"},
  UDP: {name:"Kapu Lighthouse", style:"lighthouse", wall:"#ffffff", band:"#2b3035"},                         // Udupi
  DJL: {name:"Toy Train", style:"toytrain", wall:"#f3e3c2", train:"#2f6fb0"},                                // Darjeeling
  OOT: {name:"Nilgiri Train", style:"toytrain", wall:"#dfe8c9", train:"#2e8a74"},                            // Ooty
  SXR: {name:"Dal Houseboat", style:"houseboat", wall:"#a5673a", hull:"#8a5530"},                            // Srinagar
  ALP: {name:"Houseboat", style:"houseboat", roof:"thatch", wall:"#d9b277", hull:"#4a3122"},                 // Alappuzha
  DED: {name:"Clock Tower", style:"clocktower", wall:"#f3e6c6", cap:"#b5533c"},                              // Dehradun
  LUH: {name:"Clock Tower", style:"clocktower", wall:"#b9604a", cap:"#8d3f33"},                              // Ludhiana
  MRT: {name:"Clock Tower", style:"clocktower", wall:"#e8a39a", cap:"#b04a4a"},                              // Meerut
  /* palaces and forts (their domes and flags take the owner's color) */
  UDR: {name:"Lake Palace", style:"lake", wall:"#f3eee2", window:"#4b6f8f"},                                 // Udaipur
  KTU: {name:"Jag Mandir", style:"lake", wall:"#e3a184", window:"#6b5a7f"},                                  // Kota: a palace on the lake
  BHO: {name:"Gohar Mahal", style:"lake", wall:"#f2d9cf", window:"#7f4b4b"},                                 // Bhopal
  IXA: {name:"Ujjayanta Palace", style:"lake", wall:"#f6f4ee", window:"#4f7f6b"},                            // Agartala
  JSA: {name:"Jaisalmer Fort", style:"fort", wall:"#dfae5b"},
  JDH: {name:"Mehrangarh Fort", style:"fort", wall:"#d39a72"},                                               // Jodhpur
  BKB: {name:"Junagarh Fort", style:"fort", wall:"#c8735a"},                                                 // Bikaner
  GWL: {name:"Gwalior Fort", style:"fort", wall:"#d8bd8a"},
  VNS: {name:"Ramnagar Fort", style:"fort", wall:"#e0c096"},                                                 // Varanasi
  ATQ: {name:"Gobindgarh Fort", style:"fort", wall:"#b86a4c"},                                               // Amritsar
  CTC: {name:"Barabati Fort", style:"fort", wall:"#a99a86"},                                                 // Cuttack
  MYQ: {name:"Mysore Palace", style:"royal", wall:"#e9dcc3", window:"#8a3f3c", gold:true},                              // Mysuru
  BDQ: {name:"Laxmi Vilas Palace", style:"royal", wall:"#dcae86"},                                           // Vadodara
  KLH: {name:"New Palace", style:"royal", wall:"#b9b3a6", window:"#4b4b5f"},                                 // Kolhapur
  IXM: {name:"Nayakkar Palace", style:"royal", wall:"#f0d9a0", window:"#8a5a3c"},                            // Madurai
  IDR: {name:"Rajwada Palace", style:"tiers", wall:"#efe0bd", window:"#6f5a3f"},                             // Indore
  PTA: {name:"Qila Mubarak", style:"tiers", wall:"#e3c08f"},                                                 // Patiala
  BHJ: {name:"Prag Mahal", style:"tiers", wall:"#d9b48f"}                                                    // Bhuj
};
/* How House 3 looks in each region. style is the drawing (HOUSE_ART in js/landmarks.js): towers, haveli, chalet, stilts,
   deco, tiled, villa, farmhouse, painted or terrace. The rest are its colors. A region that isn't listed gets the
   plain House 3. Roofs, awnings and flags always take the owner's color. */
const REGION_HOUSES = {
  capital:     {style:"towers", wall:"#6fb1d6", window:"#2c5577"},
  up:          {style:"haveli", wall:"#f1e2bd", window:"#7a5a3a"},
  rajasthan:   {style:"haveli", wall:"#e3aa62", window:"#7a4328"},
  punjab:      {style:"farmhouse", wall:"#d98d66", window:"#a9d8ea", trim:"#fff3df"},
  himalayas:   {style:"chalet", wall:"#b4783f", window:"#ffd77a"},
  kashmir:     {style:"chalet", wall:"#8f5f3f", window:"#bfe3f5"},
  central:     {style:"haveli", wall:"#c9c5d6", window:"#54506e"},
  east:        {style:"painted", wall:"#c9763f", band:"#5b2d1a"},
  northeast:   {style:"stilts", wall:"#e6c98a", window:"#6b4a2a"},
  deccan:      {style:"towers", wall:"#58b8a4", window:"#1f5f58"},
  maharashtra: {style:"deco", wall:"#f6d9a8", window:"#4e7f96", trim:"#fff8ea"},
  tamilnadu:   {style:"tiled", wall:"#f3dfa8", window:"#3e7f6c", trim:"#8a4b2c", floor:"#a8483c", pillars:8},
  kerala:      {style:"tiled", wall:"#fffaf0", window:"#7a4a28", trim:"#7a4a28", gable:"#8a5530", pillars:6},
  gujarat:     {style:"haveli", wall:"#9fd0c4", window:"#6b3f2a", trim:"#b77a48"},
  goa:         {style:"villa", wall:"#f2c14e", trim:"#ffffff", shutter:"#2f7f9c"},
  andhra:      {style:"terrace", wall:"#fbf6ec", window:"#5f9fb8", trim:"#e6ddca"},
  odisha:      {style:"painted", wall:"#b5533c", band:"#3a2a1c", window:"#e0a83c", thatch:"#b99a5e"},
  bengal:      {style:"villa", wall:"#c8604c", trim:"#fff3e0", shutter:"#2f7a56", flat:true},
  karnataka:   {style:"tiled", wall:"#e9f0ea", window:"#3f6f8f", trim:"#f7f2e6", floor:"#7f8a86", pillars:5},
  puducherry:  {style:"villa", wall:"#f4d774", trim:"#ffffff", shutter:"#8a949b", flat:true}
};
/* The game's public claude.ai link. Invites send friends here with the room code. */
const SHARE_URL = "https://claude.ai/artifact/3iTp5tUrE5zy2dEtF1kwVr";
/* Online rooms on your own site (Vercel): paste the web app config from the Firebase console here.
   Firebase web keys are meant to be public; the Firestore security rules are what protect the data.
   Leave apiKey empty to keep online rooms off. See js/net.js. */
const FIREBASE_CONFIG = {
  apiKey: "AIzaSyDrTNC1aL7SAJ4fE4YWsj7oidfSoslBjWU",
  authDomain: "skyline-tycoon.firebaseapp.com",
  projectId: "skyline-tycoon",
  storageBucket: "skyline-tycoon.firebasestorage.app",
  messagingSenderId: "781033820835",
  appId: "1:781033820835:web:47d7ba737c62110fb26516"
};
const PCOLORS = ["#e5484d", "#2f7fe0", "#e9a514", "#25a86a"];
/* ================= REGIONS =================
   This is the full list of places. It is much longer than the board: each new game picks 8 regions, then a few cities
   (and one beach) from each, so every game has different cities. See makeLayout in engine.js.
   The board has room for:
     three inland trios (3 cities each, tiles 1-2-3, 9-10-12, 17-19-20) and one inland pair (25-26)
     four coastal stacks, a beach plus its cities (beach 4 + 5-6-7, then 13 + 14-15, 21 + 22-23, 29 + 30-31)
     Chance is at 11, 18 and 27; the one tax tile is at 28.
   A region with beaches is coastal, one without is inland. One region is one color set, and its cities always sit together.
   To add a city, add [name, code, price] to its region. Keep names to about 11 letters so they stay readable on a tile,
   and give every city and beach its own 3-letter code (small screens show the code).
   The first city in each region is its star: when the region is picked, it is on the board STAR_CHANCE of the time.
   The price (in thousands of rupees) only says how big a city is next to the others. The real price is dealt from
   PRICE_LIST each game. To add a region, give it at least 3 cities (2 is enough for a coastal one). */
const REGIONS = [
  /* inland */
  {id:"capital",     name:"the Capital Region", color:"navy", cities:[["Delhi","DEL",400], ["Gurugram","GGN",230], ["Noida","NOI",220], ["Faridabad","FBD",140], ["Meerut","MRT",110]]},
  {id:"up",          name:"Uttar Pradesh", color:"brown", cities:[["Lucknow","LKO",160], ["Agra","AGR",170], ["Varanasi","VNS",150], ["Kanpur","KNU",130], ["Prayagraj","PYJ",120]]},
  {id:"rajasthan",   name:"Rajasthan", color:"orange", cities:[["Jaipur","JAI",180], ["Udaipur","UDR",120], ["Jaisalmer","JSA",90], ["Jodhpur","JDH",130], ["Kota","KTU",100], ["Ajmer","AJM",90], ["Bikaner","BKB",80]]},
  {id:"punjab",      name:"Punjab", color:"yellow", cities:[["Chandigarh","IXC",210], ["Amritsar","ATQ",150], ["Ludhiana","LUH",140], ["Jalandhar","JUC",100], ["Patiala","PTA",90]]},
  {id:"himalayas",   name:"the Himalayas", color:"blue", cities:[["Shimla","SLV",160], ["Dehradun","DED",150], ["Manali","MNA",130], ["Leh","IXL",120], ["Rishikesh","RSK",110], ["Nainital","NTL",100]]},
  {id:"kashmir",     name:"Kashmir", color:"purple", cities:[["Srinagar","SXR",170], ["Gulmarg","GLM",140], ["Pahalgam","PHG",130], ["Sonamarg","SNM",100], ["Anantnag","ANT",80]]},
  {id:"central",     name:"Central India", color:"teal", cities:[["Indore","IDR",190], ["Bhopal","BHO",160], ["Raipur","RPR",120], ["Gwalior","GWL",110], ["Jabalpur","JLR",100], ["Ujjain","UJN",90]]},
  {id:"east",        name:"East India", color:"brown", cities:[["Patna","PAT",90], ["Jamshedpur","IXW",110], ["Ranchi","RAN",70], ["Dhanbad","DBD",70], ["Gaya","GAY",60]]},
  {id:"northeast",   name:"the North East", color:"pink", cities:[["Guwahati","GAU",120], ["Gangtok","GTK",110], ["Shillong","SHL",100], ["Imphal","IMF",80], ["Agartala","IXA",70], ["Itanagar","ITA",70], ["Kohima","KOH",60], ["Aizawl","AJL",60]]},
  {id:"deccan",      name:"the Deccan", color:"purple", cities:[["Bengaluru","BLR",420], ["Hyderabad","HYD",320], ["Mysuru","MYQ",150], ["Hubballi","HBX",100], ["Warangal","WGC",90]]},
  /* coastal: each game uses one of the beaches */
  {id:"maharashtra", name:"Maharashtra", color:"pink", cities:[["Mumbai","BOM",450], ["Pune","PNQ",260], ["Thane","TNA",240], ["Nagpur","NAG",180], ["Nashik","ISK",170], ["Kolhapur","KLH",100]], beaches:[["Juhu Beach","JUH"], ["Alibaug Beach","ALB"], ["Ganpatipule","GPL"]]},
  {id:"tamilnadu",   name:"Tamil Nadu", color:"teal", cities:[["Chennai","MAA",290], ["Madurai","IXM",120], ["Coimbatore","CBE",110], ["Ooty","OOT",100], ["Trichy","TRZ",90], ["Salem","SXV",80]], beaches:[["Marina Beach","MAR"], ["Elliot's Beach","ELB"], ["Kanyakumari","KKR"]]},
  {id:"kerala",      name:"Kerala", color:"yellow", cities:[["Kochi","COK",150], ["Trivandrum","TRV",130], ["Kozhikode","CCJ",120], ["Munnar","MUN",110], ["Thrissur","TCR",100], ["Alappuzha","ALP",90]], beaches:[["Kovalam Beach","KOV"], ["Varkala Beach","VRK"], ["Cherai Beach","CHR"]]},
  {id:"gujarat",     name:"Gujarat", color:"blue", cities:[["Ahmedabad","AMD",210], ["Gandhinagar","GNR",160], ["Vadodara","BDQ",140], ["Surat","STV",130], ["Rajkot","RAJ",120], ["Bhuj","BHJ",70]], beaches:[["Mandvi Beach","MDV"], ["Shivrajpur","SHV"], ["Tithal Beach","TTH"]]},
  {id:"goa",         name:"Goa", color:"orange", cities:[["Panaji","GOI",230], ["Margao","MAO",160], ["Vasco","VSG",130], ["Mapusa","MAP",110]], beaches:[["Baga Beach","BGA"], ["Calangute","CLG"], ["Anjuna Beach","ANJ"], ["Palolem Beach","PLM"]]},
  {id:"andhra",      name:"Andhra Pradesh", color:"purple", cities:[["Vizag","VTZ",200], ["Vijayawada","VGA",150], ["Tirupati","TIR",140], ["Guntur","GNT",100], ["Nellore","NLR",80]], beaches:[["RK Beach","RKB"], ["Rushikonda","RSH"], ["Suryalanka","SYL"]]},
  {id:"odisha",      name:"Odisha", color:"brown", cities:[["Bhubaneswar","BBI",170], ["Puri","PUI",120], ["Cuttack","CTC",110], ["Rourkela","RRK",90], ["Sambalpur","SBP",60]], beaches:[["Golden Beach","GLD"], ["Chandipur","CDP"], ["Gopalpur","GOP"]]},
  {id:"bengal",      name:"West Bengal", color:"navy", cities:[["Kolkata","CCU",300], ["Howrah","HWH",160], ["Darjeeling","DJL",130], ["Siliguri","IXB",110], ["Durgapur","RDP",90], ["Asansol","ASN",80]], beaches:[["Digha Beach","DGH"], ["Mandarmani","MDM"], ["Bakkhali Beach","BKL"]]},
  {id:"karnataka",   name:"Coastal Karnataka", color:"orange", cities:[["Mangaluru","IXE",150], ["Udupi","UDP",100], ["Gokarna","GOK",90], ["Karwar","KRW",70], ["Kundapura","KDP",70]], beaches:[["Om Beach","OMB"], ["Malpe Beach","MLP"], ["Panambur","PNB"]]},
  {id:"puducherry",  name:"Puducherry", color:"yellow", cities:[["Puducherry","PNY",160], ["Karaikal","KKL",70]], beaches:[["Paradise Beach","PRD"], ["Serenity Beach","SRN"], ["Promenade","PRM"]]}
];
/* The eight set colors: color is the strong one, tint is the tile. A region's "color" is the one it would like. The eight
   regions on a board always get eight different colors, so when two want the same one, the second takes a spare
   (setGroupColors in engine.js). */
const SET_COLORS = {
  brown: {color:"#b07a58", tint:"#ead2bf"}, orange:{color:"#f0832a", tint:"#f9d5b4"},
  navy:  {color:"#34507e", tint:"#c4cfe3"}, pink:  {color:"#d4468c", tint:"#f3c6dc"},
  teal:  {color:"#1f9c8c", tint:"#bfe5df"}, yellow:{color:"#c9b11a", tint:"#efe6a8"},
  blue:  {color:"#3fb0de", tint:"#c6e7f5"}, purple:{color:"#7c5cd6", tint:"#d8cdf4"}
};
/* Each region's colors in the current game. Always read them here, not from REGIONS. */
const GROUPS = Object.fromEntries(REGIONS.map(r => [r.id, Object.assign({}, SET_COLORS[r.color])]));
const BEACH_COLOR = "#e8b960";
const region = id => REGIONS.find(r => r.id === id);
function C(code){ const r = REGIONS.find(r => r.cities.some(c => c[1] === code)), [name, , price] = r.cities.find(c => c[1] === code); return {type:"city", name, code, g:r.id, price}; }
/* A beach keeps its region in "region" (for the colored stripe) but not in "g", so it never counts toward a color set. */
function B(code){ const r = REGIONS.find(r => r.beaches && r.beaches.some(b => b[1] === code)); return {type:"beach", name:r.beaches.find(b => b[1] === code)[0], code, region:r.id, price:200}; }
/* The board when SHUFFLE_CITIES is off, by city and beach code */
const TILES = [
  {type:"start", name:"Start", code:"GO"},
  C("IXW"), C("PAT"), C("RAN"),
  B("JUH"), C("BOM"), C("PNQ"), C("ISK"),
  {type:"jail", name:"Lost Island", code:"ISLE"},
  C("JAI"), C("UDR"), {type:"fortune",name:"Chance",code:"?"}, C("JSA"),
  B("MAR"), C("MAA"), C("CBE"),
  {type:"expo", name:"Grand Expo", code:"EXPO"},
  C("DEL"), {type:"fortune",name:"Chance",code:"?"}, C("GGN"), C("NOI"),
  B("KOV"), C("COK"), C("TRV"),
  {type:"jet", name:"Airport", code:"AIR"},
  C("BLR"), C("HYD"), {type:"fortune",name:"Chance",code:"?"}, {type:"tax",id:"income",name:"Income Tax",code:"TAX"},
  B("MDV"), C("AMD"), C("STV")
];
/* Every new game picks new regions and cities and deals new prices. Set SHUFFLE_CITIES to false to always play the board above.
   STAR_CHANCE is how often a region's first city is on the board when its region is picked (.75 = three times out of four). */
const SHUFFLE_CITIES = true, STAR_CHANCE = .75;
/* The land prices on a board, one per city (20), in thousands of rupees. Houses cost half the land price each, a Hotel costs
   the land price. They are dealt out to the cities each game, so a board costs about the same whichever cities are on it.
   PRICE_SURPRISE is how much luck decides who gets which price: 0 = the biggest city always costs the most, .6 = big cities
   are usually expensive but sometimes cheap (and the other way round), 1 = pure luck.
   PRICE_JITTER then moves each price by up to that much (.15 = 15%), so exact amounts can't be learned either. */
const PRICE_LIST = [70, 90, 90, 110, 120, 130, 130, 150, 160, 170, 180, 210, 230, 260, 290, 300, 320, 400, 420, 450];
const PRICE_SURPRISE = .6, PRICE_JITTER = .15;
/* Bargains: each game, 0 to max random cities (big or small) cost only from-to of their price (.4 to .6 = 40% to 60%).
   Building and rent there are lower too, since both follow the land price. Set max to 0 for no bargains. */
const BARGAINS = {max:4, from:.4, to:.6};
/* ================= CELEBRATIONS =================
   A game can celebrate one of India's festivals from start to finish (not the same as the FESTIVALS flags above, which
   double the rent in random cities). The board, its middle and the background get that festival's look, drawn in
   js/celebrations.js. The host region is always on the board, its cities get the highest prices, so they earn more rent
   too, and they never get the double-rent flags or the Grand Expo on top.
   CELEBRATION_CHANCE is how often a game has one (.7 = 7 games out of 10). The rest are the plain board. 0 turns them off.
   CELEBRATION_PRICE multiplies the host cities' prices once they have the highest ones (1.1 = 10% more). The other cities
   cost what they would in a game without a festival.
   To leave a festival out, remove its line. Each one has:
     name, greeting   shown on the card when the game starts and in the menu
     region, lead     the host region, and the city (by code) that is always on the board
     sky, night       the background in light and dark mode: [middle, edges]. Keep them soft, so the board stands out
     grass, colors    the middle of the board, and the colors of the decorations
     scene, drift, ground, rim, prop   which drawings it uses: SCENES, DRIFTS, GROUNDS, RIMS and MOTIFS in celebrations.js
   Please don't add gods, idols or places of worship, since tiles get hit by earthquakes and meteors. */
const CELEBRATION_CHANCE = .7, CELEBRATION_PRICE = 1.1;
const CELEBRATIONS = {
  durga:     {name:"Durga Puja", greeting:"HAPPY DURGA PUJA!", region:"bengal", lead:"CCU", sky:["#f6fcff", "#cde6f6"], night:["#1d3a4d", "#12242f"], grass:"#93cd74", colors:["#d62839", "#ffffff", "#f2b51c", "#e8590c"], scene:"kash", drift:"shiuli", ground:"alpona", rim:"saree", prop:"dhak"},
  diwali:    {name:"Diwali", greeting:"HAPPY DIWALI!", region:"up", lead:"LKO", sky:["#fff8e6", "#f5dfe9"], night:["#332650", "#191532"], grass:"#86c06d", colors:["#f59e0b", "#e0317a", "#8b4fd8", "#fde047"], scene:"lanterns", drift:"lanterns", ground:"rangoli", rim:"lights", prop:"diya"},
  holi:      {name:"Holi", greeting:"HAPPY HOLI!", region:"rajasthan", lead:"JAI", sky:["#fffafd", "#e6ecfb"], night:["#33304f", "#1b1d35"], grass:"#a3d67c", colors:["#ec4899", "#facc15", "#38bdf8", "#4cc46a", "#a855f7"], scene:"powder", drift:"powder", ground:"splashes", rim:"flags", prop:"gulal"},
  ganesh:    {name:"Ganesh Chaturthi", greeting:"HAPPY GANESH CHATURTHI!", region:"maharashtra", lead:"BOM", sky:["#fffaec", "#ffe3c4"], night:["#45301f", "#261a14"], grass:"#93c96c", colors:["#ff8a1f", "#ffc61a", "#d93a3f", "#2fa84f"], scene:"marigolds", drift:"petals", ground:"marigold", rim:"marigolds", prop:"modak"},
  onam:      {name:"Onam", greeting:"HAPPY ONAM!", region:"kerala", lead:"COK", sky:["#fffdec", "#d3eed9"], night:["#1f4237", "#12271f"], grass:"#86c96e", colors:["#f7b500", "#f97316", "#d9304f", "#ffffff", "#8b4fd8"], scene:"backwater", drift:"petals", ground:"pookalam", rim:"leaves", prop:"umbrella"},
  tulip:     {name:"Tulip Festival", greeting:"WELCOME TO THE TULIP FESTIVAL!", region:"kashmir", lead:"SXR", sky:["#fbfaff", "#d5e5f8"], night:["#2b3656", "#171f37"], grass:"#93d07c", colors:["#e5484d", "#ffb703", "#ff7ab6", "#8b5fd6", "#ffffff"], scene:"mountains", drift:"petals", ground:"tulips", rim:"flowers", prop:"tulip"},
  pongal:    {name:"Pongal", greeting:"HAPPY PONGAL!", region:"tamilnadu", lead:"MAA", sky:["#fffbe3", "#ffe6b3"], night:["#453a1f", "#261f12"], grass:"#a0cd68", colors:["#e8452f", "#ffc61a", "#2f9e5b", "#ffffff"], scene:"harvest", drift:"leaves", ground:"kolam", rim:"leaves", prop:"pot"},
  navratri:  {name:"Navratri", greeting:"HAPPY NAVRATRI!", region:"gujarat", lead:"AMD", sky:["#fff7f9", "#e6e0fb"], night:["#3a2850", "#1e1630"], grass:"#92ca74", colors:["#d9246c", "#f7a823", "#1f9c8c", "#6f45d8"], scene:"bunting", drift:"sparkles", ground:"garba", rim:"mirrors", prop:"dandiya"},
  baisakhi:  {name:"Baisakhi", greeting:"HAPPY BAISAKHI!", region:"punjab", lead:"ATQ", sky:["#fffde8", "#e0f1c4"], night:["#3a4220", "#1f2613"], grass:"#acd06a", colors:["#f0a51a", "#e8452f", "#2f7fe0", "#2f9e5b"], scene:"wheat", drift:"petals", ground:"fields", rim:"flags", prop:"wheat"},
  chhath:    {name:"Chhath Puja", greeting:"HAPPY CHHATH PUJA!", region:"east", lead:"PAT", sky:["#fff6e6", "#ffd9bd"], night:["#4a3030", "#271c22"], grass:"#95c86e", colors:["#f97316", "#ffc61a", "#d93a3f", "#2f9e5b"], scene:"sunrise", drift:"petals", ground:"sun", rim:"marigolds", prop:"basket"},
  eid:       {name:"Eid", greeting:"EID MUBARAK!", region:"deccan", lead:"HYD", sky:["#f5fdfa", "#d4e8ea"], night:["#1c4046", "#10252d"], grass:"#86c67a", colors:["#1f9c7c", "#f2b51c", "#ffffff", "#6f5cd6"], scene:"moon", drift:"sparkles", ground:"stars", rim:"lights", prop:"lantern"},
  christmas: {name:"Christmas", greeting:"MERRY CHRISTMAS!", region:"northeast", lead:"SHL", sky:["#f8fdfb", "#d7e9f2"], night:["#1f3d42", "#122429"], grass:"#86c780", colors:["#d62839", "#1f8a4c", "#f2b51c", "#ffffff"], scene:"pines", drift:"snow", ground:"star", rim:"lights", prop:"tree"},
  carnival:  {name:"Goa Carnival", greeting:"VIVA CARNIVAL!", region:"goa", lead:"GOI", sky:["#f4feff", "#fbe0ee"], night:["#2f3157", "#191a35"], grass:"#92d07c", colors:["#f0418a", "#ffc61a", "#22b8cf", "#7c5cd6", "#ff7a3d"], scene:"balloons", drift:"confetti", ground:"party", rim:"flags", prop:"mask"}
};
/* The one tax tile charges this share of what all your cities and beaches are worth (what you paid for them). No property, no tax. */
const TAX_RATE = .1;
const SIDES = [[1,2,3,5,6,7],[9,10,12,14,15],[17,19,20,22,23],[25,26,30,31]];
/* Chance cards. kind is "good" (Boost), "bad" (Setback) or "world" (World event); it sets the card's label and color.
   Cards are equally likely unless they have a weight: weight 1 is normal (the default), .3 comes up about a third as
   often, 2 twice as often. List a card twice to make it more common too. */
/* Chance cards. "title" is the ribbon on the card, "text" sits under the picture. The pictures are drawn in js/cards.js. */
const CARDS = [
  {id:"shield",    kind:"good",  title:"Shield",              text:"Skip the next rent you owe, or block the next setback aimed at you."},
  {id:"freebuild", kind:"good",  title:"Free build",          text:"Add one level to one of your cities for free."},
  {id:"taxfree",   kind:"good",  title:"Tax exemption",       text:"Your next tax bill is waived."},
  {id:"pass",      kind:"good",  title:"Escape card",         text:"If you get stuck on Lost Island, it frees you by itself and you roll as normal next turn."},
  {id:"forward",   kind:"good",  title:"Shortcut",            text:"Move forward 4 tiles."},
  {id:"bonus",     kind:"good",  title:"Investor bonus",      text:"Collect ₹150K."},
  {id:"bday",      kind:"good",  title:"Company anniversary", text:"Every tycoon pays you ₹30K."},
  {id:"jail",      kind:"bad",   title:"Storm warning",       text:"You wash up on Lost Island."},
  {id:"quake",     kind:"world", title:"Earthquake",          text:"Pick a rival's city. It is wiped out and goes back to the market. Hotels and landmarks stand firm."},
  /* nobody picks the target: a random property anywhere on the board is wiped out, Hotels and beaches too */
  {id:"megaquake", kind:"world", title:"Big earthquake",      text:"A huge quake hits a random property. It is wiped out, even a Hotel or landmark, and goes back to the market."},
  /* random too: METEORS.count properties each drop one level; land and beaches have only one, so they are wiped out */
  {id:"meteor",    kind:"world", title:"Meteor shower",       text:"Meteors hit 5 random properties, even Hotels and landmarks. Each drops one level. Land and beaches are wiped out."},
  {id:"blackout",  kind:"world", title:"Blackout",            text:"Pick a rival's city. It collects no rent for 2 rounds."},
  {id:"fine",      kind:"bad",   title:"Fine",                text:"Pay ₹100K to the bank."},
  {id:"back",      kind:"bad",   title:"Wrong exit",          text:"Go back 3 tiles."},
  {id:"gift",      kind:"bad",   title:"Gift a city",         text:"Give one of your cities to a rival of your choice."},
  {id:"epidemic",  kind:"world", title:"Epidemic",            text:"Rent in one region is halved for 2 rounds."},
  {id:"forcesale", kind:"world", title:"Force sale",          text:"Buy any rival city that isn't a Hotel or landmark at its normal value."},
  {id:"jet",       kind:"world", title:"World tour",          text:"Go to the Airport and fly anywhere next turn."},
  {id:"demolish",  kind:"world", title:"Demolition",          text:"Pick a rival's city. Its building drops one level, even a Hotel or landmark."}
];
const CARD_KINDS = {good:{label:"Boost", color:"#23915a"}, bad:{label:"Setback", color:"#c9423a"}, world:{label:"World event", color:"#7c5cd6"}};
/* Big earthquake and Meteor shower: how many tickets each property gets in the draw for what is hit. A rival's property gets "rival" tickets and
   one owned by whoever drew the card gets "own". 3 and 1 = their own is a third as likely to be hit as a rival's, so it
   rarely happens when everyone owns about the same, and more often when they own most of the board.
   Use whole numbers of 10 or less. The same number for both = every property is equally likely. */
const DISASTER_TICKETS = {rival:3, own:1};
/* Meteor shower: how many properties are hit (all of them if fewer are owned). If you change it, change the card text above too.
   Once at least crowded of the board's cities have a Hotel or landmark (.8 = 80%), the Meteor shower card is crowdedWeight
   times as likely as usual (5: about 1 Chance card in 5 instead of 1 in 19), so the board gets shaken up. */
const METEORS = {count:5, crowded:.8, crowdedWeight:5};
/* How many rounds a Blackout or Epidemic lasts after the round it starts in */
const EVENT_ROUNDS = 2;


/* ================= CHARACTERS =================
   Twelve tycoons to pick from. The art is drawn in js/chars.js. "move" is the idle hand gesture.
   Two players can't pick the same character. */
const CHARACTERS = [
  {name:"Rohan", role:"The Tourist",    move:"camera"},
  {name:"Tara",  role:"The Star",       move:"umbrella"},
  {name:"Mira",  role:"The Thinker",    move:"chin"},
  {name:"Leela", role:"The Banker",     move:"glasses"},
  {name:"Bilal", role:"The Backpacker", move:"pockets"},
  {name:"Sofia", role:"The Jetsetter",  move:"bag"},
  {name:"Kai",   role:"The Rookie",     move:"music"},
  {name:"Pia",   role:"The Rebel",      move:"fist"},
  {name:"Arjun", role:"The Boss",       move:"briefcase"},
  {name:"Rani",  role:"The Heiress",    move:"clutch"},
  {name:"Doc",   role:"The Inventor",   move:"mustache"},
  {name:"Zane",  role:"The Gamer",      move:"thumbs"}
];
/* Which way characters face on each board side. 0 bottom-left (tiles 1 to 7), 1 top-left (9 to 15),
   2 top-right (17 to 23), 3 bottom-right (25 to 31). "left" means facing the bottom-left of the screen. */
const FACING_BY_SIDE = ["left", "right", "left", "right"];

/* ================= ASSET SLOTS =================
   Point any slot at an image file to replace the drawn art. Leave null to keep the built-in drawing.
   See assets/README.md for sizes and anchoring. Paths are relative to index.html. */
const ASSETS = {
  characters: { 0: null, 1: null, 2: null, 3: null, 4: null, 5: null, 6: null, 7: null, 8: null, 9: null, 10: null, 11: null }, // one per CHARACTERS entry, drawn facing bottom-right, e.g. "assets/characters/char-0.png"
  buildings:  { 1: null, 2: null, 3: null, 4: null, 5: null }, // 1 Land, 2 House 1, 3 House 2, 4 House 3 (in every region), 5 Hotel
  landmarks:  {},  // landmark pictures by city code, e.g. CCU: "assets/landmarks/victoria-memorial.png"
  props:      { pine: null, palm: null, money: null },
  cards:      {}   // Chance card pictures by card id, e.g. shield: "assets/cards/shield.png" (shown at 240 x 170)
};
/* Quick reactions: what the smiley button next to your panel offers. Players can only send what is listed here.
   Keep the messages short (about 12 letters). */
const REACTIONS = {
  emojis:   ["😂", "😮", "😭", "😡", "🔥", "👏", "🎉", "👑"],
  messages: ["Nice!", "Pay up!", "Lucky!", "Oh no!", "Well played!", "Hurry up!", "Not again!", "Good game!"]
};
/* Background music: a sound file that loops while the Music button is on. Volume is 0 to 1.
   Set src to null to go back to the music generated in code (js/audio.js). */
const MUSIC = {src:"assets/sounds/music.mp3", volume:.45};
/* Sound effects played from a file instead of the sound made in code (audio.js). Remove a line to go back to the code sound. */
const SOUND_FILES = {
  dice: {src:"assets/sounds/dice.mp3", volume:.9},     // the dice being thrown
  /* the dog chasing a player to Lost Island (render.js fits them to the run: DOG_BARKS) */
  dog1: {src:"assets/sounds/dog-1.mp3", volume:.85},   // a run of barks, about 2 s
  dog2: {src:"assets/sounds/dog-2.mp3", volume:.85},   // one woof
  dog3: {src:"assets/sounds/dog-3.mp3", volume:.85}    // one woof
};
/* Sounds that play when a character lands on a tile, by tile index. Respects the Sound button.
   Volume is 0 to 1. Add more tiles the same way, e.g. 24: {src:"assets/sounds/jet.mp3", volume:.8}.
   wait:true holds every next move (buttons and bots) until the sound has finished playing.
   wait:"next" lets the player who landed carry on (buy, build, roll again), but the next player waits for it to finish. */
const LANDING_SOUNDS = {
  8: {src:"assets/sounds/lost-island.mp3", volume:.8, wait:true}   // Lost Island: the next turn waits for it
};
/* The same, for every tile of a type (a tile's own line in LANDING_SOUNDS wins) */
const LANDING_SOUNDS_BY_TYPE = {
  beach: {src:"assets/sounds/beach.mp3", volume:.85, wait:"next"}   // any beach: the lander can buy meanwhile, the next player waits
};
/* Heights on the board, in tile units, used when an image replaces a drawing. */
const ASSET_HEIGHTS = { characters: 1.05, buildings: {1:.7, 2:.75, 3:.8, 4:.95, 5:1.6}, landmarks:1.25, props: {pine:1.0, palm:1.1, money:.9} };

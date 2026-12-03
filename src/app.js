'use strict';
if(typeof THREE==='undefined'){document.getElementById('loading').textContent='Die 3D-Bibliothek konnte nicht geladen werden. Beim ersten Öffnen wird eine Internetverbindung benötigt.';throw new Error('THREE fehlt');}
const $=id=>document.getElementById(id);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const sat=v=>clamp(v,0,1);
const sstep=t=>{t=sat(t);return t*t*(3-2*t);};
const rnd=(a,b)=>a+Math.random()*(b-a);
let WORLD=(()=>{try{return localStorage.getItem('kalea_world')||'ulm';}catch(e){return 'ulm';}})();
let IS_ULM=WORLD==='ulm';
let ROUTE_ID=(()=>{try{return localStorage.getItem('kalea_route_'+WORLD)||'';}catch(e){return '';}})();
let ROUTE=null,CLIMBS=[];

/* ================= Einstellungen & Zustand ================= */
const VGEARS=[0.75,0.87,0.99,1.11,1.23,1.38,1.53,1.68,1.86,2.04,2.22,2.40,2.61,2.82,3.03,3.24,3.49,3.74,3.99,4.24,4.54,4.84,5.14,5.49];
let GEARS=VGEARS.slice(),GEAR_COMBO=[];
const CAS_PRESETS=[
  ['Shimano 12-fach 11-30','11,12,13,14,15,16,17,19,21,24,27,30'],
  ['Shimano 12-fach 11-34','11,12,13,14,15,17,19,21,24,27,30,34'],
  ['Shimano 12-fach 11-36','11,12,13,14,15,17,19,21,24,27,30,36'],
  ['Shimano 11-fach 11-28','11,12,13,14,15,17,19,21,23,25,28'],
  ['Shimano 11-fach 11-32','11,12,13,14,16,18,20,22,25,28,32'],
  ['Shimano 11-fach 11-34','11,13,15,17,19,21,23,25,27,30,34'],
  ['Shimano 10-fach 11-28','11,12,13,14,15,17,19,21,24,28'],
  ['SRAM 12-fach 10-28','10,11,12,13,14,15,16,17,19,21,24,28'],
  ['SRAM 12-fach 10-33','10,11,12,13,14,15,17,19,21,24,28,33'],
  ['SRAM 12-fach 10-36','10,11,12,13,15,17,19,21,24,28,32,36'],
  ['SRAM XPLR 12-fach 10-44 (1x)','10,11,13,15,17,19,21,24,28,32,38,44'],
  ['Campagnolo 12-fach 11-32','11,12,13,14,15,16,17,19,22,25,28,32'],
];
const PHYS={g:9.81,rho:1.2,crr:0.004,cda:0.32,bike:9,circ:2.105};
// Fahrgefühl: „Realistisch“ ist auf echte Fahrten abgestimmt (Edge-540-Dateien: Rollwiderstand, Luftdichte nach Höhe,
// Kleidung/Flaschen, Abbremsen vor Kurven). „Leichtlauf“ rollt leichter und schneller (weniger Luftwiderstand).
const FEELS={real:{crr:0.005,cda:0.32,extra:2,alt:true,curves:true},std:{crr:0.004,cda:0.32,extra:0,alt:false,curves:false},light:{crr:0.004,cda:0.27,extra:0,alt:false,curves:false}};
function applyFeel(){const f=FEELS[S.feel]||FEELS.real;PHYS.crr=f.crr;PHYS.cda=f.cda;PHYS.bike=9+f.extra;if(!f.alt)PHYS.rho=1.2;}
const IS_MOBILE=/iPad|iPhone|iPod|Android/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const S={feel:'real',trMeas:0,tire:2.105,fps:60,shiftFeel:'soft',toon:true,mass:75,chain:34,cog:14,diff:1,vshift:true,gear:12,quality:IS_MOBILE?'low':'high',rings:'50/34',cassette:'11,12,13,14,15,17,19,21,24,27,30,34',gearMode:'std',repeat:220,smooth:0.6,erg:false,ergW:200,ftp:250,sndBike:0.6,sndAmb:0.5,mute:false,botMode:'gemeinsam',botWkg:2.5,life:true,hidePow:false,gearReal:true,zones:true,hrMax:0,hrSeen:0,ftpAuto:'ask',ftpNo:0,autoDev:true,keymap:null,clickRefresh:false,pmUse:true,gags:'manchmal',sex:'m',prof:0,ghost:true,tod:'zufall',wx:'zufall',season:'auto',p30:0,odo:0,
  power:0,cadence:0,hr:0,v:0,dist:0,elapsed:0,climb:0,lastH:null,
  riding:false,started:false,paused:false,sim:false,simPower:150,plat:0.8,platT:0.8,botLevel:'mittel',cam:0,look:'warm',legPhase:0,wheel:0};
const Z={learn:null,learnTimer:0,learned:{up:null,down:null},idle:new Map(),latch:0,log:[]};
function loadSettings(){try{const o=JSON.parse(localStorage.getItem('kalea')||'{}');
  if(o.mass)S.mass=o.mass;if(o.chain)S.chain=o.chain;if(o.cog)S.cog=o.cog;
  // Einstellungen von vor v2: die alte Vorgabe 50×17 auf 34×14 umstellen (festes Trainer-Ritzel hat 14 Zähne)
  const oldDef=!o.sv&&(!o.chain||o.chain===50)&&(!o.cog||o.cog===17);if(oldDef){S.chain=34;S.cog=14;}
  if(o.diff)S.diff=o.diff;if(o.quality&&!(IS_MOBILE&&!o.qualitySetOnMobile))S.quality=o.quality;S.qualitySetOnMobile=!!o.qualitySetOnMobile;if(o.rings)S.rings=o.rings;if(o.cassette)S.cassette=o.cassette;if(o.gearMode)S.gearMode=o.gearMode==='zwift'?'std':o.gearMode;if(o.repeat!==undefined)S.repeat=o.repeat;if(o.smooth!==undefined)S.smooth=o.smooth;if(o.ftp)S.ftp=o.ftp;if(o.ergW)S.ergW=o.ergW;if(['ask','auto','off'].includes(o.ftpAuto))S.ftpAuto=o.ftpAuto;if(o.ftpNo)S.ftpNo=o.ftpNo;if(typeof o.autoDev==='boolean')S.autoDev=o.autoDev;if(o.keymap&&typeof o.keymap==='object')S.keymap=o.keymap;if(typeof o.clickRefresh2==='boolean')S.clickRefresh=o.clickRefresh2;/* neuer Schlüssel: früher standardmäßig an – fror am Mac Bluetooth ein */if(typeof o.pmUse==='boolean')S.pmUse=o.pmUse;if(['selten','manchmal','oft','aus'].includes(o.gags))S.gags=o.gags;if(o.sex==='w'||o.sex==='m')S.sex=o.sex;if(['auto','fruehling','sommer','herbst','winter','schnee'].includes(o.season))S.season=o.season;if(o.prof)S.prof=1;
  try{const pr=JSON.parse(localStorage.getItem('kalea_net')||'{}');if(pr.col!==undefined)S.netCol=pr.col;}catch(e){} // Trikotfarbe (auch online)
  if(typeof o.ghost==='boolean')S.ghost=o.ghost;if(Number.isInteger(o.cam)&&o.cam>=0&&o.cam<5)S.cam=o.cam;if(typeof o.fpClean==='boolean')S.fpClean=o.fpClean;if(LOOKS[o.look])S.look=o.look;if(o.tod&&!((o.sv||0)<3&&o.tod==='mittag'&&o.wx==='sonnig'))S.tod=o.tod;if(o.wx&&!((o.sv||0)<3&&o.tod==='mittag'&&o.wx==='sonnig'))S.wx=o.wx; // alte Vorgabe → Zufall
  if(typeof o.vshift==='boolean')S.vshift=o.vshift;if(typeof o.toon==='boolean')S.toon=o.toon;if(o.shiftFeel)S.shiftFeel=o.shiftFeel;if(o.fps)S.fps=o.fps;if(o.tire)S.tire=o.tire;{const bm=o.botMode==='me'||o.botMode==='fixed'?'gemeinsam':o.botMode;if(['gemeinsam','kreisel','rennen','jagd','solo','off'].includes(bm))S.botMode=bm;}if(GLV[o.botLevel])S.botLevel=o.botLevel;if(o.botWkg)S.botWkg=o.botWkg;if(typeof o.life==='boolean')S.life=o.life;if(typeof o.hidePow==='boolean')S.hidePow=o.hidePow;if(typeof o.gearReal==='boolean')S.gearReal=o.gearReal;if(typeof o.zones==='boolean')S.zones=o.zones;if(o.hrMax>0)S.hrMax=o.hrMax;if(o.hrSeen>0)S.hrSeen=o.hrSeen;if(typeof o.sndBike==='number')S.sndBike=o.sndBike;if(typeof o.sndAmb==='number')S.sndAmb=o.sndAmb;if(typeof o.mute==='boolean')S.mute=o.mute;if(o.trMeas&&o.trGear&&!(oldDef&&o.trGear!=='34×14')){S.trMeas=o.trMeas;S.trGear=o.trGear;}if(oldDef&&Object.keys(o).length)setTimeout(saveSettings,0);if(o.feel==='zwift')o.feel='light';if(o.feel&&FEELS[o.feel])S.feel=o.feel;applyFeel();PHYS.circ=S.tire;if(o.learned)Z.learned=o.learned;}catch(e){}}
function saveSettings(){try{localStorage.setItem('kalea',JSON.stringify({sv:3,botMode:S.botMode,botLevel:S.botLevel,life:S.life,hidePow:S.hidePow,gearReal:S.gearReal,zones:S.zones,hrMax:S.hrMax,hrSeen:S.hrSeen,sndBike:S.sndBike,sndAmb:S.sndAmb,mute:S.mute,feel:S.feel,trMeas:S.trMeas,trGear:S.trGear,tire:S.tire,fps:S.fps,shiftFeel:S.shiftFeel,qualitySetOnMobile:S.qualitySetOnMobile,toon:S.toon,mass:S.mass,chain:S.chain,cog:S.cog,diff:S.diff,vshift:S.vshift,quality:S.quality,rings:S.rings,cassette:S.cassette,gearMode:S.gearMode,repeat:S.repeat,smooth:S.smooth,ftp:S.ftp,ergW:S.ergW,ftpAuto:S.ftpAuto,ftpNo:S.ftpNo,autoDev:S.autoDev,keymap:S.keymap,clickRefresh2:S.clickRefresh,pmUse:S.pmUse,gags:S.gags,sex:S.sex,prof:S.prof,ghost:S.ghost,tod:S.tod,wx:S.wx,season:S.season,cam:S.cam,look:S.look,fpClean:S.fpClean,learned:Z.learned}));}catch(e){}}

/* ================= Welt: Gelände ================= */
const VOLC={x:700,z:-500,h:330,r:1300};
const TS=7400;
function n2(x,z){return Math.sin(x*0.0021+1.3)*Math.cos(z*0.0017+0.7)*18+Math.sin(x*0.0057+z*0.0043+2.1)*8+Math.cos(x*0.013-z*0.011)*3;}
function rawHeight(x,z){
  if(IS_ULM)return ulmHeight(x,z);
  const d=Math.hypot(x,z);
  const island=1-sstep((d-2400)/900);
  let h=island*(28+n2(x,z))-(1-island)*40;
  const dv=Math.hypot(x-VOLC.x,z-VOLC.z);
  if(dv<VOLC.r){const t=1-dv/VOLC.r;let cone=VOLC.h*Math.pow(t,1.6);if(dv<140)cone-=(140-dv)*0.85;h+=cone*island;}
  return h;
}
function patch(x,z){return Math.sin(x*0.011+z*0.004)*Math.cos(z*0.013-x*0.003)*0.5+Math.sin(x*0.037+z*0.029)*0.3+Math.sin(x*0.09-z*0.07)*0.2;}
function slopeY(x,z){const e=4,dx=(rawHeight(x+e,z)-rawHeight(x-e,z))/(2*e),dz=(rawHeight(x,z+e)-rawHeight(x,z-e))/(2*e);return 1/Math.sqrt(1+dx*dx+dz*dz);}

/* ================= Strecke ================= */
const CTRL=[[0,2150],[1100,1950],[1900,1300],[2250,350],[2000,-400],[1550,-950],[1000,-1150],[500,-1000],[150,-700],[-250,-1150],[-700,-1500],[-1500,-1350],[-2150,-550],[-2250,450],[-1750,1450],[-850,2050]];
const KALEA_ROUTES=[
  {id:'insel',name:'Inselrunde',desc:'Der Klassiker: Palmenstrand, Fischerdorf, hinauf an die Vulkanflanke und zurück an die Küste.',ctrl:CTRL},
  {id:'kueste',name:'Küstenrunde (flach)',desc:'Einmal rund um die Insel, immer nah am Meer – nur sanfte Wellen.',pts:[[7,2066],[-20,2067],[-47,2068],[-75,2068],[-102,2068],[-129,2067],[-156,2066],[-183,2064],[-210,2062],[-237,2059],[-264,2056],[-291,2053],[-318,2049],[-344,2045],[-371,2040],[-398,2035],[-424,2030],[-451,2024],[-477,2018],[-504,2011],[-530,2004],[-556,1997],[-582,1989],[-608,1981],[-634,1972],[-659,1964],[-685,1955],[-710,1945],[-736,1936],[-761,1926],[-786,1916],[-811,1905],[-836,1894],[-861,1883],[-885,1872],[-910,1860],[-934,1849],[-959,1837],[-983,1824],[-1007,1812],[-1031,1799],[-1055,1786],[-1078,1773],[-1102,1759],[-1126,1746],[-1149,1732],[-1172,1718],[-1196,1703],[-1219,1689],[-1242,1674],[-1265,1659],[-1287,1644],[-1310,1628],[-1332,1613],[-1355,1597],[-1377,1580],[-1399,1564],[-1421,1547],[-1443,1530],[-1464,1513],[-1486,1495],[-1507,1478],[-1528,1459],[-1549,1441],[-1570,1422],[-1590,1403],[-1610,1384],[-1630,1365],[-1650,1345],[-1669,1324],[-1688,1304],[-1707,1283],[-1725,1262],[-1743,1241],[-1761,1219],[-1779,1197],[-1796,1174],[-1812,1152],[-1828,1129],[-1844,1105],[-1860,1082],[-1875,1058],[-1889,1034],[-1903,1009],[-1917,984],[-1930,959],[-1942,934],[-1954,909],[-1966,883],[-1977,857],[-1987,831],[-1997,804],[-2006,778],[-2015,751],[-2023,724],[-2031,697],[-2038,670],[-2044,642],[-2050,615],[-2056,587],[-2061,560],[-2065,532],[-2069,504],[-2072,476],[-2074,448],[-2076,420],[-2078,392],[-2079,364],[-2080,337],[-2080,309],[-2079,281],[-2078,253],[-2077,225],[-2075,198],[-2073,170],[-2070,143],[-2067,115],[-2064,88],[-2060,61],[-2056,34],[-2052,7],[-2047,-20],[-2042,-47],[-2037,-73],[-2031,-100],[-2025,-126],[-2019,-152],[-2013,-178],[-2007,-204],[-2000,-230],[-1993,-256],[-1986,-281],[-1979,-307],[-1972,-332],[-1964,-357],[-1957,-382],[-1949,-408],[-1942,-433],[-1934,-457],[-1926,-482],[-1918,-507],[-1910,-532],[-1902,-557],[-1894,-581],[-1885,-606],[-1877,-630],[-1869,-655],[-1860,-679],[-1852,-704],[-1843,-728],[-1834,-753],[-1826,-777],[-1817,-802],[-1808,-826],[-1799,-851],[-1789,-875],[-1780,-900],[-1770,-924],[-1761,-949],[-1751,-973],[-1741,-998],[-1730,-1022],[-1720,-1046],[-1709,-1071],[-1698,-1095],[-1687,-1120],[-1676,-1144],[-1664,-1168],[-1652,-1192],[-1640,-1216],[-1627,-1240],[-1614,-1264],[-1601,-1288],[-1587,-1312],[-1573,-1335],[-1559,-1359],[-1544,-1382],[-1529,-1405],[-1514,-1428],[-1498,-1450],[-1482,-1473],[-1466,-1495],[-1449,-1517],[-1431,-1539],[-1414,-1560],[-1395,-1581],[-1377,-1602],[-1358,-1622],[-1339,-1642],[-1319,-1662],[-1299,-1681],[-1278,-1700],[-1257,-1719],[-1236,-1737],[-1214,-1755],[-1192,-1772],[-1170,-1789],[-1147,-1805],[-1124,-1821],[-1101,-1837],[-1077,-1852],[-1053,-1866],[-1029,-1880],[-1004,-1894],[-980,-1907],[-954,-1920],[-929,-1932],[-904,-1943],[-878,-1955],[-852,-1965],[-826,-1976],[-800,-1985],[-773,-1995],[-747,-2003],[-720,-2012],[-693,-2020],[-666,-2027],[-639,-2034],[-612,-2041],[-585,-2047],[-557,-2053],[-530,-2058],[-502,-2063],[-475,-2067],[-447,-2071],[-420,-2075],[-392,-2079],[-365,-2082],[-337,-2084],[-310,-2087],[-282,-2089],[-254,-2091],[-227,-2092],[-199,-2093],[-172,-2094],[-144,-2094],[-117,-2094],[-89,-2094],[-62,-2094],[-34,-2093],[-7,-2092],[20,-2091],[48,-2090],[75,-2088],[102,-2086],[130,-2084],[157,-2081],[184,-2078],[211,-2075],[238,-2072],[265,-2068],[292,-2065],[319,-2060],[346,-2056],[373,-2051],[400,-2046],[427,-2041],[454,-2035],[480,-2029],[507,-2023],[533,-2016],[560,-2010],[586,-2002],[612,-1995],[638,-1987],[664,-1979],[690,-1970],[716,-1961],[742,-1952],[767,-1942],[793,-1932],[818,-1921],[843,-1910],[868,-1899],[893,-1887],[918,-1876],[943,-1866],[970,-1858],[998,-1852],[1027,-1847],[1055,-1841],[1083,-1833],[1111,-1825],[1138,-1816],[1165,-1806],[1192,-1796],[1219,-1786],[1246,-1774],[1272,-1763],[1299,-1751],[1325,-1738],[1351,-1725],[1376,-1711],[1401,-1696],[1426,-1680],[1449,-1663],[1473,-1647],[1498,-1630],[1522,-1614],[1546,-1598],[1570,-1580],[1593,-1562],[1616,-1543],[1637,-1523],[1658,-1503],[1679,-1482],[1698,-1460],[1717,-1438],[1736,-1415],[1754,-1392],[1773,-1369],[1790,-1346],[1808,-1323],[1826,-1299],[1843,-1275],[1860,-1251],[1876,-1227],[1891,-1202],[1906,-1177],[1920,-1151],[1934,-1125],[1947,-1099],[1961,-1073],[1974,-1047],[1985,-1020],[1996,-993],[2005,-965],[2013,-936],[2020,-908],[2028,-879],[2035,-851],[2043,-823],[2049,-795],[2056,-766],[2063,-738],[2069,-710],[2074,-682],[2077,-653],[2079,-624],[2080,-594],[2080,-565],[2081,-536],[2081,-507],[2081,-478],[2081,-450],[2080,-421],[2080,-393],[2078,-364],[2076,-336],[2074,-308],[2070,-280],[2066,-252],[2065,-224],[2067,-197],[2072,-170],[2078,-143],[2085,-116],[2091,-89],[2096,-62],[2102,-34],[2107,-7],[2111,21],[2115,49],[2119,77],[2122,104],[2125,133],[2127,161],[2129,189],[2131,217],[2131,245],[2132,274],[2131,302],[2130,330],[2129,359],[2127,387],[2124,415],[2121,444],[2117,472],[2113,500],[2108,528],[2102,556],[2096,584],[2089,611],[2082,639],[2074,666],[2065,693],[2056,720],[2046,747],[2035,774],[2024,800],[2013,826],[2001,852],[1988,877],[1975,902],[1961,927],[1946,952],[1932,976],[1916,1000],[1901,1024],[1884,1047],[1868,1070],[1851,1093],[1833,1115],[1815,1137],[1797,1158],[1778,1180],[1759,1200],[1740,1221],[1720,1241],[1701,1261],[1680,1280],[1660,1300],[1639,1318],[1619,1337],[1598,1355],[1576,1373],[1555,1391],[1533,1408],[1512,1425],[1490,1442],[1468,1458],[1446,1474],[1424,1490],[1402,1506],[1379,1521],[1357,1537],[1334,1552],[1312,1566],[1289,1581],[1266,1596],[1244,1610],[1221,1624],[1198,1638],[1175,1651],[1152,1665],[1129,1678],[1106,1692],[1083,1705],[1060,1718],[1037,1730],[1014,1743],[991,1756],[967,1768],[944,1780],[921,1792],[897,1804],[873,1816],[850,1827],[826,1839],[802,1850],[778,1861],[754,1872],[730,1883],[705,1893],[681,1904],[657,1914],[632,1924],[607,1933],[582,1943],[557,1952],[532,1961],[507,1969],[482,1978],[456,1986],[430,1993],[405,2001],[379,2008],[353,2015],[327,2021],[301,2027],[274,2032],[248,2038],[221,2042],[195,2047],[168,2051],[141,2055],[115,2058],[88,2060],[61,2063],[34,2065]],flat:true},
  {id:'vulkan',name:'Vulkan-Bergfahrt',desc:'In weiten Spiralen bis an den Kraterrand (gut 280 m) und in Serpentinen wieder hinunter.',pts:[[688,960],[712,960],[737,959],[761,958],[786,957],[810,955],[835,953],[859,951],[884,948],[908,945],[932,941],[957,937],[981,932],[1005,927],[1029,922],[1053,916],[1076,910],[1100,904],[1124,897],[1147,889],[1170,882],[1194,874],[1217,865],[1240,856],[1262,847],[1285,837],[1307,827],[1330,817],[1352,806],[1374,795],[1395,783],[1417,772],[1438,759],[1459,747],[1480,734],[1501,720],[1521,707],[1541,693],[1561,678],[1581,664],[1600,649],[1620,633],[1639,618],[1657,602],[1676,586],[1694,569],[1712,552],[1729,535],[1746,518],[1763,500],[1780,482],[1797,463],[1813,445],[1828,426],[1844,407],[1859,387],[1874,368],[1888,348],[1902,328],[1916,308],[1929,287],[1942,266],[1955,245],[1967,224],[1979,202],[1991,181],[2002,159],[2013,137],[2024,115],[2034,92],[2044,70],[2053,47],[2062,24],[2071,1],[2079,-22],[2087,-45],[2094,-68],[2101,-92],[2108,-116],[2114,-139],[2120,-163],[2126,-187],[2131,-211],[2135,-235],[2140,-260],[2144,-284],[2147,-308],[2150,-333],[2153,-357],[2155,-381],[2157,-406],[2158,-430],[2159,-455],[2159,-479],[2156,-499],[2134,-500],[2114,-500],[2094,-500],[2074,-500],[2054,-500],[2034,-500],[2014,-500],[1994,-500],[1974,-500],[1953,-500],[1933,-500],[1913,-500],[1899,-495],[1894,-474],[1889,-454],[1884,-434],[1878,-414],[1872,-394],[1865,-374],[1858,-354],[1851,-334],[1843,-315],[1835,-295],[1827,-276],[1818,-257],[1809,-238],[1800,-219],[1790,-201],[1780,-182],[1769,-164],[1759,-146],[1747,-128],[1736,-111],[1724,-94],[1712,-77],[1699,-60],[1687,-43],[1673,-27],[1660,-11],[1646,5],[1632,21],[1618,36],[1603,51],[1588,65],[1572,80],[1557,94],[1541,107],[1525,121],[1508,134],[1492,146],[1475,159],[1457,171],[1440,182],[1422,193],[1404,204],[1386,215],[1367,225],[1349,234],[1330,243],[1311,252],[1292,260],[1272,268],[1253,276],[1233,283],[1213,289],[1193,295],[1173,301],[1152,306],[1132,311],[1111,315],[1091,319],[1070,322],[1049,325],[1029,327],[1008,329],[987,330],[966,331],[945,331],[924,330],[903,329],[882,328],[861,326],[840,324],[820,321],[799,317],[778,313],[758,309],[737,304],[717,299],[697,293],[677,287],[657,280],[637,273],[618,265],[599,257],[580,248],[561,239],[542,230],[524,220],[505,209],[488,198],[470,187],[453,175],[436,163],[419,150],[403,137],[387,123],[372,109],[357,94],[342,79],[328,64],[314,48],[301,32],[288,16],[275,-1],[264,-19],[252,-36],[241,-54],[231,-72],[222,-91],[212,-110],[204,-129],[196,-149],[189,-168],[182,-188],[176,-208],[171,-228],[167,-249],[163,-269],[160,-290],[157,-311],[155,-332],[154,-353],[154,-374],[154,-395],[156,-416],[158,-436],[160,-457],[164,-478],[168,-498],[173,-519],[179,-539],[185,-559],[193,-578],[201,-598],[209,-617],[219,-635],[229,-653],[240,-671],[252,-689],[265,-705],[278,-722],[292,-737],[306,-753],[321,-767],[337,-781],[353,-794],[370,-806],[388,-818],[406,-829],[424,-839],[443,-848],[462,-856],[482,-863],[502,-870],[522,-875],[542,-879],[563,-883],[584,-885],[605,-886],[626,-887],[647,-886],[667,-884],[688,-881],[709,-877],[729,-871],[749,-865],[768,-858],[787,-849],[806,-840],[824,-829],[842,-817],[858,-805],[874,-791],[889,-777],[903,-761],[916,-745],[929,-728],[940,-710],[950,-692],[958,-673],[966,-653],[972,-633],[976,-613],[980,-592],[982,-571],[982,-550],[981,-529],[978,-509],[974,-488],[969,-468],[962,-448],[953,-429],[943,-411],[932,-394],[919,-377],[905,-362],[889,-347],[873,-335],[855,-323],[837,-313],[818,-305],[798,-299],[777,-294],[757,-292],[736,-291],[715,-292],[696,-285],[696,-264],[695,-242],[695,-221],[694,-199],[694,-178],[693,-156],[693,-135],[708,-120],[729,-117],[750,-114],[771,-113],[792,-114],[813,-115],[834,-117],[855,-120],[876,-124],[896,-130],[916,-136],[936,-143],[955,-151],[974,-160],[993,-170],[1011,-181],[1028,-193],[1046,-205],[1062,-218],[1078,-232],[1093,-247],[1108,-262],[1122,-278],[1135,-294],[1147,-311],[1159,-328],[1170,-346],[1181,-364],[1190,-383],[1199,-402],[1207,-422],[1215,-441],[1221,-461],[1227,-482],[1232,-502],[1236,-523],[1240,-543],[1243,-564],[1244,-585],[1246,-606],[1246,-627],[1246,-648],[1245,-669],[1243,-690],[1240,-711],[1237,-732],[1233,-753],[1228,-773],[1223,-794],[1217,-814],[1210,-834],[1203,-854],[1195,-873],[1187,-892],[1177,-911],[1168,-930],[1157,-948],[1146,-966],[1135,-984],[1123,-1001],[1110,-1018],[1097,-1035],[1084,-1051],[1070,-1067],[1056,-1082],[1041,-1097],[1026,-1111],[1010,-1126],[994,-1139],[978,-1152],[961,-1165],[944,-1178],[926,-1189],[909,-1201],[891,-1212],[872,-1222],[854,-1232],[835,-1242],[816,-1251],[797,-1259],[777,-1267],[758,-1275],[738,-1282],[718,-1288],[698,-1295],[678,-1300],[657,-1305],[637,-1310],[616,-1314],[595,-1318],[575,-1321],[554,-1324],[533,-1327],[512,-1329],[491,-1330],[470,-1331],[449,-1331],[428,-1330],[407,-1330],[386,-1328],[365,-1326],[344,-1324],[323,-1321],[302,-1318],[282,-1314],[261,-1309],[241,-1305],[220,-1299],[200,-1293],[180,-1287],[160,-1280],[140,-1273],[121,-1265],[101,-1257],[82,-1249],[63,-1240],[44,-1231],[26,-1221],[7,-1211],[-11,-1200],[-29,-1189],[-47,-1178],[-64,-1166],[-81,-1154],[-98,-1141],[-115,-1129],[-131,-1115],[-147,-1102],[-163,-1088],[-179,-1074],[-194,-1059],[-209,-1045],[-224,-1029],[-238,-1014],[-252,-998],[-266,-982],[-279,-966],[-292,-950],[-305,-933],[-317,-916],[-329,-899],[-341,-881],[-352,-864],[-363,-846],[-374,-828],[-384,-809],[-394,-791],[-404,-772],[-413,-753],[-422,-734],[-431,-715],[-439,-696],[-447,-676],[-454,-657],[-461,-637],[-468,-617],[-475,-597],[-481,-577],[-486,-557],[-492,-536],[-496,-516],[-510,-500],[-530,-500],[-550,-500],[-570,-500],[-591,-500],[-611,-500],[-631,-500],[-651,-500],[-671,-500],[-691,-500],[-711,-500],[-731,-500],[-751,-500],[-759,-479],[-759,-455],[-758,-430],[-757,-406],[-755,-381],[-753,-357],[-750,-333],[-747,-308],[-744,-284],[-740,-260],[-735,-235],[-731,-211],[-726,-187],[-720,-163],[-714,-139],[-708,-116],[-701,-92],[-694,-68],[-687,-45],[-679,-22],[-671,1],[-662,24],[-653,47],[-644,70],[-634,92],[-624,115],[-613,137],[-602,159],[-591,181],[-579,202],[-567,224],[-555,245],[-542,266],[-529,287],[-516,308],[-502,328],[-488,348],[-474,368],[-459,387],[-444,407],[-428,426],[-413,445],[-397,463],[-380,482],[-363,500],[-346,518],[-329,535],[-312,552],[-294,569],[-276,586],[-257,602],[-239,618],[-220,633],[-200,649],[-181,664],[-161,678],[-141,693],[-121,707],[-101,720],[-80,734],[-59,747],[-38,759],[-17,772],[5,783],[26,795],[48,806],[70,817],[93,827],[115,837],[138,847],[160,856],[183,865],[206,874],[230,882],[253,889],[276,897],[300,904],[324,910],[347,916],[371,922],[395,927],[419,932],[443,937],[468,941],[492,945],[516,948],[541,951],[565,953],[590,955],[614,957],[639,958],[663,959]]}];
let N,L,ds,RX,RZ,RH,RG,RGS,RTX,RTZ,LAPCLIMB=0,KOM_I=0,MAXH=0;
// Richtung je Route: „umgedreht“ fährt die Runde andersherum (Start/Ziel bleibt gleich); START_AT = Einstieg in m
let REV=false,START_AT=0;
function revStore(){try{return JSON.parse(localStorage.getItem('kalea_rev')||'{}');}catch(e){return {};}}
function revKey(){return WORLD+'_'+(ROUTE&&ROUTE.id);}
function reverseArrays(...arrs){for(const a of arrs){if(!a)continue;const c=Array.from(a);for(let i=0;i<N;i++)a[i]=c[(N-i)%N];}}
const CELL=40,HASH=new Map();
const hkey=(ix,iz)=>ix*100000+iz;
// Höhenprofil entrauschen (Ulm): Das Höhenmodell (30-m-Raster) wackelt auf ebenen Strecken um 1–2 m und macht an Brückenrampen
// Stufen – das gab Phantom-Höhenmeter und Steigungs-Zacken. Kurze Zacken immer glätten (±12 m); wo das Profil vom großräumigen
// Verlauf (±150 m) nur wenig abweicht, gilt der großräumige (flach bleibt flach). Echte Rampen/Anstiege (> 2,5 m Abweichung) bleiben.
function gaussCirc(a,sig){const n=a.length,w=Math.max(1,Math.round(sig*2.5)),k=[];let ks=0;for(let j=-w;j<=w;j++){const v=Math.exp(-j*j/(2*sig*sig));k.push(v);ks+=v;}
  const o=new Float32Array(n);for(let i=0;i<n;i++){let t=0;for(let j=-w;j<=w;j++)t+=a[(i+j+n*8)%n]*k[j+w];o[i]=t/ks;}return o;}
function denoiseHeights(H,ds){const n=H.length,a=gaussCirc(H,12/ds),b=gaussCirc(smoothCirc(H,Math.round(60/ds)),60/ds),dev=new Float32Array(n);
  for(let i=0;i<n;i++)dev[i]=Math.abs(a[i]-b[i]);
  const w=Math.round(40/ds),mx=new Float32Array(n);for(let i=0;i<n;i++){let m=0;for(let j=-w;j<=w;j++)m=Math.max(m,dev[(i+j+n)%n]);mx[i]=m;}
  const wt=gaussCirc(mx,25/ds),o=new Float32Array(n);for(let i=0;i<n;i++){const t=sat((wt[i]-1.0)/1.5),f=t*t*(3-2*t);o[i]=b[i]+(a[i]-b[i])*f;}return o;}
function smoothCirc(a,w){const n=a.length,o=new Float32Array(n);let s=0;for(let k=-w;k<=w;k++)s+=a[(k+n)%n];
  for(let i=0;i<n;i++){o[i]=s/(2*w+1);s+=a[(i+w+1)%n]-a[(i-w+n)%n];}return o;}
function kaleaGeom(def){
  const P=def.ctrl||def.pts,curve=new THREE.CatmullRomCurve3(P.map(p=>new THREE.Vector3(p[0],0,p[1])),true,'centripetal');
  const L=curve.getLength(),N=Math.round(L/5),ds=L/N,pts=curve.getSpacedPoints(N);
  const RX=new Float32Array(N),RZ=new Float32Array(N);let H=new Float32Array(N);
  for(let i=0;i<N;i++){RX[i]=pts[i].x;RZ[i]=pts[i].z;H[i]=rawHeight(RX[i],RZ[i]);}
  const win=def.flat?500:120;H=smoothCirc(H,Math.round(win/ds));H=smoothCirc(H,Math.round(win/ds));
  const G=(def.flat?0.02:0.10)*ds;
  for(let pass=0;pass<4;pass++)for(let k=1;k<=N;k++){const i=k%N,p=(k-1)%N;
    if(H[i]>H[p]+G)H[i]=H[p]+G;else if(H[i]<H[p]-G)H[i]=H[p]-G;}
  H=smoothCirc(H,Math.round(30/ds));
  let gain=0;for(let i=0;i<N;i++){H[i]=Math.max(def.flat?4:3,H[i]);}
  for(let i=0;i<N;i++){const d=H[(i+1)%N]-H[i];if(d>0)gain+=d;}
  return {N,L,ds,RX,RZ,RH:H,gain};}
function buildRoute(){
  if(IS_ULM){buildRouteUlm();return;}
  ROUTE=KALEA_ROUTES.find(r=>r.id===ROUTE_ID)||KALEA_ROUTES[0];
  const g=kaleaGeom(ROUTE);N=g.N;L=g.L;ds=g.ds;RX=g.RX;RZ=g.RZ;RH=g.RH;REV=!!revStore()[revKey()];if(REV)reverseArrays(RX,RZ,RH);RG=new Float32Array(N);RTX=new Float32Array(N);RTZ=new Float32Array(N);
  for(let i=0;i<N;i++){const a=(i-1+N)%N,b=(i+1)%N;
    RG[i]=(RH[b]-RH[a])/(2*ds);const tx=RX[b]-RX[a],tz=RZ[b]-RZ[a],l=Math.hypot(tx,tz)||1;RTX[i]=tx/l;RTZ[i]=tz/l;
    const dh=RH[b]-RH[i];if(dh>0)LAPCLIMB+=dh;if(RH[i]>MAXH){MAXH=RH[i];KOM_I=i;}
    const key=hkey(Math.floor(RX[i]/CELL),Math.floor(RZ[i]/CELL));if(!HASH.has(key))HASH.set(key,[]);HASH.get(key).push(i);}
  CLIMBS=detectClimbs();if(CLIMBS.length){const big=CLIMBS.slice().sort((a,b)=>b.gain-a.gain)[0];KOM_I=Math.round(big.end/ds)%N;}
}
// Anstiege automatisch finden (Kalea): Tal → Gipfel mit mind. 20 Hm und Ø ≥ 2,5 %
function detectClimbs(){
  const n=N,H=smoothCirc(RH,Math.max(1,Math.round(50/ds)));let i0=0;for(let i=1;i<n;i++)if(H[i]<H[i0])i0=i;
  const ext=[{i:i0,h:H[i0]}];let dir=1,cand={i:i0,h:H[i0]};
  for(let k=1;k<=n;k++){const i=(i0+k)%n,h=H[i];
    if(dir>0){if(h>cand.h)cand={i,h};else if(cand.h-h>12){ext.push(cand);dir=-1;cand={i,h};}}
    else{if(h<cand.h)cand={i,h};else if(h-cand.h>12){ext.push(cand);dir=1;cand={i,h};}}}
  if(dir>0)ext.push(cand);
  const out=[],used={};
  for(let k=0;k+1<ext.length;k+=2){let si=ext[k].i,ei=ext[k+1].i;const span=(ei-si+n)%n;if(span<4)continue;
    const gain0=ext[k+1].h-ext[k].h;if(gain0<20||gain0/(span*ds)<(gain0>=60?0.018:0.025))continue; /* lange Anstiege zählen auch mit knapp 2 % */
    for(let q=0;q<span-2;q++){const a=(si+1)%n;if((H[a]-H[si])/ds<0.012)si=a;else break;}
    for(let q=0;q<span-2;q++){const a=(ei-1+n)%n;if((H[ei]-H[a])/ds<0.012)ei=a;else break;}
    const len=((ei-si+n)%n)*ds,gain=H[ei]-H[si];if(gain<18)continue;let mx=0;for(let q=0;q<=(ei-si+n)%n;q++)mx=Math.max(mx,RG[(si+q)%n]);
    let nm;if(IS_ULM){nm=RNAME[(si+ei)>>1]||'';if(!nm||/^(Weg|Feldweg|Straße|Zufahrt|Radweg|Fußweg|Wohnstraße|Verbindungsstraße|Donauradweg|Iller-Radweg|Blautal-Radweg)$/.test(nm))nm=RNAME[ei]||'Anstieg';}
    else{const dv=Math.hypot(RX[ei]-VOLC.x,RZ[ei]-VOLC.z);nm=dv<450?'Kraterrand':dv<950?'Vulkanflanke':'Küstenhügel';}
    used[nm]=(used[nm]||0)+1;if(used[nm]>1)nm+=' '+['','','II','III','IV'][Math.min(4,used[nm])];
    out.push({name:nm,start:si*ds,end:si*ds+len,len,gain,avg:Math.round(gain/len*1000)/10,max:Math.round(mx*1000)/10,top:H[ei],key:(IS_ULM?'ulm_rev_':'kalea_')+ROUTE.id+(REV?'_r':'')+'_'+out.length});}
  return out.sort((a,b)=>a.start-b.start);}
// Geglättete Steigung für „Sanftes Rollen“: kurze Wellen (< ca. 400 m) mitteln sich heraus, lange Anstiege bleiben
function buildSmoothGrade(){const w=Math.round(200/ds);RGS=smoothCirc(smoothCirc(RG,w),w);buildCurves();}
// Kurvenradien entlang der Strecke (über ca. 40 m gemessen) → Kurvengrenztempo für „Realistisch“
// VCOMF: wie draußen lässt man es bergab selten über ~58 km/h laufen (deine Abfahrten: 45–53 km/h im Rollen)
let RVMAX=null;const CURVE_ALAT=4.2,CURVE_DEC=3.0,VCOMF=16.1;
function buildCurves(){const k=Math.max(2,Math.round(20/ds)),v=new Float32Array(N);
  for(let i=0;i<N;i++){const a=(i-k+N)%N,b=(i+k)%N;let da=Math.atan2(RTZ[b],RTX[b])-Math.atan2(RTZ[a],RTX[a]);
    da=Math.abs(Math.atan2(Math.sin(da),Math.cos(da)));const R=da>0.02?2*k*ds/da:1e4;v[i]=Math.min(30,Math.sqrt(CURVE_ALAT*Math.max(R,6)));}
  // Bremsweg: vor einer engen Kurve rechtzeitig langsamer werden (rückwärts durchrechnen, zweimal für die Runde)
  for(let rep=0;rep<2;rep++)for(let q=N-1;q>=0;q--){const j=(q+1)%N;v[q]=Math.min(v[q],Math.sqrt(v[j]*v[j]+2*CURVE_DEC*ds));}
  RVMAX=v;}
function curveLimit(d){if(!RVMAX)return 99;const f=(((d%L)+L)%L)/ds,i=Math.floor(f)%N;return Math.min(RVMAX[i],RVMAX[(i+1)%N]);}
function gradeAt(d){const r=roadAt(d);if(!S.smooth)return r.grade;
  const dd=((d%L)+L)%L,f=dd/ds,i=Math.floor(f)%N,j=(i+1)%N,t=f-Math.floor(f),gs=RGS[i]+(RGS[j]-RGS[i])*t;
  return r.grade+(gs-r.grade)*S.smooth;}
function nearestRoad(x,z,maxR){
  const ix=Math.floor(x/CELL),iz=Math.floor(z/CELL),rr=Math.ceil(maxR/CELL);let best=maxR*maxR,bi=-1;
  for(let dx=-rr;dx<=rr;dx++)for(let dz=-rr;dz<=rr;dz++){const arr=HASH.get(hkey(ix+dx,iz+dz));if(!arr)continue;
    for(const i of arr){const ex=RX[i]-x,ez=RZ[i]-z,d2=ex*ex+ez*ez;if(d2<best){best=d2;bi=i;}}}
  return bi<0?null:{d:Math.sqrt(best),h:RH[bi],i:bi};
}
function blendRoad(h,nr){if(!nr)return h;const rh=nr.h-0.35,t=sstep((nr.d-8)/55);return rh+(h-rh)*t;}
function finalHeight(x,z){return blendRoad(rawHeight(x,z),nearestRoad(x,z,70));}
function roadAt(d){
  d=((d%L)+L)%L;const f=d/ds,i=Math.floor(f)%N,j=(i+1)%N,t=f-Math.floor(f);
  return {x:RX[i]+(RX[j]-RX[i])*t,z:RZ[i]+(RZ[j]-RZ[i])*t,h:RH[i]+(RH[j]-RH[i])*t,grade:RG[i]+(RG[j]-RG[i])*t,
    tx:RTX[i]+(RTX[j]-RTX[i])*t,tz:RTZ[i]+(RTZ[j]-RTZ[i])*t};
}
function lateralPoint(i,off){return [RX[i]-RTZ[i]*off,RZ[i]+RTX[i]*off];}

/* ================= Three.js Grundgerüst ================= */
const HORIZON=new THREE.Color(0xd3e5f1),SKYTOP=new THREE.Color(0x3a7fd0);
const SUN_DIR=new THREE.Vector3(0.55,0.62,0.32).normalize();
const FOG_DENS=(()=>{try{const o=JSON.parse(localStorage.getItem('kalea')||'{}');const q=(o.quality&&!(IS_MOBILE&&!o.qualitySetOnMobile))?o.quality:(IS_MOBILE?'low':'high');return q==='low'?0.00030:0.00021;}catch(e){return 0.00021;}})();
let renderer,scene,camera,sun,hemi,sky,water,player,BOTS=[],smoke=[],boats=[],lavaMat,lavaLight,clouds=[];
const camPos=new THREE.Vector3(),camLook=new THREE.Vector3(),UP=new THREE.Vector3(0,1,0);
const anisotropy=()=>renderer.capabilities.getMaxAnisotropy();
function initScene(){
  renderer=new THREE.WebGLRenderer({canvas:$('c'),antialias:!S.toon&&S.quality!=='low',powerPreference:'high-performance'});
  renderer.setSize(innerWidth,innerHeight);
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
  scene=new THREE.Scene();scene.fog=new THREE.FogExp2(HORIZON.getHex(),FOG_DENS);scene.background=HORIZON.clone();
  camera=new THREE.PerspectiveCamera(60,innerWidth/innerHeight,0.3,20000);
  hemi=new THREE.HemisphereLight(0xcfe6ff,0x6a7d48,0.62);scene.add(hemi);
  scene.add(new THREE.AmbientLight(0xffffff,0.08));
  sun=new THREE.DirectionalLight(0xfff0d8,1.08);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
  const sc=sun.shadow.camera;sc.left=-75;sc.right=75;sc.top=75;sc.bottom=-75;sc.near=20;sc.far=1000;
  sun.shadow.bias=-0.0005;sun.shadow.normalBias=0.04;scene.add(sun,sun.target);
  addEventListener('resize',()=>{renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();});
  applyQuality();
}
const PERF={scale:1,t0:0,frames:0,fps:60,lastF:0,sf:0,slow:0,hint:false};
/* ---- Tageszeit und Wetter ----
   Nur Licht, Himmel, Nebel, Wolkenfarbe und Regen – keine neue Geometrie, kostet also kaum Leistung.
   Sonne: Höhe el (Bogenmaß) und Richtung (x = Ost, z = Süd); „Wie draußen“ wählt nach der Uhrzeit. */
const TOD={morgen:{n:'Morgen',el:0.3,h:[0.92,0.38],sun:0xffd8b0,si:0.9,sky:0x6c9fdc,hor:0xf2dccb,hs:0xe2e4ff,hg:0x66684c,hi:0.56},
  mittag:{n:'Mittag',el:0.72,h:[0.86,0.5],sun:0xfff0d8,si:1.08,sky:0x3a7fd0,hor:0xd3e5f1,hs:0xcfe6ff,hg:0x6a7d48,hi:0.62},
  abend:{n:'Abendsonne',el:0.14,h:[-0.88,0.47],sun:0xffa865,si:0.95,sky:0x4c64ad,hor:0xf7b88c,hs:0xffd3bd,hg:0x584a40,hi:0.5}};
const WX={sonnig:{n:'Sonnig',fog:1,mix:0,dim:1,cl:0xffffff,ce:0x8aa6c8},wolkig:{n:'Bewölkt',fog:2,mix:0.5,dim:0.62,cl:0xe3e6ea,ce:0x77808c},
  nebel:{n:'Dunst & Nebel',fog:17,mix:0.93,noCl:true,dim:0.45,cl:0xe8eaec,ce:0x8e969f},regen:{n:'Regen',fog:7,mix:0.72,dim:0.42,cl:0xb9c0c8,ce:0x5a6470,rain:true}};
// Zufall „in Maßen“: meist freundlich, ab und zu Wolken, selten Regen oder Dunst (nur morgens). Während der Fahrt wechselt
// das Wetter höchstens alle 12–25 min und blendet 90 s lang über; Regen hält nur ein paar Minuten.
const WXZ={cur:'sonnig',from:'sonnig',f:1,next:0,tod:'mittag',t:0};
function wxPick(w){let r=Math.random()*Object.values(w).reduce((a,b)=>a+b,0);for(const k in w){r-=w[k];if(r<=0)return k;}return Object.keys(w)[0];}
function wxRandomize(){WXZ.tod=wxPick({morgen:3,mittag:4.5,abend:2.5});WXZ.cur=WXZ.from=wxPick(WXZ.tod==='morgen'?{sonnig:4.5,wolkig:3,nebel:1.5,regen:1}:{sonnig:5,wolkig:3.5,regen:1.2});
  WXZ.f=1;WXZ.next=rnd(12,25)*60;applyWeather();}
function stepWeather(dt){if(S.wx!=='zufall')return;
  if(WXZ.f<1){WXZ.f=Math.min(1,WXZ.f+dt/90);WXZ.t+=dt;if(WXZ.t>0.3||WXZ.f>=1){WXZ.t=0;applyWeather();}return;}
  if(!S.riding||S.paused||(WXZ.next-=dt)>0)return;
  const nx=wxPick({sonnig:{wolkig:1},wolkig:{sonnig:2,regen:0.8,nebel:WXZ.tod==='morgen'?0.4:0},regen:{wolkig:1},nebel:{wolkig:1,sonnig:1}}[WXZ.cur]);
  WXZ.from=WXZ.cur;WXZ.cur=nx;WXZ.f=0;WXZ.next=(nx==='regen'?rnd(4,9):rnd(12,25))*60;
  if(nx==='regen')toast('🌧️ Es zieht zu – gleich regnet es.');else if(WXZ.from==='regen')toast('🌤️ Der Regen hört auf.');}
function curWx(){if(S.wx!=='zufall')return WX[S.wx]||WX.sonnig;const a=WX[WXZ.from],b=WX[WXZ.cur],f=WXZ.f;if(f>=1)return b;
  const L=(x,y)=>x+(y-x)*f,C=(x,y)=>new THREE.Color(x).lerp(new THREE.Color(y),f).getHex();
  return {fog:a.fog*Math.pow(b.fog/a.fog,f),mix:L(a.mix,b.mix),dim:L(a.dim,b.dim),cl:C(a.cl,b.cl),ce:C(a.ce,b.ce),noCl:f<0.5?a.noCl:b.noCl,rain:L(a.rain?1:0,b.rain?1:0)};}
wxRandomize();
function curTod(){if(S.tod==='zufall')return WXZ.tod;if(S.tod!=='auto')return TOD[S.tod]?S.tod:'mittag';const h=new Date().getHours()+new Date().getMinutes()/60;return h<10?'morgen':h<17.5?'mittag':'abend';}
function applyWeather(){if(!scene||!sky)return;const P=TOD[curTod()],W=curWx(),gray=new THREE.Color(0xaab3bd),grayH=new THREE.Color(0xc9cfd5);
  SUN_DIR.set(Math.cos(P.el)*P.h[0],Math.sin(P.el),Math.cos(P.el)*P.h[1]).normalize();
  SKYTOP.set(P.sky).lerp(gray,W.mix);HORIZON.set(P.hor).lerp(grayH,W.mix*0.85);
  scene.fog.color.copy(HORIZON);scene.background.copy(HORIZON);
  sun.color.set(P.sun);sun.intensity=P.si*W.dim;hemi.color.set(P.hs).lerp(grayH,W.mix*0.6);hemi.groundColor.set(P.hg);hemi.intensity=P.hi*(1+W.mix*0.35);
  {const L=typeof LOOKS!=='undefined'?curLook():null,lt=L&&L.light;if(lt){sun.intensity*=lt.sun;hemi.intensity*=lt.hemi;
    if(lt.warm){sun.color.lerp(_lkC.set(0xffc27a),lt.warm*(1-W.mix));hemi.groundColor.lerp(_lkC.set(0x8a6a3c),lt.warm*1.5);}
    if(lt.cool){hemi.color.lerp(_lkC.set(0xb8d4ff),lt.cool*3);}}
    if(sky&&sky.material.uniforms.glow)sky.material.uniforms.glow.value=L?L.glow*(1-W.mix*0.7):1;}
  if(water&&water.material.uniforms&&water.material.uniforms.skyCol)water.material.uniforms.skyCol.value.set(0xa7cfec).lerp(HORIZON,0.5);
  for(const c of clouds){c.visible=!W.noCl;const m=c.material;if(m&&m.color){m.color.set(W.cl);if(m.emissive)m.emissive.set(W.ce);}}
  NIGHT.value=(curTod()==='abend'?0.45:curTod()==='morgen'?0.15:0)+W.mix*0.15; // Fensterlicht
  applyFog();setRain(SEAS.snow?Math.max(+W.rain||0,W.mix>0.4?0.45:0):+W.rain||0);} // im Schnee-Winter: Schneefall statt Regen
// Regen: kurze Striche in einem Kasten um die Kamera (wandert mit), ~1000–2400 Linien
const RAIN={obj:null,n:0,p:null};
function setRain(on){if(on<0.03){if(RAIN.obj)RAIN.obj.visible=false;return;} // on: Stärke 0…1
  if(!RAIN.obj){const n=S.quality==='low'?1000:S.quality==='medium'?1600:2400,p=new Float32Array(n*3),g=new THREE.BufferGeometry(),v=new Float32Array(n*6);
    for(let i=0;i<n;i++){p[i*3]=rnd(-30,30);p[i*3+1]=rnd(-6,24);p[i*3+2]=rnd(-30,30);}
    g.setAttribute('position',new THREE.BufferAttribute(v,3));RAIN.obj=new THREE.LineSegments(g,new THREE.LineBasicMaterial({color:0xeef3f8,transparent:true,opacity:0.75,depthWrite:false,fog:false}));RAIN.snow=!!SEAS.snow;
    RAIN.obj.frustumCulled=false;RAIN.n=n;RAIN.p=p;scene.add(RAIN.obj);}
  RAIN.obj.visible=true;RAIN.obj.material.opacity=0.75*Math.min(1,on);}
function stepRain(dt){const R=RAIN.obj;if(!R||!R.visible)return;const p=RAIN.p,v=R.geometry.attributes.position.array,c=camera.position;
  R.position.set(Math.floor(c.x),Math.floor(c.y),Math.floor(c.z));const ox=c.x-R.position.x,oz=c.z-R.position.z;
  const sn=RAIN.snow,vy=sn?1.4:14,len=sn?0.07:1.1,t=performance.now()/1000; // Schnee: langsam, kurze Flocken, die taumeln
  for(let i=0;i<RAIN.n;i++){let y=p[i*3+1]-vy*dt;if(y<-6)y+=30;p[i*3+1]=y;const x=p[i*3]+(sn?0.5*Math.sin(t*0.9+i)+0.4:0.9)*dt;p[i*3]=x>30?x-60:x<-30?x+60:x;
    const k=i*6,X=p[i*3]+ox,Z=p[i*3+2]+oz;v[k]=X;v[k+1]=y;v[k+2]=Z;v[k+3]=X+(sn?0.05:0.06);v[k+4]=y+len;v[k+5]=Z;}
  R.geometry.attributes.position.needsUpdate=true;}
function basePR(){const q=S.quality,mx=Math.sqrt(3.7e6/Math.max(1,innerWidth*innerHeight));return Math.max(0.5,Math.min(devicePixelRatio,q==='high'?2:q==='medium'?1.25:1,q==='high'?mx:mx*0.8));}
function applyFog(){if(!scene.fog)return;HAZE.value=sat((curWx().fog-1)/6)*0.8;scene.fog.density=(S.quality==='low'?0.00030:0.00021)*curWx().fog;if(water&&water.material.uniforms&&water.material.uniforms.fogDensity)water.material.uniforms.fogDensity.value=scene.fog.density;}
function applyQuality(){
  const q=S.quality,hi=q==='high';
  PERF.scale=q==='low'?0.85:1;renderer.setPixelRatio(basePR()*PERF.scale);renderer.setSize(innerWidth,innerHeight);
  {const ms=hi?2048:1024;if(sun.shadow.mapSize.x!==ms){sun.shadow.mapSize.set(ms,ms);if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null;}}}
  sun.castShadow=hi;applyFog();GRASS_R=hi?420:q==='medium'?220:140;CULL_R=hi?7500:q==='medium'?5000:3200;LOD_R=hi?1100:q==='medium'?800:550;
  applyLook();
}
// Auflösung automatisch anpassen, damit es flüssig bleibt (wichtig auf iPad/Tablet)
function perfTick(now){PERF.frames++;if(!PERF.t0){PERF.t0=now;return;}const el=now-PERF.t0;if(el<2000)return;
  PERF.fps=PERF.frames*1000/el;PERF.frames=0;PERF.t0=now;const f=$('vFps');if(f)f.textContent=`Aktuell ${Math.round(PERF.fps)} FPS · Auflösung ${Math.round(PERF.scale*100)} % · Wechsel lädt neu`;
  if(!S.started||S.paused)return;const min=S.quality==='high'?0.7:0.5;let ns=PERF.scale;
  // läuft es trotz kleinerer Auflösung längere Zeit ruckelig, einmal pro Sitzung eine niedrigere Grafikstufe vorschlagen
  if(PERF.fps<Math.min(28,(S.fps||60)*0.75)&&PERF.scale<=min+0.01)PERF.slow+=el/1000;else PERF.slow=Math.max(0,PERF.slow-el/2000);
  if(PERF.slow>30&&!PERF.hint&&S.quality!=='low'){PERF.hint=true;toast(S.quality==='high'?'🐢 Das Bild ruckelt – im Menü unter „🎨 Grafik & Welt“ „Mittel“ wählen, dann läuft es deutlich flüssiger':'🐢 Das Bild ruckelt – im Menü unter „🎨 Grafik & Welt“ „Tablet / iPad“ wählen, dann läuft es deutlich flüssiger');}
  if(PERF.fps<42&&ns>min)ns=Math.max(min,ns-0.1);else if(PERF.fps>56&&ns<1)ns=Math.min(1,ns+0.05);
  if(ns!==PERF.scale){PERF.scale=ns;renderer.setPixelRatio(basePR()*ns);renderer.setSize(innerWidth,innerHeight);}}
// Weit entfernte Kacheln (Häuser, Bäume) ausblenden
let CULL_R=1e9,LOD_R=1100;const CULLS=[];
function updateCull(){WIND.cam.value.copy(camera.position);WIND.lod.value=LOD_R;WIND.far.value=CULL_R;if(CULL_R>1e8)return;const cx=camera.position.x,cz=camera.position.z;
  for(const m of CULLS){const d=Math.hypot(m.position.x-cx,m.position.z-cz),l=m.userData.lod;
  // Bäume: Kachel zeigen, solange ein Teil im Bereich liegt (welcher Baum nah/fern gezeichnet wird, entscheidet der Shader)
  if(l==='h2'){m.visible=d-m.userData.r<LOD_R;continue;}if(l==='l2'){m.visible=d+m.userData.r>=LOD_R&&d-m.userData.r<CULL_R;continue;}
  m.visible=(!m.userData.life||S.life)&&d<CULL_R&&(l==='hi'?d<LOD_R:l==='lo'?d>=LOD_R:true);}}
let GRASS_R=420;
function updateGrass(){const cx=camera.position.x,cz=camera.position.z;
  for(const m of GRASS_CHUNKS)m.visible=Math.hypot(m.userData.cx-cx,m.userData.cz-cz)<GRASS_R;}

/* ---- Hilfen: Geometrie zusammenführen ---- */
function tr(geo,p=[0,0,0],r=[0,0,0],s=[1,1,1]){
  const m=new THREE.Matrix4().compose(new THREE.Vector3(...p),new THREE.Quaternion().setFromEuler(new THREE.Euler(r[0],r[1],r[2],'YXZ')),new THREE.Vector3(...s));
  const g=geo.index?geo.toNonIndexed():geo.clone();g.applyMatrix4(m);return g;}
function tube(a,b,r,seg=6){const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),d=B.clone().sub(A),len=d.length();
  const g=new THREE.CylinderGeometry(r,r,len,seg).toNonIndexed();
  g.applyMatrix4(new THREE.Matrix4().compose(A.clone().add(B).multiplyScalar(0.5),new THREE.Quaternion().setFromUnitVectors(UP,d.normalize()),new THREE.Vector3(1,1,1)));return g;}
function merge(parts){let n=0,lf=false;for(const q of parts){n+=q[0].attributes.position.count;if(q[3]!==undefined)lf=true;}
  const P=new Float32Array(n*3),Nn=new Float32Array(n*3),C=new Float32Array(n*3),LF=lf?new Float32Array(n):null,c=new THREE.Color();let o=0;
  // dritter Wert j: jede Dreiecksfläche bekommt eine leicht andere Helligkeit (Laub wirkt dichter und lebendiger)
  // vierter Wert leaf: Holz/Laub/feste Farbe für das Laub-Material (folMat)
  for(const [g,hex,j,leaf] of parts){c.set(hex);const cnt=g.attributes.position.count;P.set(g.attributes.position.array,o*3);Nn.set(g.attributes.normal.array,o*3);if(LF)LF.fill(leaf||0,o,o+cnt);
    for(let i=0;i<cnt;i++){const f=j?1+(((Math.floor(i/3)+o)*2654435761>>>0)%1000/1000-0.5)*j:1;C[(o+i)*3]=c.r*f;C[(o+i)*3+1]=c.g*f;C[(o+i)*3+2]=c.b*f;}o+=cnt;}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setAttribute('normal',new THREE.BufferAttribute(Nn,3));g.setAttribute('color',new THREE.BufferAttribute(C,3));
  if(LF)g.setAttribute('leaf',new THREE.BufferAttribute(LF,1));g.computeBoundingSphere();return g;}
function canvasTex(w,h,draw,repeat){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);
  const t=new THREE.CanvasTexture(c);if(repeat){t.wrapS=t.wrapT=THREE.RepeatWrapping;}t.anisotropy=anisotropy();return t;}
function softTex(){return canvasTex(128,128,(x,w,h)=>{const g=x.createRadialGradient(64,64,0,64,64,64);
  g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(0.45,'rgba(255,255,255,.55)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,w,h);});}

/* ---- Texturen (alle im Browser gezeichnet, nahtlos kachelbar) ---- */
// zeichnet ein Element so oft versetzt, dass es über den Rand hinweg nahtlos weiterläuft
function wrapDraw(w,h,cx,cy,m,fn){for(const ox of [0,-w,w])for(const oy of [0,-h,h]){if(ox&&(cx+ox<-m||cx+ox>w+m))continue;if(oy&&(cy+oy<-m||cy+oy>h+m))continue;fn(cx+ox,cy+oy);}}
// Wiese: Halme, Flecken, ein paar Blüten – fast farblos, die Farbe kommt aus den Eckpunkten des Geländes
function grassDetailTex(){return canvasTex(512,512,(x,w,h)=>{x.fillStyle='rgb(236,238,230)';x.fillRect(0,0,w,h);
  for(let k=0;k<80;k++){const cx=Math.random()*w,cy=Math.random()*h,r=14+Math.random()*55,v=Math.random()<0.55?196:255;
    wrapDraw(w,h,cx,cy,r,(X,Y)=>{const g=x.createRadialGradient(X,Y,0,X,Y,r);g.addColorStop(0,`rgba(${v},${v+3},${v-16},0.32)`);g.addColorStop(1,`rgba(${v},${v},${v},0)`);x.fillStyle=g;x.fillRect(X-r,Y-r,2*r,2*r);});}
  x.lineCap='round';
  for(let k=0;k<15000;k++){const cx=Math.random()*w,cy=Math.random()*h,a=-Math.PI/2+(Math.random()-0.5)*1.3,l=3+Math.random()*7,v=165+Math.random()*90|0,yg=(Math.random()*18-6)|0;
    x.strokeStyle=`rgb(${v-6},${Math.min(255,v+yg)},${Math.max(0,v-24)})`;x.lineWidth=0.7+Math.random()*0.9;
    wrapDraw(w,h,cx,cy,10,(X,Y)=>{x.beginPath();x.moveTo(X,Y);x.lineTo(X+Math.cos(a)*l,Y+Math.sin(a)*l);x.stroke();});}
  for(let k=0;k<240;k++){const cx=Math.random()*w,cy=Math.random()*h;x.fillStyle=Math.random()<0.6?'rgba(255,255,252,.9)':'rgba(255,238,130,.9)';wrapDraw(w,h,cx,cy,2,(X,Y)=>x.fillRect(X,Y,2,2));}},true);}
// Gelände: dieselbe Textur zusätzlich grob (≈ 7× größer) darüberlegen – so sieht man keine Kachel-Wiederholung
function detailBlend(mat){mat.userData.det=true;mat.customProgramCacheKey=()=>'det2';
  mat.onBeforeCompile=sh=>{sh.fragmentShader=sh.fragmentShader.replace('#include <map_fragment>',
    '#ifdef USE_MAP\n vec4 texelColor=texture2D(map,vUv);vec4 tc2=texture2D(map,vUv*0.143+vec2(0.37,0.11));\n texelColor=mapTexelToLinear(texelColor*mix(vec4(1.0),tc2*1.18,0.55));diffuseColor*=texelColor;\n#endif');};return mat;}
// Asphalt mit Splitt, Flickstellen, Rissen, Fahrspuren, Rinne und abgefahrener Markierung
function asphaltTex(w,h,o){return canvasTex(w,h,(x)=>{const im=x.createImageData(w,h),D=im.data;
  for(let i=0;i<w*h;i++){const r=Math.random(),v=r<0.12?62+r*300:r>0.93?120+(r-0.93)*600:80+(r-0.12)*18;D[i*4]=v;D[i*4+1]=v;D[i*4+2]=v+3;D[i*4+3]=255;}x.putImageData(im,0,0);
  for(let k=0;k<w*h/600;k++){const v=150+Math.random()*60|0;x.fillStyle=`rgba(${v},${v-4},${v-10},.8)`;x.fillRect(Math.random()*w,Math.random()*h,1.5,1.5);}
  for(let k=0;k<h/70;k++){const pw=w*(0.12+Math.random()*0.3),ph=h*(0.006+Math.random()*0.025),px=w*0.08+Math.random()*(w*0.84-pw),py=Math.random()*h;
    x.fillStyle=Math.random()<0.5?'rgba(28,28,32,.08)':'rgba(140,140,146,.06)';wrapDraw(w,h,px,py,ph,(X,Y)=>x.fillRect(X,Y,pw,ph));}
  x.strokeStyle='rgba(22,22,25,.32)';for(let k=0;k<h/220;k++){let cx=w*(0.1+Math.random()*0.8),cy=Math.random()*h;x.lineWidth=0.6+Math.random()*0.6;x.beginPath();x.moveTo(cx,cy);
    for(let q=0;q<10;q++){cx+=(Math.random()-0.5)*w*0.05;cy+=Math.random()*h*0.01;x.lineTo(cx,cy);}x.stroke();}
  // Flicken (dunkler, mit heller Kante), mit Bitumen vergossene Risse, Ölflecken in der Spurmitte
  for(let k=0;k<h/380;k++){const pw=w*(0.1+Math.random()*0.25),ph=h*(0.01+Math.random()*0.03),px=w*0.1+Math.random()*(w*0.8-pw),py=Math.random()*h;
    wrapDraw(w,h,px,py,ph,(X,Y)=>{x.fillStyle='rgba(26,26,30,.2)';x.fillRect(X,Y,pw,ph);x.strokeStyle='rgba(150,150,155,.12)';x.lineWidth=1.5;x.strokeRect(X,Y,pw,ph);});}
  x.strokeStyle='rgba(14,14,17,.42)';for(let k=0;k<h/300;k++){let cx=w*(0.12+Math.random()*0.76),cy=Math.random()*h;x.lineWidth=1.6+Math.random()*1.6;x.beginPath();x.moveTo(cx,cy);
    for(let q=0;q<14;q++){cx+=(Math.random()-0.5)*w*0.035;cy+=Math.random()*h*0.006;x.lineTo(cx,cy);}x.stroke();}
  for(let k=0;k<h/260;k++){const c=Math.random()<0.5?0.27:0.73,cx=w*c+(Math.random()-0.5)*w*0.03,cy=Math.random()*h,r=w*(0.01+Math.random()*0.02);
    const g=x.createRadialGradient(cx,cy,0,cx,cy,r);g.addColorStop(0,'rgba(18,18,22,.16)');g.addColorStop(1,'rgba(18,18,22,0)');x.fillStyle=g;x.fillRect(cx-r,cy-r*3,2*r,6*r);}
  for(const c of [0.27,0.73]){const g=x.createLinearGradient(w*(c-0.07),0,w*(c+0.07),0);g.addColorStop(0,'rgba(30,30,34,0)');g.addColorStop(0.5,'rgba(30,30,34,.22)');g.addColorStop(1,'rgba(30,30,34,0)');x.fillStyle=g;x.fillRect(w*(c-0.07),0,w*0.14,h);}
  const gut=o.gutter||0.035;x.fillStyle='#a19d96';x.fillRect(0,0,w*gut,h);x.fillRect(w*(1-gut),0,w*gut,h);
  for(let k=0;k<h/3;k++){const v=130+Math.random()*60|0;x.fillStyle=`rgb(${v},${v-3},${v-8})`;x.fillRect(Math.random()<0.5?Math.random()*w*gut:w*(1-gut)+Math.random()*w*gut,Math.random()*h,2,2);}
  x.fillStyle='rgba(60,58,55,.6)';for(let y=0;y<h;y+=h/36){x.fillRect(0,y,w*gut,1.2);x.fillRect(w*(1-gut),y,w*gut,1.2);}
  x.fillStyle='#ecebe4';if(o.edge){x.fillRect(w*o.edge,0,w*0.028,h);x.fillRect(w*(1-o.edge-0.028),0,w*0.028,h);}
  if(o.center)x.fillRect(w*0.488,0,w*0.024,h/3);
  for(let k=0;k<h*2;k++){x.fillStyle='rgba(87,89,93,.55)';const lx=o.edge&&Math.random()<0.66?(Math.random()<0.5?w*o.edge:w*(1-o.edge-0.028)):w*0.488;x.fillRect(lx+Math.random()*w*0.028,Math.random()*h,1.4,1.4);}},true);}
// Fassade für echte Häuser: eine Fensterachse × ein Stockwerk, Putz mit Wetterspuren, Rahmen, Sims, Sturz
function winTile(){const t=canvasTex(128,128,(x,w,h)=>{x.fillStyle='#ffffff';x.fillRect(0,0,w,h);
    for(let k=0;k<1400;k++){const v=228+Math.random()*27|0;x.fillStyle=`rgb(${v},${v},${v-4})`;x.fillRect(Math.random()*w,Math.random()*h,2,2);}
    const g0=x.createLinearGradient(0,h*0.78,0,h);g0.addColorStop(0,'rgba(120,115,105,0)');g0.addColorStop(1,'rgba(120,115,105,.18)');x.fillStyle=g0;x.fillRect(0,h*0.78,w,h*0.22);
    x.fillStyle='rgba(0,0,0,.07)';x.fillRect(0,0,w,3);
    const wx=34,wy=20,ww=60,wh=74;x.fillStyle='rgba(0,0,0,.16)';x.fillRect(wx-6,wy-9,ww+12,6); // Sturz
    x.fillStyle='#e6e2d8';x.fillRect(wx-5,wy-4,ww+10,wh+8);
    const gl=x.createLinearGradient(0,wy,0,wy+wh);gl.addColorStop(0,'#2f3f50');gl.addColorStop(0.55,'#4f6880');gl.addColorStop(1,'#7f98ad');x.fillStyle=gl;x.fillRect(wx,wy,ww,wh);
    x.fillStyle='rgba(255,255,255,.22)';x.beginPath();x.moveTo(wx+8,wy);x.lineTo(wx+26,wy);x.lineTo(wx+6,wy+wh);x.lineTo(wx,wy+wh);x.lineTo(wx,wy+18);x.fill();
    x.fillStyle='#e6e2d8';x.fillRect(wx+ww/2-2,wy,4,wh);x.fillRect(wx,wy+wh*0.36,ww,3.5);
    x.fillStyle='#d4d0c6';x.fillRect(wx-8,wy+wh+4,ww+16,6);x.fillStyle='rgba(0,0,0,.18)';x.fillRect(wx-8,wy+wh+10,ww+16,3); // Sims mit Schatten
    const g1=x.createLinearGradient(0,wy+wh+13,0,h);g1.addColorStop(0,'rgba(90,85,75,.12)');g1.addColorStop(1,'rgba(90,85,75,0)');x.fillStyle=g1;x.fillRect(wx-4,wy+wh+13,ww+8,h-(wy+wh+13));},true);
  t.wrapS=t.wrapT=THREE.RepeatWrapping;return t;}
// Fassaden-Atlas für echte Häuser: 4 × 2 Kacheln à eine Fensterachse (3,4 m) × ein Stockwerk (3,1 m).
// Stile: 0 Altbau, 1 mit Fensterläden, 2 Fachwerk, 3 Nachkriegsbau, 4 Wohnblock mit Balkon, 5 Büro (Fensterband), 6 Halle, 7 Laden (Erdgeschoss).
// Im Alphakanal steht, wo Glas ist (abends leuchten dort einzelne Fenster).
const FST={alt:0,laeden:1,fach:2,nach:3,block:4,buero:5,halle:6,laden:7};
function facadeAtlas(){const T=256,c=document.createElement('canvas'),m=document.createElement('canvas');c.width=m.width=T*4;c.height=m.height=T*2;
  const x=c.getContext('2d'),k=m.getContext('2d');k.fillStyle='#000';k.fillRect(0,0,T*4,T*2);
  const glass=(X,Y,w,h)=>{const g=x.createLinearGradient(0,Y,0,Y+h);g.addColorStop(0,'#2f3f50');g.addColorStop(0.55,'#4f6880');g.addColorStop(1,'#7f98ad');x.fillStyle=g;x.fillRect(X,Y,w,h);
    x.fillStyle='rgba(255,255,255,.2)';x.beginPath();x.moveTo(X+w*0.12,Y);x.lineTo(X+w*0.38,Y);x.lineTo(X+w*0.1,Y+h);x.lineTo(X,Y+h);x.lineTo(X,Y+h*0.25);x.fill();k.fillStyle='#fff';k.fillRect(X,Y,w,h);};
  const plaster=(X,Y,base,n)=>{x.fillStyle=base;x.fillRect(X,Y,T,T);for(let i=0;i<n;i++){const v=226+Math.random()*29|0;x.fillStyle=`rgb(${v},${v},${v-4})`;x.fillRect(X+Math.random()*T,Y+Math.random()*T,3,3);}
    const g=x.createLinearGradient(0,Y+T*0.8,0,Y+T);g.addColorStop(0,'rgba(120,115,105,0)');g.addColorStop(1,'rgba(120,115,105,.16)');x.fillStyle=g;x.fillRect(X,Y+T*0.8,T,T*0.2);};
  const cell=(s,fn)=>{const X=(s%4)*T,Y=(1-Math.floor(s/4))*T;x.save();x.beginPath();x.rect(X,Y,T,T);x.clip();fn(X,Y);x.restore();};
  // 0 Altbau: Rahmen, Sturz, Sims, Fensterkreuz
  cell(0,(X,Y)=>{plaster(X,Y,'#ffffff',2600);const wx=X+68,wy=Y+40,ww=120,wh=148;x.fillStyle='rgba(0,0,0,.15)';x.fillRect(wx-12,wy-18,ww+24,12);
    x.fillStyle='#e6e2d8';x.fillRect(wx-10,wy-8,ww+20,wh+16);glass(wx,wy,ww,wh);x.fillStyle='#e6e2d8';x.fillRect(wx+ww/2-4,wy,8,wh);x.fillRect(wx,wy+wh*0.36,ww,7);
    x.fillStyle='#d4d0c6';x.fillRect(wx-16,wy+wh+8,ww+32,12);x.fillStyle='rgba(0,0,0,.18)';x.fillRect(wx-16,wy+wh+20,ww+32,6);x.fillStyle='rgba(0,0,0,.06)';x.fillRect(X,Y,T,6);});
  // 1 Fensterläden (grün), schmaleres Fenster mit Sprossen
  cell(1,(X,Y)=>{plaster(X,Y,'#ffffff',2600);const wx=X+82,wy=Y+44,ww=92,wh=140;x.fillStyle='#e9e4d8';x.fillRect(wx-8,wy-8,ww+16,wh+16);glass(wx,wy,ww,wh);
    x.fillStyle='#ece8de';x.fillRect(wx+ww/2-3,wy,6,wh);for(const f of [0.33,0.66])x.fillRect(wx,wy+wh*f,ww,5);
    for(const sx of [wx-54,wx+ww+8]){x.fillStyle='#4a6a46';x.fillRect(sx,wy-4,46,wh+8);x.fillStyle='rgba(0,0,0,.22)';for(let j=wy+6;j<wy+wh;j+=10)x.fillRect(sx+5,j,36,3);x.fillStyle='rgba(255,255,255,.12)';x.fillRect(sx,wy-4,4,wh+8);}
    x.fillStyle='#d4d0c6';x.fillRect(wx-12,wy+wh+8,ww+24,10);x.fillStyle='rgba(0,0,0,.16)';x.fillRect(wx-12,wy+wh+18,ww+24,5);});
  // 2 Fachwerk: Balken, Streben, kleines Sprossenfenster
  cell(2,(X,Y)=>{plaster(X,Y,'#fbf6ea',1800);x.fillStyle='#5a3a22';x.fillRect(X,Y,T,14);x.fillRect(X,Y+T-16,T,16);x.fillRect(X,Y,14,T);x.fillRect(X+T-14,Y,14,T);
    x.fillRect(X+64,Y,12,T);x.fillRect(X+180,Y,12,T);x.fillRect(X+64,Y+166,128,10);
    x.lineWidth=12;x.strokeStyle='#5a3a22';x.beginPath();x.moveTo(X+8,Y+T-12);x.lineTo(X+70,Y+170);x.moveTo(X+T-8,Y+T-12);x.lineTo(X+186,Y+170);x.moveTo(X+8,Y+10);x.lineTo(X+68,Y+80);x.moveTo(X+T-8,Y+10);x.lineTo(X+186,Y+80);x.stroke();
    const wx=X+86,wy=Y+44,ww=84,wh=108;glass(wx,wy,ww,wh);x.fillStyle='#efe6d2';x.fillRect(wx-6,wy-6,ww+12,6);x.fillRect(wx-6,wy+wh,ww+12,6);x.fillRect(wx-6,wy,6,wh);x.fillRect(wx+ww,wy,6,wh);
    x.fillRect(wx+ww/2-3,wy,6,wh);x.fillRect(wx,wy+wh/2-3,ww,6);x.fillStyle='rgba(0,0,0,.12)';for(let i=0;i<40;i++)x.fillRect(X+Math.random()*T,Y+Math.random()*T,8,2);});
  // 3 Nachkriegsbau: schlichtes Fenster mit Rollladenkasten
  cell(3,(X,Y)=>{plaster(X,Y,'#ffffff',2000);const wx=X+80,wy=Y+58,ww=96,wh=118;x.fillStyle='rgba(0,0,0,.1)';x.fillRect(wx-4,wy-16,ww+8,14);
    x.fillStyle='#f1efe9';x.fillRect(wx-5,wy-3,ww+10,wh+6);glass(wx,wy,ww,wh);x.fillStyle='#f1efe9';x.fillRect(wx+ww*0.6,wy,5,wh);
    x.fillStyle='#c9c7c1';x.fillRect(wx-8,wy+wh+3,ww+16,8);x.fillStyle='rgba(0,0,0,.14)';x.fillRect(wx-8,wy+wh+11,ww+16,4);});
  // 4 Wohnblock: breite Balkontür, Balkonplatte und Brüstung
  cell(4,(X,Y)=>{plaster(X,Y,'#ffffff',1600);const wx=X+44,wy=Y+30,ww=168,wh=150;x.fillStyle='#ecebe6';x.fillRect(wx-5,wy-5,ww+10,wh+10);glass(wx,wy,ww,wh);
    x.fillStyle='#ecebe6';x.fillRect(wx+ww*0.42,wy,6,wh);x.fillRect(wx+ww*0.72,wy,6,wh);
    x.fillStyle='#e4e2dc';x.fillRect(X,Y+150,T,62);x.fillStyle='rgba(0,0,0,.08)';for(let i=X+6;i<X+T;i+=16)x.fillRect(i,Y+152,3,58);
    x.fillStyle='#cfcdc6';x.fillRect(X,Y+212,T,14);x.fillStyle='rgba(0,0,0,.3)';x.fillRect(X,Y+226,T,10);});
  // 5 Büro: Fensterband mit Pfosten über die ganze Breite
  cell(5,(X,Y)=>{x.fillStyle='#f2f2ef';x.fillRect(X,Y,T,T);for(let i=0;i<900;i++){const v=225+Math.random()*30|0;x.fillStyle=`rgb(${v},${v},${v})`;x.fillRect(X+Math.random()*T,Y+Math.random()*T,3,2);}
    const g=x.createLinearGradient(0,Y+40,0,Y+190);g.addColorStop(0,'#3a5068');g.addColorStop(0.5,'#6d8aa6');g.addColorStop(1,'#a8bccc');x.fillStyle=g;x.fillRect(X,Y+40,T,150);k.fillStyle='#fff';k.fillRect(X,Y+40,T,150);
    x.fillStyle='#4a525c';x.fillRect(X,Y+40,T,6);x.fillRect(X,Y+186,T,6);for(const px of [0,126,250])x.fillRect(X+px,Y+40,6,150);
    x.fillStyle='rgba(255,255,255,.18)';x.fillRect(X+20,Y+46,30,140);x.fillStyle='rgba(0,0,0,.12)';x.fillRect(X,Y+192,T,8);});
  // 6 Halle: Trapezblech, Lichtband oben
  cell(6,(X,Y)=>{x.fillStyle='#ffffff';x.fillRect(X,Y,T,T);for(let i=0;i<T;i+=16){x.fillStyle='#e2e4e6';x.fillRect(X+i,Y,8,T);x.fillStyle='rgba(0,0,0,.08)';x.fillRect(X+i+7,Y,2,T);}
    const g=x.createLinearGradient(0,Y+24,0,Y+70);g.addColorStop(0,'#45596b');g.addColorStop(1,'#8aa2b4');x.fillStyle=g;x.fillRect(X,Y+24,T,46);k.fillStyle='#fff';k.fillRect(X,Y+24,T,46);
    x.fillStyle='#8a9096';for(const px of [0,64,128,192])x.fillRect(X+px,Y+24,5,46);x.fillRect(X,Y+70,T,5);x.fillStyle='rgba(0,0,0,.15)';x.fillRect(X,Y+T-30,T,30);});
  // 7 Laden: Schaufenster, Schildband, Sockel
  cell(7,(X,Y)=>{x.fillStyle='#ffffff';x.fillRect(X,Y,T,T);x.fillStyle='#3a3f46';x.fillRect(X,Y,T,46);x.fillStyle='#565d66';x.fillRect(X,Y+40,T,6);
    const g=x.createLinearGradient(0,Y+58,0,Y+238);g.addColorStop(0,'#7d97a8');g.addColorStop(0.6,'#a9c2cf');g.addColorStop(1,'#d8e2e6');x.fillStyle=g;x.fillRect(X+12,Y+58,T-24,180);k.fillStyle='#fff';k.fillRect(X+12,Y+58,T-24,180);
    x.fillStyle='#2e3238';x.fillRect(X+4,Y+52,10,190);x.fillRect(X+T-14,Y+52,10,190);x.fillRect(X+124,Y+58,8,180);x.fillRect(X,Y+238,T,18);
    x.fillStyle='rgba(255,255,255,.25)';x.fillRect(X+26,Y+64,22,168);x.fillStyle='rgba(255,236,200,.5)';x.fillRect(X+150,Y+150,60,50);x.fillRect(X+40,Y+170,50,40);});
  // Glas-Maske in den Alphakanal (0,5 = Glas)
  const im=x.getImageData(0,0,c.width,c.height),mk=k.getImageData(0,0,c.width,c.height).data;for(let i=0;i<mk.length;i+=4)im.data[i+3]=mk[i]>128?128:255;x.putImageData(im,0,0);
  const t=new THREE.CanvasTexture(c);t.anisotropy=anisotropy();return t;}
// Wandfarben je Fassadenstil (FST), kräftiger als früher; Dächer auch dunkel/anthrazit
const FAC_COLS=[[0xf3e9d2,0xefd9b8,0xe8d0c0,0xf4d9a8,0xd8e4ec,0xf1c9b5,0xf0c890,0xe8b8a0,0xc8dcc0,0xf6e3a8,0xe9c4c4,0xd9e6f0,0xfaf6ee],
    [0xf6f0e1,0xf2dcc8,0xf4d9a8,0xe6e0cf,0xf0c890,0xd9e2d6,0xf6e3a8,0xe8b8a0],[0xf6eedd,0xf2e6cc,0xfaf4e8,0xf4e8d4],
    [0xece6da,0xf2ede4,0xe0d8c8,0xf0e0c0,0xdde4e0,0xe8d8c8,0xf2e8d0,0xe4dccf],[0xe6e2da,0xd8d4cc,0xe8dcc4,0xd0d8e0,0xf0e8d8,0xc8d4c0,0xf0dcc0,0xd8c8c0],
    [0xc8ccd0,0xd8d8d4,0xb8c0c8,0xe0e0dc,0xd0ccc4],[0xc9ced3,0xb8c4cc,0xd9d9d6,0x9aa8b4,0xc8b8a0,0xa0b4a8,0xd8d0c0]],ROOF_COLS=[0x9c4a32,0x8a3b2a,0xa65a3c,0x7a4030,0x6e3a2e,0xb0583a,0x9c4a32,0x8a3b2a,0x3e4046,0x5a3a2e,0x7a2e24,0xb8603e,0x4a4d52];
// Fassaden-Shader: Atlas-Kachel je Wand (Attribut fst), abends leuchten einzelne Fenster (uNight)
const NIGHT={value:0};
// box: ausgedachte Häuser als Instanzen eines Einheitswürfels – UV dann aus der Instanz-Größe (Fensterachsen/Etagen in Metern),
// Stil je Instanz (fst ≥ 8: Laden im Erdgeschoss), Dachfläche grau
let FACATLAS=null;
const REFL={value:1}; // Stärke der Spiegelungen (je nach Look)
function facadeMat(box){const m=new THREE.MeshStandardMaterial({map:FACATLAS||(FACATLAS=facadeAtlas()),vertexColors:!box,roughness:0.9,side:box?THREE.FrontSide:THREE.DoubleSide});m.userData.obc=true;m.customProgramCacheKey=()=>box?'fac1b':'fac1';
  m.onBeforeCompile=sh=>{sh.uniforms.uNight=NIGHT;sh.uniforms.uRefl=REFL;sh.uniforms.uHor={value:HORIZON};sh.uniforms.uSkyT={value:SKYTOP};
    sh.vertexShader=(box?'#define FAC_BOX\n':'')+'attribute float fst;\nvarying float vFst;\nvarying float vTop;\n'+sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
  vFst=fst;vTop=0.0;
#if defined(FAC_BOX)&&defined(USE_INSTANCING)
  {vec3 sc=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));float fw=abs(normal.x)>0.5?sc.z:sc.x;
   vUv=vec2(uv.x*fw/3.4+floor(instanceMatrix[3].x*0.37+instanceMatrix[3].z*0.23),(uv.y*sc.y-0.6)/3.1);vTop=step(0.5,abs(normal.y));}
#endif`);
    sh.fragmentShader=(box?'#define FAC_BOX\n':'')+'uniform float uNight,uRefl;\nuniform vec3 uHor,uSkyT;\nvarying float vFst;\nvarying float vTop;\n'+sh.fragmentShader.replace('#include <map_fragment>',`vec3 winGlow=vec3(0.0);float winGl=0.0;float winY=0.5;
#ifdef USE_MAP
  {float fi=floor(vFst+0.5);vec2 uu=vUv;if(fi>7.5){fi-=8.0;if(uu.y<1.0){fi=7.0;uu.y=(uu.y+0.1935)/1.1935;}}
  vec2 fu=fract(uu),ce=vec2(mod(fi,4.0),floor(fi/4.0+0.01)),au=(ce+0.03+fu*0.94)/vec2(4.0,2.0);
#if __VERSION__>=300
  vec4 texelColor=textureGrad(map,au,dFdx(vUv)*vec2(0.235,0.47),dFdy(vUv)*vec2(0.235,0.47));
#else
  vec4 texelColor=texture2D(map,au);
#endif
  float gl=1.0-smoothstep(0.62,0.9,texelColor.a);texelColor=mapTexelToLinear(texelColor);
#ifdef FAC_BOX
  if(vTop>0.5){texelColor=vec4(0.62,0.6,0.57,1.0);gl=0.0;}else if(uu.y<0.3&&fi<6.5)texelColor.rgb*=0.85;
#endif
  diffuseColor.rgb*=texelColor.rgb;winGl=gl;winY=fu.y;
  float hh=fract(sin(dot(floor(vUv),vec2(12.9898,78.233)))*43758.5453);
  winGlow=vec3(1.0,0.76,0.4)*gl*step(hh,vFst>6.5?0.8:0.36)*uNight*(0.65+0.7*fract(hh*7.31));}
#endif`).replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
 totalEmissiveRadiance+=winGlow;
 if(uRefl>0.0&&winGl>0.01){float fr=pow(1.0-abs(dot(normalize(vViewPosition),normal)),2.5);vec3 rc=mix(uHor,uSkyT,smoothstep(0.1,1.0,winY));
   totalEmissiveRadiance+=rc*winGl*uRefl*(0.1+0.45*fr)*(1.0-uNight*0.7);}`);};
  return m;}
// Dachziegel (Biberschwanz-artig), 16 Reihen × 12 Spalten je Kachel
function roofTileTex(){return canvasTex(256,256,(x,w,h)=>{x.fillStyle='#d9d9d9';x.fillRect(0,0,w,h);const R=16,C=12,rh=h/R,cw=w/C;
  for(let r=0;r<R;r++)for(let c=0;c<C;c++){const v=200+Math.random()*55|0,ox=(r%2)*cw/2,X=c*cw+ox,Y=r*rh;
    for(const dx of [0,-w])if(X+dx>-cw&&X+dx<w){x.fillStyle=`rgb(${v},${v},${v})`;x.beginPath();x.moveTo(X+dx+1,Y);x.lineTo(X+dx+cw-1,Y);x.lineTo(X+dx+cw-1,Y+rh*0.7);x.quadraticCurveTo(X+dx+cw/2,Y+rh*1.08,X+dx+1,Y+rh*0.7);x.closePath();x.fill();}}
  for(let r=0;r<R;r++){x.fillStyle='rgba(0,0,0,.22)';x.fillRect(0,r*rh,w,1.5);}
  for(let k=0;k<500;k++){x.fillStyle=Math.random()<0.5?'rgba(40,50,30,.18)':'rgba(255,255,255,.12)';x.fillRect(Math.random()*w,Math.random()*h,2+Math.random()*3,1.5);}},true);}
/* ---- Himmel ---- */
function buildSky(){
  const m=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,
    uniforms:{top:{value:SKYTOP},hor:{value:HORIZON},sunDir:{value:SUN_DIR},glow:{value:1}},
    vertexShader:'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader:`uniform vec3 top,hor,sunDir;uniform float glow;varying vec3 vD;
      void main(){vec3 d=normalize(vD);float h=max(d.y,0.0);
        vec3 c=mix(hor,top,pow(h,0.55));
        float s=max(dot(d,sunDir),0.0);
        c+=(vec3(1.0,0.86,0.62)*pow(s,10.0)*0.28+vec3(1.0,0.9,0.75)*pow(s,120.0)*0.4)*glow+vec3(1.0,0.95,0.85)*pow(s,900.0)*3.0;
        c+=vec3(1.0,0.82,0.6)*pow(s,3.0)*0.1*(glow-1.0); // breiter Lichtschein um die Sonne (je nach Look)
        c=mix(c,hor*1.04,(1.0-smoothstep(0.0,0.12,h))*0.35*(glow-1.0)); // heller Dunststreifen über dem Horizont
        if(d.y<0.0)c=hor;
        gl_FragColor=vec4(c,1.0);}`});
  sky=new THREE.Mesh(new THREE.SphereGeometry(15000,40,20),m);sky.renderOrder=-10;sky.frustumCulled=false;scene.add(sky);
  if(IS_ULM){buildSkyExtrasUlm();return;}
  // ferne Inseln am Horizont
  [[9500,-4000,1900,420],[-8500,6500,2400,560],[-2000,-10500,1500,330],[7000,8500,1200,260]].forEach(([x,z,r,h],k)=>{
    const g=new THREE.SphereGeometry(1,28,10,0,Math.PI*2,0,Math.PI/2),pos=g.attributes.position;
    for(let i=0;i<pos.count;i++){const px=pos.getX(i),py=pos.getY(i),pz=pos.getZ(i),a=Math.atan2(pz,px);const n=1+0.18*Math.sin(a*3+k)+0.1*Math.sin(a*7+k*2);pos.setXYZ(i,px*r*n,py*h*(1+0.25*Math.sin(a*2+k)),pz*r*0.6*n);}
    g.computeVertexNormals();const m2=new THREE.MeshLambertMaterial({color:new THREE.Color(0x4f9a5a).lerp(HORIZON,0.45),fog:false,flatShading:true});const s2=new THREE.Mesh(g,m2);s2.position.set(x,-8,z);scene.add(s2);});
}

/* ---- Gelände ---- */
let heightTex;
function buildTerrain(){
  if(IS_ULM){buildTerrainUlm();return;}
  const SEG=S.quality==='high'?360:S.quality==='medium'?260:180,g=new THREE.PlaneGeometry(TS,TS,SEG,SEG);g.rotateX(-Math.PI/2);
  const pos=g.attributes.position,near=new Float32Array(pos.count);
  for(let i=0;i<pos.count;i++){const x=pos.getX(i),z=pos.getZ(i),nr=nearestRoad(x,z,70);pos.setY(i,blendRoad(rawHeight(x,z),nr));near[i]=nr?nr.d:99;}
  setTerr(-TS/2,-TS/2,TS/SEG,TS/SEG,SEG+1,SEG+1,pos);
  g.computeVertexNormals();
  const nor=g.attributes.normal,cols=new Float32Array(pos.count*3),c=new THREE.Color(),t=new THREE.Color();
  for(let i=0;i<pos.count;i++){const x=pos.getX(i),z=pos.getZ(i),h=pos.getY(i),ny=nor.getY(i),dv=Math.hypot(x-VOLC.x,z-VOLC.z),p=patch(x,z);
    if(h<0.7)c.setRGB(0.63,0.55,0.38);
    else{
      c.setRGB(0.36+p*0.07,0.53+p*0.08,0.22+p*0.02);t.setRGB(0.50,0.56,0.27);c.lerp(t,sstep((patch(x*1.7+300,z*1.7)-0.1)/0.5)*0.45);
      const jungle=sstep((-x-120)/520);t.setRGB(0.17,0.38+p*0.05,0.14);c.lerp(t,jungle);
      t.setRGB(0.64,0.60,0.36);c.lerp(t,sstep((p-0.35)/0.3)*0.55*(1-jungle));
      t.setRGB(0.91,0.83,0.62);c.lerp(t,1-sstep((h-3.5)/4.5));
      {const band=0.5+0.5*Math.sin(h*0.32+p*3.0);t.setRGB(0.44-band*0.12,0.37-band*0.09,0.32-band*0.08);c.lerp(t,sstep((0.88-ny)/0.12)*0.92);}
      t.setRGB(0.34,0.30,0.28);c.lerp(t,sstep((h-115)/80)*sat(1.35-dv/VOLC.r));
      t.setRGB(0.15,0.13,0.12);c.lerp(t,sstep((270-dv)/120));
      if(near[i]<12)c.lerp(t.setRGB(0.56,0.49,0.37),0.6*(1-sstep((near[i]-8)/4)));
    }
    cols[i*3]=c.r;cols[i*3+1]=c.g;cols[i*3+2]=c.b;}
  g.setAttribute('color',new THREE.BufferAttribute(cols,3));
  const detail=grassDetailTex();detail.repeat.set(TS/7,TS/7);
  const mesh=new THREE.Mesh(g,detailBlend(new THREE.MeshStandardMaterial({vertexColors:true,map:detail,roughness:1,metalness:0})));
  mesh.receiveShadow=true;scene.add(mesh);
  // Höhenkarte für das Wasser (Uferschaum, Flachwasser)
  const HS=256,data=new Uint8Array(HS*HS*4);
  for(let j=0;j<HS;j++)for(let i=0;i<HS;i++){const x=(i/(HS-1)-0.5)*TS,z=(j/(HS-1)-0.5)*TS,v=clamp((rawHeight(x,z)+40)/50,0,1)*255;const o=(j*HS+i)*4;data[o]=v;data[o+1]=v;data[o+2]=v;data[o+3]=255;}
  heightTex=new THREE.DataTexture(data,HS,HS,THREE.RGBAFormat);heightTex.magFilter=heightTex.minFilter=THREE.LinearFilter;heightTex.needsUpdate=true;
}

/* ---- Wasser ---- */
function buildWater(){
  if(IS_ULM){buildRiverUlm();return;}
  const m=new THREE.ShaderMaterial({fog:false,
    uniforms:{time:{value:0},sunDir:{value:SUN_DIR},deep:{value:new THREE.Color(0x0b4a78)},shallow:{value:new THREE.Color(0x2fb3ad)},
      skyCol:{value:new THREE.Color(0xa7cfec)},fogColor:{value:HORIZON},fogDensity:{value:FOG_DENS},hmap:{value:heightTex},hsize:{value:TS}},
    vertexShader:'varying vec3 wp;void main(){vec4 w=modelMatrix*vec4(position,1.0);wp=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader:`uniform float time,fogDensity,hsize;uniform vec3 sunDir,deep,shallow,skyCol,fogColor;uniform sampler2D hmap;varying vec3 wp;
      float H(vec2 p){float t=time;
        return sin(dot(p,vec2(0.040,0.012))+t*0.9)*0.50+sin(dot(p,vec2(-0.025,0.050))+t*1.1)*0.40
             +sin(dot(p,vec2(0.13,0.09))+t*1.7)*0.12+sin(dot(p,vec2(-0.21,0.17))+t*2.3)*0.07
             +sin(dot(p,vec2(0.50,-0.37))+t*3.1)*0.035+sin(dot(p,vec2(-0.83,-0.61))+t*4.3)*0.018;}
      void main(){
        vec2 p=wp.xz;float dist=length(cameraPosition-wp);float e=0.6;
        float fade=1.0-smoothstep(300.0,3500.0,dist);
        vec2 gr=vec2(H(p+vec2(e,0.0))-H(p-vec2(e,0.0)),H(p+vec2(0.0,e))-H(p-vec2(0.0,e)))/(2.0*e);
        vec3 n=normalize(vec3(-gr.x*fade*1.6,1.0,-gr.y*fade*1.6));
        vec3 v=normalize(cameraPosition-wp);
        float fres=pow(1.0-max(dot(n,v),0.0),4.0);
        vec2 uv=p/hsize+0.5;float th=-40.0;
        if(uv.x>0.0&&uv.x<1.0&&uv.y>0.0&&uv.y<1.0)th=texture2D(hmap,uv).r*50.0-40.0;
        float depth=max(0.3-th,0.0);
        vec3 wc=mix(shallow,deep,smoothstep(0.0,16.0,depth));
        vec3 col=mix(wc,skyCol,0.10+fres*0.75);
        vec3 r=reflect(-v,n);col+=vec3(1.0,0.95,0.85)*(pow(max(dot(r,sunDir),0.0),220.0)*1.6+pow(max(dot(r,sunDir),0.0),20.0)*0.08);
        float foam=(1.0-smoothstep(0.0,1.6,depth))*(0.55+0.45*sin(time*1.4+p.x*0.25+p.y*0.18));
        col=mix(col,vec3(0.97,0.98,1.0),clamp(foam,0.0,1.0)*0.75);
        float f=1.0-exp(-pow(fogDensity*dist,2.0));col=mix(col,fogColor,f);
        gl_FragColor=vec4(col,1.0);}`});
  water=new THREE.Mesh(new THREE.PlaneGeometry(40000,40000,1,1),m);water.rotation.x=-Math.PI/2;water.position.y=0.3;scene.add(water);
}

/* ---- Straße ---- */
function buildRoad(){
  const tex=asphaltTex(512,2048,{edge:0.06,center:true});
  tex.wrapS=THREE.ClampToEdgeWrapping;
  const W=4.6,P=[],UV=[],I=[];
  const CO=[];
  for(let k=0;k<=N;k++){const i=k%N,[lx,lz]=lateralPoint(i,-W),[rx,rz]=lateralPoint(i,W),y=RH[i]+0.25,v=k*ds/18,d=k*ds;
    // Belag wechselt alle paar hundert Meter leicht (neuer / alter Asphalt) – keine sichtbare Wiederholung
    const c=0.93+0.045*Math.sin(d*0.0071+1.3)+0.03*Math.sin(d*0.023+0.4)+0.02*Math.sin(d*0.061+2.2);
    P.push(lx,y,lz,rx,y,rz);UV.push(0,v,1,v);CO.push(c,c,c*1.01,c,c,c*1.01);
    if(k<N){const a=k*2;I.push(a,a+1,a+2,a+1,a+3,a+2);}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(UV,2));g.setAttribute('color',new THREE.Float32BufferAttribute(CO,3));g.setIndex(I);g.computeVertexNormals();
  const mesh=new THREE.Mesh(g,wetRoad(new THREE.MeshStandardMaterial({map:tex,vertexColors:true,roughness:0.88,metalness:0,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}),'road'));
  mesh.receiveShadow=true;scene.add(mesh);
  // seitliche Blenden: das Gelände liegt unter der Fahrbahn etwas tiefer (keine Hänge über dem Rand), die Blenden verdecken die Kante
  {const SP=[],SI=[];for(const sd of [-1,1]){const o=SP.length/3;for(let k=0;k<=N;k++){const i=k%N,[ax,az]=lateralPoint(i,sd*W),[bx,bz]=lateralPoint(i,sd*(W+0.35));
      SP.push(ax,RH[i]+0.24,az,bx,RH[i]-1.8,bz);if(k<N){const q=o+k*2;if(sd>0)SI.push(q,q+2,q+1,q+1,q+2,q+3);else SI.push(q,q+1,q+2,q+1,q+3,q+2);}}}
    const sg=new THREE.BufferGeometry();sg.setAttribute('position',new THREE.Float32BufferAttribute(SP,3));sg.setIndex(SI);sg.computeVertexNormals();
    const sk=new THREE.Mesh(sg,new THREE.MeshStandardMaterial({color:IS_ULM?0x8c877e:0x9a8466,roughness:1,side:THREE.DoubleSide}));sk.receiveShadow=true;scene.add(sk);}
  // Leitpfosten
  const post=merge([[tr(new THREE.BoxGeometry(0.12,1.0,0.12),[0,0.5,0]),0xf4f4f0],[tr(new THREE.BoxGeometry(0.13,0.2,0.13),[0,0.85,0]),0x222222],[tr(new THREE.BoxGeometry(0.135,0.07,0.135),[0,0.85,0]),0xff6a1a]]);
  const step=Math.round(50/ds),cnt=Math.floor(N/step)*2,pm=new THREE.InstancedMesh(post,new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.6}),cnt);
  const dm=new THREE.Object3D();let n2c=0;
  for(let i=0;i<N&&n2c<cnt;i+=step)for(const s of [-1,1]){const [x,z]=lateralPoint(i,s*6.0);if(IS_ULM&&(riverDist(x,z).d<RIVER_HW+14||ulmZone(RX[i],RZ[i]).d>0.3))continue;dm.position.set(x,groundH(x,z),z);dm.rotation.set(0,Math.atan2(RTX[i],RTZ[i]),0);dm.updateMatrix();pm.setMatrixAt(n2c++,dm.matrix);}
  pm.count=n2c;pm.castShadow=true;pm.frustumCulled=false;scene.add(pm);
}

/* ---- Vegetation & Objekte ---- */
// Bäume & Büsche gibt es zweimal: fein für die Nähe, grob (ca. ¼ der Dreiecke) für die Ferne (scatter wählt je nach Abstand)
function withLo(g,lo){g.userData.lo=lo;return g;}
/* ---- Bäume: Arten, Jahreszeit, Wind ---- */
// Jahreszeit nach Datum (oder fest im Menü): au = Herbstfärbung, bare = Anteil kahler Laubbäume, bloom = Obstblüte,
// fresh = frisches Frühlingsgrün, fruit = Äpfel am Baum, snow = Schnee
const SEAS={k:'sommer',au:0,bare:0,bloom:0,fresh:0,fruit:0,snow:0,doy:190};
function seasonCalc(){const k=S.season||'auto',d=new Date(),doy=(d-new Date(d.getFullYear(),0,1))/864e5,f=(a,b)=>clamp((doy-a)/(b-a),0,1);
  const s={k:'sommer',au:0,bare:0,bloom:0,fresh:0,fruit:0,snow:0};
  if(k==='fruehling')Object.assign(s,{k,bloom:1,fresh:1});
  else if(k==='sommer')s.fruit=0;
  else if(k==='herbst')Object.assign(s,{k,au:0.8,bare:0.08,fruit:1});
  else if(k==='winter'||k==='schnee')Object.assign(s,{k:'winter',bare:1,snow:k==='schnee'?1:0});
  // nach Datum: 1. März ≈ Tag 59, 1. Mai ≈ 120, 10. Sept. ≈ 253, 1. Nov. ≈ 304, 1. Dez. ≈ 334
  else if(doy<59||doy>=334)Object.assign(s,{k:'winter',bare:1,snow:Math.random()<0.35?1:0});
  else if(doy<140)Object.assign(s,{k:'fruehling',bare:1-f(62,105),bloom:f(92,102)*(1-f(124,134)),fresh:1-f(125,150)});
  else if(doy<253)Object.assign(s,{fruit:f(225,240)});
  else Object.assign(s,{k:'herbst',au:f(253,300),bare:f(302,334)*0.92,fruit:1-f(290,305)});
  s.doy={fruehling:110,sommer:195,herbst:290,winter:20,schnee:20}[k]||doy;
  if(!IS_ULM)Object.assign(s,{k:'sommer',au:0,bare:0,bloom:0,fresh:0,fruit:0,snow:0,doy:195}); // Vulkaninsel: immer Sommer
  Object.assign(SEAS,s);WIND.snow.value=SEAS.snow;}
// Wind für Laub und Fahnen (Zeit, Stärke, Schnee – gemeinsame Uniforms)
const WIND={t:{value:0},w:{value:0.6},snow:{value:0},cam:{value:new THREE.Vector3()},lod:{value:1100},far:{value:1e9}};
// Laub-Material: Attribut leaf 0 = Holz (Farbe je Baum aus iTrunk), 1 = Laub (Farbe je Baum aus instanceColor), 2 = feste Farbe (Äpfel, Nüsse);
// Baumkronen schwanken im Wind, im Winter liegt Schnee auf allem, was nach oben zeigt.
// lod 1 = Nah-Variante (nur Bäume näher als LOD_R), 2 = Fern-Variante (ab LOD_R bis CULL_R): entschieden je Baum auf der Grafikkarte
function folMat(lod=0){const fl=S.look==='klassisch'||lod===2;const m=new THREE.MeshStandardMaterial({vertexColors:true,flatShading:fl,roughness:0.9});m.userData.obc=true;m.customProgramCacheKey=()=>'fol3_'+lod+(fl?'f':'s');
  m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,{uT:WIND.t,uW:WIND.w,uSnow:WIND.snow,uCam:WIND.cam,uLod:WIND.lod,uFar:WIND.far});
    sh.vertexShader='#define TREE_LOD '+lod+'\nattribute float leaf;\nattribute vec3 iTrunk;\nuniform float uT,uW,uSnow,uLod,uFar;\nuniform vec3 uCam;\n'+sh.vertexShader
      .replace('#include <color_vertex>',`#include <color_vertex>
#ifdef USE_INSTANCING_COLOR
  vColor.xyz=color.xyz*(leaf>1.5?vec3(1.0):mix(iTrunk,instanceColor.xyz,leaf));
#endif
#if TREE_LOD==1
  if(leaf>0.5&&leaf<1.5)vColor.xyz*=mix(0.70,1.10,smoothstep(-0.55,0.75,normal.y))*mix(0.88,1.06,clamp((position.y-3.0)/4.5,0.0,1.0));
#endif
  vColor.xyz=mix(vColor.xyz,vec3(0.93,0.95,0.99),uSnow*smoothstep(0.3,0.75,normal.y));`)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
#ifdef USE_INSTANCING
  {vec2 ip=instanceMatrix[3].xz+modelMatrix[3].xz;float hh=max(position.y-1.5,0.0)*uW,lf=min(leaf,1.0)*uW,ph=uT*1.5+ip.x*0.045+ip.y*0.031;
   transformed.x+=hh*(0.024*sin(ph)+0.008*sin(ph*2.7+1.0))+lf*0.04*sin(uT*5.1+position.y*1.7+ip.x);
   transformed.z+=hh*0.016*sin(ph*0.83+2.0)+lf*0.035*sin(uT*4.3+position.x*1.9+ip.y);
   float dc=distance(ip,uCam.xz);
#if TREE_LOD==1
   if(dc>uLod)transformed=vec3(0.0);
#elif TREE_LOD==2
   if(dc<uLod||dc>uFar)transformed=vec3(0.0);
#endif
  }
#endif`);};
  return m;}
function gv(v){return new THREE.Color(v,v,v);}
// Laubkugel unregelmäßig ausbeulen (gleiche Punkte bekommen den gleichen Versatz → keine Risse)
function lumpy(g,amp){const p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),h=Math.sin(x*12.9898+y*78.233+z*37.719)*43758.5453,f=1+amp*((h-Math.floor(h))*2-1);p.setXYZ(i,x*f,y*f,z*f);}
  g.computeVertexNormals();return g;}
// Stamm (leaf 0, Rindenmuster über die Helligkeit je Fläche)
function trunkP(parts,r0,r1,h,seg,y0=0){parts.push([tr(new THREE.CylinderGeometry(r1,r0,h,seg,3),[0,y0+h/2,0]),gv(1),0.5,0]);}
function branchP(parts,a,b,r,lo){parts.push([tube(a,b,r,lo?3:5),gv(0.88),0.35,0]);}
// Laubbaum mit runder Krone (Linde, Ahorn, Kastanie, Buche, Eiche, Platane)
function roundGeo(lo){const parts=[];trunkP(parts,0.38,0.22,4.4,lo?4:7);
  if(!lo){branchP(parts,[0,3.3,0],[1.15,4.7,0.4],0.12);branchP(parts,[0,3.6,0],[-1.05,4.9,-0.35],0.11);}
  const ico=lo?new THREE.IcosahedronGeometry(1,0):lumpy(new THREE.IcosahedronGeometry(1,1),0.17);
  [[0,5.6,0,2.6,1],[1.3,4.9,0.5,1.9,0.86],[-1.2,5.1,-0.4,2.0,0.8],[0.2,6.6,-0.9,1.7,1.08],[-0.4,4.6,1.2,1.6,0.9],[0.9,6.3,0.9,1.45,1.04],[-1.0,6.2,0.6,1.4,1.0],[0.5,4.5,-1.3,1.5,0.84]].slice(0,lo?3:8)
    .forEach(([x,y,z,s,v],k)=>parts.push([tr(ico,[x,y,z],[k,k*0.7,0],lo?[s*1.12,s*0.95,s*1.12]:[s,s*0.85,s]),gv(v),0.32,1]));
  return lo?merge(parts):withLo(merge(parts),roundGeo(true));}
// schlanker, hoher Baum (Birke, Pappel, Erle)
function tallGeo(lo){const parts=[];trunkP(parts,0.27,0.12,7.4,lo?4:6);
  if(!lo){branchP(parts,[0,3.6,0],[0.9,4.9,0.2],0.07);branchP(parts,[0,4.8,0],[-0.8,6.0,-0.3],0.06);}
  const ico=lo?new THREE.IcosahedronGeometry(1,0):lumpy(new THREE.IcosahedronGeometry(1,1),0.17);
  (lo?[[0,4.9,0,1.75,0.9],[0.1,6.7,0,1.45,1],[0,8.3,0,1.0,1.06]]:[[0,4.3,0,1.5,0.84],[0.55,5.5,0.3,1.35,0.95],[-0.45,6.5,-0.25,1.3,0.9],[0.2,7.6,0.15,1.05,1.04],[-0.15,8.6,0.1,0.72,1.1]])
    .forEach(([x,y,z,s,v],k)=>parts.push([tr(ico,[x,y,z],[k*0.9,k*1.3,0],[s,s*1.3,s]),gv(v),0.36,1]));
  return lo?merge(parts):withLo(merge(parts),tallGeo(true));}
// Trauerweide: breite Krone, darunter viele herabhängende Zweig-Vorhänge
function weepGeo(lo){const parts=[],rg=mulberry32(9);trunkP(parts,0.5,0.3,3.5,lo?4:7);
  if(!lo)for(let k=0;k<3;k++){const a=k*2.1;branchP(parts,[0,3.1,0],[Math.cos(a)*1.7,4.9,Math.sin(a)*1.7],0.14);}
  const ico=lo?new THREE.IcosahedronGeometry(1,0):lumpy(new THREE.IcosahedronGeometry(1,1),0.17),ic0=new THREE.IcosahedronGeometry(1,0);
  [[0,5.7,0,2.5,1.05],[1.3,5.2,0.6,1.8,0.95],[-1.2,5.3,-0.7,1.8,0.9]].slice(0,lo?1:3).forEach(([x,y,z,s,v])=>parts.push([tr(ico,[x,y,z],[0,0,0],lo?[s*1.25,s*0.65,s*1.25]:[s,s*0.6,s]),gv(v),0.3,1]));
  const n=lo?7:17;
  for(let k=0;k<n;k++){const a=k/n*6.283+rg()*0.3,r=2.0+rg()*0.9,y=3.2+rg()*0.7,h=1.7+rg()*0.6;
    parts.push([tr(ic0,[Math.cos(a)*r,y,Math.sin(a)*r],[0,-a,0.16],[0.55,h,0.55]),gv(0.78+rg()*0.18),0.3,1]);}
  return lo?merge(parts):withLo(merge(parts),weepGeo(true));}
// Obstbaum: kurzer Stamm, breite Krone, im Spätsommer/Herbst mit Äpfeln
function fruitGeo(lo){const parts=[];trunkP(parts,0.26,0.18,2.0,lo?4:6);
  if(!lo)for(let k=0;k<3;k++){const a=k*2.1+0.5;branchP(parts,[0,1.8,0],[Math.cos(a)*1.3,3.0,Math.sin(a)*1.3],0.1);}
  const ico=lo?new THREE.IcosahedronGeometry(1,0):lumpy(new THREE.IcosahedronGeometry(1,1),0.17);
  [[0,3.6,0,2.2,1],[1.2,3.2,0.4,1.5,0.88],[-1.1,3.3,-0.5,1.6,0.84],[0.1,4.3,-0.6,1.4,1.06]].slice(0,lo?2:4)
    .forEach(([x,y,z,s,v],k)=>parts.push([tr(ico,[x,y,z],[k,k*0.8,0],lo?[s*1.15,s*0.85,s*1.15]:[s,s*0.78,s]),gv(v),0.3,1]));
  if(!lo&&SEAS.fruit>0.3){const ap=new THREE.IcosahedronGeometry(0.15,0),rg=mulberry32(5);
    for(let k=0;k<18;k++){const a=rg()*6.283,e=rg()*1.2-0.35,R=2.2;parts.push([tr(ap,[Math.cos(a)*Math.cos(e)*R,3.6+Math.sin(e)*R*0.78,Math.sin(a)*Math.cos(e)*R]),k%4?0xc22e26:0xd9b232,0.15,2]);}}
  return lo?merge(parts):withLo(merge(parts),fruitGeo(true));}
// Fichte
function spruceGeo(lo){const parts=[];trunkP(parts,0.3,0.18,3,lo?4:6);
  [[2.4,3.4,2.8],[1.9,3.0,4.4],[1.35,2.6,5.9],[0.8,2.0,7.2]].forEach(([r,h,y],k)=>parts.push([tr(new THREE.ConeGeometry(r,h,lo?5:8),[0,y,0],[0,k*0.5,0]),gv(k%2?0.88:1),0.28,1]));
  return lo?merge(parts):withLo(merge(parts),spruceGeo(true));}
// Kiefer: hoher, rötlicher Stamm mit flacher Krone oben
function pineGeo(lo){const parts=[];trunkP(parts,0.3,0.17,8.4,lo?4:6);
  if(!lo){branchP(parts,[0,6.4,0],[1.3,7.7,0.3],0.1);branchP(parts,[0,7.0,0],[-1.1,8.3,-0.4],0.09);}
  const ico=lo?new THREE.IcosahedronGeometry(1,0):lumpy(new THREE.IcosahedronGeometry(1,1),0.17);
  [[0,9.0,0,2.0,1],[1.4,8.0,0.4,1.4,0.88],[-1.2,8.4,-0.5,1.35,0.92],[0.3,9.7,0.2,1.2,1.05]].slice(0,lo?2:4)
    .forEach(([x,y,z,s,v],k)=>parts.push([tr(ico,[x,y,z],[k*0.7,k,0],[s,s*0.55,s]),gv(v),0.3,1]));
  return lo?merge(parts):withLo(merge(parts),pineGeo(true));}
// kahler Laubbaum (Winter): Äste mit zwei Stufen Zweigen; aus der Ferne eine lockere graubraune Zweig-Wolke
function twigP(parts,a,b,r0,r1,seg){const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),d=B.clone().sub(A),len=d.length(),g=new THREE.CylinderGeometry(r1,r0,len,seg,1,true).toNonIndexed();
  g.applyMatrix4(new THREE.Matrix4().compose(A.clone().add(B).multiplyScalar(0.5),new THREE.Quaternion().setFromUnitVectors(UP,d.normalize()),new THREE.Vector3(1,1,1)));parts.push([g,gv(0.9),0.3,0]);}
function bareGeo(lo,tall){const parts=[],rg=mulberry32(tall?11:7);trunkP(parts,tall?0.27:0.36,tall?0.12:0.2,tall?7.2:4.6,lo?4:6);
  if(lo){const ico=new THREE.IcosahedronGeometry(1,0);
    (tall?[[0,5.0,0,1.4],[0,7.0,0,1.05]]:[[0,5.4,0,2.3],[0.8,4.7,0.3,1.5],[-0.7,5.9,-0.4,1.5]]).forEach(([x,y,z,s])=>parts.push([tr(ico,[x,y,z],[0,0,0],[s,s*(tall?1.35:0.85),s]),gv(1),0.25,1]));
    return merge(parts);}
  const dir=(a,e,L)=>[Math.cos(a)*Math.cos(e)*L,Math.sin(e)*L,Math.sin(a)*Math.cos(e)*L],add=(p,q)=>[p[0]+q[0],p[1]+q[1],p[2]+q[2]],nb=tall?8:7;
  for(let k=0;k<nb;k++){const a=k/nb*6.283+rg()*0.7,y0=tall?2.2+k*0.62:2.5+rg()*1.6,e=tall?1.05+rg()*0.25:0.55+rg()*0.4,L=tall?1.3+rg()*0.9:2.2+rg()*1.1;
    const b=add([0,y0,0],dir(a,e,L));twigP(parts,[0,y0,0],b,tall?0.07:0.11,tall?0.04:0.06,5);
    for(let j=0;j<3;j++){const a2=a+(j-1)*0.75+rg()*0.3,e2=e+0.2+rg()*0.3,L2=(tall?0.7:1.1)+rg()*0.6,c=add(b,dir(a2,e2,L2));twigP(parts,b,c,0.045,0.025,3);
      for(let m=0;m<2;m++){const a3=a2+(m?0.6:-0.6),L3=0.5+rg()*0.4;twigP(parts,c,add(c,dir(a3,e2+0.25,L3)),0.022,0.01,3);}}}
  return withLo(merge(parts),bareGeo(true,tall));}
function bushGeo(lo){const ico=lo?new THREE.IcosahedronGeometry(1,0):lumpy(new THREE.IcosahedronGeometry(1,1),0.17);
  const g=merge([[tr(ico,[0,0.6,0],[0,0,0],[1.2,0.8,1.1]),gv(1),0.3,1],[tr(ico,[0.8,0.45,0.3],[1,0,0],[0.8,0.6,0.8]),gv(0.88),0.3,1],[tr(ico,[-0.6,0.4,-0.4],[0,1,0],[0.75,0.55,0.75]),gv(1.1),0.3,1]]);
  return lo?g:withLo(g,bushGeo(true));}
function palmGeo(lo){const parts=[],seg=new THREE.CylinderGeometry(0.16,0.22,1.5,lo?4:7);let x=0,y=0,a=0;
  for(let k=0;k<6;k++){parts.push([tr(seg,[x+Math.sin(a)*0.75,y+Math.cos(a)*0.75,0],[0,0,-a]),gv(k%2?1:0.86),0.2,0]);x+=Math.sin(a)*1.5;y+=Math.cos(a)*1.5;a+=0.075;}
  const leaf=new THREE.ConeGeometry(0.55,3.8,lo?3:4),nf=lo?6:9;
  for(let f=0;f<nf;f++){const yaw=f/nf*Math.PI*2+0.3,b=Math.PI/2+0.25+(f%3)*0.12;
    parts.push([tr(leaf,[x+1.9*Math.sin(b)*Math.cos(yaw),y+1.9*Math.cos(b),-1.9*Math.sin(b)*Math.sin(yaw)],[0,yaw,-b],[1,1,0.22]),gv(f%2?0.85:1),0.25,1]);}
  if(!lo)for(let k=0;k<3;k++)parts.push([tr(new THREE.IcosahedronGeometry(0.2,0),[x+Math.cos(k*2.1)*0.3,y-0.3,Math.sin(k*2.1)*0.3]),0x6b4f2a,0,2]);
  return lo?merge(parts):withLo(merge(parts),palmGeo(true));}
// Schilf am Ufer: dünne Halme mit braunen Kolben
function reedGeo(){const parts=[],cone=new THREE.ConeGeometry(0.035,1.9,3),pl=new THREE.IcosahedronGeometry(0.075,0),rg=mulberry32(3);
  for(let k=0;k<14;k++){const a=rg()*6.283,r=rg()*0.6,h=0.75+rg()*0.5,lx=Math.cos(a)*r,lz=Math.sin(a)*r,tx=rg()*0.3-0.15,tz=rg()*0.3-0.15;
    parts.push([tr(cone,[lx,0.95*h,lz],[tx,0,tz],[1,h,1]),gv(0.82+rg()*0.3),0.2,1]);
    if(k%2===0)parts.push([tr(pl,[lx-Math.sin(tz)*1.75*h,1.75*h*Math.cos(tz)*Math.cos(tx),lz+Math.sin(tx)*1.75*h],[0,0,0],[1,3,1]),0x7a5a3e,0.2,2]);}
  return merge(parts);}
// Arten: Geometrie (g), Form (sx = Breite, sy = Höhe), Sommerfarben (c), Herbst (au), Blüte (bl), Stamm (tr); ev = immergrün
const TREE_SP={
  linde:{g:'round',sx:1.05,sy:1.1,c:[0x4f8f3a,0x4a8a37],au:[0xd8b33c,0xc9a332,0xb8a63a],tr:0x6a4b30},
  ahorn:{g:'round',sx:1,sy:1,c:[0x3f8a36,0x4a9038],au:[0xe0702a,0xc8402a,0xe0b030,0xd85a26,0xb8342a],tr:0x5f4630},
  kast:{g:'round',sx:1.25,sy:0.95,c:[0x356f2d,0x3a7430],au:[0xb8862f,0x9a6a2a,0xa47a2c],tr:0x4f3a2a},
  buche:{g:'round',sx:1.1,sy:1.15,c:[0x4a8a35,0x42802f],au:[0xc0662a,0xb05a28,0xc8852e,0xa8602a],tr:0x8a8276},
  eiche:{g:'round',sx:1.2,sy:1,c:[0x3d6e2e,0x456f30],au:[0x9a6a2a,0xa8782e,0x7a6a2c],tr:0x5a4632},
  platane:{g:'round',sx:1.2,sy:1.05,c:[0x5a9440,0x52903c],au:[0xb89a48,0xa88a40],tr:0xb3a88e},
  birke:{g:'tall',sx:0.8,sy:1,c:[0x7aa84a,0x86b052],au:[0xf0c83a,0xe8b830,0xe0c040],tr:0xe6e2da},
  pappel:{g:'tall',sx:0.55,sy:1.5,c:[0x5c9440,0x568c3c],au:[0xe3c040,0xd4b038],tr:0x7a6a58},
  erle:{g:'tall',sx:0.95,sy:1.05,c:[0x3c7a32,0x41802f],au:[0x6a7a34,0x8a7a30],tr:0x5a4a3c},
  weide:{g:'weep',sx:1,sy:1,c:[0x8aac55,0x93b45c,0x82a650],au:[0xa8b048,0xb8b450],auk:0.6,tr:0x6a5a44},
  obst:{g:'fruit',sx:1,sy:1,c:[0x5b9a3e,0x63a042],au:[0xb59a3a,0x8a9a3a,0xc08a32],bl:[0xf6f0f2,0xf4cfdc,0xf8f4f4],tr:0x5a4430},
  fichte:{g:'spruce',ev:1,sx:1,sy:1,c:[0x33662f,0x2f5f2c,0x2c5a40,0x386b31],tr:0x5a3f28},
  kiefer:{g:'pine',ev:1,sx:1,sy:1,c:[0x3c6a34,0x45703a],tr:0x9a5a35},
  busch:{g:'bush',sx:1,sy:1,c:[0x4a8a3a,0x3f7e33,0x559a42,0x5a8a30],au:[0xa83a2a,0xb88a30,0x8a7a30,0x6a8a32],tr:0x5a4430,keep:1},
  schilf:{g:'reed',sx:1,sy:1,c:[0x7f9a48,0x8aa04c],au:[0xb8a860,0xc0aa70],tr:0xffffff,keep:1},
  // Kalea (immer Sommer)
  palme:{g:'palm',ev:1,sx:1,sy:1,c:[0x4f9c3f,0x3f8c35,0x5aa045,0x6aa83f],tr:0x8c6c49},
  tropen:{g:'round',ev:1,sx:1,sy:1,c:[0x3d8f34,0x2f7f40,0x4a9a3b,0x447f37],tr:0x6a4b30},
  bluete:{g:'round',ev:1,sx:1.15,sy:0.9,c:[0xe0503a,0xb070d0,0xf07a2a,0xd84a6a],tr:0x6a4b30},
  nadel:{g:'spruce',ev:1,sx:1,sy:1,c:[0x2f5f2c,0x386b31,0x33662f],tr:0x5a3f28},
  tbusch:{g:'bush',ev:1,sx:1,sy:1,c:[0x4a8a3a,0x3f7e33,0x559a42,0x4a8a3a,0xd84a7a],tr:0x5a4430}};
const TREE_GEOS={round:roundGeo,tall:tallGeo,weep:weepGeo,fruit:fruitGeo,spruce:spruceGeo,pine:pineGeo,bush:bushGeo,palm:palmGeo,reed:reedGeo,bare:()=>bareGeo(false,false),bareTall:()=>bareGeo(false,true)};
const PLANT=new Map(),FRESH=new THREE.Color(0x9ccc58),TWIG=new THREE.Color(0x6e6058),pickA=a=>a[Math.random()*a.length|0];
// Baum vormerken (gebaut wird gesammelt in plantFlush: je Geometrie und Kachel ein InstancedMesh)
function plantAdd(sp,x,z,s){const T=TREE_SP[sp];let g=T.g,c=new THREE.Color(pickA(T.c)),t=new THREE.Color(T.tr);
  if(!T.ev){if(SEAS.fresh)c.lerp(FRESH,0.25*SEAS.fresh);
    if(SEAS.au>0&&T.au){const a=sstep((SEAS.au-Math.random()*0.75)/0.25)*(T.auk||1);c.lerp(new THREE.Color(pickA(T.au)),a);}
    if(SEAS.bloom&&T.bl)c.lerp(new THREE.Color(pickA(T.bl)),0.85*SEAS.bloom);
    if(SEAS.bare>0&&Math.random()<SEAS.bare){if(T.keep)c.lerp(TWIG,0.75);else{g=g==='tall'||g==='weep'?'bareTall':'bare';c.copy(TWIG).offsetHSL(0,0,rnd(-0.05,0.05));}}}
  c.offsetHSL(rnd(-0.015,0.015),rnd(-0.06,0.05),rnd(-0.05,0.04));t.offsetHSL(0,0,rnd(-0.04,0.04));
  const tl=g==='palm'?0.08:0.035;let L=PLANT.get(g);if(!L)PLANT.set(g,L=[]);L.push({x,z,s,sx:T.sx,sy:T.sy*rnd(0.92,1.12),c,t,rx:rnd(-tl,tl),ry:Math.random()*6.28,rz:rnd(-tl,tl)});}
function plantPick(n,pick){if(S.quality==='low')n=Math.round(n*0.5);let k=0,tries=0;while(k<n&&tries<n*25){tries++;const p=pick();if(!p)continue;plantAdd(p[3],p[0],p[1],p[2]);k++;}}
// Fern-Varianten in wenigen Formen gesammelt (Breite/Höhe angepasst), damit es weit weg nur wenige große Kacheln gibt
const LOFIT={round:['round',1,1],fruit:['round',0.9,0.62],bare:['round',1,1],weep:['round',1.25,0.9],tall:['tall',1,1],bareTall:['tall',1,1],spruce:['spruce',1,1],pine:['spruce',0.9,1.2],bush:['bush',1,1],palm:['palm',1,1]};
function plantFlush(){const mh=folMat(1),ml=folMat(2),mr=folMat(0),GEO={},geo=k=>GEO[k]||(GEO[k]=TREE_GEOS[k]()),far=new Map();
  for(const [g,items] of PLANT){if(g==='reed'){GRASS_CHUNKS.push(...plantChunks(geo(g),mr,items,{sink:0.1,shadow:false,grass:true}));continue;}
    plantChunks(geo(g),mh,items,{lod:'h2',CH:Math.min(CHUNK*1.5,LOD_R*0.6)}); // Nah-Kacheln kleiner als der Nah-Bereich (sonst rechnet die Grafikkarte viele ferne Bäume fein)
    const f=LOFIT[g];let L=far.get(f[0]);if(!L)far.set(f[0],L=[]);for(const it of items)L.push(f[1]===1&&f[2]===1?it:Object.assign({},it,{sx:it.sx*f[1],sy:it.sy*f[2]}));}
  for(const [k,items] of far)plantChunks(geo(k).userData.lo,ml,items,{lod:'l2',shadow:false,CH:CHUNK*3});
  PLANT.clear();}
// Instanzen in Kacheln, Farbe je Baum für Laub (instanceColor) und Holz (iTrunk)
function plantChunks(geo,mat,items,opts={}){const CH=opts.CH||CHUNK*1.5,buckets=new Map(),dm=new THREE.Object3D(),out=[];
  for(const it of items){const ix=Math.floor(it.x/CH),iz=Math.floor(it.z/CH),key=ix+'|'+iz;let b=buckets.get(key);if(!b)buckets.set(key,b={cx:(ix+0.5)*CH,cz:(iz+0.5)*CH,items:[]});b.items.push(it);}
  for(const b of buckets.values()){let ymin=1e9,ymax=-1e9;for(const it of b.items){if(it.y===undefined)it.y=groundH(it.x,it.z)-(opts.sink||0.2);ymin=Math.min(ymin,it.y);ymax=Math.max(ymax,it.y);}
    const n=b.items.length,mesh=new THREE.InstancedMesh(shareGeo(geo,(ymin+ymax)/2+5,CH*0.72+(ymax-ymin)/2+25),mat,n),trk=new Float32Array(n*3);
    mesh.position.set(b.cx,0,b.cz);Object.assign(mesh.userData,{cx:b.cx,cz:b.cz,r:CH*0.7072,lod:opts.lod});
    b.items.forEach((it,i)=>{dm.position.set(it.x-b.cx,it.y,it.z-b.cz);dm.rotation.set(it.rx,it.ry,it.rz);
      dm.scale.set(it.s*it.sx,it.s*it.sy,it.s*it.sx);dm.updateMatrix();mesh.setMatrixAt(i,dm.matrix);mesh.setColorAt(i,it.c);trk[i*3]=it.t.r;trk[i*3+1]=it.t.g;trk[i*3+2]=it.t.b;});
    mesh.geometry.setAttribute('iTrunk',new THREE.InstancedBufferAttribute(trk,3));
    mesh.castShadow=opts.shadow!==false;scene.add(mesh);out.push(mesh);if(!opts.grass)CULLS.push(mesh);}
  return out;}
function rockGeo(){return merge([[tr(new THREE.DodecahedronGeometry(1,0),[0,0.4,0],[0.3,0.5,0.1],[1.5,0.9,1.2]),0x8a847c],[tr(new THREE.DodecahedronGeometry(1,0),[0.9,0.2,0.4],[1,0,0.6],[0.6,0.5,0.6]),0x7b756e]]);}
// Grasbüschel: 13 dünne, nach außen gebogene Halme (unten dunkel, Spitze hell), Normalen nach oben → beleuchtet wie der Boden.
// Das Material schreibt keine Tiefe (grassMat), damit die Konturen-Nachbearbeitung keine dunklen Ränder um jeden Halm zieht.
function grassGeo(){const P=[],C=[],Nn=[],lo=new THREE.Color(0x5a9438),hi=new THREE.Color(0xa4d860),c=new THREE.Color(),rng=mulberry32(11);
  for(let k=0;k<13;k++){const a=k/13*Math.PI*2+rng()*0.4,h=0.22+rng()*0.34,r0=0.03+rng()*0.09,bend=0.08+rng()*0.2,w=0.022+rng()*0.014,ca=Math.cos(a),sa=Math.sin(a),px=-sa,pz=ca;
    const at=(t,ww,side)=>[ca*(r0+bend*t*t)+px*ww*side,h*t,sa*(r0+bend*t*t)+pz*ww*side];
    const b0=at(0,w,-1),b1=at(0,w,1),m0=at(0.55,w*0.75,-1),m1=at(0.55,w*0.75,1),tp=at(1,0,0);
    for(const [v,t] of [[b0,0],[b1,0],[m1,0.55],[b0,0],[m1,0.55],[m0,0.55],[m0,0.55],[m1,0.55],[tp,1]]){P.push(...v);c.copy(lo).lerp(hi,t*(0.75+rng()*0.25));C.push(c.r,c.g,c.b);Nn.push(0,1,0);}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(Nn,3));g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));return g;}
function grassMat(){return new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,side:THREE.DoubleSide,depthWrite:false});}
// Instanzen werden in 500-m-Kacheln aufgeteilt, damit nur Sichtbares (auch im Schatten-Pass) gezeichnet wird
let CHUNK=500;const GRASS_CHUNKS=[];
function shareGeo(geo,ymid,radius){const g=new THREE.BufferGeometry();for(const k in geo.attributes)g.setAttribute(k,geo.attributes[k]);if(geo.index)g.setIndex(geo.index);
  g.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,ymid,0),radius);g.boundingBox=null;return g;}
// Bodenhöhe genau so, wie das Geländenetz sie darstellt (damit nichts schwebt oder versinkt)
let TERR=null;
function setTerr(x0,z0,dx,dz,nx,nz,pos){const Y=new Float32Array(nx*nz);for(let i=0;i<Y.length;i++)Y[i]=pos.getY(i);TERR={x0,z0,dx,dz,nx,nz,Y};}
// Höhe genau so, wie das Geländenetz sie zeigt (grobe Zellen bzw. feine Zellen entlang der Strecke)
function terrH(x,z){const T=TERR;if(!T)return finalHeight(x,z);const fx=(x-T.x0)/T.dx,fz=(z-T.z0)/T.dz;if(fx<0||fz<0||fx>=T.nx-1||fz>=T.nz-1)return finalHeight(x,z);
  let ix=Math.floor(fx),iz=Math.floor(fz),u=fx-ix,v=fz-iz,Y=T.Y,nx=T.nx;
  const F=T.FINE&&T.FINE.get(iz*T.SX+ix);if(F){const n=T.sub,gu=u*n,gv=v*n,ju=Math.min(n-1,Math.floor(gu)),jv=Math.min(n-1,Math.floor(gv));u=gu-ju;v=gv-jv;Y=F;nx=n+1;ix=ju;iz=jv;}
  const a=Y[iz*nx+ix],b=Y[(iz+1)*nx+ix],c=Y[(iz+1)*nx+ix+1],d=Y[iz*nx+ix+1];
  return u+v<=1?a+(d-a)*u+(b-a)*v:c+(b-c)*(1-u)+(d-c)*(1-v);}
function groundH(x,z){if(!TERR||nearestRoad(x,z,9.5))return finalHeight(x,z);return terrH(x,z);}
// Boden für Figuren neben der Fahrbahn: immer das sichtbare Gelände (neben Brücken und Dämmen liegt es tiefer als die Straße)
function standH(x,z){return TERR?terrH(x,z):groundH(x,z);}
function scatter(geo,mat,count,pick,opts={}){
  const buckets=new Map(),dm=new THREE.Object3D(),col=new THREE.Color(),lo=geo.userData&&geo.userData.lo,CH=lo?CHUNK*1.5:CHUNK;let n=0,tries=0;
  if(S.quality==='low')count=Math.round(count*0.5);
  while(n<count&&tries<count*25){tries++;const p=pick();if(!p)continue;
    const [x,z,s]=p,key=Math.floor(x/CH)+'|'+Math.floor(z/CH);
    if(!buckets.has(key))buckets.set(key,{cx:(Math.floor(x/CH)+0.5)*CH,cz:(Math.floor(z/CH)+0.5)*CH,items:[]});
    buckets.get(key).items.push([x,groundH(x,z)-(opts.sink||0.2),z,s]);n++;}
  const meshes=[];
  for(const b of buckets.values()){let ymin=1e9,ymax=-1e9;for(const it of b.items){ymin=Math.min(ymin,it[1]);ymax=Math.max(ymax,it[1]);}
    const g=shareGeo(geo,(ymin+ymax)/2+5,CH*0.72+(ymax-ymin)/2+25);
    const mesh=new THREE.InstancedMesh(g,mat,b.items.length);mesh.position.set(b.cx,0,b.cz);
    b.items.forEach(([x,y,z,s],i)=>{dm.position.set(x-b.cx,y,z-b.cz);dm.rotation.set(opts.tilt?rnd(-0.08,0.08):0,Math.random()*6.28,opts.tilt?rnd(-0.08,0.08):0);
      dm.scale.set(s,s*rnd(0.9,1.25),s);dm.updateMatrix();mesh.setMatrixAt(i,dm.matrix);
      if(opts.tint)col.copy(opts.tint);else col.setHSL(0,0,1);col.offsetHSL(rnd(-0.02,0.02),0,rnd(-0.08,0.06));mesh.setColorAt(i,col);});
    mesh.castShadow=opts.shadow!==false;mesh.receiveShadow=!!opts.receive;mesh.userData.cx=b.cx;mesh.userData.cz=b.cz;if(opts.grass)mesh.renderOrder=3;scene.add(mesh);meshes.push(mesh);if(!opts.grass)CULLS.push(mesh);
    if(lo){const ml=new THREE.InstancedMesh(shareGeo(lo,(ymin+ymax)/2+5,CH*0.72+(ymax-ymin)/2+25),mat,b.items.length);ml.position.copy(mesh.position);
      ml.instanceMatrix.copy(mesh.instanceMatrix);ml.instanceColor=mesh.instanceColor.clone();ml.castShadow=false;mesh.userData.lod='hi';ml.userData.lod='lo';scene.add(ml);CULLS.push(ml);}}
  return meshes;}
function landPoint(minRoad){const x=rnd(-3300,3300),z=rnd(-3300,3300),nr=nearestRoad(x,z,minRoad);if(nr)return null;
  const h=rawHeight(x,z);return {x,z,h,ny:slopeY(x,z),dv:Math.hypot(x-VOLC.x,z-VOLC.z)};}
function buildVegetation(){
  if(IS_ULM){buildVegetationUlm();return;}
  const fol=new THREE.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:0.9});
  const hi=S.quality==='high';
  plantPick(hi?1800:1000,()=>{const p=landPoint(9);if(!p||p.h<2.5||p.h>22||p.ny<0.85)return null;return [p.x,p.z,rnd(0.8,1.2),'palme'];});
  plantPick(hi?4200:2500,()=>{const p=landPoint(10);if(!p||p.h<9||p.h>150||p.ny<0.8||p.dv<450)return null;
    if(p.x>-150&&Math.random()<0.55)return null;return [p.x,p.z,rnd(0.75,1.6),p.h<90&&Math.random()<0.12?'bluete':'tropen'];});
  plantPick(hi?1300:800,()=>{const p=landPoint(10);if(!p||p.h<60||p.h>210||p.ny<0.78||p.dv<380)return null;return [p.x,p.z,rnd(0.8,1.4),'nadel'];});
  plantPick(hi?4500:2200,()=>{const p=landPoint(6.5);if(!p||p.h<5||p.h>170||p.ny<0.75)return null;return [p.x,p.z,rnd(0.6,1.5),'tbusch'];});
  scatter(rockGeo(),fol,hi?900:500,()=>{const p=landPoint(7);if(!p||p.h<3)return null;if(p.dv>VOLC.r*0.9&&p.ny>0.9&&Math.random()<0.85)return null;return [p.x,p.z,rnd(0.6,2.6)];},{sink:0.5});
  // dichter Bewuchs entlang der Straße
  plantPick(hi?2600:1200,()=>{const i=Math.random()*N|0,off=(Math.random()<0.5?-1:1)*rnd(7.5,24),[x,z]=lateralPoint(i,off),h=rawHeight(x,z);
    if(h<5||Math.hypot(x-VOLC.x,z-VOLC.z)<300||nearestRoad(x,z,6.5))return null;return [x,z,rnd(0.5,1.2),'tbusch'];});
  plantPick(hi?1500:800,()=>{const i=Math.random()*N|0,off=(Math.random()<0.5?-1:1)*rnd(11,45),[x,z]=lateralPoint(i,off),h=rawHeight(x,z);
    if(h<9||h>150||Math.hypot(x-VOLC.x,z-VOLC.z)<450||nearestRoad(x,z,10))return null;return [x,z,rnd(0.8,1.5),Math.random()<0.18?'bluete':'tropen'];});
  plantPick(hi?700:400,()=>{const i=Math.random()*N|0,off=(Math.random()<0.5?-1:1)*rnd(9,40),[x,z]=lateralPoint(i,off),h=rawHeight(x,z);
    if(h<2.5||h>25||nearestRoad(x,z,9))return null;return [x,z,rnd(0.8,1.15),'palme'];});
  plantFlush();
  GRASS_CHUNKS.push(...scatter(grassGeo(),grassMat(),hi?40000:11000,()=>{const i=Math.random()*N|0,off=(Math.random()<0.5?-1:1)*rnd(5.2,30),[x,z]=lateralPoint(i,off),h=rawHeight(x,z);
    if(h<5.5||Math.hypot(x-VOLC.x,z-VOLC.z)<330)return null;return [x,z,rnd(0.9,2.0)];},{shadow:false,receive:true,sink:0.03,grass:true}));
}
// Stelle für einen Torbogen: beide Füße frei von anderen Streckenteilen (Kehren, Schleife am Ziel)
function archSpot(d){const ok=dd=>{const r=roadAt(dd),i0=Math.round((((dd%L)+L)%L)/ds)%N;for(const s of [-1,1]){const x=r.x-r.tz*s*6.4,z=r.z+r.tx*s*6.4,nr=nearestRoad(x,z,5);
    if(nr){const di=Math.abs(nr.i-i0),dc=Math.min(di,N-di);if(dc*ds>14)return false;}}return true;};
  for(let k=0;k<30;k++)for(const sg of [1,-1]){const dd=d+sg*k*3;if(ok(dd))return dd;}return d;}
function makeArch(d,text,color){
  d=archSpot(d);const r=roadAt(d),g=new THREE.Group(),m=new THREE.MeshStandardMaterial({color,roughness:0.55});
  const ring=new THREE.Mesh(new THREE.TorusGeometry(6.4,0.75,14,40,Math.PI),m);g.add(ring);
  [-6.4,6.4].forEach(x=>{const b=new THREE.Mesh(new THREE.CylinderGeometry(0.9,1.0,0.6,14),new THREE.MeshStandardMaterial({color:0x333333}));b.position.set(x,0.3,0);g.add(b);});
  const tex=canvasTex(1024,160,(x,w,h)=>{x.fillStyle='#ffffff';x.fillRect(0,0,w,h);x.fillStyle=color;x.fillRect(0,0,w,14);x.fillRect(0,h-14,w,14);
    x.fillStyle='#14202e';let fs=92;do{x.font=`900 ${fs}px system-ui,sans-serif`;fs-=4;}while(x.measureText(text).width>w-40&&fs>30);x.textAlign='center';x.textBaseline='middle';x.fillText(text,w/2,h/2+4);});
  for(const r of [0,Math.PI]){const ban=new THREE.Mesh(new THREE.PlaneGeometry(9.6,1.5),new THREE.MeshStandardMaterial({map:tex,roughness:0.7}));ban.position.set(0,5.2,r?0.06:-0.06);ban.rotation.y=r+Math.PI;g.add(ban);}
  g.position.set(r.x,r.h+0.2,r.z);g.rotation.y=Math.atan2(r.tx,r.tz);g.traverse(o=>{o.castShadow=true;});scene.add(g);
}
function buildLandmarks(){
  if(IS_ULM){buildLandmarksUlm();return;}
  // Dorf am Start
  const walls=[0xf3efe6,0xf2d7b6,0xd8e6ea,0xf5d2c6,0xfff6d8],rt=roofTileTex();rt.repeat.set(3,3);const roofM=new THREE.MeshStandardMaterial({color:0xc4573a,map:rt,roughness:0.8,flatShading:true});
  const winTex=winTile();winTex.repeat.set(2,2);
  for(let k=0;k<22;k++){const r=roadAt(130+k*45),side=k%2?1:-1,off=side*rnd(17,34);
    const x=r.x-r.tz*off,z=r.z+r.tx*off,h=finalHeight(x,z),w=rnd(5,8.5),hh=rnd(4,7);
    const house=new THREE.Group();
    const wm=new THREE.MeshStandardMaterial({color:walls[k%5],map:winTex,roughness:0.9});
    const body=new THREE.Mesh(new THREE.BoxGeometry(w,hh,w*0.8),wm);body.position.y=hh/2;
    const roof=new THREE.Mesh(new THREE.ConeGeometry(w*0.76,2.8,4),roofM);roof.position.y=hh+1.4;roof.rotation.y=Math.PI/4;roof.scale.z=0.82;
    house.add(body,roof);house.position.set(x,h-0.3,z);house.rotation.y=Math.atan2(r.tx,r.tz);house.traverse(o=>{o.castShadow=true;o.receiveShadow=true;});scene.add(house);}
  // Leuchtturm an der Ostküste
  let best=null;for(let i=0;i<N;i+=4){const x=RX[i],z=RZ[i];if(x<1900)continue;const d=Math.hypot(x,z),ox=x+x/d*85,oz=z+z/d*85,h=rawHeight(ox,oz);if(h>2&&h<12&&(!best||x>best.x))best={x:ox,z:oz,h};}
  if(best){const g=new THREE.Group(),red=new THREE.MeshStandardMaterial({color:0xc8322a,roughness:0.6}),white=new THREE.MeshStandardMaterial({color:0xf6f4ef,roughness:0.6});
    for(let k=0;k<6;k++){const r0=2.4-k*0.13,r1=2.4-(k+1)*0.13,m=new THREE.Mesh(new THREE.CylinderGeometry(r1,r0,3.2,20),k%2?red:white);m.position.y=1.6+k*3.2;g.add(m);}
    const gal=new THREE.Mesh(new THREE.CylinderGeometry(2.1,2.1,0.4,20),new THREE.MeshStandardMaterial({color:0x333333}));gal.position.y=19.4;g.add(gal);
    const lamp=new THREE.Mesh(new THREE.CylinderGeometry(1.1,1.1,2.2,16),new THREE.MeshStandardMaterial({color:0xfff2b0,emissive:0xffd25a,emissiveIntensity:0.9}));lamp.position.y=20.7;g.add(lamp);
    const roof=new THREE.Mesh(new THREE.ConeGeometry(1.5,1.8,16),red);roof.position.y=22.7;g.add(roof);
    const base=new THREE.Mesh(new THREE.BoxGeometry(6,3,5),white);base.position.set(3,1.5,0);g.add(base);
    g.position.set(best.x,best.h-0.5,best.z);g.traverse(o=>{o.castShadow=true;});scene.add(g);}
  // Boote
  for(let k=0;k<7;k++){let x,z,tries=0;do{const a=rnd(0,6.28),r=rnd(2950,3500);x=Math.cos(a)*r;z=Math.sin(a)*r;tries++;}while(rawHeight(x,z)>-6&&tries<30);
    const b=new THREE.Group(),hull=new THREE.Mesh(new THREE.CylinderGeometry(1.4,0.8,7,10,1,false,0,Math.PI),new THREE.MeshStandardMaterial({color:k%2?0xffffff:0x1d4e8a,roughness:0.5,side:THREE.DoubleSide}));
    hull.rotation.set(Math.PI/2,0,Math.PI);hull.scale.set(1,1,0.6);b.add(hull);
    const cab=new THREE.Mesh(new THREE.BoxGeometry(1.6,1.2,2.2),new THREE.MeshStandardMaterial({color:0xf2efe8}));cab.position.set(0,0.6,-0.6);b.add(cab);
    const mast=new THREE.Mesh(new THREE.CylinderGeometry(0.06,0.06,6,5),new THREE.MeshStandardMaterial({color:0xdddddd}));mast.position.set(0,3,0.8);b.add(mast);
    if(k%2===0){const sail=new THREE.Mesh(new THREE.PlaneGeometry(2.6,4.6),new THREE.MeshStandardMaterial({color:0xfdfcf6,side:THREE.DoubleSide}));sail.position.set(0,3.4,2.1);sail.rotation.y=Math.PI/2;b.add(sail);}
    b.position.set(x,0.3,z);b.rotation.y=rnd(0,6.28);b.userData.seed=rnd(0,10);scene.add(b);boats.push(b);}
  // Lavasee, Glühen, Rauch
  const ch=rawHeight(VOLC.x,VOLC.z);
  lavaMat=new THREE.MeshBasicMaterial({color:0xff5a1f});
  const lava=new THREE.Mesh(new THREE.CircleGeometry(68,32),lavaMat);lava.rotation.x=-Math.PI/2;lava.position.set(VOLC.x,ch+12,VOLC.z);scene.add(lava);
  lavaLight=new THREE.PointLight(0xff6a00,2.4,900,1.6);lavaLight.position.set(VOLC.x,ch+50,VOLC.z);scene.add(lavaLight);
  const st=softTex();
  for(let k=0;k<46;k++){const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:st,color:0x9a948f,transparent:true,depthWrite:false,opacity:0.5}));
    sp.userData={age:Math.random(),ox:rnd(-30,30),oz:rnd(-30,30),base:ch+15};scene.add(sp);smoke.push(sp);}
  makeArch(40,'START · ZIEL','#1f6fd1');
  climbArches();mapLabel('Vulkan Kalea',VOLC.x,VOLC.z,'key');{const r=roadAt(500);mapLabel('Fischerdorf',r.x,r.z,'lm');}if(best)mapLabel('Leuchtturm',best.x,best.z,'key');
}
function climbArches(){
  for(const c of CLIMBS){makeArch(c.start+4,'⛰ '+c.name.toUpperCase()+' · START','#e8a317');makeArch(Math.max(0,c.end-6),'BERGWERTUNG '+c.name.toUpperCase(),'#c62828');komDecor(Math.round(c.end/ds)%N);}}
let FANS=[];
function fanGeos(){return fanGeos.g||(fanGeos.g=personParts(true));}
function komDecor(KI,ok){
  // jubelnde Zuschauer & Fahnen an der Bergwertung
  const G=fanGeos(),cnt=64,vm=()=>new THREE.MeshStandardMaterial({color:0xffffff,roughness:0.8,vertexColors:true}),shirtM=new THREE.InstancedMesh(G.shirt,vm(),cnt),skinM=new THREE.InstancedMesh(G.skin,vm(),cnt),legM=new THREE.InstancedMesh(G.legs,vm(),cnt);
  const dm=new THREE.Object3D(),col=new THREE.Color(),shirts=[0xd62f2f,0xf2c230,0x2e7dd7,0xffffff,0x2bb673,0xff7a1a,0x7a4fd6,0xff8fb8,0x3ec1d3],skins=[0xf1c9a5,0xe2b48d,0xc68e62,0x8d5a3b,0xf6d7bd],pants=[0x2a3a5a,0x3a3a3a,0x6b4b2e,0x1f5f8b];
  const base=[];
  for(let k=0;k<cnt;k++){const r=roadAt(KI*ds-75+Math.floor(k/2)*2.3),side=k%2?1:-1,off=side*rnd(6.3,8.2),x=r.x-r.tz*off,z=r.z+r.tx*off; // in Metern, nicht in Streckenpunkten
    const b={x,y:groundH(x,z)-0.05,z,ry:Math.atan2(r.tx,r.tz)+(side>0?-Math.PI/2:Math.PI/2)+rnd(-0.3,0.3),s:(ok&&!ok(x,z))||nearestRoad(x,z,5.6)?0:rnd(0.88,1.1),ph:rnd(0,6.28),sp:rnd(5,8)};base.push(b);
    dm.position.set(b.x,b.y,b.z);dm.rotation.set(0,b.ry,0);dm.scale.setScalar(b.s);dm.updateMatrix();
    for(const m of [shirtM,skinM,legM])m.setMatrixAt(k,dm.matrix);
    shirtM.setColorAt(k,col.set(shirts[k%shirts.length]));skinM.setColorAt(k,col.set(skins[(k*7)%skins.length]));legM.setColorAt(k,col.set(pants[(k*3)%pants.length]));}
  for(const m of [shirtM,skinM,legM]){m.castShadow=true;m.frustumCulled=false;scene.add(m);}
  FANS.push({ms:[shirtM,skinM,legM],base,cx:RX[KI],cz:RZ[KI]});
  const flagTex=canvasTex(64,64,(x)=>{for(let a=0;a<8;a++)for(let b=0;b<8;b++){x.fillStyle=(a+b)%2?'#c62828':'#ffffff';x.fillRect(a*8,b*8,8,8);}});
  for(let k=0;k<12;k++){const i=(KI-Math.round(110/ds)+k*Math.round(10/ds)+N)%N,side=k%2?1:-1,[x,z]=lateralPoint(i,side*5.6),h=groundH(x,z);if(nearestRoad(x,z,5.2))continue;
    const pole=new THREE.Mesh(new THREE.CylinderGeometry(0.05,0.05,4,5),new THREE.MeshStandardMaterial({color:0xcccccc}));pole.position.set(x,h+2,z);
    const fl=new THREE.Mesh(new THREE.PlaneGeometry(1.2,0.8),new THREE.MeshStandardMaterial({map:flagTex,side:THREE.DoubleSide}));fl.position.set(x+0.6,h+3.5,z);fl.rotation.y=Math.atan2(RTX[i],RTZ[i])+Math.PI/2;
    scene.add(pole,fl);}
}

/* ================= WELT ULM ================= */
// Gelände: EU-DEM 25 m (über OpenTopoData), Straßen: OpenStreetMap (ODbL) über OSRM, aufbereitet für die App.
const UY0=460;                  // Höhe über NN, die y=0 entspricht
const WATER_Y=465.6-UY0;        // Donau-Wasserspiegel in Ulm (~465–466 m ü. NN)
const RIVER_HW=36;              // halbe Flussbreite
let ULM=null,RIV=null,RIVW=null,RIVG=null,VR=[],VRHASH=new Map(),LAKES=[],LAKEG=null;
function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
function ulmLL(lon,lat){const o=ULM_DATA.origin,kx=111320*Math.cos(o[0]*Math.PI/180);return [(lon-o[1])*kx,-(lat-o[0])*110540];}
function ulmInit(){
  ULM=ULM_DATA;
  // Flüsse (Index 0 = Donau, dann Iller, Blau) aus OSM-Wasserflächen: Mittellinie, halbe Breite je Seite, Wasserspiegel
  ULM.river=ULM.rivers[0].p;RIV=[];
  RIVW=ULM.rivers.map(rv=>({p:rv.p.map(q=>q[2]),m:rv.p.map(q=>q[3]),y:rv.p.map(q=>q[4]-UY0),d:rv.p.map(q=>Math.max(q[2],q[3]))}));
  ULM.rivers.forEach((rv,ri)=>{const r=rv.p;for(let i=0;i<r.length-1;i++){const a=r[i],b=r[i+1],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)||1;RIV.push({a,b,dx,dz,l2:dx*dx+dz*dz||1,tx:dx/l,tz:dz/l,i,ri});}});
  RIVG=new Map();for(const sg of RIV){const x0=Math.min(sg.a[0],sg.b[0])-400,x1=Math.max(sg.a[0],sg.b[0])+400,z0=Math.min(sg.a[1],sg.b[1])-400,z1=Math.max(sg.a[1],sg.b[1])+400;
    for(let i=Math.floor(x0/100);i<=Math.floor(x1/100);i++)for(let j=Math.floor(z0/100);j<=Math.floor(z1/100);j++){const k=i*100000+j;if(!RIVG.has(k))RIVG.set(k,[]);RIVG.get(k).push(sg);}}
  // Seen und Weiher: Umriss, Wasserspiegel (tiefster Uferpunkt im Höhenraster), 100-m-Raster für schnelle Abfragen
  LAKES=(ULM.lakes||[]).map(o=>{const P=[];for(let i=0;i<o.p.length;i+=2)P.push([o.p[i],o.p[i+1]]);let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9,y=1e9;
    for(const q of P){x0=Math.min(x0,q[0]);x1=Math.max(x1,q[0]);z0=Math.min(z0,q[1]);z1=Math.max(z1,q[1]);y=Math.min(y,ulmDem(q[0],q[1])-UY0);}return {n:o.n,P,x0,x1,z0,z1,y:y-0.35};});
  LAKEG=new Map();for(const L of LAKES)for(let i=Math.floor((L.x0-60)/100);i<=Math.floor((L.x1+60)/100);i++)for(let j=Math.floor((L.z0-60)/100);j<=Math.floor((L.z1+60)/100);j++){const k=i*100000+j;if(!LAKEG.has(k))LAKEG.set(k,[]);LAKEG.get(k).push(L);}
  // Sichtstraßen: feste Nebenstraßen + die Straßen der anderen Routen (ohne Stücke, die auf der gefahrenen Strecke liegen)
  const VL=[],seen=new Set(),ck=(x,z)=>Math.floor(x/9)+'|'+Math.floor(z/9);
  const mark=(x,z)=>{const ix=Math.floor(x/9),iz=Math.floor(z/9);for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)seen.add((ix+a)+'|'+(iz+b));};
  const addLine=(pts,name,w)=>{let cur=[];const flush=()=>{if(cur.length>1)VL.push({n:name,p:cur,w});cur=[];};
    for(const q of pts){if(nearestRoad(q[0],q[1],12)||seen.has(ck(q[0],q[1]))){if(cur.length)cur.push(q);flush();continue;}cur.push(q);}flush();
    for(const v of VL)if(v.n===name)for(const q of v.p)mark(q[0],q[1]);};
  for(const rd of ULM.roads){const dense=[];for(let i=0;i<rd.p.length-1;i++){const a=rd.p[i],b=rd.p[i+1],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/8));for(let k=0;k<n;k++)dense.push([a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n]);}
    dense.push(rd.p[rd.p.length-1]);addLine(dense,rd.n,rd.n.startsWith('B 10')?7:3.8);}
  for(const rt of ULM.routes){if(rt===ROUTE)continue;let si=0,cur=[],nm=null;
    for(let i=0;i<rt.x.length;i+=2){while(si<rt.segs.length-1&&rt.segs[si+1][0]<=i)si++;const n=rt.segs[si][1];
      if(n!==nm&&cur.length){cur.push([rt.x[i],rt.z[i]]);addLine(cur,nm,4);cur=[];}nm=n;cur.push([rt.x[i],rt.z[i]]);}
    if(cur.length)addLine(cur,nm,4);}
  ULM.vroads=VL;
  for(const rd of VL){const p=rd.p;for(let i=0;i<p.length-1;i++){const a=p[i],b=p[i+1],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)||1;
    const sg={a,b,dx,dz,l2:dx*dx+dz*dz,tx:dx/l,tz:dz/l,name:rd.n,w:rd.w};VR.push(sg);
    const n=Math.ceil(l/20);for(let k=0;k<=n;k++){const x=a[0]+dx*k/n,z=a[1]+dz*k/n,key=hkey(Math.floor(x/CELL),Math.floor(z/CELL));if(!VRHASH.has(key))VRHASH.set(key,new Set());VRHASH.get(key).add(sg);}}}
}
function segDist(s,x,z){const t=clamp(((x-s.a[0])*s.dx+(z-s.a[1])*s.dz)/s.l2,0,1);return Math.hypot(x-s.a[0]-s.dx*t,z-s.a[1]-s.dz*t);}
// Abstand zum Fluss. d ist auf die Standardbreite umgerechnet (d − echte halbe Breite + RIVER_HW), so dass alle
// Vergleiche mit RIVER_HW auch dort stimmen, wo der Fluss schmaler gemacht wurde (riverFit)
// Seen zählen mit: d = RIVER_HW + Abstand zum Ufer (innen negativ), s = null, lake = der See
function riverDist(x,z){const r=riverDist0(x,z);if(!LAKEG)return r;const k=lakeDist(x,z);if(!k)return r;const d=RIVER_HW+k.sd;return d<r.d?{d,raw:Math.abs(k.sd),s:null,side:0,hw:0,wy:k.L.y,lake:k.L}:r;}
function lakeDist(x,z){const A=LAKEG.get(Math.floor(x/100)*100000+Math.floor(z/100));if(!A)return null;let best=null;
  for(const L of A){if(x<L.x0-60||x>L.x1+60||z<L.z0-60||z>L.z1+60)continue;const P=L.P;let inside=false,dm=1e9;
    for(let i=0,j=P.length-1;i<P.length;j=i++){const a=P[i],b=P[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])inside=!inside;
      const dx=b[0]-a[0],dz=b[1]-a[1],t=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1),0,1);dm=Math.min(dm,Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t));}
    const sd=inside?-dm:dm;if(!best||sd<best.sd)best={sd,L};}
  return best;}
function riverDist0(x,z){let best=1e9,bs=null,bt=0;const L=RIVG&&RIVG.get(Math.floor(x/100)*100000+Math.floor(z/100));if(RIVG&&!L)return {d:1e4,s:null,wy:WATER_Y};for(const s of L||RIV){const t=clamp(((x-s.a[0])*s.dx+(z-s.a[1])*s.dz)/s.l2,0,1),d=Math.hypot(x-s.a[0]-s.dx*t,z-s.a[1]-s.dz*t);if(d<best){best=d;bs=s;bt=t;}}
  if(!bs)return {d:1e4,s:null,wy:WATER_Y};const side=(bs.tx*(z-bs.a[1])-bs.tz*(x-bs.a[0]))>=0?1:-1,R=RIVW[bs.ri],W=side>0?R.p:R.m,hw=W[bs.i]+(W[bs.i+1]-W[bs.i])*bt;
  return {d:best+RIVER_HW-hw,raw:best,s:bs,side,hw,wy:R.y[bs.i]+(R.y[bs.i+1]-R.y[bs.i])*bt};}
// Fluss an die echten Häuser und Wege anpassen: wo die (grob vermessene) Flusslinie Häuser oder Uferwege überdecken
// würde, wird er auf dieser Seite schmaler (mind. 14 m halbe Breite). Brücken (Straße quert die Mitte) zählen nicht.
function riverFit(){
  const G=new Map(),cell=12,key=(x,z)=>Math.floor(x/cell)+'|'+Math.floor(z/cell);
  if(OSM.data)for(const b of OSM.data.b){const P=b.p;let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(let i=0;i<P.length;i+=2){x0=Math.min(x0,P[i]);x1=Math.max(x1,P[i]);z0=Math.min(z0,P[i+1]);z1=Math.max(z1,P[i+1]);}
    if(x1-x0>400||z1-z0>400)continue;for(let i=Math.floor((x0-3)/cell);i<=Math.floor((x1+3)/cell);i++)for(let j=Math.floor((z0-3)/cell);j<=Math.floor((z1+3)/cell);j++){const k=i+'|'+j;if(!G.has(k))G.set(k,[]);G.get(k).push(P);}}
  const inB=(x,z)=>{for(const P of G.get(key(x,z))||[]){let c=false;for(let i=0,j=P.length-2;i<P.length;j=i,i+=2){const ax=P[i],az=P[i+1],bx=P[j],bz=P[j+1];if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)c=!c;}if(c)return true;}return false;};
  ULM.rivers.forEach((rv,ri)=>{const r=rv.p,n=r.length,R=RIVW[ri],HP=R.p.slice(),HM=R.m.slice();
  for(let i=0;i<n;i++){const a=r[Math.max(0,i-1)],b=r[Math.min(n-1,i+1)];let tx=b[0]-a[0],tz=b[1]-a[1];const l=Math.hypot(tx,tz)||1;tx/=l;tz/=l;
    let cross=false;for(let u=-60;u<=60&&!cross;u+=6){const qx=r[i][0]+tx*u,qz=r[i][1]+tz*u;if(nearestRoad(qx,qz,16)||nearVRoad(qx,qz,12))cross=true;}
    for(const sd of [1,-1]){const W0=(sd>0?R.p:R.m)[i];for(let t=Math.min(4,W0);t<=W0+4;t+=2){const x=r[i][0]-tz*sd*t,z=r[i][1]+tx*sd*t;
      let hit=inB(x,z)||inB(x+2.5,z)||inB(x-2.5,z)||inB(x,z+2.5)||inB(x,z-2.5);
      if(!hit&&!cross){const vr=nearVRoad(x,z,9);hit=!!nearestRoad(x,z,6.5)||!!(vr&&vr.d<(vr.s.w||4)+1.5);}
      if(hit){(sd>0?HP:HM)[i]=Math.max(Math.min(14,W0),Math.min(W0,t-3));break;}}}}
  // glätten: erst Minimum der Nachbarn, dann Mittel – keine Zacken im Ufer
  const sm=A=>{const m=A.map((v,i)=>Math.min(v,A[Math.max(0,i-1)],A[Math.min(n-1,i+1)]));return m.map((v,i)=>Math.min(v,(m[Math.max(0,i-1)]+2*v+m[Math.min(n-1,i+1)])/4+2));};
  R.p=sm(HP);R.m=sm(HM);});}
function nearVRoad(x,z,maxR){const ix=Math.floor(x/CELL),iz=Math.floor(z/CELL),rr=Math.ceil(maxR/CELL);let best=maxR,bs=null;
  for(let dx=-rr;dx<=rr;dx++)for(let dz=-rr;dz<=rr;dz++){const set=VRHASH.get(hkey(ix+dx,iz+dz));if(!set)continue;for(const s of set){const d=segDist(s,x,z);if(d<best){best=d;bs=s;}}}
  return bs?{d:best,s:bs}:null;}
function ulmDem(x,z){const g=ULM.grid;let gx=(x-g.x0)/g.dx,gz=(z-g.z0)/g.dz;
  const out=Math.max(0,-gx,gx-(g.nx-1),-gz,gz-(g.nz-1));gx=clamp(gx,0,g.nx-1.001);gz=clamp(gz,0,g.nz-1.001);
  const i=Math.floor(gx),j=Math.floor(gz),fx=gx-i,fz=gz-j,H=g.h;
  // bikubisch-ähnlich weich: Catmull-Rom in beide Richtungen
  const cr=(p0,p1,p2,p3,t)=>0.5*(2*p1+(-p0+p2)*t+(2*p0-5*p1+4*p2-p3)*t*t+(-p0+3*p1-3*p2+p3)*t*t*t);
  const row=jj=>{const r=H[clamp(jj,0,g.nz-1)];const q=k=>r[clamp(k,0,g.nx-1)];return cr(q(i-1),q(i),q(i+1),q(i+2),fx);};
  let h=cr(row(j-1),row(j),row(j+1),row(j+2),fz);
  if(out>0){const t=sstep(out/18);h=h+(476-h)*t*0.8+Math.sin(x*0.0011)*Math.cos(z*0.0013)*25*t;}
  return h;}
function ulmHeight(x,z){let h=ulmDem(x,z)-UY0;
  const R=riverDist(x,z),rd=R.d;
  if(R.lake){const sd=rd-RIVER_HW;if(sd<6){const bed=R.wy-1.3,t=sstep((sd+4)/10);h=bed+(Math.max(h,R.wy+0.5)-bed)*t;}} // See: flaches Becken, Ufer knapp über dem Wasser
  else if(rd<RIVER_HW+40){const bed=R.wy-2.5,t=sstep((rd-RIVER_HW+4)/40);h=bed+(Math.max(h,R.wy+1.2)-bed)*t;}
  return h;}
// Stadtviertel (Bebauungsdichte und Charakter)
const ULM_ZONES=[
  // typ, lon, lat, rx, rz, dichte
  ['alt',9.9925,48.3978,650,330,1.0],['city',9.9975,48.4030,460,330,0.9],['city',10.0015,48.3990,320,260,0.85],
  ['city',9.9880,48.4035,650,300,0.95],['city',9.9740,48.3975,700,450,0.9],['city',10.0080,48.4030,450,350,0.85],['city',9.9990,48.3900,800,420,0.85],['city',9.9850,48.3925,260,200,0.8],
  ['sub',9.9530,48.3975,650,450,0.75],['sub',9.9650,48.4140,900,480,0.65],['sub',9.9450,48.4110,500,400,0.5],['sub',9.9640,48.3995,500,400,0.7],['sub',9.9640,48.3880,600,350,0.65],['sub',9.9900,48.4090,450,250,0.65],['sub',10.0090,48.4120,500,350,0.65],
  ['sub',10.0230,48.4210,650,450,0.6],['city',10.0012,48.3952,560,250,0.9],['sub',10.0100,48.3820,800,500,0.65],['sub',9.9900,48.3790,650,400,0.6],['sub',9.9700,48.4060,420,220,0.55],['sub',10.0330,48.3930,500,450,0.5],
  ['ind',9.9520,48.3735,950,330,0.8],['ind',10.0260,48.3990,420,260,0.7],
];
const ULM_NOBUILD=[ // Parks, Wälder, Freiflächen: lon, lat, Radius
  [10.0165,48.4045,520],[9.9955,48.3912,200],[9.9975,48.4043,95],[9.9826,48.4122,210],[9.9524,48.3847,230],[10.0022,48.4176,160],
  [9.9370,48.3830,700],[9.9350,48.4205,450],[9.9600,48.4300,380],[10.0120,48.4220,260],[9.9640,48.4235,330],[9.9560,48.4232,330],[9.9880,48.4105,160]];
let ZONEXY=null,NOBXY=null;
let ZONEG=null;
function ulmZone(x,z){if(!ZONEXY){ZONEXY=ULM_ZONES.concat(ULM_DATA.zones||[]).map(([t,lo,la,rx,rz,d,n])=>{const p=ulmLL(lo,la);return {t,x:p[0],z:p[1],rx,rz,d,n};});NOBXY=ULM_NOBUILD.map(([lo,la,r])=>{const p=ulmLL(lo,la);return {x:p[0],z:p[1],r};});
    // Raster (500 m): welche Zonen kommen hier überhaupt in Frage
    ZONEG=new Map();for(const zn of ZONEXY){for(let i=Math.floor((zn.x-zn.rx*1.15)/500);i<=Math.floor((zn.x+zn.rx*1.15)/500);i++)for(let j=Math.floor((zn.z-zn.rz*1.15)/500);j<=Math.floor((zn.z+zn.rz*1.15)/500);j++){const k=i*10000+j;if(!ZONEG.has(k))ZONEG.set(k,[]);ZONEG.get(k).push(zn);}}}
  const L=ZONEG.get(Math.floor(x/500)*10000+Math.floor(z/500));if(!L)return {t:null,d:0};
  let best=null,bv=0;for(const zn of L){const e=Math.hypot((x-zn.x)/zn.rx,(z-zn.z)/zn.rz);const v=zn.d*(1-sstep((e-0.75)/0.35));if(v>bv){bv=v;best=zn;}}
  for(const nb of NOBXY){const d=Math.hypot(x-nb.x,z-nb.z);if(d<nb.r)bv*=sstep((d-nb.r*0.75)/(nb.r*0.25));}
  return {t:best?best.t:null,d:bv,n:best&&bv>0?best.n||null:null};}
// Kern = Gebiet des ursprünglichen Höhenrasters (Innenstadt mit allen Wahrzeichen); dazu kommt die Umgebung der Route
const ULM_CORE={x0:-4619,x1:4250,z0:-3703,z1:2664};
function buildRouteUlm(){
  ULM=ULM_DATA;ROUTE=ULM.routes.find(r=>r.id===ROUTE_ID)||ULM.routes[0];
  {let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(let i=0;i<ROUTE.x.length;i++){x0=Math.min(x0,ROUTE.x[i]);x1=Math.max(x1,ROUTE.x[i]);z0=Math.min(z0,ROUTE.z[i]);z1=Math.max(z1,ROUTE.z[i]);}
    const C=ULM_CORE;ULM.area={x0:Math.min(C.x0-2600,x0-2500),x1:Math.max(C.x1+2600,x1+2500),z0:Math.min(C.z0-2600,z0-2500),z1:Math.max(C.z1+2600,z1+2500)};}
  const R=ROUTE,n0=R.x.length,cum=[0];for(let i=1;i<n0;i++)cum.push(cum[i-1]+Math.hypot(R.x[i]-R.x[i-1],R.z[i]-R.z[i-1]));
  // geschlossene Runde: letztes Stück zurück zum Start
  const close=Math.hypot(R.x[0]-R.x[n0-1],R.z[0]-R.z[n0-1]);L=cum[n0-1]+close;N=Math.round(L/4);ds=L/N;
  RX=new Float32Array(N);RZ=new Float32Array(N);RH=new Float32Array(N);RNAME=new Array(N);
  let j=0;const segs=R.segs;let si=0;
  for(let i=0;i<N;i++){const d=i*ds;while(j<n0-2&&cum[j+1]<d)j++;
    let x,z,h;if(d<=cum[n0-1]){const t=(d-cum[j])/(cum[j+1]-cum[j]||1);x=R.x[j]+(R.x[j+1]-R.x[j])*t;z=R.z[j]+(R.z[j+1]-R.z[j])*t;h=R.h[j]+(R.h[j+1]-R.h[j])*t;}
    else{const t=(d-cum[n0-1])/close;x=R.x[n0-1]+(R.x[0]-R.x[n0-1])*t;z=R.z[n0-1]+(R.z[0]-R.z[n0-1])*t;h=R.h[n0-1]+(R.h[0]-R.h[n0-1])*t;}
    RX[i]=x;RZ[i]=z;RH[i]=h-UY0;while(si<segs.length-1&&segs[si+1][0]<=j)si++;RNAME[i]=segs[si][1];}
  RH=denoiseHeights(RH,ds);
  REV=!!revStore()[revKey()];if(REV)reverseArrays(RX,RZ,RH,RNAME);
  RG=new Float32Array(N);RTX=new Float32Array(N);RTZ=new Float32Array(N);LAPCLIMB=0;MAXH=0;
  for(let i=0;i<N;i++){const a=(i-2+N)%N,b=(i+2)%N;RG[i]=(RH[b]-RH[a])/(4*ds);const tx=RX[b]-RX[a],tz=RZ[b]-RZ[a],l=Math.hypot(tx,tz)||1;RTX[i]=tx/l;RTZ[i]=tz/l;
    const dh=RH[(i+1)%N]-RH[i];if(dh>0)LAPCLIMB+=dh;if(RH[i]>MAXH){MAXH=RH[i];KOM_I=i;}
    const key=hkey(Math.floor(RX[i]/CELL),Math.floor(RZ[i]/CELL));if(!HASH.has(key))HASH.set(key,[]);HASH.get(key).push(i);}
  RG=smoothCirc(RG,3);
  ulmInit();CLIMBS=REV?detectClimbs():(ROUTE.climbs||[]).map(c=>({...c,key:'ulm_'+c.name}));
}
let RNAME=null;
/* ---- Gelände ---- */
/* ---- Felder (Ulm): Feld-Raster schräg zur Nord-Süd-Achse, je Feld Art, Reihenrichtung und Feldwege ---- */
// Arten: 0 Wiese, 1 Getreide, 2 Mais, 3 Acker (gepflügt), 4 Raps, 5 gemähte Wiese – Farbe je Jahreszeit (SEAS.doy)
const FIELD={tex:null,off:new THREE.Vector2(),size:new THREE.Vector2(1,1),k:new THREE.Vector4(),col:[1,2,3,4,5].map(()=>new THREE.Color())};
function fieldCell(fx,fz){const r=mulberry32(fx*7919+fz*104729),a=r(),t=a<0.22?0:a<0.48?1:a<0.66?2:a<0.78?3:a<0.9?4:5;return {t,dir:r()<0.5?0:1,path:(r()<0.22?1:0)+(r()<0.22?2:0)};}
function fieldAt(x,z){const fx=Math.floor((x*0.8+z*0.35)/170),fz=Math.floor((z*0.8-x*0.35)/120);return fieldCell(fx,fz);}
function fieldColor(t,c){const d=SEAS.doy,L=(a,b,f)=>c.set(a).lerp(new THREE.Color(b),clamp(f,0,1));
  if(t===1){if(d<60||d>=335)c.set(0x6f7f45);else if(d<150)L(0x6a9a3a,0x7aa840,(d-60)/90);else if(d<180)L(0x7aa840,0xb8ae52,(d-150)/30);else if(d<215)L(0xb8ae52,0xd6b85a,(d-180)/35);
    else if(d<270)c.set(0xc8b682);else L(0x8a7650,0x7d8a48,(d-270)/60);}
  else if(t===2){if(d<130||d>=310)c.set(0x7d6a4c);else if(d<170)L(0x80704c,0x6f8f3a,(d-130)/40);else if(d<275)c.set(0x4f7f2f);else c.set(0xa89062);}
  else if(t===3){if(d>=160&&d<240)c.set(0x8a8a50);else c.set(0x7a5e40);}
  else if(t===4){if(d<92||d>=245)c.set(0x5f8f3a);else if(d<138)c.set(0xe2cc2a);else if(d<185)c.set(0x6a8a3a);else if(d<215)c.set(0xb8a070);else c.set(0x7a6a4c);}
  else if(t===5)c.set(0x6a9a44);else c.set(0x5a8a3c);
  return c;}
// Reihen-Kontrast je Art nach Jahreszeit (Getreide, Mais, Acker, Raps)
// Jahreszeit-Tönung wie beim übrigen Gelände (Schnee, Winter stumpf, Herbst gelblicher, Frühling frischer)
function seasonTint(c,k=1){const t=new THREE.Color();if(SEAS.snow)c.lerp(t.setRGB(0.86,0.89,0.94),0.9*k);else if(SEAS.k==='winter')c.lerp(t.setRGB(0.5,0.5,0.38),0.38*k);
  else if(SEAS.au)c.lerp(t.setRGB(0.56,0.55,0.3),0.16*SEAS.au*k);else if(SEAS.fresh)c.lerp(t.setRGB(0.42,0.66,0.26),0.2*SEAS.fresh*k);return c;}
function fieldK(){FIELD.col.forEach((c,i)=>seasonTint(fieldColor(i+1,c)));const d=SEAS.doy;FIELD.k.set(d>=215&&d<270?0.1:0.06,d>=150&&d<275?0.22:0.17,0.25,0.05);}
function fieldTexture(){const A=ULM.area,cs=[[A.x0,A.z0],[A.x1,A.z0],[A.x0,A.z1],[A.x1,A.z1]];let u0=1e9,u1=-1e9,v0=1e9,v1=-1e9;
  for(const [x,z] of cs){const u=Math.floor((x*0.8+z*0.35)/170),v=Math.floor((z*0.8-x*0.35)/120);u0=Math.min(u0,u);u1=Math.max(u1,u);v0=Math.min(v0,v);v1=Math.max(v1,v);}
  const W=u1-u0+1,H=v1-v0+1,D=new Uint8Array(W*H*4);
  for(let j=0;j<H;j++)for(let i=0;i<W;i++){const f=fieldCell(u0+i,v0+j),k=(j*W+i)*4;D[k]=f.t;D[k+1]=f.dir*255;D[k+2]=f.path;D[k+3]=255;}
  const t=new THREE.DataTexture(D,W,H,THREE.RGBAFormat);t.minFilter=t.magFilter=THREE.NearestFilter;t.generateMipmaps=false;t.needsUpdate=true;
  FIELD.tex=t;FIELD.off.set(u0,v0);FIELD.size.set(W,H);fieldK();return t;}
// Gelände-Material Ulm: Detailtextur (wie detailBlend) + Feldreihen, Fahrgassen und Feldwege im Shader (Attribut fld = wie sehr hier Feld ist)
function fieldBlend(mat){mat.userData.obc=true;mat.customProgramCacheKey=()=>'fld1';fieldTexture();
  mat.onBeforeCompile=sh=>{Object.assign(sh.uniforms,{fTex:{value:FIELD.tex},fOff:{value:FIELD.off},fSize:{value:FIELD.size},uK:{value:FIELD.k}});FIELD.col.forEach((c,i)=>sh.uniforms['uF'+(i+1)]={value:c});
    sh.vertexShader='attribute float fld;\nvarying float vFld;\nvarying vec3 vWp;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vFld=fld;vWp=(modelMatrix*vec4(position,1.0)).xyz;');
    sh.fragmentShader='uniform sampler2D fTex;\nuniform vec2 fOff,fSize;\nuniform vec4 uK;\nuniform vec3 uF1,uF2,uF3,uF4,uF5;\nvarying float vFld;\nvarying vec3 vWp;\n'+sh.fragmentShader.replace('#include <map_fragment>',`vec3 tcol=vec3(1.0);
#ifdef USE_MAP
  vec4 texelColor=texture2D(map,vUv);vec4 tc2=texture2D(map,vUv*0.143+vec2(0.37,0.11));
  texelColor=mapTexelToLinear(texelColor*mix(vec4(1.0),tc2*1.18,0.55));diffuseColor*=texelColor;tcol=texelColor.rgb;
#endif`).replace('#include <color_fragment>',`#include <color_fragment>
  if(vFld>0.01){vec2 p=vWp.xz,q=vec2((p.x*0.8+p.y*0.35)/170.0,(p.y*0.8-p.x*0.35)/120.0),cl=floor(q);vec4 F=texture2D(fTex,(cl-fOff+0.5)/fSize);
    float ty=floor(F.r*255.0+0.5),dist=length(cameraPosition-vWp),ac=F.g>0.5?(p.x*0.8+p.y*0.35)/0.873:(p.y*0.8-p.x*0.35)/0.873;
    float per=ty<0.5?0.0:ty<1.5?0.3:ty<2.5?0.75:ty<3.5?0.4:ty<4.5?0.5:3.2,k=ty<0.5?0.0:ty<1.5?uK.x:ty<2.5?uK.y:ty<3.5?uK.z:ty<4.5?uK.w:0.07;
#if __VERSION__>=300
    float fw=per>0.0?1.0-smoothstep(0.18,0.4,fwidth(ac)/per):0.0; // Reihen nur, solange sie mehrere Pixel breit sind (sonst Moiré)
#else
    float fw=1.0-smoothstep(per*35.0,per*80.0,dist);
#endif
    float st=per>0.0?sin(ac*6.2832/per)*fw:0.0;
    float tram=ty>0.5&&ty<1.5?(1.0-smoothstep(0.15,0.45,abs(mod(ac,18.0)-9.0)))*(1.0-smoothstep(200.0,600.0,dist)):0.0;
    vec3 fc=ty<1.5?uF1:ty<2.5?uF2:ty<3.5?uF3:ty<4.5?uF4:uF5;if(ty>0.5)diffuseColor.rgb=mix(diffuseColor.rgb,tcol*fc,vFld*0.92); // Feldfarbe mit scharfer Kante
    diffuseColor.rgb*=1.0+vFld*(k*st-tram*0.16);
    vec2 fr=fract(q)*vec2(170.0,120.0)*0.873;float pb=floor(F.b*255.0+0.5);
    float pu=mod(pb,2.0)>0.5?1.0-smoothstep(1.1,1.7,fr.x):0.0,pv=pb>1.5?1.0-smoothstep(1.1,1.7,fr.y):0.0;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.74,0.69,0.58),max(pu,pv)*vFld*(1.0-smoothstep(300.0,900.0,dist)));}`);};
  return mat;}
function buildTerrainUlm(){
  const A=ULM.area,x0=A.x0,x1=A.x1,z0=A.z0,z1=A.z1;
  const W=x1-x0,H=z1-z0,res=S.quality==='high'?24:S.quality==='medium'?34:48,SX=Math.round(W/res),SZ=Math.round(H/res),dx=W/SX,dz=H/SZ;
  // Entlang der Strecke feineres Netz (6–8 m statt 24–48 m), sonst schneiden grobe Dreiecke in Kehren und Hanglagen
  // über die Fahrbahn. Kanten zu groben Nachbarzellen werden linear gehalten, damit keine Risse entstehen.
  const fr=S.quality==='low'?8:6,sub=Math.max(2,Math.round(Math.max(dx,dz)/fr)),fine=new Uint8Array(SX*SZ),FINE=new Map();
  for(let j=0;j<SZ;j++)for(let i=0;i<SX;i++){const cx=x0+(i+0.5)*dx,cz=z0+(j+0.5)*dz,hd=Math.hypot(dx,dz)*0.5;if(nearestRoad(cx,cz,hd+16))fine[j*SX+i]=1;
    else if(LAKEG&&S.quality!=='low'){const k=lakeDist(cx,cz);if(k&&Math.abs(k.sd)<hd+8&&nearestRoad(cx,cz,S.quality==='high'?450:250))fine[j*SX+i]=1;}} // Seeufer nahe der Strecke fein, sonst verdeckt das grobe Netz das Wasser
  const isFine=(i,j)=>i>=0&&j>=0&&i<SX&&j<SZ&&fine[j*SX+i]===1;
  const hAt=(x,z)=>{const nr=nearestRoad(x,z,70),rd=riverDist(x,z).d;
    // unter den Brücken kein Damm: dort bleibt das Flussbett frei
    const uh=ulmHeight(x,z),bh=blendRoad(uh,nr),rw=sstep((rd-RIVER_HW-2)/22);let h=uh+(bh-uh)*rw;
    // unter der Fahrbahn eine flache Mulde, daneben höchstens 35 % Anstieg – gemessen an allen nahen Streckenpunkten
    // (in Kehren liegt der untere Ast sonst unter dem Hang des oberen); die Straße hat seitliche Blenden (buildRoad)
    if(nr&&nr.d<30){const ix=Math.floor(x/CELL),iz=Math.floor(z/CELL);for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){const arr=HASH.get(hkey(ix+a,iz+b));if(!arr)continue;
      for(const k of arr){const d=Math.hypot(RX[k]-x,RZ[k]-z);if(d<30)h=Math.min(h,RH[k]-1.25+0.35*Math.max(0,d-4)+sstep((d-22)/8)*50);}}}
    return h;};
  const P=[],UV=[],IDX=[];let nv=0;
  const vtx=(x,z,h)=>{P.push(x,h,z);UV.push((x-x0)/W,(z-z0)/H);return nv++;};
  const CY=new Float32Array((SX+1)*(SZ+1));for(let j=0;j<=SZ;j++)for(let i=0;i<=SX;i++){const x=x0+i*dx,z=z0+j*dz;CY[j*(SX+1)+i]=hAt(x,z);vtx(x,z,CY[j*(SX+1)+i]);}
  const C=(i,j)=>j*(SX+1)+i;
  for(let j=0;j<SZ;j++)for(let i=0;i<SX;i++){
    if(!fine[j*SX+i]){const a=C(i,j),b=C(i,j+1),c=C(i+1,j+1),d=C(i+1,j);IDX.push(a,b,d,b,c,d);continue;}
    const n=sub,Y=new Float32Array((n+1)*(n+1)),base=nv,ca=CY[C(i,j)],cb=CY[C(i,j+1)],cc=CY[C(i+1,j+1)],cd=CY[C(i+1,j)];
    for(let v=0;v<=n;v++)for(let u=0;u<=n;u++){const x=x0+(i+u/n)*dx,z=z0+(j+v/n)*dz,fu=u/n,fv=v/n;let h;
      // Rand zu einer groben Zelle: genau wie deren Kante (linear zwischen den Ecken)
      if(u===0&&!isFine(i-1,j))h=ca+(cb-ca)*fv;else if(u===n&&!isFine(i+1,j))h=cd+(cc-cd)*fv;
      else if(v===0&&!isFine(i,j-1))h=ca+(cd-ca)*fu;else if(v===n&&!isFine(i,j+1))h=cb+(cc-cb)*fu;
      else if((u===0||u===n)&&(v===0||v===n))h=CY[C(i+u/n,j+v/n)];else h=hAt(x,z);
      Y[v*(n+1)+u]=h;vtx(x,z,h);}
    for(let v=0;v<n;v++)for(let u=0;u<n;u++){const a=base+v*(n+1)+u,b=a+(n+1),c=b+1,d=a+1;IDX.push(a,b,d,b,c,d);}
    FINE.set(j*SX+i,Y);}
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(P,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(UV,2));
  geo.setIndex(nv>65535?new THREE.Uint32BufferAttribute(IDX,1):new THREE.Uint16BufferAttribute(IDX,1));
  TERR={x0,z0,dx,dz,nx:SX+1,nz:SZ+1,Y:CY,sub,FINE,SX};
  geo.computeVertexNormals();
  const pos=geo.attributes.position,near=new Float32Array(pos.count),vnear=new Float32Array(pos.count),rdist=new Float32Array(pos.count);
  for(let i=0;i<pos.count;i++){const x=pos.getX(i),z=pos.getZ(i),nr=nearestRoad(x,z,70);near[i]=nr?nr.d:99;rdist[i]=riverDist(x,z).d;const vr=nearVRoad(x,z,30);vnear[i]=vr?vr.d:99;}
  const nor=geo.attributes.normal,cols=new Float32Array(pos.count*3),FLD=new Float32Array(pos.count),c=new THREE.Color(),t=new THREE.Color();
  for(let i=0;i<pos.count;i++){const x=pos.getX(i),z=pos.getZ(i),h=pos.getY(i),ny=nor.getY(i),p=patch(x,z),zn=ulmZone(x,z);
    // Felder außerhalb der Stadt: Art und Farbe je Feld (fieldAt), Reihen und Wege macht der Shader (fieldBlend)
    const fa=fieldAt(x,z);fieldColor(fa.t,c);c.offsetHSL(0,0,p*0.025);t.setRGB(0.34+p*0.05,0.52+p*0.06,0.24);c.lerp(t,fa.t===0?0.6:0.12);
    FLD[i]=(1-sstep(zn.d*2.2))*sstep((ny-0.9)/0.05)*sstep((near[i]-11)/5)*sstep((vnear[i]-7)/4)*sstep((rdist[i]-RIVER_HW-14)/12);
    c.lerp(t,0.5*(1-FLD[i])); // wo kein Feld ist (Ränder, Hänge, Ufer): Wiese
    // Stadt: versiegelter Boden
    const u=zn.d;t.setRGB(0.52,0.50,0.47);c.lerp(t,sstep(u*1.3)*0.85);
    if(zn.t==='sub')c.lerp(t.setRGB(0.42,0.52,0.32),0.35*u);
    // Steilhänge dunkler (Wald)
    c.lerp(t.setRGB(0.22,0.36,0.17),sstep((0.93-ny)/0.08)*0.7);
    // Ufer
    if(rdist[i]<RIVER_HW+30)c.lerp(t.setRGB(0.40,0.50,0.30),1-sstep((rdist[i]-RIVER_HW)/30));
    if(near[i]<11)c.lerp(t.setRGB(0.50,0.48,0.44),0.7*(1-sstep((near[i]-7)/4)));
    if(vnear[i]<9)c.lerp(t.setRGB(0.36,0.37,0.39),0.9*(1-sstep((vnear[i]-5.5)/3.5)));
    // Jahreszeit: Schnee (nicht auf Straßen und Wegen), sonst Winter stumpf, Herbst etwas gelber, Frühling frischer
    if(SEAS.snow)c.lerp(t.setRGB(0.86,0.89,0.94),sstep((ny-0.5)/0.3)*(near[i]<7?0.25:vnear[i]<6?0.45:0.9-0.3*sstep(u*1.3)));
    else if(SEAS.k==='winter')c.lerp(t.setRGB(0.5,0.5,0.38),0.38);
    else if(SEAS.au)c.lerp(t.setRGB(0.56,0.55,0.3),0.16*SEAS.au);
    else if(SEAS.fresh)c.lerp(t.setRGB(0.42,0.66,0.26),0.2*SEAS.fresh);
    cols[i*3]=c.r;cols[i*3+1]=c.g;cols[i*3+2]=c.b;}
  geo.setAttribute('color',new THREE.BufferAttribute(cols,3));geo.setAttribute('fld',new THREE.BufferAttribute(FLD,1));
  const detail=grassDetailTex();detail.repeat.set(W/7,H/7);
  const mesh=new THREE.Mesh(geo,fieldBlend(new THREE.MeshStandardMaterial({vertexColors:true,map:detail,roughness:1})));mesh.receiveShadow=true;scene.add(mesh);
  // äußerer Boden bis zum Horizont – unter dem tiefsten Gelände (flussabwärts liegt das Donautal tiefer als in Ulm)
  let ymin=WATER_Y-6.5;for(let i=1;i<P.length;i+=3)ymin=Math.min(ymin,P[i]-3);
  const outer=new THREE.Mesh(new THREE.PlaneGeometry(60000,60000),new THREE.MeshStandardMaterial({color:SEAS.snow?0xdfe4ea:SEAS.k==='winter'?0x76805a:0x6f8a52,roughness:1}));outer.rotation.x=-Math.PI/2;outer.position.y=ymin;scene.add(outer);
}
/* ---- Donau ---- */
function buildRiverUlm(){
  const P=[],E=[],I=[];
  ULM.rivers.forEach((rv,ri)=>{const r=rv.p,R=RIVW[ri],o=P.length/3;
    for(let i=0;i<r.length;i++){const a=r[Math.max(0,i-1)],b=r[Math.min(r.length-1,i+1)];let tx=b[0]-a[0],tz=b[1]-a[1];const l=Math.hypot(tx,tz)||1;tx/=l;tz/=l;
      for(const s of [-1,-0.5,0,0.5,1]){const w=(s>0?R.p[i]:R.m[i])+Math.min(2,R.p[i]*0.3);P.push(r[i][0]-tz*s*w,R.y[i],r[i][1]+tx*s*w);E.push(Math.abs(s));}
      if(i<r.length-1)for(let k=0;k<4;k++){const q=o+i*5+k;I.push(q,q+5,q+1,q+1,q+5,q+6);}}});
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('edge',new THREE.Float32BufferAttribute(E,1));g.setIndex(I);
  const m=new THREE.ShaderMaterial({fog:false,side:THREE.DoubleSide,
    uniforms:{time:{value:0},sunDir:{value:SUN_DIR},deep:{value:new THREE.Color(0x3b6a6a)},shallow:{value:new THREE.Color(0x5f8f7f)},skyCol:{value:new THREE.Color(0xa7cfec)},fogColor:{value:HORIZON},fogDensity:{value:FOG_DENS}},
    vertexShader:'attribute float edge;varying float vE;varying vec3 wp;void main(){vE=edge;vec4 w=modelMatrix*vec4(position,1.0);wp=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader:`uniform float time,fogDensity;uniform vec3 sunDir,deep,shallow,skyCol,fogColor;varying vec3 wp;varying float vE;
      float H(vec2 p){float t=time;return sin(dot(p,vec2(0.09,0.03))+t*1.3)*0.25+sin(dot(p,vec2(-0.05,0.11))+t*1.7)*0.18+sin(dot(p,vec2(0.27,0.19))+t*2.6)*0.07+sin(dot(p,vec2(-0.6,0.45))+t*3.9)*0.03;}
      void main(){vec2 p=wp.xz+vec2(time*0.9,time*0.5);float dist=length(cameraPosition-wp),e=0.5,fade=1.0-smoothstep(200.0,2500.0,dist);
        vec2 gr=vec2(H(p+vec2(e,0.0))-H(p-vec2(e,0.0)),H(p+vec2(0.0,e))-H(p-vec2(0.0,e)))/(2.0*e);
        vec3 n=normalize(vec3(-gr.x*fade*1.4,1.0,-gr.y*fade*1.4));vec3 v=normalize(cameraPosition-wp);
        float fres=pow(1.0-max(dot(n,v),0.0),4.0);vec3 wc=mix(deep,shallow,smoothstep(0.55,1.0,vE));
        vec3 col=mix(wc,skyCol,0.12+fres*0.7);vec3 r=reflect(-v,n);col+=vec3(1.0,0.95,0.85)*pow(max(dot(r,sunDir),0.0),200.0)*1.3;
        col=mix(col,vec3(0.9,0.93,0.92),smoothstep(0.86,1.0,vE)*0.35);
        float f=1.0-exp(-pow(fogDensity*dist,2.0));col=mix(col,fogColor,f);gl_FragColor=vec4(col,1.0);}`});
  water=new THREE.Mesh(g,m);water.renderOrder=1;scene.add(water);
  // Seen: flache Wasserfläche auf ihrem Wasserspiegel (das Gelände ist darunter ausgehoben, s. ulmHeight)
  const A=ULM.area,LP=[],LE=[];for(const L of LAKES){if(L.x1<A.x0||L.x0>A.x1||L.z1<A.z0||L.z0>A.z1)continue;
    const tris=THREE.ShapeUtils.triangulateShape(L.P.map(q=>new THREE.Vector2(q[0],q[1])),[]);for(const t of tris)for(const k of t){LP.push(L.P[k][0],L.y,L.P[k][1]);LE.push(0.62);}}
  if(LP.length){const lg=new THREE.BufferGeometry();lg.setAttribute('position',new THREE.Float32BufferAttribute(LP,3));lg.setAttribute('edge',new THREE.Float32BufferAttribute(LE,1));
    const lm=new THREE.Mesh(lg,m);lm.renderOrder=1;scene.add(lm);}
}
/* ---- Gebäude-Bausteine ---- */
function facadeBox(){const g=new THREE.BoxGeometry(1,1,1);g.translate(0,0.5,0);const uv=g.attributes.uv;
  for(let i=8;i<16;i++)uv.setXY(i,0.04,0.96);return g;}
function gableGeo(){const g=new THREE.BufferGeometry();
  const v=[-.5,0,-.5, .5,0,-.5, 0,1,-.5,  .5,0,.5, -.5,0,.5, 0,1,.5,
    -.5,0,-.5, 0,1,-.5, 0,1,.5, -.5,0,-.5, 0,1,.5, -.5,0,.5,   .5,0,-.5, .5,0,.5, 0,1,.5, .5,0,-.5, 0,1,.5, 0,1,-.5];
  g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.computeVertexNormals();
  const uv=[];for(let i=0;i<v.length/3;i++){const x=v[i*3],y=v[i*3+1],z=v[i*3+2];if(i<6)uv.push(0.042,0.978);else uv.push((z+0.5)*12,y*10+Math.abs(x)*0.01);}g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));return g;}
// Instanzen in Kacheln (wie die Vegetation), damit nur Sichtbares gezeichnet wird
function chunkedInstances(geo,mat,items,opts={}){const buckets=new Map(),out=[];
  for(const it of items){const k=Math.floor(it.x/CHUNK)+'|'+Math.floor(it.z/CHUNK);if(!buckets.has(k))buckets.set(k,{cx:(Math.floor(it.x/CHUNK)+0.5)*CHUNK,cz:(Math.floor(it.z/CHUNK)+0.5)*CHUNK,a:[]});buckets.get(k).a.push(it);}
  const dm=new THREE.Object3D(),col=new THREE.Color();
  for(const b of buckets.values()){let y0=1e9,y1=-1e9;for(const it of b.a){y0=Math.min(y0,it.y);y1=Math.max(y1,it.y+it.sy);}
    const m=new THREE.InstancedMesh(shareGeo(geo,(y0+y1)/2,CHUNK*0.75+(y1-y0)/2+30),mat,b.a.length);m.position.set(b.cx,0,b.cz);
    b.a.forEach((it,i)=>{dm.position.set(it.x-b.cx,it.y,it.z-b.cz);dm.rotation.set(it.rx||0,it.ry||0,0,'YXZ');dm.scale.set(it.sx,it.sy,it.sz);dm.updateMatrix();m.setMatrixAt(i,dm.matrix);col.set(it.c);m.setColorAt(i,col);});
    if(opts.fst)m.geometry.setAttribute('fst',new THREE.InstancedBufferAttribute(new Float32Array(b.a.map(it=>it.f||0)),1));
    m.castShadow=opts.shadow!==false;m.receiveShadow=true;scene.add(m);CULLS.push(m);out.push(m);}return out;}
/* ---- Stadt ---- */
let LANDMARK_FOOT=[];
function footFree(x,z,pad){for(const f of LANDMARK_FOOT){if(Math.abs(x-f.x)<f.hx+pad&&Math.abs(z-f.z)<f.hz+pad)return false;}return true;}
function roadDir(x,z){const nr=nearestRoad(x,z,70),vr=nearVRoad(x,z,70);
  if(nr&&(!vr||nr.d<vr.d))return Math.atan2(RTX[nr.i],RTZ[nr.i]);if(vr)return Math.atan2(vr.s.tx,vr.s.tz);return null;}
const MAPBLD=[];
// Grundrisse mit Dachhöhe für die Kamera: steht ein Haus zwischen Kamera und Fahrer, rückt die Kamera näher heran
const CAMOCC=new Map(),CAMC=10;
function camOccAdd(P,top){let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(const p of P){x0=Math.min(x0,p[0]);x1=Math.max(x1,p[0]);z0=Math.min(z0,p[1]);z1=Math.max(z1,p[1]);}
  if(x1-x0>300||z1-z0>300)return;const o={P,top};for(let i=Math.floor(x0/CAMC);i<=Math.floor(x1/CAMC);i++)for(let j=Math.floor(z0/CAMC);j<=Math.floor(z1/CAMC);j++){const k=i*100000+j;if(!CAMOCC.has(k))CAMOCC.set(k,[]);CAMOCC.get(k).push(o);}}
function camBlocked(x,z,y){const L=CAMOCC.get(Math.floor(x/CAMC)*100000+Math.floor(z/CAMC));if(!L)return false;
  for(const o of L){if(o.top<y)continue;const P=o.P;let c=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const a=P[i],b=P[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])c=!c;}if(c)return true;}return false;}
// steht hier ein Haus (Grundrisse in CAMOCC: echte und ausgedachte Häuser, Wahrzeichen)? pad = Abstand rundum, z. B. Kronenradius
function houseAt(x,z,pad=0){const y=standH(x,z)+0.5;if(camBlocked(x,z,y))return true;
  if(pad)for(let k=0;k<6;k++){const a=k*1.0472;if(camBlocked(x+Math.cos(a)*pad,z+Math.sin(a)*pad,y+1.5))return true;}return false;}
function rectPoly(cx,cz,ry,sx,sz){const c=Math.cos(ry),s=Math.sin(ry);return [[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>[cx+c*u*sx/2+s*v*sz/2,cz-s*u*sx/2+c*v*sz/2]);}
// Belegungsraster (2 m), damit Häuser sich nicht überlappen
const OCC=new Set(),OCCS=2;
function rectPts(cx,cz,ry,sx,sz,shrink,cb){const ax=Math.cos(ry),az=-Math.sin(ry),bx=Math.sin(ry),bz=Math.cos(ry),hx=sx/2-shrink,hz=sz/2-shrink;
  for(let u=-hx;u<=hx+0.01;u+=1.6)for(let v=-hz;v<=hz+0.01;v+=1.6){if(cb(cx+ax*u+bx*v,cz+az*u+bz*v)===false)return false;}return true;}
function occFree(cx,cz,ry,sx,sz){return rectPts(cx,cz,ry,sx,sz,0.6,(x,z)=>!OCC.has(Math.floor(x/OCCS)+'|'+Math.floor(z/OCCS)));}
function occMark(cx,cz,ry,sx,sz){rectPts(cx,cz,ry,sx,sz,0.2,(x,z)=>{OCC.add(Math.floor(x/OCCS)+'|'+Math.floor(z/OCCS));});}
function cornersClear(cx,cz,ry,sx,sz,clr){const ax=Math.cos(ry),az=-Math.sin(ry),bx=Math.sin(ry),bz=Math.cos(ry);
  // Umriss alle ≤ 4 m abtasten (lange Wände ragten sonst zwischen Ecke und Mitte an die Fahrbahn), dazu die Mitte
  const nu=Math.max(2,Math.ceil(sx/4)),nv=Math.max(2,Math.ceil(sz/4)),P=[[0,0]];for(let i=0;i<=nu;i++){const u=-1+2*i/nu;P.push([u,-1],[u,1]);}for(let j=1;j<nv;j++){const v=-1+2*j/nv;P.push([-1,v],[1,v]);}
  for(const [u,v] of P){const x=cx+ax*u*sx/2+bx*v*sz/2,z=cz+az*u*sx/2+bz*v*sz/2;
    if(nearestRoad(x,z,clr)||nearVRoad(x,z,clr-1.2)||riverDist(x,z).d<RIVER_HW+10||!footFree(x,z,2))return false;}return true;}
function buildCityUlm(){
  const rng=mulberry32(1234),R=(a,b)=>a+rng()*(b-a),pick=a=>a[Math.floor(rng()*a.length)];
  const kinds=['alt','city','sub','ind','shop','fach'];
  const items={};for(const k of kinds)items[k]=[];const roofs=[];
  const roofCols=ROOF_COLS;
  // Fassadenstil je Haus (Atlas wie bei den echten Häusern; +8 = Laden im Erdgeschoss)
  const styleOf=(k,h)=>{const r=rng();if(k==='fach')return FST.fach;if(k==='ind')return FST.halle;if(k==='shop')return 8+(r<0.6?FST.alt:FST.laeden);
    if(k==='alt')return r<0.35?FST.alt:r<0.7?FST.laeden:r<0.88?FST.nach:FST.fach;
    if(k==='city')return h>15?(r<0.6?FST.block:FST.buero):r<0.4?FST.nach:r<0.7?FST.block:FST.alt;
    return r<0.5?FST.nach:r<0.8?FST.laeden:FST.alt;};
  const P=ULM.places,fisch=[P.schiefeshaus[0]+30,P.schiefeshaus[1]+10];
  const add=(k,cx,cz,ry,sx,sz,h,roofType)=>{ // sx: quer zur Straße, sz: entlang der Straße
    if(OSM.data&&osmCovered(cx,cz))return;
    const y=Math.min(finalHeight(cx,cz),groundAt4(cx,cz,ry,sx,sz))-0.6;
    const f=styleOf(k,h);items[k].push({x:cx,z:cz,y,sx,sy:h+0.6,sz,ry,f,c:pick(FAC_COLS[f%8])});camOccAdd(rectPoly(cx,cz,ry,sx,sz),y+h+0.6);MAPBLD.push([cx,cz,sx,sz,ry,k==='alt'||k==='fach'||k==='shop'?1:0]);occMark(cx,cz,ry,sx,sz);
    if(roofType==='giebel'){const rh=sz*R(0.6,0.85);roofs.push({x:cx,z:cz,y:y+h+0.6,sx:sz+0.7,sy:rh,sz:sx+0.6,ry:ry+Math.PI/2,c:pick(roofCols)});}
    else if(roofType==='trauf'){const rh=sx*R(0.4,0.6);roofs.push({x:cx,z:cz,y:y+h+0.6,sx:sx+0.7,sy:rh,sz:sz+0.6,ry,c:pick(roofCols)});}};
  const groundAt4=(cx,cz,ry,sx,sz)=>{let m=1e9;const ax=Math.cos(ry),az=-Math.sin(ry),bx=Math.sin(ry),bz=Math.cos(ry);for(const [u,v] of [[-1,-1],[1,-1],[-1,1],[1,1]])m=Math.min(m,finalHeight(cx+ax*u*sx*0.4+bx*v*sz*0.4,cz+az*u*sx*0.4+bz*v*sz*0.4));return m;};
  // 1) Häuserzeilen entlang der Straßen (wie in der echten Stadt: Fassaden zur Straße)
  const lines=[];{const pts=[];for(let i=0;i<N;i+=2)pts.push([RX[i],RZ[i]]);pts.push([RX[0],RZ[0]]);lines.push({p:pts,front:8.2,main:true});}
  for(const rd of ULM.vroads||[])lines.push({p:rd.p,front:(rd.w||5.5)+2.8,main:/Neue Straße|Olgastraße|Karlstraße|Frauenstraße|Hirschstraße|Bahnhofstraße|Augsburger|Wilhelm/.test(rd.n)});
  let rows=0;
  for(const ln of lines){const p=ln.p;
    for(const side of [-1,1]){let carry=R(0,6);
      for(let i=0;i<p.length-1;i++){const a=p[i],b=p[i+1],L2=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L2<0.5)continue;const tx=(b[0]-a[0])/L2,tz=(b[1]-a[1])/L2,ry=Math.atan2(tx,tz);
        let t=carry;while(t<L2){const mx=a[0]+tx*t,mz=a[1]+tz*t,zn=ulmZone(mx,mz);
          if(!zn.t||zn.d<0.3||zn.t==='ind'){t+=10;continue;}
          const inFisch=Math.hypot(mx-fisch[0],mz-fisch[1])<150;let k=zn.t==='alt'?(inFisch?'fach':(ln.main&&rng()<0.6?'shop':'alt')):zn.t==='city'?(ln.main&&rng()<0.5?'shop':'city'):'sub';
          let wAl,dep,h,gap,rt;
          if(k==='sub'){wAl=R(9,12);dep=R(9,11);h=R(5.5,8);gap=R(5,10);rt=rng()<0.5?'giebel':'trauf';}
          else if(zn.t==='alt'){wAl=R(8,13);dep=R(11,15);h=R(10,16);gap=R(0,0.6);rt=rng()<0.7?'giebel':'trauf';}
          else{wAl=R(14,24);dep=R(11,15);h=R(13,20);gap=R(0,2);rt=rng()<0.45?'trauf':'flat';}
          const off=ln.front+(k==='sub'?R(2,5):R(0,0.8))+dep/2,cx=mx+tx*wAl/2-tz*side*off,cz=mz+tz*wAl/2+tx*side*off;
          if(t+wAl<L2+3&&slopeY(cx,cz)>0.8&&cornersClear(cx,cz,ry,dep,wAl,6.3)&&occFree(cx,cz,ry,dep,wAl)){
            if(!(S.quality==='low'&&k==='sub'&&rng()<0.5)){add(k,cx,cz,ry+(rng()-0.5)*0.02,dep,wAl,h,rt);rows++;}t+=wAl+gap;}
          else t+=3;}
        carry=Math.max(0,t-L2);}}}
  // 2) Füllbebauung im Blockinneren
  const A=ULM.area,X0=A.x0+2600,X1=A.x1-2600,Z0=A.z0+2600,Z1=A.z1-2600;
  const spacing={alt:15,city:20,sub:24,ind:46};
  for(let x=X0;x<X1;x+=12)for(let z=Z0;z<Z1;z+=12){
    const zn=ulmZone(x,z);if(!zn.t||zn.d<0.08)continue;const sp=spacing[zn.t];
    if(((Math.floor(x/12)*7+Math.floor(z/12)*13)%Math.round(sp/12*sp/12))!==0&&zn.t!=='alt')continue;
    if(zn.t==='alt'&&((Math.floor(x/12)+Math.floor(z/12))%2))continue;
    if(rng()>zn.d*(zn.t==='sub'?0.75:0.95))continue;
    if(S.quality==='low'&&zn.t!=='alt'&&rng()<0.4)continue;
    const px=x+R(-4,4),pz=z+R(-4,4);
    if(nearestRoad(px,pz,14)||nearVRoad(px,pz,10))continue;
    if(riverDist(px,pz).d<RIVER_HW+22)continue;if(!footFree(px,pz,8))continue;
    if(slopeY(px,pz)<0.88&&zn.t!=='sub')continue;if(slopeY(px,pz)<0.8)continue;
    let ry=roadDir(px,pz);if(ry===null)ry=0.3;ry+=R(-0.05,0.05);
    let w,d,h,rt;
    if(zn.t==='alt'){w=R(10,15);d=R(9,14);h=R(9,15);rt=rng()<0.6?'giebel':'trauf';}
    else if(zn.t==='city'){w=R(11,15);d=R(14,26);h=R(13,20);rt=rng()<0.35?'trauf':'flat';}
    else if(zn.t==='sub'){w=R(8.5,12);d=R(8.5,12);h=R(5.5,8.5);rt=rng()<0.5?'giebel':'trauf';if(rng()<0.12){w=R(11,14);d=R(28,45);h=R(10,16);rt='flat';}}
    else{w=R(20,40);d=R(30,60);h=R(7,12);rt='flat';}
    if(!occFree(px,pz,ry,w,d)||!cornersClear(px,pz,ry,w,d,5.8))continue;
    const k=zn.t==='alt'&&Math.hypot(px-fisch[0],pz-fisch[1])<150?'fach':zn.t==='sub'&&d>20?'city':zn.t;
    add(k,px,pz,ry,w,d,h,rt);}
  const box=facadeBox(),all=[].concat(...Object.values(items));if(all.length)chunkedInstances(box,facadeMat(true),all,{fst:true});
  if(SEAS.snow)for(const r of roofs)r.c=new THREE.Color(r.c).lerp(new THREE.Color(0xeef2f6),0.8).getHex();
  chunkedInstances(gableGeo(),new THREE.MeshStandardMaterial({map:roofTileTex(),roughness:0.8,flatShading:true,side:THREE.DoubleSide}),roofs);
  streetLamps();
  console.log('Häuserzeilen',rows);
  return Object.values(items).reduce((a,b)=>a+b.length,0);
}
// Straßenlaternen entlang der Strecke in der Stadt
function streetLamps(){const parts=[[tr(new THREE.CylinderGeometry(0.07,0.1,5.6,6),[0,2.8,0]),0x3b4048],[tr(new THREE.BoxGeometry(0.08,0.08,1.3),[0,5.55,0.6]),0x3b4048],
    [tr(new THREE.BoxGeometry(0.5,0.18,0.7),[0,5.45,1.2]),0x2b2f36],[tr(new THREE.BoxGeometry(0.42,0.06,0.6),[0,5.34,1.2]),0xfff3c4]];
  const geo=merge(parts),items=[];
  for(let i=0;i<N;i+=Math.round(32/ds)){const zn=ulmZone(RX[i],RZ[i]);if(zn.d<0.3)continue;const side=(Math.floor(i/Math.round(32/ds))%2)?1:-1,[x,z]=lateralPoint(i,side*6.4);
    if(riverDist(x,z).d<RIVER_HW+12||nearestRoad(x,z,5.4))continue;items.push({x,z,y:groundH(x,z)-0.1,sx:1,sy:1,sz:1,ry:Math.atan2(RTX[i],RTZ[i])+(side>0?Math.PI:0),c:0xffffff});}
  chunkedInstances(geo,glowMat(new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.6}),'lamp'),items);
  for(const it of items)HALO_PTS.push([it.x+Math.sin(it.ry)*1.2,it.y+5.2,it.z+Math.cos(it.ry)*1.2]);}
/* ---- Straßenrand: Schilder, Haltestellen, Bänke, Zäune, Gehwege, Markierungen ---- */
// Alles Kleine am Rand teilt EIN Material (Vertex-Farben + Schilder-Atlas mit Alpha-Test) und wird je Kachel zu einem Mesh
// zusammengefasst – viele Dinge, wenige Zeichenaufrufe. Atlas: 1024 × 1024, Bereiche in Pixeln (x, y, Breite, Höhe).
const SA={white:[2,2,10,10]};['v50','v30','vorfahrt','achtung','kurve','zebra','rad'].forEach((k,i)=>SA[k]=[16+130*i,16,128,128]);
['bus','zone30','bike','disc','tri','dia'].forEach((k,i)=>SA[k]=[16+130*i,150,128,128]);
Object.assign(SA,{litfass:[16,284,512,128],plakat:[540,284,128,128],latten:[16,418,512,64],gitter:[540,418,256,64]});
const SIL={v50:'disc',v30:'disc',rad:'disc',bus:'disc',vorfahrt:'dia',achtung:'tri',kurve:'tri'};
function signAtlas(names){const c=document.createElement('canvas');c.width=c.height=1024;const x=c.getContext('2d');x.clearRect(0,0,1024,1024);
  x.fillStyle='#fff';x.fillRect(0,0,16,16);
  const at=(k,fn)=>{const [X,Y,W,H]=SA[k];x.save();x.translate(X,Y);fn(W,H);x.restore();};
  const font=(px,w=800)=>{x.font=`${w} ${px}px "Fredoka",system-ui,sans-serif`;x.textAlign='center';x.textBaseline='middle';};
  const disc=(cx,cy,r,col)=>{x.fillStyle=col;x.beginPath();x.arc(cx,cy,r,0,7);x.fill();};
  const tri=(fill,stroke)=>{x.beginPath();x.moveTo(64,8);x.lineTo(122,116);x.lineTo(6,116);x.closePath();x.fillStyle=stroke;x.fill();x.beginPath();x.moveTo(64,30);x.lineTo(104,104);x.lineTo(24,104);x.closePath();x.fillStyle=fill;x.fill();};
  const bike=(cx,cy,s,col,lw)=>{x.strokeStyle=col;x.lineWidth=lw;x.lineCap='round';x.beginPath();x.arc(cx-22*s,cy+10*s,15*s,0,7);x.moveTo(cx+22*s+15*s,cy+10*s);x.arc(cx+22*s,cy+10*s,15*s,0,7);
    x.moveTo(cx-22*s,cy+10*s);x.lineTo(cx-4*s,cy-12*s);x.lineTo(cx+16*s,cy-12*s);x.lineTo(cx+22*s,cy+10*s);x.moveTo(cx-22*s,cy+10*s);x.lineTo(cx+2*s,cy+10*s);x.lineTo(cx+16*s,cy-12*s);
    x.moveTo(cx-4*s,cy-12*s);x.lineTo(cx-8*s,cy-20*s);x.moveTo(cx+16*s,cy-12*s);x.lineTo(cx+14*s,cy-22*s);x.lineTo(cx+22*s,cy-22*s);x.stroke();};
  for(const [k,n] of [['v50','50'],['v30','30']])at(k,()=>{disc(64,64,62,'#d42020');disc(64,64,48,'#fff');x.fillStyle='#111';font(52);x.fillText(n,64,68);});
  at('vorfahrt',()=>{x.save();x.translate(64,64);x.rotate(Math.PI/4);x.fillStyle='#fff';x.fillRect(-44,-44,88,88);x.strokeStyle='#333';x.lineWidth=2;x.strokeRect(-44,-44,88,88);x.fillStyle='#f5c400';x.fillRect(-30,-30,60,60);x.restore();});
  at('achtung',()=>{tri('#fff','#d42020');x.fillStyle='#111';font(56,900);x.fillText('!',64,80);});
  at('kurve',()=>{tri('#fff','#d42020');x.strokeStyle='#111';x.lineWidth=9;x.lineCap='round';x.beginPath();x.moveTo(52,96);x.lineTo(52,72);x.quadraticCurveTo(52,56,70,52);x.stroke();
    x.fillStyle='#111';x.beginPath();x.moveTo(84,52);x.lineTo(66,40);x.lineTo(66,64);x.closePath();x.fill();});
  at('zebra',()=>{x.fillStyle='#1d5fb4';x.fillRect(4,4,120,120);x.fillStyle='#fff';x.beginPath();x.moveTo(64,14);x.lineTo(114,110);x.lineTo(14,110);x.closePath();x.fill();
    x.fillStyle='#111';for(let i=0;i<4;i++)x.fillRect(30+i*18,96,10,8);disc(68,46,6,'#111');x.strokeStyle='#111';x.lineWidth=6;x.lineCap='round';x.beginPath();x.moveTo(66,54);x.lineTo(62,74);x.lineTo(54,90);x.moveTo(62,74);x.lineTo(72,90);x.moveTo(64,60);x.lineTo(76,68);x.stroke();});
  at('rad',()=>{disc(64,64,60,'#fff');disc(64,64,56,'#1d5fb4');bike(64,62,1,'#fff',6);});
  at('bus',()=>{disc(64,64,60,'#2a8a3a');disc(64,64,48,'#f5c400');x.fillStyle='#2a8a3a';font(62,900);x.fillText('H',64,68);});
  at('zone30',()=>{x.fillStyle='#fff';x.fillRect(6,6,116,116);x.strokeStyle='#111';x.lineWidth=4;x.strokeRect(10,10,108,108);x.fillStyle='#111';font(22);x.fillText('ZONE',64,28);
    disc(64,78,38,'#d42020');disc(64,78,29,'#fff');x.fillStyle='#111';font(32);x.fillText('30',64,81);});
  at('bike',()=>bike(64,70,1.55,'#fff',9));
  at('disc',()=>disc(64,64,62,'#c9ccd0'));at('tri',()=>tri('#c9ccd0','#c9ccd0'));
  at('dia',()=>{x.save();x.translate(64,64);x.rotate(Math.PI/4);x.fillStyle='#c9ccd0';x.fillRect(-44,-44,88,88);x.restore();});
  // Litfaßsäule: Plakate rund herum
  at('litfass',(W,H)=>{x.fillStyle='#e9e2d0';x.fillRect(0,0,W,H);const P=[['#d94a3a','KONZERT','Münsterplatz'],['#2e6fb3','Schwörmontag','Ulm feiert'],['#f2b632','FLOHMARKT','Sa. 8–14 Uhr'],['#3a9a5b','Nabada','auf der Donau'],['#7a4fd6','THEATER','Ulm']];
    for(let i=0;i<P.length;i++){const X=i*W/P.length+4,w=W/P.length-8;x.fillStyle=P[i][0];x.fillRect(X,6,w,H-12);x.fillStyle='#fff';font(w>90?17:15);x.fillText(P[i][1],X+w/2,H*0.4);font(11,600);x.fillText(P[i][2],X+w/2,H*0.62);}});
  at('plakat',(W,H)=>{const g=x.createLinearGradient(0,0,0,H);g.addColorStop(0,'#eb567b');g.addColorStop(1,'#490cb8');x.fillStyle=g;x.fillRect(0,0,W,H);x.fillStyle='#f8d74e';font(19);x.fillText('Radeln',W/2,H*0.36);x.fillText('in Ulm!',W/2,H*0.56);x.fillStyle='#fff';font(11,600);x.fillText('Kalea Ride',W/2,H*0.82);});
  // Zäune: Lattenzaun und Metallgitter (Lücken durchsichtig)
  at('latten',(W,H)=>{x.fillStyle='#fff';for(let i=4;i<W;i+=16){x.beginPath();x.moveTo(i,H);x.lineTo(i,10);x.lineTo(i+5,2);x.lineTo(i+10,10);x.lineTo(i+10,H);x.closePath();x.fill();}x.fillRect(0,18,W,6);x.fillRect(0,46,W,6);});
  at('gitter',(W,H)=>{x.fillStyle='#fff';x.fillRect(0,4,W,5);x.fillRect(0,H-8,W,5);for(let i=2;i<W;i+=10)x.fillRect(i,4,3,H-8);});
  // Ortsschilder (gelb) mit echten Namen, je Ort Ortseingang und -ende (rot durchgestrichen)
  names.slice(0,10).forEach((nm,j)=>{for(const end of [0,1]){const k=j*2+end,X=4+(k%4)*256,Y=488+Math.floor(k/4)*106,W=248,H=100;SA['ort'+k]=[X,Y,W,H];
    x.save();x.translate(X,Y);x.fillStyle='#f3c300';x.fillRect(0,0,W,H);x.strokeStyle='#111';x.lineWidth=4;x.strokeRect(6,6,W-12,H-12);x.fillStyle='#111';let fs=40;font(fs);while(x.measureText(nm.n).width>W-30&&fs>16){fs-=2;font(fs);}
    x.fillText(nm.n,W/2,H*0.44);font(13,600);x.fillText(nm.sub,W/2,H*0.78);if(end){x.strokeStyle='#d42020';x.lineWidth=11;x.beginPath();x.moveTo(14,H-14);x.lineTo(W-14,14);x.stroke();}x.restore();}});
  const t=new THREE.CanvasTexture(c);t.anisotropy=anisotropy();return t;}
// Gehweg-Pflaster (grau, 30-cm-Platten)
function pavingTex(){return canvasTex(256,256,(x,w,h)=>{x.fillStyle='#b9b5ad';x.fillRect(0,0,w,h);
  for(let r=0;r<8;r++)for(let c=0;c<8;c++){const v=168+Math.random()*30|0;x.fillStyle=`rgb(${v},${v-2},${v-6})`;x.fillRect(c*32+1,r*32+1,30,30);}
  x.fillStyle='rgba(60,60,60,.25)';for(let i=0;i<=8;i++){x.fillRect(i*32-1,0,2,h);x.fillRect(0,i*32-1,w,2);}
  for(let k=0;k<1500;k++){x.fillStyle=Math.random()<0.5?'rgba(0,0,0,.08)':'rgba(255,255,255,.08)';x.fillRect(Math.random()*w,Math.random()*h,2,2);}},true);}
const RS={ch:new Map(),occ:new Set(),log:[]}; // log: was wo steht (für Tests)
// Vorlage: Teile [Geometrie, Farbe, Atlas-Bereich (oder nichts = weiß), Spiegeln] → eine Geometrie mit Position/Normal/Farbe/UV
function rsTpl(parts){const P=[],Nn=[],C=[],U=[],c=new THREE.Color();
  for(const [g0,col,reg,flip] of parts){const g=g0.index?g0.toNonIndexed():g0;if(!g.attributes.normal)g.computeVertexNormals();c.set(col);const p=g.attributes.position,n=g.attributes.normal,uv=g.attributes.uv,r=SA[reg||'white'];
    for(let i=0;i<p.count;i++){P.push(p.getX(i),p.getY(i),p.getZ(i));Nn.push(n.getX(i),n.getY(i),n.getZ(i));C.push(c.r,c.g,c.b);
      let u=reg&&uv?uv.getX(i):0.5,v=reg&&uv?uv.getY(i):0.5;if(flip)u=1-u;U.push((r[0]+u*r[2])/1024,1-(r[1]+(1-v)*r[3])/1024);}}
  return {P,Nn,C,U};}
// Vorlage an Stelle (x,y,z), gedreht um ry, in die Kachel schreiben
function rsPut(T,x,y,z,ry,s=1){const ix=Math.floor(x/CHUNK),iz=Math.floor(z/CHUNK),k=ix+'|'+iz;let b=RS.ch.get(k);if(!b)RS.ch.set(k,b={cx:(ix+0.5)*CHUNK,cz:(iz+0.5)*CHUNK,P:[],N:[],C:[],U:[]});
  const cs=Math.cos(ry),sn=Math.sin(ry),{P,Nn,C,U}=T;
  for(let i=0;i<P.length;i+=3){const px=P[i]*s,pz=P[i+2]*s;b.P.push(x+px*cs+pz*sn-b.cx,y+P[i+1]*s,z-px*sn+pz*cs-b.cz);b.N.push(Nn[i]*cs+Nn[i+2]*sn,Nn[i+1],-Nn[i]*sn+Nn[i+2]*cs);}
  for(const v of C)b.C.push(v);for(const v of U)b.U.push(v);}
function rsFlush(mat){for(const b of RS.ch.values()){if(!b.P.length)continue;const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(b.P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(b.N,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(b.C,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(b.U,2));g.computeBoundingSphere();
    const m=new THREE.Mesh(g,mat);m.position.set(b.cx,0,b.cz);m.castShadow=S.quality==='high';m.receiveShadow=true;m.userData.lod='hi';m.userData.cx=b.cx;m.userData.cz=b.cz;scene.add(m);CULLS.push(m);}
  RS.ch.clear();}
// Platz frei? (2-m-Raster für Randobjekte, Häuser, Nebenstraßen, Fluss, andere Streckenteile)
function rsFree(x,z,i,r=1.2){const k=Math.floor(x/2)+'|'+Math.floor(z/2);if(RS.occ.has(k)||houseAt(x,z,r))return false;if(IS_ULM?riverDist(x,z).d<RIVER_HW+6||nearVRoad(x,z,4.5):rawHeight(x,z)<0.5)return false;
  if(!footFree(x,z,1))return false;const nr=nearestRoad(x,z,5.6);if(nr){const di=Math.abs(nr.i-i),dc=Math.min(di,N-di);if(dc*ds>30||nr.d<5)return false;}return true;}
function rsMark(x,z,r=1){for(let a=-r;a<=r;a+=2)for(let b=-r;b<=r;b+=2)RS.occ.add(Math.floor((x+a)/2)+'|'+Math.floor((z+b)/2));}
function buildRoadside(){
  const hi=S.quality==='high',low=S.quality==='low',rng=mulberry32(4711),R=(a,b)=>a+rng()*(b-a);RS.occ.clear();RS.ch.clear();RS.log=[];
  const zoneAt=i=>IS_ULM?ulmZone(RX[i],RZ[i]):{t:null,d:0,n:null},head=i=>Math.atan2(RTX[i],RTZ[i]),face=i=>Math.atan2(-RTX[i],-RTZ[i]);
  const isPath=i=>IS_ULM&&RNAME&&/weg$|Weg$|radweg|Radweg|Pfad|Ufer|Steg/.test(RNAME[i]||'');
  // Ortsnamen entlang der Strecke (Dörfer aus den Zonen, sonst Ulm bzw. Neu-Ulm)
  const NU=IS_ULM?ulmLL(10.006,48.392):null,dS=(x,z,ri)=>{let best=1e9,sd=0;for(const s of RIV){if(s.ri!==ri)continue;const t=clamp(((x-s.a[0])*s.dx+(z-s.a[1])*s.dz)/s.l2,0,1),d=Math.hypot(x-s.a[0]-s.dx*t,z-s.a[1]-s.dz*t);if(d<best){best=d;sd=s.tx*(z-s.a[1])-s.tz*(x-s.a[0]);}}return Math.sign(sd);};
  const nuS=IS_ULM?[dS(NU[0],NU[1],0),dS(NU[0],NU[1],1)]:null,townName=(i,zn)=>zn.n?{n:zn.n,sub:'Alb-Donau-Kreis'}:dS(RX[i],RZ[i],0)===nuS[0]&&dS(RX[i],RZ[i],1)===nuS[1]?{n:'Neu-Ulm',sub:'Landkreis Neu-Ulm'}:{n:'Ulm',sub:'Universitätsstadt'};
  // Ortsgrenzen: drinnen/draußen mit Hysterese, kurze Lücken (Parks, Felder zwischen Stadtteilen) und kurze Stücke zählen nicht
  const towns=[];if(IS_ULM){const st=Math.max(1,Math.round(8/ds)),M=Math.ceil(N/st),ins=new Uint8Array(M);let inside=zoneAt(0).d>0.25;
    for(let k=0;k<M;k++){const zn=zoneAt(k*st);if(!inside&&zn.d>0.3)inside=true;else if(inside&&zn.d<0.1)inside=false;ins[k]=inside?1:0;}
    const runs=()=>{const r=[];for(let k=0;k<M;){let j=k;while(j<M&&ins[j]===ins[k])j++;r.push([ins[k],k,j]);k=j;}return r;};
    const key=(a,b)=>{let best=a,bd=-1;for(let k=a;k<b;k+=Math.max(1,(b-a)/12|0)){const d=zoneAt(k*st).d;if(d>bd){bd=d;best=k;}}return zoneAt(best*st).n||'Ulm';};
    {const R0=runs();for(let q=1;q<R0.length-1;q++){const [v,a,b]=R0[q];if(v)continue;const k1=key(R0[q-1][1],R0[q-1][2]),k2=key(R0[q+1][1],R0[q+1][2]);
      if(k1===k2&&(b-a)*st*ds<(k1==='Ulm'?1600:700))ins.fill(1,a,b);}} // zwischen Stadtteilen bzw. im selben Dorf kein Ortsschild
    for(const [v,a,b] of runs())if(v&&a>0&&(b-a)*st*ds<300)ins.fill(0,a,b);
    let cur=null;const deep=(k0,dir)=>{let best=k0,bd=0;for(let q=1;q<25;q++){const k=k0+dir*q;if(k<0||k>=M)break;const d=zoneAt(k*st).d;if(d>bd){bd=d;best=k;}}return best*st;};
    for(let k=1;k<M;k++){if(ins[k]&&!ins[k-1]){const j=deep(k,1);cur=townName(j,zoneAt(j));towns.push({i:k*st,end:0,nm:cur});}
      else if(!ins[k]&&ins[k-1]){const j=deep(k,-1);towns.push({i:k*st,end:1,nm:cur||townName(j,zoneAt(j))});cur=null;}}}
  SPRINT_PTS=[];for(const t of towns)if(!t.end&&!SPRINT_PTS.some(q=>Math.abs(q.d-t.i*ds)<1500))SPRINT_PTS.push({d:t.i*ds,n:t.nm.n});
  const names=[];for(const t of towns){let k=names.findIndex(n=>n.n===t.nm.n);if(k<0&&names.length<10){names.push(t.nm);k=names.length-1;}t.slot=k<0?-1:k*2+t.end;}
  const tex=signAtlas(names),mat=glowMat(new THREE.MeshStandardMaterial({map:tex,vertexColors:true,roughness:0.7,alphaTest:0.5,side:THREE.DoubleSide}),'rs');
  // Vorlagen
  const post=(h,r=0.04)=>[tr(new THREE.CylinderGeometry(r,r,h,6),[0,h/2,0]),0x9aa0a6];
  const plate=(reg,w,h,y,flip)=>{const g=new THREE.PlaneGeometry(w,h);const p=[[tr(g,[0,y,0.05]),0xffffff,reg,flip]];if(SIL[reg]||reg==='zebra'||reg==='zone30'||reg.startsWith('ort'))p.push([tr(g,[0,y,0.03],[0,Math.PI,0]),0x8a9096,SIL[reg]||'white']);return p;};
  const SIGN={};const sign=(reg,flip)=>SIGN[reg+(flip?'f':'')]||(SIGN[reg+(flip?'f':'')]=rsTpl([post(2.6),...plate(reg,reg==='achtung'||reg==='kurve'?0.9:0.62,reg==='achtung'||reg==='kurve'?0.9:0.62,2.3,flip)]));
  const putSign=(i,reg,off=5.5,flip)=>{const [x,z]=lateralPoint(i,off);if(!rsFree(x,z,i,0.4))return false;rsPut(sign(reg,flip),x,groundH(x,z)-0.05,z,face(i));rsMark(x,z,0);return true;};
  // 1) Ortsschilder
  for(const t of towns){if(t.slot<0)continue;const reg='ort'+t.slot,T=rsTpl([[tr(new THREE.CylinderGeometry(0.04,0.04,2.4,6),[-0.6,1.2,0]),0x9aa0a6],[tr(new THREE.CylinderGeometry(0.04,0.04,2.4,6),[0.6,1.2,0]),0x9aa0a6],...plate(reg,1.5,0.6,1.95)]);
    for(let k=0;k<6;k++){const i=(t.i+k*2)%N,[x,z]=lateralPoint(i,5.6);if(rsFree(x,z,i,0.6)){rsPut(T,x,groundH(x,z)-0.05,z,face(i));rsMark(x,z,1);RS.log.push(['ort',i,t.nm.n]);break;}}
    if(!t.end&&rng()<0.5)putSign((t.i+Math.round(40/ds))%N,'vorfahrt');}
  // 2) Warnschilder vor engen Kurven (Land), Radweg-Schilder am Anfang von Radwegen, Vorfahrt/Zone 30 in Orten
  {let lastK=-1e9,lastR=-1e9,lastV=-1e9;const L=Math.round(40/ds);
    for(let i=L;i<N-L;i+=2){const a=head(i),b=head(i+L);let da=b-a;while(da>Math.PI)da-=2*Math.PI;while(da<-Math.PI)da+=2*Math.PI;const zn=zoneAt(i);
      if(Math.abs(da)>0.75&&zn.d<0.25&&i*ds-lastK>350){const j=(i-Math.round(70/ds)+N)%N;if(putSign(j,'kurve',5.5,da>0))lastK=i*ds;} /* da > 0 = Linkskurve → Schild gespiegelt */
      if(isPath(i)&&!isPath(i-2)&&i*ds-lastR>300){if(putSign(i,'rad',5.2))lastR=i*ds;}
      if(zn.d>0.35&&i*ds-lastV>R(500,900)){if(putSign(i,zn.t==='sub'&&rng()<0.6?'zone30':rng()<0.5?'vorfahrt':'v50',5.5))lastV=i*ds;}}}
  // 3) Bushaltestellen in Orten (Wartehäuschen mit Bank und Plakat, H-Schild)
  {const shel=rsTpl([...[[-1.5,-0.6],[1.5,-0.6],[-1.5,0.6],[1.5,0.6]].map(([a,b])=>[tr(new THREE.BoxGeometry(0.08,2.3,0.08),[a,1.15,b]),0x4a5058]),[tr(new THREE.BoxGeometry(3.4,0.1,1.5),[0,2.34,0]),0x5a6068],
      [tr(new THREE.BoxGeometry(3.0,1.9,0.04),[0,1.15,-0.62]),0xa9c4d2],[tr(new THREE.PlaneGeometry(1.1,1.4),[1.53,1.25,0],[0,Math.PI/2,0]),0xffffff,'plakat'],[tr(new THREE.PlaneGeometry(1.1,1.4),[1.51,1.25,0],[0,-Math.PI/2,0]),0xb0b4b8],
      [tr(new THREE.BoxGeometry(2.0,0.06,0.4),[0,0.46,-0.36]),0x8a6a48],[tr(new THREE.BoxGeometry(0.06,0.46,0.3),[-0.9,0.23,-0.36]),0x4a5058],[tr(new THREE.BoxGeometry(0.06,0.46,0.3),[0.9,0.23,-0.36]),0x4a5058]]);
    let next=R(300,700);for(let i=0;i<N;i+=2){if(i*ds<next)continue;const zn=zoneAt(i);if(zn.d<0.35)continue;const [x,z]=lateralPoint(i,7.6);
      if(!rsFree(x,z,i,1.9)||!rsFree(...lateralPoint(i+Math.round(2/ds),7.6),i,1.6)||!rsFree(...lateralPoint(i-Math.round(2/ds),7.6),i,1.6)){next=i*ds+40;continue;}
      rsPut(shel,x,groundH(x,z)-0.05,z,Math.atan2(RTZ[i],-RTX[i]));rsMark(x,z,3);camOccAdd(rectPoly(x,z,head(i),1.6,3.4),groundH(x,z)+2.4);putSign((i+Math.round(4/ds))%N,'bus',5.3);RS.log.push(['bus',i]);next=i*ds+R(600,1000);}}
  // 4) Bänke mit Abfalleimer (Parks, Ufer, Radwege, Orte), Fahrradständer und Litfaßsäulen in der Stadt
  const bench=rsTpl([[tr(new THREE.BoxGeometry(1.8,0.06,0.42),[0,0.45,0]),0x9a6a40],[tr(new THREE.BoxGeometry(1.8,0.32,0.05),[0,0.72,-0.22],[-0.15,0,0]),0x9a6a40],
    ...[-0.75,0.75].map(a=>[tr(new THREE.BoxGeometry(0.07,0.45,0.42),[a,0.22,0]),0x3a3f46])]);
  const bin=rsTpl([[tr(new THREE.CylinderGeometry(0.22,0.2,0.75,10),[0,0.55,0]),0x3d6e4a],[tr(new THREE.CylinderGeometry(0.04,0.04,0.95,6),[0,0.47,-0.24]),0x5a6068]]);
  const bikeT=(col)=>{const p=[];for(const z of [-0.5,0.5]){const t=new THREE.TorusGeometry(0.33,0.025,5,16);t.rotateY(Math.PI/2);p.push([tr(t,[0,0.36,z]),0x1b1c1f]);}
    p.push([tube([0,0.36,-0.5],[0,0.55,0.05],0.025,5),col],[tube([0,0.55,0.05],[0,0.86,-0.1],0.025,5),col],[tube([0,0.36,-0.5],[0,0.9,-0.2],0.025,5),col],[tube([0,0.86,0.35],[0,0.36,0.5],0.025,5),col],[tube([0,0.88,-0.15],[0,0.86,0.35],0.025,5),col],
      [tr(new THREE.BoxGeometry(0.1,0.04,0.24),[0,0.92,-0.22]),0x1b1c1f],[tr(new THREE.BoxGeometry(0.5,0.03,0.03),[0,0.98,0.38]),0x2a2a2a]);return p;};
  const bikes=[0xd94a3a,0x2e6fb3,0x3a9a5b,0xf2b632,0x222222,0xeeeeee,0x7a4fd6].map(c=>rsTpl(bikeT(c)));
  const rack=rsTpl([0,1,2,3].map(k=>[tr(new THREE.TorusGeometry(0.35,0.025,5,10,Math.PI),[0,0,k*0.75-1.1]),0x9aa0a6]));
  const litf=rsTpl([[tr(new THREE.CylinderGeometry(0.62,0.62,2.6,18,1,true),[0,1.6,0]),0xffffff,'litfass'],[tr(new THREE.CylinderGeometry(0.7,0.7,0.3,18),[0,0.15,0]),0x5a6a5a],
    [tr(new THREE.CylinderGeometry(0.72,0.7,0.16,18),[0,2.98,0]),0x3d5a46],[tr(new THREE.SphereGeometry(0.62,14,6,0,6.283,0,Math.PI/2),[0,3.02,0],[0,0,0],[1,0.45,1]),0x3d5a46]]);
  {let nb=R(60,160),nr=R(150,300),nl=R(300,600);
    for(let i=0;i<N;i+=2){const d=i*ds,zn=zoneAt(i),river=IS_ULM&&riverDist(RX[i],RZ[i]).d<RIVER_HW+70,path=isPath(i);
      if(d>nb){const ok=river||path||zn.d>0.3||!IS_ULM&&rng()<0.25;if(ok&&(!low||rng()<0.6)){const sd=rng()<0.5?-1:1,[x,z]=lateralPoint(i,sd*6.4);
          if(rsFree(x,z,i,1)){const [wx,wz]=lateralPoint(i,sd*30),water=IS_ULM&&riverDist(wx,wz).d<RIVER_HW+15,f=(sd>0?face(i)-Math.PI/2:face(i)+Math.PI/2)+(water?Math.PI:0); /* Blick zur Straße, am Ufer aufs Wasser */rsPut(bench,x,groundH(x,z)-0.03,z,f);rsMark(x,z,1);const [bx,bz]=lateralPoint(i+Math.round(1.6/ds),sd*6.5);if(rng()<0.7)rsPut(bin,bx,groundH(bx,bz)-0.03,bz,f);RS.log.push(['bank',i]);nb=d+R(110,260);}else nb=d+20;}else nb=d+R(80,200);}
      if(IS_ULM&&d>nr&&(zn.t==='alt'||zn.t==='city')&&zn.d>0.4){const sd=rng()<0.5?-1:1,[x,z]=lateralPoint(i,sd*6.7);
        if(rsFree(x,z,i,1.2)){const ry=head(i);rsPut(rack,x,groundH(x,z)-0.03,z,ry);const n=1+(rng()*4|0);for(let k=0;k<n;k++){const zz=k*0.75-1.1+R(-0.1,0.1);rsPut(bikes[rng()*bikes.length|0],x+Math.sin(ry)*zz,groundH(x,z)-0.03,z+Math.cos(ry)*zz,ry+Math.PI/2+R(-0.1,0.1));}
          rsMark(x,z,2);RS.log.push(['rad',i]);nr=d+R(160,320);}else nr=d+25;}
      if(IS_ULM&&d>nl&&(zn.t==='alt'||zn.t==='city')&&zn.d>0.4){const sd=rng()<0.5?-1:1,[x,z]=lateralPoint(i,sd*6.8);
        if(rsFree(x,z,i,1.4)){rsPut(litf,x,groundH(x,z)-0.05,z,rng()*6);rsMark(x,z,1);camOccAdd(rectPoly(x,z,0,1.4,1.4),groundH(x,z)+3.2);RS.log.push(['litfass',i]);nl=d+R(500,900);}else nl=d+30;}}}
  // 5) Brunnen in der Altstadt (rundes Becken, Säule, Wasser)
  if(IS_ULM){const fount=rsTpl([[tr(new THREE.CylinderGeometry(2.0,2.1,0.6,24,1,true),[0,0.3,0]),0xb8ad98],[tr(new THREE.TorusGeometry(2.0,0.12,6,24),[0,0.6,0],[Math.PI/2,0,0]),0xc9bfa8],
      [tr(new THREE.CircleGeometry(1.95,24),[0,0.48,0],[-Math.PI/2,0,0]),0x5d9ac2],[tr(new THREE.CylinderGeometry(0.22,0.3,2.2,10),[0,1.1,0]),0xb8ad98],[tr(new THREE.SphereGeometry(0.45,10,6),[0,2.3,0]),0xc9a24a],
      [tr(new THREE.CylinderGeometry(0.7,0.2,0.25,12),[0,1.6,0]),0xb8ad98]]);let n=0;
    for(let i=0;i<N&&n<(hi?3:2);i+=Math.round(60/ds)){const zn=zoneAt(i);if(zn.t!=='alt'||zn.d<0.5)continue;for(const sd of [-1,1]){const [x,z]=lateralPoint(i,sd*11);let ok=rsFree(x,z,i,2.6);
      for(let a=0;a<6&&ok;a++){const px=x+Math.cos(a)*2.4,pz=z+Math.sin(a)*2.4;if(nearestRoad(px,pz,7)||houseAt(px,pz,0.5)||(IS_ULM&&nearVRoad(px,pz,4)))ok=false;}
      if(ok){rsPut(fount,x,groundH(x,z)-0.1,z,0);rsMark(x,z,3);camOccAdd(rectPoly(x,z,0,4.2,4.2),groundH(x,z)+1.5);RS.log.push(['brunnen',i]);n++;i+=Math.round(400/ds);break;}}}}
  // 6) Zäune, Hecken, Mauern vor Gärten (Vororte, Dörfer) und Weidezäune auf dem Land
  if(IS_ULM&&!low){const SEG=Math.max(1,Math.round(4/ds));
    const piece=(kind,a,b,y0,y1)=>{const L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L<0.5)return;const mx=(a[0]+b[0])/2,mz=(a[1]+b[1])/2,ry=Math.atan2(b[0]-a[0],b[1]-a[1]),y=Math.min(y0,y1)-0.05;
      const T=kind==='hecke'?rsTpl([[tr(new THREE.BoxGeometry(0.8,1.25,L+0.1),[0,0.62,0]),SEAS.k==='winter'?0x4a5a36:0x2f5c2a],[tr(new THREE.BoxGeometry(0.6,0.25,L*0.7),[0.05,1.3,0]),SEAS.k==='winter'?0x4a5a36:0x34622d]]):
        kind==='mauer'?rsTpl([[tr(new THREE.BoxGeometry(0.32,0.7,L+0.02),[0,0.35,0]),0xb9b2a4],[tr(new THREE.BoxGeometry(0.4,0.08,L+0.04),[0,0.74,0]),0xa59d8e]]):
        kind==='latten'?rsTpl([[tr(new THREE.PlaneGeometry(L,1.0),[0,0.5,0],[0,Math.PI/2,0]),0xf2eee6,'latten'],[tr(new THREE.BoxGeometry(0.1,1.1,0.1),[0,0.55,L/2]),0xe8e2d6]]):
        kind==='gitter'?rsTpl([[tr(new THREE.PlaneGeometry(L,1.1),[0,0.55,0],[0,Math.PI/2,0]),0x3a3f46,'gitter'],[tr(new THREE.BoxGeometry(0.06,1.2,0.06),[0,0.6,L/2]),0x3a3f46]]):
        rsTpl([[tr(new THREE.BoxGeometry(0.12,1.2,0.12),[0,0.6,L/2]),0x7a5a3a],[tr(new THREE.BoxGeometry(0.05,0.1,L),[0,0.55,0]),0x8a6a48],[tr(new THREE.BoxGeometry(0.05,0.1,L),[0,1.0,0]),0x8a6a48]]);
      rsPut(T,mx,y,mz,ry);};
    for(const sd of [-1,1]){let run=0,kind=null,prev=null,gap=R(10,40);
      for(let i=0;i<N;i+=SEG){const zn=zoneAt(i),town=zn.d>0.3&&zn.t!=='ind',land=zn.d<0.05&&!isPath(i),off=town?7.6:9.5,[x,z]=lateralPoint(i,sd*off);
        const ok=(town||land)&&rsFree(x,z,i,0.4)&&riverDist(x,z).d>RIVER_HW+10&&!nearVRoad(x,z,7.5)&&(!town||!houseAt(x,z,0.6));
        if(!ok||gap>0){if(gap>0)gap-=SEG*ds;prev=null;if(run>0&&!ok){run=0;gap=R(4,14);}continue;}
        if(!kind||run<=0){kind=town?['hecke','latten','mauer','gitter','hecke'][rng()*5|0]:(rng()<0.35?'weide':null);run=town?R(12,40):R(60,260);if(!kind){gap=R(150,500);run=0;continue;}}
        const p=[x,z],y=groundH(x,z);if(prev)piece(kind,prev.p,p,prev.y,y);prev={p,y};run-=SEG*ds;if(run<=0){gap=town?R(3,9):R(200,700);prev=null;kind=null;}}}}
  // 7) Seerosen auf Seen nahe der Strecke (nicht im Winter): Blätter flach auf dem Wasser, ein paar Blüten
  if(IS_ULM&&SEAS.k!=='winter'){const leafT=rsTpl([[tr(new THREE.CircleGeometry(0.42,7,0.4,5.6),[0,0,0],[-Math.PI/2,0,0]),0x3f7a35]]),leafT2=rsTpl([[tr(new THREE.CircleGeometry(0.3,7,0.6,5.4),[0,0,0],[-Math.PI/2,0,0]),0x4f8a3d]]);
    const flowT=rsTpl([[tr(new THREE.ConeGeometry(0.13,0.14,6,1,true),[0,0.07,0],[Math.PI,0,0]),0xf6f0f2],[tr(new THREE.SphereGeometry(0.05,6,4),[0,0.06,0]),0xf2c832]]),flowP=rsTpl([[tr(new THREE.ConeGeometry(0.13,0.14,6,1,true),[0,0.07,0],[Math.PI,0,0]),0xf2b6c8],[tr(new THREE.SphereGeometry(0.05,6,4),[0,0.06,0]),0xf2c832]]);
    for(const L of LAKES){const cx=(L.x0+L.x1)/2,cz=(L.z0+L.z1)/2;if(!nearestRoad(cx,cz,Math.max(L.x1-L.x0,L.z1-L.z0)/2+300))continue;const P=L.P;
      for(let c=0;c<Math.min(14,P.length/3);c++){const q=P[rng()*P.length|0],[ax,az]=[q[0]+(cx-q[0])*R(0.04,0.12),q[1]+(cz-q[1])*R(0.04,0.12)],k0=lakeDist(ax,az);if(!k0||k0.sd>-3||k0.sd<-16)continue;
        const n=6+(rng()*14|0);for(let j=0;j<n;j++){const x=ax+R(-3.5,3.5),z=az+R(-3.5,3.5),k=lakeDist(x,z);if(!k||k.sd>-1.5)continue;
          rsPut(rng()<0.6?leafT:leafT2,x,L.y+0.04,z,rng()*6.28,R(0.8,1.3));if(SEAS.k==='sommer'&&rng()<0.15||SEAS.k==='fruehling'&&rng()<0.05)rsPut(rng()<0.7?flowT:flowP,x+0.2,L.y+0.05,z,0);}
        RS.log.push(['seerosen',0,L.n]);}}}
  // 8) Gehwege mit Bordstein in Orten (eigenes Pflaster-Material), Zebrastreifen und Rad-Piktogramme auf der Fahrbahn
  if(IS_ULM){const pm=new THREE.MeshStandardMaterial({map:pavingTex(),vertexColors:true,roughness:0.95,side:THREE.DoubleSide}),G=new Map(),W=4.6;
    const add=(b,x,y,z,u,v,c)=>{b.P.push(x-b.cx,y,z-b.cz);b.U.push(u,v);b.C.push(c,c,c);};
    for(const sd of [-1,1]){let prev=null;
      for(let i=0;i<=N;i+=2){const ii=i%N,zn=zoneAt(ii),[ox,oz]=lateralPoint(ii,sd*7.0),[mx,mz]=lateralPoint(ii,sd*5.8);
        const ok=zn.d>0.3&&!isPath(ii)&&riverDist(mx,mz).d>RIVER_HW+10&&!nearVRoad(mx,mz,5)&&!houseAt(ox,oz,0)&&footFree(mx,mz,0)&&(()=>{const nr=nearestRoad(ox,oz,7.2);if(!nr)return true;const di=Math.abs(nr.i-ii);return Math.min(di,N-di)*ds<20;})();
        if(!ok||terrH(ox,oz)<RH[ii]-0.25){prev=null;continue;}const y=RH[ii]+0.25,yc=y+0.12,yo=Math.max(yc,terrH(ox,oz)+0.03),L=[[W,y],[W,yc],[W+0.22,yc],[7.0,yo],[7.0,Math.min(yo,terrH(ox,oz))-0.3]].map(([o,h])=>{const [px,pz]=lateralPoint(ii,sd*o);return [px,h,pz,o];});
        if(prev){const ix=Math.floor(L[2][0]/CHUNK),iz=Math.floor(L[2][2]/CHUNK),key=ix+'|'+iz;let b=G.get(key);if(!b)G.set(key,b={cx:(ix+0.5)*CHUNK,cz:(iz+0.5)*CHUNK,P:[],U:[],C:[]});
          for(let k=0;k<4;k++){const a0=prev[k],a1=prev[k+1],b0=L[k],b1=L[k+1],c=k===0||k===1?0.95:k===2?0.82:0.8,v0=prev.v,v1=prev.v+2*ds/1.6,uu=q=>q[3]/1.6;
            const quad=[[a0,v0],[b0,v1],[b1,v1],[a0,v0],[b1,v1],[a1,v0]];if(sd<0){[quad[1],quad[2]]=[quad[2],quad[1]];[quad[4],quad[5]]=[quad[5],quad[4]];}
            for(const [q,v] of quad)add(b,q[0],q[1],q[2],k===2?uu(q):0.02,k===2?v:0.02,c);}}
        L.v=prev?prev.v+2*ds/1.6:0;prev=L;}}
    for(const b of G.values()){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(b.P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(b.U,2));g.setAttribute('color',new THREE.Float32BufferAttribute(b.C,3));g.computeVertexNormals();
      const m=new THREE.Mesh(g,pm);m.position.set(b.cx,0,b.cz);m.receiveShadow=true;m.userData.lod='hi';scene.add(m);CULLS.push(m);}
    // Zebrastreifen an Kreuzungen in der Stadt, Rad-Piktogramme auf Radwegen
    const DP=[],DU=[],white=[(SA.white[0]+5)/1024,1-(SA.white[1]+5)/1024],quad=(i,l0,l1,a0,a1,reg,flip)=>{const r=SA[reg],y=RH[i]+0.27,pt=(l,a)=>{const [x,z]=lateralPoint(i,l);return [x+RTX[i]*a,y,z+RTZ[i]*a];};
        const c=[pt(l0,a0),pt(l1,a0),pt(l1,a1),pt(l0,a1)],uv=reg?[[0,0],[1,0],[1,1],[0,1]].map(([u,v])=>[(r[0]+(flip?1-u:u)*r[2])/1024,1-(r[1]+(1-v)*r[3])/1024]):[white,white,white,white];
        for(const k of [0,1,2,0,2,3]){DP.push(...c[k]);DU.push(...uv[k]);}};
    // Kreuzungen: die Nebenstraßen enden 12 m vor der Streckenmitte → Kreuzung, wo eine näher als 14 m herankommt
    const light=rsTpl([[tr(new THREE.CylinderGeometry(0.06,0.07,3.3,8),[0,1.65,0]),0x8a9096],[tr(new THREE.BoxGeometry(0.34,0.95,0.24),[0,3.0,0.12]),0x23272c],
      [tr(new THREE.SphereGeometry(0.09,8,6),[0,3.3,0.25]),0x5a1414],[tr(new THREE.SphereGeometry(0.09,8,6),[0,3.0,0.25]),0x5a4a14],[tr(new THREE.SphereGeometry(0.09,8,6),[0,2.7,0.25]),new THREE.Color(0.35,1.7,0.55)],
      [tr(new THREE.BoxGeometry(0.5,1.1,0.03),[0,3.0,0.0]),0x23272c]]);
    let lastZ=-1e9,lastB=-1e9,lastJ=-1e9;
    for(let i=0;i<N;i+=2){const zn=zoneAt(i),d=i*ds;
      if(zn.d>0.35&&d-lastJ>80){const v=nearVRoad(RX[i],RZ[i],14);if(v){lastJ=d;const j=(i-Math.round(13/ds)+N)%N,main=(v.s.w||4)>=6||zn.t==='city'&&rng()<0.4;
        if(!nearVRoad(RX[j],RZ[j],12.5)){
          if((zn.t==='alt'||zn.t==='city')&&d-lastZ>200&&rng()<0.6){for(let l=-3.9;l<3.8;l+=1.0)quad(j,l,l+0.5,-1.5,1.5);putSign(j,'zebra',5.3);RS.log.push(['zebra',j]);lastZ=d;}
          if(main&&zn.d>0.45){const [x,z]=lateralPoint((j+2)%N,5.4);if(rsFree(x,z,j,0.4)){rsPut(light,x,groundH(x,z)-0.05,z,face(j));rsMark(x,z,0);RS.log.push(['ampel',j]);
            quad((j+2)%N,0.1,4.5,-0.25,0.25); /* Haltelinie */}}
          else if(rng()<0.3)putSign(j,'vorfahrt',5.5);}}}
      if(isPath(i)&&d-lastB>150){quad(i,-1.3,1.3,-1.3,1.3,'bike',true);RS.log.push(['piktogramm',i]);lastB=d;}}
    if(DP.length){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(DP,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(DU,2));g.computeVertexNormals();
      const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({map:tex,roughness:0.8,alphaTest:0.5,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4,color:0xf2f2ee}));m.receiveShadow=true;scene.add(m);}}
  buildXmas(mat);
  rsFlush(mat);
}
/* ---- Landschaft (Ulm): Heuballen, Strommasten mit Leitungen, Windräder, Kiesbänke, Bootsstege, Angler, Wegkreuze ---- */
const LAND={rotors:[]};
function buildLandscape(){
  const hi=S.quality==='high',low=S.quality==='low',rng=mulberry32(2024),R=(a,b)=>a+rng()*(b-a),A=ULM.area,d=SEAS.doy;
  const inA=(x,z,m=0)=>x>A.x0+m&&x<A.x1-m&&z>A.z0+m&&z<A.z1-m;
  const freeL=(x,z,r)=>!nearestRoad(x,z,r+6)&&!nearVRoad(x,z,r+4)&&riverDist(x,z).d>RIVER_HW+r+4&&!houseAt(x,z,r)&&footFree(x,z,r);
  const mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.85});
  // 1) Heuballen auf abgeernteten Getreidefeldern (Juli–Oktober), eingewickelte Silageballen auf gemähten Wiesen
  if(d>=185&&d<305&&!SEAS.snow){const straw=rsTpl([[tr(new THREE.CylinderGeometry(0.75,0.75,1.2,14),[0,0.75,0],[0,0,Math.PI/2]),0xd8bd68]]),
      wrap=rsTpl([[tr(new THREE.CylinderGeometry(0.7,0.7,1.2,14),[0,0.7,0],[0,0,Math.PI/2]),0xf0f0ea]]);let n=0;
    for(let k=0;k<(hi?700:low?200:400)&&n<(hi?220:low?60:120);k++){const i=rng()*N|0,sd=rng()<0.5?-1:1,[x,z]=lateralPoint(i,sd*R(25,220)),f=fieldAt(x,z);
      if((f.t!==1&&f.t!==5)||!inA(x,z)||ulmZone(x,z).d>0.05||!freeL(x,z,8)||slopeY(x,z)<0.97)continue;const T=f.t===1?straw:wrap,ry=R(0,3.14),m=2+(rng()*6|0);
      for(let j=0;j<m;j++){const px=x+Math.cos(ry)*j*R(4,9)+R(-1,1),pz=z+Math.sin(ry)*j*R(4,9)+R(-1,1);if(fieldAt(px,pz).t!==f.t||!freeL(px,pz,2))continue;rsPut(T,px,groundH(px,pz)-0.05,pz,ry+R(-0.3,0.3));n++;}}}
  // 2) Kiesbänke an der Donau außerhalb der Stadt (flach, knapp über dem Wasser)
  {const P=[],C=[],c=new THREE.Color(),rv=ULM.rivers[0].p,W=RIVW[0];
    for(let i=2;i<rv.length-2;i+=1){if(rng()>0.06)continue;const q=rv[i],zn=ulmZone(q[0],q[1]);if(zn.d>0.1||!inA(q[0],q[1],200)||nearestRoad(q[0],q[1],60)||nearVRoad(q[0],q[1],40))continue;
      const a=rv[i-1],b=rv[i+1];let tx=b[0]-a[0],tz=b[1]-a[1];const l=Math.hypot(tx,tz)||1;tx/=l;tz/=l;const sd=rng()<0.5?1:-1,hw=sd>0?W.p[i]:W.m[i],y=W.y[i]+0.06,len=R(25,60),wid=R(5,11);
      const ring=[];for(let k=0;k<=12;k++){const u=(k/12-0.5)*len,v=Math.sqrt(Math.max(0,1-(2*u/len)**2))*wid;ring.push([q[0]+tx*u-tz*sd*(hw+1-v),q[1]+tz*u+tx*sd*(hw+1-v)]);}
      const cx=q[0]-tz*sd*(hw-wid*0.3),cz=q[1]+tx*sd*(hw-wid*0.3);for(let k=0;k<12;k++){const p0=ring[k],p1=ring[k+1];P.push(cx,y,cz,p0[0],y,p0[1],p1[0],y,p1[1]);for(let m=0;m<3;m++){c.set(m?0xc2b598:0xd2c6aa);C.push(c.r,c.g,c.b);}}}
    if(P.length){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));g.computeVertexNormals();
      const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1}));m.receiveShadow=true;m.renderOrder=2;scene.add(m);}}
  // 3) Bootsstege und Angler an Seen nahe der Strecke, Angler auch am Donauufer
  {const plank=rsTpl([[tr(new THREE.BoxGeometry(1.5,0.12,8),[0,0.5,4]),0x9a7650],...[0,2.6,5.2,7.8].flatMap(z=>[[tr(new THREE.CylinderGeometry(0.08,0.08,1.6,6),[-0.65,-0.2,z]),0x6a5038],[tr(new THREE.CylinderGeometry(0.08,0.08,1.6,6),[0.65,-0.2,z]),0x6a5038]])]);
    const boat=rsTpl([[tr(new THREE.CylinderGeometry(0.7,0.5,3.6,10,1,true,0,Math.PI),[0,0.35,0],[Math.PI/2,0,Math.PI]),0x2e6fb3],[tr(new THREE.BoxGeometry(1.1,0.06,0.3),[0,0.2,0.2]),0x9a7650]]);
    const angler=(jacket)=>rsTpl([[tr(new THREE.CylinderGeometry(0.2,0.24,0.62,8),[0,0.75,0]),jacket],[tr(new THREE.SphereGeometry(0.15,10,8),[0,1.22,0]),0xf0c8a0],[tr(new THREE.CylinderGeometry(0.17,0.2,0.1,10),[0,1.36,0]),0x4a5a3a],
      [tr(new THREE.BoxGeometry(0.34,0.34,0.4),[0,0.22,0.06]),0x3a4048],[tr(new THREE.BoxGeometry(0.4,0.06,0.4),[0,0.44,0]),0x6a5038],[tube([0.15,0.85,0.25],[0.4,2.6,2.9],0.015,4),0x2a2a2a],[tube([0.4,2.6,2.9],[0.45,0.02,4.2],0.004,3),0xdddddd],
      [tr(new THREE.CylinderGeometry(0.12,0.12,0.3,8),[-0.4,0.15,0.1]),0x2f6a3a]]);
    const anglers=[angler(0x4f6a3a),angler(0x2e5a8a),angler(0x8a4a2a)];
    const nearLakes=LAKES.filter(L=>inA((L.x0+L.x1)/2,(L.z0+L.z1)/2)&&nearestRoad((L.x0+L.x1)/2,(L.z0+L.z1)/2,Math.max(L.x1-L.x0,L.z1-L.z0)/2+350));
    for(const L of nearLakes){const cx=(L.x0+L.x1)/2,cz=(L.z0+L.z1)/2,sz=Math.max(L.x1-L.x0,L.z1-L.z0);let placed=0;if(sz<50||rng()<0.35)continue;
      for(let k=0;k<30&&placed<(sz>250?2:1);k++){const q=L.P[rng()*L.P.length|0],dx=cx-q[0],dz=cz-q[1],l=Math.hypot(dx,dz)||1,ux=dx/l,uz=dz/l,sx=q[0]-ux*3,sz=q[1]-uz*3;
        if(nearestRoad(sx,sz,10)||nearVRoad(sx,sz,6)||houseAt(sx,sz,2)||!footFree(sx,sz,2)||(lakeDist(q[0]+ux*8,q[1]+uz*8)||{sd:9}).sd>-1)continue;const ry=Math.atan2(ux,uz);rsPut(plank,q[0]-ux*1.2,L.y,q[1]-uz*1.2,ry);
        if(rng()<0.6)rsPut(boat,q[0]+ux*5-uz*1.6,L.y,q[1]+uz*5+ux*1.6,ry+R(-0.2,0.2));if(rng()<0.7)rsPut(anglers[rng()*3|0],q[0]+ux*6.4,L.y+0.56,q[1]+uz*6.4,ry);placed++;const nr=nearestRoad(q[0],q[1],600);RS.log.push(['steg',nr?nr.i:0,L.n]);}}
    // Angler am Donauufer (auf dem Ufer, Blick aufs Wasser)
    const rv=ULM.rivers[0].p,W=RIVW[0];let na=0;for(let k=0;k<200&&na<(hi?8:4);k++){const i=2+(rng()*(rv.length-4)|0),q=rv[i];if(!inA(q[0],q[1],100)||!nearestRoad(q[0],q[1],400))continue;
      const a=rv[i-1],b=rv[i+1];let tx=b[0]-a[0],tz=b[1]-a[1];const l=Math.hypot(tx,tz)||1;tx/=l;tz/=l;const sd=rng()<0.5?1:-1,hw=sd>0?W.p[i]:W.m[i],x=q[0]-tz*sd*(hw+2.5),z=q[1]+tx*sd*(hw+2.5);
      if(!freeL(x,z,1.5)&&!(riverDist(x,z).d>RIVER_HW-1&&!nearestRoad(x,z,8)&&!houseAt(x,z,1)))continue;rsPut(anglers[rng()*3|0],x,groundH(x,z)-0.05,z,Math.atan2(tz*sd,-tx*sd));na++;RS.log.push(['angler',0]);}}
  // 4) Wegkreuze und Aussichtspunkte aus OSM (Bank mit Blick)
  {const cross=rsTpl([[tr(new THREE.BoxGeometry(0.16,2.6,0.16),[0,1.3,0]),0x6a4a2e],[tr(new THREE.BoxGeometry(1.1,0.14,0.14),[0,1.95,0]),0x6a4a2e],[tr(new THREE.BoxGeometry(0.5,0.18,0.5),[0,2.62,0]),0x4a3a2a],
      [tr(new THREE.BoxGeometry(0.06,0.5,0.06),[0,1.7,0.1]),0xc9a24a]]),bench=rsTpl([[tr(new THREE.BoxGeometry(1.8,0.06,0.42),[0,0.45,0]),0x9a6a40],[tr(new THREE.BoxGeometry(1.8,0.32,0.05),[0,0.72,-0.22],[-0.15,0,0]),0x9a6a40],...[-0.75,0.75].map(a=>[tr(new THREE.BoxGeometry(0.07,0.45,0.42),[a,0.22,0]),0x6a4a2e])]);
    for(const [k,n,x,z] of ULM.pois||[]){if(!inA(x,z))continue;const nr=nearestRoad(x,z,900);if(!nr)continue;
      if(k==='kreuz'){let px=x,pz=z;if(!freeL(px,pz,1)){const [lx,lz]=lateralPoint(nr.i,(nr.d>0?1:-1)*7);px=lx;pz=lz;if(!freeL(px,pz,0.5))continue;}rsPut(cross,px,groundH(px,pz)-0.05,pz,R(0,6));RS.log.push(['kreuz',nr.i,n]);}
      else if(k==='aussicht'&&freeL(x,z,1.5)){rsPut(bench,x,groundH(x,z)-0.03,z,Math.atan2(x-RX[nr.i],z-RZ[nr.i]));RS.log.push(['aussicht',nr.i,n]);}}}
  // 5) Strommasten mit Leitungen quer übers Land (meiden Orte, Strecke, Häuser und Wasser)
  {const tower=merge([...[[-1,-1],[1,-1],[-1,1],[1,1]].map(([a,b])=>[tube([a*2.6,0,b*2.6],[a*0.6,30,b*0.6],0.14,4),0x8a9096]),[tube([0,30,0],[0,36,0],0.18,4),0x8a9096],
      ...[24,30].flatMap(y=>[[tr(new THREE.BoxGeometry(y===24?14:10,0.35,0.5),[0,y,0]),0x8a9096]]),...[[-1,-1],[1,-1],[-1,1],[1,1]].flatMap(([a,b])=>[8,16].map(y=>[tube([a*(2.6-y*0.0667),y,b*(2.6-y*0.0667)],[-a*(2.6-(y+6)*0.0667),y+6,b*(2.6-(y+6)*0.0667)],0.06,3),0x8a9096])),
      ...[-6.5,-4.5,4.5,6.5].map(x=>[tr(new THREE.CylinderGeometry(0.12,0.12,1.4,6),[x,23.3,0]),0xe8e0d0]),...[-4.5,4.5].map(x=>[tr(new THREE.CylinderGeometry(0.12,0.12,1.4,6),[x,29.3,0]),0xe8e0d0])]);
    const items=[],LP=[];const nl=hi?2:low?1:1;
    for(let L=0;L<nl;L++){for(let tries=0;tries<20;tries++){const i=rng()*N|0,base=Math.atan2(RTX[i],RTZ[i])+Math.PI/2+R(-0.5,0.5),ux=Math.sin(base),uz=Math.cos(base);
        const pts=[];for(let s=-9000;s<=9000;s+=R(260,320)){let x=RX[i]+ux*s,z=RZ[i]+uz*s;if(!inA(x,z,300))continue;let ok=false;
          for(const sh of [0,40,-40,80,-80,120]){const px=x-uz*sh,pz=z+ux*sh;if(ulmZone(px,pz).d<0.03&&freeL(px,pz,6)&&slopeY(px,pz)>0.85){x=px;z=pz;ok=true;break;}}if(ok)pts.push([x,z]);else if(pts.length)pts.push(null);}
        const runs=[];let cur=[];for(const p of pts){if(p)cur.push(p);else{if(cur.length>3)runs.push(cur);cur=[];}}if(cur.length>3)runs.push(cur);if(!runs.length)continue;
        for(const run of runs){for(let k=0;k<run.length;k++){const [x,z]=run[k],y=groundH(x,z)-0.2;items.push({x,z,y,sx:1,sy:1,sz:1,ry:base,c:0xffffff});camOccAdd(rectPoly(x,z,base,6,6),y+36);
          if(k){const [x0,z0]=run[k-1],y0=groundH(x0,z0)-0.2;for(const [o,h] of [[-6.5,22.6],[-4.5,22.6],[4.5,22.6],[6.5,22.6],[-4.5,28.6],[4.5,28.6],[0,36]]){
            const ax=x0+Math.cos(base)*o,az=z0-Math.sin(base)*o,bx=x+Math.cos(base)*o,bz=z-Math.sin(base)*o,ay=y0+h,by=y+h,sag=Math.hypot(bx-ax,bz-az)*0.025;
            for(let q=0;q<12;q++){const t0=q/12,t1=(q+1)/12,f=t=>ay+(by-ay)*t-sag*4*t*(1-t);LP.push(ax+(bx-ax)*t0,f(t0),az+(bz-az)*t0,ax+(bx-ax)*t1,f(t1),az+(bz-az)*t1);}}}}}
        break;}}
    if(items.length){chunkedInstances(tower,new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.6,metalness:0.2}),items);
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(LP,3));const ln=new THREE.LineSegments(g,new THREE.LineBasicMaterial({color:0x3a3d42}));scene.add(ln);RS.log.push(['strom',items.length]);}}
  // 6) Windräder auf Anhöhen abseits der Strecke (Rotoren drehen sich)
  {const tw=merge([[tr(new THREE.CylinderGeometry(1.2,2.3,96,12),[0,48,0]),0xf2f2ee],[tr(new THREE.BoxGeometry(3,3.2,9),[0,97.5,1.5]),0xeeeeea],[tr(new THREE.CylinderGeometry(2.6,2.6,0.6,12),[0,0.3,0]),0xa8a8a2]]);
    const blade=merge([0,1,2].map(k=>[tr(new THREE.BoxGeometry(2.2,46,0.5),[0,24,0],[0,0,0]).applyMatrix4(new THREE.Matrix4().makeRotationZ(k*2.0944)),0xf4f4f0]).concat([[tr(new THREE.SphereGeometry(1.5,10,8),[0,0,0.6]),0xeeeeea]]));
    const spots=[];for(let k=0;k<4000&&spots.length<(hi?8:low?3:5);k++){const x=R(A.x0+800,A.x1-800),z=R(A.z0+800,A.z1-800),h=ulmHeight(x,z);if(h<115||nearestRoad(x,z,700)||ulmZone(x,z).d>0.01||!freeL(x,z,20)||slopeY(x,z)<0.95)continue;
      if(spots.some(s=>Math.hypot(s[0]-x,s[1]-z)<380))continue;const near=spots.length&&rng()<0.7?spots[spots.length-1]:null;if(near&&Math.hypot(near[0]-x,near[1]-z)>900)continue;spots.push([x,z]);}
    const tm=new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.5});
    for(const [x,z] of spots){const y=groundH(x,z)-0.3,t=new THREE.Mesh(tw,tm),ry=-0.6+R(-0.1,0.1);t.position.set(x,y,z);t.rotation.y=ry;t.castShadow=true;scene.add(t);camOccAdd(rectPoly(x,z,0,6,6),y+100);
      const r=new THREE.Mesh(blade,tm);r.position.set(x+Math.sin(ry)*6.6,y+97.5,z+Math.cos(ry)*6.6);r.rotation.set(0,ry,R(0,6.28),'YXZ');r.castShadow=true;scene.add(r);LAND.rotors.push({m:r,w:R(1.3,1.8)});}
    if(spots.length)RS.log.push(['windrad',spots.length]);}
  rsFlush(mat);
}
function stepLand(dt){for(const r of LAND.rotors)r.m.rotation.z-=r.w*dt;}
/* ---- Licht & Stimmung: leuchtende Lampen, Lichthöfe, nasse Straße, Bodennebel, Weihnachtsmarkt ---- */
// Material-Zusatz: warmweiße/gelbe Teile (Lampen, Scheinwerfer, Lichterketten) leuchten abends (NIGHT)
function glowMat(m,key){m.userData.obc=true;const prev=m.customProgramCacheKey;m.customProgramCacheKey=()=>'glow_'+key;
  m.onBeforeCompile=sh=>{sh.uniforms.uNight=NIGHT;sh.fragmentShader='uniform float uNight;\n'+sh.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
#if defined(USE_COLOR)
  totalEmissiveRadiance+=step(0.97,vColor.r)*step(0.85,vColor.g)*(1.0-step(0.86,vColor.b))*vec3(1.0,0.82,0.45)*uNight*1.6;
#endif`);};return m;}
// Lichthöfe um Laternen: Billboards in einem Zeichenaufruf (addiert, ohne Tiefe)
let HALO=null;const HALO_PTS=[]; // Lichthöfe: Laternen an der Strecke und auf Brücken, gebaut in decorate
function buildHalos(pts){HALO=null;if(!pts.length)return;const base=new THREE.PlaneGeometry(1,1),g=new THREE.InstancedBufferGeometry();g.index=base.index;g.setAttribute('position',base.attributes.position);g.setAttribute('uv',base.attributes.uv);
  g.setAttribute('iPos',new THREE.InstancedBufferAttribute(new Float32Array(pts.flat()),3));g.instanceCount=pts.length;
  const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{uNight:NIGHT},
    vertexShader:'attribute vec3 iPos;varying vec2 vUv;varying float vF;void main(){vUv=uv;vec4 mv=viewMatrix*vec4(iPos,1.0);float d=-mv.z;vF=(1.0-smoothstep(300.0,700.0,d))*smoothstep(3.0,10.0,d);mv.xy+=position.xy*(2.6+d*0.012);gl_Position=projectionMatrix*mv;}',
    fragmentShader:'uniform float uNight;varying vec2 vUv;varying float vF;void main(){float r=length(vUv-0.5)*2.0,a=pow(max(0.0,1.0-r),2.2);gl_FragColor=vec4(vec3(1.0,0.8,0.48)*a*uNight*vF*0.9,1.0);}'});
  HALO=new THREE.Mesh(g,m);HALO.frustumCulled=false;HALO.renderOrder=3;scene.add(HALO);}
// Nasse Straße: dunkler, Pfützen mit Himmelsfarbe (WET 0…1 folgt dem Regen: schnell nass, langsam trocken)
const WET={value:0};
function wetRoad(m,key){m.userData.obc=true;m.customProgramCacheKey=()=>'wet_'+key;
  m.onBeforeCompile=sh=>{sh.uniforms.uWet=WET;sh.uniforms.uSky={value:HORIZON};sh.uniforms.uRefl=REFL;sh.fragmentShader='uniform float uWet,uRefl;\nuniform vec3 uSky;\nfloat hn(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}\nfloat vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(hn(i),hn(i+vec2(1,0)),f.x),mix(hn(i+vec2(0,1)),hn(i+vec2(1,1)),f.x),f.y);}\n'+
    sh.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
  if(uWet>0.01){diffuseColor.rgb*=1.0-0.3*uWet;
#ifdef USE_MAP
    float e=1.0-smoothstep(0.0,0.2,min(vUv.x,1.0-vUv.x)),pn=vn(vec2(vUv.x*7.0,vUv.y*5.0))*0.7+vn(vec2(vUv.x*19.0,vUv.y*13.0))*0.3,pud=smoothstep(0.66,0.72,pn+e*0.22)*smoothstep(0.3,0.8,uWet);
    diffuseColor.rgb=mix(diffuseColor.rgb,uSky*0.62,pud*0.8);
#endif
  }`).replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
  {float fr=pow(1.0-abs(dot(normalize(vViewPosition),normal)),5.0);totalEmissiveRadiance+=uSky*fr*(0.16*uRefl+0.45*uWet);}`);};return m;} // Asphalt glänzt bei flachem Blick (nass deutlich)
function stepWet(dt){const r=+curWx().rain||0,tg=SEAS.snow?0:r;WET.value+=(tg-WET.value)*Math.min(1,dt/(tg>WET.value?50:240));}
// Bodennebel am Morgen: zwei, drei halbdurchsichtige Schichten im Tal, die mit der Kamera wandern (nur sichtbar, wenn man von oben schaut)
const MIST={layers:[],a:0};
function buildMist(){MIST.layers=[];if(S.quality==='low')return;const tex=canvasTex(256,256,(x,w,h)=>{x.clearRect(0,0,w,h);for(let k=0;k<70;k++){const cx=Math.random()*w,cy=Math.random()*h,r=18+Math.random()*60;
    wrapDraw(w,h,cx,cy,r,(X,Y)=>{const g=x.createRadialGradient(X,Y,0,X,Y,r);g.addColorStop(0,'rgba(255,255,255,.55)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(X-r,Y-r,2*r,2*r);});}},true);
  tex.repeat.set(6,6);const n=S.quality==='high'?4:2,base=IS_ULM?WATER_Y:0;
  for(let k=0;k<n;k++){const m=new THREE.Mesh(new THREE.PlaneGeometry(2600,2600),new THREE.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,opacity:0,color:0xf4f2ee}));
    m.rotation.x=-Math.PI/2;m.userData.y=base+4+k*(IS_ULM?6:3);m.renderOrder=2;m.frustumCulled=false;m.visible=false;scene.add(m);MIST.layers.push(m);}}
function stepMist(dt,t){if(!MIST.layers.length)return;const W=curWx(),tg=curTod()==='morgen'&&!(+W.rain>0.2)?(W.fog>1.5?1:0.75):0;MIST.a+=(tg-MIST.a)*Math.min(1,dt/30);
  const c=camera.position;MIST.layers.forEach((m,k)=>{const y=m.userData.y,vis=MIST.a>0.02&&c.y>y+1.5;m.visible=vis;if(!vis)return;m.position.set(Math.floor(c.x/40)*40,y,Math.floor(c.z/40)*40);
    m.material.opacity=MIST.a*0.34*sat((c.y-y-1.5)/6);m.material.map.offset.set(t*0.0012*(k+1),t*0.0008);});}
// Weihnachtsmarkt auf dem Münsterplatz im Advent (oder im Winter): Holzbuden mit Lichterketten und ein Christbaum
function xmasTime(){const d=new Date(),m=d.getMonth(),day=d.getDate();return S.season==='auto'?(m===10&&day>=24)||(m===11&&day<=23):SEAS.k==='winter';}
function buildXmas(mat){if(!IS_ULM||!xmasTime()||!ULM.places.muenster)return;const [mx,mz]=ULM.places.muenster,rng=mulberry32(1224);
  const hut=c=>rsTpl([[tr(new THREE.BoxGeometry(2.8,2.2,2.2),[0,1.1,0]),0x8a5a36],[tr(new THREE.BoxGeometry(2.2,0.9,0.05),[0,1.35,1.11]),0x2a2018],[tr(new THREE.BoxGeometry(2.9,0.12,0.5),[0,0.95,1.3]),0x6a4428],
    [tr(new THREE.BoxGeometry(3.2,0.12,1.5),[0,2.6,0.5],[0.62,0,0]),c],[tr(new THREE.BoxGeometry(3.2,0.12,1.5),[0,2.6,-0.5],[-0.62,0,0]),c],
    ...Array.from({length:9},(_,k)=>[tr(new THREE.SphereGeometry(0.06,6,4),[-1.4+k*0.35,2.2,1.3]),0xffe070])]);
  const huts=[hut(0xb02a2a),hut(0xeef2f6),hut(0x2a6a3a)],tree=rsTpl([[tr(new THREE.CylinderGeometry(0.25,0.35,2,8),[0,1,0]),0x5a3f28],...[[3.2,4,3],[2.6,3.4,5.2],[1.9,3,7.2],[1.1,2.4,9]].map(([r,h,y])=>[tr(new THREE.ConeGeometry(r,h,10),[0,y,0]),0x2f5f2c]),
    ...Array.from({length:26},(_,k)=>{const a=k*2.4,y=2.6+(k/26)*7.4,r=3.0*(1-(y-2)/9.2);return [tr(new THREE.SphereGeometry(0.1,6,4),[Math.cos(a)*r,y,Math.sin(a)*r]),k%3?0xffe070:0xf04040];}),[tr(new THREE.OctahedronGeometry(0.4),[0,10.6,0]),0xffe070]]);
  let n=0,tp=false;for(let k=0;k<400&&n<14;k++){const a=rng()*6.28,r=25+rng()*70,x=mx+Math.cos(a)*r,z=mz+Math.sin(a)*r;
    if(nearestRoad(x,z,7)||nearVRoad(x,z,4.5)||houseAt(x,z,2.2)||!footFree(x,z,2.5)||RS.occ.has(Math.floor(x/2)+'|'+Math.floor(z/2)))continue;
    if(!tp){rsPut(tree,x,groundH(x,z)-0.05,z,0);rsMark(x,z,4);camOccAdd(rectPoly(x,z,0,6,6),groundH(x,z)+10);tp=true;continue;}
    const nr=nearestRoad(x,z,60),ry=nr?Math.atan2(RX[nr.i]-x,RZ[nr.i]-z):rng()*6;rsPut(huts[n%3],x,groundH(x,z)-0.05,z,ry);rsMark(x,z,2);camOccAdd(rectPoly(x,z,ry,2.4,3),groundH(x,z)+3);n++;}
  if(n)RS.log.push(['weihnachtsmarkt',0,n]);}
/* ---- Wahrzeichen ---- */
function std(c,r=0.8,m=0,extra={}){return new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:m,...extra});}
// Viele Einzelteile eines Bauwerks zu wenigen Meshes (je Material) zusammenfassen – spart Zeichenaufrufe
function mergeGroup(G){G.updateMatrixWorld(true);const inv=new THREE.Matrix4().copy(G.matrixWorld).invert(),buckets=new Map(),drop=[],keep=[];
  G.traverse(o=>{if(!o.isMesh||o.isInstancedMesh||Array.isArray(o.material)||o.material.isShaderMaterial)return;
    let g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();for(const k of Object.keys(g.attributes))if(!['position','normal','uv','color'].includes(k))g.deleteAttribute(k);
    if(!g.attributes.normal)g.computeVertexNormals();if(!g.attributes.uv)g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(g.attributes.position.count*2),2));
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv,o.matrixWorld));const key=o.material.uuid+(g.attributes.color?'c':'');
    if(!buckets.has(key))buckets.set(key,{m:o.material,list:[]});buckets.get(key).list.push(g);drop.push(o);});
  if(drop.length<2)return;for(const o of drop)o.parent.remove(o);
  for(const {m,list} of buckets.values()){let n=0;for(const g of list)n+=g.attributes.position.count;const col=list.every(g=>g.attributes.color);
    const P=new Float32Array(n*3),Nn=new Float32Array(n*3),U=new Float32Array(n*2),C=col?new Float32Array(n*3):null;let o=0;
    for(const g of list){const c=g.attributes.position.count;P.set(g.attributes.position.array,o*3);Nn.set(g.attributes.normal.array,o*3);U.set(g.attributes.uv.array,o*2);if(C)C.set(g.attributes.color.array,o*3);o+=c;}
    const bg=new THREE.BufferGeometry();bg.setAttribute('position',new THREE.BufferAttribute(P,3));bg.setAttribute('normal',new THREE.BufferAttribute(Nn,3));bg.setAttribute('uv',new THREE.BufferAttribute(U,2));if(C)bg.setAttribute('color',new THREE.BufferAttribute(C,3));
    const mm=new THREE.Mesh(bg,m);mm.castShadow=mm.receiveShadow=true;G.add(mm);}}
// Bauwerk an p=[x,z] setzen; steht der echte Grundriss (Bounding-Box) auf einer Straße oder im Fluss, wird es auf den
// nächsten freien Platz geschoben (p wird angepasst). o.rect: eigener Grundriss [x0,x1,z0,z1] (lokal), o.fixed: nicht schieben
function landFit(group,p,ry,o){let R=o.rect;if(!R){group.position.set(0,0,0);group.rotation.set(0,0,0);group.updateMatrixWorld(true);const b=new THREE.Box3().setFromObject(group);R=[b.min.x,b.max.x,b.min.z,b.max.z];}
  const c=Math.cos(ry),sn=Math.sin(ry),st=Math.max(2.5,Math.min(6,(R[1]-R[0])/5,(R[3]-R[2])/5)),clr=o.clr||6.2;
  const free=(px,pz)=>{for(let u=R[0];u<=R[1]+0.01;u+=st)for(let v=R[2];v<=R[3]+0.01;v+=st){const x=px+c*u+sn*v,z=pz-sn*u+c*v;
      if(nearestRoad(x,z,clr))return false;const vr=nearVRoad(x,z,9);if(vr&&vr.d<(vr.s.w||4)+1)return false;if(riverDist(x,z).d<RIVER_HW+3)return false;}return true;};
  if(o.fixed)return R;
  for(let r=0;r<=(o.maxR||130);r+=3){const n=r?Math.max(8,Math.round(r*1.2)):1;for(let a=0;a<n;a++){const an=a/n*Math.PI*2,x=p[0]+Math.cos(an)*r,z=p[1]+Math.sin(an)*r;
    if(free(x,z)){if(r)console.log('Bauwerk verschoben um',r,'m');p[0]=x;p[1]=z;return R;}}}
  console.warn('Kein freier Platz für Bauwerk bei',p.map(Math.round));return R;}
function addAt(group,p,ry=0,yOff=0,o={}){const R=landFit(group,p,ry,o),x=p[0],z=p[1],y=finalHeight(x,z)+yOff;
  {const c=Math.cos(ry),sn=Math.sin(ry),cs=[[R[0],R[2]],[R[1],R[2]],[R[0],R[3]],[R[1],R[3]]].map(([u,v])=>[x+c*u+sn*v,z-sn*u+c*v]);
    if(!o.noCam){group.position.set(0,0,0);group.rotation.set(0,0,0);group.updateMatrixWorld(true);const bb=new THREE.Box3().setFromObject(group);camOccAdd([cs[0],cs[1],cs[3],cs[2]],y+bb.max.y);}
    const xs=cs.map(q=>q[0]),zs=cs.map(q=>q[1]);LANDMARK_FOOT.push({x:(Math.min(...xs)+Math.max(...xs))/2,z:(Math.min(...zs)+Math.max(...zs))/2,hx:(Math.max(...xs)-Math.min(...xs))/2,hz:(Math.max(...zs)-Math.min(...zs))/2});}group.position.set(x,y,z);group.rotation.y=ry;group.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});mergeGroup(group);scene.add(group);return group;}
function box(w,h,d,mat,x=0,y=0,z=0){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.position.set(x,y+h/2,z);return m;} // mat auch als Liste je Seite (+x,−x,+y,−y,+z,−z)
function gothicTex(cols,rows,base='#cdbca3'){return canvasTex(512,512,(x,w,h)=>{x.fillStyle=base;x.fillRect(0,0,w,h);
  for(let k=0;k<4000;k++){const v=Math.random()*30-15;x.fillStyle=`rgba(${120+v},${100+v},${80+v},.08)`;x.fillRect(Math.random()*w,Math.random()*h,6,3);}
  const cw=w/cols,rh=h/rows;for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){const x0=c*cw+cw*0.3,ww=cw*0.4,y0=r*rh+rh*0.12,hh=rh*0.76;
    x.fillStyle='#2b3440';x.beginPath();x.moveTo(x0,y0+hh);x.lineTo(x0,y0+ww*0.6);x.quadraticCurveTo(x0,y0,x0+ww/2,y0-ww*0.1);x.quadraticCurveTo(x0+ww,y0,x0+ww,y0+ww*0.6);x.lineTo(x0+ww,y0+hh);x.fill();
    x.strokeStyle='#8a7c66';x.lineWidth=2;x.beginPath();x.moveTo(x0+ww/2,y0);x.lineTo(x0+ww/2,y0+hh);x.stroke();
    x.fillStyle='rgba(120,90,60,.35)';x.fillRect(c*cw,0,cw*0.1,h);}});}
function spire(r0,h,mat,seg=8){const g=new THREE.ConeGeometry(r0,h,seg);g.translate(0,h/2,0);return new THREE.Mesh(g,mat);}
function spatz(){const g=new THREE.Group(),brown=std(0x9a6a3a,0.8),light=std(0xe8d3b0,0.8),dark=std(0x4a3222,0.8);
  const body=new THREE.Mesh(new THREE.SphereGeometry(0.5,12,10),brown);body.scale.set(0.8,0.75,1.1);body.position.y=0.55;g.add(body);
  const belly=new THREE.Mesh(new THREE.SphereGeometry(0.42,10,8),light);belly.scale.set(0.75,0.7,0.95);belly.position.set(0,0.45,0.08);g.add(belly);
  const head=new THREE.Mesh(new THREE.SphereGeometry(0.33,12,10),brown);head.position.set(0,1.0,0.42);g.add(head);
  const cap=new THREE.Mesh(new THREE.SphereGeometry(0.34,10,8,0,Math.PI*2,0,Math.PI/2.4),std(0x6b6f78,0.8));cap.position.copy(head.position);g.add(cap);
  const beak=new THREE.Mesh(new THREE.ConeGeometry(0.1,0.26,6),std(0xf0b030,0.6));beak.rotation.x=Math.PI/2;beak.position.set(0,0.98,0.78);g.add(beak);
  for(const s of [-1,1]){const e=new THREE.Mesh(new THREE.SphereGeometry(0.06,6,6),std(0x111111,0.3));e.position.set(s*0.16,1.08,0.68);g.add(e);
    const w=new THREE.Mesh(new THREE.SphereGeometry(0.3,8,6),dark);w.scale.set(0.3,0.6,1.0);w.position.set(s*0.38,0.62,-0.05);g.add(w);}
  const tail=new THREE.Mesh(new THREE.BoxGeometry(0.34,0.06,0.55),dark);tail.position.set(0,0.62,-0.62);tail.rotation.x=-0.5;g.add(tail);
  const straw=new THREE.Mesh(new THREE.CylinderGeometry(0.025,0.025,1.4,4),std(0xf2d060,0.7));straw.rotation.z=Math.PI/2;straw.position.set(0,0.94,0.86);g.add(straw);
  for(const s of [-1,1]){const l=new THREE.Mesh(new THREE.CylinderGeometry(0.03,0.03,0.3,4),std(0xd08a30));l.position.set(s*0.14,0.12,0.05);g.add(l);}
  return g;}
function buildMuenster(p){
  const G=new THREE.Group(),stone=std(0xd8c9b1,0.9),stoneD=std(0xc4b398,0.9),roof=std(0x5f6468,0.75,0,{side:THREE.DoubleSide}),win=new THREE.MeshStandardMaterial({map:gothicTex(8,1),roughness:0.9}),
    winT=new THREE.MeshStandardMaterial({map:gothicTex(2,3),roughness:0.9});
  // Mittelschiff (41,6 m), Seitenschiffe (20,6 m), Chor, Westturm 161,5 m, Chortürme 86 m – Achse West→Ost (x)
  const nave=box(84,41.6,16,win,-1,0,0);G.add(nave);
  const rN=new THREE.Mesh(gableGeo(),roof);rN.scale.set(17,17,84);rN.rotation.y=Math.PI/2;rN.position.set(-1,41.6,0);
  // Satteldach entlang x: gableGeo hat First entlang z → drehen
  G.add(rN);
  for(const s of [-1,1]){G.add(box(84,20.6,16,win,-1,0,s*16));
    const ra=new THREE.Mesh(new THREE.BoxGeometry(84,0.6,17),roof);ra.position.set(-1,21,s*16.2);ra.rotation.x=s*-0.32;G.add(ra);
    for(let i=0;i<10;i++){const bx=-42+i*9.3;G.add(box(2.2,24,3,stoneD,bx,0,s*24.6));const pn=spire(1.3,7,stoneD,4);pn.position.set(bx,24,s*24.6);G.add(pn);
      const fb=box(1.2,1.2,9,stoneD,bx,32,s*13.5);fb.rotation.x=s*0.55;G.add(fb);}}
  // Ulmer Spatz auf dem Dachfirst
  {const sp=spatz();sp.position.set(-22,41.6+17-0.6,0);sp.scale.setScalar(2.6);sp.rotation.y=Math.PI/2;G.add(sp);}
  // Chor mit Apsis
  G.add(box(24,30,15,win,52,0,0));const ap=new THREE.Mesh(new THREE.CylinderGeometry(7.5,7.5,30,8,1,false,0,Math.PI),win);ap.position.set(64,15,0);ap.rotation.y=-Math.PI/2;G.add(ap);
  const rc=new THREE.Mesh(gableGeo(),roof);rc.scale.set(15.5,13,24);rc.rotation.y=Math.PI/2;rc.position.set(52,30,0);G.add(rc);
  const rap=new THREE.Mesh(new THREE.ConeGeometry(7.8,13,8,1,false,0,Math.PI),roof);rap.position.set(64,36.5,0);rap.rotation.y=-Math.PI/2;G.add(rap);
  // Chortürme
  for(const s of [-1,1]){G.add(box(8,52,8,winT,38,0,s*10.5));const o=new THREE.Mesh(new THREE.CylinderGeometry(3.6,3.9,12,8),stone);o.position.set(38,58,s*10.5);G.add(o);
    const sp=spire(3.6,22,stoneD,8);sp.position.set(38,64,s*10.5);G.add(sp);}
  // Westturm: Schaft, Achteck, durchbrochener Helm
  G.add(box(24,72,24,winT,-55,0,0));
  const portal=box(1,14,9,std(0x3a3128),-67.1,0,0);G.add(portal);
  for(const sx of [-1,1])for(const sz of [-1,1]){const pn=spire(1.6,14,stoneD,4);pn.position.set(-55+sx*11,72,sz*11);G.add(pn);}
  const oct=new THREE.Mesh(new THREE.CylinderGeometry(8.6,9.8,30,8),winT);oct.position.set(-55,87,0);G.add(oct);
  const gal=new THREE.Mesh(new THREE.CylinderGeometry(10.2,10.2,1.2,8),stoneD);gal.position.set(-55,102.4,0);G.add(gal);
  const helmTex=canvasTex(256,512,(x,w,h)=>{x.fillStyle='#cdbca3';x.fillRect(0,0,w,h);x.fillStyle='rgba(40,50,60,.85)';
    for(let r=0;r<16;r++)for(let c=0;c<4;c++){const cx=c*w/4+w/8,cy=r*h/16+h/32;x.beginPath();x.ellipse(cx,cy,w/14,h/48,0,0,7);x.fill();}
    x.strokeStyle='#a89679';x.lineWidth=5;for(let c=0;c<=4;c++){x.beginPath();x.moveTo(c*w/4,0);x.lineTo(c*w/4,h);x.stroke();}},false);
  const helm=spire(8.2,56,new THREE.MeshStandardMaterial({map:helmTex,roughness:0.9}),8);helm.position.set(-55,103,0);G.add(helm);
  const fin=new THREE.Mesh(new THREE.SphereGeometry(0.9,8,6),stoneD);fin.position.set(-55,160.5,0);G.add(fin);
  for(let i=0;i<8;i++){const a=i/8*Math.PI*2,pn=spire(0.9,9,stoneD,4);pn.position.set(-55+Math.cos(a)*9.6,103,Math.sin(a)*9.6);G.add(pn);}
  addAt(G,p,0,-1,{fixed:true});LANDMARK_FOOT.push({x:p[0]+2,z:p[1],hx:72,hz:28});LANDMARK_FOOT.push({x:p[0]-60,z:p[1],hx:140,hz:62});return G;}
function buildGeorg(p){
  const G=new THREE.Group(),brick=new THREE.MeshStandardMaterial({map:canvasTex(256,256,(x,w,h)=>{x.fillStyle='#9c4a36';x.fillRect(0,0,w,h);
    for(let r=0;r<64;r++)for(let c=0;c<16;c++){const v=Math.random()*30-15;x.fillStyle=`rgb(${150+v},${72+v/2},${54+v/2})`;x.fillRect(c*16+(r%2)*8,r*4,15,3);}},true),roughness:0.9}),
    copper=std(0x5f9e8f,0.55,0.25),roof=std(0x8b3a2b,0.8,0,{side:THREE.DoubleSide}),win=new THREE.MeshStandardMaterial({map:gothicTex(6,1,'#a45240'),roughness:0.9});
  brick.map.repeat.set(4,4);
  G.add(box(22,24,46,win,0,0,-6));const r=new THREE.Mesh(gableGeo(),roof);r.scale.set(23,14,46);r.position.set(0,24,-6);G.add(r);
  G.add(box(30,16,10,win,0,0,-22));
  // Turm in voller Schiffbreite vorn (Richtung Olgastraße), Helm mit vier Ecktürmchen
  G.add(box(20,52,12,brick,0,0,22));const gab=new THREE.Mesh(gableGeo(),brick);gab.scale.set(20,8,12);gab.rotation.y=Math.PI/2;gab.position.set(0,52,22);G.add(gab);
  const h=spire(6.5,30,copper,8);h.position.set(0,56,22);G.add(h);
  for(const sx of [-1,1])for(const sz of [-1,1]){const t=spire(1.4,12,copper,6);t.position.set(sx*8.5,52,22+sz*4.5);G.add(t);}
  const cross=box(0.4,3,0.4,std(0xd4af37,0.4,0.8),0,86,22);G.add(cross);
  addAt(G,p,0,-0.5);LANDMARK_FOOT.push({x:p[0],z:p[1],hx:16,hz:32});}
function buildPaulus(p){
  const G=new THREE.Group(),conc=std(0xbfb8ab,0.95),roof=std(0x70716f,0.8,0,{side:THREE.DoubleSide});
  G.add(box(48,20,22,conc,0,0,0));const r=new THREE.Mesh(gableGeo(),roof);r.scale.set(22.5,9,48);r.rotation.y=Math.PI/2;r.position.set(0,20,0);G.add(r);
  const cyl=new THREE.Mesh(new THREE.CylinderGeometry(11,11,18,24),conc);cyl.position.set(-26,9,0);G.add(cyl);
  for(const s of [-1,1]){const t=new THREE.Mesh(new THREE.CylinderGeometry(3.2,3.4,40,16),conc);t.position.set(26,20,s*8);G.add(t);
    const pom=new THREE.Mesh(new THREE.SphereGeometry(4.2,16,12),conc);pom.scale.set(1,1.25,1);pom.position.set(26,44,s*8);G.add(pom);
    const sp=spire(0.8,6,conc,6);sp.position.set(26,48.5,s*8);G.add(sp);}
  addAt(G,p,0,-0.5);LANDMARK_FOOT.push({x:p[0],z:p[1],hx:40,hz:20});}
// Rathaus: bemalte Renaissance-Fassade (Figuren, Wappen, Friese) und die astronomische Uhr am Ostgiebel
function rathausFacadeTex(){return canvasTex(1024,256,(x,w,h)=>{x.fillStyle='#e9d3a6';x.fillRect(0,0,w,h);
  const fig=(cx,cy,s,robe,cape)=>{x.fillStyle=robe;x.beginPath();x.moveTo(cx-10*s,cy+30*s);x.lineTo(cx+10*s,cy+30*s);x.lineTo(cx+5*s,cy-4*s);x.lineTo(cx-5*s,cy-4*s);x.closePath();x.fill();
    x.fillStyle=cape;x.fillRect(cx-7*s,cy-4*s,14*s,10*s);x.fillStyle='#e8c09a';x.beginPath();x.arc(cx,cy-9*s,5*s,0,7);x.fill();x.fillStyle='#5a3a22';x.fillRect(cx-5*s,cy-15*s,10*s,3*s);};
  // Friese oben und unten, Eckquader
  for(const [y,c] of [[4,'#a8382f'],[12,'#2f5a7a'],[h-22,'#2f5a7a'],[h-14,'#a8382f']]){x.fillStyle=c;x.fillRect(0,y,w,6);}
  x.fillStyle='#c9952e';for(let i=0;i<w;i+=16)x.fillRect(i,18,8,4);
  // drei Fensterreihen mit gemalten Rahmen, dazwischen Bildfelder mit Figuren und Wappen
  const cols=['#a8382f','#2f6b8a','#c9952e','#3d7a4a','#7a3b6e'],nW=12;
  for(let k=0;k<nW;k++){const cx=(k+0.5)*w/nW;
    for(const [wy,wh] of [[40,34],[96,34],[152,40]]){x.fillStyle='#7a5a3a';x.fillRect(cx-14,wy-4,28,wh+8);x.fillStyle='#34485c';x.fillRect(cx-11,wy,22,wh);
      x.beginPath();x.arc(cx,wy,11,Math.PI,0);x.fill();x.fillStyle='#e9d3a6';x.fillRect(cx-1,wy,2,wh);x.fillRect(cx-11,wy+wh*0.45,22,2);}
    if(k<nW-1){const px=(k+1)*w/nW,c=cols[k%5];x.fillStyle=c;x.globalAlpha=0.85;x.fillRect(px-20,36,40,150);x.globalAlpha=1;x.strokeStyle='#c9952e';x.lineWidth=2;x.strokeRect(px-20,36,40,150);
      fig(px,78,1,cols[(k+2)%5],'#e9d3a6');fig(px,140,1,cols[(k+3)%5],'#c9952e');
      if(k%3===1){x.fillStyle='#f2f2ee';x.beginPath();x.moveTo(px-9,100);x.lineTo(px+9,100);x.lineTo(px+9,112);x.quadraticCurveTo(px,124,px-9,112);x.closePath();x.fill();x.fillStyle='#1e1e1e';x.fillRect(px-9,106,18,3);}}}
  // Laubengang unten
  for(let k=0;k<nW;k++){const cx=(k+0.5)*w/nW;x.fillStyle='#2a2420';x.beginPath();x.moveTo(cx-24,h);x.lineTo(cx-24,h-18);x.arc(cx,h-18,24,Math.PI,0);x.lineTo(cx+24,h);x.fill();}},false);}
function astroClockTex(){return canvasTex(256,320,(x,w,h)=>{x.fillStyle='#e9d3a6';x.fillRect(0,0,w,h);x.fillStyle='#a8382f';x.fillRect(6,6,w-12,h-12);x.fillStyle='#e9d3a6';x.fillRect(14,14,w-28,h-28);
  const dial=(cx,cy,r,big)=>{x.fillStyle='#c9a24a';x.beginPath();x.arc(cx,cy,r,0,7);x.fill();x.fillStyle='#1d3a7a';x.beginPath();x.arc(cx,cy,r*0.86,0,7);x.fill();
    if(big){const zc=['#c9a24a','#2f6b8a','#a8382f'];for(let k=0;k<12;k++){x.fillStyle=zc[k%3];x.beginPath();x.moveTo(cx,cy);x.arc(cx,cy,r*0.62,k*Math.PI/6,(k+1)*Math.PI/6);x.closePath();x.fill();}
      x.fillStyle='#1d3a7a';x.beginPath();x.arc(cx,cy,r*0.42,0,7);x.fill();x.strokeStyle='#e8d48a';x.lineWidth=2;x.beginPath();x.arc(cx,cy,r*0.42,0,7);x.stroke();}
    x.strokeStyle='#f2f2ee';x.lineWidth=2;for(let k=0;k<24;k++){const a=k/24*6.283,r0=r*(k%2?0.8:0.74);x.beginPath();x.moveTo(cx+Math.cos(a)*r0,cy+Math.sin(a)*r0);x.lineTo(cx+Math.cos(a)*r*0.84,cy+Math.sin(a)*r*0.84);x.stroke();}
    x.strokeStyle='#e8c232';x.lineWidth=big?5:3;x.beginPath();x.moveTo(cx,cy);x.lineTo(cx+Math.cos(-1.1)*r*0.78,cy+Math.sin(-1.1)*r*0.78);x.stroke();
    if(big){x.fillStyle='#f0d040';x.beginPath();x.arc(cx+Math.cos(-1.1)*r*0.55,cy+Math.sin(-1.1)*r*0.55,8,0,7);x.fill();x.fillStyle='#dfe4ea';x.beginPath();x.arc(cx+Math.cos(2.2)*r*0.3,cy+Math.sin(2.2)*r*0.3,9,0,7);x.fill();
      x.fillStyle='#1d3a7a';x.beginPath();x.arc(cx+Math.cos(2.2)*r*0.3+4,cy+Math.sin(2.2)*r*0.3,8,0,7);x.fill();}
    x.fillStyle='#c9a24a';x.beginPath();x.arc(cx,cy,big?7:4,0,7);x.fill();};
  dial(w/2,72,44,false);dial(w/2,200,96,true);},false);}
function buildRathaus(p){
  const G=new THREE.Group(),paint=new THREE.MeshStandardMaterial({map:rathausFacadeTex(),roughness:0.85}),wall=std(0xe9d3a6,0.9),roof=std(0x9c4a32,0.8,0,{side:THREE.DoubleSide});
  G.add(box(48,17,20,[wall,wall,wall,wall,paint,paint],0,0,0));const r=new THREE.Mesh(gableGeo(),roof);r.scale.set(20.5,13,48);r.rotation.y=Math.PI/2;r.position.set(0,17,0);G.add(r);
  // Stufengiebel im Osten mit der astronomischen Uhr (1520), Erker an der Südostecke
  for(let i=0;i<5;i++){G.add(box(1.2,3,20-i*4,wall,24.6,17+i*2.6,0));}
  {const c=new THREE.Mesh(new THREE.PlaneGeometry(7,8.75),new THREE.MeshStandardMaterial({map:astroClockTex(),roughness:0.7}));c.position.set(24.06,10.5,0);c.rotation.y=Math.PI/2;G.add(c);}
  {const e=box(3.2,6,2.6,paint,21.5,7,11.3);G.add(e);const er=spire(2.2,3.2,roof,4);er.rotation.y=Math.PI/4;er.position.set(21.5,13,11.3);G.add(er);}
  addAt(G,p,0,-0.5);LANDMARK_FOOT.push({x:p[0],z:p[1],hx:28,hz:14});}
function buildStadthaus(p){const G=new THREE.Group(),w=std(0xf7f7f4,0.5),gl=std(0x5c7187,0.2,0.4);
  G.add(box(34,16,24,w,0,0,0));const c=new THREE.Mesh(new THREE.CylinderGeometry(12,12,16,32,1,false,0,Math.PI),w);c.position.set(17,8,0);c.rotation.y=-Math.PI/2;G.add(c);
  G.add(box(30,3,0.4,gl,0,6,-12.2));G.add(box(0.4,10,20,gl,-17.2,3,0));addAt(G,p,0.12,-0.3);LANDMARK_FOOT.push({x:p[0],z:p[1],hx:30,hz:16});}
function buildMetzgerturm(p){const G=new THREE.Group(),st=std(0xd9cdb6,0.9),roof=std(0x9c4a32,0.8,0,{side:THREE.DoubleSide});
  const t=box(8,28,8,new THREE.MeshStandardMaterial({map:gothicTex(1,3,'#d9cdb6'),roughness:0.9}),0,0,0);G.add(t);
  const r=spire(6.2,10,roof,4);r.rotation.y=Math.PI/4;r.position.set(0,28,0);G.add(r);G.rotation.z=0.035;
  {const dark=std(0x2a2420,0.9),arch=new THREE.Shape();arch.moveTo(-1.8,0);arch.lineTo(-1.8,3.2);arch.absarc(0,3.2,1.8,Math.PI,0,true);arch.lineTo(1.8,0);arch.closePath(); // Tordurchgang
    for(const s of [-1,1]){const m=new THREE.Mesh(new THREE.ShapeGeometry(arch),dark);m.position.set(0,0,s*4.03);if(s<0)m.rotation.y=Math.PI;G.add(m);}
    const clk=new THREE.Mesh(new THREE.CircleGeometry(1.3,24),new THREE.MeshStandardMaterial({map:canvasTex(128,128,(x,w,h)=>{x.fillStyle='#1d3a7a';x.fillRect(0,0,w,h);x.strokeStyle='#e8c232';x.lineWidth=6;x.beginPath();x.arc(64,64,56,0,7);x.stroke();
      x.lineWidth=4;for(let k=0;k<12;k++){const a=k/12*6.283;x.beginPath();x.moveTo(64+Math.cos(a)*42,64+Math.sin(a)*42);x.lineTo(64+Math.cos(a)*52,64+Math.sin(a)*52);x.stroke();}x.lineWidth=5;x.beginPath();x.moveTo(64,64);x.lineTo(64,24);x.moveTo(64,64);x.lineTo(92,70);x.stroke();},false),roughness:0.6}));
    clk.position.set(0,22,4.04);G.add(clk);}
  addAt(G,p,0,-0.5);G.rotation.z=0.04;LANDMARK_FOOT.push({x:p[0],z:p[1],hx:8,hz:8});}
function buildSchiefesHaus(p){const G=new THREE.Group(),tim=new THREE.MeshStandardMaterial({map:canvasTex(256,256,(x,w,h)=>{x.fillStyle='#f1e9d6';x.fillRect(0,0,w,h);
    x.strokeStyle='#5a3a22';x.lineWidth=7;for(let i=0;i<=4;i++){x.beginPath();x.moveTo(i*w/4,0);x.lineTo(i*w/4,h);x.stroke();}for(let j=0;j<=3;j++){x.beginPath();x.moveTo(0,j*h/3);x.lineTo(w,j*h/3);x.stroke();}
    for(let i=0;i<4;i++){x.beginPath();x.moveTo(i*w/4,h/3);x.lineTo((i+1)*w/4,2*h/3);x.stroke();}x.fillStyle='#3d4f61';for(let i=0;i<4;i++)x.fillRect(i*w/4+18,h/3+12,26,30);},false),roughness:0.9}),roof=std(0x8a3b2a,0.8,0,{side:THREE.DoubleSide});
  const b=box(10,11,9,tim,0,0,0);G.add(b);const r=new THREE.Mesh(gableGeo(),roof);r.scale.set(9.5,6,10.5);r.position.set(0,11,0);G.add(r);G.rotation.z=0.09;
  addAt(G,p,0.4,-0.3);G.rotation.z=0.1;LANDMARK_FOOT.push({x:p[0],z:p[1],hx:8,hz:8});
  // Blau-Kanal im Fischerviertel
  const ch=new THREE.Mesh(new THREE.PlaneGeometry(7,120),std(0x4f7f7a,0.2,0.1));ch.rotation.x=-Math.PI/2;ch.rotation.z=0.75;ch.position.set(p[0]+12,finalHeight(p[0]+12,p[1])-0.4,p[1]+35);scene.add(ch);}
function buildHbf(p){const G=new THREE.Group(),w=std(0xe4e0d8,0.8),gl=std(0x4f6578,0.2,0.4),roof=std(0x6b6e72,0.7,0,{side:THREE.DoubleSide});
  G.add(box(26,15,120,w,0,0,0));G.add(box(26.2,3,118,gl,0,8,0));G.add(box(30,1.2,124,roof,0,15,0));
  // Gleisfeld westlich
  const tracks=new THREE.Group(),rail=std(0x6a6a6a,0.5,0.6),ballast=std(0x8d857c,1);
  for(let k=0;k<10;k++){const tx=-30-k*6;tracks.add(box(4,0.3,900,ballast,tx,0,-170));for(const s of [-0.72,0.72])tracks.add(box(0.12,0.4,900,rail,tx+s,0.3,-170));}
  for(let k=0;k<4;k++){const px=-33-k*12;tracks.add(box(3,0.9,220,std(0xb5b0a6,0.9),px,0,-40));tracks.add(box(4,0.3,200,roof,px,4.2,-40));for(let i=0;i<10;i++)tracks.add(box(0.3,4.2,0.3,rail,px,0,-130+i*20));}
  G.add(tracks);addAt(G,p,0,-0.3,{rect:[-15,15,-62,62]});LANDMARK_FOOT.push({x:p[0]-35,z:p[1]-170,hx:80,hz:460});}
function buildWilhelmsburg(p){const G=new THREE.Group(),lime=new THREE.MeshStandardMaterial({map:canvasTex(256,128,(x,w,h)=>{x.fillStyle='#d8d2c2';x.fillRect(0,0,w,h);
    x.fillStyle='#3e4650';for(let r=0;r<3;r++)for(let k=0;k<12;k++)x.fillRect(6+k*21,14+r*38,9,18);},true),roughness:0.95}),roof=std(0x7c8186,0.6,0.3,{side:THREE.DoubleSide});
  lime.map.repeat.set(8,1);
  // Vierflügelanlage 200 × 130 m mit Innenhof, Tor im Südflügel
  G.add(box(200,19,18,lime,0,0,-56));G.add(box(18,19,94,lime,-91,0,0));G.add(box(18,19,94,lime,91,0,0));
  G.add(box(84,19,18,lime,-58,0,56));G.add(box(84,19,18,lime,58,0,56));G.add(box(32,8,18,lime,0,11,56));
  for(const [x,z,w,d] of [[0,-56,200,18],[-91,0,18,94],[91,0,18,94],[-58,56,84,18],[58,56,84,18]]){const r=new THREE.Mesh(new THREE.BoxGeometry(w+1,1.2,d+1),roof);r.position.set(x,19.6,z);G.add(r);}
  for(const s of [-1,1]){const t=box(14,30,14,lime,s*24,0,58);G.add(t);const tr=new THREE.Mesh(new THREE.BoxGeometry(15,1.5,15),roof);tr.position.set(s*24,30.7,58);G.add(tr);}
  addAt(G,p,0,-0.8);LANDMARK_FOOT.push({x:p[0],z:p[1],hx:108,hz:72});}
function buildFort(p,size,name){const G=new THREE.Group(),wall=std(0xb7a68c,0.95),grass=std(0x5f8a45,1);
  const n=5;for(let i=0;i<n;i++){const a0=i/n*Math.PI*2,a1=(i+1)/n*Math.PI*2,x0=Math.cos(a0)*size,z0=Math.sin(a0)*size,x1=Math.cos(a1)*size,z1=Math.sin(a1)*size;
    const l=Math.hypot(x1-x0,z1-z0),w=box(l,8,6,wall,0,0,0);w.position.set((x0+x1)/2,4,(z0+z1)/2);w.rotation.y=-Math.atan2(z1-z0,x1-x0);G.add(w);
    const top=new THREE.Mesh(new THREE.BoxGeometry(l,2,10),grass);top.position.set((x0+x1)/2,8.5,(z0+z1)/2);top.rotation.y=-Math.atan2(z1-z0,x1-x0);G.add(top);}
  G.add(box(size*0.7,10,size*0.35,std(0xc9b99c,0.9),0,0,0));
  addAt(G,p,0,-1);LANDMARK_FOOT.push({x:p[0],z:p[1],hx:size+10,hz:size+10});}
function buildUni(p){const G=new THREE.Group(),c=std(0xc5c7c4,0.85),gl=std(0x4f6578,0.2,0.4),r=std(0x7a7d80,0.8);
  // Kammstruktur: langer Rückgrat-Gang Ost–West mit Flügeln nach Nord und Süd, farbige Treppentürme je Bereich
  const accents=[0xd9822b,0x2f7fbf,0x4c9a4a,0xc0392b,0xe0b83a,0x7d5ba6,0x2a9d8f];
  G.add(box(620,9,14,c,0,0,0));G.add(box(620.4,2.2,14.4,gl,0,4,0));G.add(box(622,0.8,16,r,0,9,0));
  for(let k=0;k<7;k++){const x=-270+k*90,acc=std(accents[k],0.6);
    for(const s of [-1,1]){const len=k%2?46:58;G.add(box(30,16,len,c,x,0,s*(7+len/2)));
      for(let f=0;f<4;f++)G.add(box(30.4,1.8,len+0.4,gl,x,2.5+f*3.6,s*(7+len/2)));
      G.add(box(32,1,len+2,r,x,16,s*(7+len/2)));
      G.add(box(7,20,7,acc,x+18,0,s*(10+len*0.55)));}
    G.add(box(10,22,10,acc,x,0,0));}
  // Forum/Mensa und Bibliothek
  G.add(box(60,12,40,std(0xd8d2c4,0.8),40,0,-110));G.add(box(60.4,3,40.4,gl,40,4,-110));
  addAt(G,p,0,-1);LANDMARK_FOOT.push({x:p[0],z:p[1],hx:330,hz:130});
  // Science Park / Uni West
  const SP=new THREE.Group();for(let k=0;k<5;k++){const b=box(38,14,26,std([0xe6e3dc,0xd2d7da,0xdcd2c2][k%3],0.6),k*58,0,(k%2)*34);SP.add(b);SP.add(box(38.4,3,26.4,gl,k*58,6,(k%2)*34));}
  addAt(SP,[p[0]-520,p[1]+60],0.1,-1);
  // Universitätsklinikum: mehrere große Bettenhäuser
  const K=new THREE.Group(),kw=std(0xe2e2df,0.8);
  K.add(box(160,24,60,kw,0,0,0));K.add(box(160.4,3,60.4,gl,0,12,0));K.add(box(60,36,24,kw,-30,0,-50));K.add(box(60.4,2.5,24.4,gl,-30,20,-50));
  K.add(box(90,18,40,std(0xd6dade,0.7),120,0,20));K.add(box(90.4,3,40.4,gl,120,8,20));K.add(box(14,1,14,std(0xdd3333,0.6),-30,36.2,-50)); // Hubschrauberlandeplatz
  addAt(K,[...ULM.places.uniklinik],0.2,-1);}
function buildCityWall(){ // Stadtmauer am Nordufer zwischen Adlerbastei und Herdbrücke
  const mat=new THREE.MeshStandardMaterial({map:canvasTex(256,64,(x,w,h)=>{x.fillStyle='#bfae92';x.fillRect(0,0,w,h);for(let r=0;r<8;r++)for(let c=0;c<16;c++){const v=Math.random()*24-12;x.fillStyle=`rgb(${180+v},${165+v},${138+v})`;x.fillRect(c*16+(r%2)*8,r*8,15,7);}},true),roughness:0.95});
  mat.map.repeat.set(20,1);const P=[],I=[],UV=[],r=ULM.river;
  const pts=[];for(let i=0;i<r.length;i++){if(r[i][0]<-330||r[i][0]>330)continue;const a=r[Math.max(0,i-1)],b=r[Math.min(r.length-1,i+1)];let tx=b[0]-a[0],tz=b[1]-a[1];const l=Math.hypot(tx,tz);tx/=l;tz/=l;
    let nx=-tz,nz=tx,sd=1;if(nz>0){nx=-nx;nz=-nz;sd=-1;}const w=(sd>0?RIVW[0].p[i]:RIVW[0].m[i])+7,q=[r[i][0]+nx*w,r[i][1]+nz*w];q.road=!!nearestRoad(q[0],q[1],11);pts.push(q);} // nicht über die Strecke (Mauerpunkte liegen ~19 m auseinander)
  let u=0;pts.forEach((q,i)=>{const h0=WATER_Y-1,h1=Math.max(finalHeight(q[0],q[1])+5,WATER_Y+9);if(i)u+=Math.hypot(q[0]-pts[i-1][0],q[1]-pts[i-1][1])/12;
    P.push(q[0],h0,q[1],q[0],h1,q[1]);UV.push(u,0,u,1);if(i<pts.length-1&&!q.road&&!pts[i+1].road){const k=i*2;I.push(k,k+2,k+1,k+1,k+2,k+3);}});
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(UV,2));g.setIndex(I);g.computeVertexNormals();
  const m=new THREE.Mesh(g,mat);mat.side=THREE.DoubleSide;m.castShadow=true;m.receiveShadow=true;scene.add(m);}
function buildBridges(){ // Geländer, Brückenplatte und Pfeiler überall, wo die Strecke die Donau quert
  let run=[];const flush=()=>{if(run.length>2){const pts=run.map(i=>[RX[i],RZ[i],RH[i]]);bridgeRails(pts,q=>q[2]+0.25,4.9,5.4);}run=[];};
  for(let i=0;i<N;i+=2){if(riverDist(RX[i],RZ[i]).d<RIVER_HW+2.5)run.push(i);else flush();}flush();}
function buildVisualRoads(){
  const tex=asphaltTex(256,1024,{edge:0.05,center:true,gutter:0.03});tex.wrapS=THREE.ClampToEdgeWrapping;
  const mat=wetRoad(new THREE.MeshStandardMaterial({map:tex,roughness:0.9,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}),'vroad');
  for(const rd of ULM.vroads){const raw=rd.p,p=[];for(let i=0;i<raw.length-1;i++){const a=raw[i],b=raw[i+1],l=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.ceil(l/8));
      for(let k=0;k<n;k++)p.push([a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n,i]);}p.push([raw[raw.length-1][0],raw[raw.length-1][1],raw.length-1]);const P=[],UV=[],I=[];const Wd=rd.w||5.5;let v=0;const span=[];
    for(let i=0;i<p.length;i++){const a=p[Math.max(0,i-1)],b=p[Math.min(p.length-1,i+1)];let tx=b[0]-a[0],tz=b[1]-a[1];const l=Math.hypot(tx,tz)||1;tx/=l;tz/=l;
      if(i)v+=Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1])/18;
      const RD=riverDist(p[i][0],p[i][1]),rdst=RD.d,deck=RD.wy+(RD.s?clamp(RD.hw*0.22,2.5,7.5):7.5),bw=1-sstep((rdst-RIVER_HW-6)/34);
      if(rdst<RIVER_HW+3)span.push([p[i][0],p[i][1]]);else if(span.length){bridgeRails(span,q=>deck+0.18,Wd-0.4);span.length=0;}
      for(const s of [-1,1]){const x=p[i][0]-tz*s*Wd,z=p[i][1]+tx*s*Wd,th=Math.max(groundH(x,z),groundH(p[i][0],p[i][1]));let y=th+(Math.max(th,deck)-th)*bw;P.push(x,y+0.22,z);UV.push(s<0?0:1,v);}
      if(i<p.length-1){const k=i*2;I.push(k,k+1,k+2,k+1,k+3,k+2);}}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(UV,2));g.setIndex(I);g.computeVertexNormals();
    const m=new THREE.Mesh(g,mat);m.receiveShadow=true;scene.add(m);if(span.length){const RD=riverDist(span[0][0],span[0][1]);bridgeRails(span,q=>RD.wy+7.68,Wd-0.4);}}}
// Laternenglas, das abends leuchtet (ganzes Material)
function lampGlass(){const m=std(0xfff3c4,0.4);m.userData.obc=true;m.customProgramCacheKey=()=>'lampglass';m.onBeforeCompile=sh=>{sh.uniforms.uNight=NIGHT;sh.fragmentShader='uniform float uNight;\n'+sh.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n totalEmissiveRadiance+=vec3(1.0,0.82,0.45)*uNight*1.6;');};return m;}
function bridgeRails(pts,yAt,hw,deckW){const rail=std(0xe9eef2,0.5,0.1),pier=std(0xd9cfbb,0.9),slab=std(0xd2c8b4,0.9),pole=std(0x2f4a3a,0.6,0.2),glass=lampGlass();let acc=0,lac=8;const BG=new THREE.Group();
  for(let i=0;i<pts.length-1;i++){const a=pts[i],b=pts[i+1],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<0.5)continue;const tx=(b[0]-a[0])/l,tz=(b[1]-a[1])/l,ya=yAt(a),yb=yAt(b);
    for(const s of [-1,1]){const ox=-tz*s*hw,oz=tx*s*hw,m=new THREE.Mesh(new THREE.BoxGeometry(0.18,0.18,l+0.1),rail);
      m.position.set((a[0]+b[0])/2+ox,(ya+yb)/2+1.05,(a[1]+b[1])/2+oz);m.lookAt(b[0]+ox,yb+1.05,b[1]+oz);BG.add(m);
      if(acc<=0){const post=new THREE.Mesh(new THREE.BoxGeometry(0.14,1.05,0.14),rail);post.position.set(a[0]+ox,ya+0.52,a[1]+oz);BG.add(post);}}
    acc=acc<=0?6:acc-l;
    if(lac<=0)for(const s of [-1,1]){const ox=-tz*s*(hw+0.3),oz=tx*s*(hw+0.3),x=a[0]+ox,z=a[1]+oz; // Laternen auf der Brücke
      const pl=new THREE.Mesh(new THREE.CylinderGeometry(0.07,0.1,4.4,6),pole);pl.position.set(x,ya+2.2,z);BG.add(pl);const lb=new THREE.Mesh(new THREE.BoxGeometry(0.42,0.5,0.42),glass);lb.position.set(x,ya+4.6,z);BG.add(lb);
      const cp=new THREE.Mesh(new THREE.ConeGeometry(0.36,0.35,4),pole);cp.position.set(x,ya+5.0,z);cp.rotation.y=Math.PI/4;BG.add(cp);HALO_PTS.push([x,ya+4.6,z]);}
    lac=lac<=0?24:lac-l;
    for(const s of [-1,1]){const ox=-tz*s*hw,oz=tx*s*hw,m=new THREE.Mesh(new THREE.BoxGeometry(0.06,0.06,l+0.1),rail);m.position.set((a[0]+b[0])/2+ox,(ya+yb)/2+0.55,(a[1]+b[1])/2+oz);m.lookAt(b[0]+ox,yb+0.55,b[1]+oz);BG.add(m);} // Mittelholm
    if(deckW){const d=new THREE.Mesh(new THREE.BoxGeometry(deckW*2,1.3,l+0.3),slab);d.position.set((a[0]+b[0])/2,(ya+yb)/2-0.68,(a[1]+b[1])/2);d.lookAt(b[0],yb-0.68,b[1]);d.receiveShadow=true;BG.add(d);}
    if(i%3===1){const mid=[(a[0]+b[0])/2,(a[1]+b[1])/2],ym=(ya+yb)/2;const wy=riverDist(mid[0],mid[1]).wy,p2=new THREE.Mesh(new THREE.BoxGeometry(3,ym-wy+3,7),pier);p2.position.set(mid[0],(ym+wy-3)/2,mid[1]);p2.rotation.y=Math.atan2(tx,tz);BG.add(p2);}}mergeGroup(BG);scene.add(BG);}
const UI_FONT='system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif';
function lookUi2(){return S.look!=='klassisch';}
function bubbleSprite(t){const c=document.createElement('canvas'),x=c.getContext('2d'),u2=lookUi2(),F=u2?'500 40px '+UI_FONT:'600 44px Fredoka,system-ui,sans-serif';x.font=F;const tw=Math.ceil(x.measureText(t).width)+(u2?52:60);
  c.width=tw;c.height=110;x.font=F;const r=22,b=78;
  if(u2){/* neuer Stil: dunkle Glas-Pille, darunter ein feiner Stab mit Punkt */const wm=S.look==='warm';x.fillStyle=wm?'rgba(34,22,14,0.72)':'rgba(16,15,30,0.7)';x.strokeStyle='rgba(255,255,255,0.22)';x.lineWidth=2;
    x.beginPath();x.moveTo(r+2,2);x.arcTo(tw-2,2,tw-2,74,r);x.arcTo(tw-2,74,2,74,r);x.arcTo(2,74,2,2,r);x.arcTo(2,2,tw-2,2,r);x.closePath();x.fill();x.stroke();
    x.fillStyle='rgba(255,255,255,0.75)';x.fillRect(tw/2-1.5,74,3,26);x.beginPath();x.arc(tw/2,103,5,0,7);x.fill();
    x.fillStyle='#fff';x.textAlign='center';x.textBaseline='middle';x.fillText(t,tw/2,39);}
  else{x.fillStyle='#fffaf0';x.strokeStyle='#1e0f3a';x.lineWidth=6;x.beginPath();x.moveTo(r+4,4);x.arcTo(tw-4,4,tw-4,b,r);x.arcTo(tw-4,b,4,b,r);x.lineTo(tw/2+14,b);x.lineTo(tw/2,106);x.lineTo(tw/2-14,b);x.arcTo(4,b,4,4,r);x.arcTo(4,4,tw-4,4,r);x.closePath();x.fill();x.stroke();
  x.fillStyle='#1e0f3a';x.textAlign='center';x.textBaseline='middle';x.fillText(t,tw/2,43);}
  const tex=new THREE.CanvasTexture(c);tex.minFilter=THREE.LinearFilter;const s=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,depthWrite:false,depthTest:false,sizeAttenuation:false}));
  const hgt=0.075;s.scale.set(hgt*tw/110,hgt,1);s.center.set(0.5,0.0);s.renderOrder=5;return s;}
function landmarkLabel(text,p,y){mapLabel(text.split(' · ')[0],p[0],p[1],/Münster|Georg|Wilhelmsburg|Universität|Hauptbahnhof/.test(text)?'key':'lm');const sp=bubbleSprite(text);sp.position.set(p[0],finalHeight(p[0],p[1])+y,p[1]);sp.userData.land=true;scene.add(sp);LABELS.push(sp);}
let LABELS=[];
/* ---- weitere Wahrzeichen zur Orientierung ---- */
// Ungefähre Koordinate → nächster freier Platz (keine Straße, kein Fluss, kein anderes Bauwerk)
function placeFree(lon,lat,hx,hz,ry){const [x0,z0]=ulmLL(lon,lat);
  const ok=(x,z)=>{const c=Math.cos(ry),sn=Math.sin(ry);for(const [u,v] of [[-1,-1],[1,-1],[-1,1],[1,1],[0,0],[-1,0],[1,0],[0,-1],[0,1]]){const px=x+c*u*hx+sn*v*hz,pz=z-sn*u*hx+c*v*hz;
    if(nearestRoad(px,pz,7.5)||nearVRoad(px,pz,6.5)||riverDist(px,pz).d<RIVER_HW+6||!footFree(px,pz,1))return false;}return true;};
  for(let r=0;r<=110;r+=5)for(let a=0;a<(r?Math.max(8,r/2):1);a++){const an=a/Math.max(8,r/2)*Math.PI*2,x=x0+Math.cos(an)*r,z=z0+Math.sin(an)*r;if(ok(x,z))return [x,z];}
  return [x0,z0];}
function voluteGable(w,h,mat,depth){ // geschwungener Barockgiebel als Scheibe
  const sh=new THREE.Shape();sh.moveTo(-w/2,0);sh.lineTo(-w/2,h*0.18);sh.quadraticCurveTo(-w*0.48,h*0.42,-w*0.3,h*0.45);sh.quadraticCurveTo(-w*0.34,h*0.7,-w*0.16,h*0.74);
  sh.quadraticCurveTo(-w*0.16,h*0.95,0,h);sh.quadraticCurveTo(w*0.16,h*0.95,w*0.16,h*0.74);sh.quadraticCurveTo(w*0.34,h*0.7,w*0.3,h*0.45);sh.quadraticCurveTo(w*0.48,h*0.42,w/2,h*0.18);sh.lineTo(w/2,0);
  const g=new THREE.ExtrudeGeometry(sh,{depth:depth||0.8,bevelEnabled:false,curveSegments:6});g.translate(0,0,-(depth||0.8)/2);return new THREE.Mesh(g,mat);}
function plasterTex(base,lines,winCol){return canvasTex(256,256,(x,w,h)=>{x.fillStyle=base;x.fillRect(0,0,w,h);
  if(lines){x.strokeStyle=lines;x.lineWidth=1.5;for(let y=0;y<h;y+=16){x.beginPath();x.moveTo(0,y);x.lineTo(w,y);x.stroke();for(let k=((y/16)%2)*24;k<w;k+=48){x.beginPath();x.moveTo(k,y);x.lineTo(k,y+16);x.stroke();}}}
  x.fillStyle=winCol||'#3e4d5c';for(let r=0;r<3;r++)for(let k=0;k<6;k++){x.fillRect(14+k*42,26+r*80,18,40);}},true);}
function buildKornhaus(){const ry=0.08,p=placeFree(9.99497,48.39900,24,11,ry),G=new THREE.Group(),m=new THREE.MeshStandardMaterial({map:plasterTex('#e9dcc2','#c7b48f'),roughness:0.9}),roof=std(0x9c4a32,0.8,0,{side:THREE.DoubleSide});
  m.map.repeat.set(3,1);G.add(box(48,14,20,m,0,0,0));const r=new THREE.Mesh(gableGeo(),roof);r.scale.set(20.6,19,48.6);r.rotation.y=Math.PI/2;r.position.set(0,14,0);G.add(r);
  for(const s of [-1,1]){const gb=voluteGable(20,22,std(0xe9dcc2,0.9),1.2);gb.rotation.y=Math.PI/2;gb.position.set(s*24.3,14,0);G.add(gb);}
  addAt(G,p,ry,-0.4);LANDMARK_FOOT.push({x:p[0],z:p[1],hx:27,hz:27});landmarkLabel('Kornhaus',p,40);}
function buildSchwoerhaus(){const ry=0.5,p=placeFree(9.9904,48.3962,11,8,ry),G=new THREE.Group(),m=new THREE.MeshStandardMaterial({map:plasterTex('#f3ead8',null),roughness:0.9}),roof=std(0x8a3b2a,0.8,0,{side:THREE.DoubleSide});
  G.add(box(16,12,22,m,0,0,0));const r=new THREE.Mesh(gableGeo(),roof);r.scale.set(16.5,11,22.4);r.position.set(0,12,0);G.add(r);
  for(const s of [-1,1]){const gb=voluteGable(16,13,std(0xf3ead8,0.9),1);gb.position.set(0,12,s*11.2);G.add(gb);}
  G.add(box(3,4,0.6,std(0x6b4a2e),0,0,11.3));
  {const st=std(0xe8e0cc,0.8),ir=std(0x2a2c30,0.5,0.4);G.add(box(6,0.3,1.6,st,0,4.6,11.8));G.add(box(6,0.08,0.08,ir,0,5.7,12.56));for(let k=-3;k<=3;k+=0.5)G.add(box(0.05,1.1,0.05,ir,k,4.9,12.56)); // Schwörbalkon
    G.add(box(1.8,2.6,0.12,std(0x5a3a22),0,4.9,11.06));
    const t=new THREE.Mesh(new THREE.CylinderGeometry(1.1,1.2,3.2,8),std(0xf3ead8,0.9));t.position.set(0,24.6,0);G.add(t); // Dachreiter mit Glockenhaube
    const cap=new THREE.Mesh(new THREE.SphereGeometry(1.3,10,8,0,6.283,0,Math.PI/2),std(0x3f6a5a,0.6));cap.scale.y=1.4;cap.position.set(0,26.2,0);G.add(cap);const sp=spire(0.3,1.8,std(0xc9a24a,0.5,0.5),6);sp.position.set(0,27.9,0);G.add(sp);}
  addAt(G,p,ry,-0.3);LANDMARK_FOOT.push({x:p[0],z:p[1],hx:13,hz:13});landmarkLabel('Schwörhaus',p,30);}
function buildBibliothek(){const p=placeFree(9.9930,48.3966,16,16,0),G=new THREE.Group(),gl=new THREE.MeshStandardMaterial({map:canvasTex(256,256,(x,w,h)=>{x.fillStyle='#7fb6d6';x.fillRect(0,0,w,h);
    x.strokeStyle='#e8f2f8';x.lineWidth=3;for(let i=0;i<=w;i+=21){x.beginPath();x.moveTo(i,0);x.lineTo(i,h);x.stroke();x.beginPath();x.moveTo(0,i);x.lineTo(w,i);x.stroke();}
    x.fillStyle='rgba(255,255,255,.35)';x.fillRect(0,0,w,h*0.3);},true),roughness:0.15,metalness:0.3});
  const py=new THREE.Mesh(new THREE.ConeGeometry(29/Math.SQRT2,36,4,1),gl);py.rotation.y=Math.PI/4;py.position.y=18;G.add(py);
  addAt(G,p,0,0);LANDMARK_FOOT.push({x:p[0],z:p[1],hx:17,hz:17});landmarkLabel('Stadtbibliothek',p,42);}
function buildTheater(){const p=placeFree(9.9866,48.4015,30,22,0.3),G=new THREE.Group(),c=std(0xcfcac0,0.9),gl=std(0x45596b,0.2,0.4);
  for(let k=0;k<3;k++){const h=new THREE.Mesh(new THREE.CylinderGeometry(15-k*2,15-k*2,8+k*5,6),c);h.position.set(-18+k*16,(8+k*5)/2,(k%2)*8);G.add(h);
    const band=new THREE.Mesh(new THREE.CylinderGeometry(15.2-k*2,15.2-k*2,2.2,6),gl);band.position.set(-18+k*16,4,(k%2)*8);G.add(band);}
  G.add(box(16,24,16,c,18,0,0));addAt(G,p,0.3,-0.3);LANDMARK_FOOT.push({x:p[0],z:p[1],hx:36,hz:26});landmarkLabel('Theater Ulm',p,30);}
function buildZeughaus(){const ry=0.2,p=placeFree(10.001133,48.400734,26,9,ry),G=new THREE.Group(),m=new THREE.MeshStandardMaterial({map:plasterTex('#e7c79a','#c79f6a','#41505e'),roughness:0.9}),roof=std(0x7a4030,0.8,0,{side:THREE.DoubleSide});
  m.map.repeat.set(3,1);G.add(box(52,14,16,m,0,0,0));const r2=new THREE.Mesh(gableGeo(),roof);r2.scale.set(16.6,9,52.6);r2.rotation.y=Math.PI/2;r2.position.set(0,14,0);G.add(r2);
  G.add(box(6,7,0.8,std(0xb08a5a),0,0,8.2));addAt(G,p,ry,-0.3);LANDMARK_FOOT.push({x:p[0],z:p[1],hx:28,hz:28});landmarkLabel('Zeughaus',p,28);}
function buildStadion(){const ry=0.15,p=placeFree(10.00972,48.40444,62,46,ry),G=new THREE.Group(),con=std(0xd6d2ca,0.9),seat=std(0xc8102e,0.7),grass=std(0x4caf50,1),roof=std(0xf2f2f2,0.6);
  const pitch=new THREE.Mesh(new THREE.PlaneGeometry(68,105),new THREE.MeshStandardMaterial({map:canvasTex(128,256,(x,w,h)=>{for(let i=0;i<12;i++){x.fillStyle=i%2?'#4caf50':'#43a047';x.fillRect(0,i*h/12,w,h/12);}
    x.strokeStyle='#fff';x.lineWidth=2;x.strokeRect(4,4,w-8,h-8);x.beginPath();x.moveTo(4,h/2);x.lineTo(w-4,h/2);x.stroke();x.beginPath();x.arc(w/2,h/2,14,0,7);x.stroke();x.strokeRect(w*0.25,4,w*0.5,30);x.strokeRect(w*0.25,h-34,w*0.5,30);},false),roughness:1}));
  pitch.rotation.x=-Math.PI/2;pitch.position.y=0.25;G.add(pitch);
  // Tribünen: Haupttribüne mit Dach, Gegengerade und Kurve (hufeisenförmig)
  const stand=(len,dep,h,x,z,rot,withRoof)=>{const g=new THREE.Group();for(let k=0;k<4;k++){const b=box(len,h*(k+1)/4,dep/4,k%2?seat:con,0,0,-dep/2+dep/8+k*dep/4);g.add(b);}
    if(withRoof){const r=box(len,0.8,dep+4,roof,0,h+4,0);g.add(r);for(let i=-2;i<=2;i++)g.add(box(0.6,h+4,0.6,con,i*len/5,0,-dep/2-1));}
    g.position.set(x,0,z);g.rotation.y=rot;G.add(g);};
  stand(105,14,12,-48,0,-Math.PI/2,true);stand(105,12,9,48,0,Math.PI/2,false);stand(70,12,8,0,62,0,false);
  for(const [x,z] of [[-44,-60],[44,-60],[-44,60],[44,60]]){G.add(box(1.2,34,1.2,con,x,0,z));G.add(box(6,3,1,std(0xffffff,0.3,0,{emissive:0xfff3c4,emissiveIntensity:0.6}),x,34,z));}
  addAt(G,p,ry,-0.3);LANDMARK_FOOT.push({x:p[0],z:p[1],hx:70,hz:70});landmarkLabel('Donaustadion',p,40);}
function buildJohannBaptist(){const ry=-0.3,p=placeFree(10.000386,48.394978,22,12,ry),G=new THREE.Group(),st=new THREE.MeshStandardMaterial({map:canvasTex(128,128,(x,w,h)=>{x.fillStyle='#b9a68a';x.fillRect(0,0,w,h);
    for(let r=0;r<16;r++)for(let k=0;k<8;k++){const v=Math.random()*40-20;x.fillStyle=`rgb(${170+v},${140+v},${110+v})`;x.fillRect(k*16+(r%2)*8,r*8,15,7);}},true),roughness:0.95}),roof=std(0x7a4b36,0.8,0,{side:THREE.DoubleSide});
  st.map.repeat.set(4,3);G.add(box(46,18,22,st,0,0,0));const r=new THREE.Mesh(gableGeo(),roof);r.scale.set(22.6,12,46.4);r.rotation.y=Math.PI/2;r.position.set(0,18,0);G.add(r);
  G.add(box(11,42,11,st,-28,0,0));const sp=spire(8.2,16,roof,4);sp.rotation.y=Math.PI/4;sp.position.set(-28,42,0);G.add(sp);
  addAt(G,p,ry,-0.3);LANDMARK_FOOT.push({x:p[0],z:p[1],hx:30,hz:30});landmarkLabel('St. Johann Baptist (Neu-Ulm)',p,64);}
// Barockes Kloster: Kirche mit Zwiebelturm, dahinter Konventbau mit Innenhof (Wiblingen, Oberelchingen)
function buildKloster(p,o){const G=new THREE.Group(),wall=new THREE.MeshStandardMaterial({map:plasterTex('#f1e8d2','#e2d6bb','#5a6a7a'),roughness:0.9}),
    roof=std(0x8a3b2a,0.8,0,{side:THREE.DoubleSide}),cop=std(0x5f9e8f,0.55,0.25),gold=std(0xd4af37,0.4,0.8),white=std(0xf6f1e6,0.85);
  wall.map.repeat.set(4,2);
  // Kirche (Längsachse x, Fassade im Westen)
  const L=o.len,Wd=o.wid,H=o.h;G.add(box(L,H,Wd,wall,0,0,0));const r=new THREE.Mesh(gableGeo(),roof);r.scale.set(Wd+1,Wd*0.45,L+1);r.rotation.y=Math.PI/2;r.position.set(0,H,0);G.add(r);
  const ap=new THREE.Mesh(new THREE.CylinderGeometry(Wd*0.45,Wd*0.45,H*0.9,12,1,false,0,Math.PI),wall);ap.rotation.y=-Math.PI/2;ap.position.set(L/2,H*0.45,0);G.add(ap);
  const fac=voluteGable(Wd,H*0.5,white,1.2);fac.rotation.y=Math.PI/2;fac.position.set(-L/2-0.4,H,0);G.add(fac);
  for(const tz of o.towers){const tw=box(9,H+o.tower,9,wall,-L/2+5,0,tz);G.add(tw);
    const cap=new THREE.Mesh(new THREE.SphereGeometry(5.2,12,10),cop);cap.scale.set(1,1.15,1);cap.position.set(-L/2+5,H+o.tower+4,tz);G.add(cap);
    const lan=new THREE.Mesh(new THREE.CylinderGeometry(1.4,1.6,4,8),cop);lan.position.set(-L/2+5,H+o.tower+10,tz);G.add(lan);
    const sp=spire(1.2,6,cop,8);sp.position.set(-L/2+5,H+o.tower+12,tz);G.add(sp);G.add(box(0.3,2.4,0.3,gold,-L/2+5,H+o.tower+17.5,tz));}
  // Konvent: drei Flügel um einen Hof südlich der Kirche
  if(o.convent){const c=o.convent,cw=new THREE.MeshStandardMaterial({map:plasterTex('#efe4c8','#d9caa6','#4d5d6c'),roughness:0.9}),cr=std(0x7a4030,0.8,0,{side:THREE.DoubleSide});cw.map.repeat.set(8,1);
    for(const [x,z,w,d] of [[0,Wd/2+c/2+10,L,14],[-L/2+7,Wd/2+c/2+3,14,c],[L/2-7,Wd/2+c/2+3,14,c]]){G.add(box(w,15,d,cw,x,0,z));const rr=new THREE.Mesh(gableGeo(),cr);
      if(w>d){rr.scale.set(d+1,7,w+1);rr.rotation.y=Math.PI/2;}else rr.scale.set(w+1,7,d+1);rr.position.set(x,15,z);G.add(rr);}}
  addAt(G,p,o.ry||0,-0.5);landmarkLabel(o.name,p,H+o.tower+24);return G;}
function buildMaritim(){const ry=0.55,p=placeFree(10.0012,48.3992,40,26,ry),G=new THREE.Group(),w=std(0xeef0f2,0.6),gl=std(0x355a7a,0.15,0.5),cc=std(0xd9d6cf,0.7);
  // Hotelhochhaus (ca. 17 Etagen) und Congress Centrum davor
  G.add(box(40,58,16,w,10,0,-8));for(let f=0;f<17;f++)G.add(box(40.4,1.5,16.4,gl,10,3+f*3.3,-8));G.add(box(42,2,18,cc,10,58,-8));
  G.add(box(56,12,30,cc,-6,0,14));G.add(box(56.4,8,30.4,gl,-6,2,14));G.add(box(58,1.2,32,std(0x8a8f96,0.6),-6,12,14));
  addAt(G,p,ry,-0.3);LANDMARK_FOOT.push({x:p[0],z:p[1],hx:42,hz:42});landmarkLabel('Maritim Hotel & Congress Centrum',p,66);}
function buildLandmarksUlm(){
  const P0=ULM.places,P={};for(const k in P0)P[k]=[...P0[k]];P.rathaus[1]-=31;P.hbf[0]+=103;P.albeck[0]+=30;P.albeck[1]-=66;
  buildMuenster(P.muenster);buildGeorg(P.georg);buildPaulus(P.paulus);buildRathaus(P.rathaus);buildStadthaus(P.stadthaus);
  buildMetzgerturm(P.metzgerturm);buildSchiefesHaus(P.schiefeshaus);buildHbf(P.hbf);buildWilhelmsburg(P.wilhelmsburg);
  buildFort(P.kuhberg,62,'Fort Oberer Kuhberg');buildFort(P.albeck,52,'Fort Albeck');buildUni(P.uni);
  buildCityWall();buildBridges();buildVisualRoads();
  buildKornhaus();buildSchwoerhaus();buildBibliothek();buildTheater();buildZeughaus();buildStadion();buildJohannBaptist();buildMaritim();
  // Klöster und Orte entlang der Umland-Routen (nur wenn im Bereich der gefahrenen Route)
  const inA=q=>q&&q[0]>ULM.area.x0+300&&q[0]<ULM.area.x1-300&&q[1]>ULM.area.z0+300&&q[1]<ULM.area.z1-300;
  if(inA(P.wiblingen))buildKloster(P.wiblingen,{name:'Kloster Wiblingen',len:62,wid:24,h:24,tower:22,towers:[-8,8],convent:70,ry:0});
  if(inA(P.elchingen))buildKloster(P.elchingen,{name:'Kloster Oberelchingen',len:56,wid:22,h:22,tower:34,towers:[0],convent:0,ry:0.1});
  ulmZone(0,0);for(const zn of ZONEXY)if(zn.n&&inA([zn.x,zn.z]))mapLabel(zn.n,zn.x,zn.z,'lm');
  if(OSM.data)OSM.built=buildOsmBuildings();
  const n=buildCityUlm();console.log('Gebäude',n);
  landmarkLabel('Ulmer Münster · 161,5 m',P.muenster,172);landmarkLabel('St. Georg',P.georg,94);landmarkLabel('Pauluskirche',P.paulus,58);
  landmarkLabel('Rathaus',P.rathaus,38);landmarkLabel('Hauptbahnhof',P.hbf,24);landmarkLabel('Wilhelmsburg',P.wilhelmsburg,40);
  landmarkLabel('Fort Oberer Kuhberg',P.kuhberg,22);landmarkLabel('Fort Albeck',P.albeck,20);landmarkLabel('Universität Ulm',P.uni,28);
  landmarkLabel('Metzgerturm',P.metzgerturm,44);landmarkLabel('Stadthaus',P.stadthaus,24);{const rp=ULM.river.reduce((b,p)=>Math.hypot(p[0]-260,p[1]-300)<Math.hypot(b[0]-260,b[1]-300)?p:b);landmarkLabel('Donau',rp,10);}
  // Start/Ziel und Bergwertungen
  makeArch(12,'START · ZIEL · MÜNSTER','#1f6fd1');
  climbArches();
}
function buildVegetationUlm(){
  const hi=S.quality==='high',Q=hi?1:0.56,low=S.quality==='low';
  const A=ULM.area,X0=A.x0+1100,X1=A.x1-1100,Z0=A.z0+1100,Z1=A.z1-1100,K=clamp((X1-X0)*(Z1-Z0)/(11869*9367),1,1.7); // größere Fläche → etwas mehr Bäume
  const free=(x,z,road,pad)=>!nearestRoad(x,z,road)&&!nearVRoad(x,z,road-2)&&riverDist(x,z).d>RIVER_HW+6&&footFree(x,z,6)&&!houseAt(x,z,pad||2.5);
  // Art nach Standort: Ufer und Auwald, Gärten und Parks, Kiefern auf der Hochfläche, Fichtenforste, sonst Laubwald (Bestände über ein grobes Muster)
  const species=(x,z,zn,rd)=>{const r=Math.random(),h=ulmHeight(x,z),st=Math.sin(x*0.0061+0.4)*Math.sin(z*0.0049+1.1)+0.45*Math.sin((x-z)*0.011);
    if(rd<RIVER_HW+28)return r<0.42?'weide':r<0.62?'pappel':r<0.82?'erle':'birke';
    if(rd<RIVER_HW+70)return r<0.25?'pappel':r<0.5?'erle':r<0.62?'weide':r<0.8?'ahorn':'birke';
    if(zn.t&&zn.d>0.12)return r<0.2?'linde':r<0.38?'ahorn':r<0.5?'kast':r<0.6?'birke':r<0.72?'obst':r<0.8?'platane':r<0.9?'fichte':'buche';
    if(h>95&&st>0.35)return r<0.55?'kiefer':r<0.85?'fichte':'birke';
    if(h>55&&st>0)return r<0.75?'fichte':r<0.88?'buche':'birke';
    return r<0.5?'buche':r<0.66?'ahorn':r<0.76?'eiche':r<0.86?'birke':r<0.93?'linde':'fichte';};
  // Wälder an Hängen und in Parks, Einzelbäume in Vierteln
  plantPick(Math.round(12500*Q*K),()=>{const x=rnd(X0,X1),z=rnd(Z0,Z1),ny=slopeY(x,z),zn=ulmZone(x,z),rd=riverDist(x,z).d;let p=0;
    if(ny<0.93)p+=0.75;for(const nb of NOBXY){if(Math.hypot(x-nb.x,z-nb.z)<nb.r)p+=0.9;}
    if(rd<RIVER_HW+70)p+=0.6;if(zn.t)p*=0.25+0.4*(1-zn.d);else p+=0.06;
    if(Math.random()>p)return null;const sp=species(x,z,zn,rd),s=rnd(0.8,1.6);if(!free(x,z,9,2.5*s*TREE_SP[sp].sx))return null;if(zn.d>0.25&&Math.random()<0.8)return null;
    return [x,z,s,sp];});
  plantPick(Math.round(5000*Q*K),()=>{const x=rnd(X0,X1),z=rnd(Z0,Z1);if(!free(x,z,6.5,1.4))return null;const zn=ulmZone(x,z);if(zn.d>0.5&&Math.random()<0.85)return null;return [x,z,rnd(0.6,1.4),'busch'];});
  // Alleen entlang der Strecke: Stücke von 120–400 m mit einer Baumart, ein- oder beidseitig, gleichmäßiger Abstand
  for(let i=0;i<N;){if(Math.random()<0.45){i+=Math.round(rnd(80,350)/ds);continue;}
    const len=Math.round(rnd(120,400)/ds),zn=ulmZone(RX[i],RZ[i]),town=zn.t&&zn.d>0.2;
    const sp=town?pickA(['linde','ahorn','kast','platane','linde']):pickA(['obst','pappel','linde','ahorn','obst','birke']);
    const sides=Math.random()<0.55?[-1,1]:[Math.random()<0.5?-1:1],off=rnd(8.6,10.5),st=Math.max(1,Math.round(rnd(10,14)*(low?1.5:1)/ds)),s0=rnd(0.8,1.0)*(sp==='obst'?1.1:1);
    for(let j=i;j<Math.min(N,i+len);j+=st)for(const sd of sides){const [x,z]=lateralPoint(j,sd*off);if(!free(x,z,8,2.4*s0*TREE_SP[sp].sx)||riverDist(x,z).d<RIVER_HW+10)continue;plantAdd(sp,x,z,s0*rnd(0.93,1.07));}
    i+=len;}
  // Streuobstwiesen am Ortsrand: Obstbäume in lockeren Reihen
  for(let o=0,tries=0;o<(hi?45:low?16:28)&&tries<4000;tries++){const x=rnd(X0,X1),z=rnd(Z0,Z1),zn=ulmZone(x,z);
    if(!zn.t||zn.d<0.02||zn.d>0.3||slopeY(x,z)<0.96||!free(x,z,16,8))continue;o++;
    const a=rnd(0,Math.PI),ca=Math.cos(a),sa=Math.sin(a),nr=2+(Math.random()*3|0),nc=4+(Math.random()*4|0),sp=rnd(9,11);
    for(let r=0;r<nr;r++)for(let c=0;c<nc;c++){const u=(c-nc/2)*sp+rnd(-1.5,1.5),v=(r-nr/2)*sp+rnd(-1.5,1.5),px=x+u*ca-v*sa,pz=z+u*sa+v*ca;
      if(Math.random()<0.12||!free(px,pz,9,3))continue;plantAdd('obst',px,pz,rnd(0.85,1.15));}}
  // Schilf an flachen Ufern außerhalb der Stadt (stückweise, nicht an Straßen und Brücken)
  for(const [ri,rv] of ULM.rivers.entries()){const P=rv.p;let s=0;
    for(let i=0;i<P.length-1;i++){const a=P[i],b=P[i+1],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)||1,nx=-dz/l,nz=dx/l;
      for(let t=0;t<l;t+=low?9:6,s+=low?9:6){if(Math.sin(s*0.011+ri*2)*Math.sin(s*0.0037+1)<0.12)continue;
        for(const sd of [1,-1]){if(Math.random()<0.35)continue;const hw=sd>0?a[2]:a[3],e=hw+rnd(-2,1.2),x=a[0]+dx*t/l+nx*sd*e,z=a[1]+dz*t/l+nz*sd*e;
          if(x<A.x0||x>A.x1||z<A.z0||z>A.z1||ulmZone(x,z).d>0.2)continue;const rd=riverDist(x,z).d;
          if(rd<RIVER_HW-2.5||rd>RIVER_HW+1.5||nearestRoad(x,z,9)||nearVRoad(x,z,5)||houseAt(x,z,1.5))continue;plantAdd('schilf',x,z,rnd(0.8,1.3));}}}}
  // Schilf an Seeufern (nur Seen nahe der Strecke)
  for(const L of LAKES){if(L.x1<A.x0||L.x0>A.x1||L.z1<A.z0||L.z0>A.z1||!nearestRoad((L.x0+L.x1)/2,(L.z0+L.z1)/2,Math.max(L.x1-L.x0,L.z1-L.z0)/2+600))continue;const P=L.P;let s=0;
    for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]);for(let t=0;t<l;t+=low?8:5,s+=low?8:5){if(Math.sin(s*0.017+L.x0)*Math.sin(s*0.005)<0.05)continue;
      const x=a[0]+(b[0]-a[0])*t/l+rnd(-2.5,2.5),z=a[1]+(b[1]-a[1])*t/l+rnd(-2.5,2.5),k=lakeDist(x,z);if(!k||k.sd<-2.5||k.sd>1.2||nearestRoad(x,z,9)||nearVRoad(x,z,5)||houseAt(x,z,1.5))continue;plantAdd('schilf',x,z,rnd(0.8,1.3));}}}
  plantFlush();
  if(!SEAS.snow)GRASS_CHUNKS.push(...scatter(grassGeo(),grassMat(),hi?34000:8000,()=>{const i=Math.random()*N|0,off=(Math.random()<0.5?-1:1)*rnd(5.2,24),[x,z]=lateralPoint(i,off);
    if(ulmZone(x,z).d>0.35||nearestRoad(x,z,5)||nearVRoad(x,z,4)||riverDist(x,z).d<RIVER_HW+26)return null;return [x,z,rnd(0.9,1.9)];},{shadow:false,receive:true,sink:0.03,grass:true,tint:SEAS.k==='winter'?new THREE.Color(1.15,1.0,0.72):SEAS.au?new THREE.Color(1+0.2*SEAS.au,1,1-0.3*SEAS.au):null}));
}
function buildSkyExtrasUlm(){ // Horizont: Schwäbische Alb im Norden/Westen, flaches Iller-/Donautal im Süden, ganz fern die Alpen
  const R=13800,n=480,pos=[],col=[],idx=[],rng=mulberry32(77);const ph=[rng()*6,rng()*6,rng()*6,rng()*6];
  const lo=HORIZON.clone(),hi=new THREE.Color(0x9fb3b3).lerp(HORIZON,0.62),snow=new THREE.Color(0xf4f7fa).lerp(HORIZON,0.35),alpLo=new THREE.Color(0x9fb0c4).lerp(HORIZON,0.55);
  for(let k=0;k<=n;k++){const a=k/n*Math.PI*2,x=Math.cos(a),z=Math.sin(a);
    // Richtung: z<0 = Norden (Alb), z>0 = Süden
    const north=sstep((-z+0.15)/0.9),south=sstep((z-0.55)/0.4);
    let h=60+north*(260+110*Math.sin(a*7+ph[0])+70*Math.sin(a*17+ph[1])+35*Math.sin(a*41+ph[2]))+(1-north)*(40*Math.sin(a*11+ph[3])+25);
    // Alpen: ganz flach und fern, nur im Süden (Allgäu)
    const alp=south*Math.max(0,Math.abs(Math.sin(a*29+ph[2]))*260+Math.sin(a*63)*60-40);
    const top=Math.max(h,alp*0.9+40);
    pos.push(x*R,-40,z*R, x*R,top,z*R);
    const c=alp*0.9+40>h?alpLo.clone().lerp(snow,sstep((alp-120)/120)):hi;
    col.push(lo.r,lo.g,lo.b,c.r,c.g,c.b);
    if(k<n){const b=k*2;idx.push(b,b+2,b+1,b+1,b+2,b+3);}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.setIndex(idx);
  const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({vertexColors:true,fog:false,side:THREE.DoubleSide}));m.frustumCulled=false;
  m.onBeforeRender=()=>{m.position.set(camera.position.x,0,camera.position.z);};m.renderOrder=-9;scene.add(m);
  // davor zwei Kulissen-Ringe: bewaldete Höhenzüge (ca. 5 km) und blaue Hügelketten (ca. 9 km) – sie füllen den sonst leeren Horizont,
  // verblassen bei Dunst/Regen (HAZE) und folgen der Kamera (auch in der Höhe, damit sie vom Berg aus nicht verschwinden; Höhen überzeichnet, sonst wären es nur wenige Pixel)
  const gr=new THREE.Color(SEAS.snow?0xdde4e8:SEAS.bare>0.6?0x6c6a52:0x3d6a3a).lerp(new THREE.Color(0x9a7a3c),SEAS.snow?0:SEAS.au*0.55);
  const fold=(a,f,p)=>1-Math.abs(Math.sin(a*f+p)); // Bergrücken mit Graten statt weicher Wellen
  backdropRing(5200,900,a=>{const nz=-Math.sin(a),north=sstep((nz+0.3)/1.0);
      return 2.3*(40+north*46+38*fold(a,4.5,ph[0])*(0.5+0.5*north)+22*Math.sin(a*19+ph[1])+10*Math.sin(a*53+ph[2]))+9*Math.abs(Math.sin(a*230+ph[3]))+6*Math.abs(Math.sin(a*610));},gr,0.34,0.66,-8);
  backdropRing(9000,600,a=>{const nz=-Math.sin(a),north=sstep((nz+0.2)/0.9);
      return 1.7*(110+north*170+90*fold(a,3.2,ph[2])*(0.4+0.6*north)+45*Math.sin(a*11+ph[3])+20*Math.sin(a*29+ph[0]));},new THREE.Color(SEAS.snow?0xcfd9e2:0x47705f).lerp(gr,0.3),0.56,0.8,-8.5);}
const HAZE={value:0};
function backdropRing(R,n,hf,base,mixTop,mixBot,order){const pos=[],mx=[],idx=[];
  for(let k=0;k<=n;k++){const a=k/n*Math.PI*2,x=Math.cos(a)*R,z=Math.sin(a)*R,h=hf(a);pos.push(x,-260,z,x,h*0.35,z,x,h,z);mx.push(mixBot,mixBot,mixTop);
    if(k<n){const b=k*3;idx.push(b,b+3,b+1,b+1,b+3,b+4,b+1,b+4,b+2,b+2,b+4,b+5);}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('mx',new THREE.Float32BufferAttribute(mx,1));g.setIndex(idx);
  const mat=new THREE.ShaderMaterial({fog:false,depthWrite:false,side:THREE.DoubleSide,uniforms:{hor:{value:HORIZON},haze:HAZE,base:{value:base},sunDir:{value:SUN_DIR}},
    vertexShader:'attribute float mx;varying float vM;varying vec3 vD;void main(){vM=mx;vD=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader:'uniform vec3 hor,base,sunDir;uniform float haze;varying float vM;varying vec3 vD;void main(){float s=max(dot(normalize(vec3(vD.x,0.0,vD.z)),normalize(vec3(sunDir.x,0.0,sunDir.z))),0.0);'+
      'vec3 c=mix(base*(0.92+0.16*s),hor,clamp(vM+haze*1.3+0.10*s*s,0.0,1.0));gl_FragColor=vec4(c,1.0);}'});
  const m=new THREE.Mesh(g,mat);m.frustumCulled=false;m.renderOrder=order;m.onBeforeRender=()=>{m.position.set(camera.position.x,camera.position.y-12,camera.position.z);};scene.add(m);return m;}

/* ================= Fahrer-Modelle ================= */
function textSprite(t){const c=document.createElement('canvas');c.width=256;c.height=64;const x=c.getContext('2d');
  const u2=lookUi2();x.font=u2?'500 28px '+UI_FONT:'600 30px Fredoka,system-ui,sans-serif';const tw=Math.min(240,x.measureText(t).width+34),x0=128-tw/2,x1=128+tw/2,r=14;
  x.fillStyle=u2?'rgba(16,15,30,0.66)':'#fffaf0';x.strokeStyle=u2?'rgba(255,255,255,0.2)':'#1e0f3a';x.lineWidth=u2?2:5;x.beginPath();x.moveTo(x0+r,6);x.arcTo(x1,6,x1,58,r);x.arcTo(x1,58,x0,58,r);x.arcTo(x0,58,x0,6,r);x.arcTo(x0,6,x1,6,r);x.closePath();x.fill();x.stroke();
  x.fillStyle=u2?'#fff':'#1e0f3a';x.textAlign='center';x.textBaseline='middle';x.fillText(t,128,34);
  const s=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c),depthWrite:false}));s.scale.set(1.3,0.33,1);return s;}
// Fahrer und Rennrad als EIN Mesh mit Knochen (SkinnedMesh): jedes Teil hängt starr an einem Knochen, so braucht ein
// Fahrer samt Rad nur einen Zeichenaufruf (vorher 14) und kann trotzdem viel feiner gebaut sein.
// Koordinaten: Ursprung am Boden unter dem Tretlager, +z = Fahrtrichtung, +y = oben, rechte Seite des Fahrers = −x.
const RB={bike:0,crank:1,wR:2,wF:3,torso:4,head:5,uaL:6,faL:7,uaR:8,faR:9,thL:10,shL:11,ftL:12,thR:13,shR:14,ftR:15};
const RIG={BB:new THREE.Vector3(0,0.27,0),RA:new THREE.Vector3(0,0.335,-0.405),FA:new THREE.Vector3(0,0.335,0.585),
  thigh:0.44,shin:0.44,ua:0.29,fa:0.27,torso:0.56,crank:0.17};
function rgHex(c){return new THREE.Color(c);}
// Teil = Geometrie (beliebig) + Farbe (Hex oder Funktion (x,y,z)→Hex) + Knochen
function rPart(list,geo,col,bone){const g=geo.index?geo.toNonIndexed():geo;if(!g.attributes.normal)g.computeVertexNormals();list.push({g,col,bone});}
function rTube(a,b,r,seg=7){return tube(a,b,r,seg);}
// Glied entlang +y von 0 bis len, Radius r0→r1, mit Ringen für Farbbänder
function rLimb(len,r0,r1,seg=9,rings=4){const g=new THREE.CylinderGeometry(r1,r0,len,seg,rings,false);g.translate(0,len/2,0);return g;}
function rLathe(prof,seg){return new THREE.LatheGeometry(prof.map(([r,y])=>new THREE.Vector2(r,y)),seg);}
// Farbbänder mit harten Kanten: je Band ein eigenes Stück (sonst verlaufen die Farben über die Dreiecke)
function rRadius(prof,y){for(let i=0;i<prof.length-1;i++){const [r0,y0]=prof[i],[r1,y1]=prof[i+1];if(y>=y0&&y<=y1)return r0+(r1-r0)*(y-y0)/Math.max(1e-6,y1-y0);}return y<prof[0][1]?prof[0][0]:prof[prof.length-1][0];}
function rLatheBands(list,prof,seg,bands,bone,sx=1,sz=1){for(const [y0,y1,col] of bands){const P=[[rRadius(prof,y0),y0]];for(const q of prof)if(q[1]>y0&&q[1]<y1)P.push(q);P.push([rRadius(prof,y1),y1]);
    const g=rLathe(P,seg);if(sx!==1||sz!==1){g.scale(sx,1,sz);g.computeVertexNormals();}rPart(list,g,col,bone);}}
function rLimbBands(list,len,r0,r1,seg,bands,bone){rLatheBands(list,[[r0,0],[r1,len]],seg,bands.map(([a,b,c])=>[a,b,c]),bone);
  const cap=new THREE.CircleGeometry(r1,seg);cap.rotateX(-Math.PI/2);cap.translate(0,len,0);rPart(list,cap,bands[bands.length-1][2],bone);}
function rBuild(parts){let n=0;for(const p of parts)n+=p.g.attributes.position.count;
  const P=new Float32Array(n*3),Nn=new Float32Array(n*3),C=new Float32Array(n*3),SI=new Uint16Array(n*4),SW=new Float32Array(n*4),c=new THREE.Color();let o=0;
  for(const p of parts){const pa=p.g.attributes.position,na=p.g.attributes.normal,cnt=pa.count,fn=typeof p.col==='function';if(!fn)c.set(p.col);
    P.set(pa.array,o*3);Nn.set(na.array,o*3);
    for(let i=0;i<cnt;i++){if(fn)c.set(p.col(pa.getX(i),pa.getY(i),pa.getZ(i)));const k=o+i;C[k*3]=c.r;C[k*3+1]=c.g;C[k*3+2]=c.b;SI[k*4]=p.bone;SW[k*4]=1;}o+=cnt;}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setAttribute('normal',new THREE.BufferAttribute(Nn,3));g.setAttribute('color',new THREE.BufferAttribute(C,3));
  g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(SI,4));g.setAttribute('skinWeight',new THREE.BufferAttribute(SW,4));
  g.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,0.9,0.1),1.6);return g;}
// Rad (Knochen in der Nabe, Achse = x): Hochprofilfelge, Reifen, Nabe, Speichen, beim Hinterrad Kassette
function rWheel(parts,bone,rear,rimCol,tireSide,deep){const lo=S.quality==='low',ns=lo?12:20,ts=lo?24:36,ri=deep?0.246:0.284; // deep = Hochprofilfelge (ca. 75 mm)
  const rim=rLathe(deep?[[0.3225,-0.0105],[0.3,-0.0138],[0.262,-0.0115],[0.246,0],[0.262,0.0115],[0.3,0.0138],[0.3225,0.0105]]:[[0.3225,-0.0105],[0.305,-0.0125],[0.29,-0.008],[0.284,0],[0.29,0.008],[0.305,0.0125],[0.3225,0.0105]],ts);rim.rotateZ(Math.PI/2);
  rPart(parts,rim,(x,y,z)=>{const r=Math.hypot(y,z);return (deep?r>0.268&&r<0.296:r>0.297&&r<0.309)&&Math.abs(x)>0.009?rimCol:0x1b1c1f;},bone);
  const tire=new THREE.TorusGeometry(0.3235,0.0125,lo?5:6,ts);tire.rotateY(Math.PI/2);
  rPart(parts,tire,(x,y,z)=>Math.abs(x)>0.007&&Math.hypot(y,z)<0.324?tireSide:0x18181a,bone);
  const hub=new THREE.CylinderGeometry(0.019,0.019,0.1,10);hub.rotateZ(Math.PI/2);rPart(parts,hub,0xa9adb3,bone);
  if(!lo){const ro=new THREE.CylinderGeometry(0.08,0.08,0.003,22);ro.rotateZ(Math.PI/2);ro.translate(0.04,0,0);rPart(parts,ro,(x,y,z)=>Math.hypot(y,z)<0.05?0x33363b:0xc3c7cc,bone);} // Bremsscheibe
  for(let k=0;k<ns;k++){const a=k/ns*Math.PI*2,s=k%2?1:-1;rPart(parts,tube([s*0.028,Math.cos(a)*0.024,Math.sin(a)*0.024],[0,Math.cos(a+0.05)*(ri+0.001),Math.sin(a+0.05)*(ri+0.001)],0.0016,3),0x2a2c30,bone);}
  if(rear)for(let k=0;k<7;k++){const d=new THREE.CylinderGeometry(0.026+k*0.0045,0.026+k*0.0045,0.0035,18);d.rotateZ(Math.PI/2);d.translate(-0.022-k*0.0055,0,0);rPart(parts,d,0x9aa0a6,bone);}}
// Winter (oder kahle Bäume im Spätherbst): alle Fahrer in langer Kleidung – langes Trikot, lange Hose, Vollfinger-Handschuhe, Überschuhe
function riderCold(){return IS_ULM&&(['winter','schnee'].includes(SEAS.k)||SEAS.bare>0.5);}
function makeRider(jersey,label,frameCol,opts={}){
  const g=new THREE.Group(),parts=[],fc=frameCol||0x20232a,jc=rgHex(jersey),lum=jc.r*0.3+jc.g*0.59+jc.b*0.11;
  const acc=jc.clone().lerp(new THREE.Color(lum>0.55?0x1e0f3a:0xffffff),lum>0.55?0.45:0.6).getHex(),jer=jc.getHex();
  const h=[...(label||'Du')].reduce((a,ch)=>(a*31+ch.charCodeAt(0))>>>0,7),skins=[0xd9a37e,0xc98f68,0xa9714a,0x6f462d,0xe0ad8b,0xcf9872];
  const skin=opts.skin||(label?skins[h%skins.length]:0xcf9872),helmet=opts.helmet||(h%3===0?0xf4f4f2:h%3===1?fc:jer),shoe=h%2&&!riderCold()?0xf2f2f2:0x1d1e22,sock=h%4===1?0x1d1e22:0xf4f4f2;
  const cold=opts.cold!==undefined?opts.cold:riderCold();
  const B=RIG.BB,RA=RIG.RA,FA=RIG.FA,v=(x,y,z)=>[x,y,z];
  // ---- Rahmen & Anbauteile (Knochen bike) ----
  const SC=v(0,0.80,-0.165),HT=v(0,0.845,0.447),HB=v(0,0.705,0.48),bb=[B.x,B.y,B.z],ra=[RA.x,RA.y,RA.z],fa=[FA.x,FA.y,FA.z];
  const F=(geo,c)=>rPart(parts,geo,c,RB.bike);
  F(rTube(bb,HB,0.026,9),fc);F(rTube(SC,HT,0.018,8),fc);F(rTube(bb,SC,0.02,8),fc);F(rTube(HB,HT,0.025,10),fc);
  for(const s of [1,-1]){F(rTube([s*0.02,0.27,-0.02],[s*0.058,0.335,-0.405],0.011,6),fc);F(rTube([s*0.018,0.785,-0.18],[s*0.058,0.335,-0.405],0.0085,6),fc);
    F(rTube([s*0.03,0.69,0.487],[s*0.05,0.335,0.585],0.012,6),fc);}
  F(rTube([0,0.705,0.48],[0,0.67,0.49],0.03,8),fc); // Gabelkrone
  {const sb=new THREE.SphereGeometry(0.03,10,8);sb.translate(0,0.27,0);F(sb,0x2a2c30);} // Tretlager
  F(rTube(SC,[0,0.935,-0.21],0.0135,8),0x2a2c30); // Sattelstütze
  {const sd=new THREE.BoxGeometry(0.14,0.035,0.27,4,1,6),p=sd.attributes.position;for(let i=0;i<p.count;i++){const z=p.getZ(i),t=(z+0.135)/0.27;p.setX(i,p.getX(i)*(1-0.68*sstep((t-0.25)/0.6)));p.setY(i,p.getY(i)-Math.pow(p.getX(i)/0.07,2)*0.006+t*0.004);}
    sd.computeVertexNormals();sd.translate(0,0.957,-0.215);F(sd,(x,y,z)=>Math.abs(x)>0.045&&z<-0.17?acc:0x151618);}
  F(rTube(HT,[0,0.87,0.452],0.016,8),0x2a2c30);F(rTube([0,0.87,0.452],[0,0.884,0.56],0.016,8),0x2a2c30); // Spacer, Vorbau
  F(rTube([-0.2,0.884,0.56],[0.2,0.884,0.56],0.0125,8),0x26282c);
  for(const s of [1,-1]){const cv=new THREE.CatmullRomCurve3([[s*0.2,0.884,0.56],[s*0.206,0.884,0.615],[s*0.21,0.865,0.66],[s*0.212,0.81,0.668],[s*0.21,0.772,0.632],[s*0.209,0.772,0.58]].map(q=>new THREE.Vector3(...q)));
    F(new THREE.TubeGeometry(cv,14,0.0125,6,false),0x141517);
    const hood=new THREE.BoxGeometry(0.03,0.048,0.075);hood.rotateX(-0.35);hood.translate(s*0.206,0.902,0.632);F(hood,0x18191b);
    F(rTube([s*0.207,0.885,0.655],[s*0.212,0.79,0.685],0.0065,5),0x4a4d52);}
  {const comp=new THREE.BoxGeometry(0.05,0.012,0.075);comp.translate(0,0.9,0.6);F(comp,0x1b1c1f);}
  for(const [y,z] of [[0.335+0.075,-0.405+0.02],[0.335+0.075,0.585-0.015]]){const cal=new THREE.BoxGeometry(0.022,0.045,0.05);cal.translate(0.052,y,z);F(cal,0x1b1c1f);} // Bremssättel
  {const rl=new THREE.BoxGeometry(0.03,0.045,0.02);rl.translate(0,0.875,-0.212);F(rl,(x,y,z)=>z<-0.215?0xff2a2a:0x1b1c1f);const fl=new THREE.CylinderGeometry(0.016,0.02,0.05,8);fl.rotateX(Math.PI/2);fl.translate(0,0.862,0.6);F(fl,(x,y,z)=>z>0.62?0xfff6d0:0x1b1c1f);}
  if(h%5<2){const bag=new THREE.BoxGeometry(0.07,0.06,0.13,2,2,2);bag.translate(0,0.905,-0.265);F(bag,0x17181b);} // Satteltasche
  // Flaschen am Unter- und Sattelrohr
  for(const [a,b2,o,c] of [[bb,HB,[0,0.048,0.012],h%2?0xf4f4f2:jer],[bb,SC,[0,0.01,0.05],0x2a2c30]]){const A=new THREE.Vector3(...a),Bv=new THREE.Vector3(...b2),d=Bv.clone().sub(A),m=A.clone().addScaledVector(d,0.42).add(new THREE.Vector3(...o));
    const e0=m.clone().addScaledVector(d.normalize(),-0.1),e1=m.clone().addScaledVector(d,0.1);F(rTube(e0.toArray(),e1.toArray(),0.034,10),c);F(rTube(e1.toArray(),e1.clone().addScaledVector(d,0.03).toArray(),0.014,6),0x222222);}
  // Antrieb (Kette, Schaltwerk, Umwerfer) auf der rechten Seite (−x)
  F(rTube([-0.068,0.372,0],[-0.05,0.39,-0.405],0.0045,4),0x5d6066);F(rTube([-0.068,0.17,0],[-0.05,0.2,-0.39],0.0045,4),0x5d6066);
  {const rd=new THREE.BoxGeometry(0.018,0.1,0.05);rd.translate(-0.06,0.26,-0.42);F(rd,0x2a2c30);const fd=new THREE.BoxGeometry(0.015,0.05,0.06);fd.translate(-0.045,0.39,-0.05);F(fd,0x2a2c30);}
  for(const [y,z] of [[0.66,0.505],[0.79,-0.2]]){const br=new THREE.BoxGeometry(0.08,0.03,0.03);br.translate(0,y,z);F(br,0x2a2c30);}
  // ---- Kurbel (dreht sich, Knochen crank, Ursprung im Tretlager) ----
  const K=(geo,c)=>rPart(parts,geo,c,RB.crank);
  for(const [r,c] of [[0.104,0x2c2e33],[0.074,0x6c7077]]){const d=new THREE.CylinderGeometry(r,r,0.004,30);d.rotateZ(Math.PI/2);d.translate(-0.07,0,0);K(d,c);}
  K(rTube([-0.084,0,0],[-0.084,-RIG.crank,0],0.012,6),0x2a2c30);K(rTube([0.084,0,0],[0.084,RIG.crank,0],0.012,6),0x2a2c30);K(rTube([-0.084,0,0],[0.084,0,0],0.012,6),0x8d9298);
  // ---- Räder ----
  const deep=opts.deep!==undefined?opts.deep:h%3===2,rimCol=h%3===0?0xd8dce0:acc;rWheel(parts,RB.wR,true,rimCol,0x1d1e21,deep);rWheel(parts,RB.wF,false,rimCol,0x1d1e21,deep);
  // ---- Oberkörper (Knochen torso: y = Wirbelsäule von der Hüfte aufwärts, +z = Brust/Bauch, −z = Rücken) ----
  {const TP=[[0.001,-0.07],[0.11,-0.06],[0.152,0],[0.148,0.08],[0.134,0.19],[0.138,0.29],[0.158,0.39],[0.17,0.46],[0.164,0.52],[0.12,0.565],[0.06,0.59],[0.001,0.596]];
    {const pat=opts.pattern!==undefined?opts.pattern:label?(h>>3)%4:0, // Trikot: 0 klassisch, 1 Brust-Streifen, 2 Schärpe, 3 Seitenteile
      J=pat===1?(x,y)=>(y>0.25&&y<0.29)||(y>0.315&&y<0.34)?acc:jer:pat===2?(x,y)=>Math.abs(y-0.16-(x+0.2)*0.75)<0.04?acc:jer:pat===3?(x)=>Math.abs(x)>0.13?acc:jer:jer;
    rLatheBands(parts,TP,S.quality==="low"?11:16,[[-0.07,0.1,0x141517],[0.1,0.37,J],[0.37,0.425,acc],[0.425,0.565,pat===2||pat===3?J:jer],[0.565,0.596,acc]],RB.torso,1.2,0.74);}
    // drei Rückentaschen und Reißverschluss
    for(const x of [-0.085,0,0.085]){const pk=new THREE.BoxGeometry(0.075,0.11,0.012);pk.translate(x,0.17,-0.108);rPart(parts,pk,jc.clone().multiplyScalar(0.8).getHex(),RB.torso);}
    {const zp=new THREE.BoxGeometry(0.008,0.44,0.006);zp.translate(0,0.36,0.118);rPart(parts,zp,acc,RB.torso);}
    for(const s of [1,-1]){const sh=new THREE.SphereGeometry(0.074,10,8);sh.scale(1,0.9,1);sh.translate(s*0.172,0.515,0.0);rPart(parts,sh,jer,RB.torso);}
    {const sc=new THREE.SphereGeometry(0.1,10,6,0,Math.PI*2,0,Math.PI*0.5);sc.scale(1.5,0.45,0.75);sc.translate(0,0.52,-0.02);rPart(parts,sc,jer,RB.torso);} // Schulterpartie/Nacken
    // gekrümmter Rücken wie auf dem Rennrad: Mitte nach hinten (−z), Hüfte und Schultern bleiben, wo sie sind
    for(const q of parts)if(q.bone===RB.torso){const pa=q.g.attributes.position;for(let i=0;i<pa.count;i++){const y=pa.getY(i),t=clamp(y/0.596,0,1);pa.setZ(i,pa.getZ(i)-0.045*Math.sin(Math.PI*t)-0.012*Math.sin(Math.PI*t)*Math.sign(pa.getZ(i)));}q.g.computeVertexNormals();}}
  // ---- Kopf (Knochen head, aufrecht, +z = Blickrichtung) ----
  {const H=(geo,c)=>rPart(parts,geo,c,RB.head);
    const hd=new THREE.SphereGeometry(0.1,14,12);hd.scale(0.88,1.02,1.04);H(hd,skin);
    for(const s of [1,-1]){const e=new THREE.SphereGeometry(0.018,6,5);e.scale(0.5,1,0.8);e.translate(s*0.088,-0.005,0);H(e,skin);}
    H(rTube([0,-0.05,-0.03],[0,-0.16,-0.11],0.046,8),skin);
    const hm=new THREE.SphereGeometry(0.117,16,9,0,Math.PI*2,0,Math.PI*0.53);hm.scale(0.98,0.95,1.27);hm.rotateX(-0.28);hm.translate(0,0.022,-0.018);H(hm,helmet);
    const pad=new THREE.SphereGeometry(0.106,12,7,0,Math.PI*2,0,Math.PI*0.53);pad.scale(0.95,0.95,1.12);pad.rotateX(-0.28);pad.translate(0,0.018,-0.012);H(pad,0x232428);
    {const hr=new THREE.SphereGeometry(0.104,12,8,Math.PI*1.05,Math.PI*0.9,Math.PI*0.3,Math.PI*0.34);hr.scale(0.9,1.02,1.06);H(hr,opts.hair||[0x3b2a1e,0x6b4a2b,0x1e1a17,0xa07a4a][h%4]);}
    {const ns=new THREE.ConeGeometry(0.014,0.035,5);ns.rotateX(Math.PI/2);ns.translate(0,-0.025,0.108);H(ns,skin);}
    for(const x of [-0.045,0,0.045]){const vt=new THREE.BoxGeometry(0.014,0.01,0.15);vt.rotateX(-0.05);vt.translate(x,0.124-Math.abs(x)*0.3,-0.02);H(vt,0x202226);}
    for(const s of [1,-1])H(rTube([s*0.092,0.01,0.0],[s*0.07,-0.09,0.03],0.005,4),0x202226);
    const gl=new THREE.TorusGeometry(0.093,0.013,5,14,Math.PI*0.72);gl.rotateX(Math.PI/2);gl.rotateY(-Math.PI*0.14);gl.scale(0.96,0.9,1.07);gl.translate(0,0.0,0.004);
    H(gl,(x,y,z)=>z>0.06?(h%2?0x2b4c7e:0x6b3a1f):0x18191b);
    if(opts.pony){H(rTube([0,0.0,-0.115],[0,-0.13,-0.17],0.026,7),opts.hair||0x5a3b22);}}
  // ---- Arme ----
  for(const [ua,fa] of [[RB.uaL,RB.faL],[RB.uaR,RB.faR]]){
    rLatheBands(parts,[[0.052,0],[0.056,0.07],[0.05,0.17],[0.043,0.25],[0.04,RIG.ua]],10,cold?[[0,RIG.ua,jer]]:[[0,0.15,jer],[0.15,0.17,acc],[0.17,RIG.ua,skin]],ua);
    {const e=new THREE.SphereGeometry(0.042,8,6);rPart(parts,e,cold?jer:skin,fa);}
    rLatheBands(parts,[[0.04,0],[0.043,0.06],[0.037,0.16],[0.03,0.235],[0.029,RIG.fa]],9,cold?[[0,0.205,jer],[0.205,0.225,acc],[0.225,RIG.fa,0x1d1e22]]:[[0,0.225,skin],[0.225,RIG.fa,0x1d1e22]],fa);
    const hand=new THREE.SphereGeometry(0.034,8,6);hand.scale(0.85,1.35,0.62);hand.translate(0,RIG.fa+0.036,0);rPart(parts,hand,0x1d1e22,fa);
    {const th=new THREE.SphereGeometry(0.014,6,4);th.scale(1,1.9,1);th.translate(0.02,RIG.fa+0.03,0.02);rPart(parts,th,0x1d1e22,fa);}}
  // ---- Beine ----
  for(const [th,sh,ft] of [[RB.thL,RB.shL,RB.ftL],[RB.thR,RB.shR,RB.ftR]]){
    rLatheBands(parts,[[0.082,0],[0.092,0.07],[0.09,0.17],[0.078,0.28],[0.064,0.37],[0.056,RIG.thigh]],12,cold?[[0,RIG.thigh,0x141517]]:[[0,0.33,0x141517],[0.33,0.355,acc],[0.355,RIG.thigh,skin]],th,1,1.12);
    {const hp=new THREE.SphereGeometry(0.094,10,8);hp.scale(1,1,1.1);rPart(parts,hp,0x141517,th);} // Gesäß/Hüfte: schließt die Lücke zum Rumpf
    const kn=new THREE.SphereGeometry(0.052,9,7);rPart(parts,kn,cold?0x141517:skin,sh);
    rLatheBands(parts,[[0.052,0],[0.058,0.05],[0.066,0.12],[0.06,0.2],[0.047,0.3],[0.037,0.38],[0.034,0.44],[0.001,0.445]],11,cold?[[0,0.36,0x141517],[0.36,0.445,0x1d1e22]]:[[0,0.33,skin],[0.33,0.445,sock]],sh,1,1.1);
    // Schuh: Ursprung = Pedalachse unter dem Fußballen
    const sh2=new THREE.BoxGeometry(0.094,0.07,0.27,2,2,4),p=sh2.attributes.position;for(let i=0;i<p.count;i++){const z=p.getZ(i);if(z>0.05)p.setX(i,p.getX(i)*(1-(z-0.05)*2.2));if(z>0.07&&p.getY(i)>0)p.setY(i,p.getY(i)-(z-0.07)*0.25);}
    sh2.computeVertexNormals();sh2.translate(0,0.05,-0.04);rPart(parts,sh2,(x,y,z)=>y<0.02?0x1d1e22:Math.abs(x)>0.03&&y>0.06&&z>-0.08&&z<0.02?acc:shoe,ft);
    const pd=new THREE.BoxGeometry(0.075,0.02,0.09);pd.translate(0,-0.002,0);rPart(parts,pd,0x1b1c1f,ft);}
  // ---- zusammensetzen ----
  const geo=rBuild(parts),bones=[];for(let i=0;i<16;i++){const b=new THREE.Bone();b.matrixAutoUpdate=false;bones.push(b);}
  const mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.55,metalness:0.08});mat.skinning=true;
  const mesh=new THREE.SkinnedMesh(geo,mat);for(const b of bones)mesh.add(b);mesh.bind(new THREE.Skeleton(bones),new THREE.Matrix4());
  mesh.castShadow=true;mesh.receiveShadow=true;g.add(mesh);
  g.userData={mesh,bones,stand:0,tuck:0,lean:0,t:0,seed:(h%1000)/100};
  animRider(g,0,0);
  if(label){const sp=textSprite(label);sp.position.y=2.05;g.add(sp);g.userData.label=sp;}
  scene.add(g);return g;}
const _rm=new THREE.Matrix4(),_rb=new THREE.Matrix4(),_rx=new THREE.Vector3(),_ry=new THREE.Vector3(),_rz=new THREE.Vector3(),_ra=new THREE.Vector3(),_rk=new THREE.Vector3(),
  _rh=new THREE.Vector3(),_rs=new THREE.Vector3(),_rt=new THREE.Vector3(),_rq=new THREE.Vector3(),_rw=new THREE.Vector3(),_rp=new THREE.Vector3(),_rf=new THREE.Matrix4();
// Knochenmatrix aus Startpunkt a, Achsrichtung (y) zum Punkt b und einer Seitenrichtung side (≈ x)
function rBoneTo(bone,M,a,b,side){_ry.subVectors(b,a).normalize();_rz.crossVectors(side,_ry).normalize();_rx.crossVectors(_ry,_rz);
  bone.matrix.makeBasis(_rx,_ry,_rz).setPosition(a).premultiply(M);bone.matrixWorldNeedsUpdate=true;}
function ikKnee(hip,foot,l1,l2,bend,out){const d=_rq.subVectors(foot,hip),L=Math.min(d.length(),l1+l2-1e-3);d.normalize();
  const c=clamp((l1*l1+L*L-l2*l2)/(2*l1*L),-1,1),s=Math.sqrt(1-c*c);_rw.copy(bend).addScaledVector(d,-bend.dot(d)).normalize();
  return out.copy(hip).addScaledVector(d,c*l1).addScaledVector(_rw,s*l1);}
const RX1=new THREE.Vector3(1,0,0),BEND_LEG=new THREE.Vector3(0,0.1,1),BEND_ARM=new THREE.Vector3(0,-0.35,-1);
// st: {v (m/s), w (W/kg), g (Steigung), ped (tritt)} – daraus Haltung: sitzen, Wiegetritt (steil/Sprint), Abfahrtshaltung
function animRider(o,phase,wheelAng,st){const u=o.userData,b=u.bones,now=performance.now()/1000,dt=Math.min(0.2,u.t?now-u.t:0);u.t=now;
  if(st){const tS=(st.w>8.5||(st.g>0.075&&st.w>3.0&&Math.sin(now*0.11+u.seed*3)>-0.1))&&st.v>1.2?1:0,tT=st.v>12.5&&st.w<1.2&&st.g<-0.02?1:0;
    u.stand+=(tS-u.stand)*Math.min(1,dt*2.2);u.tuck+=(tT-u.tuck)*Math.min(1,dt*1.5);}
  // Wiegetritt: das Rad schwingt unter dem Fahrer (rock), der Körper bleibt fast aufrecht und verlagert sich nur leicht zum
  // tretenden Bein (sway); gerechnet wird „aufrecht“ und dann in Rad-Koordinaten gedreht (toB), weil alle Knochen am Rad hängen
  const S1=u.stand,T1=u.tuck*(1-S1),rock=S1*0.13*Math.sin(phase),sway=S1*0.035*Math.sin(phase),cr=Math.cos(rock),sr=Math.sin(rock);
  const toB=v=>{const x=v.x*cr+v.y*sr,y=-v.x*sr+v.y*cr;v.x=x;v.y=y;return v;};
  _rb.makeRotationZ(rock);
  b[RB.bike].matrix.copy(_rb);
  b[RB.crank].matrix.makeRotationX(-phase).setPosition(RIG.BB).premultiply(_rb);
  b[RB.wR].matrix.makeRotationX(-wheelAng).setPosition(RIG.RA).premultiply(_rb);
  b[RB.wF].matrix.makeRotationX(-wheelAng).setPosition(RIG.FA).premultiply(_rb);
  // Pedale/Knöchel (am Rad) zuerst – die Hüfte darf nicht so hoch, dass ein Bein überstreckt
  const AN=[];for(const s of [1,-1]){const ph=-phase+(s>0?0:Math.PI),pd=new THREE.Vector3(s*0.12,RIG.BB.y+Math.cos(ph)*RIG.crank,Math.sin(ph)*-RIG.crank),pitch=0.15+0.2*Math.sin(ph)-0.08*Math.cos(ph)+0.12*S1;
    AN.push({s,pd,pitch,ank:new THREE.Vector3(0,0.085,-0.1).applyMatrix4(_rf.makeRotationX(pitch).setPosition(pd))});}
  const bob=0.005*Math.sin(phase*2)*(1-S1);
  _rh.set(sway,0.985+0.11*S1-0.02*T1+bob,-0.195+0.15*S1+0.02*T1);toB(_rh);
  {const Lmax=(RIG.thigh+RIG.shin)*0.965;for(const A of AN){const dx=_rh.x+A.s*0.085-A.ank.x,dz=_rh.z-A.ank.z,dy2=Lmax*Lmax-dx*dx-dz*dz;if(dy2>0&&_rh.y-A.ank.y>Math.sqrt(dy2))_rh.y=A.ank.y+Math.sqrt(dy2);}}
  // Oberkörper: im Stehen flacher; so steil wie möglich, solange die Arme die Griffe noch gebeugt erreichen
  const hand0=_rk.set(0.205,0.905-0.115*T1,0.6-0.01*T1),armMax=(RIG.ua+RIG.fa)*0.95;let th=(38-6*S1-16*T1)*Math.PI/180;
  for(let k=0;k<12;k++){const sy=_rh.y+Math.sin(th)*RIG.torso,sz=_rh.z+Math.cos(th)*RIG.torso;if(Math.hypot(0.205-0.17,hand0.y-sy,hand0.z-sz)<=armMax||S1<0.05)break;th-=0.035;}
  const up=_rq.set(0,Math.sin(th),Math.cos(th));toB(up);_rs.copy(_rh).addScaledVector(up,RIG.torso);
  {const roll=0.03*Math.sin(phase)*(1-S1)-S1*0.05*Math.sin(phase);_rt.set(Math.cos(roll),Math.sin(roll),0);toB(_rt);}
  rBoneTo(b[RB.torso],_rb,_rh,_rs,_rt);
  const hp=_rp.set(0,0.13-0.04*T1,0.1+0.02*T1);toB(hp).add(_rs);b[RB.head].matrix.makeRotationZ(-rock).multiply(_rf.makeRotationX(0.12-0.25*T1+0.12*S1)).setPosition(hp).premultiply(_rb);
  // Arme: Schulter → Hände an den Bremsgriffen (Abfahrt: im Unterlenker); Ellbogen im Stehen etwas nach außen
  const tm=b[RB.torso].matrix;
  for(const [s,ua,fa] of [[1,RB.uaL,RB.faL],[-1,RB.uaR,RB.faR]]){
    const sh=_ra.set(s*0.17,0.515,0).applyMatrix4(_rf.copy(_rb).invert().multiply(tm));
    const hand=_rk.set(s*0.205,0.905-0.115*T1,0.6-0.01*T1);
    const el=ikKnee(sh,hand,RIG.ua,RIG.fa,_rt.set(s*(0.6+0.5*S1),BEND_ARM.y,BEND_ARM.z),new THREE.Vector3());
    rBoneTo(b[ua],_rb,sh,el,RX1);rBoneTo(b[fa],_rb,el,hand,RX1);}
  // Beine: Pedal → Fuß (Ballen über der Achse, Knöchel dahinter) → Knie per IK
  for(const A of AN){const s=A.s,[th2,sh2,ft]=s>0?[RB.thL,RB.shL,RB.ftL]:[RB.thR,RB.shR,RB.ftR];
    b[ft].matrix.makeRotationX(A.pitch).setPosition(A.pd).premultiply(_rb);
    const hip=_rh.clone().add(_rt.set(s*0.085,0,0)),kn=ikKnee(hip,A.ank,RIG.thigh,RIG.shin,BEND_LEG,new THREE.Vector3());
    rBoneTo(b[th2],_rb,hip,kn,RX1);rBoneTo(b[sh2],_rb,kn,A.ank,RX1);}
  for(const bn of b)bn.matrixWorldNeedsUpdate=true;}
// Fahrer auf die Straße setzen; in Kurven legt er sich je nach Tempo hinein (dir=−1: Gegenverkehr)
// Fahrer ganz nah an der Kamera ausblenden (2–4 m), damit nichts angeschnitten durchs Bild fährt; false = gar nicht zeichnen
function camFade(o){const u=o.userData,sk=u.sk||(u.sk=o.children.find(c=>c.isSkinnedMesh));if(!sk)return true;
  const d=Math.hypot(o.position.x-camera.position.x,o.position.y+0.9-camera.position.y,o.position.z-camera.position.z),a=VIEWS[S.cam]&&VIEWS[S.cam].fp?clamp((d-0.9)/0.7,0,1):clamp((d-3.6)/1.6,0,1),m=sk.material; /* dicht vor der Kamera (zwischen Kamera und dir) ganz weg statt halb durchsichtig */
  if(a>=1){if(m.transparent){m.transparent=false;m.opacity=1;m.depthWrite=true;}return true;}
  m.transparent=true;m.opacity=a;m.depthWrite=a>0.6;return a>0.04;}
// Unscharf drehende Laufräder: ab ~18 km/h legt sich über jedes Laufrad eine halbdurchsichtige „Wischscheibe“ (ein InstancedMesh
// für alle Fahrer = 1 Zeichenaufruf). Lage = Fahrer-Matrix × Rad-Knochen (aktuell, nicht die vom letzten Bild).
const WB={mesh:null,max:96};const _wbM=new THREE.Matrix4(),_wbZ=new THREE.Matrix4().makeScale(0,0,0);
function wheelBlurMesh(){if(WB.mesh)return WB.mesh;const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');
  for(let i=0;i<220;i++){const a=Math.random()*6.283,r0=10+Math.random()*20,r1=r0+20+Math.random()*30;x.strokeStyle=`rgba(40,40,46,${0.05+Math.random()*0.08})`;x.lineWidth=1+Math.random()*2;x.beginPath();x.arc(64,64,(r0+r1)/2,a,a+0.4+Math.random()*1.2);x.stroke();}
  const g=x.createRadialGradient(64,64,6,64,64,62);g.addColorStop(0,'rgba(30,30,34,0.55)');g.addColorStop(0.18,'rgba(60,60,66,0.38)');g.addColorStop(0.85,'rgba(70,70,76,0.45)');g.addColorStop(1,'rgba(40,40,44,0.5)');
  x.fillStyle=g;x.beginPath();x.arc(64,64,62,0,7);x.fill();
  const geo=new THREE.CircleGeometry(0.29,28);geo.rotateY(Math.PI/2);
  const m=new THREE.InstancedMesh(geo,new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c),transparent:true,depthWrite:false,side:THREE.DoubleSide}),WB.max);
  m.frustumCulled=false;m.renderOrder=4;m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);WB.mesh=m;return m;}
function stepWheelBlur(){if(S.look==='klassisch'){if(WB.mesh)WB.mesh.visible=false;return;}const m=wheelBlurMesh();if(m.parent!==scene)scene.add(m);m.visible=true;let n=0;
  const put=(o,v)=>{if(!o||!o.visible||v<5||n>WB.max-2)return;const b=o.userData.bones;if(!b)return;if(o.position.distanceToSquared(camera.position)>70*70)return;o.updateMatrix();
    for(const k of [RB.wR,RB.wF]){_wbM.multiplyMatrices(o.matrix,b[k].matrix);m.setMatrixAt(n++,_wbM);}};
  if(!(VIEWS[S.cam]&&VIEWS[S.cam].fp))put(player,S.v);for(const bt of BOTS)if(bt.active)put(bt.obj,bt.v);
  if(NET.state==='on')for(const q of NET.peers.values())if(q.obj)put(q.obj,q.v||0);
  for(let i=n;i<(WB.n||0);i++)m.setMatrixAt(i,_wbZ);WB.n=n;m.count=Math.max(n,1);if(!n)m.setMatrixAt(0,_wbZ);m.instanceMatrix.needsUpdate=true;}
function placeRider(o,dist,lat,v,dir=1){const r=roadAt(dist),p=roadAt(dist-3.5),q=roadAt(dist+3.5),u=o.userData; // dir −1: Gegenverkehr, schaut rückwärts
  let da=Math.atan2(q.tx,q.tz)-Math.atan2(p.tx,p.tz);da=Math.atan2(Math.sin(da),Math.cos(da));
  // Ideallinie: Kurven etwas schneiden (zur Innenseite; da<0 = Kurve zur +lat-Seite), weich ein- und auslaufend;
  // Gegenverkehr nur halb und nie über die Mitte
  const cutT=-clamp(da*1.5,-0.85,0.85)*(dir<0?0.5:1);u.cut=(u.cut||0)+(cutT-(u.cut||0))*0.08;
  const L2=dir<0?Math.min(lat+u.cut,-0.6):clamp(lat+u.cut,-0.9,2.8);u.latE=L2;
  // Position auf einer geglätteten Linie (Knicke im Wegenetz werden zu Bögen), Richtung aus 7 m Sehne, weich nachgeführt
  const hx=q.x-p.x,hz=q.z-p.z,hl=Math.hypot(hx,hz)||1,tx=hx/hl,tz=hz/hl,rx=-tz,rz=tx;
  o.position.set((p.x+2*r.x+q.x)/4+rx*L2,(p.h+2*r.h+q.h)/4+0.25,(p.z+2*r.z+q.z)/4+rz*L2);
  const yT=Math.atan2(tx*dir,tz*dir);if(u.yaw===undefined||Math.abs(dist-(u.yd||0))>30)u.yaw=yT;else{const dy=Math.atan2(Math.sin(yT-u.yaw),Math.cos(yT-u.yaw));u.yaw+=dy*0.25;}u.yd=dist;
  o.rotation.set(0,0,0);o.rotateY(u.yaw);o.rotateX(-Math.atan2((q.h-p.h)*dir,7));
  if(v){const tgt=-dir*clamp(Math.atan(v*v*(da/7)/9.81),-0.55,0.55);u.lean+=(tgt-u.lean)*0.12;o.rotateZ(u.lean);}}
/* ================= Mitfahrer & Gegenverkehr ================= */
// Rollen: „Gruppe“ (6 Fahrer, siehe Gruppenfahrt unten), „langsam“ überholst du, „schnell“ überholt dich ab und zu.
// Wer weit weg ist, wird außer Sicht neu eingesetzt, damit die Strecke nie leer wirkt.
const BOT_DEFS=[['Lena K.',0x2e7dd7,0xf2f2f2,'group'],['Jonas',0x2bb673,0x222222,'group'],['Aylin',0xd63aa8,0x222222,'group'],['Sven',0x7a4fd6,0xe8e8e8,'group'],
  ['Mia',0xf28c28,0x222222,'group'],['Lukas',0x1f9e89,0xe8e8e8,'group'],
  ['Tobi',0xf2c230,0x2a4a8a,'slow'],['Marie',0x18b5c9,0x9a1e1e,'slow'],['Hanna',0xff8fb8,0x222222,'slow'],['Paul',0xe04848,0x222222,'fast'],['Emre',0x3e8fe0,0xe8e8e8,'fast']];
function initRiders(){
  player=null;makePlayer(false);
  BOTS=BOT_DEFS.map(([name,color,frame,role])=>({name,color,role,mass:60+Math.random()*22,str:role==='group'?rnd(0.9,1.1):role==='slow'?rnd(0.66,0.8):rnd(1.18,1.32),
    climb:rnd(0.88,1.12),cad:rnd(82,94),dist:0,v:0,P:0,wkg:0,lat:0,latT:0,lane:0.8,fat:0,seed:Math.random()*100,phase:Math.random()*6,wheel:0,active:true,
    obj:makeRider(color,name,frame,{pony:['Lena K.','Aylin','Marie','Hanna','Mia'].includes(name)})}));
  {const rv=BOTS.find(b=>b.name==='Jonas');rv.rival=true;rv.str=1;rv.climb=1;} // dein Rivale: genau so stark wie die Gruppenstufe
  GRP.mode=null;placeBotsStart();applyBotVis();initOncoming();initGhost();}
// Startaufstellung relativ zu dir (auch beim Wiedereinschalten mitten in der Fahrt)
function placeBotsStart(){let gk=0,sk=0,fk=0;const gd=[-3,-1.5,2,3.5,-5,5.5];
  for(const b of BOTS){b.P=0;b.fat=0;b._sg=undefined;
    if(b.role==='group'){const k=gk++;b.lane=k%2?LANE_B:LANE_A;b.dist=S.dist+gd[k%6];b.v=S.v;b.lat=b.lane;}
    else if(b.role==='slow'){b.dist=S.dist+200+sk++*230+rnd(0,60);b.v=Math.max(6,S.v*0.8);b.lat=rnd(1.4,2.6);}
    else{b.dist=S.dist-170-fk++*170;b.v=Math.max(9,S.v);b.lat=rnd(-0.8,0.4);}
    b.latT=b.lat;}
  GRP.mode=null;}
function applyBotVis(){const on=S.botMode!=='off'&&(typeof NET==='undefined'||NET.state!=='on'||$('iNetBots').checked);
  for(const b of BOTS){b.active=on&&!(S.botMode==='solo'&&b.role==='group');b.obj.visible=b.active;}}
/* ================= Gruppenfahrt =================
   Modi (S.botMode): gemeinsam (Gruppe bleibt zusammen, wartet), kreisel (belgischer Kreisel mit Führungswechseln, wartet),
   rennen (Attacken, Ortsschild-Sprints, wartet nicht), jagd (zwei Ausreißer mit Vorsprung), solo, off.
   Stärke (S.botLevel): Gruppentempo = Tempo, bei dem DU allein im Wind die Stufe × FTP treten müsstest. Im Rennen bestimmt die
   Stufe auch Häufigkeit/Härte der Attacken, beim Ausreißer-Jagen den Vorsprung. Keine festen Plätze: jeder fährt am Hinterrad des
   Vordermanns (zweireihig, du in der Mitte), wer vorne ist, macht das Tempo – auch du; lässt du nach, rollen die anderen vorbei. */
const GLV={locker:{p:0.65,n:'Locker',att:420,boost:0.12,clA:0.3,spr:1,head:20},mittel:{p:0.75,n:'Mittel',att:300,boost:0.16,clA:0.45,spr:2,head:30},
  zuegig:{p:0.85,n:'Zügig',att:210,boost:0.2,clA:0.6,spr:2,head:40},hart:{p:0.95,n:'Hart',att:150,boost:0.25,clA:0.75,spr:3,head:50}};
const LANE_A=-0.2,LANE_B=1.8,K_LINE=0.8,K_BACK=2.4,PL={isP:true,name:'Du'};
const GRP={mode:null,K:null,ease:1,t0:0,rotT:60,pFrontT:0,attT:0,spr:{p:null,dd:1e9,ann:false},msgT:0,drop:0,waiting:false,gapMsg:false,maxBehind:0,caught:0,lastClimb:null,hud:null,brkN:''};
let SPRINT_PTS=[];
function grpLevel(){return GLV[S.botLevel]||GLV.mittel;}
function grpMsg(t,force){const now=performance.now();if(!force&&now-GRP.msgT<5000)return;GRP.msgT=now;toast(t);}
function grpBots(){return BOTS.filter(b=>b.active&&b.role==='group');}
// Tempo, bei dem man mit P Watt (Masse M, Windschatten dr) im Gleichgewicht fährt
function speedFor(P,g,M,dr){let lo=0,hi=30;for(let k=0;k<22;k++){const v=(lo+hi)/2;if((roadForce(v,g,M,dr)+1.2)*Math.max(v,1)<P)lo=v;else hi=v;}return lo;}
const rD=r=>r.isP?S.dist:r.dist,rV=r=>r.isP?S.v:r.v;
function grpReset(){const Lv=grpLevel();GRP.mode=S.botMode;GRP.K=null;GRP.attT=Lv.att*rnd(0.4,0.8);GRP.spr={p:null,dd:1e9,ann:false};GRP.drop=0;GRP.waiting=false;GRP.gapMsg=false;
  GRP.maxBehind=0;GRP.caught=S.odo||0;GRP.lastClimb=null;S.platT=0.8;GRP.ease=1;GRP.t0=S.elapsed||0;GRP.rotT=rnd(45,80);GRP.pFrontT=0;
  grpBots().forEach((b,i)=>{b.lane=i%2?LANE_B:LANE_A;b.latT=b.lane;b.att=0;b.away=false;b.brk=false;b.spr=0;b.rest=0;b.take=0;});
  if(!IS_ULM||!SPRINT_PTS.length){SPRINT_PTS=[];for(let d=2500;d<L-500;d+=5000)SPRINT_PTS.push({d,n:'Sprintwertung'});}
  if(S.botMode==='jagd')grpBreakaway(Lv.head,false);}
// Ausreißer: zwei Fahrer mit Vorsprung (headS Sekunden) oder per Attacke (headS=0)
function grpBreakaway(headS,announce){const gb=grpBots().sort(()=>Math.random()-0.5).slice(0,2),vf=Math.max(6,speedFor(grpLevel().p*S.ftp,0,S.mass+PHYS.bike,1));
  gb.forEach((b,k)=>{b.brk=true;b.away=false;b.att=headS?0:rnd(50,70);b.lane=k?LANE_B:LANE_A;b.latT=b.lane;if(headS){b.dist=S.dist+headS*vf+k*1.5;b.v=S.started&&S.v>1?vf:0;}});
  GRP.brkN=gb.map(b=>b.name).join(' und ');if(announce)grpMsg('🏃 '+GRP.brkN+' setzen sich ab – hinterher!',true);}
function grpAttack(b,why){if(!b||grpBots().some(x=>x.att>0||x.away))return;b.att=rnd(25,45);b.away=true;
  grpMsg('⚡ '+b.name+(b.rival?' (dein Rivale)':'')+' attackiert'+(why||'')+'!',true);}
// Belgischer Kreisel: eine Reihe (K_LINE, du mittendrin), wer vorne fertig ist, schert nach außen (K_BACK) aus und lässt sich
// zurückfallen, hinten reiht er sich wieder ein. Deine Führung dauert 15 s; trittst du deutlich zu schwach, übernimmt der Nächste.
function grpKreisel(dt,gb,vP,vG,Pg,start){let K=GRP.K;
  if(!K){const all=gb.slice();all.push(PL);all.sort((a,b)=>rD(b)-rD(a));K=GRP.K={q:all,back:[],t:0,slow:0,ahead:0,pulls:0};}
  K.q=K.q.filter(r=>r.isP||gb.includes(r));K.back=K.back.filter(r=>r.isP||gb.includes(r));for(const b of gb)if(!K.q.includes(b)&&!K.back.includes(b))K.back.push(b);
  if(!K.q.length&&!K.back.length)return;if(!K.q.length){K.q=K.back.sort((a,b)=>rD(b)-rD(a));K.back=[];}
  if(!start)K.t+=dt;const lead=K.q[0],toBack=(r,msg)=>{K.q.splice(K.q.indexOf(r),1);K.back.push(r);if(r.isP){S.platT=K_BACK;K.ahead=0;}if(msg)grpMsg(msg,true);};
  if(!lead.isP){if(K.t>9+4*lead.str&&K.q.length>1){toBack(lead);K.t=0;K.slow=0;if(K.q[0]===PL)grpMsg('🔄 Du führst! Halte ~'+Math.round(Pg*1.05)+' W für 15 s',true);}}
  else{K.slow=S.v<(GRP.vMe||vG)*0.85?K.slow+dt:0;
    if(K.t>15||K.slow>3){const done=K.t>15;K.boost=8;toBack(PL,done?'🔄 Wechsel! Kurz locker treten und außen zurückfallen lassen':'🔄 '+(K.q[1]?K.q[1].name:'Jemand anderes')+' übernimmt – lass dich zurückfallen');
      K.t=0;K.slow=0;if(done&&++K.pulls===10)award('kreisel');}}
  // wer außen zurückgefallen ist, reiht sich hinten wieder ein; du kannst außen auch wieder nach vorne fahren
  const lastQ=()=>K.q[K.q.length-1];
  for(const r of K.back.slice()){const lq=lastQ();
    if(r.isP&&K.q.length&&S.dist>rD(K.q[0])+5){K.ahead+=dt;if(K.ahead>4){K.back.splice(K.back.indexOf(r),1);K.q.unshift(PL);K.t=0;S.platT=K_LINE;grpMsg('🔄 Du bist vorne – du führst',true);}continue;}
    if(!lq||rD(r)<rD(lq)-1.0){K.back.splice(K.back.indexOf(r),1);K.q.push(r);if(r.isP)S.platT=K_LINE;}}
  {const i=K.q.indexOf(PL);if(i>0&&S.elapsed-GRP.t0>20){const ah=K.q[i-1],gap=rD(ah)-S.dist;
    K.bump=gap<0.6&&S.v>rV(ah)+0.2?(K.bump||0)+dt:0;K.lag=gap>10&&i<K.q.length-1&&S.v<rV(ah)?(K.lag||0)+dt:0;
    if(K.bump>0.8){K.bump=0;toBack(PL);} // aufgefahren: außen vorbei
    else if(K.lag>4){K.lag=0;toBack(PL,'Lücke! Reih dich hinten wieder ein');}}}
  // Sollgeschwindigkeiten
  K.boost=Math.max(0,(K.boost||0)-dt);if(K.boost>0)vP*=1.04;const vLine=K.q[0]&&K.q[0].isP?S.v:vP;
  // die Spitze wartet, wenn hinter ihr eine Lücke aufgeht (die Reihe bleibt zusammen)
  K.q.forEach((r,i)=>{if(r.isP)return;r.latT=K_LINE;r.kre=1;if(i===0){const lq=K.q[K.q.length-1],gp=r.dist-rD(lq)-(K.q.length-1)*1.9;r._vT=gp>3?vP*clamp(1-(gp-3)*0.025,0.8,1):vP;return;}
    const ah=K.q[i-1];r._vT=rV(ah)+clamp((rD(ah)-1.7-r.dist)*0.7,-1.6,1.5);});
  for(const r of K.back)if(!r.isP){r.latT=K_BACK;r.kre=1;r._vT=Math.max(0,vLine-0.6);}
  // Anzeige
  const i=K.q.indexOf(PL);GRP.hud=i===0?{t:'KREISEL · DU FÜHRST',v:Math.max(0,Math.ceil(15-K.t))+' s',s:'~'+Math.round(Pg*1.05)+' W halten'}:
    i>0?{t:'KREISEL',v:'Führung in '+i,s:i===1?'gleich bist du vorne':'im Windschatten'}:{t:'KREISEL',v:'Zurückfallen',s:'außen, dann hinten einreihen'};}
function stepBots(dt){S.plat+=(S.platT-S.plat)*Math.min(1,dt*1.3);if(S.botMode==='off')return;
  if(GRP.mode!==S.botMode)grpReset();
  const t=performance.now()/1000,me=S.dist,curves=(FEELS[S.feel]||FEELS.real).curves,mode=S.botMode,Lv=grpLevel(),Pg=Lv.p*S.ftp,wkgG=Pg/S.mass,Mp=S.mass+PHYS.bike;
  const start=S.elapsed<1||!S.riding,gb=grpBots(),pack=gb.filter(b=>!b.brk),hasPack=pack.length>0;
  // Pulk = zusammenhängende Fahrer (Abstände < 15 m, du zählst mit); wer abgehängt ist, zählt nicht
  let first=-1e9,last=1e9;{const ds2=pack.filter(b=>!b.away).map(b=>b.dist).sort((a,b)=>b-a);if(ds2.length){first=ds2[0];last=first;for(const d of ds2.slice(1)){if(last-d>15&&!(me<last&&me>d))break;last=d;}}}
  const waits=mode==='gemeinsam'||mode==='kreisel';if(waits)GRP.ease=Math.min(1,GRP.ease+dt/900);
  const vG=speedFor(Pg*(waits?GRP.ease:1),gradeAt(Math.max(first,me)+8),Mp,1),vMe=speedFor(Pg*(waits?GRP.ease:1),gradeAt(me+5),Mp,1),behind=hasPack&&last<1e8?last-me:0;GRP.vMe=vMe;
  GRP.hud=null;
  // Tempo der Gruppe: Stufe; wartet (gemeinsam/kreisel), wenn du hinten hängst; im Rennen erst, wenn du lange abgehängt bist
  let vP=start?0:vG;
  if(hasPack&&!start){
    if(waits){const f=GRP.waiting?1:clamp((behind-6)/10,0,1);vP=vG*(1-f)+Math.min(vG,S.v*0.9)*f;
      // wartet, bis du wieder dran bist – und fährt danach etwas ruhiger (erholt sich langsam wieder auf die Stufe)
      if(behind>12&&!GRP.waiting){GRP.waiting=true;GRP.ease=Math.max(0.75,GRP.ease-0.06);grpMsg('⏳ Die Gruppe wartet auf dich');}else if(GRP.waiting&&behind<2.5){GRP.waiting=false;grpMsg('👍 Gruppe ist wieder zusammen',true);}}
    else{GRP.maxBehind=Math.max(GRP.maxBehind,behind);
      if(behind>6&&!GRP.gapMsg){GRP.gapMsg=true;grpMsg('⚠️ Lücke zuziehen! '+Math.round(behind)+' m');}
      else if(GRP.gapMsg&&behind<2){GRP.gapMsg=false;if(GRP.maxBehind>15)grpMsg('👍 Du bist wieder dran');GRP.maxBehind=0;}
      GRP.drop=behind>250?GRP.drop+dt:Math.max(0,GRP.drop-dt);
      if(GRP.drop>90&&!GRP.regroup){GRP.regroup=true;grpMsg('Die Gruppe nimmt Tempo raus und lässt dich wieder heran',true);}
      if(GRP.regroup){vP=Math.min(vG,S.v*0.85);if(behind<5){GRP.regroup=false;GRP.drop=0;}}}}
  if(S.elapsed-GRP.t0<30&&!start)vP=Math.min(vP,S.v+0.6); // neutralisierter Start: die ersten 30 s rollt die Gruppe mit dir los
  // Rennen: Attacken (zufällig und am Fuß der Anstiege), Ortsschild-Sprints
  if(mode==='rennen'&&hasPack&&!start){GRP.attT-=dt;const cn=climbNow();
    if(cn&&cn.in!==undefined&&cn.in<120&&GRP.lastClimb!==cn.c){GRP.lastClimb=cn.c;if(Math.random()<Lv.clA)grpAttack(pack.filter(b=>!b.away).sort((a,b)=>b.climb*b.str-a.climb*a.str)[0],' am '+cn.c.name);}
    if(GRP.attT<0){GRP.attT=Lv.att*rnd(0.7,1.3);const cand=pack.filter(b=>b.dist>me-15);grpAttack(cand[Math.floor(Math.random()*cand.length)]);}
    if(SPRINT_PTS.length&&S.odo>300){const md=((me%L)+L)%L;let nx=null,dd=1e9;for(const sp of SPRINT_PTS){const x=((sp.d-md)%L+L)%L;if(x<dd){dd=x;nx=sp;}}
      const Sp=GRP.spr;
      if(Sp.p&&nx!==Sp.p&&Sp.dd<80){/* Linie überquert: Wertung */const line=me-((md-Sp.p.d)%L+L)%L,rs=pack.map(b=>({n:b.name,t:(line-b.dist)/Math.max(b.v,1)}));rs.push({n:'Du',t:(line-me)/Math.max(S.v,1),me:true});
        rs.sort((a,b)=>a.t-b.t);const k=rs.findIndex(x=>x.me),near=rs[k].t-rs[0].t<15,pl=Sp.p.n==='Sprintwertung'?'Sprintwertung':'Ortsschild '+Sp.p.n;
        if(k===0){const d2=rs[1]?rs[1].t-rs[0].t:9;grpMsg('🏁 '+pl+': Sieg! 🎉'+(rs[1]&&d2<5?' '+rs[1].n+' +'+d2.toFixed(1).replace('.',',')+' s':''),true);award('osprint');}
        else if(near)grpMsg('🏁 '+pl+': Platz '+(k+1)+' – '+rs[0].n+' gewinnt ('+(rs[k].t-rs[0].t).toFixed(1).replace('.',',')+' s vor dir)',true);
        for(const b of pack)b.spr=0;}
      if(nx!==Sp.p){Sp.p=nx;Sp.ann=false;}Sp.dd=dd;
      if(dd<450&&!Sp.ann&&dd>60){Sp.ann=true;grpMsg('🏁 '+(nx.n==='Sprintwertung'?'Sprintwertung':'Ortsschild-Sprint '+nx.n)+' in '+Math.round(dd/50)*50+' m!',true);
        pack.slice().sort((a,b)=>b.str*Math.random()-a.str*Math.random()).slice(0,Lv.spr).forEach(b=>b.spr=me+dd);}}}
  // Ausreißer jagen
  if(mode==='jagd'){const brk=gb.filter(b=>b.brk);
    if(brk.length){const lead=Math.max(...brk.map(b=>b.dist));
      if(me>=lead-4||(hasPack&&first>=lead-4)){for(const b of brk){b.brk=false;b.att=0;}if(me>=lead-4){grpMsg('🎯 Ausreißer gestellt! Stark gefahren',true);award('jagd');}else grpMsg('Die Gruppe hat die Ausreißer gestellt',true);GRP.caught=S.odo;}
      else{const gs=(lead-me)/Math.max(S.v,vG,3);GRP.hud={t:'AUSREISSER',v:'+'+fmtT(gs),s:GRP.brkN+' · '+fmtK((lead-me)/1000,2)+' km'};}}
    else{if(S.odo-GRP.caught>3000&&!start)grpBreakaway(0,true);GRP.hud={t:'AUSREISSER',v:'gestellt ✓',s:'die nächste Attacke kommt …'};}}
  if(mode==='kreisel'&&hasPack)grpKreisel(dt,pack,vP,vG,Pg,start);
  else if(hasPack){
    // zweireihig am Hinterrad des Vordermanns; du fährst in der Mitte. Langsameren (auch dir) wird ausgewichen.
    const anyAway=pack.some(b=>b.away),order=pack.filter(b=>!b.away).map(b=>({b,d:b.dist,v:b.v,lane:b.lane}));order.push({P:true,d:me,v:S.v,lane:S.plat});
    const inPk=b=>!b.away&&!(b.att>0)&&!b.spr&&b.dist>=last-1&&b.dist<=first+1;
    if(!start&&S.elapsed-GRP.t0>30){const fb=pack.filter(inPk).sort((a,b)=>b.dist-a.dist)[0],pFront=me>=first-0.5&&behind<8;
      // ab und zu lässt sich der Vorderste außen zurückfallen
      GRP.rotT-=dt;if(GRP.rotT<0){GRP.rotT=rnd(45,90);if(fb&&!pFront&&order.length>3)fb.rest=1;}
      // du fährst schon lange vorne (ohne davonzufahren)? Dann kommt jemand nach vorne
      GRP.pFrontT=pFront&&S.v<vMe*1.08?GRP.pFrontT+dt:0;
      if(GRP.pFrontT>40){GRP.pFrontT=0;const nb=pack.filter(b=>inPk(b)&&b.dist<me&&b.dist>me-8).sort((a,b)=>b.dist-a.dist)[0];if(nb){nb.take=15;grpMsg('🔄 '+nb.name+' geht nach vorne – setz dich in den Windschatten');}}}
    for(const b of pack)b.free=mode==='gemeinsam'&&!GRP.waiting&&behind<5&&gradeAt(b.dist)>0.04&&b.climb*b.str>1.04&&b.dist-last<35;
    const tailOf=b=>{let m=behind<8?me:1e9;for(const o of pack)if(o!==b&&inPk(o)&&!o.rest)m=Math.min(m,o.dist);return m;};
    for(const b of pack){b.latT=b.lane;if(b.away)continue;const g=gradeAt(b.dist);let ref=null,tgt=1e9;
      if(b.rest){b.latT=2.6;b._vT=vP*0.88;if(b.dist<tailOf(b)-2)b.rest=0;continue;} // außen zurückfallen lassen, hinten wieder einreihen
      if(b.take>0){b.take-=dt;b._vT=Math.max(vP,S.v+0.8);if(b.dist>me+3)b.take=0;continue;} // geht an dir vorbei nach vorne
      for(const o of order){if(o.b===b||o.d<=b.dist)continue;if(o.P&&S.v<vP*0.94)continue;if(o.b&&(o.b.rest||o.b.free))continue;const tg=o.d-(Math.abs(o.lane-b.lane)<0.6?1.9:0.8);if(tg<tgt){tgt=tg;ref=o;}}
      const freeClimb=b.free;
      if(!ref||freeClimb){let v=vP;
        if(freeClimb)v=vG*1.06;
        else if(mode==='gemeinsam'){let nb=1e9;for(const o of order)if(o.b!==b&&o.d<b.dist)nb=Math.min(nb,b.dist-o.d);if(nb>6&&nb<1e8&&g<0.02)v=vP*0.85;} // vorne raus? oben/auf der Ebene kurz warten
        else if(anyAway)v=vP*1.04; // Rennen: die Spitze der Gruppe jagt den Ausreißer
        b._vT=v;}
      else b._vT=ref.v+clamp((tgt-b.dist)*0.5,-1.6,1.3);}
    // Platz in der Gruppe
    const rank=order.filter(o=>o.d>me).length+1;
    if(!GRP.hud)GRP.hud=mode==='rennen'?(()=>{const aw=pack.find(b=>b.away);if(aw)return {t:'RENNEN · '+Lv.n,v:aw.name+' vorne',s:'+'+fmtT((aw.dist-me)/Math.max(S.v,3))+' – hinterher?'};
        const Sp=GRP.spr;if(Sp.p&&Sp.dd<2000)return {t:'RENNEN · '+Lv.n,v:'Platz '+rank+'/'+order.length,s:'🏁 '+(Sp.p.n==='Sprintwertung'?'Sprint':Sp.p.n)+' in '+fmtK(Sp.dd/1000,1)+' km'};
        const rv=pack.find(b=>b.rival);return {t:'RENNEN · '+Lv.n,v:'Platz '+rank+'/'+order.length,s:rv?'Rivale '+rv.name+' '+(rv.dist>=me?'+':'−')+Math.round(Math.abs(rv.dist-me))+' m':''};})():
      {t:'GRUPPE · '+Lv.n,v:'Platz '+rank+'/'+order.length,s:GRP.waiting?'wartet auf dich':behind>3?'Lücke '+Math.round(behind)+' m':''};}
  for(const b of BOTS){if(!b.active)continue;const g=gradeAt(b.dist),gap=b.dist-me;let P;
    if(b.role==='group'){let vT=b._vT===undefined?vP:b._vT,mult=b.kre?(g>0.035?1.6:2.0):g>0.035?(waits?1.12:1.18):1.5;b.kre=0;
      if(b.att>0){b.att-=dt;vT=vG*(1+Lv.boost);mult=1.75;if(b.att<=0&&b.brk)b.att=0;}
      else if(b.away){vT=gap>300?vG*0.95:vG*1.02;if(hasPack&&first>b.dist-8||me>b.dist-6){b.away=false;grpMsg('👥 '+b.name+' ist gestellt – alles wieder zusammen');}}
      if(b.brk&&b.att<=0)vT=(b.dist-me>3000?0.9:1)*speedFor(Pg*1.06,g,Mp,0.86);
      if(b.spr&&b.spr-b.dist<230&&b.spr-b.dist>-5){vT=Math.max(vT,vG*1.35,S.v+0.6);mult=2.4;}
      if(start)vT=0;b._vT=undefined;
      const M=b.mass+PHYS.bike,dr=draftFactor(b.dist,b);
      P=Math.max(0,(roadForce(vT,g,M,dr)+1.2)*Math.max(vT,1)+M*(vT-b.v)/2*Math.max(vT,1.5));
      P=Math.min(P,wkgG*b.mass*b.str*(g>0.03?b.climb:1)*mult+20);
      if(P<1&&b.v>vT+0.8)b.v=Math.max(vT,b.v-1.2*dt);} // bergab: aufrichten statt davonrollen
    else{let w=Math.max(S.p30/S.mass,1.8)*b.str;if(g>0.03)w*=1.08*b.climb;
      b.fat=clamp(b.fat+dt*(g>0.04?1:-0.6)/900,0,0.15);w*=1-b.fat*(b.climb<1?1.6:0.6);
      w*=1+0.05*Math.sin(t*0.07+b.seed)+0.03*Math.sin(t*0.37+b.seed*2);if(g<-0.035&&b.v>11)w=0;else if(g<-0.02)w*=0.4;
      P=clamp(w*b.mass,0,b.mass*8);}
    b.P+=(P-b.P)*Math.min(1,dt*1.5);b.wkg=b.P/b.mass;
    b.v=advance(b.v,b.P,g,b.mass+PHYS.bike,draftFactor(b.dist,b),dt);
    if(curves)b.v=Math.min(b.v,Math.max(Math.min(curveLimit(b.dist),VCOMF),b.v-CURVE_DEC*1.4*dt));
    b.dist+=b.v*dt;b.wheel+=b.v/0.335*dt;b.phase+=(b.P>30?b.cad/60:0)*Math.PI*2*dt;
    if(b.role!=='group'){if(Math.random()<dt*0.1)b.latT=rnd(-0.9,2.6);
      const bg=b.dist-me,inCam=bg<1&&bg>-14&&Math.abs(b.latT-0.8)<1.7;if(inCam)b.latT=b.latT>=0.8?2.6:-0.9;} // nicht in die Kamera-Spur
    b.lat+=(b.latT-b.lat)*Math.min(1,dt*(b.role==='group'?1.1:0.3));
    // weit weg? außer Sicht neu einsetzen
    const gp=b.dist-me;
    if(b.role==='group'){if(!b.brk&&!b.away&&Math.abs(gp)>700){b.dist=me-rnd(60,100);b.v=Math.max(S.v,3);b._sg=undefined;}
      else if(b.away&&(gp>1500||gp<-400)){b.away=false;b.dist=me-rnd(60,100);}}
    else if(b.role==='slow'){if(gp<-250||gp>1200){b.dist=me+rnd(350,600);b.v=Math.max(S.v*0.75,4);b._sg=undefined;}}
    else if(gp>350||gp<-800){b.dist=me-rnd(200,330);b.v=Math.max(S.v*1.1,7);b._sg=undefined;}}}
function updateGroupHud(){const h=S.botMode!=='off'&&S.botMode!=='solo'&&S.started?GRP.hud:null,e=$('grpBox');if(!e)return;e.classList.toggle('hidden',!h);
  if(h){$('grpT').textContent=h.t;$('grpV').textContent=h.v;$('grpS').textContent=h.s||'';}}
// Gegenverkehr: Radfahrer auf der linken Straßenhälfte, die dir entgegenkommen
const ONC={list:[]};
function initOncoming(){ONC.list=[];const n=S.quality==='low'?3:5,cols=[0x2bb673,0xd63aa8,0xf2c230,0x18b5c9,0xe04848,0x7a4fd6];
  const frames=[0x222222,0xe8e8e8,0x9a1e1e,0x2a4a8a,0x3a6a3a,0xd8a020,0x6a6a70];for(let k=0;k<n;k++){const o={obj:makeRider(cols[k%cols.length],null,frames[(k*3+1)%frames.length],{pattern:k%4,deep:k%3===1}),d:0,v:0,base:7,lat:-3,phase:Math.random()*6,wheel:0};ONC.list.push(o);respawnOnc(o,k);}}
function respawnOnc(o,k){o.d=S.dist+rnd(250,750)+(k||0)*130;o.base=rnd(6.5,9.5);o.v=o.base;o.lat=rnd(-3.4,-2.6);o._sg=undefined;}
function stepOncoming(dt){const on=S.life&&S.started;
  for(const o of ONC.list){if(!on){o.obj.visible=false;continue;}
    const gOpp=-gradeAt(o.d),vT=o.base*clamp(1-6*gOpp,0.45,1.6);o.v+=(vT-o.v)*Math.min(1,dt*0.5);o.d-=o.v*dt;
    o.phase+=(gOpp<-0.03&&o.v>9?0:1.45)*Math.PI*2*dt;o.wheel+=o.v/0.335*dt;
    if(o.d<S.dist-60||o.d>S.dist+1500)respawnOnc(o);
    placeRider(o.obj,o.d,o.lat,o.v,-1);const d2=o.obj.position.distanceToSquared(camera.position);
    o.obj.visible=d2<320*320;if(d2<200*200)animRider(o.obj,o.phase,o.wheel,{v:o.v,w:2,g:-gradeAt(o.d)});}}

/* ================= Physik ================= */
// Windschatten: weniger Luftwiderstand hinter einem Vordermann – dicht dran (bis 1,5 m) 30 %, bis 8 m auslaufend auf 8 %;
// fährt mehr als einer knapp vor dir (Gruppe), kommen 5 % dazu. Ergebnis = Faktor auf den Luftwiderstand.
function draftGain(g){return g<0.5||g>8?0:g<1.5?0.30:0.30-(g-1.5)*0.034;}
function draftFactor(d,self){let best=0,n=0;const sl=self===player?S.plat:self&&self.lat!==undefined?self.lat:0.8;
  // seitlich versetzt gibt es weniger Windschatten (bis 1 m voll, ab 1,7 m keiner)
  const add=(o,ol)=>{let s=draftGain(o-d);if(s>0){s*=clamp((1.7-Math.abs((ol===undefined?0.8:ol)-sl))/0.7,0,1);if(s>0.02){n++;if(s>best)best=s;}}};
  if(self!==player)add(S.dist,S.plat);
  for(const b of BOTS)if(b!==self&&b.active)add(b.dist,b.lat);
  if(self===player&&NET.state==='on')for(const p of NET.peers.values())if(p.obj)add(p.disp,p.lat);
  return 1-Math.min(0.38,best+(n>1?0.05:0));}
function roadForce(v,grade,mass,draft){const th=Math.atan(grade);
  return mass*PHYS.g*(Math.sin(th)+PHYS.crr*Math.cos(th))+0.5*PHYS.rho*PHYS.cda*draft*v*v;}
function advance(v,P,grade,mass,draft,dt){
  // Lager-/Nabenreibung und bei Schritttempo zusätzliches Abbremsen (man hält irgendwann an)
  let F=roadForce(v,grade,mass,draft)+1.2;if(P<5&&v<2.2&&grade<0.01)F+=(2.2-v)*6;
  // Im sanften Modus wirkt das Rad beim Treten träger (mehr Schwung, Wellen rollt man durch) – beim Ausrollen nicht,
  // und beim Anfahren erst ab etwa 10 km/h, sonst kommt man kaum vom Fleck
  const inertia=(mass+1.5)*(P>20?1+0.8*S.smooth*sat((v-2.5)/4):1);
  // Antriebskraft P/v, bei kleinem Tempo begrenzt; am steilen Berg tiefer (sonst bleibt man ab ~12 % bei 150 W ganz stehen)
  const a=(P/Math.max(v,grade>0.03?0.7:1.5)-F)/inertia;return Math.max(0,v+a*dt);}
function stepPhysics(dt){
  const now=performance.now();
  if(T.dev&&now-T.lastData>3000){S.power=0;S.cadence=0;}
  const r=roadAt(S.dist),mass=S.mass+PHYS.bike;
  if(S.sim){const tw=ergActive()?targetWatts():null;S.power=tw!==null?tw+Math.sin(now/700)*4:S.simPower;S.cadence=S.power>0?(tw!==null?88:clamp(S.v/(GEARS[S.gear]*PHYS.circ)*60,0,130)):0;}
  stepWorkout(dt);
  {const tg=GEARS[S.gear],tau=(SHIFT_FEEL[S.shiftFeel]||SHIFT_FEEL.soft).tau;if(!S.gr)S.gr=tg;
    if(Math.abs(S.gr/tg-1)>0.002){S.gr=Math.exp(Math.log(S.gr)+(Math.log(tg)-Math.log(S.gr))*(1-Math.exp(-dt/Math.max(0.01,tau))));if(now-(T.rampSend||0)>250){T.rampSend=now;sendResistance(false);}}else S.gr=tg;}
  updatePedaling(dt);const Peff=T.pedaling?S.power:0;
  if(T.startSoft>0){const vw=wheelSpeed();if(!T.pedaling||vw===null||vw<=S.v*1.05+0.3||now-T.startT>12000)T.startSoft=Math.max(0,T.startSoft-dt/1.5);}
  if(NET.hold){S.v=0;S.dist=0;S.legPhase+=S.cadence/60*Math.PI*2*dt;return;}
  {const f=FEELS[S.feel]||FEELS.real;if(f.alt)PHYS.rho=1.225*Math.exp(-((IS_ULM?UY0:0)+r.h)/8400);
    S.v=advance(S.v,Peff,gradeAt(S.dist),mass,draftFactor(S.dist,player),dt);
    // Realistisch: vor engen Kurven bremst man – vor allem bergab (draußen fährt man Abfahrten nie voll laufen)
    if(f.curves){const vc=curveLimit(S.dist),vl=Math.min(vc,VCOMF);if(S.v>vl+0.3){S.v=Math.max(vl,S.v-CURVE_DEC*1.4*dt);S.brakeT=now;
      if(vc<VCOMF&&now-(S.brakeMsg||0)>20000&&S.v>9){S.brakeMsg=now;toast('🛑 Kurve – du bremst auf '+Math.round(vl*3.6)+' km/h');}}}}
  recStep(dt);const prevD=S.dist;S.dist+=S.v*NET.rf*dt;S.odo+=S.v*NET.rf*dt;if(Math.abs(NET.rf-1)>0.03){if(KOM.act)KOM.act.rb=true;if(LAP.act)LAP.act.rb=true;}if(S.v>0.2)S.elapsed+=dt;S.wheel+=S.v/0.335*dt;stepKom(prevD,S.dist,S.v>0.2?dt:0);stepLap(S.dist,S.v>0.2?dt:0);stepBadges(dt);
  const h=roadAt(S.dist).h;if(S.lastH!==null&&h>S.lastH)S.climb+=h-S.lastH;S.lastH=h;
  S.legPhase+=S.cadence/60*Math.PI*2*dt;
  const t=performance.now()/1000;
  // ~30-s-Mittel deiner Leistung (steigt schneller als es fällt): danach richten sich die Mitfahrer
  {const p=T.pedaling?S.power:0;S.p30+=(p-S.p30)*Math.min(1,dt/(p>S.p30?8:25));}
  stepBots(dt);
}
function trainerGradeCmd(){
  const r={grade:gradeAt(S.dist)},mass=S.mass+PHYS.bike;
  // Normale Kassette: echte Steigung, der Trainer rechnet Gang und Tempo selbst (Windschatten senkt den Luftwiderstand)
  if(!S.vshift)return {grade:clamp(gradeAt(S.dist)*S.diff,-0.10,0.20),crr:PHYS.crr,cw:0.51*draftFactor(S.dist,player)};
  const v=Math.max(S.v,0.5),k=curRatio()/trainerRatio(),SF=SHIFT_FEEL[S.shiftFeel]||SHIFT_FEEL.soft;
  // Straßenkraft beim aktuellen Tempo (Steigung, Rollwiderstand, Luftwiderstand mit Windschatten)
  // Trainer-Schwierigkeit wirkt (wie bei anderen Trainings-Apps) nur auf den Steigungsanteil, nicht auf Roll- und Luftwiderstand
  const th=Math.atan(r.grade),grav=mass*PHYS.g*Math.sin(th);
  let F=roadForce(v,r.grade,mass,draftFactor(S.dist,player))-grav+grav*S.diff;
  // Kopplung Beine ↔ Rad: dreht das virtuelle Hinterrad langsamer als das Rad rollt, läuft man im Freilauf
  // (kaum Widerstand, man tritt ins Leere → hochschalten). Dreht es schneller, muss man das Rad beschleunigen.
  const vw=wheelSpeed();
  if(!T.pedaling)F=FMIN;
  // Hinterrad dreht schneller als das Rad rollt (nach dem Hochschalten oder beim Anfahren): sanft nachziehen statt hart bremsen
  else if(vw!==null&&!(vw>v&&performance.now()-(S.brakeT||-1e9)<1200)){const full=COUPLE*mass*(vw-v);
    if(vw>v){const w=clamp(1-(performance.now()-(S.upT||-1e9))/1800,0,1),ws=T.startSoft||0;
      let add=w*Math.min(SF.up*mass*(vw-v),mass*SF.cap)+(1-w)*Math.min(full,mass*2.0);
      // Anfahren: Der Avatar steht noch, die Schwungmasse dreht schon – höchstens ca. 4–5 % extra, bis beide gleich schnell sind
      if(ws>0)add=ws*Math.min(0.3*mass*(vw-v),mass*0.45)+(1-ws)*add;
      F+=add;}
    else F+=full;}
  F=Math.max(F,FMIN);
  return {grade:clamp(F*k/(mass*PHYS.g)-0.004,-0.10,0.20),crr:0.004,cw:0};
}
const COUPLE=1/1.0,FMIN=4;
// Schaltgefühl: Übergangszeit der Übersetzung (s), Nachzieh-Steifigkeit (1/s) und Obergrenze (×Masse in N)
const SHIFT_FEEL={soft:{tau:0.45,up:0.30,cap:0.45},normal:{tau:0.25,up:0.55,cap:0.9},direct:{tau:0.05,up:1.0,cap:2.0}}; // Kopplungssteifigkeit (1/s) und minimale Bremskraft (N)
// Tritt-Erkennung: Nach dem Aufhören dreht die Schwungmasse des Trainers weiter. Wird sie gebremst, meldet der Trainer
// „Scheinleistung“, die den Avatar ewig weiterrollen ließe. Erkannt wird das an Kadenz 0 oder an einer abbremsenden Schwungmasse.
// Trainer meldet Raddrehzahl (Tempo) und Trittfrequenz → daraus ergibt sich der tatsächlich aufgelegte Gang.
// Gemessen wird nur einmal: bei gleichmäßigem Treten unter Last (kein Freilauf, nicht direkt nach dem Schalten),
// dann auf ganze Zähne gerundet und gespeichert. Danach bleibt der Wert fest, bis man ihn im Menü löscht.
const TG={samples:[],last:0,prevC:0,done:false,warned:false};
function trainerRatio(){return S.trMeas&&S.trMeas>1&&S.trMeas<5?S.trMeas:S.chain/S.cog;}
// nächster echter Gang (Kettenblatt × Ritzel) zu einer gemessenen Übersetzung, bevorzugt mit dem eingetragenen Kettenblatt
function snapGear(m){let best=null;const rings=[...new Set([S.chain,...bikeSetup().rings])];
  for(const r of rings)for(let c=10;c<=36;c++){const e=Math.abs(Math.log(r/c/m))+(r===S.chain?0:0.008);if(!best||e<best.e)best={ring:r,cog:c,ratio:r/c,e};}
  return best&&best.e<0.025?best:null;}
function measureTrainerGear(now){
  if(TG.done||S.sim||!S.vshift||!T.dev||T.speed===null||now-T.speedAt>1500||!T.pedaling||now-TG.last<500)return;TG.last=now;
  const c=S.cadence,steady=c>=60&&c<=115&&S.power>=80&&Math.abs(T.acc)<0.15&&Math.abs(c/(TG.prevC||c)-1)<0.06&&now-(S.shiftT||-1e9)>4000;TG.prevC=c;
  if(!steady)return;
  const r=T.speed/(c/60*2.096); // Wahoo rechnet intern mit 2096 mm Radumfang
  if(r<1||r>5)return;TG.samples.push(r);if(TG.samples.length>60)TG.samples.shift();
  if(TG.samples.length<40)return;const sorted=TG.samples.slice().sort((a,b)=>a-b),m=sorted[sorted.length>>1],spread=sorted[Math.floor(sorted.length*0.9)]/sorted[Math.floor(sorted.length*0.1)];
  if(spread>1.04)return; // Werte noch zu unruhig
  const g=snapGear(m);TG.samples=[];if(!g)return; // passt zu keinem echten Gang → lieber nichts übernehmen
  TG.done=true;const name=g.ring+'×'+g.cog;
  if(!S.trMeas){const old=trainerRatio();S.trMeas=g.ratio;S.trGear=name;saveSettings();
    if(Math.abs(g.ratio/old-1)>0.01)toast(`Trainer-Gang gemessen: ${g.ring} × ${g.cog} statt ${S.chain} × ${S.cog} – wird ab jetzt fest verwendet`);}
  else if(Math.abs(g.ratio/S.trMeas-1)>0.01&&!TG.warned){TG.warned=true;
    status(`Hinweis: Am Trainer liegt offenbar ${g.ring} × ${g.cog} auf, gespeichert ist ${S.trGear}. Falls du umgebaut hast: Menü → 🚲 Rad & Gänge → „Neu messen“.`);}
  showTrainerGear();}
function showTrainerGear(){const el=$('vTrainGear');if(!el)return;
  if(!S.trMeas){el.textContent='Wird einmal beim Fahren mit Trainer gemessen (gleichmäßig treten, ab 80 W) und dann fest gespeichert.';return;}
  el.innerHTML=`Gemessen: <b>${S.trGear.replace('×',' × ')}</b> (Übersetzung ${S.trMeas.toFixed(2)}) – fest gespeichert. <button id="bTgReset" style="padding:0 8px;font-size:12px">Neu messen</button>`;
  $('bTgReset').onclick=()=>{S.trMeas=0;S.trGear='';TG.samples=[];TG.done=false;TG.warned=false;saveSettings();showTrainerGear();};}
function updatePedaling(dt){measureTrainerGear(performance.now());
  if(!T.dev||S.sim){T.pedaling=true;return;}
  const now=performance.now();let coasting;
  if(T.hasCad&&now-T.cadAt<2500){coasting=S.cadence<18;
    // Anfahren: Der Trainer meldet die Kadenz erst nach ein paar Kurbelumdrehungen. Leistung bei beschleunigender
    // Schwungmasse heißt auch ohne Kadenz „tritt“ (beim Ausrollen bremst die Schwungmasse immer ab).
    if(coasting&&S.power>40&&(T.pedaling?now-T.startT<4000:T.acc>0.08))coasting=false;}
  else{ // ohne Kadenz: Schwungmasse bremst gleichmäßig ab oder die Leistung bricht gegenüber den letzten Sekunden ein
    T.pAvg=(T.pAvg===undefined?S.power:T.pAvg*(1-dt/3)+S.power*(dt/3));
    coasting=S.power<12||(T.pedaling?(T.pAvg>40&&S.power<T.pAvg*0.45&&T.acc<-0.03):T.acc<-0.02);
    if(!T.pedaling&&!coasting)T.pAvg=S.power;}
  T.coastT=coasting?T.coastT+dt:0;
  if(T.pedaling&&T.coastT>(T.hasCad?0.4:0.9))T.pedaling=false;
  else if(!T.pedaling&&!coasting&&S.power>25&&((T.hasCad&&now-T.cadAt<2500)||T.acc>-0.02)){T.pedaling=true;T.startT=now;
    if(S.v<4)T.startSoft=1;}} // aus dem Stand: weich anfahren (s. trainerGradeCmd)
// Geschwindigkeit des virtuellen Hinterrads (m/s) im gewählten Gang, gemessen am Trainer
function curRatio(){return S.gr||GEARS[S.gear];}
function wheelSpeed(){const now=performance.now();
  if(T.speed!==null&&now-T.speedAt<2500)return T.speed*curRatio()/trainerRatio();
  if(T.dev&&S.cadence>0&&now-T.lastData<2500)return S.cadence/60*curRatio()*PHYS.circ;
  return null;}

/* ================= ERG-Modus & Workouts ================= */
// Segmente: [Dauer s, Start % FTP, End % FTP (Rampe), Beschriftung, frei?]  · absolute Watt: {w0,w1}
const WORKOUTS=[
 {id:'rec',name:'Regeneration',cat:'Locker',desc:'30 min ganz locker in Zone 1–2. Für den Tag nach harten Einheiten.',
  segs:[[300,.40,.55,'Einrollen'],[1200,.55,.55,'Locker kurbeln'],[300,.55,.40,'Ausrollen']]},
 {id:'base',name:'Grundlage 60',cat:'Ausdauer',desc:'60 min Grundlagenausdauer (Zone 2, 65–72 % FTP) mit kurzen Trittfrequenz-Wechseln.',
  segs:[[600,.45,.65,'Einrollen'],[900,.68,.68,'Zone 2'],[120,.72,.72,'Etwas zügiger'],[900,.68,.68,'Zone 2'],[120,.72,.72,'Etwas zügiger'],[600,.66,.66,'Zone 2'],[360,.60,.45,'Ausrollen']]},
 {id:'ss',name:'Sweet Spot 3×10',cat:'Schwelle',desc:'3 × 10 min bei 88–93 % FTP mit je 5 min Pause. Der Klassiker für mehr FTP mit wenig Ermüdung.',
  segs:[[600,.45,.70,'Einrollen'],[600,.90,.90,'Sweet Spot 1/3'],[300,.55,.55,'Pause'],[600,.90,.90,'Sweet Spot 2/3'],[300,.55,.55,'Pause'],[600,.91,.91,'Sweet Spot 3/3'],[600,.55,.40,'Ausrollen']]},
 {id:'thr',name:'Schwelle 2×20',cat:'Schwelle',desc:'2 × 20 min an der Schwelle (95–100 % FTP), 5 min Pause dazwischen.',
  segs:[[600,.45,.72,'Einrollen'],[60,1.0,1.0,'Öffner'],[240,.55,.55,'Locker'],[1200,.96,.96,'Schwelle 1/2'],[300,.55,.55,'Pause'],[1200,.97,.97,'Schwelle 2/2'],[600,.55,.40,'Ausrollen']]},
 {id:'ou',name:'Over-Unders 3×9',cat:'Schwelle',desc:'3 Blöcke à 9 min: abwechselnd 2 min bei 95 % und 1 min bei 108 %. Trainiert Laktatabbau unter Last.',
  segs:(()=>{const a=[[600,.45,.72,'Einrollen']];for(let b=1;b<=3;b++){for(let k=0;k<3;k++){a.push([120,.95,.95,`Block ${b}: unter`]);a.push([60,1.08,1.08,`Block ${b}: über`]);}a.push([300,.55,.55,'Pause']);}a.push([480,.55,.40,'Ausrollen']);return a;})()},
 {id:'vo2',name:'VO2max 5×3',cat:'Intervalle',desc:'5 × 3 min bei 115–120 % FTP, 3 min Pause. Hebt die maximale Sauerstoffaufnahme.',
  segs:(()=>{const a=[[600,.45,.72,'Einrollen'],[60,1.0,1.0,'Öffner'],[180,.55,.55,'Locker']];for(let i=1;i<=5;i++){a.push([180,1.18,1.18,`VO2max ${i}/5`]);a.push([180,.50,.50,'Pause']);}a.push([600,.55,.40,'Ausrollen']);return a;})()},
 {id:'4020',name:'40/20-Intervalle',cat:'Intervalle',desc:'3 Sätze à 8 × (40 s bei 120 % / 20 s bei 50 %), 5 min Pause zwischen den Sätzen.',
  segs:(()=>{const a=[[600,.45,.72,'Einrollen']];for(let st=1;st<=3;st++){for(let i=1;i<=8;i++){a.push([40,1.20,1.20,`Satz ${st} · ${i}/8 hart`]);a.push([20,.50,.50,'Kurz locker']);}a.push([300,.50,.50,'Satzpause']);}a.push([300,.50,.40,'Ausrollen']);return a;})()},
 {id:'pyr',name:'Pyramide',cat:'Intervalle',desc:'1–2–3–4–3–2–1 min bei 110 % FTP, jeweils gleich lange Pause.',
  segs:(()=>{const a=[[600,.45,.72,'Einrollen']];for(const m of [1,2,3,4,3,2,1]){a.push([m*60,1.10,1.10,`${m} min hart`]);a.push([m*60,.50,.50,'Pause']);}a.push([480,.55,.40,'Ausrollen']);return a;})()},
 {id:'tabata',name:'Tabata',cat:'Intervalle',desc:'2 × 8 × (20 s sehr hart / 10 s Pause). Kurz und brutal.',
  segs:(()=>{const a=[[600,.45,.70,'Einrollen'],[180,.55,.55,'Locker']];for(let st=1;st<=2;st++){for(let i=1;i<=8;i++){a.push([20,1.70,1.70,`Satz ${st} · ${i}/8`]);a.push([10,.40,.40,'Pause']);}a.push([300,.50,.50,'Satzpause']);}a.push([300,.50,.40,'Ausrollen']);return a;})()},
 {id:'sprint',name:'Sprints 6×15 s',cat:'Kraft',desc:'6 freie Sprints à 15 s ohne ERG (volle Kraft), 4:45 min Erholung.',
  segs:(()=>{const a=[[600,.45,.70,'Einrollen']];for(let i=1;i<=6;i++){a.push([15,2.0,2.0,`Sprint ${i}/6 – alles!`,1]);a.push([285,.50,.50,'Erholen']);}a.push([300,.50,.40,'Ausrollen']);return a;})()},
 {id:'ftp20',name:'FTP-Test 20 min',cat:'Test',desc:'Klassischer 20-min-Test: Einrollen mit Öffnern, 5 min hart, dann 20 min so viel wie möglich (frei, ohne ERG). FTP = 95 % des 20-min-Schnitts.',
  segs:[[600,.45,.70,'Einrollen'],[60,1.05,1.05,'Öffner'],[60,.55,.55,'Locker'],[60,1.05,1.05,'Öffner'],[180,.55,.55,'Locker'],[300,1.05,1.05,'5 min hart',1],[600,.50,.50,'Erholen'],[1200,1.0,1.0,'20 min – gleichmäßig maximal',1,'test20'],[600,.50,.40,'Ausrollen']]},
 {id:'ramp',name:'Rampentest',cat:'Test',desc:'Start bei 100 W, jede Minute +20 W bis zur Erschöpfung. FTP ≈ 75 % der besten 1-min-Leistung.',
  segs:(()=>{const a=[[300,{w:90},{w:100},'Einrollen']];for(let i=0;i<30;i++)a.push([60,{w:100+20*i},{w:100+20*i},`Stufe ${i+1}: ${100+20*i} W`,0,'ramp']);a.push([300,{w:100},{w:70},'Ausrollen']);return a;})()},
];
const W={active:false,wo:null,idx:0,t:0,total:0,bias:1,ergOn:true,done:false,acc:{},max1:0,win:[],lowT:0};
function segWatts(seg,frac){const a=seg[1],b=seg[2];
  const v0=typeof a==='object'?a.w:a*S.ftp,v1=typeof b==='object'?b.w:b*S.ftp;return v0+(v1-v0)*frac;}
function woDuration(wo){return wo.segs.reduce((s,x)=>s+x[0],0);}
function ergActive(){if(W.active&&!W.done){const sg=W.wo.segs[W.idx];return W.ergOn&&!sg[4];}return S.erg;}
function targetWatts(){
  if(W.active&&!W.done){const sg=W.wo.segs[W.idx];return Math.round(segWatts(sg,clamp(W.t/sg[0],0,1))*(typeof sg[1]==='object'?1:W.bias));}
  return S.erg?S.ergW:null;}
function startWorkout(id){const wo=WORKOUTS.find(w=>w.id===id);if(!wo)return;
  Object.assign(W,{active:true,wo,idx:0,t:0,total:0,real:0,bias:1,done:false,acc:{},max1:0,win:[],lowT:0});
  $('woBox').classList.remove('hidden');drawWorkout();sendResistance(true);}
// Abschnitt überspringen (z. B. Einrollen schon erledigt)
function skipWorkoutSeg(){if(!W.active||W.done)return;W.total+=W.wo.segs[W.idx][0]-W.t;W.t=0;W.idx++;
  if(W.idx>=W.wo.segs.length){finishWorkout();return;}sendResistance(true);updateWorkoutHud();toast('⏭ Weiter mit: '+W.wo.segs[W.idx][3]);}
function stopWorkout(){W.active=false;$('woBox').classList.add('hidden');sendResistance(true);}
function finishWorkout(reason){W.done=true;let msg=reason||'Workout geschafft! 🎉';
  if(!S.sim&&(W.real>=woDuration(W.wo)*0.8||W.wo.id==='ramp'&&W.real>=480)){badgeStore().wo++;badgeSave();badgeCheck(false);} // wirklich gefahren, nicht übersprungen
  if(W.acc.test20&&W.acc.test20.n>0){const avg=W.acc.test20.sum/W.acc.test20.n;msg=`20-min-Schnitt ${Math.round(avg)} W → neue FTP ≈ ${Math.round(avg*0.95)} W`;S.ftpSuggest=Math.round(avg*0.95);}
  if(W.wo.id==='ramp'&&W.max1>0){msg=`Beste 1-min-Leistung ${Math.round(W.max1)} W → FTP ≈ ${Math.round(W.max1*0.75)} W`;S.ftpSuggest=Math.round(W.max1*0.75);}
  $('woSeg').textContent='Fertig';$('woNext').innerHTML=msg+(S.ftpSuggest?` <button id="woApply">als FTP übernehmen</button>`:'');
  const b=$('woApply');if(b)b.onclick=()=>{S.ftp=S.ftpSuggest;$('iFtp').value=S.ftp;saveSettings();b.remove();};
  sendResistance(true);}
function stepWorkout(dt){
  if(!W.active||W.done)return;
  const sg=W.wo.segs[W.idx];W.t+=dt;W.total+=dt;W.real+=dt;
  if(sg[5]){const k=sg[5];W.acc[k]=W.acc[k]||{sum:0,n:0};W.acc[k].sum+=S.power*dt;W.acc[k].n+=dt;}
  W.win.push([W.total,S.power]);while(W.win.length&&W.total-W.win[0][0]>60)W.win.shift();
  if(W.total>60){const avg=W.win.reduce((a,b)=>a+b[1],0)/W.win.length;W.max1=Math.max(W.max1,avg);}
  // Rampentest: Ende, wenn die Leistung 10 s deutlich unter dem Ziel liegt
  if(sg[5]==='ramp'){const tw=targetWatts();if(S.power<tw*0.6&&!S.sim)W.lowT+=dt;else W.lowT=0;if(W.lowT>10){finishWorkout();return;}}
  if(W.t>=sg[0]){W.t-=sg[0];W.idx++;if(W.idx>=W.wo.segs.length){finishWorkout();return;}sendResistance(true);}}
function ergNudge(d){
  if(W.active&&!W.done){W.bias=clamp(W.bias+d*0.05,0.5,1.5);}
  else{S.ergW=clamp(S.ergW+d*10,50,1200);saveSettings();}
  updateErgUi();sendResistance(true);}
function updateErgUi(){
  const tw=targetWatts(),on=ergActive();
  $('ergBox').classList.toggle('on',on);$('ergState').textContent=on?'ERG':(W.active?'frei':'aus');
  $('ergW').textContent=tw!==null?tw:'–';
  $('ergSub').textContent=W.active&&!W.done?`Intensität ${Math.round(W.bias*100)} %`:(S.erg?'+/− ändert die Zielleistung':'Freies Fahren');}
function drawWorkoutOn(c,wo,done,idx){
  const dpr=Math.min(devicePixelRatio,2),w=c.clientWidth,h=c.clientHeight;if(!w)return;
  if(c.width!==w*dpr||c.height!==h*dpr){c.width=w*dpr;c.height=h*dpr;}
  const x=c.getContext('2d');x.setTransform(dpr,0,0,dpr,0,0);x.clearRect(0,0,w,h);
  const tot=woDuration(wo);let maxW=S.ftp*1.25;for(const sg of wo.segs)maxW=Math.max(maxW,segWatts(sg,0),segWatts(sg,1));
  let t0=0;const Y=v=>h-(v/maxW)*(h-4);
  wo.segs.forEach((sg,i)=>{const x0=t0/tot*w,x1=(t0+sg[0])/tot*w,w0=segWatts(sg,0),w1=segWatts(sg,1),pct=(w0+w1)/2/S.ftp;
    x.fillStyle=sg[4]?'#8a8fff':pct<0.6?'#7f8c9a':pct<0.76?'#2e86de':pct<0.9?'#20bf6b':pct<1.05?'#f7b731':pct<1.2?'#fa8231':'#eb3b5a';
    x.globalAlpha=i<idx?0.45:1;x.beginPath();x.moveTo(x0,h);x.lineTo(x0,Y(w0));x.lineTo(x1+0.5,Y(w1));x.lineTo(x1+0.5,h);x.closePath();x.fill();t0+=sg[0];});
  x.globalAlpha=1;
  if(done!==null){const px=done/tot*w;x.strokeStyle='#1e0f3a';x.lineWidth=2;x.beginPath();x.moveTo(px,0);x.lineTo(px,h);x.stroke();}
  x.strokeStyle='rgba(30,15,58,.55)';x.setLineDash([4,4]);x.beginPath();x.moveTo(0,Y(S.ftp));x.lineTo(w,Y(S.ftp));x.stroke();x.setLineDash([]);
  x.fillStyle='#1e0f3a';x.font='600 10px Fredoka,system-ui';x.fillText('FTP',3,Y(S.ftp)-3);}
function drawWorkout(){if(!W.active)return;
  const done=W.wo.segs.slice(0,W.idx).reduce((s,a)=>s+a[0],0)+W.t;drawWorkoutOn($('woChart'),W.wo,W.done?woDuration(W.wo):done,W.idx);}
function updateWorkoutHud(){
  if(!W.active)return;
  if(!W.done){const sg=W.wo.segs[W.idx],left=sg[0]-W.t,nx=W.wo.segs[W.idx+1];
    $('woName').textContent=W.wo.name;$('woSeg').textContent=sg[3];
    $('woLeft').textContent=fmtTime(Math.ceil(left));
    const tot=woDuration(W.wo),done=W.wo.segs.slice(0,W.idx).reduce((s,a)=>s+a[0],0)+W.t;
    $('woTotal').textContent='noch '+fmtTime(Math.ceil(tot-done));
    $('woNext').textContent=nx?`Danach: ${nx[3]} · ${fmtTime(nx[0])} · ${Math.round(segWatts(nx,0)*(typeof nx[1]==='object'?1:W.bias))} W`:'Gleich geschafft!';
    const tw=targetWatts(),dv=S.power-tw,pe=$('woPow');pe.textContent=S.hidePow?'Ziel '+tw+' W':Math.round(S.power)+' / '+tw+' W';
    pe.style.color=Math.abs(dv)<tw*0.06?'#36d07a':dv<0?'#ffcc33':'#ff7a1a';}
  drawWorkout();}

/* ================= Bergwertung (Zeitmessung am Berg) ================= */
const KOM={act:null,shownT:0,store:null};
function komStore(){if(!KOM.store){try{KOM.store=JSON.parse(localStorage.getItem('kalea_kom')||'{}');}catch(e){KOM.store={};}}return KOM.store;}
function komSave(){try{localStorage.setItem('kalea_kom',JSON.stringify(KOM.store));}catch(e){}}
// Bestzeit gilt nur, wenn der Anstieg noch gleich lang ist (Strecke geändert → neue Wertung)
function komSame(e,c){return !e.len||Math.abs(e.len-c.len)<60;}
function komPB(c){const e=komStore()[c.key];return e&&e.pb&&komSame(e,c)?e.pb:null;}
function stepKom(prev,cur,dt){
  const a=KOM.act;
  if(a){a.t+=dt;a.e+=S.power*(T.pedaling?1:0)*dt;if(S.hr){a.hr+=S.hr*dt;a.hrT+=dt;}
    const done=cur-a.d0;while(a.splits.length*50<=Math.min(done,a.c.len))a.splits.push(Math.round(a.t*10)/10);
    if(done>=a.c.len){const over=done-a.c.len,tEnd=a.t-dt*Math.min(1,over/Math.max(0.01,cur-prev));finishKom(a,tEnd);KOM.act=null;}
    else if(done<-5||a.t>3*3600)KOM.act=null;
    return;}
  for(const c of CLIMBS){const k=Math.floor((cur-c.start)/L),ds0=c.start+k*L;
    if(prev<ds0&&cur>=ds0){const frac=(cur-ds0)/Math.max(0.01,cur-prev);KOM.act={c,d0:ds0,t:dt*frac,e:0,hr:0,hrT:0,splits:[0]};break;}}}
function finishKom(a,t){
  const c=a.c,st=komStore(),e=st[c.key]||(st[c.key]={name:c.name,world:WORLD,len:c.len,gain:c.gain,hist:[]});
  if(!komSame(e,c)){e.pb=null;e.hist=[];e.len=c.len;e.gain=c.gain;}
  const res={t:Math.round(t*10)/10,p:Math.round(a.e/Math.max(1,a.t)),hr:a.hrT>10?Math.round(a.hr/a.hrT):0,kg:S.mass,date:Date.now(),sim:S.sim,route:ROUTE.name};
  if(a.rb)res.rb=true;const pb=e.pb,isPb=!a.rb&&(!pb||res.t<pb.t);e.name=c.name;e.len=c.len;e.gain=c.gain;e.hist.unshift(res);e.hist=e.hist.slice(0,20);
  if(isPb)e.pb={...res,splits:a.splits};komSave();if(isPb&&pb&&!S.sim)award('pb');REC.koms.push({name:c.name,t:res.t,p:res.p,len:c.len,pb:isPb});showKomBanner(c,res,pb,isPb);}
function fmtDelta(x){const s=Math.round(Math.abs(x));return (x<0?'−':'+')+Math.floor(s/60)+':'+String(s%60).padStart(2,'0');}
function showKomBanner(c,res,pb,isPb){
  const v=c.len/res.t*3.6,vam=c.gain/res.t*3600,b=$('komBanner');b.classList.remove('lap');
  b.innerHTML=`<div class="kb-t">BERGWERTUNG · ${c.name.toUpperCase()}</div><div class="kb-time">${fmtTime(res.t)}<small>${(res.t%1).toFixed(1).slice(1)}</small></div>
    <div class="kb-pb ${isPb?'new':''}">${res.rb?'🪢 mit Gummiband – zählt nicht als Bestzeit':isPb?(pb?'NEUE BESTZEIT! '+fmtDelta(res.t-pb.t):'ERSTE ZEIT – deine Bestzeit!'):'Bestzeit '+fmtTime(pb.t)+' · '+fmtDelta(res.t-pb.t)}</div>
    <div class="kb-row"><span><b>${res.p}</b> W</span><span><b>${(res.p/S.mass).toFixed(1)}</b> W/kg</span><span><b>${v.toFixed(1)}</b> km/h</span><span><b>${Math.round(vam)}</b> VAM</span>${res.hr?`<span><b>${res.hr}</b> bpm</span>`:''}</div>
    <div class="kb-s">${(c.len/1000).toFixed(2)} km · ${Math.round(c.gain)} hm · Ø ${(+c.avg).toFixed(1)} %</div>`;
  b.classList.remove('hidden');b.classList.remove('pop');void b.offsetWidth;b.classList.add('pop');KOM.shownT=performance.now();
  if(isPb)confetti();}
function updateKomHud(now){
  const box=$('komBox'),a=KOM.act;
  if(KOM.shownT&&now-KOM.shownT>11000){$('komBanner').classList.add('hidden');KOM.shownT=0;}
  if(a){const done=S.dist-a.d0,pb=komPB(a.c);let dl='';
    if(pb&&pb.splits&&pb.splits.length>1){const j=done/50,j0=Math.min(Math.floor(j),pb.splits.length-1),j1=Math.min(j0+1,pb.splits.length-1),pt=pb.splits[j0]+(pb.splits[j1]-pb.splits[j0])*(j-Math.floor(j));
      const dd=a.t-pt;dl=`<span class="kd ${dd<=0?'g':'r'}">${fmtDelta(dd)}</span>`;}
    box.innerHTML=`<div class="kn">⛰ ${a.c.name}</div><div class="kt">${fmtTime(a.t)}${dl}</div><div class="kbar"><i style="width:${clamp(done/a.c.len*100,0,100)}%"></i></div><div class="ks">noch ${((a.c.len-done)/1000).toFixed(2)} km${pb?' · Bestzeit '+fmtTime(pb.t):''}</div>`;
    box.classList.remove('hidden');return;}
  const d=((S.dist%L)+L)%L,nx=CLIMBS.map(c=>({c,dd:((c.start-d)%L+L)%L})).sort((x,y)=>x.dd-y.dd)[0];
  if(nx&&nx.dd<800){const pb=komPB(nx.c);box.innerHTML=`<div class="kn">⛰ ${nx.c.name}</div><div class="ks">Bergwertung in <b>${Math.round(nx.dd)} m</b> · ${(nx.c.len/1000).toFixed(1)} km, Ø ${(+nx.c.avg).toFixed(1)} %${pb?'<br>Bestzeit '+fmtTime(pb.t):''}</div>`;box.classList.remove('hidden');}
  else box.classList.add('hidden');}
function komTable(){
  const st=komStore(),rows=[];const known=new Set();
  for(const c of CLIMBS){known.add(c.key);rows.push([c.key,c.name,c,st[c.key]]);}
  for(const k in st)if(!known.has(k)&&st[k].world===WORLD)rows.push([k,st[k].name,null,st[k]]);
  if(!rows.length)return '<p class="hint">Diese Route hat keine Bergwertung.</p>';
  return '<table class="kt"><tr><th>Anstieg</th><th>Bestzeit</th><th>Ø W</th><th>Letzte</th></tr>'+rows.map(([k,n,c,e])=>{if(e&&c&&!komSame(e,c))e=null;const pb=e&&e.pb,l=e&&e.hist[0];
    return `<tr><td>${n}${c?` <small>${(c.len/1000).toFixed(1)} km · ${Math.round(c.gain)} hm</small>`:' <small>(andere Route)</small>'}</td><td><b>${pb?fmtTime(pb.t):'–'}</b>${pb?`<small>${new Date(pb.date).toLocaleDateString('de-DE')}</small>`:''}</td><td>${pb?pb.p:'–'}</td><td>${l?fmtTime(l.t):'–'}</td></tr>`;}).join('')+'</table>';}
function confetti(){const c=$('fx'),x=c.getContext('2d'),W=c.width=innerWidth,H=c.height=innerHeight,P=[];const cols=['#490cb8','#9d20a3','#eb567b','#f8d74e','#ffffff','#f48fa8'];
  for(let i=0;i<160;i++)P.push({x:W/2+(Math.random()-0.5)*200,y:H*0.25,vx:(Math.random()-0.5)*14,vy:-Math.random()*12-4,r:Math.random()*6.28,c:cols[i%cols.length],s:5+Math.random()*7});
  let t0=performance.now();c.classList.remove('hidden');
  (function anim(now){const t=(now-t0)/1000;x.clearRect(0,0,W,H);for(const p of P){p.vy+=0.35;p.vx*=0.99;p.x+=p.vx;p.y+=p.vy;p.r+=0.2;x.save();x.translate(p.x,p.y);x.rotate(p.r);x.fillStyle=p.c;x.strokeStyle='#1e0f3a';x.lineWidth=1.5;x.fillRect(-p.s/2,-p.s/4,p.s,p.s/2);x.strokeRect(-p.s/2,-p.s/4,p.s,p.s/2);x.restore();}
    if(t<3.5)requestAnimationFrame(anim);else{x.clearRect(0,0,W,H);c.classList.add('hidden');}})(t0);}

/* ================= Runde geschafft (Strecke einmal komplett gefahren) ================= */
const LAP={act:null,store:null};
function lapStore(){if(!LAP.store){try{LAP.store=JSON.parse(localStorage.getItem('kalea_laps')||'{}');}catch(e){LAP.store={};}}return LAP.store;}
function stepLap(cur,dt){let a=LAP.act;
  if(!a||cur<a.d0-5){const d0=Math.floor(Math.max(0,cur)/L)*L;LAP.act=cur-d0<30?{d0,t:0,e:0,hr:0,hrT:0,cad:0,cadT:0,c0:S.climb,vmax:0,splits:[0]}:null;return;} // mitten eingestiegen: Rundenzeit ab der Ziellinie
  a.t+=dt;a.e+=(T.pedaling?S.power:0)*dt;if(S.hr){a.hr+=S.hr*dt;a.hrT+=dt;}if(S.cadence>0){a.cad+=S.cadence*dt;a.cadT+=dt;}a.vmax=Math.max(a.vmax,S.v);while(a.splits.length*100<=Math.min(cur-a.d0,L))a.splits.push(Math.round(a.t*10)/10);
  if(cur>=a.d0+L){finishLap(a);LAP.act={d0:a.d0+L,t:0,e:0,hr:0,hrT:0,cad:0,cadT:0,c0:S.climb,vmax:0,splits:[0]};}}
function lapKey(){return WORLD+'_'+ROUTE.id+(REV?'_r':'');}
function finishLap(a){if(a.t<30)return;
  const key=lapKey(),st=lapStore(),e=st[key]||(st[key]={name:ROUTE.name+(REV?' (umgedreht)':''),world:WORLD,len:L,hist:[]});
  const res={t:Math.round(a.t*10)/10,p:Math.round(a.e/Math.max(1,a.t)),hr:a.hrT>10?Math.round(a.hr/a.hrT):0,cad:a.cadT>10?Math.round(a.cad/a.cadT):0,
    gain:Math.round(S.climb-a.c0),vmax:a.vmax,kj:Math.round(a.e/1000),kg:S.mass,date:Date.now(),sim:S.sim};
  if(a.rb)res.rb=true;const pb=e.pb,isPb=!a.rb&&(!pb||res.t<pb.t);e.hist.unshift(res);e.hist=e.hist.slice(0,20);if(isPb)e.pb={...res,splits:a.splits};try{localStorage.setItem('kalea_laps',JSON.stringify(st));}catch(x){}if(isPb&&pb&&!S.sim)award('pb');
  const nr=Math.round(a.d0/L)+1;REC.laps.push({n:nr,...res,pb:isPb});
  if(NET.state==='on'&&NET.info&&NET.info.mode==='race')return; // im Rennen zeigt das Ergebnis-Fenster alles
  const show=()=>showLapBanner(res,pb,isPb,nr),wait=KOM.shownT?6000-(performance.now()-KOM.shownT):0;
  if(wait>0)setTimeout(show,wait);else show();}
function showLapBanner(res,pb,isPb,nr){
  const v=L/res.t*3.6,b=$('komBanner');b.classList.add('lap');
  b.innerHTML=`<div class="kb-t">🏁 RUNDE ${nr>1?nr+' ':''}GESCHAFFT · ${ROUTE.name.toUpperCase()}</div><div class="kb-time">${fmtTime(res.t)}<small>${(res.t%1).toFixed(1).slice(1)}</small></div>
    <div class="kb-pb ${isPb?'new':''}">${res.rb?'🪢 mit Gummiband – zählt nicht als Bestzeit':isPb?(pb?'NEUE BESTZEIT! '+fmtDelta(res.t-pb.t):'ERSTE RUNDE – deine Bestzeit!'):'Bestzeit '+fmtTime(pb.t)+' · '+fmtDelta(res.t-pb.t)}</div>
    <div class="kb-row"><span><b>${res.p}</b> W</span><span><b>${(res.p/S.mass).toFixed(1)}</b> W/kg</span><span><b>${v.toFixed(1)}</b> km/h</span>${res.hr?`<span><b>${res.hr}</b> bpm</span>`:''}${res.cad?`<span><b>${res.cad}</b> rpm</span>`:''}</div>
    <div class="kb-s">${(L/1000).toFixed(2)} km · ${res.gain} hm · max. ${(res.vmax*3.6).toFixed(1)} km/h · ${res.kj} kJ</div>`;
  b.classList.remove('hidden');b.classList.remove('pop');void b.offsetWidth;b.classList.add('pop');KOM.shownT=performance.now();confetti();}

/* ================= Geist: gegen die eigene Bestzeit (Bergwertung, Runde) oder eine frühere Fahrt ================= */
// Durchsichtiger Fahrer an der Stelle, an der du bei deiner Bestzeit nach gleicher Zeit warst (Zwischenzeiten alle 50 m
// am Berg bzw. 100 m in der Runde). Aus „Meine Fahrten“ lässt sich auch eine ganze frühere Fahrt als Geist starten.
const GHOST={obj:null,ride:null,t0:null,d0:0,d:null,v:0,gap:null,kind:'',phase:0,wheel:0};
function splitDist(sp,step,t){if(!sp||sp.length<2)return null;let i=1;while(i<sp.length&&sp[i]<t)i++;
  if(i>=sp.length)return (sp.length-1)*step;const t0=sp[i-1],t1=sp[i];return (i-1+(t-t0)/Math.max(0.1,t1-t0))*step;}
function odoAt(A,t){if(!A.length||t>A[A.length-1].t)return null;let lo=0,hi=A.length-1;while(hi-lo>1){const m=(lo+hi)>>1;if(A[m].t<t)lo=m;else hi=m;}
  const a=A[lo],b=A[hi];return a.d+(b.d-a.d)*clamp((t-a.t)/Math.max(0.5,b.t-a.t),0,1)-A[0].d;}
function ghostTarget(){if(!S.ghost||!S.started)return null;
  const k=KOM.act;if(k){const pb=komPB(k.c);if(pb&&pb.splits&&pb.splits.length>1){const d=splitDist(pb.splits,50,k.t);return {d:k.d0+Math.min(d,k.c.len),kind:'Bestzeit '+k.c.name};}}
  if(GHOST.ride){if(GHOST.t0===null){GHOST.t0=S.elapsed;GHOST.d0=S.dist;}const d=odoAt(GHOST.ride.s,S.elapsed-GHOST.t0);
    if(d===null){toast('👻 Der Geist ist am Ziel – seine Fahrt ist zu Ende');GHOST.ride=null;return null;}return {d:GHOST.d0+d,kind:'Fahrt vom '+new Date(GHOST.ride.start).toLocaleDateString('de-DE')};}
  const a=LAP.act;if(a){const e=lapStore()[lapKey()],pb=e&&e.pb;if(pb&&pb.splits&&pb.splits.length>1&&Math.abs((e.len||L)-L)<60){const d=splitDist(pb.splits,100,a.t);return {d:a.d0+Math.min(d,L),kind:'Rundenbestzeit'};}}
  return null;}
function initGhost(){GHOST.obj=makeRider(0x8fdcff,null,0xf4f4f2,{helmet:0xffffff,skin:0xdff4ff});scene.add(GHOST.obj);GHOST.obj.visible=false;GHOST.d=null;}
// nach toonify: durchsichtig, ohne Schatten und ohne Konturen
function ghostLook(){GHOST.obj.traverse(o=>{if(!o.isMesh)return;o.castShadow=false;o.receiveShadow=false;const m=o.material.clone();m.transparent=true;m.opacity=0.42;m.depthWrite=false;o.material=m;o.renderOrder=3;});}
function stepGhost(dt){const g=ghostTarget(),o=GHOST.obj;if(!o)return;
  if(!g){o.visible=false;GHOST.gap=null;GHOST.d=null;return;}
  if(GHOST.d!==null&&dt>0)GHOST.v+=(clamp((g.d-GHOST.d)/dt,0,30)-GHOST.v)*Math.min(1,dt*3);else GHOST.v=S.v;
  GHOST.d=g.d;GHOST.gap=g.d-S.dist;GHOST.kind=g.kind;GHOST.phase+=1.45*Math.PI*2*dt*(GHOST.v>1?1:0);GHOST.wheel+=GHOST.v/0.335*dt;
  placeRider(o,g.d,-0.5,GHOST.v);o.visible=Math.abs(GHOST.gap)<300;if(o.visible)animRider(o,GHOST.phase,GHOST.wheel,{v:GHOST.v,w:3,g:gradeAt(g.d)});}

/* ================= Fahrt-Statistik ================= */
const REC={s:[],acc:0,start:Date.now(),koms:[],laps:[],ended:false};
const ZONES=[{n:'Z1 Regeneration',lo:0,hi:0.55,c:'#9aa3ad'},{n:'Z2 Grundlage',lo:0.55,hi:0.75,c:'#3e8fe0'},{n:'Z3 Tempo',lo:0.75,hi:0.90,c:'#2fbf62'},
  {n:'Z4 Schwelle',lo:0.90,hi:1.05,c:'#f2c230'},{n:'Z5 VO2max',lo:1.05,hi:1.20,c:'#ff7a1a'},{n:'Z6 Anaerob',lo:1.20,hi:1.50,c:'#e8463c'},{n:'Z7 Sprint',lo:1.50,hi:99,c:'#9b5de5'}];
function zoneOf(p,ftp){const f=p/(ftp||S.ftp);return ZONES.findIndex(z=>f>=z.lo&&f<z.hi);}
// Pulszonen wie Garmin: Anteil am Maximalpuls (eingetragen, sonst höchster gemessener Wert, sonst 185)
const HRZONES=[{n:'Z1 Aufwärmen',lo:0,hi:0.6,c:'#9aa3ad'},{n:'Z2 Leicht',lo:0.6,hi:0.7,c:'#3e8fe0'},{n:'Z3 Aerob',lo:0.7,hi:0.8,c:'#2fbf62'},
  {n:'Z4 Schwelle',lo:0.8,hi:0.9,c:'#ff7a1a'},{n:'Z5 Maximal',lo:0.9,hi:99,c:'#e8463c'}];
function hrMaxUsed(){return S.hrMax>0?S.hrMax:S.hrSeen>=165?S.hrSeen:185;}
function hrZoneOf(hr,mx){const f=hr/(mx||hrMaxUsed());return HRZONES.findIndex(z=>f>=z.lo&&f<z.hi);}
const HRSEEN=[];
function updateHrMaxUi(){const el=$('vHrMax');if(!el)return;
  el.textContent=S.hrMax>0?'Pulszonen nach deinem Wert':S.hrSeen>=165?`automatisch: ${S.hrSeen} (höchster gemessener Wert)`:'noch geschätzt: 185 – am besten deinen Wert eintragen (z. B. vom Garmin)';}
function recStep(dt){if(REC.ended)return;REC.acc+=dt;if(REC.acc<1)return;REC.acc-=1;
  // höchster Puls, der mindestens 5 s anlag (einzelne Ausreißer des Gurts zählen nicht)
  if(S.hr>=100&&S.hr<=225&&!S.sim){HRSEEN.push(S.hr);if(HRSEEN.length>5)HRSEEN.shift();const m=Math.min(...HRSEEN);if(HRSEEN.length===5&&m>S.hrSeen){S.hrSeen=m;saveSettings();updateHrMaxUi();}}else HRSEEN.length=0;
  const r=roadAt(S.dist);REC.s.push({t:Math.round(S.elapsed),d:Math.round(S.odo),v:+S.v.toFixed(2),p:Math.round(T.pedaling?S.power:0),c:Math.round(S.cadence),hr:S.hr||0,h:+(r.h+(IS_ULM?UY0:0)).toFixed(1),x:+r.x.toFixed(1),z:+r.z.toFixed(1)});}
function bestAvg(arr,win){if(arr.length<win)return null;let s=0,b=0;for(let i=0;i<arr.length;i++){s+=arr[i];if(i>=win)s-=arr[i-win];if(i>=win-1)b=Math.max(b,s/win);}return b;}
// Die laufende Fahrt als „Fahrt-Objekt“ – gespeicherte Fahrten haben dieselbe Form (s. saveRide/rideLoad)
function curRide(){return {id:REC.start,start:REC.start,sim:!!S.sim,rev:REV?1:0,s:REC.s,laps:REC.laps,koms:REC.koms,world:WORLD,route:ROUTE.id,name:ROUTE.name+(REV?' (umgedreht)':''),L,ftp:S.ftp,mass:S.mass,hrMax:hrMaxUsed()};}
function rideSummary(R){R=R||curRide();
  const A=R.s,n=A.length,P=A.map(x=>x.p),ftp=R.ftp||S.ftp;if(!n)return null;
  const mov=A.filter(x=>x.v>0.5).length,dist=Math.max(0,A[n-1].d-A[0].d+(A[0].d>0?0:0));
  let gain=0;for(let i=1;i<n;i++){const dh=A[i].h-A[i-1].h;if(dh>0)gain+=dh;}
  const avgP=P.reduce((a,b)=>a+b,0)/n,maxP=Math.max(...P);
  let np=0;{const r=[];let s=0;for(let i=0;i<n;i++){s+=P[i];if(i>=30)s-=P[i-30];if(i>=29)r.push(Math.pow(s/30,4));}np=r.length?Math.pow(r.reduce((a,b)=>a+b,0)/r.length,0.25):avgP;}
  const IF=np/ftp,tss=n*np*IF/(ftp*3600)*100,kj=P.reduce((a,b)=>a+b,0)/1000;
  const hrs=A.filter(x=>x.hr>0).map(x=>x.hr),cads=A.filter(x=>x.c>0).map(x=>x.c);
  const zt=ZONES.map(()=>0);for(const p of P){const z=zoneOf(p,ftp);if(z>=0&&p>0)zt[z]++;}
  const hmx=R.hrMax||hrMaxUsed(),hzt=HRZONES.map(()=>0);for(const x of A)if(x.hr>0)hzt[hrZoneOf(x.hr,hmx)]++;
  const curve=[[5,'5 s'],[30,'30 s'],[60,'1 min'],[300,'5 min'],[600,'10 min'],[1200,'20 min'],[3600,'60 min']].map(([w,l])=>({w,l,p:bestAvg(P,w)}));
  return {n,mov,dist,time:A[n-1].t,avgV:mov?dist/mov:0,maxV:Math.max(...A.map(x=>x.v)),gain,avgP,maxP,np,IF,tss,kj,kcal:kj*1.0,
    avgHr:hrs.length?hrs.reduce((a,b)=>a+b,0)/hrs.length:0,maxHr:hrs.length?Math.max(...hrs):0,avgCad:cads.length?cads.reduce((a,b)=>a+b,0)/cads.length:0,zt,hzt,hmx,curve};}
// Fahrten: Übersicht in localStorage (kalea_rides, neueste zuerst), alle Messwerte in IndexedDB (ride_<id>)
const RIDES_MAX=500;
function saveRideHistory(sum,R){R=R||curRide();if(!sum)return;try{const h=rideHistory().filter(e=>e.id!==R.id);
  h.unshift({id:R.id,date:R.start,world:R.world,route:R.name,rid:R.route,dist:sum.dist,time:sum.time,gain:sum.gain,avgP:Math.round(sum.avgP),np:Math.round(sum.np),tss:Math.round(sum.tss),avgV:sum.avgV,hr:Math.round(sum.avgHr||0),sim:R.sim?1:0,mmp:mmpOf(R.s.map(x=>x.p))});
  h.sort((a,b)=>b.date-a.date);const drop=h.slice(RIDES_MAX);for(const e of drop)if(e.id)idbDel('ride_'+e.id);
  localStorage.setItem('kalea_rides',JSON.stringify(h.slice(0,RIDES_MAX)));}catch(e){}
  idbSet('ride_'+R.id,{v:1,id:R.id,start:R.start,world:R.world,route:R.route,rev:R.rev||0,name:R.name,L:R.L,ftp:R.ftp,mass:R.mass,hrMax:R.hrMax,laps:R.laps,koms:R.koms,s:R.s.slice()});}
async function rideLoad(id){const r=await idbGet('ride_'+id);return r&&r.s?r:null;}
async function rideDelete(id){try{localStorage.setItem('kalea_rides',JSON.stringify(rideHistory().filter(e=>e.id!==id)));}catch(e){}await idbDel('ride_'+id);}
// Fenster schließen/App wechseln mitten in der Fahrt: Fahrt trotzdem sichern (wird beim Weiterfahren überschrieben)
function autosaveRide(){if(!REC.ended&&REC.s.length>=60)saveRideHistory(rideSummary());}
/* ---- FTP automatisch erkennen ----
   Wie Garmin: 95 % der besten 20 min. Dazu wie intervals.icu ein Leistungskurven-Modell:
   aus den besten Leistungen über 3–20 min (letzte 6 Wochen) Critical Power schätzen (Arbeit = CP·t + W'), FTP ≈ CP –
   nur, wenn die Kurve nach echten harten Anstrengungen aussieht. Fahrten im Testmodus zählen nicht. */
const MMP_D=[180,300,480,600,900,1200,1800,2700,3600],FTP_DAYS=42;
function mmpOf(P){return MMP_D.map(w=>{const b=bestAvg(P,w);return b===null?0:Math.round(b);});}
function estimateFtp(cur){const now=Date.now(),env=MMP_D.map(()=>0),from=MMP_D.map(()=>0);
  const use=(m,date)=>m.forEach((v,i)=>{if(v>env[i]){env[i]=v;from[i]=date;}});
  for(const h of rideHistory())if(h.mmp&&!h.sim&&now-h.date<FTP_DAYS*864e5)use(h.mmp,h.date);
  if(cur&&!cur.sim&&cur.s.length)use(mmpOf(cur.s.map(x=>x.p)),cur.start);
  const at=t=>env[MMP_D.indexOf(t)],c=[];
  if(at(1200))c.push({w:0.95*at(1200),why:`95 % deiner besten 20 min (${at(1200)} W)`,date:from[MMP_D.indexOf(1200)]});
  if(at(3600))c.push({w:at(3600),why:`deine beste Stunde (${at(3600)} W)`,date:from[MMP_D.indexOf(3600)]});
  const pts=MMP_D.map((t,i)=>[t,env[i]]).filter(([t,p])=>t<=1200&&p>0);
  if(pts.length>=4&&at(1200)){const n=pts.length;let sx=0,sy=0,sxx=0,sxy=0;for(const [t,p] of pts){const w=p*t;sx+=t;sy+=w;sxx+=t*t;sxy+=t*w;}
    const cp=(n*sxy-sx*sy)/(n*sxx-sx*sx),wp=(sy-cp*sx)/n;let ss=0,st=0;const my=sy/n;for(const [t,p] of pts){const w=p*t;ss+=(w-cp*t-wp)**2;st+=(w-my)**2;}
    // plausibel nur bei echter Ausbelastung: W' 6–30 kJ, 3 min deutlich über CP, Modell passt gut
    if(wp>6000&&wp<30000&&at(180)>1.2*cp&&1-ss/st>0.995&&cp<1.05*at(1200))c.push({w:cp,why:`deiner Leistungskurve 3–20 min (CP ${Math.round(cp)} W)`,date:from[MMP_D.indexOf(180)]});}
  if(!c.length)return null;const b=c.sort((a,b)=>b.w-a.w)[0];return {w:Math.round(b.w),why:b.why,date:b.date};}
// nach einer Fahrt: neue FTP vorschlagen bzw. übernehmen (nur nach oben, wie bei Garmin)
function checkFtp(R){if(S.ftpAuto==='off')return null;const e=estimateFtp(R);if(!e||e.w<S.ftp+3||e.w<S.ftp*1.01)return null;
  if(S.ftpAuto==='auto'){const old=S.ftp;S.ftp=e.w;$('iFtp').value=S.ftp;saveSettings();updateFtpUi();award('ftp');return {...e,old,done:true};}
  if(S.ftpNo&&e.w<=S.ftpNo+2)return null; // diesen Wert schon abgelehnt
  return {...e,old:S.ftp};}
function updateFtpUi(){const e=estimateFtp(),el=$('vFtpEst');if(!el)return;
  el.innerHTML=e?`Aus deinen Fahrten der letzten 6 Wochen geschätzt: <b>${e.w} W</b> (${e.why})`:'Noch keine Schätzung – dafür braucht es mindestens eine harte Fahrt mit Leistungsmesser (z. B. 20 min zügig).';}
function rideHistory(){try{return JSON.parse(localStorage.getItem('kalea_rides')||'[]');}catch(e){return [];}}
function endRide(){if(!REC.s.length){status('Noch keine Daten – erst ein Stück fahren.');return;}
  REC.ended=true;S.riding=false;S.paused=true;S.v=0;keepAwake(false);const sum=rideSummary();FTPNEW=checkFtp(curRide());saveRideHistory(sum);BADGE.base=null;badgeCheck(false);BADGE.q.length=0;sendResistance(true);
  if(typeof netEndRide==='function')netEndRide();
  $('bStart').textContent='Neue Fahrt';$('bStart').onclick=newRide;$('bEnd').classList.add('hidden');showStats(true);}
function kpi(v,u,l,c){return `<div class="kpi" style="--kc:${c}"><b>${v}<small>${u}</small></b><span>${l}</span></div>`;}
function showStats(final,R){const arch=!!R;R=R||curRide();SVR=R;
  const sum=rideSummary(R),el=$('statsView');$('setup').classList.add('hidden');
  if(!sum){el.innerHTML=`<div class="sv-card"><div class="sv-head"><h2>Statistik</h2><button id="svClose">Schließen</button></div><p class="hint" style="padding:20px">Noch keine Daten – fahr ein Stück, dann erscheinen hier deine Werte und Diagramme.</p></div>`;el.classList.remove('hidden');$('svClose').onclick=closeStats;return;}
  const hh=sum.avgHr>0,wkg=sum.avgP/(R.mass||S.mass);
  const komRows=(R.koms||[]).map(k=>`<tr><td>⛰ ${k.name}</td><td><b>${fmtTime(k.t)}</b>${k.pb?' <span class="pbtag">Bestzeit!</span>':''}</td><td>${k.p} W</td><td>${(k.len/k.t*3.6).toFixed(1)} km/h</td></tr>`).join('');
  const lapRows=(R.laps||[]).map(k=>`<tr><td>🏁 Runde ${k.n}</td><td><b>${fmtTime(k.t)}</b>${k.pb?' <span class="pbtag">Bestzeit!</span>':''}</td><td>${k.p} W</td><td>${((R.L||L)/k.t*3.6).toFixed(1)} km/h</td></tr>`).join('');
  const hist=arch?[]:rideHistory().filter(h=>h.id!==R.id).slice(0,8);
  el.innerHTML=`<div class="sv-card">
    <div class="sv-head"><div><h2>${arch?'Fahrt vom '+new Date(R.start).toLocaleDateString('de-DE'):final?'Fahrt beendet 🎉':'Deine Fahrt bisher'}</h2><p>${R.name} · ${new Date(R.start).toLocaleDateString('de-DE',{weekday:'long',day:'numeric',month:'long',year:arch?'numeric':undefined})}${arch?' · '+new Date(R.start).toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'})+' Uhr':''}</p></div>
      <div class="sv-btns">${arch?'<button id="svList" class="primary">Alle Fahrten</button><button id="svGhost" title="Diese Fahrt fährt als durchsichtiger Geist mit">👻 Als Geist mitfahren</button><button id="svDel">Löschen</button>':final?'<button id="svNew" class="primary">Neue Fahrt</button>':'<button id="svBack" class="primary">Weiterfahren</button><button id="svEnd">Fahrt beenden</button>'}<button id="svFit" title="Für Strava (wird als virtuelle Fahrt erkannt) und Garmin Connect">FIT speichern</button><button id="svTcx" title="Datei für Strava, Garmin Connect oder TrainingPeaks">TCX speichern</button><button id="svClose">✕</button></div></div>
    <div class="sv-body">${!arch&&final&&BADGE.r&&BADGE.r.got.length?`<div class="ftpnew">🏅 <b>Neue Abzeichen:</b> ${BADGE.r.got.map(id=>{const b=BADGES.find(x=>x.id===id);return b?`${b.i} <b>${b.n}</b> <small>(${b.d})</small>`:'';}).join(' · ')}</div>`:''}${!arch&&final&&FTPNEW?`<div class="ftpnew">💪 <b>${FTPNEW.done?'FTP aktualisiert':'Neue FTP erkannt'}: ${FTPNEW.w} W</b> (bisher ${FTPNEW.old} W) – aus ${FTPNEW.why}.
        ${FTPNEW.done?'':'<button id="ftpYes" class="primary">Übernehmen</button><button id="ftpNo">Nein danke</button>'}</div>`:''}
      <div class="kpis">${kpi((sum.dist/1000).toFixed(2),'km','Distanz','#490cb8')}${kpi(fmtTime(sum.time),'','Fahrzeit','#f8d74e')}${kpi((sum.avgV*3.6).toFixed(1),'km/h','Ø Tempo','#7ad35a')}
        ${kpi(Math.round(sum.gain),'hm','Höhenmeter','#e8463c')}${kpi(Math.round(sum.avgP),'W','Ø Leistung','#eb567b')}${kpi(Math.round(sum.np),'W','Normalized Power','#f48fa8')}
        ${kpi(wkg.toFixed(2),'W/kg','Ø Watt pro kg','#b06fe0')}${kpi(Math.round(sum.tss),'','TSS · IF '+sum.IF.toFixed(2),'#3e8fe0')}${kpi(Math.round(sum.kcal),'kcal','Energie ('+Math.round(sum.kj)+' kJ)','#ff8fb8')}
        ${kpi(Math.round(sum.maxP),'W','Max. Leistung','#e8463c')}${kpi((sum.maxV*3.6).toFixed(1),'km/h','Max. Tempo','#7ad35a')}${kpi(sum.avgCad?Math.round(sum.avgCad):'–','rpm','Ø Trittfrequenz','#9aa3ad')}
        ${hh?kpi(Math.round(sum.avgHr),'bpm','Ø Puls (max '+sum.maxHr+')','#e8463c'):''}</div>
      <h3>Verlauf <small>über die Strecke – mit dem Finger oder der Maus darüberfahren</small></h3>
      <div class="sv-chartwrap"><canvas id="svSeries"></canvas><div id="svTip" class="sv-tip hidden"></div></div>
      <div class="sv-two">
        <div><h3>Zeit in Leistungszonen <small>FTP ${R.ftp||S.ftp} W</small></h3><canvas id="svZones"></canvas>${hh?`<h3>Zeit in Pulszonen <small>max. Puls ${sum.hmx} bpm</small></h3><canvas id="svHrZones"></canvas>`:''}</div>
        <div><h3>Beste Leistung <small>Watt über die Dauer</small></h3><canvas id="svCurve"></canvas></div>
      </div>
      <div class="sv-two">
        <div><h3>Deine Spur</h3><canvas id="svMap"></canvas></div>
        <div>${lapRows?`<h3>Runden dieser Fahrt</h3><table class="kt">${lapRows}</table>`:''}${komRows?`<h3>Bergwertungen dieser Fahrt</h3><table class="kt">${komRows}</table>`:'<h3>Bergwertungen</h3><p class="hint">Auf dieser Fahrt noch keine Bergwertung gefahren.</p>'}
          ${hist.length?`<h3>Frühere Fahrten <small>antippen zum Ansehen</small></h3><table class="kt rides">${histRows(hist)}</table>`:''}</div>
      </div></div></div>`;
  el.classList.remove('hidden');if(!final)S.paused=true;
  $('svClose').onclick=closeStats;if($('svBack'))$('svBack').onclick=()=>{closeStats();};if($('svEnd'))$('svEnd').onclick=endRide;
  if($('svNew'))$('svNew').onclick=newRide;
  if($('svList'))$('svList').onclick=()=>{closeStats();menuTab('fahrten');};
  if($('svGhost'))$('svGhost').onclick=()=>{const same=R.world===WORLD&&R.route===ROUTE.id&&(R.rev||0)===(REV?1:0);
    if(!same){toast('👻 Geht nur auf derselben Route und Richtung – erst „'+R.name+'“ wählen');return;}
    GHOST.ride=R;GHOST.t0=S.started?S.elapsed:null;GHOST.d0=S.dist;if(!S.ghost){S.ghost=true;$('iGhost').checked=true;saveSettings();}
    closeStats();toast('👻 Geist der Fahrt vom '+new Date(R.start).toLocaleDateString('de-DE')+(S.started?' fährt ab hier mit':' startet mit dir'));};
  if($('svDel'))$('svDel').onclick=async()=>{const b=$('svDel');if(!b.dataset.arm){b.dataset.arm='1';b.textContent='Wirklich löschen?';return;}await rideDelete(R.id);closeStats();renderRides();toast('Fahrt gelöscht');};
  wireHistRows(el);
  if($('ftpYes'))$('ftpYes').onclick=()=>{S.ftp=FTPNEW.w;$('iFtp').value=S.ftp;saveSettings();updateFtpUi();const nb=!badgeStore().got.ftp;award('ftp',true);$('ftpYes').parentElement.innerHTML=`💪 <b>FTP auf ${S.ftp} W gesetzt.</b> Zonen, Workouts und TSS richten sich ab jetzt danach.${nb?' 🏅 Neues Abzeichen: <b>Stärker geworden</b>':''}`;FTPNEW=null;};
  if($('ftpNo'))$('ftpNo').onclick=()=>{S.ftpNo=FTPNEW.w;saveSettings();$('ftpNo').parentElement.remove();FTPNEW=null;};
  $('svTcx').onclick=()=>exportTcx(R);$('svFit').onclick=()=>exportFit(R);
  requestAnimationFrame(()=>{drawSeries(sum,R);drawZones($('svZones'),ZONES,sum.zt);if(hh)drawZones($('svHrZones'),HRZONES,sum.hzt);drawCurve(sum,R);drawTrack(R);});}
let SVR=null,FTPNEW=null; // die gerade angezeigte Fahrt · neu erkannte FTP nach der letzten Fahrt
function closeStats(){$('statsView').classList.add('hidden');const arch=SVR&&SVR.id!==REC.start;SVR=null;if(REC.ended||arch||!S.started){openMenu();return;}S.paused=false;}
// Liste der Fahrten (Statistik und Menü „Meine Fahrten“)
function histRows(list){return '<tr><th>Datum</th><th>Route</th><th>km</th><th>Zeit</th><th>hm</th><th>Ø W</th></tr>'+list.map(h=>`<tr${h.id?` data-ride="${h.id}" class="link"`:''}><td>${new Date(h.date).toLocaleDateString('de-DE',{day:'2-digit',month:'2-digit',year:'2-digit'})}</td><td>${h.route}${h.id?'':' <small>(nur Übersicht)</small>'}</td><td>${(h.dist/1000).toFixed(1)}</td><td>${fmtTime(h.time)}</td><td>${Math.round(h.gain||0)}</td><td>${h.avgP}</td></tr>`).join('');}
function wireHistRows(root){root.querySelectorAll('tr[data-ride]').forEach(tr=>tr.onclick=()=>openRide(+tr.dataset.ride));}
async function openRide(id){if(id===REC.start&&REC.s.length){showStats(REC.ended);return;}const R=await rideLoad(id);if(!R){toast('Zu dieser Fahrt sind keine Einzelwerte gespeichert');return;}showStats(true,R);}
function renderRides(){const h=rideHistory(),el=$('ridesList');if(!el)return;
  if(!h.length){el.innerHTML='<p class="hint">Noch keine gespeicherten Fahrten. Nach „Fahrt beenden“ landet jede Fahrt hier.</p>';return;}
  let km=0,t=0;for(const e of h){km+=e.dist/1000;t+=e.time;}
  el.innerHTML=`<p class="hint"><b>${h.length}</b> ${h.length===1?'Fahrt':'Fahrten'} · <b>${Math.round(km).toLocaleString('de-DE')}</b> km · <b>${Math.floor(t/3600)} h ${Math.round(t%3600/60)} min</b> Fahrzeit – antippen zum Ansehen</p><div class="rides-wrap"><table class="kt rides">${histRows(h)}</table></div>`;wireHistRows(el);}
// Sicherung: alle Fahrten mit Messwerten, Bestzeiten und Rundenzeiten als Datei (für ein anderes Gerät)
async function backupRides(){const h=rideHistory(),rides=[];for(const e of h)if(e.id){const r=await rideLoad(e.id);if(r)rides.push(r);}
  const data={app:'kalea-ride',v:1,date:Date.now(),list:h,rides,kom:komStore(),laps:lapStore(),badges:badgeStore()};
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));a.download=`KaleaRide_Sicherung_${new Date().toISOString().slice(0,10)}.json`;
  document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},2000);toast('💾 Sicherung mit '+h.length+(h.length===1?' Fahrt':' Fahrten')+' gespeichert');}
function cleanDeep(o){if(typeof o==='string')return o.replace(/[<>&"'`]/g,'');if(Array.isArray(o))return o.map(cleanDeep);
  if(o&&typeof o==='object'){const r={};for(const k in o)if(k!=='__proto__'&&k!=='constructor'&&k!=='prototype')r[k]=cleanDeep(o[k]);return r;}return o;}
async function restoreRides(file){let d;try{d=JSON.parse(await file.text());}catch(e){toast('Datei nicht lesbar');return;}
  if(!d||d.app!=='kalea-ride'||!Array.isArray(d.list)){toast('Das ist keine Kalea-Ride-Sicherung');return;}
  d=cleanDeep(d); // Texte aus der Datei landen später in der Anzeige – Zeichen für HTML entfernen
  const h=rideHistory(),have=new Set(h.map(e=>e.id||e.date));let n=0;
  for(const e of d.list){if(have.has(e.id||e.date))continue;h.push(e);n++;}
  for(const r of d.rides||[])if(r&&r.id&&r.s)await idbSet('ride_'+r.id,r);
  h.sort((a,b)=>b.date-a.date);try{localStorage.setItem('kalea_rides',JSON.stringify(h.slice(0,RIDES_MAX)));}catch(e){}
  // Bestzeiten zusammenführen: jeweils die bessere behalten, Verläufe mischen
  const merge=(dst,src,save)=>{for(const k in src||{}){const a=dst[k],b=src[k];if(!a){dst[k]=b;continue;}
    if(b.pb&&(!a.pb||b.pb.t<a.pb.t))a.pb=b.pb;const seen=new Set(a.hist.map(x=>x.date));for(const x of b.hist||[])if(!seen.has(x.date))a.hist.push(x);a.hist.sort((x,y)=>y.date-x.date);a.hist=a.hist.slice(0,20);}save();};
  if(d.badges&&d.badges.got){const st=badgeStore();for(const k in d.badges.got)if(!st.got[k]||d.badges.got[k]<st.got[k])st.got[k]=d.badges.got[k];st.wo=Math.max(st.wo||0,d.badges.wo||0);badgeSave();}
  BADGE.base=null;merge(komStore(),d.kom,komSave);merge(lapStore(),d.laps,()=>{try{localStorage.setItem('kalea_laps',JSON.stringify(LAP.store));}catch(e){}});
  renderRides();$('komTable').innerHTML=komTable();toast(`📥 ${n} ${n===1?'Fahrt':'Fahrten'} übernommen`+(d.list.length-n?` (${d.list.length-n} schon vorhanden)`:''));}
function prepCanvas(c,hgt){const dpr=Math.min(devicePixelRatio,2),w=c.clientWidth,h=hgt||c.clientHeight;c.width=w*dpr;c.height=h*dpr;const x=c.getContext('2d');x.setTransform(dpr,0,0,dpr,0,0);return [x,w,h];}
// gestapelte Verlaufs-Diagramme mit gemeinsamer x-Achse (Distanz), jedes mit eigener y-Achse
function drawSeries(sum,R){
  const c=$('svSeries'),A=R.s,ftp=R.ftp||S.ftp,hasHr=sum.avgHr>0,panels=[
    {k:'p',n:'Leistung',u:'W',col:'#eb567b',zone:true},{k:'v',n:'Tempo',u:'km/h',col:'#490cb8',f:v=>v*3.6},
    ...(hasHr?[{k:'hr',n:'Puls',u:'bpm',col:'#e8463c'}]:[]),{k:'c',n:'Trittfrequenz',u:'rpm',col:'#b06fe0'},{k:'h',n:'Höhe',u:'m',col:'#7ad35a',area:true}];
  const ph=78,gap=10,H=panels.length*(ph+gap)+18;c.style.height=H+'px';const [x,w]=prepCanvas(c,H),L0=44,R0=8,pw=w-L0-R0;
  const d0=A[0].d,d1=Math.max(d0+1,A[A.length-1].d),X=d=>L0+(d-d0)/(d1-d0)*pw;
  x.font='600 11px Fredoka,system-ui';
  panels.forEach((pn,k)=>{const top=k*(ph+gap)+2,vals=A.map(s=>pn.f?pn.f(s[pn.k]):s[pn.k]);let mn=Math.min(...vals),mx=Math.max(...vals);
    if(pn.k!=='h')mn=0;if(mx-mn<1)mx=mn+1;const pad=(mx-mn)*0.08,lo=pn.k==='h'?mn-pad:0,hi=mx+pad,Y=v=>top+ph-(v-lo)/(hi-lo)*ph;pn.Y=Y;pn.vals=vals;pn.top=top;
    x.fillStyle='rgba(30,15,58,.04)';x.fillRect(L0,top,pw,ph);
    x.strokeStyle='rgba(30,15,58,.12)';x.lineWidth=1;for(let q=0;q<=2;q++){const yy=top+ph*q/2;x.beginPath();x.moveTo(L0,yy);x.lineTo(L0+pw,yy);x.stroke();}
    x.fillStyle='#6b6577';x.textAlign='right';x.textBaseline='middle';x.fillText(Math.round(hi),L0-5,top+3);x.fillText(Math.round(lo),L0-5,top+ph-3);
    x.textAlign='left';x.textBaseline='top';x.fillStyle='#1e0f3a';x.fillText(pn.n+' ('+pn.u+')',L0+6,top+4);
    if(pn.zone){// Leistung: Balken in Zonenfarben + geglättete Linie
      const bw=Math.max(1,pw/A.length+0.5);A.forEach((s,i)=>{const z=zoneOf(s.p,ftp);if(s.p<=0||z<0)return;x.fillStyle=ZONES[z].c;x.globalAlpha=0.55;x.fillRect(X(s.d),Y(vals[i]),bw,top+ph-Y(vals[i]));});x.globalAlpha=1;
      const sm=vals.map((_,i)=>{let a=0,n=0;for(let j=Math.max(0,i-14);j<=Math.min(vals.length-1,i+15);j++){a+=vals[j];n++;}return a/n;});
      x.beginPath();sm.forEach((v,i)=>i?x.lineTo(X(A[i].d),Y(v)):x.moveTo(X(A[i].d),Y(v)));x.strokeStyle='#1e0f3a';x.lineWidth=2;x.stroke();
      const ay=Y(sum.avgP);x.setLineDash([5,4]);x.strokeStyle='rgba(30,15,58,.6)';x.lineWidth=1.2;x.beginPath();x.moveTo(L0,ay);x.lineTo(L0+pw,ay);x.stroke();x.setLineDash([]);
      x.textAlign='right';x.fillStyle='#1e0f3a';x.fillText('Ø '+Math.round(sum.avgP)+' W',L0+pw-4,ay-14);}
    else{x.beginPath();vals.forEach((v,i)=>i?x.lineTo(X(A[i].d),Y(v)):x.moveTo(X(A[i].d),Y(v)));
      if(pn.area){x.lineTo(X(A[A.length-1].d),top+ph);x.lineTo(X(A[0].d),top+ph);x.closePath();x.fillStyle=pn.col+'88';x.fill();x.beginPath();vals.forEach((v,i)=>i?x.lineTo(X(A[i].d),Y(v)):x.moveTo(X(A[i].d),Y(v)));}
      x.strokeStyle=pn.col;x.lineWidth=2;x.stroke();}});
  // x-Achse
  x.fillStyle='#6b6577';x.textAlign='center';x.textBaseline='top';const span=(d1-d0)/1000,stp=span>40?10:span>15?5:span>6?2:span>2.5?1:0.5;
  for(let km=Math.ceil(d0/1000/stp)*stp;km<=d1/1000;km+=stp)x.fillText((+km.toFixed(1))+' km',X(km*1000),H-14);
  // Hover/Touch: Fadenkreuz mit allen Werten
  const tip=$('svTip'),move=e=>{const r=c.getBoundingClientRect(),px=(e.touches?e.touches[0].clientX:e.clientX)-r.left;if(px<L0||px>L0+pw){tip.classList.add('hidden');return;}
    const d=d0+(px-L0)/pw*(d1-d0);let i=0;while(i<A.length-1&&A[i].d<d)i++;const s=A[i];
    tip.innerHTML=`<b>${(s.d/1000).toFixed(2)} km · ${fmtTime(s.t)}</b>`+panels.map(pn=>`<div><i style="background:${pn.col}"></i>${pn.n}: <b>${Math.round(pn.vals[i])}</b> ${pn.u}</div>`).join('');
    tip.classList.remove('hidden');tip.style.left=Math.min(px+12,w-150)+'px';tip.style.top='8px';
    c.__line=px;};
  c.onmousemove=move;c.ontouchmove=e=>{move(e);};c.onmouseleave=()=>tip.classList.add('hidden');}
function drawZones(c,Z,zt){const [x,w,h]=prepCanvas(c);const tot=zt.reduce((a,b)=>a+b,0)||1,mxf=Math.max(...zt)/tot||1,rowH=(h-6)/Z.length,L0=110;
  x.font='600 11.5px Fredoka,system-ui';x.textBaseline='middle';
  Z.forEach((z,k)=>{const y=3+k*rowH,f=zt[k]/tot,bw=Math.max(f>0?4:0,f/mxf*(w-L0-100));
    x.fillStyle='#1e0f3a';x.textAlign='right';x.fillText(z.n,L0-8,y+rowH/2);
    x.fillStyle=z.c;x.strokeStyle='#1e0f3a';x.lineWidth=1.5;if(bw>0){x.beginPath();x.roundRect?x.roundRect(L0,y+3,bw,rowH-6,4):x.rect(L0,y+3,bw,rowH-6);x.fill();x.stroke();}
    x.fillStyle='#4a3d5c';x.textAlign='left';x.fillText(Math.round(f*100)+' % · '+fmtTime(zt[k]),L0+bw+6,y+rowH/2);});}
function drawCurve(sum,R){const ftp=R.ftp||S.ftp,c=$('svCurve');const [x,w,h]=prepCanvas(c);const cv=sum.curve,mx=Math.max(ftp*1.2,...cv.map(q=>q.p||0)),L0=8,B=22,bw=(w-L0*2)/cv.length;
  x.font='600 11px Fredoka,system-ui';x.textAlign='center';
  const fy=h-B-(ftp/mx)*(h-B-18);x.setLineDash([5,4]);x.strokeStyle='rgba(30,15,58,.5)';x.beginPath();x.moveTo(0,fy);x.lineTo(w,fy);x.stroke();x.setLineDash([]);x.fillStyle='#6b6577';x.textAlign='left';x.fillText('FTP',2,fy-6);x.textAlign='center';
  cv.forEach((q,k)=>{const cx=L0+bw*k+bw/2;x.fillStyle='#4a3d5c';x.textBaseline='top';x.fillText(q.l,cx,h-B+5);
    if(q.p===null){x.fillStyle='#b8b2a6';x.textBaseline='bottom';x.fillText('–',cx,h-B-2);return;}
    const bh=(q.p/mx)*(h-B-18),z=zoneOf(q.p,ftp);x.fillStyle=z>=0?ZONES[z].c:'#ccc';x.strokeStyle='#1e0f3a';x.lineWidth=1.5;x.beginPath();x.roundRect?x.roundRect(cx-bw*0.34,h-B-bh,bw*0.68,bh,[4,4,0,0]):x.rect(cx-bw*0.34,h-B-bh,bw*0.68,bh);x.fill();x.stroke();
    x.fillStyle='#1e0f3a';x.textBaseline='bottom';x.fillText(Math.round(q.p),cx,h-B-bh-2);});}
function drawTrack(R){const c=$('svMap'),A=R.s,here=R.world===WORLD&&R.route===ROUTE.id;
  // Spur einer anderen Route/Welt: nur die Linie auf hellem Grund (die Karte zeigt immer die aktuelle Welt)
  if(here)drawMap(c,{mode:'route',big:true});else{const [y,W,H]=prepCanvas(c);y.fillStyle='#eef3e2';y.fillRect(0,0,W,H);}
  if(A.length<2)return;
  // gefahrene Spur nach Tempo eingefärbt darüberlegen
  const [x,w,h]=[c.getContext('2d'),c.clientWidth,c.clientHeight];let a=1e9,b=-1e9,c2=1e9,d=-1e9;
  if(here)for(let i=0;i<N;i+=8){a=Math.min(a,RX[i]);b=Math.max(b,RX[i]);c2=Math.min(c2,RZ[i]);d=Math.max(d,RZ[i]);}
  else for(const p of A){a=Math.min(a,p.x);b=Math.max(b,p.x);c2=Math.min(c2,p.z);d=Math.max(d,p.z);}
  const cx=(a+b)/2,cz=(c2+d)/2,span=Math.max(b-a,(d-c2)*w/h)*1.12,sc=w/span,P=(px,pz)=>[w/2+(px-cx)*sc,h/2+(pz-cz)*sc],vmax=Math.max(...A.map(s=>s.v))||1;
  x.lineWidth=4;x.lineCap='round';for(let i=1;i<A.length;i++){const p0=P(A[i-1].x,A[i-1].z),p1=P(A[i].x,A[i].z);if(Math.hypot(p1[0]-p0[0],p1[1]-p0[1])>40)continue;
    const t=A[i].v/vmax;x.strokeStyle=`hsl(${200-200*t},85%,48%)`;x.beginPath();x.moveTo(...p0);x.lineTo(...p1);x.stroke();}
  x.font='600 11px Fredoka,system-ui';x.fillStyle='#1e0f3a';x.textAlign='left';x.textBaseline='bottom';x.fillText('Spur nach Tempo: blau langsam → rot schnell',8,h-6);}
// TCX-Datei (für Strava, Garmin Connect, TrainingPeaks)
function exportTcx(R){R=R||curRide();const A=R.s;if(!A.length)return;const t0=R.start,iso=t=>new Date(t0+t*1000).toISOString(),sum=rideSummary(R);
  const gps=R.world==='ulm'&&typeof ULM_DATA!=='undefined',pos=s=>{if(!gps||!Number.isFinite(s.x)||!Number.isFinite(s.z))return '';const ll=localToLL(s.x,s.z);return `<Position><LatitudeDegrees>${ll[0].toFixed(7)}</LatitudeDegrees><LongitudeDegrees>${ll[1].toFixed(7)}</LongitudeDegrees></Position>`;};
  const pts=A.map(s=>`<Trackpoint><Time>${iso(s.t)}</Time>${pos(s)}<AltitudeMeters>${s.h}</AltitudeMeters><DistanceMeters>${s.d}</DistanceMeters>${s.hr?`<HeartRateBpm><Value>${s.hr}</Value></HeartRateBpm>`:''}<Cadence>${s.c}</Cadence><Extensions><TPX xmlns="http://www.garmin.com/xmlschemas/ActivityExtension/v2"><Speed>${s.v}</Speed><Watts>${s.p}</Watts></TPX></Extensions></Trackpoint>`).join('\n');
  const xml=`<?xml version="1.0" encoding="UTF-8"?>\n<TrainingCenterDatabase xmlns="http://www.garmin.com/xmlschemas/TrainingCenterDatabase/v2"><Activities><Activity Sport="Biking"><Id>${iso(0)}</Id><Lap StartTime="${iso(0)}"><TotalTimeSeconds>${sum.time}</TotalTimeSeconds><DistanceMeters>${sum.dist}</DistanceMeters><Calories>${Math.round(sum.kcal)}</Calories><Intensity>Active</Intensity><TriggerMethod>Manual</TriggerMethod><Track>\n${pts}\n</Track></Lap><Notes>Kalea Ride – ${R.name} (virtuell)</Notes></Activity></Activities></TrainingCenterDatabase>`;
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([xml],{type:'application/vnd.garmin.tcx+xml'}));a.download=`KaleaRide_${new Date(t0).toISOString().slice(0,10)}_${R.route}.tcx`;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},2000);}

// FIT-Datei (Garmins Format): Strava erkennt daran eine virtuelle Fahrt (sub_sport = virtual_activity),
// Garmin Connect übernimmt Leistung, Puls, Trittfrequenz und Höhenmeter
function fitBytes(R){R=R||curRide();const A=R.s;if(!A.length)return null;const sum=rideSummary(R),T0=Math.round(R.start/1000)-631065600,out=[],u8=v=>out.push(v&255),
    u16=v=>{u8(v);u8(v>>8);},u32=v=>{u16(v&0xffff);u16(Math.floor(v/65536)&0xffff);};
  const defs={},wr={0:u8,2:u8,0x84:u16,0x85:u32,0x86:u32,0x8c:u32},inv={0:255,2:255,0x84:0xffff,0x85:0x7fffffff,0x86:0xffffffff,0x8c:0};
  const def=(loc,glob,fields)=>{defs[loc]=fields;u8(0x40|loc);u8(0);u8(0);u16(glob);u8(fields.length);for(const [n,t] of fields){u8(n);u8(t===0||t===2?1:t===0x84?2:4);u8(t);}};
  const msg=(loc,vals)=>{u8(loc);defs[loc].forEach(([n,t],i)=>{let v=vals[i];if(v===null||v===undefined||Number.isNaN(v))v=inv[t];wr[t](Math.round(v));});};
  const r=(v,mx)=>v===null?null:Math.max(0,Math.min(mx,v));
  def(0,0,[[0,0],[1,0x84],[2,0x84],[3,0x8c],[4,0x86]]);msg(0,[4,255,1,(Date.now()%2147483647)||1,T0]);         // file_id: Aktivität
  def(1,21,[[253,0x86],[0,0],[1,0]]);msg(1,[T0,0,0]);                                                            // Timer Start
  const gps=R.world==='ulm'&&typeof ULM_DATA!=='undefined',sc=2147483648/180;                                   // Ulm: echte GPS-Spur (Karte in Strava/Garmin)
  def(2,20,[[253,0x86],[0,0x85],[1,0x85],[2,0x84],[3,2],[4,2],[5,0x86],[6,0x84],[7,0x84]]);                        // record
  for(const p of A){const ll=gps&&Number.isFinite(p.x)&&Number.isFinite(p.z)?localToLL(p.x,p.z):null;
    msg(2,[T0+p.t,ll?ll[0]*sc:null,ll?ll[1]*sc:null,r((p.h+500)*5,65534),p.hr?r(p.hr,254):null,r(p.c,254),r(p.d*100,4294967294),r(p.v*1000,65534),r(p.p,65534)]);}
  const T1=T0+A[A.length-1].t,maxP=Math.max(...A.map(p=>p.p)),maxHr=Math.max(...A.map(p=>p.hr||0));
  msg(1,[T1,0,4]);                                                                                                 // Timer Stopp
  const lapF=[[253,0x86],[0,0],[1,0],[2,0x86],[7,0x86],[8,0x86],[9,0x86],[11,0x84],[19,0x84],[20,0x84],[21,0x84],[25,0],[39,0]];
  const tt=sum.time*1000,dist=sum.dist*100,kcal=Math.round(sum.kcal),avgP=Math.round(sum.avgP||0),asc=Math.round(sum.gain||0);
  def(3,19,lapF);msg(3,[T1,9,1,T0,tt,tt,dist,kcal,avgP,maxP,asc,2,58]);
  def(4,18,[[253,0x86],[0,0],[1,0],[2,0x86],[5,0],[6,0],[7,0x86],[8,0x86],[9,0x86],[11,0x84],[16,2],[17,2],[20,0x84],[21,0x84],[22,0x84],[25,0x84],[26,0x84]]);
  msg(4,[T1,8,1,T0,2,58,tt,tt,dist,kcal,sum.avgHr||null,maxHr||null,avgP,maxP,asc,0,1]);                             // session: Radfahren, virtuell
  def(5,34,[[253,0x86],[0,0x86],[1,0x84],[2,0],[3,0],[4,0]]);msg(5,[T1,tt,1,0,26,1]);                             // activity
  const data=new Uint8Array(out),hdr=new Uint8Array(14),dv=new DataView(hdr.buffer);
  hdr[0]=14;hdr[1]=0x20;dv.setUint16(2,2132,true);dv.setUint32(4,data.length,true);hdr.set([46,70,73,84],8);dv.setUint16(12,fitCrc(hdr.subarray(0,12),0),true);
  const crc=fitCrc(data,fitCrc(hdr,0)),all=new Uint8Array(14+data.length+2);all.set(hdr);all.set(data,14);all[all.length-2]=crc&255;all[all.length-1]=crc>>8;return all;}
function fitCrc(b,crc){const T=[0,0xCC01,0xD801,0x1400,0xF001,0x3C00,0x2800,0xE401,0xA001,0x6C00,0x7800,0xB401,0x5000,0x9C01,0x8801,0x4400];
  for(const x of b){let t=T[crc&15];crc=(crc>>4)&0x0FFF;crc=crc^t^T[x&15];t=T[crc&15];crc=(crc>>4)&0x0FFF;crc=crc^t^T[(x>>4)&15];}return crc;}
function exportFit(R){R=R||curRide();const b=fitBytes(R);if(!b)return;const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([b],{type:'application/vnd.ant.fit'}));
  a.download=`KaleaRide_${new Date(R.start).toISOString().slice(0,10)}_${R.route}.fit`;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},2000);}

/* ================= Online fahren (MQTT über öffentliche WebSocket-Broker) ================= */
const NET={client:null,room:null,id:null,host:false,info:null,peers:new Map(),state:'off',hold:false,raceT0:0,fin:null,cd:0,lastPub:0,broker:'',rf:1,rg:0};
const BROKERS=['wss://broker.emqx.io:8084/mqtt','wss://broker.hivemq.com:8884/mqtt','wss://test.mosquitto.org:8081/mqtt'];
const NET_COLS=[0xeb567b,0x490cb8,0xe8463c,0x7ad35a,0xb06fe0,0xffd23f,0xff8fb8,0x2e7dd7];
function netPrefix(){return 'kaleaRide/v1/'+NET.room;}
function loadMqtt(){return new Promise((res,rej)=>{if(window.mqtt)return res();const sc=document.createElement('script');sc.src='https://unpkg.com/mqtt@4.3.7/dist/mqtt.min.js';sc.integrity='sha384-ZFaJg22VvVm4+3ZqY9eRIHGmqdEQb+c7XO+0IKspqdtPGFu6xRiPnK8xeNA//kQJ';sc.crossOrigin='anonymous';
  sc.onload=()=>res();sc.onerror=()=>rej(new Error('MQTT-Bibliothek nicht ladbar – Internet?'));document.head.appendChild(sc);});}
function netStatus(t,cls){const e=$('netState');if(e){e.textContent=t;e.className='netstate '+(cls||'');}}
function netName(){return netTxt(($('iNetName').value||'').trim(),16)||'Fahrer';}
function netCol(){return S.netCol!==undefined?S.netCol:NET_COLS[0];}
async function netConnect(){
  await loadMqtt();
  let list=BROKERS.slice();try{const b=localStorage.getItem('kalea_broker');if(b)list=[b];}catch(e){}
  for(const url of list){netStatus('Verbinde mit '+url.split('/')[2]+' …','busy');
    try{const c=await new Promise((res,rej)=>{const cl=mqtt.connect(url,{clientId:'kr_'+NET.id,clean:true,connectTimeout:7000,reconnectPeriod:3000,keepalive:20,
          will:{topic:netPrefix()+'/s/'+NET.id,payload:JSON.stringify({id:NET.id,left:true}),qos:0,retain:false}});
        const to=setTimeout(()=>{cl.end(true);rej(new Error('timeout'));},8000);
        cl.once('connect',()=>{clearTimeout(to);res(cl);});cl.once('error',e=>{clearTimeout(to);cl.end(true);rej(e);});});
      NET.broker=url;return c;}catch(e){console.warn('Broker',url,e&&e.message);}}
  throw new Error('Kein Online-Server erreichbar');}
async function netJoin(code,create){
  if(NET.client)netLeave();
  code=(code||'').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,6);if(!code){netStatus('Bitte einen Raumcode eingeben.','bad');return;}
  NET.room=code;NET.id=Math.random().toString(36).slice(2,10);NET.host=!!create;NET.peers.clear();NET.info=null;NET.fin=null;
  try{saveNetPrefs();NET.client=await netConnect();}catch(e){netStatus(e.message,'bad');NET.client=null;return;}
  const c=NET.client,P=netPrefix();
  c.on('message',(topic,buf)=>{let m;try{m=JSON.parse(buf.toString());}catch(e){return;}
    if(topic===P+'/room')onRoomInfo(m);else if(topic===P+'/ctl')onCtl(m);else if(topic.startsWith(P+'/s/'))onPeerState(m);});
  c.on('reconnect',()=>netStatus('Verbindung unterbrochen – verbinde neu …','busy'));c.on('connect',()=>{if(NET.state!=='off')netStatus('Online · Raum '+NET.room,'ok');});
  c.subscribe([P+'/room',P+'/ctl',P+'/s/+'],{qos:0});
  if(create){NET.info={host:NET.id,world:WORLD,route:ROUTE.id,rev:REV?1:0,routeName:ROUTE.name+(REV?' (umgedreht)':''),mode:$('iNetMode').value,laps:+$('iNetLaps').value,rubber:$('iNetRubber').checked,state:'lobby',v:1};publishRoom();}
  NET.state='on';netStatus('Online · Raum '+NET.room+(create?' (du bist Gastgeber)':''),'ok');
  if(!create)setTimeout(()=>{if(!NET.info&&NET.state==='on')netStatus('Raum '+NET.room+' gefunden? Noch kein Gastgeber – warte …','busy');},4000);
  $('netCode').textContent=NET.room;updateNetUi();try{localStorage.setItem('kalea_net_room',JSON.stringify({room:NET.room,host:NET.host,ts:Date.now()}));}catch(e){}
  applyBotVis();}
function publishRoom(){if(NET.client&&NET.host&&NET.info)NET.client.publish(netPrefix()+'/room',JSON.stringify(NET.info),{qos:1,retain:true});}
function netLeave(){if(!NET.client)return;try{NET.client.publish(netPrefix()+'/s/'+NET.id,JSON.stringify({id:NET.id,left:true}));if(NET.host)NET.client.publish(netPrefix()+'/room','',{retain:true});NET.client.end(false);}catch(e){}
  NET.client=null;NET.state='off';NET.hold=false;NET.rf=1;NET.rg=0;for(const p of NET.peers.values())if(p.obj)scene.remove(p.obj);NET.peers.clear();NET.info=null;
  applyBotVis();try{localStorage.removeItem('kalea_net_room');}catch(e){}netStatus('Offline','');$('netBanner').classList.add('hidden');updateNetUi();}
// Fremde Nachrichten (öffentlicher Server – jeder kann mitschreiben): nur erwartete Felder mit sauberen Werten übernehmen
const NET_MAXPEERS=30;
function netTxt(s,n){return String(s==null?'':s).replace(/[<>&"'`\\]/g,'').slice(0,n);}
function netNum(x,lo,hi,d){x=+x;return Number.isFinite(x)?clamp(x,lo,hi):d;}
function netId(x){return typeof x==='string'&&/^[a-z0-9]{1,12}$/.test(x)?x:null;}
function netRouteOk(w,r){return w==='ulm'?ULM_DATA.routes.some(x=>x.id===r):w==='kalea'&&KALEA_ROUTES.some(x=>x.id===r);}
function sameTrack(m){return m.w===WORLD&&m.r===ROUTE.id&&(m.rv||0)===(REV?1:0);}
function sameRoom(I){return I&&I.world===WORLD&&I.route===ROUTE.id&&(I.rev||0)===(REV?1:0);} // gleiche Strecke und Richtung
function onRoomInfo(m){
  if(m&&m.host){const w=m.world==='ulm'?'ulm':'kalea',rt=netTxt(m.route,24);if(!netId(m.host)||!netRouteOk(w,rt))return;
    m={host:m.host,world:w,route:rt,rev:m.rev?1:0,routeName:netTxt(m.routeName,60),mode:m.mode==='race'?'race':'group',laps:Math.round(netNum(m.laps,1,20,1)),
      rubber:!!m.rubber,state:['lobby','countdown','running','done'].includes(m.state)?m.state:'lobby',v:1};}
  if(!m||!m.host){if(!NET.host&&NET.info){netStatus('Der Gastgeber hat den Raum geschlossen.','bad');NET.info=null;NET.hold=false;updateNetUi();}return;}
  NET.info=m;if(m.host===NET.id)NET.host=true;
  const same=sameRoom(m);
  if(!same){netStatus(`Raum ${NET.room} fährt „${m.routeName}“ (${m.world==='ulm'?'Ulm':'Kalea'}) – bitte wechseln.`,'busy');}
  else netStatus('Online · Raum '+NET.room+(NET.host?' (du bist Gastgeber)':'')+' · '+(m.mode==='race'?'Rennen über '+m.laps+(m.laps>1?' Runden':' Runde'):'Gruppenfahrt'+(m.rubber?' mit Gummiband 🪢':'')),'ok');
  if(m.mode==='race'&&m.state==='lobby'&&same&&S.started&&!NET.fin){NET.hold=true;holdAtStart();}
  if(m.mode!=='race'||m.state==='done')NET.hold=false;
  updateNetUi();}
function onCtl(m){if(!m||!m.type)return;m={type:m.type,secs:netNum(m.secs,1,30,10)};
  if(m.type==='countdown'&&NET.info&&sameTrack({w:NET.info.world,r:NET.info.route})){NET.cd=performance.now()+m.secs*1000;NET.hold=true;holdAtStart();showNetBanner();}}
function onPeerState(m){if(!m||!netId(m.id)||m.id===NET.id)return;
  if(!m.left){if(!NET.peers.has(m.id)&&NET.peers.size>=NET_MAXPEERS)return;
    m={id:m.id,n:netTxt(m.n,16),col:Math.round(netNum(m.col,0,0xffffff,0x490cb8)),g:m.g===1?1:0,w:m.w==='ulm'?'ulm':'kalea',r:netTxt(m.r,24),rv:m.rv?1:0,
      d:netNum(m.d,-1000,1e7,0),v:netNum(m.v,0,40,0),p:Math.round(netNum(m.p,0,3000,0)),wkg:netNum(m.wkg,0,40,0),c:netNum(m.c,0,250,0),lap:Math.round(netNum(m.lap,0,1000,1)),fin:m.fin==null?null:netNum(m.fin,0,1e6,null)};}
  if(m.left){const p=NET.peers.get(m.id);if(p&&p.obj)scene.remove(p.obj);NET.peers.delete(m.id);updateNetUi();return;}
  let p=NET.peers.get(m.id);const now=performance.now();
  if(!p){p={id:m.id,disp:m.d,obj:null,lat:((parseInt(m.id,36)%9)-4)*0.55,phase:0,wheel:0};NET.peers.set(m.id,p);updateNetUi();}
  Object.assign(p,{n:m.n,col:m.col,w:m.w,r:m.r,d:m.d,v:m.v,p:m.p,wkg:m.wkg,cad:m.c,fin:m.fin,recv:now,lap:m.lap});
  if(sameTrack(m)&&!p.obj){p.obj=makeRider(m.col||0x490cb8,'🌐 '+(m.n||'?'),0x20232a,{pony:m.g===1});toonify(p.obj);}
  if(!sameTrack(m)&&p.obj){scene.remove(p.obj);p.obj=null;}}
function holdAtStart(){if(!S.started)return;S.dist=0;S.v=0;S.lastH=null;KOM.act=null;}
function netStep(dt,now){
  if(NET.state!=='on')return;
  {const I=NET.info,lobby=I&&I.mode==='race'&&I.state==='lobby'&&!NET.raceT0&&!NET.cd&&sameRoom(I)&&S.started;
    if(lobby&&!NET.hold){NET.hold=true;holdAtStart();}
    if(lobby&&now-(NET.lobbyMsg||0)>2000){NET.lobbyMsg=now;status(NET.host?'Rennen: Menü öffnen und „Rennen starten“ drücken, sobald alle da sind.':'Warte auf den Start durch den Gastgeber …');}
    if(!lobby&&NET.lobbyMsg){NET.lobbyMsg=0;status('');}}
  // Countdown / Start
  if(NET.cd){const left=(NET.cd-now)/1000;if(left<=0){NET.cd=0;NET.hold=false;NET.raceT0=now;NET.fin=null;S.dist=0;S.v=Math.max(S.v,0);beep(880,0.35);showNetBanner('LOS!');setTimeout(()=>$('netBanner').classList.add('hidden'),1500);
      if(NET.host&&NET.info){NET.info.state='running';publishRoom();}}
    else{showNetBanner(Math.ceil(left));if(Math.ceil(left)!==NET.lastBeep){NET.lastBeep=Math.ceil(left);if(left<=3.05)beep(440,0.15);}}}
  // Ziel
  const race=NET.info&&NET.info.mode==='race'&&NET.raceT0&&!NET.hold;
  if(race&&!NET.fin&&S.dist>=NET.info.laps*L){NET.fin=(now-NET.raceT0)/1000;beep(660,0.2);setTimeout(()=>beep(990,0.4),220);showRaceResult();}
  // Fremde Fahrer bewegen (Vorhersage + weiches Nachziehen)
  for(const p of NET.peers.values()){if(now-p.recv>12000){if(p.obj)scene.remove(p.obj);NET.peers.delete(p.id);updateNetUi();continue;}
    const tgt=p.d+p.v*(now-p.recv)/1000;p.disp+=p.v*dt;p.disp+=(tgt-p.disp)*Math.min(1,dt*2.5);if(Math.abs(tgt-p.disp)>80)p.disp=tgt;
    if(p.obj){placeRider(p.obj,p.disp,p.lat,p.v);p.obj.visible=camFade(p.obj);p.phase+=(p.cad||0)/60*Math.PI*2*dt;p.wheel+=p.v/0.335*dt;if(p.obj.position.distanceToSquared(camera.position)<200*200)animRider(p.obj,p.phase,p.wheel,{v:p.v,w:p.wkg||0,g:gradeAt(p.disp)});}}
  netRubber(dt);
  // eigenen Zustand senden (2× pro Sekunde)
  if(NET.client&&now-NET.lastPub>480){NET.lastPub=now;
    const m={id:NET.id,n:netName(),col:netCol(),g:S.sex==='w'?1:0,w:WORLD,r:ROUTE.id,rv:REV?1:0,d:Math.round(S.dist*10)/10,v:+(S.v*NET.rf).toFixed(2),p:Math.round(T.pedaling?S.power:0),wkg:+(S.power/S.mass).toFixed(1),c:Math.round(S.cadence),lap:Math.floor(S.dist/L)+1,fin:NET.fin};
    NET.client.publish(netPrefix()+'/s/'+NET.id,JSON.stringify(m),{qos:0});}
  if(now-(NET.uiT||0)>1000){NET.uiT=now;updateNetUi();}}
// Gummiband (nur Gruppenfahrt, vom Gastgeber eingeschaltet): Wer hinter der Gruppe ist, kommt pro Meter Tempo etwas
// weiter voran, wer vorne wegfährt, etwas weniger – so bleiben alle zusammen, auch mit ganz verschiedener Leistung.
// Jeder rechnet das selbst aus (Abstand zur Gruppenmitte), Trainer-Widerstand und Watt bleiben echt.
function rubberOn(){const I=NET.info;return NET.state==='on'&&I&&I.mode==='group'&&!!I.rubber&&sameRoom(I)&&!NET.hold&&!NET.cd;}
function netRubber(dt){let tgt=1,g=0;
  if(rubberOn()&&S.v>0.8){let sum=0,n=0;const now=performance.now();
    for(const p of NET.peers.values()){if(!sameTrack(p)||now-p.recv>6000||p.v<0.8)continue;const gp=p.disp-S.dist;if(Math.abs(gp)>1500)continue;sum+=gp;n++;} // Pause oder weit weg: zählt nicht
    if(n){g=sum/(n+1); // Abstand zur Gruppenmitte (du zählst mit)
      const e=Math.sign(g)*Math.max(0,Math.abs(g)-4); // nebeneinander/Windschatten: kein Eingriff
      tgt=clamp(1+e/20,0.6,1.6);}}
  NET.rf+=(tgt-NET.rf)*Math.min(1,dt*0.8);if(Math.abs(NET.rf-1)<0.002)NET.rf=1;NET.rg=g;}
function netStartRace(){if(!NET.host||!NET.info)return;NET.info.state='countdown';NET.info.mode=$('iNetMode').value;NET.info.laps=+$('iNetLaps').value;NET.info.rubber=$('iNetRubber').checked;publishRoom();
  NET.client.publish(netPrefix()+'/ctl',JSON.stringify({type:'countdown',secs:10}),{qos:1});onCtl({type:'countdown',secs:10});closeMenu();}
function netEndRide(){if(NET.client&&NET.host&&NET.info&&NET.info.mode==='race'){NET.info.state='done';publishRoom();}}
function showNetBanner(t){const b=$('netBanner');b.innerHTML=t===undefined?'':`<b>${t}</b><span>${t==='LOS!'?'Viel Erfolg!':'Rennen startet gleich'}</span>`;b.classList.remove('hidden');}
function raceRanking(){const rows=[{n:netName()+' (du)',me:true,fin:NET.fin,d:S.dist,col:netCol()}];
  for(const p of NET.peers.values())if(sameTrack(p))rows.push({n:p.n,fin:p.fin,d:p.d,col:p.col});
  return rows.sort((a,b)=>(a.fin&&b.fin)?a.fin-b.fin:a.fin?-1:b.fin?1:b.d-a.d);}
function showRaceResult(){const r=raceRanking(),b=$('komBanner');b.classList.remove('lap');
  b.innerHTML=`<div class="kb-t">ZIEL · ${ROUTE.name.toUpperCase()}</div><div class="kb-time">${fmtTime(NET.fin)}</div><div class="kb-pb new">Platz ${r.findIndex(x=>x.me)+1} von ${r.length}</div>
    <table class="kt" style="margin-top:6px;background:#fff;border-radius:8px">${r.map((x,i)=>`<tr><td>${i+1}.</td><td>${x.n}</td><td><b>${x.fin?fmtTime(x.fin):'unterwegs · '+(x.d/1000).toFixed(1)+' km'}</b></td></tr>`).join('')}</table>`;
  b.classList.remove('hidden');b.classList.remove('pop');void b.offsetWidth;b.classList.add('pop');KOM.shownT=performance.now()+6000;confetti();}
function updateNetUi(){
  const on=NET.state==='on',info=NET.info,same=sameRoom(info);
  $('netOff').classList.toggle('hidden',on);$('netOn').classList.toggle('hidden',!on);
  if(!on)return;
  $('netSwitch').classList.toggle('hidden',!info||same);
  if(info&&!NET.host){$('iNetRubber').checked=!!info.rubber;$('iNetMode').value=info.mode;}
  $('iNetRubber').disabled=!!(info&&!NET.host);$('iNetMode').disabled=!!(info&&!NET.host);
  if(info&&!same)$('netSwitch').textContent=`Zur Route „${info.routeName}“ wechseln`;
  $('netStart').classList.toggle('hidden',!(NET.host&&same));
  $('netStart').textContent=info&&info.mode==='race'?(info.state==='running'?'Rennen neu starten':'Rennen starten (10 s Countdown)'):'Gemeinsam starten (10 s Countdown)';
  const list=[...NET.peers.values()];
  $('netPeers').innerHTML=`<li><i style="background:#${netCol().toString(16).padStart(6,'0')}"></i><b>${netName()}</b> (du)${NET.host?' · Gastgeber':''}</li>`+
    list.map(p=>`<li><i style="background:#${(p.col||0).toString(16).padStart(6,'0')}"></i><b>${p.n||'?'}</b>${info&&p.id===info.host?' · Gastgeber':''} · ${sameTrack(p)?((p.d/1000).toFixed(2)+' km · '+p.p+' W'):'<em>andere Strecke</em>'}</li>`).join('');}
function saveNetPrefs(){try{localStorage.setItem('kalea_net',JSON.stringify({name:$('iNetName').value,col:netCol(),bots:$('iNetBots').checked,rubber:$('iNetRubber').checked}));}catch(e){}}
let AC=null;function beep(f,dur){try{AC=AC||new (window.AudioContext||window.webkitAudioContext)();const o=AC.createOscillator(),g=AC.createGain();o.frequency.value=f;o.type='square';g.gain.value=0.06;o.connect(g);g.connect(AC.destination);o.start();g.gain.exponentialRampToValueAtTime(0.0001,AC.currentTime+dur);o.stop(AC.currentTime+dur+0.02);}catch(e){}}
function wireNet(){
  let pr={};try{pr=JSON.parse(localStorage.getItem('kalea_net')||'{}');}catch(e){}
  $('iNetName').value=pr.name||'';S.netCol=pr.col!==undefined?pr.col:NET_COLS[Math.floor(Math.random()*NET_COLS.length)];$('iNetBots').checked=!!pr.bots;
  $('netCols').innerHTML=NET_COLS.map(c=>`<button class="colchip" data-c="${c}" style="background:#${c.toString(16).padStart(6,'0')}" aria-label="Trikotfarbe"></button>`).join('');
  markNetCols();
  document.querySelectorAll('#netCols .colchip').forEach(b=>b.onclick=()=>{S.netCol=+b.dataset.c;markNetCols();saveNetPrefs();makePlayer();});
  $('iNetName').onchange=saveNetPrefs;$('iNetBots').onchange=()=>{saveNetPrefs();applyBotVis();};
  $('netCreate').onclick=()=>{const code=Array.from({length:5},()=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random()*32)]).join('');netJoin(code,true);};
  $('netJoin').onclick=()=>netJoin($('iNetCode').value,false);
  $('netLeave').onclick=netLeave;$('netStart').onclick=netStartRace;
  $('iNetRubber').checked=pr.rubber!==false;
  $('iNetRubber').onchange=()=>{saveNetPrefs();if(NET.host&&NET.info){NET.info.rubber=$('iNetRubber').checked;publishRoom();onRoomInfo(NET.info);}};
  $('netSwitch').onclick=()=>{try{localStorage.setItem('kalea_net_room',JSON.stringify({room:NET.room,host:false,ts:Date.now()}));}catch(e){}
    {const st=revStore(),k=NET.info.world+'_'+NET.info.route;if(NET.info.rev)st[k]=1;else delete st[k];try{localStorage.setItem('kalea_rev',JSON.stringify(st));}catch(e){}}switchTo(NET.info.world,NET.info.route);};
  $('netCopy').onclick=()=>{const t=NET.room;(navigator.clipboard?navigator.clipboard.writeText(t):Promise.reject()).then(()=>{$('netCopy').textContent='Kopiert ✓';},()=>{});};
  updateNetUi();
  // nach einem Routenwechsel automatisch wieder in den Raum
  try{const r=JSON.parse(localStorage.getItem('kalea_net_room')||'null');if(r&&Date.now()-r.ts<30*60*1000){$('iNetCode').value=r.room;menuTab('mit');netJoin(r.room,!!r.host);}}catch(e){}
  if(player&&player.userData.col!==netCol())makePlayer();}
function markNetCols(){document.querySelectorAll('#netCols .colchip').forEach(b=>b.classList.toggle('on',+b.dataset.c===S.netCol));}

/* ================= Bluetooth ================= */
// GATT erlaubt je Gerät nur einen Vorgang gleichzeitig → Schreiben je Gerät der Reihe nach, aber mit Zeitlimit: Hängt ein Befehl
// (Gerät gerade weg, z. B. beim Neuverbinden der linken Click-Hälfte), blockiert er nicht alle folgenden – auch nicht die anderer Geräte.
const BLEQ=new Map(),GATT_BUSY=new Set();
function withTimeout(p,ms,what){let t;return Promise.race([p,new Promise((_,rej)=>{t=setTimeout(()=>rej(new Error(what+': keine Antwort')),ms);})]).finally(()=>clearTimeout(t));}
function bleSend(ch,data,noResp){const id=(ch.service&&ch.service.device&&ch.service.device.id)||'?';
  const run=()=>withTimeout(noResp&&ch.writeValueWithoutResponse?ch.writeValueWithoutResponse(data):(ch.writeValueWithResponse?ch.writeValueWithResponse(data):ch.writeValue(data)),4000,'Schreiben');
  const q=(BLEQ.get(id)||Promise.resolve()).then(run,run);BLEQ.set(id,q.catch(()=>{}));return q;}
function bleWrite(ch,data){return bleSend(ch,data).catch(e=>console.warn('BLE write',e));}
// Hat der Trainer Probleme, pausieren Click-Verbindungsversuche (BT_PAUSE = Zeitpunkt), damit der Trainer zuerst durchkommt
let BT_PAUSE=0;const btWait=async()=>{while(performance.now()<BT_PAUSE)await new Promise(r=>setTimeout(r,500));};
// Bluetooth-Protokoll (Menü → Fahrt → Geräte): was mit den Verbindungen passiert – zum Mitschicken bei Problemen
// Es bleibt über ein Neuladen erhalten (kalea_btlog), damit man es auch danach noch kopieren kann.
const BTLOG=(()=>{try{const a=JSON.parse(localStorage.getItem('kalea_btlog')||'[]');return Array.isArray(a)?a.slice(0,200):[];}catch(e){return [];}})();
if(BTLOG.length)BTLOG.unshift('——— App neu gestartet '+new Date().toLocaleString('de-DE')+' ———');
let btSaveT=0;
function btLog(s){BTLOG.unshift(new Date().toLocaleString('de-DE',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'})+'  '+s);if(BTLOG.length>200)BTLOG.length=200;
  const el=$('btLog');if(el)el.textContent=BTLOG.join('\n');clearTimeout(btSaveT);btSaveT=setTimeout(()=>{try{localStorage.setItem('kalea_btlog',JSON.stringify(BTLOG));}catch(e){}},500);}
addEventListener('offline',()=>btLog('Internet: weg'));addEventListener('online',()=>btLog('Internet: wieder da'));
addEventListener('visibilitychange',()=>{if(document.hidden&&S&&S.riding)btLog('App im Hintergrund (Fenster/Tab gewechselt)');});
// Verbindungsaufbau je Gerät nur einmal gleichzeitig (automatisch, von Hand und Neuverbinden kamen sich sonst in die Quere)
async function oneAtATime(dev,fn,ms){const id=(dev&&dev.id)||'?';if(GATT_BUSY.has(id)){const e=new Error('Verbindung läuft schon');e.busy=true;throw e;}
  GATT_BUSY.add(id);try{return await withTimeout(fn(),ms||25000,'Verbinden');}
  catch(e){if(!e.busy&&/keine Antwort/.test(e.message))try{dev.gatt.disconnect();}catch(x){} throw e;} // hängenden Versuch abbrechen – er blockiert sonst Bluetooth für alle Geräte
  finally{GATT_BUSY.delete(id);}}
// Benachrichtigungen: beim Neuverbinden den alten Empfänger ersetzen statt einen weiteren anzuhängen
function onNotify(ch,fn){if(ch._krFn)ch.removeEventListener('characteristicvaluechanged',ch._krFn);ch._krFn=fn;ch.addEventListener('characteristicvaluechanged',fn);}
function setDot(k,state,text){$('d'+k).className='dot '+state;$('s'+k).textContent=text;}
function status(msg){$('status').textContent=msg||'';}

// ---- Trainer ----
// FTMS (Standard fast aller aktuellen Trainer: Wahoo KICKR/CORE/SNAP, Tacx Neo/Flux/Flow, Elite Suito/Direto/Justo, Saris H3 …),
// sonst Tacx mit FE-C über Bluetooth (ANT+-Nachrichten im Tacx-Dienst), ältere Wahoo-Trainer (eigener Steuerkanal im
// Cycling-Power-Dienst) oder nur ein Leistungsmesser (Rolle ohne Steuerung: Tempo wird aus den Watt berechnet).
const T={speed:null,speedAt:0,acc:0,hasCad:false,cadAt:0,pedaling:true,coastT:0,startT:-1e9,startSoft:0,dev:null,cp:null,mode:null,lastData:0,lastSent:null,lastSendT:0,crank:null,retries:0,circ:2.096};
const FEC_SVC='6e40fec1-b5a3-f393-e0a9-e50e24dcca9e',FEC_NOTIFY='6e40fec2-b5a3-f393-e0a9-e50e24dcca9e',FEC_WRITE='6e40fec3-b5a3-f393-e0a9-e50e24dcca9e',WAHOO_CP='a026e005-0a7d-4ab3-97fa-f1500f9feb8b';
const TR_KIND={ftms:'steuerbar (FTMS)',fec:'steuerbar (Tacx FE-C)',wahoo:'steuerbar (Wahoo)',cps:'nur Leistungsdaten – Widerstand nicht steuerbar'};
async function connectTrainer(){
  if(!navigator.bluetooth)return;
  try{setDot('Trainer','busy','Gerät auswählen …');
    T.dev=await navigator.bluetooth.requestDevice({filters:[{services:[0x1826]},{services:[0x1818]},{services:[FEC_SVC]},{namePrefix:'KICKR'},{namePrefix:'Tacx'}],optionalServices:[0x1826,0x1818,FEC_SVC]});
    if(!T.dev._kl){T.dev._kl=1;T.dev.addEventListener('gattserverdisconnected',onTrainerLost);}await setupTrainer();
  }catch(e){if(e.busy){setDot('Trainer','busy','Verbindet gerade …');return;}setDot('Trainer','off','Nicht verbunden'+(e.name==='NotFoundError'?'':' – '+e.message));T.dev=null;}
}
// FE-C: ANT+-Datenseite (8 Bytes) als „bestätigte Nachricht“ an Kanal 5: A4 · Länge 9 · 4F · 05 · Seite · Prüfsumme (XOR)
function fecMsg(page){const m=[0xA4,0x09,0x4F,0x05,...page];m.push(m.reduce((a,b)=>a^b,0));return new Uint8Array(m);}
function fecUser(){const w=Math.round(S.mass*100),bk=Math.round(PHYS.bike/0.05),d=T.circ/Math.PI,dcm=Math.floor(d*100),off=clamp(Math.round((d*100-dcm)*10),0,10);
  return [0x37,w&255,w>>8,0xFF,(off&15)|((bk&15)<<4),(bk>>4)&255,dcm,0x00];} // Gewicht, Radgewicht, Raddurchmesser (Umfang ≈ 2096 mm)
function wahooSim(cw){const w=Math.round((S.mass+PHYS.bike)*100),r=Math.round(0.004*10000),c=Math.round((cw||0)*1000);return new Uint8Array([0x43,w&255,w>>8,r&255,r>>8,c&255,c>>8]);}
function chWrite(ch,data){return bleSend(ch,data,T.mode==='fec'&&ch.properties&&ch.properties.writeWithoutResponse);}
function setupTrainer(){return oneAtATime(T.dev,setupTrainerNow);}
async function setupTrainerNow(){
  btLog('Trainer: verbinde '+(T.dev.name||''));setDot('Trainer','busy','Verbinde …');T.busy=false;T.pending=null;
  T.step='Verbinden';const server=await T.dev.gatt.connect(),svc=async u=>{try{return await server.getPrimaryService(u);}catch(e){return null;}};T.step='Dienste suchen';
  T.cp=null;T.mode=null;T.noSim=false;T.lastCw=null;T.pendingCfg=null;T.wheel=null;
  const ftms=await svc(0x1826);
  if(ftms){
    T.step='Daten abonnieren';const ibd=await ftms.getCharacteristic(0x2AD2);await ibd.startNotifications();T.step='Steuerung übernehmen';
    onNotify(ibd,e=>parseIBD(e.target.value));T.dataCh=ibd;T.mode='ftms';
    try{const cp=await ftms.getCharacteristic(0x2AD9);await cp.startNotifications();
      onNotify(cp,e=>onCP(e.target.value));T.cp=cp;
      await bleWrite(cp,new Uint8Array([0x00]));await bleWrite(cp,new Uint8Array([0x07]));T.lastSent=null;
    }catch(e){T.cp=null;console.warn(e);}
    // Fähigkeiten (z. B. Ausrollen/Kalibrieren, Steigungssimulation) und Statusmeldungen des Trainers
    try{const fe=await ftms.getCharacteristic(0x2ACC),v=await fe.readValue();T.feat=v.getUint32(0,true);T.tfeat=v.byteLength>=8?v.getUint32(4,true):0;}catch(e){T.tfeat=null;}
    try{const rr=await ftms.getCharacteristic(0x2AD6),v=await rr.readValue();T.rmin=v.getInt16(0,true);T.rmax=v.getInt16(2,true);}catch(e){T.rmin=0;T.rmax=100;}
    if(T.tfeat&&!(T.tfeat&(1<<13))&&(T.tfeat&(1<<2)))T.noSim=true; // kann keine Steigung, nur Widerstandsstufen
    try{const st=await ftms.getCharacteristic(0x2ADA);await st.startNotifications();onNotify(st,e=>onFtmsStatus(e.target.value));}catch(e){}
  }else{
    const fec=await svc(FEC_SVC),cps=await svc(0x1818);
    if(cps){try{const ch=await cps.getCharacteristic(0x2A63);await ch.startNotifications();onNotify(ch,e=>parseCPS(e.target.value));T.dataCh=ch;T.mode='cps';}catch(e){}}
    if(fec){try{const wr=await fec.getCharacteristic(FEC_WRITE);T.cp=wr;T.mode='fec';
        try{const rd=await fec.getCharacteristic(FEC_NOTIFY);await rd.startNotifications();onNotify(rd,e=>parseFEC(e.target.value));T.dataCh=rd;}catch(e){}
        await chWrite(wr,fecMsg(fecUser()));}catch(e){T.cp=null;if(T.mode==='fec')T.mode=cps?'cps':null;console.warn('FE-C',e);}}
    else if(cps){try{const wc=await cps.getCharacteristic(WAHOO_CP);await wc.startNotifications();T.cp=wc;T.mode='wahoo';
        try{await chWrite(wc,new Uint8Array([0x20,0xEE,0xFC]));}catch(e){} // Freischalten (ältere Firmware)
      }catch(e){T.cp=null;}}
    if(!T.mode){try{server.disconnect();}catch(e){}throw new Error('Kein bekannter Trainer-Dienst gefunden');}
  }
  T.lastSent=null;T.lastErg=null;T.retries=0;T.lastData=performance.now();T.stale=0;rememberDev('trainer',T.dev);btLog('Trainer: verbunden ('+T.mode+(T.cp?', steuerbar':', nur Daten')+')');
  setDot('Trainer','on',(T.dev.name||'Trainer')+' · '+(T.cp?TR_KIND[T.mode]:TR_KIND.cps)+(T.noSim?' · nur Widerstandsstufen':''));status('');
  $('calibRow').classList.toggle('hidden',!(T.cp&&T.mode==='ftms'));sendResistance(true);
}
// Trainer weg: bis zu 10 min immer wieder versuchen (anfangs schnell, dann alle 10 s) – nur eine Schleife gleichzeitig
async function onTrainerLost(){if(T.reconn||!T.dev)return;T.reconn=true;BT_PAUSE=performance.now()+20000;btLog('Trainer: Verbindung weg'+(T.dev.gatt&&T.dev.gatt.connected?' (laut Browser noch verbunden)':''));T.cp=null;T.busy=false;T.pending=null;T.pendingCfg=null;
  setDot('Trainer','busy','Verbindung verloren – verbinde neu …');status('Trainer getrennt – Neuverbindung …');
  const dev=T.dev,t0=Date.now();
  for(let i=0;T.dev===dev&&Date.now()-t0<10*60000;i++){await new Promise(r=>setTimeout(r,Math.min(10000,1500+i*1500)));
    if(T.dev!==dev)break;if(dev.gatt.connected&&T.cp)break;
    if(i%3===2){btLog('Trainer: Versuch '+(i+1)+' – vorher sauber trennen');try{dev.gatt.disconnect();}catch(e){}await new Promise(r=>setTimeout(r,800));}
    try{await setupTrainer();T.reconn=false;btLog('Trainer: wieder da nach '+Math.round((Date.now()-t0)/1000)+' s');toast('🔗 Trainer wieder verbunden');return;}
    catch(e){btLog('Trainer: Versuch '+(i+1)+' fehlgeschlagen ('+(T.step||'?')+') – '+(e.name&&e.name!=='Error'?e.name+': ':'')+e.message);}}
  T.reconn=false;if(T.dev===dev&&!T.cp){btLog('Trainer: aufgegeben nach 10 min');setDot('Trainer','off','Getrennt – bitte neu verbinden');status('Trainer getrennt.');}}
// Falls das Trenn-Ereignis einmal nicht kommt: Verbindung weg, aber keine Neuverbindung im Gang → anstoßen
setInterval(()=>{if(T.dev&&T.mode&&!T.reconn&&!GATT_BUSY.has(T.dev.id)&&T.dev.gatt&&!T.dev.gatt.connected)onTrainerLost();},5000);
// Raddrehzahl vom Trainer (m/s) mit geglätteter Beschleunigung (für Gang-Messung und Tritt-Erkennung)
function trSpeed(nv){const nt=performance.now();
  if(T.speed!==null&&nt-T.speedAt>50&&nt-T.speedAt<2000){const a=(nv-T.speed)/((nt-T.speedAt)/1000);T.acc=T.acc*0.6+a*0.4;}T.speed=nv;T.speedAt=nt;}
function trPower(w){T.power=w;if(!pmActive())S.power=w;}
function trCad(c){if(CS.dev||pmCad())return;S.cadence=c;T.hasCad=true;T.cadAt=performance.now();}
function parseIBD(dv){try{let o=0;const f=dv.getUint16(o,true);o+=2;
  if(!(f&1)){trSpeed(dv.getUint16(o,true)/360);o+=2;} if(f&2)o+=2;
  if(f&4){trCad(dv.getUint16(o,true)/2);o+=2;}
  if(f&8)o+=2; if(f&16)o+=3; if(f&32)o+=2;
  if(f&64){trPower(Math.max(0,dv.getInt16(o,true)));o+=2;}
  if(f&128)o+=2; if(f&256)o+=5;
  if(f&512){const hr=dv.getUint8(o);o+=1;if(hr>0&&!HR.dev)S.hr=hr;}
  T.lastData=performance.now();}catch(e){}}
// Cycling Power (Leistungsmesser oder ältere Wahoo-Trainer): Leistung, Radumdrehungen (→ Tempo), Kurbelumdrehungen (→ Trittfrequenz)
function cpsParse(dv,st,onPow,onCad,onSpeed){let o=0;const f=dv.getUint16(o,true);o+=2;onPow(Math.max(0,dv.getInt16(o,true)));o+=2;
  if(f&1)o+=1;if(f&4)o+=2;
  if(f&16){const rev=dv.getUint32(o,true),tm=dv.getUint16(o+4,true);o+=6;
    if(onSpeed){if(st.wheel){const dr=rev-st.wheel.rev,dt=((tm-st.wheel.tm+65536)%65536)/2048;if(dr>=0&&dr<50&&dt>0)onSpeed(dr*T.circ/dt);else if(performance.now()-st.wheel.at>2500)onSpeed(0);}
      if(!st.wheel||rev!==st.wheel.rev)st.wheel={rev,tm,at:performance.now()};}}
  if(f&32){const rev=dv.getUint16(o,true),tm=dv.getUint16(o+2,true);
    if(st.crank){const dr=(rev-st.crank.rev+65536)%65536,dt=((tm-st.crank.tm+65536)%65536)/1024;
      if(dt>0)onCad(clamp(dr/dt*60,0,200));else if(performance.now()-st.crank.at>2500)onCad(0);}
    if(!st.crank||rev!==st.crank.rev)st.crank={rev,tm,at:performance.now()};}}
function parseCPS(dv){try{cpsParse(dv,T,trPower,trCad,trSpeed);T.lastData=performance.now();}catch(e){}}
// FE-C-Datenseiten vom Trainer: 0x10 allgemein (Tempo 0,001 m/s), 0x19 Trainer (Trittfrequenz, Leistung 12 Bit)
function parseFEC(dv){try{const b=new Uint8Array(dv.buffer,dv.byteOffset,dv.byteLength),o=b[0]===0xA4?4:0;if(b.length<o+8)return;
  if(b[o]===0x10){const v=(b[o+4]|b[o+5]<<8)/1000;trSpeed(v);if(b[o+6]&&b[o+6]!==0xFF&&!HR.dev)S.hr=b[o+6];}
  else if(b[o]===0x19){if(b[o+2]!==0xFF)trCad(b[o+2]);const w=b[o+5]|(b[o+6]&15)<<8;if(w!==0xFFF)trPower(w);}
  T.lastData=performance.now();}catch(e){}}
function onCP(dv){const b=new Uint8Array(dv.buffer,dv.byteOffset,dv.byteLength);
  if(b[0]===0x80&&b[1]===0x13){calibAnswer(b);return;}
  if(b[0]===0x80&&b[1]===0x11&&b[2]===0x02&&!T.noSim){T.noSim=true;setDot('Trainer','on',(T.dev&&T.dev.name||'Trainer')+' · '+TR_KIND.ftms+' · nur Widerstandsstufen');}
  if(b[0]===0x80&&b[2]!==0x01)console.warn('FTMS Control Point: Befehl 0x'+b[1].toString(16)+' Ergebnis '+b[2]);}
// ---- Kalibrieren (Ausrollen / Spin-down, FTMS-Befehl 0x13) ----
// Ablauf laut FTMS: Start → Trainer nennt Zieltempo → hochtreten → „Aufhören zu treten“ → ausrollen → Erfolg/Fehler
const CAL={state:'',lo:0,hi:0,t:0};
function calibSupported(){return T.tfeat===null||T.tfeat===undefined?null:!!(T.tfeat&(1<<15));}
function calibUi(msg,cls){$('vCalib').innerHTML=msg;$('vCalib').className='calib '+(cls||'');}
async function calibStart(){if(!T.cp||T.mode!=='ftms'){calibUi('Erst den Trainer verbinden.','bad');return;}
  if(calibSupported()===false)calibUi('Dein Trainer meldet kein Ausrollen über die Standard-Schnittstelle – ich versuche es trotzdem …');
  CAL.state='ask';CAL.t=performance.now();T.calib=true;
  try{await bleWrite(T.cp,new Uint8Array([0x13,0x01]));}catch(e){calibFail('Befehl ging nicht durch: '+e.message);return;}
  setTimeout(()=>{if(CAL.state==='ask')calibFail('Der Trainer antwortet nicht auf den Kalibrier-Befehl.');},5000);}
function calibAnswer(b){if(CAL.state!=='ask')return;
  if(b[2]!==0x01){calibFail(b[2]===0x02?'Dein Trainer kann das Ausrollen nicht über die Standard-Schnittstelle.':'Der Trainer lehnt das Ausrollen gerade ab (Code '+b[2]+').');return;}
  CAL.lo=b.length>=5?(b[3]|b[4]<<8)/100:0;CAL.hi=b.length>=7?(b[5]|b[6]<<8)/100:0;CAL.state='speed';calibTick();}
function onFtmsStatus(dv){const b=new Uint8Array(dv.buffer,dv.byteOffset,dv.byteLength);if(b[0]!==0x14||!CAL.state)return;
  if(b[1]===0x04){CAL.state='coast';calibTick();}
  else if(b[1]===0x02){CAL.state='';T.calib=false;calibUi('✓ <b>Kalibrierung erfolgreich.</b> Weiter geht’s – der Widerstand ist wieder aktiv.','ok');sendResistance(true);}
  else if(b[1]===0x03)calibFail('Ausrollen fehlgeschlagen – bitte noch einmal: gleichmäßig hochtreten und dann ganz still halten.');}
function calibTick(){if(!CAL.state)return;const v=(T.speed||0)*3.6;
  if(CAL.state==='speed')calibUi(`Tritt locker auf <b>${CAL.hi?Math.ceil(CAL.hi+1):35} km/h</b> oder schneller (jetzt ${v.toFixed(0)} km/h) – dann sagt der Trainer, wann du aufhören sollst.`);
  else if(CAL.state==='coast')calibUi(`<b>Jetzt aufhören zu treten</b> und das Rad ausrollen lassen (jetzt ${v.toFixed(0)} km/h) …`);
  if(performance.now()-CAL.t>120000){calibFail('Zeit abgelaufen.');return;}
  setTimeout(calibTick,400);}
function calibFail(msg){CAL.state='';T.calib=false;try{if(T.cp)bleWrite(T.cp,new Uint8Array([0x13,0x02]));}catch(e){}
  calibUi(msg+'<br><small>Sonst in der App des Herstellers kalibrieren – beim KICKR CORE in der Wahoo-App (Gerät → Kalibrieren / „Advanced Spindown“). Nötig ist das nur, wenn die Watt deutlich von deinem Powermeter abweichen.</small>','bad');sendResistance(true);}
function sendResistance(force){
  if(!T.cp||!S.riding||S.paused||T.calib)return;
  const now=performance.now(),M=T.mode;
  if(ergActive()){const tw=clamp(targetWatts(),0,2000);
    if(!force&&T.lastErg===tw&&now-T.lastSendT<3000)return;
    T.pending=M==='fec'?fecMsg([0x31,0xFF,0xFF,0xFF,0xFF,0xFF,(tw*4)&255,(tw*4)>>8]):M==='wahoo'?new Uint8Array([0x42,tw&255,tw>>8]):(()=>{const b=new DataView(new ArrayBuffer(3));b.setUint8(0,0x05);b.setInt16(1,tw,true);return new Uint8Array(b.buffer);})();
    T.lastErg=tw;T.lastSent=null;T.lastCw=null;T.lastSendT=now;pumpTrainer();return;}
  T.lastErg=null;
  const cmd=trainerGradeCmd();
  {const dg=T.lastSent===null?1:Math.abs(cmd.grade-T.lastSent),gap=now-T.lastSendT;if(!force&&gap<5000&&(dg<0.0008||(dg<0.004&&gap<2000)||(dg<0.02&&gap<1000)))return;}
  if(M==='fec'||M==='wahoo'){ // Luftwiderstand (nur normale Kassette) und Gewicht getrennt einstellen, dann die Steigung
    if(T.lastCw===null||Math.abs(cmd.cw-T.lastCw)>0.02){T.lastCw=cmd.cw;T.pendingCfg=M==='fec'?fecMsg([0x32,0xFF,0xFF,0xFF,0xFF,Math.round(cmd.cw*100),0x7F,0x64]):wahooSim(cmd.cw);}
    if(M==='fec'){const g=clamp(Math.round((cmd.grade*100+200)*100),0,40000);T.pending=fecMsg([0x33,0xFF,0xFF,0xFF,0xFF,g&255,g>>8,clamp(Math.round(cmd.crr/0.00005),0,254)]);}
    else{const g=clamp(Math.round((cmd.grade+1)*32768),0,65535);T.pending=new Uint8Array([0x46,g&255,g>>8]);}}
  else if(T.noSim){ // FTMS ohne Steigungssimulation: Steigung grob auf die Widerstandsstufen des Trainers abbilden (−2 % … +12 %)
    const f=clamp((cmd.grade*100+2)/14,0,1),lv=Math.round(T.rmin+(T.rmax-T.rmin)*f);
    T.pending=T.rmax>255?new Uint8Array([0x04,lv&255,(lv>>8)&255]):new Uint8Array([0x04,clamp(lv,0,255)]);}
  else{const buf=new DataView(new ArrayBuffer(7));buf.setUint8(0,0x11);buf.setInt16(1,0,true);
    buf.setInt16(3,clamp(Math.round(cmd.grade*10000),-32768,32767),true);buf.setUint8(5,Math.round(cmd.crr*10000));buf.setUint8(6,Math.round(cmd.cw*100));
    T.pending=new Uint8Array(buf.buffer);}
  T.lastSent=cmd.grade;T.lastSendT=now;pumpTrainer();
}
// Nur der jeweils neueste Befehl wird gesendet: schnelle Schaltvorgänge stauen sich nicht in einer Warteschlange.
// Einstellungen (Gewicht, Luftwiderstand) gehen vorher raus.
async function pumpTrainer(){
  if(T.busy||!(T.pending||T.pendingCfg)||!T.cp)return;T.busy=true;let data;if(T.pendingCfg){data=T.pendingCfg;T.pendingCfg=null;}else{data=T.pending;T.pending=null;}
  try{await chWrite(T.cp,data);T.wErr=0;}catch(e){T.wErr=(T.wErr||0)+1;if(T.wErr<=3||T.wErr%20===0)btLog('Trainer: Befehl nicht angekommen ('+T.wErr+'×) – '+e.message);}
  await new Promise(r=>setTimeout(r,150)); // kurze Pause zwischen zwei Befehlen – manche Trainer verschlucken sich sonst
  T.busy=false;if(T.pending||T.pendingCfg)pumpTrainer();}
setInterval(()=>sendResistance(false),400);
// Daten-Wächter: Laut Browser verbunden, aber der Trainer schickt nichts mehr (die App zeigte dann 0 W und blieb so) →
// erst die Datenmeldungen neu abonnieren, hilft das nicht, die Verbindung neu aufbauen. Nur während der Fahrt und wenn das
// Schwungrad zuletzt noch lief (manche Trainer schweigen im Stand).
setInterval(async()=>{if(!T.dev||!T.mode||T.reconn||!S.riding||S.paused||GATT_BUSY.has(T.dev.id)||!T.dev.gatt||!T.dev.gatt.connected)return;
  const age=performance.now()-(T.lastData||0);
  if(age<4000||!(T.speed>0.8)){T.stale=0;return;}
  T.stale=(T.stale||0)+1;
  if(T.stale===1){BT_PAUSE=performance.now()+20000;for(const p of Z.pads)if(!p.connected&&GATT_BUSY.has(p.dev.id)){btLog('Click: hängenden Verbindungsversuch abgebrochen (Trainer hat Vorrang)');try{p.dev.gatt.disconnect();}catch(e){}}}
  if(T.stale===1&&T.dataCh){btLog('Trainer: seit '+Math.round(age/1000)+' s keine Daten – Meldungen neu abonnieren');status('Trainer schickt keine Daten – verbinde neu …');
    try{await withTimeout((T.dataCh.stopNotifications?T.dataCh.stopNotifications().catch(()=>{}):Promise.resolve()).then(()=>T.dataCh.startNotifications()),5000,'Abonnieren');}catch(e){btLog('Trainer: '+e.message);}}
  else if(T.stale>=3){btLog('Trainer: weiter keine Daten – Verbindung neu aufbauen');T.stale=0;try{T.dev.gatt.disconnect();}catch(e){}onTrainerLost();}},2500);

// ---- Trittfrequenz-Sensor (optional, Cycling Speed & Cadence) ----
const CS={dev:null,crank:null};
async function connectCad(){if(!navigator.bluetooth)return;
  try{setDot('Cad','busy','Gerät auswählen …');CS.dev=await navigator.bluetooth.requestDevice({filters:[{services:['cycling_speed_and_cadence']}]});await setupCad();
  }catch(e){if(e.busy)return;CS.dev=null;setDot('Cad','off','Nicht verbunden');}}
function setupCad(){return oneAtATime(CS.dev,setupCadNow);}
async function setupCadNow(){
    const sv=await CS.dev.gatt.connect(),svc=await sv.getPrimaryService('cycling_speed_and_cadence'),ch=await svc.getCharacteristic('csc_measurement');
    await ch.startNotifications();onNotify(ch,e=>parseCSC(e.target.value));
    if(!CS.dev._kl){CS.dev._kl=1;CS.dev.addEventListener('gattserverdisconnected',()=>{setDot('Cad','off','Getrennt');CS.dev=null;CS.crank=null;});}
    setDot('Cad','on',CS.dev.name||'Trittfrequenz-Sensor');rememberDev('cad',CS.dev);}
function parseCSC(dv){try{const f=dv.getUint8(0);let o=1;if(f&1)o+=6;
  if(f&2){const rev=dv.getUint16(o,true),tm=dv.getUint16(o+2,true),now=performance.now();
    if(CS.crank){const dr=(rev-CS.crank.rev+65536)%65536,dt=((tm-CS.crank.tm+65536)%65536)/1024;
      if(dr>0&&dt>0){S.cadence=clamp(dr/dt*60,0,200);CS.crank={rev,tm,at:now};}
      else if(now-CS.crank.at>2000)S.cadence=0;}
    else CS.crank={rev,tm,at:now};
    T.hasCad=true;T.cadAt=now;}}catch(e){}}

// ---- Powermeter (optional): Pedale/Kurbel; dann regelt der Trainer nur den Widerstand ----
const PM={dev:null,crank:null};
function pmActive(){return !!(PM.dev&&S.pmUse&&performance.now()-(PM.at||0)<4000);}
function pmCad(){return pmActive()&&PM.crank&&performance.now()-PM.crank.at<4000;}
async function connectPm(){if(!navigator.bluetooth)return;
  try{setDot('Pm','busy','Gerät auswählen …');PM.dev=await navigator.bluetooth.requestDevice({filters:[{services:['cycling_power']}]});await setupPm();
  }catch(e){if(e.busy)return;PM.dev=null;setDot('Pm','off','Nicht verbunden');}}
function setupPm(){return oneAtATime(PM.dev,setupPmNow);}
async function setupPmNow(){
    if(T.dev&&PM.dev.id===T.dev.id){PM.dev=null;setDot('Pm','off','Das ist der Trainer – bitte den Powermeter wählen');throw new Error('same');}
    const s=await PM.dev.gatt.connect(),svc=await s.getPrimaryService('cycling_power'),ch=await svc.getCharacteristic('cycling_power_measurement');
    await ch.startNotifications();onNotify(ch,e=>{try{PM.at=performance.now();
      cpsParse(e.target.value,PM,w=>{PM.power=w;if(S.pmUse)S.power=w;},c=>{if(S.pmUse&&!CS.dev){S.cadence=c;T.hasCad=true;T.cadAt=performance.now();}},null);}catch(x){}});
    if(!PM.dev._kl){PM.dev._kl=1;PM.dev.addEventListener('gattserverdisconnected',()=>{setDot('Pm','off','Getrennt');PM.dev=null;PM.crank=null;$('pmUseRow').classList.add('hidden');});}
    setDot('Pm','on',PM.dev.name||'Powermeter');rememberDev('pm',PM.dev);$('pmUseRow').classList.remove('hidden');}

// ---- Pulsgurt ----
const HR={dev:null};
async function connectHr(){if(!navigator.bluetooth)return;
  try{setDot('Hr','busy','Gerät auswählen …');HR.dev=await navigator.bluetooth.requestDevice({filters:[{services:['heart_rate']}]});await setupHr();
  }catch(e){if(e.busy)return;HR.dev=null;setDot('Hr','off','Nicht verbunden');}}
function setupHr(){return oneAtATime(HR.dev,setupHrNow);}
async function setupHrNow(){
    const s=await HR.dev.gatt.connect(),svc=await s.getPrimaryService('heart_rate'),ch=await svc.getCharacteristic('heart_rate_measurement');
    await ch.startNotifications();onNotify(ch,e=>{const v=e.target.value,f=v.getUint8(0);S.hr=f&1?v.getUint16(1,true):v.getUint8(1);});
    if(!HR.dev._kl){HR.dev._kl=1;HR.dev.addEventListener('gattserverdisconnected',()=>{setDot('Hr','off','Getrennt');HR.dev=null;S.hr=0;});}
    setDot('Hr','on',HR.dev.name||'Pulsgurt');rememberDev('hr',HR.dev);}

// ---- Geräte merken und beim Start selbst verbinden ----
// Web Bluetooth zeigt beim ersten Mal immer ein Auswahlfenster. Danach liefert navigator.bluetooth.getDevices() die erlaubten
// Geräte; sobald eines funkt (watchAdvertisements), verbindet die App ohne Zutun. Chrome braucht dafür ggf. eine Einstellung.
const AUTO={state:'',busy:new Set()};
function devStore(){try{return JSON.parse(localStorage.getItem('kalea_devs')||'{}');}catch(e){return {};}}
function rememberDev(role,dev){if(!dev)return;const st=devStore(),e={id:dev.id,name:dev.name||''};
  if(role==='click'){st.click=(st.click||[]).filter(x=>x.id!==dev.id&&!(x.name===e.name&&x.id===''));st.click.push(e);st.click=st.click.slice(-2);}else st[role]=e;
  try{localStorage.setItem('kalea_devs',JSON.stringify(st));}catch(x){}checkAutoDone();}
function rememberedList(){const st=devStore(),w=[];if(st.trainer)w.push(['trainer',st.trainer]);for(const c of st.click||[])w.push(['click',c]);if(st.cad)w.push(['cad',st.cad]);if(st.hr)w.push(['hr',st.hr]);if(st.pm)w.push(['pm',st.pm]);return w;}
const ROLE_DOT={trainer:'Trainer',click:'Click',cad:'Cad',hr:'Hr',pm:'Pm'},ROLE_NAME={trainer:'Trainer',click:'Click-Schalter',cad:'Trittfrequenz-Sensor',hr:'Pulsgurt',pm:'Powermeter'};
function roleConnected(role,dev){if(role==='trainer')return !!(T.dev&&T.lastData&&performance.now()-T.lastData<5000);if(role==='hr')return !!HR.dev;if(role==='cad')return !!CS.dev;if(role==='pm')return !!PM.dev;
  return Z.pads.some(p=>p.connected&&(!dev||p.dev.id===dev.id));}
async function connectRole(role,dev){
  if(role==='trainer'){if(T.dev&&T.dev!==dev)return;T.dev=dev;if(!dev._kl){dev._kl=1;dev.addEventListener('gattserverdisconnected',onTrainerLost);}await setupTrainer();}
  else if(role==='hr'){if(HR.dev&&HR.dev!==dev)return;HR.dev=dev;try{await setupHr();}catch(e){HR.dev=null;throw e;}}
  else if(role==='cad'){if(CS.dev&&CS.dev!==dev)return;CS.dev=dev;try{await setupCad();}catch(e){CS.dev=null;throw e;}}
  else if(role==='pm'){if(PM.dev&&PM.dev!==dev)return;PM.dev=dev;try{await setupPm();}catch(e){PM.dev=null;throw e;}}
  else{let pad=Z.pads.find(p=>p.dev.id===dev.id);if(pad&&pad.connected)return;
    if(!pad){pad={dev,bits:0,prev:{plus:false,minus:false},version:null,connected:false,buttons:0};Z.pads.push(pad);dev.addEventListener('gattserverdisconnected',()=>onClickLost(pad));}
    try{await setupClick(pad);}catch(e){if(!e.busy)Z.pads=Z.pads.filter(p=>p!==pad||p.connected);throw e;}}}
async function autoConnect(){const want=rememberedList();
  if(!want.length||!S.autoDev){AUTO.state=want.length?'off':'';updateAutoUi();return;}
  if(!navigator.bluetooth||!navigator.bluetooth.getDevices){AUTO.state='unsupported';updateAutoUi();return;}
  let devs=[];try{devs=await navigator.bluetooth.getDevices();}catch(e){}
  let n=0;for(const [role,e] of want){const dev=devs.find(d=>d.id===e.id);if(!dev)continue;n++;autoOne(role,dev);}
  AUTO.state=n?'search':'noperm';updateAutoUi();}
async function autoOne(role,dev){if(AUTO.busy.has(dev.id))return;AUTO.busy.add(dev.id);const k=ROLE_DOT[role];
  setDot(k,'busy','Suche '+(dev.name||ROLE_NAME[role])+' … (einschalten bzw. kurz treten)');
  const t0=Date.now();
  let trying=false,lastTry=0; // Geräte funken mehrmals pro Sekunde – höchstens ein Versuch gleichzeitig, frühestens alle 4 s
  const tryNow=async()=>{if(roleConnected(role,dev))return true;if(trying||Date.now()-lastTry<4000)return false;trying=true;lastTry=Date.now();
    try{await connectRole(role,dev);return true;}catch(e){setDot(k,'busy','Suche '+(dev.name||ROLE_NAME[role])+' …');return false;}finally{trying=false;}};
  try{
    if(dev.watchAdvertisements){ // erst verbinden, wenn das Gerät in Reichweite funkt
      await new Promise(res=>{const ac=new AbortController(),stop=()=>{try{ac.abort();}catch(e){}res();};
        const to=setTimeout(stop,10*60000);
        dev.addEventListener('advertisementreceived',async()=>{if(await tryNow()){clearTimeout(to);stop();}},{signal:ac.signal});
        dev.watchAdvertisements({signal:ac.signal}).catch(async()=>{clearTimeout(to);for(;Date.now()-t0<5*60000;){if(await tryNow())break;await new Promise(r=>setTimeout(r,5000));}res();});});}
    else for(;Date.now()-t0<5*60000;){if(await tryNow())break;await new Promise(r=>setTimeout(r,5000));}
  }finally{AUTO.busy.delete(dev.id);if(!roleConnected(role,dev)&&role!=='click')setDot(k,'off','Nicht gefunden – Gerät einschalten und „Verbinden“ tippen');}
  checkAutoDone();}
// alle gemerkten Geräte da → Geräte-Fenster beim Start von selbst schließen
function checkAutoDone(){if(AUTO.state!=='search')return;const want=rememberedList();
  if(want.every(([r,e])=>roleConnected(r,{id:e.id}))){AUTO.state='done';updateAutoUi();
    if(!$('devDlg').classList.contains('hidden')){closeDevices();toast('🔗 Automatisch verbunden: '+[...new Set(want.map(([r])=>ROLE_NAME[r]))].join(', '));}}}
function updateAutoUi(){const el=$('vAutoDev');if(!el)return;const n=rememberedList().length,ios=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  $('bForgetDev').classList.toggle('hidden',!n);
  el.innerHTML=!n?'Verbinde deine Geräte einmal von Hand – danach merkt sich die App sie.':
    AUTO.state==='off'?'Ausgeschaltet.':
    AUTO.state==='search'?'Suche deine Geräte … einschalten bzw. kurz treten, dann verbinden sie sich von selbst.':
    AUTO.state==='done'?'✓ Alle gemerkten Geräte verbunden.':
    AUTO.state==='unsupported'?(ios?'Dieser Browser kann Geräte nicht ohne Auswahlfenster verbinden – bitte wie bisher „Verbinden“ tippen.':
      'Dein Browser erlaubt das noch nicht. In Chrome/Edge einmalig: Adresse <b>chrome://flags</b> öffnen, „<b>Experimental Web Platform features</b>“ und „<b>Use the new permissions backend for Web Bluetooth</b>“ auf <i>Enabled</i> stellen, Browser neu starten und die Geräte noch einmal von Hand verbinden.'):
    AUTO.state==='noperm'?(ios?'Der Browser hat die Geräte nicht gespeichert – bitte wie bisher „Verbinden“ tippen.':'Der Browser hat die Erlaubnis nicht behalten. In Chrome/Edge einmalig unter <b>chrome://flags</b> „<b>Use the new permissions backend for Web Bluetooth</b>“ auf <i>Enabled</i> stellen, neu starten und die Geräte noch einmal von Hand verbinden.'):'';}

// ---- Click-Schalter (v1 und v2) ----
// Click v1: ein Gerät, Dienst 00000001-19ca…, Tasten als Nachricht 0x37.
// Click v2: zwei Hälften (beide heißen im Auswahlfenster gleich), Dienst 0xFC82, Tasten als Bitmaske in Nachricht 0x23
// (Bit = 0 heißt gedrückt). Rechte Hälfte: + und A/B/Y/Z, linke Hälfte: − und Steuerkreuz.
const ZU={svcV1:'00000001-19ca-4651-86e5-fa29dcdd09d1',svcV2:'0000fc82-0000-1000-8000-00805f9b34fb',
  async:'00000002-19ca-4651-86e5-fa29dcdd09d1',rx:'00000003-19ca-4651-86e5-fa29dcdd09d1',tx:'00000004-19ca-4651-86e5-fa29dcdd09d1'};
const HANDSHAKE=[0x52,0x69,0x64,0x65,0x4f,0x6e];
// Standardbelegung v2: + (0x1000) oder Y (0x40) = schwerer · − (0x100) oder B (0x20) = leichter
const V2_UP=0x1000|0x40,V2_DOWN=0x100|0x20;
// Frei belegbare Tasten (Click v2, Bit-Nummer → Aktion). Standard: + und Y schwerer, − und B leichter.
const KEY_DEF={12:'up',8:'down',6:'up',5:'down',4:'page'},KEY_NAME={12:'+ (rechte Hälfte)',8:'− (linke Hälfte)',6:'Y (rechte Hälfte)',5:'B (rechte Hälfte)',4:'A (rechte Hälfte)'};
const KEY_ACT=[['up','Schwerer schalten'],['down','Leichter schalten'],['cam','Kamera wechseln'],['page','Radcomputer: nächste Seite'],['hud','Ich-Sicht: Anzeigen ein/aus'],['pow','Wattanzeige ein/aus'],['zones','Zonen ein/aus'],['skip','Workout: nächstes Intervall'],
  ['erg','ERG an/aus'],['map','Karte umschalten'],['mute','Ton an/aus'],['none','– nichts –']];
function keymap(){if(S.keymap&&!S.keymap._pg){if(!S.keymap[4])S.keymap[4]='page';S.keymap._pg=1;} /* einmalig: A = Radcomputer-Seite */
  if(!S.keymap){S.keymap={...KEY_DEF,_pg:1};const L=Z.learned||{};for(const a of ['up','down'])if(L[a]&&L[a].kind==='bit')S.keymap[L[a].bit]=a;}return S.keymap;}
function keyAction(bit){const m=keymap();return m[bit]||'none';}
// Click-Schalten: dieselbe Richtung innerhalb von 150 ms nur einmal (doppelte Meldungen – z. B. zwei Nachrichtenarten für einen Druck)
function clickDup(act){const now=performance.now();if(Z.lastAct===act&&now-(Z.lastActT||0)<150){btLog('Click: doppelte Meldung ignoriert ('+act+')');return true;}Z.lastAct=act;Z.lastActT=now;return false;}
function runAction(act,pad){
  if(act==='up'||act==='down'){if(clickDup(act))return;shift(act==='up'?1:-1);holdStart(act);HOLD.pad=pad;}
  else if(act==='cam')camNext();
  else if(act==='hud')toggleFpClean();
  else if(act==='page')fpvPage(1);
  else if(act==='pow'){S.hidePow=!S.hidePow;$('iHidePow').checked=S.hidePow;saveSettings();applyHidePow();toast(S.hidePow?'Wattanzeige aus':'Wattanzeige an');}
  else if(act==='zones')toggleZones();
  else if(act==='skip')skipWorkoutSeg();
  else if(act==='erg')$('ergToggle').click();
  else if(act==='map')cycleMap();
  else if(act==='mute')toggleMute();}
function keyName(bit){return KEY_NAME[bit]||('Taste '+bit+(Z.bitSide&&Z.bitSide[bit]?' ('+Z.bitSide[bit]+')':''));}
function renderKeymap(hl){const el=$('keyTable');if(!el)return;const m=keymap(),bits=Object.keys(m).map(Number).filter(Number.isFinite).sort((a,b)=>b-a);
  el.innerHTML='<table class="kt"><tr><th>Taste am Click</th><th>macht</th></tr>'+bits.map(b=>`<tr${b===hl?' class="hl"':''}><td>${keyName(b)}</td><td><select data-bit="${b}">${KEY_ACT.map(([k,t])=>`<option value="${k}"${m[b]===k?' selected':''}>${t}</option>`).join('')}</select></td></tr>`).join('')+'</table>';
  el.querySelectorAll('select').forEach(sel=>sel.onchange=()=>{keymap()[sel.dataset.bit]=sel.value;saveSettings();});}
Z.pads=[];
function hex(b){return [...b].map(x=>x.toString(16).padStart(2,'0')).join(' ');}
function zwrite(ch,bytes){return bleSend(ch,new Uint8Array(bytes),ch.properties&&ch.properties.writeWithoutResponse).catch(e=>clickLog('Schreibfehler: '+e.message));}
function clickStatus(extra){const on=Z.pads.filter(p=>p.connected);
  if(!on.length){setDot('Click','off',extra||'Nicht verbunden');$('bClick').textContent='Verbinden';updateClickHud();return;}
  const v=on.map(p=>(p.side?p.side+': ':'')+(p.version||'?')+(p.batt!=null?' · Akku '+p.batt+' %':'')).join(' | ');
  setDot('Click','on',(on.length===1?'1 Gerät':'2 Hälften')+' verbunden ('+v+')'+(extra?' · '+extra:''));updateClickHud();
  $('bClick').textContent=on.some(p=>p.version==='Click v2')&&on.length<2?'2. Hälfte verbinden':'Weiteres Gerät';}
async function connectClick(){if(!navigator.bluetooth)return;
  let pad=null;
  try{setDot('Click','busy','Gerät auswählen …');
    const dev=await navigator.bluetooth.requestDevice({filters:[{namePrefix:'Zwift'}],optionalServices:[ZU.svcV2,ZU.svcV1,'battery_service','device_information']});
    if(Z.pads.some(p=>p.dev.id===dev.id&&p.connected)){clickStatus('dieses Gerät ist schon verbunden');return;}
    pad=Z.pads.find(p=>p.dev.id===dev.id);
    if(!pad){pad={dev,bits:0,prev:{plus:false,minus:false},version:null,connected:false,buttons:0};Z.pads.push(pad);
      dev.addEventListener('gattserverdisconnected',()=>onClickLost(pad));}
    await setupClick(pad);
  }catch(e){if(e.busy){clickStatus('verbindet gerade …');return;}if(pad){pad.connected=false;}
    if(e.name==='NotFoundError'){clickStatus();return;}
    clickLog('Fehler: '+e.message);clickStatus(e.message);status('Click-Schalter: '+e.message);}}
function setupClick(pad,ms){return oneAtATime(pad.dev,()=>setupClickNow(pad),ms||12000);}
async function setupClickNow(pad){
  setDot('Click','busy','Verbinde …');
  const server=await pad.dev.gatt.connect();
  let svc=null,isV2=false;
  try{svc=await server.getPrimaryService(ZU.svcV2);isV2=true;}catch(e){}
  if(!svc){try{svc=await server.getPrimaryService(ZU.svcV1);}catch(e){}}
  if(!svc){let found='';try{found=(await server.getPrimaryServices()).map(x=>x.uuid).join(', ');}catch(e){}
    clickLog('Gefundene Dienste: '+(found||'keine'));try{server.disconnect();}catch(e){}
    throw new Error('Der Schalt-Dienst ist auf diesem Click verborgen. Bitte Firmware in der Hersteller-App aktualisieren oder den Click dort einmal koppeln (siehe Hilfe unten).');}
  const a=await svc.getCharacteristic(ZU.async);await a.startNotifications();onNotify(a,e=>onClickMsg(pad,e.target.value,'async'));
  try{const tx=await svc.getCharacteristic(ZU.tx);await tx.startNotifications();onNotify(tx,e=>onClickMsg(pad,e.target.value,'sync'));}catch(e){clickLog('Hinweis: Sync-Kanal nicht abonnierbar ('+e.message+')');}
  const rx=await svc.getCharacteristic(ZU.rx);pad.rx=rx;pad.isV2=isV2;pad.version=isV2?'Click v2':'Click v1';
  if(isV2){await zwrite(rx,[...HANDSHAKE,0x02,0x03]);await new Promise(r=>setTimeout(r,250));await zwrite(rx,[0xFF,0x04,0x00]);}
  else await zwrite(rx,HANDSHAKE);
  pad.connected=true;pad.retries=0;pad.lastMsg=performance.now();pad.connT=performance.now();rememberDev('click',pad.dev);clickLog('Verbunden: '+pad.version+' – Handshake gesendet');
  try{const bs=await server.getPrimaryService('battery_service'),bl=await bs.getCharacteristic('battery_level'),v=await bl.readValue();pad.batt=v.getUint8(0);clickLog('Akku: '+pad.batt+' %');
    try{await bl.startNotifications();onNotify(bl,e=>{pad.batt=e.target.value.getUint8(0);clickStatus();});}catch(e){}}catch(e){}
  clickStatus('drück + zum Testen');
  if(!S.vshift){S.vshift=true;applyShiftMode();saveSettings();}
}
async function onClickLost(pad){if(!pad.refreshing)btLog('Click: '+(pad.side||'Hälfte')+' getrennt');
  if(pad.refreshing){pad.connected=false; // geplantes Neuverbinden der linken Hälfte: leise und schnell
    for(let i=0;i<6;i++){await new Promise(r=>setTimeout(r,i?700:150));await btWait();try{await setupClick(pad,6000);pad.refreshing=false;return;}catch(e){clickLog('Neuverbinden der linken Hälfte: '+e.message);}}
    pad.refreshing=false;}
  pad.connected=false;clickStatus('eine Hälfte getrennt – verbinde neu …');
  const nm=pad.side?'Click-Schalter ('+pad.side+')':'Click-Schalter';status(nm+' getrennt – verbinde neu …'+(pad.batt!=null&&pad.batt<25?' Akku war bei '+pad.batt+' %.':''));if(typeof toast==='function')toast('⚠️ '+nm+' getrennt');
  for(let i=0;i<5;i++){await new Promise(r=>setTimeout(r,2000));await btWait();try{await setupClick(pad);return;}catch(e){clickLog('Neuverbindung fehlgeschlagen: '+e.message);}}
  Z.pads=Z.pads.filter(p=>p!==pad);clickStatus('getrennt – bitte neu verbinden');status((pad.side?'Click-Schalter ('+pad.side+')':'Click-Schalter')+' bleibt getrennt – Batterie prüfen und im Menü neu verbinden. Bis dahin: Tasten ↑/↓ oder −/+ am Bildschirm.');}
function varint(b,i){let r=0,m=1;while(i<b.length){const x=b[i++];r+=(x&0x7f)*m;m*=128;if(!(x&0x80))return [r,i];}return [0,-1];}
function parseProto(b){const o={};let i=0;while(i<b.length){const [key,n]=varint(b,i);if(n<0)break;i=n;const fn=Math.floor(key/8),wt=key%8;
  if(wt===0){const [v,n2]=varint(b,i);if(n2<0)break;o[fn]=v;i=n2;}else if(wt===2){const [len,n2]=varint(b,i);if(n2<0)break;i=n2+len;}
  else if(wt===5)i+=4;else if(wt===1)i+=8;else break;}return o;}
function clickLog(s){if(/Fehler|getrennt|neu verbinden|Verbunden/i.test(s))btLog('Click: '+s);Z.log.unshift(new Date().toLocaleTimeString()+'  '+s);Z.log.length=Math.min(Z.log.length,60);$('clickLog').textContent=Z.log.join('\n');}
function lowestBit(x){for(let i=0;i<32;i++)if(x&(1<<i))return i;return -1;}
function doShift(act){shift(act==='up'?1:-1);}
function firstPress(pad){if(!pad.buttons++)clickStatus('Tasten funktionieren ✓');}
function onClickMsg(pad,dv,src){
  const b=new Uint8Array(dv.buffer,dv.byteOffset,dv.byteLength),hx=hex(b),now=performance.now();
  if(!b.length)return;
  const type=b[0];
  if(type!==0x15)clickLog((pad.isV2?'v2':'v1')+' '+src+': '+hx);
  // Antwort auf den Handshake: Handshake-Bytes + 2 Bytes (01 03 = Click v1, 02 03 = Click v2)
  if(b.length>=6&&HANDSHAKE.every((x,i)=>b[i]===x)){if(b.length>=8)pad.version=b[6]===2?'Click v2':(b[6]===1&&b[7]===3?'Click v1':pad.version);clickStatus('Handshake ok – drück + zum Testen');return;}
  if(src==='sync')return;
  const f=parseProto(b.subarray(1));
  if(Z.learn){finishLearn(pad,b,hx,type,f);return;}
  pad.lastMsg=now;pad.warned=false;
  if(type===0x19){if(f[1]!==undefined&&f[1]<=100){const old=pad.batt;pad.batt=f[1];if(old!==pad.batt)clickStatus();if(pad.batt<=30&&!pad.lowWarn){pad.lowWarn=true;btLog('Click: Akku '+pad.batt+' %');status('Click-Schalter'+(pad.side?' ('+pad.side+')':'')+': Akku nur noch '+pad.batt+' % – bald CR2032 tauschen (schwache Batterie macht die Verbindung wackelig).');}}return;}
  if(type===0x15){pad.idleSeen=true;return;} // Leerlauf
  Z.idle.set(hx,now);
  for(const act of ['up','down']){const m=Z.learned[act];if(m&&m.kind==='hex'&&m.v===hx){if(now-Z.latch>150){doShift(act);Z.latch=now;firstPress(pad);}return;}}
  if(type===0x37){const plus=f[1]===0,minus=f[2]===0;
    if(plus&&!pad.prev.plus&&!clickDup('up')){shift(1);firstPress(pad);holdStart('up');HOLD.pad=pad;}if(minus&&!pad.prev.minus&&!clickDup('down')){shift(-1);firstPress(pad);holdStart('down');HOLD.pad=pad;}
    if(!plus&&!minus&&HOLD.pad===pad)holdStop();
    pad.prev.plus=plus;pad.prev.minus=minus;return;}
  if(type===0x23||type===0x07){if(f[1]===undefined)return;
    const pressed=((~f[1])>>>0)&0xFFFF,newly=(pressed&~pad.bits)>>>0;pad.bits=pressed;
    if(HOLD.act&&HOLD.pad===pad&&!(pressed&(1<<HOLD.bit)))holdStop();
    if(!newly)return;
    if(!pad.side){if(newly&0x1000)pad.side='rechts (+)';else if(newly&0x100)pad.side='links (−)';if(pad.side)clickStatus();}
    pad.pressT=now;const bit=lowestBit(newly);Z.bitSide=Z.bitSide||{};if(pad.side)Z.bitSide[bit]=pad.side.startsWith('rechts')?'rechte Hälfte':'linke Hälfte';
    if(Z.mapLearn){Z.mapLearn=false;clearTimeout(Z.learnTimer);const m=keymap();if(!m[bit])m[bit]='none';saveSettings();renderKeymap(bit);
      $('learnState').textContent=keyName(bit)+' erkannt – jetzt in der Liste auswählen, was sie tun soll.';return;}
    const act=keyAction(bit);firstPress(pad);
    if(act==='none'){status(keyName(bit)+' hat noch keine Funktion – im Menü unter „🚲 Rad & Gänge“ → Click-Schalter belegen.');return;}
    runAction(act,pad);if(act==='up'||act==='down')HOLD.bit=bit;}
}
function startMapLearn(){Z.mapLearn=true;$('learnState').textContent='Drück jetzt die Taste am Click, die du belegen willst …';
  clearTimeout(Z.learnTimer);Z.learnTimer=setTimeout(()=>{if(Z.mapLearn){Z.mapLearn=false;$('learnState').textContent='Keine Taste erkannt. Ist der Click verbunden? Im Protokoll unten sieht man, ob Daten ankommen.';}},12000);}
function startLearn(act){Z.learn=act;$('learnState').textContent=(act==='up'?'Schwerer':'Leichter')+'-Taste jetzt am Click drücken …';
  clearTimeout(Z.learnTimer);Z.learnTimer=setTimeout(()=>{if(Z.learn){Z.learn=null;$('learnState').textContent='Keine Taste erkannt. Kommen im Protokoll unten Daten an, wenn du drückst?';}},10000);}
function finishLearn(pad,b,hx,type,f){const act=Z.learn;let res=null;
  if(type===0x15||type===0x19)return;
  if(type===0x37){if(f[1]===0||f[2]===0)res={kind:'proto37'};else return;}
  else if((type===0x23||type===0x07)&&f[1]!==undefined){const p=((~f[1])>>>0)&0xFFFF;if(!p)return;res={kind:'bit',bit:lowestBit(p)};}
  else{const seen=Z.idle.get(hx);if(seen&&performance.now()-seen<8000)return;res={kind:'hex',v:hx};}
  Z.learned[act]=res.kind==='proto37'?null:res;Z.learn=null;clearTimeout(Z.learnTimer);saveSettings();
  $('learnState').textContent=(act==='up'?'Schwerer':'Leichter')+'-Taste gespeichert'+(res.kind==='bit'?' (Bit '+res.bit+').':'.');}

function updateClickHud(){const el=$('clickHud');if(!el)return;const on=Z.pads.filter(p=>p.connected);
  if(!Z.pads.length){el.classList.add('hidden');return;}el.classList.remove('hidden');
  el.innerHTML='🎮 '+Z.pads.map(p=>`<span class="${p.connected?'ok':'bad'}">${p.side?(p.side.startsWith('links')?'−':'+'):'●'}${p.batt!=null?' '+p.batt+'%':''}</span>`).join(' ');}
// Bekanntes Verhalten des Click v2: die linke Hälfte sendet nach ca. 1 min keine Tasten mehr, solange sie nicht über die
// Hersteller-App „entsperrt“ wurde (die rechte läuft weiter). Neu verbinden setzt das zurück → alle 45 s, wenn gerade keine
// Taste gedrückt ist. Die linke Hälfte wird an der −-Taste erkannt (oder: zweite Hälfte neben einer bekannten rechten).
setInterval(()=>{if(!S.clickRefresh||GATT_BUSY.size||T.reconn||performance.now()<BT_PAUSE||(T.dev&&performance.now()-T.lastData>1500))return;const now=performance.now(),right=Z.pads.some(p=>p.connected&&p.side&&p.side.startsWith('rechts'));
  for(const p of Z.pads){if(!p.connected||!p.isV2||p.refreshing)continue;const left=p.side?p.side.startsWith('links'):right&&Z.pads.filter(q=>q.connected).length>1;
    if(!left||now-(p.connT||0)<45000||p.bits||now-(p.pressT||0)<2500||(HOLD.act&&HOLD.pad===p))continue;
    p.refreshing=true;clickLog('Linke Hälfte: kurz neu verbinden (bleibt so wach)');try{p.dev.gatt.disconnect();}catch(e){p.refreshing=false;}}},1000);
setInterval(()=>{const now=performance.now();for(const p of Z.pads){if(p.connected&&p.isV2&&p.idleSeen&&p.lastMsg&&now-p.lastMsg>45000&&!p.warned){p.warned=true;
  status('Click-Schalter'+(p.side?' ('+p.side+')':'')+' sendet seit 45 s nichts mehr. Batterie leer oder von der Hersteller-App gesperrt? Siehe Hilfe im Menü.');}}},5000);
/* ================= Schalten ================= */
let flashT=0;
function shift(d){if(ergActive()){ergNudge(d);if(!shift.ergHint){shift.ergHint=1;status('ERG ist an: Die Schalttasten ändern jetzt die Wattzahl, nicht den Gang. Taste E schaltet ERG aus.');setTimeout(()=>status(''),7000);}return;}
  if(!S.vshift&&!S.sim){if(!shift.realHint){shift.realHint=1;status('Du fährst mit normaler Kassette – geschaltet wird am Rad. (Umstellen: Menü → 🚴 Fahrt → Geräte → Schalten)');setTimeout(()=>status(''),7000);}return;}
  const g=clamp(S.gear+d,0,GEARS.length-1);if(g===S.gear)return;sndShift(S.gear,g);S.gear=g;S.shiftT=performance.now();if(d>0)S.upT=S.shiftT;
  sendResistance(true);updateGear();
  const el=$('gearNum');el.classList.add('flash');clearTimeout(flashT);flashT=setTimeout(()=>el.classList.remove('flash'),120);}
// Dauerdruck: nach kurzer Pause weiter schalten, solange die Taste gehalten wird
const HOLD={act:null,t1:0,t2:0};
function holdStart(act){holdStop();if(!S.repeat)return;HOLD.act=act;HOLD.t0=performance.now();
  // erst nach 0,6 s gehalten weiterschalten – kommt die Loslass-Meldung des Click etwas spät, gab es sonst einen Gang zu viel
  HOLD.t1=setTimeout(()=>{btLog('Click: Taste gehalten – Dauerschalten');HOLD.t2=setInterval(()=>{if(performance.now()-HOLD.t0>4000){holdStop();return;}shift(act==='up'?1:-1);},S.repeat);},600);}
function holdStop(){clearTimeout(HOLD.t1);clearInterval(HOLD.t2);HOLD.act=null;}
function parseTeeth(str,min,max){return (String(str).match(/\d+/g)||[]).map(Number).filter(n=>n>=min&&n<=max);}
function bikeSetup(){
  const rings=[...new Set(parseTeeth(S.rings,20,70))].sort((a,b)=>a-b),cogs=[...new Set(parseTeeth(S.cassette,9,60))].sort((a,b)=>b-a);
  return {rings:rings.length?rings:[50],cogs:cogs.length?cogs:[17]};}
function allCombos(){const {rings,cogs}=bikeSetup(),out=[];
  rings.forEach((r,ri)=>cogs.forEach((c,ci)=>{const cross=rings.length>1&&((ri===rings.length-1&&ci<=1)||(ri===0&&ci>=cogs.length-2));
    out.push({r,c,ri,ci,ratio:r/c,cross});}));return out;}
// echte Schaltfolge: kleines Blatt von groß nach klein, dann aufs große Blatt wechseln (ohne Kreuzgänge)
function bikeSequence(){const {rings}=bikeSetup(),combos=allCombos().filter(x=>!x.cross);let seq=[];
  rings.forEach((r,ri)=>{const part=combos.filter(x=>x.ri===ri).sort((a,b)=>a.ratio-b.ratio);
    const last=seq.length?seq[seq.length-1].ratio:0;seq=seq.concat(part.filter(x=>x.ratio>last*1.01));});
  return seq;}
function nearestCombo(ratio){let best=null,bd=1e9;for(const x of allCombos()){const d=Math.abs(Math.log(x.ratio/ratio))+(x.cross?0.03:0);if(d<bd){bd=d;best=x;}}return best;}
function rebuildGears(keepRatio){
  const cur=keepRatio||GEARS[S.gear]||2.6;
  if(S.gearMode==='bike'){GEAR_COMBO=bikeSequence();GEARS=GEAR_COMBO.map(x=>x.ratio);}
  else{GEARS=VGEARS.slice();const seq=bikeSequence();
    GEAR_COMBO=GEARS.map(g=>{let best=seq[0],bd=1e9;for(const x of seq){const d=Math.abs(Math.log(x.ratio/g));if(d<bd){bd=d;best=x;}}return best||nearestCombo(g);});}
  let bi=0,bd=1e9;GEARS.forEach((g,i)=>{const d=Math.abs(Math.log(g/cur));if(d<bd){bd=d;bi=i;}});S.gear=bi;
  const {rings,cogs}=bikeSetup();
  // Grafik von hinten gesehen: Höhe nach Zähnen, kleines Blatt innen (links), große Ritzel innen (links)
  const maxT=Math.max(...cogs),top=Math.max(maxT,...rings);
  $('ringsViz').innerHTML=rings.map(r=>`<i data-r="${r}" style="height:${Math.round(100*r/top)}%"></i>`).join('');
  $('casViz').innerHTML=cogs.map(c=>`<i data-c="${c}" style="height:${Math.round(Math.max(16,100*c/top))}%"></i>`).join('');
  const n=cogs.length;$('vCas').textContent=n+'-fach · '+Math.min(...cogs)+'–'+maxT+' Zähne'+(n<5?' – bitte alle Ritzel einzeln eingeben':'')+
    (S.gearMode==='bike'?' · ergibt '+GEARS.length+' virtuelle Gänge':'');
  updateGear();}
function updateGear(){
  const virt=S.vshift||S.sim;$('gearBox').classList.toggle('virt',virt);$('gearViz').classList.toggle('hidden',virt&&!S.gearReal);
  if(!virt){$('gearViz').title='';updateRealGear(performance.now(),true);return;}
  const ratio=GEARS[S.gear],cb=GEAR_COMBO[S.gear];
  $('gearNum').textContent=S.gear+1;
  $('gearRatio').textContent='Übersetzung '+ratio.toFixed(2)+' · Entfaltung '+(ratio*PHYS.circ).toFixed(1)+' m';
  if(cb){const {cogs}=bikeSetup(),approx=S.gearMode!=='bike'&&Math.abs(cb.ratio/ratio-1)>0.015;
    $('realGear').innerHTML=`${approx?'≈ ':''}${cb.r} × ${cb.c}<small>Blatt ${cb.ri+1} · Ritzel ${cogs.length-cb.ci}/${cogs.length}${cb.cross?' · Kreuzgang':''}</small>`;
    $('gearViz').title=`entspricht ${approx?'etwa ':''}${cb.r} × ${cb.c}`;
    for(const e of $('ringsViz').children)e.className=+e.dataset.r===cb.r?'a':'';
    for(const e of $('casViz').children){const c=+e.dataset.c;e.className=c===cb.c?'a':'';}}}

// Normale Kassette: Schalten oder virtuell (Click-Schalter). Ohne virtuelles Schalten schickt die App die echte Steigung.
function applyShiftMode(){document.body.classList.toggle('realshift',!S.vshift);const sel=$('iShiftMode');if(sel)sel.value=S.vshift?'click':'real';
  $('vShiftMode').textContent=S.vshift?'Das Rad bleibt am Trainer in einem festen Gang (festes Trainer-Ritzel). Geschaltet wird mit dem Click oder den Tasten ↑/↓.'
    :'Du schaltest ganz normal am Rad. Die App schickt die Steigung, der Trainer rechnet den Widerstand selbst. Der aufgelegte Gang wird angezeigt.';
  RGEAR.r.length=0;updateGear();}
// aufgelegten Gang aus Trainer-Tempo ÷ Trittfrequenz erkennen (nur Anzeige)
const RGEAR={r:[]};
function updateRealGear(now,force){
  let cb=null,m=0;
  if(T.speed!==null&&now-T.speedAt<2500&&T.pedaling&&S.cadence>=40){RGEAR.r.push(T.speed/(S.cadence/60*2.096));if(RGEAR.r.length>6)RGEAR.r.shift();
    m=RGEAR.r.slice().sort((a,b)=>a-b)[RGEAR.r.length>>1];cb=nearestCombo(m);}
  else RGEAR.r.length=0;
  const key=cb?cb.r+'x'+cb.c:'';if(!force&&key===RGEAR.key)return;RGEAR.key=key;
  const {cogs}=bikeSetup();
  $('gearNum').textContent=cb?cogs.length-cb.ci:'–';
  $('realGear').innerHTML=cb?`${cb.r} × ${cb.c}<small>Blatt ${cb.ri+1} · Ritzel ${cogs.length-cb.ci}/${cogs.length}</small>`:'–<small>Gang wird beim Treten erkannt</small>';
  $('gearRatio').textContent=cb?'Übersetzung '+cb.ratio.toFixed(2)+' · Entfaltung '+(cb.ratio*PHYS.circ).toFixed(1)+' m':'Schalten am Rad';
  for(const e of $('ringsViz').children)e.className=cb&&+e.dataset.r===cb.r?'a':'';
  for(const e of $('casViz').children)e.className=cb&&+e.dataset.c===cb.c?'a':'';}

/* ================= HUD ================= */
function fmtTime(s){s=Math.floor(s);const h=Math.floor(s/3600),m=Math.floor(s/60)%60,x=s%60;return (h?h+':'+String(m).padStart(2,'0'):m)+':'+String(x).padStart(2,'0');}
let hudT=0,ridersT=0;
function updateHud(now){
  if(now-hudT<120)return;hudT=now;
  const r=roadAt(S.dist);
  {const dt=Math.min(0.5,(now-(ZN.t||now))/1000);ZN.t=now;updateZones(dt);updateDraft();updateGroupHud();}
  $('hPow').textContent=S.hidePow&&S.zones?(ZN.pk>=0?'Z'+(ZN.pk+1):'–'):Math.round(T.pedaling?S.power:0);$('hPow').style.color=S.hidePow&&S.zones&&ZN.pk>=0?ZONES[ZN.pk].c:'';$('hCad').textContent=Math.round(S.cadence);$('hSpd').textContent=(S.v*3.6).toFixed(1);$('hSpdL').textContent=NET.rf!==1?(NET.rf>1?'🪢 Tempo +':'🪢 Tempo −')+Math.round(Math.abs(NET.rf-1)*100)+' %':'Tempo';
  $('hHr').textContent=S.hr?S.hr:'–';$('hDist').textContent=(S.odo/1000).toFixed(2);$('hTime').textContent=fmtTime(S.elapsed);$('hElev').textContent=Math.round(S.climb);
  const gp=r.grade*100,ge=$('grade'),ef=gradeAt(S.dist)*100,fmt=x=>(x>=0?'':'−')+Math.abs(x).toFixed(1)+'%';
  ge.innerHTML=fmt(gp)+(S.smooth&&Math.abs(ef-gp)>0.4?`<small>gefühlt ${fmt(ef)}</small>`:'');
  ge.style.setProperty('--gc',gp>8?'#ff8a80':gp>4?'#ffb35c':gp>1?'#ffe98a':gp<-1?'#a8e3ff':(document.body.classList.contains('ui2')?'':'#fffaf0'));
  {const vw=S.sim||!S.vshift?null:wheelSpeed();$('gearHint').textContent=(vw!==null&&T.pedaling&&S.v>4&&vw<S.v*0.85)?'Freilauf – hochschalten ↑':'';}
  if(!S.vshift&&!S.sim)updateRealGear(now);
  updateKomHud(now);badgePop(now);if(now-ridersT>500){ridersT=now;updateRiders();drawProfile();updateErgUi();updateWorkoutHud();}
}
function applyHidePow(){$('hud').classList.toggle('nopow',S.hidePow);$('hud').classList.toggle('zones',S.zones);ridersT=0;hudT=0;}
function toggleZones(){S.zones=!S.zones;$('iZones').checked=S.zones;saveSettings();applyHidePow();toast(S.zones?'Zonen an':'Zonen aus');}
// Zonen-Balken: ein Abschnitt je Zone in Zonenfarbe, der aktuelle breit mit Zonennummer
function zoneBar(el,Z,k){if(el.childElementCount!==Z.length)el.innerHTML=Z.map((z,i)=>`<b style="--zc:${z.c}"></b>`).join('');
  [...el.children].forEach((b,i)=>{const on=i===k;b.className=on?'a':'';b.textContent=on?'Z'+(i+1):'';b.style.color=on&&zDark(Z[i].c)?'#1e0f3a':'#fff';});el.title=k>=0?Z[k].n:'';}
function zDark(c){const n=parseInt(c.slice(1),16);return ((n>>16)*0.3+((n>>8)&255)*0.59+(n&255)*0.11)>170;}
const ZN={p:0};
function updateZones(dt){const P=T.pedaling?S.power:0;ZN.p+=(P-ZN.p)*(1-Math.exp(-dt/1.5));
  const pk=P>0||ZN.p>15?zoneOf(ZN.p):-1,hk=S.hr>0?hrZoneOf(S.hr):-1;
  zoneBar($('pZone'),ZONES,pk);zoneBar($('hZone'),HRZONES,hk);$('hrTile').classList.toggle('zhr',hk>=0);ZN.pk=pk;}
// Windschatten-Anzeige (geglättet, erst ab 3 %)
const DRAFTV={s:0};
function updateDraft(){const f=S.v>2?1-draftFactor(S.dist,player):0;DRAFTV.s+=(f-DRAFTV.s)*0.35;
  const on=DRAFTV.s>0.03;$('draftBox').classList.toggle('hidden',!on);if(on)$('draftV').textContent='−'+Math.round(DRAFTV.s*100)+' %';}
function updateRiders(){$('riders').classList.toggle('hidden',NET.state!=='on');if(NET.state!=='on')return;
  const rows=BOTS.filter(b=>b.active).map(b=>({n:b.name,gap:b.dist-S.dist,w:b.wkg})).concat([{n:'Du',gap:0,me:true,w:S.power/S.mass}]);
  if(GHOST.gap!==null)rows.push({n:'👻 '+GHOST.kind,gap:GHOST.gap,ghost:true});
  if(NET.state==='on')for(const q of NET.peers.values())if(q.obj)rows.push({n:'🌐 '+q.n,gap:q.disp-S.dist,w:q.wkg,net:true});
  rows.sort((a,b)=>b.gap-a.gap);
  $('riders').innerHTML=(rubberOn()?`<div class="r rb"><span>🪢 Gummiband</span><span class="g">${NET.rf>1.005?'holt auf':NET.rf<0.995?'wartet':'zusammen'}</span></div>`:'')+rows.slice(0,12).map(r=>`<div class="r ${r.me?'me':''}${r.net?' net':''}${r.ghost?' ghost':''}"><span>${r.n}</span><span class="g">${r.me?(S.hidePow?'':r.w.toFixed(1)+' W/kg'):(r.gap>0?'+':'−')+Math.abs(Math.round(r.gap))+' m'}</span></div>`).join('');
}
function drawProfile(){
  const c=$('profile'),dpr=Math.min(devicePixelRatio,2),w=c.clientWidth,h=c.clientHeight;
  if(c.width!==w*dpr||c.height!==h*dpr){c.width=w*dpr;c.height=h*dpr;}
  const x=c.getContext('2d');x.setTransform(dpr,0,0,dpr,0,0);x.clearRect(0,0,w,h);
  let mn=1e9;for(let i=0;i<N;i+=8)mn=Math.min(mn,RH[i]);const lo=IS_ULM?mn-8:0,mh=Math.max(90,(MAXH-lo)*1.15),Y=v=>h-2-((v-lo)/mh)*(h-6);
  const u2=document.body.classList.contains('ui2'),INK=u2?'rgba(255,255,255,.85)':'#1e0f3a',grd=x.createLinearGradient(0,0,0,h);if(u2){grd.addColorStop(0,'rgba(255,115,150,.85)');grd.addColorStop(1,'rgba(255,115,150,.1)');}else{grd.addColorStop(0,'#b54bc4');grd.addColorStop(1,'#f7c6d3');}
  x.beginPath();x.moveTo(0,h);const step=Math.max(1,Math.floor(N/w));
  for(let i=0;i<N;i+=step)x.lineTo(i/N*w,Y(RH[i]));x.lineTo(w,Y(RH[0]));x.lineTo(w,h);x.closePath();x.fillStyle=grd;x.fill();x.lineWidth=u2?1.5:2;x.strokeStyle=u2?'#ff9db5':'#1e0f3a';x.stroke();
  const pos=d=>((d%L)+L)%L/L*w;
  x.fillStyle='#ffffff';x.strokeStyle='#1e0f3a';x.lineWidth=1.5;for(const b of BOTS){if(!b.active)continue;const px=pos(b.dist);x.beginPath();x.arc(px,Y(roadAt(b.dist).h),3,0,7);x.fill();x.stroke();}
  const px=pos(S.dist);x.strokeStyle=INK;x.lineWidth=u2?1.2:2;x.setLineDash([4,3]);x.beginPath();x.moveTo(px,0);x.lineTo(px,h);x.stroke();x.setLineDash([]);
  x.fillStyle='#eb567b';x.beginPath();x.arc(px,Y(roadAt(S.dist).h),6,0,7);x.fill();x.lineWidth=2.5;x.stroke();
  const lap=Math.floor(Math.max(0,S.dist)/L)+1,d=((S.dist%L)+L)%L,i=Math.floor(d/ds)%N;
  x.font=u2?'500 11px system-ui,-apple-system,Segoe UI,Roboto,sans-serif':'600 11px Fredoka,system-ui';
  for(const c of CLIMBS){const x0=c.start/L*w,x1=c.end/L*w;x.fillStyle='#e8463c';x.fillRect(x0,h-5,x1-x0,5);if(x1>w)x.fillRect(0,h-5,x1-w,5);
    x.fillStyle=INK;x.fillText((u2?'▲ ':'⛰ ')+c.name,Math.min(x0,w-80),10);}
  const elev=Math.round(RH[i]+(IS_ULM?UY0:0)),inC=CLIMBS.find(c=>{const q=((d-c.start)%L+L)%L;return q<=c.len;});
  const nx=CLIMBS.map(c=>({c,dd:((c.start-d)%L+L)%L})).sort((a,b)=>a.dd-b.dd)[0];
  $('pLeft').textContent=`${ROUTE.name}${IS_ULM?' · '+RNAME[i]:''} · Runde ${lap} · ${(L/1000).toFixed(1)} km`;
  $('pRight').textContent=inC?`${inC.name}: noch ${((inC.len-(((d-inC.start)%L+L)%L))/1000).toFixed(2)} km · ${elev} m ü. NN`:
    nx?`${nx.c.name} in ${(nx.dd/1000).toFixed(1)} km (${(nx.c.len/1000).toFixed(1)} km, Ø ${(+nx.c.avg).toFixed(1)} %) · ${elev} m ü. NN`:`flach · ${elev} m ü. NN`;
}

/* ================= Töne: Fahrgeräusche (eigene Aufnahmen) & dezente Umgebung ================= */
// Rad: Schaltwerk, Umwerfer, Kette beim Treten, Freilauf beim Rollen (src/data/sounds.js). Umgebung wird erzeugt:
// Fahrtwind, Vögel, Wasser (Meer/Donau), Stadtrauschen in Ulm. Browser erlauben Ton erst nach einer Berührung/Taste.
const SND={ctx:null,ok:false,buf:{},bus:{},loops:{},nextBird:0,last:0,shiftT:0,cobble:0,lastD:null,nextStroke:0};
function sndB64(u){const b=atob(u.slice(u.indexOf(',')+1)),a=new Uint8Array(b.length);for(let i=0;i<b.length;i++)a[i]=b.charCodeAt(i);return a.buffer;}
function sndDecode(ab){return new Promise((res,rej)=>{try{const p=SND.ctx.decodeAudioData(ab,res,rej);if(p&&p.catch)p.catch(rej);}catch(e){rej(e);}});}
function sndNoise(brown){const c=SND.ctx,b=c.createBuffer(1,c.sampleRate*3,c.sampleRate),d=b.getChannelData(0);let br=0,mx=0;
  for(let i=0;i<d.length;i++){const w=Math.random()*2-1;br=(br+0.02*w)/1.02;d[i]=brown?br:w;mx=Math.max(mx,Math.abs(d[i]));}
  for(let i=0;i<d.length;i++)d[i]*=0.5/mx;return b;}
function sndInit(){
  if(SND.ctx)return;const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
  try{if(navigator.audioSession)navigator.audioSession.type='ambient';}catch(e){} // iPhone: Musik läuft weiter
  try{SND.ctx=new AC();}catch(e){return;}
  const c=SND.ctx,gain=v=>{const n=c.createGain();n.gain.value=v;return n;};
  SND.bus.master=gain(0);SND.bus.bike=gain(0);SND.bus.amb=gain(0);
  SND.bus.master.connect(c.destination);SND.bus.bike.connect(SND.bus.master);SND.bus.amb.connect(SND.bus.master);
  const loop=(buf,type,f,bus,q)=>{const s=c.createBufferSource();s.buffer=buf;s.loop=true;const fl=c.createBiquadFilter();fl.type=type;fl.frequency.value=f;fl.Q.value=q||0.7;
    const g=gain(0);s.connect(fl);fl.connect(g);g.connect(bus);s.start(0,Math.random()*buf.duration);return {s,f:fl,g};};
  const white=sndNoise(false),brown=sndNoise(true);SND.white=white;
  SND.loops.wind=loop(white,'bandpass',500,SND.bus.amb,0.6);
  SND.loops.roll=loop(white,'bandpass',400,SND.bus.bike,0.7); // Abrollen der Reifen
  // Kopfsteinpflaster: Rauschen, im Takt der Steine (ca. 14 cm) moduliert → Rattern
  {const src=c.createBufferSource();src.buffer=white;src.loop=true;const f=c.createBiquadFilter();f.type='lowpass';f.frequency.value=1100;
    const am=gain(0.5),lvl=gain(0),o=c.createOscillator(),od=gain(0.5);o.type='sawtooth';o.frequency.value=40;o.connect(od);od.connect(am.gain);
    src.connect(f);f.connect(am);am.connect(lvl);lvl.connect(SND.bus.bike);src.start();o.start();SND.loops.cobble={o,g:lvl};}SND.loops.water=loop(brown,'lowpass',700,SND.bus.amb);SND.loops.city=loop(brown,'lowpass',260,SND.bus.amb);
  if(typeof SOUNDS!=='undefined')Promise.all(Object.entries(SOUNDS).map(([k,u])=>sndDecode(sndB64(u)).then(b=>{SND.buf[k]=b;}).catch(()=>{}))).then(()=>{
    if(SND.buf.drive)SND.loops.drive=loop(SND.buf.drive,'lowpass',7000,SND.bus.bike);
    if(SND.buf.free)SND.loops.free=loop(SND.buf.free,'lowpass',4500,SND.bus.bike);});
  SND.ok=true;sndVolume();}
function sndUnlock(){sndInit();if(SND.ctx&&SND.ctx.state==='suspended'&&!document.hidden)SND.ctx.resume().catch(()=>{});}
['pointerdown','touchend','keydown'].forEach(e=>addEventListener(e,sndUnlock,{capture:true,passive:true}));
document.addEventListener('visibilitychange',()=>{if(!SND.ctx)return;if(document.hidden)SND.ctx.suspend().catch(()=>{});else SND.ctx.resume().catch(()=>{});});
function sndVolume(){const b=$('sndBtn');if(b){b.classList.toggle('muted',!!S.mute);b.title=S.mute?'Ton an (T)':'Ton aus (T)';}
  if(!SND.ok)return;const t=SND.ctx.currentTime;
  SND.bus.master.gain.setTargetAtTime(S.mute?0:1,t,0.05);SND.bus.bike.gain.setTargetAtTime(S.sndBike,t,0.05);SND.bus.amb.gain.setTargetAtTime(S.sndAmb,t,0.05);}
function toggleMute(){S.mute=!S.mute;saveSettings();sndVolume();}
function sndPlay(name,vol,rate){const b=SND.buf[name];if(!b||!SND.ok||SND.ctx.state!=='running')return;
  const s=SND.ctx.createBufferSource(),g=SND.ctx.createGain();s.buffer=b;s.playbackRate.value=rate||1;g.gain.value=vol;s.connect(g);g.connect(SND.bus.bike);s.start();}
// Schalten: hinten hoch/runter (je zwei Aufnahmen im Wechsel), beim Wechsel des Kettenblatts der Umwerfer
function sndShift(from,to){const now=performance.now(),quick=now-SND.shiftT<300;SND.shiftT=now;
  const a=GEAR_COMBO[from],b=GEAR_COMBO[to],ring=a&&b&&a.r!==b.r;
  sndPlay(ring?(b.r>a.r?'ringbig':'ringsmall'):(to>from?'up':'down')+(Math.random()<0.5?1:2),(ring?0.75:0.6)*(quick?0.6:1),0.96+Math.random()*0.08);}
// kurzes gefiltertes Rauschen mit fallender Tonhöhe: „Wusch“ (Vorbeifahren, kräftiger Tritt)
function sndBurst(t0,dur,f0,f1,vol,pan,bus){if(vol<0.002)return;const c=SND.ctx,s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();
  s.buffer=SND.white;f.type='bandpass';f.Q.value=1.1;f.frequency.setValueAtTime(f0,t0);f.frequency.exponentialRampToValueAtTime(f1,t0+dur);
  g.gain.setValueAtTime(0.0001,t0);g.gain.exponentialRampToValueAtTime(vol,t0+dur*0.4);g.gain.exponentialRampToValueAtTime(0.0001,t0+dur);
  s.connect(f);f.connect(g);if(pan&&c.createStereoPanner){const p=c.createStereoPanner();p.pan.value=pan;g.connect(p);p.connect(bus);}else g.connect(bus);
  s.start(t0,Math.random()*2,dur+0.05);}
// Vorbeifahren an Leitpfosten (alle 50 m, beide Seiten) und Ulmer Laternen (alle 32 m, abwechselnd) – kurz vor dem Objekt auslösen
function sndPassBy(d0,d1,v){const W=(pan,vol)=>sndBurst(SND.ctx.currentTime+0.01,clamp(2.4/v,0.16,0.4),2400,650,vol*sat((v-4)/10),pan,SND.bus.amb);
  const ps=Math.round(50/ds);for(let k=Math.ceil(d0/(ps*ds));k*ps*ds<=d1;k++){const i=(k*ps)%N;if(IS_ULM&&(riverDist(RX[i],RZ[i]).d<RIVER_HW+10||ulmZone(RX[i],RZ[i]).d>0.3))continue;W(-0.75,0.05);W(0.75,0.05);}
  if(IS_ULM){const ls=Math.round(32/ds);for(let k=Math.ceil(d0/(ls*ds));k*ls*ds<=d1;k++){const i=(k*ls)%N;if(ulmZone(RX[i],RZ[i]).d<0.3)continue;W((Math.floor(i/ls)%2)?0.8:-0.8,0.07);}}}
function sndBirds(){const c=SND.ctx,t0=c.currentTime+0.05,n=2+Math.floor(Math.random()*4),f0=rnd(2600,4200),g=c.createGain();g.gain.value=0.07;
  if(c.createStereoPanner){const p=c.createStereoPanner();p.pan.value=rnd(-0.8,0.8);g.connect(p);p.connect(SND.bus.amb);}else g.connect(SND.bus.amb);
  for(let i=0;i<n;i++){const o=c.createOscillator(),e=c.createGain(),st=t0+i*rnd(0.12,0.22),d=rnd(0.05,0.11),f=f0*rnd(0.9,1.15);
    o.frequency.setValueAtTime(f,st);o.frequency.exponentialRampToValueAtTime(f*rnd(1.2,1.6),st+d*0.6);o.frequency.exponentialRampToValueAtTime(f*0.85,st+d);
    e.gain.setValueAtTime(0,st);e.gain.linearRampToValueAtTime(1,st+0.01);e.gain.exponentialRampToValueAtTime(0.001,st+d);
    o.connect(e);e.connect(g);o.start(st);o.stop(st+d+0.02);}}
// alle 100 ms: Lautstärke und Tonhöhe der Schleifen an Tempo, Treten und Umgebung anpassen (weich überblendet)
function sndStep(now){if(now-SND.last<100)return;SND.last=now;
  const live=S.started&&S.riding&&!S.paused&&!REBUILD&&!!player&&$('setup').classList.contains('hidden')&&$('statsView').classList.contains('hidden');
  // Kopfsteinpflaster in der Ulmer Altstadt (auch für das Rubbeln der Kamera)
  {const zn=live&&IS_ULM?ulmZone(player.position.x,player.position.z):null,cb=zn&&zn.t==='alt'?sat((zn.d-0.8)/0.15):0;SND.cobble+=(cb-SND.cobble)*0.3;}
  if(!SND.ok||SND.ctx.state!=='running'){SND.lastD=null;return;}
  const t=SND.ctx.currentTime,L=SND.loops,set=(p,v,tc)=>p.setTargetAtTime(v,t,tc||0.25);
  const v=live?S.v:0,ped=live&&T.pedaling&&S.power>5&&(S.sim||S.cadence>15);
  // Abrollgeräusch: höher und lauter mit dem Tempo; auf Pflaster stattdessen Rattern im Takt der Steine
  set(L.roll.g.gain,0.1*sat(v/3)*(0.35+0.65*sat(v/15))*(1-0.6*SND.cobble),0.2);set(L.roll.f.frequency,260+v*32,0.3);
  set(L.cobble.g.gain,0.09*SND.cobble*sat(v/3),0.3);set(L.cobble.o.frequency,Math.max(8,v/0.14),0.2);
  // Kräftiges Treten: bei jedem Tritt (zwei pro Kurbelumdrehung) ein kurzes „Wusch“ der Reifen
  const hard=ped?sat((S.power/Math.max(120,S.ftp)-0.75)/0.6)*sat((v-2)/5):0;
  if(hard>0.02&&S.cadence>30){const per=30/S.cadence;
    if(!SND.nextStroke||SND.nextStroke<t)SND.nextStroke=t+0.02+(Math.PI-(S.legPhase%Math.PI))/Math.PI*per;
    while(SND.nextStroke<t+0.2){sndBurst(SND.nextStroke,Math.min(0.32,per*0.75),900+v*25,350+v*12,0.13*hard,0,SND.bus.bike);SND.nextStroke+=per;}}
  else SND.nextStroke=0;
  // Vorbeifahren: Leitpfosten, Laternen, andere Fahrer
  if(live&&SND.lastD!==null&&S.dist>SND.lastD&&S.dist-SND.lastD<60&&v>4)sndPassBy(SND.lastD+v*0.15,S.dist+v*0.15,v);
  SND.lastD=live?S.dist:null;
  if(live){const pass=(o,d,lat,ov)=>{const g=d-S.dist,pg=o._sg;o._sg=g;
      if(pg!==undefined&&(pg>0)!==(g>0)&&Math.abs(g)<5&&Math.abs(lat-0.8)<4)sndBurst(t+0.01,0.35,1700,500,0.11*(0.3+sat(Math.abs(ov-S.v)/3)),clamp((lat-0.8)/3,-0.9,0.9),SND.bus.amb);};
    for(const b of BOTS)if(b.active)pass(b,b.dist,b.lat,b.v);
    for(const o of ONC.list)if(o.obj.visible)pass(o,o.d,o.lat,-o.v);
    for(const q of NET.peers.values())if(q.obj)pass(q,q.disp,q.lat,q.v||0);}
  if(L.drive){set(L.drive.g.gain,ped?0.18*sat(v/2.5)*(0.7+0.3*sat(v/12)):0,0.2);set(L.drive.s.playbackRate,clamp((S.cadence>20?S.cadence:85)/88,0.65,1.35),0.3);}
  if(L.free){const on=live&&!ped&&v>1.2;set(L.free.g.gain,on?0.1*sat((v-1.2)/5):0,on?0.35:0.12);set(L.free.s.playbackRate,clamp(v/11,0.45,1.3),0.3);}
  const ws=sat((v-2)/16);set(L.wind.g.gain,0.5*ws*ws,0.4);set(L.wind.f.frequency,350+v*45,0.4);
  let water=0,city=0;
  if(live){const p=player.position;
    if(IS_ULM){water=sat(1-(riverDist(p.x,p.z).d-RIVER_HW)/150)*0.5;city=sat(ulmZone(p.x,p.z).d)*0.12;}
    else{let w=0;for(let k=0;k<8;k++){const a=k*Math.PI/4;for(const r of [150,300])if(rawHeight(p.x+Math.cos(a)*r,p.z+Math.sin(a)*r)<0)w+=r<200?1:0.5;}water=sat(w/3)*0.6;}}
  set(L.water.g.gain,water*(IS_ULM?1:0.6+0.4*Math.sin(t*0.9)*Math.sin(t*0.37)),0.8);set(L.city.g.gain,city,1.0);
  if(live&&t>SND.nextBird){SND.nextBird=t+rnd(4,11);if(city<0.2&&Math.random()<0.8)sndBirds();}}

/* ================= Comic-Look: Toon-Materialien, Konturen, Wolken & Details ================= */
let TOON_GRAD=null;
function toonGrad(){if(TOON_GRAD)return TOON_GRAD;
  const d=new Uint8Array([105,105,105,255,175,175,175,255,228,228,228,255,255,255,255,255]);
  TOON_GRAD=new THREE.DataTexture(d,4,1,THREE.RGBAFormat);TOON_GRAD.minFilter=TOON_GRAD.magFilter=THREE.NearestFilter;TOON_GRAD.generateMipmaps=false;TOON_GRAD.needsUpdate=true;return TOON_GRAD;}
function toonMat(m,cache){
  if(!m||!(m.isMeshStandardMaterial||m.isMeshLambertMaterial||m.isMeshPhongMaterial))return m;
  if(cache.has(m))return cache.get(m);
  const t=new THREE.MeshToonMaterial({color:m.color,map:m.map||null,gradientMap:toonGrad(),vertexColors:m.vertexColors,side:m.side,transparent:m.transparent,opacity:m.opacity,alphaTest:m.alphaTest,
    emissive:m.emissive||new THREE.Color(0),emissiveIntensity:m.emissiveIntensity!==undefined?m.emissiveIntensity:1,depthWrite:m.depthWrite,fog:m.fog});
  t.polygonOffset=m.polygonOffset;t.polygonOffsetFactor=m.polygonOffsetFactor;t.polygonOffsetUnits=m.polygonOffsetUnits;
  if(m.flatShading)t.flatShading=true;if(m.skinning)t.skinning=true;if(m.userData.det||m.userData.obc){t.onBeforeCompile=m.onBeforeCompile;t.customProgramCacheKey=m.customProgramCacheKey;}t.userData=m.userData;cache.set(m,t);return t;}
function toonify(root){const cache=new Map();
  root.traverse(o=>{if(!o.isMesh||o.material&&o.material.isShaderMaterial)return;
    o.material=Array.isArray(o.material)?o.material.map(m=>toonMat(m,cache)):toonMat(o.material,cache);});}
// Konturen: Kanten aus dem Tiefenpuffer (Laplace von 1/z) + FXAA
let POST=null;
// Bild-Stil („Look“): klassisch = alter Comic (dicke Tinte bis zum Horizont, Speed-Striche); modern/warm = feine Konturen in
// dunklerer Objektfarbe, die in der Ferne verschwinden, Tiefen-Schattierung in Ecken/unter Dingen (AO aus dem Tiefenpuffer),
// farbiger Dunst in die Ferne, Leuchten heller Stellen (Bloom, nicht auf „niedrig“), Farbstimmung, Unschärfe am Bildrand bei Tempo.
const LOOKS={
  klassisch:{n:'Klassisch (Comic)',refl:0,line:0.92,thick:1,fade:[500,2600],inkMix:0,ao:0,haze:0,hazeK:1/2000,bloom:0,sat:1.05,con:0.16,gain:[1,1,1],lift:0,vig:0.16,comic:1,blur:0,glow:1,light:null},
  modern:{n:'Modern & klar',refl:1,line:0.7,thick:0.72,fade:[35,320],inkMix:1,ao:0.5,haze:0.5,hazeK:1/1400,hazeTint:[0.82,0.9,1.0],bloom:0.3,sat:1.08,con:0.15,gain:[1.02,1.02,1.04],lift:0.0,vig:0.2,comic:0,blur:1,glow:1.35,light:{sun:0.92,hemi:1.08,cool:0.06}},
  warm:{n:'Warm & illustriert',line:0.8,thick:0.85,fade:[55,480],inkMix:1,ao:0.6,haze:0.42,hazeK:1/1300,hazeTint:[0.98,0.92,0.84],bloom:0.32,sat:0.93,con:0.28,gain:[0.99,0.955,0.9],lift:0.0,vig:0.34,comic:0,blur:1,glow:1.5,refl:1,light:{sun:1.0,hemi:0.92,warm:0.05}}};
function curLook(){return LOOKS[S.look]||LOOKS.warm;}
function applyLook(){const k=LOOKS[S.look]?S.look:'warm';document.body.classList.toggle('ui2',k!=='klassisch');document.body.classList.toggle('lk-warm',k==='warm');document.body.classList.toggle('lowq',S.quality==='low');
  if(scene)applyWeather();if(POST)resizePost();const e=$('iLook');if(e)e.value=k;}
function initPost(){
  const size=renderer.getDrawingBufferSize(new THREE.Vector2());
  const dt=new THREE.DepthTexture(size.x,size.y);dt.type=THREE.UnsignedIntType;
  const rtA=new THREE.WebGLRenderTarget(size.x,size.y,{depthTexture:dt,depthBuffer:true,stencilBuffer:false,minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter});
  const rtB=new THREE.WebGLRenderTarget(size.x,size.y,{minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,depthBuffer:false});
  const lo={minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,depthBuffer:false},rtH1=new THREE.WebGLRenderTarget(8,8,lo),rtH2=new THREE.WebGLRenderTarget(8,8,lo);
  const vs='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.0,1.0);}';
  // Bloom: helle Teile auf ¼ Größe (4 Proben), dann getrennt waagerecht/senkrecht weichzeichnen
  const bright=new THREE.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:{t:{value:rtA.texture},px:{value:new THREE.Vector2()}},vertexShader:vs,
    fragmentShader:`uniform sampler2D t;uniform vec2 px;varying vec2 vUv;
      void main(){vec3 c=0.25*(texture2D(t,vUv+px*vec2(-1.0,-1.0)).rgb+texture2D(t,vUv+px*vec2(1.0,-1.0)).rgb+texture2D(t,vUv+px*vec2(-1.0,1.0)).rgb+texture2D(t,vUv+px).rgb);
        float l=dot(c,vec3(0.299,0.587,0.114));gl_FragColor=vec4(c*smoothstep(0.8,1.0,l),1.0);}`});
  const blur=new THREE.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:{t:{value:null},d:{value:new THREE.Vector2()}},vertexShader:vs,
    fragmentShader:`uniform sampler2D t;uniform vec2 d;varying vec2 vUv;
      void main(){vec3 c=texture2D(t,vUv).rgb*0.227;c+=(texture2D(t,vUv+d*1.38).rgb+texture2D(t,vUv-d*1.38).rgb)*0.316;c+=(texture2D(t,vUv+d*3.23).rgb+texture2D(t,vUv-d*3.23).rgb)*0.07;gl_FragColor=vec4(c,1.0);}`});
  const edge=new THREE.ShaderMaterial({depthTest:false,depthWrite:false,
    uniforms:{tCol:{value:rtA.texture},tDep:{value:dt},tBloom:{value:rtH1.texture},px:{value:new THREE.Vector2(1/size.x,1/size.y)},near:{value:camera.near},far:{value:camera.far},ink:{value:new THREE.Color(0x1e0f3a)},thick:{value:1},spd:{value:0},tm:{value:0},asp:{value:1},
      line:{value:0.92},fade:{value:new THREE.Vector2(500,2600)},inkMix:{value:0},aoK:{value:0},hazeK:{value:0},hazeD:{value:1/2000},hazeCol:{value:new THREE.Color()},bloomK:{value:0},
      satK:{value:1.05},conK:{value:0.16},gain:{value:new THREE.Vector3(1,1,1)},lift:{value:0},vig:{value:0.16},comic:{value:1},blurK:{value:0}},
    vertexShader:vs,fragmentShader:`#include <packing>
      uniform sampler2D tCol,tDep,tBloom;uniform vec2 px,fade;uniform float near,far,thick,spd,tm,asp,line,inkMix,aoK,hazeK,hazeD,bloomK,satK,conK,lift,vig,comic,blurK;uniform vec3 ink,hazeCol,gain;varying vec2 vUv;
      float Z(vec2 uv){return -perspectiveDepthToViewZ(texture2D(tDep,uv).x,near,far);}
      float h1(float n){return fract(sin(n*12.9898)*43758.5453);}
      // Comic-Speed-Linien (nur klassisch): helle Striche zum Bildrand hin, 14-mal pro Sekunde neu ausgewürfelt
      vec3 speedLines(vec3 col){if(spd<0.01||comic<0.5)return col;vec2 q=vUv-0.5;q.x*=asp;float r=length(q),a=atan(q.y,q.x)/6.2832*120.0;
        float b=floor(a),f=fract(a),k=floor(tm*14.0),n=h1(b+k*37.1);if(n<1.0-0.5*spd)return col;
        float w=0.12+0.2*h1(b*3.7+k),l=(1.0-smoothstep(w*0.5,w*0.5+0.06,abs(f-0.5)))*smoothstep(0.30+0.2*h1(b*7.3+k*1.7),0.46+0.2*h1(b*7.3+k*1.7),r);
        return mix(col,vec3(1.0),l*0.55*spd);}
      // Farbstimmung: Sättigung, sanfter S-Kontrast, Weißabgleich, angehobene Schatten, Vignette
      vec3 grade(vec3 c){c=c*gain;float l=dot(c,vec3(0.299,0.587,0.114));c=mix(vec3(l),c,satK);c=clamp(c,0.0,1.0);c=mix(c,c*c*(3.0-2.0*c),conK);c=lift+c*(1.0-lift);
        vec2 q=vUv-0.5;return c*(1.0-vig*smoothstep(0.45,1.0,length(q*vec2(1.0,0.82))*1.35));}
      vec3 finish(vec3 c){if(bloomK>0.0)c+=texture2D(tBloom,vUv).rgb*bloomK;return speedLines(grade(c));}
      void main(){vec4 c=texture2D(tCol,vUv);float z=Z(vUv);
        // Tempo: am Bildrand zur Mitte hin verwischen (nicht in der Mitte, die Straße bleibt scharf)
        if(blurK>0.0&&spd>0.01){vec2 q=vUv-0.5;float m=spd*blurK*smoothstep(0.22,0.75,length(q*vec2(asp,1.0)));if(m>0.01){vec3 acc=c.rgb;for(int i=1;i<6;i++)acc+=texture2D(tCol,vUv-q*(float(i)*0.012*m)).rgb;c.rgb=acc/6.0;}}
        if(z>far*0.7){gl_FragColor=vec4(finish(c.rgb),1.0);return;}
        vec3 col=c.rgb;
        // Tiefen-Schattierung: Pixel, die hinter ihrer Umgebung liegen (Ecken, Hauswand am Boden, unter Kronen), etwas dunkler
        if(aoK>0.0){float r=clamp(14.0/z,1.5,22.0),occ=0.0;
          for(int i=0;i<8;i++){float a=float(i)*0.785+0.39;vec2 o=vec2(cos(a),sin(a))*px*r*(i<4?1.0:2.2);float d=z-Z(vUv+o);occ+=smoothstep(0.04,0.5,d)*(1.0-smoothstep(1.2,3.5,d));}
          col*=1.0-aoK*0.5*smoothstep(0.0,1.0,occ/5.0)*(1.0-smoothstep(120.0,400.0,z));}
        // Konturen aus dem Tiefenpuffer
        vec2 o=px*thick;float wc=1.0/z;
        float wl=1.0/Z(vUv-vec2(o.x,0.0)),wr=1.0/Z(vUv+vec2(o.x,0.0)),wu=1.0/Z(vUv+vec2(0.0,o.y)),wd=1.0/Z(vUv-vec2(0.0,o.y));
        float wl2=1.0/Z(vUv+o*vec2(-1.0,1.0)),wr2=1.0/Z(vUv+o),wu2=1.0/Z(vUv-o),wd2=1.0/Z(vUv+o*vec2(1.0,-1.0));
        float lap=(wl+wr+wu+wd-4.0*wc)/wc,lap2=(wl2+wr2+wu2+wd2-4.0*wc)/wc;
        float sil=smoothstep(0.035,0.11,-min(lap,lap2*0.5));
        float crease=smoothstep(0.012,0.04,abs(lap))*smoothstep(0.012,0.04,abs(lap2)*0.5)*0.55;
        float e=max(sil,crease)*(1.0-smoothstep(fade.x,fade.y,z));
        vec3 inkC=mix(ink,col*0.32+ink*0.12,inkMix);col=mix(col,inkC,e*line);
        // farbiger Dunst in der Ferne (Luftperspektive)
        if(hazeK>0.0)col=mix(col,hazeCol,hazeK*(1.0-exp(-z*hazeD)));
        gl_FragColor=vec4(finish(col),1.0);}`});
  const fxaa=new THREE.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:{tDiffuse:{value:rtB.texture},px:{value:new THREE.Vector2(1/size.x,1/size.y)}},vertexShader:vs,
    fragmentShader:`uniform sampler2D tDiffuse;uniform vec2 px;varying vec2 vUv;
      void main(){vec3 nw=texture2D(tDiffuse,vUv+vec2(-1.0,-1.0)*px).rgb,ne=texture2D(tDiffuse,vUv+vec2(1.0,-1.0)*px).rgb,sw=texture2D(tDiffuse,vUv+vec2(-1.0,1.0)*px).rgb,se=texture2D(tDiffuse,vUv+vec2(1.0,1.0)*px).rgb,m=texture2D(tDiffuse,vUv).rgb;
        vec3 L=vec3(0.299,0.587,0.114);float lnw=dot(nw,L),lne=dot(ne,L),lsw=dot(sw,L),lse=dot(se,L),lm=dot(m,L);
        float lmin=min(lm,min(min(lnw,lne),min(lsw,lse))),lmax=max(lm,max(max(lnw,lne),max(lsw,lse)));
        vec2 dir=vec2(-((lnw+lne)-(lsw+lse)),(lnw+lsw)-(lne+lse));
        float red=max((lnw+lne+lsw+lse)*0.03125,1.0/128.0),rcp=1.0/(min(abs(dir.x),abs(dir.y))+red);
        dir=clamp(dir*rcp,vec2(-8.0),vec2(8.0))*px;
        vec3 a=0.5*(texture2D(tDiffuse,vUv+dir*(1.0/3.0-0.5)).rgb+texture2D(tDiffuse,vUv+dir*(2.0/3.0-0.5)).rgb);
        vec3 b=a*0.5+0.25*(texture2D(tDiffuse,vUv-dir*0.5).rgb+texture2D(tDiffuse,vUv+dir*0.5).rgb);
        float lb=dot(b,L);gl_FragColor=vec4((lb<lmin||lb>lmax)?a:b,1.0);}`});
  const quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),edge);quad.frustumCulled=false;const qs=new THREE.Scene();qs.add(quad);
  POST={rtA,rtB,rtH1,rtH2,dt,edge,fxaa,bright,blur,quad,qs,cam:new THREE.OrthographicCamera(-1,1,1,-1,0,1)};
  addEventListener('resize',resizePost);}
function resizePost(){if(!POST)return;const s=renderer.getDrawingBufferSize(new THREE.Vector2());
  POST.rtA.setSize(s.x,s.y);POST.rtB.setSize(s.x,s.y);POST.edge.uniforms.px.value.set(1/s.x,1/s.y);POST.fxaa.uniforms.px.value.set(1/s.x,1/s.y);
  const qx=Math.max(8,Math.round(s.x/4)),qy=Math.max(8,Math.round(s.y/4));POST.rtH1.setSize(qx,qy);POST.rtH2.setSize(qx,qy);POST.bright.uniforms.px.value.set(1/s.x,1/s.y);POST.qx=qx;POST.qy=qy;
  POST.edge.uniforms.thick.value=Math.max(1.4,renderer.getPixelRatio()*1.1)*curLook().thick;POST.look=S.look;}
// Look-Werte in die Shader-Uniforms; Dunstfarbe folgt dem Horizont (Tageszeit/Wetter)
function lookUniforms(){const L=curLook(),u=POST.edge.uniforms,low=S.quality==='low';REFL.value=L.refl||0;
  if(POST.look!==S.look)resizePost();
  u.line.value=S.toon?L.line:0;u.fade.value.set(L.fade[0],L.fade[1]);u.inkMix.value=L.inkMix;u.aoK.value=low?0:L.ao;u.hazeK.value=L.haze*(1-HAZE.value);u.hazeD.value=L.hazeK;
  if(L.hazeTint)u.hazeCol.value.copy(HORIZON).lerp(SKYTOP,0.18).multiply(_lkC.setRGB(L.hazeTint[0],L.hazeTint[1],L.hazeTint[2]));
  u.bloomK.value=low?0:L.bloom;u.satK.value=L.sat;u.conK.value=L.con;u.gain.value.set(L.gain[0],L.gain[1],L.gain[2]);u.lift.value=L.lift;u.vig.value=L.vig;u.comic.value=L.comic;u.blurK.value=L.blur;}
const _lkC=new THREE.Color();
function renderFrame(){
  if(!S.toon&&(S.look==='klassisch')){renderer.render(scene,camera);return;}
  if(!POST){initPost();resizePost();}
  const s=renderer.getDrawingBufferSize(new THREE.Vector2());if(POST.rtA.width!==s.x||POST.rtA.height!==s.y)resizePost();
  lookUniforms();
  POST.edge.uniforms.near.value=camera.near;POST.edge.uniforms.far.value=camera.far;
  {const u=POST.edge.uniforms,L=curLook(),kmh=S.v*3.6,tg=S.started&&!S.paused?(L.comic?sat((kmh-32)/28):sat((kmh-28)/32)):0;u.spd.value+=(tg-u.spd.value)*0.05;u.tm.value=performance.now()/1000;u.asp.value=s.x/s.y;}
  renderer.setRenderTarget(POST.rtA);renderer.render(scene,camera);
  if(POST.edge.uniforms.bloomK.value>0){const P=POST;P.quad.material=P.bright;renderer.setRenderTarget(P.rtH2);renderer.render(P.qs,P.cam);
    P.quad.material=P.blur;P.blur.uniforms.t.value=P.rtH2.texture;P.blur.uniforms.d.value.set(1/P.qx,0);renderer.setRenderTarget(P.rtH1);renderer.render(P.qs,P.cam);
    P.blur.uniforms.t.value=P.rtH1.texture;P.blur.uniforms.d.value.set(0,1/P.qy);renderer.setRenderTarget(P.rtH2);renderer.render(P.qs,P.cam);
    P.blur.uniforms.t.value=P.rtH2.texture;P.blur.uniforms.d.value.set(1.6/P.qx,0);renderer.setRenderTarget(P.rtH1);renderer.render(P.qs,P.cam);
    P.blur.uniforms.t.value=P.rtH1.texture;P.blur.uniforms.d.value.set(0,1.6/P.qy);renderer.setRenderTarget(P.rtH2);renderer.render(P.qs,P.cam);P.edge.uniforms.tBloom.value=P.rtH2.texture;}
  const fx=S.quality!=='low';POST.quad.material=POST.edge;renderer.setRenderTarget(fx?POST.rtB:null);renderer.render(POST.qs,POST.cam);
  if(fx){POST.quad.material=POST.fxaa;renderer.setRenderTarget(null);renderer.render(POST.qs,POST.cam);}}
// Comic-Wolken aus Kugeln
function toonClouds(n,y0,y1){
  const base=new THREE.IcosahedronGeometry(1,2),mat=new THREE.MeshToonMaterial({color:0xffffff,gradientMap:toonGrad(),fog:false,emissive:0x8aa6c8,emissiveIntensity:0.35});
  for(let k=0;k<n;k++){const parts=[],m=4+Math.floor(Math.random()*4),w=rnd(160,320);
    for(let q=0;q<m;q++){const g=base.clone(),r=rnd(0.45,0.8)*w*(q===0||q===m-1?0.7:1);g.scale(r,r*0.82,r*0.9);g.translate((q-(m-1)/2)*w*0.62+rnd(-20,20),rnd(-10,w*0.15)+(q%2)*w*0.12,rnd(-30,30));parts.push(g);}
    const bot=base.clone();bot.scale(w*m*0.34,w*0.18,w*0.5);bot.translate(0,-w*0.25,0);parts.push(bot);
    const g=mergeGeos(parts),c=new THREE.Mesh(g,mat);c.position.set(rnd(-9000,9000),rnd(y0,y1),rnd(-9000,9000));c.rotation.y=rnd(0,6.28);scene.add(c);clouds.push(c);}}
// Hoher Himmel: Schleierwolken (flache, halbdurchsichtige Flächen; nur gut 2 km hoch, damit sie im Blickfeld über dem Horizont liegen) und ein Flugzeug mit Kondensstreifen.
// Hängen in der Wolken-Liste: ziehen mit, werden bei Regen grau und bei Nebel ausgeblendet.
function skyDetails(){const c=document.createElement('canvas');c.width=256;c.height=128;const x=c.getContext('2d'),rng=mulberry32(5);
  for(let k=0;k<46;k++){const cx=rng()*256,cy=18+rng()*92,len=30+rng()*90,w=2+rng()*5,g=x.createLinearGradient(cx-len/2,0,cx+len/2,0);
    g.addColorStop(0,'rgba(255,255,255,0)');g.addColorStop(0.3+rng()*0.4,'rgba(255,255,255,'+(0.10+rng()*0.22).toFixed(2)+')');g.addColorStop(1,'rgba(255,255,255,0)');
    x.fillStyle=g;x.save();x.translate(cx,cy);x.rotate((rng()-0.5)*0.35);x.translate(-cx,-cy);x.beginPath();x.ellipse(cx,cy,len/2,w,0,0,6.283);x.fill();x.restore();}
  const tex=new THREE.CanvasTexture(c),n=S.quality==='low'?7:14;
  for(let k=0;k<n;k++){const m=new THREE.Mesh(new THREE.PlaneGeometry(rnd(4200,7000),rnd(1800,3200)),new THREE.MeshBasicMaterial({map:tex,transparent:true,opacity:rnd(0.5,0.85),depthWrite:false,fog:false,side:THREE.DoubleSide}));
    m.rotation.x=-Math.PI/2;m.rotation.z=rnd(-0.5,0.5);m.position.set(rnd(-9500,9500),rnd(2100,2900),rnd(-9500,9500));m.renderOrder=-7;m.frustumCulled=false;scene.add(m);clouds.push(m);}
  // Kondensstreifen: vorn schmal und kräftig, nach hinten breiter und blasser
  const tc=document.createElement('canvas');tc.width=256;tc.height=16;const y=tc.getContext('2d'),tg=y.createLinearGradient(0,0,256,0);
  tg.addColorStop(0,'rgba(255,255,255,0)');tg.addColorStop(0.75,'rgba(255,255,255,0.55)');tg.addColorStop(1,'rgba(255,255,255,0.95)');y.fillStyle=tg;
  y.beginPath();y.moveTo(0,0);y.lineTo(256,6.5);y.lineTo(256,9.5);y.lineTo(0,16);y.closePath();y.fill();
  const tr2=new THREE.Mesh(new THREE.PlaneGeometry(5200,90),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(tc),transparent:true,depthWrite:false,fog:false,side:THREE.DoubleSide}));
  tr2.rotation.x=-Math.PI/2;const jet=new THREE.Group();jet.add(tr2);
  const pl=new THREE.Mesh(new THREE.ConeGeometry(9,60,5),new THREE.MeshBasicMaterial({color:0xe9eef3,fog:false}));pl.rotation.z=-Math.PI/2;pl.position.x=2630;jet.add(pl);
  jet.position.set(rnd(-6000,2000),3300,(Math.random()<0.5?-1:1)*rnd(5000,8500));jet.rotation.y=rnd(-0.5,0.5);jet.traverse(o=>{o.renderOrder=-7;o.frustumCulled=false;});scene.add(jet);clouds.push(jet);}
function mergeGeos(list){let n=0;for(const g of list){const gg=g.index?g.toNonIndexed():g;g.__n=gg;n+=gg.attributes.position.count;}
  const pos=new Float32Array(n*3),nor=new Float32Array(n*3);let o=0;
  for(const g of list){const gg=g.__n;gg.computeVertexNormals();pos.set(gg.attributes.position.array,o*3);nor.set(gg.attributes.normal.array,o*3);o+=gg.attributes.position.count;}
  const r=new THREE.BufferGeometry();r.setAttribute('position',new THREE.BufferAttribute(pos,3));r.setAttribute('normal',new THREE.BufferAttribute(nor,3));return r;}
// Wimpelkette quer über die Straße
function bunting(d,colors){for(let k=0;k<30;k++){const a=roadAt(d-10),b=roadAt(d+10);if(a.tx*b.tx+a.tz*b.tz>0.985)break;d+=6;}const r=roadAt(d),rx=-r.tz,rz=r.tx,g=new THREE.Group(),H=5.6,span=7.2;
  const pole=new THREE.CylinderGeometry(0.09,0.11,H,6);pole.translate(0,H/2,0);const pm=std(0xf4f1ea,0.7);
  for(const s of [-1,1]){const p=new THREE.Mesh(pole,pm);p.position.set(rx*s*span,0,rz*s*span);g.add(p);}
  const cols=colors||[0xe8463c,0xffd23f,0x3ec1d3,0x7ad35a,0xff7a1a,0xb06fe0,0xffffff];const tri=new THREE.BufferGeometry();
  tri.setAttribute('position',new THREE.Float32BufferAttribute([-0.32,0,0,0.32,0,0,0,-0.75,0],3));tri.computeVertexNormals();
  // alle Wimpel als EIN Mesh, sie flattern im Wind (Attribut flap: 0 oben an der Leine, 1 an der Spitze)
  const n=22,FP=[],FC=[],FF=[],c=new THREE.Color(),ry=Math.atan2(r.tx,r.tz)+Math.PI/2,cr=Math.cos(ry),sr=Math.sin(ry);
  for(let k=0;k<n;k++){const t=k/(n-1),x=-span+2*span*t,sag=Math.pow(2*t-1,2)*1.1-1.1,ox=rx*x,oy=H+sag-0.05,oz=rz*x;c.set(cols[k%cols.length]);
    for(const [px,py,f] of [[-0.32,0,0],[0.32,0,0],[0,-0.75,1]]){FP.push(ox+px*cr,oy+py,oz-px*sr);FC.push(c.r,c.g,c.b);FF.push(f);}}
  const fg=new THREE.BufferGeometry();fg.setAttribute('position',new THREE.Float32BufferAttribute(FP,3));fg.setAttribute('color',new THREE.Float32BufferAttribute(FC,3));fg.setAttribute('flap',new THREE.Float32BufferAttribute(FF,1));fg.computeVertexNormals();
  const fm=std(0xffffff,0.7,0,{side:THREE.DoubleSide,vertexColors:true});fm.userData.obc=true;fm.customProgramCacheKey=()=>'flap1';
  fm.onBeforeCompile=sh=>{sh.uniforms.uT=WIND.t;sh.uniforms.uW=WIND.w;sh.vertexShader='attribute float flap;\nuniform float uT,uW;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n transformed+=normal*flap*(0.1+0.12*uW)*sin(uT*7.0+position.x*1.7+position.z*1.7);');};
  g.add(new THREE.Mesh(fg,fm));
  const line=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([-1,-0.5,0,0.5,1].map(t=>new THREE.Vector3(rx*span*t,H+(t*t)*1.1-1.1+0.02,rz*span*t))),16,0.03,4),std(0x333333));g.add(line);
  g.position.set(r.x,r.h+0.2,r.z);scene.add(g);}
// Blumen am Straßenrand
function flowers(count,ok){const stem=new THREE.CylinderGeometry(0.02,0.02,0.45,4);stem.translate(0,0.22,0);
  const head=new THREE.IcosahedronGeometry(0.13,0);head.translate(0,0.5,0);
  const sm=new THREE.InstancedMesh(stem,std(0x3f8f3a),count),hm=new THREE.InstancedMesh(head,std(0xffffff,0.8,0,{flatShading:true}),count);
  const dm=new THREE.Object3D(),col=new THREE.Color(),cols=[0xe8463c,0xffd23f,0xffffff,0xb06fe0,0xff8fb8,0x3e8fe0];let k=0,tries=0;
  while(k<count&&tries<count*20){tries++;const i=Math.random()*N|0,off=(Math.random()<0.5?-1:1)*rnd(6.5,18),[x,z]=lateralPoint(i,off);if(!ok(x,z)||nearestRoad(x,z,7.2))continue; // in Haarnadelkurven nicht auf dem anderen Ast
    const cl=cols[Math.floor(Math.random()*cols.length)];for(let q=0;q<5&&k<count;q++){const fx=x+rnd(-1.4,1.4),fz=z+rnd(-1.4,1.4);
      dm.position.set(fx,groundH(fx,fz)-0.04,fz);const s=rnd(0.8,1.5);dm.scale.set(s,s,s);dm.rotation.set(0,rnd(0,6),0);dm.updateMatrix();sm.setMatrixAt(k,dm.matrix);hm.setMatrixAt(k,dm.matrix);col.set(cl);hm.setColorAt(k,col);k++;}}
  sm.count=hm.count=k;sm.frustumCulled=hm.frustumCulled=false;scene.add(sm,hm);}
// Heißluftballons
let BALLOONS=[];
function balloons(n,cx,cz,R,y0){const stripes=[[0xe8463c,0xffd23f],[0x3ec1d3,0xffffff],[0x7ad35a,0xff7a1a],[0xb06fe0,0xffd23f],[0xff8fb8,0x3e8fe0]];
  for(let k=0;k<n;k++){const g=new THREE.Group(),[a,b]=stripes[k%stripes.length];
    for(let q=0;q<8;q++){const s=new THREE.Mesh(new THREE.SphereGeometry(9,6,10,q*Math.PI/4,Math.PI/4),std(q%2?a:b,0.7,0,{flatShading:true}));s.scale.y=1.18;g.add(s);}
    const cone=new THREE.Mesh(new THREE.CylinderGeometry(5.6,1.6,6,8,1,true),std(a,0.7,0,{side:THREE.DoubleSide}));cone.position.y=-11.5;g.add(cone);
    const bask=new THREE.Mesh(new THREE.BoxGeometry(2.2,1.6,2.2),std(0x8a5a32));bask.position.y=-17.5;g.add(bask);
    for(const [x,z] of [[-1,-1],[1,-1],[-1,1],[1,1]]){const rope=new THREE.Mesh(new THREE.CylinderGeometry(0.05,0.05,3.4,3),std(0x333333));rope.position.set(x*1.2,-15.6,z*1.2);g.add(rope);}
    const ang=rnd(0,6.28),rr=rnd(R*0.2,R);g.position.set(cx+Math.cos(ang)*rr,y0+rnd(0,160),cz+Math.sin(ang)*rr);g.userData={seed:rnd(0,10),vx:rnd(0.6,1.4),vz:rnd(-0.4,0.4)};
    g.traverse(o=>{if(o.isMesh)o.castShadow=false;});scene.add(g);BALLOONS.push(g);}}
// Vogelschwärme
let BIRDS=[];
function birds(n,o={}){const wing=new THREE.BufferGeometry();wing.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0,-1.4,0.5,-0.35,-1.4,0,0.35, 0,0,0,1.4,0,0.35,1.4,0.5,-0.35],3));wing.computeVertexNormals();
  const m=new THREE.MeshBasicMaterial({color:o.col||0x1e0f3a,side:THREE.DoubleSide}),C=o.cnt||[5,9],Y=o.y||[140,260],R=o.r||[600,1400],SP=o.sp||[0.02,0.04],out=[];
  for(let f=0;f<n;f++){const flock=new THREE.Group(),cnt=C[0]+Math.floor(Math.random()*(C[1]-C[0]+1));
    for(let k=0;k<cnt;k++){const b=new THREE.Mesh(wing,m);const row=Math.ceil(k/2),side=k%2?1:-1;b.position.set(side*row*3,rnd(-0.5,0.5),row*3.5);b.userData.ph=rnd(0,6);flock.add(b);}
    if(o.s)flock.scale.setScalar(o.s);const c=o.center?o.center():[rnd(-600,600),rnd(-600,600)];
    flock.position.set(c[0],rnd(Y[0],Y[1]),c[1]);flock.userData={ang:rnd(0,6.28),r:rnd(R[0],R[1]),sp:rnd(SP[0],SP[1]),cy:flock.position.y,cx:c[0],cz:c[1]};scene.add(flock);BIRDS.push(flock);out.push(flock);}
  return out;}
// Schafe auf Wiesen
function sheep(count,ok){const body=new THREE.IcosahedronGeometry(0.75,1);body.scale(1.25,0.9,0.95);body.translate(0,0.95,0);
  const head=new THREE.BoxGeometry(0.42,0.46,0.5);head.translate(1.0,1.15,0);const leg=new THREE.CylinderGeometry(0.07,0.07,0.6,4);
  const legs=[[0.5,0.3,0.32],[0.5,0.3,-0.32],[-0.5,0.3,0.32],[-0.5,0.3,-0.32]].map(p=>{const g=leg.clone();g.translate(...p);return g;});
  const bm=new THREE.InstancedMesh(body,std(0xf7f4ec,0.9,0,{flatShading:true}),count),hm=new THREE.InstancedMesh(mergeGeos([head,...legs]),std(0x2a2630,0.8),count);
  const dm=new THREE.Object3D();let k=0,tries=0;
  while(k<count&&tries<count*40){tries++;const i=Math.random()*N|0,off=(Math.random()<0.5?-1:1)*rnd(22,70),[x,z]=lateralPoint(i,off);if(!ok(x,z))continue;
    for(let q=0;q<4&&k<count;q++){const sx=x+rnd(-8,8),sz=z+rnd(-8,8);if(nearestRoad(sx,sz,9))continue;dm.position.set(sx,groundH(sx,sz)-0.05,sz);dm.rotation.set(0,rnd(0,6.28),0);const s=rnd(0.9,1.15);dm.scale.set(s,s,s);dm.updateMatrix();bm.setMatrixAt(k,dm.matrix);hm.setMatrixAt(k,dm.matrix);k++;}}
  bm.count=hm.count=k;bm.castShadow=hm.castShadow=true;bm.frustumCulled=hm.frustumCulled=false;scene.add(bm,hm);}
function animExtras(dt,t){
  if(S.started&&player){const dm=animExtras.dm||(animExtras.dm=new THREE.Object3D());
    for(const f of FANS){if(Math.hypot(f.cx-player.position.x,f.cz-player.position.z)>260)continue;
      f.base.forEach((b,k)=>{dm.position.set(b.x,b.y+Math.max(0,Math.sin(t*b.sp+b.ph))*0.28,b.z);dm.rotation.set(0,b.ry+Math.sin(t*2+b.ph)*0.15,0);dm.scale.setScalar(b.s);dm.updateMatrix();for(const m of f.ms)m.setMatrixAt(k,dm.matrix);});
      for(const m of f.ms)m.instanceMatrix.needsUpdate=true;}}
  for(const b of BALLOONS){const u=b.userData;b.position.x+=u.vx*dt;b.position.z+=u.vz*dt;b.position.y+=Math.sin(t*0.2+u.seed)*0.05;b.rotation.y+=dt*0.02;if(b.position.x>5000)b.position.x=-5000;}
  for(const f of BIRDS){const u=f.userData;u.ang+=u.sp*dt;f.position.set(u.cx+Math.cos(u.ang)*u.r,u.cy+Math.sin(u.ang*3)*10,u.cz+Math.sin(u.ang)*u.r);f.rotation.y=-u.ang;
    for(const b of f.children){const s=Math.sin(t*9+b.userData.ph);b.scale.y=0.4+0.9*Math.abs(s);b.rotation.z=s*0.15;}}}

/* ================= Karte (Minikarte im HUD + große Karte im Menü) ================= */
const MAP={bg:null,x0:0,z0:0,mpp:1,mode:'follow',labels:[],rot:0};
function mapLabel(t,x,z,kind){MAP.labels.push({t,x,z,kind:kind||'lm'});}
function buildMapBg(){
  let x0,x1,z0,z1;
  if(IS_ULM){const A=ULM.area;x0=A.x0+2300;x1=A.x1-2300;z0=A.z0+2300;z1=A.z1-2300;}
  else{x0=-3400;x1=3400;z0=-3400;z1=3400;}
  const W=S.quality==='low'?1300:2000,mpp=(x1-x0)/W,H=Math.round((z1-z0)/mpp);
  const c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d');
  MAP.bg=c;MAP.x0=x0;MAP.z0=z0;MAP.mpp=mpp;
  const P=(wx,wz)=>[(wx-x0)/mpp,(wz-z0)/mpp];
  // Untergrund: Höhen-/Flächenfarben aus einem groben Raster
  const st=IS_ULM?40:30,img=x.createImageData(Math.ceil(W*mpp/st),Math.ceil(H*mpp/st));
  for(let j=0;j<img.height;j++)for(let i=0;i<img.width;i++){const wx=x0+i*st,wz=z0+j*st,o=(j*img.width+i)*4;let r,g,b;
    if(IS_ULM){const h=ulmDem(wx,wz),zn=ulmZone(wx,wz),t=clamp((h-470)/150,0,1);
      r=196-50*t;g=226-35*t;b=160-40*t;           // Wiese, höher = dunkler
      if(slopeY(wx,wz)<0.93){r=150;g=196;b=120;}   // Hänge/Wald
      const u=zn.d;if(u>0.05){const cr=[238,232,220];r+=(cr[0]-r)*Math.min(1,u*1.1);g+=(cr[1]-g)*Math.min(1,u*1.1);b+=(cr[2]-b)*Math.min(1,u*1.1);}}
    else{const h=rawHeight(wx,wz),dv=Math.hypot(wx-VOLC.x,wz-VOLC.z);
      if(h<0){const d=clamp(-h/40,0,1);r=120-60*d;g=200-50*d;b=230-20*d;}
      else if(h<2.5){r=245;g=226;b=170;}
      else{const t=clamp(h/300,0,1);r=150+40*t;g=205-60*t;b=110-20*t;if(dv<VOLC.r*0.55){r=196+20*t;g=150-10*t;b=110-20*t;}if(dv<160){r=255;g=110;b=40;}}}
    img.data[o]=r;img.data[o+1]=g;img.data[o+2]=b;img.data[o+3]=255;}
  const tmp=document.createElement('canvas');tmp.width=img.width;tmp.height=img.height;tmp.getContext('2d').putImageData(img,0,0);
  x.imageSmoothingEnabled=true;x.drawImage(tmp,0,0,W,H);
  const line=(pts,w,col,close)=>{x.beginPath();pts.forEach((p,k)=>{const q=P(p[0],p[1]);k?x.lineTo(q[0],q[1]):x.moveTo(q[0],q[1]);});if(close)x.closePath();x.lineWidth=w;x.strokeStyle=col;x.lineJoin=x.lineCap='round';x.stroke();};
  if(IS_ULM){for(const rv of ULM.rivers){const w=(rv.p.reduce((a,q)=>a+q[2]+q[3],0)/rv.p.length);line(rv.p,Math.max(1.5,w/mpp),'#6cc3e8');line(rv.p,Math.max(1,w*0.7/mpp),'#86d3f2');}
    for(const rd of ULM.vroads||[]){line(rd.p,Math.max(2,rd.w*2/mpp)+2,'#9a948a');}
    for(const rd of ULM.vroads||[]){line(rd.p,Math.max(1.5,rd.w*2/mpp),'#ffffff');}}
  // Häuser als Grundrisse
  if(IS_ULM){x.fillStyle='#cbbfae';for(const P2 of MAPPOLY){x.beginPath();P2.forEach((q,k)=>{const a=P(q[0],q[1]);k?x.lineTo(a[0],a[1]):x.moveTo(a[0],a[1]);});x.closePath();x.fill();}
    for(const [bx,bz,bw,bd,ry,alt] of MAPBLD){const q=P(bx,bz);x.save();x.translate(q[0],q[1]);x.rotate(-ry);x.fillStyle=alt?'#d9a98f':'#cbbfae';x.fillRect(-bw/2/mpp,-bd/2/mpp,bw/mpp,bd/mpp);x.restore();}}
  // Wegpunkte der Strecke für das Vektor-Zeichnen
  MAP.route=[];for(let i=0;i<N;i+=3)MAP.route.push([RX[i],RZ[i]]);MAP.route.push([RX[0],RZ[0]]);
  MAP.climbs=CLIMBS.map(cl=>{const pts=[];for(let d=cl.start;d<=cl.end;d+=ds*3){const r=roadAt(d);pts.push([r.x,r.z]);}return pts;});
}
function drawMap(c,opts){
  if(!MAP.bg)return;const dpr=opts.w?1:Math.min(devicePixelRatio,2),w=opts.w||c.clientWidth,h=opts.h||c.clientHeight;if(!w)return;
  if(c.width!==Math.round(w*dpr)||c.height!==Math.round(h*dpr)){c.width=Math.round(w*dpr);c.height=Math.round(h*dpr);}
  const x=c.getContext('2d');x.setTransform(dpr,0,0,dpr,0,0);x.clearRect(0,0,w,h);
  const me=player?player.position:{x:RX[0],z:RZ[0]};let cx,cz,span,rot=0;
  if(opts.mode==='follow'){cx=me.x;cz=me.z;span=opts.span||1400;const r=roadAt(S.dist);rot=-Math.atan2(r.tx,-r.tz);MAP.rot+=((((rot-MAP.rot)%(Math.PI*2))+Math.PI*3)%(Math.PI*2)-Math.PI)*0.15;MAP.rot=Math.atan2(Math.sin(MAP.rot),Math.cos(MAP.rot));rot=MAP.rot;}
  else{let a=1e9,b=-1e9,c2=1e9,d=-1e9;for(let i=0;i<N;i+=8){a=Math.min(a,RX[i]);b=Math.max(b,RX[i]);c2=Math.min(c2,RZ[i]);d=Math.max(d,RZ[i]);}
    cx=(a+b)/2;cz=(c2+d)/2;span=Math.max(b-a,(d-c2)*w/h)*1.12;}
  const sc=w/span; // px pro m
  x.save();x.translate(w/2,h/2);x.rotate(rot);x.scale(sc,sc);x.translate(-cx,-cz);
  x.fillStyle=IS_ULM?'#c4e2a0':'#78c8e6';x.fillRect(cx-span*2,cz-span*2,span*4,span*4);
  x.imageSmoothingEnabled=true;x.drawImage(MAP.bg,MAP.x0,MAP.z0,MAP.bg.width*MAP.mpp,MAP.bg.height*MAP.mpp);
  const px1=1/sc,pl=(pts,wpx,col,close)=>{x.beginPath();pts.forEach((p,k)=>k?x.lineTo(p[0],p[1]):x.moveTo(p[0],p[1]));if(close)x.closePath();x.lineWidth=wpx*px1;x.strokeStyle=col;x.lineJoin=x.lineCap='round';x.stroke();};
  if(IS_ULM&&ULM.vroads){const lim=span*0.9;for(const rd of ULM.vroads){const q=rd.p[0],q2=rd.p[rd.p.length-1];if(opts.mode==='follow'&&Math.hypot(q[0]-cx,q[1]-cz)>lim+3000&&Math.hypot(q2[0]-cx,q2[1]-cz)>lim+3000)continue;pl(rd.p,Math.max(2.5,rd.w*2*sc)+1.5,'#a59d90');}
    for(const rd of ULM.vroads){pl(rd.p,Math.max(1.6,rd.w*2*sc),'#ffffff');}}
  const rw=opts.big?4.5:opts.mode==='follow'?Math.max(4,9*sc):3.6;
  pl(MAP.route,rw+3,'#1e0f3a');pl(MAP.route,rw,'#eb567b');for(const c of MAP.climbs)pl(c,rw,'#e8463c');
  {const q=[RX[0],RZ[0]],r0=8*px1;x.fillStyle='#fff';x.strokeStyle='#1e0f3a';x.lineWidth=2.5*px1;x.beginPath();x.arc(q[0],q[1],r0,0,7);x.fill();x.stroke();
    x.fillStyle='#1e0f3a';const u=r0*0.6;for(let a=0;a<2;a++)for(let b=0;b<2;b++)if((a+b)%2===0)x.fillRect(q[0]-u+a*u,q[1]-u+b*u,u,u);}
  x.restore();
  const T2=(wx,wz)=>{const dx=(wx-cx)*sc,dz=(wz-cz)*sc;return [w/2+dx*Math.cos(rot)-dz*Math.sin(rot),h/2+dx*Math.sin(rot)+dz*Math.cos(rot)];};
  // Wahrzeichen
  x.font=`600 ${opts.big?12:10}px Fredoka,system-ui,sans-serif`;x.textAlign='center';x.textBaseline='bottom';
  const boxes=[],order=MAP.labels.slice().sort((a,b)=>(b.kind==='key')-(a.kind==='key'));
  for(const lb of order){const [px,py]=T2(lb.x,lb.z);if(px<-40||py<-20||px>w+40||py>h+20)continue;
    if(!opts.big&&opts.mode!=='follow'&&lb.kind!=='key')continue;
    const tw=x.measureText(lb.t).width,bx=[px-tw/2-3,py-20,px+tw/2+3,py+5];if(boxes.some(b=>bx[0]<b[2]&&bx[2]>b[0]&&bx[1]<b[3]&&bx[3]>b[1]))continue;boxes.push(bx);
    x.fillStyle=lb.kind==='key'?'#f8d74e':'#fff';x.strokeStyle='#1e0f3a';x.lineWidth=2;x.beginPath();x.arc(px,py,4,0,7);x.fill();x.stroke();
    x.lineWidth=3;x.strokeStyle='rgba(255,250,240,.95)';x.strokeText(lb.t,px,py-5);x.fillStyle='#1e0f3a';x.fillText(lb.t,px,py-5);}
  // andere Fahrer
  const dot=(o,col,r)=>{const [px,py]=T2(o.x,o.z);x.fillStyle=col;x.strokeStyle='#1e0f3a';x.lineWidth=1.5;x.beginPath();x.arc(px,py,r,0,7);x.fill();x.stroke();};
  for(const b of BOTS)if(b.active)dot(b.obj.position,'#'+b.color.toString(16).padStart(6,'0'),3.5);
  if(typeof NET!=='undefined')for(const r of NET.peers.values())if(r.obj)dot(r.obj.position,'#'+(r.col||0x490cb8).toString(16).padStart(6,'0'),5);
  // ich: Pfeil in Fahrtrichtung
  {const r=roadAt(S.dist),[px,py]=T2(me.x,me.z),ang=Math.atan2(r.tz,r.tx)+rot;
    x.save();x.translate(px,py);x.rotate(ang);x.fillStyle='#eb567b';x.strokeStyle='#1e0f3a';x.lineWidth=2;x.beginPath();x.moveTo(9,0);x.lineTo(-6,-6);x.lineTo(-3,0);x.lineTo(-6,6);x.closePath();x.fill();x.stroke();x.restore();}
  // Nordpfeil
  {x.save();x.translate(w-16,16);x.rotate(rot);x.fillStyle='#fffaf0';x.strokeStyle='#1e0f3a';x.lineWidth=1.5;x.beginPath();x.arc(0,0,11,0,7);x.fill();x.stroke();
    x.fillStyle='#e8463c';x.beginPath();x.moveTo(0,-9);x.lineTo(4,0);x.lineTo(-4,0);x.closePath();x.fill();x.fillStyle='#1e0f3a';x.font='700 8px Fredoka,system-ui';x.textBaseline='middle';x.fillText('N',0,4);x.restore();}
  if(opts.mode==='follow'){x.fillStyle='rgba(30,15,58,.75)';x.font='600 10px Fredoka,system-ui';x.textAlign='left';x.textBaseline='bottom';
    const m=Math.round(span/4/100)*100||100,bar=m*sc;x.fillRect(8,h-8,bar,3);x.fillText(m+' m',8,h-12);}
}
let mapT=0;
function updateMap(now){if(MAP.mode==='off'||now-mapT<(S.quality==='low'?400:200))return;mapT=now;drawMap($('mapC'),{mode:MAP.mode});}
function cycleMap(){MAP.mode=MAP.mode==='follow'?'route':MAP.mode==='route'?'off':'follow';applyMapMode();try{localStorage.setItem('kalea_map',MAP.mode);}catch(e){}}
function applyMapMode(){document.body.classList.toggle('map-on',MAP.mode!=='off');$('mapBox').classList.toggle('off',MAP.mode==='off');
  $('mapMode').textContent=MAP.mode==='follow'?'Umgebung':MAP.mode==='route'?'Ganze Strecke':'Karte';mapT=0;}

/* ================= Echte Häuser aus OpenStreetMap (© OpenStreetMap-Mitwirkende, ODbL) ================= */
function osmUnpack(R){const b=[];for(const r of R.b){const f=r[0],p=[];let x=f[0],z=f[1];p.push(x/5,z/5);for(let i=2;i<f.length;i+=2){x+=f[i];z+=f[i+1];p.push(x/5,z/5);}
  b.push({p,b:R.t[r[1]]||'yes',h:r[2]||0,l:r[3]||0,rs:R.r[r[4]||0]||'',rc:r[5]||'',bc:r[6]||''});}
  let cov=null;if(R.cov){const C=R.cov,g=new Uint8Array(C.nx*C.nz);let k=0,v=0;for(const n of C.runs){if(v)g.fill(1,k,k+n);k+=n;v^=1;}cov={...C,g};}
  return {b,ts:Date.parse(R.ts)||Date.now(),embedded:true,cov};}
let OSM_EMBED=null;
const OSM={data:null,polys:[],radius:190,core:620};
const OVERPASS=['https://overpass-api.de/api/interpreter','https://overpass.kumi.systems/api/interpreter','https://overpass.private.coffee/api/interpreter'];
function idb(){return new Promise((res,rej)=>{try{const r=indexedDB.open('kaleaRide',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);}catch(e){rej(e);}});}
async function idbGet(k){try{const db=await idb();return await new Promise(res=>{const t=db.transaction('kv').objectStore('kv').get(k);t.onsuccess=()=>res(t.result||null);t.onerror=()=>res(null);});}catch(e){return null;}}
async function idbSet(k,v){try{const db=await idb();await new Promise((res,rej)=>{const t=db.transaction('kv','readwrite');t.objectStore('kv').put(v,k);t.oncomplete=res;t.onerror=()=>rej(t.error);});return true;}catch(e){return false;}}
async function idbDel(k){try{const db=await idb();await new Promise(res=>{const t=db.transaction('kv','readwrite');t.objectStore('kv').delete(k);t.oncomplete=res;t.onerror=res;});}catch(e){}}
function osmKey(){return 'osm_ulm_'+ROUTE.id+'_v1';}
function localToLL(x,z){const o=ULM_DATA.origin,kx=111320*Math.cos(o[0]*Math.PI/180);return [o[0]-z/110540,o[1]+x/kx];}
// Streckenlinie stark vereinfachen (Douglas-Peucker), damit die Abfrage kurz bleibt
function simplifyLine(P,tol){if(P.length<3)return P;const a=P[0],b=P[P.length-1];let md=0,mi=0;const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)||1;
  for(let i=1;i<P.length-1;i++){const d=Math.abs((P[i][0]-a[0])*dz-(P[i][1]-a[1])*dx)/l;if(d>md){md=d;mi=i;}}
  if(md>tol)return simplifyLine(P.slice(0,mi+1),tol).slice(0,-1).concat(simplifyLine(P.slice(mi),tol));return [a,b];}
function osmQuery(){const P=[];for(let i=0;i<N;i+=3)P.push([RX[i],RZ[i]]);P.push([RX[0],RZ[0]]);
  const h=P.length>>1,SL=simplifyLine(P.slice(0,h+1),12).concat(simplifyLine(P.slice(h),12).slice(1));
  const S2=SL.map(p=>localToLL(p[0],p[1]).map(v=>v.toFixed(5)).join(',')).join(',');
  const m=localToLL(ULM.places.muenster[0],ULM.places.muenster[1]);
  return `[out:json][timeout:120];(way["building"](around:${OSM.radius},${S2});way["building"](around:${OSM.core},${m[0].toFixed(5)},${m[1].toFixed(5)});relation["building"](around:${OSM.radius},${S2}););out geom qt;`;}
function toast(t){const e=$('toast');e.textContent=t;e.classList.remove('hidden');e.classList.remove('pop');void e.offsetWidth;e.classList.add('pop');clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.add('hidden'),7000);}
// Fortschrittsfenster
function osmUi(o){const el=$('osmProg');el.classList.remove('hidden');
  if(o.title!==undefined)$('opTitle').textContent=o.title;if(o.text!==undefined)$('opText').innerHTML=o.text;
  if(o.pct!==undefined){const b=$('opBar');b.classList.toggle('indet',o.pct<0);b.firstElementChild.style.width=(o.pct<0?100:Math.max(2,Math.min(100,o.pct)))+'%';}
  if(o.state!==undefined)el.dataset.state=o.state;
  [1,2,3,4].forEach(k=>{const st=$('ops'+k);st.className=k<o.step?'done':k===o.step?'act':'';});
  $('opBtns').innerHTML=o.btns||'';}
async function osmDownload(){
  const q=osmQuery(),expect=Math.max(1.5,Math.min(30,L/1000*0.55))*1e6;let lastErr='',blocked=0;const t0=performance.now();
  for(const url of OVERPASS){const host=url.split('/')[2];
    osmUi({title:'Echte Häuser laden',state:'busy',step:1,pct:-1,text:`Frage OpenStreetMap-Server <b>${host}</b> an …<br><small>Der Server sucht alle Häuser entlang der Route heraus. Das dauert meist 10–60 Sekunden.</small>`});
    const tick=setInterval(()=>{const sec=Math.round((performance.now()-t0)/1000);$('opText').querySelector('small').textContent=`Der Server sucht alle Häuser entlang der Route heraus – ${sec} s … (meist 10–60 s)`;},1000);
    try{const ctl=new AbortController(),to=setTimeout(()=>ctl.abort(),150000);
      const r=await fetch(url,{method:'POST',body:'data='+encodeURIComponent(q),headers:{'Content-Type':'application/x-www-form-urlencoded'},signal:ctl.signal});
      clearInterval(tick);
      if(!r.ok){clearTimeout(to);lastErr=r.status===429?'Server ausgelastet (429)':r.status===504?'Server überlastet (504)':'Server antwortet '+r.status;continue;}
      // Herunterladen mit Fortschritt
      const total=+r.headers.get('Content-Length')||0,rd=r.body&&r.body.getReader?r.body.getReader():null,chunks=[];let got=0,txt;
      if(rd){for(;;){const {done,value}=await rd.read();if(done)break;chunks.push(value);got+=value.length;
          osmUi({step:2,pct:total?got/total*100:Math.min(95,got/expect*100),text:`Lade Häuserdaten herunter: <b>${(got/1e6).toFixed(1)} MB</b>${total?' von '+(total/1e6).toFixed(1)+' MB':''}`});}
        const all=new Uint8Array(got);let o=0;for(const c of chunks){all.set(c,o);o+=c.length;}txt=new TextDecoder().decode(all);}
      else txt=await r.text();
      clearTimeout(to);
      osmUi({step:3,pct:100,text:`Verarbeite ${(txt.length/1e6).toFixed(1)} MB …`});await new Promise(r2=>setTimeout(r2,30));
      const slim=osmSlim(JSON.parse(txt));if(!slim.b.length){lastErr='keine Häuser in der Antwort';continue;}
      osmUi({step:4,pct:100,text:`Speichere ${slim.b.length.toLocaleString('de-DE')} Häuser auf diesem Gerät …`});
      const ok=await idbSet(osmKey(),slim);
      const sec=Math.round((performance.now()-t0)/1000);
      osmUi({title:'✔ Fertig!',state:'ok',step:5,pct:100,text:`<b>${slim.b.length.toLocaleString('de-DE')} echte Häuser</b> für „${ROUTE.name}“ geladen (${(txt.length/1e6).toFixed(1)} MB, ${sec} s).<br>`+
        (ok?'Sie sind gespeichert und werden ab jetzt bei jedem Start genutzt – auch ohne Internet.':'<b>Achtung:</b> Speichern hat nicht geklappt (privater Modus?). Die Häuser gelten nur bis zum Neuladen.'),
        btns:'<button id="opBuild" class="primary">Welt jetzt neu bauen</button>'});
      if(!ok)OSM.data=slim;
      $('opBuild').onclick=()=>{$('osmProg').classList.add('hidden');if(ok){$('loading').classList.remove('hidden');$('loading').textContent='Baue Ulm mit '+slim.b.length.toLocaleString('de-DE')+' echten Häusern …';rebuildWorld(WORLD,ROUTE.id,$('loading').textContent);}};
      wireOsm();return;}
    catch(e){clearInterval(tick);if(e.name==='AbortError')lastErr='Zeitüberschreitung';else{lastErr=e.message;if(/Failed to fetch|NetworkError|Load failed|blocked/i.test(e.message))blocked++;}}}
  const hint=blocked===OVERPASS.length?'Keiner der Server war erreichbar. Entweder fehlt die Internetverbindung, oder diese Ansicht darf keine fremden Server abfragen (z. B. die Vorschau im Claude-Chat). Öffne die Datei direkt im Browser bzw. in Bluefy.':
    'Die Server sind gerade ausgelastet. Versuch es in ein paar Minuten noch einmal.';
  osmUi({title:'Laden hat nicht geklappt',state:'bad',step:0,pct:0,text:`${hint}<br><small>Letzte Meldung: ${lastErr||'unbekannt'}</small>`,btns:'<button id="opRetry" class="primary">Nochmal versuchen</button><button id="opClose">Schließen</button>'});
  $('opRetry').onclick=osmDownload;$('opClose').onclick=()=>$('osmProg').classList.add('hidden');}
// nur das Nötige behalten: Grundriss (lokale Meter, 0,1 m genau), Höhe, Etagen, Dachform, Art
function osmSlim(js){const out=[];const add=(geom,t)=>{if(!geom||geom.length<4)return;const pts=[];for(const g of geom){const p=ulmLL(g.lon,g.lat);pts.push(Math.round(p[0]*10)/10,Math.round(p[1]*10)/10);}
    out.push({p:pts,h:parseFloat(t.height)||0,l:parseFloat(t['building:levels'])||0,rs:t['roof:shape']||'',b:t.building||'yes',rc:t['roof:colour']||'',bc:t['building:colour']||'',n:t.name||''});};
  for(const el of js.elements||[]){if(el.type==='way')add(el.geometry,el.tags||{});
    else if(el.type==='relation'&&el.members)for(const m of el.members)if(m.role==='outer'&&m.geometry)add(m.geometry,el.tags||{});}
  return {b:out,ts:Date.now()};}
async function osmLoadCached(){if(!IS_ULM)return;const d=await idbGet(osmKey());if(d&&d.b&&d.b.length){OSM.data=d;return;}
  if(!OSM_EMBED&&typeof OSM_RAW!=='undefined')OSM_EMBED=osmUnpack(OSM_RAW);if(OSM_EMBED&&OSM_EMBED.b.length){OSM.data=OSM_EMBED;OSM.embedded=true;}}
function osmCovered(x,z){if(!OSM.data)return false;
  const C=OSM.data.cov;if(C){const i=Math.floor((x-C.x0)/C.c),j=Math.floor((z-C.z0)/C.c);return i>=0&&j>=0&&i<C.nx&&j<C.nz&&C.g[j*C.nx+i]===1;} // fest eingebaute Häuser: nur wo gesucht wurde
  if(Math.hypot(x-ULM.places.muenster[0],z-ULM.places.muenster[1])<OSM.core-20)return true;const nr=nearestRoad(x,z,OSM.radius-25);return !!nr;}
// Mindest-Rechteck (für Satteldächer)
function minRect(P){let best=null;const n=P.length;for(let i=0;i<n;i++){const a=P[i],b=P[(i+1)%n],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);if(l<0.5)continue;const ux=dx/l,uz=dz/l;
    let u0=1e9,u1=-1e9,v0=1e9,v1=-1e9;for(const p of P){const u=p[0]*ux+p[1]*uz,v=-p[0]*uz+p[1]*ux;u0=Math.min(u0,u);u1=Math.max(u1,u);v0=Math.min(v0,v);v1=Math.max(v1,v);}
    const A=(u1-u0)*(v1-v0);if(!best||A<best.A)best={A,ux,uz,u0,u1,v0,v1};}return best;}
function buildOsmBuildings(){
  const d=OSM.data;if(!d)return 0;const rng=mulberry32(99),pick=a=>a[Math.floor(rng()*a.length)];
  const lim=S.quality==='low'?4500:S.quality==='medium'?9000:20000;
  const WC=FAC_COLS,roofCols=ROOF_COLS;
  const IND=/^(industrial|warehouse|commercial|retail|garage|garages|shed|carport|service|hangar|barn|farm_auxiliary|supermarket|roof)$/;
  const snowW=new THREE.Color(0xeef2f6),scol=new THREE.Color();
  const tiles=new Map();const tileOf=(x,z)=>{const k=Math.floor(x/CHUNK)+'|'+Math.floor(z/CHUNK);if(!tiles.has(k))tiles.set(k,{w:{p:[],n:[],u:[],c:[],f:[]},r:{p:[],c:[],u:[]},cx:(Math.floor(x/CHUNK)+0.5)*CHUNK,cz:(Math.floor(z/CHUNK)+0.5)*CHUNK});return tiles.get(k);};
  // Häuser nach Nähe zur Strecke sortieren, damit bei Begrenzung die wichtigen bleiben; nur im Weltbereich (Häuser anderer Umland-Routen weglassen)
  const A=ULM.area;
  const list=d.b.map(b=>{let sx=0,sz=0;const n=b.p.length/2;for(let i=0;i<n;i++){sx+=b.p[i*2];sz+=b.p[i*2+1];}const cx=sx/n,cz=sz/n,nr=nearestRoad(cx,cz,400);return {b,cx,cz,dr:nr?nr.d:400};}).filter(o=>o.cx>A.x0+300&&o.cx<A.x1-300&&o.cz>A.z0+300&&o.cz<A.z1-300).sort((a,b)=>a.dr-b.dr).slice(0,lim);
  const col=new THREE.Color();let cnt=0;
  for(const {b,cx,cz,dr} of list){let P=[];for(let i=0;i<b.p.length;i+=2)P.push([b.p[i],b.p[i+1]]);
    if(P.length>3&&Math.hypot(P[0][0]-P[P.length-1][0],P[0][1]-P[P.length-1][1])<0.3)P.pop();if(P.length<3)continue;
    let A=0;for(let i=0;i<P.length;i++){const a=P[i],c=P[(i+1)%P.length];A+=a[0]*c[1]-c[0]*a[1];}A/=2;if(Math.abs(A)<12)continue;if(A<0)P.reverse();
    if(!footFree(cx,cz,0))continue; // eigene Wahrzeichen-Modelle haben Vorrang
    {const nr=nearestRoad(cx,cz,30);if(nr&&nr.d<6)continue;let onRoad=false;for(const p of P){const q=nearestRoad(p[0],p[1],5);if(q&&q.d<4.6){onRoad=true;break;}}if(onRoad)continue;}
    // Wände dürfen weder die Strecke noch eine Nebenstraße schneiden und nicht im Fluss stehen (Kanten alle 2 m prüfen)
    {let rad=0;for(const p of P)rad=Math.max(rad,Math.hypot(p[0]-cx,p[1]-cz));const wet=riverDist(cx,cz).d<RIVER_HW+rad+4;let bad=false;
      for(let i=0;i<P.length&&!bad;i++){const a=P[i],c=P[(i+1)%P.length],l=Math.hypot(c[0]-a[0],c[1]-a[1]),k=Math.max(1,Math.ceil(l/2));
        for(let q=0;q<k;q++){const x=a[0]+(c[0]-a[0])*q/k,z=a[1]+(c[1]-a[1])*q/k,nr=nearestRoad(x,z,6);
          if(nr&&nr.d<5.1||wet&&riverDist(x,z).d<RIVER_HW-1){bad=true;break;}const vr=nearVRoad(x,z,8);if(vr&&vr.d<(vr.s.w||4)-0.8){bad=true;break;}}}if(bad)continue;}
    const area=Math.abs(A),bt=b.b;let floors=b.l||(bt==='house'||bt==='detached'||bt==='semidetached_house'?2:bt==='garage'||bt==='garages'||bt==='shed'||bt==='carport'||bt==='roof'?1:bt==='industrial'||bt==='warehouse'?2:area<120?2:3+Math.floor(rng()*2));
    let H=b.h||floors*3.2+0.6;if(bt==='church'||bt==='cathedral')H=Math.max(H,16);H=Math.min(H,90);
    let y0=1e9;for(const p of P)y0=Math.min(y0,finalHeight(p[0],p[1]));y0-=0.6;const top=y0+H+0.6;
    const R0=minRect(P),R=R0&&area/R0.A>0.8?R0:null,short=R?Math.min(R.u1-R.u0,R.v1-R.v0):0; // Schrägdach nur auf fast rechteckigen Häusern (sonst ragt es übers Rechteck hinaus)
    let rs=b.rs;if(!rs)rs=(short<16&&area<450&&bt!=='garage'&&bt!=='garages'&&bt!=='industrial'&&bt!=='commercial'&&bt!=='retail')?(rng()<0.75?'gabled':'hipped'):'flat';if(!R)rs='flat';
    // Fassadenstil nach Gebäudeart, Höhe und Viertel (Altstadt, Dorf, Stadt, Vorort), Läden im Erdgeschoss an der Strecke
    const zn=ulmZone(cx,cz),ind=IND.test(bt||''),res=!ind&&!/church|cathedral|chapel/.test(bt||''),r1=rng();let fs;
    if(!res&&!ind)fs=FST.nach;else if(ind)fs=floors>=3&&bt!=='warehouse'?FST.buero:FST.halle;
    else if(bt==='office'||floors>=6&&zn.t==='city')fs=r1<0.6?FST.buero:FST.block;
    else if(floors>=5||bt==='apartments'&&area>500)fs=r1<0.65?FST.block:FST.nach;
    else if(floors>=4&&zn.t!=='alt')fs=r1<0.5?FST.nach:r1<0.8?FST.block:FST.alt;
    else if(zn.t==='alt')fs=area<260&&r1<0.3?FST.fach:r1<0.62?FST.alt:r1<0.85?FST.laeden:FST.nach;
    else if(zn.n)fs=r1<0.14?FST.fach:r1<0.5?FST.laeden:FST.nach;
    else if(zn.t==='city')fs=r1<0.45?FST.alt:r1<0.6?FST.laeden:r1<0.85?FST.nach:FST.block;
    else fs=r1<0.25?FST.alt:r1<0.5?FST.laeden:FST.nach;
    const shop=res&&(zn.t==='alt'||zn.t==='city')&&dr<26&&floors>=3&&fs!==FST.fach&&rng()<0.55;
    const t=tileOf(cx,cz),wc=b.bc?safeCol(b.bc,pick(WC[fs]),'wall'):pick(WC[fs]),rc=b.rc?safeCol(b.rc,pick(roofCols),'roof'):pick(roofCols);
    // Wände: echte Umrisse, UV = Fensterachsen (3,4 m) × Etagen (3,1 m); Sockel (unten ca. 1 m dunkler) bzw. Laden-Erdgeschoss
    col.set(wc);const pc=col.clone().multiplyScalar(0.8).lerp(new THREE.Color(0x8d877d),0.35);let u=Math.floor(rng()*60);const W=t.w,yp=Math.min(top-0.5,y0+1.55),V=y=>(y-y0-0.6)/3.1,ys=Math.min(top,y0+3.7);
    const bands=shop?[[y0,ys,col,FST.laden,y=>(y-y0)/3.7],[ys,top,col,fs,V]]:[[y0,yp,pc,fs,V],[yp,top,col,fs,V]];
    for(let i=0;i<P.length;i++){const a=P[i],c=P[(i+1)%P.length],l=Math.hypot(c[0]-a[0],c[1]-a[1]);if(l<0.05)continue;const nx=(c[1]-a[1])/l,nz=-(c[0]-a[0])/l,u1=u+l/3.4;
      for(const [ya,yb,cc,st,VV] of bands){if(yb-ya<0.05)continue;const va=VV(ya),vb=VV(yb);
        const quad=[[a[0],ya,a[1],u,va],[c[0],ya,c[1],u1,va],[c[0],yb,c[1],u1,vb],[a[0],ya,a[1],u,va],[c[0],yb,c[1],u1,vb],[a[0],yb,a[1],u,vb]];
        for(const q of quad){W.p.push(q[0]-t.cx,q[1],q[2]-t.cz);W.n.push(-nx,0,-nz);W.u.push(q[3],q[4]);W.c.push(cc.r,cc.g,cc.b);W.f.push(st);}}u=u1;}
    // Dach
    col.set(rs==='flat'?(rng()<0.1&&res?0x6f7d4c:0x8f8a84):rc);const Rf=t.r;let plain=rs==='flat'||!R||short>24;
    // Ziegel-Textur: Reihen nach der Höhe, Spalten schräg über x+z; Flachdächer und Giebel einfarbig (fester Punkt der Textur); Schnee auf schrägen und flachen Flächen
    const tri=(a,b2,c)=>{let cc=col;if(SEAS.snow){const ex=b2[0]-a[0],ey=b2[1]-a[1],ez=b2[2]-a[2],fx=c[0]-a[0],fy=c[1]-a[1],fz=c[2]-a[2],ny=ez*fx-ex*fz,nl=Math.hypot(ey*fz-ez*fy,ny,ex*fy-ey*fx)||1;
        if(Math.abs(ny/nl)>0.4)cc=scol.copy(col).lerp(snowW,0.85);}
      for(const q of [a,b2,c]){Rf.p.push(q[0]-t.cx,q[1],q[2]-t.cz);Rf.c.push(cc.r,cc.g,cc.b);if(plain)Rf.u.push(0.042,0.978);else Rf.u.push((q[0]+q[2])/3.6,q[1]/3.5);}};
    if(rs==='flat'||!R||short>24){const tris=THREE.ShapeUtils.triangulateShape(P.map(p=>new THREE.Vector2(p[0],p[1])),[]);for(const [i0,i1,i2] of tris)tri([P[i0][0],top,P[i0][1]],[P[i2][0],top,P[i2][1]],[P[i1][0],top,P[i1][1]]);}
    else{// Sattel- oder Walmdach über dem Mindest-Rechteck, First entlang der langen Seite
      const {ux,uz,u0,u1:uu1,v0,v1}=R,lu=uu1-u0,lv=v1-v0,alongU=lu>=lv,o=0.5;
      const P2=(u2,v2)=>[u2*ux-v2*uz,u2*uz+v2*ux];const rh=Math.min(9,short*0.45);
      let c0,c1,c2,c3,r0,r1;
      if(alongU){const vm=(v0+v1)/2,hip=rs==='hipped'?lv*0.45:0;c0=P2(u0-o,v0-o);c1=P2(uu1+o,v0-o);c2=P2(uu1+o,v1+o);c3=P2(u0-o,v1+o);r0=P2(u0+hip,vm);r1=P2(uu1-hip,vm);}
      else{const um=(u0+uu1)/2,hip=rs==='hipped'?lu*0.45:0;c0=P2(u0-o,v1+o);c1=P2(u0-o,v0-o);c2=P2(uu1+o,v0-o);c3=P2(uu1+o,v1+o);r0=P2(um,v1-hip);r1=P2(um,v0+hip);}
      const T=(p)=>[p[0],top,p[1]],Rr=(p)=>[p[0],top+rh,p[1]];
      tri(T(c0),Rr(r0),T(c1));tri(T(c1),Rr(r0),Rr(r1));tri(T(c2),T(c3),Rr(r1));tri(T(c3),Rr(r0),Rr(r1));tri(T(c3),T(c0),Rr(r0));tri(T(c1),Rr(r1),T(c2));
      // Giebeldreiecke aus Wandfarbe
      if(rs!=='hipped'){col.set(wc);plain=true;tri(T(c3),T(c0),Rr(r0));tri(T(c1),T(c2),Rr(r1));col.set(rc);}
      // Kamin, Gauben, Solaranlage – im Rahmen a = entlang des Firsts, b = quer dazu
      if(res&&S.quality!=='low'){const a0=alongU?u0:v0,a1=alongU?uu1:v1,b0=alongU?v0:u0,b1=alongU?v1:uu1,Pab=(a,b)=>alongU?P2(a,b):P2(b,a),bm=(b0+b1)/2,hb=(b1-b0)/2+o,hipA=rs==='hipped'?(b1-b0)*0.45:0;
        const RH=b=>top+rh*(1-Math.abs(b-bm)/hb),Q=(a,b,y)=>{const p=Pab(a,b);return [p[0],y,p[1]];},quad=(p1,p2,p3,p4)=>{tri(p1,p2,p3);tri(p1,p3,p4);},la=a1-a0-2*hipA;
        const boxAB=(aa,ab,ba,bb,ya,yb)=>{quad(Q(aa,ba,ya),Q(ab,ba,ya),Q(ab,ba,yb),Q(aa,ba,yb));quad(Q(aa,bb,ya),Q(ab,bb,ya),Q(ab,bb,yb),Q(aa,bb,yb));
          quad(Q(aa,ba,ya),Q(aa,bb,ya),Q(aa,bb,yb),Q(aa,ba,yb));quad(Q(ab,ba,ya),Q(ab,bb,ya),Q(ab,bb,yb),Q(ab,ba,yb));quad(Q(aa,ba,yb),Q(ab,ba,yb),Q(ab,bb,yb),Q(aa,bb,yb));};
        plain=true;
        if(la>2&&rng()<0.6){const a=a0+hipA+la*(0.15+rng()*0.7),b=bm+(rng()<0.5?-1:1)*hb*(0.05+rng()*0.3),w=0.32;col.set(rng()<0.6?0x8a4a3a:0xb0aaa0);boxAB(a-w,a+w,b-w,b+w,RH(b)-0.5,Math.max(RH(b),top+rh*0.85)+0.9);}
        if(floors>=2&&la>7&&rh>2.2&&rng()<(zn.t==='alt'?0.65:0.35)){const n=Math.min(3,Math.floor(la/4.5));
          for(const sd of rng()<0.5?[-1,1]:[rng()<0.5?-1:1])for(let q=0;q<n;q++){const a=a0+hipA+la*(q+0.5)/n,bf=bm+sd*hb*0.6,yf=RH(bf),yt=yf+1.45;if(yt>top+rh*0.88)continue;
            const bb=bm+sd*hb*(1-(yt-top)/rh),Bf=bf+sd*0.02;col.set(wc);quad(Q(a-0.8,bf,yf-0.2),Q(a+0.8,bf,yf-0.2),Q(a+0.8,bf,yt),Q(a-0.8,bf,yt));
            for(const e of [-0.8,0.8]){tri(Q(a+e,bf,yf-0.2),Q(a+e,bb,yt),Q(a+e,bf,yt));}
            col.set(0x33414e);quad(Q(a-0.5,Bf,yf+0.25),Q(a+0.5,Bf,yf+0.25),Q(a+0.5,Bf,yt-0.2),Q(a-0.5,Bf,yt-0.2));
            col.set(rc);quad(Q(a-0.95,bf+sd*0.2,yt+0.06),Q(a+0.95,bf+sd*0.2,yt+0.06),Q(a+0.95,bb,yt+0.06),Q(a-0.95,bb,yt+0.06));}}
        {const bz=alongU?ux:uz,sd=bz>0?1:-1;if(Math.abs(bz)>0.3&&la>3.5&&rng()<0.17){col.set(0x26344c);const ba=bm+sd*hb*0.14,bb=bm+sd*hb*0.74,aa=a0+hipA+0.8,ab=a1-hipA-0.8;
          quad(Q(aa,ba,RH(ba)+0.1),Q(ab,ba,RH(ba)+0.1),Q(ab,bb,RH(bb)+0.1),Q(aa,bb,RH(bb)+0.1));}}
        col.set(rc);}}
    MAPPOLY.push(P);camOccAdd(P,top);cnt++;}
  const wallMat=facadeMat(),roofMat=new THREE.MeshStandardMaterial({map:roofTileTex(),vertexColors:true,roughness:0.85,flatShading:true,side:THREE.DoubleSide});
  for(const t of tiles.values()){
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(t.w.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(t.w.n,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(t.w.u,2));g.setAttribute('color',new THREE.Float32BufferAttribute(t.w.c,3));g.setAttribute('fst',new THREE.Float32BufferAttribute(t.w.f,1));
    const m=new THREE.Mesh(g,wallMat);m.position.set(t.cx,0,t.cz);m.castShadow=m.receiveShadow=true;scene.add(m);CULLS.push(m);
    if(t.r.p.length){const g2=new THREE.BufferGeometry();g2.setAttribute('position',new THREE.Float32BufferAttribute(t.r.p,3));g2.setAttribute('color',new THREE.Float32BufferAttribute(t.r.c,3));g2.setAttribute('uv',new THREE.Float32BufferAttribute(t.r.u,2));g2.computeVertexNormals();
      const m2=new THREE.Mesh(g2,roofMat);m2.position.set(t.cx,0,t.cz);m2.castShadow=m2.receiveShadow=true;scene.add(m2);CULLS.push(m2);}}
  console.log('OSM-Häuser',cnt);return cnt;}
const MAPPOLY=[];
// OSM-Farbangaben ("red", "black", …) in natürliche Töne übersetzen
function safeCol(s,fb,kind){try{const c=new THREE.Color(),h={};c.set(s.trim().toLowerCase());c.getHSL(h);
    if(kind==='roof'){h.s=Math.min(h.s,0.45);h.l=Math.min(0.4,Math.max(0.24,h.l*0.75));}else{h.s=Math.min(h.s,0.3);h.l=Math.max(0.74,Math.min(0.92,h.l));}
    c.setHSL(h.h,h.s,h.l);return c.getHex();}catch(e){return fb;}}
async function osmClear(){await idbDel(osmKey());$('vOsm').textContent='Gelöscht – Welt wird neu gebaut …';rebuildWorld(WORLD,ROUTE.id,'Welt wird neu gebaut …');}
function wireOsm(){if(!IS_ULM){$('osmBox').classList.add('hidden');return;}
  const on=!!OSM.data,n=on?OSM.data.b.length:0;$('osmBox').classList.toggle('on',on);
  $('vOsmBadge').textContent=on?'✔ aktiv':'aus';
  $('vOsm').innerHTML=on?`<b>${n.toLocaleString('de-DE')}</b> echte Häuser ${OSM.embedded?'fest eingebaut':'für diese Route'} (Stand ${new Date(OSM.data.ts).toLocaleDateString('de-DE')})${OSM.built?` · <b>${OSM.built.toLocaleString('de-DE')}</b> davon in der Welt aufgebaut`:''}.`:'Noch nicht geladen – die Häuser entlang der Route sind ausgedacht.';
  $('bOsm').textContent=on?'Aktualisieren':'Echte Häuser laden';$('bOsm').disabled=false;$('bOsm').onclick=osmDownload;$('bOsmDel').classList.toggle('hidden',!on||OSM.embedded);$('bOsmDel').onclick=osmClear;}

/* ================= Kamera & Loop ================= */
const VIEWS=[{back:5.2,up:1.9,look:7,lat:0.8},{back:2.6,up:1.45,look:10,lat:0.95},{back:18,up:9,look:4,lat:0.8},{back:-4,up:1.3,look:-1,lat:2.4},{fp:1,back:0,up:0,look:16,lat:0.8}];
const VIEW_NAMES=['Hinter dir','Nah dahinter','Von oben','Von vorn','Ich-Sicht'];
// Ich-Sicht ohne Anzeigen: nur Lenker und Radcomputer (Menü-Knopf und Kamera-Knopf bleiben schwach sichtbar, Meldungen/Banner bleiben)
function applyFpClean(){document.body.classList.toggle('fpclean',!!S.fpClean);const c=$('iFpClean');if(c)c.checked=!!S.fpClean;}
function toggleFpClean(){S.fpClean=!S.fpClean;applyFpClean();saveSettings();toast(S.fpClean?'🎥 Ich-Sicht: nur Radcomputer (Taste H)':'🎥 Ich-Sicht: alle Anzeigen');}
function camNext(){S.cam=(S.cam+1)%VIEWS.length;toast('🎥 '+VIEW_NAMES[S.cam]+(VIEWS[S.cam].fp?' – Lenker und Radcomputer':''));saveSettings();}
// ---- Ich-Sicht: Kamera in den Augen des eigenen Fahrers. Kopf ausgeblendet, man sieht Arme, Lenker, Vorderrad, Knie und einen
// Radcomputer mit echten Werten. Alles hängt am Rad-Knochen (wiegt im Wiegetritt mit), der Kopf bleibt ruhiger: Kurvenlage halb,
// leichtes Atmen und Kopfnicken, Rubbeln auf Pflaster. Blick etwas nach unten wie beim echten Fahren.
const FPV={dev:null,cv:null,tex:null,t:0,page:0,auto:null,autoDone:false,dir:new THREE.Vector3(),eye:new THREE.Vector3(),on:false,pitch:0.24};
const _fpL=new THREE.Matrix4(),_fpV=new THREE.Vector3(),_fpU=new THREE.Vector3();
function fpvDevice(){if(FPV.dev)return FPV.dev;
  const cv=document.createElement('canvas');cv.width=240;cv.height=352;FPV.cv=cv;FPV.tex=new THREE.CanvasTexture(cv);FPV.tex.anisotropy=4;
  const g=new THREE.Group(),dark=new THREE.MeshToonMaterial({color:0x2b2d33,gradientMap:toonGrad()}),blk=new THREE.MeshToonMaterial({color:0x141518,gradientMap:toonGrad()});
  const W=0.066,L=0.096,H=0.017,body=new THREE.Mesh(new THREE.BoxGeometry(W,H,L),dark);g.add(body);
  for(const s of [-1,1]){const b=new THREE.Mesh(new THREE.BoxGeometry(0.004,0.007,0.014),blk);b.position.set(s*(W/2+0.001),0,-0.02);g.add(b);}
  const scr=new THREE.Mesh(new THREE.PlaneGeometry(W-0.008,L-0.012),new THREE.MeshBasicMaterial({map:FPV.tex,toneMapped:false}));
  scr.rotation.x=-Math.PI/2;scr.rotation.z=Math.PI;scr.position.set(0,H/2+0.0006,0.002);g.add(scr);
  const dev=new THREE.Group();dev.add(g);dev.userData.dev=g;dev.matrixAutoUpdate=false;FPV.dev=dev;
  // eigene Arme: Oberarm (Trikot), Unterarm (Haut bzw. langes Trikot im Winter), Ellbogen-Kugel, Handschuh mit Fingern um den Griff
  const cyl=(r0,r1)=>{const c=new THREE.CylinderGeometry(r1,r0,1,12,1,true);c.translate(0,0.5,0);return c;},tm=c=>new THREE.MeshToonMaterial({color:c,gradientMap:toonGrad()});
  {const mt=new THREE.Mesh(cyl(0.007,0.007),new THREE.MeshToonMaterial({color:0x141518,gradientMap:toonGrad()}));fpvLimb(mt,new THREE.Vector3(0,0.906,0.6),new THREE.Vector3(0,0.918,0.69));dev.add(mt);} // Vorbau-Halter, liegt unter dem Gerät
  FPV.mat={sl:tm(0xffffff),sk:tm(0xcf9872),gl:tm(0x1d1e22),fi:tm(0xcf9872)};FPV.arms=[];
  for(const sd of [1,-1]){const ua=new THREE.Mesh(cyl(0.052,0.043),FPV.mat.sl),fa=new THREE.Mesh(cyl(0.041,0.031),FPV.mat.sk),el=new THREE.Mesh(new THREE.SphereGeometry(0.042,12,8),FPV.mat.sk);
    const hand=new THREE.Group(),palm=new THREE.Mesh(new THREE.SphereGeometry(1,14,10),FPV.mat.gl);palm.scale.set(0.036,0.03,0.058);palm.position.set(0,0.026,-0.005);hand.add(palm);
    palm.scale.set(0.044,0.033,0.07);palm.position.set(0,0.03,-0.01);
    const fing=new THREE.Mesh(new THREE.TorusGeometry(0.03,0.014,8,14,Math.PI*1.1),FPV.mat.fi);fing.rotation.set(0,Math.PI/2,0);fing.rotation.z=-0.2;fing.scale.set(1,1,2.2);fing.position.set(0,0.0,0.035);hand.add(fing);
    const th=new THREE.Mesh(new THREE.CylinderGeometry(0.012,0.014,0.06,8),FPV.mat.fi);th.rotation.set(1.2,0,sd*0.5);th.position.set(-sd*0.03,0.01,0.01);hand.add(th);
    const cuff=new THREE.Mesh(new THREE.CylinderGeometry(0.032,0.034,0.03,12),FPV.mat.gl);cuff.rotation.x=Math.PI/2-0.5;cuff.position.set(0,0.03,-0.055);hand.add(cuff);
    hand.position.set(sd*0.206,0.912,0.62);hand.rotation.set(-0.3,0,0);
    for(const m of [ua,fa,el,hand])dev.add(m);FPV.arms.push({sd,ua,fa,el,hand,fing,th,palm,f0:fing.position.clone(),r0:fing.rotation.clone()});}
  return dev;}
const _fpA=new THREE.Vector3(),_fpB=new THREE.Vector3(),_fpY=new THREE.Vector3(0,1,0),_fpI=new THREE.Matrix4();
function fpvLimb(m,a,b){_fpB.copy(b).sub(a);const L=_fpB.length();m.position.copy(a);m.quaternion.setFromUnitVectors(_fpY,_fpB.multiplyScalar(1/L));m.scale.set(1,L,1);}
// Schulter sitzt knapp neben/unter der Kamera (außerhalb des Bilds), Handgelenk am Griff, Ellbogen leicht gebeugt nach außen
function fpvArms(eyeW,stand,dt){const dev=FPV.dev;dev.updateMatrixWorld(true);_fpI.copy(dev.matrixWorld).invert();const eL=_fpA.copy(eyeW).applyMatrix4(_fpI),cold=riderCold();
  FPV.mat.sl.color.set(player.userData.col||0xeb567b);FPV.mat.sk.color.set(cold?(player.userData.col||0xeb567b):0xc07f62);FPV.mat.fi.color.set(cold?0x2a2c30:0xc07f62);
  for(const A of FPV.arms){const sh=new THREE.Vector3(eL.x+A.sd*0.2,eL.y-0.24,eL.z-0.06),wr=new THREE.Vector3(A.sd*0.205,0.95,0.565);
    const el=sh.clone().lerp(wr,0.5).add(new THREE.Vector3(A.sd*(0.07+0.05*stand),-0.07,0));
    fpvLimb(A.ua,sh,el);fpvLimb(A.fa,el,wr);A.el.position.copy(el);
    // Schalten: rechte Hand (sd −1), Finger schwenken den Griff nach innen (hoch = kleiner Hebel, kurz; runter = großer Hebel, weiter);
    // Bremsen: Finger greifen vorn um den Bremshebel und ziehen, Hand kippt vor, der Kopf nickt mit der Verzögerung leicht nach vorn
    const sf=A.sd<0?FPV.shf:0,bk=FPV.brk,f=A.fing;
    f.position.copy(A.f0);f.rotation.copy(A.r0);
    f.position.x+=-A.sd*sf*(FPV.shUp?0.014:0.024);f.rotation.y+=-A.sd*sf*(FPV.shUp?0.35:0.6);
    f.position.z+=0.022*bk;f.position.y-=0.022*bk;f.rotation.x+=0.7*bk;f.scale.set(1,1,2.2+0.8*bk);
    A.th.rotation.x=1.2-0.25*bk;A.hand.rotation.set(-0.3-0.22*bk,0,-A.sd*0.12*sf);A.hand.position.set(A.sd*0.206,0.912-0.008*bk,0.62+0.012*bk);}}
function fpvHands(dt){const now=performance.now(),ts=(now-(S.shiftT||-1e9))/380;FPV.shf=ts<1?Math.sin(Math.PI*Math.min(1,ts*1.15)):0;FPV.shUp=S.upT===S.shiftT;
  const tb=now-(S.brakeT||-1e9)<350?1:0;FPV.brk=(FPV.brk||0)+(tb-(FPV.brk||0))*Math.min(1,dt*(tb?12:5));}
// Radcomputer-Seiten wie am echten Gerät: Taste D, Click-Aktion „page“ (Standard: A rechts), Tippen aufs Bild in der Ich-Sicht.
// Vor und in einem Anstieg geht die Anstiegs-Seite von selbst auf und danach wieder zu (außer man hat selbst umgeschaltet).
const FPV_PAGES=[['daten','Daten'],['karte','Karte'],['anstieg','Anstieg'],['leistung','Leistung'],['fahrt','Fahrt']];
function fpvPage(d){FPV.page=((FPV.page||0)+d+FPV_PAGES.length)%FPV_PAGES.length;FPV.auto=null;FPV.autoDone=true;FPV.t=0;
  if(!(VIEWS[S.cam]&&VIEWS[S.cam].fp))toast('🖥️ Radcomputer: '+FPV_PAGES[FPV.page][1]+' (in der Ich-Sicht, Taste C)');}
function fmtT(sec){sec=Math.max(0,Math.round(sec));return (sec>=3600?Math.floor(sec/3600)+':':'')+String(Math.floor(sec/60)%60).padStart(sec>=3600?2:1,'0')+':'+String(sec%60).padStart(2,'0');}
const fmtK=(v,n)=>v.toFixed(n).replace('.',',');
// Anstieg vor/unter mir: {c, in (m im Anstieg) | dd (m bis zum Fuß)}
function climbNow(){const d=((S.dist%L)+L)%L;let best=null;for(const c of CLIMBS){const q=((d-c.start)%L+L)%L;if(q<=c.len)return {c,in:q};const dd=((c.start-d)%L+L)%L;if(!best||dd<best.dd)best={c,dd};}return best;}
function fpvAutoPage(){const cn=climbNow(),near=cn&&(cn.in!==undefined||cn.dd<300);
  if(near&&FPV.page!==2&&FPV.auto===null&&!FPV.autoDone){FPV.auto=FPV.page||0;FPV.page=2;}
  if(!near){FPV.autoDone=false;if(FPV.auto!==null&&FPV.page===2){FPV.page=FPV.auto;}FPV.auto=null;}
  else if(FPV.page!==2&&FPV.auto!==null){FPV.auto=null;FPV.autoDone=true;}} // selbst weggeschaltet: bis zum nächsten Anstieg in Ruhe lassen
const GRC=g=>g<3?'#5aa65a':g<6?'#e6c13a':g<9?'#e8862e':g<12?'#d9442f':'#8e1f3a';
function fpvDraw(){const c=FPV.cv,x=c.getContext('2d'),w=c.width,h=c.height,gr=gradeAt(S.dist)*100,el=S.elapsed||0,hp=S.hidePow,pg=FPV.page||0;
  x.fillStyle='#d9dfd6';x.fillRect(0,0,w,h);x.fillStyle='#16181c';x.fillRect(0,0,w,34);
  const f=(t,sz,X,Y,al,col)=>{x.font=`700 ${sz}px Arial,Helvetica,sans-serif`;x.textAlign=al||'center';x.fillStyle=col||'#111';x.fillText(t,X,Y);};
  const lab=(t,X,Y)=>f(t,17,X,Y,'center','#3d424a'),P=Math.round(T.pedaling?S.power:0);
  f(fmtT(el),22,10,25,'left','#eee');
  {const tw=ergActive()?targetWatts():null;if(tw!==null)f('Ziel '+Math.round(tw)+' W',22,w-10,25,'right','#7ee0a0');else if(S.vshift||S.sim)f('Gang '+(S.gear+1),22,w-10,25,'right','#f8d74e');}
    const grid=(rows)=>{/* rows: [[label,wert,größe],…] je zwei pro Zeile */const rh=(h-34)/Math.ceil(rows.length/2);x.fillStyle='#16181c';
    for(let r=1;r<Math.ceil(rows.length/2);r++)x.fillRect(0,34+r*rh-1.5,w,3);x.fillRect(w/2-1.5,34,3,h-34);
    rows.forEach(([l,v,sz],i)=>{const X=i%2?w*3/4:w/4,Y=34+Math.floor(i/2)*rh;lab(l,X,Y+24);f(v,sz||44,X,Y+rh-14);});};
  if(pg===0){x.fillStyle='#16181c';x.fillRect(0,140,w,3);x.fillRect(0,246,w,3);x.fillRect(w/2-1.5,143,3,h-143);
    lab('km/h',w/2,58);f(fmtK(S.v*3.6,1),84,w/2,130);
    lab('WATT',w/4,166);f(hp?'–':String(P),58,w/4,230);
    lab('TRITT',w*3/4,166);f(String(Math.round(S.cadence||0)),58,w*3/4,230);
    lab('PULS',w/4,272);f(S.hr?String(S.hr):'–',58,w/4,336);
    lab('STEIGUNG %',w*3/4,272);f(fmtK(Math.abs(gr)<0.05?0:gr,1),52,w*3/4,336);}
  else if(pg===1){/* Karte: mitdrehend, Fahrtrichtung oben, darunter Tempo und nächster Anstieg */
    if(!FPV.mc){FPV.mc=document.createElement('canvas');FPV.mc.width=w;FPV.mc.height=h-34-46;}
    drawMap(FPV.mc,{mode:'follow',span:650,w:FPV.mc.width,h:FPV.mc.height});x.drawImage(FPV.mc,0,34);
    x.fillStyle='#16181c';x.fillRect(0,h-46,w,46);const cn=climbNow();
    f(fmtK(S.v*3.6,1)+' km/h',22,10,h-16,'left','#fff');
    f(cn?(cn.in!==undefined?'▲ noch '+fmtK((cn.c.len-cn.in)/1000,1)+' km':'▲ in '+fmtK(cn.dd/1000,1)+' km'):(IS_ULM?String(RNAME[Math.floor((((S.dist%L)+L)%L)/ds)%N]||'').slice(0,14):''),18,w-10,h-16,'right','#f8d74e');}
  else if(pg===2){/* Anstieg: Profil farbig nach Steigung, Rest-km und -hm; ohne Anstieg die nächsten 3 km */
    const cn=climbNow(),inC=cn&&cn.in!==undefined,soon=cn&&!inC&&cn.dd<2500;let d0,len,name;
    if(inC||soon){d0=S.dist-(inC?cn.in:-cn.dd);len=cn.c.len;name=cn.c.name;}else{d0=S.dist;len=3000;name='Profil voraus';}
    const pos=S.dist-d0,n=60,hs=[];for(let i=0;i<=n;i++)hs.push(roadAt(d0+len*i/n).h);
    const mn=Math.min(...hs),mx=Math.max(...hs,mn+15),X0=10,X1=w-10,Y0=176,Y1=h-20,X=i=>X0+(X1-X0)*i/n,Y=v=>Y1-(v-mn)/(mx-mn)*(Y1-Y0);
    for(let i=0;i<n;i++){const g=(hs[i+1]-hs[i])/(len/n)*100;x.fillStyle=GRC(g);x.beginPath();x.moveTo(X(i),Y1);x.lineTo(X(i),Y(hs[i]));x.lineTo(X(i+1),Y(hs[i+1]));x.lineTo(X(i+1),Y1);x.closePath();x.fill();}
    x.strokeStyle='#16181c';x.lineWidth=2;x.beginPath();hs.forEach((v,i)=>i?x.lineTo(X(i),Y(v)):x.moveTo(X(i),Y(v)));x.stroke();
    if(pos>=0&&pos<=len){const px=X0+(X1-X0)*pos/len,py=Y(roadAt(S.dist).h);x.fillStyle='#eb567b';x.strokeStyle='#16181c';x.beginPath();x.arc(px,py,7,0,7);x.fill();x.stroke();}
    f(name.slice(0,18),20,w/2,60,'center','#16181c');
    const rest=inC?cn.c.len-cn.in:len,hm=Math.max(0,(inC?hs[n]-roadAt(S.dist).h:hs[n]-hs[0])),avg=rest>20?hm/rest*100:0;
    lab(inC?'NOCH km':soon?'FUSS IN km':'km',w/4,88);f(fmtK((inC?rest:soon?cn.dd:len)/1000,2),38,w/4,126);
    lab(inC?'NOCH hm':'hm',w*3/4,88);f(String(Math.round(hm)),38,w*3/4,126);
    f('jetzt '+fmtK(Math.abs(gr)<0.05?0:gr,1)+' %  ·  Ø '+fmtK(inC?avg:(cn&&soon?+cn.c.avg:avg),1)+' %',19,w/2,156,'center','#3d424a');}
  else if(pg===3){/* Leistung: 3-s-Schnitt, W/kg, Zone (Balken), Puls-Zone, ggf. Ziel */
    const A=REC.s,n3=Math.min(3,A.length),p3=n3?Math.round(A.slice(-n3).reduce((a,b)=>a+b.p,0)/n3):P,zi=zoneOf(p3),z=ZONES[Math.max(0,zi)];
    lab('WATT (3 s)',w/2,58);f(hp?'–':String(p3),80,w/2,132);
    x.fillStyle=z.c;x.fillRect(12,146,w-24,30);f(z.n,18,w/2,167,'center','#fff');
    const hz=S.hr?hrZoneOf(S.hr):-1,tw=ergActive()?targetWatts():null;
    x.fillStyle='#16181c';x.fillRect(0,186,w,3);x.fillRect(w/2-1.5,189,3,h-189);x.fillRect(0,270,w,3);
    lab('W/kg',w/4,210);f(hp?'–':fmtK(p3/S.mass,1),40,w/4,256);
    lab(tw!==null?'ZIEL W':'FTP %',w*3/4,210);f(tw!==null?String(Math.round(tw)):(hp?'–':String(Math.round(p3/S.ftp*100))),40,w*3/4,256);
    lab('PULS',w/4,294);f(S.hr?String(S.hr):'–',40,w/4,338);lab('PULSZONE',w*3/4,294);f(hz>=0?'Z'+(hz+1):'–',40,w*3/4,338,'center',hz>=0?HRZONES[hz].c:'#111');}
  else{/* Fahrt: Summen und Schnitte, aktuelle Runde */
    const A=REC.s,sp=A.reduce((a,b)=>a+b.p,0),avgP=A.length?Math.round(sp/A.length):0,avgV=el>0?(S.odo||0)/el*3.6:0;
    grid([['STRECKE km',fmtK((S.odo||0)/1000,2),36],['ZEIT',fmtT(el),36],['Ø km/h',fmtK(avgV,1),36],['Ø WATT',hp?'–':String(avgP),36],
      ['HÖHENMETER',String(Math.round(+($('hElev').textContent.replace(/[^0-9]/g,''))||0)),36],['ARBEIT kJ',String(Math.round(sp/1000)),36],
      ['RUNDE',LAP.act?fmtT(LAP.act.t):'–',32],['Ø PULS',(()=>{const hh=A.filter(q=>q.hr>0);return hh.length?String(Math.round(hh.reduce((a,b)=>a+b.hr,0)/hh.length)):'–';})(),32]]);}
  /* Seiten-Punkte unten */x.fillStyle='rgba(22,24,28,.18)';x.fillRect(w/2-36,h-11,72,9);for(let i=0;i<FPV_PAGES.length;i++){x.fillStyle=i===pg?'#16181c':'#9aa09a';x.beginPath();x.arc(w/2-24+i*12,h-6.5,i===pg?3.5:2.5,0,7);x.fill();}
  FPV.tex.needsUpdate=true;}
// erst direkt vor dem Zeichnen fürs Bild ausblenden: der Schatten (vorher berechnet) zeigt den ganzen Fahrer
const FPV_HIDE=[RB.head,RB.torso,RB.uaL,RB.uaR,RB.faL,RB.faR],_fpZ=new THREE.Matrix4().makeScale(0.001,0.001,0.001);
function fpvHide(){if(!FPV.on||!this.skeleton)return;const bs=this.skeleton.bones;
  for(const k of FPV_HIDE){const bn=bs[k];bn.matrix.multiply(_fpZ);bn.matrixWorld.multiplyMatrices(bn.parent.matrixWorld,bn.matrix);}this.skeleton.update();}
function fpvSet(on){if(FPV.on===on||!player)return;FPV.on=on;const dev=fpvDevice();document.body.classList.toggle('fpv',on);
  if(on){if(dev.parent!==player)player.add(dev);FPV.dir.set(0,0,0);}else if(dev.parent)dev.parent.remove(dev);
  camera.near=on?0.08:0.3;camera.up.set(0,1,0);camera.updateProjectionMatrix();}
function fpvCamera(dt,r,V){const u=player.userData,b=u.bones,now=performance.now()/1000;
  player.updateMatrixWorld(true);
  // Radcomputer auf dem Vorbau-Halter (Rad-Koordinaten: +z vorn, y oben), wiegt mit dem Rad
  const dev=FPV.dev,g=dev.userData.dev;g.position.set(0,0.935,0.685);g.rotation.set(-0.5,0,0);g.scale.setScalar(1.75);g.updateMatrix();
  dev.matrix.copy(b[RB.bike].matrix);dev.matrixWorldNeedsUpdate=true;
  fpvAutoPage();if(now-FPV.t>(FPV.page===1&&S.quality==='low'?0.5:0.25)){FPV.t=now;fpvDraw();}
  // Augen: vor der Kopfmitte; danach den Kopf verstecken (Knochen auf null skaliert)
  // Augen: ein Stück hinter und unter dem echten Kopf (der Kopf ragt beim Rennrad fast über den Lenker – von dort sähe man ihn
  // nur beim Hinunterschauen). Kopf, Rumpf und Arme des Modells werden ausgeblendet (Knochen auf null; ihre Formen wären aus der Nähe spitz und
  // klobig), dafür eigene Arme mit Handschuhen auf den Griffen (fpvArms). Beine bleiben sichtbar.
  // Kopfbewegung (Wiegetritt, Nicken) nur zu gut einem Drittel übernehmen, sonst rutscht der Lenker aus dem Bild
  const hb=b[RB.head];_fpU.set(0,0.035,0.105).applyMatrix4(hb.matrixWorld);player.worldToLocal(_fpU);
  FPV.eye.set(0.6*_fpU.x,1.424+0.35*(_fpU.y-1.494),-0.015+0.35*(_fpU.z-0.455));player.localToWorld(FPV.eye);
  if(u.mesh.onBeforeRender!==fpvHide)u.mesh.onBeforeRender=fpvHide;if(FPV.dev.parent!==player)player.add(FPV.dev);
  const P=T.pedaling?S.power:0,inten=sat(P/Math.max(120,S.ftp||200)),kmh=S.v*3.6,stand=u.stand||0;
  const eye=FPV.eye.clone();
  // Atmen (schneller und tiefer bei hoher Leistung) und leichtes Kopfnicken im Tritt-Takt
  const br=now*(1.6+2.2*inten);eye.y+=(0.003+0.007*inten)*Math.sin(br);eye.y+=0.004*(1-stand)*inten*Math.sin(S.legPhase*2);
  // Straße rubbelt (auf Pflaster deutlich)
  {const a=(0.0025*sat((kmh-12)/30)+0.0038*SND.cobble*sat(kmh/12))*(S.paused?0:1);if(a>0.0002){eye.y+=a*(Math.sin(now*37)+0.5*Math.sin(now*53+1.3));eye.x+=a*0.3*Math.sin(now*41+0.7);}}
  fpvHands(dt);eye.add(_fpV.set(0,-0.015*FPV.brk,0.025*FPV.brk).applyQuaternion(player.quaternion));camera.position.copy(eye);fpvArms(eye,stand,dt);
  // Blick: die Straße voraus (in Kurven schaut man hinein), leicht nach unten geneigt; Steigungen hebt/senkt die Straße selbst
  const la=roadAt(S.dist+V.look),la2=roadAt(S.dist+V.look*0.45),rx=-r.tz,rz=r.tx;
  {const po=player.userData.latE!==undefined?player.userData.latE:0.8;_fpV.set((la.x+la2.x)/2+rx*(V.lat+po-0.8)-eye.x,0,(la.z+la2.z)/2+rz*(V.lat+po-0.8)-eye.z);}const hd=Math.hypot(_fpV.x,_fpV.z)||1;
  _fpV.y=0.6*((la.h+la2.h)/2-r.h)-hd*Math.tan(FPV.pitch);_fpV.normalize(); // Steigung nur zu 60 % mitschauen
  if(FPV.dir.lengthSq()<0.5)FPV.dir.copy(_fpV);else FPV.dir.lerp(_fpV,1-Math.exp(-dt*7)).normalize();
  // Kopf neigt sich halb mit dem Rad in die Kurve
  _fpU.set(0,1,0).applyQuaternion(player.quaternion);camera.up.set(0,1,0).lerp(_fpU,0.5).normalize();
  camera.lookAt(_fpV.copy(eye).add(FPV.dir));
  const fov=72+clamp(kmh-20,0,45)*0.12;if(Math.abs(camera.fov-fov)>0.05){camera.fov+=(fov-camera.fov)*(1-Math.exp(-dt*4));camera.updateProjectionMatrix();}
  camPos.copy(eye);camLook.copy(eye).add(FPV.dir);}
function updateCamera(dt){
  if(!S.started){fpvSet(false);const t=performance.now()/1000*0.035;if(IS_ULM){camera.position.set(Math.cos(t)*1500,420,Math.sin(t)*1500);camera.lookAt(0,60,0);}else{camera.position.set(Math.cos(t)*3300+300,900,Math.sin(t)*3300-200);camera.lookAt(500,120,-300);}return;}
  const r=roadAt(S.dist),V=VIEWS[S.cam]||VIEWS[0];fpvSet(!!V.fp);if(V.fp){fpvCamera(dt,r,V);return;}
  const rb=roadAt(S.dist-V.back),la=roadAt(S.dist+V.look);
  const po=player&&player.userData.latE!==undefined?player.userData.latE:0.8,rx=-r.tz,rz=r.tx,lat=V.lat+po-0.8;
  const tp=new THREE.Vector3(rb.x+rx*lat,Math.max(rb.h,r.h)+V.up,rb.z+rz*lat);
  const tl=new THREE.Vector3(la.x+rx*po,la.h+1.0,la.z+rz*po);
  // Haus zwischen Kamera und Fahrer (enge Kurven in der Altstadt)? Dann näher heran und etwas höher
  if(S.botMode==='kreisel'&&V.back>0&&!V.fp)tp.y+=0.7; // im Kreisel sitzen Fahrer dicht hinter dir: Kamera etwas höher
  if(CAMOCC.size&&V.back>0){const px=r.x+rx*po,pz=r.z+rz*po,py=r.h+1.4,dx=tp.x-px,dy=tp.y-py,dz=tp.z-pz,Ld=Math.hypot(dx,dz);
    for(let t=1.2;t<=Ld+0.6;t+=0.8){const q=Math.min(1,t/Ld);if(camBlocked(px+dx*q,pz+dz*q,py+dy*q)){const f=Math.max(0.2,(t-1.4)/Ld);tp.set(px+dx*f,py+dy*f+(1-f)*1.2,pz+dz*f);break;}}}
  if(S.cam===3){tl.set(r.x+rx*po,r.h+1.0,r.z+rz*po);}
  const k=1-Math.exp(-dt*5),kl=1-Math.exp(-dt*(S.look==='klassisch'?5:3.4));camPos.lerp(tp,k);camLook.lerp(tl,kl); // Blickpunkt etwas träger: ruhigere Kamera
  const groundH=finalHeight(camPos.x,camPos.z)+0.8;if(camPos.y<groundH)camPos.y=groundH;
  camera.position.copy(camPos);
  // Tempo-Gefühl: leichtes Rubbeln der Straße ab ca. 20 km/h, auf Pflaster deutlich mehr
  {const kmh=S.v*3.6,t=performance.now()/1000,cl=S.look==='klassisch'?1:0.5,a=(0.012*sat((kmh-20)/30)+0.015*SND.cobble*sat(kmh/15))*cl*(S.paused?0:1);
    if(a>0.0005){camera.position.y+=a*(Math.sin(t*71)+0.6*Math.sin(t*113+1.3));camera.position.x+=a*0.5*Math.sin(t*89+0.7);camera.position.z+=a*0.5*Math.sin(t*97+2.1);}}
  camera.lookAt(camLook);
  // Sichtfeld weitet sich mit dem Tempo (bei 50 km/h ca. 9°, bei 65 km/h ca. 13° mehr)
  const fov=58+clamp(S.v*3.6-18,0,47)*0.28;if(Math.abs(camera.fov-fov)>0.05){camera.fov+=(fov-camera.fov)*k;camera.updateProjectionMatrix();}
}
function updateEnv(dt,t){
  water.material.uniforms.time.value=t;
  sky.position.copy(camera.position);
  const tgt=S.started?player.position:camLook;
  sun.target.position.copy(tgt);sun.position.copy(tgt).addScaledVector(SUN_DIR,500);
  if(lavaLight){const fl=0.85+0.15*Math.sin(t*2.1)+0.08*Math.sin(t*5.3);lavaLight.intensity=2.4*fl;lavaMat.color.setRGB(1,0.33+0.08*fl,0.1);}
  if(LABELS.length&&(!updateEnv.lt||t-updateEnv.lt>0.4)){updateEnv.lt=t;const fw=new THREE.Vector3();camera.getWorldDirection(fw);
    const noLb=FPV.on&&S.fpClean,c=LABELS.map(lb=>{const v=lb.position.clone().sub(camera.position),d=v.length();return {lb,d,ok:!noLb&&d>50&&d<(S.started?850:1600)&&v.dot(fw)/d>0.25};}).filter(o=>{o.lb.visible=false;return o.ok;}).sort((a,b)=>a.d-b.d);
    c.slice(0,S.started?4:8).forEach(o=>o.lb.visible=true);}
  for(const sp of smoke){const u=sp.userData;u.age+=dt*0.035;if(u.age>1){u.age=0;u.ox=rnd(-30,30);u.oz=rnd(-30,30);}
    const a=u.age;sp.position.set(VOLC.x+u.ox+a*260,u.base+a*620,VOLC.z+u.oz+a*90);const s=60+a*320;sp.scale.set(s,s,1);sp.material.opacity=0.55*Math.sin(Math.PI*a);}
  for(const b of boats){b.position.y=0.25+Math.sin(t*1.1+b.userData.seed)*0.25;b.rotation.z=Math.sin(t*0.9+b.userData.seed)*0.05;}
  for(const c of clouds){c.position.x+=dt*4;if(c.position.x>9500)c.position.x=-9500;}
}
let last=performance.now();
function frame(now){
  requestAnimationFrame(frame);
  sndStep(now);if(REBUILD)return;
  const idle=!S.started||S.paused||!$('setup').classList.contains('hidden')||!$('statsView').classList.contains('hidden'),cap=idle?30:(S.fps||60);
  if(now-PERF.lastF<1000/cap-1.5)return;PERF.lastF=now;perfTick(now);const dt=Math.min(0.1,(now-last)/1000);last=now;const t=now/1000;
  if(S.riding&&!S.paused)stepPhysics(dt);
  placeRider(player,S.dist,S.plat,S.v);animRider(player,S.legPhase,S.wheel,{v:S.v,w:(T.pedaling?S.power:0)/S.mass,g:gradeAt(S.dist)});
  for(const b of BOTS){if(!b.active)continue;placeRider(b.obj,b.dist,b.lat,b.v);const d2=b.obj.position.distanceToSquared(camera.position);b.obj.visible=d2<320*320&&camFade(b.obj);if(d2<200*200)animRider(b.obj,b.phase,b.wheel,{v:b.v,w:b.wkg,g:gradeAt(b.dist)});if(b.obj.userData.label)b.obj.userData.label.visible=d2>36;}
  if(S.started)stepWheelBlur();stepGhost(S.riding&&!S.paused?dt:0);stepFly(S.riding&&!S.paused?dt:0);stepGags(S.riding&&!S.paused?dt:0);stepWeather(dt);stepLife(dt,t);stepLand(dt);stepWet(dt);stepMist(dt,t);for(const c of clouds){c.position.x+=dt*(3+4*curWx().mix);if(c.position.x-camera.position.x>9000)c.position.x-=18000;}
  netStep(dt,now);updateCamera(dt);updateEnv(dt,t);{const w=curWx();WIND.t.value=t%3600;WIND.w.value=0.45+w.mix*0.45+(+w.rain||0)*0.5;}stepRain(dt);animExtras(dt,t);updateGrass();updateCull();if(S.started)updateMap(now);if(S.started)updateHud(now);
  if(++PERF.sf%2===0||!S.started)renderer.shadowMap.needsUpdate=true;
  renderFrame();
}

/* ================= UI-Verdrahtung ================= */
function openMenu(){updateJumpUi();$('setup').classList.remove('hidden');if(S.started)S.paused=true;requestAnimationFrame(drawRouteCards);}
// Vollbild (Fullscreen-API; das iPhone erlaubt Webseiten kein echtes Vollbild)
function fsActive(){return !!(document.fullscreenElement||document.webkitFullscreenElement);}
function toggleFullscreen(){const d=document.documentElement,req=d.requestFullscreen||d.webkitRequestFullscreen;
  if(fsActive()){(document.exitFullscreen||document.webkitExitFullscreen).call(document);return;}
  const no=()=>toast(/iPhone|iPod/.test(navigator.userAgent)?'📱 Das iPhone erlaubt Webseiten kein Vollbild. Tipp: Handy quer halten, dann werden die Browser-Leisten kleiner.':'Dieser Browser unterstützt keinen Vollbildmodus.');
  if(!req){no();return;}
  try{const r=req.call(d,{navigationUI:'hide'});if(r&&r.catch)r.catch(no);}catch(e){no();}}
function updateFsUi(){const on=fsActive();document.body.classList.toggle('fs',on);
  for(const id of ['fsBtn','bFs']){const b=$(id);if(b)b.title=on?'Vollbild beenden (F)':'Vollbild (F)';}
  $('bFs').textContent=on?'Vollbild beenden':'Vollbild';}
function closeMenu(){$('setup').classList.add('hidden');S.paused=false;}
// Menü-Reiter: immer nur ein Bereich sichtbar; beim Zeigen neu zeichnen, was versteckt keine Größe hatte
function menuTab(t){
  for(const b of document.querySelectorAll('#mTabs button'))b.classList.toggle('on',b.dataset.tab===t);
  for(const p of document.querySelectorAll('.mpane'))p.classList.toggle('hidden',p.dataset.pane!==t);
  document.querySelector('#setup .cbody').scrollTop=0;
  if(t==='fahrten'){renderRides();renderBadges();$('komTable').innerHTML=komTable();}
  else if(t==='training'){updateFtpUi();$('iWo').onchange();}
  else if(t==='fahrt'){requestAnimationFrame(drawRouteCards);if($('mapDet').open)requestAnimationFrame(()=>drawMap($('bigMap'),{mode:'route',big:true}));}}
function readInputs(){S.mass=clamp(+$('iWeight').value||75,30,160);S.chain=clamp(+$('iChain').value||50,20,60);S.cog=clamp(+$('iCog').value||17,10,36);
  S.diff=(+$('iDiff').value)/100;
  S.rings=$('iRings').value;S.cassette=$('iCas').value;S.gearMode=$('iGearMode').value;S.repeat=+$('iRepeat').value;S.smooth=+$('iSmooth').value;applyQuality();rebuildGears();saveSettings();sendResistance(true);}
/* ---- Bildschirm während der Fahrt wach halten ----
   Wake-Lock-Schnittstelle (Chrome, Edge, neuere iPads); sonst ein stummes 2-s-Mini-Video in Endlosschleife (wie NoSleep). */
const WAKE={lock:null,video:null};
const NOSLEEP_MP4='data:video/mp4;base64,AAAAIGZ0eXBpc29tAAACAGlzb21pc28yYXZjMW1wNDEAAAMrbW9vdgAAAGxtdmhkAAAAAAAAAAAAAAAAAAAD6AAAB9AAAQAAAQAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgAAAlV0cmFrAAAAXHRraGQAAAADAAAAAAAAAAAAAAABAAAAAAAAB9AAAAAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAABAAAAAABAAAAAQAAAAAAAkZWR0cwAAABxlbHN0AAAAAAAAAAEAAAfQAAAAAAABAAAAAAHNbWRpYQAAACBtZGhkAAAAAAAAAAAAAAAAAABAAAAAgABVxAAAAAAALWhkbHIAAAAAAAAAAHZpZGUAAAAAAAAAAAAAAABWaWRlb0hhbmRsZXIAAAABeG1pbmYAAAAUdm1oZAAAAAEAAAAAAAAAAAAAACRkaW5mAAAAHGRyZWYAAAAAAAAAAQAAAAx1cmwgAAAAAQAAAThzdGJsAAAAuHN0c2QAAAAAAAAAAQAAAKhhdmMxAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAAAABAAEABIAAAASAAAAAAAAAABFUxhdmM2MC4zMS4xMDIgbGlieDI2NAAAAAAAAAAAAAAAGP//AAAALmF2Y0MBQsAK/+EAFmdCwArZHsBEAAADAAQAAAMACDxImSABAAVoy4PLIAAAABBwYXNwAAAAAQAAAAEAAAAUYnRydAAAAAAAAApAAAAKQAAAABhzdHRzAAAAAAAAAAEAAAACAABAAAAAABRzdHNzAAAAAAAAAAEAAAABAAAAHHN0c2MAAAAAAAAAAQAAAAEAAAACAAAAAQAAABxzdHN6AAAAAAAAAAAAAAACAAAChgAAAAoAAAAUc3RjbwAAAAAAAAABAAADWwAAAGJ1ZHRhAAAAWm1ldGEAAAAAAAAAIWhkbHIAAAAAAAAAAG1kaXJhcHBsAAAAAAAAAAAAAAAALWlsc3QAAAAlqXRvbwAAAB1kYXRhAAAAAQAAAABMYXZmNjAuMTYuMTAwAAAACGZyZWUAAAKYbWRhdAAAAnAGBf//bNxF6b3m2Ui3lizYINkj7u94MjY0IC0gY29yZSAxNjQgcjMxMDggMzFlMTlmOSAtIEguMjY0L01QRUctNCBBVkMgY29kZWMgLSBDb3B5bGVmdCAyMDAzLTIwMjMgLSBodHRwOi8vd3d3LnZpZGVvbGFuLm9yZy94MjY0Lmh0bWwgLSBvcHRpb25zOiBjYWJhYz0wIHJlZj0zIGRlYmxvY2s9MTowOjAgYW5hbHlzZT0weDE6MHgxMTEgbWU9aGV4IHN1Ym1lPTcgcHN5PTEgcHN5X3JkPTEuMDA6MC4wMCBtaXhlZF9yZWY9MSBtZV9yYW5nZT0xNiBjaHJvbWFfbWU9MSB0cmVsbGlzPTEgOHg4ZGN0PTAgY3FtPTAgZGVhZHpvbmU9MjEsMTEgZmFzdF9wc2tpcD0xIGNocm9tYV9xcF9vZmZzZXQ9LTIgdGhyZWFkcz0xIGxvb2thaGVhZF90aHJlYWRzPTEgc2xpY2VkX3RocmVhZHM9MCBucj0wIGRlY2ltYXRlPTEgaW50ZXJsYWNlZD0wIGJsdXJheV9jb21wYXQ9MCBjb25zdHJhaW5lZF9pbnRyYT0wIGJmcmFtZXM9MCB3ZWlnaHRwPTAga2V5aW50PTI1MCBrZXlpbnRfbWluPTEgc2NlbmVjdXQ9NDAgaW50cmFfcmVmcmVzaD0wIHJjX2xvb2thaGVhZD00MCByYz1jcmYgbWJ0cmVlPTEgY3JmPTIzLjAgcWNvbXA9MC42MCBxcG1pbj0wIHFwbWF4PTY5IHFwc3RlcD00IGlwX3JhdGlvPTEuNDAgYXE9MToxLjAwAIAAAAAOZYiEBb///w9FAAFPf4AAAAAGQZo4CvqA';
async function keepAwake(on){
  if(!on){if(WAKE.lock){WAKE.lock.release().catch(()=>{});WAKE.lock=null;}if(WAKE.video)WAKE.video.pause();return;}
  if(document.visibilityState!=='visible')return;
  if('wakeLock' in navigator){try{if(!WAKE.lock){WAKE.lock=await navigator.wakeLock.request('screen');WAKE.lock.addEventListener('release',()=>{WAKE.lock=null;});}return;}catch(e){}}
  if(!WAKE.video){const v=document.createElement('video');v.muted=true;v.loop=true;v.setAttribute('playsinline','');v.setAttribute('muted','');v.src=NOSLEEP_MP4;
    v.style.cssText='position:fixed;left:0;bottom:0;width:2px;height:2px;opacity:0.01;pointer-events:none';document.body.appendChild(v);WAKE.video=v;}
  WAKE.video.play().catch(()=>{});}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&S.started&&!REC.ended)keepAwake(true);});
function startRide(sim){
  readInputs();S.sim=sim;$('simBox').classList.toggle('hidden',!sim);updateGear();keepAwake(true);
  if(!S.started){S.started=true;S.riding=true;if(START_AT&&!(NET.state==='on'&&NET.info&&NET.info.mode==='race')){S.dist=START_AT;placeBotsStart();}const r=roadAt(S.dist-7);camPos.set(r.x,r.h+3,r.z);camLook.set(r.x,r.h,r.z);}
  $('hud').classList.remove('hidden');$('bStart').textContent='Weiterfahren';$('bSim').classList.add('hidden');$('bStats').classList.remove('hidden');$('bEnd').classList.remove('hidden');closeMenu();
  if(!sim&&!T.dev)status('Kein Trainer verbunden – Menü (☰) öffnen oder „Ohne Trainer testen“ wählen.');
  else if(!sim&&!T.cp)status('Trainer liefert nur Daten, Widerstand kann nicht gesteuert werden.');else status('');
  sendResistance(true);
}
function switchTo(world,route){rebuildWorld(world,route,world!==WORLD?'Welt wird gewechselt …':'Route wird gebaut …');}
function routeInfos(){
  if(IS_ULM)return ULM.routes.map(r=>({id:r.id,name:r.name,desc:r.desc,len:r.len,gain:r.gain,climbs:r.climbs.length,h:r.h}));
  return KALEA_ROUTES.map(def=>{const g=def===ROUTE?{L,gain:LAPCLIMB,RH}:kaleaGeom(def);return {id:def.id,name:def.name,desc:def.desc,len:g.L,gain:g.gain,climbs:def===ROUTE?CLIMBS.length:null,h:Array.from(g.RH)};});}
function buildRouteMenu(){
  document.querySelectorAll('.world').forEach(b=>{b.classList.toggle('on',b.dataset.world===WORLD);b.onclick=()=>{if(b.dataset.world!==WORLD)switchTo(b.dataset.world);};});
  const list=routeInfos();
  $('routeList').innerHTML=list.map(r=>`<button class="route ${r.id===ROUTE.id?'on':''}" data-id="${r.id}"><b>${r.name}</b><span class="rd">${r.desc}</span>
    <span class="chips"><span class="chip">${(r.len/1000).toFixed(1)} km</span><span class="chip">${Math.round(r.gain)} hm</span>${r.climbs!==null?`<span class="chip">${r.climbs?r.climbs+(r.climbs>1?' Anstiege':' Anstieg'):'flach'}</span>`:''}</span><canvas></canvas></button>`).join('');
  document.querySelectorAll('.route').forEach(b=>{b.onclick=()=>{if(b.dataset.id!==ROUTE.id)switchTo(WORLD,b.dataset.id);};});
  ROUTE_H=list.map(r=>r.id===ROUTE.id?Array.from({length:Math.ceil(N/3)},(_,k)=>RH[k*3]):r.h);requestAnimationFrame(drawRouteCards);
  // Richtung und Einstieg
  $('iDir').value=REV?'1':'0';
  $('iDir').onchange=()=>{const st=revStore();if($('iDir').value==='1')st[revKey()]=1;else delete st[revKey()];try{localStorage.setItem('kalea_rev',JSON.stringify(st));}catch(e){}
    switchTo(WORLD,ROUTE.id);};
  const opts=[[0,'Start/Ziel']];for(const c of CLIMBS)opts.push([Math.max(0,c.start-250),`vor ${c.name} – km ${(c.start/1000).toFixed(1)} (${(c.len/1000).toFixed(1)} km, Ø ${(+c.avg).toFixed(1)} %)`]);
  for(let k=5000;k<L-1000;k+=5000)opts.push([k,`bei km ${k/1000}`]);
  opts.sort((a,b)=>a[0]-b[0]);
  $('iStartAt').innerHTML=opts.map(([d,t])=>`<option value="${Math.round(d)}">${t}</option>`).join('');$('iStartAt').value=String(Math.round(START_AT));
  $('iStartAt').onchange=()=>{START_AT=+$('iStartAt').value;updateJumpUi();};updateJumpUi();}
// Einstieg: vor dem Losfahren gilt er für den Start, während einer Fahrt springt man mit „Jetzt dorthin“
function updateJumpUi(){$('bJump').classList.toggle('hidden',!S.started);$('vStartAt').textContent=S.started?'Fahrt läuft – mit „Jetzt dorthin“ springst du an die Stelle':'gilt beim Losfahren';}
function jumpTo(d){if(NET.state==='on'&&NET.info&&NET.info.mode==='race'){toast('Im Rennen geht das nicht');return;}
  S.dist=Math.floor(Math.max(0,S.dist)/L)*L+d;S.lastH=null;KOM.act=null;LAP.act=null;placeBotsStart();
  const r=roadAt(S.dist-7);camPos.set(r.x,r.h+3,r.z);camLook.set(r.x,r.h,r.z);toast('📍 Weiter bei km '+(d/1000).toFixed(1));closeMenu();}
// Mini-Höhenprofile der Routen (nur zeichenbar, wenn das Menü sichtbar ist)
let ROUTE_H=[];
function drawRouteCards(){document.querySelectorAll('.route').forEach((b,k)=>{
    {const c=b.querySelector('canvas'),h=ROUTE_H[k],dpr=Math.min(devicePixelRatio,2),W=c.clientWidth,H=c.clientHeight;if(!W||!h)return;c.width=W*dpr;c.height=H*dpr;
      const x=c.getContext('2d');x.scale(dpr,dpr);let mn=1e9,mx=-1e9;for(const v of h){mn=Math.min(mn,v);mx=Math.max(mx,v);}const rng=Math.max(60,mx-mn);
      x.beginPath();x.moveTo(0,H);const st=Math.max(1,Math.floor(h.length/W));for(let i=0;i<h.length;i+=st)x.lineTo(i/h.length*W,H-2-(h[i]-mn)/rng*(H-5));x.lineTo(W,H);x.closePath();
      x.fillStyle='#f48fa8';x.fill();x.lineWidth=2;x.strokeStyle='#1e0f3a';x.stroke();}});}
function wireUi(){
  if(!navigator.bluetooth)$('bleWarn').classList.remove('hidden');
  $('iWeight').value=S.mass;$('iChain').value=S.chain;$('iCog').value=S.cog;$('iDiff').value=Math.round(S.diff*100);$('vDiff').textContent=Math.round(S.diff*100)+' %';$('iQual').value=S.quality;
  $('iRings').value=S.rings;$('iCas').value=S.cassette;$('iGearMode').value=S.gearMode;$('iRepeat').value=String(S.repeat);$('iSmooth').value=String(S.smooth);
  $('iCasPreset').innerHTML='<option value="">Eigene Eingabe</option>'+CAS_PRESETS.map(([n,v],i)=>`<option value="${i}">${n}</option>`).join('');
  {const i=CAS_PRESETS.findIndex(x=>x[1]===S.cassette);$('iCasPreset').value=i<0?'':String(i);}
  $('iCasPreset').onchange=()=>{const v=$('iCasPreset').value;if(v!==''){$('iCas').value=CAS_PRESETS[+v][1];readInputs();}};
  $('iCas').oninput=()=>{const i=CAS_PRESETS.findIndex(x=>x[1]===$('iCas').value.replace(/\s/g,''));$('iCasPreset').value=i<0?'':String(i);};
  $('iDiff').oninput=()=>{$('vDiff').textContent=$('iDiff').value+' %';};
  ['iWeight','iChain','iCog','iDiff','iRings','iCas','iGearMode','iRepeat','iSmooth'].forEach(id=>$(id).onchange=readInputs);
  $('iSeason').value=S.season;$('iSeason').onchange=()=>{S.season=$('iSeason').value;saveSettings();rebuildWorld(WORLD,ROUTE.id,'Jahreszeit wird gewechselt …');};
  $('iQual').onchange=()=>{S.quality=$('iQual').value;if(IS_MOBILE)S.qualitySetOnMobile=true;saveSettings();CHUNK=S.quality==='low'?900:500;rebuildWorld(WORLD,ROUTE.id,'Grafik wird angepasst …');};
  $('iShiftMode').onchange=()=>{S.vshift=$('iShiftMode').value==='click';saveSettings();applyShiftMode();sendResistance(true);};
  $('devGo').onclick=closeDevices;$('devSim').onclick=()=>{closeDevices();startRide(true);};
  $('bTrainer').onclick=connectTrainer;$('bCalib').onclick=calibStart;$('bClick').onclick=connectClick;$('bHr').onclick=connectHr;$('bCad').onclick=connectCad;$('bPm').onclick=connectPm;
  $('iGags').value=S.gags;$('iGags').onchange=()=>{S.gags=$('iGags').value;saveSettings();if(S.started)GAG.next=Math.min(GAG.next,gagNext(0.5));};renderGags();
  $('bGagNow').onclick=()=>{if(!S.started){toast('Erst losfahren – dann kommt gleich eine Überraschung.');return;}if(!IS_ULM){toast('Überraschungen gibt es nur in Ulm.');return;}GAG.next=0;GAG.tryT=0;closeMenu();toast('🎲 Gleich passiert etwas …');};
  wireWelcome();$('iPmUse').checked=S.pmUse;$('iPmUse').onchange=()=>{S.pmUse=$('iPmUse').checked;saveSettings();};
  if(BTLOG.length)$('btLog').textContent=BTLOG.join('\n');
  $('bBtLogCopy').onclick=()=>{const t='Kalea Ride – Bluetooth-Protokoll\n'+navigator.userAgent+'\n\n'+BTLOG.join('\n')+'\n\nClick:\n'+Z.log.join('\n');
    (navigator.clipboard?navigator.clipboard.writeText(t):Promise.reject()).then(()=>toast('📋 Protokoll kopiert'),()=>toast('Kopieren ging nicht – bitte markieren und kopieren'));};
  $('iAutoDev').checked=S.autoDev;$('iAutoDev').onchange=()=>{S.autoDev=$('iAutoDev').checked;saveSettings();if(S.autoDev)autoConnect();else{AUTO.state='off';updateAutoUi();}};
  $('bForgetDev').onclick=()=>{try{localStorage.removeItem('kalea_devs');}catch(e){}AUTO.state='';updateAutoUi();toast('Gemerkte Geräte vergessen');};
  $('bStart').onclick=()=>startRide(false);$('bSim').onclick=()=>startRide(true);
  $('menuBtn').onclick=openMenu;$('fsBtn').onclick=toggleFullscreen;$('c').addEventListener('click',()=>{if(FPV.on&&S.started&&!S.paused)fpvPage(1);}); /* Ich-Sicht: Tippen = nächste Radcomputer-Seite */$('camBtn').onclick=e=>{camNext();e.currentTarget.blur();};$('sndBtn').onclick=toggleMute;
  $('iBotMode').value=S.botMode;$('iBotLevel').value=S.botLevel;$('iLife').checked=S.life;$('iGhost').checked=S.ghost;$('iTod').value=S.tod;$('iWx').value=S.wx;
  $('iTod').onchange=()=>{S.tod=$('iTod').value;saveSettings();if(S.tod==='zufall')wxRandomize();else applyWeather();};$('iWx').onchange=()=>{S.wx=$('iWx').value;saveSettings();if(S.wx==='zufall')wxRandomize();else applyWeather();};$('iGhost').onchange=()=>{S.ghost=$('iGhost').checked;saveSettings();};
  $('iBotMode').onchange=()=>{const was=S.botMode;S.botMode=$('iBotMode').value;saveSettings();applyBotVis();if(was==='off'||was==='solo')placeBotsStart();GRP.mode=null;};
  $('iBotLevel').onchange=()=>{S.botLevel=$('iBotLevel').value;saveSettings();GRP.mode=null;};
  $('iLife').onchange=()=>{S.life=$('iLife').checked;saveSettings();applyLifeVis();};
  $('iSndBike').value=Math.round(S.sndBike*100);$('iSndAmb').value=Math.round(S.sndAmb*100);sndVolume();
  $('iSndBike').oninput=()=>{S.sndBike=$('iSndBike').value/100;sndVolume();};$('iSndAmb').oninput=()=>{S.sndAmb=$('iSndAmb').value/100;sndVolume();};
  $('iSndBike').onchange=$('iSndAmb').onchange=()=>{saveSettings();if(S.sndBike>0)sndPlay('up1',0.6,1);};$('bFs').onclick=toggleFullscreen;
  document.addEventListener('fullscreenchange',updateFsUi);document.addEventListener('webkitfullscreenchange',updateFsUi);
  addEventListener('resize',()=>{if(!$('setup').classList.contains('hidden'))requestAnimationFrame(drawRouteCards);});$('gUp').onclick=()=>shift(1);$('gDown').onclick=()=>shift(-1);
  $('lMap').onclick=startMapLearn;renderKeymap();
  $('lReset').onclick=()=>{Z.learned={up:null,down:null};S.keymap={...KEY_DEF};saveSettings();renderKeymap();$('learnState').textContent='Standardbelegung wiederhergestellt.';};
  $('iClickRefresh').checked=S.clickRefresh;$('iClickRefresh').onchange=()=>{S.clickRefresh=$('iClickRefresh').checked;saveSettings();};
  $('simPow').oninput=()=>{S.simPower=+$('simPow').value;$('simPowV').textContent=S.simPower;};
  rebuildGears(VGEARS[12]);applyShiftMode();
  buildRouteMenu();wireNet();wireOsm();
  $('bStats').onclick=()=>showStats(REC.ended);$('statBtn').onclick=()=>showStats(REC.ended);$('bEnd').onclick=endRide;
  try{const mm=localStorage.getItem('kalea_map');if(mm)MAP.mode=mm;}catch(e){}applyMapMode();
  $('mapC').onclick=cycleMap;$('mapMode').onclick=cycleMap;
  $('mapDet').addEventListener('toggle',()=>{if($('mapDet').open)requestAnimationFrame(()=>drawMap($('bigMap'),{mode:'route',big:true}));});
  $('komTable').innerHTML=komTable();
  for(const b of document.querySelectorAll('#mTabs button'))b.onclick=()=>menuTab(b.dataset.tab);
  $('bBackup').onclick=backupRides;$('bRestore').onclick=()=>$('iRestore').click();$('iRestore').onchange=()=>{const f=$('iRestore').files[0];if(f)restoreRides(f);$('iRestore').value='';};
  addEventListener('pagehide',autosaveRide);document.addEventListener('visibilitychange',()=>{if(document.hidden)autosaveRide();});setInterval(()=>{if(S.started&&!S.paused)autosaveRide();},120000);
  $('bKomReset').onclick=()=>{const b=$('bKomReset');if(!b.dataset.arm){b.dataset.arm='1';b.textContent='Wirklich löschen? Nochmal tippen';setTimeout(()=>{delete b.dataset.arm;b.textContent='Bestzeiten dieser Welt löschen';},4000);return;}delete b.dataset.arm;b.textContent='Bestzeiten dieser Welt löschen';const st=komStore();for(const k in st)if(st[k].world===WORLD)delete st[k];komSave();$('komTable').innerHTML=komTable();};
  showTrainerGear();$('iTire').value=S.tire.toFixed(3);$('iTire').onchange=()=>{S.tire=+$('iTire').value;PHYS.circ=S.tire;saveSettings();updateGear();};
  $('iFps').value=String(S.fps);$('iFps').onchange=()=>{S.fps=+$('iFps').value;saveSettings();};
  $('iFeel').value=S.feel;$('iFeel').onchange=()=>{S.feel=$('iFeel').value;applyFeel();saveSettings();};
  $('iShiftFeel').value=S.shiftFeel;$('iShiftFeel').onchange=()=>{S.shiftFeel=$('iShiftFeel').value;saveSettings();};
  $('iLook').value=LOOKS[S.look]?S.look:'warm';$('iLook').onchange=()=>{S.look=$('iLook').value;saveSettings();applyLook();drawProfile();if(!REBUILD)rebuildWorld(WORLD,ROUTE.id,'Bild-Stil wird umgestellt …');}; /* Beschriftungen und Laub hängen am Stil → Welt neu bauen */applyFpClean();$('iFpClean').onchange=()=>{S.fpClean=$('iFpClean').checked;applyFpClean();saveSettings();};$('iToon').value=S.toon?'1':'0';$('iToon').onchange=()=>{S.toon=$('iToon').value==='1';saveSettings();};
  $('iFtp').value=S.ftp;$('iErgW').value=S.ergW;$('iErg').checked=S.erg;
  $('iWo').innerHTML=WORKOUTS.map(w=>`<option value="${w.id}">${w.cat}: ${w.name} (${Math.round(woDuration(w)/60)} min)</option>`).join('');
  const prev=()=>{const wo=WORKOUTS.find(w=>w.id===$('iWo').value);$('vWo').textContent=wo.desc;drawWorkoutOn($('woPreview'),wo,null,0);};
  $('iWo').onchange=prev;setTimeout(prev,50);
  $('iFtp').onchange=()=>{S.ftp=clamp(+$('iFtp').value||250,80,600);saveSettings();prev();};
  $('iFtpAuto').value=S.ftpAuto;$('iFtpAuto').onchange=()=>{S.ftpAuto=$('iFtpAuto').value;saveSettings();};updateFtpUi();
  $('iErgW').onchange=()=>{S.ergW=clamp(+$('iErgW').value||200,50,1200);saveSettings();updateErgUi();sendResistance(true);};
  $('iErg').onchange=()=>{S.erg=$('iErg').checked;updateErgUi();sendResistance(true);};
  $('bWo').onclick=()=>{W.ergOn=$('iWoErg').checked;startWorkout($('iWo').value);if(!S.started)startRide(!T.dev);else closeMenu();};
  $('woStop').onclick=stopWorkout;$('woSkip').onclick=skipWorkoutSeg;$('bJump').onclick=()=>jumpTo(START_AT);
  $('iGearReal').checked=S.gearReal;$('iGearReal').onchange=()=>{S.gearReal=$('iGearReal').checked;saveSettings();updateGear();};
  $('iZones').checked=S.zones;$('iZones').onchange=()=>{S.zones=$('iZones').checked;saveSettings();applyHidePow();};
  $('iHrMax').value=S.hrMax||'';$('iHrMax').onchange=()=>{const v=+$('iHrMax').value;S.hrMax=v>=120&&v<=230?Math.round(v):0;if(!S.hrMax)$('iHrMax').value='';saveSettings();updateHrMaxUi();};updateHrMaxUi();
  $('iHidePow').checked=S.hidePow;$('iHidePow').onchange=()=>{S.hidePow=$('iHidePow').checked;saveSettings();applyHidePow();};applyHidePow();
  $('ergPlus').onclick=()=>ergNudge(1);$('ergMinus').onclick=()=>ergNudge(-1);
  $('ergToggle').onclick=()=>{if(W.active&&!W.done)W.ergOn=!W.ergOn;else{S.erg=!S.erg;$('iErg').checked=S.erg;}updateErgUi();sendResistance(true);};
  addEventListener('keydown',e=>{if(e.target.tagName==='INPUT'||e.target.tagName==='SELECT')return;const k=e.key;
    if(k==='ArrowUp'||k==='+'||k==='='){shift(1);e.preventDefault();}
    else if(k==='ArrowDown'||k==='-'){shift(-1);e.preventDefault();}
    else if((k==='w'||k==='W')&&S.sim){S.simPower=clamp(S.simPower+10,0,600);$('simPow').value=S.simPower;$('simPowV').textContent=S.simPower;}
    else if((k==='s'||k==='S')&&S.sim){S.simPower=clamp(S.simPower-10,0,600);$('simPow').value=S.simPower;$('simPowV').textContent=S.simPower;}
    else if(k==='c'||k==='C')camNext();
    else if(k==='m'||k==='M')cycleMap();
    else if(k==='f'||k==='F')toggleFullscreen();
    else if(k==='t'||k==='T')toggleMute();
    else if(k==='p'||k==='P'){S.hidePow=!S.hidePow;$('iHidePow').checked=S.hidePow;saveSettings();applyHidePow();toast(S.hidePow?'Wattanzeige aus':'Wattanzeige an');}
    else if(k==='z'||k==='Z')toggleZones();
    else if(k==='h'||k==='H')toggleFpClean();
    else if(k==='d'||k==='D')fpvPage(1);
    else if(k==='n'||k==='N')skipWorkoutSeg();
    else if(k==='i'||k==='I'){if($('statsView').classList.contains('hidden'))showStats(REC.ended);else closeStats();}
    else if(k==='e'||k==='E'){$('ergToggle').click();}
    else if(k==='Escape'){if(!$('devDlg').classList.contains('hidden')){closeDevices();return;}if(!$('statsView').classList.contains('hidden')){closeStats();return;}if($('setup').classList.contains('hidden'))openMenu();else if(S.started)closeMenu();}});
}

/* ================= Leben am Rand: Fußgänger, Hunde, Menschen, Tiere, Boote, Autos ================= */
// Alles einfache Comic-Figuren als InstancedMesh; bewegt wird nur, was in deiner Nähe ist. S.life schaltet es ab.
const LIFE={walk:[],wm:null,ducks:[],duckMs:[],dolph:[],rboats:[],statics:[]};
const SHIRTS=[0xd62f2f,0xf2c230,0x2e7dd7,0xffffff,0x2bb673,0xff7a1a,0x7a4fd6,0xff8fb8,0x3ec1d3,0x1e2a44,0x8a8f99],SKINS=[0xf1c9a5,0xe2b48d,0xc68e62,0x8d5a3b,0xf6d7bd],
  PANTS=[0x2a3a5a,0x3a3a3a,0x6b4b2e,0x1f5f8b,0x55606e,0xc9b27a];
const pick=a=>a[Math.random()*a.length|0];
function lifeMat(vc){return new THREE.MeshStandardMaterial({color:0xffffff,vertexColors:!!vc,roughness:0.8});}
// Figur (Blick in +z): Oberkörper mit Armen, Kopf mit Händen, Beine einzeln (Drehpunkt an der Hüfte) oder zusammen
// Menschen (Fußgänger, Zuschauer, Leute auf Plätzen): drei Farbgruppen je Figur (Oberteil, Haut + Haare, Hose + Schuhe),
// damit jede Figur mit drei Instanz-Farben auskommt. Haare/Schuhe sind dunkel in die Eckpunktfarben eingefärbt.
function personParts(armsUp){const lath=(prof,seg)=>{const g=new THREE.LatheGeometry(prof.map(([r,y])=>new THREE.Vector2(r,y)),seg);return g;};
  const shirtP=[],skinP=[],legP=[];
  {const t=lath([[0.001,0.86],[0.16,0.87],[0.165,0.98],[0.15,1.12],[0.175,1.3],[0.17,1.4],[0.1,1.47],[0.001,1.48]],10);t.scale(1.15,1,0.72);shirtP.push([tr(t),0xffffff]);}
  for(const s of [1,-1]){
    if(armsUp){shirtP.push([tube([s*0.19,1.4,0],[s*0.3,1.62,0.02],0.055,6),0xffffff]);skinP.push([tube([s*0.3,1.62,0.02],[s*0.38,1.9,0.05],0.045,6),0xffffff]);
      skinP.push([tr(new THREE.IcosahedronGeometry(0.05,0),[s*0.39,1.95,0.05]),0xffffff]);}
    else{shirtP.push([tube([s*0.2,1.4,0],[s*0.23,1.13,0.0],0.055,6),0xffffff]);skinP.push([tube([s*0.23,1.13,0],[s*0.235,0.84,0.04],0.043,6),0xffffff]);
      skinP.push([tr(new THREE.IcosahedronGeometry(0.048,0),[s*0.235,0.8,0.05]),0xffffff]);}}
  skinP.push([tube([0,1.46,0],[0,1.56,0.01],0.05,6),0xffffff]);
  {const h=new THREE.SphereGeometry(0.11,10,8);h.scale(0.9,1.06,1);skinP.push([tr(h,[0,1.65,0.01]),0xffffff]);
    const nose=new THREE.ConeGeometry(0.018,0.045,4);nose.rotateX(Math.PI/2);skinP.push([tr(nose,[0,1.64,0.12]),0xffffff]);
    const hair=new THREE.SphereGeometry(0.117,10,6,0,Math.PI*2,0,Math.PI*0.5);hair.scale(0.92,1.0,1.05);skinP.push([tr(hair,[0,1.665,-0.004],[-0.25,0,0]),0x4a3424]);}
  const leg=x=>{const g=[];g.push([tube([x,0.86,0],[x*1.1,0.06,0],0.072,7),0xffffff]);g.push([tr(new THREE.BoxGeometry(0.1,0.08,0.24),[x*1.1,0.04,0.05]),0x2a2a2e]);return g;};
  const legOne=[[tube([0,0,0],[0,-0.8,0],0.072,7),0xffffff],[tr(new THREE.BoxGeometry(0.1,0.08,0.24),[0,-0.82,0.05]),0x2a2a2e]];
  return {shirt:merge(shirtP),skin:merge(skinP),legs:merge([...leg(0.095),...leg(-0.095),[tr(new THREE.SphereGeometry(0.16,8,6),[0,0.86,0],[0,0,0],[1.1,0.6,0.8]),0xffffff]]),leg:merge(legOne)};}
function personGeos(){return personGeos.g||(personGeos.g=personParts(false));}
function dogGeo(){const C=(r,h)=>new THREE.CylinderGeometry(r,r,h,5);
  return mergeGeos([tr(new THREE.BoxGeometry(0.28,0.28,0.62),[0,0.42,0]),tr(new THREE.BoxGeometry(0.22,0.22,0.26),[0,0.62,0.38]),tr(new THREE.BoxGeometry(0.12,0.1,0.14),[0,0.57,0.56]),
    tr(new THREE.BoxGeometry(0.06,0.1,0.04),[0.08,0.76,0.36]),tr(new THREE.BoxGeometry(0.06,0.1,0.04),[-0.08,0.76,0.36]),
    tr(C(0.04,0.3),[0.1,0.15,0.22]),tr(C(0.04,0.3),[-0.1,0.15,0.22]),tr(C(0.04,0.3),[0.1,0.15,-0.22]),tr(C(0.04,0.3),[-0.1,0.15,-0.22]),tr(C(0.025,0.3),[0,0.6,-0.4],[-0.8,0,0])]);}
// Stimmt der Punkt mit einem echten OSM-Haus überein? (Grundrisse mit Begrenzungsrahmen)
function inOsm(x,z){for(const P of MAPPOLY){let bb=P.bb;if(!bb){bb=P.bb=[1e9,1e9,-1e9,-1e9];for(const q of P){bb[0]=Math.min(bb[0],q[0]);bb[1]=Math.min(bb[1],q[1]);bb[2]=Math.max(bb[2],q[0]);bb[3]=Math.max(bb[3],q[1]);}}
    if(x<bb[0]-1||x>bb[2]+1||z<bb[1]-1||z>bb[3]+1)continue;let c=false;
    for(let i=0,j=P.length-1;i<P.length;j=i++){const a=P[i],b=P[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])c=!c;}if(c)return true;}return false;}
function nearOsm(x,z,r){return inOsm(x,z)||inOsm(x+r,z)||inOsm(x-r,z)||inOsm(x,z+r)||inOsm(x,z-r);}
function freeSpot(x,z,road){return !nearestRoad(x,z,road||5.5)&&occFree(x,z,0,1,1)&&(!IS_ULM||(riverDist(x,z).d>RIVER_HW+5&&!inOsm(x,z)))&&(IS_ULM||rawHeight(x,z)>0.15);}

// ---- Fußgänger und Jogger am Straßenrand (manche mit Hund), immer in deiner Nähe ----
const _wo=new THREE.Object3D(),_wl=new THREE.Object3D(),_wd=new THREE.Object3D(),_Z0=new THREE.Matrix4().makeScale(0,0,0);_wo.add(_wl,_wd);
function buildWalkers(n){const G=personGeos(),mk=(geo,vc=true)=>{const m=new THREE.InstancedMesh(geo,lifeMat(vc),n);m.castShadow=true;m.frustumCulled=false;scene.add(m);LIFE.statics.push(m);return m;};
  const W=LIFE.wm={shirt:mk(G.shirt),skin:mk(G.skin),legL:mk(G.leg),legR:mk(G.leg),dog:mk(dogGeo(),false)},col=new THREE.Color();
  for(let k=0;k<n;k++){const pants=pick(PANTS);W.shirt.setColorAt(k,col.set(pick(SHIRTS)));W.skin.setColorAt(k,col.set(pick(SKINS)));W.legL.setColorAt(k,col.set(pants));W.legR.setColorAt(k,col.set(pants));
    W.dog.setColorAt(k,col.set(pick([0x8a5a36,0x2b2422,0xe8dcc8,0xc8913c,0x6b6b6b])));for(const m of Object.values(W))m.setMatrixAt(k,_Z0);
    LIFE.walk.push({k,d:0,off:0,dir:1,sp:1,jog:false,dog:false,ph:rnd(0,6.28),s:1,y:0,yd:-1e9,hide:true,init:false});}}
function respawnWalker(w,first){
  for(let t=0;t<8;t++){const d=S.dist+(first?rnd(-60,650):rnd(150,650)),off=(Math.random()<0.5?-1:1)*rnd(7.0,8.6),r=roadAt(d),x=r.x-r.tz*off,z=r.z+r.tx*off;
    if(IS_ULM&&Math.random()>0.2+0.8*ulmZone(x,z).d)continue; // in der Stadt mehr Leute
    if(!freeSpot(x,z))continue;
    Object.assign(w,{d,off,dir:Math.random()<0.5?1:-1,jog:Math.random()<0.3,hide:false,yd:-1e9,s:rnd(0.9,1.08)});w.sp=w.jog?rnd(2.3,3.1):rnd(1.0,1.5);w.dog=!w.jog&&Math.random()<0.35;return;}
  w.hide=true;}
function stepWalkers(dt){const W=LIFE.wm;if(!W)return;const on=S.life&&S.started;for(const m of Object.values(W))m.visible=on;if(!on)return;
  for(const w of LIFE.walk){
    if(!w.init){w.init=true;respawnWalker(w,true);}
    else if(w.hide){if(Math.random()<dt*0.5)respawnWalker(w);}
    else{w.d+=w.dir*w.sp*dt;if(w.d<S.dist-80||w.d>S.dist+900)respawnWalker(w);}
    if(w.hide){for(const m of Object.values(W))m.setMatrixAt(w.k,_Z0);continue;}
    let r=roadAt(w.d),x=r.x-r.tz*w.off,z=r.z+r.tx*w.off;
    if(Math.abs(w.d-w.yd)>2){if(!freeSpot(x,z,4.5)){w.dir=-w.dir;w.d+=w.dir*2.5;r=roadAt(w.d);x=r.x-r.tz*w.off;z=r.z+r.tx*w.off;}w.yd=w.d;} // vor Wasser/Haus umdrehen
    w.y=standH(x,z)-0.03;
    w.ph+=dt*w.sp*(w.jog?2.4:3.4);const sw=Math.sin(w.ph)*(w.jog?0.7:0.42),bob=Math.abs(Math.cos(w.ph))*(w.jog?0.07:0.03);
    _wo.position.set(x,w.y+bob,z);_wo.rotation.set(w.jog?0.12:0,Math.atan2(r.tx,r.tz)+(w.dir<0?Math.PI:0),0,'YXZ');_wo.scale.setScalar(w.s);_wo.updateMatrixWorld(true);
    W.shirt.setMatrixAt(w.k,_wo.matrixWorld);W.skin.setMatrixAt(w.k,_wo.matrixWorld);
    _wl.position.set(0.095,0.86,0);_wl.rotation.set(sw,0,0);_wl.updateMatrixWorld(true);W.legL.setMatrixAt(w.k,_wl.matrixWorld);
    _wl.position.set(-0.095,0.86,0);_wl.rotation.set(-sw,0,0);_wl.updateMatrixWorld(true);W.legR.setMatrixAt(w.k,_wl.matrixWorld);
    if(w.dog){_wd.position.set(0.55,-bob+Math.abs(Math.sin(w.ph*1.3))*0.04,0.9);_wd.rotation.set(0,Math.sin(w.ph*0.4)*0.2,0);_wd.updateMatrixWorld(true);W.dog.setMatrixAt(w.k,_wd.matrixWorld);}
    else W.dog.setMatrixAt(w.k,_Z0);}
  for(const m of Object.values(W))m.instanceMatrix.needsUpdate=true;}

// ---- Stehende Menschen (Plätze, Strand) ----
function staticPeople(list){const G=personGeos(),a=[],b=[],c=[];
  for(const p of list){const s=rnd(0.9,1.06),base={x:p.x,z:p.z,y:p.y!==undefined?p.y:standH(p.x,p.z)-0.03,sx:s,sy:s,sz:s,ry:p.ry!==undefined?p.ry:rnd(0,6.28),rx:p.rx||0};
    a.push({...base,c:pick(SHIRTS)});b.push({...base,c:pick(SKINS)});c.push({...base,c:pick(PANTS)});}
  if(list.length)LIFE.statics.push(...chunkedInstances(G.shirt,lifeMat(true),a),...chunkedInstances(G.skin,lifeMat(true),b),...chunkedInstances(G.legs,lifeMat(true),c));}
function scatterPeople(L,cx,cz,w,h,n,ok){for(let t=0,c=0;t<n*15&&c<n;t++){const x=cx+rnd(-w,w),z=cz+rnd(-h,h);if(!freeSpot(x,z)||(ok&&!ok(x,z)))continue;L.push({x,z});c++;}}
function peopleUlm(){const P=ULM.places,L=[],m=P.muenster;
  scatterPeople(L,m[0]-135,m[1],60,55,28,(x,z)=>!(Math.abs(x-m[0]-2)<76&&Math.abs(z-m[1])<31)); // Münsterplatz (westlich vom Münster)
  scatterPeople(L,P.rathaus[0],P.rathaus[1]-31,45,35,12,(x,z)=>footFree(x,z,0.5));            // Marktplatz am Rathaus
  if(P.friedrichsau)scatterPeople(L,P.friedrichsau[0],P.friedrichsau[1],160,120,20,(x,z)=>footFree(x,z,1)); // Park
  staticPeople(L);}
function beachLife(){const L=[],towels=[],umbr=[],crabs=[],step=Math.round(40/ds);
  for(let i=0;i<N;i+=step)for(const sd of [-1,1]){if(Math.random()>0.5)continue;let x=0,z=0,h=9;
    for(let o=20;o<=450;o+=10){[x,z]=lateralPoint(i,sd*o);h=rawHeight(x,z);if(h<1.6)break;} // nach außen bis zum Sand
    if(h<0.2||h>1.6||nearestRoad(x,z,12))continue;
    const ry=rnd(0,6.28),n=2+(Math.random()*2|0);umbr.push({x,z,y:groundH(x,z)-0.1,ry,sx:1,sy:1,sz:1,c:pick([0xe8463c,0xf2c230,0x3ec1d3,0xff8fb8,0x7ad35a,0xffffff])});
    for(let q=0;q<n;q++){const px=x+Math.cos(ry+q*2.1)*1.6,pz=z+Math.sin(ry+q*2.1)*1.6,gy=groundH(px,pz);
      if(Math.random()<0.55){towels.push({x:px,z:pz,y:gy+0.01,ry:ry+q,sx:1,sy:1,sz:1,c:pick(SHIRTS)});L.push({x:px,z:pz,y:gy+0.2,ry:ry+q,rx:-Math.PI/2});}  // liegt auf dem Handtuch
      else L.push({x:px,z:pz});}
    for(let q=0;q<2;q++){const cx2=x+rnd(-8,8),cz2=z+rnd(-8,8),ch=rawHeight(cx2,cz2);if(ch>0.05&&ch<1.2)crabs.push({x:cx2,z:cz2,y:groundH(cx2,cz2),ry:rnd(0,6.28),sx:1,sy:1,sz:1,c:0xffffff});}}
  staticPeople(L);
  LIFE.statics.push(...chunkedInstances(new THREE.BoxGeometry(0.9,0.03,1.9),lifeMat(),towels,{shadow:false}));
  LIFE.statics.push(...chunkedInstances(merge([[tr(new THREE.CylinderGeometry(0.03,0.03,2.2,5),[0,1.1,0]),0xffffff],[tr(new THREE.ConeGeometry(1.15,0.5,10),[0,2.3,0]),0xffffff]]),lifeMat(true),umbr));
  const crab=merge([[tr(new THREE.IcosahedronGeometry(0.13,0),[0,0.06,0],[0,0,0],[1.3,0.45,1]),0xd8452e],[tr(new THREE.IcosahedronGeometry(0.05,0),[0.17,0.06,0.1]),0xe0553a],[tr(new THREE.IcosahedronGeometry(0.05,0),[-0.17,0.06,0.1]),0xe0553a]]);
  LIFE.statics.push(...chunkedInstances(crab,lifeMat(true),crabs,{shadow:false}));
  // Fischerdorf
  const F=[],r=roadAt(500);for(let t=0;t<200&&F.length<14;t++){const i=(Math.round((500+rnd(-70,70))/ds)+N)%N,[x,z]=lateralPoint(i,(Math.random()<0.5?-1:1)*rnd(8,32));if(rawHeight(x,z)>0.8&&freeSpot(x,z))F.push({x,z});}
  staticPeople(F);}

// ---- Tiere ----
function herd(geo,count,ok,cols,group,kind){const items=[];let tries=0;
  while(items.length<count&&tries<count*60){tries++;const i=Math.random()*N|0,[x,z]=lateralPoint(i,(Math.random()<0.5?-1:1)*rnd(25,110));if(!ok(x,z))continue;
    for(let q=0;q<group&&items.length<count;q++){const sx=x+rnd(-12,12),sz=z+rnd(-12,12);if(nearestRoad(sx,sz,12)||!ok(sx,sz)||(IS_ULM&&nearOsm(sx,sz,8)))continue;const s=rnd(0.9,1.1);
      items.push({x:sx,z:sz,y:groundH(sx,sz)-0.05,ry:rnd(0,6.28),sx:s,sy:s,sz:s,c:pick(cols)});}}
  const ms=chunkedInstances(geo,lifeMat(true),items);for(const m of ms)m.userData.kind=kind;LIFE.statics.push(...ms);}
function cowGeo(){const L=(x,z)=>[tr(new THREE.CylinderGeometry(0.07,0.07,0.65,5),[x,0.33,z]),0xf0f0f0];
  return merge([[tr(new THREE.BoxGeometry(0.65,0.75,1.5),[0,1.0,0]),0xf4f4f0],[tr(new THREE.BoxGeometry(0.67,0.5,0.6),[0,1.08,0.15]),0x2a2422],[tr(new THREE.BoxGeometry(0.67,0.35,0.35),[0,0.95,-0.5]),0x2a2422],
    [tr(new THREE.BoxGeometry(0.36,0.4,0.45),[0,1.15,0.95]),0xf4f4f0],[tr(new THREE.BoxGeometry(0.3,0.22,0.2),[0,1.03,1.2]),0xe8b4a8],[tr(new THREE.BoxGeometry(0.5,0.06,0.06),[0,1.38,0.9]),0xe8e0c8],
    L(0.22,0.55),L(-0.22,0.55),L(0.22,-0.55),L(-0.22,-0.55)]);}
function horseGeo(){const L=(x,z)=>[tr(new THREE.CylinderGeometry(0.06,0.06,0.95,5),[x,0.48,z]),0x5a3a22];
  return merge([[tr(new THREE.BoxGeometry(0.5,0.6,1.5),[0,1.22,0]),0x8a5a36],[tr(new THREE.BoxGeometry(0.3,0.75,0.3),[0,1.6,0.75],[0.6,0,0]),0x8a5a36],
    [tr(new THREE.BoxGeometry(0.25,0.25,0.6),[0,1.9,1.05],[0.4,0,0]),0x8a5a36],[tr(new THREE.BoxGeometry(0.08,0.6,0.08),[0,1.0,-0.8],[-0.3,0,0]),0x2a1a12],[tr(new THREE.BoxGeometry(0.06,0.6,0.35),[0,1.85,0.68],[0.6,0,0]),0x2a1a12],
    L(0.17,0.55),L(-0.17,0.55),L(0.17,-0.55),L(-0.17,-0.55)]);}
function storkGeo(){return merge([[tr(new THREE.IcosahedronGeometry(0.3,1),[0,1.0,0],[0,0,0],[0.7,0.7,1.3]),0xf6f6f2],[tr(new THREE.BoxGeometry(0.44,0.18,0.5),[0,1.02,-0.18]),0x1e1e1e],
    [tr(new THREE.CylinderGeometry(0.04,0.05,0.45,5),[0,1.3,0.28],[0.5,0,0]),0xf6f6f2],[tr(new THREE.IcosahedronGeometry(0.08,0),[0,1.5,0.38]),0xf6f6f2],[tr(new THREE.ConeGeometry(0.03,0.3,5),[0,1.47,0.55],[Math.PI/2,0,0]),0xe0452a],
    [tr(new THREE.CylinderGeometry(0.02,0.02,0.75,4),[0.07,0.38,0]),0xe0452a],[tr(new THREE.CylinderGeometry(0.02,0.02,0.75,4),[-0.07,0.38,0]),0xe0452a]]);}
function duckGeo(){return merge([[tr(new THREE.IcosahedronGeometry(0.18,1),[0,0.08,0],[0,0,0],[0.8,0.6,1.3]),0x8a6a4a],[tr(new THREE.IcosahedronGeometry(0.09,1),[0,0.25,0.2]),0x1f6b3a],[tr(new THREE.BoxGeometry(0.05,0.03,0.1),[0,0.23,0.31]),0xf0a020]]);}
function swanGeo(){return merge([[tr(new THREE.IcosahedronGeometry(0.35,1),[0,0.15,0],[0,0,0],[0.8,0.6,1.4]),0xffffff],[tr(new THREE.CylinderGeometry(0.05,0.06,0.6,6),[0,0.52,0.32],[-0.25,0,0]),0xffffff],
    [tr(new THREE.IcosahedronGeometry(0.08,1),[0,0.82,0.42]),0xffffff],[tr(new THREE.BoxGeometry(0.05,0.05,0.14),[0,0.8,0.53]),0xf08a20]]);}
function waterBirds(){const segs=RIV.filter(sg=>RIVW[sg.ri].p[sg.i]>12&&nearestRoad((sg.a[0]+sg.b[0])/2,(sg.a[1]+sg.b[1])/2,700));if(!segs.length)return;
  for(const [geo,n,fam] of [[duckGeo(),32,4],[swanGeo(),8,2]]){const m=new THREE.InstancedMesh(geo,lifeMat(true),n);m.frustumCulled=false;scene.add(m);LIFE.statics.push(m);LIFE.duckMs.push(m);
    for(let k=0;k<n;){const sg=pick(segs),u=Math.random(),v=rnd(-0.55,0.55)*Math.min(RIVW[sg.ri].p[sg.i],RIVW[sg.ri].m[sg.i])*1.6,bx=sg.a[0]+sg.dx*u-sg.tz*v,bz=sg.a[1]+sg.dz*u+sg.tx*v,amp=rnd(8,22),sp=rnd(0.02,0.05),ph=rnd(0,6.28);
      for(let q=0;q<fam&&k<n;q++,k++)LIFE.ducks.push({m,k,wy:RIVW[sg.ri].y[sg.i],bx:bx+rnd(-2.5,2.5)*sg.tz,bz:bz-rnd(-2.5,2.5)*sg.tx,tx:sg.tx,tz:sg.tz,ph:ph+q*0.08,sp,amp,bob:rnd(0,6)});}}}
// Ausflugsboote auf der Donau (fahren rund um die Altstadt hin und her)
function riverBoats(){const r=ULM.river,cum=[0];for(let i=1;i<r.length;i++)cum.push(cum[i-1]+Math.hypot(r[i][0]-r[i-1][0],r[i][1]-r[i-1][1]));
  let mi=0,md=1e9;r.forEach((q,i)=>{const d=Math.hypot(q[0]-ULM.places.muenster[0],q[1]-ULM.places.muenster[1]);if(d<md){md=d;mi=i;}});
  const geo=merge([[tr(new THREE.BoxGeometry(2.8,1.0,10),[0,0.4,0]),0xf2f2f2],[tr(new THREE.BoxGeometry(2.82,0.18,10.02),[0,0.72,0]),0x2e5fa8],[tr(new THREE.BoxGeometry(2.4,1.3,6),[0,1.55,-0.5]),0xeaeaea],
    [tr(new THREE.BoxGeometry(2.44,0.45,5.6),[0,1.65,-0.5]),0x2a3540],[tr(new THREE.BoxGeometry(2.6,0.12,6.4),[0,2.25,-0.5]),0x2e5fa8],[tr(new THREE.ConeGeometry(1.4,2.2,4),[0,0.4,6.0],[Math.PI/2,Math.PI/4,0],[1,1,0.45]),0xf2f2f2]]);
  const s0=Math.max(0,cum[mi]-1500),s1=Math.min(cum[cum.length-1],cum[mi]+1500),mat=lifeMat(true);
  for(let k=0;k<2;k++){const m=new THREE.Mesh(geo,mat);m.castShadow=true;scene.add(m);LIFE.statics.push(m);LIFE.rboats.push({m,s:s0+(s1-s0)*(0.3+0.4*k),dir:k?1:-1,s0,s1,cum,r});}}
function stepRiverBoat(b,dt){b.s+=b.dir*2.2*dt;if(b.s>b.s1){b.s=b.s1;b.dir=-1;}if(b.s<b.s0){b.s=b.s0;b.dir=1;}
  let i=1;while(i<b.cum.length-1&&b.cum[i]<b.s)i++;const a=b.r[i-1],c=b.r[i],u=(b.s-b.cum[i-1])/Math.max(0.01,b.cum[i]-b.cum[i-1]),tx=(c[0]-a[0]),tz=(c[1]-a[1]),l=Math.hypot(tx,tz)||1;
  const off=b.dir*RIVER_HW*0.35,R=RIVW[0],wy=R.y[i-1]+(R.y[i]-R.y[i-1])*u;b.m.position.set(a[0]+tx*u-tz/l*off,wy+0.05,a[1]+tz*u+tx/l*off);b.m.rotation.set(0,Math.atan2(tx*b.dir,tz*b.dir),Math.sin(performance.now()/900+b.s)*0.02);}
// Delfine (Kalea): springen ab und zu in deiner Nähe aus dem Meer
function dolphins(){const geo=merge([[tr(new THREE.IcosahedronGeometry(0.5,1),[0,0,0],[0,0,0],[0.42,0.42,1.6]),0x6f8fa8],[tr(new THREE.IcosahedronGeometry(0.3,1),[0,-0.08,0.1],[0,0,0],[0.5,0.3,1.4]),0xdfe8ee],
    [tr(new THREE.ConeGeometry(0.12,0.35,4),[0,0.3,-0.05],[-0.4,0,0],[0.4,1,1]),0x5f7f98],[tr(new THREE.BoxGeometry(0.7,0.04,0.22),[0,0,-0.85]),0x5f7f98],[tr(new THREE.ConeGeometry(0.08,0.3,6),[0,-0.02,0.9],[Math.PI/2,0,0]),0x6f8fa8]]);
  const mat=lifeMat(true);for(let k=0;k<3;k++){const m=new THREE.Mesh(geo,mat);m.visible=false;scene.add(m);LIFE.dolph.push({m,wait:rnd(4,15),jumps:0,t:0,x:0,z:0,dx:0,dz:1});}}
function stepDolphin(d,dt){const m=d.m;
  if(!d.jumps){m.visible=false;d.wait-=dt;if(d.wait>0||!player)return;
    for(let t=0;t<16;t++){const a=rnd(0,6.28),r=rnd(150,480),x=player.position.x+Math.cos(a)*r,z=player.position.z+Math.sin(a)*r,h=rnd(0,6.28),dx=Math.cos(h),dz=Math.sin(h);
      if(rawHeight(x,z)<-6&&rawHeight(x+dx*20,z+dz*20)<-6){Object.assign(d,{x,z,dx,dz,jumps:2+(Math.random()*2|0),t:0});return;}}
    d.wait=rnd(3,8);return;}
  d.t+=dt/1.3;if(d.t>=1){d.jumps--;d.t=-0.35;d.x+=d.dx*7;d.z+=d.dz*7;if(!d.jumps)d.wait=rnd(8,22);}
  if(d.t<0){m.visible=false;return;}
  const u=d.t,y=0.3-0.7+Math.sin(Math.PI*u)*2.0,slope=Math.cos(Math.PI*u)*Math.PI*2.0/6;
  m.visible=true;m.position.set(d.x+d.dx*(u-0.5)*6,y,d.z+d.dz*(u-0.5)*6);m.rotation.set(-Math.atan(slope),Math.atan2(d.dx,d.dz),0,'YXZ');}
// Parkende Autos in Ulmer Seitenstraßen
function parkedCars(n){const items=[],cols=[0xd8d8d8,0x2b2b2b,0xf4f4f4,0x3a5a8a,0x9a2a2a,0x6a6a6a,0x2f4f3a,0xc9b27a];
  const geo=carGeo();
  for(const rd of ULM.vroads||[]){const p=rd.p;
    for(let i=0;i<p.length-1;i++){const a=p[i],b=p[i+1],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);if(l<1)continue;const tx=dx/l,tz=dz/l;
      for(let u=0;u<l;u+=6.5){if(Math.random()>0.22)continue;const sd=Math.random()<0.5?-1:1,off=(rd.w||5.5)-1.3,x=a[0]+tx*u-tz*off*sd,z=a[1]+tz*u+tx*off*sd,ry=Math.atan2(tx,tz);
        if(ulmZone(x,z).d<0.45||nearestRoad(x,z,9)||riverDist(x,z).d<RIVER_HW+10||houseAt(x,z,2.4))continue;
        items.push({x,z,y:finalHeight(x,z)+0.14,ry:ry+(Math.random()<0.5?Math.PI:0),sx:1,sy:1,sz:1,c:pick(cols)});}}}
  for(let i=items.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[items[i],items[j]]=[items[j],items[i]];}
  LIFE.statics.push(...chunkedInstances(geo,lifeMat(true),items.slice(0,n)));}
function buildLife(){const q=S.quality==='low'?0.6:1;
  buildWalkers(Math.round((IS_ULM?40:16)*q));
  // Zuschauer an Start/Ziel (nicht in Häusern)
  komDecor(Math.round(74/ds)%N,(x,z)=>freeSpot(x,z,5));
  if(IS_ULM){const meadow=(x,z)=>ulmZone(x,z).d<0.05&&slopeY(x,z)>0.9&&riverDist(x,z).d>RIVER_HW+40&&!nearVRoad(x,z,10)&&footFree(x,z,10)&&!houseAt(x,z,6);
    peopleUlm();herd(cowGeo(),Math.round(36*q),meadow,[0xffffff,0xffffff,0xd8c0a8],5,'kuh');herd(horseGeo(),Math.round(12*q),meadow,[0xffffff,0xc8b8a8,0x7a6a5a,0xf0e0c8],3,'pferd');
    herd(storkGeo(),8,(x,z)=>{const rd=riverDist(x,z).d;return rd>RIVER_HW+30&&rd<RIVER_HW+260&&ulmZone(x,z).d<0.1&&!nearVRoad(x,z,8)&&footFree(x,z,5);},[0xffffff],2,'storch');
    waterBirds();riverBoats();parkedCars(Math.round(320*q));buildTraffic();buildStarlings();}
  else{beachLife();dolphins();
    // Möwen über der Küste
    const coast=[];for(let i=0;i<N;i+=Math.round(60/ds))for(const sd of [-1,1])for(let o=60;o<=500;o+=40){const [x,z]=lateralPoint(i,sd*o);if(rawHeight(x,z)<0){coast.push([x,z]);break;}}
    if(coast.length)LIFE.statics.push(...birds(8,{col:0xf4f4f4,cnt:[1,3],y:[12,32],r:[25,70],sp:[0.08,0.14],s:0.45,center:()=>pick(coast)}));}
  buildButterflies();
  for(const m of LIFE.statics)m.userData.life=true;applyLifeVis();}
// ---- Bewegung: Autos und Busse auf den Nebenstraßen, Schmetterlinge, Starenschwarm ----
function carGeo(){const W=(x,z)=>[tr(new THREE.CylinderGeometry(0.33,0.33,0.25,10),[x,0.33,z],[0,0,Math.PI/2]),0x1a1a1a];
  return merge([[tr(new THREE.BoxGeometry(1.8,0.62,4.3),[0,0.62,0]),0xffffff],[tr(new THREE.BoxGeometry(1.64,0.34,2.24),[0,1.1,-0.2]),0x2a3540],[tr(new THREE.BoxGeometry(1.6,0.12,2.1),[0,1.33,-0.2]),0xffffff],
    [tr(new THREE.BoxGeometry(1.5,0.12,0.05),[0,0.75,2.16]),0xfff3c4],[tr(new THREE.BoxGeometry(1.5,0.12,0.05),[0,0.75,-2.16]),0xc0392b],W(0.82,1.35),W(-0.82,1.35),W(0.82,-1.35),W(-0.82,-1.35)]);}
// Stadtbus (weiß mit rotem Band, Fensterband, Zielanzeige)
function busGeo(){const W=(x,z)=>[tr(new THREE.CylinderGeometry(0.5,0.5,0.32,12),[x,0.5,z],[0,0,Math.PI/2]),0x1a1a1a];
  return merge([[tr(new THREE.BoxGeometry(2.5,2.6,11.6),[0,1.75,0]),0xf2f2ee],[tr(new THREE.BoxGeometry(2.53,0.36,11.63),[0,0.85,0]),0xc8202a],[tr(new THREE.BoxGeometry(2.54,1.0,10.4),[0,2.1,-0.4]),0x2a3540],
    [tr(new THREE.BoxGeometry(2.3,1.3,0.06),[0,2.0,5.81]),0x2a3540],[tr(new THREE.BoxGeometry(1.6,0.26,0.06),[0,2.85,5.83]),0xf2a020],[tr(new THREE.BoxGeometry(1.6,0.5,3),[0,3.2,-1]),0xd8d8d4],
    W(1.15,3.6),W(-1.15,3.6),W(1.15,-3.4),W(-1.15,-3.4)]);}
const TRAF={list:[],lines:[],main:[]};
function lineAt(L,s){const c=L.cum;let lo=0,hi=c.length-1;while(hi-lo>1){const m=(lo+hi)>>1;if(c[m]<=s)lo=m;else hi=m;}const a=L.p[lo],b=L.p[hi],l=(c[hi]-c[lo])||1,t=clamp((s-c[lo])/l,0,1);
  return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,(b[0]-a[0])/l,(b[1]-a[1])/l];}
function buildTraffic(){TRAF.list=[];TRAF.lines=[];TRAF.main=[];if(!IS_ULM)return;const q=S.quality,nc=q==='high'?30:q==='medium'?18:9,nb=q==='low'?1:3;
  for(const rd of ULM.vroads||[]){let cur=[];const flush=()=>{if(cur.length>2){const cum=[0];for(let i=1;i<cur.length;i++)cum.push(cum[i-1]+Math.hypot(cur[i][0]-cur[i-1][0],cur[i][1]-cur[i-1][1]));
      const Ln=cum[cum.length-1];if(Ln>120){const a=cur[0],b=cur[cur.length-1],o={p:cur,cum,L:Ln,w:rd.w||4,e0:!!nearestRoad(a[0],a[1],40),e1:!!nearestRoad(b[0],b[1],40),bb:[Math.min(...cur.map(q=>q[0])),Math.min(...cur.map(q=>q[1])),Math.max(...cur.map(q=>q[0])),Math.max(...cur.map(q=>q[1]))]};TRAF.lines.push(o);if(o.w>=6||Ln>600)TRAF.main.push(o);}}cur=[];};
    for(const p of rd.p){if(riverDist(p[0],p[1]).d<RIVER_HW+4){flush();continue;}cur.push(p);}flush();}
  if(!TRAF.lines.length)return;if(!TRAF.main.length)TRAF.main=TRAF.lines;
  const cm=glowMat(lifeMat(true),'car'),cars=new THREE.InstancedMesh(carGeo(),cm,nc),buses=new THREE.InstancedMesh(busGeo(),cm,nb),col=new THREE.Color(),cols=[0xd8d8d8,0x2b2b2b,0xf4f4f4,0x3a5a8a,0x9a2a2a,0x6a6a6a,0x2f4f3a,0xc9b27a,0xe0e0dc,0x1e3a6a];
  for(let k=0;k<nc;k++){cars.setColorAt(k,col.set(pick(cols)));cars.setMatrixAt(k,_Z0);TRAF.list.push({m:cars,k,bus:false,line:null});}
  for(let k=0;k<nb;k++){buses.setColorAt(k,col.set(0xffffff));buses.setMatrixAt(k,_Z0);TRAF.list.push({m:buses,k,bus:true,line:null});}
  for(const m of [cars,buses]){m.frustumCulled=false;m.castShadow=q==='high';scene.add(m);LIFE.statics.push(m);}}
function trafSpawn(c,cx,cz){const near=(c.bus?TRAF.main:TRAF.lines).filter(L=>cx>L.bb[0]-420&&cx<L.bb[2]+420&&cz>L.bb[1]-420&&cz<L.bb[3]+420);if(!near.length)return false;
  for(let t=0;t<10;t++){const L=pick(near),s=Math.random()*L.L,[x,z]=lineAt(L,s),d=Math.hypot(x-cx,z-cz);if(d<110||d>420)continue;
    c.line=L;c.s=s;c.dir=L.e0&&!L.e1?1:L.e1&&!L.e0?-1:Math.random()<0.5?1:-1;c.v=(c.bus?rnd(7,9):rnd(8,14))*(ulmZone(x,z).t==='alt'?0.7:1);return true;}return false;} // fährt von der Strecke weg
function stepTraffic(dt){if(!TRAF.list.length||!S.life)return;const cx=camera.position.x,cz=camera.position.z,dm=_wo,upd=new Set();
  for(const c of TRAF.list){if(!c.line&&!(Math.random()<dt*0.6&&trafSpawn(c,cx,cz))){if(c.vis){c.m.setMatrixAt(c.k,_Z0);c.vis=false;upd.add(c.m);}continue;}
    c.s+=c.v*c.dir*dt;if(c.s<0||c.s>c.line.L){c.line=null;continue;}
    const [x,z,tx,tz]=lineAt(c.line,c.s),dx=tx*c.dir,dz=tz*c.dir,off=Math.min(1.7,c.line.w*0.32),px=x-dz*off,pz=z+dx*off;
    if(Math.hypot(px-cx,pz-cz)>650){c.line=null;continue;}
    dm.position.set(px,groundH(px,pz)+0.24,pz);dm.rotation.set(0,Math.atan2(dx,dz),0);dm.scale.setScalar(1);dm.updateMatrix();c.m.setMatrixAt(c.k,dm.matrix);c.vis=true;upd.add(c.m);}
  for(const m of upd)m.instanceMatrix.needsUpdate=true;}
// Schmetterlinge am Wegrand (Frühling bis Herbstanfang, nicht bei Regen): flattern um Punkte vor dir, werden nach vorne versetzt
const BFLY={m:null,b:[]};
function buildButterflies(){BFLY.m=null;BFLY.b=[];const d=SEAS.doy;if(IS_ULM&&(d<95||d>285))return;const n=S.quality==='high'?26:S.quality==='medium'?16:8;
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0.06,-0.11,0.01,0.1,-0.1,0,-0.05, 0,0,0.06,0.11,0.01,0.1,0.1,0,-0.05, 0,0,0.06,-0.08,0,-0.06,0,0,-0.08, 0,0,0.06,0.08,0,-0.06,0,0,-0.08],3));g.computeVertexNormals();
  const m=new THREE.InstancedMesh(g,new THREE.MeshBasicMaterial({color:0xffffff,side:THREE.DoubleSide}),n),col=new THREE.Color(),cols=[0xf2d23a,0xf6f4ea,0xe8742a,0x7a9ae0,0xf2f0a0];
  for(let k=0;k<n;k++){m.setColorAt(k,col.set(pick(cols)));m.setMatrixAt(k,_Z0);BFLY.b.push({k,a:null,ph:rnd(0,6),sp:rnd(11,16)});}m.frustumCulled=false;scene.add(m);LIFE.statics.push(m);BFLY.m=m;}
function stepButterflies(dt,t){const B=BFLY;if(!B.m||!S.life||!player)return;const wet=+curWx().rain>0.2,dm=_wo;
  for(const b of B.b){if(!b.a||b.a.d<S.dist-35||b.a.d>S.dist+120){const dd=S.dist+rnd(20,110),sd=Math.random()<0.5?-1:1,[x,z]=lateralPoint(Math.round(((dd%L)+L)%L/ds)%N,sd*rnd(5.5,14));
      if((IS_ULM&&(ulmZone(x,z).d>0.4||riverDist(x,z).d<RIVER_HW+2))||houseAt(x,z,0.5)){b.a=null;continue;}b.a={d:dd,x,z,y:standH(x,z)};}
    const a=b.a,u=t*0.7+b.ph,x=a.x+Math.sin(u*1.3)*1.6+Math.sin(u*3.1)*0.5,z=a.z+Math.cos(u*1.1)*1.6+Math.cos(u*2.7)*0.5,y=a.y+0.5+Math.abs(Math.sin(u*2.3))*0.9;
    if(wet){B.m.setMatrixAt(b.k,_Z0);continue;}const f=Math.sin(t*b.sp+b.ph);dm.position.set(x,y,z);dm.rotation.set(0,u*1.7,0);dm.scale.set(0.25+0.95*Math.abs(f),1,1);dm.updateMatrix();B.m.setMatrixAt(b.k,dm.matrix);}
  B.m.instanceMatrix.needsUpdate=true;}
// Starenschwarm über den Feldern (Herbst, Winter, Frühling): viele kleine Vögel, die als Wolke ihre Form ändern
const STAR={m:null,n:0,c:null};
function buildStarlings(){STAR.m=null;if(!IS_ULM)return;const d=SEAS.doy;if(d>140&&d<250)return;const n=S.quality==='high'?140:S.quality==='medium'?90:50;
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0,-0.28,0.08,-0.08,-0.28,0,0.08, 0,0,0,0.28,0,0.08,0.28,0.08,-0.08],3));g.computeVertexNormals();
  const m=new THREE.InstancedMesh(g,new THREE.MeshBasicMaterial({color:0x22202a,side:THREE.DoubleSide}),n);m.frustumCulled=false;for(let k=0;k<n;k++)m.setMatrixAt(k,_Z0);scene.add(m);LIFE.statics.push(m);STAR.m=m;STAR.n=n;STAR.c=null;}
function stepStarlings(dt,t){const M=STAR.m;if(!M||!S.life)return;
  if(!STAR.c||STAR.c.d<S.dist-150){const dd=S.dist+rnd(250,500),i=Math.round(((dd%L)+L)%L/ds)%N,[x,z]=lateralPoint(i,(Math.random()<0.5?-1:1)*rnd(60,140));
    if(ulmZone(x,z).d>0.05){STAR.c={d:dd,x:0,z:0,y:-999};}else STAR.c={d:dd,x,z,y:standH(x,z)+rnd(22,40)};}
  const c=STAR.c,dm=_wo;if(c.y<-900){for(let k=0;k<STAR.n;k++)M.setMatrixAt(k,_Z0);M.instanceMatrix.needsUpdate=true;return;}
  const sx=9+5*Math.sin(t*0.23),sy=4+2*Math.sin(t*0.31+1),sz=7+4*Math.cos(t*0.19),cx=c.x+Math.sin(t*0.12)*25,cz=c.z+Math.cos(t*0.09)*25,cy=c.y+Math.sin(t*0.2)*5;
  for(let k=0;k<STAR.n;k++){const a=k*2.399,b=k*0.731,r=Math.cbrt((k+0.5)/STAR.n);
    const x=cx+Math.cos(a+t*0.6)*Math.sin(b+t*0.4)*sx*r*2,y=cy+Math.sin(a*1.7+t*0.5)*sy*r*2,z=cz+Math.sin(a+t*0.6)*Math.sin(b+t*0.4)*sz*r*2;
    const f=Math.sin(t*14+k);dm.position.set(x,y,z);dm.rotation.set(0,a+t*0.6+1.57,0);dm.scale.set(1,0.4+0.9*Math.abs(f),1);dm.updateMatrix();M.setMatrixAt(k,dm.matrix);}
  M.instanceMatrix.needsUpdate=true;}
function applyLifeVis(){for(const m of LIFE.statics)m.visible=S.life;for(const o of ONC.list)if(!S.life)o.obj.visible=false;}
function stepLife(dt,t){const run=S.started&&!S.paused?dt:0;stepOncoming(run);stepWalkers(run);if(!S.life)return;stepTraffic(dt);stepButterflies(dt,t);stepStarlings(dt,t);
  if(LIFE.ducks.length){const dm=_wo;dm.scale.setScalar(1);
    for(const d of LIFE.ducks){const u=Math.sin(t*d.sp+d.ph)*d.amp,du=Math.cos(t*d.sp+d.ph)||1e-3;
      dm.position.set(d.bx+d.tx*u,d.wy+0.02+0.03*Math.sin(t*1.7+d.bob),d.bz+d.tz*u);dm.rotation.set(0,Math.atan2(d.tx*du,d.tz*du),0,'YXZ');dm.updateMatrix();d.m.setMatrixAt(d.k,dm.matrix);}
    for(const m of LIFE.duckMs)m.instanceMatrix.needsUpdate=true;}
  for(const b of LIFE.rboats)stepRiverBoat(b,dt);
  for(const d of LIFE.dolph)stepDolphin(d,run);}

/* ================= Besuch aus der Luft (Ulm): Ulmer Spatz oder Schneider von Ulm =================
   Zwei der Ulmer Überraschungen (Planung siehe GAG): Der Spatz (Strohhalm längs im Schnabel – so zeigte er beim Münsterbau,
   wie der Balken durchs Stadttor passt) überholt dich im Tiefflug. Der Schneider von Ulm (Albrecht Berblinger, 1811) gleitet
   quer über die Straße und landet – wie damals – in der Donau. Nur mit „Leben am Rand“. */
const FLY={act:null,obj:{},fx:null,bub:null}; // wann sie kommen, entscheidet GAG (Ulmer Überraschungen)
function spatzModel(){const g=new THREE.Group(),I=(r,d=2)=>new THREE.IcosahedronGeometry(r,d);
  const body=new THREE.Mesh(merge([[tr(I(0.35),[0,0,0],[0,0,0],[0.85,0.78,1.25]),0x9b6a3c,0.2],[tr(I(0.33),[0,-0.06,0.06],[0,0,0],[0.78,0.65,1.05]),0xd8ccb4],
    [tr(new THREE.BoxGeometry(0.06,0.03,0.4),[0.09,0.26,-0.05]),0x5a3a1e],[tr(new THREE.BoxGeometry(0.06,0.03,0.4),[-0.09,0.26,-0.05]),0x5a3a1e],
    [tr(I(0.25),[0,0.2,0.42]),0x8a5a2e],[tr(I(0.2),[0,0.33,0.4],[0,0,0],[1,0.5,1.1]),0x8e8e90],[tr(I(0.1,1),[0.17,0.16,0.5],[0,0,0],[0.5,0.9,1]),0xf3f0ea],
    [tr(I(0.1,1),[-0.17,0.16,0.5],[0,0,0],[0.5,0.9,1]),0xf3f0ea],[tr(I(0.13,1),[0,0.05,0.58],[0,0,0],[1,1,0.45]),0x262020],
    [tr(I(0.075,1),[0.12,0.27,0.6]),0xffffff],[tr(I(0.075,1),[-0.12,0.27,0.6]),0xffffff],[tr(I(0.042,1),[0.13,0.275,0.66]),0x1e0f3a],[tr(I(0.042,1),[-0.13,0.275,0.66]),0x1e0f3a],
    [tr(new THREE.ConeGeometry(0.07,0.2,6),[0,0.17,0.72],[Math.PI/2,0,0]),0xd89a2a],[tr(new THREE.BoxGeometry(0.24,0.05,0.45),[0,0.08,-0.58],[0.3,0,0]),0x6e4a2a],
    [tr(new THREE.CylinderGeometry(0.022,0.022,2.0,5),[0.03,0.17,1.07],[Math.PI/2,0,0]),0xf2d36b],[tr(I(0.06,1),[0.03,0.17,2.08],[0,0,0],[0.7,0.7,2.2]),0xe2b84a]]),lifeMat(true));
  g.add(body);const wingGeo=merge([[tr(I(0.3,1),[0.36,0,0],[0,0,0],[1.25,0.12,0.6]),0x7a5030],[tr(new THREE.BoxGeometry(0.4,0.03,0.08),[0.38,0.03,0.05]),0xf0e6d0],
    [tr(I(0.2,1),[0.62,-0.01,-0.08],[0,0,0],[1.1,0.1,0.5]),0x4e3420]]);
  for(const sd of [1,-1]){const p=new THREE.Group(),w=new THREE.Mesh(sd>0?wingGeo:tr(wingGeo,[0,0,0],[0,0,0],[-1,1,1]),lifeMat(true));w.material.side=THREE.DoubleSide;
    p.position.set(0.18*sd,0.12,0.05);p.add(w);g.add(p);g.userData[sd>0?'wl':'wr']=p;}
  g.scale.setScalar(1.4);return g;}
function schneiderModel(){const g=new THREE.Group(),I=(r,d=2)=>new THREE.IcosahedronGeometry(r,d),wood=0x6b4a2a,coat=0x2c4a86,skin=0xf0c8a0;
  // Gleiter: zwei Flügel aus Stoff mit Holzrippen, gezackte Hinterkante (Fledermaus-Form wie das Original)
  const sh=new THREE.Shape(),E=[[0.25,0.55],[1.2,0.62],[2.3,0.5],[3.4,0.15],[3.0,-0.35],[2.75,-0.15],[2.35,-0.85],[2.0,-0.5],[1.55,-1.15],[1.2,-0.7],[0.75,-1.3],[0.25,-0.9]];
  sh.moveTo(E[0][0],-E[0][1]);for(const [x,z] of E.slice(1))sh.lineTo(x,-z);
  const cloth=tr(new THREE.ShapeGeometry(sh),[0,0,0],[-Math.PI/2,0,0]),parts=[];
  for(const sd of [1,-1]){const S2=(g0)=>tr(g0,[0,0,0],[0,0,0.1*sd],[sd,1,1]);parts.push([S2(cloth),0xf1e6c8]);
    for(const q of [[3.4,0.15],[2.35,-0.85],[1.55,-1.15],[0.75,-1.3]])parts.push([S2(tube([0.3,0.03,0.4],[q[0],0.03,q[1]],0.025,5)),wood]);
    for(let i=0;i<3;i++)parts.push([S2(tube([E[i][0],0.03,E[i][1]],[E[i+1][0],0.03,E[i+1][1]],0.035,5)),wood]);
    parts.push([tube([0.3*sd,0,0.05],[0.28*sd,-0.2,0.32],0.025,5),wood],[tr(I(0.06,1),[0.28*sd,-0.21,0.32]),skin],[tube([0.2*sd,-0.62,0.03],[0.28*sd,-0.22,0.32],0.055,6),coat],
      [tr(new THREE.BoxGeometry(0.035,0.45,0.01),[0.1*sd,-0.83,0.15]),0xf8d74e],[tr(I(0.022,1),[0.055*sd,-0.41,0.14]),0x1e0f3a]);}
  parts.push([tube([-0.45,-0.2,0.32],[0.45,-0.2,0.32],0.03,5),wood],[tr(new THREE.BoxGeometry(0.44,0.6,0.28),[0,-0.88,0]),coat],[tr(new THREE.BoxGeometry(0.14,0.22,0.03),[0,-0.7,0.145]),0xf6f2ea],
    [tr(new THREE.BoxGeometry(0.4,0.42,0.05),[0,-1.3,-0.12],[0.25,0,0]),coat],[tr(I(0.15),[0,-0.44,0.02]),skin],[tr(I(0.15),[0,-0.42,-0.03],[0,0,0],[1.02,0.95,0.95]),0x5a3a22],
    [tr(I(0.04,1),[0,-0.45,0.16]),0xe8a888],[tr(new THREE.CylinderGeometry(0.12,0.12,0.22,10),[0,-0.19,0]),0x1e1a1e],[tr(new THREE.CylinderGeometry(0.2,0.2,0.025,12),[0,-0.3,0]),0x1e1a1e],
    [tr(new THREE.CylinderGeometry(0.123,0.123,0.04,10),[0,-0.27,0]),0x9d20a3]);
  const m=new THREE.Mesh(merge(parts),lifeMat(true));m.material.side=THREE.DoubleSide;g.add(m);
  const legs=new THREE.Group(),lp=[];for(const sd of [1,-1])lp.push([tube([0.1*sd,0,0],[0.11*sd,-0.42,0.06],0.075,6),0xe9dfc6],[tube([0.11*sd,-0.42,0.06],[0.11*sd,-0.84,-0.02],0.06,6),0xf7f5ef],
    [tr(new THREE.BoxGeometry(0.11,0.08,0.24),[0.11*sd,-0.88,0.04]),0x222022]);
  legs.add(new THREE.Mesh(merge(lp),lifeMat(true)));legs.position.set(0,-1.18,0);g.add(legs);g.userData.legs=legs;g.scale.setScalar(1.5);return g;}
function flyObj(kind){let o=FLY.obj[kind];if(!o){o=FLY.obj[kind]=kind==='spatz'?spatzModel():schneiderModel();toonify(o);o.traverse(c=>{if(c.isMesh)c.castShadow=true;});scene.add(o);}o.visible=true;return o;}
function flyBubble(text,on){if(FLY.bub){scene.remove(FLY.bub);FLY.bub.material.map.dispose();FLY.bub.material.dispose();FLY.bub=null;}if(on){FLY.bub=bubbleSprite(text);scene.add(FLY.bub);}}
function sndLive(){return SND.ok&&SND.ctx&&SND.ctx.state==='running';}
function sndChirp(){if(!sndLive())return;const c=SND.ctx,t0=c.currentTime+0.02,g=c.createGain();g.gain.value=0.16;g.connect(SND.bus.amb);
  for(let i=0;i<3;i++){const o=c.createOscillator(),e=c.createGain(),st=t0+i*0.14,f=rnd(3300,3900);o.frequency.setValueAtTime(f,st);o.frequency.exponentialRampToValueAtTime(f*1.5,st+0.04);
    o.frequency.exponentialRampToValueAtTime(f*0.8,st+0.09);e.gain.setValueAtTime(0,st);e.gain.linearRampToValueAtTime(1,st+0.01);e.gain.exponentialRampToValueAtTime(0.001,st+0.1);o.connect(e);e.connect(g);o.start(st);o.stop(st+0.12);}}
function sndSplash(){if(!sndLive())return;const t0=SND.ctx.currentTime+0.01;sndBurst(t0,1.1,1600,260,0.4,0,SND.bus.amb);sndBurst(t0,0.45,420,110,0.35,0,SND.bus.amb);sndBurst(t0+0.25,0.9,3200,900,0.12,0,SND.bus.amb);}
// Schneider: segelt vor dir über der Straße her (wie im Windschatten der Kamera), biegt dann zur Donau ab und plumpst hinein –
// nur, wenn die Landestelle vor dir im Blick liegt, nicht unter einer Brücke und der Weg dorthin frei von Häusern und Hängen ist.
// Ohne passende Stelle segelt er davon („diesmal klappt's“).
function divePt(q){const R=riverDist(q.x,q.z);if(!R.s||R.s.ri!==0||R.raw>200)return null;const sg=R.s,tt=clamp(((q.x-sg.a[0])*sg.dx+(q.z-sg.a[1])*sg.dz)/sg.l2,0,1);
  let px=sg.a[0]+sg.dx*tt,pz=sg.a[1]+sg.dz*tt;const qx=q.x-px,qz=q.z-pz,lq=Math.hypot(qx,qz)||1;px+=qx/lq*R.hw*0.5;pz+=qz/lq*R.hw*0.5; // ufernah, aber im Wasser
  const RW=riverDist(px,pz);return RW.d>RIVER_HW-5||nearestRoad(px,pz,16)||nearVRoad(px,pz,22)?null:[px,RW.wy,pz];}
function diveAhead(d0){for(let ah=70;ah<=230;ah+=20){const q=roadAt(d0+ah),p=divePt(q);if(p&&Math.hypot(p[0]-q.x,p[2]-q.z)<100)return true;}return false;}
function diveAt(Q,P,w){return [Q[0]+(P[0]-Q[0])*w,Q[1]+(P[1]-Q[1])*Math.pow(w,1.6),Q[2]+(P[2]-Q[2])*w];}
function diveFree(Q,P){for(let k=1;k<=14;k++){const p=diveAt(Q,P,k/15);if(riverDist(p[0],p[2]).d>RIVER_HW&&p[1]-finalHeight(p[0],p[2])<4)return false; // über Land: Füße frei
    for(const [ox,oz] of [[0,0],[3,0],[-3,0],[0,3],[0,-3]])if(camBlocked(p[0]+ox,p[2]+oz,p[1]-3.4))return false;}return true;}
function schneiderDive(Q,d0,v){let best=null;
  for(let ah=10;ah<=200;ah+=10){const P=divePt(roadAt(d0+ah));if(!P)continue;const L2=Math.hypot(P[0]-Q[0],P[2]-Q[2]),T2=L2/16;if(L2<15||L2>110||(best&&L2>=best.L2))continue;
    const r=roadAt(d0+v*T2),fw=(P[0]-r.x)*r.tx+(P[2]-r.z)*r.tz,lat=Math.abs((P[0]-r.x)*r.tz-(P[2]-r.z)*r.tx);
    if(fw<10||Math.atan2(lat,fw)>0.6||Math.hypot(fw,lat)>140||!diveFree(Q,P))continue;best={P,T2,L2};}
  return best;}
function flyStart(kind){const v=Math.max(4,S.v);
  let side=Math.random()<0.5?-1:1;const free=sd=>{for(let k=0.2;k<=1;k+=0.2){const r=roadAt(S.dist+v*(6+4*k)+30*k),lat=0.8+sd*k*k*45;
      if(camBlocked(r.x-r.tz*lat,r.z+r.tx*lat,r.h+3.4+k*k*22-1))return false;}return true;};if(!free(side)&&free(-side))side=-side; // nicht in ein Haus abbiegen
  if(kind==='spatz')FLY.act={kind,t:0,s:S.dist-10,side,o:flyObj('spatz'),told:0};
  else{FLY.act={kind,t:0,s:S.dist+15,side,ph:1,tr:0,o:flyObj('schneider')};toast('🪶 Schau mal: der Schneider von Ulm – Albrecht Berblinger mit seinem Gleiter von 1811!');flyBubble('I kå fliaga!',true);}}
function splashFx(x,y,z){const g=new THREE.Group(),mat=()=>new THREE.MeshBasicMaterial({color:0xf2f8ff,transparent:true,opacity:0.85,depthWrite:false}),rings=[];
  for(let k=0;k<2;k++){const r=new THREE.Mesh(new THREE.RingGeometry(0.7,1.15,28),mat());r.rotation.x=-Math.PI/2;r.position.y=0.06;g.add(r);rings.push(r);}
  const col=new THREE.Mesh(new THREE.ConeGeometry(1.7,5,12,1,true),mat());col.position.y=2.5;g.add(col);
  const drops=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.3,0),mat(),22),dv=[];for(let i=0;i<22;i++){const a=rnd(0,6.28),s=rnd(2,5);dv.push([Math.cos(a)*s,rnd(6,11),Math.sin(a)*s,0,0.3,0]);}
  g.add(drops);g.position.set(x,y,z);scene.add(g);FLY.fx={g,t:0,rings,col,drops,dv};}
function stepSplash(dt){const f=FLY.fx;if(!f)return;f.t+=dt;const t=f.t;
  f.rings.forEach((r,k)=>{const u=Math.max(0,t-k*0.35);r.scale.setScalar(1+u*4.5);r.material.opacity=Math.max(0,0.85*(1-u/1.8));});
  const c=Math.min(1,t/0.25)*Math.max(0,1-(t-0.25)/0.7);f.col.scale.set(1,Math.max(0.01,c),1);f.col.position.y=2.5*c;f.col.material.opacity=0.8*c;
  const m=_wo;for(let i=0;i<f.dv.length;i++){const d=f.dv[i];d[1]-=9.8*dt;d[3]+=d[0]*dt;d[4]+=d[1]*dt;d[5]+=d[2]*dt;m.position.set(d[3],Math.max(-1,d[4]),d[5]);m.scale.setScalar(d[4]>0?Math.max(0.2,1-t/2):0.001);m.updateMatrix();f.drops.setMatrixAt(i,m.matrix);}
  f.drops.instanceMatrix.needsUpdate=true;
  if(t>2.4){scene.remove(f.g);disposeTree(f.g);FLY.fx=null;}}
function flyEnd(){const a=FLY.act;if(a&&a.o)a.o.visible=false;flyBubble('',false);FLY.act=null;}
function stepFly(dt){stepSplash(dt);const a=FLY.act;if(!a)return;
  if(dt<=0)return;a.t+=dt;const o=a.o,t=a.t,prev=o.position.clone();
  if(a.kind==='spatz'){a.s+=Math.max(7,S.v+6.5)*dt;const k=Math.max(0,(t-6)/4),cyc=t%1.15,flap=cyc<0.7,hb=flap?0.5*cyc/0.7:0.5*(1-(cyc-0.7)/0.45);
    const lat=0.8-a.side*2.4*Math.pow(Math.max(0,1-t/2.5),2)+0.5*Math.sin(t*0.8)+a.side*k*k*45,h=2.7+hb+k*k*22,r=roadAt(a.s);o.position.set(r.x-r.tz*lat,r.h+h,r.z+r.tx*lat);
    const dx=o.position.x-prev.x,dy=o.position.y-prev.y,dz=o.position.z-prev.z;if(t>dt)o.rotation.set(-Math.atan2(dy,Math.hypot(dx,dz)+1e-3)*0.6,Math.atan2(dx,dz),-a.side*0.6*Math.sin(Math.min(1,k)*Math.PI),'YXZ');
    const wa=flap?0.15+0.85*Math.sin(cyc*2*Math.PI*6):0.05,wy=flap?0:1.25;o.userData.wl.rotation.set(0,wy,wa);o.userData.wr.rotation.set(0,-wy,-wa);
    if(t>1&&a.told===0){a.told=1;toast('🐦 Der Ulmer Spatz! Den Strohhalm trägt er längs – so kam beim Münsterbau der Balken durchs Stadttor.');sndChirp();flyBubble('Tschilp!',true);
      if(sndLive())sndBurst(SND.ctx.currentTime+0.01,0.5,2600,700,0.12,0,SND.bus.amb);}
    if(a.told===1&&t>3.6){a.told=2;flyBubble('',false);sndChirp();}
    if(FLY.bub)FLY.bub.position.set(o.position.x,o.position.y+1.1,o.position.z);
    if(t>10)flyEnd();return;}
  // Schneider: 1 = über der Straße hersegeln, 2 = Sturzflug in die Donau, 3 = davonsegeln, 4 = im Wasser
  const v=Math.max(4,S.v);let w=0;
  if(a.ph===1){a.s+=Math.max(10,S.v+6)*dt;a.lat=0.8+0.8*Math.sin(t*0.6);a.h=13-2*Math.min(1,t/6)+0.4*Math.sin(t*1.7);const r=roadAt(a.s);o.position.set(r.x-r.tz*a.lat,r.h+a.h,r.z+r.tx*a.lat);
    if(t>2.5&&a.s-S.dist>40&&(a.tr-=dt)<=0){a.tr=0.3;const B=schneiderDive(o.position.toArray(),S.dist,v);if(B)Object.assign(a,{ph:2,t2:0,Q:o.position.toArray(),P:B.P,T2:B.T2});}
    if(a.ph===1&&t>12){a.ph=3;a.t3=0;toast('🪶 Diesmal klappt’s: der Schneider von Ulm segelt davon!');}}
  else if(a.ph===2){a.t2+=dt;w=Math.min(1,a.t2/a.T2);const p=diveAt(a.Q,a.P,w);o.position.set(p[0],p[1],p[2]);
    if(w>=1){a.ph=4;a.t4=0;splashFx(a.P[0],a.P[1],a.P[2]);sndSplash();flyBubble('',false);toast('💦 Platsch! Wie 1811 landet der Schneider von Ulm in der Donau.');}}
  else if(a.ph===3){a.t3+=dt;a.s+=Math.max(10,S.v+6)*dt;const k=Math.min(1,a.t3/5),lat=a.lat+a.side*k*k*60,r=roadAt(a.s);o.position.set(r.x-r.tz*lat,r.h+a.h+k*k*25,r.z+r.tx*lat);if(a.t3>5){flyEnd();return;}}
  else{a.t4+=dt;o.position.set(a.P[0],a.P[1]+0.05-Math.min(1,Math.max(0,a.t4-2)/1.5)*0.9,a.P[2]);o.rotation.x*=Math.max(0,1-dt*3);o.rotation.z*=Math.max(0,1-dt*3);if(a.t4>3.6)flyEnd();return;}
  const dx=o.position.x-prev.x,dz=o.position.z-prev.z;let hd=a.hd===undefined?o.rotation.y:a.hd;
  if(t<=dt){const r=roadAt(a.s);hd=Math.atan2(r.tx,r.tz);}else if(Math.hypot(dx,dz)>0.01){let e=Math.atan2(dx,dz)-hd;e=Math.atan2(Math.sin(e),Math.cos(e));hd+=e*Math.min(1,dt*3);}a.hd=hd;
  o.rotation.set(0.08+w*w*0.45,hd,0.12*Math.sin(t*2.1)+0.06*Math.sin(t*5.3)+w*0.2*Math.sin(t*9),'YXZ');
  o.userData.legs.rotation.set(0.25*Math.sin(t*2.4)+w*0.5*Math.sin(t*12),0,w*0.3*Math.sin(t*9));
  if(FLY.bub){FLY.bub.position.set(o.position.x,o.position.y+1.2,o.position.z);if(t>4.5)flyBubble('',false);}}

/* ================= Ulmer Überraschungen =================
   Kleine Szenen unterwegs (nur Ulm, nur mit „Belebte Umgebung“): jede höchstens einmal pro Fahrt; wie oft, stellt S.gags ein
   (selten ≈ alle 14 km, manchmal ≈ 7 km, oft ≈ 3,5 km). Szenen an der Donau suchen sich eine Stelle, die vor dir im Blick liegt,
   Szenen in der Stadt einen freien Platz am Straßenrand. Was man schon gesehen hat, steht mit Geschichte im Album (kalea_gags). */
const GAG={next:0,seen:new Set(),act:null,tryT:0,bub:null,rp:null};
const GAG_GAP={selten:14000,manchmal:7000,oft:3500};
const GAGS=[
  {id:'spatz',ico:'🐦',name:'Der Ulmer Spatz',hint:'überall in Ulm',w:1,any:1,can:()=>({}),start:()=>flyStart('spatz'),
   info:'Beim Münsterbau bekamen die Ulmer einen langen Balken nicht durchs Stadttor – bis ein Spatz zeigte, wie man einen Strohhalm längs trägt. Seitdem sitzt ein Spatz auf dem Münsterdach.'},
  {id:'schneider',ico:'🪶',name:'Der Schneider von Ulm',hint:'an der Donau',w:1,can:d=>diveAhead(d)?{}:null,start:()=>flyStart('schneider'),
   info:'Der Schneidermeister Albrecht Ludwig Berblinger baute einen Gleiter und wollte 1811 vor dem König über die Donau fliegen – er landete im Wasser. Heute gilt er als Flugpionier.'},
  {id:'einstein',ico:'🚲',name:'Albert Einstein',hint:'überall in Ulm',w:1,any:1,can:()=>({}),start:gagEinstein,
   info:'Albert Einstein wurde am 14. März 1879 in Ulm geboren. Ihm wird der Satz zugeschrieben: „Das Leben ist wie Fahrradfahren. Um die Balance zu halten, musst du in Bewegung bleiben.“'},
  {id:'goenner',ico:'🏛️',name:'Ivo Gönner',hint:'in der Stadt',w:0.8,can:d=>citySpot(d,6.2,1.2),start:gagGoenner,
   info:'Ivo Gönner war von 1992 bis 2016 Oberbürgermeister von Ulm.'},
  {id:'chor',ico:'🎶',name:'St. Georgs Chorknaben',hint:'in der Stadt',w:0.8,can:d=>citySpot(d,7.5,2.4),start:gagChor,
   info:'Die St. Georgs Chorknaben sind ein Ulmer Knabenchor (gegründet 1968) mit rund 90 Sängern.'},
  {id:'fisch',ico:'🐟',name:'Fisch Heilbronner',hint:'in der Stadt',w:0.8,can:d=>citySpot(d,7.8,1.9),start:gagFisch,
   info:'Das Fischhaus Heilbronner in der Ulmer Rebengasse: Fischladen und Fischgaststätte, bekannt für seine Fischbrötchen.'},
  {id:'nabada',ico:'🛟',name:'Nabada',hint:'an der Donau',w:1,can:d=>riverSpot(d,14),start:gagNabada,
   info:'Am Schwörmontag im Juli treiben Tausende auf Booten, Flößen und Luftmatratzen die Donau hinunter – das Nabada (schwäbisch für „hinunterbaden“).'},
  {id:'fischer',ico:'🛶',name:'Fischerstechen',hint:'an einer breiten Stelle der Donau',w:0.9,can:d=>riverSpot(d,22),start:gagFischer,
   info:'Beim Fischerstechen (etwa alle vier Jahre im Juli) stehen verkleidete Stecher auf dem Heck ihrer Zillen und versuchen, sich mit 2,80 m langen Speeren gegenseitig ins Wasser zu stoßen.'},
  {id:'schachtel',ico:'⛵',name:'Ulmer Schachtel',hint:'an der Donau',w:0.7,can:d=>riverSpot(d,14),start:gagSchachtel,
   info:'Mit Ulmer Schachteln fuhren früher Waren und Auswanderer die Donau hinab bis Wien und Budapest; am Ziel wurden die Boote meist verkauft.'},
  {id:'muenster',ico:'🔔',name:'Die Münsterglocken',hint:'nahe beim Münster',w:0.6,can:d=>{const r=roadAt(d),m=ULM.places.muenster;return Math.hypot(r.x-m[0],r.z-m[1])<1500?{}:null;},start:gagMuenster,
   info:'Das Ulmer Münster hat mit 161,53 m den höchsten Kirchturm der Welt.'},
  {id:'lichter',ico:'🕯️',name:'Lichterserenade',hint:'an der Donau, wenn die Abendsonne scheint',w:1.2,can:d=>curTod()==='abend'?riverSpot(d,12):null,start:gagLichter,
   info:'Bei der Lichterserenade in der Schwörwoche im Juli schwimmen Tausende Kerzen auf der Donau.'}];
function gagNext(f){return S.odo+Math.max(800,(GAG_GAP[S.gags]||7000)*f*rnd(0.6,1.4));}
function gagPlan(){if(FLY.act)flyEnd();if(GAG.act)gagEnd();GAG.seen=new Set();GAG.next=gagNext(0.6);}
function gagAlbum(){try{return JSON.parse(localStorage.getItem('kalea_gags')||'{}');}catch(e){return {};}}
function gagSeen(id){const a=gagAlbum();a[id]=(a[id]||0)+1;try{localStorage.setItem('kalea_gags',JSON.stringify(a));}catch(e){}renderGags();badgeCheck(false);}
// im Juli (Schwörwoche), um Einsteins Geburtstag und im Advent kommen die passenden Szenen öfter
function gagSeason(id){const d=new Date(),m=d.getMonth()+1,day=d.getDate();
  if(m===7&&['nabada','fischer','lichter','schachtel'].includes(id))return 4;if(id==='einstein'&&m===3&&Math.abs(day-14)<=3)return 5;if(id==='chor'&&m===12)return 3;return 1;}
function renderGags(){const el=$('gagList');if(!el)return;const al=gagAlbum();let n=0;
  el.innerHTML=GAGS.map(g=>{const c=al[g.id]||0;if(c)n++;return c?`<li><b>${g.ico} ${g.name}</b> <span class="cnt">${c}× gesehen</span><small>${g.info}</small></li>`:
    `<li class="no"><b>❓ Noch nicht entdeckt</b><small>Tipp: ${g.hint}</small></li>`;}).join('');
  $('gagCount').textContent=n+' von '+GAGS.length+' entdeckt';}
function gagEnd(){const a=GAG.act;if(!a)return;GAG.act=null;gagBubble('');if(a.stop)a.stop();for(const o of a.objs||[]){scene.remove(o);disposeTree(o);}}
function gagBubble(text,p,dy){if(GAG.bub&&GAG.bub.userData.t!==text){scene.remove(GAG.bub);GAG.bub.material.map.dispose();GAG.bub.material.dispose();GAG.bub=null;}
  if(!text)return;if(!GAG.bub){GAG.bub=bubbleSprite(text);GAG.bub.userData.t=text;scene.add(GAG.bub);}if(p)GAG.bub.position.set(p.x,p.y+(dy||0),p.z);}
function stepGags(dt){
  if(GAG.act){if(dt>0&&GAG.act.step(dt)===false)gagEnd();return;}
  if(FLY.act||!IS_ULM||!S.life||S.gags==='aus'||!S.riding||S.paused||S.v<2.5||dt<=0||S.odo<GAG.next)return;
  if((GAG.tryT-=dt)>0)return;GAG.tryT=0.35; // je Versuch nur eine (gewichtet gezogene) Szene prüfen – verteilt die Rechenzeit
  const al=gagAlbum(),cand=GAGS.filter(g=>!GAG.seen.has(g.id)).map(g=>[g,g.w*gagSeason(g.id)*(al[g.id]?1:2)]);
  if(!cand.length||S.odo>GAG.next+2500){GAG.next=gagNext(cand.length?0.4:99);return;} // hier passt gerade nichts: später wieder
  let r=Math.random()*cand.reduce((a,c)=>a+c[1],0),g=cand[0][0];for(const c of cand){r-=c[1];if(r<=0){g=c[0];break;}}
  if(g.any&&S.odo<GAG.next+1200&&Math.random()<0.85)return; // erst ein Stück lang Szenen bevorzugen, die einen passenden Ort brauchen
  const ctx=g.can(S.dist);if(!ctx)return;GAG.seen.add(g.id);GAG.next=gagNext(1);gagSeen(g.id);try{g.start(ctx);}catch(e){console.warn('Überraschung',g.id,e);gagEnd();}}
// ---- Orte ----
// freier Platz am Straßenrand 150–260 m vor dir, in der Stadt (Ortszone oder echte Häuser in der Nähe), lat m neben der Mitte
function housesNear(x,z,r){const k=Math.ceil(r/CAMC);for(let i=-k;i<=k;i++)for(let j=-k;j<=k;j++)if(CAMOCC.has((Math.floor(x/CAMC)+i)*100000+Math.floor(z/CAMC)+j))return true;return false;}
function spotFree(x,z){return !nearestRoad(x,z,4.6)&&!camBlocked(x,z,standH(x,z)+0.4)&&riverDist(x,z).d>RIVER_HW+5&&!nearVRoad(x,z,3)&&footFree(x,z,1);}
function citySpot(d0,lat,pad){for(let ah=150;ah<=260;ah+=12)for(const sd of [1,-1]){const r=roadAt(d0+ah),x=r.x-r.tz*lat*sd,z=r.z+r.tx*lat*sd;
    if(!(ulmZone(x,z).d>0.3||housesNear(x,z,30)))continue;let ok=slopeY(x,z)>0.93;
    for(const [ox,oz] of [[0,0],[pad,0],[-pad,0],[0,pad],[0,-pad]])if(ok&&!spotFree(x+ox,z+oz))ok=false;
    // man soll auf die Szene zufahren: von 20–70 m davor liegt sie höchstens ~30° neben der Fahrtrichtung
    for(const bk of [70,45,20]){const q=roadAt(d0+ah-bk),fw=(x-q.x)*q.tx+(z-q.z)*q.tz,lt=Math.abs((x-q.x)*q.tz-(z-q.z)*q.tx);if(ok&&(fw<5||Math.atan2(lt,fw)>0.55))ok=false;}
    if(ok)return {d:d0+ah,x,z,y:standH(x,z)};}
  return null;}
// Stelle auf der Donau vor dir (im Blick, 70–240 m), mindestens hw m halbe Breite – nur wo die Straße neben dem Fluss
// verläuft (nicht auf oder unter einer Brücke); side = Flussseite, auf der die Straße liegt (dort spielt die Szene)
function riverSpot(d0,hw){const r0=roadAt(d0);
  for(let ah=90;ah<=300;ah+=15){const q=roadAt(d0+ah),R=riverDist(q.x,q.z);if(!R.s||R.s.ri!==0||R.raw>120||R.d<RIVER_HW+8||Math.min(RIVW[0].p[R.s.i],RIVW[0].m[R.s.i])<hw)continue;
    const sg=R.s,tt=clamp(((q.x-sg.a[0])*sg.dx+(q.z-sg.a[1])*sg.dz)/sg.l2,0,1),px=sg.a[0]+sg.dx*tt,pz=sg.a[1]+sg.dz*tt;if(nearestRoad(px,pz,35)||nearVRoad(px,pz,30))continue;
    const fw=(px-r0.x)*r0.tx+(pz-r0.z)*r0.tz,lat=Math.abs((px-r0.x)*r0.tz-(pz-r0.z)*r0.tx);if(fw<70||fw>240||Math.atan2(lat,fw)>0.5)continue;
    // freie Sicht von der Straße (Augenhöhe) aufs Wasser in Ufernähe: kein Haus, kein Damm dazwischen
    const side=Math.sign((q.x-px)*-sg.tz+(q.z-pz)*sg.tx)||1,w=donauAt(donauS(px,pz),side*0.4);let vis=true;
    for(const bk of [40,0]){const e=roadAt(d0+ah-bk),ey=e.h+2.2;for(let k=1;k<12&&vis;k++){const f=k/12,x=e.x+(w.x-e.x)*f,z=e.z+(w.z-e.z)*f,y=ey+(w.y+0.6-ey)*f;
      if(riverDist(x,z).d>RIVER_HW&&finalHeight(x,z)>y-0.3||camBlocked(x,z,y))vis=false;}}
    if(!vis)continue;
    return {d:d0+ah,x:px,z:pz,s:donauS(px,pz),side};}
  return null;}
function donauPath(){if(GAG.rp)return GAG.rp;const r=ULM.river,cum=[0];for(let i=1;i<r.length;i++)cum.push(cum[i-1]+Math.hypot(r[i][0]-r[i-1][0],r[i][1]-r[i-1][1]));return GAG.rp={r,cum,W:RIVW[0]};}
function donauS(x,z){const P=donauPath(),r=P.r;let best=1e9,bs=0;
  for(let i=0;i<r.length-1;i++){const a=r[i],b=r[i+1],dx=b[0]-a[0],dz=b[1]-a[1],l2=dx*dx+dz*dz||1,t=clamp(((x-a[0])*dx+(z-a[1])*dz)/l2,0,1),d=Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t);
    if(d<best){best=d;bs=P.cum[i]+t*Math.sqrt(l2);}}return bs;}
// Punkt auf der Donau: s = Strecke flussabwärts, u = −1…1 quer (Anteil der halben Breite)
function donauAt(s,u){const P=donauPath(),r=P.r,c=P.cum,W=P.W;s=clamp(s,0,c[c.length-1]-0.01);let lo=0,hi=c.length-1;while(hi-lo>1){const m=(lo+hi)>>1;if(c[m]<=s)lo=m;else hi=m;}
  const a=r[lo],b=r[hi],f=(s-c[lo])/Math.max(0.01,c[hi]-c[lo]),tx=b[0]-a[0],tz=b[1]-a[1],l=Math.hypot(tx,tz)||1,Ws=u>0?W.p:W.m,hw=Ws[lo]+(Ws[hi]-Ws[lo])*f;
  return {x:a[0]+tx*f-tz/l*u*hw,z:a[1]+tz*f+tx/l*u*hw,y:W.y[lo]+(W.y[hi]-W.y[lo])*f,tx:tx/l,tz:tz/l,hw};}
function gagPassed(d,m){return d-S.dist<-(m||45);} // Szene liegt so weit hinter dir
function camDist(x,z){return Math.hypot(x-camera.position.x,z-camera.position.z);}
// ---- Bausteine für Figuren ----
function gMesh(parts,ds){const m=new THREE.Mesh(merge(parts),lifeMat(true));if(ds)m.material.side=THREE.DoubleSide;m.castShadow=true;return m;}
function gCat(list){let n=0;for(const g of list)n+=g.attributes.position.count;const P=new Float32Array(n*3),N=new Float32Array(n*3),C=new Float32Array(n*3);let o=0;
  for(const g of list){P.set(g.attributes.position.array,o*3);N.set(g.attributes.normal.array,o*3);C.set(g.attributes.color.array,o*3);o+=g.attributes.position.count;}
  const r=new THREE.BufferGeometry();r.setAttribute('position',new THREE.BufferAttribute(P,3));r.setAttribute('normal',new THREE.BufferAttribute(N,3));r.setAttribute('color',new THREE.BufferAttribute(C,3));r.computeBoundingSphere();return r;}
// stehende Figur (Blick +z, Füße bei y = 0, ca. 1,75 m); o.wave: rechter Arm fehlt (eigener, beweglicher Arm), o.hat: 'zyl' | 'cap'
function figParts(c,o={}){const I=(r,d=1)=>new THREE.IcosahedronGeometry(r,d),P=[],coat=c.coat,pants=c.pants||coat,skin=c.skin||0xf0c8a0,hair=c.hair||0x4a3020,shoe=c.shoe||0x2a2224;
  for(const s of [1,-1]){P.push([tube([s*0.09,0.92,0],[s*0.1,0.1,0.01],o.robe?0.11:0.07,6),pants],[tr(new THREE.BoxGeometry(0.11,0.08,0.24),[s*0.1,0.04,0.05]),shoe]);
    if(!(o.wave&&s<0))P.push([tube([s*0.23,1.47,0],[s*0.27,0.98,0.03],0.055,6),coat],[tr(I(0.05),[s*0.27,0.93,0.04]),skin]);}
  P.push([tr(new THREE.BoxGeometry(0.44,0.62,0.26),[0,1.22,0]),coat],[tube([0,1.52,0],[0,1.6,0.01],0.05,6),skin],[tr(new THREE.SphereGeometry(0.12,10,8),[0,1.69,0.01],[0,0,0],[0.92,1.06,1]),skin],
    [tr(new THREE.SphereGeometry(0.125,10,8),[0,1.73,-0.025],[0,0,0],[0.95,0.8,0.95]),hair],[tr(I(0.018),[0.045,1.7,0.12]),0x1e0f3a],[tr(I(0.018),[-0.045,1.7,0.12]),0x1e0f3a]);
  if(o.hat==='zyl')P.push([tr(new THREE.CylinderGeometry(0.11,0.11,0.2,10),[0,1.9,0]),0x1e1a1e],[tr(new THREE.CylinderGeometry(0.18,0.18,0.02,12),[0,1.8,0]),0x1e1a1e]);
  if(o.hat==='cap')P.push([tr(new THREE.CylinderGeometry(0.125,0.13,0.08,10),[0,1.8,0]),c.cap||0xffffff],[tr(new THREE.BoxGeometry(0.2,0.02,0.1),[0,1.77,0.13]),c.cap||0xffffff]);
  if(o.extra)P.push(...o.extra);return P;}
// sitzende Figur (Oberkörper ab Hüfte bei y = 0) – für Boote und Schwimmringe
function seatParts(c,y0=0,arms){const P=[[tr(new THREE.BoxGeometry(0.4,0.55,0.24),[0,y0+0.28,0]),c.coat],[tr(new THREE.SphereGeometry(0.12,10,8),[0,y0+0.72,0.01]),c.skin||0xf0c8a0],
  [tr(new THREE.SphereGeometry(0.125,10,8),[0,y0+0.76,-0.025],[0,0,0],[0.95,0.8,0.95]),c.hair||0x4a3020]];
  for(const s of [1,-1])P.push(arms==='up'?[tube([s*0.21,y0+0.5,0],[s*0.32,y0+0.95,0.05],0.05,5),c.skin||0xf0c8a0]:[tube([s*0.21,y0+0.5,0],[s*0.3,y0+0.2,0.25],0.05,5),c.skin||0xf0c8a0]);return P;}
function armPivot(coat,skin,x,y,len=0.5){const g=new THREE.Group();g.add(gMesh([[tube([0,0,0],[0,-len,0],0.055,6),coat],[tr(new THREE.IcosahedronGeometry(0.05,1),[0,-len-0.04,0]),skin||0xf0c8a0]]));g.position.set(x,y,0);return g;}
function faceTo(o,x,z){o.rotation.y=Math.atan2(x-o.position.x,z-o.position.z);}
const HAIRS=[0x4a3020,0x2a1c14,0xc9a05a,0x7a4a24,0x1a1414,0xd8b070]; // Hautfarben und Oberteile: SKINS/SHIRTS wie bei den Fußgängern
// ---- Töne ----
function sndCheer(vol){if(!sndLive()||vol<0.01)return;const t0=SND.ctx.currentTime+0.02;for(let i=0;i<5;i++)sndBurst(t0+i*0.12+Math.random()*0.2,rnd(0.8,1.4),rnd(900,1500),rnd(500,800),vol*rnd(0.5,1),rnd(-0.6,0.6),SND.bus.amb);}
function sndHorn(vol){if(!sndLive()||vol<0.01)return;const c=SND.ctx,t0=c.currentTime+0.02,g=c.createGain();g.gain.value=vol;g.connect(SND.bus.amb);
  for(const [f,d,l] of [[233,0,0.22],[311,0.28,0.22],[349,0.56,0.5]]){const o=c.createOscillator(),e=c.createGain(),fl=c.createBiquadFilter();o.type='square';o.frequency.value=f;fl.type='lowpass';fl.frequency.value=1400;
    e.gain.setValueAtTime(0,t0+d);e.gain.linearRampToValueAtTime(0.5,t0+d+0.03);e.gain.setValueAtTime(0.5,t0+d+l-0.05);e.gain.linearRampToValueAtTime(0,t0+d+l);o.connect(fl);fl.connect(e);e.connect(g);o.start(t0+d);o.stop(t0+d+l+0.05);}}
function sndBell(f,t0,vol){const c=SND.ctx,g=c.createGain();g.gain.value=vol;g.connect(SND.bus.amb);
  for(const [r,a,d] of [[0.5,0.35,7],[1,0.6,5],[1.19,0.45,4],[1.5,0.25,3],[2,0.5,3],[2.5,0.18,2],[3,0.2,1.8],[4.2,0.08,1.2]]){const o=c.createOscillator(),e=c.createGain();o.frequency.value=f*r;
    e.gain.setValueAtTime(0,t0);e.gain.linearRampToValueAtTime(a,t0+0.005);e.gain.exponentialRampToValueAtTime(0.0005,t0+d);o.connect(e);e.connect(g);o.start(t0);o.stop(t0+d+0.05);}}
// Knabenchor: drei Stimmen „aah“ (Sägezahn durch zwei Formantfilter, leichtes Vibrato), langsame Akkordfolge
function choirStart(){if(!sndLive())return null;const c=SND.ctx,out=c.createGain();out.gain.value=0;out.connect(SND.bus.amb);
  const f1=c.createBiquadFilter(),f2=c.createBiquadFilter(),mix=c.createGain();f1.type=f2.type='bandpass';f1.frequency.value=800;f1.Q.value=4;f2.frequency.value=1150;f2.Q.value=5;mix.gain.value=0.5;
  f1.connect(mix);f2.connect(mix);mix.connect(out);const lfo=c.createOscillator(),lg=c.createGain();lfo.frequency.value=5.2;lg.gain.value=4;lfo.connect(lg);lfo.start();
  const CH=[[392,494,587],[392,523,659],[440,587,740],[392,494,784]],V=[0,1,2].map(i=>{const o=c.createOscillator();o.type='sawtooth';o.frequency.value=CH[0][i];lg.connect(o.frequency);o.connect(f1);o.connect(f2);o.start();return o;});
  return {out,V,lfo,CH,k:0,t:0};}
function choirStep(C,dt,vol){if(!C)return;C.out.gain.setTargetAtTime(vol,SND.ctx.currentTime,0.3);C.t+=dt;if(C.t>1.7){C.t=0;C.k=(C.k+1)%C.CH.length;const now=SND.ctx.currentTime;C.V.forEach((o,i)=>o.frequency.setTargetAtTime(C.CH[C.k][i],now,0.05));}}
function choirStop(C){if(!C)return;C.out.gain.setTargetAtTime(0,SND.ctx.currentTime,0.2);setTimeout(()=>{for(const o of C.V)try{o.stop();}catch(e){}try{C.lfo.stop();}catch(e){}C.out.disconnect();},1500);}
function noteSprite(ch){const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d');x.font='bold 50px serif';x.textAlign='center';x.textBaseline='middle';
  x.lineWidth=6;x.strokeStyle='#fffaf0';x.strokeText(ch,32,34);x.fillStyle='#1e0f3a';x.fillText(ch,32,34);const s=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c),transparent:true,depthWrite:false}));s.scale.set(0.5,0.5,1);return s;}
// ---- Albert Einstein: fährt mit wilden weißen Haaren auf einem alten Hollandrad ein Stück neben dir ----
function einsteinModel(){const g=new THREE.Group(),I=(r,d=1)=>new THREE.IcosahedronGeometry(r,d),blk=0x1f1f22,suit=0x6e6a64,skin=0xf0c8a0,white=0xf2f2ee;
  const P=[[tube([0,0.33,-0.52],[0,0.3,0],0.02,5),blk],[tube([0,0.3,0],[0,0.9,-0.18],0.022,5),blk],[tube([0,0.9,-0.18],[0,0.33,-0.52],0.018,5),blk],[tube([0,0.3,0],[0,0.92,0.42],0.024,5),blk],
    [tube([0,0.92,0.42],[0,0.33,0.55],0.02,5),blk],[tube([0,0.92,0.42],[0,1.02,0.4],0.02,5),blk],[tube([-0.27,1.02,0.3],[0.27,1.02,0.3],0.015,5),blk],[tube([-0.27,1.02,0.3],[0,1.02,0.4],0.015,5),blk],
    [tube([0.27,1.02,0.3],[0,1.02,0.4],0.015,5),blk],[tr(new THREE.BoxGeometry(0.14,0.05,0.26),[0,0.95,-0.2]),0x6a4428],[tr(new THREE.CylinderGeometry(0.08,0.08,0.03,10),[0,0.3,0],[0,0,Math.PI/2]),0x888888],
    [tr(new THREE.BoxGeometry(0.4,0.58,0.24),[0,1.29,-0.1],[0.18,0,0]),suit],[tr(new THREE.BoxGeometry(0.1,0.22,0.02),[0,1.42,0.03],[0.18,0,0]),white],
    [tr(new THREE.SphereGeometry(0.12,10,8),[0,1.72,-0.02],[0,0,0],[0.92,1.06,1]),skin],[tr(new THREE.BoxGeometry(0.13,0.035,0.035),[0,1.665,0.1]),0xd8d8d2],[tr(I(0.03),[0,1.7,0.11]),skin],
    [tr(I(0.018),[0.045,1.735,0.1]),0x1e0f3a],[tr(I(0.018),[-0.045,1.735,0.1]),0x1e0f3a]];
  for(const [x,y,z,r] of [[-0.11,1.77,-0.07,0.08],[0.11,1.77,-0.07,0.08],[0,1.83,-0.06,0.09],[-0.08,1.81,0.02,0.06],[0.08,1.81,0.02,0.06],[0,1.76,-0.13,0.09],[-0.14,1.71,-0.03,0.06],[0.14,1.71,-0.03,0.06],[-0.06,1.86,-0.1,0.06],[0.07,1.85,-0.12,0.06]])
    P.push([tr(I(r,0),[x,y,z]),white]);
  for(const s of [1,-1])P.push([tube([s*0.2,1.5,-0.04],[s*0.26,1.04,0.3],0.05,6),suit],[tr(I(0.05),[s*0.26,1.03,0.3]),skin]);
  g.add(gMesh(P));const wheel=()=>{const w=gMesh([[tr(new THREE.TorusGeometry(0.33,0.025,6,22),[0,0,0],[0,Math.PI/2,0]),0x1a1a1a],[tr(new THREE.BoxGeometry(0.01,0.64,0.02)),0xbfbfbf],[tr(new THREE.BoxGeometry(0.01,0.02,0.64)),0xbfbfbf]]);return w;};
  const wf=wheel(),wr=wheel();wf.position.set(0,0.33,0.55);wr.position.set(0,0.33,-0.52);g.add(wf,wr);g.userData.wheels=[wf,wr];
  const legs=[];for(const s of [1,-1]){const hip=new THREE.Group(),knee=new THREE.Group();hip.position.set(s*0.1,0.98,-0.16);knee.position.set(0,-0.45,0);
    hip.add(gMesh([[tube([0,0,0],[0,-0.45,0],0.07,6),0x5c5852]]));knee.add(gMesh([[tube([0,0,0],[0,-0.44,0],0.06,6),0x5c5852],[tr(new THREE.BoxGeometry(0.1,0.07,0.22),[0,-0.47,0.05]),0x1a1414]]));
    hip.add(knee);g.add(hip);legs.push({hip,knee,s});}
  g.userData.legs=legs;return g;}
// Beine treten: zweigliedrige Kinematik von der Hüfte zum Pedal (Kurbel 17 cm um das Tretlager)
function pedalLegs(o,ph){for(const L of o.userData.legs){const a=ph+(L.s>0?0:Math.PI),fy=0.3+0.17*Math.cos(a)+0.06,fz=0.17*Math.sin(a),hy=0.98,hz=-0.16,L1=0.45,L2=0.47;
  const dy=fy-hy,dz=fz-hz,d=clamp(Math.hypot(dy,dz),0.2,L1+L2-0.01),al=Math.atan2(dz,-dy),be=Math.acos(clamp((L1*L1+d*d-L2*L2)/(2*L1*d),-1,1)),t1=al+be;
  const ky=hy-L1*Math.cos(t1),kz=hz+L1*Math.sin(t1),t2=Math.atan2(fz-kz,-(fy-ky));L.hip.rotation.x=-t1;L.knee.rotation.x=-(t2-t1);}}
function gagEinstein(){const o=einsteinModel();toonify(o);o.userData.lean=0;scene.add(o);let s=S.dist-22,v=Math.max(4,S.v)+5,ph=0,told=0;
  GAG.act={objs:[o],t:0,step(dt){const a=this;a.t+=dt;const gap=s-S.dist;
    if(a.t<20)v+=(clamp(S.v+(2.5-gap)*0.6,0,S.v+6)-v)*Math.min(1,dt*2);else v+=(Math.max(S.v,4)+3.5-v)*Math.min(1,dt*0.8);
    s+=v*dt;ph+=v/5*Math.PI*2*dt;placeRider(o,s,-0.7,v);pedalLegs(o,ph);for(const w of o.userData.wheels)w.rotation.x+=v/0.33*dt;
    if(!told&&gap>-4){told=1;gagBubble('Grüß Gott! Albert Einstein.');toast('🚲 Albert Einstein (geboren 1879 in Ulm) fährt ein Stück mit: „Das Leben ist wie Fahrradfahren. Um die Balance zu halten, musst du in Bewegung bleiben.“');}
    if(told===1&&a.t>13){told=2;gagBubble('Alles ist relativ – auch dein Tempo!');}if(told===2&&a.t>19){told=3;gagBubble('');}
    if(GAG.bub)gagBubble(GAG.bub.userData.t,o.position,2.1);
    return !(gap>160||a.t>60);}};}
// ---- Ivo Gönner: steht mit Amtskette und schwarz-weißer Ulmer Fahne am Straßenrand und winkt ----
function gagGoenner(sp){const g=new THREE.Group(),suit=0x27304a,gold=0xd4af37;
  g.add(gMesh(figParts({coat:suit,hair:0xb8b8b8},{wave:true,extra:[[tr(new THREE.BoxGeometry(0.13,0.24,0.02),[0,1.4,0.13]),0xeef4fb],[tr(new THREE.BoxGeometry(0.045,0.22,0.02),[0,1.37,0.142]),0xb02030],
    [tr(new THREE.TorusGeometry(0.17,0.016,4,18),[0,1.47,0.03],[1.25,0,0]),gold],[tr(new THREE.CylinderGeometry(0.05,0.05,0.015,12),[0,1.3,0.145],[Math.PI/2,0,0]),gold],
    [tr(new THREE.BoxGeometry(0.075,0.035,0.01),[0.045,1.705,0.125]),0x1e1a1e],[tr(new THREE.BoxGeometry(0.075,0.035,0.01),[-0.045,1.705,0.125]),0x1e1a1e],
    [tube([0.27,0.93,0.06],[0.27,2.45,0.06],0.02,5),0x8a6a42]]})));
  const flag=gMesh([[tr(new THREE.BoxGeometry(0.75,0.24,0.012),[0.38,0.12,0]),0x141414],[tr(new THREE.BoxGeometry(0.75,0.24,0.012),[0.38,-0.12,0]),0xf6f6f2]],true);flag.position.set(0.27,2.22,0.06);g.add(flag);
  const arm=armPivot(suit,0xf0c8a0,-0.23,1.47);g.add(arm);toonify(g);g.scale.setScalar(1.2);g.position.set(sp.x,sp.y,sp.z);const rb=roadAt(sp.d-30);faceTo(g,rb.x,rb.z);scene.add(g);let told=0;
  GAG.act={objs:[g],t:0,step(dt){this.t+=dt;const t=this.t,cd=camDist(sp.x,sp.z);arm.rotation.z=-2.6+0.32*Math.sin(t*7);flag.rotation.y=0.25*Math.sin(t*2.3);
    if(!told&&cd<95){told=1;toast('🏛️ Ivo Gönner, Ulmer Oberbürgermeister von 1992 bis 2016, winkt dir zu.');}
    if(cd<75)gagBubble(t%8<4?'Grüß Gott in Ulm!':'Hopp, hopp – weiter so!',g.position,3.1);else gagBubble('');
    return !(gagPassed(sp.d)||t>150);}};}
// ---- St. Georgs Chorknaben: zwei Reihen Sänger in Rot und Weiß, davor der Chorleiter; Noten steigen auf ----
function gagChor(sp){const g=new THREE.Group(),boys=[];
  for(const [row,n,z,y] of [[0,5,0,0],[1,4,-0.6,0.28]])for(let i=0;i<n;i++){const x=(i-(n-1)/2)*0.62,sc=rnd(0.66,0.76);
    boys.push(tr(merge(figParts({coat:0xb3202a,skin:pick(SKINS),hair:pick(HAIRS)},{robe:true,extra:[[tr(new THREE.BoxGeometry(0.47,0.42,0.28),[0,1.3,0]),0xf6f4ee],[tr(new THREE.BoxGeometry(0.3,0.06,0.3),[0,1.53,0]),0xf6f4ee]]})),[x,y,z],[0,0,0],[sc,sc,sc]));}
  const choir=new THREE.Mesh(gCat(boys),lifeMat(true));choir.castShadow=true;g.add(choir,gMesh([[tr(new THREE.BoxGeometry(3.2,0.28,0.8),[0,0.14,-0.6]),0x8a6a42]]));
  const cond=new THREE.Group();cond.add(gMesh(figParts({coat:0x1e1a1e,hair:0x6a6a6a},{wave:true})));const ca=armPivot(0x1e1a1e,0xf0c8a0,-0.23,1.47);
  cond.add(ca);cond.position.set(0,0,1.3);cond.rotation.y=Math.PI;g.add(cond);toonify(g);g.scale.setScalar(1.2);g.position.set(sp.x,sp.y,sp.z);const rb=roadAt(sp.d);faceTo(g,rb.x,rb.z);scene.add(g);
  const notes=[];for(let i=0;i<5;i++){const n=noteSprite(i%2?'♫':'♪');n.visible=false;g.add(n);notes.push({n,t:-i*0.7});}
  let C=null,told=0;
  GAG.act={objs:[g],t:0,stop(){choirStop(C);},step(dt){this.t+=dt;const t=this.t,cd=camDist(sp.x,sp.z);choir.position.y=0.02*Math.abs(Math.sin(t*3.2));ca.rotation.z=-2.2+0.5*Math.sin(t*4.4);ca.rotation.x=0.4*Math.cos(t*4.4);
    for(const q of notes){q.t+=dt;if(q.t>3.5)q.t=0;q.n.visible=q.t>0;if(q.t>0){q.n.position.set(Math.sin(q.t*2+q.n.id)*1.2,1.7+q.t*0.7,-0.3);q.n.material.opacity=Math.min(1,(3.5-q.t)/1.5);}}
    if(!C&&cd<160)C=choirStart();choirStep(C,dt,0.11/(1+cd/30));
    if(!told&&cd<110){told=1;toast('🎶 Die St. Georgs Chorknaben singen für dich!');}
    if(cd<70)gagBubble('♪ Halleluja ♪',g.position,3.2);else gagBubble('');
    return !(gagPassed(sp.d)||t>150);}};}
// ---- Fisch Heilbronner: Marktstand mit Fisch auf Eis, blau-weißer Markise und einem Verkäufer, der einen Fisch schwenkt ----
function fishParts(x,y,z,ry,s,col){return [[tr(new THREE.SphereGeometry(0.12,8,6),[x,y,z],[0,ry,0],[0.55*s,0.5*s,1.6*s]),col],[tr(new THREE.ConeGeometry(0.08*s,0.14*s,4),[x-Math.sin(ry)*0.24*s,y,z-Math.cos(ry)*0.24*s],[Math.PI/2,ry,0],[1,1,0.4]),col]];}
function signTex(text){const c=document.createElement('canvas');c.width=512;c.height=110;const x=c.getContext('2d');x.fillStyle='#2a5ab8';x.fillRect(0,0,512,110);x.strokeStyle='#fffaf0';x.lineWidth=8;x.strokeRect(6,6,500,98);
  x.fillStyle='#fffaf0';x.font='600 52px Fredoka,system-ui,sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText(text,256,58);const t=new THREE.CanvasTexture(c);return t;}
function gagFisch(sp){const g=new THREE.Group(),P=[[tr(new THREE.BoxGeometry(2.0,0.85,0.8),[0,0.425,0]),0xf4f4f0],[tr(new THREE.BoxGeometry(1.9,0.06,0.7),[0,0.88,0]),0xe8f4fb]];
  for(let i=0;i<6;i++)P.push(...fishParts(-0.75+i*0.3,0.95,0.05*(i%2),i%2?0.3:-0.3,1,i%3?0xb8c4cc:0xf09070));
  for(const [x,z] of [[-1,0.45],[1,0.45],[-1,-0.45],[1,-0.45]])P.push([tube([x,0,z],[x,2.15,z],0.03,5),0xd8d8d8]);
  for(let i=0;i<6;i++)P.push([tr(new THREE.BoxGeometry(0.37,0.04,1.25),[-0.925+i*0.37,2.18,0.05],[-0.18,0,0]),i%2?0xf6f6f2:0x2a5ab8]);
  g.add(gMesh(P));const sign=new THREE.Mesh(new THREE.PlaneGeometry(1.8,0.39),new THREE.MeshBasicMaterial({map:signTex('Fisch Heilbronner')}));sign.position.set(0,0.5,0.41);g.add(sign);
  const man=new THREE.Group();man.add(gMesh(figParts({coat:0x2e7dd7,pants:0x2a3350,hair:0x5a3a22,cap:0xffffff},{wave:true,hat:'cap',extra:[[tr(new THREE.BoxGeometry(0.42,0.78,0.02),[0,1.02,0.14]),0xffffff]]})));
  const arm=armPivot(0x2e7dd7,0xf0c8a0,-0.23,1.47),big=gMesh(fishParts(0,0,0,0,2.2,0xb8c4cc));big.rotation.x=Math.PI/2;big.position.set(0,-0.62,0);arm.add(big);man.add(arm);man.position.set(0.3,0,-0.75);g.add(man);
  toonify(g);g.scale.setScalar(1.15);g.position.set(sp.x,sp.y,sp.z);const rb=roadAt(sp.d);faceTo(g,rb.x,rb.z);scene.add(g);let told=0;
  GAG.act={objs:[g],t:0,step(dt){this.t+=dt;const t=this.t,cd=camDist(sp.x,sp.z);arm.rotation.z=-2.5+0.35*Math.sin(t*5);big.rotation.z=0.4*Math.sin(t*11);
    if(!told&&cd<100){told=1;toast('🐟 Fisch Heilbronner ruft: „Frische Fischbrötle!“');}
    if(cd<75)gagBubble(t%7<4?'Frische Fischbrötle!':'Heut ganz frisch aus dr Donau!',g.position,3.2);else gagBubble('');
    return !(gagPassed(sp.d)||t>150);}};}
// ---- Donau-Szenen: Dinge treiben auf dem Wasser (Lage über s flussabwärts und u quer) ----
function floatAt(f,dt){f.s+=f.v*dt;const p=donauAt(f.s,f.u);f.m.position.set(p.x,p.y+0.04+Math.sin(performance.now()/700+f.b)*0.05,p.z);f.m.rotation.y=Math.atan2(p.tx,p.tz)+(f.spin||0);return p;}
function nabadaFloat(){const k=Math.random(),P=[],c=()=>({coat:pick(SHIRTS),skin:pick(SKINS),hair:pick(HAIRS)});
  if(k<0.45){P.push([tr(new THREE.TorusGeometry(0.55,0.2,8,16),[0,0.1,0],[Math.PI/2,0,0]),pick([0xff5f8f,0xf8d74e,0x3e8fe0,0xff8f3a,0x2bb673])],...seatParts(c(),0,Math.random()<0.5?'up':0));}
  else if(k<0.7){P.push([tr(new THREE.BoxGeometry(0.75,0.16,1.9),[0,0.08,0]),pick([0x3e8fe0,0xff5f8f,0xf8d74e,0x9d20a3])],[tr(new THREE.BoxGeometry(0.4,0.22,0.6),[0,0.27,-0.1]),pick(SHIRTS)],[tr(new THREE.SphereGeometry(0.12,10,8),[0,0.3,0.42]),pick(SKINS)]);}
  else if(k<0.9){P.push([tr(new THREE.BoxGeometry(2.2,0.32,3.0),[0,0.16,0]),0xb08a5a],[tube([0.8,0.3,-1.1],[0.8,2.6,-1.1],0.03,5),0x8a6a42],[tr(new THREE.BoxGeometry(0.02,0.5,0.8),[0.8,2.3,-0.7]),pick([0xeb567b,0xf8d74e,0x141414])]);
    for(const [x,z] of [[-0.5,0.6],[0.4,0.7],[-0.4,-0.6]])P.push(...seatParts(c(),0.32,Math.random()<0.5?'up':0).map(([g,h])=>[tr(g,[x,0,z]),h]));}
  else P.push([tr(new THREE.SphereGeometry(0.8,12,10),[0,0.45,0],[0,0,0],[1,0.75,1.25]),0xf8d74e],[tr(new THREE.SphereGeometry(0.45,10,8),[0,1.25,0.75]),0xf8d74e],[tr(new THREE.ConeGeometry(0.18,0.4,6),[0,1.15,1.25],[Math.PI/2,0,0]),0xff8f3a],
    [tr(new THREE.IcosahedronGeometry(0.06,1),[0.18,1.38,1.1]),0x1e0f3a],[tr(new THREE.IcosahedronGeometry(0.06,1),[-0.18,1.38,1.1]),0x1e0f3a],...seatParts(c(),0.9,'up').map(([g,h])=>[tr(g,[0,0,-0.35]),h]));
  return gMesh(P);}
function gagNabada(sp){const n=S.quality==='low'?9:14,fl=[],objs=[];
  for(let i=0;i<n;i++){const m=nabadaFloat();toonify(m);scene.add(m);objs.push(m);m.scale.setScalar(1.6);fl.push({m,s:sp.s-90+i*130/n+rnd(-4,4),u:sp.side*rnd(0.08,0.7),v:rnd(0.8,1.3),b:rnd(0,6),spin:rnd(-0.6,0.6)});}
  toast('🛟 Nabada! Wie am Schwörmontag treiben die Ulmer auf allem, was schwimmt, die Donau hinunter.');sndHorn(0.06);let cheer=2;
  GAG.act={objs,t:0,step(dt){this.t+=dt;let near=1e9,np=null;for(const f of fl){const p=floatAt(f,dt);const d=camDist(p.x,p.z);if(d<near){near=d;np=f.m.position;}}
    if((cheer-=dt)<0){cheer=rnd(3,6);sndCheer(0.12/(1+near/40));if(Math.random()<0.3)sndHorn(0.05/(1+near/60));}
    if(near<130)gagBubble('Nabada!',np,2.2);else gagBubble('');
    return !(gagPassed(sp.d,140)||this.t>100);}};}
// ---- Fischerstechen: zwei Zillen rudern aufeinander zu, die Stecher stoßen – einer fällt ins Wasser ----
function zilleModel(team){const g=new THREE.Group(),P=[[tr(new THREE.BoxGeometry(1.3,0.45,8),[0,0.2,0]),0x5a3a22],[tr(new THREE.ConeGeometry(0.65,1.6,4),[0,0.2,4.7],[Math.PI/2,Math.PI/4,0],[1,1,0.35]),0x5a3a22],
  [tr(new THREE.BoxGeometry(1.32,0.08,8.02),[0,0.4,0]),team.a],[tr(new THREE.BoxGeometry(1.0,0.9,1.0),[0,0.85,-3.3]),0x7a5a3a]];
  for(let i=0;i<4;i++)P.push(...seatParts({coat:team.a,skin:pick(SKINS),hair:pick(HAIRS)},0.35).map(([gg,h])=>[tr(gg,[0,0,2.2-i*1.25],[0,Math.PI,0]),h]));
  g.add(gMesh(P));const oars=gMesh([0,1,2,3].flatMap(i=>[[tube([-1.6,0.35,2.2-i*1.25],[1.6,0.35,2.2-i*1.25],0.03,4),0xc8a878]]));g.add(oars);
  const st=new THREE.Group();st.add(gMesh(figParts({coat:team.a,pants:team.b,hair:pick(HAIRS)},{extra:[[tube([0.2,1.1,0.3],[0.2,1.3,3.1],0.035,5),0xc8a878],[tr(new THREE.SphereGeometry(0.16,8,6),[0.2,1.32,3.15]),team.b]]})));
  st.position.set(0,1.3,-3.3);st.rotation.y=Math.PI;g.add(st);g.userData={oars,st};return g;} // Stecher auf dem Heck, Blick nach hinten
function gagFischer(sp){const vb=2.2,Tm=clamp((sp.d-S.dist-80)/Math.max(4,S.v),5,18),A={a:0x2a5ab8,b:0xffffff},B={a:0xc0392b,b:0xf8d74e};
  const ba=zilleModel(A),bb=zilleModel(B);toonify(ba);toonify(bb);ba.scale.setScalar(1.4);bb.scale.setScalar(1.4);scene.add(ba,bb);
  const u0=sp.side*0.3,fa={m:ba,s:sp.s-vb*Tm,u:u0-0.045,v:vb,b:0,spin:Math.PI},fb={m:bb,s:sp.s+vb*Tm,u:u0+0.045,v:-vb,b:1,spin:0};let fell=0; // Heck voraus
  toast('🛶 Fischerstechen! Zwei Stecher stehen mit langen Speeren auf ihren Zillen …');
  GAG.act={objs:[ba,bb],t:0,step(dt){this.t+=dt;const t=this.t;floatAt(fa,dt);floatAt(fb,dt);for(const b of [ba,bb])b.userData.oars.rotation.x=0.35*Math.sin(t*2.6);
    const st=bb.userData.st;
    if(t>=Tm&&!fell){fell=1;this.tf=t;sndCheer(0.14);}
    if(fell===1){const u=Math.min(1,(t-this.tf)/0.9);st.rotation.z=u*1.4;st.position.set(u*1.4,1.3+Math.sin(u*Math.PI)*0.5-u*1.6,-3.3);
      if(u>=1){fell=2;bb.updateMatrixWorld(true);const w=st.getWorldPosition(new THREE.Vector3());splashFx(w.x,donauAt(fb.s,fb.u).y,w.z);sndSplash();st.visible=false;
        const swim=gMesh([[tr(new THREE.SphereGeometry(0.13,10,8),[0,0.1,0]),0xf0c8a0],[tr(new THREE.SphereGeometry(0.135,10,8),[0,0.14,-0.02],[0,0,0],[1,0.7,1]),0x4a3020]]);toonify(swim);scene.add(swim);this.objs.push(swim);
        this.sw={m:swim,s:fb.s,u:fb.u+0.08,v:0.6,b:2};toast('💦 Platsch! Der Stecher im roten Boot liegt in der Donau – die Blauen gewinnen.');}}
    if(this.sw)floatAt(this.sw,dt);
    const cd=camDist(sp.x,sp.z);if(cd<150&&!fell)gagBubble('Auf geht’s!',ba.position,3.6);else if(fell===2&&cd<150&&t-this.tf<4)gagBubble('Hoppla!',this.sw.m.position,1.2);else gagBubble('');
    return !(gagPassed(sp.d,120)||t>Tm+40);}};}
// ---- Ulmer Schachtel: altes Holzboot mit Hütte, Steuerruder und Auswanderern treibt flussabwärts ----
function gagSchachtel(sp){const g=new THREE.Group(),P=[[tr(new THREE.BoxGeometry(3.2,0.7,13),[0,0.3,0]),0xb08a5a],[tr(new THREE.BoxGeometry(3.24,0.1,13.04),[0,0.66,0]),0x7a5a3a],
  [tr(new THREE.BoxGeometry(2.6,1.6,4),[0,1.45,-1.5]),0x8a6a42],[tr(new THREE.ConeGeometry(2.1,1.0,4),[0,2.75,-1.5],[0,Math.PI/4,0],[1,1,1.45]),0x9a4a2a],
  [tube([0,0.9,-6.3],[0,1.4,-10],0.07,5),0x6a4a2a],[tube([0,0.7,5],[0,4.2,5],0.05,5),0x6a4a2a],[tr(new THREE.BoxGeometry(0.02,0.35,0.9),[0,3.98,5.45]),0x141414],[tr(new THREE.BoxGeometry(0.02,0.35,0.9),[0,3.63,5.45]),0xf6f6f2]];
  for(const [x,z] of [[-0.8,2.2],[0.7,1.6],[-0.5,3.6],[0.9,3.4],[0,-5.2]]){const ry=rnd(-1,1);P.push(...figParts({coat:pick([0x5a3a22,0x2a3350,0x7a2a2a,0x3a5a3a]),pants:0x3a3330,hair:pick(HAIRS),skin:pick(SKINS)},{extra:[[tr(new THREE.BoxGeometry(0.3,0.25,0.25),[0.25,0.95,0.1]),0xc8b490]]}).map(([gg,h])=>[tr(gg,[x,0.7,z],[0,ry,0]),h]));}
  g.add(gMesh(P));toonify(g);g.scale.setScalar(1.4);scene.add(g);const f={m:g,s:sp.s-50,u:sp.side*0.35,v:1.4,b:0};
  toast('⛵ Eine Ulmer Schachtel treibt vorbei – mit solchen Booten fuhren früher Waren und Auswanderer die Donau hinab bis Wien und Budapest.');
  GAG.act={objs:[g],t:0,step(dt){this.t+=dt;floatAt(f,dt);const cd=camDist(g.position.x,g.position.z);if(cd<120)gagBubble('Auf nach Wien!',g.position,5);else gagBubble('');return !(gagPassed(sp.d,140)||this.t>100);}};}
// ---- Münsterglocken: nur zu hören ----
function gagMuenster(){toast('🔔 Das Ulmer Münster läutet – mit 161,53 m hat es den höchsten Kirchturm der Welt.');
  if(sndLive()){const t0=SND.ctx.currentTime+0.05,F=[196,220,262];for(let i=0;i<16;i++)sndBell(F[i%3]*(i%5===4?0.75:1),t0+i*0.75+Math.random()*0.05,0.12);}
  GAG.act={objs:[],t:0,step(dt){this.t+=dt;return this.t<16;}};}
// ---- Lichterserenade (nur bei Abendsonne): Hunderte Kerzen treiben auf der Donau, mit warmem Leuchtschein ----
function glowTex(){const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),g=x.createRadialGradient(32,32,0,32,32,32);
  g.addColorStop(0,'rgba(255,250,220,1)');g.addColorStop(0.25,'rgba(255,210,110,0.9)');g.addColorStop(1,'rgba(255,170,60,0)');x.fillStyle=g;x.fillRect(0,0,64,64);return new THREE.CanvasTexture(c);}
function gagLichter(sp){const n=S.quality==='low'?160:280,P=new Float32Array(n*3),geo=new THREE.BufferGeometry(),L=[];geo.setAttribute('position',new THREE.BufferAttribute(P,3));
  const m=new THREE.Points(geo,new THREE.PointsMaterial({size:2.4,map:glowTex(),color:0xffd27a,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:false}));
  for(let i=0;i<n;i++)L.push({s:sp.s-150+rnd(0,300),u:sp.side*rnd(-0.2,0.85),v:rnd(0.3,0.6),f:rnd(0,6)});m.frustumCulled=false;scene.add(m);
  toast('🕯️ Lichterserenade: Hunderte Kerzen schwimmen auf der Donau.');
  GAG.act={objs:[m],t:0,step(dt){this.t+=dt;const tt=this.t;for(let i=0;i<n;i++){const c=L[i];c.s+=c.v*dt;const p=donauAt(c.s,c.u);P[i*3]=p.x;P[i*3+1]=p.y+0.25+0.05*Math.sin(tt*6+c.f);P[i*3+2]=p.z;}
    geo.attributes.position.needsUpdate=true;m.material.size=2.3+0.25*Math.sin(tt*5);return !(gagPassed(sp.d,160)||tt>120);}};}

gagPlan();
/* ================= Abzeichen =================
   Erfolge zum Sammeln (kalea_badges = {got:{id:Zeitpunkt},wo:Anzahl fertiger Workouts}). Gesamtwerte kommen aus „Meine Fahrten“
   plus der laufenden Fahrt, BADGE.r zählt je Fahrt Wetter, Windschatten usw. mit. Testmodus zählt nicht (Überraschungen schon).
   ok = Bedingung, goal/v = Ziel mit Fortschritt, ev = wird nur bei einem Ereignis vergeben (award). */
const BADGES=[
  {id:'first',i:'🚲',n:'Losgerollt',d:'Die erste Fahrt mit mindestens 5 km',ok:c=>c.maxRideKm>=5},
  {id:'km100',i:'💯',n:'Hunderter',d:'100 km insgesamt',goal:100,v:c=>c.km},
  {id:'km500',i:'🛣️',n:'Fünfhunderter',d:'500 km insgesamt',goal:500,v:c=>c.km},
  {id:'km1000',i:'🌍',n:'Tausender',d:'1000 km insgesamt',goal:1000,v:c=>c.km},
  {id:'muenster',i:'⛪',n:'Münsterhoch',d:'162 hm in einer Fahrt – so hoch wie der Münsterturm',ok:c=>c.maxRideHm>=162},
  {id:'everest',i:'🏔️',n:'Everest gesammelt',d:'8849 Höhenmeter insgesamt',goal:8849,v:c=>c.hm},
  {id:'hour',i:'⏱️',n:'Stundenfahrer',d:'Eine Fahrt über 1 Stunde',ok:c=>c.maxRideT>=3600},
  {id:'twoh',i:'🥨',n:'Langer Kanten',d:'Eine Fahrt über 2 Stunden',ok:c=>c.maxRideT>=7200},
  {id:'lap',i:'🏁',n:'Runde geschafft',d:'Eine Runde einmal komplett gefahren',ok:c=>c.laps.size>0},
  {id:'ulm',i:'🗺️',n:'Ulm-Kenner',d:'Jede Ulmer Runde einmal komplett gefahren',goal:()=>ULM_DATA.routes.length,v:c=>c.ulmLaps},
  {id:'kalea',i:'🌋',n:'Insel-Kenner',d:'Jede Runde auf Kalea einmal komplett gefahren',goal:()=>KALEA_ROUTES.length,v:c=>c.kaleaLaps},
  {id:'kom',i:'⛰️',n:'Bergfest',d:'Die erste Bergwertung komplett gefahren',ok:c=>c.koms>0},
  {id:'kom10',i:'🐐',n:'Bergziege',d:'10 verschiedene Bergwertungen gefahren',goal:10,v:c=>c.koms},
  {id:'pb',i:'👻',n:'Schneller als der Geist',d:'Eine eigene Bestzeit am Berg oder in der Runde verbessert',ev:1},
  {id:'sprint',i:'⚡',n:'Sprinter',d:'5 Sekunden lang über 10 W/kg',ev:1},
  {id:'osprint',i:'🏁',n:'Ortsschild-Sieger',d:'Im Rennen einen Ortsschild-Sprint gewonnen',ev:1},{id:'kreisel',i:'🔄',n:'Kreiselprofi',d:'Im belgischen Kreisel 10 Führungen gefahren',ev:1},
  {id:'jagd',i:'🎯',n:'Ausreißer gestellt',d:'Die Ausreißer selbst eingeholt',ev:1},
  {id:'ftp',i:'💪',n:'Stärker geworden',d:'Deine FTP ist gestiegen',ev:1},
  {id:'workout',i:'🏋️',n:'Durchgezogen',d:'Ein Workout bis zum Ende gefahren',ok:c=>c.wo>0},
  {id:'wo10',i:'📈',n:'Fleißig',d:'10 Workouts bis zum Ende gefahren',goal:10,v:c=>c.wo},
  {id:'streak',i:'📅',n:'Dranbleiber',d:'4 Wochen hintereinander jede Woche gefahren',goal:4,v:c=>c.streak},
  {id:'draft',i:'🌬️',n:'Windschattenfuchs',d:'10 Minuten einer Fahrt im Windschatten',ok:c=>c.r.draftT>=600},
  {id:'feel',i:'🙈',n:'Nach Gefühl',d:'20 Minuten ohne Wattanzeige gefahren',ok:c=>c.r.nopowT>=1200},
  {id:'group',i:'👥',n:'Gemeinsam stark',d:'10 Minuten online mit Freunden gefahren',ok:c=>c.r.groupT>=600},
  {id:'rain',i:'☔',n:'Regenfahrer',d:'10 km im Regen – und trotzdem trocken',ok:c=>c.r.rainKm>=10},
  {id:'snow',i:'❄️',n:'Wintertraining',d:'5 km im Schneegestöber',ok:c=>c.r.snowKm>=5},
  {id:'eve',i:'🌇',n:'Abendrunde',d:'10 km in der Abendsonne',ok:c=>c.r.eveKm>=10},
  {id:'early',i:'🐓',n:'Frühaufsteher',d:'10 km vor 7 Uhr morgens',ok:c=>c.r.earlyKm>=10},
  {id:'owl',i:'🦉',n:'Nachteule',d:'10 km nach 21 Uhr',ok:c=>c.r.owlKm>=10},
  {id:'gag1',i:'🎭',n:'Ulmer Original',d:'Die erste Ulmer Überraschung erlebt',ok:c=>c.gags>0},
  {id:'gagall',i:'🐦',n:'Spatzenschlau',d:'Alle Ulmer Überraschungen erlebt',goal:()=>GAGS.length,v:c=>c.gags}];
const BADGE={st:null,base:null,r:null,q:[],showT:0,p5:[],acc:0,chk:0};
function badgeStore(){if(!BADGE.st){try{BADGE.st=JSON.parse(localStorage.getItem('kalea_badges')||'null');}catch(e){}BADGE.fresh=!BADGE.st;if(!BADGE.st)BADGE.st={got:{},wo:0};}return BADGE.st;}
function badgeSave(){try{localStorage.setItem('kalea_badges',JSON.stringify(badgeStore()));}catch(e){}}
function badgeGoal(b){return typeof b.goal==='function'?b.goal():b.goal;}
function badgeRide(){return {rainKm:0,snowKm:0,eveKm:0,earlyKm:0,owlKm:0,draftT:0,nopowT:0,groupT:0,got:[]};}
function weekNo(t){return Math.floor(((t-new Date(t).getTimezoneOffset()*60000)/86400000+3)/7);} // Wochen ab Montag (1.1.1970 war ein Donnerstag)
// Gesamtwerte der gespeicherten Fahrten (ohne Testmodus und ohne die laufende Fahrt)
function badgeBase(){let km=0,hm=0,mk=0,mt=0,mh=0;const wk=new Set();
  for(const e of rideHistory()){if(e.sim||e.id===REC.start)continue;const k=(e.dist||0)/1000;km+=k;hm+=e.gain||0;mk=Math.max(mk,k);mt=Math.max(mt,e.time||0);mh=Math.max(mh,e.gain||0);if((e.time||0)>=600)wk.add(weekNo(e.date));}
  return BADGE.base={km,hm,mk,mt,mh,wk};}
function streakOf(wk){let best=0,run=0,prev=null;for(const w of [...wk].sort((x,y)=>x-y)){run=prev!==null&&w===prev+1?run+1:1;best=Math.max(best,run);prev=w;}return best;}
function badgeCtx(){const B=BADGE.base||badgeBase(),live=S.started&&!S.sim&&!REC.ended,rk=live?S.odo/1000:0,wk=new Set(B.wk);if(live&&S.elapsed>=600)wk.add(weekNo(Date.now()));
  const laps=new Set(),ls=lapStore();for(const k in ls)if((ls[k].hist||[]).some(h=>!h.sim))laps.add(k.replace(/_r$/,''));
  let koms=0;const ks=komStore();for(const k in ks)if((ks[k].hist||[]).some(h=>!h.sim))koms++;
  const ga=gagAlbum();
  return {km:B.km+rk,hm:B.hm+(live?S.climb:0),maxRideKm:Math.max(B.mk,rk),maxRideT:Math.max(B.mt,live?S.elapsed:0),maxRideHm:Math.max(B.mh,live?S.climb:0),streak:streakOf(wk),
    laps,ulmLaps:ULM_DATA.routes.filter(r=>laps.has('ulm_'+r.id)).length,kaleaLaps:KALEA_ROUTES.filter(r=>laps.has('kalea_'+r.id)).length,
    koms,wo:badgeStore().wo||0,gags:GAGS.filter(g=>ga[g.id]).length,r:BADGE.r||badgeRide()};}
function badgeCheck(quiet){const st=badgeStore(),c=badgeCtx();let n=0;
  for(const b of BADGES){if(st.got[b.id]||b.ev)continue;const g=badgeGoal(b);if(b.ok?b.ok(c):b.v(c)>=g){award(b.id,quiet);n++;}}return n;}
function award(id,quiet){const st=badgeStore();if(st.got[id])return;st.got[id]=Date.now();badgeSave();
  if(!quiet){BADGE.q.push(id);if(BADGE.r)BADGE.r.got.push(id);}renderBadges();}
// je Fahrt mitzählen; alle 5 s prüfen
function stepBadges(dt){if(!S.started||REC.ended)return;const r=BADGE.r||(BADGE.r=badgeRide());
  if(!S.sim&&S.v>0.5){const km=S.v*NET.rf*dt/1000,rain=+curWx().rain>0.5,h=new Date().getHours();
    if(rain&&RAIN.snow)r.snowKm+=km;else if(rain)r.rainKm+=km;if(curTod()==='abend')r.eveKm+=km;
    if(h>=5&&h<7)r.earlyKm+=km;if(h>=21||h<4)r.owlKm+=km;
    if(draftFactor(S.dist,player)<0.9)r.draftT+=dt;if(S.hidePow)r.nopowT+=dt;
    if(NET.state==='on'&&[...NET.peers.values()].some(p=>p.obj))r.groupT+=dt;}
  BADGE.acc+=dt;if(BADGE.acc>=1){BADGE.acc-=1;
    if(!S.sim){const P=BADGE.p5;P.push(T.pedaling?S.power:0);if(P.length>5)P.shift();if(P.length===5&&P.reduce((a,b)=>a+b,0)/5>=10*S.mass)award('sprint');}
    if(++BADGE.chk>=5){BADGE.chk=0;badgeCheck(false);}}}
// neues Abzeichen kurz einblenden (nacheinander, nicht gleichzeitig mit dem Bergwertungs-Banner)
function badgePop(now){const el=$('badgePop');if(BADGE.showT&&now-BADGE.showT<5000)return;
  if(BADGE.showT){el.classList.add('hidden');BADGE.showT=0;}
  if(!BADGE.q.length||KOM.shownT)return;const id=BADGE.q.shift(),b=BADGES.find(x=>x.id===id);if(!b)return;
  el.innerHTML=`<i>${b.i}</i><div><small>🏅 Neues Abzeichen</small><b>${b.n}</b><span>${b.d}</span></div>`;
  el.classList.remove('hidden');el.classList.remove('pop');void el.offsetWidth;el.classList.add('pop');BADGE.showT=now;}
function badgeNum(v){return Math.floor(v).toLocaleString('de-DE');}
function renderBadges(){const el=$('badgeList');if(!el)return;const st=badgeStore(),c=badgeCtx();let n=0;
  el.innerHTML=BADGES.map(b=>{const t=st.got[b.id];if(t)n++;const g=badgeGoal(b),v=!t&&b.v?Math.min(g,b.v(c)):null;
    return `<div class="bdg ${t?'on':''}" title="${b.d}"><i>${b.i}</i><b>${b.n}</b><small>${t?'✔ '+new Date(t).toLocaleDateString('de-DE'):b.d}</small>`+
      (v!==null?`<span class="bp"><em style="width:${Math.round(v/g*100)}%"></em></span><small>${badgeNum(v)} / ${badgeNum(g)}</small>`:'')+'</div>';}).join('');
  $('badgeCount').textContent=`${n} von ${BADGES.length} Abzeichen gesammelt`;}

/* ================= Welt/Route wechseln ohne Neuladen (Bluetooth-Geräte bleiben verbunden) ================= */
let REBUILD=false,SCENE_BASE=null;
function disposeTree(o){o.traverse(c=>{if(c.geometry)c.geometry.dispose();if(c.isInstancedMesh&&c.dispose)c.dispose();
  for(const m of c.material?(Array.isArray(c.material)?c.material:[c.material]):[]){
    for(const k in m){const v=m[k];if(v&&v.isTexture)v.dispose();}
    if(m.uniforms)for(const k in m.uniforms){const v=m.uniforms[k]&&m.uniforms[k].value;if(v&&v.isTexture)v.dispose();}m.dispose();}});}
// alles, was beim Bauen einer Welt angelegt wird, wieder zurücksetzen (Lichter und Kamera bleiben)
function clearWorld(){
  for(const o of scene.children.slice()){if(SCENE_BASE.has(o))continue;scene.remove(o);disposeTree(o);}
  HASH.clear();LAPCLIMB=0;MAXH=0;KOM_I=0;RVMAX=null;CLIMBS=[];START_AT=0;GHOST.ride=null;GHOST.obj=null;GHOST.gap=null;FLY.obj={};FLY.act=null;FLY.fx=null;FLY.bub=null;if(GAG.act&&GAG.act.stop)GAG.act.stop();GAG.act=null;GAG.bub=null;GAG.rp=null;
  BOTS=[];SPRINT_PTS=[];GRP.mode=null;smoke=[];boats=[];clouds=[];lavaMat=lavaLight=sky=water=player=null;WB.mesh=null;
  CULLS.length=0;GRASS_CHUNKS.length=0;TERR=null;heightTex=null;FACATLAS=null;
  RIV=null;RIVW=null;RIVG=null;LAKES=[];LAKEG=null;CAMOCC.clear();VR=[];VRHASH=new Map();RNAME=null;LANDMARK_FOOT=[];MAPBLD.length=0;OCC.clear();MAPPOLY.length=0;
  LABELS=[];FANS=[];BALLOONS=[];BIRDS=[];MAP.labels=[];MAP.bg=null;
  OSM.data=null;OSM.built=0;OSM.embedded=false;
  ONC.list=[];LAND.rotors=[];HALO=null;HALO_PTS.length=0;MIST.layers=[];Object.assign(LIFE,{walk:[],wm:null,ducks:[],duckMs:[],dolph:[],rboats:[],statics:[]});
  for(const p of NET.peers.values())p.obj=null;}
async function buildWorld(){
  seasonCalc();buildRoute();if(IS_ULM){ULM=ULM_DATA;await osmLoadCached();riverFit();}buildSmoothGrade();buildSky();buildTerrain();buildWater();buildRoad();if(IS_ULM){buildLandmarks();buildRoadside();buildLandscape();buildVegetation();}else{buildVegetation();buildLandmarks();buildRoadside();}initRiders();decorate();toonify(scene);ghostLook();RAIN.obj=null;buildMapBg();applyWeather();
  $('title').innerHTML=IS_ULM?'Kalea Ride <span>Ulm</span>':'Kalea Ride <span>Vulkaninsel</span>';}
// Fahrt auf null stellen (neue Fahrt, Welt- oder Routenwechsel)
function resetRide(){
  if(W.active)stopWorkout();
  Object.assign(S,{dist:0,odo:0,v:0,elapsed:0,climb:0,lastH:null,legPhase:0,wheel:0,started:false,riding:false,paused:false});
  Object.assign(REC,{s:[],acc:0,start:Date.now(),koms:[],laps:[],ended:false});GHOST.t0=null;BADGE.r=badgeRide();BADGE.base=null;BADGE.p5.length=0;gagPlan();wxRandomize(); // neue Fahrt: neues Zufallswetter
  KOM.act=null;KOM.shownT=0;LAP.act=null;$('komBanner').classList.add('hidden');$('komBox').classList.add('hidden');
  S.plat=S.platT=0.8;placeBotsStart();
  $('hud').classList.add('hidden');$('statsView').classList.add('hidden');$('simBox').classList.add('hidden');
  $('bStart').textContent='Losfahren';$('bStart').onclick=()=>startRide(false);$('bSim').classList.remove('hidden');$('bStats').classList.add('hidden');$('bEnd').classList.add('hidden');}
function newRide(){FTPNEW=null;resetRide();openMenu();}
async function rebuildWorld(world,route,msg){
  if(REBUILD)return;REBUILD=true;
  try{localStorage.setItem('kalea_world',world);if(route)localStorage.setItem('kalea_route_'+world,route);}catch(e){}
  $('loading').textContent=msg||'Welt wird gebaut …';$('loading').classList.remove('hidden');
  await new Promise(r=>setTimeout(r,60));
  // angefangene Fahrt nicht verlieren: in „Frühere Fahrten“ übernehmen
  if(!REC.ended&&REC.s.length>=60){const sum=rideSummary();if(sum)saveRideHistory(sum);}
  resetRide();
  WORLD=world;IS_ULM=world==='ulm';ROUTE_ID=route||(()=>{try{return localStorage.getItem('kalea_route_'+world)||'';}catch(e){return '';}})();
  try{clearWorld();await buildWorld();}
  catch(e){console.error(e);$('loading').textContent='Fehler beim Bauen der Welt – Seite wird neu geladen …';setTimeout(()=>location.reload(),1500);return;}
  applyBotVis();
  buildRouteMenu();wireOsm();$('komTable').innerHTML=komTable();updateNetUi();
  if($('mapDet').open)requestAnimationFrame(()=>drawMap($('bigMap'),{mode:'route',big:true}));
  REBUILD=false;PERF.t0=0;PERF.frames=0;
  $('loading').classList.add('hidden');openMenu();
  const on=[T.dev&&'Trainer',Z.pads.some(p=>p.connected)&&'Click',HR.dev&&'Pulsgurt',CS.dev&&'Trittfrequenz'].filter(Boolean);
  if(on.length)toast('🔗 Weiter verbunden: '+on.join(', '));}

// Geräte-Fenster beim Start: derselbe Geräte-Abschnitt wie im Menü, nur vorübergehend in das Fenster verschoben
function openDevices(){$('devSlot').appendChild($('devSec'));$('setup').classList.add('hidden');$('devDlg').classList.remove('hidden');}
function closeDevices(){$('devHome').after($('devSec'));$('devDlg').classList.add('hidden');menuTab('fahrt');openMenu();}


/* ================= Willkommen: Fahrer beim ersten Start einrichten =================
   Name, Figur (Fahrer/Fahrerin), Trikotfarbe, Gewicht, FTP (oder vorsichtig geschätzt) und Art des Schaltens.
   S.prof merkt sich, dass es erledigt ist; im Menü öffnet „Fahrer einrichten“ es wieder. Name und Farbe gelten auch online. */
const WEL={step:0,sex:'m',col:0,shift:'click',back:null};
function makePlayer(tn=true){if(player){if(FPV.dev&&FPV.dev.parent===player)player.remove(FPV.dev);scene.remove(player);disposeTree(player);}player=makeRider(netCol(),null,0x1b1d22,{pony:S.sex==='w'});player.userData.col=netCol();if(tn)toonify(player);}
function ftpGuess(m,sex){return Math.round(m*(sex==='w'?2.1:2.4)/5)*5;} // eher vorsichtig – die Erkennung erhöht nur
function openWelcome(back){WEL.back=back||null;WEL.step=0;WEL.sex=S.sex||'m';WEL.col=netCol();WEL.shift=S.vshift?'click':'real';
  $('wName').value=$('iNetName').value||'';$('wMass').value=S.mass;$('wFtp').value=S.ftp;$('wFtpUnknown').checked=false;
  $('wCols').innerHTML=NET_COLS.map(c=>`<button class="colchip" data-c="${c}" style="background:#${c.toString(16).padStart(6,'0')}" aria-label="Trikotfarbe"></button>`).join('');
  $('wCols').querySelectorAll('.colchip').forEach(b=>b.onclick=()=>{WEL.col=+b.dataset.c;welShow();});
  $('setup').classList.add('hidden');$('devDlg').classList.add('hidden');$('welDlg').classList.remove('hidden');welShow();}
function welShow(){document.querySelectorAll('#welDlg .welstep').forEach(e=>e.classList.toggle('hidden',+e.dataset.s!==WEL.step));
  $('wBack').style.visibility=WEL.step?'visible':'hidden';$('wNext').textContent=WEL.step===2?'Los geht’s':'Weiter';
  $('wDots').innerHTML=[0,1,2].map(i=>`<i class="${i===WEL.step?'on':''}"></i>`).join('');
  $('wSex').querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.v===WEL.sex));
  $('wShift').querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.v===WEL.shift));
  $('wCols').querySelectorAll('.colchip').forEach(b=>b.classList.toggle('on',+b.dataset.c===WEL.col));
  const unk=$('wFtpUnknown').checked,m=clamp(+$('wMass').value||75,30,160);$('wFtp').disabled=unk;if(unk)$('wFtp').value=ftpGuess(m,WEL.sex);
  $('wFtpHint').textContent=unk?'geschätzt aus deinem Gewicht – wird nach deinen Fahrten automatisch angepasst':'Leistung, die du etwa eine Stunde lang halten kannst';
  $('wShiftHint').textContent=WEL.shift==='click'?'Am Trainer bleibt ein fester Gang aufgelegt (meist vorne 34). Welcher genau, misst die App beim ersten Treten selbst.':
    'Die App schickt die echte Steigung, der Trainer rechnet den Widerstand – du schaltest am Rad wie draußen.';}
function welFinish(){S.sex=WEL.sex;S.mass=clamp(+$('wMass').value||75,30,160);const unk=$('wFtpUnknown').checked;S.ftp=clamp(unk?ftpGuess(S.mass,S.sex):(+$('wFtp').value||ftpGuess(S.mass,S.sex)),60,600);
  if(unk)S.ftpAuto='auto';S.vshift=WEL.shift==='click';S.prof=1;S.netCol=WEL.col;const nm=($('wName').value||'').trim().slice(0,16);$('iNetName').value=nm;
  $('iWeight').value=S.mass;$('iFtp').value=S.ftp;$('iFtpAuto').value=S.ftpAuto;saveSettings();saveNetPrefs();markNetCols();applyShiftMode();makePlayer();sendResistance(true);
  $('welDlg').classList.add('hidden');toast('👤 Eingerichtet'+(nm?' – hallo '+nm:'')+'! Ändern kannst du alles im Menü unter „🚲 Rad & Gänge“ → Fahrer einrichten.');
  if(WEL.back==='menu')openMenu();else if(AUTO.state==='done')openMenu();else openDevices();}
function wireWelcome(){
  $('wSex').querySelectorAll('button').forEach(b=>b.onclick=()=>{WEL.sex=b.dataset.v;welShow();});
  $('wShift').querySelectorAll('button').forEach(b=>b.onclick=()=>{WEL.shift=b.dataset.v;welShow();});
  $('wFtpUnknown').onchange=welShow;$('wMass').oninput=()=>{if($('wFtpUnknown').checked)welShow();};
  $('wBack').onclick=()=>{if(WEL.step>0){WEL.step--;welShow();}};
  $('wNext').onclick=()=>{if(WEL.step<2){WEL.step++;welShow();}else welFinish();};
  $('bProfile').onclick=()=>openWelcome('menu');}
/* ================= Start ================= */
function decorate(){
  buildMist();buildHalos(HALO_PTS);
  toonClouds(IS_ULM?30:36,IS_ULM?850:750,IS_ULM?1250:1150);skyDetails();
  bunting(26);bunting(70);for(const c of CLIMBS)bunting(Math.max(10,c.end-40));
  birds(5);
  if(IS_ULM){balloons(5,0,-600,2600,520);
    if(SEAS.k!=='winter')flowers(Math.round((S.quality==='high'?2600:S.quality==='medium'?1200:500)*(1-0.7*SEAS.au)),(x,z)=>ulmZone(x,z).d<0.3&&riverDist(x,z).d>RIVER_HW+12&&!nearVRoad(x,z,6)&&footFree(x,z,2)&&!houseAt(x,z,2));
    sheep(90,(x,z)=>ulmZone(x,z).d<0.05&&slopeY(x,z)>0.9&&riverDist(x,z).d>RIVER_HW+40&&!nearVRoad(x,z,10)&&footFree(x,z,10)&&!houseAt(x,z,8));}
  else{balloons(3,0,0,2000,420);
    flowers(S.quality==='high'?2200:S.quality==='medium'?1000:400,(x,z)=>{const h=rawHeight(x,z);return h>6&&Math.hypot(x-VOLC.x,z-VOLC.z)>380;});
    sheep(50,(x,z)=>{const h=rawHeight(x,z);return h>12&&h<60&&slopeY(x,z)>0.92&&Math.hypot(x-VOLC.x,z-VOLC.z)>700;});}
  buildLife();
}
async function boot(){
  loadSettings();CHUNK=S.quality==='low'?900:500;initScene();SCENE_BASE=new Set(scene.children);await buildWorld();wireUi();
  $('loading').classList.add('hidden');if(S.prof)openDevices();else openWelcome();autoConnect();
  {const fresh=badgeStore()&&BADGE.fresh,n=badgeCheck(true);if(fresh)badgeSave();if(fresh&&n)setTimeout(()=>toast(`🏅 ${n} Abzeichen für deine bisherigen Fahrten – im Menü unter „📒 Meine Fahrten“`),7000);}
  if(OSM.built)toast('🏠 '+OSM.built.toLocaleString('de-DE')+' echte Häuser aus OpenStreetMap sind aktiv');
  requestAnimationFrame(frame);
}
setTimeout(boot,30);

// Sub-city borders, streets and rivers come from OpenStreetMap (data/boundaries.json, data/map.bin).
// This file holds what OSM can't: short write-ups, colours, and which landmarks get a 3D model.

// osm = the sub-city's name in OpenStreetMap.
export const SUBCITIES = [
  {
    id: 'arada', osm: 'Arada', name: 'Arada', amharic: 'አራዳ', elev: 2460, color: '#e07a5f',
    vibe: 'The old heart',
    about: 'Where the city started to feel like a city. Piazza\'s Italian-era streets, St. George\'s Cathedral, Menelik II Square, Holy Trinity, and the old palace grounds (now Unity Park).',
    feel: ['Historic', 'Dense', 'Walkable'],
  },
  {
    id: 'addis-ketema', osm: 'Addis Ketema', name: 'Addis Ketema', amharic: 'አዲስ ከተማ', elev: 2430, color: '#e9a23b',
    vibe: 'The market engine',
    about: 'Home of Merkato, one of the biggest open-air markets in Africa, plus the Grand Anwar Mosque and the old main bus station. Loud, packed, all about trade.',
    feel: ['Trade', 'Crowded', 'Busy'],
  },
  {
    id: 'lideta', osm: 'Lideta', name: 'Lideta', amharic: 'ልደታ', elev: 2390, color: '#9c6644',
    vibe: 'Small and central',
    about: 'A small central-west slice. Lideta Mariam church, Black Lion (Tikur Anbessa) hospital, and some of the newest towers around Mexico Square.',
    feel: ['Central', 'Mixed', 'Institutions'],
  },
  {
    id: 'kirkos', osm: 'Kirkos', name: 'Kirkos', amharic: 'ቂርቆስ', elev: 2360, color: '#3d5a80',
    vibe: 'The downtown strip',
    about: 'Offices, hotels and the city\'s big stage: Meskel Square, the stadium, Africa Hall, Kazanchis and the old La Gare train station.',
    feel: ['Business', 'Events', 'Hotels'],
  },
  {
    id: 'bole', osm: 'Bole', name: 'Bole', amharic: 'ቦሌ', elev: 2320, color: '#5f9e7f',
    vibe: 'Modern front door',
    about: 'The airport, and Bole Road (Africa Avenue) lined with malls, cafés, restaurants and nightlife. Newer towers, embassies, and the first place most visitors see.',
    feel: ['Modern', 'Nightlife', 'Airport'],
    note: 'Its far east (around Bole Lemi) became part of the new Lemi Kura sub-city in 2020. OpenStreetMap does not show that split yet.',
  },
  {
    id: 'yeka', osm: 'Yeka', name: 'Yeka', amharic: 'የካ', elev: 2560, color: '#6d597a',
    vibe: 'Hilly north-east',
    about: 'Climbs from the busy Megenagna junction up toward the Entoto hills. Shola market, the old French Legation area and Kotebe. Mostly homes.',
    feel: ['Residential', 'Hills', 'Junctions'],
    note: 'Its east (Ayat, CMC) became part of the new Lemi Kura sub-city in 2020. OpenStreetMap does not show that split yet.',
  },
  {
    id: 'gullele', osm: 'Gulale', name: 'Gullele', amharic: 'ጉለሌ', elev: 2700, color: '#4f772d',
    vibe: 'Green and high',
    about: 'The northern edge, up on the Entoto foothills. Highest and greenest part of the city: Entoto Park, Gullele Botanic Garden, Shiro Meda market.',
    feel: ['Highest', 'Green', 'Cooler'],
  },
  {
    id: 'kolfe', osm: 'Kolfe Keranio', name: 'Kolfe Keranio', amharic: 'ኮልፌ ቀራኒዮ', elev: 2420, color: '#b5838d',
    vibe: 'The big west side',
    about: 'Large and mostly residential. Ayer Tena, Alem Bank, Asko, and the Reppie waste-to-energy plant at the old Koshe landfill. Roads west leave the city from here.',
    feel: ['Residential', 'Large', 'Gateway west'],
  },
  {
    id: 'nifas-silk', osm: 'Nefas Silk', name: 'Nifas Silk-Lafto', amharic: 'ንፋስ ስልክ ላፍቶ', elev: 2260, color: '#d9737a',
    vibe: 'Growing south-west',
    about: 'Lafto, Mekanisa, Gofa, Saris and the Jemo condominium towns. A lot of the city\'s newer housing lives here.',
    feel: ['Housing', 'Growing', 'Condos'],
  },
  {
    id: 'akaky-kaliti', osm: 'Akaki Kaliti', name: 'Akaky Kaliti', amharic: 'አቃቂ ቃሊቲ', elev: 2120, color: '#bc6c25',
    vibe: 'Industrial south',
    about: 'The largest and lowest sub-city. Factories, depots, the Akaki river, Kaliti, and the road south to Bishoftu and Adama.',
    feel: ['Industry', 'Largest', 'Lowest'],
  },
];

export const CATEGORIES = {
  faith:   { label: 'Faith',           color: '#c9a227' },
  market:  { label: 'Market',          color: '#e76f51' },
  civic:   { label: 'Civic & global',  color: '#457b9d' },
  nature:  { label: 'Park & nature',   color: '#2a9d8f' },
  culture: { label: 'Culture & study', color: '#9d4edd' },
  transit: { label: 'Transit',         color: '#343a40' },
  area:    { label: 'Neighbourhood',   color: '#8d99ae' },
};

// model = which miniature to build (see src/models.js). rot = turn in degrees. scale = size tweak.
// noBadge = the model next door already shows it.
// Sub-city is worked out from the real borders, not typed here.
export const LANDMARKS = [
  { name: 'Menelik II Square', at: [9.0379, 38.7508], cat: 'civic', model: 'piazza', line: 'Roundabout with the statue of Emperor Menelik II, next to St. George\'s, at the top of Piazza.' },
  { name: 'St. George\'s Cathedral', at: [9.0385, 38.7497], cat: 'faith', noBadge: true, line: 'Octagonal church built after the 1896 victory at Adwa.' },
  { name: 'Adwa Victory Memorial', at: [9.0344, 38.7525], cat: 'culture', line: 'New museum under Piazza for the 1896 victory at Adwa.' },
  { name: 'Taitu Hotel', at: [9.0310, 38.7544], cat: 'culture', line: 'The city\'s first hotel, founded by Empress Taytu.' },
  { name: 'Holy Trinity Cathedral', at: [9.0308, 38.7665], cat: 'faith', model: 'trinity', line: 'Resting place of Emperor Haile Selassie.' },
  { name: 'National Museum', at: [9.0380, 38.7619], cat: 'culture', model: 'museum', line: 'Home of "Lucy", the 3.2-million-year-old fossil.' },
  { name: 'Unity Park', at: [9.0245, 38.7630], cat: 'nature', model: 'palace', line: 'Old palace grounds, now a park, zoo and museum.' },

  { name: 'Merkato', at: [9.0320, 38.7390], cat: 'market', model: 'merkato', scale: 0.86, line: 'Huge open-air market. If it exists, it is sold here.' },
  { name: 'Grand Anwar Mosque', at: [9.0328, 38.7408], cat: 'faith', noBadge: true, line: 'The city\'s largest mosque, inside Merkato.' },
  { name: 'Autobus Tera', at: [9.0385, 38.7270], cat: 'transit', model: 'busstation', line: 'The old main long-distance bus station.' },

  { name: 'Tiglachin Monument', at: [9.0202, 38.7513], cat: 'culture', model: 'tiglachin', line: 'Tall stone needle with a red star on Churchill Avenue, from the Derg years.' },
  { name: 'Black Lion Hospital', at: [9.0203, 38.7502], cat: 'civic', line: 'Tikur Anbessa, the country\'s main teaching hospital.' },
  { name: 'African Union HQ', at: [9.0045, 38.7385], cat: 'civic', model: 'au', line: 'Headquarters of the African Union.' },
  { name: 'Commercial Bank HQ', at: [9.0172, 38.7535], cat: 'civic', model: 'cbe', line: 'The tallest tower in Ethiopia.' },
  { name: 'Mexico Square', at: [9.0104, 38.7445], cat: 'area', line: 'Busy junction and light-rail stop.' },

  { name: 'Meskel Square', at: [9.0104, 38.7612], cat: 'civic', model: 'meskel', line: 'The big public square. Meskel bonfire each September.' },
  { name: 'Addis Ababa Stadium', at: [9.0133, 38.7564], cat: 'civic', model: 'stadium', line: 'The old national stadium, next to Meskel Square.' },
  { name: 'Africa Hall', at: [9.0160, 38.7660], cat: 'civic', model: 'africahall', line: 'UN ECA. The OAU was founded here in 1963.' },
  { name: 'Kazanchis', at: [9.0165, 38.7725], cat: 'area', model: 'skyline', line: 'Offices, UN agencies and hotels.' },
  { name: 'La Gare', at: [9.0095, 38.7532], cat: 'transit', model: 'lagare', line: 'Old French-built railway station at the end of Churchill Ave.' },

  { name: 'Bole International Airport', at: [8.9792, 38.7966], cat: 'transit', model: 'airport', rot: 20, scale: 0.85, line: 'Main airport and Ethiopian Airlines hub.' },
  { name: 'Bole Medhane Alem', at: [8.9946, 38.7838], cat: 'faith', model: 'medhanealem', line: 'One of the largest churches in Ethiopia.' },
  { name: 'Edna Mall', at: [8.9971, 38.7866], cat: 'area', line: 'Mall and cinema on Bole Road. A common meeting point.' },
  { name: 'Millennium Hall', at: [8.9895, 38.7880], cat: 'civic', model: 'hall', line: 'Huge hall for expos and concerts.' },
  { name: 'Gerji', at: [8.9990, 38.8180], cat: 'area', line: 'Residential area east of Bole Road.' },
  { name: 'Bole Lemi Industrial Park', at: [8.9880, 38.8760], cat: 'civic', model: 'industry', line: 'Export factory park on the east edge (now Lemi Kura).' },

  { name: 'Megenagna', at: [9.0196, 38.8027], cat: 'transit', model: 'junction', line: 'Big roundabout where the east side meets the ring road.' },
  { name: 'Shola Market', at: [9.0235, 38.7942], cat: 'market', model: 'market', line: 'Busy local market on the east side.' },
  { name: 'French Legation', at: [9.0480, 38.7880], cat: 'culture', model: 'legation', line: 'Old embassy compound, gives the area its name (Ferensay).' },
  { name: 'Kotebe', at: [9.0350, 38.8420], cat: 'area', line: 'Residential area on the road east.' },
  { name: 'Ayat', at: [9.0260, 38.8650], cat: 'area', model: 'condos', line: 'Large condominium area; east end of the light rail (now Lemi Kura).' },
  { name: 'CMC', at: [9.0240, 38.8500], cat: 'area', line: 'Residential area on the road east (now Lemi Kura).' },

  { name: 'Entoto Maryam', at: [9.0896, 38.7636], cat: 'faith', model: 'entoto', line: 'Hilltop church where Menelik II was crowned.' },
  { name: 'Entoto Park', at: [9.0854, 38.7372], cat: 'nature', line: 'Forest park on the ridge. Great view over the city.' },
  { name: 'Gullele Botanic Garden', at: [9.0620, 38.7130], cat: 'nature', model: 'botanic', line: 'Large eucalyptus-and-native-plant garden.' },
  { name: 'Shiro Meda', at: [9.0610, 38.7620], cat: 'market', line: 'Market for traditional woven cloth.' },
  { name: 'AAU Sidist Kilo', at: [9.0455, 38.7605], cat: 'culture', model: 'aau', line: 'Main Addis Ababa University campus, in Haile Selassie\'s old palace.' },

  { name: 'Ayer Tena', at: [9.0000, 38.7000], cat: 'area', line: 'Busy junction on the west side.' },
  { name: 'Alem Bank', at: [9.0230, 38.6880], cat: 'area', line: 'Residential area toward the west edge.' },
  { name: 'Asko', at: [9.0480, 38.7020], cat: 'area', line: 'North-west area on the road out to Burayu.' },
  { name: 'Reppie Plant', at: [8.9880, 38.7120], cat: 'civic', model: 'reppie', line: 'Waste-to-energy plant at the old Koshe landfill.' },

  { name: 'Lafto', at: [8.9520, 38.7330], cat: 'area', line: 'Gives the sub-city half its name.' },
  { name: 'Jemo', at: [8.9600, 38.7115], cat: 'area', model: 'condos', line: 'Big condominium housing estates.' },
  { name: 'Mekanisa', at: [8.9830, 38.7400], cat: 'area', line: 'Residential area off the ring road.' },
  { name: 'Saris', at: [8.9570, 38.7660], cat: 'area', line: 'On the main road south; light-rail stop.' },

  { name: 'Kaliti', at: [8.9150, 38.7720], cat: 'area', model: 'depot', line: 'South end of the light rail. Depots and trucks.' },
  { name: 'Akaki', at: [8.8720, 38.7880], cat: 'area', model: 'town', line: 'Old town on the road to Bishoftu.' },
  { name: 'Akaki Industrial Zone', at: [8.8950, 38.8200], cat: 'civic', model: 'industry', line: 'Factories and warehouses.' },
];

export const MENTAL_MAP = [
  ['Mountains = north', 'The Entoto hills wall off the north. Uphill is north; the city slopes down to the south.'],
  ['Old town = north-centre', 'Piazza, Merkato and the palace sit just below the hills. That is where it began in 1886.'],
  ['Two straight lines', 'Churchill Ave runs north–south through the centre. Bole Road runs south-east from Meskel Square to the airport.'],
  ['A loop around it', 'The Ring Road circles the inner city. Inside it: Arada, Addis Ketema, Lideta, Kirkos.'],
  ['New growth = out', 'Bole grows east (its edge is now Lemi Kura), Nifas Silk south-west, Akaky Kaliti is the industrial south.'],
];

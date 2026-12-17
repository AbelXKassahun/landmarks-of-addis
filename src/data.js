// All positions are approximate (lat, lon). Borders are a schematic, not survey lines.

export const CITY = {
  name: 'Addis Ababa',
  amharic: 'አዲስ አበባ',
  center: { lat: 9.0, lon: 38.76 },
};

// Rough outline of the city, clockwise from the north.
export const BOUNDARY = [
  [9.103, 38.735], [9.106, 38.765], [9.100, 38.795], [9.090, 38.835],
  [9.072, 38.870], [9.050, 38.905], [9.020, 38.915], [8.990, 38.905],
  [8.965, 38.885], [8.935, 38.870], [8.900, 38.855], [8.865, 38.835],
  [8.835, 38.810], [8.830, 38.780], [8.845, 38.750], [8.875, 38.730],
  [8.910, 38.712], [8.940, 38.690], [8.970, 38.668], [9.005, 38.655],
  [9.040, 38.660], [9.070, 38.680], [9.092, 38.705],
];

// seed = where the sub-city "pulls" from; weight grows (+) or shrinks (-) its share.
// elev = rough typical ground height in metres.
export const SUBCITIES = [
  {
    id: 'arada', name: 'Arada', amharic: 'አራዳ',
    seed: [9.028, 38.757], weight: -0.6, elev: 2460, color: '#e07a5f',
    vibe: 'The old heart',
    about: 'Where the city started to feel like a city. Piazza\'s Italian-era streets, St. George\'s Cathedral, the first hotel, and the old palace grounds (now Unity Park).',
    feel: ['Historic', 'Dense', 'Walkable'],
  },
  {
    id: 'addis-ketema', name: 'Addis Ketema', amharic: 'አዲስ ከተማ',
    seed: [9.032, 38.731], weight: -0.9, elev: 2430, color: '#f2b134',
    vibe: 'The market engine',
    about: 'Home of Merkato, one of the biggest open-air markets in Africa, plus the Grand Anwar Mosque and the old main bus station. Loud, packed, all about trade.',
    feel: ['Trade', 'Crowded', 'Busy'],
  },
  {
    id: 'lideta', name: 'Lideta', amharic: 'ልደታ',
    seed: [9.015, 38.737], weight: -0.8, elev: 2390, color: '#9c6644',
    vibe: 'Small and central',
    about: 'A small central-west slice. Lideta Mariam church, Black Lion (Tikur Anbessa) hospital, and the African Union headquarters near its southern edge.',
    feel: ['Central', 'Mixed', 'Institutions'],
  },
  {
    id: 'kirkos', name: 'Kirkos', amharic: 'ቂርቆስ',
    seed: [9.004, 38.766], weight: -0.6, elev: 2360, color: '#3d5a80',
    vibe: 'The downtown strip',
    about: 'Offices, hotels and the city\'s big stage: Meskel Square, the stadium, Africa Hall, Kazanchis and the old La Gare train station.',
    feel: ['Business', 'Events', 'Hotels'],
  },
  {
    id: 'bole', name: 'Bole', amharic: 'ቦሌ',
    seed: [8.983, 38.808], weight: 2.5, elev: 2320, color: '#81b29a',
    vibe: 'Modern front door',
    about: 'The airport, and Bole Road (Africa Avenue) lined with malls, cafés, restaurants and nightlife. Newer towers, embassies, and the first place most visitors see.',
    feel: ['Modern', 'Nightlife', 'Airport'],
  },
  {
    id: 'yeka', name: 'Yeka', amharic: 'የካ',
    seed: [9.050, 38.808], weight: 2.0, elev: 2560, color: '#6d597a',
    vibe: 'Hilly north-east',
    about: 'Climbs from the busy Megenagna junction up toward the Entoto hills. Shola market, the old French Legation area and Kotebe. Mostly homes.',
    feel: ['Residential', 'Hills', 'Junctions'],
  },
  {
    id: 'gullele', name: 'Gullele', amharic: 'ጉለሌ',
    seed: [9.062, 38.750], weight: 2.0, elev: 2700, color: '#4f772d',
    vibe: 'Green and high',
    about: 'The northern edge, up on the Entoto foothills. Highest and greenest part of the city: Entoto Park, Gullele Botanic Garden, Shiro Meda market, and the Sidist Kilo university campus.',
    feel: ['Highest', 'Green', 'Cooler'],
  },
  {
    id: 'kolfe', name: 'Kolfe Keranio', amharic: 'ኮልፌ ቀራኒዮ',
    seed: [9.018, 38.690], weight: 3.0, elev: 2420, color: '#c9ada7',
    vibe: 'The big west side',
    about: 'Large and mostly residential. Ayer Tena, Alem Bank, Asko, and the Reppie waste-to-energy plant at the old Koshe landfill. Roads west leave the city from here.',
    feel: ['Residential', 'Large', 'Gateway west'],
  },
  {
    id: 'nifas-silk', name: 'Nifas Silk-Lafto', amharic: 'ንፋስ ስልክ ላፍቶ',
    seed: [8.955, 38.738], weight: 3.0, elev: 2260, color: '#e5989b',
    vibe: 'Growing south-west',
    about: 'Lafto, Mekanisa, Gofa, Saris and the Jemo condominium towns. A lot of the city\'s newer housing lives here.',
    feel: ['Housing', 'Growing', 'Condos'],
  },
  {
    id: 'akaky-kaliti', name: 'Akaky Kaliti', amharic: 'አቃቂ ቃሊቲ',
    seed: [8.885, 38.790], weight: 6.0, elev: 2120, color: '#bc6c25',
    vibe: 'Industrial south',
    about: 'The largest and lowest sub-city. Factories, depots, the Akaki river, Kaliti, and the road south to Bishoftu and Adama.',
    feel: ['Industry', 'Largest', 'Lowest'],
  },
  {
    id: 'lemi-kura', name: 'Lemi Kura', amharic: 'ለሚ ኩራ',
    seed: [9.010, 38.880], weight: 2.5, elev: 2390, color: '#48cae4',
    vibe: 'The newest edge',
    about: 'The newest sub-city, split off from Bole and Yeka around 2020. Ayat, the Bole Lemi industrial park, and fresh housing pushing out east.',
    feel: ['Newest', 'East edge', 'Expanding'],
  },
];

export const CATEGORIES = {
  faith:   { label: 'Faith',            color: '#c9a227' },
  market:  { label: 'Market',           color: '#e76f51' },
  civic:   { label: 'Civic & global',   color: '#457b9d' },
  nature:  { label: 'Park & nature',    color: '#2a9d8f' },
  culture: { label: 'Culture & study',  color: '#9d4edd' },
  transit: { label: 'Transit',          color: '#343a40' },
  area:    { label: 'Neighbourhood',    color: '#8d99ae' },
};

// [name, lat, lon, sub-city id, category, one line]
export const LANDMARKS = [
  // Arada
  ['Piazza', 9.0355, 38.7525, 'arada', 'area', 'Old Italian-era centre. Cafés, gold shops, old cinemas.'],
  ['St. George\'s Cathedral', 9.0375, 38.7495, 'arada', 'faith', 'Built after the 1896 victory at Adwa.'],
  ['Taitu Hotel', 9.0342, 38.7538, 'arada', 'culture', 'The city\'s first hotel, founded by Empress Taytu.'],
  ['Holy Trinity Cathedral', 9.0300, 38.7640, 'arada', 'faith', 'Resting place of Emperor Haile Selassie.'],
  ['National Museum', 9.0385, 38.7618, 'arada', 'culture', 'Home of "Lucy", the 3.2-million-year-old fossil.'],
  ['Unity Park', 9.0228, 38.7638, 'arada', 'nature', 'Old palace grounds, now a park, zoo and museum.'],
  ['Friendship Park', 9.0198, 38.7680, 'arada', 'nature', 'Big new riverside park near the palace.'],

  // Addis Ketema
  ['Merkato', 9.0330, 38.7375, 'addis-ketema', 'market', 'Huge open-air market. If it exists, it is sold here.'],
  ['Grand Anwar Mosque', 9.0335, 38.7410, 'addis-ketema', 'faith', 'The city\'s largest mosque, inside Merkato.'],
  ['Autobus Tera', 9.0385, 38.7270, 'addis-ketema', 'transit', 'The old main long-distance bus station.'],

  // Lideta
  ['Lideta Mariam', 9.0175, 38.7360, 'lideta', 'faith', 'Well-known church; the area takes its name.'],
  ['Black Lion Hospital', 9.0190, 38.7480, 'lideta', 'civic', 'Tikur Anbessa, the country\'s main teaching hospital.'],
  ['African Union HQ', 9.0045, 38.7385, 'lideta', 'civic', 'Headquarters of the African Union.'],

  // Kirkos
  ['Meskel Square', 9.0107, 38.7613, 'kirkos', 'civic', 'The big public square. Meskel bonfire each September.'],
  ['Addis Ababa Stadium', 9.0125, 38.7540, 'kirkos', 'civic', 'The old national stadium, next to Meskel Square.'],
  ['Africa Hall', 9.0160, 38.7660, 'kirkos', 'civic', 'UN ECA. The OAU was founded here in 1963.'],
  ['Kazanchis', 9.0185, 38.7760, 'kirkos', 'area', 'Offices, UN agencies and hotels.'],
  ['La Gare', 9.0055, 38.7555, 'kirkos', 'transit', 'Old French-built railway station at the end of Churchill Ave.'],
  ['Mexico Square', 9.0098, 38.7465, 'lideta', 'area', 'Busy junction and light-rail stop.'],

  // Bole
  ['Bole International Airport', 8.9779, 38.7993, 'bole', 'transit', 'Main airport and Ethiopian Airlines hub.'],
  ['Bole Medhane Alem', 8.9965, 38.7870, 'bole', 'faith', 'One of the largest churches in Ethiopia.'],
  ['Edna Mall', 8.9945, 38.7905, 'bole', 'area', 'Mall and cinema on Bole Road. A common meeting point.'],
  ['Millennium Hall', 8.9900, 38.7835, 'bole', 'civic', 'Huge hall for expos and concerts.'],
  ['Gerji', 8.9990, 38.8180, 'bole', 'area', 'Residential area east of Bole Road.'],

  // Yeka
  ['Megenagna', 9.0205, 38.8020, 'yeka', 'transit', 'Big roundabout where the east side meets the ring road.'],
  ['Shola Market', 9.0270, 38.7930, 'yeka', 'market', 'Busy local market on the east side.'],
  ['French Legation', 9.0480, 38.7880, 'yeka', 'culture', 'Old embassy compound, gives the area its name (Ferensay).'],
  ['Kotebe', 9.0350, 38.8420, 'yeka', 'area', 'Residential area on the road east.'],

  // Gullele
  ['Entoto Park', 9.0800, 38.7650, 'gullele', 'nature', 'Forest park on the ridge. Great view over the city.'],
  ['Entoto Maryam', 9.0880, 38.7580, 'gullele', 'faith', 'Hilltop church where Menelik II was crowned.'],
  ['Gullele Botanic Garden', 9.0620, 38.7130, 'gullele', 'nature', 'Large eucalyptus-and-native-plant garden.'],
  ['Shiro Meda', 9.0610, 38.7620, 'gullele', 'market', 'Market for traditional woven cloth.'],
  ['AAU Sidist Kilo', 9.0460, 38.7612, 'gullele', 'culture', 'Main Addis Ababa University campus.'],

  // Kolfe Keranio
  ['Ayer Tena', 9.0000, 38.7000, 'kolfe', 'area', 'Busy junction on the west side.'],
  ['Alem Bank', 9.0230, 38.6880, 'kolfe', 'area', 'Residential area toward the west edge.'],
  ['Asko', 9.0480, 38.7020, 'kolfe', 'area', 'North-west area on the road out to Burayu.'],
  ['Reppie Plant', 8.9880, 38.7120, 'kolfe', 'civic', 'Waste-to-energy plant at the old Koshe landfill.'],

  // Nifas Silk-Lafto
  ['Lafto', 8.9520, 38.7330, 'nifas-silk', 'area', 'Gives the sub-city half its name.'],
  ['Jemo', 8.9580, 38.7100, 'nifas-silk', 'area', 'Big condominium housing estates.'],
  ['Mekanisa', 8.9830, 38.7400, 'nifas-silk', 'area', 'Residential area off the ring road.'],
  ['Saris', 8.9570, 38.7660, 'nifas-silk', 'area', 'On the main road south; light-rail stop.'],

  // Akaky Kaliti
  ['Kaliti', 8.9150, 38.7720, 'akaky-kaliti', 'area', 'South end of the light rail. Depots and trucks.'],
  ['Akaki', 8.8720, 38.7880, 'akaky-kaliti', 'area', 'Old town on the road to Bishoftu.'],
  ['Akaki Industrial Zone', 8.8950, 38.8200, 'akaky-kaliti', 'civic', 'Factories and warehouses.'],

  // Lemi Kura
  ['Ayat', 9.0220, 38.8720, 'lemi-kura', 'area', 'Large housing area; east end of the light rail.'],
  ['Bole Lemi Industrial Park', 8.9880, 38.8760, 'lemi-kura', 'civic', 'Export factory park on the east edge.'],
  ['CMC', 9.0240, 38.8500, 'lemi-kura', 'area', 'Residential area on the road east.'],
];

// Lines to help you hold the shape of the city in your head.
export const ROUTES = [
  {
    id: 'ring', name: 'Ring Road', color: '#f4f1de', width: 0.11, loop: true,
    pts: [[9.0205, 38.8020], [9.0000, 38.7960], [8.9900, 38.7650], [8.9700, 38.7520],
          [8.9640, 38.7250], [8.9800, 38.7050], [9.0000, 38.7000], [9.0300, 38.7030],
          [9.0560, 38.7250], [9.0560, 38.7500], [9.0480, 38.7780], [9.0350, 38.7950]],
  },
  {
    id: 'bole-road', name: 'Bole Road (Africa Ave)', color: '#ffd166', width: 0.09,
    pts: [[9.0107, 38.7613], [9.0040, 38.7720], [8.9965, 38.7870], [8.9850, 38.7960]],
  },
  {
    id: 'churchill', name: 'Churchill Avenue', color: '#ffd166', width: 0.09,
    pts: [[9.0355, 38.7480], [9.0230, 38.7500], [9.0120, 38.7530], [9.0055, 38.7555]],
  },
  {
    id: 'entoto', name: 'Road up Entoto', color: '#ffd166', width: 0.07,
    pts: [[9.0330, 38.7620], [9.0460, 38.7615], [9.0610, 38.7620], [9.0750, 38.7600], [9.0880, 38.7580]],
  },
  {
    id: 'lrt-ew', name: 'Light Rail (East–West)', color: '#06d6a0', width: 0.07, dashed: true,
    pts: [[9.0100, 38.7200], [9.0150, 38.7380], [9.0110, 38.7560], [9.0107, 38.7613],
          [9.0170, 38.7800], [9.0205, 38.8020], [9.0240, 38.8500], [9.0220, 38.8720]],
  },
  {
    id: 'lrt-ns', name: 'Light Rail (North–South)', color: '#ef476f', width: 0.07, dashed: true,
    pts: [[9.0360, 38.7510], [9.0330, 38.7400], [9.0175, 38.7380], [9.0098, 38.7465],
          [8.9950, 38.7560], [8.9700, 38.7620], [8.9570, 38.7660], [8.9350, 38.7700], [8.9150, 38.7720]],
  },
];

export const MENTAL_MAP = [
  ['Mountains = north', 'The Entoto hills wall off the north. Uphill is north; the city slopes down to the south.'],
  ['Old town = north-centre', 'Piazza, Merkato and the palace sit just below the hills. That is where it began in 1886.'],
  ['Two straight lines', 'Churchill Ave runs north–south through the centre. Bole Road runs south-east from Meskel Square to the airport.'],
  ['A loop around it', 'The Ring Road circles the inner city. Inside it: Arada, Addis Ketema, Lideta, Kirkos.'],
  ['New growth = out', 'Bole and Lemi Kura grow east, Nifas Silk south-west, Akaky Kaliti is the industrial south.'],
];

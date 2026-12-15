import {scoutCopy} from './scout-projects';
import type {PublicLanguage} from './public-locales';
type Field = 'tagline' | 'description';
const copy: Record<string, Record<Field, [string,string]>> = {
  ...scoutCopy,
  'hood-survivors': {
    tagline:['Streetwear characters and head-to-head games on Robinhood Chain.','Personajes de estilo urbano y partidas uno contra uno en Robinhood Chain.'],
    description:['Hood Survivors is a character collection on Robinhood Chain. Its official site links to Mr.BRC’s profile and describes head-to-head games including rock paper scissors, high card and Hood Dice. Browse the collection on OpenSea or visit the project site to see how the games work.','Hood Survivors es una colección de personajes en Robinhood Chain. Su sitio oficial enlaza al perfil de Mr.BRC y describe juegos uno contra uno como piedra, papel o tijera, carta alta y Hood Dice. Explora la colección en OpenSea o visita el sitio del proyecto para conocer los juegos.'],
  },
  fomo4nft: {
    tagline:['Tools for launching and exploring NFTs on Robinhood Chain.','Herramientas para lanzar y explorar NFT en Robinhood Chain.'],
    description:['FOMO4NFT runs an NFT app and the OnChain Launchpad for Robinhood Chain. Builders can use the launchpad to publish on-chain artwork and configure mint phases and allowlists. The documentation explains optional features such as wallets attached to NFTs and agent registration. Chain Society is listed here as an associated FOMO4NFT collection.','FOMO4NFT ofrece una aplicación de NFT y OnChain Launchpad para Robinhood Chain. Los creadores pueden publicar arte en la cadena y configurar fases de acuñación y listas de acceso. La documentación explica funciones opcionales como las billeteras vinculadas a NFT y el registro de agentes. Chain Society figura aquí como una colección asociada con FOMO4NFT.'],
  },
  "vamps": {
    "tagline": [
      "A little after dark. A lot to explore.",
      "Un poco después del anochecer. Mucho por descubrir."
    ],
    "description": [
      "Explore the VAMPS community through Shadow Crypt, its VTuber Studio, and Tenvek creator software. Each experience opens on the developer’s own site; access requirements vary by application.",
      "Explora la comunidad VAMPS con Shadow Crypt, VTuber Studio y Tenvek, su software para creadores. Cada experiencia se abre en el sitio de su desarrollador y tiene sus propios requisitos de acceso."
    ]
  },
  "lammbs": {
    "tagline": [
      "Meet the flock. Follow your curiosity.",
      "Conoce al rebaño. Sigue tu curiosidad."
    ],
    "description": [
      "Discover the LAMMB Genesis collection and its community. This directory links to the project’s existing public pages. Additional experiences can be added when their release links are confirmed.",
      "Descubre la colección LAMMB Genesis y su comunidad. El directorio enlaza a las páginas públicas del proyecto. Se pueden añadir más experiencias cuando se confirmen sus enlaces de lanzamiento."
    ]
  },
  "suited-apes": {
    "tagline": [
      "Step into the society.",
      "Entra en la sociedad."
    ],
    "description": [
      "Find Suited Apes experiences, including Ape Fight Club and JungleTree, the community’s directory of official destinations. Individual applications may require a wallet or eligible NFT.",
      "Descubre las experiencias de Suited Apes, como Ape Fight Club y JungleTree, el directorio de destinos oficiales de la comunidad. Algunas aplicaciones pueden requerir una billetera o un NFT elegible."
    ]
  },
  "ccff00": {
    "tagline": [
      "The square with a world inside.",
      "Un cuadrado con todo un mundo dentro."
    ],
    "description": [
      "HoodStreet’s founding membership collection, with token-bound wallets accessible through My Neon.",
      "La colección fundadora de membresía de HoodStreet, con billeteras vinculadas a los tokens y accesibles desde My Neon."
    ]
  },
  "hood-vandalz": {
    "tagline": [
      "Pixel art with a street-level point of view.",
      "Arte pixelado con mirada callejera."
    ],
    "description": [
      "Masked pixel-art characters inspired by graffiti culture, with a connected Hood Syndicate collection.",
      "Personajes enmascarados de arte pixelado inspirados en la cultura del grafiti, con la colección asociada Hood Syndicate."
    ]
  },
  "pixel-hood-arcade": {
    "tagline": [
      "Find a cabinet. Discover a game.",
      "Encuentra una máquina. Descubre un juego."
    ],
    "description": [
      "Retro arcade-machine collectibles by Pixelord, with hidden games playable directly on OpenSea.",
      "Coleccionables de máquinas recreativas retro de Pixelord, con juegos ocultos que se pueden jugar directamente en OpenSea."
    ]
  },
  "cannacats-v2": {
    "tagline": [
      "Meet the next generation of CannaCats.",
      "Conoce a la nueva generación de CannaCats."
    ],
    "description": [
      "A collection of evolving CannaCats artwork, alongside the original CannaCats collection on Robinhood Chain.",
      "Una colección de ilustraciones de CannaCats en evolución, junto a la colección original de CannaCats en Robinhood Chain."
    ]
  },
  "robin-rabbits": {
    "tagline": [
      "Follow the rabbits into the Moon Court.",
      "Sigue a los conejos hasta Moon Court."
    ],
    "description": [
      "Explore the Moon Court: pixel-art rabbits whose traits are inspired by natal charts, moon phases, and the night sky. Visit the creator’s site or browse the collection.",
      "Explora Moon Court: conejos de arte pixelado inspirados en cartas natales, fases lunares y el cielo nocturno. Visita el sitio del creador o explora la colección."
    ]
  },
  "1kiss": {
    "tagline": [
      "An analogue impression. A digital connection.",
      "Una impresión analógica. Una conexión digital."
    ],
    "description": [
      "Jessica Yatrofsky’s collection of analogue lip impressions transformed into digital artworks.",
      "La colección de impresiones analógicas de labios de Jessica Yatrofsky, convertidas en obras digitales."
    ]
  },
  "synchronized-mindz": {
    "tagline": [
      "Art, music, and people worth connecting with.",
      "Arte, música y personas con quienes conectar."
    ],
    "description": [
      "A community connecting creators and collectors through art, music, fashion, and technology. Genesis — The Original 88 marks its first collection on Robinhood Chain.",
      "Una comunidad que reúne a creadores y coleccionistas a través del arte, la música, la moda y la tecnología. Genesis — The Original 88 es su primera colección en Robinhood Chain."
    ]
  },
  "cash-grab-rh": {
    "tagline": [
      "Take a spin through Vortex Run.",
      "Date una vuelta por Vortex Run."
    ],
    "description": [
      "Cash Grab’s Vortex Run is an interactive NFT reveal experience presented by Street Hood Media.",
      "Vortex Run de Cash Grab es una experiencia interactiva de revelación de NFT presentada por Street Hood Media."
    ]
  },
  "abstract-workers2": {
    "tagline": [
      "Art inspired by the working shift.",
      "Arte inspirado en los turnos de trabajo."
    ],
    "description": [
      "Explore generative pixel art inspired by six trades and working shifts in the Abstract Workers gallery.",
      "Explora arte pixelado generativo inspirado en seis oficios y sus turnos de trabajo en la galería de Abstract Workers."
    ]
  },
  "animal-pharm-71884901": {
    "tagline": [
      "Mix traits. Make something your own.",
      "Combina rasgos. Crea algo tuyo."
    ],
    "description": [
      "Hand-made pixel animals by InfamousScratch. Eligible holders can remix artwork in the Trait Mixer; explore the artist’s connected collections below. New Pharm Creations submissions are currently closed.",
      "Animales de arte pixelado hechos a mano por InfamousScratch. Los titulares que cumplan los requisitos pueden remezclar el arte en Trait Mixer. También puedes explorar las colecciones asociadas. No se aceptan nuevas propuestas para Pharm Creations en este momento."
    ]
  },
  "pricedout": {
    "tagline": [
      "For everyone who missed the mint.",
      "Para todos los que se perdieron el mint."
    ],
    "description": [
      "A Robinhood Chain collection built around missed mints and the feeling of being priced out.",
      "Una colección de Robinhood Chain sobre perderse un mint y quedarse fuera por el precio."
    ]
  },
  "companions-by-wfit": {
    "tagline": [
      "A companion for the WFit world.",
      "Un compañero para el mundo de WFit."
    ],
    "description": [
      "Meet the Companions collection and explore WFit’s activity and adventure ecosystem. Visit WFit for current access and feature availability.",
      "Conoce la colección Companions y el ecosistema de actividades y aventuras de WFit. Consulta WFit para conocer el acceso y las funciones disponibles."
    ]
  },
  "tmo-initiates": {
    "tagline": [
      "Step inside The Mallard Order.",
      "Entra en The Mallard Order."
    ],
    "description": [
      "The Mallard Order’s Robinhood Chain collection connects to the Sanctum holder experience and a wider comics community.",
      "La colección de The Mallard Order en Robinhood Chain conecta con Sanctum, su experiencia para titulares, y con una comunidad más amplia de cómics."
    ]
  },
  "rillaz-n-da-hood-apex-collection": {
    "tagline": [
      "A whole neighborhood to explore.",
      "Todo un barrio por explorar."
    ],
    "description": [
      "Explore Hood HQ games, community missions and the Rillaz N Da Hood research tools.",
      "Explora los juegos de Hood HQ, las misiones de la comunidad y las herramientas de investigación de Rillaz N Da Hood."
    ]
  },
  "claystonkz": {
    "tagline": [
      "Made by hand. Collected onchain.",
      "Modelados a mano. Coleccionados en cadena."
    ],
    "description": [
      "Hand-sculpted clay characters by Brrrbon, photographed and layered into digital collectibles inspired by markets and meme culture.",
      "Personajes de arcilla esculpidos a mano por Brrrbon, fotografiados y convertidos en coleccionables digitales inspirados en los mercados y la cultura de los memes."
    ]
  },
  "stray-cucks": {
    "tagline": [
      "Pull up a chair. Find your stray.",
      "Toma asiento. Encuentra tu Stray."
    ],
    "description": [
      "Hand-drawn pixel chairs on Robinhood Chain, with a connected arcade and tools for exploring collections and mint allowlists.",
      "Sillas de arte pixelado dibujadas a mano en Robinhood Chain, con un salón recreativo y herramientas para explorar colecciones y listas de acceso a mints."
    ]
  },
  "hoodfi": {
    "tagline": [
      "An easier name for your onchain identity.",
      "Un nombre más sencillo para tu identidad en cadena."
    ],
    "description": [
      "An ENS name service for Robinhood Chain, with tools to search names, manage identity records, and build a website.",
      "Un servicio de nombres ENS para Robinhood Chain, con herramientas para buscar nombres, gestionar registros de identidad y crear un sitio web."
    ]
  },
  "moneymomos": {
    "tagline": [
      "Meet the dumplings of SteamVille.",
      "Conoce a los dumplings de SteamVille."
    ],
    "description": [
      "SteamVille is a city of steamer baskets where dumplings climb from Thug to El Jefe. Explore the five ranks of generative characters, visit the hand-drawn Elites in their compound, or see what the community is discussing in the Council.",
      "SteamVille es una ciudad de cestas de vapor donde los dumplings ascienden de Thug a El Jefe. Explora los cinco rangos, visita a los Elites dibujados a mano o consulta las conversaciones en Council."
    ]
  },
  "wif-outlaws": {
    "tagline": [
      "The 2,222 Outlaws of RobinWifHat.",
      "Los 2.222 Outlaws de RobinWifHat."
    ],
    "description": [
      "Each Outlaw pairs a character portrait with an onchain agent identity on Robinhood Chain. Browse the collection or open the project’s guide to an Outlaw’s agent, wallet and controls.",
      "Cada Outlaw combina el retrato de un personaje con una identidad de agente en Robinhood Chain. Explora la colección o consulta la guía del agente, su billetera y sus controles."
    ]
  },
  "bored-traders": {
    "tagline": [
      "Trader portraits from the Bored Trader Terminal.",
      "Retratos de operadores de Bored Trader Terminal."
    ],
    "description": [
      "Browse illustrated trader portraits in the Terminal’s art gallery. The project’s whitepaper explains how its collection works on Robinhood Chain, and its OpenSea page shows individual traders and their traits.",
      "Explora los retratos ilustrados de la galería de Terminal. El documento del proyecto explica cómo funciona la colección en Robinhood Chain, y OpenSea muestra los personajes y sus rasgos."
    ]
  },
  "apex-rising": {
    "tagline": [
      "Cross-chain DEX, Perps and games. APEX Swap is live on Robinhood Chain, Cronos, Base, BNB and Arbitrum, with contests, Prize Boxes and on-site games.",
      "DEX multicadena, perpetuos y juegos. APEX Swap está disponible en Robinhood Chain, Cronos, Base, BNB y Arbitrum, con concursos, Prize Boxes y juegos en su sitio."
    ],
    "description": [
      "Cross-chain DEX, Perps and games. APEX Swap is live on Robinhood Chain, Cronos, Base, BNB and Arbitrum, with contests, Prize Boxes and on-site games.",
      "DEX multicadena, perpetuos y juegos. APEX Swap está disponible en Robinhood Chain, Cronos, Base, BNB y Arbitrum, con concursos, Prize Boxes y juegos en su sitio."
    ]
  },
  "exit-liquidity-society-packs": {
    tagline: ["Sealed packs with one collectible card inside.","Sobres sellados con una carta coleccionable en su interior."],
    description: ["A Robinhood Chain trading-card collection sold in sealed packs. At reveal, each pack opens into one card from a fixed set of 669.","Una colección de cartas de Robinhood Chain que se vende en sobres sellados. Al abrirse en la revelación, cada sobre contiene una carta de un conjunto fijo de 669."]
  },
  "cubist-hoods": {
    tagline: ["Geometric outlaws in the Genesis BMT collection.","Forajidos geométricos de la colección Genesis BMT."],
    description: ["A collection of 7,777 geometric outlaws by BossMan-Troll on Robinhood Chain. Browse the Genesis BMT collection on OpenSea or explore the creator’s gallery.","Una colección de 7.777 forajidos geométricos de BossMan-Troll en Robinhood Chain. Explora Genesis BMT en OpenSea o visita la galería del creador."]
  },
  "the-syndicate": {
    tagline: ["Cyberpunk character art from New Angeles.","Personajes de estética ciberpunk de New Angeles."],
    description: ["A pre-launch cyberpunk profile-picture collection on Robinhood Chain. Explore the crew on the official site. An official OpenSea collection link has not been confirmed.","Una colección de avatares ciberpunk en fase previa al lanzamiento en Robinhood Chain. Conoce al equipo en su sitio oficial. Aún no se ha confirmado un enlace oficial a la colección en OpenSea."]
  },
  "guns-of-the-hood": {tagline: ["Collectible crates for a virtual range.", "Cajas coleccionables para un campo de tiro virtual."], description: ["Guns Of The Hood is a Robinhood Chain collection of crates that reveal digital gear for its virtual range.", "Guns Of The Hood es una colección de cajas de Robinhood Chain que revelan equipamiento digital para su campo de tiro virtual."]},
  "digital-humans": {tagline: ["Characters from the Shadow universe.", "Personajes del universo Shadow."], description: ["Digital Humans is a character collection by Souls Club. Its OpenSea profile ties the characters to the dungeon-based Shadow universe.", "Digital Humans es una colección de personajes de Souls Club. Su perfil de OpenSea los vincula con las mazmorras del universo Shadow."]},
  "rh-machines": {tagline: ["Machine characters by Papotoshi.", "Personajes mecánicos de Papotoshi."], description: ["RH MACHINES is an art collection on Robinhood Chain by Papotoshi, the creator of BTC MACHINE.", "RH MACHINES es una colección de arte en Robinhood Chain de Papotoshi, creador de BTC MACHINE."]},
  "toys-rh": {tagline: ["A shelf of digital toy characters.", "Una estantería de personajes de juguete digitales."], description: ["Toys is a Robinhood Chain collection of digital toy characters with different roles, outfits and accessories.", "Toys es una colección de personajes de juguete digitales en Robinhood Chain con distintos oficios, atuendos y accesorios."]},
  "hex-lings": {tagline: ["Pixel characters shaped by their holders.", "Personajes pixelados que cambian según su titular."], description: ["Hex-lings // Plush-lings is a Robinhood Chain collection of on-chain pixel characters. A Hex-ling’s appearance can change with its holding wallet until it is frozen.", "Hex-lings // Plush-lings es una colección de personajes pixelados en Robinhood Chain. El aspecto de un Hex-ling puede cambiar según la billetera que lo contiene hasta que se congela."]},
  "rektobear": {tagline: ["Pixel bears with a crypto-market sense of humor.", "Osos pixelados con humor sobre el mercado cripto."], description: ["Rektobear is a Robinhood Chain pixel-art collection that turns crypto-market ups and downs into bear characters.", "Rektobear es una colección de arte pixelado en Robinhood Chain que convierte los altibajos del mercado cripto en personajes de oso."]}
};

export function translatedProjectCopy(project: {slug:string;tagline:string;description:string}, field: Field) {
  const row = Object.hasOwn(copy,project.slug) ? copy[project.slug][field] : undefined;
  return row?.[0] === project[field] ? row[1] : undefined;
}
export function projectCopy(project: {slug:string;tagline:string;description:string}, field: Field, language: PublicLanguage) {
  if(language==='es' && project[field]==='Discovered on Robinhood Chain. The collection contract was checked on-chain. Unclaimed listing.')
    return 'Detectado en Robinhood Chain. El contrato de la colección se comprobó en la cadena. Ficha sin reclamar.';
  return language==='es' ? translatedProjectCopy(project,field) ?? project[field] : project[field];
}

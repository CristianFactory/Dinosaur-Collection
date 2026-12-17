import type { DinosaurCatalogSeed } from './builder';

export const MYTHIC_DINOSAURS: readonly DinosaurCatalogSeed[] = [
  {
    id: 'dino_098_tyrannosaurus',
    cardNumber: 98,
    rarity: 'mythic',
    scientificName: 'Tyrannosaurus rex',
    commonName: {
      es: 'Tiranosaurio rex',
      fr: 'Tyrannosaure rex',
      en: 'Tyrannosaurus rex',
    },
    geologicalPeriod: 'cretaceous',
    epochDetail: {
      es: 'Cretácico Superior (Maastrichtiense)',
      fr: 'Crétacé supérieur (Maastrichtien)',
      en: 'Late Cretaceous (Maastrichtian)',
    },
    ageMillionYears: '68–66 Ma',
    diet: 'carnivore',
    lengthMeters: { min: 11.5, max: 12.8, isApproximate: true },
    heightMeters: { min: 3.6, max: 4.0, isApproximate: true },
    weightKg: { min: 7000, max: 9500, isApproximate: true },
    habitat: {
      es: 'Llanuras aluviales subtropicales y bosques costeros',
      fr: 'Plaines alluviales subtropicales et forêts côtières',
      en: 'Subtropical floodplains and coastal forests',
    },
    geographicRegion: {
      es: 'Oeste de Norteamérica (Formaciones Hell Creek, Lance y Frenchman)',
      fr: 'Ouest de l’Amérique du Nord (formations de Hell Creek, Lance et Frenchman)',
      en: 'Western North America (Hell Creek, Lance, and Frenchman Formations)',
    },
    continents: ['north_america'],
    educationalSummary: {
      es: 'Gran terópodo celurosaurio y uno de los depredadores terrestres mejor documentados de finales del Cretácico.',
      fr: 'Grand théropode cœlurosaure et l’un des prédateurs terrestres les mieux documentés de la fin du Crétacé.',
      en: 'Large coelurosaurian theropod and one of the best-documented terrestrial predators of the end-Cretaceous.',
    },
    physicalCharacteristics: {
      es: 'Cráneo masivo con visión binocular, dientes gruesos adaptados a triturar hueso, extremidades anteriores muy reducidas con dos dedos y potente cola de contrapeso.',
      fr: 'Crâne massif à vision binoculaire, dents épaisses capables de broyer les os, membres antérieurs très réduits à deux doigts et longue queue d’équilibre.',
      en: 'Massive skull with binocular vision, thick bone-crushing teeth, heavily reduced two-fingered forelimbs, and a muscular counterbalancing tail.',
    },
    extendedInfo: {
      es: 'Se conocen más de treinta ejemplares parciales o casi completos, incluidos esqueletos excepcionales como FMNH PR 2081 («Sue»). Los estudios biomecánicos estiman una fuerza de mordida superior a los 35 000 newtons en individuos adultos.',
      fr: 'Plus de trente spécimens partiels ou quasi complets sont connus, dont des squelettes exceptionnels comme FMNH PR 2081 (« Sue »). Les analyses biomécaniques estiment une force de morsure dépassant 35 000 newtons chez l’adulte.',
      en: 'Over thirty partial to nearly complete specimens are known, including exceptional skeletons such as FMNH PR 2081 ("Sue"). Biomechanical studies estimate adult bite forces exceeding 35,000 newtons.',
    },
    curiosity: {
      es: 'Las líneas de crecimiento detenido en sus huesos muestran que experimentaba una fase de rápido crecimiento adolescente entre los 14 y 18 años.',
      fr: 'Les lignes d’arrêt de croissance dans ses os révèlent une poussée de croissance adolescente rapide entre 14 et 18 ans.',
      en: 'Lines of arrested growth in its bones show it underwent a rapid adolescent growth spurt between ages 14 and 18.',
    },
    descriptionYear: 1905,
    scientificSources: [
      'Osborn, H. F. (1905). Tyrannosaurus and other Cretaceous carnivorous dinosaurs. Bull. AMNH 21.',
      'Brochu, C. A. (2003). Osteology of Tyrannosaurus rex. Journal of Vertebrate Paleontology.',
      'Erickson et al. (2004). Gigantism and comparative life-history parameters of tyrannosaurid dinosaurs. Nature.',
    ],
    evidenceStatus: 'active_debate',
    scientificUncertaintyNote: {
      es: 'Evidencia fósil directa de su anatomía y marcas de mordida; persiste debate sobre la extensión exacta de tegumento escamoso frente a posibles filamentos y sobre la proporción entre caza activa y carroñeo.',
      fr: 'Preuves fossiles directes de son anatomie et de morsures ; le débat porte sur l’étendue exacte des écailles versus d’éventuels filaments et sur la part entre chasse active et charognage.',
      en: 'Direct fossil evidence for its anatomy and bite marks; debate remains over the extent of scaly versus filamentous integument and the balance between active hunting and scavenging.',
    },
    quiz: {
      difficulty: 'medium',
      question: {
        es: '¿Qué evidencias permiten afirmar que Tyrannosaurus rex poseía una mordida adaptada a triturar huesos?',
        fr: 'Quels indices montrent que Tyrannosaurus rex avait une morsure capable de broyer des os ?',
        en: 'What evidence shows Tyrannosaurus rex possessed a bite adapted for crushing bone?',
      },
      options: [
        {
          es: 'Dientes gruesos de sección ovalada y marcas profundas en huesos de presas',
          fr: 'Dents épaisses à section ovale et traces profondes sur des os de proies',
          en: 'Thick oval-cross-section teeth and deep gouge marks on prey bones',
        },
        {
          es: 'Un pico córneo sin dientes en la parte anterior del cráneo',
          fr: 'Un bec corné dépourvu de dents à l’avant du crâne',
          en: 'A toothless keratinous beak at the front of the skull',
        },
        {
          es: 'Garras retráctiles curvas en las patas delanteras',
          fr: 'Griffes rétractiles courbes sur les pattes avant',
          en: 'Curved retractile claws on the forelimbs',
        },
        {
          es: 'Mandíbulas articuladas capaces de tragarse presas enteras sin masticar',
          fr: 'Mâchoires articulées permettant d’avaler des proies entières',
          en: 'Hinged jaws capable of swallowing large prey whole',
        },
      ],
      correctIndex: 0,
      explanation: {
        es: 'A diferencia de otros terópodos con dientes aplanados tipo cuchilla, los dientes robustos y redondeados de T. rex resistían enormes tensiones y dejaban fracturas y surcos óseos en ceratopsios y hadrosaurios.',
        fr: 'Contrairement aux théropodes à dents en lame, les dents robustes de T. rex résistaient à d’énormes contraintes et laissaient des fractures dans les os de cératopsiens et d’hadrosaures.',
        en: 'Unlike blade-toothed theropods, T. rex’s thick, rounded teeth withstood immense stress and left deep bone fractures and punctures on ceratopsians and hadrosaurs.',
      },
    },
  },
  {
    id: 'dino_099_patagotitan',
    cardNumber: 99,
    rarity: 'mythic',
    scientificName: 'Patagotitan mayorum',
    commonName: {
      es: 'Patagotitán',
      fr: 'Patagotitan',
      en: 'Patagotitan',
    },
    geologicalPeriod: 'cretaceous',
    epochDetail: {
      es: 'Cretácico Inferior (Albiense)',
      fr: 'Crétacé inférieur (Albien)',
      en: 'Early Cretaceous (Albian)',
    },
    ageMillionYears: '101 Ma',
    diet: 'herbivore',
    lengthMeters: { min: 35, max: 37, isApproximate: true },
    heightMeters: null,
    weightKg: { min: 52000, max: 69000, isApproximate: true },
    habitat: {
      es: 'Llanuras de inundación semiáridas con bosques de coníferas',
      fr: 'Plaines d’inondation semi-arides boisées de conifères',
      en: 'Semi-arid floodplains with conifer woodlands',
    },
    geographicRegion: {
      es: 'Chubut, Patagonia argentina (Formación Cerro Barcino)',
      fr: 'Chubut, Patagonie argentine (formation Cerro Barcino)',
      en: 'Chubut, Argentine Patagonia (Cerro Barcino Formation)',
    },
    continents: ['south_america'],
    educationalSummary: {
      es: 'Saurópodo titanosaurio gigante que figura entre los animales terrestres más pesados conocidos por la ciencia.',
      fr: 'Sauropode titanosaure géant comptant parmi les plus lourds animaux terrestres connus.',
      en: 'Giant titanosaur sauropod ranking among the heaviest terrestrial animals ever known to science.',
    },
    physicalCharacteristics: {
      es: 'Fémures de hasta 2,38 metros de longitud, vértebras dorsales neumáticas aligeradas por sacos aéreos y un cuello extremadamente largo y musculoso.',
      fr: 'Fémurs atteignant 2,38 mètres, vertèbres dorsales pneumatisées allégées par des sacs aériens et cou extrêmement long.',
      en: 'Femora up to 2.38 meters long, pneumatic dorsal vertebrae lightened by air sacs, and an extraordinarily long neck.',
    },
    extendedInfo: {
      es: 'Descrito a partir de más de 150 huesos pertenecientes al menos a seis individuos adultos jóvenes hallados en el yacimiento La Flecha. Su preservación múltiple ofrece una muestra anatómica mucho más completa que la de otros titanosaurios gigantes.',
      fr: 'Décrit à partir de plus de 150 ossements appartenant à au moins six jeunes adultes découverts à La Flecha. Cette préservation multiple offre une anatomie bien mieux connue que chez d’autres géants.',
      en: 'Described from over 150 bones representing at least six young adult individuals from the La Flecha quarry, providing far better skeletal coverage than most giant titanosaurs.',
    },
    curiosity: {
      es: 'Los seis individuos murieron en el mismo sitio en distintos episodios de inundación, no necesariamente en un único evento catastrófico.',
      fr: 'Les six individus sont morts au même endroit lors de plusieurs épisodes de crue distincts plutôt qu’en une seule catastrophe.',
      en: 'The six individuals died at the same site across separate flood events rather than a single catastrophic event.',
    },
    descriptionYear: 2017,
    scientificSources: [
      'Carballido et al. (2017). A new giant titanosaur sheds light on body mass evolution among sauropod dinosaurs. Proc. R. Soc. B.',
      'Otero et al. (2020). Appendicular osteology of Patagotitan mayorum. Cretaceous Research.',
    ],
    evidenceStatus: 'estimated_partial',
    scientificUncertaintyNote: {
      es: 'Longitud y masa son estimaciones obtenidas mediante circunferencia femoral y modelos volumétricos 3D; no se ha recuperado el cráneo completo ni la punta de la cola, y la altura de postura depende de la inclinación cervical.',
      fr: 'La longueur et la masse sont des estimations tirées du fémur et de modèles 3D ; le crâne complet et l’extrémité de la queue manquent, et la hauteur dépend de la posture du cou.',
      en: 'Length and mass are estimates from femoral circumference and 3D volumetric models; a complete skull and tail tip are unknown, and standing height depends on neck posture.',
    },
    quiz: {
      difficulty: 'medium',
      question: {
        es: '¿Por qué Patagotitan mayorum aporta información más sólida que otros titanosaurios gigantes como Argentinosaurus?',
        fr: 'Pourquoi Patagotitan mayorum fournit-il des données plus solides que d’autres titanosaures géants ?',
        en: 'Why does Patagotitan mayorum provide stronger anatomical data than many other giant titanosaurs?',
      },
      options: [
        {
          es: 'Se recuperaron más de 150 huesos de al menos seis individuos en un mismo yacimiento',
          fr: 'Plus de 150 os issus d’au moins six individus ont été retrouvés sur un même site',
          en: 'Over 150 bones from at least six individuals were recovered at a single site',
        },
        {
          es: 'Se encontró un ejemplar congelado con órganos internos intactos',
          fr: 'Un spécimen congelé avec organes internes a été découvert',
          en: 'A frozen specimen with intact internal organs was found',
        },
        {
          es: 'Es el único saurópodo del que se conoce un cráneo completo con piel',
          fr: 'C’est le seul sauropode connu avec un crâne complet et de la peau',
          en: 'It is the only sauropod known from a complete skull with skin',
        },
        {
          es: 'Poseía placas óseas idénticas a las de los estegosaurios',
          fr: 'Il possédait des plaques osseuses identiques aux stégosaures',
          en: 'It possessed bony plates identical to stegosaurs',
        },
      ],
      correctIndex: 0,
      explanation: {
        es: 'Muchos titanosaurios gigantes se conocen por muy pocos huesos aislados; en cambio, el yacimiento de Patagotitan conservó gran parte del esqueleto postcraneal repetido en varios individuos.',
        fr: 'Beaucoup de titanosaures géants ne sont connus que par quelques os isolés, alors que Patagotitan a livré l’essentiel du squelette postcrânien sur plusieurs individus.',
        en: 'Most giant titanosaurs are known from sparse remains, whereas Patagotitan preserved most of the postcranial skeleton across multiple individuals.',
      },
    },
  },
  {
    id: 'dino_100_archaeopteryx',
    cardNumber: 100,
    rarity: 'mythic',
    scientificName: 'Archaeopteryx lithographica',
    commonName: {
      es: 'Arqueópterix',
      fr: 'Archéoptéryx',
      en: 'Archaeopteryx',
    },
    geologicalPeriod: 'jurassic',
    epochDetail: {
      es: 'Jurásico Superior (Titoniense)',
      fr: 'Jurassique supérieur (Tithonien)',
      en: 'Late Jurassic (Tithonian)',
    },
    ageMillionYears: '150–148 Ma',
    diet: 'carnivore',
    lengthMeters: { min: 0.45, max: 0.55, isApproximate: true },
    heightMeters: null,
    weightKg: { min: 0.5, max: 1.0, isApproximate: true },
    habitat: {
      es: 'Archipiélago de islas áridas y lagunas hipersalinas tropicales',
      fr: 'Archipel d’îles arides et lagunes tropicales hypersalines',
      en: 'Archipelago of arid islands and tropical hypersaline lagoons',
    },
    geographicRegion: {
      es: 'Baviera, Alemania (Calizas litográficas de Solnhofen)',
      fr: 'Bavière, Allemagne (calcaires lithographiques de Solnhofen)',
      en: 'Bavaria, Germany (Solnhofen Plattenkalk)',
    },
    continents: ['europe'],
    educationalSummary: {
      es: 'Dinosaurio avialano clave en la historia de la biología evolutiva por combinar rasgos anatómicos de terópodos no avianos y de aves primitivas.',
      fr: 'Dinosaure avialien majeur de l’histoire évolutive combinant des traits de théropodes non aviens et d’oiseaux primitifs.',
      en: 'Key avialan dinosaur in evolutionary biology combining anatomical traits of non-avian theropods and early birds.',
    },
    physicalCharacteristics: {
      es: 'Alas con plumas de vuelo asimétricas bien preservadas, fúrcula, mandíbulas con pequeños dientes cónicos, tres dedos con garras libres en las manos y cola ósea larga.',
      fr: 'Ailes munies de rémiges asymétriques, furcula, mâchoires pourvues de petites dents coniques, trois doigts griffus libres et longue queue osseuse.',
      en: 'Wings bearing asymmetric flight feathers, a furcula, toothed jaws, three clawed manual digits, and a long bony tail.',
    },
    extendedInfo: {
      es: 'Desde el hallazgo del primer esqueleto en 1861 —apenas dos años después de «El origen de las especies» de Darwin— se han documentado alrededor de una docena de ejemplares en Solnhofen.',
      fr: 'Depuis la découverte du premier squelette en 1861 — deux ans après « L’Origine des espèces » — environ une douzaine de spécimens ont été décrits à Solnhofen.',
      en: 'Since the first skeleton was discovered in 1861—just two years after Darwin’s Origin of Species—around a dozen specimens have been documented from Solnhofen.',
    },
    curiosity: {
      es: 'Su nombre significa «pluma antigua», porque el primer fósil atribuido en 1861 fue una única pluma aislada antes de hallarse el primer esqueleto.',
      fr: 'Son nom signifie « plume antique », car le premier fossile décrit en 1861 était une plume isolée.',
      en: 'Its name means "ancient feather" because the very first fossil assigned to it in 1861 was a single isolated feather.',
    },
    descriptionYear: 1861,
    scientificSources: [
      'von Meyer, H. (1861). Archaeopteryx lithographica aus dem lithographischen Schiefer von Solnhofen.',
      'Wellnhofer, P. (2009). Archaeopteryx: The Icon of Evolution.',
      'Voeten et al. (2018). Wing bone geometry reveals active flight in Archaeopteryx. Nature Communications.',
    ],
    evidenceStatus: 'active_debate',
    scientificUncertaintyNote: {
      es: 'Las impresiones de plumas están respaldadas por fósiles directos excepcionales; sigue en debate su capacidad exacta de vuelo activo frente al planeo y su posición filogenética precisa entre avialanos y deinonicosaurios.',
      fr: 'Les empreintes de plumes sont directement fossiles ; sa capacité exacte de vol battu versus planeur et sa position exacte entre avialiens et deinonychosaures restent débattues.',
      en: 'Feather impressions are directly preserved in the rock; exact powered flight versus gliding efficiency and its precise phylogenetic position remain actively debated.',
    },
    quiz: {
      difficulty: 'hard',
      question: {
        es: '¿Qué combinación de rasgos convierte a Archaeopteryx en un fósil transicional fundamental entre terópodos no avianos y aves modernas?',
        fr: 'Quelle combinaison de traits fait d’Archaeopteryx un fossile transitionnel clé entre théropodes et oiseaux ?',
        en: 'Which combination of features makes Archaeopteryx a key transitional fossil between non-avian theropods and modern birds?',
      },
      options: [
        {
          es: 'Plumas de vuelo asimétricas junto a dientes, dedos con garras y cola ósea larga',
          fr: 'Rémiges asymétriques associées à des dents, des doigts griffus et une longue queue osseuse',
          en: 'Asymmetric flight feathers alongside teeth, clawed fingers, and a long bony tail',
        },
        {
          es: 'Membranas de piel sin plumas sustentadas por un cuarto dedo alargado',
          fr: 'Membranes de peau sans plumes soutenues par un quatrième doigt allongé',
          en: 'Featherless skin membranes supported by an elongated fourth finger',
        },
        {
          es: 'Quilla esternal enorme y pico desdentado idéntico al de las aves actuales',
          fr: 'Bréchet massif et bec sans dents identique aux oiseaux modernes',
          en: 'A massive keeled sternum and toothless beak identical to modern birds',
        },
        {
          es: 'Aletas hidrodinámicas y cráneo sin aberturas temporales',
          fr: 'Nageoires hydrodynamiques et crâne dépourvu de fosses temporales',
          en: 'Hydrodynamic flippers and an anapsid skull lacking temporal openings',
        },
      ],
      correctIndex: 0,
      explanation: {
        es: 'Archaeopteryx conserva caracteres ancestrales de dinosaurio terópodo (dientes, garras en las manos y cola vertebral larga) junto con plumas asimétricas y fúrcula propias del linaje aviar.',
        fr: 'Archaeopteryx conserve des traits ancestraux de théropode (dents, griffes manuelles, longue queue osseuse) tout en présentant des rémiges asymétriques et une furcula.',
        en: 'Archaeopteryx retains ancestral theropod traits (teeth, clawed fingers, long bony tail) alongside asymmetric flight feathers and a furcula.',
      },
    },
  },
];

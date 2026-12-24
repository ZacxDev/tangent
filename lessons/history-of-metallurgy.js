// Lesson: history-of-metallurgy. Schema: lesson-data.js. Registers into window.lessonData (initialised there).
window.lessonData['history-of-metallurgy'] = {
  title: 'How humans mastered metal',
  minutes: 14,
  scenario: {
    name: 'Tara’s furnaces at the open-air museum',
    setup: 'Tara, a fictional experimental archaeologist, rebuilds ancient furnaces at an open-air museum and works through metal history one furnace at a time, with real ore and charcoal. Tara and her batches are illustrative; the dates, sites and temperatures come from the cited sources.',
  },
  interactives: {
    'hm-chain': {
      type: 'sorter',
      prompt: 'Tara has six starting materials. Sort each by what it takes to get usable metal out of it. Guess first; a wrong guess shows the reason.',
      buckets: [
        { id: 'native', label: 'Already metal: just hammer it' },
        { id: 'smelt', label: 'Smelt it in a charcoal fire' },
        { id: 'electric', label: 'Needs electricity' },
      ],
      items: [
        { id: 'gold', text: 'A gold nugget from a stream', bucket: 'native', why: 'Gold barely reacts with oxygen, so it turns up as metal. People hammered it long before anyone smelted anything.' },
        { id: 'meteor', text: 'A lump of iron from a fallen meteorite', bucket: 'native', why: 'Iron meteorites are ready-made iron–nickel metal. The oldest known iron objects, beads from Egypt of about 3300 BCE, were hammered from it.' },
        { id: 'malachite', text: 'Green malachite, a copper ore', bucket: 'smelt', why: 'Copper is bonded to oxygen in malachite, but a modest reducing fire frees it. Copper ores were among the first ever smelted.' },
        { id: 'cassiterite', text: 'Black cassiterite, a tin ore', bucket: 'smelt', why: 'Cassiterite is tin oxide. Heated with charcoal it gives up its oxygen and leaves tin metal.' },
        { id: 'haematite', text: 'Red haematite, an iron ore', bucket: 'smelt', why: 'Iron grips oxygen harder than copper does, but a hot, strongly reducing charcoal fire still frees it, as a solid spongy bloom.' },
        { id: 'bauxite', text: 'Bauxite, an aluminium ore', bucket: 'electric', why: 'Aluminium holds oxygen so tightly that no charcoal fire can free it. Cheap aluminium came only with [[electrolysis]], from 1886.' },
      ],
      observe: 'The order of history follows how tightly each metal holds oxygen. Gold and meteoritic iron needed no chemistry; copper and tin gave way to a modest charcoal fire; iron ore needed a hotter, more reducing one; aluminium had to wait for electricity.',
      note: 'Simplified: real ores also contain sulphur, silica and other elements that change how they are smelted.',
    },
    'hm-carbon': {
      type: 'simulator',
      prompt: 'Tara’s bloomery tops out at about 1200 °C. Change how much carbon the iron holds and find a mix she could actually pour as a liquid. Watch the other readings as you go.',
      inputs: [
        { id: 'carbon', label: 'Carbon in the iron', min: 0, max: 4.3, step: 0.1, value: 0.1, decimals: 1, unit: '%' },
      ],
      outputs: [
        { id: 'melt', label: 'Fully liquid above (°C)', format: 'number', decimals: 0 },
        { id: 'hardSlow', label: 'Hardness, cooled slowly', format: 'number', decimals: 0, max: 100 },
        { id: 'hardQuench', label: 'Hardness, quenched in water', format: 'number', decimals: 0, max: 100 },
        { id: 'tough', label: 'Toughness, cooled slowly', format: 'number', decimals: 0, max: 100 },
      ],
      // Rounded shape of real Fe–C behaviour (sources in reports/history-of-metallurgy.md):
      // melt = liquidus, 1537 − 88·C for steel up to 1 % C and the foundry rule 1569 − 97.3·C from
      // 2 % C (4.3 % → ~1150 °C eutectic), joined linearly; hardness ≈ Vickers ÷ 9 (slow-cooled
      // ferrite–pearlite ~80–280 HV, white cast iron ~400–550 HV; a practical water quench of plain
      // carbon iron barely hardens below ~0.15 % C (too little carbon, low hardenability), then
      // rises steeply to the martensite plateau near 0.6–0.8 % C; quenching cast iron (> 2.1 %) was
      // not practised, so that end just holds the plateau); toughness is a relative impact-energy shape.
      compute: v => {
        const lerp = (points, x) => {
          for (let i = 1; i < points.length; i += 1) {
            const [x0, y0] = points[i - 1];
            const [x1, y1] = points[i];
            if (x <= x1) return y0 + (y1 - y0) * (x - x0) / (x1 - x0);
          }
          return points[points.length - 1][1];
        };
        const c = Math.min(4.3, Math.max(0, v.carbon));
        const melt = c <= 1 ? 1537 - 88 * c : c >= 2 ? 1569 - 97.3 * c : lerp([[1, 1449], [2, 1374.4]], c);
        return {
          melt: Math.round(melt / 10) * 10,
          hardSlow: lerp([[0, 9], [0.1, 11], [0.2, 13], [0.4, 18], [0.8, 24], [2.1, 31], [2.2, 44], [4.3, 61]], c),
          hardQuench: lerp([[0, 10], [0.1, 20], [0.2, 35], [0.3, 50], [0.45, 68], [0.6, 84], [0.8, 93], [2.1, 96], [4.3, 96]], c),
          tough: lerp([[0, 100], [0.2, 85], [0.4, 55], [0.6, 35], [0.8, 20], [1.2, 12], [2.1, 8], [2.2, 3], [4.3, 2]], c),
        };
      },
      goal: { output: 'melt', atMost: 1200 },
      solution: { carbon: 4 },
      predict: {
        prompt: 'Tara’s furnace cannot reach iron’s 1538 °C melting point. What could still let her pour liquid iron?',
        options: ['Pump the bellows harder until it melts', 'Let the iron soak up a lot of carbon', 'Quench it in water first'],
      },
      observe: 'Near 4 per cent carbon the iron melts around 1150 to 1200 °C, so it pours: that is cast iron. But its toughness collapses. Notice too that carbon alone hardens slowly cooled iron only modestly; the big jump needs enough carbon and a quench together.',
      note: 'A toy model with the rough shape of real iron–carbon behaviour, rounded from published data. Hardness is relative; real values also depend on section size, quench speed, tempering and other elements.',
    },
  },
  glossary: {
    smelting: { term: 'Smelting', def: 'Getting metal out of ore by heating it with a reducing agent such as charcoal. The oxygen in the ore binds to the carbon and leaves, setting the metal free.', source: { label: 'Wikipedia, Smelting', url: 'https://en.wikipedia.org/wiki/Smelting' } },
    'native-metal': { term: 'Native metal', def: 'Metal that occurs in nature already as metal, not combined with other elements. Native copper is one example, and prehistoric people used it.', source: { label: 'Wikipedia, Native copper', url: 'https://en.wikipedia.org/wiki/Native_copper' } },
    reducing: { term: 'Reducing fire', def: 'A fire that burns without enough oxygen to burn its fuel completely. Charcoal, which is rich in carbon, makes this kind of fire, and smelting needs it.', source: { label: 'Penn Museum, Expedition: Fuel for the Metal Worker', url: 'https://www.penn.museum/sites/expedition/fuel-for-the-metal-worker/' } },
    crucible: { term: 'Crucible', def: 'A container in which metals or other materials are melted or heated to very high temperatures. Crucibles were traditionally made of clay.', source: { label: 'Wikipedia, Crucible', url: 'https://en.wikipedia.org/wiki/Crucible' } },
    slag: { term: 'Slag', def: 'The waste left over from smelting ore, made mainly of metal oxides and silica (silicon dioxide).', source: { label: 'Wikipedia, Slag', url: 'https://en.wikipedia.org/wiki/Slag' } },
    bloomery: { term: 'Bloomery', def: 'An early charcoal-burning furnace for smelting iron. It runs at around 1200 °C, below iron’s melting point, so the iron forms as a solid lump instead of a liquid.', source: { label: 'Föll, Iron, Steel and Swords: smelting iron (Kiel University)', url: 'https://www.tf.uni-kiel.de/matwis/amat/iss/kap_a/backbone/ra_2_2.html' } },
    bloom: { term: 'Bloom', def: 'The porous mass of iron and slag that a bloomery produces. Smiths beat it with heavy hammers to close up the holes and drive out the slag.', source: { label: 'Wikipedia, Bloomery', url: 'https://en.wikipedia.org/wiki/Bloomery' } },
    'wrought-iron': { term: 'Wrought iron', def: 'Iron with almost no carbon, about 0.1 per cent or less, made by hammering together the lumps of iron in a bloom. “Wrought” is an old word for “worked”.', source: { label: 'Föll, Iron, Steel and Swords: some definitions (Kiel University)', url: 'https://www.tf.uni-kiel.de/matwis/amat/iss/kap_2/backbone/r2_3_1.html' } },
    'cast-iron': { term: 'Cast iron', def: 'An iron alloy with more than about 2 per cent carbon, plus other elements. The carbon lowers its melting point, so it can be poured into moulds, but it is brittle.', source: { label: 'Föll, Iron, Steel and Swords: cast iron (Kiel University)', url: 'https://www.tf.uni-kiel.de/matwis/amat/iss/kap_9/backbone/r9_5_1.html' } },
    quench: { term: 'Quench', def: 'To cool hot metal very fast. Quenching steel produces martensite, an extremely hard form of it.', source: { label: 'Föll, Iron, Steel and Swords: martensite (Kiel University)', url: 'https://www.tf.uni-kiel.de/matwis/amat/iss/kap_8/backbone/r8_4_1.html' } },
    temper: { term: 'Temper', def: 'To reheat hardened steel gently. Tempering normally lowers hardness a little and makes the steel tougher and less brittle.', source: { label: 'Wikipedia, Tempering (metallurgy)', url: 'https://en.wikipedia.org/wiki/Tempering_(metallurgy)' } },
    'pig-iron': { term: 'Pig iron', def: 'The iron that comes out of a blast furnace, with about 4 per cent carbon (typically 3.8 to 4.7). It is brittle, so most of it is refined into steel.', source: { label: 'Wikipedia, Pig iron', url: 'https://en.wikipedia.org/wiki/Pig_iron' } },
    'blast-furnace': { term: 'Blast furnace', def: 'A smelting furnace, mainly for iron, with air blown in under pressure. Molten metal and slag are tapped from the bottom.', source: { label: 'Wikipedia, Blast furnace', url: 'https://en.wikipedia.org/wiki/Blast_furnace' } },
    carburize: { term: 'Carburize', def: 'To heat iron in contact with a carbon source such as charcoal so carbon soaks into the surface. After a quench, that carbon-rich skin is hard while the core stays tough.', source: { label: 'Wikipedia, Carburizing', url: 'https://en.wikipedia.org/wiki/Carburizing' } },
    electrolysis: { term: 'Electrolysis', def: 'Using an electric current to split a compound. In 1886 Hall and Héroult, working separately, used it to free aluminium from its oxide dissolved in molten cryolite, making commercial production possible.', source: { label: 'Science History Institute, Paul Héroult and Charles M. Hall', url: 'https://sciencehistory.org/historical-profile/paul-heroult-and-charles-m-hall' } },
  },
  concepts: [
    {
      id: 'hm-ore',
      title: 'From rock to metal',
      takeaway: 'Most metal is locked in ore, bonded to oxygen. Smelting uses carbon monoxide from charcoal to take the oxygen away; the tighter a metal holds oxygen, the harder that is.',
      hook: 'Iron ore is far more common than copper ore or gold, yet people worked gold and copper for thousands of years before anyone made iron. Before Tara lights a furnace: what would make the rarer metals come first?',
      activity: { id: 'hm-chain', placement: 'before-explain' },
      explain: [
        'A few metals turn up already as metal. From around ten thousand years ago people hammered [[native copper|native-metal]] into beads, and learned that heating hammered metal, called annealing, softens it again so it does not crack.',
        'Most metal is locked in ore, bonded to oxygen. **[[Smelting|smelting]]** takes the oxygen away. Charcoal burning in a starved fire makes carbon monoxide gas, which pulls oxygen from the ore. Copper gives it up easily; iron needs a hotter, more [[reducing]] fire.',
        'The earliest securely dated copper smelting is at Belovode in Serbia, about 5000 BCE. Some researchers argue for earlier smelting in southwest Asia.',
      ],
      analogy: 'Smelting is a tug-of-war over oxygen. Carbon monoxide wins it from copper easily, from iron only when the fire is hot and smoky, and never from aluminium. Temperature and gas mix decide each contest.',
      visual: { panel: 0, caption: 'A charcoal furnace with bellows, lumps of ore and a dish of small metal beads: smelting turns ore into metal. An illustration, not a reconstruction of any real site.' },
      sources: [
        { label: 'Roberts, Thornton & Pigott (2009), Development of metallurgy in Eurasia', url: 'https://doi.org/10.1017/S0003598X00099312' },
        { label: 'Radivojević et al. (2010), On the origins of extractive metallurgy', url: 'https://doi.org/10.1016/j.jas.2010.06.012' },
        { label: 'Föll, Iron, Steel and Swords: smelting iron (Kiel University)', url: 'https://www.tf.uni-kiel.de/matwis/amat/iss/kap_a/backbone/ra_2_2.html' },
        { label: 'Rehren et al. (2013), 5,000-year-old Egyptian iron beads made from meteoritic iron', url: 'https://doi.org/10.1016/j.jas.2013.06.002' },
      ],
      example: {
        title: 'Tara smelts green malachite',
        steps: [
          { text: 'Tara packs crushed malachite and charcoal into a clay [[crucible]] and blows air in with bellows. The charcoal burns, but with too little air to burn fully, so it makes carbon monoxide.' },
          { text: 'The carbon monoxide takes oxygen from the copper mineral and leaves as carbon dioxide. She keeps the fuel piled over the ore: with too much air, the copper would just re-oxidise.' },
          { text: 'Above 1085 °C, copper’s melting point, the freed copper gathers as droplets in the glassy waste, the [[slag]]. She crushes the slag, picks out the beads and melts them together.' },
          { text: 'Tara’s reasoning: the same fire would turn iron ore mostly into slag, not metal. Iron holds its oxygen harder, so it needs a hotter, smokier fire, and even then it will not melt.' },
        ],
      },
      check: {
        prompt: 'In Tara’s crucible, what actually takes the oxygen away from the copper ore?',
        options: [
          { text: 'Carbon monoxide gas made by the smouldering charcoal.', correct: true, feedback: 'Yes. Burning charcoal in a starved fire makes carbon monoxide, which pulls oxygen from the ore and leaves as carbon dioxide. The copper is what remains.' },
          { text: 'The heat melts the ore, and the metal drips out of the rock.', misconception: 'Smelting is just melting', feedback: 'Tempting, because the copper does end up molten. But in the ore the copper is chemically bonded to oxygen. Melting alone does not break that bond; a partner that takes the oxygen does.' },
          { text: 'Carbon from the charcoal turns into copper.', misconception: 'The fuel becomes the metal', feedback: 'Fuel cannot change into another element. All the copper was already in the ore, bonded to oxygen; the carbon only carries the oxygen away as gas.' },
          { text: 'Plenty of fresh air blown straight onto the ore.', misconception: 'More air always helps', feedback: 'Air is needed to burn the charcoal, but oxygen reaching the hot copper re-oxidises it. Smelters kept fuel piled over the ore so the gas around it stayed reducing.' },
        ],
      },
      retry: {
        prompt: 'Why did gold and copper objects come thousands of years before iron tools, even though iron ore is more common?',
        options: [
          { text: 'Gold and copper need little or no smelting; iron needs a hotter fire.', correct: true, feedback: 'Yes. The order follows chemistry and furnace skill: metal that needs no smelting came first, then metal that gives up oxygen easily.' },
          { text: 'Iron ore was too rare for early people to find.', misconception: 'Iron came late because its ore is rare', feedback: 'Iron ore is one of the most widespread ores on Earth. The obstacle was getting the metal out, not finding the rock.' },
          { text: 'Iron melts at a lower temperature than copper, so early iron tools were useless.', misconception: 'Iron melts easily', feedback: 'It is the other way round. Iron melts at 1538 °C, far above copper’s 1085 °C, which is part of why it came later.' },
          { text: 'Early people only wanted ornaments, not tools.', misconception: 'Iron came late for lack of interest', feedback: 'Copper was used for tools and weapons long before iron. What held iron back was the harder chemistry, not a lack of demand.' },
        ],
      },
      trails: [
        {
          id: 'hm-ore-charcoal',
          q: 'Why did smelters burn charcoal instead of ordinary wood?',
          a: 'Charcoal is wood charred to burn off most of what isn’t carbon. Charcoal made at about 500 °C is roughly 80 to 85 per cent carbon. It burns hotter than wood, and all that carbon gives a reducing fire, which smelting needs.',
          sources: [{ label: 'Penn Museum, Expedition: Fuel for the Metal Worker', url: 'https://www.penn.museum/sites/expedition/fuel-for-the-metal-worker/' }, { label: 'Föll, Iron, Steel and Swords: smelting science, charcoal (Kiel University)', url: 'https://www.tf.uni-kiel.de/matwis/amat/iss/kap_a/illustr/sa_2_1b.html' }],
        },
        {
          id: 'hm-ore-old-copper',
          q: 'Did people outside Eurasia also work copper this early?',
          a: 'Yes. Around Lake Superior, Archaic Native American societies made heavy copper tools, a tradition called the Old Copper Complex. Wood and cordage still attached to copper artifacts give radiocarbon dates of about 8,500 to 3,600 years ago. The study’s lead author suggests copper working there began at least 9,500 years ago. That makes it among the oldest known metalworking traditions.',
          sources: [{ label: 'Pompeani et al. (2021), On the timing of the Old Copper Complex in North America', url: 'https://doi.org/10.1017/RDC.2021.7' }, { label: 'Archaeology magazine (2021), Native American copper use re-dated', url: 'https://archaeology.org/news/2021/03/22/210322-old-copper-culture/' }],
        },
        {
          id: 'hm-ore-meteor-dagger',
          q: 'How did Egyptians have iron before they could smelt it?',
          a: 'They used iron from meteorites, which arrive as ready-made metal rich in nickel. In 2016 Daniela Comelli’s team analysed the iron dagger blade from Tutankhamun’s tomb (he reigned 1332–1323 BCE) and found over 10 per cent nickel, plus cobalt. Iron smelted from ore before the 1800s has under 4 per cent nickel, so the blade was hammered from meteorite metal.',
          sources: [{ label: 'Eos (2016), Pharaoh’s iron dagger made from a meteorite, study confirms', url: 'https://eos.org/articles/pharaohs-iron-dagger-made-from-a-meteorite-study-confirms' }],
        },
      ],
    },
    {
      id: 'hm-alloy',
      title: 'Alloys and the tin problem',
      takeaway: 'A little of a second element jams the slipping layers of a metal and hardens it. Tin bronze was worth importing tin across thousands of kilometres.',
      hook: 'Tara’s cast copper axe bends on the first log. A trader offers tin, a soft grey metal mined far away. Add a little of one soft metal to another, and the blade comes out much harder. How can two soft metals make a hard one?',
      explain: [
        'Pure copper is soft because its atoms sit in orderly layers that slip past each other when struck. Tin atoms are a different size; mixed in, they jam the layers, so the **alloy** resists bending. Hammering the cold bronze jams them further.',
        'The first alloys were probably accidents of ore. Arsenic-rich copper ores gave harder arsenical copper, and a tin bronze foil from Pločnik, Serbia, about 4650 BCE, was smelted from mixed copper–tin ore.',
        'Tin ore is rare, so bronze meant trade. The Uluburun shipwreck, about 1320 BCE, carried some ten tonnes of copper and one of tin. A third of that tin came from Central Asia.',
      ],
      analogy: 'Think of a stack of glass sheets that slide over each other easily. Sprinkle a little grit between them and they catch. Tin atoms are the grit in copper’s slipping layers.',
      visual: { panel: 1, caption: 'A crucible pours molten metal into a stone mould while a blade cools in a water trough: casting, then heat treatment. An illustration, not a record of any one workshop.' },
      sources: [
        { label: 'Radivojević et al. (2013), Tainted ores and the rise of tin bronzes in Eurasia', url: 'https://doi.org/10.1017/S0003598X0004984X' },
        { label: 'Powell et al. (2022), Tin from the Uluburun shipwreck', url: 'https://doi.org/10.1126/sciadv.abq3766' },
      ],
      example: {
        title: 'Tara casts a bronze axe',
        steps: [
          { text: 'Tara wants an axe that holds an edge without snapping. She weighs out about ten parts copper to one part tin, a common mix in Bronze Age tools.' },
          { text: 'Tin melts at only 232 °C and dissolves into the molten copper. The mix stays liquid to a lower temperature than pure copper, so it fills the stone mould more cleanly.' },
          { text: 'Once the axe has cooled, she hammers the edge cold. Each blow jams the layers further, so the edge gets harder. If it starts to crack, annealing softens it again.' },
          { text: 'Why not much more tin? Around a fifth tin or more, bronze turns hard but brittle: good for ringing bells, bad for an axe. Hardness and toughness pull against each other.' },
        ],
      },
      check: {
        prompt: 'Why is Tara’s bronze axe harder than her copper one?',
        options: [
          { text: 'Tin atoms jam the slipping layers of copper atoms.', correct: true, feedback: 'Yes. Foreign atoms of a different size make it harder for the layers to slide, so the metal resists bending and dents.' },
          { text: 'Tin is a harder metal, so it lends copper its hardness.', misconception: 'An alloy averages its ingredients', feedback: 'Tempting, but tin is softer than copper. The hardness comes from mixing: the odd-sized atoms disrupt the layers. An alloy is not an average of its parts.' },
          { text: 'Bronze melts at a higher temperature, which makes it stronger.', misconception: 'Higher melting means harder', feedback: 'Bronze actually stays liquid to a lower temperature than copper, which helped casting. Melting point and hardness are different properties.' },
          { text: 'Bronze is copper mixed with iron, the harder metal.', misconception: 'Bronze contains iron', feedback: 'Bronze is copper with tin, or earlier with arsenic. Iron smelting came later and needed a hotter, different process.' },
        ],
      },
      retry: {
        prompt: 'The Pločnik bronze foil, about 4650 BCE, was smelted from ore that held both copper and tin. What does that suggest?',
        options: [
          { text: 'Early alloys may have come from mixed ores, before mixing on purpose.', correct: true, feedback: 'Yes. The ore chemistry made the alloy. Deliberate recipes, like ten parts copper to one of tin, came later and needed traded tin.' },
          { text: 'Bronze was invented once, in one place, and then spread out from there.', misconception: 'One inventor, one moment', feedback: 'Pločnik is far from the Near East and much earlier than its bronzes, which complicates any single-origin story. Bronze making had several beginnings.' },
          { text: 'Long-distance tin trade already ran across Eurasia by then.', misconception: 'Early bronze proves tin trade', feedback: 'The point is the reverse: local mixed ore made this bronze, so no tin trade was needed. Long-distance tin trade is clearly shown much later, as at Uluburun.' },
          { text: 'An alloy can only be made by melting two pure metals together.', misconception: 'Alloys need pure ingredients', feedback: 'Smelting a mixed ore puts both metals into the melt at once. That is how arsenical copper and the earliest tin bronzes were made.' },
        ],
      },
      trails: [
        {
          id: 'hm-alloy-uluburun-tin',
          q: 'Where did the Uluburun ship’s tin come from?',
          a: 'Powell and colleagues (2022) traced the tin ingots using lead isotopes, trace elements and tin isotopes. About a third came from ores in Central Asia, in today’s Uzbekistan and Tajikistan. The other two-thirds came from Turkey’s Taurus Mountains: stream tin and leftover low-grade ore at deposits already heavily mined in the Early Bronze Age.',
          sources: [{ label: 'Powell et al. (2022), Tin from the Uluburun shipwreck', url: 'https://doi.org/10.1126/sciadv.abq3766' }, { label: 'Washington University in St. Louis news (2022), Uluburun shipwreck findings', url: 'https://source.washu.edu/2022/11/findings-from-2000-year-old-uluburun-shipwreck-reveal-complex-trade-network/' }],
        },
        {
          id: 'hm-alloy-bell-metal',
          q: 'Why does bell metal use more tin than tool bronze?',
          a: 'Bell founders generally use about 20 per cent tin, with recipes ranging from 20 to 26 per cent. More tin makes a bell ring for longer after each strike. A bell is struck, not bent or sharpened, so it doesn’t need the toughness an axe does.',
          sources: [{ label: 'National Bell Festival, What is bronze?', url: 'https://www.bells.org/blog/what-bronze' }],
        },
      ],
    },
    {
      id: 'hm-iron',
      title: 'Iron: the carbon dial',
      takeaway: 'Carbon decides what iron becomes: almost none gives soft wrought iron, a little gives steel that quenching can harden, about four per cent gives brittle cast iron that pours.',
      hook: 'Tara’s [[bloomery]] runs hotter than any copper furnace, yet the iron never melts; it comes out as a glowing, slaggy sponge. Ancient Chinese founders poured liquid iron into moulds at heats a bloomery could reach. What was different about their iron?',
      activity: { id: 'hm-carbon', placement: 'before-explain' },
      explain: [
        'A bloomery frees iron as a solid sponge, far below iron’s 1538 °C melting point, and smiths hammer the slag out. That **[[wrought iron|wrought-iron]]** has almost no carbon: tough but soft. Iron holding about 4 per cent carbon melts near 1150 °C and pours: **[[cast iron|cast-iron]]**, but brittle.',
        '**Steel** sits between, under about 2 per cent carbon. Carbon alone hardens slowly cooled steel only modestly. **[[Quenching|quench]]** red-hot steel traps the carbon in a strained crystal that is very hard but brittle, so smiths **[[temper]]** it with gentle reheating.',
        'Iron probably did not spread because it was harder: reliable quench-hardening came later, and iron ore is almost everywhere. China cast iron on a large scale from about the 5th century BCE.',
      ],
      analogy: 'Carbon is iron’s tuning dial. Turn it up and iron melts cooler and can be quenched harder, but grows more brittle. Quenching cashes in the carbon; tempering hands a little back for toughness.',
      sources: [
        { label: 'Liu & Wood (2025), Bloomery iron, cast iron, China and the West', url: 'https://doi.org/10.11141/ia.69.14' },
        { label: 'Erb-Satullo (2019), The innovation and adoption of iron in the ancient Near East', url: 'https://doi.org/10.1007/s10814-019-09129-6' },
        { label: 'Krauss (1999), Martensite in steel: strength and structure', url: 'https://doi.org/10.1016/S0921-5093(99)00288-9' },
      ],
      example: {
        title: 'Tara follows the carbon',
        steps: [
          { text: 'Tara’s [[bloom]] holds well under half a per cent carbon, mixed with slag. She hammers it white-hot; the slag is still runny, so the blows squeeze it out and weld the iron together.' },
          { text: 'She packs a bar in charcoal and holds it red-hot for hours. Carbon soaks in from the surface, giving the bar a skin of steel around a soft iron core.' },
          { text: 'She quenches it in water. The steel skin turns very hard; the low-carbon core barely changes. Her reasoning: hardening needs carbon and a quench together, as the simulator showed.' },
          { text: 'Glass-hard steel can snap, so she reheats it gently, to a few hundred degrees. That tempering gives up a little hardness for a lot of toughness.' },
        ],
      },
      check: {
        prompt: 'Why could ancient Chinese founders pour liquid iron when Tara’s bloomery, at similar heat, could not?',
        options: [
          { text: 'Their iron held about 4% carbon, which melts near 1150 °C.', correct: true, feedback: 'Yes. Carbon is the dial: near 4 per cent it lets iron melt hundreds of degrees below pure iron. The price is brittleness, as the simulator showed.' },
          { text: 'Their furnaces reached pure iron’s melting point of 1538 °C.', misconception: 'Liquid iron needs 1538 °C', feedback: 'Tempting, since pure iron does need 1538 °C. But their iron was not pure: its carbon let it melt near 1150 °C.' },
          { text: 'Cast iron is purer iron, and purer iron melts more easily.', misconception: 'Cast iron is purer', feedback: 'It is the other way round. Cast iron carries far more carbon than wrought iron, and that carbon is what lowers its melting point.' },
          { text: 'They guarded a secret recipe, like the Hittite iron monopoly.', misconception: 'A secret monopoly explains iron', feedback: 'The difference was chemistry, not secrecy. Historians have also rejected the old story of a Hittite state monopoly on iron.' },
        ],
      },
      retry: {
        prompt: 'Tara quenches a bar of plain wrought iron, with almost no carbon, in cold water. What happens?',
        options: [
          { text: 'It stays fairly soft, because quenching only hardens iron that holds carbon.', correct: true, feedback: 'Yes. Quench hardening works by trapping carbon. With almost none to trap, the bar comes out nearly as soft as before.' },
          { text: 'It becomes as hard as a steel blade, because quenching hardens any iron.', misconception: 'Quenching alone hardens iron', feedback: 'A common belief, and the reason smiths needed carbon. Quenching cashes in carbon that is already there; with none, there is nothing to cash in.' },
          { text: 'It shatters, because quenching always makes metal brittle.', misconception: 'Quenching always embrittles', feedback: 'Quenched high-carbon steel can be brittle. Wrought iron has too little carbon to harden much, so it stays tough.' },
          { text: 'It picks up carbon from the water and turns into steel.', misconception: 'Water adds carbon', feedback: 'Water holds no carbon to give. Smiths added carbon by heating iron in charcoal for hours before quenching.' },
        ],
      },
      trails: [
        {
          id: 'hm-iron-wootz',
          q: 'What was wootz, or crucible steel?',
          a: 'Wootz was a high-carbon steel from South India. In one method, smiths packed wrought iron with carbon-rich material in crucibles and heated them above 1400 °C until the iron melted and absorbed carbon. The steel held about 1 to 2 per cent carbon. It was traded widely and is believed to have been forged into the famous Damascus blades.',
          sources: [{ label: 'Srinivasan & Ranganathan, Wootz steel: an advanced material of the ancient world', url: 'https://www.tf.uni-kiel.de/matwis/amat/def_en/articles/wootz_advanced_material/wootz_steel.html' }],
        },
        {
          id: 'hm-iron-hittite-monopoly',
          q: 'Did the Hittites really keep a monopoly on iron?',
          a: 'Probably not. A famous 13th-century BCE letter has the Hittite king Hattušili III telling an Assyrian king that his store of good iron has run out. Older theories that the Hittite state held an iron monopoly, aiding its military dominance, have been convincingly rejected. The state probably did take part in making iron, but not as a strategic monopoly.',
          sources: [{ label: 'Erb-Satullo (2019), The innovation and adoption of iron in the ancient Near East', url: 'https://doi.org/10.1007/s10814-019-09129-6' }],
        },
      ],
    },
    {
      id: 'hm-scale',
      title: 'From batch to blast',
      takeaway: 'Industrial steel came from removing carbon fast: Bessemer burned it out of molten iron in minutes, and a lime-rich lining later dealt with phosphorus.',
      hook: 'By 1850 people had made steel for nearly three thousand years, and blast furnaces already made iron by the tonne. Yet steel was still made a few kilograms at a time, too dear for rails or bridges. What stood in the way?',
      explain: [
        'Steel came in small batches: [[carburized|carburize]] bars, or crucible steel melted in sealed pots, made in South India perhaps from the last centuries BCE. [[Blast furnaces|blast-furnace]] made iron by the tonne, but brittle, carbon-rich iron. The bottleneck was taking carbon out.',
        'In 1856 Henry Bessemer blew air through molten [[pig iron|pig-iron]]. Oxygen burned out silicon and carbon, and that burning kept the metal molten without fuel. A charge of many tonnes took minutes.',
        'His converter left phosphorus in, so phosphorus-rich ores made brittle steel. In the late 1870s Thomas and Gilchrist used a lime-rich lining that pulled phosphorus into the slag.',
      ],
      analogy: 'A Bessemer converter is a fire that burns its own impurities. The silicon and carbon being removed are the fuel that keeps the iron hot.',
      visual: { panel: 2, caption: 'A tilted converter throws out sparks as air burns through molten iron, while a glowing steel rail runs over rollers: steel at industrial scale. An illustration, not a record.' },
      sources: [
        { label: 'Föll, Iron, Steel and Swords: the Kelly–Bessemer process (Kiel University)', url: 'https://www.tf.uni-kiel.de/matwis/amat/iss/kap_a/illustr/sa_5_1a.html' },
        { label: 'Föll, Iron, Steel and Swords: phosphorus and the basic process (Kiel University)', url: 'https://www.tf.uni-kiel.de/matwis/amat/iss/kap_a/illustr/sa_5_1b.html' },
        { label: 'Srinivasan & Ranganathan, Wootz steel: an advanced material of the ancient world', url: 'https://www.tf.uni-kiel.de/matwis/amat/def_en/articles/wootz_advanced_material/wootz_steel.html' },
        { label: 'worldsteel, World Steel in Figures 2025', url: 'https://worldsteel.org/wp-content/uploads/World-Steel-in-Figures-2025.pdf' },
        { label: 'Science History Institute, Paul Héroult and Charles M. Hall', url: 'https://sciencehistory.org/historical-profile/paul-heroult-and-charles-m-hall' },
      ],
      example: {
        title: 'Tara reads a Bessemer blow',
        steps: [
          { text: 'Tara starts from molten pig iron, about 4 per cent carbon, straight from a blast furnace. Air roars up through holes in the bottom of the egg-shaped converter.' },
          { text: 'Silicon and manganese burn first, then carbon, in a long flame from the mouth. The burning releases heat, so the metal gets hotter as it is cleaned.' },
          { text: 'When the flame drops, almost all the carbon is gone. Adding manganese-rich iron, as Robert Mushet showed, removes leftover oxygen and puts back a measured dose of carbon.' },
          { text: 'Tara’s verdict: the chemistry was old, but the speed was new. Today about 70 per cent of steel comes from oxygen converters, and most of the rest from electric arc furnaces, which can melt recycled scrap.' },
        ],
      },
      check: {
        prompt: 'What made Bessemer’s converter a revolution?',
        options: [
          { text: 'It took carbon out of tonnes of molten iron in minutes, without fuel.', correct: true, feedback: 'Yes. Speed and scale were new. Burning out silicon and carbon heated the charge itself, so steel became cheap enough for rails and ships.' },
          { text: 'It added carbon to iron, which is how steel is made.', misconception: 'Bessemer added carbon', feedback: 'Tempting, since steel is iron plus carbon. But pig iron already had too much carbon; the converter burned most of it out.' },
          { text: 'It was the first way anyone had made steel.', misconception: 'Bessemer invented steel', feedback: 'Smiths had made steel for about three thousand years, by carburizing iron and in crucibles. Bessemer made it fast and in bulk.' },
          { text: 'It made pure iron, which is stronger than any steel.', misconception: 'Purer iron is stronger', feedback: 'Pure iron is soft. Bessemer steel kept a measured amount of carbon, because a little carbon is what gives steel its strength.' },
        ],
      },
      retry: {
        prompt: 'Early Bessemer steel from phosphorus-rich ore came out brittle. Why did a lime-rich converter lining fix it?',
        options: [
          { text: 'The lime let phosphorus move out of the metal into the slag.', correct: true, feedback: 'Yes. Phosphorus needs a lime-rich slag to hold it. Bessemer’s silica lining could not provide one, so the phosphorus stayed in the steel.' },
          { text: 'The new lining kept the converter much hotter.', misconception: 'Every fix is more heat', feedback: 'Heat was not the problem; the blow already ran hot. The fix was chemical: giving phosphorus somewhere to go.' },
          { text: 'The lime added carbon back to the steel.', misconception: 'Brittleness means too little carbon', feedback: 'Lime contains no carbon to add. The brittleness came from phosphorus left in the steel, and the lime-rich slag took it out.' },
          { text: 'The lining kept air away from the molten iron.', misconception: 'Air was the impurity', feedback: 'The air blast was the whole process. The lining changed what the slag could absorb, not whether air got in.' },
        ],
      },
    },
  ],
  transfer: {
    intro: 'A new metal. Titanium is light, strong and resists rust, and its ore is plentiful. Yet the metal stayed a laboratory curiosity until about 1940, when William Kroll freed it from a chloride with hot magnesium, sealed away from air.',
    check: {
      prompt: 'Using this lesson’s pattern, why did titanium arrive so late?',
      options: [
        { text: 'Its oxide is beyond charcoal’s reach, and hot titanium grabs air.', correct: true, feedback: 'Yes. Like aluminium, it sat beyond the reach of carbon. It needed new chemistry and protection from air, not just a hotter fire.' },
        { text: 'Its ore was too rare to find in useful amounts.', misconception: 'Late metals are rare metals', feedback: 'The lesson’s pattern says otherwise: iron ore is common but came late too. Titanium ore is plentiful; freeing the metal was the hard part.' },
        { text: 'Nobody wanted a light, strong metal until aircraft builders did.', misconception: 'Demand alone sets the timing', feedback: 'Demand helped pay for the work, but the blocker was chemistry. People wanted strong, light metal long before anyone could make titanium.' },
        { text: 'Furnaces only needed more bellows to get hotter.', misconception: 'Every metal yields to more heat', feedback: 'Heat alone fails here. Titanium’s oxide is extremely stable, and hot titanium snatches oxygen and nitrogen back from the air, which makes it brittle.' },
      ],
    },
    retry: {
      prompt: 'A hobby smith forges a knife from 0.8% carbon steel, quenches it in water, then drops it. It snaps like glass. Which fix fits?',
      options: [
        { text: 'Temper it: reheat gently to trade a little hardness for toughness.', correct: true, feedback: 'Yes. As-quenched high-carbon steel is hard but brittle. Gentle reheating relaxes the strained crystal so the blade bends before it breaks.' },
        { text: 'Add more carbon so the blade is stronger.', misconception: 'More carbon is always stronger', feedback: 'More carbon would make it harder and even more brittle. The problem is toughness, which tempering restores.' },
        { text: 'Skip quenching, because the carbon alone makes it hard.', misconception: 'Carbon alone hardens', feedback: 'Slowly cooled, this steel would be tough but far softer, and a poor edge. Carbon needs a quench to give real hardness.' },
        { text: 'Use wrought iron instead, which quenches harder.', misconception: 'Wrought iron hardens best', feedback: 'Wrought iron has almost no carbon, so quenching barely hardens it. It would bend rather than hold an edge.' },
      ],
    },
  },
  recap: 'Each metal age opened when people could take oxygen from ore with hotter, better-controlled fires; alloying and carbon, plus quenching and tempering, set a metal’s properties; and industry won by stripping carbon and phosphorus fast.',
};

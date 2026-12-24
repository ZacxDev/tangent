// Lesson: evolution-of-tools. Schema: lesson-data.js. Registers into window.lessonData (initialised there).
window.lessonData['evolution-of-tools'] = {
  title: 'Three million years of tools: what they reveal about minds',
  minutes: 12,
  scenario: {
    name: 'Amara builds a gallery',
    setup: 'Amara, a museum curator, is building a new gallery on the history of tools, one display case at a time. For each case she has to write a label that is true: what the objects show, and what they cannot show. Amara and her museum are made up. Every find and study she uses is real.',
  },
  interactives: {
    'et-traditions': {
      type: 'compare',
      prompt: 'Four stone-working traditions. Look at each one and compare what the knapper does, what it suggests about planning, when it appears and who is linked to it.',
      facts: [
        { id: 'does', label: 'What the knapper does' },
        { id: 'plan', label: 'What it suggests about planning' },
        { id: 'when', label: 'Earliest firm evidence (approx.)' },
        { id: 'who', label: 'Who is linked to it' },
      ],
      scenarios: [
        { id: 'oldowan', label: 'Oldowan flakes', values: { does: 'Strikes sharp flakes off a cobble and uses the flakes', plan: 'Choosing good stone and a workable striking angle', when: 'About 2.6 million years ago, perhaps earlier', who: 'Early Homo, possibly Paranthropus' } },
        { id: 'acheulean', label: 'Acheulean handaxe', values: { does: 'Thins and shapes a core on both faces into a set form', plan: 'Holding a target shape in mind over many blows', when: 'About 1.76 million years ago', who: 'Usually linked to Homo erectus and later Homo' } },
        { id: 'levallois', label: 'Levallois prepared core', values: { does: 'Shapes the core first, so one final blow releases a planned flake', plan: 'Early blows that pay off only at a later step', when: 'Spreads roughly 400,000 to 200,000 years ago', who: 'Several Homo groups, including Neanderthals' } },
        { id: 'microlith', label: 'Microlithic bladelets', values: { does: 'Makes tiny bladelets, often from heat-treated stone, to set into hafts', plan: 'A recipe joining fire, stone, glue and wood', when: 'About 71,000 years ago in South Africa', who: 'Early Homo sapiens' } },
      ],
      observe: 'Read along the planning row: each tradition adds steps whose payoff comes later. That is what archaeologists infer, cautiously, from stone. The dates overlap a lot: older ways of knapping carried on long after newer ones appeared.',
      note: 'A simplified summary. Dates are earliest firm evidence and are revised as new sites are found.',
    },
    'et-kit': {
      type: 'sorter',
      prompt: 'A Middle Stone Age hunting weapon is a recipe of several materials. Sort each ingredient by the job it does in the finished tool.',
      buckets: [
        { id: 'cut', label: 'Cuts or pierces' },
        { id: 'reach', label: 'Gives reach or force' },
        { id: 'join', label: 'Holds the parts together' },
      ],
      items: [
        { id: 'bladelet', text: 'Small bladelets of heat-treated silcrete', bucket: 'cut', why: 'Heating silcrete in a fire made it flake more finely. Small sharp bladelets set into a shaft make the cutting edge.' },
        { id: 'point', text: 'A knapped stone point', bucket: 'cut', why: 'The point is the piercing tip. On its own it is hard to throw or thrust with force.' },
        { id: 'shaft', text: 'A straight wooden shaft', bucket: 'reach', why: 'The shaft adds length, so the user can thrust or throw from a distance with more force.' },
        { id: 'gum', text: 'Plant gum mixed with red ochre', bucket: 'join', why: 'Gum alone is weak and sticky. Mixed with ochre and dried near a fire, it becomes a strong glue.' },
        { id: 'sinew', text: 'Animal [[sinew]] lashing', bucket: 'join', why: 'Wrapped wet, sinew shrinks as it dries and binds the stone tight to the wood.' },
      ],
      observe: 'No single material does every job. A composite tool works because the sharp, long and sticky parts are made separately, often with fire, then joined. Each ingredient is a small skill of its own.',
      note: 'A simplified composite weapon, based on Middle Stone Age finds from South Africa.',
    },
  },
  glossary: {
    sinew: { term: 'Sinew', def: 'Animal tendons and ligaments. Wet sinew hardens and shrinks as it dries, so it was wrapped around a joint to bind an arrowhead to its shaft or a blade to its handle.', source: { label: 'Kansas Historical Society, Sinew object card', url: 'https://www.kansashistory.gov/teachers/trunks/pdfs/buffalo_objcard_sinew.pdf' } },
    ochre: { term: 'Ochre', def: 'A natural earth pigment. Red and yellow ochres are iron oxide or iron-rich clay, and people have dug and mined them for tens of thousands of years.', source: { label: 'MacDonald et al. (2024), Ochre communities of practice in Stone Age Eswatini', url: 'https://doi.org/10.1038/s41467-024-53050-6' } },
    knapping: { term: 'Knapping', def: 'Shaping stone such as flint by removing flakes from it, either by striking it with a hammerstone or a billet of antler or wood, or by pressing flakes off.', source: { label: 'Cincinnati Museum Center, Flake stone artifacts', url: 'https://www.cincymuseum.org/2021/05/10/flake-stone-artifacts/' } },
    hafting: { term: 'Hafting', def: 'Attaching a shaped stone to a handle, spear or arrow. The stone was often held with a sticky resin glue, bound with sinew, or both.', source: { label: 'Arizona State University, Ask an Anthropologist: Hafting', url: 'https://askanexpert.asu.edu/anthropology/hafting' } },
    levallois: { term: 'Levallois technique', def: 'A knapping method in which the core is shaped first, so that one final blow removes a flake of planned size and shape. Named after finds at Levallois-Perret, near Paris.', source: { label: 'Wikipedia, Levallois technique', url: 'https://en.wikipedia.org/wiki/Levallois_technique' } },
    oldowan: { term: 'Oldowan', def: 'The earliest well-known stone toolkit, made from at least 2.6 million years ago: hammerstones, cores with flake scars, and the sharp flakes struck from them.', source: { label: 'Smithsonian Human Origins, Early Stone Age Tools', url: 'https://humanorigins.si.edu/evidence/behavior/stone-tools/early-stone-age-tools' } },
    acheulean: { term: 'Acheulean', def: 'A stone-tool tradition from about 1.76 million years ago. Knappers struck very large flakes and shaped them further into handaxes and other large cutting tools.', source: { label: 'Smithsonian Human Origins, Early Stone Age Tools', url: 'https://humanorigins.si.edu/evidence/behavior/stone-tools/early-stone-age-tools' } },
    silcrete: { term: 'Silcrete', def: 'A hard rock formed when soil, sand and gravel are cemented together by dissolved silica. Unheated silcrete is hard to knap, which is why people heated it first.', source: { label: 'Wikipedia, Silcrete', url: 'https://en.wikipedia.org/wiki/Silcrete' } },
    bladelet: { term: 'Bladelet', def: 'A tiny stone blade, a kind of microlith. At Pinnacle Point, South Africa, people made them mostly from heat-treated stone about 71,000 years ago, likely as parts of composite weapons.', source: { label: 'Brown et al. (2012), An early and enduring advanced technology originating 71,000 years ago', url: 'https://doi.org/10.1038/nature11660' } },
    hominin: { term: 'Hominin', def: 'The group made up of modern humans, extinct human species and all our immediate ancestors, including Homo, Australopithecus, Paranthropus and Ardipithecus.', source: { label: 'Australian Museum, Hominid and hominin: what’s the difference?', url: 'https://australian.museum/learn/science/human-evolution/hominid-and-hominin-whats-the-difference/' } },
    paranthropus: { term: 'Paranthropus', def: 'A genus of early hominins with huge jaws and very large molar teeth, living in Africa between about 2.7 and 1 million years ago. Whether it is a true natural group is debated.', source: { label: 'Australian Museum, Paranthropus species', url: 'https://australian.museum/learn/science/human-evolution/paranthropus-species/' } },
    chalcolithic: { term: 'Chalcolithic', def: 'The Copper Age: the period between the Neolithic and the Bronze Age when smelted copper came into increasing use, while stone tools remained the main tools. From Greek for copper and stone.', source: { label: 'Wikipedia, Chalcolithic', url: 'https://en.wikipedia.org/wiki/Chalcolithic' } },
    'birch-tar': { term: 'Birch tar', def: 'A sticky tar made by heating birch bark, used as glue to fix stone tools to handles. Neanderthals made it, and burning bark beside a stone can leave usable tar.', source: { label: 'Schmidt et al. (2019), Birch tar production does not prove Neanderthal behavioral complexity', url: 'https://doi.org/10.1073/pnas.1911137116' } },
    core: { term: 'Core', def: 'The piece of stone a knapper strikes to remove flakes. A worked core keeps a series of flake scars where flakes came off.', source: { label: 'Smithsonian Human Origins, Early Stone Age Tools', url: 'https://humanorigins.si.edu/evidence/behavior/stone-tools/early-stone-age-tools' } },
    'middle-stone-age': { term: 'Middle Stone Age', def: 'The African stone-tool era from at least 285,000 years ago until about 50,000 to 28,000 years ago, marked by prepared-core knapping and points hafted onto shafts as spears.', source: { label: 'Smithsonian Human Origins, Middle Stone Age Tools', url: 'https://humanorigins.si.edu/evidence/behavior/stone-tools/middle-stone-age-tools' } },
  },
  concepts: [
    {
      id: 'et-stone',
      title: 'Is it a tool, and who made it?',
      takeaway: 'Stone tools come from controlled fracture of fine-grained rock. The oldest may predate our genus, and one sharp flake alone cannot prove intent.',
      hook: 'Amara’s first case: a stone from a 3.3-million-year-old site in Kenya, an Oldowan flake, and a flake a wild capuchin monkey broke off in Brazil. All three have sharp edges and flake scars. Could you tell from the stones alone which were made on purpose, and by whom?',
      predict: {
        prompt: 'Quick guess (no score): who made the oldest known stone tools?',
        options: ['Our own species, Homo sapiens', 'Early members of the genus Homo', 'We do not know: the oldest may predate Homo'],
        reveal: 'The oldest claimed stone tools, at Lomekwi in Kenya, are about 3.3 million years old, older than the earliest known Homo fossil at about 2.8 million years. Who made them, and whether they were made on purpose, is still debated.',
      },
      visual: { panel: 0, caption: 'Hands strike a flint core with a hammerstone beside a river, and flakes fly off. An illustration, not a real find.' },
      explain: [
        'Flint, chert and obsidian are fine-grained and break like glass. Struck near the edge of a [[core]], where the angle is under 90 degrees, a thin flake peels away with a very sharp edge. That **controlled fracture** is the basic skill.',
        'The Lomekwi stones are claimed as tools from about 3.3 million years ago; some researchers doubt they were made deliberately. [[Oldowan|oldowan]] flakes and cores are widespread by about 2.6 million years ago.',
        'Who made them is open. At Nyayanga in Kenya, early Oldowan tools lie with teeth of **[[Paranthropus|paranthropus]]**, not Homo. And wild capuchins smashing stones accidentally make flakes that look knapped.',
      ],
      analogy: '[[Knapping|knapping]] is like scoring and snapping a tile: the cutter chooses where the break starts, and the material’s grain decides how cleanly it runs.',
      sources: [
        { label: 'Harmand et al. (2015), 3.3-million-year-old stone tools from Lomekwi 3', url: 'https://doi.org/10.1038/nature14464' },
        { label: 'Domínguez-Rodrigo & Alcalá (2016), Lomekwi: more evidence needed', url: 'https://paleoanthro.org/journal/volumes/2016/274/bibtex/' },
        { label: 'Villmoare et al. (2015), Early Homo at 2.8 Ma from Ledi-Geraru', url: 'https://doi.org/10.1126/science.aaa1343' },
        { label: 'Plummer et al. (2023), earliest Oldowan at Nyayanga, with Paranthropus', url: 'https://doi.org/10.1126/science.abo7452' },
        { label: 'Proffitt et al. (2016), Wild monkeys flake stone tools', url: 'https://doi.org/10.1038/nature20112' },
      ],
      example: {
        title: 'Writing an honest label for case one',
        steps: [
          { text: 'One sharp flake proves fracture, not intent. Capuchins make look-alike flakes by accident, so shape alone cannot settle it.' },
          { text: 'Archaeologists look for patterns across many pieces: many flakes struck in sequence from one core, from rock chosen for how it breaks.' },
          { text: 'Then context. At Nyayanga, tools lie among hippo bones with butchery marks, and wear on the tools shows plant and animal processing. That is evidence of use.' },
          { text: 'But finding Paranthropus teeth nearby shows who was present, not who knapped. So Amara’s label reads: made by early [[hominins|hominin]]; which species is still uncertain.' },
        ],
      },
      check: {
        prompt: 'The old label on case one says: “Made by the first humans, genus Homo.” What is the best correction?',
        options: [
          { text: 'Made by early hominins; which species is still uncertain.', correct: true, feedback: 'Yes. The oldest claimed tools predate the earliest known Homo fossil, and Paranthropus is found with early Oldowan tools. The honest label names the uncertainty.' },
          { text: 'Leave it: only Homo had the brains to knap.', misconception: 'Only Homo made stone tools', feedback: 'That was the long-held assumption, which is why Lomekwi caused a stir. The oldest claimed tools are older than any known Homo fossil, so the label overstates what we know.' },
          { text: 'Made by Paranthropus, since its teeth were found with the tools.', misconception: 'Found together means made by', feedback: 'Tempting, but bones near tools show who was there, not who knapped. The Nyayanga team could not prove that Paranthropus made or used the tools.' },
          { text: 'Not tools at all, since monkeys can make sharp flakes too.', misconception: 'Monkey flakes cancel the record', feedback: 'That over-corrects. Capuchin flakes show that shape alone is not proof, but patterns of repeated flaking and butchered bones still make a strong case for hominin tool use.' },
        ],
      },
      retry: {
        prompt: 'Wild capuchins in Brazil make flakes that look like early hominin ones. What does this change for archaeologists?',
        options: [
          { text: 'Shape alone can’t prove intent; patterns and context are needed.', correct: true, feedback: 'Right. Intent and use are inferred from many pieces together: repeated, ordered flaking, chosen stone, and traces such as cut-marked bone.' },
          { text: 'Nothing changes, because monkey flakes always look obviously different from knapped ones.', misconception: 'Accidental flakes are easy to spot', feedback: 'The study found the opposite: the capuchin flakes have the features of deliberately made hominin flakes. That is why the finding matters.' },
          { text: 'It shows capuchins think the way early hominins did.', misconception: 'Same product means same mind', feedback: 'The capuchins were not trying to make flakes; they were smashing stones. A similar product can come from a very different process and goal.' },
        ],
      },
      trails: [
        {
          id: 'et-dating-lomekwi',
          q: 'How do scientists date a 3.3-million-year-old site like Lomekwi 3?',
          a: 'The stones themselves are not dated; the layers around them are. Volcanic ash beds nearby were dated radiometrically, and the tools lie above one, the Toroto Tuff, about 3.31 million years old. The sediments holding the tools record a time when Earth’s magnetic field was reversed, 3.33 to 3.21 million years ago. Combining these with sedimentation rates gives about 3.3 million years.',
          sources: [{ label: 'Harmand et al. (2015), 3.3-million-year-old stone tools from Lomekwi 3', url: 'https://doi.org/10.1038/nature14464' }],
        },
        {
          id: 'et-capuchin-why',
          q: 'Why do wild capuchin monkeys smash stones?',
          a: 'The reason is not certain. In Serra da Capivara National Park, Brazil, bearded capuchins pound quartzite cobbles on stones embedded in a rock outcrop. After about half of these bouts they lick or sniff the crushed surface, so they may be eating quartz powder or lichen; silicon is a trace nutrient. The sharp flakes are an unintended by-product.',
          sources: [{ label: 'Proffitt et al. (2016), Wild monkeys flake stone tools', url: 'https://doi.org/10.1038/nature20112' }],
        },
      ],
    },
    {
      id: 'et-planning',
      title: 'Tools that show planning',
      takeaway: 'Later stone traditions add steps whose payoff comes later. Archaeologists read that as deeper planning, but the traditions overlapped rather than replacing one another on cue.',
      hook: 'Case two: a cobble with a few flakes knocked off, a symmetrical teardrop handaxe, and a domed core with one big flake scar. Which maker had to picture the end product before striking the first blow, and how could a stone show that?',
      activity: { id: 'et-traditions', placement: 'before-explain' },
      explain: [
        'Oldowan knappers wanted the flakes. [[Acheulean|acheulean]] knappers shaped the core itself into a handaxe, a set form kept on track over many blows. That needs a target held in mind.',
        '**[[Levallois|levallois]]** knappers prepared a core so one final blow would release a flake of planned size and shape. The early blows produce nothing useful; they serve a later step.',
        'These ways of working overlapped. At Kokiselei in Kenya, Oldowan and Acheulean tools occur together 1.76 million years ago. Each was learned from others and built on, which is **cumulative culture**.',
      ],
      analogy: 'An Oldowan knapper is like someone snapping off squares of chocolate. A Levallois knapper is like a baker who preps the tin, the batter and the oven so one pour gives the right cake.',
      sources: [
        { label: 'Lepre et al. (2011), An earlier origin for the Acheulian', url: 'https://doi.org/10.1038/nature10372' },
        { label: 'Adler et al. (2014), Early Levallois technology in the Southern Caucasus', url: 'https://doi.org/10.1126/science.1256484' },
        { label: 'Stout (2011), Stone toolmaking and the evolution of human culture and cognition', url: 'https://doi.org/10.1098/rstb.2010.0369' },
        { label: 'Tennie, Call & Tomasello (2009), Ratcheting up the ratchet', url: 'https://doi.org/10.1098/rstb.2009.0052' },
      ],
      example: {
        title: 'Counting the plan in a Levallois flake',
        steps: [
          { text: 'Step one: trim flakes from all round the edge of a nodule. None of these is the tool.' },
          { text: 'Step two: shape the upper face into a gentle dome, with ridges that will guide the final break. Still no tool.' },
          { text: 'Step three: prepare a striking platform at one end, angled to send the force along those ridges.' },
          { text: 'Step four: one blow releases a flake of planned shape. Every earlier blow existed only to make this one work. That chain of set-up steps is what “planning depth” means.' },
        ],
      },
      check: {
        prompt: 'Why do archaeologists read a Levallois core as evidence of more planning than an Oldowan core?',
        options: [
          { text: 'Its early blows only set up a later blow.', correct: true, feedback: 'Yes. The preparation produces nothing usable on its own; it only pays off at the final strike. That delay between action and payoff is the sign of planning.' },
          { text: 'Levallois flakes are much sharper than Oldowan flakes.', misconception: 'Sharper means more advanced', feedback: 'Oldowan flakes are razor sharp too. The evidence for planning is in the sequence of steps, not in the sharpness of the edge.' },
          { text: 'Levallois tools are older, so they had more time to develop.', misconception: 'Older means more developed', feedback: 'It is the other way round. Levallois spreads from roughly 400,000 years ago, while the Oldowan is more than two million years older.' },
          { text: 'Levallois knappers used better stone.', misconception: 'Better material explains the method', feedback: 'Good stone helps every knapper, but material does not explain the method. What stands out is the order of steps aimed at one planned flake.' },
        ],
      },
      retry: {
        prompt: 'At Nor Geghi in Armenia, handaxes and Levallois cores lie in the same layers, around 330,000 years ago. What does that suggest?',
        options: [
          { text: 'Old and new techniques overlapped in time.', correct: true, feedback: 'Right. New methods were added to existing ones rather than switching over on a set date. The same overlap shows up with Oldowan and Acheulean tools at Kokiselei.' },
          { text: 'The layers must be mixed, since one stage replaces the last.', misconception: 'Stages replace each other cleanly', feedback: 'That assumes the ladder the evidence argues against. The authors read the mix as real: both methods in use at the same time.' },
          { text: 'Two different species must have shared the site.', misconception: 'Different method means different species', feedback: 'Tools alone cannot tell you that. One group can use several methods for different jobs, so this needs fossil evidence the stones cannot provide.' },
        ],
      },
    },
    {
      id: 'et-composite',
      title: 'Tools as recipes',
      takeaway: 'Composite tools join stone, wood, glue and binding, often prepared with fire. Their many-step recipes are some of the best evidence for planning, read with caution.',
      hook: 'Case three: a [[Middle Stone Age|middle-stone-age]] stone point from South Africa with a dark smear at its base. Under the microscope the smear is plant gum mixed with red [[ochre]]. Why would anyone go to the trouble of mixing a glue?',
      activity: { id: 'et-kit', placement: 'before-explain' },
      explain: [
        'Wood was shaped early: notched logs at Kalambo Falls, Zambia, date to at least 476,000 years ago. The Schöningen spears in Germany, long dated to 300,000 years or more, were redated in 2025 to about 200,000.',
        '[[Hafting|hafting]] joins a stone edge to a shaft. At Sibudu, South Africa, toolmakers mixed gum with [[ochre]] and dried it near fire. Replications show the mix and the heating decide how well it holds.',
        '**Fire** was an engineering tool too. By 164,000 years ago people heated [[silcrete]] so it flaked better, and by 71,000 years ago they set tiny heat-treated [[bladelets|bladelet]] into hafts, probably as projectile weapons.',
      ],
      analogy: 'A pencil is a composite: graphite marks, wood holds it, glue keeps them together. No single material does all three jobs, and each was made separately before assembly.',
      visual: { panel: 1, caption: 'A stone point lashed to a wooden shaft, beside a clay pot: separate materials joined into one tool. An illustration, not a real find.' },
      sources: [
        { label: 'Barham et al. (2023), Earliest structural use of wood, Kalambo Falls', url: 'https://doi.org/10.1038/s41586-023-06557-9' },
        { label: 'Hutson et al. (2025), Revised age for the Schöningen spears', url: 'https://doi.org/10.1126/sciadv.adv0752' },
        { label: 'Wadley, Hodgskiss & Grant (2009), Hafting with compound adhesives', url: 'https://doi.org/10.1073/pnas.0900957106' },
        { label: 'Brown et al. (2009), Fire as an engineering tool', url: 'https://doi.org/10.1126/science.1175028' },
        { label: 'Brown et al. (2012), Microliths from 71,000 years ago', url: 'https://doi.org/10.1038/nature11660' },
        { label: 'Schmidt et al. (2019), Birch tar does not prove Neanderthal complexity', url: 'https://doi.org/10.1073/pnas.1911137116' },
      ],
      example: {
        title: 'Counting the steps in one weapon',
        steps: [
          { text: 'Collect silcrete, bury it under a fire, and let it cool slowly. Only then does it flake finely.' },
          { text: 'Knap the heated stone into small bladelets. Separately, find and cut a straight shaft.' },
          { text: 'Gather gum and ochre, mix them in the right proportions, and dry the glue near the fire without burning it.' },
          { text: 'Set the bladelets into the shaft with glue and lashing. Materials from different places and times, each with its own skill, all held towards one goal. That is why researchers treat such recipes as evidence of planning.' },
        ],
      },
      check: {
        prompt: 'Why did the gum-and-ochre mixture matter to the toolmakers at Sibudu?',
        options: [
          { text: 'Mixing and drying it changed how well the glue held.', correct: true, feedback: 'Yes. Replications show the ochre and the controlled drying near fire change the glue’s strength and workability. It was a working recipe, not decoration.' },
          { text: 'The ochre was only there to colour the glue a striking red.', misconception: 'Ochre was only decoration', feedback: 'That was a common reading, but the experiments showed the ochre does physical work: it changes how the adhesive sets and holds.' },
          { text: 'Glue made the stone point unbreakable.', misconception: 'Hafting strengthens stone', feedback: 'Glue holds the point in place; it does not make stone tougher. A hard twist can still snap it. Hafting combines strengths rather than removing weaknesses.' },
          { text: 'Glue let the point be thrown without a shaft.', misconception: 'The glue does the shaft’s job', feedback: 'Glue only joins parts. Reach and force come from the shaft; the glue is what lets point and shaft act as one tool.' },
        ],
      },
      retry: {
        prompt: 'Neanderthal birch-tar glue was once taken as proof of modern-level thinking. Then experiments made usable tar just by burning bark next to a stone. What follows?',
        options: [
          { text: 'Infer minds cautiously: a product can have a simpler route.', correct: true, feedback: 'Right. The experiment does not show Neanderthals were simple; it shows the tar alone cannot prove complex cognition. The whole process and context matter.' },
          { text: 'Neanderthals could not really have made glue.', misconception: 'A simpler route means it never happened', feedback: 'They did use birch tar to haft tools. The experiment questions what the tar proves about their thinking, not whether they made it.' },
          { text: 'It proves that Neanderthals were less intelligent than modern humans.', misconception: 'Removing evidence proves the opposite', feedback: 'Taking away one piece of evidence for complex thinking is not evidence against it. The question is simply left more open.' },
        ],
      },
      trails: [
        {
          id: 'et-glue-plants',
          q: 'Which plants did ancient hafting glues come from?',
          a: 'Studies usually name a plant group rather than a species. A Middle Stone Age glue at Diepkloof, South Africa, was first identified as yellowwood (Podocarpus) resin; a 2024 study says it could also come from the conifer Widdringtonia, and suggests conifer resin for some Sibudu residues too. In Italy, Neanderthals hafted tools with conifer resin, in one case mixed with beeswax.',
          sources: [{ label: 'Chasan et al. (2024), Podocarpaceae and Cupressaceae: ancient adhesives in South Africa', url: 'https://doi.org/10.1371/journal.pone.0306402' }, { label: 'Degano et al. (2019), Hafting of Middle Paleolithic tools in Latium, Italy', url: 'https://doi.org/10.1371/journal.pone.0213473' }],
        },
        {
          id: 'et-glue-americas',
          q: 'What did people in the Americas use to glue tools?',
          a: 'In California, people used asphaltum, a natural petroleum tar, to fix points to shafts and knife blades to handles. Channel Islanders gathered tar that washed ashore from undersea seeps throughout the Holocene, roughly the last 11,700 years. In the American Southwest, people glued with pine resin and insect lac; a museum survey analysed the resins on over 100 artifacts. Neither source dates the very first use.',
          sources: [{ label: 'Brown et al. (2014), Sourcing archaeological asphaltum from the California Channel Islands', url: 'https://doi.org/10.1016/j.jas.2013.12.012' }, { label: 'Bisulca, Pool & Odegaard (2016), Resin and lac adhesives in Southwest archaeology', url: 'https://resources.culturalheritage.org/osg-postprints/?p=3277' }],
        },
        {
          id: 'et-glue-insects',
          q: 'Did any ancient glues come from insects?',
          a: 'Yes. At Border Cave, South Africa, a mix of beeswax, Euphorbia resin and possibly egg, about 40,000 years old, may have been a hafting glue. Much later, desert peoples such as the Cahuilla, Panamint and Kawaiisu hafted tools with lac, a gum a scale insect makes on creosote bushes; that is known from historical accounts, not dated finds. How prehistoric people gathered wax is not recorded.',
          sources: [{ label: 'd’Errico et al. (2012), Early evidence of San material culture from Border Cave', url: 'https://doi.org/10.1073/pnas.1204213109' }, { label: 'Texas Beyond History, Creosote bush', url: 'https://www.texasbeyondhistory.net/ethnobot/images/creosote.html' }],
        },
        {
          id: 'et-ochre-source',
          q: 'Where did ochre come from, and how did people get it?',
          a: 'Red and yellow ochre are earth pigments of iron oxide or iron-rich clay. People dug them out: at Lion Cavern in Eswatini, intensive ochre mining dates to about 48,000 years ago, the oldest known. In Eswatini, ochre was also carried long distances from its sources. At Powars II in Wyoming, people quarried red ochre (hematite) with bone and antler tools starting about 12,800 years ago.',
          sources: [{ label: 'MacDonald et al. (2024), Ochre communities of practice in Stone Age Eswatini', url: 'https://doi.org/10.1038/s41467-024-53050-6' }, { label: 'Pelton et al. (2022), Paleoindian hematite quarrying at Powars II, Wyoming', url: 'https://doi.org/10.1073/pnas.2201005119' }],
        },
      ],
    },
    {
      id: 'et-ages',
      title: 'Stone, Bronze, Iron: labels, not a ladder',
      takeaway: 'The Three-Age system is a 19th-century museum scheme. New materials joined working toolkits unevenly, and stone stayed in use long after metal arrived.',
      hook: 'Amara’s predecessor arranged the galleries as Stone, Bronze and Iron. Now the museum borrows a replica of Ötzi’s kit, from a man who died in the Alps about 5,300 years ago carrying a metal axe. Which room does he belong in?',
      predict: {
        prompt: 'Quick guess (no score): Ötzi carried a copper axe. What else is in his kit?',
        options: ['Only metal tools: he lived after the Stone Age', 'Mostly stone, wood and bone tools, plus the copper axe', 'Only stone tools; the axe was just an ornament'],
        reveal: 'His axe blade is almost pure copper, fixed into a yew handle with birch tar. But his dagger has a flint blade, his arrows have flint heads, and he carried an antler tool for resharpening flint. Metal joined his kit; it did not replace it.',
      },
      visual: { panel: 2, caption: 'A bronze axe, a lump of iron bloom and a steel sword: the materials the Three-Age labels name. An illustration; real sites rarely sort this neatly.' },
      explain: [
        'The **Three-Age system** began as a way to arrange a museum. Christian Thomsen used it to order the Copenhagen collection and published it in an 1836 guidebook. In Denmark the materials did arrive in roughly that order.',
        'As a world timetable it fails. Times like Ötzi’s are called the **Copper Age**, or [[Chalcolithic|chalcolithic]]: metal arrives and stone stays. In most of Africa south of the Sahara there was no separate Bronze Age; iron was the first metal used.',
        'What people used depended on supply, cost and the job. How metals were won from ore is its own rabbit hole.',
      ],
      sources: [
        { label: 'Linda Hall Library, Christian Thomsen and the three-age system', url: 'https://www.lindahall.org/about/news/scientist-of-the-day/christian-thomsen/' },
        { label: 'South Tyrol Museum of Archaeology, Ötzi’s equipment', url: 'https://www.iceman.it/en/equipment/' },
        { label: 'Phillipson (2005), African Archaeology, ch. 7: Iron-using peoples', url: 'https://www.cambridge.org/core/books/african-archaeology/ironusing-peoples-before-ad-1000/A395965E5D2143C52A089B4CAADAC94B' },
      ],
      example: {
        title: 'Placing Ötzi',
        steps: [
          { text: 'List the kit: a copper axe, a flint dagger, flint-tipped arrows, and an antler-tipped tool for resharpening flint.' },
          { text: 'Count by material: one metal item. The rest is stone, wood, antler, sinew, plant fibre and [[birch tar]].' },
          { text: 'The resharpening tool matters most. It shows flint was maintained every day, a working technology, not an old leftover.' },
          { text: 'Verdict: he fits neither a Stone room nor a Bronze room. Amara files him under the Copper Age, with a label explaining that new materials were added to toolkits, not swapped in.' },
        ],
      },
      check: {
        prompt: 'Why would someone who owned a copper axe still carry a flint dagger and flint arrowheads?',
        options: [
          { text: 'Flint was plentiful, cheap and sharp; copper was scarce.', correct: true, feedback: 'Yes. Each material earned its place. The museum calls the axe very valuable, while flint was widely available, easy to resharpen and very sharp.' },
          { text: 'People had not yet realised that metal was better for every job.', misconception: 'Progress replaces everything', feedback: 'That assumes metal was simply better for every job. Early copper was rare and soft; flint was sharp and cheap, so using both made sense.' },
          { text: 'The flint tools were only for ceremonies.', misconception: 'Old materials survive only as ritual', feedback: 'His antler resharpening tool shows flint was kept in working order. These were everyday tools, not ceremonial leftovers.' },
          { text: 'Copper cannot hold any kind of edge.', misconception: 'Metal and stone do the same job equally', feedback: 'His copper axe was a working tool for felling and shaping wood. Copper holds an edge; it is softer and was far scarcer than flint.' },
        ],
      },
      retry: {
        prompt: 'What is the Three-Age system best used for today?',
        options: [
          { text: 'Rough shorthand for one region’s sequence of materials.', correct: true, feedback: 'Right. It is useful shorthand for a region, as Thomsen used it for Denmark, but not a sequence every society passed through.' },
          { text: 'A world timetable that every society passed through in order.', misconception: 'The ages are universal stages', feedback: 'Much of Africa south of the Sahara went from stone to iron with no Bronze Age, so the order is not universal.' },
          { text: 'A ranking of how advanced different societies were.', misconception: 'Materials rank societies', feedback: 'The scheme sorts objects by material, not societies by worth. Which metal people used depended heavily on local ores, trade and need.' },
        ],
      },
      trails: [
        {
          id: 'et-otzi-copper',
          q: 'Where did the copper in Ötzi’s axe come from?',
          a: 'Lead isotopes in the blade point to southern Tuscany, in central Italy, even though Alpine copper ores were known and mined at the time. So the metal, or the axe itself, travelled a long way to reach the Alps. The axe is firmly dated to the early Copper Age because its wooden shaft was radiocarbon dated.',
          sources: [{ label: 'Artioli et al. (2017), Long-distance connections in the Copper Age: the Iceman’s copper axe', url: 'https://doi.org/10.1371/journal.pone.0179263' }],
        },
        {
          id: 'et-birch-tar',
          q: 'How is birch tar made, and how did Ötzi’s axe use it?',
          a: 'Birch tar forms when birch bark is heated. It was long assumed to need an oxygen-poor setup, but experiments showed that bark burning beside a stone leaves tar that can be scraped off and used for hafting. On Ötzi’s axe, the copper blade sits in the forked end of a yew handle, fixed with birch tar and bound with leather straps. Birch tar also held his arrow fletching.',
          sources: [{ label: 'South Tyrol Museum of Archaeology, Ötzi’s equipment', url: 'https://www.iceman.it/en/equipment/' }, { label: 'Schmidt et al. (2019), Birch tar production does not prove Neanderthal behavioral complexity', url: 'https://doi.org/10.1073/pnas.1911137116' }],
        },
      ],
    },
  ],
  transfer: {
    intro: 'Leave the museum. In the year 5000, an archaeologist digs up an ordinary kitchen drawer from the 2020s: a steel knife, a ceramic mug, a wooden spoon, a plastic spatula and a whetstone for sharpening.',
    check: {
      prompt: 'The archaeologist proposes calling our time “the Plastic Age”. What would you warn them about?',
      options: [
        { text: 'It names the newest material, not the whole toolkit.', correct: true, feedback: 'Yes. Like Stone, Bronze and Iron, the label picks out what was new. Wood, ceramic, steel and even stone stayed because each suits a task.' },
        { text: 'Nothing: plastic replaced the older materials.', misconception: 'Progress replaces everything', feedback: 'The drawer itself argues against that: a wooden spoon and a stone whetstone sit beside the plastic. New materials join a toolkit more often than they clear it out.' },
        { text: 'Our time should rank below any age with more steel.', misconception: 'Materials rank societies', feedback: 'Materials describe what people used, not how advanced they were. Plastic is in the drawer because it is cheap and suits the job.' },
        { text: 'You cannot learn anything about a society from its tools.', misconception: 'Tools tell us nothing', feedback: 'That over-corrects. Tools reveal skills, supply and trade. The point is to read them for what they show, not to force one label on a mix.' },
      ],
    },
    retry: {
      prompt: 'At a 500,000-year-old site, archaeologists find only simple flakes, though handaxes were made elsewhere at the time. What is the most careful conclusion?',
      options: [
        { text: 'Simple stones don’t prove simple minds.', correct: true, feedback: 'Right. Poor stone, different tasks, or tools of wood, which rarely survive, could all explain a plain stone kit. Absence is weak evidence.' },
        { text: 'The people there were less intelligent than the handaxe makers.', misconception: 'Simple kit means simple minds', feedback: 'That leaps from stones to minds. Groups with simple flakes may have done complex work in materials that rotted away.' },
        { text: 'They had no other tools besides these flakes.', misconception: 'What survives is all there was', feedback: 'Wood survives only in rare waterlogged sites like Kalambo Falls. Not finding wooden tools is not evidence they were never made.' },
      ],
    },
  },
  recap: 'For over three million years tools have recorded minds: controlled fracture, then planned shapes, then many-material recipes learned and built on, while new materials joined old toolkits instead of climbing one Stone, Bronze, Iron ladder.',
};

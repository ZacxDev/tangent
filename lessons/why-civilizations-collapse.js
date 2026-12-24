// Lesson: why-civilizations-collapse. Schema: lesson-data.js. Registers into window.lessonData (initialised there).
window.lessonData['why-civilizations-collapse'] = {
  title: 'Why civilisations collapse, through one school project',
  minutes: 12,
  scenario: {
    name: 'Leo’s presentation',
    setup: 'Leo, 15, has to give a ten-minute class presentation on why civilisations collapse. He has just watched a viral video: “Rome fell. The Maya vanished. Every civilisation follows the same cycle, and we’re next.” His draft slides lean on it heavily. Leo is made up; the historical cases are real.',
  },
  interactives: {
    kinds: {
      type: 'sorter',
      prompt: 'Leo’s first job is to say **what** stopped working. Sort each change into the kind of outcome it is.',
      buckets: [
        { id: 'political', label: 'Political fragmentation' },
        { id: 'demographic', label: 'Population decline' },
        { id: 'urban', label: 'Urban abandonment' },
        { id: 'cultural', label: 'Cultural transformation' },
      ],
      items: [
        { id: 'rome', text: 'Rome’s western imperial government ends, while the [[eastern empire|eastern-roman-empire]] carries on.', bucket: 'political', why: 'Authority divided and a government ended. That’s political fragmentation; it doesn’t by itself mean the people or their way of life vanished.' },
        { id: 'kingdom', text: 'A kingdom splits into several rival [[city-states|city-state]], each with its own ruler.', bucket: 'political', why: 'Authority divides. Nobody has to die or move for this to happen.' },
        { id: 'halve', text: 'A region’s population falls by half over a century.', bucket: 'demographic', why: 'This is about how many people there are, which can change without any city emptying or any government falling.' },
        { id: 'indus', text: '[[Indus|indus-civilisation]] cities contract, and settlement shifts to other areas.', bucket: 'urban', why: 'Cities shrink while people resettle elsewhere. The sources stress regional adaptation, not a simple disappearance.' },
        { id: 'capital', text: 'A capital is abandoned, but its people resettle in villages nearby and keep their traditions.', bucket: 'urban', why: 'The city empties, but the population and culture continue. A centre can decline while its people persist.' },
        { id: 'language', text: 'People stay in the same towns but, over generations, adopt new practices and a new identity.', bucket: 'cultural', why: 'Practices and identities change while people and places stay. That’s cultural transformation.' },
      ],
      predict: {
        prompt: 'Before sorting: when a government falls, does its population usually vanish with it?',
        options: ['Yes, that’s what collapse means', 'Not necessarily', 'Only if there’s a war'],
      },
      observe: 'Four different outcomes, and they don’t have to happen together. “Collapse” only means something once you say **which** of these happened, to whom and over what time.',
    },
    drought: {
      type: 'stepper',
      prompt: 'Two illustrative kingdoms, the **same drought**. Choose the conditions and the response, and see where each path leads. Reach at least two endings.',
      note: 'A toy model, loosely based on mechanisms discussed for the [[Classic Maya|classic-maya]]. Real cases are messier, and evidence often can’t say how much weight each factor carried.',
      start: 'drought',
      minEndings: 2,
      nodes: {
        drought: {
          text: 'A drought lasting several years arrives. Harvests shrink, and rulers who promised prosperity start to look less convincing. Before it hit, the kingdom was…',
          choices: [
            { label: '…at war with its neighbours, trade routes disrupted', to: 'war' },
            { label: '…at peace and trading widely', to: 'peace' },
          ],
        },
        war: {
          text: 'Raids continue, trading partners are cut off, and there’s little surplus to fall back on. How do people respond?',
          choices: [
            { label: 'Rulers double down on war and building projects', to: 'centreFails' },
            { label: 'Families move to regions with more water', to: 'moved' },
          ],
        },
        peace: {
          text: 'Trade brings in some food and goods, and neighbours aren’t attacking. How do people respond?',
          choices: [
            { label: 'Communities change crops, store water and agree rules on sharing it', to: 'adapts' },
            { label: 'Elites protect themselves while farmers absorb the losses', to: 'strain' },
          ],
        },
        centreFails: { text: '**The centre fails.** Rulers lose legitimacy, the city empties and authority fragments. Note what didn’t vanish: people moved elsewhere, and their communities continued.' },
        moved: { text: '**The city empties; the people don’t.** Urban abandonment and migration, but the population and its traditions continue in new places. Transformation, not extinction.' },
        adapts: { text: '**The kingdom bends and holds.** Hard years and real change, but rules that fit local conditions, trust and room to adapt help it reorganise. Resilience isn’t “never changing”.' },
        strain: { text: '**The strain lands unevenly.** Same drought as the peaceful path that held, but the losses fall on the least powerful. Whether that turns into breakdown is the kind of mechanism historians test case by case.' },
      },
      observe: 'One drought, four different outcomes. The shock mattered, but so did **conflict, trade, institutions and who bore the cost**. That’s why a single-cause story rarely fits.',
    },
    cases: {
      type: 'compare',
      prompt: 'Leo’s video lumps three cases together. Look at each one, then compare them side by side.',
      facts: [
        { id: 'changed', label: 'What changed' },
        { id: 'continued', label: 'What continued' },
        { id: 'stresses', label: 'Pressures the research discusses' },
        { id: 'debated', label: 'Still debated' },
      ],
      scenarios: [
        { id: 'maya', label: 'Classic Maya lowlands', values: { changed: 'Over the 8th to 10th centuries CE, many southern centres lost population and political authority, unevenly', continued: 'Maya communities continued elsewhere', stresses: 'Drought and landscape pressure, alongside warfare, rulers’ legitimacy and shifting trade', debated: 'The timing and weight of climate' } },
        { id: 'indus', label: 'Indus cities', values: { changed: 'Cities contracted and settlement shifted', continued: 'Regional adaptation, not a simple disappearance', stresses: 'Variable environments and climate change, and how people adapted to them', debated: 'How to separate migration, deaths and local continuity in uneven evidence' } },
        { id: 'rome', label: 'Roman West', values: { changed: 'The western imperial government ended; lost territory weakened tax and military capacity', continued: 'Many institutions and practices continued or changed; the eastern empire persisted', stresses: 'Territorial losses, and with them tax and military capacity', debated: 'Whether the “fall” was an event or an uneven transformation' } },
      ],
      predict: {
        prompt: 'Guess first: will the three cases turn out to follow one shared pattern?',
        options: ['Yes, one cycle', 'Some shared questions, different paths', 'Nothing in common at all'],
      },
      observe: 'Every row **changes** between cases. They share questions (what ended, what continued, what pressures interacted) but not one cycle. Comparison highlights recurring questions and distinct pathways.',
      note: 'Simplified summaries of the research for teaching.',
    },
  },
  glossary: {
    'sociopolitical-complexity': { term: 'Sociopolitical complexity', def: 'How elaborate a society’s organisation is: its layers of government and bureaucracy, its social classes and specialised roles. Tainter argues each added layer brings costs the society must keep paying.', source: { label: 'Wikipedia, The Collapse of Complex Societies', url: 'https://en.wikipedia.org/wiki/The_Collapse_of_Complex_Societies' } },
    'city-state': { term: 'City-state', def: 'An independent city that is a state in its own right, not part of a larger country. Athens and Venice were city-states, and so were Classic Maya cities such as Tikal and Copán.', source: { label: 'Wikipedia, City-state', url: 'https://en.wikipedia.org/wiki/City-state' } },
    'indus-civilisation': { term: 'Indus civilisation', def: 'A Bronze Age civilisation in today’s Pakistan and northwest India, at its height around 2600 to 1900 BCE. It is known for planned cities such as Harappa and Mohenjo-daro.', source: { label: 'Wikipedia, Indus Valley Civilisation', url: 'https://en.wikipedia.org/wiki/Indus_Valley_Civilisation' } },
    'eastern-roman-empire': { term: 'Eastern Roman Empire', def: 'The eastern part of the Roman Empire, ruled from Constantinople and later called the Byzantine Empire. It outlasted the western government by nearly a thousand years, until the Ottomans took Constantinople in 1453.', source: { label: 'Wikipedia, Byzantine Empire', url: 'https://en.wikipedia.org/wiki/Byzantine_Empire' } },
    'classic-maya': { term: 'Classic Maya', def: 'The Maya world of the Classic period, roughly 250 to 900 CE, when kings ruled rival city-states in the lowlands of today’s Guatemala and southern Mexico.', source: { label: 'Wikipedia, Classic Maya collapse', url: 'https://en.wikipedia.org/wiki/Classic_Maya_collapse' } },
    legitimacy: { term: 'Legitimacy', def: 'In politics, a ruler’s right to rule, or people’s belief that the ruler has it. Max Weber argued that every system of authority, and people’s willingness to obey it, rests on such a belief.', source: { label: 'Stanford Encyclopedia of Philosophy, Political Legitimacy', url: 'https://plato.stanford.edu/entries/legitimacy/' } },
    'cave-record': { term: 'Cave record', def: 'A climate history read from a stalagmite: its growth layers can be precisely dated, and their chemistry tracks past rainfall. The Maya study used one from Yok Balum Cave in Belize.', source: { label: 'Kennett et al. (2012), Science', url: 'https://doi.org/10.1126/science.1226299' } },
  },
  concepts: [
    {
      id: 'cc-what',
      title: 'Collapse of what?',
      takeaway: '“Collapse” is only useful once you say what stopped working, for whom and over what time. Governments can fall while people, cities and traditions carry on.',
      hook: 'Leo’s first slide says: “The Maya vanished.” His history teacher writes in the margin: “Who vanished? Some kings? Some cities? Everyone?”',
      explain: [
        'The archaeologist Joseph Tainter defines collapse as a **rapid, substantial loss of established [[sociopolitical complexity]]**: not just hard times or a ruler’s defeat.',
        'Historians separate four outcomes: **political fragmentation** (authority divides), **population decline**, **urban abandonment** (cities shrink or empty) and **cultural transformation** (practices or identities change). They can overlap, but they aren’t synonyms.',
        'So ask “collapse of what?” before asking “why?”',
      ],
      analogy: 'A company can go bust while its staff, skills and customers carry on elsewhere. “The company collapsed” and “everyone vanished” are very different claims.',
      visual: { panel: 0, caption: 'Define the outcome: “collapse” can mean political, demographic, urban or cultural change.' },
      sources: [
        { label: 'Tainter, The Collapse of Complex Societies', url: 'https://www.cambridge.org/ca/universitypress/subjects/archaeology/archaeological-theory-and-methods/collapse-complex-societies' },
        { label: 'Fafinski et al., rethinking Rome’s end', url: 'https://doi.org/10.1017/S007543582610183X' },
      ],
      example: {
        title: 'Fix Leo’s first slide',
        steps: [
          { text: 'Old slide: “The Maya vanished.”' },
          { text: 'What the research describes: across the 8th to 10th centuries CE, many **southern** lowland centres lost population and political authority, **unevenly**.' },
          { text: 'What didn’t happen: Maya communities continued elsewhere. The people didn’t vanish.' },
          { text: 'New slide: “Many southern Maya cities lost people and political power between the 8th and 10th centuries CE. Maya communities carried on.”' },
        ],
      },
      activity: { id: 'kinds' },
      check: {
        prompt: 'Leo’s next slide says: “Rome fell in a single moment and Roman life ended.” What’s the best correction?',
        options: [
          { text: 'The western imperial government ended, but many institutions continued and the eastern empire persisted.', correct: true, feedback: 'Right. A government ending is political change. It didn’t mean Roman life or every institution disappeared, and the east carried on.' },
          { text: 'Nothing to fix. Collapse means government, cities and daily life all stop at once.', misconception: 'Collapse = sudden total ending', feedback: 'That’s the picture the word conjures, which makes it tempting. But Rome’s western government ended while many practices continued or changed over a long time.' },
          { text: 'Rome didn’t really change at all; its government and people simply carried on exactly as before.', misconception: 'Continuity means no change', feedback: 'Over-correction. The western imperial government did end, and lost territory weakened tax and military capacity. Something real changed, just not everything.' },
          { text: 'It doesn’t matter how he words it; all collapses are the same.', misconception: 'All collapses are the same thing', feedback: 'The wording is the point. Political fragmentation, population decline, urban abandonment and cultural change are different outcomes with different evidence.' },
        ],
      },
      retry: {
        prompt: 'A capital city is abandoned, but its people resettle nearby and keep their traditions. Is that total societal collapse?',
        options: [
          { text: 'No. A centre declined, but the people and their culture persisted and reorganised.', correct: true, feedback: 'Exactly. That’s urban abandonment, not the end of a society. Saying which outcome happened is what makes “collapse” useful.' },
          { text: 'Yes. Once its capital is lost, a society has ended, wherever its people go next.', misconception: 'The capital is the whole society', feedback: 'The capital is one part. If its people and traditions continue nearby, the society has reorganised rather than ended.' },
          { text: 'Yes, because any abandoned city counts as total collapse.', misconception: 'Collapse = any decline', feedback: 'Tainter’s definition is narrower: a rapid, substantial loss of sociopolitical complexity. One abandoned city with surviving people doesn’t meet it automatically.' },
          { text: 'No, because nothing at all changed for those people.', misconception: 'Continuity means no change', feedback: 'Something big did change: they lost their city and moved. It’s real change, just not the end of the society.' },
        ],
      },
      trails: [
        {
          id: 'cc-what-476',
          q: 'Why is 476 CE often given as the date Rome fell?',
          a: 'In 476 the general Odoacer deposed Romulus Augustulus, the last emperor in the West, and sent the imperial regalia to the emperor in Constantinople. Since Edward Gibbon it has served as a convenient marker. Historians also point to other dates, such as the sack of Rome in 410 or the death of Julius Nepos in 480.',
          sources: [{ label: 'Wikipedia, Fall of the Western Roman Empire', url: 'https://en.wikipedia.org/wiki/Fall_of_the_Western_Roman_Empire' }],
        },
        {
          id: 'cc-what-maya-today',
          q: 'Are there still Maya people today?',
          a: 'Yes, millions. Most live in Guatemala, southeast Mexico and Belize, with smaller communities in Honduras, El Salvador and the United States, and many still speak Mayan languages. Independent Maya kingdoms also lasted long after the Classic decline: the last, Nojpetén, fell to the Spanish only in 1697.',
          sources: [{ label: 'Wikipedia, Maya peoples', url: 'https://en.wikipedia.org/wiki/Maya_peoples' }, { label: 'Wikipedia, Classic Maya collapse', url: 'https://en.wikipedia.org/wiki/Classic_Maya_collapse' }],
        },
      ],
    },
    {
      id: 'cc-causes',
      title: 'Causes interact',
      takeaway: 'No single trigger explains every case. Environmental stress, conflict, trade, institutions and inequality interact, so the same shock can be survivable in one place and destabilising in another.',
      hook: 'Leo’s second slide says: “Drought destroyed the Maya.” He’s found real research linking drying to political trouble. Is one cause enough?',
      activity: { id: 'drought', placement: 'before-explain' },
      explain: [
        'For the Classic Maya, studies connect drought and landscape pressure **with** warfare, rulers’ [[legitimacy]] and shifting trade. Stress could strain farming and rulers’ promises, while conflict or trade disruption weakened the response. Some regions had more ways to adapt.',
        'Climate’s timing and weight remain debated. One [[cave-record]] study links drying to political fragmentation and later population decline.',
        'For many ancient societies, the evidence can’t say how much of the outcome belongs to each cause.',
      ],
      analogy: 'A heavy storm hits two houses. One has a sound roof and helpful neighbours; the other was already leaking. Same storm, very different damage.',
      visual: { panel: 1, caption: 'Causes interact: environment, conflict, trade and institutions can combine.' },
      sources: [
        { label: 'Dunning et al. (2012), Kax and kol, PNAS', url: 'https://doi.org/10.1073/pnas.1114838109' },
        { label: 'Kennett et al. (2012), Science', url: 'https://doi.org/10.1126/science.1226299' },
        { label: 'Ostrom, Nobel Prize lecture', url: 'https://www.nobelprize.org/prizes/economic-sciences/2009/ostrom/lecture/' },
      ],
      example: {
        title: 'What would it take to say “drought caused it”?',
        steps: [
          { text: '**A timeline:** did the drying come before the decline, in the same places?' },
          { text: '**A mechanism:** how did less rain reach institutions or livelihoods? For example, failing harvests undermining rulers who promised prosperity.' },
          { text: '**Rivals:** how much did warfare, trade shifts or politics contribute alongside it?' },
          { text: '**Adaptation:** why did some regions cope better? Without all four, “drought destroyed the Maya” claims more than the evidence shows.' },
        ],
      },
      check: {
        prompt: 'What should replace Leo’s slide, “Drought destroyed the Maya”?',
        options: [
          { text: 'Drought interacted with warfare, legitimacy and trade; some regions adapted better. Its weight is debated.', correct: true, feedback: 'Yes. That keeps the climate evidence, adds the interacting causes, and is honest that the balance is still argued over.' },
          { text: 'Drought alone did it: a real cave-record study links drying to the political breakdown, which settles it.', misconception: 'One cause explains everything', feedback: 'The study links drying to political trouble, which is real evidence. But researchers tie it to conflict, legitimacy and trade too, and climate’s weight is debated.' },
          { text: 'Climate had nothing to do with it; it was all politics and war, which explain the decline on their own.', misconception: 'Rejecting evidence you dislike', feedback: 'Over-correction. Studies do connect drought and landscape pressure with the decline. The point is that it interacted with other pressures.' },
          { text: 'Nobody can say anything, so the slide should just be deleted.', misconception: 'Uncertainty means ignorance', feedback: 'Uncertainty about exact weights isn’t total ignorance. We know several pressures were involved and that regions differed.' },
        ],
      },
      retry: {
        prompt: 'In the stepper, the same drought led to very different endings. What made the difference?',
        options: [
          { text: 'Conditions and responses: war or peace, trade, and whether people could adapt.', correct: true, feedback: 'Right. The shock was identical. Institutions, networks and who bore the losses shaped how it translated into outcomes.' },
          { text: 'Luck. Outcomes like these are essentially random.', misconception: 'Outcomes are random', feedback: 'In the toy model nothing was random: each ending followed from conditions and choices. Real history has chance too, but that isn’t the whole story.' },
          { text: 'How severe and how long the drought was in each kingdom, since that sets how much food is lost.', misconception: 'Only the size of the shock matters', feedback: 'The drought was the same on every path. What differed was conflict, trade and how people and institutions responded.' },
          { text: 'Nothing. Every path ended in total collapse.', misconception: 'Collapse is inevitable', feedback: 'One path ended with the kingdom bending and holding, and others with people moving on. A shock doesn’t fix the outcome in advance.' },
        ],
      },
      trails: [
        {
          id: 'cc-causes-stalagmite',
          q: 'How can a stalagmite tell us how much it rained 1,200 years ago?',
          a: 'Stalagmites grow from dripping groundwater, layer by layer, and some layers can be radiometrically dated. Their thickness and chemical makeup shift with climate. Kennett and colleagues built a 2,000-year rainfall record from Yok Balum Cave in Belize and found a drying trend between 660 and 1000 CE.',
          sources: [{ label: 'NOAA NCEI, Paleo data: speleothems', url: 'https://www.ncei.noaa.gov/products/paleoclimatology/speleothem' }, { label: 'Kennett et al. (2012), Science', url: 'https://doi.org/10.1126/science.1226299' }],
        },
        {
          id: 'cc-causes-wet-years',
          q: 'Did wetter years help the Maya grow before the drying?',
          a: 'The same cave record suggests so. It links unusually high rainfall from about 440 to 660 CE with fast population growth and more political centres. The drying that followed is tied to more warfare and political breakup, and a long drought from 1020 to 1100 CE to population collapse.',
          sources: [{ label: 'Kennett et al. (2012), Science', url: 'https://doi.org/10.1126/science.1226299' }],
        },
        {
          id: 'cc-causes-ostrom',
          q: 'Who was Elinor Ostrom, and what did she find about shared resources?',
          a: 'Ostrom was a political scientist who won the 2009 economics Nobel for her analysis of governing the commons. From studies of fisheries, pastures, forests and groundwater, she found that users often run shared resources well themselves, with rules and ways to settle disputes. That challenged the idea that only central control or privatisation works.',
          sources: [{ label: 'Nobel Prize, 2009 economics press release', url: 'https://www.nobelprize.org/prizes/economic-sciences/2009/press-release/' }],
        },
      ],
    },
    {
      id: 'cc-compare',
      title: 'No universal cycle',
      takeaway: 'Comparing cases reveals recurring questions and distinct pathways. It can’t turn separate societies into instances of one universal cycle.',
      hook: 'Leo’s video puts Rome, the Maya and the Indus cities in one neat diagram: rise, peak, decline, fall. It looks tidy. Too tidy?',
      activity: { id: 'cases' },
      explain: [
        'Side by side, the cases share **questions**: what ended, what continued, and which pressures interacted. They don’t share one path. Even “the fall of Rome” is now often studied as an **uneven transformation**: regions changed at different rates over centuries.',
        'Frameworks differ too. Tainter asks whether costly complexity still pays for the problems it solves; others emphasise unequal burdens, conflict, institutions or shocks.',
        'And the evidence is uneven. Ancient records rarely show every group’s view, especially people outside the ruling centres.',
      ],
      visual: { panel: 2, caption: 'Adaptation varies: historical cases do not follow one universal cycle.' },
      sources: [
        { label: 'Petrie et al. (2017), Current Anthropology', url: 'https://doi.org/10.1086/690112' },
        { label: 'Fafinski et al., rethinking Rome’s end', url: 'https://doi.org/10.1017/S007543582610183X' },
      ],
      example: {
        title: 'Test the tidy diagram against one case',
        steps: [
          { text: 'The diagram says each civilisation hits a single “fall”.' },
          { text: 'Rome: the western government ended, but the eastern empire persisted and regional economies changed at different rates. No single moment fits.' },
          { text: 'Indus: cities contracted and settlement shifted. The research emphasises adaptation, not a fall.' },
          { text: 'Verdict: the diagram flattens real differences. Better to compare the specific questions each case raises.' },
        ],
      },
      check: {
        prompt: 'What can comparing the Maya, Indus and Roman cases genuinely do for Leo?',
        options: [
          { text: 'Highlight shared questions and different pathways, without making them one universal cycle.', correct: true, feedback: 'Right. Comparison sharpens questions about what ended, what continued and why, while respecting each case’s path.' },
          { text: 'Reveal the single cycle of rise, peak, decline and fall that all civilisations eventually follow.', misconception: 'History runs in a universal cycle', feedback: 'That’s the video’s claim, and it’s the tempting one. But the cases differ in what changed, what continued and which pressures mattered. Past evidence can’t show a deterministic cycle.' },
          { text: 'Nothing. Every case is unique, so comparing is pointless.', misconception: 'Comparison is useless', feedback: 'Over-correction. Comparing cases surfaces recurring questions and mechanisms worth testing, even though the cases aren’t identical.' },
          { text: 'Prove which single cause is behind all three.', misconception: 'One cause explains everything', feedback: 'The pressures differ across the cases, and even within one case the weight of each is debated. Comparison can’t crown one universal cause.' },
        ],
      },
      retry: {
        prompt: 'Why can the phrase “the fall of Rome” mislead without a time and place?',
        options: [
          { text: 'It suggests one sudden, uniform event, when regions changed at different rates over centuries.', correct: true, feedback: 'Exactly. The western government ended while the east persisted and regions changed unevenly.' },
          { text: 'It doesn’t. Rome fell on one well-known date, and the change happened everywhere in the empire at once.', misconception: 'Collapse = sudden total ending', feedback: 'The western government did end, but the eastern empire carried on, and regions changed at different speeds. No single date captures all of that.' },
          { text: 'Because Rome never declined at all.', misconception: 'Continuity means no change', feedback: 'Real changes happened: lost territory weakened tax and military power, and the western government ended. The issue is the word “fall”, not whether anything changed.' },
          { text: 'Because historians have no evidence about Rome.', misconception: 'Uncertainty means ignorance', feedback: 'There’s plenty of evidence. The problem is that the phrase squeezes a long, uneven process into one event.' },
        ],
      },
      trails: [
        {
          id: 'cc-compare-tainter',
          q: 'What is Tainter’s idea that complexity stops paying off?',
          a: 'Tainter argues societies grow more complex to solve problems, adding bureaucracy, infrastructure and specialists, each of which costs energy to maintain. Over time, extra investment buys less and less benefit: **diminishing returns**. A society in that position is vulnerable, and shocks like invasions or crop failures are only the visible triggers.',
          sources: [{ label: 'Wikipedia, The Collapse of Complex Societies', url: 'https://en.wikipedia.org/wiki/The_Collapse_of_Complex_Societies' }],
        },
        {
          id: 'cc-compare-indus-script',
          q: 'Why do we know so little about why the Indus cities changed?',
          a: 'Partly because nobody can read their writing. The Indus script has never been deciphered, so its language is unknown. Researchers lean instead on archaeology, such as studies of land, water and settlement patterns.',
          sources: [{ label: 'Wikipedia, Indus Valley Civilisation', url: 'https://en.wikipedia.org/wiki/Indus_Valley_Civilisation' }, { label: 'Petrie et al. (2017), Current Anthropology', url: 'https://doi.org/10.1086/690112' }],
        },
      ],
    },
    {
      id: 'cc-today',
      title: 'Using the past without predicting the future',
      takeaway: 'Historical cases illuminate mechanisms to test, not a timetable for today. Similarities are prompts to investigate, not proof of a repeat.',
      hook: 'Leo’s final slide is the video’s punchline: “Rome fell. The Maya fell. We’re next.” The class will love it. Is it true?',
      predict: {
        prompt: 'Quick guess (no score): can ancient collapses tell us whether modern societies will collapse?',
        options: ['Yes, history repeats', 'They can suggest things to check, not predict', 'No, they’re totally irrelevant'],
        reveal: 'They can suggest things to check. Past evidence can’t show that history runs in fixed cycles, but it can point to mechanisms worth testing today.',
      },
      explain: [
        'An analogy misleads when it treats societies as identical, mistakes correlation for cause, or ignores modern differences such as technology, institutions and **global interdependence**.',
        'Used well, comparison tests **specific mechanisms**. Does inequality shift risk onto less powerful groups? Do trade links spread shocks as well as resources?',
        'Those questions can be investigated now, with modern evidence. A slogan about cycles can’t.',
      ],
      analogy: 'A doctor uses past patients to know which tests to run, not to announce your diagnosis before examining you.',
      sources: [{ label: 'Fafinski et al., rethinking Rome’s end', url: 'https://doi.org/10.1017/S007543582610183X' }],
      example: {
        title: 'Turn a slogan into a question',
        steps: [
          { text: 'Slogan: “Rome fell, so we’re next.”' },
          { text: 'What it assumes: that modern societies are like Rome, and that history repeats. Neither is shown by the evidence.' },
          { text: 'Pick a mechanism instead: for example, trade links can spread shocks as well as resources.' },
          { text: 'New slide: “Do today’s global trade links spread shocks as well as resources? Here’s what we’d need to measure.”' },
        ],
      },
      check: {
        prompt: 'Which closing slide makes the best use of history?',
        options: [
          { text: 'Past cases suggest mechanisms, like risk shifting onto the powerless, that we can test today.', correct: true, feedback: 'Yes. That uses history to sharpen questions, while respecting differences in technology, institutions and global interdependence.' },
          { text: 'Rome fell, the Maya fell, so we will fall too.', misconception: 'Analogy as prediction', feedback: 'It’s punchy, which is why it spreads. But it treats very different societies as identical, and past evidence can’t show a deterministic cycle.' },
          { text: 'Ancient history has nothing to teach a modern society.', misconception: 'The past is irrelevant', feedback: 'Over-correction. Past cases can point to mechanisms worth testing. They just can’t give a timetable.' },
          { text: 'We’re safe, because modern technology and global trade make a collapse like Rome’s impossible now.', misconception: 'Modern exceptionalism', feedback: 'Modern differences matter, but they cut both ways: global interdependence can spread shocks too. The evidence supports investigating, not a guarantee.' },
        ],
      },
      retry: {
        prompt: 'Two countries today face the same environmental pressure. Why might their outcomes still differ?',
        options: [
          { text: 'Their institutions, networks, resources and choices change how the pressure plays out.', correct: true, feedback: 'Right. Same pressure, different capacity to adapt, just like the two kingdoms in the stepper.' },
          { text: 'They won’t. The same pressure, at the same strength, always produces the same outcome.', misconception: 'Only the size of the shock matters', feedback: 'The drought stepper showed otherwise: identical shocks led to different endings depending on conditions and responses.' },
          { text: 'Only luck decides which one copes.', misconception: 'Outcomes are random', feedback: 'Chance plays a part, but institutions, resources and choices shape how pressure translates into outcomes.' },
          { text: 'The richer one is certain to be fine.', misconception: 'Resources guarantee survival', feedback: 'Resources help, but institutions, trust, conflict and who bears the costs matter too. Nothing here guarantees an outcome.' },
        ],
      },
      trails: [
        {
          id: 'cc-today-diamond',
          q: 'Isn’t this what Jared Diamond’s book Collapse argued?',
          a: 'Diamond’s *Collapse* (2005) weighs five factors: climate change, hostile neighbours, lost trading partners, environmental damage and how a society responds. Many specialists pushed back. The essay collection *Questioning Collapse* (Cambridge, 2010) argued that societies tend to be resilient and change into new forms rather than simply collapse.',
          sources: [{ label: 'Wikipedia, Collapse: How Societies Choose to Fail or Succeed', url: 'https://en.wikipedia.org/wiki/Collapse:_How_Societies_Choose_to_Fail_or_Succeed' }],
        },
        {
          id: 'cc-today-rapa-nui',
          q: 'Didn’t Easter Island collapse by using up its own resources?',
          a: 'That story is often told, but it is now disputed. A 2024 satellite study mapped the island’s rock gardens, a key food source, and found far fewer than earlier estimates assumed. The authors argue the island likely never supported the large population a dramatic collapse would require.',
          sources: [{ label: 'Davis et al. (2024), Science Advances', url: 'https://doi.org/10.1126/sciadv.ado1459' }],
        },
      ],
    },
  ],
  transfer: {
    intro: 'A new situation, much smaller and much closer to home. A local newspaper headline reads: “The collapse of Port Avery.”',
    check: {
      prompt: 'Port Avery (made up) lost its fish cannery, and half its residents moved away over 30 years. The town council merged with the next town’s. Which description is most accurate?',
      options: [
        { text: 'Population decline and a political merger over decades, while half the residents stayed on.', correct: true, feedback: 'Yes. Naming which outcomes happened, over what time, is far more useful than one dramatic word.' },
        { text: 'Total collapse: once the cannery and the council went, the town and its whole way of life ended.', misconception: 'Collapse = sudden total ending', feedback: 'Half the residents stayed, and those who left moved elsewhere rather than vanishing. Something ended, but not everything.' },
        { text: 'Nothing really happened; towns change all the time.', misconception: 'Continuity means no change', feedback: 'Losing half the population and its own council are real changes. The point is to name them precisely, not to dismiss them.' },
        { text: 'The cannery closing was the single cause of everything.', misconception: 'One cause explains everything', feedback: 'Maybe it mattered most, but that’s a claim to test. Jobs elsewhere, transport, housing and council decisions could all have interacted.' },
      ],
    },
    retry: {
      prompt: 'A pundit says: “Port Avery is a warning: every town follows this same cycle of rise and fall.” What’s the best reply?',
      options: [
        { text: 'One town can suggest things to check elsewhere, not a cycle every town must follow.', correct: true, feedback: 'Right. Cases suggest mechanisms to investigate. They don’t show that history runs in a deterministic cycle.' },
        { text: 'Agreed. If it happened once, it will happen everywhere.', misconception: 'Analogy as prediction', feedback: 'One case can’t establish a universal pattern. Other towns differ in economy, institutions and choices.' },
        { text: 'Port Avery tells us nothing about any other town.', misconception: 'Comparison is useless', feedback: 'Over-correction. It can suggest mechanisms, like dependence on one employer, that are worth checking elsewhere.' },
        { text: 'Only towns that lose their one big employer, like a cannery, will ever go into decline.', misconception: 'One cause explains everything', feedback: 'That swaps one universal rule for another. Towns can decline, or adapt, for many interacting reasons.' },
      ],
    },
  },
  recap: '“Collapse” means little until you say what ended, for whom and over what time; outcomes come from interacting pressures and responses, cases share questions rather than one cycle, and the past suggests mechanisms to test, not a timetable.',
};

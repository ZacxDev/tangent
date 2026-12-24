// Lesson: how-exercise-changes-your-brain. Schema: lesson-data.js. Registers into window.lessonData (initialised there).
window.lessonData['how-exercise-changes-your-brain'] = {
  title: 'Exercise and the brain, through one walking group',
  minutes: 10,
  scenario: {
    name: 'Rita’s walking group',
    setup: 'Rita, 66, has just joined a neighbourhood walking group. Her son sends her a headline: “Walking grows your brain!” She wants to know what’s actually true. Rita and her son are made up. The named studies you’ll meet along the way are real.',
  },
  interactives: {
    designs: {
      type: 'compare',
      prompt: 'Rita’s son finds two kinds of study about walking and the brain. **Look at each design**, then compare them side by side.',
      predict: {
        prompt: 'Before you look: which design is better at showing that walking *caused* a change?',
        options: ['The big survey of active and inactive people', 'The trial that assigned people to walking or stretching', 'Neither can say anything'],
      },
      facts: [
        { id: 'who', label: 'Who decides how active people are' },
        { id: 'differ', label: 'Could the groups differ beforehand (health, income, education)?' },
        { id: 'reverse', label: 'Could early decline cause less activity, rather than the reverse?' },
        { id: 'can', label: 'What it can show' },
        { id: 'cannot', label: 'What it can’t show' },
      ],
      scenarios: [
        {
          id: 'obs',
          label: 'Observational survey',
          values: {
            who: 'The people themselves',
            differ: 'Yes, quite possibly',
            reverse: 'Yes, a real possibility',
            can: 'Long-term patterns: who is active and how they fare',
            cannot: 'That activity caused the difference, or prevents decline',
          },
        },
        {
          id: 'rct',
          label: 'Randomised trial',
          values: {
            who: 'Random assignment by the researchers',
            differ: 'Less of a worry: chance, not choice, decides who walks',
            reverse: 'Less of a worry: the programme was assigned',
            can: 'Whether the assigned programme caused an average change, in that population',
            cannot: 'Every proposed pathway, other ages and groups, or one person’s outcome',
          },
        },
      ],
      observe: 'Random assignment is what lets a trial speak about **cause**: it removes the choice that lets active people differ in other ways. But even a good trial answers a narrow question about one programme, one outcome and one population.',
      note: 'Simplified. Real studies vary in quality within each design.',
    },
    claims: {
      type: 'sorter',
      prompt: 'Rita’s group chat is full of exercise-and-brain claims. **Sort each one** by how well the evidence supports it.',
      buckets: [
        { id: 'strong', label: 'Well supported' },
        { id: 'open', label: 'Plausible, unsettled' },
        { id: 'not', label: 'Not supported' },
      ],
      items: [
        { id: 'who', text: 'Physical activity has benefits for mental health, cognition and sleep.', bucket: 'strong', why: 'WHO guidance recognises these benefits.' },
        { id: 'acute', text: 'One session can give a small, short-lived gain on some attention-switching tasks.', bucket: 'strong', why: 'A meta-analysis found this, with the gain small, task-specific and smaller against active controls.' },
        { id: 'flow', text: 'Exercise affects blood flow to the brain.', bucket: 'strong', why: 'Exercise does affect cerebral blood flow. What that does for thinking is the open part.' },
        { id: 'flowthink', text: 'Better brain blood flow is what makes active people think better.', bucket: 'open', why: 'Plausible, but a systematic review found the direct link between blood-flow gains and better cognition unresolved.' },
        { id: 'bdnf', text: 'Exercise boosts growth signals like BDNF in human brains, building new connections.', bucket: 'open', why: 'Animal research supports this pathway, but human measures are indirect, and in the walking trial blood BDNF didn’t rise significantly more.' },
        { id: 'neurons', text: 'Exercise grows new neurons in adult humans.', bucket: 'open', why: 'Adult human hippocampal [[neurogenesis]] remains debated. MRI volume is not proof of new neurons.' },
        { id: 'dose', text: '150 minutes a week is the proven dose to enlarge your hippocampus.', bucket: 'not', why: 'That figure is a general adult health target, not a brain-specific threshold. No dose is promised to enlarge a structure.' },
        { id: 'dementia', text: 'Regular walking guarantees protection from dementia.', bucket: 'not', why: 'Research can’t promise prevention. Activity is recommended to reduce risk, which is not a guarantee.' },
        { id: 'sleep', text: 'Enough exercise can stand in for sleep.', bucket: 'not', why: 'Exercise does not replace sleep. Both are part of the picture.' },
      ],
      observe: 'The **well supported** claims are broad and modest. The middle bucket holds the mechanisms everyone loves to quote. The unsupported ones promise a dose, a guarantee or a swap.',
    },
  },
  glossary: {
    'meta-analysis': { term: 'Meta-analysis', def: 'A statistical method that combines the results of two or more separate studies of the same question into one overall estimate.', source: { label: 'Cochrane Handbook, chapter 10: Analysing data and undertaking meta-analyses', url: 'https://www.cochrane.org/handbook/current/chapter-10' } },
    'set-shifting': { term: 'Set-shifting', def: 'The ability to switch between mental “sets”, such as tasks or rules, by changing how you respond. Researchers often use it interchangeably with “task switching”.', source: { label: 'Oberste et al. (2021), acute exercise and set-shifting', url: 'https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2021.528352/full' } },
    bdnf: { term: 'BDNF (brain-derived neurotrophic factor)', def: 'A protein found in the brain and spinal cord that helps nerve cells survive, grow and mature. It also helps regulate synaptic plasticity, which is important for learning and memory.', source: { label: 'MedlinePlus Genetics, BDNF gene', url: 'https://medlineplus.gov/genetics/gene/bdnf/' } },
    synapse: { term: 'Synapse', def: 'The junction between two nerve cells, across a tiny fluid-filled gap. One cell releases chemical messengers called neurotransmitters, which cross the gap and bind to receptors on the next.', source: { label: 'Cleveland Clinic, Neurotransmitters', url: 'https://my.clevelandclinic.org/health/articles/22513-neurotransmitters' } },
    hippocampus: { term: 'Hippocampus', def: 'A small, seahorse-shaped structure deep in each temporal lobe of the brain. It is central to learning and memory, including spatial memory of your surroundings.', source: { label: 'Cleveland Clinic, Hippocampus', url: 'https://my.clevelandclinic.org/health/body/hippocampus' } },
    'reverse-causation': { term: 'Reverse causation', def: 'When an association runs the opposite way to the one assumed: the “outcome” is actually changing the “exposure”. Early decline making people less active would be an example.', source: { label: 'Health Knowledge public health textbook, Association and causation', url: 'https://www.healthknowledge.org.uk/index.php/public-health-textbook/research-methods/1a-epidemiology/association-causation' } },
    'randomised-trial': { term: 'Randomised trial', def: 'A study in which people are allocated by chance to the groups being compared, such as a new programme versus a comparison. It is the strongest design for testing whether a treatment works.', source: { label: 'NIHR Evidence, Glossary', url: 'https://evidence.nihr.ac.uk/glossary' } },
    neurogenesis: { term: 'Neurogenesis', def: 'The birth of new neurons. In the adult hippocampus it is well established in rodents, but whether it continues in meaningful amounts in adult humans is still debated.', source: { label: 'Kempermann et al. (2018), Human adult neurogenesis: evidence and remaining questions', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6035081/' } },
  },
  concepts: [
    {
      id: 'ex-timescales',
      title: 'After one walk versus after a year',
      takeaway: 'One session can briefly shift alertness and some thinking; lasting change from repeated activity is a separate question needing separate evidence.',
      hook: 'After her first group walk, Rita sits down to a crossword and feels unusually sharp. She texts her son: “It’s working already!” Is it?',
      predict: {
        prompt: 'Quick guess (no score): what is Rita most likely noticing?',
        options: ['Her brain has already grown', 'A brief shift in alertness and some kinds of thinking', 'Nothing real; it’s all in her head'],
        reveal: 'Most likely the second. A single bout can briefly shift alertness and some kinds of thinking. It doesn’t show her brain has changed, and it may not happen the same way for everyone.',
      },
      explain: [
        'A **single bout** of exercise can briefly shift alertness and some kinds of thinking. A [[meta-analysis]] found a small average gain on [[set-shifting]] (switching attention between tasks), smaller still against active comparison groups. Results vary by task, intensity and person.',
        '**Repeated** activity, over months, may support brain systems involved in thinking. That’s a different timescale, and it needs different studies.',
        'So a short-term change doesn’t establish a lasting one.',
      ],
      visual: { panel: 1, caption: 'Timing matters: immediate and long-term effects are different questions. A conceptual drawing.' },
      sources: [{ label: 'Oberste et al. (2021), acute exercise and set-shifting', url: 'https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2021.528352/full' }],
      example: {
        title: 'Two questions hiding in Rita’s text',
        steps: [
          { text: '**Question 1: did the walk shift her thinking today?** Possibly. A brief, small boost on some tasks fits the evidence.' },
          { text: 'But it’s small on average, task-specific and varies by person, so her crossword is one observation, not a measurement.' },
          { text: '**Question 2: will a year of walking change her brain?** That needs studies that follow people for months, which is where we go next.' },
          { text: 'Her text answers question 1 at best. “It’s working already” quietly swaps in question 2.' },
        ],
      },
      trails: [
        {
          id: 'ex-timescales-executive',
          q: 'What are “executive functions”, and why do exercise studies test them?',
          a: 'They are the mental skills for controlling your own thinking. Psychologists usually name three core ones: **inhibition** (resisting impulses and distractions), **working memory** (holding and using information) and **cognitive flexibility**, also called set-shifting. They underpin planning, reasoning and problem-solving, so they are a natural target when asking whether exercise affects how we think.',
          sources: [{ label: 'Diamond (2013), Executive functions', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4084861/' }],
        },
        {
          id: 'ex-timescales-intensity',
          q: 'Does a gentle walk give the same brief boost as a hard workout?',
          a: 'Not clearly settled. In the set-shifting meta-analysis, light exercise had the largest average effect, but the difference between light, moderate and vigorous sessions was **not statistically significant**. Intensity may matter for some tasks and people, but the evidence doesn’t single out a best level.',
          sources: [{ label: 'Oberste et al. (2021), acute exercise and set-shifting', url: 'https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2021.528352/full' }],
        },
        {
          id: 'ex-timescales-how-long',
          q: 'How long does the after-exercise boost last?',
          a: 'Nobody has pinned that down well. A 2012 meta-analysis of 79 studies found small average effects during exercise, immediately after and after a delay, with duration, intensity, task and fitness all making a difference. The set-shifting meta-analysis couldn’t analyse timing at all and called for studies that test it.',
          sources: [{ label: 'Chang et al. (2012), acute exercise and cognition meta-analysis', url: 'https://pubmed.ncbi.nlm.nih.gov/22480735/' }, { label: 'Oberste et al. (2021), acute exercise and set-shifting', url: 'https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2021.528352/full' }],
        },
      ],
      check: {
        prompt: 'After one brisk walk, Rita does better on a puzzle that involves switching between tasks. What’s the best reading?',
        options: [
          { text: 'Possibly a brief, small boost; it says nothing yet about lasting brain change.', correct: true, feedback: 'Right. One bout can briefly help some kinds of thinking, on average and by a small amount. Lasting change is a separate question.' },
          { text: 'Her brain has already changed structurally after a single walk.', misconception: 'One bout = lasting change', feedback: 'A same-day improvement is a short-lived state change. Structural change would need repeated activity and studies that follow people over time.' },
          { text: 'Exercise makes everyone better at puzzles like this, every time.', misconception: 'An average applies to everyone', feedback: 'The gain is a small average and varies by task, intensity and person. It isn’t a guaranteed effect for each individual.' },
          { text: 'It can’t be a real effect, because exercise has no effect at all on how we think.', misconception: 'Over-correcting to no effect', feedback: 'That goes too far. A meta-analysis did find a small average gain on set-shifting tasks after a single session.' },
        ],
      },
      retry: {
        prompt: 'Why treat “how Rita feels after a walk” and “what a year of walking does” as different questions?',
        options: [
          { text: 'They’re different timescales; a short-term change doesn’t establish a lasting one.', correct: true, feedback: 'Exactly. Immediate effects and long-term training effects need different study designs, and one doesn’t prove the other.' },
          { text: 'They aren’t really different: a year of walking is just many single walks added together.', misconception: 'Brief effects simply add up', feedback: 'You can’t assume brief effects add up to lasting change. Whether repeated activity changes the brain has to be studied over months in its own right.' },
          { text: 'Only the immediate feeling is real; long-term effects are all hype.', misconception: 'Only short-term effects are real', feedback: 'Long-term effects are studied seriously, and trials have found some. They’re just a separate question with their own evidence.' },
          { text: 'Only the long-term effects are real; same-day boosts are imagined.', misconception: 'Only long-term effects are real', feedback: 'A meta-analysis found small same-day gains on some tasks. Brief effects are real, just small and task-specific.' },
        ],
      },
    },
    {
      id: 'ex-pathways',
      title: 'Plausible pathways, not proven wiring',
      takeaway: 'Exercise may affect the brain via blood flow, growth signals and plasticity, alongside sleep and stress, but human mechanisms remain uncertain.',
      hook: 'Rita’s son explains it confidently: “Walking pumps more blood to your brain and grows new neurons. That’s why it makes you smarter.” How much of that holds up?',
      explain: [
        '**Blood flow:** exercise affects blood flow to the brain, and fitness may help deliver oxygen and nutrients. But a systematic review found the direct link between blood-flow gains and better thinking unresolved.',
        '**Plasticity:** repeated activity may influence growth signals such as [[BDNF|bdnf]], [[synapses|synapse]] and learning networks. Animal research supports this, but human blood tests and scans are indirect. New neurons in adult humans remain debated.',
        '**Sleep and stress** are part of the loop too, but exercise doesn’t replace sleep.',
      ],
      analogy: 'Think of a map with several roads drawn as dotted lines: each could lead somewhere, but nobody has fully surveyed them yet. (Some roads are better mapped than others.)',
      visual: { panel: 0, caption: 'Multiple pathways are plausible: blood flow and neural processes may both contribute. A conceptual drawing, not a mechanism diagram.' },
      sources: [
        { label: 'Stillman et al. (2022), blood flow and cognition review', url: 'https://www.frontiersin.org/journals/aging-neuroscience/articles/10.3389/fnagi.2022.803332/full' },
        { label: 'Erickson et al. (2011), walking trial', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC3041121/' },
      ],
      example: {
        title: 'Check the son’s explanation, claim by claim',
        steps: [
          { text: '**“Pumps more blood to your brain.”** Exercise does affect brain blood flow. Fair so far.' },
          { text: '**“That’s why it makes you smarter.”** The direct link from blood-flow gains to better thinking is unresolved. Plausible, not shown.' },
          { text: '**“Grows new neurons.”** Supported in animals, debated in adult humans. In a year-long walking trial, blood BDNF didn’t even rise significantly more in walkers.' },
          { text: 'Verdict: two plausible pathways, stated as settled facts. The honest version keeps the “may”.' },
        ],
      },
      trails: [
        {
          id: 'ex-pathways-bdnf',
          q: 'What does BDNF actually do, and why is it so often quoted?',
          a: 'BDNF is a protein that helps nerve cells survive, grow and mature, and helps regulate synaptic plasticity, which matters for learning and memory. That makes it an appealing candidate for how exercise might help the brain. But in people it is usually measured in **blood**, which is only an indirect window on what happens inside the brain.',
          sources: [{ label: 'MedlinePlus Genetics, BDNF gene', url: 'https://medlineplus.gov/genetics/gene/bdnf/' }, { label: 'Erickson et al. (2011), walking trial', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC3041121/' }],
        },
        {
          id: 'ex-pathways-mice',
          q: 'What did the animal studies on running actually find?',
          a: 'A classic 1999 study gave adult mice different conditions, including maze learning, swimming and a running wheel. Only voluntary running (and a fully enriched cage) raised new-cell numbers in the hippocampus: running **doubled** the number of surviving newborn cells. It is strong evidence in mice, but mice aren’t people.',
          sources: [{ label: 'van Praag, Kempermann & Gage (1999), running and neurogenesis in mice', url: 'https://pubmed.ncbi.nlm.nih.gov/10195220/' }],
        },
        {
          id: 'ex-pathways-neurogenesis-debate',
          q: 'Why can’t scientists agree whether adult humans grow new neurons?',
          a: 'You can’t easily watch new neurons form in a living person, so most evidence comes from post-mortem brain tissue. In 2018 two studies reached opposite conclusions: one found new neurons fell to negligible levels in childhood, the other reported them throughout life. Part of the dispute is technical: some marker proteins break down within hours of death.',
          sources: [{ label: 'Kempermann et al. (2018), Human adult neurogenesis: evidence and remaining questions', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6035081/' }],
        },
      ],
      check: {
        prompt: 'Which statement about how exercise might affect Rita’s brain is most accurate?',
        options: [
          { text: 'Blood flow and growth signals are plausible routes; their effect on human thinking is unsettled.', correct: true, feedback: 'Right. Several pathways are plausible and some are well supported in animals, but the human mechanisms remain uncertain.' },
          { text: 'It’s already proven in people: more blood flow and new neurons are exactly what make her smarter.', misconception: 'Plausible = proven', feedback: 'Both are plausible, but the blood-flow link to thinking is unresolved and adult human neurogenesis is debated.' },
          { text: 'Exercise works on the brain through exactly one mechanism: blood flow.', misconception: 'A single mechanism', feedback: 'Several pathways are proposed: blood flow, growth signals and plasticity, plus sleep and stress. None has been shown to be the whole story.' },
          { text: 'None of it is linked to exercise; the brain is untouched by activity.', misconception: 'Over-correcting to no link', feedback: 'Exercise does affect brain blood flow, and WHO guidance recognises cognitive benefits. Uncertain mechanisms aren’t the same as no effect.' },
        ],
      },
      retry: {
        prompt: 'In the year-long walking trial, blood levels of BDNF (a growth signal) didn’t rise significantly more in walkers. What does that suggest?',
        options: [
          { text: 'Human mechanisms are uncertain, and blood BDNF is only an indirect measure.', correct: true, feedback: 'Exactly. Animal work supports growth-signal pathways, but human blood measures are indirect, so this result underlines the uncertainty.' },
          { text: 'It proves exercise has no effect on the human brain at all.', misconception: 'One null measure = no effect', feedback: 'One indirect measure not moving doesn’t erase other results. The same trial found a difference in hippocampal volume.' },
          { text: 'It proves the trial was badly run and should be ignored.', misconception: 'Unexpected result = bad study', feedback: 'An unexpected result isn’t a sign of a bad study. It’s information about how uncertain human mechanisms still are.' },
          { text: 'It shows that none grew, since BDNF in the blood directly counts new neurons.', misconception: 'Indirect measure = direct measure', feedback: 'Blood BDNF is an indirect signal, not a neuron count. Whether adults grow new hippocampal neurons remains debated.' },
        ],
      },
    },
    {
      id: 'ex-trials',
      title: 'Which studies can show cause',
      takeaway: 'Observational studies show long-term patterns but can’t separate cause from confounding or reverse causation; randomised trials can, for that programme and group.',
      hook: 'Rita’s son sends two links. One: “Active older adults have better memories.” Two: “Trial: a year of walking enlarged the [[hippocampus]].” Which kind of study can say walking *caused* something?',
      activity: { id: 'designs', placement: 'before-explain' },
      explain: [
        '**Observational** studies track who is active and how they fare. But active people may differ in health, income, education or social connection, and early decline can itself reduce activity: **[[reverse causation]]**.',
        '**[[Randomised trials|randomised-trial]]** assign the programme, so choice can’t sort healthier people into the exercise group. They test whether the assigned programme caused an average change, in that trial’s population.',
        'Neither shows every pathway, or what will happen to one person.',
      ],
      sources: [{ label: 'Erickson et al. (2011), walking trial', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC3041121/' }],
      example: {
        title: 'The real walking trial',
        steps: [
          { text: 'Researchers randomly assigned 120 adults in their mid-to-late 60s, without dementia, to a year of **walking** or **stretching**. Walkers built up to 40 minutes, three times a week.' },
          { text: 'MRI-measured hippocampal volume rose about **2%** in walkers and fell about **1.4%** in the stretching group: a causal signal for this outcome in this population.' },
          { text: 'But memory: **both groups improved** on the spatial-memory test, with no statistically significant difference between them.' },
          { text: 'So the trial supports a specific claim: a volume difference in this small, older group. It didn’t show a matching memory benefit, or the same result at other ages.' },
        ],
      },
      trails: [
        {
          id: 'ex-trials-stretching',
          q: 'Why compare walking with stretching rather than with doing nothing?',
          a: 'A **control group** is the comparison that shows what happens without the thing being tested. If it also meets regularly, gets attention and expects to benefit, a difference between groups points more to the exercise itself. In acute-exercise studies, gains looked smaller against active controls, which the authors suggest may partly reflect expectations.',
          sources: [{ label: 'NIHR Evidence, Glossary', url: 'https://evidence.nihr.ac.uk/glossary' }, { label: 'Oberste et al. (2021), acute exercise and set-shifting', url: 'https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2021.528352/full' }],
        },
        {
          id: 'ex-trials-significance',
          q: 'Does “no statistically significant difference” mean the two groups were the same?',
          a: 'No. It means the data couldn’t rule out chance as the explanation for any difference, not that there was none. Cochrane warns that a common mistake is to confuse “no evidence of an effect” with “evidence of no effect”. A small trial especially can miss a real but modest difference, so look at the size and uncertainty of the estimate.',
          sources: [{ label: 'Cochrane Handbook, chapter 15: Interpreting results', url: 'https://www.cochrane.org/authors/handbooks-and-manuals/handbook/current/chapter-15' }],
        },
      ],
      check: {
        prompt: 'A large survey finds older adults who walk more have better memory. What’s its main weakness for showing cause?',
        options: [
          { text: 'Walkers may differ in health or income, and early decline can reduce walking.', correct: true, feedback: 'Right. Confounding and reverse causation both fit the same pattern. Association is not proof that walking protects memory.' },
          { text: 'None. With enough people taking part, a survey like this proves that walking protects memory.', misconception: 'Big sample = causal proof', feedback: 'A bigger sample makes the pattern more precise, not more causal. The groups can still differ in ways that drive memory.' },
          { text: 'Surveys are useless and can never tell us anything about exercise.', misconception: 'Observational = worthless', feedback: 'Observational studies are good at tracking long-term patterns. They just can’t, on their own, separate cause from confounding.' },
          { text: 'It actually proves the reverse: good memory is what makes people walk.', misconception: 'Swapping one certainty for another', feedback: 'Reverse causation is a possibility, not a proven conclusion. The survey alone can’t tell which direction, or both, is at work.' },
        ],
      },
      retry: {
        prompt: 'In the walking trial, walkers’ hippocampal volume rose about 2% while the stretching group’s fell, yet memory improved similarly in both. What’s the fair summary?',
        options: [
          { text: 'It caused a volume difference here, but no memory edge over stretching was shown.', correct: true, feedback: 'Exactly. The trial supports a causal claim about volume in this population, not a matching memory advantage.' },
          { text: 'So walking will improve memory for everyone over 60 who takes it up.', misconception: 'Generalising from one small trial', feedback: 'There was no significant memory difference between groups, and a small, older sample can’t establish a result for everyone.' },
          { text: 'The bigger hippocampus proves walkers’ memory got better than stretchers’.', misconception: 'Structure change = function change', feedback: 'Volume and memory were measured separately, and the memory difference between groups wasn’t significant. A brain change isn’t automatically a better ability.' },
          { text: 'Since both groups’ memory improved, walking had no effect of any kind on them.', misconception: 'No memory difference = no effect', feedback: 'The trial found a volume difference between groups. No memory difference doesn’t mean nothing happened.' },
        ],
      },
    },
    {
      id: 'ex-claims',
      title: '“Supports brain health”, not “boosts your brain”',
      takeaway: '“Brain change” can mean very different outcomes; the evidence supports modest, specific claims, not a guaranteed dose, IQ boost or dementia protection.',
      hook: 'Rita’s son is now planning to walk exactly 150 minutes a week “to grow his hippocampus and dementia-proof his brain.” What would the evidence actually let him promise?',
      explain: [
        '“Brain change” can mean mood after one session, a test score, blood flow, MRI volume or dementia diagnoses. These are **different outcomes**.',
        'A meta-analysis of eight trials, 554 healthy older adults, found improved **fitness** but no significant average **hippocampal-volume** effect, from a small evidence base. The WHO target of 150 to 300 minutes of moderate activity a week is a general adult target, not a brain threshold.',
        'So “supports brain health” is better grounded than “boosts IQ” or “prevents dementia”.',
      ],
      visual: { panel: 2, caption: 'No universal dose promise: research doesn’t establish one brain-changing prescription for everyone. A conceptual drawing.' },
      sources: [
        { label: 'Balbim et al. (2023), trial meta-analysis of hippocampal volume', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10828456/' },
        { label: 'WHO guidelines on physical activity (2020)', url: 'https://www.ncbi.nlm.nih.gov/books/NBK566048/' },
        { label: 'WHO dementia risk-reduction recommendations', url: 'https://www.ncbi.nlm.nih.gov/books/NBK623908/' },
      ],
      example: {
        title: 'Check the son’s plan against the evidence',
        steps: [
          { text: '**“150 minutes a week”** is the WHO general adult target for health, not a proven brain-specific dose.' },
          { text: '**“Grow my hippocampus”:** one trial found a volume difference, but pooled across eight trials there was no significant average effect.' },
          { text: '**“Dementia-proof”:** WHO’s newer guidance recommends activity to reduce dementia risk for adults with normal cognition, rated moderate certainty. Reducing risk isn’t a guarantee.' },
          { text: 'The honest plan: walking is well supported for broad health and may support thinking. It can’t be promised to change any one brain.' },
        ],
      },
      trails: [
        {
          id: 'ex-claims-older-adults',
          q: 'Is there more to activity guidelines for older adults than minutes of walking?',
          a: 'Yes. The NHS advises adults over 65 to do at least 150 minutes of moderate activity a week, and also activities that improve **strength, balance and flexibility** on at least 2 days a week, and to break up long periods of sitting. These are general health guidelines, not a brain prescription.',
          sources: [{ label: 'NHS, Physical activity guidelines for older adults', url: 'https://www.nhs.uk/live-well/exercise/physical-activity-guidelines-older-adults/' }],
        },
        {
          id: 'ex-claims-moderate',
          q: 'How can you tell whether a walk counts as “moderate” intensity?',
          a: 'The NHS offers a simple test: at moderate intensity you can still **talk, but not sing**. At vigorous intensity you breathe much harder and can only say a few words before pausing for breath. The NHS lists walking for health as moderate, and walking at a slow pace as light.',
          sources: [{ label: 'NHS, Physical activity guidelines for older adults', url: 'https://www.nhs.uk/live-well/exercise/physical-activity-guidelines-older-adults/' }],
        },
        {
          id: 'ex-claims-dementia-risk',
          q: 'If activity can’t guarantee protection, what else is linked to dementia risk?',
          a: 'The NHS says there’s no guaranteed way to prevent dementia, but estimates that changing modifiable risk factors could prevent around **4 in 10 cases**. Besides inactivity, these include high blood pressure, smoking, heavy drinking, hearing loss, loneliness and untreated depression. Those are population estimates, not a promise for any one person.',
          sources: [{ label: 'NHS, Can dementia be prevented?', url: 'https://www.nhs.uk/conditions/dementia/dementia-prevention/' }],
        },
      ],
      activity: { id: 'claims' },
      check: {
        prompt: 'One trial found walking increased hippocampal volume, but a meta-analysis of eight trials found no significant average effect. How do these fit together?',
        options: [
          { text: 'One trial’s result didn’t hold on average across a small evidence base.', correct: true, feedback: 'Right. Single studies vary, and the pooled evidence base was small. Brain-volume change from exercise is possible but not a reliable promise.' },
          { text: 'The meta-analysis proves the earlier walking trial’s results must have been faked.', misconception: 'Disagreement = fraud', feedback: 'Studies differ in samples, programmes and chance. A pooled average not matching one trial is normal, not evidence of fraud.' },
          { text: 'Together they prove exercise does nothing useful for the brain or the body.', misconception: 'No volume effect = no benefit', feedback: 'Fitness did improve in those trials, and WHO recognises broad benefits. No average volume change isn’t the same as no benefit.' },
          { text: 'Fitness improved, so brain volume must have grown too and the scans just missed it.', misconception: 'Fitness gains = brain gains', feedback: 'Fitness and hippocampal volume are different outcomes. Better fitness was found; a matching volume change on average was not.' },
        ],
      },
      retry: {
        prompt: 'Rita reads that adults should aim for 150 to 300 minutes of moderate activity a week. What is that figure?',
        options: [
          { text: 'A general adult health target from WHO, not a proven brain-specific threshold.', correct: true, feedback: 'Exactly. It’s guidance for overall health. Research can’t promise that any dose will enlarge a brain structure or improve everyone’s memory.' },
          { text: 'The dose proven to enlarge the hippocampus in every adult who reaches it.', misconception: 'A proven brain dose', feedback: 'No dose is proven to enlarge a brain structure. Pooled trials didn’t even find a significant average volume effect.' },
          { text: 'A guarantee: hit it every week and dementia can’t happen to you.', misconception: 'Activity guarantees prevention', feedback: 'Activity is recommended to reduce risk, which is not a guarantee. Research can’t promise prevention for an individual.' },
          { text: 'A number for athletes only; it doesn’t apply to people of Rita’s age.', misconception: 'Guidance is only for athletes', feedback: 'It’s the WHO general adult target, not an athletes’ figure. It’s about overall health rather than the brain specifically.' },
        ],
      },
    },
  ],
  transfer: {
    intro: 'A new situation. No walking group this time. A primary school (made up) adds ten-minute movement breaks to every school day.',
    check: {
      prompt: 'A parent says: “Test scores will jump and the kids’ brains will grow, like in that walking study.” Which reply fits the evidence best?',
      options: [
        { text: 'Maybe a small, short-lived boost; lasting gains in children need their own trials.', correct: true, feedback: 'Yes. Short-term effects are small and task-specific, and a trial in older adults can’t establish the same result for children.' },
        { text: 'Yes. The walking trial already proves that movement grows every child’s brain.', misconception: 'Generalising across ages', feedback: 'That trial studied 120 adults in their sixties. It can’t establish the same result at other ages, and it measured volume, not test scores.' },
        { text: 'No. Short movement breaks can’t affect children’s thinking or test scores in any way.', misconception: 'Over-correcting to no effect', feedback: 'Single bouts have shown small average gains on some thinking tasks. The problem is promising big, lasting gains without evidence.' },
        { text: 'Only if each child reaches 150 minutes a week, the brain-growth dose.', misconception: 'A proven brain dose', feedback: 'There’s no proven brain-growth dose. The 150-minute figure is a general adult health target, not a brain threshold.' },
      ],
    },
    retry: {
      prompt: 'A headline says: “Active 80-year-olds have sharper memories. Exercise prevents memory loss.” What’s the key problem with that conclusion?',
      options: [
        { text: 'It’s an association: active people may differ, and decline can reduce activity.', correct: true, feedback: 'Right. Confounding and reverse causation can produce the same pattern. Association is not proof of prevention.' },
        { text: 'None. Following real people for years is enough to prove prevention.', misconception: 'Observation over time = proof', feedback: 'Long follow-up shows patterns, but active people may differ in health, income or education. Only the design, not the duration, tackles that.' },
        { text: 'The study is worthless, since observational research can never tell us anything.', misconception: 'Observational = worthless', feedback: 'Observational studies can track real long-term patterns. They just can’t, on their own, show that exercise prevents memory loss.' },
        { text: 'It proves the reverse: sharp memory is what keeps people active.', misconception: 'Swapping one certainty for another', feedback: 'Reverse causation is possible, not proven. The headline’s data alone can’t tell which way the arrow points.' },
      ],
    },
  },
  recap: 'Exercise can briefly sharpen some thinking and may support the brain over time through several plausible pathways, but trials show modest, specific effects in specific groups: “supports brain health” is fair, “boosts IQ” or “prevents dementia” is not.',
};

// Lesson: harvard-happiness-study. Schema: lesson-data.js. Registers into window.lessonData (initialised there).
window.lessonData['harvard-happiness-study'] = {
  title: 'The Harvard happiness study, through one podcast claim',
  minutes: 10,
  scenario: {
    name: 'Nora and the podcast',
    setup: 'Nora, 31, has just moved to a new city. On her commute a podcast host announces: “An 85-year Harvard study proved relationships are the secret to happiness.” She’s tempted to sign up for every meetup going. Nora and the podcast are made up. The study is real.',
  },
  interactives: {
    designs: {
      type: 'compare',
      prompt: 'Imagine three ways to study relationships and later life. **Look at each one**, then compare them side by side.',
      predict: {
        prompt: 'Before you look: which design could best show that relationships *cause* better later health?',
        options: ['Asking 80-year-olds to recall their thirties', 'Following the same people for decades', 'Randomly assigning people to relationship conditions'],
      },
      facts: [
        { id: 'when', label: 'When information is recorded' },
        { id: 'memory', label: 'Relies on memory of the distant past?' },
        { id: 'change', label: 'Shows the same people changing over time?' },
        { id: 'who', label: 'Who decides people’s relationships?' },
        { id: 'cause', label: 'Can it rule out health, personality or resources driving both?' },
      ],
      scenarios: [
        {
          id: 'recall',
          label: 'Ask once, looking back',
          values: {
            when: 'Once, in old age',
            memory: 'Yes, heavily',
            change: 'Only as remembered',
            who: 'Their own lives',
            cause: 'No',
          },
        },
        {
          id: 'harvard',
          label: 'Follow for decades (Harvard)',
          values: {
            when: 'Repeatedly, decades apart',
            memory: 'Much less: reports are made at the time',
            change: 'Yes',
            who: 'Their own lives',
            cause: 'No: without [[random assignment|random-assignment]], [[confounding]] and reverse direction remain',
          },
        },
        {
          id: 'experiment',
          label: 'Random assignment (never done here)',
          values: {
            when: 'Before and after the assigned condition',
            memory: 'Not needed',
            change: 'Yes, for the study period',
            who: 'Researchers, by chance',
            cause: 'Designed to: chance, not life, sorts people into groups',
          },
        },
      ],
      observe: 'Following people for decades fixes the **memory** problem, which is the study’s real strength. It doesn’t fix the **cause** problem: people still chose their own relationships, so health, personality and resources can shape both.',
      note: 'Simplified. The third column is hypothetical; the study never assigned anyone to relationship conditions.',
    },
    claims: {
      type: 'sorter',
      prompt: 'Nora finds a dozen articles about the study. **Sort each claim**: does it fit what the study shows, or overreach?',
      buckets: [
        { id: 'fits', label: 'Fits the evidence' },
        { id: 'over', label: 'Overreaches' },
      ],
      items: [
        { id: 'assoc', text: 'Close relationships are associated with aspects of wellbeing and health in later life.', bucket: 'fits', why: 'That’s the broad association, stated as an association.' },
        { id: 'secret', text: 'Harvard proved relationships are the secret to happiness.', bucket: 'over', why: 'The study is observational and its aim was broader than happiness. It didn’t prove cause or find one secret.' },
        { id: 'quality', text: 'In one study of older couples, marital satisfaction, not time with others, went with a weaker health–happiness link.', bucket: 'fits', why: 'That’s the 2010 finding, about 47 couples, as an association.' },
        { id: 'marriage', text: 'A good marriage prevents illness.', bucket: 'over', why: 'The couples study didn’t show a good marriage prevents illness or removes pain.' },
        { id: 'everyone', text: 'The findings apply equally to women and to people in any country today.', bucket: 'over', why: 'The original cohorts were men from one time and place. Including partners broadens the work but doesn’t make it representative.' },
        { id: 'shrink', text: 'In one analysis of 235 men, emotional-support networks shrank by about half between ages 30 and 90.', bucket: 'fits', why: 'A 2024 analysis found that, with the authors noting the all-male US sample limits generalisation.' },
        { id: 'formula', text: 'The study tested a happiness formula and found it works.', bucket: 'over', why: 'Tending relationships is a practical implication people draw, not an intervention the cohort trialled.' },
        { id: 'childhood', text: 'Warmer childhood family environments were linked with greater late-life security in intimate relationships.', bucket: 'fits', why: 'A 2016 analysis of 81 men found this association; its authors caution that observation can’t establish causation.' },
      ],
      observe: 'Every claim that fits is an **association** about a particular group. The overreaches turn it into a cause, a guarantee, a formula or a rule for everyone.',
    },
  },
  glossary: {
    cohort: { term: 'Cohort', def: 'A group of people who share a common trait, such as birth year, and are observed over a period of time as part of a study.', source: { label: 'NCI Dictionary of Cancer Terms, cohort', url: 'https://www.cancer.gov/publications/dictionaries/cancer-terms/def/cohort' } },
    'observational-study': { term: 'Observational study', def: 'A study in which people are observed or outcomes are measured, with no attempt to change what happens, for example by giving a treatment.', source: { label: 'NCI Dictionary of Cancer Terms, observational study', url: 'https://www.cancer.gov/publications/dictionaries/cancer-terms/def/observational-study' } },
    'random-assignment': { term: 'Random assignment', def: 'Assigning participants to groups by chance, so neither the researcher nor the participant chooses. It lets the groups’ outcomes be compared more fairly.', source: { label: 'NCI Dictionary of Cancer Terms, randomization', url: 'https://www.cancer.gov/publications/dictionaries/cancer-terms/def/randomization' } },
    confounding: { term: 'Confounding', def: 'When a third factor, linked to both of two things, creates an apparent association between them. For example, social class may link both height and school achievement.', source: { label: 'Lancaster Glossary of Child Development, Confounding variable', url: 'https://www.lancaster.ac.uk/fas/psych/glossary/confounding_variable/' } },
    'selection-bias': { term: 'Selection bias', def: 'An error in who ends up in a study. If the people studied differ in important ways from the larger population they come from, the results may not hold for that population.', source: { label: 'NCI Dictionary of Cancer Terms, selection bias', url: 'https://www.cancer.gov/publications/dictionaries/cancer-terms/def/selection-bias' } },
  },
  concepts: [
    {
      id: 'hh-design',
      title: 'What the study actually is',
      takeaway: 'The “Harvard happiness study” is the Harvard Study of Adult Development: a still-running observational study following people across adulthood since 1938.',
      hook: 'Nora searches for the “Harvard happiness study” and can’t find anything by that name. What she finds instead is a study that started in 1938 and is still going.',
      predict: {
        prompt: 'Quick guess (no score): what kind of study do you think it is?',
        options: ['An experiment that assigned people to have close relationships', 'A study that observed the same people for decades', 'A one-off survey of happy people'],
        reveal: 'It’s the second. Researchers followed people for decades, observing how their lives unfolded. Nobody was assigned to have close relationships, and that matters for what it can show.',
      },
      explain: [
        'The popular name belongs to the **Harvard Study of Adult Development**. It began in 1938 with 268 Harvard College men. A separate study followed 456 boys from disadvantaged Boston neighbourhoods; the two [[cohorts|cohort]] were later combined. Partners and a second generation were added later.',
        'Researchers repeatedly gathered interviews, questionnaires and health information. Its strength is the **long view**: reports made decades apart, not just old memories.',
        'It’s **[[observational|observational-study]]**. Its official aim is broader than happiness: healthy ageing, wellbeing and relationships.',
      ],
      analogy: 'It’s less like a recipe test kitchen and more like a decades-long diary kept by many people at once: rich and revealing about how lives unfold, but nobody chose the ingredients for them.',
      visual: { panel: 0, caption: 'A longitudinal view: researchers followed cohorts across decades. A conceptual drawing.' },
      sources: [{ label: 'Study of Adult Development: official history', url: 'https://www.adultdevelopmentstudy.org/grantandglueckstudy' }],
      example: {
        title: 'How one participant’s record builds up (illustrative)',
        steps: [
          { text: '**As a young man**, he’s interviewed and answers questionnaires about his life, work and family.' },
          { text: '**Decades later** he answers again, and researchers collect health information. Later still, his partner and children may take part.' },
          { text: 'Because each report was made **at the time**, researchers can compare his thirties with his seventies without relying on his memory of them.' },
          { text: 'What they can’t do is say what his life would have been with different relationships. Nobody assigned them.' },
        ],
      },
      check: {
        prompt: 'Which description of the “Harvard happiness study” is most accurate?',
        options: [
          { text: 'A long-running observational study following the same people through adulthood.', correct: true, feedback: 'Right. It’s prospective and observational: it records lives as they unfold, decades apart, without assigning anyone to conditions.' },
          { text: 'An experiment that randomly assigned people to close or distant relationships.', misconception: 'It was an experiment', feedback: 'Nobody was assigned to relationship conditions. People lived their own lives, and researchers observed them repeatedly.' },
          { text: 'A one-time happiness survey of Harvard students, carried out back in 1938.', misconception: 'A single snapshot', feedback: 'It began in 1938 but kept going, gathering reports repeatedly for nearly nine decades and adding a second cohort from Boston.' },
          { text: 'A study that was designed mainly to find out the secret of happiness.', misconception: 'Its aim was happiness', feedback: 'Its official focus is broader: predictors of healthy ageing, wellbeing and intimate relationships. “Happiness study” is a popular nickname.' },
        ],
      },
      retry: {
        prompt: 'What is the study’s main strength compared with asking older people about their past?',
        options: [
          { text: 'Reports made decades apart, so it doesn’t rely only on memory.', correct: true, feedback: 'Exactly. Comparing what people said at 30 with what they say at 70 avoids leaning on memories of the past.' },
          { text: 'Random assignment, which lets it prove what causes happiness.', misconception: 'It was an experiment', feedback: 'There was no random assignment. Its strength is the long view, not causal proof.' },
          { text: 'A sample that represents everyone alive today, all around the world.', misconception: 'The sample is representative', feedback: 'The original cohorts were men from one era and two very specific groups. Representativeness is a limit, not a strength.' },
          { text: 'It asked the same short questions every year without ever changing them.', misconception: 'One unchanged protocol', feedback: 'Measures and questions evolved over the decades, and different papers analyse different subsets.' },
        ],
      },
      trails: [
        {
          id: 'hh-design-jfk',
          q: 'Was John F. Kennedy really one of the participants?',
          a: 'Yes. The Harvard Gazette lists the future President John F. Kennedy and Washington Post editor Ben Bradlee among the original Grant Study recruits. Women weren’t included at the start because Harvard College was still all-male.',
          sources: [{ label: 'Harvard Gazette (2017), Harvard study on how to live a healthy and happy life', url: 'https://news.harvard.edu/gazette/story/2017/04/over-nearly-80-years-harvard-study-has-been-showing-how-to-live-a-healthy-and-happy-life/' }],
        },
        {
          id: 'hh-design-directors',
          q: 'Who has run the study since 1938?',
          a: 'Four directors, as of 2017. Under the first, Clark Heath (1938–1954), the study reflected the era’s biological determinism, measuring skulls and even analysing handwriting. George Vaillant, director from 1972 to 2004, emphasised relationships. The fourth, Robert Waldinger, expanded the work to the men’s wives and children.',
          sources: [{ label: 'Harvard Gazette (2017), Harvard study on how to live a healthy and happy life', url: 'https://news.harvard.edu/gazette/story/2017/04/over-nearly-80-years-harvard-study-has-been-showing-how-to-live-a-healthy-and-happy-life/' }],
        },
        {
          id: 'hh-design-grant',
          q: 'Why is the Harvard group called the Grant Study?',
          a: 'After W. T. Grant, who first funded the project at Harvard University Health Services with a $60,000 grant in 1938. The study’s other original group, the Glueck Study, is 456 men who grew up in inner-city Boston neighbourhoods.',
          sources: [{ label: 'Study of Adult Development, Grant and Glueck Study', url: 'https://www.adultdevelopmentstudy.org/grantandglueckstudy' }],
        },
      ],
    },
    {
      id: 'hh-quality',
      title: 'Quality, not a tally of contacts',
      takeaway: 'In one study of older couples, relationship satisfaction, not time spent with others, went with a weaker link between poor health and low happiness.',
      hook: 'Nora drafts a plan: five meetups a week, as many new contacts as possible. “More people, more happiness,” she reasons. Is that what the study found?',
      predict: {
        prompt: 'Quick guess (no score): in a study of older couples, what softened the dip in happiness on days of poorer health?',
        options: ['Simply spending more time with other people', 'Being more satisfied with their marriage', 'Neither made any difference'],
        reveal: 'Greater marital satisfaction went with a smaller dip. Simply spending more time with others did **not**. It’s an association in a small sample, but it points at quality, not quantity.',
      },
      explain: [
        'In a 2010 study, 47 older couples reported their happiness, perceived health and time with others for eight days. Researchers also assessed marital satisfaction.',
        'More health problems coincided with lower daily happiness. Greater marital satisfaction went with a **weaker** link between poorer health and lower happiness. Time with others did **not** buffer it.',
        'That points to relationship **quality** as a possible emotional resource under strain. It is not a tally of contacts, marital status, or a guarantee of health.',
      ],
      visual: { panel: 1, caption: 'Relationships are associated: relationship quality correlates with aspects of wellbeing. A conceptual drawing.' },
      sources: [{ label: 'Waldinger & Schulz (2010), daily mood in older couples', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC2896234/' }],
      example: {
        title: 'Read the couples study one step at a time',
        steps: [
          { text: '**Who:** 47 older couples from the Harvard cohort, both partners healthy and able to be interviewed. A small, selected sample.' },
          { text: '**What they tracked:** daily happiness, perceived health and time with others for eight days, plus marital satisfaction.' },
          { text: '**What emerged:** on worse-health days, happiness dipped less for the more satisfied couples. Extra hours with people didn’t soften it.' },
          { text: '**What it can’t say:** that satisfaction **caused** the difference. And for Nora, five meetups a week is a tally, not the quality this study points to.' },
        ],
      },
      check: {
        prompt: 'What does the 2010 couples study suggest about Nora’s “five meetups a week” plan?',
        options: [
          { text: 'It points to quality, not number of contacts, and only as an association.', correct: true, feedback: 'Right. Time with others didn’t buffer the health–happiness link; satisfaction did, as an association in a small group of older couples.' },
          { text: 'It strongly backs her plan: more hours with people means more happiness.', misconception: 'More contacts = more happiness', feedback: 'That’s the part the study didn’t find. Simply spending more time with others did not buffer the dip in happiness.' },
          { text: 'It shows that being married is what makes people happy, so she should marry.', misconception: 'Marital status is the key', feedback: 'All participants were couples. What varied was satisfaction, which points to quality, not marital status itself.' },
          { text: 'It shows relationships make no real difference to happiness at all.', misconception: 'Over-correcting to no link', feedback: 'Satisfaction did go with a weaker health–happiness link. The finding is about quality, not that relationships don’t matter.' },
        ],
      },
      retry: {
        prompt: 'In the couples study, more satisfied couples’ happiness dipped less on poor-health days. Which conclusion goes too far?',
        options: [
          { text: 'That a satisfying marriage prevents illness and removes pain.', correct: true, feedback: 'Right, that goes too far. The study suggests satisfaction may help with everyday strain; it didn’t show a good marriage prevents illness or removes pain.' },
          { text: 'That relationship quality may be an emotional resource under strain.', misconception: 'Confusing a cautious reading with an overreach', feedback: 'That’s a fair, cautious reading. It describes a possible resource, not a cure, which is how the researchers framed it.' },
          { text: 'That simply spending more time with others didn’t buffer the dip.', misconception: 'Confusing the finding with an overreach', feedback: 'That was actually one of the findings. Time with others did not buffer the health–happiness link.' },
          { text: 'That the sample was small and selected, so causation isn’t shown.', misconception: 'Confusing a limit with an overreach', feedback: 'That’s a correct caveat, not an overreach. With 47 selected couples, the study can’t show satisfaction caused the difference.' },
        ],
      },
      trails: [
        {
          id: 'hh-quality-smoking',
          q: 'Is loneliness really as dangerous as smoking?',
          a: 'Robert Waldinger has said loneliness is “as powerful as smoking or alcoholism”. Behind such comparisons are reviews like Holt-Lunstad and colleagues’ 2010 meta-analysis: across 148 studies and over 300,000 people, stronger social relationships went with a 50% higher likelihood of survival, comparable to well-established risk factors. It’s still an association.',
          sources: [{ label: 'Harvard Gazette (2017), Harvard study on how to live a healthy and happy life', url: 'https://news.harvard.edu/gazette/story/2017/04/over-nearly-80-years-harvard-study-has-been-showing-how-to-live-a-healthy-and-happy-life/' }, { label: 'Holt-Lunstad, Smith & Layton (2010), Social relationships and mortality risk', url: 'https://doi.org/10.1371/journal.pmed.1000316' }],
        },
        {
          id: 'hh-quality-bickering',
          q: 'Do couples who argue a lot lose the benefit?',
          a: 'Not necessarily, according to Waldinger. He has said some of the study’s couples in their eighties bickered day in and day out, but as long as they felt they could count on each other when things got tough, the arguments didn’t seem to take a toll on their memories.',
          sources: [{ label: 'Harvard Gazette (2017), Harvard study on how to live a healthy and happy life', url: 'https://news.harvard.edu/gazette/story/2017/04/over-nearly-80-years-harvard-study-has-been-showing-how-to-live-a-healthy-and-happy-life/' }],
        },
      ],
    },
    {
      id: 'hh-cause',
      title: 'Long-running isn’t the same as causal',
      takeaway: 'Decades of follow-up beat memory, but without random assignment, confounding, reverse direction and survivor selection still limit causal claims.',
      hook: 'The podcast says the study “proved” relationships cause happiness. Nearly nine decades of data sounds like proof. Before deciding, compare three ways the question could be studied.',
      activity: { id: 'designs', placement: 'before-explain' },
      explain: [
        'Long follow-up can’t remove **confounding** or **reverse direction**. Health, personality, resources and relationships can all influence one another, so a link between them doesn’t show which drives which.',
        'There’s **[[selection|selection-bias]]** too. Late-life participants who are alive, partnered, healthy enough and willing are a selected subset; the authors caution that survivors may differ from those who died or whose relationships ended.',
        'So the honest claim is an association.',
      ],
      visual: { panel: 2, caption: 'Association is not causation: the study does not prove one secret to happiness. A conceptual drawing.' },
      sources: [
        { label: 'Waldinger & Schulz (2010)', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC2896234/' },
        { label: 'Waldinger & Schulz (2016), childhood environment and late-life relationships', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5097674/' },
      ],
      example: {
        title: 'Three other stories that fit the same data',
        steps: [
          { text: '**Story 1, the podcast’s:** warm relationships lead to better health and happiness.' },
          { text: '**Story 2, reverse direction:** healthier people find it easier to build and keep warm relationships.' },
          { text: '**Story 3, a third factor:** personality or resources shape both relationships and health.' },
          { text: '**Story 4, selection:** the people still in the study late in life are those who survived and stayed partnered. All four can produce the same association.' },
        ],
      },
      check: {
        prompt: 'Why doesn’t following people for nearly nine decades, on its own, prove that relationships cause health and happiness?',
        options: [
          { text: 'No one was randomly assigned, so health, personality and resources could drive both.', correct: true, feedback: 'Right. Long follow-up solves the memory problem, not the cause problem. Confounding and reverse direction remain.' },
          { text: 'It does prove it: eighty-five years of data is far too much to be wrong.', misconception: 'Long duration = causal proof', feedback: 'Duration adds detail, not random assignment. People still chose their relationships, so other factors can explain the link.' },
          { text: 'Because observational studies are unreliable, and so their findings mean nothing at all.', misconception: 'Observational = worthless', feedback: 'That over-corrects. The association is real and informative. It just can’t, on its own, show cause and direction.' },
          { text: 'Because the researchers changed some of the questions over the decades.', misconception: 'Changing measures is the main flaw', feedback: 'Measures did evolve, which needs care. But the core reason it can’t prove cause is the lack of random assignment.' },
        ],
      },
      retry: {
        prompt: 'The couples study required both partners to be healthy enough to be interviewed. Why does that matter for its conclusions?',
        options: [
          { text: 'Those still partnered and healthy may differ from those who died or separated.', correct: true, feedback: 'Exactly. A selected subset can make a pattern look different from what it would be in everyone who started.' },
          { text: 'It doesn’t matter at all, because healthy couples are typical of everyone.', misconception: 'Selection doesn’t matter', feedback: 'The authors themselves caution that survivors may differ from those who died or whose relationships ended.' },
          { text: 'It proves that being healthy is what makes for happier marriages later on.', misconception: 'Selection reveals a cause', feedback: 'The selection rule is a limit on the sample, not a finding. It can’t prove what causes happy marriages.' },
          { text: 'It means the results are made up and should be thrown away.', misconception: 'Limited = invalid', feedback: 'A selected sample limits how far results generalise. It doesn’t make them invented or useless.' },
        ],
      },
      trails: [
        {
          id: 'hh-cause-experiment',
          q: 'Why not just run an experiment on relationships?',
          a: 'You can’t assign people a spouse or friends by chance. Researchers can, though, randomly assign people to programmes meant to reduce loneliness. A 2011 meta-analysis found randomised studies showed smaller effects than looser designs, and the most successful interventions tackled unhelpful ways of thinking about social situations.',
          sources: [{ label: 'Masi et al. (2011), A meta-analysis of interventions to reduce loneliness', url: 'https://doi.org/10.1177/1088868310377394' }],
        },
        {
          id: 'hh-cause-ill',
          q: 'Does the link hold for people who were already ill?',
          a: 'In one large review, yes. Holt-Lunstad and colleagues’ meta-analysis of 148 studies found the link between stronger relationships and survival held across age, sex, initial health status, cause of death and follow-up period. That weakens “only healthy people keep friends” as the whole story, though it still can’t prove cause.',
          sources: [{ label: 'Holt-Lunstad, Smith & Layton (2010), Social relationships and mortality risk', url: 'https://doi.org/10.1371/journal.pmed.1000316' }],
        },
      ],
    },
    {
      id: 'hh-who',
      title: 'Whose lives, and which retelling?',
      takeaway: 'The original cohorts were men from a particular era and background; check popular retellings against what the study measured and who it studied.',
      hook: 'Nora notices something the podcast skipped. She’s a woman, born in the 1990s, living in a different city and era. Do findings about men born around a century ago apply to her?',
      explain: [
        'The original cohorts were **men**. Harvard men were selected as healthy, promising students; the Boston cohort reflected a particular time and recruitment purpose. The 2010 couples sample was entirely Caucasian.',
        'Adding partners and descendants broadens the research but doesn’t make it **representative** of today’s population, women’s lives, other racial groups or other societies.',
        'Popular retellings compress all this into a slogan. Check them against what was measured, and in whom.',
      ],
      sources: [
        { label: 'Waldinger & Schulz (2016)', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5097674/' },
        { label: 'Petrova et al. (2024), support networks from 30 to 90', url: 'https://pubmed.ncbi.nlm.nih.gov/39146058/' },
      ],
      example: {
        title: 'Turn the slogan back into a finding',
        steps: [
          { text: '**Slogan:** “Harvard proved relationships are the secret to happiness.”' },
          { text: '**Design check:** observational, so “proved” becomes “is associated with”.' },
          { text: '**Measure check:** the study’s aim was broader than happiness, and one key finding was about relationship **quality**, not quantity.' },
          { text: '**Who check:** mostly men from specific groups and eras. Result: close relationships are associated with aspects of later wellbeing, in these cohorts. Useful for Nora, but not a formula.' },
        ],
      },
      activity: { id: 'claims' },
      check: {
        prompt: 'Why should Nora be careful applying the study’s findings directly to her own life?',
        options: [
          { text: 'The cohorts were men of a particular era and background; findings may not transfer.', correct: true, feedback: 'Right. The findings may still be relevant, but the cohorts’ composition and history limit how directly they generalise.' },
          { text: 'Because findings about relationships can only ever apply to people born in Boston.', misconception: 'All-or-nothing generalisation', feedback: 'That swings too far. The issue isn’t that findings apply nowhere else; it’s that we can’t assume they transfer unchanged.' },
          { text: 'There’s no need for care, since adding partners and children made the sample representative.', misconception: 'Broader = representative', feedback: 'Including partners and descendants broadens the research but doesn’t make it representative of today’s population or other societies.' },
          { text: 'Because the study only ever measured happiness, and never health or relationships.', misconception: 'It only measured happiness', feedback: 'It gathered interviews, questionnaires and health information. Its aim was broader than happiness.' },
        ],
      },
      retry: {
        prompt: 'A headline reads: “Relationships are the secret to happiness.” What nuance is it missing?',
        options: [
          { text: 'It’s observational, relationship quality matters, and outcomes have many influences.', correct: true, feedback: 'Exactly. The slogan turns an association into a cause, quantity into a secret, and drops the cohort’s limits.' },
          { text: 'Nothing. That’s exactly what the study set out to test and found.', misconception: 'The slogan is the finding', feedback: 'The study’s aim was broader, nobody was assigned to relationships, and one key finding was about quality, not a single secret.' },
          { text: 'That the study actually found relationships don’t really matter for long-term happiness.', misconception: 'Over-correcting to no link', feedback: 'Close relationships are associated with aspects of later wellbeing. The problem is the causal slogan, not the association.' },
          { text: 'Only that the right number of friends to have, five, was left out.', misconception: 'There’s a magic number', feedback: 'There’s no magic number. One analysis found support networks shrink with age, and the couples study pointed at quality, not count.' },
        ],
      },
      trails: [
        {
          id: 'hh-who-priorities',
          q: 'Why might priorities around relationships change with age?',
          a: 'One account is Laura Carstensen’s socioemotional selectivity theory. As people sense less time ahead, regulating their emotional states becomes more important than other goals. She argues the shift comes with age, but also appears when relocation, illness or war shortens a person’s sense of future time.',
          sources: [{ label: 'Carstensen (2006), The influence of a sense of time on human development', url: 'https://doi.org/10.1126/science.1127488' }],
        },
        {
          id: 'hh-who-next-gen',
          q: 'Is the study now including women and younger people?',
          a: 'In part. More than a decade before 2017, researchers began including the men’s wives, and they expanded to their children, about 1,300 people then in their 50s and 60s, in a second-generation study. These are still the families of the original two groups, not a cross-section of the population.',
          sources: [{ label: 'Harvard Gazette (2017), Harvard study on how to live a healthy and happy life', url: 'https://news.harvard.edu/gazette/story/2017/04/over-nearly-80-years-harvard-study-has-been-showing-how-to-live-a-healthy-and-happy-life/' }],
        },
      ],
    },
  ],
  transfer: {
    intro: 'A new situation. No podcast this time. A wellness app cites a long-running study (made up for this question): people who volunteer regularly live longer. Its banner says: “Volunteer to add years to your life!”',
    check: {
      prompt: 'What’s the most accurate response to the app’s banner?',
      options: [
        { text: 'It’s an association: healthier or better-off people may be more able to volunteer.', correct: true, feedback: 'Yes. Without random assignment, reverse direction and third factors could produce the same pattern. “Adds years” is a causal claim the design can’t make.' },
        { text: 'It must be causal, since the study ran for many years and followed real people closely.', misconception: 'Long duration = causal proof', feedback: 'Long follow-up shows patterns over time. It doesn’t tell you whether volunteering caused longer life or healthier people volunteered.' },
        { text: 'It’s meaningless, since only experiments can ever tell us anything useful.', misconception: 'Observational = worthless', feedback: 'That over-corrects. A long-running association is informative. It just can’t carry a causal promise on its own.' },
        { text: 'It proves the reverse: living longer is what makes people go out and volunteer.', misconception: 'Swapping one certainty for another', feedback: 'Reverse direction is possible, not proven. The design can’t settle which way the link runs.' },
      ],
    },
    retry: {
      prompt: 'Suppose that study followed only men from one city, born in the 1930s. Your aunt, living abroad today, asks whether it applies to her. Best answer?',
      options: [
        { text: 'Maybe, but that cohort limits how far it generalises; replication in diverse groups would help.', correct: true, feedback: 'Right. A cohort’s era and make-up limit generalisation. Converging evidence from diverse populations makes a finding more trustworthy.' },
        { text: 'Yes, completely. Human nature is the same everywhere, in every era.', misconception: 'Findings generalise automatically', feedback: 'Demographic and historical limits matter. A specific cohort can’t be assumed to represent everyone today.' },
        { text: 'No, not at all. Findings from one group of people can never tell us anything useful about another.', misconception: 'Findings never generalise', feedback: 'That swings too far. Findings may well be relevant; you just can’t assume they transfer unchanged.' },
        { text: 'Only if she’s also a volunteer who has lived in that same city.', misconception: 'Generalisation is about matching one detail', feedback: 'Generalisation isn’t about matching one detail. It’s about whether the cohort’s era, background and make-up resemble hers.' },
      ],
    },
  },
  recap: 'The Harvard study followed real lives for decades and links close, good-quality relationships with later wellbeing, but it is observational and drawn from specific cohorts, so it shows an association, not a proven secret to happiness for everyone.',
};

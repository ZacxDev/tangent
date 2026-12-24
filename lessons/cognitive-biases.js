// Lesson: cognitive-biases. Schema: lesson-data.js. Registers into window.lessonData (initialised there).
window.lessonData['cognitive-biases'] = {
  title: 'Cognitive biases, through one worried week',
  minutes: 11,
  scenario: {
    name: 'Maya’s screening letter',
    setup: 'Maya, 31, is getting through one stressful week: a routine screening letter, two leaflets and a late-night news story. Maya, the condition and the test’s numbers are all made up for illustration. The studies you’ll meet along the way are real.',
  },
  interactives: {
    count: {
      type: 'simulator',
      prompt: 'Maya’s positive result is real only about 8% of the time, mostly because the condition is rare. **Move the sliders** and find a setting where a positive result is real **at least half the time**.',
      note: 'Illustrative numbers for an imaginary test, counted per 1,000 people tested. Not medical advice.',
      inputs: [
        { id: 'base', label: 'People who have the condition (per 1,000)', min: 1, max: 200, step: 1, value: 10 },
        { id: 'hit', label: 'Hit rate: people with it who test positive', min: 50, max: 100, step: 5, value: 90, format: 'percent' },
        { id: 'fa', label: 'False alarms: people without it who test positive', min: 1, max: 30, step: 1, value: 10, format: 'percent' },
      ],
      outputs: [
        { id: 'tp', label: 'True positives (of 1,000)', max: 200 },
        { id: 'fp', label: 'False alarms (of 1,000)', max: 300 },
        { id: 'real', label: 'Chance a positive result is real', format: 'percent', max: 100 },
      ],
      compute: v => {
        const tp = v.base * v.hit / 100;
        const fp = (1000 - v.base) * v.fa / 100;
        return { tp, fp, real: tp / (tp + fp) * 100 };
      },
      goal: { output: 'real', atLeast: 50 },
      solution: { base: 100 },
      predict: {
        prompt: 'Before you touch anything: which slider do you think will matter most?',
        options: ['The hit rate', 'How common the condition is', 'The false-alarm rate'],
      },
      observe: 'Raising the hit rate alone barely moves it: even 100% leaves a positive real only about 9% of the time. What works best is a more common condition (a higher **base rate**); cutting false alarms helps a lot too. The base rate decides how many healthy people can produce false alarms.',
    },
    sort: {
      type: 'sorter',
      prompt: 'Sort each everyday moment by the cue the judgment is leaning on.',
      note: 'Everyday moments invented for practice.',
      buckets: [
        { id: 'base', label: 'Hit rate or resemblance over the base rate' },
        { id: 'frame', label: 'Wording sets the frame' },
        { id: 'vivid', label: 'Vividness or dread standing in for probability' },
      ],
      items: [
        { id: 'hire', text: 'A new hire looks just like the company’s star salesperson, so the manager is sure he’ll be a top seller, though few hires ever are.', bucket: 'base', why: 'Resemblance to a stereotype is doing the work, and it crowds out how rare top sellers are to begin with.' },
        { id: 'yoghurt', text: 'Shoppers pick the yoghurt labelled “90% fat-free” over an identical one labelled “10% fat”.', bucket: 'frame', why: 'Same yoghurt, same facts. Only the description changed, and with it the reference point.' },
        { id: 'plane', text: 'After a week of plane-crash headlines, Tom feels flying is suddenly much riskier, though no new safety figures came out.', bucket: 'vivid', why: 'Nothing about the probability changed. Vivid, dreadful stories are standing in for it.' },
        { id: 'tracker', text: 'A fitness tracker flags an “irregular reading”. Ana assumes it’s almost certainly right, because the tracker “catches most problems”.', bucket: 'base', why: 'That’s Maya’s trap: a high hit rate says nothing about how many alerts are false alarms when real problems are rare.' },
        { id: 'discount', text: 'A shop’s “Don’t lose your $20 discount!” email gets more clicks than “Get $20 off”. It’s the same offer.', bucket: 'frame', why: 'Same $20, framed as a loss instead of a gain. Losses often weigh more, so the wording changes how it feels.' },
        { id: 'shark', text: 'Raj worries far more about a rare shark attack than about everyday risks on his trip, because it feels dreadful and out of his control.', bucket: 'vivid', why: 'Dread and lack of control shape how risks are judged. That can be real information about consequences, but it isn’t the probability.' },
      ],
      observe: 'Each label points at a cue the judgment leaned on. It isn’t a verdict: dread can carry real information about consequences and control. The useful move is the question: what is this judgment using, what is it leaving out, and does that cue fit?',
    },
  },
  glossary: {
    heuristic: { term: 'Heuristic', def: 'A rule of thumb or mental shortcut. People fall back on heuristics when a decision is too complex or uncertain to analyse fully.', source: { label: 'NobelPrize.org, Economic Sciences 2002: popular information', url: 'https://www.nobelprize.org/prizes/economic-sciences/2002/popular-information/' } },
    'hit-rate': { term: 'Hit rate (sensitivity)', def: 'How well a test detects a condition in people who really have it. In medicine it is called sensitivity, and no test reaches 100%.', source: { label: 'NCI Dictionary of Cancer Terms, sensitivity', url: 'https://www.cancer.gov/publications/dictionaries/cancer-terms/def/sensitivity' } },
    'base-rate': { term: 'Base rate', def: 'How common something is in the relevant group before any test or new evidence. In a Kahneman and Tversky experiment, people judging a description largely ignored how many salesmen there were compared with politicians.', source: { label: 'NobelPrize.org, Economic Sciences 2002: popular information', url: 'https://www.nobelprize.org/prizes/economic-sciences/2002/popular-information/' } },
    'false-positive': { term: 'False positive', def: 'A test result that says a person has a condition when they actually do not.', source: { label: 'NCI Dictionary of Cancer Terms, false-positive test result', url: 'https://www.cancer.gov/publications/dictionaries/cancer-terms/def/false-positive-test-result' } },
    'natural-frequencies': { term: 'Natural frequencies', def: 'Statistics given as counts of people, such as 9 out of 108, instead of percentages or conditional probabilities. Hoffrage and colleagues showed they make the numbers much easier to combine correctly, for experts too.', source: { label: 'Hoffrage et al. (2000), Communicating statistical information', url: 'https://doi.org/10.1126/science.290.5500.2261' } },
    'prospect-theory': { term: 'Prospect theory', def: 'Kahneman and Tversky’s alternative to standard decision theory. People judge outcomes as gains or losses relative to a reference level, often the status quo, rather than by their total wealth.', source: { label: 'NobelPrize.org, Economic Sciences 2002: popular information', url: 'https://www.nobelprize.org/prizes/economic-sciences/2002/popular-information/' } },
    'statistically-significant': { term: 'Statistically significant', def: 'A label for a result whose p-value passes a chosen threshold, suggesting the data fit poorly with a model of no effect. It does not measure how large or important an effect is.', source: { label: 'American Statistical Association (2016), statement on p-values', url: 'https://www.amstat.org/asa/files/pdfs/p-valuestatement.pdf' } },
  },
  concepts: [
    {
      id: 'cb-shortcuts',
      title: 'Shortcuts that usually help',
      takeaway: 'A heuristic is a mental shortcut. A cognitive bias is a systematic lean it produces under identifiable conditions, a pattern in particular tasks, not proof of general irrationality.',
      hook: 'Maya opens a letter: her routine screening test for a rare condition came back **positive**. The leaflet says the test catches 9 in 10 cases. Her first thought arrives instantly: “So I’m about 90% likely to have it.”',
      predict: {
        prompt: 'Quick guess (no score): is Maya’s “about 90%” right?',
        options: ['Yes, roughly 90%', 'Somewhere around 50%', 'Much lower than she thinks'],
        reveal: 'With the leaflet’s numbers it’s much lower: in this simplified example, about 1 in 12. You’ll count it yourself in the next concept. First, why did 90% feel so obvious?',
      },
      explain: [
        'A **[[heuristic]]** is a mental shortcut: it answers a hard question using an easy cue instead of every detail. Maya grabbed the most salient cue, the [[hit rate]], and treated it as the answer.',
        'Shortcuts are often useful: vivid examples can hint at what’s common, and quick rules help when time is short. A **cognitive bias** is when a shortcut leans judgments the same way, under identifiable conditions, away from a benchmark such as probability theory.',
        'So a bias is a pattern seen in particular tasks, not proof that someone is irrational. The useful question is: what is this judgment using, what is it leaving out, and does that cue fit this situation?',
      ],
      analogy: 'A shortcut across a park is great on a dry day and a mistake when it floods. The path didn’t change; the conditions did. A heuristic’s accuracy depends on its fit with the situation, not on how simple it is.',
      visual: { panel: 0, caption: 'A vivid cue can grab attention while the wider evidence stays in the background. A conceptual drawing.' },
      sources: [{ label: 'Tversky & Kahneman (1974), heuristics and biases', url: 'https://doi.org/10.1126/science.185.4157.1124' }],
      example: {
        title: 'What Maya’s judgment used, and what it left out',
        steps: [
          { text: '**The cue she used:** “the test catches 9 in 10 cases.” It’s vivid, it’s printed on the leaflet, and it sounds like an answer.' },
          { text: '**What that number tells her:** among people who *have* the condition, 9 in 10 test positive. Her question runs the other way: among people who test positive, how many have it?' },
          { text: '**What it leaves out:** how rare the condition is to begin with, and how often people *without* it also test positive.' },
          { text: '**Verdict:** the shortcut answered a different, easier question. That’s a heuristic misfiring: a quick cue that doesn’t fit the question being asked.' },
        ],
      },
      check: {
        prompt: 'Which statement best describes a cognitive bias?',
        options: [
          { text: 'A systematic lean in judgment under certain conditions, away from a benchmark like probability.', correct: true, feedback: 'Right. A bias is a predictable pattern in particular tasks. Maya’s jump to 90% is one: a salient cue leaning her estimate the way it leans many people’s.' },
          { text: 'Any time someone reaches a wrong answer, whether from a slip, missing information or just a bad guess.', misconception: 'Bias = any mistake', feedback: 'Tempting, since biased judgments are often wrong. But a random slip isn’t a bias. A bias is a *systematic* lean that shows up under identifiable conditions, which is why it can be predicted.' },
          { text: 'Proof that a person thinks irrationally in general.', misconception: 'Bias = general irrationality', feedback: 'A bias is observed in particular tasks. It isn’t a diagnosis of a person. Maya reasons fine about plenty of things; one cue misled her on one kind of question.' },
          { text: 'A bad thinking habit that only careless people have.', misconception: 'Only careless people are biased', feedback: 'Biases come from shortcuts that usually save effort, which is why they’re common and predictable. Care and numbers help, but feeling the pull isn’t a sign of carelessness.' },
        ],
      },
      retry: {
        prompt: 'Maya’s friend says: “Heuristics are just errors. Smart people never use shortcuts.” What’s a better view?',
        options: [
          { text: 'Shortcuts save effort and often work; they mislead when the cue doesn’t fit.', correct: true, feedback: 'Exactly. A heuristic’s accuracy depends on its fit with the environment, not on simplicity. The same cue can help one day and mislead the next.' },
          { text: 'Right: shortcuts always give worse answers than careful reasoning.', misconception: 'Heuristics are always errors', feedback: 'Shortcuts often help: resemblance sorts objects, vivid examples can hint at what’s common, quick rules help when time is short. They fail predictably when the cue tracks the wrong thing.' },
          { text: 'Shortcuts are fine as long as you feel sure of the answer, since confidence shows the cue fits.', misconception: 'Confidence shows the cue fits', feedback: 'Maya felt very sure about 90%. Feeling sure doesn’t check whether a cue fits the question. Asking what the judgment leaves out does.' },
        ],
      },
      trails: [
        {
          id: 'cb-shortcuts-three',
          q: 'Which mental shortcuts did Tversky and Kahneman first describe?',
          a: 'Their 1974 paper described three. **Representativeness**, used to judge whether something belongs to a category; **availability**, judging how frequent something is by how readily examples come to mind; and **anchoring**, adjusting from a starting value. They called these economical and usually effective, but prone to systematic, predictable errors.',
          sources: [{ label: 'Tversky & Kahneman (1974), Judgment under uncertainty', url: 'https://doi.org/10.1126/science.185.4157.1124' }],
        },
        {
          id: 'cb-shortcuts-nobel',
          q: 'Did this research win a Nobel Prize?',
          a: 'Yes. Daniel Kahneman shared the 2002 economics prize “for having integrated insights from psychological research into economic science”. Much of that work was done with Amos Tversky, who had died before the award.',
          sources: [{ label: 'NobelPrize.org, Daniel Kahneman: facts', url: 'https://www.nobelprize.org/prizes/economic-sciences/2002/kahneman/facts/' }, { label: 'NobelPrize.org, Economic Sciences 2002: popular information', url: 'https://www.nobelprize.org/prizes/economic-sciences/2002/popular-information/' }],
        },
      ],
    },
    {
      id: 'cb-base-rates',
      title: 'Count people, not percentages',
      takeaway: 'Start from the base rate. When something is rare, false alarms from the large unaffected group can outnumber true positives. Counting people makes that visible.',
      hook: 'Maya’s sister, a nurse, says: “Stop. Picture 1,000 people taking this test. How many actually have the condition?” The leaflet says about 1 in 100 people do. Maya starts counting.',
      explain: [
        'The **[[base rate]]** is how common something is before any test. The chance that a positive is real depends on the base rate and on how well the test tells groups apart, not on the hit rate alone.',
        'When a condition is rare, even a small false-alarm rate applies to a huge group of people who don’t have it. Their [[false positives|false-positive]] can outnumber the true ones.',
        'Format helps. Counting people as **[[natural frequencies]]**, like “9 of 108”, tends to make the comparison easier than chaining percentages, because the denominator becomes visible.',
      ],
      sources: [{ label: 'Gigerenzer & Hoffrage (1995), frequency formats', url: 'https://doi.org/10.1037/0033-295X.102.4.684' }],
      example: {
        title: '1,000 imaginary people (illustrative numbers, not a real test)',
        steps: [
          { text: '**Base rate:** 1 in 100 has the condition, so about **10** of the 1,000 do, and **990** don’t.' },
          { text: '**Hit rate:** the test catches 9 in 10 cases, so **9** of those 10 test positive.' },
          { text: '**False alarms:** 1 in 10 people without it also test positive. That’s about **99** of the 990.' },
          { text: '**All positives:** 9 + 99 is about **108**. Only 9 of them have the condition: roughly **1 in 12**, not 9 in 10. A simplified illustration, not medical advice.' },
        ],
      },
      activity: { id: 'count' },
      check: {
        prompt: 'In the 1,000-person count, why is a positive result real only about 1 in 12 times, even though the test catches 9 in 10 cases?',
        options: [
          { text: 'The condition is rare, so false alarms among the 990 people without it (about 99) swamp the 9 true positives.', correct: true, feedback: 'Yes. The hit rate is about people who have the condition. The base rate decides how big the other group is, and its false alarms dominate the positives.' },
          { text: 'The test must be less accurate than the leaflet claims.', misconception: 'A surprising result means a bad test', feedback: 'The count used exactly the leaflet’s numbers. Nothing about the test changed; the rarity of the condition produced many false alarms relative to true positives.' },
          { text: '“9 in 10” and “1 in 12” are the same measure, rounded differently.', misconception: 'Confusing the two directions', feedback: 'They answer different questions. 9 in 10 is “positive, given you have it”. 1 in 12 is “have it, given you’re positive”. Swapping them is exactly the trap.' },
          { text: 'Screening tests are unreliable, so no result means much.', misconception: 'Overcorrecting: the evidence is useless', feedback: 'That throws away real information. A positive moved Maya from 1 in 100 to about 1 in 12, a big jump. It just didn’t move her to 9 in 10.' },
        ],
      },
      retry: {
        prompt: 'Suppose the same test is used in a clinic where 1 in 2 patients has the condition. Compared with Maya’s 1 in 12, a positive result there would be:',
        options: [
          { text: 'Much more likely to be real: with a higher base rate, true positives outnumber false alarms.', correct: true, feedback: 'Right. Same test, different base rate, different meaning. Per 1,000 patients: 450 true positives and 50 false alarms.' },
          { text: 'Equally likely to be real, about 1 in 12, since it’s the same test with the same hit and false-alarm rates.', misconception: 'Test accuracy alone fixes what a positive means', feedback: 'The test’s hit and false-alarm rates are unchanged, but what a positive means also depends on how common the condition is in the people tested.' },
          { text: 'Less likely to be real, because busy clinics make more mistakes.', misconception: 'Inventing a cause outside the numbers', feedback: 'Nothing in the numbers says the clinic makes more mistakes. With a higher base rate, true positives grow and false alarms shrink, so a positive becomes more trustworthy.' },
        ],
      },
      trails: [
        {
          id: 'cb-base-rates-doctors',
          q: 'Do doctors make this mistake too?',
          a: 'Often, yes. A review by Gigerenzer and colleagues found statistical illiteracy common among physicians as well as patients and journalists. Hoffrage and colleagues showed the difficulty shrinks a lot when numbers are given as natural frequencies, like Maya’s count of 1,000 people, rather than as probabilities.',
          sources: [{ label: 'Gigerenzer et al. (2007), Helping doctors and patients make sense of health statistics', url: 'https://doi.org/10.1111/j.1539-6053.2008.00033.x' }, { label: 'Hoffrage et al. (2000), Communicating statistical information', url: 'https://doi.org/10.1126/science.290.5500.2261' }],
        },
        {
          id: 'cb-base-rates-bayes',
          q: 'Is there a formula behind counting people like this?',
          a: 'Yes: Bayes’ theorem, a formula for calculating conditional probabilities, such as the chance of having the condition *given* a positive test. It combines the base rate with how often people with and without the condition test positive. Counting 1,000 people works through the same sum in whole numbers.',
          sources: [{ label: 'Stanford Encyclopedia of Philosophy, Bayes’ Theorem', url: 'https://plato.stanford.edu/entries/bayes-theorem/' }],
        },
        {
          id: 'cb-base-rates-salesman',
          q: 'Does ignoring base rates happen outside medicine?',
          a: 'Yes. In a Kahneman and Tversky experiment, people read about someone interested in politics and debating, and most judged him a member of parliament rather than a salesman. They largely ignored that salespeople are far more common, and being told the proportions had changed barely mattered.',
          sources: [{ label: 'NobelPrize.org, Economic Sciences 2002: popular information', url: 'https://www.nobelprize.org/prizes/economic-sciences/2002/popular-information/' }],
        },
      ],
    },
    {
      id: 'cb-framing',
      title: 'Same facts, different frame',
      takeaway: 'Equivalent facts described as gains or losses can feel different. Translate both descriptions into the same outcomes before comparing your reactions.',
      hook: 'The follow-up test comes with two leaflets. One says: “90 of every 100 people get a clear answer.” The other: “10 of every 100 people need a repeat test.” Maya feels calm reading the first and uneasy reading the second.',
      explain: [
        'That’s **framing**: equivalent facts described differently can shift how a choice feels. In a classic study, people tended to prefer a sure option when outcomes were described as lives saved, but often preferred a gamble when the same outcomes were described as lives lost.',
        'One account is **[[prospect theory]]**: we judge outcomes relative to a reference point, and losses often weigh more than equal-sized gains. It’s a tendency, not a fixed law. The size depends on task, stakes and context.',
        'The fix is translation: put both descriptions into the same outcomes and numbers, then see whether your reaction still differs.',
      ],
      analogy: 'A glass described as half full or half empty holds the same water. Framing works on the description, so rewrite both descriptions in one form before you compare them.',
      sources: [
        { label: 'Tversky & Kahneman (1981), framing of decisions', url: 'https://doi.org/10.1126/science.7455683' },
        { label: 'Kahneman & Tversky (1979), prospect theory', url: 'https://doi.org/10.2307/1914185' },
      ],
      example: {
        title: 'Translate the two leaflets',
        steps: [
          { text: 'Leaflet A: “90 of every 100 get a clear answer.” So 10 of every 100 don’t.' },
          { text: 'Leaflet B: “10 of every 100 need a repeat test.” So 90 of every 100 don’t.' },
          { text: 'Side by side, both say **90 clear, 10 repeat**. The outcomes are identical; only the starting point of the sentence changed.' },
          { text: 'Now Maya can ask the real questions, such as what a repeat test involves, without the wording doing the deciding.' },
        ],
      },
      check: {
        prompt: 'Why did Maya feel calmer reading “90 get a clear answer” than “10 need a repeat test”?',
        options: [
          { text: 'The wording set a different reference point; the outcomes are identical.', correct: true, feedback: 'Right. Framing changes what feels salient, not the facts. Translating both into “90 clear, 10 repeat” takes the wording out of the decision.' },
          { text: 'Leaflet A must be describing a better test.', misconception: 'A different frame means different facts', feedback: 'Tempting, because the feeling is real. But 90 clear out of 100 means 10 repeats, which is exactly what leaflet B says. Same test, same numbers.' },
          { text: 'People always react exactly twice as strongly to losses as to gains, so the second leaflet hits twice as hard.', misconception: 'Loss aversion is a fixed 2× law', feedback: 'Losses often weigh more than equal gains, but there’s no universal ratio. The size of the effect depends on task, stakes and context.' },
          { text: 'She must have misread one of the two leaflets.', misconception: 'Framing effects are reading errors', feedback: 'She read both correctly. Framing works even when people understand the numbers: the description shifts the reference point, and with it how the choice feels.' },
        ],
      },
      retry: {
        prompt: 'A gym emails two versions of one offer: “Get $20 off if you join by Friday” and “Don’t lose your $20 discount: join by Friday!” What’s the best first step?',
        options: [
          { text: 'Restate both as one outcome: join by Friday and pay $20 less.', correct: true, feedback: 'Yes. Once both say the same thing in the same form, any remaining difference in your reaction is the frame, not the offer.' },
          { text: 'Go with the version that feels more urgent, since urgency signals a better deal.', misconception: 'Loss wording signals more value', feedback: 'The loss wording may feel more pressing, but the deal is identical. That urgency is the frame working on you, not information about value.' },
          { text: 'Ignore both, because any message with a frame is a trick.', misconception: 'All framing is manipulation', feedback: 'Every message is worded somehow; facts can’t arrive with no frame at all. The fix is translating, not refusing all information.' },
        ],
      },
      trails: [
        {
          id: 'cb-framing-doctors',
          q: 'Does framing sway doctors as well as patients?',
          a: 'It did in a 1982 study. Patients, graduate students and 424 physicians chose between surgery and radiation for lung cancer. In all three groups, surgery looked substantially more attractive when outcomes were framed as the chance of living rather than the chance of dying.',
          sources: [{ label: 'McNeil et al. (1982), preferences for alternative therapies', url: 'https://doi.org/10.1056/NEJM198205273062103' }],
        },
        {
          id: 'cb-framing-relative',
          q: 'Is “cuts your risk by 25%” a kind of framing too?',
          a: 'In a sense, yes. Gigerenzer and colleagues point out that mammography screening reducing breast-cancer deaths by 25% in fact means about 1 fewer death per 1,000 women. Relative risks can make benefits sound big, so they recommend absolute risks and natural frequencies instead.',
          sources: [{ label: 'Gigerenzer et al. (2007), Helping doctors and patients make sense of health statistics', url: 'https://doi.org/10.1111/j.1539-6053.2008.00033.x' }],
        },
      ],
    },
    {
      id: 'cb-labels',
      title: 'A bias label is a question, not a verdict',
      takeaway: 'Vividness and dread can stand in for probability. A bias name is a prompt to check what a judgment uses and leaves out, not a diagnosis.',
      hook: 'That night Maya reads a vivid news story about someone with the condition. Her fear spikes, though none of the numbers changed. Then she sighs: “I’m just biased. My brain is broken.”',
      explain: [
        'Vivid, dreadful or uncontrollable risks can feel bigger than their probability. Risk research finds perceived **control**, **dread** and catastrophic potential shape how hazards are judged. Sometimes that’s relevant information about consequences, not just an error.',
        'And naming a bias isn’t a diagnosis. Researchers establish one by defining a task, a benchmark and a measurable pattern. That can’t show a particular person is biased in daily life, or that the effect is equally strong everywhere.',
        'Published effects deserve some caution too. When 100 psychology studies were repeated, 36% of the replications were [[statistically significant]], versus 97% of the originals. That’s a reason for care, not a verdict on every classic bias.',
      ],
      visual: { panel: 2, caption: 'A label names a pattern; it doesn’t explain one person’s choice. A conceptual drawing.' },
      sources: [
        { label: 'Slovic (1987), perception of risk', url: 'https://doi.org/10.1126/science.3563507' },
        { label: 'Open Science Collaboration (2015), reproducibility', url: 'https://doi.org/10.1126/science.aac4716' },
      ],
      example: {
        title: 'Maya’s three questions',
        steps: [
          { text: '**What is this judgment using?** A vivid story about one person. It feels like evidence about her own chances.' },
          { text: '**What is it leaving out?** The base rate, and the count she already did: about 1 in 12, in the leaflet’s simplified numbers.' },
          { text: '**Does the cue fit?** The story tells her what the condition can be like, which matters for taking the follow-up seriously. It doesn’t change how likely she is to have it.' },
          { text: 'So she isn’t “broken”. She has a shortcut she can check, and explicit numbers to check it against. Now practise spotting the cue in other moments.' },
        ],
      },
      activity: { id: 'sort' },
      check: {
        prompt: 'Which reply to “I’m just biased, my brain is broken” fits the evidence best?',
        options: [
          { text: 'A bias is a pattern in certain tasks, not a diagnosis: check what the judgment uses.', correct: true, feedback: 'Right. The label points to a cue worth examining. It doesn’t show that Maya reasons badly in general.' },
          { text: 'True, and the label proves her fear is irrational, so she should ignore the story and everything she feels about it.', misconception: 'A bias label settles the question', feedback: 'The story carries real information about consequences, which matters for the follow-up. A label prompts a check; it doesn’t make the feeling meaningless.' },
          { text: 'Biases are universal laws, so everyone would feel exactly the same fear.', misconception: 'Biases are universal and fixed', feedback: 'Effects vary with format, numeracy, stakes and setting, and not every published finding replicates. A lab pattern doesn’t predict one person’s judgment.' },
          { text: 'Fear signals danger, so the vivid story is the best evidence she has.', misconception: 'Vividness = probability', feedback: 'The story is vivid, but it’s one case. How likely she is to have the condition comes from the base rate and her result, not from how memorable the story is.' },
        ],
      },
      retry: {
        prompt: 'A classic bias effect turns out small in a new study. What’s the most sensible reading?',
        options: [
          { text: 'Look at the task, sample, measures and statistical power before generalising from either study.', correct: true, feedback: 'Yes. Replication depends on methods and conditions. One non-significant result doesn’t prove an effect is absent, and one striking original doesn’t prove it’s universal.' },
          { text: 'The original bias was never real in the first place.', misconception: 'One failed replication disproves an effect', feedback: 'A smaller or non-significant result is a reason for caution, not proof the effect is absent. Methods, power and how closely conditions were recreated all matter.' },
          { text: 'The new study must be flawed, since the classic finding is famous.', misconception: 'Fame = reliability', feedback: 'Fame isn’t evidence. In one large project only 36% of replications were significant, versus 97% of the originals, which is why both studies deserve scrutiny.' },
        ],
      },
      trails: [
        {
          id: 'cb-labels-replication',
          q: 'What is the replication crisis in psychology?',
          a: 'Concern that many published findings don’t hold up when studies are repeated. In a 2015 project that repeated 100 psychology studies, replication effects averaged half the size of the originals, and 39% were judged to have reproduced the original result. Stronger original evidence predicted better success.',
          sources: [{ label: 'Open Science Collaboration (2015), reproducibility', url: 'https://doi.org/10.1126/science.aac4716' }],
        },
        {
          id: 'cb-labels-availability',
          q: 'Why does one vivid news story feel like evidence about my own risk?',
          a: 'One explanation is the availability heuristic: judging how frequent something is by how readily instances or scenarios come to mind. A vivid story is easy to recall, so it can inflate a sense of how common something is. Tversky and Kahneman found such shortcuts usually help but err in predictable ways.',
          sources: [{ label: 'Tversky & Kahneman (1974), Judgment under uncertainty', url: 'https://doi.org/10.1126/science.185.4157.1124' }],
        },
      ],
    },
  ],
  transfer: {
    intro: 'A new situation, with no medical tests this time. Your bank’s fraud filter has just frozen your card.',
    check: {
      prompt: 'The filter catches 9 in 10 fraudulent payments, but also flags 1 in 100 normal ones. Only 1 in 1,000 payments is fraud. Your payment is flagged. What’s the best reading?',
      options: [
        { text: 'Most flags are probably false alarms: per 100,000 payments, about 90 frauds get flagged versus roughly 999 normal ones.', correct: true, feedback: 'Yes. Base rate first, then count. Fraud is rare, so false alarms swamp true flags, about 1 in 12 here. Worth checking, but far from certain.' },
        { text: 'It’s about 90% likely to be fraud, since the filter catches 9 in 10.', misconception: 'Hit rate = chance a flag is right', feedback: 'That’s Maya’s first instinct again. 9 in 10 describes fraudulent payments getting caught. Among flagged payments, the rare base rate makes most flags false alarms.' },
        { text: 'There’s a 1 in 100 chance it’s a mistake, the false-alarm rate.', misconception: 'False-alarm rate = chance a flag is wrong', feedback: '1 in 100 is how often a normal payment gets flagged, not the chance a flag is wrong. You need the counts of true and false flags to answer that.' },
        { text: 'Ignore it: filters are unreliable, so a flag tells you nothing.', misconception: 'Overcorrecting: the evidence is useless', feedback: 'A flag lifts the chance of fraud from 1 in 1,000 to about 1 in 12, a large jump. It’s informative, just not conclusive.' },
      ],
    },
    retry: {
      prompt: 'Two texts arrive: “Act now to avoid losing access to your account!” and “Confirm now to keep full access.” What does this lesson suggest?',
      options: [
        { text: 'Same request, two frames: translate both, then check whether the request is genuine.', correct: true, feedback: 'Right. Translating strips out the loss frame, and checking the sender asks whether the cue fits, which wording alone can’t tell you.' },
        { text: 'The first text is more serious, because losses matter more.', misconception: 'Loss wording means higher stakes', feedback: 'The stakes described are identical; only the frame changed. The extra pull of the loss wording is the frame, not new information.' },
        { text: 'Feeling uneasy about it proves the text is a scam, because your gut picks up on danger before your reasoning does.', misconception: 'A feeling is evidence on its own', feedback: 'Unease is a cue worth checking, not proof. Check the facts, such as who sent it and whether it matches your account, rather than reading the feeling as the answer.' },
      ],
    },
  },
  recap: 'Mental shortcuts save effort but lean judgments predictably when the cue doesn’t fit, so start from the base rate, translate frames into the same outcomes, ask what vivid cues leave out, and treat a bias label as a question rather than a verdict.',
};

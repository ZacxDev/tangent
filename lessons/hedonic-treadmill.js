// Lesson: hedonic-treadmill. Schema: lesson-data.js. Registers into window.lessonData (initialised there).
window.lessonData['hedonic-treadmill'] = {
  title: 'The hedonic treadmill, through one flat',
  minutes: 10,
  scenario: {
    name: 'Jonah’s balcony flat',
    setup: 'Jonah, 33, finally moves into the flat with a sunny balcony he spent years saving for. Over the next few years his life has ups and downs. Jonah, his friends and the toy model’s numbers are made up. The studies you’ll meet are real.',
  },
  interactives: {
    lift: {
      type: 'simulator',
      prompt: 'This toy model draws Jonah’s mood after the move, every 3 months for 3 years. His usual level is 6. **Try at least 3 different settings** and watch where the line ends up.',
      note: 'A toy model with made-up units, built with complete adaptation on purpose. Real trajectories vary by person, event and measure.',
      inputs: [
        { id: 'size', label: 'Lift on moving day', min: 1, max: 4, step: 1, value: 3, unit: 'points' },
        { id: 'half', label: 'Months until half the lift has faded', min: 1, max: 12, step: 1, value: 6 },
      ],
      outputs: [
        { id: 'day1', label: 'Mood on moving day', decimals: 1, max: 10 },
        { id: 'end', label: 'Mood after 3 years', decimals: 1, max: 10 },
        { id: 'change', label: 'Change from his usual level every 3 months (chart below)', decimals: 1 },
      ],
      // Toy model: mood = 6 + size × 0.5^(month / half), every 3 months for 3 years (complete adaptation).
      // The chart plots the change from his usual level (mood − 6), as adaptation studies plot change from baseline.
      compute: v => {
        const curve = Array.from({ length: 13 }, (_, i) => 6 + v.size * 0.5 ** (i * 3 / v.half));
        return { day1: curve[0], end: curve[curve.length - 1], change: curve.map(m => m - 6) };
      },
      chart: { output: 'change', label: 'Change in Jonah’s mood from his usual level, months after the move (0 = usual level)', labels: () => Array.from({ length: 13 }, (_, i) => `${i * 3}`) },
      goal: { explore: 3 },
      observe: 'Bigger lifts start higher and slower fading stretches the curve out, but every line heads back toward 0, his usual level. That’s because this model has **complete** adaptation built in: the strong “[[set point]]” idea. The next concept asks whether real data look like that.',
    },
    events: {
      type: 'simulator',
      prompt: 'Now the model has a new slider: **how much of the change fades** at all. Set it up to mimic the unemployment finding: a **negative** change that recovers only partly, leaving mood at least 1 point below 6 after 3 years.',
      note: 'A toy model with made-up units. It mimics the shape of an average finding; real people recover more, less or differently.',
      inputs: [
        { id: 'event', label: 'Change on day one (negative = bad event)', min: -4, max: 3, step: 1, value: 3, unit: 'points' },
        { id: 'share', label: 'Share of the change that fades over time', min: 10, max: 100, step: 10, value: 100, format: 'percent' },
        { id: 'half', label: 'Months until half of that has faded', min: 1, max: 12, step: 1, value: 6 },
      ],
      outputs: [
        { id: 'day1', label: 'Mood on day one', decimals: 1, max: 10 },
        { id: 'lasting', label: 'Lasting change after 3 years', decimals: 1 },
        { id: 'change', label: 'Change from his usual level every 3 months (chart below)', decimals: 1 },
      ],
      // Toy model: mood = 6 + event × (1 − share × (1 − 0.5^(month / half))); share < 100% leaves a lasting change.
      // The chart plots the change from his usual level (mood − 6): a bad event's bars hang below the zero line.
      compute: v => {
        const curve = Array.from({ length: 13 }, (_, i) => 6 + v.event * (1 - v.share / 100 * (1 - 0.5 ** (i * 3 / v.half))));
        return { day1: curve[0], lasting: curve[curve.length - 1] - 6, change: curve.map(m => m - 6) };
      },
      chart: { output: 'change', label: 'Change in Jonah’s mood from his usual level, months after the change (0 = usual level)', labels: () => Array.from({ length: 13 }, (_, i) => `${i * 3}`) },
      goal: { output: 'lasting', atMost: -1 },
      solution: { event: -4, share: 60 },
      observe: 'A lasting shortfall needs **partial** adaptation: a share below 100%. Slowing the fade alone only delays the return. Real data on unemployment look more like your partial curve than like the complete one, on average.',
    },
  },
  glossary: {
    'set-point': { term: 'Set point', def: 'Borrowed from the setting that keeps a thermostat steady. In set-point theory, each person has a fairly stable baseline of well-being that they tend to return to after major good or bad events.', source: { label: 'APA Dictionary of Psychology, set point', url: 'https://dictionary.apa.org/set-point' } },
    'life-satisfaction': { term: 'Life satisfaction', def: 'How far a person judges their life to be rich, meaningful, full or of high quality. Researchers measure it with standard questionnaires such as the Satisfaction With Life Scale.', source: { label: 'APA Dictionary of Psychology, life satisfaction', url: 'https://dictionary.apa.org/life-satisfaction' } },
    'meta-analysis': { term: 'Meta-analysis', def: 'A statistical method that combines the results of many studies of the same question into one overall estimate, giving a broader picture than any single study.', source: { label: 'APA Dictionary of Psychology, meta-analysis', url: 'https://dictionary.apa.org/meta-analysis' } },
    baseline: { term: 'Baseline', def: 'A measurement taken before or at the start of a study, or a stable usual level, used as the yardstick for judging later changes.', source: { label: 'APA Dictionary of Psychology, baseline', url: 'https://dictionary.apa.org/baseline' } },
    flourishing: { term: 'Flourishing', def: 'A broad idea of well-being: a state in which all aspects of a person’s life are good. One measure covers happiness and life satisfaction, health, meaning, character and close relationships.', source: { label: 'Harvard Human Flourishing Program, Measuring flourishing', url: 'https://hfh.fas.harvard.edu/measuring-flourishing' } },
    'social-comparison': { term: 'Social comparison', def: 'Judging your own abilities, opinions or situation against other people’s. Comparing with someone better off is called upward comparison; with someone worse off, downward comparison.', source: { label: 'APA Dictionary of Psychology, social comparison theory', url: 'https://dictionary.apa.org/social-comparison-theory' } },
  },
  concepts: [
    {
      id: 'ht-adaptation',
      title: 'The lift that fades',
      takeaway: 'Hedonic adaptation is the tendency for feelings to drift back toward your usual range after a change, as attention, routines and reference points shift.',
      hook: 'Jonah moves in. For the first weeks he beams every morning, drinking his coffee on the balcony. By spring he barely notices it, and he’s started browsing bigger flats.',
      explain: [
        '**Hedonic adaptation** is the tendency for feelings or life evaluations to move back toward a person’s usual range after circumstances change. A new home, job or purchase can feel vivid at first.',
        'With time, attention shifts, routines form, and expectations or comparison points may change. The balcony becomes part of the background.',
        'The **treadmill** metaphor captures one consequence: we pursue an improvement, enjoy a lift, then normalise it and feel pulled toward the next goal. It’s a tendency, not a law that happiness is fixed or that striving is pointless.',
      ],
      analogy: 'Think of moving next to a busy road. At first you hear every lorry; within weeks the noise fades into the background. The road hasn’t changed. What you notice has.',
      visual: { panel: 0, caption: 'Responses can shift: an emotional response rises after a change, then moves over time. A conceptual drawing.' },
      sources: [
        { label: 'Diener, Lucas & Scollon (2006), beyond the hedonic treadmill', url: 'https://doi.org/10.1037/0003-066X.61.4.305' },
        { label: 'Luhmann et al. (2012), adaptation meta-analysis', url: 'https://doi.org/10.1037/a0025948' },
      ],
      example: {
        title: 'Jonah’s lift, month by month (illustrative)',
        steps: [
          { text: '**Week one:** the balcony is new and vivid. Every morning it grabs his attention and lifts his mood.' },
          { text: '**A few months in:** it’s part of the routine. He no longer compares it with his old flat; it’s just “home”.' },
          { text: '**A year in:** he catches himself browsing bigger flats. His reference point has moved up.' },
          { text: '**Real data, on average:** around marriage, [[life satisfaction]] rose and then adapted toward its earlier level over roughly two years. An average, not every couple’s path.' },
        ],
      },
      trails: [
        {
          id: 'ht-adaptation-slow-it',
          q: 'Can you slow down getting used to something good?',
          a: 'Possibly. The **Hedonic Adaptation Prevention** model says gains erode as the positive feelings from a change fade and as aspirations rise for even more. It proposes two brakes: continuing to *appreciate* the change and keeping *variety* in the experiences it brings. A three-month study of 481 students supported the model, though that is one sample over a short time.',
          sources: [{ label: 'Sheldon & Lyubomirsky (2012), The challenge of staying happier', url: 'https://doi.org/10.1177/0146167212436400' }],
        },
        {
          id: 'ht-adaptation-which-events',
          q: 'Which life events have researchers actually tracked for adaptation?',
          a: 'A large meta-analysis pooled long-term data on eight events: four family events (marriage, divorce, bereavement and childbirth) and four work events (unemployment, re-employment, retirement and relocation or migration). For most of these events, effects on life-satisfaction judgments were stronger and more consistent across samples than effects on feelings.',
          sources: [{ label: 'Luhmann et al. (2012), adaptation meta-analysis', url: 'https://doi.org/10.1037/a0025948' }],
        },
      ],
      activity: { id: 'lift' },
      check: {
        prompt: 'What does hedonic adaptation describe in Jonah’s case?',
        options: [
          { text: 'His feelings drifting back toward his usual range as the balcony becomes familiar.', correct: true, feedback: 'Right. Attention moves on, routines form, comparison points shift, and the lift fades toward his usual range.' },
          { text: 'He has more or less forgotten that the flat has a balcony.', misconception: 'Adaptation = forgetting', feedback: 'He knows it’s there. Adaptation isn’t forgetting: attention moves on and the balcony stops standing out, while the fact stays put.' },
          { text: 'The balcony never really mattered to him, which is exactly what the fading of his excitement proves.', misconception: 'Fading = it didn’t matter', feedback: 'A fading lift doesn’t show the move had no value. “The boost faded” is not the same as “the change had no lasting value”.' },
          { text: 'His happiness is fixed, so nothing could ever change it.', misconception: 'Happiness is fixed', feedback: 'The treadmill is a tendency, not a law. Later reviews argue that lasting change sometimes happens, as the next concept shows.' },
        ],
      },
      retry: {
        prompt: 'Jonah’s friend says: “See? The treadmill proves striving is pointless.” What does the metaphor actually capture?',
        options: [
          { text: 'A tendency to normalise gains and want the next one, not proof that striving is pointless.', correct: true, feedback: 'Exactly. It names a pattern worth expecting. It says nothing about whether a particular goal is worth pursuing.' },
          { text: 'A law that every improvement gets completely erased in the end, however big or lasting it seems at first.', misconception: 'Adaptation is total', feedback: 'That’s the strong version the toy model had built in. Later evidence says it’s too simple: people differ, and lasting change sometimes happens.' },
          { text: 'A sign that people who adapt are simply ungrateful.', misconception: 'Adaptation is a character flaw', feedback: 'Adaptation is a common tendency: attention shifts, routines form, reference points move. It isn’t a moral failing.' },
        ],
      },
    },
    {
      id: 'ht-not-a-law',
      title: 'Not a fixed set point',
      takeaway: 'The strong “everyone returns to a set point” version is too simple. Adaptation varies by person, event and measure, and lasting change sometimes happens.',
      hook: 'Jonah’s friend Ella says: “There’s no point improving anything. Science proved lottery winners end up no happier than anyone. We all return to our set point.”',
      explain: [
        'The classic strong version said good and bad events cause only temporary changes, and everyone returns to a fixed **set point**. Later reviews argue that’s too simple: people differ, well-being has several parts, and lasting change sometimes happens.',
        'Researchers separate **affective well-being** (pleasant and unpleasant feelings) from **cognitive well-being** (judgments like life satisfaction). A [[meta-analysis]] of 188 publications found adaptation varied by event and by which of these was measured.',
        'And the famous lottery story came from a small study comparing groups at one moment. It couldn’t show anyone returned to their own [[baseline]]: the groups might have differed beforehand.',
      ],
      analogy: 'A thermostat pulls a room back to one setting. The strong set-point view pictured happiness like that. The evidence looks more like a setting that can sometimes move, and differs from house to house.',
      sources: [
        { label: 'Brickman, Coates & Janoff-Bulman (1978), lottery winners', url: 'https://doi.org/10.1037/0022-3514.36.8.917' },
        { label: 'Luhmann et al. (2012), adaptation meta-analysis', url: 'https://doi.org/10.1037/a0025948' },
      ],
      example: {
        title: 'Testing Ella’s claim',
        steps: [
          { text: '**Her source:** the lottery-winner story. A small study comparing groups once, not the same people measured over time.' },
          { text: '**What that design can’t show:** whether anyone returned to their own baseline. Winners might have differed from others before they ever won.' },
          { text: '**What better designs found:** following the same people over time, adaptation varied by event, by person, and by whether feelings or life satisfaction was measured.' },
          { text: '**Verdict:** “everyone returns to a fixed set point” isn’t supported. Neither is the opposite rule, that every change permanently changes happiness.' },
        ],
      },
      trails: [
        {
          id: 'ht-not-a-law-new-lottery',
          q: 'What do newer studies of lottery winners find?',
          a: 'A study of Swedish lottery players, surveyed 5–22 years after a win and compared with matched controls, found large-prize winners had **lasting increases in life satisfaction** that persisted for over a decade with no sign of fading. Effects on happiness and mental health were much smaller. So the answer depends on which part of well-being is measured.',
          sources: [{ label: 'Lindqvist, Östling & Cesarini (2020), Long-run effects of lottery wealth', url: 'https://doi.org/10.1093/restud/rdaa006' }],
        },
        {
          id: 'ht-not-a-law-genes',
          q: 'Is part of how happy we are genetic?',
          a: 'Partly, according to twin and family studies. A meta-analysis estimated that genes account for about **36%** of the differences between people in overall well-being and about 32% for life satisfaction, though single studies ranged from 0 to 64%. That leaves most of the variation linked to other factors, and heritability describes populations, not a fixed limit for any one person.',
          sources: [{ label: 'Bartels (2015), heritability of well-being meta-analysis', url: 'https://doi.org/10.1007/s10519-015-9713-y' }],
        },
      ],
      check: {
        prompt: 'What’s the main problem with Ella’s “we all return to our set point”?',
        options: [
          { text: 'It’s the classic strong version; adaptation actually varies by person, event and measure.', correct: true, feedback: 'Right. A tendency to adapt is real, but a fixed set point everyone returns to is too simple for the evidence.' },
          { text: 'Nothing. The lottery study proved it, so the question is settled.', misconception: 'The lottery study proves the set point', feedback: 'That study compared groups once, so it couldn’t show anyone returned to their own baseline. The groups might have differed beforehand.' },
          { text: 'She has it backwards: every change permanently changes happiness.', misconception: 'Flipping to the opposite rule', feedback: 'The evidence doesn’t support that rule either. Some changes fade on average, some leave lasting effects, and individuals differ.' },
          { text: 'Feelings and life satisfaction are really one thing, so a single happiness score is enough to settle it.', misconception: 'Well-being is one thing', feedback: 'Researchers separate feelings from life-satisfaction judgments, and the two can respond and recover at different rates.' },
        ],
      },
      retry: {
        prompt: 'A study surveys people once and finds lottery winners about as satisfied as everyone else. What can it NOT show?',
        options: [
          { text: 'That the winners returned to their own earlier level, since nobody was measured before winning.', correct: true, feedback: 'Right. Only repeated measures of the same people can show a path back to someone’s own baseline.' },
          { text: 'Whether the two groups differ on the day of the survey.', misconception: 'Misreading what a snapshot can show', feedback: 'That’s exactly what a one-time comparison can show. What it can’t show is change within the same people over time.' },
          { text: 'Anything, because well-being can’t be measured at all.', misconception: 'Well-being is unmeasurable', feedback: 'Researchers measure feelings and life satisfaction routinely. The limit here is the one-time design, not measurement itself.' },
        ],
      },
    },
    {
      id: 'ht-bad-events',
      title: 'Bad events don’t always fade the same way',
      takeaway: 'Negative events don’t necessarily fade like positive ones. After unemployment, life satisfaction improved but, on average, didn’t fully return, even after re-employment.',
      hook: 'Two years later, Jonah’s company closes and he’s out of work for eight months. Ella tells him: “Don’t worry, you’ll bounce right back. We always adapt.”',
      explain: [
        'Positive changes may bring a lift that fades, but negative events don’t necessarily fade in the same way or on the same schedule.',
        'In a 15-year study of more than 24,000 people in Germany, life satisfaction improved after the initial unemployment shock but, on average, didn’t fully return to earlier levels, even after people found work again.',
        'Averages also hide variation: some people recover more, some less, some differently. So “you’ll bounce right back” promises more than the evidence does.',
      ],
      sources: [{ label: 'Lucas et al. (2004), unemployment and the set point', url: 'https://doi.org/10.1111/j.0963-7214.2004.01501002.x' }],
      example: {
        title: 'What the unemployment study does and doesn’t say',
        steps: [
          { text: '**The shock:** on average, life satisfaction dropped when people became unemployed.' },
          { text: '**Partial recovery:** over the following years it improved. Some adaptation happened.' },
          { text: '**The lasting gap:** on average it didn’t fully return to earlier levels, even after people were re-employed.' },
          { text: '**For Jonah:** some recovery is likely, but a full bounce-back isn’t guaranteed, and his own path may differ from the average either way. Now build that shape in the model.' },
        ],
      },
      trails: [
        {
          id: 'ht-bad-events-disability',
          q: 'Do people adapt to a long-term disability?',
          a: 'Not fully, on average. Two large national panel studies followed people for years before and after a disability began. Its onset was linked to moderate to large drops in happiness, followed by **little adaptation** over time. As with unemployment, these are averages that hide individual differences.',
          sources: [{ label: 'Lucas (2007), long-term disability and well-being', url: 'https://doi.org/10.1037/0022-3514.92.4.717' }],
        },
        {
          id: 'ht-bad-events-forecasting',
          q: 'Do we overestimate how long bad events will hurt?',
          a: 'Often, in experiments. Across six studies, people overestimated how long they would feel bad after events such as a break-up or a job rejection. The researchers argue we overlook our own coping processes, which they call the **psychological immune system**. That sits alongside, not against, evidence that some events leave lasting gaps.',
          sources: [{ label: 'Gilbert et al. (1998), Immune neglect', url: 'https://doi.org/10.1037/0022-3514.75.3.617' }],
        },
        {
          id: 'ht-bad-events-good-vs-bad',
          q: 'Do bad events always hit harder than good ones?',
          a: 'Not as a simple rule. A meta-analysis of eight life events found they differed in their effects on well-being, but those differences were not a function of how desirable each event is assumed to be. Effects also varied between feelings and life-satisfaction judgments.',
          sources: [{ label: 'Luhmann et al. (2012), adaptation meta-analysis', url: 'https://doi.org/10.1037/a0025948' }],
        },
      ],
      activity: { id: 'events' },
      check: {
        prompt: 'Is Ella right that Jonah will “bounce right back” after losing his job?',
        options: [
          { text: 'Not necessarily: on average, satisfaction after unemployment didn’t fully return.', correct: true, feedback: 'Right. Partial recovery with a lasting average shortfall, plus plenty of individual variation. “You’ll bounce right back” overpromises.' },
          { text: 'Yes, because people always return to baseline after bad events.', misconception: 'Universal return to baseline', feedback: 'That’s the strong set-point idea again. The unemployment study found a lasting average shortfall, even after people found work.' },
          { text: 'No, he’ll never feel any better than he does right now.', misconception: 'Bad events are permanent and total', feedback: 'On average satisfaction did improve after the initial shock. The finding is partial recovery, not none.' },
          { text: 'Yes, because bad events fade faster than good ones, so a job loss is easier to adapt to than a promotion.', misconception: 'Negative events fade faster', feedback: 'The evidence doesn’t show that. Negative events don’t necessarily fade on the same schedule as positive ones, and unemployment left a lasting average gap.' },
        ],
      },
      retry: {
        prompt: 'In the toy model, what did it take to produce a lasting shortfall?',
        options: [
          { text: 'A negative change that only partly fades: a share below 100%.', correct: true, feedback: 'Right. A lasting effect means adaptation isn’t complete. The model only mimics the shape of the average finding; real trajectories vary.' },
          { text: 'Nothing special: every setting left a lasting shortfall.', misconception: 'Misreading the model', feedback: 'At 100% the line always headed back to his usual level. A lasting effect only appeared when adaptation was partial.' },
          { text: 'Very slow fading, because slow enough adaptation becomes permanent.', misconception: 'Slow fading = permanent', feedback: 'Slower fading delays the return, but at 100% the line still heads back to his usual level. The lasting gap came from partial adaptation, not speed.' },
        ],
      },
    },
    {
      id: 'ht-using-it',
      title: 'Use the treadmill as a question',
      takeaway: 'Adaptation tells you to expect the novelty to fade, not whether a goal is worthwhile. Ask what the payoff will be once it’s ordinary.',
      hook: 'Back at work, Jonah eyes an expensive car. One voice in his head says: “This will make me happy for good.” Another says: “Pointless. I’ll just adapt.”',
      explain: [
        'Neither voice fits the evidence. A fading boost doesn’t mean a change had no value, and some changes leave lasting effects. The treadmill says to expect adaptation, not whether a goal is worthwhile.',
        'Results depend on what’s measured and when. Momentary feelings, life satisfaction, health and [[flourishing]] are related but not interchangeable, and one snapshot can’t show a trajectory.',
        'One proposed account says adaptation and [[social comparison]] help explain why rising income or possessions may feel less transformative over time. That’s one account, not settled proof that material goals are futile.',
      ],
      visual: { panel: 2, caption: 'No fixed baseline rule: well-being doesn’t always return to one common level. A conceptual drawing.' },
      sources: [{ label: 'Easterlin (2003), explaining happiness', url: 'https://doi.org/10.1073/pnas.1633144100' }],
      example: {
        title: 'Jonah’s three questions',
        steps: [
          { text: '**Which part of well-being?** Day-to-day pleasure driving it, or how he rates his life overall? They can move differently.' },
          { text: '**What will it be like once it’s ordinary?** The newness will fade. What’s left is the car on an average Tuesday.' },
          { text: '**What is he comparing with?** If the appeal is mostly a reference point, like a neighbour’s car, that point may simply move up.' },
          { text: '**Then decide.** The questions don’t forbid the car. They help him judge its payoff once the novelty has gone.' },
        ],
      },
      trails: [
        {
          id: 'ht-using-it-money',
          q: 'Why might more money not bring lasting extra happiness?',
          a: 'The economist Richard Easterlin argued that rising income doesn’t bring a lasting increase in happiness because of **adaptation** and **social comparison**. He suggested these matter less for things like family life and health, so people may overinvest time in earning. It’s one economist’s account, not a settled verdict.',
          sources: [{ label: 'Easterlin (2003), Explaining happiness', url: 'https://doi.org/10.1073/pnas.1633144100' }],
        },
        {
          id: 'ht-using-it-experiences',
          q: 'Are experiences better buys than possessions?',
          a: 'Some research suggests so. In surveys, people said purchases made mainly to gain a life experience made them happier than material ones, and a lab experiment found more positive feelings after thinking about an experience. The authors suggest experiences invite positive reinterpretation, feel more part of who we are and help relationships. Results are averages, not a rule for every purchase.',
          sources: [{ label: 'Van Boven & Gilovich (2003), To do or to have?', url: 'https://doi.org/10.1037/0022-3514.85.6.1193' }],
        },
        {
          id: 'ht-using-it-regret',
          q: 'Where do people’s biggest life regrets tend to lie?',
          a: 'Pooling 11 studies, researchers found the top regrets centred on education, career, romance, parenting, the self and leisure, in that order. People regretted most where they saw the **greatest opportunity** for change. That links regret to goals and future action, not just to the past.',
          sources: [{ label: 'Roese & Summerville (2005), What we regret most... and why', url: 'https://doi.org/10.1177/0146167205274693' }],
        },
      ],
      check: {
        prompt: 'Which use of the treadmill idea best fits the evidence?',
        options: [
          { text: 'As a question: how will attention, expectations and comparison shape this goal’s payoff once it’s ordinary?', correct: true, feedback: 'Right. That’s how the research suggests using it: as a prompt to think about the payoff after novelty, not a verdict on the goal.' },
          { text: 'As a rule: since we always adapt, wanting things is pointless.', misconception: 'Adaptation makes striving pointless', feedback: 'Adaptation is a tendency, not a law, and some changes last. It doesn’t tell you whether pursuing a goal is worthwhile.' },
          { text: 'As a guide to finding the purchase that will lift happiness for good.', misconception: 'The right purchase lifts you for good', feedback: 'Many lifts fade as things become ordinary. Some changes last, but nothing in the evidence promises that a particular purchase will.' },
          { text: 'As proof that money and possessions can never improve a life.', misconception: 'Overreading the income account', feedback: 'Adaptation and comparison are one proposed account of why more income may feel less transformative. It isn’t settled proof that material goals are futile.' },
        ],
      },
      retry: {
        prompt: 'Jonah rates his life satisfaction once, a month after buying the car. What can that single number tell him?',
        options: [
          { text: 'How he rated his life that day, not how it will change.', correct: true, feedback: 'Right. One snapshot can’t show a trajectory, and adaptation is all about change over time.' },
          { text: 'Whether the car was worth buying, once and for all.', misconception: 'A snapshot shows lasting value', feedback: 'A month in, the novelty may still be doing the work. Whether the purchase pays off over time needs more than one early measurement.' },
          { text: 'How his everyday moods will go too, since the two always match.', misconception: 'Well-being is one thing', feedback: 'Life satisfaction and day-to-day feelings are related but distinct, and they can respond and recover at different rates.' },
        ],
      },
    },
  ],
  transfer: {
    intro: 'A new situation. Your cousin Sara got a promotion with a big pay rise six months ago.',
    check: {
      prompt: 'Sara says: “The excitement’s gone. I guess the promotion didn’t really matter.” What’s the best reply?',
      options: [
        { text: 'The buzz fading is typical; it doesn’t mean the promotion had no lasting value.', correct: true, feedback: 'Yes. The boost fading is not the same as the change not mattering, and some effects last even after the excitement goes.' },
        { text: 'You’re right: if the excitement faded, it didn’t matter.', misconception: 'Fading = it didn’t matter', feedback: 'That equates the boost with the value. Adaptation predicts the buzz fades; it says nothing about whether the promotion was worthwhile.' },
        { text: 'Everyone returns to their set point, so no change ever matters.', misconception: 'Happiness is fixed', feedback: 'The fixed set-point version is too simple. Adaptation varies, and lasting change sometimes happens.' },
        { text: 'That’s unusual. Most people stay excited about a promotion for years, so something must be wrong.', misconception: 'A lasting lift is the norm', feedback: 'Fading excitement is a common pattern. Around marriage, for example, life satisfaction adapted toward its earlier level over about two years on average.' },
      ],
    },
    retry: {
      prompt: 'Sara’s friend lost her job last year and has just found a new one. Sara assumes she must be fully back to her old self. What does the evidence suggest?',
      options: [
        { text: 'Maybe not: on average, satisfaction didn’t fully return even with a new job.', correct: true, feedback: 'Right. A lasting average shortfall, with real individual variation. Better to ask her than assume.' },
        { text: 'Yes: getting a job again resets everything to how it was before, so she’s surely back to normal.', misconception: 'Re-employment resets well-being', feedback: 'In the 15-year study, the average shortfall persisted even after re-employment. A new job doesn’t guarantee a full reset.' },
        { text: 'No: she’ll never feel any better than she did while unemployed.', misconception: 'Bad events are permanent and total', feedback: 'On average satisfaction improved after the initial shock. Partial recovery is the typical finding, not none.' },
      ],
    },
  },
  recap: 'We tend to get used to changes as they become ordinary, so lifts often fade, but adaptation varies by person, event and measure, bad events can leave lasting marks, and a fading boost isn’t proof that a change didn’t matter.',
};

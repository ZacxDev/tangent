// Lesson: probability. Schema: lesson-data.js. Registers into window.lessonData (initialised there).
window.lessonData.probability = {
  title: 'Probability, one parcel at a time',
  minutes: 11,
  scenario: {
    name: 'Maya’s late-parcel alerts',
    setup: 'Maya runs a small online plant shop and ships about a hundred parcels a week. Her courier’s tracking system flags parcels it predicts will arrive late, and Maya has to decide what to do about each flag. Maya, her shop and every number in this lesson are made up for illustration.',
  },
  interactives: {
    parcels: {
      type: 'sampler',
      prompt: 'Suppose 10 in every 100 comparable parcels run late. **Ship parcels** and watch the late share. Try a few single parcels first, then bigger batches.',
      trialLabel: 'Ship',
      outcomes: [
        { label: 'Late', weight: 10 },
        { label: 'On time', weight: 90 },
      ],
      batches: [1, 10, 100],
      target: 300,
      seed: 20261212,
      predict: {
        prompt: 'If Maya ships 10 parcels, how many do you expect to be late?',
        options: ['Exactly 1', 'Somewhere around 0 to 3', 'About 5'],
      },
      observe: 'Small batches bounce around: a batch of 10 can easily have 0 late, or even 3. Over hundreds of parcels the share settles near 10%. Yet every single parcel was simply late or on time, never “10% late”.',
      note: 'A simulation with a fixed made-up rate. Real parcels on the same day can share weather or a truck, which this model ignores.',
    },
    flags: {
      type: 'simulator',
      prompt: 'Maya wants a flag to mean “more likely late than not”. Move the sliders and find a setting where **at least 50%** of flagged parcels are really late.',
      inputs: [
        { id: 'base', label: 'Parcels that run late (base rate)', min: 1, max: 50, step: 1, value: 10, format: 'percent' },
        { id: 'hit', label: 'Late parcels the system flags', min: 50, max: 100, step: 5, value: 80, format: 'percent' },
        { id: 'fa', label: 'On-time parcels it flags anyway (false alarms)', min: 0, max: 40, step: 1, value: 20, format: 'percent' },
      ],
      outputs: [
        { id: 'ppv', label: 'Flagged parcels that are really late', format: 'percent', decimals: 0, max: 100 },
        { id: 'trueFlags', label: 'Per 1,000 parcels: late and flagged', format: 'number', max: 500 },
        { id: 'falseFlags', label: 'Per 1,000 parcels: on time but flagged', format: 'number', max: 500 },
      ],
      compute: v => {
        const trueFlags = 1000 * (v.base / 100) * (v.hit / 100);
        const falseFlags = 1000 * (1 - v.base / 100) * (v.fa / 100);
        const total = trueFlags + falseFlags;
        return { ppv: total > 0 ? trueFlags / total * 100 : 0, trueFlags, falseFlags };
      },
      goal: { output: 'ppv', atLeast: 50 },
      solution: { fa: 5 },
      predict: {
        prompt: 'Which change do you think will help most?',
        options: ['Catching every late parcel (100%)', 'Cutting the false alarms', 'They’ll help about equally'],
      },
      observe: 'Raising the catch rate all the way to 100% barely helps: flags only climb to about 36% late. Cutting [[false alarms|false-positive]], or a higher [[base rate|base-rate]], moves it far more, because false alarms come from the big on-time group.',
      note: 'Made-up rates. The formula assumes these rates really apply to the parcel in front of you.',
    },
  },
  glossary: {
    'long-run-frequency': { term: 'Long-run (relative) frequency', def: 'The share of times an outcome happens across many repetitions. On the frequency view, a probability is the value this share settles towards as repetitions pile up.', source: { label: 'OpenStax, Introductory Statistics 2e: terminology', url: 'https://openstax.org/books/introductory-statistics-2e/pages/3-1-terminology' } },
    'degree-of-belief': { term: 'Degree of belief', def: 'The subjective reading of probability: a number expressing how confident someone is in a claim, given what they know. Philosophers also call it credence.', source: { label: 'Stanford Encyclopedia of Philosophy, Interpretations of Probability', url: 'https://plato.stanford.edu/entries/probability-interpret/' } },
    complement: { term: 'Complement', def: 'All the outcomes that are not in an event, such as “on time” for the event “late”. Its probability is 1 minus the event’s probability.', source: { label: 'OpenStax, Introductory Statistics 2e: terminology', url: 'https://openstax.org/books/introductory-statistics-2e/pages/3-1-terminology' } },
    'conditional-probability': { term: 'Conditional probability', def: 'The probability that one event happens given that another has happened, written P(A|B). Knowing B shrinks the group of cases you count to those where B occurred.', source: { label: 'OpenStax, Introductory Statistics 2e: terminology', url: 'https://openstax.org/books/introductory-statistics-2e/pages/3-1-terminology' } },
    'false-positive': { term: 'False alarm (false positive)', def: 'A flag raised when the thing it looks for isn’t there, like a flagged parcel that arrives on time. The false-positive rate is the share of such cases that get flagged anyway.', source: { label: 'Gigerenzer et al. (2007), Helping doctors and patients make sense of health statistics', url: 'https://doi.org/10.1111/j.1539-6053.2008.00033.x' } },
    'base-rate': { term: 'Base rate', def: 'How common something is in the relevant group before you see any specific evidence, also called the prior probability. Tversky and Kahneman found people often neglect it once they see a description of the case.', source: { label: 'Tversky & Kahneman (1974), Judgment under Uncertainty', url: 'https://doi.org/10.1126/science.185.4157.1124' } },
    'independent-events': { term: 'Independent events', def: 'Two events are independent if knowing that one happened doesn’t change the chance of the other. Only then does P(A and B) equal P(A) × P(B).', source: { label: 'OpenStax, Introductory Statistics 2e: independent and mutually exclusive events', url: 'https://openstax.org/books/introductory-statistics-2e/pages/3-2-independent-and-mutually-exclusive-events' } },
  },
  concepts: [
    {
      id: 'pr-long-run',
      title: 'A number for uncertainty',
      takeaway: 'A probability runs from 0 (impossible) to 1 (certain). “10%” describes about 1 in 10 across many comparable cases, not a part of one case.',
      hook: 'The courier tells Maya, “About 10% of parcels on your route arrive late.” She packs the next one and wonders what that means for **this** parcel. Will it be a little bit late?',
      explain: [
        'A **probability** is a number from 0 (impossible) to 1 (certain), often written as a percentage. It doesn’t make the future predictable. It makes the uncertainty explicit.',
        'One reading is a **[[long-run frequency|long-run-frequency]]**: across many comparable parcels, about 10 in 100 run late. Another is a [[degree of belief|degree-of-belief]] given what you know. Both depend on how you define the event and which parcels count as comparable.',
        'The **[[complement]]** comes free: if the chance of late is 10%, the chance of on time is 1 − 0.10, or 90%.',
      ],
      analogy: 'A probability is like a class average. It describes the group well, while each student still got one particular mark.',
      visual: { panel: 0, caption: 'A broad field of possibilities: a probability is defined over a clear set of comparable cases.' },
      sources: [{ label: 'OpenStax, Introductory Statistics 2e: two basic rules of probability', url: 'https://openstax.org/books/introductory-statistics-2e/pages/3-3-two-basic-rules-of-probability' }],
      example: {
        title: 'What “10% late” does and doesn’t say',
        steps: [
          { text: 'Define the event: a parcel on Maya’s usual route, this season, arriving after its promised date.' },
          { text: 'Long-run reading: out of 100 comparable parcels, expect **about 10** late. Not exactly 10, and not one in every ten in a neat row.' },
          { text: 'Complement: the chance this parcel is on time is 1 − 0.10 = **0.90**, or 90%.' },
          { text: 'This single parcel will be late or on time. The 10% describes the group it belongs to, under these conditions. Change the route or season and the number can change.' },
        ],
      },
      activity: { id: 'parcels' },
      check: {
        prompt: 'A weather forecast says “20% chance of rain tomorrow.” What’s the best reading?',
        options: [
          { text: 'It rains on about one in five such days.', correct: true, feedback: 'Right. Like Maya’s 10%, it describes many comparable cases. Tomorrow will either have rain or not.' },
          { text: 'It will rain for about 20% of tomorrow.', misconception: 'The outcome partly happens', feedback: 'Tempting, because the number sounds like a portion. But a probability is about how often the event happens across comparable cases, not how much of it happens in one.' },
          { text: 'If it rains tomorrow, the forecast was wrong.', misconception: 'One outcome tests a probability', feedback: 'A 20% event should still happen about one time in five. You can only judge a forecaster across many comparable forecasts, not from a single day.' },
          { text: 'Exactly two of the next ten days with this same forecast will turn out rainy.', misconception: 'Probability is a promise', feedback: 'That treats the number as a schedule. Your sampler showed batches of ten bouncing around. The share settles only across many cases.' },
        ],
      },
      retry: {
        prompt: 'Maya ships 10 parcels on Monday and 3 arrive late, although the usual rate is 10%. What’s the most sensible conclusion?',
        options: [
          { text: 'Ten parcels is a small sample; three late can happen by chance at 10%.', correct: true, feedback: 'Yes. Small samples fluctuate, as your batches of ten did. Maya would want many more parcels, or a known cause, before deciding the rate changed.' },
          { text: 'The real late rate on her route must have jumped to 30%.', misconception: 'Trusting a small sample', feedback: 'Three out of ten looks like 30%, but ten parcels is too few to pin a rate down. In the sampler, batches of ten swung widely around 10%.' },
          { text: 'The next few parcels are now due to arrive on time, so that the rate evens out.', misconception: 'Chance “evens out” on purpose', feedback: 'In this model each parcel is independent: Monday’s late ones don’t make Tuesday’s more punctual. Shares settle over many cases by sheer numbers, not by correcting themselves.' },
          { text: 'The 10% figure was meaningless all along.', misconception: 'A surprise means the number is useless', feedback: 'A 10% rate allows weeks like this. One small batch can’t show the figure is wrong, though a long run of such weeks would be worth investigating.' },
        ],
      },
      trails: [
        {
          id: 'pr-long-run-rain',
          q: 'What does a forecast’s “40% chance of rain” actually mean?',
          a: 'In the US National Weather Service’s definition, it is the probability that a given point in the forecast area gets at least 0.01 inch of rain. It doesn’t mean rain for 40% of the time, or rain over 40% of the area.',
          sources: [{ label: 'US National Weather Service, Probability of Precipitation', url: 'https://www.weather.gov/ffc/pop' }],
        },
        {
          id: 'pr-long-run-lightning',
          q: 'How likely is something truly rare, like being struck by lightning this year?',
          a: 'The US National Weather Service puts the odds of being struck in a given year at about **1 in 1,222,000**, using 2009–2018 averages of deaths plus estimated injuries. Over an 80-year life that becomes about 1 in 15,300. Across 330 million people, that rare chance still adds up to about 270 people struck each year.',
          sources: [{ label: 'US National Weather Service, How dangerous is lightning?', url: 'https://www.weather.gov/safety/lightning-odds' }],
        },
        {
          id: 'pr-long-run-large-numbers',
          q: 'Why does the late share settle down over many parcels?',
          a: 'That’s the **law of large numbers**: as an experiment is repeated more and more times, the relative frequency of an outcome tends to get closer to its theoretical probability. It is a statement about many repetitions, so a batch of ten parcels can still easily show 0 or 3 late.',
          sources: [{ label: 'OpenStax, Introductory Statistics 2e: terminology', url: 'https://openstax.org/books/introductory-statistics-2e/pages/3-1-terminology' }],
        },
      ],
    },
    {
      id: 'pr-given',
      title: '“Given” changes the group you count',
      takeaway: 'P(late given flagged) is not P(flagged given late). Each one counts within a different group.',
      hook: 'The courier boasts: “Our system flags **80%** of late parcels!” This morning one of Maya’s parcels is flagged. Should she email the customer that it will very likely be late?',
      predict: {
        prompt: 'Quick guess (no score): how likely is this flagged parcel to be late?',
        options: ['About 80%', 'About 50%', 'About 30%'],
        reveal: 'About **31%**. Of 100 parcels, 10 are late and 8 of those get flagged. But the system also flags 20% of the 90 on-time parcels: 18 of them. So 8 of the 26 flags are real.',
      },
      explain: [
        'A **[[conditional probability|conditional-probability]]** (“A given B”) narrows the group you count to the cases where B happened. “Late given flagged” looks only at flagged parcels.',
        'The courier’s 80% is **flagged given late**: it counts within the late parcels. Maya needs **late given flagged**, which counts within the flagged ones. The two numbers can be very different.',
        'The easiest way to keep them straight is to count cases in a group of 100 or 1,000, rather than juggling percentages.',
      ],
      analogy: 'Most professional basketball players are tall, but most tall people aren’t basketball players. Same two traits, counted within different groups.',
      visual: { panel: 1, caption: 'Evidence narrows the field: a conditional probability counts only within the branch where the evidence appeared.' },
      example: {
        title: 'Count 100 parcels',
        steps: [
          { text: 'Start with 100 comparable parcels. At a 10% rate, **10 are late** and **90 are on time**.' },
          { text: 'The system flags 80% of the late ones: 80% of 10 = **8 flagged and late**.' },
          { text: 'It also flags 20% of the on-time ones: 20% of 90 = **18 flagged but on time**.' },
          { text: 'Flags in total: 8 + 18 = 26. Late given flagged = 8 ÷ 26 ≈ **31%**. The flag tripled the chance from 10%, yet most flags still go with on-time parcels.' },
        ],
      },
      check: {
        prompt: 'Using the same 100 parcels, what does the courier’s “80%” actually tell Maya?',
        options: [
          { text: 'Out of the late parcels, 80% get flagged.', correct: true, feedback: 'Right. It counts within the late group: 8 of 10. It says nothing on its own about what share of flags are real.' },
          { text: 'Out of the flagged parcels, 80% turn out late.', misconception: 'Flipping the condition', feedback: 'This swap is the classic mistake. Among flagged parcels only 8 of 26, about 31%, are late, because flags also land on many on-time parcels.' },
          { text: 'Any flagged parcel has an 80% chance of being late.', misconception: 'Hit rate = chance a flag is right', feedback: 'It sounds like the same thing, but it reverses the condition. The chance a flag is right depends on the false alarms too: 8 real out of 26 flags.' },
          { text: '80% of all her parcels get flagged.', misconception: 'Ignoring the condition', feedback: 'The “given late” part matters: the 80% is only about late parcels. Overall, just 26 of 100 parcels get flagged.' },
        ],
      },
      retry: {
        prompt: 'In the 100-parcel count, 8 parcels are late and flagged, and 18 are on time but flagged. A parcel is flagged. Which statement is right?',
        options: [
          { text: 'It’s more likely on time than late: 18 of the 26 flags went with on-time parcels.', correct: true, feedback: 'Yes. Counting within the flagged group gives 8 late against 18 on time. The flag still raised the chance of late from 10% to about 31%.' },
          { text: 'It’s 80% likely to be late, since that’s how accurate the flag is.', misconception: 'Flipping the condition', feedback: '80% is the share of late parcels that get flagged. Counting within flagged parcels gives a different answer: 8 of 26.' },
          { text: 'It’s still 10% likely to be late. A flag doesn’t change anything.', misconception: 'Ignoring the evidence', feedback: 'The flag is real evidence: late parcels get flagged far more often than on-time ones. It moves 10% up to about 31%, just not to near certainty.' },
          { text: 'It’s 8% likely to be late, since 8 of the 100 parcels in the count were late and flagged.', misconception: 'Counting in the wrong group', feedback: 'Close, but that divides by all 100 parcels. Once you know the parcel is flagged, only the 26 flagged parcels count: 8 of 26.' },
        ],
      },
      trails: [
        {
          id: 'pr-given-bayes',
          q: 'Is there a formula for turning “flagged given late” into “late given flagged”?',
          a: 'Yes: **Bayes’ theorem**. It relates the probability of a hypothesis given the data to the probability of the data given the hypothesis. It is named after the cleric Thomas Bayes, whose essay was published after his death, in 1764. Counting 100 parcels, as Maya did, gives the same answer without the formula.',
          sources: [{ label: 'Stanford Encyclopedia of Philosophy, Bayes’ Theorem', url: 'https://plato.stanford.edu/entries/bayes-theorem/' }],
        },
        {
          id: 'pr-given-prosecutor',
          q: 'Does flipping the condition ever happen in a courtroom?',
          a: 'Often enough to have a name: the **prosecutor’s fallacy**. In the UK case of Sally Clark, some press reports treated a “1 in 73 million” chance of two cot deaths as the chance her babies’ deaths were accidental. The Royal Statistical Society called this a serious error of logic: what matters is how likely the evidence is under each explanation, not just one.',
          sources: [{ label: 'Royal Statistical Society, letter to the Lord Chancellor (2002)', url: 'https://www.rss.org.uk/RSS/media/File-library/Membership/Sections/2020/Sally-Clark-RSS-letter-2002.pdf' }],
        },
      ],
    },
    {
      id: 'pr-base-rates',
      title: 'Base rates: the big group sets the tone',
      takeaway: 'How much a flag means depends on the base rate and the false-alarm rate, not just how often it catches real cases.',
      hook: 'Maya calls the courier: “Can’t you just make the system catch more late parcels?” Before you answer for them, try running their system yourself.',
      activity: { id: 'flags', placement: 'before-explain' },
      explain: [
        'The **base rate** is how common something is before any evidence: here, 10% of parcels are late. When the base rate is low, the other group is huge, so even a small false-alarm rate produces many false flags.',
        'That’s why catching more late parcels barely helped, while cutting false alarms helped a lot. Evidence can be common among the cases where the hypothesis is false.',
        'Before updating on a flag, ask three things: how common is the outcome, how often does the evidence appear when it’s true, and how often when it’s false?',
      ],
      analogy: 'A smoke alarm that also goes off at burnt toast: in a kitchen where fires are rare, most of its alarms will be toast.',
      sources: [{ label: 'Tversky & Kahneman (1974), Judgment under Uncertainty', url: 'https://doi.org/10.1126/science.185.4157.1124' }],
      example: {
        title: 'Same flag, different season',
        steps: [
          { text: 'In a stormy month, suppose 30 in 100 parcels run late. The system’s rates stay the same: it flags 80% of late and 20% of on-time parcels.' },
          { text: 'Late and flagged: 80% of 30 = **24**. On time but flagged: 20% of 70 = **14**.' },
          { text: 'Late given flagged = 24 ÷ 38 ≈ **63%**. In a calm month it was about 31%.' },
          { text: 'The system didn’t change. The base rate did, and it roughly doubled what a flag means.' },
        ],
      },
      check: {
        prompt: 'Late parcels are rare on Maya’s route. Why can a flag still be wrong most of the time, even if it catches most late parcels?',
        options: [
          { text: 'On-time parcels far outnumber late ones, so even modest false-alarm rates add up to many false flags.', correct: true, feedback: 'Exactly. With a 10% base rate, 20% false alarms on 90 parcels gave 18 false flags against 8 real ones.' },
          { text: 'It can’t. A system that catches most of the late parcels must be right about most of the parcels it flags.', misconception: 'Base-rate neglect', feedback: 'That ignores how many on-time parcels there are. You saw it in the simulator: even catching 100% of late parcels left most flags false.' },
          { text: 'Because the system is badly built. A good system would never be wrong this often.', misconception: 'Blaming the test, not the base rate', feedback: 'The same system meant about 63% late in a stormy month. Its rates didn’t change. What a flag means depends heavily on how rare lateness is.' },
          { text: 'Because probabilities only work for large groups, not for one parcel.', misconception: 'Probability can’t speak to one case', feedback: 'The count of 100 parcels is exactly how you get a probability for the one flagged parcel in front of Maya: about 31% under these assumptions.' },
        ],
      },
      retry: {
        prompt: 'Holding the base rate at 10%, which upgrade would make Maya’s flags most trustworthy?',
        options: [
          { text: 'Cutting false alarms from 20% to 5% of on-time parcels.', correct: true, feedback: 'Right. That drops false flags from 18 to about 4 or 5 per 100, so a flag becomes more likely late than not.' },
          { text: 'Raising the catch rate from 80% to 100% of late parcels.', misconception: 'Only the hit rate matters', feedback: 'It sounds like the biggest upgrade, but it adds just 2 real flags per 100 while 18 false ones remain. Flags rise only to about 36% late.' },
          { text: 'Flagging every parcel, so nothing late is ever missed.', misconception: 'More flags = more information', feedback: 'If every parcel is flagged, a flag tells Maya nothing: the chance stays at the 10% base rate.' },
          { text: 'No upgrade helps. Flags will always mean about 31%.', misconception: 'The answer is a fixed property', feedback: 'The 31% came from these particular rates. Change the false-alarm rate or the base rate and the answer moves, as the simulator showed.' },
        ],
      },
      trails: [
        {
          id: 'pr-base-rates-doctors',
          q: 'Do doctors fall for base rates too?',
          a: 'Often. In a 2007 training session, 160 gynaecologists were told that 1% of women screened have breast cancer, mammography detects 90% of them, and 9% of women without cancer test positive. Only 21% picked the best answer: about 1 in 10 positive tests means cancer. After learning to count cases as natural frequencies, 87% got it right.',
          sources: [{ label: 'Gigerenzer et al. (2007), Helping doctors and patients make sense of health statistics', url: 'https://doi.org/10.1111/j.1539-6053.2008.00033.x' }],
        },
        {
          id: 'pr-base-rates-engineers',
          q: 'What’s a classic experiment showing people ignore base rates?',
          a: 'Tversky and Kahneman gave people short personality sketches said to come from a group of engineers and lawyers. Whether the group was 70% or 30% engineers, people gave essentially the same probabilities, judging by how typical each sketch seemed. Even a deliberately uninformative sketch made them ignore the base rate and answer 50%.',
          sources: [{ label: 'Tversky & Kahneman (1974), Judgment under Uncertainty', url: 'https://doi.org/10.1126/science.185.4157.1124' }],
        },
      ],
    },
    {
      id: 'pr-assumptions',
      title: 'Independence is an assumption',
      takeaway: 'Multiply chances only when one event doesn’t change the other. Exact maths on the wrong model still gives a wrong answer.',
      hook: 'A storm rolls in. Two of Maya’s parcels are going to the same town on the same truck. She reasons: “Each has a 10% chance of being late, so both being late is 10% of 10%, just 1%.”',
      explain: [
        'For “A and B”, the rule is P(A) × P(B given A). Only when the events are **[[independent|independent-events]]**, so learning A happened doesn’t change B’s chance, does that become P(A) × P(B).',
        'Maya’s parcels share a storm and a truck. If one is late, the other probably is too, so multiplying 10% by 10% understates the risk.',
        'The same goes for evidence. Two alerts that come from the same source aren’t two independent confirmations. The rules are exact once the model is right; choosing the model is the hard part.',
      ],
      analogy: 'Two friends who read the same news site both tell you the same rumour. That isn’t two independent sources, it’s one source heard twice.',
      visual: { panel: 2, caption: 'The final outcomes depend on every branch above them: change an assumption and the whole tree changes.' },
      example: {
        title: 'Both late: independent versus shared storm',
        steps: [
          { text: 'If the parcels were independent: 0.10 × 0.10 = **0.01**, a 1% chance both are late.' },
          { text: 'Now suppose, for illustration, that when one parcel on that truck is late, the other is late half the time. Then P(second late given first late) = 0.5.' },
          { text: 'Both late = P(first late) × P(second late given first late) = 0.10 × 0.5 = **0.05**, five times the naive answer.' },
          { text: 'The arithmetic was fine both times. What changed was the assumption about how the parcels are connected.' },
        ],
      },
      check: {
        prompt: 'Why was Maya’s “10% × 10% = 1%” likely too low?',
        options: [
          { text: 'They share a storm and truck, so they aren’t independent.', correct: true, feedback: 'Right. Multiplying the two chances assumes independence, and shared causes break it. Use P(A) × P(B given A) instead.' },
          { text: 'She should have added the chances instead of multiplying: 10% + 10% = 20%.', misconception: 'Mixing up “and” with “or”', feedback: 'Adding is part of the rule for “A or B” (minus the overlap), not “A and B”. The problem with Maya’s answer is the independence assumption, not multiplication.' },
          { text: 'It wasn’t too low. Each parcel has its own separate 10% chance, so 1% is exactly right for both.', misconception: 'Independence by default', feedback: 'Each parcel does have a 10% chance on its own, but that doesn’t make them independent. Shared weather and trucks link them, so the joint chance is higher.' },
          { text: 'It was too low only because storms make probability useless until the weather clears.', misconception: 'Uncertainty breaks probability', feedback: 'Probability still works in a storm. It just needs a model that reflects how the parcels are connected.' },
        ],
      },
      retry: {
        prompt: 'The courier flags a parcel, then its app sends Maya a second alert that simply repeats the same flag. How should she treat the two alerts?',
        options: [
          { text: 'As one piece of evidence: the second alert repeats the same information, so adds little.', correct: true, feedback: 'Yes. Correlated evidence can’t be counted as independent confirmation. Treating it that way would overstate the case.' },
          { text: 'As two independent confirmations, so she should update twice as strongly.', misconception: 'Correlated evidence counted twice', feedback: 'Tempting, since there are two messages. But both come from the same prediction. Updating twice would overstate the evidence.' },
          { text: 'As proof the parcel will definitely be late, since two separate alerts can’t both be wrong.', misconception: 'Repetition = certainty', feedback: 'Two alerts from one source can be wrong together. Repetition doesn’t raise the chance beyond what the single flag already showed.' },
          { text: 'As cancelling each other out, so she should ignore both.', misconception: 'Doubled evidence cancels', feedback: 'Nothing cancels here. The flag still raises the chance of late; the copy just doesn’t raise it any further.' },
        ],
      },
      trails: [
        {
          id: 'pr-assumptions-clark',
          q: 'Has wrongly assuming independence ever mattered outside a textbook?',
          a: 'Yes. In the trial of Sally Clark, an expert squared an estimated chance of one cot death in such a family to get **1 in 73 million** for two. The Royal Statistical Society called this invalid: it assumes cot deaths in a family are independent, yet genetic or environmental factors may make a second case much more likely. The error almost certainly ran against the defendant.',
          sources: [{ label: 'Royal Statistical Society, letter to the Lord Chancellor (2002)', url: 'https://www.rss.org.uk/RSS/media/File-library/Membership/Sections/2020/Sally-Clark-RSS-letter-2002.pdf' }],
        },
        {
          id: 'pr-assumptions-gamblers',
          q: 'What’s the name for thinking an on-time parcel is “due” after several late ones?',
          a: 'The **gambler’s fallacy**. Tversky and Kahneman described how, after a long run of red on a roulette wheel, most people wrongly believe black is now due. Chance is often pictured as self-correcting, but deviations are not corrected as a chance process unfolds; they are merely diluted by later results.',
          sources: [{ label: 'Tversky & Kahneman (1974), Judgment under Uncertainty', url: 'https://doi.org/10.1126/science.185.4157.1124' }],
        },
        {
          id: 'pr-assumptions-or-rule',
          q: 'What’s the rule for “A or B”?',
          a: 'Add the two chances, then subtract the chance of both, so the overlap isn’t counted twice: P(A or B) = P(A) + P(B) − P(A and B). For two independent parcels each 10% likely to be late, the chance at least one is late is 0.10 + 0.10 − 0.01 = **0.19**.',
          sources: [{ label: 'OpenStax, Introductory Statistics 2e: two basic rules of probability', url: 'https://openstax.org/books/introductory-statistics-2e/pages/3-3-two-basic-rules-of-probability' }],
        },
      ],
    },
  ],
  transfer: {
    intro: 'A new situation, with no parcels. A school uses software that flags essays it suspects were copied. The numbers are made up. Count cases, just as Maya did.',
    check: {
      prompt: '2 in 100 essays are copied. The software flags 90% of copied essays and 5% of original ones. An essay is flagged. Roughly how likely is it to be copied?',
      options: [
        { text: 'About 27%: most flags land on original essays.', correct: true, feedback: 'Yes. 18 ÷ 67 ≈ 27%. Copying is rare, so the false alarms on the many original essays outnumber the real catches.' },
        { text: 'About 90%, since the software catches 90% of copied essays.', misconception: 'Flipping the condition', feedback: 'That’s copied-given-flagged swapped for flagged-given-copied. Count within the flagged essays: 18 copied out of 67 flagged.' },
        { text: 'About 95%, since it only wrongly flags 5% of original essays.', misconception: 'Complement of the false-alarm rate', feedback: '5% of a very large group is still a lot of essays: 49 per 1,000. Those false flags outnumber the 18 real ones.' },
        { text: 'About 2%, because a flag can’t change how common copying is among the school’s essays.', misconception: 'Ignoring the evidence', feedback: 'The base rate is the starting point, not the answer. A flag is far more common for copied essays, so it raises 2% to about 27%.' },
      ],
    },
    retry: {
      prompt: 'Same software. A teacher wants flags to be much more trustworthy before acting on them. Which change would help most?',
      options: [
        { text: 'Cut the false-alarm rate on original essays well below 5%.', correct: true, feedback: 'Right. With a 2% base rate, nearly all flags that go wrong come from the huge group of original essays. Cutting false alarms there matters most.' },
        { text: 'Raise the catch rate on copied essays from 90% to 100%.', misconception: 'Only the hit rate matters', feedback: 'That adds just 2 real flags per 1,000 while 49 false ones remain: about 29% instead of 27%.' },
        { text: 'Run each flagged essay through the same software a second time.', misconception: 'Correlated evidence counted twice', feedback: 'The same software will tend to flag the same essay again. Two results from one source aren’t independent confirmations.' },
        { text: 'Nothing. A probability can’t say anything about one essay.', misconception: 'Probability can’t speak to one case', feedback: 'Counting comparable cases is exactly how you get a probability for one flagged essay, under stated assumptions about the rates.' },
      ],
    },
  },
  recap: 'A probability describes how often something happens across comparable cases; to read evidence, count within the right group, weigh the base rate and false alarms, and only multiply chances when the events really are independent.',
};

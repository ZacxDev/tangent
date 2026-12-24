// Lesson: regression-to-the-mean. Schema: lesson-data.js. Registers into window.lessonData (initialised there).
window.lessonData['regression-to-the-mean'] = {
  title: 'Regression to the mean: why extremes fall back',
  minutes: 11,
  scenario: {
    name: 'Coach Okafor’s slowest sprinters',
    setup: 'Coach Dana Okafor times 60 pupils over 100 metres in September. The average is 16.0 seconds; lower is faster. The 10 slowest, with the highest times, get extra drills. By October their average has dropped from 19.0 to 17.5 seconds. Did the drills work? Everyone and every number here is made up for illustration.',
  },
  interactives: {
    retest: {
      type: 'simulator',
      prompt: 'Assume the drills do **nothing**. Set how much of the spread in times is luck, and how far the picked group sat from the class average of 16.0 s. Find a setting where the group’s speed-up from luck alone is **half a second or less**.',
      inputs: [
        { id: 'luck', label: 'Share of the spread in times that is luck', min: 0, max: 90, step: 10, value: 50, format: 'percent' },
        { id: 'gap', label: 'How much slower the picked group ran than average', min: 0.5, max: 4, step: 0.5, value: 3, decimals: 1, unit: 's' },
      ],
      outputs: [
        { id: 'sept', label: 'Picked group’s September average (seconds)', format: 'number', decimals: 1, max: 22 },
        { id: 'oct', label: 'Expected October average with no real change (seconds)', format: 'number', decimals: 1, max: 22 },
        { id: 'gain', label: 'Speed-up from luck alone (seconds)', format: 'number', decimals: 2, max: 4 },
      ],
      compute: v => {
        const mean = 16;
        const r = 1 - v.luck / 100;
        const sept = mean + v.gap;
        const oct = mean + r * v.gap;
        return { sept, oct, gain: sept - oct };
      },
      goal: { output: 'gain', atMost: 0.5 },
      solution: { luck: 10 },
      predict: {
        prompt: 'With half the spread being luck and drills that do nothing, how will the 10 slowest do in October?',
        options: ['About the same as September', 'Noticeably faster', 'Slower still'],
      },
      observe: 'The luck-alone speed-up is the luck share times how far out the group was. Only a small luck share, or a group that wasn’t very extreme, keeps it under half a second. Pick the 10 fastest instead and the same arithmetic makes them look slower.',
      note: 'A toy model with made-up numbers: expected October time = 16.0 + r × (September time − 16.0), where r = 1 − luck share. It assumes ability doesn’t change and the spread stays the same.',
    },
    causes: {
      type: 'sorter',
      prompt: 'Real change or regression? For each story, decide whether **regression alone could explain** the improvement, or whether the **design rules it out**.',
      buckets: [
        { id: 'rtm', label: 'Regression could explain it' },
        { id: 'fair', label: 'The design rules regression out' },
      ],
      items: [
        { id: 'praise', text: 'An instructor praises a cadet’s best-ever landing. The next landing is worse.', bucket: 'rtm', why: 'The landing was picked for being extreme. The next one is likely to be closer to the cadet’s usual, praise or no praise.' },
        { id: 'headache', text: 'Someone takes a new pill at the very peak of a headache. An hour later it hurts less.', bucket: 'rtm', why: 'The pill was taken at the worst moment. A peak tends to be followed by something less extreme anyway.' },
        { id: 'random', text: 'The 20 slowest runners are split at random. Only one half gets drills, and that half improves more than the other.', bucket: 'fair', why: 'Both random halves regress equally, so the difference between them isn’t regression.' },
        { id: 'vaccine', text: 'A vaccine campaign starts after a very bad year for a disease. Next year cases fall steeply.', bucket: 'rtm', why: 'A very bad year is likely to be followed by a better one. Part of the fall could be regression, which must be ruled out before crediting the campaign with all of it.' },
        { id: 'bp', text: 'Patients are recruited because one blood-pressure reading was high. At the next visit it is lower.', bucket: 'rtm', why: 'Recruiting on a single extreme reading is exactly the condition that makes regression large.' },
        { id: 'placebo', text: 'High-reading patients are randomly given a drug or a dummy pill. The drug group’s readings fall more than the dummy group’s.', bucket: 'fair', why: 'Both groups were selected the same way, so both regress. The dummy-pill group shows how much is regression; the extra fall is the drug.' },
      ],
      observe: 'Every story in the first bucket picked a case **because** it was extreme, then looked again. The fair tests compared two groups picked the same way, so regression hit both equally.',
      note: 'Made-up stories. A [[comparison group|control-group]] rules out regression, not every other explanation.',
    },
  },
  glossary: {
    'random-error': { term: 'Random error', def: 'Error due to chance alone, with no consistent direction. It comes from unpredictable influences on what is measured or how it is measured, so it pushes some readings up and others down.', source: { label: 'APA Dictionary of Psychology, random error', url: 'https://dictionary.apa.org/random-error' } },
    'systematic-error': { term: 'Consistent bias (systematic error)', def: 'Error that shifts readings away from the true values by a fixed amount, usually in one consistent direction, like a scale that always reads a little below the true weight.', source: { label: 'APA Dictionary of Psychology, systematic error', url: 'https://dictionary.apa.org/systematic-error' } },
    'retest-correlation': { term: 'Retest correlation', def: 'How consistently a test gives the same results over time, given as the correlation between scores on a first and a second go. Psychologists call it retest, or test–retest, reliability.', source: { label: 'APA Dictionary of Psychology, retest reliability', url: 'https://dictionary.apa.org/retest-reliability' } },
    spread: { term: 'Spread (variance)', def: 'How widely scores are scattered. Statisticians often measure it as the variance: small when scores sit close to the average, large when many lie far from it.', source: { label: 'APA Dictionary of Psychology, variance', url: 'https://dictionary.apa.org/variance' } },
    'francis-galton': { term: 'Francis Galton', def: 'English scientist (1822–1911) and cousin of Charles Darwin. Studying sweet-pea seeds, he saw offspring of large and small seeds drift toward the average size, called it “reversion”, then renamed it “regression”.', source: { label: 'MacTutor History of Mathematics, Francis Galton', url: 'https://mathshistory.st-andrews.ac.uk/Biographies/Galton/' } },
    'control-group': { term: 'Comparison (control) group', def: 'A group in a study whose members get no intervention, or an established one. Their results are compared with those of the group getting the new treatment being tested.', source: { label: 'APA Dictionary of Psychology, control group', url: 'https://dictionary.apa.org/control-group' } },
    baseline: { term: 'Baseline', def: 'Data collected before or at the start of a study, before any intervention, used as the basis for comparison with later measurements to judge the effect of a treatment or change.', source: { label: 'APA Dictionary of Psychology, baseline', url: 'https://dictionary.apa.org/baseline' } },
  },
  concepts: [
    {
      id: 'rtm-luck',
      title: 'Every time is a stable part plus luck',
      takeaway: 'Any measured score is a stable part plus a part that won’t repeat. The bigger the luck share, the less two trials agree.',
      hook: 'Jamal is one of Coach Okafor’s 10 slowest, with a September time of 19.6 seconds. He slipped at the start, into a gusty headwind, after a bad night’s sleep. Is 19.6 seconds how fast Jamal really is?',
      explain: [
        'Any measured score is a **stable** part, how fast Jamal really is, plus a part that varies from day to day: wind, a slow start, a bad night. Researchers call that second part [[random error]]. Here we’ll call it **luck**.',
        'A [[consistent bias|systematic-error]], like a stopwatch that always reads fast, shifts everyone the same way every time, so it doesn’t make times fall back. Only the varying part does.',
        'How closely two trials agree is the [[retest correlation]], r. If luck makes up a share of the [[spread]] in times, r is 1 minus that share. With no luck, r is 1 and a retest repeats exactly.',
      ],
      analogy: 'A darts score is skill plus where the darts happened to land. A great round tells you something about the player, and something about a lucky evening.',
      sources: [
        { label: 'Barnett, van der Pols & Dobson (2005), Regression to the mean: what it is and how to deal with it', url: 'https://doi.org/10.1093/ije/dyh299' },
        { label: 'Healy & Goldstein (1978), Regression to the mean', url: 'https://doi.org/10.1080/03014467800002891' },
      ],
      example: {
        title: 'Jamal’s two parts (illustrative numbers)',
        steps: [
          { text: 'Suppose Jamal’s stable time is **18.4 seconds**. That’s what he’d average over many trials.' },
          { text: 'In September, the slip, the wind and the bad night added **1.2 seconds** of bad luck: 18.4 + 1.2 = 19.6 seconds.' },
          { text: 'Luck doesn’t remember. In October it could help or hurt, but on average it adds nothing, so his expected time is back near **18.4 seconds**.' },
          { text: 'Jamal would probably look about a second faster in October even if the drills did nothing at all. His September time was partly bad luck.' },
        ],
      },
      check: {
        prompt: 'Which of these would NOT make the slow group’s times fall back in October?',
        options: [
          { text: 'A stopwatch that always adds 0.3 s to every runner.', correct: true, feedback: 'Right. A consistent bias moves every time the same way on both trials, so it can’t make an extreme time drift back. Only the part that varies does that.' },
          { text: 'A gusty headwind that only blew during some of the September races.', misconception: 'Weather is part of the stable score', feedback: 'Tempting, because wind is a real physical cause. But it won’t blow the same way for the same runners in October, so it’s luck in this sense, and it produces regression.' },
          { text: 'A few runners sleeping badly the night before the September trial.', misconception: 'Only measurement mistakes count as luck', feedback: 'It sounds like a real effect on the runner, not a measuring error. But it varies from day to day, and any part of a score that won’t repeat causes regression.' },
          { text: 'A slip at the start of the race for a couple of the slowest pupils.', misconception: 'Mistakes reflect true ability', feedback: 'A slip can feel like proof the runner is slow. But a one-off slip is unlikely to happen again on the same day next month, so it’s exactly the kind of luck that falls away.' },
        ],
      },
      retry: {
        prompt: 'Imagine sprint times had no luck at all, so r = 1. What would the 10 slowest run in October if the drills did nothing?',
        options: [
          { text: 'Exactly their September average of 19.0 seconds.', correct: true, feedback: 'Yes. With no luck, a retest repeats exactly. Regression only happens because part of a score won’t repeat.' },
          { text: 'The class average of 16.0 seconds, since everyone returns to the mean.', misconception: 'Regression means returning all the way to average', feedback: 'Regression moves extremes partway back, by an amount set by the luck share. With no luck there is nothing to fall away, so there’s no movement at all.' },
          { text: 'A bit faster than 19.0 seconds, because extreme groups always regress.', misconception: 'Regression is a force that always acts', feedback: 'It is tempting to treat regression as a law that pulls on every extreme. It only happens when part of the score is luck; with r = 1 there is none.' },
          { text: 'Slower than 19.0 seconds, because slow runners tend to fall further behind.', misconception: 'Extremes drift further out', feedback: 'Nothing in the times pushes outward. With no luck the times simply repeat, and with some luck they move toward the average, not away from it.' },
        ],
      },
      trails: [
        {
          id: 'rtm-luck-gamblers-fallacy',
          q: 'Isn’t “luck evens out” just the gambler’s fallacy?',
          a: 'No, it’s close to the opposite. The **gambler’s fallacy** is the belief that past chance outcomes predict the next one, as if a run of bad luck makes good luck “due”. Regression assumes luck has no memory: Jamal’s October luck is expected to be merely average, not good. That alone brings his expected time back toward his stable 18.4 seconds.',
          sources: [{ label: 'APA Dictionary of Psychology, gambler’s fallacy', url: 'https://dictionary.apa.org/gamblers-fallacy' }],
        },
        {
          id: 'rtm-luck-measuring-luck',
          q: 'How do researchers find out how much of a score is luck?',
          a: 'They measure the same people twice and correlate the two sets of scores. Psychologists call this **retest reliability**: an estimate of how stable the thing being measured is over time. A value near 1 means scores barely move between occasions; a lower value means more of each score is the varying part, so more regression to expect.',
          sources: [{ label: 'APA Dictionary of Psychology, retest reliability', url: 'https://dictionary.apa.org/retest-reliability' }],
        },
      ],
    },
    {
      id: 'rtm-select',
      title: 'Picking the extremes guarantees a fall-back',
      takeaway: 'Pick a group because its scores were extreme and its next average will usually sit closer to the mean, in either tail, with no real change.',
      hook: 'Coach Okafor didn’t pick 10 random pupils. She picked the 10 with the highest September times. That choice decides a lot about who ended up in her group.',
      predict: {
        prompt: 'Quick guess (no score): among the 10 slowest, did more of them have bad luck or good luck in September?',
        options: ['Mostly bad luck', 'Mostly good luck', 'An even mix'],
        reveal: 'Mostly **bad** luck. A bad day pushes a time up into the slowest group; a good day pushes it out. So the group fills up with truly slow runners plus middling runners who had an unlucky day.',
      },
      explain: [
        'Picking on one extreme reading fills the group with people whose luck pushed them there. Their bad luck won’t repeat, so the group’s average drifts back toward the class average.',
        'The expected retest is the mean plus r times the distance from the mean. With a class average of 16.0, a group at 19.0 and r = 0.5, that’s 16.0 + 0.5 × 3.0 = **17.5** seconds: exactly the improvement the coach saw.',
        'It works in **both** tails. The more luck in the score, and the more extreme the group, the bigger the fall-back.',
      ],
      analogy: 'Ask a room to roll two dice and pick everyone who rolled 12. On a second roll their average drops to about 7. The dice didn’t get worse; you picked the lucky ones.',
      visual: { panel: 1, caption: 'On a second pass, the dots picked for being extreme drift back toward the central band, with no push from anything.' },
      sources: [
        { label: 'Barnett, van der Pols & Dobson (2005), Regression to the mean: what it is and how to deal with it', url: 'https://doi.org/10.1093/ije/dyh299' },
        { label: 'Galton (1886), Regression towards mediocrity in hereditary stature', url: 'https://doi.org/10.2307/2841583' },
      ],
      example: {
        title: 'The other tail: the 10 fastest (illustrative)',
        steps: [
          { text: 'The 10 fastest pupils averaged **13.6 seconds** in September, 2.4 seconds below the class average of 16.0. Many had a lucky day.' },
          { text: 'Keep r = 0.5. Expected October average = 16.0 + 0.5 × (13.6 − 16.0) = 16.0 − 1.2 = **14.8 seconds**.' },
          { text: 'A higher time means slower, so the fastest group is expected to look **1.2 seconds slower** in October, with no change in anyone’s ability.' },
          { text: '[[Galton|francis-galton]] saw the same in heights: tall parents tended to have shorter children, and short parents taller ones. Both extremes moved toward the middle.' },
        ],
      },
      activity: { id: 'retest' },
      check: {
        prompt: 'The coach gives the 10 fastest a month off training. Their average goes from 13.6 to 14.8 seconds. What is the best first explanation?',
        options: [
          { text: 'They were picked for being extreme, so a slower October was expected anyway.', correct: true, feedback: 'Right. A group chosen for fast times is full of runners who had a lucky day. With r = 0.5, 14.8 seconds is exactly what luck evening out predicts.' },
          { text: 'The month off made them lose fitness, which is why their times got worse.', misconception: 'Crediting the intervention', feedback: 'Rest might matter, but this comparison can’t show it. With r = 0.5 the expected October time was 14.8 seconds even with normal training.' },
          { text: 'Fast runners get complacent after being singled out, so they ease off in races.', misconception: 'A psychological story for a statistical pattern', feedback: 'That’s the kind of explanation people invent for regression. The same fall-back happens in coin tosses, where no one can get complacent.' },
          { text: 'Nothing worth explaining: fast runners and slow runners both regress, so it cancels.', misconception: 'Both tails cancel out', feedback: 'Both tails regress, but each group moves on its own. The fastest group really does look slower; it just isn’t evidence that the rest hurt them.' },
        ],
      },
      retry: {
        prompt: 'Which change would make the slow group’s speed-up from luck alone **bigger**?',
        options: [
          { text: 'Picking only the 3 slowest, on a gusty day.', correct: true, feedback: 'Yes. A more extreme group and more luck in the times both increase the fall-back, as the simulator showed.' },
          { text: 'Timing everyone with electronic gates instead of a hand-held stopwatch.', misconception: 'More precise timing increases regression', feedback: 'Better timing removes some of the varying part, which raises r and shrinks the fall-back. It’s the luck share that drives regression.' },
          { text: 'Picking a group of runners from the middle of the class instead.', misconception: 'Any group regresses equally', feedback: 'A group near the average has little distance to fall back. Regression is biggest for groups picked from the extremes.' },
          { text: 'Picking the group in October and checking their times again in November.', misconception: 'Regression depends on the month', feedback: 'The calendar doesn’t matter. Whenever a group is picked on one extreme reading, its next average tends to sit closer to the mean.' },
        ],
      },
      trails: [
        {
          id: 'rtm-select-name',
          q: 'Why is it called “regression”?',
          a: 'Francis Galton spotted it around 1875 in sweet-pea seeds: offspring of large seeds were smaller than their parents, and offspring of small seeds larger. He first called this “reversion”, then renamed it “regression”. His 1886 paper on human heights called it “regression towards mediocrity”, by which he meant towards the average.',
          sources: [{ label: 'MacTutor History of Mathematics, Francis Galton', url: 'https://mathshistory.st-andrews.ac.uk/Biographies/Galton/' }, { label: 'Galton (1886), Regression towards mediocrity in hereditary stature (transcription, University of York)', url: 'https://www.york.ac.uk/depts/maths/histstat/galton_reg.htm' }],
        },
        {
          id: 'rtm-select-backwards',
          q: 'Does it run backwards too: do exceptionally tall people have less exceptional parents?',
          a: 'Yes. In Galton’s data a child’s deviation from average height was on average two-thirds of the parents’. Yet he found the converse “very far from being its numerical opposite”: the most probable parents of an exceptional man deviate only *one-third* as much as he does. Whichever end you pick on the extreme value, the other end tends to be less extreme.',
          sources: [{ label: 'Galton (1886), Regression towards mediocrity in hereditary stature (transcription, University of York)', url: 'https://www.york.ac.uk/depts/maths/histstat/galton_reg.htm' }],
        },
        {
          id: 'rtm-select-why-not-average',
          q: 'If extremes always fall back, why doesn’t everyone end up average?',
          a: 'Galton asked the same question about heights. His answer was that two opposite processes balance: one pulls the next generation toward the middle, while another scatters it outward again. In the sprint the same holds: last month’s extreme runners drift back, but fresh good and bad days create new extremes, so the class’s spread stays about the same.',
          sources: [{ label: 'Galton (1886), Regression towards mediocrity in hereditary stature (transcription, University of York)', url: 'https://www.york.ac.uk/depts/maths/histstat/galton_reg.htm' }],
        },
      ],
    },
    {
      id: 'rtm-false-cause',
      title: 'The false-cause trap',
      takeaway: 'When you act right after an extreme reading, regression makes your action look effective, or harmful, whether or not it did anything.',
      hook: 'In the staff room, Coach Okafor announces: “Drills work. My slowest group got 1.5 seconds faster.” Decades ago, the psychologist Daniel Kahneman heard an argument just like it from a flight instructor.',
      explain: [
        'Kahneman told Israeli Air Force instructors that praise works better than punishment. A veteran objected: cadets he praised for a great manoeuvre usually did worse next time, and cadets he screamed at usually did better.',
        'Kahneman realised this was regression. People praise after good performances and criticise after bad ones, so regression makes praise look harmful and criticism look helpful. We are statistically punished for rewarding, he wrote, and rewarded for punishing.',
        'The coach is in the same trap. She acted right after the worst times, so any improvement gets credited to the drills. The drills might help, but this comparison can’t tell.',
      ],
      analogy: 'It’s like taking a remedy at the very peak of a headache and crediting it when the pain eases. Peaks don’t last, remedy or not.',
      sources: [
        { label: 'Kahneman (2002), Nobel Prize autobiography', url: 'https://www.nobelprize.org/prizes/economic-sciences/2002/kahneman/biographical/' },
        { label: 'Kahneman & Tversky (1973), On the psychology of prediction', url: 'https://doi.org/10.1037/h0034747' },
      ],
      example: {
        title: 'Kahneman’s coin-toss demonstration',
        steps: [
          { text: 'Kahneman had each instructor toss two coins at a target behind his back, with **no feedback** at all.' },
          { text: 'He measured how far each coin landed from the target. Those who did best on the first toss mostly did **worse** on the second.' },
          { text: 'Those who did worst on the first toss mostly did **better** on the second.' },
          { text: 'No praise, no shouting, and the same pattern. Change after an extreme is expected even when nothing is done, so it can’t on its own prove that something worked.' },
        ],
      },
      activity: { id: 'causes' },
      check: {
        prompt: 'An instructor praises a cadet’s best-ever landing, and the next landing is worse. What explains this best?',
        options: [
          { text: 'The best-ever landing was partly luck, so the next was likely to be closer to usual.', correct: true, feedback: 'Right. A landing picked for being exceptional is likely to be followed by a more ordinary one, whatever the instructor says.' },
          { text: 'The praise made the cadet overconfident and careless on the next attempt.', misconception: 'Crediting the intervention', feedback: 'That’s exactly the instructor’s mistake. In Kahneman’s coin-toss demonstration, the best first throws were followed by worse ones with no praise at all.' },
          { text: 'Praise always backfires with adults, so instructors should shout at cadets instead of praising them.', misconception: 'Punishment works better than praise', feedback: 'That’s the conclusion regression tricks people into. Because criticism follows bad performances, the next one tends to improve anyway, making shouting look effective.' },
          { text: 'The cadet was tired by the second landing, so it was bound to be worse.', misconception: 'Inventing a cause for every change', feedback: 'Tiredness could matter in a single case, but it doesn’t explain the pattern. Regression predicts the drop for any extreme performance, with no extra story needed.' },
        ],
      },
      retry: {
        prompt: 'What is wrong with the coach’s claim that “my slowest group got 1.5 seconds faster, so drills work”?',
        options: [
          { text: 'The group was picked for slow times, so it was expected to look faster anyway.', correct: true, feedback: 'Yes. With r = 0.5 the expected October average was 17.5 seconds with no drills at all. The improvement can’t separate drills from luck evening out.' },
          { text: 'Nothing is wrong. A 1.5-second improvement is far too large to be chance.', misconception: 'Big changes must be real', feedback: 'Size isn’t the test. The simulator showed a 1.5-second fall-back from luck alone with half the spread being luck and a group 3 seconds out.' },
          { text: 'It proves the drills don’t work, since the whole change was regression.', misconception: 'Regression means the intervention failed', feedback: 'Regression doesn’t show the drills are useless, only that this comparison can’t tell. Real change and regression can happen together.' },
          { text: 'She should have measured them on the same day as the September trial.', misconception: 'Same-day retest removes regression', feedback: 'A same-day retest still has its own luck, so the slow group would still drift back. The fix is a fair comparison group, not a different date.' },
        ],
      },
      trails: [
        {
          id: 'rtm-false-cause-nobel',
          q: 'What did Kahneman win his Nobel Prize for?',
          a: 'He shared the 2002 economics prize with Vernon Smith, cited “for having integrated insights from psychological research into economic science, especially concerning human judgment and decision-making under uncertainty”. Much of that work, including **prospect theory**, was done with Amos Tversky, who died in 1996. Kahneman, born in Tel Aviv in 1934, died in 2024.',
          sources: [{ label: 'Nobel Prize, Daniel Kahneman: facts', url: 'https://www.nobelprize.org/prizes/economic-sciences/2002/kahneman/facts/' }, { label: 'Kahneman (2002), Nobel Prize autobiography', url: 'https://www.nobelprize.org/prizes/economic-sciences/2002/kahneman/biographical/' }],
        },
        {
          id: 'rtm-false-cause-placebo',
          q: 'Is some of the placebo effect really just regression to the mean?',
          a: 'Often, at least in part. When people are followed up because a baseline reading was extreme, a placebo group can improve even if the pill does nothing. In 788 rheumatoid-arthritis patients given placebo in five trials, both pain and blood markers of inflammation fell; the authors noted this could largely reflect regression to the mean. That’s why trials compare drug with placebo, not with the starting point.',
          sources: [{ label: 'Vollert et al. (2020), Placebo response in rheumatoid arthritis trials, JAMA Network Open', url: 'https://doi.org/10.1001/jamanetworkopen.2020.13196' }, { label: 'Barnett, van der Pols & Dobson (2005), Regression to the mean: what it is and how to deal with it', url: 'https://doi.org/10.1093/ije/dyh299' }],
        },
      ],
    },
    {
      id: 'rtm-guards',
      title: 'Guards: comparison groups and repeated baselines',
      takeaway: 'Use a randomly chosen comparison group, select on several measurements, and never recruit on one extreme reading.',
      hook: 'Next September, Coach Okafor wants to know whether the drills really work. How should she set up the test so that luck evening out can’t fool her again?',
      explain: [
        'Use a **comparison** group chosen at random. Take the 20 slowest and randomly give drills to half. Both halves regress equally, so the no-drills half shows how much is luck, and the difference between halves estimates the drills.',
        'Select on **several** [[baseline]] runs, not one. The second run cuts the effect most; extra runs help less and less, and the effect rarely vanishes completely.',
        'Avoid recruiting on a single extreme reading. Assume regression has happened unless the data show otherwise.',
      ],
      analogy: 'Like testing a new fertiliser by treating only half of a row of seedlings. Both halves get the same sun and rain; only the difference between them belongs to the fertiliser.',
      sources: [{ label: 'Barnett, van der Pols & Dobson (2005), Regression to the mean: what it is and how to deal with it', url: 'https://doi.org/10.1093/ije/dyh299' }],
      example: {
        title: 'A fair test of the drills (illustrative numbers)',
        steps: [
          { text: 'The coach times the year group twice in September and picks the 20 runners with the slowest **average** of the two runs.' },
          { text: 'A coin toss puts 10 of them in the drills group and 10 in a no-drills group. Both groups are picked the same way, so both regress the same amount.' },
          { text: 'Suppose that in October the no-drills group is **1.4 seconds** faster and the drills group is **1.9 seconds** faster.' },
          { text: 'The no-drills group’s 1.4 seconds is luck evening out plus anything else that changed. The drills’ own effect is the difference: about **0.5 seconds**.' },
        ],
      },
      check: {
        prompt: 'In the fair test, the no-drills group also got 1.4 seconds faster. What does that tell the coach?',
        options: [
          { text: 'How much of the change happens without drills: regression plus anything else.', correct: true, feedback: 'Right. Because both groups were picked the same way, the no-drills group’s change estimates what would have happened anyway. The drills get credit only for the extra.' },
          { text: 'That the test was ruined, because the no-drills group shouldn’t have changed at all.', misconception: 'A control group should stay flat', feedback: 'A comparison group picked on slow times is expected to improve; that’s regression at work. Its change is the yardstick, not a flaw.' },
          { text: 'That the drills are worth 1.9 seconds, since that was the drills group’s improvement.', misconception: 'Ignoring the comparison', feedback: 'That repeats the original mistake. 1.4 of those seconds happened without drills too, so only the 0.5-second difference belongs to the drills.' },
          { text: 'That drills somehow help runners who never did them.', misconception: 'Change in the comparison group is a spill-over effect', feedback: 'Spill-over is possible in principle, but no explanation is needed here. Slow-picked runners regress whatever they do, so the no-drills group improving is expected.' },
        ],
      },
      retry: {
        prompt: 'The coach can’t form a comparison group this year. Which step still reduces regression most?',
        options: [
          { text: 'Pick the group on the average of two or more trial runs.', correct: true, feedback: 'Yes. Averaging runs gets closer to each runner’s stable time, so less bad luck gets someone into the group. The second run helps most.' },
          { text: 'Pick only the very slowest few runners, so the group is clearly in need of help.', misconception: 'More extreme selection is safer', feedback: 'That makes it worse. The more extreme the group picked on one reading, the bigger the fall-back that will look like improvement.' },
          { text: 'Time the October trial more carefully than the September one.', misconception: 'Careful follow-up fixes selection', feedback: 'Regression comes from picking on a lucky or unlucky first reading. Careful timing in October doesn’t change who was picked in September.' },
          { text: 'Run the drills for longer, so any improvement is big enough to trust.', misconception: 'Big changes must be real', feedback: 'A longer programme doesn’t separate drills from luck. The luck-driven fall-back is still there, hidden inside whatever change she sees.' },
        ],
      },
      trails: [
        {
          id: 'rtm-guards-speed-cameras',
          q: 'Do speed cameras really cut crashes, or is that regression too?',
          a: 'Partly regression, but not only. Speed enforcement often goes on roads with many crashes, which tend to have fewer later even if nothing is done, so studies without a statistical correction overestimate the effect. Studies that controlled for regression still found falls: 25% in injury crashes near a sample of 62 cameras, and 12% in injury collisions for 77 London cameras.',
          sources: [{ label: 'European Commission, Road safety: regression to the mean (speed enforcement)', url: 'https://road-safety.transport.ec.europa.eu/eu-road-safety-policy/priorities/safe-road-use/safe-speed/archive/regression-mean_en' }],
        },
        {
          id: 'rtm-guards-blood-pressure',
          q: 'Do doctors diagnose high blood pressure from one high reading?',
          a: 'Not under guidance from NICE, the UK health body. If a clinic reading is 140/90 mmHg or higher, a second is taken, and the lower of the last two is recorded. If it’s between 140/90 and 180/120, NICE says to offer ambulatory monitoring, averaging at least 14 daytime readings, or home monitoring, to confirm the diagnosis.',
          sources: [{ label: 'NICE guideline NG136, Hypertension in adults: recommendations', url: 'https://www.nice.org.uk/guidance/ng136/chapter/Recommendations' }],
        },
      ],
    },
  ],
  transfer: {
    intro: 'A new situation, with no sprinters. A town puts speed bumps at the 5 junctions that had the most crashes last year. This year those junctions have far fewer crashes. All the numbers here are made up for illustration.',
    check: {
      prompt: 'The council says the speed bumps clearly worked. What should you ask first?',
      options: [
        { text: 'Were the junctions chosen because last year was unusually bad?', correct: true, feedback: 'Yes. Picking the worst junctions on one year’s count is selecting on an extreme. A very bad year tends to be followed by a better one, bumps or no bumps.' },
        { text: 'How large was the fall? A big drop like this can’t be chance.', misconception: 'Big changes must be real', feedback: 'Size alone doesn’t rule regression out. The more extreme the starting year, the bigger the expected fall from luck alone.' },
        { text: 'Did crashes also fall at the town’s safest junctions this year?', misconception: 'Comparing with the opposite tail', feedback: 'The safest junctions were picked from the other extreme, so they would tend to look worse next year. A fair comparison needs junctions picked the same way.' },
        { text: 'Whether speed bumps are popular with residents.', misconception: 'Popularity is evidence', feedback: 'Popularity says nothing about whether crashes fell because of the bumps. The question is whether the junctions would have improved anyway.' },
      ],
    },
    retry: {
      prompt: 'Which design would best show whether the speed bumps reduce crashes?',
      options: [
        { text: 'Take 10 high-crash junctions, pick 5 at random for bumps, and compare.', correct: true, feedback: 'Right. Both sets were picked the same way, so both regress equally. The difference between them estimates the bumps’ effect.' },
        { text: 'Put bumps at this year’s single worst junction and see if it improves.', misconception: 'Recruiting on one extreme reading', feedback: 'That is the original mistake again, only more extreme. A junction picked for one terrible year is likely to improve anyway.' },
        { text: 'Compare the bump junctions with how they did two years ago instead of last year.', misconception: 'A different baseline year removes regression', feedback: 'A different year can help as a check, but without a comparison group you still can’t separate the bumps from luck and everything else that changed.' },
        { text: 'Ask drivers at the bump junctions whether they now feel safer.', misconception: 'Self-reports measure the outcome', feedback: 'Drivers feeling safer is a different outcome from crashes falling. It also can’t tell how many crashes would have happened without the bumps.' },
      ],
    },
  },
  recap: 'When a score is part stable and part luck, a group picked for an extreme result tends to fall back toward the average, so judge any fix against a randomly chosen comparison group, not against the extreme it started from.',
};

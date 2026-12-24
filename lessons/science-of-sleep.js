// Lesson: science-of-sleep. Schema: lesson-data.js. Registers into window.lessonData (initialised there).
window.lessonData['science-of-sleep'] = {
  title: 'Sleep, through one exam week',
  minutes: 10,
  scenario: {
    name: 'Maya’s exam week',
    setup: 'Maya, 20, has a Spanish vocabulary exam on Friday morning. This week she’s juggling late study sessions, a new sleep-tracking watch and a lot of advice from friends. Maya, her watch readings and her timings are made up. The research you’ll meet along the way is not.',
  },
  interactives: {
    thursday: {
      type: 'stepper',
      prompt: 'Thursday, 9 pm. Maya has just learnt 40 new words for tomorrow’s exam. **Choose her night**, see where it leads, then start again and try a different night.',
      start: 'thu',
      minEndings: 2,
      predict: {
        prompt: 'Before you choose: which night do you expect the research to favour for remembering the words?',
        options: ['Sleeping at her usual time', 'Cramming until 3 am', 'It makes no difference'],
      },
      nodes: {
        thu: {
          text: 'Thursday, 9 pm. Forty new words, [[encoded|encoding]] this evening. What does Maya do with her night?',
          choices: [
            { label: 'Sleep at her usual time (11 pm to 7 am)', to: 'usual' },
            { label: 'Cram until 3 am, alarm at 7 am', to: 'cram' },
            { label: 'Sleep 3 am to 11 am (her exam moved to noon)', to: 'late' },
          ],
        },
        usual: {
          text: 'A normal night. She cycles through sleep stages several times, and sleep-related brain activity **may** help stabilise and reorganise the words she learnt.',
          choices: [{ label: 'Friday: the exam', to: 'endUsual' }],
        },
        cram: {
          text: 'She re-reads until 3 am, then gets about four hours before the alarm. That’s a **restricted** night, the kind sleep experiments compare against a normal one.',
          choices: [{ label: 'Friday: the exam', to: 'endCram' }],
        },
        late: {
          text: 'Eight hours, the same total as usual, but shifted late into her biological night. Her body clock, not just her sleep pressure, shapes how that sleep goes.',
          choices: [{ label: 'Friday: the exam', to: 'endLate' }],
        },
        endUsual: { text: 'Recall **may** come more easily than after a short night. Not guaranteed: how well she practised, what she already knew and individual differences all still matter.' },
        endCram: { text: 'Across many studies, restricted sleep went with a **small average** impairment in forming memories. That’s a group average. It can’t predict exactly how Maya will do.' },
        endLate: { text: 'Same hours, different timing. A late biological night can feel very different from the same hours earlier. How much it changes her recall, this evidence doesn’t pin down.' },
      },
      observe: 'No ending was a certainty. Sleep shifts the **odds** for learning on average, but it isn’t a guarantee for one person, and both the amount and the timing of sleep are part of the picture.',
      note: 'A simplified decision tree. Maya, her hours and her words are illustrative; the endings say only what the research summary supports.',
    },
    claims: {
      type: 'sorter',
      prompt: 'Friday afternoon, friends pile on with sleep “facts”. **Sort each claim**: does it fit the evidence as stated, or go beyond it?',
      buckets: [
        { id: 'fits', label: 'Fits the evidence' },
        { id: 'beyond', label: 'Goes beyond it' },
      ],
      items: [
        { id: 'memory', text: 'Sleep supports memory formation, though how much depends on what’s learnt and how sleep is measured.', bucket: 'fits', why: 'That’s the well-supported claim, caveats included.' },
        { id: 'disorder', text: 'Maya’s watch showed little deep sleep, so she has a sleep disorder.', bucket: 'beyond', why: 'A wearable infers stages from movement and other signals. Its stage chart is not a clinical diagnosis.' },
        { id: 'mood', text: 'On average, sleep loss goes with more negative mood and less positive mood.', bucket: 'fits', why: 'A meta-analysis of 64 studies found this on average, with effects varying by outcome and population.' },
        { id: 'onenight', text: 'One bad night before an exam can give you a mental-health disorder.', bucket: 'beyond', why: 'The mood findings are average shifts. They don’t mean one bad night causes a disorder.' },
        { id: 'still', text: 'A wrist tracker can mistake lying still awake for sleep.', bucket: 'fits', why: 'Motion-based methods can do exactly that, which is why their estimates suit broad patterns better than fine detail.' },
        { id: 'rem', text: 'REM is the one stage that does all your learning.', bucket: 'beyond', why: 'Stages are measurable patterns, not separate jobs with settled boundaries. No single stage explains every benefit.' },
        { id: 'illness', text: 'Short sleep on its own causes chronic illness.', bucket: 'beyond', why: 'Sleep is linked with heart, metabolic and immune health in populations, but those links don’t show sleep alone causes illness.' },
        { id: 'shifted', text: 'Eight hours shifted much later into the night can feel very different from eight hours at the usual time.', bucket: 'fits', why: 'Sleep pressure and the body clock interact, so timing matters as well as the total.' },
      ],
      observe: 'The claims that fit are about **averages** and come with caveats. The ones that go too far turn a group pattern, a device estimate or one stage into a verdict about one person.',
    },
  },
  glossary: {
    'sleep-pressure': { term: 'Sleep pressure', def: 'The body’s need for sleep, which grows the longer you stay awake. It is linked to adenosine, a compound whose level keeps rising in the brain while you are awake.', source: { label: 'NHLBI: Your sleep/wake cycle', url: 'https://www.nhlbi.nih.gov/health/sleep/sleep-wake-cycle' } },
    'circadian-clock': { term: 'Circadian clock', def: 'The body’s internal timekeeper, running on a roughly 24-hour cycle. Its master clock is a group of nerve cells in the brain called the suprachiasmatic nucleus, and light and dark influence it most.', source: { label: 'NIGMS: Circadian rhythms fact sheet', url: 'https://www.nigms.nih.gov/education/fact-sheets/Pages/circadian-rhythms' } },
    'slow-wave-sleep': { term: 'Slow-wave sleep', def: 'The deepest stage of non-REM sleep, also called stage 3 or N3. It is named after a pattern seen in brain-activity measurements, and people usually spend more time in it early in the night.', source: { label: 'NHLBI: Sleep phases and stages', url: 'https://www.nhlbi.nih.gov/health/sleep/stages-of-sleep' } },
    encoding: { term: 'Encoding', def: 'The input of information into the memory system. Once something has been encoded, it still has to be stored, and later retrieved when it is needed.', source: { label: 'OpenStax Psychology 2e, 8.1 How memory functions', url: 'https://openstax.org/books/psychology-2e/pages/8-1-how-memory-functions' } },
    'meta-analysis': { term: 'Meta-analysis', def: 'The statistical combination of results from two or more separate studies of the same question. Most methods take a weighted average, so studies given more weight influence the combined result more.', source: { label: 'Cochrane Handbook, Chapter 10: Analysing data and undertaking meta-analyses', url: 'https://www.cochrane.org/handbook/current/chapter-10' } },
    polysomnography: { term: 'Polysomnography', def: 'A sleep study that records body functions as you sleep, including brain waves, muscle movements, heart rate and breathing. It helps diagnose sleep disorders such as obstructive sleep apnea.', source: { label: 'MedlinePlus: Polysomnography', url: 'https://medlineplus.gov/ency/article/003932.htm' } },
  },
  concepts: [
    {
      id: 'sl-two-clocks',
      title: 'Two things time your sleep',
      takeaway: 'Sleep pressure builds the longer you’re awake and eases during sleep; a roughly 24-hour body clock, set partly by light and dark, separately shapes alertness.',
      hook: 'Wednesday. Maya has been up since 7 am. At 3 pm in the library her eyes keep closing. Yet at 11 pm, after an even longer day, she feels wide awake. How can more time awake leave her *less* sleepy?',
      predict: {
        prompt: 'Quick guess (no score): what’s going on at 11 pm?',
        options: ['Her need for sleep somehow reset in the evening', 'A second timing system is promoting alertness, even as her sleep need keeps building', 'She’s imagining it; sleepiness only depends on hours awake'],
        reveal: 'It’s the second. Sleepiness has **two** influences. Her need for sleep kept building all day, but her body clock can promote alertness at certain times, and people differ in when that happens.',
      },
      explain: [
        '**[[Sleep pressure|sleep-pressure]]** builds the longer you are awake and eases while you sleep. By 11 pm, Maya’s is much higher than it was at 3 pm.',
        'The **[[circadian clock]]** helps line up alertness and sleepiness with the roughly 24-hour day. Light and darkness help set it, and people naturally differ in their preferred timing.',
        'The two interact. That’s why Maya can feel alert late at night while pressure keeps building, and why the same hours of sleep can feel very different if they’re shifted later.',
      ],
      analogy: 'Picture a bucket that fills while you’re awake and empties while you sleep, plus a tide that rises and falls on its own daily schedule. How sleepy you feel depends on both. (A simplification: real timing is more complex.)',
      visual: { panel: 0, caption: 'Two timing systems interact: the body clock and sleep pressure both shape sleepiness. A conceptual drawing.' },
      sources: [{ label: 'NHLBI: Your sleep/wake cycle', url: 'https://www.nhlbi.nih.gov/health/sleep/sleep-wake-cycle' }],
      example: {
        title: 'Maya’s Wednesday, through both systems',
        steps: [
          { text: '**7 am.** She wakes after a full night. Sleep pressure is low, because sleep eased it. Morning light helps set her clock.' },
          { text: '**3 pm.** Eight hours awake, so pressure has been building. She feels a slump in the library.' },
          { text: '**11 pm.** Pressure is higher still, yet she feels alert. Her body clock may be promoting wakefulness at this hour, so the two influences pull in different directions.' },
          { text: '**After midnight.** Once she sleeps, pressure eases again. Tomorrow both systems start their next cycle.' },
        ],
      },
      check: {
        prompt: 'Which description of the two influences on Maya’s sleep is right?',
        options: [
          { text: 'Pressure builds while she’s awake and eases in sleep; a separate body clock times alertness.', correct: true, feedback: 'Right. Two interacting influences: one tracks how long she’s been awake, the other tracks time of day. Neither alone explains how she feels.' },
          { text: 'There’s one system: the longer she’s awake, the sleepier she gets, and nothing else matters.', misconception: 'Sleepiness = hours awake only', feedback: 'Tempting, since sleep pressure really does build with time awake. But it can’t explain feeling alert at 11 pm after a long day. The body clock is the second influence.' },
          { text: 'The body clock decides everything, so how long she’s been awake makes no real difference to it.', misconception: 'Timing is all clock', feedback: 'The clock matters, but sleep pressure is real too: it builds the longer she’s awake and eases during sleep. The two interact.' },
          { text: 'Both are set mainly by willpower, so she can choose when to feel sleepy.', misconception: 'Sleepiness is a choice', feedback: 'Neither is under simple conscious control. Pressure tracks time awake, and the clock is shaped by light, darkness and individual differences.' },
        ],
      },
      retry: {
        prompt: 'Maya’s roommate often stays up until 2 am and still feels alert, even though she has been awake since morning. Which process might explain that?',
        options: [
          { text: 'Her body clock may be keeping her alert even as sleep pressure builds.', correct: true, feedback: 'Yes. People differ in preferred timing, and the clock can push alertness up even while pressure accumulates.' },
          { text: 'Her sleep pressure can’t be building yet, because she still feels fine and alert.', misconception: 'Feeling alert = no sleep pressure', feedback: 'Feeling alert doesn’t mean pressure has stopped building. It builds with time awake; the clock can simply mask it for a while.' },
          { text: 'She must simply need less sleep than other people do, so there’s nothing to explain.', misconception: 'Late alertness = less sleep needed', feedback: 'Alertness at 2 am says something about her timing, not her total need. People differ in when they feel alert.' },
          { text: 'It’s purely a habit she’s learnt, and biology plays no part in it.', misconception: 'Timing is only habit', feedback: 'Habits and light exposure matter, but the clock is a biological rhythm, and sleep pressure is biological too.' },
        ],
      },
      trails: [
        {
          id: 'sl-two-clocks-caffeine',
          q: 'Why does coffee make me feel less sleepy?',
          a: 'The need for sleep is linked to **adenosine**, a compound whose level keeps rising in the brain while you’re awake. Those rising levels signal a shift toward sleep. Caffeine and some other drugs interrupt that signal by blocking adenosine.',
          sources: [{ label: 'NHLBI: Your sleep/wake cycle', url: 'https://www.nhlbi.nih.gov/health/sleep/sleep-wake-cycle' }],
        },
        {
          id: 'sl-two-clocks-evening-light',
          q: 'Does bright light late in the evening affect sleep?',
          a: 'It can. In the evening the brain releases **melatonin**, a hormone thought to promote sleep; its level rises through the evening and peaks in the early morning. Exposure to bright artificial light late in the evening can stop the brain releasing it. Morning light, by contrast, prompts the release of cortisol, which helps prepare the body to wake up.',
          sources: [{ label: 'NHLBI: Your sleep/wake cycle', url: 'https://www.nhlbi.nih.gov/health/sleep/sleep-wake-cycle' }],
        },
        {
          id: 'sl-two-clocks-per-gene',
          q: 'How does a single cell keep time?',
          a: 'Through a feedback loop, first worked out in fruit flies. A protein called **PER** is broken down during the day; at night another protein, TIM, protects it, and the pair enter the cell’s nucleus and switch off further PER production. At daybreak they break down and the cycle repeats. Jeffrey Hall, Michael Rosbash and Michael Young won the 2017 Nobel Prize for this work.',
          sources: [{ label: 'NIGMS: Circadian rhythms fact sheet', url: 'https://www.nigms.nih.gov/education/fact-sheets/Pages/circadian-rhythms' }],
        },
      ],
    },
    {
      id: 'sl-cycles',
      title: 'Sleep is not one state',
      takeaway: 'A night cycles through NREM and REM roughly every 80–100 minutes. Deep slow-wave sleep is more common early, REM periods lengthen toward morning.',
      hook: 'Thursday morning Maya opens her watch app. Instead of a flat line, last night looks like a jagged staircase, dropping down and climbing back up again and again.',
      predict: {
        prompt: 'Quick guess (no score): what pattern does a typical night of sleep follow?',
        options: ['One long, steady deep sleep from start to finish', 'Repeating cycles through lighter, deeper and REM sleep', 'Mostly dreaming (REM) all night'],
        reveal: 'Repeating cycles. Sleep alternates between non-REM and REM roughly every 80 to 100 minutes, often four to six times a night. The staircase is the shape of that cycling, though a watch only estimates it.',
      },
      explain: [
        'Sleep is an **active, repeating** state, not switching off. It alternates between **non-REM** and **REM** (rapid-eye-movement) sleep, cycling roughly every 80 to 100 minutes, often four to six times a night.',
        'Non-REM runs from lighter sleep into **N3**, or [[slow-wave sleep]]. N3 tends to be more common earlier in the night, while REM periods lengthen toward morning. Brain activity, eye movements and muscle tone differ across stages.',
        'These are measurable patterns, **not separate jobs** with settled boundaries. No one stage explains every benefit of sleep.',
      ],
      analogy: 'Think of a night as a playlist on repeat that slowly changes its mix: early rounds lean on deep tracks, later rounds give REM more airtime. (The analogy has limits: stages aren’t neat songs with fixed purposes.)',
      visual: { panel: 1, caption: 'Sleep changes through the night: stages cycle rather than forming one uniform state. A conceptual drawing, not a sleep recording.' },
      sources: [{ label: 'NHLBI: Sleep phases and stages', url: 'https://www.nhlbi.nih.gov/health/sleep/stages-of-sleep' }],
      example: {
        title: 'Reading Maya’s night (illustrative)',
        steps: [
          { text: '**Early cycles.** She moves from light sleep down into N3, slow-wave sleep. That deep stage tends to be more common now.' },
          { text: '**Each cycle.** About 80 to 100 minutes later she has cycled up again, through a REM period, and starts the next round.' },
          { text: '**Toward morning.** REM periods get longer. Over a full night she may go through four to six cycles.' },
          { text: 'So a night cut short at the end loses the later cycles, where REM periods tend to be longer. Shortening sleep doesn’t trim every stage equally.' },
        ],
      },
      check: {
        prompt: 'Why is “sleep is when the brain switches off” a misleading description?',
        options: [
          { text: 'It’s an active state that cycles through stages with different brain and body activity.', correct: true, feedback: 'Right. Through the night, brain activity, eye movements and muscle tone change from stage to stage, in repeating cycles.' },
          { text: 'Only REM is active; the rest of the night the brain really is off.', misconception: 'Non-REM = brain off', feedback: 'Non-REM isn’t “off” either. It has its own patterns, including deep slow-wave sleep. Every stage involves measurable brain activity.' },
          { text: 'Each stage does one fixed job, like a memory stage and a body-repair stage.', misconception: 'One stage, one job', feedback: 'It’s tempting to tidy stages into jobs, but they’re measurable patterns without settled boundaries. Functions overlap and interact.' },
          { text: 'Sleep is really one uniform state; the ups and downs on trackers are just noise.', misconception: 'Sleep is uniform', feedback: 'Lab measurements combining brain, eye and muscle signals show real cycling between stages. Trackers estimate it imperfectly, but the cycles themselves are real.' },
        ],
      },
      retry: {
        prompt: 'A friend says: “Deep sleep is the only stage that matters, so I just need to maximise it.” What’s the best response?',
        options: [
          { text: 'Too simple: sleep’s benefits involve several stages and interacting processes.', correct: true, feedback: 'Yes. Deep sleep is one measurable pattern among several, and science hasn’t identified a single stage or purpose that explains everything.' },
          { text: 'Right. Deep sleep is where all of sleep’s real benefits happen.', misconception: 'One magic stage', feedback: 'No stage has been shown to deliver every benefit. Sleep is better seen as overlapping processes whose importance varies with age, health and task.' },
          { text: 'Wrong. REM, not deep sleep, is the only stage that really matters.', misconception: 'Swapping one magic stage for another', feedback: 'That replaces one oversimplification with another. The evidence points to cycling stages and interacting processes, not a single winner.' },
          { text: 'Wrong. Sleep stages are an invention of tracker companies.', misconception: 'Stages are marketing', feedback: 'Stages are scored in labs from brain, eye and muscle signals. Trackers estimate them imperfectly, but the stages themselves aren’t invented.' },
        ],
      },
      trails: [
        {
          id: 'sl-cycles-acting-out-dreams',
          q: 'Why don’t we act out our dreams?',
          a: 'During REM sleep most muscles are normally **temporarily paralysed**, a state called muscle atonia, so you can dream safely. In *REM sleep behaviour disorder* that paralysis fails, and people may shout, punch or kick as they act out dreams. Diagnosis involves an in-lab video sleep study, and the disorder is strongly associated with later Parkinson’s disease and related conditions.',
          sources: [{ label: 'Cleveland Clinic: REM sleep behavior disorder', url: 'https://my.clevelandclinic.org/health/diseases/24465-rem-sleep-behavior-disorder-rbd' }],
        },
        {
          id: 'sl-cycles-age',
          q: 'Does the mix of sleep stages change as we age?',
          a: 'Yes. Newborns spend more of their sleep in REM. Slow-wave sleep keeps decreasing through adulthood, and some older people may have none at all.',
          sources: [{ label: 'NHLBI: Sleep phases and stages', url: 'https://www.nhlbi.nih.gov/health/sleep/stages-of-sleep' }],
        },
        {
          id: 'sl-cycles-discovery',
          q: 'Who discovered REM sleep?',
          a: 'Eugene Aserinsky and Nathaniel Kleitman, in a short 1953 paper in *Science*. They reported “regularly occurring periods of eye motility” during sleep: the rapid eye movements that gave REM its name.',
          sources: [{ label: 'Aserinsky & Kleitman (1953), Science', url: 'https://doi.org/10.1126/science.118.3062.273' }],
        },
      ],
    },
    {
      id: 'sl-memory',
      title: 'Sleep and learning: odds, not guarantees',
      takeaway: 'Sleep supports memory formation and consolidation on average, but the benefit varies with what’s learnt and with the person; it isn’t a guarantee.',
      hook: 'Thursday evening Maya has learnt 40 new words. Her friend texts: “Pull an all-nighter, more time with the words.” Her mum says: “Sleep on it.” Try her options yourself.',
      activity: { id: 'thursday', placement: 'before-explain' },
      explain: [
        'One of sleep’s well-supported functions is **memory processing**. While awake Maya encodes the words; overnight, sleep-related brain activity may help stabilise and reorganise them.',
        'The effect is real but **modest and variable**. A [[meta-analysis]] pooling 39 reports and 1,234 participants found a **small average** impairment in memory formation after restricted sleep.',
        'That’s a group-level effect, not a prediction for every learner. Practice, prior knowledge and individual differences still matter, and the size of the benefit depends on what’s learnt and how sleep is measured.',
      ],
      sources: [{ label: 'Crowley et al., meta-analysis on sleep and memory formation', url: 'https://doi.org/10.1016/j.neubiorev.2024.105929' }],
      example: {
        title: 'What the research says about Maya’s choice',
        steps: [
          { text: '**Thursday evening:** Maya encodes the words while awake. That part happens either way.' },
          { text: '**A normal night:** sleep-related brain activity may help stabilise and reorganise those memory traces.' },
          { text: '**A restricted night:** across 39 reports, memory formation was slightly worse on average after restricted sleep.' },
          { text: '**So:** sleeping tilts the odds in her favour on average, but it can’t guarantee she remembers every word, and cramming doesn’t doom her either.' },
        ],
      },
      check: {
        prompt: 'Maya slept a full night but still blanked on three words in the exam. What does that tell us?',
        options: [
          { text: 'Not much: sleep helps memory on average but guarantees nothing word by word.', correct: true, feedback: 'Right. The evidence describes an average benefit. One person forgetting some words is entirely consistent with it.' },
          { text: 'That sleep doesn’t really help memory after all, at least not for her.', misconception: 'One case disproves a group finding', feedback: 'One person’s result can’t overturn an average across many studies. The finding was never that sleep makes every memory stick.' },
          { text: 'That she can’t have had enough deep sleep on Thursday night.', misconception: 'Blaming a single stage', feedback: 'Nothing here points to one stage. Practice, prior knowledge, the material and individual differences all matter too.' },
          { text: 'That she’d have done better cramming all night with the words instead.', misconception: 'More hours with material beats sleep', feedback: 'On average, restricted sleep went with slightly worse memory formation. A blank on three words doesn’t reverse that.' },
        ],
      },
      retry: {
        prompt: 'A meta-analysis of 39 reports found a small average impairment in memory formation after restricted sleep. What’s the best way to read “small average”?',
        options: [
          { text: 'A slight average harm across groups; it can’t say how much for one learner.', correct: true, feedback: 'Exactly. It’s a real group-level effect. Individual results vary with the material, practice and the person.' },
          { text: 'Everyone who sleeps less will forget a little more than they otherwise would.', misconception: 'An average applies to everyone', feedback: 'An average hides variation. Some people may be affected more, some less. It describes the group, not each person.' },
          { text: 'The effect is small, so sleep doesn’t really matter much for learning.', misconception: 'Small = negligible', feedback: 'Small doesn’t mean zero. Memory processing is one of sleep’s well-supported functions; the size simply depends on what’s learnt and how sleep is measured.' },
          { text: 'It proves sleep is the main factor deciding how well people do in exams.', misconception: 'Sleep is the whole story', feedback: 'The study shows sleep matters on average, not that it outweighs practice, prior knowledge or other factors.' },
        ],
      },
      trails: [
        {
          id: 'sl-memory-replay',
          q: 'Is there evidence the brain replays the day while we sleep?',
          a: 'In rats, yes. In 1994 Matthew Wilson and Bruce McNaughton recorded groups of hippocampal **place cells** while rats did a spatial task and during the slow-wave sleep afterwards. Cells that fired together during the task fired together more often in later sleep, suggesting waking experience is re-expressed in sleep. That’s rats and spatial memory, though, not Maya’s vocabulary.',
          sources: [{ label: 'Wilson & McNaughton (1994), Science', url: 'https://doi.org/10.1126/science.8036517' }],
        },
        {
          id: 'sl-memory-which-stage',
          q: 'Which matters more for memory: deep sleep or REM?',
          a: 'Possibly both, working together. The meta-analysis behind this concept found its results best explained by the *sequential hypothesis*, in which slow-wave sleep and REM play complementary roles. It also found that restricting sleep to 3–6.5 hours was not significantly different in effect from full sleep deprivation.',
          sources: [{ label: 'Crowley et al. (2024), sleep restriction and memory formation', url: 'https://doi.org/10.1016/j.neubiorev.2024.105929' }],
        },
      ],
    },
    {
      id: 'sl-evidence',
      title: 'What a watch, or a headline, can tell you',
      takeaway: 'Group findings describe averages, not one person; a wearable’s stage chart is an estimate, not a diagnosis.',
      hook: 'Friday, after the exam. Maya’s watch says: “Sleep score 54. Low deep sleep.” A headline on her phone reads: “Bad sleep wrecks your mood.” Should she be worried?',
      activity: { id: 'claims' },
      explain: [
        '**Measurement first.** Lab [[polysomnography]] combines brain, eye and muscle signals to score stages. Wearables infer sleep from movement and other sensors. Devices vary, and motion-based methods can mistake lying still awake for sleep.',
        '**Group, not individual.** A meta-analysis of 64 studies found sleep loss went with more negative and less positive mood **on average**. That doesn’t mean one bad night causes a mental-health disorder.',
        'Population links between sleep and health describe **groups**, not a diagnosis or forecast for one person, and they don’t show sleep alone causes illness.',
      ],
      visual: { panel: 2, caption: 'Evidence is population-level: a wearable’s estimate is not an individual diagnosis. A conceptual drawing.' },
      sources: [
        { label: 'de Zambotti et al., wearable sleep technology', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6579636/' },
        { label: 'Tomaso et al., sleep loss and mood meta-analysis', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8193556/' },
        { label: 'CDC: About sleep', url: 'https://www.cdc.gov/sleep/about/index.html' },
      ],
      example: {
        title: 'Run Maya’s Friday through three questions',
        steps: [
          { text: '**What measured it?** A wrist device estimating stages from movement and sensors. Useful for broad patterns, not a clinical reading.' },
          { text: '**Group or individual?** The mood finding is an average across studies. It says sleep loss tends to shift mood, not what Maya will feel.' },
          { text: '**What would actually inform a worry?** Symptoms, context and professional assessment are different kinds of evidence from a watch score.' },
          { text: 'Verdict: one short night and a low score are worth noticing, not a diagnosis.' },
        ],
      },
      check: {
        prompt: 'Maya’s watch reports “low deep sleep” for Thursday. What’s the most accurate way to read that?',
        options: [
          { text: 'A rough estimate from movement and sensors, not a diagnosis.', correct: true, feedback: 'Right. Wearables infer sleep indirectly, devices vary, and a stage chart is not a diagnosis. Symptoms and professional assessment are different evidence.' },
          { text: 'A precise measurement of her sleep stages, as good as a sleep lab.', misconception: 'Wearable = lab measurement', feedback: 'Labs combine brain, eye and muscle signals. A wrist device infers stages from movement and other sensors, and can mistake quiet wakefulness for sleep.' },
          { text: 'Evidence she has a sleep disorder and needs treatment.', misconception: 'A tracker can diagnose', feedback: 'A wearable’s stage chart is not a clinical diagnosis. Diagnosis draws on symptoms, context and professional assessment.' },
          { text: 'Meaningless. Wearables can’t tell you anything useful about your sleep at all.', misconception: 'Imperfect = worthless', feedback: 'That over-corrects. These estimates can be useful for broad patterns. They just can’t carry a diagnosis or fine stage detail.' },
        ],
      },
      retry: {
        prompt: 'Research finds sleep loss goes with worse mood on average. Maya’s friend concludes: “One bad night will give you depression.” What’s wrong with that?',
        options: [
          { text: 'It’s an average mood shift across studies, not proof one night causes a disorder.', correct: true, feedback: 'Yes. Average mood changes after sleep loss are real, but they’re a group pattern, not proof that one night causes a disorder.' },
          { text: 'Nothing. If it’s true on average, it’s true for each night and each person.', misconception: 'An average applies to every case', feedback: 'Averages describe groups. Effects differed by outcome and population, and they don’t forecast what one night does to one person.' },
          { text: 'The research is wrong; sleep has no link with mood.', misconception: 'Over-correcting to no link', feedback: 'A meta-analysis of 64 studies did find a link on average. The problem is stretching it, not the finding itself.' },
          { text: 'It only applies if the bad night was low in REM.', misconception: 'Blaming a single stage', feedback: 'The mood finding was about sleep loss, not one stage. Pinning it on REM adds a claim the evidence doesn’t make.' },
        ],
      },
      trails: [
        {
          id: 'sl-evidence-orthosomnia',
          q: 'Can worrying about my sleep tracker make my sleep worse?',
          a: 'Sleep clinicians have described patients doing just that. Baron and colleagues coined **orthosomnia** for a “perfectionistic quest for the ideal sleep” driven by tracker data. Some patients sought treatment for problems self-diagnosed from readings of light or restless sleep, and trusted the tracker over validated methods like polysomnography.',
          sources: [{ label: 'Baron et al. (2017), Orthosomnia, Journal of Clinical Sleep Medicine', url: 'https://doi.org/10.5664/jcsm.6472' }],
        },
        {
          id: 'sl-evidence-how-much',
          q: 'How much sleep do people actually need?',
          a: 'CDC recommends **7 or more hours** a night for adults aged 18 to 60, 7–9 hours from 61 to 64, and 7–8 hours from 65. Teens aged 13 to 17 are advised to get 8–10 hours. Like the research in this lesson, these are population guidelines, not a precise number for one person.',
          sources: [{ label: 'CDC: About sleep', url: 'https://www.cdc.gov/sleep/about/index.html' }],
        },
        {
          id: 'sl-evidence-sleep-study',
          q: 'When would someone actually need a lab sleep study?',
          a: 'When a doctor suspects a sleep disorder. Polysomnography records brain waves, muscle movements, heart rate and breathing during sleep. It helps diagnose obstructive sleep apnea, narcolepsy, periodic limb movement disorder and REM sleep behaviour disorder.',
          sources: [{ label: 'MedlinePlus: Polysomnography', url: 'https://medlineplus.gov/ency/article/003932.htm' }],
        },
      ],
    },
  ],
  transfer: {
    intro: 'A new situation. No exams this time. Leo, a nurse (made up), works a week of night shifts.',
    check: {
      prompt: 'Leo sleeps eight hours from 9 am to 5 pm, yet feels worse than after eight hours at night. A friend says: “Eight hours is eight hours.” Which reply fits the evidence best?',
      options: [
        { text: 'Timing matters too: his body clock shapes sleep alongside sleep pressure.', correct: true, feedback: 'Yes. Two interacting influences time sleep, so the same hours shifted into his biological day can feel very different.' },
        { text: 'The friend’s right: only the total hours count, whenever they happen.', misconception: 'Sleepiness = hours only', feedback: 'Total hours are part of it, but the circadian clock also shapes alertness and sleepiness. Shifted hours can feel very different.' },
        { text: 'It proves that sleeping in the daytime is damaging his health.', misconception: 'A feeling proves harm', feedback: 'Feeling worse is real, but it doesn’t show damage. Population links describe groups, not a diagnosis for Leo.' },
        { text: 'His sleep watch could tell him exactly what’s going wrong and why.', misconception: 'A tracker can diagnose', feedback: 'A wearable estimates sleep from movement and sensors. It can show broad patterns, but it can’t diagnose what’s going on.' },
      ],
    },
    retry: {
      prompt: 'Leo reads: “Poor sleepers have more heart problems.” A colleague decides her short sleep will definitely give her heart disease. What’s the best response?',
      options: [
        { text: 'It’s a population link: it describes groups, not a forecast for her.', correct: true, feedback: 'Right. Sleep is linked with heart and metabolic health in populations, but that isn’t a prediction for one person or proof of a single cause.' },
        { text: 'She’s right: a link like that means it will happen to her eventually.', misconception: 'Group risk = personal certainty', feedback: 'Higher risk across a population is not a certainty for anyone in it. Group patterns don’t diagnose or forecast an individual.' },
        { text: 'Ignore it: there’s no real link between sleep and heart health.', misconception: 'Over-correcting to no link', feedback: 'Public-health evidence does link persistently poor sleep with higher population risks. The mistake is turning that into a personal certainty.' },
        { text: 'Only REM sleep affects the heart, so it depends on her REM.', misconception: 'Blaming a single stage', feedback: 'The heart link is about inadequate or poor-quality sleep overall. Assigning it to one stage adds a claim the evidence doesn’t make.' },
      ],
    },
  },
  recap: 'Sleep is an active, cycling state timed by both sleep pressure and a body clock; it supports memory and mood on average, but group findings, tracker charts and headlines can’t diagnose or forecast one person.',
};

// Lesson: science-of-habits. Schema: lesson-data.js. Registers into window.lessonData (initialised there).
window.lessonData['science-of-habits'] = {
  title: 'Habits, through one after-lunch walk',
  minutes: 10,
  scenario: {
    name: 'Jordan’s after-lunch walk',
    setup: 'Jordan, 41, works in an office and wants to **feel fitter**. His plan: a short walk after lunch on workdays. Jordan and his numbers are made up. The studies you’ll meet along the way are real.',
  },
  interactives: {
    kinds: {
      type: 'sorter',
      prompt: 'Sort each moment from Jordan’s week. Is it a **goal or plan**, a **frequent action that still needs a fresh decision**, or a **habit**, where the situation brings the action to mind?',
      buckets: [
        { id: 'goal', label: 'Goal or plan' },
        { id: 'frequent', label: 'Frequent, still decided' },
        { id: 'habit', label: 'Habit' },
      ],
      items: [
        { id: 'fitter', text: '“I want to feel fitter by summer.”', bucket: 'goal', why: 'That’s a desired outcome: a goal. It can motivate repetition, but on its own it isn’t linked to any cue.' },
        { id: 'gym', text: 'Every Monday Jordan goes to the gym, but only after weighing up whether he has the energy.', bucket: 'frequent', why: 'It happens often, yet each time is a fresh decision. Frequent isn’t the same as habitual.' },
        { id: 'teeth', text: 'After breakfast Jordan brushes his teeth without ever deciding to.', bucket: 'habit', why: 'A recurring cue (breakfast ending) brings the action to mind with little deliberation. That’s the mark of a habit.' },
        { id: 'tomorrow', text: '“Tomorrow I’ll walk after lunch.”', bucket: 'goal', why: 'That’s an intention: a conscious plan. Intentions can start the repetition that builds a habit, but they aren’t the habit.' },
        { id: 'reminder', text: 'Jordan walks most days, but only when his phone reminder pings and he talks himself into it.', bucket: 'frequent', why: 'Regular, but still running on reminders and choice. The lunch cue hasn’t taken over yet.' },
        { id: 'bus', text: 'Sitting down on the bus, Jordan’s thumb is already opening the news app.', bucket: 'habit', why: 'The bus seat seems to cue the action directly. (You’d want more evidence to be sure, but that’s what a habit looks like.)' },
      ],
      observe: 'What separates a habit isn’t how often something happens or how much you want it. It’s whether a recurring situation brings the action to mind with little thought.',
    },
    setup: {
      type: 'stepper',
      prompt: 'Help Jordan set up his walk. Make a choice at each step and see where it leads. **Reach at least two different endings.**',
      start: 'cue',
      minEndings: 2,
      nodes: {
        cue: { text: 'First, *when* will Jordan walk?', choices: [{ label: 'Whenever he feels motivated', to: 'vague' }, { label: 'Right after lunch on workdays', to: 'effort' }] },
        vague: { text: 'Some days he walks, most days he doesn’t. There’s no dependable moment for the walk to attach to, so every day is a fresh decision. Weeks later it still takes willpower.' },
        effort: { text: 'Good: lunch ending happens every workday, so it can become a cue. Now, how hard is it to get going?', choices: [{ label: 'Shoes stay in the upstairs cupboard', to: 'friction' }, { label: 'Shoes by the door, short route picked', to: 'route' }] },
        friction: { text: 'Lunch ends, he thinks of the walk, then of the stairs and the cupboard. Often he sits back down. The cue is there, but the starting effort keeps winning.' },
        route: { text: 'Starting is now easy. Last choice: what is the walk itself like?', choices: [{ label: 'A long, brisk loop he finds a slog', to: 'slog' }, { label: 'A short, pleasant loop past the park', to: 'good' }] },
        slog: { text: 'He starts, but he dreads it, and by week three he’s skipping. A distant health benefit is a weak reason to repeat something unpleasant.' },
        good: { text: 'Most workdays he goes. Slowly, finishing lunch starts to bring “shoes, walk” to mind by itself. A good setup, not a guarantee: weather, schedule and energy still matter.' },
      },
      observe: 'The endings that stalled were missing something specific: a dependable cue, a low-effort start, or a walk worth repeating. Wanting it more wasn’t the lever in any of them.',
    },
    shift: {
      type: 'compare',
      prompt: 'Months later Jordan moves to a job with shifts. Look at his situation **before**, **after**, and **after he re-anchors the walk**. Which rows change?',
      facts: [
        { id: 'goal', label: 'Goal' },
        { id: 'plan', label: 'Intention' },
        { id: 'cue', label: 'Dependable cue' },
        { id: 'shoes', label: 'Shoes by the door' },
        { id: 'result', label: 'What happens' },
      ],
      scenarios: [
        { id: 'old', label: 'Old job', values: { goal: 'Feel fitter', plan: 'Walk after lunch', cue: 'Lunch ends at 12:30 every workday', shoes: 'Yes', result: 'The walk comes to mind with little thought' } },
        { id: 'new', label: 'New shift job', values: { goal: 'Feel fitter', plan: 'Walk after lunch', cue: 'None: lunch is at a different time each day', shoes: 'Yes', result: 'He has to remember and decide; he often skips' } },
        { id: 'fixed', label: 'Re-anchored', values: { goal: 'Feel fitter', plan: 'Walk after lunch', cue: 'The first break of every shift', shoes: 'Yes', result: 'A new cue–walk link can start forming through repetition' } },
      ],
      observe: 'Jordan’s goal and intention never changed. What broke the walk was the cue disappearing, and what can rebuild it is a new dependable cue, repeated.',
    },
    curve: {
      type: 'simulator',
      prompt: 'A toy model of how “automatic” Jordan’s walk feels, as a percentage of his **own** eventual plateau. Get him to **95%**.',
      inputs: [
        { id: 'days', label: 'Days of repeating it', min: 0, max: 259, step: 7, value: 21 },
        { id: 'speed', label: 'Curve speed (1 fastest, 2 median, 3 slowest seen)', min: 1, max: 3, step: 1, value: 2 },
        { id: 'missed', label: 'Days missed along the way', min: 0, max: 3, step: 1, value: 0 },
      ],
      outputs: [
        { id: 'auto', label: 'Automaticity (% of his own plateau)', format: 'percent', max: 100 },
        { id: 'needed', label: 'Days until 95% on this curve', format: 'number' },
      ],
      compute: values => {
        const tau = { 1: 6, 2: 22, 3: 85 }[values.speed];
        const at = day => 100 * (1 - Math.exp(-Math.max(0, day - values.missed) / tau));
        return {
          auto: Math.min(99.9, at(values.days)),
          needed: Math.round(3 * tau) + values.missed,
        };
      },
      goal: { output: 'auto', atLeast: 95 },
      solution: { days: 70, speed: 2, missed: 0 },
      predict: { prompt: 'On the median curve, roughly when does Jordan reach 95% of his plateau?', options: ['Day 21', 'Around day 66', 'It never levels off'] },
      observe: 'The curve climbs fast, then flattens, and the three speeds land far apart. A few missed days barely moved it. That fits the study, where one missed chance didn’t materially change the modelled process.',
      note: 'A toy model, not a prediction. Its three speeds are set to the fastest, [[median]] and slowest estimates from one 12-week study (about 18, 66 and 254 days); real timelines vary with the person, behaviour and context.',
    },
  },
  glossary: {
    automaticity: { term: 'Automaticity', def: 'The quality of an action or mental process that can be carried out quickly and without effort or explicit intention. An automatic action gets going with little conscious thought.', source: { label: 'APA Dictionary of Psychology, automaticity', url: 'https://dictionary.apa.org/automaticity' } },
    neuroplasticity: { term: 'Neuroplasticity', def: 'The nervous system’s ability to change in response to experience or stimulation from the environment. Repeated activation, for example, can change how responsive parts of the nervous system become.', source: { label: 'APA Dictionary of Psychology, neural plasticity', url: 'https://dictionary.apa.org/neural-plasticity' } },
    median: { term: 'Median', def: 'The middle value when results are lined up from lowest to highest, splitting them into two equal halves. It is less swayed by a few extreme values than the ordinary average.', source: { label: 'APA Dictionary of Psychology, median', url: 'https://dictionary.apa.org/median' } },
    'self-report': { term: 'Self-report', def: 'Information people give about themselves, such as their feelings, thoughts or past behaviour, usually by answering questions. It relies on their honesty and self-awareness, and suits things others can’t easily observe.', source: { label: 'APA Dictionary of Psychology, self-report', url: 'https://dictionary.apa.org/self-report' } },
    'risk-of-bias': { term: 'Risk of bias', def: 'A reviewer’s judgement of how likely a study’s result is to be systematically wrong, deviating from the truth. Reviewers judge the risk because the actual amount of bias in a study usually can’t be known.', source: { label: 'Cochrane Handbook, chapter 7: Considering bias', url: 'https://www.cochrane.org/authors/handbooks-and-manuals/handbook/current/chapter-07' } },
  },
  concepts: [
    {
      id: 'hb-what',
      title: 'What makes something a habit',
      takeaway: 'A habit is a learned link between a recurring cue and an action, so the situation brings the action to mind. Frequent is not the same as habitual.',
      hook: 'Three weeks in, Jordan tells a friend, “I’ve got a walking habit now.” But every single day he still checks his phone reminder and argues with himself before going. Does Jordan have a habit?',
      predict: {
        prompt: 'Quick guess (no score): does walking most days make it a habit?',
        options: ['Yes. Doing it often is what a habit is', 'Not yet. It still runs on reminders and decisions', 'Only once he’s done it for 21 days'],
        reveal: 'Researchers would say not yet. A habit isn’t defined by how often you do something. It’s defined by a learned link: a recurring situation brings the action to mind with little deliberation. Jordan’s walks still need a fresh decision each time.',
      },
      visual: { panel: 0, caption: 'A recurring context can cue a learned action. A conceptual drawing.' },
      explain: [
        'A **habit** is a learned link between a cue in a recurring situation and a response. The cue can be a place, a time, a person, an object or the action before. When it appears, the action comes to mind with little deliberation.',
        '**[[Automaticity|automaticity]]** is how readily the action starts without conscious effort. A frequent behaviour can still need reminders or a fresh decision, so frequency alone isn’t a habit.',
        'A **goal** is an outcome you want. An **intention** is a conscious plan. Both can start the repetition that builds a habit, and habit and deliberate choice can coexist: a habit impulse can still be resisted.',
      ],
      analogy: 'A habit works like a doorbell wired to a reflex: the bell rings and you’re already moving. A goal is more like a note on the fridge you have to read and act on.',
      sources: [
        { label: 'Wood & Rünger (2016), review of habit psychology', url: 'https://doi.org/10.1146/annurev-psych-122414-033417' },
        { label: 'Gardner (2024), habits, goals and intentions', url: 'https://doi.org/10.1111/spc3.12975' },
      ],
      example: {
        title: 'Jordan’s walk, labelled',
        steps: [
          { text: '**Goal:** “feel fitter.” An outcome he wants, not linked to any particular moment.' },
          { text: '**Intention:** “walk after lunch.” A conscious plan that names a moment.' },
          { text: '**Today:** he walks often, but on reminders and willpower. Frequent, not yet habitual.' },
          { text: '**What a habit would look like:** lunch ends, and “shoes, walk” comes to mind by itself, without the debate.' },
        ],
      },
      activity: { id: 'kinds' },
      check: {
        prompt: 'Which sign would best show that Jordan’s walk has become a habit?',
        options: [
          { text: 'Lunch ending brings “shoes, walk” to mind without any debate.', correct: true, feedback: 'Right. A habit is a cue bringing the action to mind with little deliberation. Here the cue is lunch ending.' },
          { text: 'He has walked on 20 of the last 21 workdays without fail.', misconception: 'Frequent = habitual', feedback: 'Tempting, because habits usually are frequent. But he could hit 20 of 21 on reminders and willpower alone. Frequency doesn’t show the cue has taken over.' },
          { text: 'He wants to feel fitter more strongly than he ever has before.', misconception: 'A strong goal = a habit', feedback: 'A strong goal can help start repetition, but a goal is an outcome you want. A habit is a link between a cue and an action, which is a different thing.' },
          { text: 'He has written a detailed weekly walking plan and pinned it up.', misconception: 'A plan = a habit', feedback: 'A clear plan is an intention, and a good start. But a habit is what happens when the situation prompts the action without the plan being consulted.' },
        ],
      },
      retry: {
        prompt: 'Jordan’s colleague takes the stairs every day, but only after deciding each morning that it’s worth it. What’s the most accurate description?',
        options: [
          { text: 'Frequent, but still running on a daily decision, so not clearly a habit.', correct: true, feedback: 'Exactly. Habits are about cue-driven automaticity, not frequency. A daily decision is choice at work.' },
          { text: 'A habit, because it happens every single day, which is what habits are.', misconception: 'Frequent = habitual', feedback: 'Every day is frequent, but the colleague still decides each time. A habit is when the cue brings the action to mind with little deliberation.' },
          { text: 'Not a habit, because a real habit can never be resisted.', misconception: 'Habits are irresistible', feedback: 'Habits can be resisted, and they coexist with deliberate choice. That isn’t why this one doesn’t count; the daily decision is.' },
          { text: 'A goal, because taking the stairs is something done for better health.', misconception: 'Healthy action = goal', feedback: 'Feeling healthier could be the goal. Taking the stairs is an action, and the question is whether a cue or a decision starts it.' },
        ],
      },
      trails: [
        {
          id: 'hb-what-mind-wanders',
          q: 'Does acting out of habit feel different from acting on purpose?',
          a: 'It seems to. In two diary studies, people reported their thoughts and feelings every hour. During habits, defined as actions done almost daily in stable contexts, their thoughts often drifted to unrelated things, while non-habitual actions needed thought to guide them. Habitual behaviour also came with **less stress**.',
          sources: [{ label: 'Wood, Quinn & Kashy (2002), Habits in everyday life', url: 'https://doi.org/10.1037/0022-3514.83.6.1281' }],
        },
        {
          id: 'hb-what-devaluation',
          q: 'How can scientists tell a habit apart from a goal-directed action?',
          a: 'A classic test is **reward devaluation**: make the reward less appealing and see whether the behaviour changes. In rodent studies, goal-directed responding drops off quickly once the reward is devalued, while habitual responding persists much longer. A habit keeps running on its cue even when the outcome no longer matters.',
          sources: [{ label: 'Lipton, Gonzales & Citri (2019), Dorsal striatal circuits for habits', url: 'https://www.frontiersin.org/journals/systems-neuroscience/articles/10.3389/fnsys.2019.00028/full' }],
        },
      ],
    },
    {
      id: 'hb-form',
      title: 'How a habit forms',
      takeaway: 'Repeating a specific action after a dependable cue, in a stable context, builds the link. Low starting effort and a satisfying result help; willpower alone is a weak lever.',
      hook: 'Jordan decides to set the walk up properly instead of relying on willpower. He has a few choices to make. Try making them for him.',
      activity: { id: 'setup', placement: 'before-explain' },
      visual: { panel: 1, caption: 'Repeating an action with a stable cue can make it more automatic. A conceptual drawing.' },
      explain: [
        'At first, any action takes remembering and choice. **Repeating it after a dependable cue**, in a stable context, gradually makes it easier to start. That’s why “after lunch” beat “when I feel motivated”.',
        'A satisfying result can support further repetition, but reward is no guarantee. Studies suggest **feasibility, enjoyment and low effort** can matter more than distant benefits or willpower alone.',
        'This is learning through experience, one everyday example of [[neuroplasticity]]. But no single “habit centre” in the brain explains every habit.',
      ],
      analogy: 'Think of a trail through tall grass. Walk it from the same gate every day and it wears in; start from a different spot each time and no trail forms.',
      sources: [
        { label: 'Kaushal & Rhodes (2015), habit formation in new gym members', url: 'https://doi.org/10.1007/s10865-015-9640-7' },
        { label: 'Singh et al. (2024), systematic review of habit formation', url: 'https://doi.org/10.3390/healthcare12232488' },
      ],
      example: {
        title: 'What a real study of new gym members found',
        steps: [
          { text: 'Researchers studied people who had just joined a gym, asking what predicted an exercise habit developing.' },
          { text: 'Habit development was predicted by **consistency**, **manageable complexity**, the **environment** and a **positive experience**.' },
          { text: 'Those map onto Jordan’s choices: a dependable cue (consistency), a short route (complexity), shoes by the door (environment), a pleasant park (experience).' },
          { text: 'Intention also predicted how much people exercised. Wanting it matters; it just isn’t the whole story.' },
        ],
      },
      check: {
        prompt: 'Jordan’s first plan was “walk whenever I feel motivated”. Why was it the weakest choice?',
        options: [
          { text: 'A feeling comes and goes, so the walk has no dependable cue.', correct: true, feedback: 'Right. Habits form when an action repeatedly follows a stable cue. A feeling that comes and goes can’t play that role.' },
          { text: 'Motivation is irrelevant to habits, so it was pointless to mention it.', misconception: 'Motivation doesn’t matter', feedback: 'Intention did predict exercise in the gym study, and goals can start repetition. The problem was using a feeling as the only trigger.' },
          { text: 'It didn’t include a big enough reward for each walk.', misconception: 'Reward is the key ingredient', feedback: 'A satisfying result can help, but reward is no guarantee. The missing piece here was a dependable cue, not a bigger prize.' },
          { text: 'Nothing was wrong with it. Habits form at the same pace however you set them up.', misconception: 'Setup doesn’t matter', feedback: 'Setup matters a lot. Consistency, manageable complexity, environment and positive experience all predicted habit development in new gym members.' },
        ],
      },
      retry: {
        prompt: 'Jordan has a good cue (lunch ending) but keeps sitting back down. His shoes are upstairs and his route is a long loop he dislikes. What should he change first?',
        options: [
          { text: 'Shoes by the door and a shorter, nicer route, to lower effort.', correct: true, feedback: 'Yes. Low effort and enjoyment can matter more than distant benefits or willpower. The cue is fine; what follows it is the obstacle.' },
          { text: 'Keep everything the same and work on wanting it more each day.', misconception: 'Willpower is the main lever', feedback: 'Wanting it is part of the picture, but evidence points to feasibility and enjoyment mattering more than willpower alone.' },
          { text: 'Switch the cue to “whenever I feel motivated”.', misconception: 'Motivation makes a better cue', feedback: 'That swaps a dependable cue for an unreliable one. The cue was the part that was working.' },
          { text: 'Make the loop even longer, since a bigger walk builds a stronger habit.', misconception: 'Bigger is always better', feedback: 'It sounds ambitious, but a loop he dreads gets skipped. Manageable complexity predicted habit development; a walk that actually repeats is what builds the link.' },
        ],
      },
      trails: [
        {
          id: 'hb-form-brain',
          q: 'Which parts of the brain are involved as a habit forms?',
          a: 'Much of the evidence comes from rodents. Goal-directed actions are linked to the **dorsomedial striatum** and habits to the **dorsolateral striatum**, two parts of a deep brain structure. Damage to the dorsomedial part makes habits emerge early, and with extensive overtraining a distinctive activity pattern emerges in the dorsolateral part. This is circuit-level animal work, not a map of any one human habit.',
          sources: [{ label: 'Lipton, Gonzales & Citri (2019), Dorsal striatal circuits for habits', url: 'https://www.frontiersin.org/journals/systems-neuroscience/articles/10.3389/fnsys.2019.00028/full' }],
        },
        {
          id: 'hb-form-floss-order',
          q: 'Does it matter which part of a routine I attach a new habit to?',
          a: 'It may. In a small exploratory study, 50 people were asked to floss either before or after brushing their teeth. Those who flossed **after** brushing tended to form stronger flossing habits, and eight months later they had stronger habits and flossed more often. The authors call for more rigorous studies before firm conclusions are drawn.',
          sources: [{ label: 'Judah, Gardner & Aunger (2013), Forming a flossing habit', url: 'https://doi.org/10.1111/j.2044-8287.2012.02086.x' }],
        },
      ],
    },
    {
      id: 'hb-context',
      title: 'When the context changes',
      takeaway: 'Habits are tied to their cues: change the context and a habit can fade, while new cues and repetition can build a new one. Old links may weaken, not vanish.',
      hook: 'Six months on, the walk is automatic. Then Jordan starts a job with shifts, and lunch happens at a different time every day. Within two weeks the walk has vanished, even though he still wants to do it.',
      predict: {
        prompt: 'Quick guess (no score): what most likely broke the walk?',
        options: ['He lost his motivation', 'The cue that triggered it disappeared', 'Habits only last six months'],
        reveal: 'The cue. A habit is a link between a recurring cue and an action, so when the cue stops recurring there’s nothing to trigger it. His goal didn’t change at all.',
      },
      explain: [
        'Because a habit is tied to its cue, **changing the context** can disrupt it. A routine can break when work shifts change, simply because the cues that supported it are gone.',
        'That cuts both ways. To change an **unwanted** pattern, notice its cues; where practical, alter them, **add friction** to the old response, and plan an alternative.',
        'A caution: a new context may **weaken** old links, not erase them. Go back to the old setting and the old pull can return.',
      ],
      sources: [
        { label: 'Wood & Rünger (2016)', url: 'https://doi.org/10.1146/annurev-psych-122414-033417' },
        { label: 'Gardner (2024)', url: 'https://doi.org/10.1111/spc3.12975' },
      ],
      example: {
        title: 'Jordan’s other habit: evening snacking',
        steps: [
          { text: 'Every evening: sit on the sofa, TV on, hand goes to the biscuit tin on the side table. Jordan would like to stop.' },
          { text: '**Notice the cues:** the sofa, the TV, and the tin within reach.' },
          { text: '**Alter a cue and add friction:** the tin moves to a high kitchen shelf, so the old response now takes effort.' },
          { text: '**Plan an alternative:** a glass of water on the side table instead. Expect the old pull to linger, especially on tired evenings.' },
        ],
      },
      activity: { id: 'shift' },
      check: {
        prompt: 'Jordan’s walk vanished after his shift change. What’s the best way to rebuild it?',
        options: [
          { text: 'Tie the walk to a cue that recurs every shift, like his first break.', correct: true, feedback: 'Right. The habit was lost because its cue disappeared, so the fix is a new dependable cue plus repetition.' },
          { text: 'Remind himself more often how much he wants to feel fitter.', misconception: 'Habits run on goals', feedback: 'His goal never changed; the cue did. More goal-thinking may help him start, but it doesn’t give the walk a trigger.' },
          { text: 'Wait. A real habit will come back by itself once he settles in.', misconception: 'Habits are context-free', feedback: 'Habits are tied to their cues. Without a recurring cue there’s nothing to bring the walk to mind, so waiting won’t restore it.' },
          { text: 'Accept that he lacks discipline and drop the walk.', misconception: 'Lapses reveal character', feedback: 'The lapse came from a changed context, not a character flaw. Rebuilding the cue is a practical fix.' },
        ],
      },
      retry: {
        prompt: 'Jordan moved the biscuit tin to a high shelf and snacking dropped. On a weekend at his parents’ house, sofa and TV again, he snacks all evening. What explains this?',
        options: [
          { text: 'The new setting weakened the old link but didn’t erase it; old cues revived it.', correct: true, feedback: 'Yes. New contexts may weaken old links rather than erase them. Familiar cues can revive the old pull.' },
          { text: 'Moving the tin never really worked; it was willpower doing the work all along.', misconception: 'Context changes don’t matter', feedback: 'It did work at home, where the cue changed. The relapse happened exactly where the old cues returned.' },
          { text: 'The old habit was erased, so this must be a brand-new habit forming.', misconception: 'Changing a habit erases it', feedback: 'Old links tend to weaken rather than vanish. One evening of snacking is the old pull, not a new habit.' },
          { text: 'It proves that habits, once formed, can never really be changed.', misconception: 'Habits are fixed', feedback: 'At home the change worked. Context changes and repetition shift habits; old cues just keep some pull.' },
        ],
      },
      trails: [
        {
          id: 'hb-context-new-university',
          q: 'Has anyone studied what happens to habits after a big move?',
          a: 'Yes. Researchers followed students transferring to a new university and tracked their exercising, newspaper-reading and TV-watching habits. The habits survived the move only when parts of the context stayed the same, such as still reading the paper with others. When habits were disrupted, behaviour sometimes came under **intentional control**, so people acted on their current intentions.',
          sources: [{ label: 'Wood, Tam & Witt (2005), Changing circumstances, disrupting habits', url: 'https://doi.org/10.1037/0022-3514.88.6.918' }],
        },
        {
          id: 'hb-context-relapse',
          q: 'Why are lapses so common after changing a behaviour?',
          a: 'Learning research suggests that methods for changing behaviour tend to **inhibit** the old behaviour rather than erase it. That inhibition is often specific to the context where the change was learned, so the old behaviour can return elsewhere: **renewal** is one of several such relapse effects. The review’s advice is to expect frequent lapses and pay attention to context.',
          sources: [{ label: 'Bouton (2014), Why behavior change is difficult to sustain', url: 'https://doi.org/10.1016/j.ypmed.2014.06.010' }],
        },
      ],
    },
    {
      id: 'hb-time',
      title: 'How long does it take?',
      takeaway: 'There is no universal 21-day rule. In one study, median time to near-plateau was 66 days, ranging from 18 to 254, and a missed day didn’t materially matter.',
      hook: 'Back at the start, a friend told Jordan, “It takes 21 days to form a habit.” On day 22 the walk still didn’t feel automatic, and Jordan wondered whether he was doing it wrong.',
      activity: { id: 'curve', placement: 'before-explain' },
      visual: { panel: 2, caption: 'Timelines vary with the behaviour, the person and the context. A conceptual drawing.' },
      explain: [
        'There’s no scientifically established **21-day deadline**. In one 12-week study, 96 volunteers each repeated a daily eating, drinking or activity behaviour in a consistent context.',
        'For the 39 whose data fit the model well, the estimated time to reach 95% of their **own** plateau had a **median of 66 days**, ranging from **18 to 254**. Missing one opportunity didn’t materially affect the process.',
        'This was [[self-reported|self-report]] automaticity, not a completion date. A 2024 review found only four studies reporting formation time, and many studies at high [[risk of bias|risk-of-bias]]. No number predicts your timeline.',
      ],
      sources: [
        { label: 'Lally et al. (2010), how habits are formed', url: 'https://doi.org/10.1002/ejsp.674' },
        { label: 'Singh et al. (2024), systematic review', url: 'https://doi.org/10.3390/healthcare12232488' },
      ],
      example: {
        title: 'Reading Jordan’s day 22 honestly',
        steps: [
          { text: '“21 days” has no scientific backing, so not being automatic on day 22 isn’t a sign he’s failing.' },
          { text: 'The study’s median was 66 days, and some people’s estimates ran past the 84 days they were actually observed.' },
          { text: 'Timelines differ with complexity, frequency, how stable the cue is, and personal circumstances. A walk is more involved than drinking a glass of water.' },
          { text: 'Better question than “how many days left?”: is the cue dependable and is he repeating it? Track fit and consistency, not a countdown.' },
        ],
      },
      check: {
        prompt: 'Jordan missed one workday with a cold in week five. What does the evidence suggest?',
        options: [
          { text: 'He can simply resume; a missed chance barely mattered in the study.', correct: true, feedback: 'Right. A missed day is information, not failure. Resume with the same cue.' },
          { text: 'He has to restart his 21-day count from zero after the cold.', misconception: 'The 21-day rule', feedback: 'There’s no established 21-day deadline, and missing one opportunity didn’t materially reset the process in the study.' },
          { text: 'The habit is ruined, because habits need an unbroken daily streak to form.', misconception: 'Streaks are essential', feedback: 'Tempting, because streak apps push this idea. But in the study, missing one opportunity didn’t materially affect the modelled process.' },
          { text: 'Nothing can be said, since habit research has no data on timing.', misconception: 'No evidence at all', feedback: 'There is evidence, just not a universal number. A 12-week study measured timing and the effect of missed days.' },
        ],
      },
      retry: {
        prompt: 'An article says, “Studies show habits form in 66 days.” What’s the best correction?',
        options: [
          { text: 'It was one study’s median; estimates ran from 18 to 254 days.', correct: true, feedback: 'Exactly. A median describes the middle of a spread, not a schedule for any one person or behaviour.' },
          { text: 'It’s accurate: 66 days is when anyone reaches full automaticity.', misconception: 'A median is a deadline', feedback: 'A median is the middle of the spread. Half took longer, and some estimates ran past the study’s end.' },
          { text: 'It should say 21 days, which is the real figure.', misconception: 'The 21-day rule', feedback: '21 days has no scientific basis. The study’s estimates ran from 18 to 254 days.' },
          { text: 'Habit timing can’t be studied at all, because automaticity can’t be measured.', misconception: 'It can’t be measured', feedback: 'It was measured, by self-report. That’s a limitation worth noting, not a reason to dismiss the data.' },
        ],
      },
      trails: [
        {
          id: 'hb-time-21-days',
          q: 'Where did the “21 days to form a habit” idea come from?',
          a: 'A 2024 systematic review traces the popular idea to *Psycho-Cybernetics*, a book by Maxwell Maltz. The review’s authors say their findings clearly refute the notion that habits form in about 21 days. They suggest expecting something more like **two to five months**, while only four studies measured formation time directly.',
          sources: [{ label: 'Singh et al. (2024), systematic review of habit formation', url: 'https://www.mdpi.com/2227-9032/12/23/2488' }],
        },
        {
          id: 'hb-time-morning',
          q: 'Does the time of day I practise a new habit make a difference?',
          a: 'Possibly. In one study, 48 students practised a daily stretch for 90 days, either on waking or before bed. Modelled curves suggested the morning group reached automaticity sooner, around **106 days** versus **154** for the evening group, which the authors linked to daily cortisol rhythms. It is a single small study, so treat it as a lead, not a rule.',
          sources: [{ label: 'Fournier et al. (2017), circadian cortisol and a health habit', url: 'https://doi.org/10.1037/hea0000510' }, { label: 'Singh et al. (2024), systematic review of habit formation', url: 'https://www.mdpi.com/2227-9032/12/23/2488' }],
        },
        {
          id: 'hb-time-measure',
          q: 'How do researchers measure how automatic a habit has become?',
          a: 'Mostly with questionnaires. The twelve-item **Self-Report Habit Index** covers automatic activation, how often you do something, and how much it feels part of who you are. A four-item subset, the **Self-Report Behavioural Automaticity Index**, focuses on automaticity alone and is suited to tracking habits as they form or are disrupted.',
          sources: [{ label: 'Gardner et al. (2012), the Self-Report Behavioural Automaticity Index', url: 'https://doi.org/10.1186/1479-5868-9-102' }],
        },
      ],
    },
  ],
  transfer: {
    intro: 'A new situation. No walking this time.',
    check: {
      prompt: 'Your cousin wants to start flossing. Which plan best fits the evidence?',
      options: [
        { text: 'Floss right after brushing, keep floss by the toothbrush, and expect weeks to months.', correct: true, feedback: 'Yes: a dependable existing cue, low starting effort, and realistic timing. A missed night means resume, not restart.' },
        { text: 'Floss whenever she remembers, and push through for 21 days until it’s locked in.', misconception: 'The 21-day rule', feedback: 'No dependable cue, and no evidence for a 21-day deadline. Timelines vary widely.' },
        { text: 'Keep the floss in a drawer in another room and rely on strong motivation.', misconception: 'Willpower is the main lever', feedback: 'That adds friction and leans on willpower. Low effort and a stable cue matter more.' },
        { text: 'Set a huge reward for each night she flosses; rewards guarantee habits.', misconception: 'Reward is the key ingredient', feedback: 'A satisfying result can help, but reward is no guarantee. Cue, effort and repetition come first.' },
      ],
    },
    retry: {
      prompt: 'A friend ran every evening for a year. After moving to a new city, the runs stopped, though he still wants to run. What’s the most likely explanation?',
      options: [
        { text: 'The move removed his cues; he needs new ones, plus repetition.', correct: true, feedback: 'Right. Habits are tied to their context. New cues plus repetition can rebuild the link.' },
        { text: 'He has lost his motivation and needs a stronger, clearer goal.', misconception: 'Habits run on goals', feedback: 'He still wants to run. The goal is intact; the cues changed.' },
        { text: 'A year was not long enough, since habits take exactly 66 days to form.', misconception: 'A median is a deadline', feedback: 'He was past any typical timeline. And 66 days was a median, not a rule. The context changed, not the timing.' },
        { text: 'Habits last forever, so this must be a medical issue.', misconception: 'Habits are context-free', feedback: 'Habits depend on their cues. A new city with new routines is the simpler explanation.' },
      ],
    },
  },
  recap: 'A habit is a cue in a recurring situation bringing an action to mind, built by repeating a specific, low-effort action after a dependable cue, so changing the context can break or rebuild it, and the time it takes varies widely rather than following any 21-day rule.',
};

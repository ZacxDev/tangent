// Lesson: science-of-motivation. Schema: lesson-data.js. Registers into window.lessonData (initialised there).
window.lessonData['science-of-motivation'] = {
  title: 'Motivation, through one evening guitar plan',
  minutes: 10,
  scenario: {
    name: 'Sam’s guitar after work',
    setup: 'Sam, 37, is learning guitar in the evenings after work. He loves music, wants to play with friends one day, and has a weekly lesson with a teacher. Lately he’s been skipping practice. Sam is made up. The research you’ll meet along the way is real.',
  },
  interactives: {
    nights: {
      type: 'compare',
      prompt: 'Sam skipped practice four nights this week and called himself “just unmotivated”. Look at each night. **Which rows change, and which don’t?**',
      facts: [
        { id: 'value', label: 'Does he value playing?' },
        { id: 'expect', label: 'Does he think he can do it?' },
        { id: 'conditions', label: 'His conditions that night' },
        { id: 'really', label: 'What “unmotivated” really was' },
      ],
      scenarios: [
        { id: 'mon', label: 'Monday', values: { value: 'Yes', expect: 'Yes', conditions: 'Slept four hours, exhausted', really: 'Depleted: tired, not uncaring' } },
        { id: 'tue', label: 'Tuesday', values: { value: 'Yes', expect: 'No: the new chord change feels impossible', conditions: 'Fine', really: 'Doubting his ability' } },
        { id: 'wed', label: 'Wednesday', values: { value: 'Yes', expect: 'Yes', conditions: 'Guitar locked in a cupboard while flatmates sleep', really: 'No access to the instrument' } },
        { id: 'thu', label: 'Thursday', values: { value: 'Yes', expect: 'Yes', conditions: 'Lesson tomorrow; dreading disappointing his teacher', really: 'Pressure turning practice into a chore' } },
      ],
      observe: 'One row never changed: Sam valued playing every single night. The same word, “unmotivated”, covered four different obstacles, each needing a different fix.',
    },
    sources: {
      type: 'sorter',
      prompt: 'Why does Sam practise? Sort each reason: **intrinsic**, **extrinsic and pressured**, or **extrinsic but personally endorsed**.',
      buckets: [
        { id: 'intrinsic', label: 'Intrinsic' },
        { id: 'pressured', label: 'Extrinsic, pressured' },
        { id: 'endorsed', label: 'Extrinsic, endorsed' },
      ],
      items: [
        { id: 'fun', text: 'Working out a riff is just satisfying in itself.', bucket: 'intrinsic', why: 'Doing something because it’s interesting or satisfying is intrinsic motivation.' },
        { id: 'teacher', text: 'He doesn’t want his teacher to be disappointed tomorrow.', bucket: 'pressured', why: 'That’s a separate outcome (avoiding disappointment) felt as pressure.' },
        { id: 'wedding', text: 'He wants to play at his sister’s wedding, which he really cares about.', bucket: 'endorsed', why: 'It’s for a separate outcome, so extrinsic, but it’s a goal he personally endorses as important.' },
        { id: 'bet', text: 'He bet a friend £20 he’d practise every night.', bucket: 'pressured', why: 'Practising to win a bet is a separate outcome driven by reward or pressure.' },
        { id: 'friends', text: 'He values being able to join in when his friends play, and chose that goal himself.', bucket: 'endorsed', why: 'A separate outcome, yes, but one he endorses. Extrinsic motives range from pressure to personal endorsement.' },
      ],
      observe: 'Sam’s reasons came in all three kinds at once. Extrinsic isn’t automatically bad: a goal he truly endorses is a very different motive from pressure or a bet.',
      note: 'Sam’s reasons are made up; the categories come from self-determination theory.',
    },
    needs: {
      type: 'sorter',
      prompt: 'Each change to Sam’s practice could support one psychological need. Which one: **autonomy**, **competence** or **relatedness**?',
      buckets: [
        { id: 'auto', label: 'Autonomy' },
        { id: 'comp', label: 'Competence' },
        { id: 'rel', label: 'Relatedness' },
      ],
      items: [
        { id: 'song', text: 'His teacher lets him choose which song to learn next.', bucket: 'auto', why: 'Choice supports a sense of volition: acting from his own will.' },
        { id: 'record', text: 'He records himself each week and hears he’s getting cleaner.', bucket: 'comp', why: 'Seeing progress supports a sense of competence.' },
        { id: 'jam', text: 'A friend comes over on Fridays to play together.', bucket: 'rel', why: 'Playing with someone supports connection: relatedness.' },
        { id: 'fourbars', text: 'He sets a small goal he can actually hit: learn four bars this week.', bucket: 'comp', why: 'A reachable goal makes progress visible, which supports competence.' },
        { id: 'family', text: 'He decides himself to learn his grandfather’s favourite song for a family gathering.', bucket: 'auto', why: 'He chose and endorses this goal, even though it’s for his family. Autonomy means volition, not independence from others.' },
        { id: 'teacherwarm', text: 'His teacher takes an interest in the music Sam loves.', bucket: 'rel', why: 'A warm, interested relationship supports relatedness.' },
      ],
      observe: 'Small, ordinary changes can support each need. The surprise for many people is autonomy: doing something for family can still be autonomous if Sam endorses it.',
    },
  },
  glossary: {
    expectancy: { term: 'Expectancy', def: 'In motivation research, a person’s belief that their actions can produce a particular outcome, such as reaching a goal.', source: { label: 'APA Dictionary of Psychology, expectancy', url: 'https://dictionary.apa.org/expectancy' } },
    embodied: { term: 'Embodied', def: 'In psychology and philosophy of mind, the view that the body and its interactions with the environment contribute to mental life, rather than the mind working apart from the body.', source: { label: 'Stanford Encyclopedia of Philosophy, Embodied Cognition', url: 'https://plato.stanford.edu/entries/embodied-cognition/' } },
    'meta-analysis': { term: 'Meta-analysis', def: 'A statistical technique that combines the results of many studies of the same question into a single overall estimate of how large an effect is.', source: { label: 'APA Dictionary of Psychology, meta-analysis', url: 'https://dictionary.apa.org/meta-analysis' } },
    'self-control': { term: 'Self-control', def: 'The ability to be in command of your own behaviour and restrain impulses, including choosing a larger later benefit over a smaller immediate reward.', source: { label: 'APA Dictionary of Psychology, self-control', url: 'https://dictionary.apa.org/self-control' } },
    'self-determination-theory': { term: 'Self-determination theory', def: 'A theory of motivation holding that behaviour ranges along a continuum from externally controlled to self-directed, and that people driven mainly by outside pressures and rewards tend to fare worse.', source: { label: 'APA Dictionary of Psychology, self-determination theory', url: 'https://dictionary.apa.org/self-determination-theory' } },
    individualism: { term: 'Individualism', def: 'A cultural outlook that emphasises the individual, their rights and their independence. Psychologists usually contrast it with collectivism.', source: { label: 'APA Dictionary of Psychology, individualism', url: 'https://dictionary.apa.org/individualism' } },
  },
  concepts: [
    {
      id: 'mo-not-fuel',
      title: 'Not one tank of fuel',
      takeaway: 'Motivation combines value, belief you can succeed, effort regulation and context. “Unmotivated” can hide very different obstacles, including tiredness or lack of access.',
      hook: 'Friday evening, Sam looks back at a week with no practice and sighs: “I’m just unmotivated. I must not want it enough.” Before you agree, look at what actually happened each night.',
      activity: { id: 'nights', placement: 'before-explain' },
      explain: [
        'Motivation isn’t one tank of fuel that’s full or empty. It combines **value** (how much something matters), **[[expectancy]]** (whether you think you can succeed), **effort regulation** and **contextual cues**.',
        'So someone can value learning yet doubt their ability, or feel deadline pressure. “Unmotivated” can hide very different obstacles.',
        'Motivation is also [[embodied]]. **Sleep, stress, health, time and access** shape effort; they aren’t character flaws. One [[meta-analysis]] linked sleep to [[self-control]], though cause needs more study.',
      ],
      analogy: 'Calling every skipped night “no motivation” is like calling every car breakdown “out of petrol”. Sometimes it is; sometimes it’s a flat tyre or the keys are locked inside.',
      sources: [
        { label: 'Ryan & Deci (2000), self-determination theory', url: 'https://doi.org/10.1037/0003-066X.55.1.68' },
        { label: 'Guarana et al. (2021), sleep and self-control', url: 'https://doi.org/10.1016/j.smrv.2021.101514' },
      ],
      example: {
        title: 'Matching each night to a fix',
        steps: [
          { text: '**Monday, exhausted:** “want it more” won’t help. Rest, or a very short session, might fit better.' },
          { text: '**Tuesday, doubting:** a smaller step, like practising the chord change slowly, can make success feel possible again.' },
          { text: '**Wednesday, no access:** a practical fix, like keeping the guitar out on a stand, or a quiet practice slot.' },
          { text: '**Thursday, pressure:** reconnecting with why he plays may help more than fear of disappointing his teacher. No single factor guarantees success.' },
        ],
      },
      check: {
        prompt: 'Sam says, “I skipped practice, so I must not want it enough.” What’s the best response?',
        options: [
          { text: 'Maybe, but tiredness, doubt, access or pressure can block even what he values.', correct: true, feedback: 'Right. Motivation has several parts, and conditions like sleep shape effort. Look for the actual obstacle.' },
          { text: 'He’s right: skipping practice four nights in a row shows he lacks motivation overall.', misconception: 'Motivation is one fuel tank', feedback: 'That treats motivation as one quantity. All week Sam valued playing; the obstacles were tiredness, doubt, access and pressure.' },
          { text: 'He’s being lazy, and in the end motivation is really about character.', misconception: 'Low effort = character flaw', feedback: 'Sleep, stress, health, time and access shape effort. They aren’t character flaws.' },
          { text: 'Motivation can’t be studied, so there’s nothing useful to say.', misconception: 'Motivation is unknowable', feedback: 'There’s plenty of research. It supports patterns, not a universal recipe, but that’s useful.' },
        ],
      },
      retry: {
        prompt: 'A colleague values her online course but keeps skipping it after night shifts. Which explanation fits the evidence best?',
        options: [
          { text: 'Tiredness after night shifts may be limiting her effort despite her valuing it.', correct: true, feedback: 'Yes. Sleep and fatigue shape effort regulation. Valuing something doesn’t make you immune to depleted conditions.' },
          { text: 'She doesn’t really value the course, or she’d make time and do it.', misconception: 'Motivation is one fuel tank', feedback: 'She can value it and still be blocked by conditions. Motivation isn’t one quantity.' },
          { text: 'She needs a bigger reward and the problem will vanish.', misconception: 'Rewards fix everything', feedback: 'A reward doesn’t fix exhaustion. The obstacle here is conditions, not a lack of incentive.' },
          { text: 'Sleep can’t affect motivation; it’s all in the mind.', misconception: 'Motivation is purely mental', feedback: 'A meta-analysis linked sleep quality and duration to self-control. Motivation is embodied and situated.' },
        ],
      },
      trails: [
        {
          id: 'mo-not-fuel-willpower-battery',
          q: 'Is willpower a battery that drains the more you use it?',
          a: 'That idea, called **ego depletion**, was popular for years: self-control as a limited resource that runs down after use. But when 23 labs ran the same preregistered experiment with over 2,000 participants, the overall effect was close to zero. That doesn’t make fatigue imaginary; it means this lab version of the effect didn’t replicate.',
          sources: [{ label: 'Hagger et al. (2016), multilab replication of the ego-depletion effect', url: 'https://doi.org/10.1177/1745691616652873' }],
        },
        {
          id: 'mo-not-fuel-procrastination',
          q: 'Why do people procrastinate on things they genuinely care about?',
          a: 'A meta-analysis of 691 correlations found the strongest, most consistent predictors were how unpleasant the task felt, how far off its payoff or deadline was, confidence in one’s ability, and impulsiveness. Traits like neuroticism showed only a weak link. The author folded these into *temporal motivation theory*, which combines expectancy with the way people discount distant rewards.',
          sources: [{ label: 'Steel (2007), The nature of procrastination', url: 'https://doi.org/10.1037/0033-2909.133.1.65' }],
        },
        {
          id: 'mo-not-fuel-habits',
          q: 'Could a habit get Sam practising without needing motivation every night?',
          a: 'Possibly, in time. Habits form as a response becomes linked, through repetition, to features of its context, like a place or a preceding action; once formed, the context can trigger the response without a conscious goal. But those links build slowly, so a goal often drives the early repetitions. For Sam, that might mean practising in the same spot after the same evening routine.',
          sources: [{ label: 'Wood & Neal (2007), A new look at habits and the habit-goal interface', url: 'https://doi.org/10.1037/0033-295X.114.4.843' }],
        },
      ],
    },
    {
      id: 'mo-sources',
      title: 'Why are you doing it?',
      takeaway: 'Intrinsic motivation is doing something because it’s satisfying; extrinsic is doing it for a separate outcome, ranging from pressure to goals you personally endorse.',
      hook: 'Sam’s teacher asks him a simple question: “Why do you practise?” Sam finds he has several answers, and they feel quite different from each other.',
      predict: {
        prompt: 'Quick guess (no score): is doing something for a reward always worse than doing it for fun?',
        options: ['Yes, extrinsic motivation is always the weaker kind', 'No, extrinsic motives vary a lot in quality', 'There’s no difference at all'],
        reveal: 'No. Extrinsic motives range from pressure or a reward to a goal you personally endorse as important, and those feel and work quite differently.',
      },
      visual: { panel: 0, caption: 'A person pursuing a chosen goal, supported by choice. A conceptual drawing.' },
      explain: [
        '[[Self-determination theory|self-determination-theory]], or **SDT**, distinguishes **intrinsic motivation**, doing something because it’s interesting or satisfying, from **extrinsic motivation**, doing it for a separate outcome.',
        'Extrinsic isn’t one thing. It ranges from **pressure or reward** to **personally endorsing** a goal as important.',
        'And motives coexist. Someone can study for a credential and also enjoy the subject.',
      ],
      sources: [{ label: 'Ryan & Deci (2000)', url: 'https://doi.org/10.1037/0003-066X.55.1.68' }],
      example: {
        title: 'Sam’s answers, sorted',
        steps: [
          { text: '“Working out a riff is satisfying.” Intrinsic: the activity itself is the point.' },
          { text: '“I don’t want my teacher to be disappointed.” Extrinsic and pressured: a separate outcome he feels pushed by.' },
          { text: '“I want to play at my sister’s wedding.” Extrinsic but endorsed: a separate outcome he cares about.' },
          { text: 'All three are true at once. The question isn’t “which one is Sam?” but which motives a situation strengthens.' },
        ],
      },
      activity: { id: 'sources' },
      check: {
        prompt: 'Sam practises because he wants to play at his sister’s wedding, a goal he cares about. How would SDT classify this?',
        options: [
          { text: 'Extrinsic but personally endorsed: it’s for a separate outcome he values.', correct: true, feedback: 'Right. It’s for something beyond playing itself, but it’s his own valued goal. Extrinsic motives range from pressure to endorsement.' },
          { text: 'Intrinsic, because he cares deeply about it and it comes from him.', misconception: 'Caring = intrinsic', feedback: 'Tempting, since he really cares. But intrinsic means the activity itself is satisfying. The wedding is a separate outcome.' },
          { text: 'Extrinsic, so it must be a weak, low-quality motive.', misconception: 'Extrinsic is always bad', feedback: 'Extrinsic motives vary. A goal he personally endorses is very different from pressure or a bribe.' },
          { text: 'Neither; only rewards and punishments count as motivation.', misconception: 'Motivation = carrots and sticks', feedback: 'SDT includes enjoyment and personally endorsed goals, not just rewards and punishments.' },
        ],
      },
      retry: {
        prompt: 'A student studies hard for a professional certificate and also finds the subject fascinating. What does this show?',
        options: [
          { text: 'Extrinsic goals and intrinsic interest can coexist in one person.', correct: true, feedback: 'Exactly. Motives aren’t either-or; several can operate at once.' },
          { text: 'Her interest must be fake, since she’s doing it for a certificate.', misconception: 'Motives are either-or', feedback: 'There’s no need to choose. Someone can want a credential and enjoy the subject.' },
          { text: 'The certificate will inevitably end up destroying her interest in the subject.', misconception: 'Rewards always undermine interest', feedback: 'Rewards don’t always harm interest. Effects depend on design and setting.' },
          { text: 'She’s purely intrinsically motivated, since she enjoys it.', misconception: 'Only one motive counts', feedback: 'The certificate is a real, separate goal too. Both motives are present.' },
        ],
      },
      trails: [
        {
          id: 'mo-sources-continuum',
          q: 'Does self-determination theory name the different kinds of extrinsic motivation?',
          a: 'Yes, four, from most controlled to most autonomous. **External** regulation is acting for a reward or to avoid punishment. **Introjected** regulation is acting to avoid guilt or anxiety, or to feel proud. **Identified** regulation means consciously valuing the goal, and **integrated** regulation means it fits fully with your other values.',
          sources: [{ label: 'Ryan & Deci (2000), American Psychologist (author copy)', url: 'https://selfdeterminationtheory.org/SDT/documents/2000_RyanDeci_SDT.pdf' }],
        },
        {
          id: 'mo-sources-guilt',
          q: 'Does practising out of guilt work as well as practising because you value it?',
          a: 'It may get effort, but at a cost. In studies of school students that Ryan and Deci describe, introjected motivation (acting from guilt or worry about self-worth) went with more effort but also more anxiety and poorer coping with failure. Identified motivation, personally valuing the work, went with more interest, more enjoyment and better coping.',
          sources: [{ label: 'Ryan & Deci (2000), American Psychologist (author copy)', url: 'https://selfdeterminationtheory.org/SDT/documents/2000_RyanDeci_SDT.pdf' }],
        },
      ],
    },
    {
      id: 'mo-needs',
      title: 'Autonomy, competence, relatedness',
      takeaway: 'SDT proposes that motivation is often supported by autonomy (volition), competence (a sense of progress) and relatedness (connection), and settings can support or frustrate them.',
      hook: 'Sam’s practice is a slog: his teacher picks every piece, he can’t tell whether he’s improving, and he always practises alone. His teacher wonders what might help.',
      visual: { panel: 1, caption: 'Growing skill and social connection can support motivation. A conceptual drawing.' },
      explain: [
        'SDT proposes three psychological needs that often support motivation. **Autonomy**: a sense of volition, acting from your own will. Not necessarily independence. **Competence**: a sense of progress. **Relatedness**: connection with others.',
        'Settings can **support or frustrate** these needs. A teacher, a workplace or a home can each push either way.',
        'SDT has cross-cultural support, but effects vary. Autonomy is **not [[individualism]]**: people can personally endorse family or community goals.',
      ],
      sources: [
        { label: 'Ryan & Deci (2000)', url: 'https://doi.org/10.1037/0003-066X.55.1.68' },
        { label: 'Nalipay et al. (2020), East and West student samples', url: 'https://doi.org/10.1016/j.adolescence.2019.12.009' },
      ],
      example: {
        title: 'Reading Sam’s slog through the three needs',
        steps: [
          { text: '**Teacher picks every piece:** little choice, so autonomy is frustrated.' },
          { text: '**Can’t tell if he’s improving:** no visible progress, so competence is frustrated.' },
          { text: '**Always alone:** little connection, so relatedness is frustrated.' },
          { text: 'Each points to a small change. None is a guarantee; these are lenses for spotting what’s missing, not a diagnosis.' },
        ],
      },
      activity: { id: 'needs' },
      check: {
        prompt: 'Sam decides himself to learn his grandfather’s favourite song for a family gathering. Which need does this most clearly support?',
        options: [
          { text: 'Autonomy: he chose and endorses the goal, even though it’s for family.', correct: true, feedback: 'Right. Autonomy is volition, not independence. Endorsing a family goal can be fully autonomous.' },
          { text: 'Not autonomy, because doing things for family means he isn’t independent.', misconception: 'Autonomy = independence', feedback: 'A common mix-up. Autonomy means acting from your own will, and people can personally endorse family or community goals.' },
          { text: 'Competence, because learning any new song is really about getting better.', misconception: 'Every goal is about competence', feedback: 'Competence is the sense of progress. What stands out here is that Sam chose the goal himself.' },
          { text: 'None of them; needs only matter for children at school.', misconception: 'SDT only applies to school', feedback: 'SDT is a general theory of motivation, not a school rule. Sam is an adult learning guitar, and the three needs apply to him too.' },
        ],
      },
      retry: {
        prompt: 'A learner has real choice, sees steady progress, and feels supported by her class. Which needs might this setting support?',
        options: [
          { text: 'Autonomy, competence and relatedness.', correct: true, feedback: 'Yes. Choice supports autonomy, visible progress supports competence, and support supports relatedness.' },
          { text: 'Only competence; the rest is just being nice.', misconception: 'Only skill matters', feedback: 'Choice and connection matter in SDT too, not just progress.' },
          { text: 'Only autonomy, since she has choice.', misconception: 'Autonomy is the only need', feedback: 'Choice is one part. Progress and support map onto the other two needs.' },
          { text: 'None; motivation is fixed, so settings can’t affect it.', misconception: 'Motivation is fixed', feedback: 'SDT’s core point is that contexts can support or frustrate these needs.' },
        ],
      },
      trails: [
        {
          id: 'mo-needs-practice',
          q: 'If Sam just practises enough, is that what decides how good he gets?',
          a: 'Practice matters, but less than popular accounts suggest. A meta-analysis found that deliberate practice, structured activity designed to improve performance, explained about 21% of the differences in performance in music, 26% in games, 18% in sports, 4% in education and under 1% in professions. The authors concluded it is important, but not as important as has been argued.',
          sources: [{ label: 'Macnamara, Hambrick & Oswald (2014), deliberate practice meta-analysis', url: 'https://doi.org/10.1177/0956797614535810' }],
        },
        {
          id: 'mo-needs-health',
          q: 'Do these three needs matter outside learning, say in health care?',
          a: 'A meta-analysis of 184 data sets from health care and health promotion found the links SDT predicts. When practitioners supported patients’ autonomy, patients reported more need satisfaction, and need satisfaction and autonomous motivation went with better mental and physical health. It pooled correlations, so it shows association rather than proof of cause.',
          sources: [{ label: 'Ng et al. (2012), SDT applied to health contexts', url: 'https://doi.org/10.1177/1745691612447309' }],
        },
      ],
    },
    {
      id: 'mo-rewards',
      title: 'Do rewards help or hurt?',
      takeaway: 'Rewards are neither always helpful nor always harmful. In one meta-analysis, intrinsic motivation better predicted quality and incentives better predicted quantity.',
      hook: 'Sam’s partner has an idea: “Every time you log 30 minutes of practice, I’ll put a pound in a jar for new strings.” Within a fortnight Sam’s minutes soar. His playing? About the same.',
      predict: {
        prompt: 'Quick guess (no score): what do rewards do to motivation?',
        options: ['Always help', 'Always harm', 'It depends on the reward, the task and the outcome you measure'],
        reveal: 'It depends. A meta-analysis across school, work and physical tasks found both intrinsic motivation and incentives predicted performance, in different ways.',
      },
      explain: [
        'Rewards are neither universally helpful nor harmful. A meta-analysis found **both intrinsic motivation and incentives predicted performance**.',
        'Intrinsic motivation better predicted **quality**; incentives better predicted **quantity**. Results varied with how directly rewards were tied to performance. So ask what a reward **signals or controls**.',
        'Distinguish outcomes too: starting, persistence, quality, quantity and well-being can move differently. Many findings are associations, not proof of cause for everyone.',
      ],
      visual: { panel: 2, caption: 'Rewards and goals work differently across contexts; there is no universal hack. A conceptual drawing.' },
      sources: [{ label: 'Cerasoli, Nicklin & Ford (2014), 40-year meta-analysis', url: 'https://doi.org/10.1037/a0035661' }],
      example: {
        title: 'What Sam’s jar actually rewarded',
        steps: [
          { text: 'The jar paid for **minutes logged**, a countable quantity. Minutes went up, which fits incentives predicting quantity.' },
          { text: 'Nothing in the jar rewarded **cleaner playing**, so quality didn’t follow automatically.' },
          { text: 'A fix: reward a specific, observable result, like playing four bars cleanly, while keeping the song choice his.' },
          { text: 'This is a lens, not a promise. One reward working for Sam doesn’t mean it works for everyone.' },
        ],
      },
      check: {
        prompt: 'Sam’s minutes rose but his playing didn’t improve. What best explains this?',
        options: [
          { text: 'The jar rewarded minutes, and incentives tend to predict quantity over quality.', correct: true, feedback: 'Right. What a reward is tied to matters. The jar rewarded time, so time is what moved.' },
          { text: 'Rewards always destroy motivation, so the jar was bound to backfire.', misconception: 'Rewards always harm', feedback: 'His minutes rose, so it didn’t simply backfire. Rewards aren’t universally harmful.' },
          { text: 'Rewards always work; he just needs a bigger one to see progress.', misconception: 'Rewards always help', feedback: 'A bigger reward for minutes would likely buy more minutes. The issue is what is rewarded, not the size.' },
          { text: 'Rewards have no real effect; the rise in minutes was coincidence.', misconception: 'Rewards do nothing', feedback: 'Incentives did predict performance in the meta-analysis, especially quantity. A rise in minutes fits that.' },
        ],
      },
      retry: {
        prompt: 'A company pays a bonus per report filed. Report numbers jump, but managers say the reports are sloppier. Which reading fits the evidence?',
        options: [
          { text: 'The bonus boosted quantity; quality depends on other things, like what’s rewarded.', correct: true, feedback: 'Yes. Short-term output and quality are different outcomes, and the reward was tied only to the count.' },
          { text: 'All rewards are harmful, so the bonus should simply be scrapped at once.', misconception: 'Rewards always harm', feedback: 'The bonus did raise output. Whether to keep it depends on what you want and how it’s designed.' },
          { text: 'The bonus worked perfectly, because more reports means better work overall.', misconception: 'Quantity = quality', feedback: 'More is not the same as better. Quality and quantity are distinct outcomes.' },
          { text: 'This proves money never really motivates anyone to do good work.', misconception: 'Rewards do nothing', feedback: 'Output went up, so the incentive clearly did something. It just narrowed attention to what was counted.' },
        ],
      },
      trails: [
        {
          id: 'mo-rewards-undermining',
          q: 'Can a reward make something you enjoy less appealing?',
          a: 'Sometimes. A meta-analysis of 128 experiments found that expected tangible rewards, given for doing, finishing or doing well at a task, reduced how much people chose to do it in their free time afterwards. Positive feedback did the opposite, raising both free-choice activity and interest. Tangible rewards tended to be more harmful for children than for college students.',
          sources: [{ label: 'Deci, Koestner & Ryan (1999), meta-analysis of rewards and intrinsic motivation', url: 'https://doi.org/10.1037/0033-2909.125.6.627' }],
        },
        {
          id: 'mo-rewards-fine',
          q: 'Can a penalty backfire the way a reward sometimes does?',
          a: 'A well-known field study introduced a fine in six of 10 Israeli day-care centres for parents who arrived more than 10 minutes late. Lateness went *up* significantly, and stayed up after the fine was removed. The authors argue a penalty can change what people believe about a situation, so its effect can be the opposite of what was intended.',
          sources: [{ label: 'Gneezy & Rustichini (2000), A fine is a price (author copy)', url: 'https://rady.ucsd.edu/_files/faculty-research/uri-gneezy/fine.pdf' }],
        },
      ],
    },
  ],
  transfer: {
    intro: 'A new situation. No guitar this time.',
    check: {
      prompt: 'A manager says her team is “just unmotivated”: work is assigned with no input, nobody sees results, and everyone works in isolation. What should she try first?',
      options: [
        { text: 'Offer real choice, make progress visible, and build in connection.', correct: true, feedback: 'Yes. That targets autonomy, competence and relatedness, the needs this setting frustrates. Results vary, so check what happens.' },
        { text: 'Pay a bonus per task completed, since money fixes motivation problems.', misconception: 'Rewards fix everything', feedback: 'Incentives tend to boost quantity, not necessarily quality, and they don’t address the missing choice, progress or connection.' },
        { text: 'Replace the team, since some people simply lack motivation and won’t change.', misconception: 'Motivation is one fuel tank', feedback: '“Unmotivated” can hide very different obstacles. Here the setting itself frustrates all three needs.' },
        { text: 'Tell the team plainly that they need to want it more.', misconception: 'Just want it more', feedback: 'Wanting it more ignores conditions, needs and resources. That’s why “just want it more” is incomplete.' },
      ],
    },
    retry: {
      prompt: 'A friend says, “Morning cold showers fixed my motivation, so they’ll fix yours.” What’s the best reply?',
      options: [
        { text: 'Glad it helped, but one person’s result doesn’t show it works for everyone.', correct: true, feedback: 'Right. The evidence supports patterns, not a universal recipe, and one case can’t show a universal cause.' },
        { text: 'If it worked for you, it’s proven and will work for me.', misconception: 'One case proves a rule', feedback: 'Findings vary by person, task and setting. One success doesn’t generalise.' },
        { text: 'It can’t have helped you, since motivation is something that simply can’t change.', misconception: 'Motivation is fixed', feedback: 'Motivation does respond to conditions. The issue is generalising, not whether it changed for them.' },
        { text: 'Only rewards affect motivation, so cold showers are irrelevant to it.', misconception: 'Motivation = carrots and sticks', feedback: 'Motivation involves needs, values, conditions and more. The issue is assuming it works for everyone.' },
      ],
    },
  },
  recap: 'Motivation isn’t one fuel tank: it mixes intrinsic and extrinsic reasons, is supported by autonomy, competence and relatedness, is shaped by conditions like sleep and access, and responds to rewards in ways that depend on what they reward.',
};

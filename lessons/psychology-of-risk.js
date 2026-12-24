// Lesson: psychology-of-risk. Schema: lesson-data.js. Registers into window.lessonData (initialised there).
window.lessonData['psychology-of-risk'] = {
  title: 'The psychology of risk, on the way to work',
  minutes: 10,
  scenario: {
    name: 'Nadia’s two ways to work',
    setup: 'Nadia has cycled the same route to work for six years. This spring her city launches a driverless shuttle along the same road. Suppose each option carries the same chance: 1 in 10,000 of a serious injury over a year of commuting. Nadia, the shuttle and that number are made up for illustration.',
  },
  interactives: {
    features: {
      type: 'sorter',
      prompt: 'Same made-up chance for both options. Sort each feature: does it tend to make a hazard **feel riskier** or **feel safer**? (Not whether it **is** riskier.)',
      buckets: [
        { id: 'riskier', label: 'Tends to feel riskier' },
        { id: 'safer', label: 'Tends to feel safer' },
      ],
      items: [
        { id: 'imposed', text: 'The shuttle was introduced by a city agency; riders had no say in its design.', bucket: 'riskier', why: 'Involuntary hazards, imposed by an institution, tend to evoke more dread than chosen ones.' },
        { id: 'chosen', text: 'Nadia chose to cycle, and picked her own route.', bucket: 'safer', why: 'A risk you choose yourself usually feels more acceptable. That doesn’t make it less likely.' },
        { id: 'many', text: 'A shuttle failure could hurt many riders at once.', bucket: 'riskier', why: 'Potentially catastrophic harms, many people at once, tend to evoke more dread.' },
        { id: 'familiar', text: 'Nadia has ridden her bike to work every day for six years.', bucket: 'safer', why: 'Familiarity tends to reassure, though it doesn’t prove safety.' },
        { id: 'new', text: 'The shuttle is new, and some effects might only show up later.', bucket: 'riskier', why: 'Unfamiliar hazards raise questions about delayed effects and the unknown, though novelty doesn’t prove danger.' },
        { id: 'control', text: 'On her bike, Nadia can brake or change route herself.', bucket: 'safer', why: 'A sense of control tends to make a hazard feel more bearable.' },
        { id: 'video', text: 'A video of a shuttle crash in another city went viral last week.', bucket: 'riskier', why: 'Vivid, memorable examples can make a hazard seem more likely, even though a video isn’t a frequency.' },
      ],
      predict: {
        prompt: 'With the same 1-in-10,000 chance, which do you think will **feel** riskier to most people?',
        options: ['Cycling', 'The shuttle', 'They’ll feel the same'],
      },
      observe: 'Every feature that pushed toward “riskier” described the shuttle: imposed, possibly catastrophic, unfamiliar, vivid. None of them changed the 1-in-10,000 chance. They change how the hazard feels, and they may reflect things people reasonably care about.',
    },
    notices: {
      type: 'compare',
      prompt: 'The city must print a notice about the shuttle. Two drafts describe the same made-up numbers. View both.',
      facts: [
        { id: 'chance', label: 'Chance of serious injury this year' },
        { id: 'unharmed', label: 'Riders unharmed, per 10,000' },
        { id: 'spotlight', label: 'What the wording puts in the spotlight' },
        { id: 'feel', label: 'How it may feel to read' },
      ],
      scenarios: [
        { id: 'safe', label: 'Draft A', values: { chance: '1 in 10,000', unharmed: '9,999', spotlight: '“9,999 in 10,000 riders finish the year **unharmed**.”', feel: 'Reassuring' } },
        { id: 'harm', label: 'Draft B', values: { chance: '1 in 10,000', unharmed: '9,999', spotlight: '“1 in 10,000 riders will be **seriously injured** this year.”', feel: 'Alarming' } },
      ],
      predict: {
        prompt: 'Which draft describes the safer shuttle?',
        options: ['Draft A', 'Draft B', 'Neither, they’re the same'],
      },
      observe: 'The numbers rows never change; only the wording and the feeling do. That’s [[framing]]: the same outcome, with a different part of it in the spotlight.',
      note: 'Made-up drafts. Whether a particular frame shifts real choices is something to test, not assume.',
    },
  },
  glossary: {
    'expected-harm': { term: 'Expected harm', def: 'A probability-weighted average of possible harms: each outcome’s severity multiplied by its chance, then added up. Like any expected value, it is a weighted average, not a prediction of what will happen.', source: { label: 'APA Dictionary of Psychology, expected value', url: 'https://dictionary.apa.org/expected-value' } },
    'dread-risk': { term: 'Dread risk', def: 'In risk-perception research, a cluster of hazard features: lack of control, dread, catastrophic potential, fatal consequences and unfair sharing of risks and benefits. The higher a hazard scores, the riskier people judge it.', source: { label: 'Slovic (1987), Perception of Risk', url: 'https://doi.org/10.1126/science.3563507' } },
    'unknown-risk': { term: 'Unknown risk', def: 'In risk-perception research, the cluster of features that make a hazard seem unknown: hard to observe, new, poorly understood and slow to show harm. Chemical technologies score particularly high on it.', source: { label: 'Slovic (1987), Perception of Risk', url: 'https://doi.org/10.1126/science.3563507' } },
    'availability-heuristic': { term: 'Availability heuristic', def: 'Judging how likely something is by how easily examples come to mind. Well-publicised events, such as plane crashes, can then seem more probable than they really are.', source: { label: 'APA Dictionary of Psychology, availability heuristic', url: 'https://dictionary.apa.org/availability-heuristic' } },
    framing: { term: 'Framing', def: 'Presenting the same facts in a way that influences how they are perceived and evaluated, for example describing outcomes as lives saved rather than lives lost. Also called the framing effect.', source: { label: 'APA Dictionary of Psychology, framing', url: 'https://dictionary.apa.org/framing' } },
    'affect-heuristic': { term: 'Affect heuristic', def: 'Using a quick feeling that something is good or bad as a guide to judging it. Slovic and colleagues describe it as part of a fast, intuitive way of sensing risk that works alongside slower analysis.', source: { label: 'Slovic et al. (2004), Risk as analysis and risk as feelings', url: 'https://doi.org/10.1111/j.0272-4332.2004.00433.x' } },
    'identity-protective-cognition': { term: 'Identity-protective cognition', def: 'The tendency to credit or dismiss claims about a danger in ways that support one’s cultural identity. Kahan and colleagues proposed it to explain why groups perceive the same risks differently.', source: { label: 'Kahan et al. (2007), Culture and Identity-Protective Cognition', url: 'https://doi.org/10.1111/j.1740-1461.2007.00097.x' } },
  },
  concepts: [
    {
      id: 'rk-odds',
      title: 'Likelihood is one ingredient',
      takeaway: 'A probability says how likely an outcome is in a defined time and exposure, not how severe it is. Everyday “risk” often includes more, and that isn’t automatically a mistake.',
      hook: 'Nadia’s friend shows her the city’s figure: the shuttle’s chance of serious injury is about the same as cycling. “So it’s equally risky,” he says. Nadia isn’t sure that settles it.',
      explain: [
        'A **probability** is the chance of an event within a defined time and exposure: “1 in 10,000 over a year of commuting”. It says how likely, not how severe.',
        '[[Expected harm|expected-harm]] combines chance and consequence. Everyday judgments of **risk** can also include uncertainty, fairness, choice and control.',
        'That isn’t automatically a mistake. People may simply mean more by “risk” than a single number captures.',
      ],
      analogy: 'A weather forecast says a 10% chance of rain. It doesn’t say whether that means a drizzle or a flood, and you’d plan differently for each.',
      visual: { panel: 0, caption: 'Probability is one input: severity and uncertainty sit beside it.' },
      sources: [{ label: 'Slovic (1987), Perception of Risk', url: 'https://doi.org/10.1126/science.3563507' }],
      example: {
        title: 'Check the numbers really compare',
        steps: [
          { text: '**Same outcome?** Both figures should count the same thing, here a serious injury, not “any incident” for one and “a hospital stay” for the other.' },
          { text: '**Same exposure and period?** Both should be per year of commuting. A per-journey figure can’t be lined up against a per-year one.' },
          { text: '**What does it leave out?** How bad the injuries are, who decided, and what’s still unknown about a brand-new system.' },
          { text: 'Only with matching numbers can Nadia ask the interesting question: why might equal chances still feel unequal?' },
        ],
      },
      check: {
        prompt: 'The shuttle and cycling each carry a 1-in-10,000 yearly chance of serious injury. What does that number alone tell Nadia?',
        options: [
          { text: 'How likely serious injury is over a year, not how bad it is or who chose it.', correct: true, feedback: 'Right. A probability measures likelihood within a defined time and exposure. Severity, fairness and control are separate.' },
          { text: 'That the two options are equally risky in every single sense that matters to her.', misconception: 'Probability is all of risk', feedback: 'They’re equally likely to cause a serious injury. But people can reasonably care about severity, choice and control too.' },
          { text: 'That anyone who feels differently about the two options is simply being irrational.', misconception: 'Feelings about risk are just errors', feedback: 'People may mean more by “risk” than one number. Caring about control or fairness isn’t automatically a mistake.' },
          { text: 'Nothing useful at all, since only feelings really matter when judging a risk.', misconception: 'Numbers are meaningless', feedback: 'That over-corrects. The probability is real information about likelihood; it just isn’t everything.' },
        ],
      },
      retry: {
        prompt: 'A leaflet says shuttle injuries are “1 in a million per trip” and cycling injuries “1 in 10,000 per year”. What should Nadia do first?',
        options: [
          { text: 'Put both on the same exposure, such as a year of commuting.', correct: true, feedback: 'Yes. Per trip and per year aren’t comparable. Hundreds of trips a year add up, so convert first.' },
          { text: 'Choose the shuttle, since one in a million is much smaller.', misconception: 'Comparing mismatched exposures', feedback: 'It looks smaller, but it’s per trip. Over hundreds of trips a year, the yearly figure could be much larger.' },
          { text: 'Ignore both of the numbers and simply go with whichever feels safer.', misconception: 'Numbers are meaningless', feedback: 'Feelings matter, but they don’t tell you how often things happen. The numbers are useful once they’re comparable.' },
          { text: 'Add the two numbers together to get the total risk.', misconception: 'Combining unlike numbers', feedback: 'Adding a per-trip and a per-year figure mixes units. First put both on the same exposure.' },
        ],
      },
      trails: [
        {
          id: 'rk-odds-lightning',
          q: 'How does 1 in 10,000 a year compare with being struck by lightning?',
          a: 'It is far more likely. The US National Weather Service estimates the chance of being struck by lightning in a given year at about 1 in 1,222,000, based on 2009–2018 averages. So a 1-in-10,000 yearly chance is roughly 120 times as likely.',
          sources: [{ label: 'US National Weather Service, How dangerous is lightning?', url: 'https://www.weather.gov/safety/lightning-odds' }],
        },
        {
          id: 'rk-odds-per-trip',
          q: 'How do I turn a per-trip risk into a per-year risk?',
          a: 'Work out the chance of getting through every trip unharmed, then take it from 1. With independent trips at 1 in a million each, 500 trips a year give 1 − 0.999999⁵⁰⁰, about **1 in 2,000** a year. For small risks, multiplying the per-trip chance by the number of trips gives nearly the same answer.',
          sources: [{ label: 'OpenStax, Introductory Statistics 2e: two basic rules of probability', url: 'https://openstax.org/books/introductory-statistics-2e/pages/3-3-two-basic-rules-of-probability' }],
        },
      ],
    },
    {
      id: 'rk-dread',
      title: 'Dread, familiarity and control',
      takeaway: 'Catastrophic, imposed, uncontrollable or unfamiliar hazards tend to feel riskier. Familiarity reassures. Neither proves safety or danger.',
      hook: 'With the numbers matched, Nadia still feels a knot in her stomach at the thought of the shuttle, and none about her bike. Before reading why, sort the features yourself.',
      activity: { id: 'features', placement: 'before-explain' },
      explain: [
        '**Dread, familiarity and control** help explain why equal probabilities can feel unequal. Catastrophic, involuntary or uncontrollable harms tend to evoke more [[dread|dread-risk]].',
        'Familiarity can feel reassuring, while an unfamiliar hazard raises questions about delayed effects or [[the unknown|unknown-risk]]. **Neither familiarity nor novelty proves safety or danger.**',
        'Memories and [[vivid examples|availability-heuristic]], like a viral crash video, can also shape how likely something seems.',
      ],
      visual: { panel: 1, caption: 'Familiarity, dread and control shape how a hazard feels.' },
      sources: [{ label: 'Slovic (1987), Perception of Risk', url: 'https://doi.org/10.1126/science.3563507' }],
      example: {
        title: 'Why the same chance feels different',
        steps: [
          { text: '**The shuttle** is imposed by an institution, new, possibly able to hurt many at once, and fresh in Nadia’s mind from that video.' },
          { text: '**The bike** is chosen, familiar for six years, and under her own control.' },
          { text: 'Each of those features pushes the shuttle toward “riskier”, even with the same 1-in-10,000 chance.' },
          { text: 'Some of these are things Nadia may reasonably care about, like who decides. Others, like the video, can distort how likely it seems.' },
        ],
      },
      check: {
        prompt: 'Why might the shuttle feel riskier to Nadia than cycling, even with the same chance of serious injury?',
        options: [
          { text: 'It’s imposed, new and potentially catastrophic.', correct: true, feedback: 'Right. Those features shape how a hazard feels without changing its probability.' },
          { text: 'Because it must really be more dangerous than cycling, or it simply wouldn’t feel that way.', misconception: 'Feelings measure frequency', feedback: 'Dread is a real signal about what people care about, but it doesn’t show how often harm happens. Here the chance was the same.' },
          { text: 'Because familiar things like her bike are genuinely safer.', misconception: 'Familiar means safe', feedback: 'Familiarity tends to reassure, but it doesn’t prove safety. Six years without an accident isn’t a probability.' },
          { text: 'There’s no reason; it’s just a random quirk of her mood.', misconception: 'Risk feelings are random', feedback: 'The pattern isn’t random. Dread, familiarity and control shape risk judgments in repeatable patterns, though their size varies by task.' },
        ],
      },
      retry: {
        prompt: 'After the viral crash video, many residents guess the shuttle crashes far more often than official records show. What best explains that?',
        options: [
          { text: 'A vivid, easily recalled example can make an event seem more common.', correct: true, feedback: 'Yes. A memorable story helps people notice a hazard, but it isn’t a frequency estimate.' },
          { text: 'The video proves the records are wrong and crashes are common.', misconception: 'A vivid case proves frequency', feedback: 'One video shows that a crash happened, not how often. A frequency needs a count over a defined exposure.' },
          { text: 'Residents are just being irrational, so their concerns can safely be ignored.', misconception: 'Feelings about risk are just errors', feedback: 'Their estimate of frequency may be off, but their concern may still reflect real values, such as trust and control.' },
          { text: 'Becoming familiar with the video made the shuttle feel safer to them.', misconception: 'Familiar means safe', feedback: 'Seeing a crash makes harm easier to recall, which tends to make it seem more likely, not less.' },
        ],
      },
      trails: [
        {
          id: 'rk-dread-911',
          q: 'Can fear of a dreaded risk push people towards a bigger one?',
          a: 'Gigerenzer analysed US traffic data for the three months after the 11 September 2001 attacks, expecting more road deaths if people drove instead of flying. His analysis suggests more Americans died on the roads by avoiding flying than the total number of passengers killed on the four fatal flights.',
          sources: [{ label: 'Gigerenzer (2004), Dread risk, September 11, and fatal traffic accidents', url: 'https://doi.org/10.1111/j.0956-7976.2004.00668.x' }],
        },
        {
          id: 'rk-dread-lethal',
          q: 'Are people good at judging how common different causes of death are?',
          a: 'Only roughly. In five experiments with 660 adults, Lichtenstein and colleagues found people overestimated small frequencies and underestimated large ones. They also exaggerated some specific causes and underestimated others, biases traced partly to how memorable or imaginable events are. Telling people to avoid the biases didn’t fix them.',
          sources: [{ label: 'Lichtenstein et al. (1978), Judged frequency of lethal events', url: 'https://doi.org/10.1037/0278-7393.4.6.551' }],
        },
      ],
    },
    {
      id: 'rk-feelings-framing',
      title: 'Feelings and frames',
      takeaway: 'An overall good or bad feeling can steer risk judgments, and different wording of the same outcome can shift choices. Translate frames back to numbers.',
      hook: 'The city’s comms team has two drafts of a shuttle notice on the table. The numbers are identical. Only one sentence differs. Does it matter which one they print?',
      activity: { id: 'notices', placement: 'before-explain' },
      explain: [
        'The **[[affect heuristic|affect-heuristic]]** uses an overall good or bad feeling as a quick cue: frightening things may seem both riskier and less beneficial. Experiments found changing that feeling could shift both judgments, especially under time pressure.',
        '**Framing** changes which comparison people notice. Draft A spotlights the unharmed; Draft B, the injured. Same outcome.',
        'Feelings can flag important consequences, but they don’t tell us how often those consequences happen.',
      ],
      sources: [
        { label: 'Finucane et al. (2000), The Affect Heuristic', url: 'https://onlinelibrary.wiley.com/doi/10.1002/%28SICI%291099-0771%28200001/03%2913%3A1%3C1%3A%3AAID-BDM333%3E3.0.CO%3B2-S' },
        { label: 'Tversky & Kahneman (1981), The Framing of Decisions', url: 'https://doi.org/10.1126/science.7455683' },
      ],
      example: {
        title: 'A classic framing result',
        steps: [
          { text: 'In a classic experiment, people chose between programmes affecting a group of 600 people at risk.' },
          { text: 'One description said a programme meant **200 people saved**. Another said the same programme meant **400 people die**.' },
          { text: 'Those describe the same outcome for 600 people. Yet choices shifted with the wording.' },
          { text: 'The lesson for Nadia’s city: translate any frame back to the same numbers, then ask what matters about the outcome.' },
        ],
      },
      check: {
        prompt: 'Draft B (“1 in 10,000 seriously injured”) alarms readers more than Draft A (“9,999 in 10,000 unharmed”). Why?',
        options: [
          { text: 'It spotlights the injured, not the unharmed.', correct: true, feedback: 'Right. Framing changes which part of the outcome gets noticed. The numbers didn’t move.' },
          { text: 'It describes a more dangerous shuttle.', misconception: 'A different frame means different facts', feedback: 'Check the numbers rows: both drafts say 1 in 10,000 injured and 9,999 unharmed. Only the spotlight moved.' },
          { text: 'Readers are bad at maths and misread the figures.', misconception: 'Framing effects are just arithmetic errors', feedback: 'Readers can get the sums right and still react differently. Framing changes what stands out, not the arithmetic.' },
          { text: 'It doesn’t really; wording can’t change how people react to exactly the same numbers.', misconception: 'Wording can’t matter', feedback: 'A classic experiment found choices shifted between “200 saved” and “400 die”, two descriptions of the same outcome.' },
        ],
      },
      retry: {
        prompt: 'In the affect-heuristic experiments, what happened when people were given information that made something feel more positive?',
        options: [
          { text: 'Judgments of its risks and its benefits could both shift together.', correct: true, feedback: 'Yes. An overall feeling can push perceived risk down and perceived benefit up at the same time, especially under time pressure.' },
          { text: 'Only its benefits changed; risk judgments stayed fixed.', misconception: 'Risk and benefit are judged separately', feedback: 'The striking finding was that both moved together. A good feeling can make something seem safer as well as more useful.' },
          { text: 'Nothing changed, since feelings don’t affect judgment.', misconception: 'Feelings don’t affect judgment', feedback: 'Changing the feeling did shift judgments. Emotion isn’t simply noise; it works as a quick cue.' },
          { text: 'People then estimated how often accidents happen more accurately.', misconception: 'Feelings measure frequency', feedback: 'A good feeling is a cue, not a count. It can flag consequences, but it doesn’t tell you how often they happen.' },
        ],
      },
      trails: [
        {
          id: 'rk-feelings-framing-600',
          q: 'What were the actual numbers in the 600-person framing experiment?',
          a: 'In Tversky and Kahneman’s problem, a disease is expected to kill 600 people. When a sure option was described as **200 saved**, 72% chose it over a gamble. When the same choice was described as **400 die**, 78% chose the gamble instead. Gains made people cautious; losses made them take risks.',
          sources: [{ label: 'Tversky & Kahneman (1981), The Framing of Decisions', url: 'https://doi.org/10.1126/science.7455683' }],
        },
        {
          id: 'rk-feelings-framing-useful',
          q: 'Are feelings about risk just a source of error?',
          a: 'Slovic and colleagues argue not. They describe a slow, analytic system that uses rules like probability, and a fast, experiential one that represents risk as a feeling. Studies suggest analytic reasoning can’t be effective unless it is guided by emotion and affect, so good decisions integrate both.',
          sources: [{ label: 'Slovic et al. (2004), Risk as analysis and risk as feelings', url: 'https://doi.org/10.1111/j.0272-4332.2004.00433.x' }],
        },
      ],
    },
    {
      id: 'rk-values',
      title: 'Disagreeing isn’t the same as being irrational',
      takeaway: 'People can share the same numbers and still choose differently because they value outcomes, fairness or control differently. Ask how likely, and what makes it matter.',
      hook: 'Nadia’s neighbour Omar reads the same figures and happily switches to the shuttle. He hates cycling in traffic and trusts the city agency. Nadia doesn’t. One of them must be wrong… right?',
      explain: [
        'Disagreement doesn’t automatically mean one side is irrational. People may share the probabilities but value different outcomes, fairness, autonomy or decision-makers, or have different information and experience.',
        'Group values, trust and [[identity|identity-protective-cognition]] shape whose warnings seem credible. **Expertise** helps when patterns are learnable and feedback is useful; confidence alone doesn’t establish accuracy.',
        'So ask two questions: **“How likely is it?”** and **“What makes this outcome matter to you?”**',
      ],
      visual: { panel: 2, caption: 'Different choices can be rational when people value outcomes differently.' },
      sources: [
        { label: 'Kahneman & Klein (2009), Conditions for Intuitive Expertise', url: 'https://doi.org/10.1037/a0016755' },
        { label: 'Kahan et al. (2007), Culture and Identity-Protective Cognition', url: 'https://doi.org/10.1111/j.1740-1461.2007.00097.x' },
      ],
      example: {
        title: 'Same numbers, two reasonable choices',
        steps: [
          { text: '**How likely?** Nadia and Omar agree: about 1 in 10,000 a year either way.' },
          { text: '**What matters to Omar?** Not cycling in traffic, and he trusts the agency running the shuttle.' },
          { text: '**What matters to Nadia?** Staying in control, and she distrusts a system she had no say in.' },
          { text: 'Their choices differ because their values differ, not because one misread the odds. Neither is shown to be irrational.' },
        ],
      },
      check: {
        prompt: 'Nadia and Omar see the same numbers but choose differently. What’s the most accurate conclusion?',
        options: [
          { text: 'They may value control, trust and comfort differently; both can be reasonable.', correct: true, feedback: 'Right. Sharing the probabilities doesn’t mean sharing the values. Different choices can both be reasonable.' },
          { text: 'One of them must simply have misunderstood what the numbers mean.', misconception: 'Disagreement means error', feedback: 'They agree on the numbers. The difference lies in what each cares about, which a probability can’t settle.' },
          { text: 'Nadia is irrational, because the shuttle is just as safe.', misconception: 'Probability is all of risk', feedback: 'It’s equally likely to injure her, but she may reasonably care about control and trust. That isn’t the same as misjudging the odds.' },
          { text: 'Omar is being reckless, because anything this new is bound to be dangerous.', misconception: 'Novel means dangerous', feedback: 'Novelty raises questions about the unknown, but it doesn’t prove danger. Omar’s choice fits his values and the numbers.' },
        ],
      },
      retry: {
        prompt: 'A shuttle engineer says, with great confidence, “Trust me, it’s safe.” When is an expert’s intuition most trustworthy?',
        options: [
          { text: 'When the field has learnable patterns and gives useful feedback on past judgments.', correct: true, feedback: 'Yes. Expertise helps when patterns are learnable and feedback is useful. With a brand-new system, that feedback may be thin.' },
          { text: 'Whenever the expert sounds very confident and has many years of experience in the field.', misconception: 'Confidence = accuracy', feedback: 'Confidence and experience alone don’t establish accuracy. What matters is whether the setting let the expert learn from feedback.' },
          { text: 'Never: an expert’s intuition is always just bias dressed up as knowledge.', misconception: 'Experts are never reliable', feedback: 'That goes too far. Expert intuition can be very good in fields with learnable patterns and useful feedback.' },
          { text: 'Only when the expert agrees with what the public already feels.', misconception: 'Trust experts who confirm us', feedback: 'Agreement with public feeling isn’t a test of accuracy. Ask whether the expert’s field allows learning from feedback.' },
        ],
      },
      trails: [
        {
          id: 'rk-values-experts',
          q: 'Why do experts and the public often rank hazards differently?',
          a: 'Partly because they mean different things by “risk”. Slovic reported that experts’ judgments track estimated annual deaths, while lay judgments also reflect features like catastrophic potential. In one comparison of 30 activities and technologies, two lay groups ranked nuclear power the riskiest; experts ranked it 20th.',
          sources: [{ label: 'Slovic (1987), Perception of Risk', url: 'https://doi.org/10.1126/science.3563507' }],
        },
        {
          id: 'rk-values-white-male',
          q: 'Why do some groups worry less about the same risks?',
          a: 'One documented pattern is the “white-male effect”: white men tend to fear various risks less than women and minorities do. In a study of 1,800 people, Kahan and colleagues found cultural worldviews shaped this effect, consistent with people crediting or dismissing dangers in ways that protect their cultural identity.',
          sources: [{ label: 'Kahan et al. (2007), Culture and Identity-Protective Cognition', url: 'https://doi.org/10.1111/j.1740-1461.2007.00097.x' }],
        },
      ],
    },
  ],
  transfer: {
    intro: 'A new situation, no shuttles. A town is debating a new battery-storage site near a primary school. Next to the same school is a busy road crossing that families have used for decades. The details are made up.',
    check: {
      prompt: 'Officials say the storage site’s yearly chance of serious harm is lower than the crossing’s, yet parents fear the site more. What’s the most careful response?',
      options: [
        { text: 'Check both figures use the same outcome and exposure, then ask what matters to parents.', correct: true, feedback: 'Right. Make the numbers comparable first, then take seriously what else parents care about, such as control, fairness and trust.' },
        { text: 'The parents’ strong fear proves the site is more dangerous than the officials claim.', misconception: 'Feelings measure frequency', feedback: 'Dread signals what people care about, not how often harm happens. The fear deserves attention, but it isn’t a count.' },
        { text: 'The crossing must be safe, since local families have used it for decades.', misconception: 'Familiar means safe', feedback: 'Familiarity reassures but doesn’t prove safety. The figures suggest the crossing may be the larger risk.' },
        { text: 'The numbers settle the question, so the worried parents are simply being irrational.', misconception: 'Disagreement means error', feedback: 'Parents may weigh imposed, unfamiliar or catastrophic harms differently. That isn’t automatically irrational.' },
      ],
    },
    retry: {
      prompt: 'A campaign poster shows one dramatic photo of a battery fire elsewhere. A leaflet gives a yearly rate per site. Which is a better guide to how often fires happen?',
      options: [
        { text: 'The rate, if it states time and exposure.', correct: true, feedback: 'Yes. A vivid image can flag consequences, but a frequency needs a count over a defined exposure.' },
        { text: 'The photo, because a real fire is stronger evidence than a statistic.', misconception: 'A vivid case proves frequency', feedback: 'The photo proves a fire happened once, somewhere. It can’t say how often fires happen per site per year.' },
        { text: 'Neither: numbers can always be spun, so the parents’ feelings are the only real guide.', misconception: 'Numbers are meaningless', feedback: 'Numbers can be framed, which is why you check their outcome and exposure. Feelings can’t tell you how often.' },
        { text: 'They’re equally good guides, since both of them are about battery fires.', misconception: 'All evidence is equal', feedback: 'They answer different questions. The photo shows what could happen; the rate estimates how often.' },
      ],
    },
  },
  recap: 'Risk is more than a probability: dread, familiarity, control, feelings and framing shape how a hazard feels, so make the numbers comparable first, then ask both how likely it is and what makes the outcome matter.',
};

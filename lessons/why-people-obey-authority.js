// Lesson: why-people-obey-authority. Schema: lesson-data.js. Registers into window.lessonData (initialised there).
window.lessonData['why-people-obey-authority'] = {
  title: 'Why people obey, through one night shift',
  minutes: 12,
  scenario: {
    name: 'Tom’s night shift',
    setup: 'Tom, 22, has just started nights at a parcel warehouse. Carla is his shift lead, Dev is the trained fire marshal, and a truck leaves at midnight whether the work is done or not. Tom, his colleagues and the warehouse are made up; the studies you’ll meet are real.',
  },
  interactives: {
    sources: {
      type: 'sorter',
      prompt: 'Why is Tom going along with it? Sort each moment by the **main source of authority** at work.',
      buckets: [
        { id: 'social', label: 'Socialisation: learned that rules and roles matter' },
        { id: 'legit', label: 'Legitimacy: they’re entitled to direct me' },
        { id: 'expert', label: 'Expertise: they know more than I do' },
        { id: 'reward', label: 'Rewards and penalties' },
      ],
      items: [
        { id: 'bonus', text: 'Tom stays an extra hour because refusing would cost him his shift bonus.', bucket: 'reward', why: 'The pull is an incentive: money he’d lose. That’s a reward-and-penalty source, separate from whether Carla is right.' },
        { id: 'marshal', text: 'During a drill, Dev says to use the east exit, not the main door. Tom does, because Dev knows the fire plan.', bucket: 'expert', why: 'Tom defers because Dev has knowledge he lacks. That’s expertise, and it applies to fire safety, not to everything Dev might say.' },
        { id: 'rota', text: 'Carla was appointed shift lead fairly and treats everyone with respect. Tom accepts that setting the rota is her call.', bucket: 'legit', why: 'Tom believes Carla is entitled to direct this. Fair, respectful treatment can strengthen that sense of legitimacy.' },
        { id: 'line', text: 'Tom stops at the yellow line without thinking. Every school and job he’s known drilled into him that posted rules are followed.', bucket: 'social', why: 'This is a habit learned through family, school and work: rules and roles help groups function.' },
        { id: 'lunch', text: 'Tom goes along with a shortcut because he doesn’t want to lose his place in the team’s lunch group.', bucket: 'reward', why: 'Penalties aren’t only money or formal punishment. Fear of exclusion and loss of belonging count too.' },
        { id: 'trainer', text: 'The forklift trainer shows Tom how to stack heavy boxes low. He copies her exactly; she’s done it for years.', bucket: 'expert', why: 'Deference to someone’s competence in a specific domain is expertise.' },
      ],
      observe: 'Four distinct sources: **socialisation**, **legitimacy**, **expertise**, and **rewards and penalties** (including approval and belonging). In real moments they often combine, but each can be present without the others.',
      note: 'Tom’s moments are illustrative. The sources come from the research the lesson cites.',
    },
    midnight: {
      type: 'stepper',
      prompt: 'Play Tom’s next few nights. Each choice is a moment where the situation pushes. Reach at least two different endings.',
      start: 'ask1',
      nodes: {
        ask1: {
          text: '11:40 pm. The truck leaves at midnight. Carla: “Skip the strap check on these two pallets. We’re out of time, and I’ll sign it off.”',
          choices: [
            { label: 'Skip the check', to: 'night2' },
            { label: 'Ask: “Is that allowed?”', to: 'asked' },
          ],
        },
        asked: {
          text: 'Carla sighs. “Technically no, but it’s my call.” On the next bay, Ravi says quietly: “I’m not skipping mine.”',
          choices: [
            { label: 'Do the check alongside Ravi', to: 'end-early' },
            { label: 'Skip it. Carla says it’s her responsibility', to: 'night2' },
          ],
        },
        night2: {
          text: 'The truck left on time and nobody noticed. Next night: “Same again, and skip the weight check too. You were fine last time.”',
          choices: [
            { label: 'Skip both. It’s just the job now', to: 'end-drift' },
            { label: 'Say: “Last night was a one-off. I won’t skip checks.”', to: 'end-late' },
          ],
        },
        'end-early': {
          text: '**Interrupted early.** Tom asked before acting, named the rule, and a peer refused alongside him. The truck left a few minutes late. Speaking early, before any commitment, was the easiest point to stop.',
        },
        'end-late': {
          text: '**Refused after a step.** Harder: having skipped once, refusing now feels like going back on the team. But it’s possible, and naming who could be hurt by an unsecured load helped Tom say it.',
        },
        'end-drift': {
          text: '**Drift.** Within a week, skipping checks is simply how the shift runs. Each step was small, urgent and “Carla’s responsibility”. Nobody ever decided to be unsafe; the routine decided for them. And Tom is still responsible for what he did.',
        },
      },
      minEndings: 2,
      observe: 'Notice what did the pushing: a **deadline**, a **small first step**, the line “**I’ll sign it off**”, and a routine that turned a safety choice into “the next task”. Notice what helped: **asking early** and a **peer who dissented**.',
      note: 'An illustrative story, not a real case.',
    },
    variations: {
      type: 'compare',
      prompt: 'Milgram ran many versions of his obedience study. Compare what the report says about a few of them, and what each can’t tell you.',
      facts: [
        { id: 'setup', label: 'What was set up' },
        { id: 'found', label: 'What was found' },
        { id: 'limit', label: 'What it can’t tell you' },
      ],
      scenarios: [
        { id: 'base', label: 'One 1963 condition', values: { setup: 'Participants believed they were giving rising shocks to a learner, up to a maximum labelled 450 volts. The shocks were simulated.', found: '26 of 40 continued to the maximum. Many showed distress.', limit: 'That 65% comes from one 40-person condition. It is not a population estimate of how many people obey any harmful order.' } },
        { id: 'peers', label: 'Peers refuse', values: { setup: 'Other people in the room refused to continue.', found: 'Much less continuation than when no one refused.', limit: 'How dissent would play out in a real workplace, war or institution, with its own history and relationships.' } },
        { id: 'other', label: 'Closer learner or a different style of command', values: { setup: 'Changes such as how close the learner was, or how directive the experimenter was.', found: 'Rates differed a lot. Across 21 conditions, proximity and directiveness were among factors associated with differences.', limit: 'Which single factor “causes” obedience. Many things varied, and interpretations are still debated.' } },
        { id: 'burger', label: 'Later partial replication', values: { setup: 'Stopped at the learner’s first clear protest, for ethical reasons.', found: 'It did not reproduce the full original procedure.', limit: 'What participants would have done past that point.' } },
      ],
      observe: 'The famous “65%” is one setting, not a law of nature. Change who’s in the room or how the order is given, and behaviour changes a lot. The situation matters, which is also why **resistance** is possible.',
      note: 'Only figures stated in the topic’s source material are shown; the other variations are described without numbers.',
    },
  },
  glossary: {
    conformity: { term: 'Conformity', def: 'Adjusting your opinions, judgments or actions to fit what other people think or do, or the norms of a group. It can be outward going-along or genuine private acceptance.', source: { label: 'APA Dictionary of Psychology, Conformity', url: 'https://dictionary.apa.org/conformity' } },
    'my-lai-massacre': { term: 'My Lai massacre', def: 'The killing of hundreds of unarmed villagers in South Vietnam by US Army soldiers of C Company on 16 March 1968. The most cited death tolls are 347 (US Army) and 504 (Vietnamese government).', source: { label: 'Wikipedia, My Lai massacre', url: 'https://en.wikipedia.org/wiki/My_Lai_massacre' } },
    dehumanisation: { term: 'Dehumanisation', def: 'Seeing or describing people as less than fully human: as animal-like, or as objects. Psychologist Nick Haslam argues it is an everyday process, not only something that happens in war or extreme conflict.', source: { label: 'Haslam (2006), Dehumanization: an integrative review', url: 'https://doi.org/10.1207/s15327957pspr1003_4' } },
    'experimental-condition': { term: 'Condition (in an experiment)', def: 'One version of a study’s set-up, which the researcher deliberately varies to see how the change affects what participants do. Comparing conditions is how researchers test what makes a difference.', source: { label: 'APA Dictionary of Psychology, Experimental condition', url: 'https://dictionary.apa.org/experimental-condition' } },
    'agentic-state': { term: 'Agentic state', def: 'Milgram’s explanation for obedience: in the presence of an authority figure, people attend only to its demands and become insensitive to their victims’ plight. Recent studies challenge it.', source: { label: 'Gonzalez-Franco et al. (2018), PLOS ONE', url: 'https://doi.org/10.1371/journal.pone.0209704' } },
    'engaged-followership': { term: 'Engaged followership', def: 'A rival account of Milgram’s results: people are prepared to harm others because they identify with their leaders’ cause and believe their actions are virtuous, not because they obey blindly.', source: { label: 'Haslam & Reicher (2017), Annual Review of Law and Social Science', url: 'https://doi.org/10.1146/annurev-lawsocsci-110316-113710' } },
  },
  concepts: [
    {
      id: 'ob-sources',
      title: 'Obedience is ordinary, and has several sources',
      takeaway: 'Obedience responds to an authority’s directive and helps groups coordinate. It draws on socialisation, legitimacy, expertise, and rewards or penalties, which are distinct even when combined.',
      hook: 'Tom’s first night. The fire alarm sounds for a drill and Dev points to the east exit. Tom goes without a second thought. An hour later Carla hands out aisle numbers, and he takes his.',
      predict: {
        prompt: 'Quick guess (no score): does Tom going along so easily show he’s “blindly obedient”?',
        options: ['Yes, following without questioning is always blind', 'Not necessarily: following can be sensible coordination', 'Only if he’s afraid of being fired'],
        reveal: 'Not necessarily. Obedience helps people coordinate: we follow traffic rules, listen to a surgeon, let a flight crew divide tasks. It isn’t automatically blind, virtuous or harmful. What matters is *why* someone follows, and *what* they’re asked to do.',
      },
      explain: [
        '**Obedience** responds to an authority’s directive. **[[Conformity|conformity]]** aligns us with a group, even without a command. The two often reinforce each other.',
        'Authority has overlapping sources. **Socialisation** teaches that rules and roles help groups function. **Legitimacy** is believing an authority is entitled to direct us. **Expertise** invites deference when we lack knowledge. And authorities can offer **rewards or penalties**, including approval, belonging and fear of exclusion.',
        'Expertise has limits: competence in one domain is not a universal right to command.',
      ],
      visual: { panel: 0, caption: 'A presenter at the front, people seated around the table: authority built into roles and settings.' },
      sources: [
        { label: 'Tyler (1997), the psychology of legitimacy', url: 'https://doi.org/10.1207/s15327957pspr0104_4' },
        { label: 'Raven (1993), the bases of power', url: 'https://doi.org/10.1111/j.1540-4560.1993.tb01191.x' },
      ],
      example: {
        title: 'Why Tom followed each instruction',
        steps: [
          { text: '**The fire exit:** Dev is trained in the building’s fire plan. Tom defers to **expertise**.' },
          { text: '**The aisles:** Carla is the appointed shift lead. Tom accepts she’s entitled to assign work: **legitimacy**.' },
          { text: 'Behind both sits **socialisation**: years of school and jobs teaching that rules and roles keep things running. And a quiet **incentive**: Tom wants to keep this job.' },
          { text: 'One moment can combine several sources. Separating them matters later, because each can fail differently. Expertise in fire safety, for instance, gives Dev no right to direct Tom’s personal life.' },
        ],
      },
      activity: { id: 'sources' },
      check: {
        prompt: 'Carla asks Tom to adjust a forklift’s brakes himself. She’s a good shift lead but not a mechanic. What’s the best way to think about it?',
        options: [
          { text: 'Her role covers assigning work, not brake expertise; that’s worth questioning.', correct: true, feedback: 'Right. Sources of authority are distinct. Legitimacy in one area, or competence in one domain, isn’t a universal right to command.' },
          { text: 'Do it. A shift lead’s authority covers everything at work.', misconception: 'Authority is unlimited', feedback: 'Tempting, because she really is in charge of the shift. But her legitimacy covers certain decisions; it doesn’t give her expertise in mechanics.' },
          { text: 'Ignore her. Following any boss is blind obedience.', misconception: 'All obedience is blind', feedback: 'Following a legitimate shift lead on rotas is ordinary coordination. The problem here is specific: the task is outside her expertise.' },
          { text: 'Do it, because Tom will be rewarded, and rewards make an order legitimate.', misconception: 'Rewards confer legitimacy', feedback: 'Rewards and legitimacy are separate sources. An incentive can make compliance more likely without making the order right.' },
        ],
      },
      retry: {
        prompt: 'Tom keeps quiet about a shortcut because he doesn’t want the team to freeze him out at lunch. Which source of influence is this?',
        options: [
          { text: 'A penalty: fear of exclusion, a social cost rather than money.', correct: true, feedback: 'Yes. Approval, status, belonging and fear of exclusion matter alongside money or formal punishment.' },
          { text: 'Expertise, because the team has done this job far longer than Tom has.', misconception: 'Every deference is expertise', feedback: 'Nothing here is about the team knowing more. Tom is avoiding a social cost, which is a penalty.' },
          { text: 'Legitimacy, because the team is entitled to direct him.', misconception: 'Group pressure = legitimacy', feedback: 'Legitimacy is believing an authority has a right to direct you. Tom isn’t granting the lunch group that; he fears its disapproval.' },
          { text: 'None, because only money and punishment count as penalties.', misconception: 'Only formal penalties count', feedback: 'Social penalties are real. Fear of exclusion can steer behaviour as strongly as a docked bonus.' },
        ],
      },
      trails: [
        {
          id: 'ob-sources-bases',
          q: 'Is there a standard list of the kinds of power one person can have over another?',
          a: 'The best known comes from John French and Bertram Raven in 1959. As Raven later summarised it, the model has six **bases of power**: reward, coercion, legitimate, expert, referent and informational (persuasion), the last added by Raven in 1965. It has since been applied to settings such as hospital infection control and patients following doctors’ advice.',
          sources: [{ label: 'Raven (1993), The bases of power: origins and recent developments', url: 'https://doi.org/10.1111/j.1540-4560.1993.tb01191.x' }],
        },
        {
          id: 'ob-sources-fair',
          q: 'Why are people more willing to follow an authority that treats them fairly?',
          a: 'Psychologist Tom Tyler found that people who see an authority as legitimate feel obliged to obey, and do so **voluntarily**. Reviewing studies of political, legal, workplace, school and family authorities, he concluded that legitimacy rests partly on what an authority can deliver and partly on people’s social relationship with it. Fair, respectful treatment is part of that relationship.',
          sources: [{ label: 'Tyler (1997), The psychology of legitimacy', url: 'https://doi.org/10.1207/s15327957pspr0104_4' }],
        },
      ],
    },
    {
      id: 'ob-situation',
      title: 'The situation pushes',
      takeaway: 'Urgency, ambiguity, distance from those affected, gradual escalation and “someone else is responsible” make obeying easier. They help explain behaviour; they don’t remove responsibility.',
      hook: 'Week three, 11:40 pm. The truck leaves at midnight. Carla says, “Skip the strap check on these two pallets. I’ll sign it off.” Tom has seconds to decide.',
      explain: [
        'Situations push too: **urgency**, **ambiguity**, **distance** from those affected, **gradual escalation**, and the sense that **someone else is responsible**. Small commitments can make refusal feel like abandoning the team. Routine can turn a morally weighty act into “the next task”.',
        'Analysing the 1968 [[My Lai massacre|my-lai-massacre]], social psychologists Kelman and Hamilton describe how authorisation, routine procedures and [[dehumanising|dehumanisation]] language can weaken moral restraints. That shifts attention from a lone “bad apple” to organisational conditions.',
        'These pressures help explain behaviour. They **do not remove responsibility**.',
      ],
      sources: [{ label: 'Kelman & Hamilton (1989), Crimes of Obedience', url: 'https://yalebooks.yale.edu/book/9780300048139/crimes-of-obedience/' }],
      example: {
        title: 'Spotting the pressures in Tom’s moment',
        steps: [
          { text: '**Urgency:** twenty minutes to the truck. No time to think it through.' },
          { text: '**“Someone else is responsible”:** “I’ll sign it off” invites Tom to hand the decision to Carla.' },
          { text: '**Distance:** whoever unloads that pallet at the other end is a stranger Tom will never see.' },
          { text: '**Small first step:** it’s only two pallets, once. That makes the next request easier to accept. Now play it out.' },
        ],
      },
      activity: { id: 'midnight' },
      check: {
        prompt: 'Why might skipping checks become “how the shift runs” without anyone deciding it should?',
        options: [
          { text: 'Gradual escalation and routine: each small step makes the next feel normal.', correct: true, feedback: 'Right. Small commitments and routine can turn a weighty choice into business as usual. That explains the drift; it doesn’t excuse it.' },
          { text: 'Because the workers must be bad people who wanted to cut corners from the start.', misconception: 'The bad-apple explanation', feedback: 'The tempting story blames character. The research shifts attention to conditions: urgency, small steps, routine and handed-off responsibility.' },
          { text: 'Because once Carla signs it off, the workers are no longer responsible.', misconception: 'Pressure removes responsibility', feedback: '“Someone else is responsible” is one of the pressures, not a fact. Situations help explain behaviour; they don’t remove responsibility.' },
          { text: 'It can’t happen; people only obey orders that are clearly given.', misconception: 'Obedience needs explicit orders', feedback: 'In the story, nobody ordered “make this routine”. Gradual steps and habit did that, which is exactly why drift is hard to notice.' },
        ],
      },
      retry: {
        prompt: 'Carla says, “Don’t worry, it’s on me.” Which situational pressure is she adding?',
        options: [
          { text: 'The sense that someone else is responsible.', correct: true, feedback: 'Yes. Handing responsibility upward is one of the classic situational pressures. It makes compliance easier, though responsibility doesn’t actually vanish.' },
          { text: 'Expertise: she’s telling him she knows more.', misconception: 'Every reassurance is expertise', feedback: 'She isn’t claiming special knowledge about straps. She’s offering to carry the responsibility, which is a different pressure.' },
          { text: 'Distance: the people affected by an unsecured load are far away.', misconception: 'Mixing up the pressures', feedback: 'Distance is about not seeing who could be harmed. “It’s on me” is about who carries responsibility.' },
          { text: 'None: reassurance removes the pressure entirely.', misconception: 'Reassurance is neutral', feedback: 'Reassurance can feel kind, but it’s doing work: it invites Tom to hand the decision to someone else.' },
        ],
      },
      trails: [
        {
          id: 'ob-situation-my-lai',
          q: 'What happened at My Lai, and was anyone held responsible?',
          a: 'On 16 March 1968, US soldiers of C Company killed hundreds of unarmed villagers in South Vietnam. It became public in November 1969, through journalist Seymour Hersh. Twenty-six soldiers were charged, but only Lieutenant William Calley was convicted. He was sentenced to life, but served about three and a half years, mostly under house arrest.',
          sources: [{ label: 'Wikipedia, My Lai massacre', url: 'https://en.wikipedia.org/wiki/My_Lai_massacre' }],
        },
        {
          id: 'ob-situation-banality',
          q: 'What did Hannah Arendt mean by “the banality of evil”?',
          a: 'Arendt used the phrase in *Eichmann in Jerusalem* (1963), on the trial of Adolf Eichmann, who organised the deportation of Jews for the Final Solution. It described the doer, not the deeds: she saw **thoughtlessness**, an inability to look at anything from another’s point of view. She did not accept that he merely followed orders, and described him acting zealously.',
          sources: [{ label: 'Stanford Encyclopedia of Philosophy, Hannah Arendt', url: 'https://plato.stanford.edu/entries/arendt/' }],
        },
        {
          id: 'ob-situation-orders-defence',
          q: 'Is “I was just following orders” ever a legal defence?',
          a: 'Not on its own, under international law. The Nuremberg Principles, adopted by the UN International Law Commission in 1950, say that acting on the orders of a government or a superior does not relieve a person of responsibility, provided a moral choice was in fact possible to them.',
          sources: [{ label: 'UN International Law Commission (1950), Nürnberg Principles', url: 'https://legal.un.org/ilc/texts/instruments/english/draft_articles/7_1_1950.pdf' }],
        },
      ],
    },
    {
      id: 'ob-milgram',
      title: 'What the famous studies do, and don’t, show',
      takeaway: 'Milgram’s 65% comes from one 40-person condition. Across variations rates changed a lot, peer dissent cut continuation sharply, and interpretations remain debated.',
      hook: 'On his break, Tom scrolls past a post: “Science proves 65% of people will hurt someone if an authority tells them to.” It cites a famous 1960s experiment.',
      explain: [
        'In Milgram’s 1963 Yale study, **26 of 40** participants in one [[condition|experimental-condition]] continued to a maximum labelled 450 volts. They believed they were shocking a learner, though the shocks were simulated. Many showed distress.',
        'That’s one staged lab situation, not proof that 65% of people obey any harmful order. Milgram’s variations produced very different rates.',
        'Why people continued is debated: handing responsibility to authority, actively supporting a valued scientific project, or trusting the experimenter. No single study settles it.',
      ],
      sources: [
        { label: 'Milgram (1963), Behavioral Study of Obedience', url: 'https://doi.org/10.1037/h0040525' },
        { label: 'Haslam & Reicher (2017), 50 years of Obedience to Authority', url: 'https://doi.org/10.1146/annurev-lawsocsci-110316-113710' },
        { label: 'Burger (2009), Replicating Milgram', url: 'https://doi.org/10.1037/a0010932' },
      ],
      example: {
        title: 'Checking the post’s claim',
        steps: [
          { text: '**Where does 65% come from?** 26 of 40 people, in one condition of one study. That’s a result about one setting, not a population estimate.' },
          { text: '**Was it the same in other versions?** No. Across 21 conditions, rates differed, with directiveness, learner proximity and peer dissent among the factors involved.' },
          { text: '**Is the explanation settled?** No. “[[Agentic state|agentic-state]]”, [[engaged followership]] and trust in the experimenter are competing accounts.' },
          { text: 'Fairer summary: “In one staged situation many people continued; changing the situation changed behaviour a lot.” Now compare the versions yourself.' },
        ],
      },
      activity: { id: 'variations' },
      check: {
        prompt: 'What does the 26-of-40 result best support?',
        options: [
          { text: 'Many continued in one staged situation; other versions gave very different rates.', correct: true, feedback: 'Right. It’s a powerful finding about a specific setting. The variations show behaviour depends heavily on the situation.' },
          { text: 'That 65% of people will obey any harmful order.', misconception: 'The 65% is a universal rate', feedback: 'That’s the common misreading. 65% is from one 40-person condition. Other conditions produced very different rates.' },
          { text: 'That participants enjoyed hurting the learner once an authority gave them permission.', misconception: 'Obedience reveals cruelty', feedback: 'Many participants showed distress. Whatever explains their continuing, it wasn’t shown to be enjoyment.' },
          { text: 'Nothing at all, since the shocks were simulated and nobody was really hurt.', misconception: 'Simulated means meaningless', feedback: 'Participants believed the shocks were real, so their choices still tell us something. The limits are about generalising, not about the study being empty.' },
        ],
      },
      retry: {
        prompt: 'In the Milgram variations, which change went with much less continuation?',
        options: [
          { text: 'Other people in the room refusing to go on.', correct: true, feedback: 'Yes. When peers refused, far fewer continued. A visible dissenter changes what feels possible.' },
          { text: 'None: obedience stayed the same whatever was changed.', misconception: 'Obedience is fixed', feedback: 'Rates varied widely across the 21 conditions. That variation is one of the most important findings.' },
          { text: 'Running the study at a more famous, more prestigious university.', misconception: 'Inventing a factor', feedback: 'That isn’t among the factors this lesson’s sources describe. The ones named are directiveness, learner proximity and peer dissent.' },
          { text: 'Paying participants a lot more money for taking part.', misconception: 'Obedience is just about money', feedback: 'Pay isn’t one of the factors described. Directiveness, proximity and peer dissent were among those associated with differences.' },
        ],
      },
      trails: [
        {
          id: 'ob-milgram-today',
          q: 'Would people still obey like this today?',
          a: 'Two later studies suggest so. In 2006 Jerry Burger took 70 adults through Milgram’s procedure only up to 150 volts, the learner’s first protest, because 79% of Milgram’s participants who passed that point went to the end. His obedience rates were only slightly lower. A 2017 study using Burger’s method also found obedience similarly high to Milgram’s.',
          sources: [{ label: 'Burger (2009), Replicating Milgram', url: 'https://doi.org/10.1037/a0010932' }, { label: 'Doliński et al. (2017), Would you deliver an electric shock in 2015?', url: 'https://doi.org/10.1177/1948550617693060' }],
        },
        {
          id: 'ob-milgram-stanford-prison',
          q: 'Didn’t the Stanford Prison Experiment show the same thing?',
          a: 'It is often taught that way: Philip Zimbardo randomly assigned students to be guards or prisoners in a mock prison, and the study was stopped after six days. But a 2019 investigation of its archives found that the guards had received precise instructions on how to treat the prisoners, and participants were almost never completely immersed. Critics now question its scientific validity.',
          sources: [{ label: 'Haslam & Reicher (2012), PLOS Biology', url: 'https://doi.org/10.1371/journal.pbio.1001426' }, { label: 'Le Texier (2019), Debunking the Stanford Prison Experiment', url: 'https://doi.org/10.1037/amp0000401' }],
        },
        {
          id: 'ob-milgram-vr',
          q: 'If the “agentic state” is disputed, how do researchers test the alternatives?',
          a: 'One 2018 study restaged Milgram’s procedure in virtual reality. Participants tried to help the learner by stressing the correct answer, and those who identified more with the science helped more, were less stressed and hesitated more before shocking. The authors read this as a refutation of the agentic state, favouring accounts such as **engaged followership**.',
          sources: [{ label: 'Gonzalez-Franco et al. (2018), PLOS ONE', url: 'https://doi.org/10.1371/journal.pone.0209704' }],
        },
      ],
    },
    {
      id: 'ob-resistance',
      title: 'Resistance is real',
      takeaway: 'Refusal is easier when an order is clearly illegitimate, affected people are visible and peers dissent. Speak early, check the rules, name who’s at risk, find allies.',
      hook: 'Next night, Carla asks the whole team to switch off the forklifts’ reversing alarms “to save time”. Tom’s stomach drops. Ravi catches his eye.',
      predict: {
        prompt: 'Quick guess (no score): what would most help Tom say no?',
        options: ['Being a naturally brave person', 'A colleague who refuses with him', 'Waiting until he’s sure everyone else will refuse'],
        reveal: 'A dissenting peer is one of the helps the research describes; in Milgram’s variations, there was much less continuation when peers refused. People vary, but no one is fated to obey, and waiting tends to let momentum build.',
      },
      explain: [
        'Refusal is easier when an order’s **illegitimacy is clear**, the **affected people are visible**, and **trusted peers dissent**.',
        'Practical moves can interrupt momentum: **speak early**, **check the law and professional ethics**, **name who may be harmed**, and **find allies**.',
        'People vary. No one is immune, and no one is fated to obey.',
      ],
      visual: { panel: 2, caption: 'A path that bends away from the line, towards a room where people can meet and talk: dissent has somewhere to go.' },
      example: {
        title: 'Tom interrupts the momentum',
        steps: [
          { text: '**Speak early:** before anyone touches a switch, Tom says, “Hang on, can we check that?”' },
          { text: '**Check the rules:** the posted safety sheet says the alarms must stay on. The order’s illegitimacy is now clear.' },
          { text: '**Name who may be harmed:** “The pickers walking behind the trucks can’t hear them coming.” The affected people are now visible.' },
          { text: '**Find allies:** Ravi says, “I’m with Tom.” With a peer dissenting, the rest of the team hesitates, and Carla drops it.' },
        ],
      },
      check: {
        prompt: 'Which situation would make it easiest for Tom to refuse an unsafe instruction?',
        options: [
          { text: 'Clear rules against it, visible victims, and a colleague refusing too.', correct: true, feedback: 'Right. Clear illegitimacy, visible victims and peer dissent are the conditions linked with easier refusal.' },
          { text: 'He’s alone, unsure of the rules, and the people affected are strangers far away.', misconception: 'Character is all that matters', feedback: 'That combination stacks the pressures against refusing: ambiguity, distance and no allies. A brave person would still find it harder.' },
          { text: 'He waits a week to see whether the instruction becomes routine.', misconception: 'Waiting makes refusal easier', feedback: 'Waiting tends to let routine and small commitments build. Speaking early is one of the moves that interrupts momentum.' },
          { text: 'None; once an authority speaks, refusal isn’t really possible.', misconception: 'Obedience is inevitable', feedback: 'Resistance is real. Even in Milgram’s variations, many refused, especially when peers did. No one is fated to obey.' },
        ],
      },
      retry: {
        prompt: 'Tom says, “If I’d been one of Milgram’s participants, I’d never have obeyed.” What’s the most accurate response?',
        options: [
          { text: 'Maybe, but no one is immune; knowing what helps you refuse matters more.', correct: true, feedback: 'Yes. People vary, but situations push hard. Practical moves like speaking early and finding allies beat assuming you’re immune.' },
          { text: 'He’s right; only weak people obey.', misconception: 'Only weak people obey', feedback: 'Rates shifted hugely across conditions, which points to the situation, not just weakness.' },
          { text: 'He’s wrong; everyone would obey in that situation.', misconception: 'Everyone is fated to obey', feedback: 'Many participants refused, and refusal rose with peer dissent. No one is fated to obey.' },
          { text: 'It doesn’t matter, because real life never resembles a laboratory experiment in any way.', misconception: 'Lab findings are irrelevant', feedback: 'Labs can’t reproduce a war or a workplace, but they isolate pressures, like peer dissent, that also matter in real life.' },
        ],
      },
      trails: [
        {
          id: 'ob-resistance-thompson',
          q: 'Did anyone at My Lai refuse, or try to stop it?',
          a: 'Yes. Helicopter pilot Hugh Thompson landed, flew a group of villagers out of a bunker, and reported the killings to his superiors as murder; his crewman Glenn Andreotta pulled a small child from a ditch. Rifleman Michael Bernhardt refused to kill civilians. In 1998 Thompson’s crew received the Soldier’s Medal, credited with saving at least 10 Vietnamese civilians.',
          sources: [{ label: 'Wikipedia, My Lai massacre', url: 'https://en.wikipedia.org/wiki/My_Lai_massacre' }],
        },
        {
          id: 'ob-resistance-one-refuser',
          q: 'Does seeing one person refuse always make others refuse too?',
          a: 'Not always. In Milgram’s variations, far fewer continued when peers refused. But in Jerry Burger’s 2006 partial replication, participants who watched a confederate refuse obeyed as often as those who saw no one refuse. A dissenter can help, but the effect is not guaranteed.',
          sources: [{ label: 'Burger (2009), Replicating Milgram', url: 'https://doi.org/10.1037/a0010932' }],
        },
        {
          id: 'ob-resistance-refuse-work',
          q: 'Can a worker legally refuse a dangerous task?',
          a: 'In the United States, sometimes. OSHA says a worker may have that right when a condition clearly risks death or serious harm, they have asked the employer to fix it where possible, they act in good faith, a reasonable person would agree, and there is no time to fix it through normal channels. Rules differ in other countries.',
          sources: [{ label: 'OSHA, Workers’ right to refuse dangerous work', url: 'https://www.osha.gov/workers/right-to-refuse' }],
        },
      ],
    },
  ],
  transfer: {
    intro: 'A new situation, away from the warehouse. Maya, a junior accountant, is asked by a director to backdate some invoices “just this once, before the auditors arrive tomorrow”.',
    check: {
      prompt: 'Which response best uses what you’ve learned?',
      options: [
        { text: 'Raise it now, check the rules, name who’s harmed, find an ally.', correct: true, feedback: 'Right. Speaking early, checking law and professional ethics, naming harm and finding allies are the moves that interrupt momentum.' },
        { text: 'Comply: the director is senior, so legally and morally the responsibility is entirely theirs.', misconception: 'Pressure removes responsibility', feedback: '“Someone else is responsible” is one of the pressures, not a fact. Seniority doesn’t remove Maya’s own responsibility.' },
        { text: 'Comply this once, then refuse if it happens again.', misconception: 'Small steps don’t count', feedback: 'A first small step is how escalation starts; refusing later feels like going back on it. Early is the easiest point.' },
        { text: 'Assume she’s powerless; obedience to a director is automatic.', misconception: 'Obedience is inevitable', feedback: 'Obedience isn’t automatic. People question, negotiate and refuse, especially with clear rules and allies.' },
      ],
    },
    retry: {
      prompt: 'Which feature of Maya’s situation most adds to the pressure to comply?',
      options: [
        { text: 'The deadline: urgency leaves little time to think.', correct: true, feedback: 'Yes. “Before the auditors arrive tomorrow” adds urgency, one of the classic situational pressures.' },
        { text: 'Being an accountant, since accountants are naturally obedient.', misconception: 'Obedience is a personality type', feedback: 'There’s no evidence here for an “obedient profession”. The pressure comes from the situation: urgency, seniority, a small first step.' },
        { text: 'Nothing; a clear request carries no pressure.', misconception: 'Requests are pressure-free', feedback: 'A request from a senior person, with a deadline and “just this once”, carries several pressures at once.' },
        { text: 'The fact that backdating is clearly legal.', misconception: 'Misreading the situation', feedback: 'Nothing suggests it’s legal, and clear illegitimacy would make refusal easier, not harder.' },
      ],
    },
  },
  recap: 'People obey because of socialisation, legitimacy, expertise and incentives, and situations push hard through urgency, small steps and handed-off responsibility; classic studies show big situational swings, not a fixed rate, and resistance is real.',
};

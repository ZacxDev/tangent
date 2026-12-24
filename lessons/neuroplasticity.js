// Lesson: neuroplasticity. Schema: lesson-data.js. Registers into window.lessonData (initialised there).
window.lessonData.neuroplasticity = {
  title: 'Neuroplasticity, through one learner',
  minutes: 10,
  scenario: {
    name: 'Priya learns the Knowledge',
    setup: 'Priya, 34, has just started training for a London taxi licence, which means memorising “the Knowledge”: a dense map of thousands of streets and landmarks. Priya is made up. The study of real taxi trainees you’ll meet along the way is not.',
  },
  interactives: {
    lab: {
      type: 'pathway-lab',
      max: 5,
      decayEvery: 2,
      levelNames: ['faded', 'faint', 'weak', 'usable', 'strong', 'automatic'],
      paths: [
        { id: 'new', label: 'New route: station → hospital', start: 1 },
        { id: 'old', label: 'Old shortcut over the bridge (now closed)', start: 4 },
        { id: 'french', label: 'School French', start: 3 },
      ],
      goals: {
        drill: {
          prompt: 'Priya’s exam includes the new route. **Each click is one week of practice on one thing.** Get the new route to “automatic” (5), and keep an eye on the other bars.',
          done: { path: 'new', atLeast: 5 },
          observe: 'Only what got practised got stronger. The paths you left alone faded week by week, not because route practice erased them but because they went unused.',
        },
        habit: {
          prompt: 'Now Priya drives on autopilot. Out of old habit she keeps taking the turn towards the closed bridge. **Practise the old shortcut for 3 weeks** and watch what happens.',
          done: { path: 'old', practicedTimes: 3 },
          observe: 'Repetition strengthened the route to a bridge that no longer exists. The lab doesn’t check whether a path is useful, and neither does plasticity: practice strengthens what’s repeated, not what’s correct. Meanwhile the new route, unused, started to fade.',
        },
      },
    },
  },
  glossary: {
    synapse: { term: 'Synapse', def: 'The tiny gap between two neurons where they communicate. One neuron sends chemicals called neurotransmitters across it to the next.', source: { label: 'NINDS, Brain Basics: The Life and Death of a Neuron', url: 'https://www.ninds.nih.gov/health-information/public-education/brain-basics/brain-basics-life-and-death-neuron' } },
    neuron: { term: 'Neuron', def: 'A nerve cell. Neurons send messages throughout the body and brain, making breathing, moving and thinking possible, and they communicate with each other across synapses.', source: { label: 'NINDS, Brain Basics: The Life and Death of a Neuron', url: 'https://www.ninds.nih.gov/health-information/public-education/brain-basics/brain-basics-life-and-death-neuron' } },
    'grey-matter': { term: 'Grey matter', def: 'Brain and spinal cord tissue that contains nerve-cell bodies and lacks myelin, the fatty coating found on white matter. It supports thinking, memory and movement.', source: { label: 'Cleveland Clinic, Gray matter', url: 'https://my.clevelandclinic.org/health/body/24831-grey-matter' } },
    hippocampus: { term: 'Hippocampus', def: 'A small, seahorse-shaped structure deep in each temporal lobe of the brain. It is central to learning and memory, including spatial memory of your surroundings.', source: { label: 'Cleveland Clinic, Hippocampus', url: 'https://my.clevelandclinic.org/health/body/hippocampus' } },
    pruning: { term: 'Pruning', def: 'The brain’s removal of weak or unused connections between neurons, following a “use it or lose it” rule, so that the important connections can grow stronger.', source: { label: 'Cleveland Clinic, Synaptic pruning', url: 'https://my.clevelandclinic.org/health/articles/synaptic-pruning' } },
    'control-group': { term: 'Control group', def: 'In a study, the group that does not get the treatment or experience being tested. Comparing it with the group that does shows whether the treatment made a difference.', source: { label: 'National Cancer Institute Dictionary, control group', url: 'https://www.cancer.gov/publications/dictionaries/cancer-terms/def/control-group' } },
    maladaptive: { term: 'Maladaptive', def: 'Describes a change that harms rather than helps. Plastic changes in the brain after amputation, for example, are thought to contribute to phantom limb pain.', source: { label: 'Flor, Nikolajsen & Jensen (2006), Phantom limb pain: a case of maladaptive CNS plasticity?', url: 'https://doi.org/10.1038/nrn1991' } },
  },
  concepts: [
    {
      id: 'np-what-changes',
      title: 'What actually changes',
      takeaway: 'Neuroplasticity is an umbrella term for the nervous system changing with experience: connections strengthen, weaken, get added or get pruned. It continues in adulthood.',
      hook: 'Week 1: someone asks Priya the way from the station to the hospital and her mind goes blank. A year later she rattles it off without thinking. Something in her nervous system changed. What, exactly?',
      predict: {
        prompt: 'Quick guess (no score): what do you picture changing?',
        options: ['She grew lots of brand-new brain cells', 'Existing connections between neurons got stronger, weaker or rearranged', 'Nothing physical. It’s all “in her mind”'],
        reveal: 'Most of what neuroplasticity describes is the second kind: connections between neurons strengthening, weakening, being added or being pruned. Whether any new neurons were made can’t be read off a brain scan, so “grew new brain cells” is a claim the usual evidence can’t support.',
      },
      visual: { panel: 0, caption: 'A single connection between two neurons: the kind of link experience can strengthen or weaken. A conceptual drawing, not a scan.' },
      explain: [
        '**Neuroplasticity** is the nervous system’s capacity to change its structure or function in response to experience, development, injury and changing demands. It’s an umbrella term, not one mechanism.',
        'At the smallest scale, activity can change **synaptic strength**: how effectively one neuron’s signal gets through to the next. [[Synapses|synapse]] can be added, reshaped, strengthened, weakened or removed. Across many cells, those adjustments tune how a whole circuit responds.',
        'It isn’t just for children. The evidence is strong that plasticity continues in adulthood, though how easily it happens varies with age, brain system, task and person.',
      ],
      analogy: 'Think of a footpath across a park: walk it every day and it becomes clear and quick, stop using it and the grass grows back. (The analogy has limits. Brains aren’t lawns, and real change depends on biology, age and the task.)',
      sources: [{ label: 'Voss et al., review of plasticity across the lifespan', url: 'https://doi.org/10.3389/fpsyg.2017.01657' }],
      example: {
        title: 'From blank to fluent, step by step (simplified)',
        steps: [
          { text: 'Priya studies the station-to-hospital route, then drives it, again and again.' },
          { text: 'Each repetition activates the [[neurons|neuron]] involved in recalling and following that route.' },
          { text: 'With repetition, communication in those circuits can become more effective: some connections strengthen, others are reshaped or dropped.' },
          { text: 'What we actually *see* is behaviour: faster, more reliable recall of that route. The neural change is inferred, because nobody can watch Priya’s synapses.' },
        ],
      },
      check: {
        prompt: 'Which description best fits what “neuroplasticity” refers to in Priya’s case?',
        options: [
          { text: 'Her nervous system adapting to experience: connections strengthen, weaken or get pruned.', correct: true, feedback: 'Right. It’s an umbrella term for experience-linked change in how neurons connect and how circuits respond. Gradual and selective, not dramatic.' },
          { text: 'Her brain rewiring itself at will, like swapping out faulty cables.', misconception: '“Rewire your brain” hype', feedback: 'The popular phrase is the trap. “Rewiring” makes gradual, selective adjustment sound like replacing wires on demand. Real change is shaped by biology and context, and isn’t fully under conscious control.' },
          { text: 'Growing a brand-new brain cell for each route she memorises.', misconception: 'Learning = new neurons', feedback: 'Plasticity mostly describes changes to existing connections. Even a change that shows up on a scan is not proof that new neurons were made.' },
          { text: 'Nothing physical. At 34 her brain is already fixed, so she’s just leaning on clever memory tricks.', misconception: 'Adult brains are fixed', feedback: 'The evidence is strong that plasticity continues in adulthood. It varies with age, task and person, but an adult brain is not set in stone.' },
        ],
      },
      retry: {
        prompt: 'A friend says, “Neuroplasticity is the one special mechanism your brain switches on when you learn.” What’s a better way to put it?',
        options: [
          { text: 'It’s an umbrella term for many kinds of change: synapse strength, which connections are kept or pruned, how circuits and networks respond.', correct: true, feedback: 'Exactly. Different mechanisms at different scales, and some changes are brief while others last when learning is repeated.' },
          { text: 'That’s right: a single switch that turns on during learning.', misconception: 'Plasticity is one mechanism', feedback: 'There’s no single switch. Plasticity covers changes at several levels, from individual synapses to whole networks, and they interact.' },
          { text: 'It only happens in childhood, so adults can’t use it.', misconception: 'Plasticity is only for children', feedback: 'Some abilities are especially sensitive to experience during childhood, but those aren’t doors that slam shut. Learning continues in adulthood, sometimes by a different route or with more effort.' },
          { text: 'It only means recovery after a brain injury.', misconception: 'Plasticity = injury recovery', feedback: 'Recovery is one of three related processes, alongside development and everyday learning. Priya’s route learning is learning-related plasticity.' },
        ],
      },
    },
    {
      id: 'np-specific',
      title: 'Practice is specific',
      takeaway: 'Change tracks what you repeatedly do. Getting better at a practised task does not show that unrelated abilities improved; transfer needs its own evidence.',
      hook: 'Two years in, Priya knows thousands of streets. Her friend teases her: “So you must be brilliant at everything now: chess, names, maths?” Before you answer, try running Priya’s practice yourself.',
      activity: { id: 'lab', goal: 'drill', placement: 'before-explain' },
      explain: [
        'The lab is a toy model of a real pattern: **change tracks what you repeatedly do.** Drilling the route strengthened the route path, not French.',
        'That’s why **transfer** (a gain spreading to other, unpractised skills) is a separate question that needs its own evidence. Getting better at a practised task does not show that unrelated abilities improved.',
        'The practical version is deliberate practice: make the target task the target. Focused, appropriately challenging attempts with feedback, on the thing you actually want to improve, are more likely to help than hoping for a general brain boost.',
      ],
      visual: { panel: 1, caption: 'More active pathways in a schematic brain. Practice tunes the circuits a task uses, not every circuit at once. A conceptual drawing.' },
      sources: [{ label: 'Woollett & Maguire (2011), London taxi trainees', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC3268356/' }],
      example: {
        title: 'The real study behind Priya',
        steps: [
          { text: 'Researchers followed real London taxi trainees learning the Knowledge. They scanned them **before** training and again about **three to four years later**.' },
          { text: 'Trainees who qualified showed increased [[grey-matter|grey-matter]] volume in the **posterior [[hippocampus]]**, along with changes in spatial-memory performance.' },
          { text: 'Trainees who didn’t qualify, and a [[control group|control-group]] who never trained, didn’t show the same brain change.' },
          { text: 'So the claim it supports is **specific**: intensive spatial learning went with a localised structural change. Not “any mental effort grows your brain”, and not a general intelligence boost.' },
        ],
      },
      check: {
        prompt: 'After qualifying, Priya takes an online IQ test. Based on the taxi study, what should you expect?',
        options: [
          { text: 'No particular prediction. The study showed a specific, spatial change, not a general intelligence boost.', correct: true, feedback: 'Right. The study’s claim is narrow: intensive spatial learning went with a localised change. An IQ gain would be transfer, and this study didn’t test for it.' },
          { text: 'A higher score, because her hippocampus grew and a bigger brain region means a smarter brain in every way.', misconception: 'A local change = a general upgrade', feedback: 'The change was in one region and went with spatial learning. Nothing in the study links it to general intelligence. A local change is not a whole-brain upgrade.' },
          { text: 'A higher score, because any sustained mental effort grows the brain and raises intelligence.', misconception: 'Any effort grows the brain', feedback: 'That is exactly the sweeping claim this study does *not* support. It found a specific change tied to intensive spatial learning, not a general effect of effort.' },
          { text: 'Nothing can be said, because brain scans tell us nothing.', misconception: 'Scans are worthless', feedback: 'Scans are indirect, but this one was informative: it followed the same people over time and compared them with non-qualifiers and controls. It supports a specific claim, just not a general one.' },
        ],
      },
      retry: {
        prompt: 'Priya wants to get better at parallel-parking her cab. Which plan best fits what plasticity research suggests?',
        options: [
          { text: 'Practise parallel parking itself: focused, slightly hard attempts with feedback on each one.', correct: true, feedback: 'Yes. Make the target task the target. Brains adapt to what they repeatedly do, so practise the actual skill with challenge and feedback.' },
          { text: 'Daily brain-training puzzles to boost her brain in general.', misconception: 'General brain training transfers', feedback: 'A reported brain change or a better puzzle score doesn’t show broad real-life gains. Puzzles mostly make you better at puzzles, while parking needs parking practice.' },
          { text: 'Learn more streets. Her brain is already “in plasticity mode”, so every other skill will improve too.', misconception: 'Plasticity spreads to every skill', feedback: 'There’s no general “plasticity mode” that upgrades everything. Change is selective and tracks the task that’s practised, as the taxi study and the lab both showed.' },
          { text: 'Nothing will help. She’s an adult and her skills are fixed by now.', misconception: 'Adult brains are fixed', feedback: 'Adults keep learning. It may take a different route or more effort than for a child, but practising a specific skill can improve it.' },
        ],
      },
      trails: [
        {
          id: 'np-specific-bus-drivers',
          q: 'Did the taxi drivers lose anything in exchange?',
          a: 'Possibly. Maguire, Woollett and Spiers (2006) compared London taxi drivers with bus drivers, who drive just as much but follow set routes. Taxi drivers had more grey matter in the mid-posterior hippocampus but less in the anterior hippocampus. They were also worse at learning new visual-spatial information. The authors suggest expert map knowledge might come at a cost.',
          sources: [{ label: 'Maguire, Woollett & Spiers (2006), London taxi drivers and bus drivers', url: 'https://doi.org/10.1002/hipo.20233' }],
        },
        {
          id: 'np-specific-retired',
          q: 'What happens after taxi drivers retire?',
          a: 'Early evidence suggests some of the change reverses. In preliminary data, retired drivers navigated London less well than working drivers and had less posterior hippocampal grey matter, though still more than retired non-drivers. On a visual memory test where working drivers score poorly, retired drivers did better. The sample was small and retirement short, so this is tentative.',
          sources: [{ label: 'Woollett, Spiers & Maguire (2009), Talent in the taxi (author copy, UCL)', url: 'https://www.fil.ion.ucl.ac.uk/Maguire/Woollett_PhilT.pdf' }, { label: 'Woollett, Spiers & Maguire (2009), Philosophical Transactions B', url: 'https://doi.org/10.1098/rstb.2008.0288' }],
        },
        {
          id: 'np-specific-place-cells',
          q: 'Why is the hippocampus linked to navigation?',
          a: 'In 1971 John O’Keefe found nerve cells in the rat hippocampus that fired whenever the animal was at one particular place in a room. Together these “place cells” form an inner map of the surroundings. In 2005 May-Britt and Edvard Moser found “grid cells” that provide a coordinate system. The three shared the 2014 Nobel Prize in Physiology or Medicine.',
          sources: [{ label: 'Nobel Prize press release (2014), Physiology or Medicine', url: 'https://www.nobelprize.org/prizes/medicine/2014/press-release/' }],
        },
      ],
    },
    {
      id: 'np-both-ways',
      title: 'Change cuts both ways',
      takeaway: 'Plasticity strengthens whatever is repeated, helpful or not; automatic routines can outlast their usefulness, and unused changes can fade.',
      hook: 'Last month the bridge on Priya’s favourite shortcut closed for good. On autopilot she keeps turning towards it anyway, then has to double back.',
      activity: { id: 'lab', goal: 'habit', placement: 'before-explain' },
      explain: [
        'Plasticity doesn’t check whether a change is helpful. **Repetition strengthens what’s repeated**, and that includes an outdated route or an unhelpful habit.',
        'Repetition can also make a behaviour more **automatic**. That frees attention for other things, but automatic routines can persist even when the outcome changes, like turning towards a closed bridge. (Much of this habit research is in animals.)',
        'It runs the other way too: changes **can fade** without continued use, and connections can be weakened or [[pruned|pruning]]. More connection isn’t automatically better. Researchers separate useful reorganisation from [[maladaptive]] change.',
      ],
      visual: { panel: 2, caption: 'Brighter and denser looks impressive, but more connection is not automatically better. A conceptual drawing, not a measurement.' },
      sources: [{ label: 'O’Hare et al., review of habit circuits', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5808988/' }],
      example: {
        title: 'Why the old turn won’t quit',
        steps: [
          { text: 'Old pattern: “Approaching the river → turn left for the bridge.” Repeated hundreds of times, it now runs automatically.' },
          { text: 'The bridge closes. The **outcome** has changed, but an automatic routine doesn’t update just because the facts did.' },
          { text: 'What changes it is the same process that built it: repeated practice of the new turn. Meanwhile the old one, no longer used, can fade.' },
          { text: 'Expect that to take repetition, not one decision. Change is gradual and selective, and plasticity isn’t under simple conscious control.' },
        ],
      },
      check: {
        prompt: 'Priya has turned towards the closed bridge so often that it’s automatic. What does that show about plasticity?',
        options: [
          { text: 'Repetition strengthens what is repeated, helpful or not, so unhelpful patterns get reinforced too.', correct: true, feedback: 'Exactly. The unhelpful habit is itself evidence of plasticity at work. It just worked on the wrong target.' },
          { text: 'Her brain must have stopped being plastic.', misconception: 'Bad habits mean no plasticity', feedback: 'It’s the opposite. The habit exists *because* repetition changed her. Plasticity built the automatic turn.' },
          { text: 'Plasticity always improves things, so this must be a willpower problem rather than a brain problem at all.', misconception: 'Plasticity is always beneficial', feedback: 'Plasticity isn’t automatically beneficial. Change can be useful, neutral or maladaptive, and repetition reinforces unhelpful patterns as readily as helpful ones.' },
          { text: 'The habit is permanent, because a strong pathway can never weaken.', misconception: 'Strong = permanent', feedback: 'Connections can weaken or be pruned, and changes may fade without use. Practising the new turn while the old one goes unused is how it shifts, gradually.' },
        ],
      },
      retry: {
        prompt: 'In the lab, paths Priya didn’t practise lost strength week by week. What real pattern does that illustrate?',
        options: [
          { text: 'Changes can fade without use: plasticity weakens connections as well as strengthening them.', correct: true, feedback: 'Right. Use matters both ways: repetition can make change more durable, and disuse can let it fade.' },
          { text: 'Practising one skill actively erases the others.', misconception: 'Learning one thing deletes another', feedback: 'In the lab, paths faded from disuse over time, not because route practice wiped them. The evidence here doesn’t say learning one thing deletes another.' },
          { text: 'Once something is learned it stays forever, so the fading was just a quirk of the toy model.', misconception: 'Learning is permanent', feedback: 'The fading wasn’t a quirk. Some changes are brief, and changes can fade without continued use. Durable change usually comes from learning that is repeated and retained.' },
          { text: 'Unused paths fading proves the brain is running out of space.', misconception: 'The brain has a fixed capacity', feedback: 'Nothing in this evidence is about running out of room. The toy model only shows that unused changes can fade.' },
        ],
      },
    },
    {
      id: 'np-evidence',
      title: 'What the evidence can — and can’t — say',
      takeaway: 'A brain scan is an indirect measure. Before believing a “rewires your brain” claim, ask: improved at what, compared with whom, and did it last?',
      hook: 'An ad appears on Priya’s phone: “**Brain scans prove** our app rewires your brain! Ten minutes a day for a sharper mind.” She’s tempted.',
      explain: [
        'A brain scan is an **indirect measure** of tissue, not a photograph of particular synapses. On its own, a scan difference doesn’t tell you what changed microscopically, whether it **caused** better performance, or whether it helps in another area of life.',
        'Study design matters. Comparing experts with beginners at one moment can’t separate “training changed the brain” from “people who already differed were more likely to become experts”. Following the **same people over time**, with a comparison group, is far more informative. That’s what made the taxi study unusual.',
        'So for any “rewires your brain” claim, ask three questions. **Improved at what**: the trained task, or untrained ones? **Compared with whom?** **Did it last?**',
      ],
      sources: [
        { label: 'Woollett & Maguire (2011)', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC3268356/' },
        { label: 'Voss et al., review', url: 'https://doi.org/10.3389/fpsyg.2017.01657' },
      ],
      example: {
        title: 'Run the ad through the three questions',
        steps: [
          { text: '**What did the scan show?** At most, a difference in some brain region. That’s indirect: it doesn’t show what changed, or that it made anyone sharper.' },
          { text: '**Compared with whom?** If app users were only scanned once, or simply compared with non-users, the difference could have been there before the app. A before-and-after design with a comparison group, like the taxi study, is stronger.' },
          { text: '**Improved at what?** Getting better at the app’s own game shows task learning. “A sharper mind” needs gains on untrained, everyday tasks, and those gains should last.' },
          { text: 'Verdict: a reported brain change doesn’t prove that an app delivers broad life improvements. That doesn’t make it impossible, just not shown by this evidence.' },
        ],
      },
      check: {
        prompt: 'Which piece of evidence would most strengthen the app’s “sharper mind” claim?',
        options: [
          { text: 'Users improve on untrained, everyday memory tasks compared with a similar group who didn’t use the app, and the gains last at follow-up.', correct: true, feedback: 'Yes. That answers all three questions: improved at what (untrained tasks), compared with whom (a similar group), and did it last (follow-up).' },
          { text: 'A brain scan showing a region looks different in app users.', misconception: 'A scan difference proves a benefit', feedback: 'A scan difference doesn’t show what changed microscopically, whether it caused better performance, or whether it helps in daily life. It could even have been there before the app.' },
          { text: 'Users’ scores in the app’s own game rise sharply over a month.', misconception: 'Task improvement = transfer', feedback: 'That shows people got better at the game, which is task learning. A “sharper mind” is a claim about untrained tasks, and that needs separate evidence.' },
          { text: 'Thousands of five-star reviews from people who feel sharper.', misconception: 'Feeling better = measured improvement', feedback: 'How people feel is worth knowing, but it isn’t a measure of improvement on untrained tasks, and there’s no comparison group. It can’t separate an app effect from expectation.' },
        ],
      },
      retry: {
        prompt: 'Imagine a study that scans 30 professional pianists and 30 non-musicians **once** and finds differences in motor areas. What can it conclude?',
        options: [
          { text: 'The groups differ, but it can’t show that piano training caused the difference. People who already differed might be more likely to become pianists.', correct: true, feedback: 'Right. A one-time comparison can’t separate training from selection. You’d need to follow the same people over time, with a comparison group, as the taxi study did.' },
          { text: 'Piano training caused the difference.', misconception: 'A one-time comparison proves cause', feedback: 'Tempting, but a single snapshot can’t tell training apart from pre-existing differences. That’s exactly why the taxi study scanned trainees *before* and after.' },
          { text: 'Nothing at all, because brain scans are meaningless.', misconception: 'Scans are worthless', feedback: 'That over-corrects. The scans show the groups differ, which is real information. What a single snapshot can’t show is the cause.' },
          { text: 'Learning piano will raise anyone’s general intelligence.', misconception: 'A local change = a general upgrade', feedback: 'That leaps from a difference in motor areas to a general effect on intelligence. Neither the cause nor any broad benefit has been shown.' },
        ],
      },
    },
  ],
  transfer: {
    intro: 'A new situation. No taxis this time.',
    check: {
      prompt: 'Your aunt, 62, wants to learn Spanish but says: “There’s no point. The brain stops changing after childhood.” Which reply best fits the evidence?',
      options: [
        { text: 'Learning continues in adulthood. Plasticity persists, though her route and effort may differ from a child’s and results vary. Regular, focused practice of Spanish itself is the thing to bet on.', correct: true, feedback: 'Yes. That combines all four ideas: adult brains change, practice is specific, and it takes repetition. You’re also honest that results vary and aren’t guaranteed.' },
        { text: 'She’s right. Sensitive periods are doors that slam shut after childhood.', misconception: 'Sensitive periods are absolute', feedback: 'Some learning is easier during sensitive periods, but these aren’t universal doors that slam shut. Learning continues later, though the route, effort and attainable outcome may differ.' },
        { text: 'She’s completely wrong. Neuroplasticity means she can rewire her brain to fluency in a few months if she really believes it.', misconception: 'Plasticity is unlimited and under conscious control', feedback: 'Plasticity explains why learning is possible. It doesn’t promise that a change is easy, fast, lasting or under conscious control.' },
        { text: 'She should do brain-training games first to make her brain more plastic, then start Spanish.', misconception: 'A general brain boost comes first', feedback: 'There’s no evidence here that games prime the brain for other learning, and practice is specific. Spanish practice is what tunes Spanish.' },
      ],
    },
    retry: {
      prompt: 'After a stroke, a neighbour’s arm movement improves over months of rehab. A friend says, “Plasticity means he’ll get it all back.” What’s the most accurate view?',
      options: [
        { text: 'Rehab gives repeated, task-relevant practice that may help the brain adapt, but recovery varies with the injury and the person, so full restoration isn’t guaranteed.', correct: true, feedback: 'Right. Plasticity is one part of recovery, not a promise of complete restoration, and practice that targets the task matters.' },
        { text: 'Yes. Plasticity guarantees a full recovery with enough effort.', misconception: 'Plasticity guarantees recovery', feedback: 'Recovery after stroke is variable. Plasticity may support regained function, but it doesn’t guarantee it.' },
        { text: 'No. Adult brains can’t reorganise, so the improvement must be luck.', misconception: 'Adult brains are fixed', feedback: 'After injury the brain may recruit or adapt circuits, and adult plasticity is well supported. The improvement is plausibly linked to rehab, but how much recovery is possible varies.' },
        { text: 'Any exercise will do. It doesn’t need to involve the arm.', misconception: 'Practice needn’t be specific', feedback: 'Rehabilitation works by giving repeated, task-relevant experience. Practice is specific in recovery as well as in learning.' },
      ],
    },
  },
  recap: 'Your brain changes in response to what you repeatedly do — strengthening, weakening and pruning connections — but that change is specific to the practised task, can lock in bad habits as readily as good ones, and a brain scan or app ad is not proof of broad improvement.',
};

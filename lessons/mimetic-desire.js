// Lesson: mimetic-desire. Schema: lesson-data.js. Registers into window.lessonData (initialised there).
window.lessonData['mimetic-desire'] = {
  title: 'Mimetic desire, through one new job',
  minutes: 10,
  scenario: {
    name: 'Nadia’s new studio job',
    setup: 'Nadia, 27, has just joined a small design studio. Two desks over sits Theo, the senior designer everyone admires. Over the next year, watch how what Nadia **wants** changes, and who it changes around. Nadia and Theo are made up. The theory you’ll use on them is [[René Girard’s|rene-girard]].',
  },
  interactives: {
    path: {
      type: 'stepper',
      prompt: 'Walk Nadia through a few months. At each step, pick what happens and see where the path leads. **Reach two different endings.**',
      predict: {
        prompt: 'Before you start: which situation do you think is most likely to turn a model into a rival?',
        options: ['A famous model you’ll never meet', 'A nearby model, and a prize only one person can win', 'Any model, sooner or later'],
      },
      start: 'start',
      nodes: {
        start: {
          text: 'Nadia admires someone and starts wanting what they want. Who is the model?',
          choices: [
            { label: 'A famous designer she follows online', to: 'distant' },
            { label: 'Theo, two desks over', to: 'near' },
          ],
        },
        distant: {
          text: '**Inspiration.** She copies the famous designer’s palettes and reads every interview, and her work improves. They will never compete for the same prize, so the model stays a guide. (An external mediator.)',
        },
        near: {
          text: 'Theo is close enough that they reach for the same things. What are they both wanting now?',
          choices: [
            { label: 'Good projects, which the studio has plenty of', to: 'plenty' },
            { label: 'The one team-lead job that’s opening up', to: 'scarce' },
          ],
        },
        plenty: {
          text: '**Shared enthusiasm.** They both get good projects, swap ideas and sometimes team up. Imitation without rivalry: being close didn’t turn Theo into a rival on its own.',
        },
        scarce: {
          text: 'Both apply for the one team-lead job. Each sees the other working late on the application. How does each read that?',
          choices: [
            { label: 'As proof the job is worth even more', to: 'escalate' },
            { label: 'As a cue to step back and ask why I want it', to: 'reflect' },
          ],
        },
        escalate: {
          text: '**Rivalry.** Each one’s ambition makes the other want the job more. The model has become an obstacle, and beating him starts to matter more than the job.',
        },
        reflect: {
          text: '**Cooled down.** Nadia asks herself: would I want this as much if Theo didn’t? The answer proves nothing either way, but the pause lets her weigh her own reasons.',
        },
      },
      minEndings: 2,
      observe: 'Rivalry appeared on one kind of path only: a **near** model, a **scarce** prize, and each reading the other’s wanting as proof of value. A distant model or a plentiful prize led somewhere else.',
      note: 'Nadia, Theo and every path here are illustrative, not data. Girard describes a possible pattern, not a fixed outcome.',
    },
  },
  glossary: {
    'rene-girard': { term: 'René Girard', def: 'A French-born thinker (1923–2015) who taught at several US universities, Stanford among them. He began as a literary critic and built a wider theory of imitation, rivalry and violence.', source: { label: 'Internet Encyclopedia of Philosophy, René Girard', url: 'https://iep.utm.edu/girard/' } },
    'cervantes': { term: 'Cervantes', def: 'Miguel de Cervantes, author of Don Quixote. Girard read Quixote’s copying of the fictional knight Amadis of Gaul as a clear case of desire borrowed from a distant model.', source: { label: 'Internet Encyclopedia of Philosophy, René Girard', url: 'https://iep.utm.edu/girard/' } },
    'game-theory': { term: 'Game theory', def: 'The study of how the interacting choices of people or firms produce outcomes, which none of them may have intended.', source: { label: 'Stanford Encyclopedia of Philosophy, Game Theory', url: 'https://plato.stanford.edu/entries/game-theory/' } },
    'scapegoating': { term: 'Scapegoating', def: 'A group uniting against a single victim it blames for its conflicts. In Girard’s theory this restores peace, and he argued it lies at the origin of religion, ritual and culture.', source: { label: 'Internet Encyclopedia of Philosophy, René Girard', url: 'https://iep.utm.edu/girard/' } },
  },
  concepts: [
    {
      id: 'md-triangle',
      title: 'Wanting through someone else',
      takeaway: 'Mimetic desire is Girard’s claim that a model can make an object seem worth wanting. Desire becomes a triangle: subject, model, object.',
      hook: 'Nadia’s first week. She has never given the studio’s big bike-brand account a thought. Then at lunch she watches Theo talk about it, lit up. By Friday she catches herself hoping she’ll get to work on it.',
      predict: {
        prompt: 'Quick guess (no score): what most changed how Nadia feels about the account?',
        options: ['She learned new facts about the work', 'She saw someone she admires wanting it', 'Pure coincidence'],
        reveal: 'Nothing about the account itself changed that week. What changed is that Nadia watched someone she admires want it. Girard called this pattern **mimetic desire**: other people can teach us what seems worth wanting. It’s one possible reading; her own curiosity may play a part too.',
      },
      explain: [
        'René Girard, a French-born literary critic, noticed a pattern in novels by [[Cervantes|cervantes]], Stendhal, Proust and others. In many of them, characters don’t want things purely on their own: a **subject** wants an **object** because a **model** makes it seem desirable.',
        'So desire looks less like a straight line from person to thing and more like a **triangle**: Nadia, the account, and Theo. The claim is about imitating someone’s *wanting*, not just copying how they act.',
        'Treat it as a **lens**, not a law. Girard’s evidence came from reading literature, which illustrates the idea but doesn’t show how common it is in everyday life.',
      ],
      analogy: 'Think of a restaurant with a queue outside. The queue doesn’t change the food, but it changes how much you want to eat there. Theo’s enthusiasm is the queue.',
      visual: { panel: 0, caption: 'One person watches another through a mirror-like pane: noticing what someone else is looking at.' },
      sources: [
        { label: 'Girard, Deceit, Desire, and the Novel (Johns Hopkins)', url: 'https://www.press.jhu.edu/books/title/1414/deceit-desire-and-novel' },
        { label: 'Internet Encyclopedia of Philosophy: René Girard', url: 'https://iep.utm.edu/girard/' },
      ],
      example: {
        title: 'Draw Nadia’s triangle',
        steps: [
          { text: '**Subject**: the person doing the wanting. Here, that’s Nadia.' },
          { text: '**Object**: the thing wanted. The bike-brand account.' },
          { text: '**Model**: the person whose desire points the way. Theo, whose visible enthusiasm made the account seem worth having.' },
          { text: 'Now ask about the line from model to subject: without Theo’s enthusiasm, would Nadia want the account as much? It’s a good prompt for reflection, not a test that proves anything.' },
        ],
      },
      check: {
        prompt: 'What does mimetic desire add beyond saying “Nadia copied Theo”?',
        options: [
          { text: 'Theo shaped *what* Nadia wants, not just how she acts.', correct: true, feedback: 'Right. Copying a method is ordinary imitation. Girard’s claim is that a model can make the object itself seem desirable, which is why desire is drawn as a triangle.' },
          { text: 'Nothing. It’s just a fancy name for copying someone’s behaviour.', misconception: 'Mimetic desire = copying actions', feedback: 'Tempting, since both involve imitation. But copying Theo’s fonts would be imitating an action. The theory is about borrowing the *wanting*: the account seemed valuable because Theo valued it.' },
          { text: 'It proves Nadia has no real preferences of her own.', misconception: 'Borrowed desire means no self', feedback: 'That overreaches. A model can be one influence among several, and Nadia’s curiosity and skills still count. The theory highlights social influence; it doesn’t erase the person.' },
          { text: 'It shows the account is objectively the best work in the studio.', misconception: 'Desirability lives in the object', feedback: 'It’s the reverse: nothing about the account changed that week. Its appeal rose because of who wanted it, not because of new facts about the work.' },
        ],
      },
      retry: {
        prompt: 'Nadia’s flatmate takes up bouldering after watching a climber she admires enjoy it. What would mimetic desire highlight, and what wouldn’t it prove?',
        options: [
          { text: 'The climber as a possible model of desire; not that imitation was the only cause.', correct: true, feedback: 'Exactly. The lens points at the model. Curiosity, access and earlier interests could matter too, and the theory alone can’t rule them out.' },
          { text: 'It proves she took up bouldering only to copy the climber, since that’s what the theory predicts.', misconception: 'A lens proves the cause', feedback: 'A lens suggests where to look; it doesn’t settle why someone acts. Plenty of other causes fit the same story.' },
          { text: 'Nothing, because the theory only applies to characters in novels.', misconception: 'It’s only about literature', feedback: 'Girard built it from novels, but it is applied to everyday life too. The honest caveat is about evidence: novels illustrate the idea without measuring how common it is.' },
          { text: 'That bouldering must be objectively worth doing.', misconception: 'Desirability lives in the object', feedback: 'The theory says nothing about an activity’s true worth. It’s about how a model can make something *seem* worth wanting.' },
        ],
      },
      trails: [
        {
          id: 'md-triangle-quixote',
          q: 'Which novel gave Girard his clearest example?',
          a: 'Cervantes’s *Don Quixote*. Quixote becomes a knight errant by copying Amadis of Gaul, a hero of chivalric romance. Because they belong to different worlds and never meet, they can’t become rivals: Girard called this external mediation. Sancho Panza’s wish to govern an island is borrowed, in turn, from Quixote.',
          sources: [{ label: 'Internet Encyclopedia of Philosophy, René Girard', url: 'https://iep.utm.edu/girard/' }],
        },
        {
          id: 'md-triangle-brain',
          q: 'Do other people’s opinions change how much we value things?',
          a: 'Experiments suggest they can. In a 2010 brain-imaging study, people learned what two “expert” reviewers thought of pieces of music. Agreeing with the experts activated the ventral striatum, a reward-related region, and social influence was linked to how strongly it responded when people later received the music.',
          sources: [{ label: 'Campbell-Meiklejohn et al. (2010), How the opinion of others affects our valuation of objects', url: 'https://doi.org/10.1016/j.cub.2010.04.055' }],
        },
      ],
    },
    {
      id: 'md-mediators',
      title: 'Distant models and near ones',
      takeaway: 'A distant model (external mediator) can inspire without competing. A near one (internal mediator) can reach for the same things, so rivalry becomes possible.',
      hook: 'Nadia now has two models. One is a famous designer she follows online and will never meet. The other is Theo, two desks away, who works for the same few clients she does.',
      explain: [
        'Girard named two kinds of model. An **external mediator** is distant or out of reach, like a celebrity. You can admire and copy them, but you’ll never compete with them for the same prize.',
        'An **internal mediator** is close: a colleague, a sibling, a friend in your field. Because you can reach for the same things, **rivalry becomes possible**.',
        'Imitation isn’t bad in itself. It teaches, inspires and helps people coordinate. Trouble is more likely when people close enough to compete want the **same scarce thing**.',
      ],
      analogy: 'A distant model is like a lighthouse: it shows you the way and never races you to the harbour. A near model is a fellow sailor heading for the same single mooring.',
      sources: [{ label: 'Internet Encyclopedia of Philosophy: René Girard', url: 'https://iep.utm.edu/girard/' }],
      example: {
        title: 'Sort Nadia’s two models',
        steps: [
          { text: 'The famous designer: Nadia copies her colour palettes and admires her career. They will never compete for a job, so she is an **external mediator**.' },
          { text: 'Theo: Nadia wants projects like his, at the same studio, for the same clients. He is an **internal mediator**.' },
          { text: 'So far both are simply teachers. What can change that is a prize there is only one of. Try it yourself next.' },
        ],
      },
      activity: { id: 'path' },
      check: {
        prompt: 'Which of Nadia’s models is more likely to become her rival, on Girard’s account?',
        options: [
          { text: 'Theo, who is near enough to compete for the same scarce things.', correct: true, feedback: 'Right. An internal mediator is near enough to compete with. The famous designer is out of reach, so admiration can’t easily turn into rivalry.' },
          { text: 'The famous designer, because Nadia admires her more than anyone and copies her work most closely.', misconception: 'Rivalry tracks admiration', feedback: 'Admiration alone doesn’t create rivalry. What matters is whether you can reach for the same prize, and Nadia and the famous designer never will.' },
          { text: 'Neither, because imitating a model is always healthy learning.', misconception: 'Imitation is always harmless', feedback: 'Imitation often is healthy: it teaches and inspires. But Girard’s point is that a near model chasing the same scarce thing can also become an obstacle.' },
          { text: 'Both equally, because any model eventually turns into a rival.', misconception: 'Every model becomes a rival', feedback: 'The activity showed otherwise. A distant model, or a prize with plenty to go round, led to inspiration or shared enthusiasm, not rivalry.' },
        ],
      },
      retry: {
        prompt: 'In Girard’s vocabulary, what makes Theo an “internal” mediator for Nadia?',
        options: [
          { text: 'He’s near enough to compete with her for the same things.', correct: true, feedback: 'Yes. “Internal” is about nearness: close enough to want and compete for the same things. A distant or unattainable model is external.' },
          { text: 'He’s a model she has absorbed so deeply she no longer notices him.', misconception: 'Internal = unconscious', feedback: 'It sounds plausible, but the term is about distance, not awareness. An internal mediator is near enough to compete with; an external one is out of reach.' },
          { text: 'She secretly disliked him from the start.', misconception: 'Rivalry starts with dislike', feedback: 'In Girard’s pattern the story usually starts with admiration, not dislike. Closeness plus a shared, scarce goal is what makes rivalry possible.' },
          { text: 'He’s the more skilled designer of the two.', misconception: 'Skill makes the mediator', feedback: 'Skill is why Nadia admires him, but the famous designer is skilled too and is external. The difference is distance: whether they can compete for the same things.' },
        ],
      },
      trails: [
        {
          id: 'md-mediators-neighbours',
          q: 'Does it sting more when people near you get ahead?',
          a: 'One study suggests so. Economist Erzo Luttmer found that, at the same income, people whose neighbours earned more reported lower happiness. The evidence pointed to people caring about their relative position, “lagging behind the Joneses”, and not only about their own consumption.',
          sources: [{ label: 'Luttmer (2005), Neighbors as negatives', url: 'https://doi.org/10.1093/qje/120.3.963' }],
        },
        {
          id: 'md-mediators-metaphysical',
          q: 'What did Girard mean by “metaphysical desire”?',
          a: 'In Girard’s account, desire can shift from wanting what the model has to wanting to *be* the model. He called this metaphysical desire, and linked it to resentment of the very person admired.',
          sources: [{ label: 'Internet Encyclopedia of Philosophy, René Girard', url: 'https://iep.utm.edu/girard/' }],
        },
      ],
    },
    {
      id: 'md-rivalry',
      title: 'When the model becomes an obstacle',
      takeaway: 'In rivalry each person reads the other’s wanting as proof of value, so desire can escalate. The comparison can come to matter more than the prize.',
      hook: 'Six months on, the team-lead job opens. Nadia and Theo both apply. Neither of them ever talked about leading a team before. Now each stays late and watches the other’s every move.',
      predict: {
        prompt: 'Quick guess (no score): as the contest heats up, what happens to how much each of them wants the job?',
        options: ['It goes up', 'It goes down', 'It stays the same'],
        reveal: 'On Girard’s reading it tends to go **up**. Each treats the other’s effort as evidence the job is valuable, which feeds their own effort, which the other reads the same way. That’s an interpretation of the pattern, not a measurement of these two.',
      },
      explain: [
        'In rivalry the model becomes a **model and an obstacle** at once. Theo still shows Nadia what seems worth wanting, and now he also stands in her way.',
        'The loop is **reciprocal**: each person’s wanting depends partly on the other’s, so it can escalate. [[Game theory|game-theory]] has a similar idea of choices feeding back, but that analogy doesn’t make Girard’s account a tested law.',
        'Over time the object can matter **less than the comparison**. The contest becomes about beating Theo, not about leading a team.',
      ],
      analogy: 'It’s like two bidders at an auction who stop looking at the painting and start looking at each other. Each raised paddle makes the other’s next bid feel more necessary.',
      visual: { panel: 1, caption: 'Two figures reach for the same glowing object from either side of the pane: shared wanting turning into a contest.' },
      example: {
        title: 'Trace the escalation',
        steps: [
          { text: 'Week 1: Theo mentions he’s applying. Nadia reads that as a sign the job is worth having, and applies too.' },
          { text: 'Week 2: Theo sees Nadia polishing her portfolio. To him, her effort confirms the job matters. He starts staying late.' },
          { text: 'Week 3: Nadia notices the late nights and doubles down. Neither has learned anything new about the job itself. Only the rival’s behaviour changed.' },
          { text: 'Week 4: asked why she wants it, Nadia talks more about Theo than about leadership. The comparison has eclipsed the object. (An illustration of the pattern, not evidence that all ambition works this way.)' },
        ],
      },
      check: {
        prompt: 'Nadia and Theo now each want the job more than ever, though neither cared before. How would mimetic desire interpret that?',
        options: [
          { text: 'Each reads the other’s pursuit as proof the job matters.', correct: true, feedback: 'Yes. Reciprocal imitation of desire can escalate a contest. It’s a possible interpretation of the pattern, not a diagnosis of what is going on inside either of them.' },
          { text: 'Each has quietly discovered new facts showing that the job is objectively better than they thought.', misconception: 'Desirability lives in the object', feedback: 'Look back at the example: nothing new was learned about the job. What changed was how each one read the other’s effort.' },
          { text: 'It proves that both of them are deeply insecure people.', misconception: 'Using the lens to diagnose motives', feedback: 'The lens describes a pattern; it can’t diagnose character or prove anyone’s motives. Using it that way stretches the theory past what it can support.' },
          { text: 'Rivalry like this can only grow out of disliking each other.', misconception: 'Rivalry starts with dislike', feedback: 'In this pattern rivalry grows out of admiration and shared wanting. Nadia started by looking up to Theo; the rivalry came from both chasing one scarce prize.' },
        ],
      },
      retry: {
        prompt: 'Which sign best suggests that, for Nadia, the comparison now matters more than the job?',
        options: [
          { text: 'She talks more about beating Theo than about what leading a team involves.', correct: true, feedback: 'Right. When the rival dominates the story and the prize fades from view, the comparison has taken over. That’s the shift Girard describes.' },
          { text: 'She spends evenings reading up on what a team lead actually does all day.', misconception: 'Interest in the prize = rivalry', feedback: 'That’s attention to the job itself, the opposite of the shift. Curiosity about the role suggests the prize still matters on its own terms.' },
          { text: 'She applied for the job at all.', misconception: 'All ambition is mimetic rivalry', feedback: 'Applying for a job is ordinary ambition. The theory doesn’t claim all ambition is rivalry; the tell is when the rival eclipses the prize.' },
          { text: 'Theo happens to be an excellent designer.', misconception: 'The model’s skill shows rivalry', feedback: 'Theo’s skill is why Nadia admired him in the first place. It says nothing about whether the comparison has eclipsed the job.' },
        ],
      },
      trails: [
        {
          id: 'md-rivalry-dollar-auction',
          q: 'Is there a game where two rivals keep escalating past any sense?',
          a: 'Martin Shubik’s 1971 *dollar auction*. A dollar goes to the highest bidder, but the second-highest bidder pays their bid too. Each time, the trailing bidder can cut their loss by bidding a little more, so bidding can climb past the dollar itself, and nothing in the rules makes it stop.',
          sources: [{ label: 'Shubik (1971), The dollar auction game', url: 'https://doi.org/10.1177/002200277101500111' }],
        },
        {
          id: 'md-rivalry-winners-curse',
          q: 'Why do auction winners so often overpay?',
          a: 'It’s called the *winner’s curse*. When an item’s value is uncertain but ends up the same for every bidder, the winning bid can easily exceed it. Richard Thaler describes a classroom auction of a jar of coins where the average bid is below the jar’s value but the winning bid is above it.',
          sources: [{ label: 'Thaler (1988), Anomalies: the winner’s curse', url: 'https://doi.org/10.1257/jep.2.1.191' }, { label: 'Nobel Prize in Economic Sciences 2020, press release', url: 'https://www.nobelprize.org/prizes/economic-sciences/2020/press-release/' }],
        },
      ],
    },
    {
      id: 'md-limits',
      title: 'A lens, not a law',
      takeaway: 'Mimetic desire is an influential interpretive lens, but its broad claims are contested. Use it to ask who models a desire, not to diagnose people.',
      hook: 'Nadia reads about Girard and gets excited. “It explains everything!” she tells a friend. “My job, my clothes, the office feud: all mimetic.” Her friend raises an eyebrow.',
      explain: [
        'Mimetic desire is influential as an **interpretive framework**, especially for reading novels and thinking about rivalry. Its strongest claims about human motivation are **contested**, not settled findings.',
        'Philosopher Paisley Livingston separates it from ordinary imitation: people can imitate **without** rivalry, and some desires are cooperative or have other sources. Imitation is well studied, but that doesn’t confirm Girard’s distinctive claims.',
        'Girard later stretched the idea into a theory of violence and **[[scapegoating]]**. Critics say its claims about culture’s origins are hard to verify.',
      ],
      analogy: 'A lens is like a torch in a dark room. It lights up one corner very well, but nobody would say the corner it lights is the whole room.',
      visual: { panel: 2, caption: 'The full triangle: two people, one object. A picture of one possible pattern, not proof that every desire works this way.' },
      sources: [
        { label: 'Livingston, “What Is Mimetic Desire?”', url: 'https://commons.ln.edu.hk/cgi/viewcontent.cgi?article=1142&context=sw_master' },
        { label: 'Internet Encyclopedia of Philosophy: criticisms', url: 'https://iep.utm.edu/girard/' },
      ],
      example: {
        title: 'Turn Nadia’s claim into a question',
        steps: [
          { text: 'Claim: “All my wants are borrowed.” Too broad. Some of her wants have other sources, and nobody has measured how much desire is mimetic.' },
          { text: 'Better: “Who is modelling this desire, and what changes if they become a competitor?” That points her at something she can actually look at.' },
          { text: 'Reflection prompt: “Would I want this as much if nobody I admired wanted it?” Worth asking, but the answer doesn’t prove a desire is borrowed.' },
          { text: 'Stronger evidence would follow exposure to a model and changing preferences over time, while ruling out shared circumstances. Correlation alone can’t do it.' },
        ],
      },
      check: {
        prompt: 'Which statement about mimetic desire is most accurate?',
        options: [
          { text: 'An influential lens on social influence and rivalry, whose broadest claims are contested.', correct: true, feedback: 'Right. Useful for asking good questions about models and rivals; not a settled finding about all human motivation.' },
          { text: 'It’s a proven law of psychology, established by experiments: all human desire is copied from others.', misconception: 'Mimetic desire is a proven law', feedback: 'That’s Nadia’s overreach. People can imitate without rivalry, some desires have other sources, and the evidence is mostly interpretive. No study shows all desire is copied.' },
          { text: 'It’s worthless, because Girard developed it from reading novels.', misconception: 'Literary origin makes it worthless', feedback: 'Novels illustrate rather than measure, but the lens can still sharpen questions about rivalry. Thin evidence calls for caution, not dismissal.' },
          { text: 'Any study showing that people imitate each other confirms Girard’s whole theory.', misconception: 'Imitation research confirms Girard', feedback: 'Imitation is well studied in its own right, but that doesn’t test Girard’s distinctive claims about desire, rivalry or scapegoating. Those need studies that separate his mechanism from its neighbours.' },
        ],
      },
      retry: {
        prompt: 'Two friends both love the same café. What would best show that one is imitating the other’s desire?',
        options: [
          { text: 'Tracking that one began liking it after seeing the other enjoy it, ruling out shared reasons.', correct: true, feedback: 'Yes. Following exposure and changing preference over time, while accounting for shared circumstances, is the kind of evidence that can tell imitation apart from coincidence.' },
          { text: 'Simply the fact that they both like it.', misconception: 'Shared liking proves imitation', feedback: 'Two people can want the same thing independently: same street, same taste in coffee. A match on its own can’t show imitation.' },
          { text: 'One of them saying “I’d like it even if you didn’t”, since people know their own reasons best.', misconception: 'Self-report settles it', feedback: 'Asking yourself is a useful prompt, but a self-report isn’t proof either way. People can be wrong about why they want things.' },
          { text: 'Nothing could ever show it, so the question is meaningless.', misconception: 'Hard to test = meaningless', feedback: 'It’s hard, not impossible. Evidence that follows exposure to a model and changing preferences over time, while accounting for shared circumstances, would help.' },
        ],
      },
      trails: [
        {
          id: 'md-limits-scapegoat',
          q: 'What is Girard’s scapegoat theory?',
          a: 'Girard argued that mimetic rivalries can spread until a whole community is in conflict. The violence then suddenly focuses on one victim, whose removal restores peace, and he claimed religion, ritual, myth and prohibitions grew from that founding event. Critics reply that claims about prehistory can’t be checked, and that the theory may be unfalsifiable.',
          sources: [{ label: 'Internet Encyclopedia of Philosophy, René Girard', url: 'https://iep.utm.edu/girard/' }],
        },
        {
          id: 'md-limits-overimitation',
          q: 'Do children copy even pointless actions?',
          a: 'Often, yes. When young children watch an adult open a novel object using unnecessary steps, they frequently copy those steps too, even ones chimpanzees ignore. Researchers call it *overimitation* and argue that children treat an adult’s deliberate actions as causally meaningful.',
          sources: [{ label: 'Lyons, Young & Keil (2007), The hidden structure of overimitation', url: 'https://doi.org/10.1073/pnas.0704452104' }],
        },
      ],
    },
  ],
  transfer: {
    intro: 'A new situation, away from the studio. Leo’s friend group has suddenly gone wild for one limited-edition sneaker, and only a handful of pairs are on sale. Leo is made up too.',
    check: {
      prompt: 'Leo never cared about sneakers until his best friend Sam started hunting this pair. Now both refresh the shop page all day. Which reading uses the lens best?',
      options: [
        { text: 'A near model plus a scarce prize: a mimetic reading fits, though other causes are possible.', correct: true, feedback: 'Yes. Model, scarce object, a nearby rival: the lens fits. And you kept the caveat, since curiosity or plain liking the design could matter too.' },
        { text: 'Sam is an external mediator, a distant model, so a real rivalry between the two friends is impossible.', misconception: 'Mixing up external and internal', feedback: 'Sam is Leo’s best friend, about as near as a model gets. A near model plus a scarce prize is exactly where Girard expects rivalry to be possible.' },
        { text: 'The sneakers are simply worth wanting, so imitation is irrelevant here.', misconception: 'Desirability lives in the object', feedback: 'Leo didn’t care until Sam started hunting them. Nothing about the shoes changed, so the lens asks what role Sam played.' },
        { text: 'This proves that all fashion is driven by mimetic desire.', misconception: 'One case proves the law', feedback: 'One story can illustrate the pattern; it can’t establish how common it is. That’s the same limit Girard’s novels have.' },
      ],
    },
    retry: {
      prompt: 'One trainer brand is hugely popular across Leo’s friend group. What can you fairly infer?',
      options: [
        { text: 'Social influence may be involved, but popularity alone can’t show why, or confirm Girard.', correct: true, feedback: 'Right. Worth asking who is modelling the desire, but a popularity pattern alone can’t settle the cause.' },
        { text: 'Girard’s theory is confirmed for this group.', misconception: 'Popularity confirms the theory', feedback: 'Popularity fits many explanations: shared budget, a local shop, practical comfort. It’s a reason to ask the question, not an answer.' },
        { text: 'They must all have chosen the brand independently.', misconception: 'Ignoring social influence', feedback: 'Possible, but it ignores an obvious candidate. People in one circle see each other’s choices, so social influence is worth asking about, without assuming it.' },
        { text: 'The most popular friend must be the model, and everyone else in the group is now a rival.', misconception: 'Reading roles off popularity', feedback: 'That assigns roles nobody has observed. Using the lens to label people goes beyond what the evidence, or the theory, can support.' },
      ],
    },
  },
  recap: 'Mimetic desire is Girard’s idea that other people can teach us what seems worth wanting; a near model chasing the same scarce prize can become a rival, and the contest can eclipse the prize, but it’s a lens to ask questions with, not a proven law.',
};

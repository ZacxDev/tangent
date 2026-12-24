// Lesson: incentive-design. Schema: lesson-data.js. Registers into window.lessonData (initialised there).
window.lessonData['incentive-design'] = {
  title: 'Incentive design, by running a nursery',
  minutes: 12,
  scenario: {
    name: 'Dana’s nursery',
    setup: 'Dana runs Little Acorns, a small nursery. She wants children who are safe, happy and well cared for, but she can’t watch every room every minute. So she’s trying out bonuses, rules and fines. Dana, her staff and all the numbers are made up. The real study you’ll meet later is not.',
  },
  interactives: {
    photos: {
      type: 'simulator',
      prompt: 'Dana wants **at least 20 photos** per staff member each day. Set the bonus to get there, and keep an eye on the other bar.',
      note: 'A toy model with made-up numbers. It assumes each staff member’s day is fixed, so time spent setting up photos comes out of hands-on care. Real work is messier.',
      predict: {
        prompt: 'Before you start: as Dana pays more per photo, what happens to the time staff spend actually caring for children?',
        options: ['It goes up: rewarded staff try harder at everything', 'It stays about the same', 'It goes down'],
      },
      inputs: [
        { id: 'bonus', label: 'Bonus per photo posted', min: 0, max: 10, step: 1, value: 0, format: 'money' },
      ],
      outputs: [
        { id: 'photos', label: 'Photos posted per staff member per day', decimals: 0, max: 30 },
        { id: 'care', label: 'Minutes of hands-on care per staff member per day', decimals: 0, max: 360 },
      ],
      compute: ({ bonus }) => {
        const photoMinutes = 10 + 12 * bonus;
        return { photos: photoMinutes / 5, care: 360 - photoMinutes };
      },
      goal: { output: 'photos', atLeast: 20 },
      solution: { bonus: 8 },
      observe: 'Photos shot up: that’s the number Dana can count. Hands-on care fell: that’s the thing she actually wanted. Nobody got lazy. The bonus simply told staff where to point their limited time and attention.',
    },
    leads: {
      type: 'payoff-matrix',
      players: ['Ana', 'Ben'],
      moves: ['Share ideas', 'Keep ideas'],
      payoffs: [
        [[4, 4], [2, 2]],
        [[2, 2], [1, 1]],
      ],
      unit: 'points',
      note: 'Made-up numbers. Under the new rule one bonus is shared by the whole nursery, so Ana and Ben get the same in every cell. In each cell the first number is Ana’s, the second is Ben’s.',
      roundLabel: 'Month',
      opponentScript: [0],
    },
  },
  glossary: {
    'principal-agent-problem': { term: 'Principal–agent problem', def: 'When one party (the principal) relies on another (the agent) to act for them but can’t directly observe what the agent does, and their interests may differ.', source: { label: 'Nobel Prize in Economic Sciences 2016, popular science background: contract theory', url: 'https://www.nobelprize.org/prizes/economic-sciences/2016/popular-information/' } },
    'moral-hazard': { term: 'Hidden effort (moral hazard)', def: 'When someone’s actions can’t be observed, they may act against the other party’s interests. Economists call this moral hazard: if we are fully insured, for example, we may become more careless.', source: { label: 'Nobel Prize in Economic Sciences 2016, popular science background: contract theory', url: 'https://www.nobelprize.org/prizes/economic-sciences/2016/popular-information/' } },
    'multitask-model': { term: 'Multitask model', def: 'Bengt Holmström’s model of jobs with several tasks, some easy to measure and some not. Strong pay for the measurable tasks pulls effort away from the others, so weaker incentives can work better.', source: { label: 'Nobel Prize in Economic Sciences 2016, popular science background: contract theory', url: 'https://www.nobelprize.org/prizes/economic-sciences/2016/popular-information/' } },
    'game-theory': { term: 'Game theory', def: 'The study of how the interacting choices of people or firms produce outcomes, which none of them may have intended.', source: { label: 'Stanford Encyclopedia of Philosophy, Game Theory', url: 'https://plato.stanford.edu/entries/game-theory/' } },
    'mechanism-design': { term: 'Mechanism design', def: 'The branch of economics that asks which rules or institutions, such as auction formats or voting procedures, best reach a goal when participants hold private information. It was the subject of the 2007 economics Nobel.', source: { label: 'Royal Swedish Academy of Sciences, Mechanism design theory (2007)', url: 'https://www.nobelprize.org/uploads/2018/06/advanced-economicsciences2007.pdf' } },
  },
  concepts: [
    {
      id: 'id-principal-agent',
      title: 'Who wants what, and who can see what',
      takeaway: 'In a principal–agent problem, one side wants an outcome while the other chooses actions it can’t fully see. Incentives change the costs, benefits or meaning of actions.',
      hook: 'Parents rave about one room at Little Acorns and quietly complain about another. Dana spends most of her day in the office. She knows what she wants from her staff, but she can’t see most of what they actually do.',
      explain: [
        'This is a **[[principal–agent problem|principal-agent-problem]]**. The principal, Dana, wants an outcome. The agents, her staff, choose actions she can’t fully observe, and they often know more about the work than she does.',
        'An **incentive** is anything that changes the expected costs, benefits or *meaning* of an action. Money counts, but so do penalties, rules, feedback, status and attention.',
        'Incentives and monitoring are the classic tools for [[hidden effort|moral-hazard]]. The catch: a reward has to attach to something Dana can actually see or count.',
      ],
      analogy: 'It’s like hiring a builder while you’re abroad. You want a solid house, but you mostly see photos and invoices, and the builder knows far more about which corners could be cut.',
      visual: { panel: 0, caption: 'People tending a growing plant: the real goal a designer cares about, which is often the hardest thing to count.' },
      sources: [{ label: 'Nobel Prize scientific background on mechanism design (2007)', url: 'https://www.nobelprize.org/uploads/2018/06/advanced-economicsciences2007.pdf' }],
      example: {
        title: 'Mapping Dana’s incentives',
        steps: [
          { text: '**The goal:** children who are safe, happy and learning. Real, but hard to count on any given day.' },
          { text: '**Whose behaviour matters:** the room staff, who make hundreds of small choices Dana never sees.' },
          { text: '**What Dana can observe:** attendance logs, incident reports, parent comments and the photos staff post to the parents’ app.' },
          { text: '**The gap:** the easiest things to count aren’t the goal itself. Any reward Dana sets up will land on one of those countable things.' },
        ],
      },
      check: {
        prompt: 'Which detail makes Dana’s situation a principal–agent problem?',
        options: [
          { text: 'Her staff make choices she can’t fully see, but she wants the result.', correct: true, feedback: 'Right. A principal wants an outcome; agents choose actions the principal can’t fully observe, and often know more. That gap is what incentives and monitoring try to bridge.' },
          { text: 'She pays her staff a wage, so they’ll do exactly what she asks of them all day.', misconception: 'Paying someone aligns everything', feedback: 'Pay buys time, not every choice made inside it. The problem exists because staff make choices Dana can’t observe and know more about the work than she does.' },
          { text: 'Her staff must be lazy, so somebody has to watch them.', misconception: 'Principal–agent problems mean bad people', feedback: 'Nobody needs to be lazy or dishonest. The problem is a gap in information: Dana can’t see most of the work, and her staff know more about it.' },
          { text: 'She only cares about money, so every incentive has to be cash.', misconception: 'Incentives are only money', feedback: 'Dana cares about care, not cash. And incentives aren’t just money: penalties, rules, feedback, status and attention all change the costs, benefits or meaning of an action.' },
        ],
      },
      retry: {
        prompt: 'Dana starts reading out each room’s parent comments at the weekly staff meeting. Is that an incentive?',
        options: [
          { text: 'Yes: feedback and status change what good work earns, no money needed.', correct: true, feedback: 'Exactly. Feedback and status change the expected benefits and meaning of an action. Money is only one kind of incentive.' },
          { text: 'No: without money or a penalty, nothing changes people’s choices.', misconception: 'Incentives are only money', feedback: 'Status, feedback and attention steer behaviour too. Being praised, or named, in front of colleagues changes what an action is worth to people.' },
          { text: 'No: it’s just information, and information doesn’t affect choices.', misconception: 'Information doesn’t count', feedback: 'Information changes beliefs about consequences and about what others expect, which is exactly how feedback steers attention.' },
          { text: 'Yes, and because it’s public praise, it’s guaranteed to make every room better.', misconception: 'Incentives work predictably', feedback: 'Rankings and public comparison focus attention on relative standing, which can help or hurt collaboration. The effect depends on the setting, as you’ll see.' },
        ],
      },
      trails: [
        {
          id: 'id-principal-agent-nobel',
          q: 'Has anyone won a Nobel Prize for work on incentives and contracts?',
          a: 'Yes. Oliver Hart and Bengt Holmström shared the 2016 economics prize for contract theory. A central early result, from Holmström and Steven Shavell in 1979, is that pay should be linked to every outcome that carries information about what the agent actually did.',
          sources: [{ label: 'Nobel Prize in Economic Sciences 2016, popular science background', url: 'https://www.nobelprize.org/prizes/economic-sciences/2016/popular-information/' }],
        },
        {
          id: 'id-principal-agent-public',
          q: 'Should teachers or nurses get performance pay or a fixed salary?',
          a: 'Contract theory says it depends. A fixed salary insures staff against risks they can’t control, while pay linked to performance sharpens incentives when interests clash and effort is hard to observe. The theory doesn’t give one answer for every job, but it makes the trade-off clear.',
          sources: [{ label: 'Nobel Prize in Economic Sciences 2016, popular science background', url: 'https://www.nobelprize.org/prizes/economic-sciences/2016/popular-information/' }],
        },
      ],
    },
    {
      id: 'id-multitask',
      title: 'You get what you reward',
      takeaway: 'When work has several dimensions, rewarding only the measurable one diverts attention from the rest. People may chase the number instead of the goal it stands for.',
      hook: 'Dana wants proof of great care. Her idea: a small bonus for every activity photo staff post to the parents’ app. Photos are easy to count. Try setting the bonus yourself.',
      activity: { id: 'photos', placement: 'before-explain' },
      explain: [
        'Childcare has **several dimensions**: comfort, safety, play, and yes, the photos. Rewarding only the measurable one pulls attention towards it and away from quality and care that nobody counts.',
        'Formal **[[multitask|multitask-model]]** models, from economists Holmström and Milgrom, show how a strong bonus can backfire this way. Fixed pay, or separating tasks, can sometimes do better.',
        'Once a reward is tied to a stand-in number, people may chase the number rather than the goal it was meant to track.',
      ],
      analogy: 'It’s like judging a restaurant only by how fast plates leave the kitchen. You’ll get speed, and you may stop getting good food.',
      visual: { panel: 1, caption: 'A reward machine with a gauge feeds a busy line of people: rewards steer effort towards whatever is being measured.' },
      sources: [{ label: 'Holmström & Milgrom, multitask principal–agent analysis', url: 'https://doi.org/10.1093/jleo/7.special_issue.24' }],
      example: {
        title: 'Tracing the photo bonus',
        steps: [
          { text: 'Dana’s real goal is good care, which she can’t count. Photos are a **proxy**: a countable stand-in she hopes rises and falls with the goal.' },
          { text: 'The bonus makes a photo worth more to staff, so attention shifts towards photo-worthy moments: set-up crafts, posed smiles.' },
          { text: 'Time and attention are limited. In the toy model every extra minute on photos came out of hands-on care, so the proxy rose while the goal fell.' },
          { text: 'Alternatives: pay a fixed amount and judge care in other ways, or make photos one person’s job so they don’t compete with care.' },
        ],
      },
      check: {
        prompt: 'Dana’s photo bonus multiplied the number of photos posted. What’s the most likely problem?',
        options: [
          { text: 'Attention moved to what’s counted, so unmeasured care may have dropped.', correct: true, feedback: 'Right. The bonus steered limited attention towards the measure. The measure rose; the goal it stood for may have fallen.' },
          { text: 'None: more photos proves the children are getting better care.', misconception: 'The measure is the goal', feedback: 'Photos were only a stand-in for care. Once they’re rewarded directly, they can rise for reasons that have nothing to do with care, or even at its expense.' },
          { text: 'Staff must be cheating; honest staff wouldn’t change what they do.', misconception: 'Gaming a measure means dishonesty', feedback: 'No cheating needed. Staff did exactly what the bonus asked. Rewards steer attention; that’s both their point and their risk.' },
          { text: 'The bonus was simply too small; a bigger one would have improved care as well.', misconception: 'A bigger reward fixes everything', feedback: 'In the simulator a bigger bonus made the trade-off worse. Multitask models show a strong bonus on one measure can backfire when other tasks matter.' },
        ],
      },
      retry: {
        prompt: 'A support centre pays staff only for the number of calls they handle. What would you expect?',
        options: [
          { text: 'Shorter calls, even when a problem needs more time.', correct: true, feedback: 'Yes. The measured target rewards speed, so attention shifts to call count, away from the unmeasured part of the job: actually fixing problems.' },
          { text: 'Better service, since busy staff help more customers.', misconception: 'More quantity means more quality', feedback: 'More calls isn’t the same as more problems solved. Rewarding the count can push staff to end calls quickly, whether or not the issue is fixed.' },
          { text: 'No change, because good staff ignore bonuses.', misconception: 'Incentives don’t affect professionals', feedback: 'Incentives steer attention even for conscientious people. Paying only for volume tells everyone what the organisation counts.' },
          { text: 'Problems only if the bonus is too small to notice.', misconception: 'Only the size of a reward matters', feedback: 'The problem is what’s rewarded, not how much. A bigger volume bonus would push harder towards short calls.' },
        ],
      },
      trails: [
        {
          id: 'id-multitask-teachers',
          q: 'Do high-stakes test targets ever push teachers to cheat?',
          a: 'Sometimes. Studying Chicago public schools, Brian Jacob and Steven Levitt estimated serious teacher or administrator cheating on standardised tests in at least 4–5% of elementary classrooms each year. Cheating responded strongly to fairly small changes in incentives, a reminder that high-powered rewards can produce unexpected distortions.',
          sources: [{ label: 'Jacob & Levitt (2003), Rotten apples: teacher cheating', url: 'https://doi.org/10.1162/00335530360698441' }],
        },
        {
          id: 'id-multitask-intrinsic',
          q: 'Can rewards reduce people’s interest in something they already enjoy?',
          a: 'In lab experiments, often yes. A 1999 meta-analysis of 128 studies found that expected, tangible rewards tended to undermine people’s freely chosen interest in a task, more so for children than for college students. Positive feedback had the opposite effect and raised interest.',
          sources: [{ label: 'Deci, Koestner & Ryan (1999), extrinsic rewards and intrinsic motivation', url: 'https://doi.org/10.1037/0033-2909.125.6.627' }],
        },
      ],
    },
    {
      id: 'id-rules-equilibrium',
      title: 'Change the rules, change the stable outcome',
      takeaway: 'Rules set what each choice pays. Game theory predicts choices under given rules; mechanism design asks which rules would make the outcome you want stable.',
      hook: 'Dana starts ranking her two room leads, Ana and Ben, by parent ratings each month. Both have great activity ideas. But sharing one helps the other room, and may cost you your place in the ranking.',
      explain: [
        'Rules decide which actions are available and what follows from them. **[[Game theory|game-theory]]** predicts choices under given rules. **[[Mechanism design|mechanism-design]]** flips the question: which rules would make the outcome you want a stable one?',
        'Rankings focus attention on relative standing. That can spur effort, but here it makes sharing a loss, so both leads hoard. Rewarding the whole nursery changes the payoffs, and with them the stable outcome.',
        'These are models, not claims that people calculate perfectly. Every new rule brings new side effects to watch.',
      ],
      sources: [
        { label: 'Nobel Prize scientific background on mechanism design (2007)', url: 'https://www.nobelprize.org/uploads/2018/06/advanced-economicsciences2007.pdf' },
        { label: 'Ashraf & Bandiera, review on status and incentives', url: 'https://doi.org/10.1146/annurev-economics-063016-104324' },
      ],
      example: {
        title: 'Under the ranking, find the stuck cell',
        matrix: { interactive: 'leads', payoffs: [[[2, 2], [0, 3]], [[3, 0], [1, 1]]] },
        steps: [
          { text: 'This table is the **ranking** rule, with made-up points. If Ben shares and Ana keeps her ideas, she pulls ahead: **3** for her, 0 for him.', highlight: [[1, 0]] },
          { text: 'Test “both share”, 2 each. If Ana switches alone to keeping, she gets 3, so she would switch. Not stable.', highlight: [[0, 0], [1, 0]] },
          { text: 'Test “both keep”, 1 each. If Ana switches alone to sharing, she gets 0. Ben’s case is the same. Stable, and worse for both.', highlight: [[1, 1], [0, 1]] },
          { text: 'Now Dana swaps the ranking for one bonus shared by the whole nursery, so Ana and Ben always get the same. Test every cell of the new table.' },
        ],
      },
      activity: { id: 'leads', mode: 'deviations' },
      check: {
        prompt: 'Under the ranking, Ana and Ben both hoarded ideas. What did Dana’s new rule actually do?',
        matrix: { interactive: 'leads' },
        options: [
          { text: 'It changed the payoffs so “both share” became the stable outcome.', correct: true, feedback: 'Right. Same people, different rules, different equilibrium. You tested it: from any other cell, someone gains by switching to sharing.' },
          { text: 'It persuaded Ana and Ben to become more generous people.', misconception: 'Rules work by changing character', feedback: 'Nobody’s character changed. The same two people, facing different payoffs, end up at a different stable outcome.' },
          { text: 'Nothing lasting: hoarding was stable once, so it will stay stable.', misconception: 'An equilibrium is fixed for good', feedback: 'An equilibrium belongs to a particular set of rules and payoffs. Change those and, as you tested, hoarding is no longer stable.' },
          { text: 'It made sharing compulsory by banning anyone from keeping their ideas to themselves.', misconception: 'Mechanism design means bans', feedback: 'Hoarding is still allowed. The rule changed what each choice pays, so sharing became the move each lead prefers.' },
        ],
      },
      retry: {
        prompt: 'Which question is mechanism design asking?',
        options: [
          { text: 'Which rules would make the outcome Dana wants a stable one?', correct: true, feedback: 'Yes. Mechanism design starts from the desired outcome and works back to rules that could make it an equilibrium.' },
          { text: 'Given today’s rules, what will Ana and Ben choose?', misconception: 'Confusing game theory with mechanism design', feedback: 'That’s the game-theory question: predicting choices under given rules. Mechanism design runs the other way, from the outcome you want to the rules.' },
          { text: 'How can Dana calculate exactly what each person will do?', misconception: 'Models predict people perfectly', feedback: 'These are models, not claims that people calculate perfectly. They help compare rules; they don’t forecast every choice.' },
          { text: 'Which single bonus scheme would work well in every nursery, anywhere?', misconception: 'One design fits everywhere', feedback: 'The models simplify real motives and institutions. They don’t tell a designer which mix will work in every setting.' },
        ],
      },
      trails: [
        {
          id: 'id-rules-equilibrium-auctions',
          q: 'Where is mechanism design used in real life?',
          a: 'Auctions are a famous case. Paul Milgrom and Robert Wilson won the 2020 economics prize for auction theory and for designing new auction formats for things that are hard to sell the traditional way, such as radio frequencies. Their designs have benefited sellers, buyers and taxpayers around the world.',
          sources: [{ label: 'Nobel Prize in Economic Sciences 2020, press release', url: 'https://www.nobelprize.org/prizes/economic-sciences/2020/press-release/' }],
        },
        {
          id: 'id-rules-equilibrium-tournaments',
          q: 'Is paying people by their rank ever a good idea?',
          a: 'It can be. Edward Lazear and Sherwin Rosen showed in 1981 that pay based on rank, like a promotion contest, can produce the same efficient effort as pay based on each person’s output. Under some conditions risk-averse workers even prefer it.',
          sources: [{ label: 'Lazear & Rosen (1981), Rank-order tournaments as optimum labor contracts', url: 'https://doi.org/10.1086/261010' }],
        },
      ],
    },
    {
      id: 'id-fine-price',
      title: 'When a fine becomes a price',
      takeaway: 'Incentives also send messages. A penalty can reframe an obligation as a transaction, and rewards can crowd motivation out or in, depending on context.',
      hook: 'Some parents keep arriving after closing time, and a teacher has to stay late with their child. Dana announces a fine for every late pickup.',
      predict: {
        prompt: 'Quick guess (no score): what happens to late pickups?',
        options: ['They fall', 'They stay about the same', 'They rise'],
        reveal: 'Nobody can say for Dana’s nursery. But in a real study of Israeli daycare centres, a new fine was followed by **more** late pickups, not fewer.',
      },
      explain: [
        'In ten Israeli daycare centres, researchers introduced a fine at six, chosen at random. Late pickups **rose** compared with the other centres, and stayed higher for a while after the fine was removed.',
        'The authors suggested the fine turned lateness from letting a teacher down into a service you could buy. That was proposed, not measured. Incentives *communicate*: a rule can signal distrust, or clarify what’s fair.',
        'Reviews find rewards and penalties can crowd motivation out or crowd it in, depending on trust, autonomy, norms and intent. It isn’t a universal law.',
      ],
      visual: { panel: 2, caption: 'Where the loop goes wrong: a withered tree and discouraged people, a side effect nobody was measuring. A conceptual drawing.' },
      sources: [
        { label: 'Gneezy & Rustichini, “A Fine Is a Price”', url: 'https://doi.org/10.1086/468061' },
        { label: 'Bowles & Polanía-Reyes, review of crowding out and in', url: 'https://doi.org/10.1257/jel.50.2.368' },
      ],
      example: {
        title: 'Before Dana adds any reward or penalty',
        steps: [
          { text: '**What does it target?** Fewer late pickups, so teachers aren’t left waiting.' },
          { text: '**What might it displace?** Parents’ sense of obligation to the teacher. The fine could replace that shared norm rather than back it up.' },
          { text: '**Can it be gamed?** If lateness now has a price, parents who can afford it may simply pay and stay late.' },
          { text: '**Pilot and measure.** Track late pickups and the side effects, like goodwill between parents and staff. And remember a small pilot may not generalise.' },
        ],
      },
      check: {
        prompt: 'What does the daycare study show, and what doesn’t it show?',
        options: [
          { text: 'It showed more lateness there, not that fines usually backfire, or why.', correct: true, feedback: 'Right. It’s informative but small and context-specific. It can’t say how common this response is, or prove the proposed explanation.' },
          { text: 'Fines always end up increasing the very behaviour they were designed to stop.', misconception: 'Penalties always backfire', feedback: 'Penalties often do deter. This study shows one can backfire in a particular setting; it doesn’t establish that fines generally increase lateness.' },
          { text: 'It proves parents came to see lateness as a service they’d paid for.', misconception: 'A proposed mechanism is a proven one', feedback: 'That was the authors’ suggested explanation. It fits the result, but the study didn’t directly measure what parents were thinking.' },
          { text: 'Nothing useful: ten centres is far too few to learn anything from at all.', misconception: 'Small studies are worthless', feedback: 'Small, yes, but the fine was assigned at random and the result is informative: a penalty can backfire. The limit is how far it generalises.' },
        ],
      },
      retry: {
        prompt: 'A review of 128 mostly controlled experiments found expected tangible rewards often reduced later free-choice interest in initially interesting tasks. What’s a fair reading?',
        options: [
          { text: 'Rewards can crowd out interest under some conditions; it depends on context, and interest isn’t learning.', correct: true, feedback: 'Yes. The effects are conditional, the findings have been debated, and free-choice engagement is not the same as learning or quality.' },
          { text: 'Rewards always destroy motivation, so they should never be used.', misconception: 'Crowding out is universal', feedback: '“Rewards crowd out motivation” isn’t a universal law. Positive feedback often differed, and other studies find rewards can crowd motivation in.' },
          { text: 'Rewards turn out to have no real effect on people’s motivation, either way.', misconception: 'Rewards don’t matter', feedback: 'The review found effects, often negative for expected tangible rewards on interesting tasks. The point is that effects depend on the reward and the setting.' },
          { text: 'The finding applies directly to every workplace and every classroom, as it stands.', misconception: 'Lab results transfer directly', feedback: 'The evidence mostly comes from controlled tasks. Translating it to long-term learning or work outcomes needs care.' },
        ],
      },
      trails: [
        {
          id: 'id-fine-price-blood',
          q: 'Can paying people put them off doing something generous, like giving blood?',
          a: 'Sometimes. In a Swedish field experiment, offering about $7 for becoming a blood donor cut sign-ups by almost half among women, with no significant effect among men. When the payment could be given to charity instead, the drop disappeared. The question goes back to Richard Titmuss’s 1970 book *The Gift Relationship*.',
          sources: [{ label: 'Mellström & Johannesson (2008), Crowding out in blood donation', url: 'https://doi.org/10.1162/JEEA.2008.6.4.845' }],
        },
        {
          id: 'id-fine-price-pay-enough',
          q: 'Is a small reward always better than no reward?',
          a: 'Not always. In experiments by Uri Gneezy and Aldo Rustichini, the authors of the daycare study, larger payments produced better performance than smaller ones. But offering money didn’t always help: some people offered money did worse than people offered nothing. Their title sums it up: pay enough or don’t pay at all.',
          sources: [{ label: 'Gneezy & Rustichini (2000), Pay enough or don’t pay at all', url: 'https://doi.org/10.1162/003355300554917' }],
        },
      ],
    },
  ],
  transfer: {
    intro: 'A new setting: a school, not a nursery. Use the same questions Dana learned to ask.',
    check: {
      prompt: 'A school starts rewarding teachers only for their students’ test scores. What’s the most likely side effect?',
      options: [
        { text: 'Effort shifts to test prep, and unmeasured learning gets less attention.', correct: true, feedback: 'Right. Teaching has many dimensions. Rewarding one measured part pulls attention towards it, just like Dana’s photo bonus.' },
        { text: 'Learning improves across the board, since test scores measure learning.', misconception: 'The measure is the goal', feedback: 'Scores capture only part of learning. Once rewarded directly, they can rise through test preparation without broader learning improving.' },
        { text: 'Nothing changes, since teachers care about students, not pay.', misconception: 'Incentives don’t affect professionals', feedback: 'Caring teachers still respond to what an institution rewards and counts. Incentives steer attention even when motivation is high.' },
        { text: 'Teachers will start cheating, so heavy surveillance becomes the only real fix.', misconception: 'Gaming a measure means dishonesty', feedback: 'Focusing on what’s rewarded needs no cheating. More monitoring has costs too; the real issue is that one metric can’t capture a complex mission.' },
      ],
    },
    retry: {
      prompt: 'The school decides to pilot the scheme anyway. What should it monitor?',
      options: [
        { text: 'Scores plus side effects: gaming, learning beyond the test, fairness across students and morale.', correct: true, feedback: 'Yes. Measure the real goal and the plausible side effects, then review or end the scheme based on what you find.' },
        { text: 'Test scores only: if they rise over the year, the scheme has clearly worked.', misconception: 'Measuring only the target', feedback: 'Rising scores could mean test preparation crowding out other learning. Without side-effect checks, you can’t tell success from gaming.' },
        { text: 'Nothing: monitoring signals distrust, and that always backfires.', misconception: 'Monitoring always backfires', feedback: 'Rules and checks can signal distrust, but they can also clarify fair expectations. It depends on how they’re designed and received.' },
        { text: 'One pilot school’s results, then roll it out everywhere unchanged.', misconception: 'A small pilot generalises', feedback: 'A small pilot may not generalise. People and settings differ, and people adapt to schemes in unforeseen ways.' },
      ],
    },
  },
  recap: 'Incentives change the costs, benefits and meaning of actions: reward only what you can count and attention follows the count, changing the rules can change the stable outcome, and a penalty can backfire, so pilot and watch the side effects.',
};

// Lesson: evolution-of-cooperation. Schema: lesson-data.js. Registers into window.lessonData (initialised there).
window.lessonData['evolution-of-cooperation'] = {
  title: 'The evolution of cooperation, one storm at a time',
  minutes: 12,
  scenario: {
    name: 'Sandbags on River Lane',
    setup: 'You live on River Lane, a street that floods most winters. Before each storm, you and your neighbour Tom can each give up an evening to help fill the **other’s** sandbags. Helping costs the helper an evening; being helped is worth much more. Tom, the street and every number here are made up.',
  },
  interactives: {
    storms: {
      type: 'payoff-matrix',
      players: ['You', 'Tom'],
      moves: ['Help', 'Skip'],
      payoffs: [
        [[2, 2], [-1, 3]],
        [[3, -1], [0, 0]],
      ],
      unit: 'points',
      note: 'Made-up numbers: helping costs the helper 1 point (an evening) and is worth 3 points to the one helped. In each cell the first number is yours, the second is Tom’s.',
      roundLabel: 'Storm',
      movePrompt: 'Will you help Tom before this storm?',
      pastVerb: 'chose',
      altLabel: 'Other choice, that storm only',
      opponentStrategy: 'tit-for-tat',
      opponentScript: [0, 0, 0, 0, 0, 0],
    },
    routes: {
      type: 'sorter',
      prompt: 'Sort each moment on River Lane by the route that best explains it.',
      note: 'Each moment was written to highlight one route. Real behaviour often mixes several, and watching it may not reveal which is at work.',
      buckets: [
        { id: 'kin', label: 'Kin' },
        { id: 'direct', label: 'Direct reciprocity' },
        { id: 'reputation', label: 'Reputation' },
        { id: 'partner', label: 'Partner choice' },
        { id: 'institution', label: 'Institution' },
      ],
      items: [
        { id: 'sister', text: 'You fill your sister Ada’s sandbags, though she rarely returns the favour.', bucket: 'kin', why: 'Ada is a relative. Kin selection can favour helping relatives even without repayment.' },
        { id: 'tom', text: 'Tom helped you before the last storm, so you help him this time.', bucket: 'direct', why: 'Help returned to the same person who helped you is direct reciprocity.' },
        { id: 'okafor', text: 'Neighbours rush to help Mr Okafor, because everyone has watched him pitch in for years.', bucket: 'reputation', why: 'He’s helped by people he never helped directly. What others saw and shared about his past behaviour is doing the work.' },
        { id: 'teams', text: 'When teams form for the big dig, everyone asks to work with the two most reliable neighbours.', bucket: 'partner', why: 'People choosing whom to work with, so reliable contributors get chosen, is partner choice.' },
        { id: 'rota', text: 'The residents’ group posts a rota, checks who turns up and gives no-shows a polite warning first.', bucket: 'institution', why: 'Agreed rules, monitoring and graduated consequences: that’s an institution.' },
      ],
      observe: 'Five kinds of help, five different reasons. In real life they overlap: one evening of sandbagging might involve reciprocity, reputation and the rota all at once.',
    },
  },
  glossary: {
    'natural-selection': { term: 'Natural selection', def: 'One of the basic mechanisms of evolution. When individuals vary, some reproduce more than others, and the variation is inherited, the traits of the more successful become more common.', source: { label: 'UC Berkeley, Understanding Evolution: Natural selection', url: 'https://evolution.berkeley.edu/evolution-101/mechanisms-the-processes-of-evolution/natural-selection/' } },
    'prisoners-dilemma': { term: 'Prisoner’s dilemma', def: 'A game where each player does better by defecting whatever the other does. Yet if both defect, both end up worse off than if both had cooperated.', source: { label: 'Stanford Encyclopedia of Philosophy, Prisoner’s Dilemma', url: 'https://plato.stanford.edu/entries/prisoner-dilemma/' } },
    'repeated-game': { term: 'Repeated game', def: 'A game the same players play over and over, knowing at each round the results of all earlier rounds. That lets them respond to each other’s past moves.', source: { label: 'Stanford Encyclopedia of Philosophy, Prisoner’s Dilemma', url: 'https://plato.stanford.edu/entries/prisoner-dilemma/' } },
    'tit-for-tat': { term: 'Tit-for-tat', def: 'A strategy for a repeated game: cooperate on the first round, then copy the other player’s previous move. It won both of Robert Axelrod’s computer tournaments.', source: { label: 'Stanford Encyclopedia of Philosophy, Prisoner’s Dilemma', url: 'https://plato.stanford.edu/entries/prisoner-dilemma/' } },
    'kin-selection': { term: 'Kin selection', def: 'Evolution of helping through benefits to relatives, who are likely to share the helper’s genes. W. D. Hamilton’s 1964 theory showed how altruism could evolve without needing selection between groups.', source: { label: 'Stanford Encyclopedia of Philosophy, Biological Altruism', url: 'https://plato.stanford.edu/entries/altruism-biological/' } },
    'hamiltons-rule': { term: 'Hamilton’s rule', def: 'Hamilton’s condition for a gene for helping to be favoured: the benefit to the recipient, weighted by their relatedness to the helper, must exceed the cost to the helper.', source: { label: 'Stanford Encyclopedia of Philosophy, Biological Altruism', url: 'https://plato.stanford.edu/entries/altruism-biological/' } },
    'free-rider': { term: 'Free-rider', def: 'Someone who benefits from a group effort without contributing. When each member’s own contribution costs them more than it returns, everyone has an incentive to leave the work to others.', source: { label: 'Stanford Encyclopedia of Philosophy, The Free Rider Problem', url: 'https://plato.stanford.edu/entries/free-rider/' } },
  },
  concepts: [
    {
      id: 'eoc-puzzle',
      title: 'Why helping is a puzzle',
      takeaway: 'Cooperation benefits others at a cost to the helper. In a one-off encounter, taking help without giving it pays more, so costly helping needs explaining.',
      hook: 'A storm is forecast for Friday. Helping Tom costs you an evening. If Tom is going to help you anyway, skipping gets you his help **and** keeps your evening. So why would anyone help?',
      explain: [
        '**Cooperation** means behaviour that benefits someone else, often at a cost to the one who acts. Here helping costs you 1 point and gives Tom 3. If you both help, you both come out ahead.',
        'The puzzle: in any single encounter, whoever takes help without giving it does best. [[Natural selection|natural-selection]] favours whatever leaves more descendants, so how can a costly behaviour like helping persist?',
        'Selection has no foresight or intention. Saying cooperation “evolved” means helping tendencies became more common over generations, not that anyone planned it.',
      ],
      analogy: 'It’s like a shared fridge where everyone hopes someone else buys the milk. Each person is better off letting others pay, yet if everyone does that, nobody gets milk.',
      visual: { panel: 0, caption: 'Animals and people linked by help, from family ties outward. Helping is everywhere in nature, which is exactly why its cost needs explaining.' },
      sources: [{ label: 'Stanford Encyclopedia of Philosophy: Evolutionary Game Theory', url: 'https://plato.stanford.edu/entries/game-evolutionary/' }],
      example: {
        title: 'One storm, read the table',
        matrix: { interactive: 'storms' },
        steps: [
          { text: 'Suppose Tom helps (left column). If you help too, you get **2**: his 3 minus your 1. If you skip, you get **3**. Skipping pays more.', highlight: [[0, 0], [1, 0]] },
          { text: 'Suppose Tom skips (right column). Helping gets you **−1**; skipping gets you **0**. Skipping pays more again.', highlight: [[0, 1], [1, 1]] },
          { text: 'Tom’s table is the mirror image. So for a one-off storm the incentives point to both skipping, 0 each, though both helping, 2 each, is better for both.', highlight: [[1, 1], [0, 0]] },
          { text: 'This is the [[prisoner’s dilemma|prisoners-dilemma]] shape. Test all four cells yourself and see which outcome is stable.' },
        ],
      },
      activity: { id: 'storms', mode: 'deviations' },
      check: {
        prompt: 'For a single, one-off storm, why is helping Tom puzzling?',
        matrix: { interactive: 'storms' },
        options: [
          { text: 'In a one-off storm, skipping pays you more whatever Tom does.', correct: true, feedback: 'Right. Within one encounter the free-rider comes out ahead, and you saw that both skipping is the only stable cell. That is why costly helping needs an explanation.' },
          { text: 'It isn’t puzzling: helping is good for everyone, so it naturally wins out.', misconception: 'Good things automatically spread', feedback: 'Helping is good for the pair, but that isn’t what selection rewards. In a single encounter, taking help without giving it pays more, so “it’s good” doesn’t explain how helping persists.' },
          { text: 'Both of you helping is the worst outcome for you, so nobody would choose it.', misconception: 'Misreading mutual cooperation', feedback: 'Both helping gives you 2, better than both skipping at 0. The trouble is that skipping while Tom helps gives you 3, so the temptation to free-ride is always there.' },
          { text: 'It’s only puzzling because Tom isn’t your relative; between relatives it costs nothing.', misconception: 'Helping relatives is free', feedback: 'Kinship is one route to cooperation, coming up later, but helping a relative still costs the helper something. And many cooperative acts happen between non-relatives.' },
        ],
      },
      retry: {
        prompt: 'A biologist says “helping behaviour evolved in this bird species.” What does that claim mean?',
        options: [
          { text: 'Helping tendencies became more common over generations; no bird planned it.', correct: true, feedback: 'Yes. Selection has no foresight or intention. “Evolved” describes a change in how common a trait is across generations.' },
          { text: 'The birds worked out that helping was a good strategy for their genes.', misconception: 'Evolution means conscious choice', feedback: 'A tempting shorthand, but evolutionary models describe changes in traits across generations. They don’t claim any animal calculates, or intends to help its genes.' },
          { text: 'Helping is good for the species as a whole, so nature picked it on purpose.', misconception: 'Selection has a goal', feedback: 'Selection has no purpose. Variants that leave more descendants in their setting become more common. How best to model selection among interacting individuals is still debated.' },
          { text: 'Every bird in the species now helps every other bird equally, whatever it costs them.', misconception: 'Evolved cooperation is unconditional', feedback: 'The claim says nothing that sweeping. Helping is costly, which is why it needs explaining, and models find it depends on conditions such as relatedness or meeting again.' },
        ],
      },
      trails: [
        {
          id: 'eoc-puzzle-animals',
          q: 'Do animals really help others at a cost to themselves?',
          a: 'Many do. Vampire bats regurgitate blood for group members that failed to feed, vervet monkeys give alarm calls that draw predators’ attention to themselves, and sterile worker ants and bees never reproduce at all. Biologists call behaviour altruistic when it lowers the helper’s own reproductive fitness while boosting others’.',
          sources: [{ label: 'Stanford Encyclopedia of Philosophy, Biological Altruism', url: 'https://plato.stanford.edu/entries/altruism-biological/' }],
        },
        {
          id: 'eoc-puzzle-group',
          q: 'Can’t helping just evolve because it’s good for the group?',
          a: 'That idea, group selection, has a chequered and controversial history. Groups full of altruists might outlast selfish groups, but within each group the selfish members do better than the altruists. Kin selection became the more popular explanation, though how the two relate is still argued over.',
          sources: [{ label: 'Stanford Encyclopedia of Philosophy, Biological Altruism', url: 'https://plato.stanford.edu/entries/altruism-biological/' }],
        },
      ],
    },
    {
      id: 'eoc-reciprocity',
      title: 'Meeting again changes the maths',
      takeaway: 'Direct reciprocity: when the same people meet again, today’s help can protect tomorrow’s. It depends on meeting again, memory and how often mistakes happen.',
      hook: 'But River Lane floods every winter, and Tom isn’t moving. Let’s play six storms. Tom has a simple rule: he helps before the first storm, then does whatever **you** did last time. Try anything you like.',
      activity: { id: 'storms', mode: 'play', placement: 'before-explain' },
      explain: [
        'Look at the last column: skipping always looks better *for that storm*. But Tom copied you, so a skip today cost you his help next time. Against a copier, steady helping earns 2 every storm.',
        'This is **direct reciprocity**: “I help you today; you help me later.” [[Repeated-game|repeated-game]] models, like those Axelrod and Hamilton used in 1981, show how future encounters can make cooperation worthwhile.',
        'Game theorists call Tom’s rule *[[tit-for-tat]]*. Whether reciprocity works depends on assumptions: how likely you are to meet again, whether people remember, and how often mistakes happen.',
      ],
      analogy: 'Think of a regular at a local café versus a tourist. The café has every reason to treat the regular well, because the regular will be back tomorrow.',
      visual: { panel: 1, caption: 'Help passed back and forth in repeated exchanges. A rough drawing of reciprocity, not a model of any species.' },
      sources: [{ label: 'Axelrod & Hamilton (1981), The Evolution of Cooperation', url: 'https://doi.org/10.1126/science.7466396' }],
      example: {
        title: 'Six storms against Tom, three ways',
        steps: [
          { text: '**Always help.** Tom helps every time too. You get 2 points a storm: **12** in total.' },
          { text: '**Always skip.** Storm 1: Tom helps and you get 3. From then on Tom copies your skip, so you get 0 every storm. Total: **3**.' },
          { text: '**Skip once, at storm 3.** You get 3 instead of 2 that storm. At storm 4 Tom skips while you help: −1 instead of 2. Overall you end **2 points down** on always helping.' },
          { text: 'The one-storm table never changed. What changed is that your choice today shapes Tom’s choice tomorrow.' },
        ],
      },
      check: {
        prompt: 'Skipping pays more within any single storm. Why does skipping against Tom still cost you over six storms?',
        options: [
          { text: 'Tom copies you, so today’s skip costs you his help next storm.', correct: true, feedback: 'Exactly. The future is part of the payoff. With a partner who responds to what you did, helping now protects the help you’ll get later.' },
          { text: 'It doesn’t: skipping wins every storm, so skipping must win in total too.', misconception: 'Adding up one-shot best moves', feedback: 'That would be true if Tom ignored your past moves. He doesn’t. Always skipping earned 3 in the example, against 12 for always helping.' },
          { text: 'Tom is simply kind and helps whatever you do, so skipping looks greedy.', misconception: 'Cooperation needs a saintly partner', feedback: 'Tom isn’t unconditionally kind. He copies. That conditional response is what makes helping pay; an always-helping Tom would actually reward skipping.' },
          { text: 'Repeated games force people to cooperate, no matter what anyone does.', misconception: 'Repetition guarantees cooperation', feedback: 'Repetition forces nothing. It can make helping pay, depending on meeting again, memory and mistakes. Against someone who always skips, helping still loses.' },
        ],
      },
      retry: {
        prompt: 'Tom says he’s moving away after this storm, for good. What does the direct-reciprocity model say about helping him before this last storm?',
        options: [
          { text: 'Its reason to help weakens: there’s no future help left to protect.', correct: true, feedback: 'Right. Direct reciprocity relies on meeting again. Without a future encounter, the last storm looks like the one-off game again, though other motives may still apply.' },
          { text: 'Nothing changes: you’ve been helping for years, so the model still says help.', misconception: 'Reciprocity doesn’t need a future', feedback: 'The model’s reason to help is the next encounter. Take that away and the one-storm incentives return. Habits or norms might keep you helping, but that’s a different explanation.' },
          { text: 'You definitely won’t help: nobody ever helps someone they won’t see again.', misconception: 'No future means no cooperation at all', feedback: 'That over-reaches. The reciprocity reason weakens, but other routes, like reputation with the rest of the street, can still favour helping. You’ll meet them next.' },
          { text: 'It depends only on how heavy the sandbags are this time.', misconception: 'Only the immediate cost matters', feedback: 'The cost matters, but the model’s key ingredient is the future: whether helping now protects help later. With Tom leaving, that future is gone.' },
        ],
      },
      trails: [
        {
          id: 'eoc-recip-mistakes',
          q: 'What happens to tit-for-tat if someone makes a mistake?',
          a: 'It can get stuck: one accidental skip draws a retaliation, which draws another. Forgiving strategies help. *Generous* tit-for-tat, with the standard tournament payoffs, cooperates after every cooperation and after 25% of defections. *Win-stay, lose-shift* repeats its move after a good result and switches after a bad one.',
          sources: [{ label: 'Stanford Encyclopedia of Philosophy, Prisoner’s Dilemma', url: 'https://plato.stanford.edu/entries/prisoner-dilemma/' }],
        },
        {
          id: 'eoc-recip-last-storm',
          q: 'What if everyone knows which storm will be the last?',
          a: 'Then, in theory, cooperation unravels. In the final round there’s no future to protect, so both defect; knowing that, they defect in the round before, and so on back to the start. This backward-induction argument is why it matters so much whether players know when the game ends.',
          sources: [{ label: 'Stanford Encyclopedia of Philosophy, Prisoner’s Dilemma', url: 'https://plato.stanford.edu/entries/prisoner-dilemma/' }],
        },
      ],
    },
    {
      id: 'eoc-routes',
      title: 'More routes than “you help me, I help you”',
      takeaway: 'Kin selection, direct reciprocity, reputation, partner choice and institutions are different routes to cooperation. They often overlap, and behaviour alone may not show which is at work.',
      hook: 'River Lane also has Ada, your sister, two doors down; Mr Okafor, who helps everyone but rarely needs help back; and a residents’ group with a sandbag rota. Each kind of help makes sense for a different reason.',
      explain: [
        '**[[Kin selection|kin-selection]]:** helping relatives can support copies of shared genes. [[Hamilton’s rule|hamiltons-rule]] says helping can spread when relatedness times benefit beats the cost: *rB* greater than *C*. It models gene-level consequences; nobody has to calculate it.',
        '**Reputation:** others see who contributes and help them, even when the person helped can’t repay. **Partner choice:** reliable helpers attract good partners and [[free-riders|free-rider]] get avoided.',
        '**Institutions:** agreed rules, monitoring and graduated consequences make commitments credible. Elinor Ostrom showed shared resources aren’t doomed to privatisation or central command: communities have sometimes governed them with locally adapted rules.',
      ],
      visual: { panel: 2, caption: 'A shared settlement with paths, gathering places and common water. Rules and shared places can support cooperation among people who aren’t close.' },
      sources: [
        { label: 'Hamilton (1964), The genetical evolution of social behaviour', url: 'https://doi.org/10.1016/0022-5193(64)90038-4' },
        { label: 'Nowak (2006), Five Rules for the Evolution of Cooperation', url: 'https://doi.org/10.1126/science.1133755' },
        { label: 'Ostrom, Nobel Prize lecture (2009)', url: 'https://www.nobelprize.org/prizes/economic-sciences/2009/ostrom/lecture/' },
      ],
      example: {
        title: 'Hamilton’s rule with toy numbers',
        steps: [
          { text: 'Helping costs you 1 (that’s *C*) and gives the person helped 3 (that’s *B*), as before. Use an illustrative relatedness *r* of 0.5 for your sister.' },
          { text: '*rB* is 0.5 × 3 = 1.5, which is more than *C* = 1. In the model, a tendency to help her can spread, even for a one-off storm.' },
          { text: 'For a non-relative like Tom, *r* is about 0, so *rB* is about 0, less than 1. Kinship can’t explain helping Tom; another route has to.' },
          { text: 'Now sort the street’s moments by route. Real cases often mix several routes at once.' },
        ],
      },
      activity: { id: 'routes' },
      check: {
        prompt: 'Mr Okafor helps neighbours who can rarely help him back, and now the whole street helps him. Which route fits best?',
        options: [
          { text: 'Reputation: others saw his help and reward it, though those he helped can’t repay.', correct: true, feedback: 'Right. Help comes back to him from people who know his record, not necessarily from the people he helped. That’s reputation, sometimes called indirect reciprocity.' },
          { text: 'Direct reciprocity: each person he once helped is now repaying him personally.', misconception: 'Mixing up direct and indirect reciprocity', feedback: 'Tempting, since help is flowing back to him. But many of his helpers aren’t the people he helped. What others observed and shared is what pays off.' },
          { text: 'Kin selection: he must be related to most of the people on the street, or they wouldn’t bother.', misconception: 'All cooperation is kin-based', feedback: 'Kinship is one route, but many cooperative acts happen between non-relatives. Nothing here suggests he’s related to his neighbours.' },
          { text: 'None of them: help that isn’t repaid by the same person can’t be explained.', misconception: 'Only direct repayment explains cooperation', feedback: 'Reputation, partner choice and institutions all explain help that isn’t repaid one-to-one. Direct reciprocity is only one of several routes.' },
        ],
      },
      retry: {
        prompt: 'Toy numbers for Hamilton’s rule: helping costs 2 and gives a relative a benefit of 3, with relatedness 0.5. What does the rule say?',
        options: [
          { text: '*rB* is 1.5, less than the cost of 2, so helping isn’t favoured.', correct: true, feedback: 'Right. Weight the benefit by relatedness first: 0.5 × 3 = 1.5, and 1.5 is less than 2. Kinship helps, but not at any price.' },
          { text: 'Helping a relative is always favoured, whatever the numbers.', misconception: 'Relatives are always helped', feedback: 'The rule is a comparison, not a guarantee. If the weighted benefit is smaller than the cost, as here, helping isn’t favoured in the model.' },
          { text: 'The benefit of 3 is bigger than the cost of 2, so helping is favoured.', misconception: 'Forgetting to weight by relatedness', feedback: 'That skips the *r*. The benefit counts only in proportion to relatedness: 0.5 × 3 = 1.5, which is less than 2.' },
          { text: 'The rule says the helper checks how related they are before helping.', misconception: 'Organisms calculate relatedness', feedback: 'Hamilton’s rule models gene-level consequences across generations. It isn’t a claim that anyone works out relatedness or consciously helps their genes.' },
        ],
      },
      trails: [
        {
          id: 'eoc-routes-r',
          q: 'Why use 0.5 as the relatedness of a sister?',
          a: 'Relatedness *r* is the probability that two individuals share a gene inherited from a common ancestor. For full siblings, as for parents and children, it is ½; for grandparents and grandchildren ¼; for full cousins ⅛. So helping a cousin needs a much bigger benefit to pass Hamilton’s rule.',
          sources: [{ label: 'Stanford Encyclopedia of Philosophy, Biological Altruism', url: 'https://plato.stanford.edu/entries/altruism-biological/' }],
        },
        {
          id: 'eoc-routes-ostrom',
          q: 'What did Elinor Ostrom find about managing shared resources?',
          a: 'From many field studies she concluded that common property is often surprisingly well managed, because users can create and enforce their own rules. In one example, Mongolian grasslands under traditional herding fared better than neighbouring Chinese and Russian land run as state collectives or privatised. She shared the 2009 economics prize.',
          sources: [{ label: 'NobelPrize.org, Economic Sciences 2009: popular information', url: 'https://www.nobelprize.org/prizes/economic-sciences/2009/popular-information/' }],
        },
      ],
    },
    {
      id: 'eoc-models',
      title: 'Models ask “under what conditions?”',
      takeaway: 'Cooperation models isolate one mechanism at a time. They help ask “under what conditions?” but aren’t a universal story of human nature, and cooperation isn’t automatically fair.',
      hook: 'A local paper writes up River Lane: “Proof that cooperation is in our genes. Humans are simply built to help.” The residents’ group wants to frame the article.',
      explain: [
        'Models like Tom’s copying game isolate **one** mechanism. That’s their strength. On their own, they don’t establish why a real community cooperates, whether its arrangements are voluntary, or who benefits.',
        'People learn norms, teach, talk, join groups and inherit institutions; history and power shape incentives as well as genes. Biologists also still debate how best to model selection among interacting individuals. No single rule explains all cooperation.',
        'Cooperation isn’t automatically good, either. A group can cooperate inside while increasing conflict with outsiders, and rules aren’t automatically fair.',
      ],
      sources: [{ label: 'Stanford Encyclopedia of Philosophy: Evolutionary Game Theory', url: 'https://plato.stanford.edu/entries/game-evolutionary/' }],
      example: {
        title: 'Before applying the copying game to a real street',
        steps: [
          { text: '**Do people actually meet again?** Reciprocity needs repeated encounters. A street where people move every few months may not have them.' },
          { text: '**Can they recognise and remember each other?** Copying Tom’s last move only works if you know what Tom did.' },
          { text: '**Are the incentives similar?** If helping costs far more than it gives, the toy numbers no longer apply.' },
          { text: '**What else is at work?** Norms, reputation, the rota, family ties. The model is a tool for asking under what conditions, not a story of human nature.' },
        ],
      },
      check: {
        prompt: 'What’s the main problem with the paper’s “cooperation is in our genes” headline?',
        options: [
          { text: 'It turns models of particular mechanisms into a universal story; norms, institutions and conditions matter too.', correct: true, feedback: 'Right. Each model isolates a mechanism under certain conditions. Real streets mix several routes, shaped by culture, history and power as well as genes.' },
          { text: 'Nothing wrong: the models really do prove that humans are naturally cooperative.', misconception: 'Models reveal universal human nature', feedback: 'The models show conditions under which helping can persist, such as meeting again. They don’t establish a fixed human nature, or why a particular street cooperates.' },
          { text: 'It has it backwards: the models prove people are naturally selfish.', misconception: '“Selfish genes” means selfish people', feedback: 'The models don’t show that either. They describe when costly helping can spread. They aren’t a verdict that people are, at heart, selfish or kind.' },
          { text: 'Genes have nothing to do with cooperation at all, so these models are simply useless.', misconception: 'Dismissing the models entirely', feedback: 'That over-corrects. Kin selection is a real gene-level route, and models are useful for asking under what conditions. The error is treating one model as the whole story.' },
        ],
      },
      retry: {
        prompt: 'Suppose that in a lab game, students cooperate more when told they’ll play the same partner again. What can you say about a real fishing village?',
        options: [
          { text: 'A lead worth checking: do villagers really meet again and remember each other?', correct: true, feedback: 'Yes. A lab game isolates a mechanism. Applying it means checking whether the real setting matches its assumptions, and what else is going on.' },
          { text: 'The village will cooperate too, because the lab has already proved that repetition works.', misconception: 'Lab results transfer directly', feedback: 'The lab isolates one mechanism among students. A real village has its own norms, history, institutions and incentives, so the result is a lead, not a forecast.' },
          { text: 'Nothing at all: lab games with students tell us nothing about how real communities behave.', misconception: 'Dismissing models entirely', feedback: 'Too strong. The lab shows a mechanism that can matter. The work is checking whether the village matches its conditions.' },
          { text: 'If the villagers do cooperate, their arrangement must be both fair and voluntary.', misconception: 'Cooperation is automatically fair', feedback: 'Cooperation can be unfair or imposed, and can come with conflict towards outsiders. Whether it’s voluntary, and who benefits, are separate questions.' },
        ],
      },
      trails: [
        {
          id: 'eoc-models-parochial',
          q: 'Can cooperating inside a group make conflict with outsiders worse?',
          a: 'Models suggest the two can be linked. Choi and Bowles called the mix of helping your own group and hostility to outsiders *parochial altruism*. In their simulations of conditions likely faced by late Pleistocene humans, neither trait was viable alone, but together, by promoting conflict between groups, they could evolve.',
          sources: [{ label: 'Choi & Bowles (2007), The coevolution of parochial altruism and war', url: 'https://doi.org/10.1126/science.1144237' }],
        },
        {
          id: 'eoc-models-mutual',
          q: 'Does cooperation always cost the helper something?',
          a: 'No. Biologists separate altruism, which lowers the helper’s fitness, from *mutual benefit*, which helps both sides. Mutual-benefit behaviour evolves much more easily and needs no special mechanism like kinship, because the helper gains too. Terms vary, though: some writers use “cooperation” for both.',
          sources: [{ label: 'Stanford Encyclopedia of Philosophy, Biological Altruism', url: 'https://plato.stanford.edu/entries/altruism-biological/' }],
        },
      ],
    },
  ],
  transfer: {
    intro: 'A new place, far from River Lane: a remote mountain hut where hikers stay one night and mostly never meet each other.',
    check: {
      prompt: 'Hikers leave the hut tidy and stocked with firewood for strangers. Which explanation is weakest **on its own**?',
      options: [
        { text: 'Direct reciprocity, since these hikers rarely meet again.', correct: true, feedback: 'Right. Direct reciprocity needs the same people to meet again. Reputation, norms or a hut rule can still work among strangers.' },
        { text: 'Institutions, because rules and checks only work among people who know each other.', misconception: 'Rules need personal familiarity', feedback: 'That’s what institutions add: a posted rule, a warden who checks and accepted consequences can coordinate people who never meet.' },
        { text: 'Reputation, because nobody could ever see or hear about what a hiker did.', misconception: 'Reputation needs face-to-face repayment', feedback: 'A hut logbook, other hikers or word of mouth can carry information about behaviour. Reputation works when others observe and share, even if the helped person can’t repay.' },
        { text: 'They’re all equally weak, since help among strangers can’t be explained.', misconception: 'Cooperation among strangers is inexplicable', feedback: 'Several routes explain help among strangers: reputation, norms and institutions. Only direct reciprocity really needs repeat meetings.' },
      ],
    },
    retry: {
      prompt: 'Villagers share a fishing lake and catches are falling. Based on Ostrom’s work, which approach is worth considering?',
      options: [
        { text: 'Local rules villagers agree on, with monitoring and graduated consequences for breaches.', correct: true, feedback: 'Yes. Ostrom showed communities have sometimes governed shared resources this way. It’s possible, not guaranteed, and the rules must fit the place.' },
        { text: 'Only two options exist: sell the lake to one owner, or hand it to central government.', misconception: 'Commons need privatisation or state control', feedback: 'Ostrom’s work showed shared resources aren’t inevitably doomed to those two options. Communities have sometimes governed them with their own rules.' },
        { text: 'Ask everyone to be generous, since agreed rules would only spoil the goodwill.', misconception: 'Goodwill alone is enough', feedback: 'Goodwill helps, but monitoring and accepted consequences are what make commitments credible when the temptation to overfish is strong.' },
        { text: 'Copy, word for word, the rules that worked at a lake in another country.', misconception: 'One set of rules fits everywhere', feedback: 'Ostrom stressed locally adapted rules. What works depends on the place, the people and the resource.' },
      ],
    },
  },
  recap: 'Helping is costly, so it needs explaining: meeting again, kinship, reputation, partner choice and institutions can each make cooperation pay, but the models tell you under what conditions, not a universal story of human nature.',
};

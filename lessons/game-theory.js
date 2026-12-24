// Lesson: game-theory. Schema: lesson-data.js. Registers into window.lessonData (initialised there).
window.lessonData['game-theory'] = {
  title: 'Game theory, by playing one',
  minutes: 10,
  scenario: {
    name: 'Two coffee carts',
    setup: 'You run a coffee cart on Elm Street. Ben runs the only other cart, right across the road. Every morning, before either of you can see the other, you each chalk a price on your board: **keep it at $4** or **cut to $3**. Customers go to the cheaper cart; if prices match, you split them.',
  },
  interactives: {
    carts: {
      type: 'payoff-matrix',
      players: ['You', 'Ben'],
      moves: ['Keep $4', 'Cut to $3'],
      payoffs: [
        [[3, 3], [0, 5]],
        [[5, 0], [1, 1]],
      ],
      unit: 'profit points',
      note: 'Made-up numbers, bigger is better. They are the classic prisoner’s dilemma payoffs from the guide, dressed up as coffee prices. In each cell the first number is yours, the second is Ben’s.',
      roundLabel: 'Morning',
      movePrompt: 'Chalk your price:',
      pastVerb: 'chalked',
      altLabel: 'Other price would have earned',
      opponentScript: [0, 1, 0, 1],
    },
  },
  glossary: {
    'dominant-strategy': { term: 'Dominant strategy', def: 'A move that pays you more than your other options whatever the other player does. You can pick it without guessing their move.', source: { label: 'Stanford Encyclopedia of Philosophy, Game Theory', url: 'https://plato.stanford.edu/entries/game-theory/' } },
    'nash-equilibrium': { term: 'Nash equilibrium', def: 'A set of choices where no player could do better by changing only their own move. It is named after mathematician John Nash, whose 1950 work generalized the idea.', source: { label: 'Stanford Encyclopedia of Philosophy, Game Theory', url: 'https://plato.stanford.edu/entries/game-theory/' } },
    'prisoners-dilemma': { term: 'Prisoner’s dilemma', def: 'A game where each player does better by defecting whatever the other does. Yet if both defect, both end up worse off than if both had cooperated.', source: { label: 'Stanford Encyclopedia of Philosophy, Prisoner’s Dilemma', url: 'https://plato.stanford.edu/entries/prisoner-dilemma/' } },
    'repeated-game': { term: 'Repeated game', def: 'A game the same players play over and over, knowing at each round the results of all earlier rounds. That lets them respond to each other’s past moves.', source: { label: 'Stanford Encyclopedia of Philosophy, Prisoner’s Dilemma', url: 'https://plato.stanford.edu/entries/prisoner-dilemma/' } },
    'pareto-efficiency': { term: 'Pareto efficiency', def: 'An outcome is Pareto efficient if no alternative would make someone better off without making anyone worse off. If such an alternative exists, something of value is being wasted.', source: { label: 'Stanford Encyclopedia of Philosophy, Game Theory', url: 'https://plato.stanford.edu/entries/game-theory/' } },
  },
  concepts: [
    {
      id: 'gt-ingredients',
      title: 'Your best move depends on theirs',
      takeaway: 'A “game” is any situation where your result depends on someone else’s choice. To model it, write down the players, strategies, payoffs and rules.',
      hook: 'Tomorrow morning you’ll chalk your price. Here’s the catch: how much you earn doesn’t depend only on **your** price. It depends on **Ben’s** too, and he’s deciding at the same moment without seeing yours.',
      explain: [
        'Game theory studies exactly this kind of situation, where what’s best for you depends on what someone else chooses and they’re in the same position. “Game” doesn’t mean fun or trivial: setting prices, negotiating and picking a shared technology all count.',
        'To model one, write down four things. The **players**: you and Ben. Their **strategies**: keep $4 or cut to $3. The **payoffs**: how each of you ranks every outcome. The **rules**: you both choose at once, without seeing the other’s board.',
        'Payoffs don’t have to be money. If Ben cares about staying friendly with you, that belongs in his payoffs too. A model is only as good as its account of who acts, what they know and what they value.',
      ],
      analogy: 'A payoff table works like ordering at a restaurant where you pick the row and Ben picks the column, and neither of you sees what you got until both orders are in.',
      visual: { panel: 0, caption: 'Two people facing branching paths: where each route leads depends on the route the other person takes.' },
      sources: [{ label: 'Stanford Encyclopedia of Philosophy: Game Theory', url: 'https://plato.stanford.edu/entries/game-theory/' }],
      example: {
        title: 'Reading the payoff table',
        matrix: { interactive: 'carts' },
        steps: [
          { text: 'Each cell is one possible morning. **Your** choice picks the row; **Ben’s** choice picks the column.' },
          { text: 'In each cell the first number is yours and the second is Ben’s. Top-left: you both keep $4 and split the customers, so you get **3** and Ben gets **3**.', highlight: [[0, 0]] },
          { text: 'Top-right: you keep $4 but Ben cuts to $3. Customers walk across the road: **0** for you, **5** for Ben.', highlight: [[0, 1]] },
          { text: 'In both cells you made the same choice, yet your profit swung from 3 to 0. Only Ben’s choice changed, and that dependence is what makes this a game.', highlight: [[0, 0], [0, 1]] },
        ],
      },
      check: {
        prompt: 'Which detail would you most need before predicting what you and Ben will chalk tomorrow?',
        options: [
          { text: 'How Ben ranks each outcome: whether he cares only about profit, or also about, say, staying friendly.', correct: true, feedback: 'Right. Payoffs (how each player ranks the outcomes) are one of the four ingredients, and they don’t have to be money. Change what Ben values and you can change the whole game.' },
          { text: 'Nothing about Ben. Just work out which price is best for you on its own.', misconception: 'Deciding in isolation', feedback: 'Tempting, because most everyday choices feel like that. But keeping $4 earns you 3 or 0 depending only on Ben. When choices interact, you can’t score your own move without considering theirs.' },
          { text: 'Whether pricing even counts. It’s business, not a game, so game theory doesn’t apply.', misconception: '“Game” means play', feedback: 'The word misleads people. In game theory a “game” is any situation where choices interact: pricing, negotiating, choosing a shared standard. Nothing about it has to be fun.' },
          { text: 'The exact dollar amounts, because payoffs only count when they’re money.', misconception: 'Payoffs must be money', feedback: 'Money makes payoffs easy to illustrate, but a payoff is how a player ranks outcomes. Safety, fairness, reputation and helping others can all count.' },
        ],
      },
      retry: {
        prompt: 'Two flatmates each decide whether to clean the shared kitchen this weekend. What makes this a “game” in the game-theory sense?',
        options: [
          { text: 'How well each flatmate’s choice turns out depends on what the other one does.', correct: true, feedback: 'Exactly. Interdependence is the defining feature: if I clean, my weekend looks different depending on whether you clean too. The same is true of you and Ben.' },
          { text: 'One flatmate will win and the other will lose.', misconception: 'Games need a winner and a loser', feedback: 'Many games have no loser: both flatmates can end up better off, or both worse off, together. What makes it a game is that the choices affect each other, not that someone wins.' },
          { text: 'They’re competing for the weekend, and game theory is only about competition.', misconception: 'Game theory = competition only', feedback: 'Game theory covers cooperation and coordination too, like choosing a shared standard or keeping a kitchen clean. Competition is just one kind of game.' },
          { text: 'It isn’t one, since no money is involved.', misconception: 'Payoffs must be money', feedback: 'A clean kitchen, a free weekend and fairness all count as payoffs. Payoffs are how each player ranks outcomes, in whatever terms they care about.' },
        ],
      },
    },
    {
      id: 'gt-best-response',
      title: 'Best response: what pays, given their move',
      takeaway: 'A best response is the move that pays you most given what the other player does. In the coffee-cart game, cutting is your best response whatever Ben does.',
      hook: 'Let’s play. You’ll chalk a price for four mornings. Ben has already chalked his for each morning, and you’ll see it right after you choose. **There are no wrong answers here.** Just watch what you earn, and what you *would* have earned.',
      activity: { id: 'carts', mode: 'play', placement: 'before-explain' },
      explain: [
        'Look at the hindsight column from your four mornings. On mornings Ben kept $4, cutting would have earned you **5 instead of 3**. On mornings Ben cut, cutting would have earned you **1 instead of 0**.',
        'A **best response** is the move that does best *given* what the other player does. Something special happens in this game: cutting is your best response to **both** of Ben’s moves. You don’t need to guess his price to know that cutting pays you more. (Game theorists call a move like that *[[dominant|dominant-strategy]]*.)',
        'Ben faces the mirror image of your table, so cutting is his best response too.',
      ],
      analogy: 'Picture an umbrella that somehow beats having no umbrella in rain *and* in sunshine. You’d carry it without checking the forecast. Cutting is that umbrella: you don’t need Ben’s forecast.',
      example: {
        title: 'Find your best response, column by column',
        matrix: { interactive: 'carts' },
        steps: [
          { text: 'Suppose Ben keeps $4 (left column). Compare your two cells: keep gives you **3**, cut gives you **5**. Your best response is to cut.', highlight: [[0, 0], [1, 0]] },
          { text: 'Suppose Ben cuts (right column). Keep gives you **0**, cut gives you **1**. Your best response is to cut again.', highlight: [[0, 1], [1, 1]] },
          { text: 'You got the same answer in both columns, so cutting pays you more **whatever** Ben does.', highlight: [[1, 0], [1, 1]] },
          { text: 'Now take Ben’s view and read the **second** numbers along each row. If you keep $4, he gets 3 for keeping and 5 for cutting. If you cut, he gets 0 for keeping and 1 for cutting. Cutting wins for him too.', highlight: [[0, 1], [1, 1]] },
        ],
      },
      check: {
        prompt: 'This morning Ben kept his price at $4. Using the table, what’s your best response?',
        matrix: { interactive: 'carts' },
        options: [
          { text: 'Cut to $3. Given Ben’s $4, cutting earns you 5 instead of 3.', correct: true, feedback: 'Yes. A best response compares your options while holding Ben’s choice fixed. In his column (keeps $4), 5 beats 3.' },
          { text: 'Keep $4. Matching his price is the fair response, so it’s the best one.', misconception: 'Best = fair', feedback: 'Fairness might matter to you, and if it does it belongs in your payoffs. But with the payoffs in this table, a best response is simply the move with the bigger number given Ben’s choice, and 5 beats 3.' },
          { text: 'Keep $4. Both keeping $4 gives the biggest total (3 + 3 = 6).', misconception: 'Best response maximizes the group total', feedback: 'That’s the best outcome for the *pair*, which is a different question. A best response looks only at your own payoff given what Ben does. This gap between “best for me” and “best for us” is the heart of the puzzle, and it comes back in concept 4.' },
          { text: 'It depends on what Ben does tomorrow.', misconception: 'A best response needs a forecast', feedback: 'A best response is always relative to a given choice by the other player, and here you were told it: $4. There’s nothing left to guess.' },
        ],
      },
      retry: {
        prompt: 'Next morning, Ben cut to $3. What’s your best response, and why?',
        matrix: { interactive: 'carts' },
        options: [
          { text: 'Cut to $3. In Ben’s “cut” column you get 1 for cutting and 0 for keeping.', correct: true, feedback: 'Right: stay in Ben’s column and compare your two numbers. 1 beats 0. It isn’t a happy result, but a best response is about the better option, not a good outcome.' },
          { text: 'Keep $4. Someone has to stop the price war, and both keeping $4 pays more.', misconception: 'Best response = best joint outcome', feedback: 'Both keeping $4 would be better for the pair, but Ben has already cut. Given that, keeping $4 gets you 0 and cutting gets you 1. A best response holds the other player’s move fixed.' },
          { text: 'Neither. Once Ben cuts, you get nothing whatever you do.', misconception: 'Your choice stops mattering once they’ve moved', feedback: 'Check the right-hand column: keeping gives you 0, cutting gives you 1. Your choice still changes your payoff, just over a smaller range.' },
        ],
      },
    },
    {
      id: 'gt-nash',
      title: 'Nash equilibrium: the “nobody switches alone” test',
      takeaway: 'A Nash equilibrium is an outcome where no player can gain by changing only their own move. Test it by checking each player’s solo switch.',
      hook: 'A few weeks later, you and Ben both chalk $3 every single morning. Neither of you is happy, earning 1 point a day each. So why does nobody budge?',
      predict: {
        prompt: 'Quick guess (no score): if you alone go back to $4 tomorrow while Ben stays at $3, what happens to your profit?',
        options: ['It goes up', 'It goes down', 'It stays the same'],
        reveal: 'Read it off the table: Ben stays in the “cut” column, and you move from 1 (cut) to 0 (keep). Going back alone makes you **worse** off. Ben is in exactly the same position, which is why nobody budges.',
      },
      explain: [
        'A **[[Nash equilibrium|nash-equilibrium]]** is an outcome where no player can do better by changing **only their own** move while the other player’s move stays fixed. It’s a test of stability, not of quality.',
        'To test any cell, ask two questions. “If I switch alone, do I gain?” and “If the other player switches alone, do they gain?” If both answers are **no**, the cell is an equilibrium. A single “yes” is enough to rule it out.',
        'Some games have several equilibria, and equilibrium is a property of the model. It isn’t proof that real people calculate this way or that they’ll always land there.',
      ],
      analogy: 'Think of a marble resting at the bottom of a bowl: nudge it either way and it rolls back. An unstable outcome is a marble balanced on top of an upside-down bowl, where one nudge sends it away.',
      sources: [{ label: 'Stanford Encyclopedia of Philosophy: Game Theory', url: 'https://plato.stanford.edu/entries/game-theory/' }],
      example: {
        title: 'Test one cell, step by step',
        matrix: { interactive: 'carts' },
        steps: [
          { text: 'Start at top-left, where you both keep $4 and earn 3 each. This is the cell both of you would love.', highlight: [[0, 0]] },
          { text: 'Question 1: you switch alone to $3 while Ben stays at $4. You move down a row to 5 instead of 3. You gain, so you would switch.', highlight: [[0, 0], [1, 0]] },
          { text: 'One “yes” is enough. **Both keeping $4 is NOT an equilibrium**, even though it’s the best cell for the pair. (Ben’s solo switch would also gain him 5 instead of 3.)', highlight: [[0, 0], [0, 1]] },
          { text: 'Your turn next: test all four cells yourself and see which ones survive.' },
        ],
      },
      activity: { id: 'carts', mode: 'deviations' },
      check: {
        prompt: 'You and Ben are both at $3, earning 1 each. Why is this a Nash equilibrium?',
        matrix: { interactive: 'carts' },
        options: [
          { text: 'If either of you switched alone to $4, that person would drop from 1 to 0, so neither gains by switching alone.', correct: true, feedback: 'Exactly. You tested it: each player’s solo switch loses a point. That is the whole definition, and it says nothing about whether the outcome is good.' },
          { text: 'It’s the best result either of you can get.', misconception: 'Equilibrium = the best outcome', feedback: 'It’s nearly the worst: both keeping $4 gives you 3 each. Equilibrium is about stability (no one gains by switching alone), not about how good the outcome is.' },
          { text: 'You both chose the same move.', misconception: 'Equilibrium = matching moves', feedback: 'Matching isn’t the test. Both keeping $4 also matches, and it isn’t an equilibrium, because either of you would gain (3 → 5) by cutting alone.' },
          { text: 'If you both switched to $4 together, you’d lose out.', misconception: 'Testing joint switches', feedback: 'The opposite is true: if you both switched to $4 together, you’d each go from 1 to 3. The Nash test only checks one player switching alone, which is exactly why a pair can get stuck.' },
        ],
      },
      retry: {
        prompt: 'Ben says: “Right now I’m at $4 and you’re at $3. That’s an equilibrium, I’ve already lost my customers anyway.” Is (you $3, Ben $4) a Nash equilibrium?',
        matrix: { interactive: 'carts' },
        options: [
          { text: 'No. Ben could switch alone to $3 and go from 0 to 1.', correct: true, feedback: 'Right. One player with a profitable solo switch is enough to rule a cell out. Ben gains by cutting, so this cell is unstable.' },
          { text: 'Yes. You’re getting your best possible payoff, 5.', misconception: 'Only one player needs to be content', feedback: 'You would stay put, true. But equilibrium requires that **every** player gains nothing by switching alone, and Ben gains (0 → 1) by cutting.' },
          { text: 'Yes. Any outcome where the two moves differ is stable.', misconception: 'Different moves = stable', feedback: 'Whether the moves differ isn’t the test. Here Ben would gain by switching alone to $3, so the cell isn’t stable.' },
          { text: 'You can’t tell without knowing what Ben will do next week.', misconception: 'Equilibrium depends on forecasting', feedback: 'The test is a snapshot of one cell: compare each player’s payoff there with what they’d get by switching alone. All of that is on the table, and no forecast is needed.' },
        ],
      },
    },
    {
      id: 'gt-not-fair',
      title: 'Stable isn’t the same as good',
      takeaway: 'An equilibrium can leave everyone worse off. “No one gains by switching alone” says nothing about switching together. Changing the rules or payoffs can change the equilibrium.',
      hook: 'You bump into Ben at the bank. “We’re both stuck on 1 a day,” he says. “If we both kept $4 we’d each make 3.” You shake on it: $4 from tomorrow. Nobody can check the other’s board until it’s too late.',
      predict: {
        prompt: 'Quick guess (no score): tomorrow morning, with only the handshake, what does the table say each of you is tempted to chalk?',
        options: ['$4, as agreed', '$3', 'No idea'],
        reveal: 'The table hasn’t changed. If Ben keeps his word and chalks $4, you’d make 5 by cutting instead of 3, and he faces the same temptation. A handshake changes the words, not the payoffs, which is why the deal is fragile.',
      },
      visual: { panel: 1, caption: 'A bridge only spans the gap if both sides build their half. Mutual cooperation needs both players.' },
      explain: [
        'This is the classic **[[prisoner’s dilemma|prisoners-dilemma]]**. Each of you, following your own incentives, ends up at (cut, cut), even though you’d both prefer (keep, keep). It isn’t a claim that people are selfish. It shows how individual incentives can block an outcome everyone wants.',
        'So **equilibrium doesn’t mean best, fair or good.** “No one gains by switching alone” says nothing about whether the group could gain by switching *together*. [[Efficiency|pareto-efficiency]] and fairness need separate criteria.',
        'What can help is changing the game itself: meeting again every day ([[repeated play|repeated-game]]), being able to see and respond to each other’s prices (monitoring), or new incentives such as a penalty for breaking the deal. These **can** change which outcomes are stable. They don’t guarantee it.',
      ],
      sources: [{ label: 'Open Yale Courses, ECON 159 Lecture 1', url: 'https://oyc.yale.edu/economics/econ-159/lecture-1' }],
      example: {
        title: 'Change the rules, re-run the test',
        matrix: { interactive: 'carts', payoffs: [[[3, 3], [0, 2]], [[2, 0], [-2, -2]]] },
        steps: [
          { text: 'Suppose the street association fines any cart that cuts below $4: **minus 3 points**. Subtract 3 from the payoff of whoever cuts. The table above already shows the new numbers.' },
          { text: 'Test “both keep $4”. If you cut alone you’d get 5 − 3 = **2**, which is less than 3. Ben’s case is the same. Nobody gains by switching alone, so this cell is **now stable**.', highlight: [[0, 0], [1, 0]] },
          { text: 'Test “both cut”. If you switch alone to $4 you’d get **0** instead of −2. You gain, so this cell is **no longer** an equilibrium.', highlight: [[1, 1], [0, 1]] },
          { text: 'Same people, same prices, different rules, and a different equilibrium. That’s why game theory is used to ask how rules, information and enforcement change incentives.' },
        ],
      },
      check: {
        prompt: 'A friend says: “Both carts at $3 is a Nash equilibrium, so it must be the efficient, sensible outcome.” What’s wrong with that?',
        options: [
          { text: 'Equilibrium only means no one gains by switching alone. Here both would be better off switching together to $4.', correct: true, feedback: 'Exactly. Stable and good are separate questions. In the dilemma the equilibrium leaves both players worse off than mutual cooperation.' },
          { text: 'Nothing. An equilibrium is by definition the best outcome available.', misconception: 'Equilibrium = optimal', feedback: 'That’s the most common mix-up. (Keep, keep) gives you 3 each, and (cut, cut) gives 1 each. The equilibrium is the worse one. Equilibrium describes stability, not quality.' },
          { text: 'Nothing. Competition always settles on the fairest price.', misconception: 'Equilibrium = fair', feedback: 'Fairness is a separate criterion that needs its own values, written into the payoffs or the rules. Nothing in the “no solo switch” test checks for fairness.' },
          { text: 'The friend is wrong because (cut, cut) isn’t really an equilibrium.', misconception: 'Doubting the maths because the result is bad', feedback: 'It is an equilibrium. You tested it yourself: either cart switching alone to $4 drops from 1 to 0. The problem isn’t the equilibrium. It’s the leap from “stable” to “good”.' },
        ],
      },
      retry: {
        prompt: 'Which change is most likely to help you and Ben actually stay at $4?',
        options: [
          { text: 'Something that changes the game: meeting every day and seeing each other’s prices, or a penalty for undercutting.', correct: true, feedback: 'Right. Repeated interaction, monitoring and changed incentives alter the game, and with it which outcomes are stable. The fine example showed the arithmetic.' },
          { text: 'A sincere promise to keep $4, with no way to check it.', misconception: 'Talk alone changes the payoffs', feedback: 'A promise is a start, but if nothing changes the payoffs, cutting still pays 5 instead of 3 when the other keeps their word. The exception: if breaking your word costs you something you truly care about, that cost is a change in payoffs.' },
          { text: 'Nothing can help. The equilibrium is fixed forever.', misconception: 'Equilibrium is destiny', feedback: 'The equilibrium belongs to *these* rules and payoffs. Repeated interaction, monitoring or changed incentives can change the game, as the fine example showed.' },
          { text: 'Both of you thinking harder about the table.', misconception: 'Smarter reasoning escapes the dilemma', feedback: 'Thinking harder about this table leads straight back to cutting, and that is the dilemma. The way out is changing the game, not out-thinking it.' },
        ],
      },
      trails: [
        {
          id: 'gt-not-fair-name',
          q: 'Where does the name “prisoner’s dilemma” come from?',
          a: 'In early 1950 Merrill Flood and Melvin Dresher, at the RAND Corporation, had colleagues play the game a hundred times in a row. Albert Tucker later dressed it up as a story about two prisoners, with prison sentences as payoffs, for a talk to Stanford psychologists. The name is usually credited to Tucker, but its earliest known printed use is from 1957.',
          sources: [{ label: 'Stanford Encyclopedia of Philosophy, Prisoner’s Dilemma', url: 'https://plato.stanford.edu/entries/prisoner-dilemma/' }],
        },
        {
          id: 'gt-not-fair-tit-for-tat',
          q: 'Does cooperation win out when the game is repeated?',
          a: 'Sometimes. Robert Axelrod ran computer tournaments of the repeated game. Both were won by Tit for Tat: cooperate in the first round, then copy the other player’s last move. Axelrod and Hamilton (1981) showed how cooperation based on reciprocity can get started and hold its ground. But it’s no guarantee: Tit for Tat came only fourteenth in a later tournament.',
          sources: [{ label: 'Axelrod & Hamilton (1981), The evolution of cooperation', url: 'https://doi.org/10.1126/science.7466396' }, { label: 'Stanford Encyclopedia of Philosophy, Prisoner’s Dilemma', url: 'https://plato.stanford.edu/entries/prisoner-dilemma/' }],
        },
        {
          id: 'gt-not-fair-price-fixing',
          q: 'Could two rival carts legally agree to keep prices high?',
          a: 'In the United States, almost certainly not. The FTC says a plain agreement among competitors to fix prices is almost always illegal, and people who knowingly join one can face criminal prosecution. Each business is expected to set its own prices. Matching a rival’s price is fine, as long as it isn’t based on any agreement or coordination.',
          sources: [{ label: 'US Federal Trade Commission, Price fixing', url: 'https://www.ftc.gov/advice-guidance/competition-guidance/guide-antitrust-laws/dealings-competitors/price-fixing' }],
        },
      ],
    },
  ],
  transfer: {
    intro: 'A new situation, with no coffee involved. Two teams at your company must each pick a file format for a shared project. Use the same switching test.',
    check: {
      prompt: 'Both formats are equally good. If the teams match, each scores 2 (work flows smoothly). If they differ, each scores 0 (endless converting). Which outcomes are Nash equilibria?',
      matrix: { players: ['Team A', 'Team B'], moves: ['Alpha', 'Beta'], payoffs: [[[2, 2], [0, 0]], [[0, 0], [2, 2]]], unit: 'points' },
      options: [
        { text: 'Both on Alpha, and both on Beta. In either one, a team switching alone drops from 2 to 0.', correct: true, feedback: 'Yes, two equilibria. Nothing in the payoffs picks between them. Which one the teams land on depends on expectations, convention or leadership.' },
        { text: 'None. Neither team has a move that’s best whatever the other does, so there’s no equilibrium.', misconception: 'An equilibrium needs a dominant move', feedback: 'The coffee carts had a move that was best whatever the other did, but that isn’t required. Run the test: at (Alpha, Alpha), switching alone takes a team from 2 to 0. It’s stable.' },
        { text: 'Only one of them. A game has exactly one equilibrium.', misconception: 'Every game has a single equilibrium', feedback: 'Games can have several equilibria. Here both matching outcomes pass the switching test, and nothing in the payoffs picks between them.' },
        { text: 'One team on Alpha, the other on Beta, so each keeps its own preference.', misconception: 'A mismatch is a stable compromise', feedback: 'At a mismatch each team scores 0 and would gain 2 by switching alone to match. That makes it the least stable outcome on the table.' },
      ],
    },
    retry: {
      prompt: 'Same two teams, but now Beta is better: matching on Beta gives 3 each, matching on Alpha gives 2 each, a mismatch gives 0. Both teams have used Alpha for years. Which statement is right?',
      matrix: { players: ['Team A', 'Team B'], moves: ['Alpha', 'Beta'], payoffs: [[[2, 2], [0, 0]], [[0, 0], [3, 3]]], unit: 'points' },
      options: [
        { text: '(Alpha, Alpha) is still an equilibrium. A team that switches to Beta alone drops from 2 to 0, so they can stay stuck on the worse format.', correct: true, feedback: 'Right. That’s how a better standard can be hard to reach: each team fears adopting it alone. Getting to (Beta, Beta) takes coordination, such as a joint decision or a leader going first.' },
        { text: '(Alpha, Alpha) can’t be an equilibrium any more, since Beta is better.', misconception: 'Equilibrium = the best outcome', feedback: 'Run the test instead of judging the outcome. From (Alpha, Alpha), a team switching alone to Beta gets 0, which is less than 2, so nobody gains alone and the cell is stable, even though a better one exists.' },
        { text: 'Each team should switch to Beta right away on its own.', misconception: 'Ignoring the other player', feedback: 'Switching alone while the other team stays on Alpha gives 0, worse than the 2 you have now. Your best move still depends on theirs.' },
        { text: 'Neither matching outcome is an equilibrium, so they’ll keep flipping back and forth.', misconception: 'Coordination games are unstable', feedback: 'Both matching cells pass the switching test: leaving either one alone drops a team to 0. The game has two stable outcomes, not none.' },
      ],
    },
  },
  recap: 'In a game your best move depends on others’ moves; a Nash equilibrium is where nobody gains by switching alone, which can be stable without being fair or good for anyone, and changing the rules or payoffs can change where that point is.',
};

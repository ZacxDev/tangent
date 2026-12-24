// Lesson: opportunity-cost. Schema: lesson-data.js. Registers into window.lessonData (initialised there).
window.lessonData['opportunity-cost'] = {
  title: 'Opportunity cost, one free hour at a time',
  minutes: 10,
  scenario: {
    name: 'Sam’s free hour',
    setup: 'Sam finishes work at five and has one free hour before dinner. Tonight there are three realistic options: pick up a $24 shift at the café downstairs, go for a run, or watch an episode of a show. Sam is made up, and so are the prices.',
  },
  interactives: {
    nextBest: {
      type: 'compare',
      prompt: 'Sam picks the run. What did the run cost? It depends on what Sam would **really** have done instead. View each version of tonight.',
      facts: [
        { id: 'chose', label: 'What Sam chose' },
        { id: 'shift', label: 'Is the shift a realistic option?' },
        { id: 'nextBest', label: 'The best alternative Sam would really take' },
        { id: 'cost', label: 'Opportunity cost of the run' },
        { id: 'notCost', label: 'NOT the opportunity cost' },
      ],
      scenarios: [
        { id: 'wouldWork', label: 'Sam would have worked', values: { chose: 'The run', shift: 'Yes, and Sam would take it', nextBest: 'The $24 shift', cost: 'About $24 of pay: a rough measure of what was given up', notCost: 'The shift **plus** the show added together' } },
        { id: 'wouldWatch', label: 'Sam would have watched', values: { chose: 'The run', shift: 'Yes, but Sam wouldn’t take it', nextBest: 'An episode of the show', cost: 'The enjoyment Sam would have got from the show', notCost: '$24: Sam was never going to work that shift' } },
        { id: 'shiftTaken', label: 'The shift is gone', values: { chose: 'The run', shift: 'No, someone else took it', nextBest: 'An episode of the show', cost: 'The enjoyment Sam would have got from the show', notCost: '$24: an option Sam can’t have isn’t given up' } },
      ],
      predict: {
        prompt: 'Does the run cost Sam the same in every version of tonight?',
        options: ['Yes, an hour is an hour', 'No, it depends on the alternative', 'It costs nothing, since running is free'],
      },
      observe: 'Same choice, same hour, different opportunity cost. It’s the value of the one best alternative Sam would realistically take, so it changes when that alternative changes, and it is never the sum of everything Sam didn’t do.',
      note: 'Illustrative numbers. Money is only a rough measure when it captures what Sam actually values.',
    },
    costs: {
      type: 'sorter',
      prompt: 'Thirty minutes into a boring film, Sam is deciding whether to stay. Sort each item: is it a **sunk cost**, the **opportunity cost** of staying, or **doesn’t count**?',
      buckets: [
        { id: 'sunk', label: 'Sunk cost' },
        { id: 'opp', label: 'Opportunity cost of staying' },
        { id: 'none', label: 'Doesn’t count' },
      ],
      items: [
        { id: 'ticket', text: 'The $15 Sam already paid for the nonrefundable ticket.', bucket: 'sunk', why: 'It’s spent whether Sam stays or leaves, so it can’t change which choice is better now.' },
        { id: 'dinner', text: 'Dinner with a friend who just texted, which Sam would pick if leaving.', bucket: 'opp', why: 'It’s the best alternative Sam would actually take with the next 90 minutes, so staying gives it up.' },
        { id: 'minutes', text: 'The 30 minutes of the film Sam has already sat through.', bucket: 'sunk', why: 'Time already spent is gone either way. Only the time still ahead is up for choice.' },
        { id: 'concert', text: 'A concert in another city that Sam couldn’t reach tonight.', bucket: 'none', why: 'An option Sam can’t take isn’t really given up. Only feasible alternatives count.' },
        { id: 'sleep', text: 'Going home to sleep, which Sam would enjoy less than dinner.', bucket: 'none', why: 'Opportunity cost is the **best** alternative, not every rejected one. Dinner beats sleep, so sleep isn’t added on top.' },
      ],
      observe: 'Only one thing counts as the cost of staying: the best realistic alternative for the time still ahead. What’s already spent drops out of the comparison, and so do the alternatives Sam couldn’t or wouldn’t take.',
    },
  },
  glossary: {
    'scarcity': { term: 'Scarce resource', def: 'Something people want more of than is available, such as time, money or attention. Economists call this scarcity: human wants exceed what is available, so choices have to be made.', source: { label: 'OpenStax, Principles of Economics 3e, 1.1 What Is Economics', url: 'https://openstax.org/books/principles-economics-3e/pages/1-1-what-is-economics-and-why-is-it-important' } },
    'trade-off': { term: 'Trade-off', def: 'Giving up some of one thing to get more of another, because limited time or money rules out having everything. On a budget line, each extra unit of one good costs some of the other.', source: { label: 'OpenStax, Principles of Economics 3e, 2.1 Budget constraints', url: 'https://openstax.org/books/principles-economics-3e/pages/2-1-how-individuals-make-choices-based-on-their-budget-constraint' } },
    'systematic-review': { term: 'Systematic review', def: 'A review that gathers the research on a clearly defined question using explicit, standard methods, to give an objective and transparent overview of all the evidence.', source: { label: 'Cochrane, What are systematic reviews?', url: 'https://www.cochrane.org/evidence/what-are-systematic-reviews' } },
    'compound-growth': { term: 'Compound growth', def: 'Growth where earnings are added to the original sum and then earn returns themselves, so growth builds on growth. Compound interest, interest earned on interest, is the classic case.', source: { label: 'Investor.gov (US SEC), What is compound interest?', url: 'https://www.investor.gov/additional-resources/information/youth/teachers-classroom-resources/what-compound-interest' } },
  },
  concepts: [
    {
      id: 'oc-best-forgone',
      title: 'The best alternative you give up',
      takeaway: 'Opportunity cost is the value of the best alternative you would realistically have taken instead, not the sum of every option you skipped.',
      hook: 'Sam laces up for a run. A friend says: “You just gave up $24, **and** an episode of your show.” Is that what the run cost?',
      explain: [
        'Time, money and attention are limited, so using them one way rules out another. **Opportunity cost** is the value of the **best alternative you give up**.',
        'Count only the next-best option, the one you would really have taken. The shift and the show compete for the same hour, so Sam could never have had both. Adding them overstates the cost.',
        'Only realistic options count. An option that’s unaffordable, unavailable or clashes with a commitment isn’t really given up.',
      ],
      analogy: 'Picking one seat on a crowded train: the cost is the one other seat you’d have taken, not every seat in the carriage.',
      visual: { panel: 0, caption: 'One path taken, the best alternative faded behind it: that faded path is the opportunity cost.' },
      sources: [{ label: 'OpenStax, Principles of Economics 3e: how individuals make choices', url: 'https://openstax.org/books/principles-economics-3e/pages/2-1-how-individuals-make-choices-based-on-their-budget-constraint' }],
      example: {
        title: 'Four steps for Sam’s hour',
        steps: [
          { text: '**Name the [[scarce resource|scarcity]]:** one free hour, this evening.' },
          { text: '**List the feasible options:** the $24 shift, a run, an episode of the show.' },
          { text: '**Pick the one Sam would really take instead of the run.** Suppose it’s the shift. Then $24 is a rough measure of what the run cost.' },
          { text: '**Don’t add the rest.** The show isn’t added on top: Sam couldn’t have worked and watched in the same hour.' },
        ],
      },
      activity: { id: 'nextBest' },
      check: {
        prompt: 'Sam would honestly have watched the show instead of running, and would never have taken the shift. What’s the opportunity cost of the run?',
        options: [
          { text: 'The enjoyment Sam would have got from the show.', correct: true, feedback: 'Right. The show is the best alternative Sam would really take, so its value is the cost. The shift was never in play.' },
          { text: '$24, because the shift was on offer.', misconception: 'Any available option sets the cost', feedback: 'The shift was available, but Sam wouldn’t have taken it. Opportunity cost uses the alternative you would actually choose, not just any option on the table.' },
          { text: '$24 plus the show: the total of everything Sam didn’t do.', misconception: 'Summing every rejected option', feedback: 'Tempting, since both were skipped. But they compete for the same hour: Sam could only ever have had one. Count only the best alternative.' },
          { text: 'Nothing, because running is free.', misconception: 'Free means costless', feedback: 'No money changes hands, but the hour still goes. Whatever Sam would have done with it is the cost.' },
        ],
      },
      retry: {
        prompt: 'Tonight the café shift has already gone to someone else. Sam runs. What’s the opportunity cost?',
        options: [
          { text: 'The value of the best option still open, the show.', correct: true, feedback: 'Yes. Only feasible alternatives count. With the shift gone, the show is the best thing Sam gave up.' },
          { text: '$24, since that’s what an hour of Sam’s time is worth.', misconception: 'Time has one fixed price', feedback: 'There’s no single price on Sam’s hour. It depends on the alternatives actually open tonight, and the shift isn’t one of them.' },
          { text: 'The shift and the show together.', misconception: 'Summing every rejected option', feedback: 'The shift isn’t available, and even if it were, Sam could only do one thing with the hour. Count just the best feasible alternative.' },
          { text: 'There isn’t one, since the best-paid option is gone.', misconception: 'Only money options count', feedback: 'Opportunity cost isn’t only about money. The show still has value to Sam, and running gives it up.' },
        ],
      },
      trails: [
        {
          id: 'oc-best-forgone-budget-line',
          q: 'How do economists draw a choice like Sam’s on a graph?',
          a: 'With a *budget constraint*: a line showing every combination of two things you can just afford. Its slope is the opportunity cost of the good on the horizontal axis. In OpenStax’s textbook example, each extra bus ticket costs a quarter of a burger.',
          sources: [{ label: 'OpenStax, Principles of Economics 3e, 2.1 Budget constraints', url: 'https://openstax.org/books/principles-economics-3e/pages/2-1-how-individuals-make-choices-based-on-their-budget-constraint' }],
        },
        {
          id: 'oc-best-forgone-ppf',
          q: 'Do whole countries face opportunity costs too?',
          a: 'Yes. Economists use a *production possibilities frontier* to show what a society can produce with limited resources, say healthcare and education. Its slope is the opportunity cost, and it usually steepens: shifting ever more resources into one area costs more and more of the other.',
          sources: [{ label: 'OpenStax, Principles of Economics 3e, 2.2 The production possibilities frontier', url: 'https://openstax.org/books/principles-economics-3e/pages/2-2-the-production-possibilities-frontier-and-social-choices' }],
        },
      ],
    },
    {
      id: 'oc-not-money',
      title: 'Not the same as what you pay',
      takeaway: 'An expense is money paid; an opportunity cost is the benefit of the alternative displaced. A free option can still cost you time and attention.',
      hook: 'Sam’s workplace offers a free two-hour evening class on spreadsheets. “It’s free,” says a colleague, “so you lose nothing by going.”',
      predict: {
        prompt: 'Quick guess (no score): does the free class cost Sam anything?',
        options: ['No, it’s free', 'Yes, but only if Sam has to pay later', 'Yes, the best use of those two hours'],
        reveal: 'The class charges nothing, but it uses two hours Sam could have spent on rest, paid work or a friend. The best of those is the opportunity cost.',
      },
      explain: [
        'An **expense** is money paid. An **opportunity cost** is the benefit of the alternative you displace. They overlap, but they aren’t the same thing.',
        'Money can help measure the sacrifice, but it misses non-money value. A free class still uses hours. Time and attention are scarce resources too.',
        'Behavioral research suggests people tend to notice cash they pay but neglect benefits they quietly forgo. So the free option is exactly where opportunity cost is easiest to miss.',
      ],
      sources: [{ label: 'Royal Swedish Academy of Sciences, scientific background on Richard Thaler (2017)', url: 'https://www.nobelprize.org/uploads/2018/06/advanced-economicsciences2017.pdf' }],
      example: {
        title: 'Pricing a free class',
        steps: [
          { text: '**Expense:** $0. Nobody sends Sam a bill.' },
          { text: '**Scarce resource:** two evening hours, plus the attention to sit through a class.' },
          { text: '**Best realistic alternative:** suppose it’s two $24 shifts. Then about $48 is a rough measure of what the class costs Sam.' },
          { text: 'If Sam would rather have rested, the cost is that rest. It’s harder to price, but it’s just as real.' },
        ],
      },
      check: {
        prompt: 'Which statement best separates an expense from an opportunity cost for Sam’s free class?',
        options: [
          { text: '$0 expense; the cost is the best use of those two hours.', correct: true, feedback: 'Exactly. One is money paid; the other is the benefit displaced. A free option can still carry a real opportunity cost.' },
          { text: 'They’re the same: with no money paid, there’s no cost of either kind.', misconception: 'Cost = money paid', feedback: 'This is the trap the colleague fell into. Money paid is only one kind of sacrifice. Two hours of Sam’s evening are given up either way.' },
          { text: 'The opportunity cost is the class’s normal price, if it weren’t free.', misconception: 'Cost = market price', feedback: 'The list price tells you what others pay, not what Sam gives up. Sam’s cost is the best alternative for those two hours.' },
          { text: 'The opportunity cost is the value of every other activity Sam could have done in those two hours.', misconception: 'Summing every rejected option', feedback: 'Those activities compete for the same two hours, so Sam could only have done one. Count the best one, not all of them.' },
        ],
      },
      retry: {
        prompt: 'Sam spends an hour comparing two nearly identical phone cases that differ by $2. What scarce resource is Sam forgetting to count?',
        options: [
          { text: 'The hour of time and attention it took, which had other uses.', correct: true, feedback: 'Right. Saving $2 is visible; the hour that went is invisible, and it may have been worth far more.' },
          { text: 'None. Careful comparison always saves money, so it’s always worth it.', misconception: 'Only money counts', feedback: 'It may save $2, but it uses an hour. Whether that’s worth it depends on what Sam would otherwise have done with the time.' },
          { text: 'The $2 price gap, which is the full opportunity cost here.', misconception: 'Cost = the visible price gap', feedback: 'The $2 is what’s at stake in the comparison. The cost of comparing is the best use of the hour spent doing it.' },
          { text: 'The cost of both phone cases added together.', misconception: 'Summing every option', feedback: 'Sam will buy one case, not both. The overlooked cost here is the time spent choosing.' },
        ],
      },
      trails: [
        {
          id: 'oc-not-money-neglect',
          q: 'Do shoppers really forget what else their money could buy?',
          a: 'Often. Shane Frederick and colleagues argue that weighing opportunity costs means actively thinking up the alternatives a purchase would displace, and consumers often don’t. In their studies, simple cues to consider those alternatives reduced purchases and shifted choices towards cheaper options.',
          sources: [{ label: 'Frederick et al. (2009), Opportunity cost neglect', url: 'https://doi.org/10.1086/599764' }],
        },
        {
          id: 'oc-not-money-mental-accounts',
          q: 'Why do people keep money in separate “pots” in their heads?',
          a: 'Richard Thaler calls it *mental accounting*: we simplify money decisions by keeping separate accounts in our minds and judging each on its own. That can lead to odd choices, like taking expensive loans rather than touching long-term savings, but it can also protect those savings.',
          sources: [{ label: 'Nobel Prize in Economic Sciences 2017, popular science background', url: 'https://www.nobelprize.org/prizes/economic-sciences/2017/popular-information/' }],
        },
      ],
    },
    {
      id: 'oc-sunk',
      title: 'Sunk costs drop out',
      takeaway: 'A sunk cost is already spent and can’t be recovered, so it can’t change which option is better now. Opportunity cost looks forward.',
      hook: 'Friday night: Sam paid $15 last week for a nonrefundable cinema ticket. Thirty minutes in, the film is dull, and a friend texts: “Dinner?” Sam thinks, “I can’t leave, I paid for this.”',
      explain: [
        'A **sunk cost** is money or effort already spent and unrecoverable. The $15 is gone whether Sam stays or leaves.',
        'But the next 90 minutes still have an opportunity cost: the best thing Sam could do with them instead. The question that matters is what to do with the time and options available **now**.',
        'Sunk costs look backward; opportunity costs look forward. Only the forward-looking one can help Sam choose.',
      ],
      analogy: 'Spilt milk on the floor: it’s gone either way. The only question is what you pour next.',
      visual: { panel: 2, caption: 'Separating sunk costs: what you already spent doesn’t decide the best choice now.' },
      sources: [{ label: 'OpenStax, Principles of Economics 3e: how individuals make choices', url: 'https://openstax.org/books/principles-economics-3e/pages/2-1-how-individuals-make-choices-based-on-their-budget-constraint' }],
      example: {
        title: 'Stay or go: the forward-looking comparison',
        steps: [
          { text: '**If Sam stays:** the $15 is spent. Sam gets 90 more minutes of a dull film.' },
          { text: '**If Sam leaves:** the $15 is still spent. Sam gets dinner with a friend.' },
          { text: 'The $15 appears on **both** sides, so it can’t tip the balance. Cross it out.' },
          { text: 'What’s left is the real choice: 90 minutes of film against dinner. Staying costs Sam the dinner, and that’s worth weighing.' },
        ],
      },
      activity: { id: 'costs' },
      check: {
        prompt: 'Why shouldn’t the $15 ticket decide whether Sam stays?',
        options: [
          { text: 'It’s gone whether Sam stays or leaves, so it can’t favour either.', correct: true, feedback: 'Right. A sunk cost sits on both sides of the comparison. The live question is the best use of the next 90 minutes.' },
          { text: 'It should decide it: walking out would mean wasting the $15.', misconception: 'Honouring sunk costs', feedback: 'It feels wasteful to leave, which is why this trap is so common. But the $15 is gone either way. Staying can’t recover it; it only adds a dull film.' },
          { text: 'Because the $15 is really the opportunity cost of leaving.', misconception: 'Confusing sunk and opportunity cost', feedback: 'Opportunity cost is about the alternative given up from now on. The $15 was given up last week and can’t be recovered by either choice.' },
          { text: 'Because money should never matter in decisions about leisure time.', misconception: 'Money is irrelevant', feedback: 'Future money can matter a lot, for instance a fare home. It’s only money that’s already spent and unrecoverable that drops out.' },
        ],
      },
      retry: {
        prompt: 'Sam has paid for a nonrefundable concert ticket but wakes up feeling unwell. What should Sam compare?',
        options: [
          { text: 'How going would feel now, against resting instead.', correct: true, feedback: 'Yes. The ticket price is sunk. The future costs and benefits of going, against the best alternative, are what matter now.' },
          { text: 'The ticket price against the cost of staying home.', misconception: 'Honouring sunk costs', feedback: 'The ticket is paid either way, so it can’t favour going. Comparing it with staying home mixes a past cost into a forward-looking choice.' },
          { text: 'Nothing. Sam has paid, so the decision is already made.', misconception: 'A past payment commits you', feedback: 'Paying doesn’t make the choice for Sam. The money is gone; the evening ahead is still open.' },
          { text: 'The ticket price plus the value of everything else Sam could do with the day instead.', misconception: 'Summing every option and the sunk cost', feedback: 'That adds a sunk cost and every alternative. Leave the ticket out and compare going with the single best alternative.' },
        ],
      },
      trails: [
        {
          id: 'oc-sunk-theatre',
          q: 'Is there evidence that sunk costs really steer people?',
          a: 'A classic study sold theatre season tickets at randomly assigned prices: full price or one of two discounts. Over the following months, people who had paid full price attended more plays. Hal Arkes and Catherine Blumer read that as the larger sunk cost keeping them coming.',
          sources: [{ label: 'Arkes & Blumer (1985), The psychology of sunk cost', url: 'https://doi.org/10.1016/0749-5978(85)90049-4' }],
        },
        {
          id: 'oc-sunk-animals',
          q: 'Do animals and children fall for sunk costs too?',
          a: 'Apparently less than adults. Reviewing the evidence, Hal Arkes and Peter Ayton found no unambiguous cases in animals, where the error is called the *Concorde fallacy*, and young children in sunk-cost-like situations chose more sensibly than adults. They suggest adults over-apply the rule “don’t waste”.',
          sources: [{ label: 'Arkes & Ayton (1999), The sunk cost and Concorde effects', url: 'https://doi.org/10.1037/0033-2909.125.5.591' }],
        },
      ],
    },
    {
      id: 'oc-lens',
      title: 'A lens, not a command',
      takeaway: 'Opportunity cost clarifies a trade-off but doesn’t choose for you. Values decide; outcomes are uncertain; save detailed sums for lasting decisions.',
      hook: 'Sam starts pricing every evening at $24 an hour. Each episode of the show now feels like money thrown away, and Sam is miserable. Has Sam finally mastered opportunity cost?',
      explain: [
        'Opportunity cost makes a [[trade-off]] visible. It doesn’t choose for you: the best alternative depends on your values and constraints. Sam may prefer the run even though its benefit can’t be priced.',
        'Outcomes are also uncertain, and a bad outcome doesn’t prove a choice was foolish. A [[systematic review]] found opportunity-cost thinking can increase discomfort, regret or dissatisfaction.',
        'So use a rough answer for routine, low-stakes choices. Save detailed comparisons for lasting decisions, where effects build up over time.',
      ],
      sources: [
        { label: 'Haghpour, Sahabeh & Halvari (2022), systematic review', url: 'https://doi.org/10.1111/ijcs.12842' },
        { label: 'Investor.gov, What is compound interest?', url: 'https://www.investor.gov/additional-resources/information/youth/teachers-classroom-resources/what-compound-interest' },
      ],
      example: {
        title: 'A lasting decision: save now or next year?',
        steps: [
          { text: 'Sam is weighing whether to start saving a little each month now, or wait a year and spend the money on a trip.' },
          { text: 'Waiting gives up a year of contributions. With [[compound growth]], returns can earn returns, so it may also give up some possible future growth on that money.' },
          { text: 'That growth is uncertain, not guaranteed, so Sam sketches it as a range of plausible outcomes instead of pretending to know one number.' },
          { text: 'Then Sam decides with values: the trip may be worth it. Opportunity cost made the trade visible; it didn’t make the choice.' },
        ],
      },
      check: {
        prompt: 'Sam now feels guilty about every episode watched, since it “costs $24”. What’s the best advice?',
        options: [
          { text: 'Use it as a lens, not a rule; rest can be worth an hour.', correct: true, feedback: 'Right. It reveals what a choice displaces; Sam’s values decide whether the exchange is worth it.' },
          { text: 'Keep going: an hour not spent on whatever earns the most is an hour wasted.', misconception: 'Maximise money every hour', feedback: 'That treats money as the only value. Opportunity cost depends on what Sam values, and rest and enjoyment count too.' },
          { text: 'Stop thinking about opportunity cost altogether, because all it ever does is make people unhappy.', misconception: 'Throw the tool away', feedback: 'The review suggests it can add discomfort, not that it’s useless. It’s most worth the effort for lasting decisions.' },
          { text: 'Each episode really does cost $24, since that’s the fixed price of an hour of Sam’s time.', misconception: 'Time has one fixed price', feedback: 'Only if Sam would really have taken a shift instead. Often the realistic alternative is rest, and its value is Sam’s to judge.' },
        ],
      },
      retry: {
        prompt: 'Sam skipped the $24 shift to run, then twisted an ankle. A friend says: “See? Running was a bad choice.” What’s the most accurate reply?',
        options: [
          { text: 'A bad outcome doesn’t prove a bad choice made on reasonable information.', correct: true, feedback: 'Yes. Outcomes are uncertain. A choice is judged by the information and values available when it was made, not by hindsight alone.' },
          { text: 'True: any choice that ends badly was the wrong one.', misconception: 'Judging choices by outcomes', feedback: 'Hindsight makes every bad outcome look foreseeable. Sam couldn’t have known about the ankle, and running was a reasonable bet.' },
          { text: 'True: the shift was always the better choice because it paid $24.', misconception: 'Money settles every trade-off', feedback: 'Money is one measure. Sam valued exercise and mood, which can be worth choosing even when they can’t be priced.' },
          { text: 'Wrong: opportunity cost proves that running was the right choice after all.', misconception: 'The tool picks the winner', feedback: 'Opportunity cost shows what was given up. It doesn’t prove which option was right; Sam’s values and the uncertainty do that work.' },
        ],
      },
      trails: [
        {
          id: 'oc-lens-five-dollars',
          q: 'What could $5 a day become over 20 years if invested instead?',
          a: 'In one illustrative case, about $70,000. $5 a day is roughly $152 a month; at 6% a year compounded monthly, 20 years of deposits totalling $36,500 would grow to around $70,000. Real returns vary and aren’t guaranteed, so treat that as one point in a range.',
          sources: [{ label: 'Investor.gov (US SEC), Compound interest calculator', url: 'https://www.investor.gov/financial-tools-calculators/calculators/compound-interest-calculator' }, { label: 'Investor.gov (US SEC), What is compound interest?', url: 'https://www.investor.gov/additional-resources/information/youth/teachers-classroom-resources/what-compound-interest' }],
        },
        {
          id: 'oc-lens-rule-of-72',
          q: 'Is there a quick way to estimate how fast money doubles?',
          a: 'The *Rule of 72*: divide 72 by the expected yearly rate of return to get roughly how many years the money takes to double. At 9% a year, that’s about 8 years. It’s an estimate, and real returns aren’t guaranteed.',
          sources: [{ label: 'Investor.gov (US SEC), What is compound interest?', url: 'https://www.investor.gov/additional-resources/information/youth/teachers-classroom-resources/what-compound-interest' }],
        },
      ],
    },
  ],
  transfer: {
    intro: 'A new situation, no café or cinema this time. Lena has a free Saturday. Her options: a hike, visiting a friend, or cleaning her flat. She would rank them in that order.',
    check: {
      prompt: 'Lena goes on the hike. What is the opportunity cost?',
      options: [
        { text: 'Visiting her friend, her best alternative.', correct: true, feedback: 'Yes. The visit is the next-best realistic option, so its value is what the hike costs her.' },
        { text: 'The visit plus the cleaning, everything she gave up.', misconception: 'Summing every rejected option', feedback: 'Both compete for the same Saturday, so she could only have had one. Count just the best alternative.' },
        { text: 'Nothing, because hiking costs no money.', misconception: 'Free means costless', feedback: 'No money changes hands, but the day still goes. The visit she gave up is a real cost.' },
        { text: 'What she paid last year for the new hiking boots she’ll be wearing on Saturday.', misconception: 'Counting a sunk cost', feedback: 'The boots are bought whatever she does on Saturday. A past, unrecoverable payment can’t be the cost of today’s choice.' },
      ],
    },
    retry: {
      prompt: 'Lena paid $200, nonrefundable, for a ten-week pottery course. After four weeks she dreads it, and she’d prefer a paid weekend job that’s on offer. What should guide her?',
      options: [
        { text: 'Compare six more weeks of pottery with the job; the $200 is sunk.', correct: true, feedback: 'Right. The $200 is gone whether she stays or quits. The real trade is six more weeks of pottery against the job.' },
        { text: 'She must finish the course, or she’ll have wasted the $200.', misconception: 'Honouring sunk costs', feedback: 'The $200 is spent whether she goes or not. Finishing can’t get it back; it only decides what her next six weekends hold.' },
        { text: 'Quitting would cost her the $200, which is its opportunity cost.', misconception: 'Confusing sunk and opportunity cost', feedback: 'Opportunity cost looks forward. Quitting gives up the remaining classes, not the $200, which is already gone.' },
        { text: 'She should take the job, because opportunity cost says money always wins.', misconception: 'The tool picks the winner', feedback: 'Opportunity cost shows what each choice gives up. Whether she values pottery or pay more is her call.' },
      ],
    },
  },
  recap: 'Every choice has an opportunity cost, the value of the single best alternative you would realistically take instead, measured in time and attention as well as money, while sunk costs drop out; it makes trade-offs visible, but your values decide.',
};

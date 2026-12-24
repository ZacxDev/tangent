// Lesson: network-effects. Schema: lesson-data.js. Registers into window.lessonData (initialised there).
// Toy adoption model used by the `tipping` simulator: a town of 1,000 households, each with its own
// joining hassle (spread logistically around 50, scale 10). A household joins when the app's value,
// standalone + perUser × members / 100, beats its hassle. Iterating that rule from the starting
// membership gives where adoption settles. Illustrative only.
window.lessonData['network-effects'] = {
  title: 'Network effects, one neighbourhood app at a time',
  minutes: 12,
  scenario: {
    name: 'Priya and Tom’s tool-lending app',
    setup: 'Priya and Tom live in a town of about 1,000 households. They build ToolShare, an app for lending ladders and drills to neighbours. With 5 members it is nearly worthless; with 500 it would be useful. Meanwhile the town’s old group chat keeps winning. The people, the app and every number here are illustrative.',
  },
  interactives: {
    tipping: {
      type: 'simulator',
      prompt: 'A toy model of ToolShare in a town of 1,000 households. Move the sliders and find a setting where membership **settles** at 80% of the town or more. Try the starting members first.',
      inputs: [
        { id: 'start', label: 'Starting members', min: 0, max: 1000, step: 5, value: 5 },
        { id: 'perUser', label: 'Value each 100 extra members add', min: 0, max: 20, step: 1, value: 10 },
        { id: 'standalone', label: 'Standalone value (useful with nobody else)', min: 0, max: 40, step: 5, value: 10 },
      ],
      outputs: [
        { id: 'settled', label: 'Where membership settles (share of town)', format: 'percent', decimals: 0, max: 100 },
        { id: 'year', label: 'Members after 12 months', format: 'number', max: 1000 },
        { id: 'path', label: 'Members by month' },
      ],
      compute: v => {
        const nfxNext = members => 1000 / (1 + Math.exp(-(v.standalone + v.perUser * members / 100 - 50) / 10));
        const path = [v.start];
        for (let month = 1; month <= 12; month += 1) path.push(nfxNext(path[month - 1]));
        let members = v.start;
        for (let step = 0; step < 300; step += 1) members = nfxNext(members);
        return { settled: members / 10, year: path[12], path };
      },
      chart: { output: 'path', label: 'Members by month (0 to 12)', labels: () => Array.from({ length: 13 }, (_, i) => String(i)) },
      goal: { output: 'settled', atLeast: 80 },
      solution: { start: 500 },
      predict: {
        prompt: 'With 5 starting members, where do you think ToolShare ends up?',
        options: ['Slowly grows to most of the town', 'Stays stuck near zero', 'Settles around half the town'],
      },
      observe: 'At the starting values, any start below about 330 members sinks back to around 2%, and any start above it races to nearly everyone. That threshold is the **critical mass**. Raising the value per member barely rescues a 5-member start, but enough standalone value does, because it helps before anyone else joins.',
      note: 'A toy model with made-up numbers: each household joins if the app’s value beats its own hassle, and hassles vary. Real critical masses are hard to measure in advance.',
    },
    launch: {
      type: 'stepper',
      prompt: 'Choose how Priya and Tom spend ToolShare’s small launch budget. Reach at least two different endings.',
      start: 'launch',
      minEndings: 2,
      nodes: {
        launch: {
          text: '**Launch week.** ToolShare has £300 of vouchers and almost no tools listed. Who gets the money?',
          choices: [
            { label: 'Borrowers: a free first loan', to: 'borrowers' },
            { label: 'Lenders: £5 for every tool listed', to: 'lenders' },
            { label: 'Split it evenly between both', to: 'end-thin' },
          ],
        },
        borrowers: {
          text: '**Week 3.** Lots of borrowers sign up, search, and find only a handful of tools. Reviews say “empty app”. Most of the vouchers are gone.',
          choices: [
            { label: 'Spend the rest on more borrower vouchers', to: 'end-empty' },
            { label: 'Spend the rest recruiting lenders', to: 'end-late' },
          ],
        },
        lenders: {
          text: '**Week 3.** About 120 tools are listed, including the friends’ own. Early borrowers find what they searched for and tell their neighbours.',
          choices: [
            { label: 'Start charging borrowers a small fee per loan', to: 'end-works' },
            { label: 'Start charging lenders a fee to list', to: 'end-lenders-leave' },
          ],
        },
        'end-empty': {
          text: '**Empty shelves.** The money went to the side that needed the other side to be there first. Borrowers left, and ToolShare is back near zero.',
        },
        'end-late': {
          text: '**A slow recovery.** Lenders arrive late, so the catalogue fills, but many early borrowers have already written ToolShare off. It can still work, with a dented reputation.',
        },
        'end-works': {
          text: '**Both sides on board.** Lenders list free because their tools are what draws borrowers. Borrowers, who value a full catalogue, pay a little. The price split follows who attracts whom.',
        },
        'end-lenders-leave': {
          text: '**The catalogue shrinks.** Charging the side that makes the app valuable, before it is established, pushes lenders out, and borrowers follow them.',
        },
        'end-thin': {
          text: '**Spread too thin.** Half a push on each side brought in a few lenders and a few borrowers. Neither group found enough of the other to stay.',
        },
      },
      predict: {
        prompt: 'Which side would you subsidise first?',
        options: ['Borrowers, who want tools', 'Lenders, who own tools', 'Both equally'],
      },
      observe: 'Which side to court first is a question about **who attracts whom**. Here, tools draw borrowers more than borrowers draw tools, so lenders were the side to subsidise. In a different market the answer could flip.',
      note: 'An illustrative story, not a forecast. The £300 and the outcomes are made up.',
    },
  },
  glossary: {
    'two-sided-platform': { term: 'Two-sided platform', def: 'A business linking two different groups whose value depends on each other, such as a newspaper’s readers and advertisers, or a card network’s cardholders and shops.', source: { label: 'Nobel Prize in Economic Sciences 2014, popular science background', url: 'https://www.nobelprize.org/prizes/economic-sciences/2014/popular-information/' } },
    'price-sensitivity': { term: 'Price-sensitive', def: 'Quick to buy less when the price rises. Economists measure it as price elasticity: the percentage change in quantity demanded divided by the percentage change in price.', source: { label: 'OpenStax, Principles of Economics 3e, 5.1 Price elasticity', url: 'https://openstax.org/books/principles-economics-3e/pages/5-1-price-elasticity-of-demand-and-price-elasticity-of-supply' } },
    'switching-costs': { term: 'Switching costs', def: 'The money, time or effort it takes to move from one product or supplier to another. With network effects, they can bind customers to vendors and lock markets into early choices.', source: { label: 'Farrell & Klemperer (2007), Coordination and lock-in', url: 'https://doi.org/10.1016/S1573-448X(06)03031-7' } },
    'n-log-n': { term: 'n log n', def: 'The number of members multiplied by the logarithm of that number. It grows a little faster than the number of members itself, but far more slowly than its square.', source: { label: 'Briscoe, Odlyzko & Tilly (2006), Metcalfe’s Law Is Wrong', url: 'https://spectrum.ieee.org/metcalfes-law-is-wrong' } },
    'internalised': { term: 'Internalised', def: 'Captured by the people involved rather than left as a side effect. A network’s owner, or deals among its members, can take account of a network effect, for example through pricing.', source: { label: 'Liebowitz & Margolis (1994), Network externality: an uncommon tragedy', url: 'https://doi.org/10.1257/jep.8.2.133' } },
  },
  concepts: [
    {
      id: 'nfx-critical-mass',
      title: 'Critical mass: worthless at 5, useful at 500',
      takeaway: 'Below critical mass a network shrinks; above it, growth feeds itself. Where it starts can matter as much as how good it is.',
      hook: 'ToolShare launches with 5 members: Priya, Tom and three friends. A neighbour searches for a ladder, finds nothing, and never opens the app again. The app works perfectly. So why is it worthless?',
      explain: [
        'ToolShare has a **direct network effect**: each member gets more from it when other members join. The economist Jeffrey Rohlfs showed in 1974 that services like this can settle at very different levels at the same price, depending on where they start.',
        'Below a threshold, the app isn’t worth the hassle, so members drift off and it shrinks toward nearly nobody. Above it, each new member makes it worth more to the next, and growth feeds itself. That threshold is **critical mass**.',
        'Where it sits depends on the standalone value, how much each extra member adds, and what joining costs people.',
      ],
      analogy: 'A dance floor at a party. Nobody wants to be the first dancer, but once a few couples are out, joining feels easy and the floor fills up.',
      sources: [{ label: 'Rohlfs (1974), A Theory of Interdependent Demand for a Communications Service', url: 'https://doi.org/10.2307/3003090' }],
      example: {
        title: 'Two starts, same app (toy model)',
        steps: [
          { text: 'In the toy model, ToolShare starts with 5 members. Hardly any tools are listed, so almost nobody finds it worth the hassle.' },
          { text: 'It edges up to about 20 members, around 2% of the town, and stays there. The tiny network can’t grow itself.' },
          { text: 'Same app, same town, but suppose it started with 400 members. Now most searches find a tool.' },
          { text: 'Within a few months the toy model reaches almost every household. Nothing about the app changed. Only the starting point did.' },
        ],
      },
      activity: { id: 'tipping' },
      check: {
        prompt: 'Why did ToolShare stay stuck near 2% with 5 starting members, even though the app works well?',
        options: [
          { text: 'It was below critical mass, so joining wasn’t worth it yet.', correct: true, feedback: 'Right. With a direct network effect, value comes from other members. Below the threshold, the members there aren’t enough to pull in the next ones.' },
          { text: 'The app must have a bug that stops people joining.', misconception: 'A flop means a bad product', feedback: 'Tempting, since flops usually get blamed on the product. But the same app reached almost everyone from a bigger start. The start, not the code, made the difference.' },
          { text: 'Growth is always slow at first; given time it will reach most of the town.', misconception: 'Adoption always grows eventually', feedback: 'It feels as if every product follows a slow-then-fast curve. But below critical mass the toy model settled near 2% and stayed there. Time alone didn’t help.' },
          { text: 'Each new member makes the app less useful to those already in it.', misconception: 'Confusing network effects with crowding', feedback: 'Crowding can happen in real networks, but it isn’t what happened here. Each member made ToolShare more useful; there just weren’t enough of them.' },
        ],
      },
      retry: {
        prompt: 'Which change would most help ToolShare escape a 5-member start?',
        options: [
          { text: 'Make each extra member add more value, even with only 5 members.', misconception: 'Network value without a network', feedback: 'Tempting, because that is the network effect itself. But a bigger boost per member, times almost no members, is still almost nothing. In the toy model it barely moved a 5-member start.' },
          { text: 'Give it value on its own, like a list of local tool-hire shops.', correct: true, feedback: 'Yes. Standalone value helps even when nobody else has joined, so it lowers the hurdle the first members face. Value per member only pays off once there are members.' },
          { text: 'Nothing: critical mass arrives by itself once enough time passes.', misconception: 'Adoption always grows eventually', feedback: 'Below the threshold, the toy model didn’t creep upward with time; it sat near 2% for good. Something has to change the starting point or the value.' },
          { text: 'Nothing can help: a network either tips on day one or never does.', misconception: 'Tipping is fate', feedback: 'Critical mass depends on choices: standalone value, joining costs and how members are recruited. Changing them moves the threshold, as the sliders showed.' },
        ],
      },
      trails: [
        {
          id: 'nfx-critical-mass-origin',
          q: 'What was Rohlfs’s critical-mass analysis originally about?',
          a: 'Communications services. Jeffrey Rohlfs started from the fact that a subscriber gets more from a service as others join. He showed there are typically several possible stable sets of users at one price, and discussed the problem of starting up a new service, using video calling as his example.',
          sources: [{ label: 'Rohlfs (1974), A theory of interdependent demand for a communications service', url: 'https://doi.org/10.2307/3003090' }],
        },
        {
          id: 'nfx-critical-mass-systems',
          q: 'Do network effects only apply to things like phones and messaging?',
          a: 'No. Katz and Shapiro describe *systems markets*, where people use compatible components together, like computer hardware and software. There too, popular products are inherently more valuable, which shapes how firms compete and whether they make their products compatible with rivals’.',
          sources: [{ label: 'Katz & Shapiro (1994), Systems competition and network effects', url: 'https://doi.org/10.1257/jep.8.2.93' }],
        },
      ],
    },
    {
      id: 'nfx-two-sided',
      title: 'Two sides: lenders and borrowers',
      takeaway: 'Two-sided platforms must get both sides on board, often by pricing low for the side that attracts the other.',
      hook: 'Priya notices ToolShare really serves two groups: neighbours who list tools and neighbours who borrow them. Borrowers won’t come to empty shelves. Lenders won’t list for nobody. There’s a small launch budget. Who gets it?',
      explain: [
        'An **indirect** or **two-sided** network effect links two different groups. Borrowers value ToolShare because of lenders, and lenders because of borrowers. Games consoles and games, or shoppers and sellers, work the same way.',
        'Rochet and Tirole argued that such [[platforms|two-sided-platform]] must get both sides on board, and that the **split** of prices between the sides matters, not just the total. The more [[price-sensitive|price-sensitivity]] side tends to pay less, sometimes below cost.',
        'That’s why so many platforms subsidise one side and earn from the other. It’s a pricing strategy, not charity.',
      ],
      analogy: 'A new farmers’ market that waives stall fees in its first season. Without stalls there are no shoppers, and without shoppers the stallholders won’t come back.',
      sources: [{ label: 'Rochet & Tirole (2003), Platform Competition in Two-Sided Markets', url: 'https://doi.org/10.1162/154247603322493212' }],
      example: {
        title: 'Splitting a launch budget (illustrative)',
        steps: [
          { text: 'Priya and Tom have £300 of vouchers, a made-up figure. Option one: give borrowers a free first loan.' },
          { text: 'Borrowers arrive, search for a pressure washer, and find only a handful of tools listed in total. Most leave, and the vouchers are gone.' },
          { text: 'Option two: pay early lenders £5 per tool listed, and list the friends’ own tools. Before launch, the catalogue holds about 120 tools.' },
          { text: 'Now the first borrowers find what they want, and each happy borrower makes listing more worthwhile. One side’s presence pulls in the other.' },
        ],
      },
      activity: { id: 'launch' },
      check: {
        prompt: 'Why might ToolShare let lenders list for free while charging borrowers a small fee?',
        options: [
          { text: 'Lenders’ tools are what attract borrowers, so pricing low there pulls in both sides.', correct: true, feedback: 'Right. Rochet and Tirole’s point: the split of prices between sides matters. Pricing low for the side the other side values most can earn more overall.' },
          { text: 'Because lenders deserve a reward for sharing their tools.', misconception: 'Subsidies are charity', feedback: 'Tempting, since free listings look generous. But the logic is about who attracts whom, not fairness. The price split is a strategy for getting both sides on board.' },
          { text: 'It’s a mistake: charging both sides the same would earn more.', misconception: 'Equal prices are always best', feedback: 'Equal prices sound fair and simple. But on a two-sided platform the split matters, not only the total. Pricing the key side low can earn more overall.' },
          { text: 'Because borrowers don’t care how many tools are listed.', misconception: 'Ignoring the cross-side effect', feedback: 'The opposite: borrowers care a lot. That is exactly why free listings, which fill the catalogue, make ToolShare worth paying for.' },
        ],
      },
      retry: {
        prompt: 'In the stepper, spending the vouchers on borrowers first went badly. What’s the general lesson?',
        options: [
          { text: 'Never subsidise anyone; a good app grows without help.', misconception: 'Quality alone wins', feedback: 'Tempting if you believe the best product always wins. But with two sides, each waits for the other. A subsidy is often how a platform gets past the start.' },
          { text: 'Court first the side the other side values most.', correct: true, feedback: 'Yes. Borrowers needed tools before they’d stay, so lenders were the side to court. The right side depends on who attracts whom in that market.' },
          { text: 'On any platform, the buyers are always the wrong side to subsidise.', misconception: 'One universal rule', feedback: 'For ToolShare lenders were key, but that depends on who attracts whom. In another market the buyers might be the side worth courting first.' },
          { text: 'Split the money evenly so neither side feels left out.', misconception: 'An even split is safest', feedback: 'It sounds balanced, but in the stepper an even split left both sides too thin to stay. Half a push on each side may move neither.' },
        ],
      },
      trails: [
        {
          id: 'nfx-two-sided-free',
          q: 'Why are some newspapers or services free for one group of users?',
          a: 'Because the platform earns from the other side. A free newspaper attracts readers, and readers attract the advertisers who cover the costs. Jean Tirole, a 2014 economics laureate who studied such platforms with Jean-Charles Rochet, notes that pricing below cost on one side isn’t necessarily an attempt to destroy competitors.',
          sources: [{ label: 'Nobel Prize in Economic Sciences 2014, popular science background', url: 'https://www.nobelprize.org/prizes/economic-sciences/2014/popular-information/' }],
        },
        {
          id: 'nfx-two-sided-examples',
          q: 'Which other businesses are two-sided platforms?',
          a: 'Rochet and Tirole argue that many, perhaps most, markets with network effects are two-sided: software, web portals, media, payment systems and the internet among them. Each must “get both sides of the market on board”, so its business model is about courting each side while making money overall.',
          sources: [{ label: 'Rochet & Tirole (2003), Platform competition in two-sided markets', url: 'https://doi.org/10.1162/154247603322493212' }],
        },
      ],
    },
    {
      id: 'nfx-lock-in',
      title: 'Tipping and lock-in: why the group chat wins',
      takeaway: 'Expectations and switching costs let an established network keep winning; compatibility is one way past it.',
      hook: 'Six months on, ToolShare works well. Yet most lending still happens in the town’s old group chat, where requests get buried under bin-day reminders. Everyone agrees ToolShare is better for lending. Why won’t the town move?',
      predict: {
        prompt: 'Quick guess (no score): what mainly keeps the group chat winning?',
        options: ['Everyone is there and expects others to stay', 'People haven’t heard of ToolShare', 'The chat is secretly better for lending'],
        reveal: 'Mostly the first. Katz and Shapiro showed that expectations about who will use a network help decide who does. Moving alone is pointless, so the whole group would have to move together.',
      },
      explain: [
        'When incompatible networks compete, the market can **tip**: the one that pulls ahead attracts each new joiner. Katz and Shapiro showed that what people **expect** others to use helps decide what wins, and that firms’ incentives to be compatible can differ from society’s.',
        'Farrell and Klemperer add **[[switching costs]]**. Once a group is committed, leaving is costly, so the incumbent faces weak pressure to improve and newcomers struggle to enter.',
        'One way out is **compatibility**: working with the incumbent instead of replacing it in one leap.',
      ],
      analogy: 'Changing which side of the road a country drives on. People might agree the other side is better, but nobody can switch alone, and switching together is costly.',
      visual: { panel: 2, caption: 'After tipping: one large, bright cluster dominates while a smaller rival fades, its members held in place by thin threads.' },
      sources: [
        { label: 'Katz & Shapiro (1985), Network Externalities, Competition, and Compatibility', url: 'https://www.jstor.org/stable/1814809' },
        { label: 'Farrell & Klemperer (2007), Coordination and Lock-In', url: 'https://doi.org/10.1016/S1573-448X(06)03031-7' },
      ],
      example: {
        title: 'A bridge instead of a leap (illustrative)',
        steps: [
          { text: 'Asking the whole chat to move to ToolShare fails: each person waits to see whether the others go first.' },
          { text: 'Tom adds a button that posts each new listing into the group chat, with a link to borrow through ToolShare.' },
          { text: 'Now nobody has to leave the chat. ToolShare grows by working **with** the network people already use.' },
          { text: 'Compatibility lowered the switching cost, so the newcomer didn’t have to win the whole network at once.' },
        ],
      },
      check: {
        prompt: 'Most neighbours say ToolShare is better for lending, yet they keep using the chat. Which explanation fits best?',
        options: [
          { text: 'Its value depends on others, and everyone expects the others to stay.', correct: true, feedback: 'Right. Staying is sensible for each person, because an app your neighbours aren’t on is worth little to you. Expectations keep the incumbent in place.' },
          { text: 'People are simply stubborn and irrational about new apps.', misconception: 'Lock-in means people are foolish', feedback: 'Tempting, but staying is reasonable for each person: an app nobody else uses is worthless to you. The trap is collective, not a personal failing.' },
          { text: 'The chat must really be better, or people would have left it already.', misconception: 'Whatever survives is best', feedback: 'Survival can reflect history and expectations rather than quality. With network effects, an established network can win while a better one waits for users.' },
          { text: 'Better adverts will win people over one at a time.', misconception: 'Switching is an individual choice', feedback: 'Each person converted still faces an app their neighbours aren’t on. Lock-in is a coordination problem, so persuading people one at a time struggles.' },
        ],
      },
      retry: {
        prompt: 'The QWERTY keyboard is often told as proof that markets lock into worse standards. What’s the careful view?',
        options: [
          { text: 'It’s settled: a rival layout is proven far faster, so the market clearly failed.', misconception: 'A famous story is settled fact', feedback: 'It’s a popular story, but Liebowitz and Margolis argued the evidence that the Dvorak layout is better was thin. Treat it as disputed.' },
          { text: 'It proves lock-in never really happens.', misconception: 'One disputed case disproves the idea', feedback: 'Doubting one example doesn’t erase the theory. Tipping and switching costs are real; what’s debated is how often they trap markets in worse standards.' },
          { text: 'It’s contested: critics found the evidence for a better rival thin.', correct: true, feedback: 'Yes. QWERTY is a disputed example. It illustrates how lock-in could work, but it isn’t proof that markets routinely get stuck with worse standards.' },
          { text: 'Keyboards have nothing to do with network effects.', misconception: 'Network effects only apply to apps', feedback: 'Typists, trainers and makers all gain from sharing one layout, so it’s a classic standards case. The question is only whether it locked in a worse one.' },
        ],
      },
      trails: [
        {
          id: 'nfx-lock-in-qwerty',
          q: 'Is the QWERTY keyboard proof that we get stuck with worse standards?',
          a: 'It’s the classic story, but contested. In “The Fable of the Keys”, Liebowitz and Margolis argued that the evidence for the rival Dvorak layout being better was very thin, and that QWERTY is about as good as the alternatives. Others still dispute their reading.',
          sources: [{ label: 'Liebowitz & Margolis (1990), The fable of the keys', url: 'https://doi.org/10.1086/467198' }],
        },
        {
          id: 'nfx-lock-in-dma',
          q: 'Can regulators make big platforms work with rivals?',
          a: 'In the EU, partly. The Digital Markets Act, applicable since May 2023, sets rules for very large “gatekeeper” platforms, including messenger services. One obligation is to let third parties interoperate with the gatekeeper’s own services in certain specific situations.',
          sources: [{ label: 'European Commission, About the Digital Markets Act', url: 'https://digital-markets-act.ec.europa.eu/about-dma_en' }],
        },
      ],
    },
    {
      id: 'nfx-how-strong',
      title: 'How strong, really?',
      takeaway: 'Network value usually grows far slower than n squared, and a network effect isn’t automatically a market failure.',
      hook: 'An investor tells Priya and Tom: “Network value grows with the square of users. Double your members and ToolShare is worth four times as much!” Should they believe the pitch?',
      explain: [
        'That’s **Metcalfe’s law**: value grows with n squared, because n users can form about n squared pairs. Briscoe, Odlyzko and Tilly argue it overstates things, since a few connections matter a lot and most matter little.',
        'They suggest value grows more like **[[n log n|n-log-n]]**. Their example: a network worth $1 million that doubles in size would be worth $4 million under Metcalfe’s law, but about $2.1 million under n log n.',
        'Liebowitz and Margolis add that network effects are real but often **[[internalised]]** by owners and deals. Value can also be local, and crowding can cut it.',
      ],
      analogy: 'A phone’s contact list. Adding your thousandth contact adds far less than adding your best friend did.',
      sources: [
        { label: 'Briscoe, Odlyzko & Tilly (2006), Metcalfe’s Law Is Wrong', url: 'https://spectrum.ieee.org/metcalfes-law-is-wrong' },
        { label: 'Liebowitz & Margolis (1994), Network Externality: An Uncommon Tragedy', url: 'https://doi.org/10.1257/jep.8.2.133' },
      ],
      example: {
        title: 'Doubling ToolShare (illustrative)',
        steps: [
          { text: 'Suppose ToolShare doubles from 400 to 800 members. The investor’s square law says it is now worth four times as much.' },
          { text: 'But a member on your street matters far more than one across town, and most new members live far from any given neighbour.' },
          { text: 'Under n log n, doubling gives a bit more than double the value, not four times, the same pattern as the $1 million example.' },
          { text: 'And if the popular tools are always booked, extra members could even add crowding. More members isn’t automatically proportionally more value.' },
        ],
      },
      check: {
        prompt: 'What’s the strongest reason to doubt the “double the users, four times the value” pitch?',
        options: [
          { text: 'Connections aren’t equally valuable; most new ones add little.', correct: true, feedback: 'Right. Counting pairs treats every connection as equal. Briscoe, Odlyzko and Tilly argue that most are worth little, so value grows more like n log n.' },
          { text: 'A network’s value actually falls as it grows.', misconception: 'Overcorrecting: bigger is worse', feedback: 'Crowding can bite, but the critique is that value grows more slowly than n squared, not that it shrinks. Doubling still adds value, roughly double rather than four times.' },
          { text: 'Value grows exactly in step with users, no faster and no slower.', misconception: 'Value is strictly proportional', feedback: 'Close to the critics’ view, but n log n grows a little faster than users do. The point is that n squared is too generous, not that value is strictly proportional.' },
          { text: 'The square law is a proven law, so the pitch is sound.', misconception: 'A “law” must be proven', feedback: 'The name sounds authoritative, but it’s a rule of thumb from counting pairs. Critics argue it ignores that most pairs are worth little.' },
        ],
      },
      retry: {
        prompt: 'Liebowitz and Margolis separate network effects from network externalities. What’s the difference?',
        options: [
          { text: 'They are two names for exactly the same thing.', misconception: 'Effects and externalities are the same', feedback: 'The terms are often swapped, which is why the distinction matters. An effect can exist with no market failure if owners or deals capture it.' },
          { text: 'Externalities are the good side of networks and effects the bad side.', misconception: 'One is good, one is bad', feedback: 'Neither is defined by being good or bad. The question is whether the value people create for each other goes unaccounted for.' },
          { text: 'Effects only apply to phones, and externalities only to apps.', misconception: 'Tied to one technology', feedback: 'Both ideas apply to any network, from telephones to lending apps. The difference is about market failure, not technology.' },
          { text: 'An effect is value from others’ use; an externality is a market failure.', correct: true, feedback: 'Yes. They argue effects are important but externalities are fragile in theory and undocumented in practice, partly because owners can internalise the effects.' },
        ],
      },
      trails: [
        {
          id: 'nfx-how-strong-metcalfe',
          q: 'Who is Metcalfe, of Metcalfe’s law?',
          a: 'Bob Metcalfe invented Ethernet at Xerox’s Palo Alto Research Center in the 1970s and later founded the networking company 3Com. The law that bears his name says a network’s value grows with the square of its users.',
          sources: [{ label: 'Briscoe, Odlyzko & Tilly (2006), Metcalfe’s Law Is Wrong', url: 'https://spectrum.ieee.org/metcalfes-law-is-wrong' }],
        },
        {
          id: 'nfx-how-strong-reed',
          q: 'Does any law claim networks grow even faster than Metcalfe’s?',
          a: 'Yes: *Reed’s law*, from David Reed. It says networks where users can form groups grow in value exponentially, like 2 to the power n. Briscoe, Odlyzko and Tilly call that extreme: it would mean adding a single person could multiply a network’s value enormously.',
          sources: [{ label: 'Briscoe, Odlyzko & Tilly (2006), Metcalfe’s Law Is Wrong', url: 'https://spectrum.ieee.org/metcalfes-law-is-wrong' }],
        },
      ],
    },
  ],
  transfer: {
    intro: 'A new situation, with no tools. Ana launches a language-exchange app in her city, pairing people learning Spanish with Spanish speakers learning English. Ana and every number are illustrative.',
    check: {
      prompt: 'Plenty of English speakers want to learn Spanish, but few Spanish speakers have joined. What kind of problem is this, and what helps?',
      options: [
        { text: 'Two-sided: court the scarce side, perhaps free for Spanish speakers.', correct: true, feedback: 'Yes. Learners need partners from the other group, so it’s a two-sided platform. Pricing low for the side the other side values most can get both on board.' },
        { text: 'A direct effect: signing up more English speakers will fix it.', misconception: 'Missing the two sides', feedback: 'More of the plentiful side doesn’t help, because learners need partners from the other group. That’s an indirect, two-sided effect.' },
        { text: 'A quality problem: improve the app and both sides will come.', misconception: 'Quality alone wins', feedback: 'Quality helps, but each side waits for the other. Without enough Spanish speakers, even a great app feels empty to learners.' },
        { text: 'Charge both groups the same, so it’s fair.', misconception: 'Equal prices are always best', feedback: 'Equal prices sound fair, but on a two-sided platform the split matters. Pricing low for the scarce, valued side can work better for everyone.' },
      ],
    },
    retry: {
      prompt: 'A rival app is already used by most of the city’s learners, though Ana’s has better matching. What’s her most promising strategy?',
      options: [
        { text: 'Tell users her app is better; they’ll switch one by one.', misconception: 'Switching is an individual choice', feedback: 'Each switcher would leave their partners behind. Lock-in is a coordination problem, so converting people one at a time struggles.' },
        { text: 'Raise money on the idea that value grows with users squared.', misconception: 'Metcalfe’s law as fact', feedback: 'n squared likely overstates network value. Critics argue most connections are worth little, so value grows more like n log n.' },
        { text: 'Work alongside the rival, so users needn’t switch all at once.', correct: true, feedback: 'Right. Compatibility lowers switching costs, so a newcomer doesn’t have to win the whole network in one leap, just as ToolShare posted into the group chat.' },
        { text: 'Wait: the better product always wins in the end.', misconception: 'Whatever is better wins', feedback: 'With network effects, expectations and switching costs can keep an established network ahead even when a rival is better.' },
      ],
    },
  },
  recap: 'When a product’s value depends on its users, it must pass a critical mass, court the right side first, and can tip or lock in, yet its value usually grows more slowly than the n-squared hype claims.',
};

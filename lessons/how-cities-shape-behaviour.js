// Lesson: how-cities-shape-behaviour. Schema: lesson-data.js. Registers into window.lessonData (initialised there).
window.lessonData['how-cities-shape-behaviour'] = {
  title: 'How cities shape behaviour, through one move',
  minutes: 11,
  scenario: {
    name: 'Rosa picks a city',
    setup: 'Rosa, a nurse, has two job offers in two different cities. One is spread out and built around the car. The other is compact, with shops and a bus stop a short walk from most homes. She wonders: would the city change how she lives? Rosa and both cities are made up.',
  },
  interactives: {
    cities: {
      type: 'compare',
      prompt: 'Look at each of Rosa’s options, then compare them side by side.',
      facts: [
        { id: 'shops', label: 'Getting groceries' },
        { id: 'transit', label: 'Bus or train' },
        { id: 'steps', label: 'Daily steps after a move like this (research average)' },
        { id: 'nocar', label: 'For someone without a car' },
        { id: 'dictate', label: 'Does the layout decide what Rosa does?' },
      ],
      scenarios: [
        { id: 'sprawl', label: 'Car-built city', values: { shops: 'A drive away; few shops within walking distance', transit: 'An infrequent bus, a long walk from most homes', steps: 'The starting point', nocar: 'Many everyday trips are hard', dictate: 'No. It makes some trips easy and others costly' } },
        { id: 'walkable', label: 'Walkable city', values: { shops: 'Several within a short walk', transit: 'A frequent stop close to most homes', steps: 'About **1,100 more a day**, on average', nocar: 'Far more is reachable on foot or by bus', dictate: 'No. It makes some trips easy and others costly' } },
      ],
      predict: {
        prompt: 'Guess first: if Rosa moves to the walkable city, will she walk more?',
        options: ['Definitely, the city will make her', 'Probably somewhat, on average people do', 'No, habits don’t change with place'],
      },
      observe: 'The layout changed what’s **easy, costly or possible**, and on average that showed up in steps. But the bottom row didn’t change: neither city decides for Rosa. It shifts the odds.',
      note: 'The two cities are made up. The step figure is a real study’s average for people moving from a low-[[walkability]] city (25th [[percentile]]) to a high one (75th), observed over three months.',
    },
    study: {
      type: 'stepper',
      prompt: 'You’re a researcher. Your question: **does living in a walkable city make people walk more?** Choose how to study it, then decide what you can claim. Reach two different endings.',
      start: 'design',
      minEndings: 2,
      nodes: {
        design: {
          text: 'How will you gather evidence?',
          choices: [
            { label: 'Compare residents of walkable and car-built cities, once', to: 'snapshot' },
            { label: 'Track the same people’s steps before and after they move cities', to: 'movers' },
          ],
        },
        snapshot: {
          text: 'Walkable-city residents walk more. But people who love walking may choose walkable cities, and income, age, health and work differ between the groups too. What do you conclude?',
          choices: [
            { label: 'Walkability caused the gap', to: 'snapOver' },
            { label: 'There’s a link, but I can’t separate place from who lives there', to: 'snapHonest' },
          ],
        },
        movers: {
          text: 'People’s steps rose after moving to more walkable cities. Comparing each person with **themselves** removes their stable preferences from the picture. What do you conclude?',
          choices: [
            { label: 'Walkability causes lifelong health gains for everyone', to: 'moveOver' },
            { label: 'Strong evidence of a place effect, with limits stated', to: 'moveHonest' },
          ],
        },
        snapOver: { text: '**Overclaim.** A one-time comparison can’t tell the city’s effect apart from who chose to live there. That’s the classic “correlation isn’t cause” trap.' },
        snapHonest: { text: '**Honest, but weak.** You’ve found an association. To get closer to cause, you need to compare people with themselves, or with a similar group, over time.' },
        moveOver: { text: '**Too far.** Moving isn’t random, the sample was smartphone users, and three months of step data can’t show lifelong health effects.' },
        moveHonest: { text: '**The strongest of the four.** It mirrors a 2025 study of 5,424 smartphone users and 7,447 moves: about 1,100 extra steps a day on average, lasting the three-month window.' },
      },
      observe: 'The design decides what you’re allowed to claim. Following the same people through a move beats a snapshot, and even then an honest claim names its limits: who was studied, for how long, and that moving isn’t random.',
    },
  },
  glossary: {
    walkability: { term: 'Walkability', def: 'How easily everyday needs can be reached on foot. The movers study used Walk Score, a 1–100 rating based on nearby shops, schools and parks, plus pedestrian-friendly features such as short blocks.', source: { label: 'Althoff et al. (2025), Nature', url: 'https://www.nature.com/articles/s41586-025-09321-3' } },
    percentile: { term: 'Percentile', def: 'A value that a given percentage of a set falls below. A city at the 25th percentile for walkability scores higher than about a quarter of the cities compared.', source: { label: 'Wikipedia, Percentile', url: 'https://en.wikipedia.org/wiki/Percentile' } },
    'bus-rapid-transit': { term: 'Bus rapid transit', def: 'A bus system built for higher capacity and reliability than ordinary buses, usually with roads reserved for buses and stations designed to speed up boarding and paying fares.', source: { label: 'Wikipedia, Bus rapid transit', url: 'https://en.wikipedia.org/wiki/Bus_rapid_transit' } },
    zoning: { term: 'Zoning', def: 'Local rules that set what can be built where, and often how big, tall or dense it may be. It is nearly universal in cities, towns and suburbs of wealthier Western countries.', source: { label: 'Lens (2022), Annual Review of Sociology', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10691857/' } },
    'mixed-use': { term: 'Mixed use', def: 'Blending homes, shops, workplaces and other activities in the same building or area, instead of zoning them into separate districts.', source: { label: 'Wikipedia, Mixed-use development', url: 'https://en.wikipedia.org/wiki/Mixed-use_development' } },
    'street-furniture': { term: 'Street furniture', def: 'Objects and equipment installed along streets for public use, such as benches, streetlamps, post boxes and traffic signs.', source: { label: 'Wikipedia, Street furniture', url: 'https://en.wikipedia.org/wiki/Street_furniture' } },
    'environmental-determinism': { term: 'Environmental determinism', def: 'The view that physical surroundings decide how people behave. Applied to buildings it’s called architectural determinism; critics argue design can shape behaviour but can’t determine it.', source: { label: 'Wikipedia, Architectural determinism', url: 'https://en.wikipedia.org/wiki/Architectural_determinism' } },
  },
  concepts: [
    {
      id: 'cb-odds',
      title: 'Cities change the odds, not the person',
      takeaway: 'Streets, transport, housing and public space change which actions are easy, costly or possible. They shift the odds of behaviour; they don’t program people.',
      hook: 'Rosa is torn. In the car-built city, a pint of milk means getting in the car. In the walkable one, there’s a corner shop at the end of the street. Would that small difference really change her days?',
      explain: [
        'Cities don’t program people. But their **buildings, streets, transport, housing rules and public spaces** change which actions are easy, costly, visible or even possible.',
        'A connected street or nearby bus stop puts some destinations within reach and makes other trips less likely. Repeated small frictions add up to routines.',
        'Who is affected matters. If a neighbourhood lacks pavements and transit, walking and bus trips get harder, especially for people without a car.',
      ],
      analogy: 'Think of a supermarket layout. Putting the bread by the door doesn’t force you to buy bread, but it changes what you walk past and pick up.',
      visual: { panel: 0, caption: 'Design changes options: transport and public spaces affect what is practical.' },
      sources: [{ label: 'Althoff et al. (2025), Nature', url: 'https://www.nature.com/articles/s41586-025-09321-3' }],
      example: {
        title: 'One errand, two cities',
        steps: [
          { text: 'Rosa runs out of milk on a weeknight.' },
          { text: '**Car-built city:** the nearest shop is a drive away. Walking is possible but long, so she drives, or decides to do without.' },
          { text: '**Walkable city:** the shop is a five-minute walk. Walking is the easy option, so she usually walks.' },
          { text: 'Same person, same need, different easy option. Repeat that across every errand and commute, and routines start to differ.' },
        ],
      },
      trails: [
        {
          id: 'cb-odds-15-minute',
          q: 'What is a “15-minute city”?',
          a: 'It’s a planning idea, set out by Carlos Moreno and colleagues in 2021: residents should reach six everyday functions within 15 minutes on foot or by bike. Those are **living, working, commerce, healthcare, education and entertainment**. Paris adopted it under mayor Anne Hidalgo. It’s a design goal, not evidence that such neighbourhoods change behaviour.',
          sources: [{ label: 'Moreno et al. (2021), Smart Cities', url: 'https://www.mdpi.com/2624-6511/4/1/6' }],
        },
        {
          id: 'cb-odds-exercise',
          q: 'Are the extra steps real exercise, or just pottering about?',
          a: 'Mostly real exercise. Minute-by-minute data showed the extra steps after moving somewhere more walkable were mainly **moderate-to-vigorous activity**, like brisk walks. For big walkability gains, the authors estimated the share of people meeting the 150-minutes-a-week activity guideline would rise from about 21.5% to 42.5%. That’s an estimate from step data, not a measured health outcome.',
          sources: [{ label: 'Althoff et al. (2025), Nature', url: 'https://www.nature.com/articles/s41586-025-09321-3' }],
        },
      ],
      activity: { id: 'cities' },
      check: {
        prompt: 'Rosa’s friend says, “Move to the walkable city and you’ll become a walker, guaranteed.” What’s the most accurate reply?',
        options: [
          { text: 'It makes walking easier, so on average people walk more, but it doesn’t decide for me.', correct: true, feedback: 'Right. Urban form shifts what’s easy and costly, and the research shows an average change. It doesn’t dictate any one person’s choices.' },
          { text: 'Yes. A walkable layout reliably determines how the people living in it get around every day.', misconception: 'Environmental determinism', feedback: 'It’s tempting to read the average as a rule. But layout changes the odds, not destiny. People still choose, adapt and sometimes ignore their surroundings.' },
          { text: 'No. Where you live makes no real difference; daily habits are purely personal.', misconception: 'Place has no effect', feedback: 'That over-corrects. Moving to a more walkable city was associated with about 1,100 extra steps a day on average. Place does shift behaviour.' },
          { text: 'Only if the city also has gyms and parks, since steps come from exercise.', misconception: 'Activity only comes from exercise', feedback: 'Much everyday walking comes from errands and getting around, not workouts. Making those trips walkable is what changes the odds.' },
        ],
      },
      retry: {
        prompt: 'In the car-built city, who is most likely to find everyday trips hard?',
        options: [
          { text: 'People without a car: the layout makes walking and buses the hard options.', correct: true, feedback: 'Exactly. The same layout affects people differently. Without a car, a city built around driving shrinks what’s reachable.' },
          { text: 'Nobody. Everyone in the same city has exactly the same options available to them.', misconception: 'Design affects everyone equally', feedback: 'Options depend on what you have to work with. A layout built for driving costs a non-driver far more than a driver.' },
          { text: 'Only people who dislike driving, and that’s just a personal preference.', misconception: 'It’s only about taste', feedback: 'It’s not just preference. Someone who can’t afford or can’t use a car faces real limits on which jobs, shops and services they can reach.' },
          { text: 'Drivers, because they get stuck in traffic far more than walkers do.', misconception: 'Traffic is the main cost', feedback: 'Traffic is a cost, but drivers can still reach most places. The bigger barrier falls on people whose only options are walking or the bus.' },
        ],
      },
    },
    {
      id: 'cb-evidence',
      title: 'Who moves where: correlation isn’t cause',
      takeaway: 'People choose where they live, so place and behaviour can line up without one causing the other. Comparing the same people before and after a move is stronger evidence.',
      hook: 'Rosa’s brother is unconvinced. “People in walkable cities walk more because walkers *choose* walkable cities. The city isn’t doing anything.” He has a point. So how could anyone tell?',
      explain: [
        'A simple comparison of cities can reflect **who moves where**, not just what a place does. Income, age, health, work, culture and personal preference all differ between residents.',
        'One way round it: follow the **same people** through a move. Comparing someone with themselves before and after removes their stable preferences from the comparison.',
        'Even that isn’t a perfect experiment. Moving isn’t random, smartphone samples may not represent everyone, and short-term data can’t show lifelong effects.',
      ],
      visual: { panel: 2, caption: 'Correlation is not cause: neighbourhood differences can have many explanations.' },
      sources: [{ label: 'Althoff et al. (2025), Nature', url: 'https://www.nature.com/articles/s41586-025-09321-3' }],
      example: {
        title: 'How the movers study worked',
        steps: [
          { text: 'Researchers used step data from **5,424 smartphone users** who made **7,447 moves** between 1,609 US cities.' },
          { text: 'For each person, they compared daily steps **before** and **after** the move.' },
          { text: 'Moving from a low-walkability city (25th percentile) to a high one (75th) went with about **1,100 extra steps a day** on average. The change lasted through the three-month window.' },
          { text: 'Because each person is compared with themselves, “walkers choose walkable cities” can’t explain the whole jump.' },
        ],
      },
      trails: [
        {
          id: 'cb-evidence-reverse',
          q: 'Does it work in reverse, if someone moves somewhere less walkable?',
          a: 'In this study, yes. Moves to much less walkable places went with **similar drops** in daily steps, and moves between similarly walkable places left steps unchanged. People moving to New York City, for example, went from about 5,600 to 7,000 steps a day, while people leaving it showed the mirror image.',
          sources: [{ label: 'Althoff et al. (2025), Nature', url: 'https://www.nature.com/articles/s41586-025-09321-3' }],
        },
        {
          id: 'cb-evidence-subgroups',
          q: 'Did walkability raise steps for every kind of person?',
          a: 'Broadly, yes. Higher walkability went with more daily steps across age, gender, body mass index and baseline activity groups. The gain was statistically significant in every subgroup except **women over 50**, where the evidence wasn’t clear. Remember the sample, though: users of one smartphone activity app, who may not represent everyone.',
          sources: [{ label: 'Althoff et al. (2025), Nature', url: 'https://www.nature.com/articles/s41586-025-09321-3' }],
        },
        {
          id: 'cb-evidence-mto',
          q: 'Has anyone ever randomly assigned people to neighbourhoods?',
          a: 'Close to it. In the US **Moving to Opportunity** experiment (1994–98), about 4,600 families in high-poverty public housing in five cities were randomly assigned, some getting vouchers to move to lower-poverty areas. Children who moved young later earned more as adults, while the moves had little or no effect on adults’ economic outcomes.',
          sources: [{ label: 'Chetty, Hendren & Katz (2016), Opportunity Insights', url: 'https://opportunityinsights.org/paper/newmto/' }],
        },
      ],
      activity: { id: 'study', placement: 'before-explain' },
      check: {
        prompt: 'Why is following people through a move stronger evidence than comparing residents of two cities once?',
        options: [
          { text: 'Each person is compared with themselves, so stable preferences can’t explain the change.', correct: true, feedback: 'Right. A snapshot mixes up place with who chose it. A before-and-after comparison of the same people strips out stable personal differences.' },
          { text: 'It uses thousands more people, and a big enough sample is what proves cause.', misconception: 'Big samples prove cause', feedback: 'Size helps precision, but a huge one-time comparison still can’t separate place from who chose to live there. The design does that work, not the size.' },
          { text: 'It turns each move into a fully randomised experiment.', misconception: 'Movers are randomly assigned', feedback: 'Close, but no. People choose to move, so it isn’t random. It’s a strong natural experiment with that limit stated.' },
          { text: 'It isn’t really stronger; any comparison between places is still just correlation.', misconception: 'All observational evidence is equal', feedback: 'Designs differ a lot. Comparing the same people over time rules out some explanations a snapshot can’t, even though it isn’t perfect.' },
        ],
      },
      retry: {
        prompt: 'Which conclusion does the movers study support best?',
        options: [
          { text: 'On average, moving somewhere more walkable raised steps over the three months observed.', correct: true, feedback: 'Yes. That matches what was measured: an average change, over a stated window, in a particular sample.' },
          { text: 'Walkable cities will add healthy years to the life of everyone who moves there.', misconception: 'Short-term data shows long-term health', feedback: 'Three months of step counts can’t establish lifelong health effects, and the sample was smartphone users. That claim goes well beyond the data.' },
          { text: 'Every person who moved walked exactly 1,100 more steps a day.', misconception: 'An average applies to everyone', feedback: 'It’s an average. Some people changed a lot, some little. An average describes the group, not each person.' },
          { text: 'It shows only that keen walkers tend to pick walkable cities when they move.', misconception: 'Selection explains everything', feedback: 'That’s the explanation the design was built to rule out. Comparing each person with themselves means stable preferences can’t account for the change.' },
        ],
      },
    },
    {
      id: 'cb-access',
      title: 'Transport and housing decide who can reach what',
      takeaway: 'Transport and housing rules shape who can reach jobs and services. Effects differ between groups, so always ask: for whom, and compared with what?',
      hook: 'Rosa takes the walkable job. Her hospital is across town, and a new [[rapid bus line|bus-rapid-transit]] is opening near her street. For Rosa, it saves time. For a neighbour without a car, it might open up jobs she couldn’t reach before.',
      predict: {
        prompt: 'Quick guess (no score): a real study looked at new rapid bus and metro lines in Lima, Peru. Who saw the clearest employment gain?',
        options: ['Men living near the lines', 'Women living near the lines', 'Everyone equally'],
        reveal: 'Women living near the lines. Men showed no comparable employment effect. A transport project changed access to work, and it did so unequally.',
      },
      explain: [
        'Transport changes **access**, not just travel time. It decides which jobs, shops and services are practical to reach.',
        'Housing rules matter too. [[Zoning|zoning]] decides what homes can be built and where. A US-focused review describes how restrictive rules can raise housing costs and reinforce racial and economic segregation, shaping who can live near jobs.',
        'Effects differ between groups and places, so a result from one city shouldn’t be assumed to transfer unchanged.',
      ],
      sources: [
        { label: 'Martínez et al. (2018), Inter-American Development Bank', url: 'https://publications.iadb.org/en/connecting-economic-opportunity-role-public-transport-promoting-womens-employment-lima' },
        { label: 'Lens (2022), Annual Review of Sociology', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10691857/' },
      ],
      example: {
        title: 'Reading the Lima study, step by step',
        steps: [
          { text: 'Lima opened a rapid bus system and a metro line. Researchers compared women living **nearer** the lines with women **farther** away, before and after.' },
          { text: 'Comparing the change near the lines with the change far away strips out trends that hit everyone, like the wider economy.' },
          { text: 'Result: women nearer the lines gained **10 percentage points** in employment probability, about 17% above their earlier rate, and hourly earnings rose 23%.' },
          { text: 'Limits: no comparable employment effect for men, more jobs didn’t mean better-quality jobs, and it’s one city’s projects.' },
        ],
      },
      trails: [
        {
          id: 'cb-access-curitiba',
          q: 'Where did bus rapid transit start?',
          a: 'Several cities, Lima among them, pioneered separate busways with some rapid-transit features. **Curitiba**, in Brazil, is usually credited as the first city to combine every bus rapid transit feature in one system, in 1974. The aim is buses with higher capacity and reliability than ordinary services.',
          sources: [{ label: 'Wikipedia, Bus rapid transit', url: 'https://en.wikipedia.org/wiki/Bus_rapid_transit' }],
        },
        {
          id: 'cb-access-lot-size',
          q: 'How exactly can zoning push up housing costs?',
          a: 'Rules on **minimum lot sizes**, how far buildings must be set back, and how much floor space a plot may hold all make it harder or costlier to build more homes on small plots. Single-family zoning bans apartment buildings outright. Since multifamily housing is less costly, restricting it limits what lower-income households can afford.',
          sources: [{ label: 'Lens (2022), Annual Review of Sociology', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10691857/' }],
        },
        {
          id: 'cb-access-racial-zoning',
          q: 'Was zoning ever used openly to separate people by race?',
          a: 'Yes. Cities across the US South drew explicit racial zoning maps until the Supreme Court struck racial zoning down in *Buchanan v. Warley* (1917). Cities still had other tools: restrictive covenants that stopped owners selling to particular racial groups, and the wide land-use powers the Court confirmed in its 1926 *Euclid* decision.',
          sources: [{ label: 'Lens (2022), Annual Review of Sociology', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10691857/' }],
        },
      ],
      check: {
        prompt: 'A planner says, “Lima proves new transit lines raise everyone’s employment.” What’s wrong with that?',
        options: [
          { text: 'The gain was for women near the lines, not men, in one city’s projects.', correct: true, feedback: 'Right. The effect was specific to a group and a place. Ask for whom, under what conditions, before generalising.' },
          { text: 'Nothing. A careful study in one city applies to every other city.', misconception: 'One study generalises everywhere', feedback: 'A strong design shows what happened there. Other cities differ in jobs, transport and who lives where, so the result may not transfer unchanged.' },
          { text: 'Transit can’t really affect employment, since all a new line changes is travel time.', misconception: 'Transport only saves time', feedback: 'The Lima study is evidence against that. Transport changes which jobs are practical to reach, which is access, not just speed.' },
          { text: 'The study only compared two neighbourhoods once, so it shows nothing.', misconception: 'Misreading the design', feedback: 'It compared groups nearer and farther from the lines both before and after. That design is stronger than a simple one-time comparison.' },
        ],
      },
      retry: {
        prompt: 'Rosa’s new city makes it illegal to build anything but large single-family houses in most areas. What might that change?',
        options: [
          { text: 'It can raise housing costs and limit who can afford to live near jobs.', correct: true, feedback: 'Yes. Restrictive land-use rules can raise costs and reinforce segregation, shaping who gets access to opportunity.' },
          { text: 'Nothing about behaviour. Zoning only affects what the buildings look like.', misconception: 'Zoning is just aesthetics', feedback: 'Zoning decides what homes can exist and where, which shapes who can live near jobs, services and public space.' },
          { text: 'It guarantees a stronger community, since every household gets a garden.', misconception: 'More space = more community', feedback: 'The research here doesn’t show that big gardens build community. The documented concern is cost and who gets excluded.' },
          { text: 'It affects everyone equally, since the same rule applies to everyone.', misconception: 'Equal rules = equal effects', feedback: 'A rule that applies to all can still bite hardest on people who can’t afford what it allows. Equal rules can have unequal effects.' },
        ],
      },
    },
    {
      id: 'cb-twoway',
      title: 'People shape cities back',
      takeaway: 'Design offers chances, not guarantees. Residents and institutions reshape places, and improvements can have side effects such as displacement.',
      hook: 'Near Rosa’s flat there’s a smart new plaza with benches and a fountain. It sits empty. A year later, residents start a Saturday market there, and suddenly it’s full.',
      explain: [
        'Public space offers **chances** to meet. A review of 63 studies found accessibility, [[mixed uses|mixed-use]] and [[street furniture]] may support interaction, with effects shaped by local context. It can’t guarantee community.',
        'Influence runs both ways. People negotiate, avoid, repurpose and politically change their surroundings. The idea that layout dictates behaviour, **[[environmental determinism]]**, misses that agency and unequal power.',
        'And improvements can backfire: they can raise land values and displace the residents they were meant to help.',
      ],
      visual: { panel: 1, caption: 'People adapt places: residents and institutions influence how spaces are used.' },
      sources: [
        { label: 'Qi, Mazumdar & Vasconcelos (2024), systematic review', url: 'https://doi.org/10.1007/s42413-024-00204-5' },
        { label: 'Lens (2022), Annual Review of Sociology', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10691857/' },
      ],
      example: {
        title: 'Why was the plaza empty?',
        steps: [
          { text: 'Design alone didn’t fill it. So look beyond the benches.' },
          { text: '**Access and destinations:** was there any reason to go there, or anything nearby to go to?' },
          { text: '**Safety, maintenance, timing and welcome:** did it feel safe, was it looked after, and did locals feel it was for them?' },
          { text: 'The market supplied a reason to come. The residents, not the designer, made the plaza work.' },
        ],
      },
      trails: [
        {
          id: 'cb-twoway-whyte',
          q: 'Has anyone actually studied why some plazas fill up and others don’t?',
          a: 'Yes. From 1969 William H. Whyte ran the **Street Life Project** in New York, observing how newly planned city spaces were actually working out. He found that people “vote with their feet”, using spaces that are comfortable and easy to use. And, he noted, “What attracts people most, it would appear, is other people.”',
          sources: [{ label: 'Project for Public Spaces, William H. Whyte', url: 'https://www.pps.org/article/wwhyte' }],
        },
        {
          id: 'cb-twoway-jacobs',
          q: 'Who argued that busy, mixed streets are what make neighbourhoods work?',
          a: 'Jane Jacobs, in *The Death and Life of Great American Cities* (1961). She argued districts should serve several functions so people are around at different times of day, and coined the phrase “eyes on the street”. She also showed residents shaping cities back, helping to stop the planned Lower Manhattan Expressway.',
          sources: [{ label: 'Wikipedia, Jane Jacobs', url: 'https://en.wikipedia.org/wiki/Jane_Jacobs' }],
        },
      ],
      check: {
        prompt: 'What does the plaza’s story show about cities and behaviour?',
        options: [
          { text: 'Design creates possibilities; people’s choices decide how a place gets used.', correct: true, feedback: 'Exactly. The benches offered a chance; the market made it real. Influence runs both ways.' },
          { text: 'Good design guarantees a lively public space sooner or later.', misconception: 'Environmental determinism', feedback: 'The plaza was well designed and still empty for a year. Public space offers chances to meet; it can’t guarantee them.' },
          { text: 'Design doesn’t matter at all; only the people who use a place decide what it becomes.', misconception: 'Place has no effect', feedback: 'Over-correction. Without an open, accessible space, the market would have had nowhere to go. Form shapes the options people work with.' },
          { text: 'The plaza failed, so the money should have gone somewhere else.', misconception: 'Judging too soon', feedback: 'It looked like a failure at first. Once residents found a use, it worked. How places get used can change over time.' },
        ],
      },
      retry: {
        prompt: 'A run-down street near Rosa gets a beautiful makeover. A year later, many long-time renters have left. What’s a likely explanation?',
        options: [
          { text: 'Land values and rents rose, displacing some of the people it was meant to help.', correct: true, feedback: 'Right. Improvements can raise land values and push out existing residents. Always ask who benefits.' },
          { text: 'The renters must have disliked the new design and chosen to leave.', misconception: 'Taste explains everything', feedback: 'Possible for some, but the documented mechanism is economic: improvements can raise costs until people can’t afford to stay.' },
          { text: 'Nothing to do with the makeover; people just move for random reasons.', misconception: 'Ignoring side effects', feedback: 'Some moves are unrelated, but improvements raising land values is a known side effect. It deserves checking, not dismissing.' },
          { text: 'Better streets always benefit the people who were already living there before the makeover.', misconception: 'Improvements help everyone', feedback: 'They can, but not automatically. Design interacts with affordability. If costs rise, existing residents may be pushed out.' },
        ],
      },
    },
  ],
  transfer: {
    intro: 'A new situation. Rosa’s home town, where she grew up, has a new plan for its poorest district.',
    check: {
      prompt: 'The council will add a tram stop and a park to a low-income district, promising it will “create community and get people working”. What should Rosa expect?',
      options: [
        { text: 'It may help access and meeting, depending on context, but rising rents could displace people.', correct: true, feedback: 'Yes. Design changes the odds, effects differ by group, and improvements can raise costs. For whom, under what conditions?' },
        { text: 'Community and jobs will follow, because a well-designed park and tram stop guarantee them.', misconception: 'Environmental determinism', feedback: 'Design offers chances, not guarantees. Who uses the park, and who can still afford to live there, depend on much more than layout.' },
        { text: 'Nothing will change, because people’s habits don’t depend on where they live.', misconception: 'Place has no effect', feedback: 'Transport changed employment access in Lima, and walkability shifted steps. Place does matter, just not as destiny.' },
        { text: 'It will work exactly as the new lines in Lima did, for everyone.', misconception: 'One study generalises everywhere', feedback: 'Lima’s effect showed up for women, not men, in particular projects. A different town and group may see different results.' },
      ],
    },
    retry: {
      prompt: 'A headline says: “People in denser neighbourhoods chat with neighbours more, so building denser makes people belong.” What’s the problem?',
      options: [
        { text: 'It may reflect who lives there; contact isn’t belonging; density has trade-offs.', correct: true, feedback: 'Right. Who moves where can explain the link, public contact isn’t belonging, and density also brings crowding and higher costs.' },
        { text: 'Nothing. More neighbours means more chats, and more chats means belonging follows naturally.', misconception: 'Contact = belonging', feedback: 'Chatting more is not the same as belonging. Cooperation depends on trust, shared norms and institutions, not headcount alone.' },
        { text: 'Density is the same thing as crowding, so it must reduce belonging.', misconception: 'Density = crowding', feedback: 'Density and crowding are different. Density can support shared services and exchange, as well as bring crowding and costs.' },
        { text: 'It’s fine, as long as the finding came from a big enough survey.', misconception: 'Bigger samples prove cause', feedback: 'Size doesn’t fix the design. A one-time comparison still can’t separate place from who chose to live there.' },
      ],
    },
  },
  recap: 'Cities shift the odds of how people live by changing what’s easy, costly and reachable, for some groups more than others, but they don’t program anyone, people reshape them back, and good evidence separates a place’s effect from who chose to live there.',
};

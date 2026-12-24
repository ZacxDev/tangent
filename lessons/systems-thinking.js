// Lesson: systems-thinking. Schema: lesson-data.js. Registers into window.lessonData (initialised there).
window.lessonData['systems-thinking'] = {
  title: 'Systems thinking, through one growing queue',
  minutes: 11,
  scenario: {
    name: 'Dev’s help-desk queue',
    setup: 'Dev leads a five-person help desk for an online bike-parts shop. The pile of unanswered tickets keeps growing, and customers are getting angry. His boss has a one-line answer: “We’re short-staffed. Hire.” Dev, the shop and every number in this lesson are made up for illustration.',
  },
  interactives: {
    bathtub: {
      type: 'simulator',
      prompt: 'The queue starts at **400 open tickets**. Set how many new tickets **arrive** each week and how many the team **closes** each week. Get the queue down to 100 or fewer after 8 weeks.',
      note: 'A toy model with made-up numbers: the same arrivals and closures every week, nothing else changing.',
      inputs: [
        { id: 'inflow', label: 'New tickets arriving per week', min: 100, max: 300, step: 10, value: 200 },
        { id: 'outflow', label: 'Tickets closed per week', min: 100, max: 300, step: 10, value: 190 },
      ],
      outputs: [
        { id: 'net', label: 'Change in the queue each week' },
        { id: 'final', label: 'Queue after 8 weeks', max: 1000 },
        { id: 'weekly', label: 'Week by week (see chart)' },
      ],
      compute: v => {
        const weekly = [];
        let queue = 400;
        for (let week = 0; week <= 8; week += 1) {
          weekly.push(queue);
          queue = Math.max(0, queue + v.inflow - v.outflow);
        }
        return { net: v.inflow - v.outflow, final: weekly[8], weekly };
      },
      chart: { output: 'weekly', label: 'Open tickets at the start of each week', labels: () => ['Now', 'W1', 'W2', 'W3', 'W4', 'W5', 'W6', 'W7', 'W8'] },
      goal: { output: 'final', atMost: 100 },
      solution: { outflow: 240 },
      predict: {
        prompt: 'Right now 200 tickets arrive and 190 get closed each week. Before you touch anything: what happens to the queue?',
        options: ['It holds steady at 400', 'It creeps up by 10 a week', 'It shoots up quickly'],
      },
      observe: 'The queue only ever moves by **arrivals minus closures**, a little each week. Even once the team closes more than arrives, the pile drains gradually rather than vanishing. Notice too that cutting arrivals works exactly as well as closing more.',
    },
    loops: {
      type: 'sorter',
      prompt: 'Sort each loop. Does it **amplify** change (reinforcing) or **counteract** it (balancing)?',
      buckets: [
        { id: 'reinforcing', label: 'Reinforcing (amplifies)' },
        { id: 'balancing', label: 'Balancing (counteracts)' },
      ],
      items: [
        { id: 'interest', text: 'Money in a savings account earns interest, and next year that interest earns interest too.', bucket: 'reinforcing', why: 'More money produces more interest, which produces more money: each turn of the loop pushes the same way.' },
        { id: 'thermostat', text: 'A thermostat turns the heating off as the room warms up and back on as it cools.', bucket: 'balancing', why: 'Whichever way the temperature drifts, the loop pushes it back towards the setting. That’s the textbook balancing loop.' },
        { id: 'rushing', text: 'Agents rewarded for tickets closed rush their fixes. Customers come back with the same problem, the queue grows, and agents rush even more.', bucket: 'reinforcing', why: 'Rushing creates repeat tickets, which create more pressure to rush. The loop feeds itself.' },
        { id: 'pullin', text: 'When the queue passes 300, Dev pulls a colleague onto tickets. When it drops back, she returns to her project.', bucket: 'balancing', why: 'A big queue triggers extra help that shrinks it; a small queue removes the help. It steers the queue back towards a level, like a thermostat.' },
        { id: 'fatigue', text: 'A huge queue means constant interruptions and tired agents, so fewer tickets get finished, so the queue gets bigger.', bucket: 'reinforcing', why: 'The bigger the queue, the slower the team, the bigger the queue. Change in one direction breeds more of it.' },
        { id: 'quitting', text: 'As the queue grows, experienced agents quit. The rest close fewer tickets, and the queue grows further.', bucket: 'reinforcing', why: 'Each departure makes the problem that caused it worse. That’s a reinforcing loop, and an unwelcome one.' },
      ],
      observe: 'Four of the six loops at Dev’s help desk **amplify** the problem. A reinforcing loop isn’t “good” just because people call it positive feedback: here it’s driving the queue up.',
    },
    delay: {
      type: 'simulator',
      prompt: 'Each week Dev books agency temps to clear a **share of the gap** between the queue and his target of 100 (or cancels bookings if it’s below). The catch: temps start **a while after** he books them. Get the biggest miss in weeks 8–16 down to 20 tickets or fewer.',
      note: 'A toy model of a balancing loop with a delay, made-up numbers. The regular team keeps pace with new arrivals, so only the temps move the queue.',
      inputs: [
        { id: 'share', label: 'Share of the gap Dev books temps for', min: 5, max: 100, step: 5, value: 60, format: 'percent' },
        { id: 'delay', label: 'Delay before booked temps start', min: 0, max: 3, step: 1, value: 2, unit: 'weeks' },
      ],
      outputs: [
        { id: 'miss', label: 'Biggest miss from target, weeks 8–16', max: 300 },
        { id: 'final', label: 'Queue in week 16' },
        { id: 'weekly', label: 'Week by week (see chart)' },
      ],
      compute: v => {
        const target = 100;
        // Each Monday Dev books temps for share × (queue he sees − target); a booking made in
        // week w first works in week w + delay. Bookings start in week 1, so nothing works sooner.
        const seen = [500];
        const weekly = [500];
        let queue = 500;
        for (let week = 1; week <= 16; week += 1) {
          const bookedIn = week - 1 - v.delay;
          const cleared = bookedIn >= 0 ? (v.share / 100) * (seen[bookedIn] - target) : 0;
          queue = Math.max(0, queue - cleared);
          seen.push(queue);
          weekly.push(Math.round(queue));
        }
        const miss = Math.max(...weekly.slice(8).map(q => Math.abs(q - target)));
        return { miss, final: weekly[16], weekly };
      },
      chart: { output: 'weekly', label: 'Open tickets each week (target 100)', labels: () => Array.from({ length: 17 }, (_, i) => (i === 0 ? 'Now' : String(i))) },
      goal: { output: 'miss', atMost: 20 },
      solution: { share: 20 },
      predict: {
        prompt: 'Temps take 2 weeks to start, and Dev books for 60% of the gap every week. Guess what the queue does.',
        options: ['Glides smoothly down to 100', 'Overshoots, then swings back up', 'Never gets anywhere near 100'],
      },
      observe: 'With a delay, booking hard every week **[[overshoots|overshoot]]**: Dev keeps reacting to an old, bigger queue, so too many temps arrive, then he cancels too many. Gentler corrections settle. Try the delay slider too: with no delay, hard corrections work fine; with a 3-week delay, nothing settles inside 16 weeks.',
    },
  },
  glossary: {
    stock: { term: 'Stock', def: 'An accumulation you can see, count or measure at any moment, such as water in a tub or money in a bank. It changes only through flows, so it holds a memory of the system’s history.', source: { label: 'Meadows, Thinking in Systems (bathtubs)', url: 'https://donellameadows.org/wp-content/userfiles/bathtubs101.pdf' } },
    flow: { term: 'Flow', def: 'A rate that fills or drains a stock, such as births, deaths, spending or saving. A flow can be turned up or down abruptly, but the stock it feeds can only fill or empty gradually.', source: { label: 'Meadows, Thinking in Systems (bathtubs)', url: 'https://donellameadows.org/wp-content/userfiles/bathtubs101.pdf' } },
    'feedback-loop': { term: 'Feedback loop', def: 'A chain of causes that circles back, so a change ends up affecting itself. Loops come in two kinds: self-correcting (balancing) and self-reinforcing.', source: { label: 'Meadows, Leverage Points: Places to Intervene in a System', url: 'https://donellameadows.org/wp-content/userfiles/Leverage_Points.pdf' } },
    'reinforcing-loop': { term: 'Reinforcing loop', def: 'A feedback loop that amplifies change: the more it works, the more power it gains to work more, like interest on savings or a spreading flu. Engineers call it positive feedback.', source: { label: 'Meadows, Leverage Points: Places to Intervene in a System', url: 'https://donellameadows.org/wp-content/userfiles/Leverage_Points.pdf' } },
    'balancing-loop': { term: 'Balancing loop', def: 'A self-correcting feedback loop that keeps something near a goal, like a thermostat holding room temperature. It needs a goal, a way to detect gaps from it, and a response. Engineers call it negative feedback.', source: { label: 'Meadows, Leverage Points: Places to Intervene in a System', url: 'https://donellameadows.org/wp-content/userfiles/Leverage_Points.pdf' } },
    overshoot: { term: 'Overshoot', def: 'Going past a target because corrections keep acting after they are no longer needed. Acting on delayed information, or responding slowly, makes a system overshoot and then undershoot.', source: { label: 'Meadows, Leverage Points: Places to Intervene in a System', url: 'https://donellameadows.org/wp-content/userfiles/Leverage_Points.pdf' } },
  },
  concepts: [
    {
      id: 'sy-boundary',
      title: 'Look past the one-line story',
      takeaway: 'A system is connected parts whose relationships change over time. Where you draw its boundary decides which causes and side effects you can see.',
      hook: 'Dev’s boss sees two facts: a big queue, five staff. “Too few people, so hire” is a neat story, and it might even be partly right. But Dev has noticed many tickets come from the same customers, again and again.',
      predict: {
        prompt: 'Quick guess (no score): if the shop hires two more agents, will the queue shrink?',
        options: ['Yes, more staff means more tickets closed', 'Not necessarily, it depends on what else changes', 'No, hiring never helps'],
        reveal: 'It depends. Hiring raises closures, but if the same problems keep coming back, or new staff take weeks to get up to speed, the queue may not shrink as hoped. To know, you have to look at what *else* is connected to the queue.',
      },
      explain: [
        'A **linear story** says: A causes B, so fix A and B improves. **Systems thinking** asks what happens next: does B change decisions or incentives that feed back into A? Effects can be amplified, dampened or delayed.',
        'The first move is choosing a **boundary**: what’s inside the system you’re studying. Draw it around “staff and tickets” and hiring is the only lever. Widen it to include returning customers and how agents are rewarded, and new causes come into view.',
        'The linear story isn’t wrong to start with. It’s a useful first hypothesis, just not the whole explanation.',
      ],
      analogy: 'A boundary is like framing a photo. Crop tight on the queue and you see a staffing problem. Pull back and you see customers walking back in through the door with the same broken part.',
      sources: [
        { label: 'Sterman (2006), Learning from Evidence in a Complex World', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC1470513/' },
        { label: 'OECD, Systemic Thinking for Policy Making', url: 'https://www.oecd.org/en/publications/systemic-thinking-for-policy-making_879c4f7a-en/full-report/component-24.html' },
      ],
      example: {
        title: 'Redraw the boundary, step by step',
        steps: [
          { text: 'Name the question: why does the queue keep growing? And whose outcomes count: the team’s, and also the customers’.' },
          { text: 'Narrow boundary: staff and tickets. The only cause visible is “not enough staff”, and the only fix is hiring.' },
          { text: 'Wider boundary: add customers who return, and the fact that agents are rewarded for tickets closed. Now a second cause appears: rushed fixes that create repeat tickets.' },
          { text: 'Ask whose costs are left out. A narrow view misses the customer who contacts the desk three times about one problem.' },
        ],
      },
      check: {
        prompt: 'Why does it matter where Dev draws the boundary of his “queue system”?',
        options: [
          { text: 'It decides which causes he can even see; a different boundary can change the explanation.', correct: true, feedback: 'Right. Inside a staff-and-tickets boundary, hiring is the only answer. Include returning customers and reward rules, and a different cause becomes visible.' },
          { text: 'It doesn’t much matter. The real cause is the real cause, however you frame it.', misconception: 'Framing is neutral', feedback: 'Tempting, because the world doesn’t change when you draw a line. But your *view* does: a cause outside your boundary simply never shows up in your analysis.' },
          { text: 'He should include everything connected to the shop, so nothing is ever missed.', misconception: 'A boundary should include everything', feedback: 'Every analysis simplifies, and “everything” can’t be studied. The aim is to include outside factors that affect results or receive spillovers, not the whole world.' },
          { text: 'A narrow boundary is best, because the simplest story about a problem is usually the true one.', misconception: 'Simplest story = true story', feedback: 'A simple linear story is a good starting hypothesis, not a conclusion. It can hide the feedback that’s actually driving the queue.' },
        ],
      },
      retry: {
        prompt: 'A city’s traffic model leaves out public transport entirely. What’s the main risk?',
        options: [
          { text: 'It can’t see how transit changes travel choices and road demand, so it may misexplain traffic.', correct: true, feedback: 'Exactly. Leaving transit outside the boundary hides a whole set of links that feed back into traffic.' },
          { text: 'None. Traffic is about roads and cars, so buses and trains are irrelevant to a traffic model.', misconception: 'Only the obvious parts belong', feedback: 'Transit availability changes how many people drive. A factor that affects the result belongs inside the boundary even if it isn’t a road.' },
          { text: 'The model will become too complicated for the council to use.', misconception: 'Leaving things out only ever simplifies', feedback: 'Leaving transit out makes the model *simpler*, not more complicated. The risk is that the simplification hides something important.' },
          { text: 'It proves the model was built badly, so it should be thrown away.', misconception: 'Any simplification is a failure', feedback: 'All models simplify. The question is whether an omission hides effects that matter, and here it probably does, so widen the boundary rather than bin the model.' },
        ],
      },
      trails: [
        {
          id: 'sy-boundary-forrester',
          q: 'Who first studied organisations as systems like this?',
          a: 'A key figure is Jay Forrester, an MIT digital-computing pioneer who turned to management in the mid-1950s. Studying a General Electric appliance factory with a boom-and-bust cycle, he built a computer simulation of its supply chain. It suggested that management practices, not market forces, drove the cycle. The approach became system dynamics, set out in his book *Industrial Dynamics* (1961).',
          sources: [{ label: 'MIT Sloan, Jay W. Forrester, system dynamics pioneer, dies at 98', url: 'https://mitsloan.mit.edu/newsroom/articles/professor-emeritus-jay-w-forrester-digital-computing-and-system-dynamics-pioneer-dies-at-98/' }],
        },
        {
          id: 'sy-boundary-commons',
          q: 'Are shared resources, like a fishing ground, always doomed to be overused?',
          a: 'Not necessarily. Elinor Ostrom challenged the conventional wisdom that common property is poorly managed and must be either run by central authorities or privatized. Studying user-managed fish stocks, pastures, woods, lakes and groundwater basins, she found that outcomes were more often than not better than standard theories predicted. She shared the 2009 economics prize in memory of Alfred Nobel for this work.',
          sources: [{ label: 'Nobel Prize, Economic Sciences 2009 press release', url: 'https://www.nobelprize.org/prizes/economic-sciences/2009/press-release/' }],
        },
      ],
    },
    {
      id: 'sy-stocks',
      title: 'Stocks and flows: the bathtub',
      takeaway: 'A stock is an accumulation; flows are rates that fill or drain it. A stock changes only by inflow minus outflow, so it takes time to change.',
      hook: 'Dev sees two kinds of numbers on his dashboard. One is the **queue**: 400 open tickets. The others are **per week**: about 200 new tickets in, about 190 closed. They behave very differently.',
      explain: [
        'The queue is a **[[stock]]**: an accumulation you could count at any moment, like water in a bath, cash in an account or trust in a team. Tickets arriving and tickets closed are **[[flows|flow]]**: rates that fill or drain it.',
        'A stock changes only by **inflow minus outflow**. It records past flows, which is why it can’t jump: even a big improvement in closures drains the pile a bit each week.',
        'That gives Dev two levers, not one. Closing more tickets raises the outflow. Stopping problems from coming back lowers the inflow.',
      ],
      analogy: 'A bathtub with the tap on and the plug out. The water level is the stock. Turn the tap down or open the drain and the level starts to fall, but it never empties instantly.',
      visual: { panel: 0, caption: 'Stocks accumulate: flows add to or drain what is held, over time.' },
      sources: [{ label: 'Meadows, Thinking in Systems (bathtubs)', url: 'https://donellameadows.org/wp-content/userfiles/bathtubs101.pdf' }],
      example: {
        title: 'Do the bathtub arithmetic',
        steps: [
          { text: 'This week: 400 open tickets. Inflow 200 a week, outflow 190 a week.' },
          { text: 'Net flow: 200 − 190 = **+10**. Next week the queue is 410, then 420. It grows slowly but steadily, even though the team is closing almost everything that arrives.' },
          { text: 'Now suppose the team closes 240 a week. Net flow: **−40**. The queue drops by 40 a week: 360, 320, 280… It takes 8 weeks to reach 80.' },
          { text: 'Same result another way: fix recurring problems so only 160 arrive, and keep closing 200. Net flow is −40 again.' },
        ],
      },
      activity: { id: 'bathtub' },
      check: {
        prompt: 'Dev’s team starts closing more tickets than arrive each week. Why doesn’t the queue disappear straight away?',
        options: [
          { text: 'The queue is a stock: it only falls by the gap between closures and arrivals, a bit each week.', correct: true, feedback: 'Exactly. A stock records past flows and changes only by inflow minus outflow. A net −40 a week drains 400 tickets slowly.' },
          { text: 'Because the team isn’t really working any faster. If they were, the queue would clear almost at once.', misconception: 'Stocks respond instantly to flows', feedback: 'Tempting, because the improvement is real. But a stock can’t jump: it falls only by the net flow each week, however good the change.' },
          { text: 'Because closing tickets is a stock, not a flow.', misconception: 'Mixing up stocks and flows', feedback: 'Tickets closed per week is a rate, so it’s a flow. The queue, the count at a moment, is the stock.' },
          { text: 'Because the only thing that empties a queue is hiring.', misconception: 'One lever only', feedback: 'Anything that makes outflow exceed inflow drains it, including cutting the inflow by fixing recurring problems.' },
        ],
      },
      retry: {
        prompt: 'A reservoir is the stock. Which of these is a flow?',
        options: [
          { text: 'Water released through the dam each day.', correct: true, feedback: 'Right. A release per day is a rate that drains the stock. Rain and river water coming in are inflows.' },
          { text: 'The amount of water in the reservoir today.', misconception: 'A level is a flow', feedback: 'That’s the stock itself: an amount you can measure at a moment. A flow is a rate, an amount per unit of time.' },
          { text: 'The reservoir’s maximum capacity.', misconception: 'A limit is a flow', feedback: 'Capacity is a property of the stock, the most it can hold. It isn’t a rate of anything moving in or out.' },
          { text: 'The water in the reservoir last year.', misconception: 'Past levels are flows', feedback: 'That’s still a stock, just at an earlier moment. The flows are what changed it between then and now.' },
        ],
      },
      trails: [
        {
          id: 'sy-stocks-littles-law',
          q: 'Is there a formula linking how long a queue is to how long people wait?',
          a: 'Yes, for a queue that holds steady: **Little’s law**. The average number in the system equals the arrival rate times the average time each item spends there. John Little published a proof in 1961. If Dev’s queue held steady at 400 tickets with 200 arriving a week, the average ticket would wait about two weeks.',
          sources: [{ label: 'Little (1961), A Proof for the Queuing Formula: L = λW', url: 'https://ideas.repec.org/a/inm/oropre/v9y1961i3p383-387.html' }, { label: 'Little (2011), Little’s Law as Viewed on Its 50th Anniversary', url: 'https://doi.org/10.1287/opre.1110.0940' }],
        },
        {
          id: 'sy-stocks-momentum',
          q: 'Why can’t a whole economy switch to a new fuel quickly?',
          a: 'Partly because its equipment is a stock. Donella Meadows noted that once an economy has lots of oil-burning furnaces and car engines, it cannot change quickly to ones that burn a different fuel, even if the price of oil suddenly changes. Stocks respond only by gradual filling or emptying, and people often underestimate that momentum.',
          sources: [{ label: 'Meadows, Thinking in Systems (bathtubs)', url: 'https://donellameadows.org/wp-content/userfiles/bathtubs101.pdf' }],
        },
      ],
    },
    {
      id: 'sy-feedback',
      title: 'Feedback loops: amplify or counteract',
      takeaway: 'Reinforcing loops amplify change; balancing loops counteract it. “Positive” and “negative” describe direction, not whether the effect is good.',
      hook: 'Dev digs in. Agents are rewarded for tickets closed, so they rush. Rushed fixes break again, so customers come back. The queue grows, the pressure grows, and the rushing gets worse.',
      explain: [
        'That’s a **[[feedback loop]]**: a change travels round a chain of causes and comes back to affect itself.',
        'A **[[reinforcing loop]]** amplifies change: more rushing, more repeat tickets, more rushing. Interest earning interest works the same way. A **[[balancing loop]]** counteracts change, pushing back towards a level, like a thermostat.',
        'Engineers call reinforcing feedback “positive” and balancing feedback “negative”. Those words describe **direction, not goodness**. Dev’s rushing loop is positive feedback, and it’s bad news.',
      ],
      analogy: 'A reinforcing loop is a snowball rolling downhill, gathering snow as it goes. A balancing loop is a ball in a bowl: push it, and it rolls back to the bottom.',
      visual: { panel: 1, caption: 'Feedback shapes behaviour: loops can reinforce change or balance it.' },
      sources: [{ label: 'Meadows, Leverage Points', url: 'https://donellameadows.org/wp-content/userfiles/Leverage_Points.pdf' }],
      example: {
        title: 'Trace one loop round',
        steps: [
          { text: 'Start anywhere. The queue grows.' },
          { text: 'A bigger queue means more interruptions and tired agents, so **fewer** tickets get finished each week.' },
          { text: 'Fewer finished tickets means the queue grows **more**.' },
          { text: 'You’re back where you started, pushed further the same way. That makes it **reinforcing**. If the chain had pushed the queue back down, it would be balancing.' },
        ],
      },
      activity: { id: 'loops' },
      check: {
        prompt: 'Dev’s boss says, “Good news, our queue has positive feedback.” In systems language, what does that actually mean?',
        options: [
          { text: 'A reinforcing loop is amplifying change, here making the queue worse.', correct: true, feedback: 'Right. Positive feedback means reinforcing, and the direction it amplifies can be harmful. Nothing about the word promises good news.' },
          { text: 'Customers are giving the desk good reviews.', misconception: 'Feedback means customer comments', feedback: 'Everyday “feedback” means comments, but in systems thinking it’s a loop of cause and effect. The two meanings get mixed up easily.' },
          { text: 'Something is improving, because positive feedback is the helpful kind.', misconception: 'Positive = good', feedback: 'This is the classic mix-up. “Positive” only says the loop amplifies change in the same direction. Amplifying a growing queue is bad.' },
          { text: 'A loop is steadying the queue around a set level, like a thermostat.', misconception: 'Mixing up the loop types', feedback: 'Steadying around a level is what a balancing (negative) loop does, like a thermostat. Positive feedback amplifies change.' },
        ],
      },
      retry: {
        prompt: 'When the queue gets long, customers wait longer and some give up and buy elsewhere, so fewer tickets arrive. What kind of loop is that?',
        options: [
          { text: 'Balancing: a longer queue reduces the inflow, which pushes the queue back down.', correct: true, feedback: 'Exactly. The loop counteracts the change. Balancing doesn’t mean good, either: here it works by losing customers.' },
          { text: 'Reinforcing: the queue grows, customers leave, and things get steadily worse for everyone.', misconception: 'Bad outcome = reinforcing', feedback: 'Losing customers is bad, but the loop’s type depends on direction. A longer queue here leads to *fewer* arrivals, which counteracts the growth.' },
          { text: 'Not a loop at all, just customers making choices.', misconception: 'People’s choices aren’t feedback', feedback: 'Human decisions are often exactly how feedback travels. The queue changes behaviour, which changes the queue: that’s a loop.' },
          { text: 'Balancing, so it’s good news for the shop.', misconception: 'Negative feedback = good', feedback: 'Right type, wrong verdict. Balancing describes direction, not value. This loop steadies the queue by driving customers away.' },
        ],
      },
      trails: [
        {
          id: 'sy-feedback-runaway',
          q: 'Can a reinforcing loop keep growing forever?',
          a: 'Rarely. Donella Meadows argued that a system with an unchecked reinforcing loop will eventually destroy itself, which is why so few run for long. Usually a balancing loop kicks in sooner or later: an epidemic runs out of people to infect, or people take stronger steps to avoid catching it.',
          sources: [{ label: 'Meadows, Leverage Points: Places to Intervene in a System', url: 'https://donellameadows.org/wp-content/userfiles/Leverage_Points.pdf' }],
        },
        {
          id: 'sy-feedback-leverage',
          q: 'Where is the most powerful place to intervene in a system?',
          a: 'Meadows ranked twelve **leverage points** in increasing order of effectiveness. Adjusting numbers, such as budgets or targets, sits at the bottom. Feedback loops, information flows, rules and goals rank higher. Near the top is the mindset or paradigm the system grows out of, and highest of all is the ability to step outside any one paradigm.',
          sources: [{ label: 'Meadows, Leverage Points: Places to Intervene in a System', url: 'https://donellameadows.org/wp-content/userfiles/Leverage_Points.pdf' }],
        },
        {
          id: 'sy-feedback-backwards',
          q: 'Don’t managers usually know where the levers in their system are?',
          a: 'Often they do, but push them the wrong way. Jay Forrester liked to say that when he found a company’s leverage point, he would discover everyone already working hard to push it in the wrong direction. Meadows concluded that leverage points are counterintuitive: when we do sense them, we tend to use them backwards, worsening the problem we’re trying to solve.',
          sources: [{ label: 'Meadows, Leverage Points: Places to Intervene in a System', url: 'https://donellameadows.org/wp-content/userfiles/Leverage_Points.pdf' }],
        },
      ],
    },
    {
      id: 'sy-delays',
      title: 'Delays: when the fix arrives late',
      takeaway: 'When effects lag behind actions, reacting hard to what you see now can overshoot. A systems map is a hypothesis to test, not proof.',
      hook: 'Dev gets budget for agency temps, but they take a couple of weeks to start. Every Monday he looks at the queue and books more. A few weeks later, temps are sitting around with nothing to do.',
      activity: { id: 'delay', placement: 'before-explain' },
      explain: [
        'A **delay** separates an action from its effect. Dev keeps reacting to a queue that his earlier bookings are already fixing, so too many temps arrive. Then he cancels too many, and the queue climbs back. That’s **overshoot**.',
        'Delays can also hide things: costs that only show up later, or benefits that haven’t arrived yet. Training new staff takes time, so a good fix can look useless at first and get abandoned too soon.',
        'Remember the model you just played is a toy. A systems map suggests **hypotheses**, not proof: check it against what actually happens, and against simpler rival explanations.',
      ],
      analogy: 'Like a shower where hot water takes a while to arrive. Turn the tap, feel nothing, turn it more, and you’re scalded. The fix is smaller turns and a little patience.',
      visual: { panel: 2, caption: 'Delays hide consequences: effects may appear well after an intervention.' },
      sources: [{ label: 'Sterman (2006), Learning from Evidence in a Complex World', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC1470513/' }],
      example: {
        title: 'Why booking hard overshoots',
        steps: [
          { text: 'Weeks 1 and 2: the queue is 500, target 100. Dev books temps for 60% of the 400-ticket gap each Monday. None have started yet, so the queue doesn’t move.' },
          { text: 'Week 3: on Monday the queue still reads 500, so he books a third big batch. Then the first batch starts, and the queue drops to 260.' },
          { text: 'Week 4: the second batch lands and the queue falls to 20. Week 5: the third batch, booked when the queue read 500, lands on an almost empty queue. Temps sit idle.' },
          { text: 'Now he cancels bookings. Two weeks later the cancellations bite, and the queue climbs back up to nearly 200. Gentler corrections avoid the swing.' },
        ],
      },
      check: {
        prompt: 'In the toy model, booking temps for most of the gap every week made the queue swing. What caused that?',
        options: [
          { text: 'The delay: he kept reacting to an old, bigger queue, so corrections piled up.', correct: true, feedback: 'Right. Correcting again before earlier fixes have landed causes overshoot. With no delay, the same booking rule settled smoothly.' },
          { text: 'He wasn’t booking enough temps. Bigger bookings each week would have fixed it faster.', misconception: 'More force fixes a delay', feedback: 'It feels like more effort should help, but with a delay bigger corrections make the swing worse. In the sim, big shares missed by far more than gentle ones.' },
          { text: 'Agency temps just don’t work, so the plan was wrong from the start.', misconception: 'A delayed fix is a failed fix', feedback: 'The temps did clear tickets. The problem was timing, not the fix itself. A gentler booking rule reached the target and stayed there.' },
          { text: 'Random bad luck. In a system this complex you can’t explain swings.', misconception: 'Complex means unexplainable', feedback: 'The model had no randomness at all. The swings came straight from a balancing loop plus a delay, which is exactly what systems thinking helps you spot.' },
        ],
      },
      retry: {
        prompt: 'Dev starts a training course for agents. After three weeks, closures haven’t improved. His boss wants to cancel it. What should Dev say?',
        options: [
          { text: 'Benefits can arrive after a delay; judge it over a longer window first.', correct: true, feedback: 'Yes. When effects lag behind actions, early results can mislead. Timing matters when you judge an intervention.' },
          { text: 'Agree. If a fix doesn’t work in three weeks, it doesn’t work.', misconception: 'No quick effect = no effect', feedback: 'That ignores delays. Training takes time to show up in closures, so stopping early can throw away a fix that was about to pay off.' },
          { text: 'Double the course hours, because results should show up straight away.', misconception: 'Push harder through a delay', feedback: 'That’s the overshoot trap again: piling on more before the first change has landed. Wait and measure first.' },
          { text: 'Keep it forever, whatever happens, because systems are too complex to measure.', misconception: 'Systems can’t be tested', feedback: 'Delays are a reason to measure over the right timescale, not to stop measuring. Check the course against what actually happens.' },
        ],
      },
      trails: [
        {
          id: 'sy-delays-shower',
          q: 'Is the shower analogy from real systems thinking?',
          a: 'Yes, it’s a classic. Donella Meadows described a London hotel shower whose water took at least a minute to respond to the taps, so it swung from hot to cold and back. Her general point: delays in feedback loops are common causes of oscillation. If you act on delayed information, you overshoot and undershoot.',
          sources: [{ label: 'Meadows, Leverage Points: Places to Intervene in a System', url: 'https://donellameadows.org/wp-content/userfiles/Leverage_Points.pdf' }],
        },
        {
          id: 'sy-delays-power-plants',
          q: 'Do delays cause boom-and-bust swings in big industries too?',
          a: 'Yes. Meadows pointed out that a power plant takes several years to build and then lasts around thirty. Those delays make it impossible to build exactly the right number of plants for a fast-changing demand. Even with immense forecasting effort, almost every centralized electricity industry swings between overcapacity and undercapacity.',
          sources: [{ label: 'Meadows, Leverage Points: Places to Intervene in a System', url: 'https://donellameadows.org/wp-content/userfiles/Leverage_Points.pdf' }],
        },
        {
          id: 'sy-delays-beer-game',
          q: 'Is there a game that shows how delays trip people up?',
          a: 'Yes. Jay Forrester created a supply-chain exercise at MIT Sloan, later dubbed the Beer Game, still used to orient students. In a 1989 experiment, John Sterman had people manage a simulated distribution chain full of feedbacks and time delays. Their decisions added up to results that systematically diverged from optimal, largely because players overlooked how their own orders fed back on the system.',
          sources: [{ label: 'MIT Sloan, Jay W. Forrester, system dynamics pioneer, dies at 98', url: 'https://mitsloan.mit.edu/newsroom/articles/professor-emeritus-jay-w-forrester-digital-computing-and-system-dynamics-pioneer-dies-at-98/' }, { label: 'Sterman (1989), Modeling Managerial Behavior: Misperceptions of Feedback', url: 'https://ideas.repec.org/a/inm/ormnsc/v35y1989i3p321-339.html' }],
        },
      ],
    },
  ],
  transfer: {
    intro: 'A new situation, away from the help desk. Use the same tools: boundary, stocks and flows, feedback and delays.',
    check: {
      prompt: 'Lena owes money on a credit card. Each month interest is added to what she owes, and next month’s interest is charged on that bigger balance. She pays a little each month, but the balance keeps growing. What’s going on?',
      options: [
        { text: 'The balance is a stock. Interest grows with it, a reinforcing loop, and outruns her payments.', correct: true, feedback: 'Exactly. Interest on interest is a reinforcing loop, and the stock grows while inflow beats outflow. To shrink it, payments must exceed the interest.' },
        { text: 'It’s a balancing loop: the bigger the balance gets, the more she pays, so it will level off soon.', misconception: 'Every loop settles down', feedback: 'Her payment is small and fixed, so it doesn’t grow with the balance. The loop that does grow with it, interest, pushes the balance further up.' },
        { text: 'Her payments are the stock, and the balance is a flow.', misconception: 'Mixing up stocks and flows', feedback: 'The balance is what accumulates: you can read it at any moment, so it’s the stock. Monthly payments and interest are the flows.' },
        { text: 'Any payment will eventually clear it, because paying something always shrinks a debt.', misconception: 'Any outflow drains a stock', feedback: 'A stock falls only when outflow beats inflow. If the interest added exceeds what she pays, the balance grows despite the payments.' },
      ],
    },
    retry: {
      prompt: 'A town council draws a systems map predicting that a new bus lane will cut car traffic. What should come next?',
      options: [
        { text: 'Measure the links and the outcome over time, and check rival explanations for any change.', correct: true, feedback: 'Right. A map organises hypotheses; it doesn’t prove them. Evidence over time, tested against simpler explanations, is what makes the claim stronger.' },
        { text: 'Nothing more. The map already shows how the system works, so the result is effectively settled.', misconception: 'A map is proof', feedback: 'A map makes assumptions visible and discussable. Several maps can fit the same outcome, so it needs checking against what actually happens.' },
        { text: 'Judge it after one week, since a good fix shows results quickly.', misconception: 'No quick effect = no effect', feedback: 'Travel habits can take time to shift. Judging too early ignores delays and can misread the result.' },
        { text: 'Throw the map away, because diagrams can’t tell you anything real.', misconception: 'Maps are worthless', feedback: 'That over-corrects. A map is useful for spotting links, loops and delays worth measuring. It just isn’t proof on its own.' },
      ],
    },
  },
  recap: 'Draw a boundary that includes what matters, track stocks and the flows that change them, look for reinforcing and balancing loops and delays, and treat your map as a hypothesis to test rather than proof.',
};

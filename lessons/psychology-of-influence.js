// Lesson: psychology-of-influence. Schema: lesson-data.js. Registers into window.lessonData (initialised there).
window.lessonData['psychology-of-influence'] = {
  title: 'Social influence, one street at a time',
  minutes: 12,
  scenario: {
    name: 'Lena’s new street',
    setup: 'Lena has just moved to Larch Row, a street of twenty houses where everyone seems to know the unwritten rules except her. Over her first month, other people keep nudging what she notices, believes and does. Lena and her neighbours are made up; the studies you’ll meet are real.',
  },
  interactives: {
    kinds: {
      type: 'sorter',
      prompt: 'Sort each of Lena’s moments by **what she is responding to**: a group, a request, or an authority’s direction.',
      buckets: [
        { id: 'conformity', label: 'Conformity: aligning with a group' },
        { id: 'compliance', label: 'Compliance: agreeing to a request' },
        { id: 'obedience', label: 'Obedience: an authority’s direction' },
      ],
      items: [
        { id: 'ladder', text: 'A neighbour asks to borrow Lena’s ladder for the weekend. She’d rather not, but says yes.', bucket: 'compliance', why: 'She agreed to a direct request. Compliance doesn’t require her private view to change, and here it didn’t.' },
        { id: 'app', text: 'Everyone in the street’s group chat starts using a new recycling app. Nobody suggests it to Lena, but she downloads it.', bucket: 'conformity', why: 'No one asked or ordered anything. Lena is aligning with what the group does, which is conformity.' },
        { id: 'gas', text: 'During a gas leak, a firefighter tells residents to leave the street. Lena leaves.', bucket: 'obedience', why: 'A directive from someone with a legitimate role. Obedience here is also simply sensible, which is a reminder that obedience isn’t automatically bad.' },
        { id: 'sample', text: 'A stall holder asks Lena to try a free sample of honey. She agrees.', bucket: 'compliance', why: 'A request, with no authority behind it and no group to match. Saying yes is compliance.' },
        { id: 'patrol', text: 'A school crossing patrol raises the stop sign at Lena, and she stops her bike.', bucket: 'obedience', why: 'A person in an official role gave a directive. Responding to that is obedience.' },
        { id: 'toast', text: 'At the street party everyone stands for a toast, so Lena stands too.', bucket: 'conformity', why: 'Nobody asked her personally. She matched the group’s behaviour, which is conformity.' },
      ],
      observe: 'Three different pulls. **Conformity** answers to a group, **compliance** to a request, **obedience** to an authority. Real moments often mix them, but they aren’t interchangeable.',
      note: 'Lena’s moments are illustrative. The three categories come from the cited review.',
    },
    letter: {
      type: 'compare',
      prompt: 'Larch Row gets energy letters comparing each house with similar neighbours. View each version and see who it nudges, and which way.',
      predict: {
        prompt: 'First, guess: a household already using **less** than its neighbours is told the average. What happens?',
        options: ['It uses even less', 'Some households use more', 'Nothing changes'],
      },
      facts: [
        { id: 'who', label: 'Household' },
        { id: 'says', label: 'What the letter says' },
        { id: 'hears', label: 'The norm it signals' },
        { id: 'found', label: 'What the field study found' },
      ],
      scenarios: [
        { id: 'high', label: 'Heavy user, comparison only', values: { who: 'Uses more than similar neighbours', says: 'Your use, beside your neighbours’ average', hears: 'Others use less than you (a [[descriptive norm|descriptive-norm]])', found: 'Use went **down**' } },
        { id: 'low', label: 'Light user, comparison only', values: { who: 'Uses less than similar neighbours', says: 'Your use, beside your neighbours’ average', hears: 'Others use more than you, so more is normal', found: 'Some households **increased** their use: the norm backfired' } },
        { id: 'lowplus', label: 'Light user, comparison plus approval', values: { who: 'Uses less than similar neighbours', says: 'The same comparison, plus a sign of approval for using less', hears: 'Others use more, but using less is approved of', found: 'Per the report, pairing with approval is what avoids the backfire' } },
      ],
      observe: 'The same message pushed different households in **opposite directions**. Telling people what others *do* can pull them towards the average from either side. Adding what others *approve* changed the signal.',
      note: 'Larch Row is illustrative; the pattern is from a real household energy field study. The exact wording of the letters here is made up.',
    },
    lines: {
      type: 'sorter',
      prompt: 'The residents’ association wants money for new street lights. Sort each way of asking.',
      buckets: [
        { id: 'influence', label: 'Influence: open, room to say no' },
        { id: 'coercion', label: 'Coercion: refusal made costly' },
        { id: 'manipulation', label: 'Manipulation: deceives or hides pressure' },
      ],
      items: [
        { id: 'fake', text: 'A collector says “everyone else on the street has already paid” when only three houses have.', bucket: 'manipulation', why: 'False social proof. Deception that bypasses informed choice is manipulative.' },
        { id: 'leaflet', text: 'A leaflet explains the cost, shows the lighting plan, and says giving is optional.', bucket: 'influence', why: 'Transparent reasons and a real option to decline. That’s influence, even if it changes people’s minds.' },
        { id: 'landlord', text: 'A note says anyone who doesn’t pay will be reported to their landlord as a troublemaker.', bucket: 'coercion', why: 'A threat makes refusal costly. That crosses from influence into coercion.' },
        { id: 'deadline', text: 'A form claims the offer “expires tonight” although there is no deadline at all.', bucket: 'manipulation', why: 'Invented urgency is concealed pressure. It works by stopping people from thinking it through.' },
        { id: 'talk', text: 'A neighbour tells Lena she gave because she walks home late and feels safer with lights.', bucket: 'influence', why: 'An honest reason from someone relevant, with no penalty for saying no. That’s ordinary influence.' },
      ],
      observe: 'Changing someone’s mind isn’t the line. The line is **how**: openly with real alternatives (influence), by making refusal costly (coercion), or by deceiving or hiding the pressure (manipulation).',
      note: 'Illustrative requests. The three-way distinction comes from the lesson’s source material.',
    },
  },
  glossary: {
    'social-proof': { term: 'Social proof', def: 'Treating other people’s choices as evidence about what is correct, especially when you are unsure. Psychologists class it as informational influence: change that comes from exposure to information and comparison with others.', source: { label: 'APA Dictionary of Psychology, informational influence', url: 'https://dictionary.apa.org/informational-influence' } },
    'descriptive-norm': { term: 'Descriptive norm', def: 'A norm about what is typical: what most people actually do in a situation. It contrasts with an injunctive norm, which is about what people consider proper.', source: { label: 'APA Dictionary of Psychology, social norm', url: 'https://dictionary.apa.org/social-norm' } },
    'injunctive-norm': { term: 'Injunctive norm', def: 'A norm about what people approve or disapprove of. In the energy study, adding an injunctive message (approval for using less) eliminated the backfire among light users.', source: { label: 'Schultz et al. (2007), energy-norm field study', url: 'https://doi.org/10.1111/j.1467-9280.2007.01917.x' } },
    salient: { term: 'Salient', def: 'Distinctive or prominent, so it is easily noticed. A salient group is the one at the front of someone’s mind at that moment.', source: { label: 'APA Dictionary of Psychology, salient', url: 'https://dictionary.apa.org/salient' } },
    'asch-experiments': { term: 'Asch’s experiments', def: 'Solomon Asch’s conformity studies, in which a participant judges line lengths alongside confederates who deliberately give wrong answers on certain trials. Publicly agreeing with them measures conformity.', source: { label: 'APA Dictionary of Psychology, Asch situation', url: 'https://dictionary.apa.org/asch-situation' } },
    'meta-analysis': { term: 'Meta-analysis', def: 'A statistical method that combines the results of many studies of the same effect into a single overall estimate, or a distribution of estimates.', source: { label: 'APA Dictionary of Psychology, meta-analysis', url: 'https://dictionary.apa.org/meta-analysis' } },
    collectivism: { term: 'Collectivism', def: 'An outlook that emphasises the unity of the group, such as family or community, over each person’s individuality. Researchers often contrast more collectivist societies with more individualist ones.', source: { label: 'APA Dictionary of Psychology, collectivism', url: 'https://dictionary.apa.org/collectivism' } },
  },
  concepts: [
    {
      id: 'in-two-motives',
      title: 'Two reasons we follow others',
      takeaway: 'Informational influence treats others as evidence about what’s true. Normative influence is about fitting in. Real situations mix both, and one choice may not reveal which.',
      hook: 'Lena’s first Monday. Which day is bin collection? She has no idea, but at dusk every house on Larch Row has its bins out. She wheels hers out too.',
      predict: {
        prompt: 'Quick guess (no score): why did Lena copy her neighbours?',
        options: ['To avoid looking odd', 'Because their bins were a clue about the right day', 'Pure habit'],
        reveal: 'Mostly the second. Lena was uncertain, and twenty bins on the pavement were **evidence** about collection day. Using others as clues is informational influence. Wanting to avoid looking odd is a different motive, coming next.',
      },
      explain: [
        '**Informational influence** asks: what do others know that I don’t? In an ambiguous situation, other people’s choices can be evidence. Using others’ behaviour as a cue is called **[[social proof|social-proof]]**, and it’s more informative when they seem relevant or informed.',
        '**Normative influence** asks: what will help me fit in or avoid disapproval? It can change public behaviour without changing private belief.',
        'Real situations mix both. An observed choice alone may not reveal which motive mattered.',
      ],
      analogy: 'Informational influence is checking which queue locals join at a station. Normative influence is clapping at a concert you didn’t enjoy so you don’t stand out.',
      sources: [{ label: 'Cialdini & Goldstein (2004), review of social influence', url: 'https://doi.org/10.1146/annurev.psych.55.090902.142015' }],
      example: {
        title: 'Same street, two motives',
        steps: [
          { text: 'Monday: Lena puts her bin out because everyone else has. She’s using them as **information** about collection day.' },
          { text: 'Saturday: her neighbour Mrs Okafor says, “We all keep our front lawns short here.” Lena likes her wild patch of daisies.' },
          { text: 'She mows it anyway. Her private view hasn’t changed; she wants to avoid disapproval. That’s **normative** influence.' },
          { text: 'From across the road, both acts look the same: Lena did what others did. Only her reasons differ, which is why behaviour alone can’t always tell you the motive.' },
        ],
      },
      check: {
        prompt: 'Lena mows her daisies after Mrs Okafor’s comment, though she still thinks they looked lovely. Which kind of influence is this mainly?',
        options: [
          { text: 'Normative: she changed her behaviour to fit in, not her belief.', correct: true, feedback: 'Right. Normative influence can change public behaviour while private belief stays put, exactly as here.' },
          { text: 'Informational: Mrs Okafor’s comment taught her that short lawns really are better for gardens.', misconception: 'All following is informational', feedback: 'If Lena now believed short lawns were better, that would be informational. But she still prefers the daisies. She changed her behaviour to fit in.' },
          { text: 'Neither: she wasn’t influenced, because she still likes the daisies.', misconception: 'Influence requires a change of belief', feedback: 'Influence covers what we do as well as what we believe. Her behaviour changed because of a social pressure, and that counts.' },
          { text: 'Obedience: Mrs Okafor is in charge of the street.', misconception: 'Any social pressure is obedience', feedback: 'Mrs Okafor holds no authority over Lena. Obedience is responding to an authority’s direction; this is a pull to fit in with a group norm.' },
        ],
      },
      retry: {
        prompt: 'At a new café, Lena doesn’t recognise anything on the menu. Several customers order the soup, so she guesses it’s good. What’s operating?',
        options: [
          { text: 'Mainly informational: others’ choices are evidence while she’s unsure.', correct: true, feedback: 'Yes. In an ambiguous situation, what others choose can be a clue. That’s social proof working as information.' },
          { text: 'Normative influence: she wants the strangers to approve of her.', misconception: 'All following is about fitting in', feedback: 'Nothing suggests she cares what those customers think of her. She’s uncertain, and their orders are information.' },
          { text: 'Obedience: the customers are telling her what to order.', misconception: 'Any influence is obedience', feedback: 'Nobody gave a directive. She’s reading other people’s behaviour as a clue, which is informational influence.' },
          { text: 'No influence at all, since nobody spoke to her.', misconception: 'Influence needs words', feedback: 'Influence includes what we notice others doing. Watching their orders shaped her guess without a word being said.' },
        ],
      },
      trails: [
        {
          id: 'in-two-motives-origin',
          q: 'Where do the terms informational and normative influence come from?',
          a: 'They were contrasted in a 1955 study by Morton Deutsch and Harold Gerard of how other people affect individual judgement. **Informational** influence changes what you think is correct. **Normative** influence works through pressure to fit a group’s norms: people who keep breaking them tend to face ridicule or rejection, while those who conform are rewarded.',
          sources: [{ label: 'Deutsch & Gerard (1955), normative and informational social influences', url: 'https://doi.org/10.1037/h0046408' }, { label: 'APA Dictionary of Psychology, normative influence', url: 'https://dictionary.apa.org/normative-influence' }],
        },
        {
          id: 'in-two-motives-cascade',
          q: 'Can social proof lead a whole crowd astray?',
          a: 'Yes. Economists call it an **informational cascade**: once enough people ahead of you have chosen something, it can be sensible to follow them whatever your own information says. Bikhchandani, Hirshleifer and Welch argued cascades explain local conformity, and why mass behaviour can be fragile.',
          sources: [{ label: 'Bikhchandani, Hirshleifer & Welch (1992), informational cascades', url: 'https://econpapers.repec.org/RePEc:ucp:jpolec:v:100:y:1992:i:5:p:992-1026' }],
        },
      ],
    },
    {
      id: 'in-three-pulls',
      title: 'Group, request, or authority?',
      takeaway: 'Conformity aligns with a group, compliance agrees to a request, obedience follows an authority. Authority can signal expertise, but status isn’t proof.',
      hook: 'Week two brings three pulls in one afternoon. Every house has white curtains, so Lena wonders about hers. A neighbour asks her to sign a petition. And a parking warden tells her to move her car.',
      explain: [
        'Psychologists separate three kinds of yielding. **Conformity** means aligning with a group. **Compliance** means agreeing to a request, whether or not your private view changes. **Obedience** means responding to an authority’s direction. They overlap but aren’t interchangeable.',
        '**Authority** works partly as a signal of expertise or a legitimate role. Following a trained clinician may be sensible. But status is not proof, and it can pressure people into compliance.',
      ],
      visual: { panel: 0, caption: 'Three sources of pull: an expert’s evidence, a moving crowd, and an official holding out a document.' },
      sources: [{ label: 'Cialdini & Goldstein (2004)', url: 'https://doi.org/10.1146/annurev.psych.55.090902.142015' }],
      example: {
        title: 'Naming each pull',
        steps: [
          { text: '**Curtains:** nobody asked. Swapping hers would be aligning with the group: conformity.' },
          { text: '**Petition:** a direct request from a neighbour with no authority. Signing is compliance, even if she still has doubts.' },
          { text: '**Warden:** a directive from an official role. Moving the car is obedience.' },
          { text: 'Now the cue question: is the warden’s role a good reason? Here, yes: she knows the loading rules. A uniform alone, without relevant knowledge or legitimacy, wouldn’t be.' },
        ],
      },
      activity: { id: 'kinds' },
      check: {
        prompt: 'Nobody tells Lena to, but she joins the queue the whole street forms for the summer fair raffle. Which term fits best?',
        options: [
          { text: 'Conformity: she’s matching the group, with no request or command.', correct: true, feedback: 'Right. No one asked and no one ordered. Matching the group’s behaviour is conformity.' },
          { text: 'Obedience: the queue is a kind of order she has to follow.', misconception: 'Conformity = obedience', feedback: 'Obedience needs an authority giving a direction. A queue is a group pattern, so this is conformity.' },
          { text: 'Compliance: joining a queue means agreeing to a request.', misconception: 'Every yielding is compliance', feedback: 'Compliance is saying yes to a request. Nobody asked Lena anything; she followed the group’s lead.' },
          { text: 'None, because she might have queued anyway.', misconception: 'Influence must be proven to count', feedback: 'She might have, and one act can’t always reveal motives. But the best description of matching a group’s behaviour is conformity.' },
        ],
      },
      retry: {
        prompt: 'A man in a smart suit tells Lena her boiler is unsafe and she must book his firm today. What’s the soundest reaction?',
        options: [
          { text: 'Ask about his actual expertise and role; looking official isn’t proof.', correct: true, feedback: 'Yes. Authority can be a useful cue when it reflects real expertise or a legitimate role, but status alone is not proof and can pressure compliance.' },
          { text: 'Book him today, because people who look this authoritative are usually right about such things.', misconception: 'Status = proof', feedback: 'That’s exactly how authority cues can pressure compliance. A suit signals status, not relevant knowledge or a legitimate role.' },
          { text: 'Ignore all experts, since following authority is always a mistake.', misconception: 'Authority is never informative', feedback: 'Following a trained clinician, or a real gas engineer, can be sensible. The skill is checking whether the authority is relevant.' },
          { text: 'Do what most neighbours did when he called.', misconception: 'Social proof always settles it', feedback: 'Neighbours’ choices are only good evidence if they were informed. If they didn’t check his credentials either, copying them adds nothing.' },
        ],
      },
      trails: [
        {
          id: 'in-three-pulls-milgram',
          q: 'How far will people go when an authority gives the orders?',
          a: 'In Stanley Milgram’s 1960s studies, participants were told to give a learner increasingly painful electric shocks; the learner was an actor who received none. About **65%** obeyed all the way. A 2006 partial replication by Jerry Burger found obedience rates only slightly lower than Milgram’s.',
          sources: [{ label: 'APA Dictionary of Psychology, behavioral study of obedience', url: 'https://dictionary.apa.org/behavioral-study-of-obedience' }, { label: 'Burger (2009), Replicating Milgram', url: 'https://doi.org/10.1037/a0010932' }],
        },
        {
          id: 'in-three-pulls-techniques',
          q: 'Are there tricks that make people more likely to agree to a request?',
          a: 'Several are well studied. In the **foot-in-the-door** technique, agreeing to a small request first makes people more likely to agree to a bigger one. In the **door-in-the-face** technique, refusing an extreme first request makes people more likely to accept a moderate one.',
          sources: [{ label: 'APA Dictionary of Psychology, foot-in-the-door technique', url: 'https://dictionary.apa.org/foot-in-the-door-technique' }, { label: 'APA Dictionary of Psychology, door-in-the-face technique', url: 'https://dictionary.apa.org/door-in-the-face-technique' }],
        },
      ],
    },
    {
      id: 'in-not-a-lever',
      title: 'Influence is real, but not a universal lever',
      takeaway: 'Group pressure can shift judgement, but not universally. Norms can even backfire. Which group, what it approves and whether dissent is visible all matter.',
      hook: 'A letter arrives at every house: “Your energy use compared with your neighbours.” Lena, who uses less than average, reads that most households use more. Will the letter make her use less?',
      explain: [
        'Norms can **describe** what people do or **[[prescribe|injunctive-norm]]** what people approve. The comparison letter was purely descriptive, so for light users “typical” meant using more. Adding approval changed the signal.',
        'So “people follow the crowd” is too blunt. Which group is [[salient]], what people think it approves, how certain they feel, whether dissent is visible and whether they can act freely all matter.',
        'Classic lab evidence points the same way: group pressure is real, but far from universal.',
      ],
      sources: [
        { label: 'Bond & Smith (1996), Asch meta-analysis', url: 'https://doi.org/10.1037/0033-2909.119.1.111' },
        { label: 'Schultz et al. (2007), energy-norm field study', url: 'https://doi.org/10.1111/j.1467-9280.2007.01917.x' },
      ],
      example: {
        title: 'Lena reads about Asch’s lines',
        steps: [
          { text: 'In [[Asch’s experiments|asch-experiments]], a group unanimously gave an obviously wrong answer about which line matched, before the real participant answered.' },
          { text: 'A [[meta-analysis]] of 44 strict replications estimated about a **25% error rate** on those critical trials. Most answers stayed correct.' },
          { text: 'It does **not** mean a quarter of people always conform. Effects varied, and were generally larger in samples from more [[collectivist|collectivism]] societies, though the studies were culturally uneven.' },
          { text: 'So group context can affect judgement, as on Larch Row. It isn’t universal surrender, and it isn’t a fixed “conformity trait”.' },
        ],
      },
      activity: { id: 'letter', placement: 'before-explain' },
      check: {
        prompt: 'Why did some light users increase their energy use after the comparison-only letter?',
        options: [
          { text: 'It told them what others do, and “more” pulled them up.', correct: true, feedback: 'Right. A descriptive norm says what’s typical, and typical can pull people up as well as down. Adding approval for using less changed the message.' },
          { text: 'Letters like this never change behaviour; it was chance.', misconception: 'Norm messages have no effect', feedback: 'The heavy users cut their use, so the letter clearly did something. The point is it pushed different households in different directions.' },
          { text: 'People always do the opposite of what they’re told.', misconception: 'People always rebel against messages', feedback: 'The letter didn’t tell anyone to use more. It described what neighbours do, and some light users drifted towards that.' },
          { text: 'Social influence works the same on everyone, so all households should have cut back.', misconception: 'Influence is a universal lever', feedback: 'That’s the blunt view the study undercuts. The same message moved heavy and light users in opposite directions.' },
        ],
      },
      retry: {
        prompt: 'Someone says: “Asch proved a quarter of people are conformists.” What’s wrong with that?',
        options: [
          { text: '25% is an average error rate on critical trials, not a share of people.', correct: true, feedback: 'Exactly. It shows group context can affect judgement, not that some people carry a permanent conformity trait.' },
          { text: 'Nothing; that’s exactly what the meta-analysis of 44 strict replications concluded about people.', misconception: 'Error rate = share of conformists', feedback: 'The meta-analysis estimated how often errors happened on critical trials. That’s about responses in a situation, not a fixed group of people.' },
          { text: 'The real figure is far higher: nearly everyone conforms on nearly every trial.', misconception: 'Universal surrender', feedback: 'That overshoots the other way. On most critical trials, participants still gave the correct answer.' },
          { text: 'Asch actually showed groups have no real effect on how people judge lines.', misconception: 'Group pressure is a myth', feedback: 'The errors are real: people sometimes gave obviously wrong answers after a unanimous group. The effect is genuine, just not universal.' },
        ],
      },
      trails: [
        {
          id: 'in-not-a-lever-asch-most',
          q: 'Did most people in Asch’s studies give in to the group?',
          a: 'Not consistently. Asch found that **76%** of participants went along with the wrong majority at least once, while about a quarter never did. Jetten and Hornsey point out that textbooks often present the studies as proof of blind conformity, yet Asch found more evidence of non-conformity than conformity.',
          sources: [{ label: 'Jetten & Hornsey (2014), The line between conformity and resistance', url: 'https://www.bps.org.uk/psychologist/line-between-conformity-and-resistance' }],
        },
        {
          id: 'in-not-a-lever-opower',
          q: 'Do neighbour-comparison energy letters work at scale?',
          a: 'Allcott studied Opower’s home energy reports in randomised trials involving about 600,000 US households. On average they cut use by **2%**, similar to a short-run electricity price rise of 11 to 20%. Heavy users cut most, and adding approval messages made little difference to light users, unlike in the earlier, smaller study.',
          sources: [{ label: 'Allcott (2011), Social norms and energy conservation', url: 'https://doi.org/10.1016/j.jpubeco.2011.03.003' }],
        },
      ],
    },
    {
      id: 'in-where-the-line-is',
      title: 'Influence, coercion, manipulation',
      takeaway: 'Influence leaves real room to say no. Coercion makes refusal costly. Manipulation deceives or hides pressure. Ask: useful clue or belonging cue, and can I disagree without penalty?',
      hook: 'The residents’ association is collecting for new street lights. Over a week, Lena gets asked in five different ways. Some feel fine. Some feel off. What’s the difference?',
      explain: [
        'Influence is not automatically coercion or manipulation. A clear recommendation with room to say no is **influence**. A threat that makes refusal costly is **coercion**. Deception or concealed pressure that bypasses informed choice is **manipulative**.',
        'The boundary depends partly on transparency, power, stakes and whether real alternatives remain. It does not depend merely on whether someone changed their mind.',
      ],
      visual: { panel: 2, caption: 'After all the pulls, the person still walks their own route. Influence shapes choices without removing agency.' },
      example: {
        title: 'Three questions for any pull',
        steps: [
          { text: '**Is this a useful clue or a belonging cue?** A neighbour who walks home late explaining why lights help is a clue. “Everyone’s paid” is a belonging cue, worth checking.' },
          { text: '**Whose behaviour or expertise is relevant?** Neighbours who use the dark stretch of road know something. A stranger’s confident tone doesn’t.' },
          { text: '**Can I disagree without penalty?** If saying no costs nothing, it’s influence. If it costs her, or she’s been misled, it isn’t.' },
          { text: 'The aim isn’t immunity to influence. It’s noticing it, so Lena keeps her own say.' },
        ],
      },
      activity: { id: 'lines' },
      check: {
        prompt: 'Lena changes her mind and donates after reading an honest leaflet that says giving is optional. Was she manipulated?',
        options: [
          { text: 'No. She was influenced openly, with a real option to say no.', correct: true, feedback: 'Right. Changing someone’s mind isn’t the test. Transparency and a genuine alternative make this ordinary influence.' },
          { text: 'Yes, because any message that changes your mind is manipulation.', misconception: 'Persuasion = manipulation', feedback: 'If that were true, every honest argument would be manipulative. The line depends on deception, concealed pressure and costly refusal, none of which happened.' },
          { text: 'Yes, because she was asked by a group with more members than her.', misconception: 'Groups always coerce', feedback: 'A group asking openly isn’t coercion. Coercion needs refusal to be made costly, and the leaflet made giving optional.' },
          { text: 'It’s coercion, since she felt some social pressure.', misconception: 'Any pressure = coercion', feedback: 'A mild pull to join in is normal social influence. Coercion is a threat that makes saying no costly.' },
        ],
      },
      retry: {
        prompt: 'A collector tells Lena “everyone on the street has already given” when only three houses have. What is this?',
        options: [
          { text: 'Manipulation: false social proof that deceives her.', correct: true, feedback: 'Yes. Social proof can be honest information; invented consensus is deception that undermines her choice.' },
          { text: 'Ordinary influence, because social proof is always fair game.', misconception: 'Social proof is always honest', feedback: 'Real social proof can be useful evidence. Faked consensus isn’t evidence at all; it’s deception, which makes it manipulative.' },
          { text: 'Coercion, because she’d be the odd one out.', misconception: 'Belonging pressure = coercion', feedback: 'No threat makes refusal costly here. The problem is the lie, so it’s manipulation rather than coercion.' },
          { text: 'Obedience, because the collector represents the association.', misconception: 'Any request from an organisation is obedience', feedback: 'He’s making a request, not giving a legitimate directive. What makes it wrong is the deception.' },
        ],
      },
      trails: [
        {
          id: 'in-where-the-line-is-dark-patterns',
          q: 'Is fake urgency online something regulators care about?',
          a: 'Yes. A 2022 US Federal Trade Commission report on **dark patterns**, design practices that can trick or manipulate people into buying or giving up privacy, highlights countdown timers that make shoppers believe an offer is time-limited when it isn’t. The FTC says such patterns can obscure, subvert or impair consumer choice.',
          sources: [{ label: 'US Federal Trade Commission (2022), report on dark patterns', url: 'https://www.ftc.gov/news-events/news/press-releases/2022/09/ftc-report-shows-rise-sophisticated-dark-patterns-designed-trick-trap-consumers' }],
        },
        {
          id: 'in-where-the-line-is-philosophy',
          q: 'Do philosophers agree on what makes something manipulation?',
          a: 'No. Manipulation is usually distinguished from both coercion and rational persuasion, but accounts differ: some say it bypasses reason, some that it works by trickery, others that it is pressure short of coercion. A significant minority think it can’t be given a general definition at all.',
          sources: [{ label: 'Stanford Encyclopedia of Philosophy, The Ethics of Manipulation', url: 'https://plato.stanford.edu/entries/ethics-manipulation/' }],
        },
      ],
    },
  ],
  transfer: {
    intro: 'A new situation, away from Larch Row. Omar starts a new job. On his first day the team chat is full of people praising a new project tool, and his manager says, “I’d recommend trying it, but use whatever works for you.”',
    check: {
      prompt: 'Omar tries the tool. Which description fits best?',
      options: [
        { text: 'Influence: colleagues’ experience plus a pull to fit in, with room to say no.', correct: true, feedback: 'Right. Colleagues’ praise is information and possibly a belonging cue; the manager’s open recommendation keeps the alternative real.' },
        { text: 'Coercion, because a manager was involved.', misconception: 'Any authority involvement is coercion', feedback: 'Coercion means refusal is made costly. “Use whatever works for you” leaves a real alternative open.' },
        { text: 'Manipulation, because his choice changed after seeing a flood of others’ messages praising it.', misconception: 'Persuasion = manipulation', feedback: 'Changing your mind isn’t the test. Nothing here is deceptive or hidden, so it isn’t manipulation.' },
        { text: 'Pure obedience, because anything a manager mentions on day one is effectively an order.', misconception: 'Any suggestion from a boss is obedience', feedback: 'The manager made a recommendation, not a directive, and the team chat added its own influence.' },
      ],
    },
    retry: {
      prompt: 'Later, a vendor emails Omar’s team: “95% of companies like yours already switched. Offer ends in one hour.” Neither claim can be checked. Which question helps most?',
      options: [
        { text: 'Is this real information I can check, or pressure to rush me?', correct: true, feedback: 'Yes. Unverifiable consensus plus invented urgency are signs of concealed pressure. Asking whether it’s a useful clue keeps the choice informed.' },
        { text: 'Do most people do this? If so, I should too.', misconception: 'Social proof always settles it', feedback: 'Social proof helps only when it’s real and from relevant, informed people. An unverifiable “95%” is no evidence.' },
        { text: 'Is the vendor a big, well-known company? Big companies can generally be trusted.', misconception: 'Status = proof', feedback: 'Size or status isn’t proof. What matters is whether the claims are transparent and checkable.' },
        { text: 'Can I resist all influence? That’s the goal.', misconception: 'The goal is immunity', feedback: 'The aim isn’t immunity, since colleagues’ advice can be genuinely useful. It’s noticing influence so you keep your own say.' },
      ],
    },
  },
  recap: 'Other people shape our choices as information and as belonging cues, through groups, requests and authorities; the effects are real but vary, norms can backfire, and the line to coercion or manipulation is costly refusal or deception, not mind-changing.',
};

// Lesson: history-of-propaganda. Schema: lesson-data.js. Registers into window.lessonData (initialised there).
window.lessonData['history-of-propaganda'] = {
  title: 'Propaganda, through one museum exhibit',
  minutes: 11,
  scenario: {
    name: 'Noor builds an exhibit',
    setup: 'Noor volunteers at a small town museum. She’s been handed a box of donated posters, leaflets and old radio scripts, plus a brief: build a room called “Messages that moved people”. Noor and the museum are made up. The historical cases she meets along the way are real.',
  },
  interactives: {
    labels: {
      type: 'sorter',
      prompt: 'Noor has to decide what goes in the propaganda room. Sort each item using the working definition: **organised, selective communication meant to shape beliefs or actions for a cause or power.**',
      buckets: [
        { id: 'info', label: 'Public information' },
        { id: 'persuasion', label: 'Persuasion, not propaganda' },
        { id: 'propaganda', label: 'Propaganda' },
      ],
      items: [
        { id: 'flu', text: 'A city health notice: where to get a flu shot, with its sources listed and the date it was last corrected.', bucket: 'info', why: 'It informs people about a service, with transparent sourcing and corrections. A government made it, but government authorship alone doesn’t make something propaganda.' },
        { id: 'letter', text: 'A resident’s letter to the newspaper arguing for a new bike lane, giving figures and answering the objections.', bucket: 'persuasion', why: 'It’s trying to change minds, openly and with reasons. A reasoned argument can persuade without being propaganda.' },
        { id: 'victories', text: 'A ministry coordinates press, radio and film to show only its army’s victories and never its losses.', bucket: 'propaganda', why: 'Organised, coordinated and selective, in the service of power. Each report might even be true; the omissions do the work.' },
        { id: 'scapegoat', text: 'A movement plasters one slogan on every wall, casting a minority group as a threat to “people like us”.', bucket: 'propaganda', why: 'Organised repetition, an appeal to identity and threat, and [[scapegoating]]: one of propaganda’s main ethical dangers.' },
        { id: 'seatbelt', text: 'A road-safety campaign urges drivers to wear seatbelts, cites crash data and publishes a fix when it gets a figure wrong.', bucket: 'info', why: 'It urges action, but accuracy, open sourcing and correction are what separate responsible public information from manipulation.' },
        { id: 'truefacts', text: 'A network of coordinated accounts pushes dozens of posts. Every fact is true, but each is picked to make one party’s rivals look bad.', bucket: 'propaganda', why: 'Falsehood isn’t required. Organised, deliberate selection for a cause is the core of the definition.' },
      ],
      predict: {
        prompt: 'Before you sort: can a message made entirely of true facts be propaganda?',
        options: ['Yes', 'No, propaganda means lies', 'Only if it’s from a government'],
      },
      observe: 'Lies weren’t the test, and neither was who made it. What put items in the propaganda column was **organisation, deliberate selection and a cause or power behind it**. Real cases can be blurrier than these six; the categories overlap.',
    },
    channels: {
      type: 'compare',
      prompt: 'Noor’s timeline needs three cases side by side. Look at each, then compare what changes and what stays the same.',
      facts: [
        { id: 'reach', label: 'Who receives it' },
        { id: 'speed', label: 'How it spreads' },
        { id: 'gate', label: 'Who controls the channel' },
        { id: 'reply', label: 'Can the audience answer back?' },
        { id: 'appeals', label: 'Typical appeals' },
      ],
      scenarios: [
        { id: 'square', label: 'Speech in a town square', values: { reach: 'Whoever is within earshot', speed: 'As fast as listeners retell it', gate: 'The speaker, and whoever allows the gathering', reply: 'Yes, face to face', appeals: 'Identity, threat, authority, belonging' } },
        { id: 'radio', label: '1930s state radio', values: { reach: 'A mass audience at once, all hearing the same message', speed: 'Simultaneous broadcast', gate: 'The state, which can censor what goes out', reply: 'Not on air', appeals: 'Identity, threat, authority, belonging' } },
        { id: 'feed', label: 'Tailored social-media post', values: { reach: 'Chosen segments, each possibly sent a different version', speed: 'Rapid resharing through networks', gate: 'Platforms, plus whoever organises the accounts pushing it', reply: 'Yes: replies, shares, reactions', appeals: 'Identity, threat, authority, belonging' } },
      ],
      predict: {
        prompt: 'Guess first: from a town square to a social feed, what changes most?',
        options: ['The appeals people use', 'The reach, speed and control of the channel', 'Nothing much at all'],
      },
      observe: 'Reach, speed, gatekeepers and feedback all **changed** with the medium. The bottom row didn’t: appeals to identity, threat and authority endure. New media change propaganda’s scale and audience, not its basic purpose.',
      note: 'A simplified comparison for teaching. Real cases vary within each medium.',
    },
  },
  glossary: {
    scapegoating: { term: 'Scapegoating', def: 'Blaming others: directing one’s anger, frustration and aggression onto other people and treating them as the source of one’s problems and misfortunes.', source: { label: 'APA Dictionary of Psychology: Scapegoating', url: 'https://dictionary.apa.org/scapegoating' } },
    'propaganda-fide': { term: 'Congregation “de propaganda fide”', def: 'The Sacred Congregation for propagating the faith, instituted by Pope Gregory XV in June 1622. It was the papal department charged with spreading Catholicism and running Church affairs in non-Catholic countries.', source: { label: 'Catholic Encyclopedia (1911): Sacred Congregation of Propaganda', url: 'https://www.newadvent.org/cathen/12456a.htm' } },
    'oxford-internet-institute': { term: 'Oxford Internet Institute', def: 'A multidisciplinary research and teaching department at the University of Oxford that studies the internet and its effects on society.', source: { label: 'Oxford Internet Institute', url: 'https://www.oii.ox.ac.uk/' } },
    ghetto: { term: 'Ghetto', def: 'Under the Nazis, an area of a city or town where Jews were forced to live, cut off from everyone else. Deliberately overcrowded and unsanitary, ghettos were a means of isolating, controlling and ultimately murdering Jews.', source: { label: 'USHMM Holocaust Encyclopedia: Ghettos', url: 'https://encyclopedia.ushmm.org/content/en/article/ghettos' } },
    theresienstadt: { term: 'Theresienstadt', def: 'A ghetto the Germans set up in November 1941 in the Czech town of Terezín, north of Prague. It was a transit ghetto for Czech Jews and an old-age ghetto for elderly German and Austrian Jews.', source: { label: 'USHMM Holocaust Encyclopedia: Theresienstadt', url: 'https://encyclopedia.ushmm.org/content/en/article/theresienstadt' } },
    'red-cross': { term: 'Red Cross', def: 'A worldwide humanitarian movement made up of the International Committee of the Red Cross (founded 1863) and national Red Cross and Red Crescent societies. The ICRC presses authorities for access to people held in detention.', source: { label: 'ICRC: Who we are', url: 'https://www.icrc.org/en/who-we-are' } },
    deportation: { term: 'Deportation', def: 'In the Holocaust, the forced transport of victims by train or truck, mainly to five killing centres in occupied Poland. Most people deported there were murdered on arrival.', source: { label: 'USHMM Holocaust Encyclopedia: Deportations', url: 'https://encyclopedia.ushmm.org/content/en/article/deportations' } },
  },
  concepts: [
    {
      id: 'hp-define',
      title: 'What makes something propaganda',
      takeaway: 'Propaganda is organised, selective communication meant to shape beliefs or actions for a cause or power. It needn’t be false, and not all persuasion is propaganda.',
      hook: 'Noor’s first job: decide what belongs in the room. On top of the box sits a flu-shot notice from the city council. “Government message, so it’s propaganda,” says another volunteer. Noor isn’t so sure.',
      explain: [
        '**Propaganda** is organised, selective communication intended to shape beliefs or actions for a cause or power. It can use facts, half-truths, omissions or lies. **Falsehood isn’t required**: deliberate selection is the core.',
        '**Persuasion** is any attempt to change minds, and a reasoned argument can persuade without being propaganda. **Public information** may urge action, but accuracy, transparent sourcing and correction mark it as responsible. A government author alone doesn’t make it propaganda.',
        'These categories overlap, and advertising shares some of the same tools. The boundaries are genuinely debated.',
      ],
      analogy: 'Think of a photo album curated to sell a story. Every photo is real, but someone chose which ones made the cut, and which never did.',
      sources: [{ label: 'Encyclopaedia Britannica: Propaganda', url: 'https://www.britannica.com/topic/propaganda' }],
      example: {
        title: 'Run the flu notice through the definition',
        steps: [
          { text: '**Organised?** Yes. A council produced it.' },
          { text: '**Selective, for a cause or power?** It points people to a service. It lists its sources and shows when it was last corrected, so there’s no sign it hides inconvenient facts.' },
          { text: '**Verdict:** public information. It urges an action, but openly and checkably. A government author alone doesn’t change that.' },
          { text: 'Contrast a ministry that only ever reports its army’s victories. Each report might be true, but the coordinated selection, in the service of power, makes it propaganda.' },
        ],
      },
      trails: [
        {
          id: 'hp-define-democracies',
          q: 'Did democracies run propaganda too, or only dictatorships?',
          a: 'Democracies did too. On 13 April 1917, during the First World War, President Woodrow Wilson’s Executive Order 2594 created the US **Committee on Public Information**, headed by George Creel. It began with work at home and later distributed material in allied, enemy and neutral countries. By the lesson’s test, what counts is organised selection for a cause, not the type of government.',
          sources: [{ label: 'US Office of the Historian, FRUS 1917–1972: Public Diplomacy, World War I, Editorial Note', url: 'https://history.state.gov/historicaldocuments/frus1917-72PubDip/d1' }],
        },
        {
          id: 'hp-define-threats',
          q: 'How did Nazi propaganda cast the people it targeted as threats?',
          a: 'The USHMM’s *State of Deception* exhibition says the Nazi Party demonised enemies, presenting them as threats to German society or western civilisation. A 1928 election poster attacked “international high finance”, a phrase that stood for supposed Jewish economic control, while playing on voters’ anger and frustration. Threat plus grievance, aimed at a group, is scapegoating at work.',
          sources: [{ label: 'USHMM: State of Deception', url: 'https://www.ushmm.org/information/exhibitions/online-exhibitions/propaganda' }],
        },
      ],
      activity: { id: 'labels' },
      check: {
        prompt: 'Another volunteer says the coordinated posts can’t be propaganda, because every fact in them is true. What’s wrong with that?',
        options: [
          { text: 'True facts can still be propaganda: what counts is organised, deliberate selection for a cause.', correct: true, feedback: 'Right. Propaganda may use facts, half-truths, omissions or lies. Choosing which true facts to show, and coordinating them, can be enough.' },
          { text: 'Nothing. Propaganda is defined by false statements, so a post made only of true facts can’t count.', misconception: 'Propaganda = lies', feedback: 'It’s the most common assumption, because lies are its most famous tool. But the definition centres on organised selection. Omission can mislead as well as a lie.' },
          { text: 'It only counts as propaganda if a government department is behind it, not a network of accounts.', misconception: 'Only governments make propaganda', feedback: 'Movements, parties and organised networks can make propaganda too. And the flu notice showed that government authorship alone doesn’t settle it either.' },
          { text: 'Every persuasive post is propaganda, so asking whether these count doesn’t matter.', misconception: 'All persuasion is propaganda', feedback: 'That stretches the word until it means nothing. A resident’s open, reasoned letter persuades without being propaganda. The label needs organisation, selection and purpose.' },
        ],
      },
      retry: {
        prompt: 'The seatbelt campaign urges drivers to act and is run by a government agency. Why did it go under public information?',
        options: [
          { text: 'It’s accurate, cites its data and corrects mistakes. Urging action openly and checkably isn’t propaganda.', correct: true, feedback: 'Exactly. Accuracy, transparent sourcing and correction are what distinguish responsible public information from manipulation.' },
          { text: 'Because it doesn’t try to change anyone’s behaviour.', misconception: 'Public information never urges action', feedback: 'It clearly does: it wants you to buckle up. Public information can urge action. What matters is how openly and accurately it does so.' },
          { text: 'Because road safety is obviously a good cause, and propaganda only ever serves bad causes.', misconception: 'Good cause = not propaganda', feedback: 'Whether a cause seems good isn’t the test. A cause you like can be served by organised, selective messaging too.' },
          { text: 'Because anything a government publishes is public information.', misconception: 'Government authorship settles it', feedback: 'Authorship doesn’t settle it either way. A ministry coordinating only its victories was propaganda. Look at accuracy, sourcing and selection.' },
        ],
      },
    },
    {
      id: 'hp-media',
      title: 'New media change the reach, not the purpose',
      takeaway: 'No single invention created propaganda. Print, radio, film and networked media changed its scale, speed and audience, while appeals to identity, threat and authority endured.',
      hook: 'Noor lays out the timeline. Her colleague wants a big banner: “Radio invented propaganda.” Noor notices the word itself is centuries older than radio.',
      predict: {
        prompt: 'Quick guess (no score): roughly how old is the word “propaganda”?',
        options: ['About 100 years, from 20th-century radio', 'About 400 years', 'About 20 years, from social media'],
        reveal: 'About 400. The term traces to a [[Catholic Church body|propaganda-fide]] founded in 1622 to propagate the faith, and political messaging is far older than that. Radio changed propaganda; it didn’t invent it.',
      },
      explain: [
        'No single invention created propaganda. **New media changed its scale, speed and audience.** Print allowed wider circulation. By the 20th century, newspapers, posters, film and radio let states and movements coordinate messages for mass audiences.',
        'After taking power in 1933, the Nazi regime set up a ministry to shape opinion through press, radio, film, education and the arts.',
        'Networked media keep the old appeals to identity, threat and authority, but add **segmentation** (different versions for different groups) and rapid recirculation.',
      ],
      visual: { panel: 0, caption: 'One message, many media: technology changes speed, distribution and feedback.' },
      sources: [
        { label: 'Encyclopaedia Britannica: Propaganda', url: 'https://www.britannica.com/topic/propaganda' },
        { label: 'USHMM Holocaust Encyclopedia: Nazi Propaganda', url: 'https://encyclopedia.ushmm.org/content/en/article/nazi-propaganda' },
      ],
      example: {
        title: 'Read one modern finding carefully',
        steps: [
          { text: 'An [[Oxford Internet Institute|oxford-internet-institute]] inventory found **organised social-media manipulation in 70 countries** in 2019.' },
          { text: 'What it measures: that organised campaigns were operating on platforms in those countries.' },
          { text: 'What it does **not** measure: how many people were persuaded, or how much of all online communication is propaganda.' },
          { text: 'So it fits the pattern: a new channel, with familiar appeals and organised effort behind it. Whether it worked is a separate question.' },
        ],
      },
      trails: [
        {
          id: 'hp-media-word',
          q: 'Who founded the Church body that gave us the word “propaganda”?',
          a: 'Pope Gregory XV. In January 1622 he gathered thirteen cardinals and two prelates to plan a permanent congregation for spreading Catholicism, and that June the bull *Inscrutabili Divinae* formally instituted the Sacred Congregation “de propaganda fide”. It went on to run the Church’s affairs in non-Catholic countries for centuries.',
          sources: [{ label: 'Catholic Encyclopedia (1911): Sacred Congregation of Propaganda', url: 'https://www.newadvent.org/cathen/12456a.htm' }],
        },
        {
          id: 'hp-media-goebbels',
          q: 'Who ran the Nazi propaganda ministry, and what did it control?',
          a: 'After the Nazis seized power in 1933, Hitler set up a **Reich Ministry of Public Enlightenment and Propaganda**, headed by Joseph Goebbels. Its aim was to get the Nazi message across through art, music, theatre, films, books, radio, educational materials and the press. Before anti-Jewish laws and measures, its campaigns helped create an atmosphere tolerant of violence against Jews.',
          sources: [{ label: 'USHMM Holocaust Encyclopedia: Nazi Propaganda', url: 'https://encyclopedia.ushmm.org/content/en/article/nazi-propaganda' }],
        },
        {
          id: 'hp-media-oii-more',
          q: 'What else did the 2019 Oxford inventory find?',
          a: 'Reported cases had grown: 70 countries in 2019, up from 48 in 2018 and 28 in 2017. Facebook was the main platform, with organised campaigns found on it in 56 countries. In 26 countries, many of them authoritarian, these campaigns served information control: suppressing rights, discrediting opponents and drowning out dissent.',
          sources: [{ label: 'Bradshaw & Howard (2019), The Global Disinformation Order', url: 'https://demtech.oii.ox.ac.uk/research/posts/the-global-disinformation-order-2019-global-inventory-of-organised-social-media-manipulation/' }],
        },
      ],
      activity: { id: 'channels' },
      check: {
        prompt: 'Which caption should go over Noor’s timeline?',
        options: [
          { text: 'Each new medium changed how far and fast messages travelled, while the basic appeals stayed familiar.', correct: true, feedback: 'Yes. Media change scale, speed, audience and feedback. Symbols, stories, repetition and belonging endured.' },
          { text: 'Radio invented propaganda in the 20th century.', misconception: 'One invention created propaganda', feedback: 'Radio vastly expanded reach, but the word dates to 1622 and political messaging is older still. No single invention created it.' },
          { text: 'Each new medium created a completely new kind of propaganda, with new purposes of its own.', misconception: 'New media change the purpose', feedback: 'The channels changed a lot, as the comparison showed. But the appeals in the bottom row stayed the same: strategic persuasion remained the goal.' },
          { text: 'Social media is just 1930s state radio all over again, so the old lessons transfer directly.', misconception: 'Eras are equivalent', feedback: 'Surface resemblance hides big differences: who controls the channel, whether messages are tailored, whether audiences reply. Compare institutions and structure, not just appearance.' },
        ],
      },
      retry: {
        prompt: 'What does the finding of organised social-media manipulation in 70 countries in 2019 actually show?',
        options: [
          { text: 'Organised campaigns were running in those countries, not how many people they persuaded.', correct: true, feedback: 'Right. It’s an inventory of organised effort, not a measure of persuasion or of how much communication is propaganda.' },
          { text: 'People in 70 countries were successfully manipulated by those organised campaigns in 2019.', misconception: 'Campaigns = successful persuasion', feedback: 'Tempting, because the number sounds alarming. But finding a campaign isn’t the same as showing that it changed minds. That needs separate evidence.' },
          { text: 'Most of what people read online in those countries is propaganda.', misconception: 'Inventory = share of all content', feedback: 'The study counted countries with organised campaigns. It says nothing about what share of all online communication those campaigns make up.' },
          { text: 'Propaganda is a modern invention that arrived with the internet.', misconception: 'Propaganda is new', feedback: 'The study is about one modern channel. Propaganda is centuries older, and the term dates to 1622.' },
        ],
      },
    },
    {
      id: 'hp-audience',
      title: 'Reach isn’t the same as belief',
      takeaway: 'Exposure doesn’t prove acceptance. Audiences interpret messages through their own beliefs and circumstances, and effects are hard to separate from coercion and institutions.',
      hook: 'Noor drafts a label for a 1930s Nazi poster: “This poster brainwashed a nation.” The curator circles it in red. “How would we know that?”',
      predict: {
        prompt: 'Quick guess (no score): if a message reached nearly everyone in a country, does that show they believed it?',
        options: ['Yes, reaching them is the hard part', 'No, reach and belief are different things', 'Only if it was repeated often'],
        reveal: 'Reach and belief are different. Historians of Nazi propaganda stress that messages were aimed at different audiences, and that the public was not a uniform, “brainwashed” mass.',
      },
      explain: [
        'A message draws meaning from what its audience already believes, who they trust and what’s happening around them. The same message can land differently with different groups, and **exposure doesn’t establish acceptance.**',
        'There are plausible mechanisms. Trusted leaders and peers shape beliefs about what others think, group identity can make a message feel like common sense, and repetition can favour one version of the past. But these are **possible mechanisms, not proof** of an effect.',
        'Effects are also hard to separate from coercion, prior beliefs and institutions.',
      ],
      visual: { panel: 1, caption: 'Audiences interpret: exposure does not guarantee acceptance.' },
      sources: [
        { label: 'USHMM: State of Deception', url: 'https://www.ushmm.org/information/exhibitions/online-exhibitions/propaganda' },
        { label: 'Gavrilets & Richerson (2022), Authority matters', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10426013/' },
      ],
      example: {
        title: 'Rewrite the label, one claim at a time',
        steps: [
          { text: '“Brainwashed” claims everyone accepted the message completely. The evidence says audiences weren’t uniform, and the regime aimed messages at different groups.' },
          { text: '“This poster” claims one object caused it. But the poster sat inside a ministry, censorship, coercion and people’s existing beliefs. Its separate effect is hard to isolate.' },
          { text: 'What Noor *can* say: who made it, for whom, and how it was distributed. Those are documented.' },
          { text: 'Her new label: “Made to help normalise persecution. How individual viewers responded varied, and is hard to measure.”' },
        ],
      },
      trails: [
        {
          id: 'hp-audience-radio',
          q: 'Is there hard evidence that Nazi radio changed what people did?',
          a: 'One study suggests so, with a twist. Adena and colleagues (2015) found that, under the dictatorship, radio propaganda helped the Nazis recruit party members and incited anti-Jewish acts and denunciations. But it worked best where antisemitism was historically high, and had a **negative** effect where it was historically low: prior beliefs shaped the response.',
          sources: [{ label: 'Adena et al. (2015), Radio and the Rise of the Nazis in Prewar Germany', url: 'https://academic.oup.com/qje/article/130/4/1885/1916445' }],
        },
        {
          id: 'hp-audience-schooling',
          q: 'Did Nazi indoctrination leave lasting attitudes in people who grew up under it?',
          a: 'Survey data from 1996 and 2006 suggest it did. Voigtländer and Voth (2015) found that Germans born in the 1920s and 1930s held much more negative views of Jews than those born before or after. The effect was strongest where indoctrination could tap existing prejudice: in districts that had backed antisemitic parties before 1914.',
          sources: [{ label: 'Voigtländer & Voth (2015), Nazi indoctrination and anti-Semitic beliefs in Germany', url: 'https://doi.org/10.1073/pnas.1414822112' }],
        },
        {
          id: 'hp-audience-model',
          q: 'What does the “Authority matters” model actually show?',
          a: 'It’s a mathematical framework, not an experiment. Gavrilets and Richerson (2022) combine material costs, beliefs and social influence, including from authorities, to model how actions and attitudes change together, and they characterise how far a person’s actions can diverge from their attitudes. They argue these effects must be **studied empirically**, not assumed.',
          sources: [{ label: 'Gavrilets & Richerson (2022), Authority matters', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10426013/' }],
        },
      ],
      check: {
        prompt: 'Which label is best supported by the evidence?',
        options: [
          { text: 'Made by the regime for mass viewing; how people responded varied and is hard to isolate.', correct: true, feedback: 'Yes. It states what’s documented (who made it, for whom) without claiming an effect the evidence can’t isolate.' },
          { text: 'This poster brainwashed a whole nation into obedience, exactly as its makers designed it to.', misconception: 'Audiences are passive and uniform', feedback: 'It treats a whole public as one gullible mass, which historians reject. It also credits one object with an effect tangled up in coercion and institutions.' },
          { text: 'Seen by millions of people, so it clearly changed millions of minds.', misconception: 'Reach = acceptance', feedback: 'Reach is the easy number to quote, which makes this tempting. But being exposed to a message is not the same as accepting it or acting on it.' },
          { text: 'Propaganda never really works on people, so this poster made no real difference.', misconception: 'Propaganda is always ineffective', feedback: 'That over-corrects. Propaganda helped normalise persecution and conceal crimes. The point is that effects vary and are hard to measure, not that they’re zero.' },
        ],
      },
      retry: {
        prompt: 'In Noor’s town, a slogan starts to feel like “just common sense” to many residents. Which explanation fits the research best?',
        options: [
          { text: 'Peers, trusted leaders and group identity can shape it: a plausible mechanism that still needs evidence.', correct: true, feedback: 'Right. Authority, peer influence and identity are possible mechanisms, and researchers call for measuring them rather than assuming them.' },
          { text: 'Repetition always makes people believe a message, so hearing it everywhere is what did it.', misconception: 'Repetition guarantees belief', feedback: 'Repetition can favour one version of events, but “always” goes far beyond the evidence. Plenty of repeated messages get rejected.' },
          { text: 'Residents must be unusually gullible compared with people in other towns.', misconception: 'Believers are just gullible', feedback: 'Historians avoid treating audiences as gullible. Social influence works on everyone, through who we trust and what we think others believe.' },
          { text: 'It can’t really be explained, since everyone’s attitudes are their own purely personal choices.', misconception: 'Beliefs form in isolation', feedback: 'Beliefs are shaped socially too: by trusted leaders, peers and group identity. Those are researchable mechanisms, not mysteries.' },
        ],
      },
    },
    {
      id: 'hp-sources',
      title: 'Reading a source made to deceive',
      takeaway: 'A propaganda source is evidence of what its makers wanted seen. Ask who made it, for whom, through what channel, under what constraints, and what it leaves out.',
      hook: 'The last case for the room is the hardest. A museum loan offers fragments of a 1944 film showing a Nazi [[ghetto]] at [[Theresienstadt|theresienstadt]]: gardens, performances, people who look at ease.',
      explain: [
        'In 1944, Nazi authorities staged a “beautified” view of the Theresienstadt ghetto for a [[Red Cross|red-cross]] visit, **after [[deporting|deportation]] prisoners**. Fragments of the propaganda film made there show this curated setting.',
        'So the film is evidence of **what its makers wanted viewers to see**, not a record of daily life. Its intended audience, coerced production and omissions all matter.',
        'One more caution: calling an opponent’s message “propaganda” can itself be a tactic. Apply the same questions to every side.',
      ],
      analogy: 'A staged property listing shows the house the seller wants you to imagine. It’s real evidence, of the seller’s intentions.',
      visual: { panel: 2, caption: 'Compare carefully: similar-looking messages can operate inside very different institutions.' },
      sources: [
        { label: 'USHMM: Film footage of Theresienstadt, 1944', url: 'https://encyclopedia.ushmm.org/content/en/film/theresienstadt' },
        { label: 'USHMM Holocaust Encyclopedia: Nazi Propaganda', url: 'https://encyclopedia.ushmm.org/content/en/article/nazi-propaganda' },
      ],
      example: {
        title: 'Five questions for any source',
        steps: [
          { text: '**Who made it?** Nazi authorities, as a propaganda production.' },
          { text: '**For whom?** Outsiders. The beautified setting was staged for a Red Cross visit.' },
          { text: '**Under what constraints?** People filmed in a ghetto under coercion could not refuse or speak freely.' },
          { text: '**What does it omit?** The deportations carried out beforehand, and the real conditions of daily life.' },
          { text: 'Noor’s caption: “A staged film. Evidence of the image its makers wanted to present, not of how people lived.”' },
        ],
      },
      trails: [
        {
          id: 'hp-sources-visitors',
          q: 'Who made the 1944 Red Cross visit, and what was hidden from them?',
          a: 'Three visitors came on 23 June 1944, representing the International Committee of the Red Cross, the Danish Red Cross and the Danish government. Beforehand, the Germans deported about 7,500 Jews from Theresienstadt to Auschwitz so the ghetto would look less overcrowded, and staged a “beautification” to deceive them.',
          sources: [{ label: 'USHMM Holocaust Encyclopedia: Theresienstadt', url: 'https://encyclopedia.ushmm.org/content/en/article/theresienstadt' }],
        },
        {
          id: 'hp-sources-fate',
          q: 'What happened to the people who appeared in the Theresienstadt film?',
          a: 'Many were murdered. From 28 September 1944, soon after filming ended, the SS deported about 18,000 Jews from Theresienstadt to Auschwitz, among them many who had worked on or appeared in the film. Its director, Kurt Gerron, himself a prisoner, was sent on the last transport on 28 October 1944 and murdered on arrival.',
          sources: [{ label: 'USHMM Holocaust Encyclopedia: Theresienstadt as a tool of Nazi propaganda', url: 'https://encyclopedia.ushmm.org/content/en/article/theresienstadt-as-a-tool-of-nazi-propaganda-the-1944-film' }],
        },
        {
          id: 'hp-sources-screened',
          q: 'Was the Theresienstadt film ever shown to the public?',
          a: 'No. It was screened privately a few times in April 1945, including in Prague for Swiss representatives of the International Committee of the Red Cross and SS officers. Only fragments survive today: about 23 minutes of an original 90-minute film.',
          sources: [{ label: 'USHMM Holocaust Encyclopedia: Theresienstadt as a tool of Nazi propaganda', url: 'https://encyclopedia.ushmm.org/content/en/article/theresienstadt-as-a-tool-of-nazi-propaganda-the-1944-film' }],
        },
      ],
      check: {
        prompt: 'What is the Theresienstadt film reliable evidence of?',
        options: [
          { text: 'The image its makers wanted outsiders to see, which historians compare with other evidence.', correct: true, feedback: 'Exactly. As a primary source it’s revealing about intent and method, and it must be read against what it leaves out.' },
          { text: 'Daily life in the ghetto in 1944, since a camera captures what was really there in front of it.', misconception: 'Footage is a neutral record', feedback: 'Film feels like direct evidence, which makes this tempting. But the setting was staged after deportations, under coercion. It records a performance, not daily life.' },
          { text: 'Nothing at all. Propaganda sources should be thrown out by historians.', misconception: 'Propaganda sources are useless', feedback: 'They’re valuable, just for a different question: what the makers wanted seen, and how they built that image.' },
          { text: 'How audiences reacted to it, because it was made for viewers.', misconception: 'A source shows its own reception', feedback: 'A source shows what was produced, not how widely it reached or how people responded. That needs other evidence.' },
        ],
      },
      retry: {
        prompt: 'A historian finds a cheerful wartime newsreel of a busy factory. What should she ask first?',
        options: [
          { text: 'Who made it, for whom, under what constraints, and what it leaves out.', correct: true, feedback: 'Right. Those questions turn a persuasive image into evidence, about its makers’ purposes and methods.' },
          { text: 'Whether it looks convincing. If it does, it’s probably accurate.', misconception: 'Convincing = accurate', feedback: 'Propaganda is often made to look convincing. How persuasive it feels tells you about its craft, not its accuracy.' },
          { text: 'Nothing. Newsreels are news, so they record events as they happened.', misconception: 'News format = neutral record', feedback: 'A news format doesn’t guarantee neutrality. Who controlled production, and what was left out, still matter.' },
          { text: 'Whether her side or the other side made it, then judge it accordingly.', misconception: 'Only the other side makes propaganda', feedback: 'Calling only the opponent’s messages propaganda is itself a tactic. The same questions apply to every side.' },
        ],
      },
    },
  ],
  transfer: {
    intro: 'A new situation, outside the museum. Election season in a present-day city, and Noor’s feed is full of political ads.',
    check: {
      prompt: 'A campaign group runs hundreds of slightly different ads, each tailored to a different audience, all built around “they threaten people like you”. What’s the soundest way to analyse it?',
      options: [
        { text: 'Ask who made it, for whom and what it omits; check reach and response separately.', correct: true, feedback: 'Yes. Organisation, targeting and a threat appeal fit the definition, and how much it changed anyone is a separate, evidence-hungry question.' },
        { text: 'It’s paid advertising, and advertising is a separate category, so it can’t be propaganda.', misconception: 'Categories never overlap', feedback: 'Advertising and propaganda share tools like emotional appeals and selective framing, and categories overlap. A threat-based, organised political campaign can be both.' },
        { text: 'It reached millions, so it must have swung the election.', misconception: 'Reach = acceptance', feedback: 'Reach is not acceptance. People interpret messages through their own beliefs, and the effect would need separate evidence.' },
        { text: 'It’s the same as 1930s state radio, so expect the same results.', misconception: 'Eras are equivalent', feedback: 'Tailored ads on platforms work under different institutions from state-controlled radio. Similar appeals don’t make the eras equivalent.' },
      ],
    },
    retry: {
      prompt: 'A friend shares a post calling a rival’s charity appeal “pure propaganda”. What’s the best response?',
      options: [
        { text: 'Calling something propaganda can itself be a tactic; check the appeal against the definition.', correct: true, feedback: 'Right. Test it: is it organised, selectively misleading, serving a cause or power? Is it accurate and open about its sources?' },
        { text: 'Agree. If someone calls it propaganda, it probably is, or they wouldn’t risk saying so publicly.', misconception: 'The label proves itself', feedback: 'Calling an opponent’s message propaganda can be a way to dismiss it without engaging. The label needs checking, not trusting.' },
        { text: 'It can’t be propaganda, because charities serve good causes by definition.', misconception: 'Good cause = not propaganda', feedback: 'A sympathetic cause isn’t a free pass, and neither is an unsympathetic one a conviction. Judge the communication, not the cause.' },
        { text: 'Any appeal that asks people for money is a form of propaganda.', misconception: 'All persuasion is propaganda', feedback: 'An appeal persuades, but persuasion isn’t automatically propaganda. Accuracy, transparency and selection decide which side of the line it falls.' },
      ],
    },
  },
  recap: 'Propaganda is organised, selective messaging for a cause or power; new media changed its reach but not its appeals, reach never proves belief, and every source, on every side, should be read for who made it, for whom and what it leaves out.',
};

// Lesson: how-taste-develops. Schema: lesson-data.js. Registers into window.lessonData (initialised there).
window.lessonData['how-taste-develops'] = {
  title: 'How taste develops, one listener at a time',
  minutes: 10,
  scenario: {
    name: 'Mei learns to love jazz',
    setup: 'Mei, 29, has never got jazz. To her it sounds like noise: no tune to hum, solos that seem to wander. Her friend Daniel loves it and keeps inviting her to a club. Over the next year, watch her taste change, and ask what changed it. Mei and Daniel are made up.',
  },
  interactives: {
    listening: {
      type: 'simulator',
      prompt: 'A **toy model** of Mei’s listening. Drag the sliders and get her enjoyment score to at least 70.',
      predict: {
        prompt: 'Before you drag: what do you think gets Mei there faster?',
        options: ['Just more listening', 'Listening plus knowing what to listen for', 'Neither. You either like jazz or you don’t'],
      },
      inputs: [
        { id: 'listens', label: 'Times she has heard the album', min: 0, max: 20, step: 1, value: 0 },
        { id: 'concepts', label: 'Things Daniel has taught her to listen for', min: 0, max: 3, step: 1, value: 0 },
      ],
      outputs: [
        { id: 'enjoy', label: 'Toy enjoyment score (0–100)', max: 100 },
        { id: 'needed', label: 'Listens needed to reach 70, at this know-how' },
      ],
      // Toy curve: enjoyment climbs towards 100 with each listen; knowing what to listen for
      // makes it climb faster. Not a measured relationship.
      compute: values => {
        const rate = 0.08 + 0.06 * values.concepts;
        const at = n => Math.round(100 * (1 - Math.exp(-n * rate)));
        const needed = Array.from({ length: 99 }, (_, n) => n).findIndex(n => at(n) >= 70);
        return {
          enjoy: at(values.listens),
          needed: needed === -1 ? 99 : needed,
        };
      },
      goal: { output: 'enjoy', atLeast: 70 },
      solution: { listens: 10, concepts: 1 },
      observe: 'Enjoyment rose with listening alone, but **faster** once Mei knew what to listen for: the “listens needed” number dropped as you added know-how. Real life offers no guarantee. Some people never warm to a style, and that’s allowed.',
      note: 'A toy model with made-up numbers, not a measured curve. Real familiarity effects vary from person to person and are not universal.',
    },
    influences: {
      type: 'sorter',
      prompt: 'Sort each moment from Mei’s year by the **main** influence on her taste.',
      buckets: [
        { id: 'learning', label: 'Familiarity & learning' },
        { id: 'people', label: 'People around her' },
        { id: 'world', label: 'Institutions, markets & access' },
      ],
      items: [
        { id: 'tenth', text: 'By the tenth listen, she can anticipate when the tune will come back.', bucket: 'learning', why: 'Repetition made the pattern recognisable. That’s familiarity at work.' },
        { id: 'invite', text: 'Daniel’s enthusiasm is the only reason she gives jazz a second chance.', bucket: 'people', why: 'A friend modelled that the music was worth wanting. That’s the people around her.' },
        { id: 'list', text: 'A famous critic’s “greatest albums” list puts one record at the top of every playlist she finds.', bucket: 'world', why: 'Critics and lists help decide what counts as important, and platforms amplify it. That’s institutions and markets.' },
        { id: 'regulars', text: 'At the club, she starts listening for the moments the regulars react to.', bucket: 'people', why: 'Other listeners showed her what to notice. That’s taste picked up from people.' },
        { id: 'bass', text: 'One evening she notices the bass line on her own, without anyone pointing it out.', bucket: 'learning', why: 'Her own ear has learned to pick out a pattern. That’s familiarity and learning.' },
        { id: 'cover', text: 'The club is a short bus ride away and the cover charge is cheap.', bucket: 'world', why: 'Distance and cost shape who can get into a scene at all. That’s access.' },
      ],
      observe: 'All three kinds of influence were at work in one person’s year. None of them alone decided Mei’s taste, and she still chose what to keep listening to.',
      note: 'Moments are illustrative.',
    },
  },
  glossary: {
    'processing-fluency': { term: 'Processing fluency', def: 'The ease with which your mind takes in and makes sense of something. Psychologists propose that the more fluently we process an object, the more positive our aesthetic response to it.', source: { label: 'Reber, Schwarz & Winkielman (2004), Processing fluency and aesthetic pleasure', url: 'https://doi.org/10.1207/s15327957pspr0804_3' } },
    'improvisation': { term: 'Improvising', def: 'Making music up in the moment of performance, rather than reading it from a written score or playing it from memory.', source: { label: 'Columbia University Center for Jazz Studies, Jazz Glossary: improvisation', url: 'https://ccnmtl.columbia.edu/projects/jazzglossary/i/improvisation.html' } },
    'systematic-review': { term: 'Systematic review', def: 'A review that gathers the research on a clearly defined question using explicit, standard methods, to give an objective and transparent overview of all the evidence.', source: { label: 'Cochrane, What are systematic reviews?', url: 'https://www.cochrane.org/evidence/what-are-systematic-reviews' } },
    'mimetic-desire': { term: 'Mimetic desire', def: 'René Girard’s idea that people often learn what to want by imitating the desires of others, which can turn the people they imitate into rivals.', source: { label: 'Internet Encyclopedia of Philosophy, René Girard', url: 'https://iep.utm.edu/girard/' } },
  },
  concepts: [
    {
      id: 'td-familiarity',
      title: 'Familiarity and knowing what to listen for',
      takeaway: 'Repeated exposure can make patterns easier to recognise, which can add to enjoyment. Learned concepts help too. Neither guarantees liking.',
      hook: 'Week 1: Daniel plays Mei a jazz album. She’s lost within a minute. By week 6, after hearing it on and off, she catches herself humming the opening phrase and waiting for the saxophone to come back.',
      predict: {
        prompt: 'Quick guess (no score): what most likely changed between week 1 and week 6?',
        options: ['The music got better', 'The patterns got easier for her to follow', 'She’s just pretending to like it'],
        reveal: 'The album is the same. What changed is Mei: hearing it again made its patterns recognisable. Researchers call the ease of recognising something **[[processing fluency]]**, and it can contribute to pleasure.',
      },
      explain: [
        'Unfamiliar music can feel confusing, but repeated listening can make its patterns **recognisable**, and then intriguing. That ease of recognition, **processing fluency**, can contribute to pleasure.',
        'Knowledge helps too. Training gives people **concepts** for interpreting challenging work. In one museum study, art experts rated works higher on some aesthetic judgements than novices, while brief training had a smaller effect.',
        'Expertise matters, but it doesn’t dictate what anyone must like. And familiarity effects vary; they aren’t universal.',
      ],
      analogy: 'It’s like a city you’ve just moved to. At first every street looks the same. After a few weeks you recognise corners, then you have favourites. The city didn’t change; your map did.',
      visual: { panel: 0, caption: 'Sketching in a gallery, a guitar lesson, cooking beside a chef: practice and teaching make a style easier to read.' },
      sources: [{ label: 'van Paasschen, Bacci & Melcher (2015), art expertise and training', url: 'https://doi.org/10.1371/journal.pone.0134241' }],
      example: {
        title: 'Mei’s first weeks, step by step (illustrative)',
        steps: [
          { text: 'Listen 1: too much is new at once. She can’t tell the tune from the [[improvising|improvisation]], so it all sounds like noise.' },
          { text: 'Listens 2 to 5: the opening phrase starts to sound familiar. Recognising it takes less effort.' },
          { text: 'Daniel explains that the band plays the tune, takes turns improvising on it, then returns to it. Now she has a **concept** for what she’s hearing.' },
          { text: 'Listen 10: she waits for the tune to return and hears the solos as variations, not wandering. Familiarity plus a concept made the patterns legible.' },
        ],
      },
      activity: { id: 'listening' },
      check: {
        prompt: 'Someone starts enjoying a genre after learning its conventions. What most plausibly changed?',
        options: [
          { text: 'Knowledge and familiarity made its patterns easier to follow.', correct: true, feedback: 'Right. Learning the conventions gives you concepts, and familiarity makes the patterns easier to process. Both can open up new things to enjoy.' },
          { text: 'The music itself got better the more they listened.', misconception: 'Liking changes the object', feedback: 'The recordings didn’t change between listens. What changed was the listener: what they could recognise and interpret.' },
          { text: 'Their taste was fixed all along; at first they just hadn’t admitted it.', misconception: 'Taste is fixed from the start', feedback: 'Tempting, because a new love can feel like a discovery. But Mei genuinely found jazz confusing at first. Experience changed her response.' },
          { text: 'They finally learned which music experts say is good, and adopted it.', misconception: 'Experts dictate what’s good', feedback: 'Expertise can change how people judge and respond, but it doesn’t dictate what anyone must like.' },
        ],
      },
      retry: {
        prompt: 'Daniel says: “Listen 50 more times and you’re guaranteed to love it.” What’s the best response?',
        options: [
          { text: 'Repetition may raise liking by easing processing, but effects vary; no guarantee.', correct: true, feedback: 'Yes. Familiarity can help, and it often did in the toy model, but real effects vary from person to person and aren’t universal.' },
          { text: 'He’s right: hearing something often always makes people like it.', misconception: 'Exposure always produces liking', feedback: 'Familiarity can contribute to pleasure, but it isn’t a law. Some people hear a style many times and still don’t enjoy it.' },
          { text: 'He’s wrong: how often you hear music can’t change how you feel about it.', misconception: 'Liking can’t change', feedback: 'Mei’s own first weeks are the counter-example. Repeated listening made patterns recognisable, and that can change how music feels.' },
          { text: 'Only trained musicians can learn to like a new genre.', misconception: 'Only experts can acquire taste', feedback: 'Training helps, but listeners without it also come to enjoy new styles through familiarity and the people around them.' },
        ],
      },
      trails: [
        {
          id: 'td-familiarity-mere-exposure',
          q: 'Is there a name for liking something more just because you’ve met it before?',
          a: 'Yes: the *mere exposure effect*. In 1968 psychologist Robert Zajonc proposed that simply being exposed to something again and again tends to improve people’s attitude towards it. His evidence included experiments where nonsense words and symbols shown more often were rated more positively.',
          sources: [{ label: 'Zajonc (1968), Attitudinal effects of mere exposure', url: 'https://doi.org/10.1037/h0025848' }],
        },
        {
          id: 'td-familiarity-overplayed',
          q: 'Can hearing a song too often make you like it less?',
          a: 'Often, yes. Many studies fit an *inverted U*: liking rises as music becomes familiar, then falls once it is over-familiar. A 2017 review of 57 music-preference studies found 50 of them compatible with that pattern, though the theory behind it is still debated.',
          sources: [{ label: 'Chmiel & Schubert (2017), Back to the inverted-U for music preference', url: 'https://doi.org/10.1177/0305735617697507' }],
        },
      ],
    },
    {
      id: 'td-people',
      title: 'Taste is picked up from people',
      takeaway: 'We learn what to notice, and that it’s worth noticing, from family, friends, teachers, critics and communities. Watching others helps shape preference.',
      hook: 'Mei finally goes to the club with Daniel. During a solo she watches the regulars: a nod here, a murmur there, a burst of applause mid-song. By the end of the night she’s listening for the moments they react to.',
      explain: [
        'We pick up genres, recipes and ways of talking about them from family, friends, teachers, performers, critics and online communities. Other people show us **what to notice**.',
        'Food offers a parallel. A [[systematic review]] found that **repeated exposure** and **watching others** help shape young children’s acceptance of foods. A song isn’t a vegetable, but both show experience cultivating preference.',
        'Girard’s **[[mimetic desire]]** is one lens: we may learn what seems desirable by watching others. It isn’t a law. People also reject trends, or enjoy music privately.',
      ],
      analogy: 'Watching the regulars is like being shown round a museum by someone who loves it. They point, you look, and suddenly there’s something there you’d have walked straight past.',
      visual: { panel: 1, caption: 'A shared meal, a jam session, a mural painted together: taste is often picked up in company.' },
      sources: [
        { label: 'Paroche et al. (2017), how young children learn about food', url: 'https://doi.org/10.3389/fpsyg.2017.01046' },
        { label: 'Internet Encyclopedia of Philosophy: René Girard', url: 'https://iep.utm.edu/girard/' },
      ],
      example: {
        title: 'What Mei learned at the club',
        steps: [
          { text: 'Before: she didn’t know what a good solo sounded like, so she had nothing to listen for.' },
          { text: 'At the club: the regulars’ reactions marked the moments that mattered, like a daring phrase or a snatch of another tune.' },
          { text: 'After: she notices those moments on her own, and enjoys them. She learned *what to notice* from people, not from a textbook.' },
          { text: 'Caveat: that’s one route. She might have found jazz alone through a playlist, or gone with Daniel and never warmed to it.' },
        ],
      },
      check: {
        prompt: 'A child who refused broccoli starts eating it after months of seeing the family enjoy it at dinner. Which reading best fits the research?',
        options: [
          { text: 'Repeated exposure and watching others can shape food acceptance, though not for every child alike.', correct: true, feedback: 'Right. That’s what the review of children’s food learning found, and it’s the same process you saw with Mei and the regulars.' },
          { text: 'It proves taste is copied entirely from other people.', misconception: 'Taste is wholly social', feedback: 'Watching others is one influence. Repeated tasting matters too, and children differ. One case can’t show taste is entirely copied.' },
          { text: 'It’s coincidence; other people can’t affect what we like.', misconception: 'Taste is private and fixed', feedback: 'The research finds that observing others does help shape young children’s food acceptance. Taste isn’t sealed off from the people around us.' },
          { text: 'It tells us nothing about taste in music or art, because food is a completely different thing.', misconception: 'Different domains share nothing', feedback: 'Liking a song isn’t the same as accepting a vegetable. But both show experience cultivating preference, which is the shared lesson.' },
        ],
      },
      retry: {
        prompt: 'Mei starts enjoying solos after watching the regulars react. What does mimetic desire highlight, and what doesn’t it show?',
        options: [
          { text: 'The regulars as models of what to enjoy, not that copying is her only reason.', correct: true, feedback: 'Yes. The lens points at the models. Her own ear, the music and her choices still play a part.' },
          { text: 'That Mei has no genuine taste of her own.', misconception: 'Learned taste is fake taste', feedback: 'Learning from others doesn’t make a taste fake. Mei now notices and enjoys things she couldn’t before; that’s real.' },
          { text: 'That everyone at the club likes jazz for the same reason, having copied each other’s reactions.', misconception: 'One lens explains everyone', feedback: 'People arrive at a taste by different routes. The lens suggests one possible influence, not a single story for a whole room.' },
          { text: 'Nothing, because watching others can’t affect what we enjoy.', misconception: 'Taste is private and fixed', feedback: 'Watching others is one of the documented ways preferences develop, from children’s food to what a listener learns to notice.' },
        ],
      },
      trails: [
        {
          id: 'td-people-teen-music',
          q: 'Why do people often love the music from their teens and early twenties?',
          a: 'Memories cluster in late adolescence and early adulthood, a pattern called the *reminiscence bump*, and music preferences follow it. A 2013 study found young adults’ recognition, liking and emotional reactions peaked for hits from their own formative years and, unexpectedly, also for their parents’ generation’s music, probably heard at home.',
          sources: [{ label: 'Krumhansl & Zupnick (2013), Cascading reminiscence bumps in popular music', url: 'https://doi.org/10.1177/0956797613486486' }],
        },
        {
          id: 'td-people-before-birth',
          q: 'Can babies pick up food preferences before they’re born?',
          a: 'Some evidence says yes. In a 2001 experiment, some mothers drank carrot juice regularly in late pregnancy or while breastfeeding. Their babies later made fewer negative faces eating carrot-flavoured cereal than babies whose mothers drank water, suggesting flavours carried in amniotic fluid or breast milk can shape early acceptance.',
          sources: [{ label: 'Mennella, Jagnow & Beauchamp (2001), Prenatal and postnatal flavor learning by human infants', url: 'https://doi.org/10.1542/peds.107.6.e88' }],
        },
      ],
    },
    {
      id: 'td-status',
      title: 'Taste, status and who gets in',
      takeaway: 'Taste can signal belonging or draw boundaries. Institutions and markets shape what counts as important, and access shapes who gets the chance to acquire a taste.',
      hook: 'Mei mentions her new jazz habit at a work dinner. One colleague lights up. Another rolls his eyes: “Jazz? Bit pretentious.” Same music, two very different social meanings.',
      explain: [
        'Sociologist Pierre **Bourdieu** stressed social position: families and education pass on cultural know-how, and preferences can **signal belonging or draw boundaries**. He described patterned advantage, not people mechanically copying their class.',
        'Museums, schools, critics and award bodies help decide what counts as important; markets amplify some work. **Access** varies: distance, cost, time, and whether newcomers feel welcome.',
        'In US surveys, high-status respondents liked **more** genres in 1992 than in 1982. Scholars debate whether that is openness or subtler boundary-drawing.',
      ],
      sources: [
        { label: 'Bourdieu, Distinction (Harvard University Press)', url: 'https://www.hup.harvard.edu/books/9780674212770' },
        { label: 'Peterson & Kern (1996), from snob to omnivore', url: 'https://doi.org/10.2307/2096460' },
        { label: 'de Vries & Reeves (2022), what is a cultural omnivore?', url: 'https://doi.org/10.1177/13607804211006109' },
        { label: 'Klekotko (2023), urban scenes', url: 'https://doi.org/10.1007/978-3-031-43464-8_2' },
      ],
      example: {
        title: 'Why Mei got in, and others might not',
        steps: [
          { text: 'Her route in: a friend who invited her, a club in her city, a playlist to explore. Venues and scenes bring people, practices and shared meanings together.' },
          { text: 'Barriers she didn’t face: the club is a short bus ride away, the cover charge is cheap, and Daniel made her feel welcome.' },
          { text: 'Someone with the same ears but no nearby club, little spare cash or no Daniel might never get the chance to develop the taste.' },
          { text: 'So taste isn’t only personal response. It’s also shaped by who gets exposure, and by what gets labelled worth having. Now sort Mei’s year.' },
        ],
      },
      activity: { id: 'influences' },
      check: {
        prompt: 'One colleague hears jazz as pretentious; another hears it as good taste. What does Bourdieu’s idea help explain?',
        options: [
          { text: 'Preferences can signal belonging or draw boundaries, so meanings differ between groups.', correct: true, feedback: 'Right. The disagreement is about what liking jazz says about a person. That social meaning depends on the group doing the reading.' },
          { text: 'One of them has simply judged correctly whether jazz is good music, and the other hasn’t.', misconception: 'Social meaning = quality', feedback: 'They’re arguing about what liking jazz signals, not measuring the music. Liking, identity and judgements of quality aren’t interchangeable.' },
          { text: 'People mechanically copy the taste of their social class.', misconception: 'Class mechanically determines taste', feedback: 'Bourdieu described patterned advantage, not mechanical copying. Mei, for one, came to jazz through a friend.' },
          { text: 'Nothing: taste is purely about how the music sounds.', misconception: 'Taste is purely perceptual', feedback: 'Sound matters, but the eye-roll shows taste also carries social meaning. That’s exactly the part Bourdieu draws attention to.' },
        ],
      },
      retry: {
        prompt: 'US surveys found high-status respondents liked more genres in 1992 than in 1982. What can fairly be concluded?',
        options: [
          { text: 'Status signals in taste can change; what broad taste means is debated.', correct: true, feedback: 'Yes. Broad taste may itself signal cultural ease. Scholars disagree about what it means, so the honest answer keeps the debate open.' },
          { text: 'Snobbery about taste has disappeared for good, because high-status people now enjoy almost everything.', misconception: 'Broad taste ends distinction', feedback: 'Some scholars argue broad taste is a subtler way of drawing boundaries. A wider list of liked genres doesn’t prove distinction vanished.' },
          { text: 'The same shift must have happened in every country.', misconception: 'One survey explains everywhere', feedback: 'These were US surveys. One country’s data can’t explain taste everywhere.' },
          { text: 'High-status people now like every kind of music equally.', misconception: 'Overreading “more genres”', feedback: 'Liking more genres isn’t liking everything equally. The finding was about breadth, not an end to preferences.' },
        ],
      },
      trails: [
        {
          id: 'td-status-omnivore',
          q: 'What is a “cultural omnivore”?',
          a: 'Someone, typically of high status, whose tastes span both elite and popular culture. Peterson and Kern used US surveys from 1982 and 1992 to describe a shift from *snob* to *omnivore*. Later researchers separate a strong reading, that elites have dropped class-based exclusivity, from a weak one, where broad tastes can still draw boundaries.',
          sources: [{ label: 'Peterson & Kern (1996), Changing highbrow taste: from snob to omnivore', url: 'https://doi.org/10.2307/2096460' }, { label: 'de Vries & Reeves, What does it mean to be a cultural omnivore?', url: 'https://doi.org/10.1177/13607804211006109' }],
        },
        {
          id: 'td-status-hits',
          q: 'Can popularity itself decide which songs become hits?',
          a: 'Partly. In an online experiment, 14,341 people downloaded unknown songs, some seeing what earlier listeners chose and some not. Showing others’ choices made success both more unequal and harder to predict. Quality still mattered: the best songs rarely did poorly and the worst rarely did well, but anything else was possible.',
          sources: [{ label: 'Salganik, Dodds & Watts (2006), an artificial cultural market', url: 'https://doi.org/10.1126/science.1121066' }],
        },
      ],
    },
    {
      id: 'td-agency',
      title: 'Neither innate nor imposed',
      takeaway: 'Taste grows where personal experience meets social context. It is neither a fixed inner compass nor a script society writes; people keep agency within unequal options.',
      hook: 'A year on, a friend asks Mei: “So did you discover a love that was always inside you, or did Daniel and the club just program you?” Mei isn’t sure either answer is right.',
      explain: [
        'Psychology emphasises perception and learning; sociology emphasises class, identity, institutions and power. **Both can be true**: social settings shape what we encounter, and personal histories shape how we respond.',
        'Some perceptual tendencies may be widely shared, while particular tastes vary across people, cultures and eras. One small experiment or one country’s survey can’t explain taste everywhere.',
        'Liking, skill, identity, spending and judgements of quality aren’t interchangeable. People keep **agency**, within unequal options.',
      ],
      visual: { panel: 2, caption: 'Back on their own: reading by a record player, cooking, painting. Personal choices made inside a social world.' },
      sources: [{ label: 'Bourdieu, Distinction (Harvard University Press)', url: 'https://www.hup.harvard.edu/books/9780674212770' }],
      example: {
        title: 'Answer Mei’s friend',
        steps: [
          { text: '“Always inside you?” Not quite. In week 1 she found jazz confusing; familiarity, concepts and company changed her response.' },
          { text: '“Programmed?” Not that either. Plenty of people hear the same music in the same club and walk away. Mei kept choosing to go back.' },
          { text: '“Shaped by access?” Partly. A nearby club, spare money and a welcoming friend opened a route not everyone has.' },
          { text: 'Better answer: her taste grew where her own ears and history met people, places and meanings. Agency, within the options she happened to have.' },
        ],
      },
      check: {
        prompt: 'Which statement about how taste develops is most accurate?',
        options: [
          { text: 'It grows where experience meets social context, with agency inside unequal options.', correct: true, feedback: 'Right. That pulls the lesson together: learning, people, institutions and access all shape taste, and individuals still choose.' },
          { text: 'It’s innate: you’re born liking what you will always like.', misconception: 'Taste is innate and fixed', feedback: 'Mei went from confused to keen in a year. Some tendencies may be widely shared, but particular tastes clearly change with experience.' },
          { text: 'It’s imposed: society decides what is good, and individuals simply absorb it through school and family.', misconception: 'Taste is wholly imposed', feedback: 'Social settings shape what we meet, but people still respond differently, reject trends and choose. Society shapes taste without writing the script.' },
          { text: 'It’s whatever critics and museums say is good.', misconception: 'Institutions determine taste', feedback: 'Institutions influence what gets attention and status, but they don’t fully determine what any individual likes, and their choices get contested.' },
        ],
      },
      retry: {
        prompt: 'After moving to a new city, Mei’s cousin starts loving spicy food. What can you infer, and what should you avoid claiming?',
        options: [
          { text: 'The setting may have shaped her taste; one change can’t show society decided it.', correct: true, feedback: 'Yes. Social context is a reasonable suspect; claiming it determined her taste, or that she had no say, goes beyond one example.' },
          { text: 'The new city fully determined her new taste.', misconception: 'Taste is wholly imposed', feedback: 'Context may have mattered, but one change can’t show it was the whole story. Her own choices and history count too.' },
          { text: 'Nothing social was involved; she just found her true self.', misconception: 'Ignoring social context', feedback: 'The timing points to the new setting as one plausible influence. Ruling it out ignores everything about how taste is picked up.' },
          { text: 'Her old taste was fake, and this new one, chosen freely as an adult, is the real her.', misconception: 'Earlier tastes were inauthentic', feedback: 'Tastes change over a life. Neither the old preference nor the new one is more “real”; both developed from experience.' },
        ],
      },
      trails: [
        {
          id: 'td-agency-dissonance',
          q: 'Is the preference for “pleasant” harmonies universal?',
          a: 'Perhaps not. A 2016 study found that the Tsimane’, an Amazonian society with little exposure to Western music, rated consonant and dissonant chords as equally pleasant, though their hearing discriminated like Westerners’. Bolivian town and city dwellers preferred consonance, less strongly than US listeners, pointing to a role for culture.',
          sources: [{ label: 'McDermott et al. (2016), Indifference to dissonance in native Amazonians', url: 'https://doi.org/10.1038/nature18635' }],
        },
        {
          id: 'td-agency-personality',
          q: 'Does personality predict what music someone likes?',
          a: 'Somewhat. Across six studies of over 3,500 people, Rentfrow and Gosling found four broad dimensions of music preference, such as “reflective and complex” and “upbeat and conventional”. Preferences on them were linked to personality traits like openness, to self-views such as political orientation, and to some cognitive abilities.',
          sources: [{ label: 'Rentfrow & Gosling (2003), The do re mi’s of everyday life', url: 'https://doi.org/10.1037/0022-3514.84.6.1236' }],
        },
      ],
    },
  ],
  transfer: {
    intro: 'A new situation, outside music. Arjun, also made up, recently started drinking his coffee black. He used to find it unbearably bitter.',
    check: {
      prompt: 'Arjun got into black coffee after joining an office where everyone drinks it, and a barista taught him to taste differences between beans. Which explanation fits best?',
      options: [
        { text: 'Repeated tasting, the barista’s concepts and the office’s example, plus his own choices.', correct: true, feedback: 'Yes: familiarity, learned concepts and people around him, with Arjun still choosing. All four ideas in one cup.' },
        { text: 'He was always a black-coffee person deep down; he just hadn’t realised.', misconception: 'Taste is innate and fixed', feedback: 'He used to find it unbearably bitter. Experience changed his response; it didn’t uncover a fixed preference.' },
        { text: 'The office imposed the taste on him, and he had no say in it.', misconception: 'Taste is wholly imposed', feedback: 'The office was one influence, but colleagues drinking it black doesn’t force anyone to enjoy it. Arjun’s own tasting and choices mattered.' },
        { text: 'The barista’s expertise proved black coffee is objectively better.', misconception: 'Experts dictate what’s good', feedback: 'The barista gave him concepts for tasting, which can change how he responds. That doesn’t settle what anyone must like.' },
      ],
    },
    retry: {
      prompt: 'Arjun now says milky coffee is “for amateurs”. What does that suggest?',
      options: [
        { text: 'His taste may be signalling belonging or drawing a boundary.', correct: true, feedback: 'Right. That’s Bourdieu’s point in miniature: a preference can become a marker of who’s in and who’s out.' },
        { text: 'Black coffee really is better, and his newly trained palate is the proof of it.', misconception: 'Social meaning = quality', feedback: 'Calling others “amateurs” is about status, not a measurement of the coffee. Liking and judgements of quality aren’t the same thing.' },
        { text: 'His taste was innate after all.', misconception: 'Taste is innate and fixed', feedback: 'He used to hate black coffee. Strong opinions now don’t make the taste inborn.' },
        { text: 'Nothing, because taste never carries social meaning.', misconception: 'Taste is purely personal', feedback: 'The “amateurs” remark is exactly a social meaning attached to a taste. Preferences can signal belonging or distinction.' },
      ],
    },
  },
  recap: 'Taste develops as familiarity and learned concepts make things easier to enjoy, as people show us what to notice, and as status, institutions and access shape what we meet, so it is neither innate nor imposed, and we keep agency within unequal options.',
};

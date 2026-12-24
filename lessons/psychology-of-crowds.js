// Lesson: psychology-of-crowds. Schema: lesson-data.js. Registers into window.lessonData (initialised there).
window.lessonData['psychology-of-crowds'] = {
  title: 'Crowds, from the inside of one',
  minutes: 11,
  scenario: {
    name: 'Ana’s away match',
    setup: 'Ana, 29, travels with a few hundred fellow supporters to watch her football club play away from home. Her supporters’ group is proud of two things: singing louder than anyone, and being a family-friendly away end. Ana, her club and the match are made up; the research is real.',
  },
  interactives: {
    theories: {
      type: 'compare',
      prompt: 'Three ways of explaining what happens to Ana in the crowd. Toggle between them and see what each one claims.',
      predict: {
        prompt: 'First, guess: which picture do you think matches modern research best?',
        options: ['Crowds dissolve individual judgement', 'People in crowds act through a shared “we”', 'Crowds are just individuals who happen to be together'],
      },
      facts: [
        { id: 'self', label: 'What happens to Ana’s self' },
        { id: 'source', label: 'Where the crowd’s actions come from' },
        { id: 'emotion', label: 'What emotion does' },
        { id: 'spread', label: 'Which actions spread' },
      ],
      scenarios: [
        { id: 'lebon', label: 'Le Bon’s “crowd mind” (1890s)', values: { self: 'Anonymity and suggestion **dissolve** her individual judgement', source: 'The crowd acts as one irrational mass', emotion: 'Spreads like a [[contagion|social-contagion]]', spread: 'Anything: whatever is suggested catches on' } },
        { id: 'emergent', label: 'Emergent-norm theory', values: { self: 'She stays herself, but watches others for cues', source: 'In uncertain moments, people interpret one another and develop **new shared rules**', emotion: 'Part of how people read an unclear situation', spread: 'Whatever the newly emerging rules endorse' } },
        { id: 'identity', label: 'Social-identity approach', values: { self: 'A shift in **which self is salient**: “I” can become “we”, layered over her personal identity', source: 'Norms and values the group associates with “us”', emotion: 'Helps define what is happening and what the group should do', spread: '**Selectively**: actions that fit the shared identity; others get rejected' } },
      ],
      observe: '[[Le Bon|le-bon]] pictured judgement switching off. The later accounts keep people thinking: reading each other, forming rules, acting as “we”. The social-identity view makes a testable prediction: crowds should be **selective**, not “anything goes”.',
      note: 'Summaries of each theory follow the topic’s source material, applied to Ana for illustration.',
    },
    fits: {
      type: 'sorter',
      prompt: 'Ana’s group sees itself as **loud, loyal and family-friendly**. For each action someone starts, would a social-identity account expect it to be taken up, or criticised?',
      buckets: [
        { id: 'taken', label: 'Fits the group’s “we”: likely taken up' },
        { id: 'rejected', label: 'Clashes with it: likely criticised' },
      ],
      items: [
        { id: 'song', text: 'Someone starts the club’s oldest song as the team walks out.', bucket: 'taken', why: 'Singing loudly is part of how this group defines itself, so it’s likely to spread fast.' },
        { id: 'bottle', text: 'A man throws a bottle towards a section where home families are sitting.', bucket: 'rejected', why: 'It clashes with “family-friendly”. A social-identity account expects people around him to criticise it, so it doesn’t spread.' },
        { id: 'child', text: 'A lost child is crying. Fans pass the word along and make a path to the stewards.', bucket: 'taken', why: 'Protecting families fits the group’s identity. Shared identity can support exactly this kind of quick coordination.' },
        { id: 'cafe', text: 'After the match, someone kicks over chairs outside a local café.', bucket: 'rejected', why: 'Nothing about “loud, loyal, family-friendly” endorses it. Expect others to shout at him to stop.' },
        { id: 'banner', text: 'A group unfurls a huge banner thanking the players for travelling fans’ support.', bucket: 'taken', why: 'Loyalty is part of the shared identity. Actions that express it are taken up.' },
      ],
      observe: 'Not “anything goes”. The same crowd takes some actions up and pushes others away, depending on what fits its sense of “us”. The norms aren’t always peaceful; they just aren’t random.',
      note: 'An illustrative crowd. The principle, that crowds take up actions fitting their shared identity and reject others, comes from the research.',
    },
  },
  glossary: {
    'psychological-crowd': { term: 'Psychological crowd', def: 'A crowd whose members see themselves as part of the same group through a shared social identity. A physical crowd, by contrast, just shares the same place at the same time.', source: { label: 'Templeton, Drury & Philippides (2018), Walking together', url: 'https://doi.org/10.1098/rsos.180172' } },
    priming: { term: 'Priming', def: 'In psychology, the effect in which a recent experience makes later processing of something related easier or harder. Researchers use it to bring an idea, or an identity, to mind before a task.', source: { label: 'APA Dictionary of Psychology, priming', url: 'https://dictionary.apa.org/priming' } },
    'le-bon': { term: 'Gustave Le Bon', def: 'French writer (1841–1931) whose 1895 book Psychologie des foules (The Crowd) argued that people in crowds lose much of their reasoning and become impulsive and easily swayed.', source: { label: 'Project Gutenberg, Le Bon, The Crowd: A Study of the Popular Mind', url: 'https://www.gutenberg.org/ebooks/445' } },
    'social-contagion': { term: 'Contagion (social contagion)', def: 'The spread of behaviour, attitudes or emotion through a crowd from person to person. Early accounts likened it to disease and blamed suggestibility; later studies point to ordinary processes such as imitation and conformity.', source: { label: 'APA Dictionary of Psychology, social contagion', url: 'https://dictionary.apa.org/social-contagion' } },
    'convergence-theory': { term: 'Convergence theory', def: 'The view that mobs, social movements and other mass actions happen when people who already share similar needs, values, goals or personalities come together.', source: { label: 'APA Dictionary of Psychology, convergence theory', url: 'https://dictionary.apa.org/convergence-theory' } },
    'emergent-norm-theory': { term: 'Emergent-norm theory', def: 'The idea, introduced in 1957 by sociologists Ralph Turner and Lewis Killian, that crowds act alike because members conform to new norms that develop on the spot within the group.', source: { label: 'APA Dictionary of Psychology, emergent-norm theory', url: 'https://dictionary.apa.org/emergent-norm-theory' } },
    'social-identity': { term: 'Social identity', def: 'The part of a person’s self-concept that comes from the groups they belong to. Social identity approaches hold that group memberships shape how people think and act, especially when they identify strongly with the group.', source: { label: 'APA Dictionary of Psychology, social identity theory', url: 'https://dictionary.apa.org/social-identity-theory' } },
  },
  concepts: [
    {
      id: 'cr-we',
      title: 'From a gathering to a “we”',
      takeaway: 'A physical crowd is just people together. It becomes a psychological crowd when people share a meaningful “we”: a temporary identity layered over their own, not one that deletes it.',
      hook: 'On the station platform, Ana stands among hundreds of strangers waiting for trains. Two hours later, outside the stadium, she’s among hundreds of strangers again. But now one hands her water and another hugs her when the team bus arrives.',
      predict: {
        prompt: 'Quick guess (no score): what changed between the platform and the stadium?',
        options: ['Nothing, a crowd is a crowd', 'The strangers now see themselves as a shared “we”', 'Ana lost her sense of herself'],
        reveal: 'The second. On the platform she’s part of a **physical crowd**: people in one place. At the stadium they share a meaningful “we”, which makes it a **[[psychological crowd|psychological-crowd]]**. Ana is still Ana; a group identity has been added on top.',
      },
      explain: [
        'A gathering is a **physical crowd**. It becomes a **psychological crowd** when people see themselves as sharing a meaningful “we”.',
        'That identity can be **temporary** and **layered** over personal identities. It isn’t a switch that deletes who you are.',
        'Shared identity changes behaviour in measurable ways. In one study, students [[primed|priming]] to share an identity stayed closer together and moved differently from an ordinary pedestrian crowd.',
      ],
      analogy: 'It’s like putting on a team scarf over your coat. You’re still wearing your own clothes, but the scarf tells you, and others, which side you’re on today.',
      visual: { panel: 0, caption: 'Separate groups gathered around their own tables: people together, organised by shared purpose.' },
      sources: [{ label: 'Templeton, Drury & Philippides (2018), Walking together', url: 'https://doi.org/10.1098/rsos.180172' }],
      example: {
        title: 'Platform versus stadium',
        steps: [
          { text: '**Platform:** hundreds of people, each with their own journey. Nobody thinks of the others as “us”. A physical crowd.' },
          { text: '**Stadium:** the same density of strangers, but they share colours, songs and a team. They see themselves as “we”.' },
          { text: 'Behaviour shifts with it: strangers share water, look out for each other, move together. That matches the walking study: shared identity changed how people moved.' },
          { text: 'On the train home, Ana is a nurse, a sister, a commuter again. The “we” was real and temporary.' },
        ],
      },
      check: {
        prompt: 'What turns the stadium gathering into a psychological crowd?',
        options: [
          { text: 'They see themselves as sharing a meaningful “we”.', correct: true, feedback: 'Right. A psychological crowd is defined by shared identity, not by size or density.' },
          { text: 'There are enough people packed closely together.', misconception: 'Crowd = density', feedback: 'The platform was just as crowded. Numbers and closeness make a physical crowd; a shared “we” is what makes a psychological one.' },
          { text: 'Everyone loses their individual identity and becomes part of one mind.', misconception: 'Crowds delete individuality', feedback: 'That is the old picture. The shared identity is layered over personal ones; Ana remains herself.' },
          { text: 'Everyone feels exactly the same emotions at the same time.', misconception: 'Crowd = identical feelings', feedback: 'Shared emotion can matter, but crowds aren’t unanimous. What defines a psychological crowd is a shared sense of “us”.' },
        ],
      },
      retry: {
        prompt: 'Students primed to share an identity were compared with an ordinary pedestrian crowd. What did researchers find?',
        options: [
          { text: 'They stayed closer together and moved differently.', correct: true, feedback: 'Yes. Shared identity showed up in physical behaviour, a sign that a psychological crowd is more than people in one place.' },
          { text: 'They behaved exactly like the pedestrians.', misconception: 'Identity has no effect on behaviour', feedback: 'The study found differences: the identity-sharing group stayed closer and moved differently.' },
          { text: 'They lost self-control and became disorderly.', misconception: 'Shared identity = loss of control', feedback: 'Nothing like that was found. Shared identity went with coordination, not disorder.' },
          { text: 'They split apart to avoid one another.', misconception: 'Reversing the finding', feedback: 'The opposite: they stayed closer together than the ordinary crowd.' },
        ],
      },
      trails: [
        {
          id: 'cr-we-panic',
          q: 'Do people in emergencies really panic and trample each other?',
          a: 'Less than the stereotype suggests. Drury, Cocking and Reicher interviewed 21 survivors of 11 emergencies. Survivors who felt a stronger shared identity with the crowd reported more solidarity and less “panic” behaviour, and that shared identity could arise from the shared experience of the emergency itself.',
          sources: [{ label: 'Drury, Cocking & Reicher (2009), crowd solidarity among emergency survivors', url: 'https://doi.org/10.1348/014466608X357893' }],
        },
        {
          id: 'cr-we-walking',
          q: 'What exactly changed in how the identity-sharing group walked?',
          a: 'Templeton and colleagues tracked 280 walking paths. Compared with an ordinary pedestrian crowd, the group primed to share an identity walked slower, walked further and stayed closer together. Even passers-by moved differently around them, which the authors say event safety planning and computer models of crowds should take into account.',
          sources: [{ label: 'Templeton, Drury & Philippides (2018), Walking together', url: 'https://doi.org/10.1098/rsos.180172' }],
        },
      ],
    },
    {
      id: 'cr-mob-myth',
      title: 'The “mad mob” idea, and what replaced it',
      takeaway: 'Le Bon claimed crowds dissolve judgement. Later work found people interpret each other, form shared rules and act through a “we”. Crowds aren’t automatically irrational, violent or anonymous.',
      hook: 'Ana’s uncle texts her: “Be careful. In a crowd people lose their minds and turn into a mob.” He says he read it in an old book on crowd psychology.',
      explain: [
        'In the late 19th century, Gustave **Le Bon** proposed that anonymity, suggestion and emotional “contagion” dissolve individual judgement, so a crowd acts as one. It captured fears of political upheaval, but lumped very different events together as one irrational mass.',
        'Later accounts pushed back. **[[Convergence|convergence-theory]]** theories noted that like-minded people gather together. **[[Emergent-norm|emergent-norm-theory]]** theory added that in uncertain situations people read one another and develop new shared rules.',
        'Modern **[[social-identity|social-identity]]** approaches go further: crowds act through a shared “we”.',
      ],
      sources: [{ label: 'Stott & Drury (2017), classical crowd psychology and the social identity approach', url: 'https://doi.org/10.1177/0963662516639872' }],
      activity: { id: 'theories', placement: 'before-explain' },
      example: {
        title: 'Answering Ana’s uncle',
        steps: [
          { text: 'His claim comes from the Le Bon tradition: crowds switch off judgement and anything can spread.' },
          { text: 'That idea grew out of fears of upheaval, and treated varied events as symptoms of one irrational mass.' },
          { text: 'Modern research rejects the idea that collective behaviour is always unanimous or violent.' },
          { text: 'Ana’s reply: “People don’t lose their minds. They act as part of a group, and that group has norms.”' },
        ],
      },
      check: {
        prompt: 'What’s the main problem with the claim that crowds make people “lose their minds”?',
        options: [
          { text: 'People keep interpreting and choosing; they act on shared norms.', correct: true, feedback: 'Right. Emergent-norm and social-identity approaches both describe active interpretation, not dissolved judgement.' },
          { text: 'Nothing; it is still the settled scientific view of how crowds work.', misconception: 'Le Bon is current science', feedback: 'Le Bon’s view was influential, but later research challenged the idea of a single irrational mass.' },
          { text: 'Crowds are always calm and peaceful, so it’s the reverse.', misconception: 'Crowds are always good', feedback: 'That over-corrects. Group norms aren’t necessarily wise or peaceful. The point is that crowds aren’t automatically irrational.' },
          { text: 'Crowds are just individuals; the group plays no part.', misconception: 'Crowds are mere collections', feedback: 'Shared identity does change behaviour, as the walking study showed. The group matters, just not by deleting judgement.' },
        ],
      },
      retry: {
        prompt: 'Which statement fits emergent-norm theory?',
        options: [
          { text: 'In uncertain situations, people read each other and form new rules.', correct: true, feedback: 'Yes. Emergent-norm theory sees crowd members as interpreting the situation together, not losing judgement.' },
          { text: 'Emotions spread through a crowd like a disease, wiping out reason.', misconception: 'Contagion view', feedback: 'That is Le Bon’s contagion idea, which emergent-norm theory challenged.' },
          { text: 'Crowds only form from people who already think alike.', misconception: 'Confusing it with convergence', feedback: 'That’s closer to convergence accounts. Emergent-norm theory is about new rules developing in the moment.' },
          { text: 'Anonymity makes every crowd violent, because nobody can be identified.', misconception: 'Anonymity explains everything', feedback: 'Anonymity was central to Le Bon’s account. Later theories rejected the idea that crowds are automatically violent.' },
        ],
      },
      trails: [
        {
          id: 'cr-mob-myth-the-crowd',
          q: 'What did Le Bon’s famous book actually argue?',
          a: 'In *The Crowd* (1895), Gustave Le Bon argued that people in a crowd lose much of their reasoning and independent judgement, becoming impulsive and easy to sway. He also discussed how leaders sway crowds, and claimed crowds shape beliefs and institutions. Academic crowd psychology has since largely replaced that picture with identity-based accounts.',
          sources: [{ label: 'Project Gutenberg, Le Bon, The Crowd: A Study of the Popular Mind', url: 'https://www.gutenberg.org/ebooks/445' }, { label: 'Stott & Drury (2017), classical crowd psychology and the social identity approach', url: 'https://doi.org/10.1177/0963662516639872' }],
        },
        {
          id: 'cr-mob-myth-why',
          q: 'Why did the “mad mob” idea catch on in the first place?',
          a: 'Stott and Drury argue that in the 19th century the crowd came to symbolise a fear of “mass society”, and classical crowd psychology was a product of those fears. It treated crowds as pathological and stripped them of context, which seemed to offer ruling elites a way to control them. They argue it survives in popular accounts of riots because it is ideological.',
          sources: [{ label: 'Stott & Drury (2017), classical crowd psychology and the social identity approach', url: 'https://doi.org/10.1177/0963662516639872' }],
        },
      ],
    },
    {
      id: 'cr-selective',
      title: 'Even disorder has limits',
      takeaway: 'Crowds act selectively: actions that fit the shared identity spread, others get rejected. Group norms aren’t necessarily wise or peaceful, but they aren’t random.',
      hook: 'Late in the match, a man near Ana throws a bottle towards the home families’ section. The fans around him don’t join in. They turn on him: “Not here. Not us.”',
      explain: [
        'In the social-identity view, people **selectively** follow actions that fit the shared identity and may reject those that don’t. The norms aren’t necessarily wise or peaceful; they’re contextual and can be contested.',
        'Stephen Reicher’s analysis of the 1980 St Pauls riot in Bristol found crowd actions aimed at police seen as hostile to the local community, rather than indiscriminate. Throwing stones at police was taken up; throwing one at a bus was criticised and didn’t spread.',
      ],
      sources: [{ label: 'Reicher (1984), The St. Pauls’ riot', url: 'https://doi.org/10.1002/ejsp.2420140102' }],
      example: {
        title: 'What St Pauls does and doesn’t show',
        steps: [
          { text: '**Shows:** even in a riot, actions had perceived targets, boundaries and limits, shaped by what the group took itself to be.' },
          { text: '**Does not show:** that everyone shared one motive.' },
          { text: '**Does not show:** that the violence was justified. Explaining behaviour isn’t excusing it.' },
          { text: 'Back at the match: the bottle clashed with “family-friendly”, so the crowd rejected it. Now try sorting a few more moments.' },
        ],
      },
      activity: { id: 'fits' },
      check: {
        prompt: 'In Reicher’s account of St Pauls, why did stones at a bus get criticised while stones at police were taken up?',
        options: [
          { text: 'Actions spread when they fit the group’s meaning; police were seen as hostile.', correct: true, feedback: 'Right. Even disorder had perceived targets and limits, shaped by what the group took itself to be.' },
          { text: 'By chance; in a riot, whichever action happens first tends to catch on.', misconception: 'Crowds are random', feedback: 'That is the “anything goes” picture the study challenged. The pattern of what spread and what didn’t was the point.' },
          { text: 'Because the violence against police was justified, and the crowd knew it.', misconception: 'Explaining = justifying', feedback: 'The study explains the pattern; it doesn’t justify the violence. Understanding why something happened isn’t approving it.' },
          { text: 'Because every person in the crowd shared exactly the same motive.', misconception: 'Crowds are unanimous', feedback: 'The account doesn’t claim one shared motive. It shows that group meanings shaped which actions spread.' },
        ],
      },
      retry: {
        prompt: 'A social-identity researcher is told, “Shared group norms always make crowds peaceful.” How would they respond?',
        options: [
          { text: 'Not always: norms can endorse harm too; they pattern action, not guarantee peace.', correct: true, feedback: 'Yes. Shared identity can support cooperation and solidarity, and it can also sharpen boundaries with an out-group.' },
          { text: 'Agreed; once people share an identity, they look after each other and stay peaceful.', misconception: 'Shared identity is always good', feedback: 'Group norms aren’t necessarily wise or peaceful. They’re contextual, and can guide harm as well as solidarity.' },
          { text: 'Norms play no part; crowds act on raw emotion.', misconception: 'Crowds are pure emotion', feedback: 'In this view emotion helps define what’s happening and what to do, alongside norms. It doesn’t replace them.' },
          { text: 'Crowds have no norms at all.', misconception: 'Crowds are normless', feedback: 'The whole account rests on crowds having norms: which is why some actions spread and others are rejected.' },
        ],
      },
      trails: [
        {
          id: 'cr-selective-deindividuation',
          q: 'Doesn’t anonymity in a crowd make people lose self-control?',
          a: 'That idea is called **deindividuation**: anonymity or immersion in a group supposedly reduces self-awareness and inner restraint. Reicher, Spears, Postmes and Kende argue that strong group identity instead makes behaviour follow the group’s norms. So the fix for harmful group behaviour is to change the norms, not to break the group into individuals.',
          sources: [{ label: 'APA Dictionary of Psychology, deindividuation', url: 'https://dictionary.apa.org/deindividuation' }, { label: 'Reicher, Spears, Postmes & Kende (2016), Disputing deindividuation', url: 'https://doi.org/10.1017/S0140525X15001491' }],
        },
        {
          id: 'cr-selective-tajfel',
          q: 'Where does the idea of social identity come from?',
          a: 'Mainly from **social identity theory**, proposed in 1979 by social psychologists Henri Tajfel and John Turner. It holds that the groups we belong to shape our self-concept and self-esteem, especially when we identify strongly with them. One consequence is that people tend to favour their own group over other groups.',
          sources: [{ label: 'APA Dictionary of Psychology, social identity theory', url: 'https://dictionary.apa.org/social-identity-theory' }],
        },
      ],
    },
    {
      id: 'cr-context',
      title: 'Ask what happened between the crowd and others',
      takeaway: 'Crowd behaviour depends on context, including how authorities treat the crowd. Ask: who is “we” here, which norms are emerging, and what happened between the crowd and authorities?',
      hook: 'After the whistle, police hold all the away fans in a pen for ninety minutes, pushing anyone who asks why. Ana notices the mood change: fans who were strangers start sticking together against the police.',
      explain: [
        'Authorities are part of the interaction. Treatment that people see as unfair can sometimes strengthen a shared identity and shift whom they trust, though this isn’t universal.',
        'Crowd research spans protests, sport, festivals, emergencies and online publics, so findings don’t automatically transfer between settings. Physical danger, density, infrastructure, prior organisation and individual differences matter too.',
        'Better than “the crowd made them do it” are three questions: **Who is “we” here? Which norms are emerging? What happened between the crowd and authorities?**',
      ],
      visual: { panel: 2, caption: 'A large crowd of distinct individuals coordinating: handing things on, holding a net together.' },
      sources: [
        { label: 'Spears (2021), Social influence and group identity', url: 'https://doi.org/10.1146/annurev-psych-070620-111818' },
        { label: 'da Costa et al. (2023), review of collective behaviour studies', url: 'https://doi.org/10.3389/fpsyg.2023.1096877' },
      ],
      example: {
        title: 'Ana runs the three questions',
        steps: [
          { text: '**Who is “we”?** Before, “we” meant fellow supporters. In the pen, it’s starting to mean “us, against the police”.' },
          { text: '**Which norms are emerging?** “Stick together” and “don’t trust the police” are gaining ground.' },
          { text: '**What happened with authorities?** Fans felt they were treated unfairly, all at once, whatever they’d done. That can strengthen a shared identity, though not always.' },
          { text: 'None of this proves what happens next. It explains far more than “the mob turned”.' },
        ],
      },
      check: {
        prompt: 'A news report says: “The away fans became hostile because crowds are naturally aggressive.” What would a researcher ask first?',
        options: [
          { text: 'What happened between fans and police, and how it changed “us”?', correct: true, feedback: 'Right. The interaction with authorities, and the identity and norms that emerged, explain more than a supposed crowd trait.' },
          { text: 'Nothing; crowds are naturally aggressive, so that explains it.', misconception: 'Aggression is a crowd trait', feedback: 'Research rejects the idea that collective behaviour is always violent. Crowd behaviour depends on context.' },
          { text: 'How many fans were there? Bigger crowds are always more hostile.', misconception: 'Size explains behaviour', feedback: 'Density and size can matter, but they don’t explain a change in mood on their own. What happened, and how it was interpreted, matters more.' },
          { text: 'Were the fans individually aggressive people?', misconception: 'Only personality matters', feedback: 'Individual differences matter, but a change in mood across strangers points to the shared situation: the interaction and its meaning.' },
        ],
      },
      retry: {
        prompt: 'A study of football crowds finds a pattern. Why be cautious about applying it to an emergency evacuation?',
        options: [
          { text: 'Settings differ in danger, density and organisation; findings don’t automatically transfer.', correct: true, feedback: 'Yes. Crowd research spans very different settings, and generalising across them needs its own evidence.' },
          { text: 'No need for caution; all crowds follow the same basic psychology whatever the setting.', misconception: 'All crowds are alike', feedback: 'Protests, sport, festivals, emergencies and online publics differ. One setting can illuminate another but doesn’t prove it.' },
          { text: 'Because football crowds are irrational and evacuations aren’t.', misconception: 'Some crowds are inherently irrational', feedback: 'The caution isn’t about rationality. It’s that physical danger, density and organisation can change what happens.' },
          { text: 'Because crowd research has found nothing reliable.', misconception: 'Crowd research is worthless', feedback: 'It has found a lot, such as selective action and the role of identity. The limit is how far a finding stretches.' },
        ],
      },
      trails: [
        {
          id: 'cr-context-esim',
          q: 'How can the way police act change a crowd’s identity?',
          a: 'Drury and Reicher studied an environmental protest where some crowd members became radicalised. Police treated the whole crowd according to their own view of it, which put protesters into an unexpected relationship with them and changed how they saw themselves. This supports the **elaborated social identity model** of crowd behaviour, which treats crowd events as developing interactions between groups.',
          sources: [{ label: 'Drury & Reicher (2000), Collective action and psychological change', url: 'https://doi.org/10.1348/014466600164642' }],
        },
        {
          id: 'cr-context-euro2004',
          q: 'What happened with England football fans at Euro 2004?',
          a: 'Stott and colleagues studied England fans at the 2004 European Championships in Portugal, given the group’s violent reputation. In match cities, potential violence was undermined by fans “self-policing” or by well-targeted police action, while two riots happened in the Algarve. Fans’ accounts suggested different styles of policing brought out different ideas of proper behaviour.',
          sources: [{ label: 'Stott, Adang, Livingstone & Schreiber (2006), England fans at Euro2004', url: 'https://doi.org/10.1002/ejsp.338' }],
        },
      ],
    },
  ],
  transfer: {
    intro: 'A new situation, no football. Thousands join a peaceful march for cleaner rivers. Midway, three people start smashing a bank’s window. Marchers around them shout “Not in our name!” and stewards move them away.',
    check: {
      prompt: 'Which explanation fits a social-identity account best?',
      options: [
        { text: 'Its shared identity has peaceful norms; the smashing clashed, so others rejected it.', correct: true, feedback: 'Right. Crowds act selectively, taking up actions that fit “us” and rejecting those that don’t, as at St Pauls and Ana’s match.' },
        { text: 'The marchers had lost their judgement, so it was luck the smashing didn’t spread.', misconception: 'Crowds dissolve judgement', feedback: 'People shouting “not in our name” are clearly judging. The response follows the group’s norms, not luck.' },
        { text: 'Crowds are always peaceful, so nothing needs explaining.', misconception: 'Crowds are always good', feedback: 'Something happened that needs explaining. Norms can be peaceful or not; here they were peaceful, and that shaped the response.' },
        { text: 'Emotional contagion should have made everyone join in.', misconception: 'Contagion view', feedback: 'That’s Le Bon’s prediction, and it failed here. People selectively followed actions that fit their shared identity.' },
      ],
    },
    retry: {
      prompt: 'A headline reads: “Festival crowd turns into a mob.” What should you look for before accepting it?',
      options: [
        { text: 'Who “we” was, which norms emerged, and what happened with authorities.', correct: true, feedback: 'Yes. Those three questions explain more than “the crowd made them do it”.' },
        { text: 'Nothing; crowds naturally turn into mobs.', misconception: 'Crowds naturally become mobs', feedback: 'That’s the old Le Bon picture. Research finds crowd behaviour is shaped by identity, norms and context.' },
        { text: 'Only how many people attended.', misconception: 'Size explains behaviour', feedback: 'Size and density matter, but alone they don’t tell you what happened or why.' },
        { text: 'Whether the attendees were mostly young, since young people are more irrational in groups.', misconception: 'Blaming a type of person', feedback: 'That swaps one blanket claim for another. Look at the situation, the identity and the interaction instead.' },
      ],
    },
  },
  recap: 'Crowds don’t switch off judgement: people act through a shared “we”, taking up actions that fit its norms and rejecting others, and context, including how authorities act, shapes which identity and norms take hold.',
};

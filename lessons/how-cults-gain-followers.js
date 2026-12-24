// Lesson: how-cults-gain-followers. Schema: lesson-data.js. Registers into window.lessonData (initialised there).
window.lessonData['how-cults-gain-followers'] = {
  title: 'How high-control groups draw people in',
  minutes: 12,
  scenario: {
    name: 'Eli and the Open Table',
    setup: 'Eli, 26, has just moved to a new city for work, weeks after a breakup. He knows nobody. A friendly colleague, Jess, invites him to Sunday dinner with a community called the Open Table. Eli, Jess and the Open Table are made up; the research and the historical case are real.',
  },
  interactives: {
    signs: {
      type: 'sorter',
      prompt: 'Eli’s sister sends him a list of things she’s heard about the Open Table. Sort each one: is it a **high-control practice**, or **not by itself a warning sign**?',
      buckets: [
        { id: 'not', label: 'Not by itself a warning sign' },
        { id: 'control', label: 'High-control warning sign' },
      ],
      items: [
        { id: 'belief', text: 'They believe in reincarnation, which Eli’s family finds strange.', bucket: 'not', why: 'Unusual beliefs alone don’t make a group high-control. Look at practices and their effects, not at how unfamiliar the ideas are.' },
        { id: 'critics', text: 'Members are told not to read anything critical of the leader.', bucket: 'control', why: 'That restricts information. Fewer outside perspectives means fewer ways to check the group’s claims.' },
        { id: 'new', text: 'The group was only founded six years ago.', bucket: 'not', why: 'Newness alone doesn’t signal control. Every established faith was new once.' },
        { id: 'question', text: 'The leader’s decisions can’t be questioned, and the rules don’t apply to him.', bucket: 'control', why: 'Unquestionable claims and unevenly applied rules are where authority becomes concerning.' },
        { id: 'worship', text: 'Members meditate and sing together for two hours every morning.', bucket: 'not', why: 'Intense worship alone isn’t evidence of control. What matters is whether people are free to step back without penalty.' },
        { id: 'leave', text: 'Anyone who leaves is cut off by every friend they had inside.', bucket: 'control', why: 'That is a penalty that makes leaving socially costly, a concrete constraint on choice.' },
        { id: 'minority', text: 'It’s a small minority faith in this country.', bucket: 'not', why: 'Minority status says nothing about practices. Treating unfamiliar faith as dangerous is exactly the trap.' },
        { id: 'report', text: 'Members are asked to report any doubts a fellow member mentions.', bucket: 'control', why: 'Surveillance and penalties for dissent are concrete behaviours that constrain choices.' },
      ],
      observe: 'The warning signs are all about **practices**: control over information, relationships, dissent and leaving. Beliefs, newness, minority status and intensity of worship, on their own, told you nothing.',
      note: 'Illustrative list. The distinction between beliefs and high-control practices comes from the source material.',
    },
    path: {
      type: 'stepper',
      prompt: 'Follow Eli over nine months. At each step, choose what he does. Reach at least two different endings and notice where the exits are.',
      start: 'm1',
      nodes: {
        m1: {
          text: '**Month 1.** Sunday dinner is warm and noisy. People remember his name, and one helps him find a cheaper flat.',
          choices: [
            { label: 'Go back next week, and the week after', to: 'm3' },
            { label: 'Enjoy it now and then, alongside other things', to: 'end-ordinary' },
          ],
        },
        m3: {
          text: '**Month 3.** Eli goes three nights a week. His closest friends here are members. He’s asked to run the welcome table, and catches himself using the group’s phrases.',
          choices: [
            { label: 'Take on the role', to: 'm6' },
            { label: 'Keep the friends, turn down the role', to: 'end-ordinary' },
          ],
        },
        m6: {
          text: '**Month 6.** A leader says Eli’s old friends “don’t understand the work” and outside news is “negative noise”. A weekend retreat clashes with his sister’s visit.',
          choices: [
            { label: 'Skip his sister. The retreat matters more', to: 'm9' },
            { label: 'See his sister and talk it over with her', to: 'end-outside' },
          ],
        },
        m9: {
          text: '**Month 9.** Most of Eli’s friends, his weekends and some savings are tied up in the group. When he questions a rule, he’s told doubters “aren’t really one of us”.',
          choices: [
            { label: 'Keep quiet and stay', to: 'end-costly' },
            { label: 'Quietly get back in touch with an old friend', to: 'end-late' },
          ],
        },
        'end-ordinary': {
          text: '**A community, in proportion.** Eli enjoys the dinners and the friendships. Finding belonging after a move is ordinary, and nothing so far restricts his relationships, information or choices.',
        },
        'end-outside': {
          text: '**An outside view kept.** His sister asks good questions. Eli notices that discouraging outside friends and information is a practice worth watching, and decides his involvement on his own terms.',
        },
        'end-costly': {
          text: '**Leaving now looks costly.** Not because Eli is foolish. His friends, time, money and sense of self are tied up in the group, and doubt is punished. That’s how exit costs build, one ordinary step at a time.',
        },
        'end-late': {
          text: '**A harder exit, still possible.** An outside friend gives Eli another perspective to compare the group’s claims against. Leaving will cost him friendships, which is exactly what makes it hard.',
        },
      },
      minEndings: 2,
      observe: 'No single step looked like “joining a cult”. Friendship, a role and shared language are ordinary. The turn came when the group began **narrowing his outside relationships and information** and **punishing doubt**. The early exits were the cheapest.',
      note: 'An illustrative path, not a real case. Real routes in vary and there is no single pathway.',
    },
  },
  glossary: {
    brainwashing: { term: 'Brainwashing', def: 'A word popularised in 1950 by the journalist Edward Hunter, adapted from a Chinese phrase meaning “to wash the brain”, for supposed techniques that destroy a person’s beliefs and substitute new ones.', source: { label: 'Daniel Pick, “The history of brainwashing” (Wellcome Collection)', url: 'https://wellcomecollection.org/articles/YrwNbxEAACcALMB0' } },
    'free-will': { term: 'Free will', def: 'Philosophers’ name for a significant kind of control over one’s own actions, the kind that makes a choice genuinely up to you. What it requires has been debated for some two thousand years.', source: { label: 'Stanford Encyclopedia of Philosophy, Free Will', url: 'https://plato.stanford.edu/entries/freewill/' } },
    coercion: { term: 'Coercion', def: 'Getting someone to do, or not do, something through pressure such as force or threats. It is usually thought to reduce the person’s freedom and responsibility, though philosophers dispute exactly what counts.', source: { label: 'Stanford Encyclopedia of Philosophy, Coercion', url: 'https://plato.stanford.edu/entries/coercion/' } },
    'charismatic-authority': { term: 'Charismatic authority', def: 'Sociologist Max Weber’s term for authority resting on followers’ belief in a leader’s exceptional personal qualities, rather than on tradition or formal rules. The charisma is attributed to the leader by followers.', source: { label: 'Stanford Encyclopedia of Philosophy, Max Weber', url: 'https://plato.stanford.edu/entries/weber/' } },
    guyana: { term: 'Guyana', def: 'A small country in South America. Peoples Temple moved there in the mid-1970s to build an agricultural settlement, Jonestown, in a remote area.', source: { label: 'Jonestown Institute (SDSU), Frequently Asked Questions', url: 'https://jonestown.sdsu.edu/?p=35361' } },
  },
  concepts: [
    {
      id: 'cu-define',
      title: 'Judge practices, not beliefs',
      takeaway: '“Cult” is a contested, often insulting label. A more precise idea is a high-control group: unusual control over relationships, information, time or choices, often without accountability.',
      hook: 'Eli mentions the Open Table on a call. His sister laughs: “Reincarnation and morning chanting? That’s a cult.” Eli isn’t sure what that word is supposed to mean.',
      predict: {
        prompt: 'Quick guess (no score): what should decide whether a group is worrying?',
        options: ['How strange its beliefs sound', 'How it treats members’ relationships, information and choices', 'How new or small it is'],
        reveal: 'The second. Unusual beliefs, minority status, intense worship or newness alone don’t make a group high-control. What matters is practices and their effects.',
      },
      explain: [
        '“Cult” has no universally accepted definition, and it is often used as an insult for unfamiliar or unpopular religions.',
        'A more precise term is a **high-control group**: one exercising unusually high control over members’ **relationships, information, time or choices**, often without accountability.',
        'So judge **practices**, not beliefs. Unusual beliefs, minority status, intense worship or newness, on their own, don’t make a group high-control.',
      ],
      sources: [{ label: 'Pierre (2025), “Cults of Personality”', url: 'https://doi.org/10.1017/9781009280099.004' }],
      example: {
        title: 'Rephrasing his sister’s worry',
        steps: [
          { text: '**Her evidence:** reincarnation and morning chanting. Those are beliefs and worship practices; on their own they say nothing about control.' },
          { text: '**Better questions:** Are members free to keep outside friends? To read what they like? To question leaders? To leave without punishment?' },
          { text: 'Those questions apply equally to a famous old church, a new movement or a secular group. That fairness is the point.' },
          { text: 'Now sort the rumours she sent him.' },
        ],
      },
      trails: [
        {
          id: 'cu-define-nrm',
          q: 'Why do many scholars say “new religious movement” instead of “cult”?',
          a: 'Because “cult” carries a value judgement: religious-studies scholar Rebecca Moore notes it is usually reserved for religions we disapprove of, so scholars looked for more neutral terms. “New religious movement” has its own problems. Newness depends on where you stand: the Hare Krishnas were new to the United States in the 1960s but drew on a long tradition in India. Moore prefers simply naming a group and calling it a religion.',
          sources: [{ label: 'Moore, “Cult, New Religious Movement, or Minority Religion?” (Jonestown Institute)', url: 'https://jonestown.sdsu.edu/?p=81676' }],
        },
        {
          id: 'cu-define-inform',
          q: 'Is there anywhere to get balanced information about a particular group?',
          a: 'In the UK, **Inform**, an independent educational charity founded by sociologist Eileen Barker, shares evidence-based information on minority religions and sects. It prefers not to call any group a “cult”, since such labels often say more about the speaker than the movement. Instead it reports specific, checkable facts about what a group believes and does, without denying that some groups cause harm.',
          sources: [{ label: 'Inform, About us', url: 'https://inform.ac/about-us/' }, { label: 'Inform, “Cult”', url: 'https://inform.ac/cult/' }],
        },
      ],
      activity: { id: 'signs' },
      check: {
        prompt: 'Which fact about the Open Table would most suggest it’s a high-control group?',
        options: [
          { text: 'Members who question the leader are shunned.', correct: true, feedback: 'Right. A penalty for dissent is a concrete practice that constrains choice. That’s the kind of evidence that matters.' },
          { text: 'Its beliefs about the afterlife are very unusual.', misconception: 'Unusual beliefs = high control', feedback: 'Tempting, because unfamiliar ideas can feel threatening. But unusual beliefs alone don’t make a group high-control; practices do.' },
          { text: 'It’s much newer and smaller than the big religions.', misconception: 'New or minority = dangerous', feedback: 'Newness and minority status say nothing about how members are treated. Many small, new groups are not high-control.' },
          { text: 'Members spend a lot of time worshipping together.', misconception: 'Intense devotion = control', feedback: 'Intense worship, on its own, isn’t control. The question is whether members can step back without penalty.' },
        ],
      },
      retry: {
        prompt: 'Why do careful researchers often prefer “high-control group” to “cult”?',
        options: [
          { text: '“Cult” is often an insult; “high-control” names practices you can check.', correct: true, feedback: 'Yes. Describing the evidence, such as control over information and relationships, is more precise and fairer than a pejorative label.' },
          { text: 'Because cults don’t exist, so there’s nothing to describe.', misconception: 'Coercion never happens', feedback: 'Coercion and abuse do happen in some groups. The aim is to describe them precisely, not to deny them.' },
          { text: 'Because “cult” means a group with strange beliefs, which is the real problem.', misconception: 'Beliefs are the problem', feedback: 'That is exactly the use researchers avoid. Strange beliefs aren’t the problem; controlling practices can be.' },
          { text: 'To sound more scientific, though it means the same.', misconception: 'Just a fancier word', feedback: 'It doesn’t mean the same. “High-control” shifts attention from beliefs and reputation to observable practices.' },
        ],
      },
    },
    {
      id: 'cu-belonging',
      title: 'People join people',
      takeaway: 'Joining usually runs through social ties and real benefits: friendship, help, purpose. A life transition can make community more valuable; it isn’t proof of gullibility.',
      hook: 'Eli didn’t go to the Open Table for its ideas. He went because Jess asked, because he was lonely, and because the food was good. By week three, he had friends there.',
      explain: [
        'Joining is rarely explained by personal “weakness”. A group may offer real **friendship, help, purpose** or a valued role.',
        'Lofland and Stark’s influential study of a small religious movement linked conversion to **social ties** with members and intensive interaction, not just an ideological pitch. A separate study of three radical groups found interpersonal networks were central, while noting that ties also help people join conventional faiths.',
        'A move, bereavement or loneliness can make community especially valuable. That is **context**, not gullibility.',
      ],
      visual: { panel: 0, caption: 'A newcomer walks into a loose, open web of people: belonging that starts through connections.' },
      sources: [
        { label: 'Lofland & Stark (1965), “Becoming a World-Saver”', url: 'https://doi.org/10.2307/2090965' },
        { label: 'Stark & Bainbridge (1980), “Networks of Faith”', url: 'https://doi.org/10.1086/227169' },
      ],
      example: {
        title: 'How Eli actually got involved',
        steps: [
          { text: '**A tie:** a colleague he liked invited him. The route in was a person, not a leaflet.' },
          { text: '**Intensive interaction:** dinners, then a weekly group, then helping move someone’s furniture. Time together built friendships.' },
          { text: '**Real benefits:** a cheaper flat, people who noticed when he was low, something to belong to.' },
          { text: '**Context:** he’d just moved and broken up. That made community valuable to him; it doesn’t make him foolish.' },
        ],
      },
      trails: [
        {
          id: 'cu-belonging-most-dont-join',
          q: 'Do most people who go to a group’s recruitment events end up joining?',
          a: 'Usually not, at least in the best-known study. Sociologist Eileen Barker followed more than a thousand people who attended Unification Church workshops: about **ninety per cent** went back to life outside the movement. Most of those who did join later left of their own free will, without deprogrammers. That pattern is hard to square with an irresistible recruitment technique.',
          sources: [{ label: 'Barker (2006), “In God’s Name”, Scripta Instituti Donneriani Aboensis', url: 'https://journal.fi/scripta/article/view/67297' }],
        },
        {
          id: 'cu-belonging-who-joins',
          q: 'Were the people who joined unusually weak or suggestible?',
          a: 'Not in Barker’s study. Comparing joiners with non-joiners, and with similar young people who never went near the movement, she found converts were disproportionately white, middle-class youth with idealistic hopes of making the world better, often looking for a religious answer to its problems. That is one movement in one era, so it isn’t a universal profile.',
          sources: [{ label: 'Barker (2006), “In God’s Name”, Scripta Instituti Donneriani Aboensis', url: 'https://journal.fi/scripta/article/view/67297' }],
        },
      ],
      check: {
        prompt: 'According to the research, what most often draws people into groups like the Open Table?',
        options: [
          { text: 'Social ties with members and lots of time together.', correct: true, feedback: 'Right. Networks and relationships were central in the studies, more than an ideological pitch on its own.' },
          { text: 'A persuasive ideology that convinces people on first hearing.', misconception: 'People join for the ideas', feedback: 'The ideas matter to some, but Lofland and Stark linked conversion to social ties and interaction, not just the pitch.' },
          { text: 'Personal weakness or low intelligence that makes some people easy to recruit.', misconception: 'Only gullible people join', feedback: 'Joining is rarely explained by weakness. People join for friendship, help, purpose or a role, and some are going through ordinary life changes.' },
          { text: 'Mysterious mind-control techniques used on strangers.', misconception: 'Recruitment = mind control', feedback: 'The documented route is far more ordinary: people inviting friends and relatives, and relationships deepening over time.' },
        ],
      },
      retry: {
        prompt: 'Eli joined a few weeks after moving and a breakup. What’s the fairest way to describe the role of that timing?',
        options: [
          { text: 'It’s context that made community more valuable, not proof of gullibility.', correct: true, feedback: 'Yes. Life transitions can raise the value of belonging. People make choices within their circumstances.' },
          { text: 'It proves he was vulnerable and easily fooled.', misconception: 'Transition = gullibility', feedback: 'A transition is context, not a verdict on someone’s judgement. Many people seek community after a move.' },
          { text: 'It’s irrelevant; timing never affects who joins groups.', misconception: 'Context doesn’t matter', feedback: 'It isn’t irrelevant: a move or loneliness can make a community more valuable. It just isn’t evidence of weakness.' },
          { text: 'It means the group spotted his situation and targeted him with special techniques.', misconception: 'Recruitment = mind control', feedback: 'Nothing here suggests special techniques. A colleague invited a lonely newcomer to dinner, which is how many people join anything.' },
        ],
      },
    },
    {
      id: 'cu-gradual',
      title: 'Commitment deepens in steps',
      takeaway: 'Involvement can deepen gradually. If a group narrows outside relationships and information, members have fewer perspectives to check claims, and leaving becomes costly.',
      hook: 'Six months in, a leader tells Eli his old friends “don’t understand the work”. A weekend retreat now clashes with his sister’s visit. When did it start to feel like this?',
      explain: [
        'Commitment can deepen in stages: attending, making friends, taking on responsibilities, adopting group language, investing more time. Each step makes the community a bigger part of someone’s identity.',
        'If the group increasingly **discourages outside relationships or information**, members have fewer trusted perspectives to compare its claims with. That can reinforce “us and them” and make **leaving socially costly**.',
        'Time, money, status and relationships can become reasons to stay, or costs of leaving, without members consciously calculating it.',
      ],
      visual: { panel: 2, caption: 'Later: the paths now run through a bright central figure, and the routes outward have faded.' },
      sources: [{ label: 'Potz (2022), costly commitments', url: 'https://academic.oup.com/jaar/article/90/3/599/7049418' }],
      example: {
        title: 'Eli’s steps so far',
        steps: [
          { text: '**Attending → friends → a role → group language.** Each is ordinary, and each ties Eli a little more closely to the group.' },
          { text: '**The narrowing:** old friends are “outsiders”, outside news is “noise”. His sources of other perspectives shrink.' },
          { text: '**The costs:** his weekends, friendships and status are now inside the group. Leaving would mean losing them.' },
          { text: 'Notice that the turn wasn’t the commitment itself. It was the **narrowing**. Now walk the path yourself.' },
        ],
      },
      trails: [
        {
          id: 'cu-gradual-foot-in-door',
          q: 'Is this like the “foot-in-the-door” effect psychologists talk about?',
          a: 'It’s a related idea. In Freedman and Fraser’s 1966 experiments, people who first agreed to a small request were far more likely to agree to a bigger one: over 55% accepted a large lawn sign, against fewer than 20% asked cold. The authors suggested people may come to see themselves as “the kind of person who does this sort of thing”. These were doorstep requests, not group membership, so it’s an analogy.',
          sources: [{ label: 'Freedman & Fraser (1966), “Compliance without pressure” (copy, MIT)', url: 'https://web.mit.edu/curhan/www/docs/Articles/15341_Readings/Influence_Compliance/Freedman_Fraser_Foot-in-the-door.pdf' }, { label: 'Freedman & Fraser (1966), Journal of Personality and Social Psychology', url: 'https://doi.org/10.1037/h0023552' }],
        },
        {
          id: 'cu-gradual-costly',
          q: 'Why would a group ask members for costly sacrifices?',
          a: 'One answer is **costly signalling theory**: burdensome practices, such as time-consuming rituals, celibacy or strict rules, are hard-to-fake signs of commitment. They can help a group weed out free riders and build trust. Studies of American religious communes link more demanding requirements with longer-lasting communities, though scholars still debate exactly why.',
          sources: [{ label: 'Potz (2022), “Costly Commitments ‘Under His Eye’”', url: 'https://academic.oup.com/jaar/article/90/3/599/7049418' }],
        },
        {
          id: 'cu-gradual-support',
          q: 'How can I support a friend who’s getting drawn into a group like this?',
          a: 'Inform, a UK charity that studies minority religions, suggests **staying in touch**, listening to how they see things, and raising concerns supportively rather than confrontationally. Respect their right to choose, and let them know you haven’t rejected them. If you have good grounds to think someone is in danger or a crime is happening, contact the police or social services; Inform warns against trying to remove anyone by force.',
          sources: [{ label: 'Inform, Guidelines for friends and family', url: 'https://inform.ac/guidelines-for-friends-family/' }],
        },
      ],
      activity: { id: 'path' },
      check: {
        prompt: 'In Eli’s story, what changed ordinary commitment into something more concerning?',
        options: [
          { text: 'The group began narrowing his outside ties and punishing doubt.', correct: true, feedback: 'Right. Commitment alone is ordinary. Narrowing outside perspectives and penalising dissent are the practices that constrain choice.' },
          { text: 'He took on a role and started using the group’s phrases.', misconception: 'Commitment itself is the warning sign', feedback: 'Taking a role and sharing a vocabulary happen in clubs, teams and faiths everywhere. The concern began with the narrowing of outside ties.' },
          { text: 'He went to dinner more than once.', misconception: 'Any involvement is dangerous', feedback: 'Repeat visits are how any community forms. Nothing about returning restricts his relationships or choices.' },
          { text: 'Nothing; it’s all his choice, so it can’t be concerning.', misconception: 'Choice rules out pressure', feedback: 'Choices are made within contexts. When outside perspectives shrink and doubt is punished, the options that seem available shrink too.' },
        ],
      },
      retry: {
        prompt: 'Why might leaving feel so hard for Eli by month nine, even with no locked doors?',
        options: [
          { text: 'His friends, time, money and identity are tied up in the group.', correct: true, feedback: 'Yes. Exit costs are often social: relationships and identity, not physical barriers.' },
          { text: 'He must have been hypnotised or conditioned into staying by the leaders.', misconception: 'Brainwashing explains staying', feedback: 'No hypnosis needed. Ordinary costs, such as losing friends and a way of life, explain why leaving is hard.' },
          { text: 'It isn’t really hard; with no locked doors, anyone can simply walk away.', misconception: 'Leaving is costless', feedback: 'Physically, yes. But losing nearly all your friends and your routine at once is a real cost, which is why it feels hard.' },
          { text: 'Because he secretly agrees with every belief.', misconception: 'Staying = full belief', feedback: 'People can stay with doubts. Relationships, time and status can keep someone in a group whatever they privately think.' },
        ],
      },
    },
    {
      id: 'cu-not-brainwashing',
      title: 'Why “brainwashing” explains too little',
      takeaway: '“Brainwashing” is too simple: it erases members’ agency and varied reasons. Focus on concrete behaviours, like isolation, threats, deception, surveillance and penalties for dissent.',
      hook: 'Eli’s sister, worried now, says: “They’ve brainwashed you.” Eli feels insulted. He chose to go, and the friends are real. Is she right, wrong, or asking the wrong question?',
      explain: [
        '“[[Brainwashing|brainwashing]]” suggests a mysterious technique that switches off independent thought. A 2025 review says proposed mind-control mechanisms haven’t been convincingly validated, and cautions against assuming loss of [[free will]] from membership alone.',
        'That doesn’t mean [[coercion]] never happens. **Isolation, threats, deception, surveillance and penalties for dissent** are concrete behaviours that can constrain choices.',
        '[[Charismatic authority|charismatic-authority]] is also relational: followers’ recognition helps make a leader seem exceptional.',
      ],
      sources: [
        { label: 'Pierre (2025), “Cults of Personality”', url: 'https://doi.org/10.1017/9781009280099.004' },
        { label: 'Maaga (1998), “Three Groups in One”', url: 'https://jonestown.sdsu.edu/?page_id=16596' },
        { label: 'Moore (2022), Peoples Temple and Jonestown', url: 'https://doi.org/10.1017/9781009032025' },
      ],
      example: {
        title: 'A documented case: Peoples Temple',
        steps: [
          { text: 'Members didn’t join for one reason. In Indiana, the church offered healing services, free meals and care for older people.' },
          { text: 'In California it drew people through an interracial congregation, social activism and community support. Members often invited relatives and friends.' },
          { text: 'After the move to [[Guyana|guyana]], geographic isolation created more distance from outside society.' },
          { text: 'The lesson scholars draw: genuine community benefits can coexist with increasing control. It is not a story of foolish or hypnotised followers.' },
        ],
      },
      trails: [
        {
          id: 'cu-not-brainwashing-word',
          q: 'Where did the word “brainwashing” come from?',
          a: 'It was popularised in September 1950, early in the Korean War, by the journalist Edward Hunter in a *Miami News* article about China’s Communist Party. He adapted a common Chinese phrase, *xǐ nǎo*, “to wash the brain”. Historian Daniel Pick notes that Hunter’s accounts made the idea sound frightening while staying vague about any actual science.',
          sources: [{ label: 'Daniel Pick, “The history of brainwashing” (Wellcome Collection)', url: 'https://wellcomecollection.org/articles/YrwNbxEAACcALMB0' }],
        },
        {
          id: 'cu-not-brainwashing-jonestown',
          q: 'What happened at Jonestown in November 1978?',
          a: 'On 18 November 1978, US Congressman Leo Ryan and four others were killed at a jungle airstrip in Guyana. Then some 900 men, women and children at Peoples Temple’s Jonestown settlement died, in deaths involving fruit punch laced with cyanide and tranquillisers. The Jonestown archive counts 918 deaths that day, which scholars describe as mass murders and suicides.',
          sources: [{ label: 'Jonestown Institute (SDSU), Frequently Asked Questions', url: 'https://jonestown.sdsu.edu/?p=35361' }, { label: 'Jonestown Institute (SDSU), the final death toll', url: 'https://jonestown.sdsu.edu/?p=68414' }],
        },
        {
          id: 'cu-not-brainwashing-debate',
          q: 'Do all researchers reject the idea of brainwashing?',
          a: 'Not entirely. Sociologist Eileen Barker writes that most scholars argue against it as an explanation, seeing it as a metaphor for distaste at a conversion rather than an account of how it happened. She stresses that people can still be strongly influenced by others. And the idea hasn’t vanished: a 2025 clinical guide still reviews claims about leaders using “brainwashing”, “mind control” or “coercive persuasion”.',
          sources: [{ label: 'Barker (2006), “In God’s Name”, Scripta Instituti Donneriani Aboensis', url: 'https://journal.fi/scripta/article/view/67297' }, { label: 'Pierre (2025), “Cults of Personality”', url: 'https://doi.org/10.1017/9781009280099.004' }],
        },
      ],
      check: {
        prompt: 'What’s the main problem with explaining Eli’s involvement as “brainwashing”?',
        options: [
          { text: 'It denies his agency and hides the specific pressures you could check.', correct: true, feedback: 'Right. Naming concrete behaviours, like discouraging outside contact or punishing doubt, explains more and respects his agency.' },
          { text: 'Nothing; brainwashing is a well-established technique.', misconception: 'Brainwashing is validated', feedback: 'Proposed mind-control mechanisms haven’t been convincingly validated. The one-word explanation hides more than it reveals.' },
          { text: 'It wrongly suggests the group could ever pressure anyone.', misconception: 'Coercion never happens', feedback: 'Groups can pressure and coerce. Rejecting “brainwashing” means describing that pressure concretely, not denying it.' },
          { text: 'It’s too kind to Eli; the honest explanation is that he was simply foolish.', misconception: 'Blaming members', feedback: 'That swaps one simplification for another. Eli joined for friendship and help, and members shouldn’t be blamed for harm done to them.' },
        ],
      },
      retry: {
        prompt: 'What does the Peoples Temple history best show, according to the scholars cited?',
        options: [
          { text: 'Real benefits, like meals and care, can coexist with growing control.', correct: true, feedback: 'Yes. People were drawn by genuine benefits and relationships; isolation and control grew alongside them.' },
          { text: 'Its members were foolish or hypnotised, which is why they stayed.', misconception: 'Followers are foolish', feedback: 'That’s the story the scholars reject. Members joined for varied, understandable reasons.' },
          { text: 'Every new or minority religious group will end the same way.', misconception: 'One case is a template', feedback: 'It’s a specific documented case. Treating it as a template for all new or minority movements is unfair and unsupported.' },
          { text: 'Everyone joined for the same reason: the leader’s charisma.', misconception: 'One route in', feedback: 'The group drew people for different reasons in different places: healing services, meals, an interracial congregation, activism.' },
        ],
      },
    },
  ],
  transfer: {
    intro: 'A new situation. Your friend Zoe has joined an intense running club. She trains five mornings a week, talks about “the crew” constantly, and has started using its slogans.',
    check: {
      prompt: 'Which question would best tell you whether Zoe’s club is high-control rather than just intense?',
      options: [
        { text: 'Can she keep outside friends, question coaches, and leave without penalty?', correct: true, feedback: 'Right. Concrete constraints on relationships, dissent and leaving are what separate high control from strong commitment.' },
        { text: 'How many hours a week does she spend there?', misconception: 'Intensity = control', feedback: 'Lots of time signals commitment, not necessarily control. The question is whether she’s free to step back.' },
        { text: 'Are its slogans and rituals a bit odd?', misconception: 'Strangeness = control', feedback: 'Shared language and rituals are common in clubs and faiths. Oddness isn’t evidence of control.' },
        { text: 'Is she the kind of person who gets fooled easily by confident groups?', misconception: 'Only gullible people join', feedback: 'That focuses on her supposed weakness. Look at the group’s practices instead.' },
      ],
    },
    retry: {
      prompt: 'Months later, Zoe says the club told her to stop seeing “negative” friends and hand over race winnings. How should you talk to her about it?',
      options: [
        { text: 'Stay in touch, don’t blame her, and name the specific practices.', correct: true, feedback: 'Yes. Outside relationships give her perspective, and naming concrete behaviours respects her agency more than labels or blame.' },
        { text: 'Tell her she’s been brainwashed and stop speaking to her until she leaves.', misconception: 'Labels and cutting off', feedback: 'A label erases her agency, and cutting contact removes one of the outside perspectives she needs.' },
        { text: 'Tell her she was foolish to join in the first place.', misconception: 'Blaming members', feedback: 'She joined for real benefits. Blame makes it harder to talk and ignores how gradually control can grow.' },
        { text: 'Say nothing; strong commitment is always fine.', misconception: 'Commitment can’t be a problem', feedback: 'Commitment can be fine, but cutting off friends and taking money are concrete controlling practices worth naming.' },
      ],
    },
  },
  recap: 'People usually join high-control groups through friendship and real benefits, commitment deepens step by step, and what makes a group concerning is narrowing relationships, information and dissent, not unusual beliefs or members’ weakness.',
};

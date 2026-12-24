// Lesson: psychology-of-status. Schema: lesson-data.js. Registers into window.lessonData (initialised there).
window.lessonData['psychology-of-status'] = {
  title: 'Status, inside one community garden',
  minutes: 10,
  scenario: {
    name: 'Sam joins the community garden',
    setup: 'Sam has just joined the Hollis Lane community garden: thirty plots, one tool shed, and a lot of opinions. Over a few Saturdays Sam notices that some people’s words carry more weight than others’. Sam, the garden and everyone in it are made up; the research you’ll meet along the way is real.',
  },
  interactives: {
    routes: {
      type: 'sorter',
      prompt: 'Sort each garden moment by **where the influence comes from**. Look for the mechanism, not for whether the person is nice.',
      buckets: [
        { id: 'power', label: 'Power: controls resources or outcomes' },
        { id: 'prestige', label: 'Prestige: respect freely given' },
        { id: 'dominance', label: 'Dominance: threats or imposed costs' },
      ],
      items: [
        { id: 'compost', text: 'Newcomers keep asking Marco to check their compost, and pass his tips on to each other.', bucket: 'prestige', why: 'People seek Marco out because they value what he knows. The respect is given freely, and he controls nothing.' },
        { id: 'plots', text: 'Gail, the coordinator, assigns next season’s plots. Nobody has to admire her for the decision to stick.', bucket: 'power', why: 'Gail’s influence comes from controlling a valued resource, the plots. That works whether or not anyone respects her.' },
        { id: 'hose', text: 'Rick gets the best hose times by glaring and saying anyone who argues “will regret it”.', bucket: 'dominance', why: 'Rick has no formal role. His influence rests on the credible threat of making things unpleasant, which is dominance.' },
        { id: 'seedlings', text: 'At the plant swap, people crowd round Ines’s table because her seedlings always thrive.', bucket: 'prestige', why: 'Her standing comes from a valued skill that others recognise and admire. Nobody is forced to visit her table.' },
        { id: 'treasurer', text: 'The treasurer approves or refuses every spending request, though few members even know her name.', bucket: 'power', why: 'She controls money, so she shapes outcomes. Being little known shows that power can exist without much status.' },
        { id: 'schedule', text: 'Marco has no say over the budget, but when he suggests a planting calendar, most people follow it.', bucket: 'prestige', why: 'This is the expert-without-authority case: influence through respect, with no control over resources.' },
        { id: 'scene', text: 'One member keeps winning arguments at meetings because others are afraid he’ll make a scene.', bucket: 'dominance', why: 'People give way to avoid a cost, not because they respect his judgement. That is influence through intimidation.' },
      ],
      observe: 'Three different engines of influence. **Power** works through control, **prestige** through respect people choose to give, and **dominance** through fear of costs. One person can use more than one, but the routes are distinct.',
      note: 'Garden members are illustrative. The categories come from the research the lesson cites.',
    },
  },
  glossary: {
    deference: { term: 'Deference', def: 'Yielding to someone’s views or wishes out of respect. Henrich and Gil-White define prestige as “freely conferred deference”: deference people choose to give, unlike giving way under threat.', source: { label: 'Henrich & Gil-White (2001), The evolution of prestige', url: 'https://doi.org/10.1016/S1090-5138(00)00071-4' } },
    prestige: { term: 'Prestige', def: 'Standing that comes from respect freely given for valued skill or knowledge. Henrich and Gil-White argue it evolved because learners benefit from copying skilled people, and defer to them to stay close and learn.', source: { label: 'Henrich & Gil-White (2001), The evolution of prestige', url: 'https://doi.org/10.1016/S1090-5138(00)00071-4' } },
    'field-experiment': { term: 'Field experiment', def: 'A study carried out in a real-world setting rather than a laboratory. Participants are exposed to different conditions and are often unaware they are being studied.', source: { label: 'APA Dictionary of Psychology, field experiment', url: 'https://dictionary.apa.org/field-experiment' } },
    correlation: { term: 'Association (correlation)', def: 'A statistical relationship in which two things tend to vary together. On its own, correlation does not imply that one causes the other.', source: { label: 'OpenStax, Introductory Statistics 2e: the regression equation', url: 'https://openstax.org/books/introductory-statistics-2e/pages/12-3-the-regression-equation' } },
    kalahari: { term: 'Kalahari', def: 'A desert region of southern Africa. Ethnographers there described foraging bands that kept successful hunters humble, for example by insulting the quality of their kills.', source: { label: 'Henrich, Chudek & Boyd (2015), The Big Man Mechanism', url: 'https://doi.org/10.1098/rstb.2015.0013' } },
  },
  concepts: [
    {
      id: 'st-granted',
      title: 'Status is granted by other people',
      takeaway: 'Status is your relative standing in a group: the respect, admiration or deference others grant you. It is relational and depends on context, not a measure of worth.',
      hook: 'Sam’s first Saturday. Someone asks why their tomatoes keep splitting, and the chatter stops. Every head turns towards Marco, a retired bus driver with no title and no badge. He answers, and people nod.',
      predict: {
        prompt: 'Quick guess (no score): where does Marco’s standing in the garden come from?',
        options: ['Something he owns or holds, like a role', 'How the other gardeners respond to him', 'His personality, whoever he’s with'],
        reveal: 'Mostly the second. Marco holds no office. His standing exists because the other gardeners listen, ask and defer. Put him in a room that doesn’t care about compost and it could vanish.',
      },
      explain: [
        '**Social status** is a person’s relative standing in a group: how much respect, admiration or [[deference]] other people grant them. It lives in other people’s responses, not inside the person.',
        'That makes status **relational** and **context-dependent**. It is not a fixed measure of anyone’s worth. Marco matters here, among gardeners, for gardening.',
        'Status can bring influence, attention or access. But it is not the same thing as formal authority, and that difference is the next idea.',
      ],
      analogy: 'Status is like applause. A performer can’t give it to themselves: it exists only while an audience chooses to give it, and a different audience may stay silent.',
      visual: { panel: 0, caption: 'One person shares expertise and the group leans in. The standing comes from how others respond.' },
      sources: [{ label: 'Fiske & Bai, review of status and power', url: 'https://doi.org/10.1016/j.copsyc.2019.09.014' }],
      example: {
        title: 'Reading status from the room',
        steps: [
          { text: 'Researchers say people infer standing from cues. **Who is listened to?** When Marco speaks, side conversations stop.' },
          { text: '**Whose advice is sought?** Newcomers walk over to Marco’s plot with questions, not the other way round.' },
          { text: '**Who gets the floor, and whose work is praised?** At the meeting, people wait for Marco to finish, and his compost bins get pointed out to visitors.' },
          { text: 'None of these cues belongs to Marco. Each is something **other people do**. That is what “status is granted” means.' },
        ],
      },
      check: {
        prompt: 'Which statement best describes Marco’s status in the garden?',
        options: [
          { text: 'Standing the other gardeners grant him; it could differ in another group.', correct: true, feedback: 'Right. Status is relative standing conferred by others. It is relational and tied to context, so it may not travel with him.' },
          { text: 'It reflects how valuable he is as a person, which is why people defer to him.', misconception: 'Status = personal worth', feedback: 'Tempting, because respect feels like a verdict on someone. But status is standing within one group, granted by its members. It isn’t a measure of human worth.' },
          { text: 'It is the authority to decide how the garden is run.', misconception: 'Status = formal authority', feedback: 'Marco decides nothing official. Status can bring influence, but it is not the same as formal authority. People can be respected without commanding anything.' },
          { text: 'It is a fixed trait he carries into every group he joins.', misconception: 'Status is a fixed trait', feedback: 'Status depends on context. Among people who don’t value gardening knowledge, the same man might get little deference.' },
        ],
      },
      retry: {
        prompt: 'A brilliant chess player joins Sam’s garden and is largely ignored at meetings. What does that best show?',
        options: [
          { text: 'Status rests on what this group values, so it doesn’t automatically transfer.', correct: true, feedback: 'Exactly. Status is relational: it rests on what a particular group recognises and responds to.' },
          { text: 'The gardeners must be wrong about who deserves respect, since chess skill is impressive anywhere.', misconception: 'There is one correct status ranking', feedback: 'There is no universal ranking for the group to get wrong. Status is granted locally, according to what that group values.' },
          { text: 'The chess player has lost some of their worth as a person.', misconception: 'Status = personal worth', feedback: 'Status is not a measure of worth. The player is the same person; this audience simply isn’t granting standing for chess.' },
          { text: 'Status is random, so nothing explains who gets it.', misconception: 'Status has no pattern', feedback: 'It isn’t random. Standing tracks cues the group responds to, such as valued skills, so it has a pattern, just a local one.' },
        ],
      },
      trails: [
        {
          id: 'st-granted-motive',
          q: 'Is wanting status a basic human motive?',
          a: 'A major review by Anderson, Hildreth and Howland concluded it is. Defining status as the respect, admiration and voluntary deference others give, they found people’s well-being, self-esteem and health appear to depend on it. People monitor status dynamics, strive to appear valuable and react strongly when their status is threatened.',
          sources: [{ label: 'Anderson, Hildreth & Howland (2015), Is the desire for status a fundamental human motive?', url: 'https://doi.org/10.1037/a0038781' }],
        },
        {
          id: 'st-granted-health',
          q: 'Is lower status linked to worse health?',
          a: 'Large studies suggest so. The Whitehall II study of 10,314 British civil servants found that the lower people’s employment grade, the more angina, signs of heart disease and chronic bronchitis they had, and the worse they rated their own health. The authors pointed to differences in behaviour, money, social support and control at work.',
          sources: [{ label: 'Marmot et al. (1991), Health inequalities among British civil servants: Whitehall II', url: 'https://doi.org/10.1016/0140-6736(91)93068-K' }],
        },
      ],
    },
    {
      id: 'st-four-routes',
      title: 'Status, power, prestige, dominance',
      takeaway: 'Power is control over resources or outcomes. Prestige is respect freely given for valued skill. Dominance is influence through threats. They can overlap but come apart.',
      hook: 'By week three Sam has met three people who all get their way. Gail holds the only shed key and assigns plots. Marco is asked about everything. Rick gets the best hose times, and nobody quite says why.',
      explain: [
        'Keep four ideas apart. **Status** is standing granted by others. **Power** is control over valued resources or other people’s outcomes. **[[Prestige|prestige]]** is respect freely granted for valued skill, knowledge or contribution. **Dominance** is influence through threats, intimidation or the credible ability to impose costs.',
        'Power and status can travel together, but they come apart. A respected expert may have little decision-making authority. A manager may control schedules without being admired.',
      ],
      analogy: 'Think of three ways to get a door opened. Hold the key (power), be someone the doorkeeper is glad to let in (prestige), or bang on it until they give in (dominance).',
      visual: { panel: 1, caption: 'One figure holds the key to the store of resources: a picture of power, which can exist without admiration.' },
      sources: [
        { label: 'Fiske & Bai, review of status and power', url: 'https://doi.org/10.1016/j.copsyc.2019.09.014' },
        { label: 'Cheng et al., “Two ways to the top”', url: 'https://doi.org/10.1037/a0030398' },
      ],
      example: {
        title: 'Three people, three routes',
        steps: [
          { text: '**Gail** controls the shed key and plot assignments. That is **power**: control over resources and outcomes. People might comply without admiring her at all.' },
          { text: '**Marco** controls nothing, yet people seek and follow his advice. That is **prestige**: respect freely given for knowledge.' },
          { text: '**Rick** has no role and isn’t admired. People give way because crossing him feels costly. That is **dominance**.' },
          { text: 'Experiments with newly formed groups found both prestige and dominance can win influence and attention. But only prestige went with being **liked**.' },
        ],
      },
      activity: { id: 'routes' },
      check: {
        prompt: 'Gail controls the plots, but members privately roll their eyes at her decisions. Which description fits best?',
        options: [
          { text: 'High power, lower status: control without much granted respect.', correct: true, feedback: 'Right. Power is control over resources; status is standing others grant. Gail shows they can come apart.' },
          { text: 'High status, since anyone who controls resources is automatically respected.', misconception: 'Power always brings status', feedback: 'Power and status can travel together, which is why this is tempting. But a manager can control schedules without being admired, and that is Gail.' },
          { text: 'Dominance, because any influence people don’t enjoy counts as dominance.', misconception: 'Unwelcome influence = dominance', feedback: 'Dominance means influence through threats or intimidation. Gail uses a formal role and control of resources, which is power, even if people grumble.' },
          { text: 'Prestige, because her role means people must respect her expertise.', misconception: 'A role guarantees prestige', feedback: 'Prestige is respect people grant freely for valued skill. A role can’t require it, and the eye-rolling shows it isn’t being granted.' },
        ],
      },
      retry: {
        prompt: 'In experiments with newly formed groups, people seen as prestigious and people seen as dominant both gained influence. What differed?',
        options: [
          { text: 'Prestige was linked with being liked; dominance was not.', correct: true, feedback: 'Yes. Both routes produced influence and attention, but by different means, and only prestige came with likability.' },
          { text: 'Only prestige produced any influence at all.', misconception: 'Dominance never works', feedback: 'It would be comforting, but the study found dominance also won influence and visual attention. It just didn’t come with being liked.' },
          { text: 'Dominant people ended up both more influential and better liked.', misconception: 'Intimidation earns affection', feedback: 'That reverses the finding. Dominance gained influence, but it was prestige, not dominance, that went with likability.' },
          { text: 'Nothing; the two are the same route with different names.', misconception: 'Prestige and dominance are one thing', feedback: 'The experiments support them as distinguishable routes: respect freely given versus influence backed by threat of costs.' },
        ],
      },
      trails: [
        {
          id: 'st-four-routes-why-prestige',
          q: 'Why would people freely defer to skilled people at all?',
          a: 'Henrich and Gil-White proposed that it pays to learn from the most successful people, so humans evolved to seek them out and ingratiate themselves to stay close and keep learning. That freely conferred deference is prestige, which they carefully distinguish from dominance, based on force or the threat of force.',
          sources: [{ label: 'Henrich & Gil-White (2001), The evolution of prestige', url: 'https://doi.org/10.1016/S1090-5138(00)00071-4' }],
        },
        {
          id: 'st-four-routes-animals',
          q: 'Do animals have dominance hierarchies too?',
          a: 'Yes, in many social species, and rank can greatly affect an animal’s quality of life. Reviewing primate research, Sapolsky found that whether high- or low-ranking animals are most stressed depends on how the species or group is organised. The stresses of rank can affect the heart, immune system, reproduction and brain.',
          sources: [{ label: 'Sapolsky (2005), The influence of social hierarchy on primate health', url: 'https://doi.org/10.1126/science.1106477' }],
        },
      ],
    },
    {
      id: 'st-signals',
      title: 'A signal counts only if the audience counts it',
      takeaway: 'Clothes, credentials and possessions signal status only when an audience recognises them as meaningful. Status goods and online likes work through other people’s eyes.',
      hook: 'Week four. Theo arrives in a brand-new designer gardening outfit and mentions his senior job title twice before lunch. The gardeners are polite, then go back to asking Marco about slugs.',
      predict: {
        prompt: 'Quick guess (no score): why didn’t Theo’s outfit and title raise his standing here?',
        options: ['The signals weren’t expensive enough', 'This audience doesn’t treat those signals as meaningful', 'Signals never affect status'],
        reveal: 'The second. Clothing, credentials and possessions can signal status, but only when the audience recognises them as meaningful. This group values practical skill, so Theo’s signals fell flat.',
      },
      explain: [
        'People read status from signals such as clothing, credentials, possessions, confidence, generosity or success. But **a signal is not status by itself**. Other people’s responses are what make it count.',
        'That is why visible rewards can matter: partly for how others see us. In a [[field experiment|field-experiment]] in Indonesia, demand for a platinum credit card exceeded demand for an otherwise similar plain card.',
        'Online, likes and followers make approval countable. A one-year study of 716 adolescents linked a reputation for chasing digital status with more reported risk behaviour later. That is an [[association|correlation]], not proof the metrics caused it.',
      ],
      sources: [
        { label: 'Bursztyn et al., “Status Goods”', url: 'https://doi.org/10.1093/qje/qjx048' },
        { label: 'Nesi & Prinstein, “In Search of Likes”', url: 'https://doi.org/10.1080/15374416.2018.1437733' },
      ],
      example: {
        title: 'Why the platinum card sold',
        steps: [
          { text: 'Two cards offered almost the same thing. One was platinum, which other people can recognise. The other was nondescript.' },
          { text: 'Demand for the platinum card was higher. Its features barely differed, which suggests that, for some customers, the extra pull came from what it says **to an audience**.' },
          { text: 'Now Theo. A designer outfit works the same way, but only in front of people who read it as meaningful. In this garden, a thriving plot speaks louder.' },
          { text: 'So the question to ask of any status symbol is: **who is watching, and what do they value?**' },
        ],
      },
      check: {
        prompt: 'Theo starts bringing the best tomato seedlings to the plant swap, and people begin asking his advice. What changed?',
        options: [
          { text: 'He began sending a signal this audience values, and they responded.', correct: true, feedback: 'Right. Same person, different signal. Status came when the audience recognised the signal as meaningful and responded to it.' },
          { text: 'Nothing; his job title was what earned him respect all along.', misconception: 'A credential is status everywhere', feedback: 'The title got polite shrugs. A credential signals status only where the audience treats it as meaningful, and here practical skill is what counts.' },
          { text: 'Seedlings are a costlier signal than clothes, and costlier signals always win more status.', misconception: 'Costlier signal = more status', feedback: 'The outfit probably cost more. What changed wasn’t price but meaning: this group values growing things well.' },
          { text: 'He gained power, because good seedlings give him control over others.', misconception: 'Confusing prestige with power', feedback: 'He controls nothing; people can ignore his seedlings. Respect freely given for valued skill is prestige, not power.' },
        ],
      },
      retry: {
        prompt: 'A study finds teens who chase likes report more risky behaviour a year later. What can it fairly conclude?',
        options: [
          { text: 'An association in that sample, not proof that likes caused the risk-taking.', correct: true, feedback: 'Exactly. An association in one sample of adolescents is worth knowing, but it can’t by itself show cause or a universal pattern.' },
          { text: 'Social-media metrics cause teenagers to take risks, since the risk came after the liking.', misconception: 'Association = causation', feedback: 'Tempting, because the story is plausible. But the study found an association over a year, which cannot by itself show that the metrics caused the behaviour.' },
          { text: 'Nothing, because online approval has no link to status.', misconception: 'Online signals don’t count', feedback: 'Likes and followers make approval visible and countable, which is exactly why they connect to status. The study’s limits are about cause, not relevance.' },
          { text: 'Every teenager everywhere seeks status in the same way.', misconception: 'One sample = a universal rule', feedback: 'One sample of 716 adolescents can’t establish a universal pattern. Status seeking varies across people, groups and cultures.' },
        ],
      },
      trails: [
        {
          id: 'st-signals-veblen',
          q: 'Where does the idea of “conspicuous consumption” come from?',
          a: 'From Thorstein Veblen’s 1899 book *The Theory of the Leisure Class*. Veblen argued that conspicuous consumption of valuable goods is a means of reputability, alongside “conspicuous leisure”: visibly not needing to work. Both are ways of displaying standing to other people.',
          sources: [{ label: 'Project Gutenberg, Veblen, The Theory of the Leisure Class', url: 'https://www.gutenberg.org/ebooks/833' }],
        },
        {
          id: 'st-signals-costly',
          q: 'Why would generosity or risky feats work as status signals?',
          a: '**Costly signalling theory** suggests a signal is believable when it is hard to fake. Smith and Bliege Bird applied it to turtle hunting among the Meriam of the Torres Strait, Australia: hunts are costly, honestly show skill, strength and risk-taking, and the public feasts that follow broadcast this to a large audience.',
          sources: [{ label: 'Smith & Bliege Bird (2000), Turtle hunting and tombstone opening', url: 'https://doi.org/10.1016/S1090-5138(00)00031-3' }],
        },
      ],
    },
    {
      id: 'st-context',
      title: 'Status is local, and the map is incomplete',
      takeaway: 'Status is often tied to one domain and one group. The power–prestige–dominance map is useful, not complete, and no single sample sets a universal rule.',
      hook: 'The garden must send someone to argue for more land at a council meeting. Sam expects it to be Marco, the most-asked person in the garden. The members pick someone else.',
      explain: [
        'Status is often **tied to a domain**. A study of established community groups in Cornwall found prestige and dominance ratings tracked influence in a quiz task, but did not predict who was chosen to represent the group.',
        'It also varies by culture. Some [[Kalahari|kalahari]] accounts describe teasing successful hunters to deflate pride, so “status seeking” doesn’t look the same everywhere.',
        'The four-way map is useful, not complete. People combine strategies, and history, gender, class and local values shape who gets recognised. Student labs or one community sample can’t set a universal rule.',
      ],
      sources: [
        { label: 'Brand & Mesoudi, community-group study', url: 'https://doi.org/10.1098/rsos.181621' },
        { label: 'Henrich, Chudek & Boyd, “The Big Man Mechanism”', url: 'https://doi.org/10.1098/rstb.2015.0013' },
      ],
      visual: { panel: 2, caption: 'Everyday cooperation: different people lead in different moments, depending on the task.' },
      example: {
        title: 'Why Marco wasn’t sent',
        steps: [
          { text: 'Marco’s standing comes from compost, pests and planting: practical gardening questions.' },
          { text: 'Speaking to a council is a different domain. Members may look for someone they trust with officials, deadlines or public speaking.' },
          { text: 'That matches the Cornwall finding: the ratings that tracked influence on one task didn’t predict who represented the group.' },
          { text: 'So “Marco is high-status” is too blunt. Better: Marco is high-status **among these gardeners, for gardening**.' },
        ],
      },
      check: {
        prompt: 'Why might the gardeners skip Marco, their most respected expert, as their council representative?',
        options: [
          { text: 'Status is often tied to a domain, and this is a different one.', correct: true, feedback: 'Right. Standing in one activity can differ from standing in another, which is what the Cornwall study suggests.' },
          { text: 'They must secretly not respect him, since genuine status carries over into every activity.', misconception: 'Status is general, not domain-specific', feedback: 'They clearly do respect him on gardening. Status is often tied to a domain, so choosing someone else here doesn’t mean the respect was fake.' },
          { text: 'The members are irrational; they should always pick the highest-status person.', misconception: 'There is one ranking for every task', feedback: 'There isn’t one ranking that fits every task. Picking someone suited to the council task is a sensible reading of a different domain.' },
          { text: 'Because prestige never leads to influence, only power does.', misconception: 'Prestige brings no influence', feedback: 'Prestige does bring influence: people follow Marco’s planting advice. The point is that the influence is tied to the domain where he’s respected.' },
        ],
      },
      retry: {
        prompt: 'A writer claims: “A lab study with students proves every society ranks people by prestige and dominance the same way.” What’s the best response?',
        options: [
          { text: 'One sample can’t set a universal rule; local values shape recognition.', correct: true, feedback: 'Yes. The framework is useful, but student labs or one community can’t set a rule for every society, and cross-cultural accounts show real variation.' },
          { text: 'Agreed; a well-run lab study with careful measures applies to people everywhere.', misconception: 'Lab findings are universal', feedback: 'A careful lab study can show something real about its participants. It can’t on its own show the same hierarchy works in every group and culture.' },
          { text: 'Status research is meaningless, so ignore it.', misconception: 'Limits mean the research is worthless', feedback: 'That over-corrects. The distinctions between status, power, prestige and dominance are useful. The limit is on how far one sample generalises.' },
          { text: 'Agreed, because status seeking is identical in all cultures.', misconception: 'Status seeking is the same everywhere', feedback: 'Some Kalahari accounts describe deflating successful hunters’ pride by teasing. Status seeking takes different forms in different places.' },
        ],
      },
      trails: [
        {
          id: 'st-context-kalahari',
          q: 'How did Kalahari foragers stop successful hunters getting big-headed?',
          a: 'In accounts summarised by Henrich, Chudek and Boyd, hunters with several successes in a row might take time off to avoid others’ envy. Credit was spread by sharing arrowheads, with a kill belonging to the arrow’s owner rather than the hunter. And the band would famously insult the quality of a kill to deflate the hunter’s pride.',
          sources: [{ label: 'Henrich, Chudek & Boyd (2015), The Big Man Mechanism', url: 'https://doi.org/10.1098/rstb.2015.0013' }],
        },
        {
          id: 'st-context-big-man',
          q: 'What is a “Big Man” in anthropology?',
          a: 'In parts of Melanesia, a Big Man is a leader whose influence comes not from an official role but from his ability to attract followers. He builds it by showing respected skills, such as gardening, oratory, bravery in war or magic, and deploying them in cooperative ventures. Local terms translate as “man of renown” or “centre-man”.',
          sources: [{ label: 'Henrich, Chudek & Boyd (2015), The Big Man Mechanism', url: 'https://doi.org/10.1098/rstb.2015.0013' }],
        },
      ],
    },
  ],
  transfer: {
    intro: 'A new situation, no gardens. Ana starts at a software company. Her team lead, Joe, sets everyone’s assignments. Mei, a junior developer, is the one everyone quietly asks when the code breaks.',
    check: {
      prompt: 'Joe announces that Mei must now clear all her technical answers with him first. What is the best reading?',
      options: [
        { text: 'Joe is using power; it doesn’t change the respect colleagues give Mei.', correct: true, feedback: 'Right. Power and status come apart. Joe controls the process; he can’t order colleagues to stop respecting what Mei knows.' },
        { text: 'Mei’s status disappears, because the person with power decides who has status.', misconception: 'Power assigns status', feedback: 'Status is granted by the people around you, not handed out by whoever holds the key. Colleagues may keep seeking Mei out.' },
        { text: 'Joe now has more prestige than Mei, because a higher rank brings more respect.', misconception: 'Rank = prestige', feedback: 'Prestige is respect freely given for valued skill. A higher rank gives Joe power, but it can’t make people admire him.' },
        { text: 'Joe is using dominance, because any rule someone dislikes is a threat.', misconception: 'Unwelcome influence = dominance', feedback: 'Dominance means threats or imposing costs. Joe is using a formal role to control a process, which is power.' },
      ],
    },
    retry: {
      prompt: 'Ana notices a colleague who boasts about his large following online. At work, nobody asks his opinion. What explains this best?',
      options: [
        { text: 'Followers are a signal, and this team doesn’t treat it as meaningful.', correct: true, feedback: 'Exactly. A signal isn’t status by itself. It needs an audience that recognises it and responds.' },
        { text: 'His follower count proves he is high-status everywhere.', misconception: 'A signal is status everywhere', feedback: 'Status depends on context. Online approval can be counted, but this team isn’t granting standing for it.' },
        { text: 'His colleagues must be jealous, so they hide their respect.', misconception: 'Status is real but hidden', feedback: 'That explains nothing we can see. Status lives in visible responses: who is listened to and asked. Here, he isn’t.' },
        { text: 'He has power at work, since a big audience lets him control colleagues’ outcomes.', misconception: 'Attention = power', feedback: 'Attention online doesn’t give him control over his colleagues’ resources or outcomes, so it isn’t power at work.' },
      ],
    },
  },
  recap: 'Status is standing other people grant you within a particular group and domain; it differs from power (control), prestige (freely given respect) and dominance (threat), and signals only count when an audience recognises them.',
};

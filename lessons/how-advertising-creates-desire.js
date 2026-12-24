// Lesson: how-advertising-creates-desire. Schema: lesson-data.js. Registers into window.lessonData (initialised there).
window.lessonData['how-advertising-creates-desire'] = {
  title: 'How advertising creates desire, one shoe at a time',
  minutes: 10,
  scenario: {
    name: 'Omar’s worn-out running shoes',
    setup: 'Omar, 31, runs three mornings a week in shoes that are quietly falling apart. He hasn’t thought about replacing them. Over the next month a shoe brand, call it Stride, will try to reach him. Omar, Stride and their ads are made up. The research on how advertising works is real.',
  },
  interactives: {
    routes: {
      type: 'sorter',
      prompt: 'Sort each Stride ad by the **main** route it uses. Real ads often mix routes, so go with the one doing most of the work.',
      buckets: [
        { id: 'info', label: 'Information' },
        { id: 'assoc', label: 'Association' },
        { id: 'salience', label: 'Salience' },
        { id: 'pref', label: 'Preference shaping' },
      ],
      items: [
        { id: 'specs', text: 'A product page listing the shoe’s weight, cushioning and price, with a size guide.', bucket: 'info', why: 'Facts about features and fit. It reduces uncertainty, which is information.' },
        { id: 'finish', text: 'A slow-motion clip of a strong runner crossing a finish line in Stride, set to swelling music.', bucket: 'assoc', why: 'No facts, just a person and a feeling. It links the brand to a lifestyle or identity.' },
        { id: 'banner', text: 'The same Stride banner appearing on every site Omar visits for a week.', bucket: 'salience', why: 'Nothing new is said each time. Repetition keeps running shoes, and Stride, top of mind.' },
        { id: 'display', text: 'A shop display putting Stride beside a pricier rival, labelled “the smart choice”.', bucket: 'pref', why: 'A comparison and a frame make one brand feel better than another. No new need appeared; the preference was tilted.' },
        { id: 'reminder', text: 'An email: “It’s been a year. Time to check how worn your running shoes are?”', bucket: 'salience', why: 'It brings a backgrounded concern to mind, making a need feel relevant right now. That’s salience.' },
        { id: 'post', text: 'A post from a runner Omar follows: “My Stride, my morning ritual.”', bucket: 'assoc', why: 'An admired, relatable person ties the shoe to a way of life. That’s association, with a staged model of desire.' },
        { id: 'podcast', text: 'A podcast host explaining how Stride’s new foam works and which runners it suits.', bucket: 'info', why: 'It explains a feature and who it fits. Information, even when delivered by a likeable voice.' },
        { id: 'goback', text: 'An ad saying “Most runners who switch to Stride never go back”, beside an old shoe gathering dust.', bucket: 'pref', why: 'It frames a comparison so Stride feels like the better pick over what you have now. That’s preference shaping.' },
      ],
      observe: 'Most ads mix routes, and none of them guarantees a sale. Naming the route tells you what to ask: is this **telling** me something, linking the product to **who I want to be**, keeping it **top of mind**, or **tilting a comparison**?',
      note: 'Stride and these ads are invented for illustration. The four routes come from the research summary in this topic’s report.',
    },
    twoAds: {
      type: 'compare',
      prompt: 'Same shoe, two ads. View both, then look at which rows change.',
      predict: {
        prompt: 'Before you look: what will differ more between the two ads?',
        options: ['The product itself', 'What the ad invites you to feel and believe'],
      },
      facts: [
        { id: 'product', label: 'The shoe and its price' },
        { id: 'says', label: 'What it tells you' },
        { id: 'route', label: 'Main route' },
        { id: 'invites', label: 'What it invites you to believe' },
        { id: 'speaks', label: 'Who it may speak to' },
        { id: 'cant', label: 'What it can’t prove' },
      ],
      scenarios: [
        {
          id: 'spec',
          label: 'Ad A: spec sheet',
          values: {
            product: 'Stride runner, $120',
            says: 'Foam type, weight, size guide',
            route: 'Information',
            invites: 'This shoe fits your needs',
            speaks: 'Someone comparing options, like Lina',
            cant: 'That you’ll enjoy how it feels',
          },
        },
        {
          id: 'sunrise',
          label: 'Ad B: mountain sunrise',
          values: {
            product: 'Stride runner, $120',
            says: 'Almost nothing about the shoe',
            route: 'Association (identity)',
            invites: 'Wear it and you’re a free, self-reliant runner',
            speaks: 'Someone drawn to that identity, like Omar',
            cant: 'That buyers become that kind of runner',
          },
        },
      ],
      observe: 'The shoe and the price never changed. What changed was the **meaning** on offer and who it spoke to. That’s how one ad can move Omar and leave Lina cold.',
      note: 'Both ads, and the price, are invented for illustration.',
    },
  },
  glossary: {
    salience: { term: 'Salience', def: 'How strongly something stands out and draws attention automatically, for example by contrasting with its surroundings, by surprising us, or by sheer prominence.', source: { label: 'Bordalo, Gennaioli & Shleifer (2022), Salience, Annual Review of Economics', url: 'https://ideas.repec.org/a/anr/reveco/v14y2022p521-544.html' } },
    'persuasion-knowledge-model': { term: 'Persuasion Knowledge Model', def: 'A 1994 theory by Friestad and Wright of how people build up knowledge of persuaders’ goals and tactics, and use it to cope with persuasion attempts such as ads and sales pitches.', source: { label: 'Friestad & Wright (1994), The Persuasion Knowledge Model', url: 'https://doi.org/10.1086/209380' } },
    'mimetic-desire': { term: 'Mimetic desire', def: 'René Girard’s idea that we imitate other people’s desires, not just their actions, so we want things partly because others want them. He argued this can lead to rivalry and conflict.', source: { label: 'Internet Encyclopedia of Philosophy, René Girard', url: 'https://iep.utm.edu/girard/' } },
    'de-beers': { term: 'De Beers', def: 'A diamond company founded in South Africa in 1888 by Cecil Rhodes. By around 1900 its mines controlled an estimated 90 per cent of the world’s production of rough diamonds.', source: { label: 'GIA, Diamond history and lore', url: 'https://www.gia.edu/diamond-history-lore' } },
    'randomised-experiment': { term: 'Randomised experiment', def: 'A study in which chance, like a coin toss or a lottery, decides who gets an intervention. Because the groups are comparable, a difference in their outcomes can be credited to the intervention.', source: { label: 'J-PAL, Introduction to randomized evaluations', url: 'https://www.povertyactionlab.org/resource/introduction-randomized-evaluations' } },
    'control-group': { term: 'Control group', def: 'The group in an experiment that doesn’t get the intervention, also called a comparison group. It stands in for what would have happened without the intervention.', source: { label: 'J-PAL, Introduction to randomized evaluations', url: 'https://www.povertyactionlab.org/resource/introduction-randomized-evaluations' } },
    'incremental-effect': { term: 'Incremental effect', def: 'The extra outcome something causes: the difference between what happened with it and what would have happened without it, usually estimated by comparing against a control group.', source: { label: 'J-PAL, Introduction to randomized evaluations', url: 'https://www.povertyactionlab.org/resource/introduction-randomized-evaluations' } },
  },
  concepts: [
    {
      id: 'ad-demand',
      title: 'Ads work on wants you already have',
      takeaway: 'Advertising rarely manufactures a need from nothing. Separate existing demand from what an ad may add: informing, cueing, reframing, strengthening.',
      hook: 'Monday: a Stride ad appears in Omar’s feed. He glances down at his own shoes, notices the split sole, and thinks, “Actually, I do need new ones.”',
      predict: {
        prompt: 'Quick guess (no score): did the ad create Omar’s need for new shoes?',
        options: ['Yes, he had no need before', 'No, it brought an existing need to mind', 'Can’t say'],
        reveal: 'His shoes were worn out before he saw anything. The ad didn’t invent that need; it made a **backgrounded** one feel urgent. Researchers stress the distinction: advertising rarely manufactures a need from nothing.',
      },
      explain: [
        'People already want things like comfort, connection, beauty or recognition. An ad can present a product as a **route** to a goal like that, rather than creating the goal.',
        'So separate two things. **Existing demand** is a goal or intention already there: Omar wants to keep running comfortably. **Advertising’s possible contribution** is informing, cueing, reframing or strengthening a preference. Both can be at work at once.',
        'None of these guarantees a purchase. Whether an ad works depends on the person, the message, the alternatives, the price and the circumstances.',
      ],
      analogy: 'An ad is less like a seed planted in empty soil and more like a gardener moving a pot into the sun. The plant was already there; the ad changes what gets the light.',
      visual: { panel: 0, caption: 'Watching eyes, a spotlit arch and applause: an ad’s first job is to catch attention and bring a want to mind.' },
      sources: [{ label: 'Vakratsas & Ambler (1999), How Advertising Works', url: 'https://doi.org/10.1177/002224299906300103' }],
      example: {
        title: 'Split Omar’s moment in two',
        steps: [
          { text: '**What was already there:** worn shoes, and a goal of running three mornings a week. That’s existing demand.' },
          { text: '**What the ad added:** it put running shoes in front of him at that moment, and named one brand. That’s a cue plus some information.' },
          { text: '**What we can’t tell yet:** whether Omar buys anything, whether he buys Stride, or whether he’d have replaced his shoes next week anyway.' },
        ],
      },
      trails: [
        {
          id: 'ad-demand-galbraith',
          q: 'Haven’t economists argued that producers create the very wants they then satisfy?',
          a: 'Yes. In *The Affluent Society* (1958), J. K. Galbraith argued that wants created by the process of production aren’t genuine: you can’t defend production as satisfying wants if it creates them. Friedrich Hayek replied in 1961 that few wants are innate beyond food, shelter and sex; most, like enjoying art, are learned. A learned want, he said, isn’t thereby unimportant.',
          sources: [{ label: 'Econlib, John Kenneth Galbraith (biography)', url: 'https://www.econlib.org/library/Enc/bios/Galbraith.html' }],
        },
        {
          id: 'ad-demand-subliminal',
          q: 'Can hidden, subliminal ads make people want something?',
          a: 'Not in the way the 1950s legend claims. James Vicary boasted that hidden messages in cinemas boosted snack sales, but that turned out to be a hoax. Later lab studies suggest a hidden brand name can nudge a choice mainly when it’s relevant to a goal the person already has, such as a drink for someone thirsty, and a warning can weaken even that.',
          sources: [{ label: 'BPS Research Digest (2013), Given warning, we can shield ourselves from subliminal messages', url: 'https://www.bps.org.uk/research-digest/given-warning-we-can-shield-ourselves-subliminal-messages' }],
        },
      ],
      check: {
        prompt: 'Which is the most careful description of what the Stride ad did?',
        options: [
          { text: 'It cued an existing need and put one brand in front of him.', correct: true, feedback: 'Right. The need (worn shoes, a running habit) was already there. The ad cued it and offered a route to it, without guaranteeing anything.' },
          { text: 'It created Omar’s desire for running shoes out of nothing.', misconception: 'Ads invent needs from nothing', feedback: 'Tempting, because the wanting started when he saw the ad. But the worn shoes and the running habit came first. The ad made an existing need feel urgent.' },
          { text: 'It did nothing at all, since he would have noticed his split sole sooner or later anyway.', misconception: 'Ads have no effect at all', feedback: 'Maybe, but we can’t know that either. An ad can cue or inform without being the whole story. Ruling out any effect overreaches as much as claiming it did everything.' },
          { text: 'It guaranteed that Omar will now go and buy Stride.', misconception: 'Exposure guarantees a purchase', feedback: 'Seeing an ad doesn’t settle a purchase. Price, alternatives and circumstances still count, and Omar might buy a different brand or none at all.' },
        ],
      },
      retry: {
        prompt: 'A friend says: “Ads make people want things they never wanted.” Which reply best fits the research?',
        options: [
          { text: 'Usually they work on existing goals, informing, cueing or reframing, with no guaranteed sale.', correct: true, feedback: 'Yes. Advertising rarely manufactures a need from nothing. It acts on wants people already have, with varied and uncertain results.' },
          { text: 'True: every wish for a product starts with an advert.', misconception: 'Ads are the origin of all wants', feedback: 'People want comfort, connection or recognition before any ad appears. Ads can attach a product to those goals, but they aren’t where the goals come from.' },
          { text: 'Wrong: ads can’t really influence anyone, because people make purchases purely on facts and price.', misconception: 'Audiences are immune to ads', feedback: 'That overcorrects. Research finds ads do affect brand sales on average, if modestly. Influence is real; it just isn’t creation from nothing.' },
          { text: 'Only for useless products, since useful ones don’t need advertising.', misconception: 'Only useless things get advertised', feedback: 'Ads also tell people about useful options and help them find a better fit. Whether something is advertised says nothing about whether it is useful.' },
        ],
      },
    },
    {
      id: 'ad-routes',
      title: 'Four routes an ad can take',
      takeaway: 'Ads can inform, associate a product with an identity, raise salience, or shape preference between brands. Seeing an ad is not the same as believing it.',
      hook: 'Over the next fortnight Stride is everywhere Omar looks: a video, a banner, a shop display, a post from a runner he follows. Each one seems to be doing something slightly different.',
      explain: [
        'Researchers describe overlapping routes. **Information**: introducing a product, explaining a feature, reducing uncertainty. **Association**: linking a brand with a lifestyle or identity through stories, music and admired people.',
        '**[[Salience|salience]]**: repetition and vivid presentation bring a category or concern to mind. **Preference shaping**: familiarity, framing and comparisons make one brand feel better than another, even when no new need appeared.',
        'Attention is scarce, so getting exposure is a contest. And seeing an ad isn’t the same as noticing, remembering or believing it.',
      ],
      analogy: 'Picture four doors into one shop: a price list, a poster of people you’d like to be, a flashing sign, and a side-by-side display. Most ads use more than one door.',
      sources: [{ label: 'Goldhaber (1997), The Attention Economy and the Net', url: 'https://firstmonday.org/ojs/index.php/fm/article/view/519/440' }],
      example: {
        title: 'Read one ad four ways',
        steps: [
          { text: 'A Stride video shows a runner at dawn, names the cushioning foam, and ends: “Runners who switch never go back.” Omar sees it five times this week.' },
          { text: 'Naming the foam is **information**: a feature Omar didn’t know about.' },
          { text: 'The calm, strong dawn runner is **association**: Stride as the shoe of a certain kind of person.' },
          { text: 'Five viewings in a week is **salience**. And “never go back” frames a comparison with his old brand, which is **preference shaping**. Your turn next.' },
        ],
      },
      activity: { id: 'routes' },
      trails: [
        {
          id: 'ad-routes-exposure',
          q: 'Why might simply seeing something again and again make me like it more?',
          a: 'Psychologists call it the **mere exposure effect**: repeated exposure tends to make people feel more positive about something. A 2017 meta-analysis of 81 articles found the pattern is roughly an inverted U, with liking rising over early exposures and then levelling off or falling. That may be one reason repetition can help an ad, up to a point.',
          sources: [{ label: 'Montoya et al. (2017), A re-examination of the mere exposure effect', url: 'https://doi.org/10.1037/bul0000085' }],
        },
        {
          id: 'ad-routes-rules',
          q: 'Are there rules about what an ad is allowed to claim?',
          a: 'Yes. In the UK the independent **Advertising Standards Authority** enforces codes written by its sister body, CAP: ads mustn’t mislead, harm or offend, advertisers must hold evidence for their claims before publishing, and the ASA can have ads withdrawn. In the US, federal law says ads must be truthful, not misleading and, where appropriate, backed by scientific evidence.',
          sources: [{ label: 'ASA, About the ASA and CAP', url: 'https://www.asa.org.uk/about-asa-and-cap/about-regulation/about-the-asa-and-cap.html' }, { label: 'US Federal Trade Commission, Truth in advertising', url: 'https://www.ftc.gov/news-events/topics/truth-advertising' }],
        },
      ],
      check: {
        prompt: 'The same Stride banner follows Omar around the web all week, saying nothing new. Which route is that mainly?',
        options: [
          { text: 'Salience: repetition keeping a category top of mind.', correct: true, feedback: 'Right. No new facts, no story. The banner’s job is to keep running shoes, and Stride, in mind when he’s ready to buy.' },
          { text: 'Information: telling him about the product.', misconception: 'Every ad is information', feedback: 'Information gives you something new. A banner repeating itself adds no new facts, so its work is done by repetition.' },
          { text: 'Association: tying the brand to an identity.', misconception: 'Every ad sells an identity', feedback: 'Association links a brand to a lifestyle through people, stories or music. A bare, repeated banner doesn’t; it relies on being seen again and again.' },
          { text: 'None, because he scrolls straight past it without ever clicking.', misconception: 'No click means no effect', feedback: 'Salience doesn’t need a click. Then again, being seen isn’t the same as being noticed or believed, so the effect is uncertain rather than zero.' },
        ],
      },
      retry: {
        prompt: 'A runner Omar admires posts: “My Stride, my morning ritual.” What is the post mainly doing, and what doesn’t it prove?',
        options: [
          { text: 'Linking Stride to an admired runner’s lifestyle, without proving Omar will adopt it.', correct: true, feedback: 'Yes. Association offers an identity to interpret. Whether Omar adopts it, or buys the shoe, is a separate question.' },
          { text: 'Explaining the shoe’s technical features to him.', misconception: 'Every ad is information', feedback: 'The post says nothing about foam, weight or fit. Its pull comes from the person and the ritual, not from facts.' },
          { text: 'Proving the shoe performs well, since an experienced, real runner chooses to use it every morning.', misconception: 'An endorsement is evidence', feedback: 'An admired person’s enthusiasm can make a product appealing beyond its features, but appeal isn’t evidence of quality.' },
          { text: 'Creating a wish to run that Omar never had.', misconception: 'Ads invent needs from nothing', feedback: 'Omar already runs three mornings a week. The post works on an existing goal by attaching it to one brand.' },
        ],
      },
    },
    {
      id: 'ad-meaning',
      title: 'Same shoe, different meanings',
      takeaway: 'Ads can attach meanings and identities to products, but audiences interpret, ignore and resist them. The same symbols mean different things to different people.',
      hook: 'Omar shows two Stride ads to his sister Lina. One lists the foam and the weight. The other shows a lone runner on a mountain road at sunrise. Lina shrugs at the second one. Omar loves it.',
      explain: [
        'Through stories, images and admired people, ads can link a product to an **identity**: independence, care, creativity, status. These are **invitations to interpret**, not proof that buyers adopt the identity.',
        'Audiences aren’t passive. The **[[Persuasion Knowledge Model|persuasion-knowledge-model]]** describes how people recognise persuasion attempts and cope with them, including with scepticism. Values and identities differ, so one symbol means different things to different people.',
        'Ads can also stage **models**, people who seem to want the product: Girard’s [[mimetic desire]]. That’s a lens, not a master theory.',
      ],
      visual: { panel: 1, caption: 'A product on a pedestal ringed by symbols (wings, a ladder, a mirror, a flower): meanings an ad can attach to an object.' },
      sources: [
        { label: 'Friestad & Wright (1994), The Persuasion Knowledge Model', url: 'https://doi.org/10.1086/209380' },
        { label: 'Epstein (1982), The Atlantic: Have You Ever Tried to Sell a Diamond?', url: 'https://www.theatlantic.com/magazine/archive/1982/02/have-you-ever-tried-to-sell-a-diamond/304575/' },
      ],
      example: {
        title: 'A real case: diamonds',
        steps: [
          { text: '[[De Beers|de-beers]]’ “A Diamond Is Forever” campaign is a famous example. A 1982 investigation in The Atlantic described how its advertising helped link diamonds with romance and the engagement ritual.' },
          { text: 'Notice the route: not the stone’s physical properties, but **association**, attaching a meaning to an object.' },
          { text: 'And notice the limit. It illustrates cultural meaning-making. It does not show that advertising alone invented love, marriage or every buyer’s preference.' },
          { text: 'Now compare Omar’s two Stride ads side by side.' },
        ],
      },
      activity: { id: 'twoAds' },
      trails: [
        {
          id: 'ad-meaning-influencers',
          q: 'Does a runner posting about Stride have to say if they were paid?',
          a: 'In the US, yes. FTC guidance says influencers should disclose any financial, employment, personal or family relationship with a brand, and free or discounted products count. Plain words like “ad” or “sponsored” work; a hashtag such as #ad is fine, but it shouldn’t be buried in a cluster of other tags.',
          sources: [{ label: 'US Federal Trade Commission, Disclosures 101 for social media influencers', url: 'https://www.ftc.gov/business-guidance/resources/disclosures-101-social-media-influencers' }],
        },
        {
          id: 'ad-meaning-veblen',
          q: 'Where does the idea of buying things to show off status come from?',
          a: 'A famous source is Thorstein Veblen’s *The Theory of the Leisure Class* (1899), which introduced **conspicuous consumption**: spending meant to make a statement to others about your class or accomplishments. It can help explain why an ad might sell a product as a badge of distinction. Like mimetic desire, it’s a lens rather than a full account of why people buy.',
          sources: [{ label: 'Econlib, Thorstein Veblen (biography)', url: 'https://www.econlib.org/library/Enc/bios/Veblen.html' }],
        },
        {
          id: 'ad-meaning-girard',
          q: 'Who was René Girard?',
          a: 'Girard (1923–2015) was born in Avignon, France, emigrated to the United States in 1947, and taught at universities including Johns Hopkins and Stanford. His fundamental idea was that we imitate other people’s desires, not just their behaviour. Depending on how that happens, he argued, it can lead to rivalry and conflict.',
          sources: [{ label: 'Internet Encyclopedia of Philosophy, René Girard', url: 'https://iep.utm.edu/girard/' }],
        },
      ],
      check: {
        prompt: 'Why might the sunrise ad move Omar but leave Lina cold?',
        options: [
          { text: 'Viewers bring different values and identities, so they read the same symbols differently.', correct: true, feedback: 'Right. The ad offers a meaning; each viewer decides what, if anything, it means to them. That’s audience agency, not a flaw in the ad.' },
          { text: 'Lina saw straight through it, and ads like this only ever work on gullible people.', misconception: 'Only the gullible are influenced', feedback: 'Recognising persuasion is common, and Omar may enjoy the ad knowing exactly what it’s doing. The difference is values and identity, not gullibility.' },
          { text: 'The ad was badly made; a really good ad works on everyone.', misconception: 'A good enough ad works on everyone', feedback: 'No ad works on everyone. Audiences differ in values, resources and identities, so even a brilliant ad lands differently for different people.' },
          { text: 'The sunrise ad has more product facts, and Lina dislikes facts.', misconception: 'Misreading the route', feedback: 'It’s the other way round: the sunrise ad says almost nothing about the shoe. It offers an identity, not information.' },
        ],
      },
      retry: {
        prompt: 'What does the “A Diamond Is Forever” campaign best illustrate?',
        options: [
          { text: 'Ads can help attach cultural meaning, here romance, to an object.', correct: true, feedback: 'Yes. It’s a case of association: meaning attached to an object. A clear illustration, not proof that ads created the underlying feelings.' },
          { text: 'Advertising, on its own, invented the romantic engagement and the idea of lifelong love.', misconception: 'Ads create culture from nothing', feedback: 'Love and marriage long predate the campaign. The ads helped connect diamonds to them; they didn’t invent the feelings or the ritual.' },
          { text: 'Diamonds sell purely because of their physical properties.', misconception: 'Only product features matter', feedback: 'The campaign’s pull came from meaning, not from describing the stone. That’s what makes it a classic example of association.' },
          { text: 'Every engagement-ring buyer since was manipulated by that campaign.', misconception: 'One campaign explains every buyer', feedback: 'One campaign can’t account for every buyer’s preference. People choose for many reasons and interpret ads in their own way.' },
        ],
      },
    },
    {
      id: 'ad-measure',
      title: 'Did the ad actually work?',
      takeaway: 'A sales rise after an ad isn’t proof it worked. Fair tests compare similar people with and without exposure; average effects are real but modest.',
      hook: 'Stride’s marketing team celebrates: sales doubled the month the campaign ran. That same month Stride cut its price, a big marathon came to town, and Omar, worn shoes and all, finally bought a pair.',
      predict: {
        prompt: 'Quick guess (no score): does the sales jump prove the ads worked?',
        options: ['Yes', 'No', 'Partly'],
        reveal: 'Not on its own. The price cut, the marathon and people who were going to buy anyway could each explain part of the jump. Pulling an ad’s effect apart from all of that is the hard part of measuring advertising.',
      },
      explain: [
        'An ad’s effect is hard to separate from prior interest, word of mouth, price changes and wider trends. Recall, clicks and stated intentions aren’t the same as **extra sales** the ad caused.',
        'A stronger test is a **[[randomised experiment]]**: show the ad to one random group, hold it back from a similar [[control group]], and compare. Even then effects can be small and noisy, so precise measurement can need very large samples.',
        'Across many studies, ads do affect brand sales, but **average effects are modest** and vary.',
      ],
      visual: { panel: 2, caption: 'A viewer’s gaze passes through lenses and filters before anything comes out the other side: exposure is not the same as effect.' },
      sources: [
        { label: 'Lewis & Rao (2015), measuring the returns to advertising', url: 'https://doi.org/10.1093/qje/qjv023' },
        { label: 'Sethuraman, Tellis & Briesch (2011), How Well Does Advertising Work?', url: 'https://doi.org/10.1509/jmkr.48.3.457' },
      ],
      example: {
        title: 'Design a fairer test for Stride',
        steps: [
          { text: 'Problem: the month’s sales mix the ads with the price cut, the marathon and shoppers like Omar whose shoes were already worn out.' },
          { text: 'Fix: randomly split similar customers. Group A sees the campaign; group B, the control, doesn’t. The price cut and the marathon hit both groups alike.' },
          { text: 'Compare purchases between the groups. Any difference is the ad’s **[[incremental|incremental-effect]]** effect, under those conditions.' },
          { text: 'Careful conclusion: “this exposure raised the chance of buying, here, by about this much.” Not “Stride’s ads made people want Stride.”' },
        ],
      },
      trails: [
        {
          id: 'ad-measure-recent',
          q: 'What has more recent research found about how well ads work?',
          a: 'Large data sets have mostly pushed estimates *down*. A 2021 study of TV advertising for 288 brands found effects much smaller than earlier research reported, with a sizable share not statistically distinguishable from zero. It also estimated that for over 80% of the brands, the last dollar spent on ads lost money. That doesn’t mean ads do nothing; typical effects are modest.',
          sources: [{ label: 'Shapiro, Hitsch & Tuchman (2021), TV advertising effectiveness and profitability', url: 'https://doi.org/10.3982/ECTA17674' }],
        },
        {
          id: 'ad-measure-ebay',
          q: 'Do search ads for a brand’s own name bring in extra sales?',
          a: 'Not necessarily. In large field experiments at eBay, published in 2015, ads on searches for the brand name had no measurable short-term benefit. Ads on other keywords did nudge new and infrequent users, but most of the spending went on frequent shoppers whose buying the ads didn’t change, so average returns were negative.',
          sources: [{ label: 'Blake, Nosko & Tadelis (2015), Consumer heterogeneity and paid search effectiveness', url: 'https://doi.org/10.3982/ECTA12423' }],
        },
        {
          id: 'ad-measure-observational',
          q: 'Can’t companies just compare people who saw an ad with people who didn’t?',
          a: 'That’s risky, because ads are targeted at people who may already be likely to buy. Across 15 large Facebook experiments, published in 2019, common observational methods often failed to reproduce the randomised results, even after adjusting for detailed demographic and behavioural data. Lewis and Rao call this selection bias a crippling concern for such methods.',
          sources: [{ label: 'Gordon et al. (2019), A comparison of approaches to advertising measurement', url: 'https://doi.org/10.1287/mksc.2018.1135' }, { label: 'Lewis & Rao (2015), measuring the returns to advertising', url: 'https://doi.org/10.1093/qje/qjv023' }],
        },
      ],
      check: {
        prompt: 'Which evidence would best show the Stride campaign itself increased sales?',
        options: [
          { text: 'Randomly chosen customers who saw the ads bought more than a control group.', correct: true, feedback: 'Yes. Random assignment means the price cut, the marathon and existing demand affect both groups alike, so the difference can be credited to the ads.' },
          { text: 'Sales doubled during the month the campaign was running.', misconception: 'Before-and-after proves cause', feedback: 'Tempting, but the price cut and the marathon happened that month too. A before-and-after rise can’t tell those apart from the ads.' },
          { text: 'The ads got millions of views and thousands of clicks.', misconception: 'Views and clicks = sales effect', feedback: 'Views and clicks show exposure and activity, not extra purchases. Many clickers might have bought anyway, or never bought at all.' },
          { text: 'Customers surveyed afterwards said they intend to buy Stride, and many said the ads were the reason.', misconception: 'Stated intent = purchase', feedback: 'Saying you intend to buy isn’t buying, and it still doesn’t separate the ads from the price cut. Intent is a weaker signal than measured sales.' },
        ],
      },
      retry: {
        prompt: 'A randomised test finds Stride’s ads raised purchases slightly. What can Stride fairly claim?',
        options: [
          { text: 'Under these conditions, seeing the ads slightly raised the chance of buying.', correct: true, feedback: 'Right. That’s the careful claim a good test supports: a probability shift, here, under these conditions.' },
          { text: 'The ads created a lasting love of the Stride brand among the people who saw them.', misconception: 'One lift = lasting preference', feedback: 'A lift in one test doesn’t show a lasting change in preference, and it doesn’t explain the mechanism behind it.' },
          { text: 'The effect was small, so advertising simply doesn’t work.', misconception: 'Small means nothing', feedback: 'Modest average effects are typical in the research and can still matter. Small isn’t zero.' },
          { text: 'Every buyer in the ad group bought because of the ads.', misconception: 'A group effect explains each person', feedback: 'A difference between groups doesn’t say which individuals were moved. Many in the ad group would have bought anyway.' },
        ],
      },
    },
  ],
  transfer: {
    intro: 'A new situation, no shoes this time. A local café, also made up, launches a campaign for its iced tea: groups of friends laughing together over tall glasses.',
    check: {
      prompt: 'Which statement about the café’s campaign is most careful?',
      options: [
        { text: 'It may tie the tea to friendship and bring it to mind, without guaranteeing sales.', correct: true, feedback: 'Yes. Association and salience acting on an existing goal, with no guaranteed result. That combines all four ideas.' },
        { text: 'It creates customers’ desire for friendship itself.', misconception: 'Ads invent needs from nothing', feedback: 'People wanted friendship long before this campaign. The ad links one drink to that existing goal.' },
        { text: 'It can’t affect anyone, because these days everyone knows perfectly well that ads are trying to sell them something.', misconception: 'Knowing about persuasion means immunity', feedback: 'Recognising persuasion helps people cope with it, but doesn’t switch influence off. Average effects are modest, not zero.' },
        { text: 'Its main route is information about the tea.', misconception: 'Misreading the route', feedback: 'Laughing friends tell you nothing about the tea itself. The campaign leans on association, linking the drink to a feeling.' },
      ],
    },
    retry: {
      prompt: 'Iced-tea sales rise the month the campaign runs, which is also the first hot month of the year. What should the café do before crediting the ads?',
      options: [
        { text: 'Compare similar periods or customers with and without the campaign, allowing for weather.', correct: true, feedback: 'Right. Without a fair comparison, the heat alone could explain the rise. A control group or matched periods separates the two.' },
        { text: 'Credit the ads, since sales rose while they were running.', misconception: 'Before-and-after proves cause', feedback: 'The first hot month would boost iced tea with or without ads. Timing alone can’t separate the two.' },
        { text: 'Count how many people liked the campaign post online.', misconception: 'Engagement = sales effect', feedback: 'Likes measure attention to the post, not extra tea sold. They don’t touch the weather problem either.' },
        { text: 'Ask the staff whether customers seemed to like the posters, since they see the customers every day.', misconception: 'Impressions = measurement', feedback: 'Staff impressions are worth hearing but can’t separate the ads from the heat. You need a comparison, not a vibe.' },
      ],
    },
  },
  recap: 'Advertising rarely invents a need: it informs, links products to identities, keeps them top of mind and tilts comparisons, for audiences who interpret and resist, and its real effect is usually modest and takes a fair comparison to measure.',
};

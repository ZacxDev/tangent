// Lesson: the-placebo-effect. Schema: lesson-data.js. Registers into window.lessonData (initialised there).
window.lessonData['the-placebo-effect'] = {
  title: 'The placebo effect: what really made Sam feel better?',
  minutes: 12,
  scenario: {
    name: 'Sam’s supplement',
    setup: 'Sam’s back pain flares, and on the worst day, at 8 out of 10, a friend recommends a $60 supplement. Two weeks later Sam’s pain is down to 3 and Sam tells everyone it worked. Sam, the pain scores and the price are made up. This is an illustration, not medical advice.',
  },
  interactives: {
    parts: {
      type: 'sorter',
      prompt: 'Break “Sam felt better after the supplement” into its parts. Where does each piece belong?',
      buckets: [
        { id: 'natural', label: 'Natural recovery' },
        { id: 'rtm', label: 'Regression to the mean' },
        { id: 'report', label: 'Reporting bias' },
        { id: 'expect', label: 'Expectation effect' },
        { id: 'drug', label: 'The supplement itself' },
      ],
      items: [
        { id: 'heal', text: 'Sam rested more, and the strained muscle healed over the fortnight.', bucket: 'natural', why: 'Bodies often repair themselves. This would have happened with no capsule at all.' },
        { id: 'worst', text: 'Sam started the capsules on the single worst day of the flare.', bucket: 'rtm', why: 'An unusually bad day tends to be followed by less extreme days, so starting at the peak builds in an apparent improvement.' },
        { id: 'polite', text: 'Asked by the friend, Sam says “loads better”, partly to avoid admitting $60 was wasted.', bucket: 'report', why: 'This changes what Sam says, not what Sam feels. Biased reporting is hard to tell apart from a real change.' },
        { id: 'belief', text: 'Expecting the pricey capsules to help, Sam genuinely notices the ache less.', bucket: 'expect', why: 'A real shift in felt pain driven by expectation is the placebo effect in the strict sense. Pain is where it most plausibly shows up.' },
        { id: 'extra', text: 'Any improvement beyond what identical dummy capsules produce in a fair trial.', bucket: 'drug', why: 'Only a comparison with a look-alike placebo can credit the active ingredient. Sam’s story alone can’t show this part exists.' },
        { id: 'typical', text: 'Sam’s pain on an ordinary week is about 3 out of 10.', bucket: 'rtm', why: 'If 3 is Sam’s usual level, drifting back there from 8 is what you would expect even with no treatment.' },
      ],
      observe: 'Most of Sam’s improvement has nothing to do with the capsule or with belief. Only one bucket is the supplement, and Sam’s story on its own can’t tell you whether that bucket holds anything.',
      note: 'Sam and the numbers are illustrative. Not medical advice.',
    },
    asthma: {
      type: 'compare',
      prompt: 'A real trial in asthma (Wechsler and colleagues, 2011). Each patient had all four treatments, in random order, on different visits. View each one.',
      facts: [
        { id: 'what', label: 'What patients got' },
        { id: 'active', label: 'Active drug in it?' },
        { id: 'fev', label: 'Measured lung function (FEV1) rise' },
        { id: 'felt', label: 'Self-rated improvement' },
      ],
      scenarios: [
        { id: 'albuterol', label: 'Albuterol inhaler', values: { what: 'A real bronchodilator inhaler', active: 'Yes', fev: '20%', felt: '50%' } },
        { id: 'placebo', label: 'Placebo inhaler', values: { what: 'An identical inhaler with no drug', active: 'No', fev: 'About 7%', felt: '45%' } },
        { id: 'sham', label: 'Sham acupuncture', values: { what: 'Needles that look real but aren’t', active: 'No', fev: 'About 7%', felt: '46%' } },
        { id: 'none', label: 'No intervention', values: { what: 'Nothing at all', active: 'No', fev: 'About 7%', felt: '21%' } },
      ],
      predict: {
        prompt: 'How will the placebo inhaler compare with the real one?',
        options: ['Worse on both measures', 'Close on how patients feel, far behind on lung function', 'About the same on both measures'],
      },
      observe: 'Lung function only rose beyond the no-treatment level with the real drug. But patients rated both placebos almost as helpful as albuterol, and far above doing nothing. Felt and measured came apart.',
      note: 'Published figures from 39 patients who completed a small [[crossover trial]], so the exact percentages are uncertain.',
    },
  },
  glossary: {
    'regression-to-the-mean': { term: 'Regression to the mean', def: 'A statistical pattern in repeated measurements: an unusually high or low reading tends to be followed by one closer to the average. It can make natural variation look like real change.', source: { label: 'Barnett, van der Pols & Dobson (2005), Regression to the mean', url: 'https://doi.org/10.1093/ije/dyh299' } },
    'crossover-trial': { term: 'Crossover trial', def: 'A trial in which every participant receives each of the treatments being compared, in a randomly assigned order, often with a rest period in between.', source: { label: 'National Cancer Institute, Dictionary: crossover study', url: 'https://www.cancer.gov/publications/dictionaries/cancer-terms/def/crossover-study' } },
    albuterol: { term: 'Albuterol', def: 'A bronchodilator: a medicine that relaxes and opens the air passages to the lungs, making breathing easier. It is used for asthma and COPD, and is also called salbutamol.', source: { label: 'MedlinePlus, Albuterol', url: 'https://medlineplus.gov/druginfo/meds/a607004.html' } },
    'sham-acupuncture': { term: 'Sham acupuncture', def: 'Simulated or fake acupuncture used as a comparison in trials, for example a device that pokes the skin but does not go into it.', source: { label: 'NCCIH, Acupuncture: what you need to know', url: 'https://www.nccih.nih.gov/health/acupuncture-what-you-need-to-know' } },
    'cochrane-review': { term: 'Cochrane review', def: 'A systematic review by Cochrane, an independent non-profit network of health researchers. It gathers and assesses all the research on one health question to summarise the best available evidence.', source: { label: 'Cochrane, About us', url: 'https://www.cochrane.org/about-us' } },
    'nocebo-effect': { term: 'Nocebo effect', def: 'Side effects or symptoms that appear because a person expects them, not because of the treatment itself. Trial patients given a dummy treatment sometimes report the side effects they were warned about.', source: { label: 'National Cancer Institute, Dictionary: nocebo effect', url: 'https://www.cancer.gov/publications/dictionaries/cancer-terms/def/nocebo-effect' } },
    'irritable-bowel-syndrome': { term: 'Irritable bowel syndrome', def: 'A group of symptoms that occur together, mainly repeated pain in the abdomen and changes in bowel movements, without visible signs of damage or disease in the digestive tract.', source: { label: 'NIDDK, Definition and facts for irritable bowel syndrome', url: 'https://www.niddk.nih.gov/health-information/digestive-diseases/irritable-bowel-syndrome/definition-facts' } },
    unblinded: { term: 'Unblinded (open-label)', def: 'Describes a study in which both the health providers and the patients know which treatment is being given. It is also called nonblinded or open-label.', source: { label: 'National Cancer Institute, Dictionary: open label study', url: 'https://www.cancer.gov/publications/dictionaries/cancer-terms/def/open-label-study' } },
  },
  concepts: [
    {
      id: 'plc-group-not-effect',
      title: 'A placebo group is not a placebo effect',
      takeaway: 'Improvement after a dummy treatment mixes natural recovery, regression to the mean, biased reporting and real expectation effects. Only the last is a placebo effect.',
      hook: 'Sam’s pain went from 8 to 3 in two weeks on the supplement. A friend says, “Even if it’s a placebo, the placebo effect clearly worked.” Is that the right conclusion?',
      predict: {
        prompt: 'Quick guess (no score): how much of Sam’s drop from 8 to 3 was caused by the capsule or by belief in it?',
        options: ['Nearly all of it', 'About half', 'Possibly very little'],
        reveal: 'Possibly very little. Back pain often settles on its own, and Sam started at the worst moment. Without a comparison, we can’t know how much the capsule or belief added.',
      },
      explain: [
        'When people improve after a dummy treatment, several things are mixed together. **Natural course**: many conditions ease on their own. **[[Regression to the mean|regression-to-the-mean]]**: people start treatment at their worst, and extreme readings tend to drift back toward normal.',
        '**Reporting bias**: treated people may describe symptoms more favourably. Only the fourth part, a genuine **expectation effect**, is a placebo effect in the strict sense.',
        'To separate them you need a group that gets **no treatment** at all. Most claims about placebo effects come from studies that never had one.',
      ],
      analogy: 'Watering a plant just as the rain arrives. It perks up, but the rain, the season and your watering are tangled together until you leave one plant unwatered.',
      sources: [
        { label: 'Hróbjartsson & Gøtzsche (2010), Cochrane review: placebo interventions for all clinical conditions', url: 'https://doi.org/10.1002/14651858.CD003974.pub3' },
        { label: 'Barnett, van der Pols & Dobson (2005), regression to the mean', url: 'https://doi.org/10.1093/ije/dyh299' },
      ],
      example: {
        title: 'Three groups untangle the story',
        steps: [
          { text: 'Imagine a fair test of Sam’s supplement with three groups of people with flaring back pain. These numbers are illustrative.' },
          { text: '**No treatment:** pain falls from 8 to 4. That drop is natural recovery plus regression to the mean.' },
          { text: '**Identical dummy capsules:** pain falls to 3.5. The extra half point is expectation plus any biased reporting.' },
          { text: '**Real supplement:** also 3.5. Nothing is left over for the supplement itself, even though everyone on it improved.' },
        ],
      },
      activity: { id: 'parts' },
      check: {
        prompt: 'In a trial, the placebo group’s pain drops by 40%. What does that show about the placebo effect?',
        options: [
          { text: 'On its own, very little; it needs a no-treatment group.', correct: true, feedback: 'Right. Natural recovery and regression to the mean also lower pain. Only the extra drop beyond a no-treatment group could be a placebo effect, plus any biased reporting.' },
          { text: 'That the placebo effect cut pain by 40%.', misconception: 'Placebo group change equals placebo effect', feedback: 'Tempting, because the group took a placebo and got better. But much of that drop would have happened with nothing at all.' },
          { text: 'That the pain was never real in the first place, only imagined by the patients.', misconception: 'Placebo response means imaginary illness', feedback: 'Improvement after a dummy pill doesn’t mean the pain was fake. Real pain can ease naturally or drift back from a peak.' },
          { text: 'That the trial’s active drug works, since even the placebo helped.', misconception: 'Placebo improvement validates the drug', feedback: 'The placebo group says nothing about the drug. A drug works only if it beats the placebo, not if the placebo group improves.' },
        ],
      },
      retry: {
        prompt: 'Why does starting the supplement on the worst day of the flare matter?',
        options: [
          { text: 'The worst day tends to be followed by better ones anyway.', correct: true, feedback: 'Yes. That is regression to the mean: an extreme reading tends to be followed by one closer to normal, so starting at the peak builds in an apparent improvement.' },
          { text: 'Supplements work best when pain is at its peak.', misconception: 'Timing boosts the treatment', feedback: 'Nothing here shows the capsule works better at the peak. The timing matters because of what the pain would have done without it.' },
          { text: 'It doesn’t matter; pain at any level drops at the same rate.', misconception: 'Ignoring the starting point', feedback: 'Starting points matter. People selected for an extreme first reading show the biggest drift back, with or without treatment.' },
          { text: 'It proves Sam’s pain was mostly in Sam’s head all along.', misconception: 'Placebo response means imaginary illness', feedback: 'A drop from a peak says nothing about the pain being imaginary. Real symptoms fluctuate, and peaks are followed by calmer days.' },
        ],
      },
      trails: [
        {
          id: 'plc-group-strongest',
          q: 'Are some kinds of placebo more powerful than others?',
          a: 'The big Cochrane review found larger placebo effects with **physical** placebos such as sham acupuncture, in outcomes that depend on the patient’s own report or cooperation, in small trials, and in trials set up to study placebo. Effects were also larger when patients weren’t told a placebo was possible. Several of those are settings where biased reporting is hard to rule out.',
          sources: [{ label: 'Hróbjartsson & Gøtzsche (2010), Cochrane review: placebo interventions for all clinical conditions', url: 'https://doi.org/10.1002/14651858.CD003974.pub3' }],
        },
        {
          id: 'plc-group-rtm-fools',
          q: 'When is regression to the mean most likely to fool you?',
          a: 'Barnett and colleagues describe it as a statistical effect that can make natural variation in repeated data look like real change. It grows with **measurement error**, and when follow-up looks only at people picked for an unusual first reading. They say it should always be considered as a possible cause of an observed change.',
          sources: [{ label: 'Barnett, van der Pols & Dobson (2005), Regression to the mean', url: 'https://doi.org/10.1093/ije/dyh299' }],
        },
        {
          id: 'plc-group-ethics',
          q: 'Is it ethical to give sick people a dummy treatment in a trial?',
          a: 'The World Medical Association’s Declaration of Helsinki says a new treatment should normally be tested against the best proven one. A placebo or no treatment is acceptable when no proven treatment exists, or when there are compelling scientific reasons and participants face no extra risk of serious or irreversible harm. It warns that extreme care must be taken to avoid abusing this option.',
          sources: [{ label: 'World Medical Association, Declaration of Helsinki', url: 'https://www.wma.net/policies-post/wma-declaration-of-helsinki/' }],
        },
      ],
    },
    {
      id: 'plc-felt-measured',
      title: 'Felt better is not the same as measured better',
      takeaway: 'Placebos can shift how people rate their symptoms while objective measures stay put. Self-reports and measurements answer different questions.',
      hook: 'Sam reads about a trial where people with asthma tried a real inhaler, a dummy inhaler, fake acupuncture and nothing at all. If patients feel helped, are their lungs helped too?',
      explain: [
        'In this asthma trial, the real [[albuterol]] inhaler raised measured lung function by 20%. The dummy inhaler, [[sham acupuncture]] and no treatment each managed about 7%.',
        'Yet patients rated their improvement at 50% for albuterol, 45% and 46% for the two placebos, and only 21% for no treatment. The placebos changed how people felt, not how their airways worked.',
        'The authors concluded that **self-reports** can be unreliable. They also said how patients feel matters, so both readings are worth holding.',
      ],
      analogy: 'A comfier car seat makes a long drive feel shorter. The trip feels better, but the distance and the fuel gauge haven’t changed.',
      visual: { panel: 1, caption: 'Identical paths split in two: a glowing stream of how people feel and a thin measured trace that does not follow it.' },
      sources: [{ label: 'Wechsler et al. (2011), NEJM: albuterol, placebo, sham acupuncture or no intervention in asthma', url: 'https://doi.org/10.1056/NEJMoa1103319' }],
      example: {
        title: 'Reading the four arms',
        steps: [
          { text: '**Start with no intervention:** lung function still rose about 7%. That is the baseline drift with no treatment.' },
          { text: '**Placebo inhaler and sham acupuncture:** also about 7%. Nothing measurable beyond doing nothing.' },
          { text: '**Albuterol:** 20%. The extra 13 or so points over doing nothing is the drug’s measurable effect.' },
          { text: '**Now the ratings:** 45% and 46% for placebos versus 21% for nothing. The gap is in how patients felt and reported, not in their lungs.' },
        ],
      },
      activity: { id: 'asthma' },
      check: {
        prompt: 'In the asthma trial, why is the no-intervention arm so useful?',
        options: [
          { text: 'It shows how much changed with no treatment at all.', correct: true, feedback: 'Right. Lung function rose about 7% even with nothing, so the placebos’ 7% was no extra effect. Without that arm, it might have looked like one.' },
          { text: 'It proves the placebos were worthless in every sense.', misconception: 'Self-reports never matter', feedback: 'Patients felt more helped by the placebos than by nothing, and how people feel matters. What the arm shows is that their lungs weren’t helped.' },
          { text: 'It isn’t useful; the placebo arm already controls for everything.', misconception: 'Placebo arm controls for natural course', feedback: 'A placebo arm mixes natural change with expectation and reporting. Only a no-treatment arm separates natural change out.' },
          { text: 'It shows the patients who got nothing were sicker to begin with.', misconception: 'Misreading a crossover design', feedback: 'In this crossover trial each patient had all four arms on different visits, so the groups were the same people.' },
        ],
      },
      retry: {
        prompt: 'A friend with asthma says a dummy inhaler would be fine, since patients rated it nearly as helpful as the real one. What does the trial suggest?',
        options: [
          { text: 'Feeling helped and being helped came apart here.', correct: true, feedback: 'Yes. The placebo inhaler did nothing measurable for lung function beyond no treatment, even though patients rated it nearly as well. Feeling better is not proof the airways improved.' },
          { text: 'The friend is right: if it feels as good, it works as well.', misconception: 'Felt improvement equals objective improvement', feedback: 'Tempting, because the ratings were close. But measured lung function rose 20% with albuterol and only about 7% with the placebo.' },
          { text: 'Neither inhaler did anything; all improvement was in patients’ heads.', misconception: 'Dismissing the measured drug effect', feedback: 'Albuterol clearly raised measured lung function, by 20% against about 7%. The drug had a real objective effect.' },
          { text: 'Placebos improve lung function, just a bit less than the drug.', misconception: 'Placebo arm change equals placebo effect', feedback: 'The placebos’ 7% rise matched no treatment. It was baseline drift, not an effect of the placebo.' },
        ],
      },
      trails: [
        {
          id: 'plc-felt-fev1',
          q: 'What exactly is FEV1, and how is it measured?',
          a: 'FEV1 is the forced expiratory volume in one second: how much air you can blow out in the first second of a hard breath. It is measured with **spirometry**, a lung function test in which you take a deep breath and blow as hard as you can into a tube connected to a small machine. In the asthma trial, spirometry was repeated over two hours at each visit.',
          sources: [{ label: 'Wechsler et al. (2011), NEJM: albuterol, placebo, sham acupuncture or no intervention in asthma', url: 'https://doi.org/10.1056/NEJMoa1103319' }, { label: 'NHLBI, Lung function tests', url: 'https://www.nhlbi.nih.gov/health/lung-tests' }],
        },
        {
          id: 'plc-felt-double-blind',
          q: 'What does “double-blind” mean, and was the asthma trial double-blind?',
          a: 'In a **double-blind** trial neither the participants nor the researchers know who is getting which treatment until the trial is over, which makes the results less likely to be biased. The asthma study is described as a double-blind crossover study, with each patient going through every arm three times across twelve visits.',
          sources: [{ label: 'National Cancer Institute, Dictionary: double-blind study', url: 'https://www.cancer.gov/publications/dictionaries/cancer-terms/def/double-blind-study' }, { label: 'Wechsler et al. (2011), NEJM: albuterol, placebo, sham acupuncture or no intervention in asthma', url: 'https://doi.org/10.1056/NEJMoa1103319' }],
        },
        {
          id: 'plc-felt-sham',
          q: 'Does real acupuncture beat sham acupuncture?',
          a: 'Often by less than it beats no treatment. The US National Center for Complementary and Integrative Health notes that in many studies acupuncture’s benefit was greater against no treatment than against sham acupuncture. It concludes that **nonspecific effects**, such as belief in the treatment and the practitioner relationship, contribute to acupuncture’s effect on pain and other symptoms.',
          sources: [{ label: 'NCCIH, Acupuncture: what you need to know', url: 'https://www.nccih.nih.gov/health/acupuncture-what-you-need-to-know' }],
        },
      ],
    },
    {
      id: 'plc-expectation-real',
      title: 'Expectation effects are real, mostly for pain and nausea',
      takeaway: 'Expectation can genuinely change felt pain and nausea, and expecting harm can create reported side effects. The effects are modest and vary widely.',
      hook: 'So is the placebo effect just a myth? Sam’s friend, who once quit cholesterol pills over aching muscles, isn’t so sure.',
      explain: [
        'A [[Cochrane review]] of 234 trials found no important placebo effects in general. But in some settings placebos can influence **patient-reported** outcomes, especially pain and nausea. The effect on pain varied from negligible to clinically important.',
        'Brain research links placebo pain relief to expectation and learning, involving systems that use opioids and dopamine.',
        'The mirror image is the **[[nocebo|nocebo-effect]]** effect: expecting harm can produce reported harm.',
      ],
      analogy: 'Bracing for a dentist’s drill makes it hurt more; being told “this bit is easy” can make it hurt less. The tooth is the same, but the experience is not.',
      sources: [
        { label: 'Hróbjartsson & Gøtzsche (2010), Cochrane review: placebo interventions for all clinical conditions', url: 'https://doi.org/10.1002/14651858.CD003974.pub3' },
        { label: 'Wager & Atlas (2015), The neuroscience of placebo effects', url: 'https://doi.org/10.1038/nrn3976' },
        { label: 'Howard et al. (2021), statin, placebo and no-treatment crossover trial', url: 'https://doi.org/10.1016/j.jacc.2021.07.022' },
      ],
      example: {
        title: 'A nocebo test with statins',
        steps: [
          { text: 'People who had quit statins over side effects each rotated through months of statin tablets, placebo tablets and empty bottles. 49 completed a year.' },
          { text: '**Daily symptom scores**, on a 1 to 100 scale, averaged 8.0 in months with no tablets.' },
          { text: 'They averaged 16.3 on the statin and 15.4 on placebo, with no significant difference between the two.' },
          { text: 'So about 90% of the symptoms from taking statin tablets also came from dummy tablets. Expecting side effects produced most of them.' },
        ],
      },
      check: {
        prompt: 'Where does the Cochrane review suggest placebo effects most plausibly show up?',
        options: [
          { text: 'Patient-reported outcomes, especially pain and nausea.', correct: true, feedback: 'Right. Those are experienced and reported by the patient, which fits expectation effects. Even there, the authors note biased reporting is hard to rule out.' },
          { text: 'Across almost every condition, as powerful as many real drugs.', misconception: 'Placebos are powerful medicine', feedback: 'A popular idea, but the review found no important clinical effects in general. Effects were modest and concentrated in subjective outcomes.' },
          { text: 'Nowhere: placebo effects were shown to be zero.', misconception: 'Placebo effects are a myth', feedback: 'That overshoots. The review found possible effects on pain and nausea, and brain research shows expectation can change pain.' },
          { text: 'Mainly in objective measures such as blood tests, scans and lung function readings.', misconception: 'Placebos change objective measures most', feedback: 'It’s the reverse. The asthma trial shows a placebo shifting ratings while lung function stayed at the no-treatment level.' },
        ],
      },
      retry: {
        prompt: 'In the statin trial, symptoms were 8.0 with no tablets, 16.3 on statin and 15.4 on placebo. What best explains the placebo months?',
        options: [
          { text: 'A nocebo effect: expecting side effects produced them.', correct: true, feedback: 'Yes. Dummy tablets roughly doubled symptoms compared with empty months, almost as much as the statin. Expecting harm created most of the reported harm.' },
          { text: 'The placebo tablets secretly contained some statin.', misconception: 'Explaining away the nocebo effect', feedback: 'Nothing suggests that. The design compared real statin, inert placebo and empty bottles, and the similarity is the point of the result.' },
          { text: 'Statins don’t cause any symptoms, so all three numbers are noise.', misconception: 'Dismissing a measured difference', feedback: 'The 8.0 versus 15.4 and 16.3 gap was significant, not noise. What matters is that statin and placebo were alike.' },
          { text: 'Regression to the mean, since symptoms were worst at the start.', misconception: 'Regression explains everything', feedback: 'Regression is a real trap, but here empty-bottle months stayed low while tablet months, real or dummy, ran high. Taking a tablet raised symptoms.' },
        ],
      },
      trails: [
        {
          id: 'plc-expect-naloxone',
          q: 'How do we know placebo pain relief involves the brain’s own opioids?',
          a: 'A classic 1978 study gave patients recovering from wisdom-tooth surgery either a placebo or **naloxone**, a drug that blocks opioids. Naloxone raised pain in people whose pain had eased on placebo, but not in those it hadn’t helped. The authors concluded that the release of endorphins, the body’s own opioids, mediates placebo pain relief.',
          sources: [{ label: 'Levine, Gordon & Fields (1978), The mechanism of placebo analgesia, Lancet', url: 'https://doi.org/10.1016/S0140-6736(78)92762-9' }, { label: 'MedlinePlus, Naloxone injection', url: 'https://medlineplus.gov/druginfo/meds/a612022.html' }],
        },
        {
          id: 'plc-expect-price',
          q: 'Does a pricier placebo work better?',
          a: 'In one small experiment, 82 volunteers got identical placebo pills described as a new painkiller, then a series of electric shocks to the wrist. Told the pill cost $2.50 a dose, 85% reported less pain; told it was marked down to 10 cents, 61% did. It was a small lab study, but it fits Sam’s $60 capsule uncomfortably well.',
          sources: [{ label: 'Waber, Shiv, Carmon & Ariely (2008), Commercial features of placebo and therapeutic efficacy, JAMA', url: 'https://doi.org/10.1001/jama.299.9.1016' }, { label: 'Duke Today (2008), placebo price study', url: 'https://today.duke.edu/2008/03/placeboprice.html' }],
        },
        {
          id: 'plc-expect-statin-after',
          q: 'Did the statin trial change what its participants did?',
          a: 'Partly. Six months after the trial, 30 of the 60 people who started it were back taking statins. The authors also warned clinicians not to read the timing of symptoms, starting or stopping with the tablets, as proof the drug caused them, because the pattern was identical on placebo.',
          sources: [{ label: 'Howard et al. (2021), statin, placebo and no-treatment crossover trial', url: 'https://doi.org/10.1016/j.jacc.2021.07.022' }],
        },
      ],
    },
    {
      id: 'plc-open-label',
      title: 'Placebos without deception, and what’s unsettled',
      takeaway: 'Open-label placebo results are suggestive but rest on small, unblinded trials with self-reported outcomes. Treat “I felt better” as a question, not an answer.',
      hook: 'A website tells Sam that placebos work even when you know they’re placebos, so Sam might as well keep buying the capsules. What does the evidence actually say?',
      explain: [
        'In one trial, 80 people with [[irritable bowel syndrome]] got either pills openly described as inert, or no treatment. After three weeks the placebo group reported more global improvement, a mean score of 5.0 against 3.9.',
        'That is suggestive, but the trial was small and short, **[[unblinded]]** by design, and its outcomes were **self-reported**, which is exactly where reporting bias lives.',
        'Still debated: how large true placebo effects are, and whether open-label placebos help beyond reporting.',
      ],
      sources: [{ label: 'Kaptchuk et al. (2010), Placebos without deception, PLoS ONE', url: 'https://doi.org/10.1371/journal.pone.0015591' }],
      example: {
        title: 'Weighing the open-label result',
        steps: [
          { text: '**Strength:** it compared placebo with no treatment, with the same quality of contact with clinicians, so natural recovery was controlled for.' },
          { text: '**Weakness:** everyone knew which group they were in. People given pills may report more improvement than people given nothing.' },
          { text: '**Weakness:** the outcomes were ratings of symptoms, with no objective measure to check them against.' },
          { text: '**Verdict:** worth following up, as the authors themselves said, but not proof. And it says nothing about whether Sam’s $60 capsules do anything.' },
        ],
      },
      check: {
        prompt: 'What is the main reason to be cautious about the open-label placebo trial?',
        options: [
          { text: 'Unblinded, small, with self-reported outcomes.', correct: true, feedback: 'Right. When people know they got pills and rate their own symptoms, reporting bias can masquerade as an effect. The result is suggestive, not settled.' },
          { text: 'It had no comparison group, so natural recovery wasn’t controlled.', misconception: 'Misremembering the design', feedback: 'It did have one: a no-treatment group with the same clinician contact. The problem is that nobody was blind to their group.' },
          { text: 'Open-label placebos can’t possibly work, because the patients knew the pills were inert.', misconception: 'Knowing must cancel any effect', feedback: 'That’s an assumption, not evidence. The trial’s result is possible; the issue is that its design can’t rule out biased reporting.' },
          { text: 'There’s no reason for caution; it proves placebos work without deception.', misconception: 'One small trial settles it', feedback: 'One small, unblinded trial can’t prove that. Even its authors called for further research.' },
        ],
      },
      retry: {
        prompt: 'Sam asks: “If open-label placebos might work, does that show my supplement worked?” What’s the best answer?',
        options: [
          { text: 'No. Sam’s drop fits natural recovery and regression even if the capsule did nothing.', correct: true, feedback: 'Exactly. Sam’s story has no comparison, so it can’t separate the supplement from natural course, regression to the mean and reporting.' },
          { text: 'Yes. If placebos work, then anything Sam believes in works.', misconception: 'Placebo effects validate any remedy', feedback: 'Tempting logic, but the open-label result is uncertain, and even a real expectation effect wouldn’t show the supplement itself does anything.' },
          { text: 'Yes, because Sam’s pain really did fall from 8 to 3.', misconception: 'After therefore because of', feedback: 'The fall is real, but it happening after the capsule doesn’t mean the capsule caused it. Back pain often settles on its own.' },
        ],
      },
      trails: [
        {
          id: 'plc-open-since',
          q: 'Have open-label placebos been tested more since 2010?',
          a: 'Yes. A 2021 meta-analysis pooled 11 trials comparing open-label placebo with no treatment, in conditions including back pain, cancer-related fatigue, depression and irritable bowel syndrome. It found a sizeable average effect, but the trials varied a lot and had a moderate risk of bias. The authors called the research promising but still in its infancy.',
          sources: [{ label: 'von Wernsdorff et al. (2021), Effects of open-label placebos, Scientific Reports', url: 'https://doi.org/10.1038/s41598-021-83148-6' }],
        },
        {
          id: 'plc-open-doctors',
          q: 'Can a doctor prescribe a placebo?',
          a: 'In the US, the American Medical Association’s ethics code allows it only without deception. The doctor should enlist the patient’s cooperation and get their general consent to receiving a placebo, though not necessarily say when. It also warns against using a placebo just to placate a difficult patient, and says secret use may undermine trust.',
          sources: [{ label: 'AMA Code of Medical Ethics, Opinion 2.1.4: Use of placebo in clinical practice', url: 'https://code-medical-ethics.ama-assn.org/ethics-opinions/use-placebo-clinical-practice' }],
        },
        {
          id: 'plc-open-supplements',
          q: 'Doesn’t a supplement have to prove it works before it’s sold?',
          a: 'Not in the United States. The FDA says the companies that make and sell dietary supplements are responsible for evaluating their safety and labeling before marketing, and the FDA can act against a product that is adulterated or misbranded once it is on sale. There is no FDA approval step showing a supplement works.',
          sources: [{ label: 'US Food and Drug Administration, Dietary supplements', url: 'https://www.fda.gov/food/dietary-supplements' }],
        },
      ],
    },
  ],
  transfer: {
    intro: 'A new situation. During her worst week of sleeplessness, Ana starts a herbal sleep tea. A fortnight later she says she’s sleeping much better and recommends it to everyone. Ana is made up. This is an illustration, not medical advice.',
    check: {
      prompt: 'Before crediting the tea, what should Ana ask first?',
      options: [
        { text: 'Would my sleep have improved anyway after such a bad week?', correct: true, feedback: 'Right. She started at her worst, so natural recovery and regression to the mean could explain the improvement with no tea at all.' },
        { text: 'How strongly do I believe the tea works?', misconception: 'Belief strength settles it', feedback: 'Belief might shape how she feels, but it doesn’t separate the tea from natural recovery. The first question is what would have happened anyway.' },
        { text: 'Did other people say it worked for them too?', misconception: 'More testimonials are evidence', feedback: 'More stories share the same flaw: people try remedies when they’re at their worst. Many uncontrolled stories still lack a comparison.' },
        { text: 'Nothing: she slept better after the tea, so it worked.', misconception: 'After therefore because of', feedback: 'Improving after a remedy isn’t the same as improving because of it. Sleep, like back pain, often bounces back after a bad spell.' },
      ],
    },
    retry: {
      prompt: 'Which study would best separate natural recovery, expectation and the effect of the tea itself?',
      options: [
        { text: 'Real tea, a look-alike dummy tea and no tea, compared on a sleep measure.', correct: true, feedback: 'Yes. No tea captures natural recovery, the dummy captures expectation and reporting, and only the real tea beating the dummy credits the tea.' },
        { text: 'Asking 1,000 tea buyers whether they now sleep better.', misconception: 'A large survey replaces a control group', feedback: 'A big sample doesn’t fix a missing comparison. Buyers start when sleep is bad, and their answers carry reporting bias.' },
        { text: 'Comparing the real tea against no tea at all, with nothing else.', misconception: 'No-treatment control alone is enough', feedback: 'Closer, but expectation and reporting could still explain a difference. A look-alike dummy tea is needed to separate the tea from belief in it.' },
        { text: 'Comparing the real tea only with a dummy tea, with no other group.', misconception: 'Placebo arm controls for everything', feedback: 'This would show whether the tea beats a dummy, but not how much of everyone’s improvement was natural recovery. The no-tea group adds that.' },
      ],
    },
  },
  recap: 'Feeling better after a treatment mixes natural recovery, regression to the mean, biased reporting and real expectation effects, mostly on pain and nausea, so only a fair comparison with placebo and no treatment can show what the treatment itself did.',
};

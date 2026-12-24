## The core idea

Whenever a measurement is partly a stable quality and partly something that won't repeat, an unusually high or low reading tends to be followed by one closer to the average. Nothing pushes it back. The part that made the first reading extreme simply doesn't come round again in the same direction. Barnett, van der Pols and Dobson put it in one sentence: regression to the mean is "a statistical phenomenon that can make natural variation in repeated data look like real change", and it happens "when unusually large or small measurements tend to be followed by measurements that are closer to the mean" ([Barnett et al., 2005](https://doi.org/10.1093/ije/dyh299)).

The danger lies in what people conclude. Act on someone *because* their reading was extreme, and the next reading will usually look better (or worse) whether or not your action did anything.

## Score = stable part + luck

Think of any observed score as a stable part plus a part that varies from occasion to occasion. Barnett and colleagues call the second part random error: "a non-systematic variation in the observed values around a true mean", which can be measurement error or genuine short-term fluctuation in the person. A *consistent* bias does not cause regression; only the part that varies does. Here, "luck" is shorthand for that varying part: a headwind, a slow start, a bad night's sleep.

How strongly a group's second scores fall back depends on how closely the two occasions agree, measured by the correlation between them. Healy and Goldstein give the textbook form: if a first score sits some distance from its mean, the expected second score sits only the correlation times that distance from *its* mean (in standardised units), and this is always less than the first distance "except in the limiting case of perfect correlation" ([Healy & Goldstein, 1978](https://doi.org/10.1080/03014467800002891)). Kahneman and Tversky made the same point: given two measures with equal spread, saying "Y is regressive with respect to X" and "the correlation between Y and X is less than unity" are logically equivalent ([Kahneman & Tversky, 1973](https://doi.org/10.1037/h0034747)).

A handy working rule follows, assuming the stable part and the luck are independent and the spread stays the same:

**expected retest = mean + r × (first score − mean)**

where r is the test–retest correlation. In the same model, the share of the spread that comes from luck (the within-person variance) is 1 − r, which is how Barnett and colleagues split the total variance. More luck means a lower r and a bigger fall-back. No luck at all (r = 1) means no regression.

**Illustration (hypothetical).** A school class runs a 100 m trial in September. The class average is 16.0 seconds. Lower is better, so the 10 slowest runners have the *highest* times, averaging 19.0 s. Suppose half the spread in times is luck, so r = 0.5. Their expected October average is 16.0 + 0.5 × (19.0 − 16.0) = **17.5 s**: about 1.5 seconds faster, with no change in anyone's ability. The 10 fastest, averaging 13.6 s, would be expected to run 16.0 + 0.5 × (13.6 − 16.0) = **14.8 s**: slower. Both tails move toward the middle.

## Selecting on an extreme guarantees a fall-back

The effect is small for a randomly chosen person and large for a group picked *because* it was extreme. Barnett and colleagues report that it "becomes more noticeable with increasing measurement error and when follow-up measurements are only examined on a sub-sample selected using a baseline value", and that it grows as the correlation falls and as the cut-off moves further into either tail. Their example: pick people whose cholesterol reading falls below a cut-off, and most of that group are people whose true level is above the cut-off but who had an unluckily low reading. On remeasurement they drift back up, and the group's average rises with no real change.

This is how Francis Galton found the effect. Using the heights of 930 adult children and their 205 sets of parents, he found that a child's deviation from the average was, on average, about two-thirds of the parents' deviation, and that the same law applied "with sufficient closeness both to tallness and shortness" ([Galton, 1886](https://doi.org/10.2307/2841583)). Tall parents tended to have shorter children, short parents taller ones. Galton called it "regression towards mediocrity". Stigler traces the concept's later history, misunderstandings included ([Stigler, 1997](https://doi.org/10.1177/096228029700600202)).

## The false-cause trap

Regression becomes harmful when it is mistaken for the effect of whatever happened between the two measurements. Kahneman and Tversky observed that people rarely expect regression where it is bound to occur, and that when they do notice it they tend to invent spurious explanations for it. They pointed to explanations in the research literature that had done exactly that.

The best-known case is Kahneman's own. In his Nobel autobiography he describes trying to teach Israeli Air Force flight instructors that praise works better than punishment. A seasoned instructor objected: when he praised a cadet for a clean manoeuvre, the next attempt was usually worse; when he screamed at a cadet for a bad one, the next was usually better. Kahneman realised the instructor had observed regression and credited it to his own reactions: "because we tend to reward others when they do well and punish them when they do badly, and because there is regression to the mean, it is part of the human condition that we are statistically punished for rewarding others and rewarded for punishing them" ([Kahneman, 2002](https://www.nobelprize.org/prizes/economic-sciences/2002/kahneman/biographical/)). He then had participants toss coins at a target behind their backs, with no feedback: the best first throwers mostly did worse on their second try, and vice versa. The 1973 paper uses the same flight-school problem: because performance is not perfectly reliable, pilots who do exceptionally well on one trial are likely to do worse on the next whatever the instructor says. It is an anecdote, not a controlled study, but the logic is exact.

Barnett and colleagues give a public-health example: part of the 90% fall in meningitis C cases in the UK after an immunisation programme began *could* be due to a very bad year being likely to be followed by a better one. That doesn't mean the programme failed, only that regression must be ruled out before crediting it with the whole fall.

## Guarding against it

Barnett and colleagues recommend assuming regression has taken place "unless the data show otherwise", and list design defences:

- **A randomly allocated comparison group.** If people are randomly split, both groups regress equally, so the comparison group's change estimates the regression (plus any placebo effect), and the difference between groups estimates the real effect. In their own trial data, restricting to people with low baseline readings produced an apparent rise in the *placebo* group that was consistent with regression alone.
- **Several baseline measurements.** Selecting on the average of two or more readings, or on a later reading, reduces the effect. The biggest gain comes from the second measurement, and extra readings help less and less. Multiple baselines reduce the problem but are unlikely to eliminate it.
- **Don't recruit on one extreme reading.** Selecting on a single baseline value is precisely the condition that makes regression large.

## What is debated, and the limits

The mathematics is settled. What is open in any particular case is *how much* of an observed change is regression and how much is real; that is an empirical question each time, and regression is not proof that an intervention did nothing. Real change and regression can happen together: the slow sprinters might get faster from drills *and* from luck evening out.

Regression is also not a force pulling everyone toward average. Healy and Goldstein stress that it concerns averages of expected values, and that the "mean" being regressed toward depends on which population you treat the person as belonging to. Its causes include not just measurement error but genuine short-term fluctuations and individual differences in rates of change, so it is not "merely a statistical artefact". The simple rule above assumes a straight-line relationship and roughly equal spread on both occasions; with very different spreads or a non-linear relationship the picture is less simple.

**Scientific sources**

1. Galton, F. (1886). "[Regression towards mediocrity in hereditary stature](https://doi.org/10.2307/2841583)." *Journal of the Anthropological Institute of Great Britain and Ireland*, 15, 246–263.
2. Barnett, A. G., van der Pols, J. C., & Dobson, A. J. (2005). "[Regression to the mean: what it is and how to deal with it](https://doi.org/10.1093/ije/dyh299)." *International Journal of Epidemiology*, 34, 215–220. (A correction was published in 2015.)
3. Healy, M. J. R., & Goldstein, H. (1978). "[Regression to the mean](https://doi.org/10.1080/03014467800002891)." *Annals of Human Biology*, 5, 277–280.
4. Kahneman, D., & Tversky, A. (1973). "[On the psychology of prediction](https://doi.org/10.1037/h0034747)." *Psychological Review*, 80, 237–251.
5. Kahneman, D. (2002). "[Biographical](https://www.nobelprize.org/prizes/economic-sciences/2002/kahneman/biographical/)." *The Nobel Prize in Economic Sciences 2002* (autobiography).
6. Stigler, S. M. (1997). "[Regression towards the mean, historically considered](https://doi.org/10.1177/096228029700600202)." *Statistical Methods in Medical Research*, 6, 103–114.

## The core idea

Probability is a disciplined language for uncertainty: it assigns numbers from 0 (impossible) to 1 (certain) to events, given a model of what outcomes count and what evidence is available. It does not make the future predictable; it makes assumptions and uncertainty explicit. A probability can describe a long-run frequency (roughly 20 rainy days per 100 comparable days) or a degree of belief given current information. Those interpretations overlap, but neither is a magic property of an event independent of how it is defined.

The practical question is not just “How likely?” but “How likely, under which conditions, and compared with what else?” A 20% chance means about one in five across many comparable cases—not that this particular outcome is “partly” happening.

## A few essential moves

- **Complement:** if an event has probability *p*, its not-happening has probability 1 − *p*.
- **“A or B”:** add their probabilities, then subtract the overlap: P(A or B) = P(A) + P(B) − P(A and B). If they cannot both happen, the overlap is zero. [OpenStax’s introductory text](https://openstax.org/books/introductory-statistics-2e/pages/3-3-two-basic-rules-of-probability) lays out these rules and the multiplication rule.
- **“A and B”:** P(A and B) = P(A) × P(B given A). Only when A and B are independent—learning A happened does not change B’s probability—can this become P(A) × P(B). “Mutually exclusive” is different: two events cannot happen together, so they are generally dependent if either has nonzero probability.
- **“A given B”:** conditional probability narrows the reference group to cases where B occurred. Bayes’ rule turns this around: update a starting rate (the **prior/base rate**) using how expected the evidence is under competing explanations. In odds form, prior odds × likelihood ratio = posterior odds.

Base rates matter because vivid evidence can still be common among cases where the hypothesis is false. Before updating, define the alternatives, the relevant comparison group, and how reliable the evidence is.

## A worked example

Imagine a delivery service’s tracking system flags parcels it predicts will arrive late. In a hypothetical batch of 100 comparable deliveries, 10 are actually late. The flag catches 80% of late parcels, and also flags 20% of on-time parcels. A particular parcel is flagged. How likely is it to be late?

Count cases: of 10 late parcels, 8 are flagged. Of the 90 on-time parcels, 18 are also flagged. So there are 26 flags total, of which 8 are late: 8/26 ≈ **30.8%**. Equivalently, Bayes’ rule gives (0.10 × 0.80) / [(0.10 × 0.80) + (0.90 × 0.20)] = 0.08/0.26 ≈ 0.308.

The alert raises the chance from 10% to about 31%, but a flag is still more likely to accompany an on-time parcel (18 cases) than a late one (8). This is a made-up illustration, not a claim about any real service. It assumes the rates apply to this parcel, the alert is classified consistently, and those conditional rates are accurate. Changing the route, season, or model can change the answer.

## What the math can and cannot say

Probability rules are exact once the events and model are specified; choosing a useful model is not. Independence is an assumption to check, not a default: two daily observations may share weather, equipment, or other causes. Small samples fluctuate, and a precise-looking decimal cannot rescue biased or mismatched data. A forecast of 30% is not a promise that an event will happen three times in every ten cases; calibration is assessed across many comparable forecasts.

Intuition often substitutes resemblance, ease of recall, or an initial number for evidence. Tversky and Kahneman’s classic account describes representativeness, availability, and anchoring as useful shortcuts that can systematically mislead judgments under uncertainty ([Science, 1974](https://doi.org/10.1126/science.185.4157.1124)). In choices, probability is also not the same as value: prospect theory reports that people’s decisions can depend on framing, reference points, and how probabilities are psychologically weighted, rather than treating stated odds linearly ([Kahneman & Tversky, 1979](https://doi.org/10.2307/1914185)).

Game theory adds strategic uncertainty: in a mixed strategy, a player randomizes among actions to avoid being predictable, and the probabilities can be chosen to make an opponent indifferent between responses. These are probabilities over strategies in a specified game—not forecasts that nature will choose a move ([Saylor Academy, *Introduction to Economic Analysis*, §16.3](https://saylordotorg.github.io/text_introduction-to-economic-analysis/s17-03-mixed-strategies.html)).

## Keep following the thread

- [OpenStax, *Introductory Statistics 2e*, “Two Basic Rules of Probability”](https://openstax.org/books/introductory-statistics-2e/pages/3-3-two-basic-rules-of-probability) — events, conditional probability, independence, addition and multiplication rules.
- [Tversky & Kahneman, “Judgment under Uncertainty: Heuristics and Biases” (1974)](https://doi.org/10.1126/science.185.4157.1124) — classic research on representativeness, availability, and anchoring.
- [Kahneman & Tversky, “Prospect Theory: An Analysis of Decision under Risk” (1979)](https://doi.org/10.2307/1914185) — how actual choices under risk can depart from simple expected-utility models.
- [Saylor Academy, *Introduction to Economic Analysis*, “Mixed Strategies”](https://saylordotorg.github.io/text_introduction-to-economic-analysis/s17-03-mixed-strategies.html) — strategic randomization and expected payoffs.

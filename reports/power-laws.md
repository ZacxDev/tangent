# Power Laws

## A shape with an unusually long tail

A power law describes how often large values occur: above a lower cutoff, probability falls roughly as a power of size. In a common continuous form, density is *p(x) ∝ x⁻ᵅ*; the chance of exceeding *x* follows a power too, with an exponent shifted by one. Intuitively, multiplying size by the same factor tends to multiply rarity by a similar factor. On a log–log plot, an ideal power law appears as a straight line over its range. [Newman’s review](https://arxiv.org/abs/cond-mat/0412004) surveys Pareto and Zipf forms.

Unlike a normal, bell-shaped distribution—which clusters around a typical value and has rapidly shrinking tails—a power-law tail makes extreme values more common. A city or network hub can be far larger than the median without being an astronomical statistical surprise. It does **not** mean “anything can happen”; exponent and range matter.

**Concrete illustration (hypothetical):** suppose a fitted model says the chance of a post getting at least *x* views scales as *x⁻¹·⁵*. Then a post crossing 100,000 views would be about 32 times rarer than one crossing 10,000 views, because 10⁻¹·⁵ ≈ 1/32. This is a model-based comparison, not a claim about any particular platform—and it only applies where the fitted tail holds.

## How could such patterns arise—and where do we meet them?

One proposed mechanism is **preferential attachment**: new nodes are more likely to connect to already popular nodes. “The rich get richer” can create a highly unequal network; the classic Barabási–Albert model produces a power-law degree distribution under its specific growth and attachment rules. Real networks need not follow those assumptions, so a hub-heavy network is not proof of that mechanism. [Barabási and Albert (1999)](https://doi.org/10.1126/science.286.5439.509).

Another candidate is **multiplicative growth**: a quantity repeatedly changes by percentages, so its eventual size is a product of many factors. This often motivates a lognormal model; multiplicative growth alone does not establish a power law. Additional conditions and a demonstrated tail fit are needed. [Gabaix’s review](https://doi.org/10.1146/annurev.economics.050708.142940) discusses power laws in economics and finance.

Examples these ideas help frame, but do not settle:

- **Wealth:** top fortunes are often modeled with Pareto-like tails. That describes only the upper tail, not why wealth is unequal.
- **Cities:** sizes are compared with Zipf-like rank-size patterns, but city definitions and national boundaries matter.
- **Attention and networks:** views, citations, followers, or links may be heavy-tailed. Feedback can amplify early success, but the tail alone does not identify a cause.

## Testing, debates, and useful connections

Plot the empirical tail—often the fraction at least *x*—on log–log axes. A straight segment is a clue, not a test: other distributions can look straight over short ranges. Estimate the tail cutoff (*x*min) and exponent with maximum likelihood; test goodness of fit (for example, with a bootstrap Kolmogorov–Smirnov test) and compare alternatives such as lognormal, exponential, and truncated power law. [Clauset, Shalizi, and Newman (2009)](https://arxiv.org/abs/0706.1062) explain why least-squares fitting can mislead.

**What’s debated / limits.** Tail data are sparse; arbitrary cutoffs and sampling can hide extremes. A power law may fit only a limited range, and a plausible fit does not prove a unique cause. Stumpf and Porter caution against overinterpreting “scale-free” claims: [their critique](https://doi.org/10.1126/science.1216142). Most importantly, *power law* is not a synonym for *inequality*: many unequal distributions are not power laws.

**Related topics:** [Lognormal distributions](https://en.wikipedia.org/wiki/Log-normal_distribution) · [Zipf’s law](https://en.wikipedia.org/wiki/Zipf%27s_law) · [Preferential attachment](https://en.wikipedia.org/wiki/Preferential_attachment)

**Scientific sources**

1. Clauset, A., Shalizi, C. R., & Newman, M. E. J. (2009). “[Power-law distributions in empirical data](https://doi.org/10.1137/070710111).” *SIAM Review*, 51, 661–703.
2. Newman, M. E. J. (2005). “[Power laws, Pareto distributions and Zipf’s law](https://doi.org/10.1080/00107510500052444).” *Contemporary Physics*, 46, 323–351.
3. Barabási, A.-L., & Albert, R. (1999). “[Emergence of Scaling in Random Networks](https://doi.org/10.1126/science.286.5439.509).” *Science*, 286, 509–512.
4. Gabaix, X. (2009). “[Power Laws in Economics and Finance](https://doi.org/10.1146/annurev.economics.050708.142940).” *Annual Review of Economics*, 1, 255–294.
5. Stumpf, M. P. H., & Porter, M. A. (2012). “[Critical Truths About Power Laws](https://doi.org/10.1126/science.1216142).” *Science*, 335, 665–666.

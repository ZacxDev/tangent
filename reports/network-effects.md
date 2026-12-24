# Network Effects

## When other users are part of the product

A product has a **network effect** when its value to you depends on how many other people use it. A telephone is the textbook case: the handset is useless if you own the only one, and more useful with every friend who gets one. Jeffrey Rohlfs put it formally in 1974: “The utility that a subscriber derives from a communications service increases as others join the system” ([Rohlfs, 1974](https://doi.org/10.2307/3003090)).

That simple dependence makes markets behave in ways ordinary products do not. Rohlfs showed that interdependent demand typically has **multiple equilibria** at the same price. The same service, at the same price, could settle with almost nobody using it or with many people using it, depending on where adoption starts. He also flagged the practical consequence: launching a new service is hard, because the first users join something not yet worth joining.

**Critical mass.** Between the low and high outcomes there is a tipping point. Below it, each user finds the service not worth the effort, some drift away, and use shrinks toward the low outcome. Above it, each new user makes the service worth more to the next, and growth feeds itself. That threshold is usually called critical mass. Where exactly it sits depends on how much the service is worth on its own (its **standalone value**), how much each additional user adds, and what joining costs people in money or hassle.

**Hypothetical illustration:** a neighbourhood tool-lending app is close to worthless with 5 members, because the ladder you need is almost never listed. With 500 members it is genuinely useful. In a toy model, whether it takes off depends on whether it can get past the critical mass in between, not on how good the app is in the abstract.

## Direct, indirect and two-sided effects

A **direct** network effect comes from more users of the same kind: more phone owners, more people in a messaging app. An **indirect** effect comes through a complementary product: a games console gains value as more games appear, and more games appear as more people own the console.

A sharper version is the **two-sided platform**, which serves two distinct groups who each value the other. Jean-Charles Rochet and Jean Tirole argued that platforms in software, portals and media, payment systems and the internet “must ‘get both sides of the market on board’” ([Rochet & Tirole, 2003](https://doi.org/10.1162/154247603322493212)). Their analysis focuses on the platform's **price structure**: not only how much it charges in total, but how it splits charges between the sides. In their framework the side that is more sensitive to price tends to be charged less, so pricing one side very low, even below cost, can be part of a profitable structure rather than generosity. This is why card networks, app stores, marketplaces and ride-hailing services often court one side with low prices or subsidies and earn more from the other.

The **chicken-and-egg** launch problem follows directly. Borrowers will not join a lending app with no tools; lenders will not list tools with no borrowers. The platform has to decide which side to bring on board first, and how to fund it.

## Tipping, lock-in and compatibility

Because value rises with the number of users, competition between incompatible networks can **tip**: once one pulls ahead, it becomes more attractive to every new joiner, and the market can settle on a single winner. Michael Katz and Carl Shapiro's analysis of network externalities showed that, in such markets, consumers' **expectations** about which network will be large help decide which network becomes large, and that firms' private incentives to make their products **compatible** with rivals can differ from what is best for society ([Katz & Shapiro, 1985](https://www.jstor.org/stable/1814809)).

Joseph Farrell and Paul Klemperer's handbook survey links network effects to **switching costs** under the heading of lock-in. With incompatible products, lock-in gives vendors substantial market power after customers have committed, so firms compete fiercely up front with penetration pricing and introductory offers. With network effects, buyers' expectations may rest on history rather than on which product is best, so an established network faces weak pressure to improve. Early competition is volatile, but markets tend to tip and entry becomes difficult. The authors conclude that firms probably favour incompatibility more than is socially ideal, and argue for “thoughtfully pro-compatibility public policy” ([Farrell & Klemperer, 2007](https://doi.org/10.1016/S1573-448X(06)03031-7)).

This explains a familiar puzzle. A town's existing group chat can keep beating a purpose-built lending app even though the app is better at lending. Everyone is already in the chat, everyone expects everyone else to stay there, and moving means persuading the whole group to move together. **Compatibility** is one way out: a newcomer that works with the incumbent (for example, by posting listings into the chat) does not have to win the whole network at once.

## How strong, really?

**Metcalfe's law** says a network's value grows with the square of its users (n²), on the reasoning that n users can form roughly n² pairs. Bob Briscoe, Andrew Odlyzko and Benjamin Tilly argue in *IEEE Spectrum* that this is an overstatement, because connections are not equally valuable: a few contacts matter a great deal and most matter little. Drawing on Zipf's law, they propose value growing more like **n log n** ([Briscoe, Odlyzko & Tilly, 2006](https://spectrum.ieee.org/metcalfes-law-is-wrong)). Their worked example: if a network of 100,000 members is worth $1 million, doubling membership would make it worth $4 million under Metcalfe's law but about $2.1 million under n log n. They also point to history: if n² were right, two networks would always gain enormously by interconnecting, yet networks resisted interconnection for decades, and in their account only companies of roughly equal size are eager to interconnect.

Stan Liebowitz and Stephen Margolis add a different caution. They distinguish **network effects** (value depending on others' use, which they call important) from **network externalities** (a market failure, where people do not account for the value they create for others). They argue the latter are “theoretically fragile and empirically undocumented”, that some are merely pecuniary, and that network ownership or deals among participants can **internalise** many network effects ([Liebowitz & Margolis, 1994](https://doi.org/10.1257/jep.8.2.133)). A platform that subsidises early users is doing exactly that internalising.

## What is debated / limits

- **Lock-in to inferior standards.** The QWERTY keyboard is the most famous story of a market locked into a worse standard, as told in a well-known 1985 account by the economic historian Paul David. It is **contested**: Liebowitz and Margolis argued that the evidence that the rival Dvorak layout is superior was thin, and concluded there was no demonstrated market failure ([Liebowitz & Margolis, 1990](https://doi.org/10.1086/467198)). Treat QWERTY as a disputed example, not as proof that lock-in routinely traps markets.
- **Functional form.** Whether value grows like n², n log n or something else is not settled, and probably varies by network. Valuations that assume n² should be treated with suspicion.
- **Local and uneven value.** Many networks are worth most at small scale: a lending app gains far more from members on your street than from members in another city, which fits the Briscoe–Odlyzko–Tilly point that not every connection is equal. Growth can also add crowding (illustratively, popular tools that are always booked), so more users is not automatically more value.
- **Durability of moats.** Theory shows how tipping and lock-in can happen; how long platform advantages actually last in practice is an open, case-by-case question.
- **Toy models.** Critical-mass models like the one in this topic's lesson are illustrative: real thresholds are hard to measure in advance.

**Related topics:** power laws (how preferential attachment shapes the *structure* of networks, which is a different question from how much a product is worth to its users) · game theory (coordination problems in general) · economics of attention.

**Scientific sources**

1. Rohlfs, J. (1974). “[A Theory of Interdependent Demand for a Communications Service](https://doi.org/10.2307/3003090).” *Bell Journal of Economics and Management Science*, 5, 16–37.
2. Katz, M. L., & Shapiro, C. (1985). “[Network Externalities, Competition, and Compatibility](https://www.jstor.org/stable/1814809).” *American Economic Review*, 75(3), 424–440. (No DOI; JSTOR stable URL.)
3. Rochet, J.-C., & Tirole, J. (2003). “[Platform Competition in Two-Sided Markets](https://doi.org/10.1162/154247603322493212).” *Journal of the European Economic Association*, 1, 990–1029.
4. Farrell, J., & Klemperer, P. (2007). “[Coordination and Lock-In: Competition with Switching Costs and Network Effects](https://doi.org/10.1016/S1573-448X(06)03031-7).” In M. Armstrong & R. Porter (Eds.), *Handbook of Industrial Organization*, Vol. 3, 1967–2072.
5. Liebowitz, S. J., & Margolis, S. E. (1994). “[Network Externality: An Uncommon Tragedy](https://doi.org/10.1257/jep.8.2.133).” *Journal of Economic Perspectives*, 8(2), 133–150.
6. Liebowitz, S. J., & Margolis, S. E. (1990). “[The Fable of the Keys](https://doi.org/10.1086/467198).” *Journal of Law and Economics*, 33, 1–25.
7. Briscoe, B., Odlyzko, A., & Tilly, B. (2006). “[Metcalfe's Law Is Wrong](https://spectrum.ieee.org/metcalfes-law-is-wrong).” *IEEE Spectrum*, July 2006.

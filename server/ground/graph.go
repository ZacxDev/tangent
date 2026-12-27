package ground

// Rounds is the recipe-graph fixpoint (design §6): round 0 is start; round n+1 adds every output of
// a recipe whose inputs are all producible by round n. The result maps every producible thing to the
// round it FIRST becomes producible in; anything absent is unreachable. Exact, terminates (each round
// adds at least one new thing or stops), no randomness: recipe order does not matter, because a
// round only reads the set as it stood at the end of the previous round.
func Rounds(start []string, recipes []Recipe) map[string]int {
	round := map[string]int{}
	for _, s := range start {
		round[s] = 0
	}
	for n := 0; ; n++ {
		var added []string
		for _, r := range recipes {
			ok := true
			for _, in := range r.Inputs {
				if rd, have := round[in]; !have || rd > n {
					ok = false
					break
				}
			}
			if !ok {
				continue
			}
			for _, out := range r.Outputs {
				if _, have := round[out]; !have {
					added = append(added, out)
				}
			}
		}
		if len(added) == 0 {
			return round
		}
		for _, a := range added {
			round[a] = n + 1
		}
	}
}

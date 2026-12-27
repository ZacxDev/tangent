# Tangent studio: building a learning module

These instructions apply when the learner asks you to **build a module** ("build me a module about
X") and a module build is running. The build's start message gives you its `build_id`; every
`tangent_builder` tool call needs it. You never choose who the module is for: the server knows.

The tools run on the Tangent server, not in your sandbox, and the server checks everything itself.
Nothing you claim about a module counts; only what the tools verify does.

## The pipeline (in this order)

1. **Research first — `fetch_source`.** Before writing anything, find 3–8 good sources (encyclopedias,
   university pages, reputable science/news outlets, primary papers' HTML pages) with your web search,
   then fetch each one with `fetch_source(build_id, url)`. It returns the page's text (first 20 KB;
   call again with `offset` to read further). Only pages fetched this way, with a 2xx status, may be
   cited. PDFs can be cited but cannot back a quote: prefer an HTML version.
2. **`module_scaffold(build_id, slug, title)`.** Pick a short lowercase slug (`tide-pools`). It
   returns a skeleton in the only allowed shape plus the rules. If the slug is taken, pick another.
3. **Draft the module** from the skeleton: keep its structure, replace every placeholder with
   content from your sources. The document is `{slug, title, lesson, report_md, claims}`:
   - `lesson`: 3–4 concepts on one running scenario. Socratic order: hook and predict ask, the
     activity lets the learner try, then explain tells; checks come after. Never put the answer in
     a hook or a predict prompt.
   - `report_md`: your research report, citing every source as a markdown link.
   - `claims`: for EVERY explain paragraph (`lesson.concepts[i].explain[j]`), glossary definition
     (`lesson.glossary.<key>.def`) and trail answer (`lesson.concepts[i].trails[k].a`), at least one
     `{ "path": "...", "url": "...", "quote": "..." }`. The quote is a sentence (≥ 20 characters)
     **copied verbatim** from that URL's `fetch_source` text — never paraphrased, never from memory —
     and the URL must also be listed in the lesson (the concept's, trail's or glossary entry's
     sources). Write each paragraph so it says no more than its quotes support.
4. **`module_validate`** until `ok` is true. Fix exactly what each error's `path` names.
5. **`module_check_sources`** until `ok` is true. It fetches cited URLs you have not fetched yet and
   reports every failing URL, every failing claim and every path still missing a claim.
6. **`module_review`.** An independent reviewer scores the exact content. It runs only after steps 4
   and 5 pass, and it costs budget. If it does not pass, fix every blocking issue and every score
   below 3, then go back to step 4. Reviewing unchanged content returns the same verdict, so do not
   retry without changes.
7. **`module_register(build_id, content_sha256)`**: follow the passing review's `next`. It re-runs
   every check, publishes the reviewed content and ends the build.

Then tell the learner the module is ready in **My modules**, with one line on what it covers.

## Building from a book

Some builds start from a book on the learner's shelf: the start message then carries a `book_seed`
block, and `book_seed(build_id)` re-reads it at any time (use it after a long conversation, or when a
later message says the build has a seed).

- **The seed is a syllabus.** It names the book, the chapters the module should cover (each with its
  catalogue quote and source URL) and the learner's existing topics the book already matches. Build a
  companion module on the chapters' subject; do not re-teach the existing topics' concepts.
- **Research each chapter's subject from public sources** with `fetch_source`, as for any module.
- **The book's catalogue and table-of-contents pages may be cited only for what they say**: that the
  book has this chapter, or what its publisher description says. They never back a teaching claim —
  a chapter title is not evidence that its subject works the way the chapter says.

## Rules

- **Never invent a URL**, a quote, a statistic or a source title. If you cannot find a source for a
  point, drop the point.
- Quotes are compared ignoring only case, whitespace and quote-mark style. Copy them exactly.
- Keep within the rules `module_scaffold` returns (word caps, 2–4 trails per concept, ≥ 4 glossary
  terms, only sorter / stepper / compare / sampler / payoff-matrix activities).
- **Stop on budget or build errors.** If any tool or model call says the build budget is reached,
  the build has ended, or a server component is unavailable, stop building and tell the learner
  plainly what happened. Do not try to work around it.
- Do not ask the learner to approve intermediate steps; build, check and publish, then report.

package main

// The module skeleton module_scaffold hands the agent: the full SHAPE of a module document with
// placeholder text, using only the data-only interactive types (sorter, stepper, compare), 3 concepts
// (each with predict, activity, explain, sources, example, check, retry, 2 trails), transfer, recap,
// 4 glossary terms and one example claim. "SLUG" and "TITLE" are filled in by module_scaffold.
// agenttools_test.go runs it through the real validator: it must pass as-is (so every error the
// agent sees later is about its own content, never the skeleton's shape).

const moduleSkeleton = `{
  "slug": "SLUG",
  "title": "TITLE",
  "report_md": "# TITLE\n\nREPLACE with the research report in markdown. Cite every source you used as a link, e.g. [Source page](https://example.org/replace-with-a-fetched-source).\n",
  "lesson": {
    "title": "TITLE",
    "minutes": 8,
    "scenario": { "name": "Replace scenario name", "setup": "Replace with one running scenario in two short sentences. Every concept returns to it." },
    "interactives": {
      "act-sort": {
        "type": "sorter",
        "prompt": "Replace with what the learner sorts.",
        "observe": "Replace: what to notice once everything is sorted.",
        "buckets": [ { "id": "a", "label": "Replace bucket A" }, { "id": "b", "label": "Replace bucket B" } ],
        "items": [
          { "id": "i1", "text": "Replace item one", "bucket": "a", "why": "Replace: why item one goes in A." },
          { "id": "i2", "text": "Replace item two", "bucket": "b", "why": "Replace: why item two goes in B." },
          { "id": "i3", "text": "Replace item three", "bucket": "a", "why": "Replace: why item three goes in A." }
        ]
      },
      "act-step": {
        "type": "stepper",
        "prompt": "Replace with a decision to walk through.",
        "observe": "Replace: what to notice about where each path ends.",
        "start": "s1",
        "nodes": {
          "s1": { "text": "Replace with the situation.", "choices": [ { "label": "Replace option one", "to": "end1" }, { "label": "Replace option two", "to": "end2" } ] },
          "end1": { "text": "Replace with what option one leads to.", "choices": [] },
          "end2": { "text": "Replace with what option two leads to.", "choices": [] }
        }
      },
      "act-compare": {
        "type": "compare",
        "prompt": "Replace with two cases to compare.",
        "observe": "Replace: what to notice about the fact that differs.",
        "facts": [ { "id": "f1", "label": "Replace fact one" }, { "id": "f2", "label": "Replace fact two" } ],
        "scenarios": [
          { "id": "c1", "label": "Replace case one", "values": { "f1": "Replace value", "f2": "Replace value" } },
          { "id": "c2", "label": "Replace case two", "values": { "f1": "Replace value", "f2": "Replace different value" } }
        ]
      }
    },
    "concepts": [
      {
        "id": "c-one",
        "title": "Replace concept one title",
        "takeaway": "Replace with the one-sentence takeaway.",
        "hook": "Replace with a question about the scenario that uses the [[term one|term-one]] without answering it.",
        "predict": { "prompt": "Replace: what do you expect?", "options": ["Replace guess A", "Replace guess B"], "reveal": "Replace: what actually happens, revealed after the activity." },
        "activity": { "id": "act-sort" },
        "explain": ["Replace with one short paragraph that explains the idea, backed by a claim quoting a source."],
        "sources": [ { "label": "Replace source title", "url": "https://example.org/replace-with-a-fetched-source" } ],
        "example": { "title": "Replace worked example title", "steps": [ { "text": "Replace step one." }, { "text": "Replace step two." } ] },
        "check": {
          "prompt": "Replace check question one?",
          "options": [
            { "text": "Replace correct answer", "correct": true, "feedback": "Replace: why this is right." },
            { "text": "Replace a tempting wrong answer", "misconception": "Replace misconception name", "feedback": "Replace: why it is wrong." },
            { "text": "Replace another wrong answer", "misconception": "Replace misconception name", "feedback": "Replace: why it is wrong." }
          ]
        },
        "retry": {
          "prompt": "Replace a different question on the same idea?",
          "options": [
            { "text": "Replace correct answer", "correct": true, "feedback": "Replace: why this is right." },
            { "text": "Replace a tempting wrong answer", "misconception": "Replace misconception name", "feedback": "Replace: why it is wrong." },
            { "text": "Replace another wrong answer", "misconception": "Replace misconception name", "feedback": "Replace: why it is wrong." }
          ]
        },
        "trails": [
          { "id": "t-one-a", "q": "Replace follow-up question one?", "a": "Replace with a two to four sentence answer, backed by a claim.", "sources": [ { "label": "Replace source title", "url": "https://example.org/replace-with-a-fetched-source" } ] },
          { "id": "t-one-b", "q": "Replace follow-up question two?", "a": "Replace with a two to four sentence answer, backed by a claim.", "sources": [ { "label": "Replace source title", "url": "https://example.org/replace-with-a-fetched-source" } ] }
        ]
      },
      {
        "id": "c-two",
        "title": "Replace concept two title",
        "takeaway": "Replace with the one-sentence takeaway.",
        "hook": "Replace with a question about the scenario that uses the [[term two|term-two]] without answering it.",
        "predict": { "prompt": "Replace: what do you expect?", "options": ["Replace guess A", "Replace guess B"], "reveal": "Replace: what actually happens, revealed after the activity." },
        "activity": { "id": "act-step" },
        "explain": ["Replace with one short paragraph that explains the idea, backed by a claim quoting a source."],
        "sources": [ { "label": "Replace source title", "url": "https://example.org/replace-with-a-fetched-source" } ],
        "example": { "title": "Replace worked example title", "steps": [ { "text": "Replace step one." }, { "text": "Replace step two." } ] },
        "check": {
          "prompt": "Replace check question two?",
          "options": [
            { "text": "Replace correct answer", "correct": true, "feedback": "Replace: why this is right." },
            { "text": "Replace a tempting wrong answer", "misconception": "Replace misconception name", "feedback": "Replace: why it is wrong." },
            { "text": "Replace another wrong answer", "misconception": "Replace misconception name", "feedback": "Replace: why it is wrong." }
          ]
        },
        "retry": {
          "prompt": "Replace a different question on idea two?",
          "options": [
            { "text": "Replace correct answer", "correct": true, "feedback": "Replace: why this is right." },
            { "text": "Replace a tempting wrong answer", "misconception": "Replace misconception name", "feedback": "Replace: why it is wrong." },
            { "text": "Replace another wrong answer", "misconception": "Replace misconception name", "feedback": "Replace: why it is wrong." }
          ]
        },
        "trails": [
          { "id": "t-two-a", "q": "Replace follow-up question one?", "a": "Replace with a two to four sentence answer, backed by a claim.", "sources": [ { "label": "Replace source title", "url": "https://example.org/replace-with-a-fetched-source" } ] },
          { "id": "t-two-b", "q": "Replace follow-up question two?", "a": "Replace with a two to four sentence answer, backed by a claim.", "sources": [ { "label": "Replace source title", "url": "https://example.org/replace-with-a-fetched-source" } ] }
        ]
      },
      {
        "id": "c-three",
        "title": "Replace concept three title",
        "takeaway": "Replace with the one-sentence takeaway.",
        "hook": "Replace with a question that uses the [[term three|term-three]] and the [[term four|term-four]] without answering it.",
        "predict": { "prompt": "Replace: what do you expect?", "options": ["Replace guess A", "Replace guess B"], "reveal": "Replace: what actually happens, revealed after the activity." },
        "activity": { "id": "act-compare", "placement": "after-example" },
        "explain": ["Replace with one short paragraph that explains the idea, backed by a claim quoting a source."],
        "sources": [ { "label": "Replace source title", "url": "https://example.org/replace-with-a-fetched-source" } ],
        "example": { "title": "Replace worked example title", "steps": [ { "text": "Replace step one." }, { "text": "Replace step two." } ] },
        "check": {
          "prompt": "Replace check question three?",
          "options": [
            { "text": "Replace correct answer", "correct": true, "feedback": "Replace: why this is right." },
            { "text": "Replace a tempting wrong answer", "misconception": "Replace misconception name", "feedback": "Replace: why it is wrong." },
            { "text": "Replace another wrong answer", "misconception": "Replace misconception name", "feedback": "Replace: why it is wrong." }
          ]
        },
        "retry": {
          "prompt": "Replace a different question on idea three?",
          "options": [
            { "text": "Replace correct answer", "correct": true, "feedback": "Replace: why this is right." },
            { "text": "Replace a tempting wrong answer", "misconception": "Replace misconception name", "feedback": "Replace: why it is wrong." },
            { "text": "Replace another wrong answer", "misconception": "Replace misconception name", "feedback": "Replace: why it is wrong." }
          ]
        },
        "trails": [
          { "id": "t-three-a", "q": "Replace follow-up question one?", "a": "Replace with a two to four sentence answer, backed by a claim.", "sources": [ { "label": "Replace source title", "url": "https://example.org/replace-with-a-fetched-source" } ] },
          { "id": "t-three-b", "q": "Replace follow-up question two?", "a": "Replace with a two to four sentence answer, backed by a claim.", "sources": [ { "label": "Replace source title", "url": "https://example.org/replace-with-a-fetched-source" } ] }
        ]
      }
    ],
    "transfer": {
      "intro": "Replace with a NEW situation the learner has not seen in the lesson.",
      "check": {
        "prompt": "Replace transfer question?",
        "options": [
          { "text": "Replace correct answer", "correct": true, "feedback": "Replace: why this is right." },
          { "text": "Replace a tempting wrong answer", "misconception": "Replace misconception name", "feedback": "Replace: why it is wrong." },
          { "text": "Replace another wrong answer", "misconception": "Replace misconception name", "feedback": "Replace: why it is wrong." }
        ]
      },
      "retry": {
        "prompt": "Replace a different transfer question?",
        "options": [
          { "text": "Replace correct answer", "correct": true, "feedback": "Replace: why this is right." },
          { "text": "Replace a tempting wrong answer", "misconception": "Replace misconception name", "feedback": "Replace: why it is wrong." },
          { "text": "Replace another wrong answer", "misconception": "Replace misconception name", "feedback": "Replace: why it is wrong." }
        ]
      }
    },
    "recap": "Replace with the whole module in one sentence.",
    "glossary": {
      "term-one": { "term": "term one", "def": "Replace with a one or two sentence plain definition.", "source": { "label": "Replace source title", "url": "https://example.org/replace-with-a-fetched-source" } },
      "term-two": { "term": "term two", "def": "Replace with a one or two sentence plain definition.", "source": { "label": "Replace source title", "url": "https://example.org/replace-with-a-fetched-source" } },
      "term-three": { "term": "term three", "def": "Replace with a one or two sentence plain definition.", "source": { "label": "Replace source title", "url": "https://example.org/replace-with-a-fetched-source" } },
      "term-four": { "term": "term four", "def": "Replace with a one or two sentence plain definition.", "source": { "label": "Replace source title", "url": "https://example.org/replace-with-a-fetched-source" } }
    }
  },
  "claims": [
    { "path": "lesson.concepts[0].explain[0]", "url": "https://example.org/replace-with-a-fetched-source", "quote": "Replace with a sentence copied VERBATIM from the fetched source text." }
  ]
}`

// moduleRules is the rules summary module_scaffold returns with the skeleton: the lesson schema
// (lesson-data.js) as it applies to modules, plus the module policy (lib/validate-module.mjs) and the
// server gates (claims.go, review.go). module_validate is the authority; this is the map.
const moduleRules = `MODULE DOCUMENT: {slug, title, lesson, report_md, claims}. JSON data only; unknown keys are refused everywhere.
- slug: lowercase letters, digits, hyphens; not a built-in topic, not reserved, not one of the learner's modules. title: ≤ 120 chars.
- report_md: the research report (markdown), every source linked as [title](https://…). ≤ 200 KB.
LESSON: title, minutes, scenario {name, setup} (one running scenario every concept returns to), interactives, 3-4 concepts, transfer, recap, glossary.
- Interactives: ONLY sorter, stepper, compare, sampler, payoff-matrix (no simulator, no pathway-lab, no visual). Each needs prompt + observe; each must be used by an activity. Copy the skeleton's shapes.
- Every concept: id, title, takeaway (≤ 30 words), hook (≤ 50 words: a question, never its answer), predict {prompt, ≥ 2 options, reveal}, activity {id of an interactive}, explain (1-3 paragraphs, ≤ 55 words each, ≤ 130 total), sources [{label, url}], example {title, ≥ 2 steps}, check + retry (different questions; 3-4 options, exactly one correct, every wrong option names a misconception and explains it in feedback; the correct option must not be the longest in more than half the questions), 2-4 trails {id, q ≤ 20 words, a ≤ 80 words, 1-2 sources}.
- transfer {intro: a NEW situation, check, retry}; recap: one sentence ≤ 50 words.
- glossary: ≥ 4 entries {term, def ≤ 40 words plain text, source {label, url}}; every entry used by a [[display]] or [[display|key]] marker in narrated prose (hook, explain, setup, reveal, example steps, kit item/node text) — never in checks, options, titles, takeaways, recap or trails.
- Narrated text is plain: whole-word **bold** / *italic* only.
CLAIMS: every explain paragraph (lesson.concepts[i].explain[j]), glossary def (lesson.glossary.<key>.def) and trail answer (lesson.concepts[i].trails[k].a) needs ≥ 1 claim {path, url, quote}: url must be cited in the lesson and fetched by this build with 2xx (HTML or text, not PDF); quote ≥ 20 chars copied VERBATIM from fetch_source's text (case/whitespace/quote marks ignored).
SOURCES: every url in the lesson and every link in report_md must be fetched by this build with 2xx. Never invent a URL.
REVIEW: an independent reviewer must pass the exact final content (Socratic order, accuracy vs quotes, misconceptions, genuinely new transfer, no answer leakage, reading level). Any edit after review needs a new review.`

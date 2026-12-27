// Side-section lesson (sections-data.js), not a topic. Schema: lesson-data.js. Every fact comes from a claim
// listed for this lesson in sections-data.js; tests/sections-unit.mjs checks those claims and the sources here.
window.lessonData['everything-but-the-metal'] = {
  title: 'Everything but the metal',
  minutes: 9,
  scenario: {
    name: 'Nadia’s half-empty display case',
    setup: 'Nadia, a fictional curator, has one bronze axe head and a large empty case. She wants visitors to see everything the metal depended on, so she adds one object at a time. Nadia and her case are illustrative. The finds and practices come from the cited sources.',
  },
  interactives: {
    'ebm-hold': {
      type: 'sorter',
      prompt: 'Nadia has four objects from different times and places. Sort each by how its parts were held together. A wrong guess shows the reason.',
      buckets: [
        { id: 'strapped', label: 'Strapped on' },
        { id: 'slotted', label: 'Set into a groove' },
        { id: 'riveted', label: 'Riveted' },
        { id: 'glued', label: 'Stuck with resin' },
      ],
      items: [
        { id: 'hoe', text: 'A chipped chert hoe blade, Mississippi valley', bucket: 'strapped', why: 'Mississippian hoe blades were strapped to a handle, probably with rawhide or bark.' },
        { id: 'sickle', text: 'Small flint blades and a bone handle, Near East', bucket: 'slotted', why: 'Natufian sickles had a groove cut in the handle, and flint blades were fixed into it.' },
        { id: 'dagger', text: 'A bronze dagger blade with three holes at its base, Aegean', bucket: 'riveted', why: 'Rivets through the holes would have fastened the blade to a handle of another material, such as wood.' },
        { id: 'arrow', text: 'An arrow stem dipped in heated pine pitch, Arizona', bucket: 'glued', why: 'Peoples of the American Southwest used pine resin as one of several organic adhesives.' },
      ],
      observe: 'Four working edges, four ways to hold them. In each case the edge was only part of the tool.',
      note: 'These objects come from different periods and continents. They are not steps in one history.',
    },
  },
  concepts: [
    {
      id: 'ebm-hold',
      title: 'An edge needs something to hold it',
      takeaway: 'A blade becomes a tool once it is joined to a handle by straps, grooves, rivets or glue.',
      hook: 'Nadia lays the axe head in the case alone. A visitor asks how anyone swung it. The head can’t answer, because the part that made it usable is missing.',
      predict: {
        prompt: 'Which part of an old tool is a museum more likely to have lost?',
        options: ['The stone or metal edge', 'The handle and its binding'],
        reveal: 'Usually the handle and binding. Natufian sickle blades are a good example: ones still attached to their bone handles are described as **rare**.',
      },
      activity: { id: 'ebm-hold', placement: 'after-example' },
      explain: [
        'People solved the holding problem in several ways. Mississippian farmers strapped chipped chert blades to handles to make hoes. Natufian harvesters cut a groove in a handle and set flint blades into it.',
        'Metal blades had the same problem. On Bronze Age weapons such as daggers, metal rivets fastened the blade to its handle.',
        'Glue was another answer. Peoples of the American Southwest used pine resin as one of several organic adhesives.',
      ],
      analogy: 'A kitchen knife blade without its handle is still sharp, but you wouldn’t want to cook with it. The handle is what lets your hand use the edge.',
      example: {
        title: 'Nadia reads a dagger with no handle',
        steps: [
          { text: 'She looks at a Minoan bronze dagger from about 1750 to 1450 BC. Only the metal is left.' },
          { text: 'At the base are three rivets. They don’t cut anything, so they must have had another job.' },
          { text: 'The museum’s explanation is that they would have attached a handle of another material, such as wood.' },
          { text: 'So the metal records the missing part. Nadia adds an outline of a handle to the case, marked as a reconstruction.' },
        ],
      },
      check: {
        prompt: 'A dagger blade survives with rivets at its base and no handle. What do the rivets tell you?',
        options: [
          { text: 'The blade was once joined to a handle.', correct: true, feedback: 'Right. The rivets are the surviving half of a joint. The other half was a different material and has gone.' },
          { text: 'The dagger was made without a handle and held by the metal.', misconception: 'What survives is all there was', feedback: 'It looks that way in a case. But rivets fasten one part to another, so they point to a part that is missing.' },
          { text: 'The rivets were decoration added to show the owner’s wealth.', misconception: 'Unexplained parts are decoration', feedback: 'Some fittings are decorative, but on Bronze Age weapons such as daggers rivets fastened the blade to its handle.' },
        ],
      },
      retry: {
        prompt: 'A dig finds small flint blades but no handles. Which conclusion is safest?',
        options: [
          { text: 'People must have held each tiny blade in their fingers.', misconception: 'What survives is all there was', feedback: 'That treats the missing part as if it never existed. Natufian blades were set in grooved handles, and few are found still attached.' },
          { text: 'They may have been set in handles that are now lost.', correct: true, feedback: 'Right. Natufian sickles worked this way, and blades still attached to bone handles are rare finds.' },
          { text: 'The blades were unfinished, since a finished tool would be whole.', misconception: 'A part alone is an unfinished tool', feedback: 'A finished blade can outlast the rest of its tool. Being found alone doesn’t show that it was unfinished.' },
        ],
      },
      sources: [
        { label: 'Antiquity: chert hoes as digging tools', url: 'https://www.cambridge.org/core/journals/antiquity/article/chert-hoes-as-digging-tools/6588FD1B87A6A6774EBDE923C15A88D4' },
        { label: 'Natufian sickle blades (Europe PMC)', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC13470271/' },
        { label: 'Metropolitan Museum: Minoan bronze dagger', url: 'https://www.metmuseum.org/art/collection/search/252405' },
        { label: 'Resin and lac adhesives in Southwest archaeology', url: 'https://resources.culturalheritage.org/osg-postprints/v23/bisulca/' },
      ],
    },
    {
      id: 'ebm-fuel',
      title: 'The fire was a material too',
      takeaway: 'Turning copper oxide ore into copper takes charcoal as well as heat, so the fuel belongs in the story.',
      hook: 'Nadia puts a lump of copper ore beside the axe and draws an arrow between them. A colleague points at the arrow and asks what it was made of.',
      explain: [
        'The arrow is a charcoal fire. Copper oxide ores release droplets of copper when they are heated with **charcoal** to about 1100 to 1200 °C.',
        'Researchers have tried it. In one experiment with ore from Moravia, clay balls of ore and charcoal went into a furnace at around 1200 °C. Afterwards the balls held many small droplets of copper.',
        'Bronze needed tin as well. Tin metal was made by smelting tin ore, and some bronze was made by adding the ore straight to copper.',
      ],
      analogy: 'A bread recipe that lists flour and water but never mentions baking leaves out the step that makes it bread. An arrow from ore to metal with no charcoal has the same gap.',
      example: {
        title: 'Nadia fixes the arrow',
        steps: [
          { text: 'Her first label says “copper ore becomes copper”. It leaves out what the change needed.' },
          { text: 'She rewrites it: “Copper oxide ore, heated with charcoal, gives droplets of copper.” Charcoal goes in the case.' },
          { text: 'A colleague suggests adding “as all ancient smelters did it”. Nadia checks what the experiment can show.' },
          { text: 'It shows that the method works. It can’t show that everyone used it, so she leaves that line out.' },
        ],
      },
      check: {
        prompt: 'What was missing from Nadia’s first arrow between ore and copper?',
        options: [
          { text: 'Charcoal and a hot fire.', correct: true, feedback: 'Right. Copper oxide ores release copper when they are heated with charcoal to about 1100 to 1200 °C.' },
          { text: 'Nothing, since the copper is already there and only needs picking out.', misconception: 'Ore is metal mixed with dirt', feedback: 'Some copper does occur as metal, so this is tempting. But in an oxide ore the copper has to be freed by heating it with charcoal.' },
          { text: 'Tin, because ore turns into metal once tin is added to it.', misconception: 'Tin is what makes the metal', feedback: 'Tin matters for bronze, which is copper with tin. Getting copper out of its ore is a separate step.' },
        ],
      },
      retry: {
        prompt: 'A modern team smelts copper in clay balls with charcoal. What does that show about the past?',
        options: [
          { text: 'That all ancient smelters used clay balls.', misconception: 'If it works, everyone did it', feedback: 'A working method is a possible method. Showing who really used it takes evidence from ancient sites.' },
          { text: 'Nothing at all, because modern people did it and they know modern chemistry.', misconception: 'Experiments tell us nothing about the past', feedback: 'It does tell us something. Ore, heat and charcoal behaved the same way then, so it shows the method could have worked.' },
          { text: 'That the method can work.', correct: true, feedback: 'Right. An experiment tests whether something is possible. How common it was is a different question.' },
        ],
      },
      sources: [
        { label: 'Penn Museum: Fuel for the Metal Worker', url: 'https://www.penn.museum/sites/expedition/fuel-for-the-metal-worker/' },
        { label: 'EXARC: smelting copper ores from Moravia', url: 'https://exarc.net/ark:/88735/10862' },
        { label: 'Tin and bronze production at Outeiro de Baltar', url: 'https://www.mdpi.com/2075-163X/12/6/758' },
      ],
    },
    {
      id: 'ebm-stone',
      title: 'Stone kept working',
      takeaway: 'Stone was shaped in stages by other tools, and in Bronze Age Ireland it shaped bronze as the mould.',
      hook: 'Nadia plans a shelf called “Before metal” for her stone tools. Then she finds a stone object from the Bronze Age that belongs right next to the axe.',
      explain: [
        'Stone tools were often made in stages. Neolithic axes left Langdale in England as rough blanks, to be ground and polished somewhere else. At Stonehenge, hammerstones of several sizes shaped and smoothed the big stones.',
        'Stone stayed useful once people had bronze. Flint workers in Bronze Age Ireland still shaped fine tools by percussion and pressure.',
        'Stone also gave bronze its form. Metalworkers there cast axes and spearheads in **two-part stone moulds**.',
      ],
      analogy: 'A jelly mould doesn’t end up on the plate, but it decides the shape of what does. A stone mould did the same for a bronze axe.',
      example: {
        title: 'Nadia finds the missing neighbour',
        steps: [
          { text: 'She has a stone block with half an axe shape cut into one face. It isn’t an axe, and it has no edge.' },
          { text: 'A second block carries the other half. Fitted together, the two leave an axe-shaped hollow.' },
          { text: 'Metal poured into the hollow would take that shape. The stone is the tool that made the tool.' },
          { text: 'She drops the title “Before metal” and puts the mould beside the bronze axe.' },
        ],
      },
      check: {
        prompt: 'Why does a stone mould belong beside a Bronze Age axe?',
        options: [
          { text: 'It shows that people had not yet learned to use bronze.', misconception: 'New materials replace old ones at once', feedback: 'Stone often signals an earlier age, so this is tempting. But this stone was used to cast bronze.' },
          { text: 'It gave the bronze its shape.', correct: true, feedback: 'Right. Two-part stone moulds were used in Bronze Age Ireland to cast axes and spearheads.' },
          { text: 'It was used to sharpen the axe after it had been cast and cooled.', misconception: 'Stone near metal is a sharpener', feedback: 'Stone can sharpen metal, but a mould does a different job. Its hollow sets the shape while the metal is being cast.' },
        ],
      },
      retry: {
        prompt: 'A rough, unpolished stone axe turns up where the stone was quarried. What is the best reading?',
        options: [
          { text: 'It may be a blank, meant to be finished elsewhere.', correct: true, feedback: 'Right. That is what happened at Langdale. Axes left as rough-outs and were ground and polished somewhere else.' },
          { text: 'Its maker lacked the skill to polish it.', misconception: 'Rough means unskilled', feedback: 'Rough can simply mean early in the process. At Langdale the polishing was done elsewhere.' },
          { text: 'It dates from before anyone knew how to polish stone, since later axes were smooth.', misconception: 'Rough means older', feedback: 'Finish alone doesn’t give a date. One axe could be rough at the quarry and polished later on its way to use.' },
        ],
      },
      sources: [
        { label: 'English Heritage: prehistoric commerce', url: 'https://www.english-heritage.org.uk/learn/story-of-england/prehistory/commerce/' },
        { label: 'English Heritage: building Stonehenge', url: 'https://www.english-heritage.org.uk/visit/places/stonehenge/history-and-stories/building-stonehenge/' },
        { label: 'National Museum of Ireland: flint', url: 'https://microsites.museum.ie/BronzeAgeHandlingBox/object-flint.html' },
        { label: 'National Museum of Ireland: axehead', url: 'https://microsites.museum.ie/BronzeAgeHandlingBox/object-axehead.html' },
      ],
    },
  ],
  transfer: {
    intro: 'Nadia’s next case is about a bronze spearhead from Ireland. The first draft holds the spearhead, a lump of copper ore and a card that says “Bronze Age technology”.',
    check: {
      prompt: 'Which addition best shows what the spearhead depended on?',
      options: [
        { text: 'A larger spearhead from the same period, so visitors can compare the metal.', misconception: 'More metal explains metal', feedback: 'It adds another result. It still doesn’t show what held the spearhead, heated it or shaped it.' },
        { text: 'A two-part stone mould, fuel and a shaft.', correct: true, feedback: 'Right. The mould shaped it, the fuel heated it, and the shaft made it usable.' },
        { text: 'A map of the copper mines.', misconception: 'The ore is the whole story', feedback: 'Ore is one input, and it is already in the case. The map leaves out shaping, heating and holding.' },
      ],
    },
    retry: {
      prompt: 'A label says “Bronze replaced stone”. Which object is the best reason to reword it?',
      options: [
        { text: 'A flint arrowhead from long before the Bronze Age.', misconception: 'Any stone tool counts against replacement', feedback: 'An earlier arrowhead fits the label perfectly well. You need stone in use once bronze was around.' },
        { text: 'A polished axe from the Neolithic, because it took so much more work.', misconception: 'Effort shows lasting use', feedback: 'It shows skill, but it is from before bronze. It can’t show stone in use alongside it.' },
        { text: 'A stone mould for casting bronze spearheads.', correct: true, feedback: 'Right. Here stone and bronze were in use together, and the bronze depended on the stone.' },
      ],
    },
  },
  recap: 'A bronze tool also depended on things that weren’t bronze: a handle and something to hold it on, fuel for the fire, and often stone to give it shape.',
};

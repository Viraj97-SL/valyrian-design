/* =====================================================================
   ALL THE CONTENT OF THIS SITE IS IN THIS FILE. Edit here, not in index.html.
   Everything below is SAMPLE content about an invented person.
   The pictures are made by scene.py, which also reads the samples below.
   ===================================================================== */
window.SITE = {
  person: {
    name: "Noor Halloran",
    role: "AI and machine learning engineer",
    line: "I build systems that decide things, and the instruments that show when they decide badly.",
    standfirst: "I started as a data scientist. I moved into engineering when I saw that a good model in a notebook helps nobody until someone can run it, watch it and trust it.",
    email: "noor@example.com",
    place: "Leeds, UK. Remote or hybrid.",
    status: "Open to engineering roles from spring (sample)."
  },

  /* Words on the page that are about these projects in particular. */
  text: {
    experienceTitle: "Where the work happened",
    writingTitle: "Notes from the bench",
    contactTitle: "Bring me a decision that is going wrong.",
    counterCaption: "The counter reads 4.17 pounds per 100 questions (sample). Cost sits beside accuracy on every report, not in a bill at the end of the month.",
    disclaimer: "A sample portfolio. The person, employers, projects, figures and tile data are invented. Pictures are computer renders.",
    heroAlt: "A workbench in morning light holding a tray of red and cream beads with a brass gate, a brass balance, a wooden card index with one card pulled up, and a small mechanical counter.",
    scalesAlt: "A brass balance in window light: three brass weights in one pan, porcelain beads in the other, the beam slightly tipped.",
    cardsAlt: "A wooden card drawer with one card pulled up above the rest. It reads: 4.2 Brake gap, followed by five short steps, marked as a sample.",
    counterAlt: "Close view of a mechanical counter with brass rims, reading 00417, the last drum turning."
  },

  /* Words that are drawn INTO the pictures. After a change, render again (see site.json, "adapt"). */
  pictures: {
    counter: "00417",
    counterPlate: "PENCE  PER  100  ASKS",
    drawerLabel: "MANUALS  A to F",
    tabs: ["brakes", "doors", "drive", "ropes", "safety", "wiring", "pit"],
    cardTab: "brakes",
    cardTitle: "4.2  Brake gap",
    cardLines: [
      "1. Isolate and lock off the drive.",
      "2. Hold the car. Check it cannot move.",
      "3. Measure the gap at both shoes.",
      "4. Turn each nut evenly. Measure again.",
      "5. Test run, then sign the log."
    ],
    cardFoot: "Sample card. Not a real procedure."
  },

  /* The one instrument visitors can operate. */
  sorter: {
    title: "Set the gate yourself",
    intro: "{n} tiles from a sample inspection line. Each bead is one tile, placed by the score the model gave it. Red beads were really cracked. Move the gate and every number below is counted again from the beads.",
    item: "tile",                  /* one bead is one ... */
    items: "tiles",
    positive: "cracked",           /* red beads, truth 1 */
    negative: "sound",             /* cream beads, truth 0 */
    miss: "missed crack",          /* used in "A missed crack costs as much as" */
    start: 0.50,
    /* Why some tiles fool the model. Used for the list of wrong cases. */
    missReasons: ["hairline crack under a glaze streak", "crack runs along the tile edge", "crack hidden by camera glare", "dark speckle glaze lowers contrast", "chip and crack read as one stain"],
    alarmReasons: ["glaze streak read as a crack", "grout line left on the face", "shadow from a warped corner", "hair on the lens cover", "printed pattern with thin dark lines"],
    /* [score from 0 to 1, 1 if really cracked]. Sample data. */
    samples: [
    [0.99, 1], [0.87, 1], [0.26, 0], [0.01, 0], [0.49, 0], [0.22, 0], [0.47, 1], [0.39, 1],
    [0.89, 1], [0.24, 0], [0.57, 0], [0.16, 0], [0.33, 0], [0.72, 1], [0.83, 1], [0.16, 0],
    [0.11, 0], [0.76, 1], [0.36, 0], [0.29, 0], [0.72, 1], [0.86, 0], [0.44, 1], [0.14, 0],
    [0.36, 0], [0.47, 0], [0.77, 1], [0.23, 0], [0.67, 1], [0.36, 0], [0.88, 1], [0.01, 0],
    [0.12, 0], [0.16, 0], [0.12, 0], [0.19, 0], [0.31, 0], [0.09, 0], [0.13, 0], [0.06, 0],
    [0.18, 0], [0.02, 0], [0.11, 0], [0.12, 0], [0.79, 0], [0.27, 0], [0.28, 0], [0.12, 0],
    [0.62, 0], [0.67, 1], [0.48, 1], [0.99, 1], [0.88, 1], [0.51, 0], [0.44, 0], [0.19, 0],
    [0.31, 0], [0.27, 1], [0.58, 0], [0.69, 0], [0.18, 0], [0.62, 0], [0.21, 0], [0.23, 0],
    [0.14, 0], [0.39, 0], [0.43, 0], [0.09, 0], [0.17, 0], [0.36, 0], [0.59, 1], [0.34, 0],
    [0.48, 0], [0.74, 0], [0.33, 0], [0.54, 1], [0.04, 0], [0.33, 0], [0.83, 1], [0.54, 0],
    [0.17, 0], [0.79, 1], [0.72, 1], [0.06, 0], [0.06, 0], [0.19, 0], [0.51, 0], [0.91, 1],
    [0.28, 0], [0.29, 0], [0.82, 1], [0.06, 0], [0.27, 0], [0.64, 1], [0.44, 0], [0.23, 0],
    [0.11, 0], [0.92, 1], [0.66, 1], [0.22, 0], [0.63, 1], [0.81, 1], [0.06, 0], [0.01, 0],
    [0.43, 0], [0.22, 0], [0.09, 0], [0.34, 0], [0.07, 0], [0.38, 0], [0.03, 0], [0.94, 1],
    [0.03, 0], [0.43, 0], [0.19, 0], [0.07, 0], [0.06, 0], [0.26, 0], [0.13, 0], [0.02, 0],
    [0.11, 0], [0.01, 0], [0.24, 0], [0.46, 0], [0.29, 0], [0.06, 0], [0.23, 0], [0.58, 1]
    ]
  },

  /* Three case studies. All sample. */
  projects: [
    {
      id: "sorter",
      instrument: "The sorting tray",
      title: "Catching cracked tiles before they are boxed",
      when: "2025 (sample)",
      problem: "Two inspectors checked every tile by eye at the end of a kiln line. Late in a shift they missed more, and nobody could say how many.",
      built: "A small image classifier that scores each tile from a fixed camera, a gate that sends high scores to a person, and a log of every decision with the picture that caused it.",
      flow: [["Line camera","one photo a tile"],["Checks","blur, glare, position"],["Classifier","score 0 to 1"],["Gate","score at or above t"],["Inspector","confirms or clears"]],
      loop: "Every correction is saved and joins the next training set.",
      measured: "Recall and precision on tiles held out by kiln batch, not by photo, so the same batch never sits in both training and test. The threshold was chosen with the line manager from the cost of a missed crack against the cost of a second look.",
      failed: "The first model scored very well and was useless. It had learned the colour of the tray used for reject tiles. Splitting by batch and masking the background removed the trick, and the score fell to an honest one.",
      change: "Collect glare and speckled glazes on purpose from the first week. Watch the score distribution for drift each day, not only the headline numbers each month."
    },
    {
      id: "scales",
      instrument: "The balance",
      title: "Weighing each release before it ships",
      when: "2024 (sample)",
      problem: "A team changed prompts and models for an invoice reader by feel. A fix for one supplier quietly broke three others.",
      built: "A frozen set of 400 hand-checked invoices, a harness that runs any candidate against it, and a side-by-side report that blocks a release if any important field gets worse.",
      flow: [["Candidate","prompt or model"],["Frozen set","400 invoices"],["Runner","cached, repeatable"],["Field checks","exact and tolerant"],["Report","pass or block"]],
      loop: "Failures seen in production are reviewed and added to a new version of the set.",
      measured: "Accuracy per field and per supplier group, with a bootstrap interval. A difference smaller than the interval is reported as no difference.",
      failed: "A language model was used to grade free-text fields. It agreed with people less than expected on addresses, so those went back to rules and spot checks.",
      change: "Version the labels as carefully as the code. About a day was lost to two people holding different ideas of the correct total."
    },
    {
      id: "cards",
      instrument: "The card index",
      title: "Finding the right page of a repair manual",
      when: "2023 (sample)",
      problem: "Lift technicians searched long scanned manuals on a phone, in a shaft, with one hand. Search by keyword missed the page when they used their own words.",
      built: "A retrieval service that splits manuals by procedure, searches by both words and meaning, re-ranks the best 30, and always shows the source page. It answers only from what it found.",
      flow: [["Manuals","scans to text"],["Splitter","one procedure each"],["Two indexes","words and vectors"],["Re-ranker","best 30 to 5"],["Answer","quotes the page"]],
      loop: "A thumbs-down stores the question, the pages shown and the page that was wanted.",
      measured: "Whether the right page was in the first five results, on 150 questions written by technicians, plus median cost and time per question.",
      failed: "Splitting every 500 words cut torque tables in half. Splitting on procedure headings fixed most of it, but two manuals have no usable headings and are still weak.",
      change: "Build the question set before the index, not after. Cache repeated questions sooner: the cost counter showed many were the same few faults."
    }
  ],

  experience: [
    { when: "2024 to now", role: "Machine learning engineer", where: "A manufacturer of ceramic tiles (sample)", what: "Own the inspection model from camera to dashboard." },
    { when: "2022 to 2024", role: "Data scientist, then ML engineer", where: "A software firm serving accounts teams (sample)", what: "Built the evaluation harness and the release gate." },
    { when: "2021 to 2022", role: "Data analyst", where: "A lift maintenance company (sample)", what: "Reporting, then the first version of manual search." },
    { when: "2020 to 2021", role: "MSc Data Science", where: "A UK university (sample)", what: "Dissertation on calibration of small classifiers." }
  ],

  skills: "Python, SQL, PyTorch, FastAPI, Docker, Postgres with vector search, evaluation design, monitoring, plain writing.",

  writing: [
    { title: "Your test set is a promise. Stop editing it.", when: "Nov 2025", about: "How to version labels so last month's number still means something." },
    { title: "Pick the threshold with the person who pays for the mistakes", when: "Jun 2025", about: "A short method with a table anyone can argue with." },
    { title: "Cost per answer is a feature", when: "Feb 2025", about: "Counting tokens, caching, and when a smaller model is the better one." }
  ]
};

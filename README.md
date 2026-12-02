# 📖 Meta-Ethnography Canvas

**Version 1.4.19** · [![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.24200375.svg)](https://doi.org/10.5281/zenodo.24200375)

[![Live Workspace](https://img.shields.io/badge/Launch_Workspace-GitHub_Pages-4f46e5?style=for-the-badge&logo=googlechrome&logoColor=white)](https://jdaeyun.github.io/meta-ethnography-canvas/me_canvas.html)
[![Documentation](https://img.shields.io/badge/Docs_&_Manual-Read_Online-0d9488?style=for-the-badge&logo=readthedocs&logoColor=white)](https://jdaeyun.github.io/meta-ethnography-canvas/)
[![License: MIT](https://img.shields.io/badge/License-MIT-slate.svg?style=for-the-badge)](https://opensource.org/licenses/MIT)

**Meta-Ethnography Canvas** is a free, open-source workspace for doing a **meta-ethnography** (a type of qualitative evidence synthesis). It runs in one browser window, with no server and no account. Its draft outputs are structured around the **eMERGe reporting guidance** (France et al., 2019), to help you report your synthesis; whether a manuscript meets the guidance is for its authors to judge. This is an independent project, not affiliated with or endorsed by the eMERGe project or its authors.

It puts two jobs in one place: reading full-text PDFs and extracting constructs from them, and comparing studies in a synthesis matrix. It keeps 1st, 2nd and 3rd order constructs (participants' accounts, the primary authors' interpretations and the reviewers' interpretations, after Britten et al., 2002), quality appraisals, GRADE-CERQual ratings and links back to the exact PDF page together on your own computer.

> 📌 **Scope note:** This tool is for the **synthesis steps after screening** (phases 1 and 3–7 of Noblit and Hare's seven phases, by which eMERGe organises its reporting criteria; the Phase 1 aim and review question are saved in Project Setup). Do your database searching, duplicate removal and title/abstract screening in another tool first (for example Rayyan, Covidence or Zotero). Then bring your final included full-text PDFs here.

---

## 🧭 Design Principles

* **For researchers who have read Noblit and Hare (1988) and France et al. (2019).** The workspace does not teach the method, and it does not impose one reading of it: starting from an Index Paper, for example, is a choice you make, not a default you have to work around. Its 1st, 2nd and 3rd order constructs follow Britten et al. (2002), who built on Schutz's first- and second-order constructs and added third-order interpretations.
* **It takes the clerical load off.** Keeping each quote linked to its page, construct and row, recording what was changed and why, laying out the tables and matching two reviewers' files are done for you, so your attention stays on reading and interpretation.
* **It does not think for you.** Everything it does automatically is an extension of what you would otherwise do by hand. No workspace is neutral, so its structure (rows, columns, the symbols in the cells) is named, optional where it can be, and can be changed or undone: how it shaped your reading is something to reflect on, like any other influence.

**What it does not do**

* Search or screen the literature.
* Identify or suggest constructs or themes: no AI or machine learning reads your papers. Text similarity is used only to pair the same passage in two reviewers' files.
* Decide how studies relate (reciprocal, refutational, a different aspect), which study comes first, or what an interpretation means.
* Score quality appraisal, or use it to rank or exclude studies.
* Compute agreement statistics between reviewers: different readings are there to be discussed.
* Write interpretation for you: the Methods Summary restates what you entered and leaves the gaps open.
* Judge whether a manuscript meets eMERGe: it shows where each criterion is addressed, not whether that is enough.
* Apply GRADE-CERQual to the line of argument.
* Send your data anywhere: projects and PDFs stay in your browser.

---

## 🚀 Live Application & Documentation

Nothing to install and no account needed. Open it in a desktop browser:

* **👉 [Launch Meta-Ethnography Canvas (`me_canvas.html`)](https://jdaeyun.github.io/meta-ethnography-canvas/me_canvas.html)**
* **🧪 [Try the demo (AI-generated sample project)](https://jdaeyun.github.io/meta-ethnography-canvas/me_canvas.html?demo)** — four fictional papers and a two-reviewer analysis, with a few judgements deliberately left open to show how the app records them. It uses its own storage and does not touch your projects.
* **📘 [1. Overview & Motivation](https://jdaeyun.github.io/meta-ethnography-canvas/index.html)**
* **🛠️ [2. Step-by-Step User Manual](https://jdaeyun.github.io/meta-ethnography-canvas/manual.html)**
* **🎓 [3. How This Workspace Reads Meta-Ethnography (with the eMERGe map)](https://jdaeyun.github.io/meta-ethnography-canvas/reading-meta-ethnography.html)**

---

## ✨ How It Works (4 Tabs)

Each tab gathers the work of some of Noblit and Hare's phases. The phases overlap and you move back and forth between them (France et al., 2019): the tabs are places to work, not steps to complete in order.


1. **Tab 1 — Extract & Context (Phase 3):**
   Read the PDFs and fill in each study's details. Page 1 can be read automatically for author, year and title. Record quality appraisal (`CASP`, `JBI`, `MMAT`, `ETQS`, `Dixon-Woods`, or your own tool) and how rich each study is. Highlight **1st Order** constructs (participants' accounts as reported in the primary studies, i.e. quotes the authors chose) and **2nd Order** constructs (the authors' concepts), including across page breaks. You can also type them in by hand for scanned PDFs without text. Add an optional **Subgroup** label to each study if you want to translate group by group.
2. **Tab 2 — Synthesis Matrix, Line of Argument & CERQual (Phases 4–6):**
   Start from an **Index Paper (#1)** you choose (sorting by year or by richness can help) or from an empty matrix. Drag 2nd Order constructs into **3rd Order Interpretation** rows. Each row records the study whose construct established it (◆); judge every other study's card **Reciprocal (🤝)**, **Refutational (⚡)** or **Different aspect (◇)** against it (a card starts as *Not yet judged*), and explain why a study differs. Jump back to the exact PDF page in one click. Show one subgroup at a time, then all studies together. Build your **Line of Argument** (the concept map can be saved as `.svg`) and, if you use it, rate confidence with **GRADE-CERQual** (optional; its use in interpretive syntheses is debated, and every domain starts as *Not assessed*).
3. **Tab 3 — Audit Trail (Transparency & Reflexivity):**
   Every change you make (study order, row titles and texts, judgements, CERQual ratings) is logged with its before and after; the reasons, and reflexive memos on your own position, are yours to write. With **Compare** in the top bar, compare and merge the `.json` project files of several reviewers, each working on their own.
4. **Tab 4 — Export Tables for Your Manuscript (Phase 7):**
   Compile a draft **Methods Summary** from what you entered (the gaps stay open for you to write), with a mapping to the 19 eMERGe reporting criteria, **Table 1** (study characteristics), **Table 1b** (CASP judgement on each question, with reasons), **Table 2** (synthesis), **Table 2b** (which study contributes to which interpretation, `◆ / ● / ⚡`), **Table 3** (GRADE-CERQual summary and/or evidence profile) and **Appendices A–C** (audit trail, constructs not translated, relationships within each study). Copy a table, or download Markdown, CSV or a landscape **Word (`.docx`)** file.

---

## 🏗️ How It Is Built

Meta-Ethnography Canvas is a **plain HTML and JavaScript** app with **no build step needed to run it**. This keeps it easy to reproduce years later, keeps your data private, and costs nothing to host.

### 1. Your data stays on your computer
* **No uploads:** Your PDFs and notes never leave your browser. They are saved in the browser's built-in database (IndexedDB).
* **Nothing can be sent out:** A Content-Security-Policy lets the app load only its own files and blocks every request to another site, as a second line of defence if a crafted PDF or file ever ran code in the page. PDF.js runs with `isEvalSupported: false`, the fix for the known PDF font vulnerability (CVE-2024-4367).
* **PDFs are stored separately:** The PDF files are kept apart from the notes, highlights and rows.
* **Small backup files:** A `.json` backup holds your analysis but not the PDFs. To restore a backup or share it with a co-reviewer, drop the same PDFs onto the window. They are matched by file name, or by their contents if a file was renamed (the backup keeps a fingerprint of each PDF), and the highlights reappear. A file that still does not match can be connected to its study by hand. Backups from version 1.4.7 on open in every later version with the same meaning.
* **Project code:** Each project has a project code. If you try to load a backup with a different code, the app warns you, so two reviews are not mixed by mistake.

### 2. PDF reading
* **Fast with many papers:** PDFs are shown with `PDF.js` (`v3.11.174`). Only the pages near your screen are drawn, and pages far away are removed from memory. This keeps the browser stable with 30 or more papers.
* **Highlights at any zoom:** Highlights are saved as positions relative to the page, so they stay in the right place at any zoom (50%–300%).
* **Automatic citation details:** The app reads the PDF's own metadata and the layout of page 1 to guess the first author, year and title. You can always correct them.

### 3. Comparing reviewers (no server)
* **Fuzzy matching:** Co-reviewers can compare their `.json` backups in the browser. The app scores how similar two extracted passages are by looking at shared words, shared letter pairs (this also works for Japanese and Chinese text) and whether they are on the same page. A concept that one reviewer wrapped around a 1st Order quote is compared by the quote itself, so it can match a 2nd Order concept the other reviewer took from the same passage. Items are sorted into matched, different and single-reviewer lists for your team to discuss. No agreement statistic is calculated.

### 4. Word export in the browser
* **Word file:** `docx.js` (`v8.5.0`) builds the Word file on your computer. It holds the Methods Summary, the checklist and all tables.
* **Copy to Word or Google Docs:** The copy button puts both a formatted table and plain text on the clipboard, so you can paste straight in.

### 5. Testing and data safety
* **Automated tests:** `npm test` first type-checks the app's JavaScript with TypeScript (`tsc --checkJs`, no build step: a misspelt function, global or state field is an error), checks that every change is stored with its audit entry in one transaction (`tools/dev/list-operations.mjs --rules`), then runs three suites. Unit tests (Node, no browser) cover the app's pure logic: which audit entries Appendix A shows, how project files are checked, the rules for merging a backup, text similarity, the columns of the line-of-argument map, and author / year parsing. Scenario tests (Node) chain the reviewer's steps on a small project (placing, judging, merging and splitting rows, deleting, passages, imports from another reviewer, Undo), in fixed scenarios and seeded random walks, and check the project's consistency rules after every step. Smoke tests drive the demo project in a real browser (Chromium, Firefox and WebKit, through Playwright). They cover saving and the audit trail, Undo, backup / restore / merge, Compare, the exports, the Content-Security-Policy, the offline (`file://`) edition and layout at laptop widths (1024 px and up). GitHub Actions runs all of it on every pull request and every push to `main`.
* **Backward compatibility:** A fixture project saved in data format 1 (version 1.4.7) is restored on every test run. Its meaning (row bases, judgements, translation types, CERQual, team status) must stay the same.
* **Safe writes:** A change to several records at once (merging, splitting or deleting rows, deleting a study, reordering) is written in one database transaction, so a failure part way leaves the project as it was. A failed restore rolls back to the workspace as it was. The app asks the browser to keep its storage (persistent storage) and reminds you when changes have not been backed up.
* **Browsers:** Made for current desktop versions of Chrome, Edge, Firefox and Safari. The smoke tests run in all three browser engines on every pull request: Chromium, Firefox and WebKit (Safari's engine, as Playwright builds it for Linux, which is close to Safari but not Safari itself), so please [report](https://github.com/jdaeyun/meta-ethnography-canvas/issues) anything that behaves differently in another browser.
* **Scale:** Pages and matrix rows are built only near the screen, so a project with 30 or more papers stays responsive. How many PDFs can be stored depends on the browser's storage quota on your computer; keep regular JSON backups.

---

## 📦 Repository Structure

```text
meta-ethnography-canvas/
├── me_canvas.html        # The app page (the screens)
├── demo.html             # Opens the demo (me_canvas.html?demo); works offline too
├── app/                  # App code (js/), styles (css/), version.js, the CASP checklist (checklists/, own licence),
│                         # bundled libraries (vendor/), AI-generated demo data (demo/)
├── site/                 # Website pages: index, manual (with screenshots in img/), How This Workspace Reads Meta-Ethnography
├── tools/                # Tests (test/), the demo builder (demo/), website screenshots (site/), dev helpers (dev/),
│                         # the version sync, vendor copy and the offline-edition readme
├── docs/                 # Operations inventory (generated)
├── ARCHITECTURE.md       # How the parts fit together
├── CITATION.cff          # How to cite this software
├── LICENSE               # MIT License
└── README.md             # This file
```

### Running Locally

You do not need to install anything. Download or clone the repository and double-click `me_canvas.html`. It works offline in any modern desktop browser. To serve it from a local web address instead, run `npm install` once and then `npm run serve`, or use `python3 -m http.server`.

### Offline Edition

Each release includes a ZIP file (`meta-ethnography-canvas-offline.zip`) that runs fully offline. This is useful on hospital or university networks that block websites.

### Third-Party Libraries (Bundled in `app/vendor/`)

No internet connection is needed. The libraries are included in the repository.

* [PDF.js](https://mozilla.github.io/pdf.js/) (`v3.11.174`, Apache-2.0) — shows PDFs and reads their text
* [docx](https://docx.js.org/) (`v8.5.0`, MIT) — builds the Word file
* [Tailwind CSS](https://tailwindcss.com/) (`v3.4.17`, MIT) — page styling
* [Phosphor Icons](https://phosphoricons.com/) (`v2.1.1`, MIT) — icons

## 🎓 How to Cite

If you use **Meta-Ethnography Canvas** in your systematic review, protocol registration, or dissertation, please cite it as:

**APA (7th ed.):**

> Jeong, D. Y. (2026). *Meta-Ethnography Canvas: An open-source workspace for meta-ethnography, with reporting outputs structured around eMERGe* (Version 1.4.19) \[Computer software]. Zenodo. https://doi.org/10.5281/zenodo.24200375

**BibTeX:**

```
@software{jeong2026metaethnography,
author       = {Jeong, Dae Yun},
title        = {{Meta-Ethnography Canvas: An open-source workspace for meta-ethnography, with reporting outputs structured around eMERGe}},
year         = {2026},
version      = {1.4.19},
publisher    = {Zenodo},
doi          = {10.5281/zenodo.24200375},
url          = {https://doi.org/10.5281/zenodo.24200375}
}
```

## 📄 License

Released under the [MIT License](https://mit-license.org/). Copyright © 2026 Jeong, Dae Yun.

**Exception:** `app/checklists/casp-qualitative-2024.js` reproduces the *CASP Checklist: For Qualitative Research* (2024), © Critical Appraisal Skills Programme, under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). It is not covered by the MIT License; see `app/checklists/LICENSE-CASP.md`. JBI checklists are not included (they need JBI's permission).






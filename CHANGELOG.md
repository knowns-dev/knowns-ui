# Changelog

Free changes in full. Pro changes are listed by title; see https://ui.knowns.dev/changelog for them.

## 0.20.0 (2027-01-01)

### Added

- **A public live page of visits at /live**
  Added /live: who is on the site right now, visits today and in the last 30 days, a visits chart, the latest visits with a dithered face each, countries on a globe (live or 30 days) and the most opened components today or in 30 days, read again every minute. Only a country, a public page and a rounded time are shown, and likely bots are left out.
- **Activity Feed rows that link to a page** `activity-feed`
  An item with `href` is a link to that page and does not unfold, and `actor.large` draws the avatar at 44px for drawn faces. The live page uses both.
- **App Card** `app-card`
  One app in a directory as a list row, a card or a card with a large picture, boxed or plain (the picture straight on the page, the name and price under it). Minimal by default (picture, icon, name, one line, price), with an optional category, deal, rating, staff pick and paid placement label, and one mark beside the name at most. A missing or broken icon shows initials, the whole card is one link, and colours, radius and text sizes follow your theme, the kit style tokens and `--kn-dir-*` variables. Rating numbers follow a `locale`.
- **Compare Table** `compare-table`
  Several apps side by side: a row per app with its icon and name, and your columns across, such as best for, price and needs. Under 640px of its own width each app becomes a short block of label and value, so a phone never scrolls sideways. A real table with row headers for screen readers, a dash read as "Not listed" for a missing value, and no scores or ranks.
- **Dither Seasons** `dither-seasons`
  A mill pond drawn in ordered dither, and the year in your hand. The sluice lever in the picture turns spring blossom into wheat, falling leaves and snow, cell by cell, and one more pull past winter is the thaw. In the dark theme it is the same place at night.
- **Listing Editor** `listing-editor`
  The editor behind a directory listing: a side list of sections marked done, to do or optional, one section of your fields at a time, and a bar that says what is left ("3 left: description, screenshot, price"), where each item opens its section and focuses the field. Preview, Save draft and Submit with saving, saved and failed states, a spinner only for waits over 300ms, and server errors named in the bar with a jump to each field. The side list folds away on a phone; validation and storage stay yours.

### Changed

- **/live rows open their page, and 7 days next to Live and 30 days**
  Each row in the latest visits on /live now opens its page directly, with a larger face. Countries switch between Live, 7 days and 30 days, and the most opened list between Today, 7 days and 30 days.
- **API keys settings** `settings-api-keys`
  The list also fits keys without permissions or an expiry date. A key can have a tag, be paused, be one that cannot be revoked, or say that it cannot be shown again and offer Rotate. You can set the title, the create button and the longest name, and leave out the details row. Pass `onViewActivity` to add View activity to the row menu. The message after a revoke now shows when your app removes the row first. Without the new props nothing changes.
- **Call Overlay is drawn by the voice** `call-overlay`
  One line of sound now carries the call from the pill to the card to the end: solid while the agent speaks, hollow at your end while you do, gathered while it thinks, broken on hold, closed off when you are muted. An ended call shows who spoke when. New optional props: `thinking`, `voiceLevel`, `task`, `recap` and `timeline`. Pass your own `meter` to keep the old look.
- **Comment folds on resolve and fits touch screens** `comment`
  Resolve folds the comments away and Reopen brings them back, with keyboard focus kept on the button that undoes it. On touch screens the actions sit next to the reactions with 44px targets and no longer cover the text.
- **Ink is its own look now**
  The Ink style was hard to tell from the default. Its ground is deeper, dark panels are lit from the top edge, and faint text is easier to read. The preview, Style Studio and the exported CSS match, on every base colour. The export adds `--kn-ground` for the page background and `--kn-card-sheen`.
- **Tooltip can answer a tap** `tooltip`
  Set `tap` on an info icon that does nothing else: a tap shows the hint, and a second tap or a press elsewhere closes it. Buttons that act keep the old behaviour, with no hint on touch. A hint of several lines now sits beside its trigger instead of over it.
- **Try a style on any docs preview without covering it**
  The Style button on a preview now opens a strip under the toolbar. Each style shows its own ground, card and heading letter. Rest the pointer on one to try it on, press to keep it. Copy style gives the install command, or the CSS tokens once you tune something. `DocsPreview` takes `toolbarPanel` for your own controls in the same place.

### Fixed

- **CLI no longer asks about files you did not change**
  Adding a second item with `npx knowns-ui@latest add` skips the shared files you already have instead of asking to overwrite each one. With `--yes` it never stops: a file that differs from the registry stays as it is and is listed at the end. Pass `--overwrite` to take the registry's version.
- **Docs sidebar always shows the current page** `sidebar-docs`
  The current page's group opens even if you closed it before, and the list scrolls to the page after you change the filter.
- **Hold Button** `hold-button`
  A screen reader, voice control or a switch can now use it. These send one click with nothing to hold, and the button ignored it. The first click now asks and runs nothing, and a second one confirms. Escape, moving away or 30 seconds take the question back. A quick press with a mouse, a finger or a key still does nothing. `confirmLabel` sets the wording.
- **Labels no longer run into each other in a tight row** `segmented-control`
  Segments stay equal while they fit, and are never narrower than their label. A row that is too narrow scrolls, so a long label no longer slides under the selected one on a small phone or with large text.
- **Rows that move** `motion`
  `RowShell` plays its entrance once. A row that was added after the page loaded no longer folds shut and grows back when the list changes its order.

### Pro

- Agent Broadcast (Pro): https://ui.knowns.dev/changelog#0.20.0-agent-broadcast
- Agent Outbox (Pro): https://ui.knowns.dev/changelog#0.20.0-agent-outbox
- Agent Worktrees (Pro): https://ui.knowns.dev/changelog#0.20.0-agent-worktrees
- Counterweight Lift Monitoring Landing (Pro): https://ui.knowns.dev/changelog#0.20.0-template-counterweight-landing
- Dither Seasons, four more places (Pro): https://ui.knowns.dev/changelog#0.20.0-dither-seasons-places
- Halyard Berth Planning Landing (Pro): https://ui.knowns.dev/changelog#0.20.0-template-halyard-landing
- Mislaid Lost Property Landing (Pro): https://ui.knowns.dev/changelog#0.20.0-template-mislaid-landing
- Rich Editor Lite (Pro): https://ui.knowns.dev/changelog#0.20.0-rich-editor-lite
- Third Letter Late Invoice Landing (Pro): https://ui.knowns.dev/changelog#0.20.0-template-third-letter-landing
- Twoside Counter Interpreter Landing (Pro): https://ui.knowns.dev/changelog#0.20.0-template-twoside-landing
- Your own React components in Rich Editor (Pro): https://ui.knowns.dev/changelog#0.20.0-rich-editor-components
- Agent Comment Thread lines up and works by touch (Pro): https://ui.knowns.dev/changelog#0.20.0-comment-agent-thread-edge
- Agent Outbox (Pro): https://ui.knowns.dev/changelog#0.20.0-agent-outbox-closed
- AI Whiteboard draws with you in its first demo (Pro): https://ui.knowns.dev/changelog#0.20.0-whiteboard-ai-run
- Anchored Comments and Resolve with Summary, clearer and calmer (Pro): https://ui.knowns.dev/changelog#0.20.0-anchored-resolve-comments
- Bot Roster shows who needs you and takes your answer (Pro): https://ui.knowns.dev/changelog#0.20.0-bot-roster-answers
- Canvas Comments keeps the canvas in view (Pro): https://ui.knowns.dev/changelog#0.20.0-canvas-comments-in-view
- Citations (Pro): https://ui.knowns.dev/changelog#0.20.0-citation-card-number
- Live calls show turns, tasks and a recap (Pro): https://ui.knowns.dev/changelog#0.20.0-call-overlay-pro-voice
- Post Editor shows Markdown and your own preview, and has a / menu of blocks (Pro): https://ui.knowns.dev/changelog#0.20.0-post-editor-views
- Suggestion Comment shows the text you chose (Pro): https://ui.knowns.dev/changelog#0.20.0-comment-suggestion-settles
- Agent Outbox (Pro): https://ui.knowns.dev/changelog#0.20.0-agent-outbox-keep-sweep
- Invitations avatars stay still on hover (Pro): https://ui.knowns.dev/changelog#0.20.0-invitations-steady-avatars
- No &nbsp; in the saved Markdown (Pro): https://ui.knowns.dev/changelog#0.20.0-rich-editor-blank-lines
- Pricing info icons answer a tap, and phone comparisons keep long values (Pro): https://ui.knowns.dev/changelog#0.20.0-pricing-compare-phone
- Rich Editor no longer reports an edit when you only click in it (Pro): https://ui.knowns.dev/changelog#0.20.0-rich-editor-caret-not-edit
- Rich Editor writes >, < and & as typed in Markdown (Pro): https://ui.knowns.dev/changelog#0.20.0-rich-editor-plain-markdown

## 0.19.0 (2026-12-26)

### Added

- **Component Video skill**
  Use knu-component-video to turn a real component into a short looping video. Write what a hand does (move, click, type, scroll, rest), and the recorder opens your running app and films it frame by frame at 60 fps, in light and dark. A checker flags a hand that rushes, flashes and a loop that jumps.
- **Docs sidebar filters can search every section** `sidebar-docs`
  A docs sidebar filter can now set `scope: "all"` to show every matching section as a collapsible tree of sections, categories and pages with counts while the section tabs step aside. The site's sidebar uses it for All, Free, Pro, New and Updated, so picking a filter shows the whole library at once instead of only the section that was open, and the chosen filter is remembered across page loads.
- **Likes that answer and view counts on the Skills pages**
  Liking a skill now answers at once: the heart pops, the count rolls, and a like that could not be saved goes back. Each skill also shows how often its page was opened. Only the total is kept, nothing about who looked.
- **Math (LaTeX formulas)** `math`
  Added the `math` item (`MathView`, `renderMath`, `findMath`, `inlineMathAt`, `blockMathAt`, `liftMath` and `remarkLiftedMath`) for rendering inline and display LaTeX formulas with lazily loaded KaTeX (HTML and accessible MathML) while keeping money, shell variables, escaped dollars, code and URLs as plain text.

### Changed

- **Booking Card asks for one thing at a time** `booking-card`
  The card starts on the month alone. Pick a day and the month folds to its week, with the day's times under it; pick a time and it moves up to become the booking, with the repeat rule and the note below; confirm and everything folds around it, with a check where the clock was. The other days of the week stay one press away, and the chevron opens the month again. Every prop works as before. If you installed the old one: picking a time goes to the confirm step without pressing Continue, a card without `defaultDay` asks for a day instead of opening today, Repeat moved to the confirm step, the duration is a select, and the card is at most 440px wide (pass `className="max-w-none"` for the full width). The item no longer needs `segmented-control`.
- **Call Overlay voice bars breathe while someone speaks** `call-overlay`
  The five voice bars on the free call card now breathe while someone is speaking and stay still when nobody is, so the card reads as live without the Pro meter. The Pro layer still swaps them for a meter that follows the voice. The docs stage both overlays at product size, show an avatar and transcript in the main example, and add docking and accessibility notes. Free.
- **Context Window layout, meter and ring polish** `context-window`
  Context Window now sits on the card's 20px rails: the legend aligns both edges and keeps its numeric columns straight with an expanded file list, the bar runs in a recessed well with calibrated ticks, and the header stacks the action under the metric on narrow cards. The ring tooltip uses status ink that reads on its inverted surface, and hover highlights ignore touch.
- **Every skill page now shows what the skill changes**
  The last twelve skill pages now play a calm film too, among them Accessibility, Motion Tokens, Native Motion, Motion Audit and the CLI skill. Most use one small piece of UI without the skill, then the same again with it; four show the commands or the report that lead to the change. Where something is slowed down or simulated, the page says so.
- **Five more skills show what they change**
  The pages for Surface Theming, Route Motion, Kinetic Typography, Alignment and View Choreography now play a calm film: one small piece of UI used without the skill, then the same again with it. Light and dark each have their own.
- **Free component pages open on the component**
  A free component's page now says Free beside its title and has the install command right there: one tap copies it. The component comes first, and the description and "Used for" follow it. The sale bar is gone from free pages, and anything about Pro waits until after Installation. Pages about Pro items, and free pages with Pro variants, look as before.
- **License key settings keep Regenerate away from Copy** `settings-license-key`
  Regenerate is now a labelled button under the key instead of an icon beside Copy, in both layouts, and still asks first. Without `usage`, the featured card uses its full width. No prop changed, and the item no longer installs `tooltip`.
- **Permission Request leads with the command and folds into a record** `permission-request`
  The command now comes first, then why and what it risks, and the change stays folded under its own line until you press it (a destructive command starts open, and `defaultImpactOpen` sets it). Picking This session or Always marks the words of the command that would be remembered. Once decided, everything around the command folds away and one line stays: the command, a check where its prompt was, and the decision; press it to read the request again. The buttons are no longer pinned to the bottom of the view, where they could cover the command and the warning. Every prop works as before. If you installed the old one: a decided card is now one line high and holds a button, the scope rows are a segmented control whose full names are its accessible names, the run cost is text instead of a bar, and the item now installs `segmented-control` and no longer needs `code-block`.
- **Permission Request polish** `permission-request`
  Permission Request now has a larger agent tile with a model chip, icon risk badges, terminal-style command and impact frames with diff counts, a clearer run-cost bar, accent radio scope rows with keycaps, tinted notice and receipt states, and a destructive Run once button. On narrow cards the risk badge stacks under the reason so the heading stays on one line, the action footer sticks to the bottom of tall cards, and the cost bar stays neutral until it nears the budget. The expired demo state resolves immediately.
- **Secret Field opens between its two ends** `secret-field`
  Hold the eye and the last 4 characters slide out while the hidden middle opens in the gap; let go and every letter is a dot at once, then the last 4 slide back. A quick second press turns it round from where it is. Copied now shows beside the key where there is room, a loading key breathes, and a key that can't be shown, loaded or copied says so in the field instead of only to a screen reader. In a narrow field the dots give way before the prefix. Every prop works as before. If you installed the old one: the mask's dots are larger and drawn one character wide, `copiedLabel` and `unavailableLabel` are now visible text, and a revealed key is split into three spans, so a test that looks for the whole key in one element needs its container instead.
- **Setup Wizard folds into its own receipt** `setup-wizard`
  A finished step now folds into one line that keeps the answer, and any line opens again to change it. After a change, Next checks the steps already answered and stops at the first one that needs attention. Steps take an optional `summary` for that line, and the folded lines are the review. Next now stands first in the row on every step, and Back appears after it from the second step on. Every existing prop works as before. If you installed the old one: an opened step now stays mounted after it folds, so what people typed is kept, input ids must be unique across steps, and an effect in a step keeps running after it folds. The numbered circles are gone, so tests that look for them need a change.
- **Token Stream keeps its newest words warm** `token-stream`
  A new word now rises into place on a soft wash that fades over the last four words and moves on as the next ones land; when the stream waits, it stays where it stopped. The caret glides along the line instead of jumping, and never moves the text. Long replies are much lighter: only the last words are elements, the rest is plain text. Every prop works as before, and `trail={false}` turns the wash off. If you installed the old one: the wash is on by default and takes the colour of your text (`--kn-tok-tint` sets another), each word is an element instead of each token, words already there when it first renders no longer fade in unless `streaming` is set, and the item now needs `motion`.
- **Uploader opens a seat for every file you hold over it** `uploader`
  The large empty drop area is now one row at the top of a card that takes a drop anywhere. Files held over it open an empty seat each, and when you let go they fly from the pointer into their seats and become rows. Progress is a line under the row: it stays red where a failure stopped it, next to a Retry button with its name on it. Every prop works as before. If you installed the old one: the card is shorter when empty, rows are lines of one card instead of separate cards, `UploadBadge` is a small sheet of paper instead of a coloured tile, and focus moves to the next row after Remove.

### Fixed

- **Call Overlay keeps End and Discard pinned right** `call-overlay`
  End in Call Overlay and Discard in Recording Overlay stay pinned to the right of the control row when a host adds more controls, such as the Pro device picker, so they no longer wrap under the toggles. The controls row uses a tighter gap. Free.
- **Dialog keeps its layout while it closes** `dialog`
  For the 120ms a Dialog takes to fade out, its header, body and footer jumped side by side. They now stay stacked until it is gone. Every block that opens a Dialog gets this too once you update `dialog`. Free.
- **Model logos no longer add hidden text** `knowns-icons`
  Each model logo carried its maker's name as a hidden title, so a control that reads its own label said "ClaudeOpus 5.5", and in Setup Wizard the answer did not travel up to its line. Logos are now plain decoration, hidden from screen readers. If you show a logo with no name beside it, label the element around it.
- **Motion Audit search for ease-in runs**
  The second search in knu-motion-audit stopped with a ripgrep error, because it looks ahead and needs `rg -nP`. It now runs, and all five searches were tried on a sample with known faults.
- **Secret Field copies a fetched key in Safari** `secret-field`
  With `load`, Copy now starts the clipboard write during the press and the key follows, because Safari blocks a write that starts after a request. `writeClipboard` in the shared utils takes a promise for this; plain text works as before.
- **The CLI's --yes sets up a new project without asking**
  `npx knowns-ui@latest add <item> --yes` in a project without `components.json` stopped at shadcn's questions, so it failed in CI and for coding agents. It now takes shadcn's defaults. Two more fixes for a new project: `add --path` no longer reaches shadcn's setup, where `-p` means a preset, and `init -b radix` keeps its value.

### Pro

- Agent Council (Pro): https://ui.knowns.dev/changelog#0.19.0-agent-council
- Agent Shift (Pro): https://ui.knowns.dev/changelog#0.19.0-agent-shift
- Chunk Inspector (Pro): https://ui.knowns.dev/changelog#0.19.0-chunk-inspector
- Confirm the verdict in Agent Council (Pro): https://ui.knowns.dev/changelog#0.19.0-agent-council-decision
- LaTeX formulas for Rich Editor (Pro): https://ui.knowns.dev/changelog#0.19.0-rich-editor-math
- Quick Task (Pro): https://ui.knowns.dev/changelog#0.19.0-quick-task
- Rule Builder (Pro): https://ui.knowns.dev/changelog#0.19.0-rule-builder
- Agent Comment Thread (Pro): https://ui.knowns.dev/changelog#0.19.0-agent-comment-thread
- Agent Policy keeps the verdict in view (Pro): https://ui.knowns.dev/changelog#0.19.0-agent-policy-layout
- Context Compactor readout and meter polish (Pro): https://ui.knowns.dev/changelog#0.19.0-context-compactor-polish
- Table Query Builder fields can show a unit (Pro): https://ui.knowns.dev/changelog#0.19.0-table-query-builder-units
- Agent Shift keeps ticking and keeps its names (Pro): https://ui.knowns.dev/changelog#0.19.0-agent-shift-clock

## 0.18.0 (2026-12-23)

### Added

- **Data Presentation skill**
  Use knu-data-presentation to format revenue, dates, and measurements across locales. Try the interactive transaction table or install the formatter, table styles, and source checker from the Skills Hub.
- **Invitations** `invitations`
  Send multiple email invitations, choose a workspace role and copy reusable links. Each row displays recipient avatars, role and status badges, expiry details and compact pagination for large lists.
- **Knowns UI Skills Hub (/skills, 17 skill pages, knu- prefix, and live previews)**
  Added the visual Skills Hub at /skills with live interactive previews across all 17 free skills (5 multi-file executable packages: surface-theming, responsive, gpu-scroll-perf, motion-choreography, and agent-ui-patterns, plus all 12 Motion, Style, and CLI playbooks) and downloadable .skill zip bundles. Standardized installed skill names onto the knu- prefix (with full knowns- alias compatibility) and updated the knowns-ui CLI to list and install multi-file executable skill folders.
- **Last updated dates for skills**
  Each skill now shows its last update in the gallery, table, quick preview, and page header. Downloads and MCP results include the same date.
- **Like counts in the Skills Hub**
  See how many people liked a skill and toggle the heart on its card or table row without opening the detail page.
- **Likes and feedback on skills**
  Like a skill without signing in, or sign in to send feedback with the skill page attached.
- **Motion Direction, Alignment, Accessibility, and Animation Performance skills**
  Four new free skills join the Skills Hub: the Motion Direction playbook for planning what animates and why, and three executable packages (Alignment, Accessibility, and Animation Performance) with zero-dependency runtimes, CSS helpers, and CLI checkers. The Motion Choreography and Motion Audit skills now cover origin, hover gating, choreography overlap, findings tables, severity tiers, and an interruptibility stress test. Each new skill ships 60fps light and dark preview recordings and posters.
- **Six interaction skills**
  Add Loading States, Split Panes, Editor Interactions, Pointer Intent, Drag Selection, and Route Motion to the Skills Hub. Each ships a runtime, CSS, source checker, interactive preview, and light and dark demo videos.

### Changed

- **Agent Graph performance** `agent-graph`
  Agent Graph now pauses its rate clock, streaks, breathing rings and position easing when offscreen or the tab is hidden, and its clock ticks only while spans are live. Node moves and link paths write straight to the DOM, streaks and flashes draw on a DPR-capped canvas, repeated span lookups are cached, and the Agent Graph docs page loads in its own chunk.
- **AI Feedback States demo**
  Run a payment check, expand the tool details, or stop a streaming reply. Both video themes show the same example as the interactive preview.
- **Bottom Nav sliding spring capsule, floating variant and focus polish** `bottom-nav`
  Replaced the undefined accent capsule fill with calibrated neutral and accent tokens, lifted the active icon capsule into one shared SPRING.glide indicator with 1:1 horizontal drag scrubbing, added a floating pill dock variant, and refined keyboard auto-hide and arrow-key focus handling.
- **Copy Tile refinement** `copy-tile`
  Copy Tile now supports monospace technical values, width-stable copy confirmation with a soft emerald copied surface, a quiet icon tile in the default variant, and trailing chevron or arrow-up-right affordances on link tiles. The docs demo adds a production environment header, six metadata tiles, monospace and truncate controls and a compact link strip.
- **Currency Summary refinement** `currency-summary`
  Currency Summary now supports a segmented collection bar with a footer legend, an icon and badge on the hero, share meters under each figure row, rolling KPI deltas with signed text, and layout-matched hero, row and tile skeletons. The docs demo adds locale switching, a copy summary action, open invoice disclosure and odometer figures that roll when the period changes.
- **Interactive skill recordings**
  Watch the same examples in Video and Interactive across the Skills Hub. Try all six visual styles, drag an inbox message, scrub an export animation, or compare motion fixes.
- **Lighter catalog previews** `catalog-grid`
  Component, block and template cards share a loading skeleton. Visible cards play automatically, including the Recently added row, and desktop catalogs show up to 16 nearby previews at once. When you scroll at a reading pace, the catalog loads nearby previews ahead of you without running their animations.
- **Motion Tokens preview recording**
  The Motion Tokens skill now shows a fresh 60fps recording of its token menu and toast interaction in light and dark, replacing the earlier preview video.
- **Refined skill demos**
  Split Panes now shows a full workspace with a collapsible navigation rail whose title and labels fade with the panel width, a details panel that snaps at 228 px, and double-click reset. Style Language crossfades smoothly between all six styles with material samples, AI Feedback States has a new streaming answer layout, and GPU Scroll Performance shows a center-band media gallery. Demo names were refreshed to avoid repetition.
- **Skills navigation and Data Presentation preview on the homepage**
  The homepage Skills card now previews Data Presentation, and Skills takes the primary navbar slot (with Templates moved to the overflow menu). Motion and Using with AI link directly to the 24-skill hub at /skills.
- **Smoother region changes in Data Presentation**
  Amounts and dates now slide into place without shifting the table columns. The light and dark videos show the same transition, and the interactive demo switches instantly when reduced motion is enabled.
- **Smoother skill demo videos**
  All 24 skill previews now play at 60 fps in 1440x900 with refreshed light and dark posters. The older demos were re-recorded with longer sequences that show more of each skill's states, and the recorder script captures real 60 fps frames from the live previews.

### Fixed

- **Spacing below skill previews**
  The overview now sits below the video or interactive demo with a consistent gap on mobile and desktop.
- **Steadier Motion Library layout**
  Motion clips keep their positions as the gallery switches from its initial layout to interactive playback.

### Pro

- Agent Org Chart interactive hierarchy block (Pro): https://ui.knowns.dev/changelog#0.18.0-agent-org-chart
- Invitations Pro (Pro): https://ui.knowns.dev/changelog#0.18.0-invitations-pro
- Activity Graph upgrade (Pro): https://ui.knowns.dev/changelog#0.18.0-activity-graph-upgrade
- Regenerate legacy Pro keys in Knowns UI (Pro): https://ui.knowns.dev/changelog#0.18.0-d1-license-rotation
- Schedule Year Grid refinement (Pro): https://ui.knowns.dev/changelog#0.18.0-schedule-year-grid-polish
- Restored access for existing Polar Pro keys (Pro): https://ui.knowns.dev/changelog#0.18.0-restore-polar-licenses

## 0.17.0 (2026-12-22) - Media Lightbox, Preflight Dialog, Inspection Sheet, Date Craft, and 0 kB Draggable Primitives

Adds 11 new Free and Pro components and blocks (Media Lightbox, Preflight Dialog, Inspection Sheet, Schedule Year Grid, Slot Matrix Board, Currency Summary, Reading Comfort, Copy Tile, Locked Action, Bottom Nav, and Floating Scroller), upgrades Segmented Control and Tabs with 0 kB draggable spring thumbs, trailing overflow menus, and WAAPI panel transitions, ships Flow Sankey, Monthly Ledger Calendar, Onboarding Steps, and the Relay Autonomous Ops landing template, upgrades DatePicker, DateRangePicker, Calendar, and RelativeTime with full Date Craft natural-language parsing, and opens Motion Library clips with a daily copy quota.

### Added

- **Currency Summary** `currency-summary`
  Added Currency Summary (CurrencyHero, CurrencyFigureList, CurrencyFigureRow, MetricTileGrid, and MetricTileGridSkeleton) for mobile-safe monetary readouts with smooth progress bars, wrapping-label figure rows, and auto-spanning metric tile grids.
- **Interactive primitives pack** `copy-tile`, `locked-action`, `bottom-nav`, `floating-scroller`
  Added four Free base components: CopyTile for click-to-copy key-value tiles with inline confirmation, LockedAction for keyboard-focusable disabled actions with tooltip reasons and refusal shake, BottomNav for mobile bottom navigation with active capsules and keyboard auto-hide, and FloatingScroller for synced horizontal scrollbars on tall wide tables.
- **Onboarding Steps block** `onboarding-steps`
  First-run onboarding card that checks and verifies tasks one by one, folds finished rows into a collapsible Completed group, and settles into an all-set summary with a dashboard action.
- **Reading Comfort** `reading-comfort`
  Added Reading Comfort (ReadingComfortPanel, ReadingComfortDialog, and useReadingComfort) for compact theme, 3-step font scale, and 75% to 150% page zoom preferences with SSR-safe localStorage persistence.

### Changed

- **Date Craft upgrade for DatePicker, DateRangePicker, Calendar and RelativeTime** `date-picker`, `date-range-picker`, `calendar`
  Upgraded the zero-dependency Intl date suite with a natural-language parser (partial completion, bare booking hours, cross-year ranges, locale ambiguity warnings, weekday conflict checks, and in-sentence highlight mode), a calm live echo chip, fixed 6-week calendars with flicker-free drag across months and 600ms arrow auto-turn, a This quarter preset, a timezone-aware summary footer with ZonedDateTime day-shift badges, and a RelativeTime component backed by one shared page timer.
- **Draggable spring thumb, overflow segment and directional panel transitions** `segmented-control`, `tabs`
  Upgraded SegmentedControl and Tabs with draggable spring pill thumbs (4px drag threshold, 28px rubber-band edge resistance and 80ms release velocity carry), a trailing overflow dropdown segment on SegmentedControl that adopts the sliding thumb, accurate content-based overflow detection, and native WAAPI TabPanelTransition and FilterPanelTransition helpers.
- **Open access to all Motion Library clips with daily copy quota**
  Removed Premium clip paywalls, badges, and tier filters across the Motion Library, API, MCP, and pricing so every reference clip is open to browse and copy. Free and Component accounts keep 5 prompt copies per UTC day across web and MCP (unlimited on Motion, Pro, and Team), and curated clips now include a Creator removal request link in the inspector.
- **Theme Morph Toggle neutral surface tokens** `theme-morph-toggle`
  Replaced coloured track glow shadows and secondary indigo borders with neutral elevation and sky-slate moonlight accents across pill, labeled, and button variants.
- **Warm brass Christmas garland and obsidian winter stages**
  Warm brass wire, cedar sprigs, and 36 gently breathing amber and ruby teardrop lights drape across the hero with responsive blown-glass crimson and gold baubles, snowflakes, and a North Star (5 on mobile, 11 on medium screens, 15 on wide screens) swaying with dual-frequency natural pendulum physics. Synced `/motion` and `/pricing` stages to the same obsidian palette and subtle silver DitherField.

### Pro

- Flow Sankey (Pro): https://ui.knowns.dev/changelog#0.17.0-flow-sankey
- Inspection Sheet (Pro): https://ui.knowns.dev/changelog#0.17.0-inspection-sheet
- Media Lightbox (Pro): https://ui.knowns.dev/changelog#0.17.0-media-lightbox
- Monthly Ledger Calendar block (Pro): https://ui.knowns.dev/changelog#0.17.0-monthly-ledger-calendar
- Preflight Dialog (Pro): https://ui.knowns.dev/changelog#0.17.0-preflight-dialog
- Relay Autonomous Ops Landing template (Pro): https://ui.knowns.dev/changelog#0.17.0-template-relay-landing
- Schedule Year Grid (Pro): https://ui.knowns.dev/changelog#0.17.0-schedule-year-grid
- Slot Matrix Board (Pro): https://ui.knowns.dev/changelog#0.17.0-slot-matrix-board
- Flagship landing templates editorial refresh (Pro): https://ui.knowns.dev/changelog#0.17.0-flagship-landings-art-direction
- Visual token and utility cleanup for Pro studio blocks (Pro): https://ui.knowns.dev/changelog#0.17.0-pro-blocks-visual-tokens

## 0.16.0 (2026-12-21) - MCP Apps previews, Dither Weather, Agent Playground, Background Tools, and Workflow Builder

Ships interactive MCP Apps previews for components and Motion Library across ChatGPT, Claude, Antigravity App, VS Code, and Cursor, adds new Free and Pro components (Agent Playground, Dither Weather, Dither Gradient, Grain Gradient, Dot Morph Status, Lens Carousel, Transfer Modal, Video Flow Studio, Slider ruler scale), launches free background generator tools at /tools, upgrades Workflow Builder with live agent canvas configuration and execution tracing, and introduces split Motion, Component, and Pro pricing with the Winter stage.

### Added

- **Agent Playground** `agent-playground`
  Try a prompt, follow the agent’s steps and copy the result. Restore the prompt, model and temperature from the last successful run.
- **Christmas lights on the homepage and Motion**
  Star lights and snow-covered pines frame the two headlines, with snow along the tops of the action buttons and the four homepage cards. Falling snow stays within each hero and stops when your device requests reduced motion.
- **Dither Gradient background** `dither-gradient`
  Added Dither Gradient, a Free WebGL2 ordered Bayer and halftone multi-stop fluid gradient background with WebGL1 and Canvas 2D fallback, pointer swirl interaction, offscreen pausing, and interactive Customize controls.
- **Grain Gradient** `grain-gradient`
  Zero-dependency WebGL2/WebGL1 procedural shader gradient with 35mm analog film grain, six original presets (Moss, Velvet, Ceramic, Fjord, Dusk, Parchment) with distinct fluid mesh, silk-curtain, mist, and painterly geometry, seamless circular looping, pointer parallax, offscreen and reduced-motion pausing, and Canvas 2D fallback.
- **Interactive MCP Apps previews for components and Motion Library**
  Added MCP Apps UI resources (`ui://knowns-ui/component-preview.html` and `ui://knowns-ui/motion-preview.html`) to the Knowns UI MCP server (`/mcp`) with dual MCP Apps and OpenAI Apps SDK support plus Antigravity side panel entrypoints. ChatGPT, Claude, Antigravity App, VS Code, Cursor, and other MCP Apps hosts can now render live interactive component previews with theme toggling and copyable install commands, plus direct-video Motion Library galleries and detail players.
- **Ruler scale for Slider** `slider`
  Use the ruler option to show a ridged handle and a scale that highlights nearby ticks as you hover or drag.
- **Transfer Modal** `transfer-modal`
  A review card for one outbound payment that softens while money is in flight, raises a single-accent wash, then sweeps an upward luminous wave to unveil a green success state while Confirm glides into a full-width Done. The state machine guards double confirms and late answers, and the card traps focus, submits on Enter, closes on Escape before sending, and honors reduced motion.

### Changed

- **A larger headline for the Motion library**
  Motion now shares the homepage’s winter night design, with larger type and taller controls for copying the install command and connecting MCP.
- **Browse Components and Motion from the homepage**
  The holiday hero brings four interactive previews under the same night sky, with new icons for Components and Motion. GitHub Copilot joins the agent logos alongside Gemini.
  The night sky fades into the page, and the snow lifts with each card on hover.
  The Winter Sale badge links directly to pricing.
- **Live MCP Apps demo video with chapter controls on the home page**
  Replaced the static MCP command trace on the home page with a real screen recording of Knowns UI MCP Apps rendering interactive component and Motion Library previews inside an AI agent workspace, complete with interactive chapter pills and one-click MCP URL copy.
- **Split Motion, Component and Pro bundle pricing, clip tiers and Winter stage**
  Split pricing into Motion ($29 early / $60 regular lifetime, or $3.99/mo), Component ($49 / $89 lifetime), Pro bundle ($69 / $110 lifetime-only for new buyers, legacy Pro monthly owners keep full access), and Team ($149 / $249), backed by D1 migration 0033, Polar sync, multi-product entitlements, upgrade credits and checkout guards. Added Free vs Premium Motion clip tiers, a shared 5/day free prompt copy quota across web and MCP, plan-aware MCP limits, Premium badges and filters on /motion, and the Winter Night aurora DitherField pricing stage.

### Pro

- Configure and test an agent on the canvas (Pro): https://ui.knowns.dev/changelog#0.16.0-agent-builder-canvas
- Dither Weather block (Pro): https://ui.knowns.dev/changelog#0.16.0-dither-weather
- Dot Morph Status (Pro): https://ui.knowns.dev/changelog#0.16.0-dot-morph-status
- Lens Carousel (Pro): https://ui.knowns.dev/changelog#0.16.0-lens-carousel
- Video Flow Studio (Pro): https://ui.knowns.dev/changelog#0.16.0-video-flow-studio
- A monochrome canvas and an interactive execution timeline (Pro): https://ui.knowns.dev/changelog#0.16.0-workflow-builder-execution-scale
- Align steps and navigate connected nodes (Pro): https://ui.knowns.dev/changelog#0.16.0-workflow-alignment
- Follow a simulated workflow run (Pro): https://ui.knowns.dev/changelog#0.16.0-workflow-builder-trace
- Follow compact workflow steps and curved connections (Pro): https://ui.knowns.dev/changelog#0.16.0-workflow-compact
- Preview workflow steps and inspect each run (Pro): https://ui.knowns.dev/changelog#0.16.0-workflow-interactions
- Restore brand-colored provider logos and green completion badges (Pro): https://ui.knowns.dev/changelog#0.16.0-workflow-brand-logos
- A clearer opening view in Workflow Builder (Pro): https://ui.knowns.dev/changelog#0.16.0-workflow-builder-viewport
- Follow model, memory and tool calls inside the agent run (Pro): https://ui.knowns.dev/changelog#0.16.0-workflow-agent-activity
- Make room for steps inserted on short connections (Pro): https://ui.knowns.dev/changelog#0.16.0-workflow-splice-spacing

## 0.15.0 (2026-12-13) - Coding Agent Workspace, Style Studio, Floorplan & Perch templates, and 4 AI micro-interactions

Introduces the 6-screen Coding Agent Workspace Pro template, Style Studio at /studio with live preview themes and the style-language skill, Kanso Atelier Floorplan and Perch Agent Notch Pro landing templates, four new Free AI micro-interaction components (AI Autofill Field, ASCII Motion Card, Ghost Prompt Input, Theme Morph Toggle), a rebuilt pure-CSS Window Blinds rig, and a compact icon-only preview viewport switcher.

### Added

- **AI Autofill Field** `ai-autofill-field`
  Form field and batch group for AI-suggested values: every autofilled value carries a subtle tinted surface and source chip until accepted, dismissed, or edited directly, with staggered batch autofill and Accept all.
- **ASCII Motion Card** `ascii-motion-card`
  Card pairing editorial copy with a baked-atlas ASCII canvas synchronized with AsciiField, supporting Wave, Topography, Pulse, and Matrix presets, interactive hover and click ripples, and automatic offscreen and reduced-motion pausing.
- **Ghost Prompt Input** `ghost-prompt-input`
  Chat and command input with inline follow-up ghost prompts after the caret, a clickable Tab key chip to accept, word-by-word acceptance, and arrow or pager cycling across multiple suggestions.
- **Style Studio, live preview themes, and style-language skill** `docs-preview`
  Added Style Studio at /studio with six visual styles (Ink, Dew, Toplight, Chamfer, Blueprint, Swiss), a 120fps endless 3D-lens component canvas showcasing 55 real Free and Pro components, live Style and accent Theme switchers beside the compact icon-only viewport bar on component docs pages, CLI --style flags, and the free style-language agent skill.
- **Theme Morph Toggle** `theme-morph-toggle`
  Tactile light and dark theme switch with an orbital eclipse SVG morph between sun and crescent moon, pill, medallion, and labeled variants, and radial clip-path View Transitions with reduced-motion fallback.

### Changed

- **Compact icon-only Desktop, Tablet and Phone viewport switcher in DocsPreview** `docs-preview`, `segmented-control`
  Compacted the Desktop, Tablet and Phone viewport segmented control in DocsPreview to icon-only buttons matching the full-screen template preview toolbar, preserving aria-label, hover title tooltips, sr-only labels and keyboard radio semantics. Added optional title and ariaLabel props to SegmentedOption for icon-only segmented controls.
- **Pure-CSS Sunlit Window Blinds with swaying leaves and Day-Sunset-Night sweep** `window-blinds`
  Rebuilt Window Blinds as a lightweight pure-CSS and inline-SVG sunlit window rig (removing the WebGL shader) with feathered perspective Venetian blinds, three layered swaying botanical leaf cutouts on prime CSS breeze loops, a 1.4s Day to Golden Sunset to Midnight Night atmospheric sweep, organic torn-paper framing, and Spacebar/click toggle demo.

### Pro

- Coding Agent Workspace Pro template (Pro): https://ui.knowns.dev/changelog#0.15.0-template-coding-workspace
- Kanso Atelier Floorplan Landing Pro template (Pro): https://ui.knowns.dev/changelog#0.15.0-template-floorplan-landing
- Perch Agent Notch Landing Pro template (Pro): https://ui.knowns.dev/changelog#0.15.0-template-perch-landing

## 0.14.0 (2026-12-11) - Weather Card, Window Blinds, Water Caustics, and studio Inspect

Introduces three new Free components (Weather Card with four atmospheric skies, Window Blinds sunlit plaster shadows, and Water Caustics optical water refraction), upgrades Inspect and Showcase Stage with light and dark studio frames and mirrored 3D pairs, replaces preview Pro pills with the 4-point star icon, and adds undulating Dot Ripple waves to the home and /motion heroes.

### Added

- **Water Caustics background** `water-caustics`
  Added the Free Water Caustics background block with dual-layer optical caustic filaments, restrained spectral chromatic dispersion on bright crests, interactive concentric surface ripples, organic print edge framing, automatic WebGL2 to WebGL1 to Canvas 2D fallback, and four light-and-dark surfaces (shallow, pool, onsen, and paper).
- **Weather Card** `weather-card`
  New Free block `weather-card`: an interactive 5-day forecast card with four cross-fading atmospheric sky layers (clear, cloudy, rain, storm), prefix and suffix preserving day morphing, staggered digit pop-in temperatures, animated outline weather icons, Celsius or Fahrenheit conversion, offscreen animation pausing, and a measured sliding forecast tab strip with full keyboard support.
- **Window Blinds background** `window-blinds`
  Added Window Blinds, a calm Free background rendering angled sunlight streaming through wooden Venetian blinds onto a textured limewash plaster wall. Powered by a zero-dependency WebGL2 shader (with WebGL1 and Canvas 2D fallbacks), it features trapezoidal perspective beams, distance-dependent penumbra softness, sunlit drifting dust motes, four curated light and dark moods, optional organic gallery edges, pointer slat tilt, and click breeze ripples.

### Changed

- **Undulating Dot Ripple wave background on Home and /motion heroes**
  Upgraded the Home and /motion hero flanks with an undulating Dot Ripple wave canvas (center focus mask keeping copy crisp, interactive pointer ripples, and automatic offscreen and reduced-motion pausing).
- **Use 4-point star icon for Pro preview cards** `catalog-grid`
  Replaced text "Pro" and "Pro variants" badges on CatalogCard and TemplateCard previews with the 4-point indigo star mark (solid for Pro, outline for Pro variants) while keeping screen-reader labels and hover tooltips intact.

### Pro

- Inspect and Showcase Stage craft polish (Pro): https://ui.knowns.dev/changelog#0.14.0-inspect-craft-polish

## 0.13.0 (2026-12-11) - Stream Funnel, flagship landing templates, and 11 free skills

Introduces the Pro Stream Funnel conversion block with Smooth and Bayer 8x8 Dither modes, three flagship landing templates (Solstice, Canopy, Polaris), the rebuilt FlowSuite SaaS CRM landing page, Leaf Shadow v2 WebGL2 canopy physics, first-viewport hero upgrades with 68% lighter template previews, the free knowns-ui-cli workflow skill, infinite lazy loading on /motion, and stateless MCP Streamable HTTP fixes.

### Added

- **Knowns UI CLI workflow skill**
  Added the free knowns-ui-cli workflow skill across CLI (knowns-ui@0.3.1), MCP, and docs so coding agents can browse, add, diff, and update registry items with KNOWNS_LICENSE_KEY. Installing `npx knowns-ui@latest skill add --motion` now delivers 11 free skills.

### Changed

- **Leaf Shadow v2 WebGL2 stroke renderer and botanical canopy shadows** `leaf-shadow`
  Rebuilt Leaf Shadow with a zero-dependency WebGL2 instanced curved-stroke and spring-rod wind physics renderer (with Canvas 2D fallback), upgraded canopy baking to 768x576 dual-channel optical penumbra shadows, defaulted variant to grass, added organic feathered edge framing (edge="organic"), and added click breeze waves.
- **Motion gallery infinite lazy loading, Recent default, and dithered OG**
  Added cursor-based infinite scroll with true total counts on /motion, defaulted sorting to Recent, chunked Cloudflare D1 bookmark queries past the 100-parameter limit for signed-in users, added a dedicated Bayer-dithered OG card for /motion, and added a scroll-triggered Pro callout.
- **Shelfmark and Studio heroes plus lighter 1440x900 template previews** `template-catalogue-landing`, `template-studio-landing`
  Upgraded the Shelfmark and Studio first-viewport heroes with flush archival framing and dark walnut cards, and switched the /templates showcase to lightweight 1440x900 viewport captures (-68% asset weight).

### Fixed

- **LaptopScroll timeline sync and 3D hardware framing** `device-frame`
  Synchronized LaptopScroll CSS view-timeline insets with JavaScript scroll progress, centered still-mode MacBook framing at 1440x900 and 1280x720, and tightened front deck bezel, hinge barrel, and speaker grille alignment.
- **Stateless MCP Streamable HTTP 405 handling and account MCP hub**
  Returned 405 Method Not Allowed (Allow: POST, OPTIONS) for GET, HEAD, and DELETE requests to /mcp so stateless Streamable HTTP MCP clients connect cleanly without SSE retry loops. Consolidated personal MCP keys into /account/license and motion skills into /docs/ai-and-mcp.

### Pro

- Stream Funnel analytics block (Pro): https://ui.knowns.dev/changelog#0.13.0-stream-funnel
- Three flagship landing templates (Solstice, Canopy, Polaris) (Pro): https://ui.knowns.dev/changelog#0.13.0-flagship-landings
- First-viewport hero upgrades across Pro landing templates (Pro): https://ui.knowns.dev/changelog#0.13.0-pro-landing-heroes-and-weave
- FlowSuite SaaS CRM Landing template (Pro): https://ui.knowns.dev/changelog#0.13.0-saas-crm-landing

## 0.12.0 (2026-12-10) - Motion library, atmospheric backgrounds, and unified MCP

Introduces the /motion clip prompt library with self-hosted creator avatars, ten free motion skills across CLI and MCP, unified personal MCP keys, cinematic Aurora curtains, Leaf Shadow, Hero Atmospheric, Footer Bento, and Slide to Run ink inversion.

### Added

- **Avatar group tooltips** `avatar`
  AvatarGroup now supports invertOverlap to keep the first avatar on top and an opt-in tooltips prop that opens a shared tooltip with an arrow on hover and keyboard focus. Tooltip also gains an opt-in arrow prop that sits on the edge facing the trigger and flips with placement.
- **Everything in one grid**
  `/components` lists every component and block in one grid, each with its demo in the card, grouped by category with a rail of categories and Free and Pro filters and a search. The filters live in the URL, so a narrowed view is a link.
- **Footer Bento** `footer-bento`
  An editorial bento marketing footer in two asymmetric rows: a brand statement tile with social marks and origin note, a pill newsletter sign-up with inline validation and SwapText feedback, three-column navigation with optional badges, a latest release highlight tile, and an interactive 30-day uptime strip above a quiet legal row. Free.
- **Leaf Shadow background** `leaf-shadow`
  Added the Leaf Shadow background with layered swaying foliage silhouettes, feathered penumbra shadows, pointer breeze gusts, and five tactile surfaces (paper, grass, crayon, pastel and meadow) across Light and Dark themes.
- **Motion library**
  A new /motion gallery of real UI motion clips: a wide three-column masonry that keeps each clip's own aspect ratio, a hero with the works-with tools strip, and clean cards with the video, a Save button, the author's profile link, likes and views, and a one-click Copy prompt. Opening a clip shows its video (with a Light and Dark switch when it has both), the Knowns UI components it was built with, and prompts for React, SwiftUI, React Native and HTML/CSS. Prompts unlock after a free sign-in through a login drawer that resumes the copy or save you started. Grid videos load lazily, play at most six at a time on desktop and two on phones, and pause while a clip is open.
- **Motion library shows self-hosted author avatars**
  Motion library cards, lightbox inspector, and detail pages now display self-hosted 96x96 WebP author avatars (`motion/avatars/*` on `media.knowns-ui.com`) with automatic platform icon fallback. The ingest pipeline fetches and optimizes avatars on first ingest without hotlinking external CDNs.
- **Ten free motion skills, CLI skill install, and unified personal MCP keys**
  Added ten clean-room motion SKILL.md playbooks across Foundations, Web and AI UI, Mobile and Gestures, and Workflow, installable via `npx knowns-ui skill list` and `npx knowns-ui skill add`. Extended the Knowns UI MCP server with `list_skills`, `get_skill`, `search_motions`, and `get_motion`, plus `?token=` query auth alongside `Authorization: Bearer` using one unified personal `knp_` key across Free and Pro plans.

### Changed

- **Catalog cards** `catalog-grid`
  A card is one link now: a click anywhere on it opens the component's page, the demo inside stays a picture, and the Pause and Open buttons are gone. A device that never goes live (reduced motion or Save-Data) shows the demo's own still frame instead of a drawing. The three kinds of waiting card share one skeleton, built on the Skeleton component so every card shows the part of the page's single sweep behind it, and it appears only before a live preview mounts. A demo bigger than its card keeps its own size and shows its top left corner, cropped, instead of shrinking to fit.

  Migration: `interactive` on CatalogGrid and `CatalogPlaceholder`'s `shape` prop are deprecated and ignored. `pausable` on an item now means its preview can render a still frame with `paused: true`, which is what a device that never goes live shows; without it those cards fall back to `thumb`.
- **Catalog demos on a phone** `catalog-grid`
  A phone now plays the catalog demos: a coarse pointer and a narrow screen no longer freeze the cards, so a demo shows what it does as soon as the page lands. A narrow screen mounts two live cards at once and the cards take turns as they scroll into view, so the page keeps performing further down instead of spending its whole budget on the first screen. The autopilot scripts that make a demo press, type and open now run on the all-components page too. Only reduced motion and Save-Data keep every card still, and the line above the grid names just those two.
- **Changelog timeline layout** `changelog-feed`
  The changelog now reads release first: `ChangelogReleases` with `layout="timeline"` adds a stats line, a sticky version rail that follows the scroll (a select on phones), a dot per release, short ledes and the new parts as chips, with the full changes behind a disclosure.
- **Cinematic Aurora curtains** `aurora`
  Aurora now renders shimmering vertical Northern Lights curtains over a starry midnight sky and softly feathered alpine ridge by default, leaning smoothly toward the pointer with Arctic, Violet, Solar and Ice palettes. Existing callers can opt into `variant="fields"` for the classic lightweight CSS colour wash.
- **Effort Control clean readout** `effort-control`
  Refined the Effort Control readout to a calm neutral panel with two type sizes (13px and 12px), one straight metadata baseline, and detent-aligned stop labels without weight shift. Free.
- **Filter Chips apply a query** `filter-chips`
  `matchesFilter(query, fields, get)` tells whether a record passes a filter, with every operator the chips offer (is, is not, has any, before, after, last, between and the rest), so a list can filter its rows with the same query the chips and the URL hold.
- **Landing pages built from Free parts are Free** `template-analytics-landing`, `template-meeting-notes-landing`, `template-browser-agent-landing`, `template-desktop-app-landing`, `template-studio-landing`, `template-catalogue-landing`, `device-frame`, `inline-object-headline`, `use-case-rail`
  Nine landing pages and the parts they are built from no longer need Pro: the analytics, meeting notes, browser agent, desktop app, studio and catalogue landings, plus the device frame, inline object headline and use case rail blocks. Each one assembles Free blocks only, so it installs Free now, with its example code inline again.
- **Minimalist home, borderless CleanHeader, and unified account navigation**
  Redesigned the landing page around a quiet editorial hero, four-card visual strip, light-surface MCP workflow, and community reply wall. Shared the borderless three-zone CleanHeader (with direct GitHub link) across Home, Motion, Docs, Sign-in, and Account routes, and updated Admin Users Joined timestamps to GMT+7 date and time.
- **Mobile scroll smoothness, lighter template posters, and larger touch targets** `catalog-grid`, `docs-preview`, `effort-control`
  CatalogGrid now defers off-screen card layout and paint with CSS `content-visibility: auto` and `contain-intrinsic-size`, and supports optional `posterLight` and `posterDark` hero posters on template shots via `<picture>` media sources with eager loading limited to the top two cards. DocsPreview toolbar actions and EffortControl stop labels expand to at least 36px touch hit areas on coarse pointers while keeping desktop visuals unchanged.
- **Motion library plays full-quality source video**
  Motion library clip detail and lightbox now play the original full-quality source video (`motion/raw/*` on `media.knowns-ui.com`) while the gallery keeps the web-optimized transcode, so prompt study shows the motion in its sharpest form.
- **Permission Request, the card for a shell command** `permission-request`
  Permission Request now has a page, and it shows the whole decision: who is asking, the exact command and where it runs, the agent's reason, the risk, what changes if it runs (a file diff, the commits a reset drops, or the paths it touches), and what the run has spent of its budget. It can carry a deadline and deny itself when the clock runs out.

  The risk pill speaks one vocabulary everywhere: Allowed by pattern, Needs review or Destructive. The session and always scopes name the pattern they store, so "Always allow pnpm install" says what it keeps, while the 1, 2 and 3 shortcuts stay. A destructive command gets one scope only, once, because a pattern that deletes is not a pattern worth keeping, pressing Enter never allows it, and its third action is Deny and ask for a plan.
- **Switch press-stretch and emerald tone** `switch`
  Switch now stretches its thumb horizontally toward its direction of travel while pressed using pure transform and settles across the track on the glide spring on release, with instant transitions under reduced motion. Added an optional `tone="emerald"` prop while keeping `"primary"` as the default.
- **Visual, motion and mobile craft pass across 19 Free components** `agent-graph`, `agent-lanes`, `agent-cursors`, `live-activity`, `tool-call-card`, `approval-prompt`, `ai-answer`, `chat-composer`, `open-in-ai`, `conversation-list`, `activity-feed`, `code-block`, `goal-rings`, `area-trend-card`, `chart`, `record-header`, `record-timeline`, `booking-card`, `calendar`
  Hardened 390px wrapping and long-URL safety, added specular hairline surfaces, inset focus rings, fine-pointer hover guards, zero-CLS buttons and grids, and token-aligned micro-motion across top Free AI, analytics, CRM, and scheduling components.
- **Visual, motion, zero-idle canvas and 390px craft pass across 7 Free components** `animated-number`, `sidebar`, `app-shell`, `flow-book-a-meeting`, `agent-cli-antigravity`, `agent-cli-antigravity-session`, `flickering-grid`, `settings-billing`
  Hardened 390px wrapping and long-URL safety, added specular hairline surfaces, inset focus rings, fine-pointer hover guards, zero-CLS buttons, DPR-capped zero-idle flickering grid rendering, and tactile press feedback across high-install Free components.

### Fixed

- **Comment composer mentions** `comment`
  The composer textarea keeps the textbox role while the mention list is open (it still points at the list and its active option), so accessibility checkers no longer flag a combobox role on a textarea.
- **Effort Control mobile touch dragging** `effort-control`
  Fixed touch dragging on iOS Safari and mobile touchscreens by applying `touch-none` across the channel, rail and handle, marking inner grip bars `pointer-events-none`, adding a non-passive `touchmove` scroll guard and window pointer listeners, and skipping programmatic focus during touch press.
- **Eval Score** `eval-score`
  The half-arc gauge reads as one clean half circle: a slimmer band, a box exactly as tall as the arc, and the score centred inside the arc with clear space from every segment at any width (the number scales down in narrow cards). The rating now sits under the arc, and the faint track behind each segment is easier to see, more so in dark mode. Same props.
- **Hold Button mobile touch pressing** `hold-button`
  Fixed press-and-hold on iOS Safari and mobile touchscreens by switching to `touch-none` with callout/selection guards, adding non-passive `touchstart`/`touchmove` handlers and window release listeners, marking inner fill and label spans `pointer-events-none`, and removing spurious `lostpointercapture` cancellation.

### Pro

- Dither Pie Chart block (Pro): https://ui.knowns.dev/changelog#0.12.0-dither-pie-chart
- Hero Atmospheric block (Pro): https://ui.knowns.dev/changelog#0.12.0-hero-atmospheric
- Hold Button Matrix (Pro): https://ui.knowns.dev/changelog#0.12.0-hold-button-matrix
- Live Activity Pills (Pro): https://ui.knowns.dev/changelog#0.12.0-live-activity-pills
- Milestone Track (Pro): https://ui.knowns.dev/changelog#0.12.0-milestone-track
- Projects App template (Pro): https://ui.knowns.dev/changelog#0.12.0-template-projects-app
- Redacted Text (Pro): https://ui.knowns.dev/changelog#0.12.0-redacted-text
- Scrub Slider (Pro): https://ui.knowns.dev/changelog#0.12.0-scrub-slider
- Signalpost Launch Network Landing template (Pro): https://ui.knowns.dev/changelog#0.12.0-template-signalpost-landing
- Thinking Indicator Matrix (Pro): https://ui.knowns.dev/changelog#0.12.0-thinking-indicator-matrix
- A column names its own add row (Pro): https://ui.knowns.dev/changelog#0.12.0-kanban-column-addlabel
- Context Compactor GPU spring meter, zero-CLS rail, and full lifecycle (Pro): https://ui.knowns.dev/changelog#0.12.0-context-compactor-craft
- Editorial Bayer 8x8 halftone upgrade for Dither Bar and Line Charts (Pro): https://ui.knowns.dev/changelog#0.12.0-dither-bar-area-editorial
- Feature Dither Pie Chart and Live Activity Pills on the landing page (Pro): https://ui.knowns.dev/changelog#0.12.0-landing-pie-and-pills
- Featured templates (Pro): https://ui.knowns.dev/changelog#0.12.0-template-curation
- Grounded Answer size (Pro): https://ui.knowns.dev/changelog#0.12.0-grounded-answer-size
- Grouped List (Pro): https://ui.knowns.dev/changelog#0.12.0-grouped-list-reorder
- Kanban Board faces (Pro): https://ui.knowns.dev/changelog#0.12.0-kanban-board-avatars
- Polish workflow builder condition cards, studio modal, AI bar, and mobile fit (Pro): https://ui.knowns.dev/changelog#0.12.0-workflow-builder-demo-polish
- Redesigned Casebook Analyst Landing with archival 3-surface editorial layout (Pro): https://ui.knowns.dev/changelog#0.12.0-casebook-archival-redesign
- Slide to Run ink inversion and controlled states (Pro): https://ui.knowns.dev/changelog#0.12.0-slide-to-run-ink
- Stat Strip progress (Pro): https://ui.knowns.dev/changelog#0.12.0-live-metrics-stat-progress
- Visual, motion and zero-CLS craft pass across 13 Pro components (Pro): https://ui.knowns.dev/changelog#0.12.0-craft-wave-pro-components
- WorkflowBuilder on React Flow with AI copilot, syntax editors, and logic nodes (Pro): https://ui.knowns.dev/changelog#0.12.0-workflow-builder-studio
- Hold Button Matrix mobile touch pressing (Pro): https://ui.knowns.dev/changelog#0.12.0-hold-button-matrix-mobile-touch
- Kanban column header paints (Pro): https://ui.knowns.dev/changelog#0.12.0-kanban-sticky-header
- Slide to Run mobile Safari touch dragging (Pro): https://ui.knowns.dev/changelog#0.12.0-slide-to-run-mobile-touch
- Task Detail description with links (Pro): https://ui.knowns.dev/changelog#0.12.0-task-detail-description-links

## 0.11.0 (2026-12-02) - Four new landings and the blocks behind them

Gantry, a platform landing where one agent run walks every band, joins three new AI-product landings: Brine, Tessera and Shelfmark. New blocks behind them: phone scroll story, inline object headline, use case rail, agent badge, deploy run, typed search demo and resolve entrance; the rich editor's link bar now leads with Open.

### Added

- **Approval Prompt region name** `approval-prompt`
  `labels.region` names the prompt's region for screen readers (default "Approvals"), so two prompts on one page no longer share a landmark name.
- **Resolve Entrance** `resolve-entrance`
  A one-time entrance for the object a page opens on: it comes into focus, an outline draws itself around it and one sheen crosses it, in about 700ms. Plays on mount, in view or on cue; reduced motion shows the final state. Free.
- **Typed Search Demo** `typed-search-demo`
  A search field that types sample queries in turn while the results under it change with each one. Focus it and it becomes a real search over every sample result; `onQueryChange` hands the query to the next section. Pauses off screen with a visible Pause button; reduced motion shows the first query still. Free.

### Changed

- **Logo Cloud takes turns** `logo-cloud`
  `cycle` shows a set number of cells from a longer list and swaps one cell at a time: the old logo breaks into grey dots and the next one forms behind them. It pauses on hover, focus, off screen and in a hidden tab, with a visible Pause button, and holds still under reduced motion. Free.

### Pro

- Agent Badge (Pro): https://ui.knowns.dev/changelog#0.11.0-agent-badge
- Brine Cooking App Landing (Pro): https://ui.knowns.dev/changelog#0.11.0-template-kitchen-landing
- Deploy Run (Pro): https://ui.knowns.dev/changelog#0.11.0-deploy-run
- Gantry Platform Landing (Pro): https://ui.knowns.dev/changelog#0.11.0-template-platform-landing
- Inline Object Headline (Pro): https://ui.knowns.dev/changelog#0.11.0-inline-object-headline
- Phone Scroll Story (Pro): https://ui.knowns.dev/changelog#0.11.0-phone-scroll-story
- Shelfmark Decision Catalogue Landing (Pro): https://ui.knowns.dev/changelog#0.11.0-template-catalogue-landing
- Tessera Agent Badge Landing (Pro): https://ui.knowns.dev/changelog#0.11.0-template-agent-badge-landing
- Use Case Rail (Pro): https://ui.knowns.dev/changelog#0.11.0-use-case-rail
- Ninefive picks strip reads in plain words (Pro): https://ui.knowns.dev/changelog#0.11.0-ninefive-chain-labels
- Rich Editor link bar leads with Open (Pro): https://ui.knowns.dev/changelog#0.11.0-rich-editor-link-open
- Ring Reel rides a belt (Pro): https://ui.knowns.dev/changelog#0.11.0-ring-reel-belt
- Model Arena opens as tabs in a narrow box (Pro): https://ui.knowns.dev/changelog#0.11.0-model-arena-narrow-first-paint
- Run Trace (Pro): https://ui.knowns.dev/changelog#0.11.0-run-trace-region-label

## 0.10.0 (2026-12-01) - Whole apps, smoother motion

A Commerce back office with eight live screens and an AI workspace suite show what whole apps look like built from the kit. Springs now drive opens, folds, lists and streamed answers. Also new: roles and permissions, related links, filter operators, openable editor links, a social post and reply wall, and three scroll landings.

### Added

- **Card Input** `card-input`
  A card field on its own: the number groups for its brand as it is typed or pasted, with the caret kept when editing mid-number, a neutral brand glyph, Luhn, expiry and security code checks with an error under each field, and autofill names. Split into labelled fields, or one row where expiry and code fold in after a valid number. Payment Form now uses it for its card fields.
- **Clarify Choice** `clarify-choice`
  A turn where the agent asks which one you meant when a request matches more than one thing: two to six cards with an icon, a detail line and a value, arrow keys and number keys 1 to 9, a Something else field, and a locked pick that says what was picked, with Change when you allow it. Free.
- **Emoji Picker** `emoji-picker`
  Pick a native emoji by search or by category, with sticky category headers, Recently used kept per browser, six skin tones and a preview row with the name and shortcode. Search matches names, keywords and shortcodes; the grid works with the arrows, Home, End and PageUp and PageDown. The list of 1,906 emoji loads as its own chunk (about 45 KB gzipped), emoji the device cannot draw are hidden, and EmojiPickerPopover puts it behind a button.
- **File Result** `file-result`
  The file an agent made, as a card in the chat: a tile tinted by the file's kind, the name, size, pages and where it was saved, a thin bar while it is written, an error with Try again, and Open and Download as links or buttons. Free.
- **Filter Chips operators and query string** `filter-chips`
  Filter Chips reads field, operator and values on each chip now, with a small operator menu on the chip: is not, has all of, at least, before, in the last 7 days, is empty. Numbers, dates and yes or no get their own inputs, and the bar can match all or match any.

  The same filter prints as one short line, `label:bug,ai priority>=high -status:done`, with helpers to parse it and to read and write it in the URL. The original `Record<string, string[]>` value keeps working, word for word.
- **Funnel Chart** `funnel-chart`
  Steps people or leads go through with how many reached each one, the share of the first step or of the step before, the count lost and the largest drop marked in words. Stacked, or one line per step from 420px of container width. Free.
- **Issue Chip** `issue-chip`
  An issue as a small chip with a status ring, its id and title, cut to fit its row. While a row has no issue it is a Create issue action that shows when the row is hovered or focused.
- **Order Summary, Payment Form and Receipt Card** `order-summary`, `payment-form`, `receipt-card`
  Three checkout parts. Order Summary adds up the lines with a promo code checked by your callback, the discount and a tax line that is added, included or worked out later. Payment Form takes the card with brand detection (a neutral text glyph), Luhn, expiry and security code checks, a wallet slot, a processing state and a declined payment with Try again and Use another card that keeps what was typed. Receipt Card is the bill after paying: amount, receipt number, date, the card that paid, the lines, and download and email actions.
- **Pill Picker** `pill-picker`
  A property as a small pill that opens a searchable picker for status, priority, assignee, labels or a date. One choice or many, create from the search, quick date picks, and Escape that closes only the picker inside a dialog or a popover.
- **Pixel Wave** `pixel-wave`
  Changes a card from one state to the next through a wave of coloured dots that starts where the person pressed. Give it a view key: the old state stays live under the new one, breaks up into a dithered ring and the new state forms behind it, in 720ms on the motion tokens. Accent, success and spectrum tones or three colours of your own; reduced motion crossfades.
- **Related Links** `related-links`
  The links of one item to others, for a side rail: groups such as Blocked by and Related, each row a status, a key and a title on a thin guide line. Blockers stand out, done links fade, empty groups hide and long groups fold behind Show N more. Rows can be removed with focus kept in place, and a quiet Add link button opens your own form. With nothing linked it shows only that button, or nothing when read-only.
- **Release Path** `release-path`
  A year of releases on one fine line that draws itself as the page scrolls: a mile marker for each month, each release on its date, and the release the line has reached shown as what it shipped (a small diff, the UI piece itself or a before and after number) at reading size. Every release on the line is a button that jumps to it; the counter shows its value. A vertical line with every artefact inline on phones and under reduced motion. Takes changelog-feed entries with an optional `artifact`. `road` lays a band under the line; `metricSize="lg"` sets the counter at figure scale. Free.
- **Reply Wall** `reply-wall`
  Real posts and replies people wrote about you, as a wall for a marketing site: columns of Social Post cards that drift up at their own slow pace behind faded edges, split by length so the columns end even. One column on a phone, two from 640px. It pauses on hover, on focus, offscreen and with its Pause button, and shows every card still under reduced motion.
- **Role Picker** `role-picker`
  Pick one role: built-in roles first and custom ones after, each with its strongest permissions and member count on a second line, a role you cannot give kept in the list with the reason, an optional No project role entry, and search from seven roles. The permission model it shares with the role blocks (`applyToggle`, `diffPermissions` and the types) comes with it. Free.
- **Scroll Stage** `scroll-stage`
  A hook for scroll-driven motion without a scroll library: useScrollStage maps the scroll through a section to a progress from 0 to 1 for your render function, with one shared frame loop that reads before it writes, offscreen stages skipped, beats eased on the motion tokens, a scroll container or an outside scroll source, and the final state at once under reduced motion. scrollStageTo moves the scroll to a progress, for a scrub handle or a marker. Free.
- **Social Post** `social-post`
  One post or reply from X, Threads or another network as a card: avatar or initials, name, verified mark, handle, the text word for word with its links, mentions, tags and line breaks, optional pictures, the date and a source mark. The whole card opens the original in a new tab while the links inside stay their own targets. Long text clamps behind Show more, and a compact size fits walls and narrow columns.
- **Spring curves and layout glides in the motion lib** `motion`
  Two springs ship as CSS curves, `--kn-ease-glide` with `--kn-dur-glide` and `--kn-ease-pop` with `--kn-dur-pop`, the same numbers as the JS springs, so a transition can settle like a spring and still turn back mid-flight. `Fold` and arriving rows now open on the glide spring and close fast, `useFlip` glides children that reorder in one container, and `stagger` spreads items one cause sets off (40ms a step, 240ms at most). Reduced motion is instant.
- **Team Switcher** `team-switcher`
  Move between teams or workspaces: the current team with its mark, plan and member count, a menu with your role and a check on the current team, search past six teams, Cmd or Ctrl + 1 to 9, pending invites with Accept, and Create team. It folds to the mark alone for an icon rail. Free.
- **Uploader** `uploader`
  A drop area and a managed list in one card. The area counts the files held over it (Drop 3 files) as its three sheets fan out; each file gets a coloured type badge and a row with progress and the time left, then ends done, failed with its message and Retry, or rejected with the reason (Too large, max 25 MB). Uploads run through your onUpload a few at a time and are aborted when a row is removed. The list can be controlled, and autoplay plays a sample drop for docs and landing pages.

### Changed

- **Agent Graph keeps its edges clear** `agent-graph`
  With a fixed height, `fitPad` keeps the outer nodes and their status badges clear of the frame's edges, so a short frame no longer cuts the top row. Free.
- **Agent Graph on a plain canvas** `agent-graph`
  `canvas="plain"` drops the dot grid behind the nodes, for a graph that sits inside a page's own surface. Free.
- **AI Answer drops citations with no source** `ai-answer`
  A citation number with no source behind it is no longer shown, so a model that cites [5] with four sources never leaves a dead chip. Source links take `onSourceClick` for click tracking and `sourceTarget` to open links into your own app in the same tab. Free.
- **AI Answer sources take a badge** `ai-answer`
  An answer source takes `badge`, a small mark after its title on the source pill and in the citation preview, for a tier star or a status dot. Sources without it look as before. Free.
- **Approval Prompt reads its own clock** `approval-prompt`
  Approval Prompt takes `now`, the time its "ago" labels read against. Leave it out and it ticks with the wall clock as before; a replay or a screenshot passes its own, so a past run says "2m ago" instead of hours. Free.
- **Approvals with a reason in sentences** `approval-prompt`, `agent-plan`
  `detailAs="text"` on Approval Prompt, and `detailAs: "text"` on an Agent Plan gate, show the detail as a paragraph instead of a code block, for a request whose preview is a reason (why a refund, why a rebooking) rather than a command. Free.
- **Avatar photos can load lazily** `avatar`
  `loading="lazy"` on Avatar loads the photo only when it comes near the screen, so a long list or a section far down the page does not fetch every face up front.
- **Carousel autoplay** `carousel`
  Carousel can play on its own with `autoplay` (ms per slide) and adds a pause button when it does. It holds while hovered, while focus is inside it and in a hidden tab, and never plays with reduced motion. `controls="center"` puts the dots, in a pill, and the pause button in one group in the middle.
- **Chart donut legend with values** `chart`
  Donut and pie take `legend="values"`: a list beside the chart (below it under 360px) with each slice's value and share, that hides or shows the slice on click and highlights it on hover. Free.
- **Chat Composer** `chat-composer`
  emoji adds a button before the mic that opens the emoji picker above the box and puts the emoji at the caret. Off by default.
- **Combobox popup class** `combobox`
  `popupClassName` puts classes on the list panel, for example `min-w-[300px]` when the field is narrower than its options. Free.
- **Comment** `comment`
  The add reaction row ends with More reactions, which opens the full emoji picker in the same panel. The quick set and onReact stay as they were.
- **Data Table footer totals** `data-table`
  A footer row of totals over the filtered rows. `footer="calculate"` gives each column a Calculate menu (sum, average, minimum, maximum, count, unique; numbers only get the number ones), `footer="static"` shows the aggregate each column names with `aggregate`, formatted by `formatAggregate`. Control the picks with `aggregates` and `onAggregatesChange`. The helpers `aggregate` and `aggregatesFor` are exported. Free.
- **Dialog takes header actions** `dialog`
  Dialog has an `actions` slot: small buttons in the header before Close, such as a Hide that keeps a running answer going while the dialog is out of the way. Dialogs without it look exactly as before. Free.
- **File Drop** `file-drop`
  FileDrop's label and icon can follow the drag (how many files are held over it), its own message line can be turned off, and dragPreview paints the drag-over look for demos. FileItem gains a rejected status with its reason and no progress, a time left on the meta line, a leading slot for your own tile, and announce to leave the live region to a parent list. Nothing changes without the new props.
- **Hand notes keep a hand font's joins** `marked-heading`
  HandNote turns on contextual alternates and ligatures, so a handwriting face set through `--kn-hand-font` joins its letters as drawn (Chrome leaves them off unless asked). The system faces look the same as before. Free.
- **Marquee speed in px per second** `marquee`
  `speed` also takes a number of pixels per second, for a slower drift than the named speeds, such as 18 for a wall of cards.
- **Order lines with a photo, a SKU and a link** `order-summary`, `receipt-card`
  An order line takes an optional `image` (a 40px square before the name), `sku` (after the detail) and `href` (the name becomes a link), for an admin that shows what was bought. Free.
- **Popovers, menus, folds and stacks move on a spring** `popover`, `menu`, `accordion`, `toast`, `sortable`, `ai-answer`
  A popover or menu opened with the pointer now grows out of its trigger from 96% on the glide spring, and leaves faster than it came; opened from the keyboard it still only fades. Accordion sections open on the spring and close fast, toasts stack and spread on it (a hover that leaves mid-spread turns back without a jump), sortable neighbours make room on it, and the source cards of AI Answer arrive one after another in the order they are cited. Reduced motion is instant.
- **Record Timeline for orders and customers** `record-timeline`
  Four more event kinds, `order`, `payment`, `refund` and `shipment`, each with its own glyph, tint and filter label, so the timeline can be the history of an order or of a shop customer. Free.
- **Sidebar switcher is the Team Switcher** `sidebar`
  `SidebarSwitcher` is now built on Team Switcher and works as before; its menu rows take the team switcher's look, with a second line and a check on the current one. It also takes plan, role and member count on each workspace, `invites` with `onAcceptInvite`, and search and Cmd or Ctrl + 1 to 9 when you pass `searchThreshold` and `shortcuts`. Free.
- **Switch works in forms** `switch`
  Switch takes `name`, `value`, `required` and `form`, submits like a checkbox while on, and goes back to `defaultChecked` on a form reset. Space toggles it and Enter no longer does, as with a native checkbox. Free.

### Fixed

- **Chart areas with a space in the series key** `chart`
  An area series whose key had a space or a symbol ("Web store") lost its gradient and filled solid black. The key is now made safe for the element id, so any key works. Free.
- **Dialog** `dialog`
  A popover, menu or picker opened inside a dialog shows whole instead of being cut off at the dialog's edge. Only the dialog body scrolls now.
- **Dither Wave sits behind the content** `dither-wave`
  Dither Wave keeps its solid part off your text (`clear`, on by default), takes `clearTop` for a clean strip under a header that overlaps it, `peak` to stop short of solid, and `grain` for a scattered, ragged edge. The Site Header wave variant no longer hangs a band of its own and turns opaque once scrolled, so dots never show behind the logo or links; put the wave in your hero's background. The Site Footer wave is now a coloured footer whose top edge is the wave: a grainy band of dots rises from the footer's colour into the page, and all content sits on the solid colour below in white, with inverted buttons, in light and dark.
- **Emoji picker search points at its grid only once it exists** `emoji-picker`
  While the emoji were still loading, or a search had no match, the search field named a grid that was not on the page. It now sets `aria-controls` only while the grid is there.
- **knowns-ui add keeps file headers and your version pins** `docs-install`
  `npx knowns-ui@latest add` puts back the comments at the top of each file it installs (the `@registry` tag and the file's notes), which the shadcn CLI drops when it writes files. It also keeps a dependency version your package.json already had when it satisfies what the item needs: shadcn would rewrite an exact `dompurify` 3.5.0 to `^3.4.17`. A version outside the item's range is still updated, the kept pins are listed, and the lockfile is synced once with your package manager. Needs the next knowns-ui release.
- **Popover** `popover`
  A popover opened from inside another one (a picker in a popover form) no longer closes the outer one on a click inside it, and Escape closes only the inner one.
- **Site Header links never draw over the brand or search** `site-header`
  With more links than the bar holds, they used to spill both ways, under the brand and under the search field. Now the links take only the room between the brand and the actions: the search field shrinks to its icon first, then the last links fold under a More menu (`moreLabel`), and with no room for even one link the bar keeps only the menu button. Measured on every resize. The current page keeps its underline, on More when it sits inside, and the drawer below 768px still lists everything. Hash routes (`#/pricing`) now mark only their own entry active; before, every entry matched and the first one took the underline. Free.
- **Theme toggle moon and user menu avatar line up with the header** `theme-toggle`, `user-menu`
  The dark-mode moon now fills about the same box as a brand mark beside it, instead of reading half its size. The user menu avatar has a hairline ring, so a dark photo keeps its edge on a dark header, and its badge (a plan star) sits at the top right inside the trigger box, so the header row keeps one bottom line.
- **Thinking State headline no longer cut short** `thinking-state`
  A running headline such as "Looking through the kit…" was cut after a few words, because its width was a share of a button sized by its own text. The headline now keeps its width and the step summary after it gives way first. Free.
- **Tooltip describes its trigger as focus lands** `tooltip`
  Keyboard focus opens the hint in the same event, so a screen reader reads it with the control. A press from the keyboard closes it like a click does, a trigger that opens its own popup no longer brings the hint back when the popup closes, and the hint renders as spans, so it stays valid inside a heading or a paragraph. Free.

### Pro

- AI workspace templates (Pro): https://ui.knowns.dev/changelog#0.10.0-ai-workspace-templates
- Casebook Analyst Landing (Pro): https://ui.knowns.dev/changelog#0.10.0-template-casebook-landing
- Checkout (Pro): https://ui.knowns.dev/changelog#0.10.0-checkout
- Commerce App template (Pro): https://ui.knowns.dev/changelog#0.10.0-template-commerce-app
- Diagram Viewer (Pro): https://ui.knowns.dev/changelog#0.10.0-diagram-viewer
- Hush Phone App Landing (Pro): https://ui.knowns.dev/changelog#0.10.0-template-pocket-landing
- Issue Composer (Pro): https://ui.knowns.dev/changelog#0.10.0-issue-composer
- Milepost API Landing (Pro): https://ui.knowns.dev/changelog#0.10.0-template-milepost-landing
- Ninefive Agent Office Landing (Pro): https://ui.knowns.dev/changelog#0.10.0-template-ninefive-landing
- Office Walkthrough (Pro): https://ui.knowns.dev/changelog#0.10.0-office-walkthrough
- Permission Matrix and Member Roles Table (Pro): https://ui.knowns.dev/changelog#0.10.0-permission-matrix
- Response Stats (Pro): https://ui.knowns.dev/changelog#0.10.0-response-stats
- Rich Editor extension points (Pro): https://ui.knowns.dev/changelog#0.10.0-rich-editor-points
- Rich Editor opens links and takes app actions (Pro): https://ui.knowns.dev/changelog#0.10.0-rich-editor-links
- Run Replay Stage (Pro): https://ui.knowns.dev/changelog#0.10.0-run-replay-stage
- Agent Launcher takes an edge layer (Pro): https://ui.knowns.dev/changelog#0.10.0-agent-launcher-edge
- Agent Launcher text can be controlled (Pro): https://ui.knowns.dev/changelog#0.10.0-agent-launcher-value
- Agent Office bubbles for chosen agents (Pro): https://ui.knowns.dev/changelog#0.10.0-agent-office-bubble-ids
- Dither Line Chart draws a dither field under a smooth line (Pro): https://ui.knowns.dev/changelog#0.10.0-dither-line-field
- Grounded Answer streams in smoothly (Pro): https://ui.knowns.dev/changelog#0.10.0-grounded-answer-stream
- Kanban Board takes a fixed column width (Pro): https://ui.knowns.dev/changelog#0.10.0-kanban-board-column-width
- Kanban cards and citation sources glide (Pro): https://ui.knowns.dev/changelog#0.10.0-motion-springs-pro
- Phone on a charging stand (Pro): https://ui.knowns.dev/changelog#0.10.0-device-frame-stand
- Pro daily limit counts different items (Pro): https://ui.knowns.dev/changelog#0.10.0-pro-daily-item-cap
- Rich Editor (Pro): https://ui.knowns.dev/changelog#0.10.0-rich-editor-emoji
- Stat Strip and KPI Card in Live Metrics (Pro): https://ui.knowns.dev/changelog#0.10.0-live-metrics-stat-strip
- Voice Dots can cycle colours (Pro): https://ui.knowns.dev/changelog#0.10.0-voice-dots-cycle
- Editorial Desk calendar opens on its own clock (Pro): https://ui.knowns.dev/changelog#0.10.0-editorial-desk-calendar-now
- Media Library (Pro): https://ui.knowns.dev/changelog#0.10.0-media-picker-padding
- Permission Matrix group rows are named as they read (Pro): https://ui.knowns.dev/changelog#0.10.0-permission-matrix-group-names
- Rich Editor compiles with noImplicitOverride (Pro): https://ui.knowns.dev/changelog#0.10.0-rich-editor-override

## 0.9.7 (2026-11-29) - Backgrounds that move with you

Five new Free backgrounds: Contours, Dot Ripple, Halftone Drift, an ASCII Field that gathers toward the pointer, and a Dither Wave that Site Header and Site Footer can now wear as a variant.

### Added

- **ASCII Field** `ascii-field`
  A field of monospace characters that gather toward the pointer, turn to denser glyphs and brighten, then drift back. Without a pointer (touch, keyboard) an idle focus wanders the field. Your own glyph ramp, the theme's mono font, a baked glyph atlas so a frame stays cheap. Free.
- **Contours** `contours`
  Topographic height lines over a slow terrain that rises and sinks in place, every fifth line a little stronger like an index contour. Set the spacing, line weight and hill size; it follows the theme's foreground colour. Canvas, 30 frames a second at most, still under reduced motion. Free.
- **Dither Wave** `dither-wave`
  A new free background: a band of ordered-dither cells whose edge is a slow, drifting wave, fading from solid colour to sparse dots. It rises from the bottom or hangs from the top, and a pointer passing over it leaves a small ripple. It draws only on screen and holds one still frame under reduced motion.
- **Dot Ripple** `dot-ripple`
  A dot grid stirred by two slow ripples that cross and interfere, each dot larger and brighter on a crest. A mouse or pen adds a third ripple that fades in and out. Sibling of Dot Spotlight. Canvas, still under reduced motion. Free.
- **Halftone Drift** `halftone-drift`
  A rotated halftone screen whose dots grow and shrink with a slow drift of light and shade, like a printed photo of passing clouds. Set the pitch, angle and contrast. Pairs with Dither Field. Free.

### Changed

- **Site Footer wave variant** `site-footer`
  `variant="wave"` adds a closing headline with up to two actions (`closing`), turns the column headings into mono captions and lets a Dither Wave band rise under the legal row.
- **Site Header wave variant** `site-header`
  `variant="wave"` hangs a Dither Wave band under the bar that fades out once the page scrolls, when the background and hairline come in. New `badge` prop for a small chip after the brand, and `underline="slide"`: one bar that slides between the top links on hover and focus. The CTA link now presses to 0.97.

## 0.9.6 (2026-11-29) - Agents you can watch, comments that talk back

Agent Office puts your agents on an isometric floor, and comments gain agents, anchors, suggestions and summaries on a new Rich Editor. Also new: Agent CLI with eight terminal looks, Agent Build, Voice Dots and Voice Bar, two Pro dashboards, and a Next 16 lint pass across every item.

### Added

- **Agent CLI** `agent-cli`
  Agent CLI replays a coding agent's terminal session from a script of run events. The prompt types into the input, thinking shows its time, tool calls stream their output and fold it, edits reveal as inline diffs, a todo checklist ticks off, and a permission prompt waits for 1, 2 or 3 from the keyboard: allow once, allow that tool for the session, or deny. A status line, an input with a slash-command menu and play, pause, seek and speed controls sit under it. Every frame comes from the replay time alone, so a capture is the same twice, and the session can mirror into an AgentRun for the views beside it. It is made for people who build plugins and tools for coding CLIs: pass a plain list of entries for a still screen with no replay controls, give tools any name and your own result view, add slash commands with descriptions and your own status segments. Eight looks, neutral, claude-like, codex-like, grok-like, opencode-like, antigravity-like, hermes-like and pi-like, in light and dark, each with its own layout, glyphs, words and colours and a header exported under its own name (PiHeader, AntigravityHeader and the rest), and the parts (CliFrame, CliPrompt, CliToolCall, CliPermission, CliDiff, CliTodos, CliStatus) to build a screen of your own in any of them. Each CLI is also its own install (agent-cli-claude, agent-cli-codex and the rest, on a shared agent-cli-core) with its parts under their own names, such as ClaudeToolCall, CodexExec, GrokThought and PiSlashMenu, and its session as a block (ClaudeSession and the rest). Parts a CLI draws its own way are components of their own, such as the slash menus, the codex-like shell colours and the grok-like top bar; the rest are the shared grammar with the look fixed. Every part and session has its own docs page, under Components, Agent CLI, one fold per CLI. Free.
- **Agent Cursors calm motion with steered pointers** `agent-cursors`
  A new `motion="calm"` mode, used by the docs demo: each pointer is a steered body that brakes into its target with no overshoot and keeps a little apart from the others. Agents that arrive together fly in as a loose flock and fan out. A pointer parks where its edit starts and stays put while it types, shown as an I-beam (a crosshair while resizing), and its tag sits off the block being edited, never over the words. An agent left with no target (done or idle) leaves off the nearest edge, one at a time. `avoidPointer` makes the pointers steer around your own pointer. Presence takes an optional `detail`, a short mono line naming what the agent touches. `CursorPointer` takes a `kind` (arrow, ibeam, crosshair), and the steering lives in `cursor-physics`, stepped on a clock you pass in so a video timeline can drive it. The default stays `"lively"`. Free.
- **Agent Plan steps that wait for you** `agent-plan`
  A step with `gate` reads Approval until it is reached. While it is waiting it says Needs you and opens Approve and Decline under the row, through `onStepApprove` and `onStepDecline`. A declined step is struck through. A step can show a tool icon before its title. A step's sub-steps open and close from its row, only the running one is open on its own, and a list over 6 folds to 5 around the current one with "+N earlier" and "+N more". Titles stay on one line, and `labels` changes every word. Approval Prompt takes `labels` too. Free.
- **Caps group labels in the sidebar** `sidebar`, `app-shell`
  Sidebar group gains `labelStyle="caps"`: a small uppercase label with wide tracking, for a sidebar of grouped sections such as Accounts and Goals. App Shell groups take the same `labelStyle`.
- **Comment** `comment`
  Comments for any page: a comment with mentions, links and an edited mark, a hover bar to react, reply or do more, and a thread that folds older replies into one row naming who wrote them, puts a "N new" divider before what you have not read, and resolves to one line with Reopen. The composer mentions people and agents with @ (arrows and Enter to pick), sends on Cmd+Enter and edits in place. Empty and loading states included. Free.
- **Countdown** `countdown`
  A countdown to a moment, in days, hours, minutes and seconds. Only the digit that changes moves: the old one leaves downward and the new one comes in from above, or it flips like a split-flap board. A carry runs from the right, nothing plays on first render, reduced motion swaps the digits at once, and a screen reader reads the time left to the minute without being interrupted. Free.
- **Marked Heading** `marked-heading`
  A display heading with the marks an editor would make on it: a selection box with four handles and a pale accent fill, a hand-drawn marker stroke, accent ink, a scribbled underline and a circle, written inline as `[words]{select}` or as `Mark` nodes in your own heading. `HandNote` adds a short handwritten-style note with a curved arrow at any corner. The marks draw once when the heading scrolls into view, under reduced motion they show their final state, and the heading reads as its plain words to screen readers. Free.
- **Save State** `save-state`
  Autosave status for the header of an editor. It shows whether the edits are saving, saved and how long ago, failed with a Retry, waiting offline with how many edits are queued, or changed by someone else with Review, Keep mine and Keep theirs. It is controlled and reads each change once in a polite live region; routine saves stay still, a save that recovers draws its check and a failure shakes once. Free.
- **Secret Field** `secret-field`
  Secret Field shows an API key or token the person already has without putting it on the screen: masked to its prefix and last 4 characters, revealed by press and hold or a toggle, copied without revealing, and masked again on its own after 10 seconds, a copy, a blur or a hidden tab. onReveal reports each reveal for an audit log, and an actions slot takes a Rotate button.

### Changed

- **Activity Feed rows can have their own badge icon** `activity-feed`
  An activity item takes an optional `icon` that replaces its type's badge icon for that row, so one "Status changes" type can show the status each row moved to. The type tabs and counts still go by `type`, and rows without an icon look exactly as before. Free.
- **Agent Cursors removed agents fly out in calm mode** `agent-cursors`
  In `motion="calm"`, an agent removed from `actors` (or `run`) keeps its pointer, in its own colour, until it has flown off the nearest edge like an agent that finished, instead of vanishing. Lively mode is unchanged. Free.
- **Agent Cursors tags show each agent's mark** `agent-cursors`
  Each cursor's name tag now shows the agent's mark before its name: its `icon`, or the logo picked from its `model`, so you can tell agents apart at a glance. `CursorTag` takes an optional `icon` for your own cursors. Free.
- **Agent Graph who-touched-what mode and node subtitles** `agent-graph`
  `mode="bipartite"` draws people and agents linked only to the issues, docs and decisions they touched (`objects`), never to each other, with their own colours and glyphs kept. The tree layout puts them in two bands, horizontal in two columns, radial with the objects on an inner ring, and no link runs through an actor. `renderSubtitle(actor, spans)` and `Actor.subtitle` set the line under a node's name, such as "3 events". Graphs that use neither look exactly as before. Pro.
- **API keys settings** `settings-api-keys`
  Key rows now use the Secret Field mask: the prefix, a fixed run of dots and the last 4, read the same way by screen readers. A new optional revealKey gives each row hold to reveal and Copy for providers that can show a key again, and onKeyRevealed hears every reveal and copy for an audit log. Without it, a key is still shown only once.
- **API keys settings** `settings-api-keys`
  The one-time view of a new or rotated key now uses Secret Field: the key stays masked until revealed, Copy works without showing it, and the mask comes back on its own.
- **Callouts, notes and quotes without side stripes** `content-core`, `blog-post`, `changelog-feed`, `agent-cursors`, `context-memory`
  Content callouts (Note, Tip, Warning) and changelog notes drop the coloured stripe down their left edge: the whole box carries a soft tone tint, with a tone icon by the title (circle-i, bulb, triangle) so the tone holds up without colour. Article quotes drop their left rule for muted ink and a hanging opening quote mark, exported as `HangingQuote` from content-core. Agent Cursors comment cards lose their agent-colour edge, since the avatar already carries the colour, and Context memory marks the next run with a dot. Free.
- **Category Budget moves with the money** `category-budget`
  When a new expense lands, the spent amounts roll to their new value, each bar fills to its new share, and a category that goes over budget turns red as it fills instead of switching at once. Nothing moves on first render, and reduced motion shows the new values at once. Free.
- **Chat Composer edge layer, toolbar fill, actions and auto send** `chat-composer`
  Four new props: `edge` puts a layer along the card's bottom edge behind the toolbar without adding height (the toolbar buttons get a solid fill so it never shows through), `fill` puts something in the free space of the toolbar between the left and right buttons, `actions` adds toolbar buttons before send, and `send="auto"` shows the send button only once there is something to send and dictation is off. `dictation` also takes `status`, which replaces the placeholder, and `keep`, which leaves the transcript shown when not listening. Nothing changes for composers that do not use them. Free.
- **Comment** `comment`
  Comment takes your own bodies and your own rules. renderBody draws a body your way (Markdown, chips, images, code) while the comment keeps its accessible name from the text, or from commentLabel. canEdit and canDelete decide who sees Edit and Delete, so an admin can delete any comment. onEdit and onDelete may return a promise: Save stays busy and a deleted comment shows pending until it resolves, and a rejection shows the error and keeps the draft or the comment. confirmDelete asks inline first, or onConfirmDelete runs your own step. A thread with no comments now says so in one line and keeps the reply box, renderComposer swaps in your own reply box, and an edit keeps a mention's id and stored label when the person was renamed. Apart from the empty thread, nothing changes when none of these are set. Free.
- **Docs Sidebar folds inside a category** `sidebar-docs`
  A category can now hold folds of pages under its own pages: `groups` on a DocsCategory, each with a label, a count and its pages, such as one fold per product in a long category. Folds start closed; the one with the current page opens on its own, and each has a chevron button with aria-expanded, the same as a category. Filters and counts include the pages in folds, and the drawer on small screens shows the same tree. Free.
- **Docs sidebar has a flat layout** `sidebar-docs`
  `layout="flat"` shows one section at a time behind a row of section tabs. Each category becomes a small caps heading with its count, its pages a flat list, and a group a row whose pages hang off it on a tree line. A new `top` slot sits above everything, e.g. your site's links in a phone menu. The filter chips now use Segmented control. The default folds layout is unchanged. Free.
- **Heading Mark draws bare marks** `heading-mark`
  Marks now draw bare by default: a logo or an emoji keeps its own shape, with no tile or ring behind it. In a stack or a hand, overlapping marks get a thin halo in the page colour that follows each mark's outline instead of a square ring. The new `tile` prop ("soft", "glass" or "outline") puts a plate back for monochrome glyphs, and only then are images clipped to a rounded square. Free.
- **License key settings** `settings-license-key`
  Every key now sits in a Secret Field: the eye reveals it for 10 seconds, Copy works without showing it, and the mask comes back on copy, when focus leaves or the tab is hidden. Copy and Regenerate are icons in the field row, so the block is shorter; Regenerate shows on active keys only and still asks first. A key fetched through onReveal is loaded per reveal and forgotten when masked. Revoked and expired keys show the mask only, with no reveal or copy. New onKeyRevealed reports each reveal or copy for an audit log.
- **Secret Field** `secret-field`
  MaskedSecret draws the mask on its own, for lists that show a key but never reveal it. Secret Field can now fetch its secret on demand: pass parts and load instead of value, and the key is loaded on reveal or copy and forgotten when it is masked again. Given with value, parts sets what the mask shows, and a controlled hide forgets a loaded secret.
- **Uptime Bar fades a day to its new colour** `uptime-bar`
  When a day changes status, or the window moves on by a day, its bar fades to the new colour in 120ms instead of snapping. Nothing plays on the first render, and under reduced motion the colour changes at once. Free.

### Fixed

- **Clean under Next 16 lint** `menu`, `tooltip`, `skeleton`, `avatar`, `alert`, `comment`, `segmented-control`, `tabs`, `hover-card`
  The shared motion helpers, the floating layer, Menu, Tooltip, SkeletonGate, Comment, SegmentedControl and Tabs pass the stock `eslint-config-next` of Next 16 (core-web-vitals and typescript, with the React Compiler rules): values a render needs are state adjusted during render instead of refs, and the latest callbacks are written after commit. Nothing moves or behaves differently. A border without a colour now says `border-border`, so it keeps the theme hairline in an app without the shadcn base layer. HoverCard takes `inline` for a term inside running text, so a trigger of several words wraps with the line. Free.
- **Every Free item clean under Next 16 lint** `agent-cursors`, `agent-fleet`, `agent-graph`, `agent-handoff`, `agent-lanes`, `agent-loader`, `agent-monitor`, `agent-plan`, `ai-answer`, `animated-number`, `approval-prompt`, `app-shell`, `activity-feed`, `notification-center`, `cube-field`, `dither-field`, `dot-spotlight`, `flickering-grid`, `gradient-floor`, `grid-pattern`, `catalog-grid`, `conversation-list`, `cookie-consent`, `blog-post`, `deal-pipeline`, `docs-install`, `docs-preview`, `class-roster`, `error-pages`, `contact-section`, `hero`, `onboarding-checklist`, `booking-card`, `settings-api-keys`, `settings-billing`, `settings-license-key`, `settings-notifications`, `settings-profile`, `settings-security`, `setup-wizard`, `sidebar-docs`, `sidebar`, `announcement-bar`, `announcement-pill`, `site-header`, `template-waitlist-landing`, `call-overlay`, `carousel`, `chart`, `chat-composer`, `citation-fly`, `combobox`, `command-menu`, `context-menu`, `context-window`, `data-table`, `date-picker`, `date-range-picker`, `filter-chips`, `heading-mark`, `heatmap`, `context-memory`, `model-orbit`, `input`, `json-inspector`, `live-activity`, `magnet-chips`, `now-playing`, `otp-input`, `parallax-card`, `password-strength`, `popover`, `resizable`, `sheet`, `shine-border`, `slider`, `sortable`, `decode-text`, `number-ticker`, `token-stream`, `theme-toggle`, `thinking-state`, `time-slots`, `tool-call-card`, `trace-waterfall`, `uptime-bar`, `user-menu`
  Every Free item now passes the stock `eslint-config-next` of Next 16 (core-web-vitals and typescript, with the React Compiler rules) in a fresh app. Render stays pure: values a render shows are state, latest callbacks are written after commit, and clocks read the time in effects. Where a pattern is correct and the rule misreads it (a read after mount, a DOM measure, a plain `img`), the line carries a targeted disable with its reason. Motion and behaviour stay the same. Free.
- **Footer Minimal keeps its text inside a toned section** `footer-minimal`
  Placed inside a section that sets its own text colour (a dark band on a light page), the footer painted its own background but inherited the section's text colour, so in light mode only the logo showed. It now sets its text colour along with its background, and reads the same anywhere. Free.
- **Hold Button label stays readable while held** `hold-button`
  In the light tone the plain label painted over the fill while the button was held, so two labels showed on top of each other. The fill and its inverted label now sit above the plain one, and the label reads cleanly at every point of the hold, in light and dark. Free.
- **Lint clean on every Next 16 release** `agent-cursors`, `agent-fleet`, `agent-graph`, `agent-handoff`, `agent-lanes`, `agent-monitor`, `animated-number`, `approval-prompt`, `notification-center`, `cookie-consent`, `docs-preview`, `bento-section`, `feature-trio`, `setup-wizard`, `sidebar`, `announcement-bar`, `announcement-pill`, `carousel`, `chart`, `citation-fly`, `combobox`, `command-menu`, `data-table`, `context-memory`, `json-inspector`, `menu`, `now-playing`, `otp-input`, `popover`, `resizable`, `segmented-control`, `decode-text`, `thinking-state`, `timeline-scrubber`, `tooltip`, `trace-waterfall`, `user-menu`
  Free items now pass `eslint-config-next` on every Next 16 lint stack an app can have, from 16.0.0 with the first React Compiler plugin (7.0.0) to the latest, not only the newest one. The rules report different lines from one plugin release to the next, so a disable one version needed was an error on another. Those lines now use forms every version accepts: values read after mount come from `useSyncExternalStore`, a prop change adjusts state during render, and the SegmentedControl thumb, the Menu highlight and the TooltipGroup glide write their box straight to the element instead of through state. Motion and behaviour stay the same. Free.
- **Pagination no longer jumps on a phone** `pagination`
  On a phone the row first rendered the Previous and Next labels and the sibling pages, then dropped them once the page loaded, so it jumped. CSS now picks the phone row from the first paint, with the same page numbers as before. Page numbers and Previous and Next no longer shrink when pressed. Free.
- **Side tooltips no longer stretch to the screen edge** `tooltip`
  A tooltip placed left or right took all the room up to the edge of the screen, so a long hint ran as one line far past its trigger. It now keeps its 16rem width and wraps, and still flips and stays on screen when space runs out. Free.
- **Sidebar nested rows line up with their parent** `sidebar`
  A nested page in the sidebar tree kept an empty icon slot, so its name sat about 26px to the right of its parent's name. Nested rows now drop that slot and line up with the parent's label. Top-level rows without an icon keep it, so they still line up with the rows that have one. Free.
- **Small rings keep the overall figure inside the hole** `chart`, `goal-rings`
  Rings drawn at about 160px or less had a hole too small for the overall figure and its caption, so the text touched the inner ring. A small hole now shows the figure one size down and keeps the caption for screen readers only. Free.
- **Thinking state keeps long tool names inside a narrow card** `thinking-state`
  In the step list a title wraps onto a second line, and a name or detail with no spaces (a tool id, a path, a query) breaks inside the card. In the folded header a long tool name ends in an ellipsis. Before, a long name ran under the status mark, the detail was cut off at the card edge and the header cut the name mid-letter. A title longer than two lines is cut with an ellipsis. Free.

### Pro

- Activity Graph (Pro): https://ui.knowns.dev/changelog#0.9.6-activity-graph
- Agent Build (Pro): https://ui.knowns.dev/changelog#0.9.6-agent-build
- Agent Comment Thread (Pro): https://ui.knowns.dev/changelog#0.9.6-agent-comment-thread
- Agent Office (Pro): https://ui.knowns.dev/changelog#0.9.6-agent-office
- Anchored Comments (Pro): https://ui.knowns.dev/changelog#0.9.6-anchored-comments
- Canvas Comments (Pro): https://ui.knowns.dev/changelog#0.9.6-canvas-comments
- Feedback Morph (Pro): https://ui.knowns.dev/changelog#0.9.6-feedback-morph
- Finance Overview template (Pro): https://ui.knowns.dev/changelog#0.9.6-template-finance-overview
- Growth Activation template (Pro): https://ui.knowns.dev/changelog#0.9.6-template-growth-activation
- Prose Diff reports the suggestion you are on (Pro): https://ui.knowns.dev/changelog#0.9.6-prose-diff-active
- Resolve with Summary (Pro): https://ui.knowns.dev/changelog#0.9.6-resolve-summary
- Rich Editor (Pro): https://ui.knowns.dev/changelog#0.9.6-rich-editor
- Suggestion Comment (Pro): https://ui.knowns.dev/changelog#0.9.6-suggestion-comment
- Voice Bar (Pro): https://ui.knowns.dev/changelog#0.9.6-voice-bar
- Voice Dots (Pro): https://ui.knowns.dev/changelog#0.9.6-voice-dots
- Agent Comment Thread (Pro): https://ui.knowns.dev/changelog#0.9.6-agent-comment-thread-hooks
- Agent Tree shows context, plays handoffs and lets you steer each agent (Pro): https://ui.knowns.dev/changelog#0.9.6-agent-tree-steering
- Decision Stack decisions can offer two to four options (Pro): https://ui.knowns.dev/changelog#0.9.6-decision-stack-options
- Decision Stack people, busy cards and linked titles (Pro): https://ui.knowns.dev/changelog#0.9.6-decision-stack-people-pending
- Kanban Board cards take label icons and a leading icon (Pro): https://ui.knowns.dev/changelog#0.9.6-kanban-card-icons
- Kanban Board columns take an icon (Pro): https://ui.knowns.dev/changelog#0.9.6-kanban-column-icon
- Post Editor writes in Rich Editor (Pro): https://ui.knowns.dev/changelog#0.9.6-post-editor-rich
- Pricing plans can show a seat meter (Pro): https://ui.knowns.dev/changelog#0.9.6-pricing-plans-meter
- Quotes and notes without side stripes (Pro): https://ui.knowns.dev/changelog#0.9.6-no-side-stripes-pro
- Revision History takes your own diff and body (Pro): https://ui.knowns.dev/changelog#0.9.6-revision-history-hooks
- Task Detail subtasks reorder by drag and by keyboard (Pro): https://ui.knowns.dev/changelog#0.9.6-task-detail-subtask-reorder
- Agent Build (Pro): https://ui.knowns.dev/changelog#0.9.6-agent-build-handoff
- Agent reply status stays on one line (Pro): https://ui.knowns.dev/changelog#0.9.6-agent-reply-status
- Anchored Comments connector joins highlight and card (Pro): https://ui.knowns.dev/changelog#0.9.6-anchored-comments-connector
- Anchored Comments connector starts on the underline (Pro): https://ui.knowns.dev/changelog#0.9.6-anchored-comments-underline
- Every Pro item clean under Next 16 lint (Pro): https://ui.knowns.dev/changelog#0.9.6-next16-lint-pro
- Pro borders and quiz player under Next 16 lint (Pro): https://ui.knowns.dev/changelog#0.9.6-next16-lint-quiz
- Pro lint clean on every Next 16 release (Pro): https://ui.knowns.dev/changelog#0.9.6-next16-lint-versions-pro

## 0.9.5 (2026-11-25) - Motion that explains, flows that work

Flows pair each screen with its logic and tests, starting with CRM contact import. A new spring and odometer drive a motion pass across counts, toasts, tabs, sliders and swipes, plus eight motion-led agent parts such as slide to run, cost meter and photo finish.

### Added

- **Action Button** `action-button`
  One button that morphs through a run: Run, then working with a spinner, then a done check, then back. The width eases to each label, the icon crossfades and the check pops; it stays the same element throughout, focusable while it works, and a failure goes straight back. Run it with `onAction`, or control it with `state`. Free.
- **Agent Loader** `agent-loader`
  A small inline loader with one glyph for each phase of an agent run (thinking, searching, reading, writing, running a tool, waiting for you, done, failed), an optional label and an elapsed time.
- **Agent Loader, xl mark with a morph** `agent-loader`
  `size="xl"` draws a 112px mark with the label and time stacked under it, and a phase change twists the old glyph out and the new one in (280ms) so the mark reads as one thing changing shape. `layout` and `morph` are props of their own and work at every size.
- **Agents can keep a colour of your choice** `agent-graph`, `trace-waterfall`, `agent-lanes`, `tool-call-card`, `approval-prompt`
  `Actor` takes `color`, a hex colour such as your brand colour. The agent's bars, links and marks use it instead of the next colour in the palette, and the other agents keep the colours they had. Leave it out and nothing changes. Free.
- **API keys settings rotate secrets and show a loading state** `settings-api-keys`
  API keys settings take an optional `onRotate`: each key's menu gets Rotate secret, which confirms under the row and then shows the new secret once, like a new key. A `loading` prop shows skeleton rows. Every callback now gets an AbortSignal as its last argument, so closing a panel or leaving the page cancels the request; handlers without it keep working.
- **Bento Section** `bento-section`
  A heading and a wall of tiles of mixed sizes, each holding any component. A tile takes 1 to 4 columns and 1 to 3 rows, the grid answers to the width of its own box (one, two or four columns), and the tiles rise in once on scroll or show at once under reduced motion. Feature Trio now shares its scroll reveal with it. A tile takes an optional one-line `hint` that says how to use it.
- **Catalog card hint** `catalog-grid`
  A card takes an optional one-line `hint` under its description that says how to use the real component, such as "Pick a slot, then confirm". Plain text, shown only on cards that give one.
- **Catalog cards wait as skeletons, not sketches** `catalog-grid`
  A card can carry a `placeholder`, shown instead of its thumbnail while it waits to go live or its preview loads, and `CatalogPlaceholder` draws one in three shapes: a centred sample, a block panel or a page. The live preview fades in over it in 120ms with no layout shift. Devices that never go live (reduced motion, Save-Data, touch on a non-interactive grid), `live={false}` and `liveOn="hover"` keep the thumbnail, so no card stays a skeleton for good. On first paint CSS already picks the poster the device will want. Free.
- **Catalog Grid template variant** `catalog-grid`
  `variant="template"` makes big cards for whole products: a bright shot of the page that scrolls through on hover (it stays at the top with reduced motion), a name, a one-line purpose, a Free or Pro badge and a screen count. Pass each item a `shot` with a light and a dark image.
- **Citation Fly** `citation-fly`
  An answer whose citations travel: a picked [n] flies on an arc to its source card, which lands with a small pop and a flash; Back or Escape flies it home and returns focus to the chip. Sources sit beside the answer or under it on a narrow screen. Free.
- **Deal Pipeline** `deal-pipeline`
  A sales pipeline in stage columns, each with its deal count, total and weighted value, and deal cards with amount, close date, owner and last touch. Deals move by drag or by keyboard (Space lifts, arrows move, Space drops, Escape cancels), every step is announced, and onMove can refuse a move. A card glides from its old slot to the new one, the cards around it make room, and the totals count to their new values; reduced motion snaps.
- **Dither Field gets calm shapes, a colour ramp and video** `dither-field`
  Three new lights: `aurora` (curtains hanging from the top), `waves` (diagonal swells) and `clouds` (even drifting cover). `color` now also takes a ramp `[low, mid, high]`: dim dots take the low colour and bright dots the high one, any token, CSS variable or colour, re-resolved when the theme changes. `src` plays a video too: muted, looping and inline, re-dithered per frame at up to 30 fps (`fps`), loaded once the field nears the viewport and paused offscreen, in hidden tabs and with reduced motion. On touch the glow follows a held finger and a swipe still scrolls. Existing props are unchanged. Free.
- **Expense blocks: transactions, category budget and subscriptions** `transactions-list`, `category-budget`, `subscriptions`
  Three Free blocks for spending, phone first. Transactions list groups charges by day with search, quick category chips, a filter sheet, bulk recategorise on a desktop and swipe actions on a phone. Category budget puts each category against its limit with a marker at today's pace and a sheet to set the limit, the alert and rollover. Subscriptions shows the next seven days of charges, flags plans that went up or go unused, and asks Keep or Cancel in a sheet. Free.
- **Faces before the hero's proof count** `hero`, `avatar`
  `HeroProof` takes `avatars`, a list of image URLs, and `Proof` shows them as a small overlapping stack before the number ("15+ teams building with Knowns UI Pro"). The stack is decoration: hidden from screen readers, unnamed, with no hover lift and no "+N", and it is a fixed 24px tall so the line never moves. `AvatarGroup` gets `decorative` for this. Without `avatars` the line is the same text as before. Free.
- **Flows, four free journeys** `flow-cancel-an-idle-subscription`, `flow-book-a-meeting`, `flow-approve-a-tool-call`, `flow-sign-up-and-set-up`
  A flow is a whole user journey built from the blocks, with every state and a phone layout, at /flows. `npx knowns-ui@latest add flow/<slug>` installs the blocks plus one wiring file. Free: cancel an idle subscription, book a meeting, approve a tool call, sign up and set up. The MCP server gains search_flows and get_flow.
- **Frame and Display Heading** `frame`, `display-heading`
  Two Free blocks for crafted landing pages. Frame is the page structure: a centred frame with hairline rules down both sides, hairline rows between sections, grid cells that share their lines without doubling them, ticks where the rules cross, and one full-bleed band that breaks the frame. Display Heading is the headline at 72 to 96px with tight tracking and one accent device (a marker, a coloured word or a coloured full stop), with an intro layout that puts the paragraph and buttons beside it.
- **Heading Mark** `heading-mark`
  Marks that stand in for words inside a heading: Works with, then your logos instead of the names. Each mark sits at the cap height of the heading's font in a soft tile, keeps its name for screen readers and in a tooltip, and a group stays on one line as a row, an overlapping stack or a hand of cards, with a real or or and before the last. A cycle rolls one slot through several marks. Hovering a mark lifts it to the front on a spring; nothing moves on first render. Free.
- **Hold Button** `hold-button`
  A button for an action you cannot take back, such as a refund, a revoke or a deploy: it only fires after a full press and hold. The fill sweeps with the clock, letting go early draws it back, and a finished hold runs `onComplete` and lands on a done state with a check. Mouse, touch, Space or Enter. API keys settings now uses it for hold to revoke. Free.
- **Live catalog cards you can use** `catalog-grid`
  Catalog Grid gets an `interactive` mode: a live card hands the pointer to its demo, so you can click, type or drag in it, and shows Pause and Open buttons over the corner of the thumbnail. A preview that takes `paused` (item flag `pausable`) freezes in place; a page demo goes back to its poster until Play. Demos also run on touch and narrow screens, with one column on phones where only the card in view runs, and never with reduced motion or Save-Data. A new `liveNotice` prop puts a line above the tabs, and a function form says whether demos run on this device. Components and Blocks on this site use it, with at most 6 running at once. Free.
- **Magnet Chips** `magnet-chips`
  Prompt suggestions that answer the pointer: chips lean toward it, a picked one flies into the input and types itself in while its neighbours are nudged away nearest first. Any key finishes the typing; Enter sends. Free.
- **Marquee** `marquee`
  Any row or column of content in an endless loop, sideways or top to bottom, at a steady speed with faded edges. It pauses on hover and focus, offscreen and in a hidden tab, has a visible Pause button and shows a still layout under reduced motion. Logo Marquee now runs on it.
- **Motion: spring, odometer and two new tiers** `motion`
  The motion lib gains an interruptible spring and an odometer.

  - **Spring.** `createSpring` and `useSpring` follow the hand. They keep their speed when the target changes, take a release velocity, stop themselves once settled, and land the same way at any frame rate. Two presets come with them: `SPRING.glide` and `SPRING.pop`.
  - **Odometer.** `Odometer` rolls a number the way a counter does. Only the digits that change turn: up from below for a bigger number, down from above for a smaller one. The change carries one place at a time from the right, and 9 to 0 turns forward.
  - **New tiers.** `--kn-dur-travel` (420ms) is for a thing that crosses its container. `--kn-dur-celebrate` (760ms) is the whole budget of a rare confirm told in beats.
  - **Confirm.** `usePlay` gains `"confirm"`, a small glyph that pops from 0.3 past its size and settles.

  Reduced motion makes all of it instant. Free.
- **Open in AI** `open-in-ai`
  New Free block `open-in-ai`: a prompt for a coding agent, folded to six lines, with Copy prompt and Open in Claude, ChatGPT or Cursor. Give it a second prompt with a key in it and it offers Safe or Include my key; the links always carry the safe prompt, and a prompt too long for a link is copied first. The Set up with AI panels on the docs and the License page use it.
- **Record Header** `record-header`
  The top of a contact or company record: initials or a logo, the name, a role at company line, a stage badge, tags, Email, Call and Note quick actions, and a row of key facts with the owner first.
- **Record Timeline** `record-timeline`
  One record's history grouped by day: emails, calls, meetings, notes and stage changes with their own icons, who did it and the time in a zone you pass. Filters narrow by type and person, long bodies fold, and an inline note field adds a note with a saving state and a kept draft on failure.
- **Schedule blocks: booking card, day agenda and time range card** `booking-card`, `day-agenda`, `time-range-card`
  Three Free blocks built on calendar and time-slots. Booking card picks a day, a free time, a duration and a repeat rule, then confirms with a summary that says the other person's local time. Day agenda shows the month beside one day's events, with status tints, rooms or call links, attendees, a filter and an empty day. Time range card sets a start and an end with duration chips and flags an end before the start. Free.
- **Section heading gets a display size, a mono eyebrow and a split layout** `marketing-core`
  `SectionHeading` takes `size="display"` for a page-level head (40px on a phone, 48px from sm, 56px from lg), `eyebrowStyle="mono"` for a small uppercase label in muted ink instead of the accent line, and `layout="split"` (with `align="start"`) to put the lead to the right of the title from lg. The defaults are unchanged.
- **Thinking State, a leading mark** `thinking-state`
  `leading` puts your own mark in front of the header in every status, in place of the dot and the `indicator`. An agent loader that follows the run can sit there, so the one line shows the mark, the live time and later "Thought for 6s" with a single timer.
- **Time slots take a listClassName** `time-slots`
  `listClassName` styles the list itself, so a narrow layout can show the times in columns (`grid grid-cols-3`). Free.
- **Tooltip Group, one tooltip that glides** `tooltip`
  Wrap a toolbar in `TooltipGroup` and its tooltips become one: the first opens after its delay, then sweeping to the next button glides the same tooltip over and morphs it to the new label, with no delay and no close and reopen. The old label slides out before the new one slides in. `TooltipGroupHighlight` adds one hover pill behind the buttons that glides with the tooltip, stretching across the gap and settling. Reduced motion jumps instead. The Whiteboard tool rail uses both.
- **Trace waterfall can drop its toolbar** `trace-waterfall`
  `TraceWaterfall` takes `toolbar={false}` for a small read-only view, such as a dashboard tile or a still: the filter, search and critical-path controls go, while the title, the call count and the total time stay. The default is unchanged. Free.
- **Trace waterfall can hide its zoom hint** `trace-waterfall`
  `TraceWaterfall` takes `axisHint={false}` to hide the "Drag the axis to zoom" hint over the labels, for a still or a video where it reads as chrome. Brushing the axis still zooms, and the "Zoomed" label still shows once zoomed. The default is unchanged. Free.
- **Waitlist landing page** `template-waitlist-landing`
  A one-screen launch page: an announcement pill, a headline over an aurora, a countdown to launch day, an email field that answers with the person's place on the list, and a row of faces with a count.

### Changed

- **Agent Plan step marker** `agent-plan`
  The step marker is exported as PlanStepMarker for step lists outside a plan, and it has a waiting look (an amber clock) for a step that needs a person.
- **Approval Prompt buttons are 44px tall on touch** `approval-prompt`
  On a coarse pointer (a phone or a tablet), Approve, Deny and Edit grow to 44px tall, so a decision is one clear tap. Mouse and trackpad sizes are unchanged. Every block that shows approvals follows. Free.
- **Approval Prompt drops its amber outline** `approval-prompt`
  A waiting request is now a plain card: the default border and card shadow, with no coloured outline or glow around it. The amber clock on the asker's avatar stays as the one sign that it is waiting on you, and the buttons say the rest. Every block that shows approvals (Agent Inbox, Notch Island, Computer Use Viewer, the chat and landing templates) follows. Free.
- **Avatar group can put the first avatar on top** `avatar`
  AvatarGroup takes `stack="start"`: the first avatar sits on top and each next one tucks under it, so the first person in the stack reads in full. The default stays `"end"`. Free.
- **Built-in defaults name no company** `chat-composer`, `run-pulse`, `prompt-to-team`
  The model list, app list and demo agents these ship with now use plain names (Deep, Balanced, Quick; Mail, Chat, Docs) instead of vendor model and product names, and the demo agents show initials until you pass `model` or `icon`. Pass your own `models`, `apps`, `agents` or `team` to get provider logos.
- **Command Menu takes your own ranking** `command-menu`
  Command Menu takes a `search` function for your own ranking (results keep its order), a `meta` slot on the right of a row, and an empty state that can offer other searches.
- **Counters roll and confirms land in beats** `animated-number`, `context-window`, `message-actions`, `approval-prompt`
  Numbers and confirms move with more care.

  - **Animated Number** turns like an odometer. A changed digit rolls through the digits in between, the carry goes from the right one place at a time, a new leading digit rolls up from 0, and a leading digit the number loses (15,210 to 9,870) rolls out with its separator, then its space closes.
  - **Context Window** rolls its headline numbers the same way. When one segment changes, the segments around it follow in turn.
  - **Message Actions**: a thumbs up pops from small with a thin ring, and Copy pops its check.
  - **Approval Prompt**: a decided request folds away and its row arrives under it. Approved pops a check; Denied shakes once.

  Props are unchanged. Reduced motion shows the end state at once.
- **FAQ copy link moves into the open answer** `faq-section`
  The link to a question was a second icon beside the accordion chevron, always shown on touch, so a row looked like it had two toggles. It is now a quiet "Copy link" at the end of the open answer, on every pointer, and the trigger row has only the chevron. Deep links with `#question-id` work as before.
- **Hero proof line** `hero`
  The Hero takes a `proof` line under its actions: a real count and what it counts, such as "68 developers building with Acme". It renders nothing until you pass one, so no space is kept.
- **Indicators glide, handles answer the hand** `segmented-control`, `tabs`, `slider`, `timeline-scrubber`
  Controls you pick, drag and throw now move on springs.

  - **Segmented Control** and **Tabs**: the thumb and the indicator ride a spring to the new option. A second pick mid-way turns them from where they are. They stretch a little along the way, never more than 15%, and settle to the exact size.
  - **Slider**: the thumb grows a touch when the pointer is over it and sinks to 0.9 while held. A key or a click rolls the value in its bubble; a drag shows it plainly.
  - **Timeline Scrubber**: let go of a drag while it is still moving and the marker glides on. It lands where the release speed carries it, snapped to a step and reported once. Only the last 80ms count, so a hand that stopped throws nothing.

  Props are unchanged. Reduced motion moves at once.
- **Open a sheet or a step from a prop** `category-budget`, `subscriptions`, `booking-card`
  Category Budget takes editing, defaultEditing and onEditingChange for the category whose limit sheet is open. Subscriptions takes open, defaultOpen and onOpenChange for the plan whose sheet is open. Booking Card takes step, defaultStep and onStepChange (pick, confirm, done). A link can now land on a limit, a plan or the confirm summary without a tap.
- **OTP Input verified pill is a plain fill** `otp-input`
  Once a code checks out, the merged pill is now a soft green fill with no ring or shadow around it, so it no longer reads as a glow outline. The check and the label keep their contrast on it in both themes. A wrong code still shakes and shows its red ring. Free.
- **OTP input verifies in place** `otp-input`
  Typed characters drop into their slots, one focus tint slides to the active slot and a caret blinks in the empty one. Pass `onVerify(code, signal)` and the slots merge into one pill while it runs: green with a check and Verified when it passes, a single shake and a split back with the code cleared when it does not. `status` and `onStatusChange` let you control or follow it. Reduced motion makes every change instant. Free.
- **Pictures for people in the CRM blocks** `record-timeline`, `deal-pipeline`
  Record Timeline takes an avatarFor function that shows a small picture before each author's name, and Deal Pipeline cards take an ownerSrc picture for the owner. Without them people still show initials.
- **Settings: billing** `settings-billing`
  `BillingSettings` takes plans your billing provider does not drive: `badge`, `price`, `planBody`, `planActions` (in the header or, with `planActionsAt="body"`, under the plan line) and `aside` replace parts of the plan card (a one-time order, a granted plan, a bank transfer waiting for payment). Invoices with a `description` show as a table from the small breakpoint up and as a list below it, each row can carry its own `actionLabel`, and rows without an `href` can open elsewhere through `onOpenInvoice` and `canOpenInvoice`. `invoicesEmpty` sets the empty state. Without the new props it renders as before.
- **Settings: license key** `settings-license-key`
  `LicenseKeySettings` gains `layout="featured"`: the first key large in its own card with Copy key as the main action, the plan beside the status, and the usage meter in a side panel with a few numbers (`usage.stats`). The list layout is unchanged and stays the default.
- **Sidebar collapses with motion** `sidebar`
  Collapsing and expanding now ease the width over 180ms. Opening, the labels fade in and slide into place one after another down each list; closing, they fade out together. The trigger's chevron turns between in and out, `SidebarHeader toggle` puts the trigger in the header where it takes the logo's place in the rail, and in `SidebarNav` one active pill travels to the picked row instead of the fill jumping. Reduced motion makes all of it instant. Free.
- **Site Header panels morph between items** `site-header`
  The dropdowns and mega panels now share one box.

  - **Open.** Hovering an item opens the box from just under it: it fades in from 0.9 and rises 10px on a light spring.
  - **Switch.** Moving to the next item keeps the box open. It springs to the new content's place and size, and the content crossfades with a short slide in the direction you moved.
  - **Close.** A quick fade down to 0.96.
  - **Hover intent.** An 80ms pause to open and a 150ms grace to close. A safe triangle keeps a diagonal move into the panel from flipping to the item it crosses.
  - **Product cards.** A mega panel can now hold cards (`cards`): a thumbnail in light and dark, a title and one line. They sit in a row under the groups, or fill the panel on their own. The drawer lists them as items.

  Keyboard, touch and the drawer work as before. Reduced motion switches at once. Free.
- **Site Header scrolls to in-page links** `site-header`
  Links to a section on the same page, from the header, the footer or anywhere else, now scroll there smoothly instead of jumping, put the hash in the address without a jump and move focus to the section. The sticky header's height is kept clear, so a section's title never lands under it, also when the page opens with a hash. With reduced motion the scroll is instant.
- **The brand goes home** `site-header`, `site-footer`, `footer-minimal`, `footer-columns`, `footer-status`, `app-shell`
  The brand in Site Header and the footers is a link home named "<brand> home". On the home page itself, or inside a preview frame, it scrolls back to the top instead (instant with reduced motion) and clears the hash. App Shell takes onHome, which turns the breadcrumb's first crumb into the home control, and Site Header takes onHome for an app that switches views in place. The new home-link lib holds the shared logic.
- **The password eye draws its slash** `input`
  The reveal button on a password `Input` now draws its slash in when the password shows and back out when it hides, and the pupil shrinks while it is hidden. Reduced motion makes it instant. Free.
- **Toasts stack and swipe, the code input stretches** `toast`, `otp-input`
  - **Toast**: several toasts now stack with the newest in front and the older ones peeking behind, a little smaller. Hover or focus spreads the stack into a list. A swipe sideways dismisses one: a long drag, or a shorter quick flick, and it leaves at the speed it was thrown. A drag that stopped before letting go springs back.
  - **OTP Input**: the focus tint stretches a little toward the next slot as it moves, then settles. Verified pops its check.

  Props and `useToast()` are unchanged. Reduced motion shows the end state at once.

### Fixed

- **A long pill text no longer runs under the card's Close button** `announcement-pill`
  When the card is open, the pill row now stops short of the Close button, so a long text is cut with an ellipsis instead of being covered.
- **Agent Loader label is never clipped** `agent-loader`
  While the label shimmered, a phase change settled it in with a 4px rise inside a box that cut anything outside it, so the bottom of the text was clipped, and a long label was cut with no way to read the rest. The label now wraps instead of clipping, and a change fades in with opacity only.
- **Agent Loader reads on dark surfaces** `agent-loader`
  The resting dots of the think glyph and the resting lines of the read glyph are brighter on a dark page or a black surface, so the glyph no longer fades into the background between scans. Light pages look the same.
- **Agent plan's collapsible header stays inside the card** `agent-plan`
  The collapsible header was 32px wider than the card, so the step count could sit past the right edge in a narrow column. It now fits the card. Free.
- **Approval Prompt resolved rows on narrow widths** `approval-prompt`
  In a narrow container, a resolved request now puts its title on its own line with the Approved or Denied status and the time under it, instead of squeezing the title into a thin column beside them. Wide rows look the same.
- **Charts stop widening phone pages; status marks keep contrast in dark** `chart`, `priority-bars`, `approval-prompt`, `agent-graph`, `password-strength`, `notification-center`, `trace-waterfall`
  A chart's hidden data table (for screen readers) now sits in a collapsed wrapper: on a table, `sr-only` left it as wide as its content, so a chart on a narrow page could add sideways scroll. The urgent priority mark and the approval clock badge use dark ink on their orange and amber fills instead of white. The unmet ring in Password strength, the action on a read notification and a dimmed trace row (filter context or off the critical path) all keep at least 3:1 in dark: a dimmed row now fades its bar and turns its text muted rather than fading the text.
- **Deal Pipeline** `deal-pipeline`
  Dragging a deal now works when the board sits inside a scaled box (a CSS transform on an ancestor, as in a video scene or a zoomed preview): the floating copy follows the pointer and the glide into the new slot uses the board's own pixels. Nothing changes when there is no scale.
- **Segmented control shows no thumb when no option matches** `segmented-control`
  A value that matches none of the options (a custom range next to preset chips) no longer puts the thumb on the first option. The first option keeps the tab stop. Free.

### Pro

- A checklist object for the whiteboard (Pro): https://ui.knowns.dev/changelog#0.9.5-whiteboard-checklist
- Agent checkpoints (Pro): https://ui.knowns.dev/changelog#0.9.5-agent-checkpoints
- Agent launcher can keep its attach and dictation buttons in the toolbar (Pro): https://ui.knowns.dev/changelog#0.9.5-agent-launcher-controls
- Agent launcher can show a thread above the card (Pro): https://ui.knowns.dev/changelog#0.9.5-agent-launcher-thread
- Agent Policy (Pro): https://ui.knowns.dev/changelog#0.9.5-agent-policy
- Agent Team Brief (Pro): https://ui.knowns.dev/changelog#0.9.5-template-agent-team-brief
- AI and lookup callbacks get an AbortSignal (Pro): https://ui.knowns.dev/changelog#0.9.5-abort-signal-ai-callbacks
- AI Email Draft (Pro): https://ui.knowns.dev/changelog#0.9.5-ai-email-draft
- Analytics Landing (Pro): https://ui.knowns.dev/changelog#0.9.5-template-analytics-landing
- Bot Roster (Pro): https://ui.knowns.dev/changelog#0.9.5-bot-roster
- Browser Agent Landing (Pro): https://ui.knowns.dev/changelog#0.9.5-template-browser-agent-landing
- Capability Ladder (Pro): https://ui.knowns.dev/changelog#0.9.5-capability-ladder
- Column Mapper (Pro): https://ui.knowns.dev/changelog#0.9.5-column-mapper
- Companion App Landing (Pro): https://ui.knowns.dev/changelog#0.9.5-template-companion-app-landing
- Context Compactor (Pro): https://ui.knowns.dev/changelog#0.9.5-context-compactor
- Cost Meter (Pro): https://ui.knowns.dev/changelog#0.9.5-cost-meter
- CRM imports from Contacts (Pro): https://ui.knowns.dev/changelog#0.9.5-template-crm-import-entry
- CRM opens on any screen (Pro): https://ui.knowns.dev/changelog#0.9.5-crm-template-screens
- CRM template (Pro): https://ui.knowns.dev/changelog#0.9.5-template-crm
- Decision Stack (Pro): https://ui.knowns.dev/changelog#0.9.5-decision-stack
- Desktop app landing page (Pro): https://ui.knowns.dev/changelog#0.9.5-template-desktop-app-landing
- Dev tool landing page (Pro): https://ui.knowns.dev/changelog#0.9.5-template-dev-landing
- Device Frame (Pro): https://ui.knowns.dev/changelog#0.9.5-device-frame
- Enrichment Panel (Pro): https://ui.knowns.dev/changelog#0.9.5-enrichment-panel
- Expense app template (Pro): https://ui.knowns.dev/changelog#0.9.5-template-expense-app
- Expense blocks with an agent: receipt capture, expense report and spend insights (Pro): https://ui.knowns.dev/changelog#0.9.5-expense-ai-blocks
- Flows, nine Pro journeys (Pro): https://ui.knowns.dev/changelog#0.9.5-flows-pro
- Gantt Timeline (Pro): https://ui.knowns.dev/changelog#0.9.5-gantt-timeline
- Gen UI frame (Pro): https://ui.knowns.dev/changelog#0.9.5-gen-ui-frame
- Handoff Baton (Pro): https://ui.knowns.dev/changelog#0.9.5-handoff-baton
- Heat Trail (Pro): https://ui.knowns.dev/changelog#0.9.5-heat-trail
- Import contacts flow is live (Pro): https://ui.knowns.dev/changelog#0.9.5-flow-import-contacts
- Import Job (Pro): https://ui.knowns.dev/changelog#0.9.5-import-job
- Import Review (Pro): https://ui.knowns.dev/changelog#0.9.5-import-review
- Import Upload (Pro): https://ui.knowns.dev/changelog#0.9.5-import-upload
- Import Wizard (Pro): https://ui.knowns.dev/changelog#0.9.5-template-import-wizard
- Inspect (Pro): https://ui.knowns.dev/changelog#0.9.5-inspect-illustrations
- Lead Score (Pro): https://ui.knowns.dev/changelog#0.9.5-lead-score
- Meeting Notes Landing (Pro): https://ui.knowns.dev/changelog#0.9.5-template-meeting-notes-landing
- Model API landing page (Pro): https://ui.knowns.dev/changelog#0.9.5-template-api-landing
- Notch App Landing (Pro): https://ui.knowns.dev/changelog#0.9.5-template-notch-app-landing
- Notch Island (Pro): https://ui.knowns.dev/changelog#0.9.5-notch-island
- Notes App Landing (Pro): https://ui.knowns.dev/changelog#0.9.5-template-notes-app-landing
- Owner Rules (Pro): https://ui.knowns.dev/changelog#0.9.5-owner-rules
- Particle Hero (Pro): https://ui.knowns.dev/changelog#0.9.5-particle-hero
- Photo Finish (Pro): https://ui.knowns.dev/changelog#0.9.5-photo-finish
- Pricing plans get a split layout and an audience switch (Pro): https://ui.knowns.dev/changelog#0.9.5-pricing-split-layout
- Project Work Items (Pro): https://ui.knowns.dev/changelog#0.9.5-template-project-work-items
- Request logs (Pro): https://ui.knowns.dev/changelog#0.9.5-request-logs
- Run Review Queue (Pro): https://ui.knowns.dev/changelog#0.9.5-run-review-queue
- Schedule assistant finds a time and asks before it invites (Pro): https://ui.knowns.dev/changelog#0.9.5-schedule-assistant
- Showcase Stage (Pro): https://ui.knowns.dev/changelog#0.9.5-showcase-stage
- Slide to Run (Pro): https://ui.knowns.dev/changelog#0.9.5-slide-to-run
- Studio Landing (Pro): https://ui.knowns.dev/changelog#0.9.5-template-studio-landing
- Swipe Deck (Pro): https://ui.knowns.dev/changelog#0.9.5-swipe-deck
- The AI cursor works the board with a person's tools (Pro): https://ui.knowns.dev/changelog#0.9.5-ai-tools-choreography
- Voice agent landing page (Pro): https://ui.knowns.dev/changelog#0.9.5-template-voice-landing
- Voice Orb bright tone (Pro): https://ui.knowns.dev/changelog#0.9.5-voice-orb-tone
- Writing Landing (Pro): https://ui.knowns.dev/changelog#0.9.5-template-writing-landing
- Agent Avatar silhouette without the halo (Pro): https://ui.knowns.dev/changelog#0.9.5-agent-avatar-silhouette-glow
- Built-in defaults name no company (Pro): https://ui.knowns.dev/changelog#0.9.5-neutral-defaults-pro
- Chat App brand goes home (Pro): https://ui.knowns.dev/changelog#0.9.5-chat-app-home
- Swipe Deck throws at the speed you let go (Pro): https://ui.knowns.dev/changelog#0.9.5-motion-pass-swipe-deck
- The AI collaborator keeps its name pill off the text and the board calm (Pro): https://ui.knowns.dev/changelog#0.9.5-ai-calm-board
- The whiteboard is built from layered items and a list of object kinds (Pro): https://ui.knowns.dev/changelog#0.9.5-whiteboard-kinds
- Usage Meter rolls its total (Pro): https://ui.knowns.dev/changelog#0.9.5-motion-pass-usage-meter
- Usage meter rows open in place (Pro): https://ui.knowns.dev/changelog#0.9.5-usage-meter-rows
- A shut laptop shows no strip under its lid (Pro): https://ui.knowns.dev/changelog#0.9.5-device-frame-shut-lid
- Agent globe no longer throws while it unmounts (Pro): https://ui.knowns.dev/changelog#0.9.5-agent-globe-detached-colour
- Diff header wraps on a phone (Pro): https://ui.knowns.dev/changelog#0.9.5-inline-diff-header-wrap
- Inspect stage inside a scaled box (Pro): https://ui.knowns.dev/changelog#0.9.5-showcase-stage-scaled
- Particle voice orb no longer throws while it unmounts (Pro): https://ui.knowns.dev/changelog#0.9.5-voice-orb-detached-colour
- Stream overlay stays readable when small; hidden tables add no scroll (Pro): https://ui.knowns.dev/changelog#0.9.5-visual-fixes-pro
- Swipe deck swipes in iOS Safari (Pro): https://ui.knowns.dev/changelog#0.9.5-swipe-deck-safari

## 0.9.4 (2026-11-20) - AI whiteboard and an AI CMS

A whiteboard a person and an AI build together, with questions asked on the board, an AI CMS template and blocks, a JSON inspector, chart morphs and new marketing pieces.

### Added

- **Announcement Pill** `announcement-pill`
  A New pill for above a hero headline that grows in place into a small changelog card: a date, a title, two lines, an image or up to three points, and a link. Hover or keyboard focus previews it, click or Enter keeps it open with a close button, and Esc or a click outside closes it and returns focus to the pill. The card overlays the page, so the hero never moves. `fromChangelogEntry` turns a changelog-feed entry into the card. Free.
- **Badge overlay variant** `badge`
  `variant="overlay"` is a badge for sitting on a photo or thumbnail: an opaque surface, the tone's ink and a hairline ring, with no shadow. It works in all six tones.
- **Context Memory** `context-memory`
  A long conversation folds into a few memory notes and the next run recalls the right one. The lines fly into the shelf as the counter ticks down, and a line is drawn from the recalled note to the new run. It is a 4:3 card for bento grids, a wide three-part scene from 560px, and a compact single-card dashboard mode (`quiet`). It takes `notes`, `thread`, `recall`, `prompt`, `answer`, `mode` (loop or once) and `quiet`, pauses offscreen and in hidden tabs, and shows the finished frame under reduced motion. Free.
- **JSON Inspector** `json-inspector`
  Read a JSON payload as a tree: fold any level, search keys and values across the whole document with a match count and next and previous, and copy the focused node's path (`data.items[0].id`) or its value. Arrow keys, Home and End move the focus, `c` and `p` copy, `/` jumps to search. Only the rows in view are rendered, so thousands of lines stay fast. Raw text that does not parse shows the message, the line and column, and the lines around it with a mark. Free.

### Changed

- **Data table footer on narrow tables** `data-table`
  Under 28rem the paging footer is one line: the range ("1–8 of 8") and two icon buttons. The Rows select and "Page 1 of 1" show from 28rem. It follows the table's own width, not the window's.
- **Demos fill the window in full screen** `docs-preview`
  In full screen the preview now sets `--kn-demo-h`, the window height left after the toolbar, the padding, the demo controls row and the zoom. A canvas-like demo can size to it with `h-[var(--kn-demo-h,560px)]` and keeps its own height everywhere else.
- **Hero eyebrow takes an element** `hero`
  The `eyebrow` of every hero layout also takes your own element, such as an Announcement Pill, in place of the built-in line.

### Fixed

- **Docs preview fills the window in full screen** `docs-preview`
  In full screen the framed preview now fills the window under the toolbar, at every width and zoom, instead of keeping its inline height. A preview that is itself an iframe can use the new `--kn-full-h` variable (`h-[var(--kn-full-h,720px)]`).
- **Phone width restored on load** `docs-preview`, `app-shell`
  A preview that opens in a width remembered from the last visit starts at a full height instead of 240px, then follows its page. An App Shell with `layout="fill"` now contains its absolutely placed children, so hidden live-region text no longer adds a second scrollbar to a framed page.

### Pro

- A co-writer writing live (Pro): https://ui.knowns.dev/changelog#0.9.4-prose-diff-author
- A Hand tool to pan the whiteboard (Pro): https://ui.knowns.dev/changelog#0.9.4-whiteboard-hand-tool
- AI CMS template (Pro): https://ui.knowns.dev/changelog#0.9.4-cms-template-ai-cms
- AI collaborator on the board (Pro): https://ui.knowns.dev/changelog#0.9.4-ai-collaborator
- AI in the post editor (Pro): https://ui.knowns.dev/changelog#0.9.4-post-editor-ai
- AI whiteboard (Pro): https://ui.knowns.dev/changelog#0.9.4-ai-whiteboard
- Ask on the board: question actions that build linked guide panels (Pro): https://ui.knowns.dev/changelog#0.9.4-board-ask
- Board context and math objects (Pro): https://ui.knowns.dev/changelog#0.9.4-board-context-math
- Chart Morph (Pro): https://ui.knowns.dev/changelog#0.9.4-chart-morph
- Content table (Pro): https://ui.knowns.dev/changelog#0.9.4-cms-content-table
- Editorial desk block (Pro): https://ui.knowns.dev/changelog#0.9.4-cms-editorial-desk
- JSON Inspector diff and schema hints (Pro): https://ui.knowns.dev/changelog#0.9.4-json-inspector-pro
- Media library (Pro): https://ui.knowns.dev/changelog#0.9.4-media-library
- Post editor (Pro): https://ui.knowns.dev/changelog#0.9.4-cms-post-editor
- Revision history (Pro): https://ui.knowns.dev/changelog#0.9.4-revision-history
- SEO panel (Pro): https://ui.knowns.dev/changelog#0.9.4-cms-seo-panel
- Testimonials Faces (Pro): https://ui.knowns.dev/changelog#0.9.4-testimonials-faces
- Underline stretches of text (Pro): https://ui.knowns.dev/changelog#0.9.4-prompt-editor-marks
- Canvases refit when their box changes height (Pro): https://ui.knowns.dev/changelog#0.9.4-canvas-refit-on-resize
- Cover thumbnail and SEO ring in the content table (Pro): https://ui.knowns.dev/changelog#0.9.4-content-table-cover-seo
- Media library search by description, AI tags and focal point (Pro): https://ui.knowns.dev/changelog#0.9.4-media-library-ai-search-tags-focal
- Prompt editor handle (Pro): https://ui.knowns.dev/changelog#0.9.4-cms-prompt-editor-handle

## 0.9.3 (2026-11-19) - Agent inbox and live app screens

A human-in-the-loop inbox, activity capsules, media and call surfaces, three new templates and a quiz set, plus strict index fixes across the kit.

### Added

- **Agent Graph tintAgents** `agent-graph`
  The new `tintAgents` prop colour-codes every agent node: its border and surface take the agent's colour, the same one the links, streaks and Approval Prompt use, so a team whose agents share one provider logo can still be told apart at a glance. Off by default.
- **Animated Number** `animated-number`
  A number whose changed digits roll up or down to the new value, for live metrics such as runs, spend or a rate. Format it with Intl options (currency, percent, decimals, signDisplay) or a function. Only the digits that change move, upward when the value rose and downward when it fell; nothing plays on first render, on an identical value or with reduced motion, and screen readers get the final text.
- **Answer Pad** `answer-pad`
  The student's phone view of a live quiz question: big tap targets for the choices, locked after one answer, with waiting, right and wrong states. The answer shows at once and is sent in the background; if sending fails it stays saved and goes again when the phone is back online.
- **Approval prompt Edit button** `approval-prompt`
  `ApprovalPrompt` takes `onEdit`, which adds an Edit button between Deny and Approve for changing the proposal before deciding. Without it the prompt is unchanged.
- **Approval prompt renderDetail** `approval-prompt`
  The new `renderDetail` prop replaces the code block under the request title with your own node, such as a small diff of the change, a cost line and a risk badge, so the person sees exactly what they are approving.
- **Area Trend Card** `area-trend-card`
  A card for a total made of parts over time: a headline total with its change, a period dropdown, a soft-gradient area chart (stacked, overlaid or 100% share) and a legend with each part's total. Pointing at a band, a line or a legend entry swaps the headline to that part's total, with the digits rolling. Nothing plays on first render or with reduced motion.
- **Calendar, the month grid on its own** `calendar`, `date-picker`, `date-range-picker`
  New `calendar` item: a month grid with single, range and multiple selection, one or two months, controlled or default month, a `renderDay` slot for dots and badges, outside days and fixed or flexible week rows. Date Picker and Date Range Picker are now built on it with no change in behaviour, and Date Range Picker still exports `Calendar` and its date helpers from the old path. Paging a month fades the grid in for 120ms.
- **Call overlay, a call and recording pill** `call-overlay`
  New Free item `call-overlay`, built on `live-activity`: `CallOverlay` shows connecting, live, on hold, muted, recording and ended as a pill with the clock, mute and end, opening into a card with who is speaking, hold, record and an inline "End this call?" step. `RecordingOverlay` has a red dot, pause or resume, stop and a Discard that asks first. It is controlled and never opens a microphone, and it speaks to a screen reader once per change of state, not on every tick.
- **Carousel on native scroll-snap** `carousel`
  New `carousel` item: slides that snap into place with native scroll, one to four per view, with arrow buttons, the arrow keys, Home and End and dots that all move the same scroll position. Screen readers get a carousel with n of N slides; reduced motion jumps instead of gliding.
- **Catalog grid: tier pills, search, sections and hover previews** `catalog-grid`
  Catalog Grid can show All, New, Free and Pro pills with counts and a search box over the titles, group a long catalogue into titled sections, and mount live previews only while a card is hovered or focused (liveOn="hover"), so nothing runs at load. A live preview now waits until it has content before it covers the poster.
- **Chart annotations can show their label** `chart`
  A chart annotation takes `showLabel` to write its label in small mono type beside the marker, on the side with more room, instead of only in the hover tooltip.
- **Chart draws donuts and pies** `chart`
  `Chart` takes `type="donut"` and `type="pie"`, in plain SVG with no dependency. One slice per row of `data`, sized by the first series, with a small gap between slices. A donut takes `thickness` and a `center` slot, `"total"` for the rolling sum of the visible slices or any node. The legend toggles slices and the rest reflow, arrow keys read each slice with its share, `onSelect` and `selected` work as for bars, and a screen-reader table lists every slice. A value change tweens the angles over 280ms; the first render and reduced motion play nothing.
- **Chart draws progress rings** `chart`
  `Chart` takes `type="rings"`: concentric progress rings, one per row, the first outermost. Each row carries a value and a goal (`goalKey`), and the arc runs clockwise from 12 o'clock over a faint track of the same hue. Past the goal the arc laps the start, up to three laps, with a soft shadow on its end so the overlap reads. The legend shows value, goal and percent and toggles rings, arrow keys read a ring, `center="total"` writes the overall progress, and a value change sweeps the arc over 280ms. The first render and reduced motion play nothing.
- **Chart end dot, fixed slots, a faded area and dashboard props** `chart`
  Lines and areas take `endDot`, a dot on the last point of each line that glides with the line when the data changes. `slots` fixes the number of x slots, so a new point extends the line to the right while the old points stay put (a shorter list cross-fades). `fadeArea` fills an area with a gradient from about 14% of the line colour to nothing. For dashboards: a series can sit on a second, right-hand axis (`axis: "right"`, with `formatRight` and `domainRight`), be drawn dashed, and carry an `icon`; `annotations` mark an x position with a dashed line and a tooltip (a deploy, an incident); `endLabels` write each series' latest value, rolling, at its line end; `focusSeries` dims the other series while an end label or legend entry is hovered. All are off by default.
- **Chart points can be selected** `chart`
  Chart takes `onSelect`, `selected` and `defaultSelected`. A click, or Enter or Space on the point the arrow keys are on, calls `onSelect(index, datum)`. The selected point stays lit (bars) or ringed (lines and areas), and the chart's label and live region name it for screen readers. Works with `valueLabels` and `barColors`.
- **Chart, percent areas and gradient fills** `chart`
  `stacked="percent"` stacks each category's share of its total: the axis runs 0 to 100% and the tooltip shows the share and the value (bars too). `fadeArea` now also fills stacked and overlaid areas with a gradient (a number sets the top opacity) and draws their lines at 1.5px. `curve="smooth" | "linear"` joins `smooth`, and stacked bands now follow the same curve on both edges so they meet without gaps. `cursorLine` picks a dashed or solid hover line. `hoverSeries`, `focusedSeries` and `onFocusSeries` let the plot pick the series under the pointer, band or nearest line, to dim the rest or drive a headline. `stacked={true}` works as before.
- **Chat composer agent header, agent picker, effort and skill chips** `chat-composer`
  `ChatComposer` can now show who you are talking to: `agents` adds an "Agent: Name" menu to the toolbar and `header` adds the avatar with "Name: role" above the text (the current agent, or an identity of its own). `effort` shows a muted "(High)" beside the model. `skills` adds "Run a skill or ask anything" with `/command` chips that put the command in the text, and `ComposerSkills` places that row anywhere, for example under the card, wrapping the chips in even rows. `header` can take an `avatarNode` of your own. Without these props the composer looks and works as before.
- **Class Roster** `class-roster`
  A teacher's class list with search, today's attendance as a chip that cycles Present, Late, Absent and Excused, the average so far and when each student was last active.
- **Composer working glow, thinking marks, landing attachments** `chat-composer`, `thinking-indicator`, `thinking-state`
  Chat Composer lights up while the agent runs: a band of --kn-accent travels around the card border and fades in and out with the state. Attachments land one by one, show upload progress and collapse smoothly on remove. The new Thinking Indicator adds one-line indicator with four small glyphs (dot grid wave, node chain pulse, filling ring, breathing bars), a shimmering status label and a live timer, and Thinking State can use one in its header.
- **Context menu, right-click and long press** `context-menu`
  New `context-menu` item: the menu under the pointer. Right-click opens it at the pointer, Shift+F10 or the menu key at the region, and a long press (500ms, 8px of drift allowed) on touch and pen. It is Menu with `openOn="contextmenu"`, so sections, checked rows, submenus and typeahead all work.
- **Data table filter chips and bulk action bar** `data-table`
  Columns can declare a filter `variant` (text, select, range, date) and `filterBar` shows one chip per column: a select lists its values with live counts, a range is a slider with two number fields, a date is a calendar range. The state is one plain object you can control, and `rowFilter` lets your own filter UI add a rule. `bulkActions` adds a bar for the selected rows (count, your buttons, clear, Esc) that rises in over 180ms and leaves in 120ms.
- **Data Table rowClassName** `data-table`
  `rowClassName` adds classes to a single row, for example a fade-in on a row that just arrived.
- **Dither Field can dither a picture** `dither-field`, `backgrounds-core`
  Pass `src` and Dither Field redraws that image as chunky ordered-dither cells: the picture is drawn small, each RGB channel is thresholded against the Bayer matrix so the colour is kept, and it is scaled back up with smoothing off. `cell` sets the cell size (3 px by default), `levels` the colour levels per channel (6 by default; 4 or fewer shows hue speckle on photos), `blur` softens busy photos first, and `fit` and `position` place the image. It draws once and again only on resize or when the source changes.

  `tone` picks how it is thresholded: "luma" (default) patterns only the lightness and keeps each cell's hue, so bright areas show no pink or green speckle; "channel" quantises R, G and B separately for a palette look.
- **Donut rounded ends and partial slices** `chart`
  The Chart donut takes `rounded`, which gives every slice round ends while keeping the gap between slices, and `maxKey`, which makes each slice's arc follow its max and fills the value's share of it over a faint track in the same colour. Without them the donut and pie are unchanged.
- **Drawer, a bottom sheet with a trigger** `drawer`
  New `drawer` item: Sheet from the bottom edge with its own trigger and state, a fixed half or full height, and a `close` function passed to its content. Pull the handle down to dismiss; it slides for 280ms, or fades with reduced motion.
- **Empty, the state of a list with nothing in it** `empty`
  New `empty` item: an icon tile, a title, one sentence and an action row, dashed or plain, in three sizes. It never animates.
- **Eval score card** `eval-score`
  New Free block `eval-score`: a score card for AI evals. One 0 to 100 score made of weighted sub-scores, drawn as a half arc (or a full ring) of rounded segments that fill over a faint track in their own colour, with a rating from the thresholds you pass, a stepper between eval runs and a row per sub-score with its note, earned over max and a thin bar. Pointing at or focusing a row or a segment dims the others. Changing the run eases the arcs, bars and score together.
- **Feature Trio** `feature-trio`
  Three quiet feature cards, each a bold sentence with a muted continuation and a live product moment underneath. The first spans both columns. They rise 6px and fade in once as the section scrolls into view, 40ms apart, and are visible without JavaScript and under reduced motion. A function visual learns when its card has scrolled in, to start a count once.
- **Filter Chips, a standalone filter bar** `filter-chips`
  New Free component `filter-chips`: a fully controlled filter bar for lists that are not a DataTable. It edits a plain `{ fieldId: string[] }` value and filters nothing itself, so the value can live in the URL or on the server. Each field is a chip: a ghost "+ Field" while empty, "Field is Value" with a clear button once set, with stacked avatars for people. A menu per field has check rows, search past eight options, arrows, Home, End and typeahead; Backspace on a chip clears it, and Clear all appears from two active chips. `collapsed` (or a narrow container, by default) folds the empty fields into one "+ Filter" menu.
- **Floating dock, a panel pinned to a corner** `floating-dock`
  New Free `floating-dock` item: a floating panel pinned to one of four corners of the screen or of a parent, with a margin and the device safe area kept clear. It holds anything and stays in its corner on resize because it is anchored with CSS. Change `corner` and it is there; nothing animates.
- **Footer set** `footer-wordmark`, `footer-columns`, `footer-minimal`, `footer-status`
  Four marketing footers in one family. Footer Wordmark ends the page in the brand word set as wide as the container and cropped at the bottom edge. Footer Columns pairs the Newsletter sign-up with link columns that stay two across on a phone. Footer Minimal is one line that centres into a stack. Footer Status adds a status pill that links to your status page and an optional 30-day uptime strip. Social links are words, not platform marks. Newsletter gains a `plain` variant: the heading and the form with no section chrome.
- **Goal Rings card** `goal-rings`, `chart`
  A compact card of progress rings with a stat for each ring: swatch, label, value, goal and percent. Pointing at or focusing a ring or its stat brings that ring forward and dims the others, and the stats go under the rings on a narrow card. `Chart` rings get thinner and tighter by default (each ring at most 14px wide, gap 3), a `focused` and `onFocusChange` pair to drive the focus from outside, a `tooltip` switch, and `VIVID_COLORS` (pink-red, lime, cyan) for `barColors`.
- **Heatmap** `heatmap`
  A grid of values on two axes, such as weekday by hour or region by month, built with CSS grid and no chart library. Each cell mixes your accent into the track by its value, so it reads in light and dark, with row and column labels, a Less to More legend, empty cells for no data, and keyboard moves between cells with the row, column and value read out. Pointing at or focusing a cell rings it and brightens its two labels.
- **Hover card reachable from the keyboard** `hover-card`
  New `interactive` prop for a hover card that holds buttons or links. While the card is open and the trigger has focus, Tab moves into the card; Tab past its last control or Shift+Tab from its first returns to the page order and closes it, and there is no focus trap. Escape from inside returns focus to the trigger, and keyboard focus inside the card keeps it open. The trigger announces the card with `aria-haspopup="dialog"` and `aria-controls`, and the card is a labelled, non-modal dialog (`label` sets its name; the default is the trigger's text). Cards without the prop behave exactly as before.
- **Live activity row actions** `live-activity`
  `LiveActivity` takes `rowActions`: small controls at the right end of the row, beside the row button instead of inside it, so a capsule can carry a mute or an end button and still open into its card.
- **Live activity, a capsule for work that runs elsewhere** `live-activity`
  New `live-activity` item: a pill with a leading icon or avatar, a title, one trailing value and a status dot that opens into a card with a body and actions as one size change (the body folds open in 180ms, the row never moves). It comes with three basics: `ActivityStatus` (state with an elapsed clock), `ActivityProgress` (stages with a marker that slides in 280ms) and `ActivityCountdown` (time left with a bar of ticks that drains), plus `ActivityTicks` on its own.
- **Now Playing** `now-playing`, `live-activity`
  A music player on the Live Activity capsule. Collapsed it is a pill with cover art, title, artist, level bars and play or pause; press it and it opens into a card with a scrubber ("1:23 of 3:45" to screen readers), elapsed and remaining time, previous, next and volume. Headless: your app passes the position and the handlers, or wires one audio element with the optional useAudioPlayer hook. Space toggles play from anywhere in the card except on a button. It also works as a remote display: give `positionUpdatedAt` for state pushed from outside and the time keeps running between pushes without jumping back on a stale one. Tiles in compact, medium and large (`size="auto"` picks by container width), an empty and a pending state, optional seek (a read-only progress bar without it), volume 0 to 100 with mute, and every string in a `labels` prop.
- **Priority bars** `priority-bars`
  Priority bars is a small Free part: three rising bars for low, medium and high, an orange exclamation square for urgent, and three faint bars for none. It speaks its level as an image label, or stays silent when a word sits beside it.
- **Progress in segments** `progress`, `tooltip`
  `Progress` takes `segments`, a bar in parts over one `max`, such as done and in progress. Each part has a `tone` or `color` and a `label` that shows in a tooltip, `readout` writes "62%  24 of 39 issues" for the first part, and aria-valuetext lists every part. A single `value` works as before. The fills slide with the slow token and in-out easing, and nothing plays on the first render. `Tooltip` takes a `style` for its wrapper, so a trigger can be placed over a bar.
- **Question Card** `question-card`
  One quiz question to answer: single choice, multiple choice, true or false or a typed answer. The keys 1 to 9 pick a choice, Enter checks the answer, and a verdict with your explanation folds open below. Multiple choice earns partial credit, right and wrong carry a glyph as well as colour, and a polite live region says Correct or Not quite with the right answer.
- **Rain Field background** `rain-field`
  A new Free background: thin streaks of light falling at different speeds and lengths behind a fine dot screen, so they read as lit pixels, in your accent colour. Canvas on the shared background helpers: the dot screen is baked once and only the lit cells are drawn each frame, with no backdrop filter. Pauses offscreen and in hidden tabs; reduced motion draws one still frame.
- **Sidebar switcher shows its list open, with gradient avatars** `sidebar`, `app-shell`
  SidebarSwitcher takes `expanded` to show the workspaces open in the flow as a card instead of in a popover, and each workspace can carry a `swatch` (a gradient or image) for a square avatar. Use it for environments, projects or teams.
- **Site header, counts, badges, footer and a flat drawer** `site-header`
  A mega item takes `count` (a small muted pill) and `badge` (an accent pill such as New). A mega entry takes `footer` (a quiet row at the panel's bottom with a line of text and a link) and `drawer: "flat"`, which lists its groups with icons and counts in the mobile drawer instead of folding them. The panel now fades in without moving.
- **Social Button** `social-button`
  A sign-in button for 24 providers and your own, with an outline, a brand and an icon-only variant, the Button sizes, loading, and a verb prop. The brand look keeps to the official Google, Apple and Microsoft styles. AuthCard and SocialButtons now use it, and SocialButtons takes `variant` and `size`. The marks are Simple Icons paths (CC0).
- **Sortable, reorder a list by pointer or keyboard** `sortable`
  New `sortable` item: a vertical or horizontal list you reorder by dragging the whole row or a handle, or from the keyboard with space, arrows and escape. Every pick-up, move, drop and cancel is announced with the item name and its position. The picked-up row lifts at once and the rest slide aside, settling in 180ms. Built on dnd-kit.
- **Tabs as links** `tabs`
  `Tabs` takes `links`, and a `TabsTrigger` takes an `href`: the trigger renders as a link, so Ctrl or Cmd click opens a new tab. The list becomes a nav landmark and the current link has `aria-current="page"`; there is no tablist or tab role. `TabsList` takes `flush` so the first underline label sits on the list's edge, with the line under it starting there too.
- **Time slots for booking** `time-slots`
  New `time-slots` item: the times of one day as a list to pick from, shown in a chosen time zone with its label, booked and past times disabled, keyboard navigation and an inline Confirm. `buildSlots` makes a day of slots on the host's clock and follows clock changes. Pairs with Calendar to choose the day first.
- **Timeline Scrubber** `timeline-scrubber`
  A time axis with ticks and labels in your own unit and one marker you drag or move with the arrow keys, Page Up, Page Down, Home and End. A card sits above the marker on a stem and stays inside the track at both ends. Controlled or not, snapped to a step, with the value read out through aria-valuetext. The marker, stem and card move with a transform only, and hold still without a transition under reduced motion.

### Changed

- **A pending approval wraps instead of cutting** `agent-monitor`
  AgentMonitor wraps a pending approval's title to two lines and gives the command its own row, up to two lines, so "Refund $49.00 to order #4812" no longer ends in an ellipsis. Other states keep the one-line strip.
- **Accordion motion and polish** `accordion`
  Accordion timing follows the motion tokens. The chevron and the fold now use the same 180ms duration and ease-out curve.
- **Activity feed motion and polish** `activity-feed`
  Activity feed names read one step larger and a status dot fades on the shared 180ms token and ease-out.
- **Agent Cursors: shared motion tokens** `agent-cursors`
  Animations now use the shared duration and easing tokens (nothing over 280ms except named canvas travel) and finish at once under reduced motion.
- **Agent Fleet: shared motion tokens** `agent-fleet`
  Animations now use the shared duration and easing tokens (nothing over 280ms except named canvas travel) and finish at once under reduced motion.
- **Agent Handoff: numbers count with the shared ticker** `agent-handoff`
  Handoff counts and spend now counts to its new value with the shared number ticker, and stays still on first render, on a poll with no change, and with reduced motion.
- **Agent Handoff: shared motion tokens** `agent-handoff`
  Animations now use the shared duration and easing tokens (nothing over 280ms except named canvas travel) and finish at once under reduced motion.
- **Agent Lanes: shared motion tokens** `agent-lanes`
  Animations now use the shared duration and easing tokens (nothing over 280ms except named canvas travel) and finish at once under reduced motion.
- **Agent Monitor: numbers count with the shared ticker** `agent-monitor`
  Cost now counts to its new value with the shared number ticker, and stays still on first render, on a poll with no change, and with reduced motion.
- **Agent Monitor: shared motion tokens** `agent-monitor`
  Animations now use the shared duration and easing tokens (nothing over 280ms except named canvas travel) and finish at once under reduced motion.
- **Agent Plan: shared motion tokens** `agent-plan`
  Animations now use the shared duration and easing tokens (nothing over 280ms except named canvas travel) and finish at once under reduced motion.
- **AI and content components use the shared motion timing** `ai-answer`, `chat-composer`, `code-block`, `data-table`, `ghost-text`, `message-actions`, `thinking-state`, `empty-states`, `run-pulse`, `tab-overload`, `tool-beam`, `text-animation-core`
  Chat and content components now share one set of motion timings: hovers fade in 120ms, rows and folds take 180ms, and the largest moves 280ms, all on the same ease-out curve. Streaming words, new steps and the composer's pops no longer carry their own durations, and the illustration loops use the shared easing.
- **AI answer citation chips are a touch larger** `ai-answer`
  The numbered citation chips in an answer now use an 11px number in a 19px chip (was 10.5px in 18px), so they stay readable when the answer is scaled down, for example in a phone-sized recording.
- **Alert motion and polish** `alert`
  Alert's dismiss button fades its hover colour on the shared 120ms token and ease-out.
- **Announcement bar motion and polish** `announcement-bar`
  Announcement bar uses the shared motion tokens for its hover and dismiss transitions.
- **Approval prompt pressed and agent colour** `approval-prompt`
  The new `pressed` prop shows the Approve or Deny button in its pressed state (scaled to 0.97), for a scripted demo that decides for the visitor. The real press already scales the same way. The requesting agent's avatar now carries that agent's colour as a border and tint, matching its node in Agent Graph.
- **Avatar motion and polish** `avatar`
  Avatar image fades and stack lift use the motion tokens (the image fade is 280ms, the stack lift 180ms), on one ease-out curve.
- **Badge motion and polish** `badge`
  Badge hover and press colours now fade over 120ms and 180ms from the motion tokens.
- **Blog grid motion and polish** `blog-grid`
  Blog grid cards fade hover colours on the shared 120ms token and ease-out.
- **Blog post motion and polish** `blog-post`
  Blog post controls name their duration and easing from the motion tokens.
- **Breadcrumb motion and polish** `breadcrumb`
  Breadcrumb links and the overflow button fade their colour over 120ms on ease-out, like every other link.
- **Calendar months nudge in the direction you page** `calendar`
  Paging months now moves the new month 8px in from the side you are heading to while it fades in (180ms), so next and previous read differently. Two months move as one block, the arrows stay still, nothing plays on first render, and reduced motion swaps at once.
- **Carousel shows part of the next slide** `carousel`
  `perView` takes a fraction such as 1.2, so the next slide peeks in and a swipe is obvious, and the new `perViewWide` sets how many show from 640px up.
- **Catalog grid motion and polish** `catalog-grid`
  Catalog grid cards press and fade on the shared motion tokens.
- **Changelog feed motion and polish** `changelog-feed`
  Changelog feed transitions use the shared motion tokens.
- **Chart value labels and bar colours** `chart`
  Bar charts can now write each bar's value above it with `valueLabels`, and give every bar its own colour with `barColors`. The labels fade in after the bars have grown, and nothing animates on the first render.
- **Chat composer sendPressed** `chat-composer`
  The new `sendPressed` prop shows the Send button in its pressed state (scaled to 0.97), for a scripted demo that sends the message for the visitor. The real press already scales the same way.
- **Checkbox motion and polish** `checkbox`
  The check and indeterminate marks pop in over 120ms on ease-out, from the motion tokens instead of Tailwind's default curve.
- **Combobox motion and polish** `combobox`
  Combobox footer buttons name their timing: 120ms and ease-out.
- **Command menu rows match the other menus** `command-menu`
  Rows are now 32px tall with an 8px radius and the highlight sits on the active row at once, like the menu and dropdown. The panel keeps its short opacity fade and uses the shared modal shadow.
- **Contact section motion and polish** `contact-section`
  Contact section fields and buttons use the shared motion tokens.
- **Context Window: numbers count with the shared ticker** `context-window`
  The used percentage and token count now counts to its new value with the shared number ticker, and stays still on first render, on a poll with no change, and with reduced motion.
- **Context Window: shared motion tokens** `context-window`
  Animations now use the shared duration and easing tokens (nothing over 280ms except named canvas travel) and finish at once under reduced motion.
- **Conversation list motion and polish** `conversation-list`
  Conversation list actions fade in on the shared motion tokens.
- **Custom cursor motion and polish** `custom-cursor`
  The cursor layer and its press scale use the 120ms token with ease-out.
- **Date picker motion and polish** `date-picker`
  Date picker uses the shared field surface and radius scale (8, 9 and 10px), and its hover colours fade over 120ms.
- **Date range picker motion and polish** `date-range-picker`
  Date range picker uses the shared field surface, and day cells and shortcuts fade over 120ms on ease-out.
- **Docs layout motion and polish** `docs-layout`
  Docs layout transitions use the shared motion tokens.
- **Docs page header motion and polish** `docs-page-header`
  Docs page header transitions use the shared motion tokens.
- **Docs Sidebar** `sidebar-docs`
  Counts next to sections and categories now roll to the new number when a filter changes them. Nothing plays on first render or when the count stays the same, and with reduced motion the number just changes.
- **Docs toc motion and polish** `docs-toc`
  Docs table of contents fades its active colour on the shared 120ms token and ease-out.
- **Dropdown timing uses the shared tokens** `dropdown`
  The chevron and panel transitions now read their duration and easing from the motion tokens, so they follow any change you make to them.
- **Error pages motion and polish** `error-pages`
  Error pages use the shared motion tokens for their buttons and links.
- **Faq section motion and polish** `faq-section`
  FAQ section folds open on the shared 180ms token and ease-out.
- **Feature grid, room for one bento visual** `feature-grid`
  Bento features take an optional `visualClassName` for the visual's frame (for example `h-48`), so one cell can show a taller preview without changing its size.
- **File drop motion and polish** `file-drop`
  File drop notes rise on the 180ms token and ease-out curve.
- **Free components follow the accent colour** `ai-answer`, `avatar`, `activity-feed`, `changelog-feed`, `cta-section`, `hero`, `marketing-core`, `settings-api-keys`, `sidebar-docs`, `announcement-bar`, `combobox`, `context-window`, `thinking-state`, `tool-call-card`
  The brand highlight in these components (links, eyebrows, running states, the New tag, the accent button and bar) now comes from --kn-accent, falling back to --primary, instead of a fixed indigo, sky or violet. Status colours and agent identity colours are unchanged.
- **Free install no longer needs a components.json entry** `installation`
  The @knowns-ui namespace is now in the shadcn CLI's own registry list, so `npx shadcn@latest add @knowns-ui/<name>` works with nothing added to components.json. The manual install guide, the Install with AI prompts and the setup prompt drop that step; Pro still adds its @knowns-ui-pro entry with the license header. `npx knowns-ui@latest init` is unchanged and still writes both entries, which keeps older shadcn CLIs working.
- **Hero motion and polish** `hero`
  Hero's ghost icon button no longer scales on press, and its transitions use the shared motion tokens.
- **Hover card shares the floating panel look** `hover-card`
  The hover card now uses the same radius, hairline ring, shadow and 12px padding as the menu and popover.
- **Input motion and polish** `input`
  Input fields share one surface timing: 180ms for the ring and 120ms for hover, both on ease-out.
- **Leftover motion timings use the shared tokens** `agent-monitor`, `aurora`, `gradient-floor`
  Agent Monitor, Aurora and Gradient Floor now use the shared motion timings and easing curves instead of private ones. Looks and behaviour stay the same, with steadier hover and fold timing.
- **Logo cloud motion and polish** `logo-cloud`
  Logo cloud logos sit at a calmer opacity and use the shared motion tokens.
- **Marketing core motion and polish** `marketing-core`
  Marketing core helpers use the shared motion tokens.
- **Menu shares the floating panel look** `menu`
  The menu panel takes its radius, hairline ring and shadow from one shared floating surface, and its transitions use the motion tokens.
- **Notification center motion and polish** `notification-center`
  Notification center uses the shared motion tokens.
- **Onboarding checklist motion and polish** `onboarding-checklist`
  Onboarding checklist pops its done mark on the shared 280ms token.
- **Otp input motion and polish** `otp-input`
  OTP cells fade their ring on the motion tokens.
- **Password field motion and polish** `password-field`
  The reveal icon pop runs on the 120ms token.
- **Password strength motion and polish** `password-strength`
  The strength bars fill over 280ms on the in-out curve, the checklist and label use 180ms, and the one-time sheen is 280ms instead of 900ms. The demo is now a sign-up form with a prefilled account.
- **Popover shares the floating panel look** `popover`
  The popover now uses the same radius, hairline ring and shadow as the menu and hover card.
- **Progress: light-band sweep, lg size, value labels and RTL** `progress`
  The indeterminate bar is now a band of light with a glow, the bar has an 8px size, the ring takes any pixel size, and value text can go through Intl or sit on the label row with a helper line below. The fill grows from the right inside dir="rtl", and reduced motion parks the sweep mid-rail.
- **Radio group motion and polish** `radio-group`
  The radio dot and its focus ring use the same hairline ring as text fields.
- **Resizable motion and polish** `resizable`
  Resizable handles and panels name their timing: 120ms colour, 180ms size.
- **Search results motion and polish** `search-results`
  Search results rows use the shared motion tokens.
- **Segmented control motion and polish** `segmented-control`
  The segmented thumb moves over 120ms on the in-out curve, and its labels fade on ease-out.
- **Settings api keys motion and polish** `settings-api-keys`
  Settings API keys lines up the key, its scopes and its dates in columns on wide containers.
- **Settings layout motion and polish** `settings-layout`
  Settings layout fades the edges of its tab strip on a phone so the clipped tabs read as scrollable.
- **Sheet enters and leaves on the same curve** `sheet`
  The sheet now slides in over 280ms and out over about two thirds of that, on one easing in both directions, and its backdrop fades with it. Before, the exit used a slower, different curve.
- **Shimmer Text: one step in an agent status card** `shimmer-text`
  The demo puts one shimmering step label inside an agent status card with steps, elapsed time and cost, and turns plain when the step is done. The announcement pill has its own example.
- **Shine border motion and polish** `shine-border`
  Shine border fades on the 180ms token and the shared ease-out curve.
- **Sidebar docs motion and polish** `sidebar-docs`
  Sidebar docs folds and chevrons use the shared motion tokens.
- **Sidebar motion and polish** `sidebar`
  Sidebar switches between full and rail width at once and fades its labels, so no layout is animated.
- **Site footer motion and polish** `site-footer`
  Site footer links fade on the shared 120ms token and ease-out.
- **Site header motion and polish** `site-header`
  Site header's mobile drawer slides in over 280ms on ease-out and leaves in about two thirds of that.
- **Skeleton demo: a report that loads** `skeleton`
  The Skeleton page now opens with a billing report card that loads and resolves into the finished card without moving anything, with a Reload button to replay it.
- **Skeleton motion and polish** `skeleton`
  The skeleton fade uses the 180ms token and ease-out instead of a fixed 220ms.
- **Skill chips compact on narrow widths** `chat-composer`
  Under 420px the `ComposerSkills` chips use less padding, a 6px gap and a smaller bracket glyph, so the command names fit two to a row on a phone.
- **Slider motion and polish** `slider`
  Slider thumb and track transitions use the motion tokens.
- **Stats band motion and polish** `stats-band`
  Stats band uses the shared motion tokens.
- **Stepper motion and polish** `stepper`
  The stepper connector fills over 280ms on the in-out curve, and the step dots fade on the tokens.
- **Tabs motion and polish** `tabs`
  Tab indicators and panels use the motion tokens; the panel focus ring is 2px away like every other control.
- **Tag motion and polish** `tag`
  Tag hover and select colours fade over 120ms on ease-out.
- **Team grid motion and polish** `team-grid`
  Team grid cards use the shared motion tokens.
- **Template docs site motion and polish** `template-docs-site`
  Docs site template uses the shared motion tokens.
- **Textarea motion and polish** `textarea`
  Textarea uses the shared field surface timing.
- **Theme toggle motion and polish** `theme-toggle`
  The theme reveal runs 280ms on ease-out (it was 450ms), and the icon morph no longer shrinks below 90%.
- **Theme Toggle: reveal across a real page, 280ms** `theme-toggle`
  The demo shows the toggle in the header of a small product page that owns its theme, so you see the reveal run across real content. The reveal now defaults to 280ms; pass duration for a longer one.
- **Timeline scrubber motion pass** `timeline-scrubber`
  The marker gets a soft halo while you hold it, a faint ghost dot follows the mouse to show where a click lands, and the card fades in on a click or key move. Opacity and transform only, on the existing tokens, and none of it plays under reduced motion.
- **Toast matches the floating panels** `toast`
  The toast uses the shared floating surface: same radius, hairline ring, shadow and 12px padding. It still enters and leaves from the bottom edge.
- **Toggle group motion and polish** `toggle-group`
  Toggle group buttons fade their colour on the 120ms token.
- **Trace Waterfall: shared motion tokens** `trace-waterfall`
  Animations now use the shared duration and easing tokens (nothing over 280ms except named canvas travel) and finish at once under reduced motion.
- **Uptime bar motion and polish** `uptime-bar`
  Uptime bar has a quiet option that softens the up days so trouble stands out.
- **Used for, What it handles, States and Works with on every Free page** `agent-graph`, `agent-lanes`, `tool-call-card`, `context-window`, `trace-waterfall`, `agent-monitor`, `agent-fleet`, `agent-handoff`, `agent-cursors`, `agent-plan`, `ai-answer`, `message-actions`, `chat-composer`, `conversation-list`, `ghost-text`, `thinking-state`, `avatar`, `data-table`, `uptime-bar`, `animated-number`, `badge`, `tag`, `card`, `kbd`, `code-block`, `separator`, `resizable`, `progress`, `accordion`, `skeleton`, `spinner`, `status-dot`, `shine-border`, `custom-cursor`, `parallax-card`, `fan-stack`, `button`, `dropdown`, `menu`, `segmented-control`, `theme-toggle`, `toggle-group`, `user-menu`, `input`, `textarea`, `select`, `combobox`, `checkbox`, `radio-group`, `switch`, `slider`, `file-drop`, `date-picker`, `date-range-picker`, `otp-input`, `password-field`, `password-strength`, `time-slots`, `dialog`, `sheet`, `alert`, `command-menu`, `popover`, `hover-card`, `tooltip`, `toast`, `tabs`, `stepper`, `breadcrumb`, `pagination`, `catalog-grid`, `hero`, `sidebar`, `app-shell`, `error-pages`, `testimonials`, `team-grid`, `notification-center`, `activity-feed`, `onboarding-checklist`, `setup-wizard`, `cookie-consent`, `template-saas-landing`, `template-app-dashboard`, `template-docs-site`, `auth-card`, `settings-layout`, `site-header`, `site-footer`, `announcement-bar`, `logo-cloud`, `feature-grid`, `stats-band`, `cta-section`, `faq-section`, `newsletter`, `contact-section`, `blog-grid`, `blog-post`, `changelog-feed`, `search-results`, `empty-states`, `run-pulse`, `tool-beam`, `prompt-to-team`, `model-reel`, `model-orbit`, `tab-overload`
  Every Free component, block and illustration page now says what it is used for, six things it handles, how each state moves with the real timing, and which other items it works with. Each page loads only its own text.
- **User menu looks and moves like the other menus** `user-menu`
  The panel uses the shared floating surface, and the phone bottom sheet now enters over 280ms and leaves over about two thirds of that. The docs demo is a realistic app header with a deployments list.

### Fixed

- **Agent fleet no longer crashes on an agent without a known state** `agent-fleet`
  Opening the tree of an agent whose sub-agents had no `state`, or a state outside `queued`, `running`, `waiting`, `done`, `failed` and `stopped`, threw React error 130 (element type undefined) and blanked the page, because the state pill looked its icon up by state. Such an agent is now drawn as queued, in the pill, the card's accessible name and the sub-agent counts. Agents without `tools` were never the cause and open as before.
- **Agent fleet passes strict index** `agent-fleet`
  The agent fleet now type-checks in apps that turn on `noUncheckedIndexedAccess`. Behaviour and props are unchanged.
- **Agent graph passes strict index** `agent-graph`
  The agent graph and its layout, routing and pulse code now type-check in apps that turn on `noUncheckedIndexedAccess`. Behaviour and props are unchanged.
- **Agent handoff passes strict index** `agent-handoff`
  The agent handoff now type-checks in apps that turn on `noUncheckedIndexedAccess`. Behaviour and props are unchanged.
- **Approval history wraps instead of cutting** `approval-prompt`
  A decided row in the approval history wraps its title onto a second line instead of cutting it off, so a narrow column still shows what was approved.
- **Avatar compiles under noUncheckedIndexedAccess** `avatar`
  The initials helper no longer reads a word without checking it, so `avatar` type-checks in apps that turn on `noUncheckedIndexedAccess`. The initials are the same as before.
- **Backgrounds compile under noUncheckedIndexedAccess** `aurora`, `cube-field`, `dither-field`, `flickering-grid`, `gradient-floor`, `grid-pattern`, `node-field`, `backgrounds-core`
  The animated backgrounds and their shared helpers no longer read an array or typed-array slot without checking it, so they type-check in apps that turn on `noUncheckedIndexedAccess`. Nothing draws or moves differently.
- **Calendar keeps a range whole across blocked days** `calendar`
  A blocked day inside a selected range, such as a weekend, is now muted in the band without the strikethrough, so the range reads as one piece. Blocked days outside a range keep their strikethrough.
- **Catalog grid passes strict index** `catalog-grid`
  The catalog grid now type-checks in apps that turn on `noUncheckedIndexedAccess`. Behaviour and props are unchanged.
- **Chart compiles under noUncheckedIndexedAccess** `chart`
  Chart, its helpers and the sparkline now type-check in apps that turn on `noUncheckedIndexedAccess`. Every array lookup is guarded or narrowed; nothing renders differently and the props are the same.
- **Content core passes strict index** `content-core`
  The shared content helpers and prose pieces now type-check in apps that turn on `noUncheckedIndexedAccess`. Behaviour and props are unchanged.
- **Context window bar moves with its numbers** `context-window`
  The bar used to snap to each new size while the percentage rolled. Segments now slide to their new span in 280ms (in-out), together with the warn and full ticks, the percentage and the legend values, and the hatched reserve keeps its stripes. A change of state no longer moves the legend: its row keeps its height and the words fade in over 120ms. When the conversation is summarised its row stays and only the label swaps. The cell view changes colour in 120ms with no stagger.
- **Context window passes strict index** `context-window`
  The context window now type-checks in apps that turn on `noUncheckedIndexedAccess`. Behaviour and props are unchanged.
- **Core lib passes strict index** `knowns-core`, `knowns-icons`, `motion`
  The run store, status helpers, icon lookups and motion helpers now type-check in apps that turn on `noUncheckedIndexedAccess`. Behaviour and props are unchanged.
- **Dither Field redraws a picture without reloading it** `dither-field`
  In picture mode, changing `cell`, `levels` or `blur` used to fetch and decode the whole picture again each time, so dragging a slider over a phone photo stalled. The picture is now decoded once, a copy of at most 2560 px is kept, and a change redraws at most once per frame.
- **Free illustrations compile under noUncheckedIndexedAccess** `empty-states`, `run-pulse`, `tool-beam`, `model-orbit`, `tab-overload`, `illustrations-core`
  The shared helpers and the Free illustrations no longer read an array or typed-array slot without checking it, so they type-check in apps that turn on `noUncheckedIndexedAccess`. `illustrations-core` gains `hueAt` (the agent palette colour for a slot, wrapping around) and `nth` (an index the caller knows is in range). Nothing draws or moves differently.
- **Indeterminate progress ships its keyframes** `knowns-core`, `progress`
  The knowns-core css now includes the kn-sweep and kn-sweep-rtl keyframes, so an installed Progress with no value moves instead of sitting still. A test keeps knowns-core in step with the stylesheet from now on.
- **Marketing helpers pass strict index** `marketing-core`, `marketing-2b-core`, `testimonials`
  The stats parser, masonry columns and testimonials now type-check in apps that turn on `noUncheckedIndexedAccess`. Behaviour and props are unchanged.
- **Menus and popovers place correctly inside a sheet** `knowns-floating`
  `useFloating` now takes the origin of a transformed ancestor into account (a sheet dialog always carries a `translate`), so a dropdown, menu or popover opened inside a side sheet lands on its trigger instead of far to the right.
- **More components pass strict index** `agent-cursors`, `agent-lanes`, `agent-monitor`, `ai-answer`, `chat-composer`, `code-block`, `command-menu`, `message-actions`, `thinking-state`, `typewriter`, `uptime-bar`
  These components now type-check in apps that turn on `noUncheckedIndexedAccess`. Behaviour and props are unchanged.
- **Narrow graph names wrap instead of being cut** `agent-graph`
  On a phone-width AgentGraph the node names wrap to two lines at their own words, and the leaf columns are a little wider, so "Policy lookup" and "Escalation" are no longer cut to "Policy lo…" and "Escalati…".
- **Pro accounts see the Pro install steps without clicking** `installation`
  A signed-in Pro account now sees the @knowns-ui-pro install steps on a Pro component's docs page straight away, with no "I have a license" click. While the site is still working out the plan, the block shows a quiet placeholder instead of the lock. Signed-out and Free visitors keep the gate.
- **Segmented control passes strict index** `segmented-control`
  The segmented control now type-checks in apps that turn on `noUncheckedIndexedAccess`. Behaviour and props are unchanged.
- **Settings, sidebar, app shell and chat list pass strict index** `settings-license-key`, `settings-notifications`, `sidebar`, `app-shell`, `conversation-list`
  These blocks now type-check in apps that turn on `noUncheckedIndexedAccess`. Behaviour and props are unchanged.
- **Sidebar counts group thousands** `sidebar`
  A count on a sidebar row reads 1,284 instead of 1284, in a fixed locale so the server and the client agree.
- **Site header passes strict index** `site-header`
  These blocks now type-check in apps that turn on `noUncheckedIndexedAccess`. Behaviour and props are unchanged.
- **Slider thumb blocks browser gestures itself** `slider`
  The thumb now sets its own `touch-action: none` and the track turns off the touch callout, so Safari on iPhone no longer depends on the parent for a finger drag, and a drag is not taken for a page scroll.
- **Small controls pass strict index** `combobox`, `date-picker`, `date-range-picker`, `file-drop`, `menu`, `password-strength`, `radio-group`, `resizable`, `shine-border`, `slider`, `stepper`, `tabs`, `tag`, `toggle-group`, `user-menu`
  These controls now type-check in apps that turn on `noUncheckedIndexedAccess`. Behaviour and props are unchanged.
- **Stable activity clock and an idempotent core install** `live-activity`, `knowns-core`
  `ActivityStatus` and `ActivityCountdown` no longer restart their one second interval when a new `Date` of the same instant arrives on every render. Installing any item that depends on `knowns-core` no longer appends the `@property --kn-fade-l` and `--kn-fade-r` rules to your CSS again each time: the two lengths are registered from `lib/knowns/utils.ts` instead, and the edge fade rule and keyframes stay keyed, so a repeat install is a no-op. If you already have repeated copies, delete all but one, or all of them.
- **Trace waterfall passes strict index** `trace-waterfall`
  The trace waterfall now type-checks in apps that turn on `noUncheckedIndexedAccess`. Behaviour and props are unchanged.
- **Trace waterfall title no longer collapses on a narrow screen** `trace-waterfall`
  At about 390px the header title shrank to a single letter while the filters and search kept their width. The title now has its own row below a container width and truncates with an ellipsis, with the full text in its tooltip and accessible name, and the controls wrap under it.

### Pro

- A plan button that posts a form (Pro): https://ui.knowns.dev/changelog#0.9.3-pricing-cta-form
- A rel on pricing buttons (Pro): https://ui.knowns.dev/changelog#0.9.3-pricing-cta-rel
- Activity stack, many agents at a glance (Pro): https://ui.knowns.dev/changelog#0.9.3-activity-stack-pro
- Activity stack: label, pause on interact, announce (Pro): https://ui.knowns.dev/changelog#0.9.3-activity-stack-a11y
- Agent activities, capsules for running agents (Pro): https://ui.knowns.dev/changelog#0.9.3-agent-activities-pro
- Agent inbox (Pro): https://ui.knowns.dev/changelog#0.9.3-agent-inbox
- Agent Landing template (Pro): https://ui.knowns.dev/changelog#0.9.3-template-agent-landing
- Agent launcher block (Pro): https://ui.knowns.dev/changelog#0.9.3-agent-launcher-pro
- Agent Ops template (Pro): https://ui.knowns.dev/changelog#0.9.3-template-agent-ops
- Call overlay, live levels and transcript (Pro): https://ui.knowns.dev/changelog#0.9.3-call-overlay-live
- Citations for AI answers (Pro): https://ui.knowns.dev/changelog#0.9.3-citations
- Dither charts (Pro): https://ui.knowns.dev/changelog#0.9.3-dither-charts
- Emoji lens, a headline that turns into emoji under the pointer (Pro): https://ui.knowns.dev/changelog#0.9.3-emoji-lens
- Event calendar (Pro): https://ui.knowns.dev/changelog#0.9.3-event-calendar-pro
- Finished runs can say Done quietly (Pro): https://ui.knowns.dev/changelog#0.9.3-run-activity-quiet-done
- Gradebook and Student Progress (Pro): https://ui.knowns.dev/changelog#0.9.3-gradebook
- Grouped list (Pro): https://ui.knowns.dev/changelog#0.9.3-grouped-list
- Heatmap Card (Pro): https://ui.knowns.dev/changelog#0.9.3-heatmap-card
- Live Metrics (Pro): https://ui.knowns.dev/changelog#0.9.3-live-metrics
- Live Results (Pro): https://ui.knowns.dev/changelog#0.9.3-live-results
- Media dock, a floating player you can drag (Pro): https://ui.knowns.dev/changelog#0.9.3-media-dock
- Now Playing Pro (Pro): https://ui.knowns.dev/changelog#0.9.3-now-playing-pro
- Page Header icon tile and segmented progress (Pro): https://ui.knowns.dev/changelog#0.9.3-page-header-icon-progress
- Page Header tabs line up with the title (Pro): https://ui.knowns.dev/changelog#0.9.3-page-header-tabs-flush
- PiP video card for the media dock (Pro): https://ui.knowns.dev/changelog#0.9.3-pip-video-card
- Prompt editor with variables, ghost text and a token count (Pro): https://ui.knowns.dev/changelog#0.9.3-prompt-editor
- Prose Diff read-only mode and collapsed unchanged text (Pro): https://ui.knowns.dev/changelog#0.9.3-prose-diff-read
- Quiz Builder (Pro): https://ui.knowns.dev/changelog#0.9.3-quiz-builder
- Quiz Player (Pro): https://ui.knowns.dev/changelog#0.9.3-quiz-player
- Ring reel (Pro): https://ui.knowns.dev/changelog#0.9.3-ring-reel
- Run budget and board block (Pro): https://ui.knowns.dev/changelog#0.9.3-run-budget-board
- Run overview block (Pro): https://ui.knowns.dev/changelog#0.9.3-run-overview
- Run trace block (Pro): https://ui.knowns.dev/changelog#0.9.3-run-trace
- Scroll-over hero (Pro): https://ui.knowns.dev/changelog#0.9.3-scroll-over-hero
- Share Bar (Pro): https://ui.knowns.dev/changelog#0.9.3-share-bar
- Spend Overview template (Pro): https://ui.knowns.dev/changelog#0.9.3-template-spend-overview
- Stream Overlay (Pro): https://ui.knowns.dev/changelog#0.9.3-stream-overlay
- Table query builder (Pro): https://ui.knowns.dev/changelog#0.9.3-table-query-builder
- Task detail drawer (Pro): https://ui.knowns.dev/changelog#0.9.3-task-detail-drawer
- Task drawer fits your vocabulary (Pro): https://ui.knowns.dev/changelog#0.9.3-task-drawer-api
- Agent activity globe redesign (Pro): https://ui.knowns.dev/changelog#0.9.3-agent-globe-redesign
- Agent board hides empty columns (Pro): https://ui.knowns.dev/changelog#0.9.3-agent-board-hide-empty
- Agent builder gets a two column layout (Pro): https://ui.knowns.dev/changelog#0.9.3-app-agent-builder-wide
- Agent builder motion and polish (Pro): https://ui.knowns.dev/changelog#0.9.3-app-agent-builder
- Agent health motion and polish (Pro): https://ui.knowns.dev/changelog#0.9.3-app-agent-health
- Agent Memory: quieter rows (Pro): https://ui.knowns.dev/changelog#0.9.3-b5-agent-memory
- Agent Ops dashboard is now the template (Pro): https://ui.knowns.dev/changelog#0.9.3-dashboard-agent-ops
- Agent ops page fills its columns and reads cleaner (Pro): https://ui.knowns.dev/changelog#0.9.3-agent-ops-polish
- Agent run pivot motion and polish (Pro): https://ui.knowns.dev/changelog#0.9.3-app-agent-run-pivot
- Agent Tree: shared motion tokens, demo opens mid-run (Pro): https://ui.knowns.dev/changelog#0.9.3-b5-agent-tree
- Agent Tree: spend counts with the shared ticker (Pro): https://ui.knowns.dev/changelog#0.9.3-b5b-counts
- Ai service status motion and polish (Pro): https://ui.knowns.dev/changelog#0.9.3-app-ai-service-status
- Autonomy Dial: shared motion tokens, rotating needle (Pro): https://ui.knowns.dev/changelog#0.9.3-b5-autonomy-dial
- Branch Conflicts: scroll cue on narrow screens (Pro): https://ui.knowns.dev/changelog#0.9.3-b5-branch-conflicts
- Branch Graph: shared motion tokens (Pro): https://ui.knowns.dev/changelog#0.9.3-b5-branch-graph
- Changelog timeline motion and polish (Pro): https://ui.knowns.dev/changelog#0.9.3-marketing-changelog-timeline
- Computer use viewer motion and polish (Pro): https://ui.knowns.dev/changelog#0.9.3-app-computer-use-viewer
- Document extract motion and polish (Pro): https://ui.knowns.dev/changelog#0.9.3-app-document-extract
- Eval Suite: numbers count with the shared ticker (Pro): https://ui.knowns.dev/changelog#0.9.3-b5b-eval-suite
- Eval Suite: shared motion tokens (Pro): https://ui.knowns.dev/changelog#0.9.3-b5-eval-suite
- EventCalendar events drop the coloured side stripe (Pro): https://ui.knowns.dev/changelog#0.9.3-event-calendar-no-stripe
- Heatmap card row labels follow a translucent surface (Pro): https://ui.knowns.dev/changelog#0.9.3-heatmap-card-surface
- Help center motion and polish (Pro): https://ui.knowns.dev/changelog#0.9.3-marketing-help-center
- Hero product motion and polish (Pro): https://ui.knowns.dev/changelog#0.9.3-marketing-hero-product
- Hero Statement leads with the product (Pro): https://ui.knowns.dev/changelog#0.9.3-hero-statement-product-strip
- Inline Diff reads calmer (Pro): https://ui.knowns.dev/changelog#0.9.3-polish-b6-free
- Knowledge sources motion and polish (Pro): https://ui.knowns.dev/changelog#0.9.3-app-knowledge-sources
- Logo marquee motion and polish (Pro): https://ui.knowns.dev/changelog#0.9.3-marketing-logo-marquee
- Map view motion and polish (Pro): https://ui.knowns.dev/changelog#0.9.3-app-map-view
- Metric card can leave out its menu (Pro): https://ui.knowns.dev/changelog#0.9.3-metric-card-no-menu
- Model Arena: steady card height, word count (Pro): https://ui.knowns.dev/changelog#0.9.3-b5-model-arena
- Node graph editor demo fits its canvas (Pro): https://ui.knowns.dev/changelog#0.9.3-app-node-graph-editor-layout
- Node graph editor fits whole on a phone (Pro): https://ui.knowns.dev/changelog#0.9.3-app-node-graph-editor-phone
- Node graph editor motion and polish (Pro): https://ui.knowns.dev/changelog#0.9.3-app-node-graph-editor
- Pricing calculator motion and polish (Pro): https://ui.knowns.dev/changelog#0.9.3-marketing-pricing-calculator
- Pricing card motion and polish (Pro): https://ui.knowns.dev/changelog#0.9.3-marketing-pricing-card
- Pricing faq motion and polish (Pro): https://ui.knowns.dev/changelog#0.9.3-marketing-pricing-faq
- Pricing plans motion and polish (Pro): https://ui.knowns.dev/changelog#0.9.3-marketing-pricing-plans
- Pro AI components use the shared motion timing (Pro): https://ui.knowns.dev/changelog#0.9.3-motion-b6-pro
- Pro leftovers on shared timing, calmer map labels (Pro): https://ui.knowns.dev/changelog#0.9.3-sweep-pro
- Pro polish for writing, diff, citations and maps (Pro): https://ui.knowns.dev/changelog#0.9.3-polish-b6-pro
- Screen chat composer lines up with the messages (Pro): https://ui.knowns.dev/changelog#0.9.3-app-screen-chat-axis
- Screen chat demo opens on a finished exchange (Pro): https://ui.knowns.dev/changelog#0.9.3-app-screen-chat-rest
- Screen chat motion and polish (Pro): https://ui.knowns.dev/changelog#0.9.3-app-screen-chat
- Task detail motion and polish (Pro): https://ui.knowns.dev/changelog#0.9.3-app-task-detail
- Task Flow: finished scene at rest (Pro): https://ui.knowns.dev/changelog#0.9.3-task-flow
- Team list motion and polish (Pro): https://ui.knowns.dev/changelog#0.9.3-marketing-team-list
- Team showcase motion and polish (Pro): https://ui.knowns.dev/changelog#0.9.3-marketing-team-showcase
- Team Showcase: real photos and quieter cards (Pro): https://ui.knowns.dev/changelog#0.9.3-team-showcase
- Testimonials carousel motion and polish (Pro): https://ui.knowns.dev/changelog#0.9.3-marketing-testimonials-carousel
- Testimonials Quote: company, context and metrics (Pro): https://ui.knowns.dev/changelog#0.9.3-testimonials-quote
- Testimonials stage motion and polish (Pro): https://ui.knowns.dev/changelog#0.9.3-marketing-testimonials-stage
- Usage Meter: numbers count with the shared ticker (Pro): https://ui.knowns.dev/changelog#0.9.3-b5b-usage-meter
- Usage Meter: one accent family (Pro): https://ui.knowns.dev/changelog#0.9.3-b5-usage-meter
- Webhooks motion and polish (Pro): https://ui.knowns.dev/changelog#0.9.3-app-webhooks
- Workflow builder motion and polish (Pro): https://ui.knowns.dev/changelog#0.9.3-app-workflow-builder
- Activity stack clock keeps ticking (Pro): https://ui.knowns.dev/changelog#0.9.3-activity-stack-clock-pro
- Activity stack: stale open id, cancelled with actions, dismiss reason (Pro): https://ui.knowns.dev/changelog#0.9.3-activity-stack-dismiss
- Adapters pass strict index (Pro): https://ui.knowns.dev/changelog#0.9.3-lib-pro-strict-index
- Agent globe passes strict index (Pro): https://ui.knowns.dev/changelog#0.9.3-agent-globe-pro-strict-index
- Agent health and agent run pivot pass strict index (Pro): https://ui.knowns.dev/changelog#0.9.3-analytics-pro-strict-index
- Agent tree passes strict index (Pro): https://ui.knowns.dev/changelog#0.9.3-agent-tree-pro-strict-index
- Branch graph and branch conflicts pass strict index (Pro): https://ui.knowns.dev/changelog#0.9.3-branch-pro-strict-index
- Changelog timeline passes strict index (Pro): https://ui.knowns.dev/changelog#0.9.3-changelog-timeline-pro-strict-index
- Citation chip digit is larger (Pro): https://ui.knowns.dev/changelog#0.9.3-grounded-answer-chip-digit
- Context treemap passes strict index (Pro): https://ui.knowns.dev/changelog#0.9.3-context-treemap-pro-strict-index
- Diff helpers compile under noUncheckedIndexedAccess (Pro): https://ui.knowns.dev/changelog#0.9.3-diff-strict-index
- Document extract passes strict index (Pro): https://ui.knowns.dev/changelog#0.9.3-document-extract-pro-strict-index
- Kanban board compiles under noUncheckedIndexedAccess (Pro): https://ui.knowns.dev/changelog#0.9.3-strict-index-kanban
- Kanban compiles under noUncheckedIndexedAccess (Pro): https://ui.knowns.dev/changelog#0.9.3-kanban-strict-index
- Map view passes strict index (Pro): https://ui.knowns.dev/changelog#0.9.3-map-view-pro-strict-index
- MCP servers, rows follow their own width (Pro): https://ui.knowns.dev/changelog#0.9.3-mcp-servers-container
- Model arena passes strict index (Pro): https://ui.knowns.dev/changelog#0.9.3-model-arena-pro-strict-index
- More blocks pass strict index (Pro): https://ui.knowns.dev/changelog#0.9.3-blocks-pro-strict-index
- More Pro components pass strict index (Pro): https://ui.knowns.dev/changelog#0.9.3-components-pro-strict-index
- Operations blocks pass strict index (Pro): https://ui.knowns.dev/changelog#0.9.3-operations-strict-index
- Page header compiles under strict indexing (Pro): https://ui.knowns.dev/changelog#0.9.3-page-header-strict
- Page header, the primary action keeps its label on phones (Pro): https://ui.knowns.dev/changelog#0.9.3-page-header-primary-label
- Pricing blocks pass strict index (Pro): https://ui.knowns.dev/changelog#0.9.3-pricing-pro-strict-index
- Pro illustrations compile under noUncheckedIndexedAccess (Pro): https://ui.knowns.dev/changelog#0.9.3-strict-index-illustrations-pro
- Prose Diff and Change Summary compile under noUncheckedIndexedAccess (Pro): https://ui.knowns.dev/changelog#0.9.3-prose-diff-strict-index
- Task detail compiles under noUncheckedIndexedAccess (Pro): https://ui.knowns.dev/changelog#0.9.3-strict-index-task-detail
- Task drawer names, contrast and edge (Pro): https://ui.knowns.dev/changelog#0.9.3-task-drawer-a11y
- Team showcase and testimonials stage pass strict index (Pro): https://ui.knowns.dev/changelog#0.9.3-marketing-pro-strict-index

## 0.9.2 (2026-11-11) - CLI and motion

A knowns-ui CLI that installs Free and Pro items with one short command, saves and checks your Pro key, and teaches coding agents how to use the kit, plus Fan Stack, an assistant avatar slot in Chat app, and calmer motion for Agent Graph and Tool Call Card. The site itself now runs on Astro.

### Added

- **Fan Stack** `fan-stack`
  A stack of cards that fans out like a hand of playing cards on hover or keyboard focus and folds back when you leave. A tap toggles it on touch, each card is a slot for an image or any node, and spread and gap are props. Transform only, with a short stagger, and it shows the final state at once under reduced motion.
- **knowns-ui CLI 0.2: login and agent skills** `docs-install`
  `npx knowns-ui@latest login` saves your Pro key in one step: it asks for the key without echo, checks it with the server, writes it to .env.local and makes sure .gitignore covers that file; `logout` removes it. `npx knowns-ui@latest skill` teaches your coding agent Knowns UI: a skill in .claude/skills/knowns-ui with the live catalog, theming, patterns and motion notes, plus a section in AGENTS.md. `--client all` adds Cursor, Copilot, Windsurf and Codex, `--global` installs it for every project, and `init` offers it.
- **knowns-ui CLI 0.2.1: whoami** `docs-install`
  `npx knowns-ui@latest whoami` shows what your Pro key is: the plan, its status, when it expires, the seats and the account email, with the key and email masked. It reads the key from your environment or .env.local, and `--json` prints the raw answer for scripts.
- **knowns-ui CLI, npx knowns-ui@latest add** `docs-install`
  A short install command: `npx knowns-ui@latest add breadcrumb`. The new `knowns-ui` package wraps the shadcn CLI. `init` adds both registries to components.json and can save your Pro key to .env.local, `add` sends each name to the Free or the Pro registry and passes shadcn flags through, `list` and `search` show the items with their tier, `mcp` prints the MCP server config, and `--dry-run` prints the shadcn command without running it. Docs Install gets an optional `alt` tab for a command of your own, and every install block on this site shows the knowns-ui command next to npm, pnpm, yarn and bun.

### Changed

- **Agent Graph motion** `agent-graph`
  Agent Graph moves by the kit's motion rules. `intro` now defaults to `false`, so the graph is simply there on first render; pass `intro="grow"` for the reveal from You outward, or `"fade"`. A node that joins grows from 0.9 instead of 0.2, a node that leaves fades to 0.9 instead of shrinking to nothing, and both take the motion tokens. The halo flare when a message arrives is shorter and fades instead of blurring, hovering a node no longer scales it, the live dot in the header no longer pings, and with reduced motion joins appear at once.
- **Install blocks lead with the knowns-ui CLI** `docs-install`
  Every install block on this site now shows `npx knowns-ui@latest add <name>` first, through your package manager (`pnpm dlx`, `yarn dlx`, `bunx --bun`), and the plain shadcn command sits one tab away. The home page types the same command. Docs Install gets a `commands` prop for a CLI of your own per package manager, and `runWith(pm, command)` builds one.
- **Tool call card motion** `tool-call-card`
  A call that finishes now draws its check, and a failed call shakes once and draws the X. The arguments and result fold open and closed instead of jumping, and so do the calls inside a Tool Call Group. Nothing plays on first render or while the clock ticks, and reduced motion makes every change instant.

### Pro

- Chat app assistant avatar slot (Pro): https://ui.knowns.dev/changelog#0.9.2-chat-app-avatar

## 0.9.1 (2026-11-09) - Agents, ops and pricing

Two days of building on the early access release. New Pro blocks for running AI products: Agent Builder, Agent Health, Agent Run Pivot, AI Service Status, Document Extract, Webhooks, the Workflow and Node Graph editors and a Pricing Calculator; new Free pieces like Uptime Bar, Notification Center, onboarding and setup flows and three templates, and an Activity Feed with unread state; plus calmer motion, better accessibility and a What's new page.

### Breaking

- **Testimonials and Team Grid are Free** `testimonials`, `team-grid`
  The Testimonials masonry grid and the Team Grid cards and compact tiles are now Free. Their sections share a shell (TestimonialsSection, TeamSection) that the Pro layouts build on.

  Migration: The `variant` prop is gone from the layouts that moved out. Replace `<Testimonials variant="carousel" />` with `<TestimonialsCarousel />` from testimonials-carousel, `<Testimonials variant="single" />` with `<TestimonialsQuote />` from testimonials-quote, and `<TeamGrid variant="list" />` with `<TeamList />` from team-list. Their other props are unchanged.

### Added

- **Activity Feed** `activity-feed`
  A timeline of what people and agents did, in Blocks > Application. Days group the list, filters narrow it by who and by type, and rows open to show a diff summary or a tool call. New events that arrive while you are scrolled wait behind an "N new" pill. Free.
- **Alert: an inline callout with four tones** `alert`
  `Alert` is an inline callout for a message about the page or form it sits in. Info, success, warning and danger each have one signal, the icon, so the card stays neutral. It takes an optional title, one action and a dismiss button, and uses role=alert for warning and danger and role=status for the others.
- **Backgrounds keep your copy readable with focus** `dot-spotlight`, `signal-lines`, `aurora`, `node-field`, `perspective-grid`, `grid-pattern`, `dither-field`, `flickering-grid`, `cube-field`, `gradient-floor`
  Every background takes `focus`: `"center"` fades the pattern out in an ellipse behind a centred block such as a hero, `"band"` clears a stripe through the middle, and `"none"` (the default) leaves it as it was. It stacks with `mask`, so body copy stays at AA contrast over lines, grids, nodes and cubes. The demos now fill their preview frame and use `focus="center"`.
- **Changelog Releases view, entry badges and a neutral callout** `changelog-feed`, `content-core`
  `ChangelogReleases` makes the release the unit: a header with the version, date, title and summary, a sticky rail on wide screens, and changes grouped by type with a quiet list of names. Entries gain `badge`, `note` and `flags`, and content callouts a `neutral` tone.
- **Chart** `chart`
  Line, bar (grouped or stacked), area and sparkline in plain SVG with no chart library, in Base > Data display. Axes, grid, a tooltip you can reach with the arrow keys, legend buttons that toggle series, an empty state and a hidden data table for screen readers. Free.
- **Code Block** `code-block`
  A block of code with syntax colours, a copy button, a filename and language label, line numbers, highlighted lines, a wrap toggle and a fold for long output. The colours come from a small built-in tokenizer with no dependency, so it renders the same on the server, in the browser and on Cloudflare Workers, and a `highlight` prop takes your own highlighter such as Shiki.
- **Conversation List** `conversation-list`
  A chat history list for a sidebar, in Chat: search, pinned chats, groups for today, yesterday and earlier, inline rename and a row menu with pin, rename and delete. One tab stop with arrow-key navigation, F2 to rename and Delete to remove. Free.
- **Cookie Consent** `cookie-consent`
  A consent banner with Accept all, Reject all and Customize, and a preferences dialog with a switch per category, in Blocks > Application. Rejecting is exactly as easy as accepting, the choice is saved and reported to your code, and the banner never blocks the page or traps focus. Free.
- **Gradient Floor** `gradient-floor`
  A lit floor that rises from the bottom edge of a hero or a scene. Two soft gradient layers drift and breathe in your accent colours, and `pulse(x)` sends a wave across it, from a ref or from any piece with `pulseGradientFloors`. It takes `color`, `height`, `speed`, `intensity` and `channel`, pauses offscreen, and holds a still floor for reduced motion. Free.
- **Gradient Text** `gradient-text`
  Text filled with a slowly flowing gradient, alone or in a gradient-border chip. It uses theme colours by default, takes `colors`, `speed`, `motion` (enter, hover, loop, none) and `pill`, and holds still for reduced motion. Free.
- **Hover card: a preview that waits for the pointer to rest** `hover-card`
  `HoverCard` opens a preview card after the pointer rests on a link (500 ms by default) or at once when focus lands on it, stays open while you move into the card, and closes on Escape or an outside tap. On a touch screen the first tap opens the card and holds the link back, and a second tap follows it.
- **Inline previews in the Catalog Grid** `catalog-grid`
  A CatalogItem can set `inline` to render its `preview` in the card itself, unscaled, instead of as a scaled overlay. `preview` now receives `{ live }`: it is false for the poster (and always on touch screens, Save-Data and reduced motion) and true once the card goes live, so text samples show their finished state as the poster and play only when live. Free.
- **Motion** `motion`
  One shared set of motion for state changes: duration and easing tokens (`MOTION`, `EASE`) and helpers for a status icon that draws, shakes or pulses (`usePlay`), a fold (`Fold`), rows that slide in and collapse out (`useMotionList`, `RowShell`), a counting number (`TickNumber`) and a value that flashes (`Flash`, `SwapText`). It moves transform and opacity, and reduced motion makes every change instant.
- **Notification Center** `notification-center`
  A bell with an unread count and a panel of notifications, in Blocks > Application. Tabs split All, Mentions and Agents; days group the list; agent runs show their state with inline Approve and Open actions. It is controlled (`items`, `onRead`, `onAction`, `onLoadMore`), reads new items out through a live region, and opens as a full-height sheet on phones. Free.
- **Onboarding Checklist** `onboarding-checklist`
  A compact first-run card for a dashboard corner, in Blocks > Application. It shows a count and progress bar, steps that are done, current, available or locked with the reason, a call to action and an optional how-to on each, snooze and dismiss, and a short completion message that holds still when reduced motion is on. Controlled: you own which steps are done. Free.
- **Resizable panels with keyboard handles and saved sizes** `resizable`
  `ResizablePanelGroup`, `ResizablePanel` and `ResizableHandle` split an area into panels you size by dragging a divider. Each divider is a focusable separator: arrows move it 1% (10% with Shift), Home and End go to a panel's limits, Enter collapses or reopens a collapsible panel and a double click resets the layout. Panels take min and max sizes, groups nest to split both ways, and `storageKey` remembers the sizes between visits.
- **SaaS Landing, App Dashboard and Docs Site templates** `template-saas-landing`, `template-app-dashboard`, `template-docs-site`
  Three whole pages built only from the blocks, each one registry item and one install: a SaaS landing page (announcement bar, header, hero, logos, features, stats, pricing, testimonials, FAQ, call to action, footer), an app dashboard on the App Shell, and a docs site with a search home and docs pages. Demo brand and copy for a fictional product, plain arrays at the top of each file.
- **Setup Wizard** `setup-wizard`
  A multi-step setup built on the Stepper, in Blocks > Application. Each step validates before Next, optional steps can be skipped, a review step comes before the end, and a success state closes the flow. Focus moves to the step heading on every change, Enter in a field advances, and the current step can be kept in the URL. Works in a page or in a dialog. Free.
- **Sheet: a panel from any edge, and a bottom drawer you drag down** `sheet`, `sidebar`
  `Sheet` slides in from the left, right, top or bottom on the native dialog element, with a focus trap, Escape, a click on the backdrop, a locked page scroll, focus returned to the trigger and an exit animation (opacity only under reduced motion). The bottom edge is a drawer with a handle: pull it or its header down past 30% of its height, or flick it, to close. The Sidebar's mobile menu is now a left Sheet instead of its own copy of this code.
- **Sidebar folding: offcanvas mode, no-flash boot, hover flyouts** `sidebar`, `sidebar-docs`, `docs-page-header`, `popover`
  `collapsible="offcanvas"` hides the desktop sidebar fully instead of the icon rail: the width animates to 0, the content slides out at a fixed width, and the hidden panel is inert. `SidebarReveal` brings it back from beside the content. `sidebarBootScript(keys)` in a `<head>` script applies a remembered collapse before the first paint, so a server-rendered page doesn't flash open. SidebarTrigger takes `labels` ({ collapse, expand }) for a state-aware name and tooltip and `look` ("field" for a search row, "float" for a button fixed over the page; collapsed it shows panel-left-open), and keeps its tooltip while expanded. Rail flyouts now open on hover (without moving focus) as well as on click. A provider nested in another sidebar's layout takes Cmd/Ctrl+B only while focus is inside it. Docs Sidebar adds `searchLeading` and a 36px search field, Docs Page Header adds `breadcrumbLeading`, and Popover adds `focusOnOpen`.
- **Site Header actions slot and optional search button** `site-header`
  Site Header takes `search.button: false` to drop the search button from the bar (the drawer keeps its Search row, and the shortcut stays yours to bind), and `actions`: icon buttons (a GitHub link, notifications) that sit right after the theme toggle in the same spacing, so they line up with search, the toggle and the avatar. Free.
- **Social links detect their platform** `team-grid`, `site-footer`
  Paste a Discord, X, GitHub, LinkedIn, YouTube, Bluesky, Threads, Instagram, Facebook, TikTok, Telegram, Reddit or Medium link and the icon and the accessible name ("Ada Park on Discord") follow from the URL; mailto: is Email and anything else a Website. `kind` is now optional on Team Grid, Team List and Team Showcase `links` and on Site Footer `socials`, and an explicit kind, label or icon still wins. One shared `socialOf` helper. Free.
- **startComplete for text animations** `token-stream`, `decode-text`, `typewriter`
  Token Stream, Decode Text and Typewriter take `startComplete`: they show their finished text first (the whole reply, the decoded value, the first phrase) and then play from there on `loop`. Use it for posters, cards and previews, where a frozen first frame would read blank. Free.
- **Tab Overload** `tab-overload`
  A small stack of overlapping browser windows for a 4:3 feature or bento card. The window under the pointer comes forward; left alone, the highlight drifts from one to the next. It takes `windows`, `active`, `cycle`, `interval` and `color`, scales with its card, and holds still for reduced motion. Free.
- **Textarea: grows with its text and counts characters or words** `textarea`
  `Textarea` is a multi-line field in the look of Input. With `autosize` it grows from `minRows` up to `maxRows`, then scrolls. `count` shows characters or words under the field, `limit` is a soft limit that turns the counter red and marks the field invalid, and `maxLength` is a hard one the browser enforces. `remaining` shows what is left. The counter is part of the field's description and is read out only when you near, reach or pass the limit, not on every key.
- **Uptime Bar: day by day status for one service** `uptime-bar`
  New Free component `UptimeBar`: one row of day bars (operational, degraded, outage, no data) with the uptime percent, a tooltip on hover or focus, one tab stop with Left, Right, Home and End to inspect days and Enter to select one, and a screen reader summary worked out from the data. The bars thin out on a narrow container and never scroll the page. Free.
- **User Menu compact avatar** `user-menu`
  User Menu takes `compact`: a 24px avatar in a 32px hit area, so it sits at the size of the icon buttons beside it in a header instead of looking larger than them. Free.
- **Variants and colours** `button`, `badge`, `tag`, `alert`, `status-dot`, `progress`, `switch`, `checkbox`, `segmented-control`, `variants`, `theming`
  Recolour a region with `--kn-accent` and `--kn-accent-foreground`, which Button, Progress, Switch, Checkbox, Segmented Control and the accent tone follow (unset, they use `--primary`). Alert and Status Dot take a `tone`, Segmented Control takes `neutral` or `accent`, and each core component exports its look as a cva map such as `buttonVariants`. A new Variants and colours guide shows how to add a variant of your own.
- **What's new page**
  A new page at `/new` lists every recently added component, block and template, newest first, grouped by week or release, each with a live preview. Filter by kind (Components, Blocks, Templates) and tier (Free, Pro), or switch to Updated to see what changed; the filters live in the URL so a view can be shared. The sidebar's What's new button and the landing page's New link open it, and `/new/feed.xml` is an Atom feed of the same list.

### Changed

- **Accent follows --kn-accent** `shine-border`, `parallax-card`, `content-core`, `aurora`, `gradient-floor`, `agent-lanes`, `tab-overload`, `catalog-grid`, `variants`, `theming`
  Shine Border, Parallax Card, Content Core (Prose), Aurora, Gradient Floor, Agent Lanes, Tab Overload and Catalog Grid used a fixed indigo as their default accent. They now read `--kn-accent` and fall back to the same indigo, so nothing changes until you set it, and setting it on any ancestor recolours them.
- **Activity Feed tracks unread** `activity-feed`
  The feed keeps read state. Unread rows carry a dot, the header counts them and Mark all read clears the dots with a short sweep, then reads "All caught up". Type tabs with counts replace the type chips. Avatars carry a type badge, rows are one sentence with a muted project and snippet line, and opening a row shows the full snippet in place. New items wait behind an "N new updates" pill with `holdNew`. New props: `typeMeta`, `onMarkRead`, `onMarkAllRead`, `holdNew`; new item fields: `unread`, `project`, `snippet`. Existing props keep working. Free.
- **Agents and chat blocks: one signal per state, each fact once** `agent-monitor`, `agent-fleet`, `agent-handoff`, `tool-call-card`, `thinking-state`, `trace-waterfall`, `context-window`
  A failed Agent Monitor shows the badge and one red line, not a box, a red step and a red bar. Agent Fleet counts the agents that run in its header (not their sub-agents) and a running row shows the badge without a spinner; Agent Handoff does the same. A Tool Call Group keeps "1 failed" in the quiet ink. Thinking State counts a source once when a step searched it and a later step read it (the header said 7 where the answer listed 5). Context Window says what is left once and drops the repeated thresholds. Trace Waterfall puts a duration label before the bar when it would run into the edge fade.

  Trace Waterfall clips its axis and frame, so the brush and the tick labels no longer widen the page. Thinking State shows its own label in the header while it is open and a step runs, so a step title is not shown twice.
- **API keys: environments, idle keys, inline create and hold to revoke** `settings-api-keys`
  `ApiKeysSettings` (Free) gains an optional live or test `env` per key with a badge and a filter, idle keys marked "Idle, used 41 days ago" after `idleAfterDays` (default 30) with a hint to revoke, a create form that unfolds in the list and still shows the secret once, an expandable row with created by, last used from and a usage sparkline, and hold to revoke (mouse, touch or Space/Enter; reduced motion gets a confirm step). Existing props keep working; `onCreate` also receives `environment` when you pass `environments`.
- **Better examples for Team Grid and Testimonials** `team-grid`, `testimonials`
  New `spacing="tight"` option trims the section padding inside a page or a frame. Team Grid cards are now equal height and no longer grow when hovered, so the grid does not jump. The examples use balanced fictional quotes from agent-product teams, without star ratings, and a team with matching bios and links.
- **Calmer hero and catalog motion** `hero`, `catalog-grid`
  Hero word rotation is off by default (`rotateAuto` turns it on). Catalog cards press to .97, and the grid fades in with a shorter, capped stagger.
- **Calmer motion: matching exits, less movement on everyday controls** `tooltip`, `popover`, `hover-card`, `menu`, `combobox`, `dropdown`, `dialog`, `toast`, `user-menu`, `command-menu`, `button`, `segmented-control`, `radio-group`, `checkbox`, `password-strength`, `shine-border`, `tool-call-card`
  Tooltip, Popover, Hover Card, Menu, Combobox, User Menu, Dialog and Toast now fade out the way they fade in, in the same direction, instead of vanishing. Tooltips fade only (no travel) and reopen at once when you move along a toolbar. Menus and the Command Menu no longer glide the highlight, stagger the rows or tween the list height. Buttons no longer lift on hover and shrink to .97 while pressed. Segmented Control moves its thumb once, in 120ms. Nothing scales from below .9, the overshoot curve is gone, and the stray easing curves now follow `--kn-ease-out`, `--kn-ease-in`, `--kn-dur` and `--kn-dur-fast` (with the old values as fallbacks). Shine Border now runs on hover by default (set `mode="continuous"` to loop), and Tool Call Card renders once a second while a call runs instead of ten times.
- **Chart gains a bare mode and a fluid sparkline** `chart`, `stats-band`
  Chart takes `bare` for a compact strip with no axes, and Sparkline takes `fluid` to fill its container and `baseline` for a faint floor. Stats Band's trend now draws with Sparkline.
- **className now beats built-in classes** `knowns-core`
  `cn` is now `clsx` plus `tailwind-merge`, so a `className` you pass wins over a component's own `bg-*`, `text-*`, `rounded-*` or `p-*`. The registry adds `clsx`, `tailwind-merge` and `class-variance-authority` as dependencies.
- **Code and payloads render with Code Block** `tool-call-card`, `approval-prompt`, `trace-waterfall`, `content-core`, `docs-preview`, `docs-install`
  Tool Call Card arguments and results, Approval Prompt details, Trace Waterfall payloads, the code block in Content and the built-in code panels of Docs Preview and Docs Install now use Code Block: syntax colours, a keyboard-scrollable region and wrapping that follows the container.
- **Code Block can animate its fold** `code-block`
  Code Block takes `animateFold` to open and close "Show N more lines" with a height transition instead of swapping the lines. Off by default; it needs the Motion helpers, which install with it.
- **Code Block nests and streams** `code-block`
  Code Block takes `label` to replace the language name in its header, `flush` to drop its frame inside another card, `maxHeight` to scroll inside a cap, and `follow` to keep the newest line in view while code streams in until the reader scrolls up.
- **Counts on the Changelog Feed filter** `changelog-feed`
  The type chips show how many entries each has, and the block exports `changeTagClass` for views that share its tag colours.
- **Data Table toolbar on narrow screens** `data-table`
  Below 640px the toolbar sits on two rows: the row count and the Columns menu, then search with the density switch. Free.
- **Fleet header: hideable title, no doubled signals** `agent-fleet`
  Pass `title={null}` when the page already has a heading: the header then shows only the totals. The totals leave out "0 sub-agents", and a row no longer repeats "1 needs you" next to its own "Needs you" badge (the text now counts only sub-agents waiting below).
- **Heading level and landmark props** `hero`, `error-pages`, `data-table`, `app-shell`, `sidebar`
  Hero and error pages take `as` (h1 by default, h2 or h3 when they are not the page title). DataTable takes `titleAs`. AppShell takes `embedded` and `labelPrefix`, and Sidebar takes `landmark`, so a shell shown inside another page adds no second main or aside and its labels stay unique. The settings avatar file input has a label.
- **No layout transitions in slider, cursor and agent views** `slider`, `custom-cursor`, `context-window`, `agent-monitor`, `trace-waterfall`, `ai-answer`
  The slider fill and thumb snap to the value, the cursor dot and label pill swap size at once while colour and press scale still ease, and the context window, agent monitor header, trace waterfall height and AI answer height snap instead of animating layout.
- **Quieter application blocks** `notification-center`, `auth-card`, `settings-profile`, `setup-wizard`, `search-results`, `activity-feed`, `template-app-dashboard`, `template-saas-landing`
  Each state now has one signal. Notification Center shows the state as a coloured word with no extra dot, Auth Card keeps Continue enabled and validates on submit, and Settings Profile shows the bio counter once. Setup Wizard puts each step's description in the panel only, so the stepper labels stay even. Search Results skips the type chip when the breadcrumb already says it, and the All filter carries no count. Activity Feed lines its times up whether or not a row has details. The App Dashboard template shows consistent counts and a recent-activity list that does not repeat the agents above it, and the SaaS Landing template fades its dither field out behind the text and stats.
- **Shimmer sweep and pill, Word Rotate morph** `shimmer-text`, `word-rotate`
  Shimmer Text takes `variant="sweep"`, one soft light band across the whole label, and `pill` for an announcement chip such as "Introducing Agent Avatar". Word Rotate takes `transition="morph"`, a blur crossfade in the same slot, instead of the rising swap.
- **Site header right cluster spacing** `site-header`
  The right side of the header has one rhythm: 8px between the icon buttons, 12px around the account slot and before the call to action. A hidden child (a CTA a paid user doesn't see) leaves no hole.
- **Skeleton: one shared sweep, presets and a loaded crossfade** `skeleton`
  Every skeleton on a page now shares one light sweep, like a single light passing over the layout, instead of each block pulsing on its own. New presets (`SkeletonText`, `SkeletonProfile`, `SkeletonList`, `SkeletonMediaGrid`) and `SkeletonGate`, which fades the skeleton out as the real content fades in without moving anything. `<Skeleton className>` works as before. Reduced motion shows still blocks and an instant swap. Free.
- **Stats Band footnote sits closer to the band** `stats-band`
  The source footnote under the band is closer to the numbers it explains.
- **Stats Band proof visuals and divided tone** `stats-band`
  Stats Band takes a `visual` per stat (a trend line, daily bars or a distribution with a marker, all in one ink colour), a `context` line that fades in on hover or focus where a mouse is present and is always shown on touch screens, and a new `divided` tone, a hairline grid.
- **Tabs indicator and illustrations without width or height motion** `tabs`, `prompt-to-team`, `model-orbit`, `tab-overload`
  The tabs indicator now glides by transform and opacity with the shared ease-out and 180ms; its size snaps to the new tab instead of animating width and height. Illustration fades and pops are within 280ms; line draws and loops stay long because the motion is the content.

### Fixed

- **Cookie Consent: the policy link shows the kit focus ring** `cookie-consent`
  The "Cookie policy" link in `CookieConsent` now uses the kit focus ring (`focusRing`) instead of the browser's default 1px outline when reached with the keyboard. Free.
- **Disabled buttons keep their look** `button`
  A disabled Button keeps its variant (primary stays dark, secondary stays a card chip) at half opacity with a not-allowed cursor, instead of reading as a filled grey slab. Hover and press effects no longer apply while it is disabled. Free.
- **Headings inside a live example stay out of the page contents** `docs-preview`
  A preview's body is marked `data-toc="false"`, so a demo's own headings no longer show up in "On this page".
- **Logo Cloud no longer cuts names short** `logo-cloud`
  A name beside a mark wraps instead of ending in an ellipsis, so "Calendar" reads in full in a six-column row. The Zendesk icon follows the text colour, so it stays visible in dark mode.
- **One Props heading per docs page** `badge`, `input`, `checkbox`, `menu`, `theme-toggle`
  A docs page with two props tables no longer repeats the Props heading, so "On this page" lists it once and anchors stay unique.
- **Tab Overload keeps every tab label visible** `tab-overload`
  The window cascade steps down far enough that the next window no longer covers the tab label of the one behind it, for two to five windows.
- **Testimonial name and role wrap instead of truncating** `testimonials`
  The name and the role line under a quote wrap to a second line rather than ending in an ellipsis, so a long company name is never cut off.
- **Typewriter deleted only half of a phrase** `typewriter`
  Deleting a phrase or a long `back` count stopped halfway, so the next phrase typed onto the leftovers ("SummarizeCompare trackers"). It now deletes exactly what the script says. Free.
- **User menu: the phone sheet slides in, out and back on a short swipe** `user-menu`
  On phones the `UserMenu` bottom sheet now slides up on open and down on close, and a swipe that stays under the threshold snaps back. Before, an inline `translate` overrode the class, so the sheet appeared and vanished with no motion and snapped back after a long swipe.

### Pro

- Agent Avatar cloud shape (Pro): https://ui.knowns.dev/changelog#0.9.1-agent-avatar-cloud
- Agent Builder: configure, test and publish one agent (Pro): https://ui.knowns.dev/changelog#0.9.1-agent-builder
- Agent Health: is this agent OK, and what next (Pro): https://ui.knowns.dev/changelog#0.9.1-agent-health
- Agent Run Pivot: a pivot explorer for agent runs (Pro): https://ui.knowns.dev/changelog#0.9.1-agent-run-pivot
- Agent Terminal (Pro): https://ui.knowns.dev/changelog#0.9.1-agent-terminal
- AI Service Status: uptime, response time and incidents for AI services (Pro): https://ui.knowns.dev/changelog#0.9.1-ai-service-status
- Artifact canvas: the panel beside a chat for what the agent made (Pro): https://ui.knowns.dev/changelog#0.9.1-artifact-canvas
- Canvas viewport: pan, zoom and fit maths for node canvases (Pro): https://ui.knowns.dev/changelog#0.9.1-canvas-viewport
- Carousel, Quote and Team List as Pro variants (Pro): https://ui.knowns.dev/changelog#0.9.1-testimonials-team-pro-variants
- Changelog Timeline block (Pro): https://ui.knowns.dev/changelog#0.9.1-changelog-timeline
- Computer Use viewer: watch an agent drive a screen (Pro): https://ui.knowns.dev/changelog#0.9.1-computer-use-viewer
- Document Extract: typed fields from a document, each linked to its source (Pro): https://ui.knowns.dev/changelog#0.9.1-document-extract
- Knowledge Sources (Pro): https://ui.knowns.dev/changelog#0.9.1-knowledge-sources
- Node graph editor: a node graph for AI pipelines (Pro): https://ui.knowns.dev/changelog#0.9.1-node-graph-editor
- Pricing Calculator: sliders, a plan that fits and a live total (Pro): https://ui.knowns.dev/changelog#0.9.1-pricing-calculator
- Prompt Keyboard (Pro): https://ui.knowns.dev/changelog#0.9.1-prompt-keyboard
- Task Flow (Pro): https://ui.knowns.dev/changelog#0.9.1-task-flow
- Team Showcase (Pro): https://ui.knowns.dev/changelog#0.9.1-team-showcase
- Testimonials Stage (Pro): https://ui.knowns.dev/changelog#0.9.1-testimonials-stage
- Webhooks: endpoints, deliveries and a payload inspector (Pro): https://ui.knowns.dev/changelog#0.9.1-webhooks
- Workflow builder: an editable canvas for agent workflows (Pro): https://ui.knowns.dev/changelog#0.9.1-workflow-builder
- Writing Assistant (Pro): https://ui.knowns.dev/changelog#0.9.1-writing-assistant
- Accent follows --kn-accent (Pro): https://ui.knowns.dev/changelog#0.9.1-colour-variants-pro
- Better example for Feature Split (Pro): https://ui.knowns.dev/changelog#0.9.1-feature-split-polish
- Calmer motion across Pro blocks (Pro): https://ui.knowns.dev/changelog#0.9.1-motion-rollout-pro
- Chat App uses Conversation List (Pro): https://ui.knowns.dev/changelog#0.9.1-screen-chat-conversation-list
- Hero variants take a heading level (Pro): https://ui.knowns.dev/changelog#0.9.1-a11y-heading-landmarks-pro
- Logo Marquee pause control and header (Pro): https://ui.knowns.dev/changelog#0.9.1-logo-marquee-pause
- Meter, win-rate and treemap motion without layout properties (Pro): https://ui.knowns.dev/changelog#0.9.1-motion-layout-props-pro
- No more width and height transitions in Pro blocks (Pro): https://ui.knowns.dev/changelog#0.9.1-motion-leftovers-pro
- Permission Request shows the command in a Code Block (Pro): https://ui.knowns.dev/changelog#0.9.1-permission-request-code-block
- Pricing Compare installs with Pricing Plans (Pro): https://ui.knowns.dev/changelog#0.9.1-pricing-compare-depends-on-plans
- Pro agent blocks: one signal per state, no clipped rows, each fact once (Pro): https://ui.knowns.dev/changelog#0.9.1-slop-sweep-agents-chat-pro
- Quieter header, board and map blocks (Pro): https://ui.knowns.dev/changelog#0.9.1-slop-pass-pro
- State changes you can see (Pro): https://ui.knowns.dev/changelog#0.9.1-motion-pilot-pro
- Team Showcase links detect their platform (Pro): https://ui.knowns.dev/changelog#0.9.1-social-links-detect-pro
- Templates is its own section (Pro): https://ui.knowns.dev/changelog#0.9.1-templates-section
- Usage Meter draws its daily bars with Chart (Pro): https://ui.knowns.dev/changelog#0.9.1-usage-meter-chart
- Artifact Split no longer opens a modal on load (Pro): https://ui.knowns.dev/changelog#0.9.1-artifact-split-mode
- Layout follows the block's own width (Pro): https://ui.knowns.dev/changelog#0.9.1-container-queries-pro
- Logo marquee no longer uses data-track (Pro): https://ui.knowns.dev/changelog#0.9.1-logo-marquee-track-attr
- Task Flow cards are never shown empty (Pro): https://ui.knowns.dev/changelog#0.9.1-task-flow-cards

## 0.9.0 (2026-11-07) - Early access

The first public version. Free covers the base components, the core agent and chat views, backgrounds, text animation and the page blocks. Pro adds the review, eval and cost views, more chat, dashboards and boards, maps, the voice orb and agent avatars, and the SDK adapters. Everything installs as source with the shadcn CLI.

### Breaking

- **Hero is Free; its split, product and statement layouts are Pro items** `hero`
  HeroCentered, including align="start", is Free.

  Migration: Import HeroSplit, HeroProduct and HeroStatement from blocks/marketing/hero-split, hero-product and hero-statement instead of hero, and install them as @knowns-ui-pro/hero-split and so on.

### Added

- **Agent views** `agent-graph`, `agent-lanes`, `trace-waterfall`, `context-window`, `tool-call-card`, `approval-prompt`, `agent-plan`, `agent-monitor`, `agent-fleet`, `agent-handoff`, `agent-cursors`
  Views for showing what an agent does: its graph and lanes, a trace waterfall, the context window, tool calls, approvals, plans, and monitors for one agent or a fleet.
- **Backgrounds and text animation** `dot-spotlight`, `signal-lines`, `aurora`, `node-field`, `perspective-grid`, `grid-pattern`, `dither-field`, `flickering-grid`, `cube-field`, `token-stream`, `shimmer-text`, `decode-text`, `word-rotate`, `number-ticker`, `typewriter`
  Canvas and CSS backgrounds that keep clear of your content, and text effects for streaming tokens, shimmer, decode, rotating words, counters and typing. All of them hold still with reduced motion.
- **Base components** `button`, `dropdown`, `menu`, `segmented-control`, `theme-toggle`, `toggle-group`, `user-menu`, `input`, `select`, `combobox`, `checkbox`, `radio-group`, `switch`, `slider`, `file-drop`, `date-picker`, `date-range-picker`, `otp-input`, `password-field`, `password-strength`, `dialog`, `command-menu`, `popover`, `tooltip`, `toast`, `tabs`, `stepper`, `breadcrumb`, `pagination`, `avatar`, `data-table`, `badge`, `tag`, `card`, `kbd`, `separator`, `progress`, `accordion`, `skeleton`, `spinner`, `status-dot`, `shine-border`, `custom-cursor`, `parallax-card`
  Actions, forms, overlays, navigation, data display, feedback and a few effects: the building blocks the agent views are made of, each with a docs page, live examples and props.
- **Changelog and RSS feed**
  A changelog page at ui.knowns.dev/changelog with every release, Free and Pro, and an RSS feed.
- **Chat components** `ai-answer`, `message-actions`, `chat-composer`, `ghost-text`, `thinking-state`
  An answer with sources, message actions, a composer with attachments and commands, inline ghost-text suggestions, and a thinking state.
- **Docs, install guides and theming** `introduction`, `installation`, `installing-pro`, `ai-and-mcp`, `theming`
  Install any component with the shadcn CLI, set up the Pro registry with a license key, theme everything from a few CSS variables, and point an AI assistant at the docs through MCP.
- **Illustrations** `run-pulse`, `tool-beam`, `prompt-to-team`, `model-reel`, `model-orbit`, `empty-states`
  Animated scenes for landing pages and empty states: a run pulse, tool beams, a prompt handed to a team, model reels and orbits.
- **Page blocks** `auth-card`, `settings-layout`, `site-header`, `site-footer`, `announcement-bar`, `sidebar`, `app-shell`, `error-pages`, `hero`, `logo-cloud`, `feature-grid`, `stats-band`, `cta-section`, `faq-section`, `newsletter`, `contact-section`, `blog-grid`, `blog-post`, `changelog-feed`, `search-results`, `catalog-grid`
  Sign-in and settings pages, an app shell and sidebar, site header and footer, marketing sections, blog and changelog layouts, search results and error pages.
- **Run store and the agent event model** `run`, `adapters`
  One store that every agent view reads from, fed by a small set of run events, so the views work with any agent framework.

### Pro

- Agent components for review, evals and cost (Pro): https://ui.knowns.dev/changelog#0.9.0-agent-components-pro
- Dashboards, boards, pricing and maps (Pro): https://ui.knowns.dev/changelog#0.9.0-blocks-pro
- Grounded answers, prompt templates and model choice (Pro): https://ui.knowns.dev/changelog#0.9.0-chat-pro
- SDK adapters (Pro): https://ui.knowns.dev/changelog#0.9.0-adapters-pro
- Voice orb, agent avatars and vector search (Pro): https://ui.knowns.dev/changelog#0.9.0-illustrations-pro

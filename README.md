# Sol Onyx — solonyx.com.au

Static site. No build step: Netlify serves these files as they are.

## Pages
index · about · media · epk · tour · contact · store

## Editing tour dates
`data/shows.json` — one entry per show, inside the `shows` list (or edit at /admin):

    { "date":"2027-02-14T20:00:00", "venue":"The Zoo", "city":"Brisbane",
      "region":"QLD", "country":"Australia", "tickets":"https://..." }

Leave `tickets` as `""` when there is no link. Rows with an empty date or
venue are ignored, so the blank template row can stay in the file.

## Bandsintown (optional)
Set `BANDSINTOWN_APP_ID` in Netlify → Site configuration → Environment
variables. Once set, Bandsintown replaces whatever is in shows.json.
Without it, nothing breaks — the page uses shows.json.

## Contact form
Netlify Forms. No setup beyond deploying; submissions appear under
Forms in the Netlify dashboard.

## Press photos
`img/press/` is served as-is. Drop full-resolution originals in with the
filenames the EPK links to and they replace the web-sized versions.

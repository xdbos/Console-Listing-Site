# Console Listing Site

Finds the best console deals in Lithuania. **This site is made mainly for the Lithuanian market:** it only covers Lithuanian stores and classifieds, and prices are in euros.

**Live site: https://xdbos.github.io/Console-Listing-Site/**

It compares new, used and retro consoles (PlayStation, Xbox, Nintendo, handheld PCs, Sega and more) and links to the seller. Nothing is sold here.

## Stores

Skelbiu.lt, Pigu.lt, Gameroom.lt, Žaidimų bazė, Žaiskit.lt, Elesen.lt, Skytech.lt and Kinect.lt. Facebook Marketplace, Vinted, Topo centras, Varle.lt, Senukai and Eneba are links only.

This project is not affiliated with any of these stores. Listings, photos and trademarks belong to their owners.

## How it is hosted

A GitHub Actions pipeline ([site.yml](.github/workflows/site.yml)) runs the tests, checks Žaiskit, Elesen, Skytech and Žaidimų bazė every 6 hours and publishes the site to GitHub Pages. To check prices right away, open **Actions**, choose **Check prices and publish**, then **Run workflow**.

Skelbiu, Pigu, Gameroom and Kinect refuse GitHub's servers, so their prices are sent from a home computer (needs git and the GitHub CLI, signed in):

```
npm run publish-prices
```

On Windows this can run by itself as a scheduled task named **Console Listing Site prices**. It writes its result to `data/publish.log`. To remove it, run this in PowerShell:

```
Unregister-ScheduledTask -TaskName 'Console Listing Site prices'
```

The site shows a notice when a store's prices are over a day old.

## Run it on your computer

Needs Node 20 or newer; there is nothing to install.

```
npm start            # site at http://localhost:4173, with a "Check prices now" button
npm run collect      # check all stores now (about two minutes)
npm test
```

While the local site runs, it re-checks the stores when prices are over 6 hours old. Set `AUTO_REFRESH=0` to turn that off.

## Where things are

- `lib/catalog.js`: consoles, stores, trust scores, link-only sites
- `lib/adapters.js`: how each store's pages are read
- `lib/classify.js`: tells consoles from games and accessories, and scores deals
- `lib/fetcher.js`: follows robots.txt, one request at a time per store
- `build.js`: makes the hosted version in `dist/`
- `data/`: created by the collector. `rejected.json` lists what was left out and why.

## How a deal is scored

A price is compared with the middle asking price for the same console, new against new and used against used. At least 5 listings are needed. Anything 55% or more below is marked as unusually cheap and is not ranked as a top deal. Ads older than two weeks gradually drop down the list.

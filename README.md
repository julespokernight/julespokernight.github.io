# Jules Poker Night — Multi-page website

A mobile-first static website hosted with GitHub Pages.

## Pages
- index.html — Home
- leaderboard.html — Current season rankings
- player-stats.html — Player profiles and performance
- schedule.html — Upcoming tournaments
- results.html — Event finishes
- rules.html — League format, event fees, rebuys and championship rules
- register.html — Existing and new player registration
- championship.html — Championship fund and qualification
- history.html — Past-season archive

## Publishing
GitHub Pages should deploy from branch main, folder /(root). New pages are available after deployment completes.

## Architecture
The public pages are static HTML/CSS/JavaScript. The next phase will connect them to a private Google Sheet through a Google Apps Script web app. Never put credentials, private player contact information, or financial records in this public repository.

## Current tournament settings shown
- $20 tournament buy-in
- $10 mandatory championship contribution
- $30 required entry total
- 5,000 starting chips (confirm for the active season before publishing final rules)
- No-Limit Hold'em
- $20 optional rebuy, maximum two per tournament

No event dates or start times are published until confirmed. Registration buttons remain inactive until the registration workflow is connected.

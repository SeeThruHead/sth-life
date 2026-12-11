# house/days-from-clock

A Day comes only from `dayOf` in `kernel/Day.ts`, never from a UTC date or SQL date functions.

## Why

A day depends on the user's time zone and cutoff. A UTC date, or a SQL `date()`/`substr()` over a timestamp, puts late-evening entries on the wrong day, and the bug only shows up for some users at some hours.

## Fix

Compute the day in TypeScript with `dayOf(timestamp, zone, cutoff)` from `kernel/Day.ts`, then store or compare that Day. Migrations shipped before the rule existed are exempt.

# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
One person (the owner), checking hq a few times a day, mostly on a phone as an installed PWA, sometimes on desktop. They want a quick read on whether anything in the world has changed or broken since the last look, then to go back to their day.

## Product Purpose
hq is observability for the world: it treats the world like a system under watch, collects enough runtime signal about it, and analyses it against normal ranges. It answers, in this order: is anything wrong right now, which part of the world is it in, what does the evidence say, and what happened recently.

Success: in under ten seconds the owner knows "nominal" or "here is what's off", without reading everything.

## Positioning
A personal status page for the planet. It uses the vocabulary of systems observability (services, golden signals, normal bands, alerts, an event log) and applies it to markets, the physical planet, the internet, and geopolitics, so one glance means the same thing across very different domains.

## Operating Context
- Four "services" are watched: markets & macro, planet & hazards, internet & tech, geopolitics & expectations.
- Each service has a few key metrics, each with a declared normal band; leaving the band raises an alert (warning or critical).
- Events from every source merge into one time-ordered log.
- Static site (GitHub Pages), vanilla ES modules, no build step. Installable PWA with an offline shell; data always fetched fresh, last good data cached in localStorage.
- Yahoo Finance, CNBC and Polymarket go through the owner's Cloudflare Worker proxy (with free fallbacks); the other sources (USGS, GDACS, NOAA SWPC, NOAA GML, statuspage.io pages, IODA, HN Algolia) are fetched directly.

## Capabilities and Constraints
- Never show made-up numbers: a failed source shows as "no data", which is itself a status (signal lost).
- Thresholds are the owner's judgement, declared in one config file, and shown next to the metric so every alert is explainable.
- French angle is kept where it carries signal: OAT 10Y and the OAT–Bund spread.

## Brand Commitments
- Name: hq, lowercase. Monogram "h" mark.
- Voice: lowercase, terse, factual.
- Inherited spirit from the previous version (binding per the owner): sober, minimal, dark by default with a light theme, Inter, a single narrow column, figures only where they help reading.

## Evidence on Hand
Live public feeds only. No invented incidents, thresholds hidden from view, or fake history.

## Product Principles
1. Status before detail: the top of the page says whether the world is nominal.
2. Every alert is explainable: value, normal band, source.
3. Silence is information: nominal services stay quiet and compact.
4. Lost signal is shown, never papered over.

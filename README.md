# Barnaul Metro

A first-person walk through a metro that Barnaul, Russia, does not have. Three lines, fifteen stations and a winter city above them. Built with Three.js. The stations, trains, streets, textures and sounds are all generated in code; only the bodies, faces and hair of the passengers come from the free MakeHuman models.

**[Open in the browser](https://maryyywq.github.io/barnaul-metro/)** (you need a computer with a keyboard and a mouse). The in-game interface is in Russian.

## What you can do

- Walk around the streets by any station, laid out after the real map of the city, in daylight, at dusk or at night, in light snow, hard frost or a blizzard
- Meet winter Barnaul around New Year: the house with the spire, the Pokrovsky Cathedral, the zero kilometre column, ice slides to ride down, a tunnel of lights in the Yubileyny park, a rink, men fishing on a frozen pond, pigeons that fly up from under your feet
- See trolleybuses, trams and buses with the numbers of real routes; cars obey the lights and give way at tram crossings
- Read a short true story about the place on the stand by every station; whoever reads all fifteen travels free
- Enter each station its own way: by stairs, an escalator, a spiral staircase or a sunken plaza, through a log house, a triumphal arch or a glass wave
- Walk through underpasses that are a mine, a garden, a mosaic gallery or a pair of moving walkways
- Go down to the ticket hall, pass the security point, get a coffee and buy a ticket or a transport card from a machine or at the cash desk
- Tap at the turnstile, which stays shut until you pay
- Go down to platforms that lie from 5.5 to 30 m below the hall, check the countdown board and board a train
- Sit down, ride through the tunnel, change lines and come out in another part of the city
- Watch the passengers: they queue for tickets, stand on the right of the escalator, let others off first, hold the rails, chat and run for closing doors

## Run locally

```bash
npm install
npm run dev      # open the address shown in the terminal
npm run build    # bundles everything into dist/index.html
npm test         # routes, fares, collisions, streets and passers-by
```

`dist/index.html` is a single file that opens with a double click, no server needed.

## Lines

- **Line 1, Leninskaya:** Rechnoy Vokzal, Demidovskaya Ploshchad, Ploshchad Sovetov, Ploshchad Oktyabrya, Transmash, Prospekt Kosmonavtov
- **Line 2, Pavlovskaya:** Ploshchad Sovetov, Vokzal, Ulitsa Malakhova, Pavlovsky Trakt, Vlasikha
- **Line 3, Koltsevaya (ring):** Demidovskaya Ploshchad, Pokrovskaya, Kutuzovskaya, Ulitsa Malakhova, Yubileyny Park, Potok, Transmash, Izumrudny Park, and round again

Change lines at Ploshchad Sovetov, Demidovskaya Ploshchad, Ulitsa Malakhova and Transmash. A ride costs 40 ₽.

## Controls

| Key | Action |
| --- | --- |
| `W` `A` `S` `D`, mouse | walk and look around |
| `Shift` | run |
| `E` or click | use a ticket machine, cash desk, turnstile, coffee machine, story stand, seat or ice slide |
| `M` | map, route planner and fast travel |
| `F` | hold on a train to speed up the ride |
| `T` | day, dusk, night |
| `G` | light snow, frost, blizzard |
| `Esc` | pause and settings |

If the picture stutters, choose the lowest graphics setting («Быстрая») in the pause menu. Announcements are spoken when the system has a Russian voice and always appear as subtitles.

## Code

- `src/data`: lines, stations, routes, city outline, blocks around the stations, stories
- `src/gfx`: renderer, lighting, materials, textures, signs
- `src/world`: platform halls, escalators, turnstiles, ticket halls, entrances, passages, tunnels
- `src/street`: streets, landmarks, entrance pavilions, yards, ponds, traffic, weather, New Year decorations
- `src/train`: trains and their timetable
- `src/people`: passengers, their movements and habits; the baked models are in `src/data/people`
- `src/core`, `src/game`, `src/ui`: player, payment, game loop, sound, interface
- `tools/build_places.py`: turns OpenStreetMap exports into `src/data/places.json`
- `tools/people`: bakes MakeHuman bodies and the clothes cut around them into `src/data/people`; `tuck_scalp.mjs` then hides the scalp under the hair and hangs the backpacks on their straps

Every push to `main` is tested, built and deployed to GitHub Pages.

## Fact and fiction

The lines, stations, fare and design are invented. The streets around the stations follow the real ones, simplified and slightly moved apart to make room for the entrances. Landmarks are modelled by eye and are not exact copies, and Tram Depot No. 1 stands closer to the tram loop than it does in reality. The ice slides, the tunnel of lights, the rink and the fishermen are typical of a city in winter here, but their places are made up. The stories on the stands are true and name their sources. Clocks show the time of your computer. Station positions, the city map, building outlines, roads, tram tracks, stops and route numbers are based on data © OpenStreetMap contributors, available under the [ODbL](https://www.openstreetmap.org/copyright).

## Credits

Passengers are built on the base mesh, skins and hair of [MakeHuman](https://github.com/makehumancommunity/makehuman), released under [CC0](https://creativecommons.org/publicdomain/zero/1.0/). Their clothes and animation are made in this project.

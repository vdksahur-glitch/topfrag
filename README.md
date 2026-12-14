# Topfrag

Topfrag is a stat tracker for Rainbow Six Siege players. It is in development.

## Features

- **Ranked stats, split by queue:** Solo/Duo and Flex shown separately, with rank, rank points, K/D, kills per match and win rate.
- **Operator stats:** every operator a player uses, split into attack and defense, with pick rate, K/D and win rate.
- **Best and worst maps:** each player's strongest and weakest maps this season.
- **My profile:** your own ranks for both queues, your recent ranked matches with wins, losses, K/D and rank point changes, plus your operators and maps.
- **Leaderboard:** the top ranked players for Solo/Duo and Flex on PC, console or all platforms, from official stats API data.
- **Live game:** scout the lobby you're in, or load your last match to fill both teams in one click.
- **Lobby scout:** enter or scan the five enemy names (and your own team) to see everyone's rank, K/D, mains and threat level at once.
- **Round-by-round ban advice:** ranked bans one operator per round, so Topfrag tells you which one to ban this round, and what to ban next if you win or if you lose. Press We won or We lost after each round (or Ctrl+Shift+1 and Ctrl+Shift+2 in game) and it moves to the next pick. Pick whether you start on attack or defense, and tap the maps offered to get the map to ban. It knows when the match is over or in overtime, keeps your rounds if you scan the same lobby again, and Start over can be undone. Ban advice is in the in-game overlay only.
- **Rank icons:** every rank and division, including Champion I to V, shows its in-game icon in player cards, the lobby, the overlay, the leaderboard and past seasons.
- **Click any player:** opens their page in Topfrag. Until stats.cc approves Topfrag, players it can't show yet open on stats.cc instead.
- **Topfrag AI:** a written game plan for the lobby, and a chat that answers Siege questions using the scouted stats.
- **Hold Tab to scan:** hold Tab in game and Topfrag reads the scoreboard names from a screenshot.
- **In-game overlay:** a small panel on top of the game with this round's ban, the next ban if you win or lose, the map ban and the enemy team. Ctrl+Shift+M opens its menu, with won and lost buttons, the map ban picker, the lobby, and settings for background, size and a compact view. It is a normal window that never touches the game, so it can't get you banned.
- **New look:** dark black and teal design that matches the Topfrag website.
- **Possible cheater flag:** a C beside a player whose stats look unusual over enough games: a K/D above 1.5 over 50+ games, a 70%+ headshot rate over 200+ kills, numbers past the best players on the leaderboard, or recent games with 7+ kills and 90%+ headshots. A level under 200 adds weight. One sign shows an amber C; two or more, or a very strong one, show a red C. Click it to see each number next to the top players' numbers, the flagged games and the player's rank history. It always says "unusual stats, not proof", it is worked out on your own PC, and it is never posted or shared.
- **Compared with banned cheaters:** Topfrag can compare a player's numbers with the typical numbers of players banned for cheating. That data keeps numbers only, never names.
- **Banned marker:** players banned for cheating are marked on their card and in the overlay.
- **Recent matches and past seasons:** open any player to see their recent matches and their rank and K/D in past seasons.
- **Match alerts:** when your match ends, Topfrag lets you know and loads it in one click.
- **Refresh a player:** ask for a player's newest stats with one click when their numbers look out of date.
- **Fixes misread names:** when a scanned name doesn't exist, Topfrag looks for the real name that differs only by letters the scan mixes up, like 0 and O.
- **Works on any screen size:** the scan reads scoreboards at 720p, 1080p, 1440p, 4K and ultrawide.
- **Saved stats when offline:** players you looked up before still show if the stats service is down, marked with when they were saved.
- **Your keys stay on your PC:** stats API keys are saved encrypted with your Windows account and only sent to their own stats service.
- **Streamer mode respected:** players who hide their name or profile show as hidden. Topfrag never tries to unmask them.
- **Try it with sample data:** without a stats connection, Topfrag runs on a made-up lobby so you can see every feature.
- **My matches:** log your games to see your own map record and what gets banned against you.
- **Free and Pro:** free with ads, or Pro with no ads. A Support Topfrag button helps fund new features.

## Data

Topfrag only shows public player stats, with data from stats.cc. It does not ask for game account logins or passwords, and it never reads or changes the game.

## Status

Topfrag is in active development for Windows. A free version comes first, and features will be added over time.

## Website

The Topfrag website lives in the `docs` folder: search any Siege player and see their rank, K/D, operators, maps, seasons and recent matches, plus leaderboards.

- **Put it online:** in this repository's Settings, open Pages, pick "Deploy from a branch", choose `main` and `/docs`, and save.
- **Live stats:** once the Topfrag stats server is running, put its address in `API_BASE` in `docs/js/config.js`. Until then the site shows made-up preview players.
- **No keys in the site:** the stats.cc key stays on the stats server. Nothing in `docs` holds a key.

## Disclaimer

Topfrag is a fan-made project. It is not affiliated with or endorsed by Ubisoft. Rainbow Six Siege is a trademark of Ubisoft Entertainment.

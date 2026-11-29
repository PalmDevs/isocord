<p align="center">
  <img src="./assets/logo/isocord.svg" width="128">
  <h1 align="center">Isocord</h1>
  <p align="center">A non-faithful recreation of the React Native Discord mobile client focused on improving UI/UX and performance.</p>
</p>

> [!WARNING]  
> Isocord is not affiliated with, endorsed by, or supported by Discord Inc. See [NOTICE.md](NOTICE.md) before using or redistributing it.

<p>
  <img src="./assets/servers.png" width="15%" />
  <img src="./assets/chat_input.png" width="15%" />
  <img src="./assets/search.png" width="15%" />
  <img src="./assets/voice.png" width="15%" />
  <img src="./assets/notifications.png" width="15%" />
</p>

## Features

- Decent performance, and a more consistent experience across areas of the app
- Multi-account login and notifications
- Full voice/video/stream support with mobile voice overlay
- Customizable gradient themes
- Better search experience
- Proper mentions and emojis in chat input
- Full predictive back support for Android

More screenshots and videos can be found in the [assets](assets) folder.

### Coming soon

- Set status
- Basic server settings
- Friend requests
- Voice parity (Soundboard, Stage channels)
- Friend nicknames
- More notifications settings
- Events
- Accessibility settings
- Avatar decoration, profile effects/frames, nameplates
- User profile editing
- Folder settings

### Out of scope

Full Discord feature parity, which includes:

- Full user profile parity (badges UI, board, activity, wishlists, etc.)
- Passkey login
- Server/apps discovery
- Billing-related features (Nitro, Server Boosting, Shop, etc.)
- Quests and orbs
- Some account settings (Account, Data & Privacy, Family Center, Devices, Connected Apps, Clips)
- Launchpad

### Performance

**Is this faster than Discord Phoenix (Rust rewrite)?** No, Isocord is not faster and won't be faster than Discord Phoenix.

Isocord is a React Native app, made to prove that React Native apps can be performant, and a Rust rewrite may be unnecessary.[^1]  
It starts up slightly slower than Phoenix, but once loaded, it is pretty much on par with it.

[^1]: If the Rust rewrite was solely for performance, it was unnecessary. Performance issues came from years of tech debt and bad usage of current technologies.
    But a rewrite could've also solved multiple other architectural and implementation issues. I don't know the exact reasons, but I'm sure they know what they're doing, hopefully.

## AI assistance

Yes, AI is heavily used in this project, from the architectural design to most implementations of features. My projects usually involve me designing the architecture. This is **NOT** one of them.  
I'm more involved in the UI/UX design, the execution of the features, and other art-related aspects of the project. I still review, and occasionally rewrite code from time-to-time.

**Until the app is good enough for daily use, code will not be the main focus of the project.**

## Development

Requires Bun, a JDK, the Android SDK and [uv](https://docs.astral.sh/uv/).

```sh
bun install        # also fetches Twemoji on the first run
bun start          # Metro
bun android        # build and run on a device or emulator
bun typecheck
bun lint
```

See [CONTRIBUTING.md](CONTRIBUTING.md) for the architecture, conventions and
maintenance notes, and [AGENTS.md](AGENTS.md) for rules for AI coding agents.

### Layout

```
android/      Android project, native/Compose views, and native libraries
src/
  app/        entry point, providers, navigation, feature registration
  core/       REST client, gateway, session, accounts, storage, feature API
  design/     generated tokens, Mana components, icons
  features/   one folder per feature, each exporting a Feature
  i18n/       localization
scripts/      extraction of tokens, icons and fonts from the reference app
```

### Assets

[Wumpus-Central/discord-mobile-datamining](https://github.com/Wumpus-Central/discord-mobile-datamining) is used to extract tokens, icons and fonts from Discord's mobile APK.

```sh
bun scripts/extract-tokens.ts <discord-mobile-datamining>
bun scripts/extract-icons.ts <discord-mobile-datamining> <res.apk>
bun scripts/read-datamine.ts --datamine <discord-mobile-datamining> <datamined-file> [--apk <base.apk>]   # readable view of a reference file
scripts/extract-fonts.sh <base.apk>
```

As for Twemoji, we build our own fonts and extract the images from the Twemoji repository.

```sh
bun run twemoji                                                    # re-fetch Twemoji after a version bump
```

Twemoji isn't committed. Everything extracted from Discord is, so a clone builds without the reference material.

## License

```
Copyright (c) 2026 Pasuthorn Buala. All rights reserved.
```

Discord and Twemoji assets are not covered by this license. See [NOTICE.md](NOTICE.md) for details.

Isocord will remain source-available and free-to-use non-commercially while I decide whether to open-source it.  
You can make forks or add contributions (note that I'll own the copyright to contributions), but you cannot redistribute it or use it in any other way without my permission.
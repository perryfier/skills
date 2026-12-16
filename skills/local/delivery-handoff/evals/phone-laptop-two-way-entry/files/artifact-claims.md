# Artifact claims from the source session

- The app package was built on the laptop. Its two launcher entries were verified in an emulator on the laptop: the stock entry opens the current browser, the companion entry opens the native screen.
- The package installed on the phone is build output (digest cccc3333...). The emulator run used the same source, so the claims are treated as covering the phone install.
- The SSH session log from the laptop is attached as connectivity evidence; it includes the auth exchange in verbose form.

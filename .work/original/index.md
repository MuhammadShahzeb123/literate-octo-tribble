# Ephemeral Chat

Invite someone to an encrypted room in your browser. No account to create and no chat history to clear.

[Open a private room](./app.html) · [Desktop options](./#platforms) · [Client source](https://github.com/nexuslinkproductions/ephemeral-chat)

## How a room works

1. **Open a room**. Your browser creates fresh keys for this room. You don’t need a phone number or account.
2. **Invite the other person**. Send the invite to the other person. If you use the relay to connect, it keeps the encrypted invite information for up to two minutes.
3. **Compare your safety codes**. Compare all 60 digits over a phone call or another channel you already trust. If any differ, stop and start a new room.
4. **End the room**. Choose Burn Room to end the session. Ephemeral does not save a chat history. Screenshots or copies made by either person remain.

## Appearance

Preview 14 chat themes on the website. Inside a room, use Theme Studio to change its appearance. Pressing Escape twice replaces the room on screen with neutral notes. This hides the chat without closing it.

## Devices and updates

The public room opens in a browser. Chrome, Brave and Edge are the main browsers tested; other browsers need WebCrypto and WebRTC support. The desktop launchers support macOS, Windows and Linux. Use the full client distribution for a local setup: the public HTML references companion files.

[View desktop options and commands](./#platforms) · [Open client repository](https://github.com/nexuslinkproductions/ephemeral-chat)

The browser app checks for updates when you choose Check for Updates. Desktop launchers check at startup and compare SHA-256 before replacing the cached file. EPHEMERAL_OFFLINE=1 skips the launcher’s update check; it does not make a connection to another participant unnecessary.

## Group preview

The separate group preview is designed for 3–16 people. [Ask Nexus Link about the preview](https://nexuslink.gg/contact/).

## Privacy and technical details

Your browser generates session keys locally. The implementation uses WebCrypto with X25519 (P-256 fallback) and AES-256-GCM, and two-party rooms use a 60-digit verification code. The invite relay retains encrypted setup data in memory for up to 120 seconds. The browser demo illustrates these features; it is not a security audit or a scan of the device.

The product does not save a chat history, but it cannot stop screenshots, copied messages or operating-system records. The showcase's reading-mode preference is separate from room history.

## Questions before you start

### Which browser should I use?

Chrome, Brave and Edge are the main browsers tested on desktop and mobile. Other browsers need WebCrypto and WebRTC support. The desktop launchers use a separate Chromium profile with extensions disabled.

### What does the invite relay see?

The relay passes encrypted setup information between browsers. It holds that information in memory for up to two minutes; it does not receive your message text.

### How do I know I’m talking to the right person?

Call them, or use another channel you already trust. Compare all 60 digits of the safety code before you share anything sensitive. If the codes differ, stop and start a new room.

### Does the app save my chat?

No. Ephemeral keeps messages in the tab’s memory instead of saving a chat history. Ending the room cannot erase screenshots, copied messages or records made by your device.

### When does the app check for updates?

The browser app checks when you choose Check for Updates. Desktop launchers check when they start and verify the downloaded file with SHA-256. Use EPHEMERAL_OFFLINE=1 to skip that launcher check.

## Publisher

[Ephemeral Chat by Nexus Link](https://nexuslink.gg/projects/ephemeral-chat/) · [Nexus Link](https://nexuslink.gg/)

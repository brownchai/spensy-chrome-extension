# Spensy for Chrome and Edge

See where your household's money goes, without giving your bank details to anyone. Spensy opens in a panel beside your AI chat: copy a prompt, paste it into the chat with your bank statement, and paste the answer back.

**[Download the latest release](https://github.com/brownchai/spensy-chrome-extension/releases/latest)** · Works in Chrome and Edge on a computer, not on phones

![Spensy's Home page, with invented figures](docs/home.png)

## Install it

It is not in the Chrome Web Store yet, so there are a few more steps than usual.

1. Download `Spensy-for-Chrome.zip` from the [latest release](https://github.com/brownchai/spensy-chrome-extension/releases/latest) and open it. You get a folder called **Spensy for Chrome**.
2. Move that folder somewhere it can stay, such as Documents. The browser runs Spensy from it, so do not delete it.
3. Open `chrome://extensions` in Chrome, or `edge://extensions` in Edge.
4. Turn on **Developer mode**.
5. Click **Load unpacked** and choose the **Spensy for Chrome** folder.
6. Spensy opens in a tab. Type your name and your main bank account, or click **Try with sample data** to look around first.

To keep the icon in sight, click the puzzle piece beside the address bar and pin Spensy.

## Add your first statement

<img src="docs/panel.png" alt="The panel, saying what to do in the chat, with a place to paste the answer" width="300"> <img src="docs/review.png" alt="The rows of a statement, with a warning that they do not add up to its printed totals" width="300">

1. On Home, click **Add statement**, then **Open Claude** or **Open ChatGPT**. The chat opens with Spensy's panel beside it, and a prompt is copied. (For another chat, choose **Copy for another chat** behind the dots.)
2. In the chat, paste, attach the statement (PDF, screenshot or CSV), say whose account it is, and send.
3. Copy the AI's whole answer and paste it into Spensy.
4. Check the rows and click **Add**. Likely duplicates start unticked, and Spensy warns you when the rows do not add up to the totals that the statement prints.

AI chats make mistakes, so compare the rows with your statement.

## Ask AI about your spending

1. On Home, click **Ask AI**. Type a question or pick one, then click **Open Claude** or **Open ChatGPT**. The next time, Enter is enough.
2. In the chat, paste and press Enter. Your question and your records go together. Keep asking there for as long as you like.

With several years of records, older payments go along as totals by month, person and category. For every single payment, choose **Save as a file** behind the dots and attach that instead. The chat cannot change your records.

## Keep a backup

**Your records are inside the browser. Removing the extension deletes them.** Once you have some, Spensy asks you to choose a folder, and saves a file there after your changes. If the browser asks for permission, choose **Allow on every visit**.

To bring your records back, or to move to another computer, go to **Settings > Open a backup**. Backups of the [Spensy Mac app](https://github.com/brownchai/spensy) work too.

## Update it

1. Download the new zip and open it.
2. Replace the old **Spensy for Chrome** folder with the new one, in the same place.
3. On the extensions page, click the reload arrow on Spensy. Do **not** click Remove. Your records stay.

## Your privacy

- Spensy has no account and no server, and sends nothing over the internet. It cannot see your websites, chats or browsing history.
- The AI chat you use does see the statement you attach and the names in the prompt, and your records when you use Ask AI.
- Records and backups are not encrypted by Spensy. Protect your computer with a password and disk encryption.

Read the full [privacy policy](PRIVACY.md).

## Run it from the code

You need Node 24 or later, and Google Chrome for the browser tests.

```bash
npm ci
npm run package:extension
npm run test:extension
```

The first command after installing makes `dist/Spensy for Chrome`. [CLAUDE.md](CLAUDE.md) describes how the code is arranged.

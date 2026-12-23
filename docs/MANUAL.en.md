# Budget buddy – how to use the app

The same text is in the app under **Settings → General → Help and manual**. Write only here: Help in `index.html` is built from this file with `node tools/build-help.mjs` (or `tools/build-help.ps1`).

## Get started
- Under **Month** there is the **＋ Add** button. Choose **Income** (salary after tax) or **Cost** (rent, electricity, loans, savings …). Then **Recurring** (every month) or **One-off** (only the month you are viewing, e.g. a bonus, a trip or a quarterly bill).
- Everything recurring is entered once and then applies every month. The app works out what is left.

## Month
- At the top is **Left over from** last month (e.g. *Left over from December* in January): what you entered (the row only shows when something is entered).
- **✎ Enter what was left** (below the bar): enter what was left in the account, e.g. on the 24th. The amount becomes the income **Left over from last month** in the next month. Enter -500 if the account was overdrawn. Tap the row again to change or remove it.
- **After bills** below it is what remains after costs and savings – the money to live on (food, fun and other variable spending). Every month is a calendar month (1–31). Below it the comparison with last month, and the bar shows where the income goes. The amounts are in the cards below.
- **Income** and **Expenses** share one card and are folded – tap a row to see it. Expenses are grouped by category. Below them are **After bills** (income minus expenses, the same amount as at the top) and **Saved this month** with its share of income.
- Tap an item to change the amount for this month – enter 0 if it does not happen, or the usual amount again. Under **More** you find **Edit item (all months)** (name, amount, category, period) and **Delete** (the item goes to the trash). **+ Add to Housing** adds a cost with the same category and person.
- To end an item, fill in **To month**. Items that have ended or not started show in the months they apply to.
- Change month with **◀ ▶** or swipe. Tap **Month** in the menu to return to the current month.

## Savings
- Saving is an ordinary cost in the category **Savings**: **＋ Add → Cost → Recurring**, e.g. *Buffer 2 000 kr*. It reduces After bills and counts in **Saved this month**.

## Credit cards
- Add the bill as an ordinary expense (category Credit card). If the bill differs one month, change the amount for just that month.

## People and categories
- Optional: add the people in the household under **Settings → Household**. Each item can then belong to a person or be shared, and the card shows In, Out and After bills per person. **Split evenly** shows what is left per person if the shared part is split evenly.
- Categories can be renamed, added and removed.

## Currency and rates
- The home currency is chosen under **Settings → Currency** (kronor, euro, dollar, pound, Norwegian or Danish kroner). If you change it, all amounts are converted (Undo is available).
- The app has the ECB reference rates built in. They are updated every weekday when the app is updated – the app never fetches rates itself. Your own rates can be entered under **Exchange rates**.

## Trash
- Items and one-off items you delete stay in **Trash** under Settings → General for 30 days and can be brought back with **Restore**.

## Backup and moving
- Under **Settings → General → Data**: tap **Save backup file** now and then. To restore: **Load backup file**, check and tap **Replace** (Undo is available).
- The file is always locked with **your code** (Show, Copy, New code). Save the code in your password manager – you need it on a new phone.
- Under **More options**: Export CSV, Choose your own code and Delete all data.

## Why your data is safe here
- **No server to hack.** Your data is only on your phone.
- **Nothing to sell.** No account, no analytics, no ads. The browser technically blocks all outgoing calls.
- **Locked backup.** The backup file is encrypted with AES-256 and your code.
- **Open source** on GitHub. Lock your phone with a code and keep it updated.

## Install as an app

![Android: Chrome menu ⋮ → Install app](manual/install-android-en.webp)
- **Android (Chrome):** open the app link, tap ⋮ at the top right and choose **Install app**.

![iPhone: Safari → Share → Add to Home Screen](manual/install-ios-en.webp)
- **iPhone (Safari):** open the link in Safari, tap **Share** (the box with the arrow) and choose **Add to Home Screen** → **Add**.
- Installed, the app works like a normal app, even offline.
- If you clear site data, everything is gone – save a backup file now and then.

## Back
- The back button first closes the open dialog, then selection mode, then goes back through the tabs.

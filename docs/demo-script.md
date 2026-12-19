# Demo video script (5–10 minutes)

Record the phone screen (iPhone: Control Center › Screen Recording) and the computer screen (Mac: Cmd+Shift+5). Put them side by side when editing, or record the phone with the computer camera app. Keep the master key off screen.

**Before recording:** a trip that starts in 3 days, a second account invited to it, notifications allowed on the phone, admin site open and signed in, Back4App dashboard open in another tab.

| Time | Show | Say (short) |
| --- | --- | --- |
| 0:00 | Splash and onboarding | "TripSmart plans trips with live travel data, budgets in dollars and euros, and smart alerts." |
| 0:30 | Register a new account, sign out, Forgot password (show the email), sign in | Test 1: real Parse accounts |
| 1:15 | Explore › search a city › details (photo, text, forecast, holiday) › attractions | Test 2: six free APIs through Cloud Code, cached, with timestamps |
| 2:15 | Create a trip › Generate itinerary › edit a day › close the app completely › reopen | Test 3: generateItinerary on the server; data saved in Back4App |
| 3:15 | Back4App › Database Browser: the Trip, Activity and ApiLog rows | Backend evidence |
| 3:45 | Add a EUR expense on a USD trip until 80% › the push arrives › tap it | Tests 4 and 7: real rate saved; push opens the Budget screen |
| 4:30 | Packing › Regenerate › tick items › reopen | Test 5 |
| 5:00 | Companions › invite › on the second phone or account: push, accept; a third account can't see the trip | Test 6: ACLs and owner-only invites |
| 6:00 | Admin › Settings › Run trip reminders now (alerts sent) › run again (duplicates, 0 sent) › Run weather check | Test 8: both jobs, no duplicate alerts. Show the GitHub Actions run too |
| 7:00 | Admin › Settings › Simulate API failure on › app shows the error and Try again › off | Test 9 |
| 7:30 | Admin site: sign in with a normal account (refused) › admin: Dashboard, Users, Notification history with receipts, API monitoring | Test 10 and push history |
| 8:30 | Map screen with pins; Alerts screen history | Wrap up |
